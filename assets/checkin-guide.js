/* =========================================================================
   에어픽(AirPick) · 항공사별 터미널·셀프백드랍·공항 도착 시각 계산기 (CheckinGuide)
   -------------------------------------------------------------------------
   · 순수 데이터·로직(CheckinGuide)과 화면 연결(CheckinGuideUI)을 분리합니다.
     데이터·계산은 tests/checkin-guide.test.js 에서 검증합니다.
   · 기준일 2026-12-20.
       - 인천공항 셀프체크인/백드랍 안내(airport.kr/ap_ko/891): 항공사별 이용 여부·카운터·시간·제한
       - 인천공항 체크인 안내(894): 외국 항공사 카운터는 출발 2~3시간 전 업무 시작
       - 인천공항 T2 체크인 카운터 개편(2026-12-17 시행, 통합 대한항공 출범)
       - guide.html 출국 시간표·항공사별 체크인 마감(2026-12 기준)
       - 항공사 온라인 체크인 안내(2026-10~11 확인): 대한항공·제주항공·진에어·트리니티항공·
         에어서울·에어부산·이스타항공·에어프레미아
       - 한국공항공사 스마트공항서비스(김포 국제선 대상 항공사)
   · 카운터 열·번호와 운영 시간은 항공사·공항 사정으로 바뀔 수 있어 당일 3층 전광판(FIDS)에서
     편명으로 확인하도록 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';
  var STORAGE_KEY = 'airpick.checkin.v1';
  var VERSION = 1;

  var TERMINALS = [
    { id: 'ICN_T1', label: '인천 T1', name: '인천 제1여객터미널', short: 'T1', airport: 'ICN', note: '3층 출국장 A~N 카운터 · 국내선 카운터는 1층. 국적 LCC와 대부분의 외항사가 사용합니다.' },
    { id: 'ICN_T2', label: '인천 T2', name: '인천 제2여객터미널', short: 'T2', airport: 'ICN', note: '3층 출국장 A~N 카운터. 2026-12-17 통합 대한항공 출범으로 대한항공 카운터가 노선별로 나뉘었습니다(일본·유럽·대양주 G~J, 미주·동남아·중국 D·F).' },
    { id: 'GMP_INT', label: '김포 국제선', name: '김포공항 국제선 청사', short: '김포', airport: 'GMP', note: '김포 국제선은 일본·중국·대만 노선 중심입니다. 한국공항공사 스마트공항서비스로 대한항공·트리니티항공·제주항공·전일본공수는 전용 카운터 수하물 위탁을 운영합니다(비자 불필요 국가 노선 위주, 항공사 확인).' }
  ];

  var RULES = {
    intl: {
      id: 'intl', label: '국제선',
      arriveChecked: 180, arriveCarry: 150,
      counter: 60, boardStart: 30, boardEnd: 15,
      security: '보안검색·출국심사 30~45분'
    },
    dom: {
      id: 'dom', label: '국내선',
      arriveChecked: 60, arriveCarry: 45,
      counter: 30, boardStart: 20, boardEnd: 10,
      security: '신분증 확인·보안검색 10~20분'
    }
  };
  var PEAK = { hours: [6, 7, 8, 17, 18], intlExtra: 30, domExtra: 15 };
  var PICKUP_OPTIONS = [
    { id: '0', label: '없음', minutes: 0 },
    { id: '20', label: '있음 · 20분', minutes: 20 },
    { id: '40', label: '있음 · 40분', minutes: 40 }
  ];
  var MEAL_OPTIONS = [
    { id: '0', label: '안 함', minutes: 0 },
    { id: '30', label: '30분', minutes: 30 },
    { id: '60', label: '1시간', minutes: 60 },
    { id: '90', label: '1시간 30분', minutes: 90 }
  ];
  var TRAVEL_PRESETS = [30, 45, 60, 90, 120];

  var SBD_LABEL = { full: '가능', listed: '가능(공항 통합 안내)', unconfirmed: '확인 필요', none: '미운영' };

  var GMP_COUNTER = '김포 국제선 청사 출발층 · 당일 전광판에서 편명으로 확인';

  /* 셀프백드랍 도우미: level(full/listed/unconfirmed/none), where(카운터), hours(운영 시간), note(제한·비고) */
  function sbd(level, where, hours, note) {
    return { level: level, where: where || '', hours: hours || '', note: note || '' };
  }
  var SBD_LISTED = sbd('listed', '공항 통합 안내 목록 포함', '24시간(출발 1시간 전까지) · 항공사별 상세 시간은 현장 확인', '비자 필요 국가·공동운항·유아 동반 등은 이용이 제한될 수 있습니다.');
  var SBD_NONE = sbd('none', '유인 카운터', '', '인천공항 셀프백드랍 안내 목록에 없습니다. 무인 수하물 위탁 대신 유인 카운터를 이용하세요.');

  var AIRLINES = [
    /* ------------------------------------------------------------ 국적 항공사 */
    {
      code: 'KE', name: '대한항공', en: 'Korean Air', type: '국적', typeLabel: '국적 항공사',
      aliases: ['아시아나항공', '아시아나', '통합 대한항공', 'KAL', 'koreanair', 'OZ'],
      terminals: ['ICN_T2', 'GMP_INT'],
      counters: {
        ICN_T2: 'T2 3층 · 일등·프레스티지·우수회원·교통약자 A~D(1번 출국장) · 일반석 미주·동남아·중국 D·F · 일본·대양주·유럽·동북아 G~J(2번 출국장)',
        GMP_INT: GMP_COUNTER
      },
      mobile: '출발 48시간 전 ~ 1시간 전 (미국·캐나다 노선은 24시간 전부터) · 국내선 48시간 ~ 30분 전',
      sbd: sbd('full', 'T2 B 카운터', '05:00 ~ 마지막 항공편 출발 1시간 전 (대한항공 홈페이지는 05:30 시작 안내)', '유아 동반·초과 수하물·골프백 등 특수 수하물·일부 연결 여정(하네다·타이베이·부다페스트·후쿠오카)은 C 카운터 이용. 우수회원 무게 추가 혜택은 일반 카운터.'),
      cutoffIntlMin: 60, cutoffDomMin: 30,
      cutoffNote: '국제선 출발 60분 전 · 국내선 30분 전 · 탑승 35분 전(소형기 30분) 시작, 10분 전 마감',
      note: '2026-12-17 통합 대한항공 출범 — 기존 아시아나항공(OZ) 편명은 KE로 바뀌었고 T2 대한항공 구역에서 수속합니다. 12월 17~26일 2번 출국장은 오전 5시에 엽니다.'
    },
    {
      code: '7C', name: '제주항공', en: 'Jeju Air', type: '국적', typeLabel: '국적 항공사',
      aliases: ['제주 에어', 'jejuair'],
      terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · L13~L36', GMP_INT: GMP_COUNTER },
      mobile: '출발 24시간 전 ~ 1시간 30분 전 (국내선 30분 전까지)',
      sbd: sbd('full', 'T1 L 카운터', '04:00~21:30', '특가운임·무료 수하물 허용량 초과·스포츠용품 등 특수 수하물은 이용 불가.'),
      cutoffIntlMin: 60, cutoffDomMin: 30,
      cutoffNote: '국제선 출발 60분 전 · 국내선 30분 전 · 탑승 15분 전 마감',
      note: '국내선 카운터에서 직접 탑승권을 받으면 1인 3,000원(광주·무안 제외, 무료 대상 예외).'
    },
    {
      code: 'LJ', name: '진에어', en: 'Jin Air', type: '국적', typeLabel: '국적 항공사',
      aliases: ['JIN AIR', 'jinair'],
      terminals: ['ICN_T2'],
      counters: { ICN_T2: 'T2 3층 · K·L열(2026-12-17 개편 배치도) · 셀프백드랍 F 카운터' },
      mobile: '출발 24시간 전 ~ 1시간 30분 전 (괌 출·도착 제외) · 국내선 30분 전까지',
      sbd: sbd('full', 'T2 F 카운터', '05:00~20:00', '골프백·스포츠장비 등 특수 수하물, 수하물 우선하기 서비스, 휠체어·반려동물 동반은 일반 카운터.'),
      cutoffIntlMin: 50, cutoffDomMin: 30,
      cutoffNote: '국제선 출발 50분 전 · 국내선 30분 전 · 탑승 10분 전 마감'
    },
    {
      code: 'TW', name: '트리니티항공', en: 'Trinity Airways', type: '국적', typeLabel: '국적 항공사',
      aliases: ['티웨이항공', '티웨이', 'TWAY', 'tway', 'trinity', 'TW651'],
      terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · A01~C34', GMP_INT: GMP_COUNTER },
      mobile: '출발 24시간 전 ~ 1시간 전 · 국내선 35분 전까지',
      sbd: sbd('full', 'T1 C 카운터', '04:40~20:00', '무료 수하물 초과(동반 일행 합산 불가)·연결편·미주(괌·사이판)·한 변 90cm 초과·유아 동반·특수 수하물은 일반 카운터.'),
      cutoffIntlMin: 50, cutoffDomMin: 30,
      cutoffNote: '국제선 출발 50분 전 · 국내선 30분 전',
      note: '2026-09-10 티웨이항공에서 트리니티항공으로 사명을 바꿨습니다. 터미널은 T1 그대로입니다.'
    },
    {
      code: 'RS', name: '에어서울', en: 'Air Seoul', type: '국적', typeLabel: '국적 항공사',
      aliases: ['airseoul'],
      terminals: ['ICN_T2'],
      counters: { ICN_T2: 'T2 3층 · K·L열(2026-12-17 개편 배치도) · 셀프백드랍 F 카운터' },
      mobile: '출발 24시간 전 ~ 1시간 30분 전',
      sbd: sbd('full', 'T2 F 카운터', '04:30~12:30', '일반석 탑승권만 · 유아 동반·초과 수하물·연결 구간·특수 수하물·휠체어 이용은 일반 카운터.'),
      cutoffIntlMin: 60, cutoffDomMin: 30,
      cutoffNote: '국제선 출발 60분 전 · 보안검색장 60분 전 통과 권장 · 탑승 10분 전 마감'
    },
    {
      code: 'BX', name: '에어부산', en: 'Air Busan', type: '국적', typeLabel: '국적 항공사',
      aliases: ['airbusan'],
      terminals: ['ICN_T2'],
      counters: { ICN_T2: 'T2 3층 · K·L열(2026-12-17 개편 배치도)' },
      mobile: '출발 2일 전 ~ 1시간 30분 전 · 국내선 30분 전까지',
      sbd: sbd('unconfirmed', '공식 상세 없음', '', '셀프체크인은 가능하나 자동 수하물 위탁 운영 시간이 공개돼 있지 않아 유인 카운터 이용을 권장합니다.'),
      cutoffIntlMin: 50, cutoffDomMin: 30,
      cutoffNote: '국제선 출발 50분 전 · 국내선 30분 전'
    },
    {
      code: 'ZE', name: '이스타항공', en: 'Eastar Jet', type: '국적', typeLabel: '국적 항공사',
      aliases: ['이스타', 'eastar'],
      terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · F19~G13', GMP_INT: GMP_COUNTER },
      mobile: '출발 24시간 전 ~ 1시간 30분 전 · 국내선 35분 전까지',
      sbd: sbd('full', 'T1 G 카운터', '04:30~19:00', '유아 동반·연결편·무료 수하물 초과·골프클럽·유모차 등 특수 수하물·휠체어·반려동물 동반은 일반 카운터.'),
      cutoffIntlMin: 60, cutoffDomMin: 30,
      cutoffNote: '국제선 출발 60분 전(수하물 위탁) · 국내선 30분 전'
    },
    {
      code: 'YP', name: '에어프레미아', en: 'Air Premia', type: '국적', typeLabel: '국적 항공사',
      aliases: ['airpremia'],
      terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · C05~C32' },
      mobile: '예약 직후 신청 가능 · 모바일 탑승권은 출발 24시간 전부터 · 출발 90분 전 마감',
      sbd: sbd('full', 'T1 C 카운터', '출발 3시간 30분 전 ~ 1시간 전', '유아 동반·무료 수하물 초과·골프채·유모차 등 특수 수하물·연결 구간·휠체어·반려동물 동반은 일반 카운터.'),
      cutoffIntlMin: 60, cutoffDomMin: 30,
      cutoffNote: '국제선 출발 60분 전 · 온라인 체크인은 90분 전 마감'
    },
    {
      code: 'WE', name: '파라타항공', en: 'Parata Air', type: '국적', typeLabel: '국적 항공사',
      aliases: ['플라이강원', '파라타', 'parata'],
      terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · B21~B32' },
      mobile: '항공사 앱·홈페이지에서 확인',
      sbd: SBD_LISTED,
      cutoffIntlMin: 60, cutoffDomMin: 30,
      cutoffNote: '출발 60분 전 안팎 · 항공사 안내 확인'
    },
    {
      code: 'RF', name: '에어로케이', en: 'Aero K', type: '국적', typeLabel: '국적 항공사',
      aliases: ['에어로케이항공', 'aerok'],
      terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·홈페이지에서 확인',
      sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30,
      cutoffNote: '출발 60분 전 안팎 · 항공사 안내 확인'
    },
    /* ------------------------------------------------------------ 외항사 — 인천 T1 */
    {
      code: 'SQ', name: '싱가포르항공', en: 'Singapore Airlines', type: '외항사', typeLabel: '외항사',
      aliases: ['싱가폴항공'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · F01~F05' },
      mobile: '항공사 앱·웹에서 출발 48~24시간 전 (항공사 확인)',
      sbd: sbd('full', 'T1 G 카운터', '출발 4시간 전 ~ 1시간 전 (SQ607은 출발 3시간 전부터)', '키오스크에서 탑승권과 수하물 태그까지 받은 승객만 · 초과·특수 수하물·휠체어·반려동물 동반은 일반 카운터.'),
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'TR', name: '스쿠트항공', en: 'Scoot', type: '외항사', typeLabel: '외항사',
      aliases: ['스쿠트'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'TG', name: '타이항공', en: 'Thai Airways', type: '외항사', typeLabel: '외항사',
      aliases: ['태국항공'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · M01~M13' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'VN', name: '베트남항공', en: 'Vietnam Airlines', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · D01~D17' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_LISTED,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'VJ', name: '비엣젯항공', en: 'VietJet Air', type: '외항사', typeLabel: '외항사',
      aliases: ['비엣젯'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · E01~E23' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'CX', name: '캐세이퍼시픽항공', en: 'Cathay Pacific', type: '외항사', typeLabel: '외항사',
      aliases: ['캐세이퍼시픽', '캐세이'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · J01~J08' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_LISTED,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'HX', name: '홍콩항공', en: 'Hong Kong Airlines', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'UO', name: '홍콩익스프레스', en: 'HK Express', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · K19~K24' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'BR', name: '에바항공', en: 'EVA Air', type: '외항사', typeLabel: '외항사',
      aliases: ['에바'], terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · D19~D27', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'IT', name: '타이거에어타이완', en: 'Tigerair Taiwan', type: '외항사', typeLabel: '외항사',
      aliases: ['타이거에어'], terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'MM', name: '피치항공', en: 'Peach Aviation', type: '외항사', typeLabel: '외항사',
      aliases: ['피치'], terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · K29~K34', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'NH', name: '전일본공수', en: 'ANA', type: '외항사', typeLabel: '외항사',
      aliases: ['ANA', '에이엔에이'], terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인',
      sbd: sbd('unconfirmed', '김포 국제선 전용 카운터', '한국공항공사 스마트공항서비스 대상(비자 불필요 국가 노선)', '인천 T1 셀프백드랍 상세 목록에는 없습니다.'),
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'JL', name: '일본항공', en: 'Japan Airlines', type: '외항사', typeLabel: '외항사',
      aliases: ['JAL'], terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'MU', name: '중국동방항공', en: 'China Eastern', type: '외항사', typeLabel: '외항사',
      aliases: ['동방항공'], terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · H01~H18', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'CZ', name: '중국남방항공', en: 'China Southern', type: '외항사', typeLabel: '외항사',
      aliases: ['남방항공'], terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · E19~E36', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'CA', name: '중국국제항공', en: 'Air China', type: '외항사', typeLabel: '외항사',
      aliases: ['에어차이나'], terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · M19~M36', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'FM', name: '상하이항공', en: 'Shanghai Airlines', type: '외항사', typeLabel: '외항사',
      aliases: ['상해항공'], terminals: ['ICN_T1', 'GMP_INT'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'UA', name: '유나이티드항공', en: 'United Airlines', type: '외항사', typeLabel: '외항사',
      aliases: ['유나이티드'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · K01~K11' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_LISTED,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'AA', name: '아메리칸항공', en: 'American Airlines', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · J19~J24' },
      mobile: '항공사 앱·웹에서 확인',
      sbd: sbd('full', 'T1 J 카운터(J19~J24)', '매일 15:20~17:50 (출발 1시간 전까지)', '미군·초과 수하물·스포츠용품·유모차 등 특수 수하물·대기 승객·비동반 소아는 일반 카운터.'),
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'AC', name: '에어캐나다', en: 'Air Canada', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_LISTED,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'LH', name: '루프트한자', en: 'Lufthansa', type: '외항사', typeLabel: '외항사',
      aliases: ['루프트한자 독일항공'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · J19~J24' },
      mobile: '항공사 앱·웹에서 확인',
      sbd: sbd('full', 'T1 J 카운터(J19~J24)', '월·수·금·토·일 08:25~12:30 · 화·목 08:25~11:55 (출발 1시간 전까지)', '탑승권 미소지·무료 수하물 초과 승객은 이용 불가.'),
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'LX', name: '스위스항공', en: 'SWISS', type: '외항사', typeLabel: '외항사',
      aliases: ['스위스'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · J19~J24' },
      mobile: '항공사 앱·웹에서 확인',
      sbd: sbd('full', 'T1 J 카운터(J19~J24)', '월·수·토 05:30~08:30 (출발 1시간 전까지)', '탑승권 미소지·무료 수하물 초과 승객은 이용 불가.'),
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'AY', name: '핀에어', en: 'Finnair', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'EK', name: '에미레이트항공', en: 'Emirates', type: '외항사', typeLabel: '외항사',
      aliases: ['에미레이트'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60~90분 전 · 항공사 확인'
    },
    {
      code: 'QR', name: '카타르항공', en: 'Qatar Airways', type: '외항사', typeLabel: '외항사',
      aliases: ['카타르'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'TK', name: '터키항공', en: 'Turkish Airlines', type: '외항사', typeLabel: '외항사',
      aliases: ['터키'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_LISTED,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'EY', name: '에티하드항공', en: 'Etihad Airways', type: '외항사', typeLabel: '외항사',
      aliases: ['에티하드'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'MH', name: '말레이시아항공', en: 'Malaysia Airlines', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'PR', name: '필리핀항공', en: 'Philippine Airlines', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: '5J', name: '세부퍼시픽', en: 'Cebu Pacific', type: '외항사', typeLabel: '외항사',
      aliases: ['세부퍼시픽항공'], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'ET', name: '에티오피아항공', en: 'Ethiopian Airlines', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'OM', name: '몽골항공', en: 'MIAT Mongolian Airlines', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · D01~D10' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'JQ', name: '젯스타', en: 'Jetstar', type: '외항사', typeLabel: '외항사',
      aliases: [], terminals: ['ICN_T1'],
      counters: { ICN_T1: 'T1 3층 · 당일 전광판 확인' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    /* ------------------------------------------------------------ 외항사 — 인천 T2 */
    {
      code: 'DL', name: '델타항공', en: 'Delta Air Lines', type: '외항사', typeLabel: '외항사',
      aliases: ['델타'], terminals: ['ICN_T2'],
      counters: { ICN_T2: 'T2 3층 · 외항사 구역(E·M·N열, 당일 전광판 확인)' },
      mobile: '항공사 앱·웹에서 확인',
      sbd: sbd('full', 'T2 L 카운터', '운영 시간은 항공사 문의', '키오스크로 탑승권·수하물 태그를 받은 승객만 · 미군 ID·초과 수하물·골프백·유아·반려동물 동반은 일반 카운터.'),
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'AF', name: '에어프랑스', en: 'Air France', type: '외항사', typeLabel: '외항사',
      aliases: ['프랑스항공'], terminals: ['ICN_T2'],
      counters: { ICN_T2: 'T2 3층 · 외항사 구역(E·M·N열, 당일 전광판 확인)' },
      mobile: '항공사 앱·웹에서 확인',
      sbd: sbd('full', 'T2 L 카운터', '출발 3시간 전 ~ 1시간 전', '대형 특수 수하물·유아·반려동물 동반은 일반 카운터(또는 M1 고객서비스).'),
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'KL', name: 'KLM네덜란드항공', en: 'KLM Royal Dutch Airlines', type: '외항사', typeLabel: '외항사',
      aliases: ['KLM', '네덜란드항공'], terminals: ['ICN_T2'],
      counters: { ICN_T2: 'T2 3층 · 외항사 구역(E·M·N열, 당일 전광판 확인)' },
      mobile: '항공사 앱·웹에서 확인',
      sbd: sbd('full', 'T2 L 카운터', '출발 3시간 전 ~ 1시간 30분 전', '대형 특수 수하물·유아·반려동물 동반은 일반 카운터(또는 M1 고객서비스).'),
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 셀프백드랍은 90분 전 마감'
    },
    {
      code: 'CI', name: '중화항공', en: 'China Airlines', type: '외항사', typeLabel: '외항사',
      aliases: ['차이나에어라인스'], terminals: ['ICN_T2', 'GMP_INT'],
      counters: { ICN_T2: 'T2 3층 · 외항사 구역(E·M·N열, 당일 전광판 확인)', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_LISTED,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'MF', name: '샤먼항공', en: 'Xiamen Air', type: '외항사', typeLabel: '외항사',
      aliases: ['하문항공', '시아멘항공'], terminals: ['ICN_T2', 'GMP_INT'],
      counters: { ICN_T2: 'T2 3층 · 외항사 구역(E·M·N열, 당일 전광판 확인)', GMP_INT: GMP_COUNTER },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'GA', name: '가루다인도네시아', en: 'Garuda Indonesia', type: '외항사', typeLabel: '외항사',
      aliases: ['가루다'], terminals: ['ICN_T2'],
      counters: { ICN_T2: 'T2 3층 · 외항사 구역(E·M·N열, 당일 전광판 확인)' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'AM', name: '아에로멕시코', en: 'Aeromexico', type: '외항사', typeLabel: '외항사',
      aliases: ['아에로멕시코항공'], terminals: ['ICN_T2'],
      counters: { ICN_T2: 'T2 3층 · 외항사 구역(E·M·N열, 당일 전광판 확인)' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_LISTED,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'VS', name: '버진애틀랜틱항공', en: 'Virgin Atlantic', type: '외항사', typeLabel: '외항사',
      aliases: ['버진 애틀랜틱'], terminals: ['ICN_T2'],
      counters: { ICN_T2: 'T2 3층 · 외항사 구역(E·M·N열, 당일 전광판 확인)' },
      mobile: '항공사 앱·웹에서 확인', sbd: SBD_NONE,
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    },
    {
      code: 'SK', name: '스칸디나비아항공', en: 'SAS', type: '외항사', typeLabel: '외항사',
      aliases: ['SAS', '스칸디나비아'], terminals: ['ICN_T2'],
      counters: { ICN_T2: 'T2 3층 · 외항사 구역(E·M·N열, 당일 전광판 확인)' },
      mobile: '항공사 앱·웹에서 확인',
      sbd: sbd('full', 'T2 H 카운터', '18:30~22:30', '연결편·초과 수하물·골프백·휠체어·반려동물 동반은 일반 카운터.'),
      cutoffIntlMin: 60, cutoffDomMin: 30, cutoffNote: '출발 60분 전 안팎 · 항공사 확인'
    }
  ];

  /* ------------------------------------------------------------- 도우미 */
  function str(value) {
    return String(value === undefined || value === null ? '' : value);
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function parseClock(value) {
    var digits = str(value).replace(/[^0-9]/g, '');
    if (!digits) return null;
    if (digits.length === 3) digits = '0' + digits;
    if (digits.length > 4) digits = digits.slice(-4);
    if (digits.length < 4) return null;
    var hh = parseInt(digits.slice(0, 2), 10);
    var mm = parseInt(digits.slice(2), 10);
    if (isNaN(hh) || isNaN(mm) || hh > 23 || mm > 59) return null;
    return hh * 60 + mm;
  }

  function wrapClock(absMinutes) {
    var m = Math.round(Number(absMinutes) || 0);
    var dayOffset = 0;
    while (m < 0) { m += 1440; dayOffset -= 1; }
    while (m >= 1440) { m -= 1440; dayOffset += 1; }
    return { clock: pad2(Math.floor(m / 60)) + ':' + pad2(m % 60), dayOffset: dayOffset };
  }

  function formatDuration(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    var h = Math.floor(m / 60);
    var rest = m % 60;
    if (h && rest) return h + '시간 ' + rest + '분';
    if (h) return h + '시간';
    return m + '분';
  }

  function normalizeDigits(value) {
    return str(value).toUpperCase().replace(/[\s\-_.]/g, '');
  }

  function terminalById(id) {
    for (var i = 0; i < TERMINALS.length; i++) if (TERMINALS[i].id === id) return TERMINALS[i];
    return null;
  }

  function airlineByCode(code) {
    var key = str(code).toUpperCase();
    if (!key) return null;
    for (var i = 0; i < AIRLINES.length; i++) {
      if (AIRLINES[i].code.toUpperCase() === key) return AIRLINES[i];
    }
    for (var j = 0; j < AIRLINES.length; j++) {
      var aliases = AIRLINES[j].aliases || [];
      for (var k = 0; k < aliases.length; k++) {
        if (str(aliases[k]).toUpperCase() === key) return AIRLINES[j];
      }
    }
    return null;
  }

  function airlineHaystack(a) {
    var parts = [a.code, a.name, a.en, a.note].concat(a.aliases || []);
    return normalizeDigits(parts.join(' '));
  }

  function matchAirline(airline, query) {
    var needle = normalizeDigits(query);
    if (!needle) return true;
    if (airlineHaystack(airline).indexOf(needle) !== -1) return true;
    var codeMatch = needle.match(/^([A-Z0-9]{2})\d{1,4}$/);
    if (codeMatch) {
      if (airline.code.toUpperCase() === codeMatch[1]) return true;
      var aliases = airline.aliases || [];
      for (var i = 0; i < aliases.length; i++) {
        if (str(aliases[i]).toUpperCase() === codeMatch[1]) return true;
      }
    }
    return false;
  }

  function airlinesForTerminal(terminalId, query) {
    var list = [];
    for (var i = 0; i < AIRLINES.length; i++) {
      var a = AIRLINES[i];
      if (terminalId && terminalId !== 'all' && a.terminals.indexOf(terminalId) === -1) continue;
      if (!matchAirline(a, query)) continue;
      list.push(a);
    }
    return list;
  }

  function selfBagDropLabel(airline) {
    if (!airline || !airline.sbd) return '';
    var s = airline.sbd;
    var level = SBD_LABEL[s.level] || SBD_LABEL.none;
    if (s.level === 'full') return level + ' · ' + s.where + ' · ' + s.hours;
    if (s.level === 'listed') return level + ' · ' + s.hours;
    if (s.level === 'unconfirmed') return level + ' · ' + s.note;
    return level + ' · 유인 카운터 이용';
  }

  function counterFor(airline, terminalId) {
    if (!airline) return '';
    if (terminalId && airline.counters && airline.counters[terminalId]) return airline.counters[terminalId];
    if (airline.counters && airline.counters[airline.terminals[0]]) return airline.counters[airline.terminals[0]];
    return '당일 전광판 확인';
  }

  function clampInt(value, min, max, fallback) {
    var n = parseInt(value, 10);
    if (isNaN(n)) return fallback;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function isPeakHour(hour) {
    for (var i = 0; i < PEAK.hours.length; i++) if (PEAK.hours[i] === hour) return true;
    return false;
  }

  /* opts
       time          출발 시각 ('09:30', '930')
       line          'intl' | 'dom'
       baggage       위탁 수하물 있음(true) / 기내만(false)
       mobileCheckin 모바일 체크인 완료(true/false)
       smartpass     스마트패스 사용(true/false)
       pickupMin     면세품 인도 여유(분)
       mealMin       식사 시간(분)
       travelMin     집 → 공항 이동 시간(분)
       cutoffMin     체크인·수하물 마감(출발 몇 분 전) — 없으면 기본값 */
  function computePlan(opts) {
    var o = opts || {};
    var depart = parseClock(o.time);
    if (depart === null) {
      return { ok: false, reason: 'NO_TIME', message: '출발 시각을 24시간 형식(예: 09:30)으로 넣으면 공항 도착·집 출발 시각을 계산합니다.' };
    }
    var line = o.line === 'dom' ? 'dom' : 'intl';
    var rule = RULES[line];
    var baggage = o.baggage === undefined ? true : !!o.baggage;
    var mobileCheckin = !!o.mobileCheckin;
    var smartpass = !!o.smartpass;
    var pickup = clampInt(o.pickupMin, 0, 240, 0);
    var meal = clampInt(o.mealMin, 0, 240, 0);
    var travel = clampInt(o.travelMin, 0, 600, 60);
    var cutoff = clampInt(o.cutoffMin, 15, 180, rule.counter);
    var hour = Math.floor(depart / 60);

    var adjustments = [];
    var base;
    if (baggage) {
      base = rule.arriveChecked;
      adjustments.push({ id: 'base', minutes: base, label: line === 'intl' ? '위탁 수하물 있음: 출발 3시간 전' : '위탁 수하물 있음: 출발 1시간 전' });
    } else if (mobileCheckin) {
      base = rule.arriveCarry;
      adjustments.push({ id: 'base', minutes: base, label: line === 'intl' ? '기내 수하물만 + 모바일 체크인: 출발 2시간 30분 전' : '기내 수하물만 + 모바일 체크인: 출발 45분 전' });
    } else {
      base = rule.arriveChecked;
      adjustments.push({ id: 'base', minutes: base, label: line === 'intl' ? '기내 수하물만(모바일 체크인 전): 출발 3시간 전' : '기내 수하물만(모바일 체크인 전): 출발 1시간 전' });
    }

    var extra = 0;
    var peak = isPeakHour(hour);
    if (peak) {
      var peakMin = line === 'intl' ? PEAK.intlExtra : PEAK.domExtra;
      extra += peakMin;
      adjustments.push({ id: 'peak', minutes: peakMin, label: '출국 혼잡 시간대(06~09시·17~19시): +' + formatDuration(peakMin) });
    }
    if (pickup > 0) {
      extra += pickup;
      adjustments.push({ id: 'pickup', minutes: pickup, label: '면세품 인도장 수령: +' + formatDuration(pickup) });
    }
    if (meal > 0) {
      extra += meal;
      adjustments.push({ id: 'meal', minutes: meal, label: '공항에서 식사: +' + formatDuration(meal) });
    }
    if (smartpass) {
      adjustments.push({ id: 'smartpass', minutes: 0, label: '스마트패스 사용: 출국장 신분 확인은 빨라지지만 도착 시각은 줄이지 않습니다' });
    }

    var totalLead = base + extra;
    var arriveAbs = depart - totalLead;
    var homeAbs = arriveAbs - travel;
    var arrive = wrapClock(arriveAbs);
    var home = wrapClock(homeAbs);
    var departWrap = wrapClock(depart);

    var counterClose = wrapClock(depart - cutoff);
    var selfBagDrop = wrapClock(depart - 60);
    var boardStart = wrapClock(depart - rule.boardStart);
    var boardEnd = wrapClock(depart - rule.boardEnd);

    var checkpoints = [
      { id: 'home', label: '집 출발 권장', clock: home.clock, dayOffset: home.dayOffset, note: '이동 ' + formatDuration(travel) + ' 기준' },
      { id: 'arrive', label: '공항 도착 권장', clock: arrive.clock, dayOffset: arrive.dayOffset, note: '출발 ' + formatDuration(totalLead) + ' 전', tone: 'go' },
      { id: 'counter', label: line === 'intl' ? '체크인·수하물 위탁 마감' : '국내선 수속 마감', clock: counterClose.clock, dayOffset: counterClose.dayOffset, note: '출발 ' + cutoff + '분 전', tone: 'warn' }
    ];
    if (line === 'intl') {
      checkpoints.push({ id: 'sbd', label: '셀프백드랍·셀프체크인 마감', clock: selfBagDrop.clock, dayOffset: selfBagDrop.dayOffset, note: '출발 60분 전(운영 시간 전 확인)', tone: 'warn' });
    }
    checkpoints.push({ id: 'board-start', label: '탑승 시작', clock: boardStart.clock, dayOffset: boardStart.dayOffset, note: line === 'intl' ? '출발 30~35분 전' : '출발 20분 전' });
    checkpoints.push({ id: 'board-end', label: '탑승구 마감', clock: boardEnd.clock, dayOffset: boardEnd.dayOffset, note: line === 'intl' ? '출발 10~15분 전' : '출발 10분 전', tone: 'warn' });
    checkpoints.push({ id: 'depart', label: '출발', clock: departWrap.clock, dayOffset: departWrap.dayOffset, note: '예정 시각 기준', tone: 'go' });

    var warnings = [];
    if (homeAbs < 0) {
      warnings.push('집 출발 시각이 전날 밤입니다. 첫차·막차와 심야 교통편을 확인하세요.');
    }
    if (!baggage && line === 'intl' && !mobileCheckin) {
      warnings.push('기내 수하물만 있어도 모바일 체크인을 하지 않으면 카운터·키오스크에서 탑승권을 받아야 해 출발 3시간 전 기준으로 계산했습니다.');
    }
    if (!baggage && line === 'intl') {
      warnings.push('비자·입국서류 확인이 필요한 노선, 유아 동반, 특수 수하물은 카운터 방문이 필요합니다.');
    }
    if (peak) {
      warnings.push('출국 혼잡 시간대(06~09시·17~19시)라 여유 시간을 더 잡았습니다.');
    }
    if (smartpass) {
      warnings.push('스마트패스는 인천공항 출국장 신분 확인만 줄입니다. 출국심사(SES)는 별도로 거칩니다.');
    }
    if (pickup > 0) {
      warnings.push('면세품 인도장 위치는 항공사·목적지에 따라 동편·서편이 다릅니다. 전날 구매처 앱에서 인도장을 확인하세요.');
    }
    if (travel === 0) {
      warnings.push('집→공항 이동 시간을 넣으면 집 출발 시각까지 계산합니다.');
    }

    return {
      ok: true,
      line: line,
      lineLabel: rule.label,
      departClock: departWrap.clock,
      departMinutes: depart,
      airportArriveClock: arrive.clock,
      airportArriveDayOffset: arrive.dayOffset,
      homeDepartClock: home.clock,
      homeDepartDayOffset: home.dayOffset,
      totalLead: totalLead,
      totalLeadText: formatDuration(totalLead),
      baseLead: base,
      extraLead: extra,
      peak: peak,
      baggage: baggage,
      mobileCheckin: mobileCheckin,
      smartpass: smartpass,
      pickupMin: pickup,
      mealMin: meal,
      travelMin: travel,
      cutoffMin: cutoff,
      adjustments: adjustments,
      checkpoints: checkpoints,
      warnings: warnings,
      security: rule.security
    };
  }

  function loadState() {
    var fallback = {
      terminal: 'all', query: '', selected: 'KE', time: '09:30', line: 'intl',
      baggage: true, mobileCheckin: true, smartpass: true, pickupMin: 0, mealMin: 0, travelMin: 60
    };
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return fallback;
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      var data = JSON.parse(raw);
      var out = fallback;
      out.terminal = data.terminal && (data.terminal === 'all' || terminalById(data.terminal)) ? data.terminal : 'all';
      out.query = typeof data.query === 'string' ? data.query : '';
      out.selected = data.selected && airlineByCode(data.selected) ? data.selected : 'KE';
      out.time = parseClock(data.time) !== null ? str(data.time) : fallback.time;
      out.line = data.line === 'dom' ? 'dom' : 'intl';
      out.baggage = data.baggage === undefined ? true : !!data.baggage;
      out.mobileCheckin = data.mobileCheckin === undefined ? true : !!data.mobileCheckin;
      out.smartpass = data.smartpass === undefined ? true : !!data.smartpass;
      out.pickupMin = clampInt(data.pickupMin, 0, 240, 0);
      out.mealMin = clampInt(data.mealMin, 0, 240, 0);
      out.travelMin = clampInt(data.travelMin, 0, 600, 60);
      return out;
    } catch (err) {
      return fallback;
    }
  }

  function saveState(state) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          terminal: state.terminal, query: state.query, selected: state.selected,
          time: state.time, line: state.line, baggage: state.baggage,
          mobileCheckin: state.mobileCheckin, smartpass: state.smartpass,
          pickupMin: state.pickupMin, mealMin: state.mealMin, travelMin: state.travelMin
        }));
      }
    } catch (err) { /* 무시 */ }
  }

  function dayOffsetText(offset) {
    if (offset === -1) return '전날 ';
    if (offset === 1) return '다음 날 ';
    if (offset < -1) return Math.abs(offset) + '일 전 ';
    if (offset > 1) return offset + '일 후 ';
    return '';
  }

  function summaryText(plan, airline) {
    if (!plan || !plan.ok) {
      return '[에어픽] 항공사별 터미널·공항 도착 시각 계산기 — 출발 시각을 넣으면 공항 도착·집 출발 시각을 계산합니다.\nairpick-kr.github.io/travel.html#checkin-guide';
    }
    var lines = [];
    lines.push('[에어픽] 공항 도착·집 출발 시각 — ' + (airline ? airline.name + ' (' + airline.code + ') · ' : '') +
      plan.departClock + ' ' + plan.lineLabel + ' 출발');
    lines.push('공항 도착 권장: ' + dayOffsetText(plan.airportArriveDayOffset) + plan.airportArriveClock +
      ' (출발 ' + plan.totalLeadText + ' 전)');
    lines.push('집 출발 권장: ' + dayOffsetText(plan.homeDepartDayOffset) + plan.homeDepartClock +
      ' (집→공항 이동 ' + formatDuration(plan.travelMin) + ' 기준)');
    for (var i = 0; i < plan.checkpoints.length; i++) {
      var c = plan.checkpoints[i];
      lines.push('· ' + c.label + ': ' + dayOffsetText(c.dayOffset) + c.clock + (c.note ? ' (' + c.note + ')' : ''));
    }
    if (airline && airline.sbd) {
      lines.push('셀프백드랍: ' + SBD_LABEL[airline.sbd.level] + (airline.sbd.where ? ' · ' + airline.sbd.where : ''));
    }
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html#checkin-guide');
    return lines.join('\n');
  }

  var api = {
    UPDATED: UPDATED,
    STORAGE_KEY: STORAGE_KEY,
    VERSION: VERSION,
    TERMINALS: TERMINALS,
    AIRLINES: AIRLINES,
    RULES: RULES,
    PEAK: PEAK,
    PICKUP_OPTIONS: PICKUP_OPTIONS,
    MEAL_OPTIONS: MEAL_OPTIONS,
    TRAVEL_PRESETS: TRAVEL_PRESETS,
    SBD_LABEL: SBD_LABEL,
    parseClock: parseClock,
    wrapClock: wrapClock,
    formatDuration: formatDuration,
    terminalById: terminalById,
    airlineByCode: airlineByCode,
    matchAirline: matchAirline,
    airlinesForTerminal: airlinesForTerminal,
    selfBagDropLabel: selfBagDropLabel,
    counterFor: counterFor,
    computePlan: computePlan,
    summaryText: summaryText,
    loadState: loadState,
    saveState: saveState
  };
  g.CheckinGuide = api;

  /* ================================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = loadState();
  var selectedAirline = airlineByCode(state.selected) || AIRLINES[0];

  function el(id) { return document.getElementById(id); }

  function currentSummaryText() {
    var a = selectedAirline;
    var cutoff = state.line === 'dom' ? (a && a.cutoffDomMin ? a.cutoffDomMin : 30) : (a && a.cutoffIntlMin ? a.cutoffIntlMin : 60);
    var plan = computePlan({
      time: state.time, line: state.line, baggage: state.baggage,
      mobileCheckin: state.mobileCheckin, smartpass: state.smartpass,
      pickupMin: state.pickupMin, mealMin: state.mealMin,
      travelMin: state.travelMin, cutoffMin: cutoff
    });
    return summaryText(plan, a);
  }

  function copySummary() {
    var text = currentSummaryText();
    function done(ok) {
      var node = el('cg-copy-status');
      if (node) node.textContent = ok
        ? '공항 도착·집 출발 시각을 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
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
    var text = currentSummaryText();
    function done(result) {
      var node = el('cg-copy-status');
      if (!node) return;
      node.textContent = result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 시각을 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 공항 도착·집 출발 시각', text: text }, done);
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

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function chip(on) {
    return 'chip chip--filter cg__chip' + (on ? ' is-active' : '');
  }

  function terminalLabels(airline) {
    var labels = [];
    for (var i = 0; i < airline.terminals.length; i++) {
      var t = terminalById(airline.terminals[i]);
      if (t) labels.push(t.label);
    }
    return labels;
  }

  function sbdBadgeClass(level) {
    if (level === 'full' || level === 'listed') return 'cg__badge--ok';
    if (level === 'unconfirmed') return 'cg__badge--caution';
    return 'cg__badge--off';
  }

  function renderTerminals() {
    var box = el('cg-terminals');
    if (!box) return;
    var html = '<button type="button" class="' + chip(state.terminal === 'all') + '" role="radio" aria-checked="' +
      (state.terminal === 'all' ? 'true' : 'false') + '" data-cg-terminal="all">전체</button>';
    html += TERMINALS.map(function (t) {
      var on = state.terminal === t.id;
      return '<button type="button" class="' + chip(on) + '" role="radio" aria-checked="' + (on ? 'true' : 'false') +
        '" data-cg-terminal="' + esc(t.id) + '" title="' + esc(t.name) + '">' + esc(t.label) + '</button>';
    }).join('');
    box.innerHTML = html;
  }

  function renderList() {
    var box = el('cg-list');
    if (!box) return;
    var list = airlinesForTerminal(state.terminal, state.query);
    var count = el('cg-count');
    if (count) {
      var tLabel = state.terminal === 'all' ? '전체 터미널' : (terminalById(state.terminal) || {}).label;
      count.textContent = tLabel + ' · 항공사 ' + list.length + '곳' + (state.query ? ' (“' + state.query + '” 검색)' : '') + ' · 카드를 누르면 상세 정보가 열립니다';
    }
    box.innerHTML = list.map(function (a) {
      var on = selectedAirline && a.code === selectedAirline.code;
      var sbdLevel = a.sbd ? a.sbd.level : 'none';
      return '<button type="button" class="cg__card' + (on ? ' is-active' : '') + '" role="button" aria-pressed="' + (on ? 'true' : 'false') +
        '" data-cg-airline="' + esc(a.code) + '">' +
        '<span class="cg__card-top">' +
          '<span class="cg__code">' + esc(a.code) + '</span>' +
          '<span class="cg__name">' + esc(a.name) + '</span>' +
          '<span class="cg__type">' + esc(a.typeLabel || a.type) + '</span>' +
        '</span>' +
        '<span class="cg__card-meta">' + esc(terminalLabels(a).join(' · ')) + ' · 마감 출발 ' + a.cutoffIntlMin + '분 전</span>' +
        '<span class="cg__badges">' +
          '<span class="cg__badge cg__badge--term">' + esc((a.counters && a.counters[a.terminals[0]] ? counterSummary(a) : '당일 전광판 확인')) + '</span>' +
          '<span class="cg__badge ' + sbdBadgeClass(sbdLevel) + '">셀프백드랍 ' + esc(SBD_LABEL[sbdLevel] || '') + '</span>' +
        '</span>' +
      '</button>';
    }).join('');
    var empty = el('cg-empty');
    if (empty) empty.hidden = list.length > 0;
  }

  function counterSummary(a) {
    var text = counterFor(a, a.terminals[0]);
    var m = text.match(/[A-N][0-9]{1,2}(?:~[A-N]?[0-9]{1,2})?/);
    if (a.code === 'KE') return 'A~D · D·F · G~J';
    if (m) return m[0];
    if (text.indexOf('K·L열') !== -1) return a.code === 'BX' ? 'K·L열' : 'K·L열 · F 카운터';
    if (text.indexOf('외항사 구역') !== -1) return '외항사 구역';
    return '3층 출국장';
  }

  function renderDetail() {
    var box = el('cg-detail');
    if (!box || !selectedAirline) return;
    var a = selectedAirline;
    var term = state.terminal !== 'all' && a.terminals.indexOf(state.terminal) !== -1 ? state.terminal : a.terminals[0];
    var t = terminalById(term);
    var s = a.sbd || SBD_NONE;
    box.innerHTML = '' +
      '<header class="cg__detail-head">' +
        '<div>' +
          '<h4 class="cg__detail-name">' + esc(a.name) + ' <span class="cg__detail-en">' + esc(a.en) + ' · ' + esc(a.code) + '</span></h4>' +
          '<p class="cg__detail-sub">' + esc(terminalLabels(a).join(' / ')) + (t ? ' · ' + esc(t.note) : '') + '</p>' +
        '</div>' +
        '<span class="cg__badge cg__badge--term">' + esc(t ? t.label : '') + '</span>' +
      '</header>' +
      '<dl class="cg__facts">' +
        '<div class="cg__row"><dt>체크인 카운터</dt><dd>' + esc(counterFor(a, term)) + '</dd></div>' +
        '<div class="cg__row"><dt>모바일 체크인</dt><dd>' + esc(a.mobile) + '</dd></div>' +
        '<div class="cg__row"><dt>셀프백드랍</dt><dd><strong class="cg__sbd cg__sbd--' + esc(s.level) + '">' + esc(selfBagDropLabel(a)) + '</strong>' +
          (s.note && s.level !== 'unconfirmed' && s.level !== 'none' ? '<br />' + esc(s.note) : '') +
          (s.level === 'unconfirmed' || s.level === 'none' ? '<br />' + esc(s.note) : '') + '</dd></div>' +
        '<div class="cg__row"><dt>마감 기준</dt><dd>' + esc(a.cutoffNote || '') + '</dd></div>' +
        (a.note ? '<div class="cg__row"><dt>참고</dt><dd>' + esc(a.note) + '</dd></div>' : '') +
      '</dl>';
  }

  function renderChips() {
    var lineBox = el('cg-line');
    if (lineBox) {
      lineBox.innerHTML = ['intl', 'dom'].map(function (id) {
        var on = state.line === id;
        return '<button type="button" class="' + chip(on) + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-cg-line="' + id + '">' + esc(RULES[id].label) + '</button>';
      }).join('');
    }
    var bagBox = el('cg-baggage');
    if (bagBox) {
      bagBox.innerHTML = [[true, '있음'], [false, '없음(기내만)']].map(function (pair) {
        var on = !!state.baggage === pair[0];
        return '<button type="button" class="' + chip(on) + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-cg-bag="' + (pair[0] ? 'yes' : 'no') + '">' + esc(pair[1]) + '</button>';
      }).join('');
    }
    var mobileBox = el('cg-mobile');
    if (mobileBox) {
      mobileBox.innerHTML = [[true, '완료'], [false, '안 함']].map(function (pair) {
        var on = !!state.mobileCheckin === pair[0];
        return '<button type="button" class="' + chip(on) + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-cg-mobile="' + (pair[0] ? 'yes' : 'no') + '">' + esc(pair[1]) + '</button>';
      }).join('');
    }
    var spBox = el('cg-smartpass');
    if (spBox) {
      spBox.innerHTML = [[true, '사용'], [false, '미사용']].map(function (pair) {
        var on = !!state.smartpass === pair[0];
        return '<button type="button" class="' + chip(on) + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-cg-smartpass="' + (pair[0] ? 'yes' : 'no') + '">' + esc(pair[1]) + '</button>';
      }).join('');
    }
    var pickupBox = el('cg-pickup');
    if (pickupBox) {
      pickupBox.innerHTML = PICKUP_OPTIONS.map(function (o) {
        var on = Number(state.pickupMin) === o.minutes;
        return '<button type="button" class="' + chip(on) + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-cg-pickup="' + esc(o.minutes) + '">' + esc(o.label) + '</button>';
      }).join('');
    }
    var mealBox = el('cg-meal');
    if (mealBox) {
      mealBox.innerHTML = MEAL_OPTIONS.map(function (o) {
        var on = Number(state.mealMin) === o.minutes;
        return '<button type="button" class="' + chip(on) + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-cg-meal="' + esc(o.minutes) + '">' + esc(o.label) + '</button>';
      }).join('');
    }
    var travelBox = el('cg-travel-chips');
    if (travelBox) {
      travelBox.innerHTML = TRAVEL_PRESETS.map(function (m) {
        var on = Number(state.travelMin) === m;
        return '<button type="button" class="' + chip(on) + '" data-cg-travel="' + m + '">' + m + '분</button>';
      }).join('');
    }
    var timeInput = el('cg-time');
    if (timeInput && document.activeElement !== timeInput && String(timeInput.value) !== String(state.time)) {
      timeInput.value = state.time;
    }
    var travelInput = el('cg-travel');
    if (travelInput && document.activeElement !== travelInput) travelInput.value = String(state.travelMin);
  }

  function dayPrefix(offset) {
    if (offset === -1) return '전날 ';
    if (offset === 1) return '다음 날 ';
    if (offset < -1) return Math.abs(offset) + '일 전 ';
    if (offset > 1) return offset + '일 후 ';
    return '';
  }

  function renderResult() {
    var box = el('cg-result');
    var stepsBox = el('cg-steps');
    var notesBox = el('cg-notes');
    if (!box || !stepsBox || !notesBox) return;

    var a = selectedAirline;
    var cutoff = state.line === 'dom' ? (a && a.cutoffDomMin ? a.cutoffDomMin : 30) : (a && a.cutoffIntlMin ? a.cutoffIntlMin : 60);
    var plan = computePlan({
      time: state.time, line: state.line, baggage: state.baggage,
      mobileCheckin: state.mobileCheckin, smartpass: state.smartpass,
      pickupMin: state.pickupMin, mealMin: state.mealMin,
      travelMin: state.travelMin, cutoffMin: cutoff
    });

    if (!plan.ok) {
      box.innerHTML = '<p class="cg__result-empty">' + esc(plan.message) + '</p>';
      stepsBox.innerHTML = '';
      notesBox.innerHTML = '';
      return;
    }

    var ctx = a ? (a.name + ' · 출발 ' + cutoff + '분 전 마감') : '';
    box.innerHTML = '' +
      '<div class="cg__res-col cg__res-col--arrive">' +
        '<p class="cg__res-label">공항 도착 권장 시각</p>' +
        '<p class="cg__res-big">' + esc(dayPrefix(plan.airportArriveDayOffset)) + esc(plan.airportArriveClock) + '</p>' +
        '<p class="cg__res-sub">' + esc(plan.departClock) + ' ' + esc(plan.lineLabel) + ' 출발 · 출발 ' + esc(plan.totalLeadText) + ' 전 도착</p>' +
      '</div>' +
      '<div class="cg__res-col cg__res-col--home">' +
        '<p class="cg__res-label">집 출발 권장 시각</p>' +
        '<p class="cg__res-big">' + esc(dayPrefix(plan.homeDepartDayOffset)) + esc(plan.homeDepartClock) + '</p>' +
        '<p class="cg__res-sub">집→공항 이동 ' + esc(formatDuration(plan.travelMin)) + ' 기준' + (ctx ? ' · ' + esc(ctx) : '') + '</p>' +
      '</div>';

    stepsBox.innerHTML = plan.checkpoints.map(function (c) {
      return '<div class="cg__step cg__step--' + esc(c.tone || '') + '" data-cg-step="' + esc(c.id) + '">' +
        '<span class="cg__step-label">' + esc(c.label) + '</span>' +
        '<strong class="cg__step-clock">' + esc(dayPrefix(c.dayOffset)) + esc(c.clock) + '</strong>' +
        '<span class="cg__step-note">' + esc(c.note) + '</span>' +
      '</div>';
    }).join('') + '<div class="cg__step"><span class="cg__step-label">보안검색·출국심사</span><strong class="cg__step-clock">' +
      (plan.line === 'intl' ? '30~45분' : '10~20분') + '</strong><span class="cg__step-note">' + esc(plan.security) + '</span></div>';

    var notes = [];
    for (var i = 0; i < plan.adjustments.length; i++) {
      if (plan.adjustments[i].minutes > 0) notes.push('+' + formatDuration(plan.adjustments[i].minutes) + ' — ' + plan.adjustments[i].label);
    }
    for (var j = 0; j < plan.warnings.length; j++) notes.push('주의 — ' + plan.warnings[j]);
    notesBox.innerHTML = notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
  }

  function renderAll() {
    renderTerminals();
    renderList();
    renderDetail();
    renderChips();
    renderResult();
  }

  function selectAirline(code) {
    var a = airlineByCode(code);
    if (!a) return;
    selectedAirline = a;
    state.selected = a.code;
    saveState(state);
    renderAll();
  }

  function init() {
    state = loadState();
    selectedAirline = airlineByCode(state.selected) || AIRLINES[0];
    renderAll();

    var terminals = el('cg-terminals');
    if (terminals) {
      terminals.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-cg-terminal]') : null;
        if (!btn) return;
        state.terminal = btn.getAttribute('data-cg-terminal');
        var list = airlinesForTerminal(state.terminal, state.query);
        if (list.length && !list.some(function (a) { return a.code === state.selected; })) {
          selectedAirline = list[0];
          state.selected = list[0].code;
        }
        saveState(state);
        renderAll();
      });
    }

    var search = el('cg-search');
    if (search) {
      search.addEventListener('input', function () {
        state.query = search.value || '';
        saveState(state);
        renderList();
        var list = airlinesForTerminal(state.terminal, state.query);
        if (list.length === 1 && list[0].code !== state.selected) {
          selectedAirline = list[0];
          state.selected = list[0].code;
          renderDetail();
          renderResult();
        }
      });
    }
    var form = el('cg-search-form');
    if (form) {
      form.addEventListener('submit', function (event) { event.preventDefault(); });
    }
    var clear = el('cg-clear');
    if (clear) {
      clear.addEventListener('click', function () {
        state.query = '';
        if (search) search.value = '';
        saveState(state);
        renderAll();
      });
    }

    var list = el('cg-list');
    if (list) {
      list.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-cg-airline]') : null;
        if (!btn) return;
        selectAirline(btn.getAttribute('data-cg-airline'));
      });
    }

    var formEl = el('cg-form');
    if (formEl) {
      formEl.addEventListener('submit', function (event) { event.preventDefault(); });
    }

    var timeInput = el('cg-time');
    if (timeInput) {
      timeInput.addEventListener('input', function () {
        state.time = timeInput.value;
        saveState(state);
        renderResult();
      });
      timeInput.addEventListener('blur', function () {
        var parsed = parseClock(timeInput.value);
        if (parsed !== null) state.time = pad2(Math.floor(parsed / 60)) + ':' + pad2(parsed % 60);
        saveState(state);
        renderAll();
      });
    }

    function wireChips(id, attr, handler) {
      var box = el(id);
      if (!box) return;
      box.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[' + attr + ']') : null;
        if (!btn) return;
        handler(btn.getAttribute(attr));
        saveState(state);
        renderChips();
        renderResult();
      });
    }
    wireChips('cg-line', 'data-cg-line', function (v) { state.line = v === 'dom' ? 'dom' : 'intl'; });
    wireChips('cg-baggage', 'data-cg-bag', function (v) { state.baggage = v === 'yes'; });
    wireChips('cg-mobile', 'data-cg-mobile', function (v) { state.mobileCheckin = v === 'yes'; });
    wireChips('cg-smartpass', 'data-cg-smartpass', function (v) { state.smartpass = v === 'yes'; });
    wireChips('cg-pickup', 'data-cg-pickup', function (v) { state.pickupMin = clampInt(v, 0, 240, 0); });
    wireChips('cg-meal', 'data-cg-meal', function (v) { state.mealMin = clampInt(v, 0, 240, 0); });
    wireChips('cg-travel-chips', 'data-cg-travel', function (v) { state.travelMin = clampInt(v, 0, 600, 60); });

    var travelInput = el('cg-travel');
    if (travelInput) {
      travelInput.addEventListener('input', function () {
        state.travelMin = clampInt(travelInput.value, 0, 600, 60);
        saveState(state);
        renderResult();
      });
    }

    var reset = el('cg-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        state.time = '09:30';
        state.line = 'intl';
        state.baggage = true;
        state.mobileCheckin = true;
        state.smartpass = true;
        state.pickupMin = 0;
        state.mealMin = 0;
        state.travelMin = 60;
        saveState(state);
        renderAll();
      });
    }

    var copyBtn = el('cg-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('cg-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
