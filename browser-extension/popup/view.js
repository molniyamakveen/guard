// Чистая функция состояние -> тексты popup. Без chrome.* и DOM, тестируется в node.
import { matchRule, siteFromHost } from '../shared/domains.js';
import { computeWarnings, CONTROLLED } from '../shared/indicator-rules.js';

const pad = (n) => String(n).padStart(2, '0');

/** Время паузы в местном формате ЧЧ:ММ; null, если не удалось разобрать. */
export function formatPauseTime(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * @param {object} state ответ state:get ({settings,status,routing,envActive,warnings,geoLast,...})
 * @param {string} [tabUrl] адрес вкладки
 */
export function describe(state, tabUrl) {
  const { settings, status, routing } = state;
  let host = null;
  try {
    const u = new URL(tabUrl);
    if (u.protocol === 'http:' || u.protocol === 'https:') host = u.hostname;
  } catch {
    host = null;
  }

  let vpnText;
  if (!status.reachable) vpnText = 'Состояние VPN неизвестно';
  else if (status.paused) {
    const t = formatPauseTime(status.pausedUntil);
    vpnText = `Guard на паузе${t ? ' до ' + t : ''} — выбранные сайты идут без защиты Guard`;
  } else if (status.vpn === 'up') vpnText = 'VPN работает';
  else if (status.vpn === 'down') vpnText = 'VPN выключен — сайт не откроется';
  else vpnText = 'Состояние VPN неизвестно';

  const conflict = !!(routing && routing.levelOfControl && routing.levelOfControl !== CONTROLLED);
  let proxyText;
  if (conflict) proxyText = 'Прокси управляет другое расширение';
  else if (!status.reachable) proxyText = 'GuardProxy недоступен';
  else proxyText = 'GuardProxy доступен';

  const warnings = [];
  if (conflict) warnings.push('Прокси управляет другое расширение');
  if (status.profileMatch === 'unsupported') warnings.push('Профиль прокси не поддерживается — окружение не подменяется');
  if (status.profileMatch === 'fallback') warnings.push('Профиль прокси недоступен — используется встроенный (DE)');
  const profileTexts = computeWarnings(status, []);
  const workerExtra = (state.warnings || []).filter((w) => !profileTexts.includes(w));
  if (workerExtra.length) warnings.push('Воркер сайта видит настоящие значения');

  const siteRule = host ? matchRule(host, settings.sites) : null;

  let envText = 'не подменяется';
  if (state.envActive && state.envProfile) envText = `${state.envProfile.label}: ${state.envProfile.ianaName}, ${state.envProfile.locale}`;
  else if (state.envActive && status.profile) envText = `${status.profile.timeZone.ianaName}, ${status.profile.locale.name}`;

  let gpsText;
  if (!settings.gpsEnabled) gpsText = 'Защита геолокации выключена';
  else gpsText = settings.gpsMode === 'block' ? 'Геолокация блокируется' : 'Геолокация подменяется';

  let geoLine = '';
  const g = state.geoLast;
  if (g && g.site) {
    if (g.response === 'spoof') geoLine = `${g.site} запросил геолокацию, выдана подмена`;
    else if (g.response === 'block') geoLine = `${g.site} запросил геолокацию, запрос заблокирован`;
  }

  return {
    vpnText,
    proxyText,
    siteRule,
    envText,
    warnings,
    gpsText,
    geoLine,
    host,
    siteToAdd: host ? siteFromHost(host) : null,
    canToggle: host !== null,
    siteText: host === null ? 'страница браузера' : (siteRule ? `в списке: ${siteRule}` : 'не в списке'),
  };
}
