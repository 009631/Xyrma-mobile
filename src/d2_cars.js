
/* ================= car builder ================= */
/* no reflection maps here: on some phone graphics chips they come out pure white */
const paintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .18 });
const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .35 });
const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const tailMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#8a1010' });
function buildCar(S, o) {
  o = o || {};
  const L = S.L, hl = L / 2, hw = S.W / 2, q = o.q === 0 ? 0 : 1, kit = o.kit || 0, rn = q ? 24 : 14;
  const body = C(o.color || '#c8d1dc'), dark = C('#0c0e13'), trim = C('#1a1d24'), glassC = C('#a9cfe8'), roofC = o.col2 ? C(o.col2) : body, lamp = C(o.hlc || '#fff3cf');
  const P = new Merger(), G = new Merger(), Lm = new Merger(), Tm = o.splitTail ? new Merger() : Lm;
  const ride = S.ride - (kit ? .03 : 0), wr = S.wr, Ra = wr + .07, X = u => (u - .5) * L;
  const wf = u => { const e = Math.min(u, 1 - u), t = sst(0, .2, e), tp = u < .5 ? S.tail : S.nose; return 1 - tp * Math.pow(1 - t, 1.6); };
  const topAt = u => { let y = tab(S.top, u); if (S.bed && u < S.bed[1]) y = S.bedY + (y - S.bedY) * sst(S.bed[1] - .03, S.bed[1], u); return y; };
  const yb = u => {
    const e = Math.min(u, 1 - u); let y = ride + .16 * Math.pow(1 - sst(0, .1, e), 1.5);
    for (const w of S.wu) { const dx = Math.abs(X(u) - X(w)); if (dx < Ra) y = Math.max(y, wr + Math.sqrt(Ra * Ra - dx * dx)); }
    return y;
  };
  /* lower body */
  const us = new Set([0, .015, .04, .08, .14, .3, .45, .6, .75, .87, .92, .96, .985, 1]);
  for (const w of S.wu) for (let k = -4; k <= 4; k += q ? 1 : 2) us.add(clamp(w + k * Ra / 4 / L, 0, 1));
  if (S.bed) { us.add(S.bed[1] - .03); us.add(S.bed[1]); }
  const U = [...us].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1] > .004);
  const rings = U.map(u => { const yt = topAt(u); let b = yb(u); if (yt - b < .14) b = yt - .14; const w = hw * wf(u); return ringPts(X(u), b, yt, w, w * .88, rn, 3.2); });
  P.grid(rings, (r, c) => {
    const k = segCls(c, rn);
    if (k < 0) return dark;
    if (S.bed && k > 0 && U[r + 1] < S.bed[1] - .02) return trim;
    if (k === 0 && c >= rn / 2 && (U[r] < .06 || U[r + 1] > .94)) return trim;
    return body;
  }, true);
  P.cap(rings[0], dark, false); P.cap(rings[rings.length - 1], dark, true);
  for (const w of S.wu) P.box(X(w), ride + .02, 0, Ra * 2 - .06, wr + Ra - ride - .02, 2 * (hw * .88 - .3), dark);
  /* greenhouse */
  const [u0, u1, u2, u3] = S.cab, roof = S.roof, uB = (u1 + u2) / 2, cu = [];
  for (let k = 0; k <= 6; k++) cu.push(u0 + (u1 - u0) * k / 6);
  for (let k = 1; k < 3; k++) cu.push(u1 + (u2 - u1) * k / 3);
  for (let k = 0; k <= 6; k++) cu.push(u2 + (u3 - u2) * k / 6);
  const cabTop = u => { const t = topAt(u) - .02; return u < u1 ? t + (roof - t) * ease((u - u0) / (u1 - u0)) : u <= u2 ? roof : t + (roof - t) * ease((u3 - u) / (u3 - u2)); };
  const cabRings = cu.map(u => { const b = topAt(u) - .09, t = Math.max(cabTop(u), b + .07), w = hw * wf(u) * S.cw * .92; return ringPts(X(u), b, t, w, w * S.tw, rn, 2.6); });
  const cabCol = (r, c) => {
    const k = segCls(c, rn), um = (cu[r] + cu[r + 1]) / 2;
    if (k < 0) return S.bodyLow ? body : null;
    /* a full-width roof, and pillars that frame the windscreen and rear window */
    const sn = Math.sin((c + .5) / rn * 6.2831853);
    if (!S.bodyLow && sn > .42) { if (um >= u1 - .012 && um <= u2 + .012) return roofC; if (sn < .76) return body; }
    if (k > 0) return (um >= u1 && um <= u2) || (S.rg === false && um < u1) ? roofC : glassC;
    if (um < (S.gU || 0)) return body;
    const pil = S.bodyLow ? (um * L) % 1.55 < .15 : Math.abs(um - uB) < .013 || um > u3 - (u3 - u2) * .22 || um < u0 + (u1 - u0) * .3;
    return pil ? body : glassC;
  };
  P.grid(cabRings, (r, c) => { const v = cabCol(r, c); return v === glassC ? null : v; }, true);
  G.grid(cabRings, (r, c) => { const v = cabCol(r, c); return v === glassC ? v : null; }, true);
  /* lights, plates, details */
  const hy = (yb(.97) + topAt(.97)) / 2 - .03, ty = (yb(.03) + topAt(.03)) / 2 - .02, red = C('#ff2e2e');
  for (const s of [-1, 1]) {
    Lm.box(X(.975), hy - .05, s * hw * wf(.97) * .55, .1, .11, .32, lamp);
    Tm.box(X(.022), ty - .05, s * hw * wf(.03) * .62, .1, .1, .36, o.splitTail ? C('#ffffff') : red);
  }
  Tm.box(X(.011), ty - .02, 0, .06, .05, hw * wf(.02) * 1.0, o.splitTail ? C('#ffffff') : red);
  Lm.box(X(.989), hy - .09, 0, .04, .05, hw * wf(.98) * .8, C('#e8f2ff'));
  P.box(-hl + .005, ty - .22, 0, .03, .14, .46, C('#e9e9ea'));
  P.box(hl - .045, hy - .12, 0, .06, .1, hw * wf(.99) * .85, dark);
  for (const s of [-1, 1]) {
    P.box(X(u3 - (u3 - u2) * .12), topAt(u3 - .04) + .06, s * (hw * wf(u3) * .93 + .06), .14, .09, .12, roofC);
    if (!S.bodyLow) { const ex = new THREE.CylinderGeometry(.05, .05, .14, 8); ex.rotateZ(Math.PI / 2); mat4.makeTranslation(-hl - .02, ride + .1, s * hw * .5); P.geo(ex, mat4, C('#9aa0aa')); ex.dispose(); }
  }
  /* body specific */
  if (S.scoop) { P.box(X(.76), topAt(.76), 0, .7, .1, .55, body); P.box(X(.76) + .35, topAt(.76) + .02, 0, .03, .06, .45, dark); }
  if (S.vents) for (const s of [-1, 1]) P.box(X(.2), topAt(.2) + .005, s * .38, .7, .02, .3, dark);
  if (S.roofRack) for (const s of [-1, 1]) P.box(X(uB), roof - .01, s * hw * .46, (u2 - u1) * L * .95, .06, .05, dark);
  if (S.sign) Lm.box(X(uB), roof, 0, .55, .17, .22, C('#ffe27a'));
  if (S.bar) P.box(X(uB), roof, 0, .3, .1, hw * .9, dark);
  if (S.bodyLow) { Lm.box(hl - .02, 2.7, 0, .04, .28, 1.9, C('#ffb02e')); for (const s of [-1, 1]) P.box(X(.5) + s * 2.6, .5, hw * 1.0, .02, .02, .02, dark); }
  if (S.bed) {
    const bx = (X(.02) + X(S.bed[1])) / 2, bl = X(S.bed[1]) - X(.02), bh = topAt(.5) - S.bedY;
    for (const s of [-1, 1]) P.box(bx, S.bedY, s * (hw * wf(.2) * .9 - .02), bl, bh, .08, body);
    P.box(X(.02), S.bedY, 0, .08, bh, hw * wf(.05) * 1.7, body);
  }
  /* tuning: spoiler, body kit */
  const sp = o.spoiler || S.wing || 0;
  if (sp) {
    const sx = X(.045), sy = topAt(.06), sw = hw * wf(.1) * 1.5, hg = sp === 2 ? .22 : .34;
    if (sp === 1) P.box(sx, sy - .01, 0, .32, .05, sw * .9, body);
    else {
      for (const s of [-1, 1]) P.box(sx, sy - .02, s * sw * .32, .1, hg + .03, .05, dark);
      P.box(sx - .05, sy + hg, 0, .42, .05, sw, sp === 3 ? dark : body);
      if (sp === 3) for (const s of [-1, 1]) P.box(sx - .05, sy + hg - .06, s * sw * .5, .5, .16, .03, dark);
    }
  }
  carCabin(P, S, X, topAt, hw, wf, q);
  carParts({ S, type: o.type, P, Lm, Tm, X, topAt, hw, wf, hl, ride, body, dark, Ra, kit, q, red: o.splitTail ? C('#ffffff') : red, hlc: lamp, fb: o.fb | 0, rb: o.rb | 0, sk: o.sk | 0, hood: o.hood | 0 });
  /* wheels */
  const ww = wr * .82 * (kit > 1 ? 1.12 : 1), wz = hw - .2 + (kit > 1 ? .1 : 0), wheels = [];
  for (const w of S.wu) for (const s of [-1, 1]) wheels.push([X(w), wr, s * wz]);
  if (o.bake) { const wm = wheelM(wr, ww, o.rim || 0, o.rimCol || '#c9ced8', q); for (const w of wheels) P.append(wm, w[0], w[1], w[2], 0); }
  return { paint: P, glass: G, lights: Lm, tail: o.splitTail ? Tm : null, wheels, wr, ww, L, hl, fin: o.fin | 0, tint: o.tint | 0, hw: S.W / 2 + (kit > 1 ? .09 : 0), roofY: roof, barX: X(uB), spec: S };
}
function carGroup(k) {
  const g = new THREE.Group(), pm = new THREE.Mesh(k.paint.build(), PMATS[k.fin] || paintMat); pm.castShadow = true;
  g.add(pm, new THREE.Mesh(k.glass.build(), GLASS[k.tint] || GLASS[0]), new THREE.Mesh(k.lights.build(), lightMat));
  if (k.tail) g.add(new THREE.Mesh(k.tail.build(), tailMat));
  g.userData.k = k; return g;
}
/* cached cars for traffic and parked vehicles */
const carCache = {};
function cachedCar(type, color) {
  const key = type + color;
  if (!carCache[key]) {
    const k = buildCar(SPECS[type], { type, color, q: 0, bake: true, rim: rand(3), rimCol: RIM_COLS[rand(2)][1] });
    carCache[key] = { k, geo: { p: k.paint.build(), g: k.glass.build(), l: k.lights.build() } };
  }
  return carCache[key];
}
function trafficMesh(type, color) {
  const c = cachedCar(type, color), g = new THREE.Group(), pm = new THREE.Mesh(c.geo.p, paintMat); pm.castShadow = true;
  g.add(pm, new THREE.Mesh(c.geo.g, GLASS[0]), new THREE.Mesh(c.geo.l, lightMat)); g.userData.k = c.k; return g;
}
