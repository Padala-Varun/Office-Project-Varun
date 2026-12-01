/* Disaster Mode: choose the region (ready-made, drawn, or suggested by LifeLine), flooded roads, resources and the greedy dispatch plan */
(function () {
  const $ = id => document.getElementById(id);
  const A = LL.actions;
  let pending = null;          // region the operator is choosing (not active yet)
  let drawMode = false, dragStart = null, lastDrawEnd = 0;

  // Only replace HTML when it changed, so buttons stay clickable during the 1-second refresh
  const setHTML = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };
  const siteIdsIn = r => Object.keys(LL.SITES).filter(id => LL.inRect(r, LL.SITES[id]));
  function describe(s, r) {
    const ids = siteIdsIn(r), hosp = LL.FACILITIES.filter(f => f.type === 'HOSPITAL' && LL.inRect(r, f)).length;
    const backup = ids.filter(id => !s.assets[id].grid).length;
    return `${ids.length} sites, ${hosp} hospital${hosp === 1 ? '' : 's'} inside · ${backup} on backup power`;
  }
  function customName(r) {
    const areas = [...new Set(siteIdsIn(r).map(id => LL.SITES[id].area))];
    return areas.length ? 'Custom: ' + areas.slice(0, 2).join(', ') + (areas.length > 2 ? ' +' + (areas.length - 2) + ' more' : '') : 'Custom area (no sites inside)';
  }

  $('preset').innerHTML = '<option value="">Ready-made area…</option>' + LL.PRESETS.map(p => `<option value="${p.id}">${p.name}</option>`).join('');

  function render(s, t) {
    const on = s.disaster.on, reg = s.disaster.region, sug = LL.suggestRegion(s, t);
    const lost = Object.keys(LL.SITES).filter(id => !s.assets[id].grid);

    // Top bar: what is active now
    $('dmBar').className = 'dm-bar' + (on ? ' on' : '');
    setHTML($('dmBar'), on
      ? `<b class="on">Disaster Mode ON</b><span><b>${LL.esc(reg.name)}</b> · since ${LL.fmtClock(s.disaster.since)} · ${describe(s, reg)} · ${Object.keys(s.blocked).length} road(s) flooded</span><span class="grow"></span><button class="btn ghost-red" id="dmOff">Turn off Disaster Mode</button>`
      : `<b>Disaster Mode off</b><span class="muted">${lost.length ? lost.length + ' site(s) have lost grid power. The NOC decides whether to turn on Disaster Mode and for which region.' : 'Calm city: every site is on grid power.'}</span>`);

    // LifeLine's suggestion, built from tower alarms
    setHTML($('suggestBox'), sug
      ? `<div class="suggest"><b>LifeLine suggestion</b><span>${sug.count} sites lost grid power within 15 minutes (${LL.esc(sug.areas.join(', '))}). ${on ? 'Some of them are <b>outside</b> the active region.' : 'Suggested region drawn in orange on the map.'}</span><span class="grow"></span>` +
        `<button class="btn sm dark" id="sugOn">${on ? 'Widen to the suggested region' : 'Turn on Disaster Mode for it'}</button><button class="btn sm" id="sugDismiss">Dismiss</button></div>`
      : '');

    // Region chooser
    $('useSuggest').disabled = !sug;
    $('useSuggest').title = sug ? '' : 'LifeLine suggests a region when 5 or more sites lose grid power within 15 minutes';
    $('drawBtn').classList.toggle('on', drawMode);
    $('drawBtn').textContent = drawMode ? 'Drag a box on the map…' : 'Draw on map';
    setHTML($('pendingInfo'), pending ? `Selected: <b>${LL.esc(pending.name)}</b> · ${describe(s, pending)}` : on ? '' : '<span class="muted">No region selected</span>');
    $('clearPending').hidden = !pending;
    const btn = $('applyRegion');
    btn.hidden = on && !pending;
    btn.disabled = !on && !pending;
    btn.textContent = on ? 'Apply new region' : 'Turn on Disaster Mode';

    // Map: active region (red), the one being chosen (blue), the suggestion (orange)
    $('map').classList.toggle('drawing', drawMode);
    $('mapHint').textContent = drawMode ? 'press and drag on the map to draw the region' : 'click any road to flood or clear it';
    LL.drawMap($('map'), {
      roads: !drawMode, proposals: true, pending, suggest: sug,
      suppressClick: () => drawMode || Date.now() - lastDrawEnd < 400,
      onRoad: seg => { A.toggleRoad(seg); LL.rerender(); },
      onSite: id => { if (id.startsWith('TWR')) location.href = 'tower-detail.html?id=' + id; }
    });
    const fl = Object.keys(s.blocked);
    setHTML($('flooded'), fl.length ? 'Flooded: ' + fl.map(id => `<b>${LL.esc(LL.roadName(id))}</b> <button class="btn sm" data-clear="${id}">Clear</button>`).join(' · ') : 'No flooded roads. Click a road on the map to mark it flooded.');

    // Resources
    $('resources').innerHTML = '<tr><th>Resource</th><th>Status</th><th>Task</th></tr>' + LL.RESOURCES.map(r => {
      const p = LL.resourcePos(s, r, t), k = p.task;
      const stt = !k ? '<span class="ok b">Free</span>' : k.status === 'CONNECTED' ? '<span class="b">Connected</span>' : '<span class="deg b">En route</span>';
      const task = !k ? 'Waiting · ' + LL.nodePlace(s.resNode[r.id]) : k.status === 'CONNECTED' ? `${k.site} · powering site` : `${k.site} · ETA ${LL.fmtLeft(k.eta - t)}`;
      return `<tr><td class="b">${r.id}<div class="muted small">${r.type}</div></td><td>${stt}</td><td>${task}</td></tr>`;
    }).join('');

    // Sites on backup power that the region leaves out
    const outside = on ? lost.filter(id => !LL.inRegion(s, LL.SITES[id])) : [];
    $('outside').textContent = outside.length ? `${outside.length} site(s) on backup power are outside the region (${outside.join(', ')}): widen the region to plan for them.` : '';

    // Plan rows + active tasks (not redrawn while an override dropdown is open)
    if ($('plan').contains(document.activeElement)) return;
    const rows = LL.plan(s, t);
    const busyFree = LL.RESOURCES.filter(r => !LL.resourcePos(s, r, t).task);
    $('planNote').textContent = on ? `re-planned ${LL.fmtClock(t)}` : '';
    let html = '<tr><th>#</th><th>Site</th><th>Serves</th><th>Score</th><th>Time left</th><th>Resource</th><th>ETA</th><th>Reason</th><th>Action</th></tr>';
    let n = 0;
    rows.forEach(r => {
      const d = LL.SITES[r.site], fac = LL.servedFacilities(r.site).map(f => f.name.split(',')[0]).join(', ');
      const serves = (fac ? fac + ' · ' : '') + (d.kind === 'tower' ? d.subs.toLocaleString('en-IN') + ' subs' : d.customers + ' customers');
      const left = r.down ? '<span class="down b">Down</span>' : `<span class="${r.left < 45 ? 'down b' : ''}">${LL.fmtLeft(r.left)}</span>`;
      let res = '—', eta = '—', act = '';
      if (r.kind === 'PLAN') {
        res = `<select data-ovr="${r.site}">${busyFree.map(x => `<option value="${x.id}" ${x.id === r.res ? 'selected' : ''}>${x.id}</option>`).join('')}<option value="">Auto</option></select>`;
        eta = LL.fmtLeft(r.eta);
        act = `<span class="kind plan">Planned</span> <button class="btn dark sm" data-approve="${r.site}">Approve</button>`;
      } else if (r.kind === 'QUEUED') act = '<span class="kind wait">Queued</span>';
      else act = `<span class="kind lost">Cannot save</span>${d.kind === 'tower' ? ` <a class="small" href="tower-detail.html?id=${r.site}#reroute">${s.reroutes[r.site] ? 'Re-routed' : 'Re-route'}</a>` : ''}`;
      html += `<tr><td>${++n}</td><td class="b"><a href="tower-detail.html?id=${r.site}">${r.site}</a></td><td>${LL.esc(serves)}</td><td class="b ${r.prio.toLowerCase()}">${r.score}</td><td>${left}</td><td>${res}</td><td>${eta}</td><td>${LL.esc(r.reason)}</td><td>${act}</td></tr>`;
    });
    s.tasks.filter(k => k.status === 'EN_ROUTE' || k.status === 'CONNECTED').forEach(k => {
      const p = LL.power(s, k.site, t, true);
      html += `<tr><td>${++n}</td><td class="b"><a href="tower-detail.html?id=${k.site}">${k.site}</a></td><td class="muted">${LL.esc(k.reason.split(';')[0])}</td><td>—</td><td>${LL.fmtLeft(p.left)}</td><td>${k.res}</td><td>${k.status === 'EN_ROUTE' ? LL.fmtLeft(k.eta - t) : 'Arrived ' + LL.fmtClock(k.arrivedAt)}</td><td class="muted">${LL.esc(k.reason)}</td><td><span class="kind go">${k.status === 'EN_ROUTE' ? 'En route' : 'Connected'}</span></td></tr>`;
    });
    if (n === 0) html += `<tr><td colspan="9" class="empty">${on ? 'No site inside the region needs a resource right now.' : 'Turn on Disaster Mode for a region to build a dispatch plan.'}</td></tr>`;
    $('plan').innerHTML = html;
    $('approveAll').disabled = !rows.some(r => r.kind === 'PLAN');
  }

  // Drawing a region: press, drag, release on the map
  const map = $('map');
  map.addEventListener('pointerdown', e => {
    if (!drawMode) return;
    e.preventDefault();
    const p = LL.toMapPoint(map, e);
    dragStart = p; pending = { x: p.x, y: p.y, w: 0, h: 0, name: 'Drawing…' };
    map.setPointerCapture(e.pointerId);
  });
  map.addEventListener('pointermove', e => {
    if (!drawMode || !dragStart) return;
    const p = LL.toMapPoint(map, e);
    const x = Math.max(0, Math.min(dragStart.x, p.x)), y = Math.max(0, Math.min(dragStart.y, p.y));
    pending = { x: Math.round(x), y: Math.round(y), w: Math.round(Math.min(545, Math.max(dragStart.x, p.x)) - x), h: Math.round(Math.min(260, Math.max(dragStart.y, p.y)) - y), name: 'Drawing…' };
    LL.rerender();
  });
  map.addEventListener('pointerup', () => {
    if (!drawMode || !dragStart) return;
    dragStart = null; drawMode = false; lastDrawEnd = Date.now();
    if (!pending || pending.w < 20 || pending.h < 20) { pending = null; LL.toast('Drag a bigger box to draw a region'); }
    else { pending.name = customName(pending); pending.src = 'drawn'; }
    LL.rerender();
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const s = LL.state, t = LL.now(s);
    if (b.id === 'dmOff') { if (confirm('Turn off Disaster Mode? Dispatch planning stops; trucks already out keep going.')) A.disasterOff(); }
    else if (b.id === 'drawBtn') { drawMode = !drawMode; if (drawMode) LL.toast('Press and drag on the map to draw the region'); }
    else if (b.id === 'useSuggest') { const sg = LL.suggestRegion(s, t); if (sg) { pending = Object.assign({}, sg, { src: 'suggested' }); $('preset').value = ''; } }
    else if (b.id === 'clearPending') { pending = null; $('preset').value = ''; }
    else if (b.id === 'applyRegion' && pending) { A.disasterOn(pending); pending = null; $('preset').value = ''; }
    else if (b.id === 'sugOn') { A.disasterOn(LL.suggestRegion(s, t)); pending = null; }
    else if (b.id === 'sugDismiss') { A.dismissSuggestion(); LL.toast('Suggestion dismissed'); }
    else if (b.id === 'approveAll') A.approveAll();
    else if (b.dataset.approve) { A.approve(b.dataset.approve); LL.toast('Dispatch approved for ' + b.dataset.approve); }
    else if (b.dataset.clear) A.toggleRoad(b.dataset.clear);
    else return;
    LL.rerender();
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'preset') {
      const p = LL.PRESETS.filter(x => x.id === e.target.value)[0];
      pending = p ? Object.assign({}, p, { src: 'preset' }) : null; drawMode = false;
      LL.rerender(); return;
    }
    const sel = e.target.closest('select[data-ovr]');
    if (sel) { A.override(sel.dataset.ovr, sel.value); LL.toast(sel.value ? 'Override: ' + sel.value + ' for ' + sel.dataset.ovr : 'Back to automatic choice'); LL.rerender(); }
  });

  LL.boot({ roles: ['NOC'], shell: 'noc', active: 'disaster', title: 'Disaster Mode and resources', render });
})();
