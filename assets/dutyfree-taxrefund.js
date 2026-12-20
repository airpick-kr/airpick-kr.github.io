/* =========================================================================
   에어픽(AirPick) · 면세 한도 초과 관세·텍스리펀(VAT 환급) 계산기 (DutyRefund)
   -------------------------------------------------------------------------
   · 순수 계산 로직(DutyRefund)과 화면 연결(DutyRefundUI)을 나눠 둡니다.
     계산 로직·국가 데이터는 tests/dutyfree-taxrefund.test.js 에서 검증합니다.
   · 기준일 2026-12-20.
     [A] 한국 입국 면세 한도 $800 초과 세액
       - 관세청 여행자 휴대품 통관(2026-12-20 확인), 여행자 및 승무원 휴대품 통관에
         관한 고시(관세청고시 제2026-16호, 2026-04-01 시행), 관세법 시행규칙 제48조
       - 기본 면세 미화 800달러(1인) · 주류 총 2L 이하이면서 총 $400 이하
         (2025-03-21 병 수 제한 폐지) · 담배 200개비 · 향수 100ml 별도
       - 간이세율: 일반 15%, 의류·신발 18%, 모피 19%, 녹용 21%
         (고급 시계·가방·보석 등 정액+45% 구조는 1번 면세 계산기에서 계산)
       - 자진신고 세액 30% 경감(최대 20만원), 미신고 적발 시 가산세 40%(2년 내 2회 이상 60%)
       - 관세청 고시환율 2026-12-13~12-19 기준 1 USD = 1,317.78원(기본값, 바꿀 수 있음)
     [B] 해외 현지 텍스리펀(Tax Refund / VAT 환급)
       - 일본(소비세 10%, 세전 ¥5,000 ≈ 세금 포함 ¥5,500, 2026-11-01 환급 방식 전환)
       - 프랑스 20%·€100.01 / 이탈리아 22%·€70.01 / 스페인 21%·최소 없음 /
         독일 19%·€50.01 (실제 환급률 약 11~13%)
       - 태국 7%·2,000바트(국세청 환급표 구간) / 싱가포르 9%·S$100 /
         호주 10%·A$300(TRS, GST 전액) / 대만 5%·NT$2,000(수수료 20%)
       - 실제 환급액은 VAT 포함 가격에서 VAT를 뺀 뒤 환급 대행 수수료를 뗀 금액이라
         표시 세율보다 작습니다. 나라별 환급률·수수료·최소 구매액은 바뀔 수 있어
         출발 전 공식 안내를 다시 확인하도록 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';

  var IMPORT_RULES = {
    usdAllowance: 800,
    alcoholMaxLiters: 2,
    alcoholMaxUsd: 400,
    alcoholBottleNote: '병 수 제한 없음 (2025-03-21 폐지)',
    cigarettesMax: 200,
    perfumeMaxMl: 100,
    declareDiscountRate: 0.30,
    declareDiscountCap: 200000,
    penaltyRate: 0.40,
    penaltyRateRepeat: 0.60,
    highValueKrw: 10000000,
    defaultFx: 1317.78,
    fxPeriod: '2026-12-13 ~ 2026-12-19'
  };

  var IMPORT_CATEGORIES = [
    { id: 'general', label: '일반 물품', rate: 15 },
    { id: 'apparel', label: '의류·신발', rate: 18 },
    { id: 'fur', label: '모피 제품', rate: 19 },
    { id: 'antler', label: '녹용', rate: 21 }
  ];

  /* 태국 국세청 관광객 VAT 환급표(부가세 포함 구매액 → 환급액, 바트).
     200,000바트 이상은 구매액의 6.1%. 구간 사이는 선형 보간한 참고값입니다. */
  var THAI_TIERS = [
    [2000, 80], [5000, 250], [10000, 500], [20000, 1060],
    [50000, 2710], [100000, 5980], [196000, 12000], [200000, 12200]
  ];

  var REFUND_COUNTRIES = [
    {
      id: 'japan', label: '일본', currency: 'JPY', vatRate: 10,
      minSpend: 5500, minLabel: '세전 ¥5,000(세금 포함 약 ¥5,500) 이상 · 같은 매장·같은 날',
      netRate: 0.085, rateLabel: '실제 환급 약 8.5%',
      sample: 55000,
      method: '2026-11-01 시행 — 세금 포함 가격으로 결제하고 출국할 때 세관 확인 후 환급',
      steps: [
        '세금 포함 가격으로 결제하며 매장에서 여권 원본을 제시하고 면세 판매 기록을 남깁니다.',
        '출국일에 수하물을 부치기 전 공항 세관의 세금환급 키오스크에서 여권과 물품을 확인받습니다.',
        '확인 후 소비세 10%에서 환급 수수료를 뺀 금액을 돌려받습니다(구매일부터 90일 안에 반출).'
      ],
      notes: [
        '같은 매장·같은 날 세전 ¥5,000 이상이어야 합니다(세금 포함 약 ¥5,500).',
        '2026-11-01부터 즉시 면세가 아니라 ‘먼저 결제 → 출국 시 환급’ 방식으로 바뀌었습니다.',
        '환급 대행 수수료를 떼면 실제 수령액은 구매가의 약 8.5% 내외입니다.'
      ]
    },
    {
      id: 'france', label: '프랑스', currency: 'EUR', vatRate: 20,
      minSpend: 100.01, minLabel: '세금 포함 €100.01 이상 · 같은 매장·같은 날(영수증 합산 가능)',
      netRate: 0.12, rateLabel: '실제 환급 약 12%',
      sample: 500,
      method: 'EU 마지막 출국지에서 세관/PABLO 전자 검증 후 환급',
      steps: [
        '매장에서 여권을 제시하고 택스프리 서식(PABLO 등)을 받습니다.',
        'EU를 최종 출국하는 공항에서 수하물 위탁 전에 세관 확인·전자 검증을 받습니다.',
        '환급 창구나 카드로 환급금을 받습니다.'
      ],
      notes: [
        '같은 매장·같은 날 €100.01 이상(세금 포함)이어야 하며 영수증을 합산할 수 있습니다.',
        'VAT 20%는 가격에 포함된 세금이라 최대 환급액도 가격의 16.7%이고, 수수료를 떼면 약 12%입니다.',
        '프랑스에서 산 물품도 EU 밖으로 나가는 마지막 공항에서 한 번만 확인받습니다.'
      ]
    },
    {
      id: 'italy', label: '이탈리아', currency: 'EUR', vatRate: 22,
      minSpend: 70.01, minLabel: '세금 포함 €70.01 이상 · 같은 매장·같은 날',
      netRate: 0.13, rateLabel: '실제 환급 약 13%',
      sample: 300,
      method: 'OTELLO 전자 검증(2026-07 디지털 간소화) 후 환급',
      steps: [
        '매장에서 여권 원본으로 택스프리 서식을 만들고 영수증을 받습니다.',
        '출국 공항에서 세관 확인 또는 OTELLO 전자 검증을 받습니다.',
        '환급 창구에서 환급금을 받습니다(수출 증빙 기한 6개월로 연장).'
      ],
      notes: [
        '같은 매장·같은 날 €70.01 이상(2024년 2월 €154.95에서 인하).',
        'VAT 22% 중 수수료를 뺀 실제 환급률은 약 13% 내외입니다.',
        '2026-07-01부터 OTELLO 디지털 검증이 빨라졌습니다.'
      ]
    },
    {
      id: 'spain', label: '스페인', currency: 'EUR', vatRate: 21,
      minSpend: 0, minLabel: '최소 구매액 없음 · 같은 매장·같은 날',
      netRate: 0.13, rateLabel: '실제 환급 약 13%',
      sample: 300,
      method: 'DIVA 키오스크/세관 확인 후 환급',
      steps: [
        '매장에서 여권을 제시하고 택스프리 서식을 받습니다.',
        '공항 DIVA 키오스크나 세관에서 전자 확인을 받습니다.',
        '환급 창구에서 환급금을 받습니다.'
      ],
      notes: [
        '2018년부터 최소 구매액이 없어 소액 구매도 환급 대상이 될 수 있습니다.',
        'VAT 21% 중 수수료를 뺀 실제 환급률은 약 13% 내외입니다.',
        '수수료가 환급액보다 큰 소액 구매는 실익이 없을 수 있습니다.'
      ]
    },
    {
      id: 'germany', label: '독일', currency: 'EUR', vatRate: 19,
      minSpend: 50.01, minLabel: '영수증 1장당 세금 포함 €50.01 이상',
      netRate: 0.115, rateLabel: '실제 환급 약 11.5%',
      sample: 300,
      method: '세관 도장 후 환급',
      steps: [
        '매장에서 여권을 제시하고 택스프리 서식을 받습니다.',
        'EU 최종 출국 공항에서 수하물 위탁 전 세관 도장을 받습니다.',
        '환급 창구나 우편·카드로 환급금을 받습니다.'
      ],
      notes: [
        '영수증 1장당 €50.01 이상(세금 포함)이어야 합니다.',
        'VAT 19% 중 수수료를 뺀 실제 환급률은 약 11~12%입니다.',
        '물품은 미개봉 상태로 두고 세관에 제시하세요.'
      ]
    },
    {
      id: 'thailand', label: '태국', currency: 'THB', vatRate: 7,
      minSpend: 2000, minLabel: '세금 포함 2,000바트 이상 · 같은 매장·같은 날',
      netRate: 0.05, rateLabel: '환급표에 따라 약 4~6.1%', tiers: true,
      sample: 20000,
      method: 'P.P.10 서식 발급 → 세관 도장 → 공항 환급 창구',
      steps: [
        '‘VAT REFUND FOR TOURISTS’ 표지가 있는 매장에서 여권 원본을 제시하고 P.P.10 서식과 영수증 원본을 받습니다.',
        '총 구매액이 20,000바트 이상이면 체크인 전에 세관에서 물품 확인·도장을 받습니다.',
        '출국심사 후 VAT 환급 창구에서 환급금(30,000바트 이하 현금 등)을 받습니다.'
      ],
      notes: [
        '같은 매장·같은 날 2,000바트 이상(세금 포함)이어야 하며 구매일부터 60일 안에 출국해야 합니다.',
        '부가세 7%를 그대로 돌려받지 못하고 국세청 환급표에 따라 2,000바트 80바트(약 4%)부터 200,000바트 이상 6.1%까지 받습니다.',
        '2,000바트짜리 물품 하나로는 80바트라 공항 줄을 설 실익이 작을 수 있습니다.'
      ]
    },
    {
      id: 'singapore', label: '싱가포르', currency: 'SGD', vatRate: 9,
      minSpend: 100, minLabel: '세금 포함 S$100 이상 · 같은 매장·같은 날(영수증 최대 3장 합산)',
      netRate: 0.075, rateLabel: '실제 환급 약 7.5%',
      sample: 500,
      method: 'eTRS 키오스크에서 신청 후 환급 카운터에서 수령',
      steps: [
        '매장에서 여권 원본으로 eTRS 구매 기록을 남깁니다(사진·사본 불가).',
        '출국 공항(창이·세렛)의 eTRS 셀프 키오스크에서 여권·구매 정보를 확인합니다.',
        '환급 승인 후 12시간 안에 출국하고, 승인일부터 2개월 안에 환급 카운터에서 받습니다.'
      ],
      notes: [
        '같은 매장·같은 날 S$100 이상(세금 포함)이며, 같은 GST 등록번호 매장의 당일 영수증 최대 3장까지 합산됩니다.',
        '구매일부터 2개월 안에 출국해야 합니다.',
        'GST 9% 중 중앙환급기관 수수료를 떼어 실제 환급률은 약 7.5% 내외입니다.'
      ]
    },
    {
      id: 'australia', label: '호주', currency: 'AUD', vatRate: 10,
      minSpend: 300, minLabel: 'A$300 이상 · 같은 사업자(ABN) 매장 · 구매 후 60일 안에 출국',
      netRate: 0.0909, rateLabel: 'GST 전액 약 9.1%', fullVat: true,
      sample: 500,
      method: 'TRS(Tourist Refund Scheme) — 출발 30분 전까지 공항 TRS 창구에서 환급',
      steps: [
        '같은 사업자(ABN) 매장에서 구매하고 영문 세금계산서(원본)를 받습니다.',
        '출국일에 수하물을 부치기 전 TRS 창구에서 여권·탑승권·영수증·물품을 제시합니다(출발 30분 전까지).',
        'GST 10%를 카드·현금 등으로 환급받습니다.'
      ],
      notes: [
        '같은 ABN(사업자) 매장의 구매를 합쳐 A$300 이상(세금 포함)이어야 하며 구매일부터 60일 안에 출국해야 합니다.',
        '호주 TRS는 GST 10%를 수수료 없이 돌려줘 구매가의 약 9.1%(가격÷11)를 받습니다.',
        '물품은 기내 반입하거나, 세관 확인 후 위탁해야 합니다.'
      ]
    },
    {
      id: 'taiwan', label: '대만', currency: 'TWD', vatRate: 5,
      minSpend: 2000, minLabel: '세금 포함 NT$2,000 이상 · 같은 매장·같은 날',
      netRate: 0.038, rateLabel: '수수료 차감 후 약 3.8%', adminRate: 0.20,
      sample: 10000,
      method: '공항 세금환급 카운터(체크인 전) 또는 매장 즉시 환급',
      steps: [
        '‘TRS’ 표지가 있는 매장에서 여권(입국 증명서류)을 제시하고 세금환급 신청서와 영수증을 받습니다.',
        '출국일에 체크인하기 전 공항 세금환급 카운터나 E-VAT 키오스크에서 여권·영수증·물품을 확인받습니다.',
        '부가세 5%에서 20%의 서비스 수수료를 뺀 환급금을 받습니다(구매일부터 90일 안에 출국).'
      ],
      notes: [
        '같은 매장·같은 날 NT$2,000 이상(세금 포함)이어야 합니다.',
        '같은 매장 당일 구매액이 NT$48,000 이하이면 매장에서 즉시 환급받을 수 있습니다.',
        '부가세 5%에서 수수료 20%를 떼면 구매가의 약 3.8%를 받습니다.'
      ]
    }
  ];

  var REFUND_CAUTIONS = [
    '여권 원본 지참 — 구매할 때와 환급받을 때 모두 여권 원본이 필요합니다. 사본·휴대폰 사진은 인정되지 않습니다.',
    '미개봉·미사용 상태 유지 — 출국 전까지 포장을 뜯거나 사용하면 환급을 거부당할 수 있습니다.',
    '같은 매장·같은 날 영수증 합산 — 최소 구매액은 보통 매장별·당일 기준입니다. 매장을 옮겨 산 금액은 합산되지 않습니다.',
    '수하물 위탁 전에 세관 확인 — 세관 도장이나 키오스크 검증을 받은 뒤 짐을 부칩니다. 위탁한 뒤에는 물품을 보여 줄 수 없습니다.',
    '시내 즉시 환급은 조건이 다릅니다 — 신용카드 담보나 금액 한도(대만 NT$48,000 등)가 있고 수수료가 더 붙을 수 있습니다.',
    '면세점(DFS) 구매분은 제외 — 세금 없이 산 물품은 텍스리펀 대상이 아닙니다. 일반 매장에서 세금을 포함해 결제한 물품만 해당합니다.',
    '유럽은 마지막 EU 출국지에서 한 번만 — EU 안 여러 나라를 돌았어도 EU 밖으로 나가는 마지막 공항에서 확인받습니다.'
  ];

  var FALLBACK_RATES = {
    JPY: 8.3491,
    USD: 1353.18,
    EUR: 1449.2754,
    THB: 39.8279,
    TWD: 40.9299,
    SGD: 1038.4216,
    AUD: 865.8009
  };

  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원$]/g, '');
    if (!text) return 0;
    var number = parseFloat(text);
    return isFinite(number) ? number : 0;
  }

  function positive(value) {
    var n = toNumber(value);
    return n > 0 ? n : 0;
  }

  function floor10(number) {
    return Math.floor(number / 10) * 10;
  }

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

  function formatUsd(number, decimals) {
    var digits = decimals === 2 ? 2 : 0;
    var value = Number(number) || 0;
    var fixed = Math.abs(value).toFixed(digits);
    var parts = fixed.split('.');
    var text = groupDigits(parts[0]) + (parts[1] ? '.' + parts[1] : '');
    return (value < 0 ? '-' : '') + '$' + text;
  }

  function formatLocal(amount, code) {
    var value = Number(amount) || 0;
    var rounded = Math.round(value);
    var prefix = { JPY: '¥', EUR: '€', THB: '฿', SGD: 'S$', AUD: 'A$', TWD: 'NT$', USD: '$' }[code] || '';
    return (value < 0 ? '-' : '') + prefix + groupDigits(Math.abs(rounded));
  }

  /* 환율은 1보다 작은 통화(엔·동)를 소수점 둘째 자리까지 보여 줍니다. */
  function formatRate(rate) {
    var n = Number(rate) || 0;
    return n < 10 ? n.toFixed(2) : formatNumber(n);
  }

  function findCategory(id) {
    for (var i = 0; i < IMPORT_CATEGORIES.length; i++) {
      if (IMPORT_CATEGORIES[i].id === id) return IMPORT_CATEGORIES[i];
    }
    return IMPORT_CATEGORIES[0];
  }

  function findCountry(id) {
    var key = String(id || '');
    for (var i = 0; i < REFUND_COUNTRIES.length; i++) {
      if (REFUND_COUNTRIES[i].id === key) return REFUND_COUNTRIES[i];
    }
    return REFUND_COUNTRIES[0];
  }

  function krwPerUnit(code, rates) {
    var table = null;
    if (rates && rates.krw) table = rates.krw;
    else if (rates) table = rates;
    else if (g.Fx && g.Fx.FALLBACK && g.Fx.FALLBACK.krw) table = g.Fx.FALLBACK.krw;
    var value = table ? Number(table[code]) : NaN;
    if (!(isFinite(value) && value > 0)) value = Number(FALLBACK_RATES[code]);
    return isFinite(value) && value > 0 ? value : 0;
  }

  /* ------------------------------------------------ [A] 입국 면세 한도 초과 */
  /**
   * @param {Object} input
   *   total     면세점·해외 구매 총액 (문자열·숫자)
   *   currency  'USD' | 'KRW'
   *   fx        1 USD 당 원화 (관세청 고시환율, 없으면 1,317.78)
   *   category  간이세율 품목 id (general·apparel·fur·antler)
   *   alcohol   { bottles, liters, usd }
   *   cigarettes{ sticks }
   *   perfume   { ml }
   *   declare   {boolean} 자진신고 여부 (기본 true)
   */
  function computeImport(input) {
    input = input || {};
    var fx = positive(input.fx) || IMPORT_RULES.defaultFx;
    var currency = String(input.currency || 'USD').toUpperCase() === 'KRW' ? 'KRW' : 'USD';
    var category = findCategory(input.category);
    var totalAmount = positive(input.total);

    var totalKrw;
    var totalUsd;
    var overKrw;
    if (currency === 'KRW') {
      totalKrw = totalAmount;
      totalUsd = totalKrw / fx;
      overKrw = Math.max(0, totalKrw - IMPORT_RULES.usdAllowance * fx);
    } else {
      totalUsd = totalAmount;
      totalKrw = totalUsd * fx;
      overKrw = Math.max(0, totalUsd - IMPORT_RULES.usdAllowance) * fx;
    }
    var overUsd = overKrw / fx;
    var taxableKrw = overKrw;
    var rate = category.rate;
    var tax = taxableKrw > 0 ? floor10(taxableKrw * rate / 100) : 0;

    var declare = input.declare === undefined ? true : !!input.declare;
    var discount = declare ? floor10(Math.min(tax * IMPORT_RULES.declareDiscountRate, IMPORT_RULES.declareDiscountCap)) : 0;
    var payableDeclared = tax - discount;
    var penalty = floor10(tax * IMPORT_RULES.penaltyRate);
    var payableUndeclared = tax + penalty;
    var savings = payableUndeclared - payableDeclared;

    var alcoholInput = input.alcohol || {};
    var alcBottles = positive(alcoholInput.bottles);
    var alcLiters = positive(alcoholInput.liters);
    var alcUsd = positive(alcoholInput.usd);
    var alcoholEmpty = alcBottles === 0 && alcLiters === 0 && alcUsd === 0;
    var alcOverLiters = alcLiters > IMPORT_RULES.alcoholMaxLiters;
    var alcOverUsd = alcUsd > IMPORT_RULES.alcoholMaxUsd;
    var alcohol = {
      bottles: alcBottles,
      liters: alcLiters,
      usd: alcUsd,
      empty: alcoholEmpty,
      exempt: !alcoholEmpty && !alcOverLiters && !alcOverUsd,
      over: alcOverLiters || alcOverUsd,
      overLiters: alcOverLiters,
      overUsd: alcOverUsd
    };

    var cigSticks = positive((input.cigarettes || {}).sticks);
    var cigarettes = {
      sticks: cigSticks,
      empty: cigSticks === 0,
      exempt: cigSticks > 0 && cigSticks <= IMPORT_RULES.cigarettesMax,
      over: cigSticks > IMPORT_RULES.cigarettesMax
    };

    var perfumeMl = positive((input.perfume || {}).ml);
    var perfume = {
      ml: perfumeMl,
      empty: perfumeMl === 0,
      exempt: perfumeMl > 0 && perfumeMl <= IMPORT_RULES.perfumeMaxMl,
      over: perfumeMl > IMPORT_RULES.perfumeMaxMl
    };

    var empty = totalAmount === 0 && alcohol.empty && cigarettes.empty && perfume.empty;
    var needsDeclaration = overUsd > 0 || alcohol.over || cigarettes.over || perfume.over;

    var flags = [];
    if (totalUsd > IMPORT_RULES.usdAllowance) {
      flags.push({ level: 'warn', text: '기본 면세 한도($800)를 넘었습니다. 세관 신고 대상이며 초과분에 간이세율이 적용됩니다.' });
    } else if (totalUsd > 0) {
      flags.push({ level: 'ok', text: '기본 면세 한도($800) 안입니다. 남은 한도는 ' + formatUsd(IMPORT_RULES.usdAllowance - totalUsd, 2) + '입니다.' });
    }
    if (alcohol.over) {
      flags.push({ level: 'warn', text: '술이 별도 면세 범위(2L 이하·$400 이하)를 넘었습니다. 주류는 간이세율이 아니라 주종별 세율(관세+주세+교육세+부가세)로 따로 계산하므로 정확한 세액은 관세청 예상세액 조회에서 확인하세요.' });
    } else if (alcohol.exempt && alcBottles > 2) {
      flags.push({ level: 'info', text: '술은 2025-03-21부터 병 수 제한이 폐지되어, 총 2L·$400 이하이면 병 수와 관계없이 별도 면세입니다.' });
    }
    if (cigarettes.over) {
      flags.push({ level: 'warn', text: '담배가 별도 면세 범위(200개비)를 넘었습니다. 담배는 간이세율이 아니라 관세·담배소비세 등을 따로 계산합니다.' });
    }
    if (perfume.over) {
      flags.push({ level: 'warn', text: '향수가 별도 면세 범위(100ml)를 넘었습니다. 초과분은 별도 과세 대상이므로 세관에서 확인하세요.' });
    }
    if (taxableKrw > IMPORT_RULES.highValueKrw) {
      flags.push({ level: 'warn', text: '과세 대상 금액이 1,000만원을 넘습니다. 이 경우 간이세율이 적용되지 않고 품목별 관세율과 내국세를 따로 계산해야 합니다.' });
    }
    if (tax > 0) {
      if (declare) {
        flags.push({ level: 'ok', text: '자진신고로 ' + formatKrw(discount) + '을 경감받습니다(세액 30%, 최대 20만원). 미신고 적발 시와 비교하면 ' + formatKrw(savings) + ' 차이입니다.' });
      } else {
        flags.push({ level: 'warn', text: '미신고 적발 시 납부할 세액의 40%가 가산세로 붙습니다(2년 내 2회 이상 적발 시 60%). 자진신고하면 ' + formatKrw(payableDeclared) + '만 내면 됩니다.' });
      }
    }
    flags.push({ level: 'info', text: '참고용 계산입니다. 실제 세액은 세관의 품목분류·과세가격 결정과 입국일의 관세청 고시환율에 따라 달라집니다.' });

    return {
      ok: true,
      updated: UPDATED,
      empty: empty,
      fx: fx,
      fxPeriod: IMPORT_RULES.fxPeriod,
      currency: currency,
      totalAmount: totalAmount,
      totalUsd: totalUsd,
      totalKrw: totalKrw,
      category: category.id,
      categoryLabel: category.label,
      rate: rate,
      allowance: IMPORT_RULES.usdAllowance,
      allowanceUsedUsd: Math.min(totalUsd, IMPORT_RULES.usdAllowance),
      remainingUsd: Math.max(0, IMPORT_RULES.usdAllowance - totalUsd),
      overUsd: overUsd,
      overKrw: overKrw,
      taxableKrw: taxableKrw,
      tax: tax,
      declare: declare,
      discount: discount,
      payableDeclared: payableDeclared,
      penalty: penalty,
      payableUndeclared: payableUndeclared,
      savings: savings,
      needsDeclaration: needsDeclaration,
      alcohol: alcohol,
      cigarettes: cigarettes,
      perfume: perfume,
      flags: flags
    };
  }

  /* ------------------------------------------------- [B] 해외 텍스리펀 환급 */
  function thaiRefund(amount) {
    if (amount < 2000) return 0;
    if (amount >= 200000) return Math.floor(amount * 0.061);
    for (var i = 0; i < THAI_TIERS.length - 1; i++) {
      var a = THAI_TIERS[i];
      var b = THAI_TIERS[i + 1];
      if (amount >= a[0] && amount < b[0]) {
        var t = (amount - a[0]) / (b[0] - a[0]);
        return Math.floor(a[1] + (b[1] - a[1]) * t);
      }
    }
    return 0;
  }

  function refundFor(country, amount) {
    if (amount <= 0) return 0;
    if (country.tiers) return thaiRefund(amount);
    if (country.fullVat) return Math.round(amount - amount / (1 + country.vatRate / 100));
    if (country.adminRate) {
      var vat = amount - amount / (1 + country.vatRate / 100);
      return Math.floor(vat * (1 - country.adminRate));
    }
    return Math.floor(amount * country.netRate);
  }

  /**
   * @param {Object} input
   *   country  국가 id (기본 japan)
   *   amount   구매 금액 (세금 포함, 현지 통화)
   *   rates    환율 데이터 (없으면 내장 기준 환율)
   */
  function computeRefund(input) {
    input = input || {};
    var country = findCountry(input.country);
    var amount = positive(input.amount);
    var eligible = amount > 0 && amount >= country.minSpend;
    var grossVat = amount > 0 ? amount - amount / (1 + country.vatRate / 100) : 0;
    var refund = eligible ? refundFor(country, amount) : 0;
    var fee = Math.max(0, Math.round(grossVat - refund));
    var rate = krwPerUnit(country.currency, input.rates);
    var refundKrw = refund * rate;
    var effectiveRate = amount > 0 ? refund / amount * 100 : 0;
    var shortfall = 0;
    if (amount > 0 && amount < country.minSpend) shortfall = country.minSpend - amount;

    return {
      ok: true,
      updated: UPDATED,
      empty: amount <= 0,
      countryId: country.id,
      countryLabel: country.label,
      currency: country.currency,
      vatRate: country.vatRate,
      minSpend: country.minSpend,
      minLabel: country.minLabel,
      amount: amount,
      eligible: eligible,
      grossVat: grossVat,
      refund: refund,
      fee: fee,
      refundKrw: refundKrw,
      rate: rate,
      effectiveRate: effectiveRate,
      shortfall: shortfall,
      netRateLabel: country.rateLabel,
      method: country.method,
      steps: country.steps,
      notes: country.notes
    };
  }

  var api = {
    UPDATED: UPDATED,
    IMPORT_RULES: IMPORT_RULES,
    IMPORT_CATEGORIES: IMPORT_CATEGORIES,
    REFUND_COUNTRIES: REFUND_COUNTRIES,
    REFUND_CAUTIONS: REFUND_CAUTIONS,
    THAI_TIERS: THAI_TIERS,
    findCategory: findCategory,
    findCountry: findCountry,
    krwPerUnit: krwPerUnit,
    computeImport: computeImport,
    computeRefund: computeRefund,
    thaiRefund: thaiRefund,
    floor10: floor10,
    formatKrw: formatKrw,
    formatUsd: formatUsd,
    formatLocal: formatLocal,
    formatRate: formatRate,
    formatNumber: formatNumber,
    toNumber: toNumber
  };
  g.DutyRefund = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = {
    tab: 'import',
    currency: 'USD',
    country: 'japan',
    importAmount: 1200
  };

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

  /* --------------------------------------------------------------- 탭 전환 */
  function setTab(tab) {
    state.tab = tab === 'refund' ? 'refund' : 'import';
    var buttons = document.querySelectorAll('#dr-tabs [data-dr-tab]');
    for (var i = 0; i < buttons.length; i++) {
      var active = buttons[i].getAttribute('data-dr-tab') === state.tab;
      buttons[i].className = 'dr__tab' + (active ? ' is-active' : '');
      buttons[i].setAttribute('aria-selected', active ? 'true' : 'false');
      buttons[i].setAttribute('tabindex', active ? '0' : '-1');
    }
    var importPanel = el('dr-panel-import');
    var refundPanel = el('dr-panel-refund');
    if (importPanel) importPanel.hidden = state.tab !== 'import';
    if (refundPanel) refundPanel.hidden = state.tab !== 'refund';
  }

  /* -------------------------------------------------- [A] 입국 면세 탭 */
  function setCurrency(currency, convert) {
    var next = String(currency || 'USD').toUpperCase() === 'KRW' ? 'KRW' : 'USD';
    var input = el('dr-total');
    if (convert && input && next !== state.currency) {
      var value = positive(input.value);
      var fx = IMPORT_RULES.defaultFx;
      if (value > 0) {
        var converted = next === 'KRW' ? Math.round(value * fx) : Math.round(value / fx);
        input.value = String(converted);
      }
    }
    state.currency = next;
    var buttons = document.querySelectorAll('#dr-currency [data-dr-currency]');
    for (var i = 0; i < buttons.length; i++) {
      var active = buttons[i].getAttribute('data-dr-currency') === state.currency;
      buttons[i].setAttribute('aria-checked', active ? 'true' : 'false');
      buttons[i].className = 'chip chip--filter' + (active ? ' is-active' : '');
    }
    var unit = el('dr-total-unit');
    if (unit) unit.textContent = state.currency;
    renderImport();
  }

  function readImportForm() {
    return {
      total: el('dr-total') ? el('dr-total').value : '',
      currency: state.currency,
      fx: IMPORT_RULES.defaultFx,
      category: el('dr-category') ? el('dr-category').value : 'general',
      alcohol: {
        bottles: el('dr-alc-bottles') ? el('dr-alc-bottles').value : '',
        liters: el('dr-alc-l') ? el('dr-alc-l').value : '',
        usd: el('dr-alc-usd') ? el('dr-alc-usd').value : ''
      },
      cigarettes: { sticks: el('dr-cig') ? el('dr-cig').value : '' },
      perfume: { ml: el('dr-perfume') ? el('dr-perfume').value : '' },
      declare: el('dr-declare') ? el('dr-declare').checked : true
    };
  }

  function separateRow(label, status, detail) {
    var cls = status === 'over' ? 'result__badge result__badge--warn' : (status === 'empty' ? 'result__badge' : 'result__badge result__badge--ok');
    var text = status === 'over' ? '초과' : (status === 'empty' ? '입력 없음' : '범위 안');
    return '<li><span>' + label + '</span><span class="' + cls + '">' + text + (detail ? ' · ' + detail : '') + '</span></li>';
  }

  function renderImport() {
    var box = el('dr-import-result');
    if (!box) return;
    var result = computeImport(readImportForm());

    if (result.empty) {
      box.innerHTML =
        '<p class="result__empty">면세점·해외 구매 총액을 입력하면 예상 관부가세와 자진신고 절감액이 여기에 표시됩니다.<br />' +
        '<span class="muted">입력한 내용은 서버로 전송되지 않고 이 브라우저 안에서만 계산됩니다.</span></p>' +
        '<ul class="result__lines">' +
        '<li><span>기본 면세 한도</span><strong>$800 · 1인</strong></li>' +
        '<li><span>주류 별도 면세</span><strong>총 2L · 총 $400 이하</strong></li>' +
        '<li><span>담배·향수 별도 면세</span><strong>200개비 · 100ml</strong></li>' +
        '<li><span>자진신고 감면</span><strong>세액의 30% · 최대 20만원</strong></li>' +
        '</ul>';
      return;
    }

    var mainValue = result.declare ? result.payableDeclared : result.payableUndeclared;
    var mainLabel = result.declare ? '자진신고 시 예상 납부액' : '미신고 적발 시 예상 총액';
    var subText = result.declare
      ? '미신고 적발 시 ' + formatKrw(result.payableUndeclared) + ' (가산세 40% 포함)'
      : '자진신고하면 ' + formatKrw(result.payableDeclared) + ' (30% 경감, 최대 20만원)';

    var html = '';
    html += '<div class="result__head">';
    html += '<p class="result__label">' + mainLabel + '</p>';
    html += '<p class="result__big">' + formatKrw(mainValue) + '</p>';
    html += '<p class="result__sub">' + subText + '</p>';
    if (result.overUsd > 0) {
      html += '<p class="result__pill result__pill--warn">면세 한도 초과 ' + formatUsd(result.overUsd, 2) + ' · ' + formatKrw(result.overKrw) + '</p>';
    } else {
      html += '<p class="result__pill result__pill--ok">기본 면세 한도 안 · 남은 한도 ' + formatUsd(result.remainingUsd, 2) + '</p>';
    }
    if (result.declare && result.discount > 0) {
      html += '<p class="result__pill result__pill--ok">자진신고 감면 절감 −' + formatKrw(result.discount) + '</p>';
    }
    html += '</div>';

    html += '<ul class="result__lines">';
    if (result.currency === 'KRW') {
      html += '<li><span>구매 총액</span><strong>' + formatKrw(result.totalKrw) + ' ≈ ' + formatUsd(result.totalUsd, 2) + '</strong></li>';
    } else {
      html += '<li><span>구매 총액</span><strong>' + formatUsd(result.totalUsd, 2) + ' · ' + formatKrw(result.totalKrw) + '</strong></li>';
    }
    html += '<li><span>기본 면세 공제</span><strong>-' + formatUsd(result.allowanceUsedUsd, 2) + '</strong></li>';
    html += '<li><span>면세 초과분 (과세표준)</span><strong>' + formatUsd(result.overUsd, 2) + ' · ' + formatKrw(result.taxableKrw) + '</strong></li>';
    html += '<li><span>적용 간이세율 (' + result.categoryLabel + ')</span><strong>' + result.rate + '%</strong></li>';
    html += '<li><span>예상 관부가세</span><strong>' + formatKrw(result.tax) + '</strong></li>';
    html += '<li><span>자진신고 감면 (30%·최대 20만원)</span><strong>-' + formatKrw(result.discount) + '</strong></li>';
    html += '<li><span>자진신고 시 납부액</span><strong>' + formatKrw(result.payableDeclared) + '</strong></li>';
    html += '<li><span>미신고 가산세 (40%)</span><strong>+' + formatKrw(result.penalty) + '</strong></li>';
    html += '<li><span>미신고 적발 시 총액</span><strong>' + formatKrw(result.payableUndeclared) + '</strong></li>';
    html += '<li><span>자진신고 시 절감액</span><strong>' + formatKrw(result.savings) + '</strong></li>';
    html += '</ul>';

    html += '<h3 class="result__title">주류·담배·향수 별도 면세</h3><ul class="result__lines">';
    var alcDetail = result.alcohol.empty ? '' :
      formatNumber(result.alcohol.bottles) + '병 · ' + result.alcohol.liters.toFixed(1) + 'L · ' + formatUsd(result.alcohol.usd, 2);
    html += separateRow('주류 (2L 이하 · $400 이하 · 병 수 제한 없음)',
      result.alcohol.empty ? 'empty' : (result.alcohol.exempt ? 'ok' : 'over'), alcDetail);
    html += separateRow('담배 (200개비)',
      result.cigarettes.empty ? 'empty' : (result.cigarettes.exempt ? 'ok' : 'over'),
      result.cigarettes.empty ? '' : formatNumber(result.cigarettes.sticks) + '개비');
    html += separateRow('향수 (100ml)',
      result.perfume.empty ? 'empty' : (result.perfume.exempt ? 'ok' : 'over'),
      result.perfume.empty ? '' : formatNumber(result.perfume.ml) + 'ml');
    html += '</ul>';

    html += '<ul class="result__flags">';
    for (var f = 0; f < result.flags.length; f++) {
      html += '<li class="flag flag--' + result.flags[f].level + '">' + result.flags[f].text + '</li>';
    }
    html += '</ul>';

    box.innerHTML = html;
  }

  function resetImport() {
    if (el('dr-total')) el('dr-total').value = '1200';
    if (el('dr-category')) el('dr-category').value = 'general';
    if (el('dr-alc-bottles')) el('dr-alc-bottles').value = '2';
    if (el('dr-alc-l')) el('dr-alc-l').value = '2';
    if (el('dr-alc-usd')) el('dr-alc-usd').value = '400';
    if (el('dr-cig')) el('dr-cig').value = '200';
    if (el('dr-perfume')) el('dr-perfume').value = '100';
    if (el('dr-declare')) el('dr-declare').checked = true;
    state.currency = 'USD';
    var buttons = document.querySelectorAll('#dr-currency [data-dr-currency]');
    for (var i = 0; i < buttons.length; i++) {
      var active = buttons[i].getAttribute('data-dr-currency') === 'USD';
      buttons[i].setAttribute('aria-checked', active ? 'true' : 'false');
      buttons[i].className = 'chip chip--filter' + (active ? ' is-active' : '');
    }
    if (el('dr-total-unit')) el('dr-total-unit').textContent = 'USD';
    renderImport();
  }

  /* ---------------------------------------------------- [B] 텍스리펀 탭 */
  function renderCountryOptions() {
    var select = el('dr-country');
    if (!select) return;
    if (!select.options || !select.options.length) {
      select.innerHTML = REFUND_COUNTRIES.map(function (c) {
        return '<option value="' + c.id + '">' + c.label + ' (' + c.currency + ')</option>';
      }).join('');
    }
    select.value = state.country;
  }

  function updateCountryHints() {
    var country = findCountry(state.country);
    var note = el('dr-country-note');
    if (note) note.textContent = country.method;
    var min = el('dr-min-hint');
    if (min) min.textContent = '최소 구매액: ' + country.minLabel + ' · 부가세 ' + country.vatRate + '% · ' + country.rateLabel;
    var unit = el('dr-amount-unit');
    if (unit) unit.textContent = country.currency;
  }

  function renderCautions() {
    var list = el('dr-cautions');
    if (!list) return;
    list.innerHTML = REFUND_CAUTIONS.map(function (text) {
      var idx = text.indexOf(' — ');
      if (idx > 0) {
        return '<li><strong>' + text.slice(0, idx) + '</strong> — ' + text.slice(idx + 3) + '</li>';
      }
      return '<li>' + text + '</li>';
    }).join('');
  }

  function renderRefund() {
    var box = el('dr-refund-result');
    if (!box) return;
    var country = findCountry(state.country);
    var amountValue = el('dr-amount') ? el('dr-amount').value : '';
    var result = computeRefund({ country: state.country, amount: amountValue, rates: ratesTable() });

    if (result.empty) {
      box.innerHTML =
        '<p class="result__empty">구매 금액을 입력하면 수수료를 뺀 예상 텍스리펀 환급액이 여기에 표시됩니다.<br />' +
        '<span class="muted">' + country.label + ' · ' + country.minLabel + ' · 부가세 ' + country.vatRate + '%</span></p>' +
        '<ul class="result__lines">' +
        '<li><span>환율</span><strong>1 ' + country.currency + ' = ' + formatRate(result.rate) + '원</strong></li>' +
        '<li><span>기준</span><strong>' + country.rateLabel + '</strong></li>' +
        '</ul>';
      return;
    }

    var html = '';
    html += '<div class="result__head">';
    html += '<p class="result__label">예상 텍스리펀 실수령액 (' + result.countryLabel + ')</p>';
    if (result.eligible) {
      html += '<p class="result__big">' + formatLocal(result.refund, result.currency) + '</p>';
      html += '<p class="result__sub">≈ ' + formatKrw(result.refundKrw) + ' · 구매가의 ' + result.effectiveRate.toFixed(1) + '%</p>';
      html += '<p class="result__pill result__pill--ok">환급 가능 · 최소 구매액 충족</p>';
    } else {
      html += '<p class="result__big">환급 불가</p>';
      html += '<p class="result__sub">최소 구매액까지 ' + formatLocal(result.shortfall, result.currency) + ' 부족합니다</p>';
      html += '<p class="result__pill result__pill--warn">최소 ' + formatLocal(result.minSpend, result.currency) + ' 이상 필요</p>';
    }
    html += '</div>';

    html += '<ul class="result__lines">';
    html += '<li><span>구매 금액 (세금 포함)</span><strong>' + formatLocal(result.amount, result.currency) + '</strong></li>';
    html += '<li><span>부가세 ' + result.vatRate + '% 포함분</span><strong>' + formatLocal(result.grossVat, result.currency) + '</strong></li>';
    if (result.eligible) {
      if (result.fee > 0) {
        html += '<li><span>환급 대행·처리 수수료</span><strong>−' + formatLocal(result.fee, result.currency) + '</strong></li>';
      }
      html += '<li><span>실수령 환급액</span><strong>' + formatLocal(result.refund, result.currency) + ' ≈ ' + formatKrw(result.refundKrw) + '</strong></li>';
      html += '<li><span>실제 환급률</span><strong>' + result.effectiveRate.toFixed(1) + '%</strong></li>';
    }
    html += '<li><span>환율</span><strong>1 ' + result.currency + ' = ' + formatRate(result.rate) + '원 · ' + ratesLabel() + '</strong></li>';
    html += '</ul>';

    if (result.eligible) {
      html += '<h3 class="result__title">환급 절차</h3><ol class="dr__steps">';
      for (var s = 0; s < result.steps.length; s++) {
        html += '<li>' + result.steps[s] + '</li>';
      }
      html += '</ol>';
    }
    html += '<h3 class="result__title">' + result.countryLabel + ' 환급 시 주의사항</h3><ul class="dr__notes">';
    for (var n = 0; n < result.notes.length; n++) {
      html += '<li>' + result.notes[n] + '</li>';
    }
    html += '</ul>';
    box.innerHTML = html;
  }

  function resetRefund() {
    state.country = 'japan';
    if (el('dr-country')) el('dr-country').value = 'japan';
    if (el('dr-amount')) el('dr-amount').value = String(findCountry('japan').sample);
    updateCountryHints();
    renderRefund();
  }

  function init() {
    var section = el('dutyfree-taxrefund');
    if (!section) return;

    /* 탭 */
    var tabs = el('dr-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-dr-tab]') : null;
        if (!btn) return;
        setTab(btn.getAttribute('data-dr-tab'));
      });
      tabs.addEventListener('keydown', function (event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        var next = state.tab === 'import' ? 'refund' : 'import';
        setTab(next);
        var target = el(next === 'import' ? 'dr-tab-import' : 'dr-tab-refund');
        if (target && target.focus) target.focus();
      });
    }
    setTab('import');

    /* [A] */
    var importForm = el('dr-import-form');
    if (importForm) {
      importForm.addEventListener('input', renderImport);
      importForm.addEventListener('change', renderImport);
    }
    var currencyBox = el('dr-currency');
    if (currencyBox) {
      currencyBox.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-dr-currency]') : null;
        if (!btn) return;
        setCurrency(btn.getAttribute('data-dr-currency'), true);
      });
    }
    var importReset = el('dr-import-reset');
    if (importReset) importReset.addEventListener('click', resetImport);
    renderImport();

    /* [B] */
    renderCountryOptions();
    renderCautions();
    state.country = 'japan';
    if (el('dr-amount') && !el('dr-amount').value) el('dr-amount').value = String(findCountry('japan').sample);
    updateCountryHints();
    renderRefund();

    var countrySelect = el('dr-country');
    if (countrySelect) {
      countrySelect.addEventListener('change', function () {
        state.country = countrySelect.value;
        if (el('dr-amount')) el('dr-amount').value = String(findCountry(state.country).sample);
        updateCountryHints();
        renderRefund();
      });
    }
    var refundForm = el('dr-refund-form');
    if (refundForm) {
      refundForm.addEventListener('input', renderRefund);
      refundForm.addEventListener('change', renderRefund);
    }
    var refundReset = el('dr-refund-reset');
    if (refundReset) refundReset.addEventListener('click', resetRefund);

    /* fx.js 가 환율을 새로 받으면 이 계산기의 환산 금액도 다시 그립니다. */
    var prev = g.AirpickOnFxRates;
    g.AirpickOnFxRates = function (fxState) {
      if (typeof prev === 'function' && prev !== g.AirpickOnFxRates) {
        try { prev(fxState); } catch (e) { /* 다른 도구 오류가 텍스리펀 계산을 막지 않게 */ }
      }
      if (el('dr-panel-import')) renderImport();
      if (el('dr-panel-refund')) renderRefund();
    };
  }

  g.DutyRefundUI = { init: init, setTab: setTab, renderImport: renderImport, renderRefund: renderRefund, state: state };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
