/* Login: ID only. The ID maps to the account's role and home screen. */
(function () {
  const roleName = { NOC: 'NOC Operator', FE: 'Field Engineer', EMERGENCY: 'Emergency Organisation' };
  const opens = { NOC: 'Command Centre', FE: 'My jobs', EMERGENCY: 'Facility page' };
  const examples = ['NOC-1024', 'FE-2031', 'FE-2035', 'HOSP-ADY-01', 'POL-BSN-01'];
  document.getElementById('mapping').innerHTML = '<tr><th>Example ID</th><th>Role</th><th>Opens</th></tr>' +
    examples.map(id => { const a = LL.ACCOUNTS[id]; return `<tr data-id="${id}"><td title="Click to use this ID">${id}</td><td>${roleName[a.role]}</td><td>${opens[a.role]}</td></tr>`; }).join('');

  const input = document.getElementById('uid');
  const pre = LL.qs('id');
  if (pre) input.value = pre;

  document.getElementById('mapping').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-id]');
    if (tr) { input.value = tr.dataset.id; input.focus(); }
  });

  document.getElementById('loginForm').addEventListener('submit', e => {
    e.preventDefault();
    const sess = LL.login(input.value);
    if (!sess) { document.getElementById('err').textContent = 'Unknown ID. Try NOC-1024, FE-2031 or HOSP-ADY-01.'; return; }
    const next = LL.qs('next');
    const allowed = { NOC: ['dashboard', 'disaster', 'towers', 'tower-detail', 'wifi', 'tickets', 'ticket-detail', 'reports'], FE: ['engineer'], EMERGENCY: ['emergency'] };
    const nextOk = next && allowed[sess.role].some(p => next.indexOf(p + '.html') === 0);
    location.href = nextOk ? next : sess.home;
  });

  LL.boot({ demo: false });
})();
