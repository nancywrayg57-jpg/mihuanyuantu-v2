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
  for (const name of ['store-fulldemo.js', 'mock-engine.js']) {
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

function demoStore(initial, modules = []) {
  let raw = JSON.stringify(initial);
  const context = {
    console,
    localStorage: { getItem: () => raw, setItem: (_key, value) => { raw = value; } },
  };
  context.window = context;
  vm.createContext(context);
  for (const name of ['store.js', ...modules]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', name), 'utf8'), context, { filename: name });
  }
  return context.V3Store;
}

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
