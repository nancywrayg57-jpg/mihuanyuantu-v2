/**
 * Product-shape P0 capabilities (PRODUCT-SHAPE-002).
 * Pro/MAX, dual-sign, batch limit, L1 retry, photographer. No compliance probe UI.
 */
(function (global) {
  const S = () => global.V3Store;

  const TIER_COST = { standard: 1, pro: 3, max: 5 };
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
    // 0=预览；1–4=平台/真机/引擎/提交
    if (state.ui.workflowStep == null) state.ui.workflowStep = 0;
    if (state.ui.workflowStep > 4) state.ui.workflowStep = 4;
    if (state.ui.workflowStep < 0) state.ui.workflowStep = 0;
    if (state.ui.selectedDeviceId === undefined) state.ui.selectedDeviceId = null;
    if (state.ui.homeRecentDays == null) state.ui.homeRecentDays = 7;
    if (!state.tenantSettings) state.tenantSettings = {};
    // 作废 1/7/30 时间窗；改为日历选日 captureDate (YYYY-MM-DD)
    delete state.ui.captureTimeWindowDays;
    delete state.tenantSettings.captureTimeWindowDays;
    if (state.ui.captureDate === undefined) state.ui.captureDate = null;
    if (state.ui.captureDate && !isValidCaptureDate(state.ui.captureDate)) {
      state.ui.captureDate = null;
    }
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
    state.ui.workflowStep = Math.min(4, Math.max(0, Number.isFinite(n) ? n : 0));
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
    const recipe =
      (state.recipes || []).find((r) => r.platform === (state.ui.recipe || {}).platform && r.enabled !== false) ||
      (state.recipes || []).find((r) => r.platform === (state.ui.recipe || {}).platform);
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

  /** 商家仅可选与当前真机同型号的预设；不可改参 */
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

  function todayYmd() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
  }

  /** YYYY-MM-DD；禁止未来日 */
  function isValidCaptureDate(ymd) {
    const s = String(ymd || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return false;
    return s <= todayYmd();
  }

  function setCaptureDate(ymd) {
    const state = S().getState();
    ensureFullDemo(state);
    const s = String(ymd || "").trim();
    if (!s) {
      state.ui.captureDate = null;
      S().emit();
      return { ok: false, message: "请选择拍摄日期" };
    }
    if (!isValidCaptureDate(s)) {
      return { ok: false, message: "拍摄日期无效或不可选择未来日期" };
    }
    state.ui.captureDate = s;
    S().emit();
    return { ok: true };
  }

  function getCaptureDate() {
    const state = S().getState();
    ensureFullDemo(state);
    const s = state.ui.captureDate;
    return isValidCaptureDate(s) ? s : null;
  }

  /** @deprecated 时间窗已作废；保留空操作避免旧调用炸 */
  function setCaptureTimeWindow() {
    return { ok: false, message: "拍摄时间窗已改为日历选日，请使用拍摄日期" };
  }
  function getCaptureTimeWindow() {
    return null;
  }

  /** 同批：共享拍摄参数模板；日期=用户选定 D；时分秒张间不同 */
  function buildBatchShootExif({ device, companionPreset, captureDate, count }) {
    const dateStr = isValidCaptureDate(captureDate) ? captureDate : null;
    if (!dateStr) {
      return { ok: false, message: "请选择拍摄日期", captureDate: null, perTask: [], sharedShootParams: null };
    }
    const [y, m, dd] = dateStr.split("-");
    const sample = (device && device.sample_exif) || {};
    const p = companionPreset || {};
    const shared = {
      ISO: p.iso != null ? p.iso : sample.ISO || sample.ISOSpeedRatings || 100,
      FNumber: p.aperture != null ? p.aperture : sample.FNumber || 1.8,
      ExposureTime: p.shutter_speed || sample.ExposureTime || "1/120",
      WhiteBalance: p.white_balance || sample.WhiteBalance || "Auto",
      ImageWidth: p.image_width || sample.ExifImageWidth || 4032,
      ImageHeight: p.image_height || sample.ExifImageHeight || 3024,
      Artist: p.artist || sample.Artist || sample.Software || "—",
      GPSAltitude: sample.GPSAltitude != null ? sample.GPSAltitude : null,
      GPSLatitude: sample.GPSLatitude != null ? sample.GPSLatitude : null,
      GPSLongitude: sample.GPSLongitude != null ? sample.GPSLongitude : null,
      Make: (device && device.device_brand) || p.camera_make || sample.Make || "",
      Model: (device && device.device_model) || p.camera_model || sample.Model || "",
    };
    const used = new Set();
    const list = [];
    const n = Math.max(0, Number(count) || 0);
    for (let i = 0; i < n; i++) {
      let key;
      let h;
      let mi;
      let sec;
      let guard = 0;
      do {
        h = Math.floor(Math.random() * 24);
        mi = Math.floor(Math.random() * 60);
        sec = Math.floor(Math.random() * 60);
        key = `${h}:${mi}:${sec}`;
        guard++;
      } while (used.has(key) && guard < 400);
      used.add(key);
      const stamp = `${y}:${m}:${dd} ${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
      list.push({
        ...shared,
        DateTimeOriginal: stamp,
        CreateDate: stamp,
        ModifyDate: stamp,
      });
    }
    list.sort((a, b) => String(a.DateTimeOriginal).localeCompare(String(b.DateTimeOriginal)));
    return {
      ok: true,
      captureDate: dateStr,
      captureDay: dateStr,
      sharedShootParams: shared,
      perTask: list,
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
    if (session.email === item.initiator.email) {
      return { ok: false, code: "ERR_DUAL_SIGN_SAME_ACTOR", message: "发起人不能确认自己的申请，请更换账号复核" };
    }
    if (session.role !== "rp_admin" && !(item.action === "UNFREEZE" && session.role === "rp_order_support" && item.initiator.role === "rp_admin")) {
      // confirmer: prefer admin; allow support+admin mix either order
      if (!(session.role === "rp_admin" || session.role === "rp_order_support")) {
        return { ok: false, message: "当前角色不能作为双签确认人" };
      }
    }
    // over 500 requires admin as confirmer
    if (item.threshold === "DUAL_REQUIRED_OVER_500" && session.role !== "rp_admin") {
      return { ok: false, message: "超 500 积分阈值须 rp_admin 确认" };
    }

    item.status = "APPROVED";
    item.confirmer = { email: session.email, role: session.role };
    item.confirmedAt = nowIso();

    let effect = null;
    if (item.action === "UNFREEZE") {
      state.orders.forEach((o) => {
        if (o.status === "FROZEN_DISPUTE") o.status = "SANDBOX_PAID";
      });
      if (typeof S().unfreezeSubscriptionFromAppeal === "function") {
        S().unfreezeSubscriptionFromAppeal();
      } else if (state.subscription && state.subscription.status === "FROZEN_DISPUTE") {
        state.subscription.status = "ACTIVE";
      }
      if (item.payload.appealId) {
        const a = (state.appeals || []).find((x) => x.id === item.payload.appealId);
        if (a) a.status = "RESOLVED_UNFROZEN";
      }
      effect = "UNFROZEN";
    } else if (item.action === "CREDIT_ADJUST") {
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

  // wrap createBatch: Pro/MAX + batch limit + cost
  const originalCreateBatch = S().createBatch;
  function createBatchFull() {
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
    const recipeRow =
      (state.recipes || []).find((r) => r.platform === recipe.platform && r.enabled !== false) ||
      (state.recipes || []).find((r) => r.platform === recipe.platform);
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
    let companionPreset = state.ui.cameraPreset || null;
    const companionId = state.ui.cameraPresetId || null;
    if (companionId) {
      const linked = S().listCompanionPresetsForDevice
        ? S().listCompanionPresetsForDevice(device.id)
        : [];
      if (!linked.some((p) => String(p.id) === String(companionId))) {
        return { ok: false, code: "COMPANION_INVALID", message: "配套预设须属于当前真机" };
      }
    } else {
      const defId =
        (S().deviceDefaultCompanionId && S().deviceDefaultCompanionId(device)) ||
        device.defaultCompanionPresetId ||
        null;
      if (defId) {
        const list = global.V3_CAMERA_PRESETS_405 || [];
        companionPreset = list.find((x) => String(x.id) === String(defId)) || null;
      }
    }

    const captureDate = getCaptureDate();
    if (!captureDate) {
      return { ok: false, code: "CAPTURE_DATE_REQUIRED", message: "请选择拍摄日期后再提交" };
    }
    const shoot = buildBatchShootExif({
      device,
      companionPreset,
      captureDate,
      count: selected.length,
    });
    if (!shoot.ok) {
      return { ok: false, code: "CAPTURE_DATE_REQUIRED", message: shoot.message || "请选择拍摄日期后再提交" };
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
      tier: recipe.tier,
      queue: recipe.tier === "max" ? "q_verify_max" : recipe.tier === "pro" ? "q_isp_gpu" : "q_isp_cpu",
      namingTemplate: state.ui.namingTemplate,
      unitCost: unit,
      cameraPresetId: companionPreset ? companionPreset.id : null,
      companionPresetId: companionPreset ? companionPreset.id : null,
      cameraPreset: companionPreset ? { ...companionPreset } : null,
      deviceId: device.id,
      deviceTemplateId: device.id,
      captureDate: shoot.captureDate,
      captureDay: shoot.captureDate,
      sharedShootParams: shoot.sharedShootParams,
      tasks,
      progress: 0,
      releaseEvents: [],
      stats: { total: tasks.length, success: 0, failed: 0, running: 0, queued: tasks.length },
    };
    state.batches.unshift(batch);

    // record subaccount usage with actual cost
    const session = state.session;
    if (session && session.memberId && typeof S().ensureAdminShape === "function") {
      S().ensureAdminShape(state);
      const m = state.teamMembers.find((x) => x.id === session.memberId);
      if (m) {
        m.usedToday += cost;
        if (m.dailyLimit > 0 && m.usedToday >= m.dailyLimit) m.status = "QUOTA_HIT";
      }
    }

    S().emit();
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

  /** Standard / Pro / MAX 共用处理报告；仅 MAX 含外部双引擎分值 */
  function saveTaskReport(task, opts, batch) {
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

    let se = null;
    let hive = null;
    if (isMax) {
      se =
        scenario === "dual"
          ? { score: null, status: "DOWN", statusZh: "服务异常" }
          : scenario === "single"
            ? { score: null, status: "TIMEOUT", statusZh: "超时未返回" }
            : { score: 0.91, status: "OK", statusZh: "通过" };
      hive =
        scenario === "full"
          ? { score: 0.88, status: "OK", statusZh: "通过" }
          : scenario === "single"
            ? { score: 0.87, status: "OK", statusZh: "通过" }
            : { score: null, status: "TIMEOUT", statusZh: "超时未返回" };
    }

    const quickCheck = [
      { key: "white_bg", label: "白底", pass: true, detail: "RGB(255,255,255)" },
      {
        key: "size",
        label: "尺寸体积",
        pass: true,
        detail: b.platform === "temu" ? "< 5.00 MB" : "< 10.00 MB",
      },
      { key: "exif_dqt", label: "EXIF-DQT", pass: true, detail: "模板匹配" },
      { key: "l1", label: "L1 本地取证", pass: true, detail: "通过" },
    ];
    if (isMax) {
      quickCheck.push({
        key: "external",
        label: "外部验真",
        pass: scenario === "full",
        detail:
          scenario === "full"
            ? "双引擎均返回"
            : scenario === "single"
              ? "单引擎降级 · 已退 1 积分"
              : "双引擎超时 · 保留 Pro 成图 · 已退 2 积分",
      });
    }

    const recipe = (state.recipes || []).find((r) => r.platform === b.platform) || {};
    const cam = b.cameraPreset || null;
    const writtenParams = {
      platform: b.platform || "—",
      recipeName: recipe.name || b.platform || "—",
      pureWhiteBg: recipe.pureWhiteBg === true ? "是" : recipe.pureWhiteBg === false ? "否" : "—",
      targetSize: recipe.targetSize || "—",
      maxFileSizeMb: recipe.maxFileSizeMb != null ? `${recipe.maxFileSizeMb} MB` : "—",
      aperture: cam && cam.aperture != null ? `f/${cam.aperture}` : "—",
      iso: cam && cam.iso != null ? String(cam.iso) : "—",
      shutter_speed: (cam && cam.shutter_speed) || "—",
      focal_length: cam && cam.focal_length != null ? `${cam.focal_length}mm` : "—",
      white_balance: (cam && cam.white_balance) || "—",
      camera_model: (cam && (cam.camera_model || cam.name)) || "—",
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
        }
      : { enabled: false };

    let degrade = null;
    if (isMax) {
      degrade =
        scenario === "single" ? "单引擎降级" : scenario === "dual" ? "双引擎超时降级" : null;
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
      快速查看结果: quickCheck.map((q) => ({
        项目: q.label,
        结果: q.pass ? "通过" : "未通过",
        说明: q.detail,
      })),
      双引擎: isMax
        ? {
            Sightengine: { 状态: se.statusZh, 分值: se.score },
            Hive: { 状态: hive.statusZh, 分值: hive.score },
          }
        : { 说明: "本档未启用外部验真" },
      成图写入参数: {
        平台: writtenParams.platform,
        平台规格: writtenParams.recipeName,
        是否纯白底: writtenParams.pureWhiteBg,
        目标尺寸: writtenParams.targetSize,
        体积上限: writtenParams.maxFileSizeMb,
        光圈: writtenParams.aperture,
        ISO: writtenParams.iso,
        快门: writtenParams.shutter_speed,
        焦距: writtenParams.focal_length,
        白平衡: writtenParams.white_balance,
        设备型号: writtenParams.camera_model,
      },
    };
    if (advanced.enabled) {
      payload.高级摄影师 = {
        设备类型:
          { phone: "手机", dslr: "单反", mirrorless: "无反", action: "运动相机" }[advanced.category] ||
          advanced.category,
        品牌: advanced.camera_make,
        型号: advanced.camera_model,
        预设名称: advanced.preset_name,
        光圈: advanced.aperture,
        ISO: advanced.iso,
        快门: advanced.shutter_speed,
        焦距: advanced.focal_length,
        白平衡: advanced.white_balance,
      };
    }

    const fmt = global.V3UI && V3UI.formatDateTime ? V3UI.formatDateTime(utc) : utc;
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
      "【快速查看结果】",
      ...quickCheck.map((q) => `${q.label}：${q.pass ? "通过" : "未通过"} · ${q.detail}`),
      "",
      "【双引擎】",
      ...(isMax
        ? [
            `Sightengine：${se.statusZh}${se.score != null ? ` · 分值 ${se.score}` : ""}`,
            `Hive：${hive.statusZh}${hive.score != null ? ` · 分值 ${hive.score}` : ""}`,
          ]
        : ["本档未启用外部验真"]),
      "",
      "【成图写入参数】",
      ...Object.entries(payload.成图写入参数).map(([k, v]) => `${k}：${v}`),
    ];
    if (payload.高级摄影师) {
      pdfLines.push(
        "",
        "【高级摄影师】",
        ...Object.entries(payload.高级摄影师).map(([k, v]) => `${k}：${v}`)
      );
    }

    const report = {
      id,
      taskId: task.id,
      tier,
      at: utc,
      utc,
      summary,
      quickCheck,
      sightengine: se,
      hive,
      writtenParams,
      advanced,
      pdfText: pdfLines.filter((x) => x !== undefined && x !== null).join("\n"),
      json: payload,
    };
    state.reports.unshift(report);
    task.reportId = report.id;
    return report;
  }

  /** @deprecated 兼容旧调用；请用 saveTaskReport */
  function saveMaxReport(task, scenario, batch) {
    return saveTaskReport(task, { scenario: scenario || "full", tier: "max" }, batch);
  }

  function getReport(id) {
    const state = S().getState();
    return (state.reports || []).find((r) => r.id === id) || null;
  }

  /** 成功任务无报告时按档位补种，保证「查看报告」可点 */
  function ensureTaskReport(task, batch) {
    if (!task || task.status !== "SUCCESS") return null;
    if (task.reportId) {
      const existing = getReport(task.reportId);
      if (existing) return existing;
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
    setCaptureDate,
    getCaptureDate,
    isValidCaptureDate,
    todayYmd,
    setCaptureTimeWindow,
    getCaptureTimeWindow,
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
    saveMaxReport,
    getReport,
    ensureTaskReport,
    ensureAllTaskReports,
    createBatch: createBatchFull,
  });
})(window);
