/* Emergency organisation: network status at the facility, one-click emergency, own reports */
const user = requireRole('EMERGENCY');
renderHeader('emergency.html');
const fac = user ? findFacility(user.facility) : null;

function render() {
  if (!fac) return;
  const s = loadState();
  document.getElementById('facName').textContent = fac.name;
  document.getElementById('facType').textContent = fac.type + ' · served by tower ' + fac.tower + ' and fiber node ' + fac.node;

  // Mobile tower and broadband node that serve this facility
  const t = getTower(fac.tower, s), ts = towerStatus(t), n = getNode(fac.node, s), ns = nodeStatus(n);
  const truck = s.dispatched[fac.tower], rr = s.reroutes[fac.tower];
  const lines = [
    ['Mobile · ' + t.id, ts.status === 'Healthy' ? 'Working normally' : ts.reason + (t.power !== 'Grid' && t.power !== 'None' ? ' · ' + fmtMin(t.timeLeft) + ' of backup left' : ''), ts.status],
    ['Help on the way', truck ? truck.res + ' arriving in about ' + truck.eta + ' min' : rr ? 'Users moved to ' + rr.to.map(o => o.id).join(', ') : ts.status === 'Healthy' ? 'Not needed' : 'Waiting for the NOC to plan', truck || rr ? 'Healthy' : ts.status === 'Healthy' ? 'Healthy' : 'Degraded'],
    ['Broadband · ' + n.id, ns.status === 'Healthy' ? 'Working normally' : ns.reason, ns.status]
  ];
  document.getElementById('status').innerHTML = lines.map(l => `<div class="line"><span><b>${l[0]}</b><div class="small muted">${l[1]}</div></span>${badge(l[2])}</div>`).join('');

  // Own reports, with the live status of the ticket
  const mine = s.tickets.filter(k => k.type === 'Emergency' && k.facility === fac.id).reverse();
  document.getElementById('reports').innerHTML = '<tr><th>Code</th><th>Time</th><th>Problem</th><th>Status</th></tr>' +
    (mine.map(k => {
      const p = k.parent ? findTicket(s, k.parent) : null, live = k.status === 'Closed' ? k : p || k;
      return `<tr><td><b>${k.code}</b></td><td>${fmtTime(k.createdAt)}</td><td>${esc(k.title.split('·')[0].replace('Emergency: ', ''))}</td><td>${badge(live.status === 'Closed' ? 'Closed' : live.status)}</td></tr>`;
    }).join('') || '<tr><td colspan="4" class="empty">No reports yet</td></tr>');
}

document.getElementById('raise').onclick = () => {
  const out = raiseEmergency(fac.id, document.getElementById('issue').value, user.id);
  document.getElementById('done').innerHTML = `<div class="note green"><b>${out.code}</b> raised for ${out.asset}. The NOC has been alerted.</div>`;
  render();
};
render();
onStateChange(render);
