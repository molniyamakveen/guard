// Профиль «Индия» (IN) для MAIN-скрипта. Значения как в geoemuprofiles\in.json и shared/profiles.js.
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (!c) return;
  c.profile = {
    country: 'IN',
    ianaName: 'Asia/Kolkata',
    locale: 'en-IN',
    languages: ['en-IN', 'en'],
    acceptLanguage: 'en-IN,en;q=0.9'
  };
  c.geoDefault = { latitude: 28.6139, longitude: 77.209, accuracyMeters: 1 };
  c.geoPresets = [
    { label: 'Нью-Дели', latitude: 28.6139, longitude: 77.209, accuracyMeters: 1 },
    { label: 'Мумбаи', latitude: 19.076, longitude: 72.8777, accuracyMeters: 1 }
  ];
})();
