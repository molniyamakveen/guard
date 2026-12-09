// Настройки: значения по умолчанию, проверка, последовательная очередь изменений.
// Хранилище передаётся параметром (chrome.storage.sync в расширении, заглушка в тестах).
import { normalizeDomain, siteEntry, isExactEntry, entryHost } from '../shared/domains.js';
import { PROFILES } from '../shared/profiles.js';

export const MAX_ITEM_BYTES = 8192;

export const DEFAULTS = Object.freeze({
  schemaVersion: 1,
  sites: ['claude.ai', 'anthropic.com', 'claude.com', 'chatgpt.com', 'openai.com', 'oaistatic.com', 'oaiusercontent.com'],
  profileId: null,
  routingPause: null,
  routeAll: false,
  webrtcProtect: true,
  gpsEnabled: true,
  gpsMode: 'spoof',
  gpsCoords: null,
  strictWorkers: false,
  swAllowed: [],
  proxyPort: 47916,
  statusPort: 47917,
});

export function settingsError(code) {
  const e = new Error(code);
  e.code = code;
  return e;
}

const isBool = (v) => typeof v === 'boolean';
const isPort = (v) => Number.isInteger(v) && v >= 1 && v <= 65535;

function domainList(v) {
  if (!Array.isArray(v)) throw settingsError('invalid-value');
  const out = [];
  for (const d of v) {
    const n = siteEntry(entryHost(d), isExactEntry(d));
    if (!out.includes(n)) out.push(n);
  }
  return out;
}

const VALIDATORS = {
  sites: domainList,
  swAllowed: domainList,
  routingPause: (v) => { if (v !== null && v !== 'off' && !(typeof v === 'number' && Number.isFinite(v) && v > 0)) throw settingsError('invalid-value'); return v; },
  profileId: (v) => { if (v !== null && !PROFILES.some((p) => p.id === v)) throw settingsError('invalid-value'); return v; },
  routeAll: (v) => { if (!isBool(v)) throw settingsError('invalid-value'); return v; },
  webrtcProtect: (v) => { if (!isBool(v)) throw settingsError('invalid-value'); return v; },
  gpsEnabled: (v) => { if (!isBool(v)) throw settingsError('invalid-value'); return v; },
  strictWorkers: (v) => { if (!isBool(v)) throw settingsError('invalid-value'); return v; },
  gpsMode: (v) => { if (v !== 'spoof' && v !== 'block') throw settingsError('invalid-value'); return v; },
  gpsCoords: (v) => {
    if (v === null) return null;
    if (!v || typeof v !== 'object' || typeof v.latitude !== 'number' || typeof v.longitude !== 'number'
      || !(v.latitude >= -90 && v.latitude <= 90) || !(v.longitude >= -180 && v.longitude <= 180)
      || typeof v.accuracyMeters !== 'number' || !(v.accuracyMeters > 0 && v.accuracyMeters <= 100000)
      || (v.label !== undefined && typeof v.label !== 'string')) {
      throw settingsError('invalid-value');
    }
    return { latitude: v.latitude, longitude: v.longitude, accuracyMeters: v.accuracyMeters, label: v.label ?? '' };
  },
  proxyPort: (v) => { if (!isPort(v)) throw settingsError('invalid-value'); return v; },
  statusPort: (v) => { if (!isPort(v)) throw settingsError('invalid-value'); return v; },
};

const clone = (v) => JSON.parse(JSON.stringify(v));

export function createSettings(area) {
  let queue = Promise.resolve();

  /** Читает настройки; испорченное значение заменяется значением по умолчанию. */
  async function get() {
    const raw = (await area.get(null)) || {};
    const out = {};
    for (const key of Object.keys(DEFAULTS)) {
      if (key === 'schemaVersion') { out[key] = 1; continue; }
      if (key in raw) {
        try {
          out[key] = VALIDATORS[key](raw[key]);
          continue;
        } catch {
          // испорченное значение — берём умолчание
        }
      }
      out[key] = clone(DEFAULTS[key]);
    }
    return out;
  }

  async function run(ops) {
    if (!Array.isArray(ops)) throw settingsError('invalid-value');
    const cur = await get();
    const next = clone(cur);
    for (const op of ops) {
      if (!op || typeof op !== 'object') throw settingsError('invalid-value');
      if (op.op === 'addSite') {
        // exact: true — только этот хост; иначе домен и все поддомены.
        const d = siteEntry(op.domain, op.exact === true);
        if (!next.sites.includes(d)) next.sites.push(d);
      } else if (op.op === 'removeSite') {
        const d = siteEntry(entryHost(op.domain), isExactEntry(op.domain));
        next.sites = next.sites.filter((x) => x !== d);
      } else if (op.op === 'set') {
        if (typeof op.key !== 'string' || op.key === 'schemaVersion' || !(op.key in VALIDATORS)) {
          throw settingsError('invalid-value');
        }
        next[op.key] = VALIDATORS[op.key](op.value);
      } else {
        throw settingsError('invalid-value');
      }
    }
    const changes = {};
    for (const key of Object.keys(VALIDATORS)) {
      if (JSON.stringify(next[key]) !== JSON.stringify(cur[key])) {
        if (JSON.stringify(next[key]).length + key.length > MAX_ITEM_BYTES) throw settingsError('quota');
        changes[key] = next[key];
      }
    }
    if (Object.keys(changes).length) {
      try {
        await area.set(changes);
      } catch (e) {
        throw settingsError(/quota/i.test(String(e && e.message)) ? 'quota' : 'storage');
      }
    }
    return next;
  }

  /** Все изменения идут через одну очередь: два одновременных вызова не затирают друг друга. */
  function update(ops) {
    const p = queue.then(() => run(ops));
    queue = p.catch(() => {});
    return p;
  }

  return { get, update };
}
