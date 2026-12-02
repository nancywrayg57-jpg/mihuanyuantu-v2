const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function fixture(target = '800×800') {
  const device = { id: 'device', sample_exif: { DateTimeOriginal: '2026:11:24 12:00:00', ExifImageWidth: 6000, ExifImageHeight: 4000 } };
  const state = {
    ui: { recipe: { platform: 'amazon', recipeId: 'selected', tier: 'standard' }, selectedDeviceId: 'device', selectedAssetIds: ['asset'] },
    recipes: [
      { id: 'first', platform: 'amazon', name: 'First rule', targetSize: '2000×2000', maxFileSizeMb: 10 },
      { id: 'selected', platform: 'amazon', name: 'Chosen rule', targetSize: target, maxFileSizeMb: 3, version: 'v2', pureWhiteBg: true },
    ],
    assets: [{ id: 'asset', sku: 'SKU', name: 'photo.jpg', thumb: 'input.svg', resultThumb: 'output.svg' }],
    batches: [], reports: [], credits: { free_trial: 100, monthly_current: 0, monthly_rollover: 0, elastic_permanent: 0, frozen: 0 },
  };
  let sequence = 0;
  let callback;
  const context = { console, setInterval: (fn) => { callback = fn; return 1; }, clearInterval: () => {} };
  context.window = context;
  context.V3Ids = { make: (prefix) => `${prefix}-${++sequence}` };
  context.V3Store = {
    getState: () => state, emit() {}, createBatch() {},
    isStorageCurrent: () => true,
    getAccountOutputSettings: () => state.accountOutputSettings,
    availableCredits: () => state.credits.free_trial,
    listAllowedDevicesForRecipe: () => [device],
    getBatch: (id) => state.batches.find((b) => b.id === id),
    validateBatchRetry: () => ({ ok: true }),
    updateBatch: (id, update) => update(state.batches.find((b) => b.id === id)),
    consumeFrozen: (amount) => { state.credits.frozen -= amount; },
    releaseFrozen: (amount) => { state.credits.frozen -= amount; return 'released'; },
    noteTaskRelease() {},
    recalcStats(b) { b.stats = { total: b.tasks.length, success: b.tasks.filter((t) => t.status === 'SUCCESS').length, failed: b.tasks.filter((t) => t.status === 'FAILED').length }; },
    maybeFinalize(b) { if (b.tasks.every((t) => ['SUCCESS', 'FAILED'].includes(t.status))) b.status = b.tasks.some((t) => t.status === 'FAILED') ? 'FAILED' : 'SUCCESS'; },
  };
  vm.createContext(context);
  for (const name of ['data/preset-form-options.js', 'store-fulldemo.js', 'mock-engine.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', name), 'utf8'), context, { filename: name });
  }
  const store = context.V3Store;
  const create = () => { const result = store.createBatch(); assert.equal(result.ok, true, result.message); return state.batches[0]; };
  const complete = (batch) => { context.V3MockEngine.start(batch.id); for (let i = 0; i < 15; i++) callback(); return batch.tasks[0]; };
  return { state, store, device, create, complete, context };
}

test('the selected recipe ID, not the first recipe on the platform, controls output and report', () => {
  const f = fixture();
  const b = f.create();
  const task = f.complete(b);
  const report = f.store.getReport(task.reportId);
  assert.equal(report.writtenParams.recipeName, 'Chosen rule');
  assert.equal(report.writtenParams.recipeId, 'selected');
  assert.equal(report.writtenParams.recipeVersion, 'v2');
  assert.equal(report.writtenParams.targetSize, '800×800');
  assert.equal(report.writtenParams.resolution, '800×800');
  assert.equal(report.writtenParams.captureExif.ExifImageWidth, 800);
  assert.equal(report.json.EXIF五类.其他.分辨率, '800×800');
});

test('2000 and 1200 targets produce different simulated output sizes without changing sample EXIF', () => {
  for (const size of [2000, 1200]) {
    const f = fixture(`${size}×${size}`);
    const task = f.complete(f.create());
    assert.equal(task.outputImage.width, size);
    assert.equal(task.captureExif.ExifImageHeight, size);
    assert.equal(task.sourceCaptureExif.ExifImageWidth, 6000);
    assert.equal(f.device.sample_exif.ExifImageWidth, 6000);
  }
});

test('editing or deleting the platform rule after submission cannot rewrite its batch contract', () => {
  const f = fixture();
  const b = f.create();
  f.state.recipes[1].targetSize = '1600×1600';
  f.state.recipes[1].maxFileSizeMb = 99;
  f.state.recipes[1].version = 'v3';
  f.state.recipes.splice(1, 1);
  const task = f.complete(b);
  const report = f.store.getReport(task.reportId);
  assert.equal(report.writtenParams.resolution, '800×800');
  assert.equal(report.writtenParams.maxFileSizeMb, '3 MB');
  assert.equal(report.writtenParams.recipeVersion, 'v2');
});

test('an explicitly selected disabled recipe cannot reserve credits or fall back to a different recipe', () => {
  const f = fixture();
  f.state.recipes[1].enabled = false;
  assert.equal(f.store.createBatch().code, 'RECIPE_UNAVAILABLE');
  assert.equal(f.state.batches.length, 0);
  assert.equal(f.state.credits.free_trial, 100);
  assert.equal(f.state.credits.frozen, 0);
  assert.equal(f.state.ui.recipe.recipeId, 'selected');
});

function demoStore(initial, modules = [], storage) {
  let raw = JSON.stringify(initial);
  const context = {
    console,
    localStorage: storage || { getItem: () => raw, setItem: (_key, value) => { raw = value; } },
  };
  context.window = context;
  vm.createContext(context);
  for (const name of ['store.js', ...modules]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', name), 'utf8'), context, { filename: name });
  }
  return context.V3Store;
}

test('studio reads settings saved in another tab and ordinary import preserves saves and resets', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const openTab = () => demoStore({}, ['store-admin.js', 'store-fulldemo.js', 'store-product.js'], storage);
  const settings = openTab();
  settings.login('merchant@demo.mhyt', 'Demo@2026');
  const state = settings.getState();
  const recipe = state.recipes.find((row) => row.enabled !== false && row.platform === 'amazon');
  const device = settings.listAllowedDevicesForRecipe(recipe.id)[0];
  assert.ok(device);
  state.ui.recipe = { platform: 'amazon', recipeId: recipe.id, tier: 'standard' };
  state.ui.selectedDeviceId = device.id;
  settings.ingestSimulatedFiles(['existing.png']);
  const studio = openTab();
  const initial = studio.getState();
  assert.equal(studio.getAccountSettings().artist, '');
  assert.equal(settings.saveAccountSettings({ artist: 'Persistence Check' }).ok, true);
  assert.equal(studio.getAccountSettings().artist, 'Persistence Check');
  const saved = storage.getItem(studio.STORAGE_KEY);
  const beforeCredits = JSON.stringify(initial.credits);
  assert.equal(studio.createBatch().code, 'STORAGE_CONFLICT');
  assert.equal(initial.batches.length, 0);
  assert.equal(JSON.stringify(initial.credits), beforeCredits);
  assert.equal(storage.getItem(studio.STORAGE_KEY), saved);

  studio.ingestSimulatedFiles(['unrelated-demo.png']);
  const refreshed = openTab();
  assert.equal(refreshed.getState().assets.length, 2);
  assert.equal(refreshed.getAccountSettings().artist, 'Persistence Check');
  const built = studio.createBatch();
  assert.equal(built.ok, true, built.message);
  assert.equal(initial.batches[0].outputSettings.artist, 'Persistence Check');
  assert.equal(initial.batches[0].tasks[0].captureExif.Artist, 'Persistence Check');

  const reset = openTab();
  reset.resetDemoData();
  assert.equal(studio.getAccountSettings().artist, '');
  studio.ingestSimulatedFiles(['after-reset.png']);
  const afterReset = openTab();
  assert.equal(afterReset.getAccountSettings().artist, '');
  assert.equal(Object.hasOwn(afterReset.getState(), 'accountOutputSettings'), false);
});

test('preview and submission resolve the current companion preset instead of its cached selection', () => {
  const f = fixture();
  const active = { id: 'linked', iso: '50', aperture: '2' };
  f.state.ui.cameraPresetId = active.id;
  f.state.ui.cameraPreset = { ...active, iso: '1000' };
  let enabled = true;
  f.store.listCompanionPresetsForDevice = () => enabled ? [active] : [];
  const preset = f.store.getActiveCompanionPreset();
  assert.equal(f.store.getBatchPresetDetails(preset).values.iso, '50');
  const batch = f.create();
  assert.equal(batch.tasks[0].captureExif.ISO, '50');
  assert.equal(batch.cameraPreset.iso, '50');
  enabled = false;
  const beforeCredits = JSON.stringify(f.state.credits);
  assert.equal(f.store.getActiveCompanionPreset(), null);
  assert.equal(f.store.createBatch().code, 'COMPANION_INVALID');
  assert.equal(JSON.stringify(f.state.credits), beforeCredits);
});

test('a storage conflict at the final batch write restores credits, ledger, and draft', () => {
  const f = fixture();
  f.state.ledger = [{ id: 'initial' }];
  f.store.setBatchPresetOverride('iso', '100');
  const original = JSON.stringify({ credits: f.state.credits, ledger: f.state.ledger });
  f.store.emit = ({ requireCurrent }) => {
    assert.equal(requireCurrent, true);
    throw Object.assign(new Error('Concurrent change'), { code: 'STORAGE_CONFLICT' });
  };
  assert.equal(f.store.createBatch().code, 'STORAGE_CONFLICT');
  assert.equal(f.state.batches.length, 0);
  assert.equal(JSON.stringify({ credits: f.state.credits, ledger: f.state.ledger }), original);
  assert.equal(f.store.getBatchPresetDetails(null).values.iso, '100');
});

test('account settings isolate same-tenant accounts and inherit only owner-marked templates', () => {
  const store = demoStore({ ui: { namingTemplate: 'old-{sku}.jpg' } }, ['store-admin.js', 'store-fulldemo.js']);
  const state = store.getState();
  store.login('merchant@demo.mhyt', 'Demo@2026');
  assert.equal(store.getAccountSettings().namingTemplate, '{sku}_{channel}_{index}.jpg');
  state.ui.namingTemplateOwner = { email: 'merchant@demo.mhyt', tenantId: 'ten_01' };
  assert.equal(store.getAccountSettings().namingTemplate, 'old-{sku}.jpg');
  const settings = { namingTemplate: 'owner-{sku}.jpg', captureDate: '2026-01-01', artist: '作者甲', copyright: '' };
  assert.equal(store.saveAccountSettings(settings).ok, true);
  store.login('ops1@tenant.demo', 'Demo@2026');
  assert.equal(store.getAccountSettings().namingTemplate, '{sku}_{channel}_{index}.jpg');
  assert.equal(store.getAccountSettings().artist, '');
  assert.equal(store.saveAccountSettings({ namingTemplate: 'ops-{index}.jpg', copyright: '权利人乙' }).ok, true);
  store.login('merchant@demo.mhyt', 'Demo@2026');
  assert.deepEqual(JSON.parse(JSON.stringify(store.getAccountSettings())), settings);
  assert.equal(store.saveAccountSettings({ captureDate: '2999-01-01' }).ok, false);
  assert.equal(store.saveAccountSettings({ captureDate: '2026-02-30' }).ok, false);
  assert.equal(store.getAccountSettings().captureDate, '2026-01-01');
  const instant = new Date('2026-12-02T02:00:00Z');
  state.tenants[0].default_timezone = 'America/Los_Angeles';
  assert.equal(store.settingsDateLimit(instant), '2026-12-01');
  state.tenants[0].default_timezone = 'Asia/Shanghai';
  assert.equal(store.settingsDateLimit(instant), '2026-12-02');
});

test('batch preset defaults update separately from overrides and IP lookup preserves the proper fields', () => {
  const f = fixture();
  const a = { id: 1, iso: 200, white_balance: 'Auto', gps_latitude: 20, gps_longitude: 30, gps_altitude: 90 };
  const b = { id: 2, iso: 400, white_balance: 'Cloudy', gps_latitude: 25, gps_longitude: 31, gps_altitude: 120 };
  assert.equal(f.store.getBatchPresetDetails(a).values.iso, 200);
  f.store.setBatchPresetOverride('white_balance', 'Daylight');
  assert.equal(f.store.lookupPresetIp('203.0.113.10'), true);
  assert.equal(f.store.getBatchPresetDetails(b).values.iso, 400);
  assert.equal(f.store.getBatchPresetDetails(b).values.white_balance, 'Daylight');
  assert.equal(f.store.getBatchPresetDetails(b).values.gps_altitude, 12);
  assert.equal(f.store.lookupPresetIp('198.51.100.20'), true);
  assert.equal(f.store.getBatchPresetDetails(b).values.gps_altitude, '');
  assert.equal(f.store.lookupPresetIp('192.0.2.30'), false);
  assert.equal(f.store.getBatchPresetDetails(b).values.gps_altitude, '');
  assert.equal(f.store.getBatchPresetDetails(b).values.gps_longitude, 114.0579);
  f.store.setBatchPresetOverride('gps_altitude', '-4');
  assert.equal(f.store.getBatchPresetDetails(a).values.gps_altitude, '-4');
  f.store.setBatchPresetOverride('gps_altitude', '');
  assert.equal(f.store.getBatchPresetDetails(a).values.gps_altitude, '');
  f.store.setBatchPresetOverride('white_balance', '');
  assert.equal(f.store.getBatchPresetDetails(b).values.white_balance, 'Cloudy');
});

test('ISO overrides follow dictionary bounds and use multiples of ten while legacy presets remain intact', () => {
  const f = fixture();
  const preset = { id: 'legacy-iso', iso: 1600 };
  f.store.listCompanionPresetsForDevice = () => [preset];
  f.state.ui.cameraPresetId = preset.id;
  const options = f.context.V3PresetFormOptions;
  assert.ok(options.dictionaryValues('iso').every((value) => Number(value) % 10 === 0));
  assert.match(options.parseDictionary('iso', '100, 333').message, /以 0 结尾/);
  f.state.systemDict = [{ key: 'preset.iso.options', value: '800, 333, 100, 120' }];
  assert.deepEqual(Array.from(options.dictionaryValues('iso')), ['800', '100', '120']);
  for (const invalid of ['90', '810']) {
    f.store.setBatchPresetOverride('iso', invalid);
    assert.match(f.store.createBatch().message, /100 至 800/);
  }
  for (const invalid of ['333', '100.5', '1e2']) {
    f.store.setBatchPresetOverride('iso', invalid);
    assert.equal(f.store.createBatch().message, '请输入规范的ISO值');
  }
  assert.equal(f.state.batches.length, 0);
  assert.equal(f.state.credits.frozen, 0);
  f.store.setBatchPresetOverride('iso', '');
  assert.equal(f.create().tasks[0].captureExif.ISO, 1600);
  f.store.setBatchPresetOverride('iso', '330');
  assert.equal(f.create().tasks[0].captureExif.ISO, 330);
});

test('filename preview, new snapshots and legacy export each use their recorded naming rules', () => {
  const f = fixture();
  f.state.session = { role: 'rp_merchant', email: 'test@demo', tenantName: 'Demo' };
  const resolve = f.store.resolveNamingTemplate;
  const template = '{sku}_{channel}_{index}-{sku}.jpg';
  assert.equal(resolve(template).filename, 'SKU-1001_amazon_01-SKU-1001.jpg');
  assert.equal(resolve(template, { sku: '$&', channel: 'amazon', index: 12 }).filename, '$&_amazon_12-$&.jpg');
  assert.match(f.store.saveAccountSettings({ namingTemplate: '{wrong}-{typo}.jpg' }).message, /\{wrong\}、\{typo\}/);
  assert.match(resolve('{sku.jpg').message, /花括号/);
  assert.equal(f.store.saveAccountSettings({ namingTemplate: template }).ok, true);
  const first = f.create();
  assert.equal(first.tasks[0].resultFilename, 'SKU_amazon_01-SKU.jpg');
  assert.equal(f.store.saveAccountSettings({ namingTemplate: 'next-{index}.jpg' }).ok, true);
  assert.equal(f.create().tasks[0].resultFilename, 'next-01.jpg');
  assert.equal(f.store.outputFilenameForTask(first, first.tasks[0]), 'SKU_amazon_01-SKU.jpg');
  const legacyTask = { sku: 'SKU', index: 1 };
  assert.equal(f.store.outputFilenameForTask({ namingTemplate: template, platform: 'amazon' }, legacyTask), 'SKU_amazon_01-{sku}.jpg');
});

test('submit snapshots settings and overrides and keeps dates ordered by material order', () => {
  const f = fixture();
  f.state.session = { role: 'rp_merchant', email: 'test@demo', tenantName: 'Demo' };
  f.device.sample_exif.Artist = 'source artist';
  f.device.sample_exif.Copyright = 'source copyright';
  f.device.sample_exif.GPSAltitude = 55;
  const preset = { id: 'p', author: 'preset artist', copyright: 'preset copyright', gps_altitude: 80 };
  f.store.listCompanionPresetsForDevice = () => [preset];
  f.state.ui.cameraPresetId = preset.id;
  f.state.assets.push({ id: 'asset2', sku: 'SKU2', name: 'second.jpg' });
  f.state.ui.selectedAssetIds.unshift('asset2');
  f.context.Math = Object.create(Math);
  f.context.Math.random = (() => { const values = [0, 0.99999]; return () => values.shift() ?? 0; })();
  assert.equal(f.store.saveAccountSettings({ captureDate: '2026-01-01', namingTemplate: 'test-{index}.jpg', artist: '甲' }).ok, true);
  f.store.setBatchPresetOverride('iso', 330);
  f.store.lookupPresetIp('198.51.100.20');
  const batch = f.create();
  assert.equal(batch.captureTimeSource, 'account');
  assert.equal(batch.namingTemplate, 'test-{index}.jpg');
  assert.equal(batch.tasks[0].name, 'photo.jpg');
  assert.equal(batch.tasks[1].name, 'second.jpg');
  assert.equal(batch.tasks[0].captureExif.DateTimeOriginal, '2026:01:01 00:00:00');
  assert.equal(batch.tasks[1].captureExif.DateTimeOriginal, '2026:01:01 23:59:00');
  for (const task of batch.tasks) {
    assert.equal(task.captureExif.Artist, '甲');
    assert.equal(task.captureExif.ISO, 330);
    assert.equal(task.captureExif.GPSLongitude, 114.0579);
    assert.equal(Object.hasOwn(task.captureExif, 'GPSAltitude'), false);
    assert.equal(Object.hasOwn(task.captureExif, 'Copyright'), false);
  }
  assert.equal(f.store.getBatchPresetDetails(preset).values.gps_altitude, 80);
  assert.equal(f.store.saveAccountSettings({ namingTemplate: 'next-{sku}.jpg', copyright: '乙' }).ok, true);
  f.state.ui.cameraPresetId = null;
  const next = f.create();
  assert.equal(next.captureTimeSource, 'sample');
  assert.equal(next.namingTemplate, 'next-{sku}.jpg');
  assert.equal(next.tasks[0].captureExif.Copyright, '乙');
  assert.equal(Object.hasOwn(next.tasks[0].captureExif, 'Artist'), false);
  assert.equal(batch.outputSettings.artist, '甲');
  assert.equal(batch.presetOverrides.iso, 330);
  assert.equal(batch.tasks[0].captureExif.DateTimeOriginal, '2026:01:01 00:00:00');
});

test('automatic capture day prioritizes the selected preset over the sample', () => {
  const f = fixture();
  const preset = { datetime_original: '2025:08:09 11:15:40' };
  const automatic = f.store.buildBatchShootExif({ device: f.device, companionPreset: preset, count: 1 });
  assert.equal(automatic.captureTimeSource, 'preset');
  assert.match(automatic.perTask[0].DateTimeOriginal, /^2025:08:09 \d{2}:\d{2}:00$/);
  const inherited = f.store.buildBatchShootExif({ device: f.device, companionPreset: null, count: 1 });
  assert.equal(inherited.captureTimeSource, 'sample');
  assert.match(inherited.perTask[0].DateTimeOriginal, /^2026:11:24 \d{2}:\d{2}:00$/);
});

test('legacy failed tasks without a snapshot refuse single and bulk retries without mutations', () => {
  const store = demoStore({
    batches: [{ id: 'batch', status: 'FAILED', tasks: [{ id: 'task', status: 'FAILED', catalogId: 'demo-01' }] }],
  }, ['store-fulldemo.js']);
  const state = store.getState();
  const before = JSON.stringify(state);
  for (const attempt of [() => store.requeueOne('batch', 'task'), () => store.requeueFailed('batch', ['task'])]) {
    const result = attempt();
    assert.equal(result.code, 'OUTPUT_SPEC_INVALID');
    assert.match(result.message, /新建批次/);
    assert.equal(JSON.stringify(state), before);
  }
  state.batches[0].recipeSnapshot = { targetSize: '800×800' };
  assert.equal(store.requeueOne('batch', 'task').ok, true);
  assert.equal(state.batches[0].tasks[0].status, 'QUEUED');
  assert.equal(state.credits.frozen, 1);
  state.batches[0].tasks[0].status = 'FAILED';
  assert.equal(store.requeueFailed('batch', ['task']).ok, true);
  assert.equal(state.batches[0].tasks[0].status, 'QUEUED');
});

test('published simulated upload supplies demo capture time without a merchant date input', () => {
  const store = demoStore({}, ['store-admin.js', 'store-fulldemo.js', 'store-product.js']);
  const state = store.getState();
  const upload = store.uploadDeviceSample('demo-sample.jpg', false);
  assert.equal(upload.ok, true);
  const device = state.deviceTemplates.find((item) => item.id === upload.deviceId);
  assert.equal(device.sampleExifSource, 'prototype_demo');
  assert.match(device.displayName, /模拟样张/);
  assert.equal(store.publishDevice(device.id).ok, true);
  const recipe = state.recipes.find((item) => item.enabled !== false && item.platform === 'amazon');
  assert.equal(store.setRecipeAllowedDevices(recipe.id, [device.id]).ok, true);
  state.ui.recipe = { platform: 'amazon', recipeId: recipe.id, tier: 'standard' };
  state.ui.selectedDeviceId = device.id;
  state.ui.cameraPresetId = null;
  state.ui.cameraPreset = null;
  state.assets.push({ id: 'asset', sku: 'SKU', name: 'photo.jpg' });
  state.ui.selectedAssetIds = ['asset'];
  assert.equal(store.createBatch().ok, true);
  assert.equal(state.batches[0].captureDate, '2026-11-24');
  assert.equal(state.batches[0].captureTimeSource, 'demo-sample');
  assert.match(state.batches[0].tasks[0].captureExif.DateTimeOriginal, /^2026:11:24 /);
  delete device.sample_exif;
  assert.equal(store.createBatch().code, 'CAPTURE_TIME_MISSING');
});

test('unmeasured real file size is pending, never a fabricated successful measurement', () => {
  const f = fixture();
  const task = f.complete(f.create());
  const report = f.store.getReport(task.reportId);
  const check = report.verifyLayers.l1.items.find((item) => item.label === '尺寸 / 体积');
  assert.equal(check.pass, null);
  assert.match(check.detail, /800×800.*尺寸匹配.*文件体积尚未核验.*3 MB/);
  assert.equal(report.verifyLayers.l1.summary, '尺寸 / 体积存在未核验项');
  assert.equal(report.verifyLayers.l1.verdict, '待核验');
  assert.equal(report.json.核验结果.L1_本地数学质检.明细[1].结果, '待核验');
  assert.equal(report.json.核验结果.L1_本地数学质检.明细[1].说明, check.detail);
  assert.match(report.pdfText, /尺寸 \/ 体积：待核验.*文件体积尚未核验/);
  assert.equal(report.writtenParams.outputSimulated, true);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'ui-helpers.js'), 'utf8'), f.context);
  const html = f.context.V3UI.renderReportBodyHtml(report);
  assert.match(html, /文件体积尚未核验/);
  for (const presentation of [html, report.pdfText, JSON.stringify(report.json)]) {
    assert.doesNotMatch(presentation, /原型模拟|模拟成图|原型不冒充/);
  }
  assert.equal(task.lamps.find((lamp) => lamp.key === 'size').status, 'warn');
  assert.equal(task.lamps.find((lamp) => lamp.key === 'l1').status, 'warn');
  assert.equal(task.lamps.find((lamp) => lamp.key === 'l1').detail, report.verifyLayers.l1.verdict);
});

test('output-size, EXIF-size and measured file-size mismatches fail verification', () => {
  const f = fixture();
  const b = f.create();
  const task = f.complete(b);
  task.outputImage.byteSize = 1024;
  assert.equal(f.store.outputSizeCheck(task, b).pass, true);
  task.outputImage.width = 2000;
  assert.equal(f.store.outputSizeCheck(task, b).pass, false);
  task.outputImage.width = 800;
  task.captureExif.ExifImageWidth = 6000;
  assert.equal(f.store.outputSizeCheck(task, b).pass, false);
  task.captureExif.ExifImageWidth = 800;
  task.captureExif.ImageWidth = 6000;
  assert.equal(f.store.outputSizeCheck(task, b).pass, false);
  task.captureExif.ImageWidth = 800;
  task.captureExif.ImageHeight = 4000;
  assert.equal(f.store.outputSizeCheck(task, b).pass, false);
  task.captureExif.ImageHeight = 800;
  task.outputImage.byteSize = 4 * 1024 * 1024;
  assert.equal(f.store.outputSizeCheck(task, b).pass, false);
});

test('invalid target dimensions are rejected before any credits are frozen', () => {
  for (const target of ['nonsense', '0×1200', '9007199254740992×1']) {
    const f = fixture(target);
    const result = f.store.createBatch();
    assert.equal(result.ok, false);
    assert.equal(result.code, 'OUTPUT_SPEC_INVALID');
    assert.equal(f.state.credits.frozen, 0);
    assert.equal(f.state.batches.length, 0);
  }
});

test('historical successes without an output record cannot inherit a current recipe or a green size check', () => {
  const f = fixture();
  const b = { id: 'legacy', platform: 'amazon', recipeId: 'selected', tier: 'standard' };
  const task = { id: 'legacy-task', status: 'SUCCESS', captureExif: { ExifImageWidth: 6000, ExifImageHeight: 4000 }, reportId: 'old-report' };
  f.state.reports.push({ id: 'old-report', verifyLayers: { l1: { enabled: true, verdict: '通过' } } });
  const report = f.store.ensureTaskReport(task, b);
  assert.equal(report.outputContractVersion, 1);
  assert.equal(report.writtenParams.targetSize, '—');
  assert.equal(report.writtenParams.resolution, '未记录成图尺寸');
  assert.equal(report.writtenParams.captureExif.ExifImageWidth, undefined);
  assert.equal(report.verifyLayers.l1.items[1].pass, null);
});

test('queued legacy tasks without a frozen contract fail safely instead of consuming credits', () => {
  const f = fixture();
  const b = f.create();
  delete b.recipeSnapshot;
  const task = f.complete(b);
  assert.equal(task.status, 'FAILED');
  assert.equal(task.error.code, 'OUTPUT_SPEC_INVALID');
  assert.equal(task.creditState, 'RELEASED');
  assert.equal(f.state.credits.frozen, 0);
  assert.equal(task.reportId, null);
});

test('the real detail-view entry upgrades a cached legacy green report before rendering', () => {
  const f = fixture();
  const b = f.create();
  const task = b.tasks[0];
  task.status = 'SUCCESS';
  task.reportId = 'legacy-cached';
  f.state.reports.push({ id: task.reportId, verifyLayers: { l1: { enabled: true, verdict: '通过' } } });
  let displayed;
  f.context.V3UI = new Proxy({}, { get: (_, key) => key === 'renderReportBodyHtml' ? (report) => { displayed = report; return ''; } : () => '' });
  f.context.V3App = { toast() {} };
  f.context.location = { hash: '' };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'views', 'review.js'), 'utf8'), f.context);
  const element = { addEventListener() {}, style: {}, classList: { add() {}, remove() {} } };
  const root = { innerHTML: '', querySelector: () => element, querySelectorAll: () => [] };
  f.context.V3Views.review.render(root, b.id, { withReport: true });
  assert.equal(displayed.outputContractVersion, 1);
  assert.equal(displayed.verifyLayers.l1.items[1].pass, null);
  assert.equal(task.lamps.find((lamp) => lamp.key === 'l1').detail, '待核验');
});

test('cached reports repair stale sidebar lamps without replacing the report', () => {
  const f = fixture();
  const b = f.create();
  const task = f.complete(b);
  const report = f.store.getReport(task.reportId);
  const identity = [report.id, report.at, report.summary.completedAtUtc];
  const previousSummary = '尺寸 / 体积存在未核验项；原型不冒充真实成图检测';
  const previousDetail = '800×800（模拟成图）；目标 800×800；尺寸匹配；实际文件体积未测量（上限 3 MB）';
  const size = report.verifyLayers.l1.items[1];
  const l1 = report.json.核验结果.L1_本地数学质检;
  const previousPdfText = report.pdfText
    .replace(report.verifyLayers.l1.summary, previousSummary)
    .replace(size.detail, previousDetail)
    .replace('结果类型：成图记录', '结果类型：原型模拟');
  report.verifyLayers.l1.summary = l1.摘要 = previousSummary;
  size.detail = l1.明细[1].说明 = previousDetail;
  report.quickCheck[1].detail = previousDetail;
  report.writtenParams.outputMode = report.json.成图写入参数.结果类型 = '原型模拟';
  delete report.writtenParams.outputSimulated;
  report.pdfText = previousPdfText;
  task.lamps = [{ key: 'l1', status: 'ok', detail: '通过' }, { key: 'size', status: 'ok', detail: '< 3 MB' }];
  assert.equal(f.store.ensureTaskReport(task, b), report);
  assert.deepEqual([report.id, report.at, report.summary.completedAtUtc], identity);
  assert.equal(size.pass, null);
  assert.equal(size.detail, report.quickCheck[1].detail);
  assert.equal(size.detail, l1.明细[1].说明);
  assert.equal(report.writtenParams.outputSimulated, true);
  assert.equal(report.json.成图写入参数.结果类型, '成图记录');
  assert.match(report.pdfText, /文件体积尚未核验/);
  assert.doesNotMatch(JSON.stringify(report), /原型模拟|模拟成图|原型不冒充/);
  assert.equal(task.lamps.find((lamp) => lamp.key === 'l1').status, 'warn');
  assert.equal(task.lamps.find((lamp) => lamp.key === 'l1').detail, '待核验');
  assert.equal(task.lamps.find((lamp) => lamp.key === 'size').status, 'warn');
});

test('older reports with no L1 measurements show pending details in the HTML report', () => {
  const f = fixture();
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'ui-helpers.js'), 'utf8'), f.context);
  const html = f.context.V3UI.renderReportBodyHtml({ tier: 'standard' });
  assert.match(html, /待核验 · 核验明细未记录/);
  assert.doesNotMatch(html, /演示数据/);
});
