// Начало конфигурации окружения (договор п. 0.1): временный объект под символом из общего реестра.
// main-world.js забирает его и удаляет первым действием. Всё в IIFE: глобальных имён нет.
(function () {
  var key = Symbol.for('guardsx.cfg');
  Object.defineProperty(globalThis, key, { value: {}, configurable: true, enumerable: false, writable: true });
})();
