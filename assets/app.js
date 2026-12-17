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
  function rowHtml(flight, nowMinutes) {
    var badge = statusBadge(flight);
    var isPast = relativeMinutes(flight, nowMinutes || 0) < -10;
    var classes = ['frow', 'frow--' + badge.group];
    if (isPast) classes.push('is-past');
    if (flight.demo) classes.push('is-demo');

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
      '</article>';
  }

  /* --------------------------------------------------------------- DOM 연결 */
  function isLive() {
    var cfg = global.CONFIG || {};
    return !!(cfg.PROXY_URL && String(cfg.PROXY_URL).trim());
  }

  function currentAirport() {
    return (global.getAirport && global.getAirport(state.airport)) || { code: state.airport, name: state.airport };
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

    list.innerHTML = flights.map(function (flight) { return rowHtml(flight, now); }).join('');
    list.setAttribute('aria-busy', state.loading ? 'true' : 'false');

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

    syncUrl();
    load();

    var cfg = global.CONFIG || {};
    if (isLive() && cfg.REFRESH_MS > 0) {
      setInterval(function () {
        if (typeof document !== 'undefined' && document.hidden) return;
        load();
      }, cfg.REFRESH_MS);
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
