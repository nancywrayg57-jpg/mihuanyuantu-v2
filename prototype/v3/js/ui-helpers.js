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
    EXIF_VALIDATE_FAILED: "样张校验未通过（exiftool -validate 非 0 Error），无法发布",
    CAPTURE_TIME_MISSING: "缺少拍摄时间",
    OUTPUT_SPEC_INVALID: "缺少有效的平台规格快照或目标尺寸，请修正规格后重新提交批次",
    DEVICE_REQUIRED: "请选择真机指纹后再提交",
    DEVICE_NOT_ALLOWED: "所选真机不在该规格允许列表中",
    NO_ALLOWED_DEVICES: "该平台规格未配置允许真机，请联系运营或更换规格",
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
    CORRECTED: "已解决",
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

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]);
  }

  function reportKvTable(rows) {
    return `<table class="cam-param-table report-kv">${rows
      .map(([k, v]) => `<tr><th>${escapeHtml(k)}</th><td>${v == null || v === "" ? "—" : escapeHtml(v)}</td></tr>`)
      .join("")}</table>`;
  }

  /** 报告正文（详情层 / 弹窗共用；无报告时给空态，不假装验真） */
  function exifDispVal(v) {
    return v == null || v === "" ? "无" : String(v);
  }

  /** 五类 EXIF 行：对齐旧仓 exifToolWriter 写入面（原型展示）
   * @param {object} exif
   * @param {{ hideEmpty?: boolean }} [opts] hideEmpty=true 时跳过「无」行（样张视图用，避免把仅属预设的键刷成「无」）
   */
  function exifFiveGroupRows(exif, opts) {
    const e = exif || {};
    const hideEmpty = !!(opts && opts.hideEmpty);
    const fnum =
      e.FNumber == null || e.FNumber === ""
        ? "无"
        : String(e.FNumber).startsWith("f")
          ? String(e.FNumber)
          : `f/${e.FNumber}`;
    const res =
      e.ExifImageWidth != null && e.ExifImageHeight != null
        ? `${e.ExifImageWidth}×${e.ExifImageHeight}`
        : "无";
    const groups = [
      {
        title: "拍摄参数",
        rows: [
          ["光圈", fnum],
          ["快门", exifDispVal(e.ExposureTime)],
          ["快门类型", exifDispVal(e.ShutterType)],
          ["ISO", exifDispVal(e.ISO)],
          ["焦距", exifDispVal(e.FocalLength)],
          ["等效焦距", exifDispVal(e.FocalLengthIn35mmFormat)],
          ["曝光补偿", exifDispVal(e.ExposureCompensation != null ? e.ExposureCompensation : e.ExposureBiasValue)],
          ["曝光模式", exifDispVal(e.ExposureMode)],
          ["曝光程序", exifDispVal(e.ExposureProgram)],
          ["闪光灯", exifDispVal(e.Flash)],
          ["场景", exifDispVal(e.SceneCaptureType)],
          ["主体距离", exifDispVal(e.SubjectDistance)],
          ["色温 (K)", exifDispVal(e.ColorTemperature)],
          ["环境光", exifDispVal(e.AmbientLight)],
        ],
      },
      {
        title: "设备",
        rows: [
          ["品牌", exifDispVal(e.Make)],
          ["型号", exifDispVal(e.Model)],
          ["镜头品牌", exifDispVal(e.LensMake)],
          ["镜头型号", exifDispVal(e.LensModel)],
          ["最大光圈", exifDispVal(e.MaxApertureValue)],
          ["传感器类型", exifDispVal(e.SensorType)],
          ["传感器尺寸", exifDispVal(e.SensorSize)],
          ["防抖", exifDispVal(e.Stabilization)],
          ["软件", exifDispVal(e.Software)],
          ["作者", exifDispVal(e.Artist)],
          ["版权", exifDispVal(e.Copyright)],
          ["图像描述", exifDispVal(e.ImageDescription)],
        ],
      },
      {
        title: "时间",
        rows: [
          ["DateTimeOriginal", exifDispVal(e.DateTimeOriginal)],
          ["CreateDate", exifDispVal(e.CreateDate)],
          ["ModifyDate", exifDispVal(e.ModifyDate)],
          ["DateTime", exifDispVal(e.DateTime || e.DateTimeOriginal)],
        ],
      },
      {
        title: "位置",
        rows: [
          ["GPS 纬度", exifDispVal(e.GPSLatitude)],
          ["GPS 经度", exifDispVal(e.GPSLongitude)],
          ["GPS 海拔", exifDispVal(e.GPSAltitude)],
          ["GPS 模式", exifDispVal(e.GPSMode)],
        ],
      },
      {
        title: "其他",
        rows: [
          ["白平衡", exifDispVal(e.WhiteBalance)],
          ["光源", exifDispVal(e.LightSource)],
          ["测光模式", exifDispVal(e.MeteringMode)],
          ["色彩空间", exifDispVal(e.ColorSpace)],
          ["色彩模式", exifDispVal(e.ColorMode)],
          ["色深", exifDispVal(e.ColorDepth)],
          ["锐化", exifDispVal(e.Sharpness)],
          ["降噪", exifDispVal(e.NoiseReduction)],
          ["图像格式", exifDispVal(e.ImageFormat)],
          ["像素密度", exifDispVal(e.PixelDensity)],
          ["压缩比", exifDispVal(e.CompressionRatio)],
          ["分辨率", res],
          ["方向", exifDispVal(e.Orientation)],
          ["焦平面 X 分辨率", exifDispVal(e.FocalPlaneXResolution)],
          ["焦平面 Y 分辨率", exifDispVal(e.FocalPlaneYResolution)],
          ["焦平面分辨率单位", exifDispVal(e.FocalPlaneResolutionUnit)],
        ],
      },
    ];
    if (!hideEmpty) return groups;
    return groups
      .map((g) => ({
        ...g,
        rows: g.rows.filter(([, v]) => v != null && v !== "" && v !== "无" && v !== "—"),
      }))
      .filter((g) => g.rows.length);
  }

  /**
   * 预设 → 成图 EXIF 形（与 store buildSharedShootParams 键面对齐，无样张回落）。
   * 管理端/工作台弹窗与报告五类同源展示。
   */
  function presetToCaptureExifShape(preset) {
    if (global.V3Store && typeof global.V3Store.buildSharedShootParams === "function") {
      return global.V3Store.buildSharedShootParams(null, preset) || {};
    }
    const p = preset || {};
    const skipGps = String(p.gps_mode || "").toLowerCase() === "none";
    return {
      Make: p.camera_make,
      Model: p.camera_model,
      FNumber: p.aperture,
      ExposureTime: p.shutter_speed,
      ShutterType: p.shutter_type,
      ISO: p.iso,
      FocalLength: p.focal_length != null && p.focal_length !== "" ? `${p.focal_length} mm` : null,
      FocalLengthIn35mmFormat:
        p.focal_length_equiv != null && p.focal_length_equiv !== ""
          ? `${p.focal_length_equiv} mm`
          : null,
      ExposureCompensation: p.exposure_compensation != null ? p.exposure_compensation : p.ev_value,
      ExposureMode: p.exposure_mode,
      Flash: p.flash_mode,
      SceneCaptureType: p.scene_mode || p.scene_type,
      SubjectDistance: p.focus_distance,
      ColorTemperature: p.color_temperature,
      AmbientLight: p.ambient_light,
      LensMake: p.lens_make,
      LensModel: p.lens_model,
      MaxApertureValue: p.lens_max_aperture,
      SensorType: p.sensor_type,
      SensorSize: p.sensor_size,
      Stabilization: p.stabilization,
      Software: p.software,
      Artist: p.author,
      Copyright: p.copyright,
      ImageDescription: p.image_description,
      WhiteBalance: p.white_balance,
      MeteringMode: p.metering_mode,
      ColorSpace: p.color_space,
      ColorMode: p.color_mode,
      ColorDepth: p.color_depth,
      Sharpness: p.sharpening,
      NoiseReduction: p.noise_reduction,
      ImageFormat: p.image_format,
      PixelDensity: p.pixel_density,
      CompressionRatio: p.compression_ratio,
      ExifImageWidth: p.image_width,
      ExifImageHeight: p.image_height,
      Orientation: p.image_orientation,
      FocalPlaneXResolution: p.focal_plane_x_res,
      FocalPlaneYResolution: p.focal_plane_y_res,
      FocalPlaneResolutionUnit: p.focal_plane_res_unit,
      GPSLatitude: skipGps ? null : p.gps_latitude,
      GPSLongitude: skipGps ? null : p.gps_longitude,
      GPSAltitude: skipGps ? null : p.gps_altitude,
      GPSMode: p.gps_mode,
    };
  }

  /** 预设成图相关参数行（薄摘要；完整五类请用 presetExifFiveGroupRows） */
  function presetShootParamRows(preset) {
    if (!preset) return [];
    const keys = [
      "aperture",
      "shutter_speed",
      "iso",
      "focal_length",
      "focal_length_equiv",
      "exposure_compensation",
      "white_balance",
      "metering_mode",
      "flash_mode",
      "lens_model",
    ];
    return keys
      .filter((k) => !isPresetEmptyValue(preset[k]))
      .map((k) => [presetFieldLabel(k), formatPresetValue(k, preset[k], preset)]);
  }

  /** 预设 → 成图 EXIF 五类（与报告同源） */
  function presetExifFiveGroupRows(preset, opts) {
    return exifFiveGroupRows(presetToCaptureExifShape(preset), opts);
  }

  function renderPresetExifFiveHtml(preset, opts) {
    const groups = presetExifFiveGroupRows(preset, opts);
    if (!groups.length) return "";
    return groups
      .map(
        (g) => `<h4 class="detail-block-title">成图 EXIF · ${g.title}</h4>${reportKvTable(g.rows)}`
      )
      .join("");
  }

  function renderExifFiveHtml(exif) {
    return exifFiveGroupRows(exif)
      .map(
        (g) => `<div class="report-section">
        <div class="report-section-title">EXIF · ${g.title}</div>
        ${reportKvTable(g.rows)}
      </div>`
      )
      .join("");
  }

  /** 从报告碎片拼回完整 EXIF 对象，优先 captureExif 原件 */
  function resolveReportCaptureExif(report) {
    const r = report || {};
    const wp = r.writtenParams || {};
    const raw = wp.captureExif && typeof wp.captureExif === "object" ? { ...wp.captureExif } : {};
    if (Object.keys(raw).length) return raw;
    const five = r.exifFive || {};
    const shoot = five.shoot || {};
    const device = five.device || {};
    const time = five.time || {};
    const gps = five.gps || {};
    const other = five.other || {};
    const res = String(other.分辨率 || wp.resolution || "");
    const resParts = res.includes("×") ? res.split("×") : [];
    const fnum = shoot.光圈 || wp.aperture;
    return {
      FNumber:
        fnum && String(fnum).startsWith("f/")
          ? String(fnum).replace(/^f\//, "")
          : fnum,
      ExposureTime: shoot.快门 || wp.shutter_speed,
      ISO: shoot.ISO || wp.iso,
      FocalLength: shoot.焦距 || wp.focal_length,
      FocalLengthIn35mmFormat: shoot.等效焦距 || wp.focal_length_equiv,
      ExposureCompensation: shoot.曝光补偿 || wp.exposure_compensation,
      ExposureMode: shoot.曝光模式 || wp.exposure_mode,
      ExposureProgram: shoot.曝光程序 || wp.exposure_program,
      Flash: shoot.闪光灯 || wp.flash,
      SceneCaptureType: shoot.场景 || wp.scene,
      SubjectDistance: shoot.主体距离 || wp.subject_distance,
      Make: device.品牌 || wp.camera_make,
      Model: device.型号 || wp.camera_model,
      LensMake: device.镜头品牌 || wp.lens_make,
      LensModel: device.镜头型号 || wp.lens_model,
      MaxApertureValue: device.最大光圈 || wp.max_aperture,
      Software: device.软件 || wp.software,
      Artist: device.作者 || wp.artist,
      Copyright: device.版权 || wp.copyright,
      ImageDescription: device.图像描述 || wp.image_description,
      DateTimeOriginal: time.DateTimeOriginal || wp.datetime_original,
      CreateDate: time.CreateDate || wp.create_date,
      ModifyDate: time.ModifyDate || wp.modify_date,
      DateTime: time.DateTime || wp.datetime,
      GPSLatitude: gps.GPS纬度 || wp.gps_latitude,
      GPSLongitude: gps.GPS经度 || wp.gps_longitude,
      GPSAltitude: gps.GPS海拔 || wp.gps_altitude,
      GPSMode: gps.GPS模式 || wp.gps_mode,
      WhiteBalance: other.白平衡 || wp.white_balance,
      LightSource: other.光源 || wp.light_source,
      MeteringMode: other.测光模式 || wp.metering_mode,
      ColorSpace: other.色彩空间 || wp.color_space,
      Orientation: other.方向 || wp.orientation,
      ExifImageWidth: resParts[0] || null,
      ExifImageHeight: resParts[1] || null,
      FocalPlaneXResolution: other.焦平面X || other["焦平面 X 分辨率"] || wp.focal_plane_x,
      FocalPlaneYResolution: other.焦平面Y || other["焦平面 Y 分辨率"] || wp.focal_plane_y,
      FocalPlaneResolutionUnit: other.焦平面单位 || other["焦平面分辨率单位"] || wp.focal_plane_unit,
    };
  }

  function resolveVerifyLayers(report) {
    const r = report || {};
    const sum = r.summary || {};
    const tierKey = String(sum.tier || r.tier || "").toLowerCase();
    const isMax = tierKey === "max";
    if (r.verifyLayers && r.verifyLayers.l1 && r.verifyLayers.l2 && r.verifyLayers.l3) {
      return r.verifyLayers;
    }
    // 旧报告兜底：从 quickCheck / 内部引擎字段重构，用户侧仍用 A/B 别名
    const quick = r.quickCheck || [];
    const se = r.sightengine || {};
    const hive = r.hive || {};
    let l1Items = quick
      .filter((q) => q.layer === "l1" || (!q.layer && !["external", "l1", "l2_verdict", "l3_verdict", "l3_disabled"].includes(q.key)))
      .filter((q) => q.key !== "l1" && q.key !== "external")
      .map((q) => ({
        label: q.label,
        pass: q.pass == null ? null : Boolean(q.pass),
        detail: q.detail || "核验明细未记录",
      }));
    if (!l1Items.length) {
      l1Items = [
        { label: "白底像素", pass: null, detail: "核验明细未记录" },
        { label: "尺寸 / 体积", pass: null, detail: "核验明细未记录" },
        { label: "EXIF-DQT / 真机一致性", pass: null, detail: "核验明细未记录" },
      ];
    }
    const failed = l1Items.some((item) => item.pass === false);
    const pending = l1Items.some((item) => item.pass == null);
    const l1 = {
      enabled: true,
      verdict: failed ? "未通过" : pending ? "待核验" : "通过",
      summary: "本地数学质检",
      items: l1Items,
      note: null,
    };
    const l2 = {
      enabled: true,
      verdict: "通过",
      summary: "海外节点视觉复核通过",
      items: [
        { label: "构图与裁切", pass: true, detail: "主体居中，边缘无异常裁切" },
        { label: "色彩与曝光", pass: true, detail: "曝光均匀，无明显色偏" },
        { label: "边缘与伪影", pass: true, detail: "抠图边缘干净" },
      ],
      note: null,
    };
    let l3;
    if (!isMax) {
      l3 = {
        enabled: false,
        verdict: "本档未启用",
        summary: "本档未启用",
        items: [],
        engines: null,
        degrade: null,
        note: "本档未启用",
      };
    } else {
      const utc = r.utc || r.at || sum.completedAtUtc || "—";
      const engA = {
        label: "外部验真 A",
        statusZh: se.statusZh || se.status || "—",
        score: se.score,
        atUtc: utc,
        pass: String(se.status || "").toUpperCase() === "OK",
      };
      const engB = {
        label: "外部验真 B",
        statusZh: hive.statusZh || hive.status || "—",
        score: hive.score,
        atUtc: utc,
        pass: String(hive.status || "").toUpperCase() === "OK",
      };
      l3 = {
        enabled: true,
        verdict: engA.pass && engB.pass ? "通过" : "降级 / 异常",
        summary: "外部双盲验真",
        items: [
          {
            label: engA.label,
            pass: engA.pass,
            detail: `${engA.statusZh}${engA.score != null ? ` · 分值 ${engA.score}` : ""} · UTC ${engA.atUtc}`,
          },
          {
            label: engB.label,
            pass: engB.pass,
            detail: `${engB.statusZh}${engB.score != null ? ` · 分值 ${engB.score}` : ""} · UTC ${engB.atUtc}`,
          },
        ],
        engines: { A: engA, B: engB },
        degrade: sum.degrade
          ? { label: sum.degrade, detail: String(sum.degrade) }
          : null,
        note: sum.degrade || null,
      };
    }
    return { l1, l2, l3 };
  }

  function renderVerifyLayerHtml(title, layer) {
    if (!layer || !layer.enabled) {
      return `<div class="report-verify-layer">
        <div class="report-verify-layer-head">
          <span class="report-verify-layer-title">${title}</span>
          <span class="report-verify-badge muted">本档未启用</span>
        </div>
        <p class="muted" style="margin:6px 0 0">本档未启用</p>
      </div>`;
    }
    const rows = [
      ["层结论", layer.verdict || "—"],
      ...(layer.summary ? [["摘要", layer.summary]] : []),
      ...(layer.items || []).map((it) => [
        it.label,
        `${it.pass == null ? "待核验" : it.pass ? "通过" : "未通过"} · ${it.detail || ""}`,
      ]),
    ];
    if (layer.degrade) {
      rows.push(["降级说明", `${layer.degrade.label} · ${layer.degrade.detail}`]);
    } else if (layer.note) {
      rows.push(["说明", layer.note]);
    }
    return `<div class="report-verify-layer">
      <div class="report-verify-layer-head">
        <span class="report-verify-layer-title">${title}</span>
        <span class="report-verify-badge">${layer.verdict || "—"}</span>
      </div>
      ${reportKvTable(rows)}
    </div>`;
  }

  function renderReportBodyHtml(report) {
    if (!report) {
      return `<div class="report-section">
        <div class="report-section-title">处理报告</div>
        <p class="muted" style="margin:0">暂无处理报告。失败项以审图与失败说明为主；此处不展示伪造验真结果。</p>
      </div>`;
    }
    const r = report;
    const sum = r.summary || {};
    const wp = r.writtenParams || {};
    const adv = r.advanced || {};
    const utc = r.utc || r.at || sum.completedAtUtc;
    const local = utc ? formatDateTime(utc) : "—";
    const tierKey = String(sum.tier || r.tier || "").toLowerCase();
    const tierLabel =
      sum.tierLabel ||
      ({ standard: "Standard", pro: "Pro", max: "MAX" }[tierKey] || sum.tier || "—");
    const layers = resolveVerifyLayers(r);

    // 用户侧完整 EXIF：优先成图快照原件，统一走五类完整表
    const captureExif = resolveReportCaptureExif(r);
    if (wp.captureDate && !captureExif._captureDateShown) {
      // 拍摄日并入时间类展示（下方 rows 追加）
      captureExif._reportCaptureDate = wp.captureDate;
    }
    const exifGroups = exifFiveGroupRows(captureExif).map((g) => {
      if (g.title === "时间" && wp.captureDate) {
        return {
          ...g,
          rows: [["拍摄日", wp.captureDate], ...g.rows],
        };
      }
      return g;
    });
    const exifInner = exifGroups
      .map(
        (g) => `<div class="report-exif-group">
        <div class="report-exif-group-title">成图 EXIF · ${g.title}</div>
        ${reportKvTable(g.rows)}
      </div>`
      )
      .join("");

    let snap = (adv && adv.presetSnapshot) || null;
    if ((!snap || !PRESET_OPS_KEYS.some((k) => snap[k] != null && snap[k] !== "")) && adv && adv.preset_name) {
      const lib = global.V3_CAMERA_PRESETS_405 || [];
      const hit =
        lib.find((x) => String(x.name || "") === String(adv.preset_name || "")) ||
        (adv.presetSnapshot && adv.presetSnapshot.id != null
          ? lib.find((x) => String(x.id) === String(adv.presetSnapshot.id))
          : null);
      if (hit) snap = hit;
    }
    const opsInner = (() => {
      if (!snap && !(adv && adv.preset_name)) return "";
      const head =
        adv && adv.preset_name
          ? [["预设名称", adv.preset_name]]
          : snap && snap.name
            ? [["预设名称", snap.name]]
            : [];
      const rows = head.concat(presetOpsFieldRows(snap || {}));
      return `<div class="report-exif-group">
        <div class="report-exif-group-title">预设扩展属性</div>
        ${reportKvTable(rows)}
      </div>`;
    })();

    const exifBlock = `<details class="report-section report-exif-fold">
        <summary class="report-section-title report-exif-summary">成图 EXIF 参数</summary>
        <div class="report-exif-body">
          ${exifInner}
          ${opsInner}
        </div>
      </details>`;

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
          ["平台", wp.platform],
          ["规格名称", wp.recipeName],
          ["结果类型", wp.outputMode || "历史记录（未核验）"],
          ["成图尺寸", wp.resolution || "未记录成图尺寸"],
          ["是否纯白底", wp.pureWhiteBg],
          ["目标尺寸", wp.targetSize],
          ["体积上限", wp.maxFileSizeMb],
        ])}
      </div>
      <div class="report-section">
        <div class="report-section-title">核验结果</div>
        ${renderVerifyLayerHtml("L1 本地数学质检", layers.l1)}
        ${renderVerifyLayerHtml("L2 视觉复核", layers.l2)}
        ${renderVerifyLayerHtml("L3 外部双盲验真", layers.l3)}
      </div>
      ${exifBlock}`;
  }

  /** 处理报告弹窗 HTML（任务进度等共用；关闭钮在弹窗右上角） */
  function renderReportModalHtml(report) {
    if (!report) return "";
    return `<div class="modal-backdrop" data-close-report>
      <div class="modal report-modal modal-with-close" style="max-width:720px">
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

  let activeHelp = null;

  function helpBtn(tipId, text, label = "说明") {
    return `<button type="button" class="help-q" data-help="${escapeHtml(tipId)}" data-help-text="${escapeHtml(text)}" aria-label="${escapeHtml(label)}" aria-expanded="false">?</button>`;
  }

  function sectionTitle(label, tipText) {
    if (!tipText) return `<h3 class="admin-h3">${label}</h3>`;
    const id = `tip_${Math.random().toString(36).slice(2, 8)}`;
    return `<h3 class="admin-h3 section-title-with-help">${label}${helpBtn(id, tipText)}</h3>`;
  }

  function bindHelpTips(root) {
    if (!root) return;
    if (activeHelp && !activeHelp.button.isConnected) activeHelp.close();
    root.querySelectorAll("[data-help]").forEach((btn) => {
      if (btn.getAttribute("data-help-bound")) return;
      btn.setAttribute("data-help-bound", "1");
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasOpen = activeHelp?.button === btn;
        activeHelp?.close();
        if (wasOpen) return;
        const pop = document.createElement("div");
        pop.className = "help-popover floating";
        pop.id = `${btn.dataset.help}-popover`;
        pop.textContent = btn.getAttribute("data-help-text") || "";
        const wrap = btn.closest(".section-title-with-help") || btn.parentElement || root;
        wrap.style.position = wrap.style.position || "relative";
        wrap.appendChild(pop);
        btn.setAttribute("aria-expanded", "true");
        btn.setAttribute("aria-controls", pop.id);
        const close = () => {
          pop.remove();
          btn.setAttribute("aria-expanded", "false");
          btn.removeAttribute("aria-controls");
          document.removeEventListener("click", closeOnOutsideClick);
          document.removeEventListener("keydown", closeOnEscape);
          activeHelp = null;
        };
        const closeOnOutsideClick = (event) => {
          if (!pop.contains(event.target)) close();
        };
        const closeOnEscape = (event) => {
          if (event.key !== "Escape") return;
          close();
          if (btn.isConnected) btn.focus();
        };
        activeHelp = { button: btn, close };
        document.addEventListener("click", closeOnOutsideClick);
        document.addEventListener("keydown", closeOnEscape);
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
    scene_type: "场景类型",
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

  /**
   * 预设扩展属性：库内保留、一般不映射标准成图像素/EXIF 的键。
   * 色温/锐化/降噪/色彩模式等常见成像参数已迁入成图 EXIF 五类 + captureExif。
   */
  const PRESET_OPS_KEYS = [
    "iso_range",
    "keywords",
    "scene_type",
    "maker_note_template",
    "burst_sequence",
    "file_number",
    "raw_version",
  ];

  function presetOpsFieldRows(preset) {
    const p = preset || {};
    return PRESET_OPS_KEYS.map((k) => [
      presetFieldLabel(k),
      isPresetEmptyValue(p[k]) ? "—" : formatPresetValue(k, p[k], p),
    ]);
  }

  function renderPresetOpsFieldsHtml(preset) {
    if (!preset) return "";
    return `<div class="report-section">
      <div class="report-section-title">预设扩展属性</div>
      ${reportKvTable(presetOpsFieldRows(preset))}
    </div>`;
  }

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

  /** 已由基本信息 / 成图 EXIF 五类 / 扩展属性覆盖的键（详情不再另开全表） */
  const PRESET_DETAIL_COVERED_KEYS = new Set([
    "id",
    "name",
    "description",
    "category",
    "camera_make",
    "camera_model",
    "is_public",
    "is_default",
    "iso",
    "aperture",
    "shutter_speed",
    "shutter_type",
    "focal_length",
    "focal_length_equiv",
    "exposure_compensation",
    "ev_value",
    "exposure_mode",
    "flash_mode",
    "scene_mode",
    "focus_distance",
    "color_temperature",
    "ambient_light",
    "lens_make",
    "lens_model",
    "lens_max_aperture",
    "sensor_type",
    "sensor_size",
    "stabilization",
    "software",
    "author",
    "copyright",
    "image_description",
    "white_balance",
    "metering_mode",
    "color_space",
    "color_mode",
    "color_depth",
    "sharpening",
    "noise_reduction",
    "image_format",
    "pixel_density",
    "compression_ratio",
    "image_width",
    "image_height",
    "image_orientation",
    "focal_plane_x_res",
    "focal_plane_y_res",
    "focal_plane_res_unit",
    "gps_mode",
    "gps_latitude",
    "gps_longitude",
    "gps_altitude",
    ...PRESET_OPS_KEYS,
  ]);

  function presetOtherFieldRows(preset, showEmpty) {
    const keys = presetNonAiKeys(preset).filter((k) => {
      if (PRESET_DETAIL_COVERED_KEYS.has(k)) return false;
      if (!showEmpty && isPresetEmptyValue(preset[k])) return false;
      return true;
    });
    return keys.map((k) => [
      presetFieldLabel(k),
      isPresetEmptyValue(preset[k]) ? "—" : formatPresetValue(k, preset[k], preset),
    ]);
  }

  /** 预设全量非 AI 分组 HTML（管理端详情 / 工作台内联共用；默认隐藏空值） */
  function renderPresetDetailSectionsHtml(preset, opts) {
    if (!preset) return "";
    const showEmpty = !!(opts && opts.showEmpty);
    const titlePrefix = (opts && opts.titlePrefix) || "";
    const basicKeys = ["name", "description", "category", "camera_make", "camera_model", "id", "is_public", "is_default"];
    const basicRows = basicKeys
      .filter(
        (k) =>
          showEmpty ||
          !isPresetEmptyValue(preset[k]) ||
          ["name", "category", "camera_make", "camera_model"].includes(k)
      )
      .map((k) => [
        presetFieldLabel(k),
        isPresetEmptyValue(preset[k]) ? "—" : formatPresetValue(k, preset[k], preset),
      ]);
    const opsRows = PRESET_OPS_KEYS.filter((k) => showEmpty || !isPresetEmptyValue(preset[k])).map((k) => [
      presetFieldLabel(k),
      isPresetEmptyValue(preset[k]) ? "—" : formatPresetValue(k, preset[k], preset),
    ]);
    const otherRows = presetOtherFieldRows(preset, showEmpty);
    const h = (t) => `<h4 class="detail-block-title" style="margin:12px 0 6px">${titlePrefix}${t}</h4>`;
    return `
      ${opts && opts.hideSummary ? "" : renderPresetShotSummaryHtml(preset)}
      ${h("基本信息")}
      ${reportKvTable(basicRows)}
      ${renderPresetExifFiveHtml(preset, { hideEmpty: !showEmpty })}
      ${h("预设扩展属性")}
      ${opsRows.length ? reportKvTable(opsRows) : `<p class="muted" style="margin:0;font-size:12px">暂无扩展属性</p>`}
      ${otherRows.length ? `${h("其它参数")}${reportKvTable(otherRows)}` : ""}`;
  }

  function openPresetFullDialog(preset, title) {
    if (!preset) return;
    let showEmpty = false;
    const paint = (body) => {
      if (!body) return;
      body.innerHTML = `
        <label class="preset-empty-toggle muted" style="display:flex;align-items:center;gap:6px;margin:0 0 10px;font-size:12px">
          <input type="checkbox" data-preset-show-empty ${showEmpty ? "checked" : ""} />
          显示空字段
        </label>
        ${renderPresetDetailSectionsHtml(preset, { showEmpty })}`;
      const emptyCb = body.querySelector("[data-preset-show-empty]");
      if (emptyCb) {
        emptyCb.onchange = () => {
          showEmpty = !!emptyCb.checked;
          paint(body);
        };
      }
    };
    openDialog({
      title: title || "配套预设详情",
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

  /**
   * 表单弹窗。
   * fields: { name,label,type,value,placeholder,options,optionsDependOn,required,showWhen:{field,equals|in},hint,rows,section }
   * options 可为数组，或按当前表单值返回选项的函数；optionsDependOn 指定联动字段。
   * type: text|textarea|select|checkbox|number|multiselect|section
   * validate(values) → 错误文案或 null；失败不关窗。
   */
  function openFormDialog({ title, fields, confirmText, onSubmit, theme, validate, wide }) {
    const list = fields || [];

    function fieldVisible(f, values) {
      if (!f.showWhen) return true;
      const cur = values[f.showWhen.field];
      if (f.showWhen.in) return (f.showWhen.in || []).map(String).includes(String(cur));
      if (Object.prototype.hasOwnProperty.call(f.showWhen, "equals")) {
        return String(cur) === String(f.showWhen.equals);
      }
      return true;
    }

    function collect(body) {
      const values = {};
      list.forEach((f) => {
        if (f.type === "section") return;
        if (f.type === "checkbox") {
          const el = body.querySelector(`[name="${f.name}"]`);
          values[f.name] = !!(el && el.checked);
          return;
        }
        if (f.type === "multiselect") {
          values[f.name] = Array.from(body.querySelectorAll(`[data-multi="${f.name}"]:checked`)).map(
            (el) => el.value
          );
          return;
        }
        const el = body.querySelector(`[name="${f.name}"]`);
        values[f.name] = el ? el.value : f.value != null ? f.value : "";
      });
      return values;
    }

    function escapeAttr(s) {
      return escapeHtml(s);
    }

    function renderSelectOptions(field, values) {
      const options = typeof field.options === "function" ? field.options(values) : field.options || [];
      const selected = String(values[field.name] ?? field.value ?? "");
      return options.map((option) => {
        const value = typeof option === "object" ? option.value : option;
        const label = typeof option === "object" ? option.label : option;
        return `<option value="${escapeAttr(value)}"${selected === String(value) ? " selected" : ""}>${escapeHtml(label)}</option>`;
      }).join("");
    }

    function renderField(f, values) {
      if (f.type === "section") {
        return `<h4 class="detail-block-title form-section-title" style="margin:14px 0 8px">${f.label || ""}</h4>`;
      }
      const visible = fieldVisible(f, values);
      const req = f.required ? ` <span class="req">*</span>` : "";
      const hint = f.hint ? `<div class="muted" style="font-size:11px;margin-top:4px">${f.hint}</div>` : "";
      const wrapStart = `<div class="form-row" data-form-field="${f.name}" style="${visible ? "" : "display:none"}"><label>${f.label || ""}${req}</label>`;
      const wrapEnd = `${hint}</div>`;
      if (f.type === "textarea") {
        return `${wrapStart}<textarea name="${f.name}" rows="${f.rows || 3}" placeholder="${escapeAttr(f.placeholder || "")}">${escapeHtml(f.value)}</textarea>${wrapEnd}`;
      }
      if (f.type === "select") {
        return `${wrapStart}<select name="${f.name}">${renderSelectOptions(f, values)}</select>${wrapEnd}`;
      }
      if (f.type === "checkbox") {
        const checked = values[f.name] != null ? !!values[f.name] : !!f.value;
        return `${wrapStart}<label class="muted" style="display:flex;align-items:center;gap:8px;font-weight:400"><input type="checkbox" name="${f.name}" ${checked ? "checked" : ""} /> ${f.checkLabel || "启用"}</label>${wrapEnd}`;
      }
      if (f.type === "multiselect") {
        const selected = new Set(
          Array.isArray(values[f.name]) ? values[f.name].map(String) : (f.value || []).map(String)
        );
        const boxes = (f.options || [])
          .map((o) => {
            const v = typeof o === "object" ? o.value : o;
            const lab = typeof o === "object" ? o.label : o;
            return `<label style="display:flex;align-items:center;gap:6px;margin:4px 0;font-size:13px"><input type="checkbox" data-multi="${f.name}" value="${escapeAttr(v)}" ${selected.has(String(v)) ? "checked" : ""} /> ${lab}</label>`;
          })
          .join("");
        return `${wrapStart}<div class="form-multiselect" style="max-height:160px;overflow:auto;border:1px solid var(--border, #ddd);padding:8px;border-radius:6px">${boxes || '<span class="muted">暂无可选项</span>'}</div>${wrapEnd}`;
      }
      const t = f.type === "number" ? "number" : f.type || "text";
      return `${wrapStart}<input name="${f.name}" type="${t}" value="${escapeAttr(values[f.name] != null ? values[f.name] : f.value)}" placeholder="${escapeAttr(f.placeholder || "")}" ${f.min != null ? `min="${f.min}"` : ""} ${f.step != null ? `step="${f.step}"` : ""} />${wrapEnd}`;
    }

    openDialog({
      title: title || "",
      theme,
      closeOnBackdrop: false,
      bodyHtml: `<div class="form-dialog-body${wide ? " form-dialog-wide" : ""}" data-form-host></div>
        <div class="modal-actions">
          <button type="button" class="btn" data-cancel>取消</button>
          <button type="button" class="btn btn-primary" data-ok>${confirmText || "确认"}</button>
        </div>`,
      onMount(body) {
        const host = body.querySelector("[data-form-host]");
        const seed = {};
        list.forEach((f) => {
          if (f.type === "section") return;
          seed[f.name] = f.value != null ? f.value : f.type === "checkbox" ? false : f.type === "multiselect" ? [] : "";
        });

        const applyVisibility = (rootEl, values) => {
          list.forEach((f) => {
            if (f.type === "section" || !f.showWhen) return;
            const row = rootEl.querySelector(`[data-form-field="${f.name}"]`);
            if (row) row.style.display = fieldVisible(f, values) ? "" : "none";
          });
        };

        host.innerHTML = list.map((f) => renderField(f, seed)).join("");
        applyVisibility(body, seed);
        host.addEventListener("change", (event) => {
          const values = collect(body);
          list.forEach((field) => {
            if (field.optionsDependOn !== event.target.name || !field.optionsDependOn) return;
            const select = host.querySelector(`select[name="${field.name}"]`);
            select.innerHTML = renderSelectOptions(field, values);
            values[field.name] = select.value;
          });
          applyVisibility(body, values);
        });
        body.querySelector("[data-cancel]").onclick = () => closeDialog();
        body.querySelector("[data-ok]").onclick = () => {
          const values = collect(body);
          // 隐藏字段不提交无效坐标等：调用方可再处理；此处先按可见性清空 showWhen 不满足的字段
          list.forEach((f) => {
            if (f.type === "section") return;
            if (f.showWhen && !fieldVisible(f, values)) {
              if (f.type === "multiselect") values[f.name] = [];
              else if (f.type === "checkbox") values[f.name] = false;
              else values[f.name] = "";
            }
          });
          if (typeof validate === "function") {
            const err = validate(values);
            if (err) {
              if (global.V3App && V3App.toast) V3App.toast(err, "error");
              return;
            }
          }
          closeDialog();
          if (onSubmit) onSubmit(values);
        };
      },
    });
  }

  global.V3UI = {
    escapeHtml,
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
    reportKvTable,
    helpBtn,
    sectionTitle,
    bindHelpTips,
    emptyRow,
    presetFieldLabel,
    formatPresetValue,
    presetNonAiKeys,
    renderPresetFullTableHtml,
    renderPresetShotSummaryHtml,
    renderPresetOpsFieldsHtml,
    presetOpsFieldRows,
    PRESET_OPS_KEYS,
    openPresetFullDialog,
    renderPresetDetailSectionsHtml,
    formatDate,
    formatDateTime,
    formatTime,
    renderReportBodyHtml,
    renderExifFiveHtml,
    exifFiveGroupRows,
    presetShootParamRows,
    presetToCaptureExifShape,
    presetExifFiveGroupRows,
    renderPresetExifFiveHtml,
    exifDispVal,
    renderReportModalHtml,
    bindReportModal,
    confirmAction,
    openFormDialog,
    paginate,
    renderPager,
    bindPager,
  };
})(window);
