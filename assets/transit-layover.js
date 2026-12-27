/* =========================================================================
   에어픽(AirPick) · 경유·환승 시간 안전도 & 공항 밖 시내 나들이 판정기 (TransitLayover)
   -------------------------------------------------------------------------
   · 순수 계산 로직(TransitLayover)과 화면 연결(TransitLayoverUI)을 나눠 둡니다.
     계산 로직은 tests/transit-layover.test.js 에서 검증합니다.
   · 경유 공항(12곳)과 환승 대기 시간, 수하물 연결(자동 연결 vs 찾아서 재위탁),
     다른 터미널 이동 여부를 넣으면
       - 최소 권장 환승 시간(MCT + 터미널 이동 + 수하물 재위탁) 대비 여유 시간
       - 환승 판정 배지(여유 / 적정 / 빠듯·주의 / 위험)
       - 공항 밖 시내 나들이(스톱오버) 가능 여부와 시내 체류 가능 시간
       - 공항별 시내 왕복 소요시간·무료 환승투어·공항 안 즐길거리
       - 카톡·메모 저장용 결과 복사
     를 만듭니다.
   · 환승 최소 시간은 공항·항공사·터미널·탑승권 발권 방식에 따라 달라지는 참고값입니다.
     시내 나들이는 입국심사·세관(45분)과 출국심사·보안·탑승구 여유(90분), 시내 왕복
     편도 시간×2 + 대기 15분을 빼고 남는 시간으로 판정합니다(참고용 추정).
     기준일 2026-12-20.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';

  var STORE_AIRPORT = 'airpick.transit.airport.v1';
  var STORE_BAGGAGE = 'airpick.transit.baggage.v1';
  var STORE_TERMINAL = 'airpick.transit.terminal.v1';

  /* 수하물을 찾아 재위탁할 때 더 잡아야 하는 시간(입국심사·수하물 수취·체크인·보안) */
  var RECHECK_EXTRA = 90;
  /* 공항 밖으로 나갈 때: 도착 후 입국심사·수하물 수취·세관 */
  var ARRIVAL_EXIT_MIN = 45;
  /* 다시 공항으로 돌아와 출국심사·보안·탑승구까지 남겨 둘 시간 */
  var DEPART_AIRPORT_MIN = 90;
  /* 시내 왕복에 더하는 대기·환승·도보 여유 */
  var CITY_WAIT_MIN = 15;

  var BADGES = {
    easy: { key: 'easy', label: '여유', desc: '최소 권장 시간보다 1시간 이상 남습니다. 공항 안에서 여유 있게 쉬거나 라운지를 이용하기 좋습니다.' },
    ok: { key: 'ok', label: '적정', desc: '최소 권장 시간보다 20분 이상 남습니다. 탑승구 위치와 이동 동선만 미리 확인하세요.' },
    tight: { key: 'tight', label: '빠듯·주의', desc: '최소 권장 시간에 겨우 맞습니다. 탑승구가 멀거나 입국심사가 붐비면 놓칠 수 있습니다.' },
    danger: { key: 'danger', label: '위험', desc: '최소 권장 시간보다 짧습니다. 수하물 재위탁·터미널 이동이 있으면 연결이 끊길 위험이 큽니다.' }
  };

  var AIRPORTS = [
    {
      id: 'icn', code: 'ICN', name: '인천국제공항', city: '서울', country: '한국',
      mct: 60, mctRange: '45~70분(항공사별)', terminalChange: 30,
      terminalNote: 'T1↔T2는 환승 셔틀트레인으로 90분, 탑승동(100번대 게이트) 경유는 60~75분입니다. T2는 대한항공·아시아나·진에어·에어부산 등, T1은 제주항공·티웨이·외항사 대부분이 이용합니다.',
      cityName: '서울역', cityOneWayMin: 43,
      cityTransport: '공항철도 직통열차 서울역 43분(13,000원, T2 51분) · 일반열차 59분(4,750원) · 리무진 60~90분',
      transitTour: {
        name: '인천공항 환승투어 (Transit Tour)',
        summary: '무료~US$3 · 3~5시간 코스 · 체류 24시간 이하 · 여권과 도착·출발 탑승권 지참 · 출발 30분 전 등록. 경복궁·인사동 09:00~14:00(화~일), 홍대 14:00~18:00, 신포시장 15:00~18:00(매일), 인천 시장·소래포구 10:00~15:00 등.',
        minLayover: 300, maxLayover: 1440
      },
      inAirport: '24시간 스카이허브라운지(T1·T2 동·서편, 21:30~22:00 정비) · 무료 냅존·코지존(T1 동편) · T1 동편 4층 환승라운지 K-Culture Zone(한복·공예 체험 09:00~20:00) · 유료 샤워실(일반 15,000원·환승객 7,000원)',
      note: '인천공항은 공항이 정한 단일 최소 환승 시간이 없고 항공사·터미널 조합마다 다릅니다. 항공권을 따로 산 셀프 환승은 입국·수하물 수취·재체크인이 필요해 최소 3시간을 잡으세요.'
    },
    {
      id: 'nrt', code: 'NRT', name: '나리타국제공항', city: '도쿄', country: '일본',
      mct: 90, mctRange: '국제선 환승 90분', terminalChange: 30,
      terminalNote: 'T1·T2·T3 사이는 환승 셔틀버스로 8~28분(T3↔T1 24~28분, 일부 시간대만 운행). 국제선→국제선 환승은 짐을 찾지 않고 셔틀버스로 이동합니다.',
      cityName: '우에노·도쿄역', cityOneWayMin: 41,
      cityTransport: '스카이라이너 우에노 41분(2,580엔) · 나리타 익스프레스 도쿄역 53~60분(3,140엔) · 나리타시내 전철 약 10분',
      transitTour: {
        name: 'Narita Transit & Stay Program',
        summary: '무료 자원봉사 가이드 투어(3~5시간, 09~11시 출발, 2026-10-01 재개) · 교통·식비·입장료는 본인 부담 · 사전 예약 · 일본 입국 가능 국적·비자 조건 확인.',
        minLayover: 240, maxLayover: 1440
      },
      inAirport: 'T1·T2·T3 면세점·식당가와 전망데크 · 항공사·PP 제휴 라운지 · 나리타산 신쇼지(전철 약 10분)',
      note: '나리타는 00:00~06:00 사이 항공기가 운항하지 않아 심야 환승객은 입국심사 후 공항 밖 호텔로 나가야 합니다.'
    },
    {
      id: 'hnd', code: 'HND', name: '하네다공항', city: '도쿄', country: '일본',
      mct: 60, mctRange: '60~70분', terminalChange: 30,
      terminalNote: '국제선은 주로 T3, 국내선은 T1·T2입니다. 터미널 간 무료 셔틀버스·모노레일로 15~20분 걸립니다.',
      cityName: '하마마쓰초·도쿄역', cityOneWayMin: 20,
      cityTransport: '모노레일 하마마쓰초 13분(520엔) · 게이큐선 시나가와 11분(330엔) · 도쿄역까지 약 25~30분',
      transitTour: null,
      inAirport: 'T3 4층 에도코지 상점가·식당가 · 전망데크 · 공항 온천 · 항공사·PP 제휴 라운지',
      note: '하네다 공항 공식 무료 환승 투어는 없습니다. 도쿄 시내가 가까워 왕복 1시간 안팎으로 다녀올 수 있습니다.'
    },
    {
      id: 'tpe', code: 'TPE', name: '타이완 타오위안국제공항', city: '타이베이', country: '대만',
      mct: 90, mctRange: '국제선 환승 90분', terminalChange: 15,
      terminalNote: 'T1↔T2는 스카이트레인으로 10~15분, 환승 보안검색을 다시 거칩니다. 탑승구 30분 전 도착을 권고합니다.',
      cityName: '타이베이역', cityOneWayMin: 35,
      cityTransport: '공항 MRT 직행 타이베이역 35~39분(NT$160) · 완행 50분',
      transitTour: {
        name: 'Free Half-Day Tour (무료 반일 투어)',
        summary: '무료 약 4시간 투어(오전·오후 회차) · 체류 7~24시간 · 온라인 사전 예약(5~90일 전, 잔여석은 당일 접수) · 대만 입국 가능 국적·비자 조건 확인.',
        minLayover: 420, maxLayover: 1440
      },
      inAirport: 'T1·T2 면세점·식당가 · 무료 투어 데스크(도착 로비) · PP 제휴 라운지',
      note: '환승 보안검색을 다시 거치며, 탑승구에는 30분 전까지 도착하는 것이 좋습니다.'
    },
    {
      id: 'hkg', code: 'HKG', name: '홍콩국제공항', city: '홍콩', country: '홍콩',
      mct: 60, mctRange: '항공사별 50~90분(공식 최소 시간 없음)', terminalChange: 0,
      terminalNote: '단일 터미널(T1)과 미드필드 콘코스로 이뤄져 터미널 이동은 없습니다. 모든 환승객이 환승 보안검색을 거칩니다.',
      cityName: '홍콩역(센트럴)', cityOneWayMin: 24,
      cityTransport: '공항 익스프레스 홍콩역 24분(HK$115~120) · 구룡역 22분',
      transitTour: null,
      inAirport: 'T1 면세점·식당가 · 항공사·PP 제휴 라운지 · 공항 호텔(리젠트)',
      note: '공항 공식 안내는 최소 환승 시간이 "항공사·목적지별로 다르다"고만 밝힙니다. 같은 터미널이라도 90분을 잡으면 여유롭습니다.'
    },
    {
      id: 'sin', code: 'SIN', name: '싱가포르 창이공항', city: '싱가포르', country: '싱가포르',
      mct: 90, mctRange: 'T1~T3 90분, T4 포함 120분', terminalChange: 30,
      terminalNote: 'T1·T2·T3는 스카이트레인으로 무료 이동, T4는 트랜짓 셔틀버스로 10~18분 걸립니다.',
      cityName: '시티홀', cityOneWayMin: 35,
      cityTransport: 'MRT 이스트웨스트선(타나메라 환승) 시티홀 약 35~45분(S$2 내외)',
      transitTour: {
        name: 'Free Singapore Tour (무료 싱가포르 투어)',
        summary: '무료 2.5시간 가이드 투어 · 체류 5.5~24시간 · 짐은 최종 목적지까지 자동 연결 필수 · 트랜짓 구역 부스 또는 사전 예약(최대 50일 전) · 10:00~19:00 회차.',
        minLayover: 330, maxLayover: 1440
      },
      inAirport: 'Jewel Changi(40m 레인 보텍스·정원) · 무료 영화관 · 나비정원 · 수영장 · 24시간 라운지',
      note: '환승 구역 안에서 입국심사 없이 이동합니다. 무료 투어는 입국이 필요해 여권·비자를 확인합니다.'
    },
    {
      id: 'bkk', code: 'BKK', name: '방콕 수완나품공항', city: '방콕', country: '태국',
      mct: 75, mctRange: '75분', terminalChange: 0,
      terminalNote: '단일 터미널과 위성 터미널(SAT-1)로 이뤄져 자동 열차로 이동합니다. 터미널 이동 추가 시간은 없습니다.',
      cityName: '파야타이', cityOneWayMin: 27,
      cityTransport: '공항철도(ARL) 파야타이 27분(45밧) → BTS 환승 · 택시 약 30~60분',
      transitTour: null,
      inAirport: '타이 마사지·스파 · Miracle Transit Hotel(트랜짓 구역) · 면세점 · PP 제휴 라운지 다수',
      note: '한국 여권은 무비자로 단기 체류할 수 있지만, 체류 가능 기간과 입국 조건은 출발 전 공식 안내로 확인하세요.'
    },
    {
      id: 'dxb', code: 'DXB', name: '두바이국제공항', city: '두바이', country: '아랍에미리트',
      mct: 75, mctRange: 'T3 75~90분, T2 90분', terminalChange: 45,
      terminalNote: 'T1·T3·T2는 각각 다른 건물입니다. T1↔T3은 환승 셔틀·열차로 90분, T2(flydubai)는 120~180분을 잡으세요.',
      cityName: '두바이몰·버즈칼리파', cityOneWayMin: 25,
      cityTransport: '두바이 메트로 레드라인 약 25~30분(AED 7.5) · 택시 25~40분',
      transitTour: null,
      inAirport: 'T3 수면 포드·체육관 · 면세점·식당가 · 에미레이트·PP 제휴 라운지',
      note: '공항 공식 무료 환승 투어는 없습니다. 에미레이트항공 장기 경유 승객의 호텔 제공(Dubai Connect)은 좌석 등급·운임 조건이 있습니다.'
    },
    {
      id: 'ist', code: 'IST', name: '이스탄불공항', city: '이스탄불', country: '튀르키예',
      mct: 90, mctRange: '국제선 환승 90분(국내선 60분)', terminalChange: 0,
      terminalNote: '세계에서 가장 큰 단일 터미널 건물 중 하나로, 게이트 간 도보만 20~25분입니다. 터미널 이동은 없지만 여유를 더 잡으세요.',
      cityName: '타심·술탄아흐메트', cityOneWayMin: 50,
      cityTransport: 'M11 메트로 가이레테페 35~38분 → M2 타심 약 45~70분 · 구시가지 약 1시간~1시간 20분 · 택시 45~90분',
      transitTour: {
        name: 'Touristanbul (터키항공 무료 시내 투어)',
        summary: '터키항공 승객(같은 예약·235로 시작하는 티켓) 국제선 환승 6~24시간 대상 · 무료(식사·박물관 입장 포함) · 08:00~11:30·08:30~15:00·16:00~21:30·18:30~23:00 회차 · 도착층 등록 데스크.',
        minLayover: 360, maxLayover: 1440
      },
      inAirport: '터키항공 라운지(면적이 매우 큼) · 면세점·식당가 · 공항 호텔',
      note: '단일 터미널이지만 게이트가 멀면 도보 20~25분이 걸립니다. 탑승구 확인 후 여유 있게 이동하세요.'
    },
    {
      id: 'cdg', code: 'CDG', name: '파리 샤를드골공항', city: '파리', country: '프랑스',
      mct: 90, mctRange: '국제선 환승 90분', terminalChange: 30,
      terminalNote: 'T1과 T2(2A~2G 홀)가 떨어져 있어 CDGVAL 셔틀열차로 이동합니다. 2A/2B↔2E/2F는 입국심사까지 있어 120~150분이 걸립니다.',
      cityName: '파리 북역·샤틀레', cityOneWayMin: 35,
      cityTransport: 'RER B 파리 북역·샤틀레 28~40분(€14) · 택시 45~60분',
      transitTour: null,
      inAirport: '면세점·PP 제휴 라운지 · T2E Instant Paris 라운지 · 무료 와이파이',
      note: '공항은 환승에 60~150분을 권장합니다. 솅겐 국가에서 온 항공편은 일부 홀을 오갈 때 보안검색을 한 번만 거칩니다.'
    },
    {
      id: 'fra', code: 'FRA', name: '프랑크푸르트공항', city: '프랑크푸르트', country: '독일',
      mct: 75, mctRange: '60~90분(비솅겐 기준)', terminalChange: 30,
      terminalNote: 'T1과 T2는 SkyLine 셔틀열차로 약 8분. T1은 콘코스 A~Z로 길어 게이트 간 이동이 오래 걸립니다.',
      cityName: '프랑크푸르트 중앙역', cityOneWayMin: 13,
      cityTransport: 'S-Bahn S8·S9 중앙역 11~15분(€6.90) · 택시 15~25분',
      transitTour: null,
      inAirport: '방문자 전망대 · 면세점·라운지 · SkyLine 셔틀(T1↔T2)',
      note: '루프트한자는 같은 터미널 최소 환승 시간을 60분으로 높였습니다. 솅겐 내 환승은 45분까지 적용됩니다.'
    },
    {
      id: 'lhr', code: 'LHR', name: '런던 히스로공항', city: '런던', country: '영국',
      mct: 90, mctRange: '같은 터미널 75~90분', terminalChange: 30,
      terminalNote: 'T2·T3·T4·T5가 각각 떨어져 있습니다. T2/3↔T5는 공항 환승 버스와 보안검색 재통과로 120분 이상 걸립니다.',
      cityName: '패딩턴', cityOneWayMin: 15,
      cityTransport: '히스로 익스프레스 패딩턴 15분(£25 내외) · 엘리자베스선 30~40분(£14.60) · 피카딜리선 약 50분(£5.90)',
      transitTour: null,
      inAirport: '면세점·식당가 · PP 제휴·항공사 라운지 · 소피텔·에어로텔 공항 호텔',
      note: '히스로 익스프레스는 T5 출발이 약 21분입니다. 환승객은 전원 보안검색을 다시 거칩니다.'
    }
  ];

  /* --------------------------------------------------------------- 도우미 */
  function airportById(id) {
    for (var i = 0; i < AIRPORTS.length; i++) if (AIRPORTS[i].id === id) return AIRPORTS[i];
    return null;
  }

  function toInt(value, fallback) {
    var n = parseInt(value, 10);
    return isNaN(n) ? (fallback || 0) : n;
  }

  function clamp(n, lo, hi) { return n < lo ? lo : (n > hi ? hi : n); }

  function minutesText(min) {
    var m = Math.abs(Math.round(min));
    var h = Math.floor(m / 60), r = m % 60;
    if (h && r) return h + '시간 ' + r + '분';
    if (h) return h + '시간';
    return r + '분';
  }

  function signedMinutes(min) {
    if (min > 0) return '+' + minutesText(min);
    if (min < 0) return '-' + minutesText(min);
    return '0분';
  }

  function badgeFor(slack) {
    if (slack < 0) return BADGES.danger;
    if (slack < 20) return BADGES.tight;
    if (slack < 60) return BADGES.ok;
    return BADGES.easy;
  }

  function cityOutingFor(inCity, badgeKey) {
    if (badgeKey === 'danger') return { key: 'no', label: '환승 자체가 위험 — 공항 밖은 어려워요' };
    if (inCity >= 60) return { key: 'yes', label: '시내 나들이 가능' };
    if (inCity >= 20) return { key: 'tight', label: '빠듯 — 짧게만 다녀오세요' };
    return { key: 'no', label: '어려움 — 공항 안에서' };
  }

  function tourFor(airport, layoverMin) {
    if (!airport || !airport.transitTour) return null;
    var t = airport.transitTour;
    var fits = layoverMin >= t.minLayover && layoverMin <= t.maxLayover;
    return {
      name: t.name, summary: t.summary,
      minLayover: t.minLayover, maxLayover: t.maxLayover,
      fits: fits
    };
  }

  /* --------------------------------------------------------------- 계산 */
  function evaluate(input) {
    input = input || {};
    var a = airportById(input.airportId);
    if (!a) return { ok: false, reason: '공항을 먼저 고르세요.' };

    var h = clamp(toInt(input.hours, 0), 0, 47);
    var m = clamp(toInt(input.minutes, 0), 0, 59);
    var layoverMin = h * 60 + m;
    if (layoverMin <= 0) return { ok: false, reason: '환승 대기 시간을 0시간보다 크게 넣어 주세요.' };

    var baggage = input.baggage === 'recheck' ? 'recheck' : 'through';
    var terminalChange = !!input.terminalChange;

    var terminalExtra = terminalChange ? a.terminalChange : 0;
    var recheckExtra = baggage === 'recheck' ? RECHECK_EXTRA : 0;
    var requiredMin = a.mct + terminalExtra + recheckExtra;
    var slackMin = layoverMin - requiredMin;
    var badge = badgeFor(slackMin);

    var roundTripMin = a.cityOneWayMin * 2 + CITY_WAIT_MIN;
    var rawInCity = layoverMin - ARRIVAL_EXIT_MIN - DEPART_AIRPORT_MIN - roundTripMin;
    var cityKey = cityOutingFor(rawInCity, badge.key);
    var inCityMin = rawInCity > 0 ? rawInCity : 0;

    return {
      ok: true,
      airport: a,
      layoverMin: layoverMin,
      mct: a.mct,
      mctRange: a.mctRange,
      terminalChange: terminalChange,
      terminalExtra: terminalExtra,
      baggage: baggage,
      recheckExtra: recheckExtra,
      requiredMin: requiredMin,
      slackMin: slackMin,
      badge: badge,
      city: {
        key: cityKey.key,
        label: cityKey.label,
        possible: cityKey.key === 'yes',
        inCityMin: inCityMin,
        rawInCityMin: rawInCity,
        roundTripMin: roundTripMin,
        oneWayMin: a.cityOneWayMin,
        cityName: a.cityName,
        transport: a.cityTransport
      },
      tour: tourFor(a, layoverMin)
    };
  }

  /* --------------------------------------------------------------- 요약 복사 */
  function summaryText(r) {
    if (!r || !r.ok) return '';
    var a = r.airport;
    var lines = [];
    lines.push('[에어픽 환승 판정] ' + a.name + '(' + a.code + ')');
    lines.push('환승 대기 ' + minutesText(r.layoverMin) + ' · 수하물 ' + (r.baggage === 'recheck' ? '찾아서 재위탁' : '자동 연결') + ' · ' + (r.terminalChange ? '다른 터미널로 이동' : '같은 터미널'));
    lines.push('→ 판정: ' + r.badge.label + ' (최소 권장 ' + minutesText(r.requiredMin) + ' 대비 ' + signedMinutes(r.slackMin) + ')');
    var reqParts = ['기본 ' + minutesText(r.mct) + '(' + a.mctRange + ')'];
    if (r.terminalExtra) reqParts.push('터미널 이동 +' + minutesText(r.terminalExtra));
    if (r.recheckExtra) reqParts.push('수하물 재위탁 +' + minutesText(r.recheckExtra));
    lines.push('· 최소 권장 구성: ' + reqParts.join(' · '));
    if (r.city.key === 'no') {
      lines.push('· 시내 나들이: ' + r.city.label + ' (시내 왕복 약 ' + minutesText(r.city.roundTripMin) + ')');
    } else if (r.city.key === 'tight') {
      lines.push('· 시내 나들이: ' + r.city.label + ' — 시내 체류 약 ' + minutesText(r.city.inCityMin) + ' (왕복 약 ' + minutesText(r.city.roundTripMin) + ')');
    } else {
      lines.push('· 시내 나들이: ' + r.city.label + ' — 시내 체류 약 ' + minutesText(r.city.inCityMin) + ' (' + a.cityName + ' 왕복 약 ' + minutesText(r.city.roundTripMin) + ')');
    }
    lines.push('· 시내 교통: ' + a.cityTransport);
    if (r.tour) {
      lines.push('· 무료 환승투어: ' + r.tour.name + ' — ' + (r.tour.fits ? '현재 대기 시간으로 참여 가능(일정·요일 확인)' : '최소 ' + minutesText(r.tour.minLayover) + ' 이상 필요'));
    } else {
      lines.push('· 무료 환승투어: 없음(공항 안에서 대기)');
    }
    lines.push('· 공항 안: ' + a.inAirport);
    lines.push('※ 참고용 추정입니다. 항공사 최소 환승 시간(MCT)과 입국 가능 여부(비자·무비자)를 출발 전 확인하세요. (에어픽 ' + UPDATED + ' 기준)');
    return lines.join('\n');
  }

  var api = {
    UPDATED: UPDATED,
    AIRPORTS: AIRPORTS,
    BADGES: BADGES,
    RECHECK_EXTRA: RECHECK_EXTRA,
    ARRIVAL_EXIT_MIN: ARRIVAL_EXIT_MIN,
    DEPART_AIRPORT_MIN: DEPART_AIRPORT_MIN,
    CITY_WAIT_MIN: CITY_WAIT_MIN,
    airportById: airportById,
    badgeFor: badgeFor,
    minutesText: minutesText,
    signedMinutes: signedMinutes,
    evaluate: evaluate,
    summaryText: summaryText
  };
  g.TransitLayover = api;

  /* ================================================================ UI */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var QUICK_MIN = [120, 180, 240, 300, 360, 480, 720];

  function el(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function readStore(key) {
    try { return g.localStorage ? g.localStorage.getItem(key) : null; } catch (e) { return null; }
  }
  function writeStore(key, value) {
    try { if (g.localStorage) g.localStorage.setItem(key, value); } catch (e) { /* 저장 안 함 */ }
  }

  var state = {
    airportId: 'icn',
    hours: 4,
    minutes: 0,
    baggage: 'through',
    terminalChange: false
  };

  function setCopyStatus(msg) {
    var node = el('tl-copy-status');
    if (node) node.textContent = msg || '';
  }

  /* 29차: 390px 글자 크게(125%)에서도 옵션이 잘리지 않게 셀렉트 표기만 짧게 — '도시 + 공항 약칭 (코드)'.
     결과·안내 문구에는 기존 공식 공항 이름(a.name)을 그대로 씁니다. */
  var AIRPORT_OPTION_LABEL = {
    icn: '서울 인천 (ICN)', nrt: '도쿄 나리타 (NRT)', hnd: '도쿄 하네다 (HND)',
    tpe: '타이베이 타오위안 (TPE)', hkg: '홍콩 (HKG)', sin: '싱가포르 창이 (SIN)',
    bkk: '방콕 수완나품 (BKK)', dxb: '두바이 (DXB)', ist: '이스탄불 (IST)',
    cdg: '파리 샤를드골 (CDG)', fra: '프랑크푸르트 (FRA)', lhr: '런던 히스로 (LHR)'
  };

  function fillAirports() {
    var sel = el('tl-airport');
    if (!sel) return;
    var html = [];
    for (var i = 0; i < AIRPORTS.length; i++) {
      var a = AIRPORTS[i];
      html.push('<option value="' + esc(a.id) + '">' + esc(AIRPORT_OPTION_LABEL[a.id] || (a.name + ' (' + a.code + ')')) + '</option>');
    }
    sel.innerHTML = html.join('');
  }

  function fillQuick() {
    var box = el('tl-quick');
    if (!box) return;
    var html = [];
    for (var i = 0; i < QUICK_MIN.length; i++) {
      var m = QUICK_MIN[i];
      html.push('<button type="button" class="chip chip--filter" data-tl-min="' + m + '" aria-pressed="false">' + esc(minutesText(m)) + '</button>');
    }
    box.innerHTML = html.join('');
    box.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-tl-min]') : null;
      if (!btn) return;
      var total = toInt(btn.getAttribute('data-tl-min'), 240);
      state.hours = Math.floor(total / 60);
      state.minutes = total % 60;
      var hEl = el('tl-hours'), mEl = el('tl-minutes');
      if (hEl) hEl.value = String(state.hours);
      if (mEl) mEl.value = String(state.minutes);
      setCopyStatus('');
      render();
    });
  }

  function setSegment(boxId, attr, value) {
    var box = el(boxId);
    if (!box) return;
    var btns = box.querySelectorAll('button[' + attr + ']');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute(attr) === value;
      btns[i].setAttribute('aria-checked', on ? 'true' : 'false');
      if (on) btns[i].classList.add('is-active'); else btns[i].classList.remove('is-active');
    }
  }

  function syncQuick() {
    var box = el('tl-quick');
    if (!box) return;
    var total = state.hours * 60 + state.minutes;
    var btns = box.querySelectorAll('button[data-tl-min]');
    for (var i = 0; i < btns.length; i++) {
      var on = toInt(btns[i].getAttribute('data-tl-min'), -1) === total;
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function currentResult() {
    return TransitLayoverEvaluate();
  }

  function TransitLayoverEvaluate() {
    return api.evaluate({
      airportId: state.airportId,
      hours: state.hours,
      minutes: state.minutes,
      baggage: state.baggage,
      terminalChange: state.terminalChange
    });
  }

  function renderAirportHint(a) {
    var hint = el('tl-airport-hint');
    if (!hint) return;
    if (!a) { hint.textContent = ''; return; }
    hint.textContent = a.name + '(' + a.code + ') · 최소 권장 환승 ' + minutesText(a.mct) + '(' + a.mctRange + ') · ' +
      (a.terminalChange ? '다른 터미널 이동 +' + minutesText(a.terminalChange) + ' · ' : '단일 터미널(터미널 이동 없음) · ') +
      '시내(' + a.cityName + ') 편도 ' + minutesText(a.cityOneWayMin);
  }

  function cityCardHtml(r) {
    var c = r.city;
    var cls = 'tl__city tl__city--' + c.key;
    var head = '<div class="tl__cityhead"><h3 class="tl__sub">공항 밖 시내 나들이</h3>' +
      '<span class="tl__citybadge tl__citybadge--' + c.key + '">' + esc(c.label) + '</span></div>';
    var body = '<ul class="result__lines tl__lines">';
    body += '<li><span>시내 왕복 (' + esc(c.cityName) + ')</span><strong>약 ' + esc(minutesText(c.roundTripMin)) + '</strong></li>';
    body += '<li><span>편도 최단 소요</span><strong>' + esc(minutesText(c.oneWayMin)) + '</strong></li>';
    body += '<li><span>입국심사·수하물·세관</span><strong>약 ' + esc(minutesText(ARRIVAL_EXIT_MIN)) + '</strong></li>';
    body += '<li><span>출국심사·보안·탑승구 여유</span><strong>' + esc(minutesText(DEPART_AIRPORT_MIN)) + '</strong></li>';
    if (c.key === 'no') {
      body += '<li><span>시내 체류 가능 시간</span><strong>없음</strong></li>';
    } else {
      body += '<li><span>시내 체류 가능 시간</span><strong>약 ' + esc(minutesText(c.inCityMin)) + '</strong></li>';
    }
    body += '</ul>';
    body += '<p class="tl__note">' + esc(c.transport) + '</p>';
    body += '<p class="tl__note">입국(출국) 가능 여부는 여권·비자(무비자) 조건에 따라 다릅니다. 짐을 자동 연결하지 않으면 짐을 들고 이동하거나 공항 보관소를 이용하세요.</p>';
    return '<div class="' + cls + '">' + head + body + '</div>';
  }

  function render() {
    var result = el('tl-result');
    var a = airportById(state.airportId);
    renderAirportHint(a);
    syncQuick();
    if (!result) return;

    var r = currentResult();
    if (!r.ok) {
      result.innerHTML = '<p class="result__empty">' + esc(r.reason) + '</p>';
      return;
    }

    var badgeCls = 'tl__badge tl__badge--' + r.badge.key;
    var html = '';
    html += '<div class="result__head">';
    html += '<p class="result__label">환승 판정 · ' + esc(r.airport.name + ' (' + r.airport.code + ')') + '</p>';
    html += '<p class="tl__verdict ' + badgeCls + '">' + esc(r.badge.label) + '</p>';
    html += '<p class="result__sub">최소 권장 환승 ' + esc(minutesText(r.requiredMin)) + ' 대비 <strong>' + esc(signedMinutes(r.slackMin)) + '</strong></p>';
    html += '</div>';

    html += '<ul class="result__lines tl__lines">';
    html += '<li><span>환승 대기 시간</span><strong>' + esc(minutesText(r.layoverMin)) + '</strong></li>';
    html += '<li><span>기본 최소 권장 (' + esc(r.airport.mctRange) + ')</span><strong>' + esc(minutesText(r.mct)) + '</strong></li>';
    if (r.terminalChange) {
      html += '<li><span>다른 터미널 이동</span><strong>' + (r.terminalExtra ? '+' + esc(minutesText(r.terminalExtra)) : '추가 없음(단일 터미널)') + '</strong></li>';
    }
    if (r.baggage === 'recheck') {
      html += '<li><span>수하물 찾아 재위탁</span><strong>+' + esc(minutesText(r.recheckExtra)) + '</strong></li>';
    }
    html += '<li><span>최소 권장 환승 시간 합계</span><strong>' + esc(minutesText(r.requiredMin)) + '</strong></li>';
    html += '<li><span>여유 시간</span><strong>' + esc(signedMinutes(r.slackMin)) + '</strong></li>';
    html += '</ul>';
    html += '<p class="tl__desc">' + esc(r.badge.desc) + '</p>';

    html += cityCardHtml(r);

    if (r.tour) {
      html += '<div class="tl__tour">';
      html += '<p class="tl__tour-head"><strong>' + esc(r.tour.name) + '</strong><span class="tl__tour-flag ' + (r.tour.fits ? 'is-ok' : 'is-no') + '">' + (r.tour.fits ? '참여 가능 시간대' : '최소 ' + esc(minutesText(r.tour.minLayover)) + ' 필요') + '</span></p>';
      html += '<p class="tl__note">' + esc(r.tour.summary) + '</p>';
      html += '</div>';
    } else {
      html += '<p class="tl__note tl__tour-none">이 공항은 공항 측이 운영하는 무료 환승투어가 없습니다. 아래 ‘공항 안에서’를 참고하세요.</p>';
    }

    html += '<div class="tl__inside"><h3 class="tl__sub">공항 안에서</h3><p class="tl__note">' + esc(r.airport.inAirport) + '</p></div>';
    html += '<div class="tl__inside"><h3 class="tl__sub">터미널·환승 메모</h3><p class="tl__note">' + esc(r.airport.terminalNote) + ' ' + esc(r.airport.note) + '</p></div>';

    result.innerHTML = html;
  }

  function copySummary() {
    var r = currentResult();
    var text = api.summaryText(r);
    if (!text) { setCopyStatus('복사할 결과가 없습니다.'); return; }
    function done(ok) {
      setCopyStatus(ok ? '환승 판정 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    if (g.navigator && g.navigator.clipboard && g.navigator.clipboard.writeText) {
      g.navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else {
      done(legacyCopy(text));
    }
  }

  function shareSummary() {
    var r = currentResult();
    var text = api.summaryText(r);
    if (!text) { setCopyStatus('공유할 결과가 없습니다.'); return; }
    function done(result) {
      setCopyStatus(result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 환승 시간 판정 결과', text: text }, done);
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

  function bindSegment(boxId, attr, onPick) {
    var box = el(boxId);
    if (!box) return;
    box.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('button[' + attr + ']') : null;
      if (!btn) return;
      onPick(btn.getAttribute(attr));
      setCopyStatus('');
      render();
    });
  }

  function readInputs() {
    var hEl = el('tl-hours'), mEl = el('tl-minutes');
    state.hours = clamp(toInt(hEl && hEl.value, 0), 0, 47);
    state.minutes = clamp(toInt(mEl && mEl.value, 0), 0, 59);
  }

  function init() {
    fillAirports();
    fillQuick();

    var savedAirport = readStore(STORE_AIRPORT);
    if (savedAirport && airportById(savedAirport)) state.airportId = savedAirport;
    var savedBaggage = readStore(STORE_BAGGAGE);
    if (savedBaggage === 'recheck' || savedBaggage === 'through') state.baggage = savedBaggage;
    var savedTerminal = readStore(STORE_TERMINAL);
    if (savedTerminal === 'change' || savedTerminal === 'same') state.terminalChange = savedTerminal === 'change';

    var sel = el('tl-airport');
    if (sel) {
      sel.value = state.airportId;
      sel.addEventListener('change', function () {
        state.airportId = airportById(sel.value) ? sel.value : 'icn';
        writeStore(STORE_AIRPORT, state.airportId);
        setCopyStatus('');
        render();
      });
    }
    var hEl = el('tl-hours'), mEl = el('tl-minutes');
    if (hEl) hEl.addEventListener('input', function () { readInputs(); setCopyStatus(''); render(); });
    if (mEl) mEl.addEventListener('input', function () { readInputs(); setCopyStatus(''); render(); });

    setSegment('tl-baggage', 'data-tl-baggage', state.baggage);
    setSegment('tl-terminal', 'data-tl-terminal', state.terminalChange ? 'change' : 'same');
    bindSegment('tl-baggage', 'data-tl-baggage', function (v) {
      state.baggage = v === 'recheck' ? 'recheck' : 'through';
      writeStore(STORE_BAGGAGE, state.baggage);
      setSegment('tl-baggage', 'data-tl-baggage', state.baggage);
    });
    bindSegment('tl-terminal', 'data-tl-terminal', function (v) {
      state.terminalChange = v === 'change';
      writeStore(STORE_TERMINAL, state.terminalChange ? 'change' : 'same');
      setSegment('tl-terminal', 'data-tl-terminal', state.terminalChange ? 'change' : 'same');
    });

    var copyBtn = el('tl-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('tl-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('tl-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.airportId = 'icn';
        state.hours = 4;
        state.minutes = 0;
        state.baggage = 'through';
        state.terminalChange = false;
        if (sel) sel.value = 'icn';
        if (hEl) hEl.value = '4';
        if (mEl) mEl.value = '0';
        setSegment('tl-baggage', 'data-tl-baggage', 'through');
        setSegment('tl-terminal', 'data-tl-terminal', 'same');
        writeStore(STORE_AIRPORT, 'icn');
        writeStore(STORE_BAGGAGE, 'through');
        writeStore(STORE_TERMINAL, 'same');
        setCopyStatus('');
        render();
      });
    }
    render();
  }

  g.TransitLayoverUI = {
    init: init, state: state, render: render,
    setAirport: function (id) { if (airportById(id)) { state.airportId = id; var s = el('tl-airport'); if (s) s.value = id; render(); } },
    copySummary: copySummary,
    shareSummary: shareSummary
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
