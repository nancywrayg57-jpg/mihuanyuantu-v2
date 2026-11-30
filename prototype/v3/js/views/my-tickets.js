/**
 * 商家「我的工单」：列表 / 新建 / 只读详情（写入复用 state.appeals）
 */
(function (global) {
  const pages = { rows: 1 };
  let createOpen = false;
  let detailId = null;
  /** @type {{ name: string, url: string }[]} */
  let shotDraft = [];

  const TYPE_OPTS = [
    ["LOCK_IMAGE", "锁图申诉"],
    ["UNFREEZE", "解封申请"],
    ["CREDIT_ISSUE", "积分问题"],
    ["ACCOUNT_ISSUE", "账号问题"],
    ["OTHER", "其它"],
  ];

  function revokeShots() {
    shotDraft.forEach((s) => {
      if (s.url && String(s.url).startsWith("blob:")) URL.revokeObjectURL(s.url);
    });
    shotDraft = [];
  }

  function openCreate() {
    revokeShots();
    createOpen = true;
    detailId = null;
  }

  function closeCreate() {
    createOpen = false;
    revokeShots();
  }

  function renderDetailHtml(ticket) {
    if (!ticket) return `<p class="muted">工单不存在</p>`;
    const shots = ticket.screenshots || [];
    return `
      <table class="detail-kv">
        <tr><th>工单号</th><td>${ticket.id}</td></tr>
        <tr><th>类型</th><td>${V3UI.appealTypeLabel(ticket.type)}</td></tr>
        <tr><th>状态</th><td>${V3UI.appealStatusLabel(ticket.status)}</td></tr>
        <tr><th>错误摘要</th><td>${ticket.summary || "—"}</td></tr>
        <tr><th>详细描述</th><td>${ticket.description ? String(ticket.description).replace(/</g, "&lt;") : "—"}</td></tr>
        <tr><th>提交账号</th><td>${ticket.submitterEmail || ticket.submitterName || "—"}</td></tr>
        <tr><th>租户</th><td>${ticket.tenant || "—"}</td></tr>
        <tr><th>创建时间</th><td>${ticket.createdAt ? V3UI.formatDateTime(ticket.createdAt) : "—"}</td></tr>
        <tr><th>截图</th><td>
          ${
            shots.length
              ? `<div class="ticket-shot-grid">${shots
                  .map(
                    (s) =>
                      `<a href="${s.url}" target="_blank" rel="noopener"><img src="${s.url}" alt="${(s.name || "").replace(
                        /"/g,
                        ""
                      )}" /></a>`
                  )
                  .join("")}</div>`
              : "—"
          }
        </td></tr>
      </table>`;
  }

  function renderCreateDialog(session) {
    const email = (session && session.email) || "";
    return `
      <div class="modal-backdrop" data-close-create>
        <div class="modal modal-with-close ticket-create-modal" style="max-width:560px" data-stop>
          <button type="button" class="modal-close-x" data-close-create aria-label="关闭">×</button>
          <h3>新建工单</h3>
          <div class="form-row">
            <label>工单类型 <span class="req">*</span></label>
            <select id="tk-type">
              <option value="">请选择</option>
              ${TYPE_OPTS.map(([v, lab]) => `<option value="${v}">${lab}</option>`).join("")}
            </select>
          </div>
          <div class="form-row">
            <label>提交账号</label>
            <input id="tk-account" type="text" value="${email.replace(/"/g, "&quot;")}" readonly />
          </div>
          <div class="form-row">
            <label>错误摘要 <span class="req">*</span></label>
            <input id="tk-summary" type="text" maxlength="120" placeholder="一句话描述异常现象" />
          </div>
          <div class="form-row">
            <label>详细描述</label>
            <textarea id="tk-desc" rows="4" placeholder="可选：补充复现步骤、影响范围等"></textarea>
          </div>
          <div class="form-row">
            <label>截图 <span class="muted">（最多 6 张 · JPG/PNG/BMP）</span></label>
            <div class="ticket-shot-drop" id="tk-shot-drop" tabindex="0">
              <p class="muted" style="margin:0 0 8px">点击或拖拽上传 · 已选 <span id="tk-shot-n">${shotDraft.length}</span>/6 张</p>
              <input id="tk-shot-input" type="file" accept=".jpg,.jpeg,.png,.bmp,image/jpeg,image/png,image/bmp" multiple hidden />
              <button type="button" class="btn btn-sm" id="tk-shot-pick">选择文件</button>
              <div class="ticket-shot-grid" id="tk-shot-preview" style="margin-top:10px">
                ${shotDraft
                  .map(
                    (s, i) =>
                      `<div class="ticket-shot-item"><img src="${s.url}" alt="" /><button type="button" class="btn btn-sm" data-rm-shot="${i}">移除</button></div>`
                  )
                  .join("")}
              </div>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn" data-close-create>取消</button>
            <button type="button" class="btn btn-primary" id="tk-submit">提交工单</button>
          </div>
        </div>
      </div>`;
  }

  function bindCreate(root, session, rerender) {
    const stop = root.querySelector("[data-stop]");
    if (stop) stop.addEventListener("click", (e) => e.stopPropagation());
    root.querySelectorAll("[data-close-create]").forEach((el) => {
      el.onclick = (e) => {
        if (e.target.hasAttribute("data-close-create")) {
          closeCreate();
          rerender();
        }
      };
    });
    const pick = root.querySelector("#tk-shot-pick");
    const input = root.querySelector("#tk-shot-input");
    const drop = root.querySelector("#tk-shot-drop");
    const addFiles = (fileList) => {
      const files = Array.from(fileList || []).filter((f) =>
        /\.(jpe?g|png|bmp)$/i.test(f.name) || /image\/(jpeg|png|bmp)/.test(f.type)
      );
      files.forEach((f) => {
        if (shotDraft.length >= 6) return;
        shotDraft.push({ name: f.name, url: URL.createObjectURL(f) });
      });
      if (files.length) rerender();
    };
    if (pick && input) {
      pick.onclick = () => input.click();
      input.onchange = () => {
        addFiles(input.files);
        input.value = "";
      };
    }
    if (drop) {
      ["dragenter", "dragover"].forEach((ev) =>
        drop.addEventListener(ev, (e) => {
          e.preventDefault();
          drop.classList.add("dragover");
        })
      );
      ["dragleave", "drop"].forEach((ev) =>
        drop.addEventListener(ev, (e) => {
          e.preventDefault();
          drop.classList.remove("dragover");
        })
      );
      drop.addEventListener("drop", (e) => addFiles(e.dataTransfer.files));
    }
    root.querySelectorAll("[data-rm-shot]").forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.getAttribute("data-rm-shot"));
        const [rm] = shotDraft.splice(i, 1);
        if (rm && rm.url && String(rm.url).startsWith("blob:")) URL.revokeObjectURL(rm.url);
        rerender();
      };
    });
    const submit = root.querySelector("#tk-submit");
    if (submit) {
      submit.onclick = () => {
        const type = (root.querySelector("#tk-type") || {}).value || "";
        const summary = ((root.querySelector("#tk-summary") || {}).value || "").trim();
        const description = ((root.querySelector("#tk-desc") || {}).value || "").trim();
        const r = V3Store.createMerchantTicket({
          type,
          summary,
          description,
          screenshots: shotDraft.map((s) => ({ name: s.name, url: s.url })),
        });
        if (!r.ok) {
          V3App.toast(V3UI.userError(r) || r.message || "提交失败", "error");
          return;
        }
        // 提交后截图 URL 已写入 store，勿 revoke
        shotDraft = [];
        createOpen = false;
        V3App.toast("工单已提交", "ok");
        pages.rows = 1;
        rerender();
      };
    }
  }

  function render(root) {
    V3Store.ensureAdminShape(V3Store.getState());
    const state = V3Store.getState();
    const session = state.session || {};
    const list = (V3Store.listMyTickets && V3Store.listMyTickets()) || [];
    const page = V3UI.paginate(list, pages.rows);
    pages.rows = page.page;
    const detail = detailId ? V3Store.getTicket(detailId) : null;

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div><h2>我的工单</h2></div>
          <div class="toolbar" style="margin:0">
            <button class="btn btn-primary" type="button" id="tk-new">新建工单</button>
          </div>
        </div>
        <div class="page-body">
          ${V3UI.sectionTitle("工单列表", "查看本账号提交的工单进度；新建后运营侧工单管理可同步看到。")}
          <table class="data-table">
            <thead>
              <tr><th>工单号</th><th>类型</th><th>摘要</th><th>状态</th><th>创建时间</th><th>操作</th></tr>
            </thead>
            <tbody>
              ${
                page.slice.length
                  ? page.slice
                      .map(
                        (a) => `<tr>
                          <td>${a.id}</td>
                          <td>${V3UI.appealTypeLabel(a.type)}</td>
                          <td>${a.summary || "—"}</td>
                          <td><span class="pill">${V3UI.appealStatusLabel(a.status)}</span></td>
                          <td>${a.createdAt ? V3UI.formatDateTime(a.createdAt) : "—"}</td>
                          <td class="ops-cell"><div class="cell-actions">
                            <button class="btn btn-sm" type="button" data-tk-detail="${a.id}">查看详情</button>
                          </div></td>
                        </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="6" class="muted">暂无工单。可点击右上角「新建工单」提交。</td></tr>`
              }
            </tbody>
          </table>
          ${V3UI.renderPager(page.page, page.pages, page.total, 'data-pager="rows"')}
        </div>
      </div>
      ${createOpen ? renderCreateDialog(session) : ""}
      ${
        detail
          ? `<div class="modal-backdrop" data-close-detail>
              <div class="modal modal-with-close" style="max-width:560px" data-stop-detail>
                <button type="button" class="modal-close-x" data-close-detail aria-label="关闭">×</button>
                <h3>工单详情</h3>
                ${renderDetailHtml(detail)}
              </div>
            </div>`
          : ""
      }`;

    const rerender = () => render(root);
    V3UI.bindHelpTips(root);
    V3UI.bindPager(root, pages, "rows", rerender);
    root.querySelector("#tk-new").onclick = () => {
      openCreate();
      rerender();
    };
    root.querySelectorAll("[data-tk-detail]").forEach((btn) => {
      btn.onclick = () => {
        detailId = btn.getAttribute("data-tk-detail");
        createOpen = false;
        rerender();
      };
    });
    if (createOpen) bindCreate(root, session, rerender);
    if (detail) {
      const panel = root.querySelector("[data-stop-detail]");
      if (panel) panel.addEventListener("click", (e) => e.stopPropagation());
      root.querySelectorAll("[data-close-detail]").forEach((el) => {
        el.onclick = (e) => {
          if (e.target.hasAttribute("data-close-detail")) {
            detailId = null;
            rerender();
          }
        };
      });
    }
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.myTickets = { render };
})(window);
