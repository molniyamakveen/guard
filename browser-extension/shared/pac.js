// Генерация PAC-скрипта. Чистый модуль без chrome.*.
// В PAC нельзя вызывать dnsResolve, isInNet, isResolvable, myIpAddress: это локальный DNS, то есть утечка.

/**
 * Выбранные хосты (и поддомены) -> ровно "SOCKS5 127.0.0.1:<proxyPort>" (без DIRECT: при остановленном
 * прокси загрузка завершится ошибкой). Остальные -> DIRECT; в режиме routeAll через SOCKS5 идёт всё,
 * кроме локальных и частных адресов.
 */
export function buildPac({ sites, routeAll, proxyPort }) {
  const proxy = 'SOCKS5 127.0.0.1:' + Number(proxyPort);
  return `function FindProxyForURL(url, host) {
  var SITES = ${JSON.stringify(sites)};
  var ROUTE_ALL = ${routeAll ? 'true' : 'false'};
  var PROXY = ${JSON.stringify(proxy)};
  var h = String(host).toLowerCase();
  if (h.charAt(0) === '[' && h.charAt(h.length - 1) === ']') h = h.substring(1, h.length - 1);
  while (h.length > 0 && h.charAt(h.length - 1) === '.') h = h.substring(0, h.length - 1);
  for (var i = 0; i < SITES.length; i++) {
    var d = SITES[i];
    if (d.charAt(0) === '=') {
      if (h === d.substring(1)) return PROXY;
      continue;
    }
    if (h === d) return PROXY;
    if (h.length > d.length && h.substring(h.length - d.length - 1) === '.' + d) return PROXY;
  }
  if (!ROUTE_ALL) return "DIRECT";
  if (h === 'localhost' || h.substring(h.length - 10) === '.localhost') return "DIRECT";
  if (h.indexOf('.') < 0 && h.indexOf(':') < 0) return "DIRECT";
  var m = /^(\\d+)\\.(\\d+)\\.(\\d+)\\.(\\d+)$/.exec(h);
  if (m) {
    var a = +m[1], b = +m[2];
    if (a === 127 || a === 10 || a === 0) return "DIRECT";
    if (a === 172 && b >= 16 && b <= 31) return "DIRECT";
    if (a === 192 && b === 168) return "DIRECT";
    if (a === 169 && b === 254) return "DIRECT";
  }
  if (h.indexOf(':') >= 0) {
    if (h === '::1' || h === '::') return "DIRECT";
    if (/^f[cd][0-9a-f]{2}:/.test(h)) return "DIRECT";
    if (/^fe[89ab][0-9a-f]:/.test(h)) return "DIRECT";
  }
  return PROXY;
}
`;
}
