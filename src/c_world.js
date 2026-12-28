/* ================= window textures ================= */
function windowTextures() {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 512; return c; };
  const a = mk(), e = mk(), ga = a.getContext('2d'), ge = e.getContext('2d');
  ga.fillStyle = '#d3d6df'; ga.fillRect(0, 0, 512, 512); ge.fillStyle = '#000'; ge.fillRect(0, 0, 512, 512);
  const lit = ['#ffd890', '#ffeab8', '#ffc978', '#a9d6ff'];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const x = i * 64, y = j * 64, on = Math.random() < .4;
    ga.fillStyle = 'rgba(0,0,0,.10)'; ga.fillRect(x, y + 60, 64, 4);
    if (on) { const c = lit[rand(lit.length)]; ga.fillStyle = c; ga.fillRect(x + 11, y + 13, 42, 38); ge.fillStyle = c; ge.fillRect(x + 11, y + 13, 42, 38); }
    else { const g = ga.createLinearGradient(x, y + 13, x + 42, y + 51); g.addColorStop(0, '#46587a'); g.addColorStop(1, '#1d2740'); ga.fillStyle = g; ga.fillRect(x + 11, y + 13, 42, 38); }
    ga.fillStyle = 'rgba(255,255,255,.18)'; ga.fillRect(x + 31, y + 13, 2, 38);
  }
  const t1 = new THREE.CanvasTexture(a), t2 = new THREE.CanvasTexture(e);
  for (const t of [t1, t2]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  return { map: t1, emi: t2 };
}
function asphaltTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#2b2e36'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { const v = 30 + rand(26); g.fillStyle = 'rgb(' + v + ',' + (v + 2) + ',' + (v + 8) + ')'; g.fillRect(rand(128), rand(128), 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(WS / 8, WS / 8); t.anisotropy = 4; return t;
}

/* ================= world data ================= */
const lots = [];   // per block: [{x0,x1,z0,z1,h}]
const markers = {};
function blockedAt(x, z) {
  const ci = Math.floor((x - HR) / B), cj = Math.floor((z - HR) / B);
  for (let i = ci; i <= ci + 1; i++) for (let j = cj; j <= cj + 1; j++) {
    if (i < 0 || j < 0 || i >= N || j >= N) continue;
    for (const L of lots[i * N + j]) if (x > L.x0 - 1 && x < L.x1 + 1 && z > L.z0 - 1 && z < L.z1 + 1 && L.h > 2) return true;
  }
  return false;
}

function addBuilding(W, Rf, x, z, w, d, y0, hgt, color, uo, vo) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, ya = y0, yb = y0 + hgt, cu = 4, cvv = 3.6;
  const face = (p0, p1, p2, p3, L) => {
    const u0 = uo / 8, u1 = (uo + L / cu) / 8, v0 = (vo + ya / cvv) / 8, v1 = (vo + yb / cvv) / 8;
    W.quad(p0, p1, p2, p3, color, [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
  };
  face([x0, ya, z1], [x1, ya, z1], [x1, yb, z1], [x0, yb, z1], w);
  face([x1, ya, z0], [x0, ya, z0], [x0, yb, z0], [x1, yb, z0], w);
  face([x1, ya, z1], [x1, ya, z0], [x1, yb, z0], [x1, yb, z1], d);
  face([x0, ya, z0], [x0, ya, z1], [x0, yb, z1], [x0, yb, z0], d);
  Rf.quad([x0, yb, z1], [x1, yb, z1], [x1, yb, z0], [x0, yb, z0], C('#4b4e59'));
}

