// Service worker: связывает настройки, /status, маршрутизацию, WebRTC, значок и сообщения.
// Слушатели регистрируются синхронно на верхнем уровне (требование MV3); состояние восстанавливается при пробуждении.
import { createSettings } from './settings.js';
import { createStatus } from './status.js';
import { createRouting } from './routing.js';
import { createWebrtc } from './webrtc.js';
import { createIndicator } from './indicator.js';
import { createMessageHandler } from './messages.js';
import { indicatorRules, computeWarnings } from '../shared/indicator-rules.js';
import { matchRule } from '../shared/domains.js';
import { createEnv } from './env.js';
import { effectiveSettings } from '../shared/pause.js';
import { selectProfileFor } from '../shared/profiles.js';

// Копия выбранного профиля для синхронных вызовов (geoDefault); обновляется при каждом sync окружения и getState.
let profileIdCache = null;
import { createGeo } from './geo.js';
import { createSwClear } from './workers-sw.js';

const ALARM = 'guard-poll';
const PAUSE_ALARM = 'guard-pause-end';
const settings = createSettings(chrome.storage.sync);
const status = createStatus({ getSettings: settings.get });
const routing = createRouting();
const webrtc = createWebrtc();
const env = createEnv();

const WARN_TEXT = 'воркер сайта создан без подмены (CSP или Trusted Types) и видит настоящие значения';
const geo = createGeo({
  session: chrome.storage.session,
  contentSettings: chrome.contentSettings,
  getSettings: settings.get,
  getStatus: () => status.getState(),
  geoDefault: () => selectProfileFor({ profileId: profileIdCache }, status.getState().profile, status.getState().profileStatus).profile.geoDefault,
});
const swClear = createSwClear({ browsingData: chrome.browsingData, tabs: chrome.tabs, local: chrome.storage.local });

/** Предупреждения о воркерах по вкладкам (storage.session): последовательная запись, сброс при переходе вкладки. */
let warnChain = Promise.resolve();
function updateWorkerWarnings(fn) {
  const p = warnChain.then(async () => {
    const { workerWarnings } = await chrome.storage.session.get('workerWarnings');
    const all = workerWarnings || {};
    fn(all);
    await chrome.storage.session.set({ workerWarnings: all });
  });
  warnChain = p.catch(() => {});
  return p;
}
async function addWorkerWarning(tabId) {
  await updateWorkerWarnings((all) => { all[tabId] = [WARN_TEXT]; });
  await indicator.updateTab(tabId);
}

async function workerWarningsFor(tabId) {
  try {
    const { workerWarnings } = await chrome.storage.session.get('workerWarnings');
    return (workerWarnings && workerWarnings[tabId]) || [];
  } catch {
    return [];
  }
}

async function indicatorFor(tab) {
  const s = await settings.get();
  const warnings = computeWarnings(status.getState(), await workerWarningsFor(tab.id));
  return { ...indicatorRules({ url: tab.url, settings: s, routing: routing.getState(), status: status.getState(), warnings }), warnings };
}

const indicator = createIndicator(indicatorFor);

function envActive() {
  const st = status.getState();
  return st.reachable && st.vpn === 'up' && st.profileMatch !== 'unsupported';
}

/** Регистрация скриптов окружения и правила Accept-Language по текущему состоянию (последовательно, побеждает последнее). */
async function syncEnv() {
  const st = status.getState();
  const s = await settings.get();
  const eff = effectiveSettings(s, Date.now());
  profileIdCache = s.profileId;
  const sel = selectProfileFor(s, st.profile, st.profileStatus);
  await env.sync({ settings: eff, envActive: envActive(), profileFile: sel.profile ? sel.profile.file : null });
  try {
    await geo.applyContentSettings({ envActive: envActive(), settings: eff });
  } catch (e) {
    console.warn('guard: contentSettings.location не применён', e);
  }
}

/** Последовательное применение настроек (маршрутизация и WebRTC), без гонок. */
let chain = Promise.resolve();
function syncSettings(force = false) {
  const p = chain.then(async () => {
    const s = await settings.get();
    await routing.apply(effectiveSettings(s, Date.now()), force);
    await webrtc.apply(s.webrtcProtect, force);
  });
  chain = p.catch(() => {});
  return p;
}

async function persistSnapshot() {
  try {
    await chrome.storage.session.set({ statusSnapshot: status.getState() });
  } catch {
    // session недоступно — не критично
  }
}

async function refreshStatus() {
  await syncSettings();
  await status.refresh();
  await persistSnapshot();
  await syncEnv();
  await indicator.updateAll();
  return status.getState();
}

async function getState(tabId) {
  const s = await settings.get();
  let ind = null;
  let warnings = computeWarnings(status.getState(), []);
  profileIdCache = s.profileId;
  const sel = selectProfileFor(s, status.getState().profile, status.getState().profileStatus);
  if (tabId !== undefined && tabId !== null) {
    try {
      const r = await indicatorFor(await chrome.tabs.get(tabId));
      ind = { color: r.color, badge: r.badge, title: r.title };
      warnings = r.warnings;
    } catch {
      ind = null;
    }
  }
  if (status.getState().paused) warnings = [...warnings, 'Guard на паузе, окружение по-прежнему подменяется'];
  let geoLast = null;
  try {
    let host = null;
    if (tabId !== undefined && tabId !== null) host = new URL((await chrome.tabs.get(tabId)).url).hostname;
    geoLast = await geo.last(host);
  } catch {
    geoLast = null;
  }
  return {
    settings: s,
    status: status.getState(),
    routing: routing.getState(),
    webrtc: webrtc.getState(),
    envActive: envActive(),
    profilePresets: sel.profile ? sel.profile.geoPresets : [],
    envProfile: sel.profile ? { label: sel.profile.label, ianaName: sel.profile.ianaName, locale: sel.profile.locale, forced: !!sel.forced } : null,
    indicator: ind,
    warnings,
    geoLast,
  };
}

// Служебный ключ storage.local.exitIpUrlTemplate позволяет стенду тестов подменить адрес trace (http и порт стенда).
const getExitIpTemplate = async () => (await chrome.storage.local.get('exitIpUrlTemplate')).exitIpUrlTemplate;

const handle = createMessageHandler({ getExitIpTemplate, settings, geo, swClear, workerWarn: addWorkerWarning, sync: () => syncSettings().then(syncEnv).then(() => indicator.updateAll()), refreshStatus, getState });

globalThis.guard = {
  getState,
  refreshStatus,
  async indicatorFor(tabId) {
    const r = await indicatorFor(await chrome.tabs.get(tabId));
    return { color: r.color, badge: r.badge, title: r.title };
  },
};

// Восстановление состояния после засыпания и первичная инициализация.
const ready = (async () => {
  try {
    const { statusSnapshot } = await chrome.storage.session.get('statusSnapshot');
    status.setState(statusSnapshot);
  } catch {
    // нет снимка
  }
  await syncSettings(true);
  await chrome.alarms.create(ALARM, { periodInMinutes: 0.5 });
  // регистрации из снимка последнего применённого плана — до опроса /status (окно уязвимости после перезапуска браузера)
  await env.restore();
  await refreshStatus();
})().catch((e) => console.warn('guard: инициализация не удалась', e));

chrome.runtime.onInstalled.addListener(() => { ready.then(refreshStatus); });
chrome.runtime.onStartup.addListener(() => { ready.then(refreshStatus); });
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM) ready.then(refreshStatus);
  // Конец паузы расширения: вернуть маршрутизацию, подмену и геолокацию.
  if (a.name === PAUSE_ALARM) ready.then(async () => { await syncSettings(); await syncEnv(); await indicator.updateAll(); });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  ready.then(async () => {
    if (changes.routingPause && typeof changes.routingPause.newValue === 'number') chrome.alarms.create(PAUSE_ALARM, { when: changes.routingPause.newValue });
    await syncSettings();
    if (changes.statusPort) await status.refresh();
    await syncEnv();
    await indicator.updateAll();
  });
});

chrome.proxy.settings.onChange.addListener(() => {
  ready.then(async () => {
    await routing.refreshLevel().catch(() => {});
    await indicator.updateAll();
  });
});

chrome.webNavigation.onBeforeNavigate.addListener((d) => {
  if (d.frameId !== 0) return;
  ready.then(async () => {
    let host;
    try {
      const u = new URL(d.url);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
      host = u.hostname;
    } catch {
      return;
    }
    const s = await settings.get();
    if (!s.routeAll && !matchRule(host, s.sites)) return;
    await status.refreshThrottled(2000);
    await persistSnapshot();
    await indicator.updateAll();
  });
});

chrome.tabs.onActivated.addListener((info) => {
  ready.then(async () => {
    await status.refreshThrottled(2000);
    await indicator.updateAll();
  });
  void info;
});
// Новая навигация вкладки сбрасывает её предупреждения о воркерах; закрытая вкладка — тоже.
chrome.webNavigation.onCommitted.addListener((d) => {
  if (d.frameId !== 0) return;
  ready.then(() => updateWorkerWarnings((all) => { delete all[d.tabId]; })).catch(() => {});
});
chrome.tabs.onRemoved.addListener((tabId) => {
  ready.then(() => updateWorkerWarnings((all) => { delete all[tabId]; })).catch(() => {});
});
chrome.tabs.onUpdated.addListener((tabId) => { ready.then(() => indicator.updateTab(tabId)); });

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  ready.then(() => handle(msg, sender)).then(sendResponse);
  return true;
});
