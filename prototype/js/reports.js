/* Reports: outcome of the disaster, computed live from the simulated state */
(function () {
  const $ = id => document.getElementById(id);
  const typeName = { HOSPITAL: 'Hospitals', POLICE: 'Police stations', RELIEF_CAMP: 'Relief camps' };

  function facilityOnline(s, f, t) {
    const st = LL.status(s, f.tower, t);
    return st === 'Healthy' || st === 'Degraded' || !!s.reroutes[f.tower];
  }

  function render(s, t) {
    $('scope').textContent = s.disaster.on ? `Disaster: ${s.disaster.region.name} · ${LL.fmtClock(s.disaster.since)} to ${LL.fmtClock(t)} (live)` : `All activity up to ${LL.fmtClock(t)}`;

    const hosp = LL.FACILITIES.filter(f => f.type === 'HOSPITAL');
    const hospOn = hosp.filter(f => facilityOnline(s, f, t)).length;
    const critOn = LL.FACILITIES.filter(f => facilityOnline(s, f, t)).length;
    const affected = Object.keys(LL.SITES).filter(id => !s.assets[id].grid || LL.status(s, id, t) === 'Down');
    const saved = affected.filter(id => { const st = LL.status(s, id, t); return st === 'Healthy' || st === 'Degraded'; });
    const closed = s.tickets.filter(k => k.status === 'CLOSED' && k.resolvedAt != null);
    const mttr = closed.length ? closed.reduce((a, k) => a + (k.closedAt - k.createdAt), 0) / closed.length : null;
    const allClosed = s.tickets.filter(k => k.status === 'CLOSED');
    const inSla = allClosed.filter(k => (k.closedAt - k.createdAt) <= LL.SLA_MIN[LL.ticketScore(s, k, k.closedAt).prio]).length;
    const reopened = s.tickets.filter(k => k.activity.some(a => /reopened/i.test(a.text)));
    const firstTime = closed.filter(k => !reopened.includes(k)).length;

    $('tiles').innerHTML = [
      ['Hospitals connected', `${hospOn} <small>of ${hosp.length}</small>`],
      ['Critical facilities online', `${critOn} <small>of ${LL.FACILITIES.length} · ${Math.round(critOn / LL.FACILITIES.length * 100)}%</small>`],
      ['Sites kept on air', affected.length ? `${saved.length} <small>of ${affected.length}</small>` : '—'],
      ['Mean time to repair', mttr == null ? '—' : LL.fmtDur(mttr)],
      ['SLA compliance', allClosed.length ? Math.round(inSla / allClosed.length * 100) + '%' : '—'],
      ['Verified first time', closed.length ? Math.round(firstTime / closed.length * 100) + '%' : '—']
    ].map(([k, v]) => `<div class="tile"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');

    // Tickets by source (customer reports counted after grouping)
    const src = ['Auto', 'Customer', 'Engineer', 'Emergency Org'].map(x => [x, s.tickets.filter(k => k.source === x).length]);
    const max = Math.max(1, ...src.map(x => x[1]));
    const grouped = s.complaints.filter(c => { const k = LL.ticketById(s, c.ticket); return k && k.fault !== 'CUSTOMER'; }).length;
    $('bySource').innerHTML = src.map(([k, v]) => `<div class="hb"><span>${k}</span><i style="width:${Math.round(v / max * 220)}px"></i><b>${v}</b></div>`).join('') +
      `<div class="small muted">${grouped} customer report(s) were grouped under existing outages instead of opening new tickets.</div>`;

    // MTTR by priority
    const byP = ['P1', 'P2', 'P3'].map(p => { const ks = closed.filter(k => LL.ticketScore(s, k, k.closedAt).prio === p); return [p, ks.length ? ks.reduce((a, k) => a + (k.closedAt - k.createdAt), 0) / ks.length : null, ks.length]; });
    const maxM = Math.max(1, ...byP.map(x => x[1] || 0));
    $('mttr').innerHTML = byP.map(([p, m, n]) => `<div class="hb"><span>${p} (SLA ${LL.SLA_MIN[p] / 60} h)</span><i style="width:${m ? Math.round(m / maxM * 220) : 0}px"></i><b>${m == null ? 'no closed tickets' : LL.fmtDur(m) + ' · ' + n}</b></div>`).join('');

    // Facilities by type
    $('facilities').innerHTML = Object.keys(typeName).map(type => {
      const fs = LL.FACILITIES.filter(f => f.type === type), on = fs.filter(f => facilityOnline(s, f, t));
      const off = fs.filter(f => !facilityOnline(s, f, t)).map(f => f.name).join(', ');
      return `<div class="kv"><span>${typeName[type]}</span><b>${on.length} of ${fs.length}${off ? ` <span class="down" style="font-weight:400">· offline: ${LL.esc(off)}</span>` : ''}</b></div>`;
    }).join('') + LL.FACILITIES.filter(f => s.reroutes[f.tower]).map(f => `<div class="small muted">${LL.esc(f.name)} kept online by re-routing ${f.tower}</div>`).join('');

    // Repairs
    const dupes = (() => { const seen = {}; let n = 0; s.tickets.filter(k => k.status !== 'CLOSED' && ['POWER', 'UPLINK', 'HEARTBEAT', 'ROUTER'].includes(k.fault)).forEach(k => { const key = k.asset + k.fault; if (seen[key]) n++; seen[key] = 1; }); return n; })();
    $('repairs').innerHTML = [['Tickets closed as verified', closed.length], ['Reopened after a failed check', reopened.length], ['Being verified now', s.tickets.filter(k => k.status === 'VERIFYING').length], ['Duplicate open tickets', dupes], ['Truck and generator trips', s.tasks.length]]
      .map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('');

    // Sites table
    $('sites').innerHTML = '<tr><th>Site</th><th>Area</th><th>Status now</th><th>Backup left</th><th>Resource</th><th>Fallback</th></tr>' + (affected.length ? affected.map(id => {
      const d = LL.SITES[id], st = LL.status(s, id, t), p = LL.power(s, id, t, true);
      const task = s.tasks.filter(k => k.site === id && k.status !== 'CANCELLED').slice(-1)[0];
      const rr = s.reroutes[id];
      return `<tr><td class="b">${LL.assetLink(id)}</td><td>${d.area}</td><td>${LL.stBadge(st)}</td><td>${s.assets[id].grid ? 'Grid' : p.down ? '0 min' : LL.fmtLeft(p.left)}</td><td>${task ? task.res + (task.status === 'CONNECTED' ? ' · connected ' + LL.fmtClock(task.arrivedAt) : task.status === 'EN_ROUTE' ? ' · en route' : '') : '—'}</td><td>${rr ? 'Re-routed to ' + rr.to.map(o => o.id).join(', ') + ' (' + rr.pct + '%)' : d.kind === 'node' ? 'None (fiber)' : '—'}</td></tr>`;
    }).join('') : '<tr><td colspan="6" class="empty">No site has lost power yet.</td></tr>');
  }

  $('print').onclick = () => window.print();
  $('csv').onclick = () => {
    const s = LL.state, t = LL.now(s);
    const rows = [['ticket', 'type', 'asset', 'issue', 'score', 'priority', 'status', 'assignee', 'source', 'created', 'closed']].concat(s.tickets.map(k => {
      const sc = LL.ticketScore(s, k, t);
      return [k.id, k.type, k.asset, '"' + LL.ticketTitle(s, k, t).replace(/"/g, "'") + '"', sc.total, sc.prio, k.status, k.assignee ? LL.engName(k.assignee) : '', k.source, LL.fmtClock(k.createdAt), k.closedAt != null ? LL.fmtClock(k.closedAt) : ''];
    }));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' }));
    a.download = 'lifeline-tickets.csv'; a.click();
  };

  LL.boot({ roles: ['NOC'], shell: 'noc', active: 'reports', title: 'Reports', render });
})();
