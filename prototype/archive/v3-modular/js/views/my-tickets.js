/**
 * 商家「我的工单」：列表 / 新建 / 只读详情（写入复用 state.appeals）
 */
(function (global) {
  const pages = { rows: 1 };
  let createOpen = false;
  let detailId = null;
  /** @type {{ name: string, url: string }[]} */
  let shotDraft = [];
  let createDraft = {};
  let createRevision = 0;
  let pendingShots = 0;
  let pendingBytes = 0;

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
    createRevision += 1;
    createDraft = {};
    pendingShots = 0;
    pendingBytes = 0;
    createOpen = true;
    detailId = null;
  }

  function closeCreate() {
    createOpen = false;
    createRevision += 1;
    createDraft = {};
    revokeShots();
  }

  function renderDetailHtml(ticket) {
    return V3UI.renderTicketDetailHtml(ticket);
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
              ${TYPE_OPTS.map(([v, lab]) => `<option value="${v}" ${createDraft.type === v ? "selected" : ""}>${lab}</option>`).join("")}
            </select>
          </div>
          <div class="form-row">
            <label>提交账号</label>
            <input id="tk-account" type="text" value="${email.replace(/"/g, "&quot;")}" readonly />
          </div>
          <div class="form-row">
            <label>错误摘要 <span class="req">*</span></label>
            <input id="tk-summary" type="text" maxlength="200" placeholder="一句话描述异常现象" value="${V3UI.ticketEscape(createDraft.summary || "")}" />
          </div>
          <div class="form-row">
            <label>详细描述</label>
            <textarea id="tk-desc" maxlength="5000" rows="4" placeholder="可选：补充复现步骤、影响范围等">${V3UI.ticketEscape(createDraft.description || "")}</textarea>
          </div>
          <div class="form-row">
            <label>截图 <span class="muted">（最多6张 · 单张≤1MB、总计≤2MB · JPG/PNG/BMP）</span></label>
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
            <button type="button" class="btn btn-primary" id="tk-submit" ${pendingShots ? "disabled" : ""}>提交工单</button>
          </div>
        </div>
      </div>`;
  }

  function bindCreate(root, session, rerender) {
    root.querySelector("#tk-type").onchange = (e) => { createDraft.type = e.target.value; };
    root.querySelector("#tk-summary").oninput = (e) => { createDraft.summary = e.target.value; };
    root.querySelector("#tk-desc").oninput = (e) => { createDraft.description = e.target.value; };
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
    const addFiles = async (fileList) => {
      const revision = createRevision;
      const files = Array.from(fileList || []).filter((f) =>
        /\.(jpe?g|png|bmp)$/i.test(f.name) || /image\/(jpeg|png|bmp)/.test(f.type)
      );
      for (const f of files) {
        if (shotDraft.length + pendingShots >= 6) break;
        if (!createOpen || revision !== createRevision) break;
        if (f.size > 1024 * 1024 || shotDraft.reduce((n, s) => n + s.size, 0) + pendingBytes + f.size > 2 * 1024 * 1024) {
          V3App.toast("截图单张最多1MB，总计最多2MB", "error"); continue;
        }
        pendingShots += 1;
        pendingBytes += f.size;
        const submit = root.querySelector("#tk-submit");
        if (submit) submit.disabled = true;
        try {
          const url = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error("截图读取失败")); reader.readAsDataURL(f); });
          if (createOpen && revision === createRevision) shotDraft.push({ name: f.name, url, size: f.size });
        } catch { if (revision === createRevision) V3App.toast("截图读取失败，请重试", "error"); }
        finally { if (revision === createRevision) { pendingShots -= 1; pendingBytes -= f.size; } }
      }
      if (createOpen && revision === createRevision) rerender();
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
        if (pendingShots) return;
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
                          <td>${V3UI.ticketEscape(a.summary || "—")}</td>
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
              <div class="modal modal-with-close" style="width:calc(100vw - 32px);max-width:780px;max-height:88vh;overflow:auto" data-stop-detail>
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
