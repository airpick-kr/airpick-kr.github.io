/* =========================================================================
   에어픽(AirPick) · 인천공항 리무진·심야버스 노선 검색
   -------------------------------------------------------------------------
   · 서울·경기 주요 인천공항 리무진 16개, 심야버스 4개 노선의 정류장,
     공항 출발(T1·T2) 첫차·막차, 시내 출발 첫차·막차, 배차 간격, 성인 요금,
     T1(1층)·T2(지하 1층) 승차장 번호를 담습니다.
   · 시각은 인천국제공항공사 버스정보 공개데이터(T1·T2 출발)와 각 운수사
     노선 안내(시내 출발)를 2026년 12월 18일에 확인한 값입니다. 주말·공휴일과
     운수사 사정에 따라 달라질 수 있어 화면에서도 실시간 재확인을 안내합니다.
   · 같은 노선이라도 정류장마다 지나는 시각이 다릅니다. '시내 출발'은 기점
     정류장 기준 시각입니다. (tests/bus-routes.test.js 에서 검증)
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-18';

  var REGIONS = [
    { id: 'all', label: '전체' },
    { id: 'north', label: '강북/도심' },
    { id: 'south', label: '강남/서초' },
    { id: 'east', label: '강동/송파' },
    { id: 'gyeonggi', label: '경기/부천' },
    { id: 'night', label: '심야' }
  ];

  /* stops: 공항에서 시내로 갈 때 지나는 주요 정류장(순서).
     toAirport: 시내 기점 정류장 출발 첫차·막차(운수사 노선 안내).
     fromAirport: 인천공항 T1·T2 출발 첫차·막차(공항공사 공개데이터, 평일 기준). */
  var ROUTES = [
    /* ------------------------------------------------------ 강북/도심 */
    {
      id: '6001', no: '6001', region: 'north', kind: 'day',
      title: '서울역 · 명동 · 동대문',
      carrier: '공항리무진', phone: '02-2664-9898', grade: '우등',
      fare: 17000, headway: '20~30분',
      stops: ['서울역', '남대문시장(회현)', '명동역(세종호텔)', '충무로역', '동대문DDP', '신용산역', '용산역'],
      fromAirport: { t1First: '05:29', t1Last: '23:09', t2First: '05:39', t2Last: '22:49' },
      toAirport: { from: '서울역·동대문 방면', first: '04:30', last: '20:45' },
      gates: { t1: '1층 5B-4', t2: '지하 1층 29번' },
      keywords: ['서울역', '명동', '동대문', '을지로', '충무로', '용산', '남대문', '회현', 'DDP', '중구'],
      note: '인천공항에서 서울역까지 약 65분. 공항에서는 T1 1층 매표소·무인발권기에서 표를 먼저 사야 합니다.'
    },
    {
      id: '6002', no: '6002', region: 'north', kind: 'day',
      title: '청량리 · 종로 · 신촌 · 홍대',
      carrier: '공항리무진', phone: '02-2664-9898', grade: '일반·우등',
      fare: 17000, headway: '15~25분',
      stops: ['합정역', '홍대입구역', '신촌역', '이대역', '충정로역', '서대문역', '종로3가', '동대문역', '청량리역'],
      fromAirport: { t1First: '05:34', t1Last: '23:29', t2First: '05:14', t2Last: '23:09' },
      toAirport: { from: '청량리역', first: '04:15', last: '20:30' },
      gates: { t1: '1층 6A', t2: '지하 1층 30번' },
      keywords: ['청량리', '종로', '신촌', '홍대', '홍대입구', '합정', '이대', '서대문', '충정로', '동대문', '마포'],
      note: '홍대·신촌과 종로를 한 번에 잇는 노선입니다. 배차가 촘촘해 공항 도착 후 대기 시간이 짧습니다.'
    },
    {
      id: '6005', no: '6005', region: 'north', kind: 'day',
      title: '광화문 · 서울시청 · 홍제 · DMC',
      carrier: '공항리무진', phone: '02-2664-9898', grade: '우등',
      fare: 17000, headway: '하루 10회(약 90분)',
      stops: ['월드컵파크7단지', '수색역', '디지털미디어시티', '모래내시장(가좌역)', '홍제역', '독립문역', '서울시청(서울신문사)'],
      fromAirport: { t1First: '07:29', t1Last: '22:54', t2First: '07:09', t2Last: '22:34' },
      toAirport: { from: '광화문(동화면세점)', first: '04:30', last: '20:00' },
      gates: { t1: '1층 5B-3', t2: '지하 1층 28번' },
      keywords: ['광화문', '시청', '서울시청', '홍제', '무악재', '독립문', 'DMC', '디지털미디어시티', '수색', '상암', '은평'],
      note: '하루 10회뿐이라 배차가 1시간 30분까지 벌어집니다. 홍제·DMC 쪽 숙소면 미리 시각을 맞춰 두는 편이 좋습니다.'
    },
    {
      id: '6011', no: '6011', region: 'north', kind: 'day',
      title: '성북 · 미아 · 안국 · 연세대',
      carrier: '공항리무진', phone: '02-2664-9898', grade: '일반·우등',
      fare: 17000, headway: '20~30분',
      stops: ['마포구청역', '연세대학교', '경복궁역', '안국역', '성균관대입구(혜화동)', '성신여대입구', '길음역', '인덕대입구', '월계동'],
      fromAirport: { t1First: '05:44', t1Last: '23:14', t2First: '05:24', t2Last: '22:54' },
      toAirport: { from: '월계동 방면', first: '04:15', last: '20:10' },
      gates: { t1: '1층 5B', t2: '지하 1층 31번' },
      keywords: ['성북', '미아', '길음', '안국', '경복궁', '혜화', '성신여대', '연세대', '월계', '노원', '인덕대', '종로'],
      note: '강북·성북권에서 공항으로 갈 때 사실상 유일한 리무진입니다. 안국·경복궁처럼 도심 북쪽 숙소도 지납니다.'
    },
    {
      id: '6015', no: '6015', region: 'north', kind: 'day',
      title: '명동 · 을지로 · 마포 · 공덕',
      carrier: '공항리무진', phone: '02-2664-9898', grade: '우등',
      fare: 17000, headway: '15~20분',
      stops: ['마포역(서울가든호텔)', '공덕역', '아현동', '남대문시장', '롯데호텔', '을지로입구', '충무로역', '명동역'],
      fromAirport: { t1First: '05:39', t1Last: '23:19', t2First: '05:19', t2Last: '22:59' },
      toAirport: { from: '명동·을지로 방면', first: '04:40', last: '20:30' },
      gates: { t1: '1층 5B-2', t2: '지하 1층 28번' },
      keywords: ['명동', '을지로', '마포', '공덕', '아현', '충무로', '남대문', '중구', '서울역'],
      note: '마포·공덕과 명동을 함께 도는 노선입니다. 서울 시내에서 타면 예약 없이 선착순으로 앉습니다.'
    },
    {
      id: '6701', no: '6701', region: 'north', kind: 'day',
      title: '시청 · 광화문 · 을지로 · 명동',
      carrier: 'K공항리무진', phone: '02-2667-0386', grade: '우등',
      fare: 18000, headway: '25~35분',
      stops: ['마포역(서울가든호텔)', '공덕역', '광화문(코리아나호텔)', '시청(더플라자호텔)', '소공동(웨스틴조선)', '을지로입구', '명동(해운센터)'],
      fromAirport: { t1First: '05:35', t1Last: '22:25', t2First: '05:15', t2Last: '22:05' },
      toAirport: { from: '시청(더플라자호텔)', first: '04:05', last: '18:15' },
      gates: { t1: '1층 3B', t2: '지하 1층 18번' },
      keywords: ['시청', '광화문', '을지로', '명동', '소공동', '웨스틴조선', '더플라자', '코리아나', '공덕', '마포', '중구'],
      note: '시내에서 공항으로 가는 막차가 18:15로 이릅니다. 저녁 비행기라면 공항철도나 다른 노선을 함께 보세요.'
    },
    {
      id: '6702', no: '6702', region: 'north', kind: 'day',
      title: '서울역 · 남산 · 이태원 · 동대문',
      carrier: 'K공항리무진', phone: '02-2667-0386', grade: '우등',
      fare: 18000, headway: '35~45분',
      stops: ['마포역', '공덕역', '숭례문', '서울역', '남산(밀레니엄힐튼)', '이태원2동', '남산(그랜드하얏트)', '약수역', '장충동', '동대문DDP', '동국대입구'],
      fromAirport: { t1First: '06:05', t1Last: '23:05', t2First: '05:45', t2Last: '22:45' },
      toAirport: { from: '동대문DDP·장충동 방면', first: '04:00', last: '19:15' },
      gates: { t1: '1층 3B', t2: '지하 1층 18번' },
      keywords: ['서울역', '남산', '이태원', '약수', '장충동', '동대문', 'DDP', '숭례문', '공덕', '마포', '용산'],
      note: '이태원·남산 숙소에서 공항으로 바로 갈 수 있는 몇 안 되는 노선입니다. 차 안에서는 현금·교통카드 대신 종이 승차권을 씁니다.'
    },

    /* ------------------------------------------------------ 강남/서초 */
    {
      id: '6009', no: '6009', region: 'south', kind: 'day',
      title: '강남 · 신사 · 논현 · 양재 · 대치',
      carrier: '서울공항리무진', phone: '02-577-1343', grade: '우등',
      fare: 17000, headway: '15~25분',
      stops: ['신사역', '논현역', '신논현역', '강남역', '뱅뱅사거리', '양재역', '도곡역', '대치동', '삼성서울병원', '가락1동'],
      fromAirport: { t1First: '05:40', t1Last: '23:12', t2First: '05:20', t2Last: '22:52' },
      toAirport: { from: '대치동·양재 방면', first: '04:10', last: '21:05' },
      gates: { t1: '1층 4A', t2: '지하 1층 23·15번' },
      keywords: ['강남', '강남역', '신사', '논현', '신논현', '양재', '도곡', '대치', '학여울', '개포', '가락', '서초'],
      note: '강남대로를 따라 신사부터 대치까지 이어집니다. 3일 이상 묵는 강남 숙소라면 가장 자주 보게 되는 노선입니다.'
    },
    {
      id: '6020', no: '6020', region: 'south', kind: 'day',
      title: '역삼 · 강남 · 교대 · 고속터미널',
      carrier: '서울공항리무진', phone: '02-577-1343', grade: '우등',
      fare: 17000, headway: '25~35분',
      stops: ['구반포', '신반포', '고속터미널', '반포자이', '교대역', '강남역', '역삼역'],
      fromAirport: { t1First: '06:15', t1Last: '23:02', t2First: '05:55', t2Last: '22:42' },
      toAirport: { from: '역삼역·고속터미널 방면', first: '04:05', last: '21:00' },
      gates: { t1: '1층 4B', t2: '지하 1층 16번' },
      keywords: ['역삼', '강남', '강남역', '교대', '고속터미널', '반포', '서초', '신반포'],
      note: '고속터미널·반포에서 강남역·역삼으로 이어집니다. 6020과 6009는 정류장이 달라 타는 곳을 확인하세요.'
    },
    {
      id: '6103', no: '6103', region: 'south', kind: 'day',
      title: '삼성역 · 코엑스 (도심공항 직통)',
      carrier: '한국도심공항', phone: '02-551-0077', grade: '우등',
      fare: 18000, headway: '20~30분',
      stops: ['삼성역 그랜드 인터컨티넨탈', '코엑스(도심공항터미널)'],
      fromAirport: { t1First: '06:00', t1Last: '23:30', t2First: '05:40', t2Last: '23:10' },
      toAirport: { from: '코엑스 도심공항터미널', first: '04:10', last: '21:30' },
      gates: { t1: '1층 7A', t2: '지하 1층 21번' },
      keywords: ['삼성', '삼성역', '코엑스', '도심공항', '강남', '무역센터', '인터컨티넨탈'],
      note: '중간 정차 없이 삼성역과 코엑스 도심공항터미널만 섭니다. 도심공항터미널에서 체크인과 수하물 위탁을 먼저 마칠 수 있습니다.'
    },
    {
      id: '6703', no: '6703', region: 'south', kind: 'day',
      title: '강남 · 코엑스 · 반포 (K리무진)',
      carrier: 'K공항리무진', phone: '02-2667-0386', grade: '우등',
      fare: 18000, headway: '45~60분',
      stops: ['신논현역', '언주역', '선정릉역', '봉은사역(파르나스)', '코엑스', '삼성역', '선릉역', '역삼역', '논현', '반포종합운동장'],
      fromAirport: { t1First: '06:15', t1Last: '22:55', t2First: '05:55', t2Last: '22:35' },
      toAirport: { from: '강남·반포 방면', first: '04:00', last: '18:38' },
      gates: { t1: '1층 3B', t2: '지하 1층 19번' },
      keywords: ['강남', '코엑스', '삼성역', '선릉', '역삼', '논현', '신논현', '언주', '선정릉', '봉은사', '반포', '서초'],
      note: '배차가 45~60분이라 시간 맞춰 타야 합니다. 시내 출발 막차도 18:38로 빠릅니다.'
    },

    /* ------------------------------------------------------ 강동/송파 */
    {
      id: '6006', no: '6006', region: 'east', kind: 'day',
      title: '잠실 · 삼성 · 청담 · 압구정',
      carrier: '서울공항리무진', phone: '02-577-1343', grade: '우등',
      fare: 17000, headway: '20~30분',
      stops: ['압구정역', '안다즈서울강남', '청담동', '코엑스', '삼성역', '종합운동장', '잠실새내역'],
      fromAirport: { t1First: '06:20', t1Last: '23:10', t2First: '06:00', t2Last: '22:50' },
      toAirport: { from: '잠실새내역·압구정 방면', first: '04:00', last: '20:30' },
      gates: { t1: '1층 4B', t2: '지하 1층 14번' },
      keywords: ['잠실', '잠실새내', '송파', '삼성', '청담', '압구정', '코엑스', '종합운동장', '강남'],
      note: '잠실에서 압구정까지 강남 일대를 지납니다. 잠실역이 아니라 잠실새내역이 종점입니다.'
    },
    {
      id: '6200', no: '6200', region: 'east', kind: 'day',
      title: '잠실 · 천호 · 강동 · 상일동',
      carrier: '서울공항리무진', phone: '02-577-1343', grade: '우등',
      fare: 17000, headway: '20~30분',
      stops: ['잠실역(직통)', '풍납동', '서울아산병원', '강동구청역', '천호역', '강동역', '길동', '상일초교', '황산'],
      fromAirport: { t1First: '05:50', t1Last: '23:05', t2First: '05:30', t2Last: '22:45' },
      toAirport: { from: '황산·상일동 방면', first: '04:10', last: '20:30' },
      gates: { t1: '1층 4B', t2: '지하 1층 14번' },
      keywords: ['잠실', '천호', '강동', '길동', '상일동', '황산', '명일', '둔촌', '풍납', '아산병원', '송파', '강동구청'],
      note: '강동·상일동 끝까지 가는 노선입니다. 잠실역은 직통으로 먼저 섭니다.'
    },

    /* ------------------------------------------------------ 경기/부천 */
    {
      id: '6014', no: '6014', region: 'gyeonggi', kind: 'day',
      title: '김포공항 · 광명 · 철산',
      carrier: '공항리무진', phone: '02-2664-9898', grade: '우등',
      fare: 16000, headway: '30~40분',
      stops: ['김포공항', '강서면허시험장', '화곡', '서부트럭터미널', '개봉역', '광명사거리역', '철산역', '광명종합터미널'],
      fromAirport: { t1First: '06:29', t1Last: '23:14', t2First: '06:09', t2Last: '22:54' },
      toAirport: { from: '광명·철산 방면', first: '04:30', last: '20:40' },
      gates: { t1: '1층 6A', t2: '지하 1층 24번' },
      keywords: ['김포공항', '광명', '철산', '개봉', '화곡', '강서', '구로', '광명역', '경기'],
      note: '김포공항을 거쳐 광명·철산까지 갑니다. 인천공항과 김포공항 사이만 타면 8,000원입니다.'
    },
    {
      id: '7001', no: '7001', region: 'gyeonggi', kind: 'day',
      title: '부천 · 소사 · 시흥',
      carrier: '선진고속', phone: '031-402-4741', grade: '우등',
      fare: 9200, headway: '35~50분',
      stops: ['시흥ABC행복학습타운', '소새울역', '소사역', '부천소방서', '부천터미널소풍'],
      fromAirport: { t1First: '07:00', t1Last: '22:40', t2First: '06:40', t2Last: '22:20' },
      toAirport: { from: '부천터미널소풍', first: '04:10', last: '21:10' },
      gates: { t1: '1층 8A', t2: '지하 1층 37번' },
      keywords: ['부천', '소사', '소사역', '시흥', '소새울', '부천터미널', '소풍', '대야동', '경기', '7호선'],
      note: '요금이 9,200원으로 저렴합니다. 공항에서는 지정좌석제라 매표소·무인발권기나 티머니GO로 표를 먼저 사야 탑니다.'
    },
    {
      id: '4000', no: '4000', region: 'gyeonggi', kind: 'day',
      title: '수원 · 한일타운 · 인재개발원',
      carrier: '경기공항리무진', phone: '031-269-9500', grade: '우등',
      fare: 16400, headway: '20~40분',
      stops: ['경기도인재개발원', '한일타운', '라마다프라자수원호텔', '동수원(공항버스터미널)'],
      fromAirport: { t1First: '07:10', t1Last: '23:05', t2First: '06:50', t2Last: '22:45' },
      toAirport: { from: '동수원(공항버스터미널)', first: '04:30', last: '20:30' },
      gates: { t1: '1층 8A-2', t2: '지하 1층 36번' },
      keywords: ['수원', '동수원', '한일타운', '인재개발원', '라마다', '경기', '영통', '북수원'],
      note: '2026년 10월 1일 요금 조정으로 성인 16,400원입니다. 심야 N4000은 수원·안양을 잇고 하루 3회만 다닙니다.'
    },

    /* ------------------------------------------------------ 심야 */
    {
      id: 'N6000', no: 'N6000', region: 'night', kind: 'night',
      title: '심야 · 강남고속버스터미널',
      carrier: '공항리무진', phone: '02-2664-9898', grade: '우등',
      fare: 17000, headway: '하루 6회',
      stops: ['송정역', '염창역', '골든서울호텔', '강남고속버스터미널'],
      fromAirport: { t1First: '00:10', t1Last: '04:20', t2First: '23:50', t2Last: '04:00' },
      toAirport: null,
      gates: { t1: '1층 6A', t2: '지하 1층 28번' },
      keywords: ['심야', '강남', '고속버스터미널', '송정', '염창', '김포공항', '야간'],
      note: '자정을 넘겨 인천공항에 도착했을 때 강남으로 가는 유일한 버스입니다. 하루 6회뿐입니다.'
    },
    {
      id: 'N6002', no: 'N6002', region: 'night', kind: 'night',
      title: '심야 · 홍대 · 청량리',
      carrier: '공항리무진', phone: '02-2664-9898', grade: '우등',
      fare: 17000, headway: '하루 6회',
      stops: ['홍대입구역', '포시즌호텔', '흥인지문', '청량리역'],
      fromAirport: { t1First: '00:00', t1Last: '04:40', t2First: '23:40', t2Last: '04:20' },
      toAirport: null,
      gates: { t1: '1층 6A', t2: '지하 1층 30번' },
      keywords: ['심야', '홍대', '홍대입구', '청량리', '동대문', '종로', '포시즌', '야간'],
      note: '홍대와 종로·청량리를 잇는 심야 노선입니다. N6001(서울역)은 2025년 8월 1일 N6002에 통합됐습니다.'
    },
    {
      id: 'N6701', no: 'N6701', region: 'night', kind: 'night',
      title: '심야 · 서울역 · 동대문DDP',
      carrier: 'K공항리무진', phone: '02-2667-0386', grade: '우등',
      fare: 18000, headway: '하루 5회',
      stops: ['마포역', '서울역', '을지로입구역', '동대문디자인플라자(DDP)'],
      fromAirport: { t1First: '23:50', t1Last: '04:40', t2First: '23:30', t2Last: '04:20' },
      toAirport: null,
      gates: { t1: '1층 3B', t2: '지하 1층 18번' },
      keywords: ['심야', '서울역', '동대문', 'DDP', '을지로', '마포', '명동', '야간'],
      note: '23:50부터 새벽 4:40까지 하루 5회. 심야 노선 중 서울역에 서는 유일한 노선입니다.'
    },
    {
      id: 'N6703', no: 'N6703', region: 'night', kind: 'night',
      title: '심야 · 강남 · 잠실 · 광나루',
      carrier: 'K공항리무진', phone: '02-2667-0386', grade: '우등',
      fare: 18000, headway: '하루 6회',
      stops: ['반포서래마을', '삼성역(파르나스)', '잠실롯데월드', '동서울(강변역)', '광나루역'],
      fromAirport: { t1First: '23:40', t1Last: '04:50', t2First: '23:20', t2Last: '04:30' },
      toAirport: null,
      gates: { t1: '1층 3B', t2: '지하 1층 19번' },
      keywords: ['심야', '강남', '잠실', '삼성역', '광나루', '강변역', '동서울', '반포', '야간', '송파'],
      note: '심야 노선 중 가장 늦게까지 다닙니다(T1 막차 04:50). 잠실·강변역 방면은 이 노선뿐입니다.'
    }
  ];

  /* --------------------------------------------------------------- 계산 */
  function findById(id) {
    for (var i = 0; i < ROUTES.length; i++) {
      if (ROUTES[i].id === id) return ROUTES[i];
    }
    return null;
  }

  function regionById(id) {
    for (var i = 0; i < REGIONS.length; i++) {
      if (REGIONS[i].id === id) return REGIONS[i];
    }
    return null;
  }

  function regionLabel(id) {
    var r = regionById(id);
    return r ? r.label : '';
  }

  function isNight(route) {
    return !!route && (route.kind === 'night' || route.region === 'night');
  }

  function countForRegion(id) {
    if (!id || id === 'all') return ROUTES.length;
    var n = 0;
    for (var i = 0; i < ROUTES.length; i++) {
      if (id === 'night' ? isNight(ROUTES[i]) : ROUTES[i].region === id) n++;
    }
    return n;
  }

  function wonText(n) {
    var s = String(Math.round(Number(n) || 0));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  function fareText(route) {
    if (!route) return '';
    return wonText(route.fare);
  }

  /* 시내 출발 정보가 없는 심야 노선은 빈 문자열이 아니라 안내 문구를 돌려줍니다. */
  function toAirportText(route) {
    if (!route || !route.toAirport) return '심야 전용(공항 출발만 운행)';
    return route.toAirport.first + '~' + route.toAirport.last;
  }

  function fromAirportText(route, terminal) {
    if (!route) return '';
    var f = route.fromAirport;
    if (!f) return '';
    var t = terminal === 'T2' ? 't2' : 't1';
    return f[t + 'First'] + '~' + f[t + 'Last'];
  }

  /* 자정을 넘기는 노선인지: T1 막차가 첫차보다 이르면(문자열 비교로는 알 수 없어
     시각 분으로 바꿔) 판단합니다. */
  function crossesMidnight(route) {
    if (!route || !route.fromAirport) return false;
    var last = toMinutes(route.fromAirport.t1Last);
    if (last === null) return false;
    var firsts = [toMinutes(route.fromAirport.t1First), toMinutes(route.fromAirport.t2First)];
    for (var i = 0; i < firsts.length; i++) {
      if (firsts[i] !== null && last < firsts[i]) return true;
    }
    return false;
  }

  function toMinutes(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }

  /* --------------------------------------------------------------- 검색 */
  function searchBlob(route) {
    var parts = [
      route.no, route.id, route.title, route.carrier, route.grade,
      route.stops.join(' '), route.keywords.join(' '), route.note || ''
    ];
    if (isNight(route)) parts.push('심야 야간 심야버스 N');
    parts.push(route.fare + '원', wonText(route.fare));
    return parts.join(' ').toLowerCase();
  }

  function filterRoutes(list, region, query) {
    var items = list || ROUTES;
    var r = region || 'all';
    var tokens = String(query || '').toLowerCase().replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    return items.filter(function (route) {
      if (r !== 'all') {
        if (r === 'night') {
          if (!isNight(route)) return false;
        } else if (route.region !== r) {
          return false;
        }
      }
      if (!tokens.length) return true;
      var blob = searchBlob(route);
      for (var i = 0; i < tokens.length; i++) {
        if (blob.indexOf(tokens[i]) < 0) return false;
      }
      return true;
    });
  }

  g.BusRoutes = {
    UPDATED: UPDATED,
    REGIONS: REGIONS,
    ROUTES: ROUTES,
    findById: findById,
    regionById: regionById,
    regionLabel: regionLabel,
    isNight: isNight,
    countForRegion: countForRegion,
    fareText: fareText,
    toAirportText: toAirportText,
    fromAirportText: fromAirportText,
    crossesMidnight: crossesMidnight,
    toMinutes: toMinutes,
    wonText: wonText,
    searchBlob: searchBlob,
    filterRoutes: filterRoutes
  };

  /* --------------------------------------------------------------- 화면 */
  var state = { region: 'all', query: '' };

  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function esc(text) {
    return String(text === null || typeof text === 'undefined' ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cardHTML(route) {
    var overnight = crossesMidnight(route);
    var toText = toAirportText(route);
    var toMeta = route.toAirport ? route.toAirport.from + ' 출발 · 정류장마다 시각이 다릅니다' : '공항에서 시내로 가는 방향만 운행합니다';
    return '' +
      '<article class="bus__card' + (isNight(route) ? ' bus__card--night' : '') + '" data-bus-id="' + esc(route.id) + '" aria-labelledby="bus-h-' + esc(route.id) + '">' +
        '<header class="bus__head">' +
          '<div class="bus__heading">' +
            '<h3 class="bus__title" id="bus-h-' + esc(route.id) + '">' +
              '<span class="bus__no">' + esc(route.no) + '</span>' + esc(route.title) +
            '</h3>' +
            '<p class="bus__meta">' + esc(route.carrier) + ' · ' + esc(route.grade) + ' · 배차 ' + esc(route.headway) + '</p>' +
          '</div>' +
          '<span class="bus__fare">' + esc(fareText(route)) + '<span class="bus__fare-unit">성인 편도</span></span>' +
        '</header>' +
        '<dl class="bus__facts">' +
          '<div class="bus__fact">' +
            '<dt>공항 → 시내 T1</dt>' +
            '<dd><strong>' + esc(fromAirportText(route, 'T1')) + '</strong>' +
              '<span class="bus__sub">' + esc(route.gates.t1) + ' 승차' + (overnight ? ' · 자정 넘김' : '') + '</span></dd>' +
          '</div>' +
          '<div class="bus__fact">' +
            '<dt>공항 → 시내 T2</dt>' +
            '<dd><strong>' + esc(fromAirportText(route, 'T2')) + '</strong>' +
              '<span class="bus__sub">' + esc(route.gates.t2) + ' 승차</span></dd>' +
          '</div>' +
          '<div class="bus__fact">' +
            '<dt>시내 → 공항</dt>' +
            '<dd><strong>' + esc(toText) + '</strong>' +
              '<span class="bus__sub">' + esc(toMeta) + '</span></dd>' +
          '</div>' +
        '</dl>' +
        '<p class="bus__stops"><span class="bus__stops-label">주요 정류장</span>' + esc(route.stops.join(' · ')) + '</p>' +
        (route.note ? '<p class="bus__note">' + esc(route.note) + '</p>' : '') +
      '</article>';
  }

  function renderChips() {
    var box = el('bus-chips');
    if (!box) return;
    box.innerHTML = REGIONS.map(function (r) {
      var checked = state.region === r.id;
      return '<button type="button" class="chip chip--filter" role="radio" data-bus-region="' + esc(r.id) + '"' +
        ' aria-checked="' + (checked ? 'true' : 'false') + '">' + esc(r.label) +
        '<span class="chip__n">' + countForRegion(r.id) + '</span></button>';
    }).join('');
  }

  function updateCount(shown) {
    var box = el('bus-count');
    if (!box) return;
    var total = ROUTES.length;
    box.textContent = (shown === total ? '전체 ' + total + '개 노선' : shown + '개 / 전체 ' + total + '개 노선') +
      ' · 공항 출발 시각은 평일 기준 · 확인 ' + UPDATED;
  }

  function renderCards() {
    var list = el('bus-list');
    if (!list) return;
    var items = filterRoutes(ROUTES, state.region, state.query);
    list.innerHTML = items.map(cardHTML).join('');
    list.hidden = items.length === 0;
    var empty = el('bus-empty');
    if (empty) empty.hidden = items.length > 0;
    updateCount(items.length);
  }

  function setRegion(region) {
    if (!regionById(region)) region = 'all';
    state.region = region;
    var box = el('bus-chips');
    if (box) {
      var buttons = box.querySelectorAll('[data-bus-region]');
      for (var i = 0; i < buttons.length; i++) {
        var on = buttons[i].getAttribute('data-bus-region') === region;
        buttons[i].setAttribute('aria-checked', on ? 'true' : 'false');
      }
    }
    renderCards();
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    var list = el('bus-list');
    if (!list) return;

    renderChips();
    renderCards();

    var chips = el('bus-chips');
    if (chips) {
      chips.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== chips && !target.getAttribute('data-bus-region')) {
          target = target.parentNode;
        }
        if (!target || target === chips || !target.getAttribute) return;
        setRegion(target.getAttribute('data-bus-region'));
      });
    }

    var input = el('bus-search');
    var clear = el('bus-clear');
    var syncClear = function () {
      if (clear) clear.hidden = !(input && input.value);
    };
    if (input) {
      input.addEventListener('input', function () {
        state.query = input.value;
        syncClear();
        renderCards();
      });
    }
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) {
          input.value = '';
          input.focus();
        }
        state.query = '';
        syncClear();
        renderCards();
      });
    }
    var form = el('bus-form');
    if (form) {
      form.addEventListener('submit', function (event) { event.preventDefault(); });
    }
    syncClear();
  }

  g.BusRoutesUI = { init: init, render: renderCards, state: state };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
