// Флаг конфигурации: Service Worker = 'allow' (используется в П6).
(function () {
  var c = globalThis[Symbol.for('guardsx.cfg')];
  if (c) c.sw = 'allow';
})();
