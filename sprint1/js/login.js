/* Sign in with an ID only; the ID decides the role and the first screen */
renderHeader('login.html', true);

const examples = [['NOC-1024', 'NOC Operator', 'Dashboard'], ['FE-2031', 'Field Engineer (Fiber)', 'My jobs'], ['FE-2033', 'Field Engineer (Power, RF)', 'My jobs'], ['HOSP-ADY-01', 'Emergency Organisation', 'My facility']];
document.getElementById('mapping').innerHTML = '<tr><th>ID</th><th>Role</th><th>Opens</th></tr>' +
  examples.map(e => `<tr data-id="${e[0]}"><td><b>${e[0]}</b></td><td>${e[1]}</td><td>${e[2]}</td></tr>`).join('');

document.getElementById('mapping').onclick = e => {
  const tr = e.target.closest('tr[data-id]');
  if (tr) document.getElementById('uid').value = tr.dataset.id;
};

document.getElementById('form').onsubmit = e => {
  e.preventDefault();
  const user = signIn(document.getElementById('uid').value);
  if (!user) { document.getElementById('error').textContent = 'Unknown ID. Try NOC-1024, FE-2031 or HOSP-ADY-01.'; return; }
  location.href = HOME[user.role];
};
