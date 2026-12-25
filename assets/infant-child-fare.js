/* =========================================================================
   에어픽(AirPick) · 국제선 유아·소아 항공권 요금·무료 수하물·유모차 비교기
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickInfantChildFare)과 화면 연결(InfantChildFareUI)을 나눕니다.
     계산은 tests/infant-child-fare.test.js 에서 검증합니다.
   · 기준(2026-12-25 확인) — 국내 항공사 7곳 공식 안내·운송약관·수하물 안내
       대한항공(KE): 유아 생후 7일~, 국내선 무료·국제선 성인 정상운임 10%,
         국내선 소아 정상운임 75%, 국제선 소아 구간별 상이. 유아 국제선 무료 위탁
         10kg(세 변 합 115cm)·접이식 유모차 1개·카시트(또는 요람) 1개, 국내선은
         유모차+카시트(또는 요람). 유모차 세 변 합 115cm·일자형 완전 접힘(20×20×100cm)
         기내 반입. 요람 국제선 일반석·프레스티지 키 75cm·11kg 이하·48시간 전 신청.
       아시아나항공(OZ): 유아 생후 7일~, 국내선 무료·국제선 성인 통상운임 10%,
         소아 국내선 정상운임 75%(만 2~13세 미만)·국제선 만 12세 미만(운임별 상이).
         유아 무료 위탁 미주 23kg·미주 외 10kg 1개(158cm) + 유모차·보행기·카시트·요람
         중 1개, 국내선은 유아 위탁 없음(보조기구 1개). 요람 기종별 71~76cm·10~14kg.
       제주항공(7C): 유아 국내 7일·국제 14일~, 국내선 무료·국제선 성인 운임 10%.
         소아 국내 만 2~13세 미만 FLEX(공시) 10% 할인, 국제 만 2~12세 미만 일부 운임
         75%. 유아 무료 위탁 국내선 없음(유모차·요람·카시트 중 1개), 국제선 10kg
         (괌/사이판 1개 10kg). 카시트 43×38×70cm·FAA 인증·정방향. 요람 없음.
       진에어(LJ): 유아 생후 7일~, 국내선 무료·국제선 성인 정상운임 10%.
         소아 국내 만 24개월~만 13세 미만 10% 할인(슈퍼로우 제외), 국제 만 12세 미만.
         유아 무료 위탁 국내선 폴딩형 유모차·카시트 중 1개, 국제선 10kg(115cm) 1개 +
         접는 유모차 또는 카시트 1개.
       트리니티항공(TW, 옛 티웨이항공 2026-09-10 사명 변경): 유아 국내 7일·국제 14일~,
         국내선 무료, 국제선은 여정별 산정(예약 화면 확인). 소아 국내 만 2~13세 미만
         편도 5,000원 할인, 국제 만 2~12세 미만 일반·일부 스마트 운임 25% 할인.
         유아 무료 위탁: 국내선 유모차 또는 카시트 중 1개, 국제선(일반 국제선)은
         유모차·카시트 중 1개(일부 노선 10kg 1개 추가, 총 2개). 요람 A330·B777 국제선
         11kg·70cm 이하, 출발 2일 전 예약센터 신청.
       에어부산(BX): 유아 국내 7일·국제 14일~, 국내선 무료·국제선 성인 판매가의 10%.
         소아 국내 만 2~13세 미만 통상운임 90%, 국제 만 2~12세 미만. 유아 무료 위탁
         국내선 없음, 국제선 10kg(특가·이벤트 제외) + 유아보조기구 1개 무료 위탁.
       이스타항공(ZE): 유아 국내 7일·국제 14일~, 국내선 무료, 국제선 유아 운임 비율
         공식 안내 없음(예약 화면 확인). 소아 국내 만 2~13세 미만 정상운임 5,000원
         할인·공항이용료 50%, 국제 만 2~12세 미만. 유아 무료 위탁 국내선 유모차·요람·
         카시트 중 1개, 국제선 1개 + 무료 위탁 10kg(할인·일반 운임만). 유모차 세 변 합
         115cm 이내 접이식 소형 기내 반입. 안전의자 가로 43cm 이하·창가 좌석.
   · 공식 자료에서 숫자를 확인하지 못한 값은 추정하지 않고 '확인 필요/운임별 상이'로
     표시합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-25';
  var DAY_MS = 86400000;

  /* route: 국제선(intl) · 국내선(dom) */
  var ROUTES = [
    { id: 'intl', label: '국제선' },
    { id: 'dom', label: '국내선' }
  ];

  /* fare kind: rate(비율) · free(무료) · flat(정액 할인) · unknown(확인 필요) */
  var AIRLINES = [
    {
      id: 'ke', code: 'KE', name: '대한항공',
      minDays: { dom: 7, intl: 7 },
      ageCount: '구간별 탑승일 기준',
      childAge: { intl: [2, 12], dom: [2, 13] },
      infantFare: { dom: { kind: 'free', text: '무료' }, intl: { kind: 'rate', rate: 0.10, basis: '성인 정상운임', text: '성인 정상운임의 10%' } },
      childFare: { dom: { kind: 'rate', rate: 0.75, basis: '정상운임', text: '정상운임 75%' }, intl: { kind: 'unknown', text: '구간별 상이(예약 화면 확인)' } },
      infantBag: { dom: '없음 — 접이식 유모차 1개 + 카시트(또는 요람) 1개', intl: '10kg 이하·세 변 합 115cm 이내 1개 + 접이식 유모차 1개 + 카시트(또는 요람) 1개' },
      infantCabin: '좌석 미점유 · 보호자 무릎 (유아 기내 수하물 별도 없음)',
      strollerCabin: '세 변 합 115cm 이하 + 일자형 완전 접힘(20×20×100cm 이내)',
      strollerGate: '초과 시 탑승구 위탁 · 국제선 도착지 탑승구 앞, 국내선 수하물 수취대',
      bassinet: '국제선 일반석·프레스티지 · 키 75cm·11kg 이하 · 출발 48시간 전(프레스티지 24시간 전)까지 신청',
      carSeat: '별도 좌석 구매 유아·소아 · FAA 인증 · 창가·중앙열 가운데 좌석',
      perAdult: '성인 1명당 유아 1명 · 2명 이상은 1명 소아 운임(좌석)'
    },
    {
      id: 'oz', code: 'OZ', name: '아시아나항공',
      minDays: { dom: 7, intl: 7 },
      ageCount: '각 구간 탑승일 기준(국제 소아 상한은 첫 구간 출발일)',
      childAge: { intl: [2, 12], dom: [2, 13] },
      infantFare: { dom: { kind: 'free', text: '무료' }, intl: { kind: 'rate', rate: 0.10, basis: '성인 통상운임', text: '성인 통상운임의 10%' } },
      childFare: { dom: { kind: 'rate', rate: 0.75, basis: '정상운임', text: '정상운임 75%' }, intl: { kind: 'unknown', text: '운임별 상이(예약 화면 확인)' } },
      infantBag: { dom: '없음 — 유모차·보행기·카시트·요람 중 1개', intl: '미주 23kg 1개 / 미주 외 10kg 1개(세 변 합 158cm) + 유모차·보행기·카시트·요람 중 1개' },
      infantCabin: '좌석 미점유 · 보호자 무릎 (유아 기내 수하물 별도 없음)',
      strollerCabin: '세 변 합 115cm 이하(일자형 소형은 115×25×25cm 이내)',
      strollerGate: '탑승구 위탁 · 도착지 게이트 수령(공항 사정에 따라 수하물 수취대) · 타 항공사 연결·공동운항편은 적용 불가',
      bassinet: '비즈니스·이코노미 기종별 · 비즈 A380·A350·B777 71cm·10kg / 비즈 A330·A321·이코노미(A350 제외) 76cm·14kg / 이코노미 A350 71cm·14kg · 48시간 전 예약센터',
      carSeat: '별도 좌석 구매 유아·소아 · FAA 승인 등 · 너비 43cm 이하 · 창가·중앙열 가운데 좌석',
      perAdult: '성인 1명당 유아 1명 · 2명 이상은 1명 소아 운임(좌석)'
    },
    {
      id: '7c', code: '7C', name: '제주항공',
      minDays: { dom: 7, intl: 14 },
      ageCount: '국내선 각 구간 탑승일 · 국제선 최초 출발일 기준',
      childAge: { intl: [2, 12], dom: [2, 13] },
      infantFare: { dom: { kind: 'free', text: '무료' }, intl: { kind: 'rate', rate: 0.10, basis: '성인 운임', text: '성인 운임의 10%' } },
      childFare: { dom: { kind: 'rate', rate: 0.90, basis: 'FLEX(공시) 운임', text: 'FLEX 운임 10% 할인(비즈라이트 제외)' }, intl: { kind: 'rate', rate: 0.75, basis: '일부 운임', text: '일부 운임 성인 운임의 75%' } },
      infantBag: { dom: '없음 — 완전히 접는 유모차·요람·카시트 중 1개', intl: '10kg(괌/사이판 1개 10kg) · 적용 운임에 따라 제한될 수 있음 + 유모차·요람·카시트 중 1개' },
      infantCabin: '좌석 미점유 · 보호자 무릎 (모바일 탑승권 발급 제한 · 카운터 발급)',
      strollerCabin: '일자형으로 접히는 소형 유아차 · 세 변 합 115cm 이내',
      strollerGate: '수속 카운터 또는 탑승구 위탁 · 도착지 탑승구 또는 수하물 수취 구역',
      bassinet: '기내 요람(배시넷) 없음 — 좌석을 사는 유아는 소아 운임 + 유아용 카시트 필수',
      carSeat: '가로 43×세로 38×높이 70cm 이내 · 정방향 · FAA 인증 또는 항공기 사용 표시 제품',
      perAdult: '성인 1명당 유아 1명 · 좌석을 원하면 소아 운임(좌석 점유 시 카시트 필수) · 사전 좌석 무료 요청 48시간 전'
    },
    {
      id: 'lj', code: 'LJ', name: '진에어',
      minDays: { dom: 7, intl: 7 },
      ageCount: '탑승일 기준(왕복 기준일은 항공사 확인)',
      childAge: { intl: [2, 12], dom: [2, 13] },
      infantFare: { dom: { kind: 'free', text: '무료' }, intl: { kind: 'rate', rate: 0.10, basis: '성인 정상운임', text: '성인 정상운임의 10%' } },
      childFare: { dom: { kind: 'rate', rate: 0.90, basis: '지니·플렉스 운임', text: '지니·플렉스 운임 10% 할인(슈퍼로우 제외)' }, intl: { kind: 'unknown', text: '운임별 상이(예약 화면 확인)' } },
      infantBag: { dom: '없음 — 폴딩형 유모차·카시트 중 1개', intl: '10kg 이하·세 변 합 115cm 이내 1개 + 접는 유모차 또는 카시트 1개' },
      infantCabin: '좌석 미점유 · 보호자 무릎 (교통약자 지정석 24시간 전 또는 공항 수속 신청)',
      strollerCabin: '접는 소형 유모차(기내 반입 크기는 탑승 수속 시 확인)',
      strollerGate: '탑승구까지 사용 후 탑승구 위탁 · 일부 공항은 카운터 위탁',
      bassinet: '기내 요람(배시넷) 없음 — 좌석이 필요하면 소아 운임 항공권 구매',
      carSeat: '기내 사용 인증 제품에 한해 허용 · 별도 좌석 구매 필요',
      perAdult: '성인 1명당 유아 1명 · 2명 이상은 1명 좌석(소아 운임) 구매'
    },
    {
      id: 'tw', code: 'TW', name: '트리니티항공(옛 티웨이)',
      minDays: { dom: 7, intl: 14 },
      ageCount: '국내선 각 구간 탑승일 · 국제선 최초 출발일 기준',
      childAge: { intl: [2, 12], dom: [2, 13] },
      infantFare: { dom: { kind: 'free', text: '무료' }, intl: { kind: 'unknown', text: '여정별 산정(예약 화면 확인)' } },
      childFare: { dom: { kind: 'flat', amount: 5000, text: '편도 5,000원 할인(일반·일부 스마트 운임)' }, intl: { kind: 'rate', rate: 0.75, basis: '일반·일부 스마트 운임', text: '일반·일부 스마트 운임 25% 할인' } },
      infantBag: { dom: '없음 — 유모차 또는 유아용 카시트 중 1개', intl: '일반 국제선은 유모차·카시트 중 1개(이벤트 운임) · 그 외 운임은 10kg 1개 + 유모차·보행기·카시트·요람 중 1개' },
      infantCabin: '좌석 미점유 · 보호자 무릎 (성인 1명당 유아 1명, 2명째는 소아 운임 + 안전의자 필수)',
      strollerCabin: '접었을 때 세 변 합 115cm(55×40×20cm) 이내 또는 일자형 우산형 100×20×20cm 이내',
      strollerGate: '카운터 또는 탑승구 위탁 · 도착지 탑승구 앞 또는 수하물 수취장(해외 공항 사정에 따라 다름)',
      bassinet: 'A330·B777 국제선 · 체중 11kg·키 70cm 이하 · 출발 2일 전까지 예약센터 신청(설치 좌석 구매 시 무료)',
      carSeat: '가로 41×세로 40×등받이 75cm 이하 · 앞보기 설치 · FAA 인증 · 통로측·비상구열 제외',
      perAdult: '성인 1명당 유아 1명 · 2명 이상 동반 시 1명은 소아 운임 + 유아용 안전의자 필수'
    },
    {
      id: 'bx', code: 'BX', name: '에어부산',
      minDays: { dom: 7, intl: 14 },
      ageCount: '탑승일 기준',
      childAge: { intl: [2, 12], dom: [2, 13] },
      infantFare: { dom: { kind: 'free', text: '무료' }, intl: { kind: 'flat-unknown', text: '노선별 고정 금액(예약 화면 확인)' } },
      childFare: { dom: { kind: 'rate', rate: 0.90, basis: '통상운임', text: '통상운임 90%' }, intl: { kind: 'unknown', text: '운임별 상이(예약 화면 확인)' } },
      infantBag: { dom: '없음 — 유모차·보행기·카시트·휴대용 바구니 중 1개 무료 위탁', intl: '10kg(세 변 합 203cm · 특가·이벤트 운임 제외) + 유아보조기구(유모차·보행기·카시트·바구니) 1개 무료 위탁' },
      infantCabin: '좌석 미점유 · 보호자 무릎 (유아용품 1개는 기내 추가 휴대 허용)',
      strollerCabin: '유아용품(유모차 등) 1개 기내 추가 휴대 허용(크기 기준은 항공사 안내 확인)',
      strollerGate: '유아보조기구 1개 무료 위탁 · 탑승구 사용 여부는 공항 안내 확인',
      bassinet: '기내 요람(배시넷) 안내 확인 필요 — 유아보조기구(휴대용 바구니) 1개 무료 위탁',
      carSeat: '유아보조기구 1개 무료 위탁 · 기내 사용 기준은 항공사 확인',
      perAdult: '성인 1명당 유아 1명 · 교통약자 우선좌석 전날 18시까지 또는 공항 수속 신청'
    },
    {
      id: 'ze', code: 'ZE', name: '이스타항공',
      minDays: { dom: 7, intl: 14 },
      ageCount: '국제선 최초 출발일 · 국내선 탑승일 기준',
      childAge: { intl: [2, 12], dom: [2, 13] },
      infantFare: { dom: { kind: 'free', text: '무료' }, intl: { kind: 'unknown', text: '공식 비율 안내 없음(예약 화면 확인)' } },
      childFare: { dom: { kind: 'flat', amount: 5000, text: '정상운임 5,000원 할인(공항이용료 50%)' }, intl: { kind: 'unknown', text: '운임별 상이(예약 화면 확인)' } },
      infantBag: { dom: '없음 — 유모차·요람·카시트 중 1개', intl: '유모차·요람·카시트 중 1개 + 무료 위탁 10kg(할인·일반 운임만 · 특가 운임 없음)' },
      infantCabin: '좌석 미점유 · 보호자 무릎 (요람 서비스 없음)',
      strollerCabin: '세 변 합 115cm 이내 접이식 소형 유모차',
      strollerGate: '카운터 또는 탑승구 위탁 · 도착지 탑승구·수하물 수취대(청주·대구·김포·제주·푸꾸옥 등 일부 공항 제외)',
      bassinet: '기내 요람(배시넷) 없음',
      carSeat: '기내용 안전의자 지참 시에만 좌석 점유 가능 · 가로 43cm 이하 · 창가 좌석 · Amsafe CARES 하네스만',
      perAdult: '성인 1명당 유아 1명 · 별도 좌석 유아는 소아 운임(정상운임 5,000원 할인)'
    }
  ];

  var DEFAULTS = { age: 1, airlineId: 'ke', routeId: 'intl', adultFare: 500000, count: 1, stroller: 110 };
  var MAX_COUNT = 4;

  var PRESETS = [
    { id: 'seollal-baby', label: '설 연휴 첫 아기 11개월 · 대한항공', age: 1, airlineId: 'ke', routeId: 'intl', adultFare: 500000, count: 1, stroller: 110 },
    { id: 'toddler-7c', label: '돌 지난 3세 · 제주항공 국제선', age: 3, airlineId: '7c', routeId: 'intl', adultFare: 320000, count: 1, stroller: 100 },
    { id: 'family-tw', label: '4세 소아 · 트리니티 국제선', age: 4, airlineId: 'tw', routeId: 'intl', adultFare: 380000, count: 1, stroller: 90 },
    { id: 'domestic-oz', label: '2세 · 아시아나 국내선', age: 2, airlineId: 'oz', routeId: 'dom', adultFare: 90000, count: 1, stroller: 110 },
    { id: 'stroller-125', label: '유모차 125cm · 대한항공', age: 0, airlineId: 'ke', routeId: 'intl', adultFare: 500000, count: 1, stroller: 125 },
    { id: 'school-ze', label: '9세 소아 · 이스타 국제선', age: 9, airlineId: 'ze', routeId: 'intl', adultFare: 280000, count: 1, stroller: 0 }
  ];

  function airlineById(id) {
    for (var i = 0; i < AIRLINES.length; i++) if (AIRLINES[i].id === id) return AIRLINES[i];
    return null;
  }
  function routeById(id) {
    for (var i = 0; i < ROUTES.length; i++) if (ROUTES[i].id === id) return ROUTES[i];
    return null;
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtWon(n) {
    var v = Math.round(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  /* 만 나이 0~17 구분: infant(만 2세 미만) · child · adult */
  function classifyAge(age, airline, routeId) {
    if (age < 2) return 'infant';
    var range = airline.childAge[routeId === 'dom' ? 'dom' : 'intl'];
    return (age >= range[0] && age < range[1]) ? 'child' : 'adult';
  }

  function ageLabel(age) {
    return '만 ' + age + '세';
  }

  function fareFor(fare, adultFare) {
    if (!fare) return { amount: null, text: '' };
    if (fare.kind === 'free') return { amount: 0, text: '무료' };
    if (fare.kind === 'rate') {
      if (!(adultFare > 0)) return { amount: null, text: fare.text };
      return { amount: Math.round(adultFare * fare.rate), text: fare.text + ' = 약 ' + fmtWon(adultFare * fare.rate) };
    }
    if (fare.kind === 'flat') {
      if (!(adultFare > 0)) return { amount: null, text: fare.text };
      return { amount: Math.max(0, adultFare - fare.amount), text: fare.text + ' = 약 ' + fmtWon(Math.max(0, adultFare - fare.amount)) };
    }
    return { amount: null, text: fare.text };
  }

  function invalidResult() {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '나이를 입력하세요',
      headline: '아이 만 나이를 0~17 사이로 입력하세요',
      desc: '만 나이는 생일 당일부터 한 살을 더 셉니다. 만 2세 미만은 유아(INF), 국제선 만 2~11세는 소아(CHD)입니다.',
      numbers: [], rows: [], foot: ''
    };
  }

  /* ------------------------------------------------------------ 판정 로직 */
  function evaluate(input) {
    var raw = input || {};
    var age = Math.round(Number(raw.age));
    var airline = airlineById(raw.airlineId) || AIRLINES[0];
    var route = routeById(raw.routeId) || ROUTES[0];
    var adultFare = Number(raw.adultFare);
    var count = Math.round(Number(raw.count));
    var stroller = Number(raw.stroller);
    if (!isFinite(age) || age < 0 || age > 17) return invalidResult();
    if (!isFinite(count) || count < 1) count = 1;
    if (count > MAX_COUNT) count = MAX_COUNT;
    if (!isFinite(stroller) || stroller < 0) stroller = 0;
    if (!isFinite(adultFare) || adultFare < 0) adultFare = 0;

    var kind = classifyAge(age, airline, route.id);
    var isDom = route.id === 'dom';
    var minDays = airline.minDays[isDom ? 'dom' : 'intl'];
    var range = airline.childAge[isDom ? 'dom' : 'intl'];

    var status, tone, badge, headline, desc;
    var numbers = [], rows = [];
    function pushNum(label, strong, em) { numbers.push({ label: label, strong: strong, em: em || '' }); }
    function pushRow(name, strongText, em) { rows.push({ name: name, strong: strongText, em: em || '' }); }

    var infantFare = fareFor(airline.infantFare[isDom ? 'dom' : 'intl'], adultFare);
    var childFare = fareFor(airline.childFare[isDom ? 'dom' : 'intl'], adultFare);
    var estAmount = null;

    if (kind === 'infant') {
      status = 'infant'; tone = 'ok';
      badge = ageLabel(age) + ' · 유아(INF) — ' + (isDom ? '국내선 무료' : airline.infantFare.intl.text);
      headline = isDom
        ? '국내선 유아는 좌석 없이 무료 — 유모차·카시트 1개 무료'
        : ageLabel(age) + ' 유아는 좌석 없이 보호자 무릎 · ' + airline.name + ' 국제선 ' + airline.infantFare.intl.text;
      desc = airline.name + '은 ' + (isDom ? '국내선 생후 ' : '국제선 생후 ') + minDays + '일부터 탑승할 수 있고, 유아는 좌석을 점유하지 않아 '
        + (isDom ? '국내선 운임은 무료입니다.' : '국제선 운임은 ' + airline.infantFare.intl.text + '입니다.') +
        ' 좌석이 필요하면 소아 운임으로 예약하세요. 나이는 ' + airline.ageCount + '입니다.';
      estAmount = infantFare.amount;
    } else if (kind === 'child') {
      status = 'child'; tone = 'ok';
      badge = ageLabel(age) + ' · 소아(CHD) — ' + (isDom ? airline.childFare.dom.text : airline.childFare.intl.text);
      headline = ageLabel(age) + ' 소아는 좌석을 받고 ' + airline.name + ' ' + (isDom ? '국내선 ' : '국제선 ') + (isDom ? airline.childFare.dom.text : airline.childFare.intl.text);
      desc = airline.name + ' 소아 기준은 ' + (isDom ? '국내선 만 ' + range[0] + '세~만 ' + (range[1] - 1) + '세' : '국제선 만 ' + range[0] + '세~만 ' + (range[1] - 1) + '세')
        + '입니다(나이 계산: ' + airline.ageCount + '). '
        + (isDom ? '국내선 소아 운임은 ' + airline.childFare.dom.text + '입니다.' : '국제선 소아 운임은 ' + airline.childFare.intl.text + '입니다.')
        + ' 특가·이벤트 운임은 소아 할인이 없어 성인과 같은 금액인 경우가 많으니 결제 화면 총액을 확인하세요.';
      estAmount = childFare.amount;
    } else {
      status = 'adult'; tone = 'warn';
      badge = ageLabel(age) + ' · 성인 운임 — ' + airline.name + (isDom ? ' 국내선' : ' 국제선') + ' 소아 기준 초과';
      headline = ageLabel(age) + '는 소아 기준(만 ' + (range[1] - 1) + '세까지)을 넘어 성인 운임입니다';
      desc = airline.name + ' ' + (isDom ? '국내선' : '국제선') + ' 소아는 만 ' + range[0] + '세 이상 만 ' + range[1] + '세 미만(만 ' + (range[1] - 1)
        + '세까지)이라 ' + ageLabel(age) + '는 성인 항공권을 구매합니다. 유모차·수하물은 성인 기준을 따릅니다.';
    }

    /* 무료 위탁(유아) */
    var infantBagText = intervalBag(airline.infantBag[isDom ? 'dom' : 'intl'], kind);
    /* 유모차 판정 */
    var strollerState, strollerBadge, strollerEm;
    if (!(stroller > 0)) {
      strollerState = 'none'; strollerBadge = '유모차 없음'; strollerEm = '세 변 합을 넣으면 기내 반입 여부를 판정합니다';
    } else if (stroller <= 115 + 1e-9) {
      strollerState = 'ok'; strollerBadge = '기내 반입 가능 (세 변 합 ' + fmtCm(stroller) + 'cm)'; strollerEm = airline.name + ': ' + airline.strollerCabin;
    } else {
      strollerState = 'gate'; strollerBadge = '기내 반입 불가 — 탑승구 위탁 (세 변 합 ' + fmtCm(stroller) + 'cm)'; strollerEm = '세 변 합 115cm 초과 · ' + airline.strollerGate;
    }

    var ratio = (kind !== 'adult') ? Math.max(0, Math.min(100, Math.round((estAmount !== null && adultFare > 0) ? (estAmount / adultFare * 100) : 0))) : null;

    pushNum('아이 구분', ageLabel(age) + ' · ' + (kind === 'infant' ? '유아(INF)' : (kind === 'child' ? '소아(CHD)' : '성인')),
      (kind === 'infant' ? '만 2세 미만 · ' : (kind === 'child' ? '만 ' + range[0] + '~' + (range[1] - 1) + '세 · ' : '소아 기준 초과 · ')) + '탑승 가능 생후 ' + minDays + '일~');
    if (kind === 'infant') {
      pushNum('유아 요금 (1인)', infantFare.amount !== null ? fmtWon(infantFare.amount) : '확인 필요',
        (isDom ? '국내선 무료' : adultFare > 0 && infantFare.amount !== null ? (airline.infantFare.intl.basis || '성인 운임') + '의 ' + ratio + '%' : airline.infantFare.intl.text));
      if (count > 1) pushNum('유아 ' + count + '명 예상', infantFare.amount !== null ? fmtWon(infantFare.amount * count) : '확인 필요', '유아 요금 × ' + count + '명');
    } else if (kind === 'child') {
      pushNum('소아 요금 (1인)', childFare.amount !== null ? fmtWon(childFare.amount) : '확인 필요',
        (adultFare > 0 && childFare.amount !== null ? '성인 운임의 ' + ratio + '% · ' + (childFare.text.indexOf(' = ') >= 0 ? childFare.text.split(' = ')[0] : childFare.text) : childFare.text));
      if (count > 1) pushNum('소아 ' + count + '명 예상', childFare.amount !== null ? fmtWon(childFare.amount * count) : '확인 필요', '소아 요금 × ' + count + '명');
    } else {
      pushNum('성인 운임', adultFare > 0 ? fmtWon(adultFare) : '입력 필요', '입력한 성인 정상운임');
      pushNum('아이 나이', ageLabel(age), '소아 기준(만 ' + (range[1] - 1) + '세) 초과');
    }
    pushNum('유모차', strollerState === 'none' ? '없음' : (strollerState === 'ok' ? '기내 반입 가능' : '탑승구 위탁'), stroller > 0 ? '세 변 합 ' + fmtCm(stroller) + 'cm · 기준 115cm' : '세 변 합(cm)을 입력하세요');

    pushRow('기내 수하물 (유아)', '좌석 미점유 · 보호자 무릎', airline.infantCabin);
    pushRow('무료 위탁 (유아)', (isDom ? '국내선: ' : '국제선: ') + airline.infantBag[isDom ? 'dom' : 'intl'], kind === 'adult' ? '성인 기준 수하물 적용(별도 확인)' : '');
    pushRow('무료 위탁 (소아)', '성인과 동일', '소아는 좌석을 점유하므로 성인과 같은 무료 수하물 허용량');
    pushRow('유모차', strollerBadge, '기내 반입: ' + airline.strollerCabin + ' · ' + airline.strollerGate);
    pushRow('기내 요람(배시넷)', airline.bassinet.indexOf('없음') < 0 && airline.bassinet.indexOf('안내 확인') < 0 ? '신청 가능 — ' + airline.bassinet : airline.bassinet, '수량 한정 · 조기 마감될 수 있음');
    pushRow('카시트(안전의자)', airline.carSeat, '기내 사용 조건은 항공사 확인');
    pushRow('동반 기준', airline.perAdult, '예약 시 유아·소아를 인원에 포함해야 함');

    var foot = '기준일 ' + UPDATED + ' · ' + airline.name + ' 공식 홈페이지·운송약관(2026-12 확인)을 정리한 참고값입니다. 운임·수하물·유모차 규정은 노선·운임·기종에 따라 달라질 수 있으니 결제 전 예약 화면과 항공사 공식 안내를 다시 확인하세요.';

    return {
      valid: true, status: status, tone: tone, badge: badge, headline: headline, desc: desc,
      age: age, kind: kind, airlineId: airline.id, routeId: route.id, adultFare: adultFare, count: count,
      stroller: stroller, strollerState: strollerState, minDays: minDays, childRange: range,
      infantFare: infantFare, childFare: childFare, estAmount: estAmount,
      numbers: numbers, rows: rows, foot: foot
    };
  }

  function intervalBag(text, kind) {
    return kind === 'adult' ? '성인 기준 수하물 적용' : text;
  }

  function fmtCm(v) {
    var r = Math.round(v * 10) / 10;
    return (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : r.toFixed(1);
  }

  /* ------------------------------------------------------------ 결과 HTML */
  function summaryText(r) {
    if (!r || !r.valid) return '에어픽 유아·소아 항공권 체크 — 아이 나이를 입력하세요.\nairpick-kr.github.io/infant-child-fare.html';
    var airline = airlineById(r.airlineId), route = routeById(r.routeId);
    var lines = [];
    lines.push('[에어픽 유아·소아 항공권 요금·수하물 체크]');
    lines.push('- 입력: ' + ageLabel(r.age) + ' · ' + (airline ? airline.name : '') + ' · ' + (route ? route.label : '') + ' · 성인 정상운임 ' + fmtWon(r.adultFare));
    lines.push('- 구분: ' + r.badge);
    lines.push('- ' + r.headline);
    for (var i = 0; i < r.rows.length; i++) {
      lines.push('- ' + r.rows[i].name + ': ' + r.rows[i].strong + (r.rows[i].em ? ' (' + r.rows[i].em + ')' : ''));
    }
    lines.push('airpick-kr.github.io/infant-child-fare.html');
    return lines.join('\n');
  }

  function resultHTML(r) {
    if (!r) return '';
    var html = '<div class="icf__top icf__top--' + r.tone + '">';
    html += '<span class="icf__badge icf__badge--' + r.tone + '">' + esc(r.badge) + '</span>';
    html += '<p class="icf__headline">' + esc(r.headline) + '</p>';
    html += '<p class="icf__desc">' + esc(r.desc) + '</p>';
    if (r.numbers && r.numbers.length) {
      html += '<ul class="icf__numbers">';
      for (var i = 0; i < r.numbers.length; i++) {
        var n = r.numbers[i];
        html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.rows && r.rows.length) {
      html += '<ul class="icf__rows">';
      for (var j = 0; j < r.rows.length; j++) {
        var row = r.rows[j];
        html += '<li><span class="icf__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.foot) html += '<p class="icf__foot">' + esc(r.foot) + '</p>';
    html += '</div>';
    return html;
  }

  /* ================================================================ 화면 연결 */
  var uiState = {
    age: DEFAULTS.age, airlineId: DEFAULTS.airlineId, routeId: DEFAULTS.routeId,
    adultFare: DEFAULTS.adultFare, count: DEFAULTS.count, stroller: DEFAULTS.stroller
  };
  var lastResult = null;
  var presetApplied = false;

  function el(id) { return document.getElementById(id); }

  function setStatus(msg) {
    var node = el('icf-copy-status');
    if (node) node.textContent = msg || '';
  }

  function syncDom() {
    if (el('icf-age')) el('icf-age').value = uiState.age;
    if (el('icf-airline')) el('icf-airline').value = uiState.airlineId;
    if (el('icf-route')) el('icf-route').value = uiState.routeId;
    if (el('icf-adult-fare')) el('icf-adult-fare').value = uiState.adultFare;
    if (el('icf-count')) el('icf-count').value = uiState.count;
    if (el('icf-stroller')) el('icf-stroller').value = uiState.stroller;
  }

  function readForm() {
    return {
      age: el('icf-age') ? el('icf-age').value : uiState.age,
      airlineId: el('icf-airline') ? el('icf-airline').value : uiState.airlineId,
      routeId: el('icf-route') ? el('icf-route').value : uiState.routeId,
      adultFare: el('icf-adult-fare') ? el('icf-adult-fare').value : uiState.adultFare,
      count: el('icf-count') ? el('icf-count').value : uiState.count,
      stroller: el('icf-stroller') ? el('icf-stroller').value : uiState.stroller
    };
  }

  function update() {
    var raw = readForm();
    uiState.age = raw.age; uiState.airlineId = raw.airlineId; uiState.routeId = raw.routeId;
    uiState.adultFare = raw.adultFare; uiState.count = raw.count; uiState.stroller = raw.stroller;
    var result = evaluate({
      age: uiState.age, airlineId: uiState.airlineId, routeId: uiState.routeId,
      adultFare: uiState.adultFare, count: uiState.count, stroller: uiState.stroller
    });
    lastResult = result;
    var box = el('icf-result');
    if (box) box.innerHTML = resultHTML(result);
  }

  function applyPreset(p) {
    if (!p) return;
    uiState.age = p.age; uiState.airlineId = p.airlineId; uiState.routeId = p.routeId;
    uiState.adultFare = p.adultFare; uiState.count = p.count; uiState.stroller = p.stroller;
    presetApplied = true;
    syncDom(); setStatus(''); update();
  }

  function resetAll() {
    uiState.age = DEFAULTS.age; uiState.airlineId = DEFAULTS.airlineId; uiState.routeId = DEFAULTS.routeId;
    uiState.adultFare = DEFAULTS.adultFare; uiState.count = DEFAULTS.count; uiState.stroller = DEFAULTS.stroller;
    presetApplied = false;
    syncDom(); setStatus(''); update();
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) {
      setStatus(ok ? '유아·소아 항공권 체크 결과를 복사했습니다. 메모·단톡방에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 유아·소아 항공권 체크', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('icf-form')) return;
    syncDom();
    ['icf-age', 'icf-airline', 'icf-route', 'icf-adult-fare', 'icf-count', 'icf-stroller'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });
    var presets = el('icf-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-icf-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-icf-preset')));
      });
    }
    var form = el('icf-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('icf-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('icf-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('icf-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);
    if (!presetApplied) update();
  }

  var api = {
    UPDATED: UPDATED,
    AIRLINES: AIRLINES,
    ROUTES: ROUTES,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    MAX_COUNT: MAX_COUNT,
    STROLLER_LIMIT: 115,
    esc: esc,
    airlineById: airlineById,
    routeById: routeById,
    presetById: presetById,
    classifyAge: classifyAge,
    fmtWon: fmtWon,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.AirPickInfantChildFare = api;
  g.InfantChildFareUI = {
    init: init,
    render: update,
    state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset,
    resetAll: resetAll,
    copySummary: copySummary,
    shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
