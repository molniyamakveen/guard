// Профиль «Япония» (JP) для MAIN-скрипта. Значения как в geoemuprofiles\jp.json и shared/profiles.js.
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (!c) return;
  c.profile = {
    country: 'JP',
    ianaName: 'Asia/Tokyo',
    locale: 'ja-JP',
    languages: ['ja-JP', 'ja', 'en-US', 'en'],
    acceptLanguage: 'ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7'
  };
  c.geoDefault = { latitude: 35.6762, longitude: 139.6503, accuracyMeters: 1 };
  c.geoPresets = [
    { label: 'Токио', latitude: 35.6762, longitude: 139.6503, accuracyMeters: 1 },
    { label: 'Осака', latitude: 34.6937, longitude: 135.5023, accuracyMeters: 1 }
  ];
})();
