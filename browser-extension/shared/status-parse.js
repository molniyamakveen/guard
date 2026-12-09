// Разбор и проверка ответа /status GuardProxy. Чистый модуль без chrome.*.

const VPN = ['up', 'down', 'unknown'];
const PROFILE_STATUS = ['ok', 'missing', 'invalid'];

function isObj(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}

function validBcp47(tag) {
  if (typeof tag !== 'string' || !tag) return false;
  try {
    Intl.getCanonicalLocales(tag);
    return true;
  } catch {
    return false;
  }
}

function validTimeZone(tz) {
  if (typeof tz !== 'string' || !tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Профиль валиден, если пояс принимается Intl, а локаль и uiLanguages — корректные BCP 47. */
export function validateProfile(p) {
  if (!isObj(p) || !isObj(p.timeZone) || !isObj(p.locale)) return false;
  if (!validTimeZone(p.timeZone.ianaName)) return false;
  if (!validBcp47(p.locale.name)) return false;
  if (!Array.isArray(p.locale.uiLanguages) || !p.locale.uiLanguages.every(validBcp47)) return false;
  return typeof p.country === 'string' && p.country !== '';
}

function validGeo(g) {
  return isObj(g)
    && typeof g.latitude === 'number' && g.latitude >= -90 && g.latitude <= 90
    && typeof g.longitude === 'number' && g.longitude >= -180 && g.longitude <= 180
    && typeof g.accuracyMeters === 'number' && g.accuracyMeters > 0 && g.accuracyMeters <= 100000;
}

/**
 * @returns {{ok:true,status:object}|{ok:false,error:'bad-json'|'bad-schema'}}
 * status: {schemaVersion, proxy, guard:{vpn,paused,pausedUntil,service,statusFile}, profile, profileStatus,
 *          profileValid, geoInvalid, lastError}
 * Профиль с неверным поясом/локалью: profile = null, profileStatus = 'invalid', profileValid = false.
 * Неверная geolocation отбрасывается с пометкой geoInvalid.
 */
export function parseStatus(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    return { ok: false, error: 'bad-json' };
  }
  if (!isObj(j) || j.schemaVersion !== 1) return { ok: false, error: 'bad-schema' };
  if (!isObj(j.proxy) || !isObj(j.guard)) return { ok: false, error: 'bad-schema' };
  const g = j.guard;
  if (!VPN.includes(g.vpn) || typeof g.paused !== 'boolean') return { ok: false, error: 'bad-schema' };
  if (!PROFILE_STATUS.includes(j.profileStatus)) return { ok: false, error: 'bad-schema' };
  if (j.profile !== null && j.profile !== undefined && !isObj(j.profile)) return { ok: false, error: 'bad-schema' };

  let profile = j.profile ?? null;
  let profileStatus = j.profileStatus;
  let profileValid = profile !== null;
  let geoInvalid = false;
  if (profile !== null) {
    if (!validateProfile(profile)) {
      profile = null;
      profileStatus = 'invalid';
      profileValid = false;
    } else if ('geolocation' in profile) {
      if (!validGeo(profile.geolocation)) {
        const { geolocation, ...rest } = profile; // eslint-disable-line no-unused-vars
        profile = rest;
        geoInvalid = true;
      }
    }
  }
  return {
    ok: true,
    status: {
      schemaVersion: 1,
      proxy: j.proxy,
      guard: {
        vpn: g.vpn,
        paused: g.paused,
        pausedUntil: g.pausedUntil ?? null,
        service: g.service ?? null,
        statusFile: g.statusFile ?? null,
      },
      profile,
      profileStatus,
      profileValid,
      geoInvalid,
      lastError: j.lastError ?? null,
    },
  };
}
