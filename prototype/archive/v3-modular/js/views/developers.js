/**
 * API 与通知：概览 / 密钥 / API 文档 / Webhook
 */
(function (global) {
  const pages = { keys: 1, deliveries: 1, dead: 1 };
  let tab = "overview"; // overview | keys | docs | webhook
  let webhookSub = "config"; // config | deliveries | dead
  let docsExpanded = "assetsIngest";
  let docsTrying = null;
  /** @type {{ token: string, label: string, prefix: string } | null} */
  let revealOnce = null;

  function goTab(t) {
    tab = t;
  }

  function keyPrefix(k) {
    if (k.prefix) return k.prefix;
    if (k.secretPreview) return k.secretPreview;
    return "mhyt_…****";
  }

  function renderOverview() {
    return `
      <div class="api-portal-overview">
        <div class="toolbar section-toolbar" style="margin-bottom:12px">
          ${V3UI.sectionTitle(
            "快速开始",
            "推荐顺序：创建密钥 → 查阅文档并试调 → 配置 Webhook。本页密钥供外部系统调用本平台（X-API-Key）；工作台「通过 API 拉取」使用外部图源自己的地址与密钥，二者不可混用。"
          )}
        </div>
        <div class="api-step-cards">
          <button type="button" class="api-step-card" data-goto-tab="keys">
            <span class="api-step-n">1</span>
            <strong>创建密钥</span>
            <p>签发 X-API-Key</p>
          </button>
          <button type="button" class="api-step-card" data-goto-tab="docs">
            <span class="api-step-n">2</span>
            <strong>查阅文档并试调</strong>
            <p>在线 Execute</p>
          </button>
          <button type="button" class="api-step-card" data-goto-tab="webhook">
            <span class="api-step-n">3</span>
            <strong>配置 Webhook</strong>
            <p>任务结果通知</p>
          </button>
        </div>
      </div>`;
  }

  function renderKeys(keys, keyPage) {
    return `
      <div class="toolbar section-toolbar">
        ${V3UI.sectionTitle(
          "接口密钥",
          "供外部系统调用本平台开放 API，请求头使用 X-API-Key。完整密钥仅在创建时展示一次。"
        )}
        <span class="spacer"></span>
        <input id="key-label" placeholder="标签，如 erp-prod" style="min-width:160px" />
        <button class="btn btn-primary" type="button" id="create-key">创建密钥</button>
      </div>
      ${
        keys.length
          ? `<table class="data-table">
              <thead><tr><th>名称</th><th>Key 前缀</th><th>创建时间</th><th>状态</th><th>操作</th></tr></thead>
              <tbody>
                ${keyPage.slice
                  .map(
                    (k) => `<tr>
                      <td>${k.label || "—"}</td>
                      <td class="mono">${keyPrefix(k)}</td>
                      <td>${V3UI.formatDateTime(k.createdAt)}</td>
                      <td><span class="pill ${k.revoked ? "pill-warn" : "pill-ok"}">${
                        k.revoked ? "已吊销" : "有效"
                      }</span></td>
                      <td class="ops-cell"><div class="cell-actions">${
                        k.revoked
                          ? "—"
                          : `<button class="btn btn-sm" type="button" data-revoke="${k.id}">吊销</button>`
                      }</div></td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
            ${V3UI.renderPager(keyPage.page, keyPage.pages, keyPage.total, 'data-pager="keys"')}`
          : `<p class="muted">暂无接口密钥</p>`
      }`;
  }

  function renderDocs() {
    if (!global.V3OpenApi || !V3OpenApi.renderDocsShellHtml) {
      return `<p class="muted">文档模块未加载</p>`;
    }
    return `
      <div class="toolbar section-toolbar" style="margin-bottom:12px">
        ${V3UI.sectionTitle(
          "API 文档",
          "在线查阅开放接口并试调。试调前请先「鉴权」，使用本页「密钥」中签发的 X-API-Key。"
        )}
      </div>
      ${V3OpenApi.renderDocsShellHtml({ expandedId: docsExpanded, tryingId: docsTrying })}`;
  }

  function renderWebhook(wh, delPage, deadPage) {
    return `
      <div class="filter-tabs page-tabs" style="margin-bottom:14px">
        <button type="button" class="filter-tab ${webhookSub === "config" ? "active" : ""}" data-wh-sub="config">配置</button>
        <button type="button" class="filter-tab ${webhookSub === "deliveries" ? "active" : ""}" data-wh-sub="deliveries">发送记录</button>
        <button type="button" class="filter-tab ${webhookSub === "dead" ? "active" : ""}" data-wh-sub="dead">失败重试</button>
      </div>
      ${
        webhookSub === "config"
          ? `<div class="api-block" style="margin:0">
          ${V3UI.sectionTitle("Webhook", "任务结果通知：任务完成后向你的地址推送事件，可用签名密钥校验来源。")}
          <div class="form-row">
            <label>回调 URL</label>
            <input id="wh-url" value="${(wh.url || "").replace(/"/g, "&quot;")}" placeholder="https://erp.example/hooks/mhyt" />
          </div>
          <div class="form-row">
            <label>签名密钥</label>
            <input id="wh-secret" value="${(wh.secret || "").replace(/"/g, "&quot;")}" placeholder="自动生成或手填" />
          </div>
          <div class="form-row">
            <label>订阅事件</label>
            <div class="muted" style="font-size:13px;line-height:1.6">
              <label style="display:block"><input type="checkbox" checked disabled /> batch.completed</label>
              <label style="display:block"><input type="checkbox" checked disabled /> batch.failed</label>
            </div>
          </div>
          <div class="toolbar">
            <button class="btn btn-primary" type="button" id="save-wh">保存配置</button>
            <button class="btn" type="button" id="wh-ok">发送测试</button>
          </div>
        </div>`
          : webhookSub === "deliveries"
            ? `${V3UI.sectionTitle("发送记录", "近期推送尝试的送达状态与重试次数。")}
        ${
          (wh.deliveries || []).length
            ? `<table class="data-table">
                <thead><tr><th>时间</th><th>事件</th><th>尝试次数</th><th>状态</th></tr></thead>
                <tbody>
                  ${delPage.slice
                    .map(
                      (d) => `<tr>
                        <td>${V3UI.formatDateTime(d.at)}</td>
                        <td>${d.event}</td>
                        <td>${d.attempts}</td>
                        <td><span class="pill ${d.status === "DELIVERED" ? "pill-ok" : "pill-warn"}">${
                          d.status === "DELIVERED" ? "已送达" : "失败"
                        }</span></td>
                      </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
              ${V3UI.renderPager(delPage.page, delPage.pages, delPage.total, 'data-pager="deliveries"')}`
            : `<p class="muted">暂无发送记录</p>`
        }`
            : `${V3UI.sectionTitle("失败重试", "多次推送失败的通知会集中在此，可重新发送。")}
        ${
          (wh.deadLetters || []).length
            ? `<table class="data-table">
                <thead><tr><th>时间</th><th>事件</th><th>操作</th></tr></thead>
                <tbody>
                  ${deadPage.slice
                    .map(
                      (d) => `<tr>
                        <td>${V3UI.formatDateTime(d.at)}</td>
                        <td>${d.event}</td>
                        <td class="ops-cell"><div class="cell-actions"><button class="btn btn-sm btn-primary" type="button" data-replay="${d.id}">重新发送</button></div></td>
                      </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
              ${V3UI.renderPager(deadPage.page, deadPage.pages, deadPage.total, 'data-pager="dead"')}`
            : `<p class="muted">暂无待重试通知</p>`
        }`
      }`;
  }

  function showRevealModal(key) {
    revealOnce = {
      token: key.token,
      label: key.label,
      prefix: key.prefix || key.secretPreview,
    };
    V3UI.openDialog({
      title: "密钥已创建",
      bodyHtml: `
        <p class="form-banner warn" style="margin-top:0">请立即复制并妥善保存。离开本窗口后将无法再查看完整密钥。</p>
        <div class="form-row">
          <label>名称</label>
          <div>${(key.label || "—").replace(/</g, "&lt;")}</div>
        </div>
        <div class="form-row">
          <label>完整 Key</label>
          <div class="key-reveal-row">
            <code class="mono key-reveal-value" id="reveal-token">${String(key.token || "").replace(
              /</g,
              "&lt;"
            )}</code>
            <button type="button" class="btn btn-sm btn-primary" id="copy-reveal">复制</button>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary" data-dialog-close>我已保存</button>
        </div>`,
      onMount: (body) => {
        const btn = body.querySelector("#copy-reveal");
        const el = body.querySelector("#reveal-token");
        if (btn && el) {
          btn.onclick = async () => {
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(el.textContent || "");
              } else {
                const ta = document.createElement("textarea");
                ta.value = el.textContent || "";
                document.body.appendChild(ta);
                ta.select();
                document.execCommand("copy");
                ta.remove();
              }
              V3App.toast("已复制到剪贴板", "ok");
            } catch (e) {
              V3App.toast("复制失败，请手动选择复制", "error");
            }
          };
        }
      },
    });
  }

  function openAuthModal(rerender) {
    if (!global.V3OpenApi) return;
    V3UI.openDialog({
      title: "鉴权",
      bodyHtml: V3OpenApi.renderAuthorizeModalHtml(),
      onMount: (body) => {
        const go = body.querySelector("#oa-modal-auth");
        if (!go) return;
        go.onclick = () => {
          const paste = body.querySelector("#oa-modal-paste");
          const sel = body.querySelector("#oa-modal-key");
          let r;
          if (paste && paste.value.trim()) r = V3OpenApi.setAuthByToken(paste.value);
          else if (sel && sel.value) r = V3OpenApi.setAuthByKeyId(sel.value);
          else r = { ok: false, message: "API Key 无效或未提供" };
          V3App.toast(r.ok ? "已鉴权" : r.message || "鉴权失败", r.ok ? "ok" : "error");
          if (r.ok) {
            V3UI.closeDialog();
            rerender();
          }
        };
      },
    });
  }

  function bindDocs(root, rerender) {
    if (!global.V3OpenApi) return;
    root.querySelectorAll("[data-toggle-op]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-toggle-op");
        docsExpanded = docsExpanded === id ? null : id;
        if (docsTrying && docsTrying !== docsExpanded) docsTrying = null;
        rerender();
      };
    });
    root.querySelectorAll("[data-try-op]").forEach((btn) => {
      btn.onclick = () => {
        docsTrying = btn.getAttribute("data-try-op");
        docsExpanded = docsTrying;
        rerender();
      };
    });
    root.querySelectorAll("[data-cancel-try]").forEach((btn) => {
      btn.onclick = () => {
        docsTrying = null;
        rerender();
      };
    });
    root.querySelectorAll("[data-execute-op]").forEach((btn) => {
      btn.onclick = () => {
        const opId = btn.getAttribute("data-execute-op");
        const card = root.querySelector(`.swagger-op-card[data-op-id="${opId}"]`);
        const values = {};
        if (card) {
          card.querySelectorAll("[data-param]").forEach((inp) => {
            values[inp.getAttribute("data-param")] = inp.value;
          });
          const bodyTa = card.querySelector("[data-body-json]");
          if (bodyTa) values.bodyJson = bodyTa.value;
        }
        const r = V3OpenApi.execute(opId, values);
        const live = card && card.querySelector(`[data-live="${opId}"]`);
        if (live) {
          live.hidden = false;
          live.innerHTML = `<div class="swagger-resp-code"><span class="pill">${
            r.httpStatus || (r.ok ? 200 : 400)
          }</span> ${r.ok ? "调用成功" : "调用失败"}</div>
            <pre class="swagger-json mono">${JSON.stringify(
              r.body || { ok: r.ok, code: r.code, message: r.message },
              null,
              2
            ).replace(/</g, "&lt;")}</pre>`;
        }
        V3App.toast(r.message || (r.ok ? "调用成功" : "调用失败"), r.ok ? "ok" : "error");
      };
    });
    const openAuth = root.querySelector("#oa-open-auth");
    if (openAuth) openAuth.onclick = () => openAuthModal(rerender);
    const logout = root.querySelector("#oa-logout");
    if (logout) {
      logout.onclick = () => {
        V3OpenApi.clearAuth();
        V3App.toast("已退出鉴权", "ok");
        rerender();
      };
    }
  }

  function render(root) {
    V3Store.ensureEcoShape(V3Store.getState());
    const state = V3Store.getState();
    const keys = state.apiKeys || [];
    const wh = state.webhook || { url: "", secret: "", deliveries: [], deadLetters: [] };
    const keyPage = V3UI.paginate(keys, pages.keys);
    const delPage = V3UI.paginate(wh.deliveries || [], pages.deliveries);
    const deadPage = V3UI.paginate(wh.deadLetters || [], pages.dead);
    pages.keys = keyPage.page;
    pages.deliveries = delPage.page;
    pages.dead = deadPage.page;

    let body = "";
    if (tab === "overview") body = renderOverview();
    else if (tab === "keys") body = renderKeys(keys, keyPage);
    else if (tab === "docs") body = renderDocs();
    else body = renderWebhook(wh, delPage, deadPage);

    root.innerHTML = `
      <div class="page api-portal">
        <div class="page-header">
          <div><h2>API 与通知</h2></div>
        </div>
        <div class="page-body">
          <div class="filter-tabs page-tabs" style="margin-bottom:14px">
            <button type="button" class="filter-tab ${tab === "overview" ? "active" : ""}" data-tab="overview">概览</button>
            <button type="button" class="filter-tab ${tab === "keys" ? "active" : ""}" data-tab="keys">密钥</button>
            <button type="button" class="filter-tab ${tab === "docs" ? "active" : ""}" data-tab="docs">API 文档</button>
            <button type="button" class="filter-tab ${tab === "webhook" ? "active" : ""}" data-tab="webhook">Webhook</button>
          </div>
          ${body}
        </div>
      </div>`;

    const rerender = () => render(root);
    V3UI.bindHelpTips(root);

    root.querySelectorAll("[data-tab]").forEach((el) => {
      el.onclick = () => {
        goTab(el.getAttribute("data-tab"));
        rerender();
      };
    });
    root.querySelectorAll("[data-goto-tab]").forEach((el) => {
      el.onclick = () => {
        goTab(el.getAttribute("data-goto-tab"));
        rerender();
      };
    });
    root.querySelectorAll("[data-wh-sub]").forEach((el) => {
      el.onclick = () => {
        webhookSub = el.getAttribute("data-wh-sub");
        rerender();
      };
    });

    if (tab === "docs") bindDocs(root, rerender);

    if (tab === "keys") {
      const createKey = root.querySelector("#create-key");
      if (createKey) {
        createKey.onclick = () => {
          const label = (root.querySelector("#key-label") || {}).value || "";
          const r = V3Store.createApiKey(label);
          if (r.ok && r.key) {
            rerender();
            showRevealModal(r.key);
          }
        };
      }
      root.querySelectorAll("[data-revoke]").forEach((btn) => {
        btn.onclick = () => {
          V3UI.confirmAction({
            title: "吊销密钥",
            message: "吊销后，使用该密钥的调用将立即失效，且不可恢复。",
            confirmText: "吊销",
            danger: true,
            onConfirm: () => {
              const id = btn.getAttribute("data-revoke");
              V3Store.revokeApiKey(id);
              if (global.V3OpenApi && V3OpenApi.getAuth && V3OpenApi.getAuth()?.keyId === id) {
                V3OpenApi.clearAuth();
              }
              V3App.toast("已吊销", "ok");
              rerender();
            },
          });
        };
      });
      V3UI.bindPager(root, pages, "keys", rerender);
    }

    if (tab === "webhook") {
      const saveWh = root.querySelector("#save-wh");
      if (saveWh) {
        saveWh.onclick = () => {
          V3Store.saveWebhook(root.querySelector("#wh-url").value, root.querySelector("#wh-secret").value);
          V3App.toast("通知配置已保存", "ok");
        };
      }
      const whOk = root.querySelector("#wh-ok");
      if (whOk) {
        whOk.onclick = () => {
          const r = V3Store.simulateWebhookDelivery(false);
          V3App.toast(r.ok ? "测试通知已送达" : V3UI.userError(r), r.ok ? "ok" : "error");
        };
      }
      root.querySelectorAll("[data-replay]").forEach((btn) => {
        btn.onclick = () => {
          const r = V3Store.replayDeadLetter(btn.getAttribute("data-replay"));
          V3App.toast(r.ok ? "已重新发送" : V3UI.userError(r), r.ok ? "ok" : "error");
        };
      });
      V3UI.bindPager(root, pages, "deliveries", rerender);
      V3UI.bindPager(root, pages, "dead", rerender);
    }
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.developers = { render };
})(window);
