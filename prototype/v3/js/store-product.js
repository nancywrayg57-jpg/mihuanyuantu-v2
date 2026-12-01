/**
 * PRODUCT-SHAPE-002 · P1 product surfaces (local mock).
 * G-09～18 (+ G-12/13/23 helpers). No QA probe UI.
 */
(function (global) {
  const S = () => global.V3Store;

  function nowIso() {
    return new Date().toISOString();
  }

  function uid(prefix) {
    return (global.V3Ids && global.V3Ids.make(prefix)) || `${prefix}-${Date.now().toString(36)}`;
  }

  function ensureProduct(state) {
    if (!state.deviceFingerprints) state.deviceFingerprints = [];
    if (!state.idempotency) state.idempotency = {};
    if (!state.tenantSettings) {
      state.tenantSettings = {
        skipWhiteBgDefault: null, // ADR-WHITEBG pending
        adrWhitebg: "OPEN",
        note: "租户默认「跳过白底」待产品微决策 ADR-WHITEBG；单张开关仍可用",
      };
    }
    if (!state.shopifyWizard) {
      state.shopifyWizard = { step: 0, bound: false, lastSyncAt: null };
    }
    if (!state.chromeWizard) {
      state.chromeWizard = { step: 0, tokenBound: false };
    }
    if (!state.pendingDowngrade) state.pendingDowngrade = null;
    if (!state.csvReturnExports) state.csvReturnExports = [];
    // SSIM fail sample in catalog
    const cat = S().DEMO_CATALOG;
    if (cat && !cat.find((c) => c.id === "demo-12")) {
      cat.push({
        id: "demo-12",
        sku: "SKU-SSIM-FAIL",
        name: "logo_ocr_blur.jpg",
        platformHint: "shopify",
        fail: null,
        ssimFail: true,
      });
    }
  }

  function deviceIdFromBrowser() {
    let id = localStorage.getItem("mhyt_v3_device_id");
    if (!id) {
      id = "dev_" + Math.random().toString(36).slice(2, 12);
      localStorage.setItem("mhyt_v3_device_id", id);
    }
    return id;
  }

  /** G-13 register + anti-abuse trial */
  function registerAccount(email, password, opts) {
    const state = S().getState();
    ensureProduct(state);
    const e = (email || "").trim().toLowerCase();
    const p = password || "";
    if (!e || !p) return { ok: false, code: "VALIDATION_ERROR", message: "请填写邮箱与密码" };
    if (p.length < 8) return { ok: false, code: "VALIDATION_ERROR", message: "密码至少 8 位" };
    const accounts = S().DEMO_ACCOUNTS || [];
    if (accounts.find((a) => a.email === e)) {
      return { ok: false, code: "EMAIL_TAKEN", message: "该邮箱已注册" };
    }
    const deviceId = (opts && opts.deviceId) || deviceIdFromBrowser();
    if (state.deviceFingerprints.includes(deviceId)) {
      if (!state.audit) state.audit = [];
      state.audit.unshift({
        id: uid("aud"),
        at: nowIso(),
        type: "TRIAL_ABUSE_BLOCK",
        code: "ERR_TRIAL_DEVICE_REUSED",
        note: "同设备拒绝再次发放体验包",
      });
      S().emit();
      return {
        ok: false,
        code: "ERR_TRIAL_DEVICE_REUSED",
        http: 403,
        message: "该设备已领取过体验额度，无法重复发放",
      };
    }
    accounts.push({
      email: e,
      password: p,
      displayName: e.split("@")[0],
      tenantName: "新注册租户",
      role: "rp_merchant",
      totpBound: false,
      memberId: null,
      isOwner: true,
    });
    state.deviceFingerprints.push(deviceId);
    // reset credits for new tenant session path: grant on login after register
    state.credits.free_trial = 10;
    state.credits.pro_trial = 2;
    state.credits.monthly_current = 0;
    state.credits.monthly_rollover = 0;
    state.credits.elastic_permanent = 0;
    state.credits.frozen = 0;
    if (!state.ledger) state.ledger = [];
    state.ledger.unshift({
      id: uid("led"),
      at: nowIso(),
      type: "TRIAL_GRANT",
      amount: 12,
      note: "新户体验包 10 Standard + 2 Pro",
    });
    S().emit();
    return { ok: true, email: e, trial: { standard: 10, pro: 2 }, deviceId };
  }

  /** G-23 seed credential */
  function loginWithSeedCheck(email, password) {
    const e = (email || "").trim();
    const p = password || "";
    if (p === "admin123" || p === "demo" || p === "123456" || e === "seed@legacy.mhyt") {
      if (!S().getState().audit) S().getState().audit = [];
      S().getState().audit.unshift({
        id: uid("aud"),
        at: nowIso(),
        type: "SEED_REVOKED",
        code: "SEED_CREDENTIAL_REVOKED",
        http: 403,
      });
      S().emit();
      return {
        ok: false,
        code: "SEED_CREDENTIAL_REVOKED",
        http: 403,
        message: "该口令已失效，请使用正式账号登录",
      };
    }
    return S().login(e, p);
  }

  /** G-12 downgrade next period + clearer proration on upgrade */
  function sandboxDowngrade(planId) {
    const state = S().getState();
    const sub = S().ensureSubscription(state);
    const plan = S().PLANS[planId];
    if (!plan) return { ok: false, message: "未知套餐" };
    if (sub.status !== "ACTIVE") return { ok: false, message: "无有效订阅" };
    const curIdx = S().PLAN_ORDER.indexOf(sub.plan);
    const nextIdx = S().PLAN_ORDER.indexOf(planId);
    if (nextIdx >= curIdx || nextIdx < 1) {
      return { ok: false, message: "只能降级到更低档套餐" };
    }
    state.pendingDowngrade = {
      plan: planId,
      from: sub.plan,
      effectiveAt: sub.periodEnd,
      note: "降级次周期生效",
    };
    if (!state.ledger) state.ledger = [];
    state.ledger.unshift({
      id: uid("led"),
      at: nowIso(),
      type: "SANDBOX_DOWNGRADE_SCHEDULED",
      amount: 0,
      note: `SANDBOX_MODE · 降级至 ${plan.name} · 次周期 ${sub.periodEnd || ""} 生效`,
    });
    S().emit();
    return { ok: true, pending: state.pendingDowngrade };
  }

  function explainUpgradeProration(planId) {
    const state = S().getState();
    const sub = S().ensureSubscription(state);
    const plan = S().PLANS[planId];
    const prev = S().PLANS[sub.plan];
    if (!plan || !prev) return null;
    const daysLeft = sub.periodEnd
      ? Math.max(1, Math.ceil((new Date(sub.periodEnd) - new Date()) / 86400000))
      : 30;
    const creditDelta = Math.max(0, plan.credits - prev.credits);
    const priceDelta = Math.max(0, plan.priceCny - prev.priceCny);
    const proratedPrice = Math.round((priceDelta * daysLeft) / 30 * 100) / 100;
    return { daysLeft, creditDelta, priceDelta, proratedPrice, from: prev.id, to: plan.id };
  }

  /** G-11 month rollover 20% */
  function simulateMonthClose() {
    const state = S().getState();
    const sub = S().ensureSubscription(state);
    const monthly = state.credits.monthly_current || 0;
    const rollover = Math.floor(monthly * 0.2);
    const forfeit = monthly - rollover;
    state.credits.monthly_current = 0;
    state.credits.monthly_rollover += rollover;
    if (state.pendingDowngrade && state.pendingDowngrade.plan) {
      sub.plan = state.pendingDowngrade.plan;
      state.pendingDowngrade = null;
    }
    // refresh period
    const d = new Date();
    d.setDate(d.getDate() + 30);
    sub.periodEnd = d.toISOString();
    if (sub.plan !== "none" && sub.status === "ACTIVE") {
      const grant = S().PLANS[sub.plan]?.credits || 0;
      state.credits.monthly_current += grant;
    }
    if (!state.ledger) state.ledger = [];
    state.ledger.unshift({
      id: uid("led"),
      at: nowIso(),
      type: "MONTH_CLOSE",
      amount: rollover,
      note: `月结结转 20% = ${rollover}，作废 ${forfeit}；新周期月卡已入账`,
    });
    S().emit();
    return { ok: true, rollover, forfeit, nd003: "OPEN" };
  }

  /** G-10 upload device sample · 对齐 FR-008 / rp_camera_template */
  function uploadDeviceSample(name, corrupt) {
    const state = S().getState();
    S().ensureAdminShape(state);
    const id = uid("dev");
    const fileName = name || (corrupt ? "upload_corrupt.jpg" : "upload_ok.jpg");
    const sampleShort = String(fileName)
      .replace(/\.[^.]+$/, "")
      .trim()
      .split(/[\\/_-]+/)
      .filter(Boolean)
      .pop() || id.slice(-8);
    if (corrupt) {
      const row = {
        id,
        name: fileName,
        device_brand: "—",
        device_model: "未知设备",
        device_type: "phone",
        subsampling: null,
        dqt_luma_hash: null,
        dqt_chroma_hash: null,
        dqt_status: "invalid",
        makernote_present: false,
        makernote_sample_key: null,
        icc_valid: false,
        exif_validate_passed: false,
        validate: "FAIL",
        status: "DRAFT",
        updatedAt: nowIso(),
        failReason: "exiftool -validate 返回 Error：无法提取 DQT / MakerNote / ICC",
        displayName: `未知设备 · ${sampleShort}`,
      };
      state.deviceTemplates.unshift(row);
      S().emit();
      return {
        ok: false,
        code: "EXIF_VALIDATE_FAILED",
        http: 422,
        message: "样张校验未通过（0 Error 门禁），无法发布",
        deviceId: id,
      };
    }
    const short = id.replace(/\W/g, "").slice(-6) || "ok";
    const row = {
      id,
      name: fileName,
      device_brand: "Apple",
      device_model: "iPhone 15 Pro",
      device_type: "phone",
      subsampling: "4:2:2",
      dqt_luma_hash: `e${short}a1`,
      dqt_chroma_hash: `f${short}b2`,
      dqt_status: "extracted",
      makernote_present: true,
      makernote_sample_key: `Apple_iPhone15Pro_MN_${short}`,
      icc_valid: true,
      exif_validate_passed: true,
      validate: "PASS",
      status: "DRAFT",
      updatedAt: nowIso(),
      // The prototype runs without an EXIF reader or upload backend.
      sampleExifSource: "prototype_demo",
      sample_exif: { DateTimeOriginal: "2026:11:24 12:00:00" },
      displayName: `Apple iPhone 15 Pro · ${sampleShort}（模拟样张）`,
    };
    state.deviceTemplates.unshift(row);
    S().emit();
    return { ok: true, deviceId: id, message: "模拟指纹校验通过，可发布演示样张" };
  }

  const originalPublish = S().publishDevice;
  function publishDeviceWithHint(id) {
    const r = originalPublish(id);
    if (r.ok) {
      r.message = "已发布 ACTIVE · 约 3 秒后对新任务生效（零重启）";
      r.effectiveInSec = 3;
    }
    return r;
  }

  /** G-15 idempotent batch */
  function createBatchIdempotent(idemKey) {
    const state = S().getState();
    ensureProduct(state);
    const key = String(idemKey || "").trim();
    if (!key) return S().createBatch();
    if (state.idempotency[key]) {
      return {
        ok: true,
        batchId: state.idempotency[key].batchId,
        idempotentReplay: true,
        message: "命中防重复：返回已有批次，未重复扣分",
      };
    }
    const r = S().createBatch();
    if (r.ok) {
      state.idempotency[key] = { batchId: r.batchId, at: nowIso() };
      S().emit();
    }
    return r;
  }

  /** G-16 large CSV + return export */
  function importCsvBulk(templateId, count) {
    const n = Math.min(Math.max(Number(count) || 200, 1), 200);
    const lines = ["sku,image_url,platform"];
    for (let i = 1; i <= n; i++) {
      const bad = i % 37 === 0;
      lines.push(
        bad
          ? `SKU-BAD-${i},not-a-url,amazon`
          : `SKU-BULK-${i},https://cdn.example/sku_${i}.jpg,${i % 2 ? "amazon" : "temu"}`
      );
    }
    // custom parse for bulk with failure report
    const state = S().getState();
    S().ensureEcoShape(state);
    let ok = 0;
    const failures = [];
    lines.slice(1).forEach((line, idx) => {
      const cols = line.split(",");
      const sku = cols[0];
      const url = cols[1];
      if (!/^https?:\/\//i.test(url)) {
        failures.push({ row: idx + 2, sku, error_code: "INVALID_URL", error_message: "URL 无效" });
        return;
      }
      const r = S().ingestSimulatedUrl(url);
      if (r.ok) {
        const asset = state.assets.find((a) => a.id === r.assetId);
        if (asset) {
          asset.sku = sku;
          asset.source = "csv_bulk";
        }
        ok += 1;
      } else {
        failures.push({ row: idx + 2, sku, error_code: r.code || "IMPORT_FAIL", error_message: r.message || "" });
      }
    });
    state.csvImports.unshift({
      id: uid("csv"),
      templateId: templateId || "bulk",
      at: nowIso(),
      total: n,
      ok,
      rate: n ? ok / n : 0,
      failures,
    });
    S().emit();
    return { ok: true, total: n, imported: ok, failures, rate: n ? ok / n : 0 };
  }

  function exportReturnCsv(batchId) {
    const batch = S().getBatch(batchId) || S().getActiveBatch();
    if (!batch) return { ok: false, message: "无批次" };
    const header = "sku,channel,index,status,result_file,refunded_credits,error_code";
    const rows = batch.tasks.map((t) => {
      const name = (batch.namingTemplate || "{sku}_{channel}_{index}.jpg")
        .replace("{sku}", t.sku)
        .replace("{channel}", batch.platform)
        .replace("{index}", String(t.index).padStart(2, "0"));
      return [
        t.sku,
        batch.platform,
        t.index,
        t.status,
        t.status === "SUCCESS" ? name : "",
        t.refundedCredits || 0,
        t.error?.code || "",
      ].join(",");
    });
    const body = [header, ...rows].join("\n");
    const state = S().getState();
    ensureProduct(state);
    state.csvReturnExports.unshift({ id: uid("ret"), batchId: batch.id, at: nowIso(), rows: rows.length });
    S().emit();
    return { ok: true, filename: `${batch.id}_return.csv`, body };
  }

  /** G-14 wizard steps */
  function advanceShopifyWizard() {
    const state = S().getState();
    ensureProduct(state);
    const w = state.shopifyWizard;
    if (w.step < 2) {
      w.step += 1;
      if (w.step === 2) w.bound = true;
      S().emit();
      return { ok: true, step: w.step, bound: w.bound, readonly: true };
    }
    return S().tryShopifyWrite();
  }

  function advanceChromeWizard() {
    const state = S().getState();
    ensureProduct(state);
    const w = state.chromeWizard;
    if (w.step < 2) {
      w.step += 1;
      if (w.step === 2) w.tokenBound = true;
      S().emit();
      return { ok: true, step: w.step, tokenBound: w.tokenBound, readonly: true };
    }
    return S().tryChromeWrite();
  }

  /** G-09: mark assets with ssimFail when from catalog */
  const originalAssetFromCatalog = null; // patch via createBatch task flags
  const prevCreate = S().createBatch;
  function createBatchProduct() {
    const state = S().getState();
    ensureProduct(state);
    // stamp ssimFail onto selected assets from catalog
    state.assets.forEach((a) => {
      if (a.catalogId === "demo-12") a.ssimFail = true;
    });
    return prevCreate();
  }

  const originalUpgrade = S().sandboxUpgrade;
  function sandboxUpgradeExplained(planId) {
    const expl = explainUpgradeProration(planId);
    const r = originalUpgrade(planId);
    if (r.ok && expl) {
      const state = S().getState();
      if (state.ledger && state.ledger[0]) {
        state.ledger[0].note = `SANDBOX_MODE · 升级 ${expl.from}→${expl.to} · 剩余 ${expl.daysLeft} 天 · 差价 ¥${expl.proratedPrice} · 积分 +${expl.creditDelta}`;
      }
      r.proration = expl;
      S().emit();
    }
    return r;
  }

  ensureProduct(S().getState());
  S().emit();

  Object.assign(S(), {
    ensureProduct,
    registerAccount,
    deviceIdFromBrowser,
    loginWithSeedCheck,
    sandboxDowngrade,
    explainUpgradeProration,
    sandboxUpgrade: sandboxUpgradeExplained,
    simulateMonthClose,
    uploadDeviceSample,
    publishDevice: publishDeviceWithHint,
    createBatchIdempotent,
    importCsvBulk,
    exportReturnCsv,
    advanceShopifyWizard,
    advanceChromeWizard,
    createBatch: createBatchProduct,
  });
})(window);
