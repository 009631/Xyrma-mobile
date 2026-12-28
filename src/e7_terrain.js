/* ================= off-road terrain (hills and fields), bay water, causeway ================= */
const TS = 10, TG = Math.round((WS + R) / TS) + 1, TGX = Math.round((WS + HR - XW) / TS) + 1, TC = new Set(), LOOPS = [], JUMPS = [], HF = new Float32Array(TGX * TG);
const ampOf = k => k === 'R' ? 26 : k === 'F' ? 3.4 : 0;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const tHash = (a, b) => { let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function tNoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz), a = tHash(xi, zi), b = tHash(xi + 1, zi), c = tHash(xi, zi + 1), d = tHash(xi + 1, zi + 1); return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz; }
const tFbm = (x, z) => tNoise(x * .006, z * .006) * .55 + tNoise(x * .014 + 9, z * .014) * .3 + tNoise(x * .035 + 3, z * .035 + 5) * .15;
/* amplitude of terrain at a point; 0 where the ground is city / road / water */
function hardAt(x, z) {
  if (x < XW || z < -HR || x > WS + HR || z > WS + HR) return 0;
  if (x < -HR) return z < 1440 ? 26 : 3.4;
  const fx = x / B, fz = z / B, kx = Math.round(fx), kz = Math.round(fz), rx = Math.abs(x - kx * B) < HR, rz = Math.abs(z - kz * B) < HR, bi = Math.floor(fx), bj = Math.floor(fz);
  if (!rx && !rz) return ampOf(kindOf(bi, bj));
  if (rx && !rz) { if (segKept(1, kx, bj)) return 0; return Math.max(ampOf(kindOf(kx - 1, bj)), ampOf(kindOf(kx, bj))); }
  if (!rx && rz) { if (segKept(0, kz, bi)) return 0; return Math.max(ampOf(kindOf(bi, kz - 1)), ampOf(kindOf(bi, kz))); }
  if (nodeOK(kx, kz)) return 0;
  return Math.max(ampOf(kindOf(kx - 1, kz - 1)), ampOf(kindOf(kx, kz - 1)), ampOf(kindOf(kx - 1, kz)), ampOf(kindOf(kx, kz)));
}
/* height of the drawn terrain: the same two triangles per cell as in buildTerrain */
function meshY(x, z) {
  const gx = clamp((x - XW) / TS, 0, TGX - 1.001), gz = clamp((z + HR) / TS, 0, TG - 1.001), a = Math.floor(gx), b = Math.floor(gz), fx = gx - a, fz = gz - b;
  const i0 = a * TG + b, h00 = HF[i0], h10 = HF[i0 + TG], h01 = HF[i0 + 1], h11 = HF[i0 + TG + 1];
  if ((a + b) & 1) return fx + fz <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fz : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  return fz >= fx ? h00 + (h11 - h01) * fx + (h01 - h00) * fz : h00 + (h10 - h00) * fx + (h11 - h10) * fz;
}
function groundY(x, z) {
  const r = x < 282 ? mtNear(x, z) : null;
  if (r && r.d < MT_HW + .8) return r.h + .09 * sstep(0, .5, r.h);
  const y = meshY(x, z);
  if (r && r.d < MT_HW + 4) { const rh = r.h + .09 * sstep(0, .5, r.h); return Math.max(y, rh + (y - rh) * sstep(MT_HW + .8, MT_HW + 4, r.d)); }   // shoulders: no step off the asphalt
  return y;
}
const onTrail = (x, z) => TC.has(Math.floor(x / 2) * 4000 + Math.floor(z / 2));
function jumpH(x, z) {
  let s = 0;
  for (const J of JUMPS) {
    const dx = x - J.x, dz = z - J.z; if (dx * dx + dz * dz > 900) continue;
    const u = dx * J.dx + dz * J.dz, v = -dx * J.dz + dz * J.dx, lw = 1 - sstep(3, 8, Math.abs(v));
    if (lw <= 0) continue; const pr = u < -18 ? 0 : u < 0 ? sstep(-18, 0, u) : u < 10 ? 1 - sstep(0, 10, u) : 0; s += J.h * pr * lw;
  }
  return s;
}
function makeLoops() {
  const REG = [[40, 45, 250, 665], [305, 45, 540, 665], [40, 735, 250, 1385], [305, 735, 540, 1385], [40, 1425, 250, 1635], [305, 1425, 540, 1635]];
  seed(900, 7);
  REG.forEach((r, ri) => {
    const cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2, rx = (r[2] - r[0]) / 2 * .8, rz = (r[3] - r[1]) / 2 * .8, K = 11, ctl = [];
    for (let k = 0; k < K; k++) { const a = k / K * 6.2832, e = 1 + (rnd() - .5) * .4; ctl.push([cx + Math.cos(a) * rx * e, cz + Math.sin(a) * rz * e]); }
    let pts = ctl;
    for (let it = 0; it < 3; it++) { const o = []; for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } pts = o; }
    const out = [], cum = [0]; let len = 0; pts.push(pts[0]);
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / 3));
      for (let q = 0; q < n; q++) { const t = q / n; out.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t }); }
    }
    for (let k = 1; k < out.length; k++) { len += Math.hypot(out[k].x - out[k - 1].x, out[k].z - out[k - 1].z); cum.push(len); }
    len += Math.hypot(out[0].x - out[out.length - 1].x, out[0].z - out[out.length - 1].z);
    const L = { pts: out, cum, len, cx, cz, id: ri }; LOOPS.push(L);
    for (const p of out) for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) TC.add(Math.floor((p.x + ox * 1.6) / 2) * 4000 + Math.floor((p.z + oz * 1.6) / 2));
    for (const f of [.12, .36, .58, .8]) { const idx = Math.floor(f * out.length), a = out[idx], b = out[(idx + 2) % out.length], d = Math.hypot(b.x - a.x, b.z - a.z) || 1; JUMPS.push({ x: a.x, z: a.z, dx: (b.x - a.x) / d, dz: (b.z - a.z) / d, h: 3.2 + rnd() * .9, loop: ri, idx }); }
  });
}
function loopAt(L, s) {
  s = ((s % L.len) + L.len) % L.len; let lo = 0, hi = L.cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L.cum[m] <= s) lo = m; else hi = m; }
  const a = L.pts[lo], b = L.pts[(lo + 1) % L.pts.length], seg = (lo + 1 < L.cum.length ? L.cum[lo + 1] : L.len) - L.cum[lo], t = seg > 0 ? (s - L.cum[lo]) / seg : 0;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, hd: Math.atan2(b.z - a.z, b.x - a.x) };
}
const OFF8 = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [Math.cos(k * .7854), Math.sin(k * .7854)]);
function vertexH(x, z) {
  if (mtArea(x, z)) return mtHeight(x, z);
  let amp = hardAt(x, z); for (const o of OFF8.filter((_, k) => k % 2 === 0)) amp += hardAt(x + o[0] * 18, z + o[1] * 18); amp /= 5;
  let dmin = 40;
  for (const o of OFF8) for (const r of [6, 14, 24, 40]) { if (r >= dmin) break; if (hardAt(x + o[0] * r, z + o[1] * r) === 0) { dmin = r; break; } }
  const fall = sstep(0, 40, dmin), n = tFbm(x, z), shape = Math.pow(clamp(n * 1.5 - .12, 0, 1.2), 1.4);
  return amp * fall * shape + jumpH(x, z) * (dmin > 6 ? 1 : 0) + .04;
}
function terrainColor(x, z, h, ny, amp) {
  const v = tNoise(x * .08, z * .08), t = tNoise(x * .02 + 4, z * .02);
  if (ny < .8) return new THREE.Color(.5 + v * .08, .47 + v * .06, .42 + v * .05);
  if (amp < 8) { const b = (Math.floor(x / 18) + Math.floor(z / 46)) & 1; return new THREE.Color((b ? .5 : .62) + v * .05, (b ? .62 : .62) + v * .05, (b ? .28 : .34) + v * .04); }
  const hh = clamp(h / 24, 0, 1); return new THREE.Color(.26 + hh * .28 + v * .05, .43 + hh * .1 + t * .08, .21 + hh * .05 + v * .03);
}
function buildTerrain() {
  mtInit(); makeLoops();
  const cells = [], need = new Uint8Array(TGX * TG);
  for (let a = 0; a < TGX - 1; a++) for (let b = 0; b < TG - 1; b++) { const cx = XW + (a + .5) * TS, cz = -HR + (b + .5) * TS; if (hardAt(cx, cz) > 0) { cells.push(a, b); need[a * TG + b] = need[(a + 1) * TG + b] = need[a * TG + b + 1] = need[(a + 1) * TG + b + 1] = 1; } }
  for (let a = 0; a < TGX; a++) for (let b = 0; b < TG; b++) if (need[a * TG + b]) HF[a * TG + b] = vertexH(XW + a * TS, -HR + b * TS);
  for (let q = 0; q < cells.length; q += 2) {
    const a = cells[q], b = cells[q + 1], x0 = XW + a * TS, z0 = -HR + b * TS, x1 = x0 + TS, z1 = z0 + TS, h00 = HF[a * TG + b], h10 = HF[(a + 1) * TG + b], h01 = HF[a * TG + b + 1], h11 = HF[(a + 1) * TG + b + 1], M = chunkAt(x0 + TS / 2, z0 + TS / 2).Tr;
    const P00 = [x0, h00, z0], P10 = [x1, h10, z0], P01 = [x0, h01, z1], P11 = [x1, h11, z1], flip = (a + b) & 1;
    const tris = flip ? [[P00, P01, P10], [P10, P01, P11]] : [[P00, P01, P11], [P00, P11, P10]];
    for (const t of tris) {
      const ux = t[1][0] - t[0][0], uy = t[1][1] - t[0][1], uz = t[1][2] - t[0][2], vx = t[2][0] - t[0][0], vy = t[2][1] - t[0][1], vz = t[2][2] - t[0][2];
      let ny = uz * vx - ux * vz; const nl = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx) || 1; ny = Math.abs(ny) / nl;
      const mx = (t[0][0] + t[1][0] + t[2][0]) / 3, mz = (t[0][2] + t[1][2] + t[2][2]) / 3, my = (t[0][1] + t[1][1] + t[2][1]) / 3;
      M.tri(t[0], t[1], t[2], mtArea(mx, mz) ? mtColor(mx, mz, my, ny) : terrainColor(mx, mz, my, ny, hardAt(mx, mz)));
    }
  }
  buildTrails(); mtBuildRoads(); westDecor();
}
function westDecor() {
  seed(911, 17);
  for (let k = 0; k < 1500; k++) {
    const x = XW + 6 + rnd() * (-HR - XW - 8), z = rnd() * (WS - 10) + 5, rock = k % 9 === 0;
    if (mtOnRoad(x, z, 5)) continue;
    const y = groundY(x, z), V = chunkAt(x, z).Vg;
    if (rock) { const s = 1.2 + rnd() * 2.6; mat4.makeScale(s * 1.3, s * .8, s * 1.1); mat4.setPosition(x, y + s * .3, z); V.geo(ICO, mat4, C(pickR(['#7d7a74', '#6d6b66', '#8a8378']))); addStatic({ t: 1, x, z, r: s * 1.1 }); }
    else if (y < 70) { tTree(V, x, y - .1, z, .8 + rnd() * .9, y > 3); addStatic({ t: 1, x, z, r: .7 }); }
  }
}
function buildTrails() {
  for (const L of LOOPS) {
    const P = L.pts, n = P.length, edge = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, sx = -(b.z - a.z) / l * 1.6, sz = (b.x - a.x) / l * 1.6; return [-1, 0, 1].map(k => [p.x + sx * k, groundY(p.x + sx * k, p.z + sz * k) + .09, p.z + sz * k]); });
    for (let i = 0; i < n; i++) {
      const p = P[i]; if (hardAt(p.x, p.z) <= 0 || mtOnRoad(p.x, p.z, 2)) continue;
      const A = edge[i], B_ = edge[(i + 1) % n], v = tNoise(p.x * .08, p.z * .08), col = new THREE.Color(.55 + v * .07, .43 + v * .06, .29 + v * .05), M = chunkAt(p.x, p.z).Tr;
      for (let k = 0; k < 2; k++) M.quad(A[k], A[k + 1], B_[k + 1], B_[k], col);
    }
  }
}
/* trees and rocks scattered over wild blocks, with trunk colliders */
function tTree(V, x, y, z, s, pine) {
  V.box(x, y, z, .45 * s, 2.2 * s, .45 * s, C('#4a3526'));
  if (pine) for (let k = 0; k < 3; k++) { mat4.makeScale(2.3 * s - k * .6 * s, 3.2 * s, 2.3 * s - k * .6 * s); mat4.setPosition(x, y + 1.8 * s + k * 2.1 * s, z); V.geo(CONE, mat4, new THREE.Color(.08, .27 + k * .04, .17)); }
  else for (let k = 0; k < 2; k++) { mat4.makeScale(2.5 * s - k * .7, 2.1 * s - k * .4, 2.5 * s - k * .7); mat4.setPosition(x, y + 4 * s + k * 1.8 * s, z); V.geo(ICO, mat4, new THREE.Color(.16 + k * .04 + rnd() * .05, .36 + k * .05 + rnd() * .05, .17)); }
}
function wildDecor(Z, i, j, cx, cz, hill) {
  const n = hill ? 44 : 12, half = BS / 2 - 3;
  for (let k = 0; k < n; k++) {
    const x = cx + (rnd() * 2 - 1) * half, z = cz + (rnd() * 2 - 1) * half; if (hardAt(x, z) <= 0 || onTrail(x, z) || onTrail(x + 4, z) || onTrail(x - 4, z) || onTrail(x, z + 4) || onTrail(x, z - 4) || mtOnRoad(x, z, 5)) continue;
    const y = groundY(x, z), s = .8 + rnd() * .8; if (y > 58) continue; tTree(Z.Vg, x, y - .1, z, s, hill && y > 3);
    addStatic({ t: 1, x, z, r: .7 });
  }
  for (let k = 0; k < (hill ? 7 : 3); k++) {
    const x = cx + (rnd() * 2 - 1) * half, z = cz + (rnd() * 2 - 1) * half; if (hardAt(x, z) <= 0 || onTrail(x, z) || mtOnRoad(x, z, 5)) continue;
    const s = 1.2 + rnd() * 2.2, y = groundY(x, z); mat4.makeScale(s * 1.3, s * .8, s * 1.1); mat4.setPosition(x, y + s * .3, z); Z.Vg.geo(ICO, mat4, C(pickR(['#7d7a74', '#6d6b66', '#8a8378'])));
    addStatic({ t: 1, x, z, r: s * 1.1 });
  }
}
ZB.R = (Z, i, j, X0, Z0, IS, cx, cz) => wildDecor(Z, i, j, cx, cz, true);
ZB.F = (Z, i, j, X0, Z0, IS, cx, cz) => wildDecor(Z, i, j, cx, cz, false);
/* water is cut into small cells so that the waves have something to move */
const waterQ = (M, x0, z0, x1, z1) => {
  const nx = Math.max(1, Math.round((x1 - x0) / 6)), nz = Math.max(1, Math.round((z1 - z0) / 6)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, col = C('#1a5b86'), y = .13;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + i * dx, b = z0 + j * dz; M.quad([a, y, b + dz], [a + dx, y, b + dz], [a + dx, y, b], [a, y, b], col); }
};
ZB.W = (Z, i, j, X0, Z0, IS, cx, cz) => { waterQ(Z.Wt, cx - BS / 2, cz - BS / 2, cx + BS / 2, cz + BS / 2); boxStatic(cx, cz, BS, BS); };
/* water over removed road strips, raised deck + guard rails where a road runs beside the bay */
function buildWaterworks() {
  const isW = q => q === 'W' || q === 'X', deck = C('#383b45'), rail = C('#c9ced8');
  const rect = (x0, z0, x1, z1) => { const M = chunkAt((x0 + x1) / 2, (z0 + z1) / 2); waterQ(M.Wt, x0, z0, x1, z1); boxStatic((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0); };
  for (let k = 0; k <= N; k++) for (let m = 0; m < N; m++) {
    for (const ax of [0, 1]) {
      const b = segBlocks(ax, k, m);
      if (!segKept(ax, k, m) && isW(b[0]) && isW(b[1]) && (b[0] === 'W' || b[1] === 'W')) { if (ax === 0) rect(m * B + HR, k * B - HR, (m + 1) * B - HR, k * B + HR); else rect(k * B - HR, m * B + HR, k * B + HR, (m + 1) * B - HR); }
      else if (segKept(ax, k, m) && (b[0] === 'W' || b[1] === 'W')) {
        const x0 = ax === 0 ? m * B + HR : k * B - HR, x1 = ax === 0 ? (m + 1) * B - HR : k * B + HR, z0 = ax === 0 ? k * B - HR : m * B + HR, z1 = ax === 0 ? k * B + HR : (m + 1) * B - HR, Z = chunkAt((x0 + x1) / 2, (z0 + z1) / 2);
        Z.Rf.box((x0 + x1) / 2, .02, (z0 + z1) / 2, x1 - x0, .08, z1 - z0, deck);
        for (let side = 0; side < 2; side++) if (b[side] === 'W') {
          const s = side ? 1 : -1;
          if (ax === 0) { const zz = k * B + s * (HR - .25); Z.Rf.box((x0 + x1) / 2, .1, zz, x1 - x0, .9, .35, rail); boxStatic((x0 + x1) / 2, zz, x1 - x0, .5); }
          else { const xx = k * B + s * (HR - .25); Z.Rf.box(xx, .1, (z0 + z1) / 2, .35, .9, z1 - z0, rail); boxStatic(xx, (z0 + z1) / 2, .5, z1 - z0); }
        }
      }
    }
  }
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const around = [kindOf(i - 1, j - 1), kindOf(i, j - 1), kindOf(i - 1, j), kindOf(i, j)];
    if (!nodeOK(i, j) && around.every(isW) && around.includes('W')) rect(i * B - HR, j * B - HR, i * B + HR, j * B + HR);
    else if (nodeOK(i, j) && around.includes('W')) chunkAt(i * B, j * B).Rf.box(i * B, .02, j * B, R, .08, R, deck);
  }
}
function randSeg() { for (let t = 0; t < 600; t++) { const ax = rand(2), k = rand(N + 1), m = rand(N); if (segKept(ax, k, m)) return { ax, k, m }; } return { ax: 0, k: 5, m: 4 }; }
function randUrban() { for (let t = 0; t < 600; t++) { const i = rand(N), j = rand(N); if (isUrban(i, j)) return [i, j]; } return [4, 4]; }
