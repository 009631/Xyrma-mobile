/* ================= the player's car: engine, brakes, tyres, weight transfer and suspension ================= */
const GRAV = 9.81;
/* pavements and avenue dividers are low kerbs with sloped edges: cars roll over them */
const KERB = .3, DIVIDER = .18, AVENUES = [3, 6, 9];
function curbY(x, z) {
  let y = 0;
  const i = Math.floor((x - HR + .7) / B), j = Math.floor((z - HR + .7) / B);
  if (i >= 0 && j >= 0 && i < N && j < N) {
    const u = x - i * B - HR, v = z - j * B - HR, d = Math.min(u, BS - u, v, BS - v);
    if (d > -.7 && !'WFRGQ'.includes(zoneOf(i, j))) y = KERB * sstep(-.7, .12, d);
  }
  for (const ax of [0, 1]) {   // the concrete over the port's former roads is as high as the yard
    const k = Math.round((ax ? x : z) / B), m = Math.floor((ax ? z : x) / B);
    if (Math.abs((ax ? x : z) - k * B) <= HR && m >= 0 && m < N && portPaved(segBlocks(ax, k, m))) y = KERB;
  }
  for (const k of AVENUES) for (const ax of [0, 1]) {
    const across = Math.abs((ax ? x : z) - k * B); if (across >= 1.5) continue;
    const t = ax ? z : x, m = Math.floor(t / B), along = Math.min(t - (m * B + HR + 8), (m + 1) * B - HR - 8 - t);
    if (along > -.6 && m >= 0 && m < N && segKept(ax, k, m) && !segWater(ax, k, m)) y = Math.max(y, DIVIDER * sstep(1.5, .9, across) * sstep(-.6, 0, along));
  }
  return y;
}
const DRIVETRAIN = { hatch: 'f', sedan: 'f', van: 'f', taxi: 'f', suv: 'a', monster: 'a', super: 'a', hyper: 'a', phantom: 'a', pickup: 'r', muscle: 'r', coupe: 'r', bus: 'r', jdm72: 'r', jdm85: 'r', jdm92: 'a', jdm99: 'a', jdmx: 'a' };
const SOFT = { hatch: 1, sedan: 1.1, taxi: 1.1, suv: 1.35, pickup: 1.35, van: 1.5, bus: 1.6, monster: 1.8, muscle: .95, coupe: .8, super: .55, hyper: .5, phantom: .5, jdm72: 1, jdm85: .9, jdm92: .7, jdm99: .65, jdmx: .55 };
/* how sharp and eager a body type feels: 0 a heavy worker, 1 a sports car */
const SPORT = { coupe: 1, super: 1, hyper: 1, phantom: 1, muscle: .7, hatch: .35, monster: .3, sedan: .2, taxi: .2, suv: .1, jdm72: .8, jdm85: .9, jdm92: 1, jdm99: 1, jdmx: 1 };
const GEARS = [0, .17, .3, .44, .61, .8, 1.25];   // upper speed of each gear as a part of the top speed
const PHYS = { gear: 0, shiftT: 0, rpm: 0, gas: 0, brk: 0, sw: 0, delta: 0, ax: 0, ay: 0, key: '', kp: 0, cd: 0, a0: 0, cy: 0, cp: 0, cr: 0, s: { y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0 } };
/* electronic stability control: on unless the player has switched it off */
const espOn = () => SAVE.esp !== false;
const tyreDrift = () => !!(tune(CUR.id || SAVE.car) || {}).tyre;
function toggleEsp() { SAVE.esp = !espOn(); saveGame(); toast(espOn() ? 'ESP включена' : 'ESP выключена', ''); }
addEventListener('keydown', e => { if (e.code === 'KeyH' && !e.repeat && state === 'play' && !FOOT.on) toggleEsp(); });
const carType = () => (carDef(CUR.id || SAVE.car) || {}).type || 'hatch';
function resetPhys() {
  DR.on = false; P.vl = 0; P.w = 0; PHYS.gear = 0; PHYS.shiftT = PHYS.rpm = PHYS.gas = PHYS.brk = PHYS.sw = PHYS.delta = PHYS.ax = PHYS.ay = 0;
  PHYS.cy = curbY(P.x, P.z); P.cy = PHYS.cy; PHYS.cp = PHYS.cr = 0; const s = PHYS.s; s.y = s.vy = s.p = s.vp = s.r = s.vr = 0;
}
/* power and air drag are fitted so that the car reaches its top speed and its 0-100 time (acc is the average m/s²) */
function fitEngine(vmax, acc) {
  const key = vmax + '|' + acc; if (PHYS.key === key) return;
  const a0 = acc * 1.3 + .3, vr = Math.min(27.8, vmax * .75), want = vr / acc;
  const time = kp => { const cd = Math.max(0, (kp / vmax - .15) / (vmax * vmax)); let v = 0, t = 0; while (v < vr && t < 90) { const a = Math.min(a0, kp / Math.max(v, 1)) - .15 - cd * v * v; if (a <= .02) return 99; v += a * .05; t += .05; } return t; };
  let lo = 5, hi = a0 * vmax * .9; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (time(m) > want) lo = m; else hi = m; }
  PHYS.kp = hi; PHYS.cd = Math.max(0, (hi / vmax - .15) / (vmax * vmax)); PHYS.a0 = a0; PHYS.key = key;
}
/* one frame of driving: P.th is the pedals (-1..1), P.steer the wheel (-1..1) */
function drivePlayer(dt, hand) {
  const type = carType(), dr = DRIVETRAIN[type] || 'f', L = Math.max(2.4, P.hl * 1.25), a = L / 2;
  if (P.air) {   // nothing to push against in the air
    P.a += P.w * dt; P.x += (Math.cos(P.a) * P.v - Math.sin(P.a) * P.vl) * dt; P.z += (Math.sin(P.a) * P.v + Math.cos(P.a) * P.vl) * dt; PHYS.ax = PHYS.ay = 0; return;
  }
  fitEngine(P.vmax, P.acc * 1.15);
  const sport = SPORT[type] || 0;
  const fx = Math.cos(P.a), fz = Math.sin(P.a), offroad = !PARK.on && groundY(P.x, P.z) > .035 && !mtOnRoad(P.x, P.z, .5);
  const slope = PARK.on ? Math.tan(P.pitch) * (P.air ? 0 : 1) : (groundY(P.x + fx * 2.2, P.z + fz * 2.2) - groundY(P.x - fx * 2.2, P.z - fz * 2.2)) / 4.4;
  const mu = (.3 + .68 * P.hnd) * (1.2 + .34 * sport) * (offroad ? .72 : 1), grip = mu * GRAV;   // more grip than real tyres: arcade handling
  let v = P.v;
  /* pedals: the brake becomes reverse once the car has stopped, the gas becomes a brake while rolling back */
  const reversing = P.th < 0 && v < .6, wantGas = P.th > 0 && v > -.6 ? P.th : 0, wantBrk = P.th < 0 && !reversing ? -P.th : P.th > 0 && v <= -.6 ? P.th : 0;
  PHYS.gas += clamp(wantGas - PHYS.gas, -9 * dt, 3.5 * dt); PHYS.brk += clamp(wantBrk - PHYS.brk, -10 * dt, 4 * dt);
  /* the wheel turns gradually; the faster the car, the less it turns */
  const back = Math.abs(P.steer) < Math.abs(PHYS.sw) || P.steer * PHYS.sw < 0;
  const turnRate = back ? 9 + 4 * sport : 4 + 3.5 * sport;
  PHYS.sw += clamp(P.steer - PHYS.sw, -turnRate * dt, turnRate * dt);
  PHYS.delta = PHYS.sw * Math.min(.62, Math.atan(L * grip / Math.max(v * v, 1)) + .055 + .03 * sport);
  /* gearbox */
  const av = Math.abs(v); let g = PHYS.gear;
  while (g < 5 && av > GEARS[g + 1] * P.vmax) g++;
  while (g > 0 && av < GEARS[g] * P.vmax - 2) g--;
  if (g > PHYS.gear) PHYS.shiftT = .17; PHYS.gear = g; PHYS.shiftT = Math.max(0, PHYS.shiftT - dt);
  const lo = GEARS[g] * P.vmax, span = Math.min(1.05, GEARS[g + 1]) * P.vmax - lo;
  PHYS.rpm = g === 0 ? clamp(av / span, PHYS.gas * .3, 1) : clamp(.45 + .55 * (av - lo) / span, 0, 1.05);
  const drift = tyreDrift();
  if (drift && !reversing && driftStep(dt, hand, offroad, slope)) return;
  DR.on = false;
  /* forces along the car */
  let drive = PHYS.gas * Math.min(PHYS.a0, PHYS.kp / Math.max(av, 1)) * (PHYS.shiftT > 0 ? .3 : 1);
  drive = Math.min(drive, grip * (dr === 'a' ? .97 : .66));
  if (drift) drive = Math.min(drive, 4);   // soft drift rubber spins on the launch: 0-80 km/h takes about six seconds
  if (reversing) drive = v > -8 ? P.th * 3.2 : 0;
  const brake = PHYS.brk * Math.min(10.5 + 2 * sport, grip * .8) * (type === 'bus' ? .8 : 1) + (hand ? 3.2 : 0);
  const resist = PHYS.cd * v * v + .15 + (offroad ? .7 + av * .022 : 0) + (PHYS.gas < .05 && !reversing ? .45 + av * .006 : 0);   // rolling, air, engine braking
  let nv = v + (drive - 9.8 * slope * .9) * dt;
  const stop = (resist + brake) * dt; nv = Math.abs(nv) <= stop ? 0 : nv - Math.sign(nv) * stop;
  if (!PHYS.gas && !reversing && Math.abs(nv) < .4 && Math.abs(slope) < .12) nv = 0;
  PHYS.ax = dt > 0 ? clamp((nv - v) / dt, -14, 14) : 0; v = nv;
  /* tyres: a two-axle model; braking loads the front, power unloads it */
  const load = clamp(.5 - PHYS.ax / GRAV * .2, .32, .68), pw = Math.abs(reversing ? 0 : drive) / grip, bk = PHYS.brk * .7;
  const uf = pw * (dr === 'f' ? .7 : dr === 'a' ? .35 : 0) + bk * .4, ur = pw * (dr === 'r' ? .7 : dr === 'a' ? .35 : 0) + bk * .3;
  const capF = grip * load * .97 * Math.sqrt(Math.max(.3, 1 - uf * uf)), capR = grip * (1 - load) * 1.07 * Math.sqrt(Math.max(.3, 1 - ur * ur)) * (hand ? (espOn() ? .75 : .5) : 1) * (!espOn() && dr !== 'f' ? 1 - .25 * PHYS.gas * Math.abs(PHYS.sw) : 1);   // without ESP the driven rear can step out
  const esp = espOn();
  const h_ = dt / 4, tan = Math.tan(PHYS.delta); let vl = P.vl, r = P.w, ay = 0;
  for (let i = 0; i < 4; i++) {
    const vs = Math.max(Math.abs(v), 2.5);
    const moving = clamp(Math.hypot(v, vl) / 3, 0, 1);   // a tyre that does not roll or slide cannot turn the car
    const Ff = -moving * capF * Math.sin(1.4 * Math.atan(10 * (Math.atan2(vl + a * r, vs) - PHYS.delta * Math.sign(v || 1))));
    const Fr = -moving * capR * Math.sin(1.4 * Math.atan(10 * Math.atan2(vl - a * r, vs)));
    ay = Ff * Math.cos(PHYS.delta) + Fr;
    vl += (ay - v * r) * h_; r += (Ff * Math.cos(PHYS.delta) - Fr) / a * (1 + .35 * sport) * h_;
    const ref = clamp(v * tan / L, -grip / vs, grip / vs);
    if (esp) {   // stability control: the car follows the wheel and is not thrown sideways
      r += (ref - r) * Math.min(1, h_ * (hand ? 2.5 : 6 + 4 * sport)); vl *= 1 - h_ * (hand ? 1.5 : 4 + 2 * sport);
      if (!hand) { const lim = .3 + Math.abs(v) * .09; vl = clamp(vl, -lim, lim); }
    } else if (!hand) { r += (ref - r) * Math.min(1, h_ * .8); vl *= 1 - h_ * .3; }
    const slow = 1 - clamp((v - 2.5) / 4, 0, 1);   // parking speeds and reverse: the wheels simply roll where they point
    if (slow > 0) { r += (v * tan / L - r) * Math.min(1, slow * h_ * 18); vl *= 1 - Math.min(1, slow * h_ * 14); }
    v -= Math.sign(v) * Math.min(Math.abs(v), (Math.abs(Ff * Math.sin(PHYS.delta)) * .5 + Math.abs(vl) * .5) * (1 - slow) * h_);   // cornering scrubs speed
    P.a += r * h_;
    P.x += (Math.cos(P.a) * v - Math.sin(P.a) * vl) * h_; P.z += (Math.sin(P.a) * v + Math.cos(P.a) * vl) * h_;
  }
  P.v = v; P.vl = vl; P.w = hand ? clamp(r, -2.2, 2.2) : r; PHYS.ay = ay;
}
/* ---------- drifting on drift tyres ----------
   Not a tyre simulation: the angle between the nose and the direction of travel follows the wheel
   and can never pass DRIFT_MAX, so the car cannot spin out and a change of direction always works. */
const DRIFT_MAX = .87, DR = { on: false, rate: 0, b: 0 };
function driftStep(dt, hand, offroad, slope) {
  const V = Math.hypot(P.v, P.vl || 0), beta = V > .5 ? -Math.atan2(P.vl || 0, P.v) : 0, st = clamp(P.steer, -1, 1), gas = PHYS.gas;
  if (!DR.on) { if (!(P.v > 9 && Math.abs(st) > .5 && (gas > .3 || hand))) return false; DR.on = true; DR.rate = 0; }
  if (V < 5 || Math.abs(beta) > 1.2 || (Math.abs(st) < .2 && Math.abs(beta) < .07)) { DR.on = false; return false; }
  const want = Math.abs(st) < .1 ? 0 : st * DRIFT_MAX * (gas > .3 || hand ? 1 : .45);
  DR.rate += clamp(clamp((want - beta) * 4.5, -2.4, 2.4) - DR.rate, -13 * dt, 13 * dt);   // a soft, quick swing from side to side
  const b = beta + DR.rate * dt, bend = clamp(b / DRIFT_MAX, -1, 1), turn = clamp(10 * bend / Math.max(V, 10), -.85, .85), slide = Math.abs(bend);
  /* speed: full throttle roughly holds it through a slide, lifting off or braking sheds it */
  let acc = gas * 2.3 - .8 - 1.5 * slide - (gas < .05 ? .8 : 0) - PHYS.brk * 9 - (hand ? 2.5 : 0) - (offroad ? 1.2 : 0);
  if (gas > .5 && V < 11 && !hand && PHYS.brk < .1) acc = Math.max(acc, .8);
  if (V > 23) acc = Math.min(acc, -2);
  acc -= 8.8 * slope * Math.cos(b);
  PHYS.rpm = clamp(.45 + .55 * gas, 0, 1);   // the engine revs high while the rear wheels spin
  const nV = Math.max(0, V + acc * dt), course = P.a - beta + turn * dt, heading = course + b;
  P.w = dt > 0 ? angDiff(P.a, heading) / dt : 0; P.a = heading;
  P.x += Math.cos(course) * nV * dt; P.z += Math.sin(course) * nV * dt;
  P.v = nV * Math.cos(b); P.vl = -nV * Math.sin(b); DR.b = b;
  PHYS.ax = clamp(acc, -14, 14); PHYS.ay = nV * turn; PHYS.delta = clamp(-b * .7 + st * .15, -.62, .62);   // front wheels counter-steer
  return true;
}
/* kerbs under the four wheels, then the body on its springs: squat, dive, roll and bumps */
function suspension(dt) {
  const soft = SOFT[carType()] || 1, L = Math.max(2.4, P.hl * 1.25), tw = P.hw * .82, fx = Math.cos(P.a), fz = Math.sin(P.a), rx = -fz, rz = fx;
  const at = (l, s) => PARK.on ? 0 : curbY(P.x + fx * l + rx * s, P.z + fz * l + rz * s);
  const fl = at(L / 2, -tw), fr = at(L / 2, tw), bl = at(-L / 2, -tw), br = at(-L / 2, tw);
  const cy = P.air ? PHYS.cy : (fl + fr + bl + br) / 4, cp = P.air ? 0 : Math.atan((fl + fr - bl - br) / 2 / L), cr = P.air ? 0 : -Math.atan((fr + br - fl - bl) / 2 / (2 * tw));
  const s = PHYS.s, dy = cy - PHYS.cy;
  s.y = clamp(s.y - dy * .65, -.14, .14); s.p = clamp(s.p - (cp - PHYS.cp) * .55, -.12, .12); s.r = clamp(s.r - (cr - PHYS.cr) * .55, -.14, .14);
  if (dy > .025 && Math.abs(P.v) > 9 && !P.air) { shake = Math.max(shake, Math.min(.28, Math.abs(P.v) * dy * .12)); if (PHYS.bumpT <= T) { PHYS.bumpT = T + .25; sfx('thud', Math.min(.45, Math.abs(P.v) / 70)); } }
  PHYS.cy = cy; PHYS.cp = cp; PHYS.cr = cr; P.cy = cy;
  const w = 11 / Math.sqrt(soft), z = .34, tp = clamp(PHYS.ax * .0048 * soft, -.075, .06), tr = -clamp(PHYS.ay * .0062 * soft, -.095, .095);
  for (let i = 0; i < 2; i++) {
    const k = dt / 2;
    s.vy += (-w * w * s.y - 2 * z * w * s.vy) * k; s.y += s.vy * k;
    s.vp += (w * w * (tp - s.p) - 2 * z * w * s.vp) * k; s.p += s.vp * k;
    s.vr += (w * w * (tr - s.r) - 2 * z * w * s.vr) * k; s.r += s.vr * k;
  }
}
PHYS.bumpT = 0;
