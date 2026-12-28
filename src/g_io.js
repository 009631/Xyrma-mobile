/* ================= input ================= */
const keys = {}, tb = { l: 0, r: 0, g: 0, b: 0, h: 0, f: 0 };
addEventListener('keydown', e => { keys[e.code] = true; if (/^Arrow|^Space$/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; });
/* a button that still works while another finger holds the stick: browsers send "click" only for the first finger */
function tap(el, fn) {
  let last = -1e9;
  el.addEventListener('pointerup', e => { if (e.isPrimary === false) { last = performance.now(); fn(); } });
  el.addEventListener('click', () => { if (performance.now() - last > 600) fn(); });
}
/* walking stick: it appears under the thumb anywhere in the lower left part of the screen */
const JOY = { x: 0, y: 0, id: null, bx: 0, by: 0 };
function joyEnd() {
  JOY.id = null; JOY.x = JOY.y = 0;
  const j = $('joy'); j.classList.remove('on'); j.style.left = j.style.top = j.style.bottom = ''; $('knob').style.transform = '';
}
function joyMove(e) {
  const p = localXY(e, $('joyzone')), R = ($('joy').offsetWidth || 124) * .42;
  let dx = (p.x - JOY.bx) / R, dy = (p.y - JOY.by) / R; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
  JOY.x = dx; JOY.y = -dy; $('knob').style.transform = 'translate(' + (dx * R).toFixed(1) + 'px,' + (dy * R).toFixed(1) + 'px)';
}
{
  const z = $('joyzone'), j = $('joy');
  z.addEventListener('pointerdown', e => {
    if (JOY.id !== null) return; e.preventDefault();
    const p = localXY(e, z), r = (j.offsetWidth || 124) / 2; JOY.id = e.pointerId; JOY.bx = p.x; JOY.by = p.y;
    j.style.left = (p.x - r) + 'px'; j.style.top = (p.y - r) + 'px'; j.style.bottom = 'auto'; j.classList.add('on');
    try { z.setPointerCapture(e.pointerId); } catch (_) {}
  });
  z.addEventListener('pointermove', e => { if (e.pointerId === JOY.id) joyMove(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(ev, e => { if (e.pointerId === JOY.id) joyEnd(); });
}
document.querySelectorAll('[data-k]').forEach(b => {
  const k = b.dataset.k;
  const on = e => { e.preventDefault(); tb[k] = 1; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (_) {} };
  const off = () => { tb[k] = 0; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
});
document.addEventListener('contextmenu', e => e.preventDefault());

/* ================= audio (synthesised in the page: layered engine, turbo, tyres, wind, hits, siren, bikes) ================= */
let AC = null, soundOn = true, AU = null;
/* three volumes set by the player: the car, the music (radio and theme), everything else */
const volOf = k => { const v = SAVE['vol_' + k]; return Number.isFinite(+v) && v !== undefined ? clamp(+v / 100, 0, 1) : 1; };
const ENG = { hatch: [1, 2600, .6, 4], sedan: [.9, 2300, .5, 4], suv: [.8, 1900, .6, 6], van: [.78, 1700, .7, 6], taxi: [.9, 2300, .5, 4], bus: [.55, 1300, .9, 6], monster: [.55, 1900, 1.8, 10], hyper: [1.45, 5600, 1.2, 10], phantom: [1.6, 6200, 1.3, 12], pickup: [.75, 1800, .8, 6], muscle: [.62, 2200, 1.6, 8], coupe: [1.1, 3400, .9, 6], super: [1.35, 5200, 1.1, 10], cop: [1, 2800, .8, 6] };
function noiseBuf() {
  const n = AC.sampleRate * 2, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); let last = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = w * .6 + last * 4; }
  return b;
}
function distCurve(k) { const c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * k); } return c; }
/* one engine loop: 32 firings, each a short thump ringing in the exhaust pipe; no two quite alike. v8: uneven beat */
const engCache = {};
function engineBuf(base, high, v8) {
  const key = base + (v8 ? 'v' : ''); if (engCache[key]) return engCache[key];
  const sr = AC.sampleRate, N = 32, n = Math.round(sr * N / base), buf = AC.createBuffer(1, n, sr), d = buf.getChannelData(0);
  let seed = high ? 77 : 33; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const modes = high ? [[170, 60, 1], [390, 130, .45], [820, 260, .16]] : [[68, 45, 1], [145, 80, .6], [330, 170, .2]];
  for (let k = 0; k < N; k++) {
    const beat = v8 ? [1, .72, 1.12, .8][k % 4] : [1, .9, .96, .86][k % 4], amp = beat * (.9 + rnd() * .2), shift = v8 ? [0, .12, -.04, .08][k % 4] : 0;
    const at = Math.round((k + shift + (rnd() - .5) * .03) * sr / base), len = Math.round(sr * .06); let soft = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr, rise = Math.min(1, t * 900); let y = 0;
      for (const [f, decay, a] of modes) y += a * Math.sin(6.2832 * f * t) * Math.exp(-decay * t);
      soft += ((rnd() * 2 - 1) - soft) * .25; y += soft * .7 * Math.exp(-t * 260);
      d[((at + i) % n + n) % n] += y * amp * rise;
    }
  }
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (let i = 0; i < n; i++) d[i] *= .9 / (peak || 1);
  return (engCache[key] = buf);
}
function engineLoad(layer, high, v8) {
  const key = v8 ? 'v' : 'i'; if (layer.key === key) return;
  const src = AC.createBufferSource(); src.loop = true; src.buffer = engineBuf(layer.base, high, v8); src.connect(layer.g);
  if (layer.key) { try { layer.src.stop(); } catch (_) {} layer.src.disconnect(); }
  src.start(); layer.src = src; layer.key = key;
}
function initAudio() {
  if (AC) { try { AC.resume(); } catch (_) {} return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const master = AC.createGain(); master.gain.value = .9; const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; master.connect(comp); comp.connect(AC.destination);
    const carBus = AC.createGain(), fxBus = AC.createGain(); carBus.gain.value = volOf('car'); fxBus.gain.value = volOf('fx'); carBus.connect(master); fxBus.connect(master);
    const nb = noiseBuf();
    const noise = (type, f, q, out) => { const s = AC.createBufferSource(); s.buffer = nb; s.loop = true; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || .7; const g = AC.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(out || carBus); s.start(0, Math.random()); return { s, fl, g }; };
    const osc = (type, f) => { const o = AC.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
    /* engine: two looped recordings made here from single exhaust pulses (low and high revs), crossfaded and played faster or slower */
    const eg = AC.createGain(); eg.gain.value = 0; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = .5;
    const body = AC.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 130; body.Q.value = .9; body.gain.value = 5;
    const loop = base => { const src = AC.createBufferSource(); src.loop = true; const g = AC.createGain(); g.gain.value = 0; src.connect(g); g.connect(lp); return { src, g, base, key: '' }; };
    const low = loop(45), high = loop(120); lp.connect(body); body.connect(eg); eg.connect(carBus);
    const sub = osc('sine', 40), subG = AC.createGain(); subG.gain.value = 0; sub.connect(subG); subG.connect(eg);
    const turbo = osc('sine', 1800), tg = AC.createGain(); tg.gain.value = 0; turbo.connect(tg); tg.connect(carBus);
    const skid = noise('bandpass', 1500, 4), wind = noise('lowpass', 500, .5), road = noise('lowpass', 220, .8), burble = noise('bandpass', 140, 2), rain = noise('highpass', 2500, .5, fxBus), intake = noise('bandpass', 400, 1.1);
    /* siren (two-tone wail) */
    const sirO = osc('sawtooth', 800), sirF = AC.createBiquadFilter(); sirF.type = 'bandpass'; sirF.frequency.value = 900; sirF.Q.value = 1.2; const sirG = AC.createGain(); sirG.gain.value = 0; const sirP = AC.createStereoPanner ? AC.createStereoPanner() : null;
    sirO.connect(sirF); sirF.connect(sirG); if (sirP) { sirG.connect(sirP); sirP.connect(fxBus); } else sirG.connect(fxBus);
    /* bike engine for the nearest stunt / enduro rider */
    const bo = osc('sawtooth', 120), bo2 = osc('square', 60), bf = AC.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 900; bf.Q.value = .9; const bg = AC.createGain(); bg.gain.value = 0; const bp = AC.createStereoPanner ? AC.createStereoPanner() : null;
    const bsh = AC.createWaveShaper(); bsh.curve = distCurve(3); bo.connect(bsh); bo2.connect(bsh); bsh.connect(bf); bf.connect(bg); if (bp) { bg.connect(bp); bp.connect(fxBus); } else bg.connect(fxBus);
    AU = { master, carBus, fxBus, nb, noise, low, high, sub, subG, intake, lp, eg, turbo, tg, skid, wind, road, burble, sirO, sirG, sirP, sirF, bo, bo2, bf, bg, bp, gear: 0, rpm: .2, lastThr: 0, shiftT: 0, blow: 0, rain };
  } catch (_) { AC = null; AU = null; }
}
function sfx(name, k) {
  if (!AC || !soundOn) return; k = k == null ? 1 : k; const t = AC.currentTime;
  const burst = (type, f, q, dur, vol, f2) => {
    const s = AC.createBufferSource(); s.buffer = AU.nb; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
    const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl); fl.connect(g); g.connect(AU.fxBus); s.start(t, Math.random()); s.stop(t + dur + .05);
  };
  const tone = (type, f0, f1, dur, vol, delay) => {
    const o = AC.createOscillator(), g = AC.createGain(), d = t + (delay || 0); o.type = type; o.frequency.setValueAtTime(f0, d); o.frequency.exponentialRampToValueAtTime(f1, d + dur);
    g.gain.setValueAtTime(vol, d); g.gain.exponentialRampToValueAtTime(.001, d + dur); o.connect(g); g.connect(AU.fxBus); o.start(d); o.stop(d + dur + .05);
  };
  if (name === 'crash') { const v = clamp(k, .2, 1); burst('lowpass', 1800, .8, .35 + v * .3, .5 * v + .2, 120); tone('sine', 110, 38, .35, .55 * v + .15); burst('highpass', 3500, .6, .18, .2 * v); }
  else if (name === 'good') { tone('triangle', 660, 660, .16, .18); tone('triangle', 880, 880, .22, .18, .12); tone('triangle', 1320, 1320, .3, .14, .24); }
  else if (name === 'bad') { tone('square', 190, 120, .28, .12); burst('lowpass', 900, .8, .18, .18, 200); }
  else if (name === 'honk') { tone('square', 420, 420, .32, .1); tone('square', 520, 520, .32, .08); }
  else if (name === 'shot') { burst('highpass', 1200, .7, .09, .3 * k); burst('lowpass', 900, .8, .14, .28 * k, 120); }
  else if (name === 'boom') { burst('lowpass', 1400, .7, .9, .8 * k, 60); tone('sine', 90, 28, .8, .7 * k); burst('highpass', 2500, .6, .15, .25 * k); }
  else if (name === 'rocket') { burst('bandpass', 600, 1.2, .6, .35, 2400); }
  else if (name === 'thud') { tone('sine', 140, 50, .22, .3); burst('lowpass', 700, .8, .12, .12); }
}
function audioTick(dt) {
  if (!AC || !AU) return;
  const play = soundOn && state === 'play' && !FOOT.on, t = AC.currentTime, A = AU, v = Math.abs(P.v), vmax = Math.max(20, P.vmax), th = P.th > 0 ? 1 : 0;
  A.carBus.gain.setTargetAtTime(volOf('car'), t, .05); A.fxBus.gain.setTargetAtTime(volOf('fx'), t, .05);
  const type = (carDef(CUR.id) || {}).type || 'hatch', E = ENG[type] || ENG.hatch;
  /* gearbox: the same gear and revs the physics uses */
  if (PHYS.gear !== A.gear) { A.shiftT = .16; A.gear = PHYS.gear; }
  A.shiftT = Math.max(0, A.shiftT - dt);
  let rpm = .18 + clamp(PHYS.rpm, 0, 1.05) * .82; if (th && v < 4) rpm = .3 + th * .25; if (A.shiftT > 0) rpm *= .72;
  A.rpm += (rpm - A.rpm) * Math.min(1, dt * 9);
  /* f: firings per second, from a slow idle to the limiter */
  const f = (27 + Math.pow(A.rpm, 1.15) * 150) * E[0], load = th ? 1 : .4, v8 = type === 'muscle' || type === 'monster';
  engineLoad(A.low, false, v8); engineLoad(A.high, true, v8);
  const up = clamp((A.rpm - .3) / .5, 0, 1);
  A.low.src.playbackRate.setTargetAtTime(f / A.low.base, t, .05); A.high.src.playbackRate.setTargetAtTime(f / A.high.base, t, .05);
  A.low.g.gain.setTargetAtTime(Math.cos(up * 1.571), t, .08); A.high.g.gain.setTargetAtTime(Math.sin(up * 1.571) * .7, t, .08);
  A.sub.frequency.setTargetAtTime(f, t, .05); A.subG.gain.setTargetAtTime(.25 * (1 - up * .7), t, .08);
  A.lp.frequency.setTargetAtTime(350 + A.rpm * E[1] * .7 * (.45 + .55 * load), t, .08);
  A.eg.gain.setTargetAtTime(play ? .2 + load * .2 + A.rpm * .08 : 0, t, .09);
  A.intake.fl.frequency.setTargetAtTime(250 + A.rpm * 900, t, .08); A.intake.g.gain.setTargetAtTime(play && th ? .015 + A.rpm * .04 : 0, t, .08);
  /* turbo whine and blow-off */
  const tv = play && (type === 'super' || type === 'coupe' || type === 'suv') ? (th ? A.rpm * A.rpm * .012 : 0) : 0; A.turbo.frequency.setTargetAtTime(1500 + A.rpm * 3200, t, .08); A.tg.gain.setTargetAtTime(tv, t, .08);
  if (A.lastThr && !th && A.rpm > .6 && play) { A.blow = .35; sfx('thud', .3); } A.lastThr = th;
  A.blow = Math.max(0, A.blow - dt);
  A.burble.fl.frequency.setTargetAtTime(110 + A.rpm * 120, t, .05); A.burble.g.gain.setTargetAtTime(play && !th && v > 12 && type !== 'hatch' ? .05 + (type === 'muscle' ? .05 : 0) : 0, t, .08);
  /* tyres, wind, road */
  const slip = v > 6 ? clamp((Math.abs(P.vl || 0) - 1.1) / 4, 0, 1) + (PHYS.brk > .9 && v > 18 ? .3 : 0) + ((keys.Space || tb.h) && v > 10 ? .5 : 0) : 0;
  A.skid.g.gain.setTargetAtTime(play ? clamp(slip, 0, 1) * .16 : 0, t, .04); A.skid.fl.frequency.setTargetAtTime(1100 + v * 28, t, .1);
  A.wind.g.gain.setTargetAtTime(play ? Math.pow(v / vmax, 2) * .15 : 0, t, .12); A.wind.fl.frequency.setTargetAtTime(300 + v * 34, t, .12);
  A.road.g.gain.setTargetAtTime(play ? clamp(v / 30, 0, 1) * .07 : 0, t, .1);
  A.rain.g.gain.setTargetAtTime(soundOn && state === 'play' ? ENV.rain * .12 : 0, t, .3);
  /* police siren with distance + pan */
  let near = 1e9, nc = null; for (const c of cops) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < near) { near = d; nc = c; } }
  const ph = (T * .9) % 2, sw = ph < 1 ? ph : 2 - ph; A.sirO.frequency.setTargetAtTime(620 + sw * 520, t, .02); A.sirF.frequency.setTargetAtTime(700 + sw * 700, t, .02);
  A.sirG.gain.setTargetAtTime(soundOn && state === 'play' && near < 260 ? .07 * Math.pow(1 - near / 260, 1.5) : 0, t, .1);
  const pan = (px, pz) => { const dx = px - P.x, dz = pz - P.z, r = camA + Math.PI / 2; return clamp((dx * Math.cos(r) + dz * Math.sin(r)) / (Math.hypot(dx, dz) + 1) , -1, 1); };
  if (A.sirP && nc) A.sirP.pan.setTargetAtTime(pan(nc.x, nc.z), t, .1);
  /* nearest rider (stunt / enduro) */
  let bn = 1e9, bb = null; for (const b of ST.pool) if (b.on && !b.down) { const d = Math.hypot(b.x - P.x, b.z - P.z); if (d < bn) { bn = d; bb = b; } }
  if (typeof updateEnduroAudio === 'function') { const e = updateEnduroAudio(); if (e && e.d < bn) { bn = e.d; bb = e; } }
  if (bb && bn < 170 && play) {
    const rev = bb.mode === 'wheelie' ? 1 : bb.mode === 'fish' ? .85 : bb.rev != null ? bb.rev : .55 + .25 * Math.sin(T * 3 + bb.th);
    A.bo.frequency.setTargetAtTime(70 + rev * 190, t, .04); A.bo2.frequency.setTargetAtTime(35 + rev * 95, t, .04); A.bf.frequency.setTargetAtTime(500 + rev * 1500, t, .05);
    A.bg.gain.setTargetAtTime(.12 * Math.pow(1 - bn / 170, 1.4), t, .08); if (A.bp) A.bp.pan.setTargetAtTime(pan(bb.x, bb.z), t, .1);
  } else A.bg.gain.setTargetAtTime(0, t, .1);
}
$('snd').addEventListener('click', () => { soundOn = !soundOn; $('snd').classList.toggle('off', !soundOn); });
