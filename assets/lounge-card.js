/* =========================================================================
   에어픽(AirPick) · 공항 라운지 카드·PP 손익 계산기 & 국내 공항 제휴 라운지 안내 (LoungeCard)
   -------------------------------------------------------------------------
   · 순수 계산 로직(LoungeCard)과 화면 연결(LoungeCardUI)을 나눠 둡니다.
     계산 로직은 tests/lounge-card.test.js 에서 검증합니다.
   · 연간 해외 출국 횟수(왕복 기준 1~12회), 1회 방문 인원(본인 1명 / 동반 1~2명),
     라운지 이용 방식(카드 연 N회 무료 / PP 무제한 / 전월실적 조건 / 1회 정가 결제),
     카드 연회비, 1회 정가(US$35~$49), 환율을 넣으면
       - 정가 기준 총 이용 가치와 카드 연회비 차액(본전 이상 이득 / 정가 결제가 유리)
       - 방식 4가지의 연간 총 지출 비교와 최저 비용 방식
       - 본전까지 필요한 무료 이용 횟수
       - 카톡·메모 저장용 결과 복사
     를 보여 줍니다.
   · 모델: 왕복 1회 = 출국·귀국 출발 2편 = 라운지 이용 기회 2회.
     카드 무료 혜택은 카드 소지자 본인 1명에만 적용된다고 보고, 동반자는 보수적으로
     1인 1회 정가 결제로 계산합니다(카드별로 동반 1인 무료·할인 조건이 다를 수 있음).
     환율 기본값은 에어픽 내장 기준 환율(2026-12-17, open.er-api.com)입니다.
     기준일 2026-12-20.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';
  var STORE_KEY = 'airpick.loungecard.v1';
  var FX_DEFAULT = 1353.18;
  var FX_DATE = '2026-12-17';
  var PRICE_MIN = 20;
  var PRICE_MAX = 100;
  var TRIPS_MIN = 1;
  var TRIPS_MAX = 12;

  var PARTIES = [
    { id: 'solo', n: 1, label: '본인 1명' },
    { id: 'duo', n: 2, label: '동반 1명 (2명)' },
    { id: 'trio', n: 3, label: '동반 2명 (3명)' }
  ];

  var MODES = [
    { id: 'free', label: '카드 연 N회 무료' },
    { id: 'pp', label: 'PP 무제한' },
    { id: 'spend', label: '전월실적 조건' },
    { id: 'cash', label: '1회 정가 결제' }
  ];

  var FREE_OPTIONS = [2, 4, 6, 8, 10, 12];
  var THRESHOLDS = [
    { value: 300000, label: '30만원' },
    { value: 500000, label: '50만원' },
    { value: 1000000, label: '100만원' },
    { value: 1500000, label: '150만원' }
  ];
  var PRICE_PRESETS = [35, 39, 45, 49];

  /* 국제선 출국심사 후 면세구역 라운지 — 인천공항공사·운영사 안내 기준 2026-12-20 확인.
     pp: Priority Pass 사용 가능, lounge: 더라운지 앱 제휴 카드 사용 가능 여부(yes/no/check) */
  var LOUNGE_GROUPS = [
    { id: 'all', label: '전체' },
    { id: 'ICN:T1', label: '인천 T1' },
    { id: 'ICN:CON', label: '인천 탑승동' },
    { id: 'ICN:T2', label: '인천 T2' },
    { id: 'GMP', label: '김포 국제선' },
    { id: 'PUS', label: '김해 국제선' }
  ];

  var LOUNGES = [
    {
      id: 'icn-t1-skyhub-east', airport: 'ICN:T1', name: '스카이허브라운지 (동편)',
      place: '4층 동편 환승구역, 11번 게이트 인근', hours: '24시간 (정비 21:30~22:00)',
      pp: true, lounge: 'yes', walkIn: '성인 US$45·아동 US$19',
      note: '24시간 운영. 음식·음료는 21:30에 마감하고 이용 시간은 카드·제휴사마다 다릅니다(보통 최대 3시간).'
    },
    {
      id: 'icn-t1-skyhub-west', airport: 'ICN:T1', name: '스카이허브라운지 (서편)',
      place: '4층 서편 환승구역, 42번 게이트 부근', hours: '24시간 (정비 21:30~22:00)',
      pp: true, lounge: 'yes', walkIn: '성인 US$45',
      note: '42번 게이트 쪽 탑승구가 가깝습니다. 2026년 11월 임시 정비 공지가 있었으니 심야 이용 전 전화로 확인하세요.'
    },
    {
      id: 'icn-t1-matina-east', airport: 'ICN:T1', name: '마티나 라운지 (동편)',
      place: '4층 면세지역 11번 게이트 부근', hours: '06:00~22:00 (식음료 21:30 마감)',
      pp: true, lounge: 'yes', walkIn: '성인 US$45·아동 US$19',
      note: '라운지 안에 샤워실이 있습니다(20:00 마감, 선착순). 호텔식 세미뷔페가 강점입니다.'
    },
    {
      id: 'icn-t1-matina-west', airport: 'ICN:T1', name: '마티나 라운지 (서편)',
      place: '4층 면세지역 43번 게이트 부근', hours: '06:00~22:00 (식음료 21:30 마감)',
      pp: true, lounge: 'yes', walkIn: '성인 US$45',
      note: '43번 게이트 쪽 탑승구가 가깝습니다.'
    },
    {
      id: 'icn-con-skyhub', airport: 'ICN:CON', name: '스카이허브라운지 (탑승동)',
      place: '탑승동 4층 중앙, 115번 게이트 맞은편 위층', hours: '06:00~22:00 (입장 마감 21:30)',
      pp: true, lounge: 'yes', walkIn: '성인 US$45',
      note: '탑승동 라운지는 24시간이 아닙니다. 셔틀트레인으로 탑승동에 건너가면 본관으로 돌아갈 수 없으니, 본관 라운지를 쓸 계획이면 열차를 타기 전에 들르세요.'
    },
    {
      id: 'icn-t2-skyhub-west', airport: 'ICN:T2', name: '스카이허브라운지 (서편)',
      place: '4층 서편 환승구역, 231번 게이트 인근', hours: '24시간 (정비 21:30~22:00)',
      pp: true, lounge: 'yes', walkIn: '성인 US$39~45',
      note: 'T2 서편 230번대 탑승구가 가깝습니다. 음식·음료는 21:30까지.'
    },
    {
      id: 'icn-t2-skyhub-east', airport: 'ICN:T2', name: '스카이허브라운지 (동편)',
      place: '4층 동편 환승구역, 268번 게이트 인근', hours: '24시간 (2026-11 공지에 22:00~06:00 정비 표기)',
      pp: true, lounge: 'yes', walkIn: '성인 US$39~45',
      note: '옛 SPC 라운지 자리에 2024년 1월 개장한 스카이허브입니다. SPC 라운지·라운지L을 안내하는 글은 옛 정보입니다. 심야에는 당일 공항 안내를 확인하세요.'
    },
    {
      id: 'icn-t2-matina', airport: 'ICN:T2', name: '마티나 라운지',
      place: '4층 252번 게이트 맞은편', hours: '06:00~22:00 (식음료 21:30 마감)',
      pp: true, lounge: 'yes', walkIn: '성인 US$45',
      note: '252번 게이트 근처 에스컬레이터로 4층에 올라가 다리를 건너갑니다.'
    },
    {
      id: 'icn-t2-matina-gold', airport: 'ICN:T2', name: '마티나 골드 라운지',
      place: '4층 249번 게이트 맞은편', hours: '06:00~22:00 (식음료 21:30 마감)',
      pp: false, lounge: 'yes', walkIn: '성인 US$55·아동 US$22',
      note: '마티나보다 한 단계 위 라운지(안마의자 릴렉스룸·회의실·샤워실). Priority Pass는 들어갈 수 없고 더라운지·제휴 카드로만 가능합니다.'
    },
    {
      id: 'gmp-skyhub', airport: 'GMP', name: '스카이허브 라운지 (김포 국제선)',
      place: '국제선 3층 출국장 면세구역, 35번·R1 게이트 부근', hours: '06:30~20:00 (식음 19:30 마감)',
      pp: true, lounge: 'yes', walkIn: '성인 US$45',
      note: '김포 국제선에서 카드로 들어갈 수 있는 거의 유일한 라운지입니다. 김포 국내선에는 카드·PP 라운지가 없고 대한항공·아시아나 항공사 라운지만 있습니다.'
    },
    {
      id: 'pus-skyhub', airport: 'PUS', name: '스카이허브 라운지 (김해)',
      place: '국제선 2층 면세구역, 9~10번 게이트 사이', hours: '06:30~21:30 (푸드 21:00 마감)',
      pp: true, lounge: 'yes', walkIn: '성인 US$39~',
      note: '오래된 라운지로 접근성이 좋지만 성수기에는 붐빌 수 있습니다.'
    },
    {
      id: 'pus-n-skyhub', airport: 'PUS', name: 'N 스카이허브 라운지 (김해)',
      place: '국제선 2층 면세구역, 2~3번 게이트 부근', hours: '06:30~21:30',
      pp: true, lounge: 'check', walkIn: '성인 US$45~',
      note: '2025년 4월 문을 연 90석 규모의 새 라운지. Priority Pass는 최대 5시간까지 이용할 수 있고 마사지 베드·프라이빗 존·식물성 메뉴존이 있습니다.'
    },
    {
      id: 'pus-airbusan', airport: 'PUS', name: '에어부산 라운지 (김해)',
      place: '국제선 3층 출국장 (출국심사 후)', hours: '06:00~22:00',
      pp: true, lounge: 'check', walkIn: '온라인 27,000원·현장 32,000원',
      note: '에어부산 이용객·Priority Pass·LoungeKey·현장 구매. 김해 국제선 라운지 중 가장 일찍 엽니다.'
    },
    {
      id: 'pus-kal', airport: 'PUS', name: '대한항공 라운지 (김해)',
      place: '국제선 3층 4번 게이트 인근', hours: '07:00~13:00 (Priority Pass 안내 기준)',
      pp: true, lounge: 'no', walkIn: '항공사 자격',
      note: 'Priority Pass 안내가 오전 시간대만 열려 있습니다. 대한항공·스카이팀 운항편 승객 자격으로 갈 때는 대한항공 안내를 확인하세요.'
    }
  ];

  /* --------------------------------------------------------------- 도우미 */
  function toInt(value, fallback) {
    var n = parseInt(value, 10);
    return isNaN(n) ? fallback : n;
  }
  function toNum(value, fallback) {
    var n = parseFloat(value);
    return isNaN(n) ? fallback : n;
  }
  function clamp(n, lo, hi) { return n < lo ? lo : (n > hi ? hi : n); }

  function numText(n) {
    var neg = n < 0;
    var s = String(Math.round(Math.abs(n)));
    var out = '';
    while (s.length > 3) {
      out = ',' + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    out = s + out;
    return (neg ? '-' : '') + out;
  }
  function won(n) { return numText(n) + '원'; }
  function signedWon(n) {
    if (n > 0) return '+' + won(n);
    if (n < 0) return '-' + won(Math.abs(n));
    return '0원';
  }

  function partyById(id) {
    for (var i = 0; i < PARTIES.length; i++) if (PARTIES[i].id === id) return PARTIES[i];
    return PARTIES[0];
  }
  function partyByN(n) {
    for (var i = 0; i < PARTIES.length; i++) if (PARTIES[i].n === n) return PARTIES[i];
    return PARTIES[0];
  }
  function modeById(id) {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i];
    return MODES[0];
  }
  function loungeById(id) {
    for (var i = 0; i < LOUNGES.length; i++) if (LOUNGES[i].id === id) return LOUNGES[i];
    return null;
  }
  function groupLabel(id) {
    for (var i = 0; i < LOUNGE_GROUPS.length; i++) if (LOUNGE_GROUPS[i].id === id) return LOUNGE_GROUPS[i].label;
    return id;
  }

  /* --------------------------------------------------------------- 계산 */
  function normalizeInput(input) {
    input = input || {};
    var trips = clamp(toInt(input.trips, 2), TRIPS_MIN, TRIPS_MAX);
    var party = input.partyN != null ? clamp(toInt(input.partyN, 1), 1, 3) : (partyById(input.partyId).n);
    var mode = modeById(input.mode).id;
    var freeVisits = clamp(toInt(input.freeVisits, 4), 1, 24);
    var spendMet = input.spendMet !== false;
    var annualFee = clamp(Math.round(toNum(input.annualFee, 150000)), 0, 10000000);
    var priceUsd = clamp(Math.round(toNum(input.priceUsd, 45)), PRICE_MIN, PRICE_MAX);
    var fx = clamp(toNum(input.fx, FX_DEFAULT), 500, 3000);
    return {
      trips: trips, partyN: party, mode: mode, freeVisits: freeVisits,
      spendMet: spendMet, annualFee: annualFee, priceUsd: priceUsd, fx: fx
    };
  }

  function calculate(input) {
    var inp = normalizeInput(input);
    var visits = inp.trips * 2;
    var guests = inp.partyN - 1;
    var priceKrw = Math.round(inp.priceUsd * inp.fx);
    var cashTotal = visits * inp.partyN * priceKrw;
    var guestCost = guests * visits * priceKrw;
    var breakEvenVisits = inp.annualFee > 0 ? Math.ceil(inp.annualFee / priceKrw) : 0;

    function build(m) {
      var covered;
      if (m === 'pp') covered = visits;
      else if (m === 'cash') covered = 0;
      else if (m === 'spend') covered = inp.spendMet ? Math.min(inp.freeVisits, visits) : 0;
      else covered = Math.min(inp.freeVisits, visits);

      var fee = m === 'cash' ? 0 : inp.annualFee;
      var uncoveredCost = (visits - covered) * priceKrw;
      var totalCost = fee + guestCost + uncoveredCost;
      var valueCovered = covered * priceKrw;
      var savings = cashTotal - totalCost;
      var verdictKey, verdictLabel;
      if (m === 'cash') {
        verdictKey = 'cash';
        verdictLabel = '정가 결제 기준';
      } else if (savings > 0) {
        verdictKey = 'gain';
        verdictLabel = '본전 이상 이득';
      } else if (savings === 0) {
        verdictKey = 'even';
        verdictLabel = '본전 이상 이득 (딱 본전)';
      } else {
        verdictKey = 'loss';
        verdictLabel = '정가 결제가 유리';
      }
      var unusedFree = (m === 'free' || m === 'spend') ? Math.max(0, inp.freeVisits - covered) : 0;
      var shortBy = covered >= breakEvenVisits ? 0 : (breakEvenVisits - covered);
      var mode = modeById(m);
      return {
        mode: m, label: mode.label,
        coveredVisits: covered,
        fee: fee,
        uncoveredCost: uncoveredCost,
        guestCost: guestCost,
        totalCost: totalCost,
        valueCovered: valueCovered,
        savings: savings,
        verdictKey: verdictKey,
        verdictLabel: verdictLabel,
        unusedFree: unusedFree,
        shortBy: shortBy
      };
    }

    var modes = [build('free'), build('pp'), build('spend'), build('cash')];
    var best = modes[0];
    for (var i = 1; i < modes.length; i++) if (modes[i].totalCost < best.totalCost) best = modes[i];

    var selected = modes[0];
    for (var j = 0; j < modes.length; j++) if (modes[j].mode === inp.mode) selected = modes[j];

    return {
      ok: true,
      trips: inp.trips,
      visits: visits,
      partyN: inp.partyN,
      partyLabel: partyByN(inp.partyN).label,
      guests: guests,
      mode: inp.mode,
      modeLabel: selected.label,
      freeVisits: inp.freeVisits,
      spendMet: inp.spendMet,
      annualFee: inp.annualFee,
      priceUsd: inp.priceUsd,
      fx: inp.fx,
      priceKrw: priceKrw,
      cashTotal: cashTotal,
      guestCost: guestCost,
      breakEvenVisits: breakEvenVisits,
      breakEvenValue: breakEvenVisits * priceKrw,
      coveredVisits: selected.coveredVisits,
      fee: selected.fee,
      totalCost: selected.totalCost,
      valueCovered: selected.valueCovered,
      savings: selected.savings,
      verdictKey: selected.verdictKey,
      verdictLabel: selected.verdictLabel,
      unusedFree: selected.unusedFree,
      shortBy: selected.shortBy,
      modes: modes,
      bestMode: best.mode,
      bestLabel: best.label,
      bestCost: best.totalCost
    };
  }

  function summaryText(r) {
    if (!r || !r.ok) return '';
    var mode = modeById(r.mode);
    var lines = [];
    lines.push('[에어픽 라운지 카드 손익] 왕복 ' + r.trips + '회 · 라운지 이용 기회 ' + r.visits + '회 · 1회 ' + r.partyN + '명');
    lines.push('· 방식: ' + mode.label + (r.mode === 'free' || r.mode === 'spend' ? ' (연 ' + r.freeVisits + '회)' : ''));
    if (r.mode === 'spend') lines.push('· 전월실적 조건: ' + (r.spendMet ? '충족' : '미충족(무료 혜택 없음)'));
    lines.push('· 판정: ' + r.verdictLabel + ' (' + signedWon(r.savings) + ')');
    lines.push('· 정가 기준 총 이용 가치: ' + r.visits + '회 × ' + r.partyN + '명 × US$' + r.priceUsd + '(' + won(r.priceKrw) + ') = ' + won(r.cashTotal));
    lines.push('· 카드가 대신 내주는 이용 가치: ' + r.coveredVisits + '회 × ' + won(r.priceKrw) + ' = ' + won(r.valueCovered));
    lines.push('· 카드 연회비: ' + won(r.fee) + ' → 차액 ' + signedWon(r.savings));
    if (r.guests > 0) lines.push('· 동반자 별도 결제: ' + r.guests + '명 × ' + r.visits + '회 = ' + won(r.guestCost));
    lines.push('· 카드 사용 시 연간 총 지출: ' + won(r.totalCost));
    lines.push('· 정가 결제 시 연간 총 지출: ' + won(r.cashTotal));
    if (r.fee > 0) lines.push('· 본전 기준: 무료 ' + r.breakEvenVisits + '회(' + won(r.breakEvenValue) + ')면 연회비 회수' + (r.shortBy > 0 ? ' — 현재 ' + r.shortBy + '회 부족' : ' — 충분'));
    lines.push('· 4가지 방식 비교: ' + r.modes.map(function (m) { return m.label + ' ' + won(m.totalCost) + ' (' + m.verdictLabel + ')'; }).join(' / '));
    lines.push('※ 참고용 추정입니다. 무료 횟수·전월실적·동반자 조건은 카드사 약관에 따라 다릅니다. 환율 US$1 = ' + numText(r.fx) + '원(에어픽 ' + FX_DATE + ' 기준값).');
    return lines.join('\n');
  }

  var api = {
    UPDATED: UPDATED,
    FX_DEFAULT: FX_DEFAULT,
    FX_DATE: FX_DATE,
    PARTIES: PARTIES,
    MODES: MODES,
    FREE_OPTIONS: FREE_OPTIONS,
    THRESHOLDS: THRESHOLDS,
    PRICE_PRESETS: PRICE_PRESETS,
    LOUNGE_GROUPS: LOUNGE_GROUPS,
    LOUNGES: LOUNGES,
    partyById: partyById,
    modeById: modeById,
    loungeById: loungeById,
    groupLabel: groupLabel,
    numText: numText,
    won: won,
    signedWon: signedWon,
    calculate: calculate,
    summaryText: summaryText
  };
  g.LoungeCard = api;

  /* ================================================================ UI */
  if (typeof document === 'undefined' || !document.getElementById) return;

  function el(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var state = {
    trips: 2,
    partyId: 'solo',
    mode: 'free',
    freeVisits: 4,
    threshold: 500000,
    spendMet: true,
    annualFee: 150000,
    priceUsd: 45,
    fx: FX_DEFAULT,
    loungeFilter: 'all'
  };

  function save() {
    try {
      if (g.localStorage) {
        g.localStorage.setItem(STORE_KEY, JSON.stringify({
          trips: state.trips, partyId: state.partyId, mode: state.mode,
          freeVisits: state.freeVisits, threshold: state.threshold, spendMet: state.spendMet,
          annualFee: state.annualFee, priceUsd: state.priceUsd, fx: state.fx
        }));
      }
    } catch (e) { /* 저장 안 함 */ }
  }
  function load() {
    try {
      var raw = g.localStorage ? g.localStorage.getItem(STORE_KEY) : null;
      if (!raw) return;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return;
      if (s.trips != null) state.trips = clamp(toInt(s.trips, 2), TRIPS_MIN, TRIPS_MAX);
      if (s.partyId) state.partyId = partyById(s.partyId).id;
      if (s.mode) state.mode = modeById(s.mode).id;
      if (s.freeVisits != null) state.freeVisits = clamp(toInt(s.freeVisits, 4), 1, 24);
      if (s.threshold != null) state.threshold = toInt(s.threshold, 500000);
      if (s.spendMet != null) state.spendMet = !!s.spendMet;
      if (s.annualFee != null) state.annualFee = clamp(toInt(s.annualFee, 150000), 0, 10000000);
      if (s.priceUsd != null) state.priceUsd = clamp(toInt(s.priceUsd, 45), PRICE_MIN, PRICE_MAX);
      if (s.fx != null) state.fx = clamp(toNum(s.fx, FX_DEFAULT), 500, 3000);
    } catch (e) { /* 무시 */ }
  }

  function setCopyStatus(msg) {
    var node = el('lc-copy-status');
    if (node) node.textContent = msg || '';
  }

  /* ----- 칩·셀렉트 채우기 */
  function fillParty() {
    var box = el('lc-party');
    if (!box) return;
    var html = [];
    for (var i = 0; i < PARTIES.length; i++) {
      html.push('<button type="button" class="chip chip--filter" role="radio" aria-checked="false" data-lc-party="' + PARTIES[i].id + '">' + esc(PARTIES[i].label) + '</button>');
    }
    box.innerHTML = html.join('');
  }
  function fillMode() {
    var box = el('lc-mode');
    if (!box) return;
    var html = [];
    for (var i = 0; i < MODES.length; i++) {
      html.push('<button type="button" class="chip chip--filter" role="radio" aria-checked="false" data-lc-mode="' + MODES[i].id + '">' + esc(MODES[i].label) + '</button>');
    }
    box.innerHTML = html.join('');
  }
  function fillSelects() {
    var free = el('lc-free-visits');
    if (free) {
      var f = [];
      for (var i = 0; i < FREE_OPTIONS.length; i++) f.push('<option value="' + FREE_OPTIONS[i] + '">연 ' + FREE_OPTIONS[i] + '회</option>');
      free.innerHTML = f.join('');
    }
    var th = el('lc-threshold');
    if (th) {
      var t = [];
      for (var j = 0; j < THRESHOLDS.length; j++) t.push('<option value="' + THRESHOLDS[j].value + '">전월 ' + THRESHOLDS[j].label + ' 이상</option>');
      th.innerHTML = t.join('');
    }
    var quick = el('lc-price-quick');
    if (quick) {
      var q = [];
      for (var k = 0; k < PRICE_PRESETS.length; k++) q.push('<button type="button" class="chip chip--filter" data-lc-price="' + PRICE_PRESETS[k] + '" aria-pressed="false">US$' + PRICE_PRESETS[k] + '</button>');
      quick.innerHTML = q.join('');
    }
  }

  function fillLoungeChips() {
    var box = el('lc-airports');
    if (!box) return;
    var html = [];
    for (var i = 0; i < LOUNGE_GROUPS.length; i++) {
      html.push('<button type="button" class="chip chip--filter" role="radio" aria-checked="' + (LOUNGE_GROUPS[i].id === state.loungeFilter ? 'true' : 'false') + '" data-lc-airport="' + LOUNGE_GROUPS[i].id + '">' + esc(LOUNGE_GROUPS[i].label) + '</button>');
    }
    box.innerHTML = html.join('');
  }

  function setRadio(boxId, attr, value) {
    var box = el(boxId);
    if (!box) return;
    var btns = box.querySelectorAll('button[' + attr + ']');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute(attr) === value;
      btns[i].setAttribute('aria-checked', on ? 'true' : 'false');
      if (on) btns[i].classList.add('is-active'); else btns[i].classList.remove('is-active');
    }
  }

  function syncPriceQuick() {
    var box = el('lc-price-quick');
    if (!box) return;
    var btns = box.querySelectorAll('button[data-lc-price]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', toInt(btns[i].getAttribute('data-lc-price'), -1) === state.priceUsd ? 'true' : 'false');
    }
  }

  function syncFields() {
    var trips = el('lc-trips'), fee = el('lc-fee'), price = el('lc-price'), fx = el('lc-fx');
    var free = el('lc-free-visits'), th = el('lc-threshold');
    if (trips) trips.value = String(state.trips);
    if (fee) fee.value = String(state.annualFee);
    if (price) price.value = String(state.priceUsd);
    if (fx) fx.value = String(state.fx);
    if (free) free.value = String(state.freeVisits);
    if (th) th.value = String(state.threshold);
    setRadio('lc-party', 'data-lc-party', state.partyId);
    setRadio('lc-mode', 'data-lc-mode', state.mode);
    setRadio('lc-spend-met', 'data-lc-spend-met', state.spendMet ? 'yes' : 'no');
    syncPriceQuick();

    var freeWrap = el('lc-free-wrap');
    var spendWrap = el('lc-spend-wrap');
    var benefitGrid = el('lc-benefit-grid');
    var showFree = state.mode === 'free' || state.mode === 'spend';
    var showSpend = state.mode === 'spend';
    if (freeWrap) freeWrap.hidden = !showFree;
    if (spendWrap) spendWrap.hidden = !showSpend;
    if (benefitGrid) benefitGrid.hidden = !(showFree || showSpend);
  }

  function currentResult() {
    return api.calculate({
      trips: state.trips,
      partyId: state.partyId,
      mode: state.mode,
      freeVisits: state.freeVisits,
      spendMet: state.spendMet,
      annualFee: state.annualFee,
      priceUsd: state.priceUsd,
      fx: state.fx
    });
  }

  function verdictClass(key) {
    if (key === 'gain' || key === 'even') return 'gain';
    if (key === 'loss') return 'loss';
    return 'cash';
  }

  function renderResult() {
    var box = el('lc-result');
    if (!box) return;
    var r = currentResult();
    var html = '';

    html += '<div class="result__head">';
    html += '<p class="result__label">라운지 카드 손익 · ' + esc(r.modeLabel) + (r.mode === 'free' || r.mode === 'spend' ? ' (연 ' + r.freeVisits + '회)' : '') + '</p>';
    html += '<p class="lc__verdict lc__verdict--' + verdictClass(r.verdictKey) + '">' + esc(r.verdictLabel) + '</p>';
    html += '<p class="result__big lc__big">' + esc(signedWon(r.savings)) + '</p>';
    html += '<p class="result__sub">정가 기준 총 이용 가치 ' + esc(won(r.cashTotal)) + ' · 왕복 ' + esc(r.trips) + '회(라운지 ' + esc(r.visits) + '회) · ' + esc(r.partyN) + '명 기준</p>';
    html += '</div>';

    if (r.mode === 'spend' && !r.spendMet) {
      html += '<p class="lc__alert">전월 실적이 미충족이라 무료 혜택이 0회로 계산됐습니다. 연회비만 나가고 라운지는 1회 정가로 결제하는 셈입니다.</p>';
    }
    if (r.mode === 'cash') {
      html += '<p class="lc__alert">정가 결제는 연회비 0원 기준입니다. 아래 표에서 카드 방식과 연간 총 지출을 비교해 보세요.</p>';
    }

    html += '<ul class="result__lines lc__lines">';
    html += '<li><span>연간 라운지 이용 기회</span><strong>' + esc(r.visits) + '회 (왕복 ' + esc(r.trips) + '회 × 2편)</strong></li>';
    html += '<li><span>1회 정가 (1인)</span><strong>US$' + esc(r.priceUsd) + ' ≈ ' + esc(won(r.priceKrw)) + '</strong></li>';
    html += '<li><span>정가 기준 총 이용 가치 (' + esc(r.partyN) + '명)</span><strong>' + esc(won(r.cashTotal)) + '</strong></li>';
    html += '<li><span>카드가 대신 내주는 이용 가치</span><strong>' + esc(r.coveredVisits) + '회 · ' + esc(won(r.valueCovered)) + '</strong></li>';
    html += '<li><span>카드 연회비</span><strong>' + esc(won(r.fee)) + '</strong></li>';
    html += '<li><span>차액 (이용 가치 − 연회비)</span><strong>' + esc(signedWon(r.savings)) + '</strong></li>';
    if (r.guests > 0) {
      html += '<li><span>동반자 별도 결제 (' + esc(r.guests) + '명 × ' + esc(r.visits) + '회)</span><strong>' + esc(won(r.guestCost)) + '</strong></li>';
    }
    html += '<li><span>카드 사용 시 연간 총 지출</span><strong>' + esc(won(r.totalCost)) + '</strong></li>';
    html += '<li><span>정가 결제 시 연간 총 지출</span><strong>' + esc(won(r.cashTotal)) + '</strong></li>';
    if (r.fee > 0) {
      html += '<li><span>본전까지 필요한 무료 이용</span><strong>' + esc(r.breakEvenVisits) + '회 (' + esc(won(r.breakEvenValue)) + ')</strong></li>';
    }
    if ((r.mode === 'free' || r.mode === 'spend') && r.spendMet) {
      html += '<li><span>무료 ' + esc(r.freeVisits) + '회 중 사용</span><strong>' + esc(r.coveredVisits) + '회' + (r.unusedFree > 0 ? ' (남은 ' + esc(r.unusedFree) + '회는 소멸·이월 여부 카드사 확인)' : '') + '</strong></li>';
    }
    html += '</ul>';

    if (r.fee > 0) {
      if (r.shortBy > 0) {
        html += '<p class="lc__hintline">본전까지 <strong>' + esc(r.shortBy) + '회</strong> 부족합니다. 연간 라운지 이용 기회를 늘리거나 연회비가 낮은 카드를 비교해 보세요.</p>';
      } else {
        html += '<p class="lc__hintline">연간 이용 기회 ' + esc(r.visits) + '회 중 <strong>' + esc(r.breakEvenVisits) + '회</strong>만 써도 연회비를 회수합니다.</p>';
      }
    }

    /* 방식 4가지 비교 */
    html += '<h3 class="result__title lc__compare-title">이용 방식 4가지 비교</h3>';
    html += '<div class="lc__tablewrap"><table class="result__table lc__table"><thead><tr><th scope="col">방식</th><th scope="col">연간 총 지출</th><th scope="col">정가 대비 절감</th><th scope="col">판정</th></tr></thead><tbody>';
    for (var i = 0; i < r.modes.length; i++) {
      var m = r.modes[i];
      var isBest = m.mode === r.bestMode;
      var isSel = m.mode === r.mode;
      var save = r.cashTotal - m.totalCost;
      html += '<tr class="' + (isSel ? 'is-selected' : '') + (isBest ? ' is-best' : '') + '">';
      html += '<th scope="row">' + esc(m.label) + (isBest ? ' <span class="lc__best">최저</span>' : '') + '</th>';
      html += '<td>' + esc(won(m.totalCost)) + '</td>';
      html += '<td>' + esc(signedWon(save)) + '</td>';
      html += '<td>' + esc(m.verdictLabel) + '</td>';
      html += '</tr>';
    }
    html += '</tbody></table></div>';

    html += '<p class="lc__note">동반자는 카드 조건에 따라 무료·할인·정가가 달라서 여기서는 보수적으로 1인 1회 정가 결제로 계산했습니다. 카드 무료 혜택은 소지자 본인 1명 기준이고, 무료 횟수는 보통 카드 승인 기준으로 집계됩니다.</p>';

    box.innerHTML = html;
  }

  function loungeTag(kind, text) {
    return '<span class="lc__tag lc__tag--' + kind + '">' + esc(text) + '</span>';
  }

  function renderLounges() {
    var list = el('lc-list');
    var count = el('lc-count');
    var empty = el('lc-empty');
    if (!list) return;
    var items = [];
    for (var i = 0; i < LOUNGES.length; i++) {
      var l = LOUNGES[i];
      if (state.loungeFilter !== 'all' && l.airport !== state.loungeFilter) continue;
      items.push(l);
    }
    if (count) count.textContent = '라운지 ' + items.length + '곳' + (state.loungeFilter === 'all' ? '' : ' · ' + groupLabel(state.loungeFilter)) + ' · PP·더라운지 사용 가능 여부 포함';
    if (empty) empty.hidden = items.length > 0;
    var html = [];
    for (var j = 0; j < items.length; j++) {
      var it = items[j];
      var tags = '';
      tags += it.pp ? loungeTag('yes', 'PP 가능') : loungeTag('no', 'PP 불가');
      if (it.lounge === 'yes') tags += loungeTag('yes', '더라운지 가능');
      else if (it.lounge === 'no') tags += loungeTag('no', '더라운지 불가');
      else tags += loungeTag('check', '더라운지 확인 필요');
      html.push(
        '<article class="lc__item" role="listitem">' +
        '<div class="lc__item-head"><h4 class="lc__name">' + esc(it.name) + '</h4><span class="lc__air">' + esc(groupLabel(it.airport)) + '</span></div>' +
        '<dl class="lc__facts">' +
        '<div><dt>위치</dt><dd>' + esc(it.place) + '</dd></div>' +
        '<div><dt>운영시간</dt><dd>' + esc(it.hours) + '</dd></div>' +
        '<div><dt>현장 요금</dt><dd>' + esc(it.walkIn) + '</dd></div>' +
        '</dl>' +
        '<div class="lc__tags">' + tags + '</div>' +
        '<p class="lc__item-note">' + esc(it.note) + '</p>' +
        '</article>'
      );
    }
    list.innerHTML = html.join('');
  }

  function render() {
    syncFields();
    renderResult();
    renderLounges();
  }

  function readInputs() {
    var trips = el('lc-trips'), fee = el('lc-fee'), price = el('lc-price'), fx = el('lc-fx');
    var free = el('lc-free-visits'), th = el('lc-threshold');
    if (trips) state.trips = clamp(toInt(trips.value, 2), TRIPS_MIN, TRIPS_MAX);
    if (fee) state.annualFee = clamp(Math.round(toNum(fee.value, 150000)), 0, 10000000);
    if (price) state.priceUsd = clamp(Math.round(toNum(price.value, 45)), PRICE_MIN, PRICE_MAX);
    if (fx) state.fx = clamp(toNum(fx.value, FX_DEFAULT), 500, 3000);
    if (free) state.freeVisits = clamp(toInt(free.value, 4), 1, 24);
    if (th) state.threshold = toInt(th.value, 500000);
  }

  function copySummary() {
    var text = api.summaryText(currentResult());
    function done(ok) {
      setCopyStatus(ok ? '라운지 카드 손익 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    if (g.navigator && g.navigator.clipboard && g.navigator.clipboard.writeText) {
      g.navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else {
      done(legacyCopy(text));
    }
  }

  function shareSummary() {
    var text = api.summaryText(currentResult());
    function done(result) {
      setCopyStatus(result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 라운지 카드·PP 손익 계산 결과', text: text }, done);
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
    fillParty();
    fillMode();
    fillSelects();
    fillLoungeChips();
    load();

    var form = el('lc-form');
    if (form) {
      form.addEventListener('input', function () { readInputs(); setCopyStatus(''); save(); render(); });
      form.addEventListener('change', function () { readInputs(); setCopyStatus(''); save(); render(); });
    }

    var partyBox = el('lc-party');
    if (partyBox) {
      partyBox.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-lc-party]') : null;
        if (!btn) return;
        state.partyId = partyById(btn.getAttribute('data-lc-party')).id;
        save(); setCopyStatus(''); render();
      });
    }
    var modeBox = el('lc-mode');
    if (modeBox) {
      modeBox.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-lc-mode]') : null;
        if (!btn) return;
        state.mode = modeById(btn.getAttribute('data-lc-mode')).id;
        save(); setCopyStatus(''); render();
      });
    }
    var spendBox = el('lc-spend-met');
    if (spendBox) {
      spendBox.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-lc-spend-met]') : null;
        if (!btn) return;
        state.spendMet = btn.getAttribute('data-lc-spend-met') === 'yes';
        save(); setCopyStatus(''); render();
      });
    }
    var quick = el('lc-price-quick');
    if (quick) {
      quick.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-lc-price]') : null;
        if (!btn) return;
        state.priceUsd = clamp(toInt(btn.getAttribute('data-lc-price'), 45), PRICE_MIN, PRICE_MAX);
        var priceEl = el('lc-price');
        if (priceEl) priceEl.value = String(state.priceUsd);
        save(); setCopyStatus(''); render();
      });
    }
    var airBox = el('lc-airports');
    if (airBox) {
      airBox.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-lc-airport]') : null;
        if (!btn) return;
        state.loungeFilter = btn.getAttribute('data-lc-airport');
        setRadio('lc-airports', 'data-lc-airport', state.loungeFilter);
        renderLounges();
      });
    }

    var copyBtn = el('lc-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('lc-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('lc-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.trips = 2;
        state.partyId = 'solo';
        state.mode = 'free';
        state.freeVisits = 4;
        state.threshold = 500000;
        state.spendMet = true;
        state.annualFee = 150000;
        state.priceUsd = 45;
        state.fx = FX_DEFAULT;
        save(); setCopyStatus('');
        render();
      });
    }
    render();
  }

  g.LoungeCardUI = {
    init: init, state: state, render: render, renderResult: renderResult, renderLounges: renderLounges,
    copySummary: copySummary,
    shareSummary: shareSummary
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
