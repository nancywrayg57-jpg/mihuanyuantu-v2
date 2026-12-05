(function (global) {
  const pages = { rows: 1 };
  let tab = "all";
  /** @type {Set<string>} 跨页保留勾选 */
  const selected = new Set();
  /** @type {{ batchId: string, taskId?: string, withReport?: boolean } | null} */
  let reviewLayer = null;

  function typeLabel(it) {
    if (it.source === "batch_success") return "处理成功";
    if (it.source === "batch_failed") return "处理失败";
    return "源图";
  }

  function typePill(it) {
    if (it.source === "batch_success") return "pill-ok";
    if (it.source === "batch_failed") return "pill-danger";
    return "pill-muted";
  }

  function pickedItems(items) {
    return items.filter((it) => selected.has(String(it.id)));
  }

  function downloadSelectedZip(items) {
    const picked = pickedItems(items);
    if (!picked.length) {
      V3App.toast("请先勾选图片", "error");
      return;
    }
    const listing = picked.map((it, i) => `${typeLabel(it)}/${it.resultFilename || `${it.sku || "item"}_${i + 1}_${it.name || "file"}`}`).join("\n");
    const body = [
      "MHYT V3 PRODUCT IMAGES ZIP",
      `count=${picked.length}`,
      `exported_at=${new Date().toISOString()}`,
      "",
      "files:",
      listing,
    ].join("\n");
    const blob = new Blob([body], { type: "application/zip" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `product_images_${picked.length}.zip`;
    a.click();
    URL.revokeObjectURL(a.href);
    V3App.toast(`已打包 ${picked.length} 张`, "ok");
  }

  /** Q3=A：仅下载勾选中的处理成功项 */
  function downloadSelectedSuccess(items) {
    const picked = pickedItems(items);
    if (!picked.length) {
      V3App.toast("请先勾选图片", "error");
      return;
    }
    const success = picked.filter((it) => it.source === "batch_success");
    if (!success.length) {
      V3App.toast("勾选中没有处理成功的图片", "error");
      return;
    }
    const listing = success
      .map((it, i) => it.resultFilename || `${it.sku || "item"}_${i + 1}_${it.name || "file"}`)
      .join("\n");
    const body = [
      "MHYT V3 SUCCESS ZIP",
      `count=${success.length}`,
      `exported_at=${new Date().toISOString()}`,
      "",
      "files:",
      listing,
    ].join("\n");
    const blob = new Blob([body], { type: "application/zip" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `success_${success.length}.zip`;
    a.click();
    URL.revokeObjectURL(a.href);
    V3App.toast(`已打包成功结果 ${success.length} 张`, "ok");
  }

  /** Q3=A：仅导出勾选中的失败明细 */
  function exportSelectedFailures(items) {
    const picked = pickedItems(items);
    if (!picked.length) {
      V3App.toast("请先勾选图片", "error");
      return;
    }
    const failed = picked.filter((it) => it.source === "batch_failed");
    if (!failed.length) {
      V3App.toast("勾选中没有处理失败的图片", "error");
      return;
    }
    const lines = ["filename,sku,error_message,batch_id,platform,exported_at"];
    const at = new Date().toISOString();
    failed.forEach((it) => {
      const msg = (
        (V3UI.userError && it.error
          ? V3UI.userError(it.error.code || it.error, it.error.message || "")
          : null) ||
        (it.error && it.error.message) ||
        ""
      ).replace(/,/g, " ");
      lines.push(
        `${it.name || ""},${it.sku || ""},${msg},${it.batchId || ""},${it.platform || ""},${at}`
      );
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `failures_selected_${failed.length}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    V3App.toast(`已导出失败明细 ${failed.length} 条`, "ok");
  }

  /** Q3=A：仅重做勾选中的失败任务（可跨批次）；返回是否有成功重做 */
  function requeueSelectedFailures(items) {
    const picked = pickedItems(items);
    if (!picked.length) {
      V3App.toast("请先勾选图片", "error");
      return false;
    }
    const failed = picked.filter((it) => it.source === "batch_failed" && it.batchId);
    if (!failed.length) {
      V3App.toast("勾选中没有可重做的失败项", "error");
      return false;
    }
    const byBatch = {};
    failed.forEach((it) => {
      if (!byBatch[it.batchId]) byBatch[it.batchId] = [];
      byBatch[it.batchId].push(it.id);
    });
    let total = 0;
    let blocked = false;
    Object.keys(byBatch).forEach((bid) => {
      if (blocked) return;
      const r = V3Store.requeueFailed(bid, byBatch[bid]);
      if (!r.ok) {
        V3App.toast(V3UI.userError(r) || r.message || "重做失败", "error");
        if (r.code === "ERR_INSUFFICIENT_CREDITS") location.hash = "#/billing";
        blocked = true;
        return;
      }
      total += r.requeued || byBatch[bid].length;
      if (window.V3MockEngine) V3MockEngine.start(bid);
    });
    if (total) {
      V3App.toast(`已重做 ${total} 张失败项`, "ok");
      failed.forEach((it) => selected.delete(String(it.id)));
      return true;
    }
    return false;
  }

  function openReview(batchId, taskId) {
    if (!batchId) {
      V3App.toast("暂无关联批次", "error");
      return;
    }
    reviewLayer = { batchId, taskId: taskId || null, withReport: true };
  }

  /** 查看详情：同一层内审图 + 处理报告（三档逻辑由报告正文保留） */
  function openDetail(batchId, taskId) {
    openReview(batchId, taskId);
  }

  function closeReview() {
    reviewLayer = null;
  }

  function consumeFocus() {
    const focus = global.__v3LibraryFocus;
    if (!focus) return;
    global.__v3LibraryFocus = null;
    if (focus.tab) tab = focus.tab;
    if (focus.batchId) {
      reviewLayer = { batchId: focus.batchId, taskId: focus.taskId || null };
      if (focus.tab == null) {
        tab = focus.failed ? "failed" : "result";
      }
    }
  }

  function render(root) {
    V3Store.ensureEcoShape(V3Store.getState());
    if (V3Store.ensureAllTaskReports) V3Store.ensureAllTaskReports(V3Store.getState());
    consumeFocus();
    const items = V3Store.listLibraryItems();
    const filtered = items.filter((it) => {
      if (tab === "source") return it.source !== "batch_success" && it.source !== "batch_failed";
      if (tab === "result") return it.source === "batch_success";
      if (tab === "failed") return it.source === "batch_failed";
      return true;
    });
    const page = V3UI.paginate(filtered, pages.rows);
    pages.rows = page.page;
    const pageIds = page.slice.map((it) => String(it.id));
    const allPageChecked = pageIds.length > 0 && pageIds.every((id) => selected.has(id));

    const tabTitle =
      tab === "source" ? "源图" : tab === "result" ? "处理成功" : tab === "failed" ? "处理失败" : "全部";
    const picked = pickedItems(items);
    const pickedSuccessN = picked.filter((it) => it.source === "batch_success").length;
    const pickedFailedN = picked.filter((it) => it.source === "batch_failed").length;
    const hasSel = selected.size > 0;

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div><h2>产品图片</h2></div>
          <div class="toolbar" style="margin:0;flex-wrap:wrap">
            <span class="pill pill-info">已勾选 ${selected.size} 张</span>
            <button class="btn btn-primary" type="button" id="dl-selected" ${hasSel ? "" : "disabled"}>下载勾选</button>
            <button class="btn" type="button" id="dl-success" ${hasSel ? "" : "disabled"} title="仅下载勾选中的处理成功项">下载成功结果</button>
            <button class="btn" type="button" id="export-fail" ${hasSel ? "" : "disabled"} title="仅导出勾选中的失败明细">导出失败明细</button>
            <button class="btn btn-primary" type="button" id="requeue-fail" ${
              pickedFailedN ? "" : "disabled"
            } title="仅重做勾选中的失败项">重做失败（${pickedFailedN}）</button>
            <button class="btn" type="button" id="go-studio">去工作台</button>
          </div>
        </div>
        <div class="page-body">
          <div class="filter-tabs page-tabs" style="margin-bottom:12px">
            ${[
              ["all", "全部"],
              ["source", "源图"],
              ["result", "处理成功"],
              ["failed", "处理失败"],
            ]
              .map(
                ([k, lab]) =>
                  `<button type="button" class="filter-tab ${tab === k ? "active" : ""}" data-tab="${k}">${lab}</button>`
              )
              .join("")}
          </div>

          ${V3UI.sectionTitle(
            tabTitle,
            tab === "source"
              ? "工作台导入的原始图片，可删除或下载。"
              : tab === "result"
                ? "处理成功的成品图，可查看详情（审图+报告）或下载。"
                : tab === "failed"
                  ? "批次中处理失败的结果，可查看详情排查或下载原图。"
                  : "源图与处理结果合并列表；可勾选批量下载。"
          )}
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:36px"><input type="checkbox" id="sel-all-page" ${allPageChecked ? "checked" : ""} title="全选当前页" /></th>
                <th>预览</th>
                <th>类型</th>
                <th>SKU</th>
                <th>文件名</th>
                <th>平台</th>
                <th>时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              ${
                page.slice.length
                  ? page.slice
                      .map(
                        (it) => `<tr>
                          <td><input type="checkbox" data-sel="${it.id}" ${selected.has(String(it.id)) ? "checked" : ""} /></td>
                          <td><img src="${it.thumb}" alt="" width="40" height="40" style="object-fit:cover;border-radius:2px;background:#111" /></td>
                          <td><span class="pill ${typePill(it)}">${typeLabel(it)}</span></td>
                          <td>${it.sku || "—"}</td>
                          <td>${V3UI.escapeHtml(it.resultFilename || it.name || "—")}</td>
                          <td>${it.platform || "—"}</td>
                          <td>${it.createdAt ? V3UI.formatDateTime(it.createdAt) : "—"}</td>
                          <td class="ops-cell"><div class="cell-actions">
                            <button class="btn btn-sm" type="button" data-dl="${it.id}">下载</button>
                            ${
                              it.source === "batch_success" || it.source === "batch_failed"
                                ? `<button class="btn btn-sm btn-primary" type="button" data-detail-batch="${it.batchId || ""}" data-detail-task="${it.id}">查看详情</button>`
                                : ""
                            }
                            ${
                              it.source !== "batch_success" && it.source !== "batch_failed"
                                ? `<button class="btn btn-sm" type="button" data-del="${it.id}">删除</button>`
                                : ""
                            }
                          </div></td>
                        </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="8" class="muted">暂无图片</td></tr>`
              }
            </tbody>
          </table>
          ${V3UI.renderPager(page.page, page.pages, page.total, 'data-pager="rows"')}
        </div>
      </div>
      <div id="library-review-host"></div>`;

    V3UI.bindHelpTips(root);
    root.querySelector("#go-studio").onclick = () => {
      location.hash = "#/studio";
    };
    root.querySelector("#dl-selected").onclick = () => downloadSelectedZip(items);
    const dlSuccess = root.querySelector("#dl-success");
    if (dlSuccess) dlSuccess.onclick = () => downloadSelectedSuccess(items);
    const exportFail = root.querySelector("#export-fail");
    if (exportFail) exportFail.onclick = () => exportSelectedFailures(items);
    const requeueFail = root.querySelector("#requeue-fail");
    if (requeueFail) {
      requeueFail.onclick = () => {
        if (requeueSelectedFailures(items)) render(root);
      };
    }
    root.querySelectorAll("[data-tab]").forEach((el) => {
      el.onclick = () => {
        tab = el.getAttribute("data-tab");
        pages.rows = 1;
        render(root);
      };
    });
    const selAll = root.querySelector("#sel-all-page");
    if (selAll) {
      selAll.onchange = () => {
        if (selAll.checked) pageIds.forEach((id) => selected.add(id));
        else pageIds.forEach((id) => selected.delete(id));
        render(root);
      };
    }
    root.querySelectorAll("[data-sel]").forEach((el) => {
      el.onchange = () => {
        const id = el.getAttribute("data-sel");
        if (el.checked) selected.add(String(id));
        else selected.delete(String(id));
        render(root);
      };
    });
    root.querySelectorAll("[data-dl]").forEach((btn) => {
      btn.onclick = () => {
        const it = items.find((x) => String(x.id) === btn.getAttribute("data-dl"));
        if (!it) return;
        const a = document.createElement("a");
        a.href = it.thumb;
        a.download = it.resultFilename || it.name || "asset.svg";
        a.click();
        V3App.toast("已开始下载", "ok");
      };
    });
    root.querySelectorAll("[data-detail-batch]").forEach((btn) => {
      btn.onclick = () => {
        openDetail(btn.getAttribute("data-detail-batch"), btn.getAttribute("data-detail-task"));
        render(root);
      };
    });
    root.querySelectorAll("[data-del]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-del");
        V3UI.confirmAction({
          title: "删除源图",
          message: "删除后不可恢复。确定删除该源图？",
          confirmText: "删除",
          danger: true,
          onConfirm: () => {
            const state = V3Store.getState();
            state.assets = (state.assets || []).filter((a) => a.id !== id);
            state.ui.selectedAssetIds = (state.ui.selectedAssetIds || []).filter((x) => x !== id);
            selected.delete(String(id));
            V3Store.emit();
            V3App.toast("已删除源图", "ok");
            render(root);
          },
        });
      };
    });
    V3UI.bindPager(root, pages, "rows", () => render(root));
    V3UI.bindThumbLightbox(root);

    const host = root.querySelector("#library-review-host");
    if (host && reviewLayer && V3Views.review && V3Views.review.renderOverlay) {
      V3Views.review.renderOverlay(host, reviewLayer.batchId, {
        taskId: reviewLayer.taskId,
        withReport: reviewLayer.withReport !== false,
        onClose: () => {
          closeReview();
          render(root);
        },
      });
    }
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.library = { render, openReview, openDetail };
})(window);
