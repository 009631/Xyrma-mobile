/* ================= saves, as in computer games: an autosave and three slots, kept apart from the game itself =================
   Android app: files in Documents/Xyrma Saves ("all files" permission), through the app's answer to prompt().
   Windows folder: files in Documents\Xyrma Saves, through the small local server that Play.bat starts.
   Anywhere else: browser storage. The ordinary save (nk3_save) stays as the working copy and is mirrored to the files. */
const SLOTS = [['slot1', 'Ячейка 1'], ['slot2', 'Ячейка 2'], ['slot3', 'Ячейка 3']];
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
};
/* read(name): the text, null when there is no such file, undefined when reading failed */
function pcRequest(method, name, body) {
  try { const r = new XMLHttpRequest(); r.open(method, '/save/' + name, false); r.setRequestHeader('X-Xyrma', '1'); r.send(body); return r; } catch (_) { return null; }
}
const FILES = window.XYRMA_APP ? {
  where: 'Память телефона → Documents → Xyrma Saves', needsAccess: true,
  ready: () => prompt('xy:status') === '1',
  ask: () => { prompt('xy:ask'); },
  read: n => { const t = prompt('xy:read:' + n); return t === null || t === '!' ? undefined : t || null; },
  write: (n, text) => prompt('xy:write:' + n, text) === 'ok'
} : window.XYRMA_PC && location.protocol === 'http:' ? {
  where: 'Документы → Xyrma Saves',
  ready: () => true,
  read: n => { const r = pcRequest('GET', n); return r && r.status === 200 ? r.responseText : r && r.status === 404 ? null : undefined; },
  write: (n, text) => { const r = pcRequest('PUT', n, text); return !!r && r.status === 200; }
} : {
  where: null,
  ready: () => true,
  read: n => { try { return localStorage.getItem('xy_file_' + n); } catch (_) { return undefined; } },
  write: (n, text) => { try { localStorage.setItem('xy_file_' + n, text); return true; } catch (_) { return false; } }
};

const copy = o => JSON.parse(JSON.stringify(o));
const PROGRESS_KEYS = ['cash', 'best', 'car', 'own', 'tune', 'bought'];
const freshProgress = () => ({ cash: 1500, best: 0, car: 'hatch', own: { hatch: 1 }, tune: {}, bought: {} });
const progress = () => copy({ cash: cheats().money ? cheats().cash : cash, best, car: SAVE.car, own: SAVE.own, tune: SAVE.tune, bought: SAVE.bought });
const spawnSpot = () => [5 * B - 40, 5 * B + 3.7, 0];
/* progress as one comparable string: only owned cars count, with missing tuning filled in */
function canon(p) {
  const sorted = o => Object.keys(o).sort().map(k => [k, o[k]]);
  const cars = Object.keys(p.own).sort().map(id => {
    const c = carDef(id);
    return [id, sorted(Object.assign({ eng: 0, hnd: 0, arm: 0, col: c.col }, LOOK_DEF, c.look, p.tune[id]))];
  });
  return JSON.stringify([p.cash, p.best, p.car, cars, Object.keys(p.bought).sort()]);
}
/* a file can be edited by anyone: only known cars and plain values are taken from it */
const plain = v => Number.isFinite(v) || typeof v === 'boolean' || v === null || (typeof v === 'string' && /^#?[\w-]{0,24}$/.test(v));
const plainObject = o => { const out = {}; for (const [k, v] of Object.entries(o || {})) if (plain(v)) out[k] = v; return out; };
function parseSave(text) {
  let s; try { s = JSON.parse(text); } catch (_) { return null; }
  if (!s || s.v !== 1 || !Number.isFinite(s.cash)) return null;
  const out = freshProgress(), known = id => CARS.some(c => c.id === id), n = v => (Number.isFinite(v) && v >= 0 ? v : 0);
  out.cash = n(s.cash); out.best = n(s.best);
  for (const id in s.own || {}) if (known(id)) out.own[id] = 1;
  if (out.own[s.car]) out.car = s.car;
  for (const id in s.tune || {}) if (known(id)) out.tune[id] = plainObject(s.tune[id]);
  for (const k in s.bought || {}) out.bought[k] = 1;
  out.time = n(s.time);
  out.pos = Array.isArray(s.pos) && s.pos.length === 3 && s.pos.every(Number.isFinite) ? s.pos : null;
  out.hour = Number.isFinite(s.hour) ? ((s.hour % 24) + 24) % 24 : null;
  out.set = {};
  for (const [k, v] of Object.entries(s.set || {})) if (!PROGRESS_KEYS.includes(k)) out.set[k] = k === 'cam' ? plainObject(v) : plain(v) ? v : undefined;
  return out;
}

/* where the car was last on the ground with the player in it */
let lastPos = null;
function snapshot() {
  if (built && !FOOT.on && !P.air && !PARK.on) lastPos = [+P.x.toFixed(2), +P.z.toFixed(2), +P.a.toFixed(3)];
  const set = copy(SAVE); for (const k of PROGRESS_KEYS) delete set[k];
  return Object.assign({ v: 1, time: Date.now() }, progress(), { pos: lastPos, hour: +ENV.hour.toFixed(2), set });
}
/* a manual save sets the spawn point: the next launch starts the car there */
function spawnPoint() { const p = String(SAVE.spawn || '').split(',').map(Number); return p.length === 3 && p.every(Number.isFinite) ? p : null; }
function placeAt(s) {
  pkStop(false);
  if (s.hour !== null) ENV.hour = s.hour;
  const pos = spawnPoint() || s.pos; if (!pos) return;
  [P.x, P.z, P.a] = pos; lastPos = pos;
  P.v = 0; P.vy = 0; P.gv = 0; P.air = false; P.y = groundY(P.x, P.z); camA = P.a; snapCam = true; resetPhys();
}
function applySave(s) {
  cash = s.cash; if (cheats().money) cheats().cash = s.cash; best = s.best; Object.assign(SAVE, { car: s.car, own: copy(s.own), tune: copy(s.tune), bought: copy(s.bought) });
  CUR.id = SAVE.car; CUR.stolen = false; CUR.tn = null; saveGame();
  clearTry(); restoreOwnCar();
  heat = 0; bust = 0; for (const c of cops) scene.remove(c.m); cops.length = 0; mission = null; mdelay = 1;
  if (RACE.on) stopRace(); if (GANG.on) stopGang();
  placeAt(s); renderCar();
}

/* ---------- the autosave ---------- */
/* done: the files and this installation agree, writing is safe; ask: an unfamiliar save was found, the player decides */
const LINK = { done: false, ask: null, last: '', msg: '', bad: false, sure: '' };
function saveRefresh() { if (state === 'settings' && stab === 'save') renderSets(); }
function say(msg, bad) { if (LINK.msg === msg && LINK.bad === !!bad) return; LINK.msg = msg; LINK.bad = !!bad; saveRefresh(); }
const FAILED = 'Не получается прочитать или записать файлы сохранения.';
function linkFiles() {
  if (LINK.done || LINK.ask || !built || !FILES.ready()) return;
  const text = FILES.read('autosave');
  if (text === undefined) { say(FAILED, true); return; }
  const file = text && parseSave(text);
  if (!file) {
    if (text) FILES.write('autosave-damaged', text);                 // keep what could not be read
    LINK.done = true; autoSave(); saveRefresh(); return;
  }
  const mine = store.get('xy_stamp') || 0, same = canon(file) === canon(progress());
  if (canon(progress()) === canon(freshProgress()) || (mine && file.time > mine)) {   // new install, or a newer file was put there
    for (const [k, v] of Object.entries(file.set)) if (v !== undefined) SAVE[k] = v;
    applyHudZoom(); applySave(file); LINK.done = true; store.set('xy_stamp', file.time); say('Сохранение загружено.'); toast('Сохранение загружено', 'good');
  } else if (mine || same) {
    if (same) placeAt(file);                                         // carry on from the same place
    LINK.done = true; autoSave();
  } else { LINK.ask = file; say('Найдено старое сохранение. Выберите, что оставить.'); toast('Найдено сохранение: Настройки → Сохранения', ''); }
  saveRefresh();
}
function autoSave() {
  if (!LINK.done || !FILES.ready()) return;
  const s = snapshot(), key = JSON.stringify(Object.assign({}, s, { time: 0 }));
  if (key === LINK.last) return;
  if (FILES.write('autosave', JSON.stringify(s))) { LINK.last = key; store.set('xy_stamp', s.time); if (LINK.bad) say(''); }
  else say(FAILED, true);
}

/* ---------- the "Сохранения" tab in the settings ---------- */
const brief = p => '$' + p.cash.toLocaleString('ru-RU') + ', машин: ' + Object.keys(p.own).length;
const when = t => new Date(t).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const svButton = (act, text, off) => '<button data-sv="' + act + '"' + (off ? ' disabled' : '') + '>' + (LINK.sure === act ? 'Точно?' : text) + '</button>';
const svMessage = () => '<p class="accmsg' + (LINK.bad ? ' bad' : '') + '" role="status">' + LINK.msg + '</p>';
function savesView() {
  if (FILES.needsAccess && !FILES.ready()) return '<p class="svnote">Чтобы сохранения лежали в отдельной папке и не пропадали при удалении игры, разрешите игре доступ к файлам. На экране настроек телефона включите разрешение и вернитесь сюда.</p>'
    + '<div class="seg">' + svButton('ask', 'Разрешить доступ') + '</div><p class="svnote">Без разрешения прогресс хранится только внутри игры и удалится вместе с ней.</p>' + svMessage();
  if (LINK.ask) return '<div class="set"><span>Найдено сохранение от ' + when(LINK.ask.time) + '. Что оставить?</span><div class="seg">'
    + svButton('found', 'Найденное<br>' + brief(LINK.ask)) + svButton('mine', 'Текущее<br>' + brief(progress())) + '</div></div>' + svMessage();
  let h_ = '<div class="set"><span>Автосохранение<em>' + brief(progress()) + '</em></span></div>';
  for (const [id, name] of SLOTS) {
    const s = parseSave(FILES.read(id));
    h_ += '<div class="set"><span>' + name + '<em>' + (s ? brief(s) + ' · ' + when(s.time) : 'пусто') + '</em></span><div class="seg">'
      + svButton('save:' + id, 'Сохранить') + svButton('load:' + id, 'Загрузить', !s) + '</div></div>';
  }
  return h_ + svMessage() + '<div class="seg">' + svButton('new', 'Новая игра') + '</div>'
    + '<p class="svnote">' + (FILES.where ? 'Файлы: ' + FILES.where + '. Они остаются, даже если удалить игру.' : 'Сохранения лежат в памяти браузера.') + '</p>';
}
function savesAct(act) {
  const [what, id] = act.split(':');
  const risky = what === 'load' || what === 'new' || (what === 'save' && !!FILES.read(id));
  if (risky && LINK.sure !== act) { LINK.sure = act; renderSets(); return; }   // a second tap confirms
  LINK.sure = '';
  if (what === 'ask') { FILES.ask(); return; }
  if (what === 'found') { const s = LINK.ask; SAVE.spawn = (s.set && s.set.spawn) || ''; applySave(s); LINK.ask = null; LINK.done = true; store.set('xy_stamp', s.time); autoSave(); say('Сохранение загружено.'); }
  else if (what === 'mine') { FILES.write('autosave-old', JSON.stringify(Object.assign({ v: 1 }, LINK.ask))); LINK.ask = null; LINK.done = true; autoSave(); say('Оставлен текущий прогресс.'); }
  else if (what === 'save') {
    const s = snapshot(); if (s.pos) { SAVE.spawn = s.pos.join(','); s.set.spawn = SAVE.spawn; saveGame(); }
    if (FILES.write(id, JSON.stringify(s))) { say('Игра сохранена. Машина появится здесь при следующем входе.'); autoSave(); } else say(FAILED, true);
  }
  else if (what === 'load') { const s = parseSave(FILES.read(id)); if (!s) { say(FAILED, true); return; } SAVE.spawn = s.pos ? s.pos.join(',') : ''; saveGame(); applySave(s); autoSave(); say('Игра загружена.'); }
  else if (what === 'new') { SAVE.spawn = ''; applySave(Object.assign(freshProgress(), { pos: spawnSpot(), hour: 18.4 })); autoSave(); say('Начата новая игра.'); }
  renderSets();
}

STABS.splice(STABS.length - 1, 0, ['save', 'Сохранения']);
$('sets').addEventListener('click', e => { const b = e.target.closest('button[data-sv]'); if (b && b.dataset.sv) savesAct(b.dataset.sv); });
/* after the splash: if the folder is not allowed yet, or a save waits for a decision, show the tab once */
let spawned = false;
function toSpawn() { if (spawned || !built) return; spawned = true; if (spawnPoint() && !FOOT.on) placeAt({ hour: null, pos: null }); }
startBtn.addEventListener('click', toSpawn);
addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { if (!splashUp) toSpawn(); } });
startBtn.addEventListener('click', () => { if (state === 'menu' && ((FILES.needsAccess && !FILES.ready()) || LINK.ask)) openSettings('menu', 'save'); });
let saveTick = 0, hadAccess = null;
setInterval(() => {
  if (!built) return;
  if (FILES.needsAccess) { const now = FILES.ready(); if (now !== hadAccess) { hadAccess = now; saveRefresh(); } }
  if (!LINK.done) linkFiles(); else if (++saveTick % 4 === 0) autoSave();
}, 1200);
document.addEventListener('visibilitychange', () => { if (built) { if (LINK.done) autoSave(); else linkFiles(); } });
if (window.XYRMA_PC && location.protocol === 'http:') {   // the local server closes itself when the game window is gone
  const tell = what => fetch('/' + what, { method: 'POST', keepalive: true, headers: { 'X-Xyrma': '1' } }).catch(() => {});
  tell('ping'); setInterval(() => tell('ping'), 20000);
  addEventListener('pagehide', () => { if (built) autoSave(); tell('bye'); });
}
