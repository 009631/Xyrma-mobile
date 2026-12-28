/* ================= parkour spots (urban freerun playgrounds) ================= */
const SPOTS = [], STUNT = [], GY = .36;
const PK = { K: GY + 2.7, P: GY + 2.4, GR: GY + 3.2, W: GY + 3.0, RL: GY + .8, BX: GY + .9 };
const PROUTE = [
  [-20, 0, GY, 'run'], [-32, -31.2, GY, 'run'], [-32, -33.6, PK.K, 'climb'], [-32, -35, PK.K, 'run'], [-32, -39, GY, 'drop', 0], [-32, -41.5, GY, 'roll'],
  [-12, -42, GY, 'run'], [-1.6, -37, GY, 'run'], [1.2, -37, PK.P, 'climb'], [4, -33.5, PK.P, 'run'], [4, -19, GY, 'jump', 1],
  [24, -18, GY, 'run'], [30, -15.5, PK.RL, 'jump', 0], [30, -5, PK.RL, 'rail'], [30, 1, GY, 'drop', 1],
  [30, 20.8, GY, 'run'], [30, 22, PK.W, 'climb'], [33, 22, PK.W, 'run'], [33, 26.5, GY, 'drop', 0], [33, 29, GY, 'roll'],
  [19, 14, GY, 'run'], [16, 14, PK.BX, 'jump', 0], [12, 14, PK.BX, 'jump', 0], [8, 14, PK.BX, 'jump', 0], [4, 14, GY, 'jump', 0],
  [-29.2, 6, GY, 'run'], [-31.5, 6, PK.GR, 'climb'], [-35, 10, PK.GR, 'run'], [-41, 10, GY, 'drop', 1], [-43.5, 10, GY, 'roll']
];
ZB.K = (Z, i, j, X0, Z0, IS, cx, cz) => {
  const sx = (i + j) % 2 ? 1 : -1, sz = i % 2 ? 1 : -1, conc = C('#9a9ca3'), conc2 = C('#80838b'), metal = C('#c3c8d2'), dark = C('#2a2d36');
  const W = (lx, lz) => [cx + lx * sx, cz + lz * sz];
  const bx = (M, lx, y0, lz, w, h, d, col) => { const p = W(lx, lz); M.box(p[0], y0, p[1], w, h, d, col); };
  const st = (lx, lz, w, d) => { const p = W(lx, lz); boxStatic(p[0], p[1], w, d); };
  Z.Sd.box(cx, .3, cz, BS - 8, .06, BS - 8, C('#868992'));
  for (let k = -4; k <= 4; k++) { Z.Mk.box(cx + k * 10, .37, cz, .25, .02, BS - 12, C('#6d707a')); Z.Mk.box(cx, .37, cz + k * 10, BS - 12, .02, .25, C('#6d707a')); }
  /* kiosk */
  bx(Z.Rf, -32, GY, -34, 5, 2.7, 3.6, C('#3d8f86')); bx(Z.Rf, -32, GY + 2.7, -34, 5.4, .12, 4, C('#d9534f'));
  bx(Z.Rf, -32, GY + .9, -32.15, 3.4, 1.0, .12, C('#1b2230')); bx(Z.Rf, -32, GY + 1.9, -32.2, 4, .25, .3, C('#f2c230'));
  bx(Z.Ng, -32, GY + 2.0, -32.05, 2.6, .12, .05, C(NEON[1])); st(-32, -34, 5.4, 4);
  /* garages */
  for (let g = 0; g < 3; g++) {
    const lz = 1.2 + g * 4.6; bx(Z.Rf, -34, GY, lz, 7, 3.2, 4.2, C(g % 2 ? '#a6998a' : '#8d9aa6')); bx(Z.Rf, -34, GY + 3.2, lz, 7.4, .15, 4.5, conc2);
    bx(Z.Rf, -30.45, GY, lz, .12, 2.5, 3.3, C(['#c8453b', '#4f7cac', '#d9a441'][g]));
  }
  st(-34, 6, 7, 14);
  /* stair gap: raised platform + 6 steps with railings */
  bx(Z.Rf, 4, GY, -36, 8, PK.P - GY, 10, conc); bx(Z.Rf, 4, PK.P, -36, 8.2, .12, 10.2, conc2);
  for (let k = 0; k < 5; k++) {
    const lz = -31 + (k + .5) * 1.333, top = (PK.P - GY) - (k + 1) * .4;
    bx(Z.Rf, 4, GY, lz, 8, top, 1.333, conc);
    for (const ex of [.25, 7.75]) bx(Z.Rf, ex, GY + top, lz, .1, .95, 1.333, metal);
  }
  st(4, -32, 8, 18);
  /* flat rail */
  for (const lz of [-14.5, -5.5]) bx(Z.Rf, 30, GY, lz, .2, .8, .2, dark);
  bx(Z.Rf, 30, GY + .8, -10, .14, .14, 10, metal); bx(Z.Rf, 30, GY, -10, 1.2, .06, 11, conc2); st(30, -10, .6, 10.4);
  /* tall wall */
  bx(Z.Rf, 30, GY, 22, 12, PK.W - GY, .6, C('#a3a0a6')); bx(Z.Rf, 30, PK.W, 22, 12.2, .1, .8, conc2); bx(Z.Ng, 30, GY + 1.4, 21.68, 4, .5, .05, C(NEON[3])); st(30, 22, 12, .8);
  /* concrete blocks */
  for (const lx of [16, 12, 8]) { bx(Z.Rf, lx, GY, 14, 2.6, PK.BX - GY, 2.6, conc); st(lx, 14, 2.6, 2.6); }
  /* bins and bench */
  bx(Z.Rf, -18, GY, -34, 2.2, 1.2, 1.2, C('#2f6c3a')); bx(Z.Rf, -14, GY, 30, 2.2, 1.2, 1.2, C('#3a5b9a')); st(-18, -34, 2.2, 1.2);
  bench(Z.Rf, 14, 36, 0);
  for (const [lx, lz] of [[-44, -44], [44, -44], [44, 44], [-44, 44]]) { const p = W(lx, lz); lamp(Z.Lp, Z.Bl, p[0], p[1], 0, -1); }
  const sc = W(6, 2); STUNT.push({ x: sc[0], z: sc[1], r0: 2.6, dr: 1.5, v: 6.5 });
  const o = W(0, 0); SPOTS.push({ x: o[0], z: o[1], sx, sz, route: PROUTE.map(n => ({ x: cx + n[0] * sx, z: cz + n[1] * sz, y: n[2], t: n[3], f: n[4] || 0 })) });
};
