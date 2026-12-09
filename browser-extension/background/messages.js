// API сообщений к background (договор п. 1.6). Зависимости передаются параметром.
import { normalizeDomain, matchRule } from '../shared/domains.js';
import { senderOrigin } from './geo.js';

const CONTENT_TYPES = ['geo:config', 'geo:log', 'perm:get', 'perm:grant', 'worker:warn'];

/** Разбор ответа /cdn-cgi/trace: {ip, loc} или null. */
export function parseTrace(text) {
  const m = {};
  for (const line of String(text).split('\n')) {
    const i = line.indexOf('=');
    if (i > 0) m[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return m.ip ? { ip: m.ip, loc: m.loc || '' } : null;
}

/**
 * deps: {settings:{get,update}, sync(), refreshStatus(), getState(tabId), fetchFn, now, geo, swClear, workerWarn(tabId, reason)}
 * Сообщения от content script (geo:*, perm:*, worker:warn): сайт берётся из sender (origin/url), а не из тела сообщения.
 * Возвращает handle(msg) → Promise<{ok:true,...}|{ok:false,error}>.
 */
export function createMessageHandler(deps) {
  const exitCache = new Map();
  const now = deps.now || (() => Date.now());
  const fetchFn = deps.fetchFn || ((...a) => fetch(...a));

  async function exitIp(domain) {
    let d;
    try {
      d = normalizeDomain(domain);
    } catch {
      return { ok: false, error: 'unknown' };
    }
    const settings = await deps.settings.get();
    if (!matchRule(d, settings.sites)) return { ok: false, error: 'unknown' };
    const hit = exitCache.get(d);
    if (hit && now() - hit.at < 60000) return hit.value;
    let value = { ok: false, error: 'unknown' };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 5000);
    try {
      const tpl = (deps.getExitIpTemplate && (await deps.getExitIpTemplate())) || 'https://{domain}/cdn-cgi/trace';
      const res = await fetchFn(tpl.replace('{domain}', d), { cache: 'no-store', credentials: 'omit', signal: ctl.signal });
      if (res.status === 200) {
        const t = parseTrace(await res.text());
        if (t) value = { ok: true, ip: t.ip, loc: t.loc };
      }
    } catch {
      // сеть недоступна — остаётся unknown
    } finally {
      clearTimeout(timer);
    }
    exitCache.set(d, { at: now(), value });
    return value;
  }

  /** Сообщение content script: проверка отправителя и выбранного сайта, затем действие. */
  async function fromContent(msg, sender) {
    const src = senderOrigin(sender);
    const tabId = sender && sender.tab && Number.isInteger(sender.tab.id) ? sender.tab.id : null;
    if (!src || tabId === null || tabId < 0) return { ok: false, error: 'bad-sender' };
    const settings = await deps.settings.get();
    if (!matchRule(src.host, settings.sites)) return { ok: false, error: 'not-selected' };
    switch (msg.type) {
      case 'geo:config': return deps.geo.config(src.origin);
      case 'perm:get': return deps.geo.permGet(src.origin);
      case 'perm:grant': return deps.geo.permGrant(src.origin);
      case 'geo:log':
        if (msg.response !== 'spoof' && msg.response !== 'block') return { ok: false, error: 'invalid-value' };
        return deps.geo.log(src.host, msg.response);
      default: // worker:warn
        if (msg.reason !== 'csp' && msg.reason !== 'tt') return { ok: false, error: 'invalid-value' };
        await deps.workerWarn(tabId, msg.reason);
        return { ok: true };
    }
  }

  return async function handle(msg, sender) {
    try {
      if (msg && CONTENT_TYPES.includes(msg.type)) return await fromContent(msg, sender);
      switch (msg && msg.type) {
        case 'state:get':
          return { ok: true, ...(await deps.getState(msg.tabId)) };
        case 'status:refresh':
          await deps.refreshStatus();
          return { ok: true, ...(await deps.getState(msg.tabId)) };
        case 'settings:update': {
          const next = await deps.settings.update(msg.ops);
          await deps.sync();
          return { ok: true, settings: next };
        }
        case 'exitip:get':
          return exitIp(msg.domain);
        case 'sw:clear':
          return await deps.swClear.clear(msg.domain);
        default:
          return { ok: false, error: 'unknown-message' };
      }
    } catch (e) {
      return { ok: false, error: (e && e.code) || 'internal' };
    }
  };
}
