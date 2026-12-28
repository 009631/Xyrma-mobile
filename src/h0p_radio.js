/* ================= car radio (all station music is composed and synthesised here) + menu / pause theme ================= */
const MN = [0, 2, 3, 5, 7, 8, 10], MJ = [0, 2, 4, 5, 7, 9, 11];   // natural minor, major
/* prog: chord roots as scale degrees; rh: melody rhythms, [step, length] over one bar of 16 steps */
const STATIONS = [
  { id: 'phonk', name: 'Ночной Дрифт', tag: 'фонк', bpm: 132, scale: MN, key: 37, sw: 0, prog: [[0, 0, 5, 6], [0, 0, 3, 4], [0, 5, 0, 6]],
    rh: [[[0, 2], [3, 2], [6, 2], [8, 2], [11, 2], [14, 2]], [[0, 3], [3, 3], [6, 2], [10, 2], [12, 4]], [[0, 2], [2, 2], [6, 2], [8, 3], [12, 2], [14, 2]]] },
  { id: 'neon', name: 'Неон-84', tag: 'синтвейв', bpm: 102, scale: MN, key: 45, sw: 0, prog: [[0, 5, 2, 6], [0, 6, 5, 6], [5, 6, 0, 0], [0, 3, 5, 4]],
    rh: [[[0, 6], [6, 2], [8, 8]], [[0, 3], [3, 3], [6, 6], [12, 4]], [[2, 2], [4, 4], [8, 3], [11, 5]]] },
  { id: 'dance', name: 'Дискотека «Кварц»', tag: 'евродэнс 90-х', bpm: 138, scale: MN, key: 42, sw: 0, prog: [[0, 5, 6, 0], [0, 6, 5, 6], [5, 6, 0, 2]],
    rh: [[[0, 2], [3, 2], [6, 2], [8, 2], [10, 2], [12, 4]], [[0, 3], [3, 3], [6, 4], [10, 2], [14, 2]], [[2, 2], [4, 2], [6, 2], [10, 2], [12, 2], [14, 2]]] },
  { id: 'pop', name: 'Волна Нулевых', tag: 'поп 2000-х', bpm: 108, scale: MJ, key: 41, sw: .08, prog: [[0, 4, 5, 3], [5, 3, 0, 4], [0, 2, 3, 4], [3, 4, 2, 5]],
    rh: [[[0, 2], [2, 2], [4, 4], [10, 2], [12, 4]], [[1, 2], [3, 3], [6, 2], [8, 6]], [[0, 3], [3, 3], [6, 2], [8, 2], [11, 5]]] },
  { id: 'lofi', name: 'Тихий Двор', tag: 'лоу-фай', bpm: 76, scale: MJ, key: 39, sw: .28, prog: [[1, 4, 0, 5], [3, 2, 1, 0], [0, 5, 1, 4]],
    rh: [[[2, 4], [8, 3], [11, 5]], [[0, 6], [10, 2], [12, 4]], [[4, 2], [6, 6], [14, 2]]] }
];
/* song form: [part, bars] */
const FORM = [['intro', 8], ['verse', 16], ['build', 4], ['drop', 16], ['break', 8], ['verse', 8], ['build', 4], ['drop', 16], ['outro', 4]];

const RADIO = { g: null, bus: null, failed: false, on: false, idle: 0, timer: 0, files: [], order: [], fi: 0, ferr: 0, el: null, input: null, chip: null, label: null, pick: null, shown: '' };
const radioList = () => ['off', ...STATIONS.map(s => s.id), ...(window.XYRMA_APP ? [] : ['my'])];
const radioId = () => radioList().includes(SAVE.radio) ? SAVE.radio : SAVE.radio === 'my' ? 'off' : 'neon';
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

/* ---------- shared output: mix -> compressor -> volume -> speakers (apart from the engine's compressor) ---------- */
function radioGraph() {
  if (RADIO.g || RADIO.failed || !AC) return RADIO.g;
  try {
    const sr = AC.sampleRate, out = AC.createGain(), comp = AC.createDynamicsCompressor(), mix = AC.createGain();
    out.gain.value = 0; comp.threshold.value = -18; comp.ratio.value = 4; mix.connect(comp); comp.connect(out); out.connect(AC.destination);
    const noise = AC.createBuffer(1, sr, sr), nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const imp = AC.createBuffer(2, Math.floor(sr * 1.6), sr);
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
    const rev = AC.createConvolver(); rev.buffer = imp; rev.connect(mix);
    /* vinyl: faint hiss with rare clicks */
    const vinyl = AC.createBuffer(1, sr * 3, sr), vd = vinyl.getChannelData(0);
    for (let i = 0; i < vd.length; i++) vd[i] = (Math.random() * 2 - 1) * (Math.random() < .0004 ? .5 : .012);
    RADIO.g = { out, mix, rev, noise, vinyl };
  } catch (_) { RADIO.failed = true; }
  return RADIO.g;
}

/* ---------- instruments: b is the station bus ---------- */
function envGain(t, a, peak, hold, rel) {
  const g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setValueAtTime(peak, t + Math.max(a, hold)); g.gain.exponentialRampToValueAtTime(.0005, t + Math.max(a, hold) + rel); return g;
}
function send(node, b, o) {
  if (o.rev) { const s = AC.createGain(); s.gain.value = o.rev; node.connect(s); s.connect(b.rev); }
  if (o.dly) { const s = AC.createGain(); s.gain.value = o.dly; node.connect(s); s.connect(b.dly); }
}
function noiseHit(b, t, type, f, q, vol, dur, o) {
  const s = AC.createBufferSource(); s.buffer = RADIO.g.noise; s.loop = true;
  const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  const g = envGain(t, (o && o.a) || .001, vol, 0, dur); s.connect(fl); fl.connect(g); g.connect(b.drums); if (o) { send(g, b, o); if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + dur); }
  s.start(t, Math.random() * .8); s.stop(t + dur + .1);
}
function thump(b, t, f0, f1, vol, dur, type) {
  const o = AC.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + Math.min(.12, dur));
  const g = envGain(t, .002, vol, dur * .25, dur * .75); o.connect(g); g.connect(b.drums); o.start(t); o.stop(t + dur + .1);
}
function kick(b, t, v) {
  thump(b, t, 160, 46, .9 * v, .28); noiseHit(b, t, 'highpass', 3000, .7, .12 * v, .015);
  b.duck.gain.setValueAtTime(b.depth, t); b.duck.gain.linearRampToValueAtTime(1, t + b.step * 3);   // sidechain pumping
}
function snare(b, t, v, wet) { thump(b, t, 230, 160, .3 * v, .12, 'triangle'); noiseHit(b, t, 'highpass', 1400, .7, .38 * v, .17, { rev: wet }); }
function clap(b, t, v) { for (let i = 0; i < 3; i++) noiseHit(b, t + i * .012, 'bandpass', 1500, 1.1, .42 * v, i < 2 ? .02 : .16, i < 2 ? null : { rev: .35 }); }
function hat(b, t, v, open) { noiseHit(b, t, 'highpass', 7600, .8, .16 * v, open ? .2 : .035); }
/* a synth note: detuned oscillators -> filter with its own envelope -> amplitude envelope */
function note(b, t, m, dur, o) {
  const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = o.q || .8;
  const c = o.cut || 3000; fl.frequency.setValueAtTime(c * (o.env || 1), t); fl.frequency.exponentialRampToValueAtTime(c, t + (o.ft || .15));
  const g = envGain(t, o.a || .005, o.vol, dur, o.r || .08), end = t + Math.max(o.a || .005, dur) + (o.r || .08) + .05;
  for (const [type, det, oct] of o.osc) {
    const s = AC.createOscillator(); s.type = type; s.detune.value = det; const f = midiHz(m + (oct || 0));
    if (o.slide) { s.frequency.setValueAtTime(midiHz(m + o.slide + (oct || 0)), t); s.frequency.exponentialRampToValueAtTime(f, t + .07); } else s.frequency.setValueAtTime(f, t);
    s.connect(fl); s.start(t); s.stop(end);
  }
  let node = fl;
  if (o.dist) { const sh = AC.createWaveShaper(); sh.curve = distCurve(o.dist); fl.connect(sh); node = sh; }
  node.connect(g); g.connect(o.dry ? b.drums : b.duck); send(g, b, o);
}
/* electric piano: two-operator FM with a fading bell attack */
function epiano(b, t, m, dur, vol) {
  const f = midiHz(m), c = AC.createOscillator(), md = AC.createOscillator(), mg = AC.createGain();
  c.frequency.value = f; md.frequency.value = f; mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(f * .15, t + .6); md.connect(mg); mg.connect(c.frequency);
  const g = envGain(t, .008, vol, dur, .5); c.connect(g); g.connect(b.duck); send(g, b, { rev: .3 });
  for (const s of [c, md]) { s.start(t); s.stop(t + dur + .6); }
}
/* phonk cowbell: two squares through a band filter */
function cowbell(b, t, m, vol) {
  const fl = AC.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = midiHz(m) * 1.5; fl.Q.value = 1.4;
  const g = envGain(t, .002, vol, .03, .24);
  for (const k of [1, 1.483]) { const s = AC.createOscillator(); s.type = 'square'; s.frequency.value = midiHz(m) * k; s.connect(fl); s.start(t); s.stop(t + .4); }
  fl.connect(g); g.connect(b.duck); send(g, b, { rev: .22, dly: .18 });
}

/* ---------- composer: every song gets its own key, chords and two motifs ---------- */
const pickOne = a => a[Math.floor(Math.random() * a.length)];
function makeMotif(rhythms) {
  const bars = [pickOne(rhythms), pickOne(rhythms)]; let d = pickOne([0, 2, 4]);
  return bars.map(rh => rh.map(([s, len]) => {
    d += pickOne([-2, -1, -1, 1, 1, 2, 0]); if (d < -2) d += 3; if (d > 7) d -= 3;
    if (s % 8 === 0) d = [0, 2, 4, 7].reduce((a, c) => Math.abs(c - d) < Math.abs(a - d) ? c : a);   // strong beats land on the chord
    return { s, len, d };
  }));
}
function newSong(b) {
  b.n++; b.form = 0; b.bar = 0; b.key = b.st.key + pickOne([0, 0, 2, -2, 3]);
  b.prog = pickOne(b.st.prog); b.A = makeMotif(b.st.rh); b.B = makeMotif(b.st.rh); b.hats = Math.floor(Math.random() * 3);
}
const degree = (b, d) => b.key + 12 * Math.floor(d / 7) + b.st.scale[((d % 7) + 7) % 7];
function radioBus(st) {
  const g = RADIO.g, step = 60 / st.bpm / 4;
  const out = AC.createGain(), tone = AC.createBiquadFilter(), drums = AC.createGain(), duck = AC.createGain(), dly = AC.createDelay(1), fb = AC.createGain(), dlp = AC.createBiquadFilter(), rev = AC.createGain();
  tone.type = 'lowpass'; tone.frequency.value = st.id === 'lofi' ? 3600 : 18000; drums.connect(tone); duck.connect(tone); tone.connect(out); out.connect(g.mix);
  dly.delayTime.value = step * 3; fb.gain.value = .34; dlp.type = 'lowpass'; dlp.frequency.value = 2600; dly.connect(dlp); dlp.connect(fb); fb.connect(dly); dlp.connect(tone);
  rev.connect(g.rev);
  const b = { st, step, out, tone, drums, duck, dly, rev, depth: st.id === 'lofi' ? .7 : st.id === 'neon' || st.id === 'pop' ? .55 : .32, next: AC.currentTime + .15, i: 0, n: 0, crackle: null };
  if (st.id === 'lofi') { const s = AC.createBufferSource(); s.buffer = g.vinyl; s.loop = true; s.connect(out); s.start(); b.crackle = s; }
  newSong(b); return b;
}
function radioDrop() {
  const b = RADIO.bus; if (!b) return; RADIO.bus = null;
  b.out.gain.setTargetAtTime(0, AC.currentTime, .05);
  setTimeout(() => { try { if (b.crackle) b.crackle.stop(); b.out.disconnect(); b.rev.disconnect(); } catch (_) {} }, 500);
}

/* one sixteenth note of the arrangement */
function playStep(b, t) {
  const id = b.st.id, [part, bars] = FORM[b.form], s = b.i, bar = b.bar, S = b.step;
  const full = part === 'drop', verse = part === 'verse', build = part === 'build', intro = part === 'intro', brk = part === 'break', outro = part === 'outro';
  const root = b.prog[bar % 4], chord = (id === 'lofi' ? [0, 2, 4, 6] : [0, 2, 4]).map(k => degree(b, root + k));
  const low = degree(b, root) - (degree(b, root) - b.key > 7 ? 12 : 0), fill = bar === bars - 1 && s >= 12;
  const beat = full || verse || (intro && bar >= 4) || outro, secondDrop = full && b.form > 4;
  if (s === 0 && bar === 0) {
    b.tone.frequency.setValueAtTime(id === 'lofi' ? 3600 : intro ? 1800 : 18000, t);
    if (intro) b.tone.frequency.exponentialRampToValueAtTime(id === 'lofi' ? 3600 : 16000, t + S * 16 * bars);
    if (full) noiseHit(b, t, 'highpass', 4500, .5, .22, 1.6, { rev: .4 });
    if (build) noiseHit(b, t, 'bandpass', 400, 1.5, .25, S * 16 * bars, { a: S * 16 * bars * .95, to: 8000 });
  }
  /* drums */
  if (build) {
    const every = bar < 2 ? 4 : bar < 3 ? 2 : 1;
    if (s % every === 0) snare(b, t, .35 + .5 * (bar * 16 + s) / 64, .2);
    if (s % 4 === 0 && bar < 3) kick(b, t, .8);
  } else if (id === 'phonk') {
    if (beat && (s === 0 || s === 10 || (full && (s === 7 || (bar % 2 && s === 14))))) kick(b, t, 1);
    if (beat && s === 8) { clap(b, t, 1); snare(b, t, .6, .15); }
    if (!brk && (s % 2 === 0 || (full && bar % 4 === 3 && s > 11))) hat(b, t, s % 4 ? .6 : .9, s === 14 && b.hats === 1);
  } else if (id === 'lofi') {
    if (beat && (s === 0 || s === 9 || (bar % 2 && s === 7))) kick(b, t, .6);
    if (beat && (s === 4 || s === 12)) snare(b, t, .42, .25);
    if (beat && s % 2 === 0) hat(b, t, .25 + Math.random() * .3);
  } else {
    const four = id !== 'pop' || full;
    if (beat && (four ? s % 4 === 0 : s === 0 || s === 7 || s === 10)) kick(b, t, 1);
    if (beat && !intro && (s === 4 || s === 12)) { if (id === 'neon') snare(b, t, 1, .7); else clap(b, t, 1); }
    if (beat && id === 'dance' && s % 4 === 2) hat(b, t, 1.2, true);
    if (beat && (id === 'dance' ? s % 4 !== 2 && full : s % 2 === 0 || (full && b.hats === 2))) hat(b, t, s % 4 === 2 ? .8 : .45);
  }
  if (fill && !build && !brk && !outro) snare(b, t, .25 + (s - 12) * .12, .2);
  /* bass */
  const bassOn = verse || full || (intro && bar >= 6) || outro;
  if (bassOn) {
    if (id === 'phonk') { if (s === 0 || s === 10 || (full && s === 7)) note(b, t, low - 12, S * (s === 0 ? 6 : 3), { osc: [['sine', 0], ['triangle', 0, 12]], vol: .42, dist: 3.5, cut: 700, slide: s === 10 ? 5 : 12, r: .15 }); }
    else if (id === 'neon') { if (s % 2 === 0) note(b, t, low - 12 + (s % 8 === 6 ? 12 : 0), S * 1.6, { osc: [['sawtooth', -6], ['square', 6, -12]], vol: .17, cut: 500, env: 4, q: 3 }); }
    else if (id === 'dance') { if (s % 4 === 2 || (full && s % 4 === 3)) note(b, t, low - 12 + (s % 4 === 3 ? 12 : 0), S * .9, { osc: [['sawtooth', -5], ['square', 5]], vol: .2, cut: 650, env: 4, q: 4, dry: true }); }
    else if (id === 'pop') { const k = { 0: 0, 3: 0, 6: 12, 10: 0, 14: 7 }[s]; if (k != null) note(b, t, low - 12 + k, S * 2.2, { osc: [['triangle', 0], ['sawtooth', 0]], vol: .22, cut: 420, env: 3.5 }); }
    else if (s === 0 || s === 10) note(b, t, low - 12 + (s ? 7 : 0), S * (s ? 4 : 8), { osc: [['sine', 0], ['triangle', 0]], vol: .3, cut: 500, a: .02, r: .2 });
  }
  /* chords */
  if (id === 'lofi') { if (!build && (s === 0 || (s === 11 && bar % 2))) chord.forEach((m, k) => epiano(b, t + k * .018, m + 12, S * (s ? 4 : 9), .085)); }
  else if (s === 0 && !(id === 'dance' && full) && !(id === 'phonk' && !(intro || brk))) chord.forEach(m => note(b, t, m + 12, S * 15, { osc: [['sawtooth', -11], ['sawtooth', 11]], vol: id === 'pop' && !brk ? .028 : .045, cut: brk ? 2400 : 1300, a: .25, r: .4, rev: .5 }));
  if (id === 'dance' && full && (s === 0 || s === 3 || s === 6 || s === 10 || s === 12)) chord.forEach(m => note(b, t, m + 12, S * 1.3, { osc: [['sawtooth', -14], ['sawtooth', 0, 12], ['sawtooth', 14]], vol: .045, cut: 3800, env: 2, rev: .3 }));
  if (id === 'pop' && (verse || full) && s % 4 === 2) chord.forEach(m => note(b, t, m + 24, S, { osc: [['triangle', 0], ['square', 7]], vol: .03, cut: 2500, env: 3, rev: .25 }));
  /* arpeggio */
  if ((id === 'neon' && (intro || full || brk)) || (id === 'dance' && (verse || intro))) {
    const m = chord[[0, 1, 2, 1][s % 4]] + (s % 8 < 4 ? 24 : 36);
    note(b, t, m, S * .7, { osc: [['square', 0]], vol: full ? .028 : .045, cut: 900 + 2600 * (bar % 8) / 8, env: 2.5, dly: .3, rev: .15 });
  }
  /* lead: phrase A A' A B; verses keep it sparse, drops play all of it */
  const lead = full || brk || (verse && (id === 'phonk' || bar % 8 >= 4)) || (intro && id === 'phonk') || (outro && bar < 2);
  if (!lead) return;
  const phrase = bar % 4, motif = phrase === 3 ? b.B : b.A;
  for (const n of motif[bar % 2]) {
    if (n.s !== s) continue;
    const last = n === motif[bar % 2][motif[bar % 2].length - 1];
    const d = root + n.d + (phrase === 1 && last ? pickOne([-1, 1, 2]) : 0), m = degree(b, d) + 24, dur = S * n.len * .9;
    if (id === 'phonk') { cowbell(b, t, m + 12, full ? .24 : .15); if (secondDrop && s % 8 === 0) cowbell(b, t + S, m + 24, .07); }
    else if (id === 'neon') note(b, t, m, dur, { osc: [['sawtooth', -8], ['square', 8]], vol: .08, cut: 2400, env: 2, a: .02, r: .2, dly: .35, rev: .3, slide: n.len > 4 ? -2 : 0 });
    else if (id === 'dance') note(b, t, m, dur, { osc: [['sawtooth', -18], ['sawtooth', 0], ['sawtooth', 18]], vol: brk ? .05 : .075, cut: brk ? 2000 : 5000, env: 1.5, dly: .28, rev: .3 });
    else if (id === 'pop') note(b, t, m, dur, { osc: [['triangle', 0], ['sawtooth', 9]], vol: .09, cut: 1800, env: 3, a: .012, dly: .22, rev: .28 });
    else epiano(b, t, m, dur, .14);
    if (secondDrop && id !== 'phonk') note(b, t, m + 12, dur, { osc: [['square', 0]], vol: .022, cut: 4000, rev: .3 });
  }
}
/* lay out every step up to `until` (audio clock) */
function radioSchedule(until) {
  const b = RADIO.bus; if (!b) return;
  if (b.next < AC.currentTime - .1) b.next = AC.currentTime + .05;   // after a stall, carry on from now without a burst
  while (b.next < until) {
    playStep(b, b.next + (b.i % 2 ? b.step * b.st.sw : 0));
    b.next += b.step;
    if (++b.i === 16) { b.i = 0; if (++b.bar >= FORM[b.form][1]) { b.bar = 0; if (++b.form >= FORM.length) newSong(b); } }
  }
}
function radioPump() {
  if (!RADIO.on || !RADIO.bus) return;
  try { radioSchedule(AC.currentTime + .2); } catch (e) { RADIO.failed = true; RADIO.on = false; console.warn('radio', e); }
}

/* ---------- fades for <audio> elements ---------- */
function fadeEl(el, target, dt, rate) {
  const v = el.volume, n = target > v ? Math.min(target, v + rate * dt) : Math.max(target, v - rate * dt);
  el.volume = clamp(n, 0, 1);
  if (!target && (el.volume < .005 || el.volume === v) && !el.paused) el.pause();   // some phones ignore volume
}
function playEl(el) { try { const p = el.play(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }

/* ---------- "my radio": the player's own files, kept only while the page is open ---------- */
function myLoad() {
  if (!RADIO.files.length) return;
  try {
    if (!RADIO.el) {
      const el = RADIO.el = new Audio();
      el.addEventListener('ended', () => myNext());
      el.addEventListener('playing', () => { RADIO.ferr = 0; });
      el.addEventListener('error', () => { if (++RADIO.ferr < RADIO.files.length) myNext(); });
    }
    if (RADIO.el.src) URL.revokeObjectURL(RADIO.el.src);
    RADIO.el.src = URL.createObjectURL(RADIO.files[RADIO.order[RADIO.fi]]); RADIO.el.volume = 0;
  } catch (_) {}
}
function myNext() { RADIO.fi = (RADIO.fi + 1) % RADIO.files.length; myLoad(); }
function myChosen(list) {
  RADIO.files = Array.from(list || []); if (!RADIO.files.length) return;
  RADIO.order = RADIO.files.map((_, i) => i).sort(() => Math.random() - .5); RADIO.fi = RADIO.ferr = 0; myLoad(); radioLabel();
}

/* ---------- the chip at the top of the screen ---------- */
function radioLabel() {
  const id = radioId(), st = STATIONS.find(s => s.id === id);
  const text = st ? '♫ ' + st.name + ' · ' + st.tag : id === 'my' ? '♫ Моё радио' + (RADIO.files.length ? '' : ' · нет файлов') : '♫ Радио выкл';
  if (text !== RADIO.shown) { RADIO.shown = text; RADIO.label.textContent = text; RADIO.chip.classList.toggle('off', id === 'off'); }
  RADIO.pick.hidden = id !== 'my';
}
function radioNext() {
  const l = radioList(); SAVE.radio = l[(l.indexOf(radioId()) + 1) % l.length]; saveGame(); radioLabel();
  if (AC && soundOn && radioGraph()) try { noiseHit({ drums: RADIO.g.mix }, AC.currentTime, 'bandpass', 1800, .8, .06, .16); } catch (_) {}   // tuning hiss
}
function radioUI() {
  const css = document.createElement('style');
  css.textContent = '#radio{position:absolute;left:46%;transform:translateX(-50%);top:calc(var(--sat) + 10px);z-index:4;display:flex;gap:4px;max-width:24%}' +
    '#radio button{min-height:28px;border-radius:14px;border:1px solid var(--line);background:var(--panel);font-weight:800;font-size:11px;padding:4px 12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}' +
    '#radio.off button{opacity:.55}body.has-compass #radio{top:calc(var(--sat) + 58px)}#app.narrow #radio{left:37%;max-width:18%}body.gar #radio{display:none}';
  (document.head || document.body).appendChild(css);
  const chip = RADIO.chip = document.createElement('div'); chip.id = 'radio'; chip.hidden = true;
  const label = RADIO.label = document.createElement('button'), pick = RADIO.pick = document.createElement('button');
  label.setAttribute('aria-label', 'Сменить радиостанцию'); pick.textContent = 'Файлы'; pick.hidden = true;
  chip.appendChild(label); chip.appendChild(pick); $('app').appendChild(chip);
  tap(label, () => { radioNext(); if (label.blur) label.blur(); });
  if (!window.XYRMA_APP) {
    const input = RADIO.input = document.createElement('input'); input.type = 'file'; input.accept = 'audio/*'; input.multiple = true; input.hidden = true;
    input.addEventListener('change', () => myChosen(input.files)); chip.appendChild(input);
    tap(pick, () => { if (input.click) input.click(); if (pick.blur) pick.blur(); });
  }
  /* on a computer the mouse is captured while driving, so there is a key as well */
  addEventListener('keydown', e => { if (e.code === 'KeyR' && !e.repeat && state === 'play' && !FOOT.on) radioNext(); });
  radioLabel();
}

/* ---------- theme: one track once in the menu or pause, then at least two minutes of silence ---------- */
const THEME = { files: ['music/theme.mp3', 'music/theme-vocal.mp3'], i: 0, el: null, playing: false, wait: 0, gesture: false, vol: .25 };
const themeRest = () => { THEME.playing = false; THEME.wait = performance.now() + 120000 + Math.random() * 60000; };
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { THEME.gesture = true; });
function themeStart() {
  try {
    const file = THEME.files[THEME.i % THEME.files.length], el = THEME.el = new Audio(file); el.volume = 0; THEME.playing = true; THEME.i++;
    const fail = err => {
      if (THEME.el !== el) return; const name = err && err.name; if (name === 'AbortError') return;
      THEME.playing = false; THEME.el = null;
      if (name === 'NotAllowedError') { THEME.gesture = false; THEME.i--; }   // wait for the next tap
      else THEME.files = THEME.files.filter(f => f !== file);   // no such file: leave it out
    };
    el.addEventListener('ended', () => { if (THEME.el === el) themeRest(); });
    el.addEventListener('error', fail);
    const p = el.play(); if (p && p.catch) p.catch(fail);
  } catch (_) { THEME.playing = false; THEME.files = []; }
}
function themeTick(dt) {
  if (typeof Audio !== 'function') return;
  const want = soundOn && volOf('music') > 0 && !document.hidden && (state === 'menu' || state === 'map' || state === 'settings');
  if (THEME.playing) {
    const el = THEME.el, left = el.duration - el.currentTime;
    fadeEl(el, want ? THEME.vol * volOf('music') * (left < 3 ? Math.max(0, left / 3) : 1) : 0, dt, THEME.vol / 1.5);
    if (!want && el.paused) themeRest();
  } else if (want && THEME.gesture && THEME.files.length && performance.now() >= THEME.wait) themeStart();
}

/* ---------- once per frame ---------- */
function radioTick(dt) {
  themeTick(dt);
  const driving = state === 'play' && !FOOT.on, id = radioId(), want = driving && soundOn && !document.hidden;
  RADIO.chip.hidden = !driving; if (driving) radioLabel();
  if (RADIO.el && RADIO.files.length) {
    const on = want && id === 'my';
    if (on && RADIO.el.paused) playEl(RADIO.el);
    if (on || !RADIO.el.paused) fadeEl(RADIO.el, on ? .3 * volOf('music') : 0, dt, .5);
  }
  const st = STATIONS.find(s => s.id === id), g = st && want ? radioGraph() : RADIO.g;
  if (!g || RADIO.failed) return;
  try {
    if (RADIO.bus && RADIO.bus.st !== st) radioDrop();
    const on = !!st && want;
    if (on && !RADIO.bus) RADIO.bus = radioBus(st);
    g.out.gain.setTargetAtTime(on ? .26 * volOf('music') : 0, AC.currentTime, on ? .4 : .2);
    RADIO.idle = on ? 0 : RADIO.idle + dt; RADIO.on = !!RADIO.bus && RADIO.idle < 1;   // keep playing through the fade-out
    if (RADIO.on && !RADIO.timer) RADIO.timer = setInterval(radioPump, 40);
    if (!RADIO.on && RADIO.timer) { clearInterval(RADIO.timer); RADIO.timer = 0; }
    radioPump();
  } catch (e) { RADIO.failed = true; console.warn('radio', e); }
}
/* frames stop in a hidden window or a minimised app, so the audio elements are paused from xyrmaPause */
function radioHush() {
  if (RADIO.el) RADIO.el.pause();
  if (THEME.playing && THEME.el) { THEME.el.pause(); themeRest(); }
}
radioUI();
