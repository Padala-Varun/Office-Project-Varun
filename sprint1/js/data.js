/* LifeLine · Sprint 1 · static data
   A fixed snapshot of the city just after a cyclone hit the south coast.
   Nothing here changes while the app runs; changes (tickets, decisions) are saved in localStorage by app.js. */

const DATA = {

  // Mobile towers. power: Grid | Battery | Generator | None. timeLeft = minutes of backup power left.
  // signal in dBm (below -100 is weak, below -110 is unusable). heartbeat: Live | Lost.
  // neighbours = towers whose coverage overlaps (candidates for re-routing). eta = minutes for the nearest truck.
  towers: [
    { id: 'TWR-01', area: 'Besant Nagar',   pin: '600090', x: 195, y: 235, subs: 5200, capacity: 7000, power: 'None',      battery: 0,   fuel: 0,  timeLeft: 0,    signal: -86,  trend: 'stable',  heartbeat: 'Live', neighbours: [],                             road: 'Depot road',         eta: 18 },
    { id: 'TWR-02', area: 'Mylapore',       pin: '600004', x: 120, y: 70,  subs: 4300, capacity: 7000, power: 'Grid',      battery: 100, fuel: 58, timeLeft: null, signal: -79,  trend: 'stable',  heartbeat: 'Live', neighbours: ['TWR-05'],                     road: 'Mylapore main road', eta: 20 },
    { id: 'TWR-03', area: 'Guindy',         pin: '600032', x: 255, y: 118, subs: 2100, capacity: 6000, power: 'Generator', battery: 100, fuel: 46, timeLeft: 770,  signal: -88,  trend: 'stable',  heartbeat: 'Live', neighbours: ['TWR-07'],                     road: 'Guindy road',        eta: 25 },
    { id: 'TWR-04', area: 'Kotturpuram',    pin: '600085', x: 505, y: 228, subs: 4800, capacity: 5200, power: 'Grid',      battery: 100, fuel: 55, timeLeft: null, signal: -81,  trend: 'stable',  heartbeat: 'Live', neighbours: ['TWR-12', 'TWR-11'],           road: 'Beach road south',   eta: 22 },
    { id: 'TWR-05', area: 'Saidapet',       pin: '600015', x: 55,  y: 176, subs: 3900, capacity: 7000, power: 'Grid',      battery: 100, fuel: 60, timeLeft: null, signal: -104, trend: 'falling', heartbeat: 'Live', neighbours: ['TWR-02'],                     road: 'Depot road',         eta: 20 },
    { id: 'TWR-07', area: 'Adyar',          pin: '600020', x: 300, y: 176, subs: 8000, capacity: 9000, power: 'Battery',   battery: 45,  fuel: 0,  timeLeft: 40,   signal: -90,  trend: 'stable',  heartbeat: 'Live', neighbours: ['TWR-03', 'TWR-15'],           road: 'Adyar link road',    eta: 12 },
    { id: 'TWR-09', area: 'Taramani',       pin: '600113', x: 505, y: 101, subs: 2600, capacity: 4800, power: 'Grid',      battery: 100, fuel: 60, timeLeft: null, signal: -83,  trend: 'stable',  heartbeat: 'Live', neighbours: ['TWR-12', 'TWR-18'],           road: 'Taramani road',      eta: 28 },
    { id: 'TWR-11', area: 'Perungudi',      pin: '600096', x: 460, y: 240, subs: 1800, capacity: 5000, power: 'Battery',   battery: 70,  fuel: 0,  timeLeft: 150,  signal: -89,  trend: 'stable',  heartbeat: 'Live', neighbours: ['TWR-04', 'TWR-12'],           road: 'Beach road south',   eta: 30 },
    { id: 'TWR-12', area: 'Velachery',      pin: '600042', x: 430, y: 180, subs: 3600, capacity: 6000, power: 'Battery',   battery: 60,  fuel: 0,  timeLeft: 55,   signal: -88,  trend: 'stable',  heartbeat: 'Live', neighbours: ['TWR-04', 'TWR-09', 'TWR-11'], road: 'Velachery bridge',   eta: 37 },
    { id: 'TWR-15', area: 'Thiruvanmiyur',  pin: '600041', x: 345, y: 236, subs: 3400, capacity: 6000, power: 'Generator', battery: 100, fuel: 6,  timeLeft: 110,  signal: -87,  trend: 'stable',  heartbeat: 'Lost', neighbours: ['TWR-07'],                     road: 'Beach road south',   eta: 24 },
    { id: 'TWR-18', area: 'Taramani North', pin: '600119', x: 395, y: 105, subs: 2500, capacity: 5000, power: 'Generator', battery: 100, fuel: 12, timeLeft: 220,  signal: -86,  trend: 'stable',  heartbeat: 'Live', neighbours: ['TWR-09', 'TWR-03'],           road: 'Taramani road',      eta: 40 }
  ],

  // Fiber aggregation nodes. Each one connects 50 Wifi routers. latency in ms (above 150 is slow).
  nodes: [
    { id: 'AGG-01', area: 'Besant Nagar', x: 205, y: 170, power: 'Battery', timeLeft: 240,  fiberCut: true,  latency: 12,  customers: 50, road: 'Depot road',         eta: 18 },
    { id: 'AGG-02', area: 'Saidapet',     x: 85,  y: 100, power: 'Grid',    timeLeft: null, fiberCut: false, latency: 180, customers: 50, road: 'Depot road',         eta: 20 },
    { id: 'AGG-03', area: 'Guindy',       x: 360, y: 120, power: 'Battery', timeLeft: 190,  fiberCut: false, latency: 14,  customers: 50, road: 'Guindy road',        eta: 35 },
    { id: 'AGG-04', area: 'Mylapore',     x: 140, y: 38,  power: 'Grid',    timeLeft: null, fiberCut: false, latency: 11,  customers: 50, road: 'Mylapore main road', eta: 20 }
  ],

  // Hospitals, police stations and relief camps, with the tower and node that serve them.
  facilities: [
    { id: 'H1', name: 'Hospital, Adyar',              type: 'Hospital',    points: 25, tower: 'TWR-07', node: 'AGG-01', x: 324, y: 201 },
    { id: 'H2', name: 'Hospital, Guindy',             type: 'Hospital',    points: 25, tower: 'TWR-03', node: 'AGG-03', x: 270, y: 150 },
    { id: 'H3', name: 'Hospital, Mylapore',           type: 'Hospital',    points: 25, tower: 'TWR-02', node: 'AGG-04', x: 42,  y: 66 },
    { id: 'P1', name: 'Police station, Besant Nagar', type: 'Police',      points: 15, tower: 'TWR-01', node: 'AGG-01', x: 172, y: 232 },
    { id: 'P2', name: 'Police station, Saidapet',     type: 'Police',      points: 15, tower: 'TWR-05', node: 'AGG-02', x: 60,  y: 148 },
    { id: 'R1', name: 'Relief camp, Guindy',          type: 'Relief camp', points: 20, tower: 'TWR-03', node: 'AGG-03', x: 168, y: 140 },
    { id: 'R2', name: 'Relief camp, Thiruvanmiyur',   type: 'Relief camp', points: 20, tower: 'TWR-15', node: 'AGG-01', x: 318, y: 242 }
  ],

  engineers: [
    { id: 'FE-2031', name: 'Engineer A', skills: ['Fiber'] },
    { id: 'FE-2032', name: 'Engineer B', skills: ['Power'] },
    { id: 'FE-2033', name: 'Engineer C', skills: ['Power', 'RF'] },
    { id: 'FE-2034', name: 'Engineer D', skills: ['Fiber'] },
    { id: 'FE-2035', name: 'Engineer E', skills: ['Power', 'RF'] }
  ],

  // Trucks and generators that can be sent to sites on backup power
  resources: [
    { id: 'Truck 1', type: 'Fuel truck + genset', base: 'Depot West' },
    { id: 'Truck 2', type: 'Fuel truck + genset', base: 'Depot West' },
    { id: 'Truck 3', type: 'Fuel truck + genset', base: 'Depot East' },
    { id: 'Truck 4', type: 'Fuel truck + genset', base: 'Depot West' },
    { id: 'Generator 1', type: 'Portable generator', base: 'Generator yard' },
    { id: 'Generator 2', type: 'Portable generator', base: 'Generator yard' }
  ],

  // Areas the NOC can pick for Disaster Mode (sites = towers and nodes inside; box = where it is on the map)
  regions: [
    { id: 'south', name: 'Chennai South coast', sites: ['TWR-01', 'TWR-03', 'TWR-07', 'TWR-11', 'TWR-12', 'TWR-15', 'TWR-18', 'AGG-01', 'AGG-03'], box: [150, 95, 330, 160] },
    { id: 'vel',   name: 'Velachery – Adyar',   sites: ['TWR-07', 'TWR-11', 'TWR-12', 'TWR-15'], box: [270, 140, 210, 115] },
    { id: 'gdy',   name: 'Guindy – Saidapet',   sites: ['TWR-03', 'TWR-05', 'AGG-02', 'AGG-03'], box: [30, 90, 345, 105] },
    { id: 'city',  name: 'Whole city',          sites: null, box: [5, 5, 535, 250] }
  ],

  // Main roads (line on the map). A flooded road blocks trucks to the sites that use it.
  roads: [
    { name: 'Mylapore main road', line: [90, 50, 500, 50] },
    { name: 'Taramani road',      line: [380, 90, 500, 90] },
    { name: 'Guindy road',        line: [230, 130, 380, 130] },
    { name: 'Adyar link road',    line: [230, 172, 380, 172] },
    { name: 'Velachery bridge',   line: [380, 172, 430, 172] },
    { name: 'Depot road',         line: [90, 215, 230, 215] },
    { name: 'Beach road south',   line: [230, 215, 500, 215] }
  ],
  sideStreets: [[90, 50, 90, 215], [230, 50, 230, 215], [380, 50, 380, 215], [500, 50, 500, 215]],

  // Sign-in IDs (no password): the ID decides the role
  accounts: {
    'NOC-1024':    { role: 'NOC', name: 'NOC Operator' },
    'NOC-1025':    { role: 'NOC', name: 'NOC Operator (night shift)' },
    'FE-2031':     { role: 'ENGINEER', name: 'Engineer A' },
    'FE-2032':     { role: 'ENGINEER', name: 'Engineer B' },
    'FE-2033':     { role: 'ENGINEER', name: 'Engineer C' },
    'FE-2034':     { role: 'ENGINEER', name: 'Engineer D' },
    'FE-2035':     { role: 'ENGINEER', name: 'Engineer E' },
    'HOSP-ADY-01': { role: 'EMERGENCY', name: 'Hospital, Adyar', facility: 'H1' },
    'POL-BSN-01':  { role: 'EMERGENCY', name: 'Police station, Besant Nagar', facility: 'P1' },
    'CAMP-GDY-01': { role: 'EMERGENCY', name: 'Relief camp, Guindy', facility: 'R1' }
  },

  // Tickets that exist when the demo starts (one per fault). ageMin = how many minutes ago it was opened.
  seedTickets: [
    { id: 'TKT-1001', type: 'Tower',      asset: 'TWR-01',   fault: 'POWER',     title: 'Tower down · backup power exhausted', ageMin: 35 },
    { id: 'TKT-1002', type: 'Fiber node', asset: 'AGG-01',   fault: 'UPLINK',    title: 'Fiber cut · 50 routers unknown',      ageMin: 25 },
    { id: 'TKT-1003', type: 'Tower',      asset: 'TWR-07',   fault: 'POWER',     title: 'On battery · 40 min left',            ageMin: 40 },
    { id: 'TKT-1004', type: 'Tower',      asset: 'TWR-12',   fault: 'POWER',     title: 'On battery · 55 min left',            ageMin: 40 },
    { id: 'TKT-1005', type: 'Tower',      asset: 'TWR-15',   fault: 'HEARTBEAT', title: 'Heartbeat lost · values estimated',   ageMin: 22 },
    { id: 'TKT-1006', type: 'Tower',      asset: 'TWR-05',   fault: 'SIGNAL',    title: 'Low signal · −104 dBm and falling',   ageMin: 15 },
    { id: 'TKT-1007', type: 'Fiber node', asset: 'AGG-02',   fault: 'LATENCY',   title: 'High latency · 180 ms',               ageMin: 12 },
    { id: 'TKT-1008', type: 'Router',     asset: 'RTR-0412', fault: 'ROUTER',    title: 'Router offline · one customer',       ageMin: 30 },
    { id: 'TKT-1009', type: 'Router',     asset: 'RTR-0207', fault: 'WEAK',      title: 'Weak optical signal · −28.4 dBm',     ageMin: 18 },
    { id: 'TKT-1010', type: 'Tower',      asset: 'TWR-11',   fault: 'POWER',     title: 'On battery · 2 h 30 min left',        ageMin: 40 },
    { id: 'TKT-1011', type: 'Tower',      asset: 'TWR-18',   fault: 'POWER',     title: 'On generator · 3 h 40 min left',      ageMin: 40 },
    { id: 'TKT-1012', type: 'Tower',      asset: 'TWR-03',   fault: 'POWER',     title: 'On generator · 12 h 50 min left',     ageMin: 40 },
    { id: 'TKT-1013', type: 'Fiber node', asset: 'AGG-03',   fault: 'POWER',     title: 'On battery · 3 h 10 min left',        ageMin: 40 }
  ],

  // Alerts that exist when the demo starts
  seedAlerts: [
    { ageMin: 40, level: 'Critical', text: 'Cyclone landfall: 9 sites on the south coast lost grid power' },
    { ageMin: 40, level: 'Warning',  text: 'TWR-07 (serves Hospital, Adyar) on battery: 40 min left', link: 'tower.html?id=TWR-07' },
    { ageMin: 35, level: 'Critical', text: 'TWR-01 is down: backup power exhausted', link: 'tower.html?id=TWR-01' },
    { ageMin: 30, level: 'Warning',  text: 'Router RTR-0412 offline', link: 'wifi.html?node=AGG-04' },
    { ageMin: 25, level: 'Critical', text: 'AGG-01 fiber cut: 50 routers unknown', link: 'wifi.html?node=AGG-01' },
    { ageMin: 22, level: 'Critical', text: 'TWR-15 stopped reporting: values are now estimates', link: 'tower.html?id=TWR-15' },
    { ageMin: 20, level: 'Warning',  text: 'TWR-04 congested: 92% load (not offered as a re-route backup)', link: 'tower.html?id=TWR-04' },
    { ageMin: 15, level: 'Warning',  text: 'Early warning: TWR-05 signal falling, now −104 dBm', link: 'tower.html?id=TWR-05' },
    { ageMin: 12, level: 'Warning',  text: 'AGG-02 high latency: 180 ms', link: 'wifi.html?node=AGG-02' }
  ]
};

// 12 sample routers per node (each node really has 50). Two have their own faults.
DATA.routers = [];
DATA.nodes.forEach((n, i) => {
  const nn = n.id.slice(-2);
  for (let k = 1; k <= 12; k++) {
    const kk = String(k).padStart(2, '0');
    const id = 'RTR-' + nn + kk;
    DATA.routers.push({
      id, node: n.id,
      account: 'ACC-209' + nn + (100 + k * 7 + i * 3),
      optical: id === 'RTR-0207' ? -28.4 : -(18 + (k % 7) * 0.7),
      offline: id === 'RTR-0412',
      facility: id === 'RTR-0102' ? 'H1' : id === 'RTR-0305' ? 'R1' : null
    });
  }
});
