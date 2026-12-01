/* Unified ticket queue: one ticket per fault, complaints grouped under the outage they belong to */
(function () {
  const $ = id => document.getElementById(id);
  let tab = 'All';
  const TABS = { All: () => true, Tower: k => k.type === 'Tower', 'Wifi / Fiber': k => k.type === 'Fiber node' || k.type === 'Router', Complaints: k => k.fault === 'CUSTOMER', Emergency: k => k.fault === 'EMERGENCY' };
  $('fAssignee').innerHTML += LL.ENGINEERS.map(e => `<option value="${e.id}">${e.name}</option>`).join('');

  function render(s, t) {
    const fS = $('fStatus').value, fSrc = $('fSource').value, fA = $('fAssignee').value, q = $('q').value.trim().toLowerCase(), group = $('group').checked;
    const base = s.tickets.filter(k => fS === 'all' ? true : fS === 'active' ? k.status !== 'CLOSED' : k.status === fS);
    $('tabs').innerHTML = Object.keys(TABS).map(n => `<button data-tab="${n}" class="${tab === n ? 'on' : ''}">${n} · ${base.filter(TABS[n]).length}</button>`).join('');

    let list = base.filter(TABS[tab]).filter(k =>
      (!fSrc || k.source === fSrc) && (!fA || (fA === 'none' ? !k.assignee : k.assignee === fA)) &&
      (!q || (k.id + ' ' + k.asset + ' ' + LL.ticketTitle(s, k, t)).toLowerCase().includes(q)));
    list = list.map(k => ({ k, sc: LL.ticketScore(s, k, t) })).sort((a, b) => (a.k.status === 'CLOSED') - (b.k.status === 'CLOSED') || b.sc.total - a.sc.total || a.k.createdAt - b.k.createdAt);

    let html = '<tr><th>Ticket</th><th>Type</th><th>Asset</th><th>Issue</th><th>Score</th><th>Priority</th><th>Status</th><th>Assignee</th><th>SLA left</th><th>Source</th></tr>';
    list.forEach(({ k, sc }) => {
      const reports = s.complaints.filter(c => c.ticket === k.id);
      const sla = k.status === 'CLOSED' ? '—' : (() => { const left = LL.slaLeft(s, k, t), total = LL.SLA_MIN[sc.prio]; return `<span class="${left < total * 0.25 ? 'sla-bad' : ''}">${left < 0 ? 'Breached ' + LL.fmtDur(-left) : LL.fmtDur(left)}${left < total * 0.25 && left >= 0 ? ' · escalated' : ''}</span>`; })();
      const parent = k.parent ? ` <span class="muted small">→ ${k.parent}</span>` : '';
      const issue = LL.esc(LL.ticketTitle(s, k, t)) + parent + (group && reports.length && k.fault !== 'CUSTOMER' ? `<span class="grp">+${reports.length} customer report${reports.length > 1 ? 's' : ''}</span>` : '');
      const showScore = !['CUSTOMER', 'UNREACHABLE'].includes(k.fault);
      html += `<tr class="click" data-id="${k.id}"><td><a href="ticket-detail.html?id=${k.id}">${k.id}</a></td><td>${k.type}</td><td>${LL.assetLink(k.asset)}</td><td>${issue}</td><td class="b">${showScore ? sc.total : '—'}</td><td class="b ${sc.prio.toLowerCase()}">${showScore || k.fault === 'UNREACHABLE' ? sc.prio : '—'}</td><td>${LL.tStatusBadge(k.status)}</td><td>${k.assignee ? LL.engName(k.assignee) : '<span class="muted">Unassigned</span>'}</td><td>${sla}</td><td>${k.source}</td></tr>`;
      if (!group && reports.length && k.fault !== 'CUSTOMER') reports.slice(-6).reverse().forEach(c => {
        html += `<tr class="muted"><td>${c.ref}</td><td>Report</td><td>${c.tower || c.node || ''}</td><td>"${LL.esc(c.issue)}" · ${c.service === 'WIFI' ? 'Wifi ' + (c.account || '') : 'Mobile'}${c.simulated ? ' · simulated' : ''}</td><td>—</td><td>—</td><td>Linked → ${k.id}</td><td>—</td><td>—</td><td>Customer</td></tr>`;
      });
    });
    if (!list.length) html += `<tr><td colspan="10" class="empty">No tickets here. ${s.disaster.on ? '' : 'Turn on Disaster Mode or inject a fault from Demo controls.'}</td></tr>`;
    $('tbl').innerHTML = html;
  }

  $('tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) { tab = b.dataset.tab; LL.rerender(); } });
  ['fStatus', 'fSource', 'fAssignee', 'group'].forEach(id => $(id).addEventListener('change', () => LL.rerender()));
  $('q').addEventListener('input', () => LL.rerender());
  $('tbl').addEventListener('click', e => { const tr = e.target.closest('tr[data-id]'); if (tr && !e.target.closest('a')) location.href = 'ticket-detail.html?id=' + tr.dataset.id; });

  LL.boot({ roles: ['NOC'], shell: 'noc', active: 'tickets', title: 'Tickets', render });
})();
