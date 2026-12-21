/* =========================================================================
   에어픽(AirPick) · 해외 카드 결제 DCC(원화결제) vs 현지통화·트래블카드 비교기
   -------------------------------------------------------------------------
   · 순수 계산 로직(DccCardCompare)과 화면 연결(DccCardCompareUI)을 분리합니다.
     계산은 tests/dcc-card-compare.test.js 에서 검증합니다.
   · 해외 가맹점에서 결제할 때 나오는 세 가지 방식의 실제 원화 청구액을 비교:
       ① 일반 신용카드 현지통화 결제
          기준환율 × (1 + 환전 스프레드) + 국제브랜드 수수료(1~1.4%) + 해외이용수수료(0.18~0.3%)
       ② 일반 신용카드 DCC 원화결제
          기준환율 × (1 + DCC 수수료 3~8%) + 해외이용수수료(0.18~0.3%)
          → 단말기에 찍힌 'KRW 원화 금액'을 넣으면 그 금액을 최종 청구액으로 씁니다.
       ③ 트래블카드·체크카드 외화결제
          기준환율 × (1 + 트래블카드 환전 스프레드) + 트래블카드 해외이용수수료(대부분 0%)
   · 국제브랜드 수수료: Visa 1.0~1.1% · Mastercard 1.0% · Amex 1.4% · UnionPay 0.6~0.8% · JCB 0%
     DCC 환율에는 국제브랜드 수수료가 포함되는 경우가 많아 DCC 쪽에는 따로 더하지 않습니다.
   · 기준일 2026-12-21. 출처: 금융감독원 소비자 유의사항(2024-08-01, DCC 수수료 약 3~8%),
     KB국민카드·하나카드 해외이용 안내(국제브랜드·해외서비스 수수료율), IM뱅크 원화결제서비스 안내.
     기준 환율은 에어픽 내장 환율(open.er-api.com 2026-12-17 09:02 KST 조회값)입니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-21';

  var RULES = {
    dccMinPct: 3,
    dccMaxPct: 8,
    dccDefaultPct: 5,
    brandMinPct: 1.0,
    brandMaxPct: 1.4,
    brandDefaultPct: 1.1,
    overseasMinPct: 0.18,
    overseasMaxPct: 0.3,
    overseasDefaultPct: 0.2,
    spreadDefaultPct: 0.5,
    travelSpreadDefaultPct: 0.2,
    travelFeeDefaultPct: 0,
    fxDate: '2026-12-17',
    fxSource: 'open.er-api.com 2026-12-17 09:02 KST 조회값'
  };

  /* 원/1단위 기준 환율 — assets/fx.js 의 내장 기준값과 같은 값입니다. */
  var CURRENCIES = [
    { code: 'JPY', label: '일본 엔', unit: 100, unitLabel: '엔', symbol: '¥', rate: 8.3491, sampleAmount: 10000 },
    { code: 'USD', label: '미국 달러', unit: 1, unitLabel: '달러', symbol: '$', rate: 1353.18, sampleAmount: 150 },
    { code: 'EUR', label: '유로', unit: 1, unitLabel: '유로', symbol: '€', rate: 1449.2754, sampleAmount: 80 },
    { code: 'THB', label: '태국 바트', unit: 1, unitLabel: '바트', symbol: '฿', rate: 39.8279, sampleAmount: 3000 },
    { code: 'VND', label: '베트남 동', unit: 100, unitLabel: '동', symbol: '₫', rate: 0.052, sampleAmount: 1000000 },
    { code: 'GBP', label: '영국 파운드', unit: 1, unitLabel: '파운드', symbol: '£', rate: 1727.1157, sampleAmount: 60 },
    { code: 'TWD', label: '대만 달러', unit: 1, unitLabel: '대만달러', symbol: 'NT$', rate: 40.9299, sampleAmount: 4000 },
    { code: 'CNY', label: '중국 위안', unit: 1, unitLabel: '위안', symbol: '¥', rate: 200.5616, sampleAmount: 1000 },
    { code: 'PHP', label: '필리핀 페소', unit: 1, unitLabel: '페소', symbol: '₱', rate: 21.1198, sampleAmount: 5000 },
    { code: 'HKD', label: '홍콩 달러', unit: 1, unitLabel: '홍콩달러', symbol: 'HK$', rate: 172.8011, sampleAmount: 800 },
    { code: 'SGD', label: '싱가포르 달러', unit: 1, unitLabel: '싱가포르달러', symbol: 'S$', rate: 1038.4216, sampleAmount: 120 },
    { code: 'AUD', label: '호주 달러', unit: 1, unitLabel: '호주달러', symbol: 'A$', rate: 865.8009, sampleAmount: 150 }
  ];

  var DEFAULTS = {
    currency: 'JPY',
    amount: 10000,
    dccPct: 5,
    brandPct: 1.1,
    overseasPct: 0.2,
    spreadPct: 0.5,
    travelSpreadPct: 0.2,
    travelFeePct: 0,
    dccQuote: ''
  };

  var PRESETS = [
    { id: 'tokyo', label: '도쿄 저녁 ¥12,000', currency: 'JPY', amount: 12000 },
    { id: 'ny', label: '뉴욕 $150', currency: 'USD', amount: 150 },
    { id: 'paris', label: '파리 €80', currency: 'EUR', amount: 80 },
    { id: 'bangkok', label: '방콕 ฿3,000', currency: 'THB', amount: 3000 },
    { id: 'london', label: '런던 £60', currency: 'GBP', amount: 60 },
    { id: 'danang', label: '다낭 1,000,000₫', currency: 'VND', amount: 1000000 }
  ];

  /* ------------------------------------------------------------- 도우미 */
  function currencyOf(code) {
    var key = String(code || '').toUpperCase();
    for (var i = 0; i < CURRENCIES.length; i++) {
      if (CURRENCIES[i].code === key) return CURRENCIES[i];
    }
    return null;
  }

  function defaultRate(code) {
    var c = currencyOf(code);
    return c ? c.rate : 0;
  }

  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원$¥€฿₫£]/g, '');
    if (!text) return 0;
    var n = parseFloat(text);
    return isFinite(n) ? n : 0;
  }

  function nonNegative(value) {
    var n = toNumber(value);
    return n > 0 ? n : 0;
  }

  function groupDigits(text) {
    return String(text).replace(/\B(?=(?:\d{3})+(?!\d))/g, ',');
  }

  function formatNumber(number) {
    return groupDigits(Math.round(Number(number) || 0));
  }

  function formatKrw(number) {
    var n = Math.round(Number(number) || 0);
    return (n < 0 ? '-' : '') + groupDigits(Math.abs(n)) + '원';
  }

  function formatSignedKrw(number) {
    var n = Math.round(Number(number) || 0);
    if (n === 0) return '0원';
    return (n > 0 ? '+' : '-') + groupDigits(Math.abs(n)) + '원';
  }

  function formatDecimal(value, digits) {
    var n = Number(value) || 0;
    var fixed = Math.abs(n).toFixed(digits);
    var parts = fixed.split('.');
    return (n < 0 ? '-' : '') + groupDigits(parts[0]) + (parts[1] ? '.' + parts[1] : '');
  }

  function formatRate(code, rate) {
    var c = currencyOf(code);
    var unit = c ? c.unit : 1;
    var n = (Number(rate) || 0) * unit;
    var digits = n >= 100 ? 2 : (n >= 1 ? 2 : 4);
    var head = unit === 100 ? '100' + (c ? c.unitLabel : '') : '1' + (c ? c.unitLabel : '');
    return head + ' = ' + formatDecimal(n, digits) + '원';
  }

  function formatForeign(amount, code) {
    var c = currencyOf(code);
    var n = Number(amount) || 0;
    var digits = Math.abs(n - Math.round(n)) > 1e-9 ? 2 : 0;
    var fixed = Math.abs(n).toFixed(digits);
    var parts = fixed.split('.');
    var body = groupDigits(parts[0]) + (parts[1] ? '.' + parts[1] : '');
    return (c ? c.symbol : '') + body + (n < 0 ? '' : '');
  }

  function formatPct(number) {
    var n = Number(number) || 0;
    var rounded = Math.round(n * 100) / 100;
    var text = Math.abs(rounded - Math.round(rounded)) < 1e-9 ? String(Math.round(rounded)) : rounded.toFixed(2);
    return text + '%';
  }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ------------------------------------------------------------- 계산 */
  function evaluate(input) {
    var src = input || {};
    var code = String(src.currency || DEFAULTS.currency).toUpperCase();
    var currency = currencyOf(code) || currencyOf(DEFAULTS.currency);
    var amount = nonNegative(src.amount);
    var rate = nonNegative(src.rate);
    var dccPct = nonNegative(src.dccPct);
    var brandPct = nonNegative(src.brandPct);
    var overseasPct = nonNegative(src.overseasPct);
    var spreadPct = nonNegative(src.spreadPct);
    var travelSpreadPct = nonNegative(src.travelSpreadPct);
    var travelFeePct = nonNegative(src.travelFeePct);
    var dccQuote = nonNegative(src.dccQuote);

    if (!currency || amount <= 0 || rate <= 0) {
      return {
        valid: false,
        reason: '결제 금액과 기준 환율을 0보다 크게 넣어 주세요.',
        currency: currency,
        amount: amount,
        rate: rate
      };
    }

    var baseKrw = amount * rate;

    /* ① 일반 신용카드 현지통화 결제 */
    var localConverted = baseKrw * (1 + spreadPct / 100);
    var localSpreadKrw = baseKrw * spreadPct / 100;
    var localBrandKrw = localConverted * brandPct / 100;
    var localOverseasKrw = localConverted * overseasPct / 100;
    var localTotal = localConverted + localBrandKrw + localOverseasKrw;

    /* ② 일반 신용카드 DCC 원화결제 */
    var quoteUsed = dccQuote > 0;
    var dccConverted = baseKrw * (1 + dccPct / 100);
    var dccFeeKrw = baseKrw * dccPct / 100;
    var dccOverseasKrw = dccConverted * overseasPct / 100;
    var dccModeledTotal = dccConverted + dccOverseasKrw;
    var dccTotal = quoteUsed ? dccQuote : dccModeledTotal;

    /* ③ 트래블카드·체크카드 외화결제 */
    var travelConverted = baseKrw * (1 + travelSpreadPct / 100);
    var travelSpreadKrw = baseKrw * travelSpreadPct / 100;
    var travelFeeKrw = travelConverted * travelFeePct / 100;
    var travelTotal = travelConverted + travelFeeKrw;

    function lossOf(total) {
      var loss = total - baseKrw;
      return {
        loss: loss,
        lossPct: baseKrw > 0 ? (loss / baseKrw) * 100 : 0
      };
    }

    var localLoss = lossOf(localTotal);
    var dccLoss = lossOf(dccTotal);
    var travelLoss = lossOf(travelTotal);

    var localBreakdown = [
      { label: '환전 스프레드 ' + formatPct(spreadPct), krw: localSpreadKrw },
      { label: '국제브랜드 수수료 ' + formatPct(brandPct), krw: localBrandKrw },
      { label: '해외이용수수료 ' + formatPct(overseasPct), krw: localOverseasKrw }
    ];

    var dccBreakdown;
    if (quoteUsed) {
      dccBreakdown = [
        { label: '단말기 제시 원화 금액', krw: dccQuote },
        { label: '기준 환율 금액과의 차이', krw: dccQuote - baseKrw }
      ];
    } else {
      dccBreakdown = [
        { label: 'DCC 수수료 ' + formatPct(dccPct), krw: dccFeeKrw },
        { label: '해외이용수수료 ' + formatPct(overseasPct), krw: dccOverseasKrw }
      ];
    }

    var travelBreakdown = [
      { label: '트래블카드 환전 스프레드 ' + formatPct(travelSpreadPct), krw: travelSpreadKrw }
    ];
    if (travelFeePct > 0) {
      travelBreakdown.push({ label: '트래블카드 해외이용수수료 ' + formatPct(travelFeePct), krw: travelFeeKrw });
    }

    var options = [
      {
        id: 'local', short: '현지통화 결제', label: '일반 신용카드 현지통화 결제',
        total: localTotal, loss: localLoss.loss, lossPct: localLoss.lossPct, breakdown: localBreakdown
      },
      {
        id: 'dcc', short: 'DCC 원화결제', label: '일반 신용카드 DCC 원화결제',
        total: dccTotal, loss: dccLoss.loss, lossPct: dccLoss.lossPct, breakdown: dccBreakdown,
        quoteUsed: quoteUsed
      },
      {
        id: 'travel', short: '트래블카드', label: '트래블카드·체크카드 외화결제',
        total: travelTotal, loss: travelLoss.loss, lossPct: travelLoss.lossPct, breakdown: travelBreakdown
      }
    ];

    /* 동률이면 트래블카드 → 현지통화 → DCC 순으로 고릅니다. */
    var priority = ['travel', 'local', 'dcc'];
    var best = options[2];
    for (var i = 0; i < priority.length; i++) {
      for (var j = 0; j < options.length; j++) {
        if (options[j].id === priority[i]) {
          if (options[j].total < best.total - 1e-9 || (i === 0)) best = options[j];
          break;
        }
      }
    }

    var dccVsLocal = dccTotal - localTotal;
    var dccVsLocalPct = localTotal > 0 ? (dccVsLocal / localTotal) * 100 : 0;
    var dccVsTravel = dccTotal - travelTotal;
    var localVsTravel = localTotal - travelTotal;

    return {
      valid: true,
      updated: UPDATED,
      currency: currency,
      amount: amount,
      rate: rate,
      baseKrw: baseKrw,
      fees: {
        dccPct: dccPct,
        brandPct: brandPct,
        overseasPct: overseasPct,
        spreadPct: spreadPct,
        travelSpreadPct: travelSpreadPct,
        travelFeePct: travelFeePct
      },
      quoteUsed: quoteUsed,
      dccQuote: dccQuote,
      options: options,
      local: options[0],
      dcc: options[1],
      travel: options[2],
      bestId: best.id,
      bestLabel: best.short,
      dccVsLocal: dccVsLocal,
      dccVsLocalPct: dccVsLocalPct,
      dccVsTravel: dccVsTravel,
      localVsTravel: localVsTravel
    };
  }

  /* ------------------------------------------------------------- 요약·HTML */
  function summaryText(result) {
    if (!result || !result.valid) return '에어픽 DCC 비교 — 입력값을 확인해 주세요.';
    var cur = result.currency;
    var lines = [];
    lines.push('[에어픽] 해외 카드 결제 DCC vs 현지통화 vs 트래블카드 비교');
    lines.push('결제: ' + formatForeign(result.amount, cur.code) + ' · 기준 환율 ' + formatRate(cur.code, result.rate) +
      ' (기준 ' + formatKrw(result.baseKrw) + ')');
    var order = [result.local, result.dcc, result.travel];
    for (var i = 0; i < order.length; i++) {
      var o = order[i];
      lines.push('· ' + o.label + ': ' + formatKrw(o.total) +
        ' (손실 ' + formatKrw(o.loss) + ' · ' + formatPct(o.lossPct) + ')' +
        (o.id === result.bestId ? ' ← 가장 유리' : ''));
    }
    if (result.dccVsLocal > 0) {
      lines.push('→ DCC 원화결제는 현지통화 결제보다 ' + formatKrw(result.dccVsLocal) +
        ' (' + formatPct(result.dccVsLocalPct) + ') 더 비쌉니다.');
    } else if (result.dccVsLocal < 0) {
      lines.push('→ 입력한 DCC 원화 금액은 현지통화 결제보다 ' + formatKrw(Math.abs(result.dccVsLocal)) + ' 저렴합니다.');
    } else {
      lines.push('→ DCC 원화결제와 현지통화 결제의 청구액이 같습니다.');
    }
    if (result.quoteUsed) lines.push('※ 단말기에 찍힌 원화 금액(' + formatKrw(result.dccQuote) + ')을 그대로 DCC 청구액으로 계산했습니다.');
    lines.push('기준일 ' + UPDATED + ' · 참고용 추정 · 에어픽');
    return lines.join('\n');
  }

  function optionHTML(o, result) {
    var isBest = o.id === result.bestId;
    var cls = 'dcc__opt' + (isBest ? ' dcc__opt--best' : '') + (o.id === 'dcc' && result.dccVsLocal > 0 ? ' dcc__opt--warn' : '');
    var pill = isBest
      ? '<span class="dcc__pill dcc__pill--best">최저</span>'
      : (o.id === 'dcc' && result.dccVsLocal > 0 ? '<span class="dcc__pill dcc__pill--warn">수수료 주의</span>' : '');
    var lines = '';
    for (var i = 0; i < o.breakdown.length; i++) {
      var b = o.breakdown[i];
      var amount = b.krw < 0 ? '- ' + formatKrw(Math.abs(b.krw)) : formatKrw(b.krw);
      lines += '<li><span>' + esc(b.label) + '</span><strong>' + amount + '</strong></li>';
    }
    return '<li class="' + cls + '">' +
      '<div class="dcc__opt-head"><strong>' + esc(o.label) + '</strong>' + pill + '</div>' +
      '<p class="dcc__opt-total">' + formatKrw(o.total) +
        ' <em>손실 ' + formatKrw(o.loss) + ' · ' + formatPct(o.lossPct) + '</em></p>' +
      '<ul class="dcc__lines">' + lines + '</ul>' +
      '</li>';
  }

  function resultHTML(result) {
    if (!result || !result.valid) {
      var reason = (result && result.reason) || '결제 금액과 기준 환율을 0보다 크게 넣어 주세요.';
      return '<div class="dcc__top dcc__top--empty">' +
        '<span class="dcc__badge dcc__badge--none">입력 확인</span>' +
        '<p class="dcc__headline">' + esc(reason) + '</p>' +
        '</div>';
    }
    var cur = result.currency;
    var dccMore = result.dccVsLocal > 0;
    var badgeText = '가장 유리: ' + result.bestLabel;
    var headline;
    if (dccMore) {
      headline = 'DCC로 원화결제하면 현지통화 결제보다 ' + formatKrw(result.dccVsLocal) +
        ' (' + formatPct(result.dccVsLocalPct) + ') 더 냅니다.';
    } else if (result.dccVsLocal < 0) {
      headline = '단말기에 찍힌 원화 금액은 현지통화 결제보다 ' + formatKrw(Math.abs(result.dccVsLocal)) + ' 저렴합니다.';
    } else {
      headline = 'DCC 원화결제와 현지통화 결제의 청구액이 같습니다.';
    }
    var desc = formatForeign(result.amount, cur.code) + ' × ' + formatRate(cur.code, result.rate) +
      ' = ' + formatKrw(result.baseKrw) + '. 아래 금액은 수수료까지 더한 실제 청구 예상액입니다.' +
      (result.quoteUsed ? ' DCC는 단말기에 찍힌 원화 금액(' + formatKrw(result.dccQuote) + ')을 그대로 썼습니다.' : '');

    var html = '<div class="dcc__top ' + (dccMore ? 'dcc__top--warn' : 'dcc__top--ok') + '">' +
      '<span class="dcc__badge ' + (dccMore ? 'dcc__badge--ok' : 'dcc__badge--ok') + '">' + esc(badgeText) + '</span>' +
      '<p class="dcc__headline">' + esc(headline) + '</p>' +
      '<p class="dcc__desc">' + esc(desc) + '</p>' +
      '<ul class="dcc__numbers">' +
        '<li><span>기준 환율 금액</span><strong>' + formatKrw(result.baseKrw) + '</strong><em>손실 0원 기준</em></li>' +
        '<li><span>가장 유리한 결제</span><strong>' + formatKrw(Math.min(result.local.total, result.dcc.total, result.travel.total)) +
          '</strong><em>' + esc(result.bestLabel) + '</em></li>' +
        '<li class="' + (dccMore ? 'dcc__num--bad' : '') + '"><span>DCC 원화결제</span><strong>' + formatKrw(result.dcc.total) +
          '</strong><em>손실 ' + formatKrw(result.dcc.loss) + ' (' + formatPct(result.dcc.lossPct) + ')</em></li>' +
        '<li class="' + (dccMore ? 'dcc__num--bad' : 'dcc__num--good') + '"><span>DCC − 현지통화</span><strong>' +
          formatSignedKrw(result.dccVsLocal) + '</strong><em>현지통화 결제 대비</em></li>' +
      '</ul>';

    html += '<p class="dcc__sub">결제 방식별 최종 청구액</p><ul class="dcc__options">' +
      optionHTML(result.local, result) + optionHTML(result.dcc, result) + optionHTML(result.travel, result) +
      '</ul>';

    html += '<ul class="dcc__flags">';
    if (dccMore) {
      html += '<li class="dcc__flag dcc__flag--warn"><strong>현지 통화(Local Currency)를 고르세요.</strong> 단말기에 원화(KRW) 금액이 먼저 뜨면 DCC입니다. 영수증에 현지통화와 원화 금액이 함께 찍혔다면 취소하고 다시 현지통화로 결제하세요.</li>';
    } else {
      html += '<li class="dcc__flag dcc__flag--ok">입력한 DCC 금액은 현지통화 결제보다 비싸지 않습니다. 다만 카드사 해외이용수수료가 따로 붙는지 청구서에서 확인하세요.</li>';
    }
    if (result.fees.dccPct < RULES.dccMinPct || result.fees.dccPct > RULES.dccMaxPct) {
      html += '<li class="dcc__flag dcc__flag--info">DCC 수수료율이 일반 범위(3~8%)를 벗어났습니다. 단말기 제시 금액을 직접 넣어 비교해 보세요.</li>';
    }
    html += '<li class="dcc__flag dcc__flag--info">카드사 앱·콜센터에서 <strong>해외원화결제(DCC) 차단 서비스</strong>를 신청해 두면 원화결제가 승인되지 않습니다. 해외 호텔·항공 예약 사이트도 한국어·원화로 열면 DCC가 기본 설정된 곳이 있습니다.</li>';
    html += '<li class="dcc__flag dcc__flag--info">실제 청구액은 카드사가 전표를 매입하는 날의 환율과 카드 상품별 수수료율에 따라 조금 달라집니다. 이 계산은 참고용 추정입니다.</li>';
    html += '</ul>';
    html += '<p class="dcc__foot">기준일 ' + UPDATED + ' · 기준 환율 ' + RULES.fxSource + ' · DCC 수수료 3~8%, 국제브랜드 수수료 1~1.4%, 해외이용수수료 0.18~0.3% 범위를 기본값으로 반영했습니다.</p>';
    html += '</div>';
    return html;
  }

  /* ------------------------------------------------------------- 화면 연결 */
  var state = {
    currency: DEFAULTS.currency,
    amount: DEFAULTS.amount,
    dccPct: DEFAULTS.dccPct,
    brandPct: DEFAULTS.brandPct,
    overseasPct: DEFAULTS.overseasPct,
    spreadPct: DEFAULTS.spreadPct,
    travelSpreadPct: DEFAULTS.travelSpreadPct,
    travelFeePct: DEFAULTS.travelFeePct,
    dccQuote: ''
  };

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }

  function liveRate(code) {
    try {
      var ui = g.FxUI;
      if (ui && ui.state && ui.state.rates && ui.state.rates.krw) {
        var v = Number(ui.state.rates.krw[code]);
        if (isFinite(v) && v > 0) return v;
      }
    } catch (e) { /* 내장 값으로 */ }
    return defaultRate(code);
  }

  function currentInput() {
    return {
      currency: state.currency,
      amount: state.amount,
      rate: state.rate !== undefined ? state.rate : liveRate(state.currency),
      dccPct: state.dccPct,
      brandPct: state.brandPct,
      overseasPct: state.overseasPct,
      spreadPct: state.spreadPct,
      travelSpreadPct: state.travelSpreadPct,
      travelFeePct: state.travelFeePct,
      dccQuote: state.dccQuote
    };
  }

  function currentResult() { return evaluate(currentInput()); }

  function setStatus(message) {
    var st = el('dcc-copy-status');
    if (st) st.textContent = message || '';
  }

  function rateSource() {
    var date = RULES.fxDate;
    var src = RULES.fxSource;
    try {
      var st = g.FxUI && g.FxUI.state && g.FxUI.state.rates;
      if (st && st.date && st.date !== RULES.fxDate) {
        date = st.date;
        src = 'open.er-api.com ' + st.date + ' 시장 환율';
      }
    } catch (e) { /* 내장 기준값 유지 */ }
    return { date: date, label: src };
  }

  function updateRateHint() {
    var hint = el('dcc-rate-hint');
    if (!hint) return;
    var rate = Number(state.rate) || 0;
    var cur = currencyOf(state.currency) || currencyOf(DEFAULTS.currency);
    var source = rateSource();
    hint.textContent = formatRate(cur.code, rate) + ' · 기준일 ' + source.date +
      ' (' + source.label + '). 카드사 고시 환율이나 결제일 환율로 바꿔 넣어도 됩니다.';
    var unit = el('dcc-amount-unit');
    if (unit) unit.textContent = cur.unitLabel;
  }

  function applyStateToDom() {
    var map = {
      'dcc-amount': state.amount,
      'dcc-currency': state.currency,
      'dcc-rate': state.rate,
      'dcc-fee-dcc': state.dccPct,
      'dcc-fee-brand': state.brandPct,
      'dcc-fee-overseas': state.overseasPct,
      'dcc-spread': state.spreadPct,
      'dcc-travel-spread': state.travelSpreadPct,
      'dcc-travel-fee': state.travelFeePct,
      'dcc-quote': state.dccQuote
    };
    Object.keys(map).forEach(function (id) {
      var node = el(id);
      if (node) node.value = map[id] === null || map[id] === undefined ? '' : String(map[id]);
    });
  }

  function update() {
    var result = currentResult();
    var box = el('dcc-result');
    if (box) box.innerHTML = resultHTML(result);
    updateRateHint();
    var quick = el('dcc-fee-quick');
    if (quick) {
      var btns = quick.querySelectorAll('[data-dcc-fee]');
      for (var i = 0; i < btns.length; i++) {
        var on = String(Math.round(Number(state.dccPct) * 100) / 100) === btns[i].getAttribute('data-dcc-fee');
        btns[i].classList.toggle('is-active', on);
      }
    }
    var presets = el('dcc-presets');
    if (presets) {
      var pbtns = presets.querySelectorAll('[data-dcc-preset]');
      for (var j = 0; j < pbtns.length; j++) {
        var p = findPreset(pbtns[j].getAttribute('data-dcc-preset'));
        var active = !!p && p.currency === state.currency && Number(state.amount) === Number(p.amount);
        pbtns[j].classList.toggle('is-active', active);
      }
    }
  }

  function findPreset(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  function selectCurrency(code, keepAmount) {
    var cur = currencyOf(code) || currencyOf(DEFAULTS.currency);
    state.currency = cur.code;
    state.rate = liveRate(cur.code);
    if (!keepAmount) state.amount = cur.sampleAmount;
    var sel = el('dcc-currency');
    if (sel) sel.value = cur.code;
    var amount = el('dcc-amount');
    if (amount && !keepAmount) amount.value = String(state.amount);
    var rate = el('dcc-rate');
    if (rate) rate.value = String(state.rate);
  }

  function resetAll() {
    var cur = currencyOf(DEFAULTS.currency);
    state.currency = cur.code;
    state.amount = DEFAULTS.amount;
    state.dccPct = DEFAULTS.dccPct;
    state.brandPct = DEFAULTS.brandPct;
    state.overseasPct = DEFAULTS.overseasPct;
    state.spreadPct = DEFAULTS.spreadPct;
    state.travelSpreadPct = DEFAULTS.travelSpreadPct;
    state.travelFeePct = DEFAULTS.travelFeePct;
    state.dccQuote = '';
    state.rate = liveRate(cur.code);
    setStatus('');
    applyStateToDom();
    var quote = el('dcc-quote');
    if (quote) quote.value = '';
    update();
  }

  function copySummary() {
    var text = summaryText(currentResult());
    function done(ok) {
      setStatus(ok ? '비교 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(currentResult());
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 비교 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 DCC vs 현지통화·트래블카드 결제 비교', text: text }, done);
    } else {
      copySummary();
    }
  }

  function buildCurrencySelect() {
    var sel = el('dcc-currency');
    if (!sel) return;
    if (!sel.options.length) {
      sel.innerHTML = CURRENCIES.map(function (c) {
        return '<option value="' + c.code + '">' + c.label + ' (' + c.code + ')</option>';
      }).join('');
    }
    sel.value = state.currency;
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('dcc-form')) return;

    state.currency = DEFAULTS.currency;
    state.rate = liveRate(state.currency);
    buildCurrencySelect();
    applyStateToDom();

    var sel = el('dcc-currency');
    if (sel) {
      sel.addEventListener('change', function () {
        setStatus('');
        selectCurrency(sel.value, false);
        update();
      });
    }

    function bindNumber(id, key) {
      var input = el(id);
      if (!input) return;
      function sync() {
        var v = input.value;
        state[key] = (key === 'dccQuote') ? v : v;
        setStatus('');
        update();
      }
      input.addEventListener('input', sync);
      input.addEventListener('change', sync);
    }
    bindNumber('dcc-amount', 'amount');
    bindNumber('dcc-rate', 'rate');
    bindNumber('dcc-quote', 'dccQuote');
    bindNumber('dcc-fee-dcc', 'dccPct');
    bindNumber('dcc-fee-brand', 'brandPct');
    bindNumber('dcc-fee-overseas', 'overseasPct');
    bindNumber('dcc-spread', 'spreadPct');
    bindNumber('dcc-travel-spread', 'travelSpreadPct');
    bindNumber('dcc-travel-fee', 'travelFeePct');

    var presets = el('dcc-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-dcc-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var p = findPreset(t.getAttribute('data-dcc-preset'));
        if (!p) return;
        selectCurrency(p.currency, true);
        state.amount = p.amount;
        var amount = el('dcc-amount');
        if (amount) amount.value = String(p.amount);
        state.dccQuote = '';
        var quote = el('dcc-quote');
        if (quote) quote.value = '';
        setStatus('');
        update();
      });
    }

    var feeQuick = el('dcc-fee-quick');
    if (feeQuick) {
      feeQuick.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== feeQuick && !(t.getAttribute && t.getAttribute('data-dcc-fee'))) t = t.parentNode;
        if (!t || t === feeQuick || !t.getAttribute) return;
        var v = t.getAttribute('data-dcc-fee');
        if (v === null || v === '') return;
        state.dccPct = v;
        var input = el('dcc-fee-dcc');
        if (input) input.value = v;
        setStatus('');
        update();
      });
    }

    var form = el('dcc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('dcc-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('dcc-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('dcc-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    update();
  }

  var api = {
    UPDATED: UPDATED,
    RULES: RULES,
    CURRENCIES: CURRENCIES,
    PRESETS: PRESETS,
    DEFAULTS: DEFAULTS,
    currencyOf: currencyOf,
    defaultRate: defaultRate,
    formatKrw: formatKrw,
    formatPct: formatPct,
    formatRate: formatRate,
    formatForeign: formatForeign,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.DccCardCompare = api;
  g.DccCardCompareUI = {
    init: init,
    render: update,
    state: state,
    currentInput: currentInput,
    currentResult: currentResult,
    copySummary: copySummary,
    shareSummary: shareSummary,
    resetAll: resetAll
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
