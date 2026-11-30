/**
 * G-03 · zh-CN / en-US for product-shape prototype.
 */
(function (global) {
  const DICT = {
    "nav.studio": { zh: "工作台", en: "Studio" },
    "nav.batch": { zh: "批次进度", en: "Batches" },
    "nav.review": { zh: "审图", en: "Review" },
    "nav.library": { zh: "产品图片", en: "Product images" },
    "nav.billing": { zh: "账户与订阅", en: "Billing" },
    "nav.team": { zh: "子账号与限额", en: "Team" },
    "nav.integrations": { zh: "渠道与导入", en: "Integrations" },
    "nav.developers": { zh: "API 与通知", en: "API & Notify" },
    "nav.monitor": { zh: "监控大盘", en: "Monitor" },
    "nav.recipes": { zh: "指纹与配方", en: "Recipes" },
    "nav.orders": { zh: "订单管理", en: "Orders" },
    "nav.appeals": { zh: "申诉与解封", en: "Appeals" },
    "nav.security": { zh: "安全中心", en: "Security" },
    "top.available": { zh: "可用", en: "Avail" },
    "top.frozen": { zh: "冻结", en: "Frozen" },
    "top.logout": { zh: "退出", en: "Log out" },
    "top.reset": { zh: "重置本地数据", en: "Reset local data" },
    "top.lang": { zh: "语言", en: "Lang" },
    "studio.title": { zh: "视觉工作台", en: "Studio" },
    "studio.submit": { zh: "预冻并提交批次", en: "Reserve & submit batch" },
    "studio.recipe": { zh: "平台规格", en: "Platform recipe" },
    "studio.naming": { zh: "命名模板", en: "Naming template" },
    "studio.credits": { zh: "积分预冻", en: "Credit reserve" },
    "studio.advanced": { zh: "高级摄影师模式", en: "Advanced photographer mode" },
    "billing.title": { zh: "账户与订阅", en: "Billing" },
    "team.title": { zh: "子账号与限额", en: "Team limits" },
    "batch.title": { zh: "批次进度", en: "Batch progress" },
    "login.title": { zh: "登录", en: "Sign in" },
    "login.submit": { zh: "登录", en: "Sign in" },
    "common.ok": { zh: "知道了", en: "OK" },
    "common.save": { zh: "保存", en: "Save" },
  };

  function locale() {
    const s = global.V3Store && global.V3Store.getState();
    return (s && s.ui && s.ui.locale) || "zh-CN";
  }

  function t(key) {
    const row = DICT[key];
    if (!row) return key;
    return locale().startsWith("en") ? row.en : row.zh;
  }

  function setLocale(loc) {
    const state = global.V3Store.getState();
    if (!state.ui) state.ui = {};
    state.ui.locale = loc === "en-US" ? "en-US" : "zh-CN";
    global.V3Store.emit();
  }

  function toggleLocale() {
    setLocale(locale().startsWith("en") ? "zh-CN" : "en-US");
  }

  global.V3I18n = { DICT, t, locale, setLocale, toggleLocale };
})(window);
