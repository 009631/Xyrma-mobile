/* ================= full-screen map: pan, zoom, marker (opens from the radar or the pause button) ================= */
const MAP = { on: false, z: 1, cx: WS / 2, cz: WS / 2, sel: null, pts: new Map(), moved: 0, W: 800, H: 400, dirty: true, tick: 0 };
const MAP_MIN = 1, MAP_MAX = 9;
const bm = $('bm'), bmx = bm.getContext('2d');
const mapScale = () => Math.min(MAP.W / (WS + HR - XW), MAP.H / (WS + R)) * .94 * MAP.z;
const mapWorld = p => { const s = mapScale(); return { x: MAP.cx + (p.x - MAP.W / 2) / s, z: MAP.cz + (p.y - MAP.H / 2) / s }; };
function mapClamp() { MAP.z = clamp(MAP.z, MAP_MIN, MAP_MAX); MAP.cx = clamp(MAP.cx, XW, WS + HR); MAP.cz = clamp(MAP.cz, -HR, WS + HR); MAP.dirty = true; }
function mapZoom(f, at) {   // zoom keeping the point under `at` still
  at = at || { x: MAP.W / 2, y: MAP.H / 2 };
  const w = mapWorld(at); MAP.z = clamp(MAP.z * f, MAP_MIN, MAP_MAX); const s = mapScale();
  MAP.cx = w.x - (at.x - MAP.W / 2) / s; MAP.cz = w.z - (at.y - MAP.H / 2) / s; mapClamp();
}
function mapPan(dx, dy) { const s = mapScale(); MAP.cx -= dx / s; MAP.cz -= dy / s; mapClamp(); }
function mapSelect(x, z) { MAP.sel = { x: clamp(x, XW, WS), z: clamp(z, 0, WS) }; mapInfo(); MAP.dirty = true; }
function mapInfo() {
  const p = MAP.sel || WP;
  $('pkset').hidden = !MAP.sel; $('pkdel').hidden = !WP;
  $('mhint').textContent = p ? (MAP.sel ? '' : 'Метка: ') + streetAt(p.x, p.z) + ' · ' + fmtDist(Math.hypot(p.x - P.x, p.z - P.z)) : 'Нажмите на карту, чтобы выбрать точку';
}
function openMap() {
  if (state !== 'play' && state !== 'settings' && state !== 'garage' && state !== 'menu') return;
  if (!MAP.on) { MAP.on = true; MAP.z = 1; MAP.cx = (XW + WS + HR) / 2; MAP.cz = WS / 2; MAP.sel = null; }
  MAP.pts.clear(); setState('map'); menu.hidden = true; $('bigmap').hidden = false; mapInfo(); MAP.dirty = true;
  const o = objective(); NAV.objRoute = o ? routeTo(o) : null; NAV.wpRoute = WP ? routeTo(WP) : null;
}
function closeMap() { if (!MAP.on) return; MAP.on = false; $('bigmap').hidden = true; setState('play'); }
function mapSetMarker() {
  if (!MAP.sel) return;
  WP = { x: MAP.sel.x, z: MAP.sel.z }; MAP.sel = null; NAV.rt = 0; NAV.manual = 8; NAV.wpRoute = routeTo(WP); mapInfo(); MAP.dirty = true; toast('Метка установлена', '');
}
function mapDelMarker() { WP = null; NAV.wpRoute = null; MAP.sel = null; mapInfo(); MAP.dirty = true; }

function drawMap() {
  const w = bm.clientWidth || 800, hh = bm.clientHeight || 400, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (bm.width !== Math.round(w * dpr) || bm.height !== Math.round(hh * dpr)) { bm.width = Math.round(w * dpr); bm.height = Math.round(hh * dpr); }
  bmx.setTransform(dpr, 0, 0, dpr, 0, 0);
  MAP.W = w; MAP.H = hh; MAP.dirty = false; PAL = palette(); PALT = T;
  const s = mapScale(), X = x => w / 2 + (x - MAP.cx) * s, Y = z => hh / 2 + (z - MAP.cz) * s, world = WS + R;
  const seen_ = (x, z, pad) => X(x) > -pad && X(x) < w + pad && Y(z) > -pad && Y(z) < hh + pad;
  bmx.fillStyle = '#0b0a16'; bmx.fillRect(0, 0, w, hh);
  bmx.fillStyle = css(PAL.land); bmx.fillRect(X(-HR), Y(-HR), world * s, world * s);
  bmx.fillStyle = css(PAL.hill); bmx.fillRect(X(XW), Y(-HR), (-HR - XW) * s + .6, world * s);
  if (MAP.z < 4) label(bmx, 'ЗАПАДНЫЙ ХРЕБЕТ', X((XW - HR) / 2), Y(5 * B - 90), 0, clamp(9 + MAP.z * 2, 10, 15), textCol(), []);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (!seen_((i + .5) * B, (j + .5) * B, B * s)) continue;
    const zn = zoneOf(i, j), col = zn === 'W' ? PAL.water : zn === 'B' ? PAL.sand : zn === 'F' ? PAL.wild : zn === 'R' ? PAL.hill : 'SPLHZ'.includes(zn) ? PAL.park : PAL.urban;
    const pad = zn === 'F' || zn === 'R' || zn === 'W' ? -HR : 0;
    bmx.fillStyle = css(col); bmx.fillRect(X(i * B + HR + pad), Y(j * B + HR + pad), (BS - 2 * pad) * s + .6, (BS - 2 * pad) * s + .6);
  }
  bmx.lineCap = 'round'; bmx.lineJoin = 'round';
  bmx.beginPath();
  for (let ax = 0; ax < 2; ax++) for (let k = 0; k <= N; k++) for (let m = 0; m < N; m++) {
    if (!segKept(ax, k, m)) continue;
    if (ax) { bmx.moveTo(X(k * B), Y(m * B)); bmx.lineTo(X(k * B), Y((m + 1) * B)); } else { bmx.moveTo(X(m * B), Y(k * B)); bmx.lineTo(X((m + 1) * B), Y(k * B)); }
  }
  bmx.strokeStyle = css(PAL.edge); bmx.lineWidth = Math.max(2.4, 27 * s); bmx.stroke();
  bmx.strokeStyle = css(PAL.road); bmx.lineWidth = Math.max(1.4, 20 * s); bmx.stroke();
  for (const [col, lw] of [[PAL.edge, Math.max(2.4, 18 * s)], [PAL.road, Math.max(1.4, 12 * s)]]) { bmx.strokeStyle = css(col); bmx.lineWidth = lw; for (const R2 of MT_ROADS) { bmx.beginPath(); R2.forEach((p, k) => { if (k) bmx.lineTo(X(p.x), Y(p.z)); else bmx.moveTo(X(p.x), Y(p.z)); }); bmx.stroke(); } }
  bmx.strokeStyle = css(PAL.trail); bmx.lineWidth = Math.max(1, 4 * s);
  for (const L of LOOPS) { bmx.beginPath(); L.pts.forEach((p, k) => { if (k % 4) return; if (k) bmx.lineTo(X(p.x), Y(p.z)); else bmx.moveTo(X(p.x), Y(p.z)); }); bmx.stroke(); }
  if (MAP.z >= 2) {   // building footprints appear when zoomed in
    bmx.fillStyle = css(PAL.bTop); bmx.strokeStyle = css(PAL.bSide); bmx.lineWidth = 1;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (!seen_((i + .5) * B, (j + .5) * B, B * s)) continue;
      for (const L of lots[i * N + j] || []) { bmx.fillRect(X(L.x0), Y(L.z0), (L.x1 - L.x0) * s, (L.z1 - L.z0) * s); bmx.strokeRect(X(L.x0), Y(L.z0), (L.x1 - L.x0) * s, (L.z1 - L.z0) * s); }
    }
  }
  for (const q of INTERIORS) { bmx.fillStyle = css([190, 150, 255]); bmx.fillRect(X(q.cx - q.hw), Y(q.cz - q.hd), q.hw * 2 * s, q.hd * 2 * s); }
  const zone = (x, z, rad, rgb) => { bmx.beginPath(); bmx.arc(X(x), Y(z), rad * s, 0, 6.29); bmx.fillStyle = 'rgba(' + rgb + ',' + (.14 + .12 * Math.abs(Math.sin(MAP.tick * .5))).toFixed(3) + ')'; bmx.fill(); bmx.strokeStyle = 'rgb(' + rgb + ')'; bmx.lineWidth = 2; bmx.stroke(); };
  if (heat > 0) zone(NAV.lastSeen.x, NAV.lastSeen.z, 45 + Math.ceil(heat) * 14, '61,139,255');
  if (GANG.on) zone(GANG.zx, GANG.zz, 70, '255,59,74');
  for (const [rt, col] of [[NAV.wpRoute, '#00E5FF'], [NAV.objRoute, '#ff3d9a']]) {
    if (!rt || rt.length < 2) continue;
    bmx.beginPath(); rt.forEach((p, k) => { if (k) bmx.lineTo(X(p.x), Y(p.z)); else bmx.moveTo(X(p.x), Y(p.z)); });
    bmx.strokeStyle = 'rgba(8,8,16,.6)'; bmx.lineWidth = 7; bmx.stroke(); bmx.strokeStyle = col; bmx.lineWidth = 4; bmx.stroke();
  }
  const boxes = [];
  if (MAP.z >= 2.4) {   // street names, only here (the radar stays clean)
    for (let ax = 0; ax < 2; ax++) for (let k = 0; k <= N; k++) for (let m = 0; m < N; m++) {
      if ((m + k) % 2 || !segKept(ax, k, m)) continue;
      const x = ax ? k * B : (m + .5) * B, z = ax ? (m + .5) * B : k * B; if (!seen_(x, z, 40)) continue;
      label(bmx, (ax ? STREET_V : STREET_H)[k], X(x), Y(z), ax ? -Math.PI / 2 : 0, 10, textCol(), boxes);
    }
  }
  if (MAP.z < 4) for (const a of AREAS) label(bmx, a[0], X((a[1] + a[2] + 1) / 2 * B), Y((a[3] + a[4] + 1) / 2 * B), 0, clamp(9 + MAP.z * 2, 10, 15), textCol(), boxes);
  for (const q of INTERIORS) { if (!q.tune) glyph(bmx, X(q.cx), Y(q.cz), 'door', '#35e0a1'); if (MAP.z >= 2.4) { label(bmx, q.name, X(q.cx), Y(q.cz) + 16, 0, 11, textCol(), null); for (const p of q.points) if (p.cd <= 6) glyph(bmx, X(p.x), Y(p.z), p.type, '#fff'); } }
  for (const c of ALLIES) glyph(bmx, X(c.x), Y(c.z), 'ally', c.ally, c.name[0]);
  for (const q of tuneShops()) { glyph(bmx, X(q.cx), Y(q.cz), 'tune', '#ff3d9a'); label(bmx, 'ТЮНИНГ', X(q.cx), Y(q.cz) - 17, 0, 11, textCol(), null); }
  for (const r of rareCars()) { glyph(bmx, X(r.x), Y(r.z), 'way', r.col); }
  for (const v of PARKED) if (v.mine) glyph(bmx, X(v.x), Y(v.z), 'ally', '#ffffff', 'Я');
  if (!RACE.on) glyph(bmx, X(RACE.start[0] * B), Y(RACE.start[1] * B), 'flag', '#fff');
  else for (const r of RACE.rivals) glyph(bmx, X(r.x), Y(r.z), 'rival', '#fff');
  if (FOCUS.t > 0) { for (const c of cops) glyph(bmx, X(c.x), Y(c.z), 'rival', '#3d8bff'); for (const c of GANG.cars) glyph(bmx, X(c.x), Y(c.z), 'rival', '#ff3b4a'); }
  const o = objective(); if (o) glyph(bmx, X(o.x), Y(o.z), 'pin', '#ff3d9a', o.label);
  if (WP) glyph(bmx, X(WP.x), Y(WP.z), 'way', '#00E5FF');
  bmx.save(); bmx.translate(X(P.x), Y(P.z)); bmx.rotate(P.a); bmx.beginPath(); bmx.moveTo(11, 0); bmx.lineTo(-8, -8); bmx.lineTo(-4, 0); bmx.lineTo(-8, 8); bmx.closePath(); bmx.fillStyle = '#fff'; bmx.strokeStyle = '#0c0e16'; bmx.lineWidth = 2; bmx.fill(); bmx.stroke(); bmx.restore();
  if (MAP.sel) {
    const x = X(MAP.sel.x), y = Y(MAP.sel.z);
    bmx.strokeStyle = '#00E5FF'; bmx.lineWidth = 2.5; bmx.beginPath(); bmx.arc(x, y, 11, 0, 6.29); bmx.moveTo(x - 20, y); bmx.lineTo(x - 6, y); bmx.moveTo(x + 6, y); bmx.lineTo(x + 20, y); bmx.moveTo(x, y - 20); bmx.lineTo(x, y - 6); bmx.moveTo(x, y + 6); bmx.lineTo(x, y + 20); bmx.stroke();
  }
}
/* ---------- touch, mouse, wheel ---------- */
bm.addEventListener('pointerdown', e => { e.preventDefault(); if (!MAP.pts.size) MAP.moved = 0; MAP.pts.set(e.pointerId, localXY(e, bm)); try { bm.setPointerCapture(e.pointerId); } catch (_) {} });
bm.addEventListener('pointermove', e => {
  const old = MAP.pts.get(e.pointerId); if (!old) return;
  const p = localXY(e, bm);
  if (MAP.pts.size === 1) { MAP.moved += Math.hypot(p.x - old.x, p.y - old.y); mapPan(p.x - old.x, p.y - old.y); }
  else {   // two fingers: pinch to zoom, drag to move
    const o = [...MAP.pts.entries()].find(q => q[0] !== e.pointerId)[1], d0 = Math.hypot(old.x - o.x, old.y - o.y), d1 = Math.hypot(p.x - o.x, p.y - o.y);
    MAP.moved = 99; mapPan((p.x - old.x) / 2, (p.y - old.y) / 2);
    if (d0 > 8) mapZoom(d1 / d0, { x: (p.x + o.x) / 2, y: (p.y + o.y) / 2 });
  }
  MAP.pts.set(e.pointerId, p);
});
bm.addEventListener('pointerup', e => {
  if (!MAP.pts.has(e.pointerId)) return;
  if (MAP.pts.size === 1 && MAP.moved < 10) { const w = mapWorld(localXY(e, bm)); mapSelect(w.x, w.z); }
  MAP.pts.delete(e.pointerId);
});
bm.addEventListener('pointercancel', e => { MAP.pts.delete(e.pointerId); });
bm.addEventListener('wheel', e => { e.preventDefault(); mapZoom(Math.exp(-e.deltaY * .0016), localXY(e, bm)); }, { passive: false });
$('zin').addEventListener('click', () => mapZoom(1.5));
$('zout').addEventListener('click', () => mapZoom(1 / 1.5));
$('zme').addEventListener('click', () => { MAP.cx = P.x; MAP.cz = P.z; MAP.z = Math.max(MAP.z, 3.2); mapClamp(); });
$('pkset').addEventListener('click', mapSetMarker);
$('pkdel').addEventListener('click', mapDelMarker);
$('pkno').addEventListener('click', closeMap);
function mapKey(e) {
  const d = { ArrowLeft: [50, 0], ArrowRight: [-50, 0], ArrowUp: [0, 50], ArrowDown: [0, -50] }[e.code];
  if (d) mapPan(d[0], d[1]);
  else if (e.code === 'Equal' || e.code === 'NumpadAdd') mapZoom(1.4);
  else if (e.code === 'Minus' || e.code === 'NumpadSubtract') mapZoom(1 / 1.4);
  else if (e.code === 'Enter') { e.preventDefault(); if (!MAP.sel) mapSelect(MAP.cx, MAP.cz); mapSetMarker(); }
  else if (e.code === 'Delete' || e.code === 'Backspace') mapDelMarker();
  else if ((e.code === 'Escape' || e.code === 'KeyM' || e.code === 'KeyP') && !e.repeat) { closeMap(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); }
}
