// Флаг конфигурации: режим воркеров = 'strict' (используется в П6).
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (c) c.workers = 'strict';
})();
