/* ================= weapons: menu, shooting, rockets, grenades, explosions ================= */
const WEAPONS = [
  { id: 'none', name: 'Без оружия', note: 'Убрать' },
  { id: 'pistol', name: 'Пистолет', note: 'Точный', rate: .34, dmg: 34, range: 95, spread: .008, n: 1 },
  { id: 'smg', name: 'Автомат', note: 'Очередями', rate: .09, dmg: 14, range: 100, spread: .04, n: 1 },
  { id: 'shotgun', name: 'Дробовик', note: 'Вблизи', rate: .85, dmg: 17, range: 45, spread: .11, n: 7 },
  { id: 'rocket', name: 'Гранатомёт', note: 'Взрывает машины', rate: 1.15, range: 140 },
  { id: 'grenade', name: 'Гранаты', note: 'Бросок по дуге', rate: 1, range: 40 }
];
const ARM = { i: 0, cd: 0, open: false, shots: 0, last: 1 };
const weapon = () => WEAPONS[ARM.i];
const WICON = {
  none: '<path d="M7 12V6.5a1.500 1.500 0 0 1 3 0V11V5a1.500 1.500 0 0 1 3 0v6V6a1.500 1.500 0 0 1 3 0v6V8.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-3-5c-1-2 1.500-3 3-1z"/>',
  pistol: '<path d="M3 7h18v4h-7l-1 2h-2l-1 6H5l2-8H3z"/>',
  smg: '<path d="M2 8h15l2-2h3v5h-7v2h-2v6H9v-6H8l-2 4H3l2-6H2z"/>',
  shotgun: '<path d="M2 9h20v2.500H2zM8 12.500h7v2H8zM2 12l6 1-4 5H2z"/>',
  rocket: '<path d="M2 9h13V7l7 5-7 5v-2H2zM8 15h3l-1 5H8z"/>',
  grenade: '<circle cx="12" cy="15" r="6"/><path d="M10 6h4v3h-4zM14 6l5-1v7h-2V8l-3 .500z"/>'
};
const wicon = id => '<svg viewBox="0 0 24 24">' + WICON[id] + '</svg>';
function renderWeapons() {
  $('wgrid').innerHTML = WEAPONS.map((w, i) => '<button data-w="' + i + '" class="' + (i === ARM.i ? 'on' : '') + '">' + wicon(w.id) + '<b>' + w.name + '</b><span>' + w.note + '</span></button>').join('');
}
/* on foot fire and aim are always there; empty hands draw the last weapon */
function armUI() {
  $('fire').hidden = $('aim').hidden = !FOOT.on && ARM.i === 0; document.body.classList.toggle('armed', ARM.i > 0);
  if ($('aim').hidden && AIM.on) setAim(false);
}
function armUp() { if (FOOT.on && ARM.i === 0) { pickWeapon(ARM.last); toast(weapon().name, ''); } }
function pickWeapon(i) {
  ARM.i = clamp(i, 0, WEAPONS.length - 1); ARM.cd = .15;
  $('wbtn').innerHTML = wicon(weapon().id); if (ARM.i) ARM.last = ARM.i;
  armUI(); renderWeapons();
}
function toggleWeapons(open) {
  ARM.open = open === undefined ? !ARM.open : open; if (state !== 'play') ARM.open = false;
  $('wpn').hidden = !ARM.open; if (ARM.open) { renderWeapons(); $('mycar').hidden = !FOOT.on && !CUR.stolen; tb.f = 0; }
}
tap($('wbtn'), () => toggleWeapons());
$('wclose').addEventListener('click', () => toggleWeapons(false));
$('wgrid').addEventListener('click', e => { const b = e.target.closest('button[data-w]'); if (b) { pickWeapon(+b.dataset.w); toggleWeapons(false); } });
$('mycar').addEventListener('click', () => { toggleWeapons(false); callMyCar(); });
addEventListener('keydown', e => {
  if (state !== 'play' || e.repeat) return;
  if (e.code === 'KeyQ') toggleWeapons();
  else if (/^Digit[1-6]$/.test(e.code)) { pickWeapon(+e.code.slice(5) - 1); toggleWeapons(false); }
});
pickWeapon(0);

/* ---------- effects ---------- */
const FX = { tr: [], blast: [], bits: [], smoke: [], proj: [], light: null, wreckMat: null, queue: [] };
function initFx() {
  const mk = (geo, mat, n, list) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat.clone ? mat.clone() : mat); m.visible = false; scene.add(m); list.push({ m, t: 0, life: 1, vx: 0, vy: 0, vz: 0 }); } };
  const add = o => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, fog: false }, o));
  mk(new THREE.BoxGeometry(1, .06, .06), add({ color: '#ffe9a0', blending: THREE.AdditiveBlending }), 20, FX.tr);
  mk(new THREE.SphereGeometry(1, 14, 10), add({ color: '#ff9a2e', blending: THREE.AdditiveBlending }), 6, FX.blast);
  mk(new THREE.BoxGeometry(.3, .3, .3), add({ color: '#ffb347' }), 40, FX.bits);
  mk(new THREE.SphereGeometry(1, 7, 5), add({ color: '#22202a' }), 30, FX.smoke);
  mk(new THREE.BoxGeometry(.7, .22, .22), add({ color: '#ffd9a0' }), 8, FX.proj);
  FX.light = new THREE.PointLight(0xff8a2e, 0, 50); scene.add(FX.light);
  FX.wreckMat = new THREE.MeshStandardMaterial({ color: '#1a1719', roughness: 1 });
}
const spare = list => list.find(q => !q.m.visible) || list[0];
function tracer(x0, y0, z0, x1, z1) {
  const q = spare(FX.tr), len = Math.hypot(x1 - x0, z1 - z0); q.t = q.life = .07; q.m.visible = true;
  q.m.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2); q.m.scale.set(Math.max(.1, len), 1, 1); q.m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
}
function sparks(x, y, z, n, power) {
  for (let i = 0; i < n; i++) { const q = spare(FX.bits); q.t = q.life = .25 + Math.random() * .6 * power; q.m.visible = true; q.m.position.set(x, y, z); q.m.scale.set(power, power, power); const a = Math.random() * 6.28, s = (3 + Math.random() * 14) * power; q.vx = Math.cos(a) * s; q.vz = Math.sin(a) * s; q.vy = (2 + Math.random() * 10) * power; }
}
function puff(x, y, z, r) { const q = spare(FX.smoke); q.t = q.life = 1.6 + Math.random(); q.m.visible = true; q.m.position.set(x + Math.random() - .5, y, z + Math.random() - .5); q.r = r; q.vy = 2 + Math.random() * 1.5; q.vx = q.vz = 0; }

/* ---------- damage ---------- */
/* everything that can be shot, as { kind, ref, x, z } */
function targets(range, cx = P.x, cz = P.z) {
  const out = [], add = (kind, ref) => { if (Math.abs(ref.x - cx) < range && Math.abs(ref.z - cz) < range) out.push({ kind, ref }); };
  for (const p of peds) if (p.down <= 0) add('ped', p);
  for (const d of DRIVERS) if (d.down <= 0) add('driver', d);
  for (const c of traffic) if (!c.ally && !c.dead) add('traffic', c);
  for (const v of PARKED) if (!v.dead) add('parked', v);
  for (const c of cops) add('cop', c);
  for (const c of GANG.cars) add('gang', c);
  return out;
}
const isMan = k => k === 'ped' || k === 'driver';
function downPed(p) { p.down = 9; addHeat(.6); }
/* a driver whose car is badly hit stops and runs away */
function bail(c) {
  const i = traffic.indexOf(c); if (i < 0) return;
  traffic.splice(i, 1); c.v = 0; c.temp = true; c.used = false; PARKED.push(c); spawnDriver(c);
}
function hurtCar(kind, c, dmg) {
  if (c.dead) return;
  if (kind === 'cop' || kind === 'gang') { if (c.hp === undefined) c.hp = 140; }
  c.hp -= dmg;
  if (c.hp <= 0) wreck(kind, c);
  else if (kind === 'traffic') { c.stun = Math.max(c.stun, .5); if (c.hp < c.hpMax * .65) bail(c); }
}
/* the car burns out, explodes, stays as a black shell for a while */
function wreck(kind, c) {
  if (kind === 'traffic') { const i = traffic.indexOf(c); if (i >= 0) { traffic.splice(i, 1); PARKED.push(c); spawnDriver(c); } }
  else if (kind === 'cop' || kind === 'gang') {
    const list = kind === 'cop' ? cops : GANG.cars, i = list.indexOf(c); if (i >= 0) list.splice(i, 1);
    PARKED.push(c);
    if (kind === 'cop') { addHeat(1); copSpawn = 6; }
    else if (!GANG.cars.length) { stopGang('Банда разбита +$200'); cash += 200; saveGame(); }
  }
  c.dead = 14; c.v = 0; c.temp = false; c.mine = false;
  c.m.traverse(o => { if (o.userData && o.userData.glow) o.visible = false; else if (o.material && o !== c.m) o.material = FX.wreckMat; });
  addHeat(.5);
  FX.queue.push({ x: c.x, z: c.z, t: .05, r: 8.5, dmg: 110 });
}
function explode(x, z, r, dmg) {
  const y = groundY(x, z) + 1;
  const q = spare(FX.blast); q.t = q.life = .5; q.m.visible = true; q.m.position.set(x, y, z); q.r = r * .8;
  sparks(x, y, z, 16, 1); for (let i = 0; i < 6; i++) puff(x, y, z, 1.4);
  FX.light.position.set(x, y + 2, z); FX.light.intensity = 4;
  const d0 = Math.hypot(P.x - x, P.z - z);
  if (d0 < 60) { sfx('boom', 1 - d0 / 70); shake = Math.max(shake, clamp(1 - d0 / 30, 0, 1)); }
  if (d0 < r) { P.hp -= (FOOT.on ? 48 : 30) * (1 - d0 / r); }
  for (const t of targets(r + 6, x, z)) {
    const d = Math.hypot(t.ref.x - x, t.ref.z - z) - (isMan(t.kind) ? 0 : 1.5); if (d > r) continue;
    if (t.kind === 'ped') downPed(t.ref); else if (t.kind === 'driver') knockDriver(t.ref);
    else hurtCar(t.kind, t.ref, dmg * (1 - Math.max(0, d) / r * .6));
  }
  for (const p of peds) if (Math.hypot(p.x - x, p.z - z) < 45) p.fl = 4;
}
/* what a straight shot meets first */
function raycast(x, z, a, range, list) {
  const dx = Math.cos(a), dz = Math.sin(a);
  for (let d = .3; d < range; d += .7) {
    const px = x + dx * d, pz = z + dz * d;
    for (const t of list) {
      if (isMan(t.kind)) { if (Math.abs(t.ref.x - px) < .65 && Math.abs(t.ref.z - pz) < .65) return { d, px, pz, t }; }
      else if (Math.abs(t.ref.x - px) < 7 && Math.abs(t.ref.z - pz) < 7 && pointInCar(px, pz, t.ref, .1)) return { d, px, pz, t };
    }
    for (const s of staticsAt(px, pz)) if (circleVsStatic(px, pz, .1, s)) return { d, px, pz, t: null };
  }
  return { d: range, px: x + dx * range, pz: z + dz * range, t: null };
}
/* gentle aim assist: the nearest thing close to where the player looks */
function aimAt(base, range, list, ox, oz, cone) {
  let best = null, bs = 1e9;
  for (const t of list) {
    const dx = t.ref.x - ox, dz = t.ref.z - oz, d = Math.hypot(dx, dz); if (d > range || d < 1.2) continue;
    const off = Math.abs(angDiff(base, Math.atan2(dz, dx))); if (off > cone) continue;
    const score = off * 60 + d * .5 + (isMan(t.kind) ? 0 : 4); if (score < bs) { bs = score; best = t.ref; }
  }
  return best;
}
/* the direction of a shot: towards whatever the crosshair is on. The camera looks past the right shoulder,
   so the sight line starts beside the man and the bullet is turned from his hands to meet it */
function shotAngle(w, list) {
  if (!FOOT.on && !AIM.on) {
    const base = P.a + LOOK.yaw, t = aimAt(base, w.range, list, P.x, P.z, .3);
    return t ? Math.atan2(t.z - P.z, t.x - P.x) : base;
  }
  const yaw = FOOT.on ? FOOT.yaw : camA + LOOK.yaw, fx = Math.cos(yaw), fz = Math.sin(yaw), side = FOOT.on && camCfg().mode !== 'hood' ? SHOULDER : 0;
  const ox = P.x - fz * side, oz = P.z + fx * side, h_ = raycast(ox, oz, yaw, w.range, list);
  /* a car the man is standing against also crosses the sight line: close cars are left to the straight shot */
  const near = t => !isMan(t.kind) && Math.hypot(t.ref.x - P.x, t.ref.z - P.z) < 6;
  let x = h_.px, z = h_.pz;
  if (!h_.t || near(h_.t)) {
    const t = aimAt(yaw, w.range, list.filter(q => !near(q)), ox, oz, AIM.on ? .07 : .24);
    if (t) { x = t.x; z = t.z; } else { const d = !h_.t && h_.d > 5 ? Math.min(h_.d, 45) : 30; x = ox + fx * d; z = oz + fz * d; }
  }
  return Math.atan2(z - P.z, x - P.x);
}
function shoot() {
  const w = weapon(); if (!w.rate) return;
  ARM.cd = w.rate;
  const list = targets(w.range + 8), a = shotAngle(w, list), steady = AIM.on ? .35 : 1;
  const reach = FOOT.on ? .7 : Math.max(P.hl, P.hw) + .5, x = P.x + Math.cos(a) * reach, z = P.z + Math.sin(a) * reach, y = P.y + (FOOT.on ? 1.3 : 1.15);
  if (FOOT.on) { P.a = a; FOOT.face = .55; }
  for (const p of peds) if (Math.hypot(p.x - P.x, p.z - P.z) < 40) p.fl = 3;
  addHeat(cops.length || heat > 0 ? .03 : .015);
  if (w.id === 'rocket' || w.id === 'grenade') {
    const q = spare(FX.proj), lob = w.id === 'grenade'; q.kind = w.id; q.m.visible = true; q.m.position.set(x, y, z); q.m.rotation.y = -a;
    const sp = lob ? 19 + Math.abs(P.v) * .6 : 70 + Math.abs(P.v); q.vx = Math.cos(a) * sp; q.vz = Math.sin(a) * sp; q.vy = lob ? 9 : 0; q.t = lob ? 1.5 : 2;
    sfx(lob ? 'thud' : 'rocket', .6); return;
  }
  sfx(w.id === 'shotgun' ? 'boom' : 'shot', w.id === 'shotgun' ? .35 : w.id === 'smg' ? .6 : 1);
  for (let n = 0; n < w.n; n++) {
    const h_ = raycast(x, z, a + (Math.random() - .5) * 2 * w.spread * steady, w.range, list);
    tracer(x, y, z, h_.px, h_.pz);
    if (!h_.t) { if (h_.d < w.range) sparks(h_.px, y, h_.pz, 2, .35); continue; }
    const t = h_.t;
    if (t.kind === 'ped') { if (t.ref.down <= 0) downPed(t.ref); }
    else if (t.kind === 'driver') knockDriver(t.ref);
    else { sparks(h_.px, y, h_.pz, 3, .4); hurtCar(t.kind, t.ref, w.dmg); if (t.kind === 'cop') addHeat(.12); }
  }
}
function updateProjectiles(dt) {
  for (const q of FX.proj) {
    if (!q.m.visible) continue;
    const p = q.m.position; q.t -= dt;
    let boom = q.t <= 0;
    const steps = q.kind === 'rocket' ? 4 : 1;
    for (let s = 0; s < steps && !boom; s++) {
      const h_ = dt / steps, nx = p.x + q.vx * h_, nz = p.z + q.vz * h_;
      const wall = staticsAt(nx, nz).some(o => circleVsStatic(nx, nz, .2, o));
      if (q.kind === 'grenade') {
        q.vy -= 24 * h_; let y = p.y + q.vy * h_; const gy = groundY(nx, nz) + .15;
        if (y < gy) { y = gy; q.vy = Math.abs(q.vy) * .4; q.vx *= .65; q.vz *= .65; }
        if (wall) { q.vx *= -.3; q.vz *= -.3; p.set(p.x, y, p.z); } else p.set(nx, y, nz);
      } else {
        p.set(nx, p.y, nz);
        if (wall || targetAt(nx, nz)) boom = true;
        if (Math.random() < .35) puff(nx, p.y, nz, .35);
      }
    }
    if (boom) { q.m.visible = false; explode(p.x, p.z, q.kind === 'rocket' ? 9 : 8, q.kind === 'rocket' ? 260 : 190); }
  }
}
function targetAt(x, z) {
  return targets(9, x, z).some(t => isMan(t.kind) ? Math.abs(t.ref.x - x) < .9 && Math.abs(t.ref.z - z) < .9 : Math.abs(t.ref.x - x) < 7 && Math.abs(t.ref.z - z) < 7 && pointInCar(x, z, t.ref, .3));
}
function updateWeapons(dt, play) {
  ARM.cd -= dt;
  const firing = play && !ARM.open && (tb.f || keys.KeyX || keys.Mouse0 || PAD.fire);
  if (firing && ARM.cd <= 0) shoot();
  updateProjectiles(dt);
  for (let i = FX.queue.length - 1; i >= 0; i--) { const b = FX.queue[i]; b.t -= dt; if (b.t <= 0) { FX.queue.splice(i, 1); explode(b.x, b.z, b.r, b.dmg); } }
  for (const q of FX.tr) if (q.m.visible && (q.t -= dt) <= 0) q.m.visible = false;
  for (const q of FX.blast) if (q.m.visible) { q.t -= dt; const k = 1 - q.t / q.life; const s = q.r * (.25 + .75 * Math.sqrt(clamp(k, 0, 1))); q.m.scale.set(s, s, s); q.m.material.opacity = .9 * (1 - k); if (q.t <= 0) q.m.visible = false; }
  for (const q of FX.bits) if (q.m.visible) { q.t -= dt; q.vy -= 26 * dt; const p = q.m.position; p.set(p.x + q.vx * dt, Math.max(.05, p.y + q.vy * dt), p.z + q.vz * dt); if (q.t <= 0) q.m.visible = false; }
  for (const q of FX.smoke) if (q.m.visible) { q.t -= dt; const k = 1 - q.t / q.life, p = q.m.position, s = q.r * (.5 + k * 1.6); p.set(p.x, p.y + q.vy * dt, p.z); q.m.scale.set(s, s, s); q.m.material.opacity = .5 * (1 - k); if (q.t <= 0) q.m.visible = false; }
  if (FX.light) FX.light.intensity = Math.max(0, FX.light.intensity - dt * 9);
  /* wrecks smoke, burn and finally disappear */
  for (let i = PARKED.length - 1; i >= 0; i--) {
    const v = PARKED[i]; if (!v.dead) continue;
    v.dead -= dt;
    if (Math.random() < dt * 5) puff(v.x, groundY(v.x, v.z) + 1.2, v.z, .7);
    if (v.dead > 7 && Math.random() < dt * 9) sparks(v.x, groundY(v.x, v.z) + .9, v.z, 1, .3);
    if (v.dead <= 0) removeParked(v);
  }
}
