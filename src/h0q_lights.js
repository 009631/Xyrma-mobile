/* ================= traffic lights, right of way at junctions, braking for reckless drivers =================
   A car may enter a junction only with a grant: green light (or a yellow it cannot stop for), free room on the
   far side, and a path that crosses nobody who already holds a grant. Police and racers never ask. */
const JUNCS = {}, LCOL = ['#ff3030', '#ffc21a', '#2dff8a'], LOFF = ['#3a1210', '#3a2c0c', '#0d3320'];
const CTL = [0, 1, 2].map(n => ({ ax: n & 1, st: 0, t: n * 3.5, q: [0, 0], cur: [0, 0] }));
const LAMPS = [];   // { g, ax, col, mesh }
let lampOn, lampOff, jStamp = 0;

function junc(i, j) {
  const key = i * 100 + j; if (JUNCS[key]) return JUNCS[key];
  const arms = [segKept(0, j, i), segKept(0, j, i - 1), segKept(1, i, j), segKept(1, i, j - 1)].filter(Boolean).length;
  const urban = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]].filter(([a, b]) => isUrban(a, b)).length;
  return (JUNCS[key] = { i, j, x: i * B, z: j * B, arms, lit: arms >= 3 && urban >= 2, g: (i + 2 * j) % 3, holders: [] });
}
function lightState(J, ax) { const k = CTL[J.g]; return k.ax !== ax || k.st === 2 ? 0 : k.st === 1 ? 1 : 2; }   // 0 red, 1 yellow, 2 green

/* ---------- poles and lamps: one mesh for all poles, one per phase group, axis and colour ---------- */
function buildLights() {
  const poles = new Merger(), lamps = {}, grey = C('#3c424d'), black = C('#14161c'), white = C('#ffffff'), o = HR + 1.4;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const J = junc(i, j); if (!J.lit) continue;
    for (const ax of [0, 1]) for (const s of [1, -1]) {
      if (!segKept(ax, ax ? i : j, (ax ? j : i) - (s > 0 ? 1 : 0))) continue;   // no road to come from
      const at = (along, lat) => ax === 0 ? [J.x - s * along, J.z + s * lat] : [J.x - s * lat, J.z - s * along];
      const box = (M, along, lat, y, len, h, wid, col) => { const p = at(along, lat); M.box(p[0], y, p[1], ax ? wid : len, h, ax ? len : wid, col); };
      box(poles, o, o, 0, .24, 6.4, .24, grey); box(poles, o, (o + 5) / 2, 6.2, .16, .16, o - 5, grey);
      for (const [lat, y] of [[5.4, 5.2], [o, 3.4]]) {
        box(poles, o, lat, y, .34, 1.35, .46, black);
        for (let col = 0; col < 3; col++) {
          const key = J.g * 100 + ax * 10 + col, M = lamps[key] || (lamps[key] = new Merger());
          box(M, o + .2, lat, y + .93 - col * .41, .08, .3, .3, white);
        }
      }
    }
  }
  lampOn = LCOL.map(c => new THREE.MeshBasicMaterial({ color: c })); lampOff = LOFF.map(c => new THREE.MeshBasicMaterial({ color: c }));
  scene.add(new THREE.Mesh(poles.build(), MATS.Lp));
  for (const key in lamps) { const g = Math.floor(key / 100), ax = Math.floor(key / 10) % 10, col = key % 10, mesh = new THREE.Mesh(lamps[key].build(), lampOff[col]); scene.add(mesh); LAMPS.push({ g, ax, col, mesh }); }
}

/* green lasts while somebody uses it and nobody waits across: 7 s at least, 22 s at most */
function updateLights(dt) {
  for (const k of CTL) {
    k.t += dt;
    const own = k.cur[k.ax], cross = k.cur[k.ax ^ 1];
    if (k.st === 0 && (k.t > 22 || (k.t > 7 && cross && !own) || (k.t > 14 && cross > own))) { k.st = 1; k.t = 0; }
    else if (k.st === 1 && k.t > 2.8) { k.st = 2; k.t = 0; }
    else if (k.st === 2 && k.t > 1.4) { k.st = 0; k.t = 0; k.ax ^= 1; }
    k.cur = k.q; k.q = [0, 0];
  }
  for (const l of LAMPS) {
    const k = CTL[l.g], s = k.ax !== l.ax || k.st === 2 ? 0 : k.st === 1 ? 1 : 2;
    l.mesh.material = s === l.col ? lampOn[l.col] : lampOff[l.col];
  }
  jStamp++;
  for (const c of traffic) c.stamp = jStamp;
  for (const key in JUNCS) {
    const J = JUNCS[key];
    for (let n = J.holders.length - 1; n >= 0; n--) {
      const c = J.holders[n], r = c.rsv;
      let drop = !r || r.J !== J || c.stamp !== jStamp || c.dead || (c.turn && c.turn.end.ax !== r.endAx);
      if (!drop) {
        const d = Math.max(Math.abs(c.x - J.x), Math.abs(c.z - J.z));
        if (d < HR + c.hl + .8) r.in = true;
        else if ((r.in && !c.turn) || d > 90) drop = true;
      }
      if (drop) { J.holders.splice(n, 1); if (r && r.J === J) c.rsv = null; }
    }
  }
}
function release(c) { const h = c.rsv.J.holders, i = h.indexOf(c); if (i >= 0) h.splice(i, 1); c.rsv = null; }

/* ---------- paths ---------- */
function junctionPath(c, node) {
  const pts = [], stop = node * B - c.s * ENTRY, go = c.plan.go, off = c.lane;
  const line = (p0, p1) => { const n = Math.max(1, Math.ceil(Math.abs(p1 - p0) / 1.5)); for (let i = 0; i <= n; i++) { const t = tpos({ ax: c.ax, k: c.k, s: c.s, off, p: p0 + (p1 - p0) * i / n }); pts.push([t.x, t.z]); } };
  if (go === 'on') { line(c.p, node * B + c.s * (HR + c.hl + 3)); return { pts, endAx: c.ax, endS: c.s, endK: c.k, endOff: off }; }
  const end = go === 'side' ? { ax: c.ax ^ 1, k: node, s: c.plan.ns, p: c.k * B + c.plan.ns * ENTRY } : { ax: c.ax, k: c.k, s: -c.s, p: stop };
  const from = (stop - c.p) * c.s > 0 ? stop : c.p;
  line(c.p, from);
  const m = tpos({ ax: c.ax, k: c.k, s: c.s, off, p: from }), ghost = { ax: c.ax, k: c.k, s: c.s, home: c.home, x: m.x, z: m.z };
  startTurn(ghost, end);
  for (let i = 1; i <= 16; i++) pts.push(bez(ghost.turn.q, i / 16));
  const last = pts[pts.length - 1], h = tang(end);
  for (let d = 1.5; d <= c.hl + 2; d += 1.5) pts.push([last[0] + Math.cos(h) * d, last[1] + Math.sin(h) * d]);
  return { pts, endAx: end.ax, endS: end.s, endK: end.k, endOff: end.off };
}
function rest(c) {   // what a grant holder still has to drive, tail included
  const p = c.rsv.pts; let best = 0, bd = 1e9;
  for (let i = 0; i < p.length; i++) { const d = (p[i][0] - c.x) ** 2 + (p[i][1] - c.z) ** 2; if (d < bd) { bd = d; best = i; } }
  return p.slice(Math.max(0, best - Math.ceil(c.hl / 1.5)));
}
function ptBoxDist(px, pz, o) {
  const cs = Math.cos(o.a), sn = Math.sin(o.a), dx = px - o.x, dz = pz - o.z, lx = dx * cs + dz * sn, lz = -dx * sn + dz * cs;
  return Math.hypot(Math.max(0, Math.abs(lx) - o.hl), Math.max(0, Math.abs(lz) - o.hw));
}
/* drivers who do not care about the rules */
function reckless() { const r = [P]; for (const o of cops) r.push(o); for (const o of GANG.cars) r.push(o); if (RACE.on) for (const o of RACE.rivals) r.push(o); return r; }

const meet = (p, q, gap) => p.some(a => q.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < gap));
/* ---------- may this car go? ---------- */
function canEnter(c, J, node) {
  const path = junctionPath(c, node), pts = path.pts;
  /* room on the far side, counting cars already on their way there */
  const h = tang({ ax: path.endAx, s: path.endS }), ex = Math.cos(h), ez = Math.sin(h), l = tpos({ ax: path.endAx, k: path.endK, s: path.endS, off: path.endOff, p: node * B });
  const lx = path.endAx === c.ax && path.endK === c.k ? J.x : l.x, lz = path.endAx === c.ax && path.endK === c.k ? l.z : path.endAx === 0 ? l.z : J.z;
  const ox = path.endAx === 0 ? J.x : lx, oz = path.endAx === 0 ? lz : J.z;
  let need = HR + 2 * c.hl + 3.5;
  for (const q of J.holders) if (q !== c && q.rsv.endAx === path.endAx && q.rsv.endS === path.endS && Math.abs(q.rsv.endOff - path.endOff) < 2) need += 2 * q.hl + 2.6;
  for (const o of SEEN) {
    if (o === c || (o.rsv && o.rsv.J === J) || Math.abs(o.v || 0) > 3) continue;
    const dx = o.x - ox, dz = o.z - oz, f = dx * ex + dz * ez;
    if (f > 0 && f < 70 && Math.abs(-dx * ez + dz * ex) < c.hw + o.hw + .3 && f - o.hl < need) return o === P || o.byP ? 'player' : 'exit';
  }
  /* whoever has waited too long comes first: newcomers across its path hold back */
  const w = J.claim;
  if (w && w.c !== c && jStamp - w.stamp < 3 && meet(pts, w.pts, c.hw + w.c.hw + .8)) return 'claim';
  /* nobody with a grant may cross my path */
  for (const q of J.holders) {
    if (q === c || (q.rsv.ax === c.ax && q.rsv.s === c.s && Math.abs(q.lane - c.lane) < 1)) continue;
    if (meet(pts, rest(q), c.hw + q.hw + .8)) {
      if ((c.jwait || 0) > 6 && (!J.claim || J.claim.c === c || jStamp - J.claim.stamp >= 3 || c.jwait > J.claim.c.jwait)) J.claim = { c, pts, stamp: jStamp };
      return 'cross';
    }
  }
  const inBox = (x, z, m) => Math.abs(x - J.x) < HR + m && Math.abs(z - J.z) < HR + m;
  /* anything standing in the way inside the junction */
  for (const o of SEEN) {
    if (o === c || (o.rsv && o.rsv.J === J) || Math.abs(o.v || 0) > 3 || !inBox(o.x, o.z, 3)) continue;
    for (const a of pts) if (inBox(a[0], a[1], 4) && ptBoxDist(a[0], a[1], o) < c.hw + .5) return 'blocked';
  }
  /* someone fast about to shoot through */
  for (const o of reckless()) {
    if (Math.abs(o.v || 0) < 4 || Math.abs(o.x - J.x) > 200 || Math.abs(o.z - J.z) > 200) continue;
    let s = 0;
    for (let i = 1; i < pts.length; i++) {
      s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (!inBox(pts[i][0], pts[i][1], 4)) continue;
      const mine = s / Math.max(c.v, 6);
      for (let t = Math.max(0, mine - 1.3); t < mine + 1.3; t += .15) if (Math.hypot(o.x + Math.cos(o.a) * o.v * t - pts[i][0], o.z + Math.sin(o.a) * o.v * t - pts[i][1]) < c.hw + o.hw + 1.2) return 'fast';
    }
  }
  /* give way: left turns to oncoming traffic; without lights the side road to the main one */
  if ((c.jwait || 0) < 9) {
    const left = c.plan.go === 'side' && angDiff(tang(c), h) < 0;
    const rank = ax => (ax === 0 ? HWY_H.includes(J.j) : HWY_V.includes(J.i)) ? 2 : ax === 0 ? 1 : 0;
    if (left || (!J.lit && rank(c.ax) < rank(c.ax ^ 1))) for (const q of traffic) {
      if (q === c || q.rsv || q.v < 4 || !q.plan || q.plan.node !== (q.ax === 0 ? J.i : J.j) || q.k !== (q.ax === 0 ? J.j : J.i)) continue;
      if (J.lit ? q.ax !== c.ax || q.s === c.s || q.plan.go !== 'on' : q.ax === c.ax) continue;
      const d = ((q.ax === 0 ? J.x - q.x : J.z - q.z)) * q.s;
      if (d > 0 && d / q.v < 3) return 'yield';
    }
  }
  c.rsv = Object.assign(path, { J, ax: c.ax, s: c.s, in: false }); J.holders.push(c); return '';
}

/* speed allowed to a car that is driving straight towards its next junction */
function junctionLimit(c, dt, hit) {
  const node = c.s > 0 ? Math.floor(c.p / B) + 1 : Math.ceil(c.p / B) - 1, dist = (node * B - c.p) * c.s;
  if (node < 0 || node > N || dist > 75) return 1e9;
  const J = junc(c.ax ? c.k : node, c.ax ? node : c.k);
  if (!c.plan || c.plan.node !== node) c.plan = planJunction(c, node);
  if (J.arms === 2 && c.plan.go === 'on') return 1e9;
  const d = dist - (HR + 5.5 + c.hl);   // front bumper to the stop line
  const light = J.lit ? lightState(J, c.ax) : 2;
  if (c.rsv && c.rsv.J === J) {
    if (light < 2 && d > .3 && d > c.v * c.v / 16) release(c); else return 1e9;
  }
  if (c.rsv) release(c);
  if (J.lit) CTL[J.g].q[c.ax]++;
  const inside = dist < ENTRY, may = inside || light === 2 || (light === 1 && d < c.v * c.v / 16);
  if (may && d < c.v * c.v / 12 + 7 && !(hit && hit.o !== P && !hit.o.rsv && hit.gap < d - 1)) {
    const why = canEnter(c, J, node);
    if (!why) { c.jwait = 0; return 1e9; }
    if (why === 'player') c.byP = true;
    if (c.v < 1) c.jwait = (c.jwait || 0) + dt;
    if (c.jwait > 14 && (why === 'exit' || why === 'player')) {   // the way ahead stays shut: pick another one
      c.jwait = 0; c.plan = planJunction(c, node);
    }
  }
  if (!J.lit && d > 0) return Math.max(Math.sqrt(12 * Math.max(0, d - .3)), 0);
  return d < .3 ? 0 : Math.sqrt(12 * (d - .3));
}

/* brake smoothly for a fast car that is going to cross our way (time to collision) */
function threatLimit(c) {
  let lim = 1e9;
  if (c.v < 1) return lim;
  for (const o of reckless()) {
    const v = o.v || 0;
    if (Math.abs(v) < 7 || Math.abs(o.x - c.x) > 90 || Math.abs(o.z - c.z) > 90 || Math.abs(angDiff(c.a, o.a)) < .5) continue;
    const fx = Math.cos(c.a), fz = Math.sin(c.a), ux = Math.cos(o.a) * v, uz = Math.sin(o.a) * v, gap = c.hw + o.hw + 1;
    for (let t = .2; t < 2.6; t += .1) {
      const s = c.v * t;
      if (Math.hypot(o.x + ux * t - c.x - fx * s, o.z + uz * t - c.z - fz * s) > gap + 1) continue;
      const room = s - c.hl - o.hw - 1.5;
      if (room > 0) lim = Math.min(lim, Math.sqrt(16 * room));   // too late to stop short: better to clear out
      break;
    }
  }
  return lim;
}
/* a turning car with a grant looks along its own curve, not along its nose */
function pathScan(c) {
  const p = rest(c); let s = 0;
  for (let i = Math.min(p.length - 1, Math.ceil(c.hl / 1.5) + 1); i < p.length && s < 4; i++) {
    for (const o of SEEN) if (o !== c && !(c.ghost > 0 && o !== P) && Math.abs(o.x - p[i][0]) < 9 && Math.abs(o.z - p[i][1]) < 9 && ptBoxDist(p[i][0], p[i][1], o) < c.hw + .15 && (o.x - c.x) * Math.cos(c.a) + (o.z - c.z) * Math.sin(c.a) > 0) return o;
    if (i) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  }
  return null;
}
/* no lane jumping right before a junction or in front of the player */
function mayShift(c, lat, around) {   // around: going past something that stands, allowed closer to a junction
  if (Math.abs(c.p - Math.round(c.p / B) * B) < (around ? 26 : 55)) return false;
  const h = tang(c), fx = Math.cos(h), fz = Math.sin(h), dx = P.x - c.x, dz = P.z - c.z, f = dx * fx + dz * fz;
  if (Math.abs(-dx * fz + dz * fx - (lat - c.off)) > 3) return true;
  const closing = P.v * Math.cos(P.a - h) - c.v;
  return f > 8 || f < -(10 + Math.max(0, closing) * 2.5);
}
