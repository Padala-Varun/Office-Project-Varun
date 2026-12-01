/* Tower Health Monitor: every tower with power, backup time, signal, load, heartbeat and priority */
(function () {
  const $ = id => document.getElementById(id);
  let filter = 'All';

  function rowsFor(s, t) {
    return LL.TOWERS.map(d => {
      const a = s.assets[d.id], st = LL.status(s, d.id, t), p = LL.power(s, d.id, t, true), sc = LL.scoreOf(s, d.id, t);
      const extra = a.extraUsers || 0, sg = LL.signal(s, d.id, t), lp = LL.loadPct(s, d.id), tr = LL.signalTrend(s, d.id, t);
      const signal = sg == null ? '—' : `<span class="${sg < LL.RULES.noSignal ? 'down b' : sg < LL.RULES.lowSignal ? 'deg b' : ''}">${LL.fmtDbm(sg)}${tr ? ' ↓' : ''}</span>`;
      const load = st === 'Down' || st === 'Unknown' ? '—' : `<span class="${lp > LL.RULES.congested ? 'deg b' : ''}">${lp}%</span>` + (extra ? ' <small>↑ re-route</small>' : '') + (a.crowd ? ' <small>crowd</small>' : '');
      const hb = st === 'Unknown' ? LL.fmtDur(t - a.silentAt) + ' ago' : st === 'Down' ? LL.fmtDur(t - (LL.downSince(s, d.id, t) || t)) + ' ago' : 'Live';
      return { d, a, st, p, sc, sg, lp, signal, load, hb, why: LL.reasons(s, d.id, t), est: st === 'Unknown' };
    }).sort((x, y) => {
      const hx = x.st === 'Healthy' ? 1 : 0, hy = y.st === 'Healthy' ? 1 : 0;
      return hx - hy || y.sc.total - x.sc.total || x.p.left - y.p.left;
    });
  }

  function render(s, t) {
    const all = rowsFor(s, t);
    const count = f => all.filter(r => f === 'All' ? true : f === 'On backup' ? !r.a.grid && r.st !== 'Down' : r.st === f).length;
    $('chips').innerHTML = ['All', 'Down', 'Unknown', 'Degraded', 'Healthy', 'On backup'].map(f => `<button data-f="${f}" class="${filter === f ? 'on' : ''}">${f} · ${count(f)}</button>`).join('');
    const region = $('region').value, src = $('source').value, q = $('q').value.trim().toLowerCase();
    const rows = all.filter(r =>
      (filter === 'All' || (filter === 'On backup' ? !r.a.grid && r.st !== 'Down' : r.st === filter)) &&
      (!region || (region === 'in') === LL.inRegion(s, r.d)) &&
      (!src || r.p.source === src) &&
      (!q || (r.d.id + ' ' + r.d.area).toLowerCase().includes(q)));
    $('tbl').innerHTML = '<tr><th>Tower</th><th>Area</th><th>Status</th><th>Power</th><th>Battery</th><th>Fuel</th><th>Time left</th><th>Signal</th><th>Load</th><th>Heartbeat</th><th>Priority</th><th></th></tr>' +
      (rows.length ? rows.map(r => {
        const est = v => r.est ? `<span class="dot">~${v}</span>` : v;
        const batt = LL.battPct(r.d.id, r.p.batt) + '%';
        const fuel = r.a.gen ? Math.round(r.p.fuel) + ' L' : 'No DG';
        const left = r.a.grid ? '—' : r.p.down ? '<span class="down b">0 min</span>' : `<span class="${r.p.left < 45 ? 'down b' : 'b'}">${est(LL.fmtLeft(r.p.left))}</span>`;
        const prio = r.st === 'Healthy' ? '—' : `<span class="b ${r.sc.prio.toLowerCase()}">${r.sc.total} · ${r.sc.prio}</span>`;
        return `<tr class="click" data-id="${r.d.id}"><td class="b"><a href="tower-detail.html?id=${r.d.id}">${r.d.id}</a></td><td>${r.d.area}</td><td>${LL.stBadge(r.st)}${r.est ? '<span class="est">Estimated</span>' : ''}${r.st !== 'Healthy' && r.why.length ? `<div class="why">${LL.esc(r.why.join(', '))}</div>` : ''}</td><td>${r.p.source === 'None' ? 'None' : r.p.source}${r.est ? '?' : ''}</td><td>${est(batt)}</td><td>${est(fuel)}</td><td>${left}</td><td>${r.signal}</td><td>${r.load}</td><td>${r.hb}</td><td>${prio}</td><td><a href="tower-detail.html?id=${r.d.id}">View</a></td></tr>`;
      }).join('') : '<tr><td colspan="12" class="empty">No towers match these filters</td></tr>');
  }

  $('chips').addEventListener('click', e => { const b = e.target.closest('button[data-f]'); if (b) { filter = b.dataset.f; LL.rerender(); } });
  ['region', 'source'].forEach(id => $(id).addEventListener('change', () => LL.rerender()));
  $('q').addEventListener('input', () => LL.rerender());
  $('tbl').addEventListener('click', e => { const tr = e.target.closest('tr[data-id]'); if (tr && !e.target.closest('a')) location.href = 'tower-detail.html?id=' + tr.dataset.id; });
  $('csv').addEventListener('click', () => {
    const s = LL.state, t = LL.now(s);
    const lines = [['tower', 'area', 'status', 'reason', 'power', 'battery_pct', 'fuel_l', 'time_left_min', 'signal_dbm', 'load_pct', 'score', 'priority']].concat(rowsFor(s, t).map(r =>
      [r.d.id, r.d.area, r.st, r.why.join(' / '), r.p.source, LL.battPct(r.d.id, r.p.batt), Math.round(r.p.fuel), r.a.grid ? '' : Math.round(r.p.left), r.sg == null ? '' : r.sg, r.lp, r.st === 'Healthy' ? '' : r.sc.total, r.st === 'Healthy' ? '' : r.sc.prio]));
    const blob = new Blob([lines.map(l => l.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'lifeline-towers-' + LL.fmtClock(t).replace(/\W/g, '') + '.csv'; a.click();
  });

  LL.boot({ roles: ['NOC'], shell: 'noc', active: 'towers', title: 'Tower Health Monitor', render });
})();
