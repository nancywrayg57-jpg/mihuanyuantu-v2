/**
 * Phase 4 · PRD gaps: library, integrations CSV, OpenAPI/webhook sandbox,
 * v2 migration (ND-006 disclaimer), corporate voucher/invoice, ST-003 guards.
 */
(function (global) {
  const S = () => global.V3Store;

  function nowIso() {
    return new Date().toISOString();
  }

  function uid(prefix) {
    return (global.V3Ids && global.V3Ids.make(prefix)) || `${prefix}-${Date.now().toString(36)}`;
  }

  const CSV_TEMPLATES = {
    dianxiaomi: {
      name: "店小秘标准 CSV",
      header: "sku,image_url,platform",
      sample: [
        "SKU-DXM-01,https://cdn.example/a.jpg,amazon",
        "SKU-DXM-02,https://cdn.example/b.jpg,temu",
        "SKU-DXM-03,https://cdn.example/c.jpg,amazon",
      ].join("\n"),
    },
    lingxing: {
      name: "领星标准 CSV",
      header: "SKU,ImageURL,Channel",
      sample: [
        "SKU-LX-01,https://cdn.example/x.jpg,amazon",
        "SKU-LX-02,https://cdn.example/y.jpg,temu",
      ].join("\n"),
    },
  };

  const OPENAPI_STUB = () =>
    (global.V3OpenApi && V3OpenApi.OPENAPI_YAML) ||
    `openapi: 3.1.0
info:
  title: 蜜獾原图 OpenAPI
  version: "3.0.0"
paths:
  /v1/assets/ingest:
    post:
      summary: 提交图片入队素材库
`;

  function ensureEcoShape(state) {
    if (!state.migration) {
      state.migration = {
        v2Balance: 4500,
        ratio: "10:1",
        converted: 0,
        confirmed: false,
        confirmedAt: null,
        nd006: "OPEN",
        disclaimer:
          "折算规则以届时公告为准；当前按 10:1 向上取整入账永不过期弹性积分。",
      };
    }
    if (!state.apiKeys) state.apiKeys = [];
    if (!state.webhook) {
      state.webhook = {
        url: "",
        secret: "",
        retries: 5,
        deadLetters: [],
        deliveries: [],
      };
    }
    if (!state.csvImports) state.csvImports = [];
    if (!Array.isArray(state.libraryNotes)) state.libraryNotes = [];
  }

  function ensureOnLoad() {
    const state = S().getState();
    ensureEcoShape(state);
    S().emit();
  }

  function listLibraryItems() {
    const state = S().getState();
    const items = [];
    (state.batches || []).forEach((b) => {
      (b.tasks || []).forEach((t) => {
        if (t.status === "SUCCESS") {
          items.push({
            id: t.id,
            batchId: b.id,
            sku: t.sku,
            name: t.name,
            resultFilename: t.resultFilename,
            platform: b.platform,
            tier: b.tier,
            thumb: t.resultThumb || t.thumb,
            createdAt: b.createdAt,
            retainDays: 90,
            reportId: t.reportId || null,
            source: "batch_success",
            status: t.status,
          });
        } else if (t.status === "FAILED") {
          items.push({
            id: t.id,
            batchId: b.id,
            sku: t.sku,
            name: t.name,
            platform: b.platform,
            tier: b.tier,
            thumb: t.resultThumb || t.thumb,
            createdAt: b.createdAt,
            retainDays: 90,
            reportId: t.reportId || null,
            source: "batch_failed",
            status: t.status,
            error: t.error || null,
          });
        }
      });
    });
    (state.assets || []).forEach((a) => {
      items.push({
        id: a.id,
        batchId: null,
        sku: a.sku,
        name: a.name,
        platform: a.platformHint,
        tier: null,
        thumb: a.thumb,
        createdAt: a.loadedAt,
        retainDays: 90,
        reportId: null,
        source: a.source || "asset",
        status: null,
      });
    });
    return items;
  }

  function blockGenerateEntry() {
    const state = S().getState();
    ensureEcoShape(state);
    if (!state.audit) state.audit = [];
    state.audit.unshift({
      id: uid("aud"),
      at: nowIso(),
      type: "ND008_GENERATE_BLOCKED",
      code: "ERR_PENDING_DECISION_ND008",
      http: 501,
      note: "主导航下线 AI 生图；历史只读",
    });
    S().emit();
    return {
      ok: false,
      code: "ERR_PENDING_DECISION_ND008",
      http: 501,
      message: "AI 文生图已下线",
    };
  }

  function importCsv(templateId, rawText) {
    const state = S().getState();
    ensureEcoShape(state);
    const tpl = CSV_TEMPLATES[templateId];
    if (!tpl) return { ok: false, message: "未知模板" };
    const text = (rawText || "").trim();
    if (!text) return { ok: false, message: "CSV 为空" };
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return { ok: false, message: "至少需要表头 + 1 行数据" };
    const rows = lines.slice(1);
    let okCount = 0;
    const added = [];
    rows.forEach((line, i) => {
      const cols = line.split(",").map((c) => c.trim());
      if (cols.length < 2) return;
      const sku = cols[0] || `CSV-${i + 1}`;
      const url = cols[1] || "";
      const platform = (cols[2] || "amazon").toLowerCase();
      const r = S().ingestSimulatedUrl(url || `https://cdn.example/${sku}.jpg`);
      if (r.ok) {
        const asset = state.assets.find((a) => a.id === r.assetId);
        if (asset) {
          asset.sku = sku;
          asset.platformHint = platform.includes("temu") ? "temu" : "amazon";
          asset.source = "csv";
        }
        okCount += 1;
        added.push(r.assetId);
      }
    });
    const rate = rows.length ? okCount / rows.length : 0;
    state.csvImports.unshift({
      id: uid("csv"),
      templateId,
      at: nowIso(),
      total: rows.length,
      ok: okCount,
      rate,
    });
    S().emit();
    return {
      ok: true,
      total: rows.length,
      imported: okCount,
      rate,
      added,
      message: `解析 ${okCount}/${rows.length}（成功率 ${(rate * 100).toFixed(1)}%）`,
    };
  }

  function tryShopifyWrite() {
    const state = S().getState();
    if (!state.audit) state.audit = [];
    state.audit.unshift({
      id: uid("aud"),
      at: nowIso(),
      type: "ND002_BLOCK",
      code: "ERR_PENDING_DECISION_ND002",
      http: 501,
      note: "Shopify 写回写接口原型期阻断",
    });
    S().emit();
    return {
      ok: false,
      code: "ERR_PENDING_DECISION_ND002",
      http: 501,
      message: "店铺写回尚未开放，请使用本站工作台或开放 API",
    };
  }

  function tryChromeWrite() {
    const state = S().getState();
    if (!state.audit) state.audit = [];
    state.audit.unshift({
      id: uid("aud"),
      at: nowIso(),
      type: "ND002_BLOCK",
      code: "ERR_PENDING_DECISION_ND002",
      http: 501,
      note: "扩展采集写通道未开放",
    });
    S().emit();
    return {
      ok: false,
      code: "ERR_PENDING_DECISION_ND002",
      http: 501,
      message: "店铺写回尚未开放，请使用本站工作台或开放 API",
    };
  }

  function createApiKey(label) {
    const state = S().getState();
    ensureEcoShape(state);
    const token = `mhyt_live_${Math.random().toString(36).slice(2, 10)}${Math.random()
      .toString(36)
      .slice(2, 14)}`;
    const prefix = `${token.slice(0, 14)}…****`;
    const key = {
      id: uid("KEY"),
      label: (label || "").trim() || "default",
      prefix,
      token,
      secretPreview: prefix,
      createdAt: nowIso(),
      revoked: false,
    };
    state.apiKeys.unshift(key);
    S().emit();
    return { ok: true, key };
  }

  function revokeApiKey(id) {
    const state = S().getState();
    const k = (state.apiKeys || []).find((x) => x.id === id);
    if (!k) return { ok: false, message: "密钥不存在" };
    k.revoked = true;
    S().emit();
    return { ok: true };
  }

  function saveWebhook(url, secret) {
    const state = S().getState();
    ensureEcoShape(state);
    state.webhook.url = (url || "").trim();
    state.webhook.secret = (secret || "").trim() || state.webhook.secret || uid("whsec");
    S().emit();
    return { ok: true, webhook: state.webhook };
  }

  function simulateWebhookDelivery(forceFail) {
    const state = S().getState();
    ensureEcoShape(state);
    if (!state.webhook.url) {
      return { ok: false, message: "请先配置回调 URL" };
    }
    const event = {
      id: uid("wh"),
      at: nowIso(),
      event: "batch.completed",
      attempts: forceFail ? 5 : 1,
      status: forceFail ? "DEAD_LETTER" : "DELIVERED",
    };
    state.webhook.deliveries.unshift(event);
    if (forceFail) {
      state.webhook.deadLetters.unshift({
        id: event.id,
        at: nowIso(),
        event: event.event,
        payload: { batchId: "bat_demo", hmac: "sha256=sandbox" },
      });
    }
    if (state.webhook.deliveries.length > 40) state.webhook.deliveries.length = 40;
    S().emit();
    return { ok: true, event };
  }

  function replayDeadLetter(id) {
    const state = S().getState();
    ensureEcoShape(state);
    const idx = state.webhook.deadLetters.findIndex((d) => d.id === id);
    if (idx < 0) return { ok: false, message: "死信不存在" };
    const [dl] = state.webhook.deadLetters.splice(idx, 1);
    state.webhook.deliveries.unshift({
      id: uid("wh"),
      at: nowIso(),
      event: dl.event,
      attempts: 1,
      status: "DELIVERED",
      replayOf: dl.id,
    });
    S().emit();
    return { ok: true };
  }

  function confirmV2Migration() {
    const state = S().getState();
    ensureEcoShape(state);
    const m = state.migration;
    if (m.confirmed) {
      return { ok: false, code: "ALREADY_MIGRATED", message: "迁移已完成" };
    }
    const converted = Math.ceil(m.v2Balance / 10);
    state.credits.elastic_permanent += converted;
    m.converted = converted;
    m.confirmed = true;
    m.confirmedAt = nowIso();
    if (!state.ledger) state.ledger = [];
    state.ledger.unshift({
      id: uid("led"),
      at: nowIso(),
      type: "V2_MIGRATION",
      amount: converted,
      note: `旧版余额 ${m.v2Balance} → 弹性积分 ${converted}（10:1）`,
    });
    if (!state.audit) state.audit = [];
    state.audit.unshift({
      id: uid("aud"),
      at: nowIso(),
      type: "V2_MIGRATION",
      converted,
      nd006: "OPEN",
    });
    S().emit();
    return { ok: true, converted, disclaimer: m.disclaimer };
  }

  function submitCorporateVoucher(amountCny, note) {
    const state = S().getState();
    S().ensureAdminShape(state);
    const amt = Number(amountCny) || 0;
    if (amt <= 0) return { ok: false, message: "金额须 > 0" };
    const order = {
      id: uid("ord"),
      tenant: state.session?.tenantName || "演示租户",
      type: "CORPORATE_TRANSFER",
      amount: amt,
      status: "SANDBOX_PENDING",
      invoice: "NONE",
      voucher: "SUBMITTED",
      note: note || "对公转账凭证",
      createdAt: nowIso(),
    };
    state.orders.unshift(order);
    S().emit();
    return { ok: true, orderId: order.id };
  }

  function submitInvoiceRequest(orderId) {
    const state = S().getState();
    S().ensureAdminShape(state);
    const o = state.orders.find((x) => x.id === orderId);
    if (!o) return { ok: false, message: "订单不存在" };
    if (o.invoice === "ISSUED") return { ok: false, message: "已开票" };
    o.invoice = "PENDING";
    S().emit();
    return { ok: true };
  }

  function buyRetailPack() {
    const state = S().getState();
    // ST-007 alternative: non-subscribers may buy retail pack
    state.credits.elastic_permanent += 50;
    if (!state.ledger) state.ledger = [];
    state.ledger.unshift({
      id: uid("led"),
      at: nowIso(),
      type: "RETAIL_PACK",
      amount: 50,
      note: "散客按量包 CNY 89.00 → +50 弹性积分（沙箱）",
    });
    S().ensureAdminShape(state);
    state.orders.unshift({
      id: uid("ord"),
      tenant: state.session?.tenantName || "演示租户",
      type: "RETAIL_PACK",
      amount: 89,
      status: "SANDBOX_PAID",
      invoice: "NONE",
      voucher: "NONE",
      createdAt: nowIso(),
    });
    S().emit();
    return { ok: true, credits: 50 };
  }

  /** ST-003: subaccount engine whitelist + daily quota */
  function assertSubaccountAllowed(tier, cost) {
    const state = S().getState();
    const session = state.session;
    if (!session || !session.memberId) return { ok: true };
    S().ensureAdminShape(state);
    const m = state.teamMembers.find((x) => x.id === session.memberId);
    if (!m) return { ok: true };
    if (m.status === "DISABLED") {
      return {
        ok: false,
        code: "ERR_ROLE_FORBIDDEN",
        http: 403,
        message: "子账号已禁用，无法提交任务",
      };
    }
    const engines = m.engines || [];
    if (!engines.includes(tier)) {
      return {
        ok: false,
        code: "TIER_NOT_PERMITTED",
        http: 403,
        message: `当前子账号无权使用 ${tier.toUpperCase()} 引擎档位，请联系管理员调整`,
      };
    }
    const need = cost || 0;
    if (m.dailyLimit > 0 && m.usedToday + need > m.dailyLimit) {
      m.status = "QUOTA_HIT";
      return {
        ok: false,
        code: "DAILY_QUOTA_EXCEEDED",
        http: 403,
        message: `已达今日消耗上限（限额 ${m.dailyLimit}，已用 ${m.usedToday}，本次 ${need}）`,
      };
    }
    return { ok: true, member: m };
  }

  function recordSubaccountUsage(cost) {
    const state = S().getState();
    const session = state.session;
    if (!session || !session.memberId) return;
    S().ensureAdminShape(state);
    const m = state.teamMembers.find((x) => x.id === session.memberId);
    if (!m) return;
    m.usedToday += cost;
    if (m.dailyLimit > 0 && m.usedToday >= m.dailyLimit) m.status = "QUOTA_HIT";
  }

  // wrap createBatch for ST-003
  const originalCreateBatch = S().createBatch;
  function createBatchGuarded() {
    const state = S().getState();
    const recipe = state.ui.recipe;
    const selected = state.assets.filter((a) => state.ui.selectedAssetIds.includes(a.id));
    const cost = selected.length;
    const gate = assertSubaccountAllowed(recipe.tier, cost);
    if (!gate.ok) {
      S().emit();
      return gate;
    }
    const r = originalCreateBatch();
    if (r.ok) recordSubaccountUsage(cost);
    return r;
  }

  const originalReset = S().resetDemoData;
  function resetDemoData() {
    originalReset();
    ensureEcoShape(S().getState());
    S().emit();
  }

  ensureOnLoad();

  Object.assign(S(), {
    CSV_TEMPLATES,
    ensureEcoShape,
    listLibraryItems,
    blockGenerateEntry,
    importCsv,
    tryShopifyWrite,
    tryChromeWrite,
    createApiKey,
    revokeApiKey,
    saveWebhook,
    simulateWebhookDelivery,
    replayDeadLetter,
    confirmV2Migration,
    submitCorporateVoucher,
    submitInvoiceRequest,
    buyRetailPack,
    assertSubaccountAllowed,
    createBatch: createBatchGuarded,
    resetDemoData,
  });
  Object.defineProperty(S(), "OPENAPI_STUB", {
    enumerable: true,
    configurable: true,
    get() {
      return OPENAPI_STUB();
    },
  });
})(window);
