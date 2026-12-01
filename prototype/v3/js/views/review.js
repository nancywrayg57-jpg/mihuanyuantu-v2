(function (global) {
  let filter = "all";
  let activeTaskId = null;
  let selected = new Set();
  let baPos = 50;
  let zoom = 1;
  let tipOpen = false;

  const FILTER_LABEL = {
    all: "全部",
    success: "成功",
    failed: "失败",
    running: "处理中",
  };

  function filteredTasks(batch) {
    return batch.tasks.filter((t) => {
      if (filter === "all") return t.status !== "EXCLUDED";
      if (filter === "success") return t.status === "SUCCESS";
      if (filter === "failed") return t.status === "FAILED";
      if (filter === "running") return t.status === "RUNNING" || t.status === "QUEUED";
      return true;
    });
  }

  function render(root, batchId, opts) {
    opts = opts || {};
    const embedded = !!opts.embedded;
    const withReport = !!opts.withReport;
    const onClose = opts.onClose;
    if (opts.taskId) activeTaskId = opts.taskId;
    const pageTitle = withReport ? "查看详情" : "审图";

    const batch = V3Store.getBatch(batchId) || V3Store.getActiveBatch();
    if (!batch) {
      root.innerHTML = embedded
        ? `<div class="library-review-overlay"><div class="library-review-panel modal-with-close"><button type="button" class="modal-close-x" data-close-review aria-label="关闭">×</button><div class="page-header"><div><h2>${pageTitle}</h2></div></div><p class="muted" style="padding:16px">暂无批次。</p></div></div>`
        : `<div class="page"><div class="page-header"><div><h2>${pageTitle}</h2></div></div><div class="page-body"><p class="muted">暂无批次。请从产品图片进入。</p><button class="btn btn-primary" type="button" id="go-library-empty">产品图片</button></div></div>`;
      const goLib = root.querySelector("#go-library-empty");
      if (goLib) goLib.onclick = () => (location.hash = "#/library");
      root.querySelectorAll("[data-close-review]").forEach((btn) => {
        btn.onclick = () => {
          if (onClose) onClose();
          else location.hash = "#/library";
        };
      });
      return;
    }

    const tasks = filteredTasks(batch);
    if (!activeTaskId || !batch.tasks.find((t) => t.id === activeTaskId)) {
      activeTaskId = tasks[0]?.id || batch.tasks[0]?.id || null;
    }
    const active = batch.tasks.find((t) => t.id === activeTaskId) || null;
    const retry = V3Store.validateBatchRetry(batch);
    let report = null;
    if (withReport && active) {
      if (V3Store.ensureTaskReport) report = V3Store.ensureTaskReport(active, batch);
      else if (active.reportId && V3Store.getReport) report = V3Store.getReport(active.reportId);
    }
    const reportHtml =
      withReport && V3UI.renderReportBodyHtml
        ? V3UI.renderReportBodyHtml(report)
        : "";

    const shellOpen = embedded
      ? `<div class="library-review-overlay"><div class="library-review-panel page page-review modal-with-close">`
      : `<div class="page page-review">`;
    const shellClose = embedded ? `</div></div>` : `</div>`;
    const closeX = embedded
      ? `<button type="button" class="modal-close-x" data-close-review aria-label="关闭">×</button>`
      : "";

    root.innerHTML = `
      ${shellOpen}
        ${closeX}
        <div class="page-header review-page-header ${embedded ? "review-page-header-detail" : ""}">
          <div class="review-header-title"><h2>${pageTitle}</h2></div>
          <div class="toolbar review-header-tools" style="margin:0">
            ${embedded ? "" : `<button class="btn" type="button" id="go-library">产品图片</button>`}
          </div>
          ${embedded ? "" : `<div class="review-header-spacer" aria-hidden="true"></div>`}
        </div>
        <div class="review-layout ${embedded ? "review-layout-detail" : ""}">
          ${
            embedded
              ? ""
              : `<aside class="review-list">
            <div class="review-list-header">
              <label><input type="checkbox" id="sel-all" /> 全选当前筛选</label>
              <span class="spacer"></span>
              <button class="btn btn-sm" type="button" id="exclude-sel">删除选中</button>
            </div>
            <div class="filter-tabs">
              ${["all", "success", "failed", "running"]
                .map(
                  (f) =>
                    `<button type="button" class="filter-tab ${filter === f ? "active" : ""}" data-filter="${f}">${FILTER_LABEL[f]}</button>`
                )
                .join("")}
            </div>
            ${
              tasks
                .map(
                  (t) => `
              <div class="task-row ${t.id === activeTaskId ? "active" : ""}" data-task="${t.id}">
                <input type="checkbox" data-sel="${t.id}" ${selected.has(t.id) ? "checked" : ""} />
                <img src="${t.resultThumb || t.thumb}" alt="" />
                <div>
                  <div class="t-name">${t.name}</div>
                  <div class="t-status">${V3UI.batchStatusLabel(t.status)}${
                    t.error
                      ? " · " +
                        (V3UI.userError(t.error.code || t.error, t.error.message || "处理失败") || "")
                      : ""
                  }</div>
                </div>
              </div>`
                )
                .join("") || `<div class="muted" style="padding:16px">当前筛选无任务</div>`
            }
          </aside>`
          }

          <section class="review-stage">
            ${
              active
                ? `
              <div class="ba-wrap ba-frame" style="--ba-pos:${baPos}%" id="ba-wrap">
                <div class="ba-scale" style="transform:scale(${zoom})">
                  <div class="ba-layer ba-before"><img class="ba-img" src="${active.thumb}" alt="处理前" /></div>
                  <div class="ba-layer ba-after"><img class="ba-img" src="${active.resultThumb || active.thumb}" alt="处理后" style="${active.status === "FAILED" ? "filter:grayscale(0.7) opacity(0.7)" : ""}" /></div>
                </div>
                <div class="ba-handle" id="ba-handle"></div>
              </div>
              <div class="review-controls">
                <span class="mono" style="font-size:12px;color:#9aa3b2">${active.sku} · ${active.name}</span>
                <div class="spacer"></div>
                <button class="btn btn-sm" type="button" data-zoom="0.8">−</button>
                <span class="mono" style="font-size:12px">${Math.round(zoom * 100)}%</span>
                <button class="btn btn-sm" type="button" data-zoom="1.25">+</button>
                <button class="btn btn-sm" type="button" id="zoom-reset">100%</button>
                <button class="btn btn-sm" type="button" id="zoom-200">200%</button>
              </div>`
                : `<div class="empty-state"><h3>无选中任务</h3></div>`
            }
          </section>

          <aside class="review-side">
            <div class="review-side-header">快速查看</div>
            <ul class="lamp-list">
              ${(
                active?.lamps || [{ key: "pending", label: "等待结果", status: "muted", detail: "—" }]
              )
                .map(
                  (l) => `
                <li>
                  <span><span class="lamp-dot ${l.status}"></span>${l.label}</span>
                  <span class="mono muted">${l.detail}</span>
                </li>`
                )
                .join("")}
            </ul>
            <div class="review-side-header">失败原因 / 恢复</div>
            <div style="padding:12px;font-size:13px">
              ${
                active?.error
                  ? `<div class="form-banner error" style="margin:0 0 10px">${
                      V3UI.userError(active.error.code || active.error, active.error.message || "处理失败") ||
                      active.error.message ||
                      "处理失败"
                    }</div>`
                  : `<p class="muted" style="margin:0 0 10px">当前任务无失败信息。</p>`
              }
              ${
                active && (active.status === "SUCCESS" || active.status === "FAILED")
                  ? !retry.ok
                    ? `<div class="form-banner error">${retry.message}</div>`
                    : `<div class="skip-white-box">
                      <div class="skip-white-row">
                        <label class="skip-white-label">
                          <input type="checkbox" id="skip-white" ${active.skipWhiteBg ? "checked" : ""} />
                          跳过白底锁定
                        </label>
                        <button type="button" class="help-q" id="skip-tip-btn" aria-label="说明">?</button>
                      </div>
                      ${
                        tipOpen
                          ? `<div class="help-popover" id="skip-tip">当原图含毛发、透明材质等复杂边缘时，可勾选此项，使本次重新处理跳过平台白底检测。仅对当前这张图生效。</div>`
                          : ""
                      }
                      <button class="btn btn-sm btn-primary" type="button" id="requeue-one" style="margin-top:8px">重新处理</button>
                    </div>`
                  : ""
              }
            </div>
            ${
              withReport
                ? `<div class="review-side-header">处理报告</div>
                   <div class="review-report-pane">${reportHtml}</div>`
                : ""
            }
          </aside>
        </div>
      ${shellClose}`;

    const rerender = () => render(root, batch.id, opts);

    V3UI.bindThumbLightbox(root);
    root.querySelectorAll("[data-close-review]").forEach((btn) => {
      btn.onclick = () => {
        if (onClose) onClose();
        else location.hash = "#/library";
      };
    });
    const goLibrary = root.querySelector("#go-library");
    if (goLibrary) goLibrary.onclick = () => (location.hash = "#/library");

    const tipBtn = root.querySelector("#skip-tip-btn");
    if (tipBtn) {
      tipBtn.onclick = (e) => {
        e.stopPropagation();
        tipOpen = !tipOpen;
        rerender();
      };
    }

    const skipEl = root.querySelector("#skip-white");
    const requeueOneBtn = root.querySelector("#requeue-one");
    if (requeueOneBtn && active) {
      requeueOneBtn.onclick = () => {
        const skip = !!(skipEl && skipEl.checked);
        const result = V3Store.requeueOne(batch.id, active.id, { skipWhiteBg: skip });
        if (!result.ok) {
          V3App.toast(result.message, "error");
          if (result.code === "ERR_INSUFFICIENT_CREDITS") location.hash = "#/billing";
          return;
        }
        V3App.toast(skip ? "已重新处理（跳过白底锁定）" : "已重新处理", "ok");
        tipOpen = false;
        V3MockEngine.start(batch.id);
        location.hash = `#/batch/${batch.id}`;
      };
    }

    root.querySelectorAll("[data-filter]").forEach((el) => {
      el.onclick = () => {
        filter = el.getAttribute("data-filter");
        rerender();
      };
    });

    root.querySelectorAll("[data-task]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.matches("input[type=checkbox]")) return;
        activeTaskId = el.getAttribute("data-task");
        tipOpen = false;
        rerender();
      });
    });

    root.querySelectorAll("[data-sel]").forEach((el) => {
      el.addEventListener("change", () => {
        const id = el.getAttribute("data-sel");
        if (el.checked) selected.add(id);
        else selected.delete(id);
      });
    });

    const selAll = root.querySelector("#sel-all");
    if (selAll) {
      selAll.onchange = () => {
        if (selAll.checked) tasks.forEach((t) => selected.add(t.id));
        else tasks.forEach((t) => selected.delete(t.id));
        rerender();
      };
    }

    const excludeBtn = root.querySelector("#exclude-sel");
    if (excludeBtn) {
      excludeBtn.onclick = () => {
        if (!selected.size) {
          V3App.toast("请先勾选任务", "error");
          return;
        }
        V3UI.confirmAction({
          title: "删除选中",
          message: "将从本批移除所选任务；已预冻的积分将退回。此操作不可恢复。",
          confirmText: "删除",
          danger: true,
          onConfirm: () => {
            V3Store.excludeTasks(batch.id, [...selected]);
            selected.clear();
            V3App.toast("已删除选中任务，预冻积分已退回", "ok");
            rerender();
          },
        });
      };
    }

    root.querySelectorAll("[data-zoom]").forEach((el) => {
      el.onclick = () => {
        zoom = Math.min(3, Math.max(0.5, zoom * Number(el.getAttribute("data-zoom"))));
        rerender();
      };
    });
    const zr = root.querySelector("#zoom-reset");
    const z2 = root.querySelector("#zoom-200");
    if (zr)
      zr.onclick = () => {
        zoom = 1;
        rerender();
      };
    if (z2)
      z2.onclick = () => {
        zoom = 2;
        rerender();
      };

    const wrap = root.querySelector("#ba-wrap");
    const handle = root.querySelector("#ba-handle");
    if (wrap && handle) {
      const move = (clientX) => {
        const rect = wrap.getBoundingClientRect();
        baPos = Math.min(95, Math.max(5, ((clientX - rect.left) / rect.width) * 100));
        wrap.style.setProperty("--ba-pos", `${baPos}%`);
      };
      const onMove = (e) => move(e.clientX);
      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      handle.addEventListener("mousedown", (e) => {
        e.preventDefault();
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
      });
      wrap.addEventListener("click", (e) => {
        if (e.target === handle) return;
        move(e.clientX);
      });
    }
  }

  function renderOverlay(host, batchId, opts) {
    opts = opts || {};
    render(host, batchId, {
      embedded: true,
      withReport: !!opts.withReport,
      taskId: opts.taskId || null,
      onClose: opts.onClose,
    });
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.review = { render, renderOverlay };
})(window);
