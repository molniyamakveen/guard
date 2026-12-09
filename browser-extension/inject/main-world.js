/* MAIN-скрипт окружения: подмена пояса, языка и форматов (Date, Intl, navigator) в мире страницы.
   Выполняется на document_start до скриптов страницы, во всех фреймах (matchOriginAsFallback).
   Вся подмена — одна самодостаточная функция guardInstall(g, cfg, sharedReg): только встроенные объекты g
   и сохранённые оригиналы, без внешних замыканий. В П6 её исходник (через оригинальный Function.prototype.toString)
   вставляется в пролог воркеров. Повторный вызов для того же g ничего не делает.
   Завершающее значение скрипта — сама функция (для юнит-тестов в vm); страница его не видит. */
(function () {
  function guardInstall(g, cfg, sharedReg, bridge) {
    'use strict';
    const R = g.Reflect;
    const O = g.Object;
    const P = g.Proxy;
    const M = g.Math;
    const call = R.apply;
    const construct = R.construct;
    const oCreate = O.create;
    const oDefine = O.defineProperty;
    const oGetDesc = O.getOwnPropertyDescriptor;
    const floor = M.floor;
    const isArray = g.Array.isArray;
    const ARR = g.Array;
    const SymToPrim = g.Symbol.toPrimitive;
    const toStr = g.String;
    const strReplace = g.String.prototype.replace;
    const strTrim = g.String.prototype.trim;
    const strMatch = g.String.prototype.match;
    const strSplit = g.String.prototype.split;
    const strIndexOf = g.String.prototype.indexOf;
    const arrFilter = g.Array.prototype.filter;
    const arrJoin = g.Array.prototype.join;
    const reTest = g.RegExp.prototype.test;
    const FP = g.Function.prototype;
    const nativeToString = FP.toString;
    const probe = g.Symbol.for('guardsx.reg');

    // ---------- реестр подмен и признак «уже установлено» ----------
    // Установленная подмена Function.prototype.toString на специальный аргумент-символ отвечает реестром.
    // Так окно, его дочерние окна и повторные вызовы (в т.ч. из getter'а contentWindow) делят один реестр.
    function findReg(win) {
      try {
        const ts = win.Function.prototype.toString;
        const r = call(ts, probe, []);
        return typeof r === 'object' && r !== null ? r : null;
      } catch (e) {
        return null;
      }
    }
    const installed = findReg(g);
    if (installed) return installed;
    let parentReg = null;
    try { if (g.parent && g.parent !== g) parentReg = findReg(g.parent); } catch (e) { /* чужой источник */ }
    if (!parentReg) { try { if (g.opener) parentReg = findReg(g.opener); } catch (e) { /* чужой источник */ } }
    const reg = sharedReg || parentReg || new g.WeakMap();
    const wmGet = g.WeakMap.prototype.get;
    const wmSet = g.WeakMap.prototype.set;
    const arrPush = g.Array.prototype.push;
    const arrSlice = g.Array.prototype.slice;
    const TE = g.TypeError;
    const profile = cfg.profile;
    const tz = profile.ianaName;
    const loc = profile.locale;

    function cleanse(e) {
      try {
        if (e !== null && typeof e === 'object') {
          const s = e.stack;
          if (typeof s === 'string' && call(strIndexOf, s, ['chrome-extension://']) >= 0) {
            e.stack = call(arrJoin, call(arrFilter, call(strSplit, s, ['\n']), [function (l) {
              return call(strIndexOf, l, ['chrome-extension://']) < 0;
            }]), ['\n']);
          }
        }
      } catch (x) { /* стек недоступен для записи */ }
    }
    // Подмена как Proxy оригинала: имя, длина, отсутствие prototype и непригодность к new сохраняются.
    function mask(orig, handler) {
      const p = new P(orig, handler);
      call(wmSet, reg, [p, call(nativeToString, orig, [])]);
      return p;
    }
    function maskApply(orig, fn) {
      return mask(orig, {
        apply: function (t, th, a) {
          try { return fn(t, th, a); } catch (e) { cleanse(e); throw e; }
        }
      });
    }
    function replace(obj, key, value) {
      const d = oGetDesc(obj, key);
      if (!d) return false;
      d.value = value;
      oDefine(obj, key, d);
      return true;
    }
    function replaceGetter(obj, key, fn) {
      const d = oGetDesc(obj, key);
      if (!d || typeof d.get !== 'function') return false;
      d.get = maskApply(d.get, fn);
      oDefine(obj, key, d);
      return true;
    }
    function list(items) {
      const a = new ARR();
      for (let i = 0; i < items.length; i++) call(arrPush, a, [items[i]]);
      return a;
    }
    function copyArgs(a) { return call(arrSlice, a, []); }

    // ---------- смещения пояса профиля через оригинальный Intl ----------
    const D0 = g.Date;
    const DP = D0.prototype;
    const I = g.Intl;
    const DTF0 = I.DateTimeFormat;
    const fmtToParts = DTF0.prototype.formatToParts;
    const offFmt = new DTF0('en-US', {
      timeZone: tz, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric'
    });
    const nameFmt = new DTF0(loc, { timeZone: tz, timeZoneName: 'long' });
    const getTime = DP.getTime;
    const setTime = DP.setTime;
    const setUTCFullYear = DP.setUTCFullYear;
    const setUTCHours = DP.setUTCHours;
    const scratch = new D0(0);
    const Map0 = g.Map;
    const mapGet = Map0.prototype.get;
    const mapSet = Map0.prototype.set;
    const mapClear = Map0.prototype.clear;
    const DAY = 86400000;
    const offCache = new Map0();
    const nameCache = new Map0();
    let offCacheSize = 0;

    // Смещение «местное минус UTC» в мс в момент ms (с секундами: исторические смещения дробные).
    function offsetMs(ms) {
      const key = floor(ms / 60000);
      const hit = call(mapGet, offCache, [key]);
      if (hit !== undefined) return hit;
      let off = 0;
      try {
        const t0 = key * 60000;
        const parts = call(fmtToParts, offFmt, [t0]);
        const v = { era: 'AD' };
        for (let i = 0; i < parts.length; i++) v[parts[i].type] = parts[i].value;
        let y = +v.year;
        if (v.era === 'BC' || v.era === 'B') y = 1 - y;
        call(setUTCFullYear, scratch, [y, +v.month - 1, +v.day]);
        call(setUTCHours, scratch, [+v.hour, +v.minute, +v.second, 0]);
        off = call(getTime, scratch, []) - t0;
      } catch (e) { off = 0; }
      if (offCacheSize > 20000) { call(mapClear, offCache, []); offCacheSize = 0; }
      call(mapSet, offCache, [key, off]);
      offCacheSize++;
      return off;
    }
    // Местное время (как UTC-значение) → момент UTC; пропущенное время — смещение до перехода, двойное — первое вхождение.
    function fromLocal(tl) {
      if (tl !== tl) return NaN;
      const oA = offsetMs(tl - DAY);
      const oB = offsetMs(tl + DAY);
      const uA = tl - oA;
      const uB = tl - oB;
      const okA = offsetMs(uA) === oA;
      const okB = offsetMs(uB) === oB;
      if (okA && okB) return uA < uB ? uA : uB;
      if (okA) return uA;
      if (okB) return uB;
      return uA;
    }
    function zoneName(tv) {
      // Ключ — смещение в момент tv: название пояса определяется им (а не сутками UTC: переход внутри суток меняет название).
      const key = offsetMs(tv);
      const hit = call(mapGet, nameCache, [key]);
      if (hit !== undefined) return hit;
      let name = '';
      try {
        const parts = call(fmtToParts, nameFmt, [tv]);
        for (let i = 0; i < parts.length; i++) if (parts[i].type === 'timeZoneName') name = parts[i].value;
      } catch (e) { name = ''; }
      call(mapSet, nameCache, [key, name]);
      return name;
    }

    // ---------- Date: местные get*/set* ----------
    const GET = [
      ['getFullYear', 'getUTCFullYear'], ['getMonth', 'getUTCMonth'], ['getDate', 'getUTCDate'], ['getDay', 'getUTCDay'],
      ['getHours', 'getUTCHours'], ['getMinutes', 'getUTCMinutes'], ['getSeconds', 'getUTCSeconds'],
      ['getMilliseconds', 'getUTCMilliseconds']
    ];
    const uget = {};
    for (let i = 0; i < GET.length; i++) uget[GET[i][0]] = DP[GET[i][1]];
    const origGetYear = DP.getYear;
    for (let i = 0; i < GET.length; i++) {
      (function (name, utcFn) {
        replace(DP, name, maskApply(DP[name], function (t, self, a) {
          let tv;
          try { tv = call(getTime, self, []); } catch (e) { return call(t, self, a); }
          if (tv !== tv) return NaN;
          call(setTime, scratch, [tv + offsetMs(tv)]);
          return call(utcFn, scratch, []);
        }));
      })(GET[i][0], DP[GET[i][1]]);
    }
    if (typeof origGetYear === 'function') {
      replace(DP, 'getYear', maskApply(origGetYear, function (t, self, a) {
        let tv;
        try { tv = call(getTime, self, []); } catch (e) { return call(t, self, a); }
        if (tv !== tv) return NaN;
        call(setTime, scratch, [tv + offsetMs(tv)]);
        return call(uget.getFullYear, scratch, []) - 1900;
      }));
    }
    replace(DP, 'getTimezoneOffset', maskApply(DP.getTimezoneOffset, function (t, self, a) {
      let tv;
      try { tv = call(getTime, self, []); } catch (e) { return call(t, self, a); }
      if (tv !== tv) return NaN;
      return 0 - offsetMs(tv) / 60000;
    }));

    const SET = [
      ['setFullYear', 'setUTCFullYear', 3], ['setMonth', 'setUTCMonth', 2], ['setDate', 'setUTCDate', 1],
      ['setHours', 'setUTCHours', 4], ['setMinutes', 'setUTCMinutes', 3], ['setSeconds', 'setUTCSeconds', 2],
      ['setMilliseconds', 'setUTCMilliseconds', 1]
    ];
    for (let i = 0; i < SET.length; i++) {
      (function (name, utcFn, max) {
        replace(DP, name, maskApply(DP[name], function (t, self, a) {
          let tv;
          try { tv = call(getTime, self, []); } catch (e) { return call(t, self, a); }
          const nums = [];
          for (let k = 0; k < a.length && k < max; k++) call(arrPush, nums, [+a[k]]);
          if (tv !== tv) {
            if (name !== 'setFullYear') return NaN;
            call(setTime, scratch, [0]); // setFullYear у неверной даты отсчитывает от местного времени +0
          } else {
            call(setTime, scratch, [tv + offsetMs(tv)]);
          }
          call(utcFn, scratch, nums);
          const nl = call(getTime, scratch, []);
          return call(setTime, self, [fromLocal(nl)]);
        }));
      })(SET[i][0], DP[SET[i][1]], SET[i][2]);
    }
    if (typeof DP.setYear === 'function') {
      replace(DP, 'setYear', maskApply(DP.setYear, function (t, self, a) {
        let tv;
        try { tv = call(getTime, self, []); } catch (e) { return call(t, self, a); }
        const y = +a[0];
        call(setTime, scratch, [tv !== tv ? 0 : tv + offsetMs(tv)]);
        if (y !== y) return call(setTime, self, [NaN]);
        const yi = y < 0 ? M.ceil(y) : floor(y);
        call(setUTCFullYear, scratch, [yi >= 0 && yi <= 99 ? 1900 + yi : yi]);
        return call(setTime, self, [fromLocal(call(getTime, scratch, []))]);
      }));
    }

    // ---------- Date: строковые представления ----------
    const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function pad(n, w) {
      let s = '' + n;
      while (s.length < w) s = '0' + s;
      return s;
    }
    function datePart(tv) {
      call(setTime, scratch, [tv + offsetMs(tv)]);
      const y = call(uget.getFullYear, scratch, []);
      return DAYS[call(uget.getDay, scratch, [])] + ' ' + MONS[call(uget.getMonth, scratch, [])] + ' ' +
        pad(call(uget.getDate, scratch, []), 2) + ' ' + (y < 0 ? '-' + pad(-y, 6) : pad(y, 4));
    }
    function timePart(tv) {
      const off = offsetMs(tv);
      call(setTime, scratch, [tv + off]);
      const a = off < 0 ? -off : off;
      const mins = floor(a / 60000);
      const name = zoneName(tv);
      return pad(call(uget.getHours, scratch, []), 2) + ':' + pad(call(uget.getMinutes, scratch, []), 2) + ':' +
        pad(call(uget.getSeconds, scratch, []), 2) + ' GMT' + (off < 0 ? '-' : '+') + pad(floor(mins / 60), 2) +
        pad(mins % 60, 2) + (name ? ' (' + name + ')' : '');
    }
    function strFn(name, build) {
      return maskApply(DP[name], function (t, self, a) {
        let tv;
        try { tv = call(getTime, self, []); } catch (e) { return call(t, self, a); }
        if (tv !== tv) return 'Invalid Date';
        return build(tv);
      });
    }
    const fakeToString = strFn('toString', function (tv) { return datePart(tv) + ' ' + timePart(tv); });
    replace(DP, 'toString', fakeToString);
    replace(DP, 'toDateString', strFn('toDateString', datePart));
    replace(DP, 'toTimeString', strFn('toTimeString', timePart));

    // ---------- значения по умолчанию для локали и пояса ----------
    function isEmptyList(x) { return isArray(x) && x.length === 0; }
    // Локаль профиля добавляется в КОНЕЦ запрошенного списка: поддерживаемая запрошенная локаль побеждает,
    // неподдерживаемая или «und» даёт локаль профиля, а не языка системы. Intl.Locale и прочие объекты проходят как есть.
    function fixLocAt(a, i) {
      const out = copyArgs(a);
      while (out.length < i) call(arrPush, out, [undefined]);
      const x = out[i];
      if (x === undefined || isEmptyList(x)) {
        out[i] = loc;
      } else if (typeof x === 'string') {
        out[i] = list([x, loc]);
      } else if (isArray(x)) {
        const c = copyArgs(x);
        call(arrPush, c, [loc]);
        out[i] = c;
      }
      return out;
    }
    // Явный timeZone в options не перекрывается; options читаются через прототип копии, а не переписываются.
    function fixDtfAt(a, i) {
      const out = fixLocAt(a, i);
      const o = out[i + 1];
      if (o === undefined) {
        const c = oCreate(null);
        oDefine(c, 'timeZone', { value: tz, enumerable: true, writable: true, configurable: true });
        out[i + 1] = c;
      } else if (o !== null) {
        // примитив (число, строка…) оборачивается: Intl приводит options к объекту так же; timeZone читается один раз
        const base = typeof o === 'object' || typeof o === 'function' ? o : O(o);
        const given = base.timeZone;
        const c = oCreate(base);
        oDefine(c, 'timeZone', { value: given === undefined ? tz : given, enumerable: true, writable: true, configurable: true });
        out[i + 1] = c;
      }
      return out;
    }
    const LOCALE_FNS = ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'];
    for (let i = 0; i < LOCALE_FNS.length; i++) {
      replace(DP, LOCALE_FNS[i], maskApply(DP[LOCALE_FNS[i]], function (t, self, a) { return call(t, self, fixDtfAt(a, 0)); }));
    }
    replace(g.Number.prototype, 'toLocaleString', maskApply(g.Number.prototype.toLocaleString, function (t, self, a) {
      return call(t, self, fixLocAt(a, 0));
    }));
    if (g.BigInt) {
      replace(g.BigInt.prototype, 'toLocaleString', maskApply(g.BigInt.prototype.toLocaleString, function (t, self, a) {
        return call(t, self, fixLocAt(a, 0));
      }));
    }
    replace(g.String.prototype, 'localeCompare', maskApply(g.String.prototype.localeCompare, function (t, self, a) {
      return call(t, self, fixLocAt(a, 1));
    }));

    // ---------- Date.parse и конструктор ----------
    const parse0 = D0.parse;
    const utc0 = D0.UTC;
    const RE_DATE_ONLY = /^[+-]?\d{4,6}(-\d{2}(-\d{2})?)?$/;
    const RE_ISO_DT = /^[+-]?\d{4,6}-\d{2}-\d{2}T/;
    const RE_ZONE = /(?:^|[\d\s])(?:Z|GMT|UTC|UT)(?![A-Za-z])|[+-]\d{2}:?\d{2}\s*$|\b(?:[ECMP][SD]T)\b/i;
    // Строка без смещения читается как местное время пояса профиля; дата без времени в ISO — UTC (по спецификации).
    function parseString(s, parseFn, thisArg) {
      const tv0 = call(parseFn, thisArg, [s]);
      if (tv0 !== tv0) return tv0;
      const bare = call(strReplace, s, [/\([^)]*\)/g, '']);
      const trimmed = call(strTrim, s, []);
      if (call(reTest, RE_DATE_ONLY, [trimmed]) || call(reTest, RE_ZONE, [bare])) return tv0;
      const L = call(parseFn, thisArg, [s + (call(reTest, RE_ISO_DT, [trimmed]) ? 'Z' : ' GMT')]);
      if (L !== L) return tv0;
      return call(getTime, new D0(fromLocal(L)), []);
    }
    replace(D0, 'parse', maskApply(parse0, function (t, th, a) {
      if (typeof a[0] === 'symbol') return call(t, th, a);
      return parseString(toStr(a[0]), t, th);
    }));
    function toPrim(x) {
      if (x === null || (typeof x !== 'object' && typeof x !== 'function')) return x;
      const ex = x[SymToPrim];
      if (ex !== undefined && ex !== null) {
        if (typeof ex !== 'function') throw new TE('Symbol.toPrimitive is not a function');
        const r = call(ex, x, ['default']);
        if (r === null || (typeof r !== 'object' && typeof r !== 'function')) return r;
        throw new TE('Cannot convert object to primitive value');
      }
      const names = ['valueOf', 'toString'];
      for (let i = 0; i < 2; i++) {
        const f = x[names[i]];
        if (typeof f === 'function') {
          const r = call(f, x, []);
          if (r === null || (typeof r !== 'object' && typeof r !== 'function')) return r;
        }
      }
      throw new TE('Cannot convert object to primitive value');
    }
    const DateP = mask(D0, {
      apply: function () {
        try { return call(fakeToString, new D0(), []); } catch (e) { cleanse(e); throw e; }
      },
      construct: function (t, a, nt) {
        try {
          const n = a.length;
          if (n === 0) return construct(t, a, nt);
          if (n === 1) {
            const x = a[0];
            if (x !== null && typeof x === 'object') {
              let own;
              try { own = call(getTime, x, []); } catch (e) { own = undefined; }
              if (own !== undefined) return construct(t, [own], nt);
            }
            const prim = toPrim(x);
            if (typeof prim === 'string') return construct(t, [parseString(prim, parse0, D0)], nt);
            return construct(t, [prim], nt);
          }
          return construct(t, [fromLocal(call(utc0, D0, a.length > 7 ? call(arrSlice, a, [0, 7]) : a))], nt);
        } catch (e) { cleanse(e); throw e; }
      }
    });
    replace(g, 'Date', DateP);
    replace(DP, 'constructor', DateP);

    // ---------- Intl ----------
    const INTL = ['DateTimeFormat', 'NumberFormat', 'Collator', 'PluralRules', 'RelativeTimeFormat', 'ListFormat', 'DisplayNames',
      'Segmenter', 'DurationFormat'];
    // Collator и PluralRules с локалью по умолчанию сообщают «de-DE», а с явным «de-DE» — «de»; чтобы подмена
    // была неотличима, экземпляры, созданные без локали (или с неподдерживаемой), возвращают в resolvedOptions().locale
    // локаль профиля.
    const WS = g.WeakSet;
    const wsAdd = WS.prototype.add;
    const wsHas = WS.prototype.has;
    const byDefault = new WS();
    for (let i = 0; i < INTL.length; i++) {
      (function (name) {
        const C = I[name];
        if (typeof C !== 'function') return;
        const supported = C.supportedLocalesOf;
        const fix = name === 'DateTimeFormat' ? function (a) { return fixDtfAt(a, 0); } : function (a) { return fixLocAt(a, 0); };
        // без локали или с локалью, которую Intl не поддерживает (результат — запасная локаль профиля)
        const isDefault = function (a) {
          const x = a[0];
          if (x === undefined || isEmptyList(x)) return true;
          if (typeof x !== 'string' && !isArray(x)) return false;
          try { return call(supported, C, [x]).length === 0; } catch (e) { return false; }
        };
        const proxy = mask(C, {
          apply: function (t, th, a) {
            try {
              const r = call(t, th, fix(a));
              if (isDefault(a) && r !== null && typeof r === 'object') call(wsAdd, byDefault, [r]);
              return r;
            } catch (e) { cleanse(e); throw e; }
          },
          construct: function (t, a, nt) {
            try {
              const r = construct(t, fix(a), nt);
              if (isDefault(a)) call(wsAdd, byDefault, [r]);
              return r;
            } catch (e) { cleanse(e); throw e; }
          }
        });
        replace(I, name, proxy);
        replace(C.prototype, 'constructor', proxy);
        if (typeof C.prototype.resolvedOptions === 'function') {
          replace(C.prototype, 'resolvedOptions', maskApply(C.prototype.resolvedOptions, function (t, self, a) {
            const r = call(t, self, a);
            if (r && typeof r.locale === 'string' && r.locale !== loc && call(strIndexOf, loc, [r.locale + '-']) === 0 && call(wsHas, byDefault, [self])) {
              r.locale = loc;
            }
            return r;
          }));
        }
      })(INTL[i]);
    }

    // ---------- Temporal ----------
    const T = g.Temporal;
    if (T && T.Now) {
      replace(T.Now, 'timeZoneId', maskApply(T.Now.timeZoneId, function () { return tz; }));
      const ZONED = ['plainDateTimeISO', 'plainDateISO', 'plainTimeISO', 'zonedDateTimeISO'];
      for (let i = 0; i < ZONED.length; i++) {
        if (typeof T.Now[ZONED[i]] !== 'function') continue;
        replace(T.Now, ZONED[i], maskApply(T.Now[ZONED[i]], function (t, th, a) {
          const out = copyArgs(a);
          if (out[0] === undefined) out[0] = tz;
          return call(t, th, out);
        }));
      }
    }
    // toLocaleString у типов Temporal: локаль профиля; пояс по умолчанию — только у Instant (Plain* и ZonedDateTime
    // его не принимают или игнорируют: ZonedDateTime с timeZone в options бросает TypeError, поэтому не трогаем).
    if (T) {
      const TYPES = ['Instant', 'ZonedDateTime', 'PlainDateTime', 'PlainDate', 'PlainTime', 'PlainYearMonth', 'PlainMonthDay', 'Duration'];
      for (let i = 0; i < TYPES.length; i++) {
        const TC = T[TYPES[i]];
        if (typeof TC !== 'function' || !TC.prototype || typeof TC.prototype.toLocaleString !== 'function') continue;
        const withTz = TYPES[i] === 'Instant';
        replace(TC.prototype, 'toLocaleString', maskApply(TC.prototype.toLocaleString, function (t, self, a) {
          return call(t, self, withTz ? fixDtfAt(a, 0) : fixLocAt(a, 0));
        }));
      }
    }

    // ---------- document.lastModified ----------
    // Оригинал форматирует «ММ/ДД/ГГГГ чч:мм:сс» в настоящем местном поясе: разбираем его в нём (оригинальным Date)
    // и форматируем в поясе профиля. Нераспознанная строка отдаётся как есть.
    const RE_LM = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d):(\d\d)$/;
    if (g.Document && g.Document.prototype) {
      replaceGetter(g.Document.prototype, 'lastModified', function (t, self, a) {
        const r = call(t, self, a);
        if (typeof r !== 'string') return r;
        const m = call(strMatch, r, [RE_LM]);
        if (!m) return r;
        const tv = call(getTime, new D0(+m[3], +m[1] - 1, +m[2], +m[4], +m[5], +m[6]), []);
        if (tv !== tv) return r;
        call(setTime, scratch, [tv + offsetMs(tv)]);
        return pad(call(uget.getMonth, scratch, []) + 1, 2) + '/' + pad(call(uget.getDate, scratch, []), 2) + '/' +
          pad(call(uget.getFullYear, scratch, []), 4) + ' ' + pad(call(uget.getHours, scratch, []), 2) + ':' +
          pad(call(uget.getMinutes, scratch, []), 2) + ':' + pad(call(uget.getSeconds, scratch, []), 2);
      });
    }

    // ---------- navigator ----------
    const langs = list(profile.languages);
    O.freeze(langs);
    const navProtos = [g.Navigator, g.WorkerNavigator];
    for (let i = 0; i < navProtos.length; i++) {
      const NP = navProtos[i] && navProtos[i].prototype;
      if (!NP) continue;
      replaceGetter(NP, 'language', function (t, self, a) { call(t, self, a); return loc; });
      replaceGetter(NP, 'languages', function (t, self, a) { call(t, self, a); return langs; });
    }

    // ---------- голоса речи ----------
    if (g.SpeechSynthesis && g.SpeechSynthesis.prototype && typeof g.SpeechSynthesis.prototype.getVoices === 'function') {
      replace(g.SpeechSynthesis.prototype, 'getVoices', maskApply(g.SpeechSynthesis.prototype.getVoices, function (t, self, a) {
        call(t, self, a);
        return new ARR();
      }));
    }

    // ---------- раскладка клавиатуры ----------
    const kb = cfg.keyboard;
    const KLM = g.KeyboardLayoutMap && g.KeyboardLayoutMap.prototype;
    if (KLM && kb) {
      const keys = O.keys(kb);
      const has = O.prototype.hasOwnProperty;
      const origHas = KLM.has;
      const table = new Map0();
      for (let i = 0; i < keys.length; i++) call(mapSet, table, [keys[i], kb[keys[i]]]);
      const mapIters = { keys: Map0.prototype.keys, values: Map0.prototype.values, entries: Map0.prototype.entries };
      const mapForEach = Map0.prototype.forEach;
      const iter = function (name) { return function (t, self, a) { call(t, self, a); return call(mapIters[name], table, []); }; };
      replace(KLM, 'get', maskApply(KLM.get, function (t, self, a) {
        return call(has, kb, [a[0]]) ? kb[a[0]] : call(t, self, a);
      }));
      replace(KLM, 'has', maskApply(KLM.has, function (t, self, a) {
        return call(has, kb, [a[0]]) ? true : call(t, self, a);
      }));
      replaceGetter(KLM, 'size', function (t, self, a) { call(t, self, a); return keys.length; });
      replace(KLM, 'keys', maskApply(KLM.keys, iter('keys')));
      replace(KLM, 'values', maskApply(KLM.values, iter('values')));
      const entries = maskApply(KLM.entries, iter('entries'));
      replace(KLM, 'entries', entries);
      replace(KLM, g.Symbol.iterator, entries);
      replace(KLM, 'forEach', maskApply(KLM.forEach, function (t, self, a) {
        if (typeof a[0] !== 'function') return call(t, self, a);
        call(origHas, self, ['KeyA']); // проверка получателя без вызова обратного вызова
        const cb = a[0];
        const thisArg = a[1];
        call(mapForEach, table, [function (v, k) { call(cb, thisArg, [v, k, self]); }]);
        return undefined;
      }));
    }

    // ---------- общие средства: мост, адреса, таймеры ----------
    const PromiseC = g.Promise;
    const pthen = PromiseC.prototype.then;
    const setT = g.setTimeout;
    const clearT = g.clearTimeout;
    const mRandom = M.random;
    const mSqrt = M.sqrt;
    const mCos = M.cos;
    const mSin = M.sin;
    const mAbs = M.abs;
    const strSlice = g.String.prototype.slice;
    const dateNow = D0.now;
    const jsonStringify = g.JSON.stringify;
    const isProto = O.prototype.isPrototypeOf;
    const hasOwn = O.prototype.hasOwnProperty;
    const getProto = O.getPrototypeOf;
    const rnd01 = function () { return call(mRandom, M, []); };
    const bSend = function (msg) {
      if (bridge) { try { bridge.send(msg); } catch (e) { /* моста нет */ } }
    };
    // Запрос к background через мост; всегда завершается значением (данные или null при сбое и таймауте).
    const bRequest = function (msg, ms) {
      if (!bridge) return new PromiseC(function (res) { res(null); });
      try { return bridge.request(msg, ms); } catch (e) { return new PromiseC(function (res) { res(null); }); }
    };
    function after(promise, fn) { call(pthen, promise, [fn, function () { fn(null); }]); }
    // Найти объект цепочки прототипов, у которого есть собственное свойство key (в воркерах функции лежат на прототипе глобала).
    function replaceDeep(obj, key, value) {
      let o = obj;
      while (o && !call(hasOwn, o, [key])) o = getProto(o);
      return o ? replace(o, key, value) : false;
    }
    function holderOf(obj, key) {
      let o = obj;
      while (o && !call(hasOwn, o, [key])) o = getProto(o);
      return o || null;
    }

    // ---------- Service Worker (cfg.sw === 'block') ----------
    if (cfg.sw === 'block' && g.ServiceWorkerContainer && g.ServiceWorkerContainer.prototype) {
      const SC = g.ServiceWorkerContainer;
      const SP = SC.prototype;
      const DOMEx = g.DOMException;
      const rejected = function (err) { return new PromiseC(function (res, rej) { rej(err); }); };
      const resolved = function (v) { return new PromiseC(function (res) { res(v); }); };
      const own = function (th) { return call(isProto, SP, [th]); };
      if (typeof SP.register === 'function') {
        replace(SP, 'register', maskApply(SP.register, function (t, th, a) {
          if (!own(th)) return call(t, th, a);
          return rejected(new DOMEx('Failed to register a ServiceWorker: The operation is insecure.', 'SecurityError'));
        }));
      }
      if (typeof SP.getRegistration === 'function') {
        replace(SP, 'getRegistration', maskApply(SP.getRegistration, function (t, th, a) {
          return own(th) ? resolved(undefined) : call(t, th, a);
        }));
      }
      if (typeof SP.getRegistrations === 'function') {
        replace(SP, 'getRegistrations', maskApply(SP.getRegistrations, function (t, th, a) {
          return own(th) ? resolved(new ARR()) : call(t, th, a);
        }));
      }
      const never = new PromiseC(function () { /* ready не разрешается: регистраций нет */ });
      replaceGetter(SP, 'ready', function (t, th, a) {
        if (!own(th)) return call(t, th, a);
        return never;
      });
    }

    // ---------- воркеры ----------
    // Адреса разрешаются через сохранённые геттеры URL; недоступный URL даёт null (тогда вызывается оригинал).
    const URLc = g.URL;
    const BlobC = g.Blob;
    const workersOk = typeof g.Worker === 'function' && typeof URLc === 'function' && typeof BlobC === 'function'
      && typeof URLc.createObjectURL === 'function' && typeof cfg.workers === 'string';
    const selfOrigin = g.origin;
    const isWindow = !!g.document;
    if (workersOk && typeof selfOrigin === 'string' && selfOrigin !== 'null' && (isWindow || typeof cfg.srcUrl === 'string')) {
      const urlHref = oGetDesc(URLc.prototype, 'href').get;
      const urlOrigin = oGetDesc(URLc.prototype, 'origin').get;
      const urlProtocol = oGetDesc(URLc.prototype, 'protocol').get;
      const createObjectURL = URLc.createObjectURL;
      const baseUriGet = isWindow && g.Node ? oGetDesc(g.Node.prototype, 'baseURI').get : null;
      const WC = g.Worker;
      const SWC = g.SharedWorker;
      const strict = cfg.workers === 'strict';
      const wCache = new Map0();
      const ours = new g.Set();
      const setAdd = g.Set.prototype.add;
      const setHas = g.Set.prototype.has;
      let installText = null;
      let ttPolicy; // undefined — ещё не пробовали, null — создать нельзя
      // CSP без blob: для воркеров Chromium сообщает не исключением, а событием securitypolicyviolation и ошибкой воркера
      // уже после создания, поэтому в окне на старте создаётся пробный blob-воркер; если он заблокирован, обёртка не используется.
      let blobBlocked = false;
      let probeUrl = null;

      function absUrl(x, base) {
        try {
          return call(urlHref, new URLc(typeof x === 'string' ? x : toStr(x), base), []);
        } catch (e) { return null; }
      }
      function baseNow() {
        if (!isWindow) return cfg.srcUrl;
        try { return call(baseUriGet, g.document, []); } catch (e) { return null; }
      }
      // Чистый построитель текстов пролога (T63). classic: один текст; module: пролог-модуль и главный модуль с импортами.
      function buildPrologue(instText, cfgJson, abs, module, preUrl) {
        const boot = '(' + instText + ')(self,' + cfgJson + ');';
        if (!module) return { pre: null, main: boot + 'importScripts(' + jsonStringify(abs) + ');' };
        return { pre: boot, main: 'import ' + jsonStringify(preUrl) + ';\nimport ' + jsonStringify(abs) + ';\n' };
      }
      function blobUrl(text) {
        const u = call(createObjectURL, URLc, [new BlobC([text], { type: 'text/javascript' })]);
        call(setAdd, ours, [u]);
        return u;
      }
      function workerCfgJson(abs) {
        return jsonStringify({ profile: cfg.profile, gps: 'off', workers: cfg.workers, sw: cfg.sw, srcUrl: abs });
      }
      function prologueUrl(abs, module) {
        const key = (module ? 'm|' : 'c|') + abs;
        const hit = call(mapGet, wCache, [key]);
        if (hit !== undefined) return hit;
        if (installText === null) installText = call(nativeToString, guardInstall, []);
        const cj = workerCfgJson(abs);
        let url;
        if (module) {
          const pre = buildPrologue(installText, cj, abs, true, '').pre;
          const preUrl = blobUrl(pre);
          url = blobUrl(buildPrologue(installText, cj, abs, true, preUrl).main);
        } else {
          url = blobUrl(buildPrologue(installText, cj, abs, false).main);
        }
        call(mapSet, wCache, [key, url]);
        return url;
      }
      function policyUrl(u) {
        const tt = g.trustedTypes;
        if (!tt || typeof tt.createPolicy !== 'function') return null;
        if (ttPolicy === undefined) {
          try {
            ttPolicy = tt.createPolicy('guardsx-' + call(strSlice, toStr(rnd01()), [2]), { createScriptURL: function (s) { return s; } });
          } catch (e) { ttPolicy = null; }
        }
        return ttPolicy ? ttPolicy.createScriptURL(u) : null;
      }
      function failName(e) {
        try { return e && typeof e === 'object' ? e.name : ''; } catch (x) { return ''; }
      }

      // Подготовка: {abs, module, name} или null — тогда оригинальный конструктор (браузер сам решит и бросит своё исключение).
      function prepare(a, shared) {
        if (a.length === 0) return null;
        const raw = a[0];
        if (raw === null || raw === undefined || typeof raw === 'symbol') return null;
        const base = baseNow();
        if (typeof base !== 'string') return null;
        const abs = absUrl(raw, base);
        if (abs === null) return null;
        let proto;
        let origin;
        try {
          proto = call(urlProtocol, new URLc(abs), []);
          origin = call(urlOrigin, new URLc(abs), []);
        } catch (e) { return null; }
        if (proto !== 'http:' && proto !== 'https:' && proto !== 'blob:') return null;
        if (origin !== selfOrigin) return null;
        let module = false;
        let name = '';
        const o = a[1];
        if (shared && typeof o === 'string') name = o;
        else if (o !== null && o !== undefined && (typeof o === 'object' || typeof o === 'function')) {
          module = o.type === 'module';
          if (shared) { const n = o.name; name = n === undefined ? '' : toStr(n); }
        }
        return { abs: abs, module: module, name: name };
      }
      function construct1(C, shared, t, a, nt) {
        const p = prepare(a, shared);
        if (p === null) return construct(t, a, nt);
        if (blobBlocked) {
          if (strict) {
            throw new g.DOMException("Failed to construct 'Worker': Access to the script at '" + p.abs +
              "' is denied by the document's Content Security Policy.", 'SecurityError');
          }
          const r0 = construct(t, a, nt);
          bSend({ t: 'worker:warn', reason: 'csp' });
          return r0;
        }
        let url;
        try { url = prologueUrl(p.abs, p.module); } catch (e) { return construct(t, a, nt); }
        const args = copyArgs(a);
        args[0] = url;
        let r;
        try {
          r = construct(t, args, nt);
        } catch (e1) {
          let err = e1;
          let ok = false;
          if (failName(e1) === 'TypeError') {
            // Trusted Types: своя политика с неочевидным именем
            let tu = null;
            try { tu = policyUrl(url); } catch (x) { tu = null; }
            if (tu !== null) {
              args[0] = tu;
              try { r = construct(t, args, nt); ok = true; } catch (e2) { err = e2; }
            }
          }
          if (!ok) {
            const n = failName(err);
            if (n !== 'SecurityError' && n !== 'TypeError') throw err;
            if (strict) throw err;
            // мягкий режим: воркер без подмены и предупреждение; если исходный конструктор тоже бросит — страница увидит его ошибку
            r = construct(t, a, nt);
            bSend({ t: 'worker:warn', reason: n === 'SecurityError' ? 'csp' : 'tt' });
          }
        }
        return r;
      }
      function wrapCtor(C, shared) {
        const proxy = mask(C, {
          construct: function (t, a, nt) {
            try { return construct1(C, shared, t, a, nt); } catch (e) { cleanse(e); throw e; }
          }
        });
        replace(g, shared ? 'SharedWorker' : 'Worker', proxy);
        replace(C.prototype, 'constructor', proxy);
      }
      wrapCtor(WC, false);
      if (typeof SWC === 'function') wrapCtor(SWC, true);

      // Блокировка blob: нашей политикой CSP, о которой браузер сообщает событием, а не исключением, — только предупреждение.
      if (isWindow && typeof g.addEventListener === 'function') {
        let warned = false;
        const addL = g.addEventListener;
        call(addL, g, ['securitypolicyviolation', function (ev) {
          try {
            const u = ev.blockedURI;
            if (typeof u !== 'string' || !call(setHas, ours, [u])) return;
            if (u === probeUrl) { blobBlocked = true; return; }
            if (!warned) { warned = true; bSend({ t: 'worker:warn', reason: 'csp' }); }
          } catch (e) { /* событие чужое */ }
        }, true]);
        // пробный воркер: пустой скрипт, сразу завершается
        try {
          probeUrl = blobUrl('');
          const pw = construct(WC, [probeUrl], WC);
          const terminate = WC.prototype.terminate;
          const stop = function () { try { call(terminate, pw, []); } catch (x) { /* уже остановлен */ } };
          // браузер сообщает о запрете blob: ошибкой воркера (исключения при создании нет)
          if (g.EventTarget && g.EventTarget.prototype.addEventListener) {
            call(g.EventTarget.prototype.addEventListener, pw, ['error', function () { blobBlocked = true; stop(); }]);
          }
          if (typeof setT === 'function') call(setT, g, [stop, 3000]);
          else stop();
        } catch (e) {
          const n = failName(e);
          if (n === 'SecurityError') blobBlocked = true;
        }
      }
    }

    // ---------- внутри воркера: относительные адреса считаются от исходного URL, а не от blob: ----------
    if (!g.document && typeof cfg.srcUrl === 'string' && typeof g.URL === 'function') {
      const SRC = cfg.srcUrl;
      const U2 = g.URL;
      const href2 = oGetDesc(U2.prototype, 'href').get;
      const resolve = function (x) {
        try { return call(href2, new U2(typeof x === 'string' ? x : toStr(x), SRC), []); } catch (e) { return null; }
      };
      const fixFirst = function (a) {
        const out = copyArgs(a);
        // строка или URL; Request и прочее проходят как есть
        if (out.length > 0 && (typeof out[0] === 'string' || call(isProto, U2.prototype, [out[0]]))) {
          const r = resolve(out[0]);
          if (r !== null) out[0] = r;
        }
        return out;
      };
      if (typeof g.importScripts === 'function') {
        replaceDeep(g, 'importScripts', maskApply(g.importScripts, function (t, th, a) {
          const out = copyArgs(a);
          for (let i = 0; i < out.length; i++) { const r = resolve(out[i]); if (r !== null) out[i] = r; }
          return call(t, th, out);
        }));
      }
      if (typeof g.fetch === 'function') {
        replaceDeep(g, 'fetch', maskApply(g.fetch, function (t, th, a) { return call(t, th, fixFirst(a)); }));
      }
      if (g.XMLHttpRequest) {
        const XP = g.XMLHttpRequest.prototype;
        replace(XP, 'open', maskApply(XP.open, function (t, th, a) {
          const out = copyArgs(a);
          if (out.length > 1) { const r = resolve(out[1]); if (r !== null) out[1] = r; }
          return call(t, th, out);
        }));
      }
      const wrapUrlCtor = function (name) {
        const C = g[name];
        if (typeof C !== 'function') return;
        const proxy = mask(C, {
          construct: function (t, a, nt) {
            try { return construct(t, fixFirst(a), nt); } catch (e) { cleanse(e); throw e; }
          }
        });
        replace(g, name, proxy);
        if (C.prototype) replace(C.prototype, 'constructor', proxy);
      };
      wrapUrlCtor('EventSource');
      wrapUrlCtor('Request');
      const WL = g.WorkerLocation && g.WorkerLocation.prototype;
      if (WL) {
        const su = new U2(SRC);
        const parts = {};
        const keys = ['href', 'origin', 'protocol', 'host', 'hostname', 'port', 'pathname', 'search', 'hash'];
        for (let i = 0; i < keys.length; i++) parts[keys[i]] = su[keys[i]];
        for (let i = 0; i < keys.length; i++) {
          (function (k) { replaceGetter(WL, k, function () { return parts[k]; }); })(keys[i]);
        }
        if (typeof WL.toString === 'function') replace(WL, 'toString', maskApply(WL.toString, function () { return parts.href; }));
      }
    }

    // ---------- геолокация (cfg.gps: spoof | block; при off и без Geolocation не устанавливается) ----------
    const GEO_MODE = cfg.gps;
    if ((GEO_MODE === 'spoof' || GEO_MODE === 'block') && g.Geolocation && g.GeolocationPosition && g.GeolocationCoordinates &&
      g.GeolocationPositionError && typeof setT === 'function') {
      const GP = g.Geolocation.prototype;
      const PP = g.GeolocationPosition.prototype;
      const CP = g.GeolocationCoordinates.prototype;
      const EP = g.GeolocationPositionError.prototype;
      const cvals = new g.WeakMap();
      const pvals = new g.WeakMap();
      const evals = new g.WeakMap();
      const watches = new Map0();
      const mapDelete = Map0.prototype.delete;
      const mapHas = Map0.prototype.has;
      let nextWatch = 1;
      let cfgCache = null;
      const geoDef = cfg.geoDefault;
      const ownGeo = function (th) { return call(isProto, GP, [th]); };

      // Точка в круге радиуса maxM (копия shared/geo-math.js: offsetPoint).
      function offsetPoint(lat, lon, maxM) {
        const r = maxM * call(mSqrt, M, [rnd01()]);
        const th = 2 * M.PI * rnd01();
        const cl = call(mCos, M, [lat * M.PI / 180]);
        return [lat + r * call(mCos, M, [th]) / 111320, call(mAbs, M, [cl]) < 1e-6 ? lon : lon + r * call(mSin, M, [th]) / (111320 * cl)];
      }
      const num = function (x, lo, hi) { return typeof x === 'number' && x === x && x >= lo && x <= hi; };
      // Конфигурация от background через мост; тайм-аут 1000 мс или некорректный ответ — координаты профиля по умолчанию.
      function getConfig(cb) {
        if (cfgCache !== null) return cb(cfgCache);
        after(bRequest({ t: 'geo:config' }, 1000), function (d) {
          let c = null;
          if (d && num(d.latitude, -90, 90) && num(d.longitude, -180, 180) && num(d.accuracyMeters, 0.001, 100000) &&
            num(d.baseLatitude, -90, 90) && num(d.baseLongitude, -180, 180)) {
            c = { base: [d.baseLatitude, d.baseLongitude], acc: d.accuracyMeters };
            cfgCache = c;
          } else {
            const b = offsetPoint(geoDef.latitude, geoDef.longitude, Math.min(50, geoDef.accuracyMeters));
            c = { base: b, acc: geoDef.accuracyMeters };
          }
          cb(c);
        });
      }

      // Разрешение (T65): spoof — prompt, пока origin не обращался, затем granted; block — всегда denied.
      let permState = GEO_MODE === 'block' ? 'denied' : 'prompt';
      let permLoaded = GEO_MODE === 'block';
      const statuses = [];
      const WR = g.WeakRef;
      const dispatchEv = g.EventTarget && g.EventTarget.prototype.dispatchEvent;
      const EventC = g.Event;
      const remembered = new g.WeakSet();
      function fireChange() {
        if (!dispatchEv || !EventC) return;
        for (let i = 0; i < statuses.length; i++) {
          const st = WR ? statuses[i].deref() : statuses[i];
          if (st) { try { call(dispatchEv, st, [new EventC('change')]); } catch (e) { /* обработчик страницы */ } }
        }
      }
      function grant() {
        if (GEO_MODE !== 'spoof' || permState === 'granted') return;
        const was = permState;
        permState = 'granted';
        bSend({ t: 'perm:grant' });
        if (was === 'prompt' && statuses.length) fireChange();
      }
      function loadPerm(cb) {
        if (permLoaded) return cb();
        after(bRequest({ t: 'perm:get' }, 1000), function (d) {
          permLoaded = true;
          if (d && d.state === 'granted' && permState === 'prompt') permState = 'granted';
          cb();
        });
      }
      const PermP = g.Permissions && g.Permissions.prototype;
      const PSP = g.PermissionStatus && g.PermissionStatus.prototype;
      if (PermP && typeof PermP.query === 'function' && PSP) {
        replace(PermP, 'query', maskApply(PermP.query, function (t, th, a) {
          const d = a[0];
          let name;
          try { name = d !== null && typeof d === 'object' ? d.name : undefined; } catch (e) { return call(t, th, a); }
          if (name !== 'geolocation') return call(t, th, a);
          const pr = call(t, th, [{ name: 'geolocation' }]);
          return new PromiseC(function (resolve, reject) {
            call(pthen, pr, [function (st) {
              try {
                call(wsAdd, remembered, [st]);
                call(arrPush, statuses, [WR ? new WR(st) : st]);
              } catch (e) { /* не объект */ }
              loadPerm(function () { resolve(st); });
            }, reject]);
          });
        }));
        replaceGetter(PSP, 'state', function (t, self, a) {
          const v = call(t, self, a);
          return call(wsHas, remembered, [self]) ? permState : v;
        });
      }

      // Объекты результата: прототипы настоящих классов, значения в WeakMap.
      const COORD_KEYS = ['latitude', 'longitude', 'accuracy', 'altitude', 'altitudeAccuracy', 'heading', 'speed'];
      const pick = function (store, key) {
        return function (t, self, a) {
          const v = call(wmGet, store, [self]);
          return v === undefined ? call(t, self, a) : v[key];
        };
      };
      for (let i = 0; i < COORD_KEYS.length; i++) replaceGetter(CP, COORD_KEYS[i], pick(cvals, COORD_KEYS[i]));
      replaceGetter(PP, 'coords', pick(pvals, 'coords'));
      replaceGetter(PP, 'timestamp', pick(pvals, 'timestamp'));
      replaceGetter(EP, 'code', pick(evals, 'code'));
      replaceGetter(EP, 'message', pick(evals, 'message'));
      if (typeof CP.toJSON === 'function') {
        replace(CP, 'toJSON', maskApply(CP.toJSON, function (t, self, a) {
          const v = call(wmGet, cvals, [self]);
          if (v === undefined) return call(t, self, a);
          const o = {};
          for (let i = 0; i < COORD_KEYS.length; i++) o[COORD_KEYS[i]] = v[COORD_KEYS[i]];
          return o;
        }));
      }
      if (typeof PP.toJSON === 'function') {
        replace(PP, 'toJSON', maskApply(PP.toJSON, function (t, self, a) {
          const v = call(wmGet, pvals, [self]);
          if (v === undefined) return call(t, self, a);
          return { coords: call(CP.toJSON, v.coords, []), timestamp: v.timestamp };
        }));
      }
      function makePosition(c) {
        const p = offsetPoint(c.base[0], c.base[1], Math.min(15, c.acc));
        const co = oCreate(CP);
        call(wmSet, cvals, [co, {
          latitude: p[0], longitude: p[1], accuracy: c.acc * (1 + (rnd01() * 2 - 1) * 0.01),
          altitude: null, altitudeAccuracy: null, heading: null, speed: null
        }]);
        const po = oCreate(PP);
        call(wmSet, pvals, [po, { coords: co, timestamp: call(dateNow, D0, []) }]);
        return po;
      }
      const ERR_TEXT = { 1: 'User denied Geolocation', 2: 'Position unavailable', 3: 'Timeout expired' };
      function makeError(code) {
        const e = oCreate(EP);
        call(wmSet, evals, [e, { code: code, message: ERR_TEXT[code] }]);
        return e;
      }
      function argError(method, text) {
        return new TE("Failed to execute '" + method + "' on 'Geolocation': " + text);
      }
      // Те же TypeError, что у оригинала (тексты сняты с Chromium).
      function check(method, a) {
        if (a.length < 1) throw argError(method, '1 argument required, but only ' + a.length + ' present.');
        if (typeof a[0] !== 'function') throw argError(method, "parameter 1 is not of type 'Function'.");
        if (a[1] !== undefined && a[1] !== null && typeof a[1] !== 'function') throw argError(method, "parameter 2 is not of type 'Function'.");
        const o = a[2];
        if (o !== undefined && o !== null && typeof o !== 'object' && typeof o !== 'function') {
          throw argError(method, "The provided value is not of type 'PositionOptions'.");
        }
      }
      function timeoutZero(o) {
        if (o === undefined || o === null) return false;
        const v = o.timeout;
        return v !== undefined && +v === 0;
      }
      function report(e) { cleanse(e); throw e; }
      // Один ответ: задержка 50–300 мс, параллельно запрос конфигурации; рec.cancelled снимает ответ (clearWatch).
      function startRequest(ok, fail, opts, rec) {
        const delay = 50 + floor(rnd01() * 251);
        const failWith = function (code) {
          rec.timer = call(setT, g, [function () {
            if (rec.cancelled) return;
            rec.done = true;
            try { if (typeof fail === 'function') call(fail, undefined, [makeError(code)]); } catch (e) { report(e); }
          }, delay]);
        };
        if (GEO_MODE === 'block') {
          bSend({ t: 'geo:log', response: 'block' });
          return failWith(1);
        }
        if (timeoutZero(opts)) return failWith(3);
        let waitDelay = true;
        let config = null;
        const deliver = function () {
          if (rec.cancelled) return;
          rec.done = true;
          grant();
          bSend({ t: 'geo:log', response: 'spoof' });
          try { call(ok, undefined, [makePosition(config)]); } catch (e) { report(e); }
        };
        rec.timer = call(setT, g, [function () { waitDelay = false; if (config !== null) deliver(); }, delay]);
        getConfig(function (c) {
          config = c;
          if (!waitDelay) rec.timer = call(setT, g, [deliver, 0]);
        });
      }
      if (typeof GP.getCurrentPosition === 'function') {
        replace(GP, 'getCurrentPosition', maskApply(GP.getCurrentPosition, function (t, th, a) {
          if (!ownGeo(th)) return call(t, th, a);
          check('getCurrentPosition', a);
          startRequest(a[0], a[1], a[2], { cancelled: false, done: false, timer: null });
          return undefined;
        }));
      }
      if (typeof GP.watchPosition === 'function') {
        replace(GP, 'watchPosition', maskApply(GP.watchPosition, function (t, th, a) {
          if (!ownGeo(th)) return call(t, th, a);
          check('watchPosition', a);
          const id = nextWatch++;
          const rec = { cancelled: false, done: false, timer: null };
          call(mapSet, watches, [id, rec]);
          startRequest(a[0], a[1], a[2], rec);
          return id;
        }));
      }
      if (typeof GP.clearWatch === 'function') {
        replace(GP, 'clearWatch', maskApply(GP.clearWatch, function (t, th, a) {
          if (!ownGeo(th) || a.length < 1) return call(t, th, a);
          const id = a[0] | 0;
          if (!call(mapHas, watches, [id])) return call(t, th, a);
          const rec = call(mapGet, watches, [id]);
          rec.cancelled = true;
          if (rec.timer !== null) call(clearT, g, [rec.timer]);
          call(mapDelete, watches, [id]);
          return undefined;
        }));
      }
    }

    // ---------- фреймы: синхронный доступ к about:blank, до которого ещё не дошёл content script ----------
    const FRAME_CLASSES = ['HTMLIFrameElement', 'HTMLFrameElement', 'HTMLObjectElement'];
    for (let i = 0; i < FRAME_CLASSES.length; i++) {
      const C = g[FRAME_CLASSES[i]];
      if (!C || !C.prototype) continue;
      const keys = ['contentWindow', 'contentDocument'];
      for (let j = 0; j < keys.length; j++) {
        (function (key) {
          replaceGetter(C.prototype, key, function (t, self, a) {
            const r = call(t, self, a);
            try {
              const w = r && key === 'contentDocument' ? r.defaultView : r;
              if (w) guardInstall(w, cfg, reg, bridge);
            } catch (e) { /* чужой источник или окно недоступно */ }
            return r;
          });
        })(keys[j]);
      }
    }

    // window.open: окно, возвращённое синхронно (about:blank), получает подмену до скриптов страницы в нём
    if (g.document && typeof g.open === 'function') {
      replace(g, 'open', maskApply(g.open, function (t, th, a) {
        const r = call(t, th, a);
        try { if (r) guardInstall(r, cfg, reg, bridge); } catch (e) { /* чужой источник */ }
        return r;
      }));
    }

    // ---------- Function.prototype.toString: подмены отдают текст оригинала ----------
    replace(FP, 'toString', mask(nativeToString, {
      apply: function (t, th, a) {
        if (th === probe) return reg;
        const txt = call(wmGet, reg, [th]);
        if (txt !== undefined) return txt;
        try { return call(t, th, a); } catch (e) { cleanse(e); throw e; }
      }
    }));
    return reg;
  }

  // ---------- установка в окне ----------
  // Мост MAIN <-> ISOLATED (договор п. 0.3). Рукопожатие синхронными CustomEvent с фиксированными именами:
  // каждая сторона отдаёт свой токен; дальше обмен идёт событиями с именем-токеном получателя, данные — JSON-строка.
  // Запросы MAIN → ISOLATED несут id, ответ {t:'res', id, ok, data}; одиночные сообщения (geo:log, perm:grant, worker:warn) без ответа.
  // Всё нужное сохраняется при создании: страница позже не может подменить JSON, Map, таймеры, addEventListener и т. п.
  // Ответы ISOLATED считаются недоверенными: разбор в try, проверка формы. Ошибка моста страницу не ломает.
  function makeBridge(win) {
    const apply = Reflect.apply;
    const E = win.CustomEvent;
    const dispatch = win.dispatchEvent.bind(win);
    const addL = win.addEventListener.bind(win);
    const rmL = win.removeEventListener.bind(win);
    const parse = JSON.parse;
    const stringify = JSON.stringify;
    const setT = win.setTimeout.bind(win);
    const clearT = win.clearTimeout.bind(win);
    const PromiseC = win.Promise;
    const Map1 = Map;
    const mGet = Map1.prototype.get;
    const mSet = Map1.prototype.set;
    const mDel = Map1.prototype.delete;
    const push = Array.prototype.push;
    const reTest = RegExp.prototype.test;
    const TOKEN = /^[0-9a-f]{32}$/;
    const toHex = Number.prototype.toString;
    const pending = new Map1();
    const queue = [];
    let seq = 0;
    let peer = null;
    const b = new Uint8Array(16);
    win.crypto.getRandomValues(b);
    let myTok = '';
    for (let i = 0; i < b.length; i++) myTok += (b[i] < 16 ? '0' : '') + apply(toHex, b[i], [16]);
    const announce = function () { dispatch(new E('guardsx:hello-main', { detail: myTok })); };
    const raw = function (msg) { dispatch(new E(peer, { detail: stringify(msg) })); };
    const send = function (msg) {
      if (peer !== null) raw(msg);
      else if (queue.length < 50) apply(push, queue, [msg]);
    };
    const request = function (msg, ms) {
      return new PromiseC(function (resolve) {
        const id = ++seq;
        msg.id = id;
        apply(mSet, pending, [id, resolve]);
        setT(function () {
          const r = apply(mGet, pending, [id]);
          if (r !== undefined) { apply(mDel, pending, [id]); r(null); }
        }, ms);
        send(msg);
      });
    };
    const onMessage = function (e) {
      try {
        const d = e.detail;
        if (typeof d !== 'string' || d.length > 2048) return;
        const m = parse(d);
        if (m && m.t === 'res' && typeof m.id === 'number') {
          const r = apply(mGet, pending, [m.id]);
          if (r !== undefined) {
            apply(mDel, pending, [m.id]);
            r(m.ok === true && m.data !== null && typeof m.data === 'object' ? m.data : null);
          }
        }
      } catch (x) { /* мусор игнорируется */ }
    };
    const onHello = function (ev) {
      const d = ev.detail;
      if (peer !== null || typeof d !== 'string' || !apply(reTest, TOKEN, [d])) return;
      peer = d;
      rmL('guardsx:hello-iso', onHello);
      addL(myTok, onMessage);
      announce();
      raw({ t: 'ping' });
      while (queue.length) raw(queue.shift());
    };
    addL('guardsx:hello-iso', onHello);
    announce();
    void clearT;
    return { send: send, request: request };
  }

  const cfgKey = Symbol.for('guardsx.cfg');
  const cfg = globalThis[cfgKey];
  if (cfg !== undefined) {
    delete globalThis[cfgKey];
    if (cfg && cfg.profile) {
      let bridge = null;
      try {
        bridge = makeBridge(globalThis);
      } catch (e) {
        // Мост не обязателен: без него используются значения профиля по умолчанию.
      }
      try {
        guardInstall(globalThis, cfg, undefined, bridge);
      } catch (e) {
        // Подмена не должна ломать страницу.
      }
    }
  }
  return guardInstall;
})();
