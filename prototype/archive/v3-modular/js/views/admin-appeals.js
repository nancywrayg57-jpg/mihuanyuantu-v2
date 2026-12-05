(function (global) {
  const pages = { tickets: 1 };
  let typeFilter = "ALL";
  let keyword = "";
  let selected = null;
  let draft = {};
  let actor = null;
  const types = { LOCK_IMAGE: "锁图申诉", UNFREEZE: "解封申请", CREDIT_ISSUE: "积分问题", ACCOUNT_ISSUE: "账号问题", OTHER: "其它" };
  const directActions = {
    LOCK_IMAGE: { id: "UNLOCK_IMAGE", label: "解除锁图" },
    UNFREEZE: { id: "UNFREEZE", label: "解封" },
    CREDIT_ISSUE: { id: "CREDIT_ADJUST", label: "调整积分" },
    ACCOUNT_ISSUE: { id: "RESOLVE", label: "登记账号处理结果" },
    OTHER: { id: "RESOLVE", label: "答复并结单" },
  };

  function render(root) {
    const currentActor = V3Store.getState().session?.email;
    if (actor !== currentActor) { actor = currentActor; selected = null; draft = {}; }
    const E = V3UI.ticketEscape;
    const all = V3Store.listAdminTickets();
    const filtered = all.filter((a) => (typeFilter === "ALL" || a.type === typeFilter) && `${a.id} ${a.tenant} ${a.summary} ${V3UI.appealTypeLabel(a.type)}`.toLowerCase().includes(keyword.toLowerCase()));
    const page = V3UI.paginate(filtered, pages.tickets);
    pages.tickets = page.page;
    const detail = selected ? V3Store.getTicket(selected.id, selected.tenantId) : null;
    const actions = detail ? V3Store.ticketActions(detail) : [];
    const primary = detail ? directActions[detail.type] : null;
    const direct = primary && actions.some((action) => action.id === primary.id) ? primary : null;
    if (!actions.some((a) => a.id === draft.action)) draft.action = actions.some((a) => a.id === "REPLY") ? "REPLY" : actions[0]?.id;
    const targets = detail ? V3Store.ticketTargets(detail, draft.action) : [];
    const needsTarget = ["UNFREEZE", "UNLOCK_IMAGE"].includes(draft.action);
    const isDirect = direct?.id === draft.action;
    root.innerHTML = `<div class="page"><div class="page-header"><h2>工单管理</h2></div><div class="page-body">
      ${V3UI.sectionTitle("工单列表", "查看提交内容与处理记录；按类型及角色处理，一次提交生效。")}
      <div class="toolbar" style="margin-bottom:12px"><select id="ticket-type" aria-label="工单类型筛选"><option value="ALL">全部类型</option>${Object.entries(types).map(([id, label]) => `<option value="${id}" ${typeFilter === id ? "selected" : ""}>${label}</option>`).join("")}</select>
      <input id="ticket-q" type="search" aria-label="搜索工单" placeholder="搜索单号 / 租户 / 摘要" value="${E(keyword)}"/><button class="btn btn-sm" id="ticket-search">搜索</button></div>
      <table class="data-table"><thead><tr><th>工单号</th><th>租户</th><th>类型</th><th>摘要</th><th>状态</th><th>操作</th></tr></thead><tbody>${page.slice.map((a) => `<tr><td>${E(a.id)}</td><td>${E(a.tenant)}</td><td>${E(V3UI.appealTypeLabel(a.type))}</td><td>${E(a.summary)}</td><td><span class="pill">${E(V3UI.appealStatusLabel(a.status))}</span></td><td><button class="btn btn-sm" data-detail="${E(a.id)}" data-tenant="${E(a.tenantId || "")}">查看 / 处理</button></td></tr>`).join("") || V3UI.emptyRow(6, "工单")}</tbody></table>
      ${V3UI.renderPager(page.page, page.pages, page.total, 'data-pager="tickets"')}</div></div>
      ${detail ? `<div class="modal-backdrop" data-ticket-close><div class="modal modal-with-close" role="dialog" aria-label="工单详情与处理" style="width:calc(100vw - 32px);max-width:780px;max-height:88vh;overflow:auto" data-ticket-panel>
        <button class="modal-close-x" aria-label="关闭" data-ticket-close>×</button><h3>工单详情与处理</h3>
        ${actions.length ? `<h4>处理工单</h4>
          ${direct ? `<div class="toolbar"><button type="button" class="btn ${isDirect ? "btn-primary" : ""}" data-ticket-direct aria-pressed="${isDirect}">${E(direct.label)}</button></div>` : '<p class="muted">当前角色可受理或回复。此类型的具体处理由有权限的角色执行。</p>'}
          <form id="ticket-process">
          <label for="ticket-action">处理方式</label><select id="ticket-action" style="width:100%">${actions.map((a) => `<option value="${a.id}" ${draft.action === a.id ? "selected" : ""}>${E(a.label)}</option>`).join("")}</select>
          ${needsTarget ? `<label for="ticket-target">关联对象（限本工单租户）</label><select id="ticket-target" required style="width:100%"><option value="">请选择</option>${targets.map((t) => `<option value="${E(t.id)}" ${draft.targetId === t.id ? "selected" : ""}>${E(t.label)}</option>`).join("")}</select>${!targets.length ? '<p class="muted">没有可操作的关联对象，可先回复核查结果。</p>' : ""}` : ""}
          ${draft.action === "CREDIT_ADJUST" ? `<label for="ticket-amount">积分调整（正数补记，负数扣减）</label><input id="ticket-amount" required inputmode="numeric" value="${E(draft.amount || "")}" placeholder="例如 5 或 -2"/><p class="muted">只调整本租户的可用总积分，新增流水，不改写历史消费记录。</p>` : ""}
          ${isDirect && detail.type === "ACCOUNT_ISSUE" ? '<p class="muted">登记已核查的账号处理结果，商家可在工单中查看。</p>' : ""}
          <label for="ticket-reply">处理说明 / 回复（必填，用户可见）</label><textarea id="ticket-reply" required maxlength="5000" rows="4" style="width:100%">${E(draft.reply || "")}</textarea>
          <div class="toolbar" style="justify-content:flex-end;margin-top:12px"><button class="btn" type="button" data-ticket-close>取消</button><button class="btn btn-primary" type="submit" ${needsTarget && !targets.length ? "disabled" : ""}>${isDirect ? `确认${E(direct.label)}` : "提交处理"}</button></div>
        </form>` : '<p class="muted">此工单已结束或当前角色无处理权限，仅可查看记录。</p>'}
        ${V3UI.renderTicketDetailHtml(detail)}
      </div></div>` : ""}`;
    V3UI.bindHelpTips(root);
    V3UI.bindPager(root, pages, "tickets", () => render(root));
    root.querySelector("#ticket-type").onchange = (e) => { typeFilter = e.target.value; pages.tickets = 1; render(root); };
    root.querySelector("#ticket-search").onclick = () => { keyword = root.querySelector("#ticket-q").value; pages.tickets = 1; render(root); };
    root.querySelectorAll("[data-detail]").forEach((button) => { button.onclick = () => { selected = { id: button.dataset.detail, tenantId: button.dataset.tenant }; draft = {}; render(root); }; });
    if (detail) {
      root.querySelector("[data-ticket-panel]").onclick = (e) => e.stopPropagation();
      root.querySelectorAll("[data-ticket-close]").forEach((button) => { button.onclick = (e) => { if (e.target.hasAttribute("data-ticket-close")) { selected = null; draft = {}; render(root); } }; });
      const collect = () => ({ action: root.querySelector("#ticket-action")?.value, reply: root.querySelector("#ticket-reply")?.value || "", targetId: root.querySelector("#ticket-target")?.value || "", amount: root.querySelector("#ticket-amount")?.value || "" });
      const directButton = root.querySelector("[data-ticket-direct]");
      if (directButton) directButton.onclick = () => {
        if (isDirect) return;
        draft = { ...collect(), action: direct.id, targetId: "" };
        render(root);
      };
      const action = root.querySelector("#ticket-action");
      if (action) action.onchange = () => { draft = collect(); render(root); };
      const form = root.querySelector("#ticket-process");
      if (form) {
        const expectedVersion = detail.version;
        form.onsubmit = (e) => {
          e.preventDefault();
          draft = collect();
          const result = V3Store.processTicket(detail.id, detail.tenantId, { ...draft, version: expectedVersion });
          if (!result.ok) { V3App.toast(result.message || "处理失败", "error"); return; }
          draft = {};
          V3App.toast("处理已保存，用户可查看结果", "ok");
          render(root);
        };
      }
    }
  }
  global.V3Views = global.V3Views || {};
  global.V3Views.adminAppeals = { render };
})(window);
