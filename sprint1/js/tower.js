/* Tower detail: status, priority breakdown, re-routing, truck, tickets */
const user = requireRole('NOC');
renderHeader('towers.html');

const id = DATA.towers.some(t => t.id === qs('id')) ? qs('id') : 'TWR-12';
const pick = document.getElementById('pick');
pick.innerHTML = DATA.towers.map(t => `<option ${t.id === id ? 'selected' : ''}>${t.id}</option>`).join('');
pick.onchange = () => { location.href = 'tower.html?id=' + pick.value; };
document.getElementById('crumb').textContent = id;

function render() {
  const s = loadState(), t = getTower(id, s), st = towerStatus(t), sc = siteScore(id, s), rr = s.reroutes[id];
  document.getElementById('title').innerHTML = `<h1>${id} · ${t.area} ${badge(st.status)}</h1><div class="muted">${st.reason}${rr ? ' · users re-routed' : ''}</div>`;

  // Tiles
  const tiles = [
    ['Power source', t.power, t.power === 'Grid' ? 'Mains power' : 'Grid power lost'],
    ['Backup left', t.power === 'Grid' ? '—' : t.power === 'None' ? '0 min' : fmtMin(t.timeLeft), 'Battery ' + t.battery + '% · fuel ' + (t.fuel || 0) + ' L'],
    ['Signal', fmtDbm(t.signal), t.trend === 'falling' ? 'Falling ↓ (early warning)' : 'Stable'],
    ['Load', t.load + '%', (t.subs + t.extraUsers).toLocaleString('en-IN') + ' of ' + t.capacity.toLocaleString('en-IN') + ' users'],
    ['Subscribers', t.subs.toLocaleString('en-IN'), facilitiesOf(id).map(f => f.name).join(', ') || 'No critical sites']
  ];
  document.getElementById('tiles').innerHTML = tiles.map(x => `<div class="kpi"><div class="label">${x[0]}</div><div class="value sm">${x[1]}</div><div class="sub">${x[2]}</div></div>`).join('');

  // Silent tower: show the estimate and any manual reading from an engineer
  const rd = s.readings[id];
  document.getElementById('estimate').innerHTML = t.heartbeat === 'Lost'
    ? `<div class="note warn"><b>This tower stopped reporting.</b> The values above are estimates from the last reading.${rd ? ` Engineer reading at ${fmtTime(rd.at)} (${esc(rd.by)}): battery ${rd.battery}%, fuel ${rd.fuel} L.` : ' A field engineer can send a manual reading from the My jobs page.'}</div>` : '';

  // Priority breakdown
  document.getElementById('scoreTitle').innerHTML = st.status === 'Healthy' ? 'Priority (tower is healthy)' : `Why ${sc.prio} · score ${sc.total} / 100`;
  document.getElementById('score').innerHTML = sc.parts.map(p => `<div class="kv"><span>${p[0]}</span><b>+${p[1]}</b></div>`).join('');

  // Re-routing
  const card = document.getElementById('rerouteCard'), box = document.getElementById('reroute');
  const opts = rerouteOptions(id, s), suggest = needsReroute(id, s);
  card.classList.toggle('suggest', suggest);
  if (rr) {
    box.innerHTML = `<div class="note green">Re-routed at ${fmtTime(rr.at)}: <b>${rr.pct}%</b> of users are now served by neighbours.</div>` +
      rr.to.map(o => `<div class="kv"><span>${o.id}</span><b>${o.users.toLocaleString('en-IN')} users</b></div>`).join('') +
      '<p><button class="btn" id="rollback">Roll back re-route</button></p>';
  } else if (!opts.length) {
    box.innerHTML = '<div class="muted">No neighbour tower covers this area.</div>';
  } else {
    box.innerHTML = (suggest ? '<div class="note warn"><b>Re-route suggested:</b> this tower is down, unknown, or a truck cannot reach it in time.</div>' : '<p class="small muted">Not needed now. Healthy neighbours that could take the users:</p>') +
      opts.map(o => `<label class="opt ${o.ok ? '' : 'no'}"><input type="checkbox" value="${o.id}" ${o.ok ? 'checked' : 'disabled'}><span><b>${o.id}</b> · ${o.area} · ${badge(o.status)}<br><span class="small muted">${o.ok ? 'Spare capacity: ' + o.spare.toLocaleString('en-IN') + ' users (keeps it at or below 90%)' : 'Not eligible: ' + o.why}</span></span></label>`).join('') +
      `<button class="btn primary" id="apply" ${opts.some(o => o.ok) ? '' : 'disabled'}>Re-route users</button>`;
  }

  // Truck / generator
  const d = s.dispatched[id], row = buildPlan(s).find(r => r.id === id);
  document.getElementById('dispatch').innerHTML = d ? `<div class="kv"><span>${d.res}</span><b>On the way · ETA ${d.eta} min</b></div>`
    : row ? `<div class="kv"><span>${row.kind}${row.res ? ': ' + row.res : ''}</span><a href="disaster.html">Open plan →</a></div><div class="small muted">${row.reason}</div>`
    : `<div class="muted">${t.power === 'Grid' ? 'On grid power: no truck needed.' : s.disaster.on ? 'Not in the plan (outside the region or more than 6 h of backup left).' : 'Turn on Disaster Mode to plan trucks.'}</div>`;

  // Tickets
  const list = s.tickets.filter(k => k.asset === id);
  document.getElementById('tickets').innerHTML = list.map(k => `<div class="list-item"><span><a href="ticket.html?id=${k.id}"><b>${k.id}</b></a> · ${esc(k.title)}</span>${badge(k.status)}</div>`).join('') || '<div class="muted">No tickets.</div>';
}

document.addEventListener('click', e => {
  if (e.target.id === 'apply') {
    const ids = [...document.querySelectorAll('#reroute input:checked')].map(i => i.value);
    applyReroute(id, ids, user.name); toast('Users re-routed'); render();
  }
  if (e.target.id === 'rollback') { rollbackReroute(id); toast('Re-route rolled back'); render(); }
});
render();
onStateChange(render);
