
/* ================= ui ================= */
const el = { cash: $('cash'), where: $('where'), stars: $('stars'), hp: $('hp'), spd: $('spd'), mt: $('mt'), ms: $('ms'), mtime: $('mtime'), arrow: $('arrowSvg') };
const starEls = [...el.stars.children], cache = {};
function setText(key, node, v) { if (cache[key] !== v) { cache[key] = v; node.textContent = v; } }
function toast(m, k) { if (k === 'bad') sfx('bad'); else if (k === 'good') sfx('good'); const t = $('toast'); t.textContent = m; t.className = k || ''; void t.offsetWidth; t.classList.add('show'); }
let camA = 0;
function missionTarget() { if (mission.stage === 0 && mission.ap) return mission.ap; const n = mission.stage === 0 ? mission.a : mission.b; return { x: n[0] * B, z: n[1] * B }; }
/* make and model shown on the dial for three seconds after getting into a car */
const BADGE = { hatch: ['Городской', 'Хэтч'], sedan: ['Бриз', 'Седан'], suv: ['Атлас', 'Внедорожник'], pickup: ['Рабочий', 'Пикап'], muscle: ['Ураган', 'Мускул'], coupe: ['Вираж', 'Купе'], super: ['Зенит', 'Суперкар'],
  van: ['Маршрут', 'Фургон'], taxi: ['Городское', 'Такси'], bus: ['Городской', 'Автобус'], retro: ['Комета', 'Ретро'], drift: ['Сакура', 'Купе'], monster: ['Гром', 'Монстр-трак'], hyper: ['Стрела', 'Гиперкар'], gold: ['Золотой', 'Император'], phantom: ['Фантом', 'X'],
  h72: ['Хаяте', '72 «Сэнсэй»'], h85: ['Хаяте', 'RS 85'], h92: ['Хаяте', 'GT 92 «Ронин»'], h99: ['Хаяте', 'GT-Z 99'], h10: ['Хаяте', 'X «Император»'] };
const GAUGE = { car: '', until: 0 };
function updateGauge() {
  const car = FOOT.on ? '' : CUR.id || SAVE.car, box = $('speed'), now = performance.now();
  if (state === 'play' && car !== GAUGE.car) {
    GAUGE.car = car;
    if (car) { const b = BADGE[car] || ['', carDef(car).name]; $('cmake').textContent = b[0]; $('cmodel').textContent = b[1]; GAUGE.until = now + 3000; }
  }
  box.classList.toggle('named', now < GAUGE.until);
  const v = DR.on ? Math.hypot(P.v, P.vl) : Math.abs(P.v);   // sideways the car still moves at full speed
  $('sparc').style.strokeDashoffset = (100 - clamp(v / (P.vmax || 60), 0, 1) * 100).toFixed(1);
  $('rpmarc').style.strokeDashoffset = (100 - clamp(PHYS.rpm, 0, 1) * 100).toFixed(1);
  setText('gear', $('gear'), P.v < -.3 ? 'R' : v < .3 ? 'N' : String(PHYS.gear + 1));
  $('espbtn').classList.toggle('off', !espOn());
}
const LIGHT_NAMES = ['Выкл', 'Ближний', 'Дальний'];
function lightUI() { const m = headMode(), b = $('lightbtn'); b.setAttribute('data-m', m); b.setAttribute('aria-label', 'Фары: ' + LIGHT_NAMES[m].toLowerCase()); setText('light', $('lighttxt'), LIGHT_NAMES[m]); }
function cycleLights() {
  if (state !== 'play' || FOOT.on) return;
  SAVE.lights = (headMode() + 1) % 3; saveGame(); aimHeads(P.hl); lightUI(); sfx('thud', .15);
}
$('lightbtn').addEventListener('click', () => { cycleLights(); $('lightbtn').blur(); });
addEventListener('keydown', e => { if (e.code === 'KeyL' && !e.repeat) cycleLights(); });
$('espbtn').addEventListener('click', () => { if (state === 'play') toggleEsp(); $('espbtn').blur(); });
function updateHud() {
  $('usebtn').classList.toggle('plain', $('usebtn').textContent === 'Выйти');
  setText('cash', el.cash, '$' + cash.toLocaleString('ru-RU'));
  const hh = Math.floor(ENV.hour), mi = Math.floor((ENV.hour - hh) * 6) * 10;
  setText('where', el.where, areaAt(P.x, P.z) + ' · ' + hh + ':' + String(mi).padStart(2, '0'));
  setText('spd', el.spd, Math.round(Math.abs(P.v) * 3.6));
  updateGauge(); lightUI();
  const st = Math.ceil(heat - 1e-6);
  if (cache.st !== st) { cache.st = st; starEls.forEach((s, i) => s.classList.toggle('on', i < st)); }
  el.stars.classList.toggle('hot', seen && st > 0);
  const hp = Math.max(0, P.hp / P.hpMax * 100);
  el.hp.style.width = hp + '%'; el.hp.style.background = hp > 55 ? 'var(--ok)' : hp > 25 ? 'var(--amber)' : 'var(--hot)';
  const o = objective();
  if (RACE.on) {
    setText('mt', el.mt, 'Уличная гонка');
    setText('ms', el.ms, 'Место ' + racePlace() + ' из 4 · отметка ' + (RACE.i + 1) + '/' + RACE.cps.length + ' · ' + fmtDist(routeLen(NAV.objRoute || [P, o])));
    setText('mtime', el.mtime, '');
  } else if (mission) {
    setText('mt', el.mt, mission.type.n);
    setText('ms', el.ms, (mission.stage === 0 ? (mission.ap ? 'Груз внутри: ' + insideOf(mission.ap.x, mission.ap.z).name : mission.type.a) : mission.type.b) + ' · ' + fmtDist(routeLen(NAV.objRoute || [P, o])));
    if (mission.stage === 1) { const s = Math.max(0, Math.ceil(mission.t)); setText('mtime', el.mtime, s + ' c'); el.mtime.classList.toggle('low', s <= 8); }
    else setText('mtime', el.mtime, '');
  } else { setText('mt', el.mt, 'Заказ'); setText('ms', el.ms, 'Ищем новый вызов…'); setText('mtime', el.mtime, ''); }
  if (o) el.arrow.style.transform = 'rotate(' + ((Math.atan2(o.z - P.z, o.x - P.x) - camA) * 180 / Math.PI).toFixed(1) + 'deg)';
}

/* ================= garage: try anything on first, pay only when you press «Купить» ================= */
const garage = $('garage'), gb = $('gbody');
let gtab = 'cars', gback = 'menu';
const TRY = { car: null, cart: {} };   // what is on the preview car but not bought
const c0 = id => carDef(id).col;
const UPGRADE = { eng: 'Двигатель', hnd: 'Подвеска и шины', arm: 'Броня кузова' };
const PARTS = Object.assign({ tyre: 'шины', sp: 'спойлер', kit: 'расширение', rim: 'диски', rc: 'цвет дисков', neon: 'неон', col: 'цвет кузова', col2: 'цвет крыши', fin: 'покрытие', fb: 'передний бампер', rb: 'задний бампер', sk: 'пороги', hood: 'капот', hlc: 'цвет фар', tint: 'тонировка' }, UPGRADE);
const GSEC = [['paint', 'Покраска'], ['bumper', 'Бамперы'], ['body', 'Обвес'], ['wheel', 'Колёса'], ['light', 'Свет'], ['glass', 'Стёкла']];
let gsec = 'paint';
/* the camera turns once to the part being chosen (angle from the nose of the car), then stays still */
const GVIEW = { paint: .75, bumper: .55, fb: .55, rb: 2.6, body: 1.35, sk: 1.57, hood: .4, sp: 2.5, wheel: 1.45, light: .3, glass: 1.2 };
const garageView = k => { if (GVIEW[k] !== undefined) LOOK.yaw = GVIEW[k] - .75; };
const viewId = () => TRY.car || SAVE.car;
const viewTune = () => Object.assign({}, tune(viewId()), TRY.cart);
const trying = () => viewId() !== SAVE.car || Object.keys(TRY.cart).length > 0;
/* purchase keys a change needs: upgrades are bought level by level */
function keysFor(id, f, v) {
  if (!UPGRADE[f]) return [[f + v, carDef(id).look && carDef(id).look[f] === v ? 0 : Array.isArray(PRICE[f]) ? PRICE[f][v] : f === 'col' ? (v === c0(id) ? 0 : PRICE.paint) : f === 'col2' ? (v ? PRICE.paint : 0) : v ? PRICE[f] : 0]];
  const out = []; for (let n = tune(id)[f] + 1; n <= v; n++) out.push([f + n, PRICE[f][n - 1]]);
  return out;
}
const partPrice = (id, f, v) => keysFor(id, f, v).reduce((sum, [key, price]) => sum + (SAVE.bought[key + '@' + id] ? 0 : price), 0);
function tryCost() {
  const id = viewId();
  return (SAVE.own[id] ? 0 : carDef(id).price) + Object.keys(TRY.cart).reduce((sum, f) => sum + partPrice(id, f, TRY.cart[f]), 0);
}
function clearTry() { TRY.car = null; TRY.cart = {}; }
function showTry() { const hp = P.hp; if (trying()) rebuildPlayer({ id: viewId(), tn: viewTune() }); else rebuildPlayer(); P.hp = Math.min(hp, P.hpMax); renderGarage(); }
function act(a, v) {
  if (a === 'car') { TRY.car = v === SAVE.car ? null : v; TRY.cart = {}; showTry(); return; }
  const own = tune(viewId())[a];
  let val = v;
  if (UPGRADE[a]) { const cur = a in TRY.cart ? TRY.cart[a] : own; val = cur >= 3 ? own : cur + 1; }   // each tap tries the next level
  else if (a !== 'col' && a !== 'col2') val = +v;
  if (val === own) delete TRY.cart[a]; else TRY.cart[a] = val;
  garageView(a); showTry();
}
function buyTry() {
  if (!trying()) return;
  const id = viewId(), total = tryCost();
  if (cash < total) { toast('Не хватает $' + (total - cash), 'bad'); return; }
  cash -= total; SAVE.own[id] = 1;
  for (const f in TRY.cart) for (const [key] of keysFor(id, f, TRY.cart[f])) SAVE.bought[key + '@' + id] = 1;
  Object.assign(tune(id), TRY.cart); SAVE.car = id; CUR.id = id; CUR.stolen = false; CUR.tn = null; for (const v of PARKED) v.mine = false; clearTry();
  rebuildPlayer(); P.hp = P.hpMax; saveGame(); renderGarage();
  toast(total ? 'Куплено −$' + total : 'Установлено', 'good');
}
function opt(a, v, label, id) {
  const eq = tune(id)[a] === v, on = TRY.cart[a] === v, price = partPrice(id, a, v);
  return '<button class="op' + (on ? ' try' : eq ? ' on' : '') + '" data-a="' + a + '" data-v="' + v + '">' + label + '<i>' + (eq ? 'Стоит' : price ? '$' + price : 'Есть') + '</i></button>';
}
function renderGarage() {
  const id = viewId(), own = tune(id), tn = viewTune(), c = carDef(id);
  $('gcash').textContent = '$' + cash.toLocaleString('ru-RU'); $('gtitle').textContent = c.name;
  $('gstats').innerHTML = meters(stats(id, tn), trying() ? stats(SAVE.car) : null); $('gstats').hidden = gtab === 'look';
  const sws = (f, cols, names) => '<div class="sws">' + cols.map((x, v) => { const val = f === 'col' || f === 'col2' ? x : v; return '<button class="sw' + (TRY.cart[f] === val ? ' try' : own[f] === val ? ' on' : '') + '" data-a="' + f + '" data-v="' + val + '" style="background:' + (x || 'transparent') + '" aria-label="' + (names ? names[v] : x || 'нет') + '">' + (x ? '' : '✕') + '</button>'; }).join('') + '</div>';
  const ops = (f, names) => '<div class="ops">' + names.map((n, v) => opt(f, v, n, id)).join('') + '</div>';
  document.querySelectorAll('#gtabs button').forEach(b => b.classList.toggle('on', b.dataset.t === gtab));
  let h_ = '';
  if (gtab === 'cars') {
    h_ = CARS.filter(k => k.shop !== false || SAVE.own[k.id]).map(k => { const s2 = stats(k.id), has = SAVE.own[k.id], eq = k.id === SAVE.car; return '<button class="car' + (k.id === TRY.car ? ' try' : eq ? ' on' : '') + '" data-a="car" data-v="' + k.id + '"><b' + (k.rare ? ' style="color:' + TIERS[k.rare].col + '"' : '') + '>' + k.name + '</b><span>' + Math.round(s2.vmax * 3.6) + ' км/ч · прочность ' + s2.hp + '</span><i>' + (eq ? 'Выбрана' : has ? 'Есть' : '$' + k.price) + '</i></button>'; }).join('');
  } else if (gtab === 'perf') {
    for (const f in UPGRADE) {
      const n = own[f], m = tn[f];
      h_ += '<button class="op' + (m > n ? ' try' : '') + '" data-a="' + f + '"' + (n >= 3 ? ' disabled' : '') + '>' + UPGRADE[f] + ' · ур. ' + n + (m > n ? ' → ' + m : '') + '<i>' + (n >= 3 ? 'Максимум' : '$' + partPrice(id, f, m > n ? m : n + 1)) + '</i></button>';
    }
  } else {
    const names = partNames(c.type);
    h_ = '<div class="chips">' + GSEC.map(x => '<button class="chip' + (x[0] === gsec ? ' on' : '') + '" data-sec="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
    if (gsec === 'paint') h_ += '<h4>Цвет кузова</h4>' + sws('col', PAINT) + '<h4>Крыша и зеркала</h4>' + sws('col2', [''].concat(PAINT)) + '<h4>Покрытие</h4>' + ops('fin', FINISHES);
    else if (gsec === 'bumper') h_ += '<h4>Передний бампер</h4>' + ops('fb', names.fb) + '<h4>Задний бампер</h4>' + ops('rb', names.rb);
    else if (gsec === 'body') h_ += '<h4>Пороги</h4>' + ops('sk', names.sk) + '<h4>Расширение арок</h4>' + ops('kit', ['Нет', 'Спорт', 'Широкое']) + '<h4>Капот</h4>' + ops('hood', HOODS) + '<h4>Спойлер</h4>' + ops('sp', ['Нет', 'Лип', 'Крыло', 'GT']);
    else if (gsec === 'wheel') h_ += '<h4>Диски</h4>' + ops('rim', RIM_STYLES) + '<h4>Цвет дисков</h4>' + ops('rc', RIM_COLS.map(n => n[0])) + '<h4>Шины</h4>' + ops('tyre', ['Стандарт', 'Дрифт · мягкая резина']);
    else if (gsec === 'light') h_ += '<h4>Цвет фар</h4>' + sws('hlc', HL_COLS.map(x => x[1]), HL_COLS.map(x => x[0])) + '<h4>Неоновая подсветка</h4>' + sws('neon', NEONS);
    else h_ += '<h4>Тонировка</h4>' + ops('tint', TINTS);
  }
  gb.innerHTML = h_;
  $('try').hidden = !trying();
  if (trying()) {
    const names = (TRY.car && !SAVE.own[id] ? [c.name] : []).concat(Object.keys(TRY.cart).map(f => PARTS[f].toLowerCase())), total = tryCost();
    $('trytext').textContent = 'Примерка' + (names.length ? ': ' + names.join(', ') : '');
    $('tryok').textContent = total ? 'Купить $' + total : 'Поставить';
  }
}
gb.addEventListener('click', e => { const sec = e.target.closest('button[data-sec]'); if (sec) { gsec = sec.dataset.sec; garageView(gsec); renderGarage(); return; }
  const b = e.target.closest('button[data-a]'); if (b && !b.disabled) act(b.dataset.a, b.dataset.v); });
$('gtabs').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) { gtab = b.dataset.t; gb.scrollTop = 0; renderGarage(); } });
$('tryok').addEventListener('click', buyTry);
$('tryno').addEventListener('click', () => { clearTry(); showTry(); });
/* the 3D view is shifted so the car stays in the part of the screen that menus do not cover */
function applyView() {
  const w = VW(), hh = VH(), shift = state === 'garage' ? .23 : state === 'settings' ? .27 : state === 'menu' ? -.14 : 0;
  if (shift) camera.setViewOffset(w, hh, w * shift, 0, w, hh); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
if (window.XV) window.XV.on = () => { resize(); applyView(); MAP.dirty = true; }; else addEventListener('resize', applyView);

/* ================= missions, heat, endings ================= */
function newMission() {
  const f = nodeOf(P.x, P.z), a = randNode(f, 2, 5), b = randNode(a, 5, 10);
  mission = { type: TYPES[rand(TYPES.length)], stage: 0, a, b, t: 0, total: 0, reward: 0 };
  if (INTERIORS.length && Math.random() < .3) {   // the parcel waits inside a building: the radar switches to its floor plan
    const q = INTERIORS[rand(INTERIORS.length)]; mission.ap = { x: q.cx + (Math.random() < .5 ? -.55 : .55) * q.hw, z: q.cz + (Math.random() < .5 ? -.4 : .4) * q.hd };
  }
}
function addHeat(v) { heat = clamp(heat + v, 0, 5); }
function saveBest() { if (cash > best) best = cash; saveGame(); }
function resetPlayer() { pkStop(false); restoreOwnCar(); P.x = 5 * B - 40; P.z = 5 * B + 3.7; P.a = 0; P.v = 0; P.y = 0; P.gv = 0; P.air = false; P.vy = 0; P.hp = P.hpMax; camA = 0; snapCam = true; resetPhys(); }
function endRun(msg, fine) {
  toast(msg, 'bad'); cash = Math.max(0, cash - fine); resetPlayer(); heat = 0; bust = 0;
  for (const c of cops) scene.remove(c.m); cops.length = 0; mission = null; mdelay = 1.6;
  if (RACE.on) stopRace(); if (GANG.on) stopGang(); saveGame();
}
function spawnCop() {
  const f = nodeOf(P.x, P.z), n = randNode(f, 3, 6), grp = trafficMesh('cop', '#eef1f6'), k = copBodyGeo;
  const r = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, .7), redMat), b = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, .7), blueMat);
  r.position.set(k.barX, k.roofY + .13, -.4); b.position.set(k.barX, k.roofY + .13, .4); grp.add(r, b); scene.add(grp);
  cops.push({ x: n[0] * B, z: n[1] * B, a: 0, v: 0, hl: k.hl, hw: k.hw, nx: n[0], ny: n[1], px: -99, py: -99, esc: 0, m: grp });
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function copTarget(c) {
  if (Math.hypot(P.x - c.x, P.z - c.z) < 55) return { x: P.x, z: P.z };
  if (Math.hypot(c.nx * B - c.x, c.ny * B - c.z) < 18) {
    const px = Math.round(P.x / B), py = Math.round(P.z / B);
    let bestN = null, bs = 1e9;
    for (const [dx, dy] of DIRS) {
      const nx = c.nx + dx, ny = c.ny + dy;
      if (nx < 0 || ny < 0 || nx > N || ny > N || (nx === c.px && ny === c.py) || !segKept(dx ? 0 : 1, dx ? c.ny : c.nx, dx ? Math.min(c.nx, nx) : Math.min(c.ny, ny))) continue;
      const s = Math.abs(nx - px) + Math.abs(ny - py) + Math.random() * .3;
      if (s < bs) { bs = s; bestN = [nx, ny]; }
    }
    if (!bestN) bestN = (c.px >= 0 && nodeOK(c.px, c.py)) ? [c.px, c.py] : [c.nx, c.ny];
    c.px = c.nx; c.py = c.ny; c.nx = bestN[0]; c.ny = bestN[1];
  }
  return { x: c.nx * B, z: c.ny * B };
}

/* a pursuer slows for the junction ahead and for any sharp change of direction */
function cornerSpeed(c, turn, chasing, top) {
  let v = top;
  if (!chasing) v = Math.min(v, 14 + Math.max(0, Math.hypot(c.nx * B - c.x, c.ny * B - c.z) - 20) * .45);
  if (Math.abs(turn) > .5) v = Math.min(v, 12);
  return v;
}

/* ================= update ================= */
function update(dt, play) {
  T += dt; WAVE.value = T;
  for (const p of peds) {
    p.moved = 0;
    if (p.down > 0) { p.down -= dt; if (p.down <= 0) { const ub = randUrban(); p.i = ub[0]; p.j = ub[1]; p.t = Math.random(); pedPlace(p); } }
    else {
      p.fl = (play && !FOOT.on && Math.hypot(P.x - p.x, P.z - p.z) < 22 && Math.abs(P.v) > 18) ? 1 : Math.max(0, p.fl - dt);
      p.t = (p.t + p.dir * p.sp * (1 + Math.min(1, p.fl) * 1.8) * dt / (4 * PL) + 1) % 1; p.moved = p.sp * (1 + Math.min(1, p.fl) * 1.8); pedPlace(p);
    }
    pedShow(p, dt);
  }
  updateRunners(dt, play); updateStunters(dt, play); updateEnduro(dt, play);
  gatherObstacles();
  for (const c of traffic) {
    updateTraffic(c, dt);
    const near = Math.abs(c.x - P.x) < 330 && Math.abs(c.z - P.z) < 330;
    c.m.visible = near; if (near) { c.m.position.set(c.x, 0, c.z); c.m.rotation.y = -c.a; }
  }
  updateFleet(dt, play);
  for (const v of PARKED) v.m.visible = Math.abs(v.x - P.x) < 330 && Math.abs(v.z - P.z) < 330;
  for (const c of CHUNKMESH) c.m.visible = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) - c.r < 1000;
  if (ANIM.wheel) ANIM.wheel.rotation.z = -T * .12;
  if (ANIM.beam) ANIM.beam.rotation.y = T * .6;
  if (!play) { updateInteriors(dt, false); syncPlayer(dt); updateCamera(dt, true); return; }

  cd = Math.max(0, cd - dt); shake = Math.max(0, shake - dt * 2.5);
  const steer = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0) + tb.r - tb.l + PAD.steer;
  const th = ((keys.ArrowUp || keys.KeyW) ? 1 : 0) - ((keys.ArrowDown || keys.KeyS) ? 1 : 0) + tb.g - tb.b + PAD.th;
  P.steer = clamp(steer, -1, 1); P.th = clamp(th, -1, 1);
  if (FOOT.on) {
    FOOT.yaw += ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 2.6 * dt;   // arrows turn the camera, A and D step aside
    const side = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + JOY.x + PAD.steer;
    walk(dt, clamp(side, -1, 1), clamp((keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0) + JOY.y + PAD.th, -1, 1));
  }
  else {
  updateWear(dt);
  drivePlayer(dt, keys.Space || PAD.hand || tb.h);
  const imp = PARK.on ? 0 : collideWorld(P);
  if (PARK.on) pkPhysics(dt); else
  { /* terrain: slope pull, off-road drag, jumps */
    const fx = Math.cos(P.a), fz = Math.sin(P.a), gc = groundY(P.x, P.z), sl = (groundY(P.x + fx * 2.2, P.z + fz * 2.2) - groundY(P.x - fx * 2.2, P.z - fz * 2.2)) / 4.4;
    const rl = (groundY(P.x - fz * 1.1, P.z + fx * 1.1) - groundY(P.x + fz * 1.1, P.z - fx * 1.1)) / 2.2;
    if (!P.air) {
      /* where the ground falls away faster than gravity pulls, the car flies instead of following it */
      const vy = P.gv - 24 * dt, pred = P.y + vy * dt;
      if (Math.abs(P.v) > 7 && pred > gc + .02 && !mtOnRoad(P.x, P.z, 3)) { P.y = pred; P.gv = vy; if (pred > gc + .25) { P.air = true; P.vy = vy; } } else { P.gv = (gc - P.y) / Math.max(dt, .001); P.y = gc; }
    }
    if (P.air) { P.vy -= 24 * dt; P.y += P.vy * dt; if (P.y <= gc) { P.y = gc; P.air = false; if (P.vy < -8) { shake = Math.max(shake, Math.min(1, -P.vy / 22)); sfx('thud', -P.vy / 22); if (P.vy < -16) P.hp -= (-P.vy - 16) * 1.5; } P.vy = 0; P.gv = 0; } }
    const tp = P.air ? Math.atan2(P.vy, Math.max(8, Math.abs(P.v))) * .7 : Math.atan(sl), tr = P.air ? 0 : -Math.atan(rl);
    P.pitch += (tp - P.pitch) * Math.min(1, dt * 9); P.roll += (tr - P.roll) * Math.min(1, dt * 9);
  }
  suspension(dt);
  if (imp > 12) driftCrash();
  if (imp > 12 && cd <= 0) { P.hp -= (imp - 10) * 1.3; shake = Math.min(1, imp / 38); cd = .4; sfx('crash', imp / 38); if (imp > 24) addHeat(.35);
    const s = P.v >= 0 ? 1 : -1, fx = Math.cos(P.a) * s, fz = Math.sin(P.a) * s; dentCar(playerGroup, P, P.x + fx * P.hl, P.z + fz * P.hl, -fx, -fz, imp); WEAR.dented = true; WEAR.pull = Math.random() < .5 ? -1 : 1; }

  }

  const pv = { x: Math.cos(P.a) * P.v, z: Math.sin(P.a) * P.v };
  if (!FOOT.on && !PARK.on) for (const v of PARKED.slice()) {
    if (Math.abs(P.x - v.x) > 10 || Math.abs(P.z - v.z) > 10) continue;
    crashInto(v, false);
  }
  for (const c of cops.concat(GANG.cars)) for (const v of PARKED) {
    if (Math.abs(c.x - v.x) > 8 || Math.abs(c.z - v.z) > 8) continue;
    const hit = obbHit(c, v); if (hit) { c.x -= hit.nx * hit.dep; c.z -= hit.nz * hit.dep; c.v *= .92; }
  }
  if (!FOOT.on && !PARK.on) for (const c of traffic.slice()) {
    if (Math.abs(P.x - c.x) > 10 || Math.abs(P.z - c.z) > 10) continue;
    crashInto(c, true);
  }
  updateSlides(dt); driftFx(dt);
  for (const p of peds) {
    if (FOOT.on || PARK.on || p.down > 0 || Math.abs(P.v) < 4) continue;
    if (pointInCar(p.x, p.z, { x: P.x, z: P.z, a: P.a, hl: P.hl, hw: P.hw }, .35)) { p.down = 5; addHeat(.9); cash = Math.max(0, cash - 40); toast('Пешеход отскочил. Штраф $40', 'bad'); }
  }

  if (PARK.on) pkUpdate(dt);
  if (RACE.on || PARK.on) heat = 0;   // no patrol during a race
  const stars = Math.ceil(heat - 1e-6);
  seen = false; copSpawn -= dt;
  if (cops.length < stars && copSpawn <= 0) { spawnCop(); copSpawn = 2.2; }
  let close = false;
  for (let n = cops.length - 1; n >= 0; n--) {
    const c = cops[n], dist = Math.hypot(P.x - c.x, P.z - c.z);
    if (dist < 90) seen = true;
    if ((stars === 0 && dist > 160) || dist > 520 || (cops.length > stars && dist > 260)) { scene.remove(c.m); cops.splice(n, 1); continue; }
    const tg = copTarget(c), d = angDiff(c.a, Math.atan2(tg.z - c.z, tg.x - c.x));
    let st = clamp(d * 2.5, -1, 1), t2 = Math.abs(d) > 1.2 ? .35 : 1;
    if (c.esc > 0) { c.esc -= dt; t2 = -1; st = -st; }
    driveCar(c, t2, st, dt, cornerSpeed(c, d, dist < 55, 28 + stars * 4), 10, 1);
    if (collideWorld(c) > 6) c.esc = .8;
    const hit = obbHit(P, c);
    if (hit) {
      const cvx = Math.cos(c.a) * c.v, cvz = Math.sin(c.a) * c.v, i3 = Math.max(0, (pv.x - cvx) * hit.nx + (pv.z - cvz) * hit.nz);
      P.x -= hit.nx * hit.dep * .5; P.z -= hit.nz * hit.dep * .5; c.x += hit.nx * hit.dep * .5; c.z += hit.nz * hit.dep * .5;
      if (cd <= 0) { P.hp -= Math.max(0, (i3 - 8) * .6); P.v *= .8; c.v *= .6; cd = .35; shake = Math.min(1, i3 / 45); }
    }
    if (FOOT.on ? dist < 3.4 && Math.abs(P.v) < 1.5 : dist < 6 && Math.abs(P.v) < 10) close = true;
    c.m.position.set(c.x, groundY(c.x, c.z) + curbY(c.x, c.z), c.z); c.m.rotation.y = -c.a;
  }
  bust = close ? bust + dt : Math.max(0, bust - dt);
  if (!seen && heat > 0) heat = Math.max(0, heat - dt * .14);
  const f = Math.floor(T * 6) % 2; redMat.color.set(f ? '#ff2a44' : '#2a6bff'); blueMat.color.set(f ? '#2a6bff' : '#ff2a44');
  if (cops.length) { const c0_ = cops[0]; copLight.position.set(c0_.x, 4, c0_.z); copLight.color.set(f ? 0xff2a44 : 0x2a6bff); copLight.intensity = 2.2; } else copLight.intensity = 0;

  if (bust > 2.2) { const fine = Math.min(cash, Math.round(cash * .25 + 60)); endRun('Задержан. Штраф $' + fine, fine); return; }
  if (P.hp <= 0 && !cheats().god) { if (FOOT.on) endRun('Тебя увезли в больницу. Лечение $100', 100); else { explode(P.x, P.z, 7, 80); endRun('Машина разбита. Ремонт $100', 100); } return; }

  updateInteriors(dt, !PARK.on); updateAllies(dt); if (!PARK.on) { updateRace(dt); updateGang(dt); } updateDrivers(dt); updateWeapons(dt, true);
  if (RACE.on || PARK.on) { /* jobs wait until the race is over */ }
  else if (mission) {
    const tg = missionTarget();
    if (mission.stage === 1) { mission.t -= dt; if (mission.t <= 0) { toast('Время вышло. Штраф $50', 'bad'); cash = Math.max(0, cash - 50); mission = null; mdelay = 1.5; } }
    if (mission && Math.hypot(P.x - tg.x, P.z - tg.z) < 11) {
      if (mission.stage === 0) {
        const dist = (Math.abs(mission.b[0] - mission.a[0]) + Math.abs(mission.b[1] - mission.a[1])) * B;
        mission.stage = 1; mission.total = mission.t = Math.round(dist / (P.vmax * .36) + 15); mission.reward = 120 + Math.round(dist * .35);
        toast('Груз на борту. Награда $' + mission.reward, 'good');
      } else {
        cash += mission.reward; P.hp = Math.min(P.hpMax, P.hp + 20); toast('Заказ сдан +$' + mission.reward, 'good');
        saveBest(); mission = null; mdelay = 1.5;
      }
    }
  } else { mdelay -= dt; if (mdelay <= 0) newMission(); }
  syncPlayer(dt); updateCamera(dt, false);
}
function syncPlayer(dt) {
  if (FOOT.on) {
    FOOT.phase += Math.abs(P.v) * dt * 1.5;
    playerGroup.position.set(P.x, P.y + (P.cy || 0), P.z); playerGroup.rotation.set(0, -P.a, 0);
    playerGroup.userData.gun.visible = ARM.i > 0; animMan(playerGroup, FOOT.phase, Math.min(1, Math.abs(P.v) / 5), ARM.i > 0);
  } else {
  playerGroup.position.set(P.x, P.y + PHYS.cy, P.z); playerGroup.rotation.order = 'YZX'; playerGroup.rotation.y = -P.a; playerGroup.rotation.z = P.pitch + PHYS.cp;
  playerGroup.rotation.x = P.roll + PHYS.cr;
  const body = playerGroup.userData.body; if (body) { body.position.y = PHYS.s.y; body.rotation.z = PHYS.s.p; body.rotation.x = PHYS.s.r; }
  for (const w of wheels) { w.spin.rotation.z -= P.v * dt / .38; if (w.steer) w.pivot.rotation.y = -PHYS.delta; }
  tailMat.color.set(((P.th || 0) < 0 || keys.Space || PAD.hand || tb.h) ? '#ff2020' : '#8a1010');
  }
  if (beam) {
    const tg = objective();
    if (tg) {
      const c = '#ff4fa3', pulse = 1 + Math.sin(T * 4) * .1;
      beam.visible = ring.visible = true; beam.material.color.set(c); ring.material.color.set(c);
      beam.position.set(tg.x, 45 + groundY(tg.x, tg.z), tg.z); ring.position.set(tg.x, 1 + groundY(tg.x, tg.z), tg.z); ring.scale.set(pulse, pulse, 1);
    } else beam.visible = ring.visible = false;
  }
  sun.position.set(P.x + SUN.x * 150, SUN.y * 150, P.z + SUN.z * 150); sun.target.position.set(P.x, 0, P.z);
  sky.position.copy(camera.position);
}
/* ================= loop & menu ================= */
let last = performance.now(), wasPaused = false;
function frame(t) {
  const dt = Math.min(.033, (t - last) / 1000); last = t;
  if (built) {
    if (state === 'settings') { updateEnv(dt, false); syncPlayer(0); updateCamera(dt, false); }   // paused, live camera preview
    else if (state !== 'map') {   // the full map pauses the world
      const sdt = ARM.open ? dt * .2 : FOCUS.t > 0 && state === 'play' ? dt * .45 : dt;   // Focus and the weapon menu slow time
      cheatTick(); update(sdt, state === 'play'); cheatTick(); updateEnv(sdt, state === 'play'); updateHud();
    }
    watchFps(t); navFrame(dt); actionUI(); audioTick(dt); radioTick(dt);
    if (state !== 'map') renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
function setState(s) { if (PKR.hud) PKR.hud.hidden = s !== 'play' || !PARK.on; if (s !== 'play') { ARM.open = false; $('wpn').hidden = true; releaseTouch(); } state = s; mouseFollow(s); document.body.classList.toggle('gar', s !== 'play'); document.body.classList.toggle('side', s === 'garage' || s === 'settings'); applyView(); if (window.XYRMA_APP) document.title = s === 'menu' ? 'menu' : 'game'; }
function openMenu(paused) {
  wasPaused = !!paused; MAP.on = false; setState('menu'); menu.hidden = false; garage.hidden = true; $('settings').hidden = true; $('bigmap').hidden = true;
  goBtn.textContent = paused ? 'Продолжить' : 'Играть'; renderCar();
}
function openGarage(from) {
  gback = from; clearTry(); setState('garage'); menu.hidden = true; $('bigmap').hidden = true; garage.hidden = false; P.v = 0; resetPhys(); LOOK.yaw = LOOK.pitch = 0; renderGarage();
}
function closeGarage() {
  if (trying()) { clearTry(); rebuildPlayer(); }   // nothing that was not bought stays on the car
  LOOK.yaw = LOOK.pitch = 0; garage.hidden = true; if (gback === 'play') { setState('play'); snapCam = true; } else if (gback === 'map') openMap(); else openMenu(wasPaused);
}
function startPlay() { menu.hidden = true; MAP.on = false; setState('play'); snapCam = true; initAudio(); goFullscreen(); if (!mission) newMission(); }
goBtn.addEventListener('click', startPlay);
$('gbtn').addEventListener('click', () => { startPlay(); markShop(); });
$('gclose').addEventListener('click', closeGarage);
/* hidden window or minimised app: silence and pause. The Android app also calls these two from outside. */
window.xyrmaPause = off => { if (off && built) { autoSave(); radioHush(); } if (AC) { try { if (off) AC.suspend(); else AC.resume(); } catch (_) {} } if (off && state === 'play') openMap(); };
window.xyrmaBack = () => { for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code: 'Escape' })); };
document.addEventListener('visibilitychange', () => window.xyrmaPause(document.hidden));

setTimeout(() => {
  try { build(); built = true; goBtn.disabled = false; $('gbtn').disabled = false; goBtn.textContent = 'Играть'; setState('menu'); splashReady(); }
  catch (e) { console.error(e); fail('Не удалось построить город: ' + (e && e.message ? e.message : e)); }
}, window.XV ? 900 : 40);   // let the splash animation start before the city is built
requestAnimationFrame(frame);
