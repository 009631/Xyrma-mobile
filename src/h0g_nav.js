/* ================= navigation: radar modes, input, routes, Focus, compass, quick marker, settings ================= */
const NAV = { wpRoute: null, objRoute: null, lastSeen: { x: 0, z: 0 }, rt: 0, moving: 0, manual: 0, fresh: 0, key: '', frame: 0, hadHeat: false, beam: null };
const FOCUS = { t: 0, cd: 0 };
const PAD = { steer: 0, th: 0, hand: false, fire: false, prev: [] };
const HOLD = { id: 0 };
const HOLD_MS = 500;
const navMode = k => SAVE[k] || (k === 'map' ? 'on' : 'off');   // 'on' | 'dyn' | 'off'
const hudZoom = () => (SAVE.hud || 100) / 100;

/* ---------- routes and timers ---------- */
function routeTo(t) {
  if (Math.hypot(t.x - P.x, t.z - P.z) < 70) return [{ x: P.x, z: P.z }, { x: t.x, z: t.z }];
  const q = insideOf(t.x, t.z);
  if (!q) return roadRoute(P.x, P.z, t.x, t.z);
  const d = q.doors.reduce((a, b) => Math.hypot(b.x - P.x, b.z - P.z) < Math.hypot(a.x - P.x, a.z - P.z) ? b : a);
  const r = roadRoute(P.x, P.z, d.x, d.z + d.nz * 12); r.push({ x: d.x, z: d.z }, { x: t.x, z: t.z }); return r;   // through the door
}
function updateNav(dt) {
  FOCUS.t = Math.max(0, FOCUS.t - dt); FOCUS.cd = Math.max(0, FOCUS.cd - dt);
  if (heat > 0 && (seen || !NAV.hadHeat)) { NAV.lastSeen.x = P.x; NAV.lastSeen.z = P.z; }
  NAV.hadHeat = heat > 0;
  const o = objective(), key = o ? Math.round(o.x) + ':' + Math.round(o.z) : '';
  if (key !== NAV.key) { NAV.key = key; if (key) NAV.fresh = 5; NAV.rt = 0; }
  NAV.moving = Math.abs(P.v) > 3 ? 3 : Math.max(0, NAV.moving - dt);
  NAV.manual = Math.max(0, NAV.manual - dt); NAV.fresh = Math.max(0, NAV.fresh - dt);
  if (WP && Math.hypot(P.x - WP.x, P.z - WP.z) < 16) { WP = null; NAV.wpRoute = null; toast('Метка достигнута', 'good'); }
  NAV.rt -= dt;
  if (NAV.rt <= 0) { NAV.rt = .4; NAV.objRoute = o ? routeTo(o) : null; NAV.wpRoute = WP ? routeTo(WP) : null; }
}
/* АНАЛОГ: в «Динамически» карта дополнительно показывается при погоне и внутри помещений, где без неё неудобно. */
function shouldShow(mode) {
  if (mode !== 'dyn') return mode === 'on';
  return NAV.moving > 0 || NAV.manual > 0 || NAV.fresh > 0 || heat > 0 || GANG.on || !!insideOf(P.x, P.z);
}
function callNav() {
  if (navMode('map') === 'off' && navMode('compass') === 'off') { toast('Мини-карта выключена в настройках', ''); return; }
  NAV.manual = 8;
}
/* АНАЛОГ: способность «Фокус» это 6 секунд замедления с точными позициями погони, потом 20 секунд восстановления. */
function useFocus() {
  if (state !== 'play' || FOCUS.t > 0) return;
  if (FOCUS.cd > 0) { toast('Фокус восстановится через ' + Math.ceil(FOCUS.cd) + ' с', ''); return; }
  FOCUS.t = 6; FOCUS.cd = 26; NAV.manual = Math.max(NAV.manual, 6); sfx('good');
}
/* АНАЛОГ: столб света в мире над пользовательской меткой, чтобы она читалась и без радара. */
function syncWpBeam() {
  if (!NAV.beam) {
    NAV.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 60, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#00E5FF', transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    scene.add(NAV.beam);
  }
  NAV.beam.visible = !!WP; if (WP) NAV.beam.position.set(WP.x, groundY(WP.x, WP.z) + 30, WP.z);
}

/* ---------- compass strip ---------- */
const cpv = $('compass'), cpx = cpv.getContext('2d');
const HEAD = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
function drawCompass() {
  const [W, H] = fitCanvas(cpv, cpx), head = camA * 180 / Math.PI + 90, half = W / 2 - 12;
  cpx.clearRect(0, 0, W, H);
  cpx.textAlign = 'center'; cpx.textBaseline = 'middle';
  for (let d = 0; d < 360; d += 15) {
    const rel = ((d - head) % 360 + 540) % 360 - 180; if (Math.abs(rel) > 90) continue;
    const x = W / 2 + rel / 90 * half;
    if (d % 45) { cpx.fillStyle = 'rgba(220,226,245,.45)'; cpx.fillRect(x - .5, 7, 1, 5); }
    else { cpx.fillStyle = d ? '#eef1fb' : '#ffb02e'; cpx.font = '700 ' + (d % 90 ? 9 : 12) + 'px "Exo 2",system-ui,sans-serif'; cpx.fillText(HEAD[d / 45], x, 10); }
  }
  cpx.fillStyle = '#fff'; cpx.fillRect(W / 2 - 1, 0, 2, 4);
  /* objective and waypoint first, then the three nearest points of interest */
  const main = [], other = [], o = objective();
  if (o) main.push({ x: o.x, z: o.z, kind: 'ally', col: '#ff4fa3', txt: o.label });
  if (WP) main.push({ x: WP.x, z: WP.z, kind: 'way', col: '#00E5FF' });
  for (const c of ALLIES) other.push({ x: c.x, z: c.z, kind: 'ally', col: c.ally, txt: c.name[0] });
  if (!RACE.on) other.push({ x: RACE.start[0] * B, z: RACE.start[1] * B, kind: 'flag', col: '#fff' });
  for (const q of INTERIORS) for (const p of q.points) if (p.cd <= 6) other.push({ x: p.x, z: p.z, kind: p.type, col: '#fff' });
  const dist = p => Math.hypot(p.x - P.x, p.z - P.z);
  other.sort((a, b) => dist(a) - dist(b));
  const list = main.concat(other.slice(0, 3));
  if (RACE.on) for (const r of RACE.rivals) list.push({ x: r.x, z: r.z, kind: 'rival', col: '#fff', quiet: true });
  if (FOCUS.t > 0) { for (const c of cops) list.push({ x: c.x, z: c.z, kind: 'rival', col: '#3d8bff', quiet: true }); for (const c of GANG.cars) list.push({ x: c.x, z: c.z, kind: 'rival', col: '#ff3b4a', quiet: true }); }
  const boxes = [], at = p => { let rel = (Math.atan2(p.z - P.z, p.x - P.x) - camA) * 180 / Math.PI; rel = (rel % 360 + 540) % 360 - 180; return W / 2 + clamp(rel / 90, -1, 1) * half; };
  for (const p of list.slice().reverse()) { cpx.save(); cpx.translate(at(p), H * .53); cpx.scale(.8, .8); glyph(cpx, 0, 0, p.kind, p.col, p.txt); cpx.restore(); }
  for (const p of list) if (!p.quiet) label(cpx, fmtDist(dist(p)), clamp(at(p), 20, W - 20), H - 6, 0, 8.5, p.col === '#fff' ? '#eef1fb' : p.col, boxes);
}

const holdStart = () => { clearTimeout(HOLD.id); HOLD.id = setTimeout(() => { HOLD.id = 0; openMap(); }, HOLD_MS); };
const holdEnd = tap => { if (!HOLD.id) return; clearTimeout(HOLD.id); HOLD.id = 0; if (tap) navTap(); };
/* short press: bring a hidden radar back, otherwise open the full map */
function navTap() { const m = navMode('map'); if (m === 'dyn' && !shouldShow(m)) callNav(); else openMap(); }

/* ---------- input: the radar opens the map on tap, M does the same, holding either opens it too ---------- */
for (const b of [mm, $('mmbtn')]) {
  b.addEventListener('pointerdown', e => { e.preventDefault(); if (state === 'play') holdStart(); });
  b.addEventListener('pointerup', () => holdEnd(true));
  b.addEventListener('pointercancel', () => holdEnd(false));
}
$('focusbtn').addEventListener('click', useFocus);
$('pause').addEventListener('click', () => { if (state === 'play') openMap(); });
addEventListener('keydown', e => {
  if (MAP.on && state === 'map') { mapKey(e); return; }
  if (state !== 'play' || e.repeat) return;
  if (e.code === 'KeyM') holdStart(); else if (e.code === 'KeyF') useFocus();
  else if (e.code === 'Escape' || e.code === 'KeyP') { openMap(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); }
});
addEventListener('keyup', e => { if (e.code === 'KeyM') holdEnd(true); });
/* gamepad: stick + triggers drive, D-pad down = map (hold = marker), D-pad up = Focus, A = confirm, B = cancel */
function pollPad() {
  PAD.steer = 0; PAD.th = 0; PAD.hand = false; PAD.fire = false;
  const all = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
  const g = all && Array.from(all).find(q => q);
  if (!g) { PAD.prev = []; return; }
  const b = g.buttons.map(q => q.pressed), was = PAD.prev, down = i => b[i] && !was[i], up = i => !b[i] && was[i];
  PAD.prev = b;
  const dead = v => Math.abs(v || 0) < .18 ? 0 : v;
  if (MAP.on && state === 'map') {
    const dx = dead(g.axes[0]) + (b[15] ? 1 : 0) - (b[14] ? 1 : 0), dz = dead(g.axes[1]) + (b[13] ? 1 : 0) - (b[12] ? 1 : 0), dzm = (g.buttons[7] ? g.buttons[7].value : 0) - (g.buttons[6] ? g.buttons[6].value : 0);
    if (dx || dz) mapPan(-dx * 8, -dz * 8);
    if (dzm) mapZoom(1 + dzm * .03);
    if (down(0)) { if (!MAP.sel) mapSelect(MAP.cx, MAP.cz); mapSetMarker(); } else if (down(1) || down(9)) closeMap(); else if (down(2)) mapDelMarker();
    return;
  }
  if (state !== 'play') return;
  PAD.steer = dead(g.axes[0]); PAD.th = (g.buttons[7] ? g.buttons[7].value : 0) - (g.buttons[6] ? g.buttons[6].value : 0); PAD.hand = !!b[0];
  if (down(13)) holdStart(); if (up(13)) holdEnd(true);
  if (down(12)) useFocus();
  if (FOOT.on) { PAD.th = -dead(g.axes[1]); if (down(6)) aimPress(); if (up(6)) aimRelease(); }
  PAD.fire = !!b[5] || FOOT.on && !!b[7]; if (down(2)) useAction(); if (down(4)) pickWeapon((ARM.i + 1) % WEAPONS.length);
  if (down(3)) cycleCam();
  const lx = dead(g.axes[2]), ly = dead(g.axes[3]); if (lx || ly) lookBy(lx * 5, ly * 4);
  if (down(9)) openMap();
}

/* ---------- one UI frame: visibility of every nav element, then redraw ---------- */
function navFrame(dt) {
  pollPad();
  if (state !== 'play') { holdEnd(false); if (state === 'map') { MAP.tick++; if (MAP.dirty || MAP.tick % 12 === 0) drawMap(); } return; }
  updateNav(dt); syncWpBeam();
  const mapMode = navMode('map'), cmpMode = navMode('compass'), showMap = shouldShow(mapMode), showCmp = shouldShow(cmpMode);
  mm.classList.toggle('hide', !showMap); cpv.classList.toggle('hide', !showCmp);
  $('mmbtn').hidden = !(mapMode === 'dyn' && !showMap);
  document.body.classList.toggle('has-compass', cmpMode !== 'off');
  const fb = $('focusbtn'), chase = heat > 0 || GANG.on || FOCUS.t > 0;
  fb.hidden = !chase; if (chase) setText('fb', fb, FOCUS.t > 0 ? 'Фокус ' + Math.ceil(FOCUS.t) : FOCUS.cd > 0 ? Math.ceil(FOCUS.cd) + ' с' : 'Фокус');
  document.body.classList.toggle('focus', FOCUS.t > 0);
  /* radar and compass take turns, so each costs a redraw only every second frame */
  NAV.frame++;
  if (NAV.frame & 1) { if (showMap) drawMini(); } else if (showCmp) drawCompass();
}

