/* Start page: lists demo IDs and lets the presenter reset the simulation */
(function () {
  const roleName = { NOC: 'NOC Operator', FE: 'Field Engineer', EMERGENCY: 'Emergency Organisation' };
  const rows = Object.keys(LL.ACCOUNTS).map(id => {
    const a = LL.ACCOUNTS[id];
    return `<tr><td>${id}</td><td>${roleName[a.role]}</td><td class="muted">${LL.esc(a.name)}</td></tr>`;
  }).join('');
  document.getElementById('ids').innerHTML = '<tr><th>ID</th><th>Role</th><th>Account</th></tr>' + rows;

  LL.boot({ demo: false, render: (s, t) => {
    document.getElementById('state').textContent = `sim ${LL.fmtClock(t)} · Disaster Mode ${s.disaster.on ? 'ON' : 'off'} · ${s.tickets.filter(k => k.status !== 'CLOSED').length} open tickets`;
  } });

  document.getElementById('reset').onclick = () => { if (confirm('Reset the whole demo to a calm city?')) { LL.actions.reset(); LL.rerender(); } };
})();
