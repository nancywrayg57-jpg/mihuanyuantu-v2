(function (global) {
  const pages = { tasks: 1, releases: 1 };
  let reportModal = null;

  function statusPill(status) {
    const map = {
      QUEUED: "pill-muted",
      RUNNING: "pill-info",
      PAUSED: "pill-warn",
      SUCCESS: "pill-ok",
      PARTIAL: "pill-warn",
      FAILED: "pill-danger",
      EXCLUDED: "pill-muted",
    };
    return `<span class="pill ${map[status] || "pill-muted"}">${V3UI.batchStatusLabel(status)}</span>`;
  }

  function engLabel(tier) {
    const m = { standard: "Standard", pro: "Pro", max: "MAX" };
    return m[tier] || tier;
  }

  function downloadCsv(batch) {
    const failed = batch.tasks.filter((t) => t.status === "FAILED");
    const lines = ["filename,sku,error_message,credit_state,released_at,batch_id"];
    failed.forEach((t) => {
      const msg = (
        (V3UI.userError && t.error
          ? V3UI.userError(t.error.code || t.error, t.error.message || "")
          : null) ||
        t.error?.message ||
        ""
      ).replace(/,/g, " ");
      lines.push(`${t.name},${t.sku},${msg},${t.creditState},${t.releasedAt || ""},${batch.id}`);
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${batch.id}_failures.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function downloadZipDemo(batch) {
    const success = batch.tasks.filter((t) => t.status === "SUCCESS");
    const listing = success
      .map((t) => {
        const name = batch.namingTemplate
          .replace("{sku}", t.sku)
          .replace("{channel}", batch.platform)
          .replace("{index}", String(t.index).padStart(2, "0"));
        return `${t.sku}/${name}`;
      })
      .join("\n");
    const body = [
      "MHYT V3 ZIP MANIFEST",
      `batch_id=${batch.id}`,
      `platform=${batch.platform}`,
      `tier=${batch.tier}`,
      `success_count=${success.length}`,
      "",
      "files:",
      listing || "(none)",
    ].join("\n");
    const blob = new Blob([body], { type: "application/zip" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${batch.id}_SKU_pack.zip`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function errorLabel(err) {
    if (!err) return "—";
    return V3UI.userError(err.code || err, err.message || "处理失败");
  }

  function render(root, batchId) {
    const batch = V3Store.getBatch(batchId) || V3Store.getActiveBatch();
    if (!batch) {
      root.innerHTML = `
        <div class="page">
          <div class="page-header">
            <div><h2>任务进度</h2></div>
            <button class="btn btn-primary" type="button" id="go-studio">前往工作台</button>
          </div>
          <div class="page-body"><p class="muted">暂无任务。请先在工作台导入素材并提交。</p></div>
        </div>`;
      root.querySelector("#go-studio").onclick = () => (location.hash = "#/studio");
      return;
    }

    if (V3Store.ensureAllTaskReports) V3Store.ensureAllTaskReports(V3Store.getState());
    const done = ["SUCCESS", "PARTIAL", "FAILED"].includes(batch.status);
    const releases = batch.releaseEvents || [];
    const taskPage = V3UI.paginate(batch.tasks, pages.tasks);
    const releasePage = V3UI.paginate(releases, pages.releases);
    pages.tasks = taskPage.page;
    pages.releases = releasePage.page;
    const cam = batch.cameraPreset;

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div><h2>任务进度</h2></div>
          <div class="toolbar" style="margin:0">
            ${statusPill(batch.status)}
            <span class="pill pill-muted">${batch.platform} · ${engLabel(batch.tier)}</span>
            <button class="btn" type="button" id="go-studio">返回工作台</button>
          </div>
        </div>
        <div class="page-body">
          <div class="progress-wrap">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <strong>处理进度</strong>
            </div>
            <div class="progress-bar"><span style="width:${batch.progress}%"></span></div>
            <div class="progress-meta">
              <span>${batch.progress}%</span>
              <span>成功 ${batch.stats.success} · 失败 ${batch.stats.failed} · 排队 ${batch.stats.queued} · 处理中 ${batch.stats.running}</span>
            </div>
          </div>

          <div class="stat-row">
            <div class="stat-card"><div class="label">总计</div><div class="value">${batch.stats.total}</div></div>
            <div class="stat-card"><div class="label">成功</div><div class="value" style="color:var(--ok)">${batch.stats.success}</div></div>
            <div class="stat-card"><div class="label">失败</div><div class="value" style="color:var(--danger)">${batch.stats.failed}</div></div>
            <div class="stat-card"><div class="label">冻结积分</div><div class="value">${V3Store.getState().credits.frozen}</div></div>
          </div>

          ${
            (() => {
              const shared = batch.sharedShootParams || {};
              const deviceName = (V3Store.getState().deviceTemplates || []).find(
                (d) => d.id === (batch.deviceId || batch.deviceTemplateId)
              );
              const parts = [];
              if (deviceName) {
                const dLabel = V3Store.deviceDisplayName
                  ? V3Store.deviceDisplayName(deviceName)
                  : deviceName.displayName || deviceName.device_model || deviceName.name;
                parts.push(`真机 ${dLabel}`);
              }
              if (cam) {
                const pLabel = V3Store.presetDisplayName
                  ? V3Store.presetDisplayName(cam)
                  : cam.name || cam.camera_model;
                parts.push(`配套 ${pLabel}`);
              }
              const cap = batch.captureDate || batch.captureDay;
              if (cap) parts.push(`拍摄日 ${cap}`);
              if (shared.ISO != null) parts.push(`ISO ${shared.ISO}`);
              const sampleTimes = (batch.tasks || [])
                .slice(0, 3)
                .map((t) => (t.captureExif && t.captureExif.DateTimeOriginal) || "")
                .filter(Boolean);
              return `<div class="muted" style="margin:0 0 12px;font-size:12px">
                <div>${parts.join(" · ") || "—"}</div>
                ${
                  sampleTimes.length
                    ? `<div>同批时刻示例：${sampleTimes.join(" / ")}${
                        (batch.tasks || []).length > 3 ? " …" : ""
                      }（同日不同时分；其余字段整批相同）</div>`
                    : ""
                }
              </div>`;
            })()
          }

          ${
            done
              ? `<div class="form-banner ${batch.status === "PARTIAL" ? "warn" : batch.status === "FAILED" ? "error" : "ok"}">
                  <strong>${V3UI.batchStatusLabel(batch.status)}</strong>
                  成功张可打包下载，失败张可导出明细；失败积分已即时退回。
                  <div class="toolbar" style="margin-top:10px;margin-bottom:0">
                    <button class="btn btn-primary" type="button" id="dl-zip" ${batch.stats.success ? "" : "disabled"}>下载成功结果</button>
                    <button class="btn btn-primary" type="button" id="go-review">进入产品图片审图</button>
                    <button class="btn" type="button" id="dl-csv" ${batch.stats.failed ? "" : "disabled"}>导出失败明细</button>
                  </div>
                </div>`
              : `<div class="toolbar" style="margin:0 0 12px">
                  <span class="muted">任务处理中…</span>
                  <button class="btn btn-primary" type="button" id="go-review" ${batch.stats.success || batch.stats.failed ? "" : "disabled"}>进入产品图片审图</button>
                </div>`
          }

          <h3 class="admin-h3">任务处理详情</h3>
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>预览</th>
                <th>文件</th>
                <th>SKU</th>
                <th>状态</th>
                <th>进度</th>
                <th>积分处理</th>
                <th>说明</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              ${taskPage.slice
                .map((t) => {
                  const credit = V3UI.creditStateLabel(t.creditState);
                  const when = t.releasedAt ? V3UI.formatTime(t.releasedAt) : "";
                  const creditCell =
                    t.creditState === "RELEASED" || t.creditState === "PARTIAL_REFUND"
                      ? `${credit}${when ? " · " + when : ""}`
                      : credit || "—";
                  const canReport = t.status === "SUCCESS" && t.reportId;
                  return `
                <tr>
                  <td>${t.index}</td>
                  <td><img src="${t.resultThumb || t.thumb}" alt="" width="36" height="36" style="object-fit:cover;border-radius:2px;background:#111" /></td>
                  <td>${t.name}</td>
                  <td>${t.sku}</td>
                  <td>${statusPill(t.status)}</td>
                  <td>${t.progress}%</td>
                  <td>${creditCell}</td>
                  <td>${errorLabel(t.error)}</td>
                  <td class="ops-cell"><div class="cell-actions">
                    ${
                      canReport
                        ? `<button class="btn btn-sm btn-primary" type="button" data-report="${t.reportId}">查看报告</button>`
                        : "—"
                    }
                  </div></td>
                </tr>`;
                })
                .join("")}
            </tbody>
          </table>
          ${V3UI.renderPager(taskPage.page, taskPage.pages, taskPage.total, 'data-pager="tasks"')}

          ${
            releases.length
              ? `<div class="release-timeline" style="margin-top:20px">
                  <div class="release-title">失败退分记录</div>
                  <ul>
                    ${releasePage.slice
                      .map(
                        (r) =>
                          `<li>+${r.amount} 已退回 · ${r.name} · ${r.code ? V3UI.userError(r.code) : ""} · ${V3UI.formatTime(r.at)}</li>`
                      )
                      .join("")}
                  </ul>
                  ${V3UI.renderPager(releasePage.page, releasePage.pages, releasePage.total, 'data-pager="releases"')}
                </div>`
              : ""
          }
        </div>
      </div>
      ${V3UI.renderReportModalHtml(reportModal)}`;

    root.querySelector("#go-studio").onclick = () => (location.hash = "#/studio");
    root.querySelectorAll("#go-review").forEach((btn) => {
      btn.onclick = () => {
        window.__v3LibraryFocus = {
          batchId: batch.id,
          tab: batch.stats && batch.stats.failed && !batch.stats.success ? "failed" : "result",
        };
        location.hash = "#/library";
      };
    });
    const dlZip = root.querySelector("#dl-zip");
    const dlCsv = root.querySelector("#dl-csv");
    if (dlZip) dlZip.onclick = () => downloadZipDemo(batch);
    if (dlCsv) dlCsv.onclick = () => downloadCsv(batch);
    root.querySelectorAll("[data-report]").forEach((btn) => {
      btn.onclick = () => {
        const rid = btn.getAttribute("data-report");
        const r = V3Store.getReport(rid);
        if (!r) {
          V3App.toast("报告不存在", "error");
          return;
        }
        reportModal = r;
        render(root, batchId);
      };
    });
    V3UI.bindReportModal(root, reportModal, () => {
      reportModal = null;
      render(root, batchId);
    });
    V3UI.bindPager(root, pages, "tasks", () => render(root, batchId));
    V3UI.bindPager(root, pages, "releases", () => render(root, batchId));
    V3UI.bindThumbLightbox(root);
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.batch = { render, downloadCsv, downloadZipDemo };
})(window);
