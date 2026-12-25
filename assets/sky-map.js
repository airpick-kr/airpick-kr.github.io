/* =========================================================================
   에어픽(AirPick) — 하늘길 라이브 항로 지도
   -------------------------------------------------------------------------
   · 공공데이터포털(인천국제공항공사·한국공항공사) 운항정보의 출발·도착 시각과
     대권항로만으로 '지금 비행 중인 편'의 예상 위치를 계산해 그립니다.
     외부 실시간 위치(ADS-B) 서비스를 쓰지 않으므로 상업 사이트 이용 제한과 무관합니다.
   · 실제 기체 위치가 아니라 '출발·도착 시각 기반 예상 위치'입니다. 실제 위치는
     각 항공편의 Flightradar24 링크에서 확인하도록 안내합니다.
   · 이 파일은 좌표·시각 계산(순수 함수)과 SVG 그리기를 함께 담습니다.
     순수 함수는 DOM 없이 quickjs/Node 에서도 검증합니다(tests/sky-map.test.js).
   ========================================================================= */
(function (global) {
  'use strict';

  var R_EARTH_KM = 6371;
  var MIN_LON_SPAN = 44;      /* 지도 최소 경도 폭(도) — 국내선만 있어도 과하게 확대되지 않게 */
  var MAX_LON_SPAN = 360;
  var MAX_LAT_SPAN = 172;
  var SOON_HORIZON = 180;     /* '출발 예정'으로 지도에 올릴 시간(분) */
  var LANDED_KEEP_MIN = 20;   /* 착륙 후 지도에 잠시 남기는 시간(분) */
  var MAX_AIRBORNE = 48;      /* 지도에 그릴 비행 중 편 상한 (모바일 성능) */
  var MAX_SOON = 24;          /* 출발 예정 마커 상한 */
  var MAX_LANDED = 6;         /* 막 착륙한 편 상한 */
  var SOON_PER_AIRPORT = 10;  /* 공항 하나에 그릴 출발 예정 점 상한(나머지는 +N) */
  var STORAGE_MODE_KEY = 'airpick.sky.mode';

  /* ------------------------------------------------------------- 수학 도우미 */
  function toRad(deg) { return deg * Math.PI / 180; }
  function toDeg(rad) { return rad * 180 / Math.PI; }

  function clamp(value, min, max) {
    return value < min ? min : (value > max ? max : value);
  }

  function pad2(n) {
    n = Math.abs(Math.round(n));
    return (n < 10 ? '0' : '') + n;
  }

  /* 분 단위 시각 → 'HH:MM' */
  function clockOf(minutes) {
    if (typeof minutes !== 'number' || !isFinite(minutes)) return '';
    var m = Math.round(minutes);
    var day = Math.floor(m / 1440);
    var rest = m - day * 1440;
    return pad2(Math.floor(rest / 60)) + ':' + pad2(rest % 60);
  }

  /* 공항 코드 → {code, lat, lon} */
  function pointOf(code) {
    var key = String(code || '').toUpperCase();
    if (!key) return null;
    var table = global.SKY_AIRPORTS || {};
    var pair = table[key];
    if (!pair || pair.length < 2) return null;
    var lat = Number(pair[0]);
    var lon = Number(pair[1]);
    if (!isFinite(lat) || !isFinite(lon)) return null;
    return { code: key, lat: lat, lon: lon };
  }

  function hasPoint(code) {
    return !!pointOf(code);
  }

  /* 두 좌표([lat, lon]) 사이 대권 거리(km) */
  function haversineKm(a, b) {
    if (!a || !b) return 0;
    var lat1 = toRad(a[0]);
    var lat2 = toRad(b[0]);
    var dLat = lat2 - lat1;
    var dLon = toRad(b[1] - a[1]);
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R_EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  /* 출발점에서 목적지로 가는 방위각(도, 0=북) */
  function bearingDeg(a, b) {
    if (!a || !b) return 0;
    var lat1 = toRad(a[0]);
    var lat2 = toRad(b[0]);
    var dLon = toRad(b[1] - a[1]);
    var y = Math.sin(dLon) * Math.cos(lat2);
    var x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }

  /* 대권항로 위 t(0~1) 지점 — 구면 선형 보간 */
  function interpolate(a, b, t) {
    if (!a || !b) return null;
    var f = clamp(typeof t === 'number' ? t : 0, 0, 1);
    var lat1 = toRad(a[0]);
    var lon1 = toRad(a[1]);
    var lat2 = toRad(b[0]);
    var lon2 = toRad(b[1]);
    var sLat = Math.sin((lat2 - lat1) / 2);
    var sLon = Math.sin((lon2 - lon1) / 2);
    var d = 2 * Math.asin(Math.min(1, Math.sqrt(sLat * sLat + Math.cos(lat1) * Math.cos(lat2) * sLon * sLon)));
    if (!d) return [a[0], a[1]];
    var A = Math.sin((1 - f) * d) / Math.sin(d);
    var B = Math.sin(f * d) / Math.sin(d);
    var x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
    var y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
    var z = A * Math.sin(lat1) + B * Math.sin(lat2);
    return [toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))), toDeg(Math.atan2(y, x))];
  }

  /* 노선 거리 → 예상 비행시간(분). 순항 속도에 이착륙·지상 이동 여유를 더한 근사값입니다. */
  function durationMinutes(km) {
    var d = Math.max(0, Number(km) || 0);
    if (d < 700) return Math.round(d / 560 * 60 + 18);
    if (d < 1600) return Math.round(d / 720 * 60 + 26);
    return Math.round(d / 850 * 60 + 30);
  }

  /* Flightradar24 링크 — 편명은 소문자로 (KE081 → ke081) */
  function fr24Url(flightNo, kind) {
    var code = String(flightNo || '').replace(/[^0-9A-Za-z]/g, '').toLowerCase();
    if (!code) return 'https://www.flightradar24.com/';
    if (kind === 'data') return 'https://www.flightradar24.com/data/flights/' + code;
    return 'https://www.flightradar24.com/' + code;
  }

  /* 경도를 기준 경도 근처의 '연속된' 값으로 폅니다(±180° 되접힘 제거). */
  function unwrapLon(lon, ref) {
    var reference = typeof ref === 'number' && isFinite(ref) ? ref : 0;
    var delta = lon - reference;
    delta = ((delta % 360) + 540) % 360 - 180;
    return reference + delta;
  }

  /* now - base 를 ±720분 범위로 접어 돌려줍니다(자정 넘김 보정). */
  function deltaMinutes(now, base) {
    if (typeof now !== 'number' || typeof base !== 'number') return 0;
    var diff = now - base;
    return ((diff + 720) % 1440 + 1440) % 1440 - 720;
  }

  /* ------------------------------------------------------- 운항편 → 항로 계획 */
  function baseMinutesOf(flight) {
    if (!flight) return null;
    var base = typeof flight.effectiveMinutes === 'number' ? flight.effectiveMinutes : flight.scheduledMinutes;
    return typeof base === 'number' && isFinite(base) ? base : null;
  }

  /* 항공편 한 건의 출발·도착 시각, 대권항로, 현재 예상 위치를 계산합니다. */
  function planOf(flight, opts) {
    opts = opts || {};
    if (!flight || flight.status === 'canceled') return null;

    var home = pointOf(opts.airport || flight.airport);
    var other = pointOf(flight.cityCode);
    if (!home || !other || home.code === other.code) return null;

    var direction = flight.direction === 'arr' ? 'arr' : 'dep';
    var from = direction === 'dep' ? home : other;
    var to = direction === 'dep' ? other : home;

    var km = haversineKm([from.lat, from.lon], [to.lat, to.lon]);
    var minutes = durationMinutes(km);

    var base = baseMinutesOf(flight);
    if (base === null) return null;

    var depMinutes = direction === 'dep' ? base : base - minutes;
    var arrMinutes = depMinutes + minutes;
    var now = typeof opts.nowMinutes === 'number' ? opts.nowMinutes : 0;
    var rel = deltaMinutes(now, depMinutes);

    var phase = rel < 0 ? 'upcoming' : (rel <= minutes ? 'airborne' : 'landed');
    var progress = phase === 'upcoming' ? 0 : (phase === 'airborne' ? clamp(rel / minutes, 0, 1) : 1);

    var start = [from.lat, from.lon];
    var end = [to.lat, to.lon];
    var position = interpolate(start, end, progress);
    var ahead = interpolate(start, end, clamp(progress + 0.01, 0, 1));

    return {
      id: flight.id || (from.code + '-' + to.code + '-' + flight.flightNo),
      flight: flight,
      flightNo: flight.flightNo,
      airlineName: flight.airlineName || flight.airlineCode || '',
      direction: direction,
      from: from,
      to: to,
      km: km,
      minutes: minutes,
      depMinutes: depMinutes,
      arrMinutes: arrMinutes,
      phase: phase,
      progress: progress,
      remaining: Math.max(0, Math.round(arrMinutes - (phase === 'upcoming' ? depMinutes : now))),
      position: { lat: position[0], lon: position[1] },
      heading: bearingDeg(position, ahead),
      rel: rel
    };
  }

  /* 여러 운항편 → 지도에 올릴 계획 목록 (비행 중 + 곧 출발 + 막 착륙) */
  function plansOf(flights, opts) {
    opts = opts || {};
    var now = typeof opts.nowMinutes === 'number' ? opts.nowMinutes : 0;
    var horizon = typeof opts.horizon === 'number' ? opts.horizon : SOON_HORIZON;
    var soon = opts.soon !== false;
    var list = [];
    var skipped = [];
    var seen = {};
    var source = flights || [];
    var present = {};

    /* 공동운항(코드셰어) 중복 편은 실제 운항편 하나만 지도에 올립니다. */
    function codeOf(value) {
      return String(value || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    }
    for (var p = 0; p < source.length; p++) {
      if (source[p] && source[p].flightNo) present[codeOf(source[p].flightNo)] = true;
    }

    for (var i = 0; i < source.length; i++) {
      var flight = source[i];
      if (!flight || flight.status === 'canceled') continue;
      if (flight.codeshare && flight.masterFlightNo && present[codeOf(flight.masterFlightNo)]) continue;
      var plan = planOf(flight, { airport: opts.airport, nowMinutes: now });
      if (!plan) {
        /* 좌표를 모르는 취항지는 지금 화면에 보일 편일 때만 '표시 못 함'으로 셉니다. */
        var base = baseMinutesOf(flight);
        if (base !== null) {
          var rel = deltaMinutes(now, base);
          if (rel >= -horizon && rel <= 240) skipped.push(flight);
        }
        continue;
      }
      if (seen[plan.id]) continue;
      seen[plan.id] = true;
      if (plan.phase === 'landed' && plan.rel - plan.minutes > LANDED_KEEP_MIN) continue;
      if (plan.phase === 'upcoming') {
        if (!soon) continue;
        if (-plan.rel > horizon) continue;
      }
      list.push(plan);
    }

    list.sort(function (a, b) {
      var rankA = a.phase === 'airborne' ? 0 : 1;
      var rankB = b.phase === 'airborne' ? 0 : 1;
      if (rankA !== rankB) return rankA - rankB;
      if (a.phase === 'airborne') return b.progress - a.progress;
      return a.rel - b.rel;
    });

    /* 비행 중·출발 예정·막 착륙을 각각 상한까지만 그립니다(출발 예정이 밀리지 않게). */
    var air = [];
    var soonList = [];
    var landed = [];
    for (var j = 0; j < list.length; j++) {
      if (list[j].phase === 'airborne') air.push(list[j]);
      else if (list[j].phase === 'upcoming') soonList.push(list[j]);
      else landed.push(list[j]);
    }
    return {
      plans: air.slice(0, MAX_AIRBORNE).concat(landed.slice(0, MAX_LANDED)).concat(soonList.slice(0, MAX_SOON)),
      skipped: skipped,
      counts: { airborne: air.length, soon: soonList.length, landed: landed.length }
    };
  }

  function summaryOf(plans, skipped) {
    var flying = 0;
    var soon = 0;
    var landed = 0;
    for (var i = 0; i < (plans || []).length; i++) {
      if (plans[i].phase === 'airborne') flying++;
      else if (plans[i].phase === 'upcoming') soon++;
      else landed++;
    }
    return {
      flying: flying,
      soon: soon,
      landed: landed,
      skipped: (skipped || []).length,
      total: flying + soon
    };
  }

  /* ------------------------------------------------------------ 투영·화면 맞춤 */
  function num(value) {
    return isFinite(value) ? value : 0;
  }

  /* 점 목록([lat, lon(연속)])에 맞춘 등장방형(plate carrée) 화면 창을 계산합니다. */
  function fitView(points, width, height) {
    var w = Math.max(1, Number(width) || 360);
    var h = Math.max(1, Number(height) || 200);
    var minLat = 90;
    var maxLat = -90;
    var minLon = Infinity;
    var maxLon = -Infinity;
    var count = 0;
    for (var i = 0; i < (points || []).length; i++) {
      var p = points[i];
      if (!p) continue;
      var lat = Number(p[0]);
      var lon = Number(p[1]);
      if (!isFinite(lat) || !isFinite(lon)) continue;
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      count++;
    }
    if (!count) {
      minLat = 22; maxLat = 48; minLon = 100; maxLon = 145;
    }

    var spanLon = num(maxLon - minLon);
    var spanLat = num(maxLat - minLat);
    var needLon = spanLon + Math.max(2.5, spanLon * 0.10) * 2;
    var needLat = spanLat + Math.max(2.5, spanLat * 0.14) * 2;

    /* 1도가 가로·세로 같은 픽셀이 되도록 경도 폭을 화면 비율에 맞춥니다.
       다만 좁은 화면에서 위도 폭이 지나치게 벌어지면 지도가 비어 보이므로,
       세로를 가로보다 최대 1.6배까지만 늘려(살짝 압축 투영) 내용을 채웁니다. */
    var lonSpan = Math.min(MAX_LON_SPAN, Math.max(MIN_LON_SPAN, needLon, needLat * w / h));
    var aspectLat = lonSpan * h / w;
    var latSpan = aspectLat <= needLat
      ? needLat
      : Math.max(needLat, Math.min(aspectLat, Math.max(needLat * 1.55, aspectLat / 1.6)));
    if (latSpan > MAX_LAT_SPAN) latSpan = MAX_LAT_SPAN;

    var lon0 = (minLon + maxLon) / 2 - lonSpan / 2;
    var lat0 = (minLat + maxLat) / 2 - latSpan / 2;
    if (lat0 + latSpan > 89) lat0 = 89 - latSpan;
    if (lat0 < -78) lat0 = -78;

    return {
      lon0: lon0,
      lonSpan: lonSpan,
      lat0: lat0,
      latSpan: latSpan,
      lon1: lon0 + lonSpan,
      lat1: lat0 + latSpan,
      w: w,
      h: h
    };
  }

  /* lat/lon → 화면 픽셀 */
  function project(lat, lon, view) {
    return {
      x: (lon - view.lon0) / view.lonSpan * view.w,
      y: (view.lat0 + view.latSpan - lat) / view.latSpan * view.h
    };
  }

  /* 한 항로의 화면 좌표 배열 — 모든 경도를 refLon(출발 공항 경도) 기준으로 펴서 잇습니다. */
  function routeScreen(plan, view, steps, refLon) {
    var n = Math.max(8, Math.min(96, steps || Math.round(plan.km / 110)));
    var reference = typeof refLon === 'number' ? refLon : plan.from.lon;
    var start = [plan.from.lat, plan.from.lon];
    var end = [plan.to.lat, plan.to.lon];
    var out = [];
    for (var i = 0; i <= n; i++) {
      var p = interpolate(start, end, i / n);
      out.push(project(p[0], unwrapLon(p[1], reference), view));
    }
    return out;
  }

  /* --------------------------------------------------------------- 육지 윤곽 */
  var landCache = null;

  function landRings() {
    if (landCache) return landCache;
    var rings = [];
    var raw = global.SKY_LAND;
    if (typeof raw === 'string' && raw) {
      var groups = raw.split('|');
      for (var i = 0; i < groups.length; i++) {
        var tokens = groups[i].split(' ');
        var ring = [];
        var minLon = Infinity;
        var maxLon = -Infinity;
        var minLat = Infinity;
        var maxLat = -Infinity;
        for (var j = 0; j < tokens.length; j++) {
          var parts = tokens[j].split(',');
          if (parts.length !== 2) continue;
          var lon = parseFloat(parts[0]);
          var lat = parseFloat(parts[1]);
          if (!isFinite(lon) || !isFinite(lat)) continue;
          ring.push(lon, lat);
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }
        if (ring.length >= 6) {
          rings.push({ points: ring, minLon: minLon, maxLon: maxLon, minLat: minLat, maxLat: maxLat });
        }
      }
    }
    landCache = rings;
    return rings;
  }

  function landPathOf(view) {
    var rings = landRings();
    var out = [];
    for (var i = 0; i < rings.length; i++) {
      var ring = rings[i];
      if (ring.maxLat < view.lat0 || ring.minLat > view.lat1) continue;
      /* 화면 창에 들어오는 위치(±360°)로 육지를 옮겨 그립니다. */
      for (var k = -1; k <= 1; k++) {
        var shift = k * 360;
        if (ring.maxLon + shift < view.lon0 || ring.minLon + shift > view.lon1) continue;
        var d = [];
        for (var j = 0; j < ring.points.length; j += 2) {
          var p = project(ring.points[j + 1], ring.points[j] + shift, view);
          d.push((j ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1));
        }
        out.push(d.join('') + 'Z');
      }
    }
    return out.join('');
  }

  function graticulePathOf(view) {
    var out = [];
    var lonStep = view.lonSpan > 180 ? 30 : (view.lonSpan > 90 ? 15 : 5);
    var lon = Math.ceil(view.lon0 / lonStep) * lonStep;
    for (; lon <= view.lon1; lon += lonStep) {
      var x = (lon - view.lon0) / view.lonSpan * view.w;
      out.push('M' + x.toFixed(1) + ' 0L' + x.toFixed(1) + ' ' + view.h);
    }
    var latStep = view.latSpan > 120 ? 30 : (view.latSpan > 45 ? 10 : 5);
    var lat = Math.ceil(view.lat0 / latStep) * latStep;
    for (; lat <= view.lat1; lat += latStep) {
      var y = (view.lat1 - lat) / view.latSpan * view.h;
      out.push('M0 ' + y.toFixed(1) + 'L' + view.w + ' ' + y.toFixed(1));
    }
    return out.join('');
  }

  /* ------------------------------------------------------------------ 화면 */
  var ui = {
    flights: [],
    opts: null,
    plans: [],
    skipped: [],
    view: null,
    selected: null,
    mode: 'all',
    modeLoaded: false,
    timer: 0,
    bound: false,
    lastFlights: null,
    lastKey: '',
    lastDraw: 0
  };

  /* 지도는 운항표(±3시간)보다 넓은 구간을 따로 받아 '비행 중' 편을 확보합니다.
     운항표 목록은 그대로 두고, 지도용 조회는 공항·방향이 바뀔 때와 5분마다만 합니다. */
  var skyFetch = {
    airport: '',
    direction: '',
    at: 0,
    flights: [],
    loading: false
  };
  var SKY_LOOKBACK_MIN = 720;   /* 지난 12시간 출발편까지 */
  var SKY_AHEAD_MIN = 180;      /* 앞으로 3시간 출발편까지 */
  var SKY_REFRESH_MS = 300000;

  function storageGet(key) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) return localStorage.getItem(key);
    } catch (e) { /* 사생활 보호 모드 */ }
    return null;
  }

  function storageSet(key, value) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem(key, value);
    } catch (e) { /* 저장 실패 무시 */ }
  }

  function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function stageElement() {
    if (typeof document === 'undefined') return null;
    return document.getElementById('sky-stage');
  }

  function svgElement() {
    if (typeof document === 'undefined') return null;
    return document.getElementById('sky-svg');
  }

  function stageSize(stage) {
    var rect = stage && stage.getBoundingClientRect ? stage.getBoundingClientRect() : null;
    var w = rect && rect.width ? rect.width : (stage && stage.clientWidth) || 720;
    var h = rect && rect.height ? rect.height : (stage && stage.clientHeight) || 330;
    return { w: Math.max(240, Math.round(w)), h: Math.max(170, Math.round(h)) };
  }

  function phaseLabel(plan) {
    if (!plan) return '';
    if (plan.phase === 'airborne') {
      return '비행 중 · 도착까지 ' + Math.max(0, Math.round(plan.minutes - plan.rel)) + '분';
    }
    if (plan.phase === 'upcoming') return '출발 ' + Math.max(0, Math.round(-plan.rel)) + '분 전';
    return '도착';
  }

  function selectedPlan() {
    if (!ui.selected) return null;
    for (var i = 0; i < ui.plans.length; i++) {
      if (ui.plans[i].id === ui.selected) return ui.plans[i];
    }
    return null;
  }

  function markerPointOf(plan, view, refLon) {
    if (!plan) return null;
    if (plan.phase === 'airborne') {
      return project(plan.position.lat, unwrapLon(plan.position.lon, refLon), view);
    }
    var from = plan.from;
    return project(from.lat, unwrapLon(from.lon, refLon), view);
  }

  function draw() {
    var stage = stageElement();
    var svg = svgElement();
    if (!stage || !svg) return;

    var opts = ui.opts || {};
    var list = flightsForMap(opts.airport, opts.direction);
    var result = plansOf(list, {
      airport: opts.airport,
      nowMinutes: typeof opts.nowMinutes === 'number' ? opts.nowMinutes : 0,
      soon: ui.mode !== 'flying'
    });
    ui.plans = result.plans;
    ui.skipped = result.skipped;
    ui.counts = result.counts || null;

    var size = stageSize(stage);
    var home = pointOf(opts.airport);
    var refLon = home ? home.lon : 127;
    var points = [];
    if (home) points.push([home.lat, home.lon]);

    var prepared = [];
    for (var i = 0; i < ui.plans.length; i++) {
      var plan = ui.plans[i];
      var steps = Math.max(8, Math.min(48, Math.round(plan.km / 250)));
      var start = [plan.from.lat, plan.from.lon];
      var end = [plan.to.lat, plan.to.lon];
      for (var s = 0; s <= steps; s++) {
        var pt = interpolate(start, end, s / steps);
        points.push([pt[0], unwrapLon(pt[1], refLon)]);
      }
      prepared.push({ plan: plan, steps: steps });
    }

    var view = fitView(points, size.w, size.h);
    ui.view = view;
    svg.setAttribute('viewBox', '0 0 ' + size.w + ' ' + size.h);
    svg.setAttribute('width', size.w);
    svg.setAttribute('height', size.h);

    var selectedId = ui.selected;
    var routeParts = [];
    var airportPoints = {};
    var soonCount = {};
    var soonExtra = {};
    var items = [];

    /* 1) 항로·마커 좌표 계산 ------------------------------------------------ */
    for (var r = 0; r < prepared.length; r++) {
      var item = prepared[r];
      var pl = item.plan;
      var isSel = pl.id === selectedId;
      var pts = routeScreen(pl, view, item.steps, refLon);
      var d = '';
      for (var q = 0; q < pts.length; q++) {
        d += (q ? 'L' : 'M') + pts[q].x.toFixed(1) + ' ' + pts[q].y.toFixed(1);
      }
      routeParts.push('<path class="sky-route ' + (pl.phase === 'airborne' ? 'is-air' : 'is-soon') +
        (isSel ? ' is-sel' : '') + '" data-sky-route="' + escapeHtml(pl.id) + '" d="' + d + '"></path>');

      airportPoints[pl.from.code] = project(pl.from.lat, unwrapLon(pl.from.lon, refLon), view);
      airportPoints[pl.to.code] = project(pl.to.lat, unwrapLon(pl.to.lon, refLon), view);

      var pos = markerPointOf(pl, view, refLon);
      if (!pos) continue;
      if (pl.phase === 'upcoming') {
        var idx = soonCount[pl.from.code] || 0;
        soonCount[pl.from.code] = idx + 1;
        if (idx >= SOON_PER_AIRPORT) {
          soonExtra[pl.from.code] = (soonExtra[pl.from.code] || 0) + 1;
          continue;
        }
        var ring = Math.floor(idx / 5);
        var slot = idx % 5;
        var ang = Math.PI * 1.5 + slot * (Math.PI * 2 / 5);
        var rad = 11 + ring * 8;
        pos = { x: pos.x + Math.cos(ang) * rad, y: pos.y + Math.sin(ang) * rad };
      }
      items.push({ plan: pl, x: pos.x, y: pos.y, selected: isSel, order: items.length });
    }

    /* 2) 라벨 자리 배치 — 마커·다른 라벨과 겹치면 다음 자리로 밀거나 생략 ---- */
    var occupied = [];
    function overlap(box) {
      for (var o = 0; o < occupied.length; o++) {
        var other = occupied[o];
        if (box.x < other.x + other.w && box.x + box.w > other.x &&
            box.y < other.y + other.h && box.y + box.h > other.y) return true;
      }
      return false;
    }
    function placeLabel(text, x, y) {
      var w = 5 + text.length * 5.8;
      var h = 11;
      var tries = [
        [x + 9, y - 5.5], [x + 9, y + 10], [x - w - 9, y - 5.5], [x - w - 9, y + 10],
        [x + 9, y - 17], [x - w - 9, y - 17]
      ];
      for (var t = 0; t < tries.length; t++) {
        var box = { x: tries[t][0], y: tries[t][1], w: w, h: h };
        if (box.x < 2 || box.y < 2 || box.x + w > view.w - 2 || box.y + h > view.h - 2) continue;
        if (overlap(box)) continue;
        occupied.push(box);
        return { x: box.x, y: box.y + h - 2.5 };
      }
      return null;
    }

    for (var m = 0; m < items.length; m++) {
      occupied.push({ x: items[m].x - 6, y: items[m].y - 6, w: 12, h: 12 });
    }

    var labelBudget = Math.max(6, Math.min(26, Math.round(view.w / 34)));
    var labelUsed = 0;

    /* 비행기 편명 라벨을 먼저 — 고른 편, 오래 날아온 편 순서로 */
    var ordered = items.slice().sort(function (p, q) {
      if (p.plan.phase !== q.plan.phase) return p.plan.phase === 'airborne' ? -1 : 1;
      if (p.plan.phase === 'airborne') return q.plan.progress - p.plan.progress;
      return p.plan.rel - q.plan.rel;
    });
    if (selectedId) {
      for (var z = 0; z < ordered.length; z++) {
        if (ordered[z].plan.id === selectedId) {
          var pick = ordered.splice(z, 1)[0];
          ordered.unshift(pick);
          break;
        }
      }
    }

    /* 다른 마커와 붙어 있는 편은 편명을 생략해 지도를 깔끔하게 유지합니다. */
    function crowded(item) {
      for (var c = 0; c < items.length; c++) {
        if (items[c].order === item.order) continue;
        var dx = items[c].x - item.x;
        var dy = items[c].y - item.y;
        if (dx * dx + dy * dy < 17 * 17) return true;
      }
      return false;
    }

    var planeLabels = {};
    for (var n = 0; n < ordered.length; n++) {
      var one = ordered[n];
      if (one.plan.phase !== 'airborne' && one.plan.phase !== 'landed') continue;
      if (one.plan.id !== selectedId && labelUsed >= labelBudget) continue;
      if (one.plan.id !== selectedId && crowded(one)) continue;
      var placed = placeLabel(one.plan.flightNo, one.x, one.y);
      if (placed) {
        planeLabels[one.plan.id] = placed;
        labelUsed++;
      }
    }

    /* 공항 점·이름 — 남은 자리에만 */
    var airportParts = [];
    var airportCodes = Object.keys(airportPoints);
    airportCodes.sort(function (a, b) {
      var homeA = home && a === home.code ? 0 : 1;
      var homeB = home && b === home.code ? 0 : 1;
      return homeA - homeB;
    });
    for (var a = 0; a < airportCodes.length; a++) {
      var code = airportCodes[a];
      var ap = airportPoints[code];
      if (!ap || !isFinite(ap.x) || !isFinite(ap.y)) continue;
      if (ap.x < -16 || ap.x > view.w + 16 || ap.y < -16 || ap.y > view.h + 16) continue;
      var isHome = home && code === home.code;
      var label = (isHome || labelUsed < labelBudget) ? placeLabel(code, ap.x, ap.y) : null;
      if (label) labelUsed++;
      airportParts.push(
        '<g class="sky-ap' + (isHome ? ' is-home' : '') + '">' +
          '<circle class="sky-ap__dot" cx="' + ap.x.toFixed(1) + '" cy="' + ap.y.toFixed(1) + '" r="' + (isHome ? 3.4 : 2.2) + '"></circle>' +
          (label ? '<text class="sky-ap__label" x="' + label.x.toFixed(1) + '" y="' + label.y.toFixed(1) + '">' + escapeHtml(code) + '</text>' : '') +
        '</g>'
      );
    }

    /* 3) 마커 문자열 -------------------------------------------------------- */
    var planeParts = [];
    var soonParts = [];
    for (var k = 0; k < ordered.length; k++) {
      var it = ordered[k];
      var plan2 = it.plan;
      var sel = plan2.id === selectedId;
      var lbl = planeLabels[plan2.id] || null;
      if (plan2.phase === 'airborne' || plan2.phase === 'landed') {
        planeParts.push(
          '<g class="sky-plane' + (sel ? ' is-sel' : '') + (plan2.phase === 'landed' ? ' is-landed' : '') +
            '" data-sky-flight="' + escapeHtml(plan2.id) + '" transform="translate(' + it.x.toFixed(1) + ' ' + it.y.toFixed(1) + ')"' +
            ' tabindex="0" role="button" aria-label="' + escapeHtml(plan2.flightNo + ' ' + (plan2.flight.city || plan2.to.code) + ' ' + phaseLabel(plan2)) + '">' +
            '<circle class="sky-hit" r="12"></circle>' +
            '<circle class="sky-plane__halo" r="11"></circle>' +
            '<path class="sky-plane__body" d="M0 -7 L5 5.6 L0 2.9 L-5 5.6 Z" transform="rotate(' + plan2.heading.toFixed(1) + ')"></path>' +
            (lbl ? '<text class="sky-plane__label" x="' + lbl.x.toFixed(1) + '" y="' + lbl.y.toFixed(1) + '">' + escapeHtml(plan2.flightNo) + '</text>' : '') +
            '<title>' + escapeHtml(plan2.flightNo + ' · ' + (plan2.flight.city || plan2.to.code) + ' · ' + phaseLabel(plan2)) + '</title>' +
          '</g>'
        );
      } else {
        soonParts.push(
          '<g class="sky-soon' + (sel ? ' is-sel' : '') + '" data-sky-flight="' + escapeHtml(plan2.id) + '"' +
            ' transform="translate(' + it.x.toFixed(1) + ' ' + it.y.toFixed(1) + ')" tabindex="0" role="button"' +
            ' aria-label="' + escapeHtml(plan2.flightNo + ' ' + (plan2.flight.city || plan2.to.code) + ' 출발 예정') + '">' +
            '<circle class="sky-hit" r="12"></circle>' +
            '<circle r="3.2"></circle>' +
            '<title>' + escapeHtml(plan2.flightNo + ' · ' + phaseLabel(plan2)) + '</title>' +
          '</g>'
        );
      }
    }

    Object.keys(soonExtra).forEach(function (code) {
      var ap = airportPoints[code];
      if (!ap) return;
      soonParts.push('<text class="sky-more" x="' + (ap.x + 12).toFixed(1) + '" y="' + (ap.y + 18).toFixed(1) + '">+' +
        soonExtra[code] + '</text>');
    });

    svg.innerHTML =
      '<path class="sky-land" d="' + landPathOf(view) + '"></path>' +
      '<path class="sky-grid" d="' + graticulePathOf(view) + '"></path>' +
      '<g class="sky-routes">' + routeParts.join('') + '</g>' +
      '<g class="sky-soons">' + soonParts.join('') + '</g>' +
      '<g class="sky-aps">' + airportParts.join('') + '</g>' +
      '<g class="sky-planes">' + planeParts.join('') + '</g>';

    var sum = summaryOf(ui.plans, ui.skipped);
    var counts = ui.counts || { airborne: sum.flying, soon: sum.soon };
    var status = document.getElementById('sky-status');
    if (status) {
      var bits = ['지금 비행 중 <b>' + counts.airborne + '</b>편'];
      if (ui.mode !== 'flying') bits.push('출발 예정 <b>' + counts.soon + '</b>편');
      if (counts.airborne > sum.flying) bits.push('지도에는 <b>' + sum.flying + '</b>편만 표시');
      if (sum.skipped) bits.push('좌표를 몰라 표시하지 못한 <b>' + sum.skipped + '</b>편');
      status.innerHTML = bits.join(' · ');
    }
    var empty = document.getElementById('sky-empty');
    if (empty) empty.hidden = ui.plans.length > 0;

    if (ui.selected && !selectedPlan()) {
      ui.selected = null;
      hidePopup();
    } else if (ui.selected) {
      openPopup(selectedPlan(), true);
    }
  }

  /* --------------------------------------------------------------- 팝업 카드 */
  function popupHtml(plan) {
    if (!plan) return '';
    var f = plan.flight || {};
    var rows = [];
    rows.push('<div class="skypop__head">' +
      '<span class="skypop__no">' + escapeHtml(plan.flightNo) + '</span>' +
      (f.demo ? '<span class="skypop__demo">샘플</span>' : '') +
      '<span class="skypop__air">' + escapeHtml(plan.airlineName) + '</span>' +
      '<button type="button" class="skypop__close" data-sky-close aria-label="닫기">✕</button>' +
    '</div>');
    rows.push('<p class="skypop__route">' + escapeHtml(plan.from.code) + ' → ' + escapeHtml(plan.to.code) +
      (f.city ? ' · ' + escapeHtml(f.city) : '') + '</p>');
    rows.push('<p class="skypop__time">출발 <b>' + clockOf(plan.depMinutes) + '</b> · 도착 <b>' + clockOf(plan.arrMinutes) + '</b>' +
      (f.terminalShort ? ' · ' + escapeHtml(f.terminalShort) : '') +
      (f.gate ? ' · 게이트 ' + escapeHtml(f.gate) : '') + '</p>');
    rows.push('<p class="skypop__phase">' + escapeHtml(phaseLabel(plan)) +
      ' <span class="skypop__pct">항로 ' + Math.round(plan.progress * 100) + '%</span></p>');
    if (f.stops && f.stops.length) {
      rows.push('<p class="skypop__note">경유 ' +
        escapeHtml(f.stops.map(function (s) { return s.name || s.code; }).join('·')) +
        ' 편은 직선 항로로 표시합니다.</p>');
    }
    rows.push('<div class="skypop__acts">' +
      '<a class="skypop__fr24" href="' + escapeHtml(fr24Url(plan.flightNo)) + '" target="_blank" rel="noopener">' +
        'Flightradar24 실시간 위치 ↗</a>' +
      '<a class="skypop__fr24 skypop__fr24--sub" href="' + escapeHtml(fr24Url(plan.flightNo, 'data')) + '" target="_blank" rel="noopener">' +
        '운항 기록·기재 정보</a>' +
      '<button type="button" class="ghost skypop__board" data-sky-board="' + escapeHtml(plan.flightNo) + '">운항표에서 보기</button>' +
    '</div>');
    rows.push('<p class="skypop__foot">지도 위치는 출발·도착 시각으로 계산한 예상값입니다. 실제 기체 위치는 Flightradar24에서 확인하세요.</p>');
    return rows.join('');
  }

  function hidePopup() {
    if (typeof document === 'undefined') return;
    var pop = document.getElementById('sky-pop');
    if (pop) {
      pop.hidden = true;
      pop.innerHTML = '';
    }
    var svg = svgElement();
    if (svg) {
      Array.prototype.forEach.call(svg.querySelectorAll('.is-sel'), function (el) {
        el.classList.remove('is-sel');
      });
    }
  }

  function openPopup(plan, keepSel) {
    if (!plan || typeof document === 'undefined') return;
    var pop = document.getElementById('sky-pop');
    var stage = stageElement();
    if (!pop || !stage || !ui.view) return;
    var size = stageSize(stage);
    var home = pointOf((ui.opts || {}).airport);
    var refLon = home ? home.lon : 127;
    var pos = markerPointOf(plan, ui.view, refLon);

    pop.hidden = false;
    pop.innerHTML = popupHtml(plan);
    var width = Math.min(274, Math.max(206, size.w - 20));
    pop.style.width = width + 'px';
    var left = clamp((pos ? pos.x : size.w / 2) + 12, 8, Math.max(8, size.w - width - 8));
    var top = clamp((pos ? pos.y : size.h / 2) - 26, 8, Math.max(8, size.h - 168));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';

    if (!keepSel) {
      var svg = svgElement();
      if (svg) {
        Array.prototype.forEach.call(svg.querySelectorAll('.is-sel'), function (el) {
          el.classList.remove('is-sel');
        });
        var nodes = svg.querySelectorAll('[data-sky-flight]');
        for (var i = 0; i < nodes.length; i++) {
          if (nodes[i].getAttribute('data-sky-flight') === plan.id) nodes[i].classList.add('is-sel');
        }
      }
    }
  }

  function select(id) {
    ui.selected = id || null;
    var plan = selectedPlan();
    if (!plan) {
      hidePopup();
      return;
    }
    openPopup(plan, false);
  }

  function focusBoard(flightNo) {
    if (typeof document === 'undefined' || !flightNo) return;
    try {
      document.dispatchEvent(new CustomEvent('airpick:focus-flight', { detail: { flightNo: flightNo } }));
    } catch (e) { /* CustomEvent 미지원 환경 */ }
  }

  /* --------------------------------------------------------------- 이벤트 */
  function bind() {
    if (ui.bound || typeof document === 'undefined') return;
    ui.bound = true;

    var stage = stageElement();
    if (stage) {
      stage.addEventListener('click', function (event) {
        var target = event.target;
        if (!target || !target.closest) return;
        var close = target.closest('[data-sky-close]');
        if (close) {
          ui.selected = null;
          hidePopup();
          return;
        }
        var board = target.closest('[data-sky-board]');
        if (board) {
          focusBoard(board.getAttribute('data-sky-board'));
          return;
        }
        var marker = target.closest('[data-sky-flight]');
        if (marker) {
          var id = marker.getAttribute('data-sky-flight');
          if (ui.selected === id) {
            ui.selected = null;
            hidePopup();
          } else {
            select(id);
          }
          return;
        }
        var route = target.closest('[data-sky-route]');
        if (route) select(route.getAttribute('data-sky-route'));
      });

      stage.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        var marker = event.target.closest ? event.target.closest('[data-sky-flight]') : null;
        if (!marker) return;
        event.preventDefault();
        select(marker.getAttribute('data-sky-flight'));
      });

      window.addEventListener('resize', function () { draw(); });
      if (typeof ResizeObserver !== 'undefined') {
        try {
          new ResizeObserver(function () { draw(); }).observe(stage);
        } catch (e) { /* 무시 */ }
      }
    }

    var chips = document.getElementById('sky-modes');
    if (chips) {
      chips.addEventListener('click', function (event) {
        var btn = event.target.closest ? event.target.closest('[data-sky-mode]') : null;
        if (!btn) return;
        setMode(btn.getAttribute('data-sky-mode'));
      });
    }
    applyModeChips();
  }

  function setMode(mode) {
    ui.mode = mode === 'flying' ? 'flying' : 'all';
    ui.modeLoaded = true;
    storageSet(STORAGE_MODE_KEY, ui.mode);
    applyModeChips();
    draw();
  }

  function applyModeChips() {
    if (typeof document === 'undefined') return;
    var chips = document.getElementById('sky-modes');
    if (!chips) return;
    Array.prototype.forEach.call(chips.querySelectorAll('[data-sky-mode]'), function (btn) {
      var on = btn.getAttribute('data-sky-mode') === ui.mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }

  function proxyConfigured() {
    var cfg = global.CONFIG || {};
    return typeof cfg.PROXY_URL === 'string' && cfg.PROXY_URL.indexOf('http') === 0;
  }

  function mapRequestUrl(airport, direction, when) {
    var cfg = global.CONFIG || {};
    var API = global.FlightAPI;
    if (!API || !API.buildUpstreamRequest || !API.buildProxyQuery) return '';
    var proxy = String(cfg.PROXY_URL || '').replace(/\?+$/, '');
    if (!proxy) return '';
    var now = when ? new Date(when) : new Date();
    var plan = API.buildUpstreamRequest({
      airport: airport,
      direction: direction,
      now: now,
      cfg: {
        WINDOW_BEFORE_MIN: SKY_LOOKBACK_MIN,
        WINDOW_AFTER_MIN: SKY_AHEAD_MIN,
        KAC_MODE: cfg.KAC_MODE
      }
    });
    var from = (plan.params && (plan.params.from_time || plan.params.schStTime)) || '0000';
    var to = (plan.params && (plan.params.to_time || plan.params.schEdTime)) || '2400';
    var query = API.buildProxyQuery({
      airport: airport, dir: direction, from: from, to: to, date: API.kstDate(now)
    });
    return proxy + (proxy.indexOf('?') === -1 ? '?' : '&') + query;
  }

  function requestSkyFlights(airport, direction) {
    if (skyFetch.loading) return;
    var url = mapRequestUrl(airport, direction);
    if (!url || typeof fetch !== 'function') return;
    skyFetch.loading = true;
    skyFetch.airport = airport;
    skyFetch.direction = direction;
    skyFetch.at = typeof Date !== 'undefined' ? Date.now() : 0;
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = typeof setTimeout !== 'undefined' ? setTimeout(function () {
      if (controller) controller.abort();
    }, (global.CONFIG && global.CONFIG.REQUEST_TIMEOUT_MS) || 12000) : 0;
    fetch(url, { method: 'GET', headers: { Accept: 'application/json' }, signal: controller ? controller.signal : undefined })
      .then(function (res) {
        if (!res.ok) throw new Error('프록시 응답 ' + res.status);
        return res.json();
      })
      .then(function (payload) {
        var API = global.FlightAPI;
        var result = API.normalizeResponse(payload, {
          airport: airport, direction: direction, source: payload && payload.source
        });
        if (!result.ok) throw new Error(result.resultMsg || 'API 오류');
        skyFetch.flights = result.flights || [];
        draw();
      })
      .catch(function () {
        /* 지도용 조회가 실패하면 운항표 목록으로 그대로 그립니다. */
      })
      .then(function () {
        if (typeof clearTimeout !== 'undefined' && timer) clearTimeout(timer);
        skyFetch.loading = false;
      });
  }

  /* 지도 섹션이 화면 가까이 왔을 때만 지도용 조회를 시작합니다(모바일 데이터 절약). */
  var stageWatch = null;

  function stageInView() {
    var stage = stageElement();
    if (!stage || !stage.getBoundingClientRect) return true;
    var rect = stage.getBoundingClientRect();
    var vh = (typeof window !== 'undefined' && window.innerHeight) || 800;
    return rect.top < vh * 1.5 && rect.bottom > -200;
  }

  function watchStage() {
    if (stageWatch || typeof IntersectionObserver === 'undefined') return;
    var stage = stageElement();
    if (!stage) return;
    try {
      stageWatch = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            var opts = ui.opts || {};
            requestSkyFlights(String(opts.airport || ''), String(opts.direction || ''));
            if (stageWatch) stageWatch.disconnect();
            stageWatch = null;
            return;
          }
        }
      }, { rootMargin: '300px' });
      stageWatch.observe(stage);
    } catch (e) {
      stageWatch = null;
    }
  }

  /* 지금 지도에 쓸 운항편 — 지도용 조회가 성공했으면 그 목록 */
  function flightsForMap(airport, direction) {
    if (skyFetch.flights.length && skyFetch.airport === airport && skyFetch.direction === direction) {
      return skyFetch.flights;
    }
    return ui.flights;
  }

  /* 앱(app.js)이 운항표를 그릴 때마다 호출합니다.
     검색어·필터 때문에 운항표만 다시 그린 경우에는 지도를 다시 계산하지 않습니다. */
  function render(flights, opts) {
    if (typeof document === 'undefined') return;
    if (!stageElement()) return;
    var list = Array.isArray(flights) ? flights : [];
    var next = opts || {};
    if (!ui.modeLoaded) {
      var stored = storageGet(STORAGE_MODE_KEY);
      if (stored === 'flying') ui.mode = 'flying';
      ui.modeLoaded = true;
    }
    var key = String(next.airport || '') + '|' + String(next.direction || '') + '|' + ui.mode;
    var same = ui.lastFlights === list && ui.lastKey === key;
    var nowMs = typeof Date !== 'undefined' ? Date.now() : 0;
    ui.flights = list;
    ui.opts = next;
    bind();
    if (!same || nowMs - ui.lastDraw > 4000) {
      draw();
      ui.lastDraw = nowMs;
    }
    ui.lastFlights = list;
    ui.lastKey = key;

    if (!next.demo && proxyConfigured()) {
      var stale = skyFetch.airport !== String(next.airport || '') ||
        skyFetch.direction !== String(next.direction || '') ||
        nowMs - skyFetch.at > SKY_REFRESH_MS;
      if (stale && !skyFetch.loading) {
        if (stageInView()) requestSkyFlights(String(next.airport || ''), String(next.direction || ''));
        else watchStage();
      }
    }

    if (!ui.timer && typeof setInterval !== 'undefined') {
      /* 위치·남은 시간은 20초마다 다시 계산합니다. */
      ui.timer = setInterval(function () {
        if (typeof document !== 'undefined' && document.hidden) return;
        if (ui.opts) ui.opts.nowMinutes = nowMinutesKst();
        draw();
      }, 20000);
    }
  }

  function nowMinutesKst() {
    var d = new Date();
    var kst = new Date(d.getTime() + 9 * 3600 * 1000);
    return kst.getUTCHours() * 60 + kst.getUTCMinutes();
  }

  function defaultOptions(airport, direction) {
    return {
      airport: airport || 'ICN',
      direction: direction === 'arr' ? 'arr' : 'dep',
      nowMinutes: nowMinutesKst()
    };
  }

  var SkyMap = {
    /* 순수 계산 */
    pointOf: pointOf,
    hasPoint: hasPoint,
    haversineKm: haversineKm,
    bearingDeg: bearingDeg,
    interpolate: interpolate,
    durationMinutes: durationMinutes,
    fr24Url: fr24Url,
    unwrapLon: unwrapLon,
    deltaMinutes: deltaMinutes,
    clockOf: clockOf,
    planOf: planOf,
    plansOf: plansOf,
    summaryOf: summaryOf,
    fitView: fitView,
    project: project,
    routeScreen: routeScreen,
    mapRequestUrl: mapRequestUrl,
    SKY_LOOKBACK_MIN: SKY_LOOKBACK_MIN,
    SKY_AHEAD_MIN: SKY_AHEAD_MIN,
    landRings: landRings,
    landPathOf: landPathOf,
    graticulePathOf: graticulePathOf,
    nowMinutesKst: nowMinutesKst,
    SOON_HORIZON: SOON_HORIZON,
    MIN_LON_SPAN: MIN_LON_SPAN,

    /* 화면 */
    render: render,
    redraw: draw,
    setMode: setMode,
    select: select,
    hidePopup: hidePopup,
    popupHtml: popupHtml,
    defaultOptions: defaultOptions,
    state: ui
  };

  global.SkyMap = SkyMap;
  if (typeof module !== 'undefined' && module.exports) module.exports = SkyMap;
})(typeof globalThis !== 'undefined' ? globalThis : this);
