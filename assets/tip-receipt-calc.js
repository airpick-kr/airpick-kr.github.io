/* =========================================================================
   에어픽(AirPick) · 해외 식당·카페 영수증 계산기 (팁·세금·서비스차지·N인 분담·원화 환산)
   -------------------------------------------------------------------------
   · 순수 계산 로직(TipReceiptCalc)과 화면 연결(TipReceiptCalcUI)을 나눕니다.
     계산은 tests/tip-receipt-calc.test.js 에서 검증합니다.
   · 국가별 기본값은 국가별 전압·어댑터·팁 가이드(#local-guide, 2026-12-20)의 팁 문화를
     그대로 잇고, 부가세는 표준 세율(VAT·GST·판매세) 참고값을 넣었습니다. 음식점에는
     낮은 세율이 적용되거나(예: 프랑스·이탈리아 음식 10%) 면세가 붙기도 하므로, 영수증에
     적힌 실제 세율·서비스차지로 바꿔 넣는 것이 가장 정확합니다.
   · 팁은 세전 음식 금액(subtotal) 기준으로 계산합니다(미국·캐나다 표준, 퀘벡은 2025-05-07
     부터 계산대가 세전 기준으로 안내).
   · 서비스차지(service charge)와 봉사료(service compris)가 이미 계산서에 들어 있으면
     "봉사료 포함"을 켜고, 그 위에 팁을 또 더하지 않도록 팁을 0으로 두세요.
   · 싱가포르 "+ +" 메뉴 가격은 서비스차지 10%와 GST 9%가 별도이고 GST는 서비스차지에도
     붙습니다(taxOnService). 계산에 반영합니다.
   · 환율은 assets/fx.js 의 실시간 환율(open.er-api.com) 또는 내장 기준 환율(2026-12-17)을 씁니다.
   · 기준일 2026-12-22. 국가별 팁·세금 관행은 참고값이며 영수증에 적힌 금액이 우선입니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-22';

  var FALLBACK_RATES = {
    JPY: 8.3491, USD: 1353.18, EUR: 1449.28, GBP: 1727.12, TWD: 40.93,
    VND: 0.052, THB: 39.83, SGD: 1038.42, AUD: 865.80
  };

  var CURRENCY = {
    JPY: { symbol: '¥', digits: 0, name: '일본 엔' },
    USD: { symbol: '$', digits: 2, name: '미국 달러' },
    EUR: { symbol: '€', digits: 2, name: '유로' },
    GBP: { symbol: '£', digits: 2, name: '영국 파운드' },
    TWD: { symbol: 'NT$', digits: 0, name: '대만 달러' },
    VND: { symbol: '₫', digits: 0, name: '베트남 동' },
    THB: { symbol: '฿', digits: 2, name: '태국 바트' },
    SGD: { symbol: 'S$', digits: 2, name: '싱가포르 달러' },
    AUD: { symbol: 'A$', digits: 2, name: '호주 달러' }
  };

  /* 표준 부가세율 참고값 / 팁 문화는 #local-guide(2026-12-20)와 같음 */
  var COUNTRIES = [
    {
      id: 'japan', name: '일본', currency: 'JPY',
      taxPct: 10, taxIncluded: true, servicePct: 0, serviceIncluded: true, tipPct: 0, taxOnService: false,
      tipRange: '없음 — 주면 거절당할 수 있음',
      taxNote: '소비세 10% 메뉴 가격 포함(테이크아웃 8%).',
      tipNote: '식당·택시·호텔 모두 팁이 원칙적으로 없습니다. 이자카야 좌석료(お通し 300~500엔)와 고급 식당 서비스료 10%는 매장 요금이지 팁이 아닙니다.'
    },
    {
      id: 'usa', name: '미국', currency: 'USD',
      taxPct: 8.5, taxIncluded: false, servicePct: 0, serviceIncluded: false, tipPct: 18, taxOnService: false,
      tipRange: '15~20% (세전 기준)',
      taxNote: '판매세는 주·도시마다 다릅니다(예: 뉴욕 ~8.9%, LA ~9.5%, 오리건 0%).',
      tipNote: '테이블 식당은 세전 금액의 15~20%(보통 18~20%)가 표준입니다. 6인 이상 큰 테이블은 자동 gratuity(18~20%)가 먼저 붙으니 영수증 하단의 gratuity·service charge를 꼭 확인하세요. 택시·우버 15~20%, 바 1잔에 1~2달러.'
    },
    {
      id: 'guam', name: '괌·사이판', currency: 'USD',
      taxPct: 4, taxIncluded: false, servicePct: 0, serviceIncluded: false, tipPct: 18, taxOnService: false,
      tipRange: '15~20% (세전 기준)',
      taxNote: '괌 판매세는 약 4% 수준으로 영수증에 별도로 붙습니다.',
      tipNote: '미국 본토와 같은 팁 문화입니다. 일부 식당은 서비스차지 10~15%를 먼저 붙이기도 하니, 포함 여부를 보고 이중 지불을 피하세요.'
    },
    {
      id: 'france', name: '프랑스', currency: 'EUR',
      taxPct: 20, taxIncluded: true, servicePct: 0, serviceIncluded: true, tipPct: 0, taxOnService: false,
      tipRange: '봉사료 포함 — 잔돈·5~10%는 선택',
      taxNote: '표준 부가세 20%(음식점 음식은 10% 적용 매장 많음) 메뉴 가격 포함.',
      tipNote: '법으로 봉사료(service compris, 약 15%)가 가격에 포함되어 있어 팁이 필수가 아닙니다. 마음에 들면 잔돈을 남기거나 5~10%를 두는 정도입니다.'
    },
    {
      id: 'italy', name: '이탈리아', currency: 'EUR',
      taxPct: 22, taxIncluded: true, servicePct: 0, serviceIncluded: true, tipPct: 0, taxOnService: false,
      tipRange: '팁 없음 관례 — 코페르토만 확인',
      taxNote: '표준 부가세 22%(음식점 음식 10%) 메뉴 가격 포함.',
      tipNote: '1인당 2~3유로의 coperto(자리·빵값)가 계산서에 붙는 곳이 많습니다. 코페르토는 팁이 아니며, 추가 팁은 서비스가 좋을 때 잔돈·5% 정도로 선택입니다.'
    },
    {
      id: 'uk', name: '영국', currency: 'GBP',
      taxPct: 20, taxIncluded: true, servicePct: 12.5, serviceIncluded: true, tipPct: 0, taxOnService: false,
      tipRange: '서비스차지 12.5% 포함 많음 — 없으면 10~15%',
      taxNote: '표준 부가세 20% 메뉴 가격 포함.',
      tipNote: '런던 등 도시 식당은 계산서에 discretionary service charge 12.5%를 먼저 붙이는 곳이 많습니다. 있으면 추가 팁은 필요 없고, 없으면 10~15%가 관례입니다. 2024-10-01부터 팁·서비스차지는 전액 직원에게 전달됩니다.'
    },
    {
      id: 'germany', name: '독일', currency: 'EUR',
      taxPct: 19, taxIncluded: true, servicePct: 0, serviceIncluded: true, tipPct: 5, taxOnService: false,
      tipRange: '5~10% (잔돈 올림)',
      taxNote: '표준 부가세 19% 메뉴 가격 포함(음식점은 낮은 세율 적용 시기 있음).',
      tipNote: '서비스가 좋으면 5~10%를 더하거나 잔돈을 올려 주는 것이 관례입니다. 카드보다 현금으로 낼 때 금액을 말해 팁을 더하는 방식을 씁니다.'
    },
    {
      id: 'taiwan', name: '대만', currency: 'TWD',
      taxPct: 5, taxIncluded: true, servicePct: 10, serviceIncluded: false, tipPct: 0, taxOnService: false,
      tipRange: '팁 문화 없음 — 봉사료 10%는 별도 식당 많음',
      taxNote: '영업세 5% 메뉴 가격 포함.',
      tipNote: '팁은 주지 않는 것이 보통이고, 중급 이상 식당은 봉사료 10%를 계산서에 따로 붙입니다. 계산서를 보고 봉사료가 빠져 있으면 10%를 더해 계산해 보세요.'
    },
    {
      id: 'vietnam', name: '베트남', currency: 'VND',
      taxPct: 8, taxIncluded: true, servicePct: 0, serviceIncluded: true, tipPct: 5, taxOnService: false,
      tipRange: '필수는 아니지만 환영 — 5~10%',
      taxNote: '부가세 표준 10%가 한시 8%로 적용 중이고 가격에 포함되어 있습니다.',
      tipNote: '현지 식당은 팁이 필수가 아니지만 관광지 식당에서는 5~10%를 환영합니다. 서비스차지 5%가 붙는 곳도 있으니 계산서를 확인하세요.'
    },
    {
      id: 'thailand', name: '태국', currency: 'THB',
      taxPct: 7, taxIncluded: true, servicePct: 0, serviceIncluded: true, tipPct: 0, taxOnService: false,
      tipRange: '필수 아님 — 잔돈·20~100바트',
      taxNote: '부가세 7% 메뉴 가격 포함.',
      tipNote: '팁은 필수가 아니고 잔돈을 남기거나 20~100바트 정도를 두는 관례입니다. 관광지·고급 식당은 서비스차지 10%가 먼저 붙기도 하니 계산서를 보고 추가 팁을 정하세요.'
    },
    {
      id: 'singapore', name: '싱가포르', currency: 'SGD',
      taxPct: 9, taxIncluded: false, servicePct: 10, serviceIncluded: false, tipPct: 0, taxOnService: true,
      tipRange: '팁 문화 없음 — 봉사료 10%·GST 9% 별도(++)',
      taxNote: 'GST 9%. 메뉴 가격이 세금 별도(++)인 곳이 많고, GST는 서비스차지에도 붙습니다.',
      tipNote: '메뉴에 "++"가 붙으면 서비스차지 10%와 GST 9%가 별도로 계산서에 더해집니다. 봉사료가 이미 있으므로 추가 팁은 하지 않는 것이 보통입니다.'
    },
    {
      id: 'australia', name: '호주', currency: 'AUD',
      taxPct: 10, taxIncluded: true, servicePct: 0, serviceIncluded: true, tipPct: 0, taxOnService: false,
      tipRange: '팁 없음 관례 — 10%는 선택',
      taxNote: 'GST 10% 메뉴 가격 포함.',
      tipNote: '대부분 매장은 팁을 기대하지 않습니다. 고급 식당에서 서비스가 좋았다면 10% 정도를 선택적으로 남기는 정도이고, 카드 결제 시 카드 할증료(1~2%)를 따로 붙이는 곳이 있습니다.'
    }
  ];

  var TIP_CHIPS = [0, 5, 10, 15, 18, 20];

  var DEFAULTS = {
    country: 'usa', amount: 100, tipPct: 18, taxPct: 8.5, servicePct: 0,
    taxIncluded: false, serviceIncluded: false, people: 1
  };

  var PRESETS = [
    { id: 'us-dinner', label: '미국 $100 저녁 · 18%', country: 'usa', amount: 100, tipPct: 18, people: 1 },
    { id: 'us-group', label: '미국 $240 · 4명 · 20%', country: 'usa', amount: 240, tipPct: 20, people: 4 },
    { id: 'japan', label: '일본 ¥8,000 · 팁 없음', country: 'japan', amount: 8000, tipPct: 0, people: 1 },
    { id: 'uk-service', label: '영국 £90 · 서비스차지 12.5% 포함', country: 'uk', amount: 90, tipPct: 0, people: 1 },
    { id: 'singapore', label: '싱가포르 S$100 · ++', country: 'singapore', amount: 100, tipPct: 0, people: 1 }
  ];

  /* ------------------------------------------------------------- 기본 도구 */
  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원%]/g, '');
    if (!text) return 0;
    var n = parseFloat(text);
    return isFinite(n) ? n : 0;
  }

  function clampNumber(value, min, max, fallback) {
    var n = toNumber(value);
    if (!isFinite(n)) n = fallback;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function clampInt(value, min, max, fallback) {
    var n = Math.round(toNumber(value));
    if (!isFinite(n)) n = fallback;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function groupDigits(text) {
    return String(text).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatNumber(n) {
    var v = Number(n) || 0;
    var neg = v < 0;
    var abs = Math.abs(v);
    var rounded = Math.round(abs * 100) / 100;
    var fixed = (Math.abs(rounded - Math.round(rounded)) < 0.005) ? groupDigits(Math.round(rounded)) : groupDigits(rounded.toFixed(2));
    return (neg ? '-' : '') + fixed;
  }

  function formatKrw(n) {
    return groupDigits(Math.round(Number(n) || 0)) + '원';
  }

  function roundTo(value, digits) {
    var f = Math.pow(10, digits === 0 ? 0 : (digits || 2));
    return Math.round((Number(value) || 0) * f) / f;
  }

  function formatMoney(code, amount) {
    var info = CURRENCY[code] || { symbol: code + ' ', digits: 2 };
    var digits = info.digits;
    var rounded = roundTo(amount, digits);
    var neg = rounded < 0;
    var fixed = Math.abs(rounded).toFixed(digits);
    var parts = fixed.split('.');
    return (neg ? '-' : '') + info.symbol + groupDigits(parts[0]) + (parts[1] ? '.' + parts[1] : '');
  }

  function esc(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function findCountry(id) {
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].id === id) return COUNTRIES[i];
    return null;
  }

  function krwPerUnit(code, rates) {
    var key = String(code || '').toUpperCase();
    var table = null;
    if (rates && rates.krw) table = rates.krw;
    else if (rates) table = rates;
    else if (g.Fx && g.Fx.FALLBACK && g.Fx.FALLBACK.krw) table = g.Fx.FALLBACK.krw;
    var value = table ? Number(table[key]) : 0;
    if (!(isFinite(value) && value > 0)) value = Number(FALLBACK_RATES[key]) || 0;
    return value;
  }

  function currencyLabel(code) {
    var info = CURRENCY[code];
    return info ? info.symbol + ' (' + info.name + ')' : code;
  }

  /* ---------------------------------------------------------------- 평가 */
  function evaluate(input) {
    var o = input || {};
    var country = findCountry(o.country) || COUNTRIES[0];
    var currency = country.currency;
    var amount = toNumber(o.amount);
    if (!(amount > 0)) {
      return { valid: false, reason: '영수증에 적힌 금액을 입력해 주세요.' };
    }

    var taxPct = clampNumber(o.taxPct === undefined ? country.taxPct : o.taxPct, 0, 100, 0);
    var servicePct = clampNumber(o.servicePct === undefined ? country.servicePct : o.servicePct, 0, 100, 0);
    var tipPct = clampNumber(o.tipPct === undefined ? country.tipPct : o.tipPct, 0, 100, 0);
    var people = clampInt(o.people === undefined ? 1 : o.people, 1, 20, 1);
    var taxIncluded = o.taxIncluded === undefined ? !!country.taxIncluded : !!o.taxIncluded;
    var serviceIncluded = o.serviceIncluded === undefined ? !!country.serviceIncluded : !!o.serviceIncluded;
    var taxOnService = o.taxOnService === undefined ? !!country.taxOnService : !!o.taxOnService;

    var s = servicePct / 100;
    var t = taxPct / 100;

    /* 입력 금액이 세금·봉사료를 포함하는지에 따라 세전 음식 금액(subtotal)을 되돌린다 */
    var subtotal = amount;
    if (taxIncluded && serviceIncluded) {
      var d = 1 + s + t * (1 + (taxOnService ? s : 0));
      subtotal = amount / d;
    } else if (taxIncluded) {
      subtotal = amount / (1 + t);
    } else if (serviceIncluded) {
      subtotal = amount / (1 + s);
    }

    var service = subtotal * s;
    var tax = (subtotal + (taxOnService ? service : 0)) * t;
    var tip = subtotal * tipPct / 100;
    var total = subtotal + service + tax + tip;
    var perPerson = total / people;
    var perPersonCash = Math.ceil(perPerson - 1e-9);
    var rate = krwPerUnit(currency, o.rates);
    var totalKrw = total * rate;
    var tipKrw = tip * rate;
    var perPersonKrw = perPerson * rate;
    var subtotalKrw = subtotal * rate;

    var flags = [];
    if (tipPct === 0) {
      flags.push({ tone: 'info', text: country.name + ': ' + country.tipRange + '. ' + country.tipNote });
    } else if (tipPct >= 25) {
      flags.push({ tone: 'warn', text: '팁 ' + tipPct + '%는 미국에서도 높은 편입니다(표준 15~20%). 자동 gratuity가 이미 포함됐는지 먼저 확인하세요.' });
    }
    if (servicePct >= 15 && !serviceIncluded) {
      flags.push({ tone: 'warn', text: '서비스차지 ' + servicePct + '%가 따로 붙습니다. 계산서에 이미 포함된 항목인지 확인하고, 포함됐다면 "봉사료 포함"을 켜고 팁을 0으로 두세요.' });
    }
    if (taxOnService) {
      flags.push({ tone: 'info', text: '싱가포르는 서비스차지에도 GST 9%가 붙습니다(계산에 반영). 메뉴에 "++" 표시가 있으면 서비스차지 10%·GST 모두 별도입니다.' });
    }
    if (!taxIncluded && taxPct > 0) {
      flags.push({ tone: 'info', text: '세금 ' + taxPct + '%는 입력 금액에 별도로 더해집니다(미국·캐나다·싱가포르 방식). 메뉴 가격만 보고 계산서 총액이 더 나올 수 있습니다.' });
    }
    if (people >= 6 && country.id === 'usa') {
      flags.push({ tone: 'warn', text: '미국은 6인 이상 큰 테이블에 자동 gratuity(18~20%)가 먼저 붙는 곳이 많습니다. 영수증의 gratuity·service charge를 확인하고 중복으로 내지 마세요.' });
    }

    return {
      valid: true,
      country: country.id,
      countryName: country.name,
      currency: currency,
      symbol: (CURRENCY[currency] || {}).symbol || '',
      amount: amount,
      subtotal: subtotal,
      service: service,
      tax: tax,
      tip: tip,
      total: total,
      people: people,
      perPerson: perPerson,
      perPersonCash: perPersonCash,
      taxPct: taxPct,
      servicePct: servicePct,
      tipPct: tipPct,
      taxIncluded: taxIncluded,
      serviceIncluded: serviceIncluded,
      taxOnService: taxOnService,
      rate: rate,
      subtotalKrw: subtotalKrw,
      tipKrw: tipKrw,
      totalKrw: totalKrw,
      perPersonKrw: perPersonKrw,
      tipRange: country.tipRange,
      tipNote: country.tipNote,
      taxNote: country.taxNote,
      flags: flags
    };
  }

  /* ------------------------------------------------------------ 요약 문구 */
  function summaryText(r) {
    if (!r || !r.valid) return '에어픽 해외 영수증 계산 — ' + ((r && r.reason) || '입력값을 확인해 주세요.');
    var cur = r.currency;
    var lines = [];
    lines.push('[에어픽] 해외 식당·카페 영수증 계산 · ' + r.countryName);
    lines.push('총 결제액 ' + formatMoney(cur, r.total) + ' (' + formatKrw(r.totalKrw) + ')');
    lines.push('세전 ' + formatMoney(cur, r.subtotal) + ' + 세금 ' + r.taxPct + '% ' + formatMoney(cur, r.tax) +
      ' + 서비스차지 ' + r.servicePct + '% ' + formatMoney(cur, r.service) +
      ' + 팁 ' + r.tipPct + '% ' + formatMoney(cur, r.tip));
    if (r.people > 1) {
      lines.push(r.people + '명 분담 → 1인당 ' + formatMoney(cur, r.perPerson) + ' (' + formatKrw(r.perPersonKrw) + ') · 현금이면 ' + formatMoney(cur, r.perPersonCash));
    }
    lines.push('환율 1 ' + cur + ' = ' + formatNumber(Math.round(r.rate * 100) / 100) + '원 기준 참고값');
    lines.push('기준일 ' + UPDATED + ' · 참고용 · 에어픽');
    return lines.join('\n');
  }

  /* -------------------------------------------------------------- 결과 HTML */
  function resultHTML(r) {
    if (!r || !r.valid) {
      var reason = (r && r.reason) || '입력값을 확인해 주세요.';
      return '<div class="trc__top trc__top--empty">' +
        '<span class="trc__badge trc__badge--none">입력 확인</span>' +
        '<p class="trc__headline">' + esc(reason) + '</p>' +
        '</div>';
    }
    var cur = r.currency;
    var tone = r.people > 1 ? 'mid' : 'ok';
    var html = '<div class="trc__top trc__top--' + tone + '">' +
      '<span class="trc__badge trc__badge--' + tone + '">' + esc(r.countryName) + ' · ' + esc(r.people) + '명 기준</span>' +
      '<p class="trc__headline">최종 결제액 ' + esc(formatMoney(cur, r.total)) + ' · ' + esc(formatKrw(r.totalKrw)) + '</p>' +
      '<p class="trc__desc">세전 ' + esc(formatMoney(cur, r.subtotal)) + ' · 세금 ' + esc(r.taxPct) + '% · 서비스차지 ' + esc(r.servicePct) + '% · 팁 ' + esc(r.tipPct) + '% (세전 기준)</p>' +
      '<ul class="trc__numbers">' +
        '<li><span>1인당 결제액</span><strong>' + esc(formatMoney(cur, r.perPerson)) + '</strong><em>' + esc(r.people) + '명 · ≈ ' + esc(formatKrw(r.perPersonKrw)) + '</em></li>' +
        '<li><span>팁 (' + esc(r.tipPct) + '%)</span><strong>' + esc(formatMoney(cur, r.tip)) + '</strong><em>≈ ' + esc(formatKrw(r.tipKrw)) + ' · 세전 기준</em></li>' +
        '<li><span>세금 (' + esc(r.taxPct) + '%)</span><strong>' + esc(formatMoney(cur, r.tax)) + '</strong><em>' + (r.taxIncluded ? '금액에 포함' : '별도 추가') + '</em></li>' +
        '<li><span>서비스차지 (' + esc(r.servicePct) + '%)</span><strong>' + esc(formatMoney(cur, r.service)) + '</strong><em>' + (r.serviceIncluded ? '금액에 포함' : '별도 추가') + '</em></li>' +
      '</ul>' +
      (r.people > 1 ? '<p class="trc__desc">현금으로 낼 때 — 1인당 ' + esc(formatMoney(cur, r.perPersonCash)) + ' (' + esc(formatMoney(cur, r.perPersonCash * r.people)) + '·단위 올림) · 카드 결제면 계산서의 1인당 금액 그대로.</p>' : '') +
      '<p class="trc__sub">청구서 내역</p>' +
      '<ul class="trc__lines">' +
        '<li><span>세전 음식 금액</span><strong>' + esc(formatMoney(cur, r.subtotal)) + '</strong></li>' +
        '<li><span>서비스차지 ' + esc(r.servicePct) + '%</span><strong>' + esc(formatMoney(cur, r.service)) + '</strong></li>' +
        '<li><span>세금 ' + esc(r.taxPct) + '%' + (r.taxOnService ? ' (서비스차지 포함)' : '') + '</span><strong>' + esc(formatMoney(cur, r.tax)) + '</strong></li>' +
        '<li><span>팁 ' + esc(r.tipPct) + '% (세전 기준)</span><strong>' + esc(formatMoney(cur, r.tip)) + '</strong></li>' +
        '<li class="trc__lines-total"><span>최종 결제액</span><strong>' + esc(formatMoney(cur, r.total)) + '</strong></li>' +
      '</ul>' +
      '<p class="trc__sub">원화 환산 (참고)</p>' +
      '<ul class="trc__lines">' +
        '<li><span>총 결제액</span><strong>' + esc(formatKrw(r.totalKrw)) + '</strong></li>' +
        '<li><span>1인당</span><strong>' + esc(formatKrw(r.perPersonKrw)) + '</strong></li>' +
        '<li><span>팁</span><strong>' + esc(formatKrw(r.tipKrw)) + '</strong></li>' +
        '<li><span>적용 환율</span><strong>1 ' + esc(cur) + ' = ' + esc(formatNumber(Math.round(r.rate * 100) / 100)) + '원</strong></li>' +
      '</ul>' +
      '<p class="trc__sub">' + esc(r.countryName) + ' 팁·세금 안내</p>' +
      '<ul class="trc__tips">' +
        '<li><strong>팁 기준</strong> ' + esc(r.tipRange) + '</li>' +
        '<li><strong>팁 문화</strong> ' + esc(r.tipNote) + '</li>' +
        '<li><strong>세금</strong> ' + esc(r.taxNote) + '</li>' +
      '</ul>';

    if (r.flags.length) {
      html += '<ul class="trc__flags">' +
        r.flags.map(function (f) {
          return '<li class="trc__flag trc__flag--' + esc(f.tone) + '">' + esc(f.text) + '</li>';
        }).join('') +
        '</ul>';
    }

    html += '<p class="trc__foot">기준일 ' + UPDATED + ' · 국가별 팁 관행은 참고값이며 영수증에 적힌 금액·세율·봉사료가 우선입니다. 카드로 결제하면 DCC(원화결제)를 거절하고 현지통화로 선택하세요. 환율은 open.er-api.com 하루 1회 갱신(실패 시 2026-12-17 기준값)입니다. 다른 나라 전압·팁 안내는 <a href="travel.html#local-guide">18번 국가별 가이드</a>에서 볼 수 있습니다.</p>';
    return html;
  }

  /* ============================================================ 화면 연결 */
  var uiState = {
    country: DEFAULTS.country,
    amount: DEFAULTS.amount,
    tipPct: DEFAULTS.tipPct,
    taxPct: DEFAULTS.taxPct,
    servicePct: DEFAULTS.servicePct,
    taxIncluded: DEFAULTS.taxIncluded,
    serviceIncluded: DEFAULTS.serviceIncluded,
    people: DEFAULTS.people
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

  function renderCountryOptions() {
    var sel = el('trc-country');
    if (!sel) return;
    if (!sel.options || !sel.options.length) {
      sel.innerHTML = COUNTRIES.map(function (c) {
        return '<option value="' + c.id + '">' + esc(c.name) + ' (' + c.currency + ')</option>';
      }).join('');
    }
    sel.value = uiState.country;
  }

  function syncDom() {
    var map = {
      'trc-amount': uiState.amount,
      'trc-tip': uiState.tipPct,
      'trc-tax': uiState.taxPct,
      'trc-service': uiState.servicePct,
      'trc-people': uiState.people
    };
    Object.keys(map).forEach(function (id) {
      var node = el(id);
      if (node) node.value = String(map[id]);
    });
    var taxIncl = el('trc-tax-incl');
    if (taxIncl) taxIncl.checked = !!uiState.taxIncluded;
    var svcIncl = el('trc-service-incl');
    if (svcIncl) svcIncl.checked = !!uiState.serviceIncluded;
    var sel = el('trc-country');
    if (sel) sel.value = uiState.country;
    renderTipChips();
  }

  function renderTipChips() {
    var group = el('trc-tip-chips');
    if (!group) return;
    group.innerHTML = TIP_CHIPS.map(function (v) {
      var active = Number(uiState.tipPct) === v;
      return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '" role="radio" aria-checked="' + active + '" data-trc-tip="' + v + '">' + v + '%</button>';
    }).join('');
  }

  function renderCountryNote() {
    var node = el('trc-country-note');
    if (!node) return;
    var c = findCountry(uiState.country) || COUNTRIES[0];
    node.textContent = c.name + ' — ' + c.tipRange + ' · ' + c.taxNote + ' ' + c.tipNote;
  }

  function readForm() {
    return {
      country: uiState.country,
      amount: el('trc-amount') ? el('trc-amount').value : uiState.amount,
      tipPct: el('trc-tip') ? el('trc-tip').value : uiState.tipPct,
      taxPct: el('trc-tax') ? el('trc-tax').value : uiState.taxPct,
      servicePct: el('trc-service') ? el('trc-service').value : uiState.servicePct,
      people: el('trc-people') ? el('trc-people').value : uiState.people,
      taxIncluded: el('trc-tax-incl') ? el('trc-tax-incl').checked : uiState.taxIncluded,
      serviceIncluded: el('trc-service-incl') ? el('trc-service-incl').checked : uiState.serviceIncluded,
      taxOnService: (findCountry(uiState.country) || COUNTRIES[0]).taxOnService,
      rates: ratesTable()
    };
  }

  function currentInput() { return readForm(); }
  function currentResult() { return lastResult; }

  function setStatus(text) {
    var node = el('trc-copy-status');
    if (node) node.textContent = text || '';
  }

  function update() {
    var raw = readForm();
    uiState.amount = raw.amount;
    uiState.tipPct = raw.tipPct;
    uiState.taxPct = raw.taxPct;
    uiState.servicePct = raw.servicePct;
    uiState.people = raw.people;
    uiState.taxIncluded = !!raw.taxIncluded;
    uiState.serviceIncluded = !!raw.serviceIncluded;

    var c = findCountry(uiState.country) || COUNTRIES[0];
    var curLabel = el('trc-currency');
    if (curLabel) curLabel.textContent = currencyLabel(c.currency);

    var rateNote = el('trc-rate-note');
    if (rateNote) {
      var rate = krwPerUnit(c.currency, raw.rates);
      rateNote.textContent = '환율 1 ' + c.currency + ' = ' + formatNumber(Math.round(rate * 100) / 100) + '원 — ' + ratesLabel();
    }

    lastResult = evaluate(raw);
    var box = el('trc-result');
    if (box) box.innerHTML = resultHTML(lastResult);
  }

  var DEFAULT_AMOUNT = {
    japan: 8000, usa: 80, guam: 80, france: 60, italy: 60, uk: 60, germany: 60,
    taiwan: 1200, vietnam: 250000, thailand: 800, singapore: 80, australia: 80
  };

  function applyCountryDefaults(id, keepAmount) {
    var c = findCountry(id) || COUNTRIES[0];
    uiState.country = c.id;
    uiState.tipPct = c.tipPct;
    uiState.taxPct = c.taxPct;
    uiState.servicePct = c.servicePct;
    uiState.taxIncluded = c.taxIncluded;
    uiState.serviceIncluded = c.serviceIncluded;
    if (!keepAmount) uiState.amount = DEFAULT_AMOUNT[c.id] || 80;
    syncDom();
    renderCountryNote();
  }

  function resetAll() {
    uiState.country = DEFAULTS.country;
    uiState.amount = DEFAULTS.amount;
    uiState.tipPct = DEFAULTS.tipPct;
    uiState.taxPct = DEFAULTS.taxPct;
    uiState.servicePct = DEFAULTS.servicePct;
    uiState.taxIncluded = DEFAULTS.taxIncluded;
    uiState.serviceIncluded = DEFAULTS.serviceIncluded;
    uiState.people = DEFAULTS.people;
    syncDom();
    renderCountryNote();
    setStatus('');
    update();
  }

  function applyPreset(p) {
    if (!p) return;
    applyCountryDefaults(p.country, true);
    uiState.amount = p.amount;
    uiState.tipPct = p.tipPct;
    if (p.people !== undefined) uiState.people = p.people;
    syncDom();
    renderCountryNote();
    setStatus('');
    update();
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) {
      setStatus(ok ? '계산 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 계산 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 해외 식당·카페 영수증 계산', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('trc-form')) return;

    renderCountryOptions();
    syncDom();
    renderCountryNote();

    var countrySel = el('trc-country');
    if (countrySel) {
      countrySel.addEventListener('change', function () {
        applyCountryDefaults(countrySel.value, false);
        setStatus('');
        update();
      });
    }

    ['trc-amount', 'trc-tip', 'trc-tax', 'trc-service', 'trc-people'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
    });
    ['trc-tax-incl', 'trc-service-incl'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('change', function () { setStatus(''); update(); });
    });

    var tipChips = el('trc-tip-chips');
    if (tipChips) {
      tipChips.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== tipChips && !(t.getAttribute && t.getAttribute('data-trc-tip'))) t = t.parentNode;
        if (!t || t === tipChips || !t.getAttribute) return;
        uiState.tipPct = toNumber(t.getAttribute('data-trc-tip'));
        var tipInput = el('trc-tip');
        if (tipInput) tipInput.value = String(uiState.tipPct);
        renderTipChips();
        setStatus('');
        update();
      });
    }

    var presets = el('trc-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-trc-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var id = t.getAttribute('data-trc-preset');
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) applyPreset(PRESETS[i]);
      });
    }

    var form = el('trc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('trc-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('trc-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('trc-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    /* 전용 페이지처럼 환율 UI가 없는 화면에서도 실시간 환율을 불러오도록 챙깁니다.
       travel.html에서는 fx.js가 먼저 load()를 시작하므로(loading/live) 중복 요청하지 않습니다. */
    if (g.FxUI && g.FxUI.load && g.FxUI.state && !g.FxUI.state.loading && !g.FxUI.state.live) {
      g.FxUI.load();
    }
    var prevFx = g.AirpickOnFxRates;
    g.AirpickOnFxRates = function (fxState) {
      if (typeof prevFx === 'function' && prevFx !== g.AirpickOnFxRates) {
        try { prevFx(fxState); } catch (e) { /* 다른 도구 오류가 환율 표시를 막지 않게 */ }
      }
      if (el('trc-form')) update();
    };

    update();
  }

  var api = {
    UPDATED: UPDATED,
    CURRENCY: CURRENCY,
    FALLBACK_RATES: FALLBACK_RATES,
    COUNTRIES: COUNTRIES,
    TIP_CHIPS: TIP_CHIPS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    findCountry: findCountry,
    krwPerUnit: krwPerUnit,
    currencyLabel: currencyLabel,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML,
    formatMoney: formatMoney,
    formatKrw: formatKrw,
    formatNumber: formatNumber,
    toNumber: toNumber
  };
  g.TipReceiptCalc = api;
  g.TipReceiptCalcUI = {
    init: init,
    render: update,
    state: uiState,
    currentInput: currentInput,
    currentResult: currentResult,
    copySummary: copySummary,
    shareSummary: shareSummary,
    resetAll: resetAll,
    applyPreset: applyPreset,
    applyCountryDefaults: applyCountryDefaults
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
