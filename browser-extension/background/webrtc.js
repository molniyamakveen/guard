// Защита WebRTC: политика обработки IP на уровне браузера.

export function createWebrtc(privacyApi = chrome.privacy) {
  const pref = () => privacyApi.network.webRTCIPHandlingPolicy;
  const state = { value: null, levelOfControl: null };
  let lastProtect = null;

  async function refresh() {
    const r = await pref().get({});
    state.value = r.value;
    state.levelOfControl = r.levelOfControl;
    return state;
  }

  async function apply(protect, force = false) {
    if (force || protect !== lastProtect) {
      if (protect) await pref().set({ value: 'disable_non_proxied_udp' });
      else await pref().clear({});
      lastProtect = protect;
    }
    return refresh();
  }

  return { apply, refresh, getState: () => ({ ...state }) };
}
