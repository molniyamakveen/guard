// Профиль «Великобритания» (GB) для MAIN-скрипта. Значения как в geoemuprofiles\gb.json и shared/profiles.js.
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (!c) return;
  c.profile = {
    country: 'GB',
    ianaName: 'Europe/London',
    locale: 'en-GB',
    languages: ['en-GB', 'en'],
    acceptLanguage: 'en-GB,en;q=0.9'
  };
  c.geoDefault = { latitude: 51.5074, longitude: -0.1278, accuracyMeters: 1 };
  c.geoPresets = [
    { label: 'Лондон', latitude: 51.5074, longitude: -0.1278, accuracyMeters: 1 },
    { label: 'Манчестер', latitude: 53.4808, longitude: -2.2426, accuracyMeters: 1 },
    { label: 'Эдинбург', latitude: 55.9533, longitude: -3.1883, accuracyMeters: 1 }
  ];
})();
