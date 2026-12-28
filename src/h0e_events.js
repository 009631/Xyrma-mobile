/* ================= partners, street races, player waypoint and road routing =================
   АНАЛОГ: союзники это напарники Марк (чинит) и Лия (снимает розыск); гонка это заезд по 7 отметкам против 3 машин. */
const ALLIES = [];
let WP = null;
function makeAllies() {
  for (const [name, col, ax, k, m, role] of [['Марк', '#5ab8ff', 0, 5, 5, 'mech'], ['Лия', '#ff7ac8', 1, 5, 3, 'fixer']]) {
    const sg = segKept(ax, k, m) ? { ax, k, m } : randSeg(), S = SPECS.muscle, grp = trafficMesh('muscle', col);
    const c = { type: 'muscle', ax: sg.ax, k: sg.k, s: 1, p: (sg.m + .5) * B, sp: 9, v: 9, lane: 3.7, home: 3.7, off: 3.7, swap: 0, wait: 0, jam: 0, ghost: 0, dead: 0, stun: 0, hl: S.L / 2, hw: S.W / 2, x: 0, z: 0, a: 0, m: grp, ally: col, name, role, cool: 0 };
    const t = tpos(c); c.x = t.x; c.z = t.z; c.a = tang(c); scene.add(grp); traffic.push(c); ALLIES.push(c);
  }
}
function updateAllies(dt) {
  for (const c of ALLIES) {
    c.cool = Math.max(0, c.cool - dt);
    const d = Math.hypot(P.x - c.x, P.z - c.z);
    if (d > 16 || Math.abs(P.v) > 7) continue;
    c.stun = Math.max(c.stun, .4);                       // partner waits for you
    if (c.cool > 0 || Math.abs(P.v) > 2.5) continue;
    if (c.role === 'mech' && P.hp < P.hpMax - 1) { P.hp = P.hpMax; c.cool = 60; toast(c.name + ': починил твою тачку', 'good'); }
    else if (c.role === 'fixer' && heat > 0) { heat = 0; c.cool = 60; toast(c.name + ': розыск снят', 'good'); }
  }
}
/* breadth-first route over the road graph: list of {x,z} nodes */
function nearNode(x, z) {
  const [i0, j0] = nodeOf(x, z); let best = null, bd = 1e9;
  for (let r = 0; r < 8 && !best; r++) for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) {
    if (!nodeOK(i, j)) continue; const d = Math.hypot(i * B - x, j * B - z); if (d < bd) { bd = d; best = [i, j]; }
  }
  return best || [5, 5];
}
function bfs(a, b) {
  const id = (i, j) => i * (N + 1) + j, prev = new Map([[id(a[0], a[1]), null]]), q = [a];
  for (let h_ = 0; h_ < q.length; h_++) {
    const [i, j] = q[h_]; if (i === b[0] && j === b[1]) break;
    for (const [di, dj] of DIRS) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni > N || nj > N || prev.has(id(ni, nj)) || !segKept(di ? 0 : 1, di ? j : i, di ? Math.min(i, ni) : Math.min(j, nj))) continue;
      prev.set(id(ni, nj), [i, j]); q.push([ni, nj]);
    }
  }
  const out = []; let cur = b; if (!prev.has(id(b[0], b[1]))) return [a, b];
  while (cur) { out.push(cur); cur = prev.get(id(cur[0], cur[1])); }
  return out.reverse();
}
function roadRoute(ax, az, bx, bz) {
  const pts = bfs(nearNode(ax, az), nearNode(bx, bz)).map(n => ({ x: n[0] * B, z: n[1] * B }));
  while (pts.length > 1 && Math.hypot(pts[1].x - ax, pts[1].z - az) < Math.hypot(pts[1].x - pts[0].x, pts[1].z - pts[0].z) + 4) pts.shift();
  if (pts.length && Math.hypot(pts[pts.length - 1].x - bx, pts[pts.length - 1].z - bz) > 2) pts.push({ x: bx, z: bz });
  pts.unshift({ x: ax, z: az }); return pts;
}
/* ---------- street race ---------- */
const RACE = { start: [6, 5], on: false, cps: [], i: 0, rivals: [], line: [], len: 0, count: 0, wait: 0, cool: 0, done: 0, ring: null };
function makeRace() {
  const way = [[6, 5], [9, 5], [9, 3], [7, 3], [7, 2], [5, 2], [5, 5], [6, 5]], line = [];
  for (let k = 0; k < way.length - 1; k++) for (const n of bfs(way[k], way[k + 1])) { const p = { x: n[0] * B, z: n[1] * B }, l = line[line.length - 1]; if (!l || l.x !== p.x || l.z !== p.z) line.push(p); }
  RACE.line = line; RACE.cps = way.slice(1).map(n => ({ x: n[0] * B, z: n[1] * B }));
  let len = 0; line[0].s = 0; for (let k = 1; k < line.length; k++) { len += Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z); line[k].s = len; } RACE.len = len;
  const S = SPECS.coupe;
  ['#eef1f6', '#c9ced8', '#ffffff'].forEach((col, n) => { const m = trafficMesh('coupe', col); m.visible = false; scene.add(m); RACE.rivals.push({ m, s: 0, v: 0, x: 0, z: 0, a: 0, hl: S.L / 2, hw: S.W / 2, lane: [-5, 0, 5][n], top: 24 + n * 2.2, place: 0 }); });
  RACE.ring = new THREE.Mesh(new THREE.TorusGeometry(9, .5, 8, 36), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }));
  RACE.ring.rotation.x = Math.PI / 2; RACE.ring.position.set(RACE.start[0] * B, .5, RACE.start[1] * B); scene.add(RACE.ring);
}
function linePos(s) {
  const L = RACE.line; let k = 1; while (k < L.length - 1 && L[k].s < s) k++;
  const a = L[k - 1], b = L[k], t = clamp((s - a.s) / (b.s - a.s || 1), 0, 1);
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, a: Math.atan2(b.z - a.z, b.x - a.x), next: b.s - s, prev: s - a.s };
}
/* a rival's place: the route averaged over a few metres, so corners become arcs */
function racePos(s, lane) {
  let x = 0, z = 0;
  for (let k = -3; k <= 3; k++) { const p = linePos(clamp(s + k * 4.5, 0, RACE.len)); x += p.x - Math.sin(p.a) * lane; z += p.z + Math.cos(p.a) * lane; }
  return { x: x / 7, z: z / 7 };
}
function startRace() {
  RACE.on = true; RACE.i = 0; RACE.count = 3.2; RACE.done = 0; mission = null; heat = 0; copSpawn = 0;
  for (const c of cops) scene.remove(c.m); cops.length = 0;
  P.x = RACE.start[0] * B - 6; P.z = RACE.start[1] * B + 5; P.a = 0; P.v = 0; camA = 0; snapCam = true;
  RACE.rivals.forEach((r, n) => { r.s = 6 + n * 5; r.v = 0; r.place = 0; r.m.visible = true; });
  toast('Гонка: 3 соперника, 7 отметок', '');
}
function stopRace(msg, k) { RACE.on = false; RACE.cool = 8; mdelay = 2; for (const r of RACE.rivals) r.m.visible = false; if (msg) toast(msg, k); }
function updateRace(dt) {
  RACE.cool = Math.max(0, RACE.cool - dt);
  const sx = RACE.start[0] * B, sz = RACE.start[1] * B;
  if (RACE.ring) RACE.ring.visible = !RACE.on;
  if (!RACE.on) {
    const near = RACE.cool <= 0 && !FOOT.on && Math.hypot(P.x - sx, P.z - sz) < 10 && Math.abs(P.v) < 2.5;
    RACE.wait = near ? RACE.wait + dt : 0; if (RACE.wait > 1) { RACE.wait = 0; startRace(); }
    return;
  }
  if (RACE.count > 0) {
    const before = Math.ceil(RACE.count); RACE.count -= dt; P.v = 0;
    if (Math.ceil(RACE.count) < before) { toast(RACE.count > 0 ? String(Math.ceil(RACE.count)) : 'Поехали!', RACE.count > 0 ? '' : 'good'); sfx('honk'); }
  }
  for (const r of RACE.rivals) {
    const q = linePos(r.s);
    if (RACE.count <= 0) {
      const corner = q.next < 34 || q.prev < 8 ? 13 : r.top;
      r.v += clamp(corner - r.v, -9 * dt, 3.4 * dt); r.s = Math.min(RACE.len, r.s + r.v * dt);
      if (r.s >= RACE.len && !r.place) r.place = ++RACE.done;
    }
    const p = racePos(r.s, r.lane), p0 = racePos(Math.max(0, r.s - 3), r.lane), p1 = racePos(Math.min(RACE.len, r.s + 3), r.lane);
    r.x = p.x; r.z = p.z; if (Math.hypot(p1.x - p0.x, p1.z - p0.z) > .2) r.a += angDiff(r.a, Math.atan2(p1.z - p0.z, p1.x - p0.x)) * Math.min(1, dt * 6);
    r.m.position.set(r.x, 0, r.z); r.m.rotation.y = -r.a;
    const hit = !r.place && obbHit(P, r);
    if (hit) { P.x -= hit.nx * hit.dep; P.z -= hit.nz * hit.dep; P.v *= .93; }
  }
  const cp = RACE.cps[RACE.i];
  if (Math.hypot(P.x - cp.x, P.z - cp.z) < 24) {
    RACE.i++; sfx('good');
    if (RACE.i >= RACE.cps.length) {
      const place = 1 + RACE.done, prize = [700, 350, 150, 0][Math.min(3, place - 1)];
      cash += prize; saveBest(); stopRace('Финиш: ' + place + ' место' + (prize ? ' +$' + prize : ''), place < 4 ? 'good' : 'bad'); return;
    }
  }
  if (Math.hypot(P.x - cp.x, P.z - cp.z) > 900) stopRace('Гонка прервана', 'bad');
}
function racePlace() {
  const cp = RACE.cps[RACE.i], prevS = RACE.line.find(p => p.x === cp.x && p.z === cp.z && (RACE.i < RACE.cps.length - 1 || p.s > 0));
  const mine = (prevS ? prevS.s : RACE.len) - Math.hypot(P.x - cp.x, P.z - cp.z);
  return 1 + RACE.rivals.filter(r => r.place || r.s > mine).length;
}
/* the point the game is currently sending you to */
function objective() {
  if (RACE.on) { const c = RACE.cps[RACE.i]; return { x: c.x, z: c.z, label: String(RACE.i + 1) }; }
  if (mission) { const t = missionTarget(); return { x: t.x, z: t.z, label: mission.stage === 0 ? 'А' : 'Б' }; }
  return null;
}
/* ---------- hostile gang ("enemies") ----------
   АНАЛОГ: в задании есть враги, а в игре их не было, поэтому добавлена банда на двух машинах:
   садится на хвост после тайника или случайно; оторваться = 8 секунд дальше 200 м. */
const GANG = { cars: [], on: false, next: 140, lost: 0, zx: 0, zz: 0, zt: 0, hit: 0 };
function startGang() {
  if (GANG.on || RACE.on) return;
  GANG.on = true; GANG.lost = -10; GANG.zt = 0;   // grace time to catch up
  const f = nodeOf(P.x, P.z), S = SPECS.pickup;
  for (let k = 0; k < 2; k++) {
    const n = randNode(f, 2, 2), m = trafficMesh('pickup', '#8c1f2b'); scene.add(m);
    GANG.cars.push({ x: n[0] * B, z: n[1] * B, a: 0, v: 0, hl: S.L / 2, hw: S.W / 2, nx: n[0], ny: n[1], px: -99, py: -99, esc: 0, m });
  }
  toast('Банда села на хвост. Оторвись!', 'bad');
}
function stopGang(msg) { for (const c of GANG.cars) scene.remove(c.m); GANG.cars.length = 0; GANG.on = false; GANG.next = 150 + Math.random() * 90; if (msg) toast(msg, 'good'); }
function updateGang(dt) {
  if (!GANG.on) { if (!RACE.on && heat <= 0) { GANG.next -= dt; if (GANG.next <= 0) startGang(); } return; }
  GANG.hit = Math.max(0, GANG.hit - dt);
  let near = 1e9;
  for (const c of GANG.cars) {
    const tg = copTarget(c), d = angDiff(c.a, Math.atan2(tg.z - c.z, tg.x - c.x));
    let st = clamp(d * 2.5, -1, 1), th = Math.abs(d) > 1.2 ? .35 : 1;
    if (c.esc > 0) { c.esc -= dt; th = -1; st = -st; }
    driveCar(c, th, st, dt, cornerSpeed(c, d, Math.hypot(P.x - c.x, P.z - c.z) < 55, 32), 8, 1); if (collideWorld(c) > 6) c.esc = .8;
    const hit = obbHit(P, c);
    if (hit) { P.x -= hit.nx * hit.dep * .5; P.z -= hit.nz * hit.dep * .5; c.x += hit.nx * hit.dep * .5; c.z += hit.nz * hit.dep * .5; if (GANG.hit <= 0) { P.hp -= 5; P.v *= .85; c.v *= .5; GANG.hit = .8; sfx('crash', .5); shake = .5; } }
    near = Math.min(near, Math.hypot(P.x - c.x, P.z - c.z)); c.m.position.set(c.x, groundY(c.x, c.z), c.z); c.m.rotation.y = -c.a;
  }
  GANG.lost = near > 200 ? GANG.lost + dt : 0;
  GANG.zt -= dt;
  if (GANG.zt <= 0) {   // the radar only learns a rough area, refreshed every 2 s
    GANG.zt = 2; const c = GANG.cars[0], a = Math.random() * 6.28;
    GANG.zx = c.x + Math.cos(a) * 35; GANG.zz = c.z + Math.sin(a) * 35;
  }
  if (GANG.lost > 8) stopGang('Банда отстала');
}
