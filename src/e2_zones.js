
/* ================= zone builders (part 1) ================= */
const CYL24 = new THREE.CylinderGeometry(1, 1, 1, 24), SPIRE = new THREE.ConeGeometry(.7, 1, 4);
SPIRE.rotateY(Math.PI / 4); SPIRE.translate(0, .5, 0);
function cyl(M, x, y0, z, r, hgt, col, hi) { mat4.makeScale(r, hgt, r); mat4.setPosition(x, y0 + hgt / 2, z); M.geo(hi ? CYL24 : CYL, mat4, col); }
function disc(M, x, y, z, r, col, seg) {
  const g = new THREE.CircleGeometry(r, seg || 28); g.rotateX(-Math.PI / 2); mat4.makeTranslation(x, y, z); M.geo(g, mat4, col); g.dispose();
}
function rock(M, x, z, s, col) { mat4.makeScale(s * (1 + rnd() * .5), s * .7, s * (1 + rnd() * .5)); mat4.setPosition(x, s * .3, z); M.geo(ICO, mat4, col); }
const ZB = {};

ZB.S = (Z, i, j, X0, Z0, IS) => {
  const lw = IS / 3, ld = IS / 3;
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const cx = X0 + lw * (a + .5), cz = Z0 + ld * (b + .5);
    if (rnd() < .1) { tree(Z.Vg, cx, cz, 1.4); tree(Z.Vg, cx + 7, cz + 5, 1.1); continue; }
    const w = 11 + rnd() * 5, d = 9 + rnd() * 4;
    house(Z, i, j, cx, cz - 3, w, d, rnd() < .55);
    if (rnd() < .6) tree(Z.Vg, cx + (rnd() < .5 ? -1 : 1) * (w / 2 + 3.5), cz - 3 + (rnd() - .5) * 8, .9 + rnd() * .5);
    if (rnd() < .28) { Z.Sd.box(cx + w * .2, .3, cz + d / 2 + 4.5, 3.6, .05, 9, C('#8c8f98')); parkCar(Z, cx + w * .2, cz + d / 2 + 5, Math.PI / 2); }
    if (rnd() < .3) { Z.Wt.box(cx - w / 2 - 4, .3, cz + 4, 5, .08, 3.6, C('#3aa0d0')); }
  }
};

ZB.P = (Z, i, j, X0, Z0, IS, cx, cz, lake) => {
  const grass = C('#2f6c3a'), path = C('#c2b9a3');
  Z.Sd.box(cx, .3, cz, BS - 8, .06, BS - 8, grass);
  let pr = 0;
  if (lake) {
    pr = 30; disc(Z.Wt, cx, .46, cz, pr, C('#2c6e96'), 32);
    disc(Z.Sd, cx + 9, .5, cz - 6, 8, C('#4d8a4a'), 16); tree(Z.Vg, cx + 9, cz - 6, 1.3); palm(Z.Vg, cx + 12, cz - 3, 8.5, 1.3);
    for (let k = 0; k < 22; k++) { const a = k / 22 * 6.2832, rr = pr + .6 + rnd() * .8; rock(Z.Vg, cx + Math.cos(a) * rr, cz + Math.sin(a) * rr, .9 + rnd() * .8, C(rnd() < .5 ? '#7d818a' : '#666a73')); }
    addStatic({ t: 1, x: cx, z: cz, r: pr + 1.4 });
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) Z.Sd.box(cx + dx * 40, .36, cz + dz * 40, 8, .04, 8, path);
  } else {
    Z.Sd.box(cx, .36, cz, 5, .04, BS - 8, path); Z.Sd.box(cx, .36, cz, BS - 8, .04, 5, path);
    const kind = Math.floor(rnd() * 3), qx = cx - 26, qz = cz - 26;
    if (kind === 0) {              // football pitch
      Z.Sd.box(qx, .38, qz, 30, .04, 40, C('#3c8a47'));
      for (const [w, d, ox, oz] of [[30, .4, 0, -20], [30, .4, 0, 20], [.4, 40, -15, 0], [.4, 40, 15, 0], [.4, 40, 0, 0]]) Z.Sd.box(qx + ox, .42, qz + oz, w, .03, d, C('#f2f2f2'));
      for (const s of [-1, 1]) Z.Rf.box(qx, .38, qz + s * 20, 5, 2.2, .2, C('#f2f2f2'));
    } else if (kind === 1) {       // playground
      Z.Sd.box(qx, .38, qz, 22, .05, 22, C('#d9bf93'));
      Z.Rf.box(qx - 5, .4, qz, 4, 3.2, 4, C('#d9534f')); Z.Rf.box(qx + 4, .4, qz - 4, .3, 3.4, 5, C('#4f8fd9'));
      for (const s of [-1, 1]) Z.Rf.box(qx + 4 + s * 2.6, 3.0, qz + 5, .3, .25, 6, C('#2f3b52'));
      Z.Rf.box(qx, .4, qz + 7, 6, .5, .5, C('#e6c04a'));
    } else {                       // gazebo and flower beds
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.2832; Z.Rf.box(qx + Math.cos(a) * 5, .3, qz + Math.sin(a) * 5, .4, 4, .4, C('#e9e4da')); }
      mat4.makeScale(7.5, 2.6, 7.5); mat4.setPosition(qx, 4.3, qz); Z.Rf.geo(CONE, mat4, C('#a8553b'));
      for (let k = 0; k < 4; k++) Z.Sd.box(qx + (k % 2 ? 1 : -1) * 12, .38, qz + (k < 2 ? 1 : -1) * 12, 6, .3, 3, C(['#d9534f', '#e6c04a', '#9b6bd1', '#ff8a4c'][k]));
      addStatic({ t: 1, x: qx, z: qz, r: 6 });
    }
    if (kind !== 1) addStatic({ t: 1, x: qx, z: qz, r: 1 });
  }
  for (let k = 0; k < 16; k++) {
    const tx = X0 + 8 + rnd() * (IS - 16), tz = Z0 + 8 + rnd() * (IS - 16);
    if (Math.hypot(tx - cx, tz - cz) < pr + 6 || (!lake && (Math.abs(tx - cx) < 6 || Math.abs(tz - cz) < 6))) continue;
    if (!lake && tx < cx - 8 && tz < cz - 8) continue;
    if (k % 4 === 0) palm(Z.Vg, tx, tz, 8 + rnd() * 3, k + i * 17 + j); else if (k % 4 === 1) pine(Z.Vg, tx, tz, 1.1 + rnd() * .5); else tree(Z.Vg, tx, tz, .9 + rnd() * .5);
    addStatic({ t: 1, x: tx, z: tz, r: .8 });
  }
  if (!lake) for (const s of [-1, 1]) { bench(Z.Rf, cx + s * 10, cz + 4, 0); bench(Z.Rf, cx + 4, cz + s * 10, Math.PI / 2); lamp(Z.Lp, Z.Bl, cx + s * 18, cz + 3.5, 0, 1); }
};
ZB.L = (Z, i, j, X0, Z0, IS, cx, cz) => ZB.P(Z, i, j, X0, Z0, IS, cx, cz, true);

const OWALL = ['#e8c9a0', '#d9a77f', '#e9d3a8', '#c98f6b', '#dfb99a', '#cfa57a', '#e2c4b0'];
ZB.O = (Z, i, j, X0, Z0, IS, cx, cz) => {
  if (i === 4 && j === 3) {      // church block
    Z.Sd.box(cx, .3, cz, BS - 6, .06, BS - 6, C('#b8ad98'));
    const wc = C('#e9e1d2'), rc = C('#5a4a52');
    bldg(Z, i, j, cx, cz + 10, 22, 46, 14, wc, { noRoof: true }); gable(Z.Rf2, cx - 11, cx + 11, cz - 13, cz + 33, 14, 7, false, rc, wc);
    bldg(Z, i, j, cx, cz - 20, 11, 11, 32, wc, { noRoof: true });
    mat4.makeScale(8.5, 17, 8.5); mat4.setPosition(cx, 32, cz - 20); Z.Rf2.geo(SPIRE, mat4, rc);
    Z.Rf.box(cx, 48.5, cz - 20, .3, 4, .3, C('#d6a93a')); Z.Rf.box(cx, 51, cz - 20, 2, .3, .3, C('#d6a93a'));
    for (const s of [-1, 1]) { bldg(Z, i, j, cx + s * 15.5, cz + 4, 9, 24, 8, wc, { noRoof: true }); gable(Z.Rf2, cx + s * 15.5 - 4.5, cx + s * 15.5 + 4.5, cz - 8, cz + 16, 8, 3, false, rc, wc); }
    for (let k = 0; k < 8; k++) { const tx = X0 + 6 + rnd() * (IS - 12), tz = Z0 + 6 + rnd() * (IS - 12); if (Math.abs(tx - cx) > 22 || tz > cz + 36) { tree(Z.Vg, tx, tz, 1); addStatic({ t: 1, x: tx, z: tz, r: .8 }); } }
    return;
  }
  const cols = 3, rows = 2, lw = IS / cols, ld = (IS - 6) / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const w = lw - .4, d = ld - .6, x = X0 + lw * (c + .5), z = r ? Z0 + IS - ld / 2 : Z0 + ld / 2, hgt = 3.6 * (3 + Math.floor(rnd() * 3));
    const wc = C(pickR(OWALL)), rc = C(pickR(['#a8553b', '#8c3f3a', '#b9694a']));
    bldg(Z, i, j, x, z, w, d, hgt, wc, { noRoof: true });
    gable(Z.Rf2, x - w / 2, x + w / 2, z - d / 2, z + d / 2, hgt, 3.4, w > d, rc, wc);
    shop(Z, x, z, w, d, r ? 0 : 1, rnd() < .5);
  }
  Z.Sd.box(cx, .34, cz, IS, .05, 6, C('#9d8f7a'));
  for (let k = 0; k < 3; k++) { const tx = X0 + 14 + k * 35; tree(Z.Vg, tx, cz, .9); addStatic({ t: 1, x: tx, z: cz, r: .7 }); }
};

ZB.Z = (Z, i, j, X0, Z0, IS, cx, cz) => {
  const stone = C('#c7c0b2');
  Z.Sd.box(cx, .3, cz, BS - 4, .08, BS - 4, C('#b9b2a6'));
  for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) if ((a + b) % 2) Z.Sd.box(X0 + IS / 7 * (a + .5), .38, Z0 + IS / 7 * (b + .5), IS / 7 - .3, .03, IS / 7 - .3, C('#a29a8b'));
  cyl(Z.Rf, cx, .3, cz, 15, .6, stone, true); disc(Z.Wt, cx, .95, cz, 14.2, C('#3a9bd0'), 32);
  mat4.makeScale(14.6, 1, 14.6); mat4.setPosition(cx, 1.0, cz); const rim = new THREE.TorusGeometry(1, .035, 5, 32); rim.rotateX(Math.PI / 2); Z.Rf.geo(rim, mat4, stone); rim.dispose();
  cyl(Z.Rf, cx, .3, cz, 5.2, 1.8, stone, true); cyl(Z.Rf, cx, 2.0, cz, 2.8, 2.6, stone, true); cyl(Z.Wt, cx, 4.5, cz, 1.2, .5, C('#7fd0ff'), true);
  mat4.makeScale(.9, 5.5, .9); mat4.setPosition(cx, 7.5, cz); Z.Wt.geo(CONE, mat4, C('#bfe9ff'));
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832; mat4.makeScale(.5, 3, .5); mat4.setPosition(cx + Math.cos(a) * 9, 1.2, cz + Math.sin(a) * 9); Z.Wt.geo(CONE, mat4, C('#bfe9ff')); }
  addStatic({ t: 1, x: cx, z: cz, r: 15.6 }); STUNT.push({ x: cx, z: cz, r0: 25.5, dr: 3.2, v: 10.5 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = cx + sx * 38, pz = cz + sz * 38;
    Z.Rf.box(px, .3, pz, 3, 1.2, 3, stone); Z.Rf.box(px, 1.5, pz, 1.4, 9, 1.4, C('#d9d3c5')); Z.Ng.box(px, 10.5, pz, 1.6, .5, 1.6, C(NEON[(sx + 1 + sz + 1) % NEON.length]));
    boxStatic(px, pz, 3, 3);
    for (let k = 0; k < 2; k++) { palm(Z.Vg, px + sx * -9, pz + (k ? 8 : -8), 9 + k, k + 3); bench(Z.Rf, px + sx * -4, pz + (k ? 12 : -12), 0); }
  }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; lamp(Z.Lp, Z.Bl, cx + Math.cos(a) * 22, cz + Math.sin(a) * 22, Math.cos(a) > 0 ? 1 : -1, 0); }
};
