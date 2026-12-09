// Профиль «Австралия (Сидней)» (AU) для MAIN-скрипта. Значения как в geoemuprofiles\au-sydney.json и shared/profiles.js.
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (!c) return;
  c.profile = {
    country: 'AU',
    ianaName: 'Australia/Sydney',
    locale: 'en-AU',
    languages: ['en-AU', 'en'],
    acceptLanguage: 'en-AU,en;q=0.9'
  };
  c.geoDefault = { latitude: -33.8688, longitude: 151.2093, accuracyMeters: 1 };
  c.geoPresets = [
    { label: 'Сидней', latitude: -33.8688, longitude: 151.2093, accuracyMeters: 1 },
    { label: 'Мельбурн', latitude: -37.8136, longitude: 144.9631, accuracyMeters: 1 }
  ];
})();
