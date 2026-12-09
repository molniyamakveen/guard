// Профиль «Германия» для MAIN-скрипта. Значения как в geoemu\profiles\de.json и shared/profiles.js.
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (!c) return;
  c.profile = {
    country: 'DE',
    ianaName: 'Europe/Berlin',
    locale: 'de-DE',
    languages: ['de-DE', 'de', 'en-US', 'en'],
    acceptLanguage: 'de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7'
  };
  c.geoDefault = { latitude: 50.1109, longitude: 8.6821, accuracyMeters: 1 };
  c.geoPresets = [
    { label: 'Франкфурт', latitude: 50.1109, longitude: 8.6821, accuracyMeters: 1 },
    { label: 'Берлин', latitude: 52.52, longitude: 13.405, accuracyMeters: 1 },
    { label: 'Мюнхен', latitude: 48.1351, longitude: 11.582, accuracyMeters: 1 },
    { label: 'Гамбург', latitude: 53.5511, longitude: 9.9937, accuracyMeters: 1 },
    { label: 'Кёльн', latitude: 50.9375, longitude: 6.9603, accuracyMeters: 1 }
  ];
  // Раскладка QWERTZ (немецкая): коды физических клавиш → символ без модификаторов.
  var kb = {
    KeyA: 'a', KeyB: 'b', KeyC: 'c', KeyD: 'd', KeyE: 'e', KeyF: 'f', KeyG: 'g', KeyH: 'h', KeyI: 'i', KeyJ: 'j',
    KeyK: 'k', KeyL: 'l', KeyM: 'm', KeyN: 'n', KeyO: 'o', KeyP: 'p', KeyQ: 'q', KeyR: 'r', KeyS: 's', KeyT: 't',
    KeyU: 'u', KeyV: 'v', KeyW: 'w', KeyX: 'x', KeyY: 'z', KeyZ: 'y',
    Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5', Digit6: '6', Digit7: '7', Digit8: '8', Digit9: '9', Digit0: '0',
    Minus: 'ß', Equal: '´', BracketLeft: 'ü', BracketRight: '+', Backslash: '#', Semicolon: 'ö', Quote: 'ä',
    Backquote: '^', Comma: ',', Period: '.', Slash: '-', IntlBackslash: '<'
  };
  c.keyboard = kb;
})();
