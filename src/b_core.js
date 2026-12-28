/* ================= constants & helpers ================= */
const B = 140, R = 30, N = 12, WS = N * B, HR = R / 2, BS = B - R;
const PARK = { on: false };     // a parkour run is in progress
const XW = -HR - 450;   // western edge of the world: the far mountains lie beyond the city grid
const rand = n => Math.floor(Math.random() * n);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
function h(i, j, s = 0) { const x = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); }
const C = hex => new THREE.Color(hex);
const nodeOf = (x, z) => [clamp(Math.round(x / B), 0, N), clamp(Math.round(z / B), 0, N)];
function randNode(f, mn, mx) {
  for (let k = 0; k < 80; k++) {
    const i = rand(N + 1), j = rand(N + 1), d = Math.abs(i - f[0]) + Math.abs(j - f[1]);
    if (d >= mn && d <= mx && nodeOK(i, j)) return [i, j];
  }
  for (let k = 0; k < 400; k++) { const i = rand(N + 1), j = rand(N + 1); if (nodeOK(i, j)) return [i, j]; }
  return [5, 5];
}
const NEON = ['#ff3d81', '#2ee6d6', '#ffb02e', '#8f6bff', '#4ade80'];
const WALLS = ['#e9d9c8', '#c9d3e6', '#d8c6dd', '#b9d8d4', '#e8c9b8', '#cfd2d8', '#a9b5cc', '#f0e2cf'];
const CARCOL = ['#c8d1dc', '#7f8ea3', '#d9a441', '#4f7cac', '#a34a5a', '#5b8c6a', '#e6e1d6', '#2e3a4d'];
const TYPES = [
  { n: 'Курьерская доставка', a: 'Заберите посылку', b: 'Доставьте заказ' },
  { n: 'Такси', a: 'Подберите пассажира', b: 'Высадите у цели' },
  { n: 'Ночная смена', a: 'Заберите выручку', b: 'Отвезите в банк' }
];

/* ================= renderer, scene, sky ================= */
const cv = $('c');
/* a computer: keyboard and mouse, no on-screen controls */
const PC = !window.XYRMA_APP && !(window.XV && window.XV.touch);
if (PC) document.body.classList.add('pc');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const HORIZON = '#f0a182';
scene.background = C(HORIZON);
scene.fog = new THREE.Fog(C(HORIZON), 110, 1100);
const camera = new THREE.PerspectiveCamera(62, 1, 1.2, 3200);
function resize() { renderer.setSize(VW(), VH(), false); camera.aspect = VW() / VH(); camera.updateProjectionMatrix(); }
if (!window.XV) addEventListener('resize', resize);
resize();

const SUN = new THREE.Vector3(.5, .32, -.8).normalize();
const hemi = new THREE.HemisphereLight(C('#ffc9a8'), C('#3b3350'), .85), amb = new THREE.AmbientLight(C('#6b5a8a'), .35);
scene.add(hemi); scene.add(amb);
const sun = new THREE.DirectionalLight(C('#ffa66b'), 1.15);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 320 });
sun.shadow.bias = -.0005; sun.shadow.normalBias = .4;
scene.add(sun); scene.add(sun.target);

/* graphics: full on a computer, lighter on a phone (can be changed in the settings) */
const GFX = { mode: '', far: 1, px: 0, t: 0, n: 0, last: 0 };
const setSharp = px => { GFX.px = px; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, px)); resize(); };
/* light mode stays sharp while the phone keeps up: if the frame rate stays low, the resolution steps down */
function watchFps(now) {
  const d = (now - GFX.last) / 1000; GFX.last = now;
  if (GFX.mode !== 'low' || d <= 0 || d > .25) return;
  GFX.t += d; GFX.n++;
  if (GFX.t < 4) return;
  if (GFX.n / GFX.t < 27 && GFX.px > 1.25) setSharp(Math.max(1.25, GFX.px - .25));
  GFX.t = GFX.n = 0;
}
function setGfx(mode) {
  if (GFX.mode === mode) return;
  const low = mode === 'low'; GFX.mode = mode; GFX.far = low ? .65 : 1.25;
  sun.castShadow = !low; sun.shadow.mapSize.set(2048, 2048);
  GFX.t = GFX.n = 0; setSharp(low ? 1.75 : 2.5);
}

const sky = new THREE.Mesh(new THREE.SphereGeometry(2800, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: C('#2b2f6b') }, mid: { value: C('#b4577f') }, bot: { value: C(HORIZON) }, sd: { value: SUN.clone() }, gl: { value: 1 } },
  vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: 'uniform vec3 top;uniform vec3 mid;uniform vec3 bot;uniform vec3 sd;uniform float gl;varying vec3 vP;void main(){float y=vP.y;vec3 c=mix(bot,mid,smoothstep(-0.02,0.22,y));c=mix(c,top,smoothstep(0.2,0.75,y));float s=max(dot(normalize(vP),normalize(sd)),0.0);c+=(vec3(1.0,0.55,0.25)*pow(s,18.0)*0.8+vec3(1.0,0.85,0.55)*pow(s,500.0)*1.5)*gl;gl_FragColor=vec4(c,1.0);}'
}));
sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);

/* ================= geometry merger ================= */
const UB = (() => { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); g.translate(0, .5, 0);
  return { P: g.attributes.position.array, N: g.attributes.normal.array, U: g.attributes.uv.array }; })();
class Merger {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  tri(a, b, c, col, ua, ub, uc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const pts = [a, b, c], uvs = [ua, ub, uc];
    for (let k = 0; k < 3; k++) { const p = pts[k], u = uvs[k]; this.p.push(p[0], p[1], p[2]); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); this.u.push(u ? u[0] : 0, u ? u[1] : 0); }
  }
  quad(a, b, c, d, col, ua, ub, uc, ud) { this.tri(a, b, c, col, ua, ub, uc); this.tri(a, c, d, col, ua, uc, ud); }
  box(x, y, z, w, hh, d, col, ry = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry), n = UB.P.length / 3;
    for (let i = 0; i < n; i++) {
      const sx = UB.P[i * 3] * w, sy = UB.P[i * 3 + 1] * hh, sz = UB.P[i * 3 + 2] * d;
      this.p.push(x + sx * cs + sz * sn, y + sy, z - sx * sn + sz * cs);
      const nx = UB.N[i * 3], nz = UB.N[i * 3 + 2];
      this.n.push(nx * cs + nz * sn, UB.N[i * 3 + 1], -nx * sn + nz * cs);
      this.c.push(col.r, col.g, col.b); this.u.push(UB.U[i * 2], UB.U[i * 2 + 1]);
    }
  }
  geo(g, m, col) {
    const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(m);
    const P = q.attributes.position.array, Nn = q.attributes.normal.array;
    for (let i = 0; i < P.length / 3; i++) { this.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); this.n.push(Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2]); this.c.push(col.r, col.g, col.b); this.u.push(0, 0); }
    q.dispose();
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    return g;
  }
}
function extrude(M, pts, z0, z1, c) {
  const n = pts.length;
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; M.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], c); }
  for (let i = 1; i < n - 1; i++) {
    M.tri([pts[0][0], pts[0][1], z1], [pts[i][0], pts[i][1], z1], [pts[i + 1][0], pts[i + 1][1], z1], c);
    M.tri([pts[0][0], pts[0][1], z0], [pts[i + 1][0], pts[i + 1][1], z0], [pts[i][0], pts[i][1], z0], c);
  }
}
const mat4 = new THREE.Matrix4();
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);

