// План регистрации скриптов окружения и правила Accept-Language. Чистый модуль без chrome.*.
import { matchRule, isExactEntry, entryHost } from './domains.js';
import { profileByFile } from './profiles.js';

// Правило хранится как dynamic (переживает перезапуск браузера, как и регистрации скриптов).
export const DNR_RULE_ID = 4101;
export const ALL_RESOURCE_TYPES = ['main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 'font', 'object', 'xmlhttprequest',
  'ping', 'csp_report', 'media', 'websocket', 'webtransport', 'webbundle', 'other'];

const patterns = (domains) => domains.flatMap((d) => (isExactEntry(d)
  ? [`*://${entryHost(d)}/*`]
  : [`*://${d}/*`, `*://*.${d}/*`]));

/** Файлы MAIN-скрипта в порядке выполнения: настройки кодируются выбором файлов (договор п. 0.1). */
export function mainFiles(settings, swAllow, profileFile) {
  const gps = !settings.gpsEnabled ? 'off' : settings.gpsMode === 'block' ? 'block' : 'spoof';
  return [
    'inject/cfg/begin.js',
    profileFile,
    `inject/cfg/gps-${gps}.js`,
    `inject/cfg/workers-${settings.strictWorkers ? 'strict' : 'soft'}.js`,
    `inject/cfg/sw-${swAllow ? 'allow' : 'block'}.js`,
    'inject/main-world.js',
  ];
}

/**
 * @param {{settings:object, envActive:boolean, profileFile:string}} a
 * @returns {{scripts:object[], dnrRules:object[]}}
 */
export function planRegistrations({ settings, envActive, profileFile }) {
  const profile = profileByFile(profileFile);
  if (!envActive || !profile || !settings.sites.length) return { scripts: [], dnrRules: [] };
  const sites = settings.sites;
  const swAllowed = settings.swAllowed || [];
  // swAllowed ∩ sites: разрешённый домен внутри выбранного (или совпадающий) либо выбранный внутри разрешённого.
  const allowDomains = [...new Set([...swAllowed.filter((a) => matchRule(a, sites)), ...sites.filter((s) => matchRule(s, swAllowed))])];

  const common = { runAt: 'document_start', allFrames: true, matchOriginAsFallback: true, persistAcrossSessions: true };
  const scripts = [];
  // «block»: все выбранные сайты, кроме разрешённых для Service Worker; «allow»: только разрешённые.
  const sets = [
    { key: 'block', matches: patterns(sites), exclude: patterns(allowDomains) },
    { key: 'allow', matches: patterns(allowDomains), exclude: [] },
  ];
  for (const set of sets) {
    if (!set.matches.length) continue;
    const main = { id: `guard-main-sw-${set.key}`, matches: set.matches, js: mainFiles(settings, set.key === 'allow', profileFile), world: 'MAIN', ...common };
    const iso = { id: `guard-iso-sw-${set.key}`, matches: set.matches, js: ['inject/isolated.js'], world: 'ISOLATED', ...common };
    if (set.exclude.length) { main.excludeMatches = set.exclude; iso.excludeMatches = set.exclude; }
    scripts.push(main, iso);
  }
  const dnrRules = [{
    id: DNR_RULE_ID,
    priority: 1,
    action: { type: 'modifyHeaders', requestHeaders: [{ header: 'accept-language', operation: 'set', value: profile.acceptLanguage }] },
    condition: { requestDomains: sites.map(entryHost), resourceTypes: ALL_RESOURCE_TYPES },
  }];
  return { scripts, dnrRules };
}
