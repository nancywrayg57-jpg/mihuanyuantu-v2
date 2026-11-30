(function (global) {
  const pages = { tickets: 1 };
  let typeFilter = "ALL";
  let keyword = "";

  function render(root) {
    V3Store.ensureAdminShape(V3Store.getState());
    if (V3Store.ensureFullDemo) V3Store.ensureFullDemo(V3Store.getState());
    const state = V3Store.getState();
    const all = state.appeals || [];
    const filtered = all.filter((a) => {
      if (typeFilter !== "ALL" && a.type !== typeFilter) return false;
      if (keyword) {
        const q = keyword.toLowerCase();
        const blob = `${a.id} ${a.tenant} ${a.summary} ${V3UI.appealTypeLabel(a.type)}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
    const ticketPage = V3UI.paginate(filtered, pages.tickets);
    pages.tickets = ticketPage.page;

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div><h2>工单管理</h2></div>
        </div>
        <div class="page-body">
          ${V3UI.sectionTitle("工单列表", "锁图、解封、积分、账号等问题工单统一处理；提交后立即生效，无需复核。")}
          <div class="toolbar" style="margin-bottom:12px">
            <select id="ticket-type">
              <option value="ALL" ${typeFilter === "ALL" ? "selected" : ""}>全部类型</option>
              <option value="LOCK_IMAGE" ${typeFilter === "LOCK_IMAGE" ? "selected" : ""}>锁图申诉</option>
              <option value="UNFREEZE" ${typeFilter === "UNFREEZE" ? "selected" : ""}>解封申请</option>
              <option value="CREDIT_ISSUE" ${typeFilter === "CREDIT_ISSUE" ? "selected" : ""}>积分问题</option>
              <option value="ACCOUNT_ISSUE" ${typeFilter === "ACCOUNT_ISSUE" ? "selected" : ""}>账号问题</option>
              <option value="OTHER" ${typeFilter === "OTHER" ? "selected" : ""}>其它</option>
            </select>
            <input id="ticket-q" type="search" placeholder="搜索单号 / 租户 / 摘要" value="${keyword.replace(/"/g, "&quot;")}" style="min-width:220px" />
            <button class="btn btn-sm" type="button" id="ticket-search">搜索</button>
          </div>
          <table class="data-table">
            <thead><tr><th>工单号</th><th>租户</th><th>类型</th><th>摘要</th><th>状态</th><th>操作</th></tr></thead>
            <tbody>
              ${
                ticketPage.slice.length
                  ? ticketPage.slice
                      .map(
                        (a) => `<tr>
                          <td>${a.id}</td>
                          <td>${a.tenant}</td>
                          <td>${V3UI.appealTypeLabel(a.type)}</td>
                          <td>${a.summary}</td>
                          <td><span class="pill">${V3UI.appealStatusLabel(a.status)}</span></td>
                          <td class="ops-cell"><div class="cell-actions">
                            ${
                              a.status === "OPEN"
                                ? `<button class="btn btn-sm" data-next="IN_REVIEW" data-id="${a.id}">受理</button>`
                                : ""
                            }
                            ${
                              a.type === "UNFREEZE" && a.status !== "RESOLVED_UNFROZEN" && a.status !== "CLOSED"
                                ? `<button class="btn btn-sm btn-primary" data-unfreeze="${a.id}">解封</button>`
                                : ""
                            }
                            ${
                              a.status !== "CLOSED" && a.status !== "RESOLVED_UNFROZEN"
                                ? `<button class="btn btn-sm" data-next="CLOSED" data-id="${a.id}">关闭</button>`
                                : "—"
                            }
                          </div></td>
                        </tr>`
                      )
                      .join("")
                  : V3UI.emptyRow(6, "工单")
              }
            </tbody>
          </table>
          ${V3UI.renderPager(ticketPage.page, ticketPage.pages, ticketPage.total, 'data-pager="tickets"')}
        </div>
      </div>`;

    V3UI.bindHelpTips(root);
    const typeEl = root.querySelector("#ticket-type");
    const qEl = root.querySelector("#ticket-q");
    if (typeEl) {
      typeEl.onchange = () => {
        typeFilter = typeEl.value;
        pages.tickets = 1;
        render(root);
      };
    }
    root.querySelector("#ticket-search").onclick = () => {
      keyword = (qEl && qEl.value) || "";
      pages.tickets = 1;
      render(root);
    };
    root.querySelectorAll("[data-next]").forEach((el) => {
      el.onclick = () => {
        const r = V3Store.advanceAppeal(el.getAttribute("data-id"), el.getAttribute("data-next"));
        if (r.ok) V3App.toast("已更新", "ok");
        else V3App.toast(V3UI.userError(r), "error");
      };
    });
    root.querySelectorAll("[data-unfreeze]").forEach((el) => {
      el.onclick = () => {
        V3UI.confirmAction({
          title: "确认解封",
          message: "将立即解封该租户相关冻结状态，无需第二人确认。",
          confirmText: "解封",
          onConfirm: () => {
            const r = V3Store.advanceAppeal(el.getAttribute("data-unfreeze"), "RESOLVED_UNFROZEN");
            if (r.ok) V3App.toast("已解封", "ok");
            else V3App.toast(V3UI.userError(r), "error");
          },
        });
      };
    });
    V3UI.bindPager(root, pages, "tickets", () => render(root));
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.adminAppeals = { render };
})(window);
