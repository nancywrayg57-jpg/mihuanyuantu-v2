(function (global) {
  function egressLabel(v) {
    if (v === "primary") return "主出口";
    if (v === "backup") return "备出口";
    return v || "—";
  }

  function render(root) {
    V3Store.ensureAdminShape(V3Store.getState());
    const m = V3Store.getState().monitor;
    const q = m.queues;

    root.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div>
            <h2>监控大盘</h2>
          </div>
          <div class="toolbar" style="margin:0">
            <button class="btn" type="button" id="clear">清除告警</button>
          </div>
        </div>
        <div class="page-body">
          <div class="stat-row">
            <div class="stat-card"><div class="label">贡献毛利</div><div class="value">${Math.round(m.margin * 100)}%</div></div>
            <div class="stat-card"><div class="label">外部限流率</div><div class="value">${m.rate429}</div></div>
            <div class="stat-card"><div class="label">当前出口</div><div class="value" style="font-size:14px">${egressLabel(m.egress.active)}</div></div>
            <div class="stat-card"><div class="label">告警数</div><div class="value">${m.alerts.length}</div></div>
          </div>

          <div class="toolbar">
            <button class="btn btn-primary" type="button" id="to-primary">切主出口</button>
            <button class="btn" type="button" id="to-backup">切备出口</button>
            <span class="muted">主：${m.egress.primary} · 备：${m.egress.backup}</span>
          </div>

          <table class="data-table">
            <thead><tr><th>队列</th><th>积压深度</th><th>耗时 P95</th><th>状态</th></tr></thead>
            <tbody>
              ${Object.keys(q)
                .map(
                  (k) => `<tr>
                    <td>${V3UI.queueNameLabel(k)}</td>
                    <td>${q[k].depth}</td>
                    <td>${q[k].p95 == null ? "—" : q[k].p95 + " 秒"}</td>
                    <td><span class="pill ${q[k].status === "OK" || q[k].status === "IDLE" ? "pill-ok" : "pill-warn"}">${V3UI.queueStatusLabel(q[k].status)}</span></td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>

          ${
            m.alerts.length
              ? `<div class="form-banner warn" style="margin-top:16px">
                  告警：
                  <ul>${m.alerts.map((a) => `<li>${a.at} · ${a.level === "WARN" ? "警告" : a.level === "CRIT" ? "严重" : a.level} · ${a.message}</li>`).join("")}</ul>
                </div>`
              : `<div class="form-banner ok" style="margin-top:16px">无活动告警</div>`
          }
        </div>
      </div>`;

    root.querySelector("#to-primary").onclick = () => {
      V3Store.setEgress("primary");
      V3App.toast("已切主出口", "ok");
    };
    root.querySelector("#to-backup").onclick = () => {
      V3Store.setEgress("backup");
      V3App.toast("已切备出口", "ok");
    };
    root.querySelector("#clear").onclick = () => {
      V3Store.clearMonitorAlert();
      V3App.toast("告警已清除", "ok");
    };
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.adminMonitor = { render };
})(window);
