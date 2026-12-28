/* ================= freerunners ================= */
const FR = { pool: [], next: 9, spot: null, ttl: 0, cool: 0 };
const smooth = t => t * t * (3 - 2 * t);
function makeRunners() {
  const hood = ['#ff3d81', '#2ee6d6', '#ffb02e', '#8f6bff', '#4ade80', '#e6e1d6'], skins = ['#f1c9a5', '#d9a47c', '#a9714c', '#7a4a30'];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
  for (let k = 0; k < 6; k++) {
    const sh = C(hood[k]), pt = C(['#23262f', '#3a4254', '#1c1f28', '#4a3f35'][k % 4]), sk = C(skins[k % 4]), sho = C('#f2f2f2');
    const root = new THREE.Group(), body = new THREE.Group(); body.position.y = .9; root.add(body);
    const U = new Merger();
    U.box(0, 0, 0, .28, .62, .5, sh); U.box(-.2, .08, 0, .14, .42, .34, C('#1d2230'));
    mat4.makeScale(.15, .17, .15); mat4.setPosition(0, .8, 0); U.geo(ICO, mat4, sk);
    mat4.makeScale(.17, .1, .17); mat4.setPosition(0, .92, 0); U.geo(ICO, mat4, k % 2 ? C('#1c1612') : sh);
    body.add(new THREE.Mesh(U.build(), mat));
    const limb = (z, y, w, h, col, foot) => {
      const g = new THREE.Group(); g.position.set(0, y, z); const M = new Merger(); M.box(0, -h, 0, w, h, w * 1.15, col);
      if (foot) M.box(.06, -h, 0, .3, .1, .22, sho); else M.box(0, -h - .06, 0, .11, .1, .11, sk);
      g.add(new THREE.Mesh(M.build(), mat)); body.add(g); return g;
    };
    const arms = [limb(-.31, .56, .13, .58, sh), limb(.31, .56, .13, .58, sh)], legs = [limb(-.11, 0, .17, .9, pt, true), limb(.11, 0, .17, .9, pt, true)];
    root.visible = false; scene.add(root);
    FR.pool.push({ m: root, body, arms, legs, on: false, idx: 0, u: 0, D: 1, sp: .9 + Math.random() * .25, ph: 0, hd: 0, x: 0, z: 0, y: 0, down: 0, spot: null, last: 0 });
  }
}
function segDur(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), dy = Math.abs(b.y - a.y);
  switch (b.t) {
    case 'run': return Math.max(.2, d / 5.8);
    case 'climb': return 1.05;
    case 'jump': return .45 + d / 11 + (b.f ? .18 : 0);
    case 'drop': return .5 + dy * .07 + d / 10 + (b.f ? .15 : 0);
    case 'rail': return d / 2.6;
    default: return .6;
  }
}
function runnerStart(r, spot, idx) {
  r.spot = spot; r.on = true; r.idx = idx; r.u = 0; r.down = 0; r.m.visible = true;
  const n = spot.route[idx]; r.x = n.x; r.z = n.z; r.y = n.y; r.D = segDur(n, spot.route[(idx + 1) % spot.route.length]);
  const nx = spot.route[(idx + 1) % spot.route.length]; r.hd = Math.atan2(nx.z - n.z, nx.x - n.x);
}
function runnerPose(r, a, b, u, dt) {
  const t = b.t, run = r.ph, sw = Math.sin(run), body = r.body, A = r.arms, L = r.legs;
  let lean = -.18, by = .9, flip = 0, aA = sw * .8, aB = -sw * .8, lA = sw * 1, lB = -sw * 1, sideArm = 0;
  if (t === 'run') { by = .9 + Math.abs(Math.cos(run)) * .06; }
  else if (t === 'climb') { lean = -.05; aA = aB = 2.9 - Math.sin(run * 1.5) * .3; lA = Math.sin(run * 1.5) * .9; lB = -lA; }
  else if (t === 'jump' || t === 'drop') {
    const air = smooth(u); lean = -.1 - .25 * Math.sin(u * 3.1);
    if (b.f) { flip = -6.2832 * smooth(clamp((u - .05) / .9, 0, 1)); lA = lB = 1.5; aA = aB = 1.4; by = .85; }
    else { lA = 1.0 + .3 * air; lB = -.5; aA = 2.6 - air; aB = 2.2 - air; }
  } else if (t === 'rail') { sideArm = 1.35; lean = -.05; lA = lB = .15; aA = aB = 0; by = .9 + Math.sin(run * 2) * .01; }
  else if (t === 'roll') { flip = -6.2832 * smooth(u); by = .9 - .42 * Math.sin(3.1416 * u); lA = lB = 1.9; aA = aB = 1.6; lean = 0; }
  body.position.y = by; body.rotation.z = flip + (flip ? 0 : lean);
  A[0].rotation.z = aA; A[1].rotation.z = aB; A[0].rotation.x = sideArm ? -sideArm : 0; A[1].rotation.x = sideArm ? sideArm : 0;
  L[0].rotation.z = lA; L[1].rotation.z = lB;
}
function updateRunners(dt, play) {
  if (!FR.pool.length) return;
  FR.cool -= dt;
  /* spawn a crew from time to time */
  if (play && !FR.spot) {
    FR.next -= dt;
    if (FR.next <= 0 && SPOTS.length) {
      const list = SPOTS.map(s => ({ s, d: Math.hypot(s.x - P.x, s.z - P.z) })).sort((a, b) => a.d - b.d), near = list.filter(o => o.d > 60 && o.d < 480);
      const pick = (near.length ? near[rand(near.length)] : list[list.length - 1]).s;
      FR.spot = pick; FR.ttl = 60 + Math.random() * 25; const L = pick.route.length, n = 3 + rand(2), off = rand(L);
      for (let k = 0; k < n; k++) runnerStart(FR.pool[k], pick, (off + Math.floor(k * L / n)) % L);
      
    }
  }
  if (FR.spot) {
    FR.ttl -= dt;
    if (FR.ttl < 0 && (!play || Math.hypot(FR.spot.x - P.x, FR.spot.z - P.z) > 110 || FR.ttl < -25)) { for (const r of FR.pool) { r.on = false; r.m.visible = false; } FR.spot = null; FR.next = 25 + Math.random() * 35; }
  }
  for (const r of FR.pool) {
    if (!r.on) continue;
    const sp = r.spot, L = sp.route.length, a = sp.route[r.idx], b = sp.route[(r.idx + 1) % L];
    if (r.down > 0) {
      r.down -= dt; r.body.position.y = .3; r.body.rotation.z = 1.5; r.m.position.set(r.x, r.y, r.z); r.arms[0].rotation.z = 2; r.arms[1].rotation.z = -1; r.legs[0].rotation.z = .5; r.legs[1].rotation.z = -.4;
      continue;
    }
    r.ph += dt * (b.t === 'run' ? 10 * r.sp : b.t === 'rail' ? 4 : 9);
    r.u += dt * (b.t === 'run' ? r.sp : 1) / r.D;
    if (r.u >= 1) {
      if (b.f && b.t !== 'roll' && play && FR.cool <= 0 && Math.hypot(b.x - P.x, b.z - P.z) < 45) { cash += 15;  FR.cool = 3; }
      r.idx = (r.idx + 1) % L; r.u = 0; const n2 = sp.route[(r.idx + 1) % L]; r.D = segDur(sp.route[r.idx], n2); continue;
    }
    const u = r.u, from = a, to = b; let x = from.x + (to.x - from.x) * u, z = from.z + (to.z - from.z) * u, y = from.y + (to.y - from.y) * u;
    if (b.t === 'climb') { const vy = smooth(clamp(u / .75, 0, 1)), hx = smooth(clamp((u - .35) / .65, 0, 1)); x = from.x + (to.x - from.x) * hx; z = from.z + (to.z - from.z) * hx; y = from.y + (to.y - from.y) * vy; }
    else if (b.t === 'jump' || b.t === 'drop') { const h = b.t === 'drop' ? .5 + Math.hypot(to.x - from.x, to.z - from.z) * .06 : .7 + Math.hypot(to.x - from.x, to.z - from.z) * .09; y += 4 * h * u * (1 - u); }
    const hd = Math.atan2(to.z - from.z, to.x - from.x); if (Math.hypot(to.x - from.x, to.z - from.z) > .8) r.hd += angDiff(r.hd, hd) * Math.min(1, dt * 12);
    r.x = x; r.z = z; r.y = y; r.m.position.set(x, y, z); r.m.rotation.y = -r.hd;
    runnerPose(r, a, b, u, dt);
    if (play && r.y < GY + 2 && Math.abs(P.v) > 4 && pointInCar(r.x, r.z, { x: P.x, z: P.z, a: P.a, hl: P.hl, hw: P.hw }, .4)) { r.down = 6; addHeat(.9); cash = Math.max(0, cash - 60); toast('Сбил фрирайдера. Штраф $60', 'bad'); }
  }
}
