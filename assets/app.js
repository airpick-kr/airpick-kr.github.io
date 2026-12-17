/* =========================================================================
   에어픽(AirPick) — 운항표 화면 로직
   -------------------------------------------------------------------------
   · 순수 필터/검색/시간창/상태 로직은 DOM 없이도 실행되도록 분리했습니다.
     (tests/flight.test.js 에서 그대로 검증합니다)
   · 화면 조작은 document 가 있을 때만 연결합니다.
   ========================================================================= */
(function (global) {
  'use strict';

  var TIME_WINDOWS = [
    { id: 'all', label: '전체 시간' },
    { id: 'next2', label: '지금부터 2시간' },
    { id: 'next6', label: '지금부터 6시간' },
    { id: 'past1', label: '최근 1시간(지난 편)' }
  ];

  var state = {
    airport: 'ICN',
    terminal: 'all',
    direction: 'dep',
    query: '',
    status: 'all',
    window: 'all',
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

  function inTimeWindow(flight, windowKey, nowMinutes) {
    if (!windowKey || windowKey === 'all') return true;
    var now = typeof nowMinutes === 'number' ? nowMinutes : 0;
    var rel = relativeMinutes(flight, now);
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
      var meta = (global.FlightAPI && global.FlightAPI.STATUS_META) || {};
      var info = meta[flight.status] || meta.scheduled;
      counts.all += 1;
      if (info && counts[info.group] !== undefined) counts[info.group] += 1;
    }
    return counts;
  }

  function statusBadge(flight) {
    var badge = global.FlightAPI
      ? global.FlightAPI.badgeFor(flight.status, flight.delayMinutes)
      : { label: '예정', cls: 'is-scheduled', group: 'normal', status: 'scheduled' };
    return badge;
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
    var badge = statusBadge(flight);
    var isPast = relativeMinutes(flight, nowMinutes || 0) < -10;
    var pinned = isPinned(options && options.pinned, flight);
    var classes = ['frow', 'frow--' + badge.group];
    if (isPast) classes.push('is-past');
    if (flight.demo) classes.push('is-demo');
    if (pinned) classes.push('is-pinned');

    var sched = formatClock(flight.scheduled);
    var est = formatClock(flight.estimated);
    var timeHtml = '<span class="ftime">' + escapeHtml(sched) + '</span>' +
      (est && est !== sched
        ? '<span class="ftime ftime--est ' + (flight.delayMinutes > 0 ? 'is-late' : 'is-early') + '">' + escapeHtml(est) + '</span>'
        : '');

    var info = [];
    if (flight.gate) {
      info.push('<span class="fmeta"><span class="fmeta__k">탑승구</span>' + escapeHtml(flight.gate) + '</span>');
    }
    if (flight.direction === 'arr' && flight.carousel) {
      info.push('<span class="fmeta"><span class="fmeta__k">수하물</span>' + escapeHtml(flight.carousel) + '</span>');
    }
    if (flight.direction === 'dep' && flight.counter) {
      info.push('<span class="fmeta"><span class="fmeta__k">체크인</span>' + escapeHtml(flight.counter) + '</span>');
    }
    if (!info.length) info.push('<span class="fmeta fmeta--empty">안내 없음</span>');

    return '<article class="' + classes.join(' ') + '" role="listitem" data-flight-id="' + escapeHtml(flight.id) + '">' +
      '<div class="fcell fcell--time">' + timeHtml + '</div>' +
      '<div class="fcell fcell--status"><span class="badge ' + badge.cls + '">' + escapeHtml(badge.label) + '</span>' +
        (flight.demo ? '<span class="tag-sample">샘플</span>' : '') + '</div>' +
      '<div class="fcell fcell--flight">' +
        '<span class="fno">' + escapeHtml(flight.flightNo) + '</span>' +
        '<span class="fair">' + escapeHtml(flight.airlineName || flight.airlineCode) + '</span>' +
        (flight.masterFlightNo && flight.masterFlightNo !== flight.flightNo ? '<span class="fcodeshare">공동운항 ' + escapeHtml(flight.masterFlightNo) + '</span>' : '') +
      '</div>' +
      '<div class="fcell fcell--route">' +
        '<span class="fcity">' + escapeHtml(flight.city || '—') + '</span>' +
        (flight.cityCode ? '<span class="fcode">' + escapeHtml(flight.cityCode) + '</span>' : '') +
      '</div>' +
      '<div class="fcell fcell--place">' +
        (flight.terminalShort ? '<span class="chip chip--terminal" title="' + escapeHtml(flight.terminalLabel || '') + '">' + escapeHtml(flight.terminalShort) + '</span>' : '<span class="fmeta--empty">—</span>') +
      '</div>' +
      '<div class="fcell fcell--info">' + info.join('') + '</div>' +
      '<div class="fcell fcell--pin">' +
        '<button type="button" class="fpin' + (pinned ? ' is-on' : '') + '"' +
          ' data-pin="' + escapeHtml(pinKeyOf(flight)) + '"' +
          ' aria-pressed="' + (pinned ? 'true' : 'false') + '"' +
          ' title="' + (pinned ? '내 항공편 핀 해제' : '내 항공편으로 핀 고정') + '"' +
          ' aria-label="' + escapeHtml(flight.flightNo) + ' ' + (pinned ? '핀 해제' : '핀 고정') + '">' +
          '<span aria-hidden="true">📌</span>' +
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

    var times = '<span class="pin__time">' + escapeHtml(sched || '--:--') + '</span>';
    if (est && est !== sched) {
      times += '<span class="pin__time pin__time--est ' + (flight.delayMinutes > 0 ? 'is-late' : 'is-early') + '">' +
        escapeHtml(est) + '</span>';
    }

    var place = [];
    if (flight && flight.terminalShort) {
      place.push('<span class="chip chip--terminal" title="' + escapeHtml(flight.terminalLabel || '') + '">' +
        escapeHtml(flight.terminalShort) + '</span>');
    }
    if (flight && flight.gate) place.push('<span class="fmeta"><span class="fmeta__k">탑승구</span>' + escapeHtml(flight.gate) + '</span>');
    if (flight && direction === 'dep' && flight.counter) {
      place.push('<span class="fmeta"><span class="fmeta__k">체크인</span>' + escapeHtml(flight.counter) + '</span>');
    }
    if (flight && direction === 'arr' && flight.carousel) {
      place.push('<span class="fmeta"><span class="fmeta__k">수하물</span>' + escapeHtml(flight.carousel) + '</span>');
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
      return;
    }
    section.hidden = false;
    var now = nowMinutes();
    list.innerHTML = pins.map(function (pin) { return pinCardHtml(pin, now); }).join('');
    renderArrivalMine(pins);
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
    if (isLive() && !state.demo && !state.error) {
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

  function renderWindowOptions() {
    var select = document.getElementById('time-window');
    if (!select) return;
    select.innerHTML = TIME_WINDOWS.map(function (item) {
      return '<option value="' + item.id + '">' + escapeHtml(item.label) + '</option>';
    }).join('');
    select.value = state.window;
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
    var counts = countByGroup(state.flights, baseOpts);
    var flights = filterFlights(state.flights, Object.assign({ status: state.status }, baseOpts));

    renderStatusChips(counts);
    renderAirportMeta();

    var fheadRoute = document.getElementById('fhead-route');
    if (fheadRoute) fheadRoute.textContent = state.direction === 'dep' ? '목적지' : '출발지';
    var fheadInfo = document.getElementById('fhead-info');
    if (fheadInfo) fheadInfo.textContent = state.direction === 'dep' ? '탑승구·체크인' : '탑승구·수하물';

    var summary = document.getElementById('result-summary');
    if (summary) summary.textContent = summaryOf(flights, counts.all);

    var pinnedIndex = pinIndex(loadPins());
    list.innerHTML = flights.map(function (flight) {
      return rowHtml(flight, now, { pinned: pinnedIndex });
    }).join('');
    list.setAttribute('aria-busy', state.loading ? 'true' : 'false');
    renderTracker();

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
    renderTerminalTabs();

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
        renderTerminalTabs();
        render();
      });
    }

    var statusWrap = document.getElementById('status-chips');
    if (statusWrap) {
      statusWrap.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-status]');
        if (!btn) return;
        state.status = btn.getAttribute('data-status');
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
          render();
        }, 120);
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          input.value = '';
          state.query = '';
          render();
        }
      });
    }

    var clear = document.getElementById('search-clear');
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) input.value = '';
        state.query = '';
        render();
        if (input) input.focus();
      });
    }

    var windowSelect = document.getElementById('time-window');
    if (windowSelect) {
      windowSelect.addEventListener('change', function () {
        state.window = windowSelect.value;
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
        var btn = event.target && event.target.closest ? event.target.closest('[data-pin]') : null;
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
        var btn = event.target && event.target.closest ? event.target.closest('[data-pin-remove]') : null;
        if (!btn) return;
        removePin(btn.getAttribute('data-pin-remove'));
      });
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
    state: state,
    filterFlights: filterFlights,
    countByGroup: countByGroup,
    matchQuery: matchQuery,
    matchStatusGroup: matchStatusGroup,
    matchTerminal: matchTerminal,
    inTimeWindow: inTimeWindow,
    relativeMinutes: relativeMinutes,
    effectiveOf: effectiveOf,
    compareByTime: compareByTime,
    flightNoKey: flightNoKey,
    normalizeQuery: normalizeQuery,
    formatClock: formatClock,
    statusBadge: statusBadge,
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
    boot: boot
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
