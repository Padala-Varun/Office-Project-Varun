/* Field engineer workspace: current job, route, status updates, claim, can't-reach, manual reading */
(function () {
  const $ = id => document.getElementById(id);
  const A = LL.actions;
  let me = null, showRoute = true, photo = false, reason = 'Road flooded';

  function siteOf(k) { return LL.SITES[k.asset] || (LL.routerById(k.asset) ? LL.SITES[LL.routerById(k.asset).node] : null); }

  function render(s, t) {
    if (!me) me = (LL.session() || {}).engineer;
    const eng = LL.ENGINEERS.filter(e => e.id === me)[0];
    if (!eng) return;
    $('skills').textContent = eng.name + ' · ' + LL.skills(eng);
    const job = LL.engineerJob(s, me);

    // Current job
    if (job) {
      const site = siteOf(job), sc = LL.ticketScore(s, job, t);
      const path = site ? LL.dijkstra(s, s.engNode[me], site.node) : null;
      const km = path ? (path.len * LL.KM_PER_UNIT).toFixed(1) + ' km' : 'no open road';
      const eta = path ? ' · ETA ' + LL.fmtLeft(LL.travelMin(path, 30)) : '';
      $('jobHead').innerHTML = `<div class="jh"><span>CURRENT JOB · <a href="#" onclick="return false">${job.id}</a> · ${job.status === 'IN_PROGRESS' ? 'ON SITE' : 'ASSIGNED'}</span><span class="${sc.prio.toLowerCase()}">${sc.prio} · ${sc.total}</span></div>` +
        `<div class="jt">${job.asset} · ${LL.esc(LL.ticketTitle(s, job, t))}</div><div class="small muted">${site ? site.area : ''} · ${job.status === 'IN_PROGRESS' ? 'you are on site' : km + eta} · task: ${job.fault === 'UPLINK' ? 'find and splice the fiber cut' : job.fault === 'POWER' ? 'restore power on site (portable generator)' : job.fault === 'HEARTBEAT' ? 'check the monitoring box and backhaul' : job.fault === 'ROUTER' ? 'fix the customer router' : job.fault === 'SIGNAL' ? 'realign or repair the antenna' : job.fault === 'LATENCY' ? 'check the fiber link and node equipment' : job.fault === 'WEAK' ? 'clean or replace the fiber connector' : 'inspect the site'}</div>`;
      LL.drawMap($('map'), { route: showRoute && path ? path.nodes : null, highlight: job.asset, complaints: false });
      $('cantFor').textContent = '· ' + job.id + ' · ' + job.asset;
      if (!$('where').value && path && path.segs.length) $('where').placeholder = LL.roadName(path.segs[path.segs.length - 1]);
    } else {
      $('jobHead').innerHTML = '<div class="jt">No active job</div><div class="small muted">Claim a job from the list below, or wait for the NOC to assign one.</div>';
      LL.drawMap($('map'), { complaints: false });
      $('cantFor').textContent = '· needs an active job';
    }
    ['navigate', 'reached', 'cant', 'resolve', 'resolveNote'].forEach(x => { $(x).disabled = !job; });
    if (job && job.status === 'IN_PROGRESS') $('reached').disabled = true;
    $('cantPanel').classList.toggle('off', !job);

    // Available jobs
    const avail = s.tickets.filter(k => ['OPEN', 'REOPENED'].includes(k.status) && !k.assignee && LL.requiredSkill(k) && LL.requiredSkill(k).some(x => eng.skills.includes(x)))
      .map(k => ({ k, sc: LL.ticketScore(s, k, t), site: siteOf(k) })).sort((a, b) => b.sc.total - a.sc.total);
    $('jobs').innerHTML = '<tr><th>Ticket</th><th>Site</th><th>Job</th><th>Priority</th><th>Distance</th><th></th></tr>' + (avail.length ? avail.map(({ k, sc, site }) => {
      const p = site ? LL.dijkstra(s, s.engNode[me], site.node) : null;
      return `<tr><td>${k.id}</td><td class="b">${k.asset}</td><td>${LL.esc(LL.ticketTitle(s, k, t))}</td><td class="b ${sc.prio.toLowerCase()}">${sc.prio} · ${sc.total}</td><td>${p ? (p.len * LL.KM_PER_UNIT).toFixed(1) + ' km' : '<span class="down">no road</span>'}</td><td><button class="btn sm" data-claim="${k.id}" ${job ? 'disabled title="Finish your current job first"' : ''}>Claim</button></td></tr>`;
    }).join('') : '<tr><td colspan="6" class="empty">No open jobs for your skills right now.</td></tr>');

    // Manual reading: towers that stopped reporting first
    const sel = $('rdTower');
    if (!sel.options.length || sel.dataset.sig !== s.tickets.length + '') {
      const cur = sel.value;
      const silent = LL.TOWERS.filter(d => s.assets[d.id].silent).map(d => d.id);
      let others = LL.TOWERS.filter(d => !s.assets[d.id].silent && !s.assets[d.id].grid).map(d => d.id);
      if (!silent.length && !others.length) others = LL.TOWERS.map(d => d.id);
      sel.innerHTML = silent.map(x => `<option value="${x}">${x} · stopped reporting</option>`).join('') + others.map(x => `<option value="${x}">${x}</option>`).join('');
      if (cur && [...sel.options].some(o => o.value === cur)) sel.value = cur;
      sel.dataset.sig = s.tickets.length + '';
    }
    const tid = sel.value, a = s.assets[tid];
    if (tid) {
      const p = LL.power(s, tid, t, true), d = LL.SITES[tid];
      $('rdEst').innerHTML = a.silent ? `Silent for ${LL.fmtDur(t - a.silentAt)}. Estimated now: battery ~${LL.battPct(tid, p.batt)}%, fuel ~${Math.round(p.fuel)} L, ~${LL.fmtLeft(p.left)} left.` : a.grid ? 'This tower is on grid power and reporting normally.' : `Reporting normally: battery ${LL.battPct(tid, p.batt)}%, fuel ${Math.round(p.fuel)} L, ${LL.fmtLeft(p.left)} left.`;
    }
  }

  // Buttons
  $('navigate').onclick = () => { showRoute = true; LL.toast('Route shown on the map'); LL.rerender(); };
  $('reached').onclick = () => { const j = LL.engineerJob(LL.state, me); if (j) A.reached(j.id); LL.rerender(); };
  $('cant').onclick = () => { $('cantPanel').scrollIntoView({ behavior: 'smooth' }); $('where').focus(); };
  $('resolve').onclick = () => { const j = LL.engineerJob(LL.state, me); if (j) { A.resolve(j.id, LL.engName(me), $('resolveNote').value.trim()); $('resolveNote').value = ''; } LL.rerender(); };
  $('reason').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; reason = b.textContent; [...$('reason').children].forEach(x => x.classList.toggle('on', x === b)); });
  $('photo').onclick = () => { photo = !photo; $('photo').textContent = photo ? 'Photo attached ✓' : '+ Add photo'; };
  $('sendCant').onclick = () => {
    const j = LL.engineerJob(LL.state, me); if (!j) return;
    A.cantReach(j.id, reason, $('where').value.trim() || $('where').placeholder, $('cantNote').value.trim() + (photo ? ' (photo attached)' : ''));
    $('where').value = ''; $('cantNote').value = ''; photo = false; $('photo').textContent = '+ Add photo';
    LL.rerender();
  };
  $('rdTower').onchange = () => LL.rerender();
  $('saveRd').onclick = () => { A.manualReading($('rdTower').value, Number($('rdBatt').value), Number($('rdFuel').value), LL.engName(me)); LL.rerender(); };
  $('jobs').addEventListener('click', e => { const b = e.target.closest('button[data-claim]'); if (b) { A.assign(b.dataset.claim, me, LL.engName(me)); LL.rerender(); } });

  LL.boot({ roles: ['FE'], shell: 'simple', title: 'Field engineer workspace', render });
})();
