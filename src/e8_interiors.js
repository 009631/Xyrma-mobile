/* ================= drive-in interiors (rooms, doors, roof that lifts when you are inside) =================
   АНАЛОГ: интерьеров в игре не было, поэтому сделаны два здания, в которые можно заехать, чтобы работал поэтажный план. */
const INTERIORS = [];
/* local plan: 80 x 60 m, x east, z south; doors are gaps in the wall list */
const IN_WALLS = [[-40, -30, -7, -30], [7, -30, 40, -30], [-40, 30, -7, 30], [7, 30, 40, 30], [-40, -30, -40, 30], [40, -30, 40, 30],
  [-10, -30, -10, -21], [-10, -9, -10, 9], [-10, 21, -10, 30], [10, -30, 10, -21], [10, -9, 10, 9], [10, 21, 10, 30], [-40, 0, -10, 0], [10, 0, 40, 0]];
const IN_PLANS = {
  Q: { name: 'Крытый рынок «Лагуна»', sign: 3, wall: '#e3c9a8', roof: '#7a4a3c', floor: '#8a7f6e',
    rooms: [['Ряды', -10, -30, 10, 30], ['Пекарня', -40, -30, -10, 0], ['Овощи', -40, 0, -10, 30], ['Контора', 10, -30, 40, 0], ['Кладовая', 10, 0, 40, 30]],
    points: [['stash', 25, -15]] }
};
/* every atelier is its own building: the workshop takes the two lower storeys, offices or flats stand above */
const ATELIERS = [
  { name: 'Бриз', floors: 6, w: 46, d: 34, wall: '#ffffff', up: '#7c8296', trim: '#ff3d9a', floor: '#4a4f5c', top: 'deck' },
  { name: 'Север', floors: 1, w: 40, d: 30, wall: '#ffb98a', up: '#b4664a', trim: '#ffd23a', floor: '#6a625a', top: 'wheel' },
  { name: 'Форсаж', floors: 2, w: 54, d: 38, wall: '#ffe59a', up: '#8d8f94', trim: '#ffb02e', floor: '#55585e', top: 'saw' },
  { name: 'Залив', floors: 11, w: 38, d: 32, wall: '#a8ecff', up: '#7fc4d8', trim: '#2ee6d6', floor: '#3d5566', top: 'spire' },
  { name: 'Неон', floors: 8, w: 42, d: 32, wall: '#d6b4ff', up: '#6b5590', trim: '#b04dff', floor: '#3a3150', top: 'ribs' }
];
let atelierN = 0, atelierTex = null;
/* painted corrugated steel for the walls and the big name board */
function atelierSign(name) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const h = c.getContext('2d');
  h.fillStyle = '#10121c'; h.fillRect(0, 0, 1024, 192);
  for (let x = 0; x < 1024; x += 32) for (const y of [0, 176]) { h.fillStyle = '#fff'; h.fillRect(x, y + (x % 64 ? 8 : 0), 32, 8); }
  h.textAlign = 'center'; h.textBaseline = 'middle'; h.font = 'italic 800 84px "Exo 2",Arial,sans-serif'; h.shadowColor = '#ff2e8a'; h.shadowBlur = 24; h.fillStyle = '#fff'; h.fillText('ТЮНИНГ · ' + name.toUpperCase(), 512, 98, 970);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: t });
}
function atelierTextures() {
  if (atelierTex) return atelierTex;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const [a, g] = mk(512, 256);
  for (let x = 0; x < 512; x += 16) { g.fillStyle = '#262a36'; g.fillRect(x, 0, 16, 256); g.fillStyle = '#353b4b'; g.fillRect(x + 3, 0, 5, 256); g.fillStyle = '#171a22'; g.fillRect(x + 13, 0, 3, 256); }
  const band = (y, h, col, lean) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, y); g.lineTo(512, y - lean); g.lineTo(512, y - lean + h); g.lineTo(0, y + h); g.fill(); };
  band(132, 30, '#ff2e8a', 0); band(168, 10, '#19d8f0', 0); band(184, 4, '#ffffff', 0);
  for (let x = -40; x < 552; x += 40) { g.fillStyle = '#ffc61a'; g.beginPath(); g.moveTo(x, 256); g.lineTo(x + 20, 256); g.lineTo(x + 50, 222); g.lineTo(x + 30, 222); g.fill(); }
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 800 58px "Exo 2",Arial,sans-serif'; g.fillText('XYRMA TUNING', 256, 72);
  const wall = new THREE.CanvasTexture(a); wall.wrapS = THREE.RepeatWrapping; wall.anisotropy = 4;
  atelierTex = { wall: new THREE.MeshStandardMaterial({ map: wall, emissiveMap: wall, emissive: '#ffffff', emissiveIntensity: .22, vertexColors: true, roughness: .6, metalness: .2 }) };
  return atelierTex;
}
function texturedWall(M, x, z, w, hh, d, tint, y0) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y = y0 === undefined ? .05 : y0, t = y + hh, white = C(tint || '#ffffff');
  const face = (ax, az, bx, bz, at) => { const len = Math.hypot(bx - ax, bz - az), u = at / 20; M.quad([ax, y, az], [bx, y, bz], [bx, t, bz], [ax, t, az], white, [u, 0], [u + len / 20, 0], [u + len / 20, 1], [u, 1]); };
  face(x0, z1, x1, z1, x0); face(x1, z0, x0, z0, -x1); face(x1, z1, x1, z0, -z1); face(x0, z0, x0, z1, z0);
  M.quad([x0, t, z1], [x1, t, z1], [x1, t, z0], [x0, t, z0], C('#8a8f9c'), [0, .99], [.01, .99], [.01, 1], [0, 1]);
}
const ATELIER_H = 7.6;   // the workshop hall is two storeys tall
function buildAtelier(Z, cx, cz, A) {
  const W = new Merger(), Rf = new Merger(), U = new Merger(), Gl = new Merger(), walls = [], hw = A.w / 2, hd = A.d / 2, door = 9, H = ATELIER_H, trim = C(A.trim), steel = C('#2a2d36');
  const wall = (x0, z0, x1, z1) => {
    const x = cx + (x0 + x1) / 2, z = cz + (z0 + z1) / 2, w = x0 === x1 ? .7 : x1 - x0, d = z0 === z1 ? .7 : z1 - z0;
    texturedWall(W, x, z, w, H, d, A.wall); boxStatic(x, z, w, d); walls.push([cx + x0, cz + z0, cx + x1, cz + z1]);
  };
  wall(-hw, -hd, hw, -hd); wall(-hw, -hd, -hw, hd); wall(hw, -hd, hw, hd); wall(-hw, hd, -door, hd); wall(door, hd, hw, hd);
  Z.Sd.box(cx, .02, cz, A.w, .05, A.d, C(A.floor));
  /* the apron in front of the door, with parking bays beside it */
  Z.Sd.box(cx, .31, cz + hd + 14, door * 2, .02, 28, C('#3a3e48'));
  for (const x of [-door, door]) Z.Sd.box(cx + x, .33, cz + hd + 14, .3, .02, 28, trim);
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) Z.Sd.box(cx + s * (door + 8), .32, cz + hd + 4 + k * 5, 12, .02, .25, C('#e9ecf2'));
  /* service bays: two lifts, tool benches, stacks of tyres */
  for (const s of [-1, 1]) {
    const x = cx + s * (hw - 7); for (const e of [-1.7, 1.7]) Z.Rf.box(x + e, .05, cz - 4, .35, 2.4, .35, trim);
    Z.Sd.box(x, .06, cz - 4, 4.6, .05, 7, C('#1b1d24'));
    Z.Rf.box(cx + s * (hw - 1.6), .05, cz + 5, 1.8, 1.1, 9, C(s < 0 ? '#c8453b' : '#2f6db3')); boxStatic(cx + s * (hw - 1.6), cz + 5, 1.8, 9);
    for (let k = 0; k < 3; k++) { for (let n = 0; n < 3 - (k % 2); n++) cyl(Z.Rf, cx + s * (hw - 2.2), .05 + n * .42, cz - hd + 2.2 + k * 1.7, .7, .4, C('#14151a'), true); addStatic({ t: 1, x: cx + s * (hw - 2.2), z: cz - hd + 2.2 + k * 1.7, r: .75 }); }
  }
  /* first-floor gallery along the back wall, with the office windows lit */
  W.box(cx, 4.3, cz - hd + 2.6, A.w - 1, .25, 4.4, steel);
  W.box(cx, 5.35, cz - hd + 4.7, A.w - 1, .12, .12, trim);
  for (let x = -hw + 3; x <= hw - 3; x += 4) { W.box(cx + x, 4.55, cz - hd + 4.7, .12, .85, .12, steel); Gl.box(cx + x, 5.2, cz - hd + .45, 2.4, 1.5, .1, C('#ffe2a8')); }
  /* neon frame round the door and a lintel above it */
  for (const x of [-door - .1, door + .1]) Gl.box(cx + x, .05, cz + hd + .45, .35, 6.2, .25, trim);
  Gl.box(cx, 6.2, cz + hd + .45, door * 2 + .55, .3, .25, trim);
  texturedWall(W, cx, cz + hd, door * 2, H - 6.2, .7, A.wall, 6.25);
  /* everything above the hall is hidden while the player is inside */
  Rf.box(cx, H + .05, cz, A.w + .8, .45, A.d + .8, steel);
  const top = H + .5, rise = A.floors * 3.6;
  addBuilding(U, Rf, cx, cz, A.w - 2, A.d - 2, top, rise, C(A.up), A.floors * 3, A.w);
  const roof = top + rise;
  for (let f = 0; f <= A.floors; f += Math.max(1, Math.ceil(A.floors / 4))) Rf.box(cx, top + f * 3.6 - .15, cz, A.w - 1.4, .3, A.d - 1.4, trim);
  if (A.top === 'wheel') {
    const put = (g, y, col) => { mat4.makeTranslation(cx, y, cz); Rf.geo(g, mat4, C(col)); g.dispose(); };
    put(new THREE.TorusGeometry(4.2, 1.6, 10, 26), roof + 5.8, '#15161b'); put(new THREE.TorusGeometry(2.8, .35, 6, 26), roof + 5.8, A.trim);
    for (const a of [0, 1.047, 2.094]) { const g = new THREE.BoxGeometry(.6, 5.6, .8); mat4.makeRotationZ(a); mat4.setPosition(cx, roof + 5.8, cz); Rf.geo(g, mat4, C('#d9dde6')); g.dispose(); }
  } else if (A.top === 'saw') for (let x = -hw + 6; x < hw - 4; x += 9) { for (let k = 0; k < 3; k++) Rf.box(cx + x + k * 1.6, roof + k * .9, cz, 6 - k * 2, .9, A.d - 4, C(k === 2 ? A.trim : '#6a7078')); }
  else if (A.top === 'spire') { Rf.box(cx, roof, cz, A.w * .5, 4, A.d * .5, C(A.up)); Rf.box(cx, roof + 4, cz, .5, 12, .5, C('#c9ced8')); Z.Ng.box(cx, roof + 16, cz, .9, .9, .9, C('#ff3030')); }
  else if (A.top === 'ribs') for (const x of [-hw + 1, -hw / 3, hw / 3, hw - 1]) for (const s of [-1, 1]) Rf.box(cx + x, top, cz + s * (hd - .8), .5, rise + 1.5, .5, trim);
  else { Rf.box(cx - 8, roof, cz, 12, 3, 10, C('#4b4e59')); Rf.box(cx + 10, roof + 2.6, cz, 18, .7, 5, C('#e8343f')); for (const s of [-1, 1]) Rf.box(cx + 10 + s * 8, roof, cz, .8, 2.8, 3, steel); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(28, A.w - 6), 3.4), atelierSign(A.name)); sign.position.set(cx, H + 1.9, cz + hd + .5);
  INTERIORS.push({
    cx, cz, hw, hd, name: 'Тюнинг-ателье «' + A.name + '»', tune: true, W, Rf, U, Gl, wm: null, rm: null, walls, signs: [sign],
    rooms: [['Въезд', -door, -hd, door, hd], ['Подъёмник', -hw, -hd, -door, hd], ['Покраска', door, -hd, hw, hd]].map(r => ({ name: r[0], x0: cx + r[1], z0: cz + r[2], x1: cx + r[3], z1: cz + r[4] })),
    points: [{ type: 'repair', x: cx - hw + 7, z: cz + 8, cd: 0 }],
    doors: [{ x: cx, z: cz + hd, nz: 1 }]
  });
  Z.Ng.box(cx - hw + 7, .08, cz + 8, 5, .04, 5, C('#35e0a1'));
}
function buildInterior(Z, cx, cz, P_) {
  const W = new Merger(), Rf = new Merger(), wc = C(P_.wall), walls = [];
  for (const [x0, z0, x1, z1] of IN_WALLS) {
    const x = cx + (x0 + x1) / 2, z = cz + (z0 + z1) / 2, w = x0 === x1 ? .6 : x1 - x0, d = z0 === z1 ? .6 : z1 - z0;
    W.box(x, .05, z, w, 4.2, d, wc); boxStatic(x, z, w, d); walls.push([cx + x0, cz + z0, cx + x1, cz + z1]);
  }
  Z.Sd.box(cx, .02, cz, 80, .05, 60, C(P_.floor));
  for (const lx of [-10, 10]) Z.Sd.box(cx + lx * .96, .03, cz, .25, .05, 58, C('#ffb02e'));
  Rf.box(cx, 4.25, cz, 81, .35, 61, C(P_.roof));
  for (let k = -2; k <= 2; k++) Rf.box(cx + k * 14, 4.6, cz, 4, .25, 40, C('#9fb6cf'));
  /* furniture along the outer walls */
  for (let k = 0; k < 4; k++) for (const sx of [-1, 1]) {
    const x = cx + sx * 37.5, z = cz - 24 + k * 16; Z.Rf.box(x, .05, z, 2.4, 1.6, 8, C(pickR(['#c8453b', '#2f6db3', '#e0a21d', '#2e8b57', '#7a3fb0']))); boxStatic(x, z, 2.4, 8);
  }
  for (const [type, px, pz] of P_.points) Z.Ng.box(cx + px, .08, cz + pz, 5, .04, 5, C(type === 'repair' ? '#35e0a1' : '#ffd23a'));
  signQ(Z, cx, 4.6, cz + 30.4, 18, 3, 0, P_.sign); signQ(Z, cx, 4.6, cz - 30.4, 18, 3, 1, P_.sign);
  Z.Rf.box(cx, 4.2, cz + 30, 15, .5, .7, C('#2a2d36')); Z.Rf.box(cx, 4.2, cz - 30, 15, .5, .7, C('#2a2d36'));
  INTERIORS.push({
    cx, cz, hw: 40, hd: 30, name: P_.name, tune: false, W, Rf, U: null, wm: null, rm: null, walls, signs: [],
    rooms: P_.rooms.map(r => ({ name: r[0], x0: cx + r[1], z0: cz + r[2], x1: cx + r[3], z1: cz + r[4] })),
    points: P_.points.map(p => ({ type: p[0], x: cx + p[1], z: cz + p[2], cd: 0 })),
    doors: [{ x: cx, z: cz + 30, nz: 1 }, { x: cx, z: cz - 30, nz: -1 }]
  });
}
ZB.G = (Z, i, j, X0, Z0, IS, cx, cz) => buildAtelier(Z, cx, cz, ATELIERS[atelierN++ % ATELIERS.length]);
ZB.Q = (Z, i, j, X0, Z0, IS, cx, cz) => buildInterior(Z, cx, cz, IN_PLANS.Q);
function finishInteriors() {
  for (const q of INTERIORS) { q.wm = new THREE.Mesh(q.W.build(), q.tune ? atelierTextures().wall : MATS.Rf); if (q.Gl) q.wm.add(new THREE.Mesh(q.Gl.build(), MATS.Ng)); for (const m of q.signs) scene.add(m); q.rm = new THREE.Mesh(q.Rf.build(), MATS.Rf); if (q.U) q.rm.add(new THREE.Mesh(q.U.build(), MATS.W)); q.wm.receiveShadow = true; scene.add(q.wm); scene.add(q.rm); }
}
const insideOf = (x, z) => INTERIORS.find(q => Math.abs(x - q.cx) < q.hw && Math.abs(z - q.cz) < q.hd) || null;
function updateInteriors(dt, play) {
  const cur = insideOf(P.x, P.z);
  for (const q of INTERIORS) {
    if (!q.wm) continue;
    q.rm.visible = q !== cur; q.wm.scale.y = q === cur ? .34 : 1; for (const m of q.signs) m.visible = q !== cur;
    for (const p of q.points) {
      p.cd = Math.max(0, p.cd - dt);
      if (!play || p.cd > 0 || Math.hypot(P.x - p.x, P.z - p.z) > 4.5) continue;
      if (p.type === 'repair' && !FOOT.on && Math.abs(P.v) < 3 && P.hp < P.hpMax - 1) {
        p.cd = 6; if (cash >= 50) { cash -= 50; P.hp = P.hpMax; toast('Машина отремонтирована −$50', 'good'); saveGame(); } else toast('На ремонт нужно $50', 'bad');
      } else if (p.type === 'stash') { p.cd = 90; cash += 150; toast('Тайник: +$150', 'good'); saveGame(); if (Math.random() < .5) startGang(); }
    }
  }
  return cur;
}
