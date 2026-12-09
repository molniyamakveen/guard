// Правила значка (договор п. 1.5). Чистый модуль без chrome.*.
import { matchRule } from './domains.js';

export const CONTROLLED = 'controlled_by_this_extension';

/** Предупреждения по профилю и воркерам (строки для title и popup). */
export function computeWarnings(status, workerWarnings = []) {
  const w = [];
  if (status && status.profileMatch === 'unsupported') w.push('профиль не поддерживается, окружение не подменяется');
  if (status && status.profileMatch === 'fallback') w.push('профиль не получен от Guard, используется встроенный');
  for (const x of workerWarnings || []) w.push(String(x));
  return w;
}

/**
 * @param {{url?:string, settings:{sites:string[],routeAll:boolean}, routing:{levelOfControl?:string},
 *          status:{reachable:boolean,vpn:string,paused:boolean,profileMatch:string}, warnings?:string[]}} a
 * @returns {{color:'gray'|'red'|'yellow'|'green', badge:string, title:string}}
 */
export function indicatorRules({ url, settings, routing, status, warnings = [] }) {
  let host = null;
  try {
    const u = new URL(url);
    if (u.protocol === 'http:' || u.protocol === 'https:') host = u.hostname;
  } catch {
    host = null;
  }
  if (!host || !(settings.routeAll || matchRule(host, settings.sites))) {
    return { color: 'gray', badge: '', title: 'Сайт не в списке' };
  }
  if (!routing || routing.levelOfControl !== CONTROLLED) {
    return { color: 'red', badge: '!', title: 'Прокси управляет другое расширение' };
  }
  if (!status.reachable) return { color: 'red', badge: '', title: 'GuardProxy недоступен — сайт не откроется' };
  if (status.vpn === 'down') return { color: 'red', badge: '', title: 'VPN выключен — сайт не откроется' };
  if (status.vpn === 'unknown') return { color: 'red', badge: '', title: 'Состояние VPN неизвестно' };
  if (status.paused) return { color: 'yellow', badge: '!', title: 'Guard на паузе' };
  if (warnings.length) {
    return { color: 'green', badge: '!', title: 'Через VPN; предупреждение: ' + warnings.join('; ') };
  }
  return { color: 'green', badge: '', title: 'Через VPN' };
}
