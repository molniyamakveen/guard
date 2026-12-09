// Работа со списком сайтов: нормализация, сопоставление с хостом. Чистый модуль без chrome.*.

function invalid() {
  const e = new Error('invalid-domain');
  e.code = 'invalid-domain';
  return e;
}

const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * Приводит ввод пользователя к нормализованному домену.
 * Срезает схему, путь, порт, «*.» и завершающую точку; IDN переводит в punycode.
 * Отклоняет пустое, IP-литералы, localhost, имена без точки, недопустимые символы, длину > 253.
 * @throws {Error} с полем code === 'invalid-domain'
 */
export function normalizeDomain(input) {
  if (typeof input !== 'string') throw invalid();
  let s = input.trim();
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  s = s.split(/[/?#]/)[0];
  if (s.includes('@') || s.startsWith('[')) throw invalid();
  s = s.replace(/:\d+$/, '');
  s = s.replace(/^\*\./, '');
  s = s.replace(/\.$/, '');
  if (!s || /\s/.test(s) || s.length > 253 * 4) throw invalid();
  let host;
  try {
    host = new URL('http://' + s).hostname;
  } catch {
    throw invalid();
  }
  host = host.toLowerCase().replace(/\.$/, '');
  if (!host || host.length > 253) throw invalid();
  const labels = host.split('.');
  if (labels.length < 2) throw invalid();
  if (!labels.every((l) => LABEL.test(l))) throw invalid();
  if (/^\d+$/.test(labels[labels.length - 1])) throw invalid(); // IPv4-литерал
  if (host === 'localhost' || host.endsWith('.localhost')) throw invalid();
  return host;
}

/** Срезает ведущий «www.». */
export function siteFromHost(host) {
  return String(host).toLowerCase().replace(/^www\./, '');
}

/**
 * Запись списка: «example.com» — домен и все поддомены; «=maps.example.com» — только этот хост.
 * Знак «=» не входит в домен, поэтому записи однозначно различаются.
 */
export const EXACT_PREFIX = '=';
export const isExactEntry = (d) => String(d).startsWith(EXACT_PREFIX);
/** Хост записи без «=». */
export const entryHost = (d) => (isExactEntry(d) ? String(d).slice(EXACT_PREFIX.length) : String(d));

/** Возвращает правило из списка, по которому совпал хост, либо null. */
export function matchRule(host, sites) {
  const h = String(host).toLowerCase().replace(/\.+$/, '');
  for (const d of sites) {
    if (isExactEntry(d)) {
      if (h === entryHost(d)) return d;
    } else if (h === d || h.endsWith('.' + d)) return d;
  }
  return null;
}

/** Запись из пользовательского ввода: домен целиком или только этот хост (exact). */
export function siteEntry(input, exact) {
  const d = normalizeDomain(input);
  return exact ? EXACT_PREFIX + d : d;
}
