// Флаг конфигурации: режим геолокации = 'off' (используется в П6).
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (c) c.gps = 'off';
})();
