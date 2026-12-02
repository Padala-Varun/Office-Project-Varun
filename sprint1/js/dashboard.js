/* NOC Dashboard: KPIs, map, things that need a decision, top tickets, alerts */
const user = requireRole('NOC');
renderHeader('dashboard.html');

function render() {
  const s = loadState();
  const towers = DATA.towers.map(t => ({ t: getTower(t.id, s), st: towerStatus(getTower(t.id, s)) }));
  const nodes = DATA.nodes.map(n => ({ n: getNode(n.id, s), st: nodeStatus(getNode(n.id, s)) }));
  const sug = suggestedRegion(s);

  // Banner: Disaster Mode state, or LifeLine's suggestion
  const b = document.getElementById('banner');
  if (s.disaster.on) b.innerHTML = `<div class="banner on"><span><b>Disaster Mode ON</b> · ${findRegion(s.disaster.region).name} since ${fmtTime(s.disaster.since)}</span><a href="disaster.html">Open Disaster Mode →</a></div>`;
  else if (sug) b.innerHTML = `<div class="banner suggest"><span><b>LifeLine suggests Disaster Mode</b> for ${sug.region.name}: ${sug.count} sites are on backup power.</span><a href="disaster.html">Review →</a></div>`;
  else b.innerHTML = `<div class="banner calm"><span><b>All normal.</b> No disaster region needed.</span></div>`;

  // KPI cards
  const down = towers.filter(x => x.st.status === 'Down' || x.st.status === 'Unknown');
  let affected = 0;
  down.forEach(x => { const rr = s.reroutes[x.t.id]; affected += x.t.subs - (rr ? rr.to.reduce((a, o) => a + o.users, 0) : 0); });
  nodes.filter(x => x.st.status === 'Down').forEach(x => { affected += x.n.customers; });
  const kpis = [
    ['Towers down', down.length],
    ['Sites on backup power', sitesOffGrid(s).filter(id => siteStatus(id, s).status !== 'Down').length],
    ['Signal / load / latency issues', towers.filter(x => x.t.power === 'Grid' && x.st.status === 'Degraded').length + nodes.filter(x => x.n.latency > 150).length],
    ['Fiber nodes down', nodes.filter(x => x.st.status === 'Down').length],
    ['Open tickets', s.tickets.filter(isOpen).length],
    ['People affected', affected.toLocaleString('en-IN')]
  ];
  document.getElementById('kpis').innerHTML = kpis.map(k => `<div class="kpi"><div class="label">${k[0]}</div><div class="value">${k[1]}</div></div>`).join('');

  drawMap(document.getElementById('map'), s, { clickable: true, suggest: sug ? sug.region : null });

  // Needs your attention: decisions only the NOC can take
  const items = [];
  if (sug && !s.disaster.on) items.push(['red', 'disaster.html', `<b>Turn on Disaster Mode?</b> ${sug.count} sites on backup power`]);
  const planned = buildPlan(s).filter(r => r.kind === 'Planned').length;
  if (planned) items.push(['', 'disaster.html', `<b>${planned} truck(s)</b> waiting for your approval`]);
  DATA.towers.forEach(t => { if (needsReroute(t.id, s) && rerouteOptions(t.id, s).some(o => o.ok)) items.push(['', 'tower.html?id=' + t.id, `<b>Re-route ${t.id}</b> (${t.area}): healthy neighbours can take its users`]); });
  s.tickets.filter(k => isOpen(k) && k.blocked).forEach(k => items.push(['red', 'ticket.html?id=' + k.id, `<b>Engineer cannot reach ${k.asset}</b>: ${esc(k.blocked)}`]));
  s.tickets.filter(k => k.type === 'Emergency' && isOpen(k)).forEach(k => items.push(['red', 'ticket.html?id=' + k.id, `<b>Emergency</b>: ${esc(k.title.replace('Emergency: ', ''))}`]));
  s.tickets.filter(k => k.type === 'Complaint' && k.status === 'Open').forEach(k => items.push(['', 'ticket.html?id=' + k.id, `<b>Customer reports</b> near ${k.asset} with no known fault (${complaintsOf(s, k.id).length})`]));
  s.tickets.filter(k => k.status === 'Resolved').forEach(k => items.push(['', 'ticket.html?id=' + k.id, `<b>Verify repair</b> of ${k.id} (${k.asset})`]));
  document.getElementById('attention').innerHTML = items.length ? items.map(i => `<a class="attn ${i[0]}" href="${i[1]}">${i[2]}</a>`).join('') : '<div class="muted">Nothing waiting for you.</div>';

  // Top priority open tickets
  const open = s.tickets.filter(isOpen).map(k => ({ k, p: ticketPriority(k, s) })).sort((a, b) => b.p.score - a.p.score).slice(0, 6);
  document.getElementById('top').innerHTML = open.map(({ k, p }) =>
    `<div class="list-item"><span><a href="ticket.html?id=${k.id}"><b>${k.asset}</b></a> · ${esc(k.title)}<div class="small muted">${k.id} · ${k.assignee ? engineerName(k.assignee) : 'Unassigned'}</div></span>${prioBadge(p.p, p.score)}</div>`).join('') || '<div class="muted">No open tickets.</div>';

  // Latest alerts
  document.getElementById('alerts').innerHTML = s.alerts.slice(0, 10).map(a =>
    `<div class="alert-row"><span class="time">${fmtTime(a.at)}</span><span>${a.link ? `<a href="${a.link}">${esc(a.text)}</a>` : esc(a.text)}</span><span>${badge(a.level)}</span></div>`).join('');
}

render();
onStateChange(render);   // a customer, engineer or hospital in another window changed something
