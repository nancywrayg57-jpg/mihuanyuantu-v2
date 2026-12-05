(function (global) {
  const pages = { orders: 1, ledger: 1 };
  let tab = "orders";

  function tierLabel(t) {
    const m = { standard: "Standard", pro: "Pro", max: "MAX" };
    return m[String(t || "").toLowerCase()] || t || "—";
  }

  function openAdjustDialog(orderId) {
    V3UI.openFormDialog({
      title: "调整积分",
      confirmText: "提交",
      fields: [
        { name: "amount", label: "积分数量（可为负）", type: "number", value: "10", placeholder: "例如 10 或 -5" },
        { name: "reason", label: "原因说明", type: "textarea", value: "客服调整积分", placeholder: "请填写原因" },
      ],
      onSubmit: (values) => {
        const amount = values.amount;
        const reason = (values.reason || "").trim() || "客服调整积分";
        V3UI.confirmAction({
          title: "确认调整积分",
          message: `将对该订单立即调整 ${amount} 积分。<br/>原因：${reason}`,
          confirmText: "确认提交",
          onConfirm: () => {
            const r = V3Store.adjustOrderCredits(orderId, amount, reason);
            if (r.ok) V3App.toast("积分已调整并生效", "ok");
            else V3App.toast(V3UI.userError(r), "error");
          },
        });
      },
    });
  }

  function render(root) {
    V3Store.ensureAdminShape(V3Store.getState());
    const state = V3Store.getState();
    const role = state.session?.role;
    const canWrite = role === "rp_admin" || role === "rp_order_support";
    const orders = (state.orders || []).filter((o) => o.type !== "CORPORATE_TRANSFER");
    const orderPage = V3UI.paginate(orders, pages.orders);
    const creditLedger = (state.adminLedger || []).filter((e) =>
      V3Store.isCreditLedgerEntry ? V3Store.isCreditLedgerEntry(e) : e.amount != null
    );
    const ledgerPage = V3UI.paginate(creditLedger, pages.ledger);
    pages.orders = orderPage.page;
    pages.ledger = ledgerPage.page;

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div><h2>订单管理</h2></div>
        </div>
        <div class="page-body">
          <div class="filter-tabs page-tabs" style="margin-bottom:14px">
            <button type="button" class="filter-tab ${tab === "orders" ? "active" : ""}" data-tab="orders">订单列表</button>
            <button type="button" class="filter-tab ${tab === "ledger" ? "active" : ""}" data-tab="ledger">账户流水</button>
          </div>

          ${
            tab === "orders"
              ? `
          ${V3UI.sectionTitle("订单列表", "查看租户充值类订单，并可调整积分（提交即生效）。")}
          <table class="data-table">
            <thead>
              <tr><th>订单号</th><th>租户</th><th>类型</th><th>金额</th><th>状态</th><th>操作</th></tr>
            </thead>
            <tbody>
              ${
                orderPage.slice.length
                  ? orderPage.slice
                      .map(
                        (o) => `<tr>
                    <td>${o.id}</td>
                    <td>${o.tenant}</td>
                    <td>${V3UI.orderTypeLabel(o.type)}</td>
                    <td>${o.amount}</td>
                    <td><span class="pill ${String(o.status).includes("PAID") ? "pill-ok" : "pill-muted"}">${V3UI.orderStatusLabel(o.status)}</span></td>
                    <td class="ops-cell"><div class="cell-actions">
                      <button class="btn btn-sm btn-primary" data-adj="${o.id}" ${canWrite ? "" : "disabled"}>调整积分</button>
                    </div></td>
                  </tr>`
                      )
                      .join("")
                  : V3UI.emptyRow(6, "订单")
              }
            </tbody>
          </table>
          ${V3UI.renderPager(orderPage.page, orderPage.pages, orderPage.total, 'data-pager="orders"')}`
              : `
          ${V3UI.sectionTitle("账户流水", "任务消费、退回与人工调整等积分变动记录。")}
          <table class="data-table ledger-table">
            <thead>
              <tr>
                <th>时间</th>
                <th>用户</th>
                <th>任务 / 批次</th>
                <th>引擎档位</th>
                <th>积分变动</th>
                <th>说明</th>
              </tr>
            </thead>
            <tbody>
              ${
                ledgerPage.slice.length
                  ? ledgerPage.slice
                      .map((e) => {
                        const taskBatch = [e.taskId, e.batchId].filter(Boolean).join(" / ") || "—";
                        return `<tr>
                          <td>${V3UI.formatDateTime(e.at)}</td>
                          <td>${e.user || "—"}</td>
                          <td>${taskBatch}</td>
                          <td>${tierLabel(e.tier)}</td>
                          <td>${e.amount == null || e.amount === "" ? "—" : e.amount}</td>
                          <td>${V3UI.ticketEscape(V3UI.ledgerNoteLabel(e.note))}</td>
                        </tr>`;
                      })
                      .join("")
                  : V3UI.emptyRow(6, "流水")
              }
            </tbody>
          </table>
          ${V3UI.renderPager(ledgerPage.page, ledgerPage.pages, ledgerPage.total, 'data-pager="ledger"')}`
          }
        </div>
      </div>`;

    V3UI.bindHelpTips(root);
    root.querySelectorAll("[data-tab]").forEach((el) => {
      el.onclick = () => {
        tab = el.getAttribute("data-tab");
        render(root);
      };
    });
    root.querySelectorAll("[data-adj]").forEach((el) => {
      el.onclick = () => openAdjustDialog(el.getAttribute("data-adj"));
    });
    V3UI.bindPager(root, pages, "orders", () => render(root));
    V3UI.bindPager(root, pages, "ledger", () => render(root));
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.adminOrders = { render };
})(window);
