/**
 * 原型偏离 · 管理员授权：全站单号格式 PREFIX-YYYYMMDD-XXXX
 */
(function (global) {
  const KIND = {
    bat: "BAT",
    batch: "BAT",
    tsk: "TSK",
    task: "TSK",
    ord: "ORD",
    order: "ORD",
    apl: "APL",
    appeal: "APL",
    led: "LED",
    aled: "LED",
    ledger: "LED",
    rpt: "RPT",
    report: "RPT",
    key: "KEY",
    aud: "AUD",
    dual: "DUAL",
    tm: "TM",
    rcp: "RCP",
    ast: "AST",
    al: "AL",
    snap: "SNAP",
    wh: "WH",
    csv: "CSV",
    ret: "RET",
    dev: "DEV",
  };

  function ymdLocal() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}${m}${day}`;
  }

  function rand4() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function make(kind) {
    const raw = String(kind || "id").toLowerCase();
    const key = raw.replace(/[^a-z]/g, "") || "id";
    const prefix = KIND[key] || key.slice(0, 3).toUpperCase() || "ID";
    return `${prefix}-${ymdLocal()}-${rand4()}`;
  }

  /** 演示种子固定号：PREFIX-YYYYMMDD-XXXX */
  function seed(prefix, seq) {
    const p = String(prefix || "ID").toUpperCase();
    const s = String(seq || "0001").toUpperCase().padStart(4, "0").slice(-4);
    return `${p}-${ymdLocal()}-${s}`;
  }

  global.V3Ids = { make, seed, ymdLocal };
})(window);
