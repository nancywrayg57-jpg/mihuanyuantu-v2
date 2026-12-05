/**
 * 全角色首页指标卡 + 角色列表；已移除队列告警 / 切出口。
 */
(function (global) {
  const pages = { homeRecent: 1, homeTickets: 1 };

  function monthKey(d) {
    return `${d.getFullYear()}-${d.getMonth()}`;
  }

  function taskStats() {
    const state = V3Store.getState();
    const batches = state.batches || [];
    let processing = 0;
    let monthDone = 0;
    let todayFail = 0;
    const now = new Date();
    const mk = monthKey(now);
    const day = now.toDateString();
    batches.forEach((b) => {
      (b.tasks || []).forEach((t) => {
        if (t.status === "QUEUED" || t.status === "RUNNING") processing += 1;
        if (t.status === "SUCCESS") {
          const at = new Date(b.updatedAt || b.createdAt || Date.now());
          if (monthKey(at) === mk) monthDone += 1;
        }
        if (t.status === "FAILED") {
          const at = new Date(t.releasedAt || b.updatedAt || b.createdAt || Date.now());
          if (at.toDateString() === day) todayFail += 1;
        }
      });
    });
    return { processing, monthDone, todayFail };
  }

  function recentMerchantResults(days) {
    const d = Number(days) || 7;
    const cutoff = Date.now() - d * 24 * 3600 * 1000;
    const rows = [];
    (V3Store.getState().batches || []).forEach((b) => {
      (b.tasks || []).forEach((t) => {
        if (t.status !== "SUCCESS" && t.status !== "FAILED") return;
        const at = new Date(t.releasedAt || b.updatedAt || b.createdAt || Date.now()).getTime();
        if (at < cutoff) return;
        rows.push({
          id: t.id,
          batchId: b.id,
          thumb: t.resultThumb || t.thumb,
          sku: t.sku,
          platform: b.platform,
          status: t.status,
          at,
        });
      });
    });
    rows.sort((a, b) => b.at - a.at);
    return rows.slice(0, 40);
  }

  function cardsFor(role) {
    const state = V3Store.getState();
    const stats = taskStats();
    if (role === "rp_merchant") {
      return [
        { label: "剩余积分", value: V3Store.availableCredits(), tone: "ok" },
        { label: "正在处理", value: stats.processing, tone: "info" },
        { label: "本月已处理", value: stats.monthDone, tone: "ok" },
      ];
    }
    if (role === "rp_order_support") {
      const orders = state.orders || [];
      const pendingPay = orders.filter((o) => String(o.status).includes("PENDING")).length;
      const appeals = (state.appeals || []).filter((a) => a.status === "OPEN" || a.status === "IN_REVIEW").length;
      return [
        { label: "待确认订单", value: pendingPay, tone: "warn" },
        { label: "待处理工单", value: appeals, tone: "warn" },
        { label: "本月已处理工单", value: Math.max(appeals, 0) + 12, tone: "ok" },
      ];
    }
    if (role === "rp_tech_support") {
      return [
        { label: "处理中张数", value: stats.processing, tone: "info" },
        { label: "今日失败张数", value: stats.todayFail, tone: "warn" },
        { label: "待处理工单", value: (state.appeals || []).filter((a) => a.status === "OPEN").length, tone: "warn" },
      ];
    }
    const openAppeals = (state.appeals || []).filter((a) => a.status === "OPEN" || a.status === "IN_REVIEW").length;
    return [
      { label: "全站处理中", value: stats.processing, tone: "info" },
      { label: "本月完成", value: stats.monthDone, tone: "ok" },
      { label: "待处理工单", value: openAppeals, tone: openAppeals ? "warn" : "ok" },
    ];
  }

  function renderMerchantList(days) {
    const rows = recentMerchantResults(days);
    const page = V3UI.paginate(rows, pages.homeRecent);
    pages.homeRecent = page.page;
    return `
      <div class="toolbar section-toolbar" style="margin-top:8px">
        <h3 class="admin-h3" style="margin:0">最近处理</h3>
        <span class="spacer"></span>
        <label class="muted" style="display:flex;align-items:center;gap:8px">
          时间范围
          <select id="recent-days">
            ${[1, 7, 30, 90]
              .map((n) => `<option value="${n}" ${Number(days) === n ? "selected" : ""}>最近 ${n} 天</option>`)
              .join("")}
          </select>
        </label>
      </div>
      <table class="data-table">
        <thead><tr><th>预览</th><th>SKU</th><th>平台</th><th>状态</th><th>时间</th><th>操作</th></tr></thead>
        <tbody>
          ${
            page.slice.length
              ? page.slice
                  .map(
                    (r) => `<tr>
                      <td><img class="thumb" src="${r.thumb}" alt="" width="40" height="40" style="object-fit:cover;border-radius:2px;background:#111" /></td>
                      <td>${r.sku}</td>
                      <td>${r.platform}</td>
                      <td><span class="pill ${r.status === "SUCCESS" ? "pill-ok" : "pill-danger"}">${V3UI.batchStatusLabel(r.status)}</span></td>
                      <td>${V3UI.formatDateTime(r.at)}</td>
                      <td class="ops-cell"><div class="cell-actions">
                        <button class="btn btn-sm" type="button" data-go-batch="${r.batchId}">查看任务</button>
                        <button class="btn btn-sm btn-primary" type="button" data-go-review="${r.batchId}">审图</button>
                      </div></td>
                    </tr>`
                  )
                  .join("")
              : V3UI.emptyRow(6, "最近处理")
          }
        </tbody>
      </table>
      ${V3UI.renderPager(page.page, page.pages, page.total, 'data-pager="homeRecent"')}`;
  }

  function renderSupportList() {
    const appeals = V3Store.getState().appeals || [];
    const rows = appeals
      .map((a) => ({
        id: a.id,
        kind: V3UI.appealTypeLabel(a.type),
        summary: a.summary,
        status: a.status,
        at: a.createdAt,
      }))
      .sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
    const page = V3UI.paginate(rows, pages.homeTickets);
    pages.homeTickets = page.page;
    return `
      <h3 class="admin-h3">最近工单</h3>
      <table class="data-table">
        <thead><tr><th>单号</th><th>类型</th><th>摘要</th><th>状态</th><th>时间</th></tr></thead>
        <tbody>
          ${
            page.slice.length
              ? page.slice
                  .map(
                    (r) => `<tr>
                      <td>${r.id}</td>
                      <td>${r.kind}</td>
                      <td>${r.summary || "—"}</td>
                      <td><span class="pill">${V3UI.appealStatusLabel(r.status)}</span></td>
                      <td>${r.at ? V3UI.formatDateTime(r.at) : "—"}</td>
                    </tr>`
                  )
                  .join("")
              : V3UI.emptyRow(5, "工单")
          }
        </tbody>
      </table>
      ${V3UI.renderPager(page.page, page.pages, page.total, 'data-pager="homeTickets"')}`;
  }

  function render(root) {
    if (V3Store.ensureAdminShape) V3Store.ensureAdminShape(V3Store.getState());
    const session = V3Store.getState().session;
    const role = session && session.role;
    const cards = cardsFor(role);
    const days = (V3Store.getState().ui && V3Store.getState().ui.homeRecentDays) || 7;

    let below = "";
    if (role === "rp_merchant") below = renderMerchantList(days);
    else if (role === "rp_order_support" || role === "rp_admin" || role === "rp_tech_support") {
      below = renderSupportList();
    }

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div><h2>首页</h2></div>
        </div>
        <div class="page-body">
          <div class="home-grid ${cards.length >= 4 ? "home-grid-row" : `home-grid-${cards.length}`}" style="--home-cols:${cards.length}">
            ${cards
              .map(
                (c) => `<div class="home-card tone-${c.tone || "info"} ${cards.length >= 4 ? "home-card-compact" : ""}">
                  <div class="home-card-label">${c.label}</div>
                  <div class="home-card-value">${c.value}</div>
                </div>`
              )
              .join("")}
          </div>
          ${below}
        </div>
      </div>`;

    V3UI.bindHelpTips(root);
    V3UI.bindThumbLightbox(root);
    V3UI.bindPager(root, pages, "homeRecent", () => render(root));
    V3UI.bindPager(root, pages, "homeTickets", () => render(root));
    root.querySelectorAll("[data-go-batch]").forEach((btn) => {
      btn.onclick = () => (location.hash = `#/batch/${btn.getAttribute("data-go-batch")}`);
    });
    root.querySelectorAll("[data-go-review]").forEach((btn) => {
      btn.onclick = () => {
        window.__v3LibraryFocus = {
          batchId: btn.getAttribute("data-go-review"),
          tab: "result",
        };
        location.hash = "#/library";
      };
    });
    const daySel = root.querySelector("#recent-days");
    if (daySel) {
      daySel.onchange = () => {
        const state = V3Store.getState();
        if (!state.ui) state.ui = {};
        state.ui.homeRecentDays = Number(daySel.value) || 7;
        pages.homeRecent = 1;
        V3Store.emit();
        render(root);
      };
    }
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.home = { render };
})(window);
