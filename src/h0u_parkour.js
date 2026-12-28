/* ================= car parkour: courses of roads, ramps and gaps high above the bay =================
   A course is drawn by a "turtle": each step moves a cursor forward. While a run is on (PARK.on) the player
   drives on these platforms only; the city below is out of reach, falling returns him to the last point. */
const COURSES = [
  { id: 'easy', name: 'Разминка', level: 'Легко', prize: 500, medals: [30, 38, 55], y: 110, x: 940, z: 1050, a: 0, steps: [
    ['road', 70, 16], ['ramp', 16, 3], ['gap', 8, 3], ['road', 56, 16], ['cp'], ['turn', 1, 24], ['road', 40, 12],
    ['ramp', 14, 3], ['gap', 9, 3], ['road', 46, 14], ['cp'], ['turn', 1, 24], ['road', 70, 10], ['ramp', 14, 3], ['gap', 7, 4], ['road', 40, 16]] },
  { id: 'snake', name: 'Змейка', level: 'Средне', prize: 900, medals: [50, 62, 90], y: 100, x: 930, z: 1060, a: 0, steps: [
    ['road', 50, 14], ['road', 40, 7], ['turn', 1, 22], ['road', 40, 7], ['turn', -1, 22], ['road', 30, 6], ['ramp', 30, 7], ['road', 20, 8], ['cp'], ['turn', 1, 22],
    ['road', 45, 6], ['turn', 1, 22], ['road', 30, 7], ['ramp', 14, 3], ['gap', 8, 4], ['road', 50, 12], ['cp'], ['turn', 1, 22], ['road', 30, 5.5], ['turn', -1, 22], ['road', 50, 7], ['road', 24, 14]] },
  { id: 'leap', name: 'Прыжок веры', level: 'Сложно', prize: 1500, medals: [34, 44, 62], y: 150, x: 920, z: 1120, a: 0, steps: [
    ['road', 40, 14], ['boost', 36, 14], ['ramp', 18, 5], ['gap', 24, 6], ['road', 70, 18], ['cp'], ['boost', 36, 14], ['ramp', 18, 6], ['gap', 34, 9], ['road', 90, 20], ['cp'],
    ['turn', 1, 28], ['road', 40, 12], ['ramp', 14, 3], ['gap', 10, 5], ['road', 40, 12], ['ramp', 14, 3], ['gap', 10, 5], ['road', 46, 14], ['cp'],
    ['turn', 1, 28], ['road', 40, 14], ['boost', 40, 14], ['ramp', 20, 7], ['gap', 44, 16], ['road', 80, 22]] }
];
const PKR = { c: null, built: {}, t: 0, cp: 0, falls: 0, wait: 0, back: null, hud: null };
/* the course as flat pieces and checkpoints, worked out once */
function pkPlan(c) {
  const parts = [], cps = [], path = []; let x = c.x, z = c.z, a = c.a, y = c.y, minY = y;
  const add = (len, w, y1, kind) => { parts.push({ x, z, a, len, w, y0: y, y1, kind }); x += Math.cos(a) * len; z += Math.sin(a) * len; y = y1; path.push({ x, z, y }); };
  path.push({ x: x + Math.cos(a) * 6, z: z + Math.sin(a) * 6, y });
  cps.push({ x: x + Math.cos(a) * 6, z: z + Math.sin(a) * 6, y, a, w: parts.w || 16 });
  for (const s of c.steps) {
    if (s[0] === 'road') add(s[1], s[2], y, 'road');
    else if (s[0] === 'boost') add(s[1], s[2], y, 'boost');
    else if (s[0] === 'ramp') add(s[1], parts[parts.length - 1].w, y + s[2], 'ramp');
    else if (s[0] === 'gap') { x += Math.cos(a) * s[1]; z += Math.sin(a) * s[1]; y -= s[2]; minY = Math.min(minY, y); }
    else if (s[0] === 'turn') {   // a square corner: drive to its middle, then leave sideways
      const S = s[2], cx = x + Math.cos(a) * S / 2, cz = z + Math.sin(a) * S / 2;
      parts.push({ x, z, a, len: S, w: S, y0: y, y1: y, kind: 'turn' }); path.push({ x: cx, z: cz, y, turn: true });
      a += s[1] * Math.PI / 2; x = cx + Math.cos(a) * S / 2; z = cz + Math.sin(a) * S / 2; path.push({ x, z, y });
    } else if (s[0] === 'cp') { const p = parts[parts.length - 1]; cps.push({ x: x - Math.cos(a) * 14, z: z - Math.sin(a) * 14, y, a, w: p.w }); }
  }
  const p = parts[parts.length - 1], fin = { x: x - Math.cos(a) * 10, z: z - Math.sin(a) * 10, y, a, w: p.w, fin: true };
  cps.push(fin);
  let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
  return { parts, cps, path, minY, len, medals: c.medals };
}
const PLANS = {}, planOf = id => PLANS[id] || (PLANS[id] = pkPlan(COURSES.find(c => c.id === id)));
function pkBuild(id) {
  if (PKR.built[id]) return PKR.built[id];
  const plan = planOf(id), g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1);
  const mat = c => new THREE.MeshBasicMaterial({ color: c });
  const M = { road: [mat('#39394a'), mat('#43435a')], ramp: [mat('#e8762c'), mat('#d9661f')], boost: [mat('#1fb8c9'), mat('#17a3b5')], turn: [mat('#4b4a66'), mat('#54527a')], edge: mat('#ff3d9a'), edge2: mat('#ffd23a'), line: mat('#f4f2ff'), side: mat('#17161f'), cp: mat('#38f0b0'), fin: mat('#ffd23a') };
  /* a box lying along a piece: u = distance from its start, s = across, h = above the surface */
  const put = (p, u, s, h, lu, th, ls, m) => {
    const pitch = Math.atan2(p.y1 - p.y0, p.len), k = 1 / Math.cos(pitch), fx = Math.cos(p.a), fz = Math.sin(p.a), mesh = new THREE.Mesh(box, m);
    mesh.position.set(p.x + fx * u - fz * s, p.y0 + (p.y1 - p.y0) * u / p.len + h, p.z + fz * u + fx * s);
    mesh.rotation.order = 'YZX'; mesh.rotation.y = -p.a; mesh.rotation.z = pitch; mesh.scale.set(lu * k, th, ls); g.add(mesh);
  };
  plan.parts.forEach((p, n) => {
    const cols = M[p.kind], lift = (n % 3) * .006;
    put(p, p.len / 2, 0, -.35 + lift, p.len, .7, p.w, cols[n % 2]);
    put(p, p.len / 2, 0, -1.3, p.len, 1.2, p.w * .55, M.side);
    if (p.kind !== 'turn') for (const s of [-1, 1]) put(p, p.len / 2, s * (p.w / 2 - .25), .08, p.len, .16, .5, p.kind === 'ramp' ? M.edge2 : M.edge);
    if (p.kind === 'road') for (let u = 4; u < p.len - 2; u += 10) put(p, u, 0, .03, 4, .06, .3, M.line);
    if (p.kind === 'boost') for (let u = 5; u < p.len - 3; u += 8) for (const s of [-1, 1]) { const q = Object.assign({}, p, { a: p.a }); put(q, u - Math.abs(s) * .5, s * p.w * .17, .05, 1.6, .08, p.w * .28, M.line); }
    if (p.kind === 'ramp') for (let u = 3; u < p.len - 1; u += 4) put(p, u, 0, .04, .8, .08, p.w * .7, M.line);
  });
  /* arches over the checkpoints */
  const arches = [];
  plan.cps.forEach((c, i) => {
    if (!i) return;
    const p = { x: c.x, z: c.z, a: c.a, len: 1, y0: c.y, y1: c.y }, m = c.fin ? M.fin : M.cp, group = [];
    const before = g.children.length;
    for (const s of [-1, 1]) put(p, 0, s * (c.w / 2 - .3), 3.2, .6, 6.4, .6, m);
    put(p, 0, 0, 6.6, .6, .7, c.w, m);
    if (c.fin) for (let k = 0; k < 8; k++) put(p, 0, -c.w / 2 + (k + .5) * c.w / 8, 7.4 + (k % 2) * .5, .3, .5, c.w / 8, k % 2 ? M.line : M.side);
    arches[i] = g.children.slice(before);
  });
  g.visible = false; scene.add(g);
  return PKR.built[id] = { g, arches, m: M };
}
/* height of the platform under a point, looking only at surfaces the car can be standing on; null over the void */
function pkSurface(x, z, fromY) {
  let best = null;
  for (const p of planOf(PKR.c.id).parts) {
    const fx = Math.cos(p.a), fz = Math.sin(p.a), dx = x - p.x, dz = z - p.z, u = dx * fx + dz * fz, s = -dx * fz + dz * fx;
    if (u < -.05 || u > p.len + .05 || Math.abs(s) > p.w / 2 + .35) continue;
    const h = p.y0 + (p.y1 - p.y0) * clamp(u / p.len, 0, 1);
    if (h <= fromY + 1.3 && (best === null || h > best.h)) best = { h, p };
  }
  return best;
}
/* replaces the terrain step of the city while a run is on */
function pkPhysics(dt) {
  const fx = Math.cos(P.a), fz = Math.sin(P.a), here = pkSurface(P.x, P.z, P.y), gc = here ? here.h : -1e4;
  const at = (l, s) => { const q = pkSurface(P.x + fx * l - fz * s, P.z + fz * l + fx * s, P.y); return q && Math.abs(q.h - gc) < 1.5 ? q.h : gc; };
  const sl = here ? (at(2.2, 0) - at(-2.2, 0)) / 4.4 : 0;
  if (!P.air) {
    const vy = P.gv - 24 * dt, pred = P.y + vy * dt;
    if (pred > gc + .02 && (Math.abs(P.v) > 7 || pred > gc + 1)) { P.y = pred; P.gv = vy; if (pred > gc + .25) { P.air = true; P.vy = vy; } } else { P.gv = (gc - P.y) / Math.max(dt, .001); P.y = gc; }
  }
  if (P.air) {
    P.vy -= 24 * dt; P.y += P.vy * dt;
    if (P.y <= gc && P.y > gc - 2.5) { P.y = gc; P.air = false; if (P.vy < -8) { shake = Math.max(shake, Math.min(.7, -P.vy / 30)); sfx('thud', -P.vy / 26); } P.vy = 0; P.gv = 0; }
    else P.a += P.steer * .7 * dt * (Math.abs(P.v) > 5 ? 1 : 0), 0;   // a little turning in the air to straighten up
  }
  if (!P.air && here && here.p.kind === 'boost' && P.v > 3) { if (P.v < 36) P.v = Math.min(36, P.v + 34 * dt); }
  const tp = P.air ? Math.atan2(P.vy, Math.max(8, Math.abs(P.v))) * .6 : Math.atan(sl);
  P.pitch += (tp - P.pitch) * Math.min(1, dt * 9); P.roll += (0 - P.roll) * Math.min(1, dt * 9);
}
function pkPlace(c) {
  P.x = c.x; P.z = c.z; P.a = c.a; P.v = 0; P.vy = 0; P.gv = 0; P.air = false; P.y = c.y; P.pitch = P.roll = 0; P.steer = 0;
  camA = c.a; snapCam = true; resetPhys(); PHYS.cy = 0; P.cy = 0; DFX.last = null;
}
function pkShowArches() { const b = PKR.built[PKR.c.id]; for (let i = 1; i < b.arches.length; i++) for (const m of b.arches[i]) m.visible = i >= PKR.cp + 1; }
function pkStart(id) {
  if (RACE.on) { toast('Во время гонки нельзя', ''); return false; }
  if (PARK.on) pkStop(true);
  if (FOOT.on) spawnCar(SAVE.car);
  if (FOOT.on) return false;
  const c = COURSES.find(q => q.id === id); if (!c) return false;
  pkBuild(id); PKR.back = { x: P.x, z: P.z, a: P.a };
  PKR.c = c; PARK.on = true; PKR.t = 0; PKR.cp = 0; PKR.falls = 0; PKR.wait = 2.4; PKR.built[id].g.visible = true;
  heat = 0; bust = 0; for (const q of cops) scene.remove(q.m); cops.length = 0; if (GANG.on) stopGang(); mission = null; mdelay = 3;
  pkPlace(planOf(id).cps[0]); P.hp = P.hpMax; pkShowArches(); pkHud(); return true;
}
/* leave the run; home = false keeps the car where the caller is about to put it */
function pkStop(home) {
  if (!PARK.on) return;
  PARK.on = false; PKR.built[PKR.c.id].g.visible = false; if (PKR.hud) PKR.hud.hidden = true;
  if (home && PKR.back) { pkPlace(PKR.back); P.y = groundY(P.x, P.z); resetPhys(); P.hp = P.hpMax; }
  mdelay = 2;
}
const pkTime = t => Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60).toFixed(1);
function pkHud() {
  if (!PKR.hud) {
    const el = document.createElement('div'); el.id = 'pkhud';
    el.innerHTML = '<div><b id="pkrt"></b><span id="pkri"></span></div><button id="pkrback">С точки</button><button id="pkragain">Заново</button><button id="pkrquit">Выйти</button>';
    document.body.appendChild(el); PKR.hud = el;
    $('pkrback').addEventListener('click', () => pkRespawn());
    $('pkragain').addEventListener('click', () => pkStart(PKR.c.id));
    $('pkrquit').addEventListener('click', () => pkStop(true));
  }
  PKR.hud.hidden = state !== 'play' || !PARK.on;
  if (!PARK.on) return;
  const plan = planOf(PKR.c.id);
  setText('pkrt', $('pkrt'), PKR.wait > 0 ? (PKR.wait > .6 ? String(Math.ceil((PKR.wait - .6) / .6)) : 'Старт!') : pkTime(PKR.t));
  setText('pkri', $('pkri'), PKR.c.name + ' · точка ' + PKR.cp + '/' + (plan.cps.length - 1) + ' · золото ' + pkTime(plan.medals[0]));
}
function pkRespawn() { if (!PARK.on) return; pkPlace(planOf(PKR.c.id).cps[PKR.cp]); PKR.falls++; }
function pkFinish() {
  const plan = planOf(PKR.c.id), t = +PKR.t.toFixed(1), rank = plan.medals.findIndex(m => t <= m), all = SAVE.pk || (SAVE.pk = {}), rec = all[PKR.c.id] || { best: 0, paid: 0 };
  const share = rank < 0 ? .25 : [1, .7, .45][rank], pay = Math.max(0, Math.round(PKR.c.prize * share) - rec.paid);
  if (!rec.best || t < rec.best) rec.best = t;
  rec.paid += pay; if (rank >= 0) rec.medal = Math.min(rank, rec.medal === undefined ? 9 : rec.medal); all[PKR.c.id] = rec;
  if (!cheats().money) cash += pay;
  toast((rank < 0 ? 'Финиш' : ['Золото', 'Серебро', 'Бронза'][rank]) + ' · ' + pkTime(t) + (pay ? ' · +$' + pay : ''), 'good'); sfx('good');
  pkStop(true); saveGame();
}
/* every frame of a run, after the car has moved */
function pkUpdate(dt) {
  if (PKR.wait > 0) { PKR.wait -= dt; const s = planOf(PKR.c.id).cps[0]; P.x = s.x; P.z = s.z; P.a = s.a; P.v = 0; P.vl = 0; }
  else PKR.t += dt;
  const plan = planOf(PKR.c.id), next = plan.cps[PKR.cp + 1];
  P.hp = P.hpMax;
  if (next) {
    const fx = Math.cos(next.a), fz = Math.sin(next.a), dx = P.x - next.x, dz = P.z - next.z, u = dx * fx + dz * fz, s = -dx * fz + dz * fx;
    if (u > -1 && u < 12 && Math.abs(s) < next.w / 2 + 1 && Math.abs(P.y - next.y) < 9) {
      PKR.cp++; pkShowArches();
      if (next.fin) { pkFinish(); return; }
      toast('Точка ' + PKR.cp + ' · ' + pkTime(PKR.t), 'good'); sfx('good');
    }
  }
  if (P.y < Math.min(plan.cps[PKR.cp].y - 30, plan.minY - 8)) { toast('Падение! Назад на точку', 'bad'); pkRespawn(); }
  pkHud();
}
function parkView() {
  const all = SAVE.pk || {};
  return '<p class="hint">Трассы высоко над заливом, на твоей текущей машине. Бирюзовые полосы разгоняют, упал — вернёшься на последнюю арку.</p>' + COURSES.map(c => {
    const plan = planOf(c.id), r = all[c.id];
    return '<div class="set"><span>' + c.name + ' · ' + c.level + '<em>' + (r ? 'рекорд ' + pkTime(r.best) + (r.medal !== undefined ? ' · ' + ['золото', 'серебро', 'бронза'][r.medal] : '') : 'до $' + c.prize + ' · золото ' + pkTime(plan.medals[0])) + '</em></span><div class="seg"><button data-s="park.go" data-v="' + c.id + '">Начать</button></div></div>';
  }).join('');
}
function parkClick(id) { closeSettings(); if (MAP.on) closeMap(); else { menu.hidden = true; setState('play'); } pkStart(id); }
STABS.push(['park', 'Паркур']);
$('mpark').addEventListener('click', () => openSettings('map', 'park'));
