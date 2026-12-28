/* ================= vehicles: rarity, cars left on the streets, traffic that watches the road ================= */
const TIERS = [null,
  { n: 'Необычная', col: '#7dff6b', odds: .07 }, { n: 'Редкая', col: '#00e5ff', odds: .035 }, { n: 'Эпическая', col: '#b38cff', odds: .015 },
  { n: 'Легендарная', col: '#ffd23a', odds: .004 }, { n: 'Мифическая', col: '#ff3d9a', odds: .001 }];
const COMMON = ['sedan', 'sedan', 'hatch', 'hatch', 'suv', 'van', 'pickup', 'coupe', 'taxi', 'bus', 'muscle', 'sedan', 'hatch', 'suv', 'h72', 'h85'];
const CURB = COMMON.filter(t => t !== 'bus');
/* one roll per car that appears: the cooler the car, the smaller its slice */
function rollCar(list) {
  let r = Math.random();
  for (let t = TIERS.length - 1; t >= 1; t--) {
    if (r < TIERS[t].odds) { const o = CARS.filter(c => c.rare === t); return o[rand(o.length)]; }
    r -= TIERS[t].odds;
  }
  return carDef(list[rand(list.length)]);
}
const carColour = def => def.rare ? def.col : def.id === 'taxi' ? '#f2c230' : def.id === 'bus' ? ['#2f6db3', '#c8453b', '#2e8b57'][rand(3)] : CARCOL[rand(CARCOL.length)];
const lookTune = (id, col) => Object.assign({ eng: 0, hnd: 0, arm: 0, sp: 0, rim: 0, rc: 0, kit: 0, neon: 0 }, carDef(id).look, { col: col || carDef(id).col });

/* extra parts that only the special models have */
function decorate(def, k) {
  const S = SPECS[def.type], L = S.L, dark = C('#14161c');
  if (def.stripe) {
    const c = C(def.stripe);
    for (let u = .03; u < .98; u += .025) {
      const roof = u >= S.cab[1] && u <= S.cab[2];
      if (!roof && u > S.cab[0] - .02 && u < S.cab[3] + .02) continue;
      const y = roof ? S.roof - .005 : tab(S.top, u);
      for (const s of [-1, 1]) k.paint.box((u - .5) * L, y, s * .2, L * .027, .025, .2, c);
    }
  }
  if (def.id === 'monster') {
    for (const s of [-1, 1]) k.paint.box(s * (k.hl - .05), S.ride, 0, .22, .3, k.hw * 2.1, dark);
    k.paint.box(.1, S.roof, 0, .28, .14, 1.4, dark);
    for (let z = -.5; z <= .5; z += .33) k.lights.box(.26, S.roof + .02, z, .06, .1, .2, C('#fff3b0'));
  }
  if (def.accent) {
    const c = C(def.accent);
    for (const s of [-1, 1]) { k.lights.box(0, S.ride + .03, s * (k.hw - .01), L * .5, .045, .04, c); k.lights.box(k.hl * .72, S.ride + .3, s * k.hw * .62, .3, .03, .3, c); }
  }
}
const fleetCache = {};
function fleetParts(def, tn, wheelsIn) {
  const k = buildCar(SPECS[def.type], { color: tn.col, q: wheelsIn, kit: tn.kit, spoiler: tn.sp, bake: true, rim: tn.rim, rimCol: RIM_COLS[tn.rc][1] });
  decorate(def, k);
  return { k, geo: { p: k.paint.build(), g: k.glass.build(), l: k.lights.build() } };
}
const glowMats = {};
function fleetGroup(def, c) {
  const g = new THREE.Group(), pm = new THREE.Mesh(c.geo.p, paintMat); pm.castShadow = true;
  g.add(pm, new THREE.Mesh(c.geo.g, GLASS[0]), new THREE.Mesh(c.geo.l, lightMat)); g.userData.k = c.k; g.userData.own = [];
  if (def.rare >= 2) {   // a coloured pool of light under rare cars, in the colour of the tier
    if (!glowMats[def.rare]) glowMats[def.rare] = new THREE.MeshBasicMaterial({ map: glowTexture(), color: TIERS[def.rare].col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const gp = new THREE.PlaneGeometry(c.k.L * 1.9, c.k.hw * 4); gp.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(gp, glowMats[def.rare]); m.position.set(0, .14, 0); m.userData.glow = true; g.add(m); g.userData.own.push(gp);
  }
  return g;
}
/* shared (cached) model for traffic and parked cars */
function vehMesh(def, col) {
  const key = def.id + col, c = fleetCache[key] || (fleetCache[key] = fleetParts(def, lookTune(def.id, col), 0));
  return fleetGroup(def, c);
}
/* a one-off model with the player's own tuning (his car brought back to him) */
function ownMesh(def, tn) {
  const c = fleetParts(def, tn, 1), g = fleetGroup(def, c); g.userData.own.push(c.geo.p, c.geo.g, c.geo.l); return g;
}
function dropMesh(m) { scene.remove(m); if (m.userData && m.userData.own) for (const q of m.userData.own) q.dispose(); }

/* ---------- cars standing still: all of them can be taken ---------- */
const PARKED = [], PARK_SPOTS = [];
function addParked(def, col, x, z, a, extra, mesh) {
  const m = mesh || vehMesh(def, col); scene.add(m);
  const k = m.userData.k, v = Object.assign({ car: def.id, col, x, z, a, hl: k.hl, hw: k.hw, hp: def.hp, hpMax: def.hp, m, dead: 0 }, extra);
  m.position.set(x, groundY(x, z) + curbY(x, z), z); m.rotation.y = -a; PARKED.push(v); return v;
}
function removeParked(v) { const i = PARKED.indexOf(v); if (i >= 0) PARKED.splice(i, 1); dropMesh(v.m); }
function curbSpot(minD, maxD) {
  for (let t = 0; t < 80; t++) {
    const ax = rand(2), k = 1 + rand(N - 1), m = rand(N), sg = rand(2) * 2 - 1, al = m * B + HR + 22 + Math.random() * (B - R - 44);
    if (!segKept(ax, k, m) || segWater(ax, k, m)) continue;
    const x = ax === 0 ? al : k * B + sg * 13.3, z = ax === 0 ? k * B + sg * 13.3 : al, d = Math.hypot(x - P.x, z - P.z);
    if (d < minD || d > maxD || PARKED.some(o => Math.hypot(o.x - x, o.z - z) < 8)) continue;
    return { x, z, a: ax === 0 ? (sg > 0 ? 0 : Math.PI) : (sg > 0 ? Math.PI / 2 : -Math.PI / 2) };
  }
  return null;
}
function addCurbCar(minD, maxD, forced) {
  const s = curbSpot(minD, maxD); if (!s) return null;
  const def = forced ? carDef(forced) : rollCar(CURB);
  return addParked(def, carColour(def), s.x, s.z, s.a, { temp: true });
}

/* ---------- moving traffic ---------- */
const TRAFFIC_N = 62, LANES = [1.9, 3.7, 7.2, 10.7];
function newTraffic(minD, maxD, forced) {
  let sg = null, p = 0;
  for (let t = 0; t < 90; t++) {
    const s = randSeg(), q = s.m * B + 42 + Math.random() * (B - 84), x = s.ax ? s.k * B : q, z = s.ax ? q : s.k * B, d = Math.hypot(x - P.x, z - P.z);
    if (d >= minD && d <= maxD && !traffic.some(o => Math.hypot(o.x - x, o.z - z) < 16)) { sg = s; p = q; break; }
  }
  if (!sg) return null;
  const def = forced ? carDef(forced) : rollCar(COMMON), col = carColour(def), m = vehMesh(def, col), k = m.userData.k; scene.add(m);
  const lane = def.id === 'bus' || Math.random() < .5 ? 10.7 : 3.7, sp = (def.id === 'bus' ? 8 : def.rare ? 14 : 10) + Math.random() * 7;
  const c = { type: def.type, car: def.id, col, ax: sg.ax, k: sg.k, s: Math.random() < .5 ? 1 : -1, p, sp, v: sp, lane, home: lane, off: lane, stun: 0, hl: k.hl, hw: k.hw, x: 0, z: 0, a: 0, m, hp: def.hp, hpMax: def.hp, dead: 0, swap: 0, wait: 0, jam: 0, ghost: 0 };
  const t = tpos(c); c.x = t.x; c.z = t.z; c.a = tang(c); m.position.set(c.x, 0, c.z); m.rotation.y = -c.a; traffic.push(c); return c;
}
function initFleet() {
  for (const s of PARK_SPOTS) { const def = carDef(s.type); addParked(def, s.col, s.x, s.z, s.a, { fixed: true }); }
  addCurbCar(18, 110, 'retro');   // one unusual car near the start, so the idea is visible at once
  for (let n = 0; n < 12; n++) addCurbCar(14, 240);
  for (let n = 0; n < 12; n++) addCurbCar(240, 900);
}

/* obstacles a driver can see this frame */
const SEEN = [];
function gatherObstacles() {
  SEEN.length = 0; SEEN.push(P);
  for (const list of [traffic, PARKED, cops, GANG.cars]) for (const o of list) if (Math.abs(o.x - P.x) < 460 && Math.abs(o.z - P.z) < 460) SEEN.push(o);
}
/* nearest thing in the strip the car would cover if it drove at lane offset `lat` */
function laneScan(c, lat, ahead, ignoreCars, behind) {
  const t = tang(c), fx = Math.cos(t), fz = Math.sin(t); let best = null;
  for (const o of SEEN) {
    if (o === c) continue;
    const dx = o.x - c.x, dz = o.z - c.z; if (dx > 70 || dx < -70 || dz > 70 || dz < -70) continue;
    if (ignoreCars && o !== P) continue;
    const f = dx * fx + dz * fz; if (f > ahead + o.hl + c.hl || f < (behind ? -(c.hl + o.hl + 4) : .2)) continue;
    const da = o.a - t, hf = Math.abs(o.hl * Math.cos(da)) + Math.abs(o.hw * Math.sin(da)), hs = Math.abs(o.hl * Math.sin(da)) + Math.abs(o.hw * Math.cos(da));
    const side = -dx * fz + dz * fx - (lat - c.off); if (Math.abs(side) > c.hw + hs + .4) continue;
    const gap = f - c.hl - hf; if (!best || gap < best.gap) best = { gap, o };
  }
  return best;
}
/* junctions: the driver decides early, slows down and follows a curve; nothing jumps or spins on the spot */
const ENTRY = HR + 2;
const bez = (q, u) => { const v = 1 - u, a = v * v * v, b = 3 * v * v * u, d = 3 * v * u * u, e = u * u * u; return [a * q[0] + b * q[2] + d * q[4] + e * q[6], a * q[1] + b * q[3] + d * q[5] + e * q[7]]; };
const bezD = (q, u) => { const v = 1 - u, a = 3 * v * v, b = 6 * v * u, d = 3 * u * u; return [a * (q[2] - q[0]) + b * (q[4] - q[2]) + d * (q[6] - q[4]), a * (q[3] - q[1]) + b * (q[5] - q[3]) + d * (q[7] - q[5])]; };
function startTurn(c, end) {
  end.off = c.home; const to = tpos(end), x0 = c.x, z0 = c.z; let q;
  if (end.ax === c.ax) {   // U-turn: swing forward and round into the other side of the road
    const d = Math.max(4, Math.hypot(to.x - x0, to.z - z0) * .65), t = tang(c), fx = Math.cos(t) * d, fz = Math.sin(t) * d;
    q = [x0, z0, x0 + fx, z0 + fz, to.x + fx, to.z + fz, to.x, to.z];
  } else {
    const mx = c.ax === 0 ? to.x : x0, mz = c.ax === 0 ? z0 : to.z, k = .66;   // where the two lanes cross
    q = [x0, z0, x0 + (mx - x0) * k, z0 + (mz - z0) * k, to.x + (mx - to.x) * k, to.z + (mz - to.z) * k, to.x, to.z];
  }
  let len = 0, a = bez(q, 0); for (let i = 1; i <= 12; i++) { const b = bez(q, i / 12); len += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; }
  c.turn = { q, u: 0, len: Math.max(len, 1), v: clamp(len * .28, 3.8, 7.5), end }; c.plan = null;
}
const uTurn = c => startTurn(c, { ax: c.ax, k: c.k, s: -c.s, p: c.p });
function planJunction(c, node) {
  const ahead = segKept(c.ax, c.k, c.s > 0 ? node : node - 1), side = [];
  for (const ns of [1, -1]) if (segKept(c.ax ^ 1, node, ns > 0 ? c.k : c.k - 1)) side.push(ns);
  if (ahead && (!side.length || Math.random() > .35)) return { node, go: 'on' };
  if (side.length) return { node, go: 'side', ns: side[rand(side.length)] };
  return { node, go: 'back' };
}
/* anything close in front of a turning car */
function turnScan(c) {
  const fx = Math.cos(c.a), fz = Math.sin(c.a);
  for (const o of SEEN) {
    if (o === c || (c.ghost > 0 && o !== P)) continue;
    const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz; if (f < .5 || f > c.hl + o.hl + 4) continue;
    if (Math.abs(-dx * fz + dz * fx) < c.hw + o.hw + .2) return o;
  }
  return null;
}
function driveTurn(c, dt) {
  const T_ = c.turn, far = Math.abs(c.x - P.x) > 460 || Math.abs(c.z - P.z) > 460, hit = far ? null : c.rsv ? pathScan(c) : turnScan(c);
  c.hold = !!(hit && hit.hold && c.v < 2);
  c.v += clamp((hit ? 0 : Math.min(T_.v, threatLimit(c))) - c.v, -24 * dt, 4 * dt);
  c.byP = !!(hit && c.v < 2 && (hit === P || hit.byP));   // queued because of the player: nobody pushes through
  c.jam = hit && !c.byP && c.v < .5 ? c.jam + dt * (hit.hold ? .25 : 1) : 0; if (c.jam > 8) { c.ghost = 3; c.jam = 0; }
  const d = bezD(T_.q, T_.u); T_.u = Math.min(1, T_.u + c.v * dt / Math.max(Math.hypot(d[0], d[1]), T_.len * .4));
  const at = bez(T_.q, T_.u), dir = bezD(T_.q, T_.u), k = Math.min(1, dt * 10);
  c.x += (at[0] - c.x) * k; c.z += (at[1] - c.z) * k;
  if (Math.hypot(dir[0], dir[1]) > .1) c.a += clamp(angDiff(c.a, Math.atan2(dir[1], dir[0])) * k, -1.5 * dt, 1.5 * dt);
  if (T_.u >= 1) { const e = T_.end; c.ax = e.ax; c.k = e.k; c.s = e.s; c.p = e.p; c.off = c.lane = e.off; c.turn = null; }
}
function updateTraffic(c, dt) {
  if (c.dead) return;
  const far = Math.abs(c.x - P.x) > 460 || Math.abs(c.z - P.z) > 460;
  c.swap -= dt; if (c.ghost > 0) c.ghost -= dt;
  let dLat = 0;
  if (c.stun > 0) { c.stun -= dt; c.v = 0; return; }
  if (c.turn) { driveTurn(c, dt); return; }
  {
    let target = c.sp;
    if (!far) {
      const look = 16 + c.v * 1.5, hit = laneScan(c, c.off, look, c.ghost > 0);
      if (hit) {
        target = Math.min(c.sp, Math.max(0, (hit.gap - 2.6) * 1.15));
        if (target < c.sp * .75 && c.swap <= 0 && !hit.o.hold && hit.gap > 2.2) {   // try to go around: the closest free lane wins
          for (const lat of LANES.slice().sort((a, b) => Math.abs(a - c.off) - Math.abs(b - c.off))) {
            if (Math.abs(lat - c.off) < 2 || !mayShift(c, lat, Math.abs(hit.o.v || 0) < 1) || laneScan(c, lat, look + 6, false, true)) continue;
            c.lane = lat; c.swap = 2.2; break;
          }
        }
        if (c.lane !== c.off && hit.gap > 3.5 && !laneScan(c, c.lane, look, c.ghost > 0)) target = Math.max(target, Math.min(c.sp, 6));
        const byPlayer = hit.o === P && c.v < 1.5;
        c.wait = byPlayer ? c.wait + dt : 0;
        if (byPlayer && c.wait > 2.5 && c.wait - dt <= 2.5 && Math.hypot(c.x - P.x, c.z - P.z) < 40) sfx('honk');
        if (c.wait > 9) { c.wait = 0; c.ghost = 3; uTurn(c); return; }
        c.byP = c.v < 2 && (hit.o === P || !!hit.o.byP);
        c.jam = c.v < .5 && !c.byP ? c.jam + dt * (hit.o.hold ? .25 : 1) : 0; if (c.jam > 10) { c.ghost = 2.5; c.jam = 0; }   // untie two cars waiting for each other
      } else {
        c.wait = c.jam = 0; c.byP = false;
        if (c.lane !== c.home && c.swap <= 0 && mayShift(c, c.home) && !laneScan(c, c.home, look + 12, false, true)) { c.lane = c.home; c.swap = 2; }
      }
      if (c.plan && c.plan.go !== 'on') target = Math.min(target, 6 + Math.max(0, Math.abs(c.plan.node * B - c.p) - ENTRY) * .4);   // slow before turning
      const ahead = laneScan(c, c.off, 45, false), stop = c.ally && c.stun > 0 ? 1e9 : junctionLimit(c, dt, ahead);
      c.hold = c.v < 2 && (stop < 3 || !!(ahead && ahead.o.hold && ahead.gap < 8));
      target = Math.min(target, stop, threatLimit(c));
      c.v += clamp(target - c.v, -20 * dt, 4.5 * dt); if (hit && hit.gap < .9) c.v = 0;
    } else c.v = c.sp;
    const off0 = c.off, rate = Math.min(5.5, c.v * .6 + 1.4);
    const side = c.lane !== c.off && !far && laneScan(c, c.off + clamp(c.lane - c.off, -.7, .7), 0, false, true);   // somebody alongside: wait
    if (!(side && side.gap < .2)) c.off += clamp(c.lane - c.off, -rate * dt, rate * dt); dLat = (c.off - off0) / Math.max(dt, .001);
    c.p += c.s * c.v * dt;
    const node = c.s > 0 ? Math.floor(c.p / B) + 1 : Math.ceil(c.p / B) - 1, dist = Math.abs(node * B - c.p);
    if (node >= 0 && node <= N && dist < 48) {
      if (!c.plan || c.plan.node !== node) c.plan = planJunction(c, node);
      if (dist <= ENTRY && c.plan.go !== 'on' && !c.plan.done) {
        if (dist > ENTRY - 6) {   // at the mouth of the junction
          if (c.plan.go === 'side') startTurn(c, { ax: c.ax ^ 1, k: node, s: c.plan.ns, p: c.k * B + c.plan.ns * ENTRY }); else uTurn(c);
          return;
        }
        c.plan.done = true;   // appeared inside the junction: drive straight through if the road goes on
      }
    }
    if (c.p < 0 || c.p > WS || !segKept(c.ax, c.k, clamp(Math.floor(c.p / B), 0, N - 1))) { c.p = clamp(c.p - c.s * c.v * dt, 0, WS); uTurn(c); return; }
  }
  const t = tpos(c), k = Math.min(1, dt * 4);
  c.x += (t.x - c.x) * k; c.z += (t.z - c.z) * k; c.a += clamp(angDiff(c.a, tang(c) + clamp(dLat / Math.max(c.v, 7), -.3, .3)) * k, -1.1 * dt, 1.1 * dt);
}

/* ---------- recycling keeps the streets around the player busy ---------- */
let fleetT = 0;
function updateFleet(dt, play) {
  updateLights(dt); fleetT -= dt;
  if (fleetT > 0) return;
  fleetT = .5;
  for (let i = traffic.length - 1; i >= 0; i--) {
    const c = traffic[i]; if (c.ally) continue;
    if (Math.hypot(c.x - P.x, c.z - P.z) > 440) { dropMesh(c.m); traffic.splice(i, 1); }
  }
  for (let n = 0; n < 4 && traffic.length - ALLIES.length < TRAFFIC_N; n++) newTraffic(130, 400);
  for (let i = PARKED.length - 1; i >= 0; i--) { const v = PARKED[i]; if (v.temp && !v.dead && Math.hypot(v.x - P.x, v.z - P.z) > 520) removeParked(v); }
  let temps = 0, close = 0; for (const v of PARKED) if (v.temp) { temps++; if (Math.hypot(v.x - P.x, v.z - P.z) < 260) close++; }
  if (temps < 26 && close < 12) addCurbCar(120, 300);
  if (!play) return;
  for (const list of [traffic, PARKED]) for (const c of list) {
    const def = c.car && carDef(c.car);
    if (def && def.rare >= 2 && !c.seenRare && !c.dead && !c.mine && Math.hypot(c.x - P.x, c.z - P.z) < 75) { c.seenRare = true;  }
  }
}
/* rare cars show up on the radar and the map */
function rareCars() {
  const out = [];
  for (const list of [traffic, PARKED]) for (const c of list) { const def = c.car && carDef(c.car); if (def && def.rare >= 2 && !c.dead && !c.mine) out.push({ x: c.x, z: c.z, col: TIERS[def.rare].col }); }
  return out;
}
