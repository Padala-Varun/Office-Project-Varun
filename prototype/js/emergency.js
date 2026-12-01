/* Emergency organisation: live status of the sites serving the facility, one-click emergency, own reports */
(function () {
  const $ = id => document.getElementById(id);
  let fac = null, issue = 'No mobile signal';

  function render(s, t) {
    if (!fac) { const sess = LL.session(); fac = sess && LL.facility(sess.facility); }
    if (!fac) return;
    $('facName').textContent = fac.name;
    $('facType').textContent = { HOSPITAL: 'Hospital', POLICE: 'Police station', RELIEF_CAMP: 'Relief camp' }[fac.type];

    // Status of the tower and fiber node serving the facility
    const tw = fac.tower, nd = fac.node, tst = LL.status(s, tw, t), nst = LL.status(s, nd, t);
    const tp = LL.power(s, tw, t, true), task = s.tasks.filter(k => k.site === tw && (k.status === 'EN_ROUTE' || k.status === 'CONNECTED'))[0];
    const rr = s.reroutes[tw];
    const backups = LL.TOWERS.filter(o => o.id !== tw && LL.status(s, o.id, t) === 'Healthy' && LL.dist([o.x, o.y], [fac.x, fac.y]) <= o.r + 30);
    const upTicket = s.tickets.filter(k => k.asset === nd && k.fault === 'UPLINK' && k.status !== 'CLOSED')[0];
    const mobileLine = tst === 'Healthy' ? 'On grid power' : tst === 'Down' ? 'Down' + (rr ? '; coverage moved to ' + rr.to.map(o => o.id).join(', ') : '') : tst === 'Unknown' ? 'Not reporting; engineers checking' : !s.assets[tw].grid ? `On ${tp.source.toLowerCase()}, ${LL.fmtLeft(tp.left)} left` : LL.reasons(s, tw, t).join(', ');
    const sc = LL.scoreOf(s, tw, t);
    const rows = [
      [`Mobile · ${tw}`, mobileLine, task ? (task.status === 'EN_ROUTE' ? `${task.res} arriving in ${LL.fmtLeft(task.eta - t)}` : `${task.res} connected; site powered`) + ` · priority ${sc.prio}` : tst === 'Healthy' ? 'No action needed' : `Priority ${sc.prio} (${sc.total})`, tst === 'Healthy' ? ['Normal', 'ok'] : tst === 'Degraded' ? ['At risk', 'deg'] : ['Outage', 'down']],
      [`Mobile backup · ${backups.map(o => o.id).join(', ') || 'none'}`, backups.length ? 'Healthy neighbour(s) can take over your area if needed' : 'No healthy neighbour in range', '', backups.length ? ['Ready', 'ok'] : ['None', 'down']],
      [`Broadband · ${nd}`, nst === 'Down' ? 'Fiber node down' : nst === 'Degraded' ? (s.assets[nd].grid ? 'Slow (high latency)' : 'On backup power') : 'Normal', upTicket ? (upTicket.status === 'VERIFYING' ? 'Repaired; being verified' : 'Engineers working on it') : '', nst === 'Down' ? ['Outage', 'down'] : upTicket && upTicket.status === 'VERIFYING' ? ['Verifying', 'ver'] : nst === 'Degraded' ? ['At risk', 'deg'] : ['Normal', 'ok']]
    ];
    $('status').innerHTML = rows.map(r => `<div class="st-row"><div><div class="t">${r[0]}</div><div class="s">${LL.esc(r[1])}${r[2] ? ' · ' + LL.esc(r[2]) : ''}</div></div><span class="b small ${r[3][1]}">${r[3][0]}</span></div>`).join('');

    // Map around the facility
    const vx = Math.max(0, Math.min(280, fac.x - 160)), vy = Math.max(0, Math.min(90, fac.y - 85));
    $('map').setAttribute('viewBox', `${vx} ${vy} 320 170`);
    LL.drawMap($('map'), { complaints: false, public: true, extra: `<circle cx="${fac.x}" cy="${fac.y}" r="13" fill="none" stroke="#c62828" stroke-width="2"/>` });

    // Own reports
    const mine = s.tickets.filter(k => k.fault === 'EMERGENCY' && k.facility === fac.id).reverse();
    $('reports').innerHTML = '<tr><th>Report</th><th>Time</th><th>Issue</th><th>Site</th><th>Status</th></tr>' + (mine.length ? mine.map(k => {
      const p = k.parent ? LL.ticketById(s, k.parent) : null, live = p || k;
      const stt = live.status === 'CLOSED' || k.status === 'CLOSED' ? '<span class="muted b">Resolved</span>' : live.status === 'VERIFYING' ? '<span class="ver b">Verifying</span>' : live.assignee || live.status === 'IN_PROGRESS' ? '<span class="deg b">In progress</span>' : '<span class="b">Received</span>';
      return `<tr><td class="b">${k.emr}</td><td>${LL.fmtClock(k.createdAt)}</td><td>${LL.esc(k.note)}</td><td>${k.asset}</td><td>${stt}</td></tr>`;
    }).join('') : '<tr><td colspan="5" class="empty">No reports yet</td></tr>');
  }

  $('issue').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; issue = b.textContent; [...$('issue').children].forEach(x => x.classList.toggle('on', x === b)); });
  $('sos').onclick = () => {
    const sess = LL.session(); if (!fac) return;
    const out = LL.actions.emergency(fac.id, issue === 'No internet' ? 'No internet' : issue, sess.id);
    $('sosDone').innerHTML = `<div class="info"><b>${out.emr}</b> raised for ${out.asset}. The NOC has been alerted and the site serving you moved up the queue.</div>`;
    LL.toast('Emergency ' + out.emr + ' raised');
    LL.rerender();
  };

  LL.boot({ roles: ['EMERGENCY'], shell: 'simple', title: 'Emergency organisation', render });
})();
