
/* ================= city: zones, colliders, chunks, helpers ================= */
// K freerun park, S suburb, P park, L lake park, O old town, D downtown, C core, Z plaza, M mid-rise, I industry, H stadium, T port, B beach resort
const ZMAP = ['RRRFFSSPKMII', 'RRFFFGSPPMGI', 'RRFFSOODDDQI', 'RFFFOODCCDDH', 'FFFFODCCZCGM', 'FFFFKGDCCDMM', 'RFFFMKDDDMMT', 'RRFFSMWWWWTT', 'RRRFSGWWWWTT', 'RRFFMMWWWWTT', 'FFFFBBBBBBBB', 'FFFFBBBBBBBB'];
// W bay water, F fields, R hills (off-road terrain); roads are removed between two covered blocks except highways and the causeway
const zoneOf = (i, j) => ZMAP[clamp(j, 0, N - 1)][clamp(i, 0, N - 1)];
const HWY_H = [5], HWY_V = [2, 7];   // kept road lines: z = 5B, x = 2B (highways), x = 7B (causeway over the bay)
const kindOf = (i, j) => (i < 0 || j < 0 || i >= N || j >= N) ? 'X' : zoneOf(i, j);
const covered = k => k === 'F' || k === 'R' || k === 'W' || k === 'X';
const isWild = (i, j) => { const k = kindOf(i, j); return k === 'F' || k === 'R'; };
const isUrban = (i, j) => !covered(kindOf(i, j));
/* road segment: ax 0 = along x at z = k*B (m = block column), ax 1 = along z at x = k*B (m = block row) */
function segBlocks(ax, k, m) { return ax === 0 ? [kindOf(m, k - 1), kindOf(m, k)] : [kindOf(k - 1, m), kindOf(k, m)]; }
const portPaved = b => b[0] === 'T' && (b[1] === 'T' || b[1] === 'B');   // the port's own roads are one concrete yard
function segKept(ax, k, m) {
  if (k < 0 || k > N || m < 0 || m >= N) return false;
  const b = segBlocks(ax, k, m); if (portPaved(b)) return false; if (!(covered(b[0]) && covered(b[1]))) return true;
  return ax === 0 ? HWY_H.includes(k) : HWY_V.includes(k);
}
function segWater(ax, k, m) { const b = segBlocks(ax, k, m); return b[0] === 'W' || b[1] === 'W'; }
const nodeOK = (i, j) => i >= 0 && j >= 0 && i <= N && j <= N && (segKept(0, j, i) || segKept(0, j, i - 1) || segKept(1, i, j) || segKept(1, i, j - 1));
const isPark = (i, j) => 'PLZ'.includes(zoneOf(i, j));
const ZCOL = { S: '#3f6b47', P: '#2f7a3f', L: '#2f7a3f', O: '#8a5b45', D: '#4a5f8a', C: '#6a78a8', Z: '#a79f90', M: '#5b6579', I: '#6a5d4a', H: '#2f7a3f', T: '#7a7f8a', B: '#d9bf93', K: '#6d707a', W: '#1a5b86', G: '#4a4f5c', Q: '#8a7f6e', F: '#5b7a3c', R: '#6b6a45' };
let _s = 1; const rnd = () => { _s = (_s * 1664525 + 1013904223) >>> 0; return _s / 4294967296; };
const seed = (a, b) => { _s = ((a * 73856093) ^ (b * 19349663) ^ 0x9e3779b9) >>> 0; rnd(); rnd(); };
const pickR = arr => arr[Math.floor(rnd() * arr.length)];

/* static colliders: t0 = box, t1 = circle, t2 = oriented box */
const sgrid = {}, SG = 60, NOSTAT = [];
function addStatic(o) {
  let x0, x1, z0, z1;
  if (o.t === 0) { x0 = o.x0; x1 = o.x1; z0 = o.z0; z1 = o.z1; }
  else if (o.t === 1) { x0 = o.x - o.r; x1 = o.x + o.r; z0 = o.z - o.r; z1 = o.z + o.r; }
  else { const e = o.hl + o.hw; x0 = o.x - e; x1 = o.x + e; z0 = o.z - e; z1 = o.z + e; }
  const a = Math.floor((x0 - 3 + 200) / SG), b = Math.floor((x1 + 3 + 200) / SG), c = Math.floor((z0 - 3 + 200) / SG), d = Math.floor((z1 + 3 + 200) / SG);
  for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const k = i * 1000 + j; (sgrid[k] || (sgrid[k] = [])).push(o); }
}
const staticsAt = (x, z) => sgrid[Math.floor((x + 200) / SG) * 1000 + Math.floor((z + 200) / SG)] || NOSTAT;
const boxStatic = (x, z, w, d) => addStatic({ t: 0, x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });

/* chunked meshes so the camera can skip far parts of the city */
const CHUNKS = {}, MKEYS = ['Tr', 'W', 'Rf', 'Rf2', 'Ng', 'Sd', 'Mk', 'Lp', 'Bl', 'Vg', 'Sg', 'Wt', 'PkP', 'PkG', 'PkL'];
function chunkAt(x, z) {
  const a = clamp(Math.floor(x / (3 * B)), -1, 3), b = clamp(Math.floor(z / (3 * B)), 0, 3), k = a * 4 + b;
  if (!CHUNKS[k]) { const o = {}; for (const m of MKEYS) o[m] = new Merger(); CHUNKS[k] = o; }
  return CHUNKS[k];
}
const chunkB = (i, j) => chunkAt((i + .5) * B, (j + .5) * B);

/* sign atlas: 4 x 4 neon signs */
const SIGNS = ['ОТЕЛЬ', 'БАР', 'ПИЦЦА', 'КАФЕ', '24 ЧАСА', 'КАРАОКЕ', 'МОТЕЛЬ', 'РАМЕН', 'АПТЕКА', 'ТАКСИ', 'КИНО', 'СУШИ', 'ДАЙНЕР', 'ДИСКО', 'БАНК', 'ГАРАЖ'];
function signAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach((t, k) => {
    const x = (k % 4) * 256, y = Math.floor(k / 4) * 128, col = NEON[k % NEON.length];
    g.fillStyle = '#0b0d18'; g.fillRect(x, y, 256, 128);
    g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(x + 8, y + 8, 240, 112);
    g.shadowColor = col; g.shadowBlur = 14; g.fillStyle = '#fff'; g.font = '700 ' + (t.length > 6 ? 40 : 54) + 'px "Exo 2",Arial,sans-serif'; g.fillText(t, x + 128, y + 66);
    g.shadowBlur = 0;
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function signQ(Z, x, y, z, w, hh, side, cell) {
  const u0 = (cell % 4) / 4, u1 = u0 + .25, v1 = 1 - Math.floor(cell / 4) / 4, v0 = v1 - .25, c = C('#ffffff'), o = .07;
  let a, b, cc, d;
  if (side === 0) { z += o; a = [x - w / 2, y, z]; b = [x + w / 2, y, z]; cc = [x + w / 2, y + hh, z]; d = [x - w / 2, y + hh, z]; }
  else if (side === 1) { z -= o; a = [x + w / 2, y, z]; b = [x - w / 2, y, z]; cc = [x - w / 2, y + hh, z]; d = [x + w / 2, y + hh, z]; }
  else if (side === 2) { x += o; a = [x, y, z + w / 2]; b = [x, y, z - w / 2]; cc = [x, y + hh, z - w / 2]; d = [x, y + hh, z + w / 2]; }
  else { x -= o; a = [x, y, z - w / 2]; b = [x, y, z + w / 2]; cc = [x, y + hh, z + w / 2]; d = [x, y + hh, z - w / 2]; }
  Z.Sg.quad(a, b, cc, d, c, [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
}
const SHOPC = ['#ffe2a8', '#ffd0a0', '#bfe3ff', '#ffc2d6', '#d4ffd0'], AWN = ['#c8453b', '#2f6db3', '#e0a21d', '#2e8b57', '#7a3fb0', '#d9d9d9'];
function shop(Z, lx, lz, w, d, side, withSign) {
  const sg = side === 0 || side === 2 ? 1 : -1, horiz = side < 2, len = (horiz ? w : d) - 5, sc = C(pickR(SHOPC)), ac = C(pickR(AWN));
  const cx = horiz ? lx : lx + sg * w / 2, cz = horiz ? lz + sg * d / 2 : lz;
  if (horiz) { Z.Ng.box(cx, .5, cz + sg * .08, len, 2.6, .16, sc); Z.Rf.box(cx, 3.0, cz + sg * .9, len + .4, .16, 1.8, ac); }
  else { Z.Ng.box(cx + sg * .08, .5, cz, .16, 2.6, len, sc); Z.Rf.box(cx + sg * .9, 3.0, cz, 1.8, .16, len + .4, ac); }
  if (withSign) signQ(Z, cx + (horiz ? 0 : sg * .1), 3.6, cz + (horiz ? sg * .1 : 0), Math.min(len * .6, 9), 2.2, side, Math.floor(rnd() * 16));
}
function roofKit(Z, lx, lz, w, d, top, hgt) {
  const g1 = C('#6a6e79'), g2 = C('#8b8f9a');
  Z.Rf.box(lx, top, lz - d / 2 + .2, w, .5, .4, g2); Z.Rf.box(lx, top, lz + d / 2 - .2, w, .5, .4, g2);
  Z.Rf.box(lx - w / 2 + .2, top, lz, .4, .5, d, g2); Z.Rf.box(lx + w / 2 - .2, top, lz, .4, .5, d, g2);
  for (let q = 0; q < 2; q++) Z.Rf.box(lx + (rnd() - .5) * (w - 8), top, lz + (rnd() - .5) * (d - 8), 2.5 + rnd() * 3, 1.4 + rnd(), 2 + rnd() * 2, g1);
  if (hgt > 55) { Z.Rf.box(lx, top, lz, .3, 14, .3, C('#9aa0ac')); Z.Ng.box(lx, top + 14, lz, .7, .7, .7, C('#ff3030')); }
}
function bldg(Z, i, j, lx, lz, w, d, hgt, wc, o) {
  o = o || {};
  addBuilding(Z.W, Z.Rf, lx, lz, w, d, 0, hgt, wc, Math.floor(rnd() * 8), Math.floor(rnd() * 8));
  lots[i * N + j].push({ x0: lx - w / 2, x1: lx + w / 2, z0: lz - d / 2, z1: lz + d / 2, h: hgt });
  boxStatic(lx, lz, w, d);
  if (!o.noRoof) roofKit(Z, lx, lz, w, d, hgt, hgt);
}
function neonTrim(Z, lx, lz, w, d, hgt, nc) {
  Z.Ng.box(lx, hgt, lz - d / 2 - .1, w + .6, .5, .5, nc); Z.Ng.box(lx, hgt, lz + d / 2 + .1, w + .6, .5, .5, nc);
  Z.Ng.box(lx - w / 2 - .1, hgt, lz, .5, .5, d + .6, nc); Z.Ng.box(lx + w / 2 + .1, hgt, lz, .5, .5, d + .6, nc);
}
function gable(M, x0, x1, z0, z1, y, rh, alongX, rc, wc) {
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, o = .5;
  if (alongX) {
    M.quad([x0 - o, y, z1 + o], [x1 + o, y, z1 + o], [x1 + o, y + rh, mz], [x0 - o, y + rh, mz], rc);
    M.quad([x1 + o, y, z0 - o], [x0 - o, y, z0 - o], [x0 - o, y + rh, mz], [x1 + o, y + rh, mz], rc);
    M.tri([x0, y, z0], [x0, y, z1], [x0, y + rh * .98, mz], wc); M.tri([x1, y, z1], [x1, y, z0], [x1, y + rh * .98, mz], wc);
  } else {
    M.quad([x1 + o, y, z0 - o], [x1 + o, y, z1 + o], [mx, y + rh, z1 + o], [mx, y + rh, z0 - o], rc);
    M.quad([x0 - o, y, z1 + o], [x0 - o, y, z0 - o], [mx, y + rh, z0 - o], [mx, y + rh, z1 + o], rc);
    M.tri([x0, y, z0], [x1, y, z0], [mx, y + rh * .98, z0], wc); M.tri([x1, y, z1], [x0, y, z1], [mx, y + rh * .98, z1], wc);
  }
}
const HROOF = ['#a8553b', '#4a5262', '#5c4033', '#4b6b4f', '#8c3f3a'], HWALL = ['#f0e6d6', '#e8d3b8', '#d9e2ea', '#e9cfcf', '#dfe8d2', '#f4f1e8'];
function house(Z, i, j, cx, cz, w, d, two) {
  const hgt = two ? 7.2 : 3.6, wc = C(pickR(HWALL)), rc = C(pickR(HROOF)), ax = w > d;
  addBuilding(Z.W, Z.Rf, cx, cz, w, d, 0, hgt, wc, Math.floor(rnd() * 8), Math.floor(rnd() * 8));
  gable(Z.Rf2, cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, hgt, 2.6, ax, rc, wc);
  boxStatic(cx, cz, w, d); lots[i * N + j].push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, h: hgt });
  Z.Rf.box(cx + w * .22, 0, cz + d / 2 + .05, 1.4, 2.3, .12, C('#4a3426'));
  if (rnd() < .5) Z.Rf.box(cx + w / 2 - 1.6, hgt + 1.2, cz - d * .2, .9, 2.4, .9, C('#8a5a48'));
}

/* vegetation */
const ICO = new THREE.IcosahedronGeometry(1, 0), PTRUNK = new THREE.CylinderGeometry(.2, .36, 1, 5), CONE = new THREE.ConeGeometry(1, 1, 5, 1, true);
CONE.translate(0, .5, 0);
function tree(V, x, z, s) {
  V.box(x, 0, z, .5 * s, 3 * s, .5 * s, C('#5b4030'));
  for (let k = 0; k < 2; k++) {
    mat4.makeScale(2.5 * s - k * .7, 2.1 * s - k * .4, 2.5 * s - k * .7); mat4.setPosition(x + (rnd() - .5) * .4, 4 * s + k * 1.8 * s, z + (rnd() - .5) * .4);
    V.geo(ICO, mat4, new THREE.Color(.13 + k * .05 + rnd() * .04, .34 + k * .06 + rnd() * .05, .19));
  }
}
function pine(V, x, z, s) {
  V.box(x, 0, z, .45 * s, 2 * s, .45 * s, C('#4a3526'));
  for (let k = 0; k < 2; k++) { mat4.makeScale(2.4 * s - k * .8 * s, 3.4 * s, 2.4 * s - k * .8 * s); mat4.setPosition(x, 1.6 * s + k * 2.2 * s, z); V.geo(CONE, mat4, new THREE.Color(.08, .27 + k * .05, .17)); }
}
function palm(V, x, z, hgt, sd) {
  mat4.makeScale(1, hgt, 1); mat4.setPosition(x, hgt / 2, z); V.geo(PTRUNK, mat4, C('#6d4c33'));
  for (let k = 0; k < 6; k++) {
    const ang = k * 6.2832 / 6 + sd, dx = Math.cos(ang), dz = Math.sin(ang), px = -dz, pz = dx, sh = .8 + h(sd, k) * .4, gc = new THREE.Color(.17 * sh, .42 * sh, .22 * sh), pts = [];
    for (const t of [0, .5, 1]) pts.push({ x: x + dx * 3.6 * t, y: hgt + .9 * t - 1.7 * t * t, z: z + dz * 3.6 * t, w: .55 * (1 - t * .65) });
    for (let s = 0; s < 2; s++) {
      const a = pts[s], b = pts[s + 1];
      V.quad([a.x - px * a.w, a.y, a.z - pz * a.w], [a.x + px * a.w, a.y, a.z + pz * a.w], [b.x + px * b.w, b.y, b.z + pz * b.w], [b.x - px * b.w, b.y, b.z - pz * b.w], gc);
    }
  }
}
function lamp(P, Bl, x, z, dx, dz) {
  const gray = C('#4b515c');
  P.box(x, 0, z, .22, 7.4, .22, gray); P.box(x + dx * .9, 7.2, z + dz * .9, dx ? 1.9 : .16, .16, dz ? 1.9 : .16, gray);
  Bl.box(x + dx * 1.7, 7.0, z + dz * 1.7, .55, .22, .55, C('#ffd9a0'));
}
function bench(P, x, z, ry) { P.box(x, .45, z, 1.6, .12, .5, C('#7a5a3a'), ry); P.box(x, .1, z, 1.4, .35, .4, C('#3a3d46'), ry); }
function umbrella(P, x, z, col) {
  P.box(x, 0, z, .08, 2.4, .08, C('#e9e9e9'));
  mat4.makeScale(1.7, .7, 1.7); mat4.setPosition(x, 2.3, z); P.geo(CONE, mat4, C(col));
}
function lounger(P, x, z, ry) { P.box(x, .25, z, 1.8, .15, .7, C('#f2f2f2'), ry); P.box(x, .1, z, 1.6, .2, .5, C('#7a7f8a'), ry); }
function parkCar(Z, x, z, ang, type) {   // the real car is created by initFleet, so that it can be taken
  const t = type || pickR(['sedan', 'hatch', 'suv', 'coupe', 'van', 'pickup', 'muscle', 'sedan', 'hatch']);
  PARK_SPOTS.push({ type: t, col: pickR(CARCOL), x, z, a: ang });
}
function roundBldg(Z, x, z, r, hgt, col, seg) {
  const cu = 4, dth = 6.2831853 / seg, arc = r * dth, uo = Math.floor(rnd() * 8);
  for (let k = 0; k < seg; k++) {
    const a0 = k * dth, a1 = a0 + dth, p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r], u0 = (uo + k * arc / cu) / 8, u1 = (uo + (k + 1) * arc / cu) / 8, v1 = hgt / 3.6 / 8;
    Z.W.quad([p1[0], 0, p1[1]], [p0[0], 0, p0[1]], [p0[0], hgt, p0[1]], [p1[0], hgt, p1[1]], col, [u1, 0], [u0, 0], [u0, v1], [u1, v1]);
    Z.Rf.tri([x, hgt, z], [p1[0], hgt, p1[1]], [p0[0], hgt, p0[1]], C('#4b4e59'));
  }
}
