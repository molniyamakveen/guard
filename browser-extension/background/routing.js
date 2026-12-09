// Маршрутизация: PAC через chrome.proxy.settings (mandatory), состояние levelOfControl.
import { buildPac } from '../shared/pac.js';

export function createRouting(proxyApi = chrome.proxy) {
  const state = { applied: false, levelOfControl: null, error: null };
  let lastPac = null;

  async function readLevel() {
    const r = await proxyApi.settings.get({ incognito: false });
    state.levelOfControl = r.levelOfControl;
    return r;
  }

  /** Ставит PAC, если он изменился (force — безусловно). */
  async function apply(settings, force = false) {
    const pac = buildPac(settings);
    try {
      if (force || pac !== lastPac || !state.applied) {
        await proxyApi.settings.set({
          value: { mode: 'pac_script', pacScript: { data: pac, mandatory: true } },
          scope: 'regular',
        });
        lastPac = pac;
        state.applied = true;
      }
      state.error = null;
    } catch (e) {
      state.applied = false;
      state.error = String(e && e.message || e);
    }
    await readLevel().catch(() => {});
    return state;
  }

  return { apply, refreshLevel: readLevel, getState: () => ({ ...state }) };
}
