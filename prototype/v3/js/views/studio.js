/**
 * 工作台：预览态 → 配置步骤（平台 → 真机/配套/拍摄日期 → 引擎 → 提交）。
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

  /** step 0 = 预览；1–4 = 平台 / 真机 / 引擎 / 提交 */
  const STEPS = [
    { n: 1, title: "平台规格", short: "平台" },
    { n: 2, title: "真机与时间", short: "真机" },
    { n: 3, title: "引擎档位", short: "引擎" },
    { n: 4, title: "命名 / 提交", short: "提交" },
  ];
  const MAX_STEP = 4;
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
    const plat = (state.ui.recipe || {}).platform;
    return (
      (state.recipes || []).find((r) => r.platform === plat && r.enabled !== false) ||
      (state.recipes || []).find((r) => r.platform === plat) ||
      null
    );
  }

  function bindLabel(state) {
    const id = state.ui.selectedDeviceId;
    if (!id) return "未选择";
    const d = (state.deviceTemplates || []).find((x) => x.id === id);
    if (!d) return id;
    return V3Store.deviceDisplayName ? V3Store.deviceDisplayName(d) : d.displayName || d.device_model || d.name;
  }

  function companionLabel(state) {
    const p = state.ui.cameraPreset;
    if (!p) return "样张派生参数";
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
      <div class="asset-grid">
        ${assets
          .map(
            (a) => `
          <div class="asset-card ${selected.has(a.id) ? "selected" : ""} ${a.fail || a.l1Fail ? "corrupt" : ""}" data-toggle="${a.id}">
            <img class="thumb" src="${a.thumb}" alt="${a.name}" />
            <div class="meta">
              <div class="name">${a.name}</div>
              <div class="sku">${a.sku}${a.l1Fail ? " · 质检样张" : a.ssimFail ? " · 保真样张" : a.fail ? " · 异常样张" : ""}</div>
            </div>
          </div>`
          )
          .join("")}
      </div>`;
  }

  function renderStepProgress(step, hasAssets) {
    if (!hasAssets) {
      return `<div class="studio-flow-hint">导入商品图后，确认图片再进入平台 → 真机 → 引擎 → 提交</div>`;
    }
    if (step <= 0) {
      return `<div class="studio-flow-hint">确认图片后点击「下一步」进入配置（平台 → 真机 → 引擎 → 提交）</div>`;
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
    return `
      <div class="studio-cart-inner">
        <h3 class="studio-cart-title">已选摘要</h3>
        <dl class="studio-cart-kv">
          <div><dt>平台规格</dt><dd>${platLabel}</dd></div>
          <div><dt>引擎档位</dt><dd>${recipe.tier || "未选"}</dd></div>
          <div><dt>真机</dt><dd>${bindLabel(state)}</dd></div>
          <div><dt>配套预设</dt><dd>${companionLabel(state)}</dd></div>
          <div><dt>拍摄日期</dt><dd>${
            (V3Store.getCaptureDate && V3Store.getCaptureDate()) || state.ui.captureDate || "未选择"
          }</dd></div>
          <div><dt>已选张数</dt><dd>${selectedSize} / ${assetsLen}</dd></div>
          <div><dt>单价</dt><dd>${unit} 积分</dd></div>
          <div><dt>本批预估</dt><dd>${cost} 积分</dd></div>
          <div><dt>可用积分</dt><dd>${avail}</dd></div>
        </dl>
        ${overLimit ? `<div class="form-banner error" style="margin:8px 0">超出单批上限</div>` : ""}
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
                         }>提交本批</button>`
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
        <input id="studio-recipe-q" type="search" placeholder="搜索名称 / 平台" value="${(recipeFilter.q || "").replace(/"/g, "&quot;")}" style="min-width:160px;flex:1" />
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
      <div class="platform-recipe-grid">
        ${
          slice.length
            ? slice
                .map((r) => {
                  const active = curRow && curRow.id === r.id;
                  const tile = PLATFORM_TILES.find((t) => t.platform === r.platform);
                  return `<button type="button" class="platform-recipe-card ${active ? "active" : ""}" data-recipe-id="${r.id}" data-platform="${r.platform}">
                    <div class="prc-name">${r.name || r.platform}</div>
                    <div class="prc-meta">${r.platform}${r.targetSize ? ` · ${r.targetSize}` : ""}${
                      r.pureWhiteBg === true ? " · 纯白底" : ""
                    }</div>
                    ${tile ? `<div class="prc-hint">${tile.hint || ""}</div>` : ""}
                  </button>`;
                })
                .join("")
            : `<div class="form-banner warn">无匹配规格</div>`
        }
      </div>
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
    const captureDate =
      (V3Store.getCaptureDate && V3Store.getCaptureDate()) || state.ui.captureDate || "";
    const maxDate = (V3Store.todayYmd && V3Store.todayYmd()) || "";
    if (!row) {
      return `<div class="form-banner error">请先在上一步选择平台规格</div>`;
    }
    if (!allowed.length) {
      return `<div class="form-banner error">该规格未配置允许真机，无法继续。请联系运营配置后重试。</div>`;
    }
    return `
      <div class="field">
        <label>真机指纹 <span class="req">*</span></label>
        <select id="studio-device">
          <option value="">请选择真机</option>
          ${allowed
            .map((d) => {
              const label = V3Store.deviceDisplayName
                ? V3Store.deviceDisplayName(d)
                : d.displayName || d.device_model || d.name;
              return `<option value="${d.id}" ${
                state.ui.selectedDeviceId === d.id ? "selected" : ""
              }>${label}</option>`;
            })
            .join("")}
        </select>
      </div>
      <div class="field">
        <label>配套预设</label>
        <select id="studio-companion" ${state.ui.selectedDeviceId ? "" : "disabled"}>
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
                String(state.ui.cameraPresetId) === String(p.id) ? "selected" : ""
              }>${label}</option>`;
            })
            .join("")}
        </select>
      </div>
      <div class="field">
        <label>拍摄日期 <span class="req">*</span></label>
        <input type="date" id="studio-capture-date" required value="${captureDate}" max="${maxDate}" />
      </div>`;
  }

  function renderStepBody(state, step, unit, avail, cost, shortfall, insufficient, overLimit, limit) {
    const recipe = state.ui.recipe;
    const tierBtn = (tier, label, sub) => {
      const active = recipe.tier === tier;
      return `<button type="button" class="recipe-opt ${active ? "active" : ""}" data-tier="${tier}">
        <div class="plat">${label}</div>
        <div class="tier">${sub}</div>
      </button>`;
    };

    if (step === 1) {
      return `
        <h3>平台规格</h3>
        <p class="muted step-lead">选择目标销售平台规格。</p>
        ${renderRecipePickList(state)}`;
    }
    if (step === 2) {
      return `
        <h3>真机与时间</h3>
        <p class="muted step-lead">选择真机指纹、配套预设与拍摄日期。</p>
        ${renderDeviceStep(state)}`;
    }
    if (step === 3) {
      return `
        <h3>引擎档位</h3>
        <p class="muted step-lead">按效果与积分成本选择处理档位。</p>
        <div class="tier-grid">
          ${tierBtn("standard", "Standard", `${(V3Store.TIER_COST || {}).standard || 1} 积分/张`)}
          ${tierBtn("pro", "Pro", `${(V3Store.TIER_COST || {}).pro || 3} 积分/张`)}
          ${tierBtn("max", "MAX", `${(V3Store.TIER_COST || {}).max || 5} 积分/张`)}
        </div>`;
    }
    return `
      <h3>命名 / 确认提交</h3>
      <p class="muted step-lead">确认命名模板与积分预估后提交本批。</p>
      <div class="field"><label>命名模板</label><input id="naming" value="${state.ui.namingTemplate}" /></div>
      <div class="cost-line"><span>可用</span><span>${avail}</span></div>
      <div class="cost-line"><span>单价</span><span>${unit}</span></div>
      <div class="cost-line"><span>本批预估</span><span>${cost}</span></div>
      <div class="cost-line"><span>单批上限</span><span>${limit}</span></div>
      ${overLimit ? `<div class="form-banner error" style="margin-top:8px">单批最多 ${limit} 张，请减少选中</div>` : ""}
      ${
        insufficient
          ? `<div class="form-banner error" style="margin-top:8px">
              <div>可用积分不足</div>
              <div>可用 ${avail} · 需要 ${cost} · 还需 ${shortfall}</div>
              <div class="toolbar" style="margin:8px 0 0">
                <button class="btn btn-sm" type="button" data-action="trim-to-avail">减至可负担张数</button>
                <button class="btn btn-sm btn-primary" type="button" data-action="billing">前往充值</button>
              </div>
            </div>`
          : ""
      }`;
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
        <div class="asset-grid asset-grid-compact">
          ${assets
            .map(
              (a) => `
            <div class="asset-card ${selected.has(a.id) ? "selected" : ""} ${a.fail || a.l1Fail ? "corrupt" : ""}" data-toggle="${a.id}">
              <img class="thumb" src="${a.thumb}" alt="${a.name}" />
              <div class="meta">
                <div class="name">${a.name}</div>
                <div class="sku">${a.sku}${a.l1Fail ? " · 质检样张" : a.ssimFail ? " · 保真样张" : a.fail ? " · 异常样张" : ""}</div>
              </div>
            </div>`
            )
            .join("")}
        </div>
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
    const shortfall = Math.max(0, cost - avail);
    const insufficient = cost > avail && cost > 0;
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
                       ${renderStepBody(state, step, unit, avail, cost, shortfall, insufficient, overLimit, limit)}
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
    root.querySelectorAll("[data-import-mode]").forEach((el) => {
      el.onclick = () => {
        importMode = el.getAttribute("data-import-mode");
        global.V3App.render();
      };
    });
    root.querySelectorAll("[data-toggle]").forEach((el) => {
      el.addEventListener("click", () => V3Store.toggleAsset(el.getAttribute("data-toggle")));
    });
    root.querySelectorAll("[data-goto-step]").forEach((el) => {
      el.addEventListener("click", () => {
        const n = Number(el.getAttribute("data-goto-step"));
        if (n >= 0) V3Store.setWorkflowStep(n);
      });
    });
    const applyRecipePick = (plat) => {
      V3Store.setPlatform(plat);
      if (V3Store.applyPlatformFingerprintBinding) V3Store.applyPlatformFingerprintBinding(plat);
      V3App.toast("已选择平台规格", "ok");
    };
    root.querySelectorAll("[data-recipe-id]").forEach((el) => {
      el.addEventListener("click", () => applyRecipePick(el.getAttribute("data-platform")));
    });
    root.querySelectorAll("[data-platform]").forEach((el) => {
      if (el.hasAttribute("data-recipe-id")) return;
      el.addEventListener("click", () => applyRecipePick(el.getAttribute("data-platform")));
    });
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
    const dateSel = root.querySelector("#studio-capture-date");
    if (dateSel) {
      dateSel.addEventListener("change", () => {
        const r = V3Store.setCaptureDate(dateSel.value || null);
        if (r && !r.ok) {
          V3App.toast(r.message, "error");
          dateSel.value = (V3Store.getCaptureDate && V3Store.getCaptureDate()) || "";
        }
      });
    }

    const naming = root.querySelector("#naming");
    if (naming) {
      naming.addEventListener("change", () =>
        V3Store.setNamingTemplate(naming.value.trim() || "{sku}_{channel}_{index}.jpg")
      );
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
          if (!(st.ui.recipe && st.ui.recipe.platform)) {
            V3App.toast("请先选择平台规格", "error");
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
          const cap =
            (V3Store.getCaptureDate && V3Store.getCaptureDate()) || st.ui.captureDate || "";
          if (!cap || (V3Store.isValidCaptureDate && !V3Store.isValidCaptureDate(cap))) {
            V3App.toast("请选择拍摄日期（不可为空，且不可选未来日）", "error");
            return;
          }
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
        const capDate = V3Store.getCaptureDate && V3Store.getCaptureDate();
        if (!capDate) {
          V3App.toast("请选择拍摄日期后再提交", "error");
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
