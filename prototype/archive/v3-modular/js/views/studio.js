/**
 * 工作台：导入后进入配置步骤（平台 → 真机/配套 → 引擎 → 提交）。
 */
(function (global) {
  let lockedModal = null;
  let creditModal = null;
  let urlDraft = "";
  let extBaseUrl = "https://cdn.partner.example/api/images";
  let extMethod = "GET";
  let extHeader = "Authorization";
  let extToken = "";
  let apiCount = 5;
  let importMode = "local"; // local | url | api
  let recipeFilter = { q: "", platform: "" };
  let recipePage = 1;

  function escapeAttr(s) {
    return String(s || "").replace(/"/g, "&quot;");
  }

  function renderExternalPullPanel(opts) {
    const o = opts || {};
    const idPrefix = o.idPrefix || "";
    const submitAction = o.submitAction !== false;
    const authMode = extHeader === "X-API-Key" ? "apikey" : "bearer";
    return `
      <div class="ext-source-form" style="text-align:left">
        ${V3UI.sectionTitle("外部图源", "填写对方接口地址与密钥后拉取图片。")}
        <div class="form-row">
          <label>外部接口地址 <span class="req">*</span></label>
          <input id="${idPrefix}ext-base-url" type="text" value="${escapeAttr(extBaseUrl)}" placeholder="https://cdn.partner.example/api/images" />
        </div>
        <div class="form-row">
          <label>鉴权方式</label>
          <select id="${idPrefix}ext-auth-mode">
            <option value="bearer" ${authMode === "bearer" ? "selected" : ""}>Bearer Token</option>
            <option value="apikey" ${authMode === "apikey" ? "selected" : ""}>API Key Header</option>
          </select>
        </div>
        <div class="form-row" id="${idPrefix}ext-header-row" style="${authMode === "apikey" ? "" : "display:none"}">
          <label>Header 名</label>
          <select id="${idPrefix}ext-header">
            <option value="X-API-Key" ${extHeader === "X-API-Key" ? "selected" : ""}>X-API-Key</option>
            <option value="Authorization" ${extHeader === "Authorization" ? "selected" : ""}>Authorization</option>
          </select>
        </div>
        <div class="form-row">
          <label>外部密钥 <span class="req">*</span></label>
          <input id="${idPrefix}ext-token" type="password" value="${escapeAttr(extToken)}" placeholder="Token / API Key" autocomplete="off" />
        </div>
        <div class="form-row">
          <label>拉取数量（1–100）</label>
          <input id="${idPrefix}ext-count" type="number" min="1" max="100" value="${apiCount}" />
        </div>
        <div class="toolbar" style="margin-top:8px">
          ${
            submitAction
              ? `<button class="btn btn-primary btn-sm" type="button" data-action="ingest-api">拉取图片</button>
                 <button class="btn btn-sm" type="button" data-action="test-ext-api">测试连接</button>`
              : `<button class="btn btn-primary btn-sm" type="button" id="${idPrefix}ext-pull">拉取图片</button>
                 <button class="btn btn-sm" type="button" id="${idPrefix}ext-test">测试连接</button>`
          }
        </div>
      </div>`;
  }

  function syncAuthModeUi(scope, idPrefix) {
    const root = scope || document;
    const p = idPrefix || "";
    const modeEl = root.querySelector(`#${p}ext-auth-mode`);
    const row = root.querySelector(`#${p}ext-header-row`);
    const headerEl = root.querySelector(`#${p}ext-header`);
    if (!modeEl) return;
    const apikey = modeEl.value === "apikey";
    if (row) row.style.display = apikey ? "" : "none";
    if (!apikey) {
      extHeader = "Authorization";
      if (headerEl) headerEl.value = "Authorization";
    } else if (headerEl) {
      extHeader = headerEl.value || "X-API-Key";
    }
  }

  function readExternalFields(scope, idPrefix) {
    const root = scope || document;
    const p = idPrefix || "";
    const baseUrlEl = root.querySelector(`#${p}ext-base-url`);
    const modeEl = root.querySelector(`#${p}ext-auth-mode`);
    const headerEl = root.querySelector(`#${p}ext-header`);
    const tokenEl = root.querySelector(`#${p}ext-token`);
    const countEl = root.querySelector(`#${p}ext-count`);
    if (baseUrlEl) extBaseUrl = baseUrlEl.value;
    extMethod = "GET";
    if (modeEl && modeEl.value === "bearer") extHeader = "Authorization";
    else if (headerEl) extHeader = headerEl.value || "X-API-Key";
    if (tokenEl) extToken = tokenEl.value;
    if (countEl) apiCount = Number(countEl.value) || 5;
    return {
      baseUrl: extBaseUrl,
      method: extMethod,
      headerName: extHeader,
      token: extToken,
      count: apiCount,
    };
  }

  function doExternalPull(scope, idPrefix) {
    const payload = readExternalFields(scope, idPrefix);
    const r = V3Store.ingestViaExternalApi(payload);
    V3App.toast(r.message || (r.ok ? "已拉取图片" : "拉取失败"), r.ok ? "ok" : "error");
    return r;
  }

  function doExternalTest(scope, idPrefix) {
    const payload = readExternalFields(scope, idPrefix);
    const r = V3Store.testExternalApiConnection(payload);
    V3App.toast(r.message || (r.ok ? "连接参数校验通过" : "校验失败"), r.ok ? "ok" : "error");
    return r;
  }

  function bindExternalForm(scope, idPrefix) {
    const root = scope || document;
    const p = idPrefix || "";
    const modeEl = root.querySelector(`#${p}ext-auth-mode`);
    if (modeEl) {
      modeEl.addEventListener("change", () => syncAuthModeUi(root, p));
    }
    ["ext-base-url", "ext-header", "ext-token", "ext-count", "ext-auth-mode"].forEach((id) => {
      const el = root.querySelector(`#${p}${id}`);
      if (!el) return;
      el.addEventListener("change", () => readExternalFields(root, p));
      el.addEventListener("input", () => readExternalFields(root, p));
    });
    if (global.V3UI && V3UI.bindHelpTips) V3UI.bindHelpTips(root);
  }

  const PLATFORM_TILES = [
    { platform: "amazon", label: "Amazon", thumb: "assets/demo/demo-01.svg", hint: "2000 纯白底" },
    { platform: "temu", label: "Temu", thumb: "assets/demo/demo-04.svg", hint: "净底体积控" },
    { platform: "shopify", label: "Shopify", thumb: "assets/demo/demo-03.svg", hint: "2048 棚拍" },
    { platform: "tiktok", label: "TikTok", thumb: "assets/demo/demo-07.svg", hint: "自然光主图" },
    { platform: "ebay", label: "eBay", thumb: "assets/demo/demo-01.svg", hint: "1600 净底" },
    { platform: "walmart", label: "Walmart", thumb: "assets/demo/demo-04.svg", hint: "2000 白底" },
    { platform: "lazada", label: "Lazada", thumb: "assets/demo/demo-03.svg", hint: "1200 跨境" },
    { platform: "independent", label: "Independent", thumb: "assets/demo/demo-07.svg", hint: "2048 通用" },
    { platform: "brand", label: "Brand Site", thumb: "assets/demo/demo-01.svg", hint: "白底主图" },
    { platform: "shopee", label: "Shopee", thumb: "assets/demo/demo-04.svg", hint: "800 方图" },
  ];

  /** step 0 = 素材确认；1–4 = 平台 / 真机 / 引擎 / 提交 */
  const STEPS = [
    { n: 1, title: "平台规格", short: "平台" },
    { n: 2, title: "真机指纹", short: "真机" },
    { n: 3, title: "引擎档位", short: "引擎" },
  ];
  const MAX_STEP = 3;
  const RECIPE_PAGE_SIZE = 12;

  function showLocked(title, message) {
    lockedModal = { title, message };
    global.V3App.render();
  }

  function unitCost(state) {
    const tier = state.ui.recipe.tier;
    return (V3Store.tierCost && V3Store.tierCost(tier)) || 1;
  }

  function currentRecipeRow(state) {
    const ui = state.ui.recipe || {};
    if (ui.recipeId) {
      return (state.recipes || []).find((r) => r.id === ui.recipeId && r.enabled !== false) || null;
    }
    const plat = ui.platform;
    return (
      (state.recipes || []).find((r) => r.platform === plat && r.enabled !== false) || null
    );
  }

  function assetMarkLabel(a) {
    if (a.ssimFail) return "保真";
    if (a.fail) return "异常";
    return "—";
  }

  function renderAssetTable(assets, selected) {
    return `
      <table class="data-table studio-asset-table">
        <thead>
          <tr>
            <th style="width:36px"></th>
            <th style="width:56px">预览</th>
            <th>文件名</th>
            <th>SKU</th>
            <th style="width:72px">标记</th>
          </tr>
        </thead>
        <tbody>
          ${
            assets.length
              ? assets
                  .map((a) => {
                    const on = selected.has(a.id);
                    const mark = assetMarkLabel(a);
                    return `<tr class="studio-asset-row ${on ? "is-selected" : ""}" data-toggle="${a.id}">
                      <td><input type="checkbox" data-asset-check="${a.id}" ${on ? "checked" : ""} /></td>
                      <td><img class="studio-asset-thumb" src="${a.thumb}" alt="" width="40" height="40" /></td>
                      <td class="mono">${a.name || "—"}</td>
                      <td class="mono">${a.sku || "—"}</td>
                      <td>${
                        mark === "—"
                          ? `<span class="muted">—</span>`
                          : `<span class="pill ${
                              a.fail ? "pill-danger" : "pill-muted"
                            }">${mark}</span>`
                      }</td>
                    </tr>`;
                  })
                  .join("")
              : V3UI.emptyRow
                ? V3UI.emptyRow(5, "素材")
                : `<tr><td colspan="5" class="muted">暂无素材</td></tr>`
          }
        </tbody>
      </table>`;
  }

  function kvRows(rows) {
    return V3UI.reportKvTable ? V3UI.reportKvTable(rows) : "";
  }

  /** 真机样张 EXIF → 扁平键值（无分区标题） */
  function deviceExifFlatRows(device) {
    if (!device) return [];
    const dLabel = V3Store.deviceDisplayName
      ? V3Store.deviceDisplayName(device)
      : device.displayName || device.device_model || device.name;
    const head = [
      ["展示名", dLabel],
      ["品牌", device.device_brand || "—"],
      ["型号", device.device_model || "—"],
      ["样张文件", device.name || "—"],
      ["设备类型", device.device_type || "—"],
      ["发布状态", device.status || "—"],
    ];
    const exif = {
      ...(device.sample_exif || {}),
      Make: (device.sample_exif && device.sample_exif.Make) || device.device_brand,
      Model: (device.sample_exif && device.sample_exif.Model) || device.device_model,
    };
    const groups = V3UI.exifFiveGroupRows
      ? V3UI.exifFiveGroupRows(exif, { hideEmpty: true })
      : [];
    const flat = groups.flatMap((g) => g.rows || []);
    return head.concat(flat);
  }

  /** 预设全量非 AI → 扁平键值（无分区标题） */
  function presetFlatRows(preset) {
    if (!preset) return [];
    if (V3UI.presetNonAiKeys && V3UI.formatPresetValue && V3UI.presetFieldLabel) {
      return V3UI.presetNonAiKeys(preset)
        .filter((k) => {
          const v = preset[k];
          return v != null && v !== "";
        })
        .map((k) => [V3UI.presetFieldLabel(k), V3UI.formatPresetValue(k, preset[k], preset)]);
    }
    return Object.keys(preset)
      .filter((k) => !/^ai_/i.test(k) && preset[k] != null && preset[k] !== "")
      .map((k) => [k, String(preset[k])]);
  }

  /**
   * 生效参数：有配套预设则仅展示预设全量；未选预设则展示真机 EXIF。
   * 单表、不分区。
   */
  function effectiveParamsFlatRows(preset, device) {
    const { artist, copyright } = V3Store.getAccountSettings();
    if (preset) {
      return presetFlatRows({
        ...preset, ...V3Store.getBatchPresetDetails(preset).values, author: artist, copyright,
      });
    }
    return deviceExifFlatRows({
      ...device, sample_exif: { ...device.sample_exif, Artist: artist, Copyright: copyright },
    });
  }

  function openDeviceParamsDialog(state) {
    const id = state.ui.selectedDeviceId;
    if (!id) {
      V3App.toast("请先选择真机指纹", "error");
      return;
    }
    const d = (state.deviceTemplates || []).find((x) => x.id === id);
    if (!d) {
      V3App.toast("真机不存在", "error");
      return;
    }
    const preset = V3Store.getActiveCompanionPreset();
    if (state.ui.cameraPresetId && !preset) {
      V3App.toast("所选配套预设已不可用，请重新选择", "error");
      return;
    }
    const hasPreset = !!preset;
    const rows = effectiveParamsFlatRows(preset, d);
    V3UI.openDialog({
      title: hasPreset ? "生效参数 · 配套预设" : "生效参数 · 真机样张 EXIF",
      theme: "dark",
      bodyHtml: `
        <p class="muted" style="margin:0 0 10px;font-size:12px">${
          hasPreset ? "以下参数包含已选预设、本批修改和账号署名设置。" : "以下参数来自真机样张和账号署名设置。"
        }</p>
        ${rows.length ? kvRows(rows) : `<p class="muted" style="margin:0">暂无参数</p>`}
        <div class="modal-actions">
          <button type="button" class="btn" data-dialog-close>关闭</button>
        </div>`,
    });
  }

  function bindLabel(state) {
    const id = state.ui.selectedDeviceId;
    if (!id) return "未选择";
    const d = (state.deviceTemplates || []).find((x) => x.id === id);
    if (!d) return id;
    return V3Store.deviceDisplayName ? V3Store.deviceDisplayName(d) : d.displayName || d.device_model || d.name;
  }

  function companionLabel(state) {
    const p = V3Store.getActiveCompanionPreset();
    if (!p) return state.ui.cameraPresetId ? "所选配套预设已不可用" : "样张派生参数";
    const peers =
      state.ui.selectedDeviceId && V3Store.listCompanionPresetsForDevice
        ? V3Store.listCompanionPresetsForDevice(state.ui.selectedDeviceId)
        : [];
    return V3Store.presetDisplayName
      ? V3Store.presetDisplayName(p, peers)
      : p.name || `#${state.ui.cameraPresetId}`;
  }

  function renderImportPanel(assets, selected, limit) {
    if (assets.length === 0) {
      return `
        <div class="empty-hero empty-hero-solo">
          <div class="dropzone" id="dropzone" tabindex="0">
            <div class="dropzone-title">导入商品图</div>
            <p class="dropzone-desc">支持本地上传、批量 URL 或通过 API 拉取</p>
            <div class="filter-tabs page-tabs" style="margin:12px 0">
              <button type="button" class="filter-tab ${importMode === "local" ? "active" : ""}" data-import-mode="local">本地上传</button>
              <button type="button" class="filter-tab ${importMode === "url" ? "active" : ""}" data-import-mode="url">导入图片 URL</button>
              <button type="button" class="filter-tab ${importMode === "api" ? "active" : ""}" data-import-mode="api">通过 API 拉取</button>
            </div>
            ${
              importMode === "local"
                ? `<div class="dropzone-actions">
                    <label class="btn btn-primary btn-sm" style="cursor:pointer">
                      选择文件
                      <input id="file-input" type="file" accept="image/*,.jpg,.jpeg,.png,.webp" multiple hidden />
                    </label>
                  </div>
                  <p class="muted">可将文件拖拽到此处</p>`
                : importMode === "url"
                  ? `<div class="field" style="text-align:left">
                      <label>图片 URL（每行一条，最多 100 条）</label>
                      <textarea id="url-batch" class="url-batch-input" rows="3" placeholder="https://cdn.example.com/a.jpg&#10;https://cdn.example.com/b.jpg">${urlDraft.replace(/</g, "")}</textarea>
                      <button class="btn btn-primary btn-sm" type="button" data-action="ingest-url-batch" style="margin-top:8px">导入 URL</button>
                    </div>`
                  : renderExternalPullPanel({ idPrefix: "" })
            }
          </div>
        </div>`;
    }
    return `
      <div class="studio-canvas-tools">
        <span class="sim-note">已导入 ${assets.length} · 已选 ${selected.size} · 上限 ${limit}/批</span>
        <div class="spacer"></div>
        <label class="btn btn-sm" style="cursor:pointer">
          本地添加
          <input id="file-input" type="file" accept="image/*,.jpg,.jpeg,.png,.webp" multiple hidden />
        </label>
        <button class="btn btn-sm" type="button" data-action="show-url">导入 URL</button>
        <button class="btn btn-sm" type="button" data-action="show-api">API 拉取</button>
        <button class="btn btn-sm btn-ghost studio-clear-btn" type="button" data-action="clear">清空</button>
      </div>
      ${renderAssetTable(assets, selected)}`;
  }

  function renderStepProgress(step, hasAssets) {
    if (!hasAssets) {
      return `<div class="studio-flow-hint">先导入商品图，再选择平台规格、真机和引擎档位</div>`;
    }
    if (step <= 0) {
      return `<div class="studio-flow-hint">确认素材后，依次选择平台规格、真机和引擎档位</div>`;
    }
    return `<div class="workflow-steps" role="navigation" aria-label="工作流步骤">
      ${STEPS.map((s) => {
        const cls =
          s.n === step ? "is-current" : s.n < step ? "is-done" : "is-todo";
        const clickable = s.n < step ? `data-goto-step="${s.n}"` : "";
        return `<button type="button" class="workflow-step ${cls}" title="${s.title}" ${clickable} ${
          s.n > step ? "disabled" : ""
        }>
          <span class="wf-dot">${s.n}</span>
          <span class="wf-label">${s.short}</span>
        </button>`;
      }).join("")}
    </div>`;
  }

  function renderCart(state, step, unit, avail, cost, selectedSize, assetsLen, overLimit) {
    const recipe = state.ui.recipe || {};
    const row = currentRecipeRow(state);
    const plat = PLATFORM_TILES.find((t) => t.platform === recipe.platform);
    const platLabel = row ? row.name : plat ? plat.label : recipe.platform || "未选";
    const hasAssets = assetsLen > 0;
    const inPreview = hasAssets && step <= 0;
    const settings = step === MAX_STEP ? V3Store.getAccountSettings() : null;
    return `
      <div class="studio-cart-inner">
        <h3 class="studio-cart-title">已选摘要</h3>
        <dl class="studio-cart-kv">
          <div><dt>平台规格</dt><dd>${platLabel}</dd></div>
          <div><dt>引擎档位</dt><dd>${recipe.tier || "未选"}</dd></div>
          <div><dt>真机</dt><dd>${bindLabel(state)}</dd></div>
          <div><dt>配套预设</dt><dd>${V3UI.escapeHtml(companionLabel(state))}</dd></div>
          <div><dt>已选张数</dt><dd>${selectedSize} / ${assetsLen}</dd></div>
          <div><dt>单价</dt><dd>${unit} 积分</dd></div>
          <div><dt>预计冻结积分</dt><dd>${cost} 积分</dd></div>
          <div><dt>可用积分</dt><dd>${avail}</dd></div>
        </dl>
        ${
          step >= 2
            ? `<div style="margin:8px 0 0">
                <button type="button" class="btn btn-sm" id="studio-view-params" ${
                  state.ui.selectedDeviceId ? "" : "disabled"
                } style="width:100%">查看完整参数</button>
              </div>`
            : ""
        }
        ${overLimit ? `<div class="form-banner error" style="margin:8px 0">超出单批上限</div>` : ""}
        ${settings && cost > avail ? `<div class="form-banner error studio-cart-warning">
          <div>可用积分不足，还需 ${cost - avail} 积分</div>
          <div class="toolbar">
            <button class="btn btn-sm" type="button" data-action="trim-to-avail">减至可负担张数</button>
            <button class="btn btn-sm btn-primary" type="button" data-action="billing">前往充值</button>
          </div>
        </div>` : ""}
        ${settings && (!settings.artist || !settings.copyright) ? `<div class="studio-settings-reminders">
          ${settings.artist ? "" : '<p>未填写作者，可在<a href="#/settings">全局设置</a>补填。</p>'}
          ${settings.copyright ? "" : '<p>未填写版权声明，可在<a href="#/settings">全局设置</a>补填。</p>'}
        </div>` : ""}
        <div class="studio-cart-actions">
          ${
            !hasAssets
              ? `<button class="btn btn-primary" type="button" disabled style="width:100%">请先导入图片</button>`
              : inPreview
                ? `<button class="btn btn-primary" type="button" data-action="step-next" style="width:100%" ${
                    selectedSize ? "" : "disabled"
                  }>下一步</button>`
                : `<button class="btn" type="button" data-action="step-prev">上一步</button>
                   ${
                     step < MAX_STEP
                       ? `<button class="btn btn-primary" type="button" data-action="step-next" style="flex:1">下一步</button>`
                       : `<button class="btn btn-primary" type="button" data-action="submit" style="flex:1" ${
                           selectedSize && !overLimit && state.ui.selectedDeviceId ? "" : "disabled"
                         }>提交处理</button>`
                   }`
          }
        </div>
      </div>`;
  }

  function listStudioRecipes(state) {
    let list = (state.recipes || []).filter((r) => r.enabled !== false);
    if (recipeFilter.platform) {
      list = list.filter((r) => r.platform === recipeFilter.platform);
    }
    if (recipeFilter.q) {
      const q = recipeFilter.q.toLowerCase();
      list = list.filter((r) =>
        `${r.name || ""} ${r.platform || ""} ${r.targetSize || ""}`.toLowerCase().includes(q)
      );
    }
    return list;
  }

  function renderRecipePickList(state) {
    const all = listStudioRecipes(state);
    const total = all.length;
    const pages = Math.max(1, Math.ceil(total / RECIPE_PAGE_SIZE));
    if (recipePage > pages) recipePage = pages;
    if (recipePage < 1) recipePage = 1;
    const start = (recipePage - 1) * RECIPE_PAGE_SIZE;
    const slice = all.slice(start, start + RECIPE_PAGE_SIZE);
    const curPlat = (state.ui.recipe || {}).platform;
    const curRow = currentRecipeRow(state);
    const platforms = [...new Set((state.recipes || []).map((r) => r.platform).filter(Boolean))];
    return `
      <div class="toolbar" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">
        <input id="studio-recipe-q" class="search-fixed" type="search" placeholder="搜索名称 / 平台" value="${(recipeFilter.q || "").replace(/"/g, "&quot;")}" />
        <select id="studio-recipe-plat">
          <option value="">全部平台</option>
          ${platforms
            .map(
              (p) =>
                `<option value="${p}" ${recipeFilter.platform === p ? "selected" : ""}>${p}</option>`
            )
            .join("")}
        </select>
        <button type="button" class="btn btn-sm" id="studio-recipe-search">筛选</button>
      </div>
      <table class="data-table studio-recipe-table">
        <thead>
          <tr>
            <th style="width:36px">选</th>
            <th>平台</th>
            <th>规格名称</th>
            <th>纯白底</th>
            <th>目标尺寸</th>
            <th>体积上限</th>
          </tr>
        </thead>
        <tbody>
          ${
            slice.length
              ? slice
                  .map((r) => {
                    const active = curRow && curRow.id === r.id;
                    const white =
                      r.pureWhiteBg === true ? "是" : r.pureWhiteBg === false ? "否" : "—";
                    const extra = [r.subjectRatio, r.constraints].filter(Boolean).join("；");
                    return `<tr class="studio-recipe-row ${active ? "is-selected" : ""}" data-recipe-id="${r.id}" data-platform="${r.platform}" style="cursor:pointer">
                      <td><input type="radio" name="studio-recipe-pick" ${active ? "checked" : ""} /></td>
                      <td>${r.platform || "—"}</td>
                      <td>${r.name || "—"}${
                        extra
                          ? `<div class="muted" style="font-size:11px;margin-top:2px">${extra}</div>`
                          : ""
                      }</td>
                      <td>${white}</td>
                      <td class="mono">${r.targetSize || "—"}</td>
                      <td class="mono">${r.maxFileSizeMb != null ? `${r.maxFileSizeMb} MB` : "—"}</td>
                    </tr>`;
                  })
                  .join("")
              : V3UI.emptyRow
                ? V3UI.emptyRow(6, "平台规格")
                : `<tr><td colspan="6" class="muted">无匹配规格</td></tr>`
          }
        </tbody>
      </table>
      ${
        pages > 1
          ? `<div class="toolbar" style="margin-top:10px;justify-content:center;gap:8px">
              <button type="button" class="btn btn-sm" data-recipe-page="prev" ${recipePage <= 1 ? "disabled" : ""}>上一页</button>
              <span class="muted" style="font-size:12px">${recipePage} / ${pages} · 共 ${total}</span>
              <button type="button" class="btn btn-sm" data-recipe-page="next" ${recipePage >= pages ? "disabled" : ""}>下一页</button>
            </div>`
          : total
            ? `<p class="muted" style="margin-top:8px;font-size:12px">共 ${total} 条</p>`
            : ""
      }
      ${!curPlat ? `<div class="form-banner error" style="margin-top:10px">请选择一条平台规格</div>` : ""}`;
  }

  function renderPresetOverrides(preset) {
    const { values, ip, message, status, isoError } = V3Store.getBatchPresetDetails(preset);
    const { dictionaryValues } = global.V3PresetFormOptions;
    const whiteBalanceOptions = dictionaryValues("white_balance");
    const currentWhiteBalance = String(values.white_balance);
    const input = (key, label, attributes = "") => `<div class="field">
      <label for="studio-${key}">${label}</label>
      <input id="studio-${key}" data-preset-override="${key}" value="${V3UI.escapeHtml(values[key])}" ${attributes} />
    </div>`;
    return `<section class="studio-preset-section" aria-label="本批预设参数">
      <div class="section-title-with-help">本批预设参数
        ${V3UI.helpBtn("studio-preset-help", "白平衡、ISO 和 GPS 默认使用所选预设的值。需要为这批图片调整时，可以在这里填写。留空的参数沿用预设，填写的内容只用于这批图片。", "本批预设参数说明")}
      </div>
      <div class="studio-preset-fields">
      <div class="field">
        <label for="studio-white_balance">白平衡</label>
        <select id="studio-white_balance" data-preset-override="white_balance">
          <option value="">沿用预设</option>
          ${currentWhiteBalance && !whiteBalanceOptions.includes(currentWhiteBalance) ? `<option value="${V3UI.escapeHtml(currentWhiteBalance)}" selected disabled>${V3UI.escapeHtml(currentWhiteBalance)}</option>` : ""}
          ${whiteBalanceOptions.map((value) => `<option value="${V3UI.escapeHtml(value)}"${value === currentWhiteBalance ? " selected" : ""}>${V3UI.escapeHtml(value)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="studio-iso">ISO</label>
        <input id="studio-iso" data-preset-override="iso" type="text" inputmode="numeric"
          value="${V3UI.escapeHtml(values.iso)}" autocomplete="off" list="studio-iso-options"
          aria-describedby="studio-iso-error" ${isoError ? 'aria-invalid="true"' : ""} />
        <datalist id="studio-iso-options">${dictionaryValues("iso").map((value) => `<option value="${value}"></option>`).join("")}</datalist>
        <small id="studio-iso-error" role="status">${V3UI.escapeHtml(isoError)}</small>
      </div>
      <fieldset class="studio-gps-fields">
        <legend>GPS</legend>
        <div class="field">
          <label for="studio-gps-ip">IP 地址</label>
          <input id="studio-gps-ip" type="text" value="${V3UI.escapeHtml(ip)}" autocomplete="off" spellcheck="false" maxlength="45" aria-describedby="studio-gps-status" />
          <small id="studio-gps-status" role="status" data-status="${status}">${V3UI.escapeHtml(message)}</small>
        </div>
        <div class="studio-gps-coordinates">
          ${input("gps_longitude", "经度", 'type="number" min="-180" max="180" step="any"')}
          ${input("gps_latitude", "纬度", 'type="number" min="-90" max="90" step="any"')}
          ${input("gps_altitude", "海拔（米）", 'type="number" step="any"')}
        </div>
      </fieldset>
      </div>
    </section>`;
  }

  function renderDeviceStep(state) {
    const row = currentRecipeRow(state);
    const allowed =
      row && V3Store.listAllowedDevicesForRecipe
        ? V3Store.listAllowedDevicesForRecipe(row.id)
        : [];
    const companions =
      state.ui.selectedDeviceId && V3Store.listCompanionPresetsForDevice
        ? V3Store.listCompanionPresetsForDevice(state.ui.selectedDeviceId)
        : [];
    const preset = V3Store.getActiveCompanionPreset();
    if (!row) {
      return `<div class="form-banner error">请先在上一步选择平台规格</div>`;
    }
    if (!allowed.length) {
      return `<div class="form-banner error">该规格未配置允许真机，无法继续。请联系运营配置后重试。</div>`;
    }
    return `
      <div class="field">
        <label for="studio-device">真机指纹 <span class="req">*</span></label>
        <select id="studio-device">
          <option value="">请选择真机</option>
          ${allowed
            .map((d) => {
              const label = V3Store.deviceDisplayName
                ? V3Store.deviceDisplayName(d)
                : d.displayName || d.device_model || d.name;
              return `<option value="${d.id}" ${
                state.ui.selectedDeviceId === d.id ? "selected" : ""
              }>${V3UI.escapeHtml(label)}</option>`;
            })
            .join("")}
        </select>
      </div>
      <div class="field">
        <label for="studio-companion">配套预设</label>
        <select id="studio-companion" ${state.ui.selectedDeviceId ? "" : "disabled"}>
          ${state.ui.cameraPresetId && !preset
            ? '<option value="" selected disabled>所选配套预设已不可用，请重新选择</option>'
            : ""}
          <option value="">${
            state.ui.selectedDeviceId
              ? companions.length
                ? "使用样张派生 / 不指定"
                : "无已配置配套 · 将使用样张派生"
              : "请先选择真机"
          }</option>
          ${companions
            .map((p) => {
              const label = V3Store.presetDisplayName
                ? V3Store.presetDisplayName(p, companions)
                : p.name || `#${p.id}`;
              return `<option value="${p.id}" ${
                String(preset?.id) === String(p.id) ? "selected" : ""
              }>${V3UI.escapeHtml(label)}</option>`;
            })
            .join("")}
        </select>
      </div>
      ${preset ? renderPresetOverrides(preset) : ""}`;
  }

  function renderStepBody(state, step) {
    const recipe = state.ui.recipe;
    const tierCard = (tier, label, costLabel, benefits) => {
      const active = recipe.tier === tier;
      return `<div class="recipe-opt tier-opt ${active ? "active" : ""}">
        <button type="button" class="tier-opt-heading" data-tier="${tier}" aria-pressed="${active}" aria-describedby="tier-benefits-${tier}">
          <span class="plat">${label}</span>
          <span class="tier">${costLabel}</span>
        </button>
        <ul id="tier-benefits-${tier}">${benefits.map((benefit) => `<li>${benefit}</li>`).join("")}</ul>
      </div>`;
    };

    if (step === 1) {
      return `
        <h3>平台规格</h3>
        <p class="muted step-lead">选择目标销售平台规格。</p>
        ${renderRecipePickList(state)}`;
    }
    if (step === 2) {
      return `
        <h3>真机指纹</h3>
        ${renderDeviceStep(state)}`;
    }
    const costs = V3Store.TIER_COST || {};
    return `
        <h3>引擎档位</h3>
        <p class="muted step-lead">按效果与积分成本选择处理档位。</p>
        <div class="tier-grid tier-grid-desc">
          ${tierCard(
            "standard",
            "Standard",
            `${costs.standard || 1} 积分/张`,
            ["适合日常上架和批量出图", "L1 未通过可免费重做一次，仍未通过退回本张积分"]
          )}
          ${tierCard(
            "pro",
            "Pro",
            `${costs.pro || 3} 积分/张`,
            ["适合对画质更敏感的商品主图和详情图", "提供高保真处理及保真复核"]
          )}
          ${tierCard(
            "max",
            "MAX",
            `${costs.max || 5} 积分/张`,
            ["适合高客单商品和验真留档", "提供外部双盲验真及分层报告"]
          )}
        </div>`;
  }

  function renderAssetStrip(assets, selected, limit) {
    return `
      <div class="studio-asset-strip">
        <div class="studio-canvas-tools">
          <span class="sim-note">已导入 ${assets.length} · 已选 ${selected.size} · 上限 ${limit}/批</span>
          <div class="spacer"></div>
          <label class="btn btn-sm" style="cursor:pointer">
            本地添加
            <input id="file-input" type="file" accept="image/*,.jpg,.jpeg,.png,.webp" multiple hidden />
          </label>
          <button class="btn btn-sm" type="button" data-action="show-url">导入 URL</button>
          <button class="btn btn-sm" type="button" data-action="show-api">API 拉取</button>
          <button class="btn btn-sm btn-ghost studio-clear-btn" type="button" data-action="clear">清空</button>
        </div>
        ${renderAssetTable(assets, selected)}
      </div>`;
  }

  function render(root) {
    if (V3Store.ensureFullDemo) V3Store.ensureFullDemo(V3Store.getState());
    const state = V3Store.getState();

    const assets = state.assets;
    const selected = new Set(state.ui.selectedAssetIds);
    const unit = unitCost(state);
    const avail = V3Store.availableCredits();
    const cost = selected.size * unit;
    const limit = (V3Store.batchLimitForState && V3Store.batchLimitForState(state)) || 200;
    const overLimit = selected.size > limit;
    const hasAssets = assets.length > 0;
    let step = Number(state.ui.workflowStep);
    if (!Number.isFinite(step)) step = hasAssets ? 0 : 0;
    if (hasAssets && step > MAX_STEP) step = MAX_STEP;
    if (!hasAssets) step = 0;
    const inPreview = hasAssets && step <= 0;

    root.innerHTML = `
      <div class="studio-layout studio-layout-v3">
        <header class="studio-flow-bar">
          ${renderStepProgress(step, hasAssets)}
        </header>
        <section class="studio-main-pane">
          <div class="studio-canvas-body">
            ${
              !hasAssets
                ? renderImportPanel(assets, selected, limit)
                : inPreview
                  ? renderAssetStrip(assets, selected, limit)
                  : `<div class="studio-step-panel drawer-section">
                       ${renderStepBody(state, step)}
                     </div>`
            }
          </div>
        </section>
        <aside class="studio-cart">
          ${renderCart(state, step, unit, avail, cost, selected.size, assets.length, overLimit)}
        </aside>
      </div>
      ${
        lockedModal
          ? `<div class="modal-backdrop" data-close-modal>
              <div class="modal">
                <h3>${lockedModal.title}</h3>
                <p>${lockedModal.message}</p>
                <div class="modal-actions">
                  <button class="btn btn-primary" type="button" data-close-modal>知道了</button>
                </div>
              </div>
            </div>`
          : ""
      }
      ${
        creditModal
          ? `<div class="modal-backdrop" data-close-credit>
              <div class="modal">
                <h3>可用积分不足</h3>
                <p>可用 ${creditModal.available} · 需要 ${creditModal.needed} · 还需 ${creditModal.shortfall}</p>
                <div class="modal-actions">
                  <button class="btn" type="button" data-action="trim-modal">减张</button>
                  <button class="btn btn-primary" type="button" data-action="billing">前往充值</button>
                </div>
              </div>
            </div>`
          : ""
      }`;

    bindStudio(root);
    V3UI.bindHelpTips(root);
    V3UI.bindThumbLightbox(root);
  }

  function bindDropAndFiles(root) {
    const dz = root.querySelector("#dropzone");
    const fileInput = root.querySelector("#file-input");
    const urlBatch = root.querySelector("#url-batch");
    if (urlBatch) {
      const fitUrlBatch = () => {
        urlDraft = urlBatch.value;
        urlBatch.style.height = "auto";
        const cs = getComputedStyle(urlBatch);
        const line = parseFloat(cs.lineHeight) || 22;
        const pad =
          (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
        const maxH = line * 10 + pad;
        const next = Math.min(urlBatch.scrollHeight, maxH);
        urlBatch.style.height = `${Math.max(next, line * 3 + pad)}px`;
        urlBatch.classList.toggle("is-scrollable", urlBatch.scrollHeight > maxH + 1);
      };
      urlBatch.addEventListener("input", fitUrlBatch);
      fitUrlBatch();
    }
    bindExternalForm(root, "");

    const handleFiles = (fileList) => {
      const names = Array.from(fileList || []).map((f) => f.name);
      const r = V3Store.ingestSimulatedFiles(names);
      if (!r.ok) V3App.toast(r.message, "error");
      else V3App.toast(`已导入 ${r.added} 张`, "ok");
    };
    if (fileInput) {
      fileInput.addEventListener("change", () => {
        handleFiles(fileInput.files);
        fileInput.value = "";
      });
    }
    if (dz) {
      ["dragenter", "dragover"].forEach((ev) =>
        dz.addEventListener(ev, (e) => {
          e.preventDefault();
          dz.classList.add("dragover");
        })
      );
      ["dragleave", "drop"].forEach((ev) =>
        dz.addEventListener(ev, (e) => {
          e.preventDefault();
          dz.classList.remove("dragover");
        })
      );
      dz.addEventListener("drop", (e) => handleFiles(e.dataTransfer.files));
    }
  }

  function bindStudio(root) {
    bindDropAndFiles(root);
    const isoInput = root.querySelector("#studio-iso");
    const isoError = root.querySelector("#studio-iso-error");
    isoInput?.addEventListener("input", () => {
      const message = global.V3PresetFormOptions.validateIsoOverride(isoInput.value);
      isoError.textContent = message;
      if (message) isoInput.setAttribute("aria-invalid", "true");
      else isoInput.removeAttribute("aria-invalid");
    });
    const focusInvalidIso = () => {
      if (isoInput?.getAttribute("aria-invalid") !== "true") return false;
      isoInput.focus();
      return true;
    };
    root.querySelectorAll("[data-import-mode]").forEach((el) => {
      el.onclick = () => {
        importMode = el.getAttribute("data-import-mode");
        global.V3App.render();
      };
    });
    root.querySelectorAll("tr[data-toggle]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target && e.target.closest("input[data-asset-check]")) return;
        V3Store.toggleAsset(el.getAttribute("data-toggle"));
      });
    });
    root.querySelectorAll("input[data-asset-check]").forEach((el) => {
      el.addEventListener("click", (e) => e.stopPropagation());
      el.addEventListener("change", () =>
        V3Store.toggleAsset(el.getAttribute("data-asset-check"))
      );
    });
    root.querySelectorAll("[data-goto-step]").forEach((el) => {
      el.addEventListener("click", () => {
        const n = Number(el.getAttribute("data-goto-step"));
        if (n === MAX_STEP && focusInvalidIso()) return;
        if (n >= 0) V3Store.setWorkflowStep(n);
      });
    });
    const applyRecipePick = (plat, recipeId) => {
      V3Store.setPlatform(plat, recipeId || null);
      if (V3Store.applyPlatformFingerprintBinding) V3Store.applyPlatformFingerprintBinding(plat);
      V3App.toast("已选择平台规格", "ok");
    };
    root.querySelectorAll("tr[data-recipe-id]").forEach((el) => {
      el.addEventListener("click", () =>
        applyRecipePick(el.getAttribute("data-platform"), el.getAttribute("data-recipe-id"))
      );
    });
    const viewParams = root.querySelector("#studio-view-params");
    if (viewParams) {
      viewParams.onclick = () => openDeviceParamsDialog(V3Store.getState());
    }
    const rq = root.querySelector("#studio-recipe-q");
    const rp = root.querySelector("#studio-recipe-plat");
    const rs = root.querySelector("#studio-recipe-search");
    const applyRecipeFilter = () => {
      recipeFilter = {
        q: (rq && rq.value) || "",
        platform: (rp && rp.value) || "",
      };
      recipePage = 1;
      global.V3App.render();
    };
    if (rs) rs.onclick = applyRecipeFilter;
    if (rp) rp.onchange = applyRecipeFilter;
    if (rq) {
      rq.addEventListener("keydown", (e) => {
        if (e.key === "Enter") applyRecipeFilter();
      });
    }
    root.querySelectorAll("[data-recipe-page]").forEach((el) => {
      el.onclick = () => {
        if (el.disabled) return;
        const dir = el.getAttribute("data-recipe-page");
        recipePage += dir === "next" ? 1 : -1;
        global.V3App.render();
      };
    });
    root.querySelectorAll("[data-tier]").forEach((el) => {
      el.addEventListener("click", () => V3Store.setTier(el.getAttribute("data-tier")));
    });

    const deviceSel = root.querySelector("#studio-device");
    if (deviceSel) {
      deviceSel.addEventListener("change", () => {
        const r = V3Store.setSelectedDevice
          ? V3Store.setSelectedDevice(deviceSel.value || null)
          : V3Store.setSelectedDeviceId(deviceSel.value || null);
        if (r && !r.ok) V3App.toast(V3UI.userError(r) || r.message, "error");
      });
    }
    const companionSel = root.querySelector("#studio-companion");
    if (companionSel) {
      companionSel.addEventListener("change", () => {
        const r = V3Store.setCompanionPresetSelection
          ? V3Store.setCompanionPresetSelection(companionSel.value || null)
          : { ok: false, message: "不支持" };
        if (!r.ok) V3App.toast(V3UI.userError(r) || r.message, "error");
      });
    }
    const overrideInputs = [...root.querySelectorAll("[data-preset-override]")];
    for (const input of overrideInputs) {
      input.addEventListener("input", () => V3Store.setBatchPresetOverride(input.dataset.presetOverride, input.value));
    }
    const gpsIp = root.querySelector("#studio-gps-ip");
    if (gpsIp) {
      const status = root.querySelector("#studio-gps-status");
      gpsIp.addEventListener("input", () => {
        const found = V3Store.lookupPresetIp(gpsIp.value);
        const next = V3Store.getBatchPresetDetails(V3Store.getActiveCompanionPreset());
        status.textContent = next.message;
        status.dataset.status = next.status;
        if (found) {
          for (const input of overrideInputs.filter((field) => field.dataset.presetOverride.startsWith("gps_"))) {
            input.value = next.values[input.dataset.presetOverride];
          }
        }
      });
    }

    const runAction = (action) => {
      if (action === "clear") {
        V3UI.confirmAction({
          title: "清空画布",
          message: "将清空画布中的全部素材与选择，此操作不可恢复。",
          confirmText: "清空",
          danger: true,
          theme: "dark",
          onConfirm: () => {
            const r = V3Store.clearAssets();
            if (!r.ok) V3App.toast(r.message, "error");
            else V3App.toast("已清空", "ok");
          },
        });
      } else if (action === "ingest-url-batch") {
        const ta = root.querySelector("#url-batch");
        const r = V3Store.ingestUrlBatch(ta ? ta.value : urlDraft);
        V3App.toast(r.message || (r.ok ? "已导入" : "导入失败"), r.ok ? "ok" : "error");
        if (r.ok) urlDraft = "";
      } else if (action === "ingest-api") {
        doExternalPull(root, "");
      } else if (action === "test-ext-api") {
        doExternalTest(root, "");
      } else if (action === "show-url") {
        importMode = "url";
        V3UI.openFormDialog({
          title: "导入图片 URL",
          confirmText: "导入",
          theme: "dark",
          fields: [
            {
              name: "urls",
              label: "URL 列表（每行一条，最多 100）",
              type: "textarea",
              value: "",
              placeholder: "https://cdn.example.com/a.jpg",
            },
          ],
          onSubmit: (values) => {
            const r = V3Store.ingestUrlBatch(values.urls);
            V3App.toast(r.message || (r.ok ? "已导入" : "导入失败"), r.ok ? "ok" : "error");
          },
        });
      } else if (action === "show-api") {
        V3UI.openDialog({
          title: "通过 API 拉取图片",
          theme: "dark",
          bodyHtml: `${renderExternalPullPanel({ idPrefix: "dlg-", submitAction: false })}
            <div class="modal-actions">
              <button type="button" class="btn" data-dialog-close>取消</button>
            </div>`,
          onMount: (body) => {
            bindExternalForm(body, "dlg-");
            if (V3UI.bindHelpTips) V3UI.bindHelpTips(body);
            const pull = body.querySelector("#dlg-ext-pull");
            const test = body.querySelector("#dlg-ext-test");
            if (pull) {
              pull.onclick = () => {
                const r = doExternalPull(body, "dlg-");
                if (r.ok) V3UI.closeDialog();
              };
            }
            if (test) test.onclick = () => doExternalTest(body, "dlg-");
          },
        });
      } else if (action === "billing") {
        creditModal = null;
        location.hash = "#/billing";
      } else if (action === "step-prev") {
        const cur = Number(V3Store.getState().ui.workflowStep) || 0;
        V3Store.setWorkflowStep(Math.max(0, cur - 1));
      } else if (action === "step-next") {
        const st = V3Store.getState();
        const cur = Number(st.ui.workflowStep);
        const base = Number.isFinite(cur) ? cur : 0;
        if (base === 1) {
          if (!currentRecipeRow(st)) {
            V3App.toast("请选择启用的平台规格", "error");
            return;
          }
        }
        if (base === 2) {
          const row = currentRecipeRow(st);
          const allowed =
            row && V3Store.listAllowedDevicesForRecipe
              ? V3Store.listAllowedDevicesForRecipe(row.id)
              : [];
          if (!allowed.length) {
            V3App.toast("该规格未配置允许真机，无法继续", "error");
            return;
          }
          if (!st.ui.selectedDeviceId) {
            V3App.toast("请先选择真机指纹", "error");
            return;
          }
          if (focusInvalidIso()) return;
        }
        V3Store.setWorkflowStep(Math.min(MAX_STEP, base + 1));
      } else if (action === "trim-to-avail" || action === "trim-modal") {
        const st = V3Store.getState();
        const u = unitCost(st);
        const a = V3Store.availableCredits();
        const maxN = u > 0 ? Math.floor(a / u) : 0;
        const ids = (st.ui.selectedAssetIds || []).slice(0, maxN);
        V3Store.setSelectedAssets(ids);
        creditModal = null;
        V3App.toast(`已减至 ${ids.length} 张`, "ok");
      } else if (action === "submit") {
        if (!V3Store.getState().ui.selectedDeviceId) {
          V3App.toast("请先选择真机指纹", "error");
          return;
        }
        const r = V3Store.createBatch();
        if (!r.ok) {
          if (r.code === "ERR_INSUFFICIENT_CREDITS") {
            creditModal = {
              available: r.available,
              needed: r.needed,
              shortfall: r.shortfall,
            };
            global.V3App.render();
            return;
          }
          V3App.toast(V3UI.userError(r) || r.message || "提交失败", "error");
          return;
        }
        V3MockEngine.start(r.batchId);
        location.hash = `#/batch/${r.batchId}`;
      }
    };

    root.querySelectorAll("[data-action]").forEach((el) => {
      el.addEventListener("click", () => runAction(el.getAttribute("data-action")));
    });
    root.querySelectorAll("[data-close-modal]").forEach((el) => {
      el.onclick = () => {
        lockedModal = null;
        global.V3App.render();
      };
    });
    root.querySelectorAll("[data-close-credit]").forEach((el) => {
      el.onclick = (e) => {
        if (e.target.hasAttribute("data-close-credit")) {
          creditModal = null;
          global.V3App.render();
        }
      };
    });
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.studio = { render };
})(window);
