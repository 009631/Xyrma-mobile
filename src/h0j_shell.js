/* ================= shell: splash, fullscreen, start-menu car card, settings screen ================= */
/* stat bars; with `base` the difference to the equipped car is shown in green or red */
function meters(st, base) {
  return [['Скорость', 'vmax', 115], ['Разгон', 'acc', 12.5], ['Управление', 'hnd', 1.75], ['Прочность', 'hp', 400]].map(([name, k, max]) => {
    const v = Math.min(100, st[k] / max * 100), b = base ? Math.min(100, base[k] / max * 100) : v, lo = Math.min(v, b), d = Math.abs(v - b);
    return '<div class="stat"><span>' + name + '</span><div class="meter"><i style="width:' + lo.toFixed(1) + '%"></i>' + (d > .3 ? '<s class="' + (v < b ? 'down' : '') + '" style="left:' + lo.toFixed(1) + '%;width:' + d.toFixed(1) + '%"></s>' : '') + '</div></div>';
  }).join('');
}
function renderCar() {
  const d = carDef(SAVE.car);
  $('mcar').innerHTML = '<b>' + d.name + '</b>' + meters(stats(d.id)) + '<span class="m">$' + cash.toLocaleString('ru-RU') + '</span>';
}

/* ---------- fullscreen + landscape lock (only works from a tap, and not on every phone) ---------- */
function goFullscreen() {
  if (!window.XV || !window.XV.touch) return;
  const lock = () => { try { const p = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (p && p.catch) p.catch(() => {}); } catch (_) {} };
  try {
    const d = document.documentElement;
    if (!document.fullscreenElement && d.requestFullscreen) { const p = d.requestFullscreen(); if (p && p.then) p.then(lock, () => {}); } else lock();
  } catch (_) {}
}

/* ---------- lists scroll by hand while the interface is turned: native touch scrolling is unreliable there ---------- */
for (const id of ['gbody', 'sets']) {
  const el = $(id); let pid = null, lastY = 0, moved = 0;
  el.addEventListener('pointerdown', e => { moved = 0; if (!window.XV || !window.XV.rot) return; pid = e.pointerId; lastY = localXY(e, el).y; });
  el.addEventListener('pointermove', e => { if (e.pointerId !== pid) return; const y = localXY(e, el).y; moved += Math.abs(y - lastY); if (moved > 6) el.scrollTop -= y - lastY; lastY = y; });
  for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, e => { if (e.pointerId === pid) pid = null; });
  el.addEventListener('click', e => { if (moved > 10) { e.stopPropagation(); e.preventDefault(); } moved = 0; }, true);   // a drag is not a tap
}

/* ---------- splash ---------- */
const splash = $('splash'), startBtn = $('start');
let splashUp = true;
function splashReady() { startBtn.disabled = false; startBtn.textContent = 'Нажми, чтобы начать'; $('loadbar').classList.add('ready'); renderCar(); }
function startGame() {
  if (!splashUp || startBtn.disabled) return;
  splashUp = false; splash.classList.add('gone'); goFullscreen(); initAudio(); sfx('good');
}
splash.addEventListener('pointerdown', e => { if (e.target !== startBtn) splash.classList.add('skip'); });
startBtn.addEventListener('click', startGame);
addEventListener('keydown', e => { if (splashUp && (e.code === 'Enter' || e.code === 'Space')) startGame(); });

/* ---------- settings ---------- */
const MODES = [['on', 'Включено'], ['dyn', 'Динамически'], ['off', 'Выключено']];
const STABS = [['cam', 'Камера'], ['ui', 'Интерфейс'], ['world', 'Мир'], ['sound', 'Звук'], ['help', 'Управление']];
const STEPS = { dist: ['Дальность', .6, 1.8, .1, v => Math.round(v * 100) + '%'], height: ['Высота', .6, 1.8, .1, v => Math.round(v * 100) + '%'], fov: ['Угол обзора', 50, 90, 4, v => v + '°'], smooth: ['Плавность слежения', 0, 1, .125, v => Math.round(v * 100) + '%'], sens: ['Чувствительность обзора пальцем', .4, 2, .2, v => Math.round(v * 100) + '%'] };
let stab = 'cam', sback = 'menu';
const seg = (name, key, cur, opts) => '<div class="set"><span>' + name + '</span><div class="seg">' + opts.map(([v, t]) => '<button data-s="' + key + '" data-v="' + v + '" aria-pressed="' + (String(cur) === String(v)) + '">' + t + '</button>').join('') + '</div></div>';
function stepper(k) {
  const [name, min, max, , fmt] = STEPS[k], v = camCfg()[k];
  return '<div class="set"><span>' + name + '<em>' + fmt(v) + '</em></span><div class="seg" style="flex-wrap:nowrap;align-items:center"><button style="flex:0 0 52px" data-s="cam.' + k + '" data-v="-" aria-label="Меньше">−</button><div class="meter" style="flex:1"><i style="width:' + ((v - min) / (max - min) * 100).toFixed(1) + '%"></i></div><button style="flex:0 0 52px" data-s="cam.' + k + '" data-v="+" aria-label="Больше">+</button></div></div>';
}
function renderSets() {
  $('stabs').innerHTML = STABS.map(([k, n]) => '<button data-t="' + k + '" class="' + (stab === k ? 'on' : '') + '">' + n + '</button>').join('');
  let h_ = '';
  if (stab === 'cam') {
    const c = camCfg();
    h_ = seg('Вид', 'cam.mode', c.mode, CAM_MODES) + ['dist', 'height', 'fov', 'smooth', 'sens'].map(stepper).join('') + seg('Тряска при ударах', 'cam.shake', c.shake, [[true, 'Вкл'], [false, 'Выкл']]) + '<button class="ghost" data-s="cam.reset" data-v="1">Вернуть как было</button>';
  } else if (stab === 'ui') {
    h_ = seg('Графика', 'gfx', gfxMode(), [['low', 'Лёгкая'], ['high', 'Высокая']]) + seg('Прицеливание', 'aimHold', !!SAVE.aimHold, [[false, 'Нажатие'], [true, 'Зажатие']]) + seg('Стабилизация (ESP)', 'esp', espOn(), [[true, 'Включена'], [false, 'Выключена']]) + seg('Мини-карта', 'map', navMode('map'), MODES) + seg('Компас', 'compass', navMode('compass'), MODES) + seg('Размер интерфейса', 'hud', SAVE.hud || 100, [[80, '80%'], [100, '100%'], [120, '120%']]);
  } else if (stab === 'world') {
    h_ = seg('Время', 'tod', SAVE.tod || 'auto', [['auto', 'Идёт'], ['day', 'День'], ['sunset', 'Закат'], ['night', 'Ночь']]) + seg('Погода', 'wx', SAVE.wx || 'auto', [['auto', 'Меняется'], ['clear', 'Ясно'], ['cloudy', 'Облачно'], ['rain', 'Дождь'], ['fog', 'Туман']]);
  } else if (stab === 'sound') {
    h_ = seg('Звук', 'sound', soundOn, [[true, 'Вкл'], [false, 'Выкл']]) + [['car', 'Звук машины'], ['music', 'Музыка и радио'], ['fx', 'Эффекты']].map(([k, n]) => {
      const v = Math.round(volOf(k) * 100);
      return '<div class="set"><span>' + n + '<em>' + v + '%</em></span><div class="seg" style="flex-wrap:nowrap;align-items:center"><button style="flex:0 0 52px" data-s="vol.' + k + '" data-v="-" aria-label="Тише">−</button><div class="meter" style="flex:1"><i style="width:' + v + '%"></i></div><button style="flex:0 0 52px" data-s="vol.' + k + '" data-v="+" aria-label="Громче">+</button></div></div>';
    }).join('');
  } else if (stab === 'park') {
    h_ = parkView();
  } else if (stab === 'cheat') {
    h_ = cheatsView();
  } else if (stab === 'save') {
    h_ = savesView();
  } else {
    h_ = '<ul class="help">' + [
      ['Руль', 'Стрелки на экране, A и D, левый стик'], ['Вождение', 'Перед поворотом тормозите: на скорости машина поворачивает мало и останавливается не сразу. Система ESP не даёт машине уйти в занос, её можно выключить'], ['Газ', 'Кнопки справа, W и S, курки'], ['Ручник', 'Кнопка со значком тормоза, пробел'], ['Радио', 'В машине: нажмите на название станции вверху экрана или клавишу R'],
      ['ESP', 'Стабилизация: значок ESP на спидометре, клавиша H или «Настройки → Интерфейс»'], ['Фары', 'Кнопка справа под спидометром или клавиша L: ближний, дальний, выключены'], ['Прыжок', 'Пешком: кнопка со стрелкой справа внизу или пробел'], ['Спавн', 'Сохраните игру в настройках: при следующем входе машина появится на этом месте'],
      ['Выйти', 'Кнопка «Выйти» на малой скорости или E'],
      ['Пешком', 'Слева джойстик (W A S D), справа проводите пальцем, чтобы крутить камеру (мышь, стрелки ← →)'],
      ['Прицел', 'Кнопка-прицел, правая кнопка мыши или V. Нажатие или зажатие выбирается во вкладке «Интерфейс»'],
      ['Угон', 'Подойдите к машине и нажмите «Угнать»'],
      ['Оружие', 'Значок оружия открывает меню (Q, клавиши 1–6), огонь: красная кнопка или X. Палец на кнопке огня тоже крутит камеру'],
      ['Тюнинг', 'Только в гараже «Бриз» (значок ⚙ на карте). Заехайте внутрь и нажмите «Тюнинг». Угнанная машина там станет вашей'],
      ['Редкие', 'Цветное свечение и точка на карте. Чем круче машина, тем реже она встречается'],
      ['Карта', 'Нажмите на мини-карту или паузу. Два пальца или + и − меняют масштаб, касание ставит точку'], ['Камера', 'Значок фотоаппарата или C. Проведите пальцем по экрану, чтобы осмотреться'],
      ['Фокус', 'F во время погони: замедление и точные позиции'], ['Заказ', 'Заберите груз в розовом луче и довезите до следующего вовремя'], ['Гонка', 'Остановитесь в белом кольце у клетчатого флага'], ['Розыск', 'Аварии и пешеходы поднимают звёзды. Оторвитесь от патруля']
    ].map(([k, v]) => '<li><b>' + k + '</b><span>' + v + '</span></li>').join('') + '</ul>';
  }
  $('sets').innerHTML = h_;
}
const MMPOS = [['tl'], ['bl']];   // fixed: top left on a phone, bottom left on a computer
const mmPos = () => PC ? 'bl' : 'tl';
const gfxMode = () => SAVE.gfx === 'low' || SAVE.gfx === 'high' ? SAVE.gfx : PC ? 'high' : 'low';
function applyHudZoom() {
  setGfx(gfxMode());
  for (const id of ['hud', 'pad', 'mm', 'mmbtn', 'compass', 'speed']) $(id).style.zoom = hudZoom();
  $('joy').style.width = Math.round(124 * hudZoom()) + 'px';
  document.body.classList.toggle('hz120', hudZoom() > 1.1);
  for (const [k] of MMPOS) document.body.classList.toggle('mm-' + k, k === mmPos());
}
function openSettings(from, tab) {
  sback = from; stab = tab || stab; setState('settings');
  menu.hidden = true; $('bigmap').hidden = true; $('settings').hidden = false; snapCam = true; renderSets();
}
function closeSettings() { $('settings').hidden = true; if (sback === 'map') openMap(); else openMenu(wasPaused); }
$('stabs').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) { stab = b.dataset.t; $('sets').scrollTop = 0; renderSets(); } });
$('sets').addEventListener('click', e => {
  const b = e.target.closest('button[data-s]'); if (!b) return;
  const k = b.dataset.s, v = b.dataset.v;
  if (k === 'park.go') { parkClick(v); return; }
  if (k.startsWith('cheat.')) { cheatClick(k.slice(6), v); return; }
  if (k.startsWith('cam.')) {
    const c = k.slice(4);
    if (c === 'reset') { delete SAVE.cam; saveGame(); snapCam = true; }
    else if (STEPS[c]) { const [, min, max, step] = STEPS[c]; setCam(c, Math.round(clamp(camCfg()[c] + (v === '+' ? step : -step), min, max) * 1000) / 1000); }
    else setCam(c, c === 'shake' ? v === 'true' : v);
  } else if (k.startsWith('vol.')) {
    const c = k.slice(4); SAVE['vol_' + c] = clamp(Math.round(volOf(c) * 100) + (v === '+' ? 10 : -10), 0, 100); saveGame();
    if (c === 'fx' && AU) { AU.fxBus.gain.value = volOf('fx'); sfx('good'); }
  } else if (k === 'sound') { soundOn = v === 'true'; $('snd').classList.toggle('off', !soundOn); }
  else { SAVE[k] = k === 'hud' ? +v : k === 'aimHold' || k === 'esp' ? v === 'true' : v; if (k === 'aimHold') setAim(false); saveGame(); applyHudZoom(); NAV.manual = 4; }
  renderSets();
});
$('sclose').addEventListener('click', closeSettings);
$('sbtn').addEventListener('click', () => openSettings('menu', 'cam'));
$('howbtn').addEventListener('click', () => openSettings('menu', 'help'));
$('mset').addEventListener('click', () => openSettings('map'));
$('mgar').addEventListener('click', () => { closeMap(); markShop(); });
$('mhome').addEventListener('click', () => openMenu(true));
addEventListener('keydown', e => {
  if (e.code !== 'Escape' || (state !== 'settings' && state !== 'garage')) return;
  if (state === 'settings') closeSettings(); else closeGarage();
  if (e.stopImmediatePropagation) e.stopImmediatePropagation();
});
applyHudZoom();
