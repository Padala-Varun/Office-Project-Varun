/* Ticket detail: status flow, verification, activity, notes, engineer assignment, impact */
(function () {
  const $ = id => document.getElementById(id);
  const A = LL.actions;
  const id = LL.qs('id');
  const STEPS = [['OPEN', 'Open'], ['ASSIGNED', 'Assigned'], ['IN_PROGRESS', 'In progress'], ['RESOLVED', 'Resolved'], ['VERIFYING', 'Verifying'], ['CLOSED', 'Closed']];

  const pick = s => LL.ticketById(s, id) || s.tickets[s.tickets.length - 1];

  function render(s, t) {
    const k = pick(s);
    if (!k) { $('head').innerHTML = '<h2>No tickets yet</h2>'; return; }
    document.title = k.id + ' · LifeLine';
    $('crumb').textContent = k.id;
    const sc = LL.ticketScore(s, k, t);
    const canResolve = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'].includes(k.status);
    $('head').innerHTML = `<h2>${k.id} · ${LL.esc(LL.ticketTitle(s, k, t))}</h2><span class="chip">${sc.prio} · ${sc.total}</span>${LL.tStatusBadge(k.status)}` +
      (k.status !== 'CLOSED' ? '<button class="btn" data-act="escalate">Escalate</button>' : '') +
      (['VERIFYING', 'CLOSED'].includes(k.status) ? '<button class="btn ghost-red" data-act="reopen">Reopen</button>' : '') +
      (canResolve ? '<button class="btn dark" data-act="resolve">Mark resolved</button>' : '');

    const cur = k.status === 'REOPENED' ? 'OPEN' : k.status;
    const idx = STEPS.findIndex(x => x[0] === cur);
    $('stepper').innerHTML = STEPS.map((x, i) => `<div class="${i < idx ? 'done' : i === idx ? (x[0] === 'VERIFYING' ? 'cur' : 'done') : ''}">${x[1]}${k.status === 'REOPENED' && i === 0 ? ' (reopened)' : ''}</div>`).join('');

    const sla = k.status === 'CLOSED' ? 'Closed ' + LL.fmtClock(k.closedAt) : (() => { const l = LL.slaLeft(s, k, t); return l < 0 ? '<span class="down">Breached ' + LL.fmtDur(-l) + '</span>' : LL.fmtDur(l); })();
    const kids = s.tickets.filter(c => c.parent === k.id);
    $('info').innerHTML = [
      ['Type', k.type], ['Asset', LL.assetLink(k.asset)], ['Source', k.source],
      ['Created', LL.fmtClock(k.createdAt)], ['Assignee', k.assignee ? LL.engName(k.assignee) : 'Unassigned'], ['SLA remaining', sla],
      ['Parent ticket', k.parent ? `<a href="ticket-detail.html?id=${k.parent}">${k.parent}</a>` : '—'], ['Child tickets', kids.length ? kids.map(c => `<a href="ticket-detail.html?id=${c.id}">${c.id}</a>`).join(', ') : '—'], ['Customers notified', k.notified ? 'Yes' : 'No']
    ].map(([a, b]) => `<div><div class="k">${a}</div><b>${b}</b></div>`).join('');

    // Verification progress
    $('verify').hidden = k.status !== 'VERIFYING';
    if (k.status === 'VERIFYING') {
      const done = Math.min(10, t - k.verifyStart);
      $('verify').innerHTML = `<h3>Verifying repair: ${done.toFixed(0)} of 10 simulated minutes healthy</h3><div class="bar"><i style="width:${done * 10}%"></i></div><div class="small" style="margin-top:6px">Closes automatically after 10 healthy minutes; reopens and alerts the engineer if the asset fails again.</div>`;
    }

    $('activity').innerHTML = k.activity.slice().reverse().map(x => `<div class="act"><span class="d"></span><div>${LL.esc(x.text)}<div class="w">${LL.fmtClock(x.t)} · ${LL.esc(x.who)}</div></div></div>`).join('');

    // Assignment
    const need = LL.requiredSkill(k);
    if (!need) {
      $('assign').innerHTML = `<h3>Assignment</h3><div class="muted">${k.fault === 'CUSTOMER' ? 'Customer reports are checked by the NOC: look at the tower or router, watch for more reports (5 in 15 minutes raises an alert), post an update, then use Mark resolved once it is checked.' : k.fault === 'EMERGENCY' ? 'Emergency reports raise the score of the sites serving the facility. Work happens on the linked parent ticket.' : 'Handled by the NOC: clear the blocked road on the Disaster Mode page, then re-assign the parent ticket. This ticket closes with its parent, or use Mark resolved.'}</div>`;
    } else {
      const ranked = LL.rankEngineers(s, k, t);
      $('assign').innerHTML = `<h3>Assign field engineer</h3><div class="small muted" style="margin:-4px 0 8px">Skill needed: ${need.map(x => LL.SKILL_NAME[x]).join(' or ')} · ranked by current job, then road distance</div>` +
        ranked.map(x => {
          const current = k.assignee === x.e.id && ['ASSIGNED', 'IN_PROGRESS'].includes(k.status);
          return `<div class="qi"><div><div class="t">${x.e.name}</div><div class="s">${x.km != null ? x.km.toFixed(1) + ' km by road' : 'no open road'} · ${LL.skills(x.e)} · ${x.busy ? 'busy (' + x.busy + ')' : 'available'}</div></div>${current ? '<span class="ok b small">Current</span>' : `<button class="btn sm" data-assign="${x.e.id}" ${x.busy || x.km == null || k.status === 'CLOSED' || k.status === 'VERIFYING' ? 'disabled' : ''} title="${x.km == null ? 'No open road to the site: clear the flooded road first' : ''}">Assign</button>`}</div>`;
        }).join('') + '<div class="small muted">One active job per engineer; a second claim on the same ticket is refused. Engineers with no open road cannot be assigned until the road is cleared.</div>';
    }

    $('whyTitle').textContent = `Impact · why ${sc.prio}`;
    $('why').innerHTML = sc.parts.map(x => `<div class="kv"><span>${LL.esc(x[0])}</span><b>+${x[1]}</b></div>`).join('') + `<div class="kv"><span><b>Score</b></span><b>${sc.total} · ${sc.prio}</b></div>`;

    const reps = s.complaints.filter(c => c.ticket === k.id);
    const emr = s.tickets.filter(c => c.fault === 'EMERGENCY' && c.parent === k.id);
    $('reports').innerHTML = (reps.length ? `<div class="kv"><span>Customer reports grouped here</span><b>${reps.length}</b></div>` + reps.slice(-5).reverse().map(c => `<div class="kv small"><span>${c.ref} · "${LL.esc(c.issue)}" · ${c.service === 'WIFI' ? 'Wifi' : 'Mobile'}${c.note ? ' · ' + LL.esc(c.note) : ''}</span><span class="muted">${LL.fmtClock(c.at)}</span></div>`).join('') : '<div class="muted">No customer reports linked.</div>') +
      (emr.length ? emr.map(c => `<div class="kv"><span class="down b">${c.emr} · ${LL.esc(LL.facility(c.facility).name)}</span><a href="ticket-detail.html?id=${c.id}">${c.id}</a></div>`).join('') : '');
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = pick(LL.state); if (!k) return;
    if (b.dataset.assign) A.assign(k.id, b.dataset.assign);
    else if (b.dataset.act === 'escalate') A.escalate(k.id);
    else if (b.dataset.act === 'reopen') { A.reopen(k.id); LL.toast('Reopened'); }
    else if (b.dataset.act === 'resolve') A.resolve(k.id, 'NOC operator');
    else if (b.id === 'post') {
      const txt = $('note').value.trim();
      if (!txt && !$('notify').checked) return;
      A.note(k.id, txt || 'Update', 'NOC operator', $('notify').checked);
      $('note').value = ''; $('notify').checked = false; LL.toast('Update posted');
    }
    LL.rerender();
  });

  LL.boot({ roles: ['NOC'], shell: 'noc', active: 'tickets', title: 'Ticket detail', render });
})();
