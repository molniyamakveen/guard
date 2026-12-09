/* ISOLATED-скрипт окружения: мост MAIN <-> ISOLATED <-> background (договор п. 0.3). Выполняется на document_start во всех фреймах.
   Рукопожатие — синхронные CustomEvent с фиксированными именами; затем обмен событиями с именем-токеном получателя,
   данные — JSON-строка. Любое сообщение от MAIN считается недоверенным: проверяются размер, формат, типы и допустимые значения,
   есть лимиты на число сообщений. Источник сайта в background не передаётся: он берётся там из sender.
   Типы от MAIN: ping, geo:config {id}, perm:get {id}, perm:grant, geo:log {response}, worker:warn {reason}. */
(function () {
  try {
    var parse = JSON.parse;
    var stringify = JSON.stringify;
    var MAX_LEN = 512;
    var LIMITS = { 'geo:config': 40, 'perm:get': 40, 'perm:grant': 40, 'geo:log': 100, 'worker:warn': 20 };
    var counts = {};
    var rnd = function () {
      var b = new Uint8Array(16);
      crypto.getRandomValues(b);
      var s = '';
      for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
      return s;
    };
    var myTok = rnd();
    var peer = null;
    var announce = function () { window.dispatchEvent(new CustomEvent('guardsx:hello-iso', { detail: myTok })); };
    var send = function (msg) {
      if (peer !== null) window.dispatchEvent(new CustomEvent(peer, { detail: stringify(msg) }));
    };
    var isNum = function (x, lo, hi) { return typeof x === 'number' && x === x && x >= lo && x <= hi; };
    var validId = function (id) { return typeof id === 'number' && id % 1 === 0 && id > 0 && id < 1e9; };
    // Ответ background пропускается к MAIN только в известной форме и с проверенными значениями.
    var sanitize = function (type, r) {
      if (!r || r.ok !== true) return null;
      if (type === 'geo:config') {
        if (isNum(r.latitude, -90, 90) && isNum(r.longitude, -180, 180) && isNum(r.accuracyMeters, 0.001, 100000) &&
          isNum(r.baseLatitude, -90, 90) && isNum(r.baseLongitude, -180, 180)) {
          return { latitude: r.latitude, longitude: r.longitude, accuracyMeters: r.accuracyMeters,
            baseLatitude: r.baseLatitude, baseLongitude: r.baseLongitude };
        }
        return null;
      }
      if (type === 'perm:get') return r.state === 'granted' || r.state === 'prompt' || r.state === 'denied' ? { state: r.state } : null;
      return {};
    };
    var ask = function (type, payload, id) {
      try {
        chrome.runtime.sendMessage(payload).then(function (r) {
          if (id !== null) { var d = sanitize(type, r); send({ t: 'res', id: id, ok: d !== null, data: d }); }
        }, function () {
          if (id !== null) send({ t: 'res', id: id, ok: false, data: null });
        });
      } catch (e) {
        if (id !== null) send({ t: 'res', id: id, ok: false, data: null });
      }
    };
    var handle = function (m) {
      if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
      if (m.t === 'ping') { send({ t: 'pong' }); return; }
      var lim = LIMITS[m.t];
      if (lim === undefined) return;
      counts[m.t] = (counts[m.t] || 0) + 1;
      if (counts[m.t] > lim) return;
      switch (m.t) {
        case 'geo:config':
        case 'perm:get':
          if (validId(m.id)) ask(m.t, { type: m.t }, m.id);
          break;
        case 'perm:grant':
          ask(m.t, { type: m.t }, null);
          break;
        case 'geo:log':
          if (m.response === 'spoof' || m.response === 'block') ask(m.t, { type: m.t, response: m.response }, null);
          break;
        case 'worker:warn':
          if (m.reason === 'csp' || m.reason === 'tt') ask(m.t, { type: m.t, reason: m.reason }, null);
          break;
      }
    };
    var onHello = function (ev) {
      var d = ev.detail;
      if (peer !== null || typeof d !== 'string' || !/^[0-9a-f]{32}$/.test(d)) return;
      peer = d;
      window.removeEventListener('guardsx:hello-main', onHello);
      window.addEventListener(myTok, function (e) {
        try {
          var raw = e.detail;
          if (typeof raw !== 'string' || raw.length > MAX_LEN) return;
          handle(parse(raw));
        } catch (x) { /* мусор игнорируется */ }
      });
      announce();
    };
    window.addEventListener('guardsx:hello-main', onHello);
    announce();
  } catch (e) {
    // Ошибка моста не ломает страницу.
  }
})();
