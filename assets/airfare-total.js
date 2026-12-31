/* =========================================================================
   이륙보드 · 항공권 총액(유류할증료·공항이용료·출국납부금) 계산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickAirfareTotal)과 화면 연결(AirfareTotalUI)을 나눕니다.
     계산은 tests/airfare-total.test.js 에서 검증합니다.
   · 기준(2026-12-27 확인)
       - 대한항공 2027년 1월 발권분 국제선 유류할증료(한국 출발·1인 편도·17단계):
         ~499마일 34,600 / 500~999 46,600 / 1,000~1,499 65,300 /
         1,500~1,999 81,200 / 2,000~2,999 102,500 / 3,000~3,999 103,800 /
         4,000~4,999 171,700 / 5,000~6,499 232,900 / 6,500~9,999 256,900원.
         2026년 12월분(25단계)은 50,800 / 69,500 / 97,500 / 120,200 / 169,600 /
         172,200 / 231,000 / 336,400 / 377,800원.
         왕복은 편도 금액의 2배, 좌석을 차지하지 않는 만 2세 미만 유아는 면제.
         2027년 2월분은 2027-01-16 전후 공지 예정으로 아직 반영하지 않았습니다.
       - 국제선 유류할증료는 대한항공(통합 대한항공·아시아나 편명) 2027년 1월분만
         계산합니다. 제주항공(12-21)·진에어(12-16)·트리니티항공(12-18)·에어부산(12-17)도
         1월분 공지를 냈지만 이 계산기에는 넣지 않습니다(2026년 12월 공지: 제주항공
         40~95달러, 진에어 34~88달러, 트리니티항공 40,100·69,600원, 에어부산
         인천-도쿄 71달러·인천-방콕 98달러 — 1월분은 공지·결제 화면 확인).
       - 국내선 2027년 1월분(편도): 대한항공·아시아나(통합)·제주항공·진에어·에어서울·
         이스타항공·에어부산 20,900원, 트리니티항공 19,800원. 2026년 12월분:
         대한항공·아시아나(12/16까지)·에어부산 24,200원, 제주항공·진에어·에어서울·
         이스타항공 25,300원, 트리니티항공 24,200원.
       - 공항이용료(인천국제공항공사 안내·국토교통부 eAIP GEN 4.1 · 부가세 포함):
         인천 국제 17,000원·국내 5,000원, 김포 국제 17,000원·국내 4,000원,
         김해·제주·청주·대구·광주·무안 등 한국공항공사 공항 국제 12,000원·국내 4,000원.
         만 2세 미만 어린이는 면제(2세 이상 13세 미만 장애인 등은 50% 감면 — 계산 제외).
       - 출국납부금(관광진흥개발기금법 시행령 · 2024-07-01 개정): 국제선 출국 1인
         7,000원. 만 12세 미만 어린이는 면제. 국내선에는 없습니다.
         국제질병퇴치기금 출국납부금 1,000원은 2025-01-01 폐지되어 붙지 않습니다.
       - 2026년 10~11월 공항이용료 인상 검토 보도가 있으나 2026-12-27 기준 미확정이라
         현행 요금으로 계산합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-27';
  var LEVY = 7000;                 /* 출국납부금(국제선 출국, 만 12세 미만 면제) */
  var LEVY_FREE_AGE = 12;
  var FACILITY_FREE_AGE = 2;

  var AIRPORTS = [
    { id: 'icn', label: '인천국제공항 (T1·T2)', short: '인천', intl: 17000, dom: 5000,
      note: '인천공항공사 · 국제여객 17,000원 · 국내여객 5,000원' },
    { id: 'gmp', label: '김포국제공항', short: '김포', intl: 17000, dom: 4000,
      note: '한국공항공사 · 국제여객 17,000원 · 국내여객 4,000원' },
    { id: 'local', label: '지방 국제공항 (김해·제주·청주·대구·광주·무안 등)', short: '지방', intl: 12000, dom: 4000,
      note: '한국공항공사 · 국제여객 12,000원 · 국내여객 4,000원' }
  ];

  /* 대한항공 국제선 유류할증료 (한국 출발 · 1인 편도 · 원) */
  var BANDS = [
    { id: '0', label: '~499마일', routes: '후쿠오카·칭다오·다롄·선양', jan: 34600, dec: 50800 },
    { id: '1', label: '500~999마일', routes: '도쿄(나리타)·오사카·삿포로·타이베이·김포–하네다', jan: 46600, dec: 69500 },
    { id: '2', label: '1,000~1,499마일', routes: '홍콩·마카오·광저우·울란바타르', jan: 65300, dec: 97500 },
    { id: '3', label: '1,500~1,999마일', routes: '다낭·하노이·세부·마닐라', jan: 81200, dec: 120200 },
    { id: '4', label: '2,000~2,999마일', routes: '방콕·싱가포르·호찌민·괌·푸껫', jan: 102500, dec: 169600 },
    { id: '5', label: '3,000~3,999마일', routes: '자카르타·덴파사르(발리)', jan: 103800, dec: 172200 },
    { id: '6', label: '4,000~4,999마일', routes: '두바이·호놀룰루·이스탄불·브리즈번', jan: 171700, dec: 231000 },
    { id: '7', label: '5,000~6,499마일', routes: 'LA·런던·파리·로마·시드니·밴쿠버', jan: 232900, dec: 336400 },
    { id: '8', label: '6,500~9,999마일', routes: '뉴욕·시카고·워싱턴·댈러스·토론토', jan: 256900, dec: 377800 }
  ];

  /* 국내선 항공사별 유류할증료 (전 노선 동일 · 1인 편도 · 원) */
  var DOM_AIRLINES = [
    { id: 'ke', label: '대한항공·아시아나(통합)', jan: 20900, dec: 24200,
      note: '통합 대한항공 출범(2026-12-17) 이후 아시아나 편명도 대한항공 요율' },
    { id: 'lcc', label: '제주항공·진에어·에어서울·이스타항공', jan: 20900, dec: 25300,
      note: '4개사 모두 1월 20,900원 · 12월 25,300원' },
    { id: 'busan', label: '에어부산', jan: 20900, dec: 24200,
      note: '1월 20,900원 · 12월 24,200원' },
    { id: 'trinity', label: '트리니티항공 (옛 티웨이항공)', jan: 19800, dec: 24200,
      note: '1월 19,800원 · 12월 24,200원' }
  ];

  var MONTHS = [
    { id: '2027-01', label: '2027년 1월 발권 (17단계 · 인하)', key: 'jan', short: '2027년 1월', other: '12월' },
    { id: '2026-12', label: '2026년 12월 발권 (25단계)', key: 'dec', short: '2026년 12월', other: '1월' }
  ];

  var LEGS = [
    { id: 'round', label: '왕복', n: 2 },
    { id: 'oneway', label: '편도', n: 1 }
  ];

  var DEFAULTS = {
    trip: 'intl', airport: 'icn', band: '1', airline: 'ke', month: '2027-01', legs: 'round',
    adults: 1, children: 0, infants: 0, fare: 180000
  };

  var PRESETS = [
    { id: 'tokyo-2', label: '설 연휴 도쿄 왕복 2인 · 1월 발권', trip: 'intl', airport: 'icn', band: '1', airline: 'ke', month: '2027-01', legs: 'round', adults: 2, children: 0, infants: 0, fare: 260000 },
    { id: 'tokyo-dec', label: '같은 일정 12월 발권 — 차액 비교', trip: 'intl', airport: 'icn', band: '1', airline: 'ke', month: '2026-12', legs: 'round', adults: 2, children: 0, infants: 0, fare: 260000 },
    { id: 'fukuoka-1', label: '후쿠오카 1인 왕복 (499마일 이하)', trip: 'intl', airport: 'gmp', band: '0', airline: 'ke', month: '2027-01', legs: 'round', adults: 1, children: 0, infants: 0, fare: 140000 },
    { id: 'nyc-family', label: '뉴욕 성인 2 + 어린이 1 왕복', trip: 'intl', airport: 'icn', band: '8', airline: 'ke', month: '2027-01', legs: 'round', adults: 2, children: 1, infants: 0, fare: 1250000 },
    { id: 'jeju-dom', label: '김포→제주 국내선 왕복 2인 · 제주항공', trip: 'dom', airport: 'gmp', band: '0', airline: 'lcc', month: '2027-01', legs: 'round', adults: 2, children: 0, infants: 0, fare: 55000 },
    { id: 'busan-infant', label: '김해→도쿄 성인 2 + 유아 1 편도', trip: 'intl', airport: 'local', band: '1', airline: 'ke', month: '2027-01', legs: 'oneway', adults: 2, children: 0, infants: 1, fare: 150000 }
  ];

  function airportById(id) {
    for (var i = 0; i < AIRPORTS.length; i++) if (AIRPORTS[i].id === id) return AIRPORTS[i];
    return AIRPORTS[0];
  }
  function bandById(id) {
    for (var i = 0; i < BANDS.length; i++) if (BANDS[i].id === String(id)) return BANDS[i];
    return BANDS[1];
  }
  function domAirlineById(id) {
    for (var i = 0; i < DOM_AIRLINES.length; i++) if (DOM_AIRLINES[i].id === id) return DOM_AIRLINES[i];
    return DOM_AIRLINES[0];
  }
  function monthById(id) {
    for (var i = 0; i < MONTHS.length; i++) if (MONTHS[i].id === id) return MONTHS[i];
    return MONTHS[0];
  }
  function legsById(id) {
    for (var i = 0; i < LEGS.length; i++) if (LEGS[i].id === id) return LEGS[i];
    return LEGS[0];
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  function fmtWon(n) {
    var v = Math.round(Number(n) || 0);
    var neg = v < 0;
    var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s + '원';
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function intIn(v, fallback) {
    var n = Math.round(Number(v));
    if (!isFinite(n)) return fallback;
    return n;
  }

  /* 유류할증료 1인 편도 (원) — monthKey: 'jan' | 'dec' */
  function fuelOneWay(trip, bandId, airlineId, monthKey) {
    if (trip === 'dom') {
      var a = domAirlineById(airlineId);
      return monthKey === 'dec' ? a.dec : a.jan;
    }
    var b = bandById(bandId);
    return monthKey === 'dec' ? b.dec : b.jan;
  }

  function invalidResult(msg) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '인원·운임을 확인하세요',
      desc: '성인·어린이·유아 인원과 항공 운임(0 이상)을 숫자로 넣어 주세요.',
      numbers: [], rows: [], foot: ''
    };
  }

  /* ------------------------------------------------------------ 계산 로직 */
  function evaluate(input) {
    var raw = input || {};
    var trip = raw.trip === 'dom' ? 'dom' : 'intl';
    var airport = airportById(raw.airport);
    var band = bandById(raw.band);
    var airline = trip === 'dom' ? domAirlineById(raw.airline) : DOM_AIRLINES[0];
    var month = monthById(raw.month);
    var legs = legsById(raw.legs);
    var adults = intIn(raw.adults, NaN);
    var children = intIn(raw.children, 0);
    var infants = intIn(raw.infants, 0);
    var fare = Math.round(Number(raw.fare));
    if (raw.fare === '' || raw.fare === null || raw.fare === undefined) fare = 0;
    if (!isFinite(adults) || adults < 0 || !isFinite(children) || children < 0 || !isFinite(infants) || infants < 0) {
      return invalidResult('인원은 0 이상의 정수로 입력하세요');
    }
    if (adults + children + infants < 1) return invalidResult('탑승 인원을 1명 이상 넣어 주세요');
    if (infants > adults + children) {
      return invalidResult('유아는 좌석을 차지하는 성인·어린이 1명당 1명까지 동반할 수 있습니다');
    }
    if (!isFinite(fare) || fare < 0) return invalidResult('항공 운임은 0원 이상으로 입력하세요');
    if (fare > 50000000) return invalidResult('항공 운임이 너무 큽니다 — 1인 편도 운임(원)을 확인하세요');

    var n = legs.n;
    var paying = adults + children;                 /* 좌석 사용 인원 — 유류할증료·공항이용료 대상 */
    var fuelPer = fuelOneWay(trip, band.id, airline.id, month.key) * n;  /* 1인 왕복/편도 */
    var fuelTotal = fuelPer * paying;
    var facility = trip === 'dom' ? airport.dom : airport.intl;
    var facilityTotal = facility * paying * n;
    var levyTotal = trip === 'intl' ? LEVY * adults * n : 0;   /* 만 12세 미만(어린이·유아) 면제 */
    var fareTotal = fare * adults * n;              /* 운임은 성인 기준으로만 합산 */
    var total = fareTotal + fuelTotal + facilityTotal + levyTotal;

    /* 반대 달(12월↔1월) 발권 시 같은 조건 총액 */
    var otherKey = month.key === 'jan' ? 'dec' : 'jan';
    var fuelOtherPer = fuelOneWay(trip, band.id, airline.id, otherKey) * n;
    var otherTotal = fareTotal + fuelOtherPer * paying + facilityTotal + levyTotal;
    var diff = otherTotal - total;                  /* 양수 = 지금 달(선택)이 저렴 */
    var fuelDiffOne = (month.key === 'jan' ? (bandById(band.id).dec - bandById(band.id).jan) : (bandById(band.id).jan - bandById(band.id).dec));
    if (trip === 'dom') {
      var a2 = domAirlineById(airline.id);
      fuelDiffOne = month.key === 'jan' ? (a2.dec - a2.jan) : (a2.jan - a2.dec);
    }

    var feeLabel = trip === 'dom' ? '국내선 여객공항이용료' : '국제여객공항이용료';
    var levyLabel = trip === 'dom' ? '출국납부금 없음(국내선)' : '출국납부금';
    var perAdult = fare * n + fuelPer + facility * n + (trip === 'intl' ? LEVY * n : 0);

    var status, tone, badge, headline, desc;
    if (month.key === 'jan' && diff > 0) {
      status = 'jan'; tone = 'ok';
      badge = month.short + ' 발권 · ' + legs.label + ' ' + (adults + children + infants) + '인 ' + fmtWon(total);
      headline = month.short + ' 발권이 ' + month.other + '보다 ' + fmtWon(diff) + ' 저렴합니다';
      desc = (trip === 'dom'
        ? airport.short + ' 출발 국내선 ' + airline.label + ' — 유류할증료 1인 편도 ' + fmtWon(fuelOneWay(trip, band.id, airline.id, 'jan')) + ' × ' + legs.label + ' ' + n + '(' + paying + '명)'
        : airport.short + ' 출발 ' + band.label + ' 대한항공 국제선 — 유류할증료 1인 편도 ' + fmtWon(fuelOneWay(trip, band.id, airline.id, 'jan')) + ' × ' + legs.label + ' ' + n + '(' + paying + '명)')
        + ', 공항이용료 ' + fmtWon(facility) + (trip === 'intl' ? ' · 출국납부금 ' + fmtWon(LEVY) : '') + '을 더한 예상 총액입니다.';
    } else if (month.key === 'dec' && diff < 0) {
      status = 'dec'; tone = 'warn';
      badge = month.short + ' 발권 · ' + legs.label + ' ' + (adults + children + infants) + '인 ' + fmtWon(total);
      headline = month.short + ' 발권은 1월보다 ' + fmtWon(-diff) + ' 비쌉니다 — 1월 1일 이후 발권을 비교하세요';
      desc = '유류할증료는 탑승일이 아니라 발권일 기준입니다. 12월에 발권해야 하는 사정이 없다면 2027년 1월 발권분(17단계)이 ' + fmtWon(-diff) + ' 저렴합니다.';
    } else {
      status = 'same'; tone = 'info';
      badge = month.short + ' 발권 · ' + legs.label + ' ' + (adults + children + infants) + '인 ' + fmtWon(total);
      headline = month.short + ' 발권 예상 총액 ' + fmtWon(total);
      desc = '유류할증료·공항이용료' + (trip === 'intl' ? '·출국납부금' : '') + '을 모두 더한 예상 결제액입니다.';
    }

    var numbers = [], rows = [];
    function pushNum(label, strong, em) { numbers.push({ label: label, strong: strong, em: em || '' }); }
    function pushRow(name, strong, em) { rows.push({ name: name, strong: strong, em: em || '' }); }

    pushNum('총 결제 예상액', fmtWon(total), trip === 'intl' ? '운임 + 유류 + 공항이용료 + 출국납부금' : '운임 + 유류 + 국내선 공항이용료');
    pushNum('유류할증료', fmtWon(fuelTotal), '1인 ' + fmtWon(fuelPer) + ' × ' + paying + '명 · ' + (trip === 'dom' ? airline.label : '대한항공 국제선 ' + band.label));
    pushNum('공항이용료·출국납부금', fmtWon(facilityTotal + levyTotal), '공항이용료 ' + fmtWon(facilityTotal) + (trip === 'intl' ? ' + 출국납부금 ' + fmtWon(levyTotal) : ' · 출국납부금 없음'));
    pushNum(month.other + ' 대비', diff > 0 ? fmtWon(diff) + ' 저렴' : (diff < 0 ? fmtWon(-diff) + ' 비쌈' : '차이 없음'), month.other + ' 발권 총액 ' + fmtWon(otherTotal));

    pushRow('항공 운임', fmtWon(fareTotal), fare > 0 ? '성인 1인 편도 ' + fmtWon(fare) + ' × ' + legs.label + ' ' + n + ' × 성인 ' + adults + '명' + (children > 0 ? ' · 어린이 운임은 항공사 요금표 확인(합계 미포함)' : '') : '운임 미입력 — 유류할증료·공항이용료' + (trip === 'intl' ? '·출국납부금' : '') + '만 계산');
    pushRow('유류할증료 (1인 ' + legs.label + ')', fmtWon(fuelPer), (trip === 'dom' ? airline.label : '대한항공 통합 · ' + band.label + ' (' + band.routes + ')') + ' · ' + month.short + ' 발권 ' + fmtWon(fuelPer / n) + ' × ' + n + ' · 좌석 미점유 만 2세 미만 유아 면제');
    pushRow(feeLabel, fmtWon(facility) + ' / 1인 ' + legs.label, airport.label + ' · ' + airport.note + ' · 만 2세 미만 면제');
    pushRow(levyLabel, trip === 'intl' ? fmtWon(LEVY) + ' / 성인 1인 ' + legs.label : '0원', trip === 'intl' ? '출국납부금 7,000원 · 만 12세 미만 면제(어린이·유아 0원) · 국제질병퇴치기금 1,000원은 2025-01-01 폐지' : '국내선에는 출국납부금이 없습니다');
    pushRow('1인 기준 (성인)', fmtWon(perAdult), '운임 ' + fmtWon(fare * n) + ' + 유류 ' + fmtWon(fuelPer) + ' + 공항이용료 ' + fmtWon(facility * n) + (trip === 'intl' ? ' + 출국납부금 ' + fmtWon(LEVY * n) : ''));
    pushRow(month.other + ' 발권 시 총액', fmtWon(otherTotal), '같은 운임·인원에서 유류할증료만 ' + month.other + ' 요율로 바꾼 값 · 차액 ' + fmtWon(Math.abs(otherTotal - total)));
    pushRow('탑승 인원', '성인 ' + adults + ' · 어린이 ' + children + ' · 유아 ' + infants, '어린이(만 2~11세): 유류·공항이용료 부담, 출국납부금 면제 · 유아(만 2세 미만): 유류·공항이용료·출국납부금 모두 면제');
    if (trip === 'intl') pushRow('다른 항공사 국제선', '별도 확인 필요', '이 계산기는 대한항공(통합) 2027년 1월 요율만 계산 — 제주항공(2026-12-21)·진에어(2026-12-16)·트리니티항공(2026-12-18)·에어부산(2026-12-17)도 2027년 1월분 공지, 다른 항공사는 공지·결제 화면 확인');
    pushRow('납부 방법', '항공권에 포함', '공항이용료·출국납부금은 항공권을 살 때 함께 받습니다(공항 창구 별도 납부 없음) · 요금은 부가세 포함');

    var foot = '기준일 ' + UPDATED + ' · 대한항공 2027년 1월 발권분 유류할증료 공지(2026-12-16), 항공사별 국내선 1월분 공지, 인천국제공항공사·한국공항공사 공항이용료 안내(국토교통부 eAIP GEN 4.1), 관광진흥개발기금법 시행령(출국납부금 7,000원)을 정리한 참고값입니다. 실제 결제 금액은 항공사·여행사 예약 화면의 세금·수수료를 확인하세요. 공항이용료 인상안(2026년 보도)은 아직 확정되지 않아 반영하지 않았습니다.';

    return {
      valid: true, status: status, tone: tone, badge: badge, headline: headline, desc: desc,
      trip: trip, airportId: airport.id, bandId: band.id, airlineId: airline.id, monthId: month.id, legsId: legs.id,
      adults: adults, children: children, infants: infants, fare: fare,
      fuelPer: fuelPer, fuelTotal: fuelTotal, facility: facility, facilityTotal: facilityTotal,
      levyTotal: levyTotal, fareTotal: fareTotal, total: total, otherTotal: otherTotal, diff: diff,
      fuelDiffOne: fuelDiffOne, numbers: numbers, rows: rows, foot: foot
    };
  }

  /* ------------------------------------------------------------ 결과 HTML */
  function summaryText(r) {
    if (!r || !r.valid) return '이륙보드 항공권 총액 계산기 — 인원과 운임을 입력하세요.\nairpick-kr.github.io/airfare-total.html';
    var lines = [];
    lines.push('[이륙보드 항공권 총액 계산기]');
    lines.push('- 조건: ' + (r.trip === 'dom' ? '국내선' : '국제선') + ' ' + airportById(r.airportId).short + ' 출발 · ' + (r.trip === 'dom' ? domAirlineById(r.airlineId).label : '대한항공 통합 ' + bandById(r.bandId).label) + ' · ' + monthById(r.monthId).short + ' 발권 · ' + legsById(r.legsId).label);
    lines.push('- 판정: ' + r.badge);
    lines.push('- ' + r.headline);
    for (var i = 0; i < r.numbers.length; i++) lines.push('- ' + r.numbers[i].label + ': ' + r.numbers[i].strong + (r.numbers[i].em ? ' (' + r.numbers[i].em + ')' : ''));
    lines.push('airpick-kr.github.io/airfare-total.html');
    return lines.join('\n');
  }

  function resultHTML(r) {
    if (!r) return '';
    var html = '<div class="aft__top aft__top--' + r.tone + '">';
    html += '<span class="aft__badge aft__badge--' + r.tone + '">' + esc(r.badge) + '</span>';
    html += '<p class="aft__headline">' + esc(r.headline) + '</p>';
    html += '<p class="aft__desc">' + esc(r.desc) + '</p>';
    if (r.numbers && r.numbers.length) {
      html += '<ul class="aft__numbers">';
      for (var i = 0; i < r.numbers.length; i++) {
        var n = r.numbers[i];
        html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.rows && r.rows.length) {
      html += '<ul class="aft__rows">';
      for (var j = 0; j < r.rows.length; j++) {
        var row = r.rows[j];
        html += '<li><span class="aft__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.foot) html += '<p class="aft__foot">' + esc(r.foot) + '</p>';
    html += '</div>';
    return html;
  }

  /* ================================================================ 화면 연결 */
  var uiState = {
    trip: DEFAULTS.trip, airport: DEFAULTS.airport, band: DEFAULTS.band, airline: DEFAULTS.airline,
    month: DEFAULTS.month, legs: DEFAULTS.legs, adults: DEFAULTS.adults, children: DEFAULTS.children,
    infants: DEFAULTS.infants, fare: DEFAULTS.fare
  };
  var lastResult = null;
  var presetApplied = false;

  function el(id) { return document.getElementById(id); }
  function setStatus(msg) { var node = el('aft-copy-status'); if (node) node.textContent = msg || ''; }

  function syncDom() {
    if (el('aft-trip')) el('aft-trip').value = uiState.trip;
    if (el('aft-airport')) el('aft-airport').value = uiState.airport;
    if (el('aft-band')) el('aft-band').value = uiState.band;
    if (el('aft-airline')) el('aft-airline').value = uiState.airline;
    if (el('aft-month')) el('aft-month').value = uiState.month;
    if (el('aft-legs')) el('aft-legs').value = uiState.legs;
    if (el('aft-adults')) el('aft-adults').value = uiState.adults;
    if (el('aft-children')) el('aft-children').value = uiState.children;
    if (el('aft-infants')) el('aft-infants').value = uiState.infants;
    if (el('aft-fare')) el('aft-fare').value = uiState.fare;
    syncVisibility();
  }

  /* 국제선이면 항공사(대한항공 통합) 고정·거리 구간 표시, 국내선이면 구간 숨김 */
  function syncVisibility() {
    var trip = el('aft-trip') ? el('aft-trip').value : uiState.trip;
    var bandField = el('aft-band-field');
    var airlineField = el('aft-airline-field');
    var intlNote = el('aft-airline-intl-note');
    if (bandField) bandField.hidden = (trip === 'dom');
    if (airlineField) airlineField.hidden = (trip === 'intl');
    if (intlNote) intlNote.hidden = (trip === 'dom');
  }

  function readForm() {
    return {
      trip: el('aft-trip') ? el('aft-trip').value : uiState.trip,
      airport: el('aft-airport') ? el('aft-airport').value : uiState.airport,
      band: el('aft-band') ? el('aft-band').value : uiState.band,
      airline: el('aft-airline') ? el('aft-airline').value : uiState.airline,
      month: el('aft-month') ? el('aft-month').value : uiState.month,
      legs: el('aft-legs') ? el('aft-legs').value : uiState.legs,
      adults: el('aft-adults') ? el('aft-adults').value : uiState.adults,
      children: el('aft-children') ? el('aft-children').value : uiState.children,
      infants: el('aft-infants') ? el('aft-infants').value : uiState.infants,
      fare: el('aft-fare') ? el('aft-fare').value : uiState.fare
    };
  }
  function update() {
    var raw = readForm();
    for (var k in raw) if (Object.prototype.hasOwnProperty.call(raw, k)) uiState[k] = raw[k];
    var result = evaluate({
      trip: uiState.trip, airport: uiState.airport, band: uiState.band, airline: uiState.airline,
      month: uiState.month, legs: uiState.legs, adults: uiState.adults, children: uiState.children,
      infants: uiState.infants, fare: uiState.fare
    });
    lastResult = result;
    var box = el('aft-result');
    if (box) box.innerHTML = resultHTML(result);
  }
  function applyPreset(p) {
    if (!p) return;
    uiState.trip = p.trip; uiState.airport = p.airport; uiState.band = p.band; uiState.airline = p.airline;
    uiState.month = p.month; uiState.legs = p.legs; uiState.adults = p.adults; uiState.children = p.children;
    uiState.infants = p.infants; uiState.fare = p.fare;
    presetApplied = true;
    syncDom(); setStatus(''); update();
  }
  function resetAll() {
    for (var k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) uiState[k] = DEFAULTS[k];
    presetApplied = false;
    syncDom(); setStatus(''); update();
  }
  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) { setStatus(ok ? '항공권 총액 계산 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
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
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '이륙보드 항공권 총액 계산기', text: text }, done);
    else copySummary();
  }
  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('aft-form')) return;
    syncDom();
    ['aft-trip', 'aft-airport', 'aft-band', 'aft-airline', 'aft-month', 'aft-legs', 'aft-adults', 'aft-children', 'aft-infants', 'aft-fare'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); syncVisibility(); update(); });
      node.addEventListener('change', function () { setStatus(''); syncVisibility(); update(); });
    });
    var presets = el('aft-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-aft-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-aft-preset')));
      });
    }
    var form = el('aft-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('aft-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('aft-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('aft-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    if (!presetApplied) update();
  }

  g.AirPickAirfareTotal = {
    UPDATED: UPDATED,
    LEVY: LEVY,
    LEVY_FREE_AGE: LEVY_FREE_AGE,
    FACILITY_FREE_AGE: FACILITY_FREE_AGE,
    AIRPORTS: AIRPORTS,
    BANDS: BANDS,
    DOM_AIRLINES: DOM_AIRLINES,
    MONTHS: MONTHS,
    LEGS: LEGS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    airportById: airportById,
    bandById: bandById,
    domAirlineById: domAirlineById,
    monthById: monthById,
    legsById: legsById,
    presetById: presetById,
    fuelOneWay: fuelOneWay,
    fmtWon: fmtWon,
    esc: esc,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.AirfareTotalUI = {
    init: init, render: update, state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
