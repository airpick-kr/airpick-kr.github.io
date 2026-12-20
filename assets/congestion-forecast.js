/* =========================================================================
   에어픽(AirPick) · 공항 출국장·보안검색 혼잡 시간대 예측 & 최소 도착 타임라인
   -------------------------------------------------------------------------
   · 인천 T1·T2, 김포공항 국제선 기준.
     출발 시각 · 요일 · 성수기(주말·공휴일/연말·크리스마스/명절 연휴/여름
     휴가철) · 수하물 위탁/기내만 · 자동출국심사(SES) · 스마트패스 여부를
     넣으면
       1) 시간대별 예상 보안검색 대기 시간과 혼잡도(한산·보통·혼잡·매우 혼잡)
       2) '공항 도착 → 체크인·수하물 위탁 → 보안검색 → 출국심사 → 면세구역
          · 탑승구 이동 → 탑승 시작 → 탑승구 마감 → 출발' 역산 타임라인과
          최소 공항 도착 권장 시각을 계산합니다.
   · 기준일 2026-12-21. 참고 자료
       - 인천국제공항공사 「공항 예상 혼잡도」: 출국 예상 승객은 D+2일까지,
         매일 17시 갱신. T1 출국 승객은 08~10시, T2는 06~08시에 가장 많음
         (2026-12-22 예고: T1 08~09시 4,535명, 09~10시 4,067명, 10~11시
         4,289명 / T2 06~08시대 집중)
       - 인천국제공항공사 출국장 실시간 대기(긴 줄) 기록: T1 06시대 평소
         약 34분·11시대 49~53분, T2 06시대 24분·22시 6분, T1 17시대 16분
       - 국토교통부 항공보안정보통 「보안검색 소요시간(국제선)」: 김포 국제선은
         대부분 시간대 10분 이내, 07~08시 보통(11~20분)
       - 한국공항공사 김포공항 국제선 예상 승객(348일 평균): 08시 1,084명으로
         가장 많고 06~09시·19시 전후가 높음
       - 스마트패스 전용 출국장 5곳: T1 2B·5A, T2 1D·2C·2D (2026-05-28 기준)
       - 출국 시간 기준은 guide.html 1장: 국제선 도착 3시간 전 권장, 탑승 시작
         30분 전, 탑승구 마감 15분 전, 체크인·수하물 마감 60분 전
   · 대기 시간은 위 공개 자료와 시간대 곡선을 바탕으로 한 참고용 추정치이며
     실제 대기 시간은 당일 항공편·검색대 운영에 따라 달라집니다.
   · (tests/congestion-forecast.test.js 에서 검증)
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-21';

  var RULES = {
    boardStart: 30,
    boardEnd: 15,
    counterClose: 60,
    terminalBuffer: 10,
    gateBuffer: 5,
    securityWalk: 5,
    safetyBuffer: 30,
    standardLead: 180,
    smartpassFactor: 0.85,
    sesFactor: 0.30,
    maxCheckinWait: 90,
    hourlyFrom: 5,
    hourlyTo: 23
  };

  /* 보안검색 대기(분) 시간대 곡선 — hour 인덱스 0~23, 평시 평일 기준 */
  var AIRPORTS = [
    {
      id: 'ICN_T1', label: '인천 T1', short: '인천 T1', name: '인천공항 제1여객터미널',
      walkMin: 15, checkinBase: 18, immBase: 12, smartpass: true,
      curve: [3, 3, 3, 4, 6, 18, 30, 32, 34, 32, 30, 32, 28, 24, 22, 20, 17, 15, 17, 16, 13, 10, 7, 5],
      note: '출국장 1~6번 · 스마트패스 전용 출국장 2B·5A · 탑승구까지 도보·셔틀 15분'
    },
    {
      id: 'ICN_T2', label: '인천 T2', short: '인천 T2', name: '인천공항 제2여객터미널',
      walkMin: 12, checkinBase: 15, immBase: 10, smartpass: true,
      curve: [2, 2, 2, 3, 6, 18, 24, 24, 20, 16, 15, 14, 13, 12, 11, 10, 10, 10, 11, 13, 12, 10, 6, 4],
      note: '출국장 1·2번 · 스마트패스 전용 출국장 1D·2C·2D · 탑승구까지 도보·셔틀 12분'
    },
    {
      id: 'GMP', label: '김포공항', short: '김포', name: '김포공항 국제선 청사',
      walkMin: 5, checkinBase: 10, immBase: 6, smartpass: false,
      curve: [2, 2, 2, 2, 3, 8, 12, 15, 20, 16, 8, 10, 12, 10, 8, 10, 12, 12, 10, 14, 10, 5, 3, 2],
      note: '국제선 전용 청사 — 스마트패스 없음 · 탑승구까지 도보 5분'
    }
  ];

  var WEEKDAYS = [
    { id: 'mon', label: '월요일', short: '월', factor: 1.00 },
    { id: 'tue', label: '화요일', short: '화', factor: 0.95 },
    { id: 'wed', label: '수요일', short: '수', factor: 0.95 },
    { id: 'thu', label: '목요일', short: '목', factor: 1.00 },
    { id: 'fri', label: '금요일', short: '금', factor: 1.10 },
    { id: 'sat', label: '토요일', short: '토', factor: 1.12 },
    { id: 'sun', label: '일요일', short: '일', factor: 1.15 }
  ];

  var SEASONS = [
    { id: 'normal', label: '평시', factor: 1.00 },
    { id: 'weekend', label: '주말·공휴일', factor: 1.15 },
    { id: 'yearend', label: '연말·크리스마스', factor: 1.20 },
    { id: 'holiday', label: '명절 연휴', factor: 1.30 },
    { id: 'summer', label: '여름 휴가철', factor: 1.20 }
  ];

  var LEVELS = [
    { id: 'low', label: '한산', max: 10 },
    { id: 'mid', label: '보통', max: 20 },
    { id: 'high', label: '혼잡', max: 35 },
    { id: 'very', label: '매우 혼잡', max: 9999 }
  ];

  /* ------------------------------------------------------------- 도우미 */
  function airportById(id) {
    for (var i = 0; i < AIRPORTS.length; i++) if (AIRPORTS[i].id === id) return AIRPORTS[i];
    return null;
  }

  function weekdayById(id) {
    for (var i = 0; i < WEEKDAYS.length; i++) if (WEEKDAYS[i].id === id) return WEEKDAYS[i];
    return null;
  }

  function seasonById(id) {
    for (var i = 0; i < SEASONS.length; i++) if (SEASONS[i].id === id) return SEASONS[i];
    return null;
  }

  function avgCurve(airport) {
    var sum = 0;
    var count = 0;
    for (var h = 4; h <= 23; h++) { sum += airport.curve[h]; count += 1; }
    return sum / count;
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function parseTime(text) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(text || '').trim());
    if (!m) return null;
    var h = parseInt(m[1], 10);
    var mi = parseInt(m[2], 10);
    if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
    return h * 60 + mi;
  }

  function hourOf(minutes) {
    var m = ((Math.round(minutes) % 1440) + 1440) % 1440;
    return Math.floor(m / 60);
  }

  function wrapClock(minutes) {
    var m = Math.round(minutes);
    var dayOffset = 0;
    while (m < 0) { m += 1440; dayOffset -= 1; }
    while (m >= 1440) { m -= 1440; dayOffset += 1; }
    return { clock: pad2(Math.floor(m / 60)) + ':' + pad2(m % 60), dayOffset: dayOffset };
  }

  function formatDuration(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    var h = Math.floor(m / 60);
    var rest = m % 60;
    if (h && rest) return h + '시간 ' + rest + '분';
    if (h) return h + '시간';
    return rest + '분';
  }

  function levelOf(minutes) {
    var m = Number(minutes) || 0;
    for (var i = 0; i < LEVELS.length; i++) if (m <= LEVELS[i].max) return LEVELS[i];
    return LEVELS[LEVELS.length - 1];
  }

  function hourLabel(hour) {
    return pad2(hour) + ':00 ~ ' + pad2((hour + 1) % 24) + ':00';
  }

  /* 대기 시간이 '대기열에 서는 시각'의 시간대에 따라 달라지므로
     완료 목표 시각에서 거꾸로 4~5회 반복해 시작 시각을 수렴시킵니다. */
  function solveWait(waitFn, finishMin) {
    var wait = waitFn(hourOf(finishMin));
    var start = finishMin - wait;
    for (var i = 0; i < 5; i++) {
      var w = waitFn(hourOf(start));
      var s = finishMin - w;
      if (s === start && w === wait) break;
      start = s;
      wait = w;
    }
    return { start: start, wait: wait };
  }

  /* ------------------------------------------------------------- 계산 */
  /* input: { airport:'ICN_T1'|'ICN_T2'|'GMP', time:'09:00', weekday:'mon'..'sun',
              season:'normal'|'weekend'|'yearend'|'holiday'|'summer',
              baggage:boolean, ses:boolean, smartpass:boolean } */
  function evaluate(input) {
    var o = input || {};
    var airport = airportById(o.airport) || AIRPORTS[0];
    var departMin = parseTime(o.time);
    if (departMin === null) {
      return {
        ok: false,
        reason: 'NO_TIME',
        message: '출발 시각을 24시간 형식(예: 09:00)으로 넣으면 시간대별 예상 대기와 최소 도착 타임라인을 계산합니다.',
        airport: airport
      };
    }
    var wd = weekdayById(o.weekday) || WEEKDAYS[0];
    var season = seasonById(o.season) || SEASONS[0];
    var baggage = o.baggage === undefined ? true : !!o.baggage;
    var ses = !!o.ses;
    var smartpass = !!o.smartpass;
    var avg = avgCurve(airport);
    var wf = wd.factor;
    var sf = season.factor;
    var smartFactor = (smartpass && airport.smartpass) ? RULES.smartpassFactor : 1.0;
    var sesFactor = ses ? RULES.sesFactor : 1.0;
    var i;

    function securityWaitAt(hour) {
      var h = ((hour % 24) + 24) % 24;
      return Math.max(1, Math.round(airport.curve[h] * wf * sf * smartFactor));
    }
    function checkinWaitAt(hour) {
      var h = ((hour % 24) + 24) % 24;
      var ratio = airport.curve[h] / avg;
      return Math.min(RULES.maxCheckinWait, Math.max(0, Math.round(airport.checkinBase * ratio * wf * sf)));
    }
    function immigrationWaitAt(hour) {
      var h = ((hour % 24) + 24) % 24;
      var ratio = airport.curve[h] / avg;
      return Math.max(1, Math.round(airport.immBase * ratio * wf * sf * sesFactor));
    }

    var gateClose = departMin - RULES.boardEnd;
    var boardingStart = departMin - RULES.boardStart;
    var immigrationDoneBy = boardingStart - airport.walkMin - RULES.gateBuffer;
    var imm = solveWait(immigrationWaitAt, immigrationDoneBy);
    var sec = solveWait(securityWaitAt, imm.start);
    var checkinWait = 0;
    var checkinStart = null;
    var arriveAbs;
    if (baggage) {
      var ck = solveWait(checkinWaitAt, sec.start - RULES.securityWalk);
      checkinWait = ck.wait;
      checkinStart = ck.start;
      arriveAbs = checkinStart - RULES.terminalBuffer - RULES.safetyBuffer;
    } else {
      arriveAbs = sec.start - RULES.terminalBuffer - RULES.safetyBuffer;
    }
    var counterClose = departMin - RULES.counterClose;
    var standardArriveAbs = departMin - RULES.standardLead;
    var minArrive = wrapClock(arriveAbs);
    var standardArrive = wrapClock(standardArriveAbs);
    var departWrap = wrapClock(departMin);
    var minutesBefore = departMin - arriveAbs;

    function step(id, label, minutes, note, tone) {
      var w = wrapClock(minutes);
      return { id: id, label: label, minutes: minutes, clock: w.clock, dayOffset: w.dayOffset, note: note || '', tone: tone || '' };
    }

    var steps = [];
    steps.push(step('arrive', '공항 도착 권장 (최소)', arriveAbs,
      '예상 대기 + 여유 ' + RULES.safetyBuffer + '분 기준 · 출발 ' + formatDuration(minutesBefore) + ' 전', 'go'));
    if (baggage) {
      steps.push(step('checkin-start', '체크인·수하물 위탁 시작', checkinStart,
        '카운터 대기 약 ' + checkinWait + '분 (출국장까지 도보 ' + RULES.securityWalk + '분 포함)', ''));
    }
    steps.push(step('counter-close', '체크인·수하물 위탁 마감', counterClose,
      '출발 60분 전 마감 (항공사별 50~60분)', 'warn'));
    steps.push(step('security-start', '보안검색 시작', sec.start,
      '예상 대기 약 ' + sec.wait + '분 · 이 시간대 혼잡도 ' + levelOf(sec.wait).label + (smartpass && airport.smartpass ? ' · 스마트패스 반영' : ''), ''));
    steps.push(step('immigration-start', '출국심사 시작', imm.start,
      '예상 대기 약 ' + imm.wait + '분 · ' + (ses ? '자동출국심사(SES)' : '일반 출국심사'), ''));
    steps.push(step('gate-walk', '면세구역 · 탑승구로 이동', immigrationDoneBy,
      '탑승구까지 약 ' + airport.walkMin + '분 + 여유 ' + RULES.gateBuffer + '분', ''));
    steps.push(step('boarding-start', '탑승 시작', boardingStart,
      '출발 30분 전 탑승 시작 (30~35분 전)', ''));
    steps.push(step('gate-close', '탑승구 마감', gateClose,
      '출발 15분 전 마감 (항공사별 10~15분)', 'warn'));
    steps.push(step('departure', '출발', departMin, '예정 시각 기준', 'go'));

    /* 역산 단계는 '마감 시각'이 섞여 있어 시간 순으로 다시 정렬합니다. */
    steps.sort(function (a, b) { return a.minutes - b.minutes; });

    var departHour = hourOf(departMin);
    var departWait = securityWaitAt(departHour);
    var departLevel = levelOf(departWait);
    var secHour = hourOf(sec.start);

    var hourly = [];
    var levelCounts = { low: 0, mid: 0, high: 0, very: 0 };
    var peak = null;
    var quiet = null;
    for (var h = RULES.hourlyFrom; h <= RULES.hourlyTo; h++) {
      var w = securityWaitAt(h);
      var lv = levelOf(w);
      levelCounts[lv.id] = (levelCounts[lv.id] || 0) + 1;
      var item = {
        hour: h,
        clock: pad2(h) + ':00',
        label: hourLabel(h),
        wait: w,
        level: lv.id,
        levelLabel: lv.label,
        isDepartHour: h === departHour,
        isSecurityHour: h === secHour
      };
      hourly.push(item);
      if (!peak || w > peak.wait) peak = item;
      if (!quiet || w < quiet.wait) quiet = item;
    }

    var flags = [];
    if (departLevel.id === 'high' || departLevel.id === 'very') {
      flags.push({ tone: 'warn', text: '출발 시간대(' + hourLabel(departHour) + ')가 출국장 혼잡 시간대입니다 — 예상 보안검색 약 ' + departWait + '분. 30분 이상 일찍 도착하거나 다른 출국장을 이용하세요.' });
    } else if (departLevel.id === 'mid') {
      flags.push({ tone: 'info', text: '출발 시간대(' + hourLabel(departHour) + ') 예상 보안검색 약 ' + departWait + '분 — 보통 수준입니다. 보안검색 시작 권장 시각은 ' + wrapClock(sec.start).clock + '입니다.' });
    } else {
      flags.push({ tone: 'ok', text: '출발 시간대(' + hourLabel(departHour) + ')는 한산한 편입니다 — 예상 보안검색 약 ' + departWait + '분.' });
    }
    if (peak && quiet) {
      flags.push({ tone: 'info', text: '이 조건에서 가장 붐비는 시간대는 ' + peak.clock + '~ (' + peak.wait + '분), 가장 한산한 시간대는 ' + quiet.clock + '~ (' + quiet.wait + '분)입니다.' });
    }
    if (!baggage) {
      flags.push({ tone: 'ok', text: '기내 수하물만 — 온라인 체크인을 마쳤다면 카운터 대기 없이 보안검색으로 바로 갑니다. 서류 확인이 필요한 노선·유아 동반·특수 수하물은 카운터 방문이 필요합니다.' });
    }
    if (ses) {
      flags.push({ tone: 'ok', text: '자동출국심사(SES) — 국민은 주민등록증이 있으면 사전등록 없이 이용할 수 있어 출국심사 대기를 약 70% 줄여 잡았습니다.' });
    }
    if (smartpass && airport.smartpass) {
      flags.push({ tone: 'ok', text: '스마트패스 — 인천 전용 출국장 5곳(T1 2B·5A, T2 1D·2C·2D)을 쓸 수 있어 보안검색 대기를 15% 줄여 잡았습니다. 스마트패스는 출국장 여권·탑승권 확인만 줄이고 출국심사는 따로 거칩니다.' });
    }
    if (smartpass && !airport.smartpass) {
      flags.push({ tone: 'warn', text: '김포공항은 스마트패스 대상이 아닙니다 — 스마트패스는 인천공항 전용 서비스라 대기 시간에 반영하지 않았습니다.' });
    }
    if (season.factor > 1) {
      flags.push({ tone: 'info', text: '성수기 가산 — ' + season.label + ' 기준으로 대기 시간을 ' + Math.round((season.factor - 1) * 100) + '% 늘려 잡았습니다.' });
    }
    if (wd.factor > 1.05) {
      flags.push({ tone: 'info', text: '요일 가산 — ' + wd.label + ' 기준으로 대기 시간을 ' + Math.round((wd.factor - 1) * 100) + '% 늘려 잡았습니다.' });
    }
    flags.push({ tone: 'info', text: '공항공사 일반 권장은 출발 3시간 전(' + standardArrive.clock + (standardArrive.dayOffset ? ' 전날' : '') + ')입니다. 이 화면의 최소 도착 시각은 예상 대기와 여유 ' + RULES.safetyBuffer + '분만 반영한 참고값입니다.' });

    var headline = departWrap.clock + ' 출발 · ' + wd.label + ' · ' + season.label + ' — 예상 보안검색 ' + sec.wait + '분 · 출국심사 ' + imm.wait + '분' +
      (baggage ? ' · 체크인 ' + checkinWait + '분' : '') + ' → 최소 ' + minArrive.clock + (minArrive.dayOffset ? ' 전날' : '') + ' 도착';

    var badge;
    if (departLevel.id === 'low') badge = '한산한 시간대';
    else if (departLevel.id === 'mid') badge = '보통 시간대';
    else if (departLevel.id === 'high') badge = '혼잡 시간대';
    else badge = '매우 혼잡 시간대';

    return {
      ok: true,
      airport: airport,
      airportId: airport.id,
      airportLabel: airport.label,
      departClock: departWrap.clock,
      departMinutes: departMin,
      weekday: wd.id,
      weekdayLabel: wd.label,
      weekdayFactor: wf,
      season: season.id,
      seasonLabel: season.label,
      seasonFactor: sf,
      baggage: baggage,
      ses: ses,
      smartpass: smartpass,
      smartpassApplied: smartpass && airport.smartpass,
      waits: { security: sec.wait, immigration: imm.wait, checkin: checkinWait },
      secStart: wrapClock(sec.start),
      immStart: wrapClock(imm.start),
      minArrive: minArrive,
      standardArrive: standardArrive,
      counterClose: wrapClock(counterClose),
      boardingStart: wrapClock(boardingStart),
      gateClose: wrapClock(gateClose),
      minutesBefore: minutesBefore,
      departLevel: { id: departLevel.id, label: departLevel.label, wait: departWait },
      peak: { clock: peak.clock, label: peak.label, wait: peak.wait, hour: peak.hour },
      quiet: { clock: quiet.clock, label: quiet.label, wait: quiet.wait, hour: quiet.hour },
      hourly: hourly,
      levelCounts: levelCounts,
      steps: steps,
      flags: flags,
      badge: badge,
      headline: headline
    };
  }

  /* ------------------------------------------------------------- 화면 */
  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function resultHTML(result) {
    var r = result;
    if (!r || !r.ok) {
      var msg = (r && r.message) ? r.message : '출발 시각을 넣으면 결과가 표시됩니다.';
      return '<div class="cf__top cf__top--empty"><span class="cf__badge cf__badge--none">출발 시각을 확인해 주세요</span>' +
        '<p class="cf__headline">' + esc(msg) + '</p></div>';
    }
    var i;
    var topCls = 'cf__top cf__top--' + r.departLevel.id;
    var badgeCls = 'cf__badge cf__badge--' + r.departLevel.id;
    var html = '<div class="' + topCls + '">' +
      '<span class="' + badgeCls + '">' + esc(r.badge) + '</span>' +
      '<p class="cf__headline">' + esc(r.headline) + '</p>' +
      '<p class="cf__desc">' + esc(r.airport.name) + ' · ' + esc(r.weekdayLabel) + ' · ' + esc(r.seasonLabel) + ' · ' +
        (r.baggage ? '위탁 수하물 있음' : '기내 수하물만') + ' · SES ' + (r.ses ? '사용' : '미사용') + ' · 스마트패스 ' + (r.smartpass ? '사용' : '미사용') +
        (r.smartpass && !r.smartpassApplied ? ' (김포는 미적용)' : '') + '</p>' +
    '</div>';

    html += '<ul class="cf__numbers">' +
      '<li><span>예상 보안검색 대기</span><strong>' + r.waits.security + '분</strong><em>' + esc(r.departLevel.label) + ' · ' + hourLabel(hourOf(r.departMinutes)) + ' 출발</em></li>' +
      '<li><span>출국심사 대기</span><strong>' + r.waits.immigration + '분</strong><em>' + (r.ses ? 'SES 자동출국심사' : '일반 출국심사') + '</em></li>' +
      '<li><span>체크인·수하물 위탁 대기</span><strong>' + (r.baggage ? r.waits.checkin + '분' : '0분') + '</strong><em>' + (r.baggage ? '카운터 대기' : '기내 수하물만') + '</em></li>' +
      '<li class="cf__num--go"><span>최소 공항 도착 권장</span><strong>' + r.minArrive.clock + (r.minArrive.dayOffset ? ' (전날)' : '') + '</strong><em>출발 ' + formatDuration(r.minutesBefore) + ' 전 · 일반 권장 ' + r.standardArrive.clock + '</em></li>' +
    '</ul>';

    html += '<h3 class="cf__sub">최소 도착 권장 타임라인 (출발에서 거꾸로)</h3><ol class="cf__steps">';
    for (i = 0; i < r.steps.length; i++) {
      var s = r.steps[i];
      var tone = s.tone === 'warn' ? ' cf__step--warn' : (s.tone === 'go' ? ' cf__step--go' : '');
      html += '<li class="cf__step' + tone + '">' +
        '<span class="cf__steptime">' + s.clock + (s.dayOffset ? ' <em>전날</em>' : '') + '</span>' +
        '<span class="cf__stepbody"><strong>' + esc(s.label) + '</strong><em>' + esc(s.note) + '</em></span>' +
      '</li>';
    }
    html += '</ol>';

    html += '<h3 class="cf__sub">시간대별 예상 보안검색 대기 · 혼잡도</h3>' +
      '<div class="cf__hours" role="list" aria-label="시간대별 예상 보안검색 대기">' +
      '<div class="cf__hour cf__hour--head" aria-hidden="true"><span>시간대</span><span>예상 대기</span><span>혼잡도</span></div>';
    var maxWait = 1;
    for (i = 0; i < r.hourly.length; i++) if (r.hourly[i].wait > maxWait) maxWait = r.hourly[i].wait;
    for (i = 0; i < r.hourly.length; i++) {
      var it = r.hourly[i];
      var mark = it.isDepartHour ? ' cf__hour--depart' : (it.isSecurityHour ? ' cf__hour--sec' : '');
      var pct = Math.max(4, Math.round(it.wait / maxWait * 100));
      html += '<div class="cf__hour cf__hour--' + it.level + mark + '" role="listitem">' +
        '<span class="cf__hourclock">' + it.clock + (it.isDepartHour ? ' <b>출발</b>' : (it.isSecurityHour ? ' <b>검색</b>' : '')) + '</span>' +
        '<span class="cf__hourbar" aria-hidden="true"><i style="width:' + pct + '%"></i></span>' +
        '<span class="cf__hourwait">' + it.wait + '분</span>' +
        '<span class="cf__hourlevel">' + esc(it.levelLabel) + '</span>' +
      '</div>';
    }
    html += '</div>';

    html += '<ul class="cf__flags">';
    for (i = 0; i < r.flags.length; i++) {
      var f = r.flags[i];
      var cls = f.tone === 'warn' ? 'cf__flag cf__flag--warn' : (f.tone === 'ok' ? 'cf__flag cf__flag--ok' : 'cf__flag cf__flag--info');
      html += '<li class="' + cls + '">' + esc(f.text) + '</li>';
    }
    html += '</ul>';

    html += '<p class="cf__foot">기준일 ' + UPDATED + ' · 인천국제공항공사 공항 예상 혼잡도(D+2일 출국, 매일 17시 갱신)·출국장 실시간 대기, 국토교통부 항공보안정보통 보안검색 예상 소요시간, 한국공항공사 김포공항 예상 승객을 바탕으로 한 <strong>참고용 추정치</strong>입니다. 실제 대기 시간은 당일 항공편·검색대 운영에 따라 달라지므로 출국 당일 공식 실시간 대기 시간을 확인하세요.</p>';
    return html;
  }

  function summaryText(result) {
    var r = result;
    if (!r || !r.ok) return '[에어픽] 공항 혼잡도 예측 — 출발 시각을 넣으면 시간대별 예상 대기와 최소 도착 타임라인을 계산합니다.\nairpick-kr.github.io/travel.html#congestion-forecast';
    var lines = [];
    lines.push('[에어픽] 공항 혼잡도 예측 · 최소 도착 타임라인');
    lines.push('· ' + r.airport.label + ' · ' + r.departClock + ' 출발 · ' + r.weekdayLabel + ' · ' + r.seasonLabel +
      ' · ' + (r.baggage ? '위탁 수하물 있음' : '기내 수하물만') + ' · SES ' + (r.ses ? '사용' : '미사용') + ' · 스마트패스 ' + (r.smartpass ? '사용' : '미사용'));
    lines.push('· 예상 대기: 보안검색 ' + r.waits.security + '분 · 출국심사 ' + r.waits.immigration + '분' + (r.baggage ? ' · 체크인 ' + r.waits.checkin + '분' : ''));
    lines.push('· 최소 공항 도착 ' + r.minArrive.clock + (r.minArrive.dayOffset ? ' (전날)' : '') + ' (출발 ' + formatDuration(r.minutesBefore) + ' 전) · 일반 권장 3시간 전 ' + r.standardArrive.clock);
    var parts = [];
    for (var i = 0; i < r.steps.length; i++) parts.push(r.steps[i].clock + ' ' + r.steps[i].label);
    lines.push('· 타임라인: ' + parts.join(' → '));
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html#congestion-forecast');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------- 화면 연결 */
  var DEFAULTS = { airport: 'ICN_T1', time: '09:00', weekday: 'mon', season: 'normal', baggage: true, ses: true, smartpass: false };
  var state = {
    airport: DEFAULTS.airport, time: DEFAULTS.time, weekday: DEFAULTS.weekday, season: DEFAULTS.season,
    baggage: DEFAULTS.baggage, ses: DEFAULTS.ses, smartpass: DEFAULTS.smartpass
  };

  function currentResult() {
    return evaluate({
      airport: state.airport, time: state.time, weekday: state.weekday, season: state.season,
      baggage: state.baggage, ses: state.ses, smartpass: state.smartpass
    });
  }

  function update() {
    var box = el('cf-result');
    if (!box) return;
    box.innerHTML = resultHTML(currentResult());
  }

  function setActive(groupId, attr, value) {
    var box = el(groupId);
    if (!box) return;
    var btns = box.querySelectorAll('[' + attr + ']');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute(attr) === value;
      btns[i].classList.toggle('is-active', on);
      btns[i].setAttribute('aria-checked', on ? 'true' : 'false');
    }
  }

  function applyStateToDom() {
    setActive('cf-airport', 'data-cf-airport', state.airport);
    setActive('cf-weekday', 'data-cf-weekday', state.weekday);
    setActive('cf-season', 'data-cf-season', state.season);
    setActive('cf-baggage', 'data-cf-baggage', state.baggage ? 'checked' : 'carry');
    setActive('cf-ses', 'data-cf-ses', state.ses ? 'yes' : 'no');
    setActive('cf-smartpass', 'data-cf-smartpass', state.smartpass ? 'yes' : 'no');
    var timeInput = el('cf-time');
    if (timeInput) timeInput.value = state.time;
  }

  function resetAll() {
    state.airport = DEFAULTS.airport;
    state.time = DEFAULTS.time;
    state.weekday = DEFAULTS.weekday;
    state.season = DEFAULTS.season;
    state.baggage = DEFAULTS.baggage;
    state.ses = DEFAULTS.ses;
    state.smartpass = DEFAULTS.smartpass;
    var st = el('cf-copy-status');
    if (st) st.textContent = '';
    applyStateToDom();
    update();
  }

  function copySummary() {
    var text = summaryText(currentResult());
    var status = el('cf-copy-status');
    function done(ok) {
      if (status) status.textContent = ok ? '결과를 복사했습니다.' : '복사하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(currentResult());
    var status = el('cf-copy-status');
    function done(result) {
      if (!status) return;
      status.textContent = result === 'shared' ? '공유 창을 열었습니다.' : (result === 'copied' ? '결과를 복사했습니다.' : (result === 'cancel' ? '' : '공유하지 못했습니다.'));
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 공항 혼잡도·도착 타임라인', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('cf-form')) return;

    function bindGroup(groupId, attr, apply) {
      var box = el(groupId);
      if (!box) return;
      box.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== box && !(t.getAttribute && t.getAttribute(attr))) t = t.parentNode;
        if (!t || t === box || !t.getAttribute) return;
        var value = t.getAttribute(attr);
        apply(value);
        update();
      });
    }
    bindGroup('cf-airport', 'data-cf-airport', function (v) { state.airport = v; setActive('cf-airport', 'data-cf-airport', v); });
    bindGroup('cf-weekday', 'data-cf-weekday', function (v) { state.weekday = v; setActive('cf-weekday', 'data-cf-weekday', v); });
    bindGroup('cf-season', 'data-cf-season', function (v) { state.season = v; setActive('cf-season', 'data-cf-season', v); });
    bindGroup('cf-baggage', 'data-cf-baggage', function (v) { state.baggage = v === 'checked'; setActive('cf-baggage', 'data-cf-baggage', v); });
    bindGroup('cf-ses', 'data-cf-ses', function (v) { state.ses = v === 'yes'; setActive('cf-ses', 'data-cf-ses', v); });
    bindGroup('cf-smartpass', 'data-cf-smartpass', function (v) { state.smartpass = v === 'yes'; setActive('cf-smartpass', 'data-cf-smartpass', v); });

    var timeInput = el('cf-time');
    if (timeInput) {
      timeInput.addEventListener('input', function () { state.time = timeInput.value; update(); });
      timeInput.addEventListener('change', function () { state.time = timeInput.value; update(); });
    }
    var quick = el('cf-time-quick');
    if (quick) {
      quick.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== quick && !(t.getAttribute && t.getAttribute('data-cf-time'))) t = t.parentNode;
        if (!t || t === quick || !t.getAttribute) return;
        var v = t.getAttribute('data-cf-time');
        if (!v) return;
        state.time = v;
        if (timeInput) timeInput.value = v;
        update();
      });
    }
    var resetBtn = el('cf-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);
    var copyBtn = el('cf-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('cf-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var form = el('cf-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });

    applyStateToDom();
    update();
  }

  var api = {
    UPDATED: UPDATED,
    RULES: RULES,
    AIRPORTS: AIRPORTS,
    WEEKDAYS: WEEKDAYS,
    SEASONS: SEASONS,
    LEVELS: LEVELS,
    evaluate: evaluate,
    resultHTML: resultHTML,
    summaryText: summaryText,
    levelOf: levelOf,
    airportById: airportById,
    weekdayById: weekdayById,
    seasonById: seasonById,
    avgCurve: avgCurve,
    hourOf: hourOf,
    formatDuration: formatDuration,
    wrapClock: wrapClock,
    hourLabel: hourLabel
  };
  g.CongestionForecast = api;
  g.CongestionForecastUI = { init: init, render: update, state: state, currentResult: currentResult, copySummary: copySummary, shareSummary: shareSummary, resetAll: resetAll };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
