/* =========================================================================
   에어픽(AirPick) · 여행자보험 보장·항공권 취소수수료 체크기 (InsuranceCheck)
   -------------------------------------------------------------------------
   · 순수 데이터·로직(InsuranceCheck)과 화면 연결(InsuranceCheckUI)을 분리합니다.
     추천 로직·문구는 tests/insurance-check.test.js 에서 검증합니다.
   · 입력: 여행 권역(국내 / 일본·동남아 / 미주·유럽), 일수(1~60), 동반자
     (혼자 / 아이 / 부모님 / 액티비티 — 복수 선택, '혼자'는 단독 선택)
   · 출력: 꼭 챙겨야 할 특약(해외실손의료비·휴대품 손해·항공기·수하물 지연·
     여권 분실 등)과 출발 전 체크리스트(체크 상태는 브라우저에만 저장),
     항공권 취소·변경 수수료 확인 포인트(24시간 무료취소, 특가운임 환불불가,
     유류할증료·공항세 환급 등).
   · 기준일 2026-12-20. 출처: 공정거래위원회 소비자분쟁해결기준(고시 제2025-14호),
     국토교통부 항공교통이용자 보호기준, 외교부 해외안전여행, 금융감독원 보도자료
     (2025-04-29), 삼성화재·DB손해보험·카카오페이손해보험·KB국민카드·현대카드 안내,
     대한항공·아시아나항공·제주항공·진에어·트리니티항공 운임 규정, 미국 DOT
     14 CFR Part 260. 보험료·보장 한도와 취소수수료는 상품·발권일·운임에 따라
     달라지므로 가입·결제 전에 공식 안내를 다시 확인하도록 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';
  var STORAGE_KEY = 'airpick.insurance.v1';
  var VERSION = 1;
  var MIN_DAYS = 1;
  var MAX_DAYS = 60;
  var DEFAULT_DAYS = 4;

  var REGIONS = [
    { id: 'domestic', label: '국내', caption: '국내선·제주·육지' },
    { id: 'asia', label: '일본·동남아', caption: '단거리 국제선' },
    { id: 'west', label: '미주·유럽', caption: '장거리·환승' }
  ];

  var PARTIES = [
    { id: 'solo', label: '혼자', caption: '혼자 여행' },
    { id: 'child', label: '아이 동반', caption: '영유아·어린이와 함께' },
    { id: 'senior', label: '부모님 동반', caption: '고령 동반자와 함께' },
    { id: 'activity', label: '액티비티', caption: '물놀이·스키·등산 등' }
  ];

  var LEVELS = {
    must: { id: 'must', label: '필수' },
    recommend: { id: 'recommend', label: '권장' },
    check: { id: 'check', label: '확인' }
  };
  var LEVEL_ORDER = { must: 0, recommend: 1, check: 2 };

  /* ------------------------------------------------------------ 특약 문구 */
  var COV_TEXT = {
    'overseas-medical': {
      name: '해외실손의료비',
      tip: '질병·상해를 모두 포함했는지, 자기부담금과 가입금액을 확인하세요. 국내 실손보험은 원칙적으로 해외 의료기관 진료비를 보상하지 않습니다.'
    },
    'domestic-medical': {
      name: '국내 상해·질병 의료비 (실손 비례보상)',
      tip: '국민건강보험이 적용되니 기존 실손보험과 비례보상됩니다. 실제 낸 의료비를 넘길 수 없어 중복 가입보다 다른 특약을 먼저 보세요.'
    },
    'baggage': {
      name: '휴대품 손해 (분실 제외)',
      tip: '도난·파손만 보상하고 단순 분실은 빠집니다. 물품 1개(1조·1쌍)당 20만 원 한도, 자기부담금 1만 원이 보통입니다. 여권·현금·신용카드·안경·콘택트렌즈는 대상에서 빠지고, 도난은 현지 경찰 신고서(사고증명서)가 필요합니다.'
    },
    'delay': {
      name: '항공기·수하물 지연',
      tip: '항공기 지연은 상품에 따라 2시간 또는 4시간부터, 수하물 지연은 6시간부터 보상합니다. 지수형(정액)과 실손형(실제 지출)을 구분하고, 실손형은 영수증이 있어야 받습니다.'
    },
    'passport': {
      name: '여권 분실·재발급',
      tip: '여권 자체는 휴대품 손해에서 빠집니다. 재발급 비용을 보장하는 특약이 있는지 확인하고, 여권 사본·사진과 영사콜센터(+82-2-3210-0404) 번호를 저장하세요.'
    },
    'liability': {
      name: '배상책임',
      tip: '여행 중 남의 몸이나 물건에 손해를 입혀 배상 책임이 생겼을 때 보장합니다. 렌터카 사고는 차량 보험 조건과 함께 확인하세요.'
    },
    'rescue': {
      name: '구조·송환 비용',
      tip: '해외에서 입원·조난 등으로 드는 수색·이송·구조 비용을 덮습니다. 구급차 이용료처럼 의료기관이 아닌 업체 비용은 실손의료비로 보상되지 않는 경우가 있습니다.'
    },
    'domestic-delay': {
      name: '국내선 결항·지연',
      tip: '기상 결항·지연으로 생긴 추가 숙박·식비를 보장하는 특약이 있는지 확인하세요. 출발 72시간 이상 남았을 때만 가입되는 상품도 있습니다.'
    },
    'family': {
      name: '아이 피보험자 등록·가족 보장',
      tip: '아이는 보호자와 별도 피보험자로 등록해야 보장됩니다. 유모차·태블릿 파손은 휴대품 특약(1개당 20만 원 한도)으로, 지연 때 아이 식사·기저귀 구입비는 실손형이면 영수증을 챙기세요.'
    },
    'senior': {
      name: '가입 연령·기저질환 확인',
      tip: '상품별 가입 가능 연령이 있고, 기존 질환의 급성 발병은 면책일 수 있습니다. 질병 의료비 특약 포함 여부를 먼저 확인하세요. 의수족·보청기·보행 보조기구는 휴대품 보상에서 빠집니다.'
    },
    'activity': {
      name: '레저·액티비티 보장',
      tip: '스쿠버·스노클링·서핑·스키·등산 등은 상품에 따라 면책이거나 별도 특약입니다. 예정된 활동명이 약관의 면책 목록에 없는지 확인하고, 장비 파손은 휴대품 한도(1개당 20만 원)를 넘을 수 있어 별도 장비 보험·렌터카 보험 조건도 보세요.'
    },
    'longstay': {
      name: '장기 체류 보험 기간',
      tip: '상품별 최대 보험 기간(보통 30~90일)과 현지 연장 가능 여부를 확인하세요. 출국일 0시부터 귀국일 24시까지 들어오게 날짜·시각을 맞추세요.'
    }
  };

  /* ------------------------------------------------------------ 추천 로직 */
  function regionById(id) {
    for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === id) return REGIONS[i];
    return null;
  }

  function partyById(id) {
    for (var i = 0; i < PARTIES.length; i++) if (PARTIES[i].id === id) return PARTIES[i];
    return null;
  }

  function normalizeDays(value) {
    var n = parseInt(value, 10);
    if (isNaN(n)) return DEFAULT_DAYS;
    if (n < MIN_DAYS) return MIN_DAYS;
    if (n > MAX_DAYS) return MAX_DAYS;
    return n;
  }

  function normalizeParty(list) {
    var src = Array.isArray(list) ? list : (typeof list === 'string' ? String(list).split(',') : []);
    var out = [];
    for (var i = 0; i < src.length; i++) {
      var id = String(src[i] == null ? '' : src[i]).trim();
      if (!partyById(id)) continue;
      if (out.indexOf(id) === -1) out.push(id);
    }
    var others = out.filter(function (id) { return id !== 'solo'; });
    if (others.length) return others;
    return ['solo'];
  }

  function addCov(list, id, level, reason) {
    var text = COV_TEXT[id];
    if (!text) return;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return;
    list.push({
      id: id,
      name: text.name,
      level: level,
      levelLabel: LEVELS[level].label,
      reason: reason,
      tip: text.tip
    });
  }

  function buildCoverages(region, days, party) {
    var list = [];
    if (region === 'domestic') {
      addCov(list, 'domestic-medical', 'check',
        '국내 여행은 국민건강보험이 적용됩니다. 여행자보험의 의료비 특약은 기존 실손보험과 비례보상되니 중복 여부를 먼저 확인하세요.');
      addCov(list, 'baggage', 'must',
        '국내 여행에서도 도난·파손은 휴대품 특약으로 보상받을 수 있습니다.');
      addCov(list, 'domestic-delay', 'recommend',
        '제주·부산 등 국내선은 기상 결항이 잦습니다. 결항·지연으로 생긴 추가 숙박·식비를 보장하는 특약이 있는지 확인하세요.');
      addCov(list, 'liability', 'recommend',
        '여행 중 남의 물건을 망가뜨렸을 때의 배상 책임을 덮습니다.');
    } else if (region === 'asia') {
      addCov(list, 'overseas-medical', 'must',
        '일본·동남아는 현지 병원비를 국내 실손보험이 보상하지 않습니다. 질병·상해 치료비를 모두 담은 해외 실손의료비 특약이 기본입니다.');
      addCov(list, 'baggage', 'must',
        '도난·파손만 보상하고 단순 분실은 빠집니다. 물품 1개당 20만 원 한도와 자기부담금을 확인하세요.');
      addCov(list, 'delay', 'recommend',
        '우기·태풍·경유편 지연이 잦은 구간입니다. 2시간 또는 4시간부터 보상하는지, 지수형인지 실손형인지 확인하세요.');
      addCov(list, 'passport', 'recommend',
        '여권은 휴대품 손해에서 빠집니다. 재발급 비용 특약이 있는지 확인하세요.');
      addCov(list, 'liability', 'recommend',
        '현지에서 남의 물건·몸에 손해를 입혔을 때 보장합니다.');
    } else {
      addCov(list, 'overseas-medical', 'must',
        '미주·유럽은 현지 병원비가 매우 비쌉니다. 가입금액을 넉넉히(수천만~1억 원대) 잡고 질병·상해를 모두 포함하세요.');
      addCov(list, 'delay', 'must',
        '장거리·환승 일정은 지연 가능성이 큽니다. 2시간 이상 지수형이 유리할 수 있고 수하물 6시간 지연도 따로 봅니다.');
      addCov(list, 'baggage', 'must',
        '도난·파손만 보상하고 단순 분실은 빠집니다. 물품 1개당 20만 원 한도와 자기부담금을 확인하세요.');
      addCov(list, 'passport', 'recommend',
        '여권은 휴대품 손해에서 빠집니다. 재발급 비용 특약이 있는지 확인하세요.');
      addCov(list, 'rescue', 'recommend',
        '해외 입원·조난 때 드는 수색·이송 비용을 덮습니다. 구급차 이용료는 실손의료비로 안 되는 경우가 있습니다.');
      addCov(list, 'liability', 'recommend',
        '현지에서 남의 물건·몸에 손해를 입혔을 때 보장합니다.');
    }

    if (party.indexOf('child') >= 0) {
      addCov(list, 'family', 'must',
        '아이를 동반하면 아이도 보호자와 별도 피보험자로 등록해야 보장됩니다.');
    }
    if (party.indexOf('senior') >= 0) {
      addCov(list, 'senior', 'must',
        '부모님은 상품별 가입 가능 연령이 있고, 기존 질환의 급성 발병은 면책일 수 있습니다.');
    }
    if (party.indexOf('activity') >= 0) {
      addCov(list, 'activity', 'must',
        '스쿠버·스노클링·서핑·스키·등산 등은 상품에 따라 면책이거나 별도 특약입니다.');
    }
    if (days >= 15) {
      addCov(list, 'longstay', 'check',
        '15일 이상 장기 일정입니다. 상품별 최대 보험 기간과 현지 연장 가능 여부를 확인하세요.');
    }

    list.sort(function (a, b) {
      return LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level];
    });
    return list;
  }

  function buildChecklist(region, days, party) {
    var items = [];
    var seen = {};
    function add(id, text) {
      if (seen[id]) return;
      seen[id] = true;
      items.push({ id: id, text: text });
    }

    add('buy-before-departure', '보험은 출국 전에 가입 — 해외 도착 후 신규 가입이 안 되는 상품이 많습니다(상품별 상이)');
    add('save-policy', '보험 증권과 보험사 긴급 연락처를 휴대폰·클라우드에 저장');
    add('card-insurance', '보유 카드의 무료 여행자보험 조건 확인 — 그 카드로 국제선 왕복 항공권 전액 결제 등 조건이 카드마다 다릅니다');
    add('baggage-limit', '휴대품 특약의 물품 1개당 한도(보통 20만 원)와 자기부담금(1만 원) 확인');
    add('theft-report', '도난은 현지 경찰 신고서(사고증명서)와 구입 영수증, 파손은 사진·수리 견적서 준비');
    add('delay-type', '항공기 지연 보상 기준(2시간·4시간)과 지수형·실손형 비교');
    add('receipts', '지연 때 쓴 식사·숙박·교통비 영수증 보관 — 실손형은 영수증이 있어야 지급');

    if (region === 'domestic') {
      add('domestic-delay-check', '국내선을 탄다면 기상 결항·지연 특약 확인 — 출발 72시간 전 가입 조건인 상품도 있습니다');
    } else {
      add('passport-copy', '여권 사본·사진을 휴대폰과 클라우드에 저장, 영사콜센터 +82-2-3210-0404 저장');
    }
    if (region === 'west') {
      add('west-limit', '장거리 질병·상해 가입금액과 구조·송환 특약 확인');
    }
    if (party.indexOf('child') >= 0) add('child-insured', '아이도 각각 피보험자로 등록했는지 확인');
    if (party.indexOf('senior') >= 0) add('senior-age', '부모님 가입 연령과 기존 질환 고지 확인');
    if (party.indexOf('activity') >= 0) add('activity-exclusion', '예정된 액티비티 활동명이 약관 면책 목록에 없는지 확인');
    if (party.indexOf('solo') >= 0) add('solo-backup', '혼자 여행이면 여권 사본·보험사 긴급번호를 한곳에 저장');

    if (days >= 15) {
      add('longstay-term', '장기 체류 — 최대 보험 기간과 현지 연장 가능 여부 확인');
    } else {
      add('period-cover', '출국일 0시부터 귀국일 24시까지 보장 기간에 들어오게 설정');
    }
    return items;
  }

  /* ------------------------------------------- 항공권 취소·변경 확인 포인트 */
  var CANCEL_COMMON = [
    { id: '24h', title: '24시간 무료취소 — 항공사 직접 구매분',
      body: '대한항공·아시아나·제주항공·진에어·트리니티항공 등은 구매 후 24시간 안에 한 번도 쓰지 않은 항공권을 취소하면 수수료를 면제합니다(자사 홈페이지·앱·지점 구매분). 재발행 항공권이나 출발 시각이 지난 뒤에는 적용되지 않습니다.' },
    { id: 'dot24', title: '미국 노선의 24시간 규정 (미국 DOT)',
      body: '미국 출발·도착·경유 항공편을 출발 7일 이상 전에 항공사에서 직접 예약하면 24시간 안에 무료 취소·전액 환불 또는 무결제 보류를 할 수 있어야 합니다. 온라인 여행사(OTA) 구매분에는 이 의무가 적용되지 않습니다.' },
    { id: '91days', title: '출발 91일 전 무료는 일반 운임 이야기',
      body: '한국 출발 국제선은 대한항공·아시아나 등 일반 운임이 출발 91일 전까지 환불 위약금이 없습니다. 다만 특가·프로모션 운임은 91일 전에도 수수료가 붙습니다.' },
    { id: 'special', title: '특가운임 환불불가·높은 수수료',
      body: '제주항공 BASIC, 진에어 슈퍼로우, 트리니티항공 이벤트 등 특가 운임은 91일 전에도 60,000~90,000원(편도)을 떼거나 환불이 안 됩니다. 결제 전에 운임 이름(특가·BASIC·슈퍼로우·이벤트)부터 확인하세요.' },
    { id: 'noshow', title: '노쇼 위약금은 취소수수료와 별도',
      body: '출발 전에 취소하지 않고 타지 않으면 취소수수료와 별도로 예약부도(노쇼) 위약금이 붙습니다(항공사별 편도 10만~20만 원 수준). 못 탈 것 같으면 탑승수속 마감 전에 먼저 취소하세요.' },
    { id: 'tax', title: '유류할증료·공항세는 따로 환급',
      body: '환불 불가 항공권이라도 미사용 구간의 공항세(공항시설사용료)·출국납부금 등 세금은 환급 대상입니다. 유류할증료는 항공사 운임 규정에 따라 환급되거나 운임과 묶여 불환급일 수 있어, 전자항공권에서 항목별 환급액을 확인하고 따로 요청하세요.' },
    { id: 'ota', title: 'OTA·여행사 구매분은 대행 수수료가 더해질 수 있음',
      body: '항공사 환불 위약금에 여행사 환불 대행 수수료가 별도로 붙을 수 있고, 취소·환불도 구매처에 신청해야 합니다. 결제 화면이나 예약 확인 메일의 취소·환불 규정을 먼저 여세요.' },
    { id: 'change', title: '환불보다 변경이 쌀 수 있음 · 항공사 귀책이면 위약금 없음',
      body: '일정만 바꾸는 경우 변경 수수료와 환불 후 재구매 가격을 비교하세요. 항공사 사정 결항·지연이면 위약금 없이 환불되고, 소비자분쟁해결기준에 따라 지연·결항 배상도 받을 수 있습니다.' },
    { id: 'legal', title: '정부 고시에 “출발 며칠 전 몇 %” 표는 없음',
      body: '공정거래위원회 소비자분쟁해결기준은 “구입금액 − 취소수수료(약관)”만 정하고 구체 금액은 항공사 운임 규정을 따릅니다. 내 표의 운임 규정(Fare Rules)이 최종 기준입니다.' }
  ];

  var CANCEL_BY_REGION = {
    domestic: [
      { id: 'domestic-flat', title: '국내선은 시점과 무관한 정액 수수료가 많음',
        body: '대한항공 할인 5,000원·특가 7,000원, 아시아나 할인 8,000원·특가 12,000원(편도)처럼 정액 수수료가 많고, LCC는 출발 시점에 따라 1,000~14,000원입니다. 제주 노선 특가는 운임을 100% 떼는 경우도 있습니다.' },
      { id: 'domestic-day', title: '예약 당일 23:59까지 무료인 항공사가 있음',
        body: '제주항공·진에어·트리니티항공 등은 예약 당일 23:59 전에 취소하면 수수료가 없습니다. 예약과 결제 날짜가 다르면 수수료가 붙을 수 있습니다.' }
    ],
    asia: [
      { id: 'short-haul', title: '일본·동남아 노선 — 항공사별 예시 (편도 1인)',
        body: '진에어 지니 운임은 91일 전 무료·1일 전~당일 70,000원, 슈퍼로우는 91일 전에도 60,000원입니다. 트리니티항공 일반 운임(단·중거리)은 91일 전 무료·출발 5일 이내 70,000원, 이벤트 운임은 91일 전 70,000원입니다. 제주항공 BASIC(특가)은 91일 전 60,000원부터입니다.' }
    ],
    west: [
      { id: 'long-haul', title: '미주·유럽 노선 — 장거리는 위약금이 큼 (편도 1인)',
        body: '대한항공 장거리 스탠다드 운임은 출발 60~15일 전 200,000원, 14~4일 전 240,000원, 3일 이내 300,000원입니다. 운임 규정상 위약금이 없어도 국제선 환불 서비스 수수료 30,000원이 붙을 수 있습니다.' }
    ]
  };

  function cancelPoints(region) {
    var extra = CANCEL_BY_REGION[region] || [];
    var out = [];
    var i;
    for (i = 0; i < extra.length; i++) out.push(extra[i]);
    for (i = 0; i < CANCEL_COMMON.length; i++) out.push(CANCEL_COMMON[i]);
    return out;
  }

  function recommend(input) {
    var opts = input || {};
    var region = regionById(opts.region) ? opts.region : 'asia';
    var days = normalizeDays(opts.days);
    var party = normalizeParty(opts.party);
    var regionInfo = regionById(region);
    var partyLabels = party.map(function (id) { return partyById(id).label; });
    var coverages = buildCoverages(region, days, party);
    var checklist = buildChecklist(region, days, party);
    var mustCount = coverages.filter(function (c) { return c.level === 'must'; }).length;
    var notes = [];
    if (region === 'domestic') {
      notes.push('국내 여행은 해외실손의료비·여권 분실 특약이 해당되지 않습니다. 국민건강보험이 적용되고 기존 실손보험과 비례보상됩니다.');
    } else {
      notes.push('국내 실손보험은 원칙적으로 해외 의료기관 진료비를 보상하지 않습니다. 여행자보험의 해외 실손의료비 특약이 해외 병원비를 덮습니다.');
    }
    if (party.indexOf('solo') >= 0) {
      notes.push('혼자 여행이면 여권 사본과 보험사 긴급번호를 한곳에 저장해 두세요.');
    }
    if (party.indexOf('child') >= 0) {
      notes.push('아이는 보호자와 별도 피보험자로 등록해야 보장됩니다.');
    }
    if (party.indexOf('senior') >= 0) {
      notes.push('상품별 가입 가능 연령과 기존 질환 면책 여부를 먼저 확인하세요.');
    }
    if (party.indexOf('activity') >= 0) {
      notes.push('레저 활동은 상품별 면책 목록이 다르니 활동 이름으로 확인하세요.');
    }
    if (days >= 15) {
      notes.push('15일 이상 장기 일정입니다. 상품별 최대 보험 기간과 현지 연장 가능 여부를 확인하세요.');
    }
    return {
      region: region,
      regionLabel: regionInfo.label,
      days: days,
      party: party,
      partyLabels: partyLabels,
      coverages: coverages,
      checklist: checklist,
      cancelPoints: cancelPoints(region),
      notes: notes,
      counts: { must: mustCount, total: coverages.length, checklist: checklist.length }
    };
  }

  function summaryText(result) {
    var r = result && result.coverages ? result : recommend({});
    var lines = [];
    lines.push('[에어픽 여행자보험 체크] ' + r.regionLabel + ' · ' + r.days + '일 · ' + r.partyLabels.join(' + '));
    lines.push('꼭 챙길 특약 ' + r.counts.must + '개 · 전체 ' + r.counts.total + '개');
    for (var i = 0; i < r.coverages.length; i++) {
      var c = r.coverages[i];
      lines.push('· [' + c.levelLabel + '] ' + c.name + ' — ' + c.reason);
    }
    lines.push('');
    lines.push('출발 전 체크리스트 ' + r.checklist.length + '개');
    for (var j = 0; j < r.checklist.length; j++) lines.push('  □ ' + r.checklist[j].text);
    lines.push('');
    lines.push('항공권 취소·변경 확인 포인트');
    for (var k = 0; k < r.cancelPoints.length && k < 4; k++) lines.push('· ' + r.cancelPoints[k].title);
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html#insurance-check');
    return lines.join('\n');
  }

  function loadState() {
    var empty = { region: 'asia', days: DEFAULT_DAYS, party: ['solo'], checked: {} };
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return empty;
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return empty;
      var data = JSON.parse(raw);
      var checked = {};
      if (data && data.checked && typeof data.checked === 'object') {
        Object.keys(data.checked).forEach(function (k) { if (data.checked[k]) checked[k] = true; });
      }
      return {
        region: regionById(data.region) ? data.region : empty.region,
        days: normalizeDays(data.days),
        party: normalizeParty(data.party),
        checked: checked
      };
    } catch (err) { return empty; }
  }

  function saveState(state) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          region: state.region,
          days: state.days,
          party: state.party,
          checked: state.checked || {}
        }));
      }
    } catch (err) { /* 무시 */ }
  }

  var api = {
    UPDATED: UPDATED,
    STORAGE_KEY: STORAGE_KEY,
    VERSION: VERSION,
    MIN_DAYS: MIN_DAYS,
    MAX_DAYS: MAX_DAYS,
    DEFAULT_DAYS: DEFAULT_DAYS,
    REGIONS: REGIONS,
    PARTIES: PARTIES,
    LEVELS: LEVELS,
    COV_TEXT: COV_TEXT,
    CANCEL_COMMON: CANCEL_COMMON,
    CANCEL_BY_REGION: CANCEL_BY_REGION,
    regionById: regionById,
    partyById: partyById,
    normalizeDays: normalizeDays,
    normalizeParty: normalizeParty,
    cancelPoints: cancelPoints,
    recommend: recommend,
    summaryText: summaryText,
    loadState: loadState,
    saveState: saveState
  };
  g.InsuranceCheck = api;

  /* ================================================================ 화면 연결 */
  var state = { region: 'asia', days: DEFAULT_DAYS, party: ['solo'], checked: {} };
  var current = null;

  function el(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function renderRegions() {
    var box = el('ic-regions');
    if (!box) return;
    box.innerHTML = REGIONS.map(function (r) {
      var on = state.region === r.id;
      return '<button type="button" class="chip chip--filter ic__chip' + (on ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-ic-region="' + esc(r.id) + '"' +
        ' title="' + esc(r.caption) + '">' + esc(r.label) + '</button>';
    }).join('');
  }

  function renderParty() {
    var box = el('ic-party');
    if (!box) return;
    box.innerHTML = PARTIES.map(function (p) {
      var on = state.party.indexOf(p.id) >= 0;
      return '<button type="button" class="chip chip--filter ic__chip' + (on ? ' is-active' : '') + '"' +
        ' aria-pressed="' + (on ? 'true' : 'false') + '" data-ic-party="' + esc(p.id) + '"' +
        ' title="' + esc(p.caption) + '">' + esc(p.label) + '</button>';
    }).join('');
  }

  function renderDays() {
    var input = el('ic-days');
    if (input && String(input.value) !== String(state.days)) input.value = String(state.days);
  }

  function covHtml(c) {
    return '' +
      '<article class="ic__cov ic__cov--' + esc(c.level) + '" data-ic-cov="' + esc(c.id) + '">' +
        '<header class="ic__cov-head">' +
          '<h4 class="ic__cov-name">' + esc(c.name) + '</h4>' +
          '<span class="ic__badge ic__badge--' + esc(c.level) + '">' + esc(c.levelLabel) + '</span>' +
        '</header>' +
        '<p class="ic__cov-reason">' + esc(c.reason) + '</p>' +
        '<p class="ic__cov-tip"><strong>팁</strong> ' + esc(c.tip) + '</p>' +
      '</article>';
  }

  function renderCovs() {
    var box = el('ic-covs');
    if (!box || !current) return;
    box.innerHTML = current.coverages.map(covHtml).join('');
  }

  function checkedCount() {
    if (!current) return 0;
    var n = 0;
    for (var i = 0; i < current.checklist.length; i++) {
      if (state.checked[current.checklist[i].id]) n++;
    }
    return n;
  }

  function renderChecklist() {
    var box = el('ic-checklist');
    if (!box || !current) return;
    box.innerHTML = current.checklist.map(function (item) {
      var on = !!state.checked[item.id];
      return '<li class="ic__checkitem">' +
        '<label class="ic__checklabel">' +
          '<input type="checkbox" class="ic__checkbox" data-ic-check="' + esc(item.id) + '"' + (on ? ' checked' : '') + ' />' +
          '<span>' + esc(item.text) + '</span>' +
        '</label>' +
      '</li>';
    }).join('');

    var total = current.checklist.length;
    var done = checkedCount();
    var text = el('ic-progress');
    var bar = el('ic-bar');
    if (text) text.textContent = done + ' / ' + total + ' 완료';
    if (bar) bar.style.width = (total ? Math.round(done / total * 100) : 0) + '%';
    var reset = el('ic-reset');
    if (reset) reset.disabled = done === 0;
  }

  function renderCancel() {
    var box = el('ic-cancel');
    if (!box || !current) return;
    box.innerHTML = current.cancelPoints.map(function (p) {
      return '<li class="ic__cpoint">' +
        '<h4 class="ic__cpoint-title">' + esc(p.title) + '</h4>' +
        '<p class="ic__cpoint-body">' + esc(p.body) + '</p>' +
      '</li>';
    }).join('');
  }

  function renderSummary() {
    var box = el('ic-summary');
    if (!box || !current) return;
    box.innerHTML = '<strong>' + esc(current.regionLabel) + ' · ' + current.days + '일 · ' +
      esc(current.partyLabels.join(' + ')) + '</strong>' +
      '<span>꼭 챙길 특약 ' + current.counts.must + '개 · 전체 ' + current.counts.total +
      '개 · 체크리스트 ' + current.counts.checklist + '개 · 기준일 ' + esc(UPDATED) + '</span>';
    var notes = el('ic-notes');
    if (notes) {
      notes.innerHTML = current.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
    }
  }

  function renderAll() {
    current = recommend({ region: state.region, days: state.days, party: state.party });
    renderRegions();
    renderParty();
    renderDays();
    renderSummary();
    renderCovs();
    renderChecklist();
    renderCancel();
  }

  function currentSummaryText() {
    var r = current || recommend({ region: state.region, days: state.days, party: state.party });
    return summaryText(r);
  }

  function setCopyStatus(message) {
    var box = el('ic-copy-status');
    if (box) box.textContent = message || '';
  }

  function copySummary() {
    var text = currentSummaryText();
    function done(ok) {
      setCopyStatus(ok ? '특약·체크리스트·취소 포인트를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 화면의 내용을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else {
      done(false);
    }
  }

  function shareSummary() {
    var text = currentSummaryText();
    function done(result) {
      setCopyStatus(result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 내용을 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 화면의 내용을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 여행자보험·취소수수료 체크', text: text }, done);
    } else if (g.AirPickShare && g.AirPickShare.copyText) {
      g.AirPickShare.copyText(text, function (ok) { done(ok ? 'copied' : 'failed'); });
    } else if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done('copied'); }, function () { done('failed'); });
    } else {
      done('failed');
    }
  }

  function toggleParty(id) {
    if (id === 'solo') {
      state.party = ['solo'];
      return;
    }
    var next = state.party.filter(function (p) { return p !== 'solo'; });
    var idx = next.indexOf(id);
    if (idx >= 0) next.splice(idx, 1); else next.push(id);
    state.party = next.length ? next : ['solo'];
  }

  function init() {
    var saved = loadState();
    state.region = saved.region;
    state.days = saved.days;
    state.party = saved.party;
    state.checked = saved.checked || {};

    renderAll();

    var regions = el('ic-regions');
    if (regions) {
      regions.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-ic-region]') : null;
        if (!btn) return;
        state.region = btn.getAttribute('data-ic-region');
        saveState(state);
        renderAll();
      });
    }

    var party = el('ic-party');
    if (party) {
      party.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-ic-party]') : null;
        if (!btn) return;
        toggleParty(btn.getAttribute('data-ic-party'));
        saveState(state);
        renderAll();
      });
    }

    var days = el('ic-days');
    if (days) {
      days.addEventListener('change', function () {
        state.days = normalizeDays(days.value);
        saveState(state);
        renderAll();
      });
      days.addEventListener('input', function () {
        if (days.value === '') return;
        var n = normalizeDays(days.value);
        if (String(n) === String(days.value)) {
          state.days = n;
          saveState(state);
          renderAll();
        }
      });
    }

    var list = el('ic-checklist');
    if (list) {
      list.addEventListener('change', function (event) {
        var box = event.target;
        if (!box || !box.getAttribute) return;
        var id = box.getAttribute('data-ic-check');
        if (!id) return;
        if (box.checked) state.checked[id] = true; else delete state.checked[id];
        saveState(state);
        renderChecklist();
      });
    }

    var reset = el('ic-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        state.checked = {};
        saveState(state);
        renderChecklist();
      });
    }

    var copyBtn = el('ic-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('ic-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
  }

  api.copySummary = copySummary;
  api.shareSummary = shareSummary;
  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
