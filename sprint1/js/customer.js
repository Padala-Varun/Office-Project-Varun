/* Customer portal: report a problem (no login), track it, see known outages */
renderHeader('customer.html', true);
let service = 'Mobile';

document.getElementById('areas').innerHTML = DATA.towers.map(t => `<option value="${t.area} · ${t.pin}">`).join('');
document.getElementById('demoAcc').innerHTML = 'Demo accounts: ' + ['RTR-0105', 'RTR-0203', 'RTR-0412'].map(id => { const r = findRouter(id); return `<a href="#" data-acc="${r.account}">${r.account}</a>`; }).join(' · ');

function render() {
  const s = loadState();
  // Show which tower serves the typed area, and if it already has an outage
  const t0 = findArea(document.getElementById('area').value);
  if (t0) {
    const t = getTower(t0.id, s), st = towerStatus(t);
    document.getElementById('areaInfo').innerHTML = `Served by ${t.id} · ` + (st.status === 'Healthy' ? 'no known problem' : `<b class="t-red">known problem: ${st.reason.toLowerCase()}</b>`);
  } else document.getElementById('areaInfo').textContent = '';

  // Known outages
  const list = [];
  DATA.towers.forEach(t0 => { const t = getTower(t0.id, s), st = towerStatus(t); if (st.status === 'Down' || st.status === 'Unknown') list.push(['Mobile · ' + t.area, s.reroutes[t.id] ? 'Users moved to nearby towers' : 'Engineers are working on it']); });
  DATA.nodes.forEach(n0 => { const n = getNode(n0.id, s), st = nodeStatus(n); if (st.status === 'Down') list.push(['Wifi · ' + n.area, 'Fiber cut: engineers are working on it']); else if (n.latency > 150) list.push(['Wifi · ' + n.area, 'Slow internet: engineers are working on it']); });
  document.getElementById('outages').innerHTML = list.map(x => `<div class="list-item"><span><b>${x[0]}</b><div class="small muted">${x[1]}</div></span></div>`).join('') || '<div class="muted">No known outages.</div>';

  showTrack();
}

function showTrack() {
  const ref = document.getElementById('ref').value.trim().toUpperCase();
  const box = document.getElementById('trackResult');
  if (!ref) { box.innerHTML = ''; return; }
  const s = loadState(), c = s.complaints.find(x => x.ref === ref);
  if (!c) { box.innerHTML = '<div class="small t-red">No report with this code.</div>'; return; }
  const k = findTicket(s, c.ticket);
  const stage = k.status === 'Closed' ? 4 : k.status === 'In progress' || k.status === 'Resolved' ? 3 : k.status === 'Assigned' ? 2 : 1;
  box.innerHTML = `<b>${esc(c.issue)}</b> · ${esc(c.where)} · ${fmtTime(c.at)}
    <div class="track-steps">${['Received', 'Assigned', 'In progress', 'Resolved'].map((x, i) => `<div class="${i < stage ? 'done' : ''}">${x}</div>`).join('')}</div>
    <div class="small muted">${k.type !== 'Complaint' ? 'Your report is part of a known outage.' : 'Our team is checking reports from your area.'}${k.notified ? ' <b>Notice from the NOC: the outage is confirmed and engineers are working on it.</b>' : ''}</div>`;
}

// Service switch
document.getElementById('service').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  service = b.dataset.svc;
  document.querySelectorAll('#service button').forEach(x => x.classList.toggle('on', x === b));
  document.getElementById('mobileForm').hidden = service !== 'Mobile';
  document.getElementById('wifiForm').hidden = service !== 'Wifi';
};
document.getElementById('demoAcc').onclick = e => { const a = e.target.closest('[data-acc]'); if (a) { e.preventDefault(); document.getElementById('account').value = a.dataset.acc; } };
document.getElementById('area').oninput = render;

// Submit
document.getElementById('submit').onclick = () => {
  const report = service === 'Mobile'
    ? { service, area: document.getElementById('area').value, issue: document.getElementById('mIssue').value, place: document.getElementById('place').value, note: document.getElementById('note').value }
    : { service, account: document.getElementById('account').value, issue: document.getElementById('wIssue').value, note: document.getElementById('note').value };
  const out = submitComplaint(report);
  const box = document.getElementById('result');
  if (out.error) { box.innerHTML = `<div class="note red">${out.error}</div>`; return; }
  box.innerHTML = `<div class="note green">Report received. Your reference code:<div class="code">${out.ref}</div>${out.grouped ? 'It was added to a known outage that engineers are already working on.' : 'Our team will check reports from your area.'}</div>`;
  document.getElementById('note').value = '';
  document.getElementById('ref').value = out.ref;
  render();
};
document.getElementById('track').onclick = showTrack;

render();
onStateChange(render);
