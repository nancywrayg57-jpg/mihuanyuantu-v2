(function (global) {
  const pages = { devices: 1, recipes: 1, presets: 1 };
  let tab = "recipes";
  let deviceFilter = { type: "", brand: "", model: "", q: "" };
  let presetFilter = { category: "", make: "", q: "" };
  function deviceStatusLabel(s) {
    if (s === "ACTIVE" || s === "PUBLISHED") return "已发布";
    if (s === "DRAFT") return "草稿";
    if (s === "CANARY") return "灰度";
    if (s === "DEPRECATED") return "已下线";
    return s || "—";
  }

  const TYPE_ZH = { phone: "手机", dslr: "单反", mirrorless: "无反", action: "运动相机" };

  function presetsList() {
    return global.V3_CAMERA_PRESETS_405 || [];
  }

  function companionLabel(presetId) {
    if (!presetId) return "将使用样张 EXIF 派生拍摄参数";
    const p = presetsList().find((x) => String(x.id) === String(presetId));
    if (!p) return `#${presetId}`;
    return V3Store.presetDisplayName ? V3Store.presetDisplayName(p) : p.name || `#${presetId}`;
  }

  function deviceLabel(d) {
    if (!d) return "—";
    return V3Store.deviceDisplayName ? V3Store.deviceDisplayName(d) : d.displayName || d.device_model || d.name;
  }

  function allowedDevicesLabel(row) {
    const ids = row.allowedDeviceIds || [];
    if (!ids.length) return "未配置（用户侧无真机可选）";
    const devices = V3Store.getState().deviceTemplates || [];
    const names = ids
      .map((id) => {
        const d = devices.find((x) => x.id === id);
        return d ? deviceLabel(d) : id;
      })
      .filter(Boolean);
    return names.length ? names.join("、") : "未配置（用户侧无真机可选）";
  }

  function recipeDetailRows(row) {
    return [
      ["平台", row.platform || "—"],
      ["规格名称", row.name || "—"],
      ["是否纯白底", row.pureWhiteBg === true ? "是" : row.pureWhiteBg === false ? "否" : "—"],
      ["目标尺寸", row.targetSize || "—"],
      ["体积上限", row.maxFileSizeMb != null ? `${row.maxFileSizeMb} MB` : "—"],
      ["主体占比 / 其它约束", [row.subjectRatio, row.constraints].filter(Boolean).join("；") || "—"],
      ["真机选择", allowedDevicesLabel(row)],
      ["启用状态", row.enabled ? "启用" : "停用"],
      ["生效时间", row.hotUpdatedAt ? V3UI.formatDateTime(row.hotUpdatedAt) : "—"],
    ];
  }

  function publishedDeviceOptions() {
    return (V3Store.getState().deviceTemplates || [])
      .filter((d) => d.status === "ACTIVE" || d.status === "PUBLISHED")
      .map((d) => ({ value: d.id, label: deviceLabel(d) }));
  }

  function opt(fieldKey, deviceType, current) {
    const api = global.V3PresetFormOptions;
    if (api && api.optionsForPresetField) return api.optionsForPresetField(fieldKey, deviceType || "", current);
    return [];
  }

  function isSelectField(key) {
    const set = global.V3PresetFormOptions && V3PresetFormOptions.PRESET_SELECT_FIELD_KEYS;
    return set ? set.has(key) : false;
  }

  function openAddRecipeDialog(root) {
    const defaults = V3Store.recipeDefaultsForPlatform
      ? V3Store.recipeDefaultsForPlatform("amazon")
      : { targetSize: "2000×2000", maxFileSizeMb: 10, subjectRatio: "主体占比 ≥ 85%", constraints: "背景须为纯白", pureWhiteBg: true };
    V3UI.openFormDialog({
      title: "添加新平台规格",
      confirmText: "添加",
      wide: true,
      fields: [
        {
          name: "platform",
          label: "平台",
          type: "select",
          required: true,
          value: "amazon",
          options: [
            { value: "amazon", label: "amazon" },
            { value: "temu", label: "temu" },
            { value: "tiktok", label: "tiktok" },
            { value: "shopify", label: "shopify" },
            { value: "custom", label: "custom（其它）" },
          ],
        },
        { name: "name", label: "规格名称", type: "text", required: true, value: "", placeholder: "显示给商家的名称" },
        {
          name: "pureWhiteBg",
          label: "是否纯白底",
          type: "select",
          value: defaults.pureWhiteBg ? "true" : "false",
          options: [
            { value: "true", label: "是" },
            { value: "false", label: "否" },
          ],
        },
        { name: "targetSize", label: "目标尺寸", type: "text", required: true, value: defaults.targetSize || "1200×1200", placeholder: "如 2000×2000" },
        {
          name: "maxFileSizeMb",
          label: "体积上限 MB",
          type: "number",
          value: defaults.maxFileSizeMb != null ? defaults.maxFileSizeMb : 10,
          min: 1,
          step: 1,
        },
        {
          name: "subjectRatio",
          label: "主体占比 / 其它约束",
          type: "textarea",
          value: [defaults.subjectRatio, defaults.constraints].filter(Boolean).join("\n"),
          placeholder: "主体占比与其它约束，可分行",
          rows: 3,
        },
        {
          name: "allowedDeviceIds",
          label: "真机选择",
          type: "multiselect",
          value: [],
          options: publishedDeviceOptions(),
          hint: "仅已发布真机可选；可多选",
        },
        {
          name: "enabled",
          label: "启用状态",
          type: "checkbox",
          value: false,
          checkLabel: "启用（勾选后写入生效时间）",
        },
      ],
      validate: (values) => {
        if (!(values.platform || "").trim()) return "请选择平台";
        if (!(values.name || "").trim()) return "请填写规格名称";
        if (!V3Store.parseOutputSize(values.targetSize)) return "目标尺寸须填写为宽×高，且宽高均为正整数（例如 2000×2000）";
        return null;
      },
      onSubmit: (values) => {
        const parts = String(values.subjectRatio || "")
          .split(/\n|；|;/)
          .map((s) => s.trim())
          .filter(Boolean);
        const r = V3Store.addRecipe({
          platform: values.platform,
          name: values.name,
          pureWhiteBg: values.pureWhiteBg,
          targetSize: values.targetSize,
          maxFileSizeMb: values.maxFileSizeMb,
          subjectRatio: parts[0] || "—",
          constraints: parts.slice(1).join("；") || parts[0] || "—",
          allowedDeviceIds: values.allowedDeviceIds || [],
          enabled: !!values.enabled,
        });
        V3App.toast(r.ok ? "已添加新平台规格" : V3UI.userError(r) || r.message, r.ok ? "ok" : "error");
        if (r.ok) {
          pages.recipes = 1;
          tab = "recipes";
          render(root);
        }
      },
    });
  }

  function presetFormField(name, label, type, extra) {
    const e = extra || {};
    const base = { name, label, type: type || "text", value: e.value != null ? e.value : "", required: !!e.required };
    if (e.placeholder) base.placeholder = e.placeholder;
    if (e.showWhen) base.showWhen = e.showWhen;
    if (e.hint) base.hint = e.hint;
    if (e.rows) base.rows = e.rows;
    if (type === "select") {
      if (e.deviceScoped) {
        base.optionsDependOn = "category";
        base.options = (values) => opt(name, values.category);
      } else {
        base.options = e.options || opt(name, "phone", base.value);
      }
    }
    return Object.assign(base, e.more || {});
  }

  function openAddPresetDialog(root) {
    const { dictionaryValues } = global.V3PresetFormOptions;
    const isoOptions = dictionaryValues("iso");
    const whiteBalanceOptions = dictionaryValues("white_balance");
    const fields = [
      { type: "section", label: "基本信息" },
      presetFormField("name", "预设名称", "text", { required: true, placeholder: "如 iPhone 15 Pro · 室内人像" }),
      presetFormField("description", "描述", "textarea", { rows: 2 }),
      presetFormField("category", "设备类别", "select", {
        required: true,
        value: "phone",
        options: [
          { value: "phone", label: "手机" },
          { value: "dslr", label: "单反" },
          { value: "mirrorless", label: "无反" },
          { value: "action", label: "运动相机" },
        ],
      }),
      presetFormField("camera_make", "品牌", "select", { required: true, deviceScoped: true }),
      presetFormField("camera_model", "型号", "select", { required: true, deviceScoped: true }),
      {
        name: "is_public",
        label: "可见性",
        type: "select",
        value: "0",
        options: [
          { value: "0", label: "私有" },
          { value: "1", label: "公开" },
        ],
      },
      { type: "section", label: "拍摄参数" },
      presetFormField("iso", "ISO", "select", { required: true, value: isoOptions.includes("100") ? "100" : isoOptions[0] }),
      presetFormField("shutter_speed", "快门", "select", { required: true, value: "1/125" }),
      presetFormField("aperture", "光圈", "select", { required: true, value: "2.8" }),
      presetFormField("focal_length", "焦距", "select", { required: true, value: "6.0" }),
      presetFormField("focal_length_equiv", "等效焦距", "select", { value: "24" }),
      presetFormField("ev_value", "EV 值", "select", { value: "0" }),
      presetFormField("white_balance", "白平衡", "select", { value: whiteBalanceOptions.includes("Auto") ? "Auto" : "" }),
      presetFormField("metering_mode", "测光模式", "select", { value: "Matrix" }),
      presetFormField("exposure_mode", "曝光模式", "select", { value: "Program" }),
      presetFormField("iso_range", "ISO 范围", "select"),
      presetFormField("shutter_type", "快门类型", "select", { value: "Electronic" }),
      presetFormField("exposure_compensation", "曝光补偿", "text", { value: "0" }),
      presetFormField("focus_distance", "对焦距离", "text", { placeholder: "如 0.5" }),
      presetFormField("color_temperature", "色温 (K)", "number", { value: 5500 }),
      presetFormField("scene_mode", "场景模式", "select"),
      presetFormField("color_mode", "色彩模式", "select", { value: "Standard" }),
      presetFormField("lens_make", "镜头品牌", "select", { deviceScoped: true }),
      presetFormField("lens_model", "镜头型号", "select", { deviceScoped: true }),
      presetFormField("sensor_size", "传感器尺寸", "select", { deviceScoped: true }),
      presetFormField("sensor_type", "传感器类型", "select", { deviceScoped: true }),
      presetFormField("stabilization", "防抖", "select", { deviceScoped: true }),
      presetFormField("lens_max_aperture", "镜头最大光圈", "select", { value: "1.8" }),
      presetFormField("flash_mode", "闪光模式", "select", { value: "Off" }),
      presetFormField("ambient_light", "环境光", "text", { value: "Natural Light" }),
      presetFormField("image_width", "图像宽度", "number", { value: 4032 }),
      presetFormField("image_height", "图像高度", "number", { value: 3024 }),
      presetFormField("color_depth", "色深", "select", { value: "8" }),
      presetFormField("image_format", "图像格式", "select", { value: "JPEG" }),
      presetFormField("color_space", "色彩空间", "select", { value: "sRGB" }),
      presetFormField("software", "软件", "select"),
      presetFormField("pixel_density", "像素密度", "number", { value: 72 }),
      presetFormField("image_orientation", "图像方向", "select", { value: "landscape" }),
      presetFormField("compression_ratio", "压缩比", "select", { value: "8" }),
      presetFormField("sharpening", "锐化", "select", { value: "50" }),
      presetFormField("noise_reduction", "降噪", "select", { value: "25" }),
      presetFormField("image_description", "图像描述", "text"),
      presetFormField("keywords", "关键词", "text"),
      { type: "section", label: "EXIF / GPS" },
      presetFormField("gps_mode", "GPS 模式", "select", {
        required: true,
        value: "fixed",
        options: [
          { value: "none", label: "不写入 GPS" },
          { value: "fixed", label: "固定坐标（手动填写）" },
          { value: "random_by_scene", label: "按场景随机生成" },
        ],
      }),
      presetFormField("gps_latitude", "纬度", "number", {
        required: true,
        value: "23.1291",
        step: "any",
        showWhen: { field: "gps_mode", equals: "fixed" },
      }),
      presetFormField("gps_longitude", "经度", "number", {
        required: true,
        value: "113.2644",
        step: "any",
        showWhen: { field: "gps_mode", equals: "fixed" },
      }),
      presetFormField("gps_altitude", "海拔 (m)", "number", {
        required: true,
        value: "30",
        step: "any",
        showWhen: { field: "gps_mode", equals: "fixed" },
      }),
      presetFormField("scene_type", "GPS 场景类型", "select", { value: "urban" }),
      presetFormField("maker_note_template", "MakerNote", "select"),
      presetFormField("focal_plane_x_res", "焦平面 X 分辨率", "number", { value: 14400 }),
      presetFormField("focal_plane_y_res", "焦平面 Y 分辨率", "number", { value: 14400 }),
      presetFormField("focal_plane_res_unit", "焦平面分辨率单位", "number", { value: 3 }),
      presetFormField("burst_sequence", "连拍序号", "text"),
      presetFormField("file_number", "文件编号", "text"),
      presetFormField("raw_version", "RAW 版本", "text"),
      { type: "section", label: "版权信息" },
      presetFormField("author", "作者", "text"),
      presetFormField("copyright", "版权声明", "textarea", { rows: 2 }),
    ];

    V3UI.openFormDialog({
      title: "新增配套预设",
      confirmText: "创建",
      wide: true,
      fields,
      validate: (values) => {
        const need = [
          ["name", "预设名称"],
          ["category", "设备类别"],
          ["camera_make", "品牌"],
          ["camera_model", "型号"],
          ["iso", "ISO"],
          ["shutter_speed", "快门"],
          ["aperture", "光圈"],
          ["focal_length", "焦距"],
          ["gps_mode", "GPS 模式"],
        ];
        for (const [k, lab] of need) {
          if (values[k] == null || String(values[k]).trim() === "") return `请填写${lab}`;
        }
        const parameterError = V3Store.validatePresetParameters(values);
        if (parameterError) return parameterError;
        if (String(values.gps_mode) === "fixed") {
          if (values.gps_latitude === "" || values.gps_latitude == null) return "固定坐标须填写纬度";
          if (values.gps_longitude === "" || values.gps_longitude == null) return "固定坐标须填写经度";
          if (values.gps_altitude === "" || values.gps_altitude == null) return "固定坐标须填写海拔";
        }
        return null;
      },
      onSubmit: (values) => {
        const r = V3Store.addPreset(values);
        V3App.toast(r.ok ? "已新增预设" : V3UI.userError(r) || r.message, r.ok ? "ok" : "error");
        if (r.ok) {
          pages.presets = 1;
          tab = "presets";
          presetFilter = { category: "", make: "", q: "" };
          render(root);
        }
      },
    });
  }

  function openEditPresetDialog(root, preset) {
    const changeOptions = (field) => [
      { value: "", label: `保留当前值（${preset[field] ?? "未设置"}）` },
      ...opt(field, preset.category).filter((option) => option.value),
    ];
    V3UI.openFormDialog({
      title: "编辑配套预设",
      confirmText: "保存",
      fields: [
        presetFormField("name", "预设名称", "text", { value: preset.name, required: true }),
        presetFormField("description", "描述", "textarea", { value: preset.description, rows: 2 }),
        presetFormField("white_balance", "白平衡", "select", { options: changeOptions("white_balance") }),
        presetFormField("iso", "ISO", "select", { options: changeOptions("iso") }),
      ],
      validate: (values) => !String(values.name || "").trim() ? "请填写预设名称" : V3Store.validatePresetParameters(values),
      onSubmit: (values) => {
        const result = V3Store.updatePreset(preset.id, values);
        V3App.toast(result.ok ? "预设已保存" : V3UI.userError(result) || result.message, result.ok ? "ok" : "error");
        if (result.ok) render(root);
      },
    });
  }

  const EXIF_ZH = {
    Make: "制造商",
    Model: "型号",
    LensMake: "镜头品牌",
    LensModel: "镜头型号",
    MaxApertureValue: "最大光圈",
    FocalLength: "焦距",
    FocalLengthIn35mmFormat: "等效焦距",
    FocalPlaneXResolution: "焦平面 X 分辨率",
    FocalPlaneYResolution: "焦平面 Y 分辨率",
    FocalPlaneResolutionUnit: "焦平面分辨率单位",
    FNumber: "光圈",
    ApertureValue: "光圈值",
    ExposureTime: "快门",
    ShutterSpeedValue: "快门速度值",
    ISO: "ISO",
    ISOSpeedRatings: "ISO",
    ExposureCompensation: "曝光补偿",
    ExposureBiasValue: "曝光补偿",
    ExposureMode: "曝光模式",
    ExposureProgram: "曝光程序",
    MeteringMode: "测光模式",
    WhiteBalance: "白平衡",
    LightSource: "光源",
    Flash: "闪光灯",
    SceneCaptureType: "场景",
    SubjectDistance: "主体距离",
    ColorSpace: "色彩空间",
    ExifImageWidth: "图像宽度",
    ExifImageHeight: "图像高度",
    Orientation: "方向",
    DateTime: "DateTime",
    DateTimeOriginal: "拍摄时间",
    CreateDate: "CreateDate",
    ModifyDate: "ModifyDate",
    Software: "软件",
    Artist: "作者",
    Copyright: "版权",
    ImageDescription: "图像描述",
    GPSLatitude: "GPS 纬度",
    GPSLongitude: "GPS 经度",
    GPSAltitude: "GPS 海拔",
  };

  const VALIDATE_HINT =
    "核验标准：exiftool -validate 0 Error = 通过；出现 Error 则不通过，并记录失败原因。";

  function dqtSummary(row) {
    if (row.dqt_status === "extracted" && (row.dqt_luma_hash || row.dqt_chroma_hash)) {
      const parts = [];
      if (row.dqt_luma_hash) parts.push(`亮度 ${row.dqt_luma_hash}`);
      if (row.dqt_chroma_hash) parts.push(`色度 ${row.dqt_chroma_hash}`);
      return `已提取 · ${parts.join(" / ")}`;
    }
    if (row.dqt_status === "invalid") return "未提取 / 无效";
    return "—";
  }

  function deviceFingerprintRows(row) {
    const passed = row.exif_validate_passed === true || row.validate === "PASS";
    return [
      ["展示名称", deviceLabel(row)],
      ["样张名称 / 文件名", row.name || "—"],
      ["设备型号", row.device_model || "—"],
      ["品牌", row.device_brand || "—"],
      ["设备类别", TYPE_ZH[row.device_type] || row.device_type || "—"],
      ["色度抽样", row.subsampling || "未提取 / 无效"],
      ["DQT", dqtSummary(row)],
      [
        "MakerNote",
        row.makernote_present
          ? `有${row.makernote_sample_key ? ` · ${row.makernote_sample_key}` : ""}`
          : "无",
      ],
      ["ICC", row.icc_valid ? "有效" : "无 / 无效"],
      [
        "样张校验",
        passed
          ? "通过（exiftool -validate 0 Error）"
          : `不通过${row.failReason ? ` · ${row.failReason}` : ""}`,
      ],
      ["校验标准", VALIDATE_HINT],
      ["校验失败原因", passed ? "—" : row.failReason || "校验未通过"],
      ["发布状态", deviceStatusLabel(row.status)],
      ["更新时间", row.updatedAt ? V3UI.formatDateTime(row.updatedAt) : "—"],
    ];
  }

  function deviceExifRows(row) {
    const exif = row.sample_exif || {};
    if (V3UI.exifFiveGroupRows) {
      const groups = V3UI.exifFiveGroupRows({
        ...exif,
        Make: exif.Make || row.device_brand,
        Model: exif.Model || row.device_model,
      });
      return groups.flatMap((g) => [
        [`【${g.title}】`, ""],
        ...g.rows.map(([k, v]) => [k, v == null || v === "" ? "无" : v]),
      ]);
    }
    const keys = Object.keys(exif);
    if (!keys.length) return [["—", "样张未附带 EXIF"]];
    const order = Object.keys(EXIF_ZH);
    const ranked = [...order.filter((k) => keys.includes(k)), ...keys.filter((k) => !order.includes(k))];
    return ranked.map((k) => {
      const label = EXIF_ZH[k] || k;
      const v = exif[k];
      return [label, v == null || v === "" ? "无" : String(v)];
    });
  }

  function kvTable(rows) {
    return `<table class="detail-kv">${rows
      .map(([k, v]) => `<tr><th>${k}</th><td>${v == null || v === "" ? "—" : v}</td></tr>`)
      .join("")}</table>`;
  }

  function openDetail(kind, row) {
    if (kind === "device") {
      V3UI.openDialog({
        title: "真机指纹详情",
        bodyHtml: `
          <h4 class="detail-block-title">编码指纹</h4>
          ${kvTable(deviceFingerprintRows(row))}
          <div class="field" style="margin:12px 0">
            <label>展示名称 <span class="req">*</span></label>
            <input type="text" id="device-display-name" value="${String(deviceLabel(row)).replace(/"/g, "&quot;")}" placeholder="如 Apple iPhone 15 Pro · IMG_0001" />
            <div class="muted" style="margin-top:4px">列表与工作台真机下拉均显示此名称；同租户不可重名</div>
          </div>
          <h4 class="detail-block-title">样张 EXIF</h4>
          ${kvTable(deviceExifRows(row))}
          <div class="modal-actions">
            <button type="button" class="btn" data-dialog-close>关闭</button>
            <button type="button" class="btn btn-primary" id="save-device-display-name">保存展示名</button>
          </div>`,
        onMount: (body) => {
          const btn = body.querySelector("#save-device-display-name");
          if (!btn) return;
          btn.onclick = () => {
            const input = body.querySelector("#device-display-name");
            const r = V3Store.setDeviceDisplayName(row.id, input ? input.value : "");
            V3App.toast(r.ok ? "展示名已保存" : V3UI.userError(r) || r.message, r.ok ? "ok" : "error");
            if (r.ok) {
              V3UI.closeDialog();
              if (global.V3App && V3App.render) V3App.render();
            }
          };
        },
      });
      return;
    }
    const published =
      (V3Store.getState().deviceTemplates || []).filter(
        (d) =>
          (d.status === "ACTIVE" || d.status === "PUBLISHED") &&
          (d.validate === "PASS" || d.exif_validate_passed === true)
      ) || [];
    const selected = new Set(row.allowedDeviceIds || []);
    V3UI.openDialog({
      title: "平台规格详情",
      bodyHtml: `
        ${kvTable(recipeDetailRows(row))}
        <h4 class="detail-block-title">真机选择</h4>
        <div class="allowed-device-checks" style="max-height:220px;overflow:auto;border:1px solid var(--border,#ddd);padding:8px;border-radius:6px">
          ${
            published.length
              ? published
                  .map(
                    (d) => `<label style="display:flex;gap:8px;align-items:flex-start;margin:4px 0">
                      <input type="checkbox" data-allow-device="${d.id}" ${selected.has(d.id) ? "checked" : ""} style="margin-top:3px" />
                      <span>${deviceLabel(d)}<div class="muted" style="font-size:12px">${d.device_model || "—"} · ${TYPE_ZH[d.device_type] || d.device_type || "—"} · ${deviceStatusLabel(d.status)}</div></span>
                    </label>`
                  )
                  .join("")
              : `<div class="muted">暂无已发布真机</div>`
          }
        </div>
        <div class="modal-actions">
          <button type="button" class="btn" data-dialog-close>关闭</button>
          <button type="button" class="btn btn-primary" id="save-recipe-allowed">保存真机选择</button>
        </div>`,
      onMount: (body) => {
        const btn = body.querySelector("#save-recipe-allowed");
        if (!btn) return;
        btn.onclick = () => {
          const ids = [...body.querySelectorAll("[data-allow-device]:checked")].map((el) =>
            el.getAttribute("data-allow-device")
          );
          const r = V3Store.setRecipeAllowedDevices(row.id, ids);
          V3App.toast(
            r.ok ? (ids.length ? "已更新真机选择" : "已清空真机选择") : V3UI.userError(r) || r.message,
            r.ok ? "ok" : "error"
          );
          if (r.ok) {
            V3UI.closeDialog();
            if (global.V3App && V3App.render) V3App.render();
          }
        };
      },
    });
  }

  function renderRecipeAllowedCell(r) {
    const ids = r.allowedDeviceIds || [];
    if (!ids.length) return `<span class="muted">未配置</span>`;
    const devices = V3Store.getState().deviceTemplates || [];
    const names = ids
      .map((id) => {
        const d = devices.find((x) => x.id === id);
        return d ? deviceLabel(d) : null;
      })
      .filter(Boolean);
    if (!names.length) return `<span class="muted">未配置</span>`;
    if (names.length <= 2) return names.join("、");
    return `${names.slice(0, 2).join("、")} 等 ${names.length} 台`;
  }

  /** 列表设备型号：真机自身型号（与预设同型号匹配锚定字段） */
  function deviceListModel(d) {
    return d.device_model_native || d.device_model || (d.sample_exif && d.sample_exif.Model) || "—";
  }

  function filterDevices(list) {
    return list.filter((d) => {
      if (deviceFilter.type && d.device_type !== deviceFilter.type) return false;
      if (deviceFilter.brand && (d.device_brand || "") !== deviceFilter.brand) return false;
      if (deviceFilter.model && (d.device_model || "") !== deviceFilter.model) return false;
      if (deviceFilter.q) {
        const q = deviceFilter.q.toLowerCase();
        const blob = `${d.displayName || ""} ${d.name} ${d.device_model} ${d.device_brand} ${d.device_type}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }

  function render(root) {
    V3Store.ensureAdminShape(V3Store.getState());
    const state = V3Store.getState();
    const devicesAll = state.deviceTemplates || [];
    const devices = filterDevices(devicesAll);
    const devicePage = V3UI.paginate(devices, pages.devices);
    const recipePage = V3UI.paginate(state.recipes || [], pages.recipes);
    pages.devices = devicePage.page;
    pages.recipes = recipePage.page;

    const types = [...new Set(devicesAll.map((d) => d.device_type).filter(Boolean))];
    const brands = [
      ...new Set(
        devicesAll
          .filter((d) => !deviceFilter.type || d.device_type === deviceFilter.type)
          .map((d) => d.device_brand)
          .filter((b) => b && b !== "—")
      ),
    ].sort();
    const models = [
      ...new Set(
        devicesAll
          .filter(
            (d) =>
              (!deviceFilter.type || d.device_type === deviceFilter.type) &&
              (!deviceFilter.brand || d.device_brand === deviceFilter.brand)
          )
          .map((d) => d.device_model)
          .filter(Boolean)
      ),
    ].sort();

    const publishedDevices = devicesAll.filter((d) => {
      const passed = d.validate === "PASS" || d.exif_validate_passed === true;
      const published = d.status === "ACTIVE" || d.status === "PUBLISHED";
      return passed && published;
    });

    let presets = presetsList();
    if (presetFilter.category) presets = presets.filter((p) => p.category === presetFilter.category);
    if (presetFilter.make) presets = presets.filter((p) => p.camera_make === presetFilter.make);
    if (presetFilter.q) {
      const q = presetFilter.q.toLowerCase();
      presets = presets.filter((p) =>
        `${p.name} ${p.camera_make} ${p.camera_model}`.toLowerCase().includes(q)
      );
    }
    const presetPage = V3UI.paginate(presets, pages.presets);
    pages.presets = presetPage.page;
    const presetCats = [...new Set(presetsList().map((p) => p.category))];
    const presetMakes = [
      ...new Set(
        presetsList()
          .filter((p) => !presetFilter.category || p.category === presetFilter.category)
          .map((p) => p.camera_make)
      ),
    ].sort();

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div><h2>指纹库管理</h2></div>
        </div>
        <div class="page-body">
          <div class="filter-tabs page-tabs" style="margin-bottom:14px">
            <button type="button" class="filter-tab ${tab === "recipes" ? "active" : ""}" data-tab="recipes">平台规格</button>
            <button type="button" class="filter-tab ${tab === "devices" ? "active" : ""}" data-tab="devices">真机指纹</button>
            <button type="button" class="filter-tab ${tab === "presets" ? "active" : ""}" data-tab="presets">配套预设</button>
          </div>

          ${
            tab === "devices"
              ? `
          <div class="toolbar section-toolbar">
            ${V3UI.sectionTitle(
              "真机指纹",
              "管理真机编码指纹（DQT / 色度抽样 / MakerNote / ICC）及样张五类 EXIF。核验标准：exiftool -validate 0 Error = 通过，方可发布。拍摄时间由配套预设或样张 DateTimeOriginal 写入（预设库当前无时间字段则回落样张）。"
            )}
            <span class="spacer"></span>
            <button class="btn btn-primary" type="button" id="up-device">上传真机样张</button>
          </div>
          <div class="toolbar" style="margin-bottom:12px;flex-wrap:wrap">
            <select id="df-type">
              <option value="">设备类型</option>
              ${types.map((t) => `<option value="${t}" ${deviceFilter.type === t ? "selected" : ""}>${TYPE_ZH[t] || t}</option>`).join("")}
            </select>
            <select id="df-brand">
              <option value="">品牌</option>
              ${brands.map((b) => `<option value="${b}" ${deviceFilter.brand === b ? "selected" : ""}>${b}</option>`).join("")}
            </select>
            <select id="df-model">
              <option value="">型号</option>
              ${models.map((m) => `<option value="${m}" ${deviceFilter.model === m ? "selected" : ""}>${m}</option>`).join("")}
            </select>
            <input id="df-q" class="search-fixed" type="search" placeholder="搜索展示名 / 样张 / 型号" value="${(deviceFilter.q || "").replace(/"/g, "&quot;")}" />
            <button class="btn btn-sm" type="button" id="df-search">筛选</button>
          </div>
          <table class="data-table">
            <thead><tr><th>名称</th><th>设备型号</th><th>类别</th><th>校验 <button type="button" class="help-q" title="${VALIDATE_HINT}" aria-label="核验标准">?</button></th><th>状态</th><th>更新</th><th>操作</th></tr></thead>
            <tbody>
              ${
                devicePage.slice.length
                  ? devicePage.slice
                      .map((d) => {
                        const passed = d.exif_validate_passed === true || d.validate === "PASS";
                        const published = d.status === "ACTIVE" || d.status === "PUBLISHED";
                        let publishBtn = "";
                        if (published) {
                          publishBtn = `<button class="btn btn-sm" type="button" data-unpublish="${d.id}">下线</button>`;
                        } else if (!passed) {
                          publishBtn = `<button class="btn btn-sm btn-primary" type="button" data-publish="${d.id}" disabled title="须先通过重新检测（0 Error）">发布</button>`;
                        } else {
                          publishBtn = `<button class="btn btn-sm btn-primary" type="button" data-publish="${d.id}">发布</button>`;
                        }
                        return `<tr>
                    <td>${deviceLabel(d)}<div class="muted" style="font-size:12px">${d.name || "—"}${d.failReason && !passed ? ` · ${d.failReason}` : ""}</div></td>
                    <td>${deviceListModel(d)}<div class="muted" style="font-size:12px">${d.device_brand || "—"}</div></td>
                    <td>${TYPE_ZH[d.device_type] || d.device_type || "—"}</td>
                    <td><span class="pill ${passed ? "pill-ok" : "pill-danger"}" title="${VALIDATE_HINT}">${passed ? "通过" : "不通过"}</span><div class="muted" style="font-size:11px">0 Error</div></td>
                    <td><span class="pill ${published ? "pill-ok" : "pill-muted"}">${deviceStatusLabel(d.status)}</span></td>
                    <td>${V3UI.formatDateTime(d.updatedAt)}</td>
                    <td class="ops-cell"><div class="cell-actions">
                      <button class="btn btn-sm" data-detail-device="${d.id}">查看详情</button>
                      <button class="btn btn-sm" data-validate="${d.id}">重新检测</button>
                      ${publishBtn}
                    </div></td>
                  </tr>`;
                      })
                      .join("")
                  : V3UI.emptyRow(7, "真机样张")
              }
            </tbody>
          </table>
          ${V3UI.renderPager(devicePage.page, devicePage.pages, devicePage.total, 'data-pager="devices"')}`
              : tab === "recipes"
                ? `
          <div class="toolbar section-toolbar">
            ${V3UI.sectionTitle(
              "平台规格",
              "管理各销售平台的处理规格与业务参数。在详情中维护「真机选择」；商家在工作台自行选择真机与配套预设。"
            )}
            <span class="spacer"></span>
            <button class="btn btn-primary" type="button" id="add-recipe">添加新平台规格</button>
          </div>
          <table class="data-table">
            <thead><tr><th>平台</th><th>名称</th><th>真机选择</th><th>启用</th><th>生效时间</th><th>操作</th></tr></thead>
            <tbody>
              ${
                recipePage.slice.length
                  ? recipePage.slice
                      .map(
                        (r) => `<tr>
                    <td>${r.platform}</td>
                    <td>${r.name}</td>
                    <td class="recipe-allowed-cell" data-detail-recipe-cell="${r.id}" style="cursor:pointer" title="点击编辑真机选择">${renderRecipeAllowedCell(r)}</td>
                    <td><span class="pill ${r.enabled ? "pill-ok" : "pill-muted"}">${r.enabled ? "启用" : "停用"}</span></td>
                    <td>${r.hotUpdatedAt ? V3UI.formatDateTime(r.hotUpdatedAt) : "—"}</td>
                    <td class="ops-cell"><div class="cell-actions">
                      <button class="btn btn-sm" data-detail-recipe="${r.id}">查看详情</button>
                      <button class="btn btn-sm" data-toggle-recipe="${r.id}" data-on="${r.enabled ? "0" : "1"}">
                        ${r.enabled ? "停用" : "启用"}
                      </button>
                    </div></td>
                  </tr>`
                      )
                      .join("")
                  : V3UI.emptyRow(6, "平台规格")
              }
            </tbody>
          </table>
          ${V3UI.renderPager(recipePage.page, recipePage.pages, recipePage.total, 'data-pager="recipes"')}`
                : `
          <div class="toolbar section-toolbar">
            ${V3UI.sectionTitle(
              "配套预设",
              "全量非 AI 拍摄参数库。供真机详情中选为配套；不单独作为平台规格编码源。同一预设可被多台同族真机引用。"
            )}
            <span class="spacer"></span>
            <button class="btn btn-primary" type="button" id="add-preset">新增预设</button>
          </div>
          <div class="toolbar" style="margin-bottom:12px;flex-wrap:wrap">
            <select id="pf-cat">
              <option value="">设备类型</option>
              ${presetCats.map((c) => `<option value="${c}" ${presetFilter.category === c ? "selected" : ""}>${TYPE_ZH[c] || c}</option>`).join("")}
            </select>
            <select id="pf-make">
              <option value="">品牌</option>
              ${presetMakes.map((m) => `<option value="${m}" ${presetFilter.make === m ? "selected" : ""}>${m}</option>`).join("")}
            </select>
            <input id="pf-q" class="search-fixed" type="search" placeholder="搜索预设 / 型号" value="${(presetFilter.q || "").replace(/"/g, "&quot;")}" />
            <button class="btn btn-sm" type="button" id="pf-search">筛选</button>
          </div>
          <table class="data-table">
            <thead><tr><th>预设</th><th>类型</th><th>品牌</th><th>型号</th><th>状态</th><th>操作</th></tr></thead>
            <tbody>
              ${
                presetPage.slice.length
                  ? presetPage.slice
                      .map((p) => {
                        const on = !V3Store.isCameraPresetEnabled || V3Store.isCameraPresetEnabled(p.id);
                        return `<tr>
                          <td>${V3UI.escapeHtml(p.name || p.camera_model)}</td>
                          <td>${TYPE_ZH[p.category] || p.category}</td>
                          <td>${p.camera_make}</td>
                          <td>${p.camera_model}</td>
                          <td><span class="pill ${on ? "pill-ok" : "pill-muted"}">${on ? "启用" : "停用"}</span></td>
                          <td class="ops-cell"><div class="cell-actions">
                            <button class="btn btn-sm" type="button" data-preset-view="${p.id}">查看</button>
                            <button class="btn btn-sm" type="button" data-preset-edit="${p.id}">编辑</button>
                            <button class="btn btn-sm" type="button" data-preset-toggle="${p.id}" data-on="${on ? "0" : "1"}">${on ? "停用" : "启用"}</button>
                          </div></td>
                        </tr>`;
                      })
                      .join("")
                  : V3UI.emptyRow(6, "配套预设")
              }
            </tbody>
          </table>
          ${V3UI.renderPager(presetPage.page, presetPage.pages, presetPage.total, 'data-pager="presets"')}`
          }
        </div>
      </div>`;

    V3UI.bindHelpTips(root);
    root.querySelectorAll("[data-tab]").forEach((el) => {
      el.onclick = () => {
        tab = el.getAttribute("data-tab");
        render(root);
      };
    });

    const applyDeviceFilter = () => {
      deviceFilter = {
        type: (root.querySelector("#df-type") || {}).value || "",
        brand: (root.querySelector("#df-brand") || {}).value || "",
        model: (root.querySelector("#df-model") || {}).value || "",
        q: (root.querySelector("#df-q") || {}).value || "",
      };
      pages.devices = 1;
      render(root);
    };
    ["df-type", "df-brand", "df-model"].forEach((id) => {
      const el = root.querySelector("#" + id);
      if (el) el.onchange = applyDeviceFilter;
    });
    const dfs = root.querySelector("#df-search");
    if (dfs) dfs.onclick = applyDeviceFilter;

    const applyPresetFilter = () => {
      presetFilter = {
        category: (root.querySelector("#pf-cat") || {}).value || "",
        make: (root.querySelector("#pf-make") || {}).value || "",
        q: (root.querySelector("#pf-q") || {}).value || "",
      };
      pages.presets = 1;
      render(root);
    };
    ["pf-cat", "pf-make"].forEach((id) => {
      const el = root.querySelector("#" + id);
      if (el) el.onchange = applyPresetFilter;
    });
    const pfs = root.querySelector("#pf-search");
    if (pfs) pfs.onclick = applyPresetFilter;

    const up = root.querySelector("#up-device");
    if (up) {
      up.onclick = () => {
        const corrupt = Math.random() < 0.3;
        const name = corrupt ? `device_${Date.now()}_bad.jpg` : `device_${Date.now()}.jpg`;
        const r = V3Store.uploadDeviceSample(name, corrupt);
        V3App.toast(
          r.ok ? r.message || "指纹提取完成，校验通过" : V3UI.userError(r) || r.message || "样张校验未通过",
          r.ok ? "ok" : "error"
        );
        if (r.ok) render(root);
      };
    }
    root.querySelectorAll("[data-detail-device]").forEach((el) => {
      el.onclick = () => {
        const row = (V3Store.getState().deviceTemplates || []).find(
          (d) => d.id === el.getAttribute("data-detail-device")
        );
        if (row) openDetail("device", row);
      };
    });
    root.querySelectorAll("[data-detail-recipe]").forEach((el) => {
      el.onclick = () => {
        const row = (V3Store.getState().recipes || []).find(
          (d) => d.id === el.getAttribute("data-detail-recipe")
        );
        if (row) openDetail("recipe", row);
      };
    });
    root.querySelectorAll("[data-validate]").forEach((el) => {
      el.onclick = () => {
        const r = V3Store.validateDevice(el.getAttribute("data-validate"));
        V3App.toast(r.ok ? "重新检测通过（0 Error）" : V3UI.userError(r), r.ok ? "ok" : "error");
        if (r.ok) render(root);
      };
    });
    root.querySelectorAll("[data-publish]").forEach((el) => {
      el.onclick = () => {
        if (el.disabled) {
          V3App.toast("须先通过重新检测（0 Error）后再发布", "error");
          return;
        }
        V3UI.confirmAction({
          title: "发布样张",
          message: "发布后，该指纹可被平台规格绑定为默认项。请确认样张校验已通过（0 Error）。",
          confirmText: "发布",
          onConfirm: () => {
            const r = V3Store.publishDevice(el.getAttribute("data-publish"));
            V3App.toast(r.ok ? r.message || "已发布" : V3UI.userError(r), r.ok ? "ok" : "error");
            if (r.ok) render(root);
          },
        });
      };
    });
    root.querySelectorAll("[data-unpublish]").forEach((el) => {
      el.onclick = () => {
        V3UI.confirmAction({
          title: "下线样张",
          message: "下线后不可再绑定到平台规格；已绑定该指纹的规格将清除默认项。",
          confirmText: "下线",
          danger: true,
          onConfirm: () => {
            const r = V3Store.unpublishDevice(el.getAttribute("data-unpublish"));
            V3App.toast(r.ok ? r.message || "已下线" : V3UI.userError(r), r.ok ? "ok" : "error");
            if (r.ok) render(root);
          },
        });
      };
    });
    root.querySelectorAll("[data-detail-recipe-cell]").forEach((el) => {
      el.onclick = () => {
        const row = (V3Store.getState().recipes || []).find(
          (d) => d.id === el.getAttribute("data-detail-recipe-cell")
        );
        if (row) openDetail("recipe", row);
      };
    });
    const addBtn = root.querySelector("#add-recipe");
    if (addBtn) {
      addBtn.onclick = () => openAddRecipeDialog(root);
    }
    const addPresetBtn = root.querySelector("#add-preset");
    if (addPresetBtn) {
      addPresetBtn.onclick = () => openAddPresetDialog(root);
    }
    root.querySelectorAll("[data-toggle-recipe]").forEach((el) => {
      el.onclick = () => {
        const on = el.getAttribute("data-on") === "1";
        V3UI.confirmAction({
          title: on ? "启用平台规格" : "停用平台规格",
          message: on
            ? "启用后，新任务可立即选择该规格。"
            : "停用后，新任务不可再选择该规格；已在处理中的任务不受影响。",
          confirmText: on ? "启用" : "停用",
          danger: !on,
          onConfirm: () => {
            const r = V3Store.toggleRecipe(el.getAttribute("data-toggle-recipe"), on);
            V3App.toast(
              r.ok ? (on ? "已启用" : "已停用") : r.message || V3UI.userError(r),
              r.ok ? "ok" : "error"
            );
            if (r.ok) render(root);
          },
        });
      };
    });
    root.querySelectorAll("[data-preset-toggle]").forEach((el) => {
      el.onclick = () => {
        const id = el.getAttribute("data-preset-toggle");
        const on = el.getAttribute("data-on") === "1";
        V3Store.setCameraPresetEnabled(id, on);
        V3App.toast(on ? "已启用预设" : "已停用预设", "ok");
        render(root);
      };
    });
    root.querySelectorAll("[data-preset-view]").forEach((el) => {
      el.onclick = () => {
        const p = presetsList().find((x) => String(x.id) === el.getAttribute("data-preset-view"));
        if (!p) return;
        V3UI.openPresetFullDialog(p, "配套预设详情");
      };
    });
    root.querySelectorAll("[data-preset-edit]").forEach((el) => {
      el.onclick = () => {
        const preset = presetsList().find((row) => String(row.id) === el.dataset.presetEdit);
        if (preset) openEditPresetDialog(root, preset);
      };
    });
    V3UI.bindPager(root, pages, "devices", () => render(root));
    V3UI.bindPager(root, pages, "recipes", () => render(root));
    V3UI.bindPager(root, pages, "presets", () => render(root));
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.adminRecipes = { render };
})(window);
