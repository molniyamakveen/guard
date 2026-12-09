// Опрос /status GuardProxy (договор п. 1.4). Зависимости передаются параметрами, чтобы тестировать в node.
import { parseStatus } from '../shared/status-parse.js';
import { selectProfile } from '../shared/profiles.js';

export function initialStatus() {
  return {
    reachable: false, checkedAt: null, seq: 0, error: null, vpn: 'unknown', paused: false, pausedUntil: null,
    profileStatus: null, profile: null, profileMatch: 'ok', socksPort: null, geoInvalid: false,
  };
}

/** Совпадение профиля от /status с профилями пакета: ok | fallback (профиля нет, встроенный) | unsupported. */
export function matchProfile(profile, profileStatus) {
  return selectProfile(profile, profileStatus).match;
}

export function createStatus({ fetchFn = (...a) => fetch(...a), getSettings, now = () => Date.now(), timeoutMs = 2000 }) {
  let seq = 0;
  let applied = 0;
  let state = initialStatus();
  let lastStart = -Infinity;
  const listeners = [];

  async function query(port) {
    const ctl = new AbortController();
    let timer;
    const timeout = new Promise((_, rej) => {
      timer = setTimeout(() => { ctl.abort(); rej(Object.assign(new Error('timeout'), { code: 'timeout' })); }, timeoutMs);
    });
    try {
      const run = (async () => {
        const res = await fetchFn(`http://127.0.0.1:${port}/status`, { cache: 'no-store', credentials: 'omit', signal: ctl.signal });
        if (res.status !== 200) return { error: 'http-' + res.status };
        const p = parseStatus(await res.text());
        return p.ok ? { status: p.status } : { error: p.error };
      })();
      run.catch(() => {});
      return await Promise.race([run, timeout]);
    } catch (e) {
      return { error: e && (e.code === 'timeout' || e.name === 'AbortError') ? 'timeout' : 'unreachable' };
    } finally {
      clearTimeout(timer);
    }
  }

  /** Свежий опрос. Ответ, пришедший позже более нового, отбрасывается. */
  async function refresh() {
    const my = ++seq;
    lastStart = now();
    const settings = await getSettings();
    const r = await query(settings.statusPort);
    if (my < applied) return state;
    applied = my;
    if (r.status) {
      const s = r.status;
      state = {
        reachable: true, checkedAt: now(), seq: my, error: null, vpn: s.guard.vpn, paused: s.guard.paused,
        pausedUntil: s.guard.pausedUntil, profileStatus: s.profileStatus, profile: s.profile,
        profileMatch: matchProfile(s.profile, s.profileStatus), socksPort: s.proxy.socksPort ?? null,
        geoInvalid: s.geoInvalid,
      };
    } else {
      state = { ...initialStatus(), checkedAt: now(), seq: my, error: r.error };
    }
    for (const cb of listeners) cb(state);
    return state;
  }

  /** Опрос не чаще раза в minMs (по навигации). */
  async function refreshThrottled(minMs = 2000) {
    if (now() - lastStart < minMs) return state;
    return refresh();
  }

  return {
    refresh,
    refreshThrottled,
    getState: () => state,
    setState(s) { if (s && !applied) state = { ...initialStatus(), ...s }; },
    onChange(cb) { listeners.push(cb); },
  };
}
