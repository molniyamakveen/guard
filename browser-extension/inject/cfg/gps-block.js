// Флаг конфигурации: режим геолокации = 'block' (используется в П6).
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (c) c.gps = 'block';
})();
