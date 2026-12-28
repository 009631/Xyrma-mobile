/* ================= on foot: get out, walk, take another car, drivers who get thrown out ================= */
const FOOT = { on: false, man: null, hp: 100, phase: 0, yaw: 0, dir: 0, face: 0 };
const DRIVERS = [];
const manGeo = {};
function manMat() { return manGeo.mat || (manGeo.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 })); }
/* a figure with arms and legs that swing; faces +x like the cars */
function buildMan(shirt, pants, hair) {
  const g = new THREE.Group(), sk = C('#d9a47c'), sh = C(shirt), pt = C(pants);
  const part = (M, x, y, z) => { const m = new THREE.Mesh(M.build(), manMat()); m.castShadow = true; m.position.set(x, y, z); g.add(m); return m; };
  const body = new Merger(); body.box(0, .8, 0, .28, .66, .48, sh);
  mat4.makeScale(.16, .18, .16); mat4.setPosition(0, 1.65, 0); body.geo(ICO, mat4, sk);
  mat4.makeScale(.17, .11, .17); mat4.setPosition(-.01, 1.77, 0); body.geo(ICO, mat4, C(hair));
  part(body, 0, 0, 0);
  const limbs = [], knees = [], elbows = [];
  const joint = (M, parent, x, y, z) => { const m = new THREE.Mesh(M.build(), manMat()); m.castShadow = true; m.position.set(x, y, z); parent.add(m); return m; };
  for (const s of [-1, 1]) {   // thigh, then shin with the shoe hanging from the knee
    const T_ = new Merger(); T_.box(0, -.43, 0, .18, .43, .2, pt); const hip = part(T_, 0, .82, s * .12);
    const S_ = new Merger(); S_.box(0, -.37, 0, .16, .39, .18, pt); S_.box(.06, -.4, 0, .28, .09, .2, C('#f2f2f2'));
    limbs.push(hip); knees.push(joint(S_, hip, 0, -.41, 0));
  }
  for (const s of [-1, 1]) {
    const U = new Merger(); U.box(0, -.32, 0, .13, .34, .13, sh); const top = part(U, 0, 1.4, s * .33);
    const F = new Merger(); F.box(0, -.25, 0, .115, .26, .115, sh); F.box(0, -.37, 0, .11, .12, .11, sk);
    limbs.push(top); elbows.push(joint(F, top, 0, -.3, 0));
  }
  const gun = new Merger(); gun.box(0, -.65, 0, .1, .34, .09, C('#15171c')); gun.box(-.08, -.4, 0, .2, .08, .08, C('#15171c'));
  const gm = new THREE.Mesh(gun.build(), manMat()); gm.visible = false; elbows[1].add(gm);
  g.userData.limbs = limbs; g.userData.knees = knees; g.userData.elbows = elbows; g.userData.gun = gm; return g;
}
function animMan(g, phase, amt, aim) {
  const [l1, l2, a1, a2] = g.userData.limbs, [k1, k2] = g.userData.knees, [e1, e2] = g.userData.elbows, s = Math.sin(phase), c = Math.cos(phase);
  const run = clamp(amt - .6, 0, .6);
  l1.rotation.z = s * (.5 + run * .5) * amt; l2.rotation.z = -s * (.5 + run * .5) * amt;
  k1.rotation.z = -(Math.max(0, c) * (1 + run) + .08) * amt; k2.rotation.z = -(Math.max(0, -c) * (1 + run) + .08) * amt;   // the knee folds while the leg swings forward
  a1.rotation.z = -s * .45 * amt; a2.rotation.z = aim ? 1.5 : s * .45 * amt;
  e1.rotation.z = (.2 + Math.max(0, -s) * .35) * amt + run * 1.6; e2.rotation.z = aim ? 0 : (.2 + Math.max(0, s) * .35) * amt + run * 1.6;
  g.rotation.order = 'YXZ'; g.position.y += Math.abs(c) * .045 * amt;   // the body rises over the standing leg
}
const freeSpot = (x, z) => x > XW + 1 && z > -HR + 1 && x < WS + HR - 1 && z < WS + HR - 1 && !staticsAt(x, z).some(s => circleVsStatic(x, z, .45, s));
/* a point beside a car: left, right, behind, in front */
function besideCar(v) {
  const c = Math.cos(v.a), s = Math.sin(v.a);
  for (const [f, r] of [[0, -(v.hw + .8)], [0, v.hw + .8], [-(v.hl + .9), 0], [v.hl + .9, 0]]) { const x = v.x + c * f - s * r, z = v.z + s * f + c * r; if (freeSpot(x, z)) return { x, z }; }
  return { x: v.x, z: v.z };
}
function setFootBody(x, z, a) {
  if (!FOOT.man) FOOT.man = buildMan('#ff3d9a', '#1f2a44', '#1c1612');
  FOOT.on = true; FOOT.jy = FOOT.vy = 0; playerGroup = FOOT.man; scene.add(playerGroup); playerGroup.visible = true; wheels = [];
  P.foot = true; P.x = x; P.z = z; P.a = a; P.v = 0; P.y = groundY(x, z); P.cy = curbY(x, z); P.vl = P.w = 0; P.gv = 0; P.vy = 0; P.air = false; P.pitch = P.roll = 0; P.steer = 0;
  P.hl = .36; P.hw = .3; P.roofY = 1.8; P.hp = FOOT.hp; P.hpMax = 100;
  document.body.classList.add('foot'); snapCam = true;
  FOOT.yaw = FOOT.dir = a; FOOT.face = 0; LOOK.yaw = LOOK.pitch = 0; releaseTouch(); armUI();
}
function leaveFootBody() { FOOT.hp = Math.max(1, P.hp); FOOT.on = false; P.foot = false; scene.remove(FOOT.man); playerGroup = null; document.body.classList.remove('foot'); snapCam = true; LOOK.yaw = LOOK.pitch = 0; releaseTouch(); armUI(); }
/* leave the current car in the world where it stands */
function exitCar() {
  if (FOOT.on) return;
  if (PARK.on) { toast('Сначала выйди из паркура', ''); return; }
  if (RACE.on) { toast('Во время гонки из машины не выйти', ''); return; }
  if (Math.abs(P.v) > 8) { toast('Сначала притормози', ''); return; }
  const mine = !CUR.stolen, col = (CUR.tn || tune(CUR.id)).col, v = { x: P.x, z: P.z, a: P.a, hl: P.hl, hw: P.hw };
  parkLights();
  const entry = { car: CUR.id, col, x: P.x, z: P.z, a: P.a, hl: P.hl, hw: P.hw, hp: Math.max(1, P.hp), hpMax: P.hpMax, m: playerGroup, dead: 0, mine, tn: CUR.tn, temp: !mine, used: true };
  playerGroup.userData.own = []; playerGroup.traverse(o => { if (o.geometry) playerGroup.userData.own.push(o.geometry); });
  playerGroup.position.set(P.x, P.y, P.z); PARKED.push(entry);
  const spot = besideCar(v); setFootBody(spot.x, spot.z, v.a);
}
/* sit down behind the wheel of a car that has just been removed from its list */
function takeCar(v) {
  leaveFootBody();
  CUR.id = v.car; CUR.stolen = !v.mine; CUR.tn = v.mine ? null : (v.tn || lookTune(v.car, v.col));
  dropMesh(v.m);
  P.x = v.x; P.z = v.z; P.a = v.a; P.v = 0; P.y = groundY(v.x, v.z); P.pitch = P.roll = 0; camA = v.a;
  P.hp = 1e9; rebuildPlayer(); P.hp = clamp(v.hp, 1, P.hpMax);
}
function enterVehicle(v) {
  if (!FOOT.on || v.dead) return;
  const def = carDef(v.car);
  const i = traffic.indexOf(v);
  if (i >= 0) {   // somebody is driving it: he gets out and runs
    traffic.splice(i, 1); spawnDriver(v); addHeat(def.rare ? .9 : .6);
    takeCar(Object.assign({}, v, { mine: false }));
    toast('Угон: ' + def.name + (def.rare ? ' · ' + TIERS[def.rare].n.toLowerCase() : ''), def.rare ? 'good' : '');
  } else {
    const k = PARKED.indexOf(v); if (k < 0) return;
    PARKED.splice(k, 1); takeCar(v);
    if (!v.mine && !v.used) { addHeat(.25);  }
  }
  sfx('thud', .4);
}
/* distance from the player to the body of a car */
function boxDist(v) {
  const c = Math.cos(v.a), s = Math.sin(v.a), dx = P.x - v.x, dz = P.z - v.z;
  return Math.hypot(Math.max(Math.abs(dx * c + dz * s) - v.hl, 0), Math.max(Math.abs(-dx * s + dz * c) - v.hw, 0));
}
function nearCar() {
  let best = null, bd = 2.8;
  for (const list of [PARKED, traffic]) for (const v of list) {
    if (v.dead || v.ally || Math.abs(v.x - P.x) > 12 || Math.abs(v.z - P.z) > 12 || (list === traffic && v.v > 11)) continue;
    const d = boxDist(v); if (d < bd) { bd = d; best = v; }
  }
  return best;
}
function useAction() {
  if (state !== 'play') return;
  if (!FOOT.on) exitCar(); else { const v = nearCar(); if (v) enterVehicle(v); }
}
/* bring the player's own car next to him */
function callMyCar() {
  if (!FOOT.on && !CUR.stolen) { toast('Ты уже в своей машине', ''); return; }
  for (let i = PARKED.length - 1; i >= 0; i--) if (PARKED[i].mine) removeParked(PARKED[i]);
  const def = carDef(SAVE.car), tn = tune(def.id), m = ownMesh(def, tn), k = m.userData.k;
  let spot = null;
  for (const r of [5, 7, 10]) { for (let n = 0; n < 8 && !spot; n++) { const a = P.a + Math.PI / 2 + n * .8, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (freeSpot(x, z) && freeSpot(x + Math.cos(P.a) * 2, z + Math.sin(P.a) * 2) && freeSpot(x - Math.cos(P.a) * 2, z - Math.sin(P.a) * 2)) spot = { x, z }; } if (spot) break; }
  spot = spot || { x: P.x + 4, z: P.z };
  const st = stats(def.id, tn);
  addParked(def, tn.col, spot.x, spot.z, P.a, { mine: true, hp: st.hp, hpMax: st.hp }, m); k.hw = k.hw || .95;
  toast('Твоя машина рядом', 'good');
}
/* back into the player's own car (after arrest, hospital or a wrecked car) */
function restoreOwnCar() {
  if (FOOT.on) leaveFootBody();
  FOOT.hp = 100;
  for (let i = PARKED.length - 1; i >= 0; i--) if (PARKED[i].mine) removeParked(PARKED[i]);
  CUR.id = SAVE.car; CUR.stolen = false; CUR.tn = null; P.hp = 1e9; rebuildPlayer(); P.hp = P.hpMax;
}
/* a stolen car driven into the tuning garage becomes the player's */
function claimCar() {
  if (!CUR.stolen) return;
  const id = CUR.id, fresh = !SAVE.own[id];
  if (fresh) { SAVE.own[id] = 1; Object.assign(tune(id), CUR.tn); }
  for (const v of PARKED) v.mine = false;
  SAVE.car = id; CUR.stolen = false; CUR.tn = null; saveGame(); rebuildPlayer();
  toast(carDef(id).name + (fresh ? ' теперь твоя' : ' из твоего гаража'), 'good');
}

/* ---------- drivers on the run ---------- */
const SHIRTS = ['#d9534f', '#4f8fd9', '#e6c04a', '#5cb88a', '#9b6bd1', '#eeeeee', '#2f3b52', '#ff8a4c'];
function spawnDriver(v) {
  const spot = besideCar(v), m = buildMan(SHIRTS[rand(SHIRTS.length)], '#2a3040', '#5a3a22'); scene.add(m);
  const away = Math.atan2(spot.z - P.z, spot.x - P.x);
  DRIVERS.push({ x: spot.x, z: spot.z, a: Number.isFinite(away) ? away + (Math.random() - .5) : v.a, t: 0, down: 0, m, phase: 0 });
  if (DRIVERS.length > 8) removeDriver(DRIVERS[0]);
}
function removeDriver(d) { const i = DRIVERS.indexOf(d); if (i >= 0) DRIVERS.splice(i, 1); scene.remove(d.m); d.m.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
function knockDriver(d) { if (d.down <= 0) { d.down = 7; d.m.rotation.order = 'YZX'; } }
function updateDrivers(dt) {
  for (let i = DRIVERS.length - 1; i >= 0; i--) {
    const d = DRIVERS[i]; d.t += dt;
    if (d.down > 0) { d.down -= dt; d.m.rotation.set(0, -d.a, Math.PI / 2); d.m.position.set(d.x, groundY(d.x, d.z) + .3, d.z); if (d.down <= 0) removeDriver(d); continue; }
    if (!FOOT.on && Math.abs(P.v) > 7 && pointInCar(d.x, d.z, P, .35)) { knockDriver(d); addHeat(.6); continue; }
    const sp = 5.2; let x = d.x + Math.cos(d.a) * sp * dt, z = d.z + Math.sin(d.a) * sp * dt;
    if (!freeSpot(x, z)) { d.a += 1.6; x = d.x; z = d.z; }
    d.x = x; d.z = z; d.phase += dt * 11;
    d.m.position.set(d.x, groundY(d.x, d.z), d.z); d.m.rotation.set(0, -d.a, 0); animMan(d.m, d.phase, 1, false);
    if (d.t > 9 || Math.hypot(d.x - P.x, d.z - P.z) > 140) removeDriver(d);
  }
}

/* townsfolk close by are drawn with knees and elbows, far ones as one simple figure */
function pedShow(p, dt) {
  const far = Math.max(Math.abs(p.x - P.x), Math.abs(p.z - P.z)), near = far < 240, fine = far < 70;
  if (fine && !p.man) { p.man = buildMan(p.look[0], p.look[1], p.look[2]); p.man.rotation.order = 'YXZ'; scene.add(p.man); p.phase = p.ph; }
  p.m.visible = near && !fine; if (p.man) p.man.visible = fine;
  if (!near) return;
  const m = fine ? p.man : p.m, down = p.down > 0;
  p.phase = (p.phase || 0) + p.moved * dt * 4.3;
  m.position.set(p.x, down ? .55 : .3 + (fine ? 0 : Math.abs(Math.sin(p.phase)) * .04), p.z);
  m.rotation.set(0, -p.ang, down ? Math.PI / 2 : 0);
  if (fine) animMan(m, p.phase, down ? 0 : clamp(p.moved / 2.2, .35, 1.25), false);
}

/* ---------- walking ---------- */
/* str: sideways, fwd: forward; both are measured from where the camera looks */
function walk(dt, str, fwd) {
  FOOT.face = Math.max(0, FOOT.face - dt);
  let m = Math.hypot(str, fwd); if (m > 1) m = 1; if (m < .12) m = 0;
  if (m) FOOT.dir = FOOT.yaw + Math.atan2(str, fwd);
  const target = (AIM.on ? 3.4 : 8.2) * m;
  P.v += clamp(target - P.v, -46 * dt, 32 * dt);
  /* while shooting or aiming the man keeps facing the camera and can step sideways or back */
  const want = AIM.on || FOOT.face > 0 ? FOOT.yaw : m ? FOOT.dir : P.a;
  P.a += angDiff(P.a, want) * Math.min(1, dt * 16);
  P.x += Math.cos(FOOT.dir) * P.v * dt; P.z += Math.sin(FOOT.dir) * P.v * dt;
  collideWorld(P);
  for (const list of [PARKED, traffic, cops, GANG.cars]) for (const c of list) {
    if (FOOT.jy > .75) break;   // high enough to clear a bonnet
    if (Math.abs(c.x - P.x) > 9 || Math.abs(c.z - P.z) > 9) continue;
    const hit = circleVsStatic(P.x, P.z, .34, { t: 2, x: c.x, z: c.z, a: c.a, hl: c.hl, hw: c.hw }); if (!hit) continue;
    P.x += hit[0] * hit[2]; P.z += hit[1] * hit[2];
    const sp = Math.abs(c.v || 0);
    if (list !== PARKED && sp > 6 && cd <= 0) { P.hp -= (sp - 4) * 2.4; cd = .8; shake = .6; c.v *= .3; if (list === traffic) c.stun = 1.5; sfx('crash', .5); toast('Тебя сбили', 'bad'); }
  }
  if (FOOT.jy > 0 || FOOT.vy > 0) {
    FOOT.vy -= 15 * dt; FOOT.jy += FOOT.vy * dt;
    if (FOOT.jy <= 0) { FOOT.jy = FOOT.vy = 0; sfx('thud', .18); }
  }
  P.y = groundY(P.x, P.z) + FOOT.jy; P.cy = curbY(P.x, P.z);
}
function jump() { if (state === 'play' && FOOT.on && !FOOT.jy) { FOOT.vy = 5.8; FOOT.jy = .001; } }
$('jump').addEventListener('pointerdown', e => { e.preventDefault(); jump(); });
addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) jump(); });

/* ---------- action buttons ---------- */
const tuneShops = () => INTERIORS.filter(q => q.tune);
const tuneShop = () => tuneShops().reduce((a, b) => Math.hypot(b.cx - P.x, b.cz - P.z) < Math.hypot(a.cx - P.x, a.cz - P.z) ? b : a);
function actionUI() {
  const use = $('usebtn'), play = state === 'play';
  let label_ = '';
  if (play) {
    if (FOOT.on) { const v = nearCar(); if (v) label_ = v.mine ? 'Сесть' : traffic.includes(v) || !v.used ? 'Угнать' : 'Сесть'; }
    else if (!RACE.on && Math.abs(P.v) < 8) label_ = 'Выйти';
  }
  use.hidden = !label_; if (label_) setText('use', use, label_);
  $('tunebtn').hidden = !(play && !FOOT.on && !RACE.on && Math.abs(P.v) < 7 && !!(insideOf(P.x, P.z) || {}).tune);
}
tap($('usebtn'), useAction);
$('tunebtn').addEventListener('click', () => { if (state !== 'play' || FOOT.on) return; claimCar(); openGarage('play'); });
addEventListener('keydown', e => {
  if (state !== 'play' || e.repeat) return;
  if (e.code === 'KeyE') useAction();
  else if (e.code === 'KeyT' && !$('tunebtn').hidden) { claimCar(); openGarage('play'); }
});
/* guide the player to the garage instead of opening it from anywhere */
function markShop() {
  const q = tuneShop(), d = q.doors.reduce((a, b) => Math.hypot(b.x - P.x, b.z - P.z) < Math.hypot(a.x - P.x, a.z - P.z) ? b : a);
  WP = { x: q.cx, z: q.cz + d.nz }; NAV.rt = 0; NAV.manual = 8;
  toast('Маршрут до тюнинг-гаража построен', 'good');
}
