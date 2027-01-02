/* =========================================================================
   이륙보드 · 보조배터리 Wh 계산기·기내 반입 판정 (PowerBankCarryon)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickPowerBankCarryon)과 화면 연결(PowerBankCarryonUI)을
     나눠 둡니다. 상수·판정은 tests/powerbank-carryon.test.js 에서 검증합니다.
   · 공식 기준(2026-12-31 확인):
       - 국토교통부·ICAO 국제기준 (2026-04-20 시행, 보도자료 2026-04-08):
           100Wh 이하 1인 최대 5개 → 1인 최대 2개로 축소(전체 합산)
           1개당 160Wh 이하 · 100Wh 이하 승인 불요 · 100Wh 초과~160Wh 항공사 승인
           160Wh 초과 반입 불가 · 위탁 수하물 반입 금지(기내 휴대만)
           기내 사용·충전 전면 금지(보조배터리 자체 충전 + 다른 기기 충전)
           기내 선반(오버헤드 빈) 보관 금지 → 몸에 소지 또는 좌석 앞 주머니
           단락 방지 조치: 절연테이프·단자 보호캡·보호 파우치·비닐봉투(지퍼백) 등
       - 2025-03-01 시행 표준안: 100Wh 이하 최대 5개(6개 이상 승인)·
         100Wh 초과~160Wh 승인 2개·160Wh 초과 금지, 선반 보관·기내 충전 금지.
         → 100Wh 이하 5개 기준은 2026-04-19까지 적용, 2026-04-20부터 2개.
       - 2025-09-01 보완: 비닐봉투 제공 중단 → 절연테이프 제공, 국적항공사
         격리보관백(Fire Containment Bag) 2개 이상 탑재, 온도감응형 스티커.
       - 2027-01-01 시행 IATA 위험물규정(DGR) 68판 + 국적항공사 공지:
         100Wh(27,000mAh) 이하 1인 2개 · 100Wh 초과 휴대·위탁 모두 금지.
         대한항공(2026-12-24, 아시아나항공은 2026-12-17 대한항공으로 통합),
         제주항공(2026-12-23), 진에어(2026-12-24, 국내 전 항공사 일괄 적용 안내),
         트리니티항공(2026-12-23·옛 티웨이항공), 에어부산(2026-12-23),
         이스타항공(2026-12-23), 에어서울(2026-12-24), 에어로케이(2026-12-15),
         파라타(2026-12-24), 에어프레미아(2026-12-28 긴급공지 「보조배터리 기내 반입
         규정 변경 안내(2027년 1월 1일 부터)」 airpremia.com/a/ko/customer/notice/835).
         국적 항공사 10곳 모두 2027-01-01 탑승분부터 100Wh 초과 반입 금지(2026-12-31 보도).
         기준일은 출국일이 아니라 탑승일 — 12월 출국·1월 귀국편에도 새 기준 적용.
         같은 30,000mAh라도 3.7V 리튬이온 111Wh(불가) vs 3.2V LFP 96Wh(가능).
         주요 외항사 JAL·ANA(일본 시간 2027-01-01 탑승분부터)·싱가포르항공·에바항공도
         100Wh 이하 기준 적용(2026-12-31 보도, JAL 2026-12-09·ANA 2026-12-16 공지).
       - 국토교통부 고시 「항공위험물운송기술기준」(제2026-783호, 2026-12-17 시행)은
         100Wh 초과~160Wh를 항공사 승인 조건으로 허용하고 있으나, 항공사가 더
         엄격한 기준을 채택할 수 있어 2027-01-01부터는 항공사 공지가 우선합니다.
       - Wh = mAh × V ÷ 1,000 (국토교통부 안내식, 20,000mAh × 3.7V = 74Wh).
         제품에 Wh가 적혀 있으면 그 값을 우선하고, 전압별 mAh가 함께 적혀 있으면
         최대 전압으로 계산합니다(제주항공 안내).
   · 제품 표기가 없거나 흐려 확인이 안 되면 운송이 거절될 수 있습니다(제주항공·
     에어부산·이스타항공 안내). 리콜·손상·부풀음 제품은 반입 불가입니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-31';
  var FREE_WH = 100;
  var OLD_MAX_WH = 160;
  var MAX_COUNT = 2;
  var OLD_FREE_COUNT = 5;
  var CUTOVER = '2027-01-01';
  var VOLT_BASE = 3.7;
  var VOLT_HIGH = 3.85;
  var MAX_MAH = 300000;
  var MAX_WH_INPUT = 600;
  var MIN_VOLT = 1;
  var MAX_VOLT = 12;
  var MAX_QTY = 9;
  var EPS = 1e-9;

  var MAH_PRESETS = [5000, 10000, 20000, 25000, 30000];

  var AIRLINES = [
    {
      id: 'ke', name: '대한항공', code: 'KE', notice: '2026-12-24', rule2027: 'block',
      basis: '대한항공 공지 「보조배터리 기내 반입 기준 (2027년 1월 1일 부)」 — 100Wh 이하 1인 2개, 100Wh 초과 운송 금지',
      note: '아시아나항공은 2026-12-17 대한항공으로 통합 — 아시아나 예약편도 대한항공 기준'
    },
    {
      id: '7c', name: '제주항공', code: '7C', notice: '2026-12-23', rule2027: 'block',
      basis: '제주항공 공지 「보조배터리 기내 반입 기준 변경 안내 (2027년 1월 1일부)」 — 100Wh 이하 2개, 100Wh 초과 운송 금지',
      note: '태국 출발 노선은 32,000mAh 초과 보조배터리 운송 제한'
    },
    {
      id: 'lj', name: '진에어', code: 'LJ', notice: '2026-12-24', rule2027: 'block',
      basis: '진에어 공지 「2027년 1월 1일부 보조배터리 항공기 반입 강화 규정 안내(IATA DGR 68판)」 — 100Wh(27,000mAh) 이하 1인 2개, 100Wh 초과 휴대·위탁 모두 금지',
      note: '국내 전 항공사에 일괄 적용된다고 안내 · 해외 출발·환승 편은 이용 항공사 기준 확인'
    },
    {
      id: 'tw', name: '트리니티항공 (옛 티웨이항공)', code: 'TW', notice: '2026-12-23', rule2027: 'block',
      basis: '트리니티항공 공지(2026-12-23) — 100Wh 이하 1인 2개, 100Wh 초과 반입 불가',
      note: '2026-09-10 티웨이항공에서 트리니티항공으로 이름 변경'
    },
    {
      id: 'bx', name: '에어부산', code: 'BX', notice: '2026-12-23', rule2027: 'block',
      basis: '에어부산 공지 「100Wh 초과 보조배터리 운송 금지 안내 (2027년 1월 1일 시행)」 — 100Wh 이하 1인 2개',
      note: '교체용 배터리(카메라·노트북용)는 별도 기준 — 101~160Wh는 항공사 승인 2개'
    },
    {
      id: 'ze', name: '이스타항공', code: 'ZE', notice: '2026-12-23', rule2027: 'block',
      basis: '이스타항공 공지 「기내 보조배터리 반입 안내 (27년 01월 01일 부)」 — 100Wh 이하 1인 2개, 100Wh 초과 반입 불가',
      note: '2027-01-01 이전 출국해도 2027-01-01부터 탑승하는 귀국편에는 새 기준 적용'
    },
    {
      id: 'yp', name: '에어프레미아', code: 'YP', notice: '2026-12-28', rule2027: 'block',
      basis: '에어프레미아 긴급공지 「보조배터리 기내 반입 규정 변경 안내(2027년 1월 1일 부터)」(2026-12-28) — 개당 100Wh 이하 1인 최대 2개, 100Wh 초과 반입 불가 · 기내 선반 보관·충전·사용 금지',
      url: 'https://www.airpremia.com/a/ko/customer/notice/835',
      note: '공지 원문 airpremia.com/a/ko/customer/notice/835 (2026-12-31 확인)'
    },
    {
      id: 'rs', name: '에어서울', code: 'RS', notice: '2026-12-24', rule2027: 'block',
      basis: '에어서울 공지 「100Wh 초과 보조배터리 운송 금지 안내 (2027년 1월 1일 시행)」(2026-12-24) — 100Wh 이하 1인 2개, 100Wh 초과 운송 금지',
      note: '교체용 배터리는 100Wh 이하 5개, 100Wh 초과~160Wh는 항공사 승인 시 2개'
    },
    {
      id: 'rf', name: '에어로케이항공', code: 'RF', notice: '2026-12-15', rule2027: 'block',
      basis: '에어로케이항공 공지(2026-12-15) — 2027-01-01부터 100Wh 초과 보조배터리 운송 금지, 100Wh 이하 1인 2개',
      note: '2026-12-15 공지 · 2027-01-01부터 100Wh 초과 운송 금지'
    },
    {
      id: '4v', name: '파라타항공', code: '4V', notice: '2026-12-24', rule2027: 'block',
      basis: '파라타항공 공지 「보조배터리 기내 반입 기준 변경 안내 (2027년 1월 1일부)」(2026-12-24) — 100Wh 이하 1인 2개, 100Wh 초과 운송 불가',
      url: 'https://www.parataair.com/ko/contents/news/182',
      note: '위탁 불가·기내 선반 보관 금지·기내 사용·충전 금지, 단락 방지 조치'
    }
  ];

  var OTHER_2027 = '국적 항공사 10곳(대한항공·제주항공·진에어·트리니티항공·에어부산·에어서울·이스타항공·에어프레미아·에어로케이·파라타) 모두 같은 기준이고, 일본항공(JAL)·전일본공수(ANA)·싱가포르항공·에바항공도 2027-01-01 탑승분부터 100Wh 이하를 적용합니다.';

  var CHECKS = [
    { id: 'insulation', label: '단자에 절연테이프를 붙이거나 보호캡·보호 파우치·개별 비닐봉투로 단락을 막았어요', short: '단락 방지 조치' },
    { id: 'carry', label: '위탁수하물에 넣지 않고 기내로 직접 들고 타요', short: '기내 직접 휴대' },
    { id: 'body', label: '기내 선반(머리 위 수납함)이 아닌 몸에 지니거나 좌석 앞 주머니에 보관해요', short: '선반 아닌 몸·좌석 앞 주머니 보관' },
    { id: 'nocharge', label: '기내에서 보조배터리로 충전하거나 보조배터리 자체를 충전하지 않아요', short: '기내 사용·충전 안 함' },
    { id: 'label', label: '제품의 Wh 또는 mAh·V 표기를 확인했고, 리콜·부풀음·파손이 없어요', short: '표기 확인·리콜 아님' }
  ];

  var FACTS = {
    freeWh: FREE_WH,
    oldMaxWh: OLD_MAX_WH,
    maxCount: MAX_COUNT,
    oldFreeCount: OLD_FREE_COUNT,
    cutover: CUTOVER,
    voltBase: VOLT_BASE,
    voltHigh: VOLT_HIGH,
    srcMolit: 'https://www.molit.go.kr/USR/NEWS/m_71/dtl.jsp?id=95091874',
    srcMolitName: '국토교통부 보도자료 — 보조배터리 2개 제한, 기내 사용·충전 전면 금지(2026-04-08)',
    srcKorea: 'https://www.korea.kr/news/policyNewsView.do?newsId=148962298',
    srcKoreaName: '대한민국 정책브리핑 — 보조배터리 여객기 반입, 20일부터 1인당 2개(2026-04-08)',
    srcMolit2025: 'https://www.korea.kr/news/policyNewsView.do?newsId=148939574',
    srcMolit2025Name: '국토교통부 — 보조배터리 기내 안전관리 표준안(2025-03-01 시행)',
    srcNotice: 'https://www.korea.kr/multi/visualNewsView.do?newsId=148953067',
    srcNoticeName: '국토교통부 — 보조배터리 기내 안전관리 9월 1일 보완 시행(2025-08-27)',
    srcJin: 'https://agent.jinair.com/announce/getDetail?seq=1695',
    srcJinName: '진에어 공지 — 2027년 1월 1일부 보조배터리 항공기 반입 강화 규정(IATA DGR 68판)',
    srcJeju: 'https://www.jejuair.net/ko/linkService/boardingProcessGuide/transportLimitation.do',
    srcJejuName: '제주항공 — 운송 제한 물품(보조배터리)',
    srcLaw: 'https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulNm=%ED%95%AD%EA%B3%B5%EC%9C%84%ED%97%98%EB%AC%BC%EC%9A%B4%EC%86%A1%EA%B8%B0%EC%88%A0%EA%B8%B0%EC%A4%80',
    srcLawName: '국가법령정보센터 — 항공위험물운송기술기준(국토교통부고시 제2026-783호, 2026-12-17 시행)',
    srcPremia: 'https://www.airpremia.com/a/ko/customer/notice/835',
    srcPremiaName: '에어프레미아 — 보조배터리 기내 반입 규정 변경 안내(2027년 1월 1일 부터, 2026-12-28)'
  };

  var DEFAULTS = {
    unit: 'mah', mah: '20000', volts: '3.7', wh: '74', count: '1', airline: 'ke', date: '',
    checks: { insulation: true, carry: true, body: true, nocharge: true, label: true }
  };

  var PRESETS = [
    { id: 'ok20', label: '정석 · 20,000mAh · 74Wh', unit: 'mah', mah: '20000', volts: '3.7', wh: '74', count: '1', airline: 'ke', date: '2026-12-30', checks: { insulation: true, carry: true, body: true, nocharge: true, label: true } },
    { id: 'over2', label: '수량 초과 · 10,000mAh × 3개', unit: 'mah', mah: '10000', volts: '3.7', wh: '37', count: '3', airline: 'ke', date: '2026-12-30', checks: { insulation: true, carry: true, body: true, nocharge: true, label: true } },
    { id: 'wh96', label: 'Wh 직접 표기 · 96Wh × 2개', unit: 'wh', mah: '26000', volts: '3.7', wh: '96', count: '2', airline: 'lj', date: '2027-01-02', checks: { insulation: true, carry: true, body: true, nocharge: true, label: true } },
    { id: 'w30now', label: '30,000mAh · 111Wh · 12/31까지', unit: 'mah', mah: '30000', volts: '3.7', wh: '111', count: '1', airline: 'ke', date: '2026-12-31', checks: { insulation: true, carry: true, body: true, nocharge: true, label: true } },
    { id: 'w30new', label: '30,000mAh · 111Wh · 2027-01-01', unit: 'mah', mah: '30000', volts: '3.7', wh: '111', count: '1', airline: 'lj', date: '2027-01-01', checks: { insulation: true, carry: true, body: true, nocharge: true, label: true } },
    { id: 'big50', label: '50,000mAh · 185Wh · 160Wh 초과', unit: 'mah', mah: '50000', volts: '3.7', wh: '185', count: '1', airline: 'yp', date: '2027-01-05', checks: { insulation: true, carry: true, body: true, nocharge: true, label: true } }
  ];

  /* ------------------------------------------------------------ 유틸 */
  function trim(v) { return String(v === undefined || v === null ? '' : v).trim(); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trim(s));
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    var t = Date.UTC(y, mo - 1, d);
    var dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return t;
  }
  function ymd(t) {
    var d = new Date(t);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }
  function localToday() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function comma(n) {
    var s = String(n);
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var out = '';
    while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (neg ? '-' : '') + s + out;
  }
  function round2(n) { return Math.round(n * 100) / 100; }
  function whText(w) { return String(round2(w)); }
  function isNumStr(s) { return /^\d+(\.\d+)?$/.test(trim(s)); }
  function airlineById(id) {
    var s = String(id || '').toLowerCase();
    for (var i = 0; i < AIRLINES.length; i++) if (AIRLINES[i].id === s) return AIRLINES[i];
    return null;
  }
  function checkById(id) {
    for (var i = 0; i < CHECKS.length; i++) if (CHECKS[i].id === id) return CHECKS[i];
    return null;
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  function checkedOf(raw, id) {
    if (!raw || !raw.checks) return true;
    if (!Object.prototype.hasOwnProperty.call(raw.checks, id)) return true;
    return !!raw.checks[id];
  }

  /* -------------------------------------------------------------- 계산 */
  function invalidResult(msg, errors) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '입력값을 확인하세요',
      desc: '용량(mAh 또는 Wh), 정격전압(V), 수량(개), 항공사, 탑승일(YYYY-MM-DD)을 확인하세요. 제품에 Wh가 적혀 있으면 표기 단위를 Wh로 바꿔 그 값을 넣으세요.',
      errors: errors || [], numbers: [], rows: [], checks: [], fails: [], warns: [], unchecked: []
    };
  }

  function evaluate(input) {
    var raw = input || {};

    /* ---------- 입력 검사 ---------- */
    var unit = trim(raw.unit) === 'wh' ? 'wh' : (trim(raw.unit) === '' || trim(raw.unit) === 'mah' ? 'mah' : null);
    if (!unit) return invalidResult('용량 표기 방식을 mAh 또는 Wh에서 고르세요');

    var mah = null, volts = null, whRaw = null;
    if (unit === 'mah') {
      if (!trim(raw.mah) || !isNumStr(raw.mah)) return invalidResult('배터리 용량(mAh)을 숫자로 입력하세요');
      mah = Number(trim(raw.mah));
      if (!(mah > 0) || mah > MAX_MAH) return invalidResult('배터리 용량(mAh)은 1~300,000 사이로 입력하세요');
      if (!trim(raw.volts) || !isNumStr(raw.volts)) return invalidResult('정격전압(V)을 숫자로 입력하세요 (리튬이온 보조배터리는 보통 3.7V, 고전압 셀 3.85V)');
      volts = Number(trim(raw.volts));
      if (!(volts >= MIN_VOLT) || volts > MAX_VOLT) return invalidResult('정격전압(V)은 1~12V 사이로 입력하세요');
      whRaw = mah * volts / 1000;
    } else {
      if (!trim(raw.wh) || !isNumStr(raw.wh)) return invalidResult('제품에 표기된 용량(Wh)을 숫자로 입력하세요');
      whRaw = Number(trim(raw.wh));
      if (!(whRaw > 0) || whRaw > MAX_WH_INPUT) return invalidResult('표기된 Wh는 0.1~600 사이로 입력하세요');
    }

    var countStr = trim(raw.count === undefined || raw.count === '' ? '1' : raw.count);
    if (!/^\d+$/.test(countStr)) return invalidResult('수량은 1~9개 사이 정수로 입력하세요');
    var count = Number(countStr);
    if (count < 1 || count > MAX_QTY) return invalidResult('수량은 1~9개 사이 정수로 입력하세요');

    var airline = airlineById(raw.airline === undefined || raw.airline === '' ? 'ke' : raw.airline);
    if (!airline) return invalidResult('항공사를 목록에서 선택하세요');

    var dDate = parseDate(raw.date === undefined || trim(raw.date) === '' ? UPDATED : raw.date);
    if (dDate === null) return invalidResult('탑승일(출발일)을 YYYY-MM-DD 형식으로 입력하세요');
    var dateY = new Date(dDate).getUTCFullYear();
    if (dateY < 2000 || dateY > 2100) return invalidResult('탑승일은 2000~2100년 사이로 입력하세요');

    /* ---------- 판정 ---------- */
    var wh = round2(whRaw);
    var seg = (whRaw <= FREE_WH + EPS) ? 'free' : ((whRaw <= OLD_MAX_WH + EPS) ? 'approval' : 'over');
    var after2027 = dDate >= parseDate(CUTOVER);
    var dateStr = ymd(dDate);
    var unchecked = [];
    for (var ci = 0; ci < CHECKS.length; ci++) if (!checkedOf(raw, CHECKS[ci].id)) unchecked.push(CHECKS[ci].short);

    var fails = [], warns = [];
    function fail(t) { fails.push(t); }
    function warn(t) { warns.push(t); }

    var primary = null;
    if (seg === 'over') primary = 'over';
    else if (count > MAX_COUNT) primary = 'count';
    else if (after2027 && seg === 'approval' && airline.rule2027 === 'block') primary = 'cutover';

    var status, tone, badge, headline, branch;

    if (primary === 'over') {
      branch = 'over'; status = 'need'; tone = 'need';
      badge = '반입 불가 — 160Wh 초과';
      headline = '계산 용량 ' + whText(whRaw) + 'Wh — 160Wh를 넘어 기내·위탁 모두 반입할 수 없습니다.';
      fail('용량 ' + whText(whRaw) + 'Wh — 160Wh 초과 (' + airline.name + ' 포함 모든 항공사 반입 불가)');
      if (count > MAX_COUNT) fail('수량 ' + count + '개 — 1인 최대 2개 초과');
    } else if (primary === 'count') {
      branch = 'count'; status = 'need'; tone = 'need';
      badge = '반입 불가 — 1인 최대 2개 초과';
      headline = '수량 ' + count + '개 — 2026-04-20부터 1인당 최대 2개(전체 합산)라 ' + count + '개는 반입할 수 없습니다. 100Wh 이하 5개 기준은 2026-04-19까지였습니다.';
      fail('수량 ' + count + '개 — 1인 최대 2개 초과 (전체 합산, 용량 무관)');
    } else if (primary === 'cutover') {
      branch = 'cutover'; status = 'need'; tone = 'need';
      badge = '반입 불가 — 2027-01-01부터 100Wh 초과';
      headline = '계산 용량 ' + whText(whRaw) + 'Wh — 100Wh를 넘어 2027-01-01부터 ' + airline.name + ' 기내 반입이 금지됩니다. 위탁 수하물로도 부칠 수 없습니다.';
      fail('용량 ' + whText(whRaw) + 'Wh — 2027-01-01부터 100Wh 초과 반입 불가 (' + airline.name + ' 공지 ' + airline.notice + ')');
    } else if (seg === 'approval' && after2027 && airline.rule2027 === 'check') {
      branch = 'check'; status = 'warn'; tone = 'warn';
      badge = '항공사 확인 필요 — 2027년 기준 공지 미확인';
      headline = '계산 용량 ' + whText(whRaw) + 'Wh — 100Wh 초과. ' + airline.name + '은 2027-01-01 이후 기준을 공지하지 않았습니다(' + UPDATED + ' 확인). 진에어는 국내 전 항공사에 IATA DGR 68판이 일괄 적용된다고 안내했으므로 100Wh 초과는 반입 불가로 보아야 합니다.';
      warn('100Wh 초과 — 2027-01-01부터 IATA DGR 68판(국내 전 항공사 일괄 적용 안내) · ' + airline.name + ' 공지 미확인 → 탑승 전 항공사 확인');
    } else if (seg === 'approval') {
      branch = 'approval'; status = 'warn'; tone = 'warn';
      badge = '항공사 승인 필요 — 100Wh 초과 160Wh 이하';
      headline = '계산 용량 ' + whText(whRaw) + 'Wh — 100Wh를 넘어 ' + airline.name + ' 체크인 카운터에서 사전 승인을 받아야 합니다(승인 스티커 부착). 2026-12-31 탑승분까지 적용되며 2027-01-01부터는 100Wh 초과 반입 자체가 금지됩니다.';
      warn('용량 ' + whText(whRaw) + 'Wh — 100Wh 초과~160Wh, 항공사 사전 승인 필요 (2026-12-31 탑승분까지)');
      warn('귀국편이 2027-01-01 이후면 귀국편에는 반입 불가 — 처음부터 100Wh 이하로 준비');
    } else {
      branch = 'free';
      if (unchecked.length) {
        status = 'warn'; tone = 'warn';
        badge = '반입 가능 — 준비 ' + unchecked.length + '가지 미확인';
        headline = '계산 용량 ' + whText(whRaw) + 'Wh — 100Wh 이하로 별도 승인 없이 1인 최대 2개까지 반입할 수 있습니다. 다만 단락 방지·보관 등 준비 항목 ' + unchecked.length + '가지를 아직 확인하지 않았습니다.';
      } else {
        status = 'ok'; tone = 'ok';
        badge = '반입 가능 — 100Wh 이하 · 1인 2개 이내';
        headline = '계산 용량 ' + whText(whRaw) + 'Wh — 100Wh 이하로 별도 승인 없이 1인 최대 2개까지 반입할 수 있습니다. 2027-01-01부터도 이 기준은 그대로입니다.';
      }
    }
    if (unchecked.length && branch !== 'free') {
      warn('준비 항목 ' + unchecked.length + '가지 미확인 — ' + unchecked.join(' · '));
    }

    /* ---------- 숫자 4칸 ---------- */
    var numbers = [
      { label: '계산 용량', strong: whText(whRaw) + 'Wh', em: (unit === 'mah' ? comma(mah) + 'mAh × ' + volts + 'V ÷ 1,000' : '제품 표기 Wh 직접 입력') },
      { label: '구간 판정', strong: (seg === 'free' ? '100Wh 이하' : (seg === 'approval' ? '100~160Wh' : '160Wh 초과')), em: (seg === 'free' ? '승인 불요 · 1인 2개까지' : (seg === 'approval' ? '항공사 승인 필요' : '기내·위탁 모두 반입 불가')) },
      { label: '수량 판정', strong: (count > MAX_COUNT ? count + '개 — 한도 초과' : count + '개 — 한도 이내'), em: '1인 최대 2개 · 전체 합산' },
      { label: '탑승일 기준', strong: dateStr + (after2027 ? ' · 2027 기준' : ' · 현행'), em: (after2027 ? '2027-01-01부터 100Wh 초과 반입 불가' : '2026-12-31까지 100~160Wh 승인 가능') }
    ];

    /* ---------- 행 10개 ---------- */
    var cIns = checkedOf(raw, 'insulation'), cCar = checkedOf(raw, 'carry'), cBody = checkedOf(raw, 'body'), cNo = checkedOf(raw, 'nocharge'), cLab = checkedOf(raw, 'label');
    var segStrong = seg === 'free' ? '100Wh 이하 — 승인 불요' : (seg === 'approval' ? '100Wh 초과~160Wh — 항공사 사전 승인' : '160Wh 초과 — 반입 불가');
    var ref2027;
    if (seg === 'free') ref2027 = '100Wh 이하 — 지금과 동일하게 1인 2개까지 반입 가능';
    else if (seg === 'over') ref2027 = '160Wh 초과 — 반입 불가 (동일)';
    else if (airline.rule2027 === 'block') ref2027 = '100Wh 초과 — 2027-01-01부터 반입 불가 (휴대·위탁 모두)';
    else ref2027 = '100Wh 초과 — 항공사 확인 필요 (2027년 기준 공지 미확인)';

    var rows = [
      { name: '계산 결과', strong: whText(whRaw) + 'Wh — ' + (seg === 'free' ? '100Wh 이하' : (seg === 'approval' ? '100Wh 초과 160Wh 이하' : '160Wh 초과')), em: (unit === 'mah' ? 'Wh = mAh × V ÷ 1,000 (' + comma(mah) + 'mAh × ' + volts + 'V = ' + whText(whRaw) + 'Wh). 제품에 Wh가 적혀 있으면 그 값을 우선합니다' : '제품 표기 ' + whText(whRaw) + 'Wh 직접 입력. 전압별 mAh가 함께 적혀 있으면 최대 전압 기준으로 계산합니다') },
      { name: '구간 판정', strong: segStrong, em: '국토교통부 2026-04-20 시행 — 100Wh 이하 승인 불요 · 100Wh 초과~160Wh 항공사 승인 · 160Wh 초과 반입 불가 (1개당 기준)' },
      { name: '2027-01-01 기준', strong: ref2027, em: 'IATA DGR 68판(2027-01-01 시행) · 국적사 공지 — 대한항공·제주항공·진에어·트리니티·에어부산·이스타·에어서울·에어로케이·파라타·에어프레미아 100Wh 초과 운송 금지. 국토부 고시(제2026-783호)는 160Wh 이하 승인을 두지만 항공사 공지가 우선' },
      { name: '수량 판정', strong: (count > MAX_COUNT ? count + '개 — 1인 최대 2개 초과 (반입 불가)' : count + '개 — 최대 2개 이내'), em: '2026-04-20부터 1인당 최대 2개(전체 합산) · 100Wh 이하 5개는 2025-03-01~2026-04-19 기준' },
      { name: '항공사 기준', strong: airline.name + ' (' + airline.code + ') — ' + (airline.rule2027 === 'block' ? '2027-01-01부터 100Wh 초과 운송 금지' : '2027년 기준 공지 미확인 · 항공사 확인 필요'), em: airline.basis + (airline.note ? ' · ' + airline.note : '') },
      { name: '위탁 수하물', strong: '위탁 불가 — 기내 휴대만' + (cCar ? ' (확인됨)' : ' · 기내 직접 휴대 미확인'), em: '용량과 관계없이 위탁 수하물 반입 금지 — 체크인 전에 가방에서 꺼내세요' },
      { name: '단락 방지', strong: (cIns ? '확인됨' : '미확인 — 절연테이프·보호캡·파우치·비닐봉투로 조치'), em: '단자에 절연테이프 또는 1개씩 개별 비닐봉투·보호 파우치 (2025-09-01부터 비닐봉투 제공 중단, 절연테이프를 카운터·보안검색대·탑승구·기내에서 제공)' },
      { name: '기내 보관', strong: (cBody ? '확인됨' : '미확인 — 선반이 아닌 몸·좌석 앞 주머니'), em: '기내 선반(오버헤드 빈) 보관 금지 — 몸에 소지하거나 좌석 앞 주머니·앞좌석 아래' },
      { name: '기내 사용·충전', strong: (cNo ? '확인됨 — 사용·충전 안 함' : '미확인 — 기내 사용·충전 금지'), em: '2026-04-20부터 보조배터리로 다른 기기 충전·보조배터리 자체 충전 전면 금지 (의료용은 항공사 확인)' },
      { name: '이상 징후·표기', strong: (cLab ? '확인됨 — 표기 확인·리콜 아님' : '미확인 — 표기·리콜 확인 필요'), em: '부풀음·과열·손상·리콜 제품은 반입 불가 · 이상 시 즉시 승무원 신고 · Wh/mAh·V 표기 확인 불가 시 운송 거절될 수 있음' }
    ];

    /* ---------- 항목별 판정표 8행 ---------- */
    var checks = [];
    function pushCheck(item, standard, mine, verdict, label) {
      checks.push({ item: item, standard: standard, mine: mine, verdict: verdict, label: label });
    }
    pushCheck('용량 구간', '100Wh 이하 승인 불요 · 100~160Wh 승인 · 160Wh 초과 불가', whText(whRaw) + 'Wh',
      seg === 'free' ? 'ok' : (seg === 'approval' ? 'warn' : 'need'),
      seg === 'free' ? '100Wh 이하' : (seg === 'approval' ? '승인 필요' : '반입 불가'));
    var v2027, l2027, m2027 = (after2027 ? '2027-01-01 이후' : '2026-12-31까지');
    if (seg === 'free') { v2027 = 'ok'; l2027 = '100Wh 이하 · 반입 가능'; }
    else if (seg === 'over') { v2027 = 'need'; l2027 = '160Wh 초과 반입 불가'; }
    else if (after2027 && airline.rule2027 === 'block') { v2027 = 'need'; l2027 = '반입 불가'; }
    else if (after2027) { v2027 = 'warn'; l2027 = '항공사 확인'; }
    else { v2027 = 'warn'; l2027 = '승인 시 가능'; }
    pushCheck('2027-01-01 기준', '100Wh 이하 2개 · 100Wh 초과 반입 불가', m2027, v2027, l2027);
    pushCheck('수량', '1인 최대 2개(전체 합산)', count + '개', count > MAX_COUNT ? 'need' : 'ok', count > MAX_COUNT ? '초과' : '한도 이내');
    pushCheck('위탁 수하물', '위탁 금지 · 기내 휴대만', cCar ? '기내 직접 휴대' : '미확인', cCar ? 'ok' : 'warn', cCar ? '확인' : '확인 필요');
    pushCheck('단락 방지', '절연테이프·보호캡·파우치·비닐봉투', cIns ? '확인' : '미확인', cIns ? 'ok' : 'warn', cIns ? '확인' : '확인 필요');
    pushCheck('기내 보관', '선반 금지 · 몸·좌석 앞 주머니', cBody ? '확인' : '미확인', cBody ? 'ok' : 'warn', cBody ? '확인' : '확인 필요');
    pushCheck('기내 사용·충전', '전면 금지 (자체 충전 포함)', cNo ? '확인' : '미확인', cNo ? 'ok' : 'warn', cNo ? '확인' : '확인 필요');
    pushCheck('표기·리콜', 'Wh/mAh·V 표기 확인 · 리콜·손상 없음', cLab ? '확인' : '미확인', cLab ? 'ok' : 'warn', cLab ? '확인' : '확인 필요');

    var desc = '국토교통부 보도자료(2026-04-08)·정책브리핑과 국적항공사 공지(2026-12-15~28), IATA DGR 68판(2027-01-01 시행)을 ' + UPDATED + ' 기준으로 정리했습니다. 최종 반입 여부는 항공사 공식 안내와 공항 현장 확인이 우선합니다.';
    var foot = '기준일 ' + UPDATED + ' · 국토교통부 2026-04-20 시행 기준, IATA DGR 68판(2027-01-01 시행)과 국적항공사 공지 기준. 이 계산기는 참고용이며 실제 반입 여부는 항공사·공항 보안검색 판단이 우선합니다.';

    return {
      valid: true, branch: branch, status: status, tone: tone, badge: badge, headline: headline, desc: desc,
      numbers: numbers, rows: rows, checks: checks, fails: fails, warns: warns, unchecked: unchecked,
      unit: unit, mah: mah, volts: volts, wh: wh, whRaw: whRaw, count: count,
      seg: seg, after2027: after2027, date: dateStr, airlineId: airline.id, airlineName: airline.name,
      foot: foot,
      src: FACTS.srcMolit, srcName: FACTS.srcMolitName, src2: FACTS.srcKorea, src2Name: FACTS.srcKoreaName,
      src3: FACTS.srcJin, src3Name: FACTS.srcJinName, src4: FACTS.srcLaw, src4Name: FACTS.srcLawName,
      src5: FACTS.srcPremia, src5Name: FACTS.srcPremiaName
    };
  }

  function rowOf(r, name) {
    for (var i = 0; i < (r.rows || []).length; i++) if (r.rows[i].name === name) return r.rows[i];
    return null;
  }
  function numOf(r, label) {
    for (var i = 0; i < (r.numbers || []).length; i++) if (r.numbers[i].label === label) return r.numbers[i];
    return null;
  }
  function checkOf(r, item) {
    for (var i = 0; i < (r.checks || []).length; i++) if (r.checks[i].item === item) return r.checks[i];
    return null;
  }

  /* ------------------------------------------------- 도해 ③ 게이지 (0~200Wh+) */
  /* 화면 계산기 결과의 동적 SVG 게이지 — 0 ~ 100Wh ~ 160Wh ~ 200Wh+ 막대 위에서
     포인터(transform)와 상태 문구가 입력·프리셋에 맞춰 즉시 움직입니다. */
  var GAUGE_MAX = 200;
  var GAUGE_W = 322;
  var GAUGE_PAD = 7;
  function gaugeX(wh) {
    var w = Number(wh);
    if (!isFinite(w) || !(w > 0)) w = 0;
    if (w > GAUGE_MAX) w = GAUGE_MAX;
    var x = w / GAUGE_MAX * GAUGE_W;
    if (x < GAUGE_PAD) x = GAUGE_PAD;
    if (x > GAUGE_W - GAUGE_PAD) x = GAUGE_W - GAUGE_PAD;
    return Math.round(x * 10) / 10;
  }
  function gaugeState(r) {
    if (!r || !r.valid) return { x: 0, show: false, tone: 'need', text: '입력값을 확인하면 위치가 표시됩니다' };
    var head = whText(r.whRaw) + 'Wh · ';
    var text;
    if (r.branch === 'over') text = head + '160Wh 초과 — 반입 불가';
    else if (r.branch === 'count') text = head + '수량 ' + r.count + '개 — 1인 2개 초과';
    else if (r.branch === 'cutover') text = head + '100Wh 초과 — 2027-01-01부터 불가';
    else if (r.branch === 'check') text = head + '100Wh 초과 — 항공사 확인 필요';
    else if (r.branch === 'approval') text = head + '100Wh 초과 — 항공사 승인 필요';
    else if (r.status === 'warn') text = head + '100Wh 이하 — 준비 ' + r.unchecked.length + '가지 미확인';
    else text = head + '100Wh 이하 — 반입 가능';
    return { x: gaugeX(r.whRaw), show: true, tone: r.tone, text: text };
  }

  /* ------------------------------------------------------------ 결과 HTML */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function resultHTML(r) {
    if (!r) return '';
    if (!r.valid) {
      return '<div class="pbc__top pbc__top--need"><span class="pbc__badge pbc__badge--need">' + esc(r.badge) + '</span>' +
        '<p class="pbc__headline">' + esc(r.headline) + '</p><p class="pbc__desc">' + esc(r.desc) + '</p></div>';
    }
    var html = '<div class="pbc__top pbc__top--' + r.tone + '">' +
      '<span class="pbc__badge pbc__badge--' + r.tone + '">' + esc(r.badge) + '</span>' +
      '<p class="pbc__headline">' + esc(r.headline) + '</p>' +
      '<p class="pbc__desc">' + esc(r.desc) + '</p>';
    html += '<ul class="pbc__numbers">';
    for (var i = 0; i < r.numbers.length; i++) {
      var n = r.numbers[i];
      html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
    }
    html += '</ul><ul class="pbc__rows">';
    for (var j = 0; j < r.rows.length; j++) {
      var row = r.rows[j];
      html += '<li><span class="pbc__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
    }
    html += '</ul>';
    html += '<p class="pbc__src">출처: <a href="' + esc(r.src) + '" target="_blank" rel="noopener">' + esc(r.srcName) + '</a> · <a href="' + esc(r.src2) + '" target="_blank" rel="noopener">' + esc(r.src2Name) + '</a> · <a href="' + esc(r.src3) + '" target="_blank" rel="noopener">' + esc(r.src3Name) + '</a> · <a href="' + esc(r.src4) + '" target="_blank" rel="noopener">' + esc(r.src4Name) + '</a>' + (r.src5 ? ' · <a href="' + esc(r.src5) + '" target="_blank" rel="noopener">' + esc(r.src5Name) + '</a>' : '') + '</p>';
    html += '<p class="pbc__foot">' + esc(r.foot) + '</p></div>';
    return html;
  }

  function checkTableHTML(r) {
    if (!r || !r.valid) return '';
    var out = '';
    for (var i = 0; i < r.checks.length; i++) {
      var c = r.checks[i];
      out += '<tr><th scope="row">' + esc(c.item) + '</th><td>' + esc(c.standard) + '</td><td class="pbc__num">' + esc(c.mine) +
        '</td><td><span class="pbc__pill pbc__pill--' + c.verdict + '">' + esc(c.label) + '</span></td></tr>';
    }
    return out;
  }

  function checkSummary(r) {
    if (!r || !r.valid) return '항목별 판정 — 입력값을 확인하세요';
    var ok = 0, warn = 0, need = 0, skip = 0;
    for (var i = 0; i < r.checks.length; i++) {
      var v = r.checks[i].verdict;
      if (v === 'ok') ok++; else if (v === 'warn') warn++; else if (v === 'need') need++; else skip++;
    }
    var parts = ['적합 ' + ok + '개'];
    if (warn) parts.push('확인 ' + warn + '개');
    if (need) parts.push('반입 불가 ' + need + '개');
    if (skip) parts.push('해당 없음 ' + skip + '개');
    return parts.join(' · ') + ' — ' + r.badge;
  }

  function summaryText(r) {
    if (!r) return '';
    if (!r.valid) return '[이륙보드 보조배터리 Wh 계산기]\n' + r.headline;
    var lines = [];
    lines.push('[이륙보드 보조배터리 Wh 계산기·기내 반입 판정]');
    lines.push('판정: ' + r.badge);
    lines.push(r.headline);
    for (var i = 0; i < r.numbers.length; i++) lines.push('- ' + r.numbers[i].label + ': ' + r.numbers[i].strong + (r.numbers[i].em ? ' · ' + r.numbers[i].em : ''));
    for (var j = 0; j < r.rows.length; j++) lines.push('- ' + r.rows[j].name + ': ' + r.rows[j].strong);
    lines.push('기준일 ' + UPDATED + ' · 국토교통부 2026-04-20 시행 · IATA DGR 68판(2027-01-01) · 참고용');
    return lines.join('\n');
  }

  /* ================================================================ 화면 연결 */
  var KEYS = ['unit', 'mah', 'volts', 'wh', 'count', 'airline', 'date'];
  var uiState = { unit: DEFAULTS.unit, mah: DEFAULTS.mah, volts: DEFAULTS.volts, wh: DEFAULTS.wh, count: DEFAULTS.count, airline: DEFAULTS.airline, date: '' };
  var checkState = { insulation: true, carry: true, body: true, nocharge: true, label: true };
  var lastResult = null;

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function setStatus(msg) { var node = el('pbc-copy-status'); if (node) node.textContent = msg || ''; }
  function domId(key) { return 'pbc-' + key; }
  function chkId(id) { return 'pbc-chk-' + id; }

  function syncDom() {
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      if (node) node.value = uiState[KEYS[i]];
    }
    for (var c = 0; c < CHECKS.length; c++) {
      var ck = el(chkId(CHECKS[c].id));
      if (ck) ck.checked = !!checkState[CHECKS[c].id];
    }
    var mahRow = el('pbc-mah-row');
    var whRow = el('pbc-wh-row');
    if (mahRow) mahRow.hidden = uiState.unit === 'wh';
    if (whRow) whRow.hidden = uiState.unit !== 'wh';
  }
  function readForm() {
    var raw = { checks: {} };
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      raw[KEYS[i]] = node ? node.value : uiState[KEYS[i]];
    }
    for (var c = 0; c < CHECKS.length; c++) {
      var ck = el(chkId(CHECKS[c].id));
      raw.checks[CHECKS[c].id] = ck ? !!ck.checked : !!checkState[CHECKS[c].id];
    }
    return raw;
  }
  function renderGauge(r) {
    var st = gaugeState(r);
    var ptr = el('pbc-gauge-ptr');
    if (ptr) {
      ptr.setAttribute('transform', 'translate(' + st.x + ',0)');
      ptr.setAttribute('visibility', st.show ? 'visible' : 'hidden');
    }
    var label = el('pbc-gauge-status');
    if (label) label.textContent = st.text;
    var svg = el('pbc-gauge-svg');
    if (svg) svg.setAttribute('aria-label', '보조배터리 용량 위치 게이지 — ' + st.text);
  }
  function update() {
    var raw = readForm();
    for (var i = 0; i < KEYS.length; i++) uiState[KEYS[i]] = raw[KEYS[i]];
    for (var c = 0; c < CHECKS.length; c++) checkState[CHECKS[c].id] = !!raw.checks[CHECKS[c].id];
    var mahRow = el('pbc-mah-row');
    var whRow = el('pbc-wh-row');
    if (mahRow) mahRow.hidden = uiState.unit === 'wh';
    if (whRow) whRow.hidden = uiState.unit !== 'wh';
    var result = evaluate(raw);
    lastResult = result;
    var box = el('pbc-result');
    if (box) box.innerHTML = resultHTML(result);
    var body = el('pbc-check-body');
    if (body) body.innerHTML = checkTableHTML(result);
    var sum = el('pbc-check-summary');
    if (sum) sum.textContent = checkSummary(result);
    renderGauge(result);
  }
  function applyPreset(p) {
    if (!p) return;
    for (var i = 0; i < KEYS.length; i++) uiState[KEYS[i]] = p[KEYS[i]] !== undefined ? p[KEYS[i]] : DEFAULTS[KEYS[i]];
    for (var c = 0; c < CHECKS.length; c++) checkState[CHECKS[c].id] = p.checks && p.checks[CHECKS[c].id] !== undefined ? !!p.checks[CHECKS[c].id] : true;
    syncDom(); setStatus(''); update();
  }
  function resetAll() {
    for (var i = 0; i < KEYS.length; i++) uiState[KEYS[i]] = DEFAULTS[KEYS[i]];
    for (var c = 0; c < CHECKS.length; c++) checkState[CHECKS[c].id] = DEFAULTS.checks[CHECKS[c].id];
    uiState.date = localToday();
    syncDom(); setStatus(''); update();
  }
  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) { setStatus(ok ? '보조배터리 반입 판정 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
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
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '이륙보드 보조배터리 Wh 계산기·기내 반입 판정', text: text }, done);
    else copySummary();
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('pbc-form')) return;
    for (var k0 = 0; k0 < KEYS.length; k0++) {
      var nd0 = el(domId(KEYS[k0]));
      if (nd0) uiState[KEYS[k0]] = nd0.value;
    }
    if (!uiState.date) uiState.date = localToday();
    for (var c0 = 0; c0 < CHECKS.length; c0++) {
      var ck0 = el(chkId(CHECKS[c0].id));
      if (ck0) checkState[CHECKS[c0].id] = !!ck0.checked;
    }
    syncDom();
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      if (!node) continue;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    }
    for (var c = 0; c < CHECKS.length; c++) {
      var ck = el(chkId(CHECKS[c].id));
      if (ck) ck.addEventListener('change', function () { setStatus(''); update(); });
    }
    var quick = el('pbc-mah-quick');
    if (quick) {
      quick.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== quick && !(t.getAttribute && t.getAttribute('data-pbc-mah'))) t = t.parentNode;
        if (!t || t === quick || !t.getAttribute) return;
        uiState.unit = 'mah';
        uiState.mah = t.getAttribute('data-pbc-mah');
        syncDom(); setStatus(''); update();
      });
    }
    var vquick = el('pbc-volt-quick');
    if (vquick) {
      vquick.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== vquick && !(t.getAttribute && t.getAttribute('data-pbc-volt'))) t = t.parentNode;
        if (!t || t === vquick || !t.getAttribute) return;
        uiState.volts = t.getAttribute('data-pbc-volt');
        syncDom(); setStatus(''); update();
      });
    }
    var presets = el('pbc-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-pbc-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-pbc-preset')));
      });
    }
    var form = el('pbc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('pbc-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('pbc-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('pbc-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    update();
  }

  g.AirPickPowerBankCarryon = {
    UPDATED: UPDATED,
    FREE_WH: FREE_WH,
    OLD_MAX_WH: OLD_MAX_WH,
    MAX_COUNT: MAX_COUNT,
    OLD_FREE_COUNT: OLD_FREE_COUNT,
    CUTOVER: CUTOVER,
    VOLT_BASE: VOLT_BASE,
    VOLT_HIGH: VOLT_HIGH,
    MAX_MAH: MAX_MAH,
    MAX_WH_INPUT: MAX_WH_INPUT,
    MIN_VOLT: MIN_VOLT,
    MAX_VOLT: MAX_VOLT,
    MAX_QTY: MAX_QTY,
    GAUGE_MAX: GAUGE_MAX,
    GAUGE_W: GAUGE_W,
    MAH_PRESETS: MAH_PRESETS,
    AIRLINES: AIRLINES,
    OTHER_2027: OTHER_2027,
    CHECKS: CHECKS,
    FACTS: FACTS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    presetById: presetById,
    airlineById: airlineById,
    checkById: checkById,
    parseDate: parseDate,
    ymd: ymd,
    comma: comma,
    round2: round2,
    whText: whText,
    evaluate: evaluate,
    gaugeX: gaugeX,
    gaugeState: gaugeState,
    rowOf: rowOf,
    numOf: numOf,
    checkOf: checkOf,
    esc: esc,
    resultHTML: resultHTML,
    checkTableHTML: checkTableHTML,
    checkSummary: checkSummary,
    summaryText: summaryText
  };
  g.PowerBankCarryonUI = {
    init: init, render: update, state: uiState, checkState: checkState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary,
    renderGauge: renderGauge
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
