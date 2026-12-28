/* =========================================================================
   에어픽(AirPick) · 반려동물 비행기 기내 동반 체크 (PetFlight)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickPetFlight)과 화면 연결(PetFlightUI)을 나눠 둡니다.
     계산 로직·항공사 데이터·목적지 검역 데이터는 tests/pet-flight.test.js 에서 검증합니다.
   · 기준일 2026-12-27. 무게·케이지 규격·요금·신청 마감은 각 항공사 공식 홈페이지의
     반려동물 운송 안내에 적힌 값만 옮겼습니다. 공식 페이지에 없는 값은 지어내지 않고
     null(화면에 '미표기'·'확인 필요')로 둡니다.
     - 대한항공: koreanair.com > Traveling with Pets (기내 7kg 이하·가로 32×세로 45×높이 19cm,
       소프트 높이 25cm·눌렀을 때 19cm 이하, 화물칸 45kg 이하·세 변 합 291cm·높이 84cm,
       국제선 48시간 전·국내선 24시간 전 운송 확약). 통합 대한항공 출범(2026-12-17)으로
       기존 아시아나항공 편명(OZ)도 이 기준입니다. 운송요금표: 국내선 30,000원, 단거리
       (일본·중국·대만·홍콩·마카오·몽골) 150,000원, 동남아·서남아(괌·팔라우 포함) 225,000원,
       미주·유럽·중동·아프리카·대양주 300,000원(33~45kg는 2배) — 대한항공 안내 요금표 기준.
     - 제주항공: jejuair.net > 이용 안내(반려동물 운송 서비스) — 9kg 이하, 세 변 합 100cm·
       가로 37cm·높이 23cm(소프트 28cm), 기내만 가능, 국내선 25,000원, 일본·중국 산둥성
       70,000원, 홍콩·마카오·대만·중국(산둥성 외)·러시아·몽골 85,000원, 동남아·괌·사이판
       100,000원, 전용석 10A·13F·18A·21F·25A·30F.
     - 진에어: jinair.com > JINI PET 기내/위탁 규정 — 9kg 이내, 세 변 합 115cm 이하·높이
       20cm 이하(소프트 26cm), 위탁은 B777 운항편만 45kg 이하, 국내선 기내 20,000원,
       일본·중국·대만 70,000원, 동남아·괌·몽골 100,000원, 출발 24시간 전까지 신청.
     - 트리니티항공(구 티웨이항공): trinityairways.com > 트리니티 펫 — 9kg 이내, 세 변 합
       115cm 이하·하드 가로 37cm·높이 23cm(소프트 26cm), 기내만 가능, 국내선 30,000원,
       일본/중국 단거리 100,000원, 중국 장거리·대만 150,000원, 동남아·괌·사이판 200,000원.
     - 에어부산: airbusan.com > 반려동물 동반 손님 — 9kg 이하, 세 변 합 115cm 이하·높이
       최대 24cm(소프트 26cm·눌렀을 때 24cm), 국내선 위탁만 32kg 이하, 국내선 20,000원,
       일본·중국·대만·홍콩·마카오 70,000원, 러시아·동남아/몽골 90,000원.
     - 에어서울: flyairseoul.com > 민트펫 동반 고객 — 9kg 미만('미만'이라 정확히 9kg은 불가),
       세 변 합 115cm 미만·높이 21cm 이내(소프트 25cm), 기내만 가능, 국내선 30,000원,
       괌 90,000원, 일본·중국 100,000원, 동남아 200,000원, 출발 24시간 전까지.
     - 이스타항공: main.eastarjet.com > Passenger accompanying pet — 9kg 이내, 세 변 합
       100cm 이하(하드 가로 37·높이 23cm / 소프트 가로 43·높이 25cm), 기내만 가능,
       국내선 30,000원, 일본 120,000원, 중국·대만 150,000원, 동남아 200,000원.
     - 에어프레미아(2026-12-28 공식 페이지 요금표 탭 3개·접힌 규정 직접 열어 원문 확인):
       airpremia.com > 반려동물 동반 손님 — 개·고양이·새, 출발 48시간 전 예약센터(1800-2626)
       사전 예약. 기내 7kg 이하·가로 38×세로 22×높이 23cm(하드)/26cm(소프트, 눌렀을 때 23cm),
       생후 8주 이상, 성인 1인 1마리(6개월 미만 개·고양이 2마리, 어미와 새끼, 새 1쌍 예외).
       위탁 45kg 이하·세 변 합 285cm·높이 84cm 하드, 생후 16주 이상, 1인 2마리, 단두종 위탁 불가.
       한국 출발 편도 요금: 동북아시아 130,000원(33~45kg 280,000원), 동남아시아 200,000원
       (430,000원), 미주 280,000원(580,000원). 현지 출발: 동북아 JPY 13,000·HKD 1,040·
       CNY 880(33~45kg JPY 28,000·HKD 2,240·CNY 1,900), 동남아 THB 7,000·USD 200
       (THB 15,100·USD 430), 미주 USD 280(580). 항공기당 기내 7마리·위탁 2마리,
       48시간 전까지만 취소·환불(48시간 이내 자동 취소·환불 불가), 인천→홍콩 불가(홍콩→인천 가능).
   · 목적지 검역은 일본 농림수산성(MAFF)·미국 CDC·EU 집행위원회(EU 2026/131)·대만 APHIA·
     싱가포르 AVS·태국 DLD·베트남 Circular 01/2026·호주 DAFF·한국 농림축산검역본부(QIA)
     공식 안내를 2026-12-27 기준으로 정리했습니다. 규정은 예고 없이 바뀌므로 출발 전
     공식 기관 재확인을 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-27';

  /* 노선 구분 — 각 항공사 요금표의 구분을 6개로 맞춘 것 */
  var ROUTES = [
    { id: 'dom', label: '국내선' },
    { id: 'jp', label: '일본' },
    { id: 'cn', label: '중국' },
    { id: 'tw', label: '대만·홍콩·마카오' },
    { id: 'sea', label: '동남아·괌·사이판' },
    { id: 'long', label: '미주·유럽' }
  ];

  var SPECIES = [
    { id: 'dog', label: '강아지 (개)' },
    { id: 'cat', label: '고양이' },
    { id: 'bird', label: '새 (국내선·일부 항공사)' }
  ];

  var CAGE_TYPES = [
    { id: 'hard', label: '하드 케이스' },
    { id: 'soft', label: '소프트 케이스' }
  ];

  /* 항공사 8곳 — 기내(cabin)·위탁(cargo)·요금(fees, 편도 1마리 KRW) */
  var AIRLINES = [
    {
      id: 'koreanair', name: '대한항공', code: 'KE',
      cabinKg: 7, strict: false,
      cage: { sum: null, hardW: 32, softW: 32, d: 45, hardH: 19, softH: 25 },
      cageText: '가로 32 · 세로 45 · 높이 19cm (소프트 높이 25cm, 눌렀을 때 19cm 이하)',
      perPax: 1, perFlight: null,
      speciesIntl: ['dog', 'cat', 'bird'],
      cargo: { ok: true, scope: 'all', maxKg: 45, sum: 291, h: 84, ageWeeks: 16 },
      fees: { dom: 30000, jp: 150000, cn: 150000, tw: 150000, sea: 225000, long: 300000 },
      cargoFees: { mode: 'double' },
      feesNote: '홍콩·마카오·몽골은 단거리 150,000원. 33~45kg는 2배(국내 60,000 · 단거리 300,000 · 중거리 450,000 · 장거리 600,000). 인천↔괌·푸껫·프놈펜 등 일부 노선은 더 낮은 요금(150,000원~).',
      apply: '국내선 출발 24시간 전 · 국제선 출발 48시간 전까지 운송 확약',
      seat: '반려동물 동반 지정 좌석 — 비상구 좌석 불가, 일부 기종 프레스티지·일등석 불가',
      note: '2026-12-17 통합 대한항공 출범 — 기존 아시아나항공 편명(OZ)도 이 기준입니다. 단두종·맹견은 화물칸 위탁 불가(기내 조건을 충족하면 기내만 가능). 탑승객 1인 기내 1마리 + 위탁 2마리(총 3마리).',
      src: 'https://www.koreanair.com/contents/plan-your-travel/special-assistance/travel-with-pets/guide'
    },
    {
      id: 'jejuair', name: '제주항공', code: '7C',
      cabinKg: 9, strict: false,
      cage: { sum: 100, hardW: 37, softW: 37, d: null, hardH: 23, softH: 28 },
      cageText: '세 변 합 100cm 이하 · 가로 37cm · 높이 23cm (소프트 28cm, 좌석 아래 수납 시)',
      perPax: 1, perFlight: 6,
      speciesIntl: ['dog', 'cat', 'bird'],
      cargo: { ok: false },
      fees: { dom: 25000, jp: 70000, cn: 85000, tw: 85000, sea: 100000, long: null },
      cargoFees: null,
      feesNote: '중국은 산둥성(칭다오 등) 70,000원 · 그 외 85,000원. 홍콩·마카오·대만·러시아·몽골 85,000원. 동남아·괌·사이판 100,000원. 요금은 구간당(편도) 1마리 기준.',
      apply: '국내선 홈페이지·앱·고객센터(1599-1500) / 국제선 고객센터 — 예약 없이 공항에 나오면 운송 불가',
      seat: '전용석 10A·13F·18A·21F·25A·30F — 복도·앞좌석·비상구 좌석 불가',
      note: '기내 반입만 가능(화물칸 위탁 불가). 온라인·모바일 체크인 불가. 한 케이지에 8주~6개월 개·고양이 2마리 또는 새 한 쌍 가능(9kg 이하).',
      src: 'https://www.jejuair.net/ko/linkService/help/main.do'
    },
    {
      id: 'jinair', name: '진에어', code: 'LJ',
      cabinKg: 9, strict: false,
      cage: { sum: 115, hardW: null, softW: null, d: null, hardH: 20, softH: 26 },
      cageText: '세 변 합 115cm 이하 · 높이 20cm 이하 (소프트 26cm)',
      perPax: 1, perFlight: null,
      speciesIntl: ['dog', 'cat', 'bird'],
      cargo: { ok: true, scope: 'b777', maxKg: 45, sum: 291, h: 84, ageWeeks: 16 },
      fees: { dom: 20000, jp: 70000, cn: 70000, tw: 70000, sea: 100000, long: null },
      cargoFees: { mode: 'table',
        kg32: { dom: 30000, jp: 100000, cn: 100000, tw: 100000, sea: 150000, long: null },
        kg45: { dom: 60000, jp: 200000, cn: 200000, tw: 200000, sea: 300000, long: null } },
      feesNote: '동남아·괌·몽골 100,000원(위탁 150,000원·300,000원). 위탁은 B777 운항편만. 괌 노선 개는 생후 6개월 이상.',
      apply: '출발 24시간 전까지 — 기내는 홈페이지 마이페이지·고객센터(1600-6200), 위탁은 고객센터만',
      seat: '성인 1인 1마리 — 기내 정원은 예약 시 확인(기종별 한도)',
      note: '화물칸 위탁은 B777 운항편만 가능하고 단두종은 위탁 불가. 대한항공 공동운항편은 반려동물 서비스 이용 불가. 공항 카운터에서 기내용 소프트 이동장 25,000원 판매(재고 한정).',
      src: 'https://www.jinair.com/addService/jinipet/statute'
    },
    {
      id: 'trinity', name: '트리니티항공', code: 'TW',
      cabinKg: 9, strict: false,
      cage: { sum: 115, hardW: 37, softW: 37, d: null, hardH: 23, softH: 26 },
      cageText: '세 변 합 115cm 이하 · 하드 가로 37cm·높이 23cm (소프트 높이 26cm)',
      perPax: 1, perFlight: 6,
      speciesIntl: ['dog', 'cat'],
      cargo: { ok: false },
      fees: { dom: 30000, jp: 100000, cn: 100000, tw: 150000, sea: 200000, long: null },
      cargoFees: null,
      feesNote: '중국은 단거리 100,000원 · 장거리 150,000원. 대만 150,000원. 동남아·괌·사이판 200,000원. 구 티웨이항공.',
      apply: '국내선 온라인 1일 전·유선 2시간 30분 전·현장 가능 / 국제선 온라인·예약센터 2일 전(현장 불가)',
      seat: '성인 1인 1마리 · 편당 6마리 — 비즈니스존·앞좌석·비상구 불가, 반려동물 간 앞뒤 2열 유지',
      note: '기내 반입만 가능(화물칸 위탁 불가). 국제선은 개·고양이만(새 불가). 투기견(아메리칸 핏불테리어·로트와일러·도베르만 등) 불가. 국제선 운송은 일부 노선만(환승·공동운항편 제외).',
      src: 'https://www.trinityairways.com/app/serviceInfo/contents/70'
    },
    {
      id: 'airbusan', name: '에어부산', code: 'BX',
      cabinKg: 9, strict: false,
      cage: { sum: 115, hardW: null, softW: null, d: null, hardH: 24, softH: 26 },
      cageText: '세 변 합 115cm 이하 · 높이 최대 24cm (소프트 26cm, 눌렀을 때 24cm)',
      perPax: 1, perFlight: null,
      speciesIntl: ['dog', 'cat', 'bird'],
      cargo: { ok: true, scope: 'domestic', maxKg: 32, sum: 246, h: 84, ageWeeks: 8 },
      fees: { dom: 20000, jp: 70000, cn: 70000, tw: 70000, sea: 90000, long: null },
      cargoFees: { mode: 'unknown' },
      feesNote: '일본 70,000원 · 중국(칭다오·시안·옌지·장자제)·대만(타이베이·가오슝)·홍콩·마카오 70,000원 · 러시아 90,000원 · 동남아·몽골 90,000원.',
      apply: '예약센터(1666-3060) 운송 확약 — 국내선은 홈페이지·앱에서 출발 1일 전까지 신청 가능',
      seat: '성인 1인 1마리 — 창가 좌석 배정(좌석 사정에 따라 변동)',
      note: '국제선은 화물칸 위탁 불가(국내선만 32kg 이하 위탁 가능). 국내선 위탁 요금은 공식 안내에 금액이 표시되지 않아 예약센터 확인이 필요합니다. 일본 출국 시 검역증명서 발급에 14일 이상 걸린다는 안내가 있습니다.',
      src: 'https://www.airbusan.com/content/common/service/customer/animal'
    },
    {
      id: 'airseoul', name: '에어서울', code: 'RS',
      cabinKg: 9, strict: true,
      cage: { sum: 115, hardW: null, softW: null, d: null, hardH: 21, softH: 25 },
      cageText: '세 변 합 115cm 미만 · 높이 21cm 이내 (소프트 25cm)',
      perPax: 1, perFlight: 6,
      speciesIntl: ['dog', 'cat', 'bird'],
      cargo: { ok: false },
      fees: { dom: 30000, jp: 100000, cn: 100000, tw: null, sea: 200000, long: null },
      cargoFees: null,
      feesNote: '괌 90,000원(동남아 구분에 괌 포함 시 90,000원). 일본 100,000원 · 중국 100,000원 · 동남아 200,000원. 대만·홍콩·마카오는 공식 요금표에 없어 확인이 필요합니다.',
      apply: '출발 24시간 전까지 예약센터(1800-8100) 운송 확약 — 당일 카운터에서 무게 확인·요금 결제',
      seat: '성인 1인 1마리 · 항공기당 기내 6마리',
      note: '무게 9kg 미만(정확히 9kg이면 불가) · 기내 반입만 가능(화물칸 위탁 불가). 공동운항편·제휴 항공편은 반려동물 서비스 불가.',
      src: 'https://flyairseoul.com/CW/ko/animal.do'
    },
    {
      id: 'eastar', name: '이스타항공', code: 'ZE',
      cabinKg: 9, strict: false,
      cage: { sum: 100, hardW: 37, softW: 43, d: null, hardH: 23, softH: 25 },
      cageText: '세 변 합 100cm 이하 · 하드 가로 37·높이 23cm / 소프트 가로 43·높이 25cm',
      perPax: 1, perFlight: 6,
      speciesIntl: ['dog', 'cat'],
      cargo: { ok: false },
      fees: { dom: 30000, jp: 120000, cn: 150000, tw: 150000, sea: 200000, long: null },
      cargoFees: null,
      feesNote: '일본 120,000원 · 중국·대만 150,000원 · 동남아 200,000원(USD 200). 국내선 30,000원.',
      apply: '출발 24시간 전까지 온라인·전화(1544-0080) — 국내선만 당일 현장 신청 가능, 국제선 현장 불가',
      seat: '성인 1인 1마리 · 편당 6마리 — 전용석 6A·6F·18A·18F·29A·29F',
      note: '기내 반입만 가능(화물칸 위탁 불가). 국제선은 개·고양이만(새 불가)이고 단두종 불가. 청주 출발 국제선·도심공항터미널 체크인은 반려동물 불가.',
      src: 'https://main.eastarjet.com/service-guide/special-assistance/with-pet'
    },
    {
      id: 'airpremia', name: '에어프레미아', code: 'YP',
      checked: '2026-12-28',
      cabinKg: 7, strict: false,
      cage: { sum: null, hardW: 38, softW: 38, d: 22, hardH: 23, softH: 26 },
      cageText: '가로 38 · 세로 22 · 높이 23cm (소프트 26cm, 눌렀을 때 23cm 이하)',
      perPax: 1, perFlight: 7,
      speciesIntl: ['dog', 'cat', 'bird'],
      cargo: { ok: true, scope: 'all', maxKg: 45, sum: 285, h: 84, ageWeeks: 16 },
      fees: { dom: null, jp: 130000, cn: 130000, tw: 130000, sea: 200000, long: 280000 },
      cargoFees: { mode: 'table',
        kg32: { dom: null, jp: 130000, cn: 130000, tw: 130000, sea: 200000, long: 280000 },
        kg45: { dom: null, jp: 280000, cn: 280000, tw: 280000, sea: 430000, long: 580000 } },
      feesNote: '동북아시아 130,000원 · 동남아시아 200,000원 · 미주 280,000원(33~45kg는 280,000·430,000·580,000원). 현지 출발은 동북아 JPY 13,000·HKD 1,040·CNY 880, 동남아 THB 7,000·USD 200, 미주 USD 280(33~45kg는 각 2배 수준). 국내선 없음. 인천→홍콩 노선은 반려동물 동반 불가(홍콩→인천은 가능).',
      apply: '항공기 출발 48시간 전까지 예약센터(1800-2626) 사전 예약 — 당일 현장 신청 시 여행이 불가할 수 있음',
      seat: '성인 1인 기내 1마리 + 위탁 2마리 · 항공기당 기내 7마리·위탁 2마리 — 비상구·앞좌석 불가, 공항에서 좌석 변경될 수 있음',
      note: '기내는 생후 8주 이상, 위탁은 생후 16주 이상만 가능합니다. 6개월 미만 개·고양이 2마리, 어미와 새끼, 새 1쌍은 1인 1마리 제한 예외. 기내에서는 음식물 제공 불가(외부 급수 장치로 물만). 단두종 위탁 불가·맹견 운송 불가. 반려동물 요금은 출발 48시간 전까지만 취소·환불 가능(48시간 이내 자동 취소·환불 불가).',
      src: 'https://www.airpremia.com/a/ko/support/need/pet'
    }
  ];

  /* 목적지 검역 — 공식 기관 안내 요약 (2026-12-27) */
  var DESTINATIONS = [
    {
      id: 'jp', label: '일본', who: '개·고양이',
      summary: '마이크로칩 → 광견병 2회 접종 → 항체검사 0.5 IU/ml → 180일 대기',
      steps: [
        '마이크로칩(ISO 11784/11785, 15자리) 이식 — 첫 접종 전 또는 같은 날',
        '광견병 예방접종 2회 이상: 1차는 생후 91일 이상·칩 이식 후, 2차는 1차 후 30일 이상',
        '2차 접종 후 채혈 → 일본 지정 검사기관 항체검사 0.5 IU/ml 이상(결과 유효 2년)',
        '채혈일부터 180일 이상 지난 뒤 도착 — 부족하면 검역소 계류'
      ],
      days: '180일 이상 (채혈일 기준)',
      src: 'https://www.maff.go.jp/aqs/english/animal/dog/import-other.html',
      srcName: '일본 농림수산성 동물검역소(MAFF)'
    },
    {
      id: 'us', label: '미국 (개)', who: '개 — 고양이는 주별 규정 확인',
      summary: '한국은 광견병 고위험국 아님 — 6개월 이상·마이크로칩·CDC Dog Import Form',
      steps: [
        '입국 시 생후 6개월 이상',
        '범용 스캐너로 읽히는 마이크로칩',
        '도착 시 건강해 보일 것',
        'CDC Dog Import Form 온라인 작성·영수증 — 항공기 탑승 전 제시(발급일부터 6개월간 같은 출발국 재입국 가능)'
      ],
      days: '최소 대기 없음 (서류만 준비)',
      note: '최근 6개월 안에 광견병 고위험국(중국·필리핀·베트남·태국 등)에 있었던 개는 추가 요건이 있습니다. 고양이는 CDC 개 규정 적용 대상이 아니고 도착 주(州) 규정을 확인하세요.',
      src: 'https://www.cdc.gov/importation/dogs/dog-import-form-instructions.html',
      srcName: ' 미국 CDC'
    },
    {
      id: 'eu', label: 'EU (프랑스·독일 등)', who: '개·고양이·페럿',
      summary: '마이크로칩 → 광견병 접종 21일 → 항체검사(접종 30일 후) → 90일 대기',
      steps: [
        '마이크로칩(ISO) 이식',
        '광견병 예방접종(생후 12주 이상·칩 이식 후) — 1차 접종 21일 후부터 이동 가능',
        '1차 접종 30일 이상 지난 뒤 채혈 → 항체검사 0.5 IU/ml 이상',
        '채혈일부터 동물건강증명서 발급일까지 최소 90일 (2026-04-22 시행 EU 2026/131)',
        '건강증명서는 입국 10일 전 이내 발급 + 비상업 이동 신고서 첨부, 지정 입국 지점 통과'
      ],
      days: '채혈 후 90일 이상',
      note: '일부 EU 회원국은 개에게 Echinococcus 다포성 조충 치료(입국 24~120시간 전)를 요구합니다.',
      src: 'https://food.ec.europa.eu/animals/live-animal-movements/dogs-cats-and-ferrets/bringing-pet-eu-non-eu-country_en',
      srcName: 'EU 집행위원회'
    },
    {
      id: 'tw', label: '대만', who: '개·고양이',
      summary: '한국은 광견병 발생 지역 — 항체검사 + 수입검역 동의문서, 도착 후 7일 격리',
      steps: [
        '마이크로칩 + 광견병 예방접종(도착 1년 전~30일 전, 생후 90일 이상)',
        '항체검사 0.5 IU/ml 이상 — 도착 90일~1년 전 채혈',
        '수입검역 동의문서를 도착 20일 전까지 신청 (격리 면제: 180일~1년 전 채혈 + 120일 전 신청 또는 검사기관·수출국 검역기관 직접 통보)',
        '도착 후 지정 시설 7일 격리(면제 조건을 충족하면 면제)'
      ],
      days: '90일 이상 (격리 면제는 180일 전 채혈)',
      src: 'https://www.aphia.gov.tw/en/redirect_files.php?id=73930',
      srcName: '대만 동식물방역검역서(APHIA)'
    },
    {
      id: 'sg', label: '싱가포르', who: '개·고양이',
      summary: 'Schedule III(한국) — 항체검사 + 수입 허가 + 도착 후 AQC 30일 격리',
      steps: [
        '광견병 백신(생후 12주 이상) + 백신 28일 후 채혈한 항체검사 0.5 IU/ml 이상(수출 90일 전~12개월 내, WOAH 참조 연구소 등)',
        '코어 백신: 개 디스템퍼·아데노1·파보2 / 고양이 칼리시·헤르페스1·범백혈구감소증',
        '수입 허가(S$50, 90일 유효) + 도착 5일 전 검역 예약',
        '도착 후 AQC 최소 30일 격리 (2026-12-01부터 1일 S$36·에어컨 S$44, 창이→AQC 운송 S$75)'
      ],
      days: '90일 이상 + 30일 격리',
      note: '한국 농림축산검역본부는 국내 검사기관이 싱가포르 인정 검사기관이 아니라고 안내(2026-11-03)했습니다.',
      src: 'https://avs.nparks.gov.sg/pets/importing-exporting-a-pet/import/dogs-and-cats/',
      srcName: '싱가포르 AVS(NParks)'
    },
    {
      id: 'th', label: '태국', who: '개·고양이',
      summary: '수입 허가(7영업일 전) + 광견병·코어 백신(1차는 21일 전) — 항체검사 없음',
      steps: [
        '수입 허가 R.1/1 — 출발 7영업일 전까지 신청(최대 60일 전, 허가 유효 60일)',
        '광견병 백신(생후 12주 이상) + 개 디스템퍼·간염·파보·렙토스피라 / 고양이 범백혈구감소증',
        '1차·단절 접종은 출발 21일 전까지 완료(부스터는 대기 없음)',
        '렙토스피라 백신이 없으면 출발 30일 내 음성 검사 결과 필요'
      ],
      days: '최소 21일(백신) + 허가 7영업일',
      src: 'http://aqs-suvarn-dld.go.th/wp/en/import-en/importation-of-pet-dog-and-cat/cargo/',
      srcName: '태국 축산개발국(DLD) 수완나품 검역소'
    },
    {
      id: 'vn', label: '베트남', who: '개·고양이 (동반 2마리까지)',
      summary: '사전 허가 없음 — 도착 공항 검역소에 현장 신고, 항체검사·격리 없음',
      steps: [
        '여행자 동반 2마리까지 사전 등록·수입 허가 없이 입국장 동물검역소에 신고 (Circular 01/2026, 2026-01-01 시행)',
        '수출국 정부 검역증명서(한국 농림축산검역본부) 지참',
        '항체검사 요구 없음 — 임상검사 후 1영업일 내 수입 검역증명서(15a) 발급',
        '3마리 이상·동반 없는 운송은 사전 검역 등록 필요'
      ],
      days: '최소 대기 없음 (검역증명서 발급)',
      src: 'http://qia.go.kr/animal/prevent/listwebQiaCom.do?type=95_dogcatexp',
      srcName: '농림축산검역본부 수출국가별 검역 안내'
    },
    {
      id: 'au', label: '호주', who: '개·고양이',
      summary: 'Group 3(한국) — RNATT 180일 + BICON 수입 허가 + 멜버른 10~30일 격리',
      steps: [
        'RNATT 항체검사: 1차 접종 3~4주 후 채혈, 결과 유효 12개월',
        '채혈 후 180일 이상 호주가 승인한 국가에서 연속 체류',
        'BICON 수입 허가(보통 20~40영업일, 최대 123영업일)',
        '멜버른 Mickleham 시설 최소 10일(신원 확인 시) 또는 30일 격리',
        '한국·미국 출발 개는 개 인플루엔자(CIV) 백신 완료'
      ],
      days: '180일 이상 (RNATT 기준)',
      note: '호주는 여객기 기내·위탁 수하물로 반려동물을 태울 수 없어 화물(manifest cargo)로 운송해야 합니다.',
      src: 'https://www.agriculture.gov.au/biosecurity-trade/cats-dogs/rabies-neutralising-antibody',
      srcName: '호주 농림수산부(DAFF)'
    },
    {
      id: 'kr', label: '한국 귀국 (반입)', who: '개·고양이',
      summary: '수출국 정부 검역증명서 + 마이크로칩 + 광견병 항체가(도착 전 24개월 내 채혈)',
      steps: [
        '수출국 정부기관이 증명한 검역증명서(EU 회원국은 EU PET PASSPORT로 대체 가능)',
        '검역증명서에 개체별 마이크로칩 이식번호 기재',
        '광견병 중화항체가 0.5 IU/ml 이상 — 채혈일이 국내 도착 전 24개월 이내',
        '개체별 출생연월일 기재 · 9마리 이하 사전 신고 없이 반입'
      ],
      days: '항체검사 결과 필요',
      note: '호주발 고양이(헨드라·니파바이러스 증명)와 말레이시아발 반려동물은 추가 증명이 필요합니다.',
      src: 'http://qia.go.kr/livestock/qua/livestock_outforeign_hygiene_inf.jsp',
      srcName: '농림축산검역본부 개·고양이 검역절차'
    }
  ];

  /* 한국 출국 검역(공통) — 농림축산검역본부 */
  var KOREA_EXPORT = {
    fee: 10000,
    text: '공항·항만 농림축산검역본부 사무실에 반려동물과 함께 방문해 검역증명서 발급 — 수수료 10,000원/건, 출국 10일 이내 발급된 예방접종 및 건강증명서 지참'
  };

  var DEFAULTS = { airline: 'koreanair', route: 'jp', species: 'dog', weight: 6.2, cageType: 'soft', w: 30, d: 42, h: 22, dest: 'jp' };

  var PRESETS = [
    { id: 'maltese-tokyo', label: '말티즈 6.2kg · 소프트 · 인천→도쿄', airline: 'koreanair', route: 'jp', species: 'dog', weight: 6.2, cageType: 'soft', w: 30, d: 42, h: 22, dest: 'jp' },
    { id: 'bichon-fukuoka', label: '비숑 9.0kg · 소프트 · 인천→후쿠오카 (에어서울)', airline: 'airseoul', route: 'jp', species: 'dog', weight: 9.0, cageType: 'soft', w: 32, d: 44, h: 24, dest: 'jp' },
    { id: 'poodle-bangkok', label: '푸들 8.3kg · 하드 · 인천→방콕', airline: 'jejuair', route: 'sea', species: 'dog', weight: 8.3, cageType: 'hard', w: 33, d: 44, h: 22, dest: 'th' },
    { id: 'cat-gimpo-jeju', label: '고양이 5.4kg · 소프트 · 김포→제주', airline: 'trinity', route: 'dom', species: 'cat', weight: 5.4, cageType: 'soft', w: 32, d: 40, h: 25, dest: 'kr' },
    { id: 'corgi-la', label: '코기 14kg · 하드 · 인천→LA (위탁)', airline: 'koreanair', route: 'long', species: 'dog', weight: 14, cageType: 'hard', w: 55, d: 75, h: 60, dest: 'us' },
    { id: 'retriever-sydney', label: '리트리버 34kg · 하드 · 인천→시드니 (위탁)', airline: 'koreanair', route: 'long', species: 'dog', weight: 34, cageType: 'hard', w: 70, d: 100, h: 80, dest: 'au' }
  ];

  function byId(list, id, fallbackIndex) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[fallbackIndex || 0];
  }
  function airlineById(id) { return byId(AIRLINES, id, 0); }
  function routeById(id) { return byId(ROUTES, id, 0); }
  function speciesById(id) { return byId(SPECIES, id, 0); }
  function destById(id) { return byId(DESTINATIONS, id, 0); }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function num(n) {
    var v = Math.round(Number(n) * 10) / 10;
    return String(v);
  }
  function kg(n) { return num(n) + 'kg'; }
  function cm(n) { return num(n) + 'cm'; }
  function won(n) {
    if (n === null || n === undefined || !isFinite(Number(n))) return '';
    return String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function feeText(n) { return (n === null || n === undefined) ? '—' : won(n) + '원'; }

  function routeLabel(route) { return route ? route.label : ''; }
  function speciesLabel(sp) { return sp ? sp.label : ''; }

  /* ---------- 케이지 규격 확인 ---------- */
  function readDims(input) {
    var w = Number(input.w), d = Number(input.d), h = Number(input.h);
    var hasW = isFinite(w) && input.w !== '' && input.w !== null && input.w !== undefined && w > 0;
    var hasD = isFinite(d) && input.d !== '' && input.d !== null && input.d !== undefined && d > 0;
    var hasH = isFinite(h) && input.h !== '' && input.h !== null && input.h !== undefined && h > 0;
    return {
      w: hasW ? w : null, d: hasD ? d : null, h: hasH ? h : null,
      hasW: hasW, hasD: hasD, hasH: hasH,
      hasAll: hasW && hasD && hasH, any: hasW || hasD || hasH,
      sum: (hasW && hasD && hasH) ? Math.round((w + d + h) * 10) / 10 : null
    };
  }

  /* 기내 케이지 판정 — 위반 목록(문자열)을 돌려줍니다 */
  function cageViolations(airline, cageType, dims) {
    var out = [];
    var c = airline.cage;
    if (!dims.any) return out;
    var wLim = (cageType === 'soft') ? c.softW : c.hardW;
    var hLim = (cageType === 'soft') ? c.softH : c.hardH;
    if (dims.hasW && wLim !== null && dims.w > wLim) out.push('가로 ' + cm(dims.w) + ' > ' + cm(wLim));
    if (dims.hasD && c.d !== null && dims.d > c.d) out.push('세로 ' + cm(dims.d) + ' > ' + cm(c.d));
    if (dims.hasH && hLim !== null && dims.h > hLim) out.push('높이 ' + cm(dims.h) + ' > ' + cm(hLim));
    if (dims.hasAll && c.sum !== null && (airline.strict ? dims.sum >= c.sum : dims.sum > c.sum)) {
      out.push('세 변 합 ' + cm(dims.sum) + ' ' + (airline.strict ? '≥ ' : '> ') + cm(c.sum));
    }
    return out;
  }

  function cargoAvailable(airline, route) {
    var cg = airline.cargo;
    if (!cg || !cg.ok) return false;
    if (cg.scope === 'domestic' && route.id !== 'dom') return false;
    return true;
  }

  function cargoViolations(airline, weight, dims) {
    var out = [];
    var cg = airline.cargo;
    if (weight > cg.maxKg) out.push('합산 ' + kg(weight) + ' > 위탁 ' + kg(cg.maxKg));
    if (dims.hasAll && cg.sum && dims.sum > cg.sum) out.push('세 변 합 ' + cm(dims.sum) + ' > ' + cm(cg.sum));
    if (dims.hasH && cg.h && dims.h > cg.h) out.push('높이 ' + cm(dims.h) + ' > ' + cm(cg.h));
    return out;
  }

  /* 위탁 요금: 32kg 이하 / 33~45kg 구간 */
  function cargoFeeFor(airline, route, weight) {
    var cf = airline.cargoFees;
    if (!cf) return null;
    if (cf.mode === 'double') {
      var base = airline.fees[route.id];
      if (base === null || base === undefined) return null;
      return weight > 32 ? base * 2 : base;
    }
    if (cf.mode === 'table') {
      var tier = weight > 32 ? cf.kg45 : cf.kg32;
      var v = tier ? tier[route.id] : null;
      return (v === null || v === undefined) ? null : v;
    }
    return null;
  }

  /* ---------- 항공사 1곳 판정 ---------- */
  function judgeAirline(airline, ctx) {
    var route = ctx.route, species = ctx.species, weight = ctx.weight;
    var dims = ctx.dims, cageType = ctx.cageType;
    var limit = airline.cabinKg;
    var fee = airline.fees[route.id];
    var res = { id: airline.id, name: airline.name, status: 'no', fee: null, feeKind: 'cabin', reason: '', badge: '' };

    /* 종류 제한 (국제선) */
    if (route.id !== 'dom' && airline.speciesIntl.indexOf(species.id) < 0) {
      res.status = 'species';
      res.reason = airline.name + ' 국제선은 ' + species.label.replace(/\s*\(.*\)/, '') + ' 동반이 안 됩니다(개·고양이만)';
      res.badge = '동반 동물 제한';
      return res;
    }
    /* 그 노선의 안내·요금이 없음 */
    if (fee === null || fee === undefined) {
      res.status = 'noroute';
      res.reason = route.label + ' 노선은 ' + airline.name + ' 반려동물 운송 안내(요금표)에 없습니다' + (route.id === 'dom' ? ' — 국내선 미운항' : ' — 운항 노선·요금표 확인');
      res.badge = '노선 확인 필요';
      return res;
    }

    var weightOk = airline.strict ? (weight < limit) : (weight <= limit);
    var viol = cageViolations(airline, cageType, dims);
    res.weightOk = weightOk;
    res.violations = viol;
    res.fee = fee;
    res.margin = Math.round((limit - weight) * 10) / 10;

    if (weightOk && viol.length === 0) {
      res.status = (res.margin <= 0.5) ? 'warn' : 'ok';
      res.badge = '기내 동반 가능';
      res.reason = '';
      return res;
    }

    /* 기내 불가 → 화물칸 위탁 확인 */
    var cargoPossible = cargoAvailable(airline, route);
    if (cargoPossible) {
      var cv = cargoViolations(airline, weight, dims);
      if (cv.length === 0) {
        var cf = cargoFeeFor(airline, route, weight);
        res.status = 'cargo';
        res.fee = cf;
        res.feeKind = 'cargo';
        res.cargoFeeNull = (cf === null);
        res.cargoTier = weight > 32 ? '33~45kg' : '32kg 이하';
        res.badge = '기내 불가 · 화물칸 위탁 가능';
        var why = [];
        if (!weightOk) why.push('합산 ' + kg(weight) + ' ' + (airline.strict ? '≥' : '>') + ' 기내 ' + kg(limit));
        if (viol.length) why.push('케이지 규격 초과(' + viol.join(', ') + ')');
        res.reason = why.join(' · ');
        return res;
      }
      res.cargoViol = cv;
    }

    res.status = 'no';
    res.badge = '운송 불가';
    var why2 = [];
    if (!weightOk) why2.push('합산 ' + kg(weight) + ' ' + (airline.strict ? '≥' : '>') + ' 기내 ' + kg(limit));
    if (viol.length) why2.push('케이지 규격 초과(' + viol.join(', ') + ')');
    if (cargoPossible && res.cargoViol && res.cargoViol.length) why2.push('위탁도 불가(' + res.cargoViol.join(', ') + ')');
    else if (!cargoPossible) why2.push('이 항공사는 화물칸 위탁 불가');
    res.reason = why2.join(' · ');
    return res;
  }

  function invalidResult(msg) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '항공사·노선·무게를 확인하세요',
      desc: '합산 무게는 0.1~60kg 사이로 입력하세요. 케이지 가로·세로·높이는 비워 두면 무게만으로 판정합니다.',
      numbers: [], rows: [], compare: [], src: '', srcName: '', foot: '', dest: null
    };
  }

  function rowOf(r, name) {
    for (var i = 0; i < (r.rows || []).length; i++) if (r.rows[i].name === name) return r.rows[i];
    return null;
  }

  var STATUS_ORDER = { ok: 0, warn: 1, cargo: 2, species: 3, noroute: 4, no: 5 };

  function evaluate(input) {
    var raw = input || {};
    var airline = airlineById(raw.airline);
    var route = routeById(raw.route);
    var species = speciesById(raw.species);
    var cageType = (raw.cageType === 'soft') ? 'soft' : 'hard';
    var dest = destById(raw.dest);
    var weight = Number(raw.weight);
    if (!isFinite(weight) || weight <= 0 || weight > 60) return invalidResult('합산 무게는 0.1~60kg 사이로 입력하세요');
    var dims = readDims(raw);

    var ctx = { route: route, species: species, weight: weight, dims: dims, cageType: cageType };
    var j = judgeAirline(airline, ctx);
    var cmp = [];
    for (var i = 0; i < AIRLINES.length; i++) {
      var jj = judgeAirline(AIRLINES[i], ctx);
      cmp.push(jj);
    }
    cmp.sort(function (a, b) {
      var sa = STATUS_ORDER[a.status], sb = STATUS_ORDER[b.status];
      if (sa !== sb) return sa - sb;
      return 0;
    });

    var allIntl = route.id !== 'dom';
    var fee = j.fee;
    var isCargo = j.feeKind === 'cargo';
    var feeKnown = fee !== null && fee !== undefined;
    var strictWord = airline.strict ? ' 미만' : ' 이하';

    /* ---------- 배지·헤드라인 ---------- */
    var tone, badge, headline, desc;
    var badgePrefix = airline.name + ' · ';

    if (j.status === 'ok' || j.status === 'warn') {
      tone = (j.status === 'warn') ? 'warn' : 'ok';
      badge = badgePrefix + '기내 동반 가능' + (j.status === 'warn' ? ' (무게 여유 ' + kg(j.margin) + ')' : '');
      headline = '합산 ' + kg(weight) + ' (한도 ' + kg(airline.cabinKg) + strictWord + ' · 여유 ' + kg(j.margin) + ') — 기내 동반 가능 · 편도 ' + feeText(fee) + ' (왕복 ' + feeText(fee * 2) + ')';
      desc = airline.name + ' 공식 반려동물 운송 안내(' + (airline.checked || UPDATED) + ' 확인) 기준입니다.';
    } else if (j.status === 'cargo') {
      tone = 'warn';
      badge = badgePrefix + '기내 불가 · 화물칸 위탁 가능';
      headline = j.reason + ' — 위탁 ' + airline.cargo.maxKg + 'kg 이하 가능 · 편도 ' + (j.cargoFeeNull ? '요금 예약센터 확인' : feeText(fee));
      desc = airline.name + ' 화물칸 위탁 기준(' + (airline.checked || UPDATED) + ' 확인)입니다. 위탁은 ' + j.cargoTier + ' 구간 요금입니다.';
    } else if (j.status === 'species') {
      tone = 'info';
      badge = badgePrefix + '동반 동물 제한';
      headline = j.reason;
      desc = '국내선이면 동반할 수 있습니다. 다른 항공사는 국제선 새 동반이 가능한 곳이 있습니다 — 아래 비교표를 확인하세요.';
    } else if (j.status === 'noroute') {
      tone = 'info';
      badge = badgePrefix + '노선 확인 필요';
      headline = j.reason;
      desc = '항공사 노선과 반려동물 요금표를 다시 확인하세요. 아래 비교표에서 이 노선을 운항하는 항공사를 볼 수 있습니다.';
    } else {
      tone = 'need';
      badge = badgePrefix + '운송 불가';
      headline = j.reason;
      desc = '다른 항공사를 골라 보세요 — 아래 항공사별 비교에서 내 조건에 맞는 항공사를 찾을 수 있습니다.';
    }

    /* ---------- 숫자 2×2 ---------- */
    var margin = j.margin;
    var weightEm;
    if (j.status === 'species' || j.status === 'noroute') weightEm = '한도 ' + kg(airline.cabinKg) + strictWord;
    else if (j.weightOk) weightEm = '한도 ' + kg(airline.cabinKg) + strictWord + ' · 여유 ' + kg(margin);
    else weightEm = '한도보다 ' + kg(Math.round((weight - airline.cabinKg) * 10) / 10) + ' 초과';

    var hLim = (cageType === 'soft') ? airline.cage.softH : airline.cage.hardH;
    var sumEm = airline.cage.sum ? ('한도 ' + cm(airline.cage.sum) + (airline.strict ? ' 미만' : ' 이하')) : '항공사 세 변 합 기준 없음';

    var feeEm;
    if (j.status === 'cargo') feeEm = j.cargoFeeNull ? '위탁 · 예약센터 확인' : ('위탁(' + j.cargoTier + ') · 왕복 ' + feeText(fee * 2));
    else if (!feeKnown) feeEm = '노선 요금 없음';
    else feeEm = '왕복 ' + feeText(fee * 2);

    var numbers = [
      { label: '합산 무게', strong: kg(weight), em: weightEm },
      { label: '케이지 세 변 합', strong: dims.hasAll ? cm(dims.sum) : '미입력', em: sumEm },
      { label: '케이지 높이 (' + (cageType === 'soft' ? '소프트' : '하드') + ')', strong: dims.hasH ? cm(dims.h) : '미입력', em: hLim ? ('한도 ' + cm(hLim)) : '항공사 미표기' },
      { label: isCargo ? '위탁 요금 (편도 1마리)' : '기내 요금 (편도 1마리)', strong: feeKnown ? feeText(fee) : (j.cargoFeeNull ? '확인 필요' : '—'), em: feeEm }
    ];

    /* ---------- 행 목록 ---------- */
    var rows = [];
    function pushRow(name, strong, em) { rows.push({ name: name, strong: strong, em: em || '' }); }

    pushRow('기내 동반 한도', kg(airline.cabinKg) + (airline.strict ? ' 미만' : ' 이하'), '반려동물 + 케이지(패드·담요 포함) 합산 무게 · 최소 생후 8주');

    var cageTxt = airline.cageText;
    pushRow('케이지 규격', cageTxt, '좌석 앞(아래)에 들어가야 합니다' + (dims.any ? '' : ' · 케이지 크기는 비워 두어 무게만으로 판정'));

    var cargoTxt, cargoEm = '';
    if (!airline.cargo || !airline.cargo.ok) {
      cargoTxt = '불가 — 기내 반입만 가능';
    } else {
      cargoTxt = airline.cargo.maxKg + 'kg 이하' + (airline.cargo.sum ? ' · 세 변 합 ' + airline.cargo.sum + 'cm · 높이 ' + airline.cargo.h + 'cm' : '') + ' · 생후 ' + airline.cargo.ageWeeks + '주 이상';
      if (airline.cargo.scope === 'domestic') cargoEm = '국내선만 위탁 가능 (국제선 위탁 불가)';
      else if (airline.cargo.scope === 'b777') cargoEm = 'B777 운항편만 위탁 가능 · 단두종 위탁 불가';
      else cargoEm = '단두종·맹견은 위탁 불가(기내 조건 충족 시 기내만)';
    }
    pushRow('화물칸 위탁', cargoTxt, cargoEm);

    pushRow('신청 마감', airline.apply);
    pushRow('동반 마릿수·좌석', '성인 1인 ' + airline.perPax + '마리' + (airline.perFlight ? ' · 편당 기내 ' + airline.perFlight + '마리' : ''), airline.seat);

    if (allIntl) {
      pushRow('준비 서류', '운송 서약서 · 검역증명서 · 광견병 및 예방접종 증명서', '서약서는 공항 카운터에서 작성 · 국가별 추가 서류 확인');
      pushRow('한국 출국 검역', '검역증명서 수수료 10,000원/건', KOREA_EXPORT.text);
    } else {
      pushRow('준비 서류', '반려동물 운송 서약서', '국내선은 검역증명서 불필요 · 공항 카운터에서 작성');
    }

    if (allIntl) {
      pushRow('목적지 검역 (' + dest.label + ')', dest.summary, '대상: ' + dest.who);
      pushRow('검역 최소 준비', dest.days, dest.note || '출발 전 목적지 공식 기관 안내를 다시 확인하세요');
    } else {
      pushRow('목적지 검역', '국내선 — 출국 검역 없음', '제주행 애완조류 반입신고 예외를 제외하면 검역 절차가 없습니다');
    }

    /* 내 조건 다른 항공사 요약 (지금 고른 항공사는 제외) */
    var okNames = [], cargoNames = [];
    for (var c = 0; c < cmp.length; c++) {
      var x = cmp[c];
      if (x.id === airline.id) continue;
      if (x.status === 'ok' || x.status === 'warn') okNames.push(x.name + ' ' + feeText(x.fee));
      else if (x.status === 'cargo') cargoNames.push(x.name + ' ' + (x.cargoFeeNull ? '요금 확인' : feeText(x.fee)));
    }
    var cmpTxt = [];
    cmpTxt.push(okNames.length ? ('기내 가능 ' + okNames.length + '곳 — ' + okNames.join(' · ')) : '다른 항공사 기내 가능 0곳');
    if (cargoNames.length) cmpTxt.push('위탁 가능 ' + cargoNames.length + '곳 — ' + cargoNames.join(' · '));
    pushRow('내 조건 다른 항공사', cmpTxt.join(' / '), '같은 무게·케이지·노선으로 나머지 7개 항공사를 비교한 결과');

    pushRow('주의', airline.note, '');

    var srcName = airline.name + ' 공식 반려동물 운송 안내';
    if (j.status === 'species' || j.status === 'noroute') srcName = airline.name + ' 공식 안내';
    var foot = '기준일 ' + UPDATED + ' · 항공사 공식 홈페이지의 반려동물 운송 안내에 적힌 값만 옮겼습니다. 항공기 기종·좌석·당일 탑재 마릿수와 목적지 국가 검역 규정에 따라 운송이 거절될 수 있으니 예약 전 항공사 운송 확약과 공식 기관 안내를 다시 확인하세요. 이 계산기는 참고용입니다.';

    return {
      valid: true, status: j.status, tone: tone, badge: badge, headline: headline, desc: desc,
      numbers: numbers, rows: rows, compare: cmp,
      airline: airline, route: route, species: species, cageType: cageType, weight: weight, dims: dims,
      destination: dest, allIntl: allIntl, judge: j,
      src: airline.src, srcName: srcName, foot: foot
    };
  }

  function compareRowHTML(x, route) {
    var tone = 'info', label = x.badge;
    if (x.status === 'ok') { tone = 'ok'; label = '기내 동반 가능'; }
    else if (x.status === 'warn') { tone = 'warn'; label = '기내 가능 · 여유 적음'; }
    else if (x.status === 'cargo') { tone = 'warn'; label = '기내 불가 · 위탁 가능'; }
    else if (x.status === 'no') { tone = 'need'; label = '운송 불가'; }
    else label = x.badge;
    var feeCell = '—';
    if (x.status === 'ok' || x.status === 'warn') feeCell = feeText(x.fee);
    else if (x.status === 'cargo') feeCell = x.cargoFeeNull ? '요금 확인' : feeText(x.fee) + ' (위탁)';
    var mark = '<span class="pfc__pill pfc__pill--' + tone + '">' + esc(label) + '</span>';
    return '<tr><th scope="row">' + esc(x.name) +
      '</th><td>' + mark + '</td><td class="pfc__num">' + esc(feeCell) + '</td></tr>';
  }

  function compareHTML(r) {
    if (!r || !r.valid) return '';
    var html = '';
    for (var i = 0; i < r.compare.length; i++) html += compareRowHTML(r.compare[i], r.route);
    return html;
  }

  function resultHTML(r) {
    if (!r) return '';
    if (!r.valid) {
      return '<div class="pfc__top pfc__top--need"><span class="pfc__badge pfc__badge--need">' + esc(r.badge) + '</span>' +
        '<p class="pfc__headline">' + esc(r.headline) + '</p><p class="pfc__desc">' + esc(r.desc) + '</p></div>';
    }
    var tone = r.tone;
    var html = '<div class="pfc__top pfc__top--' + tone + '">' +
      '<span class="pfc__badge pfc__badge--' + tone + '">' + esc(r.badge) + '</span>' +
      '<p class="pfc__headline">' + esc(r.headline) + '</p>' +
      '<p class="pfc__desc">' + esc(r.desc) + '</p>';
    html += '<ul class="pfc__numbers">';
    for (var i = 0; i < r.numbers.length; i++) {
      var n = r.numbers[i];
      html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
    }
    html += '</ul><ul class="pfc__rows">';
    for (var j = 0; j < r.rows.length; j++) {
      var row = r.rows[j];
      html += '<li><span class="pfc__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
    }
    html += '</ul>';
    if (r.src) {
      html += '<p class="pfc__src">출처: <a href="' + esc(r.src) + '" target="_blank" rel="noopener">' + esc(r.srcName) + '</a>';
      if (r.allIntl && r.destination) html += ' · <a href="' + esc(r.destination.src) + '" target="_blank" rel="noopener">' + esc(r.destination.srcName) + '</a>';
      html += '</p>';
    }
    html += '<p class="pfc__foot">' + esc(r.foot) + '</p></div>';
    return html;
  }

  function summaryText(r) {
    if (!r) return '';
    if (!r.valid) return '[에어픽 반려동물 비행기 기내 동반 체크]\n' + r.headline;
    var lines = [];
    lines.push('[에어픽 반려동물 비행기 기내 동반 체크]');
    lines.push(r.airline.name + ' · ' + r.route.label + ' · ' + r.species.label + ' · 합산 ' + kg(r.weight) + ' · ' + (r.cageType === 'soft' ? '소프트' : '하드') + ' 케이지' + (r.dims.hasAll ? ' ' + cm(r.dims.w) + '×' + cm(r.dims.d) + '×' + cm(r.dims.h) : ''));
    lines.push('판정: ' + r.badge);
    lines.push(r.headline);
    for (var i = 0; i < r.numbers.length; i++) lines.push('- ' + r.numbers[i].label + ': ' + r.numbers[i].strong + (r.numbers[i].em ? ' · ' + r.numbers[i].em : ''));
    for (var j = 0; j < r.rows.length; j++) lines.push('- ' + r.rows[j].name + ': ' + r.rows[j].strong);
    lines.push('기준일 ' + UPDATED + ' · 항공사 공식 반려동물 운송 안내 기준 참고 정보');
    return lines.join('\n');
  }

  /* 동적 비교표의 SVG/HTML 요약 문구 */
  function compareSummary(r) {
    if (!r || !r.valid) return '';
    var ok = 0, cargo = 0;
    for (var i = 0; i < r.compare.length; i++) {
      if (r.compare[i].status === 'ok' || r.compare[i].status === 'warn') ok++;
      else if (r.compare[i].status === 'cargo') cargo++;
    }
    var txt = '합산 ' + kg(r.weight) + ' · ' + (r.cageType === 'soft' ? '소프트' : '하드') + ' 케이지 · ' + r.route.label + ' 기준 — 기내 동반 가능 ' + ok + '곳';
    if (cargo) txt += ', 화물칸 위탁 가능 ' + cargo + '곳';
    return txt;
  }

  /* ================================================================ 화면 연결 */
  var uiState = {
    airline: DEFAULTS.airline, route: DEFAULTS.route, species: DEFAULTS.species,
    weight: DEFAULTS.weight, cageType: DEFAULTS.cageType, w: DEFAULTS.w, d: DEFAULTS.d, h: DEFAULTS.h, dest: DEFAULTS.dest
  };
  var lastResult = null;

  function el(id) { return document.getElementById(id); }
  function setStatus(msg) { var node = el('pfc-copy-status'); if (node) node.textContent = msg || ''; }

  function syncDom() {
    if (el('pfc-airline')) el('pfc-airline').value = uiState.airline;
    if (el('pfc-route')) el('pfc-route').value = uiState.route;
    if (el('pfc-species')) el('pfc-species').value = uiState.species;
    if (el('pfc-weight')) el('pfc-weight').value = uiState.weight;
    if (el('pfc-cage-type')) el('pfc-cage-type').value = uiState.cageType;
    if (el('pfc-w')) el('pfc-w').value = uiState.w;
    if (el('pfc-d')) el('pfc-d').value = uiState.d;
    if (el('pfc-h')) el('pfc-h').value = uiState.h;
    if (el('pfc-dest')) el('pfc-dest').value = uiState.dest;
  }
  function readForm() {
    function v(id, fallback) { var n = el(id); return n ? n.value : fallback; }
    return {
      airline: v('pfc-airline', uiState.airline),
      route: v('pfc-route', uiState.route),
      species: v('pfc-species', uiState.species),
      weight: v('pfc-weight', uiState.weight),
      cageType: v('pfc-cage-type', uiState.cageType),
      w: v('pfc-w', uiState.w),
      d: v('pfc-d', uiState.d),
      h: v('pfc-h', uiState.h),
      dest: v('pfc-dest', uiState.dest)
    };
  }
  function update() {
    var raw = readForm();
    uiState.airline = raw.airline; uiState.route = raw.route; uiState.species = raw.species;
    uiState.weight = raw.weight; uiState.cageType = raw.cageType; uiState.w = raw.w;
    uiState.d = raw.d; uiState.h = raw.h; uiState.dest = raw.dest;
    var result = evaluate(raw);
    lastResult = result;
    var box = el('pfc-result');
    if (box) box.innerHTML = resultHTML(result);
    var body = el('pf-compare-body');
    if (body) body.innerHTML = compareHTML(result);
    var cs = el('pf-compare-summary');
    if (cs) cs.textContent = compareSummary(result);
  }
  function applyPreset(p) {
    if (!p) return;
    uiState.airline = p.airline; uiState.route = p.route; uiState.species = p.species;
    uiState.weight = p.weight; uiState.cageType = p.cageType; uiState.w = p.w; uiState.d = p.d; uiState.h = p.h; uiState.dest = p.dest;
    syncDom(); setStatus(''); update();
  }
  function resetAll() {
    for (var k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) uiState[k] = DEFAULTS[k];
    syncDom(); setStatus(''); update();
  }
  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) { setStatus(ok ? '반려동물 기내 동반 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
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
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '에어픽 반려동물 비행기 기내 동반 체크', text: text }, done);
    else copySummary();
  }
  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('pfc-form')) return;
    syncDom();
    ['pfc-airline', 'pfc-route', 'pfc-species', 'pfc-weight', 'pfc-cage-type', 'pfc-w', 'pfc-d', 'pfc-h', 'pfc-dest'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });
    var presets = el('pfc-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-pfc-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-pfc-preset')));
      });
    }
    var form = el('pfc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('pfc-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('pfc-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('pfc-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    update();
  }

  g.AirPickPetFlight = {
    UPDATED: UPDATED,
    ROUTES: ROUTES,
    SPECIES: SPECIES,
    CAGE_TYPES: CAGE_TYPES,
    AIRLINES: AIRLINES,
    DESTINATIONS: DESTINATIONS,
    KOREA_EXPORT: KOREA_EXPORT,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    airlineById: airlineById,
    routeById: routeById,
    speciesById: speciesById,
    destById: destById,
    presetById: presetById,
    readDims: readDims,
    cageViolations: cageViolations,
    cargoAvailable: cargoAvailable,
    cargoFeeFor: cargoFeeFor,
    judgeAirline: judgeAirline,
    esc: esc,
    num: num,
    won: won,
    feeText: feeText,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML,
    compareHTML: compareHTML,
    compareSummary: compareSummary,
    rowOf: rowOf
  };
  g.PetFlightUI = {
    init: init, render: update, state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
