# LifeLine prototype (HTML, CSS, JavaScript only)

Clickable demo of **LifeLine: Unified Network Assurance and Disaster-Response Command Centre** (CMTS · Network Operations & Assurance, Groups 14 & 15).

- No backend, no database, no internet needed.
- All data is simulated in the browser and kept in `localStorage`, so every open window shows the same live state.
- Login is by **ID only** (no password, no code). The ID decides the role.

## How to run

1. Open `index.html` in Chrome or Edge (double-click it).
2. Click **Staff and emergency login** and sign in with an ID below.
3. Use **Demo controls** (bottom-right) to drive the story.

| ID | Role | Opens |
|---|---|---|
| NOC-1024 | NOC Operator | Command Centre |
| FE-2031 | Field Engineer (Fiber) | My jobs |
| FE-2032 to FE-2035 | Field Engineers (Power, RF) | My jobs |
| HOSP-ADY-01 | Emergency Organisation (Hospital, Adyar) | Facility page |
| POL-BSN-01, CAMP-GDY-01 | Emergency Organisations | Facility page |

Customers use `customer.html` without logging in.

## Pages (each has its own HTML, CSS and JS file)

| Page | Files | What it shows |
|---|---|---|
| Start | `index.html`, `css/index.css`, `js/index.js` | Entry, demo IDs, reset |
| 01 Login | `login.html`, `css/login.css`, `js/login.js` | ID-only sign-in and the ID mapping |
| 02 Command Centre | `dashboard.html`, `css/dashboard.css`, `js/dashboard.js` | KPIs, live map, "Waiting for your decision" strip, priority queue with re-route badges, clickable alerts |
| 03 Tower Health | `towers.html`, `css/towers.css`, `js/towers.js` | Every tower: status and reason, power, battery, fuel, time left, signal (dBm), load (%), priority; CSV export |
| 04 Tower detail | `tower-detail.html`, `css/tower-detail.css`, `js/tower-detail.js` | Battery and signal history, signal trend, load, "Why P1" score, coverage re-routing, dispatch, tickets |
| 05 Wifi / Fiber | `wifi.html`, `css/wifi.css`, `js/wifi.js` | Nodes, topology, latency, routers (Unknown behind a failed node, weak optical signal) |
| 06 Tickets | `tickets.html`, `css/tickets.css`, `js/tickets.js` | One queue, scores, SLA, complaints grouped under outages |
| 07 Ticket detail | `ticket-detail.html`, `css/ticket-detail.css`, `js/ticket-detail.js` | Status flow, verification, activity, engineer assignment |
| 08 Field engineer | `engineer.html`, `css/engineer.css`, `js/engineer.js` | Current job and route, claim, can't reach site, resolve, manual reading |
| 09 Customer portal | `customer.html`, `css/customer.css`, `js/customer.js` | Report by place search / "use my location" / draggable pin; track |
| 10 Disaster Mode | `disaster.html`, `css/disaster.css`, `js/disaster.js` | Choose the region (ready-made area, draw on map, or LifeLine suggestion), flood roads, resources, greedy dispatch plan |
| 11 Reports | `reports.html`, `css/reports.css`, `js/reports.js` | Hospitals connected, MTTR, SLA, verification; CSV and print |
| 12 Emergency org | `emergency.html`, `css/emergency.css`, `js/emergency.js` | Facility status, one-click emergency, own reports |

Shared by all pages: `css/common.css` (look and feel) and `js/common.js` (the simulated city, power model, priority score, Dijkstra routing, dispatch planner, tickets, login and the map drawing).

## Suggested demo (about 8 minutes)

1. Sign in as **NOC-1024**: calm city, everything green.
2. Demo controls → **1 · Cyclone hits**: 9 sites lose grid power. Disaster Mode stays **off**; LifeLine shows an orange **suggested region** and an alert.
3. Open **Disaster Mode** and choose the region: **Use LifeLine suggestion**, pick a **ready-made area**, or **Draw on map** (press and drag). Turn it on. Only sites inside the region get dispatch planning.
4. **Approve the dispatch plan**: Truck 3 goes to TWR-07 (hospital) first.
5. **Fiber cut on AGG-01**: one P1 ticket, 50 routers Unknown, complaints grouped.
6. **Flood Velachery bridge**: Truck 4 cannot reach TWR-12. The NOC sees a Critical alert, a "Re-route suggested" alert, an orange badge in the queue and a "Waiting for your decision" line. One click opens TWR-12 → **Re-route coverage** to TWR-09 and TWR-04.
7. **TWR-05 signal degrading**: early warning first, then Degraded below −100 dBm (RF ticket), then Down below −110 dBm with a re-route suggestion to TWR-02.
8. **TWR-04 overloaded**: load above 90% → congested, no longer offered as a re-route backup.
9. **AGG-02 high latency** / **RTR-0207 weak optical signal**: Fiber tickets; Wifi complaints group under them.
10. Demo controls → **Open customer portal**: search "Velachery", submit a report, see it grouped under the outage.
11. Demo controls → **Open engineer login** (or sign in as FE-2031 in another window): claim the AGG-01 job, Reached site, Mark repair resolved; after 10 simulated minutes it closes (try "Next repair is a fake fix" to see it reopen). Sign in as FE-2035 and press **Can't reach site** to see what the NOC gets.
12. Sign in as **HOSP-ADY-01** in another window and press the emergency button.
13. **Storm passes: grid restored**, then end on **Reports**.

## Rules the simulator uses

| Rule | Value | Result |
|---|---|---|
| Disaster region suggestion | 5 or more sites lose grid power within 15 min | Orange box + alert; the NOC decides |
| Low signal | below −100 dBm | Degraded, RF ticket, customers told "weak signal" |
| No usable signal | below −110 dBm | Down, re-route suggested |
| Early warning | signal will cross −100 dBm within 30 min at the current rate | Warning alert |
| Congestion | load above 90% | Degraded, not offered as a re-route backup |
| Re-route backup | Healthy neighbour in range; it may only be filled up to 90% | Shown on the tower page |
| High latency (fiber node) | above 150 ms | Degraded, Fiber ticket |
| Weak optical signal (router) | below −27 dBm | Fiber ticket |

The clock chip at the top changes speed: Pause, ×30 (1 simulated minute every 2 seconds), ×120. **Reset: calm city** in Demo controls starts over.

## Notes

- Everything is simulated; numbers are illustrative and change as the simulation runs.
- Customer reports store no personal data: a location rounded to about 500 m (mobile) or only the account number (Wifi).
- The real project uses Spring Boot, Angular and PostgreSQL; this prototype only shows the screens and logic.
