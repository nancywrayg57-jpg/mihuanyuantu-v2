/**
 * Product-facing copy + list pagination (10 / page).
 */
(function (global) {
  const PAGE_SIZE = 10;

  const ERR_COPY = {
    ERR_INSUFFICIENT_CREDITS: "可用积分不足，请减少张数或前往账户充值",
    ERR_ELASTIC_PACK_REQUIRES_SUBSCRIPTION: "购买弹性包前请先开通订阅，或选择按量加油包",
    ERR_TENANT_FROZEN_DISPUTE: "账户因支付争议已冻结，无法新建任务。请联系客服解封",
    ERR_TENANT_FROZEN: "租户已冻结，无法新建任务。请联系平台管理员解冻",
    ERR_SUBACCOUNT_TIER_DENIED: "当前子账号无权使用该引擎档位，请联系管理员调整",
    TIER_NOT_PERMITTED: "当前子账号无权使用该引擎档位，请联系管理员调整",
    ERR_DAILY_QUOTA_EXCEEDED: "已达今日消耗上限，请联系管理员提高限额或明日再试",
    DAILY_QUOTA_EXCEEDED: "已达今日消耗上限，请联系管理员提高限额或明日再试",
    BATCH_LIMIT_EXCEEDED: "超出当前套餐单批张数上限，请减少选中数量或升级套餐",
    ERR_REAL_PAYMENT_BLOCKED_RP001: "在线支付暂未开放，请使用账户内订阅或加购",
    ERR_PENDING_DECISION_ND002: "店铺写回尚未开放，请使用本站工作台或开放 API",
    ERR_PENDING_DECISION_ND008: "AI 文生图已下线",
    ERR_ADMIN_2FA_REQUIRED: "请先完成二次验证后再访问",
    ERR_ROLE_FORBIDDEN: "当前账号无此权限",
    ERR_DUAL_SIGN_SAME_ACTOR: "发起人不能确认自己的申请，请更换账号复核",
    ERR_TRIAL_DEVICE_REUSED: "该设备已领取过体验额度，无法重复发放",
    SEED_CREDENTIAL_REVOKED: "该登录方式已失效，请使用正式账号登录",
    EXIF_VALIDATE_FAILED: "样张校验未通过，无法发布",
    L1_FORENSICS_FAILED: "本地质检未通过",
    FIDELITY_GATE_FAILED: "图片保真检查未通过，系统已自动退回本次积分，可稍后重试",
    SOURCE_CORRUPT: "源图损坏，无法处理",
    EMPTY_SELECTION: "请先导入并选择素材",
    AUTH_FAILED: "账号或密码错误",
    VALIDATION_ERROR: "请检查填写内容",
    TOTP_INVALID: "验证码错误",
    ALREADY_SUBSCRIBED: "已有有效订阅，请使用升级或降级",
    ALREADY_MIGRATED: "迁移已完成",
  };

  const CREDIT_STATE = {
    RESERVED: "已预冻",
    CONSUMED: "已扣减",
    RELEASED: "已退回",
    PARTIAL_REFUND: "部分退回",
  };

  const BATCH_STATUS = {
    QUEUED: "排队中",
    RUNNING: "处理中",
    PAUSED: "已暂停",
    SUCCESS: "全部成功",
    PARTIAL: "部分成功",
    FAILED: "失败",
    EXCLUDED: "已删除",
  };

  const ORDER_TYPE = {
    SANDBOX_SUB: "订阅充值",
    SANDBOX_ELASTIC: "弹性充值",
    SANDBOX_TOPUP: "账户充值",
    CORPORATE_TRANSFER: "账户充值",
    RETAIL_PACK: "按量充值",
  };

  const ORDER_STATUS = {
    SANDBOX_PAID: "已支付",
    SANDBOX_PENDING: "待确认",
    FROZEN_DISPUTE: "争议冻结",
    PAID: "已支付",
    PENDING: "待处理",
    CANCELLED: "已取消",
  };

  const VOUCHER_STATUS = {
    NONE: "无",
    SUBMITTED: "已提交",
    APPROVED: "已通过",
    REJECTED: "已驳回",
  };

  const INVOICE_STATUS = {
    NONE: "未申请",
    PENDING: "待开票",
    ISSUED: "已开票",
    REJECTED: "已驳回",
  };

  const APPEAL_TYPE = {
    LOCK_IMAGE: "锁图申诉",
    UNFREEZE: "解封申请",
    CREDIT_ISSUE: "积分问题",
    CREDIT_CORRECT: "积分问题",
    ACCOUNT_ISSUE: "账号问题",
    OTHER: "其它",
  };

  const APPEAL_STATUS = {
    OPEN: "待受理",
    IN_REVIEW: "处理中",
    RESOLVED_UNFROZEN: "已解封",
    CORRECTED: "已纠正",
    CLOSED: "已关闭",
    PENDING_DUAL: "待复核",
    PENDING_DUAL_SIGN: "待复核",
    PENDING_SECOND: "待第二人确认",
    APPROVED: "已通过",
    REJECTED: "已驳回",
  };

  const DUAL_ACTION = {
    UNFREEZE: "解封",
    CREDIT_ADJUST: "调整积分",
    CORRECT: "人工纠正",
    DISPUTE_UNFREEZE: "争议解封",
  };

  const DUAL_THRESHOLD = {
    DUAL_REQUIRED: "需双人复核",
    DUAL_REQUIRED_OVER_500: "超 500 积分须管理员复核",
  };

  const LEDGER_TYPE = {
    RESERVED: "预冻",
    CONSUMED: "扣减",
    RELEASED: "退回",
    SANDBOX_TOPUP: "充值入账",
    SANDBOX_CANCEL: "取消订阅",
    DISPUTE_FREEZE: "争议冻结",
    DISPUTE_UNFREEZE: "争议解封",
    ADJUST: "调整积分",
    TEAM_UPDATE: "团队变更",
    DEVICE_VALIDATE: "样张检测",
    DEVICE_PUBLISH: "样张发布",
    RECIPE_HOT_UPDATE: "规格已启用",
    RECIPE_CREATE: "新增平台规格",
    EGRESS_SWITCH: "检测出口切换",
    VOUCHER_REVIEW: "凭证审核",
    INVOICE_REVIEW: "开票审核",
    MONTH_CLOSE: "月结结转",
    MIGRATION: "余额迁移",
    SUBSCRIBE: "开通订阅",
    UPGRADE: "升级套餐",
    ELASTIC: "弹性包",
    R6_CHECKLIST: "安全清单",
    CREDIT_ADJUST: "调整积分",
    APPEAL_ADVANCE: "申诉进度",
    DUAL_SIGN: "双人复核",
  };

  function ledgerNoteLabel(note) {
    if (note == null || note === "") return "—";
    let s = String(note);
    const mapped =
      VOUCHER_STATUS[s] ||
      INVOICE_STATUS[s] ||
      ORDER_STATUS[s] ||
      APPEAL_STATUS[s] ||
      DUAL_THRESHOLD[s] ||
      ERR_COPY[s];
    if (mapped) return mapped;
    // 残留英文错误码 → 中文
    Object.keys(ERR_COPY).forEach((code) => {
      if (s.includes(code)) s = s.replace(new RegExp(code, "g"), ERR_COPY[code]);
    });
    Object.keys(APPEAL_STATUS).forEach((code) => {
      if (s === code || s.includes(` ${code}`) || s.endsWith(code)) {
        s = s.replace(new RegExp(`\\b${code}\\b`, "g"), APPEAL_STATUS[code]);
      }
    });
    return s
      .replace(/失败退分\s+/g, "")
      .replace(/^差额退分\s+\d+$/g, (m) => m.replace("差额退分", "差额退回积分"))
      .replace(/失败退分/g, "失败已退分")
      .replace(/终态补退\s*/g, "终态补退 · ")
      .replace(/\bAPPROVED\b/g, "已通过")
      .replace(/\bREJECTED\b/g, "已驳回")
      .replace(/\bSUBMITTED\b/g, "已提交")
      .replace(/\bPENDING\b/g, "待处理")
      .replace(/\bISSUED\b/g, "已开票")
      .replace(/\bACTIVE\b/g, "已发布")
      .replace(/\bDRAFT\b/g, "草稿")
      .replace(/\bDISABLED\b/g, "已禁用")
      .replace(/\benabled=true\b/g, "已启用")
      .replace(/\benabled=false\b/g, "已停用")
      .replace(/exiftool validate PASS/g, "样张校验通过")
      .replace(/发布 ACTIVE/g, "样张已发布")
      .replace(/热更新 enabled=true/g, "规格已启用")
      .replace(/热更新 enabled=false/g, "规格已停用")
      .replace(/人工调账/g, "人工调整积分")
      .replace(/调账/g, "调整积分")
      .replace(/剔除/g, "删除")
      .replace(/核销/g, "确认")
      .replace(/策略拒绝\s*[·•]?\s*已拦截/g, "因内容或使用规则未满足要求，系统未予处理")
      .replace(/规则拒绝\s*[·•]?\s*已阻止/g, "因内容或使用规则未满足要求，系统未予处理")
      .replace(/策略拒绝/g, "未满足使用要求")
      .replace(/已拦截/g, "未予处理")
      .replace(/COMPLIANCE_REDLINE_BLOCKED/g, "内容或使用规则未通过")
      .replace(/切换至 primary/g, "切换至主出口")
      .replace(/切换至 backup/g, "切换至备出口")
      .replace(/charge\.dispute\.created[^\n]*/g, "支付争议 · 租户已冻结")
      .replace(/SANDBOX_PAID/g, "已支付")
      .replace(/SANDBOX_MODE/g, "账户模式")
      .replace(/PASS/g, "通过")
      .replace(/FAIL/g, "未通过");
  }

  function openLightbox(src, alt) {
    if (!src) return;
    closeLightbox();
    const backdrop = document.createElement("div");
    backdrop.className = "lightbox-backdrop";
    backdrop.setAttribute("data-lightbox", "1");
    backdrop.innerHTML = `<div class="lightbox-panel" role="dialog" aria-modal="true">
      <button type="button" class="lightbox-close" aria-label="关闭">×</button>
      <img src="${src}" alt="${(alt || "").replace(/"/g, "&quot;")}" />
    </div>`;
    const close = () => closeLightbox();
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop || e.target.classList.contains("lightbox-close")) close();
    });
    document.addEventListener(
      "keydown",
      function onKey(ev) {
        if (ev.key === "Escape") {
          document.removeEventListener("keydown", onKey);
          close();
        }
      }
    );
    document.body.appendChild(backdrop);
  }

  function closeLightbox() {
    document.querySelectorAll("[data-lightbox]").forEach((el) => el.remove());
  }

  function bindThumbLightbox(root) {
    if (!root) return;
    root.querySelectorAll("img[data-lightbox-src], img.thumb, .asset-card img, .lib-card img, .task-row img, td img").forEach((img) => {
      if (img.getAttribute("data-lb-bound")) return;
      img.setAttribute("data-lb-bound", "1");
      img.style.cursor = "zoom-in";
      img.addEventListener("click", (e) => {
        e.stopPropagation();
        openLightbox(img.getAttribute("data-lightbox-src") || img.src, img.alt || "");
      });
    });
  }

  const AUDIT_TYPE = {
    TOTP_OK: "二次验证通过",
    RP001_BLOCK: "在线支付未通过",
    RP002_BLOCK: "内容或使用规则未通过",
    EGRESS_SWITCH: "检测出口切换",
    LOGIN: "登录",
    LOGOUT: "退出",
    SEED_REVOKED: "旧登录方式已失效",
  };

  const QUEUE_NAME = {
    q_isp_cpu: "标准处理队列",
    q_isp_gpu: "Pro 处理队列",
    q_verify_max: "MAX 验真队列",
    q_zip_webhook: "打包与通知队列",
  };

  const QUEUE_STATUS = {
    OK: "正常",
    IDLE: "空闲",
    BACKLOG: "积压",
    DEGRADED: "降级",
  };

  const ROLE_LABEL = {
    rp_merchant: "商家",
    rp_admin: "平台管理员",
    rp_order_support: "订单客服",
    rp_tech_support: "技术客服",
  };

  function mapLabel(dict, key, fallback) {
    if (key == null || key === "") return fallback || "—";
    return dict[key] || fallback || key;
  }

  function userError(codeOrResult, fallback) {
    if (!codeOrResult) return fallback || "操作未成功";
    if (typeof codeOrResult === "string") {
      return ERR_COPY[codeOrResult] || fallback || codeOrResult;
    }
    const code = codeOrResult.code;
    if (code && ERR_COPY[code]) {
      let msg = ERR_COPY[code];
      if (code === "ERR_INSUFFICIENT_CREDITS" && codeOrResult.shortfall != null) {
        msg += `（还需 ${codeOrResult.shortfall}）`;
      }
      if (code === "BATCH_LIMIT_EXCEEDED" && codeOrResult.limit != null) {
        msg = `单批最多 ${codeOrResult.limit} 张，当前已选 ${codeOrResult.selected || "过多"} 张`;
      }
      return msg;
    }
    if (codeOrResult.message && !/HTTP \d+|ERR_[A-Z0-9_]+/.test(codeOrResult.message)) {
      return codeOrResult.message;
    }
    return fallback || (code ? ERR_COPY[code] : null) || "操作未成功，请稍后重试";
  }

  function creditStateLabel(s) {
    return CREDIT_STATE[s] || s || "—";
  }

  function batchStatusLabel(s) {
    return BATCH_STATUS[s] || s || "—";
  }

  /** 全站日期：年/月/日；可选时分秒 */
  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function asDate(input) {
    if (input == null || input === "") return null;
    const d = input instanceof Date ? input : new Date(input);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function formatDate(input) {
    const d = asDate(input);
    if (!d) return "—";
    return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
  }

  function formatDateTime(input) {
    const d = asDate(input);
    if (!d) return "—";
    return `${formatDate(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  }

  function formatTime(input) {
    const d = asDate(input);
    if (!d) return "—";
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  }

  function reportKvTable(rows) {
    return `<table class="cam-param-table report-kv">${rows
      .map(([k, v]) => `<tr><th>${k}</th><td>${v == null || v === "" ? "—" : v}</td></tr>`)
      .join("")}</table>`;
  }

  /** 报告正文（详情层 / 弹窗共用；无报告时给空态，不假装验真） */
  function renderReportBodyHtml(report) {
    if (!report) {
      return `<div class="report-section">
        <div class="report-section-title">处理报告</div>
        <p class="muted" style="margin:0">暂无处理报告。失败项以审图与失败说明为主；此处不展示伪造验真结果。</p>
      </div>`;
    }
    const r = report;
    const sum = r.summary || {};
    const se = r.sightengine || {};
    const hive = r.hive || {};
    const wp = r.writtenParams || {};
    const adv = r.advanced || {};
    const utc = r.utc || r.at || sum.completedAtUtc;
    const local = utc ? formatDateTime(utc) : "—";
    const quick = r.quickCheck || [];
    const tierKey = String(sum.tier || r.tier || "").toLowerCase();
    const isMax = tierKey === "max";
    const catZh = { phone: "手机", dslr: "单反", mirrorless: "无反", action: "运动相机" };
    const tierLabel =
      sum.tierLabel ||
      ({ standard: "Standard", pro: "Pro", max: "MAX" }[tierKey] || sum.tier || "—");

    const dualSection = isMax
      ? `<div class="report-section">
          <div class="report-section-title">双引擎</div>
          ${reportKvTable([
            ["Sightengine", `${se.statusZh || se.status || "—"}${se.score != null ? ` · 分值 ${se.score}` : ""}`],
            ["Hive", `${hive.statusZh || hive.status || "—"}${hive.score != null ? ` · 分值 ${hive.score}` : ""}`],
          ])}
        </div>`
      : `<div class="report-section">
          <div class="report-section-title">双引擎</div>
          <p class="muted" style="margin:0">本档未启用外部验真</p>
        </div>`;

    return `
      <div class="report-section">
        <div class="report-section-title">概要</div>
        ${reportKvTable([
          ["报告编号", sum.reportId || r.id],
          ["完成时间", `${local}${utc ? `（UTC：${utc}）` : ""}`],
          ["任务编号", sum.taskId || r.taskId || "—"],
          ["SKU", sum.sku || "—"],
          ["引擎档位", tierLabel],
          ...(sum.degrade ? [["说明", sum.degrade]] : []),
        ])}
      </div>
      <div class="report-section">
        <div class="report-section-title">快速查看结果</div>
        ${reportKvTable(
          quick.length
            ? quick.map((q) => [q.label, `${q.pass ? "通过" : "未通过"} · ${q.detail || ""}`])
            : [["—", "暂无"]]
        )}
      </div>
      ${dualSection}
      <div class="report-section">
        <div class="report-section-title">成图写入参数</div>
        ${reportKvTable([
          ["平台", wp.platform],
          ["平台规格", wp.recipeName],
          ["是否纯白底", wp.pureWhiteBg],
          ["目标尺寸", wp.targetSize],
          ["体积上限", wp.maxFileSizeMb],
          ["光圈", wp.aperture],
          ["ISO", wp.iso],
          ["快门", wp.shutter_speed],
          ["焦距", wp.focal_length],
          ["白平衡", wp.white_balance],
          ["设备型号", wp.camera_model],
        ])}
      </div>
      ${
        adv.enabled
          ? `<div class="report-section">
        <div class="report-section-title">高级摄影师</div>
        ${reportKvTable([
          ["设备类型", catZh[adv.category] || adv.category],
          ["品牌", adv.camera_make],
          ["型号", adv.camera_model],
          ["预设名称", adv.preset_name],
          ["光圈", adv.aperture],
          ["ISO", adv.iso],
          ["快门", adv.shutter_speed],
          ["焦距", adv.focal_length],
          ["白平衡", adv.white_balance],
        ])}
      </div>`
          : ""
      }`;
  }

  /** 处理报告弹窗 HTML（任务进度等共用；关闭钮在弹窗右上角） */
  function renderReportModalHtml(report) {
    if (!report) return "";
    return `<div class="modal-backdrop" data-close-report>
      <div class="modal report-modal modal-with-close" style="max-width:560px">
        <button type="button" class="modal-close-x" data-close-report aria-label="关闭">×</button>
        <h3>处理报告</h3>
        ${renderReportBodyHtml(report)}
        <div class="modal-actions">
          <button class="btn" type="button" id="dl-report-json">下载 JSON</button>
          <button class="btn btn-primary" type="button" id="dl-report-pdf">下载 PDF</button>
        </div>
      </div>
    </div>`;
  }

  function bindReportModal(root, report, onClose) {
    if (!root || !report) return;
    root.querySelectorAll("[data-close-report]").forEach((el) => {
      el.onclick = (e) => {
        if (e.target.hasAttribute("data-close-report") && typeof onClose === "function") onClose();
      };
    });
    const dlPdf = root.querySelector("#dl-report-pdf");
    const dlJson = root.querySelector("#dl-report-json");
    if (dlPdf) {
      dlPdf.onclick = () => {
        const blob = new Blob([report.pdfText || ""], { type: "application/pdf" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${report.id}.pdf`;
        a.click();
      };
    }
    if (dlJson) {
      dlJson.onclick = () => {
        const blob = new Blob([JSON.stringify(report.json || report, null, 2)], {
          type: "application/json",
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${report.id}.json`;
        a.click();
      };
    }
  }

  function paginate(items, page, pageSize) {
    const list = items || [];
    const size = pageSize || PAGE_SIZE;
    const total = list.length;
    const pages = Math.max(1, Math.ceil(total / size) || 1);
    const p = Math.min(Math.max(1, page || 1), pages);
    const start = (p - 1) * size;
    return {
      page: p,
      pages,
      total,
      pageSize: size,
      slice: list.slice(start, start + size),
    };
  }

  function renderPager(page, pages, total, attrs) {
    if (total <= PAGE_SIZE) return "";
    const extra = attrs || "";
    // 对齐 RpPagination：文案在左，按钮在右
    return `<div class="pager rp-pager" ${extra}>
      <span class="pager-info">第 ${page} / ${pages} 页 · 共 ${total}</span>
      <button type="button" class="btn btn-sm" data-page="prev" ${page <= 1 ? "disabled" : ""}>上一页</button>
      <button type="button" class="btn btn-sm" data-page="next" ${page >= pages ? "disabled" : ""}>下一页</button>
    </div>`;
  }

  function bindPager(root, stateRef, key, onChange) {
    const host = root.querySelector(`[data-pager="${key}"]`) || root.querySelector(".pager");
    if (!host) return;
    host.querySelectorAll("[data-page]").forEach((btn) => {
      btn.onclick = () => {
        const dir = btn.getAttribute("data-page");
        if (dir === "prev") stateRef[key] = Math.max(1, (stateRef[key] || 1) - 1);
        if (dir === "next") stateRef[key] = (stateRef[key] || 1) + 1;
        onChange();
      };
    });
  }

  function closeDialog() {
    document.querySelectorAll("[data-rp-dialog]").forEach((el) => el.remove());
    if (global.__v3DialogEsc) {
      document.removeEventListener("keydown", global.__v3DialogEsc);
      global.__v3DialogEsc = null;
    }
  }

  /** 对齐 RpDialog：标题+关闭；遮罩单击；Esc；正文可滚动；theme:"dark" 用于工作台深色弹窗 */
  function openDialog({ title, bodyHtml, onMount, closeOnBackdrop, theme }) {
    closeDialog();
    const allowBackdrop = closeOnBackdrop !== false;
    const dark = theme === "dark";
    const backdrop = document.createElement("div");
    backdrop.className = `modal-backdrop rp-dialog-backdrop${dark ? " theme-dark" : ""}`;
    backdrop.setAttribute("data-rp-dialog", "1");
    backdrop.innerHTML = `<div class="modal rp-dialog modal-with-close${dark ? " theme-dark" : ""}" role="dialog" aria-modal="true">
      <button type="button" class="modal-close-x" data-dialog-close aria-label="关闭">×</button>
      <div class="rp-dialog-head">
        <strong>${title || ""}</strong>
      </div>
      <div class="rp-dialog-body">${bodyHtml || ""}</div>
    </div>`;
    const panel = backdrop.querySelector(".rp-dialog");
    panel.addEventListener("click", (e) => e.stopPropagation());
    backdrop.addEventListener("click", () => {
      if (allowBackdrop) closeDialog();
    });
    backdrop.querySelectorAll("[data-dialog-close]").forEach((btn) => {
      btn.onclick = () => closeDialog();
    });
    const onEsc = (ev) => {
      if (ev.key === "Escape") closeDialog();
    };
    global.__v3DialogEsc = onEsc;
    document.addEventListener("keydown", onEsc);
    document.body.appendChild(backdrop);
    if (typeof onMount === "function") onMount(backdrop.querySelector(".rp-dialog-body"), backdrop);
    const focusable = backdrop.querySelector("[data-dialog-close]");
    if (focusable) focusable.focus();
    return backdrop;
  }

  function helpBtn(tipId, text) {
    const safe = String(text || "").replace(/"/g, "&quot;");
    return `<button type="button" class="help-q" data-help="${tipId}" data-help-text="${safe}" aria-label="说明">?</button>`;
  }

  function sectionTitle(label, tipText) {
    if (!tipText) return `<h3 class="admin-h3">${label}</h3>`;
    const id = `tip_${Math.random().toString(36).slice(2, 8)}`;
    return `<h3 class="admin-h3 section-title-with-help">${label}${helpBtn(id, tipText)}</h3>`;
  }

  function bindHelpTips(root) {
    if (!root) return;
    root.querySelectorAll("[data-help]").forEach((btn) => {
      if (btn.getAttribute("data-help-bound")) return;
      btn.setAttribute("data-help-bound", "1");
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const existing = btn.parentElement && btn.parentElement.querySelector(".help-popover[data-from='" + btn.getAttribute("data-help") + "']");
        document.querySelectorAll(".help-popover.floating").forEach((p) => p.remove());
        if (existing) {
          existing.remove();
          return;
        }
        const pop = document.createElement("div");
        pop.className = "help-popover floating";
        pop.setAttribute("data-from", btn.getAttribute("data-help"));
        pop.textContent = btn.getAttribute("data-help-text") || "";
        const wrap = btn.closest(".section-title-with-help") || btn.parentElement || root;
        wrap.style.position = wrap.style.position || "relative";
        wrap.appendChild(pop);
        const close = (ev) => {
          if (ev.target === btn || pop.contains(ev.target)) return;
          pop.remove();
          document.removeEventListener("click", close);
        };
        setTimeout(() => document.addEventListener("click", close), 0);
      });
    });
  }

  function emptyRow(colspan, label) {
    return `<tr><td colspan="${colspan}" class="muted empty-cell">暂无 ${label || "数据"}</td></tr>`;
  }

  /** 预设字段中文名（对齐 realphotos-preset-fields；缺项补中文） */
  const PRESET_FIELD_LABELS = {
    id: "预设编号",
    name: "预设名称",
    description: "描述",
    category: "设备类别",
    camera_make: "品牌",
    camera_model: "型号",
    is_public: "可见性",
    is_default: "默认预设",
    iso: "ISO",
    shutter_speed: "快门",
    aperture: "光圈",
    focal_length: "焦距",
    focal_length_equiv: "等效焦距",
    ev_value: "EV 值",
    white_balance: "白平衡",
    metering_mode: "测光模式",
    exposure_mode: "曝光模式",
    // iso = 拍摄档位；iso_range = 机身能力范围（勿当拍摄 ISO）
    iso_range: "相机支持的 ISO 范围",
    shutter_type: "快门类型",
    exposure_compensation: "曝光补偿",
    focus_distance: "对焦距离",
    color_temperature: "色温 (K)",
    scene_mode: "场景模式",
    color_mode: "色彩模式",
    lens_make: "镜头品牌",
    lens_model: "镜头型号",
    sensor_size: "传感器尺寸",
    sensor_type: "传感器类型",
    stabilization: "防抖",
    lens_max_aperture: "镜头最大光圈",
    flash_mode: "闪光模式",
    ambient_light: "环境光",
    image_width: "图像宽度",
    image_height: "图像高度",
    color_depth: "色深",
    image_format: "图像格式",
    color_space: "色彩空间",
    pixel_density: "像素密度",
    image_orientation: "图像方向",
    compression_ratio: "压缩比",
    sharpening: "锐化",
    noise_reduction: "降噪",
    image_description: "图像描述",
    keywords: "关键词",
    gps_mode: "GPS 模式",
    scene_type: "GPS 场景类型",
    gps_latitude: "GPS 纬度",
    gps_longitude: "GPS 经度",
    gps_altitude: "GPS 海拔 (m)",
    author: "作者",
    copyright: "版权声明",
    software: "软件",
    maker_note_template: "MakerNote",
    focal_plane_x_res: "焦平面 X 分辨率",
    focal_plane_y_res: "焦平面 Y 分辨率",
    focal_plane_res_unit: "焦平面分辨率单位",
    burst_sequence: "连拍序号",
    file_number: "文件编号",
    raw_version: "RAW 版本",
  };

  /** 摘要条仅用离散拍摄值，禁止把 iso_range 当主 ISO */
  const PRESET_SHOT_SUMMARY_KEYS = ["iso", "aperture", "shutter_speed", "focal_length", "white_balance"];

  function presetFieldLabel(key) {
    if (PRESET_FIELD_LABELS[key]) return PRESET_FIELD_LABELS[key];
    // 禁止弹窗直接露英文 key：蛇形转可读中文占位
    return String(key || "")
      .split("_")
      .filter(Boolean)
      .map((w) => w)
      .join(" · ");
  }

  function formatApertureNumber(n) {
    if (!Number.isFinite(n)) return String(n);
    // 手机 1.78 vs 1.8 一类标称差：展示一位小数，勿显示成区间
    const one = Math.round(n * 10) / 10;
    return Number.isInteger(one) ? String(one) : one.toFixed(1);
  }

  function formatPresetValue(key, val, preset) {
    if (val == null || val === "") return "—";
    if (key === "category") {
      return { phone: "手机", dslr: "单反", mirrorless: "无反", action: "运动相机" }[val] || val;
    }
    if (key === "is_public") return val === true || val === "true" || val === 1 ? "公开" : "私有";
    if (key === "is_default") return val ? "是" : "否";
    if (key === "aperture" || key === "lens_max_aperture") {
      const n = typeof val === "number" ? val : parseFloat(val);
      if (Number.isFinite(n)) {
        // 与镜头标称仅差小数位时，优先展示镜头标称的一位小数口径
        if (key === "aperture" && preset && preset.lens_max_aperture != null) {
          const lens = Number(preset.lens_max_aperture);
          if (Number.isFinite(lens) && Math.abs(n - lens) < 0.05) {
            return formatApertureNumber(lens);
          }
        }
        return formatApertureNumber(n);
      }
    }
    if (typeof val === "boolean") return val ? "是" : "否";
    if (typeof val === "object") return JSON.stringify(val);
    return String(val);
  }

  /** 预设全量非 AI 字段（工作台「查看全部」与指纹库设备预设详情共用） */
  function presetNonAiKeys(preset) {
    const order = Object.keys(PRESET_FIELD_LABELS);
    const keys = Object.keys(preset || {}).filter((k) => !/^ai_/i.test(k));
    const ranked = [
      ...order.filter((k) => keys.includes(k)),
      ...keys.filter((k) => !order.includes(k)).sort(),
    ];
    return ranked;
  }

  function isPresetEmptyValue(v) {
    return v == null || v === "";
  }

  /**
   * @param {object} preset
   * @param {{ showEmpty?: boolean }} [opts] 默认跳过 null/""，避免大片「—」
   */
  function renderPresetFullTableHtml(preset, opts) {
    const showEmpty = !!(opts && opts.showEmpty);
    const keys = presetNonAiKeys(preset).filter((k) => showEmpty || !isPresetEmptyValue(preset[k]));
    const rows = keys
      .map(
        (k) =>
          `<tr><th>${presetFieldLabel(k)}</th><td>${formatPresetValue(k, preset[k], preset)}</td></tr>`
      )
      .join("");
    return `<table class="detail-kv preset-full-table">${rows || `<tr><td class="muted" colspan="2">暂无参数</td></tr>`}</table>`;
  }

  function renderPresetShotSummaryHtml(preset) {
    if (!preset) return "";
    const chips = PRESET_SHOT_SUMMARY_KEYS.map((k) => {
      if (isPresetEmptyValue(preset[k])) return "";
      return `<span class="pill pill-muted preset-shot-chip"><strong>${presetFieldLabel(k)}</strong> ${formatPresetValue(
        k,
        preset[k],
        preset
      )}</span>`;
    }).filter(Boolean);
    return chips.length ? `<div class="preset-shot-summary">${chips.join("")}</div>` : "";
  }

  function openPresetFullDialog(preset, title) {
    if (!preset) return;
    let showEmpty = false;
    const paint = (body) => {
      if (!body) return;
      body.innerHTML = `
        ${renderPresetShotSummaryHtml(preset)}
        <label class="preset-empty-toggle muted" style="display:flex;align-items:center;gap:6px;margin:8px 0 10px;font-size:12px">
          <input type="checkbox" data-preset-show-empty ${showEmpty ? "checked" : ""} />
          显示空字段
        </label>
        <div data-preset-table>${renderPresetFullTableHtml(preset, { showEmpty })}</div>`;
      const cb = body.querySelector("[data-preset-show-empty]");
      if (cb) {
        cb.onchange = () => {
          showEmpty = !!cb.checked;
          const host = body.querySelector("[data-preset-table]");
          if (host) host.innerHTML = renderPresetFullTableHtml(preset, { showEmpty });
        };
      }
    };
    openDialog({
      title: title || "预设全部参数",
      bodyHtml: "",
      onMount: (body) => paint(body),
    });
  }

  /** 确认框：禁止 window.confirm */
  function confirmAction({ title, message, confirmText, cancelText, danger, onConfirm, onCancel, theme }) {
    openDialog({
      title: title || "请确认",
      theme,
      closeOnBackdrop: false,
      bodyHtml: `<p class="confirm-msg">${message || ""}</p>
        <div class="modal-actions">
          <button type="button" class="btn" data-cancel>${cancelText || "取消"}</button>
          <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" data-ok>${confirmText || "确认"}</button>
        </div>`,
      onMount(body) {
        body.querySelector("[data-cancel]").onclick = () => {
          closeDialog();
          if (onCancel) onCancel();
        };
        body.querySelector("[data-ok]").onclick = () => {
          closeDialog();
          if (onConfirm) onConfirm();
        };
      },
    });
  }

  /** 表单弹窗：字段 [{name,label,type,value,placeholder}]；theme:"dark" 对齐工作台 */
  function openFormDialog({ title, fields, confirmText, onSubmit, theme }) {
    const fieldsHtml = (fields || [])
      .map((f) => {
        if (f.type === "textarea") {
          return `<div class="form-row"><label>${f.label}</label><textarea name="${f.name}" rows="3" placeholder="${f.placeholder || ""}">${f.value != null ? f.value : ""}</textarea></div>`;
        }
        return `<div class="form-row"><label>${f.label}</label><input name="${f.name}" type="${f.type || "text"}" value="${f.value != null ? String(f.value).replace(/"/g, "&quot;") : ""}" placeholder="${f.placeholder || ""}" /></div>`;
      })
      .join("");
    openDialog({
      title: title || "",
      theme,
      closeOnBackdrop: false,
      bodyHtml: `${fieldsHtml}<div class="modal-actions">
          <button type="button" class="btn" data-cancel>取消</button>
          <button type="button" class="btn btn-primary" data-ok>${confirmText || "确认"}</button>
        </div>`,
      onMount(body) {
        body.querySelector("[data-cancel]").onclick = () => closeDialog();
        body.querySelector("[data-ok]").onclick = () => {
          const values = {};
          (fields || []).forEach((f) => {
            const el = body.querySelector(`[name="${f.name}"]`);
            values[f.name] = el ? el.value : "";
          });
          closeDialog();
          if (onSubmit) onSubmit(values);
        };
      },
    });
  }

  global.V3UI = {
    PAGE_SIZE,
    ERR_COPY,
    APPEAL_STATUS,
    userError,
    creditStateLabel,
    batchStatusLabel,
    orderTypeLabel: (k) => mapLabel(ORDER_TYPE, k),
    orderStatusLabel: (k) => mapLabel(ORDER_STATUS, k),
    voucherLabel: (k) => mapLabel(VOUCHER_STATUS, k),
    invoiceLabel: (k) => mapLabel(INVOICE_STATUS, k),
    appealTypeLabel: (k) => mapLabel(APPEAL_TYPE, k),
    appealStatusLabel: (k) => mapLabel(APPEAL_STATUS, k, "未知状态"),
    dualActionLabel: (k) => mapLabel(DUAL_ACTION, k),
    dualThresholdLabel: (k) => mapLabel(DUAL_THRESHOLD, k),
    ledgerTypeLabel: (k) => mapLabel(LEDGER_TYPE, k),
    ledgerNoteLabel,
    auditTypeLabel: (k) => mapLabel(AUDIT_TYPE, k),
    queueNameLabel: (k) => mapLabel(QUEUE_NAME, k),
    queueStatusLabel: (k) => mapLabel(QUEUE_STATUS, k),
    roleLabel: (k) => mapLabel(ROLE_LABEL, k),
    openLightbox,
    closeLightbox,
    bindThumbLightbox,
    openDialog,
    closeDialog,
    helpBtn,
    sectionTitle,
    bindHelpTips,
    emptyRow,
    presetFieldLabel,
    formatPresetValue,
    presetNonAiKeys,
    renderPresetFullTableHtml,
    renderPresetShotSummaryHtml,
    openPresetFullDialog,
    formatDate,
    formatDateTime,
    formatTime,
    renderReportBodyHtml,
    renderReportModalHtml,
    bindReportModal,
    confirmAction,
    openFormDialog,
    paginate,
    renderPager,
    bindPager,
  };
})(window);
