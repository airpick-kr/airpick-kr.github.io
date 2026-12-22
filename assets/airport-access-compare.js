/* =========================================================================
   에어픽(AirPick) · 공항 가는 방법 총비용 비교기 (인천공항)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirportAccessCompare)과 화면 연결(AirportAccessCompareUI)을
     나눕니다. 계산은 tests/airport-access-compare.test.js 에서 검증합니다.
   · 인천공항 T1·T2까지 가는 방법을 왕복 총비용으로 비교합니다:
       자가용 장기·예약주차장 · 자가용 단기주차장 · 발렛(주차대행) ·
       택시(주간) · 인터내셔널택시 정액(서울) · 택시(심야 23~02시 40%) ·
       공항 리무진버스 · 공항철도 일반열차 · 공항철도 직통열차
   · 기준(2026-12-23 확인)
       - 인천국제공항공사 주차요금: 소형 승용차 24시간 상한 장기·예약 9,000원,
         단기 24,000원 (최초 10분 무료)
       - 공식 주차대행(발렛): 예약 필수·현장접수 불가, T1 맥서브·T2 아마노코리아,
         일반차량 대행료 20,000원(경차·장애·유공자 10,000원) + 장기주차장 요금
       - 택시: 서울특별시 중형 택시요금(2023-02-01 시행) 기본 4,800원(1.6km)·
         131m당 100원, 23~02시 40% 심야할증(기본 6,700원·131m당 140원),
         영종대교 통행료 3,200원(편도). 인천공항 인터내셔널택시 서울 A~E 정액
         (중형 70,000~95,000원, 통행료 포함, 1대 편도)
       - 공항철도: 서울역 출발 일반열차 T1 4,750원·T2 5,350원, 직통열차 13,000원
       - 공항 리무진: 인천공항 버스정보(2026-12-18 확인) 노선별 성인 편도 요금
   · 거리·요금은 노선·정체·입출차 시각에 따라 달라지는 참고용 추정입니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-23';

  var TERMINALS = [
    { id: 'T1', label: '인천공항 제1터미널 (T1)', short: 'T1', taxiExtraKm: 0, arexGeneral: 4750, arexDirect: 13000 },
    { id: 'T2', label: '인천공항 제2터미널 (T2)', short: 'T2', taxiExtraKm: 3, arexGeneral: 5350, arexDirect: 13000 }
  ];

  /* taxiKm: 인천공항 T1까지 대표 거리(공항버스 노선 기준), busFare: 리무진 성인 편도,
     flatZone: 인터내셔널택시 서울 구간(A~E) — 없으면 정액 옵션을 넣지 않습니다. */
  var ZONES = [
    { id: 'seoul', label: '서울역·시청·광화문', taxiKm: 58, busFare: 17000, busRoutes: '6001·6005·6701', flatZone: 'C' },
    { id: 'gangnam', label: '강남·서초', taxiKm: 68, busFare: 17000, busRoutes: '6009·6020', flatZone: 'D' },
    { id: 'jamsil', label: '잠실·송파·강동', taxiKm: 72, busFare: 17000, busRoutes: '6006·6200', flatZone: 'E' },
    { id: 'hongdae', label: '홍대·신촌·마포', taxiKm: 62, busFare: 17000, busRoutes: '6002·6015', flatZone: 'B' },
    { id: 'bucheon', label: '부천·시흥', taxiKm: 42, busFare: 9200, busRoutes: '7001', flatZone: null },
    { id: 'suwon', label: '수원·경기 남부', taxiKm: 75, busFare: 16400, busRoutes: '4000', flatZone: null }
  ];

  var PARKING = { longPerDay: 9000, shortPerDay: 24000 };
  var VALET = { serviceFee: 20000, discountFee: 10000, parkingPerDay: 9000 };
  var TAXI = {
    day: { base: 4800, baseKm: 1.6, unit: 100, step: 131 },
    night40: { base: 6700, baseKm: 1.6, unit: 140, step: 131 },
    night20: { base: 5800, baseKm: 1.6, unit: 120, step: 131 },
    toll: 3200
  };
  var INT_TAXI = { A: 70000, B: 75000, C: 85000, D: 90000, E: 95000 };
  var INT_TAXI_DISTRICTS = {
    A: '강서구', B: '양천·구로·영등포·마포·은평·서대문',
    C: '금천·관악·동작·용산·중·종로', D: '서초·강남·성동·동대문·성북·강북',
    E: '송파·강동·광진·중랑·노원·도봉'
  };

  var DEFAULTS = { terminal: 'T1', zone: 'seoul', days: 4, people: 2, freeValet: false };

  var PRESETS = [
    { id: 'solo-seoul', label: '혼자 · 서울역 · 4일', terminal: 'T1', zone: 'seoul', days: 4, people: 1, freeValet: false },
    { id: 'couple-gangnam', label: '2명 · 강남 · 5일', terminal: 'T1', zone: 'gangnam', days: 5, people: 2, freeValet: false },
    { id: 'family-suwon', label: '4명 · 수원 · 4일', terminal: 'T1', zone: 'suwon', days: 4, people: 4, freeValet: false },
    { id: 'family-jamsil', label: '4명 · 잠실 · 5일', terminal: 'T2', zone: 'jamsil', days: 5, people: 4, freeValet: false },
    { id: 'bucheon-day', label: '1명 · 부천 · 2일', terminal: 'T1', zone: 'bucheon', days: 2, people: 1, freeValet: true }
  ];

  var HAS = Object.prototype.hasOwnProperty;
  var TO_STRING = Object.prototype.toString;

  function isArray(v) { return TO_STRING.call(v) === '[object Array]'; }

  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원명일]/g, '');
    if (!text) return 0;
    var n = parseFloat(text);
    return isFinite(n) ? n : 0;
  }

  function clampInt(value, min, max, fallback) {
    var n = Math.round(toNumber(value));
    if (!isFinite(n)) n = fallback;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatWon(n) {
    var value = Math.round(toNumber(n));
    var sign = value < 0 ? '-' : '';
    return sign + String(Math.abs(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  function terminalById(id) {
    for (var i = 0; i < TERMINALS.length; i++) if (TERMINALS[i].id === id) return TERMINALS[i];
    return TERMINALS[0];
  }

  function zoneById(id) {
    for (var i = 0; i < ZONES.length; i++) if (ZONES[i].id === id) return ZONES[i];
    return ZONES[0];
  }

  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  /* 서울 중형 일반택시 미터 요금 + 영종대교 통행료(편도) */
  function taxiOneWay(km, mode) {
    var key = mode === 'night40' ? 'night40' : (mode === 'night20' ? 'night20' : 'day');
    var t = TAXI[key];
    var distance = Math.max(0, Number(km) || 0);
    var meters = Math.max(0, distance * 1000 - t.baseKm * 1000);
    var units = Math.ceil(meters / t.step);
    var meter = t.base + units * t.unit;
    return { km: distance, mode: key, meter: meter, toll: TAXI.toll, total: meter + TAXI.toll };
  }

  function taxiRoundTrip(km, mode) {
    var one = taxiOneWay(km, mode);
    return { oneWay: one.total, total: one.total * 2, km: one.km, mode: one.mode, meter: one.meter, toll: one.toll };
  }

  function normalize(input) {
    var src = input || {};
    var terminal = terminalById(String(src.terminal || DEFAULTS.terminal));
    var zone = zoneById(String(src.zone || DEFAULTS.zone));
    return {
      terminal: terminal,
      zone: zone,
      days: clampInt(src.days === undefined ? DEFAULTS.days : src.days, 1, 30, DEFAULTS.days),
      people: clampInt(src.people === undefined ? DEFAULTS.people : src.people, 1, 10, DEFAULTS.people),
      freeValet: !!src.freeValet
    };
  }

  function evaluate(input) {
    var n = normalize(input);
    var term = n.terminal;
    var zone = n.zone;
    var days = n.days;
    var people = n.people;
    var km = zone.taxiKm + term.taxiExtraKm;

    var parkingLong = days * PARKING.longPerDay;
    var parkingShort = days * PARKING.shortPerDay;
    var valetService = n.freeValet ? 0 : VALET.serviceFee;
    var valetTotal = valetService + days * VALET.parkingPerDay;
    var taxiDay = taxiRoundTrip(km, 'day');
    var taxiNight = taxiRoundTrip(km, 'night40');
    var busTotal = zone.busFare * people * 2;
    var arexGeneralTotal = term.arexGeneral * people * 2;
    var arexDirectTotal = term.arexDirect * people * 2;

    var options = [];
    options.push({
      id: 'parking-long', kind: 'car', label: '자가용 장기·예약주차장',
      total: parkingLong,
      note: '24시간 상한 9,000원 × ' + days + '일 · 무료 셔틀(1~7번 승차장)로 터미널 이동 · 예약주차장도 같은 요금(보증금 10,000원)'
    });
    options.push({
      id: 'parking-short', kind: 'car', label: '자가용 단기주차장',
      total: parkingShort,
      note: '24시간 상한 24,000원 × ' + days + '일 · 터미널 바로 앞이지만 ' +
        (days >= 2 ? '2일 이상은 장기주차장보다 ' + formatWon(parkingShort - parkingLong) + ' 더 비쌉니다' : '짧게 들를 때만 유리합니다'),
      warn: days >= 2
    });
    options.push({
      id: 'valet', kind: 'car', label: n.freeValet ? '발렛(무료 카드 · 주차비만)' : '발렛(주차대행)',
      total: valetTotal,
      note: (n.freeValet
        ? '카드사 제휴로 대행료 20,000원 면제 · '
        : '대행료 20,000원 + ') + '장기주차 요금 9,000원 × ' + days + '일 · 예약 필수(현장접수 불가) · T1 맥서브·T2 아마노코리아'
    });
    options.push({
      id: 'taxi-day', kind: 'taxi', label: '택시 (주간 · 일반 중형)',
      total: taxiDay.total,
      note: '약 ' + km + 'km 왕복 · 미터 ' + formatWon(taxiDay.oneWay - TAXI.toll) + ' + 통행료 3,200원 = 편도 ' +
        formatWon(taxiDay.oneWay) + ' · 정체 시 더 높음'
    });
    if (zone.flatZone && HAS.call(INT_TAXI, zone.flatZone)) {
      var flat = INT_TAXI[zone.flatZone];
      options.push({
        id: 'taxi-intl', kind: 'taxi', label: '인터내셔널택시 정액 (서울 ' + zone.flatZone + '구간)',
        total: flat * 2,
        note: '중형 편도 ' + formatWon(flat) + '(통행료 포함) × 2 · 외국어 가능 지정 택시 · 예약 1644-2255 · 대상: ' + INT_TAXI_DISTRICTS[zone.flatZone]
      });
    }
    options.push({
      id: 'taxi-night', kind: 'taxi', label: '택시 (심야 23~02시 · 40% 할증)',
      total: taxiNight.total,
      note: '약 ' + km + 'km 왕복 · 기본 6,700원·131m당 140원 + 통행료 = 편도 ' + formatWon(taxiNight.oneWay) +
        ' · 22~23시·02~04시는 20% 할증'
    });
    options.push({
      id: 'bus', kind: 'bus', label: '공항 리무진버스',
      total: busTotal,
      note: zone.busRoutes + '번 · 성인 편도 ' + formatWon(zone.busFare) + ' × ' + people + '명 × 2(왕복) · 어린이 요금 별도 · 심야 N버스도 같은 요금대'
    });
    options.push({
      id: 'arex-general', kind: 'rail', label: '공항철도 일반열차 (서울역 출발)',
      total: arexGeneralTotal,
      note: '성인 편도 ' + formatWon(term.arexGeneral) + ' × ' + people + '명 × 2(왕복) · T1 59분(T2 66분) · 서울역까지 지하철 요금 별도'
    });
    options.push({
      id: 'arex-direct', kind: 'rail', label: '공항철도 직통열차 (서울역 출발)',
      total: arexDirectTotal,
      note: '성인 편도 13,000원 × ' + people + '명 × 2(왕복) · T1 43분(T2 51분) · 지정좌석 · 서울역까지 지하철 요금 별도'
    });

    options.sort(function (a, b) {
      if (a.total !== b.total) return a.total - b.total;
      return a.label < b.label ? -1 : (a.label > b.label ? 1 : 0);
    });
    var cheapest = options[0].total;
    for (var i = 0; i < options.length; i++) {
      options[i].rank = i + 1;
      options[i].cheapest = i === 0;
      options[i].diff = options[i].total - cheapest;
      options[i].perPerson = options[i].total / people;
      options[i].badge = i === 0 ? '가장 저렴' : (options[i].diff === 0 ? '동일' : '+' + formatWon(options[i].diff));
    }
    var priciest = options[options.length - 1];

    return {
      valid: true,
      terminal: term,
      zone: zone,
      days: days,
      people: people,
      freeValet: n.freeValet,
      km: km,
      options: options,
      cheapest: options[0],
      priciest: priciest,
      saving: priciest.total - cheapest,
      updated: UPDATED
    };
  }

  function conditionText(r) {
    if (!r || !r.valid) return '';
    return '인천 ' + r.terminal.short + ' · ' + r.zone.label + ' · ' + r.days + '일 · ' + r.people + '명 · 왕복 기준' +
      (r.freeValet ? ' · 무료 발렛 카드' : '');
  }

  function summaryText(result) {
    var r = result;
    if (!r || !r.valid) return '에어픽 공항 가는 방법 총비용 비교 — 조건을 고르면 결과가 나옵니다.';
    var lines = [];
    lines.push('에어픽 인천공항 가는 방법 총비용 비교');
    lines.push(conditionText(r));
    lines.push('');
    for (var i = 0; i < r.options.length; i++) {
      var o = r.options[i];
      lines.push(o.rank + '위 ' + o.label + ' — ' + formatWon(o.total) +
        ' (1인 ' + formatWon(Math.round(o.perPerson)) + ')' + (o.cheapest ? ' ★가장 저렴' : ''));
    }
    lines.push('');
    lines.push('1위 ' + r.cheapest.label + ' ' + formatWon(r.cheapest.total) + ' · 가장 비싼 ' +
      r.priciest.label + ' ' + formatWon(r.priciest.total) + '보다 ' + formatWon(r.saving) + ' 절약');
    lines.push('기준일 ' + UPDATED + ' · 인천공항공사 주차요금·주차대행, 공항철도, 공항버스, 서울 택시요금 기준(참고용)');
    lines.push('airpick-kr.github.io/travel.html#airport-access-compare');
    return lines.join('\n');
  }

  function resultHTML(r) {
    if (!r || !r.valid) {
      return '<div class="aac__top aac__top--empty"><span class="aac__badge aac__badge--none">비교 대기</span>' +
        '<p class="aac__headline">터미널·출발 지역·기간·인원을 고르면 비교가 시작됩니다.</p></div>';
    }
    var html = '<div class="aac__top aac__top--ok">';
    html += '<span class="aac__badge aac__badge--ok">가장 저렴 · ' + esc(r.cheapest.label) + '</span>';
    html += '<p class="aac__headline">' + esc(formatWon(r.cheapest.total)) + ' · 1인 ' +
      esc(formatWon(Math.round(r.cheapest.perPerson))) + '</p>';
    html += '<p class="aac__desc">' + esc(conditionText(r)) + ' · ' + r.options.length + '가지 방법 비교</p>';
    html += '<ul class="aac__numbers">' +
      '<li><span>가장 저렴</span><strong>' + esc(formatWon(r.cheapest.total)) + '</strong><em>' + esc(r.cheapest.label) + '</em></li>' +
      '<li><span>가장 비싼 방법보다</span><strong>' + esc(formatWon(r.saving)) + ' 절약</strong><em>' + esc(r.priciest.label) + ' ' + esc(formatWon(r.priciest.total)) + '</em></li>' +
      '</ul>';

    html += '<h3 class="aac__sub">총비용 순위 (왕복 · 낮은 순)</h3>';
    html += '<ol class="aac__list">';
    for (var i = 0; i < r.options.length; i++) {
      var o = r.options[i];
      var tone = o.cheapest ? ' aac__item--best' : (o.warn ? ' aac__item--warn' : '');
      html += '<li class="aac__item' + tone + '">' +
        '<div class="aac__item-head">' +
          '<span class="aac__rank">' + o.rank + '</span>' +
          '<strong class="aac__label">' + esc(o.label) + '</strong>' +
          '<span class="aac__total">' + esc(formatWon(o.total)) + '</span>' +
        '</div>' +
        '<div class="aac__item-meta"><span>' + esc(o.badge) + '</span><span>1인 ' + esc(formatWon(Math.round(o.perPerson))) + '</span></div>' +
        '<p class="aac__note">' + esc(o.note) + '</p>' +
        '</li>';
    }
    html += '</ol>';
    html += '<p class="aac__foot">기준일 ' + UPDATED + ' · 주차 상한(장기 9,000원·단기 24,000원/24h), 발렛 대행료 20,000원+장기주차, 서울 중형택시 미터+통행료 3,200원, 리무진 성인 편도, 공항철도 서울역 출발 일반열차·직통열차를 같은 조건(왕복 ' +
      r.people + '명 · ' + r.days + '일)으로 계산한 참고용 추정입니다. 실제 요금은 입·출차 시각, 정체, 노선·할인에 따라 달라집니다.</p>';
    html += '</div>';
    return html;
  }

  /* ============================================================= 화면 연결 */
  var uiState = {
    terminal: DEFAULTS.terminal,
    zone: DEFAULTS.zone,
    days: DEFAULTS.days,
    people: DEFAULTS.people,
    freeValet: DEFAULTS.freeValet
  };
  var lastResult = null;

  function el(id) { return document.getElementById(id); }

  function fillSelect(sel, items) {
    if (!sel || sel.options.length) return;
    var html = '';
    for (var i = 0; i < items.length; i++) {
      html += '<option value="' + esc(items[i][0]) + '">' + esc(items[i][1]) + '</option>';
    }
    sel.innerHTML = html;
  }

  function setStatus(text) {
    var node = el('aac-copy-status');
    if (node) node.textContent = text || '';
  }

  function syncDom() {
    var term = el('aac-terminal');
    if (term) term.value = uiState.terminal;
    var zone = el('aac-zone');
    if (zone) zone.value = uiState.zone;
    var days = el('aac-days');
    if (days) days.value = String(uiState.days);
    var people = el('aac-people');
    if (people) people.value = String(uiState.people);
    var fv = el('aac-free-valet');
    if (fv) fv.checked = !!uiState.freeValet;
  }

  function readForm() {
    return {
      terminal: uiState.terminal,
      zone: uiState.zone,
      days: el('aac-days') ? el('aac-days').value : uiState.days,
      people: el('aac-people') ? el('aac-people').value : uiState.people,
      freeValet: el('aac-free-valet') ? el('aac-free-valet').checked : uiState.freeValet
    };
  }

  function update() {
    var raw = readForm();
    var norm = normalize(raw);
    uiState.terminal = norm.terminal.id;
    uiState.zone = norm.zone.id;
    uiState.days = norm.days;
    uiState.people = norm.people;
    uiState.freeValet = norm.freeValet;

    var zoneNote = el('aac-zone-note');
    if (zoneNote) {
      var z = norm.zone;
      zoneNote.textContent = '택시 약 ' + (z.taxiKm + norm.terminal.taxiExtraKm) + 'km · 리무진 ' +
        formatWon(z.busFare) + '(' + z.busRoutes + '번) · 공항철도 일반열차 ' + formatWon(norm.terminal.arexGeneral) + '·직통 13,000원(서울역 출발)';
    }

    lastResult = evaluate({
      terminal: uiState.terminal, zone: uiState.zone,
      days: uiState.days, people: uiState.people, freeValet: uiState.freeValet
    });
    var box = el('aac-result');
    if (box) box.innerHTML = resultHTML(lastResult);
  }

  function applyPreset(p) {
    if (!p) return;
    uiState.terminal = p.terminal;
    uiState.zone = p.zone;
    uiState.days = p.days;
    uiState.people = p.people;
    uiState.freeValet = p.freeValet;
    syncDom();
    setStatus('');
    update();
  }

  function resetAll() {
    uiState.terminal = DEFAULTS.terminal;
    uiState.zone = DEFAULTS.zone;
    uiState.days = DEFAULTS.days;
    uiState.people = DEFAULTS.people;
    uiState.freeValet = DEFAULTS.freeValet;
    syncDom();
    setStatus('');
    update();
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) {
      setStatus(ok ? '비교 결과를 복사했습니다. 단톡방·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 비교 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 공항 가는 방법 총비용 비교', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('aac-form')) return;

    fillSelect(el('aac-terminal'), TERMINALS.map(function (t) { return [t.id, t.label]; }));
    fillSelect(el('aac-zone'), ZONES.map(function (z) { return [z.id, z.label]; }));
    syncDom();

    var termSel = el('aac-terminal');
    if (termSel) {
      termSel.addEventListener('change', function () {
        uiState.terminal = termSel.value;
        setStatus('');
        update();
      });
    }
    var zoneSel = el('aac-zone');
    if (zoneSel) {
      zoneSel.addEventListener('change', function () {
        uiState.zone = zoneSel.value;
        setStatus('');
        update();
      });
    }
    ['aac-days', 'aac-people'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
    });
    var fv = el('aac-free-valet');
    if (fv) fv.addEventListener('change', function () { setStatus(''); update(); });

    var presets = el('aac-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-aac-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var p = presetById(t.getAttribute('data-aac-preset'));
        if (p) applyPreset(p);
      });
    }

    var form = el('aac-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('aac-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('aac-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('aac-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    update();
  }

  var api = {
    UPDATED: UPDATED,
    TERMINALS: TERMINALS,
    ZONES: ZONES,
    PARKING: PARKING,
    VALET: VALET,
    TAXI: TAXI,
    INT_TAXI: INT_TAXI,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    toNumber: toNumber,
    formatWon: formatWon,
    terminalById: terminalById,
    zoneById: zoneById,
    presetById: presetById,
    taxiOneWay: taxiOneWay,
    taxiRoundTrip: taxiRoundTrip,
    normalize: normalize,
    evaluate: evaluate,
    conditionText: conditionText,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.AirportAccessCompare = api;
  g.AirportAccessCompareUI = {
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
