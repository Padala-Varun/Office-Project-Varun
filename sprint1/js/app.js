/* LifeLine · Sprint 1 · shared code used by every page
   - Static data comes from data.js.
   - Anything that changes (tickets, complaints, alerts, NOC decisions) is saved in localStorage,
     so every page and every window of the same browser sees the same thing. */

const STORE_KEY = 'lifeline-sprint1';
const USER_KEY = 'lifeline-sprint1-user';
const MIN = 60 * 1000;

/* =====================================================
   1. Saved state (localStorage)
   ===================================================== */
function newState() {
  const now = Date.now();
  return {
    seq: 1014,                                  // next ticket number
    tickets: DATA.seedTickets.map(t => newTicketObject(t, now - t.ageMin * MIN, 'Auto', 'Ticket created automatically from the equipment alarm')),
    complaints: [],                             // customer reports
    alerts: DATA.seedAlerts.map(a => ({ at: now - a.ageMin * MIN, level: a.level, text: a.text, link: a.link || null })),
    disaster: { on: false, region: null, since: null },
    flooded: [],                                // names of flooded roads
    dispatched: {},                             // siteId -> { res, eta, at }
    reroutes: {},                               // towerId -> { to: [{ id, users }], pct, at }
    readings: {},                               // towerId -> manual reading from an engineer
    fixed: {}                                   // 'ASSET:FAULT' -> true once a repair is verified
  };
}
function newTicketObject(t, at, source, firstNote) {
  const ticket = Object.assign({ status: 'Open', assignee: null, source, createdAt: at, resolvedAt: null, closedAt: null,
    escalated: false, notified: false, parent: null, blocked: null, activity: [] }, t);
  delete ticket.ageMin;
  ticket.activity.push({ at, who: 'System', text: firstNote });
  return ticket;
}
function loadState() {
  try { const s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && s.tickets) return s; } catch (e) { /* start fresh */ }
  const s = newState(); saveState(s); return s;
}
function saveState(s) { try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) { console.warn('Could not save', e); } }
// Load, change, save in one step
function changeState(fn) { const s = loadState(); const result = fn(s); saveState(s); return result; }
function resetDemo() { localStorage.removeItem(STORE_KEY); }
// Re-draw a page when another window changes the data
function onStateChange(fn) { window.addEventListener('storage', e => { if (e.key === STORE_KEY) fn(); }); }
function addAlert(s, level, text, link) { s.alerts.unshift({ at: Date.now(), level, text, link: link || null }); s.alerts = s.alerts.slice(0, 60); }

/* =====================================================
   2. Sign-in (ID only, no password)
   ===================================================== */
const HOME = { NOC: 'dashboard.html', ENGINEER: 'engineer.html', EMERGENCY: 'emergency.html' };
function signIn(id) {
  id = String(id || '').trim().toUpperCase();
  const acc = DATA.accounts[id];
  if (!acc) return null;
  const user = Object.assign({ id }, acc);
  try { sessionStorage.setItem(USER_KEY, JSON.stringify(user)); } catch (e) { /* storage blocked */ }
  return user;
}
function currentUser() { try { return JSON.parse(sessionStorage.getItem(USER_KEY)); } catch (e) { return null; } }
function signOut() { try { sessionStorage.removeItem(USER_KEY); } catch (e) { /* ignore */ } location.href = 'login.html'; }
// Send people to the login page if they are not allowed on this page
function requireRole(role) {
  const u = currentUser();
  if (!u || u.role !== role) { location.replace('login.html'); return null; }
  return u;
}

/* =====================================================
   3. Top bar (same on every page)
   ===================================================== */
function renderHeader(active, isPublic) {
  const u = isPublic ? null : currentUser();
  const links = !u ? [['customer.html', 'Report a problem'], ['login.html', 'Staff login']]
    : u.role === 'NOC' ? [['dashboard.html', 'Dashboard'], ['disaster.html', 'Disaster Mode'], ['towers.html', 'Towers'], ['wifi.html', 'Wifi / Fiber'], ['tickets.html', 'Tickets'], ['reports.html', 'Reports']]
    : u.role === 'ENGINEER' ? [['engineer.html', 'My jobs']]
    : [['emergency.html', 'My facility']];
  document.getElementById('header').innerHTML =
    `<a class="logo" href="index.html"><span class="logo-mark"></span>LifeLine</a>
     <nav>${links.map(([href, label]) => `<a href="${href}" class="${href === active ? 'active' : ''}">${label}</a>`).join('')}</nav>
     <div class="user">${u ? `<span>${esc(u.name)} · ${u.id}</span><button class="btn small" id="signOutBtn">Sign out</button>` : ''}</div>`;
  const out = document.getElementById('signOutBtn');
  if (out) out.onclick = signOut;
}

/* =====================================================
   4. Sites: towers, fiber nodes, routers
      Static data + the repairs that have been verified (saved in state.fixed)
   ===================================================== */
function findFacility(id) { return DATA.facilities.find(f => f.id === id); }
function findRouter(id) { return DATA.routers.find(r => r.id === id); }
function findEngineer(id) { return DATA.engineers.find(e => e.id === id); }
function engineerName(id) { const e = findEngineer(id); return e ? e.name : id; }

function getTower(id, s) {
  const base = DATA.towers.find(t => t.id === id);
  if (!base) return null;
  const t = Object.assign({ kind: 'tower' }, base);
  if (s.fixed[id + ':POWER']) Object.assign(t, { power: 'Generator', timeLeft: 1440, fuel: 100, battery: 100 });
  if (s.fixed[id + ':HEARTBEAT']) t.heartbeat = 'Live';
  if (s.fixed[id + ':SIGNAL']) Object.assign(t, { signal: -82, trend: 'stable' });
  t.extraUsers = usersMovedIn(id, s);
  t.load = Math.round((t.subs + t.extraUsers) / t.capacity * 100);
  return t;
}
function getNode(id, s) {
  const base = DATA.nodes.find(n => n.id === id);
  if (!base) return null;
  const n = Object.assign({ kind: 'node' }, base);
  if (s.fixed[id + ':UPLINK']) n.fiberCut = false;
  if (s.fixed[id + ':LATENCY']) n.latency = 12;
  if (s.fixed[id + ':POWER']) Object.assign(n, { power: 'Generator', timeLeft: 1440 });
  return n;
}
function getSite(id, s) { return getTower(id, s) || getNode(id, s); }
function getRouter(id, s) {
  const base = findRouter(id);
  if (!base) return null;
  const r = Object.assign({}, base);
  if (s.fixed[id + ':ROUTER']) r.offline = false;
  if (s.fixed[id + ':WEAK']) r.optical = -19.5;
  return r;
}

// Status rules (the same rules the real system will use)
function towerStatus(t) {
  if (t.heartbeat === 'Lost') return { status: 'Unknown', reason: 'No heartbeat · values estimated' };
  if (t.power === 'None') return { status: 'Down', reason: 'Backup power exhausted' };
  if (t.signal < -110) return { status: 'Down', reason: 'No usable signal' };
  const why = [];
  if (t.power !== 'Grid') why.push('On ' + t.power.toLowerCase());
  if (t.signal < -100) why.push('Low signal');
  if (t.load > 90) why.push('Congested');
  return why.length ? { status: 'Degraded', reason: why.join(', ') } : { status: 'Healthy', reason: 'Normal' };
}
function nodeStatus(n) {
  if (n.fiberCut) return { status: 'Down', reason: 'Fiber cut · uplink lost' };
  if (n.power === 'None') return { status: 'Down', reason: 'Backup power exhausted' };
  const why = [];
  if (n.power !== 'Grid') why.push('On ' + n.power.toLowerCase());
  if (n.latency > 150) why.push('High latency');
  return why.length ? { status: 'Degraded', reason: why.join(', ') } : { status: 'Healthy', reason: 'Normal' };
}
function siteStatus(id, s) { const site = getSite(id, s); return site.kind === 'tower' ? towerStatus(site) : nodeStatus(site); }
function routerStatus(r, s) {
  if (nodeStatus(getNode(r.node, s)).status === 'Down') return 'Unknown';
  if (r.offline) return 'Offline';
  if (r.optical < -27) return 'Weak signal';
  return 'Online';
}
function facilitiesOf(siteId) { return DATA.facilities.filter(f => f.tower === siteId || f.node === siteId); }

/* =====================================================
   5. Priority score (0-100): P1 >= 60, P2 30-59, P3 < 30
   ===================================================== */
function siteScore(id, s) {
  const site = getSite(id, s), st = siteStatus(id, s), parts = [];
  const fac = facilitiesOf(id);
  parts.push([fac.length ? 'Critical sites: ' + fac.map(f => f.type.toLowerCase()).join(', ') : 'Critical sites (none)', Math.min(40, fac.reduce((a, f) => a + f.points, 0))]);
  const people = site.kind === 'tower' ? site.subs : site.customers;
  parts.push(['People affected (' + people.toLocaleString('en-IN') + ')', Math.min(25, Math.floor(25 * people / 5000))]);
  let urgency = 0, why = 'none';
  if (st.status === 'Down' || st.status === 'Unknown') { urgency = 20; why = st.status.toLowerCase(); }
  else if (site.power !== 'Grid') { urgency = site.timeLeft < 45 ? 20 : site.timeLeft < 120 ? 12 : 5; why = fmtMin(site.timeLeft) + ' of backup left'; }
  else if (st.status === 'Degraded') { urgency = 8; why = st.reason.toLowerCase(); }
  parts.push(['Urgency: ' + why, urgency]);
  if (site.kind === 'tower') {
    const covered = site.neighbours.some(n => ['Healthy', 'Degraded'].includes(siteStatus(n, s).status));
    parts.push(['No neighbour tower covering the area', covered ? 0 : 5]);
  }
  const emergency = s.tickets.some(k => k.type === 'Emergency' && k.asset === id && k.status !== 'Closed');
  parts.push(['Emergency organisation report', emergency ? 10 : 0]);
  const total = Math.min(100, parts.reduce((a, p) => a + p[1], 0));
  return { total, prio: prioOf(total), parts };
}
function prioOf(score) { return score >= 60 ? 'P1' : score >= 30 ? 'P2' : 'P3'; }
function ticketPriority(k, s) {
  let score;
  if (k.type === 'Emergency') score = 100;
  else if (k.type === 'Complaint') score = 20;
  else if (k.type === 'Router') { const r = findRouter(k.asset); score = 15 + (r && r.facility ? 25 : 0); }
  else score = siteScore(k.asset, s).total;
  let p = prioOf(score);
  if (k.escalated && p !== 'P1') p = p === 'P3' ? 'P2' : 'P1';
  return { score, p };
}
const SLA_HOURS = { P1: 4, P2: 8, P3: 24 };
function slaText(k, s) {
  if (k.status === 'Closed') return '—';
  const left = k.createdAt + SLA_HOURS[ticketPriority(k, s).p] * 60 * MIN - Date.now();
  return left < 0 ? '<span class="t-red">Overdue</span>' : fmtMin(left / MIN);
}

/* =====================================================
   6. Tickets
   ===================================================== */
const SKILL = { POWER: 'Power', HEARTBEAT: 'RF', SIGNAL: 'RF', UPLINK: 'Fiber', LATENCY: 'Fiber', ROUTER: 'Fiber', WEAK: 'Fiber' };
function findTicket(s, id) { return s.tickets.find(k => k.id === id); }
function isOpen(k) { return k.status !== 'Closed'; }
function openFaultTicket(s, asset, faults) { return s.tickets.find(k => k.asset === asset && isOpen(k) && (!faults || faults.includes(k.fault)) && k.type !== 'Complaint' && k.type !== 'Emergency'); }
function engineerJob(s, engId) { return s.tickets.find(k => k.assignee === engId && (k.status === 'Assigned' || k.status === 'In progress')); }
function log(k, who, text) { k.activity.push({ at: Date.now(), who, text }); }
function complaintsOf(s, ticketId) { return s.complaints.filter(c => c.ticket === ticketId); }

function assignTicket(id, engId, who) {
  return changeState(s => {
    const k = findTicket(s, id), busy = engineerJob(s, engId);
    if (busy && busy.id !== id) return engineerName(engId) + ' already has a job (' + busy.id + ')';
    k.assignee = engId; k.status = 'Assigned'; k.blocked = null;
    log(k, who, (who === engineerName(engId) ? 'Claimed by ' : 'Assigned to ') + engineerName(engId));
    return 'Assigned to ' + engineerName(engId);
  });
}
function startWork(id, who) { changeState(s => { const k = findTicket(s, id); k.status = 'In progress'; log(k, who, 'Reached the site, work started'); }); }
function markResolved(id, who, note) {
  changeState(s => {
    const k = findTicket(s, id); k.status = 'Resolved'; k.resolvedAt = Date.now();
    log(k, who, 'Marked resolved' + (note ? ': ' + cleanNote(note) : '') + ' · waiting for NOC verification');
    addAlert(s, 'Info', `${k.id} (${k.asset}) marked resolved by ${who}: verify and close`, 'ticket.html?id=' + k.id);
  });
}
// NOC checks the repair, then closes. The site is treated as fixed from now on.
function verifyAndClose(id, who) {
  changeState(s => {
    const k = findTicket(s, id);
    k.status = 'Closed'; k.closedAt = Date.now();
    if (k.fault && SKILL[k.fault]) s.fixed[k.asset + ':' + k.fault] = true;
    log(k, who, 'Verified and closed');
    s.tickets.filter(c => c.parent === k.id && isOpen(c)).forEach(c => { c.status = 'Closed'; c.closedAt = Date.now(); log(c, 'System', 'Closed together with ' + k.id); });
    s.complaints.filter(c => c.ticket === k.id).forEach(c => { c.status = 'Resolved'; });
    addAlert(s, 'Info', k.id + ' verified and closed', 'ticket.html?id=' + k.id);
  });
}
function reopenTicket(id, who) { changeState(s => { const k = findTicket(s, id); k.status = 'Reopened'; k.closedAt = null; log(k, who, 'Reopened: the problem is not fixed'); addAlert(s, 'Warning', k.id + ' reopened', 'ticket.html?id=' + k.id); }); }
function escalateTicket(id, who) { changeState(s => { const k = findTicket(s, id); k.escalated = true; log(k, who, 'Escalated (priority raised one level)'); addAlert(s, 'Warning', k.id + ' escalated', 'ticket.html?id=' + k.id); }); }
function addNote(id, who, text, notify) {
  changeState(s => {
    const k = findTicket(s, id);
    if (text) log(k, who, cleanNote(text));
    if (notify) { k.notified = true; log(k, who, 'Affected customers notified'); }
  });
}
// Engineer cannot get to the site: job goes back to the NOC with the reason
function cantReach(id, engId, reason, note) {
  changeState(s => {
    const k = findTicket(s, id), site = getSite(k.asset, s) || getSite((findRouter(k.asset) || {}).node, s);
    k.status = 'Open'; k.assignee = null;
    k.blocked = reason + (note ? ': ' + cleanNote(note) : '');
    if (reason === 'Road flooded' && site && site.road && !s.flooded.includes(site.road)) s.flooded.push(site.road);
    log(k, engineerName(engId), 'Cannot reach site (' + k.blocked + '); job released back to the NOC');
    addAlert(s, 'Warning', `${engineerName(engId)} cannot reach ${k.asset}: ${reason.toLowerCase()}`, 'ticket.html?id=' + k.id);
  });
}

/* =====================================================
   7. Customer complaints and emergency reports
   ===================================================== */
function findArea(text) {
  text = String(text || '').trim().toLowerCase();
  if (!text) return null;
  return DATA.towers.find(t => t.area.toLowerCase() === text || t.pin === text || (t.area + ' · ' + t.pin).toLowerCase() === text)
    || DATA.towers.find(t => t.area.toLowerCase().startsWith(text));
}
function submitComplaint(c) {
  return changeState(s => {
    let parent = null, asset, where;
    if (c.service === 'Mobile') {
      const tower = findArea(c.area);
      if (!tower) return { error: 'Area not found. Try an area name or pincode.' };
      const t = getTower(tower.id, s), st = towerStatus(t);
      asset = tower.id; where = tower.area + ' (' + tower.id + ')';
      if (st.status === 'Down' || st.status === 'Unknown' || t.signal < -100 || s.reroutes[tower.id]) parent = openFaultTicket(s, tower.id);
    } else {
      const r0 = DATA.routers.find(r => r.account === String(c.account || '').trim().toUpperCase());
      if (!r0) return { error: 'Account number not found.' };
      const r = getRouter(r0.id, s), rs = routerStatus(r, s);
      asset = r.id; where = getNode(r.node, s).area + ' (' + r.node + ', Wifi)';
      if (rs === 'Unknown') parent = openFaultTicket(s, r.node, ['UPLINK', 'POWER']);
      else if (rs === 'Offline' || rs === 'Weak signal') parent = openFaultTicket(s, r.id);
      else if (getNode(r.node, s).latency > 150) parent = openFaultTicket(s, r.node, ['LATENCY']);
    }
    const grouped = !!parent;
    if (!parent) {   // no known fault: one complaint ticket per tower / router collects the reports
      parent = s.tickets.find(k => k.type === 'Complaint' && k.asset === asset && isOpen(k));
      if (!parent) {
        parent = newTicketObject({ id: 'TKT-' + s.seq++, type: 'Complaint', asset, fault: 'COMPLAINT', title: 'Customer reports · ' + c.issue }, Date.now(), 'Customer', 'Created from a customer report (no known fault)');
        s.tickets.push(parent);
      }
    }
    const ref = 'LL-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    s.complaints.push({ ref, service: c.service, where, asset, issue: c.issue, place: c.place || '', note: cleanNote(c.note), at: Date.now(), ticket: parent.id, status: 'Received' });
    log(parent, 'Customer portal', 'Customer report ' + ref + ': ' + c.issue);
    addAlert(s, grouped ? 'Info' : 'Warning', `Customer report ${ref}: ${c.issue} · ${where} → ${grouped ? 'added to ' + parent.id + ' (known fault)' : 'no known fault, ' + parent.id}`, 'ticket.html?id=' + parent.id);
    // 5 or more reports in 15 minutes with no known fault: probably a real outage
    const recent = complaintsOf(s, parent.id).filter(x => Date.now() - x.at < 15 * MIN).length;
    if (!grouped && recent >= 5 && !parent.clusterAlert) { parent.clusterAlert = true; addAlert(s, 'Critical', `${recent} customer reports near ${asset} in 15 min: possible outage`, 'ticket.html?id=' + parent.id); }
    return { ref, ticket: parent.id, grouped };
  });
}
function raiseEmergency(facId, issue, userId) {
  return changeState(s => {
    const f = findFacility(facId), asset = issue === 'No internet' ? f.node : f.tower;
    const parent = openFaultTicket(s, asset);
    const code = 'EMR-' + String(s.tickets.filter(k => k.type === 'Emergency').length + 1).padStart(3, '0');
    const k = newTicketObject({ id: 'TKT-' + s.seq++, type: 'Emergency', asset, fault: 'EMERGENCY', title: 'Emergency: ' + issue + ' · ' + f.name, code, facility: facId, raisedBy: userId }, Date.now(), 'Emergency', 'One-click emergency report from ' + f.name);
    if (parent) { k.parent = parent.id; log(parent, f.name, 'Emergency report ' + code + ' linked (+10 priority)'); }
    s.tickets.push(k);
    addAlert(s, 'Critical', `Emergency report from ${f.name}: ${issue} (${asset})`, 'ticket.html?id=' + k.id);
    return { code, ticket: k.id, asset };
  });
}

/* =====================================================
   8. Disaster Mode: region, flooded roads, dispatch plan
   ===================================================== */
const ALL_SITES = DATA.towers.map(t => t.id).concat(DATA.nodes.map(n => n.id));
function findRegion(id) { return DATA.regions.find(r => r.id === id); }
function regionSites(id) { const r = findRegion(id); return r && r.sites ? r.sites : ALL_SITES; }
function inRegion(s, siteId) { return s.disaster.on && regionSites(s.disaster.region).includes(siteId); }
function sitesOffGrid(s) { return ALL_SITES.filter(id => getSite(id, s).power !== 'Grid'); }
// LifeLine suggests a region when 5 or more sites have lost grid power
function suggestedRegion(s) {
  const lost = sitesOffGrid(s);
  if (lost.length < 5) return null;
  if (s.disaster.on && lost.every(id => inRegion(s, id))) return null;
  const best = DATA.regions.filter(r => r.sites).map(r => ({ r, n: r.sites.filter(id => lost.includes(id)).length })).sort((a, b) => b.n - a.n)[0];
  return { region: best.r, count: lost.length };
}
function setDisaster(on, regionId, who) {
  changeState(s => {
    s.disaster = on ? { on: true, region: regionId, since: s.disaster.on ? s.disaster.since : Date.now() } : { on: false, region: null, since: null };
    addAlert(s, on ? 'Critical' : 'Info', on ? 'Disaster Mode ON for ' + findRegion(regionId).name + ' (by ' + who + ')' : 'Disaster Mode turned off', 'disaster.html');
  });
}
function toggleFlood(road) {
  changeState(s => {
    if (s.flooded.includes(road)) { s.flooded = s.flooded.filter(r => r !== road); addAlert(s, 'Info', road + ' is open again'); }
    else { s.flooded.push(road); addAlert(s, 'Warning', road + ' flooded: trucks cannot use it', 'disaster.html'); }
  });
}
// Greedy plan: highest score first; a truck only goes where it can arrive before backup runs out
function buildPlan(s) {
  if (!s.disaster.on) return [];
  const busy = Object.values(s.dispatched).map(d => d.res);
  const free = DATA.resources.filter(r => !busy.includes(r.id));
  return regionSites(s.disaster.region)
    .filter(id => !s.dispatched[id])
    .map(id => getSite(id, s))
    .filter(site => site.power === 'None' || (site.power !== 'Grid' && site.timeLeft < 360))
    .map(site => ({ site, score: siteScore(site.id, s) }))
    .sort((a, b) => b.score.total - a.score.total)
    .map(({ site, score }) => {
      const row = { id: site.id, area: site.area, score, left: site.power === 'None' ? 0 : site.timeLeft, eta: site.eta, serves: facilitiesOf(site.id).map(f => f.type).join(', ') };
      if (s.flooded.includes(site.road)) return Object.assign(row, { kind: 'Cannot reach', reason: site.road + ' is flooded' });
      if (site.power !== 'None' && site.timeLeft < site.eta + 15) return Object.assign(row, { kind: 'Cannot save', reason: 'Truck needs ' + (site.eta + 15) + ' min, only ' + fmtMin(site.timeLeft) + ' left' });
      if (!free.length) return Object.assign(row, { kind: 'Queued', reason: 'Waits for the next free truck' });
      const what = row.serves ? 'Serves ' + row.serves.toLowerCase() : site.kind === 'tower' ? site.subs.toLocaleString('en-IN') + ' subscribers' : 'Fiber node';
      return Object.assign(row, { kind: 'Planned', res: free.shift().id, reason: what + (site.power === 'None' ? '; site is already down, send the nearest truck' : '; arrives with ' + fmtMin(row.left - row.eta) + ' to spare') });
    });
}
function approveDispatch(siteId, who) {
  return changeState(s => {
    const row = buildPlan(s).find(r => r.id === siteId && r.kind === 'Planned');
    if (!row) return false;
    s.dispatched[siteId] = { res: row.res, eta: row.eta, at: Date.now() };
    addAlert(s, 'Info', `${row.res} dispatched to ${siteId} (ETA ${row.eta} min)`, 'disaster.html');
    const k = openFaultTicket(s, siteId, ['POWER']);
    if (k) log(k, who, 'Dispatch approved: ' + row.res + ', ETA ' + row.eta + ' min');
    return true;
  });
}

/* =====================================================
   9. Coverage re-routing (move a tower's users to healthy neighbours)
   ===================================================== */
function usersMovedIn(towerId, s) {
  let n = 0;
  Object.values(s.reroutes).forEach(rr => rr.to.forEach(o => { if (o.id === towerId) n += o.users; }));
  return n;
}
// A neighbour can help only if it is Healthy; it is filled to at most 90% of its capacity
function rerouteOptions(towerId, s) {
  return getTower(towerId, s).neighbours.map(nid => {
    const n = getTower(nid, s), st = towerStatus(n);
    const spare = Math.max(0, Math.floor(n.capacity * 0.9) - n.subs - n.extraUsers);
    const ok = st.status === 'Healthy' && spare > 0;
    return { id: nid, area: n.area, status: st.status, spare, ok, why: st.status !== 'Healthy' ? st.reason : spare <= 0 ? 'No spare capacity' : '' };
  });
}
function needsReroute(towerId, s) {
  if (s.reroutes[towerId]) return false;
  const st = towerStatus(getTower(towerId, s)).status;
  return st === 'Down' || st === 'Unknown' || buildPlan(s).some(r => r.id === towerId && (r.kind === 'Cannot reach' || r.kind === 'Cannot save'));
}
function applyReroute(towerId, ids, who) {
  changeState(s => {
    const t = getTower(towerId, s);
    const chosen = rerouteOptions(towerId, s).filter(o => o.ok && ids.includes(o.id));
    let left = t.subs;
    const to = chosen.map(o => { const users = Math.min(o.spare, left); left -= users; return { id: o.id, users }; }).filter(o => o.users > 0);
    if (!to.length) return;
    const moved = t.subs - left;
    s.reroutes[towerId] = { to, pct: Math.round(moved / t.subs * 100), at: Date.now() };
    addAlert(s, 'Info', `Coverage of ${towerId} re-routed to ${to.map(o => o.id).join(', ')} (${s.reroutes[towerId].pct}% of users)`, 'tower.html?id=' + towerId);
    const k = openFaultTicket(s, towerId); if (k) log(k, who, 'Coverage re-routed to ' + to.map(o => o.id).join(', '));
  });
}
function rollbackReroute(towerId) { changeState(s => { delete s.reroutes[towerId]; addAlert(s, 'Info', 'Re-route rolled back for ' + towerId, 'tower.html?id=' + towerId); }); }

/* =====================================================
   10. Simple map (inline SVG)
   ===================================================== */
const STATUS_COLOR = { Healthy: '#2e7d32', Degraded: '#d97706', Down: '#c62828', Unknown: '#9ca3af' };
function drawMap(svg, s, opts) {
  opts = opts || {};
  let h = '<rect width="600" height="260" fill="#eef1f4"/><rect x="545" width="55" height="260" fill="#dbe5ef"/><text x="572" y="135" font-size="10" fill="#7b8794" text-anchor="middle" transform="rotate(90 572 135)">Bay of Bengal</text>';
  DATA.sideStreets.forEach(l => { h += `<line x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" stroke="#d5d9de" stroke-width="5"/>`; });
  DATA.roads.forEach(r => {
    const [x1, y1, x2, y2] = r.line, flooded = s.flooded.includes(r.name);
    h += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${flooded ? '#2563eb' : '#d5d9de'}" stroke-width="${flooded ? 6 : 5}" ${flooded ? 'stroke-dasharray="8 4"' : ''}><title>${r.name}</title></line>`;
    if (flooded) h += `<text x="${(x1 + x2) / 2}" y="${y1 - 6}" font-size="9" fill="#2563eb" text-anchor="middle" font-weight="bold">Flooded</text>`;
  });
  const box = (b, color, label) => `<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" fill="${color}" fill-opacity="0.06" stroke="${color}" stroke-dasharray="6 4" stroke-width="1.6"/><text x="${b[0] + 6}" y="${b[1] + 13}" font-size="10" fill="${color}" font-weight="bold">${label}</text>`;
  if (s.disaster.on) h += box(findRegion(s.disaster.region).box, '#c62828', 'Disaster region · ' + findRegion(s.disaster.region).name);
  else if (opts.suggest) h += box(opts.suggest.box, '#d97706', 'Suggested: ' + opts.suggest.name);
  Object.keys(s.reroutes).forEach(id => {
    const a = DATA.towers.find(t => t.id === id);
    s.reroutes[id].to.forEach(o => { const b = DATA.towers.find(t => t.id === o.id); h += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#111" stroke-dasharray="4 3"/>`; });
  });
  DATA.facilities.forEach(f => { h += `<g><circle cx="${f.x}" cy="${f.y}" r="7" fill="#fff" stroke="#333"/><text x="${f.x}" y="${f.y + 3.5}" font-size="9" text-anchor="middle" font-weight="bold">${f.type[0]}</text><title>${f.name}</title></g>`; });
  DATA.nodes.forEach(n => { const st = siteStatus(n.id, s).status; h += `<g class="pin" data-id="${n.id}"><rect x="${n.x - 6}" y="${n.y - 6}" width="12" height="12" fill="${STATUS_COLOR[st]}"/><text x="${n.x - 7}" y="${n.y + 18}" font-size="9" font-weight="bold">${n.id}</text><title>${n.id} · ${st}</title></g>`; });
  DATA.towers.forEach(t => {
    const st = siteStatus(t.id, s);
    h += `<g class="pin" data-id="${t.id}"><circle cx="${t.x}" cy="${t.y}" r="${opts.highlight === t.id ? 9 : 7}" fill="${STATUS_COLOR[st.status]}" stroke="${opts.highlight === t.id ? '#2563eb' : '#fff'}" stroke-width="2"/><text x="${t.x + 10}" y="${t.y + 4}" font-size="9">${t.id}</text><title>${t.id} ${t.area} · ${st.status} · ${st.reason}</title></g>`;
  });
  svg.innerHTML = h;
  if (opts.clickable) svg.onclick = e => {
    const g = e.target.closest('.pin'); if (!g) return;
    location.href = g.dataset.id.startsWith('TWR') ? 'tower.html?id=' + g.dataset.id : 'wifi.html?node=' + g.dataset.id;
  };
}

/* =====================================================
   11. Small helpers
   ===================================================== */
function qs(name) { return new URLSearchParams(location.search).get(name); }
function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function fmtTime(ms) { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function fmtMin(m) {
  if (m == null) return '—';
  m = Math.max(0, Math.round(m));
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
}
function fmtDbm(v) { return (v < 0 ? '−' : '') + Math.abs(v) + ' dBm'; }
function badge(status) { return `<span class="badge b-${status.toLowerCase().replace(/[^a-z]+/g, '-')}">${status}</span>`; }
function prioBadge(p, score) { return `<span class="prio ${p.toLowerCase()}">${p}${score != null ? ' · ' + score : ''}</span>`; }
function maskAccount(acc) { return acc.slice(0, 4) + '••••' + acc.slice(-4); }
// Remove phone numbers and emails from free text, keep 200 characters
function cleanNote(t) { return String(t || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email removed]').replace(/\+?\d[\d\s-]{8,}\d/g, '[number removed]').slice(0, 200); }
// Two-step button instead of a pop-up: the first click asks, the second click does it
function confirmClick(btn, action) {
  if (btn.dataset.armed) { btn.textContent = btn.dataset.label; delete btn.dataset.armed; action(); return; }
  btn.dataset.armed = '1'; btn.dataset.label = btn.textContent; btn.textContent = 'Click again to confirm';
  setTimeout(() => { if (btn.dataset.armed) { btn.textContent = btn.dataset.label; delete btn.dataset.armed; } }, 3000);
}
function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.textContent = msg; el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2800);
}
