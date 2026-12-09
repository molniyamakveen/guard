// Снятие Service Worker сайта: browsingData.remove({origins}, {serviceWorkers}) и запись в storage.local.swClearedSites.
import { normalizeDomain, matchRule } from '../shared/domains.js';

/** Источники для снятия: http(s) домена и www.домена плюс origin открытых вкладок, совпадающих с доменом. */
export function originsFor(domain, tabUrls) {
  const set = new Set();
  for (const scheme of ['http', 'https']) for (const h of [domain, 'www.' + domain]) set.add(`${scheme}://${h}`);
  for (const url of tabUrls) {
    try {
      const u = new URL(url);
      if ((u.protocol === 'http:' || u.protocol === 'https:') && matchRule(u.hostname, [domain])) set.add(u.origin);
    } catch {
      // служебная вкладка
    }
  }
  return [...set];
}

/** deps: {browsingData, tabs, local:{get,set}} */
export function createSwClear(deps) {
  async function clear(domain) {
    const d = normalizeDomain(domain); // бросает invalid-domain
    const tabs = await deps.tabs.query({});
    const origins = originsFor(d, tabs.map((t) => t.url || t.pendingUrl || ''));
    await deps.browsingData.remove({ origins }, { serviceWorkers: true });
    const { swClearedSites } = await deps.local.get('swClearedSites');
    const list = Array.isArray(swClearedSites) ? swClearedSites : [];
    if (!list.includes(d)) await deps.local.set({ swClearedSites: [...list, d] });
    return { ok: true, origins };
  }
  return { clear };
}
