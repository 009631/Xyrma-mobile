/* ================= crashes: momentum, sliding cars, dents and wear ================= */
const MASS = { bus: 4, monster: 3, van: 2, pickup: 1.7, suv: 1.6, muscle: 1.3 };
const massOf = id => MASS[(carDef(id) || {}).type] || MASS[id] || 1.15;
const WEAR = { dented: false, smoke: 0, pull: 0 };
/* bend the body around a point of impact (world coordinates); n points into the car */
function dentCar(root, car, px, pz, nx, nz, power) {
  if (!root) return;
  const ca = Math.cos(car.a), sa = Math.sin(car.a), dx = px - car.x, dz = pz - car.z;
  const lx = dx * ca + dz * sa, lz = -dx * sa + dz * ca, ix = nx * ca + nz * sa, iz = -nx * sa + nz * ca;
  const R = .9 + Math.min(.6, power / 40), depth = Math.min(.34, .05 + power / 90);
  const body = root.userData.body || root;
  body.traverse(o => {
    const g = o.geometry; if (!g || !g.attributes.position || (o.userData && o.userData.glow)) return;
    const pos = g.attributes.position; let near = false;
    for (let i = 0; i < pos.count && !near; i++) near = Math.hypot(pos.getX(i) - lx, pos.getZ(i) - lz) < R;
    if (!near) return;
    if (root !== playerGroup && !o.userData.bent) { o.geometry = g.clone(); o.userData.bent = true; (root.userData.own || (root.userData.own = [])).push(o.geometry); }
    const p = o.geometry.attributes.position, col = o.geometry.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x - lx, z - lz); if (d >= R || y < .25) continue;
      const k = (1 - d / R) * (1 - d / R), j = Math.sin(x * 37.1 + y * 17.3 + z * 29.7);   // same point, same crumple
      p.setXYZ(i, x + ix * depth * k * (1 + j * .6), y - Math.abs(j) * depth * k * .5, z + iz * depth * k * (1 + j * .6));
      if (col) { const s = 1 - .5 * k; col.setXYZ(i, col.getX(i) * s, col.getY(i) * s, col.getZ(i) * s); }
    }
    p.needsUpdate = true; if (col) col.needsUpdate = true;
  });
}
/* where the two footprints touch, seen from car A */
function contactPoint(A, B2) {
  const ca = Math.cos(A.a), sa = Math.sin(A.a), dx = B2.x - A.x, dz = B2.z - A.z, f = clamp(dx * ca + dz * sa, -A.hl, A.hl), r = clamp(-dx * sa + dz * ca, -A.hw, A.hw);
  return { x: A.x + ca * f - sa * r, z: A.z + sa * f + ca * r };
}
/* the player runs into another car: both keep moving according to their weight */
function crashInto(o, moving) {
  const hit = obbHit(P, o); if (!hit) return;
  const { nx, nz } = hit, m1 = massOf(CUR.id || SAVE.car), m2 = massOf(o.car || o.type);
  P.x -= nx * hit.dep * m2 / (m1 + m2); P.z -= nz * hit.dep * m2 / (m1 + m2); o.x += nx * hit.dep * m1 / (m1 + m2); o.z += nz * hit.dep * m1 / (m1 + m2);
  const ca = Math.cos(P.a), sa = Math.sin(P.a); let px = ca * P.v - sa * (P.vl || 0), pz = sa * P.v + ca * (P.vl || 0);
  const sp = moving && !(o.stun > 0) ? o.v : 0, ox = o.slide ? o.slide.vx : Math.cos(o.a) * sp, oz = o.slide ? o.slide.vz : Math.sin(o.a) * sp;
  const rel = (px - ox) * nx + (pz - oz) * nz;
  if (rel > 0) {
    const j = 1.15 * rel / (1 / m1 + 1 / m2), c = contactPoint(P, o);
    const before = Math.hypot(px, pz);
    px -= nx * j / m1; pz -= nz * j / m1;
    { const after = Math.hypot(px, pz), top = Math.max(before, 9); if (after > top) { px *= top / after; pz *= top / after; } }   // a knock never speeds the player up
    if (rel > 4) driftCrash();
    DR.on = false; P.v = px * ca + pz * sa; P.vl = -px * sa + pz * ca;
    P.w = clamp((P.w || 0) + ((c.x - P.x) * -nz - (c.z - P.z) * -nx) * j / m1 * .07, -2, 2);
    if (rel > 2.5) {
      if (moving) { const i = traffic.indexOf(o); if (i >= 0) { traffic.splice(i, 1); o.v = 0; o.temp = true; o.used = false; PARKED.push(o); if (rel > 6) spawnDriver(o); } }
      o.slide = { vx: ox + nx * j / m2, vz: oz + nz * j / m2, w: clamp(((c.x - o.x) * nz - (c.z - o.z) * nx) * j / m2 * .09, -4, 4) };
    } else if (moving) o.stun = 1.2;
    if (cd <= 0 && rel > 4) {
      cd = .35; sfx('crash', rel / 38);
      if (rel > 7) {
        shake = Math.min(1, rel / 34); P.hp -= (rel - 6) * 1.1 * clamp(m2 / m1, .6, 2);
        dentCar(playerGroup, P, c.x, c.z, -nx, -nz, rel); dentCar(o.m, o, c.x, c.z, nx, nz, rel);
        WEAR.dented = true; WEAR.pull = Math.sign((c.x - P.x) * -sa + (c.z - P.z) * ca) || 1;
        if (moving) { addHeat(rel > 18 ? .5 : .2); toast('Авария', 'bad'); }
        if (!o.dead) hurtCar(traffic.includes(o) ? 'traffic' : 'parked', o, rel * 2);
      }
    }
  }
  o.m.position.set(o.x, groundY(o.x, o.z) + curbY(o.x, o.z), o.z);
}
/* cars that were knocked away slide and spin until friction stops them */
function updateSlides(dt) {
  for (const v of PARKED) {
    const s = v.slide; if (!s) continue;
    const sp = Math.hypot(s.vx, s.vz), k = sp > 0 ? Math.max(0, sp - 9 * dt) / sp : 0; s.vx *= k; s.vz *= k; s.w *= Math.exp(-2.2 * dt);
    const x = v.x + s.vx * dt, z = v.z + s.vz * dt;
    if (staticsAt(x, z).some(st => circleVsStatic(x, z, v.hw, st))) { s.vx *= -.25; s.vz *= -.25; s.w *= .5; }
    else { v.x = x; v.z = z; }
    v.a += s.w * dt;
    if (sp > 4) for (const t of traffic) {   // a chain reaction
      if (Math.abs(t.x - v.x) > 8 || Math.abs(t.z - v.z) > 8) continue;
      const hit = obbHit(v, t); if (!hit) continue;
      const i = traffic.indexOf(t); traffic.splice(i, 1); t.v = 0; t.temp = true; t.used = false; PARKED.push(t);
      t.slide = { vx: s.vx * .55, vz: s.vz * .55, w: s.w * .5 + (Math.random() - .5) }; s.vx *= .45; s.vz *= .45; sfx('crash', .3);
      dentCar(t.m, t, (v.x + t.x) / 2, (v.z + t.z) / 2, hit.nx, hit.nz, sp); break;
    }
    v.m.position.set(v.x, groundY(v.x, v.z) + curbY(v.x, v.z), v.z); v.m.rotation.y = -v.a;
    if (sp < .3 && Math.abs(s.w) < .1) v.slide = null;
  }
}
/* a damaged car smokes, loses power and pulls to the side */
function updateWear(dt) {
  if (FOOT.on) return;
  const r = P.hp / (P.hpMax || 100);
  if (r < .5) {
    WEAR.smoke -= dt;
    if (WEAR.smoke <= 0) { WEAR.smoke = .12 + r * .5; puff(P.x + Math.cos(P.a) * P.hl * .7, P.y + 1, P.z + Math.sin(P.a) * P.hl * .7, r < .25 ? 1 : .6); }
    if (Math.abs(P.v) > 6) P.steer = clamp(P.steer + WEAR.pull * (.5 - r) * .1, -1, 1);
  }
  if (r < .35 && P.th > 0) P.th *= .6;
  if (WEAR.dented && r > .98 && Math.abs(P.v) < .5) { WEAR.dented = false; rebuildPlayer(); }   // repaired
}
/* a new car starts undamaged */
