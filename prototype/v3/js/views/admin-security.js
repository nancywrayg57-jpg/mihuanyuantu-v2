(function (global) {
  const pages = { pay: 1, compliance: 1, audits: 1 };
  let tab = "pay";

  function auditResult(a) {
    if (a.type === "RP001_BLOCK" || a.type === "RP002_BLOCK" || a.code === "COMPLIANCE_REDLINE_BLOCKED") {
      return "未通过";
    }
    if (a.result) return a.result;
    return "已记录";
  }

  function isCompliance(a) {
    return a.type === "RP002_BLOCK" || a.code === "COMPLIANCE_REDLINE_BLOCKED";
  }

  function auditTypeCell(a, mode) {
    if (mode === "compliance" || isCompliance(a)) return "内容或使用规则未通过";
    if (a.type === "RP001_BLOCK") return "支付未完成";
    return V3UI.auditTypeLabel(a.type);
  }

  function auditNote(a, mode) {
    if (mode === "compliance" || isCompliance(a)) {
      const raw = a.note ? String(a.note) : "";
      if (/策略|拦截|红线|规则拒绝|COMPLIANCE|RP002/i.test(raw) || !raw) {
        return "因内容或使用规则未满足要求，系统未予处理";
      }
      return V3UI.ledgerNoteLabel(raw)
        .replace(/策略拒绝/g, "未满足使用要求")
        .replace(/已拦截/g, "未予处理")
        .replace(/规则拒绝/g, "未满足规则")
        .replace(/已阻止/g, "未予处理");
    }
    if (a.note) return V3UI.ledgerNoteLabel(a.note);
    if (a.type === "RP001_BLOCK") return "支付通道未开通或支付未完成，积分未入账";
    return a.email || a.action || "—";
  }

  function renderTable(rows, pageKey, tipTitle, tipText, mode) {
    const pg = rows;
    return `
      ${V3UI.sectionTitle(tipTitle, tipText)}
      <table class="data-table">
        <thead><tr><th>时间</th><th>类型</th><th>结果</th><th>说明</th></tr></thead>
        <tbody>
          ${
            pg.slice.length
              ? pg.slice
                  .map(
                    (a) => `<tr>
                      <td>${V3UI.formatDateTime(a.at)}</td>
                      <td>${auditTypeCell(a, mode)}</td>
                      <td><span class="pill ${auditResult(a) === "未通过" || auditResult(a) === "已阻止" ? "pill-warn" : "pill-muted"}">${auditResult(a)}</span></td>
                      <td>${auditNote(a, mode)}</td>
                    </tr>`
                  )
                  .join("")
              : V3UI.emptyRow(4, "记录")
          }
        </tbody>
      </table>
      ${V3UI.renderPager(pg.page, pg.pages, pg.total, `data-pager="${pageKey}"`)}`;
  }

  function render(root) {
    V3Store.ensureAdminShape(V3Store.getState());
    if (V3Store.ensureFullDemo) V3Store.ensureFullDemo(V3Store.getState());
    const state = V3Store.getState();
    const session = state.session;
    const audits = state.audit || [];
    const payAudits = audits.filter((a) => a.type === "RP001_BLOCK");
    const complianceAudits = audits.filter(
      (a) => a.type === "RP002_BLOCK" || a.code === "COMPLIANCE_REDLINE_BLOCKED"
    );
    const payPage = V3UI.paginate(payAudits, pages.pay);
    const compPage = V3UI.paginate(complianceAudits, pages.compliance);
    const auditPage = V3UI.paginate(audits, pages.audits);
    pages.pay = payPage.page;
    pages.compliance = compPage.page;
    pages.audits = auditPage.page;

    let listHtml = "";
    if (tab === "pay") {
      listHtml = renderTable(
        payPage,
        "pay",
        "支付记录",
        "汇总因支付通道未开通或支付未完成而未能入账的请求，便于核对是否发生扣款以及是否需要人工跟进。",
        "pay"
      );
    } else if (tab === "compliance") {
      listHtml = renderTable(
        compPage,
        "compliance",
        "合规记录",
        "汇总因内容或使用规则未通过而被系统拒绝处理的请求，便于查看原因与发生时间。",
        "compliance"
      );
    } else {
      listHtml = renderTable(
        auditPage,
        "audits",
        "操作记录",
        "登录、二次验证、出口切换等安全相关操作的时间线。",
        "audits"
      );
    }

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div><h2>安全中心</h2></div>
        </div>
        <div class="page-body">
          <div class="stat-row security-account-row">
            <div class="stat-card">
              <div class="label">二次验证</div>
              <div class="value" style="font-size:14px">
                ${session?.totpBound ? "已绑定" : "未绑定"} · ${session?.totpVerified ? "本会话已验证" : "本会话未验证"}
              </div>
            </div>
            <div class="stat-card">
              <div class="label">当前角色</div>
              <div class="value" style="font-size:14px">${V3UI.roleLabel(session?.role)}</div>
            </div>
            <div class="stat-card">
              <div class="label">本页权限</div>
              <div class="value" style="font-size:14px">可查看记录</div>
            </div>
          </div>

          <div class="filter-tabs page-tabs" style="margin:14px 0">
            <button type="button" class="filter-tab ${tab === "pay" ? "active" : ""}" data-tab="pay">支付记录</button>
            <button type="button" class="filter-tab ${tab === "compliance" ? "active" : ""}" data-tab="compliance">合规记录</button>
            <button type="button" class="filter-tab ${tab === "audits" ? "active" : ""}" data-tab="audits">操作记录</button>
          </div>

          ${listHtml}
        </div>
      </div>`;

    V3UI.bindHelpTips(root);
    root.querySelectorAll("[data-tab]").forEach((el) => {
      el.onclick = () => {
        tab = el.getAttribute("data-tab");
        render(root);
      };
    });
    V3UI.bindPager(root, pages, "pay", () => render(root));
    V3UI.bindPager(root, pages, "compliance", () => render(root));
    V3UI.bindPager(root, pages, "audits", () => render(root));
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.adminSecurity = { render };
})(window);
