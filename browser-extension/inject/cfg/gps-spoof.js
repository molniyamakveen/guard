// Флаг конфигурации: режим геолокации = 'spoof' (используется в П6).
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (c) c.gps = 'spoof';
})();
