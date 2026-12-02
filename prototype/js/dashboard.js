/* Command Centre dashboard: KPIs, live map, recovery priority queue, alerts, people and resources */
(function () {
  const $ = id => document.getElementById(id);
  const setHTML = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };
  const QUEUE_FAULTS = ['POWER', 'UPLINK', 'HEARTBEAT', 'SIGNAL', 'LATENCY', 'ROUTER', 'WEAK', 'EMERGENCY', 'CUSTOMER'];

  function render(s, t) {
    const st = id => LL.status(s, id, t);
    const sug = LL.suggestRegion(s, t);
    const lost = Object.keys(LL.SITES).filter(id => !s.assets[id].grid);

    // Banners: Disaster Mode state, and LifeLine's region suggestion
    let banner = s.disaster.on
      ? `<div class="banner"><span><b>Disaster Mode active</b> · ${LL.esc(s.disaster.region.name)} since ${LL.fmtClock(s.disaster.since)} · auto-prioritisation and escalation on</span><a href="disaster.html">Open Disaster Mode →</a></div>`
      : lost.length ? `<div class="banner calm"><span><b class="warn">Disaster Mode off</b> · ${lost.length} site(s) on backup power</span><a href="disaster.html">Disaster Mode →</a></div>`
        : s.tickets.some(k => k.status !== 'CLOSED') ? `<div class="banner calm"><span><b>Disaster Mode off</b> · all sites on grid power · faults are handled in the normal ticket flow</span><a href="disaster.html">Disaster Mode →</a></div>`
        : `<div class="banner calm"><span><b>Calm city</b> · all sites on grid power. Use Demo controls (bottom right) to start the scenario.</span><a href="disaster.html">Disaster Mode →</a></div>`;
    if (sug) banner += `<div class="banner sug"><span><b>LifeLine suggests ${s.disaster.on ? 'widening the region' : 'Disaster Mode'}</b> · ${sug.count} sites lost grid power within 15 min (${LL.esc(sug.areas.slice(0, 4).join(', '))}${sug.areas.length > 4 ? '…' : ''}). Region shown in orange.</span><a href="disaster.html">Review region →</a></div>`;
    setHTML($('banner'), banner);

    // KPI tiles
    const towersDown = LL.TOWERS.filter(x => st(x.id) === 'Down' || st(x.id) === 'Unknown');
    const onBackup = lost.filter(id => st(id) !== 'Down');
    const degraded = LL.TOWERS.filter(x => st(x.id) === 'Degraded' && s.assets[x.id].grid).length + LL.AGGS.filter(x => st(x.id) === 'Degraded' && s.assets[x.id].grid).length;
    const nodesDown = LL.AGGS.filter(x => st(x.id) === 'Down');
    const unknownRouters = LL.ROUTERS.filter(r => LL.routerStatus(s, r, t) === 'Unknown').length;
    const open = s.tickets.filter(k => k.status !== 'CLOSED').length;
    let impacted = 0;
    towersDown.forEach(x => { const rr = s.reroutes[x.id]; impacted += x.subs - (rr ? rr.to.reduce((a, o) => a + o.users, 0) : 0); });
    nodesDown.forEach(x => { impacted += x.customers; });
    impacted += Object.keys(s.routersOff).length;
    $('tiles').innerHTML = [
      ['Towers down', towersDown.length], ['On backup power', onBackup.length], ['Signal / load issues', degraded], ['Fiber nodes down', nodesDown.length],
      ['Routers unknown', unknownRouters], ['Open tickets', open], ['Customers impacted', impacted.toLocaleString('en-IN')]
    ].map(([k, v]) => `<div class="tile"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');

    // Map (dotted grey lines = re-route proposals waiting for the NOC)
    LL.drawMap($('map'), {
      proposals: true, suggest: sug,
      onSite: id => { if (id.startsWith('TWR')) location.href = 'tower-detail.html?id=' + id; else if (id.startsWith('AGG')) location.href = 'wifi.html?node=' + id; }
    });

    // Waiting for the NOC's decision: one click to the right screen
    const dec = [];
    LL.TOWERS.forEach(d => {
      if (!LL.needsReroute(s, d.id, t)) return;
      const opts = LL.rerouteOptions(s, d.id, t);
      if (opts.length) dec.push(`<a class="dec" href="tower-detail.html?id=${d.id}#reroute"><span class="w"><b>Re-route ${d.id}</b> → ${opts.map(o => o.id).join(', ')}</span><span class="go">Review</span></a>`);
    });
    s.tickets.filter(c => c.fault === 'UNREACHABLE' && c.status !== 'CLOSED').forEach(c => dec.push(`<a class="dec" href="ticket-detail.html?id=${c.id}"><span class="w"><b>Engineer cannot reach ${c.asset}</b> · ${LL.esc(c.note)}</span><span class="go">Open</span></a>`));
    s.tickets.filter(k => k.fault === 'CUSTOMER' && k.status === 'OPEN' && !k.assignee).forEach(k => {
      const n = s.complaints.filter(c => c.ticket === k.id).length;
      dec.push(`<a class="dec" href="ticket-detail.html?id=${k.id}"><span class="w"><b>Customer report${n > 1 ? 's (' + n + ')' : ''}</b> · ${LL.esc(k.note)} near ${k.asset} · no fault detected</span><span class="go">Check</span></a>`);
    });
    const toApprove = LL.plan(s, t).filter(r => r.kind === 'PLAN').length;
    if (toApprove) dec.push(`<a class="dec" href="disaster.html"><span class="w"><b>${toApprove} dispatch task${toApprove > 1 ? 's' : ''}</b> wait${toApprove > 1 ? '' : 's'} for approval</span><span class="go">Approve</span></a>`);
    if (sug) dec.push(`<a class="dec" href="disaster.html"><span class="w"><b>Disaster region suggested</b> · ${sug.count} sites lost grid power</span><span class="go">Review</span></a>`);
    setHTML($('decide'), dec.length ? `<div class="decide"><div class="hd">Waiting for your decision</div>${dec.join('')}</div>` : '');

    // Priority queue: open fault tickets, highest score first
    const faults = s.tickets.filter(k => k.status !== 'CLOSED' && QUEUE_FAULTS.includes(k.fault))
      .map(k => ({ k, sc: LL.ticketScore(s, k, t) }))
      .sort((a, b) => b.sc.total - a.sc.total);
    setHTML($('queue'), faults.length ? faults.slice(0, 9).map(({ k, sc }) => {
      const tower = LL.SITES[k.asset] && LL.SITES[k.asset].kind === 'tower';
      const child = s.tickets.filter(c => c.parent === k.id && c.fault === 'UNREACHABLE' && c.status !== 'CLOSED')[0];
      const tr = tower ? LL.signalTrend(s, k.asset, t) : null;
      let sub = child ? 'Engineer cannot reach the site: ' + child.note
        : k.fault === 'POWER' && !s.assets[k.asset].grid ? (LL.servedFacilities(k.asset).map(f => f.name).join(', ') || 'no critical sites')
        : k.fault === 'UPLINK' ? '50 routers unknown · customers grouped'
        : k.fault === 'HEARTBEAT' ? 'values estimated from the last reading'
        : k.fault === 'SIGNAL' ? (tr ? `falling ${(tr.rate * 10).toFixed(0)} dB per 10 min · RF engineer needed` : 'RF engineer needed')
        : k.fault === 'LATENCY' ? '50 broadband customers on a slow link'
        : k.fault === 'ROUTER' || k.fault === 'WEAK' ? 'single customer' : (k.note || '');
      // Re-route: one click to the tower page when LifeLine suggests it
      let rr = '';
      if (tower && ['POWER', 'HEARTBEAT', 'SIGNAL'].includes(k.fault)) {
        if (s.reroutes[k.asset]) rr = `<span class="rr done">Re-routed · ${s.reroutes[k.asset].pct}%</span>`;
        else if (LL.needsReroute(s, k.asset, t)) {
          const opts = LL.rerouteOptions(s, k.asset, t);
          rr = opts.length ? `<a class="rr" href="tower-detail.html?id=${k.asset}#reroute">Re-route suggested → ${opts.map(o => o.id).join(', ')}</a>` : '<span class="rr none">Re-route: no healthy neighbour in range</span>';
        }
      }
      return `<div class="qi" data-href="ticket-detail.html?id=${k.id}"><div><div class="t">${k.asset} · ${LL.esc(LL.ticketTitle(s, k, t))}</div><div class="s">${k.id}${sub ? ' · ' + LL.esc(sub) : ''}</div>${rr}</div><div class="score ${sc.prio.toLowerCase()}">${sc.total}<small>${sc.prio}</small></div></div>`;
    }).join('') : '<div class="empty">No open faults. The network is healthy.</div>');

    // Alerts (click one to open what it is about)
    const al = s.alerts.slice().sort((a, b) => b.t - a.t).slice(0, 14);
    const cls = { Critical: 'down', Warning: 'deg', Info: 'ver' };
    setHTML($('alerts'), al.length ? al.map(a => `<div class="alert-row"><span class="tm">${LL.fmtClock(a.t)}</span><span class="tx">${a.link ? `<a href="${a.link}">${LL.esc(a.text)}</a>` : LL.esc(a.text)}</span><span class="lv ${cls[a.level]}">${a.level}</span></div>`).join('') : '<div class="empty">No alerts yet</div>');

    // Engineers and resources
    const eng = LL.ENGINEERS.map(e => {
      const job = LL.engineerJob(s, e.id);
      return `<div class="kv"><span>${e.name} · ${LL.skills(e)}</span><span>${job ? (job.status === 'IN_PROGRESS' ? 'On site · ' : 'Assigned · ') + job.asset : 'Available'}</span></div>`;
    }).join('');
    const res = LL.RESOURCES.map(r => {
      const p = LL.resourcePos(s, r, t), k = p.task;
      const txt = !k ? 'Free · ' + LL.nodePlace(s.resNode[r.id]) : k.status === 'CONNECTED' ? 'Connected · ' + k.site : 'En route · ' + k.site + ' · ETA ' + LL.fmtLeft(k.eta - t);
      return `<div class="kv"><span>${r.id}</span><span>${txt}</span></div>`;
    }).join('');
    $('people').innerHTML = eng + res;
  }

  // Queue item opens its ticket; the re-route link inside goes to the tower
  $('queue').addEventListener('click', e => {
    if (e.target.closest('a')) return;
    const q = e.target.closest('.qi[data-href]'); if (q) location.href = q.dataset.href;
  });

  LL.boot({ roles: ['NOC'], shell: 'noc', active: 'dashboard', title: 'Command Centre', render });
})();
