/* =========================================================================
   에어픽(AirPick) · 트래블카드 vs 시중은행 현금 환전 비교
   -------------------------------------------------------------------------
   · 트래블월렛, 하나 트래블로그, 신한 SOL트래블, 토스뱅크 외화통장과
     시중은행 앱·창구 현금 환전을 비교하고, 여행 예산별 수수료 차이를
     계산합니다.
   · 수수료율 근거
       - 은행 현찰 살 때 스프레드 1.75%: 은행연합회 외환길잡이 예시
         (매매기준율 1,070원 / 현찰 살 때 1,088.73원 → 18.73원, 1.75%)
       - 은행 앱 환전 우대 최대 90%: 같은 안내의 인터넷·앱 우대율
       - 카드 4종 조건: 2026년 12월 각 사 공식 상품 안내(아래 CARDS 주석)
   · 수수료 0%는 '환율 스프레드를 깎아 준다'는 뜻이라 실제 금액은 충전·결제
     시점 환율에 따라 달라집니다. 화면에서도 이 점을 함께 안내합니다.
   · (tests/travel-cards.test.js 에서 검증)
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-18';

  /* 은행 현찰 살 때 스프레드(우대 없음) */
  var BANK_SPREAD = 0.0175;
  /* 은행 인터넷·앱 환전 최대 우대율 */
  var APP_MAX_DISCOUNT = 0.9;
  /* 트래블월렛 비주요 통화 환전 수수료(0.5~2.5% 구간의 중간값) */
  var WALLET_OTHER_RATE = 0.015;
  /* 해외 원화결제(DCC)를 골랐을 때 붙는 추가 비용(3~8% 구간의 하한) */
  var DCC_RATE = 0.03;

  var CURRENCIES = [
    { code: 'JPY', label: '일본 엔', major: true },
    { code: 'USD', label: '미국 달러', major: true },
    { code: 'EUR', label: '유로', major: true },
    { code: 'GBP', label: '영국 파운드', major: true },
    { code: 'THB', label: '태국 바트', major: false },
    { code: 'VND', label: '베트남 동', major: false },
    { code: 'TWD', label: '대만 달러', major: false },
    { code: 'PHP', label: '필리핀 페소', major: false }
  ];

  var CARDS = [
    {
      id: 'travelog',
      name: '하나 트래블로그',
      type: '체크(하나머니 외화 충전)',
      currencies: '58종 (달러·엔·유로·파운드 상시 + 54종 이벤트)',
      fx: '환율 100% 우대',
      pay: '면제 (국제브랜드 1% + 건당 $0.5)',
      atm: '면제 (1% + 건당 $3) · 1일 $6,000 / 월 $10,000',
      refund: '원화 환급 수수료 1%',
      fit: '여러 나라를 돌거나 현금 인출이 잦을 때',
      url: 'https://www.hanacard.co.kr/'
    },
    {
      id: 'travelopen',
      name: '트래블월렛',
      type: '선불 충전식',
      currencies: '46종 (달러·엔·유로 0%, 그 외 0.5~2.5%)',
      fx: '달러·엔·유로 0%, 그 외 0.5~2.5%',
      pay: '면제 (0%)',
      atm: '월 $500까지 무료, 초과분 2% · 1회 $400 / 월 $2,000',
      refund: '별도 수수료 없음(팔 때 환율 적용)',
      fit: '달러·엔·유로만 쓰는 짧은 여행',
      url: 'https://www.travel-wallet.com/'
    },
    {
      id: 'sol',
      name: '신한 SOL트래블',
      type: '체크(외화예금)',
      currencies: '42종',
      fx: '환율 100% 우대',
      pay: '면제 (1.2%)',
      atm: '면제 (1% + 건당 $3) · 1일·월 $10,000',
      refund: '재환전 스프레드 50% 우대(약 0.5%)',
      fit: '공항 라운지 등 카드 부가혜택까지 볼 때',
      url: 'https://www.shinhancard.com/'
    },
    {
      id: 'toss',
      name: '토스뱅크 외화통장',
      type: '체크(외화통장 연결)',
      currencies: '17종',
      fx: '살 때·팔 때 모두 0%',
      pay: '면제 (1% + 건당 $0.5)',
      atm: '월 5회 또는 $700까지 무료 · 초과 시 1% + $3',
      refund: '재환전 0원',
      fit: '달러·엔·유로만 쓰고 남은 돈까지 되돌릴 때',
      url: 'https://www.tossbank.com/'
    }
  ];

  /* ------------------------------------------------------------- 계산기 */
  function roundWon(n) {
    return Math.round(Number(n) || 0);
  }

  function formatWon(n) {
    var s = String(roundWon(n));
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s + '원';
  }

  function formatPercent(rate) {
    var pct = Math.round((Number(rate) || 0) * 100000) / 1000;
    return pct.toString() + '%';
  }

  function currencyByCode(code) {
    for (var i = 0; i < CURRENCIES.length; i++) {
      if (CURRENCIES[i].code === code) return CURRENCIES[i];
    }
    return null;
  }

  function clampAmount(value) {
    var n = Math.round(Number(value) || 0);
    if (n < 0) return 0;
    if (n > 50000000) return 50000000;
    return n;
  }

  function clampDiscount(value) {
    var d = Number(value);
    if (!isFinite(d) || d < 0) d = 0;
    if (d > 1) d = 1;
    return d;
  }

  /* 은행 현찰 살 때 스프레드 × (1 − 우대율) */
  function bankAppRate(discount) {
    var rate = BANK_SPREAD * (1 - clampDiscount(discount));
    return Math.round(rate * 1000000) / 1000000;
  }

  function walletRate(currency) {
    var c = currencyByCode(currency || 'JPY');
    if (!c) return WALLET_OTHER_RATE;
    return c.major ? 0 : WALLET_OTHER_RATE;
  }

  /* 예산(원)을 넣으면 방법별 예상 수수료와 은행 창구 대비 절약액을 돌려줍니다. */
  function computeFees(amount, options) {
    var opts = options || {};
    var budget = clampAmount(amount);
    var discount = clampDiscount(typeof opts.discount === 'undefined' ? APP_MAX_DISCOUNT : opts.discount);
    var currency = opts.currency || 'JPY';
    var wallet = walletRate(currency);

    var rows = [
      { id: 'bank-counter', label: '은행 창구 현금 환전', rate: BANK_SPREAD, note: '우대 없음(외화현찰 스프레드)' },
      { id: 'bank-app', label: '은행 앱 환전(현금 수령)', rate: bankAppRate(discount), note: '우대 ' + Math.round(discount * 100) + '% 적용' },
      { id: 'travelog', label: '하나 트래블로그', rate: 0, note: '환율 100% 우대' },
      { id: 'sol', label: '신한 SOL트래블', rate: 0, note: '환율 100% 우대' },
      { id: 'toss', label: '토스뱅크 외화통장', rate: 0, note: '살 때·팔 때 0%' },
      { id: 'wallet', label: '트래블월렛', rate: wallet, note: wallet > 0 ? '비주요 통화 0.5~2.5%' : '달러·엔·유로 0%' }
    ];

    var base = roundWon(budget * BANK_SPREAD);
    for (var i = 0; i < rows.length; i++) {
      rows[i].fee = roundWon(budget * rows[i].rate);
      rows[i].saving = base - rows[i].fee;
      rows[i].rateText = rows[i].rate === 0 ? '0원' : formatPercent(rows[i].rate);
    }

    var cheapest = rows[0];
    for (var j = 1; j < rows.length; j++) {
      if (rows[j].fee < cheapest.fee) cheapest = rows[j];
    }

    return {
      amount: budget,
      amountText: formatWon(budget),
      currency: currency,
      currencyLabel: (currencyByCode(currency) || {}).label || '',
      discount: discount,
      bankSpread: BANK_SPREAD,
      bankCounterFee: base,
      cheapestId: cheapest.id,
      maxSaving: base - cheapest.fee,
      maxSavingText: formatWon(base - cheapest.fee),
      dccFee: roundWon(budget * DCC_RATE),
      rows: rows
    };
  }

  g.TravelCards = {
    UPDATED: UPDATED,
    BANK_SPREAD: BANK_SPREAD,
    APP_MAX_DISCOUNT: APP_MAX_DISCOUNT,
    WALLET_OTHER_RATE: WALLET_OTHER_RATE,
    DCC_RATE: DCC_RATE,
    CURRENCIES: CURRENCIES,
    CARDS: CARDS,
    formatWon: formatWon,
    formatPercent: formatPercent,
    currencyByCode: currencyByCode,
    clampAmount: clampAmount,
    bankAppRate: bankAppRate,
    walletRate: walletRate,
    computeFees: computeFees
  };

  /* --------------------------------------------------------------- 화면 */
  var state = { amount: 1000000, currency: 'JPY', discount: 0.9 };

  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function esc(text) {
    return String(text === null || typeof text === 'undefined' ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resultHTML(result) {
    var best = null;
    for (var i = 0; i < result.rows.length; i++) {
      if (result.rows[i].id === result.cheapestId) best = result.rows[i];
    }
    var bestName = best ? best.label : '트래블카드';
    var head = result.maxSaving > 0
      ? '<p class="tc__lead"><strong>' + esc(result.amountText) + '</strong>을 ' + esc(bestName) + '로 쓰면 ' +
        '은행 창구 환전보다 <strong>' + esc(result.maxSavingText) + '</strong> 아낍니다.</p>'
      : '<p class="tc__lead">이 조건에서는 방법별 수수료 차이가 없습니다.</p>';

    var rows = result.rows.map(function (row) {
      var isBest = row.id === result.cheapestId;
      return '<tr' + (isBest ? ' class="tc__row--best"' : '') + '>' +
        '<th scope="row">' + esc(row.label) +
          '<span class="tc__note">' + esc(row.note) + '</span></th>' +
        '<td data-label="수수료율">' + esc(row.rateText) + '</td>' +
        '<td data-label="예상 수수료"><strong>' + esc(formatWon(row.fee)) + '</strong></td>' +
        '<td data-label="은행 창구 대비">' + (row.saving > 0 ? esc(formatWon(row.saving)) + ' 절약' : '기준') + '</td>' +
      '</tr>';
    }).join('');

    return head +
      '<div class="tc__table-wrap">' +
        '<table class="tc__table">' +
          '<caption class="sr-only">예산 ' + esc(result.amountText) + ' 기준 방법별 예상 환전 수수료</caption>' +
          '<thead><tr><th scope="col">방법</th><th scope="col">수수료율</th><th scope="col">예상 수수료</th><th scope="col">은행 창구 대비</th></tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +
      '</div>' +
      '<ul class="tc__tips">' +
        '<li>현지 가맹점·ATM에서 <strong>원화로 결제(DCC)</strong>를 고르면 ' + esc(formatWon(result.dccFee)) + ' 이상이 더 붙습니다. 화면에서 현지 통화를 고르세요.</li>' +
        '<li>카드사가 면제하는 것은 국제브랜드·자사 수수료이고, <strong>현지 ATM 기기 수수료(서차지)</strong>는 따로 나갑니다.</li>' +
        '<li>수수료 0%는 환율 스프레드를 깎아 준다는 뜻이라, 충전일과 결제일 환율 차이만큼은 그대로 남습니다.</li>' +
      '</ul>';
  }

  function update() {
    var box = el('tc-result');
    if (!box) return;
    box.innerHTML = resultHTML(computeFees(state.amount, { currency: state.currency, discount: state.discount }));
  }

  function syncPresets() {
    var box = el('tc-presets');
    if (!box) return;
    var buttons = box.querySelectorAll('[data-tc-amount]');
    for (var i = 0; i < buttons.length; i++) {
      var on = Number(buttons[i].getAttribute('data-tc-amount')) === state.amount;
      buttons[i].setAttribute('aria-checked', on ? 'true' : 'false');
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    var box = el('tc-result');
    if (!box) return;

    var amount = el('tc-amount');
    var currency = el('tc-currency');
    var discount = el('tc-discount');

    if (currency && currency.options) {
      currency.innerHTML = CURRENCIES.map(function (c) {
        return '<option value="' + esc(c.code) + '"' + (c.code === state.currency ? ' selected' : '') + '>' +
          esc(c.label) + ' (' + esc(c.code) + ')</option>';
      }).join('');
    }
    if (amount) amount.value = String(state.amount);
    if (discount) discount.value = String(Math.round(state.discount * 100));

    var apply = function () {
      if (amount) state.amount = clampAmount(amount.value);
      if (currency) state.currency = currency.value || 'JPY';
      if (discount) state.discount = clampDiscount(Number(discount.value) / 100);
      syncPresets();
      update();
    };

    if (amount) amount.addEventListener('input', apply);
    if (currency) currency.addEventListener('change', apply);
    if (discount) discount.addEventListener('change', apply);

    var presets = el('tc-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== presets && !(target.getAttribute && target.getAttribute('data-tc-amount'))) {
          target = target.parentNode;
        }
        if (!target || target === presets || !target.getAttribute) return;
        state.amount = clampAmount(target.getAttribute('data-tc-amount'));
        if (amount) amount.value = String(state.amount);
        syncPresets();
        update();
      });
    }

    var reset = el('tc-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        state.amount = 1000000;
        state.currency = 'JPY';
        state.discount = 0.9;
        if (amount) amount.value = '1000000';
        if (currency) currency.value = 'JPY';
        if (discount) discount.value = '90';
        syncPresets();
        update();
      });
    }

    var form = el('tc-form');
    if (form) {
      form.addEventListener('submit', function (event) { event.preventDefault(); apply(); });
    }

    syncPresets();
    update();
  }

  g.TravelCardsUI = { init: init, render: update, state: state };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
