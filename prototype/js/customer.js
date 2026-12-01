/* Customer portal: no login, minimal personal data, location by search / "use my location" / draggable pin */
(function () {
  const $ = id => document.getElementById(id);
  const A = LL.actions;
  let svc = 'MOBILE', pin = null, dragging = false, people = '2 to 10', placeType = 'Home', lastRef = null;

  $('mIssue').innerHTML = LL.ISSUES_MOBILE.map(x => `<option>${x}</option>`).join('');
  $('wIssue').innerHTML = LL.ISSUES_WIFI.map(x => `<option>${x}</option>`).join('');
  const sample1 = LL.ROUTERS.filter(r => r.node === 'AGG-01')[4], sample2 = LL.ROUTERS.filter(r => r.node === 'AGG-02')[7];
  $('demoAcc').innerHTML = `Demo accounts: <a href="#" data-acc="${sample1.account}">${sample1.account}</a> (AGG-01) · <a href="#" data-acc="${sample2.account}">${sample2.account}</a> (AGG-02)`;

  function areaName(x, y) {
    let best = null, bd = Infinity;
    LL.PLACES.filter(p => p.type === 'Area').forEach(p => { const d = LL.dist([x, y], [p.x, p.y]); if (d < bd) { bd = d; best = p; } });
    return best ? best.name : 'your area';
  }
  function setPin(x, y, label) { pin = { x: Math.max(5, Math.min(540, x)), y: Math.max(5, Math.min(255, y)), label: label || null }; LL.rerender(); }

  function render(s, t) {
    // Map + location summary
    LL.drawMap($('map'), { pin: pin, complaints: false, public: true, onClick: (x, y) => { if (!dragging) setPin(x, y); } });
    if (pin) {
      const tw = LL.servingTower(pin.x, pin.y), st = LL.status(s, tw.id, t), rr = s.reroutes[tw.id];
      $('where').innerHTML = `<b>${LL.esc(pin.label || areaName(pin.x, pin.y))}</b> · served by ${tw.id} · <span class="muted">only this ~500 m area is stored</span>`;
      $('mOutage').innerHTML = (st === 'Down' || st === 'Unknown' || rr)
        ? `<div class="callout"><b>Known outage here:</b> ${rr ? 'coverage is being moved to nearby towers (' + rr.to.map(o => o.id).join(', ') + ')' : 'engineers are working on it'}. Your report is added to the outage; no new ticket is needed.</div>`
        : st === 'Degraded' ? `<div class="info">${!s.assets[tw.id].grid ? 'Your tower is running on backup power. Service may drop; report it if it does.' : LL.loadPct(s, tw.id) > LL.RULES.congested ? 'Your tower is very busy right now (many users nearby). Calls and data may be slow.' : 'Signal from your tower is weak. Engineers have been alerted; report it if service drops.'}</div>` : '';
    }
    // Wifi account check
    const r = LL.routerByAccount($('acc').value);
    if ($('acc').value.trim().length >= 6) {
      if (!r) { $('accInfo').innerHTML = '<span class="down">Account not found.</span> Check the number on your bill.'; $('wOutage').innerHTML = ''; }
      else {
        const nst = LL.status(s, r.node, t);
        $('accInfo').textContent = `Router found on fiber node ${r.node} (${LL.SITES[r.node].area}). Nothing else is stored.`;
        $('wOutage').innerHTML = nst === 'Down' ? `<div class="callout"><b>Known outage in your area</b><br>Fiber node ${r.node} is down. Engineers are working on it. Your report is added to the outage; no new ticket is needed.</div>`
          : s.routersOff[r.id] != null ? '<div class="info">Your router is offline. A ticket is already open for it.</div>'
          : s.routersWeak[r.id] != null ? '<div class="info">The fiber signal to your router is weak. A ticket is already open for it.</div>'
          : nst === 'Degraded' && s.assets[r.node].latency > LL.RULES.highLatency ? '<div class="info">Internet in your area is slow right now. Engineers are working on it.</div>' : '';
      }
    } else { $('accInfo').textContent = 'Used only to find your router; nothing else is stored.'; $('wOutage').innerHTML = ''; }

    // Track
    if (lastRef) showTrack(s, t, lastRef);

    // Outages near you
    const items = [];
    LL.TOWERS.forEach(d => { const st = LL.status(s, d.id, t); if (st === 'Down' || st === 'Unknown' || s.reroutes[d.id]) items.push([`<b>Mobile</b> · ${d.area}`, s.reroutes[d.id] ? 'Coverage moved to nearby towers' : st === 'Unknown' ? 'Checking the tower' : 'Engineers working on it', s.reroutes[d.id] ? 'Re-routed' : 'Active', s.reroutes[d.id] ? 'deg' : 'down']); });
    LL.AGGS.forEach(d => {
      const st = LL.status(s, d.id, t), up = s.tickets.filter(k => k.asset === d.id && k.fault === 'UPLINK' && k.status === 'VERIFYING')[0];
      if (st === 'Down') items.push([`<b>Wifi</b> · ${d.area}`, 'Fiber node down; engineers working on it', 'Active', 'down']);
      else if (up) items.push([`<b>Wifi</b> · ${d.area}`, 'Repair being verified', 'Verifying', 'ver']);
    });
    $('outages').innerHTML = items.length ? items.map(i => `<div class="out"><span>${i[0]}<br><span class="small muted">${i[1]}</span></span><span class="b small ${i[3]}">${i[2]}</span></div>`).join('') : '<div class="muted">No known outages right now.</div>';
  }

  function showTrack(s, t, ref) {
    const c = s.complaints.filter(x => x.ref.toUpperCase() === ref.toUpperCase())[0];
    if (!c) { $('track').innerHTML = '<div class="muted">No report with that code.</div>'; return; }
    const k = LL.ticketById(s, c.ticket);
    const stage = c.status === 'Resolved' || (k && k.status === 'CLOSED') ? 3 : k && (k.status === 'IN_PROGRESS' || k.status === 'VERIFYING') ? 2 : k && k.assignee ? 1 : 0;
    const steps = ['Received', 'Assigned', 'In progress', 'Resolved'];
    const where = c.service === 'WIFI' ? 'Wifi · ' + (LL.SITES[c.node] ? LL.SITES[c.node].area : '') : 'Mobile · ' + (c.gx != null ? areaName(c.gx, c.gy) : '');
    $('track').innerHTML = `<div class="kv"><b>${LL.esc(c.issue)} · ${LL.esc(where)}</b><span class="muted">${LL.fmtClock(c.at)}</span></div>
      <div class="stepper" style="margin:8px 0">${steps.map((x, i) => `<div class="${i < stage ? 'done' : i === stage ? (stage === 3 ? 'done' : 'cur') : ''}">${x}</div>`).join('')}</div>
      <div class="small muted">${k && k.fault !== 'CUSTOMER' ? 'Linked to outage ' + k.id + '.' : 'Our team is checking reports from your area.'}${k && k.notified ? ' Notice from the NOC: the outage is confirmed and engineers are working on it.' : ''}${k && k.status === 'VERIFYING' ? ' The repair is being verified.' : ''}</div>`;
  }

  // Service switch
  $('service').addEventListener('click', e => {
    const b = e.target.closest('button[data-svc]'); if (!b) return;
    svc = b.dataset.svc;
    [...$('service').children].forEach(x => x.classList.toggle('on', x === b));
    $('mobile').hidden = svc !== 'MOBILE'; $('wifi').hidden = svc !== 'WIFI';
  });
  // Place search
  const sugg = $('sugg');
  function matches(q) { q = q.trim().toLowerCase(); if (!q) return []; return LL.PLACES.filter(p => p.name.toLowerCase().includes(q) || (p.pin && p.pin.startsWith(q))).slice(0, 6); }
  $('place').addEventListener('input', () => {
    const m = matches($('place').value);
    sugg.innerHTML = m.map((p, i) => `<div data-i="${i}" class="${i === 0 ? 'on' : ''}"><span>${p.name}</span><span class="muted">${p.type}${p.pin ? ' · ' + p.pin : ''}</span></div>`).join('');
    sugg.style.display = m.length ? 'block' : 'none';
    sugg._m = m;
  });
  function pick(p) { $('place').value = p.name; sugg.style.display = 'none'; setPin(p.x, p.y, p.name); }
  sugg.addEventListener('mousedown', e => { const d = e.target.closest('[data-i]'); if (d) pick(sugg._m[+d.dataset.i]); });
  $('place').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const m = matches($('place').value); if (m[0]) pick(m[0]); else LL.toast('No place found. Try an area name or a 6-digit pincode.'); } });
  $('place').addEventListener('blur', () => setTimeout(() => { sugg.style.display = 'none'; }, 150));
  $('locate').onclick = () => { setPin(425, 196, 'Velachery'); $('place').value = ''; LL.toast('Location found: Velachery (simulated for the demo; a real browser asks permission first)'); };
  // Drag the pin
  const svg = $('map');
  function toMap(e) { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); }
  svg.addEventListener('pointerdown', e => { if (!pin) return; const p = toMap(e); if (LL.dist([p.x, p.y], [pin.x, pin.y - 10]) < 22) { dragging = true; svg.setPointerCapture(e.pointerId); } });
  svg.addEventListener('pointermove', e => { if (!dragging) return; const p = toMap(e); pin = { x: Math.max(5, Math.min(540, p.x)), y: Math.max(5, Math.min(255, p.y + 10)), label: null }; LL.rerender(); });
  svg.addEventListener('pointerup', () => { if (dragging) setTimeout(() => { dragging = false; }, 0); });
  // Chips and segments
  $('people').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; people = b.textContent; [...$('people').children].forEach(x => x.classList.toggle('on', x === b)); });
  $('placeType').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; placeType = b.textContent; [...$('placeType').children].forEach(x => x.classList.toggle('on', x === b)); });
  $('acc').addEventListener('input', () => LL.rerender());
  $('demoAcc').addEventListener('click', e => { const a = e.target.closest('[data-acc]'); if (a) { e.preventDefault(); $('acc').value = a.dataset.acc; LL.rerender(); } });

  function done(out) {
    if (out.error) { LL.toast(out.error); return; }
    lastRef = out.ref; $('ref').value = out.ref;
    $('done').hidden = false;
    $('done').innerHTML = `<h3>Report received</h3><div class="ref">${out.ref}</div><div class="small" style="margin-top:6px">${out.grouped ? 'Added to a known outage (' + out.ticket + '). No new ticket was needed.' : 'Our team will check reports from your area (' + out.ticket + ').'} Keep this code to track your report.</div>`;
    LL.rerender();
  }
  $('mSubmit').onclick = () => {
    if (!pin) { LL.toast('Please set your location first'); return; }
    done(A.complaint({ service: 'MOBILE', x: pin.x, y: pin.y, issue: $('mIssue').value, place: placeType, people: people, note: $('mNote').value }));
    $('mNote').value = '';
  };
  $('wSubmit').onclick = () => {
    if (!LL.routerByAccount($('acc').value)) { LL.toast('Please enter a valid account number'); return; }
    done(A.complaint({ service: 'WIFI', account: $('acc').value, issue: $('wIssue').value, note: $('wNote').value }));
    $('wNote').value = '';
  };
  $('trackBtn').onclick = () => { lastRef = $('ref').value.trim(); LL.rerender(); };
  $('ref').addEventListener('keydown', e => { if (e.key === 'Enter') { lastRef = $('ref').value.trim(); LL.rerender(); } });

  LL.boot({ shell: 'simple', title: 'Support · report a network problem', demo: false, clock: false, render });
})();
