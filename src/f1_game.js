
/* ================= garage data & save ================= */
const CARS = [
  { id: 'hatch', name: 'Городской хэтч', type: 'hatch', price: 0, vmax: 50, acc: 2.7, hnd: 1.05, hp: 90, col: '#4f7cac' },
  { id: 'sedan', name: 'Седан Бриз', type: 'sedan', price: 1200, vmax: 56, acc: 3.2, hnd: 1, hp: 100, col: '#c8d1dc' },
  { id: 'suv', name: 'Внедорожник Атлас', type: 'suv', price: 2200, vmax: 52, acc: 3.0, hnd: .9, hp: 160, col: '#5b8c6a' },
  { id: 'pickup', name: 'Пикап Рабочий', type: 'pickup', price: 2800, vmax: 48, acc: 2.7, hnd: .88, hp: 150, col: '#d9a441' },
  { id: 'muscle', name: 'Мускул Ураган', type: 'muscle', price: 4200, vmax: 68, acc: 5.4, hnd: .92, hp: 110, col: '#a34a5a' },
  { id: 'coupe', name: 'Купе Вираж', type: 'coupe', price: 6000, vmax: 69, acc: 5.2, hnd: 1.15, hp: 100, col: '#ff5a36' },
  { id: 'super', name: 'Суперкар Зенит', type: 'super', price: 11000, vmax: 87, acc: 8.5, hnd: 1.1, hp: 90, col: '#ffb02e' },
  { id: 'h72', name: 'Хаяте 72 «Сэнсэй»', type: 'jdm72', price: 3500, vmax: 60, acc: 4.4, hnd: 1.1, hp: 100, col: '#c8d1dc', look: { rim: 2 } },
  { id: 'h85', name: 'Хаяте RS 85', type: 'jdm85', price: 7500, vmax: 68, acc: 5.3, hnd: 1.18, hp: 105, col: '#d63a3a', look: { rim: 1 } },
  { id: 'h92', name: 'Хаяте GT 92 «Ронин»', type: 'jdm92', rare: 2, price: 16000, vmax: 80, acc: 7.4, hnd: 1.3, hp: 120, col: '#5b6b82', look: { rim: 1, rc: 1 } },
  { id: 'h99', name: 'Хаяте GT-Z 99 «Сёгун»', type: 'jdm99', rare: 3, price: 28000, vmax: 88, acc: 8.8, hnd: 1.35, hp: 130, col: '#2456d6', look: { rim: 1, rc: 2, kit: 1, fb: 1, sk: 2, rb: 1 } },
  { id: 'h10', name: 'Хаяте X «Император»', type: 'jdmx', rare: 4, price: 55000, vmax: 98, acc: 11, hnd: 1.35, hp: 160, col: '#e6e1d6', look: { rim: 0, rc: 2, kit: 2, fb: 2, sk: 2, rb: 2 } },
  /* street only: not sold, can be taken and kept */
  { id: 'van', name: 'Фургон Маршрут', type: 'van', shop: false, price: 0, vmax: 44, acc: 2.1, hnd: .85, hp: 170, col: '#e6e1d6' },
  { id: 'taxi', name: 'Такси', type: 'taxi', shop: false, price: 0, vmax: 54, acc: 3.0, hnd: 1, hp: 100, col: '#f2c230' },
  { id: 'bus', name: 'Городской автобус', type: 'bus', shop: false, price: 0, vmax: 28, acc: 1.3, hnd: .65, hp: 320, col: '#2f6db3' },
  /* rare: the higher the tier, the less often it appears */
  { id: 'retro', name: 'Ретро Комета', type: 'muscle', rare: 1, shop: false, price: 0, vmax: 64, acc: 4.8, hnd: 1.05, hp: 130, col: '#2ee6d6', stripe: '#f4f1e8', look: { sp: 1, rim: 2 } },
  { id: 'drift', name: 'Дрифт-купе Сакура', type: 'coupe', rare: 2, shop: false, price: 0, vmax: 70, acc: 5.8, hnd: 1.3, hp: 125, col: '#ff5fb0', stripe: '#ffffff', accent: '#ff3d9a', look: { fb: 2, sk: 3, rb: 3, sp: 3, kit: 2, rim: 1, rc: 1, neon: 1 } },
  { id: 'monster', name: 'Монстр-трак Гром', type: 'monster', rare: 2, shop: false, price: 0, vmax: 42, acc: 4.2, hnd: .95, hp: 380, col: '#7dff6b', stripe: '#15171c', look: { rim: 0, rc: 1 } },
  { id: 'hyper', name: 'Гиперкар Стрела', type: 'hyper', rare: 3, shop: false, price: 0, vmax: 95, acc: 9.8, hnd: 1.25, hp: 150, col: '#00c8ff', stripe: '#0c0e13', accent: '#00e5ff', look: { fb: 2, sk: 3, rb: 3, sp: 3, kit: 2, rim: 1, rc: 1, neon: 2 } },
  { id: 'gold', name: 'Золотой Император', type: 'hyper', rare: 4, shop: false, price: 0, vmax: 100, acc: 10.5, hnd: 1.3, hp: 220, col: '#ffc420', stripe: '#fff6c8', accent: '#ffe27a', look: { fb: 2, sk: 3, rb: 3, sp: 3, kit: 2, rim: 1, rc: 2, neon: 5 } },
  { id: 'phantom', name: 'Фантом X', type: 'phantom', rare: 5, shop: false, price: 0, vmax: 108, acc: 11.2, hnd: 1.4, hp: 280, col: '#171226', stripe: '#9b6bff', accent: '#ff3dd0', look: { fb: 2, sk: 3, rb: 3, sp: 3, kit: 2, rim: 0, rc: 3, neon: 4 } }
];
const CUR = { id: null, stolen: false, tn: null };   // the car the player is in (his own, or a stolen one)
const PAINT = ['#ffffff', '#e6e1d6', '#c8d1dc', '#8b929e', '#4a505c', '#2e3a4d', '#15171c', '#050506', '#7a1020', '#d63a3a', '#ff5a36', '#ff8a1e', '#ffb02e', '#ffe227', '#b7e02a', '#35c759', '#5b8c6a', '#145c3a', '#19c3b0', '#35d6ff', '#4f7cac', '#2f6db3', '#1a2f8a', '#8f6bff', '#5a2a86', '#c437d6', '#ff3d81', '#ff9ec4', '#7a5232', '#c9a56a'];
const NEONS = [null, '#ff3d81', '#2ee6d6', '#4ade80', '#8f6bff', '#ffb02e', '#ff3030', '#3a6bff', '#ffffff', '#ffe227'];
const PRICE = { eng: [500, 1000, 1800], hnd: [400, 800, 1400], arm: [400, 800, 1400], sp: [0, 300, 600, 900], kit: [0, 500, 1000], rim: 150, rc: 100, neon: 250, paint: 100, fb: [0, 350, 600, 950], rb: [0, 350, 600, 950], sk: [0, 300, 550, 850], hood: [0, 300, 500, 800], hlc: 150, tint: [0, 150, 250, 400], fin: [0, 250, 350], tyre: [0, 600] };
const LOOK_DEF = { sp: 0, rim: 0, rc: 0, kit: 0, neon: 0, fb: 0, rb: 0, sk: 0, hood: 0, hlc: 0, tint: 0, fin: 0, tyre: 0, col2: '' };
let SAVE = { cash: 1500, best: 0, car: 'hatch', own: { hatch: 1 }, tune: {}, bought: {} };
try { const s = JSON.parse(localStorage.getItem('nk3_save') || 'null'); if (s && s.car) SAVE = Object.assign(SAVE, s); } catch (_) {}
const carDef = id => CARS.find(c => c.id === id) || CARS[0];
function tune(id) {
  const t = SAVE.tune[id]; if (t && t.col2 !== undefined) return t;
  return (SAVE.tune[id] = Object.assign({ eng: 0, hnd: 0, arm: 0, col: carDef(id).col }, LOOK_DEF, carDef(id).look, t));
}
if (!SAVE.own[SAVE.car]) SAVE.car = 'hatch';
CUR.id = SAVE.car;
function saveGame() { SAVE.cash = cash; SAVE.best = best; try { localStorage.setItem('nk3_save', JSON.stringify(SAVE)); } catch (_) {} }
function stats(id, t = tune(id)) {
  const c = carDef(id);
  return { vmax: c.vmax * (1 + .06 * t.eng), acc: c.acc * (1 + .1 * t.eng), hnd: c.hnd * (1 + .08 * t.hnd), hp: Math.round(c.hp * (1 + .25 * t.arm)) };
}

/* ================= state ================= */
const P = { y: 0, gv: 0, vy: 0, air: false, pitch: 0, roll: 0, x: 5 * B - 40, z: 5 * B + 3.7, a: 0, v: 0, hl: 2.25, hw: .95, hp: 100, hpMax: 100, vmax: 72, acc: 45, hnd: 1, steer: 0, th: 0 };
let state = 'menu', T = 0, cash = SAVE.cash, heat = 0, bust = 0, cd = 0, shake = 0, copSpawn = 0, mdelay = 0, seen = false, built = false, best = SAVE.best || 0, mission = null, snapCam = true;
const cops = [], traffic = [], peds = [];
let playerGroup = null, wheels = [], redMat, blueMat, copBodyGeo, copLight, glowPlane, glowLight, glowMat;

/* ================= peds & traffic ================= */
const PL = BS - 5;
function pedPlace(p) {
  const bx = p.i * B + HR + 2.5, bz = p.j * B + HR + 2.5, u = p.t * 4 * PL, s = Math.floor(u / PL) % 4, f = u - Math.floor(u / PL) * PL;
  if (s === 0) { p.x = bx + f; p.z = bz; p.ang = 0; } else if (s === 1) { p.x = bx + PL; p.z = bz + f; p.ang = Math.PI / 2; }
  else if (s === 2) { p.x = bx + PL - f; p.z = bz + PL; p.ang = Math.PI; } else { p.x = bx; p.z = bz + PL - f; p.ang = -Math.PI / 2; }
  if (p.dir < 0) p.ang += Math.PI;
}
function tpos(c) { const l = c.off === undefined ? c.lane : c.off; return c.ax === 0 ? { x: c.p, z: c.k * B + c.s * l } : { x: c.k * B - c.s * l, z: c.p }; }
function tang(c) { return c.ax === 0 ? (c.s > 0 ? 0 : Math.PI) : (c.s > 0 ? Math.PI / 2 : -Math.PI / 2); }
/* ================= driving & collisions (real car footprints) ================= */
function driveCar(c, th, st, dt, maxV, acc, hnd) {
  const target = th > 0 ? maxV * th : th < 0 ? -maxV * .3 : 0, dv = target - c.v;
  const same = (c.v >= 0 && dv >= 0) || (c.v <= 0 && dv <= 0);
  const rate = th === 0 ? 14 : (th > 0 && c.v >= 0 && dv < 0) ? 16 : same ? acc : 22;
  c.v += Math.sign(dv) * Math.min(Math.abs(dv), rate * dt);
  const yawMax = 11 / Math.max(1, Math.abs(c.v));   // no sharper than the tyres allow
  c.a += clamp(st * 2.3 * (hnd || 1) / (1 + Math.abs(c.v) / 62) * clamp(c.v / 9, -1, 1), -yawMax, yawMax) * dt;
  c.x += Math.cos(c.a) * c.v * dt; c.z += Math.sin(c.a) * c.v * dt;
}
function circleVsStatic(px, pz, r, s) {
  if (s.t === 0) {
    const cx = clamp(px, s.x0, s.x1), cz = clamp(pz, s.z0, s.z1), dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz);
    if (d >= r) return null;
    if (d < .001) { const m = [px - s.x0, s.x1 - px, pz - s.z0, s.z1 - pz], k = m.indexOf(Math.min(...m)); return [[-1, 1, 0, 0][k], [0, 0, -1, 1][k], m[k] + r]; }
    return [dx / d, dz / d, r - d];
  }
  if (s.t === 1) { const dx = px - s.x, dz = pz - s.z, d = Math.hypot(dx, dz), rr = r + s.r; if (d >= rr) return null; return d < .001 ? [1, 0, rr] : [dx / d, dz / d, rr - d]; }
  const c = Math.cos(s.a), sn = Math.sin(s.a), dx = px - s.x, dz = pz - s.z, lx = dx * c + dz * sn, lz = -dx * sn + dz * c;
  const ex = lx - clamp(lx, -s.hl, s.hl), ez = lz - clamp(lz, -s.hw, s.hw), d = Math.hypot(ex, ez);
  if (d >= r) return null;
  let nx, nz, dep;
  if (d < .001) { const m = [lx + s.hl, s.hl - lx, lz + s.hw, s.hw - lz], k = m.indexOf(Math.min(...m)); nx = [-1, 1, 0, 0][k]; nz = [0, 0, -1, 1][k]; dep = m[k] + r; }
  else { nx = ex / d; nz = ez / d; dep = r - d; }
  return [nx * c - nz * sn, nx * sn + nz * c, dep];
}
function collideWorld(o) {
  let imp = 0; const lox = XW + o.hw + 1.4, lo = -HR + o.hw + 1.4, hi = WS + HR - o.hw - 1.4;
  const edge = ang => { imp = Math.max(imp, Math.abs(o.v) * Math.abs(ang)); o.v *= .8; };
  if (o.x < lox) { o.x = lox; edge(Math.cos(o.a)); } if (o.x > hi) { o.x = hi; edge(Math.cos(o.a)); }
  if (o.z < lo) { o.z = lo; edge(Math.sin(o.a)); } if (o.z > hi) { o.z = hi; edge(Math.sin(o.a)); }
  const r = o.hw + .03, ext = o.hl - o.hw, n = Math.max(2, Math.ceil(2 * ext / (o.hw * 1.1)) + 1), step = 2 * ext / (n - 1), ca = Math.cos(o.a), sa = Math.sin(o.a);
  for (let i = 0; i < n; i++) {
    const off = -ext + i * step; let px = o.x + ca * off, pz = o.z + sa * off;
    for (const s of staticsAt(px, pz)) {
      const hit = circleVsStatic(px, pz, r, s); if (!hit) continue;
      o.x += hit[0] * hit[2]; o.z += hit[1] * hit[2]; px += hit[0] * hit[2]; pz += hit[1] * hit[2];
      if (o.vl) { const side = (ca * hit[1] - sa * hit[0]) * o.vl; if (side < 0) { imp = Math.max(imp, -side); o.vl *= .3; o.w *= .5; } }
      const vn = (ca * hit[0] + sa * hit[1]) * o.v;
      if (vn < 0 && Math.abs(o.v) > .1) { imp = Math.max(imp, -vn); o.v *= 1 - .7 * (-vn / Math.abs(o.v)); }
    }
  }
  return imp;
}
/* oriented box vs oriented box (separating axes); normal points from A to B */
function obbHit(A, B2) {
  const ca = Math.cos(A.a), sa = Math.sin(A.a), cb = Math.cos(B2.a), sb = Math.sin(B2.a), dx = B2.x - A.x, dz = B2.z - A.z;
  let best = 1e9, bn = null;
  for (const [ax, az] of [[ca, sa], [-sa, ca], [cb, sb], [-sb, cb]]) {
    const ra = A.hl * Math.abs(ax * ca + az * sa) + A.hw * Math.abs(-ax * sa + az * ca), rb = B2.hl * Math.abs(ax * cb + az * sb) + B2.hw * Math.abs(-ax * sb + az * cb);
    const dp = dx * ax + dz * az, ov = ra + rb - Math.abs(dp);
    if (ov <= 0) return null;
    if (ov < best) { best = ov; bn = dp >= 0 ? [ax, az] : [-ax, -az]; }
  }
  return { nx: bn[0], nz: bn[1], dep: best };
}
function pointInCar(px, pz, c, m) {
  const ca = Math.cos(c.a), sa = Math.sin(c.a), dx = px - c.x, dz = pz - c.z;
  return Math.abs(dx * ca + dz * sa) < c.hl + m && Math.abs(-dx * sa + dz * ca) < c.hw + m;
}

/* ================= player car with tuning ================= */
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
/* head lights and neon are shared objects that move onto whichever car the player drives */
let carLights = null;
function playerLights() {
  if (!carLights) {
    const heads = [-.68, .68].map(() => new THREE.SpotLight(0xfff0cc, 2.4, 80, .5, .6, 1));
    carLights = { heads, glow: new THREE.PointLight(0xff3d81, 0, 10) };
  }
  return carLights;
}
/* headlights: 0 off, 1 dipped, 2 main beam */
const BEAMS = [null, { power: 2.4, dist: 48, angle: .56, reach: 18 }, { power: 3.8, dist: 150, angle: .42, reach: 60 }];
const headMode = () => SAVE.lights === 0 || SAVE.lights === 2 ? SAVE.lights : 1;
function aimHeads(hl) {
  const m = BEAMS[headMode()];
  playerLights().heads.forEach((sl, n) => {
    const zz = n ? .68 : -.68; sl.intensity = m ? m.power : 0; if (!m) return;
    sl.distance = m.dist; sl.angle = m.angle; sl.position.set(hl - .1, .8, zz); sl.target.position.set(hl + m.reach, 0, zz * .6);
  });
}
function parkLights() {
  const L = playerLights();
  for (const l of L.heads) { scene.add(l, l.target); l.intensity = 0; }
  scene.add(L.glow); L.glow.intensity = 0;
}
/* pv = { id, tn } shows a car and parts that are only being tried on */
function rebuildPlayer(pv) {
  const def = carDef(pv ? pv.id : CUR.id || SAVE.car), tn = pv ? pv.tn : CUR.tn || tune(def.id), st = stats(def.id, tn), S = SPECS[def.type], hp0 = P.hp;
  if (playerGroup) { scene.remove(playerGroup); playerGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  const k = buildCar(S, { type: def.type, color: tn.col, q: 1, kit: tn.kit, spoiler: tn.sp, splitTail: true, fb: tn.fb, rb: tn.rb, sk: tn.sk, hood: tn.hood, col2: tn.col2, fin: tn.fin, tint: tn.tint, hlc: HL_COLS[tn.hlc | 0][1] });
  decorate(def, k);
  const g = new THREE.Group(), body = carGroup(k); wheels = [];   // the body rides on springs, the wheels stay on the road
  g.add(body); g.userData.body = body;
  const wg = wheelM(k.wr, k.ww, tn.rim, RIM_COLS[tn.rc][1], 1).build(), wmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .4 });
  k.wheels.forEach((w, n) => {
    const pivot = new THREE.Group(), spin = new THREE.Mesh(wg, wmat); spin.castShadow = true; pivot.add(spin); pivot.position.set(w[0], w[1], w[2]);
    wheels.push({ pivot, spin, steer: w[0] > 0 }); g.add(pivot);
  });
  const L = playerLights();
  L.heads.forEach(sl => { if (sl.color) sl.color.set(HL_COLS[tn.hlc | 0][1]); g.add(sl, sl.target); }); aimHeads(k.hl);
  glowLight = L.glow; glowLight.position.set(0, .3, 0); g.add(glowLight);
  if (!glowMat) glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const gp = new THREE.PlaneGeometry(k.L * 1.7, k.hw * 3.4); gp.rotateX(-Math.PI / 2);
  glowPlane = new THREE.Mesh(gp, glowMat.clone()); glowPlane.position.y = .14; glowPlane.userData.glow = true; g.add(glowPlane);
  const nc = NEONS[tn.neon]; glowPlane.visible = !!nc; glowLight.intensity = nc ? 1.4 : 0;
  if (nc) { glowPlane.material.color.set(nc); glowLight.color.set(nc); }
  playerGroup = g; scene.add(g); playerGroup.position.set(P.x, 0, P.z); playerGroup.rotation.y = -P.a;
  P.hl = k.hl; P.hw = k.hw; P.vmax = st.vmax; P.acc = st.acc; P.hnd = st.hnd; P.hpMax = st.hp; P.hp = Math.min(P.hp, st.hp);
  P.roofY = k.roofY; if (pv) P.hp = hp0;
  resetPhys();
}
