/* =========================================================================
   에어픽(AirPick) · 심야·새벽 공항버스 & 공항철도 첫차·막차 찾기
   -------------------------------------------------------------------------
   · 인천공항 T1·T2(서울 심야버스 4개 + 경기 심야버스 10개 + 공항철도)와
     김포공항(철도 5개 노선) 기준으로, 심야·새벽 도착/출발 시각에 맞는
     다음 편·막차·첫차·정류장·요금·승차장, 택시 심야 할증 비교를 안내합니다.
   · 기준일 2026-12-21. 출처:
       - 인천국제공항공사 「서울 심야버스」(www.airport.kr/ap_ko/979)·
         「경기 심야버스」(airinfo.airport.kr/ap_ko/978, 981) —
         노선·정류장별 소요시간·출발 시각·요금·운송사 (2026-12-21 확인)
       - 공항철도(주) 역별 열차시각표(airportrailroad.com) — 2026-12-17 확인
         직통열차 T2 05:16~22:40 · T1 05:24~22:48,
         일반열차 서울역행 T2 05:08~23:32 · T1 05:14~23:38
         (그 뒤 T2 23:50·T1 23:56은 디지털미디어시티행)
       - 인천공항 「택시 이용 안내」(airinfo.airport.kr/ap_ko/987) —
         서울·인천 심야할증 22~23·02~04시 20% / 23~02시 40%,
         경기 23~04시 30%, 모범·대형 22~04시 20%, 시계외할증 서울·경기 20%·인천 30%
       - 서울특별시 택시요금(2023-02-01 시행) — 중형 기본 4,800원(1.6km),
         131m당 100원·30초당 100원, 심야 5,800원/120원·6,700원/140원
       - 서울시 외국인관광택시(인터내셔널택시) 인천공항↔서울 A~E 구간요금
         중형 70,000~95,000원 · 대형·모범 100,000~140,000원 (통행료 포함)
       - 한국공항공사 김포공항 택시 주요 구간별 예상요금(2026-12 확인)
       - 영종대교(인천공항고속도로) 소형 통행료 3,200원 (2023-10 기준)
   · 시각은 평일·운수사 안내 기준이며 주말·공휴일, 운수사 사정에 따라 달라집니다.
   · (tests/night-bus.test.js 에서 검증)
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-21';

  var TERMINALS = [
    { id: 'T1', label: '인천공항 제1터미널 (T1)', short: '인천 T1', airport: 'ICN' },
    { id: 'T2', label: '인천공항 제2터미널 (T2)', short: '인천 T2', airport: 'ICN' },
    { id: 'GMP', label: '김포공항', short: '김포공항', airport: 'GMP' }
  ];

  var MODES = [
    { id: 'arrive', label: '공항에 도착 → 시내로 (입국)' },
    { id: 'depart', label: '시내에서 출발 → 공항으로 (출국)' }
  ];

  /* 도착 모드: 입국·수하물 찾는 시간 / 출국 모드: 출국 수속을 위해 공항에
     도착해야 하는 시각(항공편 출발 기준 몇 분 전) */
  var BUFFERS = {
    arrive: [
      { minutes: 20, label: '국내선 20분' },
      { minutes: 30, label: '짐 없이 30분' },
      { minutes: 45, label: '국제선 45분' },
      { minutes: 60, label: '여유 60분' }
    ],
    depart: [
      { minutes: 60, label: '국내선 1시간 전' },
      { minutes: 120, label: '국제선 2시간 전' },
      { minutes: 180, label: '국제선 3시간 전' },
      { minutes: 240, label: '여유 4시간 전' }
    ]
  };

  var ZONES = [
    { id: 'all', label: '전체' },
    { id: 'seoul-gangnam', label: '서울 강남·서초' },
    { id: 'seoul-east', label: '서울 잠실·강동' },
    { id: 'seoul-downtown', label: '서울 서울역·도심' },
    { id: 'seoul-hongdae', label: '서울 홍대·청량리' },
    { id: 'gyeonggi-suwon', label: '경기 수원·안양·용인' },
    { id: 'gyeonggi-seongnam', label: '경기 성남' },
    { id: 'gyeonggi-north', label: '경기 고양·파주·의정부' },
    { id: 'gyeonggi-west', label: '경기 부천·안산·시흥' },
    { id: 'gyeonggi-east', label: '경기 구리·남양주·광주·과천' }
  ];

  /* --------------------------------------------------------------- 노선 */
  /* stops[].min 은 공항(T1) 출발 뒤 그 정류장까지 걸리는 시간(분). T2 출발은
     T2→T1 20분이 더해져 min + 20 이 됩니다.
     toAirport.departures 는 시내 기점 정류장 출발 시각, arriveMin 은 그
     기점에서 T1 도착까지 걸리는 시간(분)입니다. 표기하지 않은 노선은
     시내 출발 안내가 없는 방향입니다. */
  var ROUTES = [
    /* ---------------------------------------------------- 서울 심야 4개 */
    {
      id: 'N6000', no: 'N6000', area: 'seoul', zone: 'seoul-gangnam',
      title: '강남고속버스터미널', via: '송정역 · 염창역',
      carrier: '공항리무진', phone: '02-2664-9898',
      fare: 17000, childFare: 10000,
      gate: { T1: '1층 6A', T2: '지하 1층 28번' },
      departures: {
        T1: ['00:10', '00:50', '01:30', '02:10', '03:40', '04:20'],
        T2: ['23:50', '00:30', '01:10', '01:50', '03:20', '04:00']
      },
      stops: [
        { name: '송정역', min: 40, fare: 10000 },
        { name: '염창역', min: 50 },
        { name: '강남고속버스터미널', min: 70 }
      ],
      toAirport: { from: '강남고속버스터미널', departures: ['23:20', '00:00', '01:40', '02:20', '03:00', '03:30'], arriveMin: 70 },
      flatZone: 'D', taxiKm: 68,
      note: '자정을 넘겨 인천공항에 도착했을 때 강남으로 가는 유일한 심야버스입니다. 송정역까지는 성인 10,000원(어린이 6,000원).'
    },
    {
      id: 'N6002', no: 'N6002', area: 'seoul', zone: 'seoul-hongdae',
      title: '청량리역', via: '홍대입구 · 포시즌호텔 · 흥인지문',
      carrier: '공항리무진', phone: '02-2664-9898',
      fare: 17000, childFare: 10000,
      gate: { T1: '1층 6A', T2: '지하 1층 30번' },
      departures: {
        T1: ['00:00', '00:30', '01:00', '01:40', '04:00', '04:40'],
        T2: ['23:40', '00:10', '00:40', '01:20', '03:40', '04:20']
      },
      stops: [
        { name: '홍대입구역', min: 45 },
        { name: '포시즌호텔', min: 60 },
        { name: '흥인지문', min: 75 },
        { name: '청량리역', min: 90 }
      ],
      toAirport: { from: '청량리역', departures: ['22:20', '23:10', '01:40', '02:10', '02:40', '03:20'], arriveMin: 90 },
      flatZone: 'D', taxiKm: 62,
      note: 'N6001(서울역) 노선은 2025년 8월 1일 N6002에 통합됐습니다. 홍대와 종로·청량리를 잇습니다.'
    },
    {
      id: 'N6701', no: 'N6701', area: 'seoul', zone: 'seoul-downtown',
      title: '동대문디자인플라자(DDP)', via: '마포역 · 서울역 · 을지로입구',
      carrier: 'K공항리무진', phone: '02-2667-0386',
      fare: 18000, childFare: 12000,
      gate: { T1: '1층 3B', T2: '지하 1층 18번' },
      departures: {
        T1: ['23:50', '00:40', '01:40', '03:45', '04:40'],
        T2: ['23:30', '00:20', '01:20', '03:25', '04:20']
      },
      stops: [
        { name: '마포역', min: 50 },
        { name: '서울역', min: 60 },
        { name: '을지로입구역', min: 65 },
        { name: '동대문디자인플라자(DDP)', min: 70 }
      ],
      toAirport: { from: '동대문디자인플라자(DDP)', departures: ['23:00', '01:05', '01:55', '02:55'], arriveMin: 80 },
      flatZone: 'C', taxiKm: 58,
      note: '심야 노선 중 서울역에 서는 유일한 노선입니다. T1 1층 매표소·무인발권기 또는 티머니GO로 표를 삽니다.'
    },
    {
      id: 'N6703', no: 'N6703', area: 'seoul', zone: 'seoul-east',
      title: '광나루역', via: '서래마을 · 코엑스 · 잠실롯데월드 · 강변역',
      carrier: 'K공항리무진', phone: '02-2667-0386',
      fare: 18000, childFare: 12000,
      gate: { T1: '1층 3B', T2: '지하 1층 19번' },
      departures: {
        T1: ['23:40', '00:20', '01:05', '01:45', '03:50', '04:50'],
        T2: ['23:20', '00:00', '00:45', '01:25', '03:30', '04:30']
      },
      stops: [
        { name: '서래마을', min: 50 },
        { name: '코엑스', min: 65 },
        { name: '잠실롯데월드', min: 70 },
        { name: '강변역', min: 80 },
        { name: '광나루역', min: 85 }
      ],
      toAirport: { from: '광나루역', departures: ['22:20', '23:00', '01:10', '01:50', '02:35', '03:15'], arriveMin: 90 },
      flatZone: 'E', taxiKm: 72,
      note: '심야 노선 중 가장 늦게까지 다닙니다(T1 막차 04:50). 잠실·강변역 방면은 이 노선뿐입니다.'
    },

    /* ---------------------------------------------------- 경기 심야 10개 */
    {
      id: 'N4000', no: 'N4000', area: 'gyeonggi', zone: 'gyeonggi-suwon',
      title: '동수원', via: '범계역(안양) · 의왕고천 · 한일타운',
      carrier: '경기공항리무진', phone: '031-269-9500',
      fare: 16400, childFare: 8200,
      gate: { T1: '1층 8A-2', T2: '지하 1층 교통센터' },
      departures: { T1: ['00:30', '04:10'], T2: ['00:10', '03:50'] },
      stops: [
        { name: '범계역', min: 60 },
        { name: '의왕 고천', min: 75 },
        { name: '한일타운', min: 83 },
        { name: '동수원', min: 90 }
      ],
      toAirport: { from: '동수원(호텔캐슬)', departures: ['21:30', '02:00'], arriveMin: 90 },
      flatZone: null, taxiKm: 62, outsideZone: true,
      note: '수원·안양 방면. 공식 안내 기준 T1 00:30·04:10 두 편입니다(일부 자료의 06:10 편은 당일 안내 확인).'
    },
    {
      id: 'N5300', no: 'N5300', area: 'gyeonggi', zone: 'gyeonggi-seongnam',
      title: '을지대·성남', via: '서현역 · 이매역 · 야탑역 · 모란역',
      carrier: '경기대원고속', phone: '031-751-1552',
      fare: 14100, childFare: 7050,
      gate: { T1: '1층 9A-3', T2: '지하 1층 교통센터' },
      departures: { T1: ['00:30', '04:10'], T2: ['00:10', '03:50'] },
      stops: [
        { name: '서현역', min: 60 },
        { name: '이매역', min: 65 },
        { name: '야탑역', min: 70 },
        { name: '모란역', min: 75 },
        { name: '성남(세이브존)', min: 80 },
        { name: '을지대', min: 85 }
      ],
      toAirport: { from: '신흥동(성남)', departures: ['21:30', '02:00'], arriveMin: 85 },
      flatZone: null, taxiKm: 62, outsideZone: true,
      note: '분당·성남 방면. 서현역까지 60분(분당선 막차 전에 도착하는 경우가 많습니다).'
    },
    {
      id: 'N5700', no: 'N5700', area: 'gyeonggi', zone: 'gyeonggi-north',
      title: '금촌역(고양·파주)', via: '백석역 · 대화역 · 금촌역',
      carrier: '경기대원고속', phone: '031-937-8206',
      fare: 13500, childFare: 6750,
      gate: { T1: '1층 9B-2', T2: '지하 1층 교통센터' },
      departures: { T1: ['00:30', '04:10'], T2: ['00:10', '03:50'] },
      stops: [
        { name: '서정마을', min: 30 },
        { name: '행신초', min: 35 },
        { name: '백석역', min: 40 },
        { name: '마두역', min: 44 },
        { name: '주엽역', min: 50 },
        { name: '대화역', min: 53 },
        { name: '탄현역', min: 62 },
        { name: '한빛마을', min: 68 },
        { name: '지산중', min: 75 },
        { name: '가람마을', min: 80 },
        { name: '금릉역', min: 85 },
        { name: '금촌역', min: 90 }
      ],
      toAirport: { from: '금촌역', departures: ['21:30', '00:10'], arriveMin: 90 },
      flatZone: null, taxiKm: 55, outsideZone: true,
      outsideNote: '고양까지는 시계외할증 없음 · 파주(탄현 이후)부터 20%',
      note: '고양·일산·파주 방면. 2026년 5월 1일부터 금촌역까지 연장 운행합니다.'
    },
    {
      id: 'N7000', no: 'N7000', area: 'gyeonggi', zone: 'gyeonggi-west',
      title: '안산터미널', via: '배곧 · 시흥 · 안산역',
      carrier: '선진고속', phone: '032-886-7700',
      fare: 9700, childFare: 4850,
      gate: { T1: '1층 8A-5', T2: '지하 1층 교통센터' },
      departures: { T1: ['00:30', '04:10'], T2: ['00:10', '03:50'] },
      stops: [
        { name: '배곧중심상가', min: 35 },
        { name: '함송상가', min: 41 },
        { name: 'E-Mart', min: 46 },
        { name: '시흥관광호텔', min: 49 },
        { name: '샛뿔', min: 52 },
        { name: '안산역', min: 55 },
        { name: '안산터미널', min: 65 }
      ],
      toAirport: { from: '안산터미널', departures: ['22:10', '02:10'], arriveMin: 65 },
      flatZone: null, taxiKm: 52, outsideZone: true,
      note: '경기 심야버스 중 요금이 가장 낮은 편(9,700원)입니다. 배곧신도시·안산역을 지납니다.'
    },
    {
      id: 'N7001', no: 'N7001', area: 'gyeonggi', zone: 'gyeonggi-west',
      title: '부천터미널', via: '시흥ABC · 소새울역 · 소사역',
      carrier: '선진고속', phone: '032-886-7700',
      fare: 9200, childFare: 4600,
      gate: { T1: '1층 8A-4', T2: '지하 1층 교통센터' },
      departures: { T1: ['00:30', '04:10'], T2: ['00:10', '03:50'] },
      stops: [
        { name: '시흥ABC 행복학습타운', min: 35 },
        { name: '소새울역·한울빛도서관', min: 40 },
        { name: '소사역', min: 45 },
        { name: '부천소방서', min: 55 },
        { name: '부천터미널', min: 65 }
      ],
      toAirport: { from: '부천종합터미널', departures: ['22:10', '02:10'], arriveMin: 65 },
      flatZone: null, taxiKm: 42, outsideZone: false,
      note: '부천은 인천공항 공동사업구역(서울·인천·부천·광명·김포·고양)이라 택시 시계외할증이 붙지 않습니다.'
    },
    {
      id: 'N7200', no: 'N7200', area: 'gyeonggi', zone: 'gyeonggi-north',
      title: '낙양동차고지(의정부)', via: '의정부역 · 의정부터미널 · 경기도청',
      carrier: '경기대원고속', phone: '031-851-1419',
      fare: 13000, childFare: 6500,
      gate: { T1: '1층 10B-1', T2: '지하 1층 교통센터' },
      departures: { T1: ['00:30', '04:10'], T2: ['00:10', '03:50'] },
      stops: [
        { name: '송추', min: 50 },
        { name: '흥선 브라운스톤', min: 55 },
        { name: '의정부시청', min: 60 },
        { name: '범골입구', min: 62 },
        { name: '의정부3동 우체국', min: 65 },
        { name: '의정부역', min: 69 },
        { name: '의정부 부대찌개거리', min: 70 },
        { name: '의정부 터미널', min: 72 },
        { name: '경기도청', min: 78 },
        { name: '곤제역', min: 82 },
        { name: '낙양동차고지', min: 85 }
      ],
      toAirport: { from: '낙양동차고지', departures: ['22:00', '02:00'], arriveMin: 85 },
      flatZone: null, taxiKm: 75, outsideZone: true,
      note: '의정부 방면. 2026년 5월 1일부터 경유지가 변경됐습니다.'
    },
    {
      id: 'N8842', no: 'N8842', area: 'gyeonggi', zone: 'gyeonggi-east',
      title: '경기광주', via: '사당역 · 과천 · 경기광주',
      carrier: '경기대원고속', phone: '031-799-7901',
      fare: 21500, childFare: 10750,
      gate: { T1: '1층 9A-4', T2: '지하 1층 교통센터' },
      departures: { T1: ['00:30', '04:10'], T2: ['00:10', '03:50'] },
      stops: [
        { name: '사당역', min: 45 },
        { name: '남태령', min: 50 },
        { name: '과천주공(8·9단지)', min: 53 },
        { name: '과천청사', min: 55 },
        { name: '경기광주', min: 85 }
      ],
      toAirport: { from: '광주터미널', departures: ['21:00', '02:00'], arriveMin: 85 },
      flatZone: null, taxiKm: 65, outsideZone: true,
      note: '사당역 45분 — 서울 남부(사당·과천)에서 내릴 수 있는 심야 노선입니다. 경기 심야버스 중 요금이 가장 높습니다.'
    },
    {
      id: 'N8843', no: 'N8843', area: 'gyeonggi', zone: 'gyeonggi-east',
      title: '마석터미널(구리·남양주)', via: '구리 · 도농 · 평내 · 마석',
      carrier: '경기대원고속', phone: '031-593-9635',
      fare: 20200, childFare: 10100,
      gate: { T1: '1층 8B-3', T2: '지하 1층 교통센터' },
      departures: { T1: ['00:30', '04:10'], T2: ['00:10', '03:50'] },
      stops: [
        { name: '동구동 주민센터', min: 50 },
        { name: '구리공항 버스정류장', min: 55 },
        { name: '도농', min: 60 },
        { name: '금곡동', min: 70 },
        { name: '평내농협', min: 75 },
        { name: '천마산 휴게소', min: 80 },
        { name: '마석터미널', min: 85 }
      ],
      toAirport: { from: '마석터미널', departures: ['21:00', '02:00'], arriveMin: 85 },
      flatZone: null, taxiKm: 70, outsideZone: true,
      note: '구리·남양주(마석) 방면. 구리까지 55분.'
    },
    {
      id: 'N8844', no: 'N8844', area: 'gyeonggi', zone: 'gyeonggi-east',
      title: '광릉내(진접)', via: '별내역 · 퇴계원 · 오남역',
      carrier: '경기대원고속', phone: '031-575-0839',
      fare: 19800, childFare: 9900,
      gate: { T1: '1층 8B-3', T2: '지하 1층 교통센터' },
      departures: { T1: ['00:30', '04:10'], T2: ['00:10', '03:50'] },
      stops: [
        { name: '별내 KCC', min: 43 },
        { name: '신일 유토빌', min: 47 },
        { name: '별내역', min: 51 },
        { name: '퇴계원', min: 56 },
        { name: '내각농협', min: 63 },
        { name: '봉현마을', min: 66 },
        { name: '오남역', min: 73 },
        { name: '휴먼시아 16단지', min: 78 },
        { name: '정광산호', min: 83 },
        { name: '진접 센트레빌', min: 86 },
        { name: '광릉내(진접)', min: 88 }
      ],
      toAirport: { from: '광릉내(진접)', departures: ['21:30', '02:00'], arriveMin: 88 },
      flatZone: null, taxiKm: 72, outsideZone: true,
      note: '남양주 별내·진접 방면. 별내역까지 51분.'
    },
    {
      id: 'N8877', no: 'N8877', area: 'gyeonggi', zone: 'gyeonggi-suwon',
      title: '한국민속촌(용인·수원)', via: '광교중앙역 · 신갈동 · 한국민속촌',
      carrier: '경남여객', phone: '031-338-4444',
      fare: 13200, childFare: 6600,
      gate: { T1: '1층 7A-5', T2: '지하 1층 교통센터' },
      departures: { T1: ['00:30', '04:10'], T2: ['00:10', '03:50'] },
      stops: [
        { name: '광교중앙역', min: 47 },
        { name: '수원 컨벤션센터', min: 50 },
        { name: '흥덕지구', min: 60 },
        { name: '신갈동', min: 64 },
        { name: '한국민속촌', min: 70 }
      ],
      toAirport: { from: '한국민속촌', departures: ['21:30', '02:00'], arriveMin: 70 },
      flatZone: null, taxiKm: 55, outsideZone: true,
      note: '광교·수원 영통·용인 신갈 방면. 광교중앙역 47분.'
    }
  ];

  /* ----------------------------------------------------- 공항철도(AREX) */
  var AREX = {
    T1: {
      direct: { first: '05:24', last: '22:48', fare: 13000, rideMin: 43, name: '직통열차' },
      general: { first: '05:14', last: '23:38', dmcLast: '23:56', fare: 4750, rideMin: 59, name: '일반열차' }
    },
    T2: {
      direct: { first: '05:16', last: '22:40', fare: 13000, rideMin: 51, name: '직통열차' },
      general: { first: '05:08', last: '23:32', dmcLast: '23:50', fare: 5350, rideMin: 66, name: '일반열차' }
    }
  };

  /* 서울역 → 인천공항 방향(출국 모드) 첫차·막차 */
  var AREX_FROM_SEOUL = {
    direct: { first: '06:00', last: '23:00', rideT1: 43, rideT2: 51 },
    general: { first: '05:20', last: '23:40', rideT1: 59, rideT2: 66 }
  };

  /* 김포공항 철도 연결 (평일 기준, 역 게시 시간표) */
  var GMP_RAIL = [
    { id: 'arex', name: '공항철도', to: '서울역 방면', first: '05:42', last: '00:16', dmcLast: '00:34', lastNote: '서울역행 막차 00:16 · 디지털미디어시티행 00:34', fare: '교통카드 1,250~4,750원' },
    { id: 'line9', name: '9호선', to: '여의도·고속터미널·신논현 방면', first: '05:30', last: '00:48', lastNote: '가양행 막차', fare: '교통카드 기본 1,550원' },
    { id: 'line5', name: '5호선', to: '여의도·광화문·종로 방면', first: '05:34', last: '00:41', lastNote: '화곡행 막차', fare: '교통카드 기본 1,550원' },
    { id: 'gold', name: '김포골드라인', to: '김포시청·양촌 방면', first: '05:30', last: '23:29', lastNote: '', fare: '교통카드 기본 1,550원' },
    { id: 'seohae', name: '서해선', to: '대곡·일산 방면', first: '05:52', last: '00:17', lastNote: '대곡행 막차', fare: '교통카드 기본 1,550원' }
  ];

  /* ------------------------------------------------------------- 택시 */
  var NIGHT_BANDS = {
    seoul: [
      { from: '22:00', to: '23:00', rate: 20 },
      { from: '23:00', to: '02:00', rate: 40 },
      { from: '02:00', to: '04:00', rate: 20 }
    ],
    incheon: [
      { from: '22:00', to: '23:00', rate: 20 },
      { from: '23:00', to: '02:00', rate: 40 },
      { from: '02:00', to: '04:00', rate: 20 }
    ],
    gyeonggi: [
      { from: '23:00', to: '04:00', rate: 30 }
    ],
    premium: [
      { from: '22:00', to: '04:00', rate: 20 }
    ]
  };

  var SEOUL_METER = {
    day: { base: 4800, baseKm: 1.6, unit: 100, step: 131 },
    r20: { base: 5800, baseKm: 1.6, unit: 120, step: 131 },
    r40: { base: 6700, baseKm: 1.6, unit: 140, step: 131 }
  };

  /* 서울시 외국인관광택시(인터내셔널택시) 인천공항 ↔ 서울 A~E 구간요금 (통행료 포함) */
  var INT_TAXI_ZONES = {
    A: { districts: '강서구', mid: 70000, large: 100000 },
    B: { districts: '양천·구로·영등포·마포·은평·서대문', mid: 75000, large: 110000 },
    C: { districts: '금천·관악·동작·용산·중·종로', mid: 85000, large: 120000 },
    D: { districts: '서초·강남·성동·동대문·성북·강북', mid: 90000, large: 130000 },
    E: { districts: '송파·강동·광진·중랑·노원·도봉', mid: 95000, large: 140000 }
  };

  /* 한국공항공사 김포공항 택시 주요 구간별 예상요금(주간) */
  var GMP_TAXI_ROWS = [
    { name: '서울시청(플라자호텔)', min: 60, normal: 22000, premium: 40000, region: 'seoul' },
    { name: '홍대입구(홍익대)', min: 40, normal: 15000, premium: 27000, region: 'seoul' },
    { name: '명동(롯데호텔서울)', min: 50, normal: 20000, premium: 36000, region: 'seoul' },
    { name: '삼청동', min: 60, normal: 23000, premium: 42000, region: 'seoul' },
    { name: '강남역', min: 60, normal: 28000, premium: 50000, region: 'seoul' },
    { name: '동대문역', min: 70, normal: 26000, premium: 47000, region: 'seoul' },
    { name: '잠실역(잠실롯데호텔)', min: 60, normal: 28000, premium: 50000, region: 'seoul' },
    { name: '분당(서현역)', min: 60, normal: 40000, premium: 70000, region: 'gyeonggi' },
    { name: '일산(대화역)', min: 45, normal: 18000, premium: 27000, region: 'gyeonggi' },
    { name: '수원역', min: 70, normal: 45000, premium: 75000, region: 'gyeonggi' },
    { name: '인천종합터미널', min: 60, normal: 26000, premium: 48000, region: 'incheon' },
    { name: '동인천역', min: 50, normal: 25000, premium: 47000, region: 'incheon' }
  ];

  var TOLL_YEONGJONG = 3200; /* 인천공항고속도로(영종대교) 인천공항영업소 소형 */
  var AIRPORT_LIMIT = 6; /* 서울·인천·부천·광명·김포·고양 공동사업구역 */

  /* --------------------------------------------------------------- 계산 */
  function toMinutes(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
    if (!m) return null;
    var h = parseInt(m[1], 10);
    var mi = parseInt(m[2], 10);
    if (h > 23 || mi > 59) return null;
    return h * 60 + mi;
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function fmtMinutes(total) {
    var m = ((Math.round(total) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }

  function normalizeTime(text) {
    var m = toMinutes(text);
    return m === null ? null : pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }

  function positive(value) {
    var n = Number(value);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function waitText(delta) {
    if (delta < 60) return delta + '분';
    var h = Math.floor(delta / 60);
    var m = delta % 60;
    return m ? h + '시간 ' + m + '분' : h + '시간';
  }

  function wonText(n) {
    var s = String(Math.round(Number(n) || 0));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  function bandContains(from, to, minutes) {
    var f = toMinutes(from);
    var t = toMinutes(to);
    if (f === null || t === null) return false;
    if (f <= t) return minutes >= f && minutes < t;
    return minutes >= f || minutes < t;
  }

  function surchargeFor(region, hhmm) {
    var minutes = toMinutes(hhmm);
    var bands = NIGHT_BANDS[region] || [];
    if (minutes === null) return { rate: 0, band: null };
    for (var i = 0; i < bands.length; i++) {
      if (bandContains(bands[i].from, bands[i].to, minutes)) {
        return { rate: bands[i].rate, band: bands[i] };
      }
    }
    return { rate: 0, band: null };
  }

  function taxiEstimate(km, hhmm, options) {
    var opts = options || {};
    var rate = opts.rate;
    if (rate === undefined) rate = surchargeFor('seoul', hhmm).rate;
    var key = rate === 40 ? 'r40' : (rate === 20 ? 'r20' : 'day');
    var t = SEOUL_METER[key];
    var distanceKm = Math.max(0, Number(km) || 0);
    var meters = Math.max(0, distanceKm * 1000 - t.baseKm * 1000);
    var units = Math.ceil(meters / t.step);
    var meter = t.base + units * t.unit;
    var toll = opts.toll === undefined ? TOLL_YEONGJONG : opts.toll;
    return { km: distanceKm, rate: rate, key: key, meter: meter, toll: toll, total: meter + toll };
  }

  function terminalById(id) {
    for (var i = 0; i < TERMINALS.length; i++) {
      if (TERMINALS[i].id === id) return TERMINALS[i];
    }
    return TERMINALS[0];
  }

  function modeById(id) {
    return String(id) === 'depart' ? MODES[1] : MODES[0];
  }

  function zoneById(id) {
    for (var i = 0; i < ZONES.length; i++) {
      if (ZONES[i].id === id) return ZONES[i];
    }
    return ZONES[0];
  }

  function routeById(id) {
    for (var i = 0; i < ROUTES.length; i++) {
      if (ROUTES[i].id === id) return ROUTES[i];
    }
    return null;
  }

  function buffersFor(mode) {
    return mode === 'depart' ? BUFFERS.depart : BUFFERS.arrive;
  }

  function defaultBuffer(mode) {
    return mode === 'depart' ? 180 : 45;
  }

  function bufferLabel(mode, minutes) {
    var list = buffersFor(mode);
    for (var i = 0; i < list.length; i++) {
      if (list[i].minutes === Number(minutes)) return list[i].label;
    }
    return minutes + '분';
  }

  /* 해당 공항에서 출발하는(도착 모드) 시각표: 축(axis) 분 단위로 변환.
     밤 시간대를 다루므로 낮 12시 이전 시각은 +24시간으로 이어 붙입니다. */
  function departuresFor(route, terminalId) {
    var list = route.departures[terminalId];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      out.push({ dep: list[i], min: toMinutes(list[i]) });
    }
    return out;
  }

  function stopMinutesFor(stop, terminalId) {
    return stop.min + (terminalId === 'T2' ? 20 : 0);
  }

  function nextFromReady(route, terminalId, readyMin) {
    var deps = departuresFor(route, terminalId);
    var list = [];
    for (var i = 0; i < deps.length; i++) {
      var delta = ((deps[i].min - readyMin) % 1440 + 1440) % 1440;
      list.push({ dep: deps[i].dep, delta: delta });
    }
    list.sort(function (a, b) { return a.delta - b.delta; });
    return list;
  }

  function arrivalStatus(delta) {
    if (delta <= 45) return 'ok';
    if (delta <= 90) return 'wait';
    if (delta <= 240) return 'long';
    return 'far';
  }

  /* 도착 모드에서 '이 시각에 다음 편이 있는지' 한 줄 요약 */
  function nextStatusText(delta, timeLabel) {
    if (delta <= 45) return timeLabel + ' 출발 · ' + waitText(delta) + ' 후';
    if (delta <= 90) return timeLabel + ' 출발 · ' + waitText(delta) + ' 대기';
    if (delta <= 240) return timeLabel + ' 출발 · ' + waitText(delta) + ' 대기(택시 대안 검토)';
    return timeLabel + ' 출발 · ' + waitText(delta) + ' 후(오늘 밤 편)';
  }

  /* AREX 판정 (도착 모드: 공항 → 서울역) */
  function arexArrive(terminalId, readyMin, readyLabel) {
    var times = AREX[terminalId];
    var out = [];
    var kinds = ['direct', 'general'];
    for (var i = 0; i < kinds.length; i++) {
      var k = kinds[i];
      var t = times[k];
      var first = toMinutes(t.first);
      var last = toMinutes(t.last);
      var dmc = t.dmcLast ? toMinutes(t.dmcLast) : null;
      var canCatch = readyMin >= first && readyMin <= last;
      var item = {
        kind: k,
        name: t.name,
        first: t.first,
        last: t.last,
        dmcLast: t.dmcLast || '',
        fare: t.fare,
        rideMin: t.rideMin,
        catchable: canCatch,
        text: '',
        status: canCatch ? 'ok' : 'no'
      };
      if (canCatch) {
        var left = last - readyMin;
        item.text = '탑승 가능 — 막차 ' + t.last + '까지 ' + waitText(left) + ' 남음';
      } else if (readyMin < first) {
        item.text = '첫차 전 — 첫차 ' + t.first + '까지 ' + waitText(first - readyMin);
      } else if (dmc !== null && readyMin <= dmc) {
        item.text = '서울역행 막차(' + t.last + ') 지남 — 마지막 ' + t.dmcLast + '은 디지털미디어시티행';
      } else {
        var toFirst = 1440 - readyMin + first;
        item.text = '막차(' + t.last + ') 지남 — 다음 첫차 ' + t.first + '까지 ' + waitText(toFirst);
      }
      out.push(item);
    }
    return out;
  }

  /* 출국 모드: 시내 출발 편이 공항 도착 마감 시각 전에 닿는지 */
  function pickReturn(route, terminalId, deadlineAxis) {
    var back = route.toAirport;
    if (!back) return null;
    var list = [];
    for (var i = 0; i < back.departures.length; i++) {
      var depStr = back.departures[i];
      var depMin = toMinutes(depStr);
      if (depMin === null) continue;
      var axis = depMin < 720 ? depMin + 1440 : depMin;
      var arrive = axis + back.arriveMin + (terminalId === 'T2' ? 20 : 0);
      list.push({ dep: depStr, depAxis: axis, arrive: arrive, slack: deadlineAxis - arrive });
    }
    list.sort(function (a, b) { return a.depAxis - b.depAxis; });
    var chosen = null;
    var feasible = [];
    for (var j = 0; j < list.length; j++) {
      if (list[j].slack >= 0) feasible.push(list[j]);
    }
    if (feasible.length) chosen = feasible[feasible.length - 1];
    return { from: back.from, list: list, feasible: feasible, chosen: chosen };
  }

  function arexDepart(terminalId, deadlineAxis) {
    var out = [];
    var kinds = ['direct', 'general'];
    for (var i = 0; i < kinds.length; i++) {
      var k = kinds[i];
      var t = AREX_FROM_SEOUL[k];
      var arrive = 1440 + toMinutes(t.first) + (terminalId === 'T2' ? t.rideT2 : t.rideT1);
      var ok = arrive <= deadlineAxis;
      out.push({
        kind: k,
        name: k === 'direct' ? '직통열차' : '일반열차',
        first: t.first,
        last: t.last,
        arriveFirst: fmtMinutes(arrive),
        catchable: ok,
        text: ok
          ? '서울역 ' + t.first + ' 출발 → ' + (terminalId === 'T2' ? 'T2 ' : 'T1 ') + fmtMinutes(arrive) + ' 도착 (첫차 기준)'
          : '첫차 ' + t.first + ' → ' + fmtMinutes(arrive) + ' 도착으로는 마감 ' + fmtMinutes(deadlineAxis) + ' 전 도착 불가'
      });
    }
    return out;
  }

  /* --------------------------------------------------------------- 판정 */
  function evaluate(options) {
    var opts = options || {};
    var mode = opts.mode === 'depart' ? 'depart' : 'arrive';
    var terminal = terminalById(opts.terminal || 'T1');
    var zone = zoneById(opts.zone || 'all');
    var time = normalizeTime(opts.time) || (mode === 'depart' ? '02:00' : '23:40');
    var buffer = positive(opts.buffer) || defaultBuffer(mode);
    var t = toMinutes(time);
    var isICN = terminal.airport === 'ICN';

    var result = {
      ok: true,
      updated: UPDATED,
      mode: mode,
      terminal: terminal.id,
      terminalLabel: terminal.short,
      airport: terminal.airport,
      zone: zone.id,
      zoneLabel: zone.label,
      time: time,
      buffer: buffer,
      bufferLabel: bufferLabel(mode, buffer),
      isICN: isICN,
      items: [],
      rail: null,
      taxi: null,
      readyTime: '',
      readyNote: '',
      headline: '',
      badge: '',
      badgeLevel: 'ok',
      desc: '',
      flags: []
    };

    var readyMin;
    var readyLabel;
    var readyAxis;
    var deadlineAxis = null;

    if (mode === 'arrive') {
      readyMin = (t + buffer) % 1440;
      readyLabel = fmtMinutes(readyMin);
      readyAxis = readyMin;
      result.readyTime = readyLabel;
      result.readyNote = terminal.short + ' ' + time + ' 도착 + ' + buffer + '분(' + bufferLabel(mode, buffer) + ') → ' + readyLabel + ' 탑승 기준';
    } else {
      var flightAxis = t < 720 ? t + 1440 : t;
      deadlineAxis = flightAxis - buffer;
      readyAxis = deadlineAxis;
      result.readyTime = fmtMinutes(deadlineAxis);
      result.readyNote = '출국편 ' + time + ' 출발 → 공항 도착 마감 ' + fmtMinutes(deadlineAxis) + ' (' + buffer + '분 전, ' + bufferLabel(mode, buffer) + ')';
    }

    /* ---- 심야버스 (인천공항 출발 노선) ---- */
    if (isICN) {
      var allItems = [];
      for (var i = 0; i < ROUTES.length; i++) {
        var route = ROUTES[i];
        var item = { route: route, zoneMatch: zone.id === 'all' || route.zone === zone.id };
        if (mode === 'arrive') {
          var list = nextFromReady(route, terminal.id, readyAxis);
          var next = list[0];
          item.next = next;
          item.follow = list.slice(1, 4);
          item.status = arrivalStatus(next.delta);
          item.departable = true;
          item.statusText = nextStatusText(next.delta, next.dep);
          item.taxi = taxiEstimate(route.taxiKm + (terminal.id === 'T2' ? 3 : 0), readyLabel);
        } else {
          var dayFlight = t >= 720;
          if (dayFlight) {
            item.pick = null;
            item.status = 'ignore';
            item.statusText = '오후·저녁 출국편 — 심야버스 대상 시간대가 아닙니다';
            item.taxi = null;
          } else {
            var pick = pickReturn(route, terminal.id, deadlineAxis);
            item.pick = pick;
            item.status = pick && pick.chosen ? 'ok' : 'no';
            item.statusText = pick && pick.chosen
              ? pick.from + ' ' + pick.chosen.dep + ' 출발 → ' + (terminal.id === 'T2' ? 'T2 ' : 'T1 ') + fmtMinutes(pick.chosen.arrive) + ' 도착 · ' + waitText(pick.chosen.slack) + ' 여유'
              : '이 노선으로는 마감 시각 전 도착이 어렵습니다';
            item.taxi = taxiEstimate(route.taxiKm + (terminal.id === 'T2' ? 3 : 0), fmtMinutes(deadlineAxis));
          }
        }
        allItems.push(item);
      }
      result.allItems = allItems;
      result.items = allItems.filter(function (x) { return x.zoneMatch; });

      /* ---- 공항철도 ---- */
      if (mode === 'arrive') {
        result.rail = { type: 'arex', items: arexArrive(terminal.id, readyAxis, readyLabel) };
      } else {
        if (t >= 720) {
          result.rail = { type: 'arex', items: [], note: '오후·저녁 출국편은 서울역 05:20~23:40(직통 06:00~23:00) 정규 시각표를 이용하세요.' };
        } else {
          result.rail = { type: 'arex', items: arexDepart(terminal.id, deadlineAxis) };
        }
      }

      /* ---- 요약 ---- */
      var okCount = 0;
      for (var k = 0; k < result.items.length; k++) {
        if (result.items[k].status === 'ok' || result.items[k].status === 'wait') okCount++;
      }
      result.okCount = okCount;
      if (mode === 'arrive') {
        var daytime = readyMin >= 300 && readyMin < 1260;
        if (okCount > 0) {
          result.badgeLevel = 'ok';
          result.badge = '탑승 가능 ' + okCount + '개 노선';
          result.headline = result.readyNote;
          result.desc = result.readyTime + ' 이후 ' + (zone.id === 'all' ? '서울·경기' : zone.label) + ' 방면 심야버스 ' + result.items.length + '개 노선 중 ' + okCount + '개가 90분 안에 출발합니다.';
        } else if (daytime) {
          result.badgeLevel = 'info';
          result.badge = '낮 시간대 — 정규 리무진·공항철도 운행 중';
          result.headline = result.readyNote;
          result.desc = '낮 시간대에는 리무진버스와 공항철도가 정규 시간표로 운행합니다. 아래 심야버스는 오늘 밤 첫 편과 개별 막차 안내입니다.';
        } else {
          var far = 0;
          for (var f = 0; f < result.items.length; f++) if (result.items[f].status !== 'ignore') far++;
          result.badgeLevel = 'warn';
          result.badge = '지금은 바로 탈 노선 없음';
          result.headline = result.readyNote;
          result.desc = far
            ? '이 시각(' + readyLabel + ')에 90분 안에 출발하는 심야버스가 없습니다. 택시·공항철도 첫차를 확인하세요.'
            : '이 권역에 해당하는 심야버스가 없습니다. 권역을 전체로 바꿔 보세요.';
        }
      } else {
        if (t >= 720) {
          result.badgeLevel = 'info';
          result.badge = '낮 시간대 출국편';
          result.headline = result.readyNote;
          result.desc = '심야버스는 21:00~04:50 무렵에만 운행합니다. 낮·저녁 출국편은 공항 리무진·공항철도 정규 시간표를 확인하세요.';
        } else if (okCount > 0) {
          result.badgeLevel = 'ok';
          result.badge = '심야버스로 출국 가능 ' + okCount + '개 노선';
          result.headline = result.readyNote;
          result.desc = '마감 시각 전에 공항에 닿는 마지막 시내 출발 편을 기준으로 보여 줍니다. 탑승 전 지정 승차장·발차 시각을 다시 확인하세요.';
        } else {
          result.badgeLevel = 'warn';
          result.badge = '심야버스로는 마감 전 도착 어려움';
          result.headline = result.readyNote;
          result.desc = '이 출국 시각에는 심야버스가 마감 전에 닿기 어렵습니다. 공항철도 첫차' + (t < 720 ? '' : '') + '와 택시를 확인하세요.';
        }
      }
    } else {
      /* ---- 김포공항 ---- */
      result.items = [];
      result.allItems = [];
      result.okCount = 0;
      result.rail = { type: 'gmp', items: gmpRailItems(mode, readyAxis, deadlineAxis) };
      if (mode === 'arrive') {
        var gmpOk = 0;
        for (var gi = 0; gi < result.rail.items.length; gi++) if (result.rail.items[gi].catchable) gmpOk++;
        result.badgeLevel = gmpOk > 0 ? 'ok' : 'warn';
        result.badge = gmpOk > 0 ? '막차 철도 ' + gmpOk + '개 이용 가능' : '막차·첫차 확인 필요';
        result.headline = result.readyNote;
        result.desc = '김포공항에는 인천공항 출발 심야버스(N노선)가 오지 않습니다. 김포공항역 막차 철도와 택시(심야할증)를 비교하세요.';
      } else {
        result.badgeLevel = 'info';
        result.badge = '김포공항 출국';
        result.headline = result.readyNote;
        result.desc = '김포공항 출국편은 5호선·9호선·공항철도 첫차와 택시를 확인하세요. 인천공항 심야버스는 김포공항을 지나지 않습니다.';
      }
    }

    /* ---- 택시 할증 ---- */
    var taxiTime = mode === 'arrive' ? fmtMinutes(readyMin) : fmtMinutes(deadlineAxis);
    var seoulRate = surchargeFor('seoul', taxiTime).rate;
    var gyeonggiRate = surchargeFor('gyeonggi', taxiTime).rate;
    var premiumRate = surchargeFor('premium', taxiTime).rate;
    result.taxi = {
      time: taxiTime,
      seoulRate: seoulRate,
      gyeonggiRate: gyeonggiRate,
      premiumRate: premiumRate,
      summary: taxiSummary(seoulRate, gyeonggiRate, premiumRate),
      intZones: INT_TAXI_ZONES,
      gmpRows: terminal.airport === 'GMP' ? gmpTaxiRows(taxiTime) : null,
      sharedZoneNote: '인천공항은 서울·인천·부천·광명·김포·고양 택시의 공동사업구역으로, 이 6개 도시로 갈 때는 시계외할증이 없습니다. 그 밖의 지역은 서울·경기 택시 20%, 인천 택시 30%가 경계를 벗어난 지점부터 붙습니다.'
    };

    return result;
  }

  function taxiSummary(seoulRate, gyeonggiRate, premiumRate) {
    var parts = [];
    parts.push('서울·인천 일반택시 ' + (seoulRate ? seoulRate + '%' : '0%(할증 시간 아님)'));
    parts.push('경기 일반택시 ' + (gyeonggiRate ? gyeonggiRate + '%' : '0%'));
    parts.push('모범·대형 ' + (premiumRate ? premiumRate + '%' : '0%'));
    return parts.join(' · ');
  }

  function gmpRailItems(mode, readyAxis, deadlineAxis) {
    var out = [];
    for (var i = 0; i < GMP_RAIL.length; i++) {
      var r = GMP_RAIL[i];
      var first = toMinutes(r.first);
      var last = toMinutes(r.last);
      var item = {
        name: r.name, to: r.to, first: r.first, last: r.last, lastNote: r.lastNote, fare: r.fare,
        catchable: false, text: ''
      };
      if (mode === 'arrive') {
        /* 김포공항 막차는 자정을 넘기는 노선이 있어 '자정 이후'는 어제 날짜 서비스로 봅니다.
           first(05:xx)~last(00:xx) 구간에서 ready 가 탑승 가능한지 판정합니다. */
        var canCatch;
        if (last >= first) {
          canCatch = readyAxis >= first && readyAxis <= last;
        } else {
          canCatch = readyAxis >= first || readyAxis <= last;
        }
        var dmc = r.dmcLast ? toMinutes(r.dmcLast) : null;
        if (canCatch) {
          item.catchable = true;
          var left = ((last - readyAxis) % 1440 + 1440) % 1440;
          item.text = '탑승 가능 — 막차 ' + r.last + '까지 ' + waitText(left) + ' 남음' + (r.lastNote ? ' (' + r.lastNote + ')' : '');
        } else if (dmc !== null && (last < first ? readyAxis <= dmc : (readyAxis >= first && readyAxis <= dmc))) {
          item.catchable = true;
          item.text = '서울역행 막차(' + r.last + ') 지남 — ' + r.dmcLast + ' 디지털미디어시티행 탑승 가능';
        } else {
          var toFirst = ((first - readyAxis) % 1440 + 1440) % 1440;
          item.text = '운행 종료 — 다음 첫차 ' + r.first + '까지 ' + waitText(toFirst) + (r.lastNote ? ' (' + r.lastNote + ')' : '');
        }
      } else {
        var arr = 1440 + first;
        var ok = arr <= deadlineAxis;
        item.catchable = ok;
        item.text = ok
          ? '첫차 ' + r.first + ' → ' + fmtMinutes(arr) + ' 김포공항역 출발 (첫차 기준)'
          : '첫차 ' + r.first + '로는 마감 ' + fmtMinutes(deadlineAxis) + ' 전 이동이 어렵습니다';
      }
      out.push(item);
    }
    return out;
  }

  function gmpTaxiRows(hhmm) {
    var rows = [];
    for (var i = 0; i < GMP_TAXI_ROWS.length; i++) {
      var r = GMP_TAXI_ROWS[i];
      var rate = surchargeFor(r.region, hhmm).rate;
      rows.push({
        name: r.name, min: r.min, region: r.region,
        normal: r.normal, premium: r.premium,
        nightRate: rate,
        normalNight: Math.round(r.normal * (1 + rate / 100)),
        premiumNight: Math.round(r.premium * (1 + rate / 100))
      });
    }
    return rows;
  }

  /* ----------------------------------------------------------- 요약 문구 */
  function summaryText(result) {
    var r = result || evaluate({});
    var lines = [];
    lines.push('[에어픽] 심야·새벽 공항버스·공항철도 찾기 — ' + r.terminalLabel + ' · ' + (r.mode === 'arrive' ? '도착' : '출국') + ' ' + r.time + ' · ' + r.bufferLabel);
    lines.push((r.mode === 'arrive' ? '탑승 기준: ' : '공항 도착 마감: ') + r.readyTime);
    lines.push(r.badge + ' — ' + r.desc);
    if (r.rail && r.rail.items && r.rail.items.length) {
      lines.push('철도:');
      for (var i = 0; i < r.rail.items.length; i++) {
        var it = r.rail.items[i];
        lines.push('  ' + (it.name || '') + ' — ' + it.text);
      }
    }
    if (r.items && r.items.length) {
      lines.push('심야버스 (' + (r.zone === 'all' ? '전체' : r.zoneLabel) + '):');
      for (var j = 0; j < r.items.length; j++) {
        var x = r.items[j];
        var line = '  ' + x.route.no + ' ' + x.route.title + ' — ' + x.statusText;
        if (x.route.flatZone && INT_TAXI_ZONES[x.route.flatZone]) {
          line += ' / 인터내셔널택시 정액 중형 ' + wonText(INT_TAXI_ZONES[x.route.flatZone].mid);
        }
        if (x.taxi) line += ' / 일반 택시 거리 기준 약 ' + wonText(x.taxi.total);
        lines.push(line);
      }
    }
    if (r.taxi) {
      lines.push('택시 심야할증(' + r.taxi.time + ' 기준): ' + r.taxi.summary);
      lines.push(r.taxi.sharedZoneNote);
    }
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html#night-bus');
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

  function stateClass(level) {
    if (level === 'ok') return 'nb__card nb__card--ok';
    if (level === 'wait') return 'nb__card nb__card--wait';
    if (level === 'long') return 'nb__card nb__card--long';
    if (level === 'no') return 'nb__card nb__card--no';
    return 'nb__card nb__card--ignore';
  }

  function railHTML(rail, result) {
    if (!rail) return '';
    if (rail.note && (!rail.items || !rail.items.length)) {
      return '<div class="nb__block"><h3 class="nb__sub">공항철도(AREX)</h3><p class="nb__muted">' + esc(rail.note) + '</p></div>';
    }
    var rows = '';
    for (var i = 0; i < rail.items.length; i++) {
      var it = rail.items[i];
      var cls = it.catchable ? 'nb__railitem nb__railitem--ok' : 'nb__railitem nb__railitem--no';
      var sub = '';
      if (rail.type === 'arex') {
        sub = '첫차 ' + it.first + ' · 막차 ' + it.last + (it.dmcLast ? ' (DMC행 ' + it.dmcLast + ')' : '') + ' · ' + wonText(it.fare) + ' · ' + it.rideMin + '분';
      } else {
        sub = '첫차 ' + it.first + ' · 막차 ' + it.last + ' · ' + it.fare + (it.to ? ' · ' + it.to : '');
      }
      rows += '<li class="' + cls + '">' +
        '<div class="nb__railitem-head"><strong>' + esc(it.name) + '</strong>' +
        '<span class="nb__state ' + (it.catchable ? 'nb__state--ok' : 'nb__state--no') + '">' + (it.catchable ? '탑승 가능' : '운행 종료·대상 아님') + '</span></div>' +
        '<p class="nb__railitem-text">' + esc(it.text) + '</p>' +
        '<p class="nb__railitem-sub">' + esc(sub) + '</p>' +
      '</li>';
    }
    var title = rail.type === 'gmp' ? '김포공항역 철도 (5호선·9호선·공항철도·김포골드라인·서해선)' : '공항철도(AREX) — 인천공항 → 서울역';
    return '<div class="nb__block"><h3 class="nb__sub">' + esc(title) + '</h3><ul class="nb__raillist">' + rows + '</ul></div>';
  }

  function cardHTML(item, terminalId) {
    var r = item.route;
    var gate = r.gate[terminalId] || '';
    var stopsHTML = '';
    for (var i = 0; i < r.stops.length; i++) {
      var s = r.stops[i];
      stopsHTML += '<li><span class="nb__stopname">' + esc(s.name) + '</span><span class="nb__stopmin">' + stopMinutesFor(s, terminalId) + '분' + (s.fare ? ' · ' + wonText(s.fare) : '') + '</span></li>';
    }
    var depsHTML = '';
    if (terminalId && r.departures[terminalId]) {
      depsHTML = '<p class="nb__deps"><span>공항 출발(' + esc(terminalId) + ')</span> ' + esc(r.departures[terminalId].join(' · ')) + '</p>';
    }
    if (r.toAirport) {
      depsHTML += '<p class="nb__deps"><span>시내 출발(' + esc(r.toAirport.from) + ')</span> ' + esc(r.toAirport.departures.join(' · ')) + '</p>';
    }
    var stateCls = item.status === 'ok' ? 'nb__state--ok' : (item.status === 'wait' ? 'nb__state--wait' : (item.status === 'long' ? 'nb__state--wait' : 'nb__state--no'));
    var taxiLine = '';
    if (item.taxi) {
      taxiLine = '일반 중형택시 거리 기준 약 ' + wonText(item.taxi.total) + ' (심야 ' + item.taxi.rate + '%, 통행료 ' + wonText(item.taxi.toll) + ' 포함)';
    }
    var flatLine = '';
    if (r.flatZone && INT_TAXI_ZONES[r.flatZone]) {
      var z = INT_TAXI_ZONES[r.flatZone];
      flatLine = '<p class="nb__taxiline"><strong>인터내셔널택시 서울 ' + esc(r.flatZone) + '지역 정액</strong> 중형 ' + wonText(z.mid) + ' · 대형·모범 ' + wonText(z.large) + ' (통행료 포함, ' + esc(z.districts) + ')</p>';
    }
    var outsideLine = '';
    if (item.status !== 'ignore' && r.outsideZone) {
      outsideLine = '<p class="nb__taxiline nb__taxiline--warn">이 지역은 공동사업구역 밖 — 시계외할증 서울·경기 20%(인천 30%)가 추가됩니다' + (r.outsideNote ? ' (' + esc(r.outsideNote) + ')' : '') + '.</p>';
    } else if (item.status !== 'ignore' && r.outsideZone === false) {
      outsideLine = '<p class="nb__taxiline">공동사업구역 안 — 시계외할증 없음.</p>';
    }
    return '<article class="' + stateClass(item.status) + '" data-nb-route="' + esc(r.no) + '">' +
      '<div class="nb__cardhead">' +
        '<h4 class="nb__routename"><span class="nb__no">' + esc(r.no) + '</span> ' + esc(r.title) + '</h4>' +
        '<span class="nb__state ' + stateCls + '">' + esc(item.statusText) + '</span>' +
      '</div>' +
      '<p class="nb__via">' + esc(r.via) + ' · ' + esc(r.carrier) + ' ' + esc(r.phone) + '</p>' +
      '<p class="nb__meta"><strong>' + wonText(r.fare) + '</strong>' + (r.childFare ? ' · 어린이 ' + wonText(r.childFare) : '') + ' · ' + esc(gate) + ' 승차</p>' +
      '<ol class="nb__stops">' + stopsHTML + '</ol>' +
      depsHTML +
      (flatLine || '') +
      (taxiLine ? '<p class="nb__taxiline">' + esc(taxiLine) + '</p>' : '') +
      outsideLine +
      (r.note ? '<p class="nb__note">' + esc(r.note) + '</p>' : '') +
    '</article>';
  }

  function taxiBlockHTML(result) {
    var t = result.taxi;
    if (!t) return '';
    var html = '<div class="nb__block nb__taxiblock">';
    html += '<h3 class="nb__sub">택시 대안 — ' + esc(t.time) + ' 기준 ' + esc(t.summary) + '</h3>';
    html += '<div class="nb__taxirules">' +
      '<p><strong>서울 일반(중형)</strong> 기본 4,800원(1.6km)·131m당 100원·30초당 100원. 심야 <strong>22~23시·02~04시 20%</strong>(기본 5,800원), <strong>23~02시 40%</strong>(기본 6,700원).</p>' +
      '<p><strong>인천 일반택시</strong>도 22~23시·02~04시 20%, 23~02시 40%입니다. <strong>경기 일반택시</strong>는 23~04시 30%, <strong>모범·대형</strong>은 22~04시 20%입니다.</p>' +
      '<p>' + esc(t.sharedZoneNote) + '</p>' +
    '</div>';

    if (result.isICN) {
      html += '<div class="nb__inttaxi"><h4 class="nb__minisub">서울 구간 정액 — 인터내셔널택시 (통행료 포함, 1대 편도)</h4>' +
        '<div class="nb__tablewrap"><table class="nb__table"><thead><tr><th scope="col">지역</th><th scope="col">자치구</th><th scope="col">중형</th><th scope="col">대형·모범</th></tr></thead><tbody>';
      var keys = ['A', 'B', 'C', 'D', 'E'];
      for (var i = 0; i < keys.length; i++) {
        var z = INT_TAXI_ZONES[keys[i]];
        html += '<tr><th scope="row">' + keys[i] + '지역</th><td>' + esc(z.districts) + '</td><td>' + wonText(z.mid) + '</td><td>' + wonText(z.large) + '</td></tr>';
      }
      html += '</tbody></table></div>' +
        '<p class="nb__muted">인터내셔널택시(외국어 가능 공식 지정 택시)는 예약(1644-2255) 또는 T1 4C·T2 3C 승차장에서 이용합니다. 일반 택시는 미터로 달리므로 거리·정체 시간에 따라 달라지며, 심야·정체가 겹치면 아래 추정보다 높게 나올 수 있습니다.</p></div>';
    } else if (t.gmpRows) {
      html += '<div class="nb__gmptaxi"><h4 class="nb__minisub">김포공항 → 주요 지역 택시 예상요금 (일반 / 모범·대형)</h4>' +
        '<div class="nb__tablewrap"><table class="nb__table"><thead><tr><th scope="col">목적지</th><th scope="col">소요</th><th scope="col">주간 일반</th><th scope="col">' + (t.seoulRate || t.gyeonggiRate || t.premiumRate ? '심야 할증 반영' : '심야 할증 없음') + '</th></tr></thead><tbody>';
      for (var j = 0; j < t.gmpRows.length; j++) {
        var row = t.gmpRows[j];
        html += '<tr><th scope="row">' + esc(row.name) + '</th><td>' + row.min + '분</td><td>' + wonText(row.normal) + '</td><td>' + wonText(Math.round(row.normal * (1 + row.nightRate / 100))) + ' <span class="nb__tiny">(' + row.nightRate + '%)</span></td></tr>';
      }
      html += '</tbody></table></div>' +
        '<p class="nb__muted">한국공항공사 김포공항 안내의 주요 구간별 예상요금(일반·모범)을 기준으로, 선택한 시각의 심야할증률을 곱해 정리했습니다. 실제 요금은 미터·통행료·정체에 따라 다릅니다.</p></div>';
    }
    html += '</div>';
    return html;
  }

  function resultHTML(result) {
    var r = result || evaluate({});
    var html = '';
    var topCls = r.badgeLevel === 'ok' ? 'nb__top nb__top--ok' : (r.badgeLevel === 'warn' ? 'nb__top nb__top--warn' : 'nb__top');
    html += '<div class="' + topCls + '">' +
      '<span class="nb__badge nb__badge--' + esc(r.badgeLevel) + '">' + esc(r.badge) + '</span>' +
      '<p class="nb__headline">' + esc(r.headline) + '</p>' +
      '<p class="nb__desc">' + esc(r.desc) + '</p>' +
    '</div>';

    html += railHTML(r.rail, r);

    if (r.isICN) {
      var zoneText = r.zone === 'all' ? '전체 권역' : r.zoneLabel;
      html += '<div class="nb__block"><h3 class="nb__sub">심야버스 — ' + esc(zoneText) + ' · ' + r.items.length + '개 노선</h3>';
      if (!r.items.length) {
        html += '<p class="nb__muted">이 권역에 해당하는 심야버스가 없습니다. 권역을 “전체”로 바꿔 확인해 보세요.</p>';
      } else {
        html += '<div class="nb__list">';
        for (var i = 0; i < r.items.length; i++) {
          html += cardHTML(r.items[i], r.terminal);
        }
        html += '</div>';
      }
      html += '</div>';
    }

    html += taxiBlockHTML(r);
    html += '<p class="nb__muted nb__footnote">기준일 ' + UPDATED + '. 시각·요금은 평일·운수사 안내 기준이며 주말·공휴일과 운수사 사정으로 달라질 수 있습니다. 출발 전 인천공항 버스 검색(airinfo.airport.kr/ap_ko/976)과 공항철도(1599-7788)에서 다시 확인하세요.</p>';
    return html;
  }

  /* ------------------------------------------------------------- 상태 */
  var state = { mode: 'arrive', terminal: 'T1', time: '23:40', buffer: 45, zone: 'all' };

  var api = {
    UPDATED: UPDATED,
    TERMINALS: TERMINALS,
    MODES: MODES,
    BUFFERS: BUFFERS,
    ZONES: ZONES,
    ROUTES: ROUTES,
    AREX: AREX,
    AREX_FROM_SEOUL: AREX_FROM_SEOUL,
    GMP_RAIL: GMP_RAIL,
    NIGHT_BANDS: NIGHT_BANDS,
    SEOUL_METER: SEOUL_METER,
    INT_TAXI_ZONES: INT_TAXI_ZONES,
    GMP_TAXI_ROWS: GMP_TAXI_ROWS,
    TOLL_YEONGJONG: TOLL_YEONGJONG,
    toMinutes: toMinutes,
    fmtMinutes: fmtMinutes,
    normalizeTime: normalizeTime,
    waitText: waitText,
    wonText: wonText,
    surchargeFor: surchargeFor,
    taxiEstimate: taxiEstimate,
    terminalById: terminalById,
    zoneById: zoneById,
    routeById: routeById,
    buffersFor: buffersFor,
    defaultBuffer: defaultBuffer,
    bufferLabel: bufferLabel,
    departuresFor: departuresFor,
    stopMinutesFor: stopMinutesFor,
    nextFromReady: nextFromReady,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };

  function syncGroup(id, attr, current) {
    var box = el(id);
    if (!box) return;
    var buttons = box.querySelectorAll('[' + attr + ']');
    for (var i = 0; i < buttons.length; i++) {
      var on = String(buttons[i].getAttribute(attr)) === String(current);
      buttons[i].setAttribute('aria-checked', on ? 'true' : 'false');
      if (on) buttons[i].classList.add('is-active');
      else buttons[i].classList.remove('is-active');
    }
  }

  function renderBufferChips() {
    var box = el('nb-buffer');
    if (!box) return;
    var list = buffersFor(state.mode);
    var html = '';
    for (var i = 0; i < list.length; i++) {
      html += '<button type="button" class="chip chip--filter" role="radio" aria-checked="false" data-nb-buffer="' + list[i].minutes + '">' + esc(list[i].label) + '</button>';
    }
    box.innerHTML = html;
    syncGroup('nb-buffer', 'data-nb-buffer', state.buffer);
  }

  function update() {
    var box = el('nb-result');
    if (!box) return;
    var result = evaluate(state);
    box.innerHTML = resultHTML(result);
    var timeLabel = el('nb-time-label');
    if (timeLabel) timeLabel.textContent = state.mode === 'depart' ? '항공편 출발 시각 (24시간)' : '공항 도착 시각 (24시간)';
    var bufLabel = el('nb-buffer-label');
    if (bufLabel) bufLabel.textContent = state.mode === 'depart' ? '공항 도착 마감 (항공편 출발 몇 분 전)' : '입국·수하물 찾는 시간';
    syncGroup('nb-mode', 'data-nb-mode', state.mode);
    syncGroup('nb-terminal', 'data-nb-terminal', state.terminal);
    syncGroup('nb-zone', 'data-nb-zone', state.zone);
    syncGroup('nb-buffer', 'data-nb-buffer', state.buffer);
    var input = el('nb-time');
    if (input && input.value !== state.time) input.value = state.time;
  }

  function bindGroup(id, attr, key, after) {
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
      if (key === 'buffer') state.buffer = Number(raw);
      else state[key] = raw;
      if (after) after();
      update();
    });
  }

  function copySummary() {
    var text = summaryText(evaluate(state));
    function done(ok) {
      var node = el('nb-copy-status');
      if (node) node.textContent = ok
        ? '심야버스·철도·택시 검색 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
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
    var text = summaryText(evaluate(state));
    function done(result) {
      var node = el('nb-copy-status');
      if (node) node.textContent = result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 검색 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 심야버스·공항철도 검색 결과', text: text }, done);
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
    var box = el('nb-result');
    if (!box) return;

    renderBufferChips();

    bindGroup('nb-mode', 'data-nb-mode', 'mode', function () {
      state.buffer = defaultBuffer(state.mode);
      renderBufferChips();
    });
    bindGroup('nb-terminal', 'data-nb-terminal', 'terminal');
    bindGroup('nb-zone', 'data-nb-zone', 'zone');
    bindGroup('nb-buffer', 'data-nb-buffer', 'buffer');

    var timeInput = el('nb-time');
    if (timeInput) {
      timeInput.addEventListener('change', function () {
        var v = normalizeTime(timeInput.value);
        if (v) { state.time = v; update(); }
      });
      timeInput.addEventListener('input', function () {
        var v = normalizeTime(timeInput.value);
        if (v) { state.time = v; update(); }
      });
    }

    var quick = el('nb-time-quick');
    if (quick) {
      quick.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== quick && !(target.getAttribute && target.getAttribute('data-nb-time'))) {
          target = target.parentNode;
        }
        if (!target || target === quick || !target.getAttribute) return;
        var raw = target.getAttribute('data-nb-time');
        if (!raw) return;
        state.time = raw;
        update();
      });
    }

    var copyBtn = el('nb-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('nb-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);

    var resetBtn = el('nb-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.mode = 'arrive';
        state.terminal = 'T1';
        state.time = '23:40';
        state.buffer = 45;
        state.zone = 'all';
        var st = el('nb-copy-status');
        if (st) st.textContent = '';
        renderBufferChips();
        update();
      });
    }

    var form = el('nb-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });

    update();
  }

  api.state = state;
  api.init = init;
  api.render = update;
  api.copySummary = copySummary;
  api.shareSummary = shareSummary;
  g.NightBus = api;
  g.NightBusUI = { init: init, render: update, state: state, copySummary: copySummary, shareSummary: shareSummary };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
