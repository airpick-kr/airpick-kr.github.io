/* =========================================================================
   에어픽(AirPick) · 공항별 오늘 날씨 (기온·강수·풍속·시정·주의 배지)
   -------------------------------------------------------------------------
   · 순수 계산 로직(Wx)과 화면 연결(WxUI)을 나눠 둡니다.
     계산 로직만 tests/weather.test.js 에서 그대로 검증합니다.

   [데이터 출처 · 라이선스]
     Iowa Environmental Mesonet (IEM, 미국 아이오와주립대 농학과) — JSON Current Obs
     https://mesonet.agron.iastate.edu/json/current.py?network=KR__ASOS&station=RKSI
     · 값의 원자료는 공항에서 매시간 발표하는 항공기상 실황(METAR/ASOS)이며,
       공항에 설치된 관측 장비의 기온·이슬점·풍향·풍속·시정·운량·현천·당일 최고/최저를 줍니다.
     · IEM API 문서(https://mesonet.agron.iastate.edu/api/)에
       “You are free to use these services for any lawful purpose (including
        commercial whereby your company makes lots of money using these)” 라고
       적혀 있어, 광고·제휴로 수익을 내는 이 사이트에서도 쓸 수 있습니다.
       (비상업 전용인 Open-Meteo 무료 플랜 같은 소스는 쓰지 않습니다.)
     · API 키가 없고 CORS(Access-Control-Allow-Origin: *)를 허용하므로
       브라우저에서 바로 호출합니다. 사이트 코드에 비밀값이 들어가지 않습니다.
     · 실패하면 직전에 받아 둔 값을 ‘이전 관측’으로 보여 주고, 그것도 없으면
       ‘불러오지 못했습니다’로 표시합니다(값을 지어내지 않습니다).
   ========================================================================= */
(function (g) {
  'use strict';

  var API_URL = 'https://mesonet.agron.iastate.edu/json/current.py';
  var NETWORK = 'KR__ASOS';

  /* 사이트의 공항 코드 → 공항 기상관측소(ICAO) */
  var STATIONS = {
    ICN: 'RKSI',
    GMP: 'RKSS',
    PUS: 'RKPK',
    CJU: 'RKPC',
    CJJ: 'RKTU',
    TAE: 'RKTN',
    KWJ: 'RKJJ',
    MWX: 'RKJB'
  };

  var NAMES = {
    ICN: '인천국제공항',
    GMP: '김포국제공항',
    PUS: '김해국제공항',
    CJU: '제주국제공항',
    CJJ: '청주국제공항',
    TAE: '대구국제공항',
    KWJ: '광주공항',
    MWX: '무안국제공항'
  };

  var CACHE_KEY = 'airpick.wx.v1';
  var CACHE_MS = 10 * 60 * 1000; /* 10분: 이 안에서는 다시 요청하지 않습니다 */
  var STALE_MS = 3 * 60 * 60 * 1000; /* 3시간 넘으면 ‘갱신 지연’ */
  var DEAD_MS = 24 * 60 * 60 * 1000; /* 하루 넘으면 실시간 자료 없음으로 봅니다 */

  var KT_TO_MS = 0.514444;
  var KT_TO_KMH = 1.852;
  var MI_TO_KM = 1.609344;
  var IN_TO_MM = 25.4;

  var DIRS8 = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];

  /* ------------------------------------------------------------- 단위·기본 */

  function stationOf(code) {
    var key = String(code || '').toUpperCase();
    return STATIONS[key] || '';
  }

  function nameOf(code) {
    var key = String(code || '').toUpperCase();
    return NAMES[key] || key;
  }

  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : NaN;
    if (value === null || value === undefined || value === '') return NaN;
    var number = parseFloat(String(value));
    return isFinite(number) ? number : NaN;
  }

  function round1(value) {
    return Math.round(value * 10) / 10;
  }

  function fToC(f) {
    return (f - 32) * 5 / 9;
  }

  function ktToMs(kt) {
    return kt * KT_TO_MS;
  }

  function ktToKmh(kt) {
    return kt * KT_TO_KMH;
  }

  function mileToKm(mile) {
    return mile * MI_TO_KM;
  }

  /* 풍향(도) → 8방위 한글. 0도(정북)와 360도는 ‘북’. */
  function dirText(deg) {
    var value = toNumber(deg);
    if (!isFinite(value)) return '';
    var index = Math.round(((value % 360) + 360) % 360 / 45) % 8;
    return DIRS8[index];
  }

  /* --------------------------------------------------------- METAR 해석 */

  /* 현천(present weather) 부호 → 한글. 예) '-RA' 약한 비, '+SHRA' 강한 소나기 */
  function wxCodeToText(code) {
    var raw = String(code || '').toUpperCase();
    if (!raw) return '';
    var intensity = raw.charAt(0) === '-' ? '약한 ' : (raw.charAt(0) === '+' ? '강한 ' : '');
    var body = raw.replace(/^[-+]/, '').replace(/^VC/, '');
    var word = '';
    if (body.indexOf('TS') >= 0) word = '뇌우';
    else if (body.indexOf('FZRA') >= 0 || body.indexOf('FZDZ') >= 0) word = '어는 비';
    else if (body.indexOf('FZ') >= 0) word = '어는 비';
    else if (body.indexOf('SHSN') >= 0) word = '소나기눈';
    else if (body.indexOf('RASN') >= 0 || body.indexOf('SNRA') >= 0) word = '비 또는 눈';
    else if (body.indexOf('SH') >= 0) word = '소나기';
    else if (body.indexOf('SN') >= 0) word = '눈';
    else if (body.indexOf('RA') >= 0) word = '비';
    else if (body.indexOf('DZ') >= 0) word = '이슬비';
    else if (body.indexOf('SG') >= 0) word = '싸락눈';
    else if (body.indexOf('PL') >= 0) word = '얼음알갱이';
    else if (body.indexOf('GR') >= 0) word = '우박';
    else if (body.indexOf('FG') >= 0) word = '안개';
    else if (body.indexOf('BR') >= 0) word = '박무';
    else if (body.indexOf('HZ') >= 0) word = '연무';
    else if (body.indexOf('FU') >= 0) word = '연기';
    else if (body.indexOf('DU') >= 0) word = '황사';
    else if (body.indexOf('SQ') >= 0) word = '돌풍';
    if (!word) return '';
    return intensity + word;
  }

  /* 현천 목록 → '약한 비 · 박무' 처럼 두 개까지 이어 붙입니다. */
  function wxPhrase(list) {
    var items = [];
    var codes = list || [];
    for (var i = 0; i < codes.length; i++) {
      var text = wxCodeToText(codes[i]);
      if (text && items.indexOf(text) < 0) items.push(text);
      if (items.length >= 2) break;
    }
    return items.join(' · ');
  }

  /* 운량 배열(['SCT', null, ...]) → 가장 많은 운량 + 한글 */
  function skyOf(covers) {
    var list = covers || [];
    var best = '';
    var rank = { CLR: 1, SKC: 1, NSC: 1, FEW: 2, SCT: 3, BKN: 4, OVC: 5 };
    for (var i = 0; i < list.length; i++) {
      var code = String(list[i] || '').toUpperCase();
      if (!rank[code]) continue;
      if (!best || rank[code] > rank[best]) best = code;
    }
    var text = {
      OVC: '흐림',
      BKN: '구름많음',
      SCT: '구름조금',
      FEW: '구름약간',
      CLR: '맑음',
      SKC: '맑음',
      NSC: '맑음'
    };
    return { code: best, text: text[best] || '' };
  }

  /* 원문 METAR 에서 돌풍(G)만 뽑습니다. 예) 34014G25KT → 25kt */
  function gustKtOf(raw) {
    var match = /(\d{2,3})(\d{2,3})G(\d{2,3})KT/.exec(String(raw || ''));
    return match ? toNumber(match[3]) : NaN;
  }

  function hasCavok(raw) {
    return /(^|\s)CAVOK(\s|$)/.test(String(raw || ''));
  }

  /* ------------------------------------------------------ IEM 응답 → 모델 */

  /* 관측 시각(UTC 문자열 → ms). 실패하면 로컬(KST) 문자열로 한 번 더 시도합니다. */
  function obsTimeOf(ob) {
    var utc = Date.parse(String((ob && ob.utc_valid) || ''));
    if (isFinite(utc)) return utc;
    var local = String((ob && ob.local_valid) || '');
    var match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(local);
    if (!match) return NaN;
    var asKst = Date.parse(match[1] + '-' + match[2] + '-' + match[3] + 'T' + match[4] + ':' + match[5] + ':00+09:00');
    return isFinite(asKst) ? asKst : NaN;
  }

  function clockOf(ob) {
    var local = String((ob && ob.local_valid) || '');
    var match = /(\d{2}):(\d{2})\s*$/.exec(local);
    return match ? match[1] + ':' + match[2] : '';
  }

  function dateOf(ob) {
    var local = String((ob && ob.local_valid) || '');
    var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(local);
    return match ? match[1] + '-' + match[2] + '-' + match[3] : '';
  }

  /* IEM json/current.py 응답 → 화면에 쓸 값 묶음 */
  function fromIem(payload, code, nowMs) {
    var airport = String(code || '').toUpperCase();
    if (!payload || typeof payload !== 'object') {
      return { ok: false, airport: airport, error: '응답 형식이 아닙니다' };
    }
    if (payload.detail || payload.errors) {
      return { ok: false, airport: airport, error: '관측소 응답 오류' };
    }
    var ob = payload.last_ob;
    if (!ob || typeof ob !== 'object') {
      return { ok: false, airport: airport, error: '관측값이 없습니다' };
    }

    var tempC = fToC(toNumber(ob['airtemp[F]']));
    if (!isFinite(tempC)) {
      return { ok: false, airport: airport, error: '기온 값이 없습니다' };
    }

    var now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    var obsAt = obsTimeOf(ob);
    var ageMs = isFinite(obsAt) ? Math.max(0, now - obsAt) : NaN;

    var feelsF = toNumber(ob['feelslike[F]']);
    var maxF = toNumber(ob['max_dayairtemp[F]']);
    var minF = toNumber(ob['min_dayairtemp[F]']);
    var windKt = toNumber(ob['windspeed[kt]']);
    var windDeg = toNumber(ob['winddirection[deg]']);
    var gustKt = gustKtOf(ob.raw);
    var visMi = toNumber(ob['visibility[mile]']);
    var precipIn = toNumber(ob['precip_today[in]']);
    var raw = String(ob.raw || '');
    var sky = skyOf(ob['skycover[code]']);
    if (!sky.code && hasCavok(raw)) sky = { code: 'NSC', text: '맑음' };

    var codes = [];
    var present = ob.presentwx || [];
    for (var i = 0; i < present.length; i++) {
      var item = String(present[i] || '').trim();
      if (item) codes.push(item);
    }

    var visKm = isFinite(visMi) ? mileToKm(visMi) : NaN;

    var model = {
      ok: true,
      airport: airport,
      icao: String(payload.id || stationOf(airport) || ''),
      obsAt: obsAt,
      obsClock: clockOf(ob),
      obsDate: dateOf(ob),
      ageMs: ageMs,
      stale: isFinite(ageMs) ? ageMs > STALE_MS : false,
      dead: isFinite(ageMs) ? ageMs > DEAD_MS : false,
      tempC: round1(tempC),
      feelsC: isFinite(feelsF) ? round1(fToC(feelsF)) : NaN,
      maxC: isFinite(maxF) ? round1(fToC(maxF)) : NaN,
      minC: isFinite(minF) ? round1(fToC(minF)) : NaN,
      windMs: isFinite(windKt) ? round1(ktToMs(windKt)) : NaN,
      windKmh: isFinite(windKt) ? Math.round(ktToKmh(windKt)) : NaN,
      windDeg: windDeg,
      windDir: dirText(windDeg),
      gustMs: isFinite(gustKt) ? round1(ktToMs(gustKt)) : NaN,
      visKm: isFinite(visKm) ? round1(visKm) : NaN,
      skyCode: sky.code,
      skyText: sky.text,
      wxCodes: codes,
      wxText: wxPhrase(codes),
      precipMm: isFinite(precipIn) ? round1(precipIn * IN_TO_MM) : NaN,
      cavok: hasCavok(raw),
      raw: raw
    };
    model.icon = iconOf(model);
    model.badges = badgesOf(model);
    return model;
  }

  /* --------------------------------------------------------------- 표시값 */

  function iconOf(model) {
    var codes = (model.wxCodes || []).join(' ');
    if (/TS/.test(codes)) return '⛈️';
    if (/SN|SG|SHSN/.test(codes)) return '🌨️';
    if (/RA|SH|DZ/.test(codes)) return /-(RA|DZ|SH)/.test(codes) ? '🌦️' : '🌧️';
    if (/FG|BR|HZ|FU/.test(codes)) return '🌫️';
    if (model.skyCode === 'OVC') return '☁️';
    if (model.skyCode === 'BKN') return '🌥️';
    return '🌤️';
  }

  /* 운항에 참고할 만한 기상이면 짧은 주의 배지 */
  function badgesOf(model) {
    var out = [];
    var codes = (model.wxCodes || []).join(' ');
    var gust = isFinite(model.gustMs) ? model.gustMs : 0;
    var wind = isFinite(model.windMs) ? model.windMs : 0;
    if (wind >= 13.9 || gust >= 15) out.push('💨 강풍');
    if (/TS/.test(codes)) out.push('⛈️ 뇌우');
    if (/SN|SG|SHSN/.test(codes)) out.push('❄️ 눈');
    if (/(^|\s)\+RA/.test(codes)) out.push('🌧️ 강한 비');
    if (/FG/.test(codes) || (isFinite(model.visKm) && model.visKm < 1)) {
      out.push('🌫️ 안개');
    } else if (isFinite(model.visKm) && model.visKm < 3) {
      out.push('👁️ 저시정');
    }
    if (/FZ/.test(codes)) out.push('🧊 결빙');
    return out;
  }

  function tempText(celsius) {
    if (!isFinite(celsius)) return '—';
    var value = round1(celsius);
    return value === Math.round(value) ? String(Math.round(value)) : value.toFixed(1);
  }

  function windText(model) {
    if (!isFinite(model.windMs)) return '—';
    return model.windMs.toFixed(1) + ' m/s';
  }

  function windSubText(model) {
    var parts = [];
    if (model.windDir) parts.push(model.windDir + (model.windMs < 0.5 ? '' : '풍'));
    if (isFinite(model.gustMs) && model.gustMs >= model.windMs + 2) {
      parts.push('돌풍 ' + model.gustMs.toFixed(0) + 'm/s');
    }
    if (isFinite(model.windKmh)) parts.push(model.windKmh + 'km/h');
    return parts.join(' · ');
  }

  function visText(model) {
    if (!isFinite(model.visKm)) return '—';
    if (model.visKm >= 9.9) return '10km 이상';
    if (model.visKm < 1) return Math.round(model.visKm * 1000) + 'm';
    return model.visKm.toFixed(1) + 'km';
  }

  function precipText(model) {
    var phrase = model.wxText;
    var rainy = /비|눈|소나기|뇌우|우박|이슬비|얼음|싸락/.test(phrase);
    if (isFinite(model.precipMm) && model.precipMm > 0) {
      return '오늘 ' + model.precipMm.toFixed(1) + 'mm';
    }
    if (phrase && rainy) return phrase;
    return '없음';
  }

  function rangeText(model) {
    if (!isFinite(model.maxC) && !isFinite(model.minC)) return '';
    return '오늘 최고 ' + tempText(model.maxC) + '° · 최저 ' + tempText(model.minC) + '°';
  }

  function condText(model) {
    if (model.dead) return '실시간 관측 자료가 없습니다';
    var parts = [];
    if (model.wxText) parts.push(model.wxText);
    if (model.skyText) parts.push(model.skyText);
    if (!parts.length) parts.push('맑음');
    return parts.join(' · ');
  }

  var Wx = {
    API_URL: API_URL,
    NETWORK: NETWORK,
    STATIONS: STATIONS,
    CACHE_KEY: CACHE_KEY,
    CACHE_MS: CACHE_MS,
    STALE_MS: STALE_MS,
    DEAD_MS: DEAD_MS,
    stationOf: stationOf,
    nameOf: nameOf,
    urlOf: function (code) {
      return API_URL + '?network=' + NETWORK + '&station=' + stationOf(code);
    },
    dirText: dirText,
    wxCodeToText: wxCodeToText,
    wxPhrase: wxPhrase,
    skyOf: skyOf,
    gustKtOf: gustKtOf,
    fromIem: fromIem,
    iconOf: iconOf,
    badgesOf: badgesOf,
    tempText: tempText,
    windText: windText,
    windSubText: windSubText,
    visText: visText,
    precipText: precipText,
    rangeText: rangeText,
    condText: condText
  };

  /* ----------------------------------------------------------------- 화면 */
  var state = { code: '', model: null, loading: false, error: '' };

  function $(id) {
    if (typeof document === 'undefined') return null;
    return document.getElementById(id);
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  function setTone(root, name) {
    if (!root) return;
    root.className = 'wx' + (name ? ' wx--' + name : '');
  }

  function readCache() {
    try {
      if (typeof localStorage === 'undefined') return {};
      var raw = localStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) || {} : {};
    } catch (e) {
      return {};
    }
  }

  function writeCache(store) {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(CACHE_KEY, JSON.stringify(store));
    } catch (e) {
      /* 저장 공간이 없거나 저장이 막혀도 화면은 그대로 동작합니다. */
    }
  }

  function cachedOf(code) {
    var store = readCache();
    var item = store[String(code || '').toUpperCase()];
    if (!item || !item.model) return null;
    return item;
  }

  function saveCache(model) {
    var store = readCache();
    var keys = Object.keys(store);
    /* 캐시는 최근 8개 공항만 남깁니다. */
    while (keys.length >= 8) {
      delete store[keys.shift()];
    }
    store[model.airport] = { at: Date.now(), model: model };
    writeCache(store);
  }

  function stampText(model, fromCache) {
    var clock = model.obsClock || '';
    var date = model.obsDate || '';
    if (!clock) return '관측 시각 정보 없음';
    var parts = ['관측 ' + clock + ' 기준'];
    if (model.dead) parts = ['마지막 관측 ' + date + ' ' + clock];
    else if (model.stale) parts.push('갱신 지연');
    if (fromCache) parts.push('저장된 값');
    return parts.join(' · ');
  }

  function renderLoading(code) {
    setText('wx-airport', nameOf(code));
    setText('wx-ico', '🌤️');
    setText('wx-temp', '—');
    setText('wx-cond', '관측 정보를 불러오는 중입니다…');
    setText('wx-range', '최고 — · 최저 —');
    setText('wx-precip', '—');
    setText('wx-wind', '—');
    setText('wx-wind-sub', '');
    setText('wx-vis', '—');
    setText('wx-sky', '—');
    setText('wx-stamp', '불러오는 중…');
    var badges = $('wx-badges');
    if (badges) {
      badges.hidden = true;
      badges.textContent = '';
    }
    setTone($('wx'), 'loading');
  }

  function renderModel(model, fromCache) {
    var root = $('wx');
    setTone(root, model.dead ? 'dead' : (model.stale ? 'stale' : 'ok'));
    setText('wx-airport', nameOf(model.airport));
    setText('wx-ico', model.dead ? '🛰️' : model.icon);
    setText('wx-temp', model.dead ? '—' : tempText(model.tempC) + '°C');
    setText('wx-cond', condText(model));
    setText('wx-range', model.dead ? '최고 — · 최저 —' : (rangeText(model) || '오늘 최고·최저 정보 없음'));
    setText('wx-precip', model.dead ? '—' : precipText(model));
    setText('wx-wind', model.dead ? '—' : windText(model));
    setText('wx-wind-sub', model.dead ? '' : windSubText(model));
    setText('wx-vis', model.dead ? '—' : visText(model));
    setText('wx-sky', model.dead ? '—' : (model.skyText || '—'));
    setText('wx-stamp', stampText(model, fromCache));

    var badgeBox = $('wx-badges');
    if (badgeBox) {
      if (!model.dead && model.badges && model.badges.length) {
        badgeBox.hidden = false;
        badgeBox.textContent = '운항 참고 · ' + model.badges.join(' · ');
      } else {
        badgeBox.hidden = true;
        badgeBox.textContent = '';
      }
    }
  }

  function renderError(code) {
    var cached = cachedOf(code);
    if (cached) {
      renderModel(cached.model, true);
      setText('wx-stamp', stampText(cached.model, true) + ' · 새 값 요청 실패');
      return;
    }
    setTone($('wx'), 'error');
    setText('wx-airport', nameOf(code));
    setText('wx-ico', '🌤️');
    setText('wx-temp', '—');
    setText('wx-cond', '날씨 정보를 불러오지 못했습니다');
    setText('wx-range', '다음에 공항을 다시 고르면 재시도합니다');
    setText('wx-precip', '—');
    setText('wx-wind', '—');
    setText('wx-wind-sub', '');
    setText('wx-vis', '—');
    setText('wx-sky', '—');
    setText('wx-stamp', '연결 실패');
    var badges = $('wx-badges');
    if (badges) {
      badges.hidden = true;
      badges.textContent = '';
    }
  }

  function request(code) {
    var url = Wx.urlOf(code);
    if (typeof fetch !== 'function') {
      return Promise.reject(new Error('브라우저가 fetch 를 지원하지 않습니다'));
    }
    var options = { headers: { Accept: 'application/json' }, mode: 'cors', credentials: 'omit' };
    var timer = null;
    if (typeof AbortController === 'function') {
      var controller = new AbortController();
      options.signal = controller.signal;
      timer = setTimeout(function () {
        controller.abort();
      }, 12000);
    }
    return fetch(url, options)
      .then(function (response) {
        if (timer) clearTimeout(timer);
        if (!response || response.status >= 400) {
          throw new Error('관측소 응답 ' + (response ? response.status : '없음'));
        }
        return typeof response.json === 'function' ? response.json() : JSON.parse(response.text());
      })
      .catch(function (err) {
        if (timer) clearTimeout(timer);
        throw err;
      });
  }

  /* 공항을 고르면 날씨도 함께 갱신합니다. */
  function select(code, force) {
    var key = String(code || '').toUpperCase();
    if (!stationOf(key)) return;
    state.code = key;
    state.error = '';
    var cached = cachedOf(key);
    var fresh = cached && !force && (Date.now() - cached.at) < CACHE_MS;
    if (cached) {
      renderModel(cached.model, !fresh);
      if (fresh) return;
    } else {
      renderLoading(key);
    }
    var wanted = key;
    state.loading = true;
    request(key)
      .then(function (payload) {
        if (state.code !== wanted) return;
        var model = fromIem(payload, wanted, Date.now());
        if (!model.ok) throw new Error(model.error || '관측값을 해석하지 못했습니다');
        state.model = model;
        state.loading = false;
        saveCache(model);
        renderModel(model, false);
      })
      .catch(function (err) {
        if (state.code !== wanted) return;
        state.loading = false;
        state.error = (err && err.message) || '연결 오류';
        renderError(wanted);
      });
  }

  function airportFromUrl() {
    if (typeof location === 'undefined') return '';
    var match = /[?&]airport=([A-Za-z]{3})/.exec(String(location.search || ''));
    return match ? match[1].toUpperCase() : '';
  }

  function init() {
    if (typeof document === 'undefined') return;
    var root = $('wx');
    if (!root) return;
    var start = airportFromUrl();
    if (!stationOf(start)) {
      var active = document.querySelector('[data-airport].is-active');
      start = active ? String(active.getAttribute('data-airport') || '').toUpperCase() : 'ICN';
    }
    if (!stationOf(start)) start = 'ICN';
    select(start);

    /* 공항 탭·새로고침 버튼은 app.js 가 처리하므로, 날씨는 클릭만 엿봅니다. */
    document.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var button = target.closest('[data-airport]');
      if (button) {
        var code = String(button.getAttribute('data-airport') || '').toUpperCase();
        if (code && code !== state.code) select(code);
        return;
      }
      if (target.id === 'refresh-btn' || (target.closest && target.closest('#refresh-btn'))) {
        select(state.code || start, true);
      }
    }, false);
  }

  var WxUI = { init: init, select: select, render: renderModel, state: state };

  g.Wx = Wx;
  g.WxUI = WxUI;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
