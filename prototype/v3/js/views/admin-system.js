(function (global) {
  const pages = { accounts: 1, dict: 1, logs: 1 };
  let tab = "profile";
  let dictCat = "all";
  const DICT_CATS = ["计费", "批处理", "引擎", "拍摄参数", "其它"];

  function allowedTabs(role) {
    const tabs = [{ id: "profile", label: "个人设置" }];
    if (role === "rp_admin") {
      tabs.unshift({ id: "accounts", label: "账号管理" });
      tabs.splice(1, 0, { id: "dict", label: "字典管理" });
    }
    if (role === "rp_admin" || role === "rp_tech_support" || role === "rp_order_support") {
      tabs.push({ id: "logs", label: "系统日志" });
    }
    return tabs;
  }

  function tenantStatusZh(s) {
    if (s === "ACTIVE") return "正常";
    if (s === "FROZEN" || s === "SUSPENDED") return "冻结";
    return s || "—";
  }

  function memberStatusZh(s) {
    if (s === "ACTIVE") return "正常";
    if (s === "DISABLED") return "已禁用";
    if (s === "QUOTA_HIT") return "已达日限";
    return s || "—";
  }

  function isFrozen(t) {
    return typeof V3Store.isTenantFrozenStatus === "function"
      ? V3Store.isTenantFrozenStatus(t.status)
      : t.status === "FROZEN" || t.status === "SUSPENDED";
  }

  function openTenantMembers(tenant) {
    const rows = (tenant.members || [])
      .map(
        (m) => `<tr>
          <td>${m.name || "—"}</td>
          <td>${m.email || "—"}</td>
          <td>${m.role || "—"}</td>
          <td>${(m.engines || []).join(" / ") || "—"}</td>
          <td><span class="pill ${m.status === "ACTIVE" ? "pill-ok" : m.status === "QUOTA_HIT" ? "pill-warn" : "pill-muted"}">${memberStatusZh(m.status)}</span></td>
        </tr>`
      )
      .join("");
    V3UI.openDialog({
      title: `子账号 · ${tenant.name}`,
      bodyHtml: `<p class="muted" style="margin:0 0 10px">只读查看。改白名单、日限额与创建/删除子账号请由商家在「子账号管理」操作。</p>
        <table class="data-table">
        <thead><tr><th>显示名</th><th>邮箱</th><th>角色</th><th>引擎白名单</th><th>状态</th></tr></thead>
        <tbody>${rows || V3UI.emptyRow(5, "子账号")}</tbody>
      </table>`,
    });
  }

  function render(root) {
    V3Store.ensureAdminShape(V3Store.getState());
    const state = V3Store.getState();
    const session = state.session || {};
    const role = session.role;
    const tabs = allowedTabs(role);
    if (!tabs.find((t) => t.id === tab)) tab = tabs[0].id;

    const tenants = state.tenants || [];
    const dict = state.systemDict || [];
    const logs = state.systemLogs || [];
    const accPage = V3UI.paginate(tenants, pages.accounts);
    const dictPage = V3UI.paginate(dict, pages.dict);
    const logPage = V3UI.paginate(logs, pages.logs);
    pages.accounts = accPage.page;
    pages.dict = dictPage.page;
    pages.logs = logPage.page;

    let body = "";
    if (tab === "accounts") {
      body = `
        ${V3UI.sectionTitle("账号管理", "按租户查看成员；可冻结/解冻租户。冻结后该租户不可新建任务。子账号写操作仍归商家「子账号管理」。")}
        <table class="data-table">
          <thead><tr><th>租户</th><th>主账号</th><th>子账号数</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>
            ${
              accPage.slice.length
                ? accPage.slice
                    .map((t) => {
                      const members = t.members || [];
                      const subCount = Math.max(0, members.length - (members.some((m) => m.role === "所有者") ? 1 : 0));
                      const frozen = isFrozen(t);
                      const freezeBtn = frozen
                        ? `<button class="btn btn-sm btn-primary" type="button" data-unfreeze-tenant="${t.id}">解冻</button>`
                        : `<button class="btn btn-sm btn-danger" type="button" data-freeze-tenant="${t.id}">冻结</button>`;
                      return `<tr>
                        <td>${t.name}</td>
                        <td>${t.ownerName || "—"}<div class="muted">${t.ownerEmail || ""}</div></td>
                        <td>${subCount}</td>
                        <td><span class="pill ${frozen ? "pill-danger" : "pill-ok"}">${tenantStatusZh(t.status)}</span></td>
                        <td class="ops-cell"><div class="cell-actions">
                          <button class="btn btn-sm" type="button" data-view-tenant="${t.id}">查看</button>
                          ${freezeBtn}
                        </div></td>
                      </tr>`;
                    })
                    .join("")
                : V3UI.emptyRow(5, "租户")
            }
          </tbody>
        </table>
        ${V3UI.renderPager(accPage.page, accPage.pages, accPage.total, 'data-pager="accounts"')}`;
    } else if (tab === "dict") {
      const dictFiltered =
        dictCat === "all" ? dict : dict.filter((d) => (d.category || "其它") === dictCat);
      const dictFilteredPage = V3UI.paginate(dictFiltered, pages.dict);
      pages.dict = dictFilteredPage.page;
      body = `
        ${V3UI.sectionTitle("字典管理", "按类型维护系统配置键值；变更后对新任务生效并记入系统日志。")}
        <div class="filter-tabs page-tabs" style="margin-bottom:12px">
          <button type="button" class="filter-tab ${dictCat === "all" ? "active" : ""}" data-dict-cat="all">全部</button>
          ${DICT_CATS.map(
            (c) =>
              `<button type="button" class="filter-tab ${dictCat === c ? "active" : ""}" data-dict-cat="${c}">${c}</button>`
          ).join("")}
        </div>
        <table class="data-table">
          <thead><tr><th>类型</th><th>键</th><th>值</th><th>说明</th><th>操作</th></tr></thead>
          <tbody>
            ${
              dictFilteredPage.slice.length
                ? dictFilteredPage.slice
                    .map(
                      (d) => `<tr>
                        <td><span class="pill pill-muted">${d.category || "其它"}</span></td>
                        <td><code>${V3UI.escapeHtml(d.key)}</code></td>
                        <td>${d.category === "拍摄参数"
                          ? `<textarea rows="3" class="dict-candidate-input" data-dict-val="${V3UI.escapeHtml(d.key)}" aria-label="${V3UI.escapeHtml(d.note)}">${V3UI.escapeHtml(d.value)}</textarea>`
                          : `<input class="inline-num" style="width:100px" data-dict-val="${V3UI.escapeHtml(d.key)}" value="${V3UI.escapeHtml(d.value)}" />`}</td>
                        <td>${V3UI.escapeHtml(d.note || "—")}${d.category === "拍摄参数" ? "<br><small>用逗号或换行分隔</small>" : ""}</td>
                        <td class="ops-cell"><div class="cell-actions">
                          <button class="btn btn-sm btn-primary" type="button" data-save-dict="${d.key}">保存</button>
                        </div></td>
                      </tr>`
                    )
                    .join("")
                : V3UI.emptyRow(5, "字典")
            }
          </tbody>
        </table>
        ${V3UI.renderPager(dictFilteredPage.page, dictFilteredPage.pages, dictFilteredPage.total, 'data-pager="dict"')}`;
    } else if (tab === "logs") {
      body = `
        ${V3UI.sectionTitle("系统日志", "登录、配置变更与运行事件记录。")}
        <table class="data-table">
          <thead><tr><th>时间</th><th>级别</th><th>操作者</th><th>说明</th></tr></thead>
          <tbody>
            ${
              logPage.slice.length
                ? logPage.slice
                    .map(
                      (l) => `<tr>
                        <td>${V3UI.formatDateTime(l.at)}</td>
                        <td><span class="pill ${l.level === "WARN" ? "pill-warn" : "pill-muted"}">${l.level}</span></td>
                        <td>${l.actor || "—"}</td>
                        <td>${V3UI.ticketEscape(l.message || "—")}</td>
                      </tr>`
                    )
                    .join("")
                : V3UI.emptyRow(4, "日志")
            }
          </tbody>
        </table>
        ${V3UI.renderPager(logPage.page, logPage.pages, logPage.total, 'data-pager="logs"')}`;
    } else {
      body = `
        ${V3UI.sectionTitle("个人设置", "修改本账号显示名与登录密码。")}
        <div class="form-grid" style="max-width:420px">
          <div class="field"><label>显示名</label><input id="prof-name" value="${session.displayName || ""}" /></div>
          <div class="field"><label>邮箱</label><input value="${session.email || ""}" disabled /></div>
          <div class="field"><label>新密码</label><input id="prof-pass" type="password" placeholder="留空则不修改" autocomplete="new-password" /></div>
          <div class="toolbar" style="margin-top:8px">
            <button class="btn btn-primary" type="button" id="prof-save">保存</button>
          </div>
        </div>`;
    }

    root.innerHTML = `
      <div class="page">
        <div class="page-header"><div><h2>系统管理</h2></div></div>
        <div class="page-body">
          <div class="filter-tabs page-tabs" style="margin-bottom:14px">
            ${tabs
              .map(
                (t) =>
                  `<button type="button" class="filter-tab ${tab === t.id ? "active" : ""}" data-tab="${t.id}">${t.label}</button>`
              )
              .join("")}
          </div>
          ${body}
        </div>
      </div>`;

    V3UI.bindHelpTips(root);
    root.querySelectorAll("[data-tab]").forEach((el) => {
      el.onclick = () => {
        tab = el.getAttribute("data-tab");
        render(root);
      };
    });
    root.querySelectorAll("[data-view-tenant]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-view-tenant");
        const tenant = (V3Store.getState().tenants || []).find((t) => t.id === id);
        if (tenant) openTenantMembers(tenant);
      };
    });
    root.querySelectorAll("[data-freeze-tenant]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-freeze-tenant");
        const tenant = (V3Store.getState().tenants || []).find((t) => t.id === id);
        if (!tenant) return;
        V3UI.confirmAction({
          title: "冻结租户",
          message: `冻结后，租户「${tenant.name}」下所有账号将无法新建任务，直至解冻。确认冻结？`,
          confirmText: "冻结",
          danger: true,
          onConfirm: () => {
            const r = V3Store.freezeTenant(id);
            V3App.toast(r.ok ? r.message || "已冻结" : V3UI.userError(r), r.ok ? "ok" : "error");
            if (r.ok) render(root);
          },
        });
      };
    });
    root.querySelectorAll("[data-unfreeze-tenant]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-unfreeze-tenant");
        const tenant = (V3Store.getState().tenants || []).find((t) => t.id === id);
        if (!tenant) return;
        V3UI.confirmAction({
          title: "解冻租户",
          message: `解冻后，租户「${tenant.name}」将恢复正常，可再次新建任务。确认解冻？`,
          confirmText: "解冻",
          onConfirm: () => {
            const r = V3Store.unfreezeTenant(id);
            V3App.toast(r.ok ? r.message || "已解冻" : V3UI.userError(r), r.ok ? "ok" : "error");
            if (r.ok) render(root);
          },
        });
      };
    });
    root.querySelectorAll("[data-dict-cat]").forEach((el) => {
      el.onclick = () => {
        dictCat = el.getAttribute("data-dict-cat") || "all";
        pages.dict = 1;
        render(root);
      };
    });
    root.querySelectorAll("[data-save-dict]").forEach((btn) => {
      btn.onclick = () => {
        const key = btn.getAttribute("data-save-dict");
        const input = root.querySelector(`[data-dict-val="${key}"]`);
        if (!input) return;
        const result = V3Store.updateSystemDictionary(key, input.value);
        V3App.toast(result.ok ? "字典已保存" : V3UI.userError(result) || result.message, result.ok ? "ok" : "error");
        if (result.ok) render(root);
      };
    });
    const saveProf = root.querySelector("#prof-save");
    if (saveProf) {
      saveProf.onclick = () => {
        const name = (root.querySelector("#prof-name") || {}).value || "";
        const pass = (root.querySelector("#prof-pass") || {}).value || "";
        if (name.trim()) session.displayName = name.trim();
        V3Store.emit();
        V3App.toast(pass ? "个人资料已保存（密码已更新）" : "个人资料已保存", "ok");
        render(root);
      };
    }
    V3UI.bindPager(root, pages, "accounts", () => render(root));
    V3UI.bindPager(root, pages, "dict", () => render(root));
    V3UI.bindPager(root, pages, "logs", () => render(root));
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.adminSystem = { render };
})(window);
