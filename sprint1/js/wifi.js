/* Wifi / Fiber network: nodes, their routers, router search */
const user = requireRole('NOC');
renderHeader('wifi.html');
let selected = DATA.nodes.some(n => n.id === qs('node')) ? qs('node') : 'AGG-01';

function render() {
  const s = loadState();

  // Node list
  document.getElementById('nodes').innerHTML = DATA.nodes.map(n0 => {
    const n = getNode(n0.id, s), st = nodeStatus(n);
    return `<a class="node ${n.id === selected ? 'selected' : ''}" data-node="${n.id}"><div class="top"><span>${n.id}</span>${badge(st.status)}</div><div class="small muted">${n.area} · ${st.reason}</div></a>`;
  }).join('');

  // Selected node
  const n = getNode(selected, s), st = nodeStatus(n), ticket = openFaultTicket(s, n.id, ['UPLINK', 'LATENCY', 'POWER']);
  const routers = DATA.routers.filter(r => r.node === n.id).map(r => getRouter(r.id, s));
  const count = name => routers.filter(r => routerStatus(r, s) === name).length;
  document.getElementById('nodeCard').innerHTML = `
    <h2>${n.id} · ${n.area} ${badge(st.status)}</h2>
    <div class="chain"><span class="box">Core network</span><i class="${n.fiberCut ? 'cut' : ''}">${n.fiberCut ? '✕ cut' : '→'}</i><span class="box ${st.status === 'Down' ? 'bad' : ''}">${n.id}</span><i>→</i><span class="box">Splitters</span><i>→</i><span class="box">50 routers</span></div>
    <div class="grid cols-2">
      <div>
        <div class="kv"><span>Status</span><b>${st.reason}</b></div>
        <div class="kv"><span>Power</span><b>${n.power}${n.power !== 'Grid' ? ' · ' + fmtMin(n.timeLeft) + ' left' : ''}</b></div>
        <div class="kv"><span>Latency</span><b class="${n.latency > 150 ? 't-amber' : ''}">${n.fiberCut ? '—' : n.latency + ' ms'}</b></div>
      </div>
      <div>
        <div class="kv"><span>Critical sites</span><b>${facilitiesOf(n.id).map(f => f.name).join(', ') || 'None'}</b></div>
        <div class="kv"><span>Routers unknown / offline / weak</span><b>${st.status === 'Down' ? 50 : 0} / ${count('Offline')} / ${count('Weak signal')}</b></div>
        <div class="kv"><span>Open ticket</span><b>${ticket ? `<a href="ticket.html?id=${ticket.id}">${ticket.id}</a>` : '—'}</b></div>
      </div>
    </div>
    ${st.status === 'Down' ? '<div class="note red" style="margin-top:12px">The node is down, so its 50 routers show <b>Unknown</b>: LifeLine cannot see past a failed node. One ticket covers them all, and customer reports from these routers are added to it.</div>' : ''}
    ${ticket ? `<button class="btn" id="notify" ${ticket.notified ? 'disabled' : ''}>${ticket.notified ? 'Customers notified' : 'Notify affected customers'}</button>` : ''}`;

  // Routers
  document.getElementById('routersTitle').textContent = `Routers on ${n.id} (12 of 50 shown)`;
  document.getElementById('routers').innerHTML = '<tr><th>Router</th><th>Account</th><th>Status</th><th>Optical power</th><th>Ticket</th></tr>' + routers.map(r => {
    const rs = routerStatus(r, s), own = openFaultTicket(s, r.id), tk = own || (rs === 'Unknown' ? ticket : null);
    return `<tr><td><b>${r.id}</b></td><td>${maskAccount(r.account)}${r.facility ? ' <span class="small muted">· ' + findFacility(r.facility).name + '</span>' : ''}</td><td>${badge(rs)}</td>
      <td>${rs === 'Unknown' || rs === 'Offline' ? '—' : `<span class="${rs === 'Weak signal' ? 't-amber' : ''}">${fmtDbm(Math.round(r.optical * 10) / 10)}</span>`}</td>
      <td>${tk ? `<a href="ticket.html?id=${tk.id}">${tk.id}</a>${own ? '' : ' (node)'}` : '—'}</td></tr>`;
  }).join('');

  // Router search
  const q = document.getElementById('find').value.trim().toUpperCase();
  const r = q.length >= 3 ? DATA.routers.find(x => x.id.includes(q) || x.account.includes(q)) : null;
  document.getElementById('found').innerHTML = q.length < 3 ? 'Try RTR-0412 or ' + DATA.routers[3].account
    : r ? `${r.id} · ${r.account} · on <a href="wifi.html?node=${r.node}">${r.node}</a> · <b>${routerStatus(getRouter(r.id, s), s)}</b>` : 'No router matches';
}

document.getElementById('nodes').onclick = e => { const el = e.target.closest('[data-node]'); if (el) { selected = el.dataset.node; history.replaceState(null, '', 'wifi.html?node=' + selected); render(); } };
document.getElementById('find').oninput = render;
document.addEventListener('click', e => {
  if (e.target.id === 'notify') {
    const t = openFaultTicket(loadState(), selected, ['UPLINK', 'LATENCY', 'POWER']);
    addNote(t.id, user.name, 'Outage notice sent to affected customers', true); toast('Customers notified'); render();
  }
});
render();
onStateChange(render);
