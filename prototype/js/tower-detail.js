/* Tower detail: tiles, history, score breakdown, coverage re-routing, dispatch, linked tickets */
(function () {
  const $ = id => document.getElementById(id);
  const A = LL.actions;
  const id = LL.SITES[LL.qs('id')] && LL.SITES[LL.qs('id')].kind === 'tower' ? LL.qs('id') : 'TWR-12';
  const d = LL.SITES[id];
  const checked = {};
  document.title = id + ' · LifeLine';
  $('crumb').textContent = id;
  $('pick').innerHTML = LL.TOWERS.map(x => `<option ${x.id === id ? 'selected' : ''}>${x.id}</option>`).join('');
  $('pick').onchange = e => { location.href = 'tower-detail.html?id=' + e.target.value; };

  function render(s, t) {
    const a = s.assets[id], st = LL.status(s, id, t), p = LL.power(s, id, t, true), sc = LL.scoreOf(s, id, t);
    const row = (LL.plan(s, t) || []).filter(r => r.site === id)[0];
    const rr = s.reroutes[id];

    // Header
    $('head').innerHTML = `<h2>${id} · ${d.area}</h2>${LL.stBadge(st)}${st === 'Unknown' ? '<span class="est">Estimated</span>' : ''}` +
      (row && row.kind === 'CANNOT_SAVE' ? `<span class="chip red">${row.unreachable ? 'Cannot reach' : 'Cannot save in time'}</span>` : '') +
      LL.reasons(s, id, t).filter(x => st !== 'Healthy').map(x => `<span class="chip">${LL.esc(x)}</span>`).join('') +
      (rr ? '<span class="chip">Re-routed</span>' : '') + (st !== 'Healthy' ? `<span class="chip">${sc.prio} · ${sc.total}</span>` : '');

    // Tiles
    const extra = a.extraUsers || 0, crowd = a.crowd || 0, sg = LL.signal(s, id, t), tr = LL.signalTrend(s, id, t), lp = LL.loadPct(s, id);
    const R = LL.RULES;
    const sigTxt = sg == null ? (st === 'Unknown' ? 'No heartbeat' : 'Off air')
      : `<span class="${sg < R.noSignal ? 'down' : sg < R.lowSignal ? 'deg' : ''}">${LL.fmtDbm(sg)}</span>` +
        (tr ? `<small>falling ${(tr.rate * 10).toFixed(0)} dB / 10 min${tr.toLow > 0 ? ' · −100 in ' + LL.fmtLeft(tr.toLow) : tr.toNone > 0 ? ' · −110 in ' + LL.fmtLeft(tr.toNone) : ''}</small>` : `<small>normal ${LL.fmtDbm(d.sig)}${a.grid ? '' : ', −4 dB on backup'}</small>`);
    const tiles = [
      ['Power source', a.grid ? 'Grid' : p.source + (a.grid ? '' : ' (grid off)')],
      ['Time left on backup', a.grid ? '—' : p.down ? '<span class="down">0 min</span>' : `<span class="${p.left < 45 ? 'down' : ''}">${st === 'Unknown' ? '~' : ''}${LL.fmtLeft(p.left)}</span>`],
      ['Signal strength', sigTxt],
      ['Load (limit 90%)', st === 'Down' || st === 'Unknown' ? '—' : `<span class="${lp > R.congested ? 'deg' : ''}">${lp}%</span><small>${(d.subs + extra + crowd).toLocaleString('en-IN')} of ${d.maxUsers.toLocaleString('en-IN')} users</small>`],
      ['Subscribers served', d.subs.toLocaleString('en-IN') + (extra ? ` <small>+${extra.toLocaleString('en-IN')} re-routed in</small>` : '') + (crowd ? ` <small>+${crowd.toLocaleString('en-IN')} crowd</small>` : '')],
      ['Generator', a.gen ? Math.round(p.fuel) + ' L diesel' : 'None on site']
    ];
    $('tiles').innerHTML = tiles.map(([k, v]) => `<div class="tile"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');

    // History chart: battery % (estimated) over the last 120 simulated minutes
    const pts = [], spts = [], ys = v => 12 + (Math.min(-70, Math.max(-120, v)) + 70) / -50 * 98;
    for (let k = 0; k <= 24; k++) {
      const ti = Math.max(0, t - 120 + k * 5);
      const pp = LL.power(s, id, ti, true);
      pts.push([20 + k * 20, 110 - LL.battPct(id, pp.batt) / 100 * 90]);
      const sv = LL.signal(s, id, ti);
      if (sv != null && st !== 'Unknown') spts.push([20 + k * 20, ys(sv)]);
    }
    let h = '<line x1="20" y1="110" x2="500" y2="110" stroke="#ccc"/><text x="20" y="124" font-size="9" fill="#777">' + LL.fmtClock(Math.max(0, t - 120)) + '</text><text x="470" y="124" font-size="9" fill="#777">now</text>';
    if (!a.grid && a.t0 > t - 120) { const x = 20 + (a.t0 - (t - 120)) / 5 * 20; h += `<line x1="${x}" y1="12" x2="${x}" y2="110" stroke="#c62828" stroke-dasharray="4 3"/><text x="${x + 4}" y="20" font-size="9" fill="#c62828">grid off ${LL.fmtClock(a.t0)}</text>`; }
    h += `<polyline points="${pts.map(q => q.join(',')).join(' ')}" fill="none" stroke="#1b1b1f" stroke-width="2"${st === 'Unknown' ? ' stroke-dasharray="3 3"' : ''}/>`;
    [[R.lowSignal, '#cf5a00'], [R.noSignal, '#c62828']].forEach(([v, c]) => { h += `<line x1="20" y1="${ys(v)}" x2="500" y2="${ys(v)}" stroke="${c}" stroke-width="0.8" stroke-dasharray="2 3"/><text x="502" y="${ys(v) + 3}" font-size="8" fill="${c}">${v}</text>`; });
    if (spts.length > 1) h += `<polyline points="${spts.map(q => q.join(',')).join(' ')}" fill="none" stroke="#1a56db" stroke-width="1.8"/>`;
    h += '<text x="24" y="14" font-size="9" fill="#777">100%</text>';
    $('hist').innerHTML = h;

    // Why this priority
    $('whyTitle').textContent = st === 'Healthy' ? 'Priority score (not needed: tower healthy)' : `Why ${sc.prio} · priority score ${sc.total} / 100`;
    $('why').innerHTML = sc.parts.map(x => `<div class="kv"><span>${LL.esc(x[0])}</span><b>+${x[1]}</b></div>`).join('');

    // Estimate vs truth for a silent tower
    $('truthCard').hidden = st !== 'Unknown';
    if (st === 'Unknown') {
      const tr = LL.power(s, id, t, false);
      $('truth').innerHTML = `<div class="kv"><span>LifeLine estimate${a.manual ? ' (from the manual reading at ' + LL.fmtClock(a.manual.t) + ')' : ' (from the last reading at ' + LL.fmtClock(a.silentAt) + ')'}</span><b>${LL.fmtLeft(p.left)}</b></div><div class="kv"><span>Actual, inside the simulator</span><b>${LL.fmtLeft(tr.left)}</b></div><div class="small muted">The real load drifted 5% after the tower went silent. A field engineer's manual reading resets the estimate.</div>`;
    }

    // Coverage re-routing
    const box = $('reroute');
    const near = LL.TOWERS.filter(o => o.id !== id && LL.dist([o.x, o.y], [d.x, d.y]) <= o.r);
    const eligible = LL.rerouteOptions(s, id, t);
    const suggest = LL.needsReroute(s, id, t);
    box.className = 'card reroute' + (suggest ? ' suggest' : '');
    if (rr) {
      box.innerHTML = `<h3>Coverage re-routing <span class="pill">Active since ${LL.fmtClock(rr.at)}</span></h3>` +
        rr.to.map(o => `<div class="kv"><span><b>${o.id}</b> takes over</span><span>${o.users.toLocaleString('en-IN')} subscribers</span></div>`).join('') +
        `<div class="info" style="margin:8px 0">Estimated coverage restored: <b>${rr.pct}%</b> of ${d.subs.toLocaleString('en-IN')} subscribers</div><button class="btn" data-act="rollback">Roll back re-route</button>`;
    } else {
      eligible.forEach(o => { if (checked[o.id] === undefined) checked[o.id] = true; });
      const spare = eligible.filter(o => checked[o.id]).reduce((x, o) => x + o.spare, 0);
      const pct = Math.min(100, Math.round(spare / d.subs * 100));
      const r0 = row && row.kind === 'CANNOT_SAVE' ? row.reason.split('→')[0].split(';')[0].trim() : '';
      const why = suggest ? (r0 ? LL.esc(r0.charAt(0).toLowerCase() + r0.slice(1)) : `the tower is ${st.toLowerCase()}`) : null;
      box.innerHTML = `<h3>Coverage re-routing ${suggest ? '<span class="pill" style="background:var(--orange-bg);color:var(--orange)">Suggested</span>' : ''}</h3>` +
        `<div class="small muted" style="margin-bottom:8px">${why ? 'Suggested because ' + why + '. Shift this tower\'s traffic to healthy neighbours that cover the area.' : 'Not needed now: the tower can still be kept on air. Healthy neighbours that could take over:'}</div>` +
        (near.length ? near.map(o => {
          const ok = eligible.filter(e => e.id === o.id)[0], ost = LL.status(s, o.id, t);
          return ok ? `<label class="opt"><input type="checkbox" data-chk="${o.id}" ${checked[o.id] ? 'checked' : ''}><div><b>${o.id}</b> · ${ok.km.toFixed(1)} km · <span class="ok b">Healthy</span><div class="muted small">Spare capacity ${Math.round(ok.spareFrac * 100)}% (${ok.spare.toLocaleString('en-IN')} users)</div></div></label>`
            : `<div class="opt no"><input type="checkbox" disabled><div><b>${o.id}</b> · ${(LL.dist([o.x, o.y], [d.x, d.y]) * LL.KM_PER_UNIT).toFixed(1)} km · ${LL.stBadge(ost)}<div class="muted small">Not eligible: ${ost === 'Degraded' ? LL.esc(LL.reasons(s, o.id, t).join(', ').toLowerCase()) : ost === 'Healthy' ? 'no spare capacity (would go above 90% load)' : ost.toLowerCase()}</div></div></div>`;
        }).join('') : '<div class="empty">No neighbour tower reaches this area.</div>') +
        (eligible.length ? `<div class="info" style="margin:8px 0">Estimated coverage restored: <b>${pct}%</b> of ${d.subs.toLocaleString('en-IN')} subscribers</div><button class="btn dark" data-act="apply" ${spare ? '' : 'disabled'}>Re-route coverage</button>` : '');
    }

    // Dispatch
    const task = s.tasks.filter(k => k.site === id && (k.status === 'EN_ROUTE' || k.status === 'CONNECTED'))[0];
    $('dispatch').innerHTML = task ? `<div class="kv"><span>${task.res}</span><b>${task.status === 'EN_ROUTE' ? 'En route · ETA ' + LL.fmtLeft(task.eta - t) : 'Connected at ' + LL.fmtClock(task.arrivedAt)}</b></div><div class="small muted">${LL.esc(task.reason)}</div>`
      : row ? `<div class="kv"><span>${row.kind === 'PLAN' ? 'Planned: ' + row.res + ' · ETA ' + LL.fmtLeft(row.eta) : row.kind === 'QUEUED' ? 'Queued for the next free resource' : 'Cannot save'}</span><a href="disaster.html">Dispatch plan →</a></div><div class="small muted">${LL.esc(row.reason)}</div>`
      : `<div class="muted">${a.grid ? 'On grid power: no dispatch needed.' : 'Backup power is enough for now (over 6 hours).'}</div>`;

    // Linked tickets
    const tk = s.tickets.filter(k => k.asset === id).sort((x, y) => (x.status === 'CLOSED') - (y.status === 'CLOSED') || y.createdAt - x.createdAt);
    const reports = s.complaints.filter(c => c.tower === id && c.status !== 'Resolved').length;
    $('tickets').innerHTML = (tk.length ? tk.map(k => `<div class="kv"><span><a href="ticket-detail.html?id=${k.id}"><b>${k.id}</b></a> · ${LL.esc(LL.ticketTitle(s, k, t))}</span>${LL.tStatusBadge(k.status)}</div>`).join('') : '<div class="muted">No tickets for this tower.</div>') +
      (reports ? `<div class="small muted" style="margin-top:6px">+ ${reports} customer report(s) grouped under these tickets</div>` : '');
  }

  document.addEventListener('change', e => { const c = e.target.closest('input[data-chk]'); if (c) { checked[c.dataset.chk] = c.checked; LL.rerender(); } });
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    if (b.dataset.act === 'apply') { const to = Object.keys(checked).filter(k => checked[k]); A.applyReroute(id, to); LL.toast('Coverage re-routed to ' + to.join(', ')); }
    if (b.dataset.act === 'rollback') { A.rollbackReroute(id); LL.toast('Re-route rolled back'); }
    LL.rerender();
  });

  LL.boot({ roles: ['NOC'], shell: 'noc', active: 'towers', title: 'Tower detail and coverage re-routing', render });
})();
