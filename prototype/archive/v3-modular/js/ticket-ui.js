(function (global) {
  const escape = (value) => String(value == null ? "—" : value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function screenshotUrl(value) {
    const url = String(value || "");
    return /^data:image\/(?:png|jpeg|bmp);base64,[a-z\d+/=]+$/i.test(url) ? url : "";
  }
  function renderTicketDetailHtml(ticket) {
    if (!ticket) return '<p class="muted">工单不存在或无权查看</p>';
    const U = global.V3UI;
    const rows = [["工单号", ticket.id], ["类型", U.appealTypeLabel(ticket.type)], ["状态", U.appealStatusLabel(ticket.status)], ["租户", ticket.tenant], ["提交账号", ticket.submitterEmail || ticket.submitterName || "—"], ["创建时间", U.formatDateTime(ticket.createdAt)], ["错误摘要", ticket.summary], ["详细描述", ticket.description || "—"]];
    const shots = (ticket.screenshots || []).map((s) => {
      const url = screenshotUrl(s.url);
      return url ? `<a href="${url}" target="_blank" rel="noopener"><img style="max-width:140px;max-height:110px;object-fit:contain" src="${url}" alt="${escape(s.name || "截图")}" /></a>` : '<span class="muted">旧截图链接不可恢复，请补充截图</span>';
    }).join(" ");
    const history = (ticket.history || []).map((h) => `<tr><td>${escape(U.formatDateTime(h.at))}</td><td>${escape(h.actor)}</td><td>${escape(h.label || h.action)}</td><td style="white-space:pre-wrap;overflow-wrap:anywhere">${escape(h.reply)}<br/><span class="muted">${escape(h.result)}</span></td></tr>`).join("");
    return `<table class="detail-kv">${rows.map(([k, v]) => `<tr><th>${escape(k)}</th><td style="white-space:pre-wrap;overflow-wrap:anywhere">${escape(v)}</td></tr>`).join("")}<tr><th>截图</th><td>${shots || "—"}</td></tr></table><h4>处理结果</h4><p style="white-space:pre-wrap;overflow-wrap:anywhere">${ticket.resolution ? `${escape(ticket.resolution.result)}<br/>${escape(ticket.resolution.reply)}` : escape(ticket.lastReply || "尚未回复或处理")}</p><h4>处理记录</h4><div style="overflow:auto"><table class="data-table" style="min-width:620px"><thead><tr><th>时间</th><th>处理人</th><th>动作</th><th>回复 / 结果</th></tr></thead><tbody>${history || '<tr><td colspan="4" class="muted">暂无处理记录</td></tr>'}</tbody></table></div>`;
  }
  Object.assign(global.V3UI, { ticketEscape: escape, renderTicketDetailHtml });
})(window);
