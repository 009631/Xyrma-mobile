
/* ================= zone builders (part 3): industry, stadium, port, beach ================= */
const ANIM = { wheel: null, beam: null };
function rbox(M, x, y, z, w, hh, d, rz, col) { const g = new THREE.BoxGeometry(w, hh, d); mat4.makeRotationZ(rz); mat4.setPosition(x, y, z); M.geo(g, mat4, col); g.dispose(); }
const METAL = ['#8a9099', '#7c8a99', '#9a8f7a', '#6f7c86'], CONT = ['#c8453b', '#2f6db3', '#e0a21d', '#2e8b57', '#d9d9d9', '#7a3fb0', '#e8742c'];

ZB.I = (Z, i, j, X0, Z0, IS, cx, cz) => {
  Z.Sd.box(cx, .3, cz, BS - 4, .06, BS - 4, C('#6b6e75'));
  for (let a = 0; a < 2; a++) {
    const d = 26, z = a ? Z0 + IS - d / 2 : Z0 + d / 2, w = IS - 8;
    Z.Rf.box(cx, 0, z, w, 11, d, C(pickR(METAL)));
    for (let t = 0; t < 6; t++) Z.Rf.box(X0 + 4 + (w / 6) * (t + .5), 11, z, w / 6 - .6, 2.6, d - 1, C('#6a7078'));
    Z.Rf.box(cx - 10, 0, z + (a ? -1 : 1) * (d / 2 + .1), 9, 6.5, .25, C('#2a2d35')); Z.Rf.box(cx + 14, 0, z + (a ? -1 : 1) * (d / 2 + .1), 9, 6.5, .25, C('#2a2d35'));
    boxStatic(cx, z, w, d); lots[i * N + j].push({ x0: cx - w / 2, x1: cx + w / 2, z0: z - d / 2, z1: z + d / 2, h: 12 });
  }
  for (let b = 0; b < 3; b++) {
    const x = X0 + 17 + b * 32, r = 9;
    cyl(Z.Rf, x, 0, cz, r, 14 + rnd() * 8, C('#d9dde3'), true); cyl(Z.Rf, x, 6, cz, r + .08, 1.2, C('#c8453b'), true);
    addStatic({ t: 1, x, z: cz, r: r + .3 });
  }
  if ((i + j) % 2 === 0) {
    const x = X0 + IS - 7; for (let k = 0; k < 6; k++) cyl(Z.Rf, x, k * 9, cz + 22, 2.8 - k * .12, 9, C(k % 2 ? '#e8e8ea' : '#c8453b'));
    Z.Ng.box(x, 54, cz + 22, 1, 1, 1, C('#ff3030')); addStatic({ t: 1, x, z: cz + 22, r: 3 });
  }
  for (let k = 0; k < 8; k++) Z.Rf.box(X0 + 6 + k * 12, 0, cz + 12, 1.2, 2.2, 1.2, C('#c9ced8'));
};

ZB.H = (Z, i, j, X0, Z0, IS, cx, cz) => {
  Z.Sd.box(cx, .3, cz, BS - 4, .06, BS - 4, C('#5e616a'));
  Z.Sd.box(cx, .4, cz, 46, .05, 30, C('#3c8a47'));
  for (const [w, d, ox, oz] of [[46, .4, 0, -15], [46, .4, 0, 15], [.4, 30, -23, 0], [.4, 30, 23, 0], [.4, 30, 0, 0]]) Z.Sd.box(cx + ox, .44, cz + oz, w, .03, d, C('#f2f2f2'));
  const prof = [[20, .4], [23, 3], [27, 8], [31, 13], [34, 17], [36, 19], [36.3, 0]], n = 40;
  const rings = prof.map(([r, y]) => { const o = []; for (let k = 0; k < n; k++) { const t = k / n * 6.2832; o.push([cx + Math.cos(t) * r * 1.2, y, cz + Math.sin(t) * r * .95]); } return o; });
  Z.Rf2.grid(rings, (r, c) => r >= 5 ? C('#b8bcc6') : (Math.floor(c / 3) % 2 ? C('#c8453b') : C('#e8e8ea')), true);
  for (let k = 0; k < n; k += 2) { const t = k / n * 6.2832, a = 36.4 * 1.2, b = 36.4 * .95, phi = Math.atan2(b * Math.cos(t), -a * Math.sin(t)); Z.Ng.box(cx + Math.cos(t) * a, 17.6, cz + Math.sin(t) * b, 4, .5, .4, C('#2ee6d6'), -phi); }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = cx + sx * 44, z = cz + sz * 36; Z.Rf.box(x, 0, z, 1.2, 36, 1.2, C('#9aa0ac')); Z.Ng.box(x, 36, z, 7, 4.5, 1.2, C('#fff3cf'), Math.PI / 4);
    addStatic({ t: 1, x, z, r: 1.3 });
  }
  boxStatic(cx, cz, 70, 54); lots[i * N + j].push({ x0: cx - 35, x1: cx + 35, z0: cz - 27, z1: cz + 27, h: 20 });
  signQ(Z, cx, 8, cz + 36.4 * .95 + .5, 12, 6, 0, 10);
};

function ship(Z, x, z) {
  const U = [0, .04, .1, .2, .35, .5, .65, .78, .88, .95, 1], L = 130, rings = U.map(u => {
    const bow = Math.pow(Math.max(0, (u - .78) / .22), 1.5), stern = Math.pow(Math.max(0, (.1 - u) / .1), 2), w = 11 * (1 - bow) * (1 - .25 * stern) + .05;
    return ringPts(x + (u - .5) * L, -5.5 + bow * 3, 6.5 + bow * 2.5, w, w * .96, 16, 3).map(p => [p[0], p[1], p[2] + z]);
  });
  Z.Rf2.grid(rings, (r, c) => { const k = segCls(c); return k < 0 ? C('#8c2f2f') : k > 0 ? C('#8a8d94') : C('#1f3b5c'); }, true);
  Z.Rf2.cap(rings[0], C('#1f3b5c'), false);
  const bx = x - L * .5 + 14; Z.Rf.box(bx, 6.5, z, 14, 16, 16, C('#e9ecf2')); Z.Rf.box(bx, 22.5, z, 10, 6, 15, C('#d9dde6')); Z.Ng.box(bx + 5.05, 23.5, z, .3, 3, 13, C('#9fd8ff'));
  Z.Rf.box(bx - 4, 28.5, z, 3, 8, 3, C('#c8453b')); Z.Rf.box(x + 36, 9, z, .5, 24, .5, C('#c9ced8'));
  for (let a = 0; a < 6; a++) for (let b = -1; b <= 1; b++) { const h = 1 + Math.floor(rnd() * 3); for (let k = 0; k < h; k++) Z.Rf.box(x - 14 + a * 12.4, 6.5 + k * 2.6, z + b * 2.8, 12, 2.5, 2.6, C(pickR(CONT))); }
}
function crane(Z, x, z) {
  const red = C('#d9534f'), wh = C('#e9ecf2');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { Z.Rf.box(x + sx * 8, 0, z + sz * 7, 1.4, 32, 1.4, red); addStatic({ t: 1, x: x + sx * 8, z: z + sz * 7, r: 1 }); }
  Z.Rf.box(x, 32, z, 18, 2, 16, wh); Z.Rf.box(x, 34, z + 22, 3, 3, 90, red); Z.Rf.box(x, 34, z - 10, 3, 3, 24, red); Z.Rf.box(x, 36, z + 6, 8, 5, 8, wh);
  Z.Ng.box(x, 40, z + 6, .8, .8, .8, C('#ff3030')); Z.Ng.box(x, 37, z + 66, .8, .8, .8, C('#ff3030'));
}
/* concrete where the roads between port blocks used to be */
function buildPortYard() {
  const col = C('#7a7f8a'), joint = C('#666b75'), slab = (x, z, w, d) => { const M = chunkAt(x, z).Sd; M.box(x, 0, z, w, .36, d, col); if (w >= d) M.box(x, .36, z, w, .004, .18, joint); else M.box(x, .36, z, .18, .004, d, joint); };
  for (let k = 0; k <= N; k++) for (let m = 0; m < N; m++) for (const ax of [0, 1]) if (portPaved(segBlocks(ax, k, m))) { if (ax === 0) slab(m * B + B / 2, k * B, BS, R); else slab(k * B, m * B + B / 2, R, BS); }
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) if (!nodeOK(i, j) && [kindOf(i - 1, j - 1), kindOf(i, j - 1), kindOf(i - 1, j), kindOf(i, j)].includes('T')) slab(i * B, j * B, R, R);
}
ZB.T = (Z, i, j, X0, Z0, IS, cx, cz) => {
  Z.Sd.box(cx, .3, cz, BS - 2, .06, BS - 2, C('#7a7f8a'));
  for (let lane = 0; lane < 4; lane++) {
    const zz = Z0 + 14 + lane * 24;
    for (let a = 0; a < 7; a++) for (let b = -1; b <= 1; b++) { const hh = 1 + Math.floor(rnd() * 3), col = C(pickR(CONT)); for (let k = 0; k < hh; k++) Z.Rf.box(X0 + 8 + a * 13, .3 + k * 2.6, zz + b * 2.9, 12, 2.5, 2.6, col); }
    boxStatic(X0 + 8 + 3 * 13, zz, 90, 9); lots[i * N + j].push({ x0: X0 + 2, x1: X0 + 94, z0: zz - 4.5, z1: zz + 4.5, h: 8 });
  }
  if (j === 9) { crane(Z, cx - 22, Z0 + IS + 9); crane(Z, cx + 22, Z0 + IS + 9); }
  if (j === 6) { Z.Rf.box(cx, 0, Z0 + IS - 6, 40, 9, 12, C('#9a8f7a')); boxStatic(cx, Z0 + IS - 6, 40, 12); signQ(Z, cx, 5, Z0 + IS, 10, 5, 0, 15); }
};

ZB.B = (Z, i, j, X0, Z0, IS, cx, cz) => {
  const PAST = ['#f4d6c9', '#d6ecf4', '#f4eec9', '#e3d6f4', '#d6f4e0', '#ffffff'], UMB = ['#d9534f', '#4f8fd9', '#e6c04a', '#5cb88a', '#ff8a4c', '#9b6bd1'];
  if (j === 10) {
    Z.Sd.box(cx, .3, cz, BS - 4, .06, BS - 4, C('#e8dcc6'));
    const wc = C(pickR(PAST)), hh = 3.6 * (5 + Math.floor(rnd() * 4));
    bldg(Z, i, j, cx, Z0 + 15, IS - 6, 28, hh, wc, {});
    for (let f = 1; f < hh / 3.6; f++) Z.Rf.box(cx, f * 3.6, Z0 + 15 + 14.4, IS - 8, .25, 1.6, C('#ffffff'));
    signQ(Z, cx, hh - 6, Z0 + 15 + 14, 12, 6, 0, i % 2 ? 0 : 6); neonTrim(Z, cx, Z0 + 15, IS - 6, 28, hh, C(pickR(NEON)));
    Z.Wt.box(cx, .3, Z0 + 58, 34, .12, 16, C('#3aa0d0')); Z.Sd.box(cx, .32, Z0 + 58, 40, .04, 22, C('#f2ecdf'));
    for (let k = 0; k < 6; k++) { lounger(Z.Rf, cx - 16 + k * 6.5, Z0 + 71, 0); if (k % 2) umbrella(Z.Rf, cx - 13 + k * 6.5, Z0 + 74, UMB[k]); }
    boxStatic(cx, Z0 + 58, 34, 16);
    for (let k = 0; k < 5; k++) palm(Z.Vg, X0 + 8 + k * 20, Z0 + 86, 8 + rnd() * 3, k + i);
  } else {
    Z.Sd.box(cx, .3, cz, BS - 4, .06, BS - 4, C('#e0c89a'));
    Z.Sd.box(cx, .34, Z0 + IS - 2, IS, .06, 5, C('#8a6a4a'));
    for (let k = 0; k < 14; k++) { const x = X0 + 6 + rnd() * (IS - 12), z = Z0 + 18 + rnd() * (IS - 34); umbrella(Z.Rf, x, z, pickR(UMB)); lounger(Z.Rf, x + 2.4, z + 1, rnd() * 3); }
    for (const s of [-1, 1]) Z.Rf.box(cx + s * 7, .3, Z0 + 12, .2, 3, .2, C('#e9e9e9'));
    Z.Ng.box(cx, 2.4, Z0 + 12, 14, 1.4, .06, C('#eeeeee'));
    const hx = X0 + 14, hz = Z0 + 40; cyl(Z.Rf, hx, 0, hz, 4.4, 3, C('#a8774a'), true); mat4.makeScale(5.8, 2.6, 5.8); mat4.setPosition(hx, 4.3, hz); Z.Rf.geo(CONE, mat4, C('#c9a15a'));
    addStatic({ t: 1, x: hx, z: hz, r: 4.8 }); signQ(Z, hx, 1.1, hz + 4.5, 4.4, 2.2, 0, 1);
    const gx = X0 + IS - 12, gz = Z0 + 50; for (const sx of [-1, 1]) for (const sz of [-1, 1]) Z.Rf.box(gx + sx * 1.6, 0, gz + sz * 1.6, .3, 3, .3, C('#8a6a4a'));
    Z.Rf.box(gx, 3, gz, 4.6, 2.2, 4.6, C('#e9e9e9')); Z.Rf.box(gx, 5.2, gz, 5.2, .3, 5.2, C('#d9534f')); addStatic({ t: 1, x: gx, z: gz, r: 3 });
    for (let k = 0; k < 6; k++) palm(Z.Vg, X0 + 8 + k * 16, Z0 + 6 + (k % 2) * 4, 8 + rnd() * 3, k + j);
  }
};

/* pier with a ferris wheel, lighthouse, boats, forest */
function buildExtras() {
  const px = 3 * B + 70, z0 = WS + HR, z1 = z0 + 240, Zp = chunkAt(px, z0 + 100), wood = C('#8a6a4a');
  Zp.Sd.box(px, .2, (z0 + z1) / 2, 16, .9, z1 - z0, wood);
  for (let z = z0 + 6; z < z1; z += 12) for (const s of [-1, 1]) { Zp.Rf.box(px + s * 7.6, -6, z, .8, 7, .8, C('#5a4331')); lamp(Zp.Lp, Zp.Bl, px + s * 7.5, z + 6, s, 0); }
  const cz = z1 + 26; Zp.Sd.box(px, .2, cz, 60, .9, 56, wood);
  for (let x = -26; x <= 26; x += 13) for (let z = -24; z <= 24; z += 12) Zp.Rf.box(px + x, -6, cz + z, .9, 7, .9, C('#5a4331'));
  const wy = 34, R_ = 28, hubz = cz - 4;
  for (const s of [-1, 1]) { rbox(Zp.Rf, px + s * 11, 17, hubz + 8, 1.2, 40, 1.2, s * .3, C('#e9ecf2')); rbox(Zp.Rf, px + s * 11, 17, hubz - 8, 1.2, 40, 1.2, s * .3, C('#e9ecf2')); }
  Zp.Rf.box(px, wy - 1, hubz, 1.6, 2, 24, C('#c9ced8'));
  const WS_ = new Merger(), WL = new Merger(), gcols = ['#ff3d81', '#2ee6d6', '#ffb02e', '#8f6bff', '#4ade80'];
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * 6.2832, a2 = (k + 1) / 24 * 6.2832, mx = Math.cos(a) * R_, my = Math.sin(a) * R_, nx = Math.cos(a2) * R_, ny = Math.sin(a2) * R_;
    for (const z of [-3, 3]) rbox(WS_, (mx + nx) / 2, (my + ny) / 2, z, Math.hypot(nx - mx, ny - my) + .2, .5, .5, (a + a2) / 2 + Math.PI / 2, C('#f2f2f2'));
    if (k % 2 === 0) rbox(WL, mx, my, 0, 1.4, 1.4, 7, 0, C(gcols[(k / 2) % gcols.length]));
    if (k % 2 === 0) rbox(WS_, mx / 2, my / 2, 0, R_, .35, .35, a, C('#d9dde6'));
    if (k % 3 === 0) { WS_.box(mx, my - 3.4, -1.7, 3, 2.6, 3.4, C(gcols[k % gcols.length])); WS_.box(mx, my - .8, 0, .1, 1.6, .1, C('#9aa0ac')); }
  }
  const wg = new THREE.Group(); wg.position.set(px, wy, hubz);
  wg.add(new THREE.Mesh(WS_.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 })), new THREE.Mesh(WL.build(), lightMat));
  scene.add(wg); ANIM.wheel = wg;
  for (let k = 0; k < 4; k++) { const sx = px - 22 + k * 14, sz = z1 - 6 - (k % 2) * 10; Zp.Rf.box(sx, .9, sz, 7, 3, 5, C(pickR(CONT))); Zp.Rf.box(sx, 3.9, sz, 8, .3, 6, C(pickR(AWN))); signQ(Zp, sx, 4.3, sz + 3.2, 4, 2, 0, 2 + k); }
  cyl(Zp.Rf, px - 18, .9, cz + 14, 6, .6, C('#c9ced8'), true); cyl(Zp.Rf, px - 18, 1.5, cz + 14, .5, 7, C('#d9534f')); mat4.makeScale(7, 2.2, 7); mat4.setPosition(px - 18, 8.5, cz + 14); Zp.Rf.geo(CONE, mat4, C('#e6c04a'));
  /* lighthouse on a rock islet */
  const lx = 150, lz = z0 + 110, Zl = chunkAt(lx, z0 + 50);
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.2832; rock(Zl.Vg, lx + Math.cos(a) * 13, lz + Math.sin(a) * 13, 3 + rnd() * 2.5, C('#5d6068')); }
  disc(Zl.Sd, lx, .2, lz, 13, C('#6d6a62'), 20);
  for (let k = 0; k < 4; k++) { const g = new THREE.CylinderGeometry(4.5 - (k + 1) * .38, 4.5 - k * .38, 10, 14); mat4.makeTranslation(lx, 5 + k * 10, lz); Zl.Rf.geo(g, mat4, C(k % 2 ? '#d9534f' : '#f2f2f2')); g.dispose(); }
  cyl(Zl.Rf, lx, 40, lz, 4.6, .8, C('#2a2d35'), true); cyl(Zl.Ng, lx, 40.8, lz, 2.2, 3.6, C('#fff3b0'), true);
  mat4.makeScale(3.2, 3, 3.2); mat4.setPosition(lx, 46, lz); Zl.Rf.geo(CONE, mat4, C('#d9534f'));
  const bg = new THREE.Group(); bg.position.set(lx, 42.6, lz);
  const bm = new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(170, 3, 3), bm); m.position.x = s * 88; bg.add(m); }
  scene.add(bg); ANIM.beam = bg;
  /* sailboats */
  const Zb = chunkAt(700, z0 + 60);
  for (let k = 0; k < 7; k++) {
    const x = 560 + k * 38 + rnd() * 10, z = z0 + 110 + rnd() * 70, ry = rnd() * 3;
    Zb.Rf.box(x, -.7, z, 8, 1.4, 2.6, C(pickR(['#f2f2f2', '#2f6db3', '#c8453b'])), ry); Zb.Rf.box(x, .7, z, .2, 10, .2, C('#c9ced8'), ry);
    const c = Math.cos(ry), s = Math.sin(ry); Zb.Rf2.tri([x, 2, z], [x, 10, z], [x - 3.6 * c, 2, z + 3.6 * s], C('#f4f1e8'));
  }
  /* apron and forest beyond the barrier */
  const Zt = chunkAt(1275, WS + 60); Zt.Sd.box(1275, 0, WS + 62, 280, .3, 92, C('#7a7f8a'));   // cargo wharf on the bay
  ship(Zt, 1262, WS + 122);
  for (let side = 0; side < 3; side++) for (let row = 0; row < 4; row++) for (let k = 0; k < (side ? 70 : 92); k += 1) {
    const off = 40 + row * 26 + rnd() * 10, t = -90 + k * 20 + rnd() * 10;
    const x = side === 0 ? t : side === 1 ? -off : WS + off, z = side === 0 ? -off : t;
    if (side && (t < -60 || t > WS + 60)) continue;
    pine(chunkAt(x, z).Vg, x, z, 1.4 + rnd() * .9);
  }
}
