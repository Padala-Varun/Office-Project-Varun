/* Start page: demo IDs and reset */
renderHeader('', true);

const ROLE_NAME = { NOC: 'NOC Operator', ENGINEER: 'Field Engineer', EMERGENCY: 'Emergency Organisation' };
document.getElementById('ids').innerHTML = '<tr><th>ID</th><th>Role</th><th>Name</th></tr>' +
  Object.keys(DATA.accounts).map(id => {
    const a = DATA.accounts[id], eng = findEngineer(id);
    return `<tr><td><b>${id}</b></td><td>${ROLE_NAME[a.role]}</td><td>${a.name}${eng ? ' · ' + eng.skills.join(', ') : ''}</td></tr>`;
  }).join('');

document.getElementById('reset').onclick = e => confirmClick(e.target, () => { resetDemo(); loadState(); toast('Demo data reset'); });
