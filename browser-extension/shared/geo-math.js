// Математика подмены геолокации: выбор источника координат, базовая точка и дрожание. Чистый модуль без chrome.*.
// Копия расчёта смещения есть в inject/main-world.js (guardInstall самодостаточен и не может импортировать этот файл);
// тесты сверяют обе (T64).

const M_PER_DEG = 111320;
export const BASE_RADIUS_M = 50;
export const NOISE_RADIUS_M = 15;
export const ACCURACY_SPREAD = 0.01;

/** Точка в круге радиуса maxMeters от (latitude, longitude); rand — функция [0, 1). */
export function offsetPoint(latitude, longitude, maxMeters, rand = Math.random) {
  const r = maxMeters * Math.sqrt(rand());
  const th = 2 * Math.PI * rand();
  const cosLat = Math.cos((latitude * Math.PI) / 180);
  const dLat = (r * Math.cos(th)) / M_PER_DEG;
  const dLon = Math.abs(cosLat) < 1e-6 ? 0 : (r * Math.sin(th)) / (M_PER_DEG * cosLat);
  return { latitude: latitude + dLat, longitude: longitude + dLon };
}

/** Базовая точка origin: не дальше 50 м от выбранных координат. */
export function pickBase(center, rand = Math.random) {
  // База не дальше точности: при точности 1 м точка не уходит за метр от центра.
  const r = Math.min(BASE_RADIUS_M, center.accuracyMeters);
  return offsetPoint(center.latitude, center.longitude, r, rand);
}

/** Один ответ: шум до 15 м вокруг базы и точность ±1 % от accuracyMeters. */
export function respond(base, accuracyMeters, rand = Math.random) {
  const p = offsetPoint(base.latitude, base.longitude, Math.min(NOISE_RADIUS_M, accuracyMeters), rand);
  return { ...p, accuracy: accuracyMeters * (1 + (rand() * 2 - 1) * ACCURACY_SPREAD) };
}

/** Расстояние по большому кругу, метры. */
export function distanceMeters(a, b) {
  const R = 6371008.8;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

const valid = (c) => c && typeof c === 'object' && Number.isFinite(c.latitude) && Number.isFinite(c.longitude)
  && Number.isFinite(c.accuracyMeters) && c.accuracyMeters > 0;
const pick = (c) => ({ latitude: c.latitude, longitude: c.longitude, accuracyMeters: c.accuracyMeters });

/**
 * Приоритет источников: settings.gpsCoords > status.profile.geolocation > geoDefault профиля пакета.
 * @returns {{latitude:number, longitude:number, accuracyMeters:number, source:'settings'|'status'|'default'}}
 */
export function chooseCoords({ settings, status, geoDefault }) {
  if (valid(settings && settings.gpsCoords)) return { ...pick(settings.gpsCoords), source: 'settings' };
  const g = status && status.profile && status.profile.geolocation;
  if (valid(g)) return { ...pick(g), source: 'status' };
  return { ...pick(geoDefault), source: 'default' };
}

/** Ключ источника: при смене координат базовая точка origin выбирается заново. */
export function coordsKey(c) {
  return `${c.latitude},${c.longitude},${c.accuracyMeters}`;
}
