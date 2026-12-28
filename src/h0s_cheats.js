/* ================= cheats: endless money, no damage, no police, car spawn ================= */
const CHEAT_CASH = 9999999;
const cheats = () => SAVE.cheats || (SAVE.cheats = {});
function setCheat(k, on) {
  const c = cheats(); if (!!c[k] === on) return;
  c[k] = on;
  if (k === 'money') { if (on) { c.cash = cash; cash = CHEAT_CASH; } else cash = Number.isFinite(c.cash) ? c.cash : 1500; }   // the honest balance comes back
  cheatTick(); saveGame();
}
/* runs every frame, before the world moves */
function cheatTick() {
  const c = cheats();
  if (c.money) cash = CHEAT_CASH;
  if (c.god) { P.hp = P.hpMax; FOOT.hp = 100; }
  if (c.nocops) { heat = 0; bust = 0; for (const q of cops) scene.remove(q.m); cops.length = 0; if (GANG.on) stopGang(); GANG.next = Math.max(GANG.next, 60); }
}
/* a new car appears beside the player and he is put behind its wheel */
function spawnCar(id) {
  if (RACE.on) { toast('Во время гонки нельзя', ''); return false; }
  const def = carDef(id);
  if (!FOOT.on) { P.v = 0; exitCar(); }
  if (!FOOT.on) return false;
  for (let i = PARKED.length - 1; i >= 0; i--) if (PARKED[i].spawned && Math.hypot(PARKED[i].x - P.x, PARKED[i].z - P.z) > 40) removeParked(PARKED[i]);
  const own = !!SAVE.own[id], tn = own ? tune(id) : null, col = own ? tn.col : def.col, m = own ? ownMesh(def, tn) : vehMesh(def, col), k = m.userData.k, a = P.a;
  const clear = (x, z) => freeSpot(x, z) && freeSpot(x + Math.cos(a) * k.hl, z + Math.sin(a) * k.hl) && freeSpot(x - Math.cos(a) * k.hl, z - Math.sin(a) * k.hl) && !PARKED.some(v => Math.hypot(v.x - x, v.z - z) < v.hl + k.hw + .4);
  let spot = null;
  for (const r of [4.5, 6.5, 9, 13]) { for (let n = 0; n < 10 && !spot; n++) { const t = a + Math.PI / 2 + n * .63, x = P.x + Math.cos(t) * r, z = P.z + Math.sin(t) * r; if (clear(x, z)) spot = { x, z }; } if (spot) break; }
  spot = spot || { x: P.x, z: P.z };
  const hp = stats(id, tn || undefined).hp, v = addParked(def, col, spot.x, spot.z, a, { hp, hpMax: hp, used: true, spawned: true, mine: own && id === SAVE.car, tn: tn || undefined }, m);
  enterVehicle(v); toast(def.name, 'good'); return true;
}
function cheatsView() {
  const c = cheats(), sw = (n, k) => seg(n, 'cheat.' + k, !!c[k], [[true, 'Вкл'], [false, 'Выкл']]);
  return sw('Бесконечные деньги', 'money') + sw('Бессмертие и целая машина', 'god') + sw('Без полиции и банды', 'nocops')
    + '<button class="ghost" data-s="cheat.repair" data-v="1">Починить сейчас</button><h4>Спавн машины</h4><div class="ops">'
    + CARS.map(k => '<button class="op" data-s="cheat.spawn" data-v="' + k.id + '"><b' + (k.rare ? ' style="color:' + TIERS[k.rare].col + '"' : '') + '>' + k.name + '</b></button>').join('') + '</div>';
}
function cheatClick(k, v) {
  if (k === 'repair') { P.hp = P.hpMax; FOOT.hp = 100; toast('Починено', 'good'); }
  else if (k === 'spawn') { closeSettings(); if (MAP.on) closeMap(); else { menu.hidden = true; setState('play'); } spawnCar(v); return; }
  else setCheat(k, v === 'true');
  renderSets();
}
STABS.push(['cheat', 'Читы']);
$('mcheat').addEventListener('click', () => openSettings('map', 'cheat'));
