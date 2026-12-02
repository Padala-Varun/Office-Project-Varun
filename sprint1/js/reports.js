/* Reports: numbers calculated from the saved tickets and the site data */
requireRole('NOC');
renderHeader('reports.html');

function bars(pairs) {
  const max = Math.max(1, ...pairs.map(p => p[1]));
  return pairs.map(([k, v]) => `<div class="bar"><span>${k}</span><div class="track"><div class="fill" style="width:${v / max * 100}%"></div></div><b>${v}</b></div>`).join('');
}
function facilityOnline(s, f) { const st = towerStatus(getTower(f.tower, s)).status; return st === 'Healthy' || st === 'Degraded' || !!s.reroutes[f.tower]; }

function render() {
  const s = loadState(), all = s.tickets, closed = all.filter(k => k.status === 'Closed');
  const avgClose = closed.length ? closed.reduce((a, k) => a + (k.closedAt - k.createdAt), 0) / closed.length / MIN : null;
  const inSla = closed.filter(k => (k.closedAt - k.createdAt) <= SLA_HOURS[ticketPriority(k, s).p] * 60 * MIN).length;
  const hospitals = DATA.facilities.filter(f => f.type === 'Hospital');
  const grouped = s.complaints.filter(c => findTicket(s, c.ticket).type !== 'Complaint').length;

  document.getElementById('kpis').innerHTML = [
    ['Total tickets', all.length], ['Open tickets', all.filter(isOpen).length], ['Closed (verified)', closed.length],
    ['Average time to close', avgClose == null ? '—' : fmtMin(avgClose)], ['Closed within SLA', closed.length ? Math.round(inSla / closed.length * 100) + '%' : '—'],
    ['Hospitals connected', hospitals.filter(f => facilityOnline(s, f)).length + ' of ' + hospitals.length],
    ['Customer reports', s.complaints.length + (s.complaints.length ? ` <span class="small muted">(${grouped} joined a known outage)</span>` : '')]
  ].map(k => `<div class="kpi"><div class="label">${k[0]}</div><div class="value">${k[1]}</div></div>`).join('');

  document.getElementById('byStatus').innerHTML = bars(['Open', 'Assigned', 'In progress', 'Resolved', 'Closed', 'Reopened'].map(x => [x, all.filter(k => k.status === x).length]));
  document.getElementById('byPrio').innerHTML = bars(['P1', 'P2', 'P3'].map(p => [p, all.filter(k => isOpen(k) && ticketPriority(k, s).p === p).length]));
  document.getElementById('bySource').innerHTML = bars(['Auto', 'Customer', 'Emergency'].map(x => [x, all.filter(k => k.source === x).length]));

  document.getElementById('facilities').innerHTML = '<tr><th>Facility</th><th>Type</th><th>Tower</th><th>Tower status</th><th>Connected?</th></tr>' + DATA.facilities.map(f => {
    const st = towerStatus(getTower(f.tower, s));
    return `<tr><td><b>${f.name}</b></td><td>${f.type}</td><td>${f.tower}</td><td>${badge(st.status)} <span class="small muted">${st.reason}</span></td>
      <td>${facilityOnline(s, f) ? '<span class="t-green">Yes</span>' + (s.reroutes[f.tower] ? ' (via re-route)' : '') : '<span class="t-red">No</span>'}</td></tr>`;
  }).join('');
}

document.getElementById('print').onclick = () => window.print();
document.getElementById('csv').onclick = () => {
  const s = loadState();
  const lines = [['ticket', 'type', 'asset', 'issue', 'priority', 'status', 'assigned_to', 'source', 'created', 'closed']].concat(s.tickets.map(k =>
    [k.id, k.type, k.asset, '"' + k.title.replace(/"/g, "'") + '"', ticketPriority(k, s).p, k.status, k.assignee ? engineerName(k.assignee) : '', k.source, fmtTime(k.createdAt), k.closedAt ? fmtTime(k.closedAt) : '']));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.map(l => l.join(',')).join('\n')], { type: 'text/csv' }));
  a.download = 'lifeline-tickets.csv'; a.click();
};
render();
onStateChange(render);
