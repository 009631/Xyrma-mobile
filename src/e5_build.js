
/* ================= build the world ================= */
/* water: the surface is moved and lit by a few crossing swells */
const WAVE = { value: 0 };
function wavy(mat, amp) {
  const A = amp.toFixed(3), S = (amp * 4).toFixed(3);
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = WAVE;
    sh.vertexShader = 'uniform float uT;\nvarying float vWv;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat wa = position.x*.23+uT*1.6, wb = position.z*.31+uT*1.25, wc = (position.x+position.z)*.55+uT*2.4;\nobjectNormal = normalize(vec3(-(.115*cos(wa)+.11*cos(wc))*' + S + ', 1.0, -(.093*cos(wb)+.11*cos(wc))*' + S + '));')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat wv = sin(wa)*.5+sin(wb)*.3+sin(wc)*.2;\ntransformed.y += wv*' + A + ';\nvWv = wv;');
    sh.fragmentShader = 'varying float vWv;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = diffuseColor.rgb*(1.0+vWv*.3) + vec3(.22,.3,.34)*smoothstep(.45,.95,vWv);');
  };
  return mat;
}
const MATS = {}, GROUND = { S: '#4a7a4f', P: '#2f6c3a', L: '#2f6c3a', O: '#9a8f80', D: '#8b909b', C: '#8b909b', Z: '#b9b2a6', M: '#8b909b', I: '#6b6e75', H: '#5e616a', T: '#7a7f8a', B: '#e0c89a', K: '#868992', G: '#868992', Q: '#9a8f80' };
const TTYPES = ['sedan', 'sedan', 'hatch', 'hatch', 'suv', 'van', 'pickup', 'coupe', 'taxi', 'bus', 'muscle', 'sedan', 'hatch', 'suv'];
let beam, ring;
const CHUNKMESH = [];
function flushChunks() {
  for (const k in CHUNKS) for (const key of MKEYS) {
    const M = CHUNKS[k][key]; if (M.size() === 0) continue;
    const m = new THREE.Mesh(M.build(), MATS[key]); m.receiveShadow = key === 'Sd'; scene.add(m);
    m.geometry.computeBoundingSphere(); const bs = m.geometry.boundingSphere; CHUNKMESH.push({ m, x: bs.center.x, z: bs.center.z, r: bs.radius });
  }
}
/* sloped edges around a raised slab, so that kerbs look as soft as they drive */
function bevel(M, x0, z0, x1, z1, y0, y1, w, c) {
  const e = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], o = [[x0 - w, z0 - w], [x1 + w, z0 - w], [x1 + w, z1 + w], [x0 - w, z1 + w]];
  for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; M.quad([o[k][0], y0, o[k][1]], [e[k][0], y1, e[k][1]], [e[n][0], y1, e[n][1]], [o[n][0], y0, o[n][1]], c); }
}
function build() {
  const tex = windowTextures(), plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
  Object.assign(MATS, {
    W: new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.emi, emissive: 0xffffff, emissiveIntensity: 1.1, vertexColors: true, roughness: .65, metalness: .1 }),
    Rf: plain, Sd: plain, Lp: plain, Vg: plain, Rf2: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }),
    Ng: new THREE.MeshBasicMaterial({ vertexColors: true }), Bl: new THREE.MeshBasicMaterial({ vertexColors: true }),
    Mk: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    Sg: new THREE.MeshBasicMaterial({ map: signAtlas(), side: THREE.DoubleSide }),
    Wt: wavy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .15, metalness: .35 }), .1),
    PkP: paintMat, PkG: GLASS[0], PkL: lightMat, Tr: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  });
  buildTerrain();
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    lots[i * N + j] = []; seed(i, j);
    const Z = chunkB(i, j), zn = zoneOf(i, j), bx0 = i * B + HR, bz0 = j * B + HR, cx = bx0 + BS / 2, cz = bz0 + BS / 2;
    if (!'WFR'.includes(zn)) {
    Z.Sd.box(cx, 0, cz, BS, 'GQ'.includes(zn) ? .03 : .3, BS, C(GROUND[zn]));
    if (!'GQ'.includes(zn)) bevel(Z.Sd, bx0, bz0, bx0 + BS, bz0 + BS, .012, .3, .7, C('#8b909b'));
    lamp(Z.Lp, Z.Bl, bx0 + BS * .3, bz0 + 1.2, 0, -1); lamp(Z.Lp, Z.Bl, bx0 + BS * .7, bz0 + BS - 1.2, 0, 1);
    lamp(Z.Lp, Z.Bl, bx0 + 1.2, bz0 + BS * .7, -1, 0); lamp(Z.Lp, Z.Bl, bx0 + BS - 1.2, bz0 + BS * .3, 1, 0);
    if ('DCMOB'.includes(zn) && rnd() > .4) for (const t of [24, 72]) { palm(Z.Vg, bx0 + t, bz0 + 3.2, 7 + rnd() * 3.5, i * 7 + j + t); palm(Z.Vg, bx0 + t + 10, bz0 + BS - 3.2, 7 + rnd() * 3.5, i * 5 + j + t); }
    }
    ZB[zn](Z, i, j, bx0 + 6, bz0 + 6, BS - 12, cx, cz);
  }
  buildWaterworks();
  buildPortYard();
  /* road markings */
  const WH = C('#dcdcdc'), YL = C('#e2b93b'), AV = [3, 6, 9]; let FY = .08;
  const flat = (M, x0, z0, x1, z1, c) => M.quad([x0, FY, z1], [x1, FY, z1], [x1, FY, z0], [x0, FY, z0], c);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const cx = i * B, cz = j * B, M = chunkAt(cx + 20, cz + 20).Mk;
    if (i < N && segKept(0, j, i)) {
      FY = segWater(0, j, i) ? .115 : .08;
      const s0 = cx + HR + 8, s1 = cx + B - HR - 8;
      if (!AV.includes(j)) { flat(M, s0, cz - .35, s1, cz - .1, YL); flat(M, s0, cz + .1, s1, cz + .35, YL); }
      for (const o of [-7.3, 7.3]) for (let x = s0; x < s1 - 4; x += 9) flat(M, x, cz + o - .12, x + 4, cz + o + .12, WH);
      flat(M, s0, cz - HR + .8, s1, cz - HR + 1.05, WH); flat(M, s0, cz + HR - 1.05, s1, cz + HR - .8, WH);
    }
    if (j < N && segKept(1, i, j)) {
      FY = segWater(1, i, j) ? .115 : .08;
      const s0 = cz + HR + 8, s1 = cz + B - HR - 8;
      if (!AV.includes(i)) { flat(M, cx - .35, s0, cx - .1, s1, YL); flat(M, cx + .1, s0, cx + .35, s1, YL); }
      for (const o of [-7.3, 7.3]) for (let z = s0; z < s1 - 4; z += 9) flat(M, cx + o - .12, z, cx + o + .12, z + 4, WH);
      flat(M, cx - HR + .8, s0, cx - HR + 1.05, s1, WH); flat(M, cx + HR - 1.05, s0, cx + HR - .8, s1, WH);
    }
    FY = (kindOf(i - 1, j - 1) === 'W' || kindOf(i, j - 1) === 'W' || kindOf(i - 1, j) === 'W' || kindOf(i, j) === 'W') ? .115 : .08;
    for (let o = -13; o <= 13; o += 2) {
      if (i < N && segKept(0, j, i)) flat(M, cx + HR + 1.5, cz + o - .5, cx + HR + 4.5, cz + o + .5, WH);
      if (i > 0 && segKept(0, j, i - 1)) flat(M, cx - HR - 4.5, cz + o - .5, cx - HR - 1.5, cz + o + .5, WH);
      if (j < N && segKept(1, i, j)) flat(M, cx + o - .5, cz + HR + 1.5, cx + o + .5, cz + HR + 4.5, WH);
      if (j > 0 && segKept(1, i, j - 1)) flat(M, cx + o - .5, cz - HR - 4.5, cx + o + .5, cz - HR - 1.5, WH);
    }
  }
  /* avenue medians with palms */
  seed(77, 11);
  for (const k of AV) for (let m = 0; m < N; m++) {
    const a0 = m * B + HR + 8, a1 = (m + 1) * B - HR - 8, ac = (a0 + a1) / 2, len = a1 - a0, c1 = chunkAt(ac, k * B), c2 = chunkAt(k * B, ac), hk = segKept(0, k, m) && !segWater(0, k, m), vk = segKept(1, k, m) && !segWater(1, k, m);
    const top = (M, x0, z0, x1, z1) => { bevel(M, x0, z0, x1, z1, .012, .18, .6, C('#8b909b')); M.quad([x0, .18, z1], [x1, .18, z1], [x1, .18, z0], [x0, .18, z0], C('#2f6c3a')); };
    if (hk) top(c1.Sd, a0, k * B - .9, a1, k * B + .9);
    if (vk) top(c2.Sd, k * B - .9, a0, k * B + .9, a1);
    for (let t = a0 + 14; t < a1 - 8; t += 26) { if (hk) { palm(c1.Vg, t, k * B, 8.5 + rnd() * 2, t); addStatic({ t: 1, x: t, z: k * B, r: .35 }); } if (vk) { palm(c2.Vg, k * B, t, 8.5 + rnd() * 2, t + 3); addStatic({ t: 1, x: k * B, z: t, r: .35 }); } }
  }
  buildLights();
  buildExtras(); flushChunks();
  /* ground, shore, sea, barrier, mountains */
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(WS + R, WS + R), new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: .95 }));
  asphalt.rotation.x = -Math.PI / 2; asphalt.position.set(WS / 2, 0, WS / 2); asphalt.receiveShadow = true; scene.add(asphalt);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3000), new THREE.MeshStandardMaterial({ color: '#2a3524', roughness: 1 }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(WS / 2, -.05, WS + HR - 1500); scene.add(grass);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(6000, 70), new THREE.MeshStandardMaterial({ color: '#d9bf93', roughness: 1 }));
  sand.rotation.x = -Math.PI / 2; sand.position.set(WS / 2, -.03, WS + HR + 35); scene.add(sand);
  const seaMat = wavy(new THREE.MeshStandardMaterial({ color: '#17426b', roughness: .2, metalness: .2 }), .28), shore = WS + HR + 70;
  const seaPart = (w, d, x, z, sx, sz) => { const g = new THREE.PlaneGeometry(w, d, sx, sz); g.rotateX(-Math.PI / 2); g.translate(x, -.7, z); scene.add(new THREE.Mesh(g, seaMat)); };
  seaPart(WS + 700, 320, WS / 2, shore + 160, 260, 40); seaPart(7000, 2680, WS / 2, shore + 320 + 1340, 70, 27);
  for (const s of [-1, 1]) seaPart((7000 - WS - 700) / 2, 320, WS / 2 + s * ((WS + 700) / 2 + (7000 - WS - 700) / 4), shore + 160, 20, 3);
  const Br = new Merger(), bc = C('#9aa0a8'), L0 = -HR - .8, L1 = WS + HR + .8;
  const mx = (XW + L1) / 2, wx = L1 - XW + 1.4; Br.box(mx, 0, L0, wx, 1.1, 1.2, bc); Br.box(mx, 0, L1, wx, 1.1, 1.2, bc); Br.box(XW - .8, 0, WS / 2, 1.2, 1.1, WS + R + 3, bc); Br.box(L1, 0, WS / 2, 1.2, 1.1, WS + R + 3, bc);
  scene.add(new THREE.Mesh(Br.build(), MATS.Rf));
  for (let k = 0; k < 16; k++) {
    const th = -.15 - k * (Math.PI * 1.15 / 15), r = 1750 + h(k, 3) * 500, hh = 160 + h(k, 4) * 200;
    const m = new THREE.Mesh(new THREE.ConeGeometry(260 + h(k, 5) * 160, hh, 6), new THREE.MeshBasicMaterial({ color: '#4b3a63', fog: false }));
    m.position.set(WS / 2 + Math.cos(th) * r, hh / 2 - 6, WS / 2 + Math.sin(th) * r); scene.add(m); MOUNTS.push(m);
  }
  beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 90, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb02e', transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  ring = new THREE.Mesh(new THREE.TorusGeometry(8, .45, 8, 36), new THREE.MeshBasicMaterial({ color: '#ffb02e', fog: false }));
  ring.rotation.x = Math.PI / 2; beam.visible = ring.visible = false; scene.add(beam, ring);
  /* player, police, traffic, pedestrians */
  rebuildPlayer();
  copBodyGeo = cachedCar('cop', '#eef1f6').k;
  redMat = new THREE.MeshBasicMaterial({ color: '#ff2a44' }); blueMat = new THREE.MeshBasicMaterial({ color: '#2a6bff' });
  copLight = new THREE.PointLight(0xff2a44, 0, 40); scene.add(copLight);
  const skins = ['#f1c9a5', '#d9a47c', '#a9714c', '#7a4a30'], shirts = ['#d9534f', '#4f8fd9', '#e6c04a', '#5cb88a', '#9b6bd1', '#eeeeee', '#2f3b52', '#ff8a4c'], pants = ['#2a3040', '#3d4558', '#5a4a3a', '#1c1f28'], pedGeos = [], pedLooks = [];
  for (let k = 0; k < 10; k++) {
    const look = [shirts[rand(shirts.length)], pants[rand(4)], ['#1c1612', '#5a3a22', '#c9a35a', '#2a2a2a'][rand(4)]], hair = look[2];
    const M = new Merger(), sk = C('#d9a47c'), sh = C(look[0]), pt = C(look[1]);
    for (const zz of [-.11, .11]) M.box(0, 0, zz, .17, .8, .2, pt);
    M.box(0, .8, 0, .26, .65, .46, sh); for (const zz of [-.3, .3]) M.box(0, .86, zz, .13, .58, .13, sh);
    mat4.makeScale(.15, .17, .15); mat4.setPosition(0, 1.62, 0); M.geo(ICO, mat4, sk);
    mat4.makeScale(.16, .1, .16); mat4.setPosition(0, 1.74, 0); M.geo(ICO, mat4, C(hair));
    pedLooks.push(look); pedGeos.push(M.build());
  }
  const pedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
  for (let k = 0; k < 130; k++) {
    const m = new THREE.Mesh(pedGeos[rand(pedGeos.length)], pedMat); scene.add(m);
    const ub = randUrban(), p = { i: ub[0], j: ub[1], t: Math.random(), dir: Math.random() < .5 ? 1 : -1, sp: 1.4 + Math.random() * .9, fl: 0, down: 0, x: 0, z: 0, ang: 0, ph: Math.random() * 6, m, look: pedLooks[pedGeos.indexOf(m.geometry)] || pedLooks[0] };
    peds.push(p); pedPlace(p);
  }
  makeRunners(); makeStunters(); makeOffroad(); makeWeather(); finishInteriors(); makeAllies(); makeRace();
  initFx(); initFleet();
  for (let n = 0; n < 34; n++) newTraffic(25, 420);
  for (let n = 0; n < TRAFFIC_N - 34; n++) newTraffic(120, 700);
}
