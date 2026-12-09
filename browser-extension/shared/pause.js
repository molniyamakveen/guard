// Пауза защиты расширения (выбранные сайты без GuardProxy и без подмены). Чистый модуль без chrome.*.
// Не трогает правила Guard: только то, что делает само расширение.

/** routingPause: null — защита включена; 'off' — выключена до ручного включения; число (мс) — пауза до этого момента. */
export const PAUSE_OFF = 'off';

export function pauseActive(pause, now) {
  if (pause === PAUSE_OFF) return true;
  return typeof pause === 'number' && now < pause;
}

/** Настройки, с которыми расширение работает: при паузе список сайтов пуст, значит маршрутизации, подмены и геолокации нет. */
export function effectiveSettings(s, now) {
  return pauseActive(s.routingPause, now) ? { ...s, sites: [], routeAll: false } : s;
}
