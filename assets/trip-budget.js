/* =========================================================================
   에어픽(AirPick) · 해외여행 일별 예산·환전·트래블카드 배분 계산기 (TripBudget)
   -------------------------------------------------------------------------
   · 순수 계산 로직(TripBudget)과 화면 연결(TripBudgetUI)을 나눠 둡니다.
     계산 로직은 tests/trip-budget.test.js 에서 검증합니다.
   · 기준일 2026-12-20.
     - 여행지 10곳(일본·베트남·태국·대만·미국·유럽(유로존)·홍콩·싱가포르·호주·필리핀)의
       표준 1인 1일 현지 체류비(식비·교통·입장료·쇼핑·비상금)와 1박 숙박비(2인 1실 기준)는
       공개 여행경비 시세를 참고한 '참고용 추정치'입니다.
     - 스타일 배수: 가성비 알뜰(체류비 x0.65 · 숙박 x0.5) / 표준(x1) / 여유·호캉스(x1.6 · x2.1)
     - 현금 비중은 나라별 소액 현금 사용 관행을 반영한 권장 비율입니다.
       (일본·대만·태국·베트남·필리핀은 현금 비중 ↑, 미국·유럽·싱가포르·호주는 카드 비중 ↑)
     - 환율은 assets/fx.js 의 실시간/내장 기준 환율(원/1단위)을 그대로 씁니다.
       fx.js 를 쓸 수 없으면 FALLBACK_RATES(2026-12-17 확인값)를 씁니다.
     - 항공권은 항상 제외하고, 숙소비는 '숙소비 포함'을 켰을 때만 더합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';

  /* assets/fx.js FALLBACK.krw 와 같은 값 (원/1단위, 2026-12-17 09:02 KST 확인) */
  var FALLBACK_RATES = {
    JPY: 8.3491,
    USD: 1353.18,
    EUR: 1449.2754,
    THB: 39.8279,
    VND: 0.052,
    TWD: 40.9299,
    CNY: 200.5616,
    PHP: 21.1198,
    HKD: 172.8011,
    SGD: 1038.4216,
    GBP: 1727.1157,
    AUD: 865.8009
  };

  var CURRENCY = {
    JPY: { symbol: '¥', round: 100 },
    VND: { symbol: '₫', round: 1000 },
    THB: { symbol: '฿', round: 10 },
    TWD: { symbol: 'NT$', round: 10 },
    USD: { symbol: '$', round: 1 },
    EUR: { symbol: '€', round: 1 },
    HKD: { symbol: 'HK$', round: 1 },
    SGD: { symbol: 'S$', round: 1 },
    AUD: { symbol: 'A$', round: 1 },
    PHP: { symbol: '₱', round: 10 }
  };

  var STYLES = [
    {
      id: 'budget', label: '가성비 알뜰', short: '알뜰',
      livingFactor: 0.65, stayFactor: 0.5,
      ratios: { food: 40, transport: 18, admission: 12, shopping: 15, buffer: 15 },
      description: '게스트하우스·비즈니스 호텔, 편의점·현지 식당·대중교통 위주'
    },
    {
      id: 'standard', label: '표준', short: '표준',
      livingFactor: 1.0, stayFactor: 1.0,
      ratios: { food: 40, transport: 15, admission: 15, shopping: 20, buffer: 10 },
      description: '2인 1실 중급 호텔, 현지 식당과 맛집·카페를 섞는 보통 여행'
    },
    {
      id: 'comfort', label: '여유·호캉스', short: '여유',
      livingFactor: 1.6, stayFactor: 2.1,
      ratios: { food: 42, transport: 13, admission: 13, shopping: 22, buffer: 10 },
      description: '4성급 이상 호텔·리조트, 택시·예약 레스토랑·유료 체험 포함'
    }
  ];

  var CATEGORY_ORDER = ['food', 'transport', 'admission', 'shopping', 'buffer'];
  var CATEGORY_LABELS = {
    food: '식비',
    transport: '교통',
    admission: '입장료·체험',
    shopping: '쇼핑',
    buffer: '비상금'
  };

  /* dailyKrw: 표준 스타일 1인 1일 현지 체류비(원) · stayKrw: 표준 1인 1박 숙박비(원, 2인 1실 기준)
     cashRatio: 권장 현금 비중(%) — 나머지는 트래블카드 등 카드 충전 */
  var DESTINATIONS = [
    {
      id: 'japan', label: '일본', country: '일본', currency: 'JPY',
      dailyKrw: 120000, stayKrw: 85000, cashRatio: 55,
      cashNote: '사원·노포 식당, 버스, 교통카드 충전은 현금이 편합니다. 백화점·호텔·편의점은 카드도 됩니다.'
    },
    {
      id: 'vietnam', label: '베트남', country: '베트남', currency: 'VND',
      dailyKrw: 65000, stayKrw: 45000, cashRatio: 80,
      cashNote: '길거리 음식·재래시장·로컬 식당·택시는 현금 위주입니다. 카드는 호텔·대형 몰에서만 쓰세요.'
    },
    {
      id: 'thailand', label: '태국', country: '태국', currency: 'THB',
      dailyKrw: 78000, stayKrw: 55000, cashRatio: 70,
      cashNote: '야시장·뚝뚝·노점·썽태우는 현금만 받는 곳이 많습니다. 카드 가능 매장은 카드로 나눠 쓰세요.'
    },
    {
      id: 'taiwan', label: '대만', country: '대만', currency: 'TWD',
      dailyKrw: 85000, stayKrw: 62000, cashRatio: 60,
      cashNote: '야시장·지하철 충전(이지카드)·소규모 식당은 현금이 편합니다. 편의점·백화점은 카드 OK.'
    },
    {
      id: 'usa', label: '미국', country: '미국', currency: 'USD',
      dailyKrw: 185000, stayKrw: 145000, cashRatio: 15,
      cashNote: '카드 결제가 기본입니다. 팁·주차·소액 간식용 현금만 조금 준비하세요.'
    },
    {
      id: 'europe', label: '유럽 (유로존)', country: '유럽(유로존)', currency: 'EUR',
      dailyKrw: 165000, stayKrw: 115000, cashRatio: 30,
      cashNote: '카드 사용이 일반적이지만 소상점·시장·화장실·팁에는 소액 현금(€)이 필요합니다.'
    },
    {
      id: 'hongkong', label: '홍콩', country: '홍콩', currency: 'HKD',
      dailyKrw: 118000, stayKrw: 100000, cashRatio: 45,
      cashNote: '옥토퍼스 카드·현금이 편한 곳(차찬텅·시장·노점)과 카드 가능 매장이 반반입니다.'
    },
    {
      id: 'singapore', label: '싱가포르', country: '싱가포르', currency: 'SGD',
      dailyKrw: 140000, stayKrw: 120000, cashRatio: 15,
      cashNote: '카드·컨택리스 결제가 거의 모든 곳에서 됩니다. 호커스 센터 소액만 현금을 준비하세요.'
    },
    {
      id: 'australia', label: '호주', country: '호주', currency: 'AUD',
      dailyKrw: 155000, stayKrw: 115000, cashRatio: 20,
      cashNote: '카드가 기본이고 카드 수수료(서차지)가 붙는 가게도 많습니다. 소액 현금만 준비하세요.'
    },
    {
      id: 'philippines', label: '필리핀', country: '필리핀', currency: 'PHP',
      dailyKrw: 72000, stayKrw: 52000, cashRatio: 75,
      cashNote: '트라이시클·시장·로컬 식당은 현금 위주입니다. 카드는 리조트·몰 위주로만 쓰세요.'
    }
  ];

  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원$]/g, '');
    if (!text) return 0;
    var number = parseFloat(text);
    return isFinite(number) ? number : 0;
  }

  function clampInt(value, min, max, fallback) {
    var n = Math.round(toNumber(value));
    if (!isFinite(n) || n < min) n = fallback;
    if (n > max) n = max;
    return n;
  }

  function roundTo(value, unit) {
    var u = unit || 1;
    return Math.round((Number(value) || 0) / u) * u;
  }

  function roundThousands(value) { return roundTo(value, 1000); }
  function roundTen(value) { return roundTo(value, 10); }

  function groupDigits(text) {
    return String(text).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatNumber(number) {
    if (!isFinite(number)) return '0';
    return groupDigits(Math.round(number));
  }

  function formatKrw(number) {
    return formatNumber(number) + '원';
  }

  function formatLocal(amount, code) {
    var info = CURRENCY[String(code || '').toUpperCase()] || { symbol: '', round: 1 };
    var value = Number(amount) || 0;
    return info.symbol + groupDigits(Math.round(value / info.round) * info.round);
  }

  function findDestination(id) {
    var key = String(id || '');
    for (var i = 0; i < DESTINATIONS.length; i++) {
      if (DESTINATIONS[i].id === key) return DESTINATIONS[i];
    }
    return DESTINATIONS[0];
  }

  function findStyle(id) {
    var key = String(id || '');
    for (var i = 0; i < STYLES.length; i++) {
      if (STYLES[i].id === key) return STYLES[i];
    }
    return STYLES[1];
  }

  /* 1단위당 원화 — rates 는 { krw:{...} } 또는 { JPY: 8.34 } 형태 모두 허용 */
  function krwPerUnit(code, rates) {
    var table = null;
    if (rates && rates.krw) table = rates.krw;
    else if (rates) table = rates;
    else if (g.Fx && g.Fx.FALLBACK && g.Fx.FALLBACK.krw) table = g.Fx.FALLBACK.krw;
    var value = table ? Number(table[code]) : NaN;
    if (!(isFinite(value) && value > 0)) value = Number(FALLBACK_RATES[code]);
    return isFinite(value) && value > 0 ? value : 0;
  }

  /**
   * @param {Object} input
   *   dest        여행지 id (기본 japan)
   *   nights      여행 박 수 (1~30)
   *   people      인원 (1~10)
   *   style       'budget' | 'standard' | 'comfort'
   *   includeStay 숙소비 포함 여부 (항공권은 항상 제외)
   *   rates       환율 데이터 (없으면 내장 기준 환율)
   */
  function computeBudget(input) {
    input = input || {};
    var dest = findDestination(input.dest);
    var style = findStyle(input.style);
    var nights = clampInt(input.nights, 1, 30, 3);
    var people = clampInt(input.people, 1, 10, 2);
    var includeStay = !!input.includeStay;
    var days = nights + 1;

    var dailyLivingKrw = roundThousands(dest.dailyKrw * style.livingFactor);
    var dailyStayKrw = roundThousands(dest.stayKrw * style.stayFactor);

    var livingTotalKrw = dailyLivingKrw * days * people;
    var stayTotalKrw = includeStay ? dailyStayKrw * nights * people : 0;
    var totalKrw = livingTotalKrw + stayTotalKrw;
    var perPersonKrw = dailyLivingKrw * days + (includeStay ? dailyStayKrw * nights : 0);
    var dailyPerPersonKrw = perPersonKrw / days;

    /* 항목별 비율 — 현지 체류비(livingTotalKrw)를 식비·교통·입장료·쇼핑·비상금으로 나눕니다.
       10원 단위 반올림 오차는 마지막 비상금에서 맞춥니다. */
    var categories = [];
    var allocated = 0;
    for (var i = 0; i < CATEGORY_ORDER.length; i++) {
      var key = CATEGORY_ORDER[i];
      var ratio = style.ratios[key];
      var amount;
      if (i === CATEGORY_ORDER.length - 1) {
        amount = Math.max(0, livingTotalKrw - allocated);
      } else {
        amount = roundTen(livingTotalKrw * ratio / 100);
        allocated += amount;
      }
      categories.push({
        id: key,
        label: CATEGORY_LABELS[key],
        ratio: ratio,
        amountKrw: amount,
        perDayKrw: Math.round(amount / days / people)
      });
    }

    var cashRatio = dest.cashRatio;
    var cardRatio = 100 - cashRatio;
    var cashKrw = roundTen(totalKrw * cashRatio / 100);
    var cardKrw = totalKrw - cashKrw;
    var perPersonCashKrw = roundTen(perPersonKrw * cashRatio / 100);
    var perPersonCardKrw = perPersonKrw - perPersonCashKrw;

    var rate = krwPerUnit(dest.currency, input.rates);
    function toLocal(krw) { return rate ? krw / rate : 0; }

    var local = {
      total: toLocal(totalKrw),
      perPerson: toLocal(perPersonKrw),
      dailyPerPerson: toLocal(dailyPerPersonKrw),
      livingTotal: toLocal(livingTotalKrw),
      stayTotal: toLocal(stayTotalKrw),
      cash: toLocal(cashKrw),
      card: toLocal(cardKrw),
      perPersonCash: toLocal(perPersonCashKrw),
      perPersonCard: toLocal(perPersonCardKrw)
    };

    var flags = [];
    flags.push({
      level: 'info',
      text: dest.cashNote
    });
    if (includeStay) {
      flags.push({
        level: 'info',
        text: '숙박비는 2인 1실 기준 1인 1박 ' + formatKrw(dailyStayKrw) + ' (' + style.label + ')을 ' + nights + '박 반영했습니다. 항공권은 제외입니다.'
      });
    } else {
      flags.push({
        level: 'info',
        text: '항공권·숙소비는 제외한 현지 체류비 기준입니다. 숙소비를 더하려면 위의 ‘숙소비 포함’을 켜세요.'
      });
    }
    flags.push({
      level: 'info',
      text: '환율 1 ' + dest.currency + ' = ' + (rate < 10 ? rate.toFixed(4) : groupDigits(Math.round(rate))) + '원 기준. 참고용 추정이라 실제 지출은 식사·쇼핑·환율에 따라 달라집니다.'
    });

    return {
      ok: true,
      updated: UPDATED,
      destId: dest.id,
      destLabel: dest.label,
      country: dest.country,
      currency: dest.currency,
      styleId: style.id,
      styleLabel: style.label,
      nights: nights,
      days: days,
      people: people,
      includeStay: includeStay,
      dailyLivingKrw: dailyLivingKrw,
      dailyStayKrw: dailyStayKrw,
      dailyPerPersonKrw: dailyPerPersonKrw,
      perPersonKrw: perPersonKrw,
      livingTotalKrw: livingTotalKrw,
      stayTotalKrw: stayTotalKrw,
      totalKrw: totalKrw,
      categories: categories,
      cashRatio: cashRatio,
      cardRatio: cardRatio,
      cashKrw: cashKrw,
      cardKrw: cardKrw,
      perPersonCashKrw: perPersonCashKrw,
      perPersonCardKrw: perPersonCardKrw,
      rate: rate,
      local: local,
      flags: flags
    };
  }

  /* 복사 버튼에 넣는 카톡·메모용 요약 문구 */
  function summaryText(result) {
    if (!result) return '';
    var cur = result.currency;
    var lines = [];
    lines.push('[에어픽 여행 예산] ' + result.destLabel + ' · ' + result.nights + '박 ' + result.days + '일 · ' + result.people + '명 · ' + result.styleLabel);
    lines.push('· 1인 1일: ' + formatKrw(result.dailyPerPersonKrw) + ' (≈ ' + formatLocal(result.local.dailyPerPerson, cur) + ')');
    lines.push('· 1인 총: ' + formatKrw(result.perPersonKrw) + ' (≈ ' + formatLocal(result.local.perPerson, cur) + ')');
    lines.push('· ' + result.people + '명 전체: ' + formatKrw(result.totalKrw) + ' (≈ ' + formatLocal(result.local.total, cur) + ')');
    var parts = [];
    for (var i = 0; i < result.categories.length; i++) {
      parts.push(result.categories[i].label + ' ' + result.categories[i].ratio + '% ' + formatKrw(result.categories[i].amountKrw));
    }
    lines.push('· 항목: ' + parts.join(' · '));
    lines.push('· 현금 환전 권장 ' + result.cashRatio + '%: ' + formatKrw(result.cashKrw) + ' (≈ ' + formatLocal(result.local.cash, cur) + ')');
    lines.push('· 트래블카드 충전 권장 ' + result.cardRatio + '%: ' + formatKrw(result.cardKrw) + ' (≈ ' + formatLocal(result.local.card, cur) + ')');
    lines.push('· 숙소비 ' + (result.includeStay ? '포함 (' + formatKrw(result.stayTotalKrw) + ')' : '제외') + ' · 항공권 제외');
    lines.push('https://airpick-kr.github.io/travel.html#trip-budget');
    return lines.join('\n');
  }

  var api = {
    UPDATED: UPDATED,
    FALLBACK_RATES: FALLBACK_RATES,
    CURRENCY: CURRENCY,
    STYLES: STYLES,
    CATEGORY_ORDER: CATEGORY_ORDER,
    CATEGORY_LABELS: CATEGORY_LABELS,
    DESTINATIONS: DESTINATIONS,
    findDestination: findDestination,
    findStyle: findStyle,
    krwPerUnit: krwPerUnit,
    computeBudget: computeBudget,
    summaryText: summaryText,
    formatKrw: formatKrw,
    formatLocal: formatLocal,
    formatNumber: formatNumber,
    toNumber: toNumber
  };
  g.TripBudget = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = {
    dest: 'japan',
    nights: 3,
    people: 2,
    style: 'standard',
    includeStay: false
  };
  var lastResult = null;

  function el(id) { return document.getElementById(id); }

  function ratesTable() {
    var ui = g.FxUI && g.FxUI.state;
    if (ui && ui.rates && ui.rates.krw) return ui.rates.krw;
    if (g.Fx && g.Fx.FALLBACK && g.Fx.FALLBACK.krw) return g.Fx.FALLBACK.krw;
    return FALLBACK_RATES;
  }

  function ratesLabel() {
    var ui = g.FxUI && g.FxUI.state;
    if (ui && ui.live) return '실시간 환율' + (ui.rates && ui.rates.date ? ' ' + ui.rates.date + ' 기준' : '') + ' (open.er-api.com)';
    return '에어픽 기준 환율 2026-12-17 확인값';
  }

  function renderDestOptions() {
    var select = el('tb-dest');
    if (!select) return;
    if (!select.options || !select.options.length) {
      select.innerHTML = DESTINATIONS.map(function (d) {
        return '<option value="' + d.id + '">' + d.label + ' (' + d.currency + ')</option>';
      }).join('');
    }
    select.value = state.dest;
  }

  function renderChips() {
    var styles = document.querySelectorAll('#tb-styles [data-tb-style]');
    for (var i = 0; i < styles.length; i++) {
      var active = styles[i].getAttribute('data-tb-style') === state.style;
      styles[i].setAttribute('aria-checked', active ? 'true' : 'false');
      styles[i].className = 'chip chip--filter' + (active ? ' is-active' : '');
    }
    var nights = document.querySelectorAll('#tb-night-chips [data-tb-nights]');
    for (var n = 0; n < nights.length; n++) {
      var on = toNumber(nights[n].getAttribute('data-tb-nights')) === state.nights;
      nights[n].setAttribute('aria-checked', on ? 'true' : 'false');
      nights[n].className = 'chip chip--filter' + (on ? ' is-active' : '');
    }
  }

  function readForm() {
    return {
      dest: el('tb-dest') ? el('tb-dest').value : state.dest,
      nights: el('tb-nights') ? el('tb-nights').value : state.nights,
      people: el('tb-people') ? el('tb-people').value : state.people,
      style: state.style,
      includeStay: el('tb-stay') ? el('tb-stay').checked : state.includeStay,
      rates: ratesTable()
    };
  }

  function categoryHtml(categories) {
    var html = '<ul class="tb__cats">';
    for (var i = 0; i < categories.length; i++) {
      var c = categories[i];
      var width = Math.max(2, Math.min(100, c.ratio));
      html += '<li class="tb__cat">' +
        '<span class="tb__catlabel">' + c.label + ' <b>' + c.ratio + '%</b></span>' +
        '<span class="tb__bar" aria-hidden="true"><span style="width:' + width + '%"></span></span>' +
        '<strong class="tb__catamount">' + formatKrw(c.amountKrw) + '</strong>' +
        '</li>';
    }
    html += '</ul>';
    return html;
  }

  function render(result) {
    var box = el('tb-result');
    if (!box) return;
    var cur = result.currency;

    var html = '';
    html += '<div class="result__head">';
    html += '<p class="result__label">1인 1일 예상 현지 경비</p>';
    html += '<p class="result__big">' + formatKrw(result.dailyPerPersonKrw) + '</p>';
    html += '<p class="result__sub">≈ ' + formatLocal(result.local.dailyPerPerson, cur) + ' · ' + result.destLabel + ' · ' + result.nights + '박 ' + result.days + '일 · ' + result.people + '명 · ' + result.styleLabel + '</p>';
    html += '<p class="result__pill result__pill--ok">1인 총 ' + formatKrw(result.perPersonKrw) + ' · ' + result.people + '명 전체 ' + formatKrw(result.totalKrw) + '</p>';
    html += '</div>';

    html += '<h3 class="result__title">현금 환전 vs 트래블카드 충전</h3>';
    html += '<div class="tb__split">';
    html += '<div class="tb__splitcard tb__splitcard--cash">' +
      '<p class="tb__splitlabel">현금 환전 권장 · ' + result.cashRatio + '%</p>' +
      '<p class="tb__splitbig">' + formatKrw(result.cashKrw) + '</p>' +
      '<p class="tb__splitsub">≈ ' + formatLocal(result.local.cash, cur) + ' · 1인 ' + formatKrw(result.perPersonCashKrw) + '</p>' +
      '</div>';
    html += '<div class="tb__splitcard tb__splitcard--card">' +
      '<p class="tb__splitlabel">트래블카드 충전 권장 · ' + result.cardRatio + '%</p>' +
      '<p class="tb__splitbig">' + formatKrw(result.cardKrw) + '</p>' +
      '<p class="tb__splitsub">≈ ' + formatLocal(result.local.card, cur) + ' · 1인 ' + formatKrw(result.perPersonCardKrw) + '</p>' +
      '</div>';
    html += '</div>';

    html += '<ul class="result__lines">';
    html += '<li><span>현지 체류비 (1인 1일 · ' + result.styleLabel + ')</span><strong>' + formatKrw(result.dailyLivingKrw) + '</strong></li>';
    html += '<li><span>숙박비 (1인 1박' + (result.includeStay ? ' · 포함' : ' · 미포함') + ')</span><strong>' + formatKrw(result.dailyStayKrw) + '</strong></li>';
    html += '<li><span>현지 체류비 합계 (' + result.days + '일 · ' + result.people + '명)</span><strong>' + formatKrw(result.livingTotalKrw) + '</strong></li>';
    if (result.includeStay) {
      html += '<li><span>숙박비 합계 (' + result.nights + '박 · ' + result.people + '명)</span><strong>' + formatKrw(result.stayTotalKrw) + '</strong></li>';
    }
    html += '<li><span>전체 예상 경비</span><strong>' + formatKrw(result.totalKrw) + ' ≈ ' + formatLocal(result.local.total, cur) + '</strong></li>';
    html += '</ul>';

    html += '<h3 class="result__title">항목별 비율 (현지 체류비 기준)</h3>';
    html += categoryHtml(result.categories);

    html += '<h3 class="result__title">1인당 예상 분담금</h3>';
    html += '<p class="tb__share">1인 <strong>' + formatKrw(result.perPersonKrw) + '</strong> <span>≈ ' + formatLocal(result.local.perPerson, cur) + '</span></p>';
    html += '<ul class="result__lines">';
    html += '<li><span>1인 현금</span><strong>' + formatKrw(result.perPersonCashKrw) + '</strong></li>';
    html += '<li><span>1인 트래블카드</span><strong>' + formatKrw(result.perPersonCardKrw) + '</strong></li>';
    html += '</ul>';

    html += '<ul class="result__flags">';
    for (var f = 0; f < result.flags.length; f++) {
      html += '<li class="flag flag--' + result.flags[f].level + '">' + result.flags[f].text + '</li>';
    }
    html += '</ul>';

    box.innerHTML = html;
  }

  function update() {
    var raw = readForm();
    var nights = clampInt(raw.nights, 1, 30, 3);
    var people = clampInt(raw.people, 1, 10, 2);
    state.nights = nights;
    state.people = people;
    state.dest = raw.dest || state.dest;
    state.includeStay = !!raw.includeStay;

    var daysHint = el('tb-days-hint');
    if (daysHint) daysHint.textContent = nights + '박 ' + (nights + 1) + '일 · 현지 체류 ' + (nights + 1) + '일로 계산합니다.';

    var rateNote = el('tb-rate-note');
    if (rateNote) {
      var dest = findDestination(state.dest);
      var rate = krwPerUnit(dest.currency, raw.rates);
      rateNote.textContent = '환율 1 ' + dest.currency + ' = ' + (rate < 10 ? rate.toFixed(4) : formatNumber(rate)) + '원 — ' + ratesLabel();
    }

    lastResult = computeBudget({
      dest: state.dest,
      nights: nights,
      people: people,
      style: state.style,
      includeStay: state.includeStay,
      rates: raw.rates
    });
    render(lastResult);
    renderChips();
  }

  function copySummary() {
    var status = el('tb-copy-status');
    var text = summaryText(lastResult);
    function done(ok) {
      if (!status) return;
      status.textContent = ok
        ? '요약을 복사했습니다. 카톡·메모에 붙여 넣어 보세요.'
        : '복사가 안 되면 결과의 금액을 직접 선택해 복사하세요.';
    }
    function fallback() {
      try {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.top = '-1000px';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.focus();
        area.select();
        if (area.setSelectionRange) area.setSelectionRange(0, text.length);
        var ok = !!(document.execCommand && document.execCommand('copy'));
        document.body.removeChild(area);
        done(ok);
      } catch (e) {
        done(false);
      }
    }
    if (g.AirPickShare && g.AirPickShare.copyText) {
      g.AirPickShare.copyText(text, done);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
        return;
      } catch (e) { /* fallback */ }
    }
    fallback();
  }

  function shareSummary() {
    var status = el('tb-copy-status');
    var text = summaryText(lastResult);
    function done(result) {
      if (!status) return;
      status.textContent = result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 요약을 복사했습니다. 카톡·메모에 붙여 넣어 보세요.'
        : '복사가 안 되면 결과의 금액을 직접 선택해 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 여행 예산 요약', text: text }, done);
    } else {
      copySummary();
    }
  }

  function reset() {
    state.dest = 'japan';
    state.nights = 3;
    state.people = 2;
    state.style = 'standard';
    state.includeStay = false;
    if (el('tb-dest')) el('tb-dest').value = 'japan';
    if (el('tb-nights')) el('tb-nights').value = '3';
    if (el('tb-people')) el('tb-people').value = '2';
    if (el('tb-stay')) el('tb-stay').checked = false;
    var status = el('tb-copy-status');
    if (status) status.textContent = '';
    update();
  }

  function init() {
    var form = el('tb-form');
    if (!form) return;

    renderDestOptions();
    if (el('tb-nights')) el('tb-nights').value = String(state.nights);
    if (el('tb-people')) el('tb-people').value = String(state.people);

    form.addEventListener('input', update);
    form.addEventListener('change', update);

    var styles = el('tb-styles');
    if (styles) {
      styles.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-tb-style]') : null;
        if (!btn) return;
        state.style = btn.getAttribute('data-tb-style');
        update();
      });
    }

    var nightChips = el('tb-night-chips');
    if (nightChips) {
      nightChips.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-tb-nights]') : null;
        if (!btn) return;
        state.nights = clampInt(btn.getAttribute('data-tb-nights'), 1, 30, 3);
        if (el('tb-nights')) el('tb-nights').value = String(state.nights);
        update();
      });
    }

    var copy = el('tb-copy');
    if (copy) copy.addEventListener('click', copySummary);
    var shareBtn = el('tb-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('tb-reset');
    if (resetBtn) resetBtn.addEventListener('click', reset);

    /* fx.js 가 환율을 새로 받으면 다른 도구(면세 계산기) 호출을 이어서 실행합니다. */
    var prev = g.AirpickOnFxRates;
    g.AirpickOnFxRates = function (fxState) {
      if (typeof prev === 'function' && prev !== g.AirpickOnFxRates) {
        try { prev(fxState); } catch (e) { /* 다른 도구 오류가 예산 계산을 막지 않게 */ }
      }
      if (el('tb-form')) update();
    };

    update();
  }

  g.TripBudgetUI = { init: init, update: update, reset: reset, state: state, copySummary: copySummary, shareSummary: shareSummary };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
