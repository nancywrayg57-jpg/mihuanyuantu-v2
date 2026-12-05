/**
 * 原型偏离 · 管理员授权：账户页仅充值 + 流水；取消多桶订阅/对公/争议。
 */
(function (global) {
  const pages = { ledger: 1 };

  const TOPUP_PACKS = [
    { id: "p100", priceCny: 99, credits: 100, label: "入门包" },
    { id: "p350", priceCny: 299, credits: 350, label: "常用包" },
    { id: "p800", priceCny: 599, credits: 800, label: "加量包" },
    { id: "p2200", priceCny: 1499, credits: 2200, label: "大额包", highlight: true },
    { id: "p6000", priceCny: 3999, credits: 6000, label: "旗舰包", highlight: true },
  ];

  function endOfNextMonth() {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() + 2, 0, 23, 59, 59);
  }

  function render(root) {
    const state = V3Store.getState();
    if (V3Store.ensureProduct) V3Store.ensureProduct(state);
    const c = state.credits;
    const avail = V3Store.availableCredits();
    const expireAt = state.creditExpireAt ? new Date(state.creditExpireAt) : endOfNextMonth();
    const ledgerPage = V3UI.paginate(V3Store.listMerchantLedger(), pages.ledger);
    pages.ledger = ledgerPage.page;

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div><h2>账户充值</h2></div>
          <div class="toolbar" style="margin:0">
            <button class="btn" type="button" id="go-studio">返回工作台</button>
          </div>
        </div>
        <div class="page-body">
          <div class="bucket-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));max-width:480px">
            <div class="bucket-card">
              <div class="name">剩余积分</div>
              <div class="amt">${avail}</div>
            </div>
            <div class="bucket-card">
              <div class="name">预冻中</div>
              <div class="amt">${c.frozen || 0}</div>
            </div>
          </div>
          <p class="muted" style="margin-top:8px">有效期至 ${V3UI.formatDate(expireAt)}</p>

          <h3 class="admin-h3">充值</h3>
          <div class="plan-grid" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))">
            ${TOPUP_PACKS.map(
              (p) => `<div class="plan-card ${p.highlight ? "current" : ""}">
                <div class="plan-name">${p.label}</div>
                <div class="plan-price">¥${p.priceCny}</div>
                <div class="plan-credits">${p.credits} 积分</div>
                <button class="btn btn-primary btn-sm" type="button" data-topup="${p.id}">充值</button>
              </div>`
            ).join("")}
          </div>

          <h3 class="admin-h3">积分流水</h3>
          <table class="data-table ledger-table">
            <thead><tr><th>时间</th><th>类型</th><th>积分</th><th>说明</th></tr></thead>
            <tbody>
              ${
                ledgerPage.slice.length
                  ? ledgerPage.slice
                      .map(
                        (e) => `<tr>
                          <td>${V3UI.formatDateTime(e.at)}</td>
                          <td>${V3UI.ledgerTypeLabel(e.type)}</td>
                          <td>${e.amount == null ? "—" : e.amount}</td>
                          <td>${V3UI.ticketEscape(V3UI.ledgerNoteLabel(e.note))}</td>
                        </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="4" class="muted">暂无流水</td></tr>`
              }
            </tbody>
          </table>
          ${V3UI.renderPager(ledgerPage.page, ledgerPage.pages, ledgerPage.total, 'data-pager="ledger"')}
        </div>
      </div>`;

    root.querySelector("#go-studio").onclick = () => (location.hash = "#/studio");
    root.querySelectorAll("[data-topup]").forEach((btn) => {
      btn.onclick = () => {
        const pack = TOPUP_PACKS.find((p) => p.id === btn.getAttribute("data-topup"));
        if (!pack) return;
        const r = V3Store.topUpCredits
          ? V3Store.topUpCredits(pack)
          : V3Store.sandboxTopUp && V3Store.sandboxTopUp("elastic_50");
        if (V3Store.topUpCredits) {
          V3App.toast(r.ok ? `已到账 ${pack.credits} 积分` : V3UI.userError(r), r.ok ? "ok" : "error");
        } else if (r && r.ok) V3App.toast("积分已入账", "ok");
      };
    });
    V3UI.bindPager(root, pages, "ledger", () => render(root));
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.billing = { render, TOPUP_PACKS };
})(window);
