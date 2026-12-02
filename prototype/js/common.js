/* LifeLine prototype · shared engine (used by every page)
   No backend and no database: the whole demo lives in this browser's localStorage.
   A small simulator runs in JavaScript; every open window shows the same state.

   Two things are kept separate, as in real life:
   - the SIMULATED WORLD (a cyclone cuts grid power, signals degrade, fibers get cut), which the demo controls trigger;
   - the NOC's DECISIONS (turn on Disaster Mode for a region, approve trucks, re-route coverage), made on the screens. */
(function (global) {
  'use strict';

  var STORE_KEY = 'lifeline-proto-v2';
  var LEADER_KEY = 'lifeline-proto-leader';
  var SESSION_KEY = 'lifeline-session';
  var KM_PER_UNIT = 0.04;           // map units to kilometres
  var TAB = Math.random().toString(36).slice(2);

  /* =========================================================
     1. The simulated city (static data)
     ========================================================= */
  var NODES = {
    J1: [90, 50], J2: [230, 50], J3: [380, 50], J4: [500, 50],
    J5: [90, 130], J6: [230, 130], J7: [380, 130], J8: [500, 130],
    J9: [90, 215], J10: [230, 215], J11: [380, 215], J12: [500, 215],
    A1: [90, 90], A2: [230, 90], A3: [380, 90], A4: [500, 90],
    B1: [230, 172], B2: [300, 172], B3: [380, 172], B4: [430, 172],
    C1: [440, 130], C2: [440, 215], D1: [195, 215], E1: [120, 50],
    F1: [255, 130], G1: [90, 176], H1: [345, 215]
  };
  var THIN = { 'C1-C2': 1, 'B1-B2': 1, 'B2-B3': 1, 'A1-A2': 1, 'A3-A4': 1, 'B3-B4': 1 };
  var ROAD_NAMES = { 'B3-B4': 'Velachery bridge', 'B2-B3': 'Adyar link road', 'J10-H1': 'Beach road south', 'H1-J11': 'Beach road south', 'J9-D1': 'Depot road', 'D1-J10': 'Depot road' };
  var SEGS = [
    ['J1', 'E1'], ['E1', 'J2'], ['J2', 'J3'], ['J3', 'J4'],
    ['J5', 'J6'], ['J6', 'F1'], ['F1', 'J7'], ['J7', 'C1'], ['C1', 'J8'],
    ['J9', 'D1'], ['D1', 'J10'], ['J10', 'H1'], ['H1', 'J11'], ['J11', 'C2'], ['C2', 'J12'],
    ['J1', 'A1'], ['A1', 'J5'], ['J5', 'G1'], ['G1', 'J9'],
    ['J2', 'A2'], ['A2', 'J6'], ['J6', 'B1'], ['B1', 'J10'],
    ['J3', 'A3'], ['A3', 'J7'], ['J7', 'B3'], ['B3', 'J11'],
    ['J4', 'A4'], ['A4', 'J8'], ['J8', 'J12'],
    ['C1', 'C2'], ['B1', 'B2'], ['B2', 'B3'], ['A1', 'A2'], ['A3', 'A4'], ['B3', 'B4']
  ].map(function (p) {
    var id = p[0] + '-' + p[1];
    return { id: id, a: p[0], b: p[1], len: dist(NODES[p[0]], NODES[p[1]]), thin: !!THIN[id], name: ROAD_NAMES[id] || 'Road ' + id };
  });

  // Where the simulated cyclone cuts grid power (the NOC does not "know" this box; it only sees tower alarms)
  var STORM = { x: 150, y: 95, w: 320, h: 158, name: 'Cyclone landfall, south coast' };
  // Ready-made areas the NOC can pick for Disaster Mode
  var PRESETS = [
    { id: 'south', name: 'Chennai South (coast)', x: 150, y: 95, w: 320, h: 158 },
    { id: 'vel-ady', name: 'Velachery – Adyar', x: 270, y: 140, w: 200, h: 113 },
    { id: 'gdy-sdp', name: 'Guindy – Saidapet', x: 30, y: 95, w: 250, h: 100 },
    { id: 'city', name: 'Whole city', x: 5, y: 5, w: 535, h: 250 }
  ];

  var FACILITIES = [
    { id: 'H1', name: 'Hospital, Adyar', type: 'HOSPITAL', x: 324, y: 201, tower: 'TWR-07', node: 'AGG-01' },
    { id: 'H2', name: 'Hospital, Guindy', type: 'HOSPITAL', x: 270, y: 150, tower: 'TWR-03', node: 'AGG-03' },
    { id: 'H3', name: 'Hospital, Mylapore', type: 'HOSPITAL', x: 42, y: 66, tower: 'TWR-02', node: 'AGG-04' },
    { id: 'P1', name: 'Police station, Besant Nagar', type: 'POLICE', x: 172, y: 232, tower: 'TWR-01', node: 'AGG-01' },
    { id: 'P2', name: 'Police station, Saidapet', type: 'POLICE', x: 60, y: 148, tower: 'TWR-05', node: 'AGG-02' },
    { id: 'R1', name: 'Relief camp, Guindy', type: 'RELIEF_CAMP', x: 168, y: 140, tower: 'TWR-03', node: 'AGG-03' },
    { id: 'R2', name: 'Relief camp, Thiruvanmiyur', type: 'RELIEF_CAMP', x: 318, y: 242, tower: 'TWR-15', node: 'AGG-01' }
  ];
  var FAC_POINTS = { HOSPITAL: 25, RELIEF_CAMP: 20, POLICE: 15 };
  var FAC_LETTER = { HOSPITAL: 'H', RELIEF_CAMP: 'R', POLICE: 'P' };

  // batt = usable kWh at the start of a power cut; load in kW; fuel in litres; burn 4 L/h; sig = normal signal in dBm
  var TOWERS = [
    { id: 'TWR-01', area: 'Besant Nagar', x: 195, y: 235, node: 'D1', subs: 5200, maxUsers: 7000, r: 70, batt: 0.3, load: 3, gen: false, fuel: 0, sig: -82 },
    { id: 'TWR-02', area: 'Mylapore', x: 120, y: 70, node: 'E1', subs: 4300, maxUsers: 7000, r: 130, batt: 16, load: 3, gen: true, fuel: 58, sig: -79 },
    { id: 'TWR-03', area: 'Guindy', x: 255, y: 118, node: 'F1', subs: 2100, maxUsers: 6000, r: 100, batt: 4, load: 3, gen: true, fuel: 46, sig: -84 },
    { id: 'TWR-04', area: 'Kotturpuram', x: 505, y: 228, node: 'J12', subs: 3000, maxUsers: 5200, r: 110, batt: 16, load: 3, gen: true, fuel: 55, sig: -81 },
    { id: 'TWR-05', area: 'Saidapet', x: 55, y: 176, node: 'G1', subs: 3900, maxUsers: 7000, r: 90, batt: 16, load: 3, gen: true, fuel: 60, sig: -80 },
    { id: 'TWR-07', area: 'Adyar', x: 300, y: 176, node: 'B2', subs: 8000, maxUsers: 9000, r: 80, batt: 2.27, load: 3.4, gen: false, fuel: 0, sig: -86 },
    { id: 'TWR-09', area: 'Taramani', x: 505, y: 101, node: 'A4', subs: 2600, maxUsers: 4800, r: 110, batt: 16, load: 3, gen: true, fuel: 60, sig: -83 },
    { id: 'TWR-11', area: 'Perungudi', x: 460, y: 240, node: 'C2', subs: 1800, maxUsers: 5000, r: 70, batt: 7.5, load: 3, gen: false, fuel: 0, sig: -85 },
    { id: 'TWR-12', area: 'Velachery', x: 430, y: 180, node: 'B4', subs: 3600, maxUsers: 6000, r: 70, batt: 2.75, load: 3, gen: false, fuel: 0, sig: -84 },
    { id: 'TWR-15', area: 'Thiruvanmiyur', x: 345, y: 236, node: 'H1', subs: 3400, maxUsers: 6000, r: 80, batt: 1, load: 3, gen: true, fuel: 6, sig: -83 },
    { id: 'TWR-18', area: 'Taramani North', x: 395, y: 105, node: 'A3', subs: 2500, maxUsers: 5000, r: 80, batt: 2, load: 3, gen: true, fuel: 12, sig: -82 }
  ];
  var AGGS = [
    { id: 'AGG-01', area: 'Besant Nagar', x: 205, y: 170, node: 'B1', batt: 6, load: 1.5, gen: false, fuel: 0 },
    { id: 'AGG-02', area: 'Saidapet', x: 85, y: 100, node: 'A1', batt: 6, load: 1.5, gen: false, fuel: 0 },
    { id: 'AGG-03', area: 'Guindy', x: 360, y: 120, node: 'J7', batt: 4.75, load: 1.5, gen: false, fuel: 0 },
    { id: 'AGG-04', area: 'Mylapore', x: 140, y: 38, node: 'E1', batt: 6, load: 1.5, gen: false, fuel: 0 }
  ];
  TOWERS.forEach(function (t) { t.kind = 'tower'; t.burn = 4; });
  AGGS.forEach(function (n) { n.kind = 'node'; n.burn = 4; n.customers = 50; n.latency = 12; });
  var SITES = {};
  TOWERS.concat(AGGS).forEach(function (s) { SITES[s.id] = s; });

  // Thresholds (configurable in the real system)
  var RULES = { lowSignal: -100, noSignal: -110, congested: 90, highLatency: 150, weakOptical: -27, warnAheadMin: 30 };

  // 50 routers behind every aggregation node
  var ROUTERS = [];
  AGGS.forEach(function (n, i) {
    var num = n.id.slice(-2);
    for (var k = 1; k <= 50; k++) {
      var nn = (k < 10 ? '0' : '') + k;
      var fac = (n.id === 'AGG-01' && k === 2) ? 'H1' : (n.id === 'AGG-03' && k === 5) ? 'R1' : (n.id === 'AGG-03' && k === 2) ? 'H2' : null;
      ROUTERS.push({ id: 'RTR-' + num + nn, node: n.id, account: 'ACC-209' + num + (100 + k * 7 + i * 3), facility: fac });
    }
  });

  var RESOURCES = [
    { id: 'Truck 1', short: 'T1', type: 'Fuel truck + genset', home: 'J9', speed: 25 },
    { id: 'Truck 2', short: 'T2', type: 'Fuel truck + genset', home: 'J9', speed: 25 },
    { id: 'Truck 3', short: 'T3', type: 'Fuel truck + genset', home: 'J11', speed: 25 },
    { id: 'Truck 4', short: 'T4', type: 'Fuel truck + genset', home: 'J9', speed: 25 },
    { id: 'Generator 1', short: 'G1', type: 'Portable generator', home: 'J5', speed: 20 },
    { id: 'Generator 2', short: 'G2', type: 'Portable generator', home: 'J5', speed: 20 }
  ];
  var DEPOTS = { J9: 'Depot West', J11: 'Depot East', J5: 'Generator yard' };

  var ENGINEERS = [
    { id: 'FE-2031', name: 'Engineer A', skills: ['FIBER'], home: 'J6' },
    { id: 'FE-2032', name: 'Engineer B', skills: ['POWER'], home: 'J9' },
    { id: 'FE-2033', name: 'Engineer C', skills: ['POWER', 'RF'], home: 'J10' },
    { id: 'FE-2034', name: 'Engineer D', skills: ['FIBER'], home: 'J5' },
    { id: 'FE-2035', name: 'Engineer E', skills: ['POWER', 'RF'], home: 'J11' }
  ];
  var SKILL_NAME = { POWER: 'Power', RF: 'RF', FIBER: 'Fiber' };
  function skills(e) { return e.skills.map(function (x) { return SKILL_NAME[x]; }).join(', '); }

  // Login: the ID alone decides the role (no password, no code)
  var ACCOUNTS = {
    'NOC-1024': { role: 'NOC', name: 'NOC Operator', home: 'dashboard.html' },
    'NOC-1025': { role: 'NOC', name: 'NOC Operator (shift 3)', home: 'dashboard.html' },
    'HOSP-ADY-01': { role: 'EMERGENCY', name: 'Hospital, Adyar', facility: 'H1', home: 'emergency.html' },
    'POL-BSN-01': { role: 'EMERGENCY', name: 'Police station, Besant Nagar', facility: 'P1', home: 'emergency.html' },
    'CAMP-GDY-01': { role: 'EMERGENCY', name: 'Relief camp, Guindy', facility: 'R1', home: 'emergency.html' }
  };
  ENGINEERS.forEach(function (e) { ACCOUNTS[e.id] = { role: 'FE', name: e.name + ' · ' + skills(e), engineer: e.id, home: 'engineer.html' }; });

  var PLACES = [
    { name: 'Velachery', type: 'Area', pin: '600042', x: 425, y: 196 },
    { name: 'Adyar', type: 'Area', pin: '600020', x: 300, y: 196 },
    { name: 'Besant Nagar', type: 'Area', pin: '600090', x: 190, y: 225 },
    { name: 'Guindy', type: 'Area', pin: '600032', x: 250, y: 125 },
    { name: 'Thiruvanmiyur', type: 'Area', pin: '600041', x: 345, y: 228 },
    { name: 'Taramani', type: 'Area', pin: '600113', x: 490, y: 105 },
    { name: 'Mylapore', type: 'Area', pin: '600004', x: 120, y: 78 },
    { name: 'Saidapet', type: 'Area', pin: '600015', x: 60, y: 168 },
    { name: 'Kotturpuram', type: 'Area', pin: '600085', x: 495, y: 225 },
    { name: 'Perungudi', type: 'Area', pin: '600096', x: 455, y: 230 },
    { name: 'Velachery bridge', type: 'Landmark', pin: '', x: 405, y: 176 },
    { name: 'Hospital, Adyar', type: 'Landmark', pin: '', x: 324, y: 201 },
    { name: 'Relief camp, Guindy', type: 'Landmark', pin: '', x: 168, y: 140 }
  ];

  var SLA_MIN = { P1: 240, P2: 480, P3: 1440 };
  var SKILL_FOR = { POWER: ['POWER'], UNREACHABLE: ['POWER'], HEARTBEAT: ['RF', 'POWER'], SIGNAL: ['RF'], UPLINK: ['FIBER'], LATENCY: ['FIBER'], ROUTER: ['FIBER'], WEAK: ['FIBER'] };
  var FAULT_FAMILY = ['POWER', 'UPLINK', 'HEARTBEAT', 'SIGNAL', 'LATENCY', 'ROUTER', 'WEAK'];
  var ISSUES_MOBILE = ['No signal', 'Calls dropping', 'No mobile data', 'Cannot reach 112', 'Slow data'];
  var ISSUES_WIFI = ['No internet', 'Slow internet', 'Keeps disconnecting'];

  /* =========================================================
     2. Small helpers
     ========================================================= */
  function dist(p, q) { return Math.sqrt(Math.pow(p[0] - q[0], 2) + Math.pow(p[1] - q[1], 2)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function fmtClock(t) { t = Math.max(0, Math.floor(t)); var d = Math.floor(t / 1440); var m = t % 1440; return (d ? 'Day ' + (d + 1) + ' ' : '') + pad(Math.floor(m / 60), 2) + ':' + pad(m % 60, 2); }
  function fmtLeft(m) {
    if (m === Infinity || m == null) return '—';
    m = Math.max(0, Math.round(m));
    if (m < 60) return m + ' min';
    var h = Math.floor(m / 60), r = m % 60;
    return h + (h === 1 ? ' hr' : ' hrs') + (r ? ' ' + r + ' min' : '');
  }
  function fmtDur(m) { m = Math.max(0, Math.round(m)); return m < 60 ? m + ' min' : Math.floor(m / 60) + 'h ' + pad(m % 60, 2) + 'm'; }
  function fmtDbm(v) { return v == null ? '—' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(0) + ' dBm'; }
  function qs(name) { return new URLSearchParams(location.search).get(name); }
  function inRect(r, p) { return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
  function inStorm(site) { return inRect(STORM, site); }
  function mask(text) { return String(text || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email removed]').replace(/\+?\d[\d\s-]{8,}\d/g, '[number removed]').slice(0, 200); }
  function facility(id) { return FACILITIES.filter(function (f) { return f.id === id; })[0]; }
  function routerById(id) { return ROUTERS.filter(function (r) { return r.id === id; })[0]; }
  function routerByAccount(acc) { acc = String(acc || '').trim().toUpperCase(); return ROUTERS.filter(function (r) { return r.account === acc; })[0]; }
  // Battery shown as % of the usable charge the site had when the power cut started
  function battPct(id, batt) { var d = SITES[id]; return Math.max(0, Math.min(100, Math.round(batt / d.batt * 100))); }
  function nearPlace(x, y) {
    var best = null, bd = Infinity;
    PLACES.forEach(function (p) { if (p.type !== 'Area') return; var dd = dist([x, y], [p.x, p.y]); if (dd < bd) { bd = dd; best = p; } });
    return best ? best.name : '';
  }
  function nodePlace(n) { if (DEPOTS[n]) return DEPOTS[n]; var p = NODES[n]; return p ? 'near ' + nearPlace(p[0], p[1]) : n; }

  /* =========================================================
     3. State: load, save, mutate (localStorage)
     ========================================================= */
  function freshState() {
    var assets = {};
    TOWERS.concat(AGGS).forEach(function (s) {
      assets[s.id] = { grid: true, lostAt: null, t0: 0, batt: s.batt, fuel: s.fuel, gen: s.gen, burn: s.burn, load: s.load, fault: null, faultAt: null, silent: false, silentAt: null,
        manual: null, emergency: false, extraUsers: 0, crowd: 0, sigFault: null, latency: s.latency || null };
    });
    var resNode = {};
    RESOURCES.forEach(function (r) { resNode[r.id] = r.home; });
    var engNode = {};
    ENGINEERS.forEach(function (e) { engNode[e.id] = e.home; });
    return {
      v: 2, clock: { sim: 0, real: Date.now(), speed: 0.5 },
      storm: { on: false, since: null }, disaster: { on: false, since: null, region: null },
      assets: assets, routersOff: {}, routersWeak: {}, blocked: {},
      tickets: [], complaints: [], tasks: [], reroutes: {}, alerts: [], resNode: resNode, engNode: engNode,
      seq: { ticket: 1, task: 1, emr: 1 }, last: {}, flags: {}, gen: {}, cluster: {}, fakeFix: false, overrides: {}, dismissed: null
    };
  }
  var S = null;
  function load() {
    try { S = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { S = null; }
    if (!S || S.v !== 2) { S = freshState(); save(S); }
    return S;
  }
  function save(s) { localStorage.setItem(STORE_KEY, JSON.stringify(s)); S = s; }
  function mutate(fn) { var s = load(); var before = JSON.stringify(s); fn(s, now(s)); var after = JSON.stringify(s); if (after !== before) save(s); return s; }
  function now(s) { s = s || S; return s.clock.sim + (Date.now() - s.clock.real) / 1000 * s.clock.speed; }
  function setClock(s, sim, speed) { s.clock = { sim: sim, real: Date.now(), speed: speed == null ? s.clock.speed : speed }; }
  function alert(s, t, level, text, link, src) { s.alerts.unshift({ t: t, level: level, text: text, link: link || null, src: src || null }); if (s.alerts.length > 80) s.alerts.length = 80; }
  function inRegion(s, site) { return !!(s.disaster.on && s.disaster.region && inRect(s.disaster.region, site)); }

  /* =========================================================
     4. Power, signal, load, status, score
     ========================================================= */
  function power(s, id, t, estimate) {
    var a = s.assets[id];
    if (a.grid) return { source: 'Grid', fuel: a.fuel, batt: a.batt, left: Infinity, down: false, downAt: null };
    var base = a, t0 = a.t0;
    if (estimate && a.manual) { base = { fuel: a.manual.fuel, batt: a.manual.batt, gen: a.gen, burn: a.burn, load: a.load }; t0 = a.manual.t; }
    var kw = a.load * (a.silent && !estimate ? 1.05 : 1);
    var el = Math.max(0, t - t0);
    var fuelMin = base.gen && base.fuel > 0 ? base.fuel / base.burn * 60 : 0;
    var fuel, batt, source;
    if (el < fuelMin) { fuel = base.fuel - base.burn * el / 60; batt = base.batt; source = 'Generator'; }
    else { fuel = 0; batt = Math.max(0, base.batt - kw * (el - fuelMin) / 60); source = batt > 0 ? 'Battery' : 'None'; }
    var left = (base.gen && fuel > 0 ? fuel / base.burn * 60 : 0) + batt / kw * 60;
    var downAt = t0 + fuelMin + base.batt / kw * 60;
    return { source: source, fuel: fuel, batt: batt, left: Math.max(0, left), down: left <= 0.01, downAt: downAt };
  }
  // Signal of a tower in dBm (null when it is off air or silent). Backup power trims about 4 dB.
  function signal(s, id, t) {
    var d = SITES[id], a = s.assets[id];
    if (d.kind !== 'tower' || a.silent || power(s, id, t).down) return null;
    var v = d.sig - (a.grid ? 0 : 4);
    if (a.sigFault) v -= a.sigFault.rate * Math.max(0, t - a.sigFault.t0);
    return Math.max(-125, Math.round(v * 10) / 10);
  }
  function signalTrend(s, id, t) {
    var a = s.assets[id], v = signal(s, id, t);
    if (!a.sigFault || v == null) return null;
    var rate = a.sigFault.rate;   // dB per simulated minute
    return { rate: rate, toLow: v > RULES.lowSignal ? (v - RULES.lowSignal) / rate : 0, toNone: v > RULES.noSignal ? (v - RULES.noSignal) / rate : 0 };
  }
  function loadPct(s, id) { var d = SITES[id], a = s.assets[id]; return d.kind === 'tower' ? Math.round((d.subs + (a.extraUsers || 0) + (a.crowd || 0)) / d.maxUsers * 100) : null; }
  function status(s, id, t) {
    var d = SITES[id], a = s.assets[id];
    if (d.kind === 'node') {
      if (a.fault === 'FIBER_CUT' || power(s, id, t).down) return 'Down';
      if (!a.grid || a.latency > RULES.highLatency) return 'Degraded';
      return 'Healthy';
    }
    if (a.silent) return 'Unknown';
    if (power(s, id, t).down) return 'Down';
    var sg = signal(s, id, t);
    if (sg != null && sg < RULES.noSignal) return 'Down';
    if (!a.grid || (sg != null && sg < RULES.lowSignal) || loadPct(s, id) > RULES.congested) return 'Degraded';
    return 'Healthy';
  }
  // Plain-language reasons behind a status (for tables and detail pages)
  function reasons(s, id, t) {
    var d = SITES[id], a = s.assets[id], out = [], p = power(s, id, t, true);
    if (d.kind === 'node' && a.fault === 'FIBER_CUT') out.push('Uplink lost (fiber cut)');
    if (d.kind === 'tower' && a.silent) out.push('No heartbeat');
    if (!a.grid) out.push(p.down ? 'Backup power exhausted' : 'On ' + p.source.toLowerCase());
    var sg = signal(s, id, t);
    if (sg != null && sg < RULES.noSignal) out.push('No usable signal');
    else if (sg != null && sg < RULES.lowSignal) out.push('Low signal');
    if (d.kind === 'tower' && loadPct(s, id) > RULES.congested) out.push('Congested');
    if (d.kind === 'node' && a.latency > RULES.highLatency) out.push('High latency');
    return out;
  }
  function downSince(s, id, t) {
    var a = s.assets[id], d = SITES[id];
    if (a.fault === 'FIBER_CUT') return a.faultAt;
    var p = power(s, id, t);
    if (p.down) return p.downAt;
    if (d.kind === 'tower' && a.sigFault) { var sg = signal(s, id, t); if (sg != null && sg < RULES.noSignal) return a.sigFault.t0 + (d.sig - (a.grid ? 0 : 4) - RULES.noSignal) / a.sigFault.rate; }
    return null;
  }
  function onAir(s, id, t) { var st = status(s, id, t); return st === 'Healthy' || st === 'Degraded'; }
  function servedFacilities(id) {
    var d = SITES[id];
    return FACILITIES.filter(function (f) { return d.kind === 'tower' ? f.tower === id : f.node === id; });
  }
  function neighbours(id) {
    var d = SITES[id];
    return TOWERS.filter(function (o) { return o.id !== id && dist([o.x, o.y], [d.x, d.y]) <= o.r + d.r; });
  }
  function scoreOf(s, id, t, kind) {
    var parts = [];
    if (kind === 'ROUTER' || kind === 'WEAK') {
      var r = routerById(id), since = kind === 'ROUTER' ? s.routersOff[id] : s.routersWeak[id], ds = since != null ? t - since : 0;
      parts.push(['Critical sites affected', r && r.facility ? FAC_POINTS[facility(r.facility).type] : 0]);
      parts.push(['Customers affected (1)', 0]);
      parts.push([kind === 'ROUTER' ? 'Router offline' : 'Weak optical signal', kind === 'ROUTER' ? 5 : 2]);
      parts.push(['Outage duration', kind === 'ROUTER' ? Math.min(10, Math.floor(ds / 6)) : 0]);
      return finish(parts);
    }
    var d = SITES[id], a = s.assets[id], st = status(s, id, t);
    if (kind === 'POWER') { var pw = power(s, id, t); st = pw.down ? 'Down' : (!a.grid ? 'Degraded' : 'Healthy'); }
    var fac = servedFacilities(id), crit = 0;
    fac.forEach(function (f) { crit += FAC_POINTS[f.type]; });
    crit = Math.min(40, crit);
    var label = fac.length ? 'Critical sites: ' + fac.map(function (f) { return f.type === 'HOSPITAL' ? 'hospital' : f.type === 'POLICE' ? 'police' : 'relief camp'; }).join(', ') : 'Critical sites (none)';
    parts.push([label, crit]);
    var affected = d.kind === 'tower' ? d.subs + (a.extraUsers || 0) : d.customers;
    parts.push([(d.kind === 'tower' ? 'Subscribers' : 'Customers') + ' affected (' + affected.toLocaleString('en-IN') + ')', Math.min(25, Math.floor(25 * affected / 5000))]);
    var urg = 0, ulabel = 'Urgency';
    var sg = d.kind === 'tower' ? signal(s, id, t) : null;
    if (kind === 'SIGNAL') {
      urg = sg == null || sg < RULES.noSignal ? 20 : sg < RULES.lowSignal ? 8 : 0;
      ulabel = 'Urgency: signal ' + fmtDbm(sg) + (sg != null && sg < RULES.noSignal ? ' (no usable coverage)' : '');
    } else if (kind === 'LATENCY') { urg = 8; ulabel = 'Urgency: latency ' + a.latency + ' ms'; }
    else if (st === 'Down' || st === 'Unknown') { urg = 20; ulabel = 'Urgency: ' + st.toLowerCase(); }
    else if (!a.grid) { var left = power(s, id, t, true).left; urg = left < 45 ? 20 : left < 120 ? 12 : 5; ulabel = 'Urgency: ' + fmtLeft(left) + ' left on backup'; }
    else if (st === 'Degraded') { urg = 8; ulabel = 'Urgency: ' + reasons(s, id, t).join(', ').toLowerCase(); }
    parts.push([ulabel, urg]);
    var since2 = kind === 'POWER' ? (power(s, id, t).down ? power(s, id, t).downAt : null) : kind === 'UPLINK' ? a.faultAt : downSince(s, id, t);
    parts.push(['Outage duration' + (since2 != null ? ' (' + fmtDur(t - since2) + ')' : ''), since2 != null ? Math.min(10, Math.floor((t - since2) / 6)) : 0]);
    if (d.kind === 'tower') {
      var covered = neighbours(id).some(function (o) { return onAir(s, o.id, t); });
      parts.push(['No neighbour covering the area', covered ? 0 : 5]);
    } else parts.push(['No neighbour coverage (towers only)', 0]);
    parts.push(['Emergency organisation report', a.emergency ? 10 : 0]);
    return finish(parts);
    function finish(p) {
      var total = 0; p.forEach(function (x) { total += x[1]; });
      total = Math.min(100, total);
      return { total: total, prio: total >= 60 ? 'P1' : total >= 30 ? 'P2' : 'P3', parts: p };
    }
  }
  function routerStatus(s, r, t) {
    if (status(s, r.node, t) === 'Down') return 'Unknown';
    if (s.routersOff[r.id] != null) return 'Offline';
    if (s.routersWeak[r.id] != null) return 'Weak signal';
    return 'Online';
  }
  function opticalDbm(r, s) {
    if (s && s.routersWeak[r.id] != null) return -28.4;
    var h = 0; for (var i = 0; i < r.id.length; i++) h = (h * 17 + r.id.charCodeAt(i)) % 991; return -(17 + (h % 90) / 10);
  }

  /* =========================================================
     5. Roads: Dijkstra shortest path, skipping flooded roads
     ========================================================= */
  function dijkstra(s, from, to) {
    if (!from || !NODES[from]) return null;
    if (from === to) return { nodes: [from], segs: [], len: 0 };
    var d = {}, prev = {}, seen = {}, ids = Object.keys(NODES);
    ids.forEach(function (n) { d[n] = Infinity; });
    d[from] = 0;
    for (;;) {
      var u = null;
      ids.forEach(function (n) { if (!seen[n] && d[n] < Infinity && (u === null || d[n] < d[u])) u = n; });
      if (u === null || u === to) break;
      seen[u] = true;
      SEGS.forEach(function (g) {
        if (s.blocked[g.id]) return;
        var v = g.a === u ? g.b : g.b === u ? g.a : null;
        if (!v || seen[v]) return;
        if (d[u] + g.len < d[v]) { d[v] = d[u] + g.len; prev[v] = { n: u, seg: g.id }; }
      });
    }
    if (d[to] === Infinity) return null;
    var nodes = [to], segs = [], c = to;
    while (c !== from) { segs.unshift(prev[c].seg); c = prev[c].n; nodes.unshift(c); }
    return { nodes: nodes, segs: segs, len: d[to] };
  }
  function travelMin(path, speedKmh) { return path.len * KM_PER_UNIT / speedKmh * 60; }

  /* =========================================================
     6. Disaster region suggestion, dispatch planner (greedy), re-routing
     ========================================================= */
  // LifeLine suggests a region when 5 or more nearby sites report grid loss within 15 minutes
  function suggestRegion(s, t) {
    var lost = Object.keys(SITES).filter(function (id) { return !s.assets[id].grid; });
    if (lost.length < 5) return null;
    var t0s = lost.map(function (id) { var a = s.assets[id]; return a.lostAt != null ? a.lostAt : a.t0; });
    if (Math.max.apply(null, t0s) - Math.min.apply(null, t0s) > 15) return null;
    if (s.disaster.on && lost.every(function (id) { return inRegion(s, SITES[id]); })) return null;
    var sig = lost.slice().sort().join(',');
    if (s.dismissed === sig) return null;
    var xs = lost.map(function (id) { return SITES[id].x; }), ys = lost.map(function (id) { return SITES[id].y; });
    var x0 = Math.max(5, Math.min.apply(null, xs) - 25), y0 = Math.max(5, Math.min.apply(null, ys) - 25);
    var x1 = Math.min(540, Math.max.apply(null, xs) + 25), y1 = Math.min(255, Math.max.apply(null, ys) + 25);
    var areas = []; lost.forEach(function (id) { if (areas.indexOf(SITES[id].area) < 0) areas.push(SITES[id].area); });
    var westmost = lost.slice().sort(function (a, b) { return SITES[a].x - SITES[b].x; });
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, name: 'Suggested: ' + SITES[westmost[0]].area + ' – ' + SITES[westmost[westmost.length - 1]].area, count: lost.length, sites: lost, areas: areas, sig: sig, since: Math.min.apply(null, t0s) };
  }
  function activeTasks(s) { return s.tasks.filter(function (k) { return k.status === 'EN_ROUTE' || k.status === 'CONNECTED'; }); }
  var planCache = { s: null, t: null, rows: null };
  function plan(s, t) {
    if (planCache.s === s && Math.abs(planCache.t - t) < 0.05) return planCache.rows;
    var rows = planRaw(s, t);
    planCache = { s: s, t: t, rows: rows };
    return rows;
  }
  function planRaw(s, t) {
    if (!s.disaster.on) return [];
    var act = activeTasks(s), busy = {}, served = {};
    act.forEach(function (k) { busy[k.res] = true; served[k.site] = true; });
    var cands = Object.keys(SITES).filter(function (id) {
      var a = s.assets[id];
      if (a.grid || served[id] || !inRegion(s, SITES[id])) return false;
      var p = power(s, id, t, true);
      return p.down || p.left < 360;
    }).map(function (id) {
      var p = power(s, id, t, true), sc = scoreOf(s, id, t);
      return { site: id, score: sc.total, prio: sc.prio, left: p.left, down: p.down };
    }).sort(function (x, y) { return y.score - x.score || x.left - y.left; });
    var free = RESOURCES.filter(function (r) { return !busy[r.id]; });
    var rows = [];
    cands.forEach(function (c) {
      var site = SITES[c.site], best = null, anyRoute = false;
      var pref = s.overrides[c.site];
      free.forEach(function (r) {
        if (pref && pref !== r.id) return;
        var path = dijkstra(s, s.resNode[r.id], site.node);
        if (!path) return;
        anyRoute = true;
        var tm = travelMin(path, r.speed);
        var feasible = c.down || tm + 15 <= c.left;
        if (feasible && (!best || tm < best.tm)) best = { r: r, tm: tm, path: path };
      });
      if (!anyRoute) anyRoute = RESOURCES.some(function (r) { return !!dijkstra(s, s.resNode[r.id], site.node); });
      if (best) {
        free = free.filter(function (r) { return r.id !== best.r.id; });
        rows.push({ kind: 'PLAN', site: c.site, score: c.score, prio: c.prio, left: c.left, down: c.down, res: best.r.id, eta: best.tm, path: best.path, reason: reasonFor(c, best.tm) });
      } else if (!free.length && anyRoute) {
        rows.push({ kind: 'QUEUED', site: c.site, score: c.score, prio: c.prio, left: c.left, down: c.down, reason: 'Waits for the next free resource' });
      } else {
        var r2 = site.kind === 'tower' ? rerouteOptions(s, c.site, t) : [], rr = s.reroutes[c.site];
        var tail = site.kind !== 'tower' ? '' : rr ? '; coverage re-routed to ' + rr.to.map(function (o) { return o.id; }).join(', ') : r2.length ? ' → re-route to ' + r2.map(function (o) { return o.id; }).join(', ') : ' → no neighbour can take over';
        rows.push({ kind: 'CANNOT_SAVE', site: c.site, score: c.score, prio: c.prio, left: c.left, down: c.down, unreachable: !anyRoute,
          reason: (anyRoute ? 'No free resource can arrive before backup runs out' : 'No open road to the site') + tail });
      }
    });
    return rows;
  }
  function reasonFor(c, tm) {
    var fac = servedFacilities(c.site), d = SITES[c.site];
    var what = fac.length ? 'Serves ' + fac.map(function (f) { return f.type === 'HOSPITAL' ? 'a hospital' : f.type === 'POLICE' ? 'a police station' : 'a relief camp'; }).join(' and ')
      : (d.kind === 'tower' ? d.subs.toLocaleString('en-IN') + ' subscribers' : d.customers + ' broadband customers');
    if (c.down) return what + '; site is down, nearest free resource';
    return what + '; arrives with ' + fmtLeft(c.left - tm) + ' to spare';
  }
  // A neighbour can take over only if it is Healthy (good signal, not congested) and stays at or below 90% load
  function rerouteOptions(s, id, t) {
    var d = SITES[id];
    return TOWERS.filter(function (o) { return o.id !== id && status(s, o.id, t) === 'Healthy' && dist([o.x, o.y], [d.x, d.y]) <= o.r; }).map(function (o) {
      var used = o.subs + (s.assets[o.id].extraUsers || 0) + (s.assets[o.id].crowd || 0);
      var spare = Math.max(0, Math.floor(o.maxUsers * RULES.congested / 100) - used);
      return { id: o.id, km: dist([o.x, o.y], [d.x, d.y]) * KM_PER_UNIT, spare: spare, spareFrac: spare / o.maxUsers };
    }).filter(function (o) { return o.spare > 0; });
  }
  function needsReroute(s, id, t) {
    if (SITES[id].kind !== 'tower' || s.reroutes[id]) return false;
    var st = status(s, id, t);
    if (st === 'Down' || st === 'Unknown') return true;
    return plan(s, t).some(function (r) { return r.site === id && r.kind === 'CANNOT_SAVE'; });
  }
  function resourcePos(s, r, t) {
    var k = activeTasks(s).filter(function (x) { return x.res === r.id; })[0];
    if (k && k.status === 'CONNECTED') { var site = SITES[k.site]; return { x: site.x + 12, y: site.y - 12, task: k }; }
    if (k && k.status === 'EN_ROUTE') {
      var f = Math.min(1, Math.max(0, (t - k.departAt) / Math.max(0.01, k.eta - k.departAt)));
      var pts = k.path.map(function (n) { return NODES[n]; }), total = 0, legs = [];
      for (var i = 1; i < pts.length; i++) { var L = dist(pts[i - 1], pts[i]); legs.push(L); total += L; }
      var target = f * total, acc = 0;
      for (var j = 0; j < legs.length; j++) {
        if (acc + legs[j] >= target) { var u = legs[j] ? (target - acc) / legs[j] : 0; return { x: pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, y: pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u, task: k, nodeIdx: j }; }
        acc += legs[j];
      }
      var last = pts[pts.length - 1];
      return { x: last[0], y: last[1], task: k, nodeIdx: pts.length - 1 };
    }
    var n = NODES[s.resNode[r.id]];
    return { x: n[0], y: n[1], task: null };
  }

  /* =========================================================
     7. Tickets
     ========================================================= */
  function openTicket(s, asset, fault) { return s.tickets.filter(function (k) { return k.asset === asset && k.fault === fault && k.status !== 'CLOSED'; })[0]; }
  function ticketById(s, id) { return s.tickets.filter(function (k) { return k.id === id; })[0]; }
  function newTicket(s, t, o) {
    var k = { id: 'TKT-' + pad(s.seq.ticket++, 4), type: o.type, asset: o.asset, fault: o.fault, status: 'OPEN', source: o.source || 'Auto', assignee: null, parent: o.parent || null,
      createdAt: t, resolvedAt: null, verifyStart: null, closedAt: null, escalated: false, notified: false, note: o.note || '', activity: [] };
    k.activity.push({ t: t, who: o.who || 'System', text: o.created || 'Ticket created' });
    s.tickets.push(k);
    return k;
  }
  function act(k, t, who, text) { k.activity.push({ t: t, who: who, text: text }); }
  function ticketTitle(s, k, t) {
    switch (k.fault) {
      case 'POWER': {
        var p = power(s, k.asset, t, true);
        if (power(s, k.asset, t).down) return 'Down · no power';
        if (s.assets[k.asset].grid) return 'Grid power restored';
        return 'On ' + p.source.toLowerCase() + ' · ' + fmtLeft(p.left) + ' left';
      }
      case 'UPLINK': return 'Uplink down · 50 routers unknown';
      case 'HEARTBEAT': return 'Heartbeat lost · values estimated';
      case 'SIGNAL': { var sg = signal(s, k.asset, t); return (sg != null && sg < RULES.noSignal ? 'No usable signal · ' : sg != null && sg < RULES.lowSignal ? 'Low signal · ' : 'Signal recovering · ') + fmtDbm(sg); }
      case 'LATENCY': return 'High latency · ' + s.assets[k.asset].latency + ' ms';
      case 'ROUTER': return 'Router offline · single customer';
      case 'WEAK': return 'Weak optical signal · −28.4 dBm (limit −27)';
      case 'UNREACHABLE': return 'Site unreachable · ' + (k.note || 'road blocked');
      case 'CUSTOMER': { var n = s.complaints.filter(function (c) { return c.ticket === k.id; }).length; return 'Customer reports (' + n + ') · ' + (k.note || 'no fault found yet'); }
      case 'EMERGENCY': return 'Emergency: ' + (k.note || 'no network') + ' · ' + (facility(k.facility) ? facility(k.facility).name : '');
    }
    return k.fault;
  }
  function ticketScore(s, k, t) {
    if (k.fault === 'ROUTER' || k.fault === 'WEAK') return scoreOf(s, k.asset, t, k.fault);
    if (k.fault === 'EMERGENCY') return { total: 100, prio: 'P1', parts: [['Emergency organisation report', 100]] };
    if (k.fault === 'CUSTOMER') return { total: 0, prio: 'P3', parts: [['Customer reports, no confirmed fault', 0]] };
    if (k.fault === 'UNREACHABLE') { var p = k.parent ? ticketById(s, k.parent) : null; return p ? ticketScore(s, p, t) : { total: 0, prio: 'P3', parts: [] }; }
    var sc = scoreOf(s, k.asset, t, ['POWER', 'UPLINK', 'SIGNAL', 'LATENCY'].indexOf(k.fault) >= 0 ? k.fault : null);
    if (k.escalated && sc.prio !== 'P1') sc = { total: sc.total, prio: sc.prio === 'P3' ? 'P2' : 'P1', parts: sc.parts.concat([['Escalated by NOC', 0]]) };
    return sc;
  }
  function slaLeft(s, k, t) { var sc = ticketScore(s, k, t); return SLA_MIN[sc.prio] - (t - k.createdAt); }
  function verifyOk(s, k, t) {
    var a = s.assets[k.asset];
    switch (k.fault) {
      case 'UPLINK': return a.fault !== 'FIBER_CUT' && status(s, k.asset, t) !== 'Down';
      case 'ROUTER': return s.routersOff[k.asset] == null;
      case 'WEAK': return s.routersWeak[k.asset] == null;
      case 'HEARTBEAT': return !a.silent;
      case 'SIGNAL': { var sg = signal(s, k.asset, t); return !a.sigFault && sg != null && sg >= RULES.lowSignal; }
      case 'LATENCY': return a.latency <= RULES.highLatency;
      case 'POWER': { var st = status(s, k.asset, t); return !power(s, k.asset, t).down && (a.grid || power(s, k.asset, t).left >= 60) && st !== 'Unknown'; }
    }
    return true;
  }
  function requiredSkill(k) { return SKILL_FOR[k.fault] || null; }
  function engineerJob(s, eid) { return s.tickets.filter(function (k) { return k.assignee === eid && (k.status === 'ASSIGNED' || k.status === 'IN_PROGRESS'); })[0]; }

  /* =========================================================
     8. Leader tick: the one open window that advances the world
     ========================================================= */
  function isLeader() {
    var L = null, ts = Date.now();
    try { L = JSON.parse(localStorage.getItem(LEADER_KEY) || 'null'); } catch (e) { L = null; }
    if (!L || L.tab === TAB || ts - L.ts > 3000) { localStorage.setItem(LEADER_KEY, JSON.stringify({ tab: TAB, ts: ts })); return true; }
    return false;
  }
  function flag(s, key, on) { if (on && !s.flags[key]) { s.flags[key] = true; return true; } if (!on) delete s.flags[key]; return false; }
  function reconcile(s, t) {
    // a) arrivals of trucks and generators
    s.tasks.forEach(function (k) {
      if (k.status !== 'EN_ROUTE' || t < k.eta) return;
      k.status = 'CONNECTED'; k.arrivedAt = k.eta;
      var a = s.assets[k.site];
      s.resNode[k.res] = SITES[k.site].node;
      if (!a.grid) { var p = power(s, k.site, k.eta); a.t0 = k.eta; a.batt = p.batt; a.fuel = p.fuel + 100; a.gen = true; a.manual = null; }
      alert(s, k.eta, 'Info', k.res + ' connected at ' + k.site + '; site powered for about ' + fmtLeft(power(s, k.site, t).left));
      var pk = openTicket(s, k.site, 'POWER'); if (pk) act(pk, k.eta, k.res, 'Arrived and connected backup power');
    });
    // b) status changes, early warnings and suggestions → alerts
    Object.keys(SITES).forEach(function (id) {
      var d = SITES[id], st = status(s, id, t), last = s.last[id] || 'Healthy', a = s.assets[id];
      if (st !== last) {
        var p = power(s, id, t, true), why = reasons(s, id, t).join(', ');
        if (st === 'Down') alert(s, t, 'Critical', id + ' is down: ' + (why || 'no service').toLowerCase());
        else if (st === 'Unknown') alert(s, t, 'Critical', id + ' heartbeat lost; values now estimated');
        else if (st === 'Degraded' && last === 'Healthy') alert(s, t, 'Warning', id + ' degraded: ' + why.toLowerCase() + (!a.grid ? ' · ' + fmtLeft(p.left) + ' left' : ''));
        else if (st === 'Healthy') alert(s, t, 'Info', id + ' back to normal');
        else if (st === 'Degraded') alert(s, t, 'Info', id + ' back on air (' + why.toLowerCase() + ')');
        s.last[id] = st;
      }
      if (st === 'Degraded' && !a.grid) {
        var left = power(s, id, t, true).left;
        if (flag(s, 'u45:' + id, left < 45)) alert(s, t, 'Critical', id + ' under 45 min of backup power');
      } else flag(s, 'u45:' + id, false);
      if (d.kind === 'tower') {
        var tr = signalTrend(s, id, t);
        if (tr && tr.toLow > 0 && tr.toLow <= RULES.warnAheadMin) { if (flag(s, 'sigwarn:' + id, true)) alert(s, t, 'Warning', 'Early warning: ' + id + ' signal falling ' + (tr.rate * 10).toFixed(0) + ' dB per 10 min; reaches −100 dBm in about ' + fmtLeft(tr.toLow), 'tower-detail.html?id=' + id); }
        else if (!a.sigFault) flag(s, 'sigwarn:' + id, false);
        if (flag(s, 'cong:' + id, loadPct(s, id) > RULES.congested)) alert(s, t, 'Warning', id + ' congested: ' + loadPct(s, id) + '% load; not offered as a re-route backup', 'tower-detail.html?id=' + id);
        var need = needsReroute(s, id, t);
        if (flag(s, 'rr:' + id, need)) {
          var opts = rerouteOptions(s, id, t);
          alert(s, t, 'Critical', opts.length ? 'Re-route suggested: ' + id + ' → ' + opts.map(function (o) { return o.id; }).join(', ') : id + ' cannot be re-routed: no healthy neighbour with spare capacity in range', 'tower-detail.html?id=' + id);
        }
      }
    });
    var sug = suggestRegion(s, t);
    if (sug && flag(s, 'sug:' + sug.sig, true)) alert(s, t, 'Critical', 'Possible disaster region: ' + sug.count + ' sites lost grid power within 15 min (' + sug.areas.slice(0, 4).join(', ') + (sug.areas.length > 4 ? '…' : '') + ')', 'disaster.html');
    // c) one ticket per asset fault (create / auto-close)
    Object.keys(SITES).forEach(function (id) {
      var d = SITES[id], a = s.assets[id];
      var powerIssue = !a.grid || power(s, id, t).down;
      var pk = openTicket(s, id, 'POWER');
      if (powerIssue && !pk) newTicket(s, t, { type: d.kind === 'tower' ? 'Tower' : 'Fiber node', asset: id, fault: 'POWER', created: 'Ticket auto-created: grid power lost (mains failure alarm)' });
      if (!powerIssue && pk && pk.status !== 'VERIFYING') { pk.status = 'CLOSED'; pk.closedAt = t; act(pk, t, 'System', 'Grid power restored; ticket closed'); }
      if (d.kind === 'node' && a.fault === 'FIBER_CUT' && !openTicket(s, id, 'UPLINK')) newTicket(s, t, { type: 'Fiber node', asset: id, fault: 'UPLINK', created: 'Ticket auto-created: uplink lost, 50 routers set to Unknown' });
      if (d.kind === 'node' && a.latency > RULES.highLatency && !openTicket(s, id, 'LATENCY')) newTicket(s, t, { type: 'Fiber node', asset: id, fault: 'LATENCY', created: 'Ticket auto-created: latency above 150 ms' });
      if (d.kind === 'tower' && a.silent && !openTicket(s, id, 'HEARTBEAT')) newTicket(s, t, { type: 'Tower', asset: id, fault: 'HEARTBEAT', created: 'Ticket auto-created: no heartbeat for 3 ticks' });
      if (d.kind === 'tower') { var sg = signal(s, id, t); if (sg != null && sg < RULES.lowSignal && !openTicket(s, id, 'SIGNAL')) newTicket(s, t, { type: 'Tower', asset: id, fault: 'SIGNAL', created: 'Ticket auto-created: signal below −100 dBm' }); }
    });
    Object.keys(s.routersOff).forEach(function (rid) {
      var r = routerById(rid);
      if (status(s, r.node, t) !== 'Down' && !openTicket(s, rid, 'ROUTER')) newTicket(s, t, { type: 'Router', asset: rid, fault: 'ROUTER', created: 'Ticket auto-created: router offline while its node is healthy' });
    });
    Object.keys(s.routersWeak).forEach(function (rid) {
      var r = routerById(rid);
      if (status(s, r.node, t) !== 'Down' && !openTicket(s, rid, 'WEAK')) newTicket(s, t, { type: 'Router', asset: rid, fault: 'WEAK', created: 'Ticket auto-created: optical power below −27 dBm' });
    });
    // d) verification: closes after 10 healthy minutes, or reopens
    s.tickets.forEach(function (k) {
      if (k.status !== 'VERIFYING') return;
      if (!verifyOk(s, k, t)) { k.status = 'REOPENED'; act(k, t, 'System', 'Verification failed: asset still unhealthy; ticket reopened'); alert(s, t, 'Warning', k.id + ' reopened: repair did not hold', 'ticket-detail.html?id=' + k.id); return; }
      if (t - k.verifyStart >= 10) {
        k.status = 'CLOSED'; k.closedAt = t; act(k, t, 'System', 'Verified: healthy for 10 minutes; ticket closed');
        s.tickets.forEach(function (c) { if (c.parent === k.id && c.status !== 'CLOSED') { c.status = 'CLOSED'; c.closedAt = t; act(c, t, 'System', 'Closed with parent ' + k.id); } });
        s.complaints.forEach(function (c) { if (c.ticket === k.id) c.status = 'Resolved'; });
        alert(s, t, 'Info', k.id + ' verified and closed');
      }
    });
    // e) simulated customer complaints from areas with an outage
    s.tickets.forEach(function (k) {
      if (k.status === 'CLOSED' || (k.fault !== 'UPLINK' && k.fault !== 'POWER' && k.fault !== 'SIGNAL')) return;
      var pw = power(s, k.asset, t);
      var since = k.fault === 'UPLINK' ? s.assets[k.asset].faultAt : k.fault === 'SIGNAL' ? downSince(s, k.asset, t) : (pw.down ? pw.downAt : null);
      if (since == null) return;
      var d = SITES[k.asset], capN = d.kind === 'node' ? 37 : 9;
      var target = Math.min(capN, Math.floor((t - since) / (d.kind === 'node' ? 1.2 : 2.5)));
      var have = s.gen[k.id] || 0;
      for (var i = have; i < target; i++) {
        var ang = i * 2.399, rad = 8 + (i % 5) * 4;
        var gx = Math.round((d.x + Math.cos(ang) * rad) / 12.5) * 12.5, gy = Math.round((d.y + Math.sin(ang) * rad) / 12.5) * 12.5;
        var rtr = d.kind === 'node' ? ROUTERS.filter(function (r) { return r.node === d.id; })[(i * 7) % 50] : null;
        s.complaints.push({ ref: 'LL-' + (1000 + s.complaints.length).toString(36).toUpperCase() + 'S', service: d.kind === 'node' ? 'WIFI' : 'MOBILE', gx: gx, gy: gy,
          tower: d.kind === 'tower' ? d.id : null, node: d.kind === 'node' ? d.id : null, account: rtr ? rtr.account.slice(0, 4) + '••••' + rtr.account.slice(-4) : null,
          issue: d.kind === 'node' ? 'No internet' : 'No signal', place: 'Home', people: '1', note: '', at: since + i * (d.kind === 'node' ? 1.2 : 2.5), ticket: k.id, status: 'Linked to outage', simulated: true });
      }
      s.gen[k.id] = Math.max(have, target);
    });
    // f) customer-reported outage cluster: 5 or more reports in 15 minutes with no known fault
    TOWERS.forEach(function (tw) {
      var recent = s.complaints.filter(function (c) { return c.tower === tw.id && !c.simulated && t - c.at <= 15; });
      var known = openTicket(s, tw.id, 'POWER') || openTicket(s, tw.id, 'HEARTBEAT') || openTicket(s, tw.id, 'SIGNAL');
      if (recent.length >= 5 && !known && !s.cluster[tw.id]) { s.cluster[tw.id] = t; alert(s, t, 'Critical', 'Customer-reported outage near ' + tw.id + ' (' + recent.length + ' reports in 15 min)'); }
    });
  }
  function leaderTick() { if (isLeader()) mutate(reconcile); else load(); }

  /* =========================================================
     9. Actions (each saves to localStorage)
     ========================================================= */
  var A = {};
  A.reset = function () { var s = freshState(); save(s); toast('Demo reset: calm city'); };
  A.setSpeed = function (v) { mutate(function (s) { setClock(s, now(s), v); }); };
  // Simulator: a cyclone cuts grid power inside the landfall box (towers then raise mains-failure alarms)
  A.storm = function () {
    var n = 0;
    mutate(function (s, t) {
      if (s.storm.on) return;
      s.storm = { on: true, since: t };
      Object.keys(SITES).forEach(function (id) {
        var d = SITES[id], a = s.assets[id];
        if (inStorm(d)) { a.grid = false; a.lostAt = t; a.t0 = t; a.batt = d.batt; a.fuel = d.fuel; a.gen = d.gen; a.manual = null; n++; }
      });
    });
    toast(n ? 'Simulator: cyclone hits; ' + n + ' sites lost grid power' : 'The cyclone has already hit');
  };
  // Simulator: storm passes, grid comes back everywhere
  A.gridRestore = function () {
    mutate(function (s, t) {
      s.storm = { on: false, since: null };
      Object.keys(SITES).forEach(function (id) { var d = SITES[id], a = s.assets[id]; a.grid = true; a.lostAt = null; a.t0 = t; a.batt = d.batt; a.fuel = d.fuel; a.gen = d.gen; a.manual = null; });
      s.tasks.forEach(function (k) { if (k.status === 'EN_ROUTE' || k.status === 'CONNECTED') k.status = 'DONE'; });
      RESOURCES.forEach(function (r) { s.resNode[r.id] = r.home; });
      Object.keys(s.reroutes).forEach(function (id) { rollbackIn(s, id, t); });
      alert(s, t, 'Info', 'Grid power restored across the city (storm passed)');
    });
    toast('Simulator: grid power restored');
  };
  // NOC decision: Disaster Mode for a region (drawn, preset or suggested)
  A.disasterOn = function (region) {
    var name = '';
    mutate(function (s, t) {
      var r = region || suggestRegion(s, t) || PRESETS[0];
      r = { x: r.x, y: r.y, w: r.w, h: r.h, name: (r.name || 'Custom region').replace(/^Suggested: /, '') };
      var was = s.disaster.on;
      s.disaster = { on: true, since: was ? s.disaster.since : t, region: r };
      name = r.name;
      var inside = Object.keys(SITES).filter(function (id) { return inRect(r, SITES[id]); });
      alert(s, t, was ? 'Info' : 'Critical', (was ? 'Disaster region changed to ' : 'Disaster Mode on for ') + r.name + ' (' + inside.length + ' sites); dispatch planning and escalation active', 'disaster.html');
    });
    toast('Disaster Mode on: ' + name);
  };
  A.disasterOff = function () {
    mutate(function (s, t) {
      if (!s.disaster.on) return;
      s.disaster = { on: false, since: null, region: null };
      alert(s, t, 'Info', 'Disaster Mode off: dispatch planning paused (trucks already out keep going)');
    });
    toast('Disaster Mode off');
  };
  A.dismissSuggestion = function () { mutate(function (s, t) { var sg = suggestRegion(s, t); if (sg) s.dismissed = sg.sig; }); };
  A.approve = function (siteId) {
    mutate(function (s, t) {
      var row = plan(s, t).filter(function (r) { return r.site === siteId && r.kind === 'PLAN'; })[0];
      if (!row) return;
      s.tasks.push({ id: 'TSK-' + pad(s.seq.task++, 3), res: row.res, site: row.site, status: 'EN_ROUTE', departAt: t, eta: t + row.eta, path: row.path.nodes, segs: row.path.segs, reason: row.reason });
      delete s.overrides[siteId];
      alert(s, t, 'Info', row.res + ' dispatched to ' + row.site + ' (ETA ' + fmtLeft(row.eta) + ')');
      var pk = openTicket(s, row.site, 'POWER'); if (pk) act(pk, t, 'NOC operator', 'Dispatch approved: ' + row.res + ', ETA ' + fmtLeft(row.eta));
    });
  };
  A.approveAll = function () {
    var n = 0;
    for (var i = 0; i < 12; i++) { var s0 = load(); var row = plan(s0, now(s0)).filter(function (r) { return r.kind === 'PLAN'; })[0]; if (!row) break; A.approve(row.site); n++; }
    toast(n ? n + ' dispatch task(s) approved' : (load().disaster.on ? 'Nothing to approve' : 'Turn on Disaster Mode first'));
  };
  A.override = function (siteId, resId) { mutate(function (s) { if (resId) s.overrides[siteId] = resId; else delete s.overrides[siteId]; }); };
  A.toggleRoad = function (segId) {
    var blocked;
    mutate(function (s, t) {
      if (s.blocked[segId]) { delete s.blocked[segId]; blocked = false; alert(s, t, 'Info', roadName(segId) + ' cleared'); return; }
      s.blocked[segId] = true; blocked = true;
      alert(s, t, 'Warning', roadName(segId) + ' flooded; routes re-planned');
      replanAround(s, t, segId);
    });
    toast(roadName(segId) + (blocked ? ' marked flooded: plan updated' : ' cleared'));
  };
  function replanAround(s, t, segId) {
    s.tasks.forEach(function (k) {
      if (k.status !== 'EN_ROUTE' || k.segs.indexOf(segId) < 0) return;
      var r = RESOURCES.filter(function (x) { return x.id === k.res; })[0];
      var pos = resourcePos(s, r, t), fromNode = k.path[pos.nodeIdx || 0];
      var p = dijkstra(s, fromNode, SITES[k.site].node);
      if (!p) {
        k.status = 'CANCELLED'; s.resNode[k.res] = fromNode;
        alert(s, t, 'Critical', k.res + ' cannot reach ' + k.site + ': no open road; task cancelled', 'disaster.html');
        var pk = openTicket(s, k.site, 'POWER'); if (pk) act(pk, t, 'System', k.res + ' cannot reach the site (road flooded); dispatch cancelled');
      } else {
        var tm = travelMin(p, r.speed);
        k.path = p.nodes; k.segs = p.segs; k.departAt = t; k.eta = t + tm;
        alert(s, t, 'Info', k.res + ' re-routed to ' + k.site + '; new ETA ' + fmtLeft(tm));
      }
    });
  }
  function roadName(segId) { var g = SEGS.filter(function (x) { return x.id === segId; })[0]; return g ? g.name : segId; }
  A.applyReroute = function (towerId, toIds) {
    mutate(function (s, t) {
      var d = SITES[towerId], opts = rerouteOptions(s, towerId, t).filter(function (o) { return toIds.indexOf(o.id) >= 0; });
      if (!opts.length) return;
      var spare = 0; opts.forEach(function (o) { spare += o.spare; });
      var moved = Math.min(d.subs, spare), pct = Math.round(moved / d.subs * 100), left = moved;
      opts.forEach(function (o) { var take = Math.min(o.spare, Math.ceil(moved * o.spare / spare)); take = Math.min(take, left); left -= take; s.assets[o.id].extraUsers = (s.assets[o.id].extraUsers || 0) + take; o.take = take; });
      s.reroutes[towerId] = { to: opts.map(function (o) { return { id: o.id, users: o.take }; }), pct: pct, at: t };
      alert(s, t, 'Info', 'Coverage re-routed ' + towerId + ' → ' + opts.map(function (o) { return o.id; }).join(', ') + ' (' + pct + '% of subscribers)');
      var pk = openTicket(s, towerId, 'POWER') || openTicket(s, towerId, 'HEARTBEAT') || openTicket(s, towerId, 'SIGNAL'); if (pk) act(pk, t, 'NOC operator', 'Coverage re-routed to ' + opts.map(function (o) { return o.id; }).join(', '));
    });
  };
  function rollbackIn(s, towerId, t) {
    var rr = s.reroutes[towerId]; if (!rr) return;
    rr.to.forEach(function (o) { s.assets[o.id].extraUsers = Math.max(0, (s.assets[o.id].extraUsers || 0) - o.users); });
    delete s.reroutes[towerId];
    alert(s, t, 'Info', 'Re-route rolled back for ' + towerId);
  }
  A.rollbackReroute = function (towerId) { mutate(function (s, t) { rollbackIn(s, towerId, t); }); };
  // Simulator faults
  A.fiberCut = function (nodeId) { nodeId = nodeId || 'AGG-01'; mutate(function (s, t) { var a = s.assets[nodeId]; if (a.fault) return; a.fault = 'FIBER_CUT'; a.faultAt = t; }); toast('Simulator: fiber cut on ' + nodeId); };
  A.silent = function (towerId) { towerId = towerId || 'TWR-15'; mutate(function (s, t) { var a = s.assets[towerId]; if (a.silent) return; a.silent = true; a.silentAt = t; }); toast('Simulator: ' + towerId + ' stopped sending heartbeats'); };
  A.signalDegrade = function (towerId, rate) { towerId = towerId || 'TWR-05'; mutate(function (s, t) { var a = s.assets[towerId]; if (a.sigFault) return; a.sigFault = { t0: t, rate: rate || 0.8 }; }); toast('Simulator: ' + towerId + ' signal starts falling (antenna moved by wind)'); };
  A.overload = function (towerId, users) { towerId = towerId || 'TWR-04'; mutate(function (s, t) { s.assets[towerId].crowd = (s.assets[towerId].crowd || 0) + (users || 1800); alert(s, t, 'Info', 'Crowd at a relief point near ' + towerId + ' (+' + (users || 1800).toLocaleString('en-IN') + ' users)'); }); toast('Simulator: crowd near ' + towerId); };
  A.latency = function (nodeId, ms) { nodeId = nodeId || 'AGG-02'; mutate(function (s) { s.assets[nodeId].latency = ms || 180; }); toast('Simulator: ' + nodeId + ' latency ' + (ms || 180) + ' ms'); };
  A.routerOff = function (rid) { rid = rid || 'RTR-0412'; mutate(function (s, t) { if (s.routersOff[rid] == null) s.routersOff[rid] = t; }); toast('Simulator: ' + rid + ' went offline'); };
  A.routerWeak = function (rid) { rid = rid || 'RTR-0207'; mutate(function (s, t) { if (s.routersWeak[rid] == null) s.routersWeak[rid] = t; }); toast('Simulator: ' + rid + ' optical signal weak'); };
  A.toggleFake = function () { var v; mutate(function (s) { s.fakeFix = !s.fakeFix; v = s.fakeFix; }); toast(v ? 'The next repair will be a fake fix' : 'Fake fix off'); };
  // Tickets and field work
  A.assign = function (ticketId, eid, who) {
    var msg = '';
    mutate(function (s, t) {
      var k = ticketById(s, ticketId); if (!k) return;
      if (k.assignee && k.assignee !== eid && (k.status === 'ASSIGNED' || k.status === 'IN_PROGRESS')) { msg = 'Already assigned to ' + engName(k.assignee); return; }
      var job = engineerJob(s, eid);
      if (job && job.id !== ticketId) { msg = engName(eid) + ' already has an active job (' + job.id + ')'; return; }
      k.assignee = eid; k.status = 'ASSIGNED';
      act(k, t, who || 'NOC operator', (who ? 'Claimed by ' : 'Assigned to ') + engName(eid));
      msg = 'Assigned to ' + engName(eid);
    });
    toast(msg);
    return msg;
  };
  A.reached = function (ticketId) { mutate(function (s, t) { var k = ticketById(s, ticketId); if (!k) return; k.status = 'IN_PROGRESS'; var site = siteOfTicket(k); if (site) s.engNode[k.assignee] = site.node; act(k, t, engName(k.assignee), 'Reached site'); }); toast('Status: in progress'); };
  A.cantReach = function (ticketId, reason, where, note) {
    var msg = '';
    mutate(function (s, t) {
      var k = ticketById(s, ticketId); if (!k) return;
      var site = siteOfTicket(k);
      var from = s.engNode[k.assignee], p = site ? dijkstra(s, from, site.node) : null, seg = p && p.segs.length ? p.segs[p.segs.length - 1] : null;
      if (seg && !s.blocked[seg]) { s.blocked[seg] = true; replanAround(s, t, seg); }
      alert(s, t, 'Warning', engName(k.assignee) + ' cannot reach ' + k.asset + ': ' + (seg ? roadName(seg) + ' · ' : '') + reason.toLowerCase(), 'ticket-detail.html?id=' + k.id, 'engineer');
      var child = newTicket(s, t, { type: k.type, asset: k.asset, fault: 'UNREACHABLE', source: 'Engineer', parent: k.id, who: engName(k.assignee), note: reason + (where ? ' at ' + where : ''), created: 'Site unreachable reported from the field engineer workspace' + (note ? ': ' + mask(note) : '') });
      act(k, t, engName(k.assignee), 'Cannot reach site (' + reason + '); child ticket ' + child.id + '; job released');
      k.assignee = null; k.status = 'OPEN';
      msg = 'Sent to NOC: ' + child.id + ' created' + (seg ? ', ' + roadName(seg) + ' marked blocked' : '');
    });
    toast(msg);
  };
  A.resolve = function (ticketId, who, note) {
    mutate(function (s, t) {
      var k = ticketById(s, ticketId); if (!k) return;
      var a = s.assets[k.asset], fake = s.fakeFix;
      if (!fake) {
        if (k.fault === 'UPLINK') { a.fault = null; a.faultAt = null; }
        if (k.fault === 'ROUTER') delete s.routersOff[k.asset];
        if (k.fault === 'WEAK') delete s.routersWeak[k.asset];
        if (k.fault === 'HEARTBEAT') { a.silent = false; a.silentAt = null; a.manual = null; }
        if (k.fault === 'SIGNAL') a.sigFault = null;
        if (k.fault === 'LATENCY') a.latency = SITES[k.asset].latency;
        if (k.fault === 'POWER' && !a.grid) { var p = power(s, k.asset, t); a.t0 = t; a.batt = p.batt; a.fuel = p.fuel + 60; a.gen = true; a.manual = null; }
      }
      s.fakeFix = false;
      k.status = 'VERIFYING'; k.resolvedAt = t; k.verifyStart = t;
      act(k, t, who || engName(k.assignee) || 'NOC operator', 'Marked resolved' + (note ? ': ' + mask(note) : '') + (fake ? ' (demo: fake fix)' : ''));
      act(k, t, 'System', 'Verification started: watching the asset for 10 minutes');
    });
    toast('Resolved: verification running for 10 simulated minutes');
  };
  A.reopen = function (ticketId) { mutate(function (s, t) { var k = ticketById(s, ticketId); if (!k) return; k.status = 'REOPENED'; act(k, t, 'NOC operator', 'Reopened manually'); }); };
  A.escalate = function (ticketId) { mutate(function (s, t) { var k = ticketById(s, ticketId); if (!k) return; k.escalated = true; act(k, t, 'NOC operator', 'Escalated'); alert(s, t, 'Warning', ticketId + ' escalated by NOC'); }); toast('Escalated'); };
  A.note = function (ticketId, text, who, notify) {
    mutate(function (s, t) { var k = ticketById(s, ticketId); if (!k) return; act(k, t, who || 'NOC operator', mask(text)); if (notify) { k.notified = true; act(k, t, 'NOC operator', 'Affected customers notified: outage notice shown in the portal'); } });
  };
  A.notify = function (ticketId) { A.note(ticketId, 'Outage notice posted', 'NOC operator', true); toast('Customers notified'); };
  A.manualReading = function (towerId, battPctIn, fuelL, who) {
    mutate(function (s, t) {
      var d = SITES[towerId], a = s.assets[towerId];
      a.manual = { t: t, batt: Math.max(0, Math.min(1, battPctIn / 100)) * d.batt, fuel: Math.max(0, fuelL) };
      var k = openTicket(s, towerId, 'HEARTBEAT') || openTicket(s, towerId, 'POWER');
      if (k) act(k, t, who || 'Field engineer', 'Manual reading: battery ' + battPctIn + '%, fuel ' + fuelL + ' L; replaces the estimate');
    });
    toast('Reading saved: estimate updated');
  };
  A.complaint = function (c) {
    var out = {};
    mutate(function (s, t) {
      var parent = null, tower = null, node = null, r = null;
      if (c.service === 'MOBILE') {
        tower = servingTower(c.x, c.y);
        var st = status(s, tower.id, t);
        if (st === 'Down' || st === 'Unknown' || s.reroutes[tower.id]) parent = openTicket(s, tower.id, 'POWER') || openTicket(s, tower.id, 'HEARTBEAT') || openTicket(s, tower.id, 'SIGNAL');
        else if (openTicket(s, tower.id, 'SIGNAL')) parent = openTicket(s, tower.id, 'SIGNAL');
      } else {
        r = routerByAccount(c.account); if (!r) { out.error = 'Account number not found'; return; }
        node = r.node;
        if (status(s, node, t) === 'Down') parent = openTicket(s, node, 'UPLINK') || openTicket(s, node, 'POWER');
        else if (s.routersOff[r.id] != null) parent = openTicket(s, r.id, 'ROUTER');
        else if (s.routersWeak[r.id] != null) parent = openTicket(s, r.id, 'WEAK');
        else if (openTicket(s, node, 'LATENCY')) parent = openTicket(s, node, 'LATENCY');
      }
      var key = tower ? tower.id : r.id;
      if (!parent) {
        parent = s.tickets.filter(function (k) { return k.fault === 'CUSTOMER' && k.asset === key && k.status !== 'CLOSED'; })[0];
        if (!parent) parent = newTicket(s, t, { type: 'Complaint', asset: key, fault: 'CUSTOMER', source: 'Customer', note: c.issue, created: 'Created from a customer report (no known fault)' });
      }
      var ref = 'LL-' + Math.random().toString(36).slice(2, 6).toUpperCase();
      s.complaints.push({ ref: ref, service: c.service, gx: c.x == null ? null : Math.round(c.x / 12.5) * 12.5, gy: c.y == null ? null : Math.round(c.y / 12.5) * 12.5,
        tower: tower ? tower.id : null, node: node, account: r ? r.account.slice(0, 4) + '••••' + r.account.slice(-4) : null, issue: c.issue, place: c.place || '', people: c.people || '', note: mask(c.note), at: t, ticket: parent.id, status: 'Received', simulated: false });
      act(parent, t, 'Customer portal', 'Customer report ' + ref + ': ' + c.issue);
      var where = tower ? nearPlace(c.x, c.y) + ' (' + tower.id + ')' : SITES[node].area + ' (' + node + ', Wifi)';
      var grouped = parent.fault !== 'CUSTOMER';
      var n = s.complaints.filter(function (x) { return x.ticket === parent.id && !x.simulated; }).length;
      alert(s, t, grouped ? 'Info' : 'Warning', 'Customer report ' + ref + ': ' + c.issue + ' · ' + where + (grouped ? ' → added to ' + parent.id + ' (known fault)' : ' → no known fault, ' + parent.id + (n > 1 ? ' now has ' + n + ' reports' : ' opened')), 'ticket-detail.html?id=' + parent.id, 'customer');
      out = { ref: ref, ticket: parent.id, grouped: grouped };
    });
    return out;
  };
  A.emergency = function (facId, issue, accountId) {
    var out = {};
    mutate(function (s, t) {
      var f = facility(facId), asset = issue === 'No internet' ? f.node : f.tower;
      s.assets[asset].emergency = true;
      var parent = openTicket(s, asset, 'UPLINK') || openTicket(s, asset, 'POWER') || openTicket(s, asset, 'HEARTBEAT') || openTicket(s, asset, 'SIGNAL');
      var k = newTicket(s, t, { type: 'Emergency', asset: asset, fault: 'EMERGENCY', source: 'Emergency Org', parent: parent ? parent.id : null, note: issue, who: f.name, created: 'One-click emergency report from ' + f.name });
      k.facility = facId; k.emr = 'EMR-' + pad(s.seq.emr++, 4); k.account = accountId;
      alert(s, t, 'Critical', 'Emergency report: ' + f.name + ' · ' + issue + ' (' + asset + ')', 'ticket-detail.html?id=' + k.id, 'emergency');
      if (parent) act(parent, t, f.name, 'Emergency report ' + k.emr + ' linked (+10 score)');
      out = { emr: k.emr, ticket: k.id, asset: asset };
    });
    return out;
  };
  // Test / demo script: ?script=reset,cyclone@0,approveAll@0,fiberCut@5,flood@15,time@20
  A.runScript = function (steps) {
    steps.forEach(function (st) {
      var m = st.split('@'), name = m[0], at = m[1] != null ? Number(m[1]) : null;
      if (name === 'reset') { A.reset(); return; }
      if (name === 'speed') { mutate(function (s) { setClock(s, now(s), Number(m[1])); }); return; }
      if (name === 'time') { mutate(function (s) { setClock(s, at, 0); }); mutate(reconcile); return; }
      if (at != null) mutate(function (s) { setClock(s, at, 0); });
      if (name === 'storm') A.storm();
      else if (name === 'disaster') { mutate(reconcile); A.disasterOn(); }
      else if (name === 'cyclone') { A.storm(); mutate(reconcile); A.disasterOn(); }
      else if (name === 'approveAll') A.approveAll();
      else if (name === 'fiberCut') A.fiberCut('AGG-01');
      else if (name === 'silent') A.silent('TWR-15');
      else if (name === 'signal') A.signalDegrade('TWR-05');
      else if (name === 'overload') A.overload('TWR-04');
      else if (name === 'latency') A.latency('AGG-02');
      else if (name === 'router') A.routerOff('RTR-0412');
      else if (name === 'weak') A.routerWeak('RTR-0207');
      else if (name === 'flood') A.toggleRoad('B3-B4');
      else if (name === 'reroute') A.applyReroute('TWR-12', ['TWR-09', 'TWR-04']);
      else if (name === 'report') A.complaint({ service: 'MOBILE', x: 425, y: 196, issue: 'No signal', place: 'Home', people: '2 to 10', note: '' });
      else if (name === 'emergency') A.emergency('H1', 'No internet', 'HOSP-ADY-01');
      else if (name === 'fix') { var up = openTicket(load(), 'AGG-01', 'UPLINK'); if (up) { A.assign(up.id, 'FE-2031', 'Engineer A'); A.reached(up.id); A.resolve(up.id, 'Engineer A', 'fiber spliced'); } }
      else if (name === 'cantreach') { var pk = openTicket(load(), 'TWR-12', 'POWER'); if (pk) { A.assign(pk.id, 'FE-2035', 'Engineer E'); A.cantReach(pk.id, 'Road flooded', 'Velachery bridge', 'water above knee level'); } }
      mutate(reconcile);
    });
  };
  function engName(eid) { var e = ENGINEERS.filter(function (x) { return x.id === eid; })[0]; return e ? e.name : eid; }
  function siteOfTicket(k) { return SITES[k.asset] || (routerById(k.asset) ? SITES[routerById(k.asset).node] : null); }
  function servingTower(x, y) {
    var best = null, bd = Infinity;
    TOWERS.forEach(function (t) { var d = dist([x, y], [t.x, t.y]); var key = d <= t.r ? d : d + 1000; if (key < bd) { bd = key; best = t; } });
    return best;
  }

  /* =========================================================
     10. Session (login by ID only) and page boot
     ========================================================= */
  function session() { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; } }
  function login(id) {
    id = String(id || '').trim().toUpperCase();
    var acc = ACCOUNTS[id];
    if (!acc) return null;
    var sess = { id: id, role: acc.role, name: acc.name, facility: acc.facility || null, engineer: acc.engineer || null, home: acc.home };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    return sess;
  }
  function logout() { sessionStorage.removeItem(SESSION_KEY); location.href = 'login.html'; }
  function requireRole(roles) {
    var s = session();
    if (!s || roles.indexOf(s.role) < 0) { location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return null; }
    return s;
  }

  var renderFn = null, watchAlerts = false, seenAlert = null;
  var SRC_NAME = { customer: 'Customer report', emergency: 'Emergency report', engineer: 'From the field' };
  function notifyNew() {
    if (!watchAlerts) return;
    var key = function (a) { return a.t + '|' + a.text; }, top = S.alerts.length ? key(S.alerts[0]) : '';
    if (seenAlert === null || top === seenAlert) { seenAlert = top; return; }
    var fresh = [];
    for (var i = 0; i < S.alerts.length && i < 30 && key(S.alerts[i]) !== seenAlert; i++) if (S.alerts[i].src) fresh.push(S.alerts[i]);
    seenAlert = top;
    if (!fresh.length) return;
    toast((fresh.length > 1 ? fresh.length + ' new reports · latest: ' : '') + SRC_NAME[fresh[0].src] + ' · ' + fresh[0].text.replace(/^(Customer|Emergency) report:?\s*/, ''), 6000);
    var nav = document.querySelector('.nav a[href="dashboard.html"]');
    if (nav) { nav.classList.add('ping'); setTimeout(function () { nav.classList.remove('ping'); }, 6000); }
  }
  function boot(opts) {
    load();
    if (qs('as')) login(qs('as'));   // demo shortcut: ?as=NOC-1024 signs in with that ID (login is ID-only anyway)
    var sess = opts.roles ? requireRole(opts.roles) : session();
    if (opts.roles && !sess) return null;
    var script = qs('script');
    if (script) {
      A.runScript(script.split(','));
      var params = new URLSearchParams(location.search); params.delete('script');
      history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params.toString() : ''));
    }
    if (opts.shell === 'noc') nocShell(opts.active, opts.title, sess);
    if (opts.shell === 'simple') simpleShell(opts.title, sess, opts.links, opts.clock === false);
    if (opts.demo !== false) demoPanel();
    toastEl();
    renderFn = opts.render || function () {};
    watchAlerts = opts.shell === 'noc';
    leaderTick(); safeRender();
    setInterval(function () { leaderTick(); safeRender(); }, 1000);
    window.addEventListener('storage', function (e) { if (e.key === STORE_KEY) { load(); safeRender(); } });
    return sess;
  }
  function safeRender() { try { renderFn(S, now(S)); updateChrome(); notifyNew(); } catch (e) { console.error(e); } }

  function nocShell(active, title, sess) {
    var nav = [['dashboard.html', 'Command Centre', 'dashboard'], ['disaster.html', 'Disaster Mode', 'disaster'], ['towers.html', 'Tower Health', 'towers'], ['wifi.html', 'Wifi / Fiber Network', 'wifi'], ['tickets.html', 'Tickets', 'tickets'], ['reports.html', 'Reports', 'reports']];
    var side = document.getElementById('side');
    if (side) side.innerHTML = '<a class="logo" href="dashboard.html"><i></i>LifeLine</a><nav class="nav">' +
      nav.map(function (n) { return '<a href="' + n[0] + '" class="' + (n[2] === active ? 'on' : '') + '">' + n[1] + '</a>'; }).join('') +
      '</nav><div class="me"><b>' + esc(sess.name) + '</b>' + esc(sess.id) + '<br><button class="btn sm" id="logout">Sign out</button></div>';
    var top = document.getElementById('top');
    if (top) top.innerHTML = '<h1>' + esc(title) + '</h1>' + clockChip() + '<a class="chip" id="dmChip" href="disaster.html"></a>';
    wireChrome();
  }
  function simpleShell(title, sess, links, noClock) {
    var h = document.getElementById('hdr');
    if (!h) return;
    h.innerHTML = '<a class="logo" href="#"><i></i>LifeLine</a><span class="muted">· ' + esc(title) + '</span><span class="grow"></span>' + (links || '') + (noClock ? '' : clockChip()) +
      (sess ? '<span class="chip">' + esc(sess.name) + ' · ' + esc(sess.id) + '</span><button class="btn sm" id="logout">Sign out</button>' : '');
    wireChrome();
  }
  function clockChip() { return '<span class="chip clock" id="clockChip"></span>'; }
  function wireChrome() {
    var lo = document.getElementById('logout'); if (lo) lo.onclick = logout;
    var c = document.getElementById('clockChip');
    if (c) c.addEventListener('click', function (e) { var b = e.target.closest('button[data-speed]'); if (b) { A.setSpeed(Number(b.dataset.speed)); safeRender(); } });
  }
  function updateChrome() {
    var c = document.getElementById('clockChip');
    if (c) {
      var sp = S.clock.speed;
      c.innerHTML = 'Sim ' + fmtClock(now(S)) + ' · ' + [[0, 'Pause'], [0.5, '×30'], [2, '×120']].map(function (o) { return '<button data-speed="' + o[0] + '" class="' + (sp === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; }).join('');
    }
    var dm = document.getElementById('dmChip');
    if (dm) { dm.className = 'chip' + (S.disaster.on ? ' red' : ''); dm.textContent = 'Disaster Mode: ' + (S.disaster.on ? 'ON · ' + S.disaster.region.name : 'off'); }
  }
  function demoPanel() {
    if (document.getElementById('demoPanel')) return;
    var d = document.createElement('details');
    d.className = 'demo'; d.id = 'demoPanel';
    d.innerHTML = '<summary><span>Demo controls</span><span class="muted lbl-closed">simulator ▲</span><span class="lbl-open">Close ✕</span></summary><div class="body">' +
      '<button data-demo="reset">Reset: calm city</button>' +
      '<div class="hint">The story</div>' +
      '<button data-demo="storm">1 · Cyclone hits (grid fails)</button>' +
      '<button data-demo="disaster">2 · NOC: Disaster Mode on suggested region</button>' +
      '<button data-demo="approveAll">3 · NOC: approve the dispatch plan</button>' +
      '<button data-demo="fiberCut">4 · Fiber cut on AGG-01</button>' +
      '<button data-demo="flood">5 · Flood Velachery bridge</button>' +
      '<button data-demo="silent">6 · TWR-15 stops reporting</button>' +
      '<div class="hint">Signal and load faults</div>' +
      '<button data-demo="signal">TWR-05 signal degrading</button>' +
      '<button data-demo="overload">TWR-04 overloaded (crowd)</button>' +
      '<button data-demo="latency">AGG-02 high latency</button>' +
      '<button data-demo="weak">RTR-0207 weak optical signal</button>' +
      '<button data-demo="router">RTR-0412 offline</button>' +
      '<div class="hint">Other</div>' +
      '<button data-demo="fake">Next repair is a fake fix</button>' +
      '<button data-demo="grid">Storm passes: grid restored</button>' +
      '<button data-demo="customer">Open customer portal (new window)</button>' +
      '<button data-demo="engineer">Open engineer login (new window)</button>' +
      '<div class="hint">Everything is simulated in this browser; no server or database.</div></div>';
    document.body.appendChild(d);
    // Closes with its own button, the Escape key, or a click anywhere outside it
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') d.open = false; });
    document.addEventListener('click', function (e) { if (d.open && !d.contains(e.target)) d.open = false; });
    d.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-demo]'); if (!b) return;
      var a = b.dataset.demo;
      if (a === 'reset') { if (confirm('Reset the whole demo to a calm city?')) A.reset(); }
      else if (a === 'storm') A.storm();
      else if (a === 'disaster') { mutate(reconcile); A.disasterOn(); }
      else if (a === 'approveAll') A.approveAll();
      else if (a === 'fiberCut') A.fiberCut('AGG-01');
      else if (a === 'flood') { if (!load().blocked['B3-B4']) A.toggleRoad('B3-B4'); else toast('Velachery bridge is already flooded'); }
      else if (a === 'silent') A.silent('TWR-15');
      else if (a === 'signal') A.signalDegrade('TWR-05');
      else if (a === 'overload') A.overload('TWR-04');
      else if (a === 'latency') A.latency('AGG-02');
      else if (a === 'weak') A.routerWeak('RTR-0207');
      else if (a === 'router') A.routerOff('RTR-0412');
      else if (a === 'fake') A.toggleFake();
      else if (a === 'grid') A.gridRestore();
      else if (a === 'customer') window.open('customer.html', 'll-customer', 'width=1300,height=850');
      else if (a === 'engineer') window.open('login.html?id=FE-2035', 'll-engineer', 'width=1300,height=850');
      d.open = false;   // close after each step so the result is visible
      load(); safeRender();
    });
  }
  var toastTimer = null;
  function toastEl() { if (!document.getElementById('toast') && document.body) { var t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); } }
  function toast(msg, ms) { if (!msg) return; toastEl(); var t = document.getElementById('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 2600); }

  /* =========================================================
     11. Map drawing (inline SVG, no map service)
     ========================================================= */
  var COLORS = { Healthy: '#2e7d32', Degraded: '#cf5a00', Down: '#c62828', Unknown: '#ffffff' };
  function rectSvg(r, color, label, dash, fillOp) {
    if (!r) return '';
    return '<rect x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.h + '" fill="' + color + '" fill-opacity="' + (fillOp || 0.05) + '" stroke="' + color + '" stroke-dasharray="' + (dash || '6 4') + '" stroke-width="1.6"/>' +
      (label ? '<text x="' + (r.x + 6) + '" y="' + (r.y + 12) + '" font-size="9.5" fill="' + color + '" font-weight="bold">' + esc(label) + '</text>' : '');
  }
  function drawMap(svg, opts) {
    opts = opts || {};
    var s = S, t = now(s), h = '';
    h += '<rect width="600" height="260" fill="#eef0f2"/><rect x="545" y="0" width="55" height="260" fill="#dfe6ee"/>';
    h += '<text x="572" y="130" font-size="10" fill="#8a96a3" text-anchor="middle" transform="rotate(90 572 130)">Bay of Bengal</text>';
    SEGS.forEach(function (g) { var p = NODES[g.a], q = NODES[g.b]; h += '<line class="road' + (g.thin ? ' thin' : '') + '" x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '"/>'; });
    if (s.disaster.on && s.disaster.region) h += rectSvg(s.disaster.region, '#c62828', 'Disaster region · ' + s.disaster.region.name);
    if (opts.suggest) h += rectSvg(opts.suggest, '#cf5a00', opts.suggest.name, '3 3', 0.06);
    if (opts.pending) h += rectSvg(opts.pending, '#1a56db', opts.pending.name || 'Selected region', '5 3', 0.08);
    Object.keys(s.blocked).forEach(function (id) {
      var g = SEGS.filter(function (x) { return x.id === id; })[0]; if (!g) return;
      var p = NODES[g.a], q = NODES[g.b];
      h += '<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '" stroke="#1a56db" stroke-width="5" stroke-dasharray="7 4"/>';
      h += '<text x="' + ((p[0] + q[0]) / 2 + 4) + '" y="' + ((p[1] + q[1]) / 2 - 5) + '" font-size="8.5" fill="#1a56db" font-weight="bold">Flooded</text>';
    });
    if (opts.roads) SEGS.forEach(function (g) { var p = NODES[g.a], q = NODES[g.b]; h += '<line class="hit" data-seg="' + g.id + '" x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '"><title>' + esc(g.name) + ' (click to flood or clear)</title></line>'; });
    Object.keys(s.reroutes).forEach(function (id) {
      var d = SITES[id]; s.reroutes[id].to.forEach(function (o) { var n = SITES[o.id]; h += '<line x1="' + d.x + '" y1="' + d.y + '" x2="' + n.x + '" y2="' + n.y + '" stroke="#1b1b1f" stroke-width="1.3" stroke-dasharray="4 3"/>'; });
    });
    if (opts.proposals && !opts.public) TOWERS.forEach(function (tw) { if (needsReroute(s, tw.id, t)) rerouteOptions(s, tw.id, t).forEach(function (o) { var n = SITES[o.id]; h += '<line x1="' + tw.x + '" y1="' + tw.y + '" x2="' + n.x + '" y2="' + n.y + '" stroke="#888" stroke-width="1" stroke-dasharray="2 3"/>'; }); });
    if (!opts.public) s.tasks.forEach(function (k) {
      if (k.status !== 'EN_ROUTE') return;
      var pts = k.path.map(function (n) { return NODES[n].join(','); }).join(' ');
      h += '<polyline points="' + pts + '" fill="none" stroke="#1b1b1f" stroke-width="1.5" stroke-dasharray="2 3"/>';
    });
    if (opts.route) h += '<polyline points="' + opts.route.map(function (n) { return NODES[n].join(','); }).join(' ') + '" fill="none" stroke="#1a56db" stroke-width="2.2" stroke-dasharray="3 3"/>';
    if (opts.complaints !== false) s.complaints.forEach(function (c) { if (c.gx != null && c.status !== 'Resolved') h += '<circle cx="' + c.gx + '" cy="' + c.gy + '" r="3" fill="none" stroke="#666" stroke-width="1"/>'; });
    FACILITIES.forEach(function (f) { h += '<g class="site" data-site="fac:' + f.id + '"><circle cx="' + f.x + '" cy="' + f.y + '" r="7" fill="#fff" stroke="#1b1b1f"/><text x="' + f.x + '" y="' + (f.y + 3.5) + '" font-size="9" text-anchor="middle" font-weight="bold">' + FAC_LETTER[f.type] + '</text><title>' + esc(f.name) + '</title></g>'; });
    AGGS.forEach(function (n) {
      var st = status(s, n.id, t), c = COLORS[st];
      h += '<g class="site" data-site="' + n.id + '"><rect x="' + (n.x - 6) + '" y="' + (n.y - 6) + '" width="12" height="12" fill="' + c + '"/><text x="' + (n.x - 6) + '" y="' + (n.y + 17) + '" font-size="8.5" fill="#333" font-weight="bold">' + n.id + '</text><title>' + n.id + ' · ' + st + '</title></g>';
    });
    TOWERS.forEach(function (tw) {
      var st = status(s, tw.id, t), c = COLORS[st], hl = opts.highlight === tw.id, tr = signalTrend(s, tw.id, t);
      h += '<g class="site" data-site="' + tw.id + '">' + (hl ? '<circle cx="' + tw.x + '" cy="' + (tw.y + 3) + '" r="13" fill="none" stroke="#1a56db" stroke-width="2"/>' : '') +
        '<path d="M' + tw.x + ' ' + (tw.y - 6) + ' l7 12 h-14z" fill="' + c + '"' + (st === 'Unknown' ? ' stroke="#7a7a7a" stroke-dasharray="2 2"' : '') + '/>' +
        '<text x="' + (tw.x + 9) + '" y="' + (tw.y + 5) + '" font-size="8.5" fill="#333">' + tw.id + (tr ? ' ↓' : '') + '</text><title>' + tw.id + ' · ' + tw.area + ' · ' + st + (reasons(s, tw.id, t).length ? ' · ' + reasons(s, tw.id, t).join(', ') : '') + '</title></g>';
    });
    if (!opts.public) RESOURCES.forEach(function (r) {
      var p = resourcePos(s, r, t);
      h += '<g><rect x="' + (p.x - 10) + '" y="' + (p.y - 7) + '" width="20" height="14" rx="3" fill="' + (p.task ? '#1b1b1f' : '#777') + '"/><text x="' + p.x + '" y="' + (p.y + 3.5) + '" font-size="8" fill="#fff" text-anchor="middle" font-weight="bold">' + r.short + '</text><title>' + r.id + (p.task ? ' → ' + p.task.site : ' · free') + '</title></g>';
    });
    if (opts.pin) h += '<circle cx="' + opts.pin.x + '" cy="' + opts.pin.y + '" r="13" fill="#1a56db" fill-opacity="0.12" stroke="#1a56db" stroke-dasharray="2 2"/><path d="M' + opts.pin.x + ' ' + opts.pin.y + ' c-5 -6 -8 -9 -8 -13 a8 8 0 1 1 16 0 c0 4 -3 7 -8 13z" fill="#1a56db"/><circle cx="' + opts.pin.x + '" cy="' + (opts.pin.y - 13) + '" r="3" fill="#fff"/>';
    if (opts.extra) h += opts.extra;
    svg.innerHTML = h;
    if (!svg._wired) {
      svg._wired = true;
      svg.addEventListener('click', function (e) {
        if (svg._opts.suppressClick && svg._opts.suppressClick()) return;
        var seg = e.target.closest('[data-seg]'), site = e.target.closest('[data-site]');
        if (seg && svg._opts.onRoad) return svg._opts.onRoad(seg.getAttribute('data-seg'));
        if (site && svg._opts.onSite) return svg._opts.onSite(site.getAttribute('data-site'));
        if (svg._opts.onClick) { var p = toMapPoint(svg, e); svg._opts.onClick(p.x, p.y); }
      });
    }
    svg._opts = opts;
  }
  function toMapPoint(svg, e) { var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); }

  /* =========================================================
     12. Shared view helpers
     ========================================================= */
  function stClass(st) { return { Healthy: 'ok', Degraded: 'deg', Down: 'down', Unknown: 'unk' }[st] || ''; }
  function stBadge(st) { return '<span class="st ' + stClass(st) + '">' + st + '</span>'; }
  function tStatusBadge(st) {
    var map = { OPEN: ['Open', ''], ASSIGNED: ['Assigned', ''], IN_PROGRESS: ['In progress', 'deg'], RESOLVED: ['Resolved', ''], VERIFYING: ['Verifying', 'ver'], CLOSED: ['Closed', 'muted'], REOPENED: ['Reopened', 'down'] };
    var m = map[st] || [st, ''];
    return '<span class="b ' + m[1] + '">' + m[0] + '</span>';
  }
  function assetLink(id) { if (SITES[id] && SITES[id].kind === 'tower') return '<a href="tower-detail.html?id=' + id + '">' + id + '</a>'; if (SITES[id]) return '<a href="wifi.html?node=' + id + '">' + id + '</a>'; return esc(id); }
  function rankEngineers(s, k, t) {
    var need = requiredSkill(k), site = siteOfTicket(k);
    return ENGINEERS.map(function (e) {
      var job = engineerJob(s, e.id), p = site ? dijkstra(s, s.engNode[e.id], site.node) : null;
      return { e: e, ok: !need || e.skills.some(function (x) { return need.indexOf(x) >= 0; }), busy: job ? job.id : null, km: p ? p.len * KM_PER_UNIT : null };
    }).filter(function (x) { return x.ok; }).sort(function (a, b) { return (a.busy ? 1 : 0) - (b.busy ? 1 : 0) || (a.km == null ? 999 : a.km) - (b.km == null ? 999 : b.km); });
  }

  global.LL = {
    // data
    NODES: NODES, SEGS: SEGS, STORM: STORM, PRESETS: PRESETS, RULES: RULES, FACILITIES: FACILITIES, TOWERS: TOWERS, AGGS: AGGS, SITES: SITES, ROUTERS: ROUTERS, RESOURCES: RESOURCES, ENGINEERS: ENGINEERS,
    ACCOUNTS: ACCOUNTS, PLACES: PLACES, DEPOTS: DEPOTS, ISSUES_MOBILE: ISSUES_MOBILE, ISSUES_WIFI: ISSUES_WIFI, SLA_MIN: SLA_MIN, KM_PER_UNIT: KM_PER_UNIT, FAULT_FAMILY: FAULT_FAMILY, SKILL_NAME: SKILL_NAME,
    // state + engine
    load: load, mutate: mutate, now: now, get state() { return S; },
    power: power, signal: signal, signalTrend: signalTrend, loadPct: loadPct, reasons: reasons, status: status, scoreOf: scoreOf, downSince: downSince, servedFacilities: servedFacilities, neighbours: neighbours, onAir: onAir,
    suggestRegion: suggestRegion, inRegion: inRegion, inRect: inRect, plan: plan, rerouteOptions: rerouteOptions, needsReroute: needsReroute, resourcePos: resourcePos, dijkstra: dijkstra, travelMin: travelMin,
    ticketById: ticketById, openTicket: openTicket, ticketTitle: ticketTitle, ticketScore: ticketScore, slaLeft: slaLeft, requiredSkill: requiredSkill, engineerJob: engineerJob, rankEngineers: rankEngineers, siteOfTicket: siteOfTicket,
    skills: skills, battPct: battPct, nearPlace: nearPlace, nodePlace: nodePlace, routerStatus: routerStatus, routerByAccount: routerByAccount, routerById: routerById, opticalDbm: opticalDbm, facility: facility, servingTower: servingTower, engName: engName, roadName: roadName,
    actions: A,
    // session + page
    session: session, login: login, logout: logout, boot: boot, rerender: safeRender, toast: toast,
    // view helpers
    drawMap: drawMap, toMapPoint: toMapPoint, stBadge: stBadge, stClass: stClass, tStatusBadge: tStatusBadge, assetLink: assetLink,
    fmtClock: fmtClock, fmtLeft: fmtLeft, fmtDur: fmtDur, fmtDbm: fmtDbm, esc: esc, qs: qs, dist: dist, mask: mask
  };
})(window);
