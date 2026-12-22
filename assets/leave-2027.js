/* =========================================================================
   에어픽(AirPick) · 2027 황금연휴·설 연휴 연차 조합 여행일 계산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickLeave2027)과 화면 연결(Leave2027UI)을 나눕니다.
     계산은 tests/leave-2027.test.js 에서 검증합니다.
   · 기준: 우주항공청 「2027년 월력요항」(2026-06-29 발표)과
     「관공서의 공휴일에 관한 규정」. 2027년 공휴일 24일(대체공휴일 7일 포함).
     2026년부터 노동절·제헌절이 공휴일입니다. 2027년 임시공휴일은 미정이라 반영하지 않았습니다.
   · 주 5일(월~금) 근무, 관공서 공휴일·대체공휴일 휴무를 가정합니다.
     연차 N일을 앞뒤로 붙여 만들 수 있는 가장 긴 연속 휴무 구간(최대 연속 여행일)과
     연차 사용일, 출국 추천일(구간 첫날), 예약 골든타임(D-day)을 계산합니다.
   · 예약 골든타임은 성수기·비수기별 일반 권장 예약 기간(단거리·장거리)을 뺀 날짜로,
     단거리 성수기 120일 전 / 장거리 성수기 180일 전 / 단거리 비수기 60일 전 / 장거리 비수기 120일 전입니다.
   · 기준일 2026-12-23. 참고용 계산이며 실제 항공권 가격·좌석은 항공사 조회로 확인하세요.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-23';
  var YEAR = 2027;
  var RANGE_START = '2027-01-01';
  var RANGE_END = '2028-01-02'; /* 2027-12-31(금) 연차 + 2028 신정 주말까지 이어지는 연말 연휴 포함 */
  var TODAY_DEFAULT = '2026-12-23';
  var MAX_LEAVE = 15;
  var DAY_MS = 86400000;
  var WD_KO = ['일', '월', '화', '수', '목', '금', '토'];

  /* 2027년 관공서 공휴일·대체공휴일 24일 (우주항공청 2027년 월력요항). */
  var HOLIDAYS = [
    { date: '2027-01-01', name: '신정' },
    { date: '2027-02-06', name: '설 연휴' },
    { date: '2027-02-07', name: '설날' },
    { date: '2027-02-08', name: '설 연휴' },
    { date: '2027-02-09', name: '대체공휴일(설날)' },
    { date: '2027-03-01', name: '삼일절' },
    { date: '2027-05-01', name: '노동절' },
    { date: '2027-05-03', name: '대체공휴일(노동절)' },
    { date: '2027-05-05', name: '어린이날' },
    { date: '2027-05-13', name: '부처님오신날' },
    { date: '2027-06-06', name: '현충일' },
    { date: '2027-07-17', name: '제헌절' },
    { date: '2027-07-19', name: '대체공휴일(제헌절)' },
    { date: '2027-08-15', name: '광복절' },
    { date: '2027-08-16', name: '대체공휴일(광복절)' },
    { date: '2027-09-14', name: '추석 연휴' },
    { date: '2027-09-15', name: '추석' },
    { date: '2027-09-16', name: '추석 연휴' },
    { date: '2027-10-03', name: '개천절' },
    { date: '2027-10-04', name: '대체공휴일(개천절)' },
    { date: '2027-10-09', name: '한글날' },
    { date: '2027-10-11', name: '대체공휴일(한글날)' },
    { date: '2027-12-25', name: '기독탄신일' },
    { date: '2027-12-27', name: '대체공휴일(기독탄신일)' }
  ];

  /* 주요 연휴 창(후보 구간에 이름을 붙이고 연휴별 최적 조합을 찾는 데 씁니다). */
  var SEASONS = [
    { id: 'newyear', name: '신정', from: '2027-01-01', to: '2027-01-03' },
    { id: 'seollal', name: '설 연휴', from: '2027-02-06', to: '2027-02-09' },
    { id: 'mar1', name: '삼일절', from: '2027-02-27', to: '2027-03-01' },
    { id: 'may', name: '5월 연휴', from: '2027-05-01', to: '2027-05-05' },
    { id: 'buddha', name: '부처님오신날', from: '2027-05-13', to: '2027-05-13' },
    { id: 'constitution', name: '제헌절', from: '2027-07-17', to: '2027-07-19' },
    { id: 'liberation', name: '광복절', from: '2027-08-14', to: '2027-08-16' },
    { id: 'chuseok', name: '추석 연휴', from: '2027-09-14', to: '2027-09-16' },
    { id: 'oct', name: '10월 연휴', from: '2027-10-02', to: '2027-10-11' },
    { id: 'christmas', name: '연말 연휴', from: '2027-12-25', to: '2027-12-27' }
  ];

  /* 항공권 성수기 구간(구간이 하나라도 겹치면 성수기로 봅니다). */
  var PEAK_RANGES = [
    { id: 'seollal', name: '설 연휴 성수기', from: '2027-02-04', to: '2027-02-15' },
    { id: 'may', name: '5월 연휴 성수기', from: '2027-04-30', to: '2027-05-17' },
    { id: 'summer', name: '여름 휴가철', from: '2027-07-15', to: '2027-08-23' },
    { id: 'chuseok', name: '추석 연휴 성수기', from: '2027-09-10', to: '2027-09-23' },
    { id: 'oct', name: '10월 연휴 성수기', from: '2027-10-01', to: '2027-10-12' },
    { id: 'yearend', name: '연말연시 성수기', from: '2027-12-23', to: '2028-01-03' }
  ];

  var ROUTES = [
    { id: 'short', label: '단거리 (일본·동남아·중국 등)' },
    { id: 'long', label: '장거리 (미주·유럽·대양주 등)' }
  ];

  /* 예약 골든타임 = 출발일 - 권장 예약 기간(일). */
  var BOOKING_DAYS = {
    peak: { short: 120, long: 180 },
    off: { short: 60, long: 120 }
  };

  var PRESETS = [
    { id: 'lp0', label: '연차 0일 · 연휴만', days: 0 },
    { id: 'lp1', label: '연차 1일', days: 1 },
    { id: 'lp2', label: '연차 2일', days: 2 },
    { id: 'lp3', label: '연차 3일', days: 3 },
    { id: 'lp4', label: '연차 4일', days: 4 }
  ];

  var DEFAULTS = { leaveDays: 3, route: 'short' };

  var HOLIDAY_MAP = {};
  (function () {
    for (var i = 0; i < HOLIDAYS.length; i++) HOLIDAY_MAP[HOLIDAYS[i].date] = HOLIDAYS[i].name;
  })();

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function parseISO(iso) {
    var p = String(iso).split('-');
    return Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
  }

  function toISO(ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function addDays(iso, n) { return toISO(parseISO(iso) + n * DAY_MS); }

  function diffDays(fromISO, toISOstr) {
    return Math.round((parseISO(toISOstr) - parseISO(fromISO)) / DAY_MS);
  }

  function weekdayIndex(iso) { return new Date(parseISO(iso)).getUTCDay(); }

  function weekdayKo(iso) { return WD_KO[weekdayIndex(iso)]; }

  function formatShort(iso) {
    var d = new Date(parseISO(iso));
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '(' + WD_KO[d.getUTCDay()] + ')';
  }

  function formatDot(iso) {
    return iso.replace(/-/g, '.') + '(' + weekdayKo(iso) + ')';
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function normalizeToday(value) {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    return todayISO();
  }

  function clampDays(value) {
    var n = parseInt(value, 10);
    if (!isFinite(n)) n = 0;
    if (n < 0) n = 0;
    if (n > MAX_LEAVE) n = MAX_LEAVE;
    return n;
  }

  function normalizeRoute(value) { return value === 'long' ? 'long' : 'short'; }

  function routeLabel(id) { return normalizeRoute(id) === 'long' ? '장거리' : '단거리'; }

  /* ---------------------------------------------------------------- 달력 */
  function buildCalendar() {
    var out = [];
    var cur = parseISO(RANGE_START);
    var end = parseISO(RANGE_END);
    while (cur <= end) {
      var iso = toISO(cur);
      var wd = new Date(cur).getUTCDay();
      var holiday = HOLIDAY_MAP[iso] || '';
      out.push({ date: iso, wd: wd, off: wd === 0 || wd === 6 || !!holiday, holiday: holiday });
      cur += DAY_MS;
    }
    return out;
  }

  var CAL = buildCalendar();
  var CAL_N = CAL.length;
  var WORK_PREFIX = [0];
  (function () {
    for (var i = 0; i < CAL_N; i++) WORK_PREFIX.push(WORK_PREFIX[i] + (CAL[i].off ? 0 : 1));
  })();

  function isOffDay(iso) {
    var wd = weekdayIndex(iso);
    return wd === 0 || wd === 6 || !!HOLIDAY_MAP[iso];
  }

  function holidayName(iso) { return HOLIDAY_MAP[iso] || ''; }

  function overlaps(aStart, aEnd, bStart, bEnd) { return aStart <= bEnd && aEnd >= bStart; }

  function seasonFor(start, end) {
    var best = null;
    var bestOverlap = 0;
    for (var i = 0; i < SEASONS.length; i++) {
      var s = SEASONS[i];
      if (!overlaps(start, end, s.from, s.to)) continue;
      var lo = start > s.from ? start : s.from;
      var hi = end < s.to ? end : s.to;
      var len = diffDays(lo, hi) + 1;
      if (len > bestOverlap) { bestOverlap = len; best = s; }
    }
    return best;
  }

  function peakFor(start, end) {
    for (var i = 0; i < PEAK_RANGES.length; i++) {
      if (overlaps(start, end, PEAK_RANGES[i].from, PEAK_RANGES[i].to)) return PEAK_RANGES[i];
    }
    return null;
  }

  function bookingFor(candidate, route, today) {
    var r = normalizeRoute(route);
    var peak = peakFor(candidate.start, candidate.end);
    var windowDays = BOOKING_DAYS[peak ? 'peak' : 'off'][r];
    var goldDate = addDays(candidate.start, -windowDays);
    var goldDday = diffDays(today, goldDate);
    var tripDday = diffDays(today, candidate.start);
    var status;
    if (tripDday < 0) status = 'departed';
    else if (goldDday >= 0) status = 'wait';
    else status = 'passed';
    return {
      route: r,
      routeLabel: routeLabel(r),
      peak: !!peak,
      peakId: peak ? peak.id : '',
      peakName: peak ? peak.name : '',
      windowDays: windowDays,
      goldDate: goldDate,
      goldDday: goldDday,
      tripDday: tripDday,
      status: status
    };
  }

  function leaveListText(leaveDates) {
    if (!leaveDates || !leaveDates.length) return '연차 없음';
    var parts = [];
    for (var i = 0; i < leaveDates.length; i++) parts.push(formatShort(leaveDates[i]));
    return parts.join(', ');
  }

  function labelFor(candidate) {
    if (candidate.season) return candidate.season.name;
    return '주말 연차';
  }

  /* 연차 N일로 만들 수 있는 연속 휴무 구간 중 더 늘릴 수 없는(최대인) 구간 전부. */
  function candidatesFor(leaveDays) {
    var n = clampDays(leaveDays);
    var out = [];
    for (var i = 0; i < CAL_N; i++) {
      for (var j = i; j < CAL_N; j++) {
        var work = WORK_PREFIX[j + 1] - WORK_PREFIX[i];
        if (work > n) break;
        /* 양옆으로 하루라도 더 붙일 수 있으면 최대 구간이 아니므로 건너뜁니다. */
        if (i > 0 && WORK_PREFIX[j + 1] - WORK_PREFIX[i - 1] <= n) continue;
        if (j + 1 < CAL_N && WORK_PREFIX[j + 2] - WORK_PREFIX[i] <= n) continue;
        var leaveDates = [];
        for (var k = i; k <= j; k++) if (!CAL[k].off) leaveDates.push(CAL[k].date);
        var start = CAL[i].date;
        var end = CAL[j].date;
        var season = seasonFor(start, end);
        out.push({
          start: start,
          end: end,
          days: j - i + 1,
          leaveDays: leaveDates.length,
          leaveDates: leaveDates,
          season: season,
          seasonId: season ? season.id : 'general',
          label: season ? season.name : '주말 연차'
        });
      }
    }
    return out;
  }

  function compareCandidates(a, b) {
    if (b.days !== a.days) return b.days - a.days;
    if (a.leaveDays !== b.leaveDays) return a.leaveDays - b.leaveDays;
    if (a.start < b.start) return -1;
    if (a.start > b.start) return 1;
    return 0;
  }

  function decorate(list, route, today) {
    for (var i = 0; i < list.length; i++) list[i].booking = bookingFor(list[i], route, today);
    list.sort(compareCandidates);
    return list;
  }

  function bestFor(leaveDays, route, today) {
    var list = decorate(candidatesFor(leaveDays), route, today);
    return list.length ? list[0] : null;
  }

  function listFor(all, limit) {
    var out = [];
    var seen = {};
    for (var i = 0; i < all.length && out.length < limit; i++) {
      var c = all[i];
      if (c.days < 3) continue;
      if (seen[c.seasonId]) continue;
      seen[c.seasonId] = true;
      out.push(c);
    }
    return out;
  }

  function bySeasonFor(all) {
    var out = [];
    for (var i = 0; i < SEASONS.length; i++) {
      var s = SEASONS[i];
      var best = null;
      for (var j = 0; j < all.length; j++) {
        var c = all[j];
        if (!overlaps(c.start, c.end, s.from, s.to)) continue;
        if (!best || compareCandidates(c, best) < 0) best = c;
      }
      out.push({ id: s.id, name: s.name, best: best });
    }
    return out;
  }

  function tipsFor(best, route) {
    var r = normalizeRoute(route);
    var out = [];
    if (!best) return out;
    var bk = best.booking;
    if (bk.peak) {
      out.push(bk.peakName + ' 구간입니다. ' + (r === 'long'
        ? '미주·유럽 장거리 직항은 출발 5~6개월 전(180일 전)'
        : '일본·동남아 단거리는 출발 4개월 전(120일 전)') + '이 예약 골든타임입니다.');
    } else {
      out.push('비수기 구간입니다. ' + (r === 'long'
        ? '장거리는 출발 4개월 전(120일 전)'
        : '단거리는 출발 2개월 전(60일 전)') + ' 안에 예약하면 좌석을 여유롭게 고를 수 있습니다.');
    }
    out.push('출국 추천일은 구간 첫날 ' + formatShort(best.start) + ' — 연휴 시작일과 직전 주말에 몰리는 출국 피크를 피합니다.');
    out.push('귀국은 마지막 날 ' + formatShort(best.end) + ' 오전 편이 저녁 편보다 저렴한 경우가 많습니다. 연차를 하루 더 쓸 수 있으면 다음 날 첫 편으로 돌아오면 귀국 피크를 피합니다.');
    out.push('연휴 직전 주말(출국 집중)과 연휴 마지막 날(귀국 집중)은 항공권 가격이 가장 높습니다. 출발·귀국일을 하루나 이틀 옮겨 가격을 비교해 보세요.');
    return out;
  }

  /* ------------------------------------------------------------- 공개 API */
  function evaluate(leaveDays, options) {
    var opts = options || {};
    var today = normalizeToday(opts.today);
    var route = normalizeRoute(opts.route);
    var n = clampDays(leaveDays);
    var all = decorate(candidatesFor(n), route, today);
    var best = all.length ? all[0] : null;
    var list = listFor(all, n === 0 ? 10 : 6);
    var bySeason = bySeasonFor(all);
    var table = [];
    for (var t = 0; t <= 5; t++) {
      var tb = t === n ? best : bestFor(t, route, today);
      table.push({ leaveDays: t, best: tb });
    }
    return {
      today: today,
      leaveDays: n,
      route: route,
      routeLabel: routeLabel(route),
      best: best,
      list: list,
      bySeason: bySeason,
      table: table,
      tips: tipsFor(best, route)
    };
  }

  function summaryText(result) {
    var r = result;
    if (!r || !r.best) return '에어픽 2027 연차 조합 — 연차 일수를 고르면 최대 연휴와 예약 골든타임이 나옵니다.';
    var b = r.best;
    var bk = b.booking;
    var lines = [];
    lines.push('에어픽 2027 황금연휴 연차 조합 (연차 ' + r.leaveDays + '일 · ' + r.routeLabel + ' · ' + r.today + ' 기준)');
    lines.push('최대 ' + b.days + '일 — ' + formatDot(b.start) + ' ~ ' + formatDot(b.end) + ' · ' + b.label);
    lines.push('연차 사용일: ' + leaveListText(b.leaveDates) + ' (' + b.leaveDays + '일)');
    lines.push('출국 추천일 ' + formatShort(b.start) + ' · 예약 골든타임 ' + formatDot(bk.goldDate) + ' (' + (bk.status === 'wait' ? 'D-' + bk.goldDday + ' 남음' : bk.status === 'passed' ? '지남' : '지난 일정') + ', ' + bk.routeLabel + ' ' + bk.windowDays + '일 전)');
    lines.push('');
    lines.push('추천 조합:');
    for (var i = 0; i < r.list.length; i++) {
      var c = r.list[i];
      lines.push((i + 1) + '. ' + c.label + ' ' + formatShort(c.start) + '~' + formatShort(c.end) + ' · ' + c.days + '일 (연차 ' + c.leaveDays + '일' + (c.leaveDates.length ? ': ' + leaveListText(c.leaveDates) : '') + ')');
    }
    lines.push('');
    lines.push('항공권 성수기 회피 팁:');
    for (var t = 0; t < r.tips.length; t++) lines.push('- ' + r.tips[t]);
    lines.push('');
    lines.push('airpick-kr.github.io/travel.html#leave-2027');
    return lines.join('\n');
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function goldLabel(bk) {
    if (bk.status === 'wait') return 'D-' + bk.goldDday;
    if (bk.status === 'passed') return '골든타임 지남';
    return '지난 일정';
  }

  function goldShort(bk) {
    if (bk.status === 'wait') return 'D-' + bk.goldDday;
    if (bk.status === 'passed') return '지남';
    return '지난 일정';
  }

  function goldSentence(bk) {
    if (bk.status === 'wait') {
      return '예약 골든타임까지 ' + bk.goldDday + '일 남았습니다. ' + formatDot(bk.goldDate) + '까지 예약하면 좋습니다. (' + (bk.peakName || '비수기') + ' · ' + bk.routeLabel + ' ' + bk.windowDays + '일 전)';
    }
    if (bk.status === 'passed') {
      return '예약 골든타임(' + formatDot(bk.goldDate) + ')이 지났습니다. ' + (bk.peak ? '성수기 좌석은 빨리 마릅니다 — ' : '') + '지금 바로 예매하세요. (' + (bk.peakName || '비수기') + ' · ' + bk.routeLabel + ' ' + bk.windowDays + '일 전 기준)';
    }
    return '이미 지난 일정입니다.';
  }

  function itemHTML(c, idx, isBest) {
    var bk = c.booking;
    var cls = 'lp__item' + (isBest ? ' lp__item--best' : '');
    var meta = '연차 ' + c.leaveDays + '일' + (c.leaveDates.length ? ' · ' + leaveListText(c.leaveDates) : '');
    return '<li class="' + cls + '">' +
      '<div class="lp__item-head">' +
        '<span class="lp__rank">' + (idx + 1) + '</span>' +
        '<span class="lp__label">' + esc(c.label) + ' · ' + esc(formatShort(c.start)) + '~' + esc(formatShort(c.end)) + '</span>' +
        '<span class="lp__total">' + c.days + '일</span>' +
      '</div>' +
      '<p class="lp__item-meta"><span>' + esc(meta) + '</span><span>골든타임 ' + esc(goldShort(bk)) + '</span></p>' +
      '<p class="lp__note">출국 ' + esc(formatShort(c.start)) + ' → 귀국 ' + esc(formatShort(c.end)) + ' · ' + esc(bk.peak ? bk.peakName : '비수기') + '</p>' +
    '</li>';
  }

  function resultHTML(result) {
    var r = result;
    if (!r || !r.best) return '<div class="lp__top lp__top--empty"><p class="lp__headline">연차 일수를 입력하면 최대 연휴가 표시됩니다.</p></div>';
    var b = r.best;
    var bk = b.booking;
    var html = '';
    html += '<div class="lp__top lp__top--ok">';
    html += '<span class="lp__badge lp__badge--ok">연차 ' + r.leaveDays + '일 · 최대 ' + b.days + '일</span>';
    html += '<p class="lp__headline">' + esc(formatDot(b.start)) + ' ~ ' + esc(formatDot(b.end)) + ' — ' + esc(b.label) + ' ' + b.days + '일</p>';
    html += '<p class="lp__desc">출국 추천일 ' + esc(formatShort(b.start)) + ' · 귀국일 ' + esc(formatShort(b.end)) + ' · 연차 사용일 ' + esc(leaveListText(b.leaveDates)) + '</p>';
    html += '<ul class="lp__numbers">';
    html += '<li><span>최대 연속 여행일</span><strong>' + b.days + '일</strong><em>연차 ' + r.leaveDays + '일 투입</em></li>';
    html += '<li><span>출국 추천일</span><strong>' + esc(formatShort(b.start)) + '</strong><em>구간 첫날 출국</em></li>';
    html += '<li><span>예약 골든타임</span><strong>' + esc(goldLabel(bk)) + '</strong><em>' + esc(formatDot(bk.goldDate)) + ' · ' + esc(bk.routeLabel) + ' ' + bk.windowDays + '일 전</em></li>';
    html += '<li><span>출국까지</span><strong>' + (bk.tripDday >= 0 ? 'D-' + bk.tripDday : '지남') + '</strong><em>' + esc(formatDot(r.today)) + ' 기준</em></li>';
    html += '</ul>';
    html += '<p class="lp__gold lp__gold--' + bk.status + '">' + esc(goldSentence(bk)) + '</p>';
    html += '</div>';

    html += '<h3 class="lp__sub">연차 ' + r.leaveDays + '일 추천 조합</h3>';
    html += '<ol class="lp__list">';
    for (var i = 0; i < r.list.length; i++) html += itemHTML(r.list[i], i, i === 0);
    html += '</ol>';

    html += '<h3 class="lp__sub">항공권 성수기 회피 팁</h3>';
    html += '<ul class="lp__tips">';
    for (var t = 0; t < r.tips.length; t++) html += '<li>' + esc(r.tips[t]) + '</li>';
    html += '</ul>';

    html += '<h3 class="lp__sub">2027 주요 연휴별 최적 조합 (연차 ' + r.leaveDays + '일)</h3>';
    html += '<ul class="lp__rows">';
    for (var s = 0; s < r.bySeason.length; s++) {
      var row = r.bySeason[s];
      if (!row.best) continue;
      var c = row.best;
      html += '<li><span class="lp__row-name">' + esc(row.name) + '</span>' +
        '<strong>' + esc(formatShort(c.start)) + '~' + esc(formatShort(c.end)) + ' · ' + c.days + '일</strong>' +
        '<em>' + esc(c.leaveDates.length ? '연차 ' + leaveListText(c.leaveDates) : '연차 없음') + '</em></li>';
    }
    html += '</ul>';

    html += '<h3 class="lp__sub">연차 0~5일 한눈에</h3>';
    html += '<ul class="lp__rows lp__rows--table">';
    for (var k = 0; k < r.table.length; k++) {
      var tr = r.table[k];
      if (!tr.best) continue;
      var tb = tr.best;
      html += '<li' + (tr.leaveDays === r.leaveDays ? ' class="lp__row--now"' : '') + '>' +
        '<span class="lp__row-name">연차 ' + tr.leaveDays + '일</span>' +
        '<strong>' + esc(formatShort(tb.start)) + '~' + esc(formatShort(tb.end)) + ' · ' + tb.days + '일</strong>' +
        '<em>' + esc(tb.label) + (tb.leaveDates.length ? ' · 연차 ' + leaveListText(tb.leaveDates) : '') + '</em></li>';
    }
    html += '</ul>';

    html += '<p class="lp__foot">공휴일·대체공휴일은 우주항공청 「2027년 월력요항」(2026-06-29) 기준입니다. 2027년 임시공휴일은 아직 지정되지 않아 반영하지 않았습니다. 예약 골든타임은 일반 권장 기간을 뺀 참고값이며 실제 항공권 가격·좌석은 항공사 조회로 확인하세요.</p>';
    return html;
  }

  /* --------------------------------------------------------------- 화면 UI */
  var uiState = { leaveDays: DEFAULTS.leaveDays, route: DEFAULTS.route };
  var presetApplied = false;
  var lastResult = null;

  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function setStatus(msg) {
    var node = el('lp-copy-status');
    if (node) node.textContent = msg || '';
  }

  function update() {
    var result = evaluate(uiState.leaveDays, { route: uiState.route, today: todayISO() });
    lastResult = result;
    var box = el('lp-result');
    if (box) box.innerHTML = resultHTML(result);
  }

  function applyPreset(preset) {
    if (!preset) return;
    uiState.leaveDays = clampDays(preset.days);
    var input = el('lp-days');
    if (input) input.value = String(uiState.leaveDays);
    setStatus('');
    update();
  }

  function syncRouteSelect() {
    var sel = el('lp-route');
    if (sel && sel.value !== uiState.route) sel.value = uiState.route;
  }

  function resetAll() {
    presetApplied = true;
    uiState.route = DEFAULTS.route;
    syncRouteSelect();
    applyPreset(PRESETS[3]);
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) {
      setStatus(ok ? '연차 조합 요약을 복사했습니다. 단톡방·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 요약을 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 2027 황금연휴 연차 조합', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('lp-form')) return;

    var routeSel = el('lp-route');
    if (routeSel && routeSel.options && !routeSel.options.length) {
      routeSel.innerHTML = '';
      for (var i = 0; i < ROUTES.length; i++) {
        var opt = document.createElement('option');
        opt.value = ROUTES[i].id;
        opt.textContent = ROUTES[i].label;
        routeSel.appendChild(opt);
      }
    }
    syncRouteSelect();

    var daysInput = el('lp-days');
    if (daysInput) {
      daysInput.value = String(uiState.leaveDays);
      daysInput.addEventListener('input', function () {
        uiState.leaveDays = clampDays(daysInput.value);
        update();
      });
      daysInput.addEventListener('change', function () {
        uiState.leaveDays = clampDays(daysInput.value);
        daysInput.value = String(uiState.leaveDays);
        update();
      });
    }
    if (routeSel) {
      routeSel.addEventListener('change', function () {
        uiState.route = normalizeRoute(routeSel.value);
        update();
      });
    }

    var presets = el('lp-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-lp-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var id = t.getAttribute('data-lp-preset');
        for (var p = 0; p < PRESETS.length; p++) if (PRESETS[p].id === id) { presetApplied = true; applyPreset(PRESETS[p]); }
      });
    }

    var form = el('lp-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('lp-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('lp-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('lp-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    if (!presetApplied) update();
  }

  var api = {
    UPDATED: UPDATED,
    YEAR: YEAR,
    RANGE_START: RANGE_START,
    RANGE_END: RANGE_END,
    TODAY_DEFAULT: TODAY_DEFAULT,
    MAX_LEAVE: MAX_LEAVE,
    HOLIDAYS: HOLIDAYS,
    SEASONS: SEASONS,
    PEAK_RANGES: PEAK_RANGES,
    ROUTES: ROUTES,
    BOOKING_DAYS: BOOKING_DAYS,
    PRESETS: PRESETS,
    DEFAULTS: DEFAULTS,
    parseISO: parseISO,
    addDays: addDays,
    diffDays: diffDays,
    weekdayKo: weekdayKo,
    formatShort: formatShort,
    formatDot: formatDot,
    isOffDay: isOffDay,
    holidayName: holidayName,
    seasonFor: seasonFor,
    peakFor: peakFor,
    bookingFor: bookingFor,
    candidatesFor: candidatesFor,
    evaluate: evaluate,
    tipsFor: tipsFor,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.AirPickLeave2027 = api;
  g.Leave2027UI = {
    init: init,
    render: update,
    state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset,
    resetAll: resetAll,
    copySummary: copySummary,
    shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
