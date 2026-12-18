/* =========================================================================
   에어픽(AirPick) · 취항지 환율 & 원화 환산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(Fx)과 화면 연결(FxUI)을 나눠 둡니다.
     계산 로직만 tests/fx.test.js 에서 그대로 검증합니다.
   · 환율 출처: open.er-api.com (ExchangeRate-API 무료 엔드포인트, API 키 없음,
     브라우저 CORS 허용, 하루 1회 갱신). 요청이 실패하면 내장 기준 환율을
     쓰고, 화면에는 어느 값을 썼는지와 기준일을 함께 표시합니다.
   · 내장 기준 환율은 2026-12-17 09:02(KST) 조회값입니다. 시장 환율은 계속
     움직이므로 참고용으로만 쓰고, 실제 결제 금액은 카드사·환전처 기준입니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var API_URL = 'https://open.er-api.com/v6/latest/KRW';
  var CACHE_KEY = 'airpick.fx.v1';
  var CACHE_MS = 6 * 60 * 60 * 1000;

  /* 단위(unit)는 화면에서 '100엔·100동'처럼 묶어 보여 주는 값입니다. */
  var CURRENCIES = [
    { code: 'JPY', label: '일본 엔', unit: 100, symbol: '¥', country: '일본' },
    { code: 'USD', label: '미국 달러', unit: 1, symbol: '$', country: '미국' },
    { code: 'EUR', label: '유로', unit: 1, symbol: '€', country: '유럽(독일·프랑스·이탈리아 등)' },
    { code: 'THB', label: '태국 바트', unit: 1, symbol: '฿', country: '태국' },
    { code: 'VND', label: '베트남 동', unit: 100, symbol: '₫', country: '베트남' },
    { code: 'TWD', label: '대만 달러', unit: 1, symbol: 'NT$', country: '대만' },
    { code: 'CNY', label: '중국 위안', unit: 1, symbol: '¥', country: '중국' },
    { code: 'PHP', label: '필리핀 페소', unit: 1, symbol: '₱', country: '필리핀' },
    { code: 'HKD', label: '홍콩 달러', unit: 1, symbol: 'HK$', country: '홍콩' },
    { code: 'SGD', label: '싱가포르 달러', unit: 1, symbol: 'S$', country: '싱가포르' },
    { code: 'GBP', label: '영국 파운드', unit: 1, symbol: '£', country: '영국' },
    { code: 'AUD', label: '호주 달러', unit: 1, symbol: 'A$', country: '호주' }
  ];

  /* 원/1단위. 예) JPY 8.3491 → 100엔 = 834.91원 */
  var FALLBACK = {
    date: '2026-12-17',
    source: '내장 기준 환율 (2026-12-17 09:02 KST 조회)',
    krw: {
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
    }
  };

  function currencyOf(code) {
    var key = String(code || '').toUpperCase();
    for (var i = 0; i < CURRENCIES.length; i++) {
      if (CURRENCIES[i].code === key) return CURRENCIES[i];
    }
    return null;
  }

  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원]/g, '');
    if (!text) return 0;
    var number = parseFloat(text);
    return isFinite(number) ? number : 0;
  }

  /* open.er-api.com 응답: { result:'success', base_code:'KRW', rates:{USD:0.000739,...} }
     rates 는 '1원 = 0.000739달러' 형태이므로 뒤집어 '1달러 = 몇 원'으로 씁니다. */
  function parseRates(payload) {
    if (!payload || payload.result !== 'success' || !payload.rates) {
      return { ok: false, error: '환율 응답 형식이 아닙니다' };
    }
    var krw = {};
    var count = 0;
    for (var i = 0; i < CURRENCIES.length; i++) {
      var code = CURRENCIES[i].code;
      var perKrw = Number(payload.rates[code]);
      if (!isFinite(perKrw) || perKrw <= 0) continue;
      krw[code] = 1 / perKrw;
      count += 1;
    }
    if (!count) return { ok: false, error: '필요한 통화가 응답에 없습니다' };
    var date = '';
    if (payload.time_last_update_utc) {
      var at = new Date(payload.time_last_update_utc);
      if (!isNaN(at.getTime())) {
        /* KST 기준 날짜로 표시합니다. */
        date = new Date(at.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
      }
    }
    return { ok: true, date: date, krw: krw, count: count };
  }

  function krwOf(code, rates) {
    var key = String(code || '').toUpperCase();
    var table = rates && rates.krw ? rates.krw : (rates || FALLBACK.krw);
    var value = table[key];
    return isFinite(value) && value > 0 ? value : 0;
  }

  /* 외화 금액 → 원화. amount 는 통화의 기본 단위(엔·동·달러) 금액입니다.
     화면에 보이는 '100엔' 단위 표시는 formatRate 에서만 곱합니다. */
  function toKrw(amount, code, rates) {
    var currency = currencyOf(code);
    var value = toNumber(amount);
    if (!currency || !value) return 0;
    return krwOf(code, rates) * value;
  }

  /* 원화 → 외화 */
  function toForeign(krwAmount, code, rates) {
    var currency = currencyOf(code);
    var value = toNumber(krwAmount);
    if (!currency || !value) return 0;
    var per = krwOf(code, rates);
    return per ? value / per : 0;
  }

  function groupDigits(text) {
    return String(text).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatKrw(number) {
    return groupDigits(Math.round(Number(number) || 0)) + '원';
  }

  function formatRate(code, rates) {
    var currency = currencyOf(code);
    var per = krwOf(code, rates) * (currency ? currency.unit : 1);
    if (!per) return '—';
    var digits = currency && currency.unit === 100 ? 1 : (per < 10 ? 2 : (per < 100 ? 1 : 0));
    var fixed = per.toFixed(digits);
    var parts = fixed.split('.');
    return groupDigits(parts[0]) + (parts[1] ? '.' + parts[1] : '') + '원';
  }

  function unitLabel(code) {
    var currency = currencyOf(code);
    if (!currency) return '';
    return currency.unit === 1
      ? currency.symbol + '1'
      : currency.unit + (code === 'JPY' ? '엔' : (code === 'VND' ? '동' : ' ' + code));
  }

  var api = {
    API_URL: API_URL,
    CURRENCIES: CURRENCIES,
    FALLBACK: FALLBACK,
    currencyOf: currencyOf,
    parseRates: parseRates,
    toKrw: toKrw,
    toForeign: toForeign,
    krwOf: krwOf,
    formatKrw: formatKrw,
    formatRate: formatRate,
    unitLabel: unitLabel,
    toNumber: toNumber
  };
  g.Fx = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = {
    rates: FALLBACK,
    live: false,
    loading: false,
    error: '',
    currency: 'JPY',
    amount: 10000,
    appliedAt: ''
  };

  function el(id) { return document.getElementById(id); }

  function readCache() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !data.savedAt || !data.krw) return null;
      if (Date.now() - data.savedAt > CACHE_MS) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function writeCache(rates, date) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        savedAt: Date.now(),
        date: date,
        krw: rates
      }));
    } catch (e) {
      /* 저장할 수 없는 환경은 무시 */
    }
  }

  function labelSource() {
    if (state.loading) return '환율을 불러오는 중…';
    if (state.live) {
      return '실시간 환율 · ' + (state.rates.date || '오늘') + ' 기준 (open.er-api.com, 하루 1회 갱신)';
    }
    var why = state.error ? ' (' + state.error + ')' : '';
    return '기준 환율 · ' + FALLBACK.date + ' 확인값' + why + ' — 실제 결제 환율과 다를 수 있습니다.';
  }

  function renderStatus() {
    var nodes = document.querySelectorAll('[data-fx-status]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = labelSource();
  }

  function renderTable() {
    var body = el('fx-table-body');
    if (!body) return;
    body.innerHTML = CURRENCIES.map(function (item) {
      var per = Fx.krwOf(item.code, state.rates) * item.unit;
      return '<tr>' +
        '<th scope="row">' + item.country + ' <span class="fx-code">' + item.code + '</span></th>' +
        '<td>' + unitLabel(item.code) + '</td>' +
        '<td><strong>' + Fx.formatRate(item.code, state.rates) + '</strong></td>' +
        '<td class="fx-rev">1,000원 → ' + formatForeign(item.code, Fx.toForeign(1000, item.code, state.rates)) + '</td>' +
        '</tr>';
    }).join('');
    renderStatus();
  }

  function formatForeign(code, amount) {
    var currency = currencyOf(code);
    var value = Number(amount) || 0;
    var digits = value >= 100 ? 0 : (value >= 1 ? 1 : 2);
    var fixed = value.toFixed(digits);
    var parts = fixed.split('.');
    return groupDigits(parts[0]) + (parts[1] ? '.' + parts[1] : '') + (currency ? currencyAmountUnit(currency) : '');
  }

  /* 금액 뒤에 붙는 단위 — 엔·동은 한글, 나머지는 통화 코드 */
  function currencyAmountUnit(currency) {
    if (!currency) return '';
    if (currency.code === 'JPY') return '엔';
    if (currency.code === 'VND') return '동';
    return ' ' + currency.code;
  }

  function renderConverter() {
    var box = el('fx-result');
    if (!box) return;
    var currency = currencyOf(state.currency) || CURRENCIES[0];
    var krw = Fx.toKrw(state.amount, currency.code, state.rates);
    var unitKrw = Fx.formatRate(currency.code, state.rates);
    var foreign = formatForeign(currency.code, state.amount);

    box.innerHTML =
      '<div class="result__head">' +
        '<p class="result__label">' + currency.country + ' ' + foreign + ' →</p>' +
        '<p class="result__big" id="fx-krw">' + Fx.formatKrw(krw) + '</p>' +
        '<p class="result__sub">' + unitLabel(currency.code) + ' = ' + unitKrw + ' 기준으로 환산했습니다.</p>' +
      '</div>' +
      '<ul class="result__lines">' +
        '<li><span>입력 금액</span><strong>' + foreign + '</strong></li>' +
        '<li><span>' + unitLabel(currency.code) + ' 기준 환율</span><strong>' + unitKrw + '</strong></li>' +
        '<li><span>원화 환산</span><strong>' + Fx.formatKrw(krw) + '</strong></li>' +
        '<li><span>환율 기준</span><strong>' + (state.live ? (state.rates.date || '오늘') + ' 시장 환율' : FALLBACK.date + ' 기준값') + '</strong></li>' +
      '</ul>' +
      '<p class="fx-note">' + (state.live
        ? '시장 환율(매매기준율 계열)로 계산한 참고 금액입니다.'
        : '네트워크 연결이 없어 내장 기준 환율로 계산했습니다.') +
        ' 카드 결제·공항 환전에는 수수료와 적용 시점 차이가 붙습니다.</p>';

    var usd = el('fx-usd-line');
    if (usd) {
      usd.textContent = '면세 계산기 기본값(관세청 고시환율)은 1달러 ' + '1,317.78원' +
        ' · 시장 환율 1달러 = ' + Fx.formatRate('USD', state.rates) + '입니다.';
    }
  }

  function renderSelect() {
    var select = el('fx-currency');
    if (!select) return;
    select.innerHTML = CURRENCIES.map(function (item) {
      return '<option value="' + item.code + '">' + item.country + ' (' + item.code + ')</option>';
    }).join('');
    select.value = state.currency;
  }

  function renderStrip() {
    var box = el('fx-strip-items');
    if (!box) return;
    var picks = ['JPY', 'USD', 'EUR', 'THB', 'VND'];
    box.innerHTML = picks.map(function (code) {
      var item = currencyOf(code);
      return '<a class="fxstrip__item" href="travel.html#fx">' +
        '<span class="fxstrip__k">' + item.country + ' ' + unitLabel(code) + '</span>' +
        '<strong class="fxstrip__v">' + Fx.formatRate(code, state.rates) + '</strong>' +
        '</a>';
    }).join('');
    renderStatus();
  }

  function renderAll() {
    renderSelect();
    renderTable();
    renderConverter();
    renderStrip();
    renderStatus();
  }

  function applyRates(rates, date, live) {
    state.rates = { date: date || FALLBACK.date, krw: rates || FALLBACK.krw };
    state.live = !!live;
    renderAll();
    /* 면세 계산기(assets/travel.js)처럼 이 환율을 쓰는 다른 도구에도 알려 줍니다. */
    if (typeof g.AirpickOnFxRates === 'function') {
      try { g.AirpickOnFxRates(state); } catch (e) { /* 다른 도구 오류가 환율 표시를 막지 않게 */ }
    }
  }

  function load() {
    var cached = readCache();
    if (cached) {
      applyRates(cached.krw, cached.date, true);
      return;
    }
    if (typeof fetch === 'undefined') {
      state.error = '이 브라우저에서는 환율을 불러올 수 없음';
      renderAll();
      return;
    }
    state.loading = true;
    renderStatus();
    var settle = function () {
      state.loading = false;
      renderAll();
    };
    try {
      fetch(API_URL, { method: 'GET', headers: { Accept: 'application/json' } })
        .then(function (res) {
          if (!res.ok) throw new Error('환율 서버 응답 ' + res.status);
          return res.json();
        })
        .then(function (payload) {
          var parsed = parseRates(payload);
          if (!parsed.ok) throw new Error(parsed.error);
          state.error = '';
          writeCache(parsed.krw, parsed.date);
          applyRates(parsed.krw, parsed.date, true);
          settle();
        })
        .catch(function (err) {
          state.error = (err && err.message) ? err.message : '환율 요청 실패';
          applyRates(FALLBACK.krw, FALLBACK.date, false);
          settle();
        });
    } catch (e) {
      state.error = '환율 요청 실패';
      applyRates(FALLBACK.krw, FALLBACK.date, false);
      settle();
    }
  }

  function init() {
    var select = el('fx-currency');
    var amount = el('fx-amount');
    var form = el('fx-form');
    if (!select && !el('fx-table-body') && !el('fx-strip-items')) return;

    renderAll();
    load();

    if (select) {
      select.addEventListener('change', function () {
        state.currency = select.value;
        if (amount && !amount.value) {
          amount.value = String(currencyOf(state.currency).unit);
          state.amount = currencyOf(state.currency).unit;
        }
        renderConverter();
      });
    }
    if (amount) {
      amount.addEventListener('input', function () {
        state.amount = Fx.toNumber(amount.value);
        renderConverter();
      });
    }
    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        renderConverter();
      });
    }
    var reset = el('fx-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        state.currency = 'JPY';
        state.amount = 10000;
        if (select) select.value = 'JPY';
        if (amount) amount.value = '10000';
        renderConverter();
      });
    }
  }

  g.FxUI = { init: init, load: load, render: renderAll, state: state };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
