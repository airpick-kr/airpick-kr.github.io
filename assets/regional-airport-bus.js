/* =========================================================================
   이륙보드 · 지방 공항버스·리무진·철도 요금·막차 안내 (RegionalBus)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickRegionalBus)과 화면 연결(RegionalBusUI)을 나눠 둡니다.
     데이터·손익분기 계산은 tests/regional-airport-bus.test.js 에서 검증합니다.
   · 대상: 지방 4개 공항 — 김해(PUS)·제주(CJU)·청주(CJJ)·대구(TAE).
     인천·김포는 airport-access.html(총비용)·night-bus.html(심야·첫차·막차)에서 다룹니다.
   · 공항·목적지 권역·방향(공항→시내 / 시내→공항)·편도/왕복·인원(성인/청소년/어린이)을
     고르면 노선별 예상 총비용을 낮은 순으로 비교하고, 택시(1대 요금)의 1인 분담액과
     택시가 가장 저렴한 대중교통과 같아지는 인원(손익분기)을 계산합니다.
   · 기준 (2026-12-30 확인) — 한국공항공사 각 공항 교통정보(버스·택시·철도),
     부산김해경전철 운임표, 부산광역시 공항리무진 안내(2026-01-05 개편),
     부산광역시 시내버스 요금표, 제주버스정보시스템 요금표·시간표,
     청주시 버스 운임표(2024-11-23)·한국공항공사 청주공항 시외버스 안내,
     대구광역시 시내버스 요금·버스정보(2026-12-29), 코레일 충북선 청주공항역 시간표.
   · 공식 누리집에서 확인하지 못했거나 안내가 서로 다른 값은 추정값으로 꾸미지 않고
     '운행 전 공식 확인 필요' 또는 '공항 미공시'로 표시합니다.
   · 조건은 이 브라우저(localStorage airpick.regbus.v1)에만 저장합니다.
     서버로 보내지 않으며 기존 저장 키는 건드리지 않습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-30';
  var KEY = 'airpick.regbus.v1';
  var VERSION = 1;
  var MAX_PAX = 9;
  var DEFAULTS = { airport: 'PUS', zone: 'seomyeon', dir: 'toCity', trip: 'round', adults: 2, youth: 0, children: 0 };
  var KINDS = [["limousine","리무진"],["express","급행버스"],["bus","시내버스"],["intercity","시외버스"],["rail","경전철·도시철도"],["train","일반철도"]];
  var FACTS = {"updated":"2026-12-30","kimhaeLimousine1":9500,"kimhaeLimousine2":6000,"kimhaeLimousine2Old":7500,"lrtZone1":1600,"lrtZone2":1800,"bus307":1550,"bus3003":2100,"jejuExpressBase":2000,"jejuExpressMax":3000,"jejuLimousine600Max":5500,"jejuLimousine600Jungmun":4500,"jejuLimousine800":5000,"jejuNight800_1":"22:30","jejuNight800_1Last":"23:00","cheongju747":2050,"cheongju747Cash":2100,"b3Osong":2050,"b3Sejong":2350,"cheongjuTaxiBase":4000,"daeguExpress1":1950,"daeguBus":1500,"daeguTaxiBase":4500,"busanTaxiBase":4800,"jejuTaxiBase":4300};
  var AIRPORTS = [{"id":"PUS","code":"PUS","short":"김해","name":"김해국제공항","city":"부산","defaultZone":"seomyeon","summary":"공항리무진 1·2(해운대·서면) · 부산김해경전철 · 시내버스 307·3003 · 시외버스(울산·창원 등)","hoursSummary":"리무진 07:10~21:40 · 경전철 05:31~00:07 · 307번 05:15~23:20","taxiSummary":"일반 4,800원(2km) · 모범 7,500원(3km)","taxiSample":"서면 18,000 · 해운대 25,000 · 남포동 20,000 (공항 안내 예상)","note":"리무진은 현금 불가(버스타고 QR·현장 발권기 카드). 부산역·남포동 가는 리무진은 없다."},{"id":"CJU","code":"CJU","short":"제주","name":"제주국제공항","city":"제주","defaultZone":"seogwipo","summary":"급행 101·102·181·182 · 공항리무진 600·601·800·801 · 심야 800-1 · 간선·지선버스","hoursSummary":"급행 06:40~22:15 · 리무진 600 06:30~22:20 · 심야 800-1 22:30·23:00","taxiSummary":"중형 4,300원(2km) · 심야 23~04시 20%","taxiSample":"제주시내 5,000~6,000 · 중문 약 36,000 · 서귀포 약 45,000 (미터 참고)","note":"2024-10부터 모든 노선버스 현금 불가 — 교통카드 승·하차 태그. 급행은 거리비례 최대 3,000원."},{"id":"CJJ","code":"CJJ","short":"청주","name":"청주국제공항","city":"청주","defaultZone":"osong","summary":"급행 747(오송역) · 광역급행 B3(세종) · 시내 407 · 시외버스(서울·대전) · 충북선 청주공항역","hoursSummary":"747 06:30~23:20 · B3 06:00~22:30 · 시외버스 서울 08:15~19:15","taxiSummary":"동지역 4,000원(1.8km) · 읍면 4,000원(1.12km) · 심야 23~02시 40%","taxiSample":"오송역 약 18,600 · 세종 약 29,900 · 대전 약 41,500 (거리 참고 계산)","note":"시외버스는 반드시 사전 발권. 시내버스는 4번 승강장(GATE 2 앞) 일괄 승차."},{"id":"TAE","code":"TAE","short":"대구","name":"대구국제공항","city":"대구","defaultZone":"dongdaegu","summary":"급행1 · 401·101·719 · 동구8·팔공1·팔공2 · DRT · 구미 리무진·경주·포항·안동 시외버스(2026-12-31 개시 예정)","hoursSummary":"급행1 05:46~22:59 · 401 05:37~22:51 · 719 05:30~22:20","taxiSummary":"중형 4,500원(1.7km) · 모범 6,000원(3km) · 심야 24~02시 30%","taxiSample":"동대구역 약 7,000 · 대구역·동성로 약 11,000 · 팔공산 약 24,000 (참고)","note":"도시철도는 공항까지 직접 오지 않아 1호선 아양교역에서 버스 환승(도보 약 1.8km)."}];
  var ZONES = [
    {"id":"busan_station","airport":"PUS","label":"부산역·초량","detail":"KTX·SRT 부산역, 초량·남포 방면","taxi":null,"taxiKm":17,"taxiNote":"공항 예상요금 미공시(약 2만 원 안팎 — 운행 전 공식 확인 필요)","options":[{"id":"lrt-busan","kind":"rail","label":"부산김해경전철 + 2호선 + 1호선","route":"공항역 → 사상역 → 2호선 서면역 → 1호선 부산역","gate":"국내선 1번 게이트 맞은편 공항역","adult":1800,"youth":1150,"child":0,"min":38,"minText":"약 32~38분(환승 2회)","first":"05:31","last":"00:07","rFirst":null,"rLast":null,"timeNote":"경전철 사상행 05:31~00:07 (가야대행 05:06~23:48)","note":"교통카드 30분 내 환승 2회 무료(2025-09-19 광역환승 추가운임 폐지) · 1회용 승차권은 별도 운임 · 밤에는 사상·서면 환승 막차 확인"}]},
    {"id":"seomyeon","airport":"PUS","label":"서면·부전","detail":"서면역·롯데백화점, 부전시장·부전역","taxi":{"won":18000,"min":45,"official":true,"note":"공항 안내 일반택시 예상(모범 32,400원)"},"taxiKm":15,"options":[{"id":"limousine2","kind":"limousine","label":"공항리무진 2 (서면·부전)","route":"공항 → 주례역 → 동의대역 → 서면역(롯데백화점) → 부전시장 → 부전역","gate":"1층 3번 승강장 (발권 1층 4번 게이트)","adult":6000,"youth":4800,"child":3000,"min":50,"minText":"약 50분","first":"07:20","last":"21:30","rFirst":"06:00","rLast":"20:00","timeNote":"","note":"2026-01-05 개편·인하(7,500→6,000원) · 하루 12회(60~80분 간격) · 현금 불가·무료환승 없음 · 1인 2개·합계 30kg 미만"},{"id":"lrt-seomyeon","kind":"rail","label":"부산김해경전철 + 2호선","route":"공항역 → 사상역 → 2호선 서면역","gate":"국내선 1번 게이트 맞은편 공항역","adult":1600,"youth":1000,"child":0,"min":33,"minText":"약 22~33분(환승 1회)","first":"05:31","last":"00:07","rFirst":null,"rLast":null,"timeNote":"경전철 사상행 05:31~00:07 (가야대행 05:06~23:48)","note":"교통카드 환승 30분 내 2회까지 무료 · 어린이 교통카드 무료 · 1회용 승차권 1,700원"}]},
    {"id":"haeundae","airport":"PUS","label":"해운대·센텀시티","detail":"해운대해수욕장·장산역, 벡스코·신세계 센텀시티","taxi":{"won":25000,"min":70,"official":true,"note":"공항 안내 일반택시 예상(모범 45,000원)"},"taxiKm":28,"options":[{"id":"limousine1","kind":"limousine","label":"공항리무진 1 (해운대·기장)","route":"공항 → 남천동 → 신세계 센텀시티 → 벡스코 → 해운대해수욕장 → 장산역 → (기장)","gate":"1층 3번 승강장 (발권 1층 4번 게이트)","adult":9500,"youth":7600,"child":4800,"min":90,"minText":"약 90분(장산)~110분(기장)","first":"07:10","last":"21:40","rFirst":"05:30","rLast":"19:00","timeNote":"","note":"하루 21회(장산 7·기장 14) · 장산행 07:10~16:50 / 기장행 10:10~21:40 · 시내 출발 장산 05:30~19:00·기장 04:50~16:30 · 현금 불가"},{"id":"lrt-haeundae","kind":"rail","label":"부산김해경전철 + 2호선","route":"공항역 → 사상역 → 2호선 해운대역","gate":"국내선 1번 게이트 맞은편 공항역","adult":1800,"youth":1150,"child":0,"min":68,"minText":"약 68분(환승 1회)","first":"05:31","last":"00:07","rFirst":null,"rLast":null,"timeNote":"경전철 사상행 05:31~00:07","note":"해운대 방면 2호선 밤 막차 약 23:10 — 환승 막차 확인 · 교통카드 환승 무료"},{"id":"bus307","kind":"bus","label":"시내버스 307 (해운대·송정)","route":"공항 → 구포·동래 → 센텀 → 해운대해수욕장 → 송정","gate":"국내선·국제선 1층 2번 승강장","adult":1550,"youth":800,"child":0,"min":null,"minText":"소요 시간 공식 안내 없음","first":"05:15","last":"23:20","rFirst":null,"rLast":null,"timeNote":"공항 국내선 05:15~23:20 (약 25분 간격)","note":"현금 1,700원 · 기내용 수하물(20kg·50×40×20cm)만 반입 가능"}]},
    {"id":"gwangalli","airport":"PUS","label":"광안리·남천동","detail":"광안리해수욕장, 광안역·금련산역, 남천동","taxi":{"won":25000,"min":70,"official":true,"note":"공항 안내 일반택시 예상(모범 45,000원)"},"taxiKm":26,"options":[{"id":"limousine1-namcheon","kind":"limousine","label":"공항리무진 1 (남천동 하차)","route":"공항 → 더비치푸르지오써밋(남천동) 하차 → 광안리 방면 도보·버스","gate":"1층 3번 승강장 (발권 1층 4번 게이트)","adult":9500,"youth":7600,"child":4800,"min":60,"minText":"남천동까지 약 60분 + 도보·버스","first":"07:10","last":"21:40","rFirst":"05:30","rLast":"19:00","timeNote":"","note":"남천동 정류장 하차 · 광안리행 직결 리무진 없음 · 현금 불가"},{"id":"lrt-gwangalli","kind":"rail","label":"부산김해경전철 + 2호선","route":"공항역 → 사상역 → 2호선 금련산역·광안역","gate":"국내선 1번 게이트 맞은편 공항역","adult":1800,"youth":1150,"child":0,"min":55,"minText":"약 53~60분(환승 1회)","first":"05:31","last":"00:07","rFirst":null,"rLast":null,"timeNote":"경전철 사상행 05:31~00:07","note":"금련산역 하차 → 광안리해수욕장 도보 약 10분"}]},
    {"id":"nampo","airport":"PUS","label":"남포동·자갈치","detail":"자갈치시장, 남포역, 태종대 방면","taxi":{"won":20000,"min":60,"official":true,"note":"공항 안내 일반택시 예상(모범 36,000원)"},"taxiKm":17,"options":[{"id":"bus3003","kind":"bus","label":"시내급행 3003 (자갈치·태종대)","route":"공항 → 사상·하단 → 자갈치 → 남포 → 태종대","gate":"국내선·국제선 1층 2번 승강장","adult":2100,"youth":1350,"child":0,"min":null,"minText":"소요 시간 공식 안내 없음","first":"05:00","last":"21:30","rFirst":null,"rLast":null,"timeNote":"05:00~21:30 (한국공항공사 안내)","note":"좌석버스(급행) 운임 · 현금 2,200원 · 3003번은 자갈치·태종대 방면"},{"id":"lrt-nampo","kind":"rail","label":"부산김해경전철 + 2호선 + 1호선","route":"공항역 → 사상역 → 2호선 서면역 → 1호선 남포역","gate":"국내선 1번 게이트 맞은편 공항역","adult":1800,"youth":1150,"child":0,"min":56,"minText":"약 56분(환승 2회)","first":"05:31","last":"00:07","rFirst":null,"rLast":null,"timeNote":"경전철 사상행 05:31~00:07","note":"교통카드 환승 30분 내 2회 무료 · 남포·자갈치 방면"}]},
    {"id":"ulsan","airport":"PUS","label":"울산","detail":"울산 시내·신복로터리, 언양·통도사 경유","taxi":null,"taxiKm":55,"taxiNote":"시외할증 30% 적용 · 공항 예상요금 미공시 — 운행 전 공식 확인 필요","options":[{"id":"intercity-ulsan","kind":"intercity","label":"시외버스 울산행","route":"공항 → 석계·통도사·언양 → 신복로터리 → 울산","gate":"국내선 1층 4번·국제선 1층 5번 승강장","adult":8800,"youth":null,"child":null,"min":null,"minText":"소요 시간 공식 안내 없음","first":null,"last":null,"rFirst":null,"rLast":null,"timeNote":"한국공항공사 안내 경유편 07:55·11:55·15:45·20:25 — 운행 전 공식 확인 필요","note":"사전 발권 필요(버스타고) · 청소년·어린이 운임은 운수사 확인"}]},
    {"id":"changwon","airport":"PUS","label":"창원·마산","detail":"창원시외터미널·마산시외터미널·마산역","taxi":null,"taxiKm":35,"taxiNote":"시외할증 30% 적용 · 공항 예상요금 미공시 — 운행 전 공식 확인 필요","options":[{"id":"intercity-changwon","kind":"intercity","label":"시외버스 창원·마산행 (세인공항리무진)","route":"공항 → 남산동·창원병원 → 창원시외터미널 → 마산시외터미널 → 마산역","gate":"국내선·국제선 1층 4번 승강장","adult":9100,"youth":null,"child":null,"min":null,"minText":"소요 시간 공식 안내 없음","first":"06:25","last":"22:05","rFirst":null,"rLast":null,"timeNote":"공항 국제선 기준 06:25~22:05 (주중 40회·주말 34회)","note":"사전 발권(버스타고) · 세인공항리무진 055-299-9900 · 청소년·어린이 운임은 운수사 확인"}]},
    {"id":"jeju_city","airport":"CJU","label":"제주시내·연동·원도심","detail":"연동·노형, 동문시장·중앙로·제주시청","taxi":{"won":6000,"min":20,"official":false,"note":"미터 참고치 — 연동·노형 약 5,000원, 동문시장·원도심 약 6,000원"},"taxiKm":4,"options":[{"id":"bus-jeju","kind":"bus","label":"간선·지선버스 (315·365번 등)","route":"GATE 5 앞 연동·노형 / GATE 2 앞 원도심·동문시장","gate":"GATE 5 앞(연동·노형) · GATE 2 앞(원도심)","adult":1150,"youth":850,"child":350,"min":18,"minText":"약 15~20분","first":null,"last":null,"rFirst":null,"rLast":null,"timeNote":"노선별 첫차·막차는 제주버스정보시스템 확인","note":"교통카드 전용(2024-10 현금 폐지) · 청소년·어린이 카드에 나이 등록 필요 · 단일요금 1,150원"},{"id":"night-jeju","kind":"bus","label":"제주시내 심야버스 (22:00~00:25)","route":"GATE 2 앞 → 용담·제주시청·중앙로·제주대 방면","gate":"GATE 2 앞 ③ 일반·심야버스","adult":1150,"youth":850,"child":350,"min":20,"minText":"약 15~25분","first":"22:00","last":"00:25","rFirst":null,"rLast":null,"timeNote":"22:00~00:25 (평일 26회·휴일 19회)","note":"서귀포행 아님 · 3003·3004(심야)는 평일 2회 · 택시 심야할증 23~04시 20%"}]},
    {"id":"aewol","airport":"CJU","label":"애월","detail":"애월읍·곽지·한담 해안 (서부 해안)","taxi":{"won":20000,"min":35,"official":false,"note":"거리 약 22~25km·미터 참고치(공항 미공시)"},"taxiKm":22,"options":[{"id":"express102","kind":"express","label":"급행 102 (일주서로)","route":"공항 → 애월 → 한림 → 고산 → 대정 → 서귀포","gate":"GATE 2·4 앞 서부 급행 정류장 (현장 안내판 확인)","adult":2000,"youth":1600,"child":1000,"min":35,"minText":"애월 약 35분 · 한림 약 50분","first":"06:55","last":"21:35","rFirst":null,"rLast":null,"timeNote":"06:55~21:35 (하루 21회) · 심야 22:40 1회","note":"20km까지 2,000원 · 20km 초과 5km마다 200원 추가(최대 3,000원) · 하차 태그 필수 · 현금 불가"}]},
    {"id":"jungmun","airport":"CJU","label":"중문관광단지","detail":"여미지식물원, 중문 호텔단지, 제주국제컨벤션센터, 대포항","taxi":{"won":36000,"min":62,"official":false,"note":"미터 참고치(약 36,000원, 55분~1시간 10분)"},"taxiKm":32,"options":[{"id":"limousine600","kind":"limousine","label":"공항리무진 600 (중문·서귀포칼호텔)","route":"공항 → 제주 썬호텔 → 동광환승 → 여미지 → 중문 호텔 → 컨벤션센터 → 서귀포칼호텔","gate":"GATE 5 앞 리무진 정류장","adult":4500,"youth":3600,"child":2250,"min":55,"minText":"여미지 약 55분 · 컨벤션센터 1시간 11분 · 서귀포칼 1시간 43분","first":"06:30","last":"22:20","rFirst":"06:37","rLast":"21:43","timeNote":"","note":"601번(06:00~21:02, 컨벤션센터)과 교대 · 중고생 20%·초등생 50% 할인 · 구간별 1,300~5,500원 · 하루 20회"},{"id":"express182-jungmun","kind":"express","label":"급행 182 (평화로 경유)","route":"공항 → 신제주로터리 → 동광 → 창천 → 중문 → 서귀포","gate":"GATE 4 앞 ⑤ 급행(평화로)","adult":3000,"youth":2400,"child":1500,"min":55,"minText":"중문 약 55분 · 서귀포 약 1시간 30분","first":"06:45","last":"21:30","rFirst":null,"rLast":null,"timeNote":"","note":"20km 초과 거리 요금 포함 최대 3,000원 · 하차 태그 필수 · 하루 19회"}]},
    {"id":"seogwipo","airport":"CJU","label":"서귀포시내","detail":"서귀포버스터미널·서귀포등기소, 중앙로터리","taxi":{"won":45000,"min":80,"official":false,"note":"미터 참고치(약 45,000원, 1시간 15분~1시간 30분)"},"taxiKm":40,"options":[{"id":"express181","kind":"express","label":"급행 181 (5·16도로)","route":"공항 → 제주시청 → 성판악 → 서귀포등기소 → 중문 → 평화로 → 공항(순환)","gate":"GATE 1 앞 ② 급행(5·16도로)","adult":3000,"youth":2400,"child":1500,"min":76,"minText":"약 76~90분","first":"06:40","last":"22:15","rFirst":null,"rLast":null,"timeNote":"","note":"하루 19회 · 20km 초과 거리 요금 포함 최대 3,000원 · 하차 태그 필수"},{"id":"express182","kind":"express","label":"급행 182 (평화로·중문 경유)","route":"공항 → 중문 → 서귀포 → 5·16도로 → 공항(순환)","gate":"GATE 4 앞 ⑤ 급행(평화로)","adult":3000,"youth":2400,"child":1500,"min":90,"minText":"약 90분","first":"06:45","last":"21:30","rFirst":null,"rLast":null,"timeNote":"","note":"하루 19회 · 최대 3,000원 · 하차 태그 필수"},{"id":"limousine800","kind":"limousine","label":"공항리무진 800 (서귀포버스터미널)","route":"공항 → 신제주로터리 → 정존마을 → 평화로 → 서귀포버스터미널","gate":"GATE 4 앞 ⑤ (제주국제공항5·평화로)","adult":5000,"youth":4000,"child":2500,"min":80,"minText":"약 1시간 20분","first":"06:50","last":"20:15","rFirst":null,"rLast":null,"timeNote":"","note":"하루 14회 · 구간별 1,300~5,000원 · 중문 미경유 · 교통카드 전용"},{"id":"limousine801","kind":"limousine","label":"공항리무진 801 (서귀포등기소)","route":"공항 → 신제주로터리 → 평화로 → 서귀포등기소","gate":"GATE 4 앞 ⑤","adult":5000,"youth":4000,"child":2500,"min":80,"minText":"약 1시간 20분","first":"07:10","last":"21:35","rFirst":null,"rLast":null,"timeNote":"","note":"하루 15회 · 구간별 1,300~5,000원 · 서귀포에서 공항 갈 때 저녁 편은 공항 경유 여부 확인"},{"id":"limousine800-1","kind":"limousine","label":"심야 800-1 (서귀포등기소)","route":"공항 → 신제주로터리 → 평화로 → 서귀포등기소","gate":"GATE 4 앞 ⑤","adult":5000,"youth":4000,"child":2500,"min":60,"minText":"약 1시간 (등기소 23:30·00:00 도착)","first":"22:30","last":"23:00","rFirst":null,"rLast":null,"timeNote":"","note":"하루 2회(22:30·23:00) · 중문 미경유 · 23시 이후 서귀포행 버스 없음"}]},
    {"id":"seongsan","airport":"CJU","label":"성산일출봉","detail":"성산일출봉·성산항, 함덕·김녕·세화 경유","taxi":{"won":44000,"min":90,"official":false,"note":"미터 참고치(약 44,000원, 1시간 25분~1시간 35분)"},"taxiKm":47,"options":[{"id":"express101","kind":"express","label":"급행 101 (일주동로)","route":"공항 → 함덕 → 김녕 → 세화 → 성산일출봉 → 표선 → 서귀포","gate":"GATE 1 앞 ② 급행(일주동로)","adult":3000,"youth":2400,"child":1500,"min":95,"minText":"성산 약 95분 (함덕 46분·김녕 61분·세화 77분)","first":"06:55","last":"21:38","rFirst":null,"rLast":null,"timeNote":"","note":"하루 19회 · 심야 22:40 1회(함덕·세화·고성 방면) · 최대 3,000원 · 하차 태그 필수"},{"id":"express111","kind":"express","label":"급행 111 (성산·섬 안쪽)","route":"공항 → 제주시청 → 남조로 → 성산일출봉 입구 → 성산포항","gate":"GATE 1 앞 ② 급행","adult":3000,"youth":2400,"child":1500,"min":85,"minText":"약 1시간 25분","first":null,"last":null,"rFirst":null,"rLast":null,"timeNote":"40~77분 간격 — 시간표는 제주버스정보시스템 확인","note":"최대 3,000원 · 하차 태그 필수"}]},
    {"id":"cheongju_city","airport":"CJJ","label":"청주 시내·가경터미널","detail":"청주 시외·고속버스터미널, 가경동, 청주역 방면","taxi":{"won":18000,"min":32,"official":false,"note":"거리 약 18~20km·미터 참고 계산(공항 미공시)"},"taxiKm":19,"options":[{"id":"express747-city","kind":"express","label":"급행 747 (시외·고속버스터미널 경유)","route":"공항 → 청주 시외·고속버스터미널 → 오송역","gate":"4번 승강장 (GATE 2 앞)","adult":2050,"youth":1650,"child":1000,"min":48,"minText":"시외·고속버스터미널 약 45~55분 · 오송역 70~75분","first":"06:30","last":"23:20","rFirst":null,"rLast":null,"timeNote":"","note":"현금 2,100원 · 하루 28회 · 급행형 운임(2024-11-23 적용)"},{"id":"bus407","kind":"bus","label":"시내버스 407 (신탄진·청주 시내)","route":"공항 → 청주 시내 → 신탄진","gate":"4번 승강장 (GATE 2 앞)","adult":1650,"youth":null,"child":null,"min":null,"minText":"소요 시간 공식 안내 없음","first":"06:00","last":"22:07","rFirst":null,"rLast":null,"timeNote":"","note":"현금 1,700원 · 청소년·어린이 운임은 청주시 확인 · 청주 시내 방면 일반버스"}]},
    {"id":"osong","airport":"CJJ","label":"오송역 (KTX·SRT)","detail":"KTX·SRT 오송역, 청주 시외·고속버스터미널 경유","taxi":{"won":18600,"min":33,"official":false,"note":"거리 약 24km·주간 중형 참고 계산(공항 미공시)"},"taxiKm":24,"options":[{"id":"express747-osong","kind":"express","label":"급행 747 (오송역)","route":"공항 → 청주 시외·고속버스터미널 → KTX 오송역","gate":"4번 승강장 (GATE 2 앞)","adult":2050,"youth":1650,"child":1000,"min":72,"minText":"70~75분","first":"06:30","last":"23:20","rFirst":"06:10","rLast":"22:15","timeNote":"","note":"현금 2,100원 · 공항 28회·오송역 29회 · 오송역 5·6번 정류장 · 하루 시간대별 배차 차이 큼"},{"id":"b3-osong","kind":"express","label":"광역급행 B3 (오송역 경유)","route":"공항 → 오송역 → 세종터미널 (오송역 종료 단축편 포함)","gate":"4번 승강장 (여객터미널·제1주차장 사이)","adult":2050,"youth":1650,"child":1000,"min":null,"minText":"소요 시간 미표기(세종까지 90~100분)","first":"06:00","last":"22:30","rFirst":null,"rLast":null,"timeNote":"06:00~22:30 (오송역 종료 21:50·22:10·22:30)","note":"공항↔오송역 카드 2,050원·현금 2,100원 · 세종까지 2,350원 · 하루 44회"}]},
    {"id":"sejong","airport":"CJJ","label":"세종터미널","detail":"세종고속시외버스터미널, 세종시청·정부청사 방면","taxi":{"won":29900,"min":48,"official":false,"note":"거리 약 40km·시외할증 20% 포함 참고 계산(공항 미공시)"},"taxiKm":40,"options":[{"id":"b3-sejong","kind":"express","label":"광역급행 B3 (오송역 경유)","route":"공항 → 오송역 → 세종터미널","gate":"4번 승강장 (여객터미널·제1주차장 사이)","adult":2350,"youth":1900,"child":1150,"min":95,"minText":"90~100분","first":"06:00","last":"21:30","rFirst":"06:00","rLast":"22:00","timeNote":"","note":"현금 2,400원 · 하루 44회 · 오송역 경유 · 세종 구간별 운임(청소년 1,900·어린이 1,150원)"}]},
    {"id":"daejeon","airport":"CJJ","label":"대전 복합·유성","detail":"대전복합터미널, 유성터미널, 충북선 대전역","taxi":{"won":41500,"min":63,"official":false,"note":"거리 약 55km·시외할증 20%·통행료 포함 참고 계산(공항 미공시)"},"taxiKm":55,"options":[{"id":"intercity-yuseong","kind":"intercity","label":"시외버스 유성터미널","route":"공항 → 유성시외버스터미널","gate":"2번 승강장","adult":7200,"youth":null,"child":null,"min":null,"minText":"소요 시간 미표기","first":"06:30","last":"22:05","rFirst":null,"rLast":null,"timeNote":"","note":"하루 14회 · 사전 발권 필요 · 유성 공항행 05:10~20:35"},{"id":"intercity-daejeon","kind":"intercity","label":"시외버스 대전복합터미널","route":"공항 → 대전복합터미널","gate":"2번 승강장","adult":6500,"youth":null,"child":null,"min":null,"minText":"소요 시간 미표기","first":"10:50","last":"18:05","rFirst":null,"rLast":null,"timeNote":"","note":"하루 3회 · 사전 발권 필요"},{"id":"train-daejeon","kind":"train","label":"무궁화호 청주공항역 → 대전역 (충북선)","route":"청주공항역 → 대전역","gate":"청주공항역(청사에서 약 600m) · 승차권은 공항 안내데스크 위탁발매소","adult":3900,"youth":null,"child":null,"min":55,"minText":"54~60분","first":null,"last":null,"rFirst":null,"rLast":null,"timeNote":"청주공항역 대전행 1일 9회 (06:54~22:38) — 코레일 시간표 확인","note":"3,900원~ · ITX-마음 일부 · 청소년·어린이 운임은 코레일 확인"}]},
    {"id":"seoul","airport":"CJJ","label":"서울 강남·남부터미널","detail":"강남 센트럴시티, 서울남부터미널, 충북선 서울역","taxi":null,"taxiKm":130,"taxiNote":"약 130km — 공항 예상요금 미공시(시외할증·통행료 별도), 운행 전 공식 확인 필요","options":[{"id":"intercity-gangnam","kind":"intercity","label":"시외버스 강남 센트럴시티","route":"공항 → 강남 센트럴시티","gate":"1번 승강장","adult":14000,"youth":null,"child":null,"min":null,"minText":"소요 시간 미표기","first":"08:15","last":"17:25","rFirst":null,"rLast":null,"timeNote":"","note":"하루 8회 · 사전 발권 필요 · 043-234-2752"},{"id":"intercity-nambu","kind":"intercity","label":"시외버스 서울남부터미널","route":"공항 → 서울남부터미널","gate":"1번 승강장","adult":14000,"youth":null,"child":null,"min":null,"minText":"소요 시간 미표기","first":"08:25","last":"19:15","rFirst":null,"rLast":null,"timeNote":"","note":"하루 3회 · 사전 발권 필요"},{"id":"train-seoul","kind":"train","label":"무궁화호 청주공항역 → 서울역 (충북선)","route":"청주공항역 → 서울역","gate":"청주공항역(청사에서 약 600m)","adult":9700,"youth":null,"child":null,"min":122,"minText":"2시간 2분","first":null,"last":null,"rFirst":null,"rLast":null,"timeNote":"1일 1회 (10:34 출발 → 12:36 도착)","note":"9,700원~ · 충북선 무궁화호 · 운행 전 코레일 확인"}]},
    {"id":"dongdaegu","airport":"TAE","label":"동대구역 (KTX)","detail":"동대구역·복합환승센터, 아양교역, 동구청","taxi":{"won":7000,"min":13,"official":false,"note":"약 4km·주간 중형 실측 참고(공항 미공시, 6,700~7,100원)"},"taxiKm":4,"options":[{"id":"express1-dongdaegu","kind":"express","label":"급행 1 (동대구역·계명대)","route":"공항 → 동구청 → 동대구역지하도1 → 칠성시장 → 2·28기념중앙공원 → 대실역","gate":"3번 게이트 앞 대구국제공항(건너편)","adult":1950,"youth":1100,"child":650,"min":13,"minText":"약 12~15분","first":"05:46","last":"22:59","rFirst":"05:45","rLast":"23:27","timeNote":"","note":"13분 간격·하루 80회(명절 17분·57회) · 현금 2,200원 · 동대구역지하도2에서 공항행 승차"},{"id":"bus401-dongdaegu","kind":"bus","label":"일반 401 (동대구역·수성못)","route":"공항 → 동구청 → 동대구역지하도1 → 대구역 → 약령시 → 수성못 → 범물동","gate":"3번 게이트 앞 대구국제공항(건너편)","adult":1500,"youth":850,"child":400,"min":15,"minText":"약 15분","first":"05:37","last":"22:51","rFirst":"05:40","rLast":"23:25","timeNote":"","note":"11분 간격·하루 96회 · 현금 1,700원 · 동대구역지하도2에서 공항행 승차"},{"id":"bus101-dongdaegu","kind":"bus","label":"일반 101 (동대구역·중앙로)","route":"공항 → 봉무공원 → 동대구역지하도 → 신천역 → 대구역","gate":"3번 게이트 앞 대구국제공항(건너편)","adult":1500,"youth":850,"child":400,"min":18,"minText":"약 15~20분","first":"05:31","last":"22:40","rFirst":null,"rLast":null,"timeNote":"","note":"대구시 버스정보 2026-12-29 기준(한국공항공사 안내 06:10~21:00과 다름 — 운행 전 확인) · 현금 1,700원"}]},
    {"id":"downtown","airport":"TAE","label":"대구역·동성로·반월당","detail":"대구역, 동성로, 반월당, 2·28기념중앙공원","taxi":{"won":11000,"min":22,"official":false,"note":"약 8km·미터 참고 계산(공항 미공시)"},"taxiKm":8,"options":[{"id":"express1-downtown","kind":"express","label":"급행 1 (2·28기념중앙공원·계명대)","route":"공항 → 동대구역 → 칠성시장 → 2·28기념중앙공원 → 큰장네거리 → 서구청","gate":"3번 게이트 앞 대구국제공항(건너편)","adult":1950,"youth":1100,"child":650,"min":22,"minText":"약 20~25분","first":"05:46","last":"22:59","rFirst":null,"rLast":null,"timeNote":"","note":"13분 간격·하루 80회 · 현금 2,200원"},{"id":"bus401-downtown","kind":"bus","label":"일반 401 (대구역·약령시)","route":"공항 → 동대구역 → 대구역 → 약령시 → 반월당역 → 수성못","gate":"3번 게이트 앞 대구국제공항(건너편)","adult":1500,"youth":850,"child":400,"min":25,"minText":"약 25분","first":"05:37","last":"22:51","rFirst":null,"rLast":null,"timeNote":"","note":"11분 간격·하루 96회 · 현금 1,700원"},{"id":"bus101-downtown","kind":"bus","label":"일반 101 (대구역·중앙로)","route":"공항 → 동대구역 → 신천역 → 대구역 → 중앙로","gate":"3번 게이트 앞 대구국제공항(건너편)","adult":1500,"youth":850,"child":400,"min":25,"minText":"약 20~25분","first":"05:31","last":"22:40","rFirst":null,"rLast":null,"timeNote":"","note":"대구시 버스정보 기준 · 현금 1,700원"}]},
    {"id":"suseong","airport":"TAE","label":"수성못·범물","detail":"수성못(수성랜드), 중동시장, 범물동","taxi":{"won":13000,"min":28,"official":false,"note":"약 11km·미터 참고 계산(공항 미공시)"},"taxiKm":11,"options":[{"id":"bus401-suseong","kind":"bus","label":"일반 401 (수성못·범물동)","route":"공항 → 동대구역 → 대구역 → 약령시 → 수성못 → 범물동","gate":"3번 게이트 앞 대구국제공항(건너편)","adult":1500,"youth":850,"child":400,"min":28,"minText":"약 25~30분","first":"05:37","last":"22:51","rFirst":null,"rLast":null,"timeNote":"","note":"11분 간격·하루 96회 · 현금 1,700원 · 수성못(수성랜드)·범물동 방면"}]},
    {"id":"chilgok","airport":"TAE","label":"칠곡·태전·경북대","detail":"태전역, 팔달시장, 경북대북문, 영진전문대, 칠곡운암역","taxi":{"won":16000,"min":28,"official":false,"note":"약 14km·미터 참고 계산(공항 미공시)"},"taxiKm":14,"options":[{"id":"bus719-chilgok","kind":"bus","label":"일반 719 (칠곡·태전·경북대)","route":"공항 → 경북대북문 → 침산초교 → 팔달시장 → 태전역 → 영남대","gate":"3번 게이트 앞 대구국제공항","adult":1500,"youth":850,"child":400,"min":30,"minText":"약 30분","first":"05:30","last":"22:20","rFirst":null,"rLast":null,"timeNote":"","note":"평일 12분·휴일 15분 · 현금 1,700원 · 방촌시장·율하역·영남대 방면"}]},
    {"id":"palgong","airport":"TAE","label":"팔공산·동화사·갓바위","detail":"동화사, 갓바위, 이시아폴리스, 공산댐","taxi":{"won":24000,"min":38,"official":false,"note":"약 20km·미터 참고 계산(공항 미공시)"},"taxiKm":20,"options":[{"id":"express1-palgong","kind":"express","label":"급행 1 (동화사·대구시민안전테마파크)","route":"대구국제공항앞 → 불로전통시장 → 이시아폴리스 → 공산댐 → 동화사입구","gate":"3번 게이트 앞 대구국제공항앞(건너편 아님)","adult":1950,"youth":1100,"child":650,"min":40,"minText":"약 35~45분","first":"05:52","last":"23:33","rFirst":null,"rLast":null,"timeNote":"대구국제공항앞 승차 05:52~23:33 (2026-12-29 대구시 버스정보)","note":"13분 간격 · 현금 2,200원 · 동화사·대구시민안전테마파크 방면"},{"id":"bus401-palgong","kind":"bus","label":"일반 401 (동화사·갓바위)","route":"대구국제공항앞 → 불로전통시장 → 공산댐 → 갓바위","gate":"3번 게이트 앞 대구국제공항앞(건너편 아님)","adult":1500,"youth":850,"child":400,"min":40,"minText":"약 35~45분","first":"05:51","last":"23:36","rFirst":null,"rLast":null,"timeNote":"대구국제공항앞 승차 05:51~23:36 (2026-12-29 대구시 버스정보)","note":"11분 간격 · 현금 1,700원 · 갓바위 방면"},{"id":"bus-palgong1","kind":"bus","label":"팔공 1 (동화사)","route":"공항 → 아양교역 → 동구청 → 평화시장 → 칠성시장역 → 공산댐 → 동화사","gate":"3번 게이트 앞 대구국제공항","adult":1500,"youth":850,"child":400,"min":45,"minText":"약 40분","first":"05:55","last":"20:50","rFirst":null,"rLast":null,"timeNote":"","note":"한국공항공사 안내 05:55~20:50 · 현금 1,700원 · 동화사 방면"}]},
    {"id":"gumi","airport":"TAE","label":"구미·김천","detail":"구미 종합터미널·공단·복지터미널","taxi":null,"taxiKm":60,"taxiNote":"시계외 할증 35% · 공항 예상요금 미공시 — 운행 전 공식 확인 필요","options":[{"id":"limousine-gumi","kind":"limousine","label":"구미행 리무진","route":"공항 → 구미 복지터미널 → 구미 공단터미널 → 구미 종합터미널","gate":"여객청사 3번 게이트 앞","adult":8000,"youth":null,"child":null,"min":60,"minText":"약 1시간","first":"08:00","last":"21:30","rFirst":null,"rLast":null,"timeNote":"08:00·10:00·12:00·16:00·18:30·20:05·21:30 (하루 7회)","note":"054-452-1300 · 청소년·어린이 운임은 운수사 확인"}]},
    {"id":"yeongnam","airport":"TAE","label":"경주·포항·안동·거창","detail":"경주(황리단길)·포항·안동(하회마을)·거창·상주·점촌·군위","taxi":null,"taxiKm":90,"taxiNote":"시계외 할증 35% · 공항 예상요금 미공시 — 운행 전 공식 확인 필요","options":[{"id":"intercity-gyeongju","kind":"intercity","label":"시외버스 경주행","route":"공항 → 황리단길 → 경주시외버스터미널","gate":"국제선 3번 게이트 앞","adult":8000,"youth":null,"child":null,"min":null,"minText":"소요 시간 미표기","first":"07:50","last":"15:00","rFirst":null,"rLast":null,"timeNote":"07:50~15:00 (2026-12-31 운행 개시 예정)","note":"금아리무진·천마고속 053-751-7001 · 청소년·어린이 운임은 운수사 확인"},{"id":"intercity-pohang","kind":"intercity","label":"시외버스 포항행","route":"공항 → 영일대해수욕장 → 포항시외버스터미널","gate":"국제선 3번 게이트 앞","adult":10000,"youth":null,"child":null,"min":null,"minText":"소요 시간 미표기","first":"07:20","last":"14:30","rFirst":null,"rLast":null,"timeNote":"07:20~14:30 (2026-12-31 운행 개시 예정)","note":"금아리무진·천마고속 053-751-7001"},{"id":"intercity-andong","kind":"intercity","label":"시외버스 안동행","route":"공항 → 하회마을 → 안동역","gate":"국제선 3번 게이트 앞","adult":10500,"youth":null,"child":null,"min":null,"minText":"소요 시간 미표기","first":"08:00","last":"15:40","rFirst":null,"rLast":null,"timeNote":"08:00~15:40 (2026-12-31 운행 개시 예정)","note":"경북고속 053-355-1241"},{"id":"intercity-geochang","kind":"intercity","label":"시외버스 거창행","route":"동대구역 → 공항 → 거창","gate":"국제선 3번 게이트 앞","adult":9000,"youth":null,"child":null,"min":null,"minText":"소요 시간 미표기","first":"10:00","last":"20:00","rFirst":null,"rLast":null,"timeNote":"10:00·15:00·20:00 (하루 3회)","note":"053-355-1241"},{"id":"intercity-sangju","kind":"intercity","label":"시외버스 상주·점촌행","route":"동대구역 → 공항 → 경북대 상주캠퍼스 → 상주 → 점촌","gate":"국제선 3번 게이트 앞","adult":7700,"youth":null,"child":null,"min":null,"minText":"소요 시간 미표기","first":"11:20","last":"19:00","rFirst":null,"rLast":null,"timeNote":"11:20·19:00 (하루 2회)","note":"상주 8,400원·점촌 11,500원 · 진안고속 053-354-7331"},{"id":"drt-gunwi","kind":"bus","label":"DRT 군위행","route":"공항 → 군위","gate":"국제선 GATE 1~2 사이","adult":1500,"youth":null,"child":null,"min":null,"minText":"소요 시간 미표기","first":"07:50","last":"17:50","rFirst":null,"rLast":null,"timeNote":"07:50·09:20·10:50·13:20·14:50·16:20·17:50","note":"수요응답형(DRT) 2026-12-28 등록 · 현금 1,700원 · 이용 방법은 대구시 안내 확인"}]},
  ];
  for (var _ai = 0; _ai < AIRPORTS.length; _ai++) { AIRPORTS[_ai]._order = _ai; }
  var _zoneOrder = {}; for (var _zi = 0; _zi < ZONES.length; _zi++) { _zoneOrder[ZONES[_zi].id] = _zi; }

  var HAS = Object.prototype.hasOwnProperty;

  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원명]/g, '');
    if (!text) return 0;
    var n = parseFloat(text);
    return isFinite(n) ? n : 0;
  }

  function clampInt(value, min, max, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    var n = Math.round(toNumber(value));
    if (!isFinite(n)) n = fallback;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatWon(n) {
    var value = Math.round(toNumber(n));
    var sign = value < 0 ? '-' : '';
    return sign + String(Math.abs(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  function airportById(id) {
    for (var i = 0; i < AIRPORTS.length; i++) if (AIRPORTS[i].id === id) return AIRPORTS[i];
    return AIRPORTS[0];
  }

  function zoneById(id) {
    for (var i = 0; i < ZONES.length; i++) if (ZONES[i].id === id) return ZONES[i];
    return null;
  }

  function zonesByAirport(airportId) {
    var out = [];
    for (var i = 0; i < ZONES.length; i++) if (ZONES[i].airport === airportId) out.push(ZONES[i]);
    return out;
  }

  function kindLabel(kind) {
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i][0] === kind) return KINDS[i][1];
    return kind || '';
  }

  function normalizeCond(input) {
    var src = input || {};
    var ap = airportById(String(src.airport || DEFAULTS.airport));
    var zone = src.zone ? zoneById(String(src.zone)) : null;
    if (!zone || zone.airport !== ap.id) zone = zoneById(ap.defaultZone) || zonesByAirport(ap.id)[0];
    var dir = src.dir === 'toAirport' ? 'toAirport' : 'toCity';
    var trip = src.trip === 'oneway' ? 'oneway' : 'round';
    return {
      airport: ap.id,
      zone: zone.id,
      dir: dir,
      trip: trip,
      adults: clampInt(src.adults, 0, MAX_PAX, DEFAULTS.adults),
      youth: clampInt(src.youth, 0, MAX_PAX, DEFAULTS.youth),
      children: clampInt(src.children, 0, MAX_PAX, DEFAULTS.children)
    };
  }

  function optionFares(o) {
    return {
      youth: (o.youth === null || o.youth === undefined) ? o.adult : o.youth,
      child: (o.child === null || o.child === undefined) ? o.adult : o.child,
      youthListed: !(o.youth === null || o.youth === undefined),
      childListed: !(o.child === null || o.child === undefined)
    };
  }

  function paxLabel(cond) {
    var parts = [];
    if (cond.adults > 0) parts.push('성인 ' + cond.adults + '명');
    if (cond.youth > 0) parts.push('청소년 ' + cond.youth + '명');
    if (cond.children > 0) parts.push('어린이 ' + cond.children + '명');
    if (!parts.length) return '인원 0명';
    return parts.join(' · ');
  }

  /* 노선의 첫차·막차 문구 — 방향(공항 출발 / 시내 출발)에 따라 다릅니다. */
  function timeText(o, dir) {
    if (dir === 'toAirport') {
      if (o.rFirst && o.rLast) return o.rFirst + '~' + o.rLast;
      return '운행 전 공식 확인 필요';
    }
    if (o.first && o.last) return o.first + '~' + o.last;
    return '운행 전 공식 확인 필요';
  }

  function scheduleLabel(o, timeOverride) {
    var dir = timeOverride && timeOverride.dir ? timeOverride.dir : 'toCity';
    var t = timeText(o, dir);
    var prefix = dir === 'toAirport' ? '시내 ' : '공항 ';
    if (t === '운행 전 공식 확인 필요') return t;
    return prefix + t;
  }

  function computeTotal(o, cond, oneWayOnly) {
    var f = optionFares(o);
    var one = cond.adults * o.adult + cond.youth * f.youth + cond.children * f.child;
    if (oneWayOnly) return one;
    return cond.trip === 'round' ? one * 2 : one;
  }

  function evaluate(input) {
    var cond = normalizeCond(input);
    var airport = airportById(cond.airport);
    var zone = zoneById(cond.zone) || zoneById(airport.defaultZone);
    var pax = cond.adults + cond.youth + cond.children;
    var tripLabel = cond.trip === 'round' ? '왕복' : '편도';
    var res = {
      valid: pax >= 1,
      cond: cond,
      airport: airport,
      zone: zone,
      pax: pax,
      trip: cond.trip,
      tripLabel: tripLabel,
      dir: cond.dir,
      dirLabel: cond.dir === 'toAirport' ? '시내 → 공항' : '공항 → 시내',
      paxLabel: paxLabel(cond),
      options: [],
      cheapest: null,
      taxi: null,
      breakEven: null,
      unlistedDiscount: false
    };

    /* 택시 — 1대(차량) 요금, 인원수와 무관합니다. */
    var taxi = {
      available: false, oneWay: 0, total: 0, perPerson: 0, perPersonOneWay: 0,
      minutes: null, note: zone.taxiNote || '공항 예상요금 미공시 — 운행 전 공식 확인 필요',
      official: false, km: zone.taxiKm || null
    };
    if (zone.taxi) {
      taxi.available = true;
      taxi.oneWay = zone.taxi.won;
      taxi.total = cond.trip === 'round' ? taxi.oneWay * 2 : taxi.oneWay;
      taxi.perPerson = pax > 0 ? Math.round(taxi.total / pax) : 0;
      taxi.perPersonOneWay = pax > 0 ? Math.round(taxi.oneWay / pax) : 0;
      taxi.minutes = zone.taxi.min;
      taxi.note = zone.taxi.note;
      taxi.official = !!zone.taxi.official;
    }
    res.taxi = taxi;

    if (pax < 1) {
      res.badge = '인원을 1명 이상 입력하세요';
      res.tone = 'need';
      res.headline = airport.short + ' · ' + zone.label;
      res.desc = '성인·청소년·어린이 중 1명 이상을 입력하면 노선별 총비용과 택시 손익분기를 계산합니다.';
      return res;
    }

    var i;
    var list = [];
    var anyUnlisted = false;
    for (i = 0; i < zone.options.length; i++) {
      var o = zone.options[i];
      var f = optionFares(o);
      var one = computeTotal(o, cond, true);
      var total = computeTotal(o, cond, false);
      if ((!f.youthListed && cond.youth > 0) || (!f.childListed && cond.children > 0)) anyUnlisted = true;
      list.push({
        id: o.id, kind: o.kind, kindLabel: kindLabel(o.kind), label: o.label, route: o.route, gate: o.gate || '',
        minutes: (o.min === null || o.min === undefined) ? null : o.min,
        minText: o.minText || '소요 시간 미표기',
        first: o.first || null, last: o.last || null, rFirst: o.rFirst || null, rLast: o.rLast || null,
        timeText: timeText(o, cond.dir), timeNote: o.timeNote || '', note: o.note || '',
        adult: o.adult, youth: f.youth, child: f.child,
        youthListed: f.youthListed, childListed: f.childListed,
        oneWay: one, total: total, perPerson: Math.round(total / pax),
        diff: 0, isCheapest: false, taxiBreakEven: null, _idx: i
      });
    }
    list.sort(function (a, b) {
      if (a.total !== b.total) return a.total - b.total;
      return a._idx - b._idx;
    });
    var cheapest = list[0];
    cheapest.isCheapest = true;
    for (i = 0; i < list.length; i++) {
      list[i].diff = list[i].total - cheapest.total;
      if (taxi.available && list[i].adult > 0) list[i].taxiBreakEven = Math.ceil(taxi.oneWay / list[i].adult);
    }
    res.options = list;
    res.cheapest = cheapest;
    res.unlistedDiscount = anyUnlisted;

    /* 택시 손익분기 — 가장 저렴한 대중교통 성인 1인 편도 요금 × N명 >= 택시 1대 편도 요금 */
    var be = { available: false, n: null, adultFare: cheapest.adult, optionLabel: cheapest.label, short: '미공시', detail: '공항 예상요금 미공시' };
    if (taxi.available && cheapest.adult > 0) {
      var n = Math.ceil(taxi.oneWay / cheapest.adult);
      be.available = true;
      be.n = n;
      be.short = (n <= 1) ? '성인 1명부터' : ('성인 ' + n + '명부터');
      be.detail = cheapest.label + ' ' + formatWon(cheapest.adult) + ' × ' + n + '명';
    }
    res.breakEven = be;

    var saving = taxi.available ? taxi.total - cheapest.total : 0;
    var taxiBest = taxi.available && taxi.total < cheapest.total;
    res.tone = taxiBest ? 'need' : (taxi.available ? 'ok' : 'info');
    if (!taxi.available) res.badge = '최저 ' + formatWon(cheapest.total) + ' · 택시 미공시';
    else if (saving === 0) res.badge = '대중교통과 택시 비용 같음';
    else if (taxiBest) res.badge = '택시가 ' + formatWon(-saving) + ' 더 저렴';
    else res.badge = '대중교통이 ' + formatWon(saving) + ' 저렴';

    var head = airport.short + ' · ' + zone.label + ' · ' + res.paxLabel + ' ' + tripLabel + ' — ';
    if (taxiBest) {
      res.headline = head + '택시 ' + formatWon(taxi.total) + '(1인 분담 ' + formatWon(taxi.perPerson) + ')이 가장 저렴합니다.';
    } else if (taxi.available) {
      res.headline = head + cheapest.label + ' ' + formatWon(cheapest.total) + '(1인 편도 ' + formatWon(cheapest.adult) + '). 택시 ' + formatWon(taxi.total) + '보다 ' + formatWon(saving) + ' 저렴합니다.';
    } else {
      res.headline = head + cheapest.label + ' ' + formatWon(cheapest.total) + '(1인 편도 ' + formatWon(cheapest.adult) + '). 택시 예상요금은 공항 미공시입니다.';
    }

    var desc = '편도 1인 ' + formatWon(cheapest.adult) + ' · ' + cheapest.minText + ' · ' + cheapest.gate + '. ';
    if (taxi.available) {
      desc += tripLabel + ' 택시 ' + formatWon(taxi.total) + '(' + pax + '명 분담 1인 ' + formatWon(taxi.perPerson) + ') · 손익분기는 ' + be.short +
        (be.available ? '(' + cheapest.label + ' ' + formatWon(cheapest.adult) + '×' + be.n + ')' : '') + '.';
    } else {
      desc += '택시 예상요금이 공시되지 않아 손익분기 계산을 제공하지 않습니다 — 운행 전 공식 확인 필요.';
    }
    if (anyUnlisted) desc += ' 청소년·어린이 운임이 공시되지 않은 노선은 성인 운임으로 계산했습니다.';
    res.desc = desc;
    return res;
  }

  function summaryText(input) {
    var r = evaluate(input);
    var lines = [];
    lines.push('[이륙보드] ' + r.airport.short + '(' + r.airport.code + ') · ' + r.zone.label + ' · ' + r.paxLabel + ' ' + r.tripLabel + ' (' + r.dirLabel + ')');
    if (!r.valid) {
      lines.push('인원을 1명 이상 입력하세요.');
      return lines.join('\n');
    }
    lines.push('최저: ' + r.cheapest.label + ' ' + formatWon(r.cheapest.total) + ' (1인 편도 ' + formatWon(r.cheapest.adult) + ' · ' + r.cheapest.minText + ' · ' + scheduleLabel(r.cheapest, { dir: r.dir }) + ')');
    if (r.taxi.available) {
      lines.push('택시: ' + formatWon(r.taxi.total) + ' (' + r.pax + '명 분담 1인 ' + formatWon(r.taxi.perPerson) + ' · ' + r.taxi.minutes + '분) — 손익분기 ' + r.breakEven.short);
    } else {
      lines.push('택시: 공항 예상요금 미공시 — 운행 전 공식 확인 필요');
    }
    for (var i = 0; i < r.options.length; i++) {
      var o = r.options[i];
      lines.push((i === 0 ? '· ' : '· ') + o.label + ': ' + formatWon(o.total) + ' (1인 편도 ' + formatWon(o.adult) + ' · ' + o.minText + ' · ' + scheduleLabel(o, { dir: r.dir }) + ')' + (o.note ? ' — ' + o.note : ''));
    }
    lines.push('기준일 ' + UPDATED + ' · 요금·첫차·막차는 운행 전 공식 안내 확인 · airpick-kr.github.io/regional-airport-bus.html');
    return lines.join('\n');
  }

  /* ================================================================ 결과 HTML */
  function resultHTML(res) {
    if (!res) return '';
    if (!res.valid) {
      return '<div class="rab__top rab__top--need"><span class="rab__badge rab__badge--need">' + esc(res.badge) + '</span>' +
        '<p class="rab__headline">' + esc(res.headline) + '</p>' +
        '<p class="rab__desc">' + esc(res.desc) + '</p></div>';
    }
    var c = res.cheapest, t = res.taxi, be = res.breakEven;
    var out = '<div class="rab__top rab__top--' + res.tone + '">';
    out += '<span class="rab__badge rab__badge--' + res.tone + '">' + esc(res.badge) + '</span>';
    out += '<p class="rab__headline">' + esc(res.headline) + '</p>';
    out += '<p class="rab__desc">' + esc(res.desc) + '</p>';
    out += '<ul class="rab__numbers">';
    out += '<li><span>최저 대중교통 (' + esc(res.tripLabel) + ')</span><strong>' + esc(formatWon(c.total)) + '</strong><em>1인 편도 ' + esc(formatWon(c.adult)) + '</em></li>';
    out += '<li><span>택시 (' + esc(res.tripLabel) + ')</span><strong>' + (t.available ? esc(formatWon(t.total)) : '미공시') + '</strong><em>' +
      (t.available ? esc(t.official ? '공항 안내 일반택시 예상' : '미터·거리 참고 추정') : '공항 예상요금 미공시') + '</em></li>';
    out += '<li><span>택시 1인당 (' + res.pax + '명 분담)</span><strong>' + (t.available ? esc(formatWon(t.perPerson)) : '—') + '</strong><em>' +
      (t.available ? '편도 1인당 ' + esc(formatWon(t.perPersonOneWay)) : '분담 계산 불가') + '</em></li>';
    out += '<li><span>택시 손익분기</span><strong>' + esc(be.short) + '</strong><em>' + esc(be.detail) + '</em></li>';
    out += '</ul>';

    out += '<ul class="rab__rows">';
    for (var i = 0; i < res.options.length; i++) {
      var o = res.options[i];
      var meta = '1인 편도 ' + formatWon(o.adult) + ' · ' + o.minText + ' · ' + scheduleLabel(o, { dir: res.dir });
      if (o.taxiBreakEven !== null && o.taxiBreakEven <= 9) meta += ' · ' + o.taxiBreakEven + '명부터 택시와 동액';
      if (res.dir === 'toAirport' && o.rFirst && o.rLast === null) meta += '';
      out += '<li class="rab__row rab__row--' + esc(o.kind) + (o.isCheapest ? ' is-best' : '') + '">' +
        '<span class="rab__row-name">' + esc(o.label) + '</span>' +
        '<strong class="rab__row-cost">' + esc(formatWon(o.total)) + '</strong>' +
        '<em class="rab__row-meta">' + esc(meta) + '</em>' +
        (o.isCheapest ? '<span class="rab__tag">최저</span>' : '<span class="rab__tag rab__tag--diff">+' + esc(formatWon(o.diff)) + '</span>') +
        '</li>';
    }
    var taxiBest = t.available && t.total < c.total;
    var taxiMeta;
    if (t.available) {
      taxiMeta = res.pax + '명 분담 1인 ' + formatWon(t.perPerson) + ' · ' + t.minutes + '분 · ' + t.note;
    } else {
      taxiMeta = t.note;
    }
    out += '<li class="rab__row rab__row--taxi' + (taxiBest ? ' is-best' : '') + '">' +
      '<span class="rab__row-name">택시 (일반 중형)</span>' +
      '<strong class="rab__row-cost">' + (t.available ? esc(formatWon(t.total)) : '미공시') + '</strong>' +
      '<em class="rab__row-meta">' + esc(taxiMeta) + '</em>' +
      (taxiBest ? '<span class="rab__tag">최저</span>' : '') +
      '</li>';
    out += '</ul>';

    out += '<p class="rab__foot">기준일 ' + esc(UPDATED) + ' · ' + esc(c.gate) + ' · 요금·첫차·막차는 공식 안내를 2026-12-30 확인한 값이며 운수사 사정으로 바뀔 수 있습니다. 택시는 미터기·정체·심야할증에 따라 달라지는 참고용 추정이므로 운행 전 공식 안내를 확인하세요.</p>';
    out += '</div>';
    return out;
  }

  function zoneOptionsHTML(airportId) {
    var list = zonesByAirport(airportId);
    var out = '';
    for (var i = 0; i < list.length; i++) {
      out += '<option value="' + esc(list[i].id) + '">' + esc(list[i].label) + '</option>';
    }
    return out;
  }

  /* ================================================================ 저장 */
  function serializeCond(cond) {
    return JSON.stringify({ v: VERSION, cond: normalizeCond(cond) });
  }

  function parseCond(raw) {
    if (!raw) return null;
    try {
      var obj = JSON.parse(raw);
      if (!obj || obj.v !== VERSION || !obj.cond) return null;
      return normalizeCond(obj.cond);
    } catch (e) { return null; }
  }

  /* ================================================================ 화면 연결 */
  var state = { cond: normalizeCond(null) };
  var lastRes = null;
  var filteredAirport = DEFAULTS.airport;

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function store() { try { return g.localStorage || null; } catch (e) { return null; } }

  function setStatus(msg) {
    var node = el('rab-copy-status');
    if (node) node.textContent = msg || '';
  }
  function save() {
    var s = store();
    if (!s) return;
    try { s.setItem(KEY, serializeCond(state.cond)); } catch (e) { /* 저장이 막힌 브라우저에서는 조용히 넘어갑니다. */ }
  }
  function load() {
    var s = store();
    if (!s) return null;
    try { return parseCond(s.getItem(KEY)); } catch (e) { return null; }
  }

  function condInput() {
    return { airport: state.cond.airport, zone: state.cond.zone, dir: state.cond.dir, trip: state.cond.trip,
      adults: state.cond.adults, youth: state.cond.youth, children: state.cond.children };
  }
  function rebuildZones() {
    var zsel = el('rab-zone');
    if (!zsel) return;
    zsel.innerHTML = zoneOptionsHTML(state.cond.airport);
    zsel.value = state.cond.zone;
  }
  function syncDomCond() {
    var ids = ['airport', 'dir', 'trip', 'adults', 'youth', 'children'];
    for (var i = 0; i < ids.length; i++) {
      var n = el('rab-' + ids[i]);
      if (n) n.value = String(state.cond[ids[i]]);
    }
    rebuildZones();
  }
  function render() {
    lastRes = evaluate(condInput());
    var box = el('rab-result');
    if (box) box.innerHTML = resultHTML(lastRes);
    var reset = el('rab-reset');
    if (reset) reset.disabled = !(state.cond.airport !== DEFAULTS.airport || state.cond.zone !== DEFAULTS.zone ||
      state.cond.dir !== DEFAULTS.dir || state.cond.trip !== DEFAULTS.trip ||
      state.cond.adults !== DEFAULTS.adults || state.cond.youth !== DEFAULTS.youth || state.cond.children !== DEFAULTS.children);
  }
  function readForm() {
    var ap = el('rab-airport'); if (ap) state.cond.airport = ap.value;
    var zn = el('rab-zone'); if (zn) state.cond.zone = zn.value;
    var dir = el('rab-dir'); if (dir) state.cond.dir = dir.value;
    var tr = el('rab-trip'); if (tr) state.cond.trip = tr.value;
    var ad = el('rab-adults'); if (ad) state.cond.adults = ad.value;
    var yo = el('rab-youth'); if (yo) state.cond.youth = yo.value;
    var ch = el('rab-children'); if (ch) state.cond.children = ch.value;
    state.cond = normalizeCond(state.cond);
  }
  function onAirportChange() {
    var ap = el('rab-airport');
    if (ap) {
      var prevAirport = state.cond.airport;
      state.cond.airport = ap.value;
      if (state.cond.airport !== prevAirport) {
        var a = airportById(state.cond.airport);
        state.cond.zone = a.defaultZone;
      }
    }
    state.cond = normalizeCond(state.cond);
    syncDomCond();
    save();
    setStatus('');
    render();
  }
  function onFormChange() {
    readForm();
    syncDomCond();
    save();
    setStatus('');
    render();
  }
  function resetCond() {
    state.cond = normalizeCond(DEFAULTS);
    syncDomCond();
    save();
    render();
    setStatus('기본 조건(김해 · 서면·부전 · 성인 2명 왕복)으로 되돌렸습니다.');
  }
  function copySummary() {
    var text = summaryText(condInput());
    function done(ok) {
      setStatus(ok ? '공항버스·철도 비교 결과를 복사했습니다.' : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }
  function shareSummary() {
    var text = summaryText(condInput());
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과를 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '이륙보드 지방 공항버스·리무진·철도 요금 비교', text: text }, done);
    } else copySummary();
  }

  /* 공항별 카드 필터(#airports) */
  function filterAirport(id, scroll) {
    var ap = airportById(String(id || DEFAULTS.airport));
    filteredAirport = ap.id;
    if (typeof document === 'undefined' || !document.querySelectorAll) return;
    var cards = document.querySelectorAll('[data-rab-airport]');
    for (var i = 0; i < cards.length; i++) {
      var match = cards[i].getAttribute('data-rab-airport') === ap.id;
      if (match) cards[i].removeAttribute('hidden');
      else cards[i].setAttribute('hidden', 'hidden');
    }
    var btns = document.querySelectorAll('[data-rab-filter]');
    for (var j = 0; j < btns.length; j++) {
      btns[j].setAttribute('aria-pressed', btns[j].getAttribute('data-rab-filter') === ap.id ? 'true' : 'false');
    }
    var note = el('rab-filter-note');
    if (note) note.textContent = ap.name + '(' + ap.code + ') — ' + ap.summary;
  }
  function pickAirport(id, zoneId, scrollToCalc) {
    var ap = airportById(String(id || DEFAULTS.airport));
    state.cond.airport = ap.id;
    state.cond.zone = zoneId || ap.defaultZone;
    state.cond = normalizeCond(state.cond);
    var asel = el('rab-airport');
    if (asel) asel.value = ap.id;
    syncDomCond();
    save();
    filterAirport(ap.id);
    render();
    setStatus('');
    if (typeof document !== 'undefined' && scrollToCalc) {
      var target = el('regional-airport-bus');
      if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function onDocumentClick(event) {
    var t = event.target;
    while (t && t !== document && !(t.getAttribute && (t.getAttribute('data-rab-filter') || t.getAttribute('data-rab-pick')))) t = t.parentNode;
    if (!t || t === document || !t.getAttribute) return;
    var f = t.getAttribute('data-rab-filter');
    if (f) { event.preventDefault(); filterAirport(f); return; }
    var p = t.getAttribute('data-rab-pick');
    if (p) {
      event.preventDefault();
      var parts = String(p).split(':');
      pickAirport(parts[0], parts[1] || null, true);
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('rab-form')) return;
    var saved = load();
    if (saved) state.cond = saved;
    syncDomCond();
    var ap = el('rab-airport'); if (ap) ap.addEventListener('change', onAirportChange);
    var ids = ['zone', 'dir', 'trip', 'adults', 'youth', 'children'];
    for (var i = 0; i < ids.length; i++) {
      var n = el('rab-' + ids[i]);
      if (n) { n.addEventListener('change', onFormChange); n.addEventListener('input', onFormChange); }
    }
    var copyBtn = el('rab-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('rab-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('rab-reset'); if (resetBtn) resetBtn.addEventListener('click', resetCond);
    var form = el('rab-form');
    if (form) form.addEventListener('submit', function (ev) { ev.preventDefault(); });
    document.addEventListener('click', onDocumentClick);
    filterAirport(ap ? ap.value : state.cond.airport);
    render();
  }

  g.AirPickRegionalBus = {
    UPDATED: UPDATED,
    KEY: KEY,
    VERSION: VERSION,
    MAX_PAX: MAX_PAX,
    DEFAULTS: DEFAULTS,
    KINDS: KINDS,
    FACTS: FACTS,
    AIRPORTS: AIRPORTS,
    ZONES: ZONES,
    airportById: airportById,
    zoneById: zoneById,
    zonesByAirport: zonesByAirport,
    kindLabel: kindLabel,
    normalizeCond: normalizeCond,
    optionFares: optionFares,
    paxLabel: paxLabel,
    timeText: timeText,
    scheduleLabel: scheduleLabel,
    computeTotal: computeTotal,
    evaluate: evaluate,
    formatWon: formatWon,
    summaryText: summaryText,
    serializeCond: serializeCond,
    parseCond: parseCond,
    zoneOptionsHTML: zoneOptionsHTML,
    resultHTML: resultHTML,
    esc: esc
  };
  g.RegionalBusUI = {
    init: init,
    render: render,
    state: state,
    currentResult: function () { return lastRes; },
    resetCond: resetCond,
    copySummary: copySummary,
    shareSummary: shareSummary,
    onAirportChange: onAirportChange,
    onFormChange: onFormChange,
    filterAirport: filterAirport,
    pickAirport: pickAirport,
    filtered: function () { return filteredAirport; }
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
