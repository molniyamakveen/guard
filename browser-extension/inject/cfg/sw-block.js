// Флаг конфигурации: Service Worker = 'block' (используется в П6).
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (c) c.sw = 'block';
})();
