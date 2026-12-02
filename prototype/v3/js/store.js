/**
 * V3 prototype local store — session, credits, assets, batches.
 * Phase 1 polish: ST-001/002/004/006 helpers. No real backend.
 * Key: mhyt_v3_proto_v1
 */
(function (global) {
  const STORAGE_KEY = "mhyt_v3_proto_v1";

  const DEMO_ACCOUNT = {
    email: "merchant@demo.mhyt",
    password: "Demo@2026",
    displayName: "林晓宇",
    tenantName: "晓宇跨境铺货",
    role: "rp_merchant",
  };

  const INITIAL_CREDITS = {
    free_trial: 10,
    pro_trial: 2,
    monthly_current: 40,
    monthly_rollover: 0,
    elastic_permanent: 0,
    frozen: 0,
  };

  /** Built-in demo catalog (some intentionally fail). */
  const DEMO_CATALOG = [
    { id: "demo-01", sku: "SKU-AMZ-1001", name: "tee_white_front.jpg", platformHint: "amazon", fail: null },
    { id: "demo-02", sku: "SKU-AMZ-1001", name: "tee_white_back.jpg", platformHint: "amazon", fail: null },
    { id: "demo-03", sku: "SKU-AMZ-1002", name: "hoodie_navy.jpg", platformHint: "amazon", fail: null },
    { id: "demo-04", sku: "SKU-TEMU-2001", name: "dress_floral.jpg", platformHint: "temu", fail: null },
    { id: "demo-05", sku: "SKU-TEMU-2001", name: "dress_detail.jpg", platformHint: "temu", fail: null },
    { id: "demo-06", sku: "SKU-TEMU-2002", name: "bag_crossbody.jpg", platformHint: "temu", fail: null },
    { id: "demo-07", sku: "SKU-AMZ-1003", name: "sneaker_side.jpg", platformHint: "amazon", fail: null },
    { id: "demo-08", sku: "SKU-AMZ-1003", name: "sneaker_top.jpg", platformHint: "amazon", fail: null },
    {
      id: "demo-09",
      sku: "SKU-BAD-9001",
      name: "corrupt_header.bin.jpg",
      platformHint: "amazon",
      fail: { code: "SOURCE_CORRUPT", message: "源图文件头损坏" },
    },
    {
      id: "demo-10",
      sku: "SKU-BAD-9002",
      name: "oversized_40mp.jpg",
      platformHint: "temu",
      fail: { code: "BATCH_LIMIT_EXCEEDED", message: "源图超 20MiB / 40MP 限制" },
    },
    {
      id: "demo-11",
      sku: "SKU-L1-FAIL",
      name: "l1_spectrum_fail.jpg",
      platformHint: "amazon",
      fail: null,
      l1Fail: true,
    },
  ];

  const PLATFORM_SAMPLES = [
    { platform: "amazon", label: "Amazon", catalogId: "demo-01", caption: "2000×2000 纯白底" },
    { platform: "temu", label: "Temu", catalogId: "demo-04", caption: "1200×1200 净底" },
    { platform: "tiktok", label: "TikTok", catalogId: "demo-07", caption: "示例对比（壳）" },
    { platform: "shopify", label: "Shopify", catalogId: "demo-03", caption: "示例对比（壳）" },
  ];

  function nowIso() {
    return new Date().toISOString();
  }

  function uid(prefix) {
    return (global.V3Ids && global.V3Ids.make(prefix)) || `${prefix}-${Date.now().toString(36)}`;
  }

  function defaultState() {
    return {
      version: 2,
      session: null,
      credits: { ...INITIAL_CREDITS },
      assets: [],
      batches: [],
      ledger: [],
      audit: [],
      ui: {
        selectedAssetIds: [],
        recipe: { platform: "amazon", tier: "standard" },
        lastCreditError: null,
      },
    };
  }

  let loadedStorage = null;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      loadedStorage = raw;
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed, {
        credits: Object.assign({}, INITIAL_CREDITS, parsed.credits || {}),
        ui: Object.assign(defaultState().ui, parsed.ui || {}),
        audit: parsed.audit || [],
      });
    } catch {
      return defaultState();
    }
  }

  let state = load();
  // migrate missing pro_trial
  if (typeof state.credits.pro_trial !== "number") state.credits.pro_trial = 2;

  const listeners = new Set();

  function isStorageCurrent() {
    try { return localStorage.getItem(STORAGE_KEY) === loadedStorage; }
    catch { return false; }
  }

  function storedAccountOutputSettings(raw) {
    return raw === null ? undefined : JSON.parse(raw)?.accountOutputSettings;
  }

  function getAccountOutputSettings() {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === loadedStorage ? state.accountOutputSettings : storedAccountOutputSettings(saved);
  }

  function emit({ requireCurrent = false } = {}) {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== loadedStorage) {
      if (requireCurrent) {
        throw Object.assign(new Error("Prototype storage changed"), { code: "STORAGE_CONFLICT" });
      }
      // 普通操作不可把其他标签页更新或重置的账号设置覆盖回旧值。
      const latest = storedAccountOutputSettings(saved);
      if (latest === undefined) delete state.accountOutputSettings;
      else state.accountOutputSettings = latest;
    }
    const raw = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, raw);
    loadedStorage = raw;
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch (e) {
        console.error(e);
      }
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    return state;
  }

  function availableCredits() {
    const c = state.credits;
    return c.free_trial + c.monthly_current + c.monthly_rollover + c.elastic_permanent;
  }

  function pushLedger(entry) {
    state.ledger.unshift({
      id: uid("led"),
      at: nowIso(),
      ...entry,
    });
    if (state.ledger.length > 80) state.ledger.length = 80;
  }

  function pushAudit(entry) {
    state.audit.unshift({
      id: uid("aud"),
      at: nowIso(),
      ...entry,
    });
    if (state.audit.length > 40) state.audit.length = 40;
  }

  function reserveCredits(amount, note) {
    if (amount <= 0) return { ok: true, reserved: 0, breakdown: {} };
    if (availableCredits() < amount) {
      const err = {
        ok: false,
        code: "ERR_INSUFFICIENT_CREDITS",
        http: 402,
        available: availableCredits(),
        needed: amount,
        shortfall: amount - availableCredits(),
      };
      state.ui.lastCreditError = err;
      return err;
    }
    let left = amount;
    const order = ["free_trial", "monthly_current", "monthly_rollover", "elastic_permanent"];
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
    state.ui.lastCreditError = null;
    pushLedger({
      type: "RESERVED",
      amount,
      breakdown,
      note: note || "批次预冻",
    });
    return { ok: true, reserved: amount, breakdown };
  }

  function consumeFrozen(amount) {
    const n = Math.min(amount, state.credits.frozen);
    state.credits.frozen -= n;
    pushLedger({ type: "CONSUMED", amount: n, note: "处理成功扣减" });
  }

  function releaseFrozen(amount, note) {
    const n = Math.min(amount, state.credits.frozen);
    state.credits.frozen -= n;
    state.credits.monthly_current += n;
    const releasedAt = nowIso();
    pushLedger({
      type: "RELEASED",
      amount: n,
      note: note || "失败退分",
      releasedAt,
    });
    return releasedAt;
  }

  function login(email, password) {
    const e = (email || "").trim();
    const p = password || "";
    if (!e || !p) {
      return { ok: false, code: "VALIDATION_ERROR", message: "请输入账号和密码" };
    }
    if (e !== DEMO_ACCOUNT.email || p !== DEMO_ACCOUNT.password) {
      return { ok: false, code: "AUTH_FAILED", message: "账号或密码错误" };
    }
    state.session = {
      email: DEMO_ACCOUNT.email,
      displayName: DEMO_ACCOUNT.displayName,
      tenantName: DEMO_ACCOUNT.tenantName,
      role: DEMO_ACCOUNT.role,
      loggedInAt: nowIso(),
    };
    emit();
    return { ok: true };
  }

  function logout() {
    state.session = null;
    emit();
  }

  function resetDemoData() {
    const session = state.session;
    global.V3Store.clearBatchPresetOverrides?.(true);
    state = defaultState();
    state.session = session;
    emit();
  }

  function assetFromCatalog(item, source, overrideName) {
    const thumbMap = { "demo-11": "demo-01", "demo-12": "demo-03" };
    const thumbId = thumbMap[item.id] || item.id;
    return {
      id: uid("ast"),
      catalogId: item.id,
      sku: item.sku,
      name: overrideName || item.name,
      platformHint: item.platformHint,
      fail: item.fail,
      l1Fail: !!item.l1Fail,
      ssimFail: !!item.ssimFail,
      thumb: `assets/demo/${thumbId}.svg`,
      resultThumb: `assets/demo/${thumbId}-out.svg`,
      source: source || "demo",
      simulated: true,
      loadedAt: nowIso(),
    };
  }

  function loadDemoAssets() {
    const existing = new Set(state.assets.map((a) => a.catalogId + ":" + (a.source || "demo")));
    const added = [];
    DEMO_CATALOG.forEach((item) => {
      const key = item.id + ":demo";
      if (existing.has(key)) return;
      const asset = assetFromCatalog(item, "demo");
      state.assets.push(asset);
      added.push(asset.id);
    });
    state.ui.selectedAssetIds = state.assets.map((a) => a.id);
    emit();
    return added.length;
  }

  function loadPlatformSample(platform) {
    const sample = PLATFORM_SAMPLES.find((p) => p.platform === platform);
    if (!sample) return { ok: false, message: "未知平台样例" };
    const item = DEMO_CATALOG.find((c) => c.id === sample.catalogId);
    if (!item) return { ok: false, message: "样例缺失" };
    const asset = assetFromCatalog(item, "demo", `${sample.platform}_sample_${item.name}`);
    state.assets.push(asset);
    state.ui.selectedAssetIds = [...state.ui.selectedAssetIds, asset.id];
    if (platform === "amazon" || platform === "temu") {
      state.ui.recipe = { platform, tier: "standard" };
    }
    emit();
    return { ok: true, assetId: asset.id };
  }

  function mapNameToCatalog(fileName) {
    const lower = (fileName || "").toLowerCase();
    if (lower.includes("corrupt") || lower.includes("bad")) {
      return DEMO_CATALOG.find((c) => c.id === "demo-09");
    }
    if (lower.includes("oversize") || lower.includes("40mp") || lower.includes("huge")) {
      return DEMO_CATALOG.find((c) => c.id === "demo-10");
    }
    // rotate through good samples by hash of name
    const goods = DEMO_CATALOG.filter((c) => !c.fail);
    let h = 0;
    for (let i = 0; i < lower.length; i++) h = (h + lower.charCodeAt(i) * (i + 1)) % goods.length;
    return goods[h] || goods[0];
  }

  function ingestSimulatedFiles(names) {
    const list = (names || []).filter(Boolean);
    if (!list.length) return { ok: false, message: "未选择文件" };
    const added = [];
    list.forEach((name) => {
      const item = mapNameToCatalog(name);
      const asset = assetFromCatalog(item, "drop", name);
      state.assets.push(asset);
      added.push(asset.id);
    });
    state.ui.selectedAssetIds = [...new Set([...state.ui.selectedAssetIds, ...added])];
    emit();
    return { ok: true, added: added.length, note: `已导入 ${added.length} 张` };
  }

  function ingestSimulatedUrl(url) {
    const u = (url || "").trim();
    if (!u) return { ok: false, code: "VALIDATION_ERROR", message: "请输入 URL" };
    let parsed;
    try {
      parsed = new URL(u);
    } catch {
      return { ok: false, code: "VALIDATION_ERROR", message: "URL 格式无效" };
    }
    if (!/^https?:$/i.test(parsed.protocol)) {
      return { ok: false, code: "VALIDATION_ERROR", message: "仅支持 http/https" };
    }
    const base = parsed.pathname.split("/").pop() || "remote.jpg";
    const item = mapNameToCatalog(base + parsed.host);
    const asset = assetFromCatalog(item, "url", `url_${base}`);
    asset.sourceUrl = u;
    state.assets.push(asset);
    state.ui.selectedAssetIds = [...state.ui.selectedAssetIds, asset.id];
    emit();
    return { ok: true, assetId: asset.id, note: "已加入素材队列" };
  }

  /** 批量 URL 导入，最多 100 条 */
  function ingestUrlBatch(text) {
    const raw = String(text || "")
      .split(/[\n,;\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!raw.length) return { ok: false, code: "VALIDATION_ERROR", message: "请粘贴至少一条图片 URL" };
    const truncated = raw.length > 100;
    const list = raw.slice(0, 100);
    let added = 0;
    let failed = 0;
    list.forEach((u) => {
      const r = ingestSimulatedUrl(u);
      if (r.ok) added += 1;
      else failed += 1;
    });
    emit();
    return {
      ok: added > 0,
      added,
      failed,
      truncated,
      message: truncated
        ? `单次最多 100 条，已导入前 ${added} 条${failed ? `，${failed} 条无效` : ""}`
        : `已导入 ${added} 条${failed ? `，${failed} 条无效` : ""}`,
    };
  }

  function validateExternalApiCreds(opts) {
    const o = opts || {};
    const baseUrl = String(o.baseUrl || o.url || o.endpoint || "").trim();
    const token = String(o.token || o.apiKey || o.externalKey || "").trim();
    const headerName = String(o.headerName || "Authorization").trim() || "Authorization";
    const method = String(o.method || "GET").trim().toUpperCase() || "GET";
    if (!baseUrl) {
      return { ok: false, code: "VALIDATION_ERROR", message: "请填写外部接口地址" };
    }
    if (!/^https?:\/\//i.test(baseUrl)) {
      return { ok: false, code: "VALIDATION_ERROR", message: "外部接口地址须以 http:// 或 https:// 开头" };
    }
    if (!token) {
      return { ok: false, code: "UNAUTHORIZED", message: "请填写外部鉴权密钥或 Token" };
    }
    const internal = (state.apiKeys || []).some(
      (k) => k && !k.revoked && k.token && k.token === token
    );
    if (internal) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "请使用外部图源的 Key/Token，勿填本平台开放 API 密钥",
      };
    }
    return { ok: true, baseUrl, token, headerName, method };
  }

  /** 仅校验外部图源连接参数（不入队） */
  function testExternalApiConnection(opts) {
    const v = validateExternalApiCreds(opts);
    if (!v.ok) return v;
    return {
      ok: true,
      message: "连接参数校验通过",
      baseUrl: v.baseUrl,
      method: v.method,
      headerName: v.headerName,
    };
  }

  /**
   * 工作台：蜜獾 → 外部图源拉取（须外部 URL + 外部 Key/Token；禁止依赖站内 API Key）
   */
  function ingestViaExternalApi(opts) {
    const o = opts || {};
    const v = validateExternalApiCreds(o);
    if (!v.ok) return v;
    const rawCount = Number(o.count);
    if (!Number.isFinite(rawCount) || rawCount < 1 || rawCount > 100) {
      return { ok: false, code: "VALIDATION_ERROR", message: "拉取数量须为 1–100 的整数" };
    }
    const count = Math.min(100, Math.max(1, Math.floor(rawCount)));
    const names = [];
    for (let i = 0; i < count; i += 1) names.push(`ext_pull_${Date.now()}_${i}.jpg`);
    const r = ingestSimulatedFiles(names);
    if (!r.ok) return r;
    return {
      ok: true,
      added: r.added,
      method: v.method,
      baseUrl: v.baseUrl,
      headerName: v.headerName,
      message: `已拉取 ${r.added} 张图片`,
    };
  }

  /** @deprecated 兼容旧调用；工作台请用 ingestViaExternalApi */
  function ingestViaApi(opts) {
    return ingestViaExternalApi(opts);
  }

  function clearAssets() {
    const running = state.batches.some((b) => b.status === "RUNNING" || b.status === "QUEUED" || b.status === "PAUSED");
    if (running) return { ok: false, message: "有进行中的批次，无法清空素材" };
    state.assets = [];
    state.ui.selectedAssetIds = [];
    if (state.ui) state.ui.workflowStep = 0;
    global.V3Store.clearBatchPresetOverrides?.();
    emit();
    return { ok: true };
  }

  function setSelectedAssets(ids) {
    state.ui.selectedAssetIds = ids.slice();
    emit();
  }

  function toggleAsset(id) {
    const set = new Set(state.ui.selectedAssetIds);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    state.ui.selectedAssetIds = [...set];
    emit();
  }

  function deselectExtras(keepCount) {
    const selected = state.ui.selectedAssetIds.slice();
    if (keepCount >= selected.length) return selected.length;
    state.ui.selectedAssetIds = selected.slice(0, Math.max(0, keepCount));
    emit();
    return state.ui.selectedAssetIds.length;
  }

  function setRecipe(platform, tier, recipeId) {
    const cur = state.ui.recipe || { platform: "amazon", tier: "standard" };
    const next = {
      platform: platform != null ? platform : cur.platform,
      tier: tier != null ? tier : cur.tier,
    };
    if (recipeId !== undefined) next.recipeId = recipeId || null;
    else if (cur.recipeId != null) next.recipeId = cur.recipeId;
    state.ui.recipe = next;
    emit();
  }

  function setPlatform(platform, recipeId) {
    setRecipe(platform, state.ui.recipe?.tier, recipeId);
  }

  function setTier(tier) {
    setRecipe(state.ui.recipe?.platform, tier);
  }

  function createBatch() {
    // 原型偏离 · 管理员授权：账户页已取消争议入口，建批不再拦 FROZEN_DISPUTE
    if (typeof global.V3Store.assertTenantNotFrozen === "function") {
      const frozenGate = global.V3Store.assertTenantNotFrozen();
      if (!frozenGate.ok) {
        emit();
        return frozenGate;
      }
    }
    const selected = state.assets.filter((a) => state.ui.selectedAssetIds.includes(a.id));
    if (!selected.length) {
      return { ok: false, code: "EMPTY_SELECTION", message: "请先导入并选择素材" };
    }
    const recipe = state.ui.recipe;
    const cost = selected.length;
    const reserve = reserveCredits(cost, `批次预冻 ${cost} 张`);
    if (!reserve.ok) {
      emit();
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
      status: "QUEUED",
      progress: 0,
      error: null,
      lamps: null,
      credit: 1,
      creditState: "RESERVED",
      skipWhiteBg: false,
      releasedAt: null,
      index: i + 1,
    }));

    const batch = {
      id: batchId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      status: "QUEUED",
      sse: "connected",
      platform: recipe.platform,
      tier: recipe.tier,
      namingTemplate: global.V3Store.getAccountSettings?.().namingTemplate || "{sku}_{channel}_{index}.jpg",
      tasks,
      progress: 0,
      releaseEvents: [],
      stats: { total: tasks.length, success: 0, failed: 0, running: 0, queued: tasks.length },
    };
    state.batches.unshift(batch);
    emit();
    return { ok: true, batchId };
  }

  function updateBatch(batchId, mutator) {
    const batch = state.batches.find((b) => b.id === batchId);
    if (!batch) return null;
    mutator(batch);
    batch.updatedAt = nowIso();
    emit();
    return batch;
  }

  function getBatch(batchId) {
    return state.batches.find((b) => b.id === batchId) || null;
  }

  function getActiveBatch() {
    return (
      state.batches.find((b) => b.status === "RUNNING" || b.status === "QUEUED" || b.status === "PAUSED") ||
      state.batches[0] ||
      null
    );
  }

  function noteTaskRelease(batch, task, releasedAt) {
    task.releasedAt = releasedAt;
    batch.releaseEvents = batch.releaseEvents || [];
    batch.releaseEvents.unshift({
      taskId: task.id,
      name: task.name,
      amount: task.credit,
      at: releasedAt,
      code: task.error?.code || "",
    });
  }

  function validateBatchRetry(batch) {
    if (global.V3Store.parseOutputSize?.(batch?.recipeSnapshot?.targetSize)) return { ok: true };
    return { ok: false, code: "OUTPUT_SPEC_INVALID", message: "此批次缺少有效的平台规格快照，请返回工作台新建批次" };
  }

  function requeueFailed(batchId, taskIds) {
    const batch = getBatch(batchId);
    if (!batch) return { ok: false, message: "批次不存在" };
    const targets = batch.tasks.filter((t) => taskIds.includes(t.id) && t.status === "FAILED");
    if (!targets.length) return { ok: false, message: "没有可重提的失败项" };
    const retry = validateBatchRetry(batch);
    if (!retry.ok) return retry;

    const cost = targets.length;
    const reserve = reserveCredits(cost, `重提失败 ${cost} 张`);
    if (!reserve.ok) {
      emit();
      return {
        ok: false,
        code: reserve.code,
        http: 402,
        message: `可用积分不足，无法重提（还需 ${reserve.shortfall}）`,
        shortfall: reserve.shortfall,
      };
    }

    targets.forEach((t) => {
      t.intendedFail = null;
      t.status = "QUEUED";
      t.progress = 0;
      t.error = null;
      t.lamps = null;
      t.credit = 1;
      t.creditState = "RESERVED";
      t.skipWhiteBg = false;
      t.releasedAt = null;
      t.resultThumb = `assets/demo/${t.catalogId}-out.svg`;
    });
    batch.status = "RUNNING";
    batch.sse = "connected";
    recalcStats(batch);
    emit();
    return { ok: true, batchId, requeued: targets.length };
  }

  function requeueOne(batchId, taskId, opts) {
    const batch = getBatch(batchId);
    if (!batch) return { ok: false, message: "批次不存在" };
    const t = batch.tasks.find((x) => x.id === taskId);
    if (!t) return { ok: false, message: "任务不存在" };
    if (!["FAILED", "SUCCESS", "EXCLUDED"].includes(t.status) && t.status !== "SUCCESS") {
      // allow SUCCESS for skip-white-bg rework, and FAILED
    }
    if (t.status === "QUEUED" || t.status === "RUNNING") {
      return { ok: false, message: "任务仍在处理中" };
    }
    const retry = validateBatchRetry(batch);
    if (!retry.ok) return retry;

    const reserve = reserveCredits(1, opts?.skipWhiteBg ? "单张重提（跳过白底）" : "单张重提");
    if (!reserve.ok) {
      emit();
      return {
        ok: false,
        code: reserve.code,
        http: 402,
        message: `可用积分不足（还需 ${reserve.shortfall}）`,
        shortfall: reserve.shortfall,
      };
    }

    t.intendedFail = null;
    t.skipWhiteBg = !!(opts && opts.skipWhiteBg);
    t.status = "QUEUED";
    t.progress = 0;
    t.error = null;
    t.lamps = null;
    t.credit = 1;
    t.creditState = "RESERVED";
    t.releasedAt = null;
    t.resultThumb = `assets/demo/${t.catalogId}-out.svg`;
    batch.status = "RUNNING";
    batch.sse = "connected";
    recalcStats(batch);
    emit();
    return { ok: true, batchId, taskId, skipWhiteBg: t.skipWhiteBg };
  }

  function excludeTasks(batchId, taskIds) {
    const batch = getBatch(batchId);
    if (!batch) return { ok: false, message: "批次不存在" };
    taskIds.forEach((id) => {
      const t = batch.tasks.find((x) => x.id === id);
      if (!t) return;
      if (t.creditState === "RESERVED") {
        const at = releaseFrozen(t.credit, "删除任务退分");
        t.creditState = "RELEASED";
        noteTaskRelease(batch, t, at);
      }
      t.status = "EXCLUDED";
      t.progress = 100;
    });
    recalcStats(batch);
    maybeFinalize(batch);
    emit();
    return { ok: true };
  }

  function recalcStats(batch) {
    const stats = { total: batch.tasks.length, success: 0, failed: 0, running: 0, queued: 0, excluded: 0 };
    batch.tasks.forEach((t) => {
      if (t.status === "SUCCESS") stats.success += 1;
      else if (t.status === "FAILED") stats.failed += 1;
      else if (t.status === "RUNNING") stats.running += 1;
      else if (t.status === "QUEUED") stats.queued += 1;
      else if (t.status === "EXCLUDED") stats.excluded += 1;
    });
    batch.stats = stats;
  }

  function maybeFinalize(batch) {
    const pending = batch.tasks.some((t) => t.status === "QUEUED" || t.status === "RUNNING");
    if (pending) return;
    // ensure failed reserved credits released
    batch.tasks.forEach((t) => {
      if (t.status === "FAILED" && t.creditState === "RESERVED") {
        const at = releaseFrozen(
          t.credit,
          t.error?.code ? `终态补退 · ${t.error.code}` : "终态补退"
        );
        t.creditState = "RELEASED";
        noteTaskRelease(batch, t, at);
      }
    });
    if (batch.stats.failed > 0 && batch.stats.success > 0) batch.status = "PARTIAL";
    else if (batch.stats.failed > 0 && batch.stats.success === 0) batch.status = "FAILED";
    else batch.status = "SUCCESS";
    batch.progress = 100;
  }

  function recordTaskFailedRelease(batchId, taskId) {
    const batch = getBatch(batchId);
    if (!batch) return;
    const t = batch.tasks.find((x) => x.id === taskId);
    if (!t || t.creditState !== "RESERVED") return;
    const at = releaseFrozen(
      t.credit,
      t.error?.code ? `失败已退分 · ${t.error.code}` : "失败已退分"
    );
    t.creditState = "RELEASED";
    noteTaskRelease(batch, t, at);
    emit();
  }

  function sandboxTopUp(pack) {
    if (pack === "elastic_50") {
      state.credits.elastic_permanent += 50;
      pushLedger({ type: "SANDBOX_TOPUP", amount: 50, note: "沙箱弹性包 +50" });
    } else if (pack === "monthly_100") {
      state.credits.monthly_current += 100;
      pushLedger({ type: "SANDBOX_TOPUP", amount: 100, note: "沙箱月卡加购 +100" });
    } else if (pack === "trial_refill") {
      state.credits.free_trial = 10;
      state.credits.pro_trial = 2;
      pushLedger({ type: "SANDBOX_TOPUP", amount: 10, note: "体验包重置 10 Standard + 2 Pro" });
    } else {
      return { ok: false, message: "未知加购包" };
    }
    state.ui.lastCreditError = null;
    emit();
    return { ok: true };
  }

  function drainCreditsForDemo() {
    const total = availableCredits();
    state.credits.free_trial = 0;
    state.credits.monthly_current = 0;
    state.credits.monthly_rollover = 0;
    state.credits.elastic_permanent = 0;
    pushLedger({ type: "ADJUST", amount: -total, note: "演示：清空可用余额" });
    emit();
  }

  function recordRealPaymentBlocked() {
    pushAudit({
      type: "RP001_BLOCK",
      code: "ERR_REAL_PAYMENT_BLOCKED_RP001",
      http: 403,
      note: "原型期禁止真实收单",
    });
    pushLedger({
      type: "RP001_BLOCK",
      amount: 0,
      note: "ERR_REAL_PAYMENT_BLOCKED_RP001",
    });
    emit();
    return { ok: false, code: "ERR_REAL_PAYMENT_BLOCKED_RP001", http: 403 };
  }

  function setBatchSse(batchId, sseStatus) {
    const batch = getBatch(batchId);
    if (!batch) return;
    batch.sse = sseStatus;
    if (sseStatus === "disconnected" && batch.status === "RUNNING") {
      batch.status = "PAUSED";
    }
    emit();
  }

  global.V3Store = {
    DEMO_ACCOUNT,
    DEMO_CATALOG,
    PLATFORM_SAMPLES,
    STORAGE_KEY,
    INITIAL_CREDITS,
    subscribe,
    getState,
    isStorageCurrent,
    getAccountOutputSettings,
    availableCredits,
    login,
    logout,
    resetDemoData,
    loadDemoAssets,
    loadPlatformSample,
    ingestSimulatedFiles,
    ingestSimulatedUrl,
    ingestUrlBatch,
    ingestViaApi,
    ingestViaExternalApi,
    testExternalApiConnection,
    clearAssets,
    setSelectedAssets,
    toggleAsset,
    deselectExtras,
    setRecipe,
    setPlatform,
    setTier,
    createBatch,
    updateBatch,
    getBatch,
    getActiveBatch,
    validateBatchRetry,
    requeueFailed,
    requeueOne,
    excludeTasks,
    recalcStats,
    maybeFinalize,
    consumeFrozen,
    releaseFrozen,
    noteTaskRelease,
    recordTaskFailedRelease,
    sandboxTopUp,
    drainCreditsForDemo,
    recordRealPaymentBlocked,
    setBatchSse,
    emit,
  };
})(window);
