// Окружение: регистрация MAIN/ISOLATED-скриптов и правило Accept-Language по плану shared/registration-plan.js.
// Применения строго последовательны; пока идёт применение, новое состояние ждёт и побеждает последнее.
// Снимок последнего применённого плана (storage.local.envSnapshot) позволяет восстановить регистрации
// при старте service worker до первого опроса /status. Снимок содержит план, а не состояние: после down он пустой.
import { planRegistrations, DNR_RULE_ID } from '../shared/registration-plan.js';

const PREFIX = 'guard-';
const FIELDS = ['matches', 'excludeMatches', 'js', 'runAt', 'allFrames', 'matchOriginAsFallback', 'persistAcrossSessions', 'world'];
export const SNAPSHOT_KEY = 'envSnapshot';
const SNAPSHOT_VERSION = 1;
const RUN_AT = ['document_start', 'document_end', 'document_idle'];
const WORLDS = ['MAIN', 'ISOLATED'];
const RESTORE = { restore: true };

const norm = (s) => JSON.stringify(FIELDS.map((k) => (s[k] === undefined || (Array.isArray(s[k]) && !s[k].length && k === 'excludeMatches') ? null : s[k])));

/** Поля скрипта, которые нужны для точного восстановления регистрации (в фиксированном порядке). */
const toSnap = (s) => ({
  id: s.id,
  matches: s.matches,
  excludeMatches: s.excludeMatches || [],
  js: s.js,
  runAt: s.runAt,
  world: s.world,
  allFrames: s.allFrames,
  matchOriginAsFallback: s.matchOriginAsFallback,
  persistAcrossSessions: s.persistAcrossSessions,
});

/** Обратное преобразование снимка в формат chrome.scripting. */
const fromSnap = (s) => {
  const o = { id: s.id, matches: s.matches, js: s.js, runAt: s.runAt, world: s.world, allFrames: s.allFrames, matchOriginAsFallback: s.matchOriginAsFallback, persistAcrossSessions: s.persistAcrossSessions };
  if (s.excludeMatches.length) o.excludeMatches = s.excludeMatches;
  return o;
};

const isStrArr = (a) => Array.isArray(a) && a.every((x) => typeof x === 'string');

/** Проверяет снимок. Возвращает список скриптов в каноническом виде или null, если снимок испорчен. */
function parseSnapshot(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== SNAPSHOT_VERSION || !Array.isArray(raw.scripts)) return null;
  const ids = new Set();
  const out = [];
  for (const s of raw.scripts) {
    if (!s || typeof s !== 'object') return null;
    const ok = typeof s.id === 'string' && s.id.startsWith(PREFIX) && !ids.has(s.id)
      && isStrArr(s.matches) && s.matches.length > 0
      && isStrArr(s.excludeMatches ?? [])
      && isStrArr(s.js) && s.js.length > 0 && s.js.every((f) => f.startsWith('inject/') && !f.includes('..'))
      && RUN_AT.includes(s.runAt) && WORLDS.includes(s.world)
      && typeof s.allFrames === 'boolean' && typeof s.matchOriginAsFallback === 'boolean' && typeof s.persistAcrossSessions === 'boolean';
    if (!ok) return null;
    ids.add(s.id);
    out.push(toSnap({ ...s, excludeMatches: s.excludeMatches ?? [] }));
  }
  return out;
}

/**
 * @param {{scripting?:object, dnr?:object, storage?:object}} api  chrome.scripting, chrome.declarativeNetRequest,
 *   chrome.storage.local (или заглушки). Без storage снимок не сохраняется и не читается.
 */
export function createEnv({
  scripting = globalThis.chrome?.scripting,
  dnr = globalThis.chrome?.declarativeNetRequest,
  storage = globalThis.chrome?.storage?.local,
} = {}) {
  let pending = null;
  let running = null;
  let applied = null;
  let lastError = null;
  let stateSeen = false;
  let savedSig = null;

  /** Приводит регистрации к списку скриптов: удаляет лишние, добавляет и обновляет остальные. */
  async function reconcile(scripts) {
    const existing = (await scripting.getRegisteredContentScripts()).filter((s) => s.id.startsWith(PREFIX));
    const byId = new Map(existing.map((s) => [s.id, s]));
    const want = new Set(scripts.map((s) => s.id));
    const remove = existing.filter((s) => !want.has(s.id)).map((s) => s.id);
    if (remove.length) await scripting.unregisterContentScripts({ ids: remove });
    const add = [];
    const upd = [];
    for (const s of scripts) {
      const cur = byId.get(s.id);
      if (!cur) add.push(s);
      else if (norm(cur) !== norm(s)) upd.push(s);
    }
    if (upd.length) await scripting.updateContentScripts(upd);
    if (add.length) await scripting.registerContentScripts(add);
  }

  /** Сохраняет снимок применённого плана; пишет, только если план изменился. Ошибка записи не ломает применение. */
  async function saveSnapshot(scripts) {
    if (!storage) return;
    const snap = { v: SNAPSHOT_VERSION, scripts: scripts.map(toSnap) };
    const sig = JSON.stringify(snap);
    if (sig === savedSig) return;
    try {
      await storage.set({ [SNAPSHOT_KEY]: snap });
      savedSig = sig;
    } catch (e) {
      console.warn('guard: снимок окружения не сохранён', e);
    }
  }

  async function applyOnce({ settings, envActive, profileFile }) {
    const plan = planRegistrations({ settings, envActive, profileFile });
    await reconcile(plan.scripts);

    // dynamic-правило (а не session): как и скрипты с persistAcrossSessions, оно переживает перезапуск браузера,
    // и заголовок не расходится с подменой в JS до первого refreshStatus.
    const rules = await dnr.getDynamicRules();
    const have = rules.filter((r) => r.id === DNR_RULE_ID);
    const sig = (list) => JSON.stringify(list.map((r) => [r.id, r.action && r.action.requestHeaders && r.action.requestHeaders.map((h) => [h.header, h.operation, h.value]),
      r.condition && r.condition.requestDomains, r.condition && r.condition.resourceTypes]));
    const same = sig(have) === sig(plan.dnrRules);
    if (!same) await dnr.updateDynamicRules({ removeRuleIds: [DNR_RULE_ID], addRules: plan.dnrRules });
    applied = { scripts: plan.scripts.map((s) => s.id), rules: plan.dnrRules.length };
    await saveSnapshot(plan.scripts);
  }

  /** Восстанавливает регистрации из снимка тем же путём (register/update/unregister). Правило DNR не трогает: оно уже dynamic. */
  async function restoreOnce() {
    // если состояние уже пришло (sync), снимок устарел и не применяется
    if (stateSeen || !storage) return;
    let raw;
    try {
      raw = (await storage.get(SNAPSHOT_KEY))[SNAPSHOT_KEY];
    } catch (e) {
      console.warn('guard: снимок окружения не прочитан', e);
      return;
    }
    const scripts = parseSnapshot(raw);
    if (!scripts) return; // отсутствует или испорчен: поведение как без снимка
    savedSig = JSON.stringify({ v: SNAPSHOT_VERSION, scripts });
    await reconcile(scripts.map(fromSnap));
  }

  function kick() {
    if (!running) {
      running = (async () => {
        while (pending) {
          const cur = pending;
          pending = null;
          try {
            if (cur === RESTORE) await restoreOnce();
            else await applyOnce(cur);
            lastError = null;
          } catch (e) {
            lastError = String((e && e.message) || e);
          }
        }
      })().finally(() => { running = null; });
    }
    return running;
  }

  /** Ставит состояние в очередь; промис завершается, когда очередь пуста (то есть применено последнее состояние). */
  function sync(input) {
    stateSeen = true;
    pending = input;
    return kick();
  }

  /**
   * Восстанавливает регистрации из снимка последнего применённого плана. Вызывается при старте service worker до опроса /status.
   * Если состояние уже пришло через sync, ничего не делает. Промис завершается после восстановления.
   */
  function restore() {
    if (!stateSeen && !pending) pending = RESTORE;
    return kick();
  }

  return { sync, restore, getState: () => ({ applied, error: lastError }) };
}
