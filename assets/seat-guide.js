/* =========================================================================
   이륙보드 · 항공사별 이코노미 좌석 간격·너비·충전 비교 (SeatGuide)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickSeatGuide)과 화면 연결(SeatGuideUI)을 나눠 둡니다.
     계산 로직·좌석 데이터는 tests/seat-guide.test.js 에서 검증합니다.
   · 기준일 2026-12-27. 모든 치수는 각 항공사 공식 홈페이지의 좌석 안내
     (기종별 일반석/이코노미 페이지·항공기 소개)에 적힌 값만 옮겼습니다.
     공식 페이지에 없는 값은 지어내지 않고 null(화면에 '미표기')로 둡니다.
     - 대한항공: koreanair.com > 여행 준비 > 기내 경험 > 항공기 안내 > 기종별 '일반석'
       (2026-12-27 확인). 통합 대한항공 출범(2026-12-17)으로 아시아나 편명(OZ)은
       모두 대한항공 편명(KE)으로 바뀌었습니다.
     - 트리니티항공(구 티웨이항공): trinityairways.com > 서비스 안내 > 항공기 정보
     - 제주항공: jejuair.net > 제주항공 소개 > 항공기 안내 (B737-8, B737-800)
     - 에어프레미아: airpremia.com > 기내 > 항공기 소개 (B787-9 309·320·326·344석)
     - 에어부산: airbusan.com > 회사소개 > 항공기 소개 (A321neo LR·A321neo·A321-200·A320-200)
     - ANA: ana.co.jp > 国際線 > エコノミークラス シート詳細 (B787-10·B777-300ER 新212석·
       A380·B787-9 215석·B787-8·B767-300ER 202석)
     - JAL: jal.co.jp > 国際線 エコノミークラス シート (A350-1000, JAL SKY WIDER 3종)
   · '이륙보드 권장 기준'(비행 시간별 최소 좌석 간격)과 '넓은 편/보통/좁은 편' 너비 구분은
     항공사 공식 기준이 아니라 이륙보드가 비교를 돕기 위해 정한 참고 기준입니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-27';

  var AIRLINES = [
    { id: 'koreanair', name: '대한항공', type: 'FSC', note: '2026-12-17 통합 대한항공 출범 — 기존 아시아나항공 편명(OZ)은 모두 대한항공(KE)으로 변경' },
    { id: 'trinity', name: '트리니티항공', type: 'LCC', note: '구 티웨이항공' },
    { id: 'jejuair', name: '제주항공', type: 'LCC', note: '' },
    { id: 'airpremia', name: '에어프레미아', type: '하이브리드', note: 'B787-9 단일 기종' },
    { id: 'airbusan', name: '에어부산', type: 'LCC', note: '' },
    { id: 'ana', name: 'ANA(전일본공수)', type: 'FSC', note: '일본' },
    { id: 'jal', name: 'JAL(일본항공)', type: 'FSC', note: '일본' }
  ];

  /* 좌석 치수: pitchIn/widthIn [최소, 최대] 인치 — 판정은 최소값(보수적)으로 합니다.
     pitchCm/widthCm 은 항공사가 적은 cm 값(없으면 인치에서 환산). null = 항공사 미표기. */
  var SEATS = [
    /* ------------------------------------------------ 대한항공 */
    { id: 'ka-787-10', airline: 'koreanair', aircraft: 'B787-10', family: 'b787-10', config: '325석',
      seats: 325, layout: '3-3-3', pitchIn: [32, 32], pitchCm: [81, 81], widthIn: [17.2, 17.2], widthCm: [44, 44],
      recline: '118°', monitor: '13.3인치 (33cm)', power: '전원 + USB-C (3좌석 2개)', wifi: '있음',
      note: '일반석 289석. USB-C 포트는 3좌석당 2개.',
      src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/b787/10-325/economy' },
    { id: 'ka-787-9', airline: 'koreanair', aircraft: 'B787-9', family: 'b787-9', config: '278석',
      seats: 278, layout: '미표기', pitchIn: [32, 32], pitchCm: [81, 81], widthIn: [17.2, 17.2], widthCm: [44, 44],
      recline: '118°', monitor: '10.6인치 (27cm)', power: '전원 + USB-A', wifi: '있음',
      note: '', src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/b787/9-278/economy' },
    { id: 'ka-777-300er', airline: 'koreanair', aircraft: 'B777-300ER', family: 'b777-300er', config: '277석',
      seats: 277, layout: '미표기', pitchIn: [33, 34], pitchCm: [84, 86], widthIn: [18.1, 18.1], widthCm: [46, 46],
      recline: '118°', monitor: '11.1인치 (28cm)', power: '전원 + USB-A', wifi: '있음',
      note: '같은 기종에 291석·328석(프리미엄석 40석 포함) 구성이 따로 있습니다. 328석형은 일반석 배열이 3-4-3입니다.',
      src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/b777/300er-277/economy' },
    { id: 'ka-a380', airline: 'koreanair', aircraft: 'A380-800', family: 'a380', config: '407석',
      seats: 407, layout: '미표기', pitchIn: [33, 34], pitchCm: [84, 86], widthIn: [18.1, 18.1], widthCm: [46, 46],
      recline: '118°', monitor: '10.6인치 (27cm)', power: '전원 + USB-A', wifi: '미표기',
      note: '일반석 301석(1층). 495석 구성도 있습니다.',
      src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/a380/800-407/economy' },
    { id: 'ka-a350-900', airline: 'koreanair', aircraft: 'A350-900', family: 'a350-900', config: '311석',
      seats: 311, layout: '3-3-3', pitchIn: [32, 33], pitchCm: [81, 83], widthIn: [18, 18], widthCm: [45, 45],
      recline: '118°', monitor: '11.1인치 (28cm)', power: '전원 + USB-A', wifi: '있음',
      note: '엑스트라 레그룸 좌석은 91cm(36인치) 간격으로 안내됩니다(유료 사전 선택).',
      src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/a350/900-311/economy' },
    { id: 'ka-a330-300', airline: 'koreanair', aircraft: 'A330-300', family: 'a330-300', config: '272석',
      seats: 272, layout: '미표기', pitchIn: [33, 34], pitchCm: [84, 86], widthIn: [18.1, 18.1], widthCm: [46, 46],
      recline: '118°', monitor: '10.6인치 (27cm)', power: '전원 + USB-A', wifi: '있음',
      note: '276석·284석·290석·298석 구성은 좌석 간격이 다를 수 있어 예약편 좌석 배치도를 확인하세요.',
      src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/a330/300-272/economy' },
    { id: 'ka-737-8', airline: 'koreanair', aircraft: 'B737-8', family: 'b737-8', config: '158석',
      seats: 158, layout: '미표기', pitchIn: [31, 32], pitchCm: [79, 81], widthIn: [17.8, 17.8], widthCm: [45, 45],
      recline: '118°', monitor: '없음 (개인 기기 무선 AVOD)', power: '전원 + USB (타입 기종별)', wifi: '있음',
      note: '좌석 등받이 모니터가 없어 개인 기기로 무선 AVOD·Wi-Fi를 이용합니다.',
      src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/b737/8-158/economy' },
    { id: 'ka-737-800', airline: 'koreanair', aircraft: 'B737-800', family: 'b737-800', config: '138석',
      seats: 138, layout: '미표기', pitchIn: [33, 34], pitchCm: [84, 86], widthIn: [17.2, 17.2], widthCm: [44, 44],
      recline: '113°', monitor: '9인치 (23cm)', power: '전원 + USB-A', wifi: '있음',
      note: '', src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/b737/800-138/economy' },
    { id: 'ka-737-900', airline: 'koreanair', aircraft: 'B737-900', family: 'b737-900', config: '188석',
      seats: 188, layout: '미표기', pitchIn: [30, 31], pitchCm: [76, 79], widthIn: [17.2, 17.2], widthCm: [44, 44],
      recline: '113°', monitor: '없음', power: '미설치 (대한항공 기내 전원 안내)', wifi: '미표기',
      note: '대한항공 항공기 안내에 보잉 737-900은 기내 전원 공급 장치 미설치로 적혀 있습니다.',
      src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/b737/900-188/economy' },
    { id: 'ka-a321neo', airline: 'koreanair', aircraft: 'A321neo', family: 'a321neo', config: '180석',
      seats: 180, layout: '미표기', pitchIn: [31, 32], pitchCm: [79, 81], widthIn: [18.3, 18.3], widthCm: [46, 46],
      recline: '121°', monitor: '13.3인치 (33cm)', power: '전원 + USB-C (3좌석 2개)', wifi: '있음',
      note: '', src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/a321/neo-182/economy' },
    { id: 'ka-a220-300', airline: 'koreanair', aircraft: 'A220-300', family: 'a220-300', config: '140석',
      seats: 140, layout: '미표기', pitchIn: [30, 31], pitchCm: [76, 79], widthIn: [18.5, 19], widthCm: [47, 48],
      recline: '118°', monitor: '없음 (개인 기기 무선 AVOD)', power: '전원 + USB-A', wifi: '미표기',
      note: '좌석 등받이 모니터가 없어 개인 기기로 무선 AVOD를 이용합니다.',
      src: 'https://www.koreanair.com/contents/plan-your-travel/in-flight-experience/fleet/a220/300-140/economy' },

    /* ------------------------------------------------ 트리니티항공 (구 티웨이항공) */
    { id: 'tr-a330-900', airline: 'trinity', aircraft: 'A330-900', family: 'a330-900', config: '336석',
      seats: 336, layout: '미표기', pitchIn: [30, 32], pitchCm: [76, 81], widthIn: [18, 18], widthCm: [46, 46],
      recline: '113°', monitor: '미표기', power: 'USB-C', wifi: '미표기',
      note: '',
      src: 'https://www.trinityairways.com/app/serviceInfo/contents/1322' },
    { id: 'tr-777-300er', airline: 'trinity', aircraft: 'B777-300ER', family: 'b777-300er', config: '368석',
      seats: 368, layout: '미표기', pitchIn: [32, 32], pitchCm: [81, 81], widthIn: [18, 18], widthCm: [46, 46],
      recline: '113°', monitor: '미표기', power: 'AC Power', wifi: '미표기',
      note: '프리미엄 이코노미(38인치·97cm, 너비 19.5인치·50cm, 118°)는 별도 구역입니다.',
      src: 'https://www.trinityairways.com/app/serviceInfo/contents/1322' },
    { id: 'tr-a330-300', airline: 'trinity', aircraft: 'A330-300', family: 'a330-300', config: '347석',
      seats: 347, layout: '미표기', pitchIn: [32, 32], pitchCm: [81, 81], widthIn: [18, 18], widthCm: [46, 46],
      recline: '113°', monitor: '미표기', power: 'USB', wifi: '미표기',
      note: '',
      src: 'https://www.trinityairways.com/app/serviceInfo/contents/1322' },
    { id: 'tr-a330-200-246', airline: 'trinity', aircraft: 'A330-200', family: 'a330-200', config: '246석',
      seats: 246, layout: '미표기', pitchIn: [32, 33], pitchCm: [81, 84], widthIn: [18, 18], widthCm: [46, 46],
      recline: '118°', monitor: '미표기', power: 'USB (일부 좌석 미제공 가능)', wifi: '미표기',
      note: '260석 구성은 좌석 간격 32인치(81cm)·너비 17인치(43cm)·기울기 100°로 안내됩니다.',
      src: 'https://www.trinityairways.com/app/serviceInfo/contents/1322' },
    { id: 'tr-737-8', airline: 'trinity', aircraft: 'B737-8', family: 'b737-8', config: '189석',
      seats: 189, layout: '3-3', pitchIn: [29, 30], pitchCm: [74, 76], widthIn: [16.8, 17.2], widthCm: [43, 44],
      recline: '96.44°', monitor: '없음 (개인 기기 거치대)', power: 'USB', wifi: '미표기',
      note: '트리니티항공 항공기 정보에 좌석 기울기 96.44도로 적혀 있습니다.',
      src: 'https://www.trinityairways.com/app/serviceInfo/contents/1322' },
    { id: 'tr-737-800', airline: 'trinity', aircraft: 'B737-800', family: 'b737-800', config: '189석',
      seats: 189, layout: '3-3', pitchIn: [29, 30], pitchCm: [73, 76], widthIn: [17, 17.5], widthCm: [43, 44],
      recline: '113°', monitor: '미표기', power: '미표기', wifi: '미표기',
      note: '', src: 'https://www.trinityairways.com/app/serviceInfo/contents/1322' },

    /* ------------------------------------------------ 제주항공 */
    { id: 'jj-737-8-7e', airline: 'jejuair', aircraft: 'B737-8', family: 'b737-8', config: '7E · 189석',
      seats: 189, layout: '3-3', pitchIn: [29, 29], pitchCm: [73, 73], widthIn: [17, 17.5], widthCm: [43, 44],
      recline: '미표기', monitor: '미표기', power: '미표기', wifi: '미표기',
      note: '전 좌석 이코노미(All Economy) 구성입니다.',
      src: 'https://www.jejuair.net/ko/about/corp/page.do' },
    { id: 'jj-737-800-ng', airline: 'jejuair', aircraft: 'B737-800', family: 'b737-800', config: 'NG · 189석',
      seats: 189, layout: '3-3', pitchIn: [29, 30], pitchCm: [73, 76], widthIn: [17.5, 17.5], widthCm: [44, 44],
      recline: '미표기', monitor: '미표기', power: '미표기', wifi: '미표기',
      note: '전 좌석 이코노미(All Economy) 구성입니다.',
      src: 'https://www.jejuair.net/ko/about/corp/page.do' },

    /* ------------------------------------------------ 에어프레미아 */
    { id: 'ap-787-9-309', airline: 'airpremia', aircraft: 'B787-9', family: 'b787-9', config: '309석',
      seats: 309, layout: '미표기', pitchIn: [35, 35], pitchCm: [88, 88], widthIn: [18, 18], widthCm: [45, 45],
      recline: '미표기', monitor: 'Full HD 터치스크린 (크기 미표기)', power: '미표기', wifi: '있음 (모든 좌석)',
      note: '와이드 프리미엄 56석 + 이코노미 253석 구성. 와이드 프리미엄은 42인치(106cm)·20인치(50cm)입니다.',
      src: 'https://www.airpremia.com/a/ko/inflight/about-plane' },
    { id: 'ap-787-9-320', airline: 'airpremia', aircraft: 'B787-9', family: 'b787-9', config: '320석',
      seats: 320, layout: '미표기', pitchIn: [33, 33], pitchCm: [83, 83], widthIn: [18, 18], widthCm: [45, 45],
      recline: '미표기', monitor: 'Full HD 터치스크린 (크기 미표기)', power: '미표기', wifi: '있음 (모든 좌석)',
      note: '와이드 프리미엄 56석(43인치·19인치) + 이코노미 264석 구성.',
      src: 'https://www.airpremia.com/a/ko/inflight/about-plane' },
    { id: 'ap-787-9-326', airline: 'airpremia', aircraft: 'B787-9', family: 'b787-9', config: '326석',
      seats: 326, layout: '미표기', pitchIn: [33, 33], pitchCm: [83, 83], widthIn: [18, 18], widthCm: [45, 45],
      recline: '미표기', monitor: 'Full HD 터치스크린 (크기 미표기)', power: '미표기', wifi: '있음 (모든 좌석)',
      note: '와이드 프리미엄 35석(46인치·20인치) + 이코노미 291석 구성.',
      src: 'https://www.airpremia.com/a/ko/inflight/about-plane' },
    { id: 'ap-787-9-344', airline: 'airpremia', aircraft: 'B787-9', family: 'b787-9', config: '344석',
      seats: 344, layout: '미표기', pitchIn: [31, 31], pitchCm: [78, 78], widthIn: [18, 18], widthCm: [45, 45],
      recline: '미표기', monitor: 'Full HD 터치스크린 (크기 미표기)', power: '미표기', wifi: '있음 (모든 좌석)',
      note: '와이드 프리미엄 35석(46인치·20인치) + 이코노미 309석 구성. 같은 B787-9라도 구성별 간격이 다릅니다.',
      src: 'https://www.airpremia.com/a/ko/inflight/about-plane' },

    /* ------------------------------------------------ 에어부산 */
    { id: 'bu-a321neo-lr', airline: 'airbusan', aircraft: 'A321neo LR', family: 'a321neo', config: '220석',
      seats: 220, layout: '미표기', pitchIn: [30, 35], pitchCm: [76, 89], widthIn: [18.3, 18.3], widthCm: [46.5, 46.5],
      recline: '미표기', monitor: '미표기', power: '전원 콘센트 + USB (좌석마다)', wifi: '미표기',
      note: '에어부산 항공기 소개는 좌석 간격을 "평균 30인치, 최대 35인치"로 안내합니다(좌석 위치별 차이).',
      src: 'https://www.airbusan.com/content/common/introduction/aircraft' },
    { id: 'bu-a321neo', airline: 'airbusan', aircraft: 'A321neo', family: 'a321neo', config: '232석',
      seats: 232, layout: '미표기', pitchIn: null, pitchCm: null, widthIn: [18.3, 18.3], widthCm: [46.5, 46.5],
      recline: '미표기', monitor: '미표기', power: '전원 콘센트 + USB (좌석마다)', wifi: '미표기',
      note: '에어부산 항공기 소개에 좌석 간격 표기가 없어 너비만 비교합니다.',
      src: 'https://www.airbusan.com/content/common/introduction/aircraft' },
    { id: 'bu-a321-200', airline: 'airbusan', aircraft: 'A321-200', family: 'a321-200', config: '195/220석',
      seats: 220, layout: '미표기', pitchIn: null, pitchCm: null, widthIn: [17.7, 17.7], widthCm: [45, 45],
      recline: '미표기', monitor: '미표기', power: '미표기', wifi: '미표기',
      note: '항공기 소개에 좌석 넓이 약 17.7인치로 안내됩니다. 좌석 간격 표기 없음.',
      src: 'https://www.airbusan.com/content/common/introduction/aircraft' },
    { id: 'bu-a320-200', airline: 'airbusan', aircraft: 'A320-200', family: 'a320', config: '180석',
      seats: 180, layout: '미표기', pitchIn: null, pitchCm: null, widthIn: [17.9, 17.9], widthCm: [45.5, 45.5],
      recline: '미표기', monitor: '미표기', power: '미표기', wifi: '미표기',
      note: '항공기 소개에 좌석 넓이 약 17.9인치로 안내됩니다. 좌석 간격 표기 없음.',
      src: 'https://www.airbusan.com/content/common/introduction/aircraft' },

    /* ------------------------------------------------ ANA (전일본공수) */
    { id: 'nh-787-10', airline: 'ana', aircraft: 'B787-10', family: 'b787-10', config: '이코노미',
      seats: null, layout: '미표기', pitchIn: [34, 34], pitchCm: [86, 86], widthIn: null, widthCm: null,
      recline: '미표기', monitor: '13.3인치 (최전열 11.6인치)', power: 'PC 전원 + USB', wifi: '미표기',
      note: 'ANA 일본어 국제선 시트 안내에 좌석 폭 표기가 없습니다.',
      src: 'https://www.ana.co.jp/ja/jp/guide/flight_service_info/int-service/y/seat-b787_10/' },
    { id: 'nh-777-300er-new', airline: 'ana', aircraft: 'B777-300ER', family: 'b777-300er', config: '신 212석',
      seats: 212, layout: '미표기', pitchIn: [34, 34], pitchCm: [86, 86], widthIn: null, widthCm: null,
      recline: '미표기', monitor: '13.3인치 (최전열 11.6인치)', power: 'PC 전원 + USB', wifi: '미표기',
      note: '이코노미 116석 구성. 좌석 폭은 공식 페이지에 표기 없음.',
      src: 'https://www.ana.co.jp/ja/jp/guide/flight_service_info/int-service/y/seat-b777_300er_new/' },
    { id: 'nh-a380', airline: 'ana', aircraft: 'A380', family: 'a380', config: '이코노미 383석',
      seats: 383, layout: '미표기', pitchIn: [34, 34], pitchCm: [86, 86], widthIn: null, widthCm: null,
      recline: '미표기', monitor: '13.3인치 (최전열 10.1인치)', power: 'PC 전원 + USB', wifi: '미표기',
      note: 'ANA COUCHii(카우치 시트)는 32인치(81cm) 간격입니다.',
      src: 'https://www.ana.co.jp/ja/jp/guide/flight_service_info/int-service/y/seat-a380/' },
    { id: 'nh-787-9-215', airline: 'ana', aircraft: 'B787-9', family: 'b787-9', config: '215석',
      seats: 215, layout: '미표기', pitchIn: [34, 34], pitchCm: [86, 86], widthIn: null, widthCm: null,
      recline: '미표기', monitor: '9인치', power: 'PC 전원 + USB', wifi: '미표기',
      note: '206석·246석 구성도 있습니다. 좌석 폭은 공식 페이지에 표기 없음.',
      src: 'https://www.ana.co.jp/ja/jp/guide/flight_service_info/int-service/y/seat-b-787_9/' },
    { id: 'nh-787-8', airline: 'ana', aircraft: 'B787-8', family: 'b787-8', config: '이코노미',
      seats: null, layout: '미표기', pitchIn: [31, 31], pitchCm: [79, 79], widthIn: [17.2, 17.2], widthCm: [43.7, 43.7],
      recline: '미표기', monitor: '9인치', power: 'PC 전원 + USB', wifi: '미표기',
      note: '184석 기재는 34인치(86cm) 간격으로 안내됩니다.',
      src: 'https://www.ana.co.jp/ja/jp/guide/flight_service_info/int-service/y/seat-b-787_8/' },
    { id: 'nh-767-300er', airline: 'ana', aircraft: 'B767-300ER', family: 'b767-300er', config: '202석',
      seats: 202, layout: '미표기', pitchIn: [31, 31], pitchCm: [79, 79], widthIn: [17.9, 17.9], widthCm: [45.4, 45.4],
      recline: '미표기', monitor: '9인치', power: 'PC 전원 + USB', wifi: '미표기',
      note: '등받이를 젖히지 않고 기울어지는 Fixed Back Shell 좌석입니다.',
      src: 'https://www.ana.co.jp/ja/jp/guide/flight_service_info/int-service/y/seat-b777_300er/' },

    /* ------------------------------------------------ JAL (일본항공) */
    { id: 'jl-a350-1000', airline: 'jal', aircraft: 'A350-1000', family: 'a350-1000', config: '155석',
      seats: 155, layout: '3-3-3', pitchIn: [33.1, 33.9], pitchCm: [84, 86], widthIn: [18.1, 18.1], widthCm: [46, 46],
      recline: '미표기', monitor: '13인치 4K (일부 12인치)', power: 'AC 콘센트 + USB-A·C', wifi: '미표기',
      note: 'JAL은 좌석 폭을 팔걸이 사이(약 46cm) 기준으로 안내합니다.',
      src: 'https://www.jal.co.jp/jp/ja/inter/service/economy/seat/A350-1000.html' },
    { id: 'jl-sky-suite-777', airline: 'jal', aircraft: 'B777-300ER', family: 'b777-300er', config: 'SKY SUITE 777 · 147석',
      seats: 147, layout: '3-3-3', pitchIn: [33.1, 33.9], pitchCm: [84, 86], widthIn: [18.5, 18.5], widthCm: [47, 47],
      recline: '미표기', monitor: '10.6인치', power: '좌석 사이 공용 전원', wifi: '미표기',
      note: '', src: 'https://www.jal.co.jp/jp/ja/inter/service/economy/seat/skywider.html' },
    { id: 'jl-sky-suite-787', airline: 'jal', aircraft: 'B787-9', family: 'b787-9', config: 'SKY SUITE 787 · 2-4-2',
      seats: 190, layout: '2-4-2', pitchIn: [33.1, 33.1], pitchCm: [84, 84], widthIn: [18.9, 18.9], widthCm: [48, 48],
      recline: '미표기', monitor: '10.6인치', power: '전 좌석 전원', wifi: '미표기',
      note: '787-9(116석/190석)·787-8(88석) 공통 사양. 8석 배열로 같은 간격이면 폭이 5cm 넓다고 안내됩니다.',
      src: 'https://www.jal.co.jp/jp/ja/inter/service/economy/seat/skywider.html' },
    { id: 'jl-sky-suite-767', airline: 'jal', aircraft: 'B767-300ER', family: 'b767-300er', config: 'SKY SUITE 767 · 175석',
      seats: 175, layout: '2-3-2', pitchIn: [33.1, 33.9], pitchCm: [84, 86], widthIn: [17.7, 17.7], widthCm: [45, 45],
      recline: '미표기', monitor: '10.6인치', power: '좌석 사이 공용 전원', wifi: '미표기',
      note: '', src: 'https://www.jal.co.jp/jp/ja/inter/service/economy/seat/skywider.html' }
  ];

  /* 이륙보드 참고 기준 — 항공사 공식 기준이 아닙니다. 비행 시간이 길수록 넉넉한 간격이 편합니다. */
  var RECOMMEND = [
    { maxHours: 3, inches: 29, label: '3시간 이하 · 29인치 이상' },
    { maxHours: 6, inches: 31, label: '3~6시간 · 31인치 이상' },
    { maxHours: 10, inches: 32, label: '6~10시간 · 32인치 이상' },
    { maxHours: 999, inches: 33, label: '10시간 초과 · 33인치 이상' }
  ];

  var DEFAULTS = { airline: 'koreanair', seat: 'ka-787-9', hours: 6 };

  var PRESETS = [
    { id: 'jeju-tokyo', label: '제주항공 B737-8 · 인천→도쿄 2시간', airline: 'jejuair', seat: 'jj-737-8-7e', hours: 2 },
    { id: 'trinity-osaka', label: '트리니티 B737-800 · 인천→오사카 2시간', airline: 'trinity', seat: 'tr-737-800', hours: 2 },
    { id: 'ka-bangkok', label: '대한항공 A330-300 · 인천→방콕 6시간', airline: 'koreanair', seat: 'ka-a330-300', hours: 6 },
    { id: 'premia-la', label: '에어프레미아 B787-9 309석 · 인천→LA 11시간', airline: 'airpremia', seat: 'ap-787-9-309', hours: 11 },
    { id: 'ka-ny', label: '대한항공 B787-10 · 인천→뉴욕 14시간', airline: 'koreanair', seat: 'ka-787-10', hours: 14 },
    { id: 'ka-fukuoka', label: '대한항공 A321neo · 인천→후쿠오카 1시간 30분', airline: 'koreanair', seat: 'ka-a321neo', hours: 1.5 }
  ];

  function airlineById(id) {
    for (var i = 0; i < AIRLINES.length; i++) if (AIRLINES[i].id === id) return AIRLINES[i];
    return AIRLINES[0];
  }
  function seatById(id) {
    for (var i = 0; i < SEATS.length; i++) if (SEATS[i].id === id) return SEATS[i];
    return SEATS[0];
  }
  function seatsByAirline(airlineId) {
    var out = [];
    for (var i = 0; i < SEATS.length; i++) if (SEATS[i].airline === airlineId) out.push(SEATS[i]);
    return out;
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

  function trimNum(n) {
    var v = Math.round(Number(n) * 10) / 10;
    return String(v);
  }
  function hoursText(h) {
    var v = Number(h);
    if (!isFinite(v)) return '-';
    return trimNum(v) + '시간';
  }
  function hoursShort(h) {
    var v = Number(h);
    if (v === 1.5) return '1시간 30분';
    if (v === 2.5) return '2시간 30분';
    if (v === 3.5) return '3시간 30분';
    return trimNum(v) + '시간';
  }

  function recommendedFor(hours) {
    var h = Number(hours);
    for (var i = 0; i < RECOMMEND.length; i++) if (h <= RECOMMEND[i].maxHours) return RECOMMEND[i];
    return RECOMMEND[RECOMMEND.length - 1];
  }

  /* 인치 범위 → 표시 문자열: '33~34인치 (84~86cm)' / 값이 하나면 '32인치 (81cm)' */
  function rangeText(inMin, inMax, cmMin, cmMax, unitPrefix) {
    if (inMin === null || inMin === undefined) return '미표기';
    var prefix = unitPrefix || '';
    var inTxt = (inMin === inMax) ? trimNum(inMin) + '인치' : trimNum(inMin) + '~' + trimNum(inMax) + '인치';
    var cmTxt = '';
    if (cmMin !== null && cmMin !== undefined) {
      var cMin = Math.round(Number(cmMin) * 10) / 10;
      var cMax = (cmMax === null || cmMax === undefined) ? cMin : Math.round(Number(cmMax) * 10) / 10;
      cmTxt = (cMin === cMax) ? trimNum(cMin) + 'cm' : trimNum(cMin) + '~' + trimNum(cMax) + 'cm';
    }
    return prefix + inTxt + (cmTxt ? ' (' + cmTxt + ')' : '');
  }
  function pitchText(seat) { return rangeText(seat.pitchIn ? seat.pitchIn[0] : null, seat.pitchIn ? seat.pitchIn[1] : null, seat.pitchCm ? seat.pitchCm[0] : null, seat.pitchCm ? seat.pitchCm[1] : null); }
  function widthText(seat) { return rangeText(seat.widthIn ? seat.widthIn[0] : null, seat.widthIn ? seat.widthIn[1] : null, seat.widthCm ? seat.widthCm[0] : null, seat.widthCm ? seat.widthCm[1] : null); }

  /* 너비 참고 구분 — 이륙보드 자체 기준 */
  function widthLabel(seat) {
    if (!seat.widthIn) return { tone: 'info', text: '항공사 미표기' };
    var w = seat.widthIn[0];
    if (w >= 17.5) return { tone: 'ok', text: '넓은 편 (17.5인치 이상)' };
    if (w >= 17.0) return { tone: 'warn', text: '보통 (17~17.5인치)' };
    return { tone: 'need', text: '좁은 편 (17인치 미만)' };
  }

  /* 같은 기종(패밀리) 다른 항공사 — 같은 기종인데도 간격이 다르다는 점을 비교 */
  function sameFamily(seat, excludeSelf) {
    var out = [];
    for (var i = 0; i < SEATS.length; i++) {
      var s = SEATS[i];
      if (s.family !== seat.family) continue;
      if (excludeSelf && s.id === seat.id) continue;
      if (s.airline === seat.airline && s.aircraft === seat.aircraft && s.config === seat.config && excludeSelf) continue;
      out.push(s);
    }
    return out;
  }

  function airlineWider(seat) {
    var list = seatsByAirline(seat.airline).filter(function (s) {
      return s.id !== seat.id && s.pitchIn && seat.pitchIn && s.pitchIn[0] > seat.pitchIn[0];
    });
    list.sort(function (a, b) { return b.pitchIn[0] - a.pitchIn[0]; });
    return list;
  }

  function invalidResult(msg) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '항공사·기종·비행 시간을 확인하세요',
      desc: '항공사를 고르면 기종 목록이 바뀝니다. 비행 시간은 0.5~20시간 사이로 입력해 주세요.',
      numbers: [], rows: [], src: '', srcName: '', foot: ''
    };
  }

  function evaluate(input) {
    var raw = input || {};
    var seat = seatById(raw.seat);
    if (!seat || seat.airline !== (raw.airline || seat.airline)) {
      /* 항공사가 바뀌었는데 기종이 그 항공사 것이 아니면 그 항공사 첫 기종으로 */
      var first = seatsByAirline(raw.airline)[0];
      if (first) seat = first;
    }
    var hours = Number(raw.hours);
    if (!isFinite(hours) || hours <= 0 || hours > 20) return invalidResult('비행 시간은 0.5~20시간 사이로 입력하세요');

    var airline = airlineById(seat.airline);
    var rec = recommendedFor(hours);
    var wl = widthLabel(seat);
    var hasPitch = !!seat.pitchIn;
    var verdict;

    if (!hasPitch) {
      verdict = { level: 'unknown', tone: 'info', label: '간격 미표기', badge: '좌석 간격 미표기' };
    } else {
      var pMin = seat.pitchIn[0], pMax = seat.pitchIn[1];
      if (pMin >= rec.inches) {
        verdict = { level: 'ok', tone: 'ok', label: '권장 이상', badge: '권장 이상' };
      } else if (pMax >= rec.inches) {
        verdict = { level: 'partial', tone: 'warn', label: '일부 좌석만 권장 충족', badge: '일부 좌석만 권장 충족' };
      } else {
        var shortBy = Math.round((rec.inches - pMax) * 10) / 10;
        if (shortBy <= 1) verdict = { level: 'warn', tone: 'warn', label: '권장보다 1인치 이내 부족', badge: '권장보다 ' + shortBy + '인치 부족' };
        else verdict = { level: 'need', tone: 'need', label: '권장보다 ' + shortBy + '인치 좁음', badge: '권장보다 ' + shortBy + '인치 좁음' };
      }
    }

    var name = airline.name + ' ' + seat.aircraft + ' (' + seat.config + ')';
    var badge = name + ' · ' + verdict.badge;
    var headline;
    if (hasPitch) {
      var diff = Math.round((seat.pitchIn[0] - rec.inches) * 10) / 10;
      headline = hoursShort(hours) + ' 비행 기준 ' + rec.inches + '인치 권장 — 이 좌석 ' + pitchText(seat) + ' (' + (diff >= 0 ? '+' : '') + diff + '인치)';
    } else {
      headline = hoursShort(hours) + ' 비행 기준 ' + rec.inches + '인치 권장 — 이 좌석은 간격 미표기, 너비 ' + widthText(seat);
    }

    var desc = seat.note || (airline.name + ' ' + seat.aircraft + ' ' + seat.config + ' 구성·공식 좌석 안내 기준입니다.');

    var numbers = [
      { label: '좌석 간격', strong: pitchText(seat), em: hasPitch ? '권장 ' + rec.inches + '인치' : '항공사 미표기' },
      { label: '좌석 너비', strong: widthText(seat), em: wl.text },
      { label: '좌석 기울기', strong: seat.recline || '미표기', em: '공식 표기 기준' },
      { label: '개인 모니터', strong: seat.monitor || '미표기', em: seat.monitor && seat.monitor.indexOf('없음') === 0 ? '개인 기기 이용' : '공식 표기 기준' }
    ];

    var rows = [];
    function pushRow(n, s, e) { rows.push({ name: n, strong: s, em: e || '' }); }

    pushRow('전원·USB', seat.power || '미표기');
    pushRow('기내 Wi-Fi', seat.wifi || '미표기');
    var compTxt = (seat.layout && seat.layout !== '미표기') ? (seat.layout + ' · ' + seat.config) : seat.config;
    if (seat.seats && !/[석명]$/.test(seat.config)) compTxt += ' (' + seat.seats + '석)';
    pushRow('좌석 배열·구성', compTxt);

    pushRow('이륙보드 권장 기준', rec.label, '항공사 공식 기준이 아닌 참고 기준입니다');

    if (hasPitch) {
      var minDiff = Math.round((seat.pitchIn[0] - rec.inches) * 10) / 10;
      pushRow('권장선 대비', (minDiff >= 0 ? '+' : '') + minDiff + '인치', '좌석 간격 최소값 ' + trimNum(seat.pitchIn[0]) + '인치 − 권장 ' + rec.inches + '인치');
      pushRow('너비 참고 구분', wl.text, '팔걸이 안쪽 기준 — 항공사마다 재는 위치가 조금 다릅니다');
    }

    var fam = sameFamily(seat, true);
    if (fam.length) {
      /* 항공사별로 묶어 간격 값을 한 줄로: '에어프레미아 35·33·31인치 / ANA 34인치 / JAL 33.1인치' */
      var order = [], byAir = {};
      for (var f = 0; f < fam.length; f++) {
        var fs = fam[f];
        if (!byAir[fs.airline]) { byAir[fs.airline] = []; order.push(fs.airline); }
        if (!fs.pitchIn) { if (byAir[fs.airline].indexOf('미표기') < 0) byAir[fs.airline].push('미표기'); continue; }
        var pTxt = (fs.pitchIn[0] === fs.pitchIn[1]) ? trimNum(fs.pitchIn[0]) : trimNum(fs.pitchIn[0]) + '~' + trimNum(fs.pitchIn[1]);
        if (byAir[fs.airline].indexOf(pTxt) < 0) byAir[fs.airline].push(pTxt);
      }
      var famTxt = order.map(function (aid) {
        var vals = byAir[aid];
        var hasNum = vals.some(function (v) { return v !== '미표기'; });
        if (!hasNum) return airlineById(aid).name + ' 미표기';
        return airlineById(aid).name + ' ' + vals.filter(function (v) { return v !== '미표기'; }).join('·') + '인치';
      });
      pushRow('같은 기종 다른 항공사', famTxt.join(' / '), seat.aircraft + ' 기준 — 같은 기종도 항공사·구성에 따라 간격이 다릅니다');
    }

    var wider = airlineWider(seat);
    if (wider.length && hasPitch) {
      var wTxt = wider.slice(0, 2).map(function (s) {
        var d = Math.round((s.pitchIn[0] - seat.pitchIn[0]) * 10) / 10;
        return s.aircraft + ' ' + s.config + ' ' + (s.pitchIn[0] === s.pitchIn[1] ? trimNum(s.pitchIn[0]) : trimNum(s.pitchIn[0]) + '~' + trimNum(s.pitchIn[1])) + '인치' + (d > 0 ? ' (+' + d + ')' : '');
      });
      pushRow('같은 항공사 더 넓은 기종', wTxt.join(' / '));
    }

    var srcName = airline.name + ' 공식 좌석 안내';
    var foot = '기준일 ' + UPDATED + ' · 각 항공사 공식 홈페이지의 좌석 안내에 적힌 값만 옮겼습니다. 같은 기종도 구성·개조·기재 변경에 따라 달라질 수 있으니 예약·탑승 전 좌석 배치도에서 한 번 더 확인하세요. 권장 기준·너비 구분은 이륙보드 자체 참고 기준입니다.';

    return {
      valid: true, status: 'ok', tone: verdict.tone, level: verdict.level,
      badge: badge, headline: headline, desc: desc,
      numbers: numbers, rows: rows,
      src: seat.src, srcName: srcName, foot: foot,
      seat: seat, airline: airline, hours: hours, rec: rec
    };
  }

  function resultHTML(r) {
    if (!r) return '';
    if (!r.valid) {
      return '<div class="sgt__top sgt__top--need"><span class="sgt__badge sgt__badge--need">' + esc(r.badge) + '</span>' +
        '<p class="sgt__headline">' + esc(r.headline) + '</p><p class="sgt__desc">' + esc(r.desc) + '</p></div>';
    }
    var tone = r.tone;
    var html = '<div class="sgt__top sgt__top--' + tone + '">' +
      '<span class="sgt__badge sgt__badge--' + tone + '">' + esc(r.badge) + '</span>' +
      '<p class="sgt__headline">' + esc(r.headline) + '</p>' +
      '<p class="sgt__desc">' + esc(r.desc) + '</p>';
    html += '<ul class="sgt__numbers">';
    for (var i = 0; i < r.numbers.length; i++) {
      var n = r.numbers[i];
      html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
    }
    html += '</ul><ul class="sgt__rows">';
    for (var j = 0; j < r.rows.length; j++) {
      var row = r.rows[j];
      html += '<li><span class="sgt__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
    }
    html += '</ul>';
    if (r.src) {
      html += '<p class="sgt__src">출처: <a href="' + esc(r.src) + '" target="_blank" rel="noopener">' + esc(r.srcName) + '</a></p>';
    }
    html += '<p class="sgt__foot">' + esc(r.foot) + '</p></div>';
    return html;
  }

  function summaryText(r) {
    if (!r) return '';
    if (!r.valid) return '[이륙보드 항공사별 좌석 간격·너비 체크]\n' + r.headline;
    var lines = [];
    lines.push('[이륙보드 항공사별 이코노미 좌석 간격·너비 체크]');
    lines.push(r.airline.name + ' ' + r.seat.aircraft + ' (' + r.seat.config + ') · 비행 ' + hoursShort(r.hours));
    lines.push('판정: ' + r.badge);
    lines.push(r.headline);
    for (var i = 0; i < r.numbers.length; i++) lines.push('- ' + r.numbers[i].label + ': ' + r.numbers[i].strong + (r.numbers[i].em ? ' · ' + r.numbers[i].em : ''));
    for (var j = 0; j < r.rows.length; j++) lines.push('- ' + r.rows[j].name + ': ' + r.rows[j].strong);
    lines.push('기준일 ' + UPDATED + ' · 항공사 공식 좌석 안내 기준 참고 정보');
    return lines.join('\n');
  }

  /* ================================================================ 화면 연결 */
  var uiState = { airline: DEFAULTS.airline, seat: DEFAULTS.seat, hours: DEFAULTS.hours };
  var lastResult = null;

  function el(id) { return document.getElementById(id); }
  function setStatus(msg) { var node = el('sgt-copy-status'); if (node) node.textContent = msg || ''; }

  function fillSeats() {
    var sel = el('sgt-seat');
    if (!sel) return;
    var list = seatsByAirline(uiState.airline);
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      html += '<option value="' + esc(s.id) + '">' + esc(s.aircraft + ' (' + s.config + ')') + '</option>';
    }
    sel.innerHTML = html;
  }
  function syncDom() {
    if (el('sgt-airline')) el('sgt-airline').value = uiState.airline;
    fillSeats();
    if (el('sgt-seat')) el('sgt-seat').value = uiState.seat;
    if (el('sgt-hours')) el('sgt-hours').value = uiState.hours;
  }
  function readForm() {
    return {
      airline: el('sgt-airline') ? el('sgt-airline').value : uiState.airline,
      seat: el('sgt-seat') ? el('sgt-seat').value : uiState.seat,
      hours: el('sgt-hours') ? el('sgt-hours').value : uiState.hours
    };
  }
  function update() {
    var raw = readForm();
    var airlineChanged = raw.airline !== uiState.airline;
    uiState.airline = raw.airline;
    if (airlineChanged) {
      var list = seatsByAirline(uiState.airline);
      var known = list.some(function (s) { return s.id === raw.seat; });
      uiState.seat = known ? raw.seat : (list[0] ? list[0].id : DEFAULTS.seat);
      fillSeats();
      if (el('sgt-seat')) el('sgt-seat').value = uiState.seat;
    } else {
      uiState.seat = raw.seat;
    }
    uiState.hours = raw.hours;
    var result = evaluate({ airline: uiState.airline, seat: uiState.seat, hours: uiState.hours });
    lastResult = result;
    var box = el('sgt-result');
    if (box) box.innerHTML = resultHTML(result);
  }
  function applyPreset(p) {
    if (!p) return;
    uiState.airline = p.airline; uiState.seat = p.seat; uiState.hours = p.hours;
    syncDom(); setStatus(''); update();
  }
  function resetAll() {
    uiState.airline = DEFAULTS.airline; uiState.seat = DEFAULTS.seat; uiState.hours = DEFAULTS.hours;
    syncDom(); setStatus(''); update();
  }
  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) { setStatus(ok ? '좌석 비교 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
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
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '이륙보드 항공사별 이코노미 좌석 간격·너비 비교', text: text }, done);
    else copySummary();
  }
  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('sgt-form')) return;
    var savedSeat = uiState.seat;
    syncDom();
    uiState.seat = savedSeat;
    if (el('sgt-seat')) el('sgt-seat').value = savedSeat;
    ['sgt-airline', 'sgt-seat', 'sgt-hours'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });
    var presets = el('sgt-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-sgt-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-sgt-preset')));
      });
    }
    var form = el('sgt-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('sgt-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('sgt-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('sgt-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    update();
  }

  g.AirPickSeatGuide = {
    UPDATED: UPDATED,
    AIRLINES: AIRLINES,
    SEATS: SEATS,
    RECOMMEND: RECOMMEND,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    airlineById: airlineById,
    seatById: seatById,
    seatsByAirline: seatsByAirline,
    presetById: presetById,
    recommendedFor: recommendedFor,
    widthLabel: widthLabel,
    sameFamily: sameFamily,
    airlineWider: airlineWider,
    pitchText: pitchText,
    widthText: widthText,
    rangeText: rangeText,
    hoursText: hoursText,
    hoursShort: hoursShort,
    esc: esc,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.SeatGuideUI = {
    init: init, render: update, state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
