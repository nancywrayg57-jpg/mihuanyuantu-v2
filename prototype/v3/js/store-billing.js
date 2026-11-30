/**
 * Phase 3: sandbox subscription matrix + dispute freeze/unfreeze hooks.
 */
(function (global) {
  const S = () => global.V3Store;

  const PLANS = {
    starter: {
      id: "starter",
      name: "Starter",
      priceCny: 499,
      credits: 500,
      batchLimit: 100,
      blurb: "铺货起步 · 单批上限 100",
    },
    growth: {
      id: "growth",
      name: "Growth",
      priceCny: 999,
      credits: 2000,
      batchLimit: 250,
      blurb: "多店运营 · 单批上限 250",
    },
    scale: {
      id: "scale",
      name: "Scale",
      priceCny: 1999,
      credits: 5000,
      batchLimit: 500,
      blurb: "店群规模 · 单批上限 500",
    },
  };

  const ELASTIC = {
    S: { id: "S", credits: 100, priceCny: 99 },
    M: { id: "M", credits: 300, priceCny: 269 },
    L: { id: "L", credits: 1000, priceCny: 799 },
  };

  const TIER_PRICE = {
    standard: 1,
    pro: 3,
    max: 5,
  };

  const PLAN_ORDER = ["none", "starter", "growth", "scale"];

  function nowIso() {
    return new Date().toISOString();
  }

  function uid(prefix) {
    return (global.V3Ids && global.V3Ids.make(prefix)) || `${prefix}-${Date.now().toString(36)}`;
  }

  function defaultSubscription() {
    return {
      plan: "none",
      status: "NONE",
      creditsGranted: 0,
      periodEnd: null,
      currencyLock: null,
      lastSandboxPaidAt: null,
    };
  }

  function ensureSubscription(state) {
    if (!state.subscription) state.subscription = defaultSubscription();
    return state.subscription;
  }

  function pushLedger(entry) {
    const state = S().getState();
    if (!state.ledger) state.ledger = [];
    state.ledger.unshift({ id: uid("led"), at: nowIso(), ...entry });
    if (state.ledger.length > 80) state.ledger.length = 80;
  }

  function pushAudit(entry) {
    const state = S().getState();
    if (!state.audit) state.audit = [];
    state.audit.unshift({ id: uid("aud"), at: nowIso(), ...entry });
  }

  function periodEndPlus30() {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString();
  }

  function ensureAdminCollections(state) {
    if (typeof S().ensureAdminShape === "function") S().ensureAdminShape(state);
    if (!state.orders) state.orders = [];
    if (!state.appeals) state.appeals = [];
  }

  function sandboxSubscribe(planId) {
    const state = S().getState();
    const sub = ensureSubscription(state);
    const plan = PLANS[planId];
    if (!plan) return { ok: false, message: "未知套餐" };
    if (sub.status === "FROZEN_DISPUTE") {
      return { ok: false, code: "ERR_TENANT_FROZEN_DISPUTE", message: "账户因支付争议已冻结，无法开通或变更订阅" };
    }
    if (sub.plan !== "none" && sub.status === "ACTIVE") {
      return { ok: false, code: "ALREADY_SUBSCRIBED", message: "已有订阅，请使用升级" };
    }

    const grant = plan.credits;
    state.credits.monthly_current += grant;
    sub.plan = plan.id;
    sub.status = "ACTIVE";
    sub.creditsGranted = grant;
    sub.periodEnd = periodEndPlus30();
    sub.currencyLock = sub.currencyLock || "CNY";
    sub.lastSandboxPaidAt = nowIso();

    pushLedger({
      type: "SANDBOX_SUBSCRIBE",
      amount: grant,
      note: `沙箱开通 ${plan.name} · +${grant} 月卡积分 · SANDBOX_PAID`,
    });
    pushAudit({ type: "SANDBOX_SUBSCRIBE", plan: plan.id, currencyLock: sub.currencyLock });

    ensureAdminCollections(state);
    state.orders.unshift({
      id: uid("ord"),
      tenant: state.session?.tenantName || "演示租户",
      type: "SANDBOX_SUB",
      plan: plan.id,
      amount: plan.priceCny,
      status: "SANDBOX_PAID",
      invoice: "NONE",
      voucher: "NONE",
      createdAt: nowIso(),
    });

    S().emit();
    return { ok: true, plan: plan.id, granted: grant, currencyLock: sub.currencyLock };
  }

  function sandboxUpgrade(planId) {
    const state = S().getState();
    const sub = ensureSubscription(state);
    const plan = PLANS[planId];
    if (!plan) return { ok: false, message: "未知套餐" };
    if (sub.status !== "ACTIVE") {
      return { ok: false, message: "无有效订阅，请先开通" };
    }
    if (sub.status === "FROZEN_DISPUTE") {
      return { ok: false, code: "ERR_TENANT_FROZEN_DISPUTE", message: "账户因支付争议已冻结，无法升级" };
    }
    const curIdx = PLAN_ORDER.indexOf(sub.plan);
    const nextIdx = PLAN_ORDER.indexOf(planId);
    if (nextIdx <= curIdx) {
      return { ok: false, message: "只能升级到更高档套餐" };
    }
    const prev = PLANS[sub.plan];
    const delta = Math.max(0, plan.credits - (prev ? prev.credits : 0));
    state.credits.monthly_current += delta;
    sub.plan = plan.id;
    sub.creditsGranted = plan.credits;
    sub.periodEnd = periodEndPlus30();
    sub.lastSandboxPaidAt = nowIso();

    pushLedger({
      type: "SANDBOX_UPGRADE",
      amount: delta,
      note: `沙箱升级至 ${plan.name} · 差额入账 +${delta}`,
    });
    ensureAdminCollections(state);
    state.orders.unshift({
      id: uid("ord"),
      tenant: state.session?.tenantName || "演示租户",
      type: "SANDBOX_UPGRADE",
      plan: plan.id,
      amount: Math.max(0, plan.priceCny - (prev ? prev.priceCny : 0)),
      status: "SANDBOX_PAID",
      invoice: "NONE",
      voucher: "NONE",
      createdAt: nowIso(),
    });
    S().emit();
    return { ok: true, plan: plan.id, granted: delta };
  }

  function buyElastic(packId) {
    const state = S().getState();
    const sub = ensureSubscription(state);
    const pack = ELASTIC[packId];
    if (!pack) return { ok: false, message: "未知弹性包" };
    if (sub.status !== "ACTIVE") {
      return {
        ok: false,
        code: "ERR_ELASTIC_PACK_REQUIRES_SUBSCRIPTION",
        http: 403,
        message: "购买弹性包前请先开通订阅，或选择按量加油包",
      };
    }
    state.credits.elastic_permanent += pack.credits;
    pushLedger({
      type: "SANDBOX_ELASTIC",
      amount: pack.credits,
      note: `沙箱弹性包 ${packId} +${pack.credits}`,
    });
    ensureAdminCollections(state);
    state.orders.unshift({
      id: uid("ord"),
      tenant: state.session?.tenantName || "演示租户",
      type: "SANDBOX_ELASTIC",
      amount: pack.priceCny,
      status: "SANDBOX_PAID",
      invoice: "NONE",
      voucher: "NONE",
      createdAt: nowIso(),
    });
    S().emit();
    return { ok: true, credits: pack.credits };
  }

  function simulateDispute() {
    const state = S().getState();
    const sub = ensureSubscription(state);
    if (sub.status !== "ACTIVE") {
      return { ok: false, message: "仅生效中的订阅可报告支付争议" };
    }
    sub.status = "FROZEN_DISPUTE";
    pushLedger({ type: "DISPUTE_FREEZE", amount: 0, note: "charge.dispute.created · 租户冻结" });
    pushAudit({ type: "DISPUTE_FREEZE", code: "FROZEN_DISPUTE" });

    ensureAdminCollections(state);
    const order = {
      id: uid("ord"),
      tenant: state.session?.tenantName || "演示租户",
      type: "SANDBOX_SUB",
      plan: sub.plan,
      amount: PLANS[sub.plan]?.priceCny || 0,
      status: "FROZEN_DISPUTE",
      invoice: "NONE",
      voucher: "NONE",
      createdAt: nowIso(),
    };
    state.orders.unshift(order);
    state.appeals.unshift({
      id: uid("apl"),
      tenant: state.session?.tenantName || "演示租户",
      type: "UNFREEZE",
      status: "OPEN",
      summary: "沙箱拒付冻结 · 申请解封",
      priority: "HIGH",
      relatedOrderId: order.id,
      createdAt: nowIso(),
    });
    S().emit();
    return { ok: true, orderId: order.id };
  }

  function cancelSandboxSubscription() {
    const state = S().getState();
    const sub = ensureSubscription(state);
    if (sub.status === "FROZEN_DISPUTE") {
      return { ok: false, message: "冻结中请先解封再取消" };
    }
    sub.plan = "none";
    sub.status = "NONE";
    sub.periodEnd = null;
    pushLedger({ type: "SANDBOX_CANCEL", amount: 0, note: "取消沙箱订阅（积分余额保留）" });
    S().emit();
    return { ok: true };
  }

  function unfreezeSubscriptionFromAppeal() {
    const state = S().getState();
    const sub = ensureSubscription(state);
    if (sub.status !== "FROZEN_DISPUTE") return { ok: false, message: "当前非冻结态" };
    sub.status = "ACTIVE";
    pushLedger({ type: "DISPUTE_UNFREEZE", amount: 0, note: "争议解封 · 订阅已恢复" });
    pushAudit({ type: "ND004_DEMO_WRITE", action: "DISPUTE_UNFREEZE" });
    ensureAdminCollections(state);
    state.orders.forEach((o) => {
      if (o.status === "FROZEN_DISPUTE") o.status = "SANDBOX_PAID";
    });
    S().emit();
    return { ok: true };
  }

  function isTenantFrozen() {
    // 原型偏离 · 管理员授权：账户页已取消争议入口，冻结态不再由 UI 触发
    return false;
  }

  function endOfNextMonthIso() {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() + 2, 0, 23, 59, 59).toISOString();
  }

  /** 原型偏离 · 管理员授权：直接充值入弹性桶；展示「有效期至」日期 */
  function topUpCredits(pack) {
    const state = S().getState();
    const credits = Number(pack && pack.credits) || 0;
    if (credits <= 0) return { ok: false, message: "无效充值档" };
    state.credits.elastic_permanent = (state.credits.elastic_permanent || 0) + credits;
    state.creditExpireAt = endOfNextMonthIso();
    pushLedger({
      type: "SANDBOX_TOPUP",
      amount: credits,
      note: `充值到账 ${credits} 积分 · ¥${pack.priceCny || "—"}`,
    });
    S().emit();
    return { ok: true, credits, expireAt: state.creditExpireAt };
  }

  // seed on load
  ensureSubscription(S().getState());
  const st0 = S().getState();
  if (!st0.creditExpireAt) st0.creditExpireAt = endOfNextMonthIso();
  S().emit();

  // wrap resetDemoData to restore subscription
  const prevReset = S().resetDemoData;
  function resetDemoData() {
    prevReset();
    const state = S().getState();
    state.subscription = defaultSubscription();
    state.creditExpireAt = endOfNextMonthIso();
    S().emit();
  }

  Object.assign(S(), {
    PLANS,
    ELASTIC,
    TIER_PRICE,
    PLAN_ORDER,
    ensureSubscription,
    sandboxSubscribe,
    sandboxUpgrade,
    buyElastic,
    simulateDispute,
    cancelSandboxSubscription,
    unfreezeSubscriptionFromAppeal,
    isTenantFrozen,
    topUpCredits,
    resetDemoData,
  });
})(window);
