/* =========================================================================
   에어픽(AirPick) — 출국 타임라인 역산기
   -------------------------------------------------------------------------
   출발 시각에서 거꾸로 계산해
     공항 도착 권장 → 체크인·수하물 위탁 마감 → 보안검색·출국심사 →
     탑승 시작 → 탑승구 마감 → 출발
   을 한 번에 보여 줍니다.

   기준값은 guide.html 1장(한눈에 보는 출국 시간표, 2026-12 기준)과 같습니다.
     국제선(인천): 도착 3시간 전, 체크인·수하물 마감 50~60분 전,
                   탑승 시작 30~35분 전, 탑승 마감 10~15분 전
     국내선      : 도착 1시간 전(짐 없으면 40~50분 전), 수속 마감 30분 전,
                   탑승 시작 20분 전, 탑승 마감 10분 전

   이 파일의 계산 부분(compute·progress·RULES)은 DOM 없이도 실행되어
   tests/timeline.test.js 에서 검증합니다.
   ========================================================================= */
(function (global) {
  'use strict';

  var RULES = {
    intl: {
      id: 'intl',
      label: '국제선',
      arrive: 180,
      arriveNoBag: 180,
      counter: 60,
      counterAlt: 50,
      boardStart: 30,
      boardEnd: 15,
      security: '보안검색·출국심사 30~45분'
    },
    dom: {
      id: 'dom',
      label: '국내선',
      arrive: 60,
      arriveNoBag: 50,
      counter: 30,
      counterAlt: 30,
      boardStart: 20,
      boardEnd: 10,
      security: '신분증 확인·보안검색 10~20분'
    }
  };

  /* ------------------------------------------------------------- 도우미 */
  function str(value) {
    if (value === undefined || value === null) return '';
    return String(value).replace(/\u00a0/g, ' ').trim();
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  /* '19:40' · '1940' · '19:40:00' 을 분 단위로 */
  function parseClock(value) {
    var digits = str(value).replace(/[^0-9]/g, '');
    if (digits.length < 3) return null;
    if (digits.length === 3) digits = '0' + digits;
    if (digits.length > 4) digits = digits.slice(-4);
    var hh = parseInt(digits.slice(0, 2), 10);
    var mm = parseInt(digits.slice(2), 10);
    if (isNaN(hh) || isNaN(mm) || hh > 23 || mm > 59) return null;
    return { minutes: hh * 60 + mm, hhmm: pad2(hh) + pad2(mm) };
  }

  function formatClock(minutes) {
    var m = ((Math.round(minutes) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }

  function wrapClock(minutes) {
    var m = Math.round(minutes);
    var dayOffset = 0;
    while (m < 0) {
      m += 1440;
      dayOffset -= 1;
    }
    while (m >= 1440) {
      m -= 1440;
      dayOffset += 1;
    }
    return { clock: pad2(Math.floor(m / 60)) + ':' + pad2(m % 60), dayOffset: dayOffset };
  }

  function durationText(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    if (m < 60) return m + '분';
    var hours = Math.floor(m / 60);
    var rest = m % 60;
    return rest ? hours + '시간 ' + rest + '분' : hours + '시간';
  }

  function lineOf(value) {
    var text = str(value);
    if (text === 'dom' || text === '국내' || text === '국내선' || text === 'DOM') return 'dom';
    return 'intl';
  }

  function isDomesticFlight(flight) {
    if (!flight) return false;
    if (flight.terminalCode === 'DOM') return true;
    if (String(flight.line || '') === '국내') return true;
    return false;
  }

  /* 예정 시각과 변경(예상) 시각 차이 — 자정 넘김 보정 */
  function estimateDelta(scheduledMinutes, estimatedMinutes) {
    if (typeof scheduledMinutes !== 'number' || typeof estimatedMinutes !== 'number') return 0;
    var diff = estimatedMinutes - scheduledMinutes;
    if (diff < -720) diff += 1440;
    if (diff > 720) diff -= 1440;
    return diff;
  }

  /* ------------------------------------------------------------- 계산부 */
  function stepOf(id, label, minutes, note, tone) {
    if (typeof minutes !== 'number' || isNaN(minutes)) {
      return { id: id, label: label, minutes: null, clock: '', dayOffset: 0, note: note || '', tone: tone || '' };
    }
    var wrapped = wrapClock(minutes);
    return {
      id: id,
      label: label,
      minutes: minutes,
      clock: wrapped.clock,
      dayOffset: wrapped.dayOffset,
      note: note || '',
      tone: tone || ''
    };
  }

  /* opts
       time      예정 출발 시각 ('19:40')
       estimated 변경(예상) 시각 (있으면 역산 기준으로 사용)
       line      'intl' | 'dom'
       baggage   위탁수하물 여부(boolean)
       status    운항 상태 코드('canceled' 등, 선택) */
  function compute(opts) {
    var o = opts || {};
    var sched = parseClock(o.time || o.scheduled);
    if (!sched) {
      return { ok: false, reason: 'NO_TIME', steps: [], warnings: [], label: '' };
    }
    var line = lineOf(o.line);
    var rule = RULES[line];
    var baggage = o.baggage === undefined ? true : !!o.baggage;
    var est = parseClock(o.estimated);
    var delta = est ? estimateDelta(sched.minutes, est.minutes) : 0;
    var departureMinutes = sched.minutes + delta;
    var lead = !baggage && rule.arriveNoBag ? rule.arriveNoBag : rule.arrive;

    var steps = [];
    var warnings = [];

    steps.push(stepOf('arrive', '공항 도착 권장', departureMinutes - lead,
      line === 'dom'
        ? (baggage ? '수하물 위탁이 있으면 출발 1시간 전 도착' : '짐이 없으면 출발 40~50분 전 도착도 가능')
        : '체크인·보안검색·출국심사까지 감안한 시각(최소 2시간 30분 전)'));

    steps.push(stepOf('counter',
      line === 'dom' ? '체크인·수하물 위탁 마감' : '체크인·수하물 위탁 마감',
      departureMinutes - rule.counter,
      line === 'dom'
        ? '국내선은 출발 30분 전 마감'
        : (baggage
          ? '대한항공·제주항공·에어서울 60분, 에어부산·트리니티항공 50분 전 마감'
          : '수하물이 없으면 모바일 탑승권으로 카운터 없이 보안검색대로'),
      'warn'));

    steps.push(stepOf('security', '보안검색·출국심사', null, rule.security, ''));

    steps.push(stepOf('board-start', '탑승 시작', departureMinutes - rule.boardStart,
      line === 'dom' ? '출발 20분 전 탑승 시작' : '출발 30~35분 전 탑승 시작 · 탑승구는 이 무렵 확정', ''));

    steps.push(stepOf('board-end', '탑승구 마감', departureMinutes - rule.boardEnd,
      line === 'dom' ? '출발 10분 전 마감' : '출발 10~15분 전 마감 · 마감 뒤에는 탑승할 수 없습니다', 'warn'));

    steps.push(stepOf('departure', '출발', departureMinutes,
      delta
        ? '예정 ' + formatClock(sched.minutes) + ' → 예상 ' + formatClock(departureMinutes)
        : '예정 시각 기준',
      'go'));

    if (str(o.status) === 'canceled') valuesWarning(warnings, '결항된 항공편입니다. 표시된 시각은 참고용입니다.');
    if (str(o.status) === 'diverted') valuesWarning(warnings, '회항한 항공편입니다. 항공사 안내를 확인하세요.');
    if (!baggage && line === 'intl') {
      valuesWarning(warnings, '위탁수하물이 없어도 서류 확인이 필요한 노선은 카운터 방문이 필요합니다.');
    }

    return {
      ok: true,
      line: line,
      lineLabel: rule.label,
      baggage: baggage,
      lead: lead,
      scheduledClock: formatClock(sched.minutes),
      scheduledMinutes: sched.minutes,
      departureClock: formatClock(departureMinutes),
      departureMinutes: departureMinutes,
      delta: delta,
      changed: !!delta,
      steps: steps,
      warnings: warnings
    };
  }

  function valuesWarning(list, message) {
    if (message && list.indexOf(message) === -1) list.push(message);
  }

  /* 지금 시각 기준 다음 단계 — 화면 강조와 문구에 사용 */
  function progress(result, nowMinutes) {
    if (!result || !result.ok) return { index: -1, text: '', tone: '', left: null };
    var now = typeof nowMinutes === 'number' ? nowMinutes : 0;
    var relNow = now - result.departureMinutes;
    if (relNow < -720) relNow += 1440;
    if (relNow > 720) relNow -= 1440;
    if (relNow > 5) {
      return { index: -1, text: '출발 시각이 지났습니다. 다음 편을 확인하세요.', tone: 'past', left: -relNow };
    }
    var next = -1;
    for (var i = 0; i < result.steps.length; i++) {
      var step = result.steps[i];
      if (step.minutes === null) continue;
      if (step.minutes - result.departureMinutes > relNow) {
        next = i;
        break;
      }
    }
    var left = -relNow;
    var parts = [];
    if (left > 0) parts.push('출발까지 ' + durationText(left));
    if (next >= 0) parts.push('다음: ' + result.steps[next].label + ' ' + result.steps[next].clock);
    return {
      index: next,
      text: parts.join(' · '),
      tone: left <= 90 ? 'soon' : '',
      left: left
    };
  }

  /* 한 줄 요약 — 화면 상단 문구 */
  function headline(result) {
    if (!result || !result.ok) return '';
    var parts = [result.scheduledClock + ' 출발'];
    if (result.changed) parts.push('예상 ' + result.departureClock);
    parts.push(result.lineLabel);
    parts.push(result.baggage ? '위탁수하물 있음' : '위탁수하물 없음');
    return parts.join(' · ');
  }

  /* ------------------------------------------------------------- 화면부 */
  var view = { key: 'manual', line: 'intl', baggage: true, time: '', timeEdited: false };
  var manualTouched = false;

  function doc() {
    return typeof document !== 'undefined' ? document : null;
  }

  function byId(id) {
    var d = doc();
    return d ? d.getElementById(id) : null;
  }

  function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nowMinutes() {
    if (global.FlightAPI && global.FlightAPI.kstMinutes) return global.FlightAPI.kstMinutes(new Date());
    var now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  function pinnedDepartures() {
    var App = global.AirportApp;
    if (!App || !App.loadPins) return [];
    return (App.loadPins() || []).filter(function (pin) {
      return pin && pin.direction === 'dep' && pin.snapshot;
    });
  }

  function pinByKey(key) {
    var list = pinnedDepartures();
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === key) return list[i];
    }
    return null;
  }

  function flightLabel(pin) {
    var flight = pin.snapshot || {};
    var airport = (global.getAirport && global.getAirport(pin.airport)) || { short: pin.airport };
    return pin.flightNo + ' · ' + (airport.short || pin.airport) + ' ' + formatClock(
      typeof flight.scheduledMinutes === 'number' ? flight.scheduledMinutes : (parseClock(flight.scheduled) || { minutes: 0 }).minutes
    );
  }

  function setSeg(containerId, attr, value) {
    var box = byId(containerId);
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('[' + attr + ']'), function (btn) {
      var on = btn.getAttribute(attr) === value;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }

  function fillFlightSelect() {
    var select = byId('tl-flight');
    if (!select) return;
    var pins = pinnedDepartures();
    var field = byId('tl-flight-field');
    if (field) field.hidden = pins.length === 0;
    if (!pins.length) {
      select.innerHTML = '<option value="manual">직접 입력</option>';
      return;
    }
    var exists = false;
    var html = ['<option value="manual">직접 입력</option>'];
    pins.forEach(function (pin) {
      if (pin.key === view.key) exists = true;
      html.push('<option value="' + escapeHtml(pin.key) + '">' + escapeHtml(flightLabel(pin)) + '</option>');
    });
    if (!exists && view.key !== 'manual') view.key = 'manual';
    select.innerHTML = html.join('');
    select.value = view.key;
  }

  /* 고른 핀의 출발 시각·국내외 구분·예상 시각을 입력값에 반영 */
  function applyPin(pin, options) {
    if (!pin || !pin.snapshot) return;
    var opts = options || {};
    var flight = pin.snapshot;
    var schedMinutes = typeof flight.scheduledMinutes === 'number'
      ? flight.scheduledMinutes
      : (parseClock(flight.scheduled) || { minutes: null }).minutes;
    if (opts.time !== false && schedMinutes !== null) {
      view.time = formatClock(schedMinutes);
      var input = byId('tl-time');
      if (input) input.value = view.time;
    }
    if (opts.line !== false) {
      view.line = isDomesticFlight(flight) ? 'dom' : 'intl';
      setSeg('tl-line', 'data-line', view.line);
    }

    var note = byId('tl-flight-note');
    if (note) {
      var bits = [];
      if (flight.terminalShort) bits.push(flight.terminalShort);
      if (flight.gate) bits.push('게이트 ' + flight.gate);
      if (flight.counter) bits.push('체크인 ' + flight.counter);
      if (flight.status === 'canceled') bits.push('결항');
      note.textContent = bits.length ? pin.flightNo + ' · ' + bits.join(' · ') : '';
      note.hidden = bits.length === 0;
    }
  }

  function clearPinNote() {
    var note = byId('tl-flight-note');
    if (!note) return;
    note.textContent = '';
    note.hidden = true;
  }

  function currentInput() {
    var input = byId('tl-time');
    var time = input && input.value ? input.value : view.time;
    var pin = view.key !== 'manual' ? pinByKey(view.key) : null;
    var estimated = null;
    if (pin && pin.snapshot) {
      var flight = pin.snapshot;
      var schedMinutes = typeof flight.scheduledMinutes === 'number'
        ? flight.scheduledMinutes
        : (parseClock(flight.scheduled) || { minutes: null }).minutes;
      var parsed = parseClock(time);
      /* 입력한 시각이 핀 편의 예정 시각과 같을 때만 예상 시각을 적용합니다. */
      if (parsed && schedMinutes !== null && parsed.minutes === schedMinutes % 1440 &&
          typeof flight.effectiveMinutes === 'number' && flight.effectiveMinutes !== schedMinutes) {
        estimated = formatClock(flight.effectiveMinutes);
      }
    }
    return {
      time: time,
      line: view.line,
      baggage: view.baggage,
      estimated: estimated,
      status: pin && pin.snapshot ? pin.snapshot.status : ''
    };
  }

  function renderSteps(result, prog) {
    var box = byId('tl-steps');
    if (!box) return;
    if (!result.ok) {
      box.innerHTML = '<li class="tl__empty">출발 시각을 입력하면 순서대로 계산합니다.</li>';
      return;
    }
    var html = [];
    result.steps.forEach(function (step, i) {
      var cls = ['tl__step', 'tl__step--' + step.id];
      if (step.tone) cls.push('is-' + step.tone);
      if (i === prog.index) cls.push('is-next');
      if (prog.index >= 0 && i < prog.index && step.minutes !== null) cls.push('is-past');
      var clock = step.clock
        ? '<span class="tl__clock">' + escapeHtml(step.clock) + '</span>' +
          (step.dayOffset < 0 ? '<span class="tl__day">전날</span>' : '')
        : '<span class="tl__clock tl__clock--span">구간</span>';
      html.push('<li class="' + cls.join(' ') + '" data-step="' + escapeHtml(step.id) + '">' +
        clock +
        '<div class="tl__body">' +
          '<strong>' + escapeHtml(step.label) + '</strong>' +
          (step.note ? '<span class="tl__note">' + escapeHtml(step.note) + '</span>' : '') +
        '</div>' +
      '</li>');
    });
    box.innerHTML = html.join('');
  }

  function render() {
    if (!doc()) return;
    saveShared();
    var result = compute(currentInput());
    var summary = byId('tl-summary');
    var nowBox = byId('tl-now');
    var warnBox = byId('tl-warn');
    var prog = progress(result, nowMinutes());

    renderSteps(result, prog);

    if (summary) {
      summary.textContent = result.ok
        ? headline(result) + ' → 공항 도착 ' + (result.steps[0] ? result.steps[0].clock : '') +
          (result.steps[0] && result.steps[0].dayOffset < 0 ? ' (전날)' : '')
        : '출발 시각을 입력해 주세요.';
    }
    if (nowBox) {
      nowBox.textContent = result.ok ? prog.text : '';
      nowBox.hidden = !result.ok || !prog.text;
      nowBox.className = 'tl__now' + (prog.tone ? ' is-' + prog.tone : '');
    }
    if (warnBox) {
      warnBox.innerHTML = result.warnings.map(function (message) {
        return '<p>' + escapeHtml(message) + '</p>';
      }).join('');
      warnBox.hidden = !result.warnings.length;
    }
  }

  /* 여행자 도구(travel.html)의 출국 D-Day 캘린더(#dday-calendar)가 읽을 수 있도록
     마지막 출발 시각·국내외 구분을 브라우저에만 저장합니다. 서버로 보내지 않습니다. */
  var SHARED_KEY = 'airpick.timeline.v1';
  function saveShared() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      localStorage.setItem(SHARED_KEY, JSON.stringify({
        v: 1,
        time: view.time || '',
        line: view.line || 'intl',
        baggage: !!view.baggage,
        savedAt: new Date().toISOString()
      }));
    } catch (err) { /* 저장할 수 없는 브라우저에서는 조용히 넘어갑니다. */ }
  }

  function syncFromForm() {
    var input = byId('tl-time');
    if (input && input.value) view.time = input.value;
    view.timeEdited = true;
    manualTouched = true;
    render();
  }

  /* 항공편 선택이 바뀌었을 때: 시각·국내외 구분을 다시 채웁니다. */
  function selectFlight() {
    var select = byId('tl-flight');
    if (!select) return;
    view.key = select.value || 'manual';
    view.timeEdited = false;
    manualTouched = true;
    if (view.key !== 'manual') {
      var pin = pinByKey(view.key);
      if (pin) applyPin(pin, { time: true });
      else clearPinNote();
    } else {
      clearPinNote();
    }
    render();
  }

  function refresh() {
    if (!doc()) return;
    fillFlightSelect();
    if (!manualTouched && view.key === 'manual') {
      var pins = pinnedDepartures();
      if (pins.length) {
        view.key = pins[0].key;
        var select = byId('tl-flight');
        if (select) select.value = view.key;
        applyPin(pins[0], { time: true });
      }
    }
    /* 운항표 갱신으로 핀 스냅샷이 바뀌면 게이트·체크인 안내도 따라 갱신합니다.
       국내·국제 구분은 사용자가 고른 값을 유지합니다. */
    var pin = view.key !== 'manual' ? pinByKey(view.key) : null;
    if (pin) applyPin(pin, { time: !view.timeEdited, line: false });
    render();
  }

  /* 핀 카드의 ‘출국 타임라인 →’ 링크에서 호출 */
  function selectPin(key) {
    var pin = pinByKey(key);
    if (!pin) return;
    view.key = pin.key;
    view.timeEdited = false;
    manualTouched = true;
    var select = byId('tl-flight');
    if (select) select.value = pin.key;
    applyPin(pin, { time: true });
    render();
  }

  function mount() {
    var form = byId('tl-form');
    if (!form) return;

    fillFlightSelect();
    refresh();

    var select = byId('tl-flight');
    if (select) select.addEventListener('change', selectFlight);

    var input = byId('tl-time');
    if (input) {
      input.addEventListener('input', syncFromForm);
      input.addEventListener('change', syncFromForm);
    }

    var lineBox = byId('tl-line');
    if (lineBox) {
      lineBox.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-line]') : null;
        if (!btn) return;
        view.line = lineOf(btn.getAttribute('data-line'));
        manualTouched = true;
        setSeg('tl-line', 'data-line', view.line);
        render();
      });
    }

    var bagBox = byId('tl-bag');
    if (bagBox) {
      bagBox.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-bag]') : null;
        if (!btn) return;
        view.baggage = btn.getAttribute('data-bag') === 'yes';
        manualTouched = true;
        setSeg('tl-bag', 'data-bag', view.baggage ? 'yes' : 'no');
        render();
      });
    }

    var reset = byId('tl-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        manualTouched = false;
        view.key = 'manual';
        view.line = 'intl';
        view.baggage = true;
        view.time = '';
        view.timeEdited = false;
        if (input) input.value = '';
        if (select) select.value = 'manual';
        clearPinNote();
        setSeg('tl-line', 'data-line', view.line);
        setSeg('tl-bag', 'data-bag', 'yes');
        refresh();
      });
    }
  }

  var DepartureTimeline = {
    RULES: RULES,
    SHARED_KEY: SHARED_KEY,
    compute: compute,
    progress: progress,
    headline: headline,
    parseClock: parseClock,
    formatClock: formatClock,
    wrapClock: wrapClock,
    durationText: durationText,
    lineOf: lineOf,
    isDomesticFlight: isDomesticFlight,
    estimateDelta: estimateDelta,
    render: render,
    refresh: refresh,
    selectPin: selectPin,
    mount: mount
  };

  global.DepartureTimeline = DepartureTimeline;
  if (typeof module !== 'undefined' && module.exports) module.exports = DepartureTimeline;

  if (doc()) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        mount();
        setTimeout(refresh, 1200); /* 핀 목록이 준비된 뒤 한 번 더 맞춥니다. */
      });
    } else {
      mount();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
