/**
 * 开放 API 契约（外部 → 蜜獾；站内 X-API-Key）
 * 与工作台外部图源拉图分离。
 */
(function (global) {
  /** @type {{ keyId: string, label: string } | null} */
  let authSession = null;

  const SERVER = "https://api.mihuanyuantu.com/api/v3";

  const OPS = [
    {
      id: "assetsIngest",
      tag: "素材",
      method: "POST",
      path: "/v1/assets/ingest",
      summary: "提交图片入队素材库",
      description:
        "外部系统将图片 URL 列表提交至本平台素材库。请求头须携带 X-API-Key。单次最多 100 条；建议携带 Idempotency-Key。",
      locked: true,
      body: {
        contentType: "application/json",
        schemaHint: "{ urls: string[] }",
        example: {
          urls: [
            "https://cdn.example.com/a.jpg",
            "https://cdn.example.com/b.jpg",
          ],
        },
      },
      responses: {
        200: {
          description: "入队成功",
          example: {
            ok: true,
            added: 2,
            items: [{ sku: "SKU-1", name: "a.jpg" }],
          },
        },
        401: {
          description: "未授权",
          example: { ok: false, code: "UNAUTHORIZED", message: "API Key 无效或未提供" },
        },
        403: {
          description: "禁止访问",
          example: { ok: false, code: "FORBIDDEN", message: "密钥已吊销或无权调用该接口" },
        },
        422: {
          description: "参数无效",
          example: { ok: false, code: "VALIDATION_ERROR", message: "urls 不能为空" },
        },
      },
    },
    {
      id: "batchesCreate",
      tag: "任务",
      method: "POST",
      path: "/v1/batches",
      summary: "创建批处理任务",
      description: "按已入队素材与平台规格创建异步批处理。须鉴权。",
      locked: true,
      body: {
        contentType: "application/json",
        schemaHint: "{ platform: string, tier?: string }",
        example: { platform: "amazon", tier: "standard" },
      },
      responses: {
        202: {
          description: "已接受",
          example: { ok: true, batchId: "BAT-20261129-XXXX", status: "QUEUED" },
        },
        401: {
          description: "未授权",
          example: { ok: false, code: "UNAUTHORIZED", message: "API Key 无效或未提供" },
        },
        422: {
          description: "参数无效",
          example: { ok: false, code: "VALIDATION_ERROR", message: "platform 必填" },
        },
      },
    },
    {
      id: "batchesGet",
      tag: "任务",
      method: "GET",
      path: "/v1/batches/{batchId}",
      summary: "查询批处理任务",
      description: "按 batchId 查询任务状态与进度。须鉴权。",
      locked: true,
      parameters: [
        {
          name: "batchId",
          in: "path",
          required: true,
          schema: "string",
          description: "批处理任务 ID",
          example: "BAT-20261129-XXXX",
        },
      ],
      responses: {
        200: {
          description: "查询成功",
          example: {
            ok: true,
            batchId: "BAT-20261129-XXXX",
            status: "RUNNING",
            progress: 42,
          },
        },
        401: {
          description: "未授权",
          example: { ok: false, code: "UNAUTHORIZED", message: "API Key 无效或未提供" },
        },
        404: {
          description: "未找到",
          example: { ok: false, code: "NOT_FOUND", message: "任务不存在" },
        },
      },
    },
  ];

  const OPENAPI_YAML = `openapi: 3.1.0
info:
  title: 蜜獾原图 OpenAPI
  version: "3.0.0"
servers:
  - url: ${SERVER}
security:
  - ApiKeyAuth: []
paths:
  /v1/assets/ingest:
    post:
      tags: [素材]
      summary: 提交图片入队素材库
  /v1/batches:
    post:
      tags: [任务]
      summary: 创建批处理任务
  /v1/batches/{batchId}:
    get:
      tags: [任务]
      summary: 查询批处理任务
components:
  securitySchemes:
    ApiKeyAuth:
      type: apiKey
      in: header
      name: X-API-Key
`;

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function activeKeys() {
    const keys = (global.V3Store && V3Store.getState && V3Store.getState().apiKeys) || [];
    return keys.filter((k) => k && !k.revoked);
  }

  function getAuth() {
    return authSession;
  }

  function isAuthorized() {
    if (!authSession) return false;
    return !!activeKeys().find((k) => k.id === authSession.keyId);
  }

  function setAuthByKeyId(keyId) {
    const key = activeKeys().find((k) => k.id === keyId);
    if (!key) {
      authSession = null;
      return { ok: false, message: "API Key 无效或未提供" };
    }
    authSession = { keyId: key.id, label: key.label || key.prefix || key.id };
    return { ok: true, auth: authSession };
  }

  function setAuthByToken(token) {
    const t = String(token || "").trim();
    if (!t) {
      authSession = null;
      return { ok: false, message: "API Key 无效或未提供" };
    }
    const key = activeKeys().find((k) => k.token === t);
    if (!key) {
      authSession = null;
      return { ok: false, message: "API Key 无效或未提供" };
    }
    authSession = { keyId: key.id, label: key.label || key.prefix || key.id };
    return { ok: true, auth: authSession };
  }

  function clearAuth() {
    authSession = null;
  }

  function requireAuth() {
    if (!isAuthorized()) {
      return {
        ok: false,
        httpStatus: 401,
        code: "UNAUTHORIZED",
        message: "API Key 无效或未提供",
      };
    }
    const key = activeKeys().find((k) => k.id === authSession.keyId);
    if (!key || key.revoked) {
      authSession = null;
      return {
        ok: false,
        httpStatus: key && key.revoked ? 403 : 401,
        code: key && key.revoked ? "FORBIDDEN" : "UNAUTHORIZED",
        message: key && key.revoked ? "密钥已吊销或无权调用该接口" : "API Key 无效或未提供",
      };
    }
    return null;
  }

  function execute(opId, values) {
    const denied = requireAuth();
    if (denied) return denied;
    const v = values || {};

    if (opId === "assetsIngest") {
      let urls = [];
      if (typeof v.bodyJson === "string" && v.bodyJson.trim()) {
        try {
          const parsed = JSON.parse(v.bodyJson);
          urls = Array.isArray(parsed.urls) ? parsed.urls : [];
        } catch (e) {
          return {
            ok: false,
            httpStatus: 422,
            code: "VALIDATION_ERROR",
            message: "Request body 不是合法 JSON",
          };
        }
      } else if (Array.isArray(v.urls)) {
        urls = v.urls;
      }
      urls = urls.map((u) => String(u || "").trim()).filter(Boolean).slice(0, 100);
      if (!urls.length) {
        return {
          ok: false,
          httpStatus: 422,
          code: "VALIDATION_ERROR",
          message: "urls 不能为空",
        };
      }
      const names = urls.map((u, i) => {
        const m = u.match(/\/([^/?#]+\.(jpe?g|png|webp|gif))/i);
        return m ? m[1] : `ingest_${Date.now()}_${i}.jpg`;
      });
      const r = V3Store.ingestSimulatedFiles(names);
      if (!r.ok) return { ok: false, httpStatus: 422, message: r.message || "入队失败" };
      return {
        ok: true,
        httpStatus: 200,
        added: r.added,
        message: `调用成功，已入队 ${r.added} 张`,
        body: {
          ok: true,
          added: r.added,
          items: names.slice(0, 5).map((n, i) => ({ sku: `SKU-${i + 1}`, name: n })),
        },
      };
    }

    if (opId === "batchesCreate") {
      let platform = "amazon";
      let tier = "standard";
      if (v.bodyJson) {
        try {
          const parsed = JSON.parse(v.bodyJson);
          platform = parsed.platform || platform;
          tier = parsed.tier || tier;
        } catch (e) {
          return {
            ok: false,
            httpStatus: 422,
            code: "VALIDATION_ERROR",
            message: "Request body 不是合法 JSON",
          };
        }
      }
      if (!platform) {
        return {
          ok: false,
          httpStatus: 422,
          code: "VALIDATION_ERROR",
          message: "platform 必填",
        };
      }
      const batchId =
        (global.V3Ids && typeof V3Ids.make === "function" && V3Ids.make("BAT")) ||
        `BAT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`;
      return {
        ok: true,
        httpStatus: 202,
        message: "调用成功，批处理已创建",
        body: { ok: true, batchId, status: "QUEUED", platform, tier },
      };
    }

    if (opId === "batchesGet") {
      const batchId = String(v.batchId || "").trim();
      if (!batchId) {
        return {
          ok: false,
          httpStatus: 422,
          code: "VALIDATION_ERROR",
          message: "batchId 必填",
        };
      }
      const state = V3Store.getState();
      const batch = (state.batches || []).find((b) => b.id === batchId);
      if (!batch) {
        return {
          ok: false,
          httpStatus: 404,
          code: "NOT_FOUND",
          message: "任务不存在",
          body: { ok: false, code: "NOT_FOUND", message: "任务不存在" },
        };
      }
      const tasks = batch.tasks || [];
      const done = tasks.filter((t) => t.status === "SUCCESS" || t.status === "FAILED").length;
      const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
      return {
        ok: true,
        httpStatus: 200,
        message: "调用成功",
        body: {
          ok: true,
          batchId: batch.id,
          status: batch.status,
          progress,
          taskCount: tasks.length,
        },
      };
    }

    return { ok: false, httpStatus: 404, message: "未知接口" };
  }

  function responseBlocksHtml(op) {
    return Object.keys(op.responses || {})
      .map((code) => {
        const r = op.responses[code];
        return `<div class="swagger-resp-block">
          <div class="swagger-resp-code"><span class="pill">${escapeHtml(code)}</span> ${escapeHtml(
          r.description || ""
        )}</div>
          <pre class="swagger-json mono">${escapeHtml(JSON.stringify(r.example, null, 2))}</pre>
        </div>`;
      })
      .join("");
  }

  function methodClass(m) {
    return `swagger-method ${String(m || "get").toLowerCase()}`;
  }

  /** API 文档主区 HTML（Authorize 顶栏 + 分组接口） */
  function renderDocsShellHtml(opts) {
    const o = opts || {};
    const expanded = o.expandedId == null || o.expandedId === "" ? null : o.expandedId;
    const trying = o.tryingId || null;
    const authorized = isAuthorized();
    const tags = [];
    OPS.forEach((op) => {
      if (!tags.includes(op.tag)) tags.push(op.tag);
    });

    const groups = tags
      .map((tag) => {
        const ops = OPS.filter((x) => x.tag === tag);
        const rows = ops
          .map((op) => {
            const open = expanded === op.id;
            const isTrying = trying === op.id;
            return `
            <div class="swagger-op-card" data-op-id="${op.id}">
              <button type="button" class="swagger-op-row ${open ? "is-open" : ""}" data-toggle-op="${op.id}">
                <span class="${methodClass(op.method)}">${escapeHtml(op.method)}</span>
                <code class="swagger-path mono">${escapeHtml(op.path)}</code>
                ${op.locked ? `<span class="swagger-lock" title="需要鉴权" aria-label="需要鉴权"></span>` : ""}
                <span class="swagger-op-summary">${escapeHtml(op.summary)}</span>
              </button>
              ${
                open
                  ? `<div class="swagger-op-body">
                <p class="swagger-desc">${escapeHtml(op.description)}</p>
                ${
                  (op.parameters || []).length
                    ? `<h4 class="swagger-h4">Parameters</h4>
                <table class="data-table swagger-param-table">
                  <thead><tr><th>名称</th><th>位置</th><th>类型</th><th>必填</th><th>说明</th>${
                    isTrying ? "<th>值</th>" : ""
                  }</tr></thead>
                  <tbody>
                    ${op.parameters
                      .map(
                        (p) => `<tr>
                      <td><code>${escapeHtml(p.name)}</code></td>
                      <td>${escapeHtml(p.in)}</td>
                      <td>${escapeHtml(p.schema || "string")}</td>
                      <td>${p.required ? "是" : "否"}</td>
                      <td>${escapeHtml(p.description || "")}</td>
                      ${
                        isTrying
                          ? `<td><input data-param="${escapeHtml(p.name)}" type="text" value="${escapeHtml(
                              p.example || ""
                            )}" /></td>`
                          : ""
                      }
                    </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>`
                    : ""
                }
                ${
                  op.body
                    ? `<h4 class="swagger-h4">Request body</h4>
                <p class="muted" style="font-size:12px;margin:0 0 6px">${escapeHtml(
                  op.body.contentType
                )} · <code>${escapeHtml(op.body.schemaHint || "")}</code></p>
                ${
                  isTrying
                    ? `<textarea data-body-json rows="6" class="mono" style="width:100%;font-size:12px">${escapeHtml(
                        JSON.stringify(op.body.example, null, 2)
                      )}</textarea>`
                    : `<pre class="swagger-json mono">${escapeHtml(
                        JSON.stringify(op.body.example, null, 2)
                      )}</pre>`
                }`
                    : ""
                }
                <div class="toolbar swagger-try-bar" style="margin:12px 0">
                  ${
                    isTrying
                      ? `<button type="button" class="btn btn-primary" data-execute-op="${op.id}">Execute</button>
                         <button type="button" class="btn" data-cancel-try="${op.id}">取消</button>`
                      : `<button type="button" class="btn" data-try-op="${op.id}">Try it out</button>`
                  }
                </div>
                <div class="swagger-live-result" data-live="${op.id}" hidden></div>
                <h4 class="swagger-h4">Responses</h4>
                ${responseBlocksHtml(op)}
              </div>`
                  : ""
              }
            </div>`;
          })
          .join("");
        return `<div class="swagger-tag-group">
          <h3 class="swagger-tag-title">${escapeHtml(tag)}</h3>
          ${rows}
        </div>`;
      })
      .join("");

    return `
      <div class="swagger-docs-shell">
        <div class="swagger-topbar">
          <div class="swagger-servers">
            <label>Servers</label>
            <code class="mono">${escapeHtml(SERVER)}</code>
          </div>
          <div class="swagger-top-auth">
            <span class="pill ${authorized ? "pill-ok" : "pill-warn"}">${
              authorized ? "已鉴权" : "未鉴权"
            }</span>
            ${
              authorized
                ? `<span class="muted" style="font-size:12px">${escapeHtml(authSession.label)}</span>
                   <button type="button" class="btn btn-sm" id="oa-logout">退出鉴权</button>`
                : ""
            }
            <button type="button" class="btn btn-primary btn-sm" id="oa-open-auth">鉴权</button>
          </div>
        </div>
        ${groups}
        <details class="swagger-example" style="margin-top:16px">
          <summary>下载 OpenAPI（YAML）</summary>
          <pre class="code-block">${escapeHtml(OPENAPI_YAML)}</pre>
        </details>
      </div>`;
  }

  function renderAuthorizeModalHtml() {
    const keys = activeKeys();
    const opts = [`<option value="">选择已创建的密钥</option>`]
      .concat(
        keys.map(
          (k) =>
            `<option value="${escapeHtml(k.id)}">${escapeHtml(k.label || k.prefix || k.id)}</option>`
        )
      )
      .join("");
    return `
      <p class="muted" style="margin-top:0">ApiKeyAuth · Header <code>X-API-Key</code></p>
      <div class="form-row">
        <label>已有密钥</label>
        <select id="oa-modal-key">${opts}</select>
      </div>
      <div class="form-row">
        <label>或粘贴 Key</label>
        <input id="oa-modal-paste" type="password" placeholder="mhyt_live_…" autocomplete="off" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn" data-dialog-close>关闭</button>
        <button type="button" class="btn btn-primary" id="oa-modal-auth">鉴权</button>
      </div>`;
  }

  global.V3OpenApi = {
    SERVER,
    OPS,
    OPENAPI_YAML,
    getAuth,
    isAuthorized,
    setAuthByKeyId,
    setAuthByToken,
    clearAuth,
    execute,
    renderDocsShellHtml,
    renderAuthorizeModalHtml,
    // compat
    executeIngest: (opts) => {
      const urls = [];
      const n = Math.min(100, Math.max(1, Number(opts && opts.count) || 1));
      for (let i = 0; i < n; i += 1) urls.push(`https://cdn.example.com/ingest_${i}.jpg`);
      return execute("assetsIngest", { urls });
    },
  };
})(window);
