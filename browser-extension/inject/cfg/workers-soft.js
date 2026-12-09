// Флаг конфигурации: режим воркеров = 'soft' (используется в П6).
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (c) c.workers = 'soft';
})();
