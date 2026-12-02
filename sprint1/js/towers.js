/* Tower health list with filters */
requireRole('NOC');
renderHeader('towers.html');

function render() {
  const s = loadState();
  const fStatus = document.getElementById('fStatus').value, fPower = document.getElementById('fPower').value, q = document.getElementById('q').value.trim().toLowerCase();
  const rows = DATA.towers.map(t0 => {
    const t = getTower(t0.id, s), st = towerStatus(t), sc = siteScore(t.id, s);
    return { t, st, sc };
  })
    .filter(r => (!fStatus || r.st.status === fStatus) && (!fPower || r.t.power === fPower) && (!q || (r.t.id + ' ' + r.t.area).toLowerCase().includes(q)))
    .sort((a, b) => (a.st.status === 'Healthy') - (b.st.status === 'Healthy') || b.sc.total - a.sc.total);

  document.getElementById('table').innerHTML =
    '<tr><th>Tower</th><th>Area</th><th>Status</th><th>Power</th><th>Battery</th><th>Fuel</th><th>Backup left</th><th>Signal</th><th>Load</th><th>Heartbeat</th><th>Priority</th></tr>' +
    (rows.map(({ t, st, sc }) => {
      const est = t.heartbeat === 'Lost' ? '~' : '';
      return `<tr class="link" data-id="${t.id}">
        <td><b>${t.id}</b></td><td>${t.area}</td>
        <td>${badge(st.status)}<div class="reason">${st.reason}</div></td>
        <td>${t.power}</td><td class="num">${est}${t.battery}%</td><td class="num">${t.fuel ? est + t.fuel + ' L' : '—'}</td>
        <td class="num">${t.power === 'Grid' ? '—' : `<span class="${t.timeLeft < 60 ? 't-red' : ''}">${est}${t.power === 'None' ? '0 min' : fmtMin(t.timeLeft)}</span>`}</td>
        <td class="num"><span class="${t.signal < -110 ? 't-red' : t.signal < -100 ? 't-amber' : ''}">${fmtDbm(t.signal)}${t.trend === 'falling' ? ' ↓' : ''}</span></td>
        <td class="num"><span class="${t.load > 90 ? 't-amber' : ''}">${t.load}%</span>${t.extraUsers ? '<div class="reason">+ re-routed users</div>' : ''}</td>
        <td>${t.heartbeat === 'Live' ? 'Live' : '<span class="t-red">Lost</span>'}</td>
        <td>${st.status === 'Healthy' ? '—' : prioBadge(sc.prio, sc.total)}</td></tr>`;
    }).join('') || '<tr><td colspan="11" class="empty">No towers match these filters</td></tr>');
}

['fStatus', 'fPower', 'q'].forEach(id => document.getElementById(id).addEventListener('input', render));
document.getElementById('table').onclick = e => { const tr = e.target.closest('tr[data-id]'); if (tr) location.href = 'tower.html?id=' + tr.dataset.id; };
render();
onStateChange(render);
