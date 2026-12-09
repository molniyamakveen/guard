// Профили стран, поддерживаемые расширением (те же значения, что в inject/profiles/*.js и geoemu\profiles\*.json).
// Пояс и язык нужны странице синхронно, поэтому профиль берётся из пакета, а профиль от /status только выбирает его.
import { languagesFromProfile, acceptLanguage } from './accept-language.js';

const DE_LANGS = languagesFromProfile(['de-DE', 'de', 'en-US']);

export const PROFILES = [
  {
    id: 'de',
    label: 'Германия',
    country: 'DE',
    ianaName: 'Europe/Berlin',
    locale: 'de-DE',
    languages: ["de-DE","de","en-US","en"],
    acceptLanguage: 'de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7',
    file: 'inject/profiles/de.js',
    geoDefault: { latitude: 50.1109, longitude: 8.6821, accuracyMeters: 1 },
    geoPresets: [
      { label: 'Франкфурт', latitude: 50.1109, longitude: 8.6821, accuracyMeters: 1 },
      { label: 'Берлин', latitude: 52.52, longitude: 13.405, accuracyMeters: 1 },
      { label: 'Мюнхен', latitude: 48.1351, longitude: 11.582, accuracyMeters: 1 },
      { label: 'Гамбург', latitude: 53.5511, longitude: 9.9937, accuracyMeters: 1 },
      { label: 'Кёльн', latitude: 50.9375, longitude: 6.9603, accuracyMeters: 1 },
    ],
  },
  {
    id: 'gb',
    label: 'Великобритания',
    country: 'GB',
    ianaName: 'Europe/London',
    locale: 'en-GB',
    languages: ["en-GB","en"],
    acceptLanguage: 'en-GB,en;q=0.9',
    file: 'inject/profiles/gb.js',
    geoDefault: { latitude: 51.5074, longitude: -0.1278, accuracyMeters: 1 },
    geoPresets: [
      { label: 'Лондон', latitude: 51.5074, longitude: -0.1278, accuracyMeters: 1 },
      { label: 'Манчестер', latitude: 53.4808, longitude: -2.2426, accuracyMeters: 1 },
      { label: 'Эдинбург', latitude: 55.9533, longitude: -3.1883, accuracyMeters: 1 },
    ],
  },
  {
    id: 'us-eastern',
    label: 'США (восток)',
    country: 'US',
    ianaName: 'America/New_York',
    locale: 'en-US',
    languages: ["en-US","en"],
    acceptLanguage: 'en-US,en;q=0.9',
    file: 'inject/profiles/us-eastern.js',
    geoDefault: { latitude: 40.7128, longitude: -74.006, accuracyMeters: 1 },
    geoPresets: [
      { label: 'Нью-Йорк', latitude: 40.7128, longitude: -74.006, accuracyMeters: 1 },
      { label: 'Вашингтон', latitude: 38.9072, longitude: -77.0369, accuracyMeters: 1 },
      { label: 'Бостон', latitude: 42.3601, longitude: -71.0589, accuracyMeters: 1 },
    ],
  },
  {
    id: 'jp',
    label: 'Япония',
    country: 'JP',
    ianaName: 'Asia/Tokyo',
    locale: 'ja-JP',
    languages: ["ja-JP","ja","en-US","en"],
    acceptLanguage: 'ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7',
    file: 'inject/profiles/jp.js',
    geoDefault: { latitude: 35.6762, longitude: 139.6503, accuracyMeters: 1 },
    geoPresets: [
      { label: 'Токио', latitude: 35.6762, longitude: 139.6503, accuracyMeters: 1 },
      { label: 'Осака', latitude: 34.6937, longitude: 135.5023, accuracyMeters: 1 },
    ],
  },
  {
    id: 'in',
    label: 'Индия',
    country: 'IN',
    ianaName: 'Asia/Kolkata',
    locale: 'en-IN',
    languages: ["en-IN","en"],
    acceptLanguage: 'en-IN,en;q=0.9',
    file: 'inject/profiles/in.js',
    geoDefault: { latitude: 28.6139, longitude: 77.209, accuracyMeters: 1 },
    geoPresets: [
      { label: 'Нью-Дели', latitude: 28.6139, longitude: 77.209, accuracyMeters: 1 },
      { label: 'Мумбаи', latitude: 19.076, longitude: 72.8777, accuracyMeters: 1 },
    ],
  },
  {
    id: 'au-sydney',
    label: 'Австралия (Сидней)',
    country: 'AU',
    ianaName: 'Australia/Sydney',
    locale: 'en-AU',
    languages: ["en-AU","en"],
    acceptLanguage: 'en-AU,en;q=0.9',
    file: 'inject/profiles/au-sydney.js',
    geoDefault: { latitude: -33.8688, longitude: 151.2093, accuracyMeters: 1 },
    geoPresets: [
      { label: 'Сидней', latitude: -33.8688, longitude: 151.2093, accuracyMeters: 1 },
      { label: 'Мельбурн', latitude: -37.8136, longitude: 144.9631, accuracyMeters: 1 },
    ],
  },
];

export const FALLBACK_PROFILE = PROFILES[0];

/** Профиль по id или null. */
export function profileById(id) {
  return PROFILES.find((p) => p.id === id) || null;
}

/**
 * Выбор профиля с учётом настройки profileId: выбранная вручную страна важнее страны VPN.
 * Без выбора — как selectProfile (по профилю от /status).
 */
export function selectProfileFor(settings, statusProfile, profileStatus) {
  const forced = settings && settings.profileId ? profileById(settings.profileId) : null;
  if (forced) return { match: 'ok', profile: forced, forced: true };
  return selectProfile(statusProfile, profileStatus);
}

/** Профиль пакета для файла регистрации (inject/profiles/de.js) или null. */
export function profileByFile(file) {
  return PROFILES.find((p) => p.file === file) || null;
}

/**
 * Выбор профиля пакета по профилю от /status.
 * @returns {{match:'ok'|'fallback'|'unsupported', profile:object|null}}
 * Совпадение по стране, поясу и локали; нет профиля (missing/invalid) — встроенный (fallback).
 */
export function selectProfile(statusProfile, profileStatus) {
  if (!statusProfile) {
    if (profileStatus === 'missing' || profileStatus === 'invalid') return { match: 'fallback', profile: FALLBACK_PROFILE };
    return { match: 'ok', profile: FALLBACK_PROFILE };
  }
  const tz = statusProfile.timeZone && statusProfile.timeZone.ianaName;
  const loc = statusProfile.locale && statusProfile.locale.name;
  const p = PROFILES.find((x) => x.country === statusProfile.country && x.ianaName === tz && x.locale === loc);
  return p ? { match: 'ok', profile: p } : { match: 'unsupported', profile: null };
}
