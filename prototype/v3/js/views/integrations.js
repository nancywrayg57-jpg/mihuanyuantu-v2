(function (global) {
  const pages = { history: 1 };

  function render(root) {
    V3Store.ensureEcoShape(V3Store.getState());
    if (V3Store.ensureProduct) V3Store.ensureProduct(V3Store.getState());
    const state = V3Store.getState();
    const history = state.csvImports || [];
    const tplDx = V3Store.CSV_TEMPLATES.dianxiaomi;
    const tplLx = V3Store.CSV_TEMPLATES.lingxing;
    const sw = state.shopifyWizard || { step: 0 };
    const lastFail = history[0] && history[0].failures;
    const histPage = V3UI.paginate(history, pages.history);
    pages.history = histPage.page;

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div>
            <h2>渠道与导入</h2>
          </div>
        </div>
        <div class="page-body">
          <h3 class="admin-h3">店小秘 / 领星 CSV</h3>
          <div class="pay-grid">
            <div class="pay-card">
              <h3>${tplDx.name}</h3>
              <p class="muted">${tplDx.header}</p>
              <textarea id="csv-dx" rows="5" class="code-area">${tplDx.header}\n${tplDx.sample}</textarea>
              <div class="toolbar">
                <button class="btn btn-primary" type="button" id="import-dx">导入素材</button>
              </div>
            </div>
            <div class="pay-card">
              <h3>${tplLx.name}</h3>
              <p class="muted">${tplLx.header}</p>
              <textarea id="csv-lx" rows="5" class="code-area">${tplLx.header}\n${tplLx.sample}</textarea>
              <div class="toolbar">
                <button class="btn btn-primary" type="button" id="import-lx">导入素材</button>
              </div>
            </div>
          </div>
          <div class="toolbar">
            <button class="btn" type="button" id="import-bulk">导入约 200 条样本（含失败行）</button>
            <button class="btn" type="button" id="export-return">导出最近批次回传 CSV</button>
          </div>

          <h3 class="admin-h3">导入历史</h3>
          ${
            history.length
              ? `<table class="data-table">
                  <thead><tr><th>时间</th><th>模板</th><th>行数</th><th>成功</th><th>成功率</th><th>失败行</th></tr></thead>
                  <tbody>
                    ${histPage.slice
                      .map(
                        (h) => `<tr>
                          <td>${V3UI.formatDateTime(h.at)}</td>
                          <td>${h.templateId}</td>
                          <td>${h.total}</td>
                          <td>${h.ok}</td>
                          <td>${(h.rate * 100).toFixed(1)}%</td>
                          <td>${(h.failures && h.failures.length) || 0}</td>
                        </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
                ${V3UI.renderPager(histPage.page, histPage.pages, histPage.total, 'data-pager="history"')}`
              : `<p class="muted">尚无导入记录</p>`
          }
          ${
            lastFail && lastFail.length
              ? `<div class="form-banner warn">最近失败行示例：${lastFail
                  .slice(0, 3)
                  .map((f) => `第 ${f.row} 行 ${f.sku}`)
                  .join(" · ")}</div>`
              : ""
          }

          <h3 class="admin-h3">Shopify 连接</h3>
          <p class="muted" style="margin:0 0 10px">步骤 ${sw.step}/2 · ${sw.bound ? "只读授权完成" : "未绑定"} · 店铺写回与 Billing 尚未开放</p>
          <div class="toolbar">
            <button class="btn btn-primary" type="button" id="shopify-next">${
              sw.step === 0 ? "开始连接向导" : sw.step === 1 ? "确认只读授权" : "尝试写回店铺"
            }</button>
          </div>
        </div>
      </div>`;

    root.querySelector("#import-dx").onclick = () => {
      const r = V3Store.importCsv("dianxiaomi", root.querySelector("#csv-dx").value);
      V3App.toast(r.message || (r.ok ? "导入成功" : "失败"), r.ok ? "ok" : "error");
      if (r.ok) location.hash = "#/studio";
    };
    root.querySelector("#import-lx").onclick = () => {
      const r = V3Store.importCsv("lingxing", root.querySelector("#csv-lx").value);
      V3App.toast(r.message || (r.ok ? "导入成功" : "失败"), r.ok ? "ok" : "error");
      if (r.ok) location.hash = "#/studio";
    };
    root.querySelector("#import-bulk").onclick = () => {
      const r = V3Store.importCsvBulk("bulk200", 200);
      V3App.toast(`导入 ${r.imported}/${r.total}，失败 ${r.failures.length} 行`, r.ok ? "ok" : "error");
    };
    root.querySelector("#export-return").onclick = () => {
      const r = V3Store.exportReturnCsv();
      if (!r.ok) return V3App.toast(V3UI.userError(r), "error");
      const blob = new Blob([r.body], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = r.filename;
      a.click();
      V3App.toast("已导出回传 CSV", "ok");
    };
    root.querySelector("#shopify-next").onclick = () => {
      const r = V3Store.advanceShopifyWizard();
      V3App.toast(
        r.ok && !r.code ? r.message || `向导步骤 ${r.step}` : V3UI.userError(r),
        r.ok && !r.code ? "ok" : "error"
      );
    };
    V3UI.bindPager(root, pages, "history", () => render(root));
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.integrations = { render };
})(window);
