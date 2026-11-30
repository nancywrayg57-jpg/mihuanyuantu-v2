(function (global) {
  const pages = { members: 1 };

  function statusLabel(s) {
    if (s === "QUOTA_HIT") return "已达日限";
    if (s === "ACTIVE") return "正常";
    if (s === "DISABLED") return "已禁用";
    return s || "—";
  }

  function render(root) {
    V3Store.ensureAdminShape(V3Store.getState());
    const session = V3Store.getState().session;
    const members = V3Store.getState().teamMembers || [];
    const canWrite = !!(session && session.role === "rp_merchant" && session.isOwner !== false);
    const memPage = V3UI.paginate(members, pages.members);
    pages.members = memPage.page;

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div>
            <h2>子账号管理</h2>
          </div>
          ${
            canWrite
              ? `<div class="toolbar" style="margin:0">
                  <button class="btn btn-primary" type="button" id="team-create">创建子账号</button>
                </div>`
              : ""
          }
        </div>
        <div class="page-body">
          <table class="data-table">
            <thead>
              <tr>
                <th>成员</th>
                <th>邮箱</th>
                <th>引擎白名单</th>
                <th>日限额</th>
                <th>今日已用</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              ${memPage.slice
                .map((m) => {
                  const engines = m.engines || [];
                  const disabled = m.status === "DISABLED";
                  return `<tr data-id="${m.id}">
                    <td>${m.name}</td>
                    <td>${m.email}</td>
                    <td>
                      <label><input type="checkbox" data-eng="standard" ${engines.includes("standard") ? "checked" : ""} ${canWrite && !disabled ? "" : "disabled"}/> Standard</label>
                      <label><input type="checkbox" data-eng="pro" ${engines.includes("pro") ? "checked" : ""} ${canWrite && !disabled ? "" : "disabled"}/> Pro</label>
                      <label><input type="checkbox" data-eng="max" ${engines.includes("max") ? "checked" : ""} ${canWrite && !disabled ? "" : "disabled"}/> MAX</label>
                    </td>
                    <td><input class="inline-num" type="number" min="0" value="${m.dailyLimit}" data-field="dailyLimit" ${canWrite && !disabled ? "" : "disabled"} /></td>
                    <td>${m.usedToday}</td>
                    <td><span class="pill ${disabled ? "pill-muted" : m.status === "QUOTA_HIT" ? "pill-warn" : "pill-ok"}">${statusLabel(m.status)}</span></td>
                    <td class="ops-cell"><div class="cell-actions">
                      ${
                        canWrite
                          ? `<button class="btn btn-sm btn-primary" type="button" data-save ${disabled ? "disabled" : ""}>保存</button>
                             <button class="btn btn-sm" type="button" data-toggle-disable="${disabled ? "0" : "1"}">${disabled ? "启用" : "禁用"}</button>`
                          : "—"
                      }
                    </div></td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
          ${V3UI.renderPager(memPage.page, memPage.pages, memPage.total, 'data-pager="members"')}
        </div>
      </div>`;

    V3UI.bindPager(root, pages, "members", () => render(root));
    if (!canWrite) return;

    const createBtn = root.querySelector("#team-create");
    if (createBtn) {
      createBtn.onclick = () => {
        V3UI.openFormDialog({
          title: "创建子账号",
          confirmText: "创建",
          fields: [
            { name: "email", label: "邮箱", type: "email", value: "ops-new@tenant.demo", placeholder: "登录邮箱" },
            { name: "name", label: "显示名称", type: "text", value: "", placeholder: "可选，默认取邮箱前缀" },
          ],
          onSubmit: (values) => {
            const email = (values.email || "").trim();
            if (!email) {
              V3App.toast("请填写邮箱", "error");
              return;
            }
            const name = (values.name || "").trim() || email.split("@")[0];
            const r = V3Store.createTeamMember({ name, email, engines: ["standard"], dailyLimit: 100 });
            V3App.toast(r.ok ? "已创建子账号" : V3UI.userError(r), r.ok ? "ok" : "error");
          },
        });
      };
    }

    root.querySelectorAll("tr[data-id]").forEach((tr) => {
      const save = tr.querySelector("[data-save]");
      if (save) {
        save.onclick = () => {
          const id = tr.getAttribute("data-id");
          const engines = [...tr.querySelectorAll("[data-eng]:checked")].map((el) =>
            el.getAttribute("data-eng")
          );
          const dailyLimit = Number(tr.querySelector("[data-field=dailyLimit]").value) || 0;
          const r = V3Store.updateTeamMember(id, { engines, dailyLimit });
          if (r.ok) V3App.toast("子账号规则已保存", "ok");
          else V3App.toast(V3UI.userError(r), "error");
        };
      }
      const tog = tr.querySelector("[data-toggle-disable]");
      if (tog) {
        tog.onclick = () => {
          const id = tr.getAttribute("data-id");
          const disable = tog.getAttribute("data-toggle-disable") === "1";
          if (disable) {
            V3UI.confirmAction({
              title: "禁用子账号",
              message: "禁用后，该账号将无法登录或提交任务。",
              confirmText: "禁用",
              danger: true,
              onConfirm: () => {
                const r = V3Store.setTeamMemberDisabled(id, true);
                V3App.toast(r.ok ? "已禁用" : V3UI.userError(r), r.ok ? "ok" : "error");
              },
            });
          } else {
            const r = V3Store.setTeamMemberDisabled(id, false);
            V3App.toast(r.ok ? "已启用" : V3UI.userError(r), r.ok ? "ok" : "error");
          }
        };
      }
    });
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.team = { render };
})(window);
