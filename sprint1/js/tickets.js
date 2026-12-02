/* Ticket list with filters */
requireRole('NOC');
renderHeader('tickets.html');

function render() {
  const s = loadState();
  const fStatus = document.getElementById('fStatus').value, fType = document.getElementById('fType').value, q = document.getElementById('q').value.trim().toLowerCase();
  const list = s.tickets
    .filter(k => fStatus === 'active' ? isOpen(k) : !fStatus || k.status === fStatus)
    .filter(k => !fType || k.type === fType)
    .filter(k => !q || (k.id + ' ' + k.asset + ' ' + k.title).toLowerCase().includes(q))
    .map(k => ({ k, p: ticketPriority(k, s) }))
    .sort((a, b) => (a.k.status === 'Closed') - (b.k.status === 'Closed') || b.p.score - a.p.score);

  document.getElementById('table').innerHTML =
    '<tr><th>Ticket</th><th>Type</th><th>Asset</th><th>Issue</th><th>Priority</th><th>Status</th><th>Assigned to</th><th>Source</th><th>SLA left</th></tr>' +
    (list.map(({ k, p }) => {
      const n = complaintsOf(s, k.id).length;
      return `<tr class="link" data-id="${k.id}"><td><b>${k.id}</b></td><td>${k.type}</td><td>${k.asset}</td>
        <td>${esc(k.title)}${n ? `<span class="reports">${n} customer report${n > 1 ? 's' : ''}</span>` : ''}${k.blocked ? '<div class="small t-red">Engineer could not reach the site</div>' : ''}</td>
        <td>${prioBadge(p.p, p.score)}</td><td>${badge(k.status)}</td><td>${k.assignee ? engineerName(k.assignee) : '<span class="muted">—</span>'}</td><td>${k.source}</td><td>${slaText(k, s)}</td></tr>`;
    }).join('') || '<tr><td colspan="9" class="empty">No tickets match these filters</td></tr>');
}

['fStatus', 'fType', 'q'].forEach(id => document.getElementById(id).addEventListener('input', render));
document.getElementById('table').onclick = e => { const tr = e.target.closest('tr[data-id]'); if (tr) location.href = 'ticket.html?id=' + tr.dataset.id; };
render();
onStateChange(render);
