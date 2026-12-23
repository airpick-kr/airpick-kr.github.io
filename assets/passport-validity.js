/* =========================================================================
   에어픽(AirPick) · 여권 유효기간·만료 D-day 체크 계산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickPassportValidity)과 화면 연결(PassportValidityUI)을 나눕니다.
     계산은 tests/passport-validity.test.js 에서 검증합니다.
   · 여행지별 여권 잔여 유효기간 규정은 에어픽 「취항지 시차·입국서류」
     (assets/destinations.js, 2026-12-18 공식 안내 확인)의 20개 취항지 기준을 따릅니다.
     일본·미국·영국·호주는 '체류 기간 동안 유효'(6개월 권장), 대만·태국·베트남·필리핀·
     싱가포르·인도네시아는 '입국일 기준 6개월 이상', 홍콩은 '체류 기간 외 1개월 이상',
     마카오는 '체류 종료 후 90일 이상', 프랑스(솅겐)는 '출국일 기준 3개월 이상 +
     발급일로부터 10년 이내'입니다.
   · 입력: 여권 만료일·출국일·귀국일·여행지·(선택) 여권 발급일.
     출력: 여행지 규정 대비 필요 최소 만료일과 여유/부족 일수, 오늘 기준 만료 D-day,
     귀국일 기준 잔여 유효기간(개월·일), 만료 6개월 전 갱신 준비 시점, 솅겐 10년 규칙 판정.
   · 기준일 2026-12-23. 참고용 판정이며 최종 입국 가능 여부는 각국 입국심사에서 결정됩니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-23';
  var TODAY_DEFAULT = '2026-12-23';
  var DAY_MS = 86400000;
  var WD_KO = ['일', '월', '화', '수', '목', '금', '토'];

  /* mode: stay(체류 기간 동안 유효) · entry6(입국일 기준 6개월) · exit1m(체류 종료 후 1개월)
           exit90d(체류 종료 후 90일) · exit3m(출국일 기준 3개월, 발급 10년 이내) · other6(안전 기준 6개월) */
  var DESTINATIONS = [
    { id: 'japan', label: '일본', cities: '도쿄·오사카·후쿠오카·삿포로', mode: 'stay',
      rule: '체류 기간 동안 유효', note: '6개월 이상 권장(일본은 6개월 의무 규정 없음)' },
    { id: 'taiwan', label: '대만', cities: '타이베이', mode: 'entry6',
      rule: '입국일 기준 6개월 이상', note: '한국 여권은 예외 없음' },
    { id: 'hongkong', label: '홍콩', cities: '홍콩', mode: 'exit1m',
      rule: '체류 기간 외 1개월 이상', note: '외교부 기준 · 긴급여권 3개월, e-Channel 등록은 6개월 이상' },
    { id: 'macau', label: '마카오', cities: '마카오', mode: 'exit90d',
      rule: '체류 종료 후 90일 이상', note: '외교부 안내: 여행 일정 제외 최소 3개월' },
    { id: 'thailand', label: '태국', cities: '방콕', mode: 'entry6',
      rule: '입국일 기준 6개월 이상', note: '주태국 대사관 권장 기준' },
    { id: 'vietnam', label: '베트남', cities: '다낭·나트랑', mode: 'entry6',
      rule: '입국일 기준 6개월 이상', note: '' },
    { id: 'philippines', label: '필리핀', cities: '세부', mode: 'entry6',
      rule: '입국일 기준 6개월 이상', note: '필리핀을 떠나는 항공권 필요' },
    { id: 'singapore', label: '싱가포르', cities: '싱가포르', mode: 'entry6',
      rule: '입국일 기준 6개월 이상', note: '주싱가포르 대사관 안내 기준' },
    { id: 'indonesia', label: '인도네시아', cities: '발리', mode: 'entry6',
      rule: '입국일 기준 6개월 이상', note: '귀국 또는 제3국행 항공권 필요' },
    { id: 'usa', label: '미국', cities: '괌·호놀룰루·로스앤젤레스·뉴욕', mode: 'stay',
      rule: '체류 기간 동안 유효', note: '한국은 미국 6개월 규정 면제국 · 6개월 이상 권장' },
    { id: 'france', label: '프랑스(솅겐)', cities: '파리', mode: 'exit3m',
      rule: '출국일 기준 3개월 이상', note: '발급일로부터 10년 이내 여권' },
    { id: 'uk', label: '영국', cities: '런던', mode: 'stay',
      rule: '체류 기간 동안 유효', note: '6개월 의무 규정 없음' },
    { id: 'australia', label: '호주', cities: '시드니', mode: 'stay',
      rule: '체류 기간 동안 유효', note: '공식 최소 기간 없음 · 6개월 이상 권장' },
    { id: 'other', label: '기타 국가', cities: '자료 없는 여행지', mode: 'other6',
      rule: '귀국일 기준 6개월 이상(안전 기준)', note: '대부분의 국가가 6개월 이상 유효한 여권을 요구·권장합니다' }
  ];

  var DEFAULTS = {
    expiry: '2028-03-31',
    depart: '2027-02-06',
    returnDate: '2027-02-14',
    destId: 'japan',
    issued: '2018-04-02'
  };

  var PRESETS = [
    { id: 'tokyo', label: '도쿄 4일 · 2028-03 만료', expiry: '2028-03-31', depart: '2027-02-06', returnDate: '2027-02-09', destId: 'japan', issued: '2018-04-02' },
    { id: 'bangkok', label: '방콕 5일 · 2027-04 만료', expiry: '2027-04-30', depart: '2027-02-06', returnDate: '2027-02-10', destId: 'thailand', issued: '2017-05-02' },
    { id: 'paris', label: '파리 8일 · 2027-09 만료', expiry: '2027-09-30', depart: '2027-03-20', returnDate: '2027-03-27', destId: 'france', issued: '2018-03-01' },
    { id: 'newyork', label: '뉴욕 7일 · 2027-02 만료', expiry: '2027-02-20', depart: '2027-02-06', returnDate: '2027-02-12', destId: 'usa', issued: '2017-02-21' }
  ];

  /* ------------------------------------------------------------ 날짜 계산 */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function parseISO(s) {
    if (typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
    if (!m) return null;
    var y = parseInt(m[1], 10), mo = parseInt(m[2], 10), d = parseInt(m[3], 10);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var ms = Date.UTC(y, mo - 1, d);
    var dt = new Date(ms);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return ms;
  }

  function isoFromMs(ms) {
    var dt = new Date(ms);
    return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
  }

  function addDays(iso, n) {
    var ms = parseISO(iso);
    if (ms === null) return null;
    return isoFromMs(ms + n * DAY_MS);
  }

  function daysInMonth(y, m) { /* m: 1~12 */
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  function addMonths(iso, n) {
    var ms = parseISO(iso);
    if (ms === null) return null;
    var dt = new Date(ms);
    var total = dt.getUTCFullYear() * 12 + dt.getUTCMonth() + n;
    var ty = Math.floor(total / 12);
    var tm = total - ty * 12; /* 0~11 */
    var d = Math.min(dt.getUTCDate(), daysInMonth(ty, tm + 1));
    return isoFromMs(Date.UTC(ty, tm, d));
  }

  function addYears(iso, n) { return addMonths(iso, n * 12); }

  function diffDays(fromIso, toIso) {
    var a = parseISO(fromIso), b = parseISO(toIso);
    if (a === null || b === null) return null;
    return Math.round((b - a) / DAY_MS);
  }

  function weekdayKo(iso) {
    var ms = parseISO(iso);
    if (ms === null) return '';
    return WD_KO[new Date(ms).getUTCDay()];
  }

  function formatDot(iso) {
    if (parseISO(iso) === null) return '';
    return iso.slice(0, 4) + '.' + iso.slice(5, 7) + '.' + iso.slice(8, 10) + '(' + weekdayKo(iso) + ')';
  }

  function formatShort(iso) {
    if (parseISO(iso) === null) return '';
    return parseInt(iso.slice(5, 7), 10) + '/' + parseInt(iso.slice(8, 10), 10) + '(' + weekdayKo(iso) + ')';
  }

  /* fromIso → toIso까지의 개월·일 (달력 기준, from이 더 늦으면 음수) */
  function monthsDays(fromIso, toIso) {
    var a = parseISO(fromIso), b = parseISO(toIso);
    if (a === null || b === null) return null;
    var sign = b >= a ? 1 : -1;
    var start = sign > 0 ? fromIso : toIso;
    var end = sign > 0 ? toIso : fromIso;
    var months = 0, cur = start, endMs = parseISO(end);
    while (true) {
      var nx = addMonths(cur, 1);
      if (nx && parseISO(nx) <= endMs) { cur = nx; months++; } else break;
    }
    var days = diffDays(cur, end);
    return { months: months * sign, days: days * sign };
  }

  function formatMonthsDays(md) {
    if (!md) return '';
    var sign = md.months < 0 || md.days < 0 ? '-' : '';
    var m = Math.abs(md.months), d = Math.abs(md.days);
    return sign + m + '개월 ' + d + '일';
  }

  function todayKst() {
    try { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); } catch (e) { return TODAY_DEFAULT; }
  }

  /* ------------------------------------------------------------ 판정 로직 */
  function destById(id) {
    for (var i = 0; i < DESTINATIONS.length; i++) if (DESTINATIONS[i].id === id) return DESTINATIONS[i];
    return null;
  }

  function requiredFor(dest, depart, returnDate) {
    if (dest.mode === 'stay') return { date: returnDate, note: '귀국일까지 유효', short: '귀국일까지 유효' };
    if (dest.mode === 'entry6') return { date: addMonths(depart, 6), note: '출국일(입국일) + 6개월', short: '출국일 + 6개월' };
    if (dest.mode === 'exit1m') return { date: addMonths(returnDate, 1), note: '귀국일 + 1개월', short: '귀국일 + 1개월' };
    if (dest.mode === 'exit90d') return { date: addDays(returnDate, 90), note: '귀국일 + 90일', short: '귀국일 + 90일' };
    if (dest.mode === 'exit3m') return { date: addMonths(returnDate, 3), note: '귀국일 + 3개월', short: '귀국일 + 3개월' };
    return { date: addMonths(returnDate, 6), note: '귀국일 + 6개월(안전 기준)', short: '귀국일 + 6개월' };
  }

  function evaluate(input) {
    var raw = input || {};
    var expiry = String(raw.expiry || '').trim();
    var depart = String(raw.depart || '').trim();
    var returnDate = String(raw.returnDate || '').trim();
    var issued = String(raw.issued || '').trim();
    var today = parseISO(raw.today) !== null ? raw.today : TODAY_DEFAULT;

    if (parseISO(expiry) === null) return { ok: false, reason: '여권 만료일을 YYYY-MM-DD 형식으로 입력하세요.' };
    if (parseISO(depart) === null) return { ok: false, reason: '출국일을 입력하세요.' };
    if (parseISO(returnDate) === null) return { ok: false, reason: '귀국일을 입력하세요.' };
    if (parseISO(returnDate) < parseISO(depart)) return { ok: false, reason: '귀국일이 출국일보다 빠릅니다. 날짜를 확인하세요.' };

    var dest = destById(raw.destId) || DESTINATIONS[DESTINATIONS.length - 1];
    var req = requiredFor(dest, depart, returnDate);
    var marginDays = diffDays(req.date, expiry);          /* +면 만료일이 필요일보다 뒤(여유) */
    var dday = diffDays(today, expiry);                    /* 만료까지 남은 일수(오늘 기준) */
    var tripDays = diffDays(depart, returnDate) + 1;
    var sixMonthDate = addMonths(returnDate, 6);
    var renewFrom = addMonths(expiry, -6);
    var renewSoon = parseISO(today) >= parseISO(renewFrom);

    var issued10yDate = '';
    var issueTooOld = false;
    if (parseISO(issued) !== null) {
      issued10yDate = addYears(issued, 10);
      if (dest.mode === 'exit3m' && parseISO(issued10yDate) < parseISO(returnDate)) issueTooOld = true;
    }

    var status;
    if (dday < 0) status = 'expired';
    else if (marginDays < 0 || issueTooOld) status = 'short';
    else if (parseISO(expiry) < parseISO(sixMonthDate)) status = 'warn';
    else status = 'ok';

    var statusLabel, headline, desc;
    if (status === 'expired') {
      statusLabel = '여권 만료 — 여행 불가';
      headline = '여권이 이미 만료되었습니다 (' + (-dday) + '일 지남)';
    } else if (status === 'short' && issueTooOld && marginDays >= 0) {
      statusLabel = '발급 10년 초과 — 솅겐 요건 미달';
      headline = '여권이 ' + formatDot(issued10yDate) + '에 발급 10년을 넘습니다 (귀국일 ' + formatDot(returnDate) + ')';
    } else if (status === 'short') {
      statusLabel = '규정 미달 — ' + Math.max(0, -marginDays) + '일 부족';
      headline = '필요 최소 만료일 ' + formatDot(req.date) + '보다 ' + Math.max(0, -marginDays) + '일 먼저 만료됩니다';
    } else if (status === 'warn') {
      statusLabel = '규정 충족 · 6개월 권장 미만';
      headline = '규정은 충족하지만 귀국일 + 6개월(' + formatDot(sixMonthDate) + ')보다 일찍 만료됩니다';
    } else {
      statusLabel = '충분 — 규정 여유 ' + marginDays + '일';
      headline = '필요 최소 만료일 ' + formatDot(req.date) + '보다 ' + marginDays + '일 여유 있습니다';
    }
    desc = dest.label + ' — ' + dest.rule + (dest.note ? ' · ' + dest.note : '');

    return {
      ok: true,
      today: today,
      expiry: expiry,
      depart: depart,
      returnDate: returnDate,
      issued: parseISO(issued) !== null ? issued : '',
      destId: dest.id,
      dest: dest,
      tripDays: tripDays,
      requiredExpiry: req.date,
      requiredNote: req.note,
      requiredShort: req.short,
      marginDays: marginDays,
      dday: dday,
      sixMonthDate: sixMonthDate,
      renewFrom: renewFrom,
      renewSoon: renewSoon,
      issued10yDate: issued10yDate,
      issueTooOld: issueTooOld,
      status: status,
      statusLabel: statusLabel,
      headline: headline,
      desc: desc,
      remain: monthsDays(returnDate, expiry),
      ddayText: dday >= 0 ? 'D-' + dday : 'D+' + (-dday)
    };
  }

  /* ------------------------------------------------------------ 요약·결과 HTML */
  function summaryText(result) {
    var r = result;
    if (!r || !r.ok) return '에어픽 여권 유효기간 체크 — 여권 만료일과 출국·귀국일을 넣으면 여행지 규정에 맞는지 판정합니다.';
    var lines = [];
    lines.push('에어픽 여권 유효기간 체크 (' + r.today + ' 기준)');
    lines.push(r.dest.label + ' · ' + r.dest.rule + (r.dest.note ? ' (' + r.dest.note + ')' : ''));
    lines.push('판정: ' + r.statusLabel + ' — ' + r.headline);
    lines.push('여권 만료일 ' + formatDot(r.expiry) + ' · 만료까지 ' + (r.dday >= 0 ? 'D-' + r.dday : 'D+' + (-r.dday)) + '일');
    lines.push('여행 ' + formatShort(r.depart) + ' ~ ' + formatShort(r.returnDate) + ' (' + r.tripDays + '일) · 귀국일 기준 잔여 ' + formatMonthsDays(r.remain));
    lines.push('필요 최소 만료일 ' + formatDot(r.requiredExpiry) + ' (' + r.requiredNote + ') · 규정 대비 ' +
      (r.marginDays >= 0 ? '+' + r.marginDays + '일 여유' : Math.abs(r.marginDays) + '일 부족'));
    lines.push('6개월 권장 기준 ' + formatDot(r.sixMonthDate) + ' · 갱신 준비 시작일 ' + formatDot(r.renewFrom) + (r.renewSoon ? ' (이미 갱신 시점)' : ''));
    if (r.destId === 'france' && r.issued10yDate) {
      lines.push('솅겐 발급 10년 규칙: 발급 10년 되는 날 ' + formatDot(r.issued10yDate) + (r.issueTooOld ? ' — 귀국일보다 이릅니다(요건 미달)' : ' — 귀국일보다 늦어 충족'));
    }
    lines.push('출처: 외교부 해외안전여행·각국 대사관 안내(에어픽 2026-12-18 확인) · 참고용 판정');
    lines.push('airpick-kr.github.io/travel.html#passport-validity');
    return lines.join('\n');
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function resultHTML(result) {
    var r = result;
    if (!r) {
      return '<div class="pv__top pv__top--empty"><p class="pv__headline">여권 만료일과 출국·귀국일을 넣으면 판정이 시작됩니다.</p></div>';
    }
    if (!r.ok) {
      return '<div class="pv__top pv__top--empty"><p class="pv__headline">' + esc(r.reason || '입력을 확인하세요.') + '</p></div>';
    }
    var tier = r.status === 'ok' ? 'ok' : (r.status === 'warn' ? 'warn' : 'short');
    var html = '<div class="pv__top pv__top--' + tier + '">';
    html += '<span class="pv__badge pv__badge--' + tier + '">' + esc(r.statusLabel) + '</span>';
    html += '<p class="pv__headline">' + esc(r.headline) + '</p>';
    html += '<p class="pv__desc">' + esc(r.desc) + '</p>';
    html += '<ul class="pv__numbers">' +
      '<li><span>여권 만료까지</span><strong>' + esc(r.ddayText) + '일</strong><em>' + esc(formatDot(r.expiry)) + '</em></li>' +
      '<li><span>귀국일 기준 잔여</span><strong>' + esc(formatMonthsDays(r.remain)) + '</strong><em>' + esc(formatShort(r.returnDate)) + ' 귀국</em></li>' +
      '<li><span>필요 최소 만료일</span><strong>' + esc(formatDot(r.requiredExpiry)) + '</strong><em>' + esc(r.requiredNote) + '</em></li>' +
      '<li><span>규정 대비</span><strong>' + (r.marginDays >= 0 ? '+' + esc(r.marginDays) + '일 여유' : esc(Math.abs(r.marginDays)) + '일 부족') + '</strong><em>' + esc(r.dest.rule) + '</em></li>' +
      '</ul>';
    html += '</div>';

    html += '<ul class="pv__rows">';
    html += '<li><span class="pv__row-name">여행지 규정</span><strong>' + esc(r.dest.label) + ' · ' + esc(r.dest.rule) + '</strong>' +
      '<em>' + esc(r.dest.cities) + (r.dest.note ? ' · ' + esc(r.dest.note) : '') + '</em></li>';
    html += '<li><span class="pv__row-name">여행 일정</span><strong>' + esc(formatDot(r.depart)) + ' ~ ' + esc(formatDot(r.returnDate)) + ' · ' + esc(r.tripDays) + '일</strong></li>';
    html += '<li><span class="pv__row-name">6개월 권장 기준</span><strong>' + esc(formatDot(r.sixMonthDate)) + '까지 유효 권장</strong>' +
      '<em>' + (r.status === 'ok' ? '6개월 권장 기준도 충족합니다' : '권장 기준보다 먼저 만료됩니다. 갱신을 미리 준비하세요') + '</em></li>';
    html += '<li><span class="pv__row-name">갱신 준비 시점</span><strong>' + esc(formatDot(r.renewFrom)) + '부터 갱신 준비</strong>' +
      '<em>' + (r.renewSoon ? '오늘(' + esc(formatDot(r.today)) + ')이 이미 갱신 준비 시점입니다' : '만료 6개월 전을 기준으로 계산했습니다') + '</em></li>';
    if (r.destId === 'france') {
      if (r.issued10yDate) {
        html += '<li><span class="pv__row-name">솅겐 10년 규칙</span><strong>' + esc(formatDot(r.issued10yDate)) + ' 발급 10년' + (r.issueTooOld ? ' — 요건 미달' : ' — 충족') + '</strong><em>솅겐은 출국일 기준 최근 10년 이내 발급 여권이어야 합니다</em></li>';
      } else {
        html += '<li><span class="pv__row-name">솅겐 10년 규칙</span><strong>발급일을 넣으면 확인합니다</strong><em>솅겐은 최근 10년 이내 발급 여권이어야 합니다</em></li>';
      }
    }
    html += '</ul>';
    html += '<p class="pv__foot">기준일 ' + UPDATED + ' · 여권 규정은 외교부 해외안전여행·각국 대사관 안내(2026-12-18 확인)를 정리한 참고값입니다. 실제 입국 가능 여부는 각국 입국심사에서 결정되며, 규정은 예고 없이 바뀔 수 있어 출국 전 공식 안내를 다시 확인하세요. 여권 재발급은 여행 최소 한 달 전에는 신청하는 것이 안전합니다.</p>';
    return html;
  }

  /* ================================================================ 화면 연결 */
  var uiState = {
    expiry: DEFAULTS.expiry,
    depart: DEFAULTS.depart,
    returnDate: DEFAULTS.returnDate,
    destId: DEFAULTS.destId,
    issued: DEFAULTS.issued
  };
  var lastResult = null;
  var presetApplied = false;

  function el(id) { return document.getElementById(id); }

  function setStatus(msg) {
    var node = el('pv-copy-status');
    if (node) node.textContent = msg || '';
  }

  function fillDestSelect() {
    var sel = el('pv-dest');
    if (!sel) return;
    if (!sel.options || !sel.options.length) {
      var html = '';
      for (var i = 0; i < DESTINATIONS.length; i++) {
        html += '<option value="' + esc(DESTINATIONS[i].id) + '">' + esc(DESTINATIONS[i].label) + ' — ' + esc(DESTINATIONS[i].rule) + '</option>';
      }
      sel.innerHTML = html;
    }
    sel.value = uiState.destId;
  }

  function syncDom() {
    var map = { 'pv-expiry': uiState.expiry, 'pv-depart': uiState.depart, 'pv-return': uiState.returnDate, 'pv-issued': uiState.issued };
    Object.keys(map).forEach(function (id) {
      var node = el(id);
      if (node) node.value = map[id] || '';
    });
    var sel = el('pv-dest');
    if (sel) sel.value = uiState.destId;
  }

  function readForm() {
    return {
      expiry: el('pv-expiry') ? el('pv-expiry').value : uiState.expiry,
      depart: el('pv-depart') ? el('pv-depart').value : uiState.depart,
      returnDate: el('pv-return') ? el('pv-return').value : uiState.returnDate,
      destId: el('pv-dest') ? el('pv-dest').value : uiState.destId,
      issued: el('pv-issued') ? el('pv-issued').value : uiState.issued
    };
  }

  function update() {
    var raw = readForm();
    uiState.expiry = raw.expiry;
    uiState.depart = raw.depart;
    uiState.returnDate = raw.returnDate;
    uiState.destId = raw.destId || 'other';
    uiState.issued = raw.issued;
    var result = evaluate({
      expiry: uiState.expiry, depart: uiState.depart, returnDate: uiState.returnDate,
      destId: uiState.destId, issued: uiState.issued, today: todayKst()
    });
    lastResult = result;
    var box = el('pv-result');
    if (box) box.innerHTML = resultHTML(result);
  }

  function applyPreset(p) {
    if (!p) return;
    uiState.expiry = p.expiry;
    uiState.depart = p.depart;
    uiState.returnDate = p.returnDate;
    uiState.destId = p.destId;
    uiState.issued = p.issued || '';
    presetApplied = true;
    syncDom();
    setStatus('');
    update();
  }

  function resetAll() {
    uiState.expiry = DEFAULTS.expiry;
    uiState.depart = DEFAULTS.depart;
    uiState.returnDate = DEFAULTS.returnDate;
    uiState.destId = DEFAULTS.destId;
    uiState.issued = DEFAULTS.issued;
    presetApplied = false;
    syncDom();
    setStatus('');
    update();
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) {
      setStatus(ok ? '여권 유효기간 판정을 복사했습니다. 메모·단톡방에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 판정을 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 여권 유효기간 체크', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('pv-form')) return;

    fillDestSelect();
    syncDom();

    ['pv-expiry', 'pv-depart', 'pv-return', 'pv-issued', 'pv-dest'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });

    var presets = el('pv-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-pv-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var id = t.getAttribute('data-pv-preset');
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) applyPreset(PRESETS[i]);
      });
    }

    var form = el('pv-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('pv-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('pv-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('pv-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    if (!presetApplied) update();
  }

  var api = {
    UPDATED: UPDATED,
    TODAY_DEFAULT: TODAY_DEFAULT,
    DESTINATIONS: DESTINATIONS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    parseISO: parseISO,
    addDays: addDays,
    addMonths: addMonths,
    addYears: addYears,
    diffDays: diffDays,
    weekdayKo: weekdayKo,
    formatDot: formatDot,
    formatShort: formatShort,
    monthsDays: monthsDays,
    formatMonthsDays: formatMonthsDays,
    todayKst: todayKst,
    destById: destById,
    requiredFor: requiredFor,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.AirPickPassportValidity = api;
  g.PassportValidityUI = {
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
