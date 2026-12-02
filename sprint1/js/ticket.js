/* Ticket detail: status, assign engineer, verify and close, notes, customer reports */
const user = requireRole('NOC');
renderHeader('tickets.html');
const id = qs('id');
const STEPS = ['Open', 'Assigned', 'In progress', 'Resolved', 'Closed'];

function render() {
  const s = loadState(), k = findTicket(s, id);
  if (!k) { document.getElementById('title').innerHTML = '<h1>Ticket not found</h1>'; return; }
  const p = ticketPriority(k, s);
  document.getElementById('crumb').textContent = k.id;
  document.title = k.id + ' · LifeLine';
  document.getElementById('title').innerHTML = `<h1>${k.id} · ${esc(k.title)} ${badge(k.status)}</h1><div class="muted">${k.type} · ${k.asset} · ${prioBadge(p.p, p.score)}${k.escalated ? ' · escalated' : ''}</div>`;

  // Buttons depend on the status
  const a = [];
  if (isOpen(k)) a.push('<button class="btn" data-act="escalate">Escalate</button>');
  if (k.status === 'Resolved') a.push('<button class="btn primary" data-act="verify">Verify &amp; close</button>', '<button class="btn" data-act="reopen">Reopen</button>');
  else if (isOpen(k) && !SKILL[k.fault]) a.push('<button class="btn primary" data-act="verify">Close ticket</button>');
  if (k.status === 'Closed') a.push('<button class="btn" data-act="reopen">Reopen</button>');
  document.getElementById('actions').innerHTML = a.join('');

  // Progress steps
  const now = STEPS.indexOf(k.status === 'Reopened' ? 'Open' : k.status);
  document.getElementById('steps').innerHTML = STEPS.map((x, i) => `<div class="${i < now ? 'done' : i === now ? 'now' : ''}">${x}${k.status === 'Reopened' && i === 0 ? ' (reopened)' : ''}</div>`).join('');
  document.getElementById('blocked').innerHTML = k.blocked && isOpen(k)
    ? `<div class="note red"><b>The engineer could not reach the site:</b> ${esc(k.blocked)}. Assign someone with an open road, or clear the road on the <a href="disaster.html">Disaster Mode</a> page first. ${getSite(k.asset, s) && k.asset.startsWith('TWR') ? `Meanwhile you can <a href="tower.html?id=${k.asset}">re-route its users</a>.` : ''}</div>` : '';

  // Details
  const parent = k.parent ? findTicket(s, k.parent) : null, children = s.tickets.filter(c => c.parent === k.id);
  const assetLink = k.asset.startsWith('TWR') ? `<a href="tower.html?id=${k.asset}">${k.asset}</a>` : k.asset.startsWith('AGG') ? `<a href="wifi.html?node=${k.asset}">${k.asset}</a>` : k.asset;
  document.getElementById('details').innerHTML = [
    ['Asset', assetLink], ['Source', k.source], ['Created', fmtTime(k.createdAt)], ['Assigned to', k.assignee ? engineerName(k.assignee) : 'Nobody yet'],
    ['Skill needed', SKILL[k.fault] || 'None (handled by the NOC)'], ['SLA left', slaText(k, s)],
    ['Linked to', parent ? `<a href="ticket.html?id=${parent.id}">${parent.id}</a>` : '—'], ['Linked tickets', children.map(c => `<a href="ticket.html?id=${c.id}">${c.id}</a>`).join(', ') || '—'],
    ['Customers notified', k.notified ? 'Yes' : 'No']
  ].map(([x, y]) => `<div class="kv"><span>${x}</span><b>${y}</b></div>`).join('');

  document.getElementById('activity').innerHTML = k.activity.slice().reverse().map(x => `<div class="act">${esc(x.text)}<div class="who">${fmtTime(x.at)} · ${esc(x.who)}</div></div>`).join('');

  // Assign: only engineers with the needed skill
  const skill = SKILL[k.fault];
  document.getElementById('assign').innerHTML = !skill ? '<div class="muted">No field skill needed. The NOC checks it and closes the ticket.</div>'
    : DATA.engineers.filter(e => e.skills.includes(skill)).map(e => {
      const job = engineerJob(s, e.id), mine = k.assignee === e.id;
      return `<div class="eng"><span><b>${e.name}</b> · ${e.skills.join(', ')}<div class="small muted">${job ? 'Busy with ' + job.id : 'Available'}</div></span>
        ${mine ? badge('Assigned') : `<button class="btn small" data-assign="${e.id}" ${job || !isOpen(k) || k.status === 'Resolved' ? 'disabled' : ''}>Assign</button>`}</div>`;
    }).join('');

  // Priority breakdown
  const site = getSite(k.asset, s);
  document.getElementById('whyTitle').textContent = `Why ${p.p} · score ${p.score}`;
  document.getElementById('why').innerHTML = site ? siteScore(k.asset, s).parts.map(x => `<div class="kv"><span>${x[0]}</span><b>+${x[1]}</b></div>`).join('')
    : `<div class="muted">${k.type === 'Emergency' ? 'Emergency reports are always P1 (100).' : k.type === 'Complaint' ? 'Customer reports with no known fault start at P3 (20).' : 'Single-customer router fault: 15 (+25 if it serves a hospital).'}</div>`;

  // Customer reports grouped here
  const reps = complaintsOf(s, k.id);
  document.getElementById('reports').innerHTML = reps.length
    ? reps.map(c => `<div class="list-item"><span><b>${c.ref}</b> · ${esc(c.issue)} · ${esc(c.where)}${c.note ? '<div class="small muted">"' + esc(c.note) + '"</div>' : ''}</span><span class="small muted">${fmtTime(c.at)}</span></div>`).join('')
    : '<div class="muted">No customer reports linked.</div>';
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.assign) toast(assignTicket(id, b.dataset.assign, user.name));
  else if (b.dataset.act === 'escalate') { escalateTicket(id, user.name); toast('Escalated'); }
  else if (b.dataset.act === 'verify') { verifyAndClose(id, user.name); toast('Ticket closed'); }
  else if (b.dataset.act === 'reopen') { reopenTicket(id, user.name); toast('Ticket reopened'); }
  else if (b.id === 'post') {
    const text = document.getElementById('note').value.trim(), notify = document.getElementById('notify').checked;
    if (!text && !notify) return;
    addNote(id, user.name, text, notify);
    document.getElementById('note').value = ''; document.getElementById('notify').checked = false; toast('Update posted');
  }
  render();
});
render();
onStateChange(render);
