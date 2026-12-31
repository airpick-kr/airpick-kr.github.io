/* =========================================================================
   이륙보드 — 운항표 화면 로직
   -------------------------------------------------------------------------
   · 순수 필터/검색/시간창/상태 로직은 DOM 없이도 실행되도록 분리했습니다.
     (tests/flight.test.js 에서 그대로 검증합니다)
   · 화면 조작은 document 가 있을 때만 연결합니다.
   ========================================================================= */
(function (global) {
  'use strict';

  /* 화면에 노출하는 빠른 시간대는 pm3(지금 ±3시간)·all(전체) 두 가지입니다.
     next2/next6/past1 은 세밀한 조회·테스트용으로 남겨 둡니다. */
  var TIME_WINDOWS = [
    { id: 'pm3', label: '지금 ±3시간', desc: '지금 3시간 전부터 3시간 뒤까지' },
    { id: 'all', label: '전체', desc: '오늘 하루 전체 편' },
    { id: 'pm1', label: '지금 ±1시간', desc: '지금 1시간 전부터 1시간 뒤까지' },
    { id: 'next2', label: '지금부터 2시간', desc: '앞으로 2시간' },
    { id: 'next6', label: '지금부터 6시간', desc: '앞으로 6시간' },
    { id: 'past1', label: '최근 1시간(지난 편)', desc: '지난 1시간' }
  ];

  /* 공동운항(코드셰어) 표시 방식 */
  var SHARE_MODES = [
    { id: 'group', label: '공동운항 묶기', desc: '실제 운항편 하나로 묶고 공동운항편 수를 표시합니다' },
    { id: 'hide', label: '숨기기', desc: '공동운항 중복 편을 목록에서 감춥니다' },
    { id: 'all', label: '모두 보기', desc: '공동운항편을 각각 한 줄로 모두 표시합니다' }
  ];

  /* 인기 취항지 원클릭 필터 — 도시 코드가 아니라 취항지 코드(NRT/HND)로 묶습니다.
     같은 도시에 공항이 둘 이상이면 codes 에 함께 적고, city 로 도시명도 대조합니다. */
  var DESTINATIONS = [
    { id: 'tyo', label: '도쿄', codes: ['NRT', 'HND', 'TYO'], city: '도쿄', note: '나리타·하네다' },
    { id: 'osa', label: '오사카', codes: ['KIX', 'ITM', 'OSA'], city: '오사카', note: '간사이' },
    { id: 'fuk', label: '후쿠오카', codes: ['FUK'], city: '후쿠오카', note: '' },
    { id: 'bkk', label: '방콕', codes: ['BKK', 'DMK'], city: '방콕', note: '' },
    { id: 'dad', label: '다낭', codes: ['DAD'], city: '다낭', note: '' },
    { id: 'tpe', label: '타이베이', codes: ['TPE', 'TSA'], city: '타이베이', note: '' },
    { id: 'cju', label: '제주', codes: ['CJU'], city: '제주', note: '' }
  ];

  var DEFAULT_WINDOW = 'pm3';
  var DEFAULT_SHARE = 'group';
  var ROW_PAGE = 60;
  var VIEW_STORAGE_KEY = 'airpick.view.v1';

  var state = {
    airport: 'ICN',
    terminal: 'all',
    direction: 'dep',
    query: '',
    status: 'all',
    window: DEFAULT_WINDOW,
    codeshare: DEFAULT_SHARE,
    dest: '',
    renderLimit: ROW_PAGE,
    expanded: {},
    totalRows: 0,
    renderedRows: 0,
    hiddenShares: 0,
    tquery: '',
    tfilter: 'all',
    flights: [],
    loading: false,
    error: '',
    demo: true,
    source: 'sample',
    updatedAt: null,
    notice: ''
  };

  /* ---------------------------------------------------------------- 문자열 */
  function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatClock(value) {
    var text = String(value || '').replace(/[^0-9]/g, '');
    if (text.length < 3) return '';
    if (text.length === 3) text = '0' + text;
    text = text.slice(-4);
    return text.slice(0, 2) + ':' + text.slice(2);
  }

  /* 편명 비교용: KE081 과 KE81 을 같은 편으로 봅니다. */
  function flightNoKey(value) {
    var text = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    var match = text.match(/^([A-Z0-9]{2})(\d{1,4})$/);
    if (!match) return text;
    return match[1] + String(parseInt(match[2], 10));
  }

  function normalizeQuery(value) {
    return String(value || '').toUpperCase().replace(/[\s\-]/g, '');
  }

  function pad2(text) {
    var n = Number(text);
    return (n < 10 ? '0' : '') + n;
  }

  function formatMinutes(minutes) {
    if (typeof minutes !== 'number' || isNaN(minutes)) return '';
    var m = ((Math.round(minutes) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }

  /* ------------------------------------------------- 내 항공편 핀 · 도착 안내
     localStorage 저장/화면 갱신과 무관하게 검증할 수 있도록 순수 함수로 둡니다. */
  var PIN_STORAGE_KEY = 'airpick.pins.v1';
  var PIN_MAX = 8;

  /* 핀 식별자: 같은 편을 새로고침·재조회해도 같은 값이 나옵니다.
     (KE081/KE81 표기 차이, 소문자 입력도 같은 편으로 봅니다) */
  function pinKeyOf(flight) {
    if (!flight || !flight.flightNo) return '';
    return [
      String(flight.airport || '').toUpperCase(),
      flight.direction === 'arr' ? 'arr' : 'dep',
      flightNoKey(flight.flightNo),
      String(flight.scheduled || '')
    ].join('|');
  }

  function pinLooseKeyOf(flight) {
    if (!flight || !flight.flightNo) return '';
    return [
      String(flight.airport || '').toUpperCase(),
      flight.direction === 'arr' ? 'arr' : 'dep',
      flightNoKey(flight.flightNo)
    ].join('|');
  }

  function durationText(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    if (m < 60) return m + '분';
    var hours = Math.floor(m / 60);
    var rest = m % 60;
    return rest ? hours + '시간 ' + rest + '분' : hours + '시간';
  }

  /* 출발/도착까지 남은 시간 — 예) '출발 1시간 42분 전', '도착 12분 지남' */
  function countdownOf(flight, nowMinutes) {
    var direction = flight && flight.direction === 'arr' ? 'arr' : 'dep';
    var prefix = direction === 'dep' ? '출발' : '도착';
    if (!flight || typeof flight.scheduledMinutes !== 'number') {
      return { text: prefix + ' 정보 확인 중', tone: 'wait' };
    }
    if (flight.status === 'canceled') return { text: prefix + ' 결항', tone: 'canceled' };
    if (flight.status === 'diverted') return { text: prefix + ' 회항', tone: 'canceled' };
    if (direction === 'dep' && flight.status === 'departed') return { text: '출발 완료', tone: 'gone' };
    if (direction === 'arr' && flight.status === 'arrived') return { text: '도착 완료', tone: 'gone' };

    var rel = relativeMinutes(flight, typeof nowMinutes === 'number' ? nowMinutes : 0);
    if (rel > 1) {
      return {
        text: prefix + ' ' + durationText(rel) + ' 전',
        tone: rel <= 60 ? 'soon' : 'ok'
      };
    }
    if (rel >= -1) return { text: prefix + ' 임박', tone: 'soon' };
    var passed = -rel;
    return {
      text: prefix + ' ' + durationText(passed) + ' 지남',
      tone: passed <= 90 ? 'gone' : 'past'
    };
  }

  /* 공항 권장 도착 시간: 국제선 3시간(최소 2시간 30분) 전, 국내선 1시간 전 */
  var ARRIVAL_LEAD = { dom: 60, intl: 180 };

  function isDomestic(flight) {
    if (!flight) return false;
    if (flight.terminalCode === 'DOM') return true;
    return String(flight.line || '') === '국내';
  }

  function arrivalGuide(flight) {
    var domestic = isDomestic(flight);
    var lead = domestic ? ARRIVAL_LEAD.dom : ARRIVAL_LEAD.intl;
    var base = flight ? effectiveOf(flight) : null;
    var minutes = typeof base === 'number' && !isNaN(base) ? base - lead : null;
    return {
      domestic: domestic,
      lead: lead,
      minutes: minutes,
      clock: minutes === null ? '' : formatMinutes(minutes),
      label: domestic ? '국내선 1시간 전' : '국제선 3시간 전(최소 2시간 30분)',
      shortLabel: domestic ? '국내선' : '국제선'
    };
  }

  /* 저장용 스냅샷 — 화면에 필요한 값만 남겨 localStorage 크기를 줄입니다. */
  function snapshotOf(flight) {
    if (!flight) return null;
    return {
      id: flight.id,
      airport: flight.airport,
      direction: flight.direction,
      flightNo: flight.flightNo,
      airlineCode: flight.airlineCode,
      airlineName: flight.airlineName,
      city: flight.city,
      cityCode: flight.cityCode,
      terminalCode: flight.terminalCode,
      terminalShort: flight.terminalShort,
      terminalLabel: flight.terminalLabel,
      line: flight.line,
      scheduled: flight.scheduled,
      scheduledMinutes: flight.scheduledMinutes,
      estimated: flight.estimated,
      effectiveMinutes: flight.effectiveMinutes,
      delayMinutes: flight.delayMinutes,
      status: flight.status,
      gate: flight.gate,
      counter: flight.counter,
      carousel: flight.carousel,
      exit: flight.exit,
      stops: flight.stops || [],
      demo: !!flight.demo
    };
  }

  function makePin(flight) {
    return {
      key: pinKeyOf(flight),
      looseKey: pinLooseKeyOf(flight),
      airport: String(flight.airport || '').toUpperCase(),
      direction: flight.direction === 'arr' ? 'arr' : 'dep',
      flightNo: flight.flightNo,
      flightNoKey: flightNoKey(flight.flightNo),
      scheduled: flight.scheduled || '',
      addedAt: new Date().toISOString(),
      snapshotAt: new Date().toISOString(),
      snapshot: snapshotOf(flight)
    };
  }

  function mergePin(pin, flight) {
    return Object.assign({}, pin, {
      snapshot: snapshotOf(flight),
      snapshotAt: new Date().toISOString(),
      scheduled: flight.scheduled || pin.scheduled
    });
  }

  function findFlightForPin(pin, flights) {
    var loose = null;
    for (var i = 0; i < (flights || []).length; i++) {
      var flight = flights[i];
      if (!flight) continue;
      if (pinKeyOf(flight) === pin.key) return flight;
      if (!loose && pinLooseKeyOf(flight) === (pin.looseKey || pinLooseKeyOf(pin))) loose = flight;
    }
    return loose;
  }

  /* 핀 목록 → 행 렌더링용 조회표 */
  function pinIndex(pins) {
    var index = { keys: {}, loose: {} };
    for (var i = 0; i < (pins || []).length; i++) {
      if (!pins[i]) continue;
      if (pins[i].key) index.keys[pins[i].key] = true;
      var looseKey = pins[i].looseKey || pinLooseKeyOf(pins[i]);
      if (looseKey) index.loose[looseKey] = true;
    }
    return index;
  }

  function isPinned(index, flight) {
    if (!index || !flight) return false;
    return !!(index.keys[pinKeyOf(flight)] || index.loose[pinLooseKeyOf(flight)]);
  }

  /* ------------------------------------------------------------ 필터 로직 */
  function effectiveOf(flight) {
    var value = flight && flight.effectiveMinutes;
    if (typeof value === 'number' && !isNaN(value)) return value;
    var sched = flight && flight.scheduledMinutes;
    if (typeof sched === 'number' && !isNaN(sched)) return sched;
    var parsed = global.FlightAPI ? global.FlightAPI.clockInfo(flight && flight.scheduled) : null;
    return parsed ? parsed.minutes : 0;
  }

  /* 현재 시각 기준 상대 분 (자정을 넘기는 편 보정) */
  function relativeMinutes(flight, nowMinutes) {
    var diff = effectiveOf(flight) - nowMinutes;
    if (diff < -720) diff += 1440;
    if (diff > 720) diff -= 1440;
    return diff;
  }

  function matchQuery(flight, query) {
    var needle = normalizeQuery(query);
    if (!needle) return true;
    var fields = [
      flight.flightNo,
      flightNoKey(flight.flightNo),
      flight.airlineName,
      flight.airlineCode,
      flight.city,
      flight.cityEn,
      flight.cityCode,
      flight.gate,
      flight.counter,
      flight.terminalShort
    ];
    for (var i = 0; i < fields.length; i++) {
      var value = normalizeQuery(fields[i]);
      if (value && value.indexOf(needle) !== -1) return true;
    }
    return false;
  }

  function matchStatusGroup(flight, group) {
    if (!group || group === 'all') return true;
    var meta = (global.FlightAPI && global.FlightAPI.STATUS_META) || {};
    var info = meta[flight.status] || meta.scheduled;
    return !!info && info.group === group;
  }

  function matchTerminal(flight, terminal) {
    if (!terminal || terminal === 'all') return true;
    return flight.terminalCode === terminal;
  }

  function destinationById(id) {
    for (var i = 0; i < DESTINATIONS.length; i++) {
      if (DESTINATIONS[i].id === id) return DESTINATIONS[i];
    }
    return null;
  }

  /* 취항지 필터: 공항 코드가 같거나, 도시명이 같으면 그 취항지로 봅니다.
     (예: 도쿄 칩 = NRT·HND, city 가 '도쿄/나리타'인 편도 포함) */
  function matchDestination(flight, destination) {
    if (!destination) return true;
    var codes = destination.codes || [];
    var cityCode = String(flight && flight.cityCode || '').toUpperCase();
    if (cityCode) {
      for (var i = 0; i < codes.length; i++) {
        if (codes[i] === cityCode) return true;
      }
    }
    var city = String(flight && flight.city || '');
    var name = String(destination.city || destination.label || '');
    if (city && name && city.indexOf(name) !== -1) return true;
    return false;
  }

  /* 취항지별 편수 — 선택한 취항지와 무관하게 같은 조건에서 셉니다. */
  function destinationCounts(flights, options) {
    var opts = options || {};
    var result = [];
    for (var d = 0; d < DESTINATIONS.length; d++) {
      var destination = DESTINATIONS[d];
      var count = 0;
      for (var i = 0; i < (flights || []).length; i++) {
        var flight = flights[i];
        if (!flight) continue;
        if (opts.airport && flight.airport && flight.airport !== opts.airport) continue;
        if (opts.direction && flight.direction !== opts.direction) continue;
        if (!matchTerminal(flight, opts.terminal)) continue;
        if (!inTimeWindow(flight, opts.window, opts.nowMinutes)) continue;
        if (!matchQuery(flight, opts.query)) continue;
        if (!matchDestination(flight, destination)) continue;
        count += 1;
      }
      result.push({ destination: destination, id: destination.id, label: destination.label, count: count });
    }
    return result;
  }

  /* 운항 요약 배지 — 총 편수 / 정시·정상 / 지연 / 결항 과 정시율
     정시·정상은 지연·결항을 뺀 나머지(운항 중·출발·도착 포함)로 셈해
     네 숫자의 합이 총 편수와 맞도록 합니다. */
  function boardSummary(counts) {
    var c = counts || {};
    var total = c.all || 0;
    var delayed = c.delayed || 0;
    var canceled = c.canceled || 0;
    var normal = Math.max(0, total - delayed - canceled);
    var operating = normal + delayed;
    return {
      total: total,
      normal: normal,
      delayed: delayed,
      canceled: canceled,
      active: c.active || 0,
      rate: operating ? Math.round(normal / operating * 100) : null
    };
  }

  function inTimeWindow(flight, windowKey, nowMinutes) {
    if (!windowKey || windowKey === 'all') return true;
    var now = typeof nowMinutes === 'number' ? nowMinutes : 0;
    var rel = relativeMinutes(flight, now);
    if (windowKey === 'pm3') return rel >= -180 && rel <= 180;
    if (windowKey === 'pm1') return rel >= -60 && rel <= 60;
    if (windowKey === 'next2') return rel >= 0 && rel < 120;
    if (windowKey === 'next6') return rel >= 0 && rel < 360;
    if (windowKey === 'past1') return rel < 0 && rel >= -60;
    return true;
  }

  function compareByTime(a, b) {
    var ea = effectiveOf(a);
    var eb = effectiveOf(b);
    if (ea !== eb) return ea - eb;
    if (a.flightNo !== b.flightNo) return a.flightNo < b.flightNo ? -1 : 1;
    return 0;
  }

  function filterFlights(flights, options) {
    var opts = options || {};
    var list = (flights || []).filter(function (flight) {
      if (!flight) return false;
      if (opts.airport && flight.airport && flight.airport !== opts.airport) return false;
      if (opts.direction && flight.direction !== opts.direction) return false;
      if (!matchTerminal(flight, opts.terminal)) return false;
      if (!matchStatusGroup(flight, opts.status)) return false;
      if (!inTimeWindow(flight, opts.window, opts.nowMinutes)) return false;
      if (!matchQuery(flight, opts.query)) return false;
      if (!matchDestination(flight, opts.destination)) return false;
      return true;
    });
    return list.sort(compareByTime);
  }

  function countByGroup(flights, options) {
    var opts = options || {};
    var counts = { all: 0, normal: 0, delayed: 0, canceled: 0, active: 0 };
    for (var i = 0; i < (flights || []).length; i++) {
      var flight = flights[i];
      if (!flight) continue;
      if (opts.airport && flight.airport && flight.airport !== opts.airport) continue;
      if (opts.direction && flight.direction !== opts.direction) continue;
      if (!matchTerminal(flight, opts.terminal)) continue;
      if (!inTimeWindow(flight, opts.window, opts.nowMinutes)) continue;
      if (!matchQuery(flight, opts.query)) continue;
      if (!matchDestination(flight, opts.destination)) continue;
      var meta = (global.FlightAPI && global.FlightAPI.STATUS_META) || {};
      var info = meta[flight.status] || meta.scheduled;
      counts.all += 1;
      if (info && counts[info.group] !== undefined) counts[info.group] += 1;
    }
    return counts;
  }

  /* ------------------------------------------------ 공동운항(코드셰어) 묶기
     실제로 비행기를 운항하는 편(Master) 하나를 대표 행으로 두고,
     같은 비행기에 붙은 공동운항 편명(Slave)은 접어서 보여 줍니다. */
  function isCodeshareDup(flight) {
    if (!flight) return false;
    var master = String(flight.masterFlightNo || '').toUpperCase();
    if (!master) return false;
    return flightNoKey(master) !== flightNoKey(flight.flightNo);
  }

  /* 대표 편과 그 공동운항편이 같은 키를 갖도록 운항편 번호로 묶습니다. */
  function shareGroupKey(flight) {
    if (!flight) return '';
    var masterKey = isCodeshareDup(flight) ? flightNoKey(flight.masterFlightNo) : flightNoKey(flight.flightNo);
    return 'S:' + masterKey;
  }

  function pickSharePrimary(flights, masterKey) {
    var i;
    for (i = 0; i < flights.length; i++) {
      if (!isCodeshareDup(flights[i]) && flightNoKey(flights[i].flightNo) === masterKey) return flights[i];
    }
    for (i = 0; i < flights.length; i++) {
      if (!isCodeshareDup(flights[i])) return flights[i];
    }
    return flights[0];
  }

  /* mode: 'group' (묶기) | 'hide' (숨기기) | 'all' (모두 보기)
     반환값: [{ key, flight, shares: [] }] — 화면에 그릴 대표 행 목록 */
  function groupFlights(flights, mode, expanded) {
    var list = flights || [];
    var i;
    if (mode === 'all') {
      var rows = [];
      for (i = 0; i < list.length; i++) {
        if (!list[i]) continue;
        rows.push({ key: pinKeyOf(list[i]), flight: list[i], shares: [] });
      }
      return rows;
    }
    if (mode === 'hide') {
      var kept = [];
      for (i = 0; i < list.length; i++) {
        if (!list[i] || isCodeshareDup(list[i])) continue;
        kept.push({ key: pinKeyOf(list[i]), flight: list[i], shares: [] });
      }
      return kept;
    }

    var order = [];
    var groups = {};
    for (i = 0; i < list.length; i++) {
      var flight = list[i];
      if (!flight) continue;
      var key = shareGroupKey(flight);
      if (!groups[key]) {
        groups[key] = {
          key: key,
          masterKey: isCodeshareDup(flight) ? flightNoKey(flight.masterFlightNo) : flightNoKey(flight.flightNo),
          flights: []
        };
        order.push(key);
      }
      groups[key].flights.push(flight);
    }
    return order.map(function (groupKey) {
      var group = groups[groupKey];
      var primary = pickSharePrimary(group.flights, group.masterKey);
      var shares = [];
      for (var j = 0; j < group.flights.length; j++) {
        if (group.flights[j] !== primary) shares.push(group.flights[j]);
      }
      shares.sort(compareByTime);
      return { key: groupKey, flight: primary, shares: shares };
    }).sort(function (a, b) {
      return compareByTime(a.flight, b.flight);
    });
  }

  /* 묶어서 접힌 공동운항편 수 */
  function countHiddenShares(rows) {
    var total = 0;
    for (var i = 0; i < (rows || []).length; i++) {
      if (rows[i] && rows[i].shares) total += rows[i].shares.length;
    }
    return total;
  }

  function statusBadge(flight) {
    var badge = global.FlightAPI
      ? global.FlightAPI.badgeFor(flight.status, flight.delayMinutes)
      : { label: '예정', cls: 'is-scheduled', group: 'normal', status: 'scheduled' };
    return badge;
  }

  /* 예정·변경 시각 차이 — 10분 이상이거나 상태가 '지연'이면 화면에서 강조 */
  function changeOf(flight) {
    if (global.FlightAPI && global.FlightAPI.changeInfo) return global.FlightAPI.changeInfo(flight);
    return { changed: false, late: false, early: false, minutes: 0, text: '', estimated: '' };
  }

  function airportShortOf(code) {
    var airport = (global.getAirport && global.getAirport(code)) || null;
    return airport ? (airport.short || airport.name || code) : String(code || '');
  }

  /* Flightradar24 실시간 레이더 링크 — 편명은 소문자 (KE081 → ke081) */
  function fr24HrefOf(flightNo) {
    var code = String(flightNo || '').replace(/[^0-9A-Za-z]/g, '').toLowerCase();
    if (!code) return '';
    if (global.SkyMap && global.SkyMap.fr24Url) return global.SkyMap.fr24Url(code);
    return 'https://www.flightradar24.com/' + code;
  }

  /* 카톡·메신저 공유용 한 줄 요약 (예: [KE011] 인천 T2 · 19:40 출발 (예상 20:05) · …) */
  function summaryOfFlight(flight) {
    if (!flight || !global.FlightAPI || !global.FlightAPI.summaryLine) return '';
    return global.FlightAPI.summaryLine(flight, { airportName: airportShortOf(flight.airport) });
  }

  function summaryOfPins(pins) {
    var lines = [];
    for (var i = 0; i < (pins || []).length; i++) {
      var line = summaryOfFlight(pins[i] && pins[i].snapshot);
      if (line) lines.push(line);
    }
    return lines.join('\n');
  }

  /* 예정/변경 시각 표시 — 큰 변경은 예정 취소선 + 변경 시각 강조,
     몇 분 수준의 차이는 흐린 글씨로만 남깁니다. */
  function timeHtmlOf(flight) {
    var sched = formatClock(flight.scheduled);
    var est = formatClock(flight.estimated);
    var change = changeOf(flight);
    if (flight.status === 'canceled') {
      return '<span class="ftime ftime--old">' + escapeHtml(sched) + '</span>';
    }
    if (change.changed && est) {
      return '<span class="ftime ftime--old">' + escapeHtml(sched) + '</span>' +
        '<span class="ftime ftime--est ftime--now ' + (change.late ? 'is-late' : 'is-early') + '">' +
          escapeHtml(est) + '</span>' +
        '<span class="tchange ' + (change.late ? 'is-late' : 'is-early') + '">' + escapeHtml(change.text) + '</span>';
    }
    return '<span class="ftime">' + escapeHtml(sched) + '</span>' +
      (est && est !== sched
        ? '<span class="ftime ftime--est is-quiet">' + escapeHtml(est) + '</span>'
        : '');
  }

  function summaryOf(flights, total) {
    var shown = flights.length;
    var base = total && total !== shown
      ? '전체 ' + total + '편 중 ' + shown + '편 표시'
      : shown + '편 표시';
    if (!shown) return '조건에 맞는 항공편이 없습니다';
    var first = flights[0];
    var last = flights[flights.length - 1];
    return base + ' · ' + formatClock(first.scheduled) + '–' + formatClock(last.scheduled);
  }

  /* ------------------------------------------------------------ 행 렌더링 */
  function rowHtml(flight, nowMinutes, options) {
    var opts = options || {};
    var badge = statusBadge(flight);
    var isPast = relativeMinutes(flight, nowMinutes || 0) < -10;
    var pinned = isPinned(opts.pinned, flight);
    var classes = ['frow', 'frow--' + badge.group];
    if (isPast) classes.push('is-past');
    if (flight.demo) classes.push('is-demo');
    if (pinned) classes.push('is-pinned');
    if (opts.shareChild) classes.push('frow--share');
    if (isCodeshareDup(flight)) classes.push('frow--codeshare');

    var sched = formatClock(flight.scheduled);
    var timeHtml = timeHtmlOf(flight);

    var info = [];
    var counterText = String(flight.counter || '').trim();
    if (flight.gate) {
      info.push('<span class="fmeta"><span class="fmeta__k">탑승구</span>' + escapeHtml(flight.gate) + '</span>');
    }
    if (flight.direction === 'arr' && flight.carousel) {
      info.push('<span class="fmeta"><span class="fmeta__k">수하물</span>' + escapeHtml(flight.carousel) + '</span>');
    }
    if (flight.direction === 'arr' && flight.exit) {
      info.push('<span class="fmeta"><span class="fmeta__k">입국장</span>' + escapeHtml(flight.exit) + '</span>');
    }
    if (flight.direction === 'dep' && counterText && /[0-9A-Za-z가-힣]/.test(counterText)) {
      info.push('<span class="fmeta"><span class="fmeta__k">체크인</span>' + escapeHtml(counterText) + '</span>');
    }
    if (!info.length) info.push('<span class="fmeta fmeta--empty">안내 없음</span>');

    return '<article class="' + classes.join(' ') + '" role="listitem" data-flight-id="' + escapeHtml(flight.id) + '">' +
      '<div class="fcell fcell--time">' + timeHtml + '</div>' +
      '<div class="fcell fcell--status"><span class="badge ' + badge.cls + '">' + escapeHtml(badge.label) + '</span>' +
        (flight.demo ? '<span class="tag-sample">샘플</span>' : '') + '</div>' +
      '<div class="fcell fcell--flight">' +
        (opts.shareChild ? '<span class="fshare__mark" aria-hidden="true">↳</span>' : '') +
        '<span class="fno">' + escapeHtml(flight.flightNo) + '</span>' +
        (fr24HrefOf(flight.flightNo)
          ? '<a class="ffr24" href="' + escapeHtml(fr24HrefOf(flight.flightNo)) + '" target="_blank" rel="noopener"' +
            ' title="' + escapeHtml(flight.flightNo) + ' Flightradar24 실시간 위치"' +
            ' aria-label="' + escapeHtml(flight.flightNo) + ' Flightradar24에서 보기">FR24</a>'
          : '') +
        '<span class="fair">' + escapeHtml(flight.airlineName || flight.airlineCode) + '</span>' +
        (isCodeshareDup(flight)
          ? '<span class="fcodeshare">공동운항 ' + escapeHtml(flight.masterFlightNo) + '</span>'
          : '') +
        (opts.shareCount
          ? '<button type="button" class="fshare" data-share-toggle="' + escapeHtml(opts.shareKey || '') + '"' +
            ' aria-expanded="' + (opts.shareOpen ? 'true' : 'false') + '"' +
            ' title="공동운항편을 ' + (opts.shareOpen ? '접습니다' : '펼칩니다') + '">' +
            '공동운항 ' + opts.shareCount + '편 ' + (opts.shareOpen ? '접기' : '보기') +
          '</button>'
          : '') +
      '</div>' +
      '<div class="fcell fcell--route">' +
        '<span class="fcity">' + escapeHtml(flight.city || '—') + '</span>' +
        (flight.cityCode ? '<span class="fcode">' + escapeHtml(flight.cityCode) + '</span>' : '') +
        (flight.stops && flight.stops.length
          ? '<span class="fstops" title="경유">경유 ' +
            escapeHtml(flight.stops.map(function (stop) { return stop.name || stop.code; }).join('·')) + '</span>'
          : '') +
      '</div>' +
      '<div class="fcell fcell--place">' +
        (flight.terminalShort ? '<span class="chip chip--terminal" title="' + escapeHtml(flight.terminalLabel || '') + '">' + escapeHtml(flight.terminalShort) + '</span>' : '<span class="fmeta--empty">—</span>') +
      '</div>' +
      '<div class="fcell fcell--info">' + info.join('') + '</div>' +
      '<div class="fcell fcell--pin">' +
        '<button type="button" class="fcopy" data-copy-flight="' + escapeHtml(flight.id) + '"' +
          ' title="카톡 요약 복사" aria-label="' + escapeHtml(flight.flightNo) + ' 요약 복사">' +
          '<span aria-hidden="true">복사</span>' +
        '</button>' +
        '<button type="button" class="fpin' + (pinned ? ' is-on' : '') + '"' +
          ' data-pin="' + escapeHtml(pinKeyOf(flight)) + '"' +
          ' aria-pressed="' + (pinned ? 'true' : 'false') + '"' +
          ' title="' + (pinned ? '내 항공편 핀 해제' : '내 항공편으로 핀 고정') + '"' +
          ' aria-label="' + escapeHtml(flight.flightNo) + ' ' + (pinned ? '핀 해제' : '핀 고정') + '">' +
          '<span aria-hidden="true">핀</span>' +
        '</button>' +
      '</div>' +
      '</article>';
  }

  /* ------------------------------------------------------ 핀 저장소(localStorage) */
  var pinMemory = [];

  function pinStore() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
    } catch (e) {
      /* 사생활 보호 모드 등 저장소를 쓸 수 없는 환경 */
    }
    return null;
  }

  function normalizePin(record) {
    if (!record || !record.airport || !record.flightNo) return null;
    var flight = record.snapshot || {
      airport: record.airport,
      direction: record.direction,
      flightNo: record.flightNo,
      scheduled: record.scheduled
    };
    return {
      key: record.key || pinKeyOf(flight),
      looseKey: record.looseKey || pinLooseKeyOf(flight),
      airport: String(record.airport).toUpperCase(),
      direction: record.direction === 'arr' ? 'arr' : 'dep',
      flightNo: record.flightNo,
      flightNoKey: record.flightNoKey || flightNoKey(record.flightNo),
      scheduled: record.scheduled || (flight && flight.scheduled) || '',
      addedAt: record.addedAt || '',
      snapshotAt: record.snapshotAt || '',
      snapshot: record.snapshot || null
    };
  }

  function loadPins() {
    var store = pinStore();
    if (!store) return pinMemory.slice();
    try {
      var raw = store.getItem(PIN_STORAGE_KEY);
      if (!raw) return [];
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      var pins = [];
      for (var i = 0; i < list.length; i++) {
        var pin = normalizePin(list[i]);
        if (pin) pins.push(pin);
      }
      return pins;
    } catch (e) {
      return [];
    }
  }

  function savePins(pins) {
    pinMemory = (pins || []).slice();
    var store = pinStore();
    if (!store) return false;
    try {
      store.setItem(PIN_STORAGE_KEY, JSON.stringify(pins || []));
      return true;
    } catch (e) {
      return false;
    }
  }

  function setPinNotice(message) {
    var box = document.getElementById('tracker-msg');
    if (!box) return;
    box.hidden = !message;
    box.textContent = message || '';
    if (message) {
      setTimeout(function () {
        if (box.textContent === message) {
          box.hidden = true;
          box.textContent = '';
        }
      }, 5000);
    }
  }

  /* ------------------------------------------------ 카톡·메신저 요약 복사 */
  function flightById(id) {
    for (var i = 0; i < state.flights.length; i++) {
      if (state.flights[i] && state.flights[i].id === id) return state.flights[i];
    }
    return null;
  }

  /* 클립보드 API를 쓸 수 없는 브라우저(비보안 컨텍스트 등)를 위한 대체 경로 */
  function copyFallback(text) {
    if (typeof document === 'undefined' || !document.body) return false;
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'readonly');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    var copied = false;
    try {
      area.select();
      copied = document.execCommand && document.execCommand('copy');
    } catch (e) {
      copied = false;
    }
    document.body.removeChild(area);
    return !!copied;
  }

  function copyText(text, done) {
    var finish = typeof done === 'function' ? done : function () {};
    if (!text) {
      finish(false);
      return;
    }
    var nav = global.navigator;
    if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
      nav.clipboard.writeText(text).then(function () { finish(true); }, function () { finish(copyFallback(text)); });
      return;
    }
    finish(copyFallback(text));
  }

  function showToast(message) {
    if (typeof document === 'undefined') return;
    var toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    toast.classList.add('is-on');
    if (showToast._timer) clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      toast.classList.remove('is-on');
      toast.hidden = true;
    }, 3400);
  }

  function previewOf(text) {
    var value = String(text || '');
    return value.length > 72 ? value.slice(0, 72) + '…' : value;
  }

  function copyFlightSummary(flight) {
    var text = summaryOfFlight(flight);
    if (!text) return;
    copyText(text, function (copied) {
      showToast(copied
        ? '복사됨 · ' + previewOf(text)
        : '복사하지 못했습니다. 문구를 길게 눌러 직접 복사해 주세요.');
    });
  }

  function copyPinSummary(pin) {
    if (!pin) return;
    copyFlightSummary(pin.snapshot || pin);
  }

  function copyAllPins() {
    var pins = loadPins();
    var text = summaryOfPins(pins);
    if (!text) {
      showToast('핀 고정한 항공편이 없습니다.');
      return;
    }
    copyText(text, function (copied) {
      showToast(copied
        ? '핀 고정 ' + pins.length + '편 요약을 복사했습니다.'
        : '복사하지 못했습니다. 문구를 길게 눌러 직접 복사해 주세요.');
    });
  }

  function togglePin(flight) {
    if (!flight || !flight.flightNo) return;
    var pins = loadPins();
    var index = pinIndex(pins);
    var key = pinKeyOf(flight);
    if (isPinned(index, flight)) {
      var loose = pinLooseKeyOf(flight);
      var removed = false;
      pins = pins.filter(function (pin) {
        if (removed) return true;
        var pinFlight = pin.snapshot || pin;
        if (pinKeyOf(pinFlight) === key) { removed = true; return false; }
        return true;
      });
      if (!removed) {
        pins = pins.filter(function (pin) {
          if (removed) return true;
          if ((pin.looseKey || pinLooseKeyOf(pin.snapshot || pin)) === loose) { removed = true; return false; }
          return true;
        });
      }
      savePins(pins);
      setPinNotice(flight.flightNo + ' 핀을 해제했습니다.');
    } else {
      if (pins.length >= PIN_MAX) {
        setPinNotice('핀은 최대 ' + PIN_MAX + '개까지 고정할 수 있습니다. 하나를 해제한 뒤 다시 시도해 주세요.');
        return;
      }
      pins.push(makePin(flight));
      savePins(pins);
      setPinNotice(flight.flightNo + '을(를) 내 항공편으로 고정했습니다.');
    }
    render();
  }

  function removePin(key) {
    var pins = loadPins().filter(function (pin) { return pin.key !== key; });
    savePins(pins);
    render();
  }

  /* 운항표를 새로 받을 때마다 핀 스냅샷을 최신 상태로 갱신합니다. */
  function syncPinSnapshots(flights, airport, direction) {
    if (!flights || !flights.length) return;
    var pins = loadPins();
    if (!pins.length) return;
    var changed = false;
    var code = String(airport || '').toUpperCase();
    for (var i = 0; i < pins.length; i++) {
      if (pins[i].airport !== code || pins[i].direction !== direction) continue;
      var match = findFlightForPin(pins[i], flights);
      if (!match) continue;
      pins[i] = mergePin(pins[i], match);
      changed = true;
    }
    if (changed) savePins(pins);
  }

  /* 현재 운항표가 보고 있지 않은 공항·방향의 핀은 따로 받아 옵니다. */
  function pinnedGroups() {
    var pins = loadPins();
    var groups = [];
    for (var i = 0; i < pins.length; i++) {
      if (pins[i].airport === state.airport && pins[i].direction === state.direction) continue;
      var group = pins[i].airport + '|' + pins[i].direction;
      if (groups.indexOf(group) === -1) groups.push(group);
    }
    return groups;
  }

  function refreshPinnedGroups() {
    if (typeof document === 'undefined' || !isLive()) return;
    var API = global.FlightAPI;
    if (!API) return;
    var groups = pinnedGroups().slice(0, 3);
    if (!groups.length) return;
    var cfg = global.CONFIG || {};
    var now = new Date();
    var date = API.kstDate(now);
    var base = String(cfg.PROXY_URL).replace(/\?+$/, '');

    groups.forEach(function (group) {
      var parts = group.split('|');
      var airport = parts[0];
      var direction = parts[1] === 'arr' ? 'arr' : 'dep';
      var query = API.buildProxyQuery({ airport: airport, dir: direction, from: '0000', to: '2400', date: date });
      var url = base + (base.indexOf('?') === -1 ? '?' : '&') + query;
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (controller) controller.abort();
      }, cfg.REQUEST_TIMEOUT_MS || 12000);

      fetch(url, { method: 'GET', headers: { Accept: 'application/json' }, signal: controller ? controller.signal : undefined })
        .then(function (res) {
          if (!res.ok) throw new Error('프록시 응답 ' + res.status);
          return res.json();
        })
        .then(function (payload) {
          var result = API.normalizeResponse(payload, {
            airport: airport,
            direction: direction,
            date: date,
            source: payload && payload.source
          });
          if (!result.ok) return;
          syncPinSnapshots(result.flights, airport, direction);
          renderTracker();
        })
        .catch(function () {
          /* 실패해도 마지막으로 확인한 값을 그대로 보여 줍니다. */
        })
        .then(function () { clearTimeout(timer); });
    });
  }

  /* ------------------------------------------------------ 내 항공편 추적 카드 */
  function trackerTimeNote(pin) {
    if (!pin.snapshotAt) return '';
    var at = new Date(pin.snapshotAt);
    if (isNaN(at.getTime())) return '';
    if (Date.now() - at.getTime() > 10 * 60 * 1000) {
      return pad2(at.getHours()) + ':' + pad2(at.getMinutes()) + ' 확인';
    }
    return '';
  }

  function pinCardHtml(pin, now) {
    var flight = pin.snapshot;
    var airport = (global.getAirport && global.getAirport(pin.airport)) || { code: pin.airport, short: pin.airport, name: pin.airport };
    var direction = pin.direction === 'arr' ? 'arr' : 'dep';
    var dirLabel = direction === 'dep' ? '출발' : '도착';
    var count = countdownOf(flight, now);
    var badge = flight ? statusBadge(flight) : { label: '확인 중', cls: 'is-scheduled', group: 'normal' };
    var sched = flight ? formatClock(flight.scheduled) : '';
    var est = flight ? formatClock(flight.estimated) : '';
    var change = flight ? changeOf(flight) : { changed: false, late: false, early: false, minutes: 0, text: '' };

    var times = '';
    if (flight && change.changed && est) {
      times = '<span class="pin__time pin__time--old">' + escapeHtml(sched) + '</span>' +
        '<span class="pin__time pin__time--est ' + (change.late ? 'is-late' : 'is-early') + '">' + escapeHtml(est) + '</span>' +
        '<span class="tchange ' + (change.late ? 'is-late' : 'is-early') + '">' + escapeHtml(change.text) + '</span>';
    } else {
      times = '<span class="pin__time">' + escapeHtml(sched || '--:--') + '</span>' +
        (est && est !== sched
          ? '<span class="pin__time pin__time--est is-quiet">' + escapeHtml(est) + '</span>'
          : '');
    }

    var place = [];
    if (flight && flight.terminalShort) {
      place.push('<span class="chip chip--terminal" title="' + escapeHtml(flight.terminalLabel || '') + '">' +
        escapeHtml(flight.terminalShort) + '</span>');
    }
    if (flight && flight.gate) place.push('<span class="fmeta"><span class="fmeta__k">탑승구</span>' + escapeHtml(flight.gate) + '</span>');
    if (flight && direction === 'dep' && flight.counter && /[0-9A-Za-z가-힣]/.test(String(flight.counter))) {
      place.push('<span class="fmeta"><span class="fmeta__k">체크인</span>' + escapeHtml(flight.counter) + '</span>');
    }
    if (flight && direction === 'arr' && flight.carousel) {
      place.push('<span class="fmeta"><span class="fmeta__k">수하물</span>' + escapeHtml(flight.carousel) + '</span>');
    }
    if (flight && direction === 'arr' && flight.exit) {
      place.push('<span class="fmeta"><span class="fmeta__k">입국장</span>' + escapeHtml(flight.exit) + '</span>');
    }
    if (flight && flight.stops && flight.stops.length) {
      place.push('<span class="fmeta"><span class="fmeta__k">경유</span>' +
        escapeHtml(flight.stops.map(function (stop) { return stop.name || stop.code; }).join('·')) + '</span>');
    }

    var route = '';
    if (flight && flight.city) {
      route = direction === 'dep'
        ? airport.short + ' → ' + flight.city
        : flight.city + ' → ' + airport.short;
    }

    var guide = '';
    if (flight && direction === 'dep' && !flight.demo && count.tone !== 'canceled') {
      var arrival = arrivalGuide(flight);
      if (arrival.clock) {
        guide = '<p class="pin__guide">권장 도착 <strong>' + escapeHtml(arrival.clock) + '</strong> · ' +
          escapeHtml(arrival.label) + '</p>';
      }
    }

    var stale = trackerTimeNote(pin);
    var meta = place.length ? '<div class="pin__meta">' + place.join('') + '</div>' : '';
    var actions = '<div class="pin__act">' +
      '<button type="button" class="pin__copy" data-copy-pin="' + escapeHtml(pin.key) + '"' +
        ' title="카톡 요약 복사">요약 복사</button>' +
      (direction === 'dep'
        ? '<a class="pin__tl" href="#timeline" data-timeline-pin="' + escapeHtml(pin.key) + '">출국 타임라인 →</a>'
        : '') +
      '</div>';

    return '<article class="pin pin--' + escapeHtml(count.tone) + '" role="listitem" data-pin-key="' + escapeHtml(pin.key) + '">' +
      '<div class="pin__head">' +
        '<span class="pin__dir">' + escapeHtml(airport.short || pin.airport) + ' ' + dirLabel + '</span>' +
        '<span class="fno pin__fno">' + escapeHtml(pin.flightNo) + '</span>' +
        (flight && (flight.airlineName || flight.airlineCode)
          ? '<span class="pin__air">' + escapeHtml(flight.airlineName || flight.airlineCode) + '</span>' : '') +
        '<span class="badge ' + badge.cls + '">' + escapeHtml(badge.label) + '</span>' +
        '<button type="button" class="pin__del" data-pin-remove="' + escapeHtml(pin.key) + '"' +
          ' aria-label="' + escapeHtml(pin.flightNo) + ' 핀 해제" title="핀 해제">✕</button>' +
      '</div>' +
      '<p class="pin__count">' + escapeHtml(count.text) + '</p>' +
      '<div class="pin__body">' +
        '<div class="pin__times">' + times + '</div>' +
        (route ? '<span class="pin__route">' + escapeHtml(route) + '</span>' : '') +
        meta +
        (stale ? '<span class="pin__stale">' + escapeHtml(stale) + '</span>' : '') +
      '</div>' +
      guide +
      actions +
      '</article>';
  }

  function renderTracker() {
    if (typeof document === 'undefined') return;
    var section = document.getElementById('tracker');
    var list = document.getElementById('tracker-list');
    if (!section || !list) return;
    var pins = loadPins();
    if (!pins.length) {
      section.hidden = true;
      list.innerHTML = '';
      renderArrivalMine(pins);
      if (global.DepartureTimeline && global.DepartureTimeline.refresh) global.DepartureTimeline.refresh();
      return;
    }
    section.hidden = false;
    var now = nowMinutes();
    list.innerHTML = pins.map(function (pin) { return pinCardHtml(pin, now); }).join('');
    renderArrivalMine(pins);
    if (global.DepartureTimeline && global.DepartureTimeline.refresh) global.DepartureTimeline.refresh();
  }

  function renderArrivalMine(pins) {
    if (typeof document === 'undefined') return;
    var box = document.getElementById('arrival-mine');
    var list = document.getElementById('arrival-mine-list');
    if (!box || !list) return;
    var items = (pins || []).filter(function (pin) {
      return pin.direction === 'dep' && pin.snapshot;
    });
    if (!items.length) {
      box.hidden = true;
      list.innerHTML = '';
      return;
    }
    box.hidden = false;
    list.innerHTML = items.map(function (pin) {
      var flight = pin.snapshot;
      var airport = (global.getAirport && global.getAirport(pin.airport)) || { name: pin.airport };
      var arrival = arrivalGuide(flight);
      var clock = arrival.clock || '—';
      var status = flight.status === 'canceled' ? ' <span class="arrival__warn">결항</span>' : '';
      return '<li><strong>' + escapeHtml(pin.flightNo) + '</strong> ' +
        escapeHtml(airport.name || pin.airport) + ' ' + escapeHtml(formatClock(flight.scheduled)) +
        ' → <strong>' + escapeHtml(clock) + '</strong>까지 도착' +
        ' <span class="arrival__lead">' + escapeHtml(arrival.label) + '</span>' + status + '</li>';
    }).join('');
  }

  /* --------------------------------------------------------------- DOM 연결 */
  function isLive() {
    var cfg = global.CONFIG || {};
    return !!(cfg.PROXY_URL && String(cfg.PROXY_URL).trim());
  }

  function currentAirport() {
    return (global.getAirport && global.getAirport(state.airport)) || { code: state.airport, name: state.airport };
  }

  /* setInterval 이 없는 실행기(테스트)에서도 안전하게 동작하도록 감쌉니다. */
  function every(ms, fn) {
    if (typeof setInterval === 'undefined') return null;
    return setInterval(fn, ms);
  }

  function nowMinutes() {
    return global.FlightAPI ? global.FlightAPI.kstMinutes(new Date()) : new Date().getHours() * 60 + new Date().getMinutes();
  }

  function buildSample() {
    if (!global.SampleData) return [];
    return global.SampleData.build(state.airport, state.direction, new Date());
  }

  function setFlights(flights, meta) {
    state.flights = flights || [];
    if (meta) {
      if (meta.demo !== undefined) state.demo = meta.demo;
      if (meta.source) state.source = meta.source;
      if (meta.error !== undefined) state.error = meta.error;
      if (meta.updatedAt !== undefined) state.updatedAt = meta.updatedAt;
    }
    syncPinSnapshots(state.flights, state.airport, state.direction);
    render();
  }

  function applyDemo(reason) {
    var flights = buildSample();
    setFlights(flights, {
      demo: true,
      source: 'sample',
      error: reason || '',
      updatedAt: new Date()
    });
    updateBanner(reason);
  }

  function updateBanner(reason) {
    var banner = document.getElementById('demo-banner');
    if (!banner) return;
    var text = (global.CONFIG && global.CONFIG.DEMO_NOTICE) || '';
    /* 실시간 연동 중에는 첫 응답을 기다리는 동안에도 배너를 숨겨 둡니다.
       (빈 안내 배너가 보였다가 사라지며 생기는 레이아웃 이동을 막기 위함) */
    if (isLive() && !state.error) {
      banner.hidden = true;
      return;
    }
    banner.hidden = false;
    var message = document.getElementById('demo-banner-text');
    if (message) {
      message.textContent = reason
        ? '실시간 운항정보를 불러오지 못했습니다(' + reason + '). 아래 시간표는 화면 미리보기용 샘플입니다.'
        : text;
    }
  }

  function renderAirportMeta() {
    var airport = currentAirport();
    var label = document.getElementById('board-airport-name');
    if (label) label.textContent = airport.name || airport.code;
    var tel = document.getElementById('airport-tel');
    if (tel) {
      tel.innerHTML = airport.tel
        ? '<span class="muted">' + escapeHtml(airport.telName || '문의') + '</span> <a href="tel:' + escapeHtml(String(airport.tel).replace(/[^0-9]/g, '')) + '">' + escapeHtml(airport.tel) + '</a>'
        : '';
    }
    var links = {
      'util-parking': airport.parking,
      'util-flight': airport.flightInfo,
      'util-site': airport.site
    };
    Object.keys(links).forEach(function (id) {
      var el = document.getElementById(id);
      if (el && links[id]) el.setAttribute('href', links[id]);
    });
    var parkingLabel = document.getElementById('util-parking-label');
    if (parkingLabel) parkingLabel.textContent = (airport.short || airport.code) + ' 주차·혼잡도';
  }

  function renderTerminalTabs() {
    var wrap = document.getElementById('terminal-tabs');
    if (!wrap) return;
    var airport = currentAirport();
    var terminals = airport.terminals;
    if (!terminals || !terminals.length) {
      wrap.hidden = true;
      state.terminal = 'all';
      return;
    }
    wrap.hidden = false;
    wrap.innerHTML = terminals.map(function (item) {
      var pressed = state.terminal === item.id;
      return '<button type="button" class="seg__btn" role="tab" aria-selected="' + pressed +
        '" data-terminal="' + escapeHtml(item.id) + '">' + escapeHtml(item.label) + '</button>';
    }).join('');
  }

  function renderStatusChips(counts) {
    var wrap = document.getElementById('status-chips');
    if (!wrap || !global.FlightAPI) return;
    wrap.innerHTML = global.FlightAPI.STATUS_FILTERS.map(function (item) {
      var pressed = state.status === item.id;
      return '<button type="button" class="chip chip--filter" role="radio" aria-checked="' + pressed +
        '" data-status="' + escapeHtml(item.id) + '" title="' + escapeHtml(item.desc) + '">' +
        escapeHtml(item.label) + '<span class="chip__n">' + (counts ? counts[item.id] : 0) + '</span></button>';
    }).join('');
  }

  /* 빠른 시간대 필터 — 지금 ±3시간(기본) / 전체 */
  var QUICK_WINDOWS = ['pm3', 'all'];

  function renderWindowChips() {
    var wrap = document.getElementById('window-chips');
    if (!wrap) return;
    wrap.innerHTML = QUICK_WINDOWS.map(function (id) {
      var item = null;
      for (var i = 0; i < TIME_WINDOWS.length; i++) {
        if (TIME_WINDOWS[i].id === id) item = TIME_WINDOWS[i];
      }
      if (!item) return '';
      var pressed = state.window === item.id || (item.id === 'pm3' && state.window === 'pm1');
      return '<button type="button" class="chip chip--filter" role="radio" aria-checked="' + pressed +
        '" data-window="' + escapeHtml(item.id) + '" title="' + escapeHtml(item.desc) + '">' +
        escapeHtml(item.label) + '</button>';
    }).join('');
  }

  function renderShareChips() {
    var wrap = document.getElementById('share-chips');
    if (!wrap) return;
    wrap.innerHTML = SHARE_MODES.map(function (item) {
      var pressed = state.codeshare === item.id;
      return '<button type="button" class="chip chip--filter" role="radio" aria-checked="' + pressed +
        '" data-share="' + escapeHtml(item.id) + '" title="' + escapeHtml(item.desc) + '">' +
        escapeHtml(item.label) + '</button>';
    }).join('');
  }

  /* 인기 취항지 원클릭 필터 — 편수가 있는 취항지만 보여 줍니다. */
  function renderDestChips(list, total) {
    var wrap = document.getElementById('dest-chips');
    var box = document.getElementById('dest-quick');
    if (!wrap || !box) return;
    var items = (list || []).filter(function (entry) { return entry.count > 0; });
    if (!items.length) {
      /* hidden 으로 자리를 없애면 데이터가 들어올 때 아래 내용이 밀려 CLS 가 커집니다.
         줄 높이는 CSS(min-height)로 유지하고 내용만 감춥니다. */
      box.hidden = false;
      box.classList.add('is-empty');
      box.setAttribute('aria-hidden', 'true');
      wrap.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.classList.remove('is-empty');
    box.removeAttribute('aria-hidden');
    var chips = ['<button type="button" class="chip chip--filter' + (state.dest ? '' : ' is-active') + '"' +
      ' role="radio" aria-checked="' + (state.dest ? 'false' : 'true') + '" data-dest="">전체<span class="chip__n">' +
      (typeof total === 'number' ? total : 0) + '</span></button>'];
    items.forEach(function (entry) {
      var active = state.dest === entry.id;
      var title = entry.destination.label + ' 편만 보기' + (entry.destination.note ? ' (' + entry.destination.note + ')' : '');
      chips.push('<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + (active ? 'true' : 'false') + '" data-dest="' + escapeHtml(entry.id) + '"' +
        ' title="' + escapeHtml(title) + '">' + escapeHtml(entry.label) +
        '<span class="chip__n">' + entry.count + '</span></button>');
    });
    wrap.innerHTML = chips.join('');
  }

  /* 41차: 모바일 '필터 ▾' 접기 버튼에 현재 선택 상태 요약 배지(기본값이 아닌 항목만) */
  function filterBadgeParts() {
    var parts = [];
    var airport = currentAirport();
    var terms = (airport && airport.terminals) || [];
    if (state.terminal && state.terminal !== 'all') {
      for (var i = 0; i < terms.length; i++) {
        if (terms[i].id === state.terminal) { parts.push(terms[i].label); break; }
      }
    }
    if (state.window === 'all') parts.push('하루 전체');
    if (state.codeshare === 'hide') parts.push('공동운항 숨김');
    else if (state.codeshare === 'all') parts.push('공동운항 모두');
    if (state.dest) {
      for (var d = 0; d < DESTINATIONS.length; d++) {
        if (DESTINATIONS[d].id === state.dest) { parts.push(DESTINATIONS[d].label); break; }
      }
    }
    return parts;
  }

  function renderFilterBadge() {
    if (typeof document === 'undefined') return;
    var badge = document.getElementById('filter-badge');
    if (!badge) return;
    var parts = filterBadgeParts();
    if (!parts.length) {
      badge.hidden = true;
      badge.textContent = '';
      return;
    }
    badge.hidden = false;
    badge.textContent = parts.length > 1 ? (parts[0] + ' +' + (parts.length - 1)) : parts[0];
  }

  function renderBoardSummary(counts) {
    if (typeof document === 'undefined') return;
    var summary = boardSummary(counts);
    var map = {
      'bsum-total': summary.total,
      'bsum-normal': summary.normal,
      'bsum-delayed': summary.delayed,
      'bsum-canceled': summary.canceled
    };
    Object.keys(map).forEach(function (id) {
      var node = document.getElementById(id);
      if (node) node.textContent = String(map[id]);
    });
    var rate = document.getElementById('bsum-rate');
    if (rate) {
      rate.textContent = summary.rate === null
        ? '정시율 —'
        : '정시·정상 ' + summary.rate + '%';
      rate.setAttribute('title', '정시·정상 편 ÷ (정시·정상 + 지연) 편');
    }
    var box = document.getElementById('board-summary');
    if (box) box.setAttribute('aria-busy', state.loading ? 'true' : 'false');
  }

  function nowLineHtml(now) {
    return '<div class="nowline" role="presentation" aria-hidden="true"><span>지금 ' + escapeHtml(formatMinutes(now)) + '</span></div>';
  }

  function summaryNote(hiddenShares) {
    var note = '';
    if (state.codeshare === 'group' && hiddenShares > 0) note += ' · 공동운항 ' + hiddenShares + '편 묶음';
    if (state.codeshare === 'hide') note += ' · 공동운항편 숨김';
    return note;
  }

  /* 처음 60행만 그리고, 남은 편은 ‘더 보기’로 이어서 그립니다. */
  function renderMore() {
    var wrap = document.getElementById('load-more');
    if (!wrap) return;
    var rest = state.totalRows - state.renderedRows;
    if (rest <= 0) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    var btn = wrap.querySelector('button');
    if (btn) {
      btn.textContent = '다음 ' + Math.min(ROW_PAGE, rest) + '편 더 보기 (' + rest + '편 남음)';
    }
  }

  function resetView() {
    state.renderLimit = ROW_PAGE;
    state.expanded = {};
  }

  /* 화면 설정(시간대·공동운항)을 브라우저에 기억해 다음 방문에 그대로 엽니다. */
  function loadViewPrefs() {
    var store = pinStore();
    if (!store) return;
    try {
      var raw = store.getItem(VIEW_STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (data && typeof data.window === 'string') {
        for (var i = 0; i < TIME_WINDOWS.length; i++) {
          if (TIME_WINDOWS[i].id === data.window) state.window = data.window;
        }
      }
      if (data && typeof data.codeshare === 'string') {
        for (var j = 0; j < SHARE_MODES.length; j++) {
          if (SHARE_MODES[j].id === data.codeshare) state.codeshare = data.codeshare;
        }
      }
    } catch (e) {
      /* 설정을 읽지 못하면 기본값을 그대로 사용합니다. */
    }
  }

  function saveViewPrefs() {
    var store = pinStore();
    if (!store) return;
    try {
      store.setItem(VIEW_STORAGE_KEY, JSON.stringify({ window: state.window, codeshare: state.codeshare }));
    } catch (e) {
      /* 저장할 수 없는 환경은 무시 */
    }
  }

  function renderWindowOptions() {
    var select = document.getElementById('time-window');
    if (!select) return;
    select.innerHTML = TIME_WINDOWS.map(function (item) {
      return '<option value="' + item.id + '">' + escapeHtml(item.label) + '</option>';
    }).join('');
    select.value = state.window;
  }

  /* ------------------------------------------- 항공사별 터미널·카운터 안내 */
  function gmpLabelOf(airline) {
    if (!airline || !airline.gmp) return '';
    if (airline.gmp === 'both') return '김포 국내선·국제선 청사';
    if (airline.gmp === 'dom') return '김포 국내선 청사';
    if (airline.gmp === 'intl') return '김포 국제선 청사';
    return '';
  }

  function terminalCardHtml(airline) {
    var icnMeta = global.TerminalGuide ? global.TerminalGuide.getTerminalMeta('ICN', airline.icn) : null;
    var terms = [];
    if (icnMeta) {
      terms.push('<span class="tterm tterm--icn tterm--' + escapeHtml(airline.icn) + '">' +
        '<b>인천 ' + escapeHtml(icnMeta.short) + '</b> ' + escapeHtml(icnMeta.label) + '</span>');
    }
    var gmpText = gmpLabelOf(airline);
    if (gmpText) terms.push('<span class="tterm tterm--gmp">' + escapeHtml(gmpText) + '</span>');

    var counter = airline.counters
      ? '<p class="tcard__counter">체크인 ' + escapeHtml(airline.counters) + '</p>'
      : '<p class="tcard__counter tcard__counter--hint">체크인 카운터는 출발 당일 인천공항 전광판·항공사 앱에서 확인하세요. 아래 운항표에서 오늘 편의 카운터를 바로 볼 수 있습니다.</p>';

    var buttons = [];
    if (icnMeta) {
      buttons.push('<button type="button" class="tcard__btn" data-airline-board="' + escapeHtml(airline.code) + '"' +
        ' data-board-airport="ICN" data-board-terminal="' + escapeHtml(airline.icn) + '">인천 ' + escapeHtml(icnMeta.short) + ' 운항표</button>');
    }
    if (gmpText) {
      buttons.push('<button type="button" class="tcard__btn" data-airline-board="' + escapeHtml(airline.code) + '"' +
        ' data-board-airport="GMP" data-board-terminal="all">김포 운항표</button>');
    }

    return '<article class="tcard" role="listitem" data-airline-card="' + escapeHtml(airline.code) + '">' +
      '<div class="tcard__head">' +
        '<span class="tcard__code">' + escapeHtml(airline.code) + '</span>' +
        '<span class="tcard__name">' + escapeHtml(airline.name) + '</span>' +
        (airline.en && airline.en !== airline.name ? '<span class="tcard__en">' + escapeHtml(airline.en) + '</span>' : '') +
      '</div>' +
      '<div class="tcard__terms">' + terms.join('') + '</div>' +
      counter +
      (airline.note ? '<p class="tcard__note">' + escapeHtml(airline.note) + '</p>' : '') +
      (buttons.length ? '<div class="tcard__act">' + buttons.join('') + '</div>' : '') +
      '</article>';
  }

  function renderTerminalGuide() {
    if (typeof document === 'undefined') return;
    var box = document.getElementById('terminal-results');
    if (!box || !global.TerminalGuide) return;
    var list = global.TerminalGuide.findTerminalAirlines({ query: state.tquery, filter: state.tfilter });
    box.innerHTML = list.map(terminalCardHtml).join('');
    var empty = document.getElementById('terminal-empty');
    if (empty) empty.hidden = list.length > 0;
    var count = document.getElementById('terminal-count');
    if (count) count.textContent = list.length + '개 항공사';
  }

  /* 터미널 안내에서 항공사를 골랐을 때: 운항표를 그 항공사 편으로 좁혀 줍니다. */
  function showAirlineOnBoard(code, airportCode, terminal) {
    if (!global.TerminalGuide || !global.getAirport) return;
    var airline = global.TerminalGuide.getTerminalAirline(code);
    if (!airline || !global.getAirport(airportCode)) return;

    state.query = airline.name;
    var input = document.getElementById('search-input');
    if (input) input.value = airline.name;
    state.status = 'all';
    state.window = 'all';
    state.terminal = terminal && terminal !== 'all' ? terminal : 'all';
    resetView();
    saveViewPrefs();

    if (state.airport !== airportCode) {
      selectAirport(airportCode);
      state.terminal = terminal && terminal !== 'all' ? terminal : 'all';
      renderTerminalTabs();
      render();
    } else {
      renderTerminalTabs();
      render();
    }
    renderBoardHint(airline);

    var board = document.getElementById('board');
    if (board && board.scrollIntoView) {
      try { board.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { board.scrollIntoView(); }
    }
  }

  function renderBoardHint(airline) {
    var box = document.getElementById('board-hint');
    var text = document.getElementById('board-hint-text');
    if (!box || !text) return;
    if (!airline) {
      box.hidden = true;
      text.textContent = '';
      return;
    }
    box.hidden = false;
    text.textContent = '터미널 안내에서 고른 ‘' + airline.name + '’ 편만 표시 중';
  }

  function clearBoardHint() {
    var input = document.getElementById('search-input');
    if (input) input.value = '';
    state.query = '';
    state.status = 'all';
    state.terminal = 'all';
    state.window = DEFAULT_WINDOW;
    state.dest = '';
    resetView();
    saveViewPrefs();
    renderTerminalTabs();
    renderBoardHint(null);
    render();
  }

  /* 하늘길 라이브 항로 지도(assets/sky-map.js)에 현재 공항·방향의 운항편을 넘깁니다. */
  function renderSky(now) {
    if (typeof document === 'undefined') return;
    if (!global.SkyMap || typeof global.SkyMap.render !== 'function') return;
    if (!document.getElementById('sky-stage')) return;
    global.SkyMap.render(state.flights, {
      airport: state.airport,
      direction: state.direction,
      nowMinutes: now,
      demo: state.demo
    });
  }

  function render() {
    if (typeof document === 'undefined') return;
    var list = document.getElementById('flight-list');
    if (!list) return;

    var now = nowMinutes();
    var baseOpts = {
      airport: state.airport,
      direction: state.direction,
      terminal: state.terminal,
      window: state.window,
      nowMinutes: now,
      query: state.query
    };
    var destList = destinationCounts(state.flights, baseOpts);
    if (state.dest) {
      var keep = false;
      for (var d = 0; d < destList.length; d++) {
        if (destList[d].id === state.dest && destList[d].count > 0) keep = true;
      }
      /* 공항·방향을 바꿔 고른 취항지에 편이 없으면 필터를 풀어 줍니다. */
      if (!keep) state.dest = '';
    }
    var counts = countByGroup(state.flights, Object.assign({ destination: destinationById(state.dest) }, baseOpts));
    var baseCounts = countByGroup(state.flights, baseOpts);
    var flights = filterFlights(state.flights, Object.assign({ status: state.status, destination: destinationById(state.dest) }, baseOpts));

    renderStatusChips(counts);
    renderAirportMeta();
    renderWindowChips();
    renderShareChips();
    renderDestChips(destList, baseCounts.all);
    renderFilterBadge();
    renderBoardSummary(counts);

    var fheadRoute = document.getElementById('fhead-route');
    if (fheadRoute) fheadRoute.textContent = state.direction === 'dep' ? '목적지' : '출발지';
    var fheadInfo = document.getElementById('fhead-info');
    if (fheadInfo) fheadInfo.textContent = state.direction === 'dep' ? '탑승구·체크인' : '탑승구·수하물';

    var rows = groupFlights(flights, state.codeshare, state.expanded);
    state.totalRows = rows.length;
    state.hiddenShares = state.codeshare === 'group' ? countHiddenShares(rows) : 0;

    var limit = Math.max(ROW_PAGE, state.renderLimit || ROW_PAGE);
    var visible = rows.slice(0, limit);
    var pinnedIndex = pinIndex(loadPins());
    var html = [];
    var nowLineAdded = false;
    for (var i = 0; i < visible.length; i++) {
      var row = visible[i];
      if (!nowLineAdded && (state.window === 'pm3' || state.window === 'pm1')) {
        var rel = relativeMinutes(row.flight, now);
        if (rel >= 0 && i > 0) {
          html.push(nowLineHtml(now));
          nowLineAdded = true;
        }
      }
      var shareKey = row.key;
      var shareOpen = !!state.expanded[shareKey];
      html.push(rowHtml(row.flight, now, {
        pinned: pinnedIndex,
        shareCount: row.shares.length,
        shareKey: shareKey,
        shareOpen: shareOpen
      }));
      if (shareOpen && row.shares.length) {
        for (var s = 0; s < row.shares.length; s++) {
          html.push(rowHtml(row.shares[s], now, { pinned: pinnedIndex, shareChild: true }));
        }
      }
    }
    list.innerHTML = html.join('');
    list.setAttribute('aria-busy', state.loading ? 'true' : 'false');
    state.renderedRows = visible.length;

    var summary = document.getElementById('result-summary');
    if (summary) summary.textContent = summaryOf(flights, counts.all) + summaryNote(state.hiddenShares);

    renderMore();
    renderTracker();
    renderSky(now);

    var empty = document.getElementById('board-empty');
    if (empty) empty.hidden = flights.length > 0 || state.loading;
    var loading = document.getElementById('board-loading');
    if (loading) loading.hidden = !state.loading;

    var errorBox = document.getElementById('board-error');
    if (errorBox) {
      if (state.error && isLive() && !state.demo) {
        errorBox.hidden = false;
        errorBox.textContent = '실시간 정보를 불러오지 못했습니다: ' + state.error;
      } else {
        errorBox.hidden = true;
      }
    }

    var stamp = document.getElementById('updated-at');
    if (stamp) {
      if (state.updatedAt) {
        var d = state.updatedAt instanceof Date ? state.updatedAt : new Date(state.updatedAt);
        var hh = d.getHours();
        var mm = d.getMinutes();
        stamp.textContent = (state.demo ? '샘플 기준 ' : '업데이트 ') + (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
      } else {
        stamp.textContent = '';
      }
    }

    var sourceNote = document.getElementById('source-note');
    if (sourceNote) {
      sourceNote.textContent = state.demo
        ? '샘플 데이터 · 실제 항공편과 무관'
        : (state.source === 'kac' ? '한국공항공사 실시간 운항정보' : '인천국제공항공사 실시간 운항정보');
    }

    updateBanner(state.error);

    /* 41차: 상태 칩이 다시 그려지면 가로 넘침 페이드 마스크를 다시 계산합니다. */
    if (global.AirPickPrefs && global.AirPickPrefs.refreshJumpbars) global.AirPickPrefs.refreshJumpbars();
  }

  function syncUrl() {
    if (typeof history === 'undefined' || !history.replaceState) return;
    var params = '?airport=' + encodeURIComponent(state.airport) + '&dir=' + state.direction;
    try {
      history.replaceState(null, '', params);
    } catch (e) {
      /* file:// 등에서 실패해도 무시 */
    }
  }

  function selectAirport(code) {
    var airport = global.getAirport ? global.getAirport(code) : null;
    if (!airport) return;
    state.airport = airport.code;
    state.terminal = 'all';
    state.flights = [];
    state.error = '';
    resetView();
    renderTerminalTabs();
    Array.prototype.forEach.call(document.querySelectorAll('[data-airport]'), function (btn) {
      var active = btn.getAttribute('data-airport') === state.airport;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    syncUrl();
    load();
  }

  function selectDirection(direction) {
    state.direction = direction === 'arr' ? 'arr' : 'dep';
    resetView();
    Array.prototype.forEach.call(document.querySelectorAll('[data-direction]'), function (btn) {
      var active = btn.getAttribute('data-direction') === state.direction;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('tabindex', active ? '0' : '-1');
    });
    syncUrl();
    load();
  }

  /* --------------------------------------------------------------- 데이터 */
  function load() {
    if (typeof document === 'undefined') return;
    var requestId = (load._seq = (load._seq || 0) + 1);
    if (!isLive()) {
      state.loading = false;
      applyDemo('');
      return;
    }

    state.loading = true;
    state.error = '';
    render();

    var API = global.FlightAPI;
    var cfg = global.CONFIG || {};
    var now = new Date();
    var plan = API.buildUpstreamRequest({ airport: state.airport, direction: state.direction, cfg: cfg, now: now });
    var from = (plan.params && (plan.params.from_time || plan.params.schStTime)) || '0000';
    var to = (plan.params && (plan.params.to_time || plan.params.schEdTime)) || '2400';
    var query = API.buildProxyQuery({
      airport: state.airport,
      dir: state.direction,
      from: from,
      to: to,
      date: API.kstDate(now)
    });
    var url = String(cfg.PROXY_URL).replace(/\?+$/, '');
    url += (url.indexOf('?') === -1 ? '?' : '&') + query;

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controller) controller.abort();
    }, cfg.REQUEST_TIMEOUT_MS || 12000);

    fetch(url, { method: 'GET', headers: { Accept: 'application/json' }, signal: controller ? controller.signal : undefined })
      .then(function (res) {
        if (!res.ok) throw new Error('프록시 응답 ' + res.status);
        return res.json();
      })
      .then(function (payload) {
        if (requestId !== load._seq) return;
        var result = API.normalizeResponse(payload, {
          airport: state.airport,
          direction: state.direction,
          date: API.kstDate(now),
          source: payload && payload.source
        });
        if (!result.ok) throw new Error(result.resultMsg || 'API 오류');
        state.loading = false;
        setFlights(result.flights, {
          demo: false,
          source: result.source || 'live',
          error: '',
          updatedAt: new Date()
        });
      })
      .catch(function (err) {
        if (requestId !== load._seq) return;
        state.loading = false;
        var message = err && err.name === 'AbortError' ? '요청 시간 초과' : (err && err.message ? err.message : '알 수 없는 오류');
        state.error = message;
        applyDemo(message);
      })
      .then(function () {
        clearTimeout(timer);
      });
  }

  function boot() {
    if (typeof document === 'undefined') return;

    var params = (typeof location !== 'undefined' && location.search) ? location.search : '';
    if (params) {
      var query = {};
      params.replace(/^\?/, '').split('&').forEach(function (pair) {
        var parts = pair.split('=');
        if (parts[0]) query[decodeURIComponent(parts[0])] = decodeURIComponent(parts[1] || '');
      });
      if (global.getAirport && global.getAirport(query.airport)) state.airport = global.getAirport(query.airport).code;
      if (query.dir === 'arr' || query.dir === 'dep') state.direction = query.dir;
    }

    renderWindowOptions();
    loadViewPrefs();
    renderTerminalTabs();
    renderWindowChips();
    renderShareChips();
    renderTerminalGuide();

    /* 지도 팝업의 ‘운항표에서 보기’ — 편명을 검색창에 넣고 운항표로 안내합니다. */
    document.addEventListener('airpick:focus-flight', function (event) {
      var flightNo = event && event.detail ? String(event.detail.flightNo || '') : '';
      if (!flightNo) return;
      state.query = flightNo;
      state.status = 'all';
      state.dest = '';
      resetView();
      var input = document.getElementById('search-input');
      if (input) input.value = flightNo;
      render();
      var board = document.getElementById('board');
      if (board && board.scrollIntoView) board.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-airport]'), function (btn) {
      var active = btn.getAttribute('data-airport') === state.airport;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.addEventListener('click', function () { selectAirport(btn.getAttribute('data-airport')); });
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-direction]'), function (btn) {
      var active = btn.getAttribute('data-direction') === state.direction;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('tabindex', active ? '0' : '-1');
      btn.addEventListener('click', function () { selectDirection(btn.getAttribute('data-direction')); });
    });

    var terminalWrap = document.getElementById('terminal-tabs');
    if (terminalWrap) {
      terminalWrap.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-terminal]');
        if (!btn) return;
        state.terminal = btn.getAttribute('data-terminal');
        resetView();
        renderTerminalTabs();
        render();
      });
    }

    /* 빠른 시간대 필터 (±3시간 / 전체) */
    var windowWrap = document.getElementById('window-chips');
    if (windowWrap) {
      windowWrap.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-window]');
        if (!btn) return;
        state.window = btn.getAttribute('data-window');
        resetView();
        saveViewPrefs();
        render();
      });
    }

    /* 공동운항 묶기 / 숨기기 / 모두 보기 */
    var shareWrap = document.getElementById('share-chips');
    if (shareWrap) {
      shareWrap.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-share]');
        if (!btn) return;
        state.codeshare = btn.getAttribute('data-share');
        resetView();
        saveViewPrefs();
        render();
      });
    }

    /* 인기 취항지 원클릭 필터 */
    var destWrap = document.getElementById('dest-chips');
    if (destWrap) {
      destWrap.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-dest]');
        if (!btn) return;
        state.dest = btn.getAttribute('data-dest') || '';
        resetView();
        render();
      });
    }

    var moreWrap = document.getElementById('load-more');
    if (moreWrap) {
      moreWrap.addEventListener('click', function () {
        state.renderLimit = (state.renderLimit || ROW_PAGE) + ROW_PAGE;
        render();
      });
    }

    var hintClear = document.getElementById('board-hint-clear');
    if (hintClear) {
      hintClear.addEventListener('click', clearBoardHint);
    }

    /* 항공사별 터미널 빠른 찾기 */
    var tSearch = document.getElementById('terminal-search');
    if (tSearch) {
      var tTimer = null;
      tSearch.addEventListener('input', function () {
        clearTimeout(tTimer);
        tTimer = setTimeout(function () {
          state.tquery = tSearch.value;
          renderTerminalGuide();
        }, 120);
      });
      tSearch.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          tSearch.value = '';
          state.tquery = '';
          renderTerminalGuide();
        }
      });
    }
    var tClear = document.getElementById('terminal-clear');
    if (tClear) {
      tClear.addEventListener('click', function () {
        if (tSearch) {
          tSearch.value = '';
          tSearch.focus();
        }
        state.tquery = '';
        renderTerminalGuide();
      });
    }
    var tFilter = document.getElementById('terminal-filter');
    if (tFilter) {
      tFilter.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-tfilter]');
        if (!btn) return;
        state.tfilter = btn.getAttribute('data-tfilter');
        Array.prototype.forEach.call(tFilter.querySelectorAll('[data-tfilter]'), function (item) {
          var on = item === btn;
          item.setAttribute('aria-checked', on ? 'true' : 'false');
          item.classList.toggle('is-active', on);
        });
        renderTerminalGuide();
      });
    }
    var tResults = document.getElementById('terminal-results');
    if (tResults) {
      tResults.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-airline-board]') : null;
        if (!btn) return;
        showAirlineOnBoard(
          btn.getAttribute('data-airline-board'),
          btn.getAttribute('data-board-airport'),
          btn.getAttribute('data-board-terminal')
        );
      });
    }

    var statusWrap = document.getElementById('status-chips');
    if (statusWrap) {
      statusWrap.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-status]');
        if (!btn) return;
        state.status = btn.getAttribute('data-status');
        resetView();
        render();
      });
    }

    var input = document.getElementById('search-input');
    if (input) {
      var timer = null;
      input.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          state.query = input.value;
          state.renderLimit = ROW_PAGE;
          render();
        }, 120);
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          input.value = '';
          state.query = '';
          resetView();
          render();
        }
      });
    }

    var clear = document.getElementById('search-clear');
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) input.value = '';
        state.query = '';
        resetView();
        render();
        if (input) input.focus();
      });
    }

    var windowSelect = document.getElementById('time-window');
    if (windowSelect) {
      windowSelect.addEventListener('change', function () {
        state.window = windowSelect.value;
        resetView();
        saveViewPrefs();
        render();
      });
    }

    var refresh = document.getElementById('refresh-btn');
    if (refresh) {
      refresh.addEventListener('click', function () { load(); });
    }

    var flightList = document.getElementById('flight-list');
    if (flightList) {
      flightList.addEventListener('click', function (event) {
        var target = event.target;
        var shareBtn = target && target.closest ? target.closest('[data-share-toggle]') : null;
        if (shareBtn) {
          var shareKey = shareBtn.getAttribute('data-share-toggle');
          if (shareKey) {
            state.expanded[shareKey] = !state.expanded[shareKey];
            render();
          }
          return;
        }
        var copyBtn = target && target.closest ? target.closest('[data-copy-flight]') : null;
        if (copyBtn) {
          var copyTarget = flightById(copyBtn.getAttribute('data-copy-flight'));
          if (copyTarget) copyFlightSummary(copyTarget);
          return;
        }
        var btn = target && target.closest ? target.closest('[data-pin]') : null;
        if (!btn) return;
        var row = btn.closest('.frow');
        var id = row ? row.getAttribute('data-flight-id') : '';
        var flight = null;
        for (var i = 0; i < state.flights.length; i++) {
          if (state.flights[i].id === id) { flight = state.flights[i]; break; }
        }
        if (flight) togglePin(flight);
      });
    }

    var trackerList = document.getElementById('tracker-list');
    if (trackerList) {
      trackerList.addEventListener('click', function (event) {
        var target = event.target;
        var copyBtn = target && target.closest ? target.closest('[data-copy-pin]') : null;
        if (copyBtn) {
          var key = copyBtn.getAttribute('data-copy-pin');
          var list = loadPins();
          for (var i = 0; i < list.length; i++) {
            if (list[i].key === key) { copyPinSummary(list[i]); break; }
          }
          return;
        }
        var tlLink = target && target.closest ? target.closest('[data-timeline-pin]') : null;
        if (tlLink && global.DepartureTimeline) {
          global.DepartureTimeline.selectPin(tlLink.getAttribute('data-timeline-pin'));
          return;
        }
        var btn = event.target && event.target.closest ? event.target.closest('[data-pin-remove]') : null;
        if (!btn) return;
        removePin(btn.getAttribute('data-pin-remove'));
      });
    }

    var trackerCopy = document.getElementById('tracker-copy');
    if (trackerCopy) {
      trackerCopy.addEventListener('click', copyAllPins);
    }

    var trackerClear = document.getElementById('tracker-clear');
    if (trackerClear) {
      trackerClear.addEventListener('click', function () {
        savePins([]);
        setPinNotice('핀 고정을 모두 해제했습니다.');
        render();
      });
    }

    renderTracker();

    syncUrl();
    load();

    /* 카운트다운은 20초마다, 다른 공항의 핀 데이터는 5분마다 다시 확인합니다. */
    every(20000, function () {
      if (typeof document !== 'undefined' && document.hidden) return;
      renderTracker();
    });

    var cfg = global.CONFIG || {};
    if (isLive() && cfg.REFRESH_MS > 0) {
      every(cfg.REFRESH_MS, function () {
        if (typeof document !== 'undefined' && document.hidden) return;
        load();
      });
    }
    if (isLive()) {
      setTimeout(refreshPinnedGroups, 2500);
      every(300000, function () {
        if (typeof document !== 'undefined' && document.hidden) return;
        refreshPinnedGroups();
      });
    }
  }

  var AirportApp = {
    TIME_WINDOWS: TIME_WINDOWS,
    SHARE_MODES: SHARE_MODES,
    QUICK_WINDOWS: QUICK_WINDOWS,
    DESTINATIONS: DESTINATIONS,
    ROW_PAGE: ROW_PAGE,
    DEFAULT_WINDOW: DEFAULT_WINDOW,
    DEFAULT_SHARE: DEFAULT_SHARE,
    state: state,
    filterFlights: filterFlights,
    countByGroup: countByGroup,
    groupFlights: groupFlights,
    isCodeshareDup: isCodeshareDup,
    shareGroupKey: shareGroupKey,
    countHiddenShares: countHiddenShares,
    matchQuery: matchQuery,
    matchStatusGroup: matchStatusGroup,
    matchTerminal: matchTerminal,
    matchDestination: matchDestination,
    destinationById: destinationById,
    destinationCounts: destinationCounts,
    boardSummary: boardSummary,
    inTimeWindow: inTimeWindow,
    relativeMinutes: relativeMinutes,
    effectiveOf: effectiveOf,
    compareByTime: compareByTime,
    flightNoKey: flightNoKey,
    normalizeQuery: normalizeQuery,
    formatClock: formatClock,
    statusBadge: statusBadge,
    changeOf: changeOf,
    timeHtmlOf: timeHtmlOf,
    summaryOfFlight: summaryOfFlight,
    fr24HrefOf: fr24HrefOf,
    summaryOfPins: summaryOfPins,
    airportShortOf: airportShortOf,
    flightById: flightById,
    copyText: copyText,
    copyFlightSummary: copyFlightSummary,
    copyAllPins: copyAllPins,
    showToast: showToast,
    summaryOf: summaryOf,
    rowHtml: rowHtml,
    escapeHtml: escapeHtml,
    formatMinutes: formatMinutes,
    pinKeyOf: pinKeyOf,
    pinLooseKeyOf: pinLooseKeyOf,
    pinIndex: pinIndex,
    isPinned: isPinned,
    snapshotOf: snapshotOf,
    makePin: makePin,
    findFlightForPin: findFlightForPin,
    durationText: durationText,
    countdownOf: countdownOf,
    isDomestic: isDomestic,
    arrivalGuide: arrivalGuide,
    togglePin: togglePin,
    removePin: removePin,
    loadPins: loadPins,
    savePins: savePins,
    renderTracker: renderTracker,
    syncPinSnapshots: syncPinSnapshots,
    PIN_MAX: PIN_MAX,
    PIN_STORAGE_KEY: PIN_STORAGE_KEY,
    isLive: isLive,
    load: load,
    render: render,
    boot: boot,
    renderTerminalGuide: renderTerminalGuide,
    showAirlineOnBoard: showAirlineOnBoard,
    clearBoardHint: clearBoardHint
  };

  global.AirportApp = AirportApp;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
