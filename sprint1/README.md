# LifeLine · Sprint 1

**Unified Network Assurance and Disaster-Response Command Centre**
CMTS · Network Operations & Assurance · Groups 14 & 15

Sprint 1 is a front-end build in plain **HTML, CSS and JavaScript**: every feature has its screen and its basic flow.

- The city data is **static**: a fixed snapshot just after a cyclone hit the south coast of Chennai (`js/data.js`).
- Anything a user changes is saved in the browser's **localStorage** (`js/app.js`), so all pages and windows of the same browser see the same data.
- There is no backend and no database yet. Spring Boot, PostgreSQL and live data come in later sprints.

## How to run

1. Open `index.html` in Chrome or Edge.
2. Sign in with an ID below. No password is needed.
3. To show a customer or an engineer at the same time, open a second window **in the same browser** (not incognito).
4. **Reset demo data** on the start page puts everything back to the beginning.

| ID | Role | Opens |
|---|---|---|
| NOC-1024 | NOC Operator | Dashboard and all NOC pages |
| FE-2031, FE-2034 | Field Engineer (Fiber) | My jobs |
| FE-2032 | Field Engineer (Power) | My jobs |
| FE-2033, FE-2035 | Field Engineer (Power, RF) | My jobs |
| HOSP-ADY-01, POL-BSN-01, CAMP-GDY-01 | Emergency Organisation | My facility |
| (no login) | Customer | Report a problem |

## Pages (each has its own HTML, CSS and JS file)

| Page | Files | What it does |
|---|---|---|
| Start | `index.html`, `css/index.css`, `js/index.js` | Entry, demo IDs, reset demo data |
| Sign in | `login.html`, `css/login.css`, `js/login.js` | ID-only sign-in; the ID decides the role |
| Dashboard | `dashboard.html`, `css/dashboard.css`, `js/dashboard.js` | KPIs, network map, "needs your attention", top tickets, alerts |
| Disaster Mode | `disaster.html`, `css/disaster.css`, `js/disaster.js` | Region on/off (with LifeLine's suggestion), flooded roads, truck dispatch plan |
| Towers | `towers.html`, `css/towers.css`, `js/towers.js` | All towers: status, power, backup left, signal, load, priority; filters |
| Tower detail | `tower.html`, `css/tower.css`, `js/tower.js` | Priority breakdown, coverage re-routing, truck, tickets |
| Wifi / Fiber | `wifi.html`, `css/wifi.css`, `js/wifi.js` | Fiber nodes, their routers, router search, notify customers |
| Tickets | `tickets.html`, `css/tickets.css`, `js/tickets.js` | One list for all tickets, filters, SLA |
| Ticket detail | `ticket.html`, `css/ticket.css`, `js/ticket.js` | Status steps, assign engineer, escalate, verify and close, notes |
| My jobs | `engineer.html`, `css/engineer.css`, `js/engineer.js` | Claim job, start, resolve, can't reach site, manual reading |
| Report a problem | `customer.html`, `css/customer.css`, `js/customer.js` | Customer report (no login), reference code, tracking, known outages |
| My facility | `emergency.html`, `css/emergency.css`, `js/emergency.js` | Network at the facility, one-click emergency, own reports |
| Reports | `reports.html`, `css/reports.css`, `js/reports.js` | Ticket and facility summary, CSV export, print |

Shared files:
- `css/common.css`: the look of every page.
- `js/data.js`: the static data.
- `js/app.js`: the shared logic, which covers saved state, sign-in, status rules, priority score, tickets, complaints, dispatch plan, re-routing and the map.

## Sprint 1 scope: features and how they work

| Feature | How it works in Sprint 1 | Uses localStorage? |
|---|---|---|
| ID login and roles | ID mapped to role; session per browser window | sessionStorage |
| Tower and node health | Status from rules on static data: Down / Degraded / Unknown / Healthy | No |
| Backup power | Battery, fuel and time left from static data | No |
| Signal and load rules | Below −100 dBm low signal, below −110 dBm down; load above 90% congested | No |
| Priority score (P1/P2/P3) | Critical sites + people affected + urgency + no neighbour + emergency, shown line by line | No |
| Disaster Mode | NOC picks a region; LifeLine suggests one when 5+ sites lose grid power | Yes |
| Flooded roads and dispatch plan | Highest priority first; a truck only if it arrives in time; flooded road = "cannot reach" | Yes |
| Coverage re-routing | Move users to healthy neighbours, up to 90% load; roll back | Yes |
| Wifi / fiber | Node down = its routers Unknown; weak / offline routers | No |
| Tickets | One ticket per fault; assign, escalate, notes, notify customers | Yes |
| Engineer jobs | Claim (skill must match, one job at a time), start, resolve, can't reach site | Yes |
| Repair verification | Engineer resolves → NOC verifies and closes (or reopens) | Yes |
| Customer reports | No login; grouped under a known outage or a new ticket; 5 in 15 min raises an alert | Yes |
| Emergency organisations | One click → P1 ticket, +10 on the site's priority, alert | Yes |
| Reports | Counts, time to close, SLA %, hospitals connected; CSV and print | Reads it |
| Alerts | Every action adds an alert; the dashboard updates when another window changes data | Yes |

## Demo story (about 5 minutes)

1. **NOC-1024 → Dashboard**: LifeLine suggests Disaster Mode for Chennai South coast.
2. **Disaster Mode**: Turn on → the plan sends Truck 1 to TWR-07 (hospital, 40 min left) first → Approve all.
3. Tick **Velachery bridge** as flooded → TWR-12 "Cannot reach" → **Re-route users** to TWR-09.
4. Second window, **Report a problem**: "Velachery" → it joins the known outage; the NOC dashboard shows it.
5. **FE-2031**: claim the AGG-01 fiber cut → start → resolve. **NOC**: ticket → **Verify & close**.
6. **HOSP-ADY-01**: raise an emergency → P1 on the NOC dashboard.
7. **Reports**.

## Next sprints

- Spring Boot REST API and PostgreSQL in place of localStorage.
- A live simulator for battery drain, signal changes and truck movement.
- Live updates to any device (WebSocket), a real map, and automatic repair verification.
