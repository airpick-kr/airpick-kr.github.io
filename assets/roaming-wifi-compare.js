/* =========================================================================
   에어픽(AirPick) · 통신사 로밍 vs 해외 eSIM vs 포켓와이파이 3종 손익 비교기
   -------------------------------------------------------------------------
   · 여행지 9개국 · 여행 일수 1~30일 · 함께 쓰는 인원 1~5명 ·
     하루 데이터 사용량(가벼움 1GB / 보통 2~3GB / 넉넉 5GB 이상·무제한) ·
     한국 번호 인증(문자·전화) 필요 여부를 고르면
     통신사 로밍 / 해외 eSIM / 포켓와이파이 1대의 전체·1인 비용과
     1순위 추천 조합을 계산합니다.
   · 기준일 2026-12-20. 값의 출처
       - 통신사 로밍: SK텔레콤 T로밍·KT 로밍·LG유플러스 로밍패스 2026년 12월
         공식 요금(부가세 포함) — assets/roaming-esim.js 와 같은 요금표
       - eSIM: 국내 판매처 공개 판매가 중 최저가(2026-12-18 기준, 쿠폰 제외)
         를 일수 구간별(1·3·5·7·10·14·30일 상품)로 정리
       - 포켓와이파이: 와이파이도시락·글로벌와이파이 공개 일일 요금
   · 금액은 참고값이며 프로모션·판매처·환율에 따라 달라집니다.
   · (tests/roaming-wifi-compare.test.js 에서 검증)
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';

  var DAYS_MIN = 1;
  var DAYS_MAX = 30;
  var PEOPLE_MIN = 1;
  var PEOPLE_MAX = 5;

  var TIERS = [
    { id: 'light', label: '가벼움', desc: '하루 1GB', short: '1GB/일', perDayGB: 1 },
    { id: 'normal', label: '보통', desc: '하루 2~3GB', short: '2~3GB/일', perDayGB: 2 },
    { id: 'heavy', label: '넉넉', desc: '하루 5GB 이상·무제한', short: '5GB+/무제한', perDayGB: 5 }
  ];

  /* eSIM 일수 구간: 1일 / 2~3일 / 4~5일 / 6~7일 / 8~10일 / 11~14일 / 15~30일 */
  var BANDS = [1, 3, 5, 7, 10, 14, 30];

  /* 가격 순서: [가벼움, 보통, 넉넉] */
  var COUNTRIES = [
    {
      id: 'jp', label: '일본', note: '도쿄·오사카·삿포로·오키나와',
      esim: {
        1: [900, 1400, 4200],
        3: [1300, 2000, 7900],
        5: [2100, 3100, 12500],
        7: [3200, 4600, 18600],
        10: [4500, 6900, 24900],
        14: [6800, 10100, 43200],
        30: [12000, 26000, 58000]
      },
      wifi: {
        perDay: { light: 3200, normal: 3200, heavy: 4900 },
        longFrom: 6,
        longPerDay: { 3200: 2600, 4900: 3900 },
        label: '와이파이도시락 일본 (2GB/일 · 무제한)',
        note: '6일째부터 2,600원·3,900원으로 내려갑니다.'
      },
      deposit: '보증금 10만~15만원'
    },
    {
      id: 'vn', label: '베트남', note: '다낭·하노이·호찌민',
      esim: {
        1: [800, 1200, 3500],
        3: [1100, 1900, 8300],
        5: [2000, 3300, 13700],
        7: [2800, 4700, 19200],
        10: [4300, 7000, 28400],
        14: [7100, 10500, 39800],
        30: [11000, 24000, 48000]
      },
      wifi: {
        perDay: { light: 2800, normal: 4640, heavy: 4640 },
        label: '글로벌와이파이 베트남 (1GB · 무제한)',
        note: '1GB 2,800원 · 무제한 4,640원 기준이라 보통·넉넉 구간은 무제한 상품으로 계산합니다.'
      },
      deposit: '보증금 10만~15만원'
    },
    {
      id: 'th', label: '태국', note: '방콕·푸켓·치앙마이',
      esim: {
        1: [800, 1200, 3500],
        3: [1100, 1900, 8300],
        5: [2000, 3300, 13700],
        7: [2800, 4700, 19200],
        10: [4300, 7000, 28400],
        14: [7100, 10500, 39800],
        30: [11000, 24000, 48000]
      },
      wifi: {
        perDay: { light: 3000, normal: 5000, heavy: 5000 },
        label: '태국 포켓와이파이 (1GB · 무제한)',
        note: '태국·필리핀은 3,000~5,500원대로 조금 더 비쌉니다.'
      },
      deposit: '보증금 10만~15만원'
    },
    {
      id: 'tw', label: '대만', note: '타이베이·가오슝·타이중',
      esim: {
        1: [900, 1400, 3800],
        3: [1400, 2000, 6700],
        5: [2100, 3200, 10500],
        7: [2900, 4500, 14500],
        10: [4000, 6200, 20500],
        14: [6900, 10400, 39400],
        30: [11000, 22000, 42000]
      },
      wifi: {
        perDay: { light: 2900, normal: 5500, heavy: 5500 },
        label: '대만 포켓와이파이 (2GB · 무제한)',
        note: '대만은 2,900원~, 홍콩·마카오는 5,500원~입니다.'
      },
      deposit: '보증금 10만~15만원'
    },
    {
      id: 'us', label: '미국', note: '뉴욕·LA·샌프란시스코·하와이',
      esim: {
        1: [1600, 2800, 7000],
        3: [2600, 4400, 11900],
        5: [4200, 7100, 15400],
        7: [5700, 9600, 19400],
        10: [6700, 11400, 28400],
        14: [10100, 16900, 36900],
        30: [16000, 34000, 60000]
      },
      wifi: {
        perDay: { light: 4900, normal: 4900, heavy: 7900 },
        label: '와이파이도시락 미국·하와이 (2GB/일 · 무제한)',
        note: '괌·사이판은 미국 본토용 상품으로 쓸 수 없어 별도 상품을 예약해야 합니다.'
      },
      deposit: '보증금 10만~15만원'
    },
    {
      id: 'eu', label: '유럽', note: '프랑스·이탈리아·스페인·독일 등 40여 개국',
      esim: {
        1: [1500, 2200, 7500],
        3: [2500, 2900, 14200],
        5: [3400, 4500, 17600],
        7: [4800, 6300, 23900],
        10: [6900, 8500, 33500],
        14: [9900, 13000, 49600],
        30: [15000, 36000, 68000]
      },
      wifi: {
        perDay: { light: 5042, normal: 5958, heavy: 11733 },
        label: '글로벌와이파이 유럽 37개국 (500MB·1GB·무제한)',
        note: '500MB 5,042원 · 1GB 5,958원 · 무제한 11,733원 기준입니다.'
      },
      deposit: '보증금 10만~15만원'
    },
    {
      id: 'hk', label: '홍콩', note: '홍콩·마카오',
      esim: {
        1: [900, 1400, 3800],
        3: [1400, 2000, 6700],
        5: [2100, 3200, 10500],
        7: [2900, 4500, 14500],
        10: [4000, 6200, 20500],
        14: [6900, 10400, 39400],
        30: [11000, 22000, 42000]
      },
      wifi: {
        perDay: { light: 5500, normal: 5500, heavy: 5500 },
        label: '홍콩 포켓와이파이 (무제한)',
        note: '홍콩은 5,500원~입니다.'
      },
      deposit: '보증금 10만~15만원'
    },
    {
      id: 'sg', label: '싱가포르', note: '싱가포르',
      esim: {
        1: [900, 1300, 3800],
        3: [1200, 2100, 8000],
        5: [2200, 3600, 13000],
        7: [3000, 4900, 18000],
        10: [4300, 7200, 26000],
        14: [7000, 11000, 36000],
        30: [11500, 25000, 45000]
      },
      wifi: {
        perDay: { light: 5000, normal: 6500, heavy: 6500 },
        label: '싱가포르 포켓와이파이 (1GB · 무제한)',
        note: '싱가포르는 5,000~6,500원대입니다.'
      },
      deposit: '보증금 10만~15만원'
    },
    {
      id: 'au', label: '호주', note: '시드니·멜버른·브리즈번',
      esim: {
        1: [1300, 2000, 5000],
        3: [2000, 3900, 8500],
        5: [3000, 5900, 12000],
        7: [4200, 7800, 16000],
        10: [6000, 11000, 23000],
        14: [8500, 15500, 32000],
        30: [14000, 27000, 52000]
      },
      wifi: {
        perDay: { light: 4900, normal: 7900, heavy: 9900 },
        label: '호주 포켓와이파이 (1GB · 무제한)',
        note: '호주는 4,900~9,900원대입니다.'
      },
      deposit: '보증금 10만~15만원'
    }
  ];

  var CARRIERS = ['skt', 'kt', 'lgu'];
  var CARRIER_LABELS = { skt: 'SK텔레콤', kt: 'KT', lgu: 'LG유플러스' };

  /* 통신사 로밍 상품 — 2026년 12월 공식 요금(부가세 포함).
     unit: 'day'(하루 단위) | 'trip'(기간 상품)
     tiers: 이 상품으로 감당할 수 있는 하루 데이터 구간
     shareUpTo / shareFee: 데이터 함께 쓰기(대표 1명 결제, 최대 5명)
     regions: 특정 국가 전용 상품이면 국가 id 목록 */
  var PRODUCTS = [
    /* SK텔레콤 */
    { id: 'skt-auto', carrier: 'skt', name: '자동안심 T로밍(하루 5,000원 상한)', unit: 'day', price: 5000,
      tiers: ['light'], note: '하루 5,000원 상한 · 초과분 200kbps', shareUpTo: 1 },
    { id: 'skt-one500', carrier: 'skt', name: 'OnePass 500 기본형', unit: 'day', price: 9900,
      tiers: ['light'], note: '하루 500MB 뒤 400kbps', shareUpTo: 1 },
    { id: 'skt-datavip', carrier: 'skt', name: 'OnePass Data VIP 기본형', unit: 'day', price: 17600,
      tiers: ['normal', 'heavy'], note: '하루 5GB 뒤 400kbps', shareUpTo: 1 },
    { id: 'skt-vip', carrier: 'skt', name: 'OnePass VIP', unit: 'day', price: 19000,
      tiers: ['normal', 'heavy'], note: '하루 5GB + 음성 무제한', shareUpTo: 1 },
    { id: 'skt-baro3', carrier: 'skt', name: 'baro 3GB', unit: 'trip', price: 29000, days: 30, gb: 3,
      shareUpTo: 5, shareFee: 3000, note: '30일 · 소진 후 400kbps · 가족로밍 +3,000원' },
    { id: 'skt-baro8', carrier: 'skt', name: 'baro 8GB', unit: 'trip', price: 39000, days: 30, gb: 8,
      unlimited: true, shareUpTo: 5, shareFee: 3000, note: '30일 · 소진 후 최대 1Mbps · 가족로밍 +3,000원' },
    { id: 'skt-baro16', carrier: 'skt', name: 'baro 16GB', unit: 'trip', price: 59000, days: 30, gb: 16,
      unlimited: true, shareUpTo: 5, shareFee: 3000, note: '30일 · 소진 후 최대 1Mbps' },
    { id: 'skt-baro32', carrier: 'skt', name: 'baro 32GB', unit: 'trip', price: 79000, days: 30, gb: 32,
      unlimited: true, shareUpTo: 5, shareFee: 3000, note: '30일 · 소진 후 최대 1Mbps' },
    { id: 'skt-baro64', carrier: 'skt', name: 'baro 64GB', unit: 'trip', price: 99000, days: 30, gb: 64,
      unlimited: true, shareUpTo: 5, shareFee: 3000, note: '30일 · 소진 후 최대 1Mbps' },

    /* KT */
    { id: 'kt-day1', carrier: 'kt', name: '하루종일 로밍 베이직', unit: 'day', price: 11000,
      tiers: ['light'], note: '하루 1GB 뒤 400Kbps 이하', shareUpTo: 1 },
    { id: 'kt-auto', carrier: 'kt', name: '기본 데이터 로밍(하루 11,000원 상한)', unit: 'day', price: 11000,
      tiers: ['light'], note: '제휴국 하루 11,000원 상한 · 200Kbps', shareUpTo: 1 },
    { id: 'kt-day2', carrier: 'kt', name: '하루종일 로밍 플러스', unit: 'day', price: 13000,
      tiers: ['light', 'normal'], note: '하루 2GB 뒤 400Kbps 이하', shareUpTo: 1 },
    { id: 'kt-day5', carrier: 'kt', name: '하루종일 로밍 프리미엄', unit: 'day', price: 15000,
      tiers: ['normal', 'heavy'], note: '하루 5GB + 음성 무제한 · 69개국', shareUpTo: 1 },
    { id: 'kt-share5', carrier: 'kt', name: '함께 쓰는 로밍 5GB', unit: 'trip', price: 33000, days: 30, gb: 5,
      shareUpTo: 5, shareFee: 0, note: '30일 · 최대 5명 · 서브 회선 0원' },
    { id: 'kt-share10', carrier: 'kt', name: '함께 쓰는 로밍 10GB', unit: 'trip', price: 44000, days: 30, gb: 10,
      shareUpTo: 5, shareFee: 0, note: '30일 · 최대 5명 · 서브 회선 0원' },
    { id: 'kt-share20', carrier: 'kt', name: '함께 쓰는 로밍 20GB', unit: 'trip', price: 66000, days: 30, gb: 20,
      shareUpTo: 5, shareFee: 0, note: '30일 · 최대 5명 · 서브 회선 0원' },
    { id: 'kt-share40', carrier: 'kt', name: '함께 쓰는 로밍 40GB', unit: 'trip', price: 77000, days: 30, gb: 40,
      unlimited: true, shareUpTo: 5, shareFee: 0, note: '30일 · 최대 5명 · 소진 후 400Kbps 이하' },
    { id: 'kt-jp', carrier: 'kt', name: '중국/일본 알뜰 로밍 3GB+음성 30분', unit: 'trip', price: 25000, days: 5, gb: 3,
      regions: ['jp'], shareUpTo: 1, note: '5일 · 1인 전용' },
    { id: 'kt-sea', carrier: 'kt', name: '동남아 알뜰 로밍 3GB+음성 30분', unit: 'trip', price: 25000, days: 7, gb: 3,
      regions: ['vn', 'th', 'sg'], shareUpTo: 1, note: '7일 · 1인 전용' },

    /* LG유플러스 */
    { id: 'lg-auto', carrier: 'lgu', name: '해외 데이터 안심옵션(하루 5,500원 상한)', unit: 'day', price: 5500,
      tiers: ['light'], note: '현지 수도 시간 기준 · 상한 뒤 400Kbps', shareUpTo: 1 },
    { id: 'lg-pass4', carrier: 'lgu', name: '로밍패스 4GB', unit: 'trip', price: 29000, days: 30, gb: 4,
      shareUpTo: 5, shareFee: 3000, note: '30일 · 83개국 · 결합가족 +3,000원(최대 5인)' },
    { id: 'lg-pass13', carrier: 'lgu', name: '로밍패스 13GB', unit: 'trip', price: 44000, days: 30, gb: 13,
      shareUpTo: 5, shareFee: 3000, note: '30일 · 83개국' },
    { id: 'lg-pass25', carrier: 'lgu', name: '로밍패스 25GB', unit: 'trip', price: 59000, days: 30, gb: 25,
      shareUpTo: 5, shareFee: 3000, note: '30일 · 83개국' },
    { id: 'lg-pass49', carrier: 'lgu', name: '로밍패스 49GB', unit: 'trip', price: 79000, days: 30, gb: 49,
      unlimited: true, shareUpTo: 5, shareFee: 3000, note: '30일 · 83개국 · 소진 후 400kbps' },
    { id: 'lg-zero', carrier: 'lgu', name: '제로 프리미엄(하루)', unit: 'day', price: 13200,
      tiers: ['normal', 'heavy'], note: '하루 4GB + 음성 무제한 · 83개국', shareUpTo: 1 }
  ];

  /* ------------------------------------------------------------- 공통 유틸 */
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

  function clampDays(value) {
    var n = Math.round(Number(value));
    if (!isFinite(n)) return 5;
    if (n < DAYS_MIN) return DAYS_MIN;
    if (n > DAYS_MAX) return DAYS_MAX;
    return n;
  }

  function clampPeople(value) {
    var n = Math.round(Number(value));
    if (!isFinite(n)) return 1;
    if (n < PEOPLE_MIN) return PEOPLE_MIN;
    if (n > PEOPLE_MAX) return PEOPLE_MAX;
    return n;
  }

  function bandForDays(days) {
    var d = clampDays(days);
    for (var i = 0; i < BANDS.length; i++) {
      if (d <= BANDS[i]) return BANDS[i];
    }
    return 30;
  }

  function countryById(id) {
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].id === id) return COUNTRIES[i];
    return COUNTRIES[0];
  }

  function tierById(id) {
    for (var i = 0; i < TIERS.length; i++) if (TIERS[i].id === id) return TIERS[i];
    return TIERS[1];
  }

  function tierIndex(id) {
    for (var i = 0; i < TIERS.length; i++) if (TIERS[i].id === id) return i;
    return 1;
  }

  /* --------------------------------------------------------------- eSIM */
  function esimPrice(countryId, days, tierId) {
    var country = countryById(countryId);
    var band = bandForDays(days);
    var row = country.esim[band] || country.esim[7];
    return row[tierIndex(tierId)];
  }

  /* ------------------------------------------------------- 포켓와이파이 */
  function wifiCost(countryId, days, tierId) {
    var country = countryById(countryId);
    var d = clampDays(days);
    var tier = tierById(tierId);
    var w = country.wifi;
    var per = w.perDay[tier.id] || w.perDay.normal;
    if (w.longFrom && d >= w.longFrom) {
      var normalDays = w.longFrom - 1;
      var longDays = d - normalDays;
      var longPrice = w.longPerDay[per] || per;
      return per * normalDays + longPrice * longDays;
    }
    return per * d;
  }

  /* --------------------------------------------------------- 통신사 로밍 */
  function covers(product, ctx) {
    if (product.regions && product.regions.indexOf(ctx.country) < 0) return false;
    if (product.days && ctx.days > product.days) return false;
    return true;
  }

  function perPersonPerDay(product, ctx) {
    var share = ctx.people > 1 && product.shareUpTo >= ctx.people;
    var totalGb = product.gb || 0;
    if (!totalGb) return 0;
    var divisor = ctx.days * (share ? ctx.people : 1);
    return totalGb / divisor;
  }

  function sufficient(product, ctx) {
    if (product.tiers) return product.tiers.indexOf(ctx.tier) >= 0;
    var tier = tierById(ctx.tier);
    if (tier.id === 'heavy') return !!product.unlimited;
    return (perPersonPerDay(product, ctx) + 1e-9) >= tier.perDayGB;
  }

  function productTotal(product, ctx) {
    var people = ctx.people;
    if (product.unit === 'day') return product.price * ctx.days * people;
    if (people > 1 && product.shareUpTo >= people) {
      return product.price + (product.shareFee || 0);
    }
    return product.price * people;
  }

  function bestProductFor(carrier, ctx) {
    var best = null;
    var fallback = null;
    var group = ctx.people > 1;
    for (var i = 0; i < PRODUCTS.length; i++) {
      var p = PRODUCTS[i];
      if (p.carrier !== carrier) continue;
      if (!covers(p, ctx)) continue;
      if (group && p.shareUpTo < ctx.people) continue;
      var total = productTotal(p, ctx);
      if (sufficient(p, ctx)) {
        if (best === null || total < best.total) best = { product: p, total: total, slow: false };
      } else {
        var depth = perPersonPerDay(p, ctx);
        if (fallback === null || depth > fallback.depth + 1e-9 ||
            (Math.abs(depth - fallback.depth) < 1e-9 && total < fallback.total)) {
          fallback = { product: p, total: total, slow: true, depth: depth };
        }
      }
    }
    return best || fallback;
  }

  /* ------------------------------------------------------------ 계산기 */
  function computeRwc(options) {
    var opts = options || {};
    var country = countryById(opts.country);
    var days = clampDays(opts.days === undefined ? 5 : opts.days);
    var tier = tierById(opts.tier);
    var people = clampPeople(opts.people);
    var needKorean = opts.korean === 'need' || opts.korean === true;
    var ctx = { country: country.id, days: days, tier: tier.id, people: people };
    var band = bandForDays(days);
    var esimUnit = esimPrice(country.id, days, tier.id);
    var wifiUnit = wifiCost(country.id, days, tier.id);

    /* 통신사 3사 중 가장 싼 상품 */
    var bestCarrier = null;
    for (var i = 0; i < CARRIERS.length; i++) {
      var carrier = CARRIERS[i];
      var found = bestProductFor(carrier, ctx);
      if (!found) continue;
      if (bestCarrier === null || found.total < bestCarrier.total ||
          (found.slow === false && bestCarrier.slow === true)) {
        bestCarrier = { carrier: carrier, product: found.product, total: found.total, slow: !!found.slow };
      }
    }
    var roamingTotal = bestCarrier ? roundWon(bestCarrier.total) : 0;
    var roamingNote = bestCarrier
      ? (bestCarrier.slow ? '고속 데이터가 모자라 소진 후 저속으로 씁니다 · ' : '') +
        bestCarrier.product.note + ' · 번호 그대로(인증 문자·전화 수신)'
      : '이 조합에 맞는 로밍 상품이 없습니다';

    var rows = [
      {
        id: 'roaming',
        label: '통신사 로밍',
        product: bestCarrier ? CARRIER_LABELS[bestCarrier.carrier] + ' · ' + bestCarrier.product.name : '—',
        note: roamingNote,
        total: roamingTotal,
        perPerson: roundWon(roamingTotal / people),
        eligible: true,
        short: !!(bestCarrier && bestCarrier.slow)
      },
      {
        id: 'esim',
        label: needKorean ? '듀얼심 eSIM (각자 1개)' : '해외 eSIM (각자 1개)',
        product: country.label + ' eSIM · ' + tier.label + ' · ' + band + '일 상품',
        note: needKorean
          ? 'QR 미리 설치 · 한국 유심은 그대로 두고 데이터만 eSIM(듀얼심 기기) — 한국 번호 문자 무료 수신'
          : 'QR로 미리 설치 · 공항 수령·반납 없음 · 현지 접속 순간 개통',
        total: roundWon(esimUnit * people),
        perPerson: roundWon(esimUnit),
        eligible: true,
        short: false
      },
      {
        id: 'wifi',
        label: '포켓와이파이 1대',
        product: country.wifi.label,
        note: (needKorean ? '한국 번호 인증이 중요하면 1순위에서 제외 · ' : '') +
          '최대 5대 연결(2~3대 권장) · 공항 수령·반납 · ' + country.deposit + '(반납 시 환급)',
        total: roundWon(wifiUnit),
        perPerson: roundWon(wifiUnit / people),
        eligible: !needKorean,
        short: false
      }
    ];

    var ranked = rows.filter(function (row) { return row.eligible; });
    ranked.sort(function (a, b) { return a.total - b.total; });
    var bestRow = ranked[0];
    var secondRow = ranked[1] || null;

    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      row.diff = row.total - bestRow.total;
      row.isBest = row.id === bestRow.id;
      var rankIndex = ranked.indexOf(row);
      row.rank = rankIndex >= 0 ? rankIndex + 1 : 0;
    }

    var result = {
      country: country,
      days: days,
      band: band,
      tier: tier,
      people: people,
      needKorean: needKorean,
      rows: rows,
      bestId: bestRow.id,
      best: bestRow,
      secondId: secondRow ? secondRow.id : '',
      saving: secondRow ? secondRow.total - bestRow.total : 0,
      badge: { tag: '1순위 추천', label: bestRow.label },
      combo: buildCombo(bestRow, secondRow, ctx, country, tier, needKorean),
      pros: buildPros(country, needKorean),
      tips: buildTips(bestRow, ctx, country, tier, needKorean, bestCarrier)
    };
    result.summary = summaryText(result);
    return result;
  }

  function comboHeadline(ctx, country, tier) {
    return country.label + ' · ' + ctx.days + '일 · ' + ctx.people + '명 · ' + tier.label + '(' + tier.short + ')';
  }

  function buildCombo(bestRow, secondRow, ctx, country, tier, needKorean) {
    var title = bestRow.label + ' — ' + comboHeadline(ctx, country, tier) +
      (needKorean ? ' · 한국 번호 인증 필요' : '');
    var detail = '총 ' + formatWon(bestRow.total) + '(1인 ' + formatWon(bestRow.perPerson) + ')';
    if (bestRow.id === 'roaming') detail += ' · ' + bestRow.product;
    else if (bestRow.id === 'wifi') detail += ' · ' + bestRow.product;
    else detail += ' · ' + bestRow.product;
    if (secondRow) {
      var secondName = secondRow.label.charAt(secondRow.label.length - 1) === ')' ? secondRow.label + ' ' : secondRow.label + '(';
      detail += '. 2순위 ' + secondName + formatWon(secondRow.total) + (secondName.charAt(secondName.length - 1) === '(' ? ')' : '') + '보다 ';
      detail += secondRow.total > bestRow.total ? formatWon(secondRow.total - bestRow.total) + ' 아낍니다.' : '같은 금액입니다.';
    }
    detail += ' ' + bestRow.note + '.';
    return { title: title, detail: detail };
  }

  function buildPros(country, needKorean) {
    return [
      {
        id: 'roaming',
        label: '통신사 로밍',
        items: [
          { k: '배터리·무게', v: '없음 — 폰 하나로 끝' },
          { k: '한국 번호', v: '번호 그대로 · 문자·전화 모두 받음' },
          { k: '속도', v: '현지 제휴망 · 요금제 소진 후 400kbps~1Mbps' },
          { k: '분실·보증금', v: '없음' },
          { k: '준비', v: '출국 전 앱·114 가입, 도착 후 데이터 로밍 켜기' }
        ]
      },
      {
        id: 'esim',
        label: needKorean ? '듀얼심 eSIM' : '해외 eSIM',
        items: [
          { k: '배터리·무게', v: '없음 — 폰 안의 두 번째 회선' },
          { k: '한국 번호', v: needKorean ? '한국 유심 유지(듀얼심) · 문자 무료 수신' : '데이터 전용이 대부분 · 듀얼심이면 번호 유지' },
          { k: '속도', v: '현지 로컬망 상품이 빠름 · 무제한은 하루 한도 후 저속' },
          { k: '분실·보증금', v: '없음(분실 시 재구매)' },
          { k: '준비', v: '집 와이파이에서 QR 사전 설치 · 공항 반납 없음' }
        ]
      },
      {
        id: 'wifi',
        label: '포켓와이파이 1대',
        items: [
          { k: '배터리·무게', v: '매일 충전 · 150~220g 추가' },
          { k: '한국 번호', v: '한국 유심 그대로 · 문자 무료, 거는 전화는 로밍 요금' },
          { k: '속도', v: '인원이 나눠 쓰면 느려짐 · 제공량 후 저속' },
          { k: '분실·보증금', v: '분실·침수 시 10만~15만원 배상 · ' + country.deposit },
          { k: '준비', v: '공항 카운터 수령·반납 · 최대 5대 연결(2~3대 권장)' }
        ]
      }
    ];
  }

  function buildTips(bestRow, ctx, country, tier, needKorean, bestCarrier) {
    var tips = [];
    if (needKorean && bestRow.id === 'esim') {
      tips.push('듀얼심 설정 — 셀룰러 데이터는 eSIM, 한국 유심의 데이터 로밍은 끔, 셀룰러 데이터 전환 허용은 끔으로 두세요. 인증 문자는 한국 유심으로 무료로 오고 데이터 요금은 eSIM으로만 나갑니다.');
      tips.push('eSIM을 쓰려면 아이폰 XS·XR 이후, 갤럭시 S20 이후와 플립·폴드 대부분이 필요합니다. 중국·홍콩에서 산 일부 모델은 eSIM이 빠져 있을 수 있으니 출국 전에 기기 설정에서 확인하세요.');
    } else if (needKorean && bestRow.id === 'roaming') {
      tips.push('번호를 그대로 쓰니 인증 문자와 전화가 모두 됩니다. 귀국 후 로밍 요금제가 자동으로 이어지지 않게 해지 여부를 확인하세요.');
      tips.push('통신사 로밍은 상품에 따라 고속 데이터를 다 쓰면 400kbps~1Mbps로 느려집니다. 하루 데이터와 여행 일수를 넉넉히 보고 고르세요.');
    } else if (needKorean) {
      tips.push('한국 번호로 인증 문자·전화를 받아야 하면 통신사 로밍(번호 유지)이나 듀얼심 eSIM(한국 유심 유지)이 편합니다. 포켓와이파이는 데이터를 나눠 쓰는 용도로만 비교하세요.');
    }
    if (bestRow.id === 'wifi' && ctx.people >= 4 && tier.id === 'heavy') {
      tips.push('넉넉(무제한) 구간에서 4~5명이 기기 1대로 영상까지 보면 속도가 크게 떨어집니다. 포켓와이파이 2대나 데이터를 많이 쓰는 사람만 eSIM을 따로 사는 조합을 비교하세요.');
    } else if (bestRow.id === 'wifi' && ctx.people >= 3) {
      tips.push('포켓와이파이는 최대 5대까지 연결되지만 업체는 2~3대를 권장합니다. 4명 이상이면 기기 1대와 eSIM 1~2개를 섞는 편이 빠를 때가 있습니다.');
    }
    if (bestRow.id === 'roaming' && ctx.people > 1) {
      tips.push('2명 이상이면 통신사 데이터 함께 쓰기(대표 1명 결제)가 유리합니다. KT 함께 쓰는 로밍은 서브 회선 0원, SK텔레콤 가족로밍·LG유플러스 결합가족은 +3,000원입니다.');
    }
    if (bestCarrier && bestCarrier.slow) {
      tips.push('가장 싼 통신사 상품은 이 데이터 사용량을 빠르게 채우지 못해 소진 후 저속으로 이어 쓰는 상품입니다. 고속을 유지하려면 한 단계 위 요금제를 보세요.');
    }
    if (ctx.tier === 'heavy' || ctx.tier === 'normal') {
      tips.push('통신사·eSIM의 ‘무제한’은 대부분 하루 3~5GB를 넘으면 400kbps 안팎으로 낮아집니다. 하루 제공량을 먼저 확인하세요.');
    }
    tips.push('금액은 2026-12-20 기준 공개 요금의 참고값입니다. 프로모션·판매처·환율에 따라 달라지므로 결제 화면의 최종 금액을 확인하세요.');
    return tips.slice(0, 4);
  }

  function summaryText(result) {
    var r = result || computeRwc({});
    var lines = [];
    lines.push('[에어픽] 통신 3방식 비교 — ' + comboHeadline({ days: r.days, people: r.people }, r.country, r.tier) +
      ' · 한국 번호 인증 ' + (r.needKorean ? '필요' : '필요 없음'));
    lines.push('1순위 추천: ' + r.best.label + (r.best.product ? ' (' + r.best.product + ')' : '') +
      ' — 총 ' + formatWon(r.best.total) + ' · 1인 ' + formatWon(r.best.perPerson));
    for (var i = 0; i < r.rows.length; i++) {
      var row = r.rows[i];
      var diff = row.isBest ? '최저' : (row.diff > 0 ? '+' + formatWon(row.diff) : formatWon(row.diff));
      if (!row.isBest && !row.eligible) diff += ' (1순위 제외)';
      lines.push('· ' + row.label + ' (' + row.product + '): 총 ' + formatWon(row.total) +
        ' · 1인 ' + formatWon(row.perPerson) + ' · ' + diff + (row.eligible ? '' : ' · 인증 필요 시 제외'));
    }
    lines.push('참고: ' + r.tips[0]);
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------- 화면 */
  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function resultHTML(result) {
    var badge = '<div class="rwc__top">' +
      '<span class="rwc__badge">' + esc(result.badge.tag) + ' · ' + esc(result.badge.label) + '</span>' +
      '<p class="rwc__combo">' + esc(result.combo.title) + '</p>' +
      '<p class="rwc__detail">' + esc(result.combo.detail) + '</p>' +
    '</div>';

    var rows = result.rows.map(function (row) {
      var cls = 'rwc__tr' + (row.isBest ? ' rwc__tr--best' : '') + (row.eligible ? '' : ' rwc__tr--muted') + (row.short ? ' rwc__tr--short' : '');
      var tag = row.isBest ? ' <span class="rwc__tag">1순위</span>' : '';
      var diff = row.isBest ? '최저' : (row.diff > 0 ? '+' + formatWon(row.diff) : formatWon(row.diff));
      return '<tr class="' + cls + '">' +
        '<th scope="row">' + esc(row.label) + tag +
          '<span class="rwc__note">' + esc(row.product) + '<br>' + esc(row.note) + '</span>' +
        '</th>' +
        '<td data-label="전체"><strong>' + esc(formatWon(row.total)) + '</strong></td>' +
        '<td data-label="1인">' + esc(formatWon(row.perPerson)) + '</td>' +
        '<td data-label="최저 대비">' + esc(diff) + '</td>' +
      '</tr>';
    }).join('');

    var table = '<div class="rwc__table-wrap">' +
      '<table class="rwc__table">' +
        '<caption class="sr-only">' + esc(result.country.label) + ' ' + result.days + '일 ' + result.people + '명 ' +
          esc(result.tier.label) + ' 기준 방법별 예상 통신 비용</caption>' +
        '<thead><tr><th scope="col">방식</th><th scope="col">전체</th><th scope="col">1인</th><th scope="col">최저 대비</th></tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>' +
    '</div>';

    var shortLegend = result.rows.some(function (row) { return row.short; })
      ? '<p class="rwc__legend">‘저속’은 그 조합으로는 하루 사용량을 다 채우지 못해 데이터를 먼저 소진하고 저속으로 이어 쓰는 상품입니다. 최저 비교에서는 빼 두었습니다.</p>'
      : '';

    var pros = '<div class="rwc__pros">' + result.pros.map(function (card) {
      var items = card.items.map(function (item) {
        return '<li><span class="rwc__k">' + esc(item.k) + '</span><span class="rwc__v">' + esc(item.v) + '</span></li>';
      }).join('');
      var bestCls = card.id === result.bestId ? ' rwc__card--best' : '';
      return '<section class="rwc__card' + bestCls + '">' +
        '<h3 class="rwc__card-title">' + esc(card.label) + '</h3>' +
        '<ul class="rwc__items">' + items + '</ul>' +
      '</section>';
    }).join('') + '</div>';

    var tips = '<ul class="rwc__tips">' + result.tips.map(function (tip) {
      return '<li>' + esc(tip) + '</li>';
    }).join('') + '</ul>';

    return badge + table + shortLegend + pros + tips;
  }

  /* ------------------------------------------------------------- 상태·바인딩 */
  var state = { country: 'jp', days: 5, people: 1, tier: 'normal', korean: 'none' };
  var api = {
    UPDATED: UPDATED,
    DAYS_MIN: DAYS_MIN,
    DAYS_MAX: DAYS_MAX,
    PEOPLE_MIN: PEOPLE_MIN,
    PEOPLE_MAX: PEOPLE_MAX,
    BANDS: BANDS,
    TIERS: TIERS,
    COUNTRIES: COUNTRIES,
    CARRIERS: CARRIERS,
    CARRIER_LABELS: CARRIER_LABELS,
    PRODUCTS: PRODUCTS,
    bandForDays: bandForDays,
    clampDays: clampDays,
    clampPeople: clampPeople,
    countryById: countryById,
    tierById: tierById,
    formatWon: formatWon,
    esimPrice: esimPrice,
    wifiCost: wifiCost,
    bestProductFor: bestProductFor,
    computeRwc: computeRwc,
    computeRoamingWifi: computeRwc,
    summaryText: summaryText,
    resultHTML: resultHTML
  };

  function fillCountrySelect() {
    var sel = el('rwc-country');
    if (!sel) return;
    if (sel.options && sel.options.length === COUNTRIES.length) return;
    sel.innerHTML = COUNTRIES.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.label) + '</option>';
    }).join('');
  }

  function syncAll() {
    var sel = el('rwc-country');
    if (sel) sel.value = state.country;
    var days = el('rwc-days');
    if (days) days.value = String(state.days);
    var note = el('rwc-country-note');
    if (note) {
      var c = countryById(state.country);
      note.textContent = c.note + ' 기준 · eSIM ' + (bandForDays(state.days) === 30 && state.days > 14 ? '30일' : bandForDays(state.days) + '일') + ' 상품 가격';
    }
    var daysHint = el('rwc-days-hint');
    if (daysHint) {
      var band = bandForDays(state.days);
      daysHint.textContent = '입력한 일수에 맞는 eSIM 상품 구간: ' + band + '일 상품 (1·3·5·7·10·14·30일 구간)';
    }
    syncGroup('rwc-people', 'data-rwc-people', state.people);
    syncGroup('rwc-tier', 'data-rwc-tier', state.tier);
    syncGroup('rwc-korean', 'data-rwc-korean', state.korean);
    syncGroup('rwc-days-quick', 'data-rwc-days', state.days);
  }

  function syncGroup(id, attr, current) {
    var box = el(id);
    if (!box) return;
    var buttons = box.querySelectorAll('[' + attr + ']');
    for (var i = 0; i < buttons.length; i++) {
      var value = buttons[i].getAttribute(attr);
      var on = String(value) === String(current);
      buttons[i].setAttribute('aria-checked', on ? 'true' : 'false');
      if (on) buttons[i].classList.add('is-active');
      else buttons[i].classList.remove('is-active');
    }
  }

  function readDays() {
    var days = el('rwc-days');
    if (days) state.days = clampDays(days.value);
  }

  function update() {
    var box = el('rwc-result');
    if (!box) return;
    box.innerHTML = resultHTML(computeRwc(state));
    var note = el('rwc-country-note');
    if (note) {
      var c = countryById(state.country);
      var band = bandForDays(state.days);
      note.textContent = c.note + ' 기준 · eSIM ' + band + '일 상품 가격';
    }
  }

  function bindGroup(id, attr, key, cast) {
    var box = el(id);
    if (!box) return;
    box.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== box && !(target.getAttribute && target.getAttribute(attr))) {
        target = target.parentNode;
      }
      if (!target || target === box || !target.getAttribute) return;
      var raw = target.getAttribute(attr);
      if (!raw) return;
      state[key] = cast ? cast(raw) : raw;
      syncAll();
      update();
    });
  }

  function copySummary() {
    var text = summaryText(computeRwc(state));
    function done(ok) {
      var node = el('rwc-copy-status');
      if (node) node.textContent = ok
        ? '비교 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    if (g.navigator && g.navigator.clipboard && g.navigator.clipboard.writeText) {
      g.navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else {
      done(legacyCopy(text));
    }
  }

  function shareSummary() {
    var text = summaryText(computeRwc(state));
    function done(result) {
      var node = el('rwc-copy-status');
      if (node) node.textContent = result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 비교 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 로밍·eSIM·포켓와이파이 3종 비교 결과', text: text }, done);
    } else if (g.navigator && g.navigator.clipboard && g.navigator.clipboard.writeText) {
      g.navigator.clipboard.writeText(text).then(function () { done('copied'); }, function () { done(legacyCopy(text) ? 'copied' : 'failed'); });
    } else {
      done(legacyCopy(text) ? 'copied' : 'failed');
    }
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    var box = el('rwc-result');
    if (!box) return;

    fillCountrySelect();

    var sel = el('rwc-country');
    if (sel) {
      sel.addEventListener('change', function () {
        state.country = countryById(sel.value).id;
        syncAll();
        update();
      });
    }

    var days = el('rwc-days');
    if (days) {
      days.addEventListener('input', function () {
        state.days = clampDays(days.value);
        syncAll();
        update();
      });
      days.addEventListener('change', function () {
        state.days = clampDays(days.value);
        days.value = String(state.days);
        syncAll();
        update();
      });
    }

    bindGroup('rwc-days-quick', 'data-rwc-days', 'days', Number);
    bindGroup('rwc-people', 'data-rwc-people', 'people', Number);
    bindGroup('rwc-tier', 'data-rwc-tier', 'tier');
    bindGroup('rwc-korean', 'data-rwc-korean', 'korean');

    var copyBtn = el('rwc-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('rwc-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);

    var resetBtn = el('rwc-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.country = 'jp';
        state.days = 5;
        state.people = 1;
        state.tier = 'normal';
        state.korean = 'none';
        var st = el('rwc-copy-status');
        if (st) st.textContent = '';
        syncAll();
        update();
      });
    }

    var form = el('rwc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); readDays(); update(); });

    syncAll();
    update();
  }

  api.state = state;
  api.init = init;
  api.render = update;
  api.copySummary = copySummary;
  api.copySummary = copySummary;
  api.shareSummary = shareSummary;
  g.RoamingWifiCompare = api;
  g.RoamingWifiCompareUI = { init: init, render: update, state: state, copySummary: copySummary, shareSummary: shareSummary };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
