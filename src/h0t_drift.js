/* ================= drift show: tyre smoke, black marks on the road and a drift score ================= */
const DFX = { smoke: [], si: 0, marks: null, mi: 0, last: null, t: 0, pts: 0, mult: 1, held: 0, idle: 0, el: null, end: 0 };
const MARKS = 500;
function driftFxInit() {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 48; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#e9e7ee', transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false; scene.add(m); DFX.smoke.push({ m, t: 0, life: 1, vx: 0, vz: 0 });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MARKS * 18), 3));
  const marks = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#0b0b0e', transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  marks.frustumCulled = false; scene.add(marks); DFX.marks = marks;
  const el = document.createElement('div'); el.id = 'driftpts'; el.hidden = true; document.body.appendChild(el); DFX.el = el;
}
/* one short piece of rubber on the road between two positions of a rear wheel */
function skidMark(a, b) {
  const p = DFX.marks.geometry.attributes.position, A = p.array, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, ox = -dz / l * .13, oz = dx / l * .13, o = DFX.mi * 18;
  const q = [a[0] - ox, a[1], a[2] - oz, a[0] + ox, a[1], a[2] + oz, b[0] + ox, b[1], b[2] + oz, a[0] - ox, a[1], a[2] - oz, b[0] + ox, b[1], b[2] + oz, b[0] - ox, b[1], b[2] - oz];
  for (let i = 0; i < 18; i++) A[o + i] = q[i];
  DFX.mi = (DFX.mi + 1) % MARKS; p.needsUpdate = true;
}
function tyreSmoke(x, y, z, k) {
  const s = DFX.smoke[DFX.si++ % DFX.smoke.length];
  s.life = s.t = .7 + Math.random() * .5; s.k = k; s.vx = (Math.random() - .5) * 2; s.vz = (Math.random() - .5) * 2; s.m.visible = true; s.m.position.set(x, y + .25, z);
}
/* the run is lost on a crash */
function driftCrash() { if (DFX.pts > 50) { DFX.el.innerHTML = '<b>Дрифт сорван</b>'; DFX.el.className = 'bad'; DFX.el.hidden = false; DFX.end = 1.4; } DFX.pts = 0; DFX.mult = 1; DFX.held = 0; }
function driftFx(dt) {
  if (!DFX.marks) driftFxInit();
  const V = Math.hypot(P.v, P.vl || 0), ang = Math.abs(Math.atan2(P.vl || 0, Math.abs(P.v))), on = !FOOT.on && DR.on && !P.air && V > 6 && ang > .2;
  for (const s of DFX.smoke) {
    if (s.t <= 0) continue;
    s.t -= dt; const age = 1 - Math.max(0, s.t) / s.life, size = .35 + age * 1.5 * s.k;
    s.m.position.set(s.m.position.x + s.vx * dt, s.m.position.y + (.5 + age) * dt, s.m.position.z + s.vz * dt);
    s.m.scale.set(size, size * .7, size); s.m.material.opacity = .34 * s.k * (1 - age); if (s.t <= 0) s.m.visible = false;
  }
  if (on) {
    const fx = Math.cos(P.a), fz = Math.sin(P.a), k = clamp(ang / .8, .4, 1), now = [-1, 1].map(side => { const x = P.x - fx * P.hl * .62 - fz * P.hw * .8 * side, z = P.z - fz * P.hl * .62 + fx * P.hw * .8 * side; return [x, PARK.on ? P.y + .06 : groundY(x, z) + curbY(x, z) + .06, z]; });
    if (DFX.last && Math.hypot(now[0][0] - DFX.last[0][0], now[0][2] - DFX.last[0][2]) < 6) { skidMark(DFX.last[0], now[0]); skidMark(DFX.last[1], now[1]); }
    DFX.last = now; DFX.t -= dt;
    if (DFX.t <= 0) { DFX.t = .05; for (const w of now) tyreSmoke(w[0], w[1], w[2], k); }
  } else DFX.last = null;
  /* score: speed times angle, the multiplier grows while the slide is kept up (a change of direction keeps it) */
  if (on) { DFX.idle = 0; DFX.end = 0; DFX.held += dt; DFX.mult = Math.min(5, 1 + Math.floor(DFX.held / 3)); DFX.pts += V * ang * 6 * DFX.mult * dt; DFX.el.className = ''; DFX.el.hidden = false; DFX.el.innerHTML = '<b>' + Math.round(DFX.pts) + '</b><span>×' + DFX.mult + ' · ' + Math.round(ang * 57.3) + '°</span>'; }
  else if (DFX.pts > 0) {
    DFX.idle += dt;
    if (DFX.idle > 1.2) {
      const n = Math.round(DFX.pts), best = SAVE.driftBest || 0;
      if (n >= 100) { if (n > best) { SAVE.driftBest = n; saveGame(); } DFX.el.className = 'done'; DFX.el.innerHTML = '<b>' + n + '</b><span>' + (n > best ? 'новый рекорд' : 'рекорд ' + best) + '</span>'; DFX.end = 2; } else DFX.el.hidden = true;
      DFX.pts = 0; DFX.mult = 1; DFX.held = 0;
    }
  } else if (DFX.end > 0) { DFX.end -= dt; if (DFX.end <= 0) DFX.el.hidden = true; }
  else DFX.el.hidden = true;
}
