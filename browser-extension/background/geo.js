// Геолокация на стороне background: координаты и базовая точка для origin, виртуальное разрешение, журнал (только storage.session),
// блокировка браузерной геолокации (contentSettings) для выбранных сайтов. Зависимости передаются параметрами (тесты без chrome.*).
import { chooseCoords, coordsKey, pickBase } from '../shared/geo-math.js';
import { isExactEntry, entryHost } from '../shared/domains.js';

const LOG_MAX = 100;

/**
 * Источник сообщения content script: origin берётся из sender (origin или url), а не из тела сообщения.
 * @returns {{origin:string, host:string}|null} только для http(s)
 */
export function senderOrigin(sender) {
  if (!sender) return null;
  for (const c of [sender.origin, sender.url]) {
    if (typeof c !== 'string') continue;
    try {
      const u = new URL(c);
      if (u.protocol === 'http:' || u.protocol === 'https:') return { origin: u.origin, host: u.hostname };
    } catch {
      // не URL — пробуем следующий источник
    }
  }
  return null;
}

/** Шаблоны contentSettings для списка сайтов: http и https, домен и поддомены. */
export function locationPatterns(sites) {
  const out = [];
  for (const d of sites) {
    for (const scheme of ['http', 'https']) {
      // `*.d` покрывает и сам домен; `[*.]` Chrome отвергает. Точный хост — без поддоменов.
      out.push(isExactEntry(d) ? `${scheme}://${entryHost(d)}/*` : `${scheme}://*.${d}/*`);
    }
  }
  return out;
}

/**
 * deps: {session:{get,set}, contentSettings?:{location:{set,clear}}, getSettings(), getStatus(), geoDefault(), rand?, now?}
 */
export function createGeo(deps) {
  const rand = deps.rand || Math.random;
  const now = deps.now || (() => Date.now());
  let chain = Promise.resolve();
  /** Последовательные изменения хранилища: чтение-изменение-запись без гонок. */
  function serial(fn) {
    const p = chain.then(fn);
    chain = p.catch(() => {});
    return p;
  }
  const read = async (key, def) => ((await deps.session.get(key))[key] ?? def);

  /** Ответ на geo:config: выбранные координаты и базовая точка origin (одна на сеанс браузера). */
  async function config(origin) {
    const settings = await deps.getSettings();
    if (!settings.gpsEnabled) return { ok: false, error: 'off' };
    const c = chooseCoords({ settings, status: deps.getStatus(), geoDefault: deps.geoDefault() });
    const key = coordsKey(c);
    const base = await serial(async () => {
      const all = await read('geoBase', {});
      let b = all[origin];
      if (!b || b.key !== key) {
        b = { key, ...pickBase(c, rand) };
        all[origin] = b;
        await deps.session.set({ geoBase: all });
      }
      return b;
    });
    return {
      ok: true, mode: settings.gpsMode, latitude: c.latitude, longitude: c.longitude, accuracyMeters: c.accuracyMeters,
      baseLatitude: base.latitude, baseLongitude: base.longitude,
    };
  }

  /** Виртуальное состояние разрешения: block — denied; spoof — granted после первого обращения origin, иначе prompt. */
  async function permGet(origin) {
    const settings = await deps.getSettings();
    if (settings.gpsMode === 'block') return { ok: true, state: 'denied' };
    return { ok: true, state: (await read('geoGranted', [])).includes(origin) ? 'granted' : 'prompt' };
  }

  async function permGrant(origin) {
    await serial(async () => {
      const list = await read('geoGranted', []);
      if (!list.includes(origin)) await deps.session.set({ geoGranted: [...list, origin] });
    });
    return { ok: true };
  }

  async function log(host, response) {
    await serial(async () => {
      const list = await read('geoLog', []);
      list.push({ site: host, at: now(), response });
      await deps.session.set({ geoLog: list.slice(-LOG_MAX) });
    });
    return { ok: true };
  }

  /** Последняя запись журнала: для хоста вкладки (или последняя вообще). */
  async function last(host) {
    const list = await read('geoLog', []);
    for (let i = list.length - 1; i >= 0; i--) if (!host || list[i].site === host) return list[i];
    return null;
  }

  /** При envActive и gpsEnabled — block для выбранных сайтов, иначе очистка; меняется только при смене набора. */
  async function applyContentSettings({ envActive, settings }) {
    const cs = deps.contentSettings;
    if (!cs || !cs.location) return;
    const on = envActive && settings.gpsEnabled && settings.sites.length > 0;
    const patterns = on ? locationPatterns(settings.sites) : [];
    const sig = JSON.stringify(patterns);
    await serial(async () => {
      if ((await read('geoCsSig', null)) === sig) return;
      await cs.location.clear({});
      let failed = 0;
      for (const primaryPattern of patterns) {
        try {
          await cs.location.set({ primaryPattern, setting: 'block' });
        } catch (e) {
          // шаблон не принят браузером — остальные применяются; подпись не записывается, чтобы повторить при следующем вызове
          failed += 1;
          console.warn('guard: contentSettings.location не принял шаблон', primaryPattern, e);
        }
      }
      if (failed === 0) await deps.session.set({ geoCsSig: sig });
    });
  }

  return { config, permGet, permGrant, log, last, applyContentSettings };
}
