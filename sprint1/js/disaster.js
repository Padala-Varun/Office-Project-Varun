/* Disaster Mode: region on/off, flooded roads, dispatch plan, trucks */
const user = requireRole('NOC');
renderHeader('disaster.html');

const regionSelect = document.getElementById('region');
regionSelect.innerHTML = DATA.regions.map(r => `<option value="${r.id}">${r.name}</option>`).join('');

function render() {
  const s = loadState(), sug = suggestedRegion(s);

  // Status and region choice
  document.getElementById('statusCard').classList.toggle('on', s.disaster.on);
  if (s.disaster.on) {
    const r = findRegion(s.disaster.region);
    document.getElementById('statusText').innerHTML = `<b class="t-red">Disaster Mode ON</b> · ${r.name} · since ${fmtTime(s.disaster.since)} · ${regionSites(r.id).length} sites inside`;
    if (document.activeElement !== regionSelect) regionSelect.value = r.id;
  } else {
    document.getElementById('statusText').innerHTML = `<b>Disaster Mode is off.</b> <span class="muted">${sitesOffGrid(s).length} sites are on backup power. Pick a region and turn it on.</span>`;
    if (sug && document.activeElement !== regionSelect && !regionSelect.dataset.touched) regionSelect.value = sug.region.id;
  }
  document.getElementById('turnOn').textContent = s.disaster.on ? 'Change region' : 'Turn on Disaster Mode';
  document.getElementById('turnOff').hidden = !s.disaster.on;
  document.getElementById('suggestion').innerHTML = sug
    ? `<div class="note warn"><b>LifeLine suggestion:</b> ${sug.count} sites lost grid power. The region with most of them is <b>${sug.region.name}</b> (orange on the map).</div>` : '';

  drawMap(document.getElementById('map'), s, { clickable: true, suggest: sug ? sug.region : null });

  // Roads
  document.getElementById('roads').innerHTML = DATA.roads.map(r => {
    const f = s.flooded.includes(r.name);
    return `<label class="road ${f ? 'flooded' : ''}"><input type="checkbox" data-road="${r.name}" ${f ? 'checked' : ''}> ${r.name}${f ? ' · flooded' : ''}</label>`;
  }).join('');

  // Dispatch plan
  const plan = buildPlan(s);
  let rows = plan.map(r => {
    const action = r.kind === 'Planned' ? `<button class="btn primary small" data-approve="${r.id}">Approve</button>`
      : (r.kind === 'Cannot reach' || r.kind === 'Cannot save') && r.id.startsWith('TWR') ? `<a href="tower.html?id=${r.id}">Re-route users →</a>` : '';
    return `<tr><td><a href="${r.id.startsWith('TWR') ? 'tower.html?id=' : 'wifi.html?node='}${r.id}"><b>${r.id}</b></a><div class="small muted">${r.area}</div></td><td>${r.serves || '—'}</td><td>${prioBadge(r.score.prio, r.score.total)}</td>
      <td>${r.left === 0 ? '<span class="t-red">Down</span>' : `<span class="${r.left < 60 ? 't-red' : ''}">${fmtMin(r.left)}</span>`}</td><td>${r.eta} min</td><td>${r.res || '—'}</td>
      <td><span class="kind k-${r.kind.toLowerCase().replace(' ', '-')}">${r.kind}</span><div class="small muted">${r.reason}</div></td><td>${action}</td></tr>`;
  }).join('');
  rows += Object.keys(s.dispatched).map(id => {
    const d = s.dispatched[id], site = getSite(id, s);
    return `<tr><td><b>${id}</b><div class="small muted">${site.area}</div></td><td>${facilitiesOf(id).map(f => f.type).join(', ') || '—'}</td><td>—</td><td>${fmtMin(site.timeLeft)}</td><td>${d.eta} min</td><td>${d.res}</td><td><span class="kind k-dispatched">Dispatched</span><div class="small muted">Approved at ${fmtTime(d.at)}</div></td><td></td></tr>`;
  }).join('');
  document.getElementById('plan').innerHTML = '<tr><th>Site</th><th>Serves</th><th>Priority</th><th>Backup left</th><th>ETA</th><th>Truck</th><th>Plan</th><th></th></tr>' +
    (rows || `<tr><td colspan="8" class="empty">${s.disaster.on ? 'No site in the region needs a truck right now.' : 'Turn on Disaster Mode to see the plan.'}</td></tr>`);
  document.getElementById('approveAll').disabled = !plan.some(r => r.kind === 'Planned');

  // Trucks and generators
  document.getElementById('resources').innerHTML = '<tr><th>Resource</th><th>Type</th><th>Status</th></tr>' + DATA.resources.map(res => {
    const site = Object.keys(s.dispatched).find(id => s.dispatched[id].res === res.id);
    return `<tr><td><b>${res.id}</b></td><td>${res.type}</td><td>${site ? `<span class="t-amber">On the way to ${site}</span> · ETA ${s.dispatched[site].eta} min` : '<span class="t-green">Free</span> · at ' + res.base}</td></tr>`;
  }).join('');
}

// Buttons
regionSelect.onchange = () => { regionSelect.dataset.touched = '1'; };
document.getElementById('turnOn').onclick = () => { setDisaster(true, regionSelect.value, user.name); toast('Disaster Mode ON: ' + findRegion(regionSelect.value).name); render(); };
document.getElementById('turnOff').onclick = e => confirmClick(e.target, () => { setDisaster(false, null, user.name); render(); });
document.getElementById('approveAll').onclick = () => {
  let n = 0;
  while (approveDispatch((buildPlan(loadState()).find(r => r.kind === 'Planned') || {}).id, user.name)) n++;
  toast(n + ' truck(s) dispatched'); render();
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-approve]');
  if (b) { approveDispatch(b.dataset.approve, user.name); toast('Truck dispatched to ' + b.dataset.approve); render(); }
});
document.getElementById('roads').onchange = e => {
  const road = e.target.dataset.road;
  if (road) { toggleFlood(road); render(); }
};

render();
onStateChange(render);
