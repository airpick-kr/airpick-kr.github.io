/* =========================================================================
   에어픽(AirPick) · 공항 주차비 예상 계산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(Parking)과 화면 연결(ParkingUI)을 나눠 둡니다.
     계산 로직만 tests/parking.test.js 에서 그대로 검증합니다.
   · 기준(2026-12-19 재확인, 소형 승용차)
       - 인천국제공항공사 「주차요금」 (airport.kr/ap_ko/969)
           단기: 최초 10분 무료 · 기본 30분 1,200원 · 추가 15분 600원 · 24시간 최대 24,000원
           장기(제1 여객터미널 주차타워 포함)·예약: 최초 10분 무료 · 1시간 1,000원 · 24시간 최대 9,000원
           예약주차장: T1 P5·T2, 예약보증금 10,000원, 입차 예정 4시간 전~45일 전(화면 기준), 실제 입·출차 기준 정산, 카드 전용
           감면: 경차·장애인/유공자·다자녀 50%, 저공해 1·2종 50% / 3종 20% (중복 감면 불가)
       - 한국공항공사 「주차요금」 (김포·김해)
           김포 국내선·국제선: 최초 10분 무료 · 기본 30분 1,000원 · 15분당 500원
             24시간 최대 월~목 20,000원 / 금~일·법정공휴일 30,000원
           김포 예약주차장: 국내선 제2주차장 주차타워 2·3층(342면) · 일반 요금과 동일
             출차 예정일 45일 전~ · 2시간 이상 30일 이하 · 입차 예정 ±2시간 · 보증금 10,000원
           김해 P1·P2: 최초 10분 무료 · 기본 30분 900원 · 10분당 300원
             24시간 최대 월~목 10,000원 / 금~일·법정공휴일 15,000원
           김해 P3: 최초 20분 무료, 단위 요금은 P1·P2와 같고 24시간 최대 7,000원 / 10,000원
           김해는 2026-01-01부터 예약주차제 종료 · P1·P2·P3 모두 선착순
           감면: 경차·장애인/유공자·다자녀·저공해 1·2종 50%, 저공해 3종 20% (중복 감면 불가)
   · 하루 요금은 달력 날짜가 아니라 입차 시각부터 24시간 단위로 끊고,
     그 24시간이 시작한 요일(월~목 / 금~일·공휴일)의 상한을 적용합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var WEEKDAYS = [
    { id: 0, label: '일요일', short: '일', weekend: true },
    { id: 1, label: '월요일', short: '월', weekend: false },
    { id: 2, label: '화요일', short: '화', weekend: false },
    { id: 3, label: '수요일', short: '수', weekend: false },
    { id: 4, label: '목요일', short: '목', weekend: false },
    { id: 5, label: '금요일', short: '금', weekend: true },
    { id: 6, label: '토요일', short: '토', weekend: true }
  ];

  /* unit: 기본 구간(baseMinutes/baseFee) 뒤로 stepMinutes 마다 stepFee.
     cap: 숫자이면 요일과 무관, { weekday, weekend } 이면 24시간이 시작한 요일 기준. */
  var LOTS = [
    {
      id: 'ICN:T1:short', airport: 'ICN', label: '인천 T1 단기주차장', short: 'T1 단기', kind: '단기',
      freeMinutes: 10, baseMinutes: 30, baseFee: 1200, stepMinutes: 15, stepFee: 600,
      cap: 24000, provider: 'iiac',
      note: '터미널 바로 앞이지만 가장 비쌉니다. 승용차 전용(높이 2.1m 이하)이고, 1일 이상은 장기주차장이 훨씬 저렴합니다.'
    },
    {
      id: 'ICN:T1:long', airport: 'ICN', label: '인천 T1 장기주차장 (주차타워 포함)', short: 'T1 장기', kind: '장기',
      freeMinutes: 10, baseMinutes: 0, baseFee: 0, stepMinutes: 60, stepFee: 1000,
      cap: 9000, provider: 'iiac',
      note: '무료 셔틀(1~7번 승차장)로 터미널까지 이동합니다. 1시간 단위로 올려 계산하고 24시간마다 9,000원이 상한입니다.'
    },
    {
      id: 'ICN:T1:reserve', airport: 'ICN', label: '인천 T1 예약주차장 (P5)', short: 'T1 예약', kind: '예약',
      freeMinutes: 10, baseMinutes: 0, baseFee: 0, stepMinutes: 60, stepFee: 1000,
      cap: 9000, provider: 'iiac', reserved: true,
      note: '제1여객터미널 P5 예약주차장입니다. 입차 예정 4시간 전~45일 전에 미리 예약해야 합니다(예약보증금 10,000원, 정상 출차 후 카드 승인 취소). 요금은 장기주차장과 같고 실제 입·출차 시간으로 부과됩니다. 2026-12-01 개정 약관은 48시간 전 마감·최소 72시간을 안내하므로 예약 화면의 실제 조건을 확인하세요.'
    },
    {
      id: 'ICN:T2:short', airport: 'ICN', label: '인천 T2 단기주차장', short: 'T2 단기', kind: '단기',
      freeMinutes: 10, baseMinutes: 30, baseFee: 1200, stepMinutes: 15, stepFee: 600,
      cap: 24000, provider: 'iiac',
      note: '제2여객터미널 바로 앞입니다. 승용차 전용(높이 2.1m 이하)이고, 1일 이상은 장기주차장이 저렴합니다.'
    },
    {
      id: 'ICN:T2:long', airport: 'ICN', label: '인천 T2 장기주차장', short: 'T2 장기', kind: '장기',
      freeMinutes: 10, baseMinutes: 0, baseFee: 0, stepMinutes: 60, stepFee: 1000,
      cap: 9000, provider: 'iiac',
      note: '제2여객터미널 장기주차장입니다. 1시간 단위로 올려 계산하고 24시간마다 9,000원이 상한입니다.'
    },
    {
      id: 'ICN:T2:reserve', airport: 'ICN', label: '인천 T2 예약주차장', short: 'T2 예약', kind: '예약',
      freeMinutes: 10, baseMinutes: 0, baseFee: 0, stepMinutes: 60, stepFee: 1000,
      cap: 9000, provider: 'iiac', reserved: true,
      note: '제2여객터미널 예약주차장입니다. 입차 예정 4시간 전~45일 전 예약제(예약보증금 10,000원)이며 실제 입·출차 기준으로 정산합니다. 높이 2.8m 이상 차량은 이용할 수 없고 카드 결제만 됩니다.'
    },
    {
      id: 'GMP:dom', airport: 'GMP', label: '김포 국내선 주차장 (제1·2주차장)', short: '김포 국내선', kind: '국내선',
      freeMinutes: 10, baseMinutes: 30, baseFee: 1000, stepMinutes: 15, stepFee: 500,
      cap: { weekday: 20000, weekend: 30000 }, provider: 'kac',
      note: '국내선 청사 앞 제1·2주차장입니다. 24시간 상한이 월~목 20,000원, 금~일·공휴일 30,000원으로 다릅니다.'
    },
    {
      id: 'GMP:intl', airport: 'GMP', label: '김포 국제선 주차장 (지하·주차빌딩)', short: '김포 국제선', kind: '국제선',
      freeMinutes: 10, baseMinutes: 30, baseFee: 1000, stepMinutes: 15, stepFee: 500,
      cap: { weekday: 20000, weekend: 30000 }, provider: 'kac',
      note: '국제선 청사 지하주차장과 주차빌딩입니다. 요금은 국내선과 같고 공식 예약 대상은 아닙니다.'
    },
    {
      id: 'GMP:reserve', airport: 'GMP', label: '김포 국내선 제2주차장 주차타워 예약존 (2·3층)', short: '김포 예약', kind: '예약',
      freeMinutes: 10, baseMinutes: 30, baseFee: 1000, stepMinutes: 15, stepFee: 500,
      cap: { weekday: 20000, weekend: 30000 }, provider: 'kac', reserved: true,
      note: '국내선 제2주차장 주차타워 2·3층 예약존(342면)입니다. 출차 예정일 기준 45일 전부터 2시간 이상 30일 이하로 예약하고, 입차 예정 시각 앞뒤 2시간 안에 입차해야 합니다. 예약보증금 10,000원은 주차요금으로 정산되거나 전액 환불됩니다.'
    },
    {
      id: 'PUS:P1P2', airport: 'PUS', label: '김해 P1·P2 여객주차장', short: '김해 P1·P2', kind: '여객',
      freeMinutes: 10, baseMinutes: 30, baseFee: 900, stepMinutes: 10, stepFee: 300,
      cap: { weekday: 10000, weekend: 15000 }, provider: 'kac',
      note: '터미널 바로 앞 주차장입니다. 24시간 상한은 월~목 10,000원, 금~일·공휴일 15,000원입니다.'
    },
    {
      id: 'PUS:P3', airport: 'PUS', label: '김해 P3 여객(화물)주차장', short: '김해 P3', kind: '여객(화물)',
      freeMinutes: 20, baseMinutes: 30, baseFee: 900, stepMinutes: 10, stepFee: 300,
      cap: { weekday: 7000, weekend: 10000 }, provider: 'kac',
      note: '조금 떨어져 있어 순환버스로 이동하며, 24시간 상한이 P1·P2보다 3,000원 쌉니다. 주말·성수기에는 일찍 만차될 수 있습니다.'
    }
  ];

  var AIRPORTS = [
    { id: 'ICN', label: '인천국제공항', note: 'T1·T2 단기·장기·예약' },
    { id: 'GMP', label: '김포국제공항', note: '국내선·국제선' },
    { id: 'PUS', label: '김해국제공항', note: 'P1·P2·P3' }
  ];

  /* 중복 감면은 가장 유리한 1개만 적용됩니다. */
  var DISCOUNTS = [
    { id: 'none', label: '해당 없음', rate: 0, desc: '감면을 적용하지 않습니다' },
    { id: 'compact', label: '경차 50%', rate: 50, desc: '경형자동차(배기량 1,000cc 미만 등)' },
    { id: 'eco12', label: '저공해 1·2종 50%', rate: 50, desc: '무공해차 통합누리집에서 확인된 저공해 1·2종' },
    { id: 'family', label: '다자녀 50%', rate: 50, desc: '2자녀 이상·막내 만 18세 이하, 인천공항은 사전 등록 차량' },
    { id: 'disabled', label: '장애인·유공자 50%', rate: 50, desc: '장애인·국가유공자 (행정정보 연동 또는 증빙 확인)' },
    { id: 'eco3', label: '저공해 3종 20%', rate: 20, desc: '저공해 3종은 20%만 감면됩니다' }
  ];

  function toInt(value, fallback) {
    var n = parseInt(value, 10);
    return isNaN(n) ? fallback : n;
  }

  function findLot(id) {
    for (var i = 0; i < LOTS.length; i++) {
      if (LOTS[i].id === id) return LOTS[i];
    }
    return null;
  }

  function lotsFor(airport) {
    var list = [];
    for (var i = 0; i < LOTS.length; i++) {
      if (!airport || LOTS[i].airport === airport) list.push(LOTS[i]);
    }
    return list;
  }

  function findDiscount(id) {
    for (var i = 0; i < DISCOUNTS.length; i++) {
      if (DISCOUNTS[i].id === id) return DISCOUNTS[i];
    }
    return DISCOUNTS[0];
  }

  function weekdayInfo(day) {
    var n = ((toInt(day, 1) % 7) + 7) % 7;
    return WEEKDAYS[n];
  }

  function isWeekend(day) {
    return weekdayInfo(day).weekend;
  }

  function capFor(lot, day) {
    if (!lot) return 0;
    if (typeof lot.cap === 'number') return lot.cap;
    return isWeekend(day) ? lot.cap.weekend : lot.cap.weekday;
  }

  function floor10(number) {
    return Math.floor((Number(number) || 0) / 10) * 10;
  }

  /* 한 구간(24시간 이하)의 시간 요금 — 상한은 적용하기 전 값입니다. */
  function timeFee(lot, minutes) {
    if (!lot || minutes <= 0) return 0;
    if (minutes <= lot.freeMinutes) return 0;
    var fee = lot.baseFee || 0;
    var rest = minutes - (lot.baseMinutes || 0);
    if (rest > 0) fee += Math.ceil(rest / lot.stepMinutes) * lot.stepFee;
    return fee;
  }

  /**
   * @param {Object} input
   *   lotId       {string} LOTS 의 id
   *   days        {number} 주차 일수(24시간 단위)
   *   hours       {number} 남은 시간(0~23)
   *   discount    {string} DISCOUNTS 의 id
   *   entryWeekday{number} 입차 요일 0(일)~6(토). 없으면 월요일로 계산
   */
  function computeParking(input) {
    input = input || {};
    var lot = findLot(input.lotId) || LOTS[0];
    var days = Math.max(0, Math.min(60, toInt(input.days, 0)));
    var hours = Math.max(0, Math.min(23, toInt(input.hours, 0)));
    var totalMinutes = days * 1440 + hours * 60;
    var discount = findDiscount(input.discount);
    var entryDay = ((toInt(input.entryWeekday, 1) % 7) + 7) % 7;

    var notes = [];
    var blocks = [];
    var gross = 0;
    var remaining = totalMinutes;
    var index = 0;

    while (remaining > 0) {
      var blockMinutes = Math.min(1440, remaining);
      var day = (entryDay + index) % 7;
      var cap = capFor(lot, day);
      var raw = timeFee(lot, blockMinutes);
      var fee = Math.min(raw, cap);
      blocks.push({
        index: index + 1,
        minutes: blockMinutes,
        weekday: day,
        weekdayLabel: weekdayInfo(day).label,
        weekend: isWeekend(day),
        cap: cap,
        fee: fee,
        capped: raw > cap
      });
      gross += fee;
      remaining -= blockMinutes;
      index += 1;
      if (index > 60) break;
    }

    if (totalMinutes > 0 && totalMinutes <= lot.freeMinutes) {
      blocks = [];
      gross = 0;
    }

    var discountAmount = floor10(gross * discount.rate / 100);
    var total = gross - discountAmount;

    if (totalMinutes === 0) {
      notes.push('입차·출차 시간(일수 또는 시간)을 넣으면 예상 요금이 계산됩니다.');
    }
    if (totalMinutes > 0 && totalMinutes <= lot.freeMinutes) {
      notes.push('최초 ' + lot.freeMinutes + '분 이내 출차는 무료입니다.');
    }
    if (lot.cap && typeof lot.cap !== 'number') {
      notes.push('24시간 상한이 월~목 ' + formatKrw(lot.cap.weekday) + ', 금~일·법정공휴일 ' + formatKrw(lot.cap.weekend) + '입니다. 법정공휴일은 금~일 요금이 적용됩니다.');
    } else if (lot.cap) {
      notes.push('24시간마다 ' + formatKrw(lot.cap) + '이 상한입니다(24시간을 넘기면 그때부터 다시 시간 단위로 부과).');
    }
    if (discount.rate > 0) {
      notes.push(discount.label + ' 감면을 적용했습니다. 감면 사유가 여러 개면 가장 유리한 1개만 적용되며, 다자녀 감면은 사전 등록이 필요합니다.');
    }
    if (lot.reserved) {
      notes.push('예약주차장은 예약만으로 요금이 확정되지 않고 실제 입·출차 시간으로 부과됩니다. 예약 보증금 10,000원은 정상 출차 후 환급·승인 취소됩니다.');
    }
    notes.push('공항공사 공식 요금표를 기준으로 한 예상 금액입니다. 실제 요금은 출구 정산 금액이 우선이며, 공휴일·요금 개정에 따라 달라질 수 있습니다.');

    return {
      ok: true,
      lot: lot,
      lotId: lot.id,
      airport: lot.airport,
      totalMinutes: totalMinutes,
      days: days,
      hours: hours,
      entryWeekday: entryDay,
      blocks: blocks,
      gross: gross,
      discount: discount.id,
      discountLabel: discount.label,
      discountRate: discount.rate,
      discountAmount: discountAmount,
      total: total,
      freeMinutes: lot.freeMinutes,
      notes: notes
    };
  }

  /**
   * 같은 공항의 다른 주차장(단기·장기·예약 등)과 같은 조건으로 비교합니다.
   * @param {Object} input computeParking 과 같은 입력
   * @returns {{airport:string, rows:Array, bestTotal:number, currentTotal:number, extraVsBest:number}}
   */
  function compareLots(input) {
    input = input || {};
    var current = computeParking(input);
    var list = lotsFor(current.airport);
    var rows = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var r = computeParking({
        lotId: item.id,
        days: input.days,
        hours: input.hours,
        discount: input.discount,
        entryWeekday: input.entryWeekday
      });
      rows.push({
        lotId: item.id,
        label: item.short,
        name: item.label,
        kind: item.kind,
        reserved: !!item.reserved,
        total: r.total,
        current: item.id === current.lotId
      });
    }
    rows.sort(function (a, b) {
      if (a.total !== b.total) return a.total - b.total;
      if (a.current !== b.current) return a.current ? -1 : 1;
      return 0;
    });
    var bestTotal = rows.length ? rows[0].total : 0;
    for (var j = 0; j < rows.length; j++) {
      rows[j].best = rows[j].total === bestTotal;
      rows[j].extra = rows[j].total - bestTotal;
    }
    return {
      airport: current.airport,
      rows: rows,
      bestTotal: bestTotal,
      currentTotal: current.total,
      extraVsBest: current.total - bestTotal
    };
  }

  /* ------------------------------------------------------------- 표시 형식 */
  function groupDigits(text) {
    return String(text).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatKrw(number) {
    return groupDigits(Math.round(Number(number) || 0)) + '원';
  }

  function formatDuration(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    var d = Math.floor(m / 1440);
    var h = Math.floor((m % 1440) / 60);
    var rest = m % 60;
    var parts = [];
    if (d) parts.push(d + '일');
    if (h) parts.push(h + '시간');
    if (rest) parts.push(rest + '분');
    return parts.length ? parts.join(' ') : '0분';
  }

  var api = {
    WEEKDAYS: WEEKDAYS,
    AIRPORTS: AIRPORTS,
    LOTS: LOTS,
    DISCOUNTS: DISCOUNTS,
    findLot: findLot,
    lotsFor: lotsFor,
    findDiscount: findDiscount,
    weekdayInfo: weekdayInfo,
    isWeekend: isWeekend,
    capFor: capFor,
    timeFee: timeFee,
    computeParking: computeParking,
    compareLots: compareLots,
    formatKrw: formatKrw,
    formatDuration: formatDuration,
    floor10: floor10
  };
  g.Parking = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = { airport: 'ICN', lotId: 'ICN:T1:long', discount: 'none' };

  function el(id) { return document.getElementById(id); }

  function fillAirports() {
    var select = el('park-airport');
    if (!select) return;
    select.innerHTML = AIRPORTS.map(function (item) {
      return '<option value="' + item.id + '">' + item.label + ' (' + item.note + ')</option>';
    }).join('');
    select.value = state.airport;
  }

  function fillLots() {
    var select = el('park-lot');
    if (!select) return;
    var list = lotsFor(state.airport);
    select.innerHTML = list.map(function (lot) {
      return '<option value="' + lot.id + '">' + lot.label + '</option>';
    }).join('');
    var exists = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === state.lotId) exists = true;
    }
    if (!exists && list.length) state.lotId = list[0].id;
    select.value = state.lotId;
  }

  function fillWeekdays() {
    var select = el('park-weekday');
    if (!select) return;
    select.innerHTML = WEEKDAYS.map(function (day) {
      return '<option value="' + day.id + '">' + day.label + '</option>';
    }).join('');
    var today = 1;
    try {
      today = new Date().getDay();
    } catch (e) {
      today = 1;
    }
    select.value = String(today);
  }

  function renderDiscount() {
    var wrap = el('park-discount');
    if (!wrap) return;
    wrap.innerHTML = DISCOUNTS.map(function (item) {
      var active = state.discount === item.id;
      return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + active + '" data-discount="' + item.id + '"' +
        ' title="' + item.desc + '">' + item.label + '</button>';
    }).join('');
  }

  function syncWeekdayField(lot) {
    var field = el('park-weekday-field');
    if (field) field.hidden = !lot || lot.provider !== 'kac';
  }

  function resultHtml(result) {
    var lot = result.lot;
    var html = '';

    html += '<div class="result__head">';
    html += '<p class="result__label">예상 주차 요금 · ' + lot.short + '</p>';
    html += '<p class="result__big">' + formatKrw(result.total) + '</p>';
    html += '<p class="result__sub">' + lot.label + ' · ' + formatDuration(result.totalMinutes) +
      (result.discountRate ? ' · ' + result.discountLabel + ' 적용' : '') + '</p>';
    if (result.discountRate) {
      html += '<p class="result__pill result__pill--ok">' + formatKrw(result.gross) + ' → ' +
        formatKrw(result.discountAmount) + ' 감면</p>';
    } else {
      html += '<p class="result__pill result__pill--ok">감면 없이 계산한 금액</p>';
    }
    html += '</div>';

    html += '<ul class="result__lines">';
    html += '<li><span>주차 시간</span><strong>' + formatDuration(result.totalMinutes) + '</strong></li>';
    html += '<li><span>감면 전 요금</span><strong>' + formatKrw(result.gross) + '</strong></li>';
    if (result.discountRate > 0) {
      html += '<li><span>감면 (' + result.discountRate + '%)</span><strong>-' + formatKrw(result.discountAmount) + '</strong></li>';
    }
    html += '<li><span>예상 납부액</span><strong>' + formatKrw(result.total) + '</strong></li>';
    html += '</ul>';

    if (result.blocks.length) {
      html += '<h3 class="result__title">24시간 구간별 계산</h3>';
      html += '<div class="result__items">';
      for (var i = 0; i < result.blocks.length; i++) {
        var block = result.blocks[i];
        html += '<div class="result__item">' +
          '<div class="result__item-head"><strong>' + block.index + '일차 · ' + block.weekdayLabel + ' 시작</strong>' +
          '<span>' + formatKrw(block.fee) + '</span></div>' +
          '<p class="result__item-meta">' + formatDuration(block.minutes) +
          ' · 24시간 상한 <b>' + formatKrw(block.cap) + '</b>' +
          (block.capped ? ' · <b>상한 적용</b>' : '') + '</p></div>';
      }
      html += '</div>';
    }

    var comparison = compareLots({
      lotId: result.lotId,
      days: result.days,
      hours: result.hours,
      discount: result.discount,
      entryWeekday: result.entryWeekday
    });
    if (result.totalMinutes > 0 && comparison.rows.length > 1) {
      html += '<h3 class="result__title">같은 공항 주차장 요금 비교</h3>';
      html += '<div class="result__items">';
      for (var c = 0; c < comparison.rows.length; c++) {
        var row = comparison.rows[c];
        var badges = [];
        if (row.current) badges.push('현재 선택');
        if (row.best) badges.push('최저');
        if (row.reserved) badges.push('예약제');
        html += '<div class="result__item' + (row.current ? ' park-cmp--current' : '') + '">' +
          '<div class="result__item-head"><strong>' + row.label +
          (badges.length ? ' <span class="park-cmp__badge">' + badges.join(' · ') + '</span>' : '') +
          '</strong><span>' + formatKrw(row.total) + '</span></div>' +
          '<p class="result__item-meta">' + row.kind +
          (row.extra > 0 ? ' · 최저가보다 +' + formatKrw(row.extra) : ' · 최저가') +
          '</p></div>';
      }
      html += '</div>';
      if (comparison.extraVsBest > 0) {
        html += '<p class="result__sub" style="margin-top:8px">지금 고른 주차장은 같은 공항 최저가보다 ' +
          formatKrw(comparison.extraVsBest) + ' 비쌉니다.</p>';
      }
    }

    html += '<ul class="result__flags">';
    for (var f = 0; f < result.notes.length; f++) {
      html += '<li class="flag flag--' + (f === result.notes.length - 1 ? 'info' : 'warn') + '">' + result.notes[f] + '</li>';
    }
    html += '</ul>';
    return html;
  }

  function update() {
    var box = el('park-result');
    if (!box) return;
    var result = computeParking({
      lotId: state.lotId,
      days: el('park-days') ? el('park-days').value : 0,
      hours: el('park-hours') ? el('park-hours').value : 0,
      discount: state.discount,
      entryWeekday: el('park-weekday') ? el('park-weekday').value : 1
    });
    box.innerHTML = resultHtml(result);
    syncWeekdayField(result.lot);
    var note = el('park-note');
    if (note) note.textContent = result.lot.note;
  }

  function init() {
    var form = el('park-form');
    if (!form) return;

    fillAirports();
    fillLots();
    fillWeekdays();
    renderDiscount();

    form.addEventListener('input', update);
    form.addEventListener('change', update);

    var airport = el('park-airport');
    if (airport) {
      airport.addEventListener('change', function () {
        state.airport = airport.value;
        fillLots();
        update();
      });
    }

    var lot = el('park-lot');
    if (lot) {
      lot.addEventListener('change', function () {
        state.lotId = lot.value;
        update();
      });
    }

    var discountBox = el('park-discount');
    if (discountBox) {
      discountBox.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== discountBox) {
          if (target.getAttribute && target.getAttribute('data-discount')) {
            state.discount = target.getAttribute('data-discount');
            renderDiscount();
            update();
            return;
          }
          target = target.parentNode;
        }
      });
    }

    var reset = el('park-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        state.airport = 'ICN';
        state.lotId = 'ICN:T1:long';
        state.discount = 'none';
        if (el('park-airport')) el('park-airport').value = 'ICN';
        fillLots();
        renderDiscount();
        if (el('park-days')) el('park-days').value = '2';
        if (el('park-hours')) el('park-hours').value = '0';
        update();
      });
    }

    update();
  }

  g.ParkingUI = { init: init, update: update };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
