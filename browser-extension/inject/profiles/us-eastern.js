// Профиль «США (восток)» (US) для MAIN-скрипта. Значения как в geoemuprofiles\us-eastern.json и shared/profiles.js.
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (!c) return;
  c.profile = {
    country: 'US',
    ianaName: 'America/New_York',
    locale: 'en-US',
    languages: ['en-US', 'en'],
    acceptLanguage: 'en-US,en;q=0.9'
  };
  c.geoDefault = { latitude: 40.7128, longitude: -74.006, accuracyMeters: 1 };
  c.geoPresets = [
    { label: 'Нью-Йорк', latitude: 40.7128, longitude: -74.006, accuracyMeters: 1 },
    { label: 'Вашингтон', latitude: 38.9072, longitude: -77.0369, accuracyMeters: 1 },
    { label: 'Бостон', latitude: 42.3601, longitude: -71.0589, accuracyMeters: 1 }
  ];
})();
