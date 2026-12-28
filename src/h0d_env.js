/* ================= day / night and weather (one source for the scene and the radar) =================
   АНАЛОГ: в игре был только закат, поэтому добавлены смена суток и погода, за которыми следует палитра радара. */
const ENV = { hour: 18.4, cur: 'clear', wt: 70, cloud: 0, rain: 0, fog: 0, day: .5, warm: 1, rainGeo: null, rainMesh: null, rgb: {} };
const MOUNTS = [], MOUNT_COL = '#4b3a63';
const DAY_SEC = 600;   // length of a full day in real seconds
const NIGHTK = ['#070b1f', '#141a3a', '#262c4e', '#5a6a9a', '#1a1c2c', .6, '#3a4470', .4, '#9fb4ff', .35, .75, 0, 0, 1.35];
const DAYK = ['#2f7fd6', '#86bfee', '#cfe8f7', '#dceeff', '#7a7a6a', .9, '#9aa4b8', .32, '#fff4e0', 1.2, .95, 1, 0, .15];
const SKYK = [
  [0, NIGHTK], [5, NIGHTK],
  [7, ['#3b4a8a', '#d98a86', '#ffc39a', '#ffd0b8', '#463c52', .8, '#7a6a90', .35, '#ffb27a', .9, .22, .55, .7, .8]],
  [10, DAYK], [16, DAYK],
  [18.5, ['#2b2f6b', '#b4577f', '#f0a182', '#ffc9a8', '#3b3350', .85, '#6b5a8a', .35, '#ffa66b', 1.15, .32, .5, 1, 1.1]],
  [21, NIGHTK], [24, NIGHTK]
];
const hexRGB = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const grey = (c, t) => { const g = c[0] * .3 + c[1] * .55 + c[2] * .15; return mix3(c, [g, g, g * 1.05], t); };
const WX = { clear: [0, 0, 0], cloudy: [.85, 0, 0], rain: [1, 1, 0], fog: [.55, 0, 1] };
const WX_NAMES = { clear: 'Ясно', cloudy: 'Облачно', rain: 'Дождь', fog: 'Туман' };
function sampleSky(h_) {
  let i = 0; while (i < SKYK.length - 2 && SKYK[i + 1][0] <= h_) i++;
  const a = SKYK[i], b = SKYK[i + 1], t = clamp((h_ - a[0]) / (b[0] - a[0] || 1), 0, 1);
  return a[1].map((v, k) => typeof v === 'string' ? mix3(hexRGB(v), hexRGB(b[1][k]), t) : v + (b[1][k] - v) * t);
}
function makeWeather() {
  const n = 800, arr = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 70, y = Math.random() * 30, z = (Math.random() - .5) * 70; arr.set([x, y, z, x + .12, y + 1.1, z], i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  ENV.rainGeo = g; ENV.rainMesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b9cdea', transparent: true, opacity: .45, depthWrite: false }));
  ENV.rainMesh.frustumCulled = false; ENV.rainMesh.visible = false; scene.add(ENV.rainMesh);
}
function updateEnv(dt, running) {
  /* the garage is lit like a showroom so paint and parts show their true colour */
  const show = state === 'garage', tm = show ? 'day' : SAVE.tod || 'auto', wm = show ? 'clear' : SAVE.wx || 'auto', hour0 = ENV.hour;
  if (tm === 'auto') { if (running) ENV.hour = (ENV.hour + dt * 24 / DAY_SEC) % 24; }
  else ENV.hour = tm === 'day' ? 13 : tm === 'night' ? 23 : 18.4;
  if (wm === 'auto') {
    if (running) ENV.wt -= dt;
    if (ENV.wt <= 0) { const list = ['clear', 'clear', 'clear', 'cloudy', 'cloudy', 'rain', 'fog']; ENV.cur = list[rand(list.length)]; ENV.wt = 55 + Math.random() * 60; if (running) toast('Погода меняется: ' + WX_NAMES[ENV.cur].toLowerCase(), ''); }
  } else ENV.cur = wm;
  const tg = WX[ENV.cur] || WX.clear, k = show ? 1 : Math.min(1, dt * (wm === 'auto' ? .25 : 1.6));
  ENV.cloud += (tg[0] - ENV.cloud) * k; ENV.rain += (tg[1] - ENV.rain) * k; ENV.fog += (tg[2] - ENV.fog) * k;
  const s = sampleSky(ENV.hour), c = ENV.cloud, r = ENV.rain, f = ENV.fog, dim = 1 - .25 * r;
  const sc = v => { const q = grey(v, .65 * c); return [q[0] * dim, q[1] * dim, q[2] * dim]; };
  const top = sc(s[0]), mid = sc(s[1]), bot = sc(s[2]), hazy = mix3(bot, [.62 * s[11] + .1, .65 * s[11] + .11, .7 * s[11] + .16], f * .75);
  const set = (col, v) => col.setRGB(v[0], v[1], v[2]);
  ENV.day = s[11]; ENV.warm = s[12] * (1 - c * .8); ENV.rgb.sky = hazy;
  set(scene.background, hazy); set(scene.fog.color, hazy);
  /* the mountains stand beyond the fog range, so they fade into the sky by hand */
  const veil = clamp(f * 1.7 + r * .7 + c * .25, 0, 1), far = mix3(hexRGB(MOUNT_COL), hazy, veil);
  for (const m of MOUNTS) { set(m.material.color, far); m.visible = veil < .97; }
  scene.fog.near = 110 - 85 * f - 40 * r; scene.fog.far = (1100 - 600 * r - 830 * f * (1 - r * .3)) * GFX.far;
  const U = sky.material.uniforms; set(U.top.value, mix3(top, hazy, f * .8)); set(U.mid.value, mix3(mid, hazy, f * .85)); set(U.bot.value, hazy);
  U.gl.value = (1 - c * .9) * (1 - f * .8) * (s[11] > 0 ? 1 : .15);
  SUN.set(.5, s[10], -.8).normalize(); U.sd.value.copy(SUN);
  set(hemi.color, grey(s[3], .5 * c)); set(hemi.groundColor, s[4]); hemi.intensity = s[5] * (1 - .12 * c);
  set(amb.color, s[6]); amb.intensity = s[7];
  set(sun.color, grey(s[8], .6 * c)); sun.intensity = s[9] * (1 - .65 * c);
  if (MATS.W) MATS.W.emissiveIntensity = s[13] + .25 * c * s[11];
  const rm = ENV.rainMesh;
  if (rm) {
    rm.visible = r > .05;
    if (rm.visible) {
      rm.material.opacity = .45 * r; rm.position.set(camera.position.x, Math.max(0, camera.position.y - 12), camera.position.z);
      const a = ENV.rainGeo.attributes.position, p = a.array, fall = dt * 34;
      for (let i = 0; i < p.length; i += 6) { p[i + 1] -= fall; p[i + 4] -= fall; if (p[i + 1] < 0) { p[i + 1] += 30; p[i + 4] += 30; } }
      a.needsUpdate = true;
    }
  }
  if (show && (SAVE.tod || 'auto') === 'auto') ENV.hour = hour0;   // the city clock is not touched
}
