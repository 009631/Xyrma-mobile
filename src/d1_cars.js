
/* ================= merger extensions: smooth lofts ================= */
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = t => .55 * t + .45 * t * t * (3 - 2 * t);
const I4 = new THREE.Matrix4();
function tab(Tb, u) {
  if (u <= Tb[0][0]) return Tb[0][1];
  for (let i = 1; i < Tb.length; i++) if (u <= Tb[i][0]) { const a = Tb[i - 1], b = Tb[i], t = (u - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * ease(t); }
  return Tb[Tb.length - 1][1];
}
const crs = (p, q, s) => { const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = s[0] - p[0], vy = s[1] - p[1], vz = s[2] - p[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
Merger.prototype.grid = function (G, colFn, closed) {
  const nr = G.length, nc = G[0].length, qc = closed ? nc : nc - 1, VN = G.map(r => r.map(() => [0, 0, 0]));
  for (let r = 0; r < nr - 1; r++) for (let c = 0; c < qc; c++) {
    const c1 = (c + 1) % nc, a = G[r][c], b = G[r][c1], e = G[r + 1][c], d = G[r + 1][c1], n1 = crs(a, e, b), n2 = crs(b, e, d);
    for (const [rr_, cc_] of [[r, c], [r, c1], [r + 1, c], [r + 1, c1]]) { const t = VN[rr_][cc_]; t[0] += n1[0] + n2[0]; t[1] += n1[1] + n2[1]; t[2] += n1[2] + n2[2]; }
  }
  for (const row of VN) for (const t of row) { const l = Math.hypot(t[0], t[1], t[2]) || 1; t[0] /= l; t[1] /= l; t[2] /= l; }
  const put = (p, n, col) => { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(col.r, col.g, col.b); this.u.push(0, 0); };
  for (let r = 0; r < nr - 1; r++) for (let c = 0; c < qc; c++) {
    const col = colFn(r, c); if (!col) continue;
    const c1 = (c + 1) % nc;
    put(G[r][c], VN[r][c], col); put(G[r + 1][c], VN[r + 1][c], col); put(G[r][c1], VN[r][c1], col);
    put(G[r][c1], VN[r][c1], col); put(G[r + 1][c], VN[r + 1][c], col); put(G[r + 1][c1], VN[r + 1][c1], col);
  }
};
Merger.prototype.cap = function (row, col, front) {
  const n = row.length, m = [0, 0, 0];
  for (const p of row) { m[0] += p[0] / n; m[1] += p[1] / n; m[2] += p[2] / n; }
  for (let c = 0; c < n; c++) { const p = row[c], q = row[(c + 1) % n]; if (front) this.tri(m, q, p, col); else this.tri(m, p, q, col); }
};
Merger.prototype.append = function (o, x, y, z, ry) {
  const cs = Math.cos(ry), sn = Math.sin(ry), n = o.p.length / 3;
  for (let i = 0; i < n; i++) {
    const sx = o.p[i * 3], sy = o.p[i * 3 + 1], sz = o.p[i * 3 + 2], nx = o.n[i * 3], nz = o.n[i * 3 + 2];
    this.p.push(x + sx * cs + sz * sn, y + sy, z - sx * sn + sz * cs);
    this.n.push(nx * cs + nz * sn, o.n[i * 3 + 1], -nx * sn + nz * cs);
    this.c.push(o.c[i * 3], o.c[i * 3 + 1], o.c[i * 3 + 2]); this.u.push(o.u[i * 2], o.u[i * 2 + 1]);
  }
};
Merger.prototype.size = function () { return this.p.length / 3; };
function ringPts(x, yb, yt, wb, wt, n, sq) {
  const out = [], cy = (yb + yt) / 2, ry = (yt - yb) / 2, e = 2 / sq;
  for (let k = 0; k < n; k++) {
    const t = k / n * 6.2831853, cs = Math.cos(t), sn = Math.sin(t);
    const ez = Math.sign(cs) * Math.pow(Math.abs(cs), e), ey = Math.sign(sn) * Math.pow(Math.abs(sn), e);
    out.push([x, cy + ey * ry, ez * (wb + (wt - wb) * (ey + 1) / 2)]);
  }
  return out;
}
const RN = 24;
function segCls(c, n) { const s = Math.sin((c + .5) / (n || RN) * 6.2831853); return s > .72 ? 1 : s < -.72 ? -1 : 0; }

/* ================= wheels ================= */
const RIM_STYLES = ['Звезда', 'Сетка', 'Диск'];
const RIM_COLS = [['Серебро', '#c9ced8'], ['Чёрный', '#1c1e24'], ['Золото', '#d6a93a'], ['Красный', '#d63a3a']];
function wheelM(r, w, style, rimCol, q) {
  const M = new Merger(), rr = r * .66, seg = q ? 18 : 10, rc = C(rimCol), back = C('#15171c');
  if (!q) {
    const g = new THREE.CylinderGeometry(r, r, w, 9); g.rotateX(Math.PI / 2); M.geo(g, I4, C('#14161c')); g.dispose();
    const g2 = new THREE.CylinderGeometry(rr * .9, rr * .9, w * 1.04, 9); g2.rotateX(Math.PI / 2); M.geo(g2, I4, rc); g2.dispose(); return M;
  }
  const pr = [[rr * .9, -.5 * w], [r * .9, -.5 * w], [r * .985, -.36 * w], [r, -.17 * w], [r, .17 * w], [r * .985, .36 * w], [r * .9, .5 * w], [rr * .9, .5 * w]].map(p => new THREE.Vector2(p[0], p[1]));
  const tire = new THREE.LatheGeometry(pr, seg); tire.rotateX(Math.PI / 2); M.geo(tire, I4, C('#14161b')); tire.dispose();
  const disc = (rad, th, z, col) => { const g = new THREE.CylinderGeometry(rad, rad, th, seg); g.rotateX(Math.PI / 2); mat4.makeTranslation(0, 0, z); M.geo(g, mat4, col); g.dispose(); };
  disc(rr * .86, w * .12, 0, C('#5f636d'));                 // brake disc
  if (style === 2 || !q) { disc(rr * .93, w * .5, 0, rc); disc(rr * .38, w * .62, 0, back); disc(rr * .16, w * .7, 0, C('#e8ebf2')); }
  else {
    disc(rr * .93, w * .36, 0, back);
    const n = style === 0 ? 5 : 12, len = rr * .88, wd = style === 0 ? rr * .2 : rr * .075;
    for (let k = 0; k < n; k++) for (const sz of [-1, 1]) {
      const g = new THREE.BoxGeometry(len, wd, w * .08); g.translate(len / 2, 0, sz * w * .27);
      mat4.makeRotationZ(k / n * 6.2831853); M.geo(g, mat4, rc); g.dispose();
    }
    for (const sz of [-1, 1]) { const g = new THREE.TorusGeometry(rr * .9, w * .045, 4, seg); g.translate(0, 0, sz * w * .27); M.geo(g, I4, rc); g.dispose(); }
    disc(rr * .16, w * .66, 0, rc);
    const cal = new THREE.BoxGeometry(rr * .5, rr * .3, w * .14); cal.translate(rr * .5, rr * .2, 0); M.geo(cal, I4, C('#c8322e')); cal.dispose();
  }
  return M;
}

/* ================= body specs (x forward, u: 0 = rear, 1 = nose) ================= */
const SPECS = {
  hatch: { L: 3.95, W: 1.74, ride: .24, wr: .31, wu: [.19, .8], top: [[0, .7], [.05, .86], [.12, .9], [.5, .9], [.78, .88], [.93, .74], [1, .62]], nose: .3, tail: .22, cab: [.12, .2, .58, .76], roof: 1.42, cw: .9, tw: .76 },
  sedan: { L: 4.6, W: 1.82, ride: .26, wr: .33, wu: [.19, .81], top: [[0, .82], [.05, .93], [.14, .97], [.4, .98], [.72, .97], [.88, .84], [.97, .68], [1, .6]], nose: .32, tail: .24, cab: [.2, .34, .6, .76], roof: 1.45, cw: .9, tw: .74 },
  coupe: { L: 4.4, W: 1.86, ride: .2, wr: .34, wu: [.2, .8], top: [[0, .74], [.06, .86], [.16, .9], [.5, .92], [.72, .9], [.9, .76], [1, .58]], nose: .36, tail: .26, cab: [.26, .42, .58, .74], roof: 1.3, cw: .88, tw: .7 },
  muscle: { L: 4.9, W: 1.92, ride: .24, wr: .36, wu: [.17, .8], top: [[0, .88], [.06, .98], [.2, 1], [.55, 1.02], [.78, 1.04], [.92, .96], [1, .8]], nose: .24, tail: .2, cab: [.17, .3, .5, .62], roof: 1.46, cw: .9, tw: .74, scoop: 1 },
  super: { L: 4.5, W: 1.98, ride: .14, wr: .35, wu: [.23, .78], top: [[0, .82], [.08, .9], [.22, .94], [.5, .8], [.72, .68], [.9, .6], [1, .52]], nose: .42, tail: .3, cab: [.32, .48, .6, .74], roof: 1.12, cw: .86, tw: .66, vents: 1, wing: 3 },
  suv: { L: 4.7, W: 1.95, ride: .42, wr: .4, wu: [.18, .8], top: [[0, 1.1], [.05, 1.18], [.15, 1.2], [.5, 1.2], [.78, 1.18], [.92, 1.02], [1, .86]], nose: .22, tail: .12, cab: [.1, .14, .66, .8], roof: 1.82, cw: .92, tw: .82, roofRack: 1 },
  pickup: { L: 5.3, W: 1.96, ride: .42, wr: .41, wu: [.16, .8], top: [[0, 1.08], [.05, 1.14], [.12, 1.16], [.5, 1.16], [.78, 1.14], [.92, 1], [1, .86]], nose: .2, tail: .08, cab: [.42, .46, .64, .76], roof: 1.86, cw: .92, tw: .8, bed: [0, .4], bedY: .86 },
  van: { L: 4.9, W: 1.96, ride: .34, wr: .36, wu: [.17, .82], top: [[0, 1.2], [.04, 1.3], [.12, 1.3], [.8, 1.2], [.92, 1], [1, .84]], nose: .2, tail: .06, cab: [.04, .1, .74, .86], roof: 2.18, cw: .94, tw: .86, gU: .56, rg: false },
  bus: { L: 10.6, W: 2.5, ride: .4, wr: .5, wu: [.15, .8], top: [[0, 1.15], [.03, 1.2], [.97, 1.2], [1, 1.1]], nose: .1, tail: .06, cab: [.015, .03, .97, .985], roof: 3.2, cw: .98, tw: .93, gU: 0, bodyLow: 1, rg: false },
  taxi: null, cop: null,
  /* Japanese sport coupes of five eras: original shapes and an invented make */
  jdm72: { L: 4.35, W: 1.72, ride: .22, wr: .32, wu: [.19, .8], top: [[0, .86], [.05, .95], [.2, .96], [.5, .96], [.8, .92], [.95, .85], [1, .72]], nose: .14, tail: .12, cab: [.18, .3, .5, .66], roof: 1.38, cw: .9, tw: .76 },
  jdm85: { L: 4.55, W: 1.76, ride: .21, wr: .33, wu: [.19, .81], top: [[0, .94], [.03, 1.0], [.2, 1.0], [.55, .97], [.8, .84], [.96, .7], [1, .56]], nose: .16, tail: .08, cab: [.14, .24, .52, .72], roof: 1.37, cw: .9, tw: .74, wing: 1 },
  jdm92: { L: 4.55, W: 1.86, ride: .19, wr: .35, wu: [.2, .8], top: [[0, .86], [.07, .98], [.2, .99], [.5, .97], [.74, .92], [.92, .77], [1, .6]], nose: .32, tail: .22, cab: [.18, .32, .53, .7], roof: 1.34, cw: .89, tw: .72, wing: 2 },
  jdm99: { L: 4.62, W: 1.9, ride: .17, wr: .36, wu: [.2, .8], top: [[0, .92], [.06, 1.03], [.2, 1.02], [.5, 1.0], [.72, .93], [.9, .8], [.98, .66], [1, .54]], nose: .28, tail: .18, cab: [.17, .31, .52, .71], roof: 1.34, cw: .89, tw: .72, wing: 3 },
  jdmx: { L: 4.72, W: 2.0, ride: .16, wr: .37, wu: [.2, .79], top: [[0, .98], [.06, 1.08], [.2, 1.07], [.5, 1.02], [.74, .9], [.9, .78], [1, .6]], nose: .36, tail: .2, cab: [.12, .3, .5, .74], roof: 1.36, cw: .88, tw: .7, wing: 2, vents: 1 }
};
SPECS.monster = Object.assign({}, SPECS.pickup, { W: 2.15, ride: .98, wr: .8, top: SPECS.pickup.top.map(([u, y]) => [u, y + .62]), roof: 2.48, bedY: 1.48 });
SPECS.hyper = Object.assign({}, SPECS.super, { L: 4.65, W: 2.06, ride: .11, nose: .46, roof: 1.07 });
SPECS.phantom = Object.assign({}, SPECS.super, { L: 4.85, W: 2.08, ride: .1, nose: .5, tail: .34, roof: 1.02, wr: .37 });
SPECS.taxi = Object.assign({}, SPECS.sedan, { sign: 1 });
SPECS.cop = Object.assign({}, SPECS.sedan, { bar: 1 });
