// Языки и заголовок Accept-Language из профиля. Чистый модуль без chrome.*.

/** Исходный список плюс базовые языки (de из de-DE), которых в нём ещё нет, без повторов. */
export function languagesFromProfile(uiLanguages) {
  const out = [];
  const add = (l) => { if (l && !out.includes(l)) out.push(l); };
  for (const l of uiLanguages || []) add(l);
  for (const l of uiLanguages || []) add(String(l).split('-')[0]);
  return out;
}

/** Значение заголовка: веса 1; 0.9; 0.8 … (минимум 0.1). Первый язык идёт без веса. */
export function acceptLanguage(list) {
  return list
    .map((l, i) => {
      if (i === 0) return l;
      const q = Math.max(1, 10 - i) / 10;
      return `${l};q=${q}`;
    })
    .join(',');
}
