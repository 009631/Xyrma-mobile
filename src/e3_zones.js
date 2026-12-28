
/* ================= zone builders (part 2): downtown, mid-rise, landmarks ================= */
const GLASSW = ['#8fb8d8', '#7fa3c4', '#9bb6c8', '#6f8fb0', '#a9c4cf', '#b4b9c6', '#c5ccd6', '#86a8a0'];
function billboard(Z, lx, top, lz, w) {
  for (const s of [-1, 1]) Z.Rf.box(lx + s * w * .3, top, lz, .4, 4, .4, C('#4b515c'));
  Z.Rf.box(lx, top + 3.8, lz, 11.6, 5.8, .4, C('#14161c'));
  signQ(Z, lx, top + 4.0, lz + .2, 11, 5.5, 0, Math.floor(rnd() * 16)); signQ(Z, lx, top + 4.0, lz - .2, 11, 5.5, 1, Math.floor(rnd() * 16));
}
ZB.D = (Z, i, j, X0, Z0, IS, cx, cz, kind) => {
  const gap = 6, half = (IS - gap) / 2, mode = Math.floor(rnd() * 4);
  let rects;
  if (mode === 0) rects = [[X0, X0 + IS, Z0, Z0 + IS]];
  else if (mode === 1) rects = [[X0, X0 + half, Z0, Z0 + IS], [X0 + half + gap, X0 + IS, Z0, Z0 + IS]];
  else if (mode === 2) rects = [[X0, X0 + IS, Z0, Z0 + half], [X0, X0 + IS, Z0 + half + gap, Z0 + IS]];
  else rects = [[X0, X0 + half, Z0, Z0 + half], [X0 + half + gap, X0 + IS, Z0, Z0 + half], [X0, X0 + half, Z0 + half + gap, Z0 + IS], [X0 + half + gap, X0 + IS, Z0 + half + gap, Z0 + IS]];
  rects.forEach(r => {
    const sh = rnd() * 3, x0 = r[0] + sh, x1 = r[1] - sh, z0 = r[2] + sh, z1 = r[3] - sh, lx = (x0 + x1) / 2, lz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    const t = clamp(1 - Math.hypot(lx - WS / 2, lz - WS / 2) / (WS * .5), 0, 1);
    let hgt = kind === 'M' ? 10.8 + rnd() * 26 : kind === 'C' ? 64 + rnd() * 56 : 26 + Math.pow(t, 1.2) * 54 * (.4 + .6 * rnd()) + rnd() * 14;
    hgt = Math.max(10.8, Math.floor(hgt / 3.6) * 3.6);
    const wc = C(pickR(kind === 'M' && rnd() < .7 ? WALLS : GLASSW)); wc.multiplyScalar(.85 + rnd() * .2);
    const tall = hgt > 50;
    bldg(Z, i, j, lx, lz, w, d, hgt, wc, { noRoof: tall });
    let top = hgt;
    if (tall) {
      const h2 = Math.floor(hgt * .3 / 3.6) * 3.6; addBuilding(Z.W, Z.Rf, lx, lz, w * .62, d * .62, hgt, h2, wc, Math.floor(rnd() * 8), Math.floor(rnd() * 8));
      top = hgt + h2; roofKit(Z, lx, lz, w * .62, d * .62, top, top);
      if (hgt > 90) { addBuilding(Z.W, Z.Rf, lx, lz, w * .3, d * .3, top, 7.2, wc, 1, 1); Z.Rf.box(lx, top + 7.2, lz, .4, 22, .4, C('#9aa0ac')); Z.Ng.box(lx, top + 29, lz, .8, .8, .8, C('#ff3030')); }
    }
    if (hgt < 40 || rnd() < .3) { shop(Z, lx, lz, w, d, Math.floor(rnd() * 4), rnd() < .6); shop(Z, lx, lz, w, d, Math.floor(rnd() * 4), rnd() < .4); }
    if (hgt > 20 && rnd() < .5) {
      const side = Math.floor(rnd() * 4), sy = clamp(hgt * .35, 7, 40), fx = side === 2 ? lx + w / 2 : side === 3 ? lx - w / 2 : lx, fz = side === 0 ? lz + d / 2 : side === 1 ? lz - d / 2 : lz;
      signQ(Z, fx, sy, fz, 8, 4, side, Math.floor(rnd() * 16));
    }
    if (rnd() < .3 && hgt > 20) neonTrim(Z, lx, lz, tall ? w : w, tall ? d : d, hgt, C(pickR(NEON)));
    if (kind === 'M' && w > 16 && rnd() < .3) billboard(Z, lx, top, lz, w);
  });
};
ZB.M = (Z, i, j, X0, Z0, IS, cx, cz) => ZB.D(Z, i, j, X0, Z0, IS, cx, cz, 'M');

function plot(Z, i, j, cx, cz, w, h2) { lots[i * N + j].push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - w / 2, z1: cz + w / 2, h: h2 }); }
function needle(Z, i, j, cx, cz) {
  const wc = C('#e9ecf2');
  cyl(Z.Rf, cx, 0, cz, 8, 6, wc, true);
  const st = new THREE.CylinderGeometry(1.7, 3.8, 92, 14); mat4.makeTranslation(cx, 52, cz); Z.Rf.geo(st, mat4, wc); st.dispose();
  const pts = [[0, 0], [10, 0], [14, 3], [15.5, 6], [12, 9.5], [6, 11], [0, 11]].map(p => new THREE.Vector2(p[0], p[1]));
  const sa = new THREE.LatheGeometry(pts, 24); mat4.makeTranslation(cx, 96, cz); Z.Rf.geo(sa, mat4, C('#d9dde6')); sa.dispose();
  cyl(Z.Ng, cx, 99.5, cz, 14.4, 3.2, C('#9fd8ff'), true);
  const tr = new THREE.TorusGeometry(15.6, .5, 5, 36); tr.rotateX(Math.PI / 2); mat4.makeTranslation(cx, 96, cz); Z.Ng.geo(tr, mat4, C('#2ee6d6')); tr.dispose();
  mat4.makeScale(5, 11, 5); mat4.setPosition(cx, 107, cz); Z.Rf.geo(CONE, mat4, wc);
  Z.Rf.box(cx, 118, cz, .5, 36, .5, C('#c9ced8')); Z.Ng.box(cx, 153, cz, .9, .9, .9, C('#ff3030'));
  addStatic({ t: 1, x: cx, z: cz, r: 8.6 }); plot(Z, i, j, cx, cz, 16, 150);
  for (const s of [-1, 1]) { bench(Z.Rf, cx + s * 15, cz + 18, 0); palm(Z.Vg, cx + s * 22, cz + 22, 10, s + 5); palm(Z.Vg, cx + s * 22, cz - 22, 11, s + 9); }
}
function deco(Z, i, j, cx, cz) {
  const wc = C('#d8c9a8'), gold = C('#ffb02e'), tiers = [[38, 50], [31, 26], [23, 24], [15, 20]];
  let y = 0;
  tiers.forEach(([w, hh], k) => {
    if (k === 0) bldg(Z, i, j, cx, cz, w, w, hh, wc, { noRoof: true }); else addBuilding(Z.W, Z.Rf, cx, cz, w, w, y, hh, wc, k, 2 * k);
    y += hh; neonTrim(Z, cx, cz, w, w, y, gold);
  });
  Z.Rf.box(cx, y, cz, 3, 18, 3, C('#c9b98f')); Z.Rf.box(cx, y + 18, cz, .6, 16, .6, C('#c9ced8')); Z.Ng.box(cx, y + 33, cz, .9, .9, .9, C('#ff3030'));
  for (const s of [-1, 1]) { shop(Z, cx, cz, 38, 38, s > 0 ? 0 : 1, true); lamp(Z.Lp, Z.Bl, cx + s * 24, cz, 1, 0); }
}
function glassTower(Z, i, j, cx, cz) {
  roundBldg(Z, cx, cz, 18, 108, C('#8fb8d8'), 28);
  mat4.makeScale(18, 7, 18); mat4.setPosition(cx, 108, cz); Z.Rf.geo(ICO, mat4, C('#aac8de'));
  const tr = new THREE.TorusGeometry(18.4, .5, 5, 36); tr.rotateX(Math.PI / 2); for (const y of [40, 108]) { mat4.makeTranslation(cx, y, cz); Z.Ng.geo(tr, mat4, C('#8f6bff')); } tr.dispose();
  Z.Rf.box(cx, 114, cz, .5, 26, .5, C('#c9ced8')); Z.Ng.box(cx, 140, cz, .9, .9, .9, C('#ff3030'));
  addStatic({ t: 1, x: cx, z: cz, r: 18.6 }); plot(Z, i, j, cx, cz, 36, 110);
}
function pyramid(Z, i, j, cx, cz) {
  const base = C('#2f9aa6'), tiers = [56, 44, 32, 20, 9]; let y = 0;
  tiers.forEach((w, k) => {
    if (k === 0) { Z.Rf.box(cx, 0, cz, w, 10.5, w, base); boxStatic(cx, cz, w, w); } else Z.Rf.box(cx, y, cz, w, 10.5, w, base);
    y += 10.5; neonTrim(Z, cx, cz, w, w, y - .2, C(NEON[k % NEON.length]));
  });
  Z.Ng.box(cx, y, cz, 2.4, 14, 2.4, C('#ffe27a'));
  const sd = [[0, 12, 0, 56], [1, 13, 0, 56], [2, 12, 0, 56], [3, 13, 0, 56]];
  sd.forEach(([s, cell]) => signQ(Z, cx + (s === 2 ? 28 : s === 3 ? -28 : 0), 5, cz + (s === 0 ? 28 : s === 1 ? -28 : 0), 14, 7, s, cell));
  plot(Z, i, j, cx, cz, 56, 52);
}
ZB.C = (Z, i, j, X0, Z0, IS, cx, cz) => {
  const lm = { '5,4': needle, '4,5': deco, '3,4': glassTower, '5,5': pyramid }[i + ',' + j];
  if (lm) lm(Z, i, j, cx, cz); else ZB.D(Z, i, j, X0, Z0, IS, cx, cz, 'C');
};
