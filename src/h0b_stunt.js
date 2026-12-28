/* ================= stunt riders + angry passers-by ================= */
const ST = { pool: [], spot: null, ttl: 0, next: 18, cool: 0, puffs: [], pi: 0 }, BUBS = [];
const ANGRY = ['Совсем с ума сошли!', 'Тут люди ходят!', 'Вызову полицию!', 'Езжайте на трассу!', 'Хулиганьё!', 'Глушитель починили бы!', 'Безобразие!', 'Я сейчас позвоню!', 'Опять эти мотоциклисты!', 'Дети же рядом!'];
function makeStunters() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .2 }), wmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 });
  const tank = ['#ff3d81', '#2ee6d6', '#ffb02e', '#8f6bff'], jack = ['#1d2230', '#e6e1d6', '#c8453b', '#2f6db3'], dark = C('#1b1d24'), metal = C('#b9bec8');
  for (let k = 0; k < 4; k++) {
    const root = new THREE.Group(), lean = new THREE.Group(), pit = new THREE.Group(); pit.position.y = .33; lean.add(pit); root.add(lean);
    const F = new Merger(), tk = C(tank[k]), jk = C(jack[k]), skin = C('#d9a47c');
    F.box(.55, .02, 0, .55, .36, .3, dark); F.box(.55, .42, 0, .62, .22, .32, tk); F.box(-.02, .46, 0, .7, .1, .28, dark); F.box(-.42, .44, 0, .46, .16, .26, tk);
    F.box(1.3, -.28, 0, .07, 1.0, .12, metal); F.box(1.12, .6, 0, .08, .06, .72, dark); F.box(1.38, .46, 0, .12, .16, .22, C('#ffe9a8'));
    for (const z of [-.2, .2]) F.box(-.12, -.18, z, .7, .1, .09, metal);
    F.box(.12, .55, 0, .3, .56, .44, jk); mat4.makeScale(.17, .19, .17); mat4.setPosition(.3, 1.28, 0); F.geo(ICO, mat4, C(tank[(k + 2) % 4]));
    for (const z of [-.3, .3]) { F.box(.35, .72, z, .8, .1, .1, jk); F.box(.1, .12, z * .72, .6, .16, .16, C('#2a3040')); F.box(.45, -.24, z * .72, .15, .5, .16, C('#2a3040')); F.box(.52, -.28, z * .72, .3, .1, .2, dark); }
    pit.add(new THREE.Mesh(F.build(), mat));
    const wheel = x => {
      const g = new THREE.Group(); g.position.x = x; const M = new Merger(), a = new THREE.CylinderGeometry(.33, .33, .16, 12), b = new THREE.CylinderGeometry(.2, .2, .18, 8);
      a.rotateX(Math.PI / 2); b.rotateX(Math.PI / 2); mat4.makeTranslation(0, 0, 0); M.geo(a, mat4, dark); M.geo(b, mat4, tk); M.box(0, -.04, 0, .52, .08, .2, metal); a.dispose(); b.dispose();
      g.add(new THREE.Mesh(M.build(), wmat)); pit.add(g); return g;
    };
    const wr = wheel(0), wf = wheel(1.4); root.visible = false; scene.add(root);
    ST.pool.push({ m: root, lean, pit, wr, wf, on: false, th: 0, R: 5, dir: 1, v: 8, mode: 'ride', mt: 2, pitch: 0, roll: 0, ph: 0, x: 0, z: 0, ang: 0, down: 0, spin: 0, fish: 0, smoke: 0 });
  }
  const pm = new THREE.MeshBasicMaterial({ color: '#d8d8dc', transparent: true, opacity: .5, depthWrite: false });
  for (let k = 0; k < 24; k++) { const m = new THREE.Mesh(ICO, pm.clone()); m.visible = false; scene.add(m); ST.puffs.push({ m, t: 0, on: false }); }
  for (let k = 0; k < 3; k++) { const e = document.createElement('div'); e.className = 'bub'; ($('app') || document.body).appendChild(e); BUBS.push({ e, p: null, t: 0 }); }
}
function stuntDust(x, y, z, col) {
  const q = ST.puffs[ST.pi++ % ST.puffs.length]; q.on = true; q.t = 0; q.m.visible = true; q.m.position.set(x + (Math.random() - .5) * .4, y, z + (Math.random() - .5) * .4); q.m.scale.set(.3, .3, .3); q.m.material.color.set(col || '#d8d8dc');
}
function updateStunters(dt, play) {
  if (!ST.pool.length) return;
  ST.cool -= dt;
  if (play && !ST.spot) {
    ST.next -= dt;
    if (ST.next <= 0 && STUNT.length) {
      const list = STUNT.map(s => ({ s, d: Math.hypot(s.x - P.x, s.z - P.z) })).filter(o => !(FR.spot && Math.hypot(FR.spot.x - o.s.x, FR.spot.z - o.s.z) < 30)).sort((a, b) => a.d - b.d);
      const near = list.filter(o => o.d > 50 && o.d < 480), pick = list.length ? (near.length ? near[rand(near.length)] : list[list.length - 1]).s : null;
      if (pick) {
        ST.spot = pick; ST.ttl = 55 + Math.random() * 25; const n = 1 + rand(4);
        for (let k = 0; k < n; k++) { const b = ST.pool[k]; b.on = true; b.m.visible = true; b.R = pick.r0 + k * pick.dr; b.dir = k % 2 ? -1 : 1; b.v = pick.v * (.85 + Math.random() * .3); b.th = Math.random() * 6.28; b.mode = 'ride'; b.mt = 1 + Math.random() * 2; b.pitch = 0; b.down = 0; }
        
      } else ST.next = 20;
    }
  }
  if (ST.spot) {
    ST.ttl -= dt;
    if (ST.ttl < 0 && (!play || Math.hypot(ST.spot.x - P.x, ST.spot.z - P.z) > 110 || ST.ttl < -25)) { for (const b of ST.pool) { b.on = false; b.m.visible = false; } ST.spot = null; ST.next = 30 + Math.random() * 40; }
  }
  const sp = ST.spot;
  for (const b of ST.pool) {
    if (!b.on || !sp) continue;
    if (b.down > 0) { b.down -= dt; b.lean.rotation.x = 1.35 * b.dir; b.pit.rotation.z = 0; b.m.position.y = .15; continue; }
    b.mt -= dt;
    if (b.mt <= 0) {
      if (b.mode === 'ride') { const r = Math.random(); b.mode = r < .4 ? 'wheelie' : r < .65 ? 'fish' : r < .85 ? 'stoppie' : 'ride'; b.mt = b.mode === 'stoppie' ? 1.1 : b.mode === 'ride' ? 1 + Math.random() * 2 : 2 + Math.random() * 1.6; }
      else { b.mode = 'ride'; b.mt = 1.2 + Math.random() * 2.2; }
    }
    const tgt = b.mode === 'wheelie' ? .85 : b.mode === 'stoppie' ? -.32 : 0, vm = b.mode === 'wheelie' ? .85 : b.mode === 'fish' ? .7 : b.mode === 'stoppie' ? .6 : 1;
    b.pitch += (tgt - b.pitch) * Math.min(1, dt * 5); b.ph += dt;
    b.th += b.dir * b.v * vm / b.R * dt;
    b.x = sp.x + Math.cos(b.th) * b.R; b.z = sp.z + Math.sin(b.th) * b.R; b.ang = b.th + b.dir * Math.PI / 2;
    const fishY = b.mode === 'fish' ? Math.sin(T * 7 + b.th) * .5 : 0;
    b.m.position.set(b.x, b.pitch < 0 ? 1.4 * Math.sin(-b.pitch) : 0, b.z); b.m.rotation.y = -(b.ang + fishY);
    b.lean.rotation.x = b.dir * (.42 + (b.mode === 'fish' ? .12 : 0)) * Math.min(1, 7 / b.R + .3) + Math.sin(b.ph * 3) * .02; b.pit.rotation.z = b.pitch;
    b.spin -= b.v * vm / .33 * dt; b.wr.rotation.z = b.spin; b.wf.rotation.z = b.spin;
    b.smoke -= dt; if ((b.mode === 'fish' || (b.mode === 'stoppie' && b.mt > .6)) && b.smoke <= 0) { stuntDust(b.x - Math.cos(b.ang) * .5, .3, b.z - Math.sin(b.ang) * .5); b.smoke = .07; }
    if (play && Math.abs(P.v) > 4 && pointInCar(b.x, b.z, { x: P.x, z: P.z, a: P.a, hl: P.hl, hw: P.hw }, .8)) { b.down = 6; addHeat(.9); cash = Math.max(0, cash - 80); toast('Сбил стантера. Штраф $80', 'bad'); }
  }
  for (const q of ST.puffs) { if (!q.on) continue; q.t += dt; const s = .3 + q.t * 1.8; q.m.scale.set(s, s, s); q.m.position.y += dt * .5; q.m.material.opacity = Math.max(0, .5 - q.t * .6); if (q.t > .85) { q.on = false; q.m.visible = false; } }
  /* passers-by get angry and run off */
  if (sp) {
    for (const p of peds) if (p.down <= 0 && Math.hypot(p.x - sp.x, p.z - sp.z) < 40) p.fl = Math.max(p.fl, 1);
    for (const e of BUBS) if (e.p && (e.t -= dt) <= 0) { e.p = null; e.e.classList.remove('on'); }
    if (play) {
      ST.cool = ST.cool > 0 ? ST.cool : 0;
      if (ST.cool <= 0) {
        const c = peds.filter(p => p.down <= 0 && p.m.visible && Math.hypot(p.x - sp.x, p.z - sp.z) < 60 && Math.hypot(p.x - P.x, p.z - P.z) < 120 && !BUBS.some(e => e.p === p));
        const slot = BUBS.find(e => !e.p);
        if (c.length && slot) { slot.p = c[rand(c.length)]; slot.t = 2.6; slot.e.textContent = ANGRY[rand(ANGRY.length)]; ST.cool = .8 + Math.random() * 1.2; }
      }
    }
  }
  for (const e of BUBS) {
    if (!e.p) continue;
    const v = new THREE.Vector3(e.p.x, 2.3, e.p.z).project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { e.e.classList.remove('on'); continue; }
    e.e.style.left = ((v.x * .5 + .5) * VW()) + 'px'; e.e.style.top = ((-v.y * .5 + .5) * VH()) + 'px'; e.e.classList.add('on');
  }
}
