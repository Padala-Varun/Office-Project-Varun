/* Field engineer: current job, claim jobs, update status, can't reach site, manual reading */
const user = requireRole('ENGINEER');
renderHeader('engineer.html');
const me = user ? findEngineer(user.id) : null;

const TASK = { POWER: 'Restore power on site (connect a portable generator)', HEARTBEAT: 'Check the monitoring unit and backhaul link', SIGNAL: 'Realign or repair the antenna',
  UPLINK: 'Find and splice the fiber cut', LATENCY: 'Check the fiber link and node equipment', ROUTER: 'Fix the customer router', WEAK: 'Clean or replace the fiber connector' };

function render() {
  if (!me) return;
  const s = loadState(), job = engineerJob(s, me.id);
  document.getElementById('who').textContent = me.name + ' · skills: ' + me.skills.join(', ');

  // Current job
  const card = document.getElementById('jobCard');
  if (job) {
    const p = ticketPriority(job, s);
    card.innerHTML = `<div class="row"><span class="small muted">CURRENT JOB · ${job.id}</span>${badge(job.status)}${prioBadge(p.p, p.score)}</div>
      <div class="title">${job.asset} · ${esc(job.title)}</div>
      <div class="muted">Task: ${TASK[job.fault] || 'Inspect the site'}</div>
      <input id="fixNote" placeholder="What did you fix? (optional)">
      <div class="buttons">
        <button class="btn primary" id="start" ${job.status === 'In progress' ? 'disabled' : ''}>Reached site, start work</button>
        <button class="btn primary" id="resolve" ${job.status !== 'In progress' ? 'disabled' : ''}>Mark repair resolved</button>
      </div>`;
  } else {
    card.innerHTML = '<h2>No current job</h2><div class="muted">Claim a job from the list, or wait for the NOC to assign one.</div>';
  }
  document.getElementById('cantCard').classList.toggle('off', !job);

  // Available jobs: open, unassigned, matching my skills
  const avail = s.tickets.filter(k => (k.status === 'Open' || k.status === 'Reopened') && !k.assignee && me.skills.includes(SKILL[k.fault]))
    .map(k => ({ k, p: ticketPriority(k, s) })).sort((a, b) => b.p.score - a.p.score);
  document.getElementById('jobs').innerHTML = '<tr><th>Ticket</th><th>Job</th><th>Priority</th><th></th></tr>' +
    (avail.map(({ k, p }) => `<tr><td><b>${k.id}</b></td><td>${k.asset} · ${esc(k.title)}${k.blocked ? '<div class="small t-red">Last engineer could not reach it</div>' : ''}</td><td>${prioBadge(p.p, p.score)}</td>
      <td><button class="btn small" data-claim="${k.id}" ${job ? 'disabled title="Finish your current job first"' : ''}>Claim</button></td></tr>`).join('')
      || '<tr><td colspan="4" class="empty">No open jobs for your skills.</td></tr>');

  // Manual reading: towers that stopped reporting first
  const sel = document.getElementById('rdTower');
  if (!sel.options.length) {
    const silent = DATA.towers.filter(t => getTower(t.id, s).heartbeat === 'Lost');
    sel.innerHTML = silent.map(t => `<option value="${t.id}">${t.id} · stopped reporting</option>`).join('') +
      DATA.towers.filter(t => !silent.includes(t)).map(t => `<option value="${t.id}">${t.id}</option>`).join('');
  }

  // Finished jobs
  const done = s.tickets.filter(k => k.assignee === me.id && (k.status === 'Resolved' || k.status === 'Closed'));
  document.getElementById('done').innerHTML = done.map(k => `<div class="list-item"><span><b>${k.id}</b> · ${k.asset}</span>${badge(k.status === 'Resolved' ? 'Resolved' : 'Closed')}</div>`).join('') || '<div class="muted">None yet.</div>';
}

document.addEventListener('click', e => {
  const s = loadState(), job = me && engineerJob(s, me.id);
  const claim = e.target.closest('[data-claim]');
  if (claim) toast(assignTicket(claim.dataset.claim, me.id, me.name));
  else if (e.target.id === 'start') { startWork(job.id, me.name); toast('Status: In progress'); }
  else if (e.target.id === 'resolve') { markResolved(job.id, me.name, document.getElementById('fixNote').value); toast('Sent to the NOC for verification'); }
  else if (e.target.id === 'sendCant' && job) {
    cantReach(job.id, me.id, document.getElementById('reason').value, document.getElementById('cantNote').value);
    document.getElementById('cantNote').value = ''; toast('Sent to the NOC');
  }
  else if (e.target.id === 'saveRd') {
    const tid = document.getElementById('rdTower').value, batt = Number(document.getElementById('rdBatt').value), fuel = Number(document.getElementById('rdFuel').value);
    changeState(st => {
      st.readings[tid] = { battery: batt, fuel, at: Date.now(), by: me.name };
      const k = openFaultTicket(st, tid); if (k) log(k, me.name, `Manual reading: battery ${batt}%, fuel ${fuel} L`);
      addAlert(st, 'Info', `${me.name} sent a manual reading for ${tid}: battery ${batt}%, fuel ${fuel} L`, 'tower.html?id=' + tid);
    });
    toast('Reading saved');
  }
  else return;
  render();
});
render();
onStateChange(render);
