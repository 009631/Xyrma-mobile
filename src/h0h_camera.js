/* ================= cameras: four views, player settings, look-around by dragging ================= */
const CAM_MODES = [['near', 'Близко'], ['far', 'Далеко'], ['hood', 'Капот'], ['top', 'Сверху']];
const CAM_DEF = { mode: 'near', dist: 1, height: 1, fov: 62, smooth: .5, sens: 1, shake: true };
const camCfg = () => Object.assign({}, CAM_DEF, SAVE.cam);
const SHOULDER = .72;
let camD = 9, camH = 3.4;
const LOOK = { yaw: 0, pitch: 0, idle: 9, n: 0 };
function setCam(k, v) { SAVE.cam = camCfg(); SAVE.cam[k] = v; saveGame(); if (k === 'mode') { snapCam = true; LOOK.yaw = LOOK.pitch = 0; } }
function cycleCam() {
  const i = CAM_MODES.findIndex(m => m[0] === camCfg().mode), next = CAM_MODES[(i + 1) % CAM_MODES.length];
  setCam('mode', next[0]); toast('Камера: ' + next[1].toLowerCase(), '');
}
function lookBy(dx, dy) {
  const k = camCfg().sens * (AIM.on ? .5 : 1);
  if (P.foot && state === 'play') FOOT.yaw += dx * .007 * k; else { const y = LOOK.yaw + dx * .007 * k; LOOK.yaw = Math.atan2(Math.sin(y), Math.cos(y)); }
  LOOK.pitch = clamp(LOOK.pitch + dy * .005 * k, -.3, 1.1); LOOK.idle = 0; LOOK.ease = 0;
}
/* every dragging finger turns the camera, including the one that holds fire or aim */
const DRAGS = [];
function dragLook(el, press, release) {
  let id = null, x = 0, y = 0;
  const end = () => { if (id === null) return; id = null; LOOK.n--; LOOK.idle = 0; if (release) release(); };
  el.addEventListener('pointerdown', e => {
    if (id !== null || e.button > 0 || (el === cv && document.pointerLockElement === cv)) return; e.preventDefault();
    const p = localXY(e, cv); id = e.pointerId; x = p.x; y = p.y; LOOK.n++;
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    if (press) press();
  });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const p = localXY(e, cv); lookBy(p.x - x, p.y - y); x = p.x; y = p.y; });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, e => { if (e.pointerId === id) end(); });
  DRAGS.push(end);
}
/* ---------- aiming: press to switch, or hold (chosen in the settings) ---------- */
const AIM = { on: false, k: 0 };
function setAim(v) { AIM.on = v; document.body.classList.toggle('aim', v); $('aim').classList.toggle('act', v); $('aim').setAttribute('aria-pressed', v ? 'true' : 'false'); }
function aimPress() { if (state !== 'play') return; armUp(); setAim(SAVE.aimHold ? true : !AIM.on); }
function aimRelease() { if (SAVE.aimHold && state === 'play') setAim(false); }
function releaseTouch() { joyEnd(); for (const f of DRAGS) f(); setAim(false); tb.f = 0; }
dragLook(cv);
dragLook($('fire'), () => armUp());
dragLook($('aim'), aimPress, aimRelease);
/* mouse: the right button aims; keyboard: V */
cv.addEventListener('mousedown', e => { if (e.button === 2) aimPress(); });
addEventListener('mouseup', e => { if (e.button === 2) aimRelease(); });
addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat) aimPress(); });
addEventListener('keyup', e => { if (e.code === 'KeyV') aimRelease(); });
$('cambtn').addEventListener('click', cycleCam);
addEventListener('keydown', e => { if (e.code === 'KeyC' && state === 'play' && !e.repeat) cycleCam(); });

/* reversing: the camera swings round to the nose of the car and looks back along the way it is going.
   The swing is an extra angle on top of the usual following, so the distance to the car never changes. */
const REV = { on: false, t: 0, k: 0, off: 0, side: 1 };
function revReset() { REV.on = false; REV.t = REV.k = REV.off = 0; }
function revSwing(dt) {
  if (!AIM.on) {   // the view does not turn away while the player is aiming
    const back = P.v < -1.5 && Math.abs(P.vl || 0) < -P.v;
    /* a view the player has turned himself is left alone; the swing takes the side the view already leans to */
    if (!REV.on) { REV.t = back && Math.abs(LOOK.yaw) < .6 && !LOOK.n ? REV.t + dt : 0; if (REV.t > .45) { if (REV.k < .02) REV.side = LOOK.yaw < 0 ? -1 : 1; REV.on = true; REV.t = 0; } }
    else {   // forward again: return at once; standing still: wait a little first
      REV.t = P.v > -.8 ? REV.t + dt : 0;
      if (P.v > .8 || REV.t > 1.2) { REV.on = false; REV.t = 0; }
    }
  }
  REV.k = clamp(REV.k + (REV.on ? dt : -dt) * 1.6, 0, 1);
  return REV.side * Math.PI * REV.k * REV.k * (3 - 2 * REV.k);
}

/* computer: a click catches the mouse, moving it looks around, Esc lets go and pauses */
let mouseHeld = false;
function lockMouse() {
  if (!PC || state !== 'play' || document.pointerLockElement === cv || !cv.requestPointerLock) return;
  try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
}
function freeMouse() { mouseHeld = false; keys.Mouse0 = false; if (document.pointerLockElement === cv) document.exitPointerLock(); }
function mouseFollow(s) { if (s !== 'play') freeMouse(); else lockMouse(); }
if (PC) {
  cv.addEventListener('mousedown', e => {
    if (state !== 'play') return;
    if (document.pointerLockElement !== cv) lockMouse(); else if (e.button === 0) keys.Mouse0 = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) keys.Mouse0 = false; });
  document.addEventListener('mousemove', e => { if (document.pointerLockElement === cv && state === 'play') lookBy(e.movementX * .4, e.movementY * .4); });
  document.addEventListener('pointerlockchange', () => {
    const on = document.pointerLockElement === cv;
    if (!on) { keys.Mouse0 = false; if (mouseHeld && state === 'play' && !ARM.open) openMap(); }
    mouseHeld = on;
  });
}

const HOOD = { of: null, y: 1.5 };
function hoodHeight() {
  if (HOOD.of !== playerGroup && playerGroup) {
    let top = .9;
    (playerGroup.userData.body || playerGroup).traverse(o => {
      const p = o.geometry && !o.userData.glow && o.geometry.attributes.position; if (!p) return;
      for (let i = 0; i < p.count; i++) if (p.getX(i) > P.hl * .22 && Math.abs(p.getZ(i)) < P.hw * .9) top = Math.max(top, p.getY(i));
    });
    HOOD.of = playerGroup; HOOD.y = top + .3;
  }
  return HOOD.y;
}
/* dragging up or down swings the camera round the car at the same distance */
function orbitLift(d, h, pitch) {
  const r = Math.hypot(d, h), el = clamp(Math.atan2(h, d) + pitch * .7, .04, 1.25);
  return [r * Math.cos(el), r * Math.sin(el)];
}
function setLens(fov, near) {
  if (Math.abs(camera.fov - fov) > .15 || camera.near !== near) { camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
}
function updateCamera(dt, orbit) {
  const c = camCfg();
  LOOK.idle += dt;
  if (orbit) {   // menu and garage: slow circle around the car, the player can drag it
    const g = state === 'garage', a = (g ? P.a + .75 : T * .2) + LOOK.yaw, r = g ? P.hl * 2.7 + 1.6 : 11, y = (g ? 1.8 : 3.8) + LOOK.pitch * 4;
    camera.position.set(P.x + Math.cos(a) * r, P.y + y, P.z + Math.sin(a) * r); camera.lookAt(P.x, P.y + (g ? .8 : 1.1), P.z);
    camA = a + Math.PI; snapCam = true; setLens(g ? 56 : 62, 1.2);
    return;
  }
  if (PC && ARM.open && document.pointerLockElement === cv) freeMouse();
  /* the view comes back behind the car only while it drives forward: it starts gently and takes the shorter way (yaw stays within ±180°) */
  if (!LOOK.n && !AIM.on && !P.foot && LOOK.idle > 1.2 && P.v > 2.5) {
    LOOK.ease = Math.min(1, (LOOK.ease || 0) + dt / 1.8);
    const k = Math.exp(-dt * 2.4 * LOOK.ease * LOOK.ease * clamp(P.v / 12, .45, 1)); LOOK.yaw *= k; LOOK.pitch *= k;
  } else LOOK.ease = 0;
  AIM.k += ((AIM.on ? 1 : 0) - AIM.k) * Math.min(1, snapCam ? 1 : dt * 11);
  const ak = AIM.k;
  if (snapCam || P.foot || c.mode === 'hood') revReset();
  camA -= REV.off;
  /* while drifting the camera follows the direction of travel, turned a little into the slide */
  const sliding = DR.on && !P.foot;
  camA += angDiff(camA, sliding ? P.a - DR.b * .7 : P.a) * Math.min(1, snapCam ? 1 : dt * (sliding ? 7 : 8.5 - 8 * c.smooth));
  if (!P.foot && c.mode !== 'hood') { REV.off = revSwing(dt); camA += REV.off; }
  const jolt = c.shake && shake > 0 ? () => (Math.random() - .5) * shake * .8 : () => 0;
  if (c.mode === 'hood' && !P.foot) {
    /* just behind the bonnet, above everything that is in front of the lens */
    const hx = Math.cos(P.a), hz = Math.sin(P.a), y = P.y + hoodHeight(), a = P.a + LOOK.yaw;
    const x = P.x + hx * P.hl * .3, z = P.z + hz * P.hl * .3;
    camera.position.set(x + jolt() * .3, y + jolt() * .3, z + jolt() * .3);
    camera.lookAt(x + Math.cos(a) * 12, y - 1.1 - LOOK.pitch * 8 + ((P.pitch || 0) + PHYS.cp + PHYS.s.p) * 12, z + Math.sin(a) * 12);
    snapCam = false; setLens(c.fov + 6 - ak * 24, .12);
    return;
  }
  if (P.foot) {   // over the shoulder; "hood" is the view from the eyes
    const a = FOOT.yaw, fx = Math.cos(a), fz = Math.sin(a);
    camA = a;
    if (c.mode === 'hood') {
      camera.position.set(P.x + fx * .25, P.y + 1.72, P.z + fz * .25);
      camera.lookAt(P.x + fx * 12, P.y + 1.55 - LOOK.pitch * 8, P.z + fz * 12); snapCam = false; setLens(c.fov + 8 - ak * 26, .3); return;
    }
    const top = c.mode === 'top', mix = (u, v) => u + (v - u) * ak;
    let d = mix((top ? 9 : c.mode === 'far' ? 8 : 4.8) * c.dist, 2.7);
    if (!top || AIM.on) while (d > 1.6 && blockedAt(P.x - fx * d, P.z - fz * d)) d -= .8;
    const tx = P.x - fx * d - fz * SHOULDER, tz = P.z - fz * d + fx * SHOULDER;
    const ty = Math.max(P.y + mix((top ? 17 : c.mode === 'far' ? 3.6 : 2.5) * c.height + LOOK.pitch * 4, 1.85 + LOOK.pitch * 1.4), PARK.on ? -1e4 : groundY(tx, tz) + .8);
    const k = snapCam || LOOK.n || AIM.on ? 1 : 1 - Math.exp(-dt * 14), ahead = mix(7, 22);
    camera.position.set(camera.position.x + (tx - camera.position.x) * k, camera.position.y + (ty - camera.position.y) * k, camera.position.z + (tz - camera.position.z) * k);
    snapCam = false; camera.lookAt(P.x + fx * ahead - fz * SHOULDER, P.y + mix(top ? 0 : 1.3, 1.35), P.z + fz * ahead + fx * SHOULDER); setLens(c.fov - ak * 18, .5); return;
  }
  const a = camA + LOOK.yaw, fx = Math.cos(a), fz = Math.sin(a), top = c.mode === 'top', far = c.mode === 'far';
  let d = (top ? 11 : far ? 13.5 + P.hl * .6 : 8.8 + P.hl * .6) * c.dist;
  d += (6 + P.hl * .5 - d) * ak;
  let lift = (top ? 24 : far ? 5.6 : 3.4) * c.height + (P.roofY > 1.6 ? .6 : 0);
  lift += (2.6 + (P.roofY > 1.6 ? .6 : 0) - lift) * ak;
  { const o = orbitLift(d, lift - 1.2, LOOK.pitch); d = o[0]; lift = o[1] + 1.2; }
  if (!top) while (d > 3.4 && blockedAt(P.x - fx * d, P.z - fz * d)) d -= 1.2;
  /* only the distance and height behind the car are eased, never the position: a fast car cannot run away from the camera */
  const k = snapCam || LOOK.n || AIM.on ? 1 : 1 - Math.exp(-dt * (13 - 8 * c.smooth));
  if (snapCam) { camD = d; camH = lift; snapCam = false; } else { camD += (d - camD) * k; camH += (lift - camH) * k; }
  const tx = P.x - fx * camD, tz = P.z - fz * camD, ty = Math.max(P.y + camH, PARK.on ? -1e4 : groundY(tx, tz) + 1.2);
  camera.position.set(tx + jolt(), ty + jolt(), tz + jolt());
  const ah = ((top ? 4 : 7) + (24 - (top ? 4 : 7)) * ak) * (1 - clamp(LOOK.pitch * .8, 0, .85) * (1 - ak));
  camera.lookAt(P.x + fx * ah, P.y + (top ? .5 : 1.5) + (1.35 - (top ? .5 : 1.5)) * ak, P.z + fz * ah);
  setLens(c.fov - 2 - ak * 16, 1.2);
}
