// Страница настроек: все изменения идут сообщением settings:update к background.
import { normalizeDomain, siteEntry, isExactEntry, entryHost } from '../shared/domains.js';
import { PROFILES } from '../shared/profiles.js';

const $ = (id) => document.getElementById(id);
const send = (msg) => chrome.runtime.sendMessage(msg);
const ERRORS = {
  'invalid-domain': 'Неверный домен',
  'invalid-value': 'Неверное значение',
  quota: 'Превышена квота хранилища (quota)',
};
const errText = (e) => ERRORS[e] || `Ошибка: ${e}`;

let state = null;
/** id полей, в которых пользователь ввёл ещё не сохранённое значение: render их не перезаписывает. */
const dirty = new Set();

function saved() {
  $('save-status').textContent = 'Сохранено';
}

function fail(text, errEl) {
  if (errEl) $(errEl).textContent = text;
  $('save-status').textContent = text;
}

/** Отправляет операции; true при успехе. Ошибка показывается в save-status и (если задан) в errEl. */
async function update(ops, errEl) {
  const r = await send({ type: 'settings:update', ops });
  if (!r || !r.ok) {
    fail(errText(r && r.error), errEl);
    await render();
    return false;
  }
  if (errEl) $(errEl).textContent = '';
  saved();
  return true;
}

const set = (key, value, errEl) => update([{ op: 'set', key, value }], errEl);

function debounce(fn, ms) {
  let t = null;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

/** Текстовое поле: сохраняет по change сразу и по input с задержкой. */
function bindText(id, fn) {
  const el = $(id);
  const run = () => { dirty.add(id); return fn(el.value.trim()); };
  const slow = debounce(run, 350);
  el.addEventListener('input', slow);
  el.addEventListener('change', run);
}

function fillList(listId, items, onRemove) {
  const ul = $(listId);
  ul.replaceChildren(...items.map((d) => {
    const li = document.createElement('li');
    // Точный хост хранится как «=host»; в списке показываем хост и пометку.
    li.append(document.createTextNode(isExactEntry(d) ? `${entryHost(d)} · только этот хост` : d));
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'remove';
    b.dataset.domain = d;
    b.textContent = 'Удалить';
    b.addEventListener('click', () => onRemove(d));
    li.append(b);
    return li;
  }));
}

function setIfIdle(id, value) {
  const el = $(id);
  if (dirty.has(id) || document.activeElement === el) return;
  el.value = value;
}

// Список стран: один раз; значение — текущий выбор (null = авто по VPN).
let profilesFilled = false;
function fillProfiles(current) {
  const sel = $('profile-select');
  if (!profilesFilled) {
    for (const p of PROFILES) sel.append(new Option(`${p.label} (${p.country}, ${p.ianaName})`, p.id));
    profilesFilled = true;
    sel.addEventListener('change', () => set('profileId', sel.value || null, 'profile-error'));
  }
  sel.value = current || '';
}

function renderGps(s, presets) {
  const sel = $('gps-preset');
  sel.replaceChildren(
    new Option('из профиля', 'profile'),
    ...presets.map((p, i) => new Option(p.label, 'p:' + i)),
    new Option('свои', 'custom'),
  );
  const c = s.gpsCoords;
  let value = 'profile';
  if (c) {
    const i = presets.findIndex((p) => p.latitude === c.latitude && p.longitude === c.longitude);
    value = i >= 0 ? 'p:' + i : 'custom';
  }
  if (!dirty.has('gps')) {
    sel.value = value;
    setIfIdle('gps-lat', c ? String(c.latitude) : '');
    setIfIdle('gps-lon', c ? String(c.longitude) : '');
    setIfIdle('gps-acc', c ? String(c.accuracyMeters) : '');
  }
}

async function render() {
  const r = await send({ type: 'state:get' });
  if (!r || !r.ok) {
    fail('Нет связи с расширением');
    return;
  }
  state = r;
  const s = r.settings;
  fillList('sites-list', s.sites, (d) => update([{ op: 'removeSite', domain: d }], 'site-error'));
  $('route-all').checked = s.routeAll;
  $('webrtc').checked = s.webrtcProtect;
  $('gps-enabled').checked = s.gpsEnabled;
  $('gps-mode').value = s.gpsMode;
  renderGps(s, r.profilePresets || []);
  $('strict-workers').checked = s.strictWorkers;
  fillProfiles(s.profileId);
  fillList('sw-allowed-list', s.swAllowed, (d) => set('swAllowed', s.swAllowed.filter((x) => x !== d)));
  setIfIdle('proxy-port', String(s.proxyPort));
  setIfIdle('status-port', String(s.statusPort));
}

// Сайты
// exact = true: только введённый хост (поддомен); false: домен целиком со всеми поддоменами.
async function addSite(exact) {
  const input = $('site-add-input');
  let d;
  try {
    d = siteEntry(input.value, exact);
  } catch {
    fail(errText('invalid-domain'), 'site-error');
    return;
  }
  if (state && state.settings.sites.includes(d)) {
    fail('Уже в списке', 'site-error');
    return;
  }
  if (await update([{ op: 'addSite', domain: input.value, exact }], 'site-error')) input.value = '';
}
$('site-add-btn').addEventListener('click', () => addSite(false));
$('site-add-host-btn').addEventListener('click', () => addSite(true));
$('site-add-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') addSite(false); });

// Флажки и режим
$('route-all').addEventListener('change', () => set('routeAll', $('route-all').checked));
$('webrtc').addEventListener('change', () => set('webrtcProtect', $('webrtc').checked));
$('gps-enabled').addEventListener('change', () => set('gpsEnabled', $('gps-enabled').checked));
$('gps-mode').addEventListener('change', () => set('gpsMode', $('gps-mode').value));
$('strict-workers').addEventListener('change', () => set('strictWorkers', $('strict-workers').checked));

// Координаты
async function applyCoords() {
  const raw = { lat: $('gps-lat').value.trim(), lon: $('gps-lon').value.trim(), acc: $('gps-acc').value.trim() };
  dirty.add('gps');
  const all = Object.values(raw);
  if (all.every((v) => v === '')) {
    $('gps-error').textContent = '';
    if (state && state.settings.gpsCoords !== null && (await set('gpsCoords', null, 'gps-error'))) clearDirty(['gps', 'gps-lat', 'gps-lon', 'gps-acc']);
    return;
  }
  const num = (v) => (v === '' ? null : (/^-?\d+([.,]\d+)?$/.test(v) ? Number(v.replace(',', '.')) : NaN));
  const lat = num(raw.lat);
  const lon = num(raw.lon);
  const acc = num(raw.acc);
  if ((lat !== null && !(lat >= -90 && lat <= 90)) || (lon !== null && !(lon >= -180 && lon <= 180))
    || (acc !== null && !(acc > 0 && acc <= 100000))) {
    fail('Неверные координаты или точность (широта −90…90, долгота −180…180, точность 1…100000 м)', 'gps-error');
    return;
  }
  if (lat === null || lon === null || acc === null) {
    $('gps-error').textContent = '';
    return; // ждём остальные поля
  }
  const label = 'Свои';
  if (await set('gpsCoords', { latitude: lat, longitude: lon, accuracyMeters: acc, label }, 'gps-error')) {
    clearDirty(['gps', 'gps-lat', 'gps-lon', 'gps-acc']);
    await render();
  }
}
function clearDirty(ids) {
  for (const i of ids) dirty.delete(i);
}
for (const id of ['gps-lat', 'gps-lon', 'gps-acc']) {
  const el = $(id);
  const slow = debounce(applyCoords, 350);
  el.addEventListener('input', () => { dirty.add(id); $('gps-preset').value = 'custom'; slow(); });
  el.addEventListener('change', applyCoords);
}
$('gps-preset').addEventListener('change', async () => {
  const v = $('gps-preset').value;
  clearDirty(['gps', 'gps-lat', 'gps-lon', 'gps-acc']);
  $('gps-error').textContent = '';
  if (v === 'profile') await set('gpsCoords', null, 'gps-error');
  else if (v.startsWith('p:')) {
    const p = (state.profilePresets || [])[Number(v.slice(2))];
    if (p) await set('gpsCoords', { latitude: p.latitude, longitude: p.longitude, accuracyMeters: p.accuracyMeters, label: p.label }, 'gps-error');
  }
  await render();
});

// Порты
function bindPort(id, key) {
  bindText(id, async (v) => {
    const n = /^\d+$/.test(v) ? Number(v) : NaN;
    if (!(n >= 1 && n <= 65535)) {
      fail('Порт должен быть числом от 1 до 65535', 'port-error');
      return;
    }
    $('port-error').textContent = '';
    if (await set(key, n, 'port-error')) dirty.delete(id);
  });
}
bindPort('proxy-port', 'proxyPort');
bindPort('status-port', 'statusPort');

// Service Worker: разрешённые сайты
$('sw-allowed-add').addEventListener('click', async () => {
  let d;
  try {
    d = normalizeDomain($('sw-allowed-input').value);
  } catch {
    fail(errText('invalid-domain'));
    return;
  }
  const cur = state ? state.settings.swAllowed : [];
  if (cur.includes(d)) {
    fail('Уже в списке');
    return;
  }
  if (await set('swAllowed', [...cur, d])) $('sw-allowed-input').value = '';
});

// Service Worker: снять
$('sw-clear-btn').addEventListener('click', () => {
  let d;
  try {
    d = normalizeDomain($('sw-clear-domain').value);
  } catch {
    fail(errText('invalid-domain'));
    return;
  }
  const dlg = $('sw-clear-dialog');
  $('sw-clear-text').textContent = `Снять Service Worker и очистить его данные для ${d}? Офлайн-режим и уведомления сайта перестанут работать.`;
  const close = () => { $('sw-clear-ok').onclick = null; $('sw-clear-cancel').onclick = null; if (dlg.open) dlg.close(); };
  $('sw-clear-cancel').onclick = close;
  $('sw-clear-ok').onclick = async () => {
    close();
    const r = await send({ type: 'sw:clear', domain: d });
    $('save-status').textContent = r && r.ok ? 'Service Worker снят' : `Не выполнено: ${r && r.error}`;
  };
  dlg.showModal();
});

chrome.storage.onChanged.addListener((_c, area) => {
  if (area === 'sync') render();
});
render();
