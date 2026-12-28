/* ================= off-road freeriders: enduro bikes and mountain bikes on the hill trails ================= */
const ER = { pool: [], loop: null, ttl: 0, next: 28 };
function makeOffroad() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .15 }), wmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
  const dark = C('#1b1d24'), metal = C('#b9bec8'), plate = C('#f2f2f2');
  const bodyCols = ['#ff7a1a', '#2ee6d6', '#ffd23a', '#e6e1d6', '#ff3d81', '#4ade80'], jerseys = ['#1d2230', '#e6e1d6', '#c8453b', '#2f6db3', '#ffd23a', '#8f6bff'];
  for (let k = 0; k < 6; k++) {
    const moto = k < 3, col = C(bodyCols[k]), jk = C(jerseys[(k + 2) % 6]), pants = C('#2a3040'), skin = C('#d9a47c'), hel = C(bodyCols[(k + 3) % 6]);
    const root = new THREE.Group(), lean = new THREE.Group(), pit = new THREE.Group(); const wr_ = moto ? .38 : .34; pit.position.y = wr_; lean.add(pit); root.add(lean);
    const F = new Merger(), fx = moto ? 1.45 : 1.08;
    if (moto) {
      F.box(.55, -.05, 0, .5, .42, .26, dark); F.box(.55, .42, 0, .55, .2, .27, col); F.box(.0, .5, 0, .9, .1, .24, dark); F.box(-.58, .56, 0, .5, .06, .22, col);
      F.box(1.38, -.34, 0, .07, 1.2, .12, metal); F.box(1.5, .56, 0, .45, .05, .2, col); F.box(1.15, .88, 0, .08, .06, .82, dark); F.box(1.5, .76, 0, .03, .3, .28, plate);
      F.box(-.1, .22, .2, .9, .08, .08, metal);
      for (const z of [-.18, .18]) { F.box(.12, .08, z, .2, .78, .15, pants); F.box(.28, .86, z * 1.6, .7, .1, .1, jk); }
      F.box(.3, .85, 0, .3, .55, .42, jk); mat4.makeScale(.17, .19, .17); mat4.setPosition(.55, 1.55, 0); F.geo(ICO, mat4, hel); F.box(.7, 1.5, 0, .1, .08, .26, dark);
    } else {
      F.box(.5, .6, 0, .85, .04, .04, col); F.box(.22, .1, 0, .04, .55, .04, col); F.box(.5, .15, 0, .8, .04, .04, col); F.box(1.04, -.26, 0, .04, .84, .04, dark);
      F.box(.95, .76, 0, .04, .04, .62, dark); F.box(.12, .76, 0, .22, .05, .1, dark);
      for (const z of [-.11, .11]) { F.box(.22, .62, z, .42, .12, .12, pants); F.box(.38, .12, z, .11, .5, .11, pants); F.box(.32, .06, z, .2, .06, .1, dark); F.box(.7, .82, z * 1.8, .4, .08, .08, jk); }
      F.box(.36, .86, 0, .22, .5, .34, jk); mat4.makeScale(.15, .17, .15); mat4.setPosition(.62, 1.46, 0); F.geo(ICO, mat4, skin); mat4.makeScale(.17, .1, .17); mat4.setPosition(.62, 1.56, 0); F.geo(ICO, mat4, hel);
    }
    pit.add(new THREE.Mesh(F.build(), mat));
    const wheel = x => {
      const g = new THREE.Group(); g.position.x = x; const M = new Merger(), a = new THREE.CylinderGeometry(wr_, wr_, moto ? .15 : .07, 12), b = new THREE.CylinderGeometry(wr_ * .62, wr_ * .62, moto ? .17 : .09, 8);
      a.rotateX(Math.PI / 2); b.rotateX(Math.PI / 2); mat4.makeTranslation(0, 0, 0); M.geo(a, mat4, dark); M.geo(b, mat4, moto ? col : C('#cfd3dc')); M.box(0, -.03, 0, wr_ * 1.3, .06, .08, metal); a.dispose(); b.dispose();
      g.add(new THREE.Mesh(M.build(), wmat)); pit.add(g); return g;
    };
    const wr = wheel(0), wf = wheel(fx); root.visible = false; scene.add(root);
    ER.pool.push({ m: root, lean, pit, wr, wf, moto, on: false, s: 0, v: 8, hd: 0, ph: 0, x: 0, z: 0, y: 0, gv: 0, vy: 0, air: false, airT: 0, airD: 1, trick: 0, pitch: 0, roll: 0, down: 0, dust: 0, rev: .5, ps: 0 });
  }
}
function updateEnduroAudio() {
  let best = null, bd = 1e9;
  for (const r of ER.pool) if (r.on && r.moto && !r.down) { const d = Math.hypot(r.x - P.x, r.z - P.z); if (d < bd) { bd = d; best = r; } }
  return best ? { d: bd, x: best.x, z: best.z, rev: clamp(.4 + best.v / 22 + (best.air ? .35 : 0), 0, 1) } : null;
}
function updateEnduro(dt, play) {
  if (!ER.pool.length) return;
  if (play && !ER.loop) {
    ER.next -= dt;
    if (ER.next <= 0 && LOOPS.length) {
      const list = LOOPS.map(L => ({ L, d: Math.hypot(L.cx - P.x, L.cz - P.z) })).sort((a, b) => a.d - b.d), near = list.filter(o => o.d < 900), L = (near.length ? near[rand(near.length)] : list[0]).L;
      ER.loop = L; ER.ttl = 75 + Math.random() * 40; const n = 3 + rand(4), off = Math.random() * L.len;
      for (let k = 0; k < n; k++) { const r = ER.pool[k]; r.on = true; r.m.visible = true; r.s = off + k * 22; r.v = r.moto ? 11 : 6.5; r.down = 0; r.air = false; r.vy = 0; r.gv = 0; const p = loopAt(L, r.s); r.hd = p.hd; r.x = p.x; r.z = p.z; r.y = groundY(p.x, p.z); r.ps = r.s; }
      
    }
  }
  if (ER.loop) {
    ER.ttl -= dt; const L = ER.loop;
    if (ER.ttl < 0 && (!play || Math.hypot(L.cx - P.x, L.cz - P.z) > 650 || ER.ttl < -30)) { for (const r of ER.pool) { r.on = false; r.m.visible = false; } ER.loop = null; ER.next = 45 + Math.random() * 45; return; }
    for (const r of ER.pool) {
      if (!r.on) continue;
      if (r.down > 0) { r.down -= dt; r.lean.rotation.x = 1.35; r.m.position.set(r.x, r.y + .1, r.z); continue; }
      const here = loopAt(L, r.s), ahead = loopAt(L, r.s + 7), dh = angDiff(here.hd, ahead.hd), curv = Math.abs(dh) / 7;
      const g1 = groundY(ahead.x, ahead.z), g0 = groundY(here.x, here.z), sl = (g1 - g0) / 7, base = r.moto ? 14.5 : 8.2;
      const vt = base * (1 - clamp(sl * 1.1, -.35, .6)) / (1 + curv * 16); r.v += (vt - r.v) * Math.min(1, dt * 1.4);
      const prev = r.s; r.s += r.v * dt;
      for (const J of JUMPS) if (J.loop === L.id) { const js = L.cum[J.idx % L.cum.length]; if (!r.air && ((prev < js && r.s >= js) || (prev < js - L.len && r.s >= js - L.len))) { r.air = true; r.vy = Math.max(r.gv, (r.moto ? 5 : 4) + r.v * .22); r.airT = 0; r.airD = 2 * r.vy / 22; r.trick = r.moto ? [0, 1.1, -1.1, 1.6][rand(4)] : [0, 0, .9][rand(3)]; } }
      const p = loopAt(L, r.s), gc = groundY(p.x, p.z), yaw = angDiff(r.hd, p.hd) / Math.max(dt, .001);
      r.hd += angDiff(r.hd, p.hd) * Math.min(1, dt * 10); r.x = p.x; r.z = p.z;
      if (!r.air) {
        const pred = r.y + r.gv * dt - 10 * dt * dt;
        if (r.gv > 1.8 && pred > gc + .1) { r.air = true; r.vy = r.gv; r.airT = 0; r.airD = 2 * r.vy / 22; r.trick = 0; } else { r.gv = (gc - r.y) / Math.max(dt, .001); r.y = gc; }
      }
      if (r.air) { r.vy -= 22 * dt; r.y += r.vy * dt; r.airT += dt; if (r.y <= gc) { r.y = gc; r.air = false; r.gv = 0; r.vy = 0; r.trick = 0; } }
      const tp = r.air ? Math.atan2(r.vy, Math.max(6, r.v)) * .8 : Math.atan(sl), tr = clamp(yaw * r.v * .045, -.65, .65);
      r.pitch += (tp - r.pitch) * Math.min(1, dt * 8); r.roll += (tr - r.roll) * Math.min(1, dt * 7);
      const trick = r.air ? r.trick * Math.sin(Math.PI * clamp(r.airT / Math.max(.2, r.airD), 0, 1)) : 0;
      r.m.position.set(r.x, r.y, r.z); r.m.rotation.y = -r.hd; r.lean.rotation.x = r.roll + trick; r.pit.rotation.z = r.pitch;
      r.ph -= r.v * dt / .36; r.wr.rotation.z = r.ph; r.wf.rotation.z = r.ph;
      r.dust -= dt; if (r.moto && !r.air && r.dust <= 0 && r.v > 6) { puff(r.x - Math.cos(r.hd) * .6, r.y + .25, r.z - Math.sin(r.hd) * .6, '#a88a62'); r.dust = .09; }
      if (play && r.y < groundY(r.x, r.z) + 3 && Math.abs(P.v) > 4 && Math.abs(P.y - r.y) < 2.5 && pointInCar(r.x, r.z, { x: P.x, z: P.z, a: P.a, hl: P.hl, hw: P.hw }, .8)) { r.down = 6; addHeat(.6); cash = Math.max(0, cash - 70); toast('Сбил райдера. Штраф $70', 'bad'); }
      const near = Math.hypot(r.x - P.x, r.z - P.z) < 560; r.m.visible = near;
    }
  }
}
