/* =========================================================================
   에어픽(AirPick) · 출국 D-Day 캘린더(.ics) 저장기
   -------------------------------------------------------------------------
   · 순수 계산 로직(DdayCalendar)과 화면 연결(DdayUI)을 나눠 둡니다.
     계산 로직만 tests/dday-ics.test.js 에서 그대로 검증합니다.
   · 기준(2026-12-19 확인 — guide.html 출국 시간표, 인천공항 출국 안내, 항공사 체크인 마감 안내)
       - 여권·입국서류 최종 점검: 출발 7일 전(D-7) 09:00
       - 짐 싸기·기내 반입 물품 점검: 출발 3일 전(D-3) 19:00
       - 모바일 체크인: 출발 24시간 전 (항공사에 따라 48~24시간 전에 열림)
       - 공항 도착 권장: 국제선 출발 3시간 전, 국내선 출발 1시간 전
       - 체크인·수하물 위탁 마감: 국제선 60분 전, 국내선 30분 전
       - 탑승 시작: 국제선 30분 전, 국내선 20분 전 · 탑승구 마감: 국제선 15분 전, 국내선 10분 전
   · 캘린더 파일은 RFC 5545(iCalendar) 표준을 따릅니다.
       - 줄바꿈 CRLF, 75옥텟 넘는 줄은 이어 붙이기, TEXT 값 이스케이프
       - 시간은 UTC(Z) 표기 — 한국은 서머타임이 없어 KST(UTC+9)에서 9시간을 뺍니다.
   · 입력값은 이 브라우저(localStorage airpick.dday.v1)에만 저장하고 서버로 보내지 않습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var KST_OFFSET_MIN = 540; /* UTC+9 */
  var MIN_MS = 60 * 1000;
  var DAY_MS = 24 * 60 * MIN_MS;
  var ICS_SITE = 'https://airpick-kr.github.io/';

  var RULES = {
    intl: {
      id: 'intl', label: '국제선',
      docsDaysBefore: 7, packingDaysBefore: 3, checkinHoursBefore: 24,
      arriveBeforeMin: 180, counterBeforeMin: 60, boardStartBeforeMin: 30, boardBeforeMin: 15
    },
    dom: {
      id: 'dom', label: '국내선',
      docsDaysBefore: 7, packingDaysBefore: 3, checkinHoursBefore: 24,
      arriveBeforeMin: 60, counterBeforeMin: 30, boardStartBeforeMin: 20, boardBeforeMin: 10
    }
  };

  var AIRPORTS = [
    { id: 'ICN', code: 'ICN', label: '인천국제공항', short: '인천' },
    { id: 'GMP', code: 'GMP', label: '김포국제공항', short: '김포' },
    { id: 'PUS', code: 'PUS', label: '김해국제공항', short: '김해' }
  ];

  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  function str(value) {
    if (value === undefined || value === null) return '';
    return String(value).replace(/\u00a0/g, ' ').trim();
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function pad4(n) { return ('000' + n).slice(-4); }

  function parseDate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(value));
    if (!m) return null;
    var y = parseInt(m[1], 10), mo = parseInt(m[2], 10), d = parseInt(m[3], 10);
    var ms = Date.UTC(y, mo - 1, d);
    var check = new Date(ms);
    if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
    return { y: y, m: mo, d: d, ms: ms };
  }

  function parseTime(value) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(str(value));
    if (!m) return null;
    var hh = parseInt(m[1], 10), mm = parseInt(m[2], 10);
    if (hh > 23 || mm > 59) return null;
    return { hh: hh, mm: mm, minutes: hh * 60 + mm };
  }

  /* 한국 시간(KST) 벽시계를 Date.UTC 기준의 숫자(ms)로 다룹니다.
     이 값에 분을 더하면 서머타임·브라우저 시간대와 무관하게 KST 달력 계산이 됩니다. */
  function wallOf(dateStr, timeStr) {
    var d = parseDate(dateStr), t = parseTime(timeStr);
    if (!d || !t) return null;
    return d.ms + t.minutes * MIN_MS;
  }

  function dayStart(wallMs) { return Math.floor(wallMs / DAY_MS) * DAY_MS; }

  function formatWall(wallMs) {
    var d = new Date(wallMs);
    return pad4(d.getUTCFullYear()) + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()) +
      ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes());
  }

  function formatKorean(wallMs, timeOnly) {
    var d = new Date(wallMs);
    var clock = pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes());
    if (timeOnly) return clock;
    return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일 (' + WEEKDAYS[d.getUTCDay()] + ') ' + clock;
  }

  function findAirport(id) {
    var code = str(id).toUpperCase();
    for (var i = 0; i < AIRPORTS.length; i++) {
      if (AIRPORTS[i].id === code) return AIRPORTS[i];
    }
    return null;
  }

  function lineOf(value) { return str(value).toLowerCase() === 'dom' ? 'dom' : 'intl'; }

  function cleanFlight(value) {
    return str(value).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  }

  function cleanDest(value, line) {
    var text = str(value).slice(0, 40);
    if (text) return text;
    return line === 'dom' ? '국내 목적지' : '해외 목적지';
  }

  function validate(input) {
    var errors = [];
    if (!input || typeof input !== 'object') return ['출발 날짜와 시각을 입력해 주세요.'];
    if (!parseDate(input.date)) errors.push('출발 날짜를 선택해 주세요.');
    if (!parseTime(input.time)) errors.push('출발 시각을 입력해 주세요.');
    if (errors.length) return errors;
    var dep = wallOf(input.date, input.time);
    var hasReturnDate = str(input.returnDate).length > 0;
    var hasReturnTime = str(input.returnTime).length > 0;
    if (hasReturnDate || hasReturnTime) {
      if (!parseDate(input.returnDate) || !parseTime(input.returnTime)) {
        errors.push('귀국 도착 날짜와 시각을 함께 입력해 주세요.');
      } else if (wallOf(input.returnDate, input.returnTime) <= dep) {
        errors.push('귀국 도착 일시는 출발 일시보다 뒤여야 합니다.');
      }
    }
    return errors;
  }

  /**
   * @param {Object} input
   *   date        'YYYY-MM-DD' 출발 날짜(KST)
   *   time        'HH:MM'      출발 시각(KST)
   *   flight      항공편명(선택)
   *   dest        목적지(선택)
   *   airport     'ICN' | 'GMP' | 'PUS' (출발 공항, 기본 ICN)
   *   line        'intl' | 'dom'
   *   returnDate  'YYYY-MM-DD' 귀국 도착 날짜(선택)
   *   returnTime  'HH:MM'      귀국 도착 시각(선택)
   */
  function buildEvents(input) {
    input = input || {};
    var errors = validate(input);
    if (errors.length) return { ok: false, errors: errors, events: [] };

    var line = lineOf(input.line);
    var rule = RULES[line];
    var airport = findAirport(input.airport) || AIRPORTS[0];
    var depMs = wallOf(input.date, input.time);
    var flight = cleanFlight(input.flight);
    var dest = cleanDest(input.dest, line);
    var route = airport.short + ' → ' + dest;
    var flightTag = flight ? ' (' + flight + ')' : '';
    var events = [];

    function add(id, badge, title, start, minutes, description, alarmMin, location) {
      events.push({
        id: id,
        badge: badge,
        title: title,
        start: start,
        end: start + (minutes || 30) * MIN_MS,
        description: description,
        alarmMin: typeof alarmMin === 'number' ? alarmMin : -1,
        location: location || ''
      });
    }

    /* 1) D-7 여권·입국서류 */
    var docsStart = dayStart(depMs - rule.docsDaysBefore * DAY_MS) + 9 * 60 * MIN_MS;
    add('docs', 'D-' + rule.docsDaysBefore, '여권·입국서류 최종 점검' + flightTag, docsStart, 30, [
      '여권 유효기간이 6개월 이상 남았는지 확인하세요.',
      line === 'dom'
        ? '국내선은 신분증(주민등록증·운전면허증·여권)을 챙기세요.'
        : dest + ' 입국에 필요한 비자·전자여행허가(ESTA·ETA·Visit Japan Web 등)와 입국서류를 확인하세요.',
      '항공권 영문 이름, 여행자보험, eSIM·로밍 준비도 함께 확인하세요.',
      '출국 체크리스트: ' + ICS_SITE + 'travel.html#checklist'
    ].join('\n'));

    /* 2) D-3 짐 싸기 */
    var packingStart = dayStart(depMs - rule.packingDaysBefore * DAY_MS) + 19 * 60 * MIN_MS;
    add('packing', 'D-' + rule.packingDaysBefore, '짐 싸기·기내 반입 물품 점검' + flightTag, packingStart, 30, [
      '보조배터리는 기내 휴대만 가능(1인 2개·개당 160Wh 이하)하고 위탁 가방에는 넣지 마세요.',
      '기내 액체류는 100ml 이하 용기, 1L 투명 지퍼백 1개에 담으세요.',
      '라이터·성냥은 몸에 1개만, 위탁 가방에는 넣지 마세요.',
      '스마트 패킹·반입 판정기: ' + ICS_SITE + 'travel.html#packing'
    ].join('\n'));

    /* 3) D-24시간 모바일 체크인 */
    var checkinStart = depMs - rule.checkinHoursBefore * 60 * MIN_MS;
    add('checkin', 'D-' + rule.checkinHoursBefore + '시간', '모바일 체크인·좌석 지정' + flightTag, checkinStart, 30, [
      '항공사 앱·홈페이지에서 모바일 체크인을 하고 탑승권을 휴대폰에 저장하세요.',
      '항공사에 따라 체크인 오픈 시각이 출발 48~24시간 전으로 다를 수 있습니다.',
      '탑승권·e-티켓은 오프라인에서도 열리도록 화면 캡처나 PDF로도 보관하세요.',
      '출국 체크리스트: ' + ICS_SITE + 'travel.html#checklist'
    ].join('\n'));

    /* 4) 공항 도착 권장 */
    var arriveStart = depMs - rule.arriveBeforeMin * MIN_MS;
    var arriveBadge = rule.arriveBeforeMin % 60 === 0
      ? 'D-' + (rule.arriveBeforeMin / 60) + '시간'
      : 'D-' + rule.arriveBeforeMin + '분';
    add('arrive', arriveBadge, '공항 도착 권장 — ' + airport.label, arriveStart, 30, [
      '출발 ' + str(input.time) + ' 기준 공항 도착 권장 시각입니다.',
      '체크인·수하물 위탁 마감 ' + rule.counterBeforeMin + '분 전, 탑승 시작 ' + rule.boardStartBeforeMin +
        '분 전, 탑승구 마감 ' + rule.boardBeforeMin + '분 전입니다.',
      '성수기·연휴·서류 확인이 필요하면 30분~1시간 더 일찍 도착하세요.',
      '출국 타임라인 역산기: ' + ICS_SITE + 'index.html#timeline',
      '공항 주차비 계산기: ' + ICS_SITE + 'travel.html#parking'
    ].join('\n'), 30, airport.label + ' (' + airport.code + ')');

    /* 5) 체크인·수하물 위탁 마감 */
    var counterStart = depMs - rule.counterBeforeMin * MIN_MS;
    add('counter', 'D-' + rule.counterBeforeMin + '분', '체크인·수하물 위탁 마감', counterStart, 20, [
      line === 'dom'
        ? '국내선 체크인·수하물 위탁은 보통 출발 30분 전에 마감합니다.'
        : '국제선 체크인 카운터는 보통 출발 60분 전에 마감합니다(항공사에 따라 50분 전).',
      '탑승구 번호와 터미널을 확인하세요.'
    ].join('\n'), -1, airport.label + ' (' + airport.code + ')');

    /* 6) 탑승구 마감 */
    var boardStart = depMs - rule.boardBeforeMin * MIN_MS;
    add('board', 'D-' + rule.boardBeforeMin + '분', '탑승구 마감 (탑승 시작 ' + rule.boardStartBeforeMin + '분 전)', boardStart, 15, [
      '탑승 시작은 출발 ' + rule.boardStartBeforeMin + '분 전입니다.',
      '탑승구는 수시로 바뀌므로 공항 안내 화면과 항공사 앱 알림을 함께 확인하세요.'
    ].join('\n'), -1, airport.label + ' (' + airport.code + ')');

    /* 7) 출발 */
    add('depart', '출발', '✈ ' + (flight || '출국편') + ' 출발 — ' + route, depMs, 30, [
      '출발 ' + str(input.date) + ' ' + str(input.time) + ' (KST)',
      '항공편: ' + (flight || '미입력') + ' · 목적지: ' + dest + ' · 출발: ' + airport.label + ' (' + airport.code + ')',
      '출국 타임라인 역산기: ' + ICS_SITE + 'index.html#timeline'
    ].join('\n'), 120, airport.label + ' (' + airport.code + ')');

    /* 8) 귀국 도착 (선택) */
    var retDate = str(input.returnDate), retTime = str(input.returnTime);
    if (retDate && retTime) {
      var retMs = wallOf(retDate, retTime);
      add('return', '귀국', '귀국 도착 — ' + dest + ' → ' + airport.short, retMs, 60, [
        '귀국 도착 ' + retDate + ' ' + retTime + ' (KST)',
        '입국심사·수하물 수취에 1시간 정도 여유를 두세요.',
        '공항 주차비 계산기에 이 일시를 넣으면 주차 기간을 채울 수 있습니다: ' + ICS_SITE + 'travel.html#parking'
      ].join('\n'), 30, airport.label + ' (' + airport.code + ')');
    }

    events.sort(function (a, b) { return a.start - b.start; });

    return {
      ok: true,
      errors: [],
      line: line,
      rule: rule,
      airport: airport,
      flight: flight,
      dest: dest,
      departMs: depMs,
      events: events
    };
  }

  /* ------------------------------------------------ 주차 계산기 연동(주차 기간) */
  /**
   * 공항 도착 권장 시각(입차)부터 귀국 도착 1시간 뒤(출차)까지.
   * 주차 계산기는 일(24시간)과 시간(0~23)만 받으므로 분 단위는 시간으로 올림합니다.
   */
  function computeParkingWindow(input) {
    input = input || {};
    var errors = validate(input);
    if (errors.length) return null;
    var retDate = str(input.returnDate), retTime = str(input.returnTime);
    if (!retDate || !retTime) return null;
    var rule = RULES[lineOf(input.line)];
    var depMs = wallOf(input.date, input.time);
    var entry = depMs - rule.arriveBeforeMin * MIN_MS;
    var ret = wallOf(retDate, retTime);
    var exit = ret + 60 * MIN_MS; /* 입국심사·수하물 1시간 여유 */
    if (exit <= entry) return null;
    var totalMinutes = Math.round((exit - entry) / MIN_MS);
    var days = Math.floor(totalMinutes / 1440);
    var restMinutes = totalMinutes % 1440;
    var hours = Math.ceil(restMinutes / 60);
    if (hours === 24) {
      days += 1;
      hours = 0;
    }
    return {
      entryWall: entry,
      exitWall: exit,
      totalMinutes: totalMinutes,
      days: days,
      hours: hours,
      restMinutes: restMinutes,
      entryWeekday: new Date(entry).getUTCDay(),
      exitWeekday: new Date(exit).getUTCDay()
    };
  }

  /* ------------------------------------------------------------ iCalendar */
  function escapeText(value) {
    return str(value)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n');
  }

  function utf8Bytes(ch) {
    var code = ch.charCodeAt(0);
    if (code < 0x80) return 1;
    if (code < 0x800) return 2;
    if (code >= 0xD800 && code <= 0xDBFF) return 4; /* 서로게이트 쌍은 4바이트 */
    if (code >= 0xDC00 && code <= 0xDFFF) return 0;
    return 3;
  }

  /* RFC 5545 3.1: 내용 줄은 75옥텟을 넘지 않게 접고, 이어지는 줄은 공백 1개로 시작합니다. */
  function foldLine(line) {
    var lines = [];
    var current = '';
    var bytes = 0;
    var limit = 75;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      var b = utf8Bytes(ch);
      if (bytes + b > limit && current.length) {
        lines.push(current);
        current = ' ';
        bytes = 1;
        limit = 75;
      }
      current += ch;
      bytes += b;
    }
    lines.push(current);
    return lines;
  }

  function utcStampFromWall(wallMs) {
    var d = new Date(wallMs - KST_OFFSET_MIN * MIN_MS);
    return pad4(d.getUTCFullYear()) + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) +
      'T' + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }

  function utcStampFromEpoch(value) {
    var ms = value instanceof Date ? value.getTime() : Number(value);
    if (!isFinite(ms)) ms = Date.now();
    var d = new Date(ms);
    return pad4(d.getUTCFullYear()) + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) +
      'T' + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }

  function uidToken(value) {
    return str(value).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  }
  function fileName(input) {
    input = input || {};
    var date = parseDate(input.date);
    var token = uidToken(input.flight);
    if (!date) return 'airpick-dday.ics';
    return 'airpick-dday-' + pad4(date.y) + pad2(date.m) + pad2(date.d) + (token ? '-' + token : '') + '.ics';
  }

  function buildIcs(input, options) {
    options = options || {};
    var built = buildEvents(input);
    if (!built.ok) return '';

    var date = parseDate(input.date);
    var time = parseTime(input.time);
    var flight = built.flight;
    var uidBase = 'airpick-dday-' + pad4(date.y) + pad2(date.m) + pad2(date.d) + '-' +
      pad2(time.hh) + pad2(time.mm) + (flight ? '-' + uidToken(flight) : '');
    var dtstamp = utcStampFromEpoch(options.now !== undefined ? options.now : Date.now());
    var calendarName = '에어픽 출국 D-Day' + (flight ? ' ' + flight : '') + ' — ' + built.dest;

    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AirPick//D-Day Calendar//KO',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:' + escapeText(calendarName),
      'X-WR-TIMEZONE:Asia/Seoul'
    ];

    for (var i = 0; i < built.events.length; i++) {
      var ev = built.events[i];
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + uidBase + '-' + ev.id + '@airpick-kr.github.io');
      lines.push('DTSTAMP:' + dtstamp);
      lines.push('DTSTART:' + utcStampFromWall(ev.start));
      lines.push('DTEND:' + utcStampFromWall(ev.end));
      lines.push('SUMMARY:' + escapeText(ev.title));
      lines.push('DESCRIPTION:' + escapeText(ev.description));
      if (ev.location) lines.push('LOCATION:' + escapeText(ev.location));
      if (ev.alarmMin >= 0) {
        lines.push('BEGIN:VALARM');
        lines.push('ACTION:DISPLAY');
        lines.push('DESCRIPTION:' + escapeText(ev.title));
        lines.push('TRIGGER:' + (ev.alarmMin === 0 ? 'PT0S' : '-PT' + ev.alarmMin + 'M'));
        lines.push('END:VALARM');
      }
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');

    var out = [];
    for (var l = 0; l < lines.length; l++) {
      var folded = foldLine(lines[l]);
      for (var f = 0; f < folded.length; f++) out.push(folded[f]);
    }
    return out.join('\r\n') + '\r\n';
  }

  var api = {
    RULES: RULES,
    AIRPORTS: AIRPORTS,
    KST_OFFSET_MIN: KST_OFFSET_MIN,
    parseDate: parseDate,
    parseTime: parseTime,
    wallOf: wallOf,
    formatWall: formatWall,
    formatKorean: formatKorean,
    findAirport: findAirport,
    lineOf: lineOf,
    validate: validate,
    buildEvents: buildEvents,
    computeParkingWindow: computeParkingWindow,
    escapeText: escapeText,
    foldLine: foldLine,
    utcStampFromWall: utcStampFromWall,
    fileName: fileName,
    buildIcs: buildIcs
  };
  g.DdayCalendar = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var SAVE_KEY = 'airpick.dday.v1';
  var TIMELINE_KEY = 'airpick.timeline.v1';
  var uiState = { line: 'intl' };

  function el(id) { return document.getElementById(id); }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function readJson(key) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function writeJson(key, value) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* 저장할 수 없는 브라우저는 무시 */ }
  }

  function readForm() {
    return {
      date: el('dday-date') ? el('dday-date').value : '',
      time: el('dday-time') ? el('dday-time').value : '',
      flight: el('dday-flight') ? el('dday-flight').value : '',
      dest: el('dday-dest') ? el('dday-dest').value : '',
      airport: el('dday-airport') ? el('dday-airport').value : 'ICN',
      line: uiState.line,
      returnDate: el('dday-return-date') ? el('dday-return-date').value : '',
      returnTime: el('dday-return-time') ? el('dday-return-time').value : ''
    };
  }

  function persist() {
    var input = readForm();
    writeJson(SAVE_KEY, {
      v: 1,
      date: input.date,
      time: input.time,
      flight: input.flight,
      dest: input.dest,
      airport: input.airport,
      line: input.line,
      returnDate: input.returnDate,
      returnTime: input.returnTime,
      savedAt: new Date().toISOString()
    });
  }

  function setLine(line) {
    uiState.line = line === 'dom' ? 'dom' : 'intl';
    var box = el('dday-line');
    if (!box) return;
    var btns = box.querySelectorAll('[data-dday-line]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-dday-line') === uiState.line;
      btns[i].setAttribute('aria-checked', on ? 'true' : 'false');
      btns[i].className = 'chip chip--filter' + (on ? ' is-active' : '');
    }
  }

  function render() {
    var box = el('dday-result');
    if (!box) return;
    var input = readForm();
    var built = buildEvents(input);

    if (!built.ok) {
      box.innerHTML =
        '<p class="result__empty">출발 날짜와 시각을 넣으면 캘린더에 들어갈 일정이 여기에 표시됩니다.<br />' +
        '<span class="muted">' + escapeHtml(built.errors[0] || '') + ' 입력한 내용은 서버로 전송되지 않고 이 브라우저 안에서만 만들어집니다.</span></p>' +
        '<ul class="result__lines">' +
        '<li><span>여권·입국서류 최종 점검</span><strong>D-7</strong></li>' +
        '<li><span>짐 싸기·기내 반입 점검</span><strong>D-3</strong></li>' +
        '<li><span>모바일 체크인</span><strong>출발 24시간 전</strong></li>' +
        '<li><span>공항 도착 권장</span><strong>국제선 D-3시간 · 국내선 D-1시간</strong></li>' +
        '<li><span>체크인·탑승구 마감</span><strong>D-60분 · D-15분 (국제선)</strong></li>' +
        '</ul>';
      return;
    }

    var d = built.rule;
    var html = '<div class="result__head">';
    html += '<p class="result__label">출국 D-Day 캘린더 미리보기</p>';
    html += '<p class="result__big result__big--dday">' + escapeHtml(formatKorean(built.departMs)) + '</p>';
    html += '<p class="result__sub">' + escapeHtml(
      (built.flight ? built.flight + ' · ' : '') + built.airport.short + '(' + built.airport.code + ') → ' +
      built.dest + ' · ' + d.label) + '</p>';
    html += '<p class="result__pill result__pill--ok">일정 ' + built.events.length + '개 · ' + escapeHtml(fileName(input)) + '</p>';
    html += '</div>';

    html += '<h3 class="result__title">캘린더에 들어갈 일정 (한국 시간 KST)</h3><ul class="dday__events">';
    for (var i = 0; i < built.events.length; i++) {
      var ev = built.events[i];
      html += '<li class="dday__event dday__event--' + ev.id + '">' +
        '<span class="dday__badge">' + escapeHtml(ev.badge) + '</span>' +
        '<div class="dday__body"><strong>' + escapeHtml(ev.title) + '</strong>' +
        '<p class="dday__when">' + escapeHtml(formatKorean(ev.start)) + ' – ' + escapeHtml(formatKorean(ev.end, true)) + '</p></div></li>';
    }
    html += '</ul>';

    html += '<p class="dday__hint">내려받은 .ics 파일을 누르면 iPhone·Android·Google 캘린더에 일정이 한 번에 등록됩니다. ' +
      '일정 시각은 입력한 출발 일시(KST)로 계산한 예상값입니다.</p>';
    html += '<p class="dday__hint"><a class="ghost dday__direct" download="' + escapeHtml(fileName(input)) +
      '" href="data:text/calendar;charset=utf-8,' + encodeURIComponent(buildIcs(input, { now: Date.now() })) +
      '">자동 내려받기가 안 될 때 — .ics 파일 직접 열기</a></p>';

    box.innerHTML = html;
  }

  function download() {
    var input = readForm();
    var built = buildEvents(input);
    var status = el('dday-status');
    if (!built.ok) {
      render();
      if (status) status.textContent = built.errors.join(' ');
      return false;
    }
    var ics = buildIcs(input, { now: Date.now() });
    var name = fileName(input);
    var done = false;
    try {
      var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      var url = (window.URL || window.webkitURL).createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        try { (window.URL || window.webkitURL).revokeObjectURL(url); } catch (e) { /* ignore */ }
      }, 1500);
      done = true;
    } catch (e) {
      done = false;
    }
    if (status) {
      status.textContent = done
        ? name + ' 파일을 내려받았습니다. 내려받은 파일을 눌러 캘린더에 추가하세요. (iPhone: 파일 앱 → 파일 탭 → 캘린더 추가 / Android: 다운로드 알림 → 캘린더 / Google 캘린더: 설정 → 가져오기)'
        : '이 브라우저에서는 자동 내려받기가 막혔습니다. 미리보기 아래의 ‘.ics 파일 직접 열기’를 눌러 저장하세요.';
    }
    return done;
  }

  function dispatch(node, type) {
    try {
      var event;
      if (typeof Event === 'function') {
        event = new Event(type, { bubbles: true });
      } else {
        event = document.createEvent('Event');
        event.initEvent(type, true, true);
      }
      node.dispatchEvent(event);
    } catch (e) { /* ignore */ }
  }

  function pickParkingLot(airportId, line) {
    if (airportId === 'GMP') return line === 'dom' ? 'GMP:dom' : 'GMP:intl';
    if (airportId === 'PUS') return 'PUS:P1P2';
    return 'ICN:T1:long';
  }

  function applyParking() {
    var input = readForm();
    var win = computeParkingWindow(input);
    var status = el('dday-status');
    if (!win) {
      if (status) {
        status.textContent = '귀국 날짜와 도착 시각을 함께 넣으면 공항 도착 권장 시각(입차)부터 귀국 도착 1시간 뒤(출차)까지를 계산해 공항 주차비 계산기에 채워 줍니다.';
      }
      return false;
    }
    var airport = el('park-airport');
    if (airport) {
      airport.value = input.airport;
      dispatch(airport, 'change');
    }
    var lot = el('park-lot');
    if (lot && lot.options.length) {
      var want = pickParkingLot(input.airport, input.line);
      var found = false;
      for (var i = 0; i < lot.options.length; i++) {
        if (lot.options[i].value === want) { found = true; break; }
      }
      lot.value = found ? want : lot.options[0].value;
      dispatch(lot, 'change');
    }
    var weekday = el('park-weekday');
    if (weekday) weekday.value = String(win.entryWeekday);
    var days = el('park-days');
    if (days) days.value = String(win.days);
    var hours = el('park-hours');
    if (hours) hours.value = String(win.hours);
    var form = el('park-form');
    if (form) dispatch(form, 'input');

    if (status) {
      status.textContent = '공항 주차비 계산기에 ' + win.days + '일 ' + win.hours + '시간(입차 ' +
        formatKorean(win.entryWall) + ', 출차 ' + formatKorean(win.exitWall) + ')을 채웠습니다.';
    }
    var target = el('parking');
    if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try { if (history && history.replaceState) history.replaceState(null, '', '#parking'); } catch (e) { /* ignore */ }
    return true;
  }

  function restore() {
    var saved = readJson(SAVE_KEY);
    if (saved && typeof saved === 'object') {
      if (el('dday-date') && saved.date) el('dday-date').value = saved.date;
      if (el('dday-time') && saved.time) el('dday-time').value = saved.time;
      if (el('dday-flight') && saved.flight) el('dday-flight').value = saved.flight;
      if (el('dday-dest') && saved.dest) el('dday-dest').value = saved.dest;
      if (el('dday-airport') && findAirport(saved.airport)) el('dday-airport').value = saved.airport;
      if (el('dday-return-date') && saved.returnDate) el('dday-return-date').value = saved.returnDate;
      if (el('dday-return-time') && saved.returnTime) el('dday-return-time').value = saved.returnTime;
      setLine(saved.line);
      return;
    }
    /* 저장된 D-Day 값이 없으면 index.html 출국 타임라인 역산기의 마지막 입력을 가져옵니다. */
    var timeline = readJson(TIMELINE_KEY);
    if (timeline && typeof timeline === 'object') {
      if (el('dday-time') && !el('dday-time').value && parseTime(timeline.time)) el('dday-time').value = timeline.time;
      if (timeline.line) setLine(timeline.line);
    }
  }

  function reset() {
    var ids = ['dday-date', 'dday-time', 'dday-flight', 'dday-dest', 'dday-return-date', 'dday-return-time'];
    for (var i = 0; i < ids.length; i++) {
      if (el(ids[i])) el(ids[i]).value = '';
    }
    if (el('dday-airport')) el('dday-airport').value = 'ICN';
    setLine('intl');
    try {
      if (typeof localStorage !== 'undefined' && localStorage) localStorage.removeItem(SAVE_KEY);
    } catch (e) { /* ignore */ }
    var status = el('dday-status');
    if (status) status.textContent = '';
    render();
  }

  function init() {
    var form = el('dday-form');
    if (!form) return;

    restore();

    form.addEventListener('input', function () { persist(); render(); });
    form.addEventListener('change', function () { persist(); render(); });
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      download();
    });

    var parkingBtn = el('dday-parking');
    if (parkingBtn) parkingBtn.addEventListener('click', applyParking);

    var resetBtn = el('dday-reset');
    if (resetBtn) resetBtn.addEventListener('click', reset);

    var lineBox = el('dday-line');
    if (lineBox) {
      lineBox.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== lineBox) {
          if (target.getAttribute && target.getAttribute('data-dday-line')) {
            setLine(target.getAttribute('data-dday-line'));
            persist();
            render();
            return;
          }
          target = target.parentNode;
        }
      });
    }

    render();
  }

  g.DdayUI = { init: init, render: render, download: download, applyParking: applyParking, reset: reset };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
