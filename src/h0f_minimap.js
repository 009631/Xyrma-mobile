/* ================= radar: tilted 3D city on a 2D canvas + interior floor plan =================
   Own design (shape, palette, glyphs). Drawn on a separate UI canvas, so it never touches the 3D scene. */
const mm = $('mm'), mctx = mm.getContext('2d');
const STREET_H = ['Северная ул.', 'ул. Кипарисов', 'Лимонная ул.', 'Старый тракт', 'пр. Фламинго', 'Закатное шоссе', 'Коралловый пр.', 'Портовая ул.', 'Лагунная ул.', 'Маячная ул.', 'наб. Ракушек', 'Песчаная аллея', 'Океанский б-р'];
const STREET_V = ['Болотная дорога', 'ул. Цапель', 'Эндуро-шоссе', 'Холмовая ул.', 'Садовая ул.', 'пр. Неона', 'Банковская ул.', 'дамба Бриз', 'Яхтенная ул.', 'Стеклянный пр.', 'Пальмовый пр.', 'Докерская ул.', 'Восточный объезд'];
/* [name, first column, last column, first row, last row] in blocks */
const AREAS = [['ХОЛМЫ СЬЕРРА', 0, 3, 0, 3], ['ДИКИЕ ПОЛЯ', 0, 3, 4, 6], ['ЮЖНЫЕ ГРЯДЫ', 0, 3, 7, 9], ['ТОПИ', 0, 3, 10, 11], ['ТИХИЕ САДЫ', 4, 8, 0, 1], ['СТАРЫЙ ГОРОД', 4, 6, 2, 4], ['ДАУНТАУН', 7, 9, 2, 6], ['ПРОМЗОНА', 9, 11, 0, 1], ['СТАДИОН', 10, 11, 2, 5], ['НИЖНИЙ КВАРТАЛ', 4, 6, 5, 6], ['МАЯЧНЫЙ БЕРЕГ', 4, 5, 7, 9], ['ЗАЛИВ БРИЗ', 6, 9, 7, 9], ['ПОРТ', 10, 11, 6, 9], ['КОРАЛЛОВЫЙ ПЛЯЖ', 4, 11, 10, 11]];
const areaAt = (x, z) => { if (x < -HR) return 'ЗАПАДНЫЙ ХРЕБЕТ'; const i = clamp(Math.floor(x / B), 0, N - 1), j = clamp(Math.floor(z / B), 0, N - 1), a = AREAS.find(q => i >= q[1] && i <= q[2] && j >= q[3] && j <= q[4]); return a ? a[0] : 'ПРИГОРОД'; };
function streetAt(x, z) { const h_ = Math.round(z / B), v = Math.round(x / B); return Math.abs(z - h_ * B) < Math.abs(x - v * B) ? STREET_H[clamp(h_, 0, N)] : STREET_V[clamp(v, 0, N)]; }
/* ---------- palette follows the scene: hour, cloud, rain, fog ---------- */
const DAYP = { land: [206, 201, 188], urban: [224, 219, 209], park: [168, 204, 152], wild: [184, 188, 136], hill: [150, 134, 92], water: [128, 184, 222], sand: [236, 217, 168], road: [255, 255, 255], edge: [160, 157, 148], bTop: [240, 236, 228], bSide: [160, 153, 142], trail: [156, 108, 66], room: [236, 232, 222], wall: [88, 90, 102] };
const NITP = { land: [20, 24, 36], urban: [29, 34, 52], park: [22, 50, 44], wild: [34, 46, 38], hill: [72, 66, 54], water: [10, 34, 68], sand: [66, 58, 52], road: [98, 108, 142], edge: [10, 13, 24], bTop: [70, 82, 120], bSide: [36, 44, 72], trail: [168, 132, 92], room: [38, 44, 66], wall: [190, 198, 226] };
let PAL = null, PALT = 0;
function palette() {
  const d = ENV.day, c = ENV.cloud, r = ENV.rain, f = ENV.fog, w = ENV.warm, out = {};
  for (const k in DAYP) {
    let v = [0, 1, 2].map(i => NITP[k][i] + (DAYP[k][i] - NITP[k][i]) * d);
    const mixTo = (t, a) => { v = v.map((q, i) => q + (t[i] - q) * a); };
    mixTo([255, 148, 108], w * .14);
    const g = v[0] * .3 + v[1] * .55 + v[2] * .15; mixTo([g, g, g * 1.06], c * .45);
    mixTo([36, 56, 88], r * .3); mixTo([120 + 80 * d, 126 + 80 * d, 138 + 80 * d], f * .34);
    out[k] = v;
  }
  out.light = d > .55;
  return out;
}
const css = (v, m, a) => 'rgba(' + Math.round(v[0] * (m || 1)) + ',' + Math.round(v[1] * (m || 1)) + ',' + Math.round(v[2] * (m || 1)) + ',' + (a == null ? 1 : a) + ')';
const textCol = () => PAL.light ? '#23262f' : '#e6eaf8', haloCol = () => PAL.light ? 'rgba(255,255,255,.85)' : 'rgba(8,10,20,.85)';
function fitCanvas(cv_, ctx) {
  const w = cv_.clientWidth || 220, h_ = cv_.clientHeight || 156, s = Math.min(2.5, (window.devicePixelRatio || 1) * hudZoom());
  if (cv_.width !== Math.round(w * s) || cv_.height !== Math.round(h_ * s)) { cv_.width = Math.round(w * s); cv_.height = Math.round(h_ * s); }
  ctx.setTransform(s, 0, 0, s, 0, 0); return [w, h_];
}
function poly(ctx, pts, fill, stroke, lw) {
  if (pts.some(p => !p)) return;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
}
function label(ctx, text, x, y, ang, size, col, boxes) {
  ctx.font = '700 ' + size + 'px "Exo 2",system-ui,sans-serif';
  const w = (ctx.measureText(text) || {}).width || text.length * size * .55;
  if (boxes) { const b = [x - w / 2, y - size / 2 - 1, x + w / 2, y + size / 2 + 1]; if (boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return; boxes.push(b); }
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.strokeStyle = haloCol(); ctx.lineWidth = 3; ctx.strokeText(text, 0, 0); ctx.fillStyle = col; ctx.fillText(text, 0, 0); ctx.restore();
}
/* ---------- glyphs ---------- */
function glyph(ctx, x, y, kind, col, txt) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 1.6; ctx.strokeStyle = '#0c0e16'; ctx.fillStyle = col;
  const circ = r => { ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.29); ctx.fill(); ctx.stroke(); };
  const word = (t, c, s) => { ctx.fillStyle = c; ctx.font = '700 ' + (s || 9) + 'px "Exo 2",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, .5); };
  if (kind === 'pin') { ctx.beginPath(); ctx.moveTo(0, 2); ctx.bezierCurveTo(-11, -9, -7, -18, 0, -18); ctx.bezierCurveTo(7, -18, 11, -9, 0, 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.translate(0, -11); word(txt || '', '#1a0612', 9); }
  else if (kind === 'way') { ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, 0); ctx.lineTo(0, 8); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#0c0e16'; ctx.fillRect(-1.5, -1.5, 3, 3); }
  else if (kind === 'ally') { circ(7); word(txt, '#0c0e16'); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 8.4, 0, 6.29); ctx.stroke(); }
  else if (kind === 'rival') { ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(6, 5); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (kind === 'flag') { ctx.fillStyle = '#fff'; ctx.fillRect(-6, -6, 12, 12); ctx.fillStyle = '#14161f'; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if ((a + b) % 2 === 0) ctx.fillRect(-6 + a * 4, -6 + b * 4, 4, 4); ctx.strokeRect(-6, -6, 12, 12); }
  else if (kind === 'door') { ctx.fillStyle = '#35e0a1'; ctx.fillRect(-5, -6, 10, 12); ctx.strokeRect(-5, -6, 10, 12); ctx.fillStyle = '#0c2a1e'; ctx.fillRect(-2, -3, 4, 9); }
  else if (kind === 'repair') { ctx.fillStyle = '#35e0a1'; circ(7); ctx.fillStyle = '#0c2a1e'; ctx.fillRect(-4, -1.3, 8, 2.6); ctx.fillRect(-1.3, -4, 2.6, 8); }
  else if (kind === 'tune') { circ(8); word('⚙', '#210a14', 11); }
  else if (kind === 'stash') { ctx.fillStyle = '#ffd23a'; circ(7); word('$', '#2a2000', 10); }
  else { circ(3.5); }
  ctx.restore();
}
const fmtDist = d => d < 1000 ? Math.round(d / 5) * 5 + ' м' : (d / 1000).toFixed(1).replace('.', ',') + ' км';
const routeLen = r => r.reduce((s, p, i) => i ? s + Math.hypot(p.x - r[i - 1].x, p.z - r[i - 1].z) : 0, 0);
/* ---------- 3D radar ---------- */
function drawRadar(ctx, W, H) {
  const d0 = 260, ca = Math.cos(camA), sa = Math.sin(camA), span = 175 + Math.min(95, Math.abs(P.v) * 2), F = d0 * W / span, cp = Math.cos(.96), sp_ = Math.sin(.96), ox = W / 2, oy = H * .66, R_ = span * 1.2;
  const proj = (x, y, z) => { const dx = x - P.x, dz = z - P.z, f = dx * ca + dz * sa, r = -dx * sa + dz * ca, yy = y - P.y, dep = d0 + f * cp - yy * sp_; if (dep < 40) return null; return [ox + F * r / dep, oy - F * (f * sp_ + yy * cp) / dep]; };
  const fwd = (x, z) => (x - P.x) * ca + (z - P.z) * sa, side = (x, z) => -(x - P.x) * sa + (z - P.z) * ca;
  const rect = (x0, z0, x1, z1, y) => [proj(x0, y, z0), proj(x1, y, z0), proj(x1, y, z1), proj(x0, y, z1)];
  const gy = (x, z) => groundY(x, z);
  ctx.fillStyle = css(PAL.land); ctx.fillRect(0, 0, W, H);
  const i0 = Math.max(0, Math.floor((P.x - R_) / B)), i1 = Math.min(N - 1, Math.floor((P.x + R_) / B)), j0 = Math.max(0, Math.floor((P.z - R_) / B)), j1 = Math.min(N - 1, Math.floor((P.z + R_) / B));
  const wild = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const zn = zoneOf(i, j), x0 = i * B + HR, z0 = j * B + HR;
    if (zn === 'F' || zn === 'R') { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const cx = x0 + a * BS / 3, cz = z0 + b * BS / 3; wild.push([cx, cz, fwd(cx + BS / 6, cz + BS / 6)]); } continue; }
    const col = zn === 'W' ? PAL.water : zn === 'B' ? PAL.sand : 'SPLHZ'.includes(zn) ? PAL.park : PAL.urban;
    poly(ctx, rect(x0, z0, x0 + BS, z0 + BS, 0), css(col));
  }
  if (P.x - R_ < HR) { const q = BS / 3; for (let cx = Math.floor((P.x - R_) / q) * q; cx < HR; cx += q) { if (cx < XW) continue; for (let cz = Math.max(0, Math.floor((P.z - R_) / q) * q); cz < Math.min(WS - q, P.z + R_); cz += q) wild.push([cx, cz, fwd(cx + q / 2, cz + q / 2), Math.min(q, HR - cx), q]); } }
  /* roads, water strips */
  for (let ax = 0; ax < 2; ax++) for (let k = 0; k <= N; k++) for (let m = 0; m < N; m++) {
    const cx = ax ? k * B : m * B + B / 2, cz = ax ? m * B + B / 2 : k * B; if (Math.abs(cx - P.x) > R_ + 70 || Math.abs(cz - P.z) > R_ + 70) continue;
    const a0 = m * B - 1, a1 = (m + 1) * B + 1, c = k * B, q = (hw, l0, l1) => ax ? rect(c - hw, l0, c + hw, l1, 0) : rect(l0, c - hw, l1, c + hw, 0);
    if (segKept(ax, k, m)) { poly(ctx, q(14, a0, a1), css(PAL.edge)); poly(ctx, q(10.5, a0, a1), css(PAL.road)); }
    else { const bb = segBlocks(ax, k, m); if (bb.includes('W') && !bb.includes('F') && !bb.includes('R')) poly(ctx, q(HR, m * B + HR, (m + 1) * B - HR), css(PAL.water)); else wild.push([ax ? c - HR : m * B + HR, ax ? m * B + HR : c - HR, fwd(cx, cz), ax ? R : BS, ax ? BS : R]); }
  }
  /* hills as real relief, far to near */
  wild.sort((a, b) => b[2] - a[2]);
  for (const [x, z, , w_, h_] of wild) {
    const w = w_ || BS / 3, d = h_ || BS / 3, y00 = gy(x, z), y10 = gy(x + w, z), y11 = gy(x + w, z + d), y01 = gy(x, z + d), avg = (y00 + y10 + y11 + y01) / 4;
    const t = clamp(avg / 22, 0, 1), col = [0, 1, 2].map(i => PAL.wild[i] + (PAL.hill[i] - PAL.wild[i]) * t), sh = clamp(1 + (y00 - y11) / 45, .72, 1.28), fill = css(col, sh);
    poly(ctx, [proj(x, y00, z), proj(x + w, y10, z), proj(x + w, y11, z + d), proj(x, y01, z + d)], fill, fill, .8);
  }
  for (const [col, lw] of [[PAL.edge, 7], [PAL.road, 4.5]]) {
    ctx.strokeStyle = css(col); ctx.lineWidth = lw; ctx.beginPath();
    for (const R2 of MT_ROADS) { let pen = false; for (let k = 0; k < R2.length; k += 2) { const p = R2[k], q = Math.hypot(p.x - P.x, p.z - P.z) < R_ ? proj(p.x, p.h, p.z) : null; if (!q) { pen = false; continue; } if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); pen = true; } }
    ctx.stroke();
  }
  ctx.strokeStyle = css(PAL.trail); ctx.lineWidth = 1.4;
  for (const L of LOOPS) {
    if (Math.hypot(L.cx - P.x, L.cz - P.z) > R_ + 260) continue;
    let pen = false; ctx.beginPath();
    for (let k = 0; k <= L.pts.length; k += 4) { const p = L.pts[k % L.pts.length], q = Math.hypot(p.x - P.x, p.z - P.z) < R_ ? proj(p.x, gy(p.x, p.z), p.z) : null; if (!q) { pen = false; continue; } if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); pen = true; }
    ctx.stroke();
  }
  /* routes: waypoint cyan, objective pink */
  for (const [rt, col] of [[NAV.wpRoute, '#00E5FF'], [NAV.objRoute, '#ff4fa3']]) {
    if (!rt || rt.length < 2) continue;
    ctx.beginPath(); let pen = false;
    for (let k = 1; k < rt.length; k++) {
      const a = k === 1 ? P : rt[k - 1], b = rt[k], len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(len / 22));
      for (let s = 0; s <= n; s++) { const x = a.x + (b.x - a.x) * s / n, z = a.z + (b.z - a.z) * s / n, q = Math.hypot(x - P.x, z - P.z) < R_ * 1.3 ? proj(x, gy(x, z) + .5, z) : null; if (!q) { pen = false; continue; } if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); pen = true; }
    }
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(8,8,16,.6)'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 3.4; ctx.stroke();
  }
  /* buildings and interiors as prisms, painter's order */
  const camX = P.x - ca * d0 * cp, camZ = P.z - sa * d0 * cp, list = [];
  const push = (x0, x1, z0, z1, hh, kind) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (Math.hypot(cx - P.x, cz - P.z) < R_) list.push([fwd(cx, cz), x0, x1, z0, z1, hh, kind, side(cx, cz)]); };
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const L of lots[i * N + j] || []) push(L.x0, L.x1, L.z0, L.z1, Math.min(L.h * 1.5 + 6, 70), 0);
  for (const q of INTERIORS) push(q.cx - q.hw, q.cx + q.hw, q.cz - q.hd, q.cz + q.hd, q.tune ? 14 : 7, q);
  list.sort((a, b) => b[0] - a[0]);
  for (const [f, x0, x1, z0, z1, hh, kind, s] of list) {
    ctx.globalAlpha = !kind && f < -4 && Math.abs(s) < 36 ? .4 : 1;   // do not hide the player
    const tint = kind ? [.9, .75, 1.15] : null, col = v => tint ? [v[0] * tint[0], v[1] * tint[1], v[2] * tint[2]] : v;
    const wall = (ax, az, bx, bz, m) => poly(ctx, [proj(ax, 0, az), proj(bx, 0, bz), proj(bx, hh, bz), proj(ax, hh, az)], css(col(PAL.bSide), m));
    if (camX > x1) wall(x1, z0, x1, z1, .86); else if (camX < x0) wall(x0, z1, x0, z0, 1.02);
    if (camZ > z1) wall(x1, z1, x0, z1, 1.12); else if (camZ < z0) wall(x0, z0, x1, z0, .76);
    poly(ctx, rect(x0, z0, x1, z1, hh), css(col(PAL.bTop)), PAL.light ? 'rgba(70,66,60,.45)' : 'rgba(170,190,255,.28)', .8);
  }
  ctx.globalAlpha = 1;
  return { proj, fwd, side, ox, oy, R_, gy };
}
/* ---------- markers, labels, player, compass letter ---------- */
function drawOverlay(ctx, W, H, V) {
  const m = 11;
  const place = (x, z, clampEdge) => {
    let q = Math.hypot(x - P.x, z - P.z) < V.R_ * 1.15 ? V.proj(x, V.gy(x, z), z) : null;
    if (q && q[0] > m && q[0] < W - m && q[1] > m && q[1] < H - m) return [q[0], q[1], false];
    if (!clampEdge) return null;
    const dx = V.side(x, z), dy = -V.fwd(x, z) * .8, k = Math.min(dx > 0 ? (W - m - V.ox) / dx : dx < 0 ? (m - V.ox) / dx : 1e9, dy > 0 ? (H - m - V.oy) / dy : dy < 0 ? (m + 8 - V.oy) / dy : 1e9);
    return [V.ox + dx * k, V.oy + dy * k, true];
  };
  const put = (x, z, kind, col, txt, edge) => { const q = place(x, z, edge); if (q) glyph(ctx, q[0], q[1], kind, col, txt); return q; };
  for (const q of INTERIORS) {
    for (const d of q.doors) put(d.x, d.z, 'door', '#35e0a1');
  }
  if (!RACE.on) put(RACE.start[0] * B, RACE.start[1] * B, 'flag', '#fff');
  for (const q of tuneShops()) put(q.cx, q.cz, 'tune', '#ff3d9a');
  for (const r of rareCars()) put(r.x, r.z, 'dot', r.col);
  /* street crews (not enemies): small dots */
  if (FR.spot) put(FR.spot.x, FR.spot.z, 'dot', '#c58cff');
  if (ST.spot) put(ST.spot.x, ST.spot.z, 'dot', '#2ee6d6');
  if (ER.loop) { const r = ER.pool.find(q => q.on); if (r) put(r.x, r.z, 'dot', '#ff8a30'); }
  for (const c of ALLIES) put(c.x, c.z, 'ally', c.ally, c.name[0], true);
  for (const r of RACE.on ? RACE.rivals : []) put(r.x, r.z, 'rival', '#ffffff', '', true);
  const tag = (q, d, col) => { if (q) label(ctx, fmtDist(d), clamp(q[0], 24, W - 24), clamp(q[1] + 11, 9, H - 9), 0, 9, col, null); };
  if (WP) tag(put(WP.x, WP.z, 'way', '#00E5FF', '', true), routeLen(NAV.wpRoute || [P, WP]), PAL.light ? '#00616e' : '#00E5FF');
  const o = objective(); if (o) tag(put(o.x, o.z, 'pin', '#ff4fa3', o.label, true), routeLen(NAV.objRoute || [P, o]), PAL.light ? '#a8155f' : '#ff86c0');
  /* exact hostile positions exist on the radar only while Focus is active */
  if (FOCUS.t > 0) {
    for (const c of cops) put(c.x, c.z, 'rival', '#3d8bff', '', true);
    for (const c of GANG.cars) put(c.x, c.z, 'rival', '#ff3b4a', '', true);
  }
  /* player arrow, flattened to match the tilt */
  ctx.save(); ctx.translate(V.ox, V.oy); ctx.scale(1, .82); ctx.rotate(P.a - camA - Math.PI / 2);
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3.5, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0c0e16'; ctx.lineWidth = 1.6; ctx.fill(); ctx.stroke(); ctx.restore();
  const na = -Math.PI / 2 - camA, nx = Math.sin(na), ny = -Math.cos(na), k = Math.min((W / 2 - 9) / (Math.abs(nx) || 1e-6), (H / 2 - 9) / (Math.abs(ny) || 1e-6));
  label(ctx, 'С', W / 2 + nx * k, H / 2 + ny * k, 0, 10, textCol(), null);
}
/* ---------- wanted / enemy search zones: the radar flashes, no hostile dots ---------- */
function drawSearch(ctx, W, H, V) {
  const zone = (x, z, rad, rgb) => {
    const pts = []; for (let k = 0; k < 28; k++) { const a = k / 28 * 6.2832; pts.push(V.proj(x + Math.cos(a) * rad, V.gy(x, z), z + Math.sin(a) * rad)); }
    if (pts.every(p => p)) poly(ctx, pts, 'rgba(' + rgb + ',.17)', 'rgba(' + rgb + ',.95)', 1.6);
  };
  const flash = (rgb, speed) => {
    const a = .12 + .22 * Math.abs(Math.sin(T * speed));
    ctx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
  };
  if (heat > 0) { zone(NAV.lastSeen.x, NAV.lastSeen.z, 45 + Math.ceil(heat) * 14, '61,139,255'); flash('61,139,255', seen ? 7 : 2.5); }
  if (GANG.on) { zone(GANG.zx, GANG.zz, 70, '255,59,74'); flash('255,59,74', 5.5); }
}
/* ---------- interior floor plan ----------  north up, rooms, walls, doors, task markers */
function drawPlan(ctx, W, H, q) {
  const s = Math.min((W - 16) / 84, (H - 30) / 64), X = x => W / 2 + (x - q.cx) * s, Y = z => H / 2 + 7 + (z - q.cz) * s;
  ctx.fillStyle = css(PAL.land); ctx.fillRect(0, 0, W, H);
  for (const r of q.rooms) {
    const here = P.x >= r.x0 && P.x < r.x1 && P.z >= r.z0 && P.z < r.z1;
    ctx.fillStyle = css(PAL.room, here ? (PAL.light ? .9 : 1.45) : 1); ctx.fillRect(X(r.x0), Y(r.z0), (r.x1 - r.x0) * s, (r.z1 - r.z0) * s);
    label(ctx, r.name, X((r.x0 + r.x1) / 2), r.z1 - r.z0 > 40 ? Y(r.z0) + 17 : Y(r.z1) - 7, 0, 8, textCol(), null);   // low in the room, clear of markers
  }
  ctx.strokeStyle = css(PAL.wall); ctx.lineWidth = 2.6; ctx.lineCap = 'square';
  for (const [x0, z0, x1, z1] of q.walls) { ctx.beginPath(); ctx.moveTo(X(x0), Y(z0)); ctx.lineTo(X(x1), Y(z1)); ctx.stroke(); }
  for (const d of q.doors) glyph(ctx, X(d.x), Y(d.z), 'door', '#35e0a1');
  for (const p of q.points) { if (p.cd > 6) continue; glyph(ctx, X(p.x), Y(p.z), p.type, '#fff'); }
  const inside = (x, z) => insideOf(x, z) === q;
  for (const c of ALLIES) if (inside(c.x, c.z)) glyph(ctx, X(c.x), Y(c.z), 'ally', c.ally, c.name[0]);
  if (FOCUS.t > 0) for (const c of cops.concat(GANG.cars)) if (inside(c.x, c.z)) glyph(ctx, X(c.x), Y(c.z), 'rival', '#ff3b4a');
  const o = objective(); if (o && inside(o.x, o.z)) glyph(ctx, X(o.x), Y(o.z), 'pin', '#ff4fa3', o.label);
  if (WP && inside(WP.x, WP.z)) glyph(ctx, X(WP.x), Y(WP.z), 'way', '#00E5FF');
  ctx.save(); ctx.translate(X(P.x), Y(P.z)); ctx.rotate(P.a); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -5.5); ctx.lineTo(-6, 5.5); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0c0e16'; ctx.lineWidth = 1.6; ctx.fill(); ctx.stroke(); ctx.restore();
  label(ctx, q.name, W / 2, 9, 0, 9, textCol(), null);
  const fl = heat > 0 ? '61,139,255' : GANG.on ? '255,59,74' : null;
  if (fl) { ctx.fillStyle = 'rgba(' + fl + ',' + (.12 + .2 * Math.abs(Math.sin(T * 6))).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
}
/* ---------- one frame of the radar ---------- */
function drawMini() {
  if (T - PALT > .5 || !PAL) { PAL = palette(); PALT = T; }
  const [W, H] = fitCanvas(mm, mctx), q = insideOf(P.x, P.z);
  if (q) drawPlan(mctx, W, H, q);
  else {
    const V = drawRadar(mctx, W, H);
    drawSearch(mctx, W, H, V);
    drawOverlay(mctx, W, H, V);
    if (ENV.rain > .2) { mctx.strokeStyle = 'rgba(190,215,255,' + (.35 * ENV.rain).toFixed(2) + ')'; mctx.lineWidth = 1; mctx.beginPath(); for (let k = 0; k < 14; k++) { const x = (k * 53 + T * 40) % W, y = (k * 37 + T * 170) % H; mctx.moveTo(x, y); mctx.lineTo(x - 2, y + 8); } mctx.stroke(); }
    if (ENV.fog > .2) { const g = mctx.createLinearGradient(0, 0, 0, H * .7); g.addColorStop(0, 'rgba(198,204,214,' + (.6 * ENV.fog).toFixed(2) + ')'); g.addColorStop(1, 'rgba(198,204,214,0)'); mctx.fillStyle = g; mctx.fillRect(0, 0, W, H * .7); }
  }
  /* vignette: soft dark edges instead of a hard frame */
  const v = mctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .42, W / 2, H / 2, Math.hypot(W, H) * .56);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); mctx.fillStyle = v; mctx.fillRect(0, 0, W, H);
}
