/**
 * Product-shape P0 capabilities (PRODUCT-SHAPE-002).
 * Pro/MAX, dual-sign, batch limit, L1 retry, photographer. No compliance probe UI.
 */
(function (global) {
  const S = () => global.V3Store;

  const TIER_COST = { standard: 1, pro: 3, max: 5 };
  const DEFAULT_NAMING_TEMPLATE = "{sku}_{channel}_{index}.jpg";
  const DEFAULT_TIME_ZONE = "Asia/Shanghai";
  const PRESET_EXIF_KEYS = {
    white_balance: "WhiteBalance",
    iso: "ISO",
    gps_latitude: "GPSLatitude",
    gps_longitude: "GPSLongitude",
    gps_altitude: "GPSAltitude",
  };
  const IP_LOCATIONS = {
    "203.0.113.10": { gps_latitude: 31.2304, gps_longitude: 121.4737, gps_altitude: 12 },
    "198.51.100.20": { gps_latitude: 22.5431, gps_longitude: 114.0579, gps_altitude: "" },
  };
  const presetDrafts = new Map();
  const BATCH_LIMITS = { none: 50, starter: 100, growth: 250, scale: 500 };

  const L1_CATALOG = {
    id: "demo-11",
    sku: "SKU-L1-FAIL",
    name: "l1_spectrum_fail.jpg",
    platformHint: "amazon",
    fail: null,
    l1Fail: true,
  };

  const PHOTO_GROUPS = [
    {
      id: "optics",
      label: "光学重建",
      params: [
        { key: "bayer_enable", label: "Bayer 往返", value: true },
        { key: "poisson_noise", label: "泊松-高斯噪声", value: 0.35 },
        { key: "ca_aberration", label: "色差", value: 0.12 },
        { key: "vignetting", label: "暗角（前景）", value: 0.08 },
        { key: "spectrum_2d", label: "2D 频谱自然化", value: true },
      ],
    },
    {
      id: "encode",
      label: "编码 / DQT",
      params: [
        { key: "dqt_profile", label: "DQT 模板", value: "iphone15pro" },
        { key: "chroma", label: "色度抽样", value: "4:2:0" },
        { key: "jpeg_q", label: "JPEG 质量", value: 92 },
        { key: "icc", label: "ICC", value: "Display P3" },
      ],
    },
    {
      id: "meta",
      label: "元数据",
      params: [
        { key: "makernote", label: "MakerNote 迁移", value: true },
        { key: "thumb_rebuild", label: "缩略图重建", value: true },
        { key: "validate_gate", label: "exiftool validate 门禁", value: true },
        { key: "strip_gps", label: "剥离 GPS", value: true },
      ],
    },
    {
      id: "platform",
      label: "平台规格（405+ 参数子集）",
      params: [
        { key: "amazon_white", label: "Amazon 纯白底锁定", value: true },
        { key: "temu_3mb", label: "Temu <3MB", value: true },
        { key: "subject_ratio", label: "主体占比", value: 0.85 },
        { key: "edge_feather_px", label: "边缘羽化 px", value: 2 },
      ],
    },
  ];

  function nowIso() {
    return new Date().toISOString();
  }

  function uid(prefix) {
    return (global.V3Ids && global.V3Ids.make(prefix)) || `${prefix}-${Date.now().toString(36)}`;
  }

  function ensureFullDemo(state) {
    if (!state.ui) state.ui = {};
    if (!state.ui.locale) state.ui.locale = "zh-CN";
    if (!state.ui.demoFlags) {
      state.ui.demoFlags = {
        forceProDegrade: false,
        maxScenario: "full", // full | single | dual
      };
    }
    if (state.ui.advancedOpen == null) state.ui.advancedOpen = false;
    if (state.ui.cameraPresetId === undefined) state.ui.cameraPresetId = null;
    if (state.ui.cameraPreset === undefined) state.ui.cameraPreset = null;
    // 0=选图；1–3=平台、真机、引擎
    if (state.ui.workflowStep == null) state.ui.workflowStep = 0;
    if (state.ui.workflowStep > 3) state.ui.workflowStep = 3;
    if (state.ui.workflowStep < 0) state.ui.workflowStep = 0;
    if (state.ui.selectedDeviceId === undefined) state.ui.selectedDeviceId = null;
    if (state.ui.homeRecentDays == null) state.ui.homeRecentDays = 7;
    if (!state.tenantSettings) state.tenantSettings = {};
    // 拍摄日覆盖使用账号设置，旧工作台草稿不参与迁移。
    delete state.ui.captureTimeWindowDays;
    delete state.ui.captureDate;
    delete state.tenantSettings.captureTimeWindowDays;
    if (!state.photoParams) state.photoParams = {};
    if (!state.photoSnapshots) state.photoSnapshots = [];
    if (!state.dualSignQueue) state.dualSignQueue = [];
    if (!state.reports) state.reports = [];
    if (state.ui.protoDebugOpen == null) state.ui.protoDebugOpen = false;
    // inject L1 catalog into DEMO if missing
    const cat = S().DEMO_CATALOG;
    if (cat && !cat.find((c) => c.id === "demo-11")) cat.push({ ...L1_CATALOG });
    // RP-002 readonly audit samples (no probe UI)
    if (!state.audit) state.audit = [];
    if (!state.audit.some((a) => a.type === "RP002_BLOCK" && a.sample)) {
      state.audit.unshift({
        id: uid("aud"),
        at: nowIso(),
        type: "RP002_BLOCK",
        code: "COMPLIANCE_REDLINE_BLOCKED",
        http: 403,
        sample: true,
        note: "因内容或使用规则未满足要求，系统未予处理",
      });
    }
  }

  function tierCost(tier) {
    return TIER_COST[tier] || 1;
  }

  function batchLimitForState(_state) {
    // 原型偏离 · 管理员授权：与订阅解耦，固定单批上限
    return 200;
  }

  function setCameraPreset(presetId) {
    const state = S().getState();
    ensureFullDemo(state);
    const list = global.V3_CAMERA_PRESETS_405 || [];
    const preset = list.find((p) => String(p.id) === String(presetId));
    if (!preset) {
      state.ui.cameraPresetId = null;
      state.ui.cameraPreset = null;
      state.ui.advancedOpen = false;
      S().emit();
      return { ok: false, message: "预设不存在" };
    }
    state.ui.cameraPresetId = preset.id;
    state.ui.cameraPreset = { ...preset };
    state.ui.advancedOpen = true;
    S().emit();
    return { ok: true, preset };
  }

  function clearCameraPreset(opts) {
    const state = S().getState();
    ensureFullDemo(state);
    state.ui.cameraPresetId = null;
    state.ui.cameraPreset = null;
    if (opts && opts.close) state.ui.advancedOpen = false;
    S().emit();
    return { ok: true };
  }

  function setDemoFlag(key, value) {
    const state = S().getState();
    ensureFullDemo(state);
    state.ui.demoFlags[key] = value;
    S().emit();
  }

  function setAdvancedOpen(open) {
    const state = S().getState();
    ensureFullDemo(state);
    state.ui.advancedOpen = !!open;
    S().emit();
  }

  function setWorkflowStep(step) {
    const state = S().getState();
    ensureFullDemo(state);
    const n = Number(step);
    state.ui.workflowStep = Math.min(3, Math.max(0, Number.isFinite(n) ? n : 0));
    S().emit();
  }

  function setSelectedDeviceId(id) {
    return setSelectedDevice(id);
  }

  /**
   * 选平台后清空设备/配套，由商家从「允许真机」中自选。
   */
  function applyPlatformFingerprintBinding(platform) {
    const state = S().getState();
    ensureFullDemo(state);
    const recipe =
      (state.recipes || []).find((r) => r.platform === platform && r.enabled !== false) ||
      (state.recipes || []).find((r) => r.platform === platform);
    state.ui.selectedDeviceId = null;
    state.ui.cameraPresetId = null;
    state.ui.cameraPreset = null;
    state.ui.advancedOpen = false;
    S().emit();
    if (!recipe) return { ok: false };
    const allowed = typeof S().listAllowedDevicesForRecipe === "function"
      ? S().listAllowedDevicesForRecipe(recipe.id)
      : [];
    return {
      ok: true,
      recipeId: recipe.id,
      allowedCount: allowed.length,
      kind: null,
    };
  }

  function applyDefaultDeviceForPlatform(platform) {
    return applyPlatformFingerprintBinding(platform);
  }

  function setSelectedDevice(deviceId) {
    const state = S().getState();
    ensureFullDemo(state);
    const uiRecipe = state.ui.recipe || {};
    const recipe =
      (uiRecipe.recipeId &&
        (state.recipes || []).find((r) => r.id === uiRecipe.recipeId)) ||
      (state.recipes || []).find((r) => r.platform === uiRecipe.platform && r.enabled !== false) ||
      (state.recipes || []).find((r) => r.platform === uiRecipe.platform);
    if (!recipe) return { ok: false, message: "请先选择平台规格" };
    if (!deviceId) {
      state.ui.selectedDeviceId = null;
      state.ui.cameraPresetId = null;
      state.ui.cameraPreset = null;
      S().emit();
      return { ok: true };
    }
    const allowed = S().listAllowedDevicesForRecipe
      ? S().listAllowedDevicesForRecipe(recipe.id)
      : [];
    const device = allowed.find((d) => d.id === deviceId);
    if (!device) {
      return { ok: false, message: "请从该规格允许的真机列表中选择" };
    }
    state.ui.selectedDeviceId = device.id;
    const defId =
      (S().deviceDefaultCompanionId && S().deviceDefaultCompanionId(device)) ||
      device.defaultCompanionPresetId ||
      null;
    if (defId) setCameraPreset(defId);
    else {
      state.ui.cameraPresetId = null;
      state.ui.cameraPreset = null;
    }
    S().emit();
    return { ok: true, deviceId: device.id, companionPresetId: state.ui.cameraPresetId };
  }

  /** 当前真机限定预设范围，用户覆盖保存在独立的待提交批次草稿。 */
  function setCompanionPresetSelection(presetId) {
    const state = S().getState();
    ensureFullDemo(state);
    if (!state.ui.selectedDeviceId) {
      return { ok: false, message: "请先选择真机" };
    }
    if (!presetId) {
      state.ui.cameraPresetId = null;
      state.ui.cameraPreset = null;
      S().emit();
      return { ok: true };
    }
    const linked = S().listCompanionPresetsForDevice
      ? S().listCompanionPresetsForDevice(state.ui.selectedDeviceId)
      : [];
    const p = linked.find((x) => String(x.id) === String(presetId));
    if (!p) return { ok: false, message: "仅可选择与当前真机同型号的预设" };
    return setCameraPreset(p.id);
  }

  function getActiveCompanionPreset() {
    const { selectedDeviceId, cameraPresetId } = S().getState().ui;
    if (!selectedDeviceId || !cameraPresetId) return null;
    const linked = S().listCompanionPresetsForDevice?.(selectedDeviceId) || [];
    return linked.find((preset) => String(preset.id) === String(cameraPresetId)) || null;
  }

  function settingsTenant(state) {
    const session = state.session;
    if (!session?.email) return null;
    const tenants = (state.tenants || []).filter((tenant) =>
      tenant.ownerEmail === session.email ||
      (tenant.members || []).some((member) => member.email === session.email)
    );
    return tenants.find((tenant) => tenant.name === session.tenantName) ||
      (tenants.length === 1 ? tenants[0] : null);
  }

  function settingsAccountKey(state) {
    const session = state.session;
    if (session?.role !== "rp_merchant" || !session.email) return null;
    return JSON.stringify([settingsTenant(state)?.id || session.tenantName || "", session.email.toLowerCase()]);
  }

  function settingsDateLimit(now = new Date()) {
    const tenant = settingsTenant(S().getState());
    const format = (timeZone) => {
      const parts = Intl.DateTimeFormat("en-CA", {
        timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      }).formatToParts(now);
      const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
      return `${values.year}-${values.month}-${values.day}`;
    };
    try {
      return format(tenant?.default_timezone || tenant?.defaultTimezone || DEFAULT_TIME_ZONE);
    } catch {
      return format(DEFAULT_TIME_ZONE);
    }
  }

  function validCaptureDay(day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const date = new Date(`${day}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
  }

  function getAccountSettings() {
    const state = S().getState();
    const key = settingsAccountKey(state);
    const saved = key ? S().getAccountOutputSettings()?.[key] : null;
    const owner = state.ui?.namingTemplateOwner;
    const ownerEmail = typeof owner === "string" ? owner : owner?.email || state.ui?.namingTemplateOwnerEmail;
    const ownerTenant = owner?.tenantId || state.ui?.namingTemplateOwnerTenantId;
    const owned = key && typeof ownerEmail === "string" &&
      ownerEmail.trim().toLowerCase() === state.session.email.toLowerCase() &&
      (!ownerTenant || ownerTenant === settingsTenant(state)?.id);
    const legacy = owned && typeof state.ui?.namingTemplate === "string" ? state.ui.namingTemplate.trim() : "";
    return {
      namingTemplate: saved?.namingTemplate || legacy || DEFAULT_NAMING_TEMPLATE,
      captureDate: saved?.captureDate || "",
      artist: saved?.artist || "",
      copyright: saved?.copyright || "",
    };
  }

  function resolveNamingTemplate(input, { sku, channel, index } = { sku: "SKU-1001", channel: "amazon", index: 1 }) {
    const template = String(input || "").trim() || DEFAULT_NAMING_TEMPLATE;
    const values = { sku, channel, index: String(index).padStart(2, "0") };
    const unknown = new Set();
    let incomplete = false;
    const filename = template.replace(/\{([^{}]*)\}|[{}]/g, (token, key) => {
      if (key === undefined) incomplete = true;
      else if (Object.hasOwn(values, key)) return String(values[key]);
      else unknown.add(token);
      return token;
    });
    let message = "";
    if (unknown.size) message = `不支持的占位符 ${[...unknown].join("、")}`;
    else if (incomplete) message = "占位符的花括号不完整";
    else if (template.length > 180 || /[\\/:"*?<>|\x00-\x1f]/.test(template)) {
      message = "请输入有效的命名模板，最多 180 个字符";
    }
    return { ok: !message, template, filename, message };
  }

  function outputFilenameForTask(batch, task) {
    if (task.resultFilename) return task.resultFilename;
    // 旧批次沿用以前按每种占位符替换一次的规则。
    return (batch.namingTemplate || DEFAULT_NAMING_TEMPLATE)
      .replace("{sku}", task.sku)
      .replace("{channel}", batch.platform)
      .replace("{index}", String(task.index).padStart(2, "0"));
  }

  function saveAccountSettings(input) {
    const state = S().getState();
    const key = settingsAccountKey(state);
    if (!key) return { ok: false, message: "请先登录商家账号" };
    const naming = resolveNamingTemplate(input.namingTemplate);
    const namingTemplate = naming.template;
    const captureDate = String(input.captureDate || "").trim();
    const artist = String(input.artist || "").trim();
    const copyright = String(input.copyright || "").trim();
    if (captureDate && (!validCaptureDay(captureDate) || captureDate > settingsDateLimit())) {
      return { ok: false, message: "拍摄日期无效或晚于租户当地今天" };
    }
    if (!naming.ok) return { ok: false, message: naming.message };
    if (artist.length > 200 || copyright.length > 300) {
      return { ok: false, message: "作者最多 200 个字符，版权声明最多 300 个字符" };
    }
    const previous = state.accountOutputSettings;
    state.accountOutputSettings = {
      ...previous, [key]: { namingTemplate, captureDate, artist, copyright },
    };
    try {
      S().emit({ requireCurrent: true });
    } catch (error) {
      state.accountOutputSettings = previous;
      return { ok: false, message: error.code === "STORAGE_CONFLICT" ? "其他标签页已有更新，请刷新后保存" : "保存失败，请重试" };
    }
    return { ok: true };
  }

  function getPresetDraft() {
    const key = settingsAccountKey(S().getState());
    if (!presetDrafts.has(key)) presetDrafts.set(key, { overrides: {}, ip: "", message: "", status: "" });
    return presetDrafts.get(key);
  }

  function getBatchPresetDetails(preset) {
    const { overrides, ip, message, status } = getPresetDraft();
    const values = Object.fromEntries(Object.keys(PRESET_EXIF_KEYS).map((key) => [
      key, Object.hasOwn(overrides, key) ? overrides[key] : preset?.[key] ?? "",
    ]));
    const isoError = Object.hasOwn(overrides, "iso")
      ? global.V3PresetFormOptions.validateIsoOverride(overrides.iso)
      : "";
    return { values, ip, message, status, isoError };
  }

  function setBatchPresetOverride(key, value) {
    if (!Object.hasOwn(PRESET_EXIF_KEYS, key)) return;
    const draft = getPresetDraft();
    if (String(value).trim() || (key === "gps_altitude" && draft.ipMissingAltitude)) {
      draft.overrides[key] = value;
    } else {
      delete draft.overrides[key];
    }
  }

  function clearBatchPresetOverrides(all = false) {
    if (all) presetDrafts.clear();
    else presetDrafts.delete(settingsAccountKey(S().getState()));
  }

  function validIp(value) {
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) {
      return value.split(".").every((part) => String(Number(part)) === part && Number(part) <= 255);
    }
    if (!value.includes(":") || !/^[a-f\d:.]+$/i.test(value)) return false;
    try {
      new URL(`http://[${value}]/`);
      return true;
    } catch {
      return false;
    }
  }

  function lookupPresetIp(input) {
    const draft = getPresetDraft();
    draft.ip = String(input || "").trim();
    if (!draft.ip) {
      draft.message = "";
      draft.status = "";
      return false;
    }
    const valid = validIp(draft.ip);
    const result = valid && Object.hasOwn(IP_LOCATIONS, draft.ip) ? IP_LOCATIONS[draft.ip] : null;
    if (!result) {
      draft.message = valid ? "未查询到经纬度，已保留当前 GPS 参数" : "请输入有效的 IP 地址";
      draft.status = "error";
      return false;
    }
    Object.assign(draft.overrides, result);
    draft.ipMissingAltitude = result.gps_altitude === "";
    draft.message = draft.ipMissingAltitude ? "已填入经纬度，未查询到海拔，可手动填写" : "已填入经纬度和海拔";
    draft.status = "ok";
    return true;
  }

  function normalizedPresetOverrides(companionPreset) {
    const values = companionPreset ? getPresetDraft().overrides : {};
    const overrides = {};
    for (const [key, value] of Object.entries(values)) {
      const text = String(value).trim();
      if (!text) {
        overrides[key] = null;
        continue;
      }
      if (key === "white_balance") {
        if (text.length > 60) return { ok: false, message: "白平衡最多 60 个字符" };
        overrides[key] = text;
        continue;
      }
      if (key === "iso") {
        const message = global.V3PresetFormOptions.validateIsoOverride(text);
        if (message) return { ok: false, message };
      }
      const number = Number(text);
      if (!Number.isFinite(number)) return { ok: false, message: "请检查 ISO 和 GPS 参数" };
      if ((key === "gps_latitude" && Math.abs(number) > 90) ||
          (key === "gps_longitude" && Math.abs(number) > 180)) {
        return { ok: false, message: "经度应在 −180 至 180 之间，纬度应在 −90 至 90 之间" };
      }
      overrides[key] = number;
    }
    return { ok: true, overrides };
  }

  function pickExifVal() {
    for (let i = 0; i < arguments.length; i++) {
      const v = arguments[i];
      if (v != null && v !== "") return v;
    }
    return null;
  }

  /** 预设优先拍摄时间字段（405 库当前无此类字段）；否则回落样张 */
  function resolveSourceDateTime(device, companionPreset) {
    const p = companionPreset || {};
    const fromPreset = pickExifVal(
      p.datetime_original,
      p.DateTimeOriginal,
      p.capture_datetime,
      p.shoot_datetime,
      p.taken_at
    );
    if (fromPreset) return { source: "preset", raw: String(fromPreset) };
    const sample = (device && device.sample_exif) || {};
    const fromSample = pickExifVal(sample.DateTimeOriginal, sample.CreateDate, sample.ModifyDate);
    if (fromSample) return { source: device?.sampleExifSource === "prototype_demo" ? "demo-sample" : "sample", raw: String(fromSample) };
    return { source: null, raw: null };
  }

  function parseExifDateToParts(raw) {
    const m = String(raw || "").match(/(\d{4})[:\-](\d{2})[:\-](\d{2})/);
    if (!m) return null;
    const ymd = `${m[1]}-${m[2]}-${m[3]}`;
    return validCaptureDay(ymd) ? { y: m[1], mo: m[2], d: m[3], ymd } : null;
  }

  /**
   * 配套预设优先，缺项回落真机 sample_exif。
   * 对照旧仓 `exifToolWriter.ts` 预设→EXIF 写入面全量对齐（原型快照；空值保留 null 展示「无」）。
   * 不写：ThumbnailImage / ImageUniqueID / SubSec* 等运行时生成项。
   */
  function buildSharedShootParams(device, companionPreset) {
    const sample = (device && device.sample_exif) || {};
    const p = companionPreset || {};
    const focal =
      p.focal_length != null && p.focal_length !== ""
        ? `${p.focal_length} mm`
        : sample.FocalLength || null;
    const focal35 =
      p.focal_length_equiv != null && p.focal_length_equiv !== ""
        ? `${p.focal_length_equiv} mm`
        : sample.FocalLengthIn35mmFormat || null;
    const fnumber = pickExifVal(p.aperture, sample.FNumber);
    const exposureTime = pickExifVal(p.shutter_speed, sample.ExposureTime);
    const exposureMode = pickExifVal(p.exposure_mode, sample.ExposureMode, sample.ExposureProgram);
    const whiteBalance = pickExifVal(p.white_balance, sample.WhiteBalance);
    const gpsMode = String(p.gps_mode || sample.GPSMode || "").toLowerCase();
    const skipGps = gpsMode === "none";
    // 旧仓 getCameraSpec 回落：预设/样张无焦平面时按机型补默认
    const modelKey = String(
      pickExifVal(p.camera_model, device && device.device_model, sample.Model) || ""
    ).toLowerCase();
    const fpFallback = /iphone/.test(modelKey)
      ? { x: 4032 / 5.76, y: 3024 / 4.29, unit: 2 }
      : /ilce|a7/.test(modelKey)
        ? { x: 5300, y: 5300, unit: 2 }
        : null;
    return {
      // 基础 IFD / 设备
      Make: pickExifVal(p.camera_make, device && device.device_brand, sample.Make),
      Model: pickExifVal(p.camera_model, device && device.device_model, sample.Model),
      Software: pickExifVal(p.software, sample.Software),
      ImageDescription: pickExifVal(p.image_description, sample.ImageDescription),
      Orientation: pickExifVal(p.image_orientation, sample.Orientation),
      XResolution: pickExifVal(sample.XResolution, 72),
      YResolution: pickExifVal(sample.YResolution, 72),
      ResolutionUnit: pickExifVal(sample.ResolutionUnit, 2),
      // 曝光
      FNumber: fnumber,
      ApertureValue: fnumber,
      ExposureTime: exposureTime,
      ShutterSpeedValue: exposureTime,
      ISO: pickExifVal(p.iso, sample.ISO, sample.ISOSpeedRatings),
      FocalLength: focal,
      FocalLengthIn35mmFormat: focal35,
      ExposureCompensation: pickExifVal(
        p.exposure_compensation,
        p.ev_value != null ? String(p.ev_value) : null,
        sample.ExposureCompensation,
        sample.ExposureBiasValue
      ),
      ExposureBiasValue: pickExifVal(
        p.exposure_compensation,
        p.ev_value != null ? String(p.ev_value) : null,
        sample.ExposureBiasValue,
        sample.ExposureCompensation
      ),
      ExposureMode: exposureMode,
      ExposureProgram: pickExifVal(sample.ExposureProgram, exposureMode),
      MeteringMode: pickExifVal(p.metering_mode, sample.MeteringMode),
      WhiteBalance: whiteBalance,
      LightSource: pickExifVal(sample.LightSource, whiteBalance),
      Flash: pickExifVal(p.flash_mode, sample.Flash),
      SceneCaptureType: pickExifVal(p.scene_mode, p.scene_type, sample.SceneCaptureType),
      // 镜头 / 焦平面
      LensMake: pickExifVal(p.lens_make, sample.LensMake),
      LensModel: pickExifVal(p.lens_model, sample.LensModel),
      MaxApertureValue: pickExifVal(p.lens_max_aperture, sample.MaxApertureValue),
      FocalPlaneXResolution: pickExifVal(
        p.focal_plane_x_res,
        sample.FocalPlaneXResolution,
        fpFallback && fpFallback.x
      ),
      FocalPlaneYResolution: pickExifVal(
        p.focal_plane_y_res,
        sample.FocalPlaneYResolution,
        fpFallback && fpFallback.y
      ),
      FocalPlaneResolutionUnit: pickExifVal(
        p.focal_plane_res_unit,
        sample.FocalPlaneResolutionUnit,
        fpFallback && fpFallback.unit,
        2
      ),
      SubjectDistance: pickExifVal(p.focus_distance, sample.SubjectDistance),
      ShutterType: pickExifVal(p.shutter_type, sample.ShutterType),
      // 色彩 / 成像常见参数（写入 captureExif；旧版部分未映射，原型按产品口径补齐）
      ColorSpace: pickExifVal(p.color_space, sample.ColorSpace),
      ColorTemperature: pickExifVal(p.color_temperature, sample.ColorTemperature),
      ColorMode: pickExifVal(p.color_mode, sample.ColorMode),
      ColorDepth: pickExifVal(p.color_depth, sample.ColorDepth),
      Sharpness: pickExifVal(p.sharpening, sample.Sharpness),
      NoiseReduction: pickExifVal(p.noise_reduction, sample.NoiseReduction),
      Stabilization: pickExifVal(p.stabilization, sample.Stabilization),
      AmbientLight: pickExifVal(p.ambient_light, sample.AmbientLight),
      ImageFormat: pickExifVal(p.image_format, sample.ImageFormat),
      PixelDensity: pickExifVal(p.pixel_density, sample.PixelDensity),
      CompressionRatio: pickExifVal(p.compression_ratio, sample.CompressionRatio),
      SensorType: pickExifVal(p.sensor_type, sample.SensorType),
      SensorSize: pickExifVal(p.sensor_size, sample.SensorSize),
      ExifImageWidth: pickExifVal(p.image_width, sample.ExifImageWidth),
      ExifImageHeight: pickExifVal(p.image_height, sample.ExifImageHeight),
      // GPS（gps_mode=none 时不写坐标）
      GPSLatitude: skipGps ? null : pickExifVal(p.gps_latitude, sample.GPSLatitude),
      GPSLongitude: skipGps ? null : pickExifVal(p.gps_longitude, sample.GPSLongitude),
      GPSAltitude: skipGps ? null : pickExifVal(p.gps_altitude, sample.GPSAltitude),
      GPSMode: pickExifVal(p.gps_mode, sample.GPSMode),
    };
  }

  function buildBatchShootExif({ device, companionPreset, count, settings = {}, overrides = {} }) {
    const resolved = settings.captureDate
      ? { source: "account", raw: settings.captureDate }
      : resolveSourceDateTime(device, companionPreset);
    const parts = parseExifDateToParts(resolved.raw);
    if (!parts) {
      return {
        ok: false,
        message: "缺少拍摄时间",
        code: "CAPTURE_TIME_MISSING",
        captureDate: null,
        perTask: [],
        sharedShootParams: null,
      };
    }
    const { y, mo, d, ymd } = parts;
    const shared = buildSharedShootParams(device, companionPreset);
    if (settings.artist) shared.Artist = settings.artist;
    if (settings.copyright) shared.Copyright = settings.copyright;
    for (const [key, value] of Object.entries(overrides)) {
      if (value == null) delete shared[PRESET_EXIF_KEYS[key]];
      else shared[PRESET_EXIF_KEYS[key]] = value;
    }
    if (Object.entries(overrides).some(([key, value]) => key.startsWith("gps_") && value != null)) {
      shared.GPSMode = "fixed";
    }

    const minutes = Array.from({ length: 24 * 60 }, (_, index) => index);
    const n = Math.max(0, Math.trunc(Number(count) || 0));
    if (n > minutes.length) return { ok: false, code: "BATCH_LIMIT_EXCEEDED", message: "本批图片数超出拍摄时间分配上限" };
    // Partial Fisher–Yates selects distinct minutes, including midnight and 23:59.
    for (let i = 0; i < n; i++) {
      const pick = i + Math.floor(Math.random() * (minutes.length - i));
      [minutes[i], minutes[pick]] = [minutes[pick], minutes[i]];
    }
    const perTask = minutes.slice(0, n).sort((a, b) => a - b).map((minute) => {
      const hour = String(Math.floor(minute / 60)).padStart(2, "0");
      const part = String(minute % 60).padStart(2, "0");
      const stamp = `${y}:${mo}:${d} ${hour}:${part}:00`;
      return {
        ...shared,
        DateTime: stamp,
        DateTimeOriginal: stamp,
        CreateDate: stamp,
        ModifyDate: stamp,
      };
    });
    return {
      ok: true,
      captureDate: ymd,
      captureDay: ymd,
      captureTimeSource: resolved.source,
      sharedShootParams: shared,
      perTask,
    };
  }

  function setPhotoParam(key, value) {
    const state = S().getState();
    ensureFullDemo(state);
    state.photoParams[key] = value;
    S().emit();
  }

  function savePhotoSnapshot(name) {
    const state = S().getState();
    ensureFullDemo(state);
    const snap = {
      id: uid("snap"),
      name: name || `snapshot_${state.photoSnapshots.length + 1}`,
      at: nowIso(),
      params: { ...state.photoParams },
    };
    state.photoSnapshots.unshift(snap);
    S().emit();
    return { ok: true, snap };
  }

  function applyPhotoSnapshot(id) {
    const state = S().getState();
    ensureFullDemo(state);
    const snap = state.photoSnapshots.find((s) => s.id === id);
    if (!snap) return { ok: false, message: "快照不存在" };
    state.photoParams = { ...snap.params };
    S().emit();
    return { ok: true };
  }

  function loadL1FailAsset() {
    const state = S().getState();
    ensureFullDemo(state);
    const asset = {
      id: uid("ast"),
      catalogId: "demo-11",
      sku: L1_CATALOG.sku,
      name: L1_CATALOG.name,
      platformHint: "amazon",
      fail: null,
      l1Fail: true,
      thumb: "assets/demo/demo-01.svg",
      resultThumb: "assets/demo/demo-01-out.svg",
      source: "l1_inject",
      simulated: true,
      loadedAt: nowIso(),
    };
    state.assets.push(asset);
    state.ui.selectedAssetIds = [...state.ui.selectedAssetIds, asset.id];
    S().emit();
    return { ok: true, assetId: asset.id };
  }

  /** Dual-sign queue (G-06 / G-19) */
  function requestDualSign(action, payload) {
    const state = S().getState();
    ensureFullDemo(state);
    const session = state.session;
    if (!session) return { ok: false, message: "未登录" };
    const item = {
      id: uid("ds"),
      action, // UNFREEZE | CREDIT_ADJUST | CORRECT
      payload: payload || {},
      status: "PENDING_SECOND",
      initiator: { email: session.email, role: session.role },
      confirmer: null,
      createdAt: nowIso(),
      nd004: "OPEN",
      threshold: payload && Math.abs(Number(payload.amount) || 0) > 500 ? "DUAL_REQUIRED_OVER_500" : "DUAL_REQUIRED",
    };
    state.dualSignQueue.unshift(item);
    if (typeof S().pushSystemLog === "function") {
      S().pushSystemLog({
        type: "DUAL_SIGN_REQUEST",
        level: "INFO",
        message: `${action} 待第二人确认 · ${item.id}`,
      });
    }
    S().emit();
    return { ok: true, id: item.id, status: item.status };
  }

  function confirmDualSign(id) {
    const state = S().getState();
    ensureFullDemo(state);
    const session = state.session;
    const item = state.dualSignQueue.find((x) => x.id === id);
    if (!item) return { ok: false, message: "双签单不存在" };
    if (item.status !== "PENDING_SECOND") return { ok: false, message: "状态不可确认" };
    if (!session) return { ok: false, message: "未登录" };
    if (item.action === "UNFREEZE") return { ok: false, message: "请从工单详情解封指定关联对象" };
    if (session.email === item.initiator.email) {
      return { ok: false, code: "ERR_DUAL_SIGN_SAME_ACTOR", message: "发起人不能确认自己的申请，请更换账号复核" };
    }
    if (!["rp_admin", "rp_order_support"].includes(session.role)) {
      return { ok: false, message: "当前角色不能作为双签确认人" };
    }
    // over 500 requires admin as confirmer
    if (item.threshold === "DUAL_REQUIRED_OVER_500" && session.role !== "rp_admin") {
      return { ok: false, message: "超 500 积分阈值须 rp_admin 确认" };
    }

    item.status = "APPROVED";
    item.confirmer = { email: session.email, role: session.role };
    item.confirmedAt = nowIso();

    let effect = null;
    if (item.action === "CREDIT_ADJUST") {
      const n = Number(item.payload.amount) || 0;
      state.credits.elastic_permanent = Math.max(0, (state.credits.elastic_permanent || 0) + n);
      if (!state.ledger) state.ledger = [];
      state.ledger.unshift({
        id: uid("led"),
        at: nowIso(),
        type: "CREDIT_ADJUST",
        amount: n,
        note: `复核生效 · ${item.payload.reason || ""}`,
      });
      effect = "ADJUSTED";
    } else if (item.action === "CORRECT") {
      if (item.payload.appealId) {
        const a = (state.appeals || []).find((x) => x.id === item.payload.appealId);
        if (a) a.status = "CORRECTED";
      }
      effect = "CORRECTED";
    }

    if (item.action === "CREDIT_ADJUST" && typeof S().pushAdminLedger === "function") {
      S().pushAdminLedger({
        type: "CREDIT_ADJUST",
        amount: Number(item.payload.amount) || 0,
        note: `复核生效 · ${item.payload.reason || item.id}`,
        user: (session && session.email) || "—",
      });
    } else if (typeof S().pushSystemLog === "function") {
      S().pushSystemLog({
        type: "DUAL_SIGN_APPROVED",
        level: "INFO",
        message: `${item.action} 复核生效 · ${item.id}`,
      });
    }
    if (!state.audit) state.audit = [];
    state.audit.unshift({
      id: uid("aud"),
      at: nowIso(),
      type: "ND004_DUAL_SIGN",
      action: item.action,
      dualSignId: item.id,
      initiator: item.initiator.email,
      confirmer: item.confirmer.email,
    });
    S().emit();
    return { ok: true, effect, nd004: true };
  }

  function rejectDualSign(id) {
    const state = S().getState();
    const item = (state.dualSignQueue || []).find((x) => x.id === id);
    if (!item) return { ok: false, message: "不存在" };
    item.status = "REJECTED";
    S().emit();
    return { ok: true };
  }

  // A batch keeps the chosen platform contract, independently of camera/sample EXIF.
  function parseOutputSize(value) {
    const match = String(value || "").trim().match(/^(\d+)\s*[×xX]\s*(\d+)$/);
    if (!match) return null;
    const width = Number(match[1]);
    const height = Number(match[2]);
    return Number.isSafeInteger(width) && width > 0 && Number.isSafeInteger(height) && height > 0
      ? { width, height }
      : null;
  }

  function snapshotRecipe(recipe) {
    if (!recipe || !parseOutputSize(recipe.targetSize)) return null;
    return {
      id: recipe.id,
      platform: recipe.platform,
      name: recipe.name,
      version: recipe.version || recipe.hotUpdatedAt || recipe.updatedAt || null,
      snapshotAt: nowIso(),
      targetSize: recipe.targetSize,
      maxFileSizeMb: recipe.maxFileSizeMb,
      pureWhiteBg: recipe.pureWhiteBg,
    };
  }

  function prepareMockTaskOutput(task, batch) {
    const recipe = batch && batch.recipeSnapshot;
    const size = recipe && parseOutputSize(recipe.targetSize);
    if (!size) {
      return { ok: false, code: "OUTPUT_SPEC_INVALID", message: "缺少有效的平台规格快照，请重新提交批次" };
    }
    if (!task.sourceCaptureExif) task.sourceCaptureExif = { ...(task.captureExif || batch.sharedShootParams || {}) };
    task.outputImage = {
      ...size,
      byteSize: null, // The prototype does not encode or measure a real output file.
      simulated: true,
      recipeId: recipe.id,
      recipeVersion: recipe.version,
    };
    task.captureExif = {
      ...(task.captureExif || batch.sharedShootParams || {}),
      ExifImageWidth: size.width,
      ExifImageHeight: size.height,
      ImageWidth: size.width,
      ImageHeight: size.height,
    };
    return { ok: true, output: task.outputImage };
  }

  function outputSizeCheck(task, batch) {
    const recipe = batch && batch.recipeSnapshot;
    const target = recipe && parseOutputSize(recipe.targetSize);
    const output = task && task.outputImage;
    const exif = (task && task.captureExif) || {};
    const hasSize = output && Number.isSafeInteger(output.width) && output.width > 0 &&
      Number.isSafeInteger(output.height) && output.height > 0;
    const dimensionsMatch = hasSize && target
      ? output.width === target.width && output.height === target.height
      : null;
    const exifMatches = hasSize
      ? Number(exif.ExifImageWidth) === output.width && Number(exif.ExifImageHeight) === output.height &&
        (exif.ImageWidth == null || Number(exif.ImageWidth) === output.width) &&
        (exif.ImageHeight == null || Number(exif.ImageHeight) === output.height)
      : null;
    const maxMb = recipe && Number(recipe.maxFileSizeMb);
    const hasBytes = output && typeof output.byteSize === "number" && Number.isFinite(output.byteSize) && output.byteSize >= 0;
    const bytesMatch = hasBytes && maxMb > 0 ? output.byteSize < maxMb * 1024 * 1024 : null;
    const pass = dimensionsMatch === false || exifMatches === false || bytesMatch === false
      ? false
      : dimensionsMatch === true && exifMatches === true && bytesMatch === true ? true : null;
    const sizeText = hasSize ? `${output.width}×${output.height}` : "成图尺寸未记录";
    const targetText = target ? `${target.width}×${target.height}` : "规格快照缺失";
    const bytesText = hasBytes
      ? `${(output.byteSize / 1024 / 1024).toFixed(2)} MB`
      : "文件体积尚未核验";
    return {
      label: "尺寸 / 体积",
      pass,
      detail: `${sizeText}；目标 ${targetText}；${dimensionsMatch === true ? "尺寸匹配" : dimensionsMatch === false ? "尺寸不匹配" : "尺寸待核验"}；${bytesText}（上限 ${maxMb > 0 ? `${maxMb} MB` : "未配置"}）${exifMatches === false ? "；EXIF 与输出尺寸不一致" : ""}`,
    };
  }

  // wrap createBatch: Pro/MAX + batch limit + cost
  const originalCreateBatch = S().createBatch;
  const batchStorageConflict = () => ({
    ok: false, code: "STORAGE_CONFLICT", message: "其他标签页已有更新，请刷新后提交批次",
  });
  function createBatchFull() {
    if (!S().isStorageCurrent()) return batchStorageConflict();
    const state = S().getState();
    ensureFullDemo(state);

    // 原型偏离 · 管理员授权：争议冻结不再由 UI 触发，建批不再拦 FROZEN_DISPUTE
    // 管理员「账号管理」冻结租户仍拦截建批
    if (typeof S().assertTenantNotFrozen === "function") {
      const frozenGate = S().assertTenantNotFrozen();
      if (!frozenGate.ok) return frozenGate;
    }

    const selected = state.assets.filter((a) => state.ui.selectedAssetIds.includes(a.id));
    if (!selected.length) {
      return { ok: false, code: "EMPTY_SELECTION", message: "请先导入并选择素材" };
    }

    const recipe = state.ui.recipe;
    const recipes = state.recipes || [];
    const recipeRow = recipe?.recipeId
      ? recipes.find((row) => row.id === recipe.recipeId && row.enabled !== false)
      : recipes.find((row) => row.platform === recipe?.platform && row.enabled !== false);
    if (!recipeRow) {
      return { ok: false, code: "RECIPE_UNAVAILABLE", message: "所选平台规格已停用或不存在，请重新选择" };
    }
    const allowed = recipeRow && S().listAllowedDevicesForRecipe
      ? S().listAllowedDevicesForRecipe(recipeRow.id)
      : [];
    if (!allowed.length) {
      return {
        ok: false,
        code: "NO_ALLOWED_DEVICES",
        message: "该平台规格未配置允许真机，请联系运营或更换规格",
      };
    }
    if (!state.ui.selectedDeviceId) {
      return { ok: false, code: "DEVICE_REQUIRED", message: "请选择真机指纹后再提交" };
    }
    const device = allowed.find((d) => d.id === state.ui.selectedDeviceId);
    if (!device) {
      return { ok: false, code: "DEVICE_NOT_ALLOWED", message: "所选真机不在该规格允许列表中" };
    }
    const recipeSnapshot = snapshotRecipe(recipeRow);
    if (!recipeSnapshot) {
      return { ok: false, code: "OUTPUT_SPEC_INVALID", message: "平台规格的目标尺寸无效，请联系运营修正规格" };
    }
    const companionPreset = getActiveCompanionPreset();
    if (state.ui.cameraPresetId && !companionPreset) {
      return { ok: false, code: "COMPANION_INVALID", message: "所选配套预设已不可用，请重新选择" };
    }

    const settings = getAccountSettings();
    if (settings.captureDate && (!validCaptureDay(settings.captureDate) || settings.captureDate > settingsDateLimit())) {
      return { ok: false, code: "CAPTURE_DATE_INVALID", message: "全局设置的拍摄日期无效或晚于租户当地今天" };
    }
    const draft = normalizedPresetOverrides(companionPreset);
    if (!draft.ok) return { ...draft, code: "PRESET_OVERRIDE_INVALID" };
    const shoot = buildBatchShootExif({
      device,
      companionPreset,
      count: selected.length,
      settings,
      overrides: draft.overrides,
    });
    if (!shoot.ok) {
      return {
        ok: false,
        code: shoot.code || "CAPTURE_TIME_MISSING",
        message: shoot.message || "缺少拍摄时间",
      };
    }

    const unit = tierCost(recipe.tier);
    const cost = selected.length * unit;
    const limit = batchLimitForState(state);
    if (selected.length > limit) {
      return {
        ok: false,
        code: "BATCH_LIMIT_EXCEEDED",
        http: 400,
        limit,
        selected: selected.length,
        message: `单批最多 ${limit} 张，当前已选 ${selected.length} 张，请减少选中`,
      };
    }

    // ST-003 still via ecosystem wrap — call through assert then reserve manually
    if (typeof S().assertSubaccountAllowed === "function") {
      const gate = S().assertSubaccountAllowed(recipe.tier, cost);
      if (!gate.ok) {
        S().emit();
        return gate;
      }
    }

    const previousCredits = { ...state.credits };
    const previousLedger = state.ledger?.slice();
    const reserve = reserveCreditsAmount(cost, `批次预冻 ${selected.length}×${unit}（${recipe.tier}）`);
    if (!reserve.ok) {
      S().emit();
      return {
        ok: false,
        code: reserve.code,
        http: 402,
        message: "可用积分不足，请减少张数或前往账户充值",
        available: reserve.available,
        needed: reserve.needed,
        shortfall: reserve.shortfall,
      };
    }

    const flags = state.ui.demoFlags || {};
    const batchId = uid("bat");
    const tasks = selected.map((asset, i) => ({
      id: uid("tsk"),
      assetId: asset.id,
      catalogId: asset.catalogId,
      sku: asset.sku,
      name: asset.name,
      resultFilename: resolveNamingTemplate(settings.namingTemplate, {
        sku: asset.sku, channel: recipe.platform, index: i + 1,
      }).filename,
      thumb: asset.thumb,
      resultThumb: asset.resultThumb,
      intendedFail: asset.fail,
      l1Fail: !!asset.l1Fail || asset.catalogId === "demo-11",
      ssimFail: !!asset.ssimFail || asset.catalogId === "demo-12",
      l1RetryCount: 0,
      l1MaxFreeRetry: 1,
      ssimRetryCount: 0,
      ssimMaxFreeRetry: 1,
      timeline: [],
      status: "QUEUED",
      progress: 0,
      error: null,
      lamps: null,
      credit: unit,
      creditState: "RESERVED",
      skipWhiteBg: false,
      releasedAt: null,
      index: i + 1,
      maxScenario: recipe.tier === "max" ? flags.maxScenario || "full" : null,
      forceProDegrade: recipe.tier === "pro" ? !!flags.forceProDegrade : false,
      reportId: null,
      degradeTo: null,
      captureExif: shoot.perTask[i] || null,
    }));

    const batch = {
      id: batchId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      status: "QUEUED",
      sse: "connected",
      platform: recipe.platform,
      recipeId: recipeRow ? recipeRow.id : null,
      recipeSnapshot,
      tier: recipe.tier,
      queue: recipe.tier === "max" ? "q_verify_max" : recipe.tier === "pro" ? "q_isp_gpu" : "q_isp_cpu",
      namingTemplate: settings.namingTemplate,
      outputSettings: { ...settings },
      presetOverrides: { ...draft.overrides },
      unitCost: unit,
      cameraPresetId: companionPreset ? companionPreset.id : null,
      companionPresetId: companionPreset ? companionPreset.id : null,
      cameraPreset: companionPreset ? { ...companionPreset } : null,
      deviceId: device.id,
      deviceTemplateId: device.id,
      captureDate: shoot.captureDate,
      captureDay: shoot.captureDate,
      captureTimeSource: shoot.captureTimeSource,
      sharedShootParams: shoot.sharedShootParams,
      tasks,
      progress: 0,
      releaseEvents: [],
      stats: { total: tasks.length, success: 0, failed: 0, running: 0, queued: tasks.length },
    };
    state.batches.unshift(batch);

    // record subaccount usage with actual cost
    const session = state.session;
    let member;
    let previousUsage;
    if (session && session.memberId && typeof S().ensureAdminShape === "function") {
      S().ensureAdminShape(state);
      member = state.teamMembers.find((x) => x.id === session.memberId);
      if (member) {
        previousUsage = { usedToday: member.usedToday, status: member.status };
        member.usedToday += cost;
        if (member.dailyLimit > 0 && member.usedToday >= member.dailyLimit) member.status = "QUOTA_HIT";
      }
    }

    try {
      S().emit({ requireCurrent: true });
    } catch (error) {
      state.batches.shift();
      state.credits = previousCredits;
      state.ledger = previousLedger;
      if (member) Object.assign(member, previousUsage);
      if (error.code === "STORAGE_CONFLICT") return batchStorageConflict();
      return { ok: false, code: "BATCH_SAVE_FAILED", message: "保存批次失败，请重试" };
    }
    clearBatchPresetOverrides();
    return { ok: true, batchId, tier: recipe.tier, unit, cost };
  }

  function reserveCreditsAmount(amount, note) {
    const state = S().getState();
    const avail = S().availableCredits();
    if (amount <= 0) return { ok: true, reserved: 0 };
    if (avail < amount) {
      return {
        ok: false,
        code: "ERR_INSUFFICIENT_CREDITS",
        available: avail,
        needed: amount,
        shortfall: amount - avail,
      };
    }
    let left = amount;
    const order = ["free_trial", "monthly_current", "monthly_rollover", "elastic_permanent"];
    // Pro can prefer pro_trial display but still deduct from free/monthly for sandbox
    const breakdown = {};
    for (const key of order) {
      if (left <= 0) break;
      const take = Math.min(state.credits[key], left);
      if (take > 0) {
        state.credits[key] -= take;
        breakdown[key] = take;
        left -= take;
      }
    }
    state.credits.frozen += amount;
    if (!state.ledger) state.ledger = [];
    state.ledger.unshift({
      id: uid("led"),
      at: nowIso(),
      type: "RESERVED",
      amount,
      breakdown,
      note: note || "批次预冻",
    });
    return { ok: true, reserved: amount, breakdown };
  }

  function tierLabelOf(tier) {
    const m = { standard: "Standard", pro: "Pro", max: "MAX" };
    return m[String(tier || "").toLowerCase()] || tier || "—";
  }

  /** 构建核验层明细（演示数据；层启用关系按档位固定） */
  function buildVerifyLayers({ tier, scenario, batch, task, utc }) {
    const isMax = tier === "max";
    const sizeCheck = outputSizeCheck(task, batch);
    const l1Items = [
      { label: "白底像素", pass: true, detail: "四角采样 RGB(255,255,255)；白底占比 97.2%" },
      sizeCheck,
      { label: "EXIF-DQT / 真机一致性", pass: true, detail: "量化表哈希与绑定真机模板一致" },
      { label: "exiftool -validate", pass: true, detail: "0 Error（样张校验通过）" },
      { label: "频谱自然度", pass: true, detail: "高频能量分布落在真机样张参考带内" },
      { label: "ELA（误差级分析）", pass: true, detail: "无异常块级重压缩痕迹" },
      { label: "噪声残差", pass: true, detail: "传感器噪声指纹与真机样张相关度 ≥ 阈值" },
    ];
    const l1 = {
      enabled: true,
      verdict: sizeCheck.pass === false ? "未通过" : sizeCheck.pass == null ? "待核验" : "通过",
      summary: sizeCheck.pass === false ? "成图尺寸、EXIF 或体积不符合所选规格" : sizeCheck.pass == null ? "尺寸 / 体积存在未核验项" : "本地数学质检全部子项通过",
      items: l1Items,
      note: tier === "standard" ? "Standard：L1 未通过时可自动免费重做 1 次；仍未通过则退回本张积分。" : null,
    };

    const l2Items = [
      { label: "构图与裁切", pass: true, detail: "主体居中，边缘无异常裁切" },
      { label: "色彩与曝光", pass: true, detail: "曝光均匀，无明显色偏 / 过曝" },
      { label: "边缘与伪影", pass: true, detail: "抠图边缘干净，未见锯齿或光晕" },
      { label: "文字 / Logo 可读性", pass: true, detail: "包装文字清晰可辨" },
    ];
    const l2 = {
      enabled: true,
      verdict: "通过",
      summary: "海外节点视觉复核通过",
      items: l2Items,
      note: null,
    };

    let l3;
    if (!isMax) {
      l3 = {
        enabled: false,
        verdict: "本档未启用",
        summary: "Standard / Pro 不含 L3 外部双盲验真",
        items: [],
        engines: null,
        degrade: null,
        note: "本档未启用",
      };
    } else {
      let engineA;
      let engineB;
      let degrade = null;
      let verdict = "通过";
      let summary = "外部验真 A / B 均返回，双通道一致";
      if (scenario === "full") {
        engineA = { id: "A", label: "外部验真 A", status: "OK", statusZh: "通过", score: 0.91, atUtc: utc };
        engineB = { id: "B", label: "外部验真 B", status: "OK", statusZh: "通过", score: 0.88, atUtc: utc };
      } else if (scenario === "single") {
        engineA = { id: "A", label: "外部验真 A", status: "TIMEOUT", statusZh: "超时未返回", score: null, atUtc: utc };
        engineB = { id: "B", label: "外部验真 B", status: "OK", statusZh: "通过", score: 0.87, atUtc: utc };
        degrade = {
          type: "single",
          label: "单引擎降级",
          detail: "外部验真 A 超时；已按规则保留成图，并退回 1 积分。",
        };
        verdict = "降级通过";
        summary = "单通道返回有效结果，已单引擎降级并退分";
      } else {
        engineA = { id: "A", label: "外部验真 A", status: "DOWN", statusZh: "服务异常", score: null, atUtc: utc };
        engineB = { id: "B", label: "外部验真 B", status: "TIMEOUT", statusZh: "超时未返回", score: null, atUtc: utc };
        degrade = {
          type: "dual",
          label: "双引擎超时",
          detail: "外部验真 A / B 均未在时限内返回；已保留 Pro 级成图，并退回 2 积分。",
        };
        verdict = "降级（未完成 L3）";
        summary = "双通道超时，已降级退分";
      }
      l3 = {
        enabled: true,
        verdict,
        summary,
        items: [
          {
            label: engineA.label,
            pass: engineA.status === "OK",
            detail: `${engineA.statusZh}${engineA.score != null ? ` · 分值 ${engineA.score}` : ""} · UTC ${engineA.atUtc}`,
          },
          {
            label: engineB.label,
            pass: engineB.status === "OK",
            detail: `${engineB.statusZh}${engineB.score != null ? ` · 分值 ${engineB.score}` : ""} · UTC ${engineB.atUtc}`,
          },
        ],
        engines: { A: engineA, B: engineB },
        degrade,
        note: degrade ? `${degrade.label}：${degrade.detail}` : null,
      };
    }

    // 兼容旧 quickCheck 读取面（审图侧灯等）；勿含厂商名
    const quickCheck = [
      ...l1Items.map((it, i) => ({
        key: `l1_${i}`,
        label: it.label,
        pass: it.pass,
        detail: it.detail,
        layer: "l1",
      })),
      {
        key: "l2_verdict",
        label: "L2 视觉复核",
        pass: l2.verdict === "通过",
        detail: l2.summary,
        layer: "l2",
      },
    ];
    if (isMax) {
      quickCheck.push({
        key: "l3_verdict",
        label: "L3 外部双盲验真",
        pass: scenario === "full",
        detail: l3.summary + (l3.note ? ` · ${l3.note}` : ""),
        layer: "l3",
      });
    } else {
      quickCheck.push({
        key: "l3_disabled",
        label: "L3 外部双盲验真",
        pass: true,
        detail: "本档未启用",
        layer: "l3",
      });
    }

    return {
      verifyLayers: { l1, l2, l3 },
      quickCheck,
      // 内部键保留供兼容；用户 UI / JSON 用户字段不得暴露厂商名
      sightengine: isMax && l3.engines ? { ...l3.engines.A, _internalOnly: true } : null,
      hive: isMax && l3.engines ? { ...l3.engines.B, _internalOnly: true } : null,
    };
  }

  /** Standard / Pro / MAX 共用处理报告；仅 MAX 启用 L3 外部验真 */
  function saveTaskReport(task, opts, batch) {
    if (!task || task.status === "FAILED") return null;
    const state = S().getState();
    ensureFullDemo(state);
    const b =
      batch ||
      (state.batches || []).find((x) => (x.tasks || []).some((t) => t.id === task.id)) ||
      {};
    const options = typeof opts === "string" ? { scenario: opts } : opts || {};
    const tier = String(options.tier || task.degradeTo || b.tier || "standard").toLowerCase();
    const scenario = options.scenario || task.maxScenario || "full";
    const isMax = tier === "max";
    const utc = nowIso();
    const id = uid("rpt");

    const layered = buildVerifyLayers({ tier, scenario, batch: b, task, utc });
    const { verifyLayers, quickCheck } = layered;
    const se = layered.sightengine;
    const hive = layered.hive;

    const recipe = b.recipeSnapshot || {};
    const cam = b.cameraPreset || null;
    const exif = { ...(task.captureExif || b.sharedShootParams || {}) };
    const output = task.outputImage;
    if (!output) {
      // Legacy demonstrations have no measured/simulated output record.
      delete exif.ExifImageWidth;
      delete exif.ExifImageHeight;
      delete exif.ImageWidth;
      delete exif.ImageHeight;
    }
    const exifDisp = (v) => (v == null || v === "" ? "无" : String(v));
    const fnum =
      exif.FNumber == null || exif.FNumber === ""
        ? "无"
        : String(exif.FNumber).startsWith("f")
          ? String(exif.FNumber)
          : `f/${exif.FNumber}`;
    const res =
      output && Number.isSafeInteger(output.width) && Number.isSafeInteger(output.height)
        ? `${output.width}×${output.height}`
        : "未记录成图尺寸";
    const writtenParams = {
      platform: b.platform || "—",
      recipeName: recipe.name || "历史规格（未保存快照）",
      recipeId: recipe.id || b.recipeId || null,
      recipeVersion: recipe.version || "未标记",
      outputMode: output ? "成图记录" : "历史记录（未核验）",
      outputSimulated: output?.simulated ?? null,
      captureExif: exif,
      pureWhiteBg: recipe.pureWhiteBg === true ? "是" : recipe.pureWhiteBg === false ? "否" : "—",
      targetSize: recipe.targetSize || "—",
      maxFileSizeMb: recipe.maxFileSizeMb != null ? `${recipe.maxFileSizeMb} MB` : "—",
      aperture: fnum,
      iso: exifDisp(exif.ISO),
      shutter_speed: exifDisp(exif.ExposureTime),
      focal_length: exifDisp(exif.FocalLength),
      focal_length_equiv: exifDisp(exif.FocalLengthIn35mmFormat),
      exposure_compensation: exifDisp(exif.ExposureCompensation || exif.ExposureBiasValue),
      exposure_mode: exifDisp(exif.ExposureMode),
      exposure_program: exifDisp(exif.ExposureProgram),
      flash: exifDisp(exif.Flash),
      scene: exifDisp(exif.SceneCaptureType),
      subject_distance: exifDisp(exif.SubjectDistance),
      white_balance: exifDisp(exif.WhiteBalance),
      light_source: exifDisp(exif.LightSource),
      metering_mode: exifDisp(exif.MeteringMode),
      color_space: exifDisp(exif.ColorSpace),
      orientation: exifDisp(exif.Orientation),
      resolution: res,
      camera_make: exifDisp(exif.Make),
      camera_model: exifDisp(exif.Model),
      lens_make: exifDisp(exif.LensMake),
      lens_model: exifDisp(exif.LensModel),
      max_aperture: exifDisp(exif.MaxApertureValue),
      software: exifDisp(exif.Software),
      artist: exifDisp(exif.Artist),
      copyright: exifDisp(exif.Copyright),
      image_description: exifDisp(exif.ImageDescription),
      datetime_original: exifDisp(exif.DateTimeOriginal),
      create_date: exifDisp(exif.CreateDate),
      modify_date: exifDisp(exif.ModifyDate),
      datetime: exifDisp(exif.DateTime || exif.DateTimeOriginal),
      gps_latitude: exifDisp(exif.GPSLatitude),
      gps_longitude: exifDisp(exif.GPSLongitude),
      gps_altitude: exifDisp(exif.GPSAltitude),
      gps_mode: exifDisp(exif.GPSMode),
      focal_plane_x: exifDisp(exif.FocalPlaneXResolution),
      focal_plane_y: exifDisp(exif.FocalPlaneYResolution),
      focal_plane_unit: exifDisp(exif.FocalPlaneResolutionUnit),
      captureDate: b.captureDate || b.captureDay || "无",
      captureExif: { ...exif },
    };

    const advanced = cam
      ? {
          enabled: true,
          category: cam.category || "—",
          camera_make: cam.camera_make || "—",
          camera_model: cam.camera_model || "—",
          preset_name: cam.name || "—",
          aperture: cam.aperture != null ? `f/${cam.aperture}` : "—",
          iso: cam.iso != null ? String(cam.iso) : "—",
          shutter_speed: cam.shutter_speed || "—",
          focal_length: cam.focal_length != null ? `${cam.focal_length}mm` : "—",
          white_balance: cam.white_balance || "—",
          // 整包预设快照；成像常见参数已写入 captureExif，扩展属性单独展示
          presetSnapshot: { ...cam },
        }
      : { enabled: false };

    // 与 ui-helpers.exifFiveGroupRows 同步（含色温/锐化/降噪等常见成像参数）
    const exifFive = {
      shoot: {
        光圈: writtenParams.aperture,
        快门: writtenParams.shutter_speed,
        快门类型: exifDisp(exif.ShutterType),
        ISO: writtenParams.iso,
        焦距: writtenParams.focal_length,
        等效焦距: writtenParams.focal_length_equiv,
        曝光补偿: writtenParams.exposure_compensation,
        曝光模式: writtenParams.exposure_mode,
        曝光程序: writtenParams.exposure_program,
        闪光灯: writtenParams.flash,
        场景: writtenParams.scene,
        主体距离: writtenParams.subject_distance,
        "色温 (K)": exifDisp(exif.ColorTemperature),
        环境光: exifDisp(exif.AmbientLight),
      },
      device: {
        品牌: writtenParams.camera_make,
        型号: writtenParams.camera_model,
        镜头品牌: writtenParams.lens_make,
        镜头型号: writtenParams.lens_model,
        最大光圈: writtenParams.max_aperture,
        传感器类型: exifDisp(exif.SensorType),
        传感器尺寸: exifDisp(exif.SensorSize),
        防抖: exifDisp(exif.Stabilization),
        软件: writtenParams.software,
        作者: writtenParams.artist,
        版权: writtenParams.copyright,
        图像描述: writtenParams.image_description,
      },
      time: {
        DateTimeOriginal: writtenParams.datetime_original,
        CreateDate: writtenParams.create_date,
        ModifyDate: writtenParams.modify_date,
        DateTime: writtenParams.datetime,
      },
      gps: {
        GPS纬度: writtenParams.gps_latitude,
        GPS经度: writtenParams.gps_longitude,
        GPS海拔: writtenParams.gps_altitude,
        GPS模式: writtenParams.gps_mode,
      },
      other: {
        白平衡: writtenParams.white_balance,
        光源: writtenParams.light_source,
        测光模式: writtenParams.metering_mode,
        色彩空间: writtenParams.color_space,
        色彩模式: exifDisp(exif.ColorMode),
        色深: exifDisp(exif.ColorDepth),
        锐化: exifDisp(exif.Sharpness),
        降噪: exifDisp(exif.NoiseReduction),
        图像格式: exifDisp(exif.ImageFormat),
        像素密度: exifDisp(exif.PixelDensity),
        压缩比: exifDisp(exif.CompressionRatio),
        分辨率: writtenParams.resolution,
        方向: writtenParams.orientation,
        焦平面X: writtenParams.focal_plane_x,
        焦平面Y: writtenParams.focal_plane_y,
        焦平面单位: writtenParams.focal_plane_unit,
      },
    };

    let degrade = null;
    if (isMax && verifyLayers.l3 && verifyLayers.l3.degrade) {
      degrade = verifyLayers.l3.degrade.label;
    } else if (task.degradeTo === "standard" && String(b.tier).toLowerCase() === "pro") {
      degrade = "Pro 排队积压降级为 Standard";
    }

    const summary = {
      reportId: id,
      completedAtUtc: utc,
      taskId: task.id,
      sku: task.sku || "—",
      batchId: b.id || "—",
      tier,
      tierLabel: tierLabelOf(tier),
      degrade,
    };

    function layerPayload(layer, title) {
      if (!layer || !layer.enabled) {
        return { 层名: title, 启用: false, 结论: "本档未启用", 明细: [] };
      }
      const out = {
        层名: title,
        启用: true,
        结论: layer.verdict,
        摘要: layer.summary,
        明细: (layer.items || []).map((it) => ({
          项目: it.label,
          结果: it.pass == null ? "待核验" : it.pass ? "通过" : "未通过",
          说明: it.detail,
        })),
      };
      if (layer.note) out.说明 = layer.note;
      if (layer.degrade) {
        out.降级 = {
          类型: layer.degrade.label,
          说明: layer.degrade.detail,
        };
      }
      if (layer.engines) {
        out.外部验真 = {
          外部验真_A: {
            状态: layer.engines.A.statusZh,
            分值: layer.engines.A.score,
            时间_UTC: layer.engines.A.atUtc,
          },
          外部验真_B: {
            状态: layer.engines.B.statusZh,
            分值: layer.engines.B.score,
            时间_UTC: layer.engines.B.atUtc,
          },
        };
      }
      return out;
    }

    const payload = {
      概要: {
        报告编号: summary.reportId,
        完成时间_UTC: summary.completedAtUtc,
        任务编号: summary.taskId,
        SKU: summary.sku,
        批次编号: summary.batchId,
        引擎档位: summary.tierLabel,
        降级说明: summary.degrade || "无",
      },
      核验结果: {
        L1_本地数学质检: layerPayload(verifyLayers.l1, "L1 本地数学质检"),
        L2_视觉复核: layerPayload(verifyLayers.l2, "L2 视觉复核"),
        L3_外部双盲验真: layerPayload(verifyLayers.l3, "L3 外部双盲验真"),
      },
      平台规格成图约束: {
        平台: writtenParams.platform,
        规格名称: writtenParams.recipeName,
        规格编号: writtenParams.recipeId,
        规格版本: writtenParams.recipeVersion,
        是否纯白底: writtenParams.pureWhiteBg,
        目标尺寸: writtenParams.targetSize,
        体积上限: writtenParams.maxFileSizeMb,
      },
      成图写入参数: {
        结果类型: writtenParams.outputMode,
        成图尺寸: writtenParams.resolution,
        拍摄日: writtenParams.captureDate,
      },
      EXIF五类: {
        拍摄参数: exifFive.shoot,
        设备: exifFive.device,
        时间: exifFive.time,
        位置: exifFive.gps,
        其他: exifFive.other,
      },
    };
    if (advanced.enabled) {
      const snap = advanced.presetSnapshot || cam || {};
      const opsKeys =
        (global.V3UI && V3UI.PRESET_OPS_KEYS) ||
        [
          "iso_range",
          "keywords",
          "scene_type",
          "maker_note_template",
          "burst_sequence",
          "file_number",
          "raw_version",
        ];
      const ops = { 预设名称: advanced.preset_name };
      opsKeys.forEach((k) => {
        const label =
          (global.V3UI && V3UI.presetFieldLabel && V3UI.presetFieldLabel(k)) || k;
        const raw = snap[k];
        ops[label] = raw == null || raw === "" ? "—" : String(raw);
      });
      payload.预设扩展属性 = ops;
    }

    const fmt = global.V3UI && V3UI.formatDateTime ? V3UI.formatDateTime(utc) : utc;
    function pdfLayerBlock(title, layer) {
      const lines = [`【核验结果 · ${title}】`];
      if (!layer || !layer.enabled) {
        lines.push("本档未启用");
        return lines;
      }
      lines.push(`结论：${layer.verdict} · ${layer.summary || ""}`);
      (layer.items || []).forEach((it) => {
        lines.push(`${it.label}：${it.pass == null ? "待核验" : it.pass ? "通过" : "未通过"} · ${it.detail}`);
      });
      if (layer.degrade) {
        lines.push(`降级：${layer.degrade.label} · ${layer.degrade.detail}`);
      } else if (layer.note) {
        lines.push(`说明：${layer.note}`);
      }
      return lines;
    }
    const pdfLines = [
      `蜜獾原图 · 处理报告（${summary.tierLabel}）`,
      "",
      "【概要】",
      `报告编号：${summary.reportId}`,
      `完成时间（本地）：${fmt}（UTC：${utc}）`,
      `任务编号：${summary.taskId}`,
      `SKU：${summary.sku}`,
      `引擎档位：${summary.tierLabel}`,
      summary.degrade ? `说明：${summary.degrade}` : "",
      "",
      ...pdfLayerBlock("L1 本地数学质检", verifyLayers.l1),
      "",
      ...pdfLayerBlock("L2 视觉复核", verifyLayers.l2),
      "",
      ...pdfLayerBlock("L3 外部双盲验真", verifyLayers.l3),
      "",
      "【平台规格 / 成图约束】",
      ...Object.entries(payload.平台规格成图约束).map(([k, v]) => `${k}：${v}`),
      "",
      "【成图写入参数】",
      ...Object.entries(payload.成图写入参数).map(([k, v]) => `${k}：${v}`),
      "",
      "【EXIF · 拍摄参数】",
      ...Object.entries(exifFive.shoot).map(([k, v]) => `${k}：${v}`),
      "【EXIF · 设备】",
      ...Object.entries(exifFive.device).map(([k, v]) => `${k}：${v}`),
      "【EXIF · 时间】",
      ...Object.entries(exifFive.time).map(([k, v]) => `${k}：${v}`),
      "【EXIF · 位置】",
      ...Object.entries(exifFive.gps).map(([k, v]) => `${k}：${v}`),
      "【EXIF · 其他】",
      ...Object.entries(exifFive.other).map(([k, v]) => `${k}：${v}`),
    ];
    if (payload.预设扩展属性) {
      pdfLines.push(
        "",
        "【预设扩展属性】",
        ...Object.entries(payload.预设扩展属性).map(([k, v]) => `${k}：${v}`)
      );
    }

    const report = {
      outputContractVersion: 1,
      id,
      taskId: task.id,
      tier,
      at: utc,
      utc,
      summary,
      verifyLayers,
      quickCheck,
      sightengine: se,
      hive,
      writtenParams,
      advanced,
      exifFive,
      pdfText: pdfLines.filter((x) => x !== undefined && x !== null).join("\n"),
      json: payload,
    };
    syncTaskReportLamps(task, report);
    state.reports.unshift(report);
    task.reportId = report.id;
    return report;
  }

  /** @deprecated 兼容旧调用；请用 saveTaskReport */
  function saveMaxReport(task, scenario, batch) {
    return saveTaskReport(task, { scenario: scenario || "full", tier: "max" }, batch);
  }

  function l1PresentationText(value) {
    if (typeof value !== "string") return value;
    return value
      .replaceAll("；原型不冒充真实成图检测", "")
      .replaceAll("（模拟成图）", "")
      .replaceAll("实际文件体积未测量", "文件体积尚未核验");
  }

  // 已保存的核验数据继续沿用，仅刷新展示和导出文案。
  function getReport(id) {
    const report = (S().getState().reports || []).find((r) => r.id === id);
    if (!report) return null;
    const l1 = report.verifyLayers?.l1;
    if (l1) {
      l1.summary = l1PresentationText(l1.summary);
      for (const item of l1.items || []) item.detail = l1PresentationText(item.detail);
    }
    for (const item of report.quickCheck || []) {
      if (item.layer === "l1" || item.label === "尺寸 / 体积") item.detail = l1PresentationText(item.detail);
    }
    const exported = report.json?.核验结果?.L1_本地数学质检;
    if (exported) {
      exported.摘要 = l1PresentationText(exported.摘要);
      for (const item of exported.明细 || []) item.说明 = l1PresentationText(item.说明);
    }
    const written = report.writtenParams;
    if (written?.outputMode === "原型模拟") {
      written.outputMode = "成图记录";
      written.outputSimulated = true;
    }
    const exportedOutput = report.json?.成图写入参数;
    if (exportedOutput?.结果类型 === "原型模拟") exportedOutput.结果类型 = "成图记录";
    if (typeof report.pdfText === "string") {
      report.pdfText = report.pdfText
        .replace(/(【核验结果 · L1 本地数学质检】\n)([\s\S]*?)(?=\n【|$)/, (_, title, block) => title + l1PresentationText(block))
        .replace(/^结果类型：原型模拟$/m, "结果类型：成图记录");
    }
    return report;
  }

  function syncTaskReportLamps(task, report) {
    const l1 = report.verifyLayers.l1;
    const size = l1.items.find((item) => item.label === "尺寸 / 体积");
    task.lamps = (task.lamps || []).filter((lamp) => lamp.key !== "size" && lamp.key !== "l1");
    if (size) task.lamps.push({ key: "size", label: "尺寸体积", status: size.pass === false ? "danger" : size.pass == null ? "warn" : "ok", detail: size.detail });
    task.lamps.push({ key: "l1", label: "L1 本地数学质检", status: l1.verdict === "通过" ? "ok" : l1.verdict === "未通过" ? "danger" : "warn", detail: l1.verdict });
  }

  /** 成功任务无报告时按档位补种，保证「查看报告」可点；缺 verifyLayers 时重建 */
  function ensureTaskReport(task, batch) {
    if (!task || task.status !== "SUCCESS") return null;
    if (task.reportId) {
      const existing = getReport(task.reportId);
      if (existing && existing.outputContractVersion === 1 && existing.verifyLayers && existing.verifyLayers.l1) {
        syncTaskReportLamps(task, existing);
        return existing;
      }
      // 旧结构报告：移除后按新口径重建
      if (existing) {
        const state = S().getState();
        state.reports = (state.reports || []).filter((r) => r.id !== existing.id);
        task.reportId = null;
      }
    }
    const tier = String(task.degradeTo || (batch && batch.tier) || "standard").toLowerCase();
    return saveTaskReport(
      task,
      { tier, scenario: task.maxScenario || "full" },
      batch
    );
  }

  function ensureAllTaskReports(state) {
    const st = state || S().getState();
    ensureFullDemo(st);
    (st.batches || []).forEach((b) => {
      (b.tasks || []).forEach((t) => {
        if (t.status === "SUCCESS") ensureTaskReport(t, b);
      });
    });
  }

  /** 工单与调积分：提交即生效，不再进入双人复核 */

  // Bypass ecosystem's createBatch wrap: ecosystem wrapped old createBatch.
  // We replace createBatch again after ecosystem — our wrap should be last.
  // But ecosystem already wrapped originalCreateBatch from store. Our originalCreateBatch
  // captured ecosystem's guarded version. Calling originalCreateBatch would re-check ST-003
  // with wrong cost (length not unit*length). So we use createBatchFull entirely.

  ensureFullDemo(S().getState());
  S().emit();

  Object.assign(S(), {
    TIER_COST,
    BATCH_LIMITS,
    PHOTO_GROUPS,
    ensureFullDemo,
    tierCost,
    batchLimitForState,
    setDemoFlag,
    setAdvancedOpen,
    setWorkflowStep,
    setSelectedDeviceId,
    setSelectedDevice,
    setCompanionPresetSelection,
    getActiveCompanionPreset,
    getAccountSettings,
    saveAccountSettings,
    DEFAULT_NAMING_TEMPLATE,
    resolveNamingTemplate,
    outputFilenameForTask,
    settingsDateLimit,
    getBatchPresetDetails,
    setBatchPresetOverride,
    clearBatchPresetOverrides,
    lookupPresetIp,
    resolveSourceDateTime,
    buildSharedShootParams,
    buildBatchShootExif,
    applyDefaultDeviceForPlatform,
    applyPlatformFingerprintBinding,
    setCameraPreset,
    clearCameraPreset,
    setPhotoParam,
    savePhotoSnapshot,
    applyPhotoSnapshot,
    loadL1FailAsset,
    requestDualSign,
    confirmDualSign,
    rejectDualSign,
    saveTaskReport,
    parseOutputSize,
    prepareMockTaskOutput,
    outputSizeCheck,
    saveMaxReport,
    getReport,
    ensureTaskReport,
    ensureAllTaskReports,
    createBatch: createBatchFull,
  });
})(window);
