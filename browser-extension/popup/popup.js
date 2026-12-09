// popup: показывает состояние и меняет настройки только через сообщения к background.
import { describe, formatPauseTime } from './view.js';
import { pauseActive } from '../shared/pause.js';

const $ = (id) => document.getElementById(id);
const send = (msg) => chrome.runtime.sendMessage(msg);
const ERRORS = {
  'invalid-domain': 'Неверный домен',
  'invalid-value': 'Неверное значение',
  quota: 'Превышена квота хранилища (quota)',
};
const errText = (e) => ERRORS[e] || `Ошибка: ${e}`;

let tab = null;
let view = null;
let renderSeq = 0;

async function getTab() {
  const id = Number(new URLSearchParams(location.search).get('tab'));
  if (id) return chrome.tabs.get(id);
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  return t || null;
}

function setStatus(text) {
  $('popup-status').textContent = text || '';
}

async function render(refresh) {
  const seq = ++renderSeq;
  tab = tab || (await getTab().catch(() => null));
  const msg = { type: refresh ? 'status:refresh' : 'state:get', tabId: tab ? tab.id : undefined };
  const state = await send(msg);
  if (seq !== renderSeq) return;
  if (!state || !state.ok) {
    setStatus('Нет связи с расширением');
    return;
  }
  view = describe(state, tab && tab.url);
  $('vpn-state').textContent = view.vpnText;
  $('proxy-state').textContent = view.proxyText;
  $('env-summary').textContent = view.envText;
  $('site-text').textContent = view.siteText;
  $('site-rule').textContent = view.siteRule || '';
  const toggle = $('site-toggle');
  toggle.checked = !!view.siteRule;
  toggle.disabled = !view.canToggle;
  $('gps-toggle').checked = state.settings.gpsEnabled;
  renderPause(state.settings.routingPause);
  $('gps-text').textContent = view.gpsText;
  $('geo-line').textContent = view.geoLine;
  const ul = $('warnings');
  ul.replaceChildren(...view.warnings.map((w) => Object.assign(document.createElement('li'), { textContent: w })));
  if (view.siteRule) {
    $('exit-ip').textContent = '…';
    const r = await send({ type: 'exitip:get', domain: view.siteRule });
    if (seq === renderSeq) $('exit-ip').textContent = r && r.ok && r.ip ? `${r.ip} (${r.loc || '?'})` : 'неизвестно';
  } else {
    $('exit-ip').textContent = '—';
  }
}

/** Показывает диалог; возвращает true при OK. */
function ask(text, okLabel) {
  return new Promise((resolve) => {
    const dlg = $('confirm');
    $('confirm-text').textContent = text;
    $('confirm-ok').textContent = okLabel;
    const done = (v) => {
      $('confirm-ok').onclick = null;
      $('confirm-cancel').onclick = null;
      dlg.onclose = null;
      if (dlg.open) dlg.close();
      resolve(v);
    };
    $('confirm-ok').onclick = () => done(true);
    $('confirm-cancel').onclick = () => done(false);
    dlg.onclose = () => done(false);
    dlg.showModal();
  });
}

async function onSiteToggle() {
  const toggle = $('site-toggle');
  if (!view || !view.canToggle) return;
  if (toggle.checked) {
    const domain = view.siteToAdd;
    const ok = await ask(
      `Добавить ${domain} в список? Service Worker сайта будет снят: офлайн-режим и уведомления сайта перестанут работать.`,
      'Добавить и снять Service Worker',
    );
    if (ok) {
      const r = await send({ type: 'settings:update', ops: [{ op: 'addSite', domain }] });
      if (!r.ok) setStatus(errText(r.error));
      else {
        const c = await send({ type: 'sw:clear', domain });
        if (!c.ok) setStatus(`Service Worker не снят: ${c.error}`);
      }
    }
  } else {
    const rule = view.siteRule;
    const ok = await ask(`Удалить правило «${rule}» из списка? Сайт будет открываться напрямую.`, 'Удалить правило');
    if (ok) {
      const r = await send({ type: 'settings:update', ops: [{ op: 'removeSite', domain: rule }] });
      if (!r.ok) setStatus(errText(r.error));
    }
  }
  await render(false);
}

$('site-toggle').addEventListener('change', onSiteToggle);
$('gps-toggle').addEventListener('change', async () => {
  const r = await send({ type: 'settings:update', ops: [{ op: 'set', key: 'gpsEnabled', value: $('gps-toggle').checked }] });
  if (!r.ok) setStatus(errText(r.error));
  await render(false);
});
// Пауза расширения: выбранные сайты открываются напрямую (без GuardProxy и подмены), правила Guard не меняются.
function renderPause(pause) {
  const active = pauseActive(pause, Date.now());
  let text = 'Защита расширения включена';
  if (pause === 'off') text = 'Расширение выключено, пока не включите';
  else if (active) text = 'Пауза до ' + (formatPauseTime(new Date(pause).toISOString()) || '—') + ': выбранные сайты без защиты';
  $('pause-text').textContent = text;
  $('pause-on').hidden = !active;
  for (const id of ['pause-15', 'pause-60', 'pause-off']) $(id).hidden = active;
}
async function setPause(value) {
  await send({ type: 'settings:update', ops: [{ op: 'set', key: 'routingPause', value }] });
  render(false);
}
$('pause-15').addEventListener('click', () => setPause(Date.now() + 15 * 60 * 1000));
$('pause-60').addEventListener('click', () => setPause(Date.now() + 60 * 60 * 1000));
$('pause-off').addEventListener('click', () => setPause('off'));
$('pause-on').addEventListener('click', () => setPause(null));

$('open-options').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});
chrome.storage.onChanged.addListener((_c, area) => {
  if (area === 'sync') render(false);
});

render(true);
