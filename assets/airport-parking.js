/* =========================================================================
   이륙보드 · 전국 공항 주차요금 계산기 (AirportParking)
   -------------------------------------------------------------------------
   · 순수 로직(AirPickAirportParking)과 화면 연결(AirportParkingUI)을 나눠 둡니다.
     상수·요금표·계산은 tests/airport-parking.test.js 에서 검증합니다.
   · 공식 요금표 (2026-12-30 확인)
       - 인천국제공항공사 「주차요금」 (https://www.airport.kr/ap_ko/969/subview.do)
           단기: 최초 10분 무료 · 기본 30분 1,200원 · 추가 15분 600원 · 24시간 최대 24,000원 (승용차 전용, 높이 2.1m 이하)
           장기(제1 여객터미널 주차타워 포함)·예약: 최초 10분 무료 · 시간당 1,000원 · 24시간 최대 9,000원
           장기 대형(승합·화물 중대형, 약관 별표1): 기본 30분 1,200원 · 추가 30분 1,200원 · 24시간 최대 12,000원
           예약주차장: 실제 입·출차 기준 정산 · 예약보증금 10,000원 · 카드 전용 · 2.8m 이상 대형차 이용 불가(T2 3.8m 이상)
           감면: 경차 50% · 장애인/유공자 50% · 다자녀 50%(사전등록) · 저공해 1·2종 50% · 저공해 3종 20% (중복 불가)
       - 한국공항공사 공항별 「주차요금」
           김포: 국내선·국제선 지하·국제선 주차빌딩 소형 30분 1,000원 + 15분 500원,
                 월~목 24시간 20,000원 / 금~일·법정공휴일 30,000원 · 대형 40,000원
                 화물청사 소형 월~목 6시간 12,000원 / 금~일·공휴일 9시간 18,000원 · 대형 40,000원
           김해: P1·P2 소형 30분 900원 + 10분 300원, 월~목 10,000원 / 금~일·공휴일 15,000원
                 P3 소형 월~목 7,000원 / 금~일·공휴일 10,000원 (무료 20분) · 김해는 2026-01-01 예약주차제 종료
           제주: P1·국내화물 소형 30분 600원 + 10분 200원, 월~목 10,000원 / 금~일·공휴일 15,000원
                 P2 장기(2025-09-01부터 10% 할인) 소형 월~목 9,000원 / 금~일·공휴일 13,500원
           청주: 제1·2 소형 24시간 10,000원(10시간 이후) · 제3·4 소형 6,000원(6시간 이후) · 요일 무관
                 제5주차장은 대형 전용 10,000원 · 제1·2주차장은 2025-04-18부터 대형차 입차 금지
           대구: 여객주차장 소형 30분 미만 800원 + 15분 400원, 월~목 13,000원 / 금~일·공휴일 15,000원
                 대형 30분 미만 1,100원 + 10분 400원, 24시간 14,000원(요일 무관) · 예약·주차대행 없음
       - 공식 주차대행(발렛): 인천 T1·T2 20,000원(경차·장애인·국가유공자 10,000원) + 주차요금 별도(예약 필수),
         김포 투루발렛(하이파킹) 운영사 안내 20,000원(공항 홈페이지 금액 미표기), 김해 아마노코리아 20,000원/회 + 주차요금 별도(할인 미적용),
         청주 아마노코리아 20,000원/회 · 제주·대구는 공식 주차대행 없음
   · 요금은 입차 시각부터 24시간 단위로 끊고, 그 24시간이 시작한 요일(월~목 / 금~일·법정공휴일)의
     24시간 상한을 적용합니다. 법정공휴일은 2027년 관공서 공휴일·대체공휴일(우주항공청 월력요항) 기준입니다.
   · 입력값은 이 브라우저(localStorage airpick.parkingcalc.v1)에만 저장합니다. 서버로 보내지 않습니다.
     기존 travel.html 주차비 계산기(parking.js)는 저장 키가 없고, 이 페이지의 새 키와 분리되어 있습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-30';
  var KEY = 'airpick.parkingcalc.v1';
  var VERSION = 1;
  var MAX_MINUTES = 30 * 1440; /* 예약주차 최대 30일과 같은 상한 */

  var DEFAULTS = {
    airport: 'ICN',
    terminal: 'T1',
    lotId: 'ICN:T1:long',
    size: 'small',
    entry: '2026-12-31T10:00',
    exit: '2027-01-03T18:00',
    discount: 'none'
  };

  var AIRPORTS = [
    { id: 'ICN', label: '인천국제공항', short: '인천', terminals: [{ id: 'T1', label: '제1여객터미널 (T1)' }, { id: 'T2', label: '제2여객터미널 (T2)' }], note: 'T1·T2 단기·장기·예약주차장' },
    { id: 'GMP', label: '김포국제공항', short: '김포', terminals: [], note: '국내선 1·2 · 국제선 · 화물청사 · 예약존' },
    { id: 'PUS', label: '김해국제공항', short: '김해', terminals: [], note: 'P1·P2 · P3 (예약주차제 종료)' },
    { id: 'CJU', label: '제주국제공항', short: '제주', terminals: [], note: 'P1 · P2 장기(10% 할인)' },
    { id: 'CJJ', label: '청주국제공항', short: '청주', terminals: [], note: '제1·2 · 제3·4 · 제5(대형)' },
    { id: 'TAE', label: '대구국제공항', short: '대구', terminals: [], note: '여객주차장 (예약·대행 없음)' }
  ];

  /* fee = { baseMinutes, baseFee, stepMinutes, stepFee, capWeekday, capWeekend }
     capWeekday: 월~목 24시간 상한, capWeekend: 금~일·법정공휴일 24시간 상한 */
  var LOTS = [
    /* ------------------------------------------------------------ 인천 T1 */
    {
      id: 'ICN:T1:short', airport: 'ICN', terminal: 'T1', kind: '단기', label: '인천 T1 단기주차장', short: 'T1 단기',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 1200, stepMinutes: 15, stepFee: 600, capWeekday: 24000, capWeekend: 24000 },
      large: null,
      note: '터미널 바로 앞이지만 가장 비쌉니다. 승용차 전용(높이 2.1m 이하)이고 1일 이상은 장기주차장이 훨씬 저렴합니다.'
    },
    {
      id: 'ICN:T1:long', airport: 'ICN', terminal: 'T1', kind: '장기', label: '인천 T1 장기주차장 (제1 여객터미널 주차타워 포함)', short: 'T1 장기',
      freeMinutes: 10,
      small: { baseMinutes: 0, baseFee: 0, stepMinutes: 60, stepFee: 1000, capWeekday: 9000, capWeekend: 9000 },
      large: { baseMinutes: 30, baseFee: 1200, stepMinutes: 30, stepFee: 1200, capWeekday: 12000, capWeekend: 12000 },
      note: '공항 01번 무료 셔틀로 터미널로 이동합니다. 1시간 단위 올림 계산이고 24시간마다 9,000원이 상한입니다. 대형(승합·화물 중대형)은 약관 별표1 기준(30분 1,200원·1일 12,000원)이며 일반 요금안내표에는 대형이 “-”로 표시되어 현장 확인이 필요합니다.'
    },
    {
      id: 'ICN:T1:reserve', airport: 'ICN', terminal: 'T1', kind: '예약', label: '인천 T1 예약주차장 (P5)', short: 'T1 예약',
      freeMinutes: 10,
      small: { baseMinutes: 0, baseFee: 0, stepMinutes: 60, stepFee: 1000, capWeekday: 9000, capWeekend: 9000 },
      large: null, reserved: true,
      note: '제1여객터미널 P5 예약주차장입니다. 요금은 장기주차장과 같고 실제 입·출차 시간으로 부과됩니다. 예약보증금 10,000원(정상 출차 후 카드 승인 취소)·카드 전용·00시~05시 셔틀 미운행(터미널까지 도보 약 30분). 2026-10-21 개정 약관은 2026-12-01 시행 예정으로 입차 48시간 전 마감·최소 72시간(3일분 27,000원)을 안내하지만 예약 홈페이지 이용안내에는 아직 4시간 전·최소 1일로 적혀 있어 예약 화면에서 확인하세요.'
    },
    /* ------------------------------------------------------------ 인천 T2 */
    {
      id: 'ICN:T2:short', airport: 'ICN', terminal: 'T2', kind: '단기', label: '인천 T2 단기주차장', short: 'T2 단기',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 1200, stepMinutes: 15, stepFee: 600, capWeekday: 24000, capWeekend: 24000 },
      large: null,
      note: '제2여객터미널 바로 앞입니다. 승용차 전용(높이 2.1m 이하)이고 1일 이상은 장기주차장이 저렴합니다.'
    },
    {
      id: 'ICN:T2:long', airport: 'ICN', terminal: 'T2', kind: '장기', label: '인천 T2 장기주차장', short: 'T2 장기',
      freeMinutes: 10,
      small: { baseMinutes: 0, baseFee: 0, stepMinutes: 60, stepFee: 1000, capWeekday: 9000, capWeekend: 9000 },
      large: { baseMinutes: 30, baseFee: 1200, stepMinutes: 30, stepFee: 1200, capWeekday: 12000, capWeekend: 12000 },
      note: '공항 02번 무료 셔틀로 터미널로 이동합니다. 1시간 단위 올림, 24시간마다 9,000원 상한. 대형은 약관 별표1 기준(30분 1,200원·1일 12,000원)이며 일반 요금안내표에는 “-”로 표시되어 현장 확인이 필요합니다.'
    },
    {
      id: 'ICN:T2:reserve', airport: 'ICN', terminal: 'T2', kind: '예약', label: '인천 T2 예약주차장', short: 'T2 예약',
      freeMinutes: 10,
      small: { baseMinutes: 0, baseFee: 0, stepMinutes: 60, stepFee: 1000, capWeekday: 9000, capWeekend: 9000 },
      large: null, reserved: true,
      note: '제2여객터미널 예약주차장입니다. 예약보증금 10,000원·카드 전용·실제 입·출차 기준 정산. 미니버스·화물차 등 대형차량은 이용할 수 없고 높이 3.8m 이상 차량은 입차할 수 없습니다. 2026-10-21 개정 약관(48시간 전 마감·최소 72시간)은 예약 화면에서 확인하세요.'
    },

    /* ------------------------------------------------------------ 김포 */
    {
      id: 'GMP:dom', airport: 'GMP', terminal: '', kind: '여객', label: '김포 국내선 제1·2주차장', short: '국내선 1·2',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 1000, stepMinutes: 15, stepFee: 500, capWeekday: 20000, capWeekend: 30000 },
      large: { baseMinutes: 30, baseFee: 1200, stepMinutes: 10, stepFee: 400, capWeekday: 40000, capWeekend: 40000 },
      note: '국내선 청사 앞 제1·2주차장입니다. 24시간 상한이 월~목 20,000원, 금~일·법정공휴일 30,000원으로 다릅니다.'
    },
    {
      id: 'GMP:intl', airport: 'GMP', terminal: '', kind: '여객', label: '김포 국제선 지하주차장·주차빌딩', short: '국제선',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 1000, stepMinutes: 15, stepFee: 500, capWeekday: 20000, capWeekend: 30000 },
      large: { baseMinutes: 30, baseFee: 1200, stepMinutes: 10, stepFee: 400, capWeekday: 40000, capWeekend: 40000 },
      note: '국제선 청사 지하주차장과 주차빌딩입니다. 요금은 국내선과 같고 공식 예약 대상은 아닙니다.'
    },
    {
      id: 'GMP:cargo', airport: 'GMP', terminal: '', kind: '화물청사', label: '김포 화물청사 주차장', short: '화물청사',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 1000, stepMinutes: 15, stepFee: 500, capWeekday: 12000, capWeekend: 18000 },
      large: { baseMinutes: 30, baseFee: 1200, stepMinutes: 10, stepFee: 400, capWeekday: 40000, capWeekend: 40000 },
      note: '월~목 6시간 12,000원·금~일·공휴일 9시간 18,000원 상한입니다. 여객터미널과 떨어져 있어 셔틀·이동 시간을 고려하세요.'
    },
    {
      id: 'GMP:reserve', airport: 'GMP', terminal: '', kind: '예약', label: '김포 국내선 제2주차장 주차타워 2·3층 예약존 (342면)', short: '예약존',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 1000, stepMinutes: 15, stepFee: 500, capWeekday: 20000, capWeekend: 30000 },
      large: null, reserved: true,
      note: '국내선 제2주차장 주차타워 2·3층 예약존(342면)입니다. 출차 예정일 기준 45일 전부터 2시간 이상 30일 이하로 예약하고 입차 예정 앞뒤 2시간 안에 입차해야 합니다. 예약보증금 10,000원. 국제선 주차장은 예약 대상이 아니며 높이 2.1m 이상·대형차는 예약할 수 없습니다.'
    },

    /* ------------------------------------------------------------ 김해 */
    {
      id: 'PUS:P1P2', airport: 'PUS', terminal: '', kind: '여객', label: '김해 P1·P2 여객주차장', short: 'P1·P2',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 900, stepMinutes: 10, stepFee: 300, capWeekday: 10000, capWeekend: 15000 },
      large: { baseMinutes: 30, baseFee: 1200, stepMinutes: 10, stepFee: 400, capWeekday: 9000, capWeekend: 13000 },
      note: '여객청사 바로 앞 주차장입니다. 2026-01-01부터 예약주차제가 끝나 P1·P2·P3 모두 선착순입니다. 대형 24시간 상한은 공식 요금표에 소형보다 낮게(9,000·13,000원) 적혀 있어 현장 확인이 필요합니다.'
    },
    {
      id: 'PUS:P3', airport: 'PUS', terminal: '', kind: '여객(화물)', label: '김해 P3 여객(화물)주차장', short: 'P3',
      freeMinutes: 20,
      small: { baseMinutes: 30, baseFee: 900, stepMinutes: 10, stepFee: 300, capWeekday: 7000, capWeekend: 10000 },
      large: { baseMinutes: 30, baseFee: 1200, stepMinutes: 10, stepFee: 400, capWeekday: 5000, capWeekend: 7000 },
      note: '국제화물청사 쪽 주차장으로 무료 순환버스(05:00~22:50, 약 10분 간격)를 이용합니다. 주말·성수기에는 일찍 만차될 수 있습니다. 대형 상한은 공식 요금표 값이 소형보다 낮아 현장 확인이 필요합니다.'
    },

    /* ------------------------------------------------------------ 제주 */
    {
      id: 'CJU:P1', airport: 'CJU', terminal: '', kind: '여객', label: '제주 P1 주차장 (국내화물주차장 포함)', short: 'P1',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 600, stepMinutes: 10, stepFee: 200, capWeekday: 10000, capWeekend: 15000 },
      large: { baseMinutes: 30, baseFee: 800, stepMinutes: 15, stepFee: 400, capWeekday: 16000, capWeekend: 24000 },
      note: '여객터미널 바로 앞(도보 1~3분)입니다. 예약주차와 공식 주차대행(발렛)은 운영하지 않습니다.'
    },
    {
      id: 'CJU:P2', airport: 'CJU', terminal: '', kind: '장기', label: '제주 P2 장기주차장 (1일 최대 10% 할인)', short: 'P2 장기',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 600, stepMinutes: 10, stepFee: 200, capWeekday: 9000, capWeekend: 13500 },
      large: { baseMinutes: 30, baseFee: 800, stepMinutes: 15, stepFee: 400, capWeekday: 14400, capWeekend: 21600 },
      note: '2025-09-01부터 24시간 상한이 10% 할인된 금액입니다(기존 20% 할인은 2025-08-31 종료). 터미널 서쪽 도보 약 5분 거리이고 예약제가 아닙니다.'
    },

    /* ------------------------------------------------------------ 청주 */
    {
      id: 'CJJ:P12', airport: 'CJJ', terminal: '', kind: '여객', label: '청주 제1·2주차장', short: '제1·2',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 500, stepMinutes: 30, stepFee: 500, capWeekday: 10000, capWeekend: 10000 },
      large: null,
      note: '여객청사와 가장 가깝고 10시간 이후 24시간까지 10,000원 정액입니다. 2025-04-18부터 대형차 입차가 금지되어 대형차는 제5주차장을 이용합니다. 요일 구분·사전예약·장기주차 할인은 없습니다.'
    },
    {
      id: 'CJJ:P34', airport: 'CJJ', terminal: '', kind: '여객', label: '청주 제3·4주차장', short: '제3·4',
      freeMinutes: 10,
      small: { baseMinutes: 30, baseFee: 500, stepMinutes: 30, stepFee: 500, capWeekday: 6000, capWeekend: 6000 },
      large: null,
      note: '6시간 이후 24시간까지 6,000원 정액입니다. 요일 구분이 없어 여러 날 주차할 때 제1·2주차장보다 하루 4,000원 쌉니다.'
    },
    {
      id: 'CJJ:P5', airport: 'CJJ', terminal: '', kind: '여객', label: '청주 제5주차장 (대형 전용)', short: '제5(대형)',
      freeMinutes: 10,
      small: null,
      large: { baseMinutes: 30, baseFee: 500, stepMinutes: 30, stepFee: 500, capWeekday: 10000, capWeekend: 10000 },
      note: '16인승 이상 승합차·총중량 3.5톤 초과 화물차 등 대형차 전용 주차장입니다. 10시간 이후 24시간까지 10,000원 정액입니다.'
    },

    /* ------------------------------------------------------------ 대구 */
    {
      id: 'TAE:pax', airport: 'TAE', terminal: '', kind: '여객', label: '대구 여객주차장', short: '여객',
      freeMinutes: 0,
      small: { baseMinutes: 30, baseFee: 800, stepMinutes: 15, stepFee: 400, capWeekday: 13000, capWeekend: 15000 },
      large: { baseMinutes: 30, baseFee: 1100, stepMinutes: 10, stepFee: 400, capWeekday: 14000, capWeekend: 14000 },
      note: '30분 미만도 기본요금(소형 800원)이 있고 무료 회차 시간은 안내되어 있지 않습니다. 월~목 8시간 15분 초과 시 13,000원, 금~일·법정공휴일 9시간 15분 초과 시 15,000원 상한입니다. 예약주차·주차대행(발렛)은 없고 “장기주차 불가” 안내가 있어 3일 이상은 주차장관리소(053-980-5254)에 확인하세요.'
    }
  ];

  var DISCOUNTS = [
    { id: 'none', label: '해당 없음', rate: 0, desc: '감면을 적용하지 않습니다' },
    { id: 'compact', label: '경차 50%', rate: 50, desc: '자동차관리법 시행규칙상 경형자동차 · 행정정보 조회로 자동 할인' },
    { id: 'eco12', label: '저공해 1·2종 50%', rate: 50, desc: '무공해차 통합누리집에서 확인되는 저공해 1·2종 · 경유차는 2020-04-03부터 제외' },
    { id: 'eco3', label: '저공해 3종 20%', rate: 20, desc: '저공해 3종은 20%만 감면됩니다' },
    { id: 'family', label: '다자녀 50%', rate: 50, desc: '2자녀 이상·막내 만 18세 이하 · 다자녀 할인 등록 홈페이지 사전 승인(등록) 차량만 현장 할인' },
    { id: 'disabled', label: '장애인·유공자 50%', rate: 50, desc: '장애인·상이등급 국가유공자·5·18 민주유공자·고엽제 후유증 등록차량 · 행정정보로 자동 확인' }
  ];

  /* 2027년 관공서 공휴일·대체공휴일 24일(우주항공청 2027년 월력요항, leave-2027.js와 동일) + 남은 2026년 공휴일 */
  var HOLIDAYS = [
    { date: '2026-12-25', name: '기독탄신일' },
    { date: '2027-01-01', name: '신정' },
    { date: '2027-02-06', name: '설 연휴' },
    { date: '2027-02-07', name: '설날' },
    { date: '2027-02-08', name: '설 연휴' },
    { date: '2027-02-09', name: '대체공휴일(설날)' },
    { date: '2027-03-01', name: '삼일절' },
    { date: '2027-05-01', name: '노동절' },
    { date: '2027-05-03', name: '대체공휴일(노동절)' },
    { date: '2027-05-05', name: '어린이날' },
    { date: '2027-05-13', name: '부처님오신날' },
    { date: '2027-06-06', name: '현충일' },
    { date: '2027-07-17', name: '제헌절' },
    { date: '2027-07-19', name: '대체공휴일(제헌절)' },
    { date: '2027-08-15', name: '광복절' },
    { date: '2027-08-16', name: '대체공휴일(광복절)' },
    { date: '2027-09-14', name: '추석 연휴' },
    { date: '2027-09-15', name: '추석' },
    { date: '2027-09-16', name: '추석 연휴' },
    { date: '2027-10-03', name: '개천절' },
    { date: '2027-10-04', name: '대체공휴일(개천절)' },
    { date: '2027-10-09', name: '한글날' },
    { date: '2027-10-11', name: '대체공휴일(한글날)' },
    { date: '2027-12-25', name: '기독탄신일' },
    { date: '2027-12-27', name: '대체공휴일(기독탄신일)' }
  ];
  var HOLIDAY_MAP = {};
  for (var hi = 0; hi < HOLIDAYS.length; hi++) HOLIDAY_MAP[HOLIDAYS[hi].date] = HOLIDAYS[hi].name;

  /* 공식 주차대행(발렛) 요금 — 대행료와 주차요금은 별도입니다. */
  var VALET = [
    { airport: 'ICN', name: '인천 T1·T2 공식 주차대행', operator: 'T1 맥서브 · T2 아마노코리아', fee: 20000, discountFee: 10000, parkingNote: '주차요금 별도(장기주차장 요금 1일 9,000원 기준 · 프리미엄 실내 보관은 단기요금 1일 24,000원)', bookNote: '예약 필수(현장 접수 불가, T1 장애인 차량만 현장 접수) · 24시간', src: 'https://www.airport.kr/ap_ko/960/subview.do' },
    { airport: 'GMP', name: '김포 공식 주차대행 (투루발렛·하이파킹)', operator: '하이파킹(주)', fee: 20000, discountFee: null, parkingNote: '주차요금 별도(김포 일반 주차요금). 공항 홈페이지에는 대행료 금액이 표시되어 있지 않아 운영사 예약 화면 기준 20,000원', bookNote: '국내선 청사 2층 접수장 · 홈페이지 사전예약만 접수 · 접수 04:30~21:00', src: 'https://www.airport.co.kr/gimpo/cms/frCon/index.do?MENU_ID=1360&CONTENTS_NO=3' },
    { airport: 'PUS', name: '김해 공식 주차대행 (아마노코리아)', operator: '아마노코리아', fee: 20000, discountFee: null, parkingNote: '주차요금 별도: 평일 10,000원 / 주말·공휴일 15,000원 · 할인제도 미적용', bookNote: '국내선·국제선 청사 사이 접수장 → 국제선 GATE5 인근 정산소 인도 · 보관은 공항 외부 민간주차장', src: 'https://www.airport.co.kr/gimhae/cms/frCon/index.do?MENU_ID=190&CONTENTS_NO=3' },
    { airport: 'CJU', name: '제주 공식 주차대행 없음', operator: '-', fee: null, discountFee: null, parkingNote: '공식 주차대행(발렛)을 운영하지 않습니다. 검색에 보이는 제주공항 발렛은 공항 밖 사설 업체입니다.', bookNote: '-', src: 'https://www.airport.co.kr/jeju/cms/frCon/index.do?MENU_ID=120&CONTENTS_NO=2' },
    { airport: 'CJJ', name: '청주 공식 주차대행 (아마노코리아)', operator: '아마노코리아', fee: 20000, discountFee: null, parkingNote: '주차요금 별도(청주 일반 주차요금) · 만차 시 공식 발렛주차 이용 안내(주차요금 25% 할인)', bookNote: '여객청사 3번 게이트 앞 · 043-241-8001', src: 'https://www.airport.co.kr/cheongju/cms/frCon/index.do?MENU_ID=170&CONTENTS_NO=4' },
    { airport: 'TAE', name: '대구 공식 주차대행 없음', operator: '-', fee: null, discountFee: null, parkingNote: '공식 안내에 예약주차장 및 주차대행(발렛) 서비스가 운영되지 않는다고 적혀 있습니다.', bookNote: '-', src: 'https://www.airport.co.kr/daegu/cms/frCon/index.do?MENU_ID=170&CONTENTS_NO=2' }
  ];

  /* -------------------------------------------------------------- 유틸 */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function trim(v) { return String(v === undefined || v === null ? '' : v).trim(); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function groupDigits(text) { return String(text).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function formatKrw(number) { return groupDigits(Math.round(Number(number) || 0)) + '원'; }
  function floor10(number) { return Math.floor((Number(number) || 0) / 10) * 10; }
  function formatDuration(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), rest = m % 60, parts = [];
    if (d) parts.push(d + '일');
    if (h) parts.push(h + '시간');
    if (rest) parts.push(rest + '분');
    return parts.length ? parts.join(' ') : '0분';
  }
  /* 12-31(목) 10:00 */
  var DAY_KO = ['일', '월', '화', '수', '목', '금', '토'];
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function dateTimeKey(d) { return dateKey(d) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function shortLabel(d) { return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + '(' + DAY_KO[d.getDay()] + ') ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function parseDateTime(str) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trim(str));
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0, 0);
    if (d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) return null;
    return d;
  }
  /* 요일·공휴일 판정 — peak(성수기) = 금·토·일 또는 법정공휴일 */
  function dayInfo(d) {
    var wd = d.getDay();
    var key = dateKey(d);
    var holiday = HOLIDAY_MAP[key] || '';
    var weekend = (wd === 0 || wd === 5 || wd === 6);
    return { weekday: wd, weekdayLabel: DAY_KO[wd], date: key, holiday: holiday, weekend: weekend, peak: weekend || !!holiday,
      label: holiday ? ('공휴일 ' + holiday) : (weekend ? '금~일 성수기' : '월~목 평일') };
  }

  function findAirport(id) {
    for (var i = 0; i < AIRPORTS.length; i++) if (AIRPORTS[i].id === id) return AIRPORTS[i];
    return null;
  }
  function findLot(id) {
    for (var i = 0; i < LOTS.length; i++) if (LOTS[i].id === id) return LOTS[i];
    return null;
  }
  function findDiscount(id) {
    for (var i = 0; i < DISCOUNTS.length; i++) if (DISCOUNTS[i].id === id) return DISCOUNTS[i];
    return DISCOUNTS[0];
  }
  function findValet(airport) {
    for (var i = 0; i < VALET.length; i++) if (VALET[i].airport === airport) return VALET[i];
    return null;
  }
  function lotsFor(airport, terminal) {
    var out = [];
    for (var i = 0; i < LOTS.length; i++) {
      var l = LOTS[i];
      if (l.airport !== airport) continue;
      if (terminal && l.terminal && l.terminal !== terminal) continue;
      out.push(l);
    }
    return out;
  }
  function sizeAvailable(lot, size) { return !!(lot && lot[size || 'small']); }

  /* ---------------------------------------------------------- 요금 계산 */
  /* 한 24시간 구간의 시간 요금(상한 적용 전) */
  function timeFee(fee, freeMinutes, minutes) {
    if (!fee || minutes <= 0) return 0;
    if (minutes <= freeMinutes) return 0;
    var f = fee.baseFee || 0;
    var rest = minutes - (fee.baseMinutes || 0);
    if (rest > 0) f += Math.ceil(rest / fee.stepMinutes) * fee.stepFee;
    return f;
  }
  function capFor(fee, info) { return info.peak ? fee.capWeekend : fee.capWeekday; }

  function invalid(msg) {
    return { ok: false, error: msg, blocks: [], gross: 0, discountAmount: 0, total: 0, compare: null, discountRows: [], notes: [] };
  }

  /**
   * @param {Object} input { lotId, size:'small'|'large', entry:'YYYY-MM-DDTHH:MM', exit:'YYYY-MM-DDTHH:MM', discount }
   */
  function compute(input) {
    input = input || {};
    var lot = findLot(input.lotId);
    if (!lot) return invalid('주차장을 목록에서 고르세요');
    var size = input.size === 'large' ? 'large' : 'small';
    var fee = lot[size];
    if (!fee) return invalid('이 주차장은 ' + (size === 'large' ? '대형차' : '소형차') + ' 이용 대상이 아닙니다 — 다른 주차장을 고르세요');
    var entry = parseDateTime(input.entry);
    var exit = parseDateTime(input.exit);
    if (!entry) return invalid('입차 일시를 확인하세요');
    if (!exit) return invalid('출차 일시를 확인하세요');
    var totalMinutes = Math.round((exit.getTime() - entry.getTime()) / 60000);
    if (totalMinutes <= 0) return invalid('출차 일시는 입차 일시보다 늦어야 합니다');
    if (totalMinutes > MAX_MINUTES) return invalid('주차 기간은 30일 이하로 입력하세요');

    var discount = findDiscount(input.discount);
    var blocks = [], gross = 0, remaining = totalMinutes, idx = 0;
    while (remaining > 0 && idx < 40) {
      var blockMinutes = Math.min(1440, remaining);
      var start = new Date(entry.getTime() + idx * 86400000);
      var info = dayInfo(start);
      var cap = capFor(fee, info);
      var raw = timeFee(fee, lot.freeMinutes, blockMinutes);
      var charged = Math.min(raw, cap);
      if (idx === 0 && totalMinutes <= lot.freeMinutes) charged = 0;
      blocks.push({
        index: idx + 1, startDate: info.date, weekday: info.weekday, weekdayLabel: info.weekdayLabel,
        holiday: info.holiday, weekend: info.weekend, peak: info.peak, label: info.label,
        minutes: blockMinutes, cap: cap, timeFee: raw, fee: charged, capped: raw > cap,
        free: (blockMinutes <= lot.freeMinutes)
      });
      gross += charged;
      remaining -= blockMinutes;
      idx += 1;
    }

    var discountAmount = floor10(gross * discount.rate / 100);
    var total = gross - discountAmount;

    var notes = [];
    if (totalMinutes <= lot.freeMinutes) notes.push('최초 ' + lot.freeMinutes + '분 이내 출차는 무료입니다.');
    if (fee.capWeekday === fee.capWeekend) {
      notes.push('24시간마다 ' + formatKrw(fee.capWeekday) + '이 상한입니다(요일 구분 없음). 24시간을 넘기면 그때부터 다시 시간 단위로 부과합니다.');
    } else {
      notes.push('24시간 상한이 월~목 ' + formatKrw(fee.capWeekday) + ', 금~일·법정공휴일 ' + formatKrw(fee.capWeekend) + '입니다. 24시간이 시작한 요일·공휴일 기준으로 적용합니다.');
    }
    if (discount.rate > 0) notes.push(discount.label + ' 감면을 적용했습니다. 감면 사유가 여러 개면 가장 유리한 1개만 적용되며, 다자녀 감면은 사전 등록(승인)이 필요합니다.');
    if (lot.reserved) notes.push('예약주차장은 요금이 예약만으로 확정되지 않고 실제 입·출차 시간으로 부과됩니다.');
    if (lot.reserved && lot.airport === 'ICN') notes.push('인천공항 예약주차장은 2026-10-21 개정 약관(2026-12-01 시행 예정)상 예약 마감 48시간 전·최소 72시간이며 72시간 미만 출차 시에도 3일분(27,000원) 기본요금이 부과될 수 있습니다 — 예약 화면에서 확인하세요.');
    if (size === 'large' && (lot.id === 'ICN:T1:long' || lot.id === 'ICN:T2:long')) notes.push('인천 장기주차장 대형 요금은 약관 별표1 기준입니다(일반 요금안내표에는 “대형 -”).');
    if (lot.airport === 'TAE') notes.push('대구공항은 “장기주차 불가” 안내가 있어 3일 이상 주차 전에는 주차장관리소(053-980-5254)에 확인하세요.');
    notes.push('공항공사 공식 요금표(' + UPDATED + ' 확인)를 기준으로 한 예상 금액입니다. 실제 요금은 출구 정산 금액이 우선이며 공휴일·요금 개정에 따라 달라질 수 있습니다.');

    var air = findAirport(lot.airport);
    return {
      ok: true, error: '',
      lot: lot, lotId: lot.id, airport: lot.airport, airportLabel: air ? air.label : lot.airport, airportShort: air ? air.short : lot.airport,
      terminal: lot.terminal || '',
      size: size, sizeLabel: size === 'large' ? '대형' : '소형',
      entry: entry, exit: exit, entryKey: dateTimeKey(entry), exitKey: dateTimeKey(exit),
      entryLabel: shortLabel(entry), exitLabel: shortLabel(exit),
      totalMinutes: totalMinutes, durationLabel: formatDuration(totalMinutes),
      blocks: blocks, gross: gross,
      discount: discount.id, discountLabel: discount.label, discountRate: discount.rate, discountAmount: discountAmount,
      total: total, notes: notes,
      compare: compareLots(input),
      discountRows: discountRows(gross)
    };
  }

  function discountRows(gross) {
    var rows = [];
    for (var i = 0; i < DISCOUNTS.length; i++) {
      var d = DISCOUNTS[i];
      var amt = floor10(gross * d.rate / 100);
      rows.push({ id: d.id, label: d.label, rate: d.rate, discount: amt, total: gross - amt });
    }
    return rows;
  }

  /* 같은 공항(인천은 같은 터미널)의 다른 주차장과 같은 조건으로 비교 */
  function compareLots(input) {
    input = input || {};
    var lot = findLot(input.lotId);
    if (!lot) return null;
    var size = input.size === 'large' ? 'large' : 'small';
    var list = lotsFor(lot.airport, lot.terminal);
    var rows = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item[size]) continue;
      var r = computeOwn(item, size, input.entry, input.exit, input.discount);
      if (!r.ok) continue;
      rows.push({ lotId: item.id, label: item.short, name: item.label, kind: item.kind, reserved: !!item.reserved, total: r.total, gross: r.gross, current: item.id === lot.id });
    }
    rows.sort(function (a, b) {
      if (a.total !== b.total) return a.total - b.total;
      if (a.current !== b.current) return a.current ? -1 : 1;
      return 0;
    });
    var bestTotal = rows.length ? rows[0].total : 0;
    for (var j = 0; j < rows.length; j++) {
      rows[j].best = rows[j].total === bestTotal;
      rows[j].extra = rows[j].total - bestTotal;
    }
    var currentTotal = 0;
    for (var k = 0; k < rows.length; k++) if (rows[k].current) currentTotal = rows[k].total;
    return { airport: lot.airport, terminal: lot.terminal || '', rows: rows, bestTotal: bestTotal, currentTotal: currentTotal, extraVsBest: currentTotal - bestTotal };
  }

  /* compareLots 안에서 다른 주차장 한 곳을 계산할 때 쓰는 내부용(재귀 비교 없음) */
  function computeOwn(lot, size, entryStr, exitStr, discountId) {
    var fee = lot[size];
    var entry = parseDateTime(entryStr), exit = parseDateTime(exitStr);
    if (!fee || !entry || !exit) return { ok: false };
    var totalMinutes = Math.round((exit.getTime() - entry.getTime()) / 60000);
    if (totalMinutes <= 0 || totalMinutes > MAX_MINUTES) return { ok: false };
    var gross = 0, remaining = totalMinutes, idx = 0;
    while (remaining > 0 && idx < 40) {
      var blockMinutes = Math.min(1440, remaining);
      var start = new Date(entry.getTime() + idx * 86400000);
      var info = dayInfo(start);
      var raw = timeFee(fee, lot.freeMinutes, blockMinutes);
      var charged = Math.min(raw, capFor(fee, info));
      if (idx === 0 && totalMinutes <= lot.freeMinutes) charged = 0;
      gross += charged; remaining -= blockMinutes; idx += 1;
    }
    var d = findDiscount(discountId);
    var amt = floor10(gross * d.rate / 100);
    return { ok: true, gross: gross, discountAmount: amt, total: gross - amt };
  }

  /* ---------------------------------------------------------- 상태 저장 */
  function normalizeState(raw) {
    var s = raw || {};
    var air = findAirport(s.airport) || findAirport(DEFAULTS.airport);
    var terminal = '';
    if (air.terminals.length) {
      terminal = air.terminals[0].id;
      for (var t = 0; t < air.terminals.length; t++) if (air.terminals[t].id === s.terminal) terminal = s.terminal;
    }
    var lot = findLot(s.lotId === undefined || s.lotId === null || s.lotId === '' ? DEFAULTS.lotId : s.lotId);
    var list = lotsFor(air.id, terminal);
    if (!lot || lot.airport !== air.id || (terminal && lot.terminal && lot.terminal !== terminal)) lot = list.length ? list[0] : null;
    var size = s.size === 'large' ? 'large' : 'small';
    if (lot && !lot[size]) size = lot.small ? 'small' : 'large';
    var discount = findDiscount(s.discount).id;
    var entry = parseDateTime(s.entry) ? s.entry : DEFAULTS.entry;
    var exit = parseDateTime(s.exit) ? s.exit : DEFAULTS.exit;
    return {
      airport: air.id, terminal: terminal, lotId: lot ? lot.id : DEFAULTS.lotId,
      size: size, entry: entry, exit: exit, discount: discount
    };
  }
  function parseState(raw) {
    if (!raw) return normalizeState(null);
    var data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); } catch (e) { return normalizeState(null); }
    }
    if (!data || typeof data !== 'object') return normalizeState(null);
    return normalizeState(data);
  }
  function serializeState(state) {
    var s = normalizeState(state);
    return JSON.stringify({ v: VERSION, airport: s.airport, terminal: s.terminal, lotId: s.lotId, size: s.size, entry: s.entry, exit: s.exit, discount: s.discount });
  }

  /* ---------------------------------------------------------- 요약 텍스트 */
  function summaryText(input) {
    var res = compute(input);
    if (!res.ok) return '[이륙보드 전국 공항 주차요금 계산기]\n' + res.error;
    var lines = [];
    lines.push('[이륙보드 전국 공항 주차요금 계산기]');
    lines.push(res.airportLabel + (res.terminal ? ' ' + res.terminal : '') + ' · ' + res.lot.label + ' · ' + res.sizeLabel);
    lines.push('입차 ' + res.entryLabel + ' → 출차 ' + res.exitLabel + ' (' + res.durationLabel + ')');
    lines.push('감면 전 ' + formatKrw(res.gross) + (res.discountRate > 0 ? ' → ' + res.discountLabel + ' -' + formatKrw(res.discountAmount) : ''));
    lines.push('예상 주차요금: ' + formatKrw(res.total));
    lines.push('');
    lines.push('[24시간 구간별]');
    for (var i = 0; i < res.blocks.length; i++) {
      var b = res.blocks[i];
      lines.push((i + 1) + '일차 ' + b.startDate + '(' + b.weekdayLabel + ') ' + b.label + ' · ' + formatDuration(b.minutes) + ' → ' + formatKrw(b.fee) + (b.capped ? ' (상한 ' + formatKrw(b.cap) + ' 적용)' : ''));
    }
    if (res.compare && res.compare.rows.length > 1) {
      lines.push('');
      lines.push('[같은 공항 주차장 비교]');
      for (var j = 0; j < res.compare.rows.length; j++) {
        var r = res.compare.rows[j];
        lines.push('- ' + r.name + ': ' + formatKrw(r.total) + (r.current ? ' (현재 선택)' : '') + (r.best ? ' ★가장 저렴' : ''));
      }
    }
    lines.push('');
    lines.push('기준일 ' + UPDATED + ' · 공항공사 공식 요금표 기준 예상 금액(실제 정산 금액이 우선)');
    lines.push('airpick-kr.github.io/airport-parking.html');
    return lines.join('\n');
  }

  /* ---------------------------------------------------------- 결과 HTML */
  function resultHTML(res) {
    if (!res) return '';
    if (!res.ok) {
      return '<div class="aprk__top aprk__top--need"><span class="aprk__badge aprk__badge--need">입력을 확인하세요</span>' +
        '<p class="aprk__headline">' + esc(res.error) + '</p>' +
        '<p class="aprk__desc">입차·출차 일시와 주차장을 다시 확인하세요. 주차 기간은 30일 이하로 계산합니다.</p></div>';
    }
    var isBest = res.compare && res.compare.extraVsBest === 0;
    var tone = isBest ? 'ok' : 'info';
    var badge = isBest
      ? '가장 저렴 — ' + res.lot.short + ' ' + formatKrw(res.total)
      : '추천보다 +' + formatKrw(res.compare ? res.compare.extraVsBest : 0) + ' — 같은 조건 최저 ' + formatKrw(res.compare ? res.compare.bestTotal : res.total);
    var headline = res.lot.label + ' · ' + res.durationLabel + ' · ' + res.sizeLabel +
      (res.discountRate > 0 ? ' · ' + res.discountLabel : '') + ' → ' + formatKrw(res.total);
    var desc = res.entryLabel + ' 입차 → ' + res.exitLabel + ' 출차 · 24시간 구간 ' + res.blocks.length + '개' +
      (res.discountRate > 0 ? ' · 감면 전 ' + formatKrw(res.gross) + '에서 ' + formatKrw(res.discountAmount) + ' 감면' : '') +
      ' · 입력값은 이 브라우저에만 저장됩니다.';

    var html = '<div class="aprk__top aprk__top--' + tone + '">' +
      '<span class="aprk__badge aprk__badge--' + tone + '">' + esc(badge) + '</span>' +
      '<p class="aprk__headline">' + esc(headline) + '</p>' +
      '<p class="aprk__desc">' + esc(desc) + '</p>' +
      '<ul class="aprk__numbers">' +
      '<li><span>주차 시간</span><strong>' + esc(res.durationLabel) + '</strong><em>' + esc(res.entryLabel + ' → ' + res.exitLabel) + '</em></li>' +
      '<li><span>감면 전 요금</span><strong>' + formatKrw(res.gross) + '</strong><em>24시간 구간 ' + res.blocks.length + '개 합계</em></li>' +
      '<li><span>감면</span><strong>' + (res.discountRate > 0 ? '-' + formatKrw(res.discountAmount) + ' (' + res.discountRate + '%)' : '없음') + '</strong><em>' + esc(res.discountRate > 0 ? res.discountLabel : '감면 대상 선택 시 반영') + '</em></li>' +
      '<li><span>예상 주차요금</span><strong>' + formatKrw(res.total) + '</strong><em>출구 정산 금액이 우선</em></li>' +
      '</ul>';

    /* 24시간 구간별 */
    html += '<p class="aprk__sub">24시간 구간별 계산 — 입차 시각부터 24시간씩, 구간이 시작한 요일·공휴일 기준</p><ul class="aprk__blocks">';
    for (var i = 0; i < res.blocks.length; i++) {
      var b = res.blocks[i];
      var note;
      if (b.free) note = '무료 회차(최초 ' + res.lot.freeMinutes + '분)';
      else if (b.capped) note = '시간요금 ' + formatKrw(b.timeFee) + ' → 24시간 상한 ' + formatKrw(b.cap) + ' 적용';
      else note = '시간요금 ' + formatKrw(b.timeFee) + ' (상한 ' + formatKrw(b.cap) + ' 이내)';
      html += '<li><span class="aprk__row-name">' + (i + 1) + '일차 ' + esc(b.startDate.slice(5)) + '(' + esc(b.weekdayLabel) + ') ' + esc(b.label) + '</span>' +
        '<strong>' + formatKrw(b.fee) + '</strong><em>' + esc(note) + ' · ' + esc(formatDuration(b.minutes)) + '</em></li>';
    }
    html += '</ul>';

    /* 같은 공항 주차장 비교 */
    if (res.compare && res.compare.rows.length > 1) {
      html += '<p class="aprk__sub">같은 공항 주차장 비교 — 같은 일시·' + esc(res.sizeLabel) + '·감면 기준</p><ul class="aprk__rows">';
      for (var j = 0; j < res.compare.rows.length; j++) {
        var r = res.compare.rows[j];
        var em = r.best ? '가장 저렴' : '최저보다 +' + formatKrw(r.extra);
        if (r.current) em = '현재 선택 · ' + em;
        html += '<li' + (r.best ? ' class="is-best"' : '') + '><span class="aprk__row-name">' + esc(r.label) + (r.reserved && r.label.indexOf('예약') < 0 ? ' (예약)' : '') + '</span>' +
          '<strong>' + formatKrw(r.total) + '</strong><em>' + esc(em + ' · ' + r.kind) + '</em></li>';
      }
      html += '</ul>';
    }

    /* 감면 전/후 비교 */
    html += '<p class="aprk__sub">감면 전/후 비교 — 이 주차장 기준(감면은 가장 유리한 1개만)</p><ul class="aprk__disc">';
    for (var k = 0; k < res.discountRows.length; k++) {
      var d = res.discountRows[k];
      if (d.rate === 0) continue;
      html += '<li' + (d.id === res.discount ? ' class="is-on"' : '') + '><span class="aprk__row-name">' + esc(d.label.replace(/ \d+%$/, '')) + '</span><strong>' + formatKrw(d.total) + '</strong><em>-' + formatKrw(d.discount) + '</em></li>';
    }
    html += '</ul>';

    html += '<p class="aprk__foot">기준일 ' + UPDATED + ' · ' + esc(res.airportLabel) + ' 공식 주차요금 안내를 기준으로 한 예상 금액입니다. 실제 정산 금액이 우선하며 공휴일·요금 개정에 따라 달라질 수 있습니다.</p></div>';
    return html;
  }

  /* ----------------------------------------------------------- 화면 연결 */
  var state = normalizeState(null);
  var lastRes = null;

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function store() { try { return g.localStorage || null; } catch (e) { return null; } }
  function save() { var s = store(); if (!s) return; try { s.setItem(KEY, serializeState(state)); } catch (e) {} }
  function load() { var s = store(); if (!s) return null; try { var raw = s.getItem(KEY); return raw ? parseState(raw) : null; } catch (e) { return null; } }
  function setStatus(msg) { var node = el('aprk-copy-status'); if (node) node.textContent = msg || ''; }

  function fillTerminals() {
    var sel = el('aprk-terminal');
    if (!sel) return;
    var air = findAirport(state.airport) || AIRPORTS[0];
    var wrap = el('aprk-terminal-field');
    if (!air.terminals.length) {
      sel.innerHTML = '';
      if (wrap) wrap.hidden = true;
      return;
    }
    if (wrap) wrap.hidden = false;
    if (!sel.options.length || sel.getAttribute('data-airport') !== air.id) {
      var opts = '';
      for (var i = 0; i < air.terminals.length; i++) opts += '<option value="' + air.terminals[i].id + '">' + esc(air.terminals[i].label) + '</option>';
      sel.innerHTML = opts;
      sel.setAttribute('data-airport', air.id);
    }
    sel.value = state.terminal;
  }
  function fillLots() {
    var sel = el('aprk-lot');
    if (!sel) return;
    var list = lotsFor(state.airport, state.terminal);
    var opts = '';
    for (var i = 0; i < list.length; i++) opts += '<option value="' + list[i].id + '">' + esc(list[i].label) + '</option>';
    sel.innerHTML = opts;
    sel.value = state.lotId;
    var hint = el('aprk-lot-hint');
    var cur = findLot(state.lotId);
    if (hint && cur) hint.textContent = cur.note;
  }
  function syncDom() {
    var map = [['aprk-airport', 'airport'], ['aprk-terminal', 'terminal'], ['aprk-lot', 'lotId'], ['aprk-size', 'size'], ['aprk-entry', 'entry'], ['aprk-exit', 'exit'], ['aprk-discount', 'discount']];
    for (var i = 0; i < map.length; i++) {
      var n = el(map[i][0]);
      if (n && n.value !== state[map[i][1]]) n.value = state[map[i][1]];
    }
    var chips = (typeof document !== 'undefined') ? document.querySelectorAll('[data-aprk-quick]') : [];
    for (var c = 0; c < chips.length; c++) {
      var ok = false;
      var q = Number(chips[c].getAttribute('data-aprk-quick'));
      var e = parseDateTime(state.entry), x = parseDateTime(state.exit);
      if (e && x) ok = (Math.round((x.getTime() - e.getTime()) / 60000) === q * 1440 + 480);
      chips[c].setAttribute('aria-pressed', ok ? 'true' : 'false');
    }
  }
  function readDom() {
    var f = [['aprk-airport', 'airport'], ['aprk-terminal', 'terminal'], ['aprk-lot', 'lotId'], ['aprk-size', 'size'], ['aprk-entry', 'entry'], ['aprk-exit', 'exit'], ['aprk-discount', 'discount']];
    var next = {};
    for (var i = 0; i < f.length; i++) {
      var n = el(f[i][0]);
      next[f[i][1]] = n ? n.value : state[f[i][1]];
    }
    state = normalizeState(next);
  }
  function render() {
    lastRes = compute({ lotId: state.lotId, size: state.size, entry: state.entry, exit: state.exit, discount: state.discount });
    var box = el('aprk-result');
    if (box) box.innerHTML = resultHTML(lastRes);
    var hint = el('aprk-lot-hint');
    var cur = findLot(state.lotId);
    if (hint && cur) hint.textContent = cur.note;
  }
  function onChange() {
    readDom();
    fillTerminals();
    fillLots();
    syncDom();
    save();
    setStatus('');
    render();
  }
  function onQuick(ev) {
    var t = ev.currentTarget || ev.target;
    var q = Number(t.getAttribute('data-aprk-quick'));
    var e = parseDateTime(state.entry);
    if (!e || !q) return;
    var x = new Date(e.getTime() + q * 86400000 + 480 * 60000);
    state.exit = dateTimeKey(x);
    syncDom();
    save();
    setStatus('');
    render();
  }
  function resetAll() {
    state = normalizeState(null);
    /* 초기화는 오늘 10:00 입차 → 3일 뒤 18:00 출차로 다시 잡습니다. */
    try {
      var now = new Date();
      var d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 10, 0, 0, 0);
      state.entry = dateTimeKey(d0);
      state.exit = dateTimeKey(new Date(d0.getTime() + 3 * 86400000 + 480 * 60000));
    } catch (e) { /* 기본 날짜 유지 */ }
    fillTerminals(); fillLots(); syncDom(); save();
    setStatus('입력값을 기본값으로 되돌렸습니다.');
    render();
  }
  function copySummary() {
    var text = summaryText({ lotId: state.lotId, size: state.size, entry: state.entry, exit: state.exit, discount: state.discount });
    function done(ok) { setStatus(ok ? '계산 요약을 복사했습니다.' : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.'); }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }
  function shareSummary() {
    var text = summaryText({ lotId: state.lotId, size: state.size, entry: state.entry, exit: state.exit, discount: state.discount });
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 계산 요약을 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과를 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '이륙보드 전국 공항 주차요금 계산기', text: text }, done);
    else copySummary();
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('aprk-form')) return;
    var saved = load();
    var hasS = false;
    try { hasS = /[?&]s=/.test(String(g.location && g.location.search || '')); } catch (e) { hasS = false; }
    if (saved) state = saved; else state = normalizeState(null);
    if (!saved && !hasS) {
      /* 저장값이 없을 때 기본 입차일이 이미 지났으면 오늘 10:00~3일 뒤 18:00으로 잡습니다. */
      try {
        var now = new Date();
        var de = parseDateTime(state.entry);
        if (de && now.getTime() > de.getTime()) {
          var d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 10, 0, 0, 0);
          state.entry = dateTimeKey(d0);
          state.exit = dateTimeKey(new Date(d0.getTime() + 3 * 86400000 + 480 * 60000));
        }
      } catch (e2) {}
    }
    fillTerminals();
    fillLots();
    syncDom();
    var form = el('aprk-form');
    if (form) {
      form.addEventListener('change', onChange);
      form.addEventListener('submit', function (ev) { ev.preventDefault(); onChange(); });
    }
    var quicks = document.querySelectorAll('[data-aprk-quick]');
    for (var i = 0; i < quicks.length; i++) quicks[i].addEventListener('click', onQuick);
    var reset = el('aprk-reset'); if (reset) reset.addEventListener('click', resetAll);
    var copy = el('aprk-copy'); if (copy) copy.addEventListener('click', copySummary);
    var share = el('aprk-share'); if (share) share.addEventListener('click', shareSummary);
    render();
  }

  g.AirPickAirportParking = {
    UPDATED: UPDATED, KEY: KEY, VERSION: VERSION, MAX_MINUTES: MAX_MINUTES, DEFAULTS: DEFAULTS,
    AIRPORTS: AIRPORTS, LOTS: LOTS, DISCOUNTS: DISCOUNTS, HOLIDAYS: HOLIDAYS, HOLIDAY_MAP: HOLIDAY_MAP, VALET: VALET,
    findAirport: findAirport, findLot: findLot, findDiscount: findDiscount, findValet: findValet,
    lotsFor: lotsFor, sizeAvailable: sizeAvailable,
    timeFee: timeFee, dayInfo: dayInfo, parseDateTime: parseDateTime, dateKey: dateKey, dateTimeKey: dateTimeKey, shortLabel: shortLabel,
    compute: compute, compareLots: compareLots, computeOwn: computeOwn, discountRows: discountRows,
    normalizeState: normalizeState, parseState: parseState, serializeState: serializeState,
    summaryText: summaryText, resultHTML: resultHTML,
    formatKrw: formatKrw, formatDuration: formatDuration, floor10: floor10, esc: esc
  };
  g.AirportParkingUI = {
    init: init, render: render, state: state, currentResult: function () { return lastRes; },
    resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary, onChange: onChange, onQuick: onQuick
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
