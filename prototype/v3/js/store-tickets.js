/** Ticket workflow for the local prototype. No production APIs or real account operations. */
(function (global) {
  const Store = global.V3Store;
  const staff = ["rp_admin", "rp_order_support", "rp_tech_support"];
  const handlers = {
    LOCK_IMAGE: ["rp_admin", "rp_tech_support"],
    UNFREEZE: ["rp_admin", "rp_order_support"],
    CREDIT_ISSUE: ["rp_admin", "rp_order_support"],
    ACCOUNT_ISSUE: ["rp_admin", "rp_tech_support"],
    OTHER: staff,
  };
  const labels = { ACCEPT: "受理", REPLY: "回复", RESOLVE: "答复并解决", REJECT: "驳回", UNFREEZE: "解封", UNLOCK_IMAGE: "解除锁图", CREDIT_ADJUST: "调整积分" };
  const transitions = { ACCEPT: "IN_REVIEW", REPLY: "IN_REVIEW", RESOLVE: "CORRECTED", REJECT: "REJECTED", UNFREEZE: "RESOLVED_UNFROZEN", UNLOCK_IMAGE: "CORRECTED", CREDIT_ADJUST: "CORRECTED" };
  const open = new Set(["OPEN", "IN_REVIEW"]);
  const fail = (message, code = "VALIDATION_ERROR") => ({ ok: false, code, message });
  const storageConflict = () => fail("其他标签页已保存更新，请刷新页面后再处理工单", "TICKET_STORAGE_CONFLICT");
  const uid = () => global.V3Ids.make("APL");
  const now = () => new Date().toISOString();
  function snapshot(state) {
    const keys = ["appeals", "tenants", "orders", "assets", "ticketDemoTargets", "credits", "subscription", "ledger", "adminLedger", "audit", "systemLogs"];
    const saved = Object.fromEntries(keys.map((key) => [key, state[key] == null ? state[key] : JSON.parse(JSON.stringify(state[key]))]));
    return () => { for (const key of keys) state[key] = saved[key]; };
  }
  function commit(rollback) {
    try { Store.emit({ requireCurrent: true }); return { ok: true }; }
    catch (error) {
      rollback();
      if (error.code === "STORAGE_CONFLICT") return storageConflict();
      return fail("本地保存失败，请释放浏览器存储空间后重试", "TICKET_SAVE_FAILED");
    }
  }

  function ensureDemoTargets(state) {
    if (state.ticketDemoTargets) return;
    const merchant = state.tenants.find((tenant) => tenant.id === "ten_01" && tenant.ownerEmail === "merchant@demo.mhyt");
    const shop = state.tenants.find((tenant) => tenant.id === "ten_03" && tenant.ownerEmail === "xzb@shops.demo");
    const brand = state.tenants.find((tenant) => tenant.id === "ten_02" && tenant.ownerEmail === "siqi@brand.demo");
    state.ticketDemoTargets = {
      images: merchant ? [{ id: "AST-DEMO-TK01", tenantId: merchant.id, name: "演示锁图 · 商品成图", locked: true }] : [],
      orders: [merchant, shop].filter(Boolean).map((tenant) => ({
        id: tenant === merchant ? "ORD-DEMO-TK01" : "ORD-DEMO-TK02",
        tenantId: tenant.id,
        status: "FROZEN_DISPUTE",
        ticketDemo: true,
      })),
    };
    if (brand && brand.availableCredits === undefined) brand.availableCredits = 0;
  }

  function shape() {
    const state = Store.getState();
    Store.ensureAdminShape(state);
    ensureDemoTargets(state);
    for (const ticket of state.appeals || []) {
      if (!ticket.tenantId) {
        const matches = state.tenants.filter((t) => t.name === ticket.tenant);
        if (matches.length === 1) ticket.tenantId = matches[0].id;
      }
      if (!Number.isSafeInteger(ticket.version)) ticket.version = 0;
      if (!Array.isArray(ticket.history)) ticket.history = [];
    }
    return state;
  }

  function ownTenant(state) {
    const session = state.session || {};
    const matches = state.tenants.filter((t) => t.ownerEmail === session.email || (t.members || []).some((m) => m.email === session.email));
    return matches.length === 1 ? matches[0] : null;
  }

  function primaryTenant(state) {
    const email = Store.DEMO_ACCOUNT?.email;
    const matches = email ? state.tenants.filter((tenant) => tenant.ownerEmail === email) : [];
    return matches.length === 1 ? matches[0] : null;
  }

  function listMerchantLedger() {
    const state = shape();
    const tenant = ownTenant(state);
    if (state.session?.role !== "rp_merchant" || !tenant) return [];
    const primary = primaryTenant(state)?.id === tenant.id;
    const legacy = (state.ledger || []).filter((entry) =>
      entry.tenantId === tenant.id || (primary && !entry.tenantId && !entry.ticketId)
    );
    const ids = new Set(legacy.map((entry) => entry.id));
    const adjustments = (state.adminLedger || []).filter((entry) =>
      entry.ticketId && entry.tenantId === tenant.id && !ids.has(entry.id)
    );
    return [...adjustments, ...legacy].sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  }

  function canRead(state, ticket) {
    const session = state.session || {};
    if (staff.includes(session.role)) return session.totpBound && session.totpVerified;
    const tenant = ownTenant(state);
    if (session.role !== "rp_merchant" || !tenant || ticket.tenantId !== tenant.id) return false;
    if (ticket.submitterEmail) return ticket.submitterEmail === session.email;
    return ticket.type === "UNFREEZE" && Boolean(ticket.relatedOrderId) &&
      tenant.ownerEmail === session.email && Boolean(ownedLinkedOrder(state, tenant, ticket));
  }

  function listMyTickets() {
    const state = shape();
    if ((state.session || {}).role !== "rp_merchant") return [];
    return state.appeals.filter((t) => canRead(state, t));
  }

  function getTicket(id, tenantId) {
    const state = shape();
    const tenant = ownTenant(state);
    const scope = tenantId || (tenant && tenant.id);
    return state.appeals.find((t) => t.id === id && t.tenantId === scope && canRead(state, t)) || null;
  }

  function listAdminTickets() {
    const state = shape();
    const session = state.session || {};
    return staff.includes(session.role) && session.totpBound && session.totpVerified ? state.appeals : [];
  }

  function createMerchantTicket(payload) {
    if (!Store.isStorageCurrent()) return storageConflict();
    const state = shape();
    const session = state.session || {};
    const tenant = ownTenant(state);
    if (session.role !== "rp_merchant" || !tenant) return fail("无法确认提交账号所属租户", "ERR_ROLE_FORBIDDEN");
    const p = payload || {};
    const summary = String(p.summary || "").trim();
    if (!Object.hasOwn(handlers, p.type) || !summary) return fail("请选择类型并填写错误摘要");
    if (summary.length > 200 || String(p.description || "").length > 5000) return fail("摘要最多200字，描述最多5000字");
    const shots = Array.isArray(p.screenshots) ? p.screenshots : [];
    if (shots.length > 6 || shots.some((s) => !s || !/^data:image\/(?:png|jpeg|bmp);base64,[a-z\d+/=]+$/i.test(String(s.url || ""))) || shots.reduce((n, s) => n + String(s.url).length, 0) > 2900000) return fail("截图格式或总大小不符合要求，请重新上传");
    const rollback = snapshot(state);
    const ticket = {
      id: uid(), tenantId: tenant.id, tenant: tenant.name,
      submitterEmail: session.email, submitterName: session.displayName || session.email,
      type: p.type, status: "OPEN", summary, description: String(p.description || "").trim(),
      screenshots: shots.map((s) => ({ name: String(s.name || "截图"), url: String(s.url) })),
      createdAt: now(), updatedAt: now(), version: 0, history: [],
    };
    state.appeals.unshift(ticket);
    audit(state, ticket, "CREATE", "提交工单");
    const saved = commit(rollback);
    if (!saved.ok) return saved;
    return { ok: true, ticket };
  }

  function ticketActions(ticket) {
    const state = shape();
    const session = state.session || {};
    if (!ticket || !ticket.tenantId || !staff.includes(session.role) || !canRead(state, ticket) || !open.has(ticket.status)) return [];
    const actions = ticket.status === "OPEN" ? ["ACCEPT", "REPLY"] : ["REPLY"];
    if (Object.hasOwn(handlers, ticket.type) && handlers[ticket.type].includes(session.role)) {
      actions.push("RESOLVE", "REJECT");
      if (ticket.type === "UNFREEZE") actions.push("UNFREEZE");
      if (ticket.type === "LOCK_IMAGE") actions.push("UNLOCK_IMAGE");
      if (ticket.type === "CREDIT_ISSUE") actions.push("CREDIT_ADJUST");
    }
    return actions.map((id) => ({ id, label: labels[id] }));
  }

  function audit(state, ticket, action, reply, extra) {
    const session = state.session || {};
    const entry = { id: global.V3Ids.make("AUD"), at: now(), type: "TICKET_PROCESS", action, tenantId: ticket.tenantId, ticketId: ticket.id, actor: session.email, role: session.role, reply, ...extra };
    state.audit = state.audit || [];
    state.audit.unshift(entry);
    state.systemLogs = state.systemLogs || [];
    state.systemLogs.unshift({ ...entry, level: "INFO", message: `工单 ${ticket.id} · ${labels[action] || action} · ${reply}` });
  }

  // Only migrate a legacy object's tenant name when it uniquely identifies this tenant.
  function belongs(state, object, tenant) {
    if (object.tenantId) return object.tenantId === tenant.id;
    const matches = state.tenants.filter((t) => t.name === object.tenant);
    return matches.length === 1 && matches[0].id === tenant.id;
  }

  function lockedImages(state, tenant) {
    return [...(state.assets || []), ...state.ticketDemoTargets.images]
      .filter((asset) => asset.locked === true && belongs(state, asset, tenant));
  }

  function ownedLinkedOrder(state, tenant, ticket) {
    const matches = (state.orders || []).filter((order) => order.id === ticket.relatedOrderId);
    return matches.length === 1 && belongs(state, matches[0], tenant) ? matches[0] : null;
  }

  function disputedOrders(state, tenant, ticket) {
    if (ticket.relatedOrderId) {
      const linked = ownedLinkedOrder(state, tenant, ticket);
      return linked?.status === "FROZEN_DISPUTE" ? [linked] : [];
    }
    return [...(state.orders || []), ...state.ticketDemoTargets.orders]
      .filter((order) => order.status === "FROZEN_DISPUTE" && belongs(state, order, tenant));
  }

  function creditAdjustment(state, tenant, value) {
    if (String(value).length > 18 || !/^-?\d+$/.test(String(value || ""))) return fail("积分调整须为非零安全整数");
    const delta = BigInt(value);
    const limit = BigInt(Number.MAX_SAFE_INTEGER);
    if (delta === 0n || delta > limit || delta < -limit) return fail("积分调整超出安全范围");
    // The existing single demo balance belongs to the built-in merchant. Other tenants must have an explicit balance.
    const legacy = primaryTenant(state)?.id === tenant.id;
    const keys = ["free_trial", "monthly_current", "monthly_rollover", "elastic_permanent"];
    const balances = legacy ? keys.map((k) => state.credits[k]) : [tenant.availableCredits];
    if (balances.some((n) => !Number.isSafeInteger(n) || n < 0)) return fail("该租户未记录可核实的演示余额，请先回复核查结果");
    const before = balances.reduce((a, n) => a + BigInt(n), 0n);
    if (before > limit) return fail("演示余额超出安全范围，无法调整");
    const after = before + delta;
    if (after < 0n || after > limit) return fail("调整后可用总积分不足或超出安全范围");
    return { ok: true, amount: Number(delta), before: Number(before), after: Number(after), apply() {
      if (!legacy) { tenant.availableCredits = Number(after); return; }
      // Adapter for legacy storage; the ticket exposes one total, no bucket policy.
      if (delta > 0n) state.credits.free_trial = Number(BigInt(state.credits.free_trial) + delta);
      else {
        let left = -delta;
        for (const key of keys) {
          const balance = BigInt(state.credits[key]);
          const take = balance < left ? balance : left;
          state.credits[key] = Number(balance - take); left -= take;
        }
      }
    } };
  }

  function processTicket(id, tenantId, payload) {
    if (!Store.isStorageCurrent()) return storageConflict();
    const state = shape();
    const p = payload || {};
    const session = state.session || {};
    if (!staff.includes(session.role)) return fail("仅管理侧可处理工单", "ERR_ROLE_FORBIDDEN");
    if (!session.totpBound || !session.totpVerified) return fail("请先完成二次验证", "ERR_ADMIN_2FA_REQUIRED");
    const ticket = state.appeals.find((t) => t.id === id && t.tenantId === tenantId);
    const tenant = state.tenants.find((t) => t.id === tenantId);
    if (!ticket || !tenant) return fail("工单或所属租户不存在");
    if (!Number.isSafeInteger(p.version) || p.version !== ticket.version) return fail("工单已更新，请重新打开详情后处理", "TICKET_CONFLICT");
    if (ticket.version >= Number.MAX_SAFE_INTEGER) return fail("工单版本异常，无法处理");
    if (!ticketActions(ticket).some((a) => a.id === p.action)) return fail("当前角色、工单类型或状态不允许此操作", "ERR_ROLE_FORBIDDEN");
    const reply = String(p.reply || "").trim();
    if (!reply || reply.length > 5000) return fail("请填写处理说明或回复（最多5000字）");
    const targetId = String(p.targetId || "").trim();
    let effect = () => {};
    let result = labels[p.action];
    if (p.action === "UNFREEZE") {
      if (!targetId) return fail("请选择解封对象");
      if (targetId === "TENANT") {
        if (ticket.relatedOrderId) return fail("此工单只可解封关联订单");
        if (session.role !== "rp_admin") return fail("租户账号解封仅管理员可执行", "ERR_ROLE_FORBIDDEN");
        if (!["FROZEN", "SUSPENDED"].includes(tenant.status)) return fail("该租户没有账号冻结状态，可回复核查结果");
        effect = () => { tenant.status = "ACTIVE"; tenant.unfrozenAt = now(); tenant.unfrozenBy = session.email; tenant.unfreezeTicketId = ticket.id; };
        result = `已解封租户 ${tenant.name}`;
      } else {
        const order = disputedOrders(state, tenant, ticket).find((item) => item.id === targetId);
        if (!order) return fail("未找到本租户对应的争议冻结订单");
        effect = () => {
          order.tenantId = tenant.id;
          order.status = "SANDBOX_PAID";
          order.unfreezeTicketId = ticket.id;
          if (ticket.relatedOrderId === order.id && order.type === "SANDBOX_SUB" &&
              state.subscription?.status === "FROZEN_DISPUTE" &&
              state.subscription.disputeOrderId === order.id && state.subscription.disputeTenantId === tenant.id) {
            state.subscription.status = "ACTIVE";
            delete state.subscription.disputeOrderId;
            delete state.subscription.disputeTenantId;
          }
        };
        result = `已解除争议冻结 ${order.id}`;
      }
    }
    if (p.action === "UNLOCK_IMAGE") {
      const asset = lockedImages(state, tenant).find((item) => item.id === targetId);
      if (!asset) return fail("未找到该租户关联的锁定图片，请核实图片编号");
      effect = () => { asset.tenantId = tenant.id; asset.locked = false; asset.unlockTicketId = ticket.id; };
      result = `已解除锁图 ${asset.id}`;
    }
    let adjustment;
    if (p.action === "CREDIT_ADJUST") {
      adjustment = creditAdjustment(state, tenant, p.amount);
      if (!adjustment.ok) return adjustment;
      effect = adjustment.apply;
      result = `可用总积分 ${adjustment.before} → ${adjustment.after}（${adjustment.amount > 0 ? "+" : ""}${adjustment.amount}）`;
    }
    // Validation completes before any effect. Stale versions/terminal states cannot repeat an adjustment.
    const rollback = snapshot(state);
    effect();
    const from = ticket.status;
    ticket.status = transitions[p.action];
    ticket.version += 1;
    ticket.updatedAt = now();
    const record = { at: ticket.updatedAt, actor: session.email, role: session.role, action: p.action, label: labels[p.action], from, status: ticket.status, reply, result, targetId, version: ticket.version };
    ticket.history.push(record);
    ticket.lastReply = reply;
    ticket.processedBy = session.email;
    if (!open.has(ticket.status)) ticket.resolution = record;
    if (adjustment) {
      const entry = { id: global.V3Ids.make("LED"), at: ticket.updatedAt, tenantId, ticketId: ticket.id, type: "ADJUST", amount: adjustment.amount, before: adjustment.before, after: adjustment.after, user: session.email, note: reply };
      state.adminLedger = state.adminLedger || [];
      state.adminLedger.unshift(entry);
      if (primaryTenant(state)?.id === tenantId) {
        state.ledger = state.ledger || [];
        state.ledger.unshift({ ...entry });
      }
    }
    audit(state, ticket, p.action, reply, { targetId, result });
    const saved = commit(rollback);
    if (!saved.ok) return saved;
    return { ok: true, ticket, result };
  }

  function ticketTargets(ticket, action) {
    const state = shape();
    const tenant = state.tenants.find((t) => t.id === ticket.tenantId);
    if (!tenant || !ticketActions(ticket).some((item) => item.id === action)) return [];
    if (action === "UNFREEZE") {
      const options = disputedOrders(state, tenant, ticket).map((order) => ({
        id: order.id, label: `${order.ticketDemo ? "演示争议订单" : "争议订单"} ${order.id}`,
      }));
      if (!ticket.relatedOrderId && state.session.role === "rp_admin" && ["FROZEN", "SUSPENDED"].includes(tenant.status)) options.unshift({ id: "TENANT", label: `租户账号 ${tenant.name}` });
      return options;
    }
    if (action === "UNLOCK_IMAGE") return lockedImages(state, tenant).map((asset) => ({ id: asset.id, label: `${asset.id} · ${asset.name || asset.sku || "图片"}` }));
    return [];
  }

  Object.assign(Store, { createMerchantTicket, listMyTickets, getTicket, listAdminTickets, listMerchantLedger, ticketActions, ticketTargets, processTicket });
})(window);
