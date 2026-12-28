/* ================= western mountains and the two winding pass roads ================= */
const MT_HW = 6, MT_CELL = 30, MT_GRID = new Map(), MT_ROADS = [];
/* [x, z, height] control points; both ends meet the straight highway x = 2B at height 0 */
const MT_CTRL = [
  [[280,70,0],[252,70,0],[232,82,.6],[222,110,2],[222,200,7],[222,285,12],[212,310,13.5],[194,320,14.5],[176,310,15.5],[167,285,17],[167,200,22],[167,125,27],[157,100,28.5],[139,90,29.5],[121,100,30.5],[112,125,32],[112,200,36.5],[112,285,41],[102,310,42.5],[84,320,43.5],[66,310,44.5],[57,285,46],[57,200,50],[57,125,53],[44,97,54],[24,100,55],[14,135,55],[14,230,55],[14,350,55],[14,480,54],[18,570,51],[35,622,48.5],[60,630,47],[75,600,45],[75,510,40],[75,420,35],[86,388,33],[105,376,32],[124,388,31],[135,420,29],[135,510,24],[135,600,19],[146,630,17.5],[165,642,16.5],[184,630,15.5],[195,600,14],[195,515,10],[195,430,5.5],[210,392,2.5],[245,380,.3],[280,380,0]],
  [[280,790,0],[250,790,0],[215,798,2],[180,820,6],[165,860,10],[180,900,14],[212,928,17],[224,970,20],[205,1008,23],[165,1022,26],[125,1042,29],[106,1080,32],[122,1122,34],[165,1140,35],[205,1166,33],[218,1210,29],[196,1245,25],[152,1256,22],[122,1282,19],[120,1322,15],[148,1353,10],[198,1362,5],[245,1360,.3],[280,1360,0]],
  /* western range: a long loop behind the old mountains, joined to both passes and to the end of the highway */
  [[14,350,55],[-40,350,55],[-110,322,55],[-200,292,56],[-290,312,54],[-350,385,48],[-340,465,40],[-260,500,34],[-170,482,28],[-118,540,21],[-170,600,15],[-260,612,11],[-302,658,5],[-250,697,1],[-180,700,0],[-90,700,0],[24,700,0]],
  [[24,700,0],[-90,700,0],[-160,712,0],[-235,752,4],[-300,795,11],[-328,870,19],[-282,928,26],[-190,922,31],[-130,962,34],[-150,1040,38],[-240,1070,42],[-300,1140,44],[-250,1218,42],[-150,1208,39],[-80,1150,36],[-20,1095,33],[40,1084,32],[106,1080,32]]
];
const MT_PEAKS = [[-10,30,90,80],[-25,300,112,80],[-15,560,88,70],[45,880,98,95],[30,1055,132,120],[52,1235,104,95],[105,1385,58,65],[215,1085,40,50],[-200,150,135,130],[-420,470,120,130],[-215,835,95,100],[-390,1020,130,120],[-380,1300,140,150],[-140,1350,90,100],[-400,200,110,130]];
function mtInit() {
  if (MT_ROADS.length) return;
  for (const ctl of MT_CTRL) {
    const pts = [], n = ctl.length, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let k = 0; k < n - 1; k++) {
      const a = ctl[Math.max(0, k - 1)], b = ctl[k], c = ctl[k + 1], d = ctl[Math.min(n - 1, k + 2)], m = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4));
      for (let q = 0; q < m; q++) { const t = q / m; pts.push({ x: cr(a[0], b[0], c[0], d[0], t), z: cr(a[1], b[1], c[1], d[1], t), h: Math.max(0, cr(a[2], b[2], c[2], d[2], t)) }); }
    }
    const e = ctl[n - 1]; pts.push({ x: e[0], z: e[1], h: e[2] }); MT_ROADS.push(pts);
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      for (let i = Math.floor((Math.min(a.x, b.x) - 50) / MT_CELL); i <= Math.floor((Math.max(a.x, b.x) + 50) / MT_CELL); i++)
        for (let j = Math.floor((Math.min(a.z, b.z) - 50) / MT_CELL); j <= Math.floor((Math.max(a.z, b.z) + 50) / MT_CELL); j++) { const key = i * 1000 + j; if (!MT_GRID.has(key)) MT_GRID.set(key, []); MT_GRID.get(key).push([a, b]); }
    }
  }
}
/* nearest pass road: distance d, its height there h, and a smooth blend of the roads around */
function mtNear(x, z) {
  const list = MT_GRID.get(Math.floor(x / MT_CELL) * 1000 + Math.floor(z / MT_CELL)); if (!list) return null;
  let d = 1e9, h = 0, sw = 0, sh = 0, lo = 1e9;
  for (const s of list) {
    const a = s[0], b = s[1], vx = b.x - a.x, vz = b.z - a.z, t = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1), 0, 1), dx = x - a.x - vx * t, dz = z - a.z - vz * t, q = Math.sqrt(dx * dx + dz * dz), y = a.h + (b.h - a.h) * t;
    if (q < d) { d = q; h = y; }
    if (q < MT_HW + 11 && y < lo) lo = y;
    const w = 1 / Math.pow(q + 3, 6); sw += w; sh += w * y;
  }
  return { d, h, lo: lo < 1e9 ? lo : h, avg: sh / sw };
}
const mtOnRoad = (x, z, pad) => { if (x > 282) return false; const r = mtNear(x, z); return !!r && r.d < MT_HW + (pad || 0); };
const mtArea = (x, z) => x < 273 && z < 1440 && (x < -HR || Math.abs(z - 5 * B) > HR);
function mtHeight(x, z) {
  const n = tFbm(x * 1.7, z * 1.7);
  let m = 6 + 40 * sstep(265, 40, x) + 22 * sstep(0, -200, x);
  for (const p of MT_PEAKS) { const q = 1 - Math.hypot(x - p[0], z - p[1]) / (p[3] * 1.5); if (q > 0) m = Math.max(m, p[2] * Math.pow(q, 1.25)); }
  m *= .62 + n * .76;
  const fade = sstep(0, 55, 272 - x) * sstep(0, 60, Math.abs(z - 5 * B) - HR) * sstep(-8, 45, z) * sstep(0, 55, 1440 - z) * sstep(0, 130, x - XW);
  m *= fade;
  const r = mtNear(x, z);
  if (r) { const base = Math.min(r.h, r.lo) + (r.avg - Math.min(r.h, r.lo)) * sstep(19, 28, r.d); m = base - .35 + (m - base + .35) * sstep(19, 48, r.d); }
  return Math.max(.04, m);
}
function mtColor(x, z, h, ny) {
  const v = tNoise(x * .08, z * .08), mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const k = clamp(h / 60, 0, 1); let c = [.24 + k * .1, .41 - k * .04, .2 + k * .05];
  c = mix3(c, [.44, .42, .39], Math.max(sstep(.8, .55, ny), sstep(68, 90, h) * .8));
  c = mix3(c, [.9, .93, .98], sstep(76, 92, h + v * 10) * sstep(.35, .6, ny));
  return new THREE.Color(c[0] + v * .045, c[1] + v * .05, c[2] + v * .035);
}
/* asphalt ribbon, centre line, edge lines and roadside posts */
function mtBuildRoads() {
  const tar = C('#363a45'), line = C('#e8e9ee'), mid = C('#e8b93a'), bank = C('#77706a'), post = C('#eef0f4'), red = C('#d8403a');
  for (const pts of MT_ROADS) {
    const side = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [-(b.z - a.z) / l, (b.x - a.x) / l]; });
    const at = (i, o, up) => [pts[i].x + side[i][0] * o, pts[i].h + up, pts[i].z + side[i][1] * o];
    for (let i = 0; i < pts.length - 1; i++) {
      const M = chunkAt(pts[i].x, pts[i].z).Tr, strip = (o0, o1, up, col) => M.quad(at(i, o0, up), at(i, o1, up), at(i + 1, o1, up), at(i + 1, o0, up), col);
      strip(-MT_HW, MT_HW, .09, tar); strip(-MT_HW + .35, -MT_HW + .65, .11, line); strip(MT_HW - .65, MT_HW - .35, .11, line); if (i % 3) strip(-.15, .15, .11, mid);
      for (const s of [-1, 1]) M.quad(at(i, s * (s < 0 ? MT_HW + 1.6 : MT_HW), s < 0 ? -.7 : .09), at(i, s * (s < 0 ? MT_HW : MT_HW + 1.6), s < 0 ? .09 : -.7), at(i + 1, s * (s < 0 ? MT_HW : MT_HW + 1.6), s < 0 ? .09 : -.7), at(i + 1, s * (s < 0 ? MT_HW + 1.6 : MT_HW), s < 0 ? -.7 : .09), bank);
      for (const s of [-1, 1]) {
        const o = s * (MT_HW + 1.6), q0 = at(i, o, -.7), q1 = at(i + 1, o, -.7), y0 = Math.min(q0[1], meshY(q0[0], q0[2]) - .4), y1 = Math.min(q1[1], meshY(q1[0], q1[2]) - .4);
        const b0 = [q0[0], y0, q0[2]], b1 = [q1[0], y1, q1[2]];
        if (q0[1] - y0 > .05 || q1[1] - y1 > .05) { if (s < 0) M.quad(b0, q0, q1, b1, bank); else M.quad(q0, b0, b1, q1, bank); }
        /* guard rail where the ground beside the road falls away */
        const e0 = at(i, s * (MT_HW + .9), 0), e1 = at(i + 1, s * (MT_HW + .9), 0), far = at(i, s * (MT_HW + 6), 0);
        if (pts[i].x < 262 && pts[i].h - meshY(far[0], far[2]) > 2.2) {
          const len = Math.hypot(e1[0] - e0[0], e1[2] - e0[2]), n = Math.max(1, Math.ceil(len / 1.5)), V = chunkAt(e0[0], e0[2]).Vg;
          for (let j = 0; j < n; j++) { const t = j / n, x = e0[0] + (e1[0] - e0[0]) * t, z = e0[2] + (e1[2] - e0[2]) * t, y = e0[1] + (e1[1] - e0[1]) * t, r = mtNear(x, z); if (r && r.d < MT_HW + .6) continue; addStatic({ t: 1, x, z, r: .55 }); if (j % 2 === 0) V.box(x, y - .3, z, .18, 1.1, .18, post); }
          for (const [u0, u1] of [[.5, .78]]) M.quad([e0[0], e0[1] + u0, e0[2]], [e1[0], e1[1] + u0, e1[2]], [e1[0], e1[1] + u1, e1[2]], [e0[0], e0[1] + u1, e0[2]], post), M.quad([e1[0], e1[1] + u0, e1[2]], [e0[0], e0[1] + u0, e0[2]], [e0[0], e0[1] + u1, e0[2]], [e1[0], e1[1] + u1, e1[2]], post);
        }
      }
      if (i % 3 === 0 && pts[i].x < 262) for (const s of [-1, 1]) { const q = at(i, s * (MT_HW + .9), 0), o_ = mtNear(q[0], q[2]); if (o_ && o_.d < MT_HW + .4) continue; const V = chunkAt(q[0], q[2]).Vg; V.box(q[0], q[1] - .1, q[2], .22, .9, .22, post); V.box(q[0], q[1] + .8, q[2], .24, .2, .24, red); }
    }
  }
}
