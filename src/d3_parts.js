/* ================= individual body parts, lamp colours, glass tint, paint finish ================= */
const OFFROAD = { suv: 1, pickup: 1, van: 1, bus: 1, monster: 1 };
const HL_COLS = [['Тёплый', '#fff3cf'], ['Белый ксенон', '#ffffff'], ['Голубой', '#9fd0ff'], ['Бирюзовый', '#5ff5e6'], ['Жёлтый', '#ffd23a'], ['Зелёный', '#7dff8a'], ['Розовый', '#ff6ad5'], ['Фиолетовый', '#b18cff'], ['Красный', '#ff5050']];
const TINTS = ['Без тонировки', 'Лёгкая', 'Средняя', 'В ноль'];
const FINISHES = ['Глянец', 'Матовый', 'Металлик'];
const HOODS = ['Сток', 'Ноздря', 'Жабры', 'Карбон'];
const partNames = type => OFFROAD[type]
  ? { fb: ['Сток', 'Кенгурятник', 'Силовой', 'Экспедиция'], rb: ['Сток', 'Фаркоп', 'Силовой', 'Запаска'], sk: ['Сток', 'Подножки', 'Трубы', 'Силовые'] }
  : { fb: ['Сток', 'Губа', 'Сплиттер', 'Агрессивный'], rb: ['Сток', 'Диффузор', '4 трубы', 'Гоночный'], sk: ['Сток', 'Тонкие', 'Спорт', 'Гоночные'] };
/* clear glass by default: each tint level is its own see-through material */
const GLASS = [.5, .68, .83, .97].map((o, i) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .1, metalness: .25, emissive: ['#1d2f3f', '#101a24', '#080c12', '#000000'][i], transparent: true, opacity: o, depthWrite: i === 3, color: ['#ffffff', '#8b9aaa', '#47505e', '#14161c'][i] }));
const PMATS = [null, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .2, metalness: .42 })];
function tube(M, x0, y0, z0, x1, y1, z1, r, col) {
  const g = new THREE.CylinderGeometry(r, r, Math.hypot(x1 - x0, y1 - y0, z1 - z0), 7);
  if (x1 !== x0) g.rotateZ(Math.PI / 2); else if (z1 !== z0) g.rotateX(Math.PI / 2);
  mat4.makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); M.geo(g, mat4, col); g.dispose();
}
/* seats, dashboard and wheel, seen through the windows */
function carCabin(P, S, X, topAt, hw, wf, q) {
  if (S.bodyLow) return;
  const [u0, u1, u2, u3] = S.cab, dark = C('#17181e'), seat = C('#2b2d37'), uB = (u1 + u2) / 2, room = Math.max(.18, S.roof - topAt(uB) - .1);
  for (let k = 0; k < 6; k++) { const u = u0 + (u3 - u0) * (k + .5) / 6; P.box(X(u), topAt(u) - .015, 0, (u3 - u0) * S.L / 6 + .02, .035, hw * wf(u) * S.cw * 1.45, dark); }
  for (const s of [-1, 1]) { const x = X(uB) - .05, y = topAt(uB), z = s * hw * S.cw * .42; P.box(x, y, z, .42, .07, .38, seat); P.box(x - .24, y, z, .1, room * .82, .38, seat); if (q) P.box(x - .25, y + room * .82, z, .08, .1, .2, dark); }
  const xd = X(u2 + (u3 - u2) * .42), yd = topAt(u2 + (u3 - u2) * .42);
  P.box(xd, yd, 0, .22, .1, hw * S.cw * 1.35, dark);
  if (q) { const g = new THREE.TorusGeometry(.14, .025, 6, 14); g.rotateY(Math.PI / 2); g.rotateZ(.35); mat4.makeTranslation(xd - .2, yd + .14, -hw * S.cw * .42); P.geo(g, mat4, C('#0b0b0f')); g.dispose(); }
}
function carParts(o) {
  const { S, P, Lm, Tm, X, topAt, hw, wf, hl, ride, body, dark, Ra, kit, q, red } = o, off = !!OFFROAD[o.type], fb = o.fb, rb = o.rb, sk = o.sk, hood = o.hood;
  const steel = C('#9aa0aa'), W = hw * 2;
  if (fb && !off) {
    if (fb === 1) P.box(hl - .1, ride - .07, 0, .34, .06, W * .9, dark);
    if (fb === 2) { P.box(hl + .02, ride - .08, 0, .52, .035, W * 1.02, dark); for (const s of [-1, 1]) { P.box(hl + .14, ride - .05, s * hw * .55, .03, .16, .03, steel); P.box(hl - .16, ride + .2, s * hw * .86, .32, .03, .2, dark, s * .25); } }
    if (fb === 3) { P.box(hl - .15, ride - .08, 0, .42, .26, W * .9, body); P.box(hl + .055, ride - .03, 0, .03, .13, W * .46, dark); for (const s of [-1, 1]) { P.box(hl + .05, ride - .02, s * hw * .68, .03, .15, hw * .3, dark); Lm.box(hl + .07, ride + .03, s * hw * .68, .02, .03, hw * .2, C('#fff6d8')); } P.box(hl + .03, ride - .1, 0, .3, .04, W * .94, dark); }
  } else if (fb) {
    const y = ride + .02;
    if (fb === 1) { for (const s of [-1, 1]) tube(P, hl + .14, y, s * hw * .5, hl + .14, y + .62, s * hw * .5, .045, steel); for (const h of [.2, .6]) tube(P, hl + .14, y + h, -hw * .8, hl + .14, y + h, hw * .8, .04, steel); }
    if (fb >= 2) { P.box(hl + .04, ride - .08, 0, .34, .32, W * .98, dark); for (const s of [-1, 1]) P.box(hl + .23, ride + .02, s * hw * .55, .08, .1, .1, C('#e0343a')); }
    if (fb === 3) { P.box(hl + .22, ride + .02, 0, .12, .14, .5, steel); tube(P, hl + .1, ride + .66, -hw * .72, hl + .1, ride + .66, hw * .72, .04, dark); for (const s of [-1, 1]) { tube(P, hl + .1, ride + .2, s * hw * .72, hl + .1, ride + .66, s * hw * .72, .04, dark); Lm.box(hl + .13, ride + .6, s * hw * .4, .08, .13, .22, o.hlc); } }
  }
  if (rb && !off) {
    P.box(-hl + .06, ride - .06, 0, .36, .1 + (rb === 3 ? .04 : 0), W * (rb === 3 ? .9 : .72), dark);
    if (rb !== 2) for (let z = -1; z <= 1; z += rb === 3 ? .4 : .66) P.box(-hl - .1, ride - .09, z * hw * .55, .24, rb === 3 ? .15 : .1, .03, rb === 3 ? steel : dark);
    if (rb === 2) for (const z of [-.66, -.42, .42, .66]) { tube(P, -hl - .2, ride + .03, z * hw, -hl + .06, ride + .03, z * hw, .075, steel); tube(P, -hl - .205, ride + .03, z * hw, -hl - .19, ride + .03, z * hw, .052, C('#0b0b0f')); }
    if (rb === 3) Tm.box(-hl - .14, ride + .02, 0, .04, .1, .16, red);
  } else if (rb) {
    if (rb === 1) { P.box(-hl - .14, ride + .04, 0, .32, .08, .14, dark); P.box(-hl - .3, ride + .08, 0, .08, .12, .08, steel); }
    if (rb === 2) { P.box(-hl - .03, ride - .06, 0, .3, .3, W * .98, dark); for (const s of [-1, 1]) P.box(-hl - .2, ride + .02, s * hw * .55, .08, .1, .1, C('#e0343a')); }
    if (rb === 3) { const wm = wheelM(S.wr * .8, S.wr * .5, 0, '#2a2d36', q); P.append(wm, -hl - .2, ride + .5, 0, Math.PI / 2); }
  }
  if (sk) {
    const x0 = X(S.wu[0]) + Ra, x1 = X(S.wu[1]) - Ra, cx = (x0 + x1) / 2, len = x1 - x0;
    for (const s of [-1, 1]) {
      if (!off) {
        if (sk === 1) P.box(cx, ride - .05, s * hw * .96, len, .07, .09, dark);
        if (sk === 2) { P.box(cx, ride - .07, s * hw * .96, len + .06, .17, .13, body); P.box(cx, ride - .09, s * (hw * .96 + .03), len, .035, .1, dark); }
        if (sk === 3) { P.box(cx, ride - .09, s * (hw + .02), len + .1, .045, .26, dark); P.box(cx, ride - .06, s * hw * .96, len, .12, .1, body); for (const e of [-1, 1]) P.box(cx + e * len * .46, ride - .05, s * (hw + .13), .18, .13, .025, dark); }
      } else {
        if (sk === 1) { P.box(cx, ride - .08, s * (hw + .06), len, .05, .26, steel); P.box(cx, ride - .03, s * (hw + .06), len * .9, .012, .18, dark); }
        if (sk === 2) { tube(P, x0, ride - .06, s * (hw + .08), x1, ride - .06, s * (hw + .08), .06, steel); for (const e of [-.3, .3]) P.box(cx + e * len, ride - .08, s * hw * .98, .08, .08, .18, dark); }
        if (sk === 3) { P.box(cx, ride - .1, s * (hw + .03), len, .24, .2, dark); for (let e = -.35; e <= .36; e += .175) P.box(cx + e * len, ride + .13, s * (hw + .05), .09, .02, .15, steel); }
      }
    }
  }
  /* wheel arch flares follow the arches, the body itself keeps its shape */
  if (kit && !S.bodyLow) for (const w of S.wu) for (const s of [-1, 1]) {
    const zi = s * hw * wf(w) * .9, zo = s * (hw * wf(w) + (kit > 1 ? .13 : .04)), col = kit > 1 ? body : dark;
    const pt = (a, r, z) => [X(w) - Math.cos(a) * r, S.wr + Math.sin(a) * r, z], quad = (a, b, c, d) => { P.quad(a, b, c, d, col); P.quad(d, c, b, a, col); };
    for (let k = 0; k < 10; k++) { const a = .12 + k * .29, b = a + .29; quad(pt(a, Ra - .02, zo), pt(b, Ra - .02, zo), pt(b, Ra + .09, zo), pt(a, Ra + .09, zo)); quad(pt(a, Ra + .09, zo), pt(b, Ra + .09, zo), pt(b, Ra + .11, zi), pt(a, Ra + .11, zi)); }
  }
  if (hood && !S.bodyLow) {
    const u3 = S.cab[3], at = f => u3 + (.96 - u3) * f, xm = X(at(.45)), ym = topAt(at(.45));
    if (hood === 1) { P.box(xm, ym - .02, 0, .7, .13, .6, body); P.box(xm + .35, ym + .02, 0, .02, .07, .5, dark); }
    if (hood === 2) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const x = xm - .28 + k * .17; P.box(x, topAt(x / S.L + .5) - .005, s * hw * .42, .07, .02, .34, dark); }
    if (hood === 3) for (let k = 0; k < 6; k++) { const u = at(.06 + k * .15); P.box(X(u), topAt(u) - .012, 0, (.96 - u3) * .15 * S.L + .02, .022, hw * wf(u) * 1.15, C(k % 2 ? '#191b21' : '#23262e')); }
  }
}
