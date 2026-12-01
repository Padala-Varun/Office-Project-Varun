/* Wifi / fiber network: nodes, topology, routers; routers behind a failed node show Unknown */
(function () {
  const $ = id => document.getElementById(id);
  const A = LL.actions;
  let sel = LL.SITES[LL.qs('node')] ? LL.qs('node') : null;
  let showAll = false;

  function render(s, t) {
    if (!sel) sel = (LL.AGGS.filter(n => LL.status(s, n.id, t) !== 'Healthy')[0] || LL.AGGS[0]).id;
    const routerCount = (nid, st) => LL.ROUTERS.filter(r => r.node === nid && LL.routerStatus(s, r, t) === st).length;

    // Node list
    $('nodes').innerHTML = LL.AGGS.map(n => {
      const st = LL.status(s, n.id, t), a = s.assets[n.id], p = LL.power(s, n.id, t, true);
      const detail = a.fault === 'FIBER_CUT' ? 'uplink lost' : (a.grid ? 'on grid' : `on ${p.source.toLowerCase()} · ${LL.fmtLeft(p.left)} left`) + (a.latency > LL.RULES.highLatency ? ` · <b class="deg">latency ${a.latency} ms</b>` : '');
      return `<div class="node ${n.id === sel ? 'on' : ''}" data-node="${n.id}"><div class="row1"><span>${n.id}</span>${LL.stBadge(st)}</div><div class="small muted">${n.area} · ${detail} · 50 routers</div></div>`;
    }).join('');

    // Selected node
    const n = LL.SITES[sel], a = s.assets[sel], st = LL.status(s, sel, t), p = LL.power(s, sel, t, true);
    const up = LL.openTicket(s, sel, 'UPLINK'), pw = LL.openTicket(s, sel, 'POWER');
    const parent = up || (st === 'Down' ? pw : null) || LL.openTicket(s, sel, 'LATENCY');
    $('nodeTitle').innerHTML = `${sel} · topology <span class="muted small" style="font-weight:400">${n.area}</span>`;
    $('nodeActions').innerHTML = (a.fault ? '' : '<button class="btn sm ghost-red" data-act="cut">Inject fiber cut (demo)</button>') +
      (parent ? `<a class="btn sm" href="ticket-detail.html?id=${parent.id}">Open ${parent.id}</a><button class="btn sm" data-act="notify" ${parent.notified ? 'disabled' : ''}>${parent.notified ? 'Customers notified' : 'Notify affected customers'}</button>` : '');
    const unknown = routerCount(sel, 'Unknown'), offline = routerCount(sel, 'Offline'), weak = routerCount(sel, 'Weak signal');
    $('topo').innerHTML = `<span class="box">Core / OLT</span><span class="ln ${a.fault === 'FIBER_CUT' ? 'cut' : ''}"></span><span class="box ${st === 'Down' ? 'bad' : ''}">${sel}</span><span class="ln"></span><span class="box">Splitters · 6</span><span class="ln"></span><span class="box ${unknown ? 'unk' : ''}">Routers · ${unknown ? unknown + ' unknown' : 50 - offline + ' online'}</span>`;
    const grouped = s.complaints.filter(c => c.node === sel && c.status !== 'Resolved').length;
    const crit = LL.servedFacilities(sel).map(f => f.type === 'HOSPITAL' ? 'Hospital' : f.type === 'POLICE' ? 'Police' : 'Relief camp');
    $('tiles').innerHTML = [
      ['Routers unknown / offline / weak', `${unknown} / ${offline} / ${weak}`], ['Customers affected', st === 'Down' || a.latency > LL.RULES.highLatency ? 50 : offline + weak],
      ['Uplink · power · latency', `<span class="${a.fault ? 'down' : ''}">${a.fault ? 'Down' : 'Up'}</span> · ${a.grid ? 'Grid' : LL.fmtLeft(p.left)} · <span class="${a.latency > LL.RULES.highLatency ? 'deg' : ''}">${a.fault ? '—' : a.latency + ' ms'}</span>`],
      ['Grouped complaints', grouped], ['Critical sites', crit.length ? [...new Set(crit)].join(', ') : 'None']
    ].map(([k, v]) => `<div class="tile"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');
    $('note').innerHTML = st !== 'Down' && a.latency > LL.RULES.highLatency ? `<div class="info"><b>High latency on ${sel}: ${a.latency} ms</b> (limit ${LL.RULES.highLatency} ms). All 50 customers see slow internet; one Fiber ticket is open and their complaints group under it.</div>` : st === 'Down' ? `<div class="info"><b>Router state is Unknown while ${sel} is down:</b> LifeLine cannot see past a failed node. Router tickets are suppressed, and complaints from these accounts link to the parent ticket ${parent ? parent.id : ''}.</div>` : '';

    // Routers
    const list = LL.ROUTERS.filter(r => r.node === sel);
    const order = { Offline: 0, Unknown: 1, 'Weak signal': 2, Online: 3 };
    const shown = list.slice().sort((x, y) => order[LL.routerStatus(s, x, t)] - order[LL.routerStatus(s, y, t)]).slice(0, showAll ? 50 : 12);
    $('routersTitle').textContent = `Routers on ${sel} (${showAll ? 50 : 12} of 50)`;
    $('more').textContent = showAll ? 'Show fewer' : 'Show all 50';
    $('routers').innerHTML = '<tr><th>Router</th><th>Account</th><th>Status</th><th>Optical power</th><th>Ticket</th></tr>' + shown.map(r => {
      const rs = LL.routerStatus(s, r, t), cls = { Online: 'ok', 'Weak signal': 'deg', Offline: 'down', Unknown: 'unk' }[rs];
      const own = rs === 'Offline' ? LL.openTicket(s, r.id, 'ROUTER') : rs === 'Weak signal' ? LL.openTicket(s, r.id, 'WEAK') : null;
      const tk = rs === 'Unknown' && parent ? `<a href="ticket-detail.html?id=${parent.id}">${parent.id} (parent)</a>` : own ? `<a href="ticket-detail.html?id=${own.id}">${own.id}</a>` : '—';
      const fac = r.facility ? ' <span class="muted">· ' + LL.facility(r.facility).name + '</span>' : '';
      return `<tr><td class="b">${r.id}</td><td>${r.account.slice(0, 4)}••••${r.account.slice(-4)}${fac}</td><td><span class="st ${cls}">${rs}</span></td><td>${rs === 'Unknown' || rs === 'Offline' ? '—' : `<span class="${rs === 'Weak signal' ? 'deg b' : ''}">${LL.opticalDbm(r, s).toFixed(1)} dBm</span>`}</td><td>${tk}</td></tr>`;
    }).join('');

    // Router lookup
    const q = $('find').value.trim().toUpperCase();
    if (q.length >= 3) {
      const r = LL.ROUTERS.filter(x => x.id === q || x.account === q || x.id.includes(q) || x.account.includes(q))[0];
      $('found').innerHTML = r ? `${r.id} · ${r.account} · on <a href="wifi.html?node=${r.node}">${r.node}</a> · <b>${LL.routerStatus(s, r, t)}</b>` : 'No router matches';
    } else $('found').textContent = 'Try RTR-0412 or ' + LL.ROUTERS[3].account;
  }

  $('nodes').addEventListener('click', e => { const el = e.target.closest('[data-node]'); if (el) { sel = el.dataset.node; showAll = false; history.replaceState(null, '', 'wifi.html?node=' + sel); LL.rerender(); } });
  $('more').addEventListener('click', () => { showAll = !showAll; LL.rerender(); });
  $('find').addEventListener('input', () => LL.rerender());
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    if (b.dataset.act === 'cut') A.fiberCut(sel);
    if (b.dataset.act === 'notify') { const s = LL.state; const k = LL.openTicket(s, sel, 'UPLINK') || LL.openTicket(s, sel, 'POWER'); if (k) A.notify(k.id); }
    LL.rerender();
  });

  LL.boot({ roles: ['NOC'], shell: 'noc', active: 'wifi', title: 'Wifi / Fiber Network', render });
})();
