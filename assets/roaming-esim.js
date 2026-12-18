/* =========================================================================
   에어픽(AirPick) · 해외 로밍 vs eSIM vs 포켓와이파이 비용 비교
   -------------------------------------------------------------------------
   · 여행 권역·일수·데이터 사용량·인원을 고르면
     통신 3사 로밍 / eSIM(각자) / 포켓와이파이 1대의 예상 비용(전체·1인)과
     추천 조합을 계산합니다.
   · 기준일 2026-12-18. 값의 출처
       - SK텔레콤 T로밍: baro 3GB 29,000 · 8GB 39,000 · 16GB 59,000 ·
         32GB 79,000 · 64GB 99,000(모두 최대 30일, 소진 후 400kbps~1Mbps),
         OnePass 500 기본형 9,900원/일, OnePass Data VIP 17,600원/일,
         OnePass VIP 19,000원/일, 자동안심 T로밍 하루 최대 5,000원(한국 시간 기준),
         가족로밍 3,000원(최대 5인 데이터 공유)
       - KT: 함께 쓰는 로밍 5GB 33,000 · 10GB 44,000 · 20GB 66,000 ·
         40GB 77,000(30일, 1~5인, 서브 회선 0원), 하루종일 로밍 베이직
         11,000원/일(1GB) · 플러스 13,000원/일(2GB) · 프리미엄 15,000원/일
         (5GB·음성 무제한, 69개국), 중국/일본 알뜰 5일 25,000, 동남아 알뜰 7일 25,000
       - LG유플러스: 로밍패스 4GB 29,000 · 13GB 44,000 · 25GB 59,000 ·
         49GB 79,000(최대 30일, 83개국, 결합가족 +3,000원으로 최대 5인),
         제로 프리미엄 13,200원/일(하루 4GB 후 400kbps, 음성 무제한),
         해외 데이터 안심옵션 하루 최대 5,500원
       - eSIM: 국내 판매처 공개 판매가 중 최저가(봉이이심 2026-12-18, 쿠폰 제외).
         도시락eSIM·로밍도깨비·유심사·Holafly와 같은 조건끼리 비교해
         최저가 대비 0~30% 차이를 보입니다. 14일 여행은 15일 상품 가격을 씁니다.
       - 포켓와이파이: 와이파이도시락 주요국가 상품 안내(일본 2GB 3,200원·
         무제한 4,900원, 6일째부터 2,600원·3,900원 / 미국·하와이 4,900원·7,900원),
         글로벌와이파이 국가·다국가 요금(베트남 2,320·2,800·4,640원,
         유럽 37개국 5,042·5,958·11,733원, 대만 2,900원~·홍콩 5,500원~)
   · 요금은 부가세 포함, 통신사는 2026년 12월 공식 요금 페이지 기준입니다.
     프로모션·연령 할인(만 34세 이하 baro YT·Y 함께 쓰는 로밍)은 계산에서 빼고
     화면 안내로만 다룹니다.
   · (tests/roaming-esim.test.js 에서 검증)
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-18';

  var DAYS = [3, 5, 7, 10, 14];

  var TIERS = [
    { id: 'light', label: '가벼움', desc: '지도·메신저', perDayGB: 0.4 },
    { id: 'normal', label: '보통', desc: 'SNS·검색·사진', perDayGB: 1 },
    { id: 'heavy', label: '많음', desc: '영상·업로드', perDayGB: 2 },
    { id: 'unlimited', label: '무제한', desc: '용량 걱정 없이', perDayGB: null }
  ];

  /* eSIM 기간 전체 총액 [가벼움, 보통, 많음, 무제한] — 최저가 판매처 기준 */
  var REGIONS = [
    {
      id: 'jp',
      label: '일본',
      note: '도쿄·오사카·삿포로',
      esim: '일본',
      esimPrice: {
        3: [1300, 2000, 3400, 7900],
        5: [2100, 3100, 5200, 12500],
        7: [3200, 4600, 8600, 18600],
        10: [4500, 6900, 12000, 24900],
        14: [6800, 10100, 18100, 43200]
      },
      wifi: {
        perDay: { light: 3200, normal: 3200, heavy: 3200, unlimited: 4900 },
        longFrom: 6,
        longPerDay: { 3200: 2600, 4900: 3900 },
        label: '와이파이도시락 일본 (2GB/일 · 무제한)'
      }
    },
    {
      id: 'sea',
      label: '동남아',
      note: '태국·베트남·필리핀·싱가포르',
      esim: '태국',
      esimPrice: {
        3: [1100, 1900, 3700, 8300],
        5: [2000, 3300, 6100, 13700],
        7: [2800, 4700, 8500, 19200],
        10: [4300, 7000, 11800, 28400],
        14: [7100, 10500, 17400, 39800]
      },
      wifi: {
        perDay: { light: 2320, normal: 2800, heavy: 4640, unlimited: 4640 },
        label: '글로벌와이파이 동남아 (500MB·1GB·무제한)',
        note: '베트남 기준. 태국·필리핀은 3,000~5,500원대로 조금 더 비쌉니다.'
      }
    },
    {
      id: 'cn',
      label: '중화권',
      note: '대만·홍콩·마카오',
      esim: '대만',
      esimPrice: {
        3: [1400, 2000, 3300, 6700],
        5: [2100, 3200, 5200, 10500],
        7: [2900, 4500, 7000, 14500],
        10: [4000, 6200, 10000, 20500],
        14: [6900, 10400, 15400, 39400]
      },
      wifi: {
        perDay: { light: 2900, normal: 2900, heavy: 5500, unlimited: 5500 },
        label: '대만 2,900원~/일 · 홍콩·마카오 5,500원~/일',
        note: '중국 본토는 방화벽 우회 상품이라 6,900~12,900원대로 더 비쌉니다.'
      }
    },
    {
      id: 'us',
      label: '미주',
      note: '미국·하와이·괌',
      esim: '미국',
      esimPrice: {
        3: [2600, 4400, 6000, 11900],
        5: [4200, 7100, 9600, 15400],
        7: [5700, 9600, 13200, 19400],
        10: [6700, 11400, 15800, 28400],
        14: [10100, 16900, 21100, 36900]
      },
      wifi: {
        perDay: { light: 4900, normal: 4900, heavy: 4900, unlimited: 7900 },
        label: '와이파이도시락 미국·하와이 (2GB/일 · 무제한)',
        note: '괌·사이판은 이 상품으로 쓸 수 없어 별도 상품을 예약해야 합니다.'
      }
    },
    {
      id: 'eu',
      label: '유럽',
      note: '프랑스·이탈리아·스페인 등 40여 개국',
      esim: '유럽 42개국',
      esimPrice: {
        3: [2500, 2900, 4600, 14200],
        5: [3400, 4500, 7800, 17600],
        7: [4800, 6300, 10900, 23900],
        10: [6900, 8500, 15500, 33500],
        14: [9900, 13000, 21500, 49600]
      },
      wifi: {
        perDay: { light: 5042, normal: 5958, heavy: 11733, unlimited: 11733 },
        label: '글로벌와이파이 유럽 37개국 (500MB·1GB·무제한)'
      }
    }
  ];

  var CARRIERS = ['skt', 'kt', 'lgu'];

  /* 통신사 로밍 상품
     unit: 'day'(하루 단위) | 'trip'(기간 상품)
     tiers: 이 상품으로 감당할 수 있는 사용량 구간
     shareUpTo / shareFee: 데이터 함께 쓰기(대표 1명 결제)
     extraPerDay: 추가 회선 하루 요금(있으면 인원만큼 곱해 계산) */
  var PRODUCTS = [
    /* SK텔레콤 */
    { id: 'skt-auto', carrier: 'skt', name: '자동안심 T로밍(하루 5,000원 상한)', unit: 'day', price: 5000,
      tiers: ['light'], note: '하루 5,000원을 넘으면 200kbps로 계속', shareUpTo: 1 },
    { id: 'skt-one500', carrier: 'skt', name: 'OnePass 500 기본형', unit: 'day', price: 9900,
      tiers: ['light', 'normal'], note: '하루 500MB 뒤 400kbps', shareUpTo: 1 },
    { id: 'skt-datavip', carrier: 'skt', name: 'OnePass Data VIP 기본형', unit: 'day', price: 17600,
      tiers: ['heavy', 'unlimited'], note: '하루 5GB 뒤 400kbps', shareUpTo: 1 },
    { id: 'skt-vip', carrier: 'skt', name: 'OnePass VIP', unit: 'day', price: 19000,
      tiers: ['heavy', 'unlimited'], note: '하루 5GB + 음성 무제한', shareUpTo: 1 },
    { id: 'skt-baro3', carrier: 'skt', name: 'baro 3GB', unit: 'trip', price: 29000, days: 30, gb: 3,
      shareUpTo: 5, shareFee: 3000, note: '30일 · 소진 후 400kbps · 가족로밍 +3,000원' },
    { id: 'skt-baro8', carrier: 'skt', name: 'baro 8GB', unit: 'trip', price: 39000, days: 30, gb: 8,
      unlimited: true, shareUpTo: 5, shareFee: 3000, note: '30일 · 소진 후 최대 1Mbps' },
    { id: 'skt-baro16', carrier: 'skt', name: 'baro 16GB', unit: 'trip', price: 59000, days: 30, gb: 16,
      unlimited: true, shareUpTo: 5, shareFee: 3000, note: '30일 · 소진 후 최대 1Mbps' },
    { id: 'skt-baro32', carrier: 'skt', name: 'baro 32GB', unit: 'trip', price: 79000, days: 30, gb: 32,
      unlimited: true, shareUpTo: 5, shareFee: 3000, note: '30일 · 소진 후 최대 1Mbps' },
    { id: 'skt-baro64', carrier: 'skt', name: 'baro 64GB', unit: 'trip', price: 99000, days: 30, gb: 64,
      unlimited: true, shareUpTo: 5, shareFee: 3000, note: '30일 · 소진 후 최대 1Mbps' },

    /* KT */
    { id: 'kt-auto', carrier: 'kt', name: '기본 데이터 로밍(하루 11,000원 상한)', unit: 'day', price: 11000,
      tiers: ['light'], note: '제휴국 하루 11,000원 상한 · 200Kbps', shareUpTo: 1 },
    { id: 'kt-day1', carrier: 'kt', name: '하루종일 로밍 베이직', unit: 'day', price: 11000,
      tiers: ['light', 'normal'], note: '하루 1GB 뒤 400Kbps 이하', shareUpTo: 1 },
    { id: 'kt-day2', carrier: 'kt', name: '하루종일 로밍 플러스', unit: 'day', price: 13000,
      tiers: ['light', 'normal', 'heavy'], note: '하루 2GB 뒤 400Kbps 이하', shareUpTo: 1 },
    { id: 'kt-day5', carrier: 'kt', name: '하루종일 로밍 프리미엄', unit: 'day', price: 15000,
      tiers: ['heavy', 'unlimited'], note: '하루 5GB + 음성 무제한 · 69개국', shareUpTo: 1 },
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
      regions: ['sea'], shareUpTo: 1, note: '7일 · 1인 전용' },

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
      tiers: ['heavy', 'unlimited'], note: '하루 4GB + 음성 무제한 · 83개국', shareUpTo: 1 }
  ];

  var CARRIER_LABELS = { skt: 'SK텔레콤', kt: 'KT', lgu: 'LG유플러스' };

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
    var n = Number(value);
    for (var i = 0; i < DAYS.length; i++) if (DAYS[i] === n) return n;
    return 7;
  }

  function clampPeople(value) {
    var n = Math.round(Number(value) || 1);
    if (n < 1) return 1;
    if (n > 4) return 4;
    return n;
  }

  function regionById(id) {
    for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === id) return REGIONS[i];
    return REGIONS[0];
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
  function esimPrice(regionId, days, tierId) {
    var region = regionById(regionId);
    var row = region.esimPrice[clampDays(days)] || region.esimPrice[7];
    return row[tierIndex(tierId)];
  }

  /* ------------------------------------------------------- 포켓와이파이 */
  function wifiCost(regionId, days, tierId) {
    var region = regionById(regionId);
    var d = Math.round(Number(days) || 0);
    if (d < 1) d = 7;
    if (d > 30) d = 30;
    var per = region.wifi.perDay[tierId] || region.wifi.perDay.normal;
    if (region.wifi.longFrom && d >= region.wifi.longFrom) {
      var normalDays = region.wifi.longFrom - 1;
      var longDays = d - normalDays;
      var longPrice = region.wifi.longPerDay[per] || per;
      return per * normalDays + longPrice * longDays;
    }
    return per * d;
  }

  /* --------------------------------------------------------- 통신사 로밍 */
  function perPersonPerDay(product, ctx) {
    var share = ctx.people > 1 && product.shareUpTo >= ctx.people;
    var data = product.unit === 'day' ? product.perDayGB : product.gb;
    var total = product.unit === 'day' ? product.perDayGB * ctx.days : product.gb;
    if (!data && !total) return 0;
    var divisor = ctx.days * (share ? ctx.people : 1);
    return total / divisor;
  }

  function sufficient(product, ctx) {
    if (product.regions && product.regions.indexOf(ctx.region) < 0) return false;
    if (product.days && ctx.days > product.days) return false;
    if (product.tiers) return product.tiers.indexOf(ctx.tier) >= 0;
    if (ctx.tier === 'unlimited') return !!product.unlimited;
    return (perPersonPerDay(product, ctx) + 1e-9) >= tierById(ctx.tier).perDayGB;
  }

  function covers(product, ctx) {
    if (product.regions && product.regions.indexOf(ctx.region) < 0) return false;
    if (product.days && ctx.days > product.days) return false;
    return true;
  }

  function productTotal(product, ctx) {
    var people = ctx.people;
    if (product.unit === 'day') {
      if (product.extraPerDay && people > 1) {
        return product.price * ctx.days + product.extraPerDay * ctx.days * (people - 1);
      }
      return product.price * ctx.days * people;
    }
    if (people > 1 && product.shareUpTo >= people) {
      return product.price + (product.shareFee || 0);
    }
    return product.price * people;
  }

  /* 통신사별로 조건을 만족하는 가장 싼 상품 하나를 고릅니다.
     2인 이상이면 대표 1명이 가입하는 '데이터 함께 쓰기' 상품을 먼저 보고,
     그런 상품으로 고속 데이터가 모자라면 가장 싼 공유 상품을
     '저속' 표시와 함께 돌려줍니다. */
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
  function computeRoaming(options) {
    var opts = options || {};
    var region = regionById(opts.region);
    var days = clampDays(opts.days);
    var tier = tierById(opts.tier);
    var people = clampPeople(opts.people);
    var ctx = { region: region.id, days: days, tier: tier.id, people: people };
    var esimUnit = esimPrice(region.id, days, tier.id);
    var wifiUnit = wifiCost(region.id, days, tier.id);

    var rows = [];
    for (var i = 0; i < CARRIERS.length; i++) {
      var carrier = CARRIERS[i];
      var best = bestProductFor(carrier, ctx);
      if (!best) continue;
      rows.push({
        id: carrier,
        group: 'carrier',
        label: CARRIER_LABELS[carrier],
        product: best.product.name,
        note: (best.slow ? '고속 데이터가 모자라 소진 후 저속으로 씁니다 · ' : '') + (best.product.note || ''),
        short: !!best.slow,
        total: roundWon(best.total),
        perPerson: roundWon(best.total / people),
        shared: people > 1 && best.product.unit === 'trip' && best.product.shareUpTo >= people
      });
    }

    rows.push({
      id: 'esim',
      group: 'esim',
      label: 'eSIM (각자 1개)',
      product: region.label + ' eSIM · ' + tier.label + ' · 최대 ' + (days === 14 ? 15 : days) + '일',
      note: 'QR로 미리 설치, 공항 수령·반납 없음',
      total: roundWon(esimUnit * people),
      perPerson: roundWon(esimUnit),
      shared: false
    });

    rows.push({
      id: 'wifi',
      group: 'wifi',
      label: '포켓와이파이 1대',
      product: region.wifi.label,
      note: '최대 5대 연결 · 공항 수령·반납',
      total: roundWon(wifiUnit),
      perPerson: roundWon(wifiUnit / people),
      shared: people > 1
    });

    var bestRow = null;
    for (var j = 0; j < rows.length; j++) {
      if (rows[j].short) continue;
      if (bestRow === null || rows[j].total < bestRow.total) bestRow = rows[j];
    }
    if (bestRow === null) bestRow = rows[0];
    for (var k = 0; k < rows.length; k++) {
      rows[k].diff = rows[k].total - bestRow.total;
      rows[k].isBest = rows[k].id === bestRow.id;
    }
    var second = null;
    for (var m = 0; m < rows.length; m++) {
      if (rows[m].id === bestRow.id || rows[m].short) continue;
      if (second === null || rows[m].total < second.total) second = rows[m];
    }

    return {
      region: region,
      days: days,
      tier: tier,
      people: people,
      esimDays: days === 14 ? 15 : days,
      rows: rows,
      bestId: bestRow.id,
      best: bestRow,
      secondId: second ? second.id : '',
      saving: second ? second.total - bestRow.total : 0,
      combo: buildCombo(bestRow, ctx, region, tier, second),
      tips: buildTips(bestRow, ctx, region, tier)
    };
  }

  function buildCombo(bestRow, ctx, region, tier, second) {
    var people = ctx.people;
    if (bestRow.id === 'esim') {
      return {
        title: '각자 eSIM + 한국 번호는 그대로',
        detail: people > 1
          ? '1인당 ' + formatWon(bestRow.perPerson) + '으로 ' + people + '명이 각자 eSIM을 설치하고, 한국 유심은 통화·문자용으로 남겨 둡니다. 데이터 로밍만 끄면 은행·카드 인증 문자를 그대로 받습니다.'
          : 'eSIM 1개를 설치하고 한국 유심은 통화·문자용으로 남겨 둡니다. 데이터 로밍을 끄면 인증 문자는 무료로 받고 데이터는 eSIM으로만 씁니다.'
      };
    }
    if (bestRow.id === 'wifi') {
      return {
        title: '포켓와이파이 1대 공유 + 예비 eSIM 1개',
        detail: people > 1
          ? '1대를 ' + people + '명이 나눠 쓰면 1인당 ' + formatWon(bestRow.perPerson) + '입니다. 일행이 따로 움직이는 날이 있으면 가장 싼 eSIM 1개(' + formatWon(esimPrice(region.id, ctx.days, 'light')) + ')를 예비로 두세요.'
          : '무제한 1대를 혼자 쓰는 조합입니다. 기기 충전과 반납이 번거로우면 eSIM(' + formatWon(esimPrice(region.id, ctx.days, tier.id)) + ')이 더 편합니다.'
      };
    }
    var product = bestRow.product;
    return {
      title: '대표 1명만 로밍 요금제 + 나머지는 무료 서브 회선',
      detail: people > 1
        ? product + ' 하나로 최대 5명이 데이터를 함께 씁니다. 대표 1명만 결제하고 나머지는 서브 회선으로 등록하면 1인당 ' + formatWon(bestRow.perPerson) + '입니다.'
        : product + ' 하나로 데이터·통화를 함께 해결합니다. 데이터 로밍을 켜 두면 eSIM을 따로 살 필요가 없습니다.'
    };
  }

  function buildTips(bestRow, ctx, region, tier) {
    var tips = [];
    tips.push('무제한이라도 대부분 하루 3~5GB를 넘으면 400kbps 안팎으로 느려집니다. 영상·업로드가 많으면 하루 제공량을 확인하세요.');
    if (ctx.people > 1) {
      tips.push('통신사 데이터 함께 쓰기는 대표 1명만 결제합니다. KT 함께 쓰는 로밍 서브 회선은 0원, SK텔레콤 가족로밍은 +3,000원, LG유플러스는 결합가족 +3,000원입니다.');
    }
    if (bestRow.id !== 'wifi' && ctx.people >= 3) {
      tips.push('포켓와이파이 1대에 최대 5대까지 붙지만 2~3대 연결을 권장합니다. 4명이 영상까지 본다면 기기 2대를 나눠 쓰는 편이 낫습니다.');
    }
    if (region.id === 'us') {
      tips.push('괌·사이판은 미국 본토용 포켓와이파이로 쓸 수 없습니다. eSIM도 괌 전용 상품이 따로 있으니 출발 전에 목적지를 확인하세요.');
    }
    if (region.id === 'cn') {
      tips.push('중국 본토는 eSIM·유심 모두 방화벽 우회 여부를 따져야 합니다. 대만·홍콩·마카오는 국내 eSIM 그대로 쓸 수 있습니다.');
    }
    if (tier.id === 'heavy' || tier.id === 'unlimited') {
      tips.push('eSIM은 핫스팟(테더링) 허용 여부가 상품마다 다릅니다. 노트북을 함께 쓴다면 구매 전에 테더링 가능 상품인지 확인하세요.');
    }
    tips.push('요금은 부가세 포함 공식 요금과 최저가 판매가를 섞어 계산한 참고값입니다. 예약 화면의 최종 금액과 프로모션을 다시 확인하세요.');
    return tips;
  }

  g.RoamingEsim = {
    UPDATED: UPDATED,
    DAYS: DAYS,
    TIERS: TIERS,
    REGIONS: REGIONS,
    CARRIERS: CARRIERS,
    CARRIER_LABELS: CARRIER_LABELS,
    PRODUCTS: PRODUCTS,
    formatWon: formatWon,
    clampDays: clampDays,
    clampPeople: clampPeople,
    regionById: regionById,
    tierById: tierById,
    esimPrice: esimPrice,
    wifiCost: wifiCost,
    covers: covers,
    productTotal: productTotal,
    bestProductFor: bestProductFor,
    computeRoaming: computeRoaming
  };

  /* --------------------------------------------------------------- 화면 */
  var state = { region: 'jp', days: 7, tier: 'normal', people: 1 };

  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function esc(text) {
    return String(text === null || typeof text === 'undefined' ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resultHTML(result) {
    var lead = '<p class="roam__lead"><strong>' + esc(result.region.label) + ' · ' + result.days + '일 · ' +
      esc(result.tier.label) + ' · ' + result.people + '명</strong> 기준으로 <strong>' +
      esc(result.best.label) + '</strong>이 <strong>' + esc(formatWon(result.best.total)) +
      '</strong>으로 가장 쌉니다. 1인당 <strong>' + esc(formatWon(result.best.perPerson)) + '</strong>입니다.</p>';

    var rows = result.rows.map(function (row) {
      return '<tr' + (row.isBest ? ' class="roam__row--best"' : (row.short ? ' class="roam__row--short"' : '')) + '>' +
        '<th scope="row">' + esc(row.label) +
          '<span class="roam__note">' + esc(row.product) + '</span></th>' +
        '<td data-label="전체"><strong>' + esc(formatWon(row.total)) + '</strong></td>' +
        '<td data-label="1인">' + esc(formatWon(row.perPerson)) + '</td>' +
        '<td data-label="최저 대비">' + (row.isBest ? '최저' : (row.short ? '고속 부족' : '+' + esc(formatWon(row.diff)))) + '</td>' +
      '</tr>';
    }).join('');

    var table = '<div class="roam__table-wrap">' +
      '<table class="roam__table">' +
        '<caption class="sr-only">' + esc(result.region.label) + ' ' + result.days + '일 ' +
          esc(result.tier.label) + ' ' + result.people + '명 기준 방법별 예상 통신 비용</caption>' +
        '<thead><tr><th scope="col">방법</th><th scope="col">전체</th><th scope="col">1인</th><th scope="col">최저 대비</th></tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>' +
    '</div>';

    var hasShort = result.rows.some(function (row) { return row.short; });
    var legend = hasShort
      ? '<p class="roam__legend">‘고속 부족’은 그 조합으로는 하루 사용량을 다 채우지 못해 데이터를 먼저 소진하고 저속으로 이어 쓰는 상품입니다. 최저 비교에서는 빼 두었습니다.</p>'
      : '';

    var combo = '<div class="roam__combo">' +
      '<p class="roam__combo-title">추천 조합 — ' + esc(result.combo.title) + '</p>' +
      '<p class="roam__combo-body">' + esc(result.combo.detail) + '</p>' +
    '</div>';

    var tips = '<ul class="roam__tips">' + result.tips.map(function (tip) {
      return '<li>' + esc(tip) + '</li>';
    }).join('') + '</ul>';

    return lead + table + legend + combo + tips;
  }

  function update() {
    var box = el('roam-result');
    if (!box) return;
    box.innerHTML = resultHTML(computeRoaming(state));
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

  function syncAll() {
    syncGroup('roam-regions', 'data-roam-region', state.region);
    syncGroup('roam-days', 'data-roam-days', state.days);
    syncGroup('roam-tiers', 'data-roam-tier', state.tier);
    var people = el('roam-people');
    if (people) people.value = String(state.people);
    var regionNote = el('roam-region-note');
    if (regionNote) regionNote.textContent = regionById(state.region).note + ' 기준';
    var tierHint = el('roam-tier-hint');
    if (tierHint) {
      tierHint.textContent = '가벼움 하루 0.4GB · 보통 1GB · 많음 2GB · 무제한은 하루 5GB 이상 쓰는 경우로 계산합니다.';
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

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    var box = el('roam-result');
    if (!box) return;

    bindGroup('roam-regions', 'data-roam-region', 'region');
    bindGroup('roam-days', 'data-roam-days', 'days', Number);
    bindGroup('roam-tiers', 'data-roam-tier', 'tier');

    var people = el('roam-people');
    if (people) {
      people.addEventListener('change', function () {
        state.people = clampPeople(people.value);
        syncAll();
        update();
      });
    }

    var reset = el('roam-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        state.region = 'jp';
        state.days = 7;
        state.tier = 'normal';
        state.people = 1;
        syncAll();
        update();
      });
    }

    var form = el('roam-form');
    if (form) {
      form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    }

    syncAll();
    update();
  }

  g.RoamingEsimUI = { init: init, render: update, state: state };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
