/* =========================================================================
   이륙보드 · 해외여행 출발 전 1분 진단기 (PreflightCheck)
   -------------------------------------------------------------------------
   · 순수 판정 로직(AirPickPreflight)과 화면 연결(PreflightUI)을 나눕니다.
     판정은 tests/preflight-check.test.js 에서 검증합니다.
   · 새 숫자를 따로 만들지 않고 기존 도구의 데이터·함수를 그대로 불러 씁니다.
       - 여권 유효기간 … AirPickPassportValidity.evaluate() (여행지 14곳 규정)
       - 보조배터리   … AirPickPowerBankCarryon.evaluate() (국적 항공사 10곳·100Wh·1인 2개·2027-01-01)
       - 환승 최소시간… AirPickTransitLayover.evaluate() (경유 공항 12곳 MCT·재위탁 +90분·터미널 이동)
       - 액체류 기준  … AirPickLiquidCarryon (100mL·1L 지퍼백·스테브) 상수
       - 면세 한도    … dutyfree-compare.js·dutyfree-taxrefund.js 기준 ($800·주류 2L/$400·향수 100mL·담배 200개비)
       - 전압·플러그  … local-guide.js 기준 (japan·taiwan·vietnam·thailand·usa·france·australia)
         + 중국 220V·A·I(구형 건물 C 혼재)는 IEC World Plugs 기준으로 보강, 미국·캐나다는 같은 120V·A·B 기준입니다.
         그 밖의 '기타'는 '현지 규격 확인'으로 표시합니다.
   · 46차: 원클릭 여행 프리셋 6종(일본 3박·동남아 4박·유럽 7박·미주 7박·중국 3박·아이 동반) — 누르면 기존 evaluate()를
     그대로 다시 실행하고, 조건이 프리셋과 같을 때만 aria-pressed="true" 로 표시합니다(직접 고치면 해제).
     중국·캐나다 여권·전압 안내 문구를 실제 규정(외교부 해외안전여행·IEC)에 맞게 다듬었습니다.
   · 입력: 여행지·출발일·귀국일·여권 만료일 / 항공사·환승(경유지·대기·수하물·터미널) / 보조배터리·수량 /
     빠른 토글 4개(100mL 초과 액체, 면세품, 출국 피크·공항버스, eSIM·로밍·전압)
   · 출력: 종합 판정 배지(꼭 해결 N건 / 주의해서 출발 N건 / 바로 출발 가능) · 출발 D-day ·
     통과·주의·위험 건수 · 항목별 카드 3묶음(꼭 해결 / 주의 / 통과) · 항목마다 이유와 기존 도구 딥링크 ·
     한 줄 요약 복사·공유·공유 링크(?s= 조건 쿼리 복원)
   · 기준일 2027-01-01. 참고용 판정이며 최종 입국·탑승 가능 여부는 각국 입국심사와 항공사 안내가 우선합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2027-01-01';
  var TODAY_DEFAULT = '2027-01-01';
  var DAY_MS = 86400000;
  var WD_KO = ['일', '월', '화', '수', '목', '금', '토'];

  /* ------------------------------------------------------------ 여행지 9곳
     여권 판정은 AirPickPassportValidity 의 여행지 id(pv)를 그대로 씁니다.
     중국은 여권 규정표에 전용 항목이 없어 6개월 안전 기준(other)을 빌리고 문구에 밝힙니다. */
  var DESTS = [
    { id: 'japan', label: '일본', pv: 'japan',
      volt: '100V · A·B (납작 2핀)', adapter: '어댑터 필요',
      voltNote: '한국 플러그(C·F)는 그대로 꽂히지 않습니다. 100~240V 겸용 충전기는 어댑터만 있으면 되고, 220V 전용 가전은 출력이 떨어집니다.' },
    { id: 'vietnam', label: '베트남', pv: 'vietnam',
      volt: '220V · A·C·F (납작 2핀·둥근 2핀 혼재)', adapter: '어댑터 권장',
      voltNote: '숙소에 따라 A·C가 섞여 있어 둘 다 되는 멀티 어댑터가 편합니다.' },
    { id: 'thailand', label: '태국', pv: 'thailand',
      volt: '230V · A·B·C (납작 2핀·둥근 2핀 혼재)', adapter: '어댑터 권장',
      voltNote: '한국 둥근 2핀(C·F)은 대체로 꽂히지만 벽면이 A·B뿐인 곳도 있어 어댑터를 권합니다.' },
    { id: 'taiwan', label: '대만', pv: 'taiwan',
      volt: '110V · A·B (납작 2핀)', adapter: '어댑터 필요',
      voltNote: '110V라 220V 전용 가전은 출력이 떨어집니다. 100~240V 겸용 충전기는 어댑터만 있으면 됩니다.' },
    { id: 'china', label: '중국', pv: 'other',
      volt: '220V · A·I (납작 2핀·비스듬한 3핀, 구형 건물 C 혼재)', adapter: '어댑터 필요',
      voltNote: '비스듬한 3핀(I)이 주이고 납작 2핀(A)도 함께 씁니다. 2021년 표준 개정(GB/T 1002-2021) 이후 둥근 2핀(C)은 새로 쓰지 않지만 오래된 건물·숙소에는 남아 있습니다. 220V라 한국 가전 출력은 그대로입니다.', pvNote: '중국은 체류 예정 기간 이상 유효한 여권이 필요하고 6개월 이상 소지를 강력 권장합니다(외교부 해외안전여행) — 이륙보드 여권 규정표에 중국 전용 항목이 없어 더 보수적인 귀국일 기준 6개월 안전 기준으로 판정합니다.' },
    { id: 'usaca', label: '미국·캐나다', pv: 'usa',
      volt: '120V · A·B (납작 2핀)', adapter: '어댑터 필요',
      voltNote: '미국·캐나다 모두 120V·60Hz·A·B(납작 2핀)입니다. 한국 플러그(C·F)는 그대로 꽂히지 않고, 220V 전용 가전은 변압기가 필요합니다.', pvNote: '캐나다는 이륙보드 여권 규정표에 전용 항목이 없어 미국과 같이 체류 기간 동안 유효(6개월 이상 권장) 기준으로 판정합니다.' },
    { id: 'schengen', label: '유럽(쉥겐)', pv: 'france',
      volt: '230V · C·E/F (둥근 2핀)', adapter: '대체로 그대로 사용 가능(이탈리아 L형 주의)',
      voltNote: '프랑스·독일 등은 한국 둥근 2핀(C·F)이 대체로 꽂히고, 이탈리아는 L 3핀 구멍이 섞여 있어 어댑터가 필요할 수 있습니다.',
      pvNote: '솅겐은 출국일 기준 3개월 이상 유효 + 발급일로부터 10년 이내 여권이어야 합니다 — 여권 유효기간 계산기에 발급일을 넣어 10년 요건도 확인하세요.' },
    { id: 'australia', label: '호주', pv: 'australia',
      volt: '230V · I (기울어진 3핀 납작)', adapter: '어댑터 필요',
      voltNote: '한국 플러그(C·F)는 꽂히지 않고 I형(기울어진 3핀) 어댑터가 필요합니다.' },
    { id: 'other', label: '기타', pv: 'other',
      volt: '', adapter: '현지 규격 확인',
      voltNote: '여행지의 전압·플러그를 출발 전에 확인하세요.', pvNote: '이륙보드 여권 규정표에 없는 여행지는 귀국일 기준 6개월 이상(안전 기준)으로 판정합니다.' }
  ];

  /* ------------------------------------------------------------ 보조배터리 선택지
     AirPickPowerBankCarryon.evaluate 에 3.7V 기준 대표 mAh 를 넣어 그대로 판정합니다. */
  var PB_OPTIONS = [
    { id: 'none', label: '없음', mah: 0 },
    { id: '10000', label: '10,000mAh 이하', mah: 10000, text: '10,000mAh 이하' },
    { id: '20000', label: '20,000mAh 이하', mah: 20000, text: '20,000mAh 이하' },
    { id: '27000', label: '27,000mAh 이하 (약 100Wh)', mah: 27000, text: '27,000mAh × 3.7V = 99.9Wh' },
    { id: '30000', label: '30,000mAh 이상 · 100~160Wh', mah: 30000, text: '30,000mAh × 3.7V = 111Wh' },
    { id: 'over160', label: '160Wh 초과', mah: 50000, text: '160Wh 초과(3.7V 약 44,000mAh부터 · 50,000mAh = 185Wh)' }
  ];

  var PB_COUNTS = [
    { id: '1', label: '1개', count: 1 },
    { id: '2', label: '2개', count: 2 },
    { id: '3', label: '3개 이상', count: 3 }
  ];

  var TRANSITS = [
    { id: 'direct', label: '직항' },
    { id: 'icn', label: '인천 경유 (ICN)' },
    { id: 'intl', label: '해외 경유 (공항 선택)' }
  ];

  var LAYOVERS = [60, 90, 120, 150, 180, 240, 300, 360, 480, 600, 720];

  var BAGGAGES = [
    { id: 'carry', label: '기내 수하물만' },
    { id: 'checked', label: '위탁 포함' }
  ];

  /* 환승 수하물 연결 — AirPickTransitLayover.evaluate 의 baggage 와 같은 값(through/recheck) */
  var CONNECTS = [
    { id: 'through', label: '자동 연결 (같은 항공권)' },
    { id: 'recheck', label: '찾아서 재위탁 (셀프 환승)' }
  ];

  /* 빠른 토글 4개 — risk: 켜면 주의가 필요한 항목 · check: 꺼 두면 아직 확인하지 않은 항목 */
  var TOGGLES = [
    { id: 'liquid', mode: 'risk', short: '100mL 초과 액체 기내 반입', label: '기내에 100mL 초과 액체(화장품·음료)를 들고 탑니다' },
    { id: 'dutyfree', mode: 'risk', short: '면세품 구매 예정', label: '면세품을 살 예정입니다' },
    { id: 'peak', mode: 'check', short: '출국 피크·공항버스 확인', label: '출국 피크 시간과 공항버스 첫차·막차를 확인했습니다' },
    { id: 'esim', mode: 'check', short: 'eSIM·로밍·전압 확인', label: 'eSIM·로밍과 현지 전압(플러그)을 확인했습니다' }
  ];

  /* 기본값 — 출발일 2027-02-05(설 연휴 전날)·4박 5일·일본·대한항공 직항·기내만·20,000mAh 1개.
     여권 만료 2027-07-05(출발일 + 5개월)라 일본 규정은 충족하지만 6개월 권장보다 먼저 만료돼 '주의'가 바로 보입니다. */
  var DEFAULTS = {
    dest: 'japan', depart: '2027-02-05', ret: '2027-02-09', expiry: '2027-07-05',
    airline: 'ke', transit: 'direct', airport: 'nrt', layover: '150', connect: 'through', baggage: 'carry', terminal: false,
    pb: '20000', pbcount: '1',
    liquid: false, dutyfree: false, peak: true, esim: true
  };

  /* 원클릭 여행 프리셋 6종 — 2027 설 연휴 전날(2/5 금) 출발 기준 예시.
     누르면 아래 조건이 그대로 입력칸·세그먼트·토글에 채워지고 기존 evaluate()를 다시 돌립니다(판정식 변경 없음).
     결과 예시: 일본 3박=바로 출발 가능 · 동남아 4박=주의(eSIM 미확인) · 유럽 7박=주의(위탁 가방에 보조배터리)
     · 미주 7박=꼭 해결(30,000mAh 111Wh → 2027-01-01부터 100Wh 초과 반입 불가) · 중국 3박=바로 출발 가능 · 아이 동반=주의(여권 6개월 권장 미만). */
  var PRESETS = [
    { id: 'japan3', label: '일본 3박', state: { dest: 'japan', depart: '2027-02-05', ret: '2027-02-08', expiry: '2028-02-08', airline: 'ke', transit: 'direct', airport: 'nrt', layover: '150', connect: 'through', terminal: false, baggage: 'carry', pb: '20000', pbcount: '1', liquid: false, dutyfree: false, peak: true, esim: true } },
    { id: 'sea4', label: '동남아 4박', state: { dest: 'thailand', depart: '2027-02-05', ret: '2027-02-09', expiry: '2028-02-09', airline: '7c', transit: 'direct', airport: 'nrt', layover: '150', connect: 'through', terminal: false, baggage: 'carry', pb: '20000', pbcount: '1', liquid: false, dutyfree: false, peak: true, esim: false } },
    { id: 'europe7', label: '유럽 7박', state: { dest: 'schengen', depart: '2027-02-05', ret: '2027-02-12', expiry: '2028-02-12', airline: 'ke', transit: 'intl', airport: 'cdg', layover: '150', connect: 'through', terminal: false, baggage: 'checked', pb: '27000', pbcount: '1', liquid: false, dutyfree: false, peak: true, esim: true } },
    { id: 'usa7', label: '미주 7박', state: { dest: 'usaca', depart: '2027-02-05', ret: '2027-02-12', expiry: '2028-02-12', airline: 'ke', transit: 'direct', airport: 'nrt', layover: '150', connect: 'through', terminal: false, baggage: 'carry', pb: '30000', pbcount: '1', liquid: false, dutyfree: false, peak: true, esim: true } },
    { id: 'china3', label: '중국 3박', state: { dest: 'china', depart: '2027-02-05', ret: '2027-02-08', expiry: '2028-02-08', airline: 'ke', transit: 'direct', airport: 'nrt', layover: '150', connect: 'through', terminal: false, baggage: 'carry', pb: '20000', pbcount: '1', liquid: false, dutyfree: false, peak: true, esim: true } },
    { id: 'family4', label: '아이 동반', state: { dest: 'japan', depart: '2027-02-05', ret: '2027-02-09', expiry: '2027-07-05', airline: 'ke', transit: 'direct', airport: 'nrt', layover: '150', connect: 'through', terminal: false, baggage: 'carry', pb: '10000', pbcount: '2', liquid: false, dutyfree: false, peak: true, esim: true } }
  ];
  var PRESET_KEYS = ['dest', 'depart', 'ret', 'expiry', 'airline', 'transit', 'airport', 'layover', 'connect', 'terminal', 'baggage', 'pb', 'pbcount', 'liquid', 'dutyfree', 'peak', 'esim'];

  /* ------------------------------------------------------------ 날짜 도우미 */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function parseISO(s) {
    if (typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
    if (!m) return null;
    var y = parseInt(m[1], 10), mo = parseInt(m[2], 10), d = parseInt(m[3], 10);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var ms = Date.UTC(y, mo - 1, d);
    var dt = new Date(ms);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return ms;
  }

  function isoFromMs(ms) {
    var dt = new Date(ms);
    return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
  }

  function addDays(iso, n) {
    var ms = parseISO(iso);
    if (ms === null) return null;
    return isoFromMs(ms + n * DAY_MS);
  }

  function diffDays(fromIso, toIso) {
    var a = parseISO(fromIso), b = parseISO(toIso);
    if (a === null || b === null) return null;
    return Math.round((b - a) / DAY_MS);
  }

  function weekdayKo(iso) {
    var ms = parseISO(iso);
    if (ms === null) return '';
    return WD_KO[new Date(ms).getUTCDay()];
  }

  function formatDot(iso) {
    if (parseISO(iso) === null) return '';
    return iso.slice(0, 4) + '.' + iso.slice(5, 7) + '.' + iso.slice(8, 10) + '(' + weekdayKo(iso) + ')';
  }

  function formatYmdKo(iso) {
    if (parseISO(iso) === null) return '';
    return iso + '(' + weekdayKo(iso) + ')';
  }

  function todayKst() {
    try { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); } catch (e) { return TODAY_DEFAULT; }
  }

  /* ------------------------------------------------------------ 목록 도우미 */
  function destById(id) {
    for (var i = 0; i < DESTS.length; i++) if (DESTS[i].id === id) return DESTS[i];
    return null;
  }
  function pbById(id) {
    for (var i = 0; i < PB_OPTIONS.length; i++) if (PB_OPTIONS[i].id === id) return PB_OPTIONS[i];
    return null;
  }
  function pbCountById(id) {
    for (var i = 0; i < PB_COUNTS.length; i++) if (PB_COUNTS[i].id === String(id)) return PB_COUNTS[i];
    return null;
  }
  function transitById(id) {
    for (var i = 0; i < TRANSITS.length; i++) if (TRANSITS[i].id === id) return TRANSITS[i];
    return null;
  }
  function connectById(id) {
    for (var i = 0; i < CONNECTS.length; i++) if (CONNECTS[i].id === id) return CONNECTS[i];
    return null;
  }
  function toggleById(id) {
    for (var i = 0; i < TOGGLES.length; i++) if (TOGGLES[i].id === id) return TOGGLES[i];
    return null;
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  /* 현재 입력이 프리셋과 모든 항목에서 같은지(문자열·불리언 정규화 후 비교) */
  function presetMatches(preset, raw) {
    if (!preset || !raw) return false;
    var want = preset.state;
    for (var i = 0; i < PRESET_KEYS.length; i++) {
      var k = PRESET_KEYS[i];
      var cur = typeof raw[k] === 'boolean' ? raw[k] : String(raw[k] === undefined || raw[k] === null ? '' : raw[k]);
      if (cur !== want[k]) return false;
    }
    return true;
  }
  function matchPreset(raw) {
    for (var i = 0; i < PRESETS.length; i++) if (presetMatches(PRESETS[i], raw)) return PRESETS[i];
    return null;
  }
  function toInt(v, fb) {
    var n = parseInt(v, 10);
    return isNaN(n) ? fb : n;
  }
  function clamp(n, lo, hi) { return n < lo ? lo : (n > hi ? hi : n); }

  /* ------------------------------------------------------------ 항목 만들기 */
  var STATUS_LABEL = { danger: '꼭 해결', warn: '주의', ok: '통과' };
  var GROUPS = [
    { key: 'danger', title: '꼭 해결' },
    { key: 'warn', title: '주의' },
    { key: 'ok', title: '통과' }
  ];

  function item(id, title, status, reason, links, verdict) {
    return { id: id, title: title, status: status, statusLabel: STATUS_LABEL[status], verdict: verdict || '', reason: reason, links: links || [] };
  }

  /* ① 여권 유효기간 — AirPickPassportValidity.evaluate 그대로 */
  function passportItem(inp, today) {
    var PV = g.AirPickPassportValidity;
    var dest = destById(inp.dest) || DESTS[DESTS.length - 1];
    var links = [{ href: 'passport-validity.html', label: '여권 유효기간 계산기에서 발급일까지 확인' }];
    if (!PV) {
      return { invalid: '여권 판정 모듈을 불러오지 못했습니다. 여권 유효기간 계산기에서 확인하세요.' };
    }
    var r = PV.evaluate({ expiry: inp.expiry, depart: inp.depart, returnDate: inp.ret, destId: dest.pv, issued: '', today: today });
    if (!r.ok) return { invalid: r.reason || '여권 만료일·출발일·귀국일을 확인하세요.' };

    var status, reason, verdict;
    var rule = r.dest.rule;
    if (r.status === 'ok') {
      status = 'ok'; verdict = '규정 충족';
      reason = '여권 만료 ' + formatDot(r.expiry) + ' — ' + dest.label + ' 기준 ' + rule + ', 필요 최소 만료일 ' + formatDot(r.requiredExpiry) +
        '보다 ' + r.marginDays + '일 여유. 6개월 권장 기준 ' + formatDot(r.sixMonthDate) + '도 충족합니다.';
    } else if (r.status === 'warn') {
      status = 'warn'; verdict = '6개월 권장 미만';
      reason = '여권 만료 ' + formatDot(r.expiry) + ' — ' + dest.label + ' 규정(' + rule + ')은 충족(여유 ' + r.marginDays +
        '일)하지만, 6개월 권장 기준일 ' + formatDot(r.sixMonthDate) + '보다 ' + diffDays(r.expiry, r.sixMonthDate) +
        '일 먼저 만료돼 항공사 체크인에서 문제가 될 수 있으니 갱신을 검토하세요.';
    } else if (r.status === 'expired') {
      status = 'danger'; verdict = '여권 만료';
      reason = r.headline + ' 여권을 갱신하기 전에는 출국할 수 없습니다. 여권 재발급은 영업일 8일 이상 걸립니다.';
    } else if (r.issueTooOld && r.marginDays >= 0) {
      status = 'danger'; verdict = '발급 10년 초과';
      reason = r.headline + ' 솅겐은 출국일 기준 최근 10년 이내 발급된 여권이어야 합니다.';
    } else {
      status = 'danger'; verdict = Math.abs(r.marginDays) + '일 부족';
      reason = '여권 만료 ' + formatDot(r.expiry) + ' — ' + dest.label + ' 기준 ' + rule + '에 따라 필요 최소 만료일 ' + formatDot(r.requiredExpiry) +
        '보다 ' + Math.abs(r.marginDays) + '일 부족합니다. 여권을 먼저 갱신하세요(재발급 영업일 8일 이상).';
    }
    if (dest.pvNote) reason += ' ' + dest.pvNote;

    return item('passport', '여권 유효기간', status, reason, links, verdict);
  }

  /* ② 보조배터리 — AirPickPowerBankCarryon.evaluate 그대로 */
  function powerbankItem(inp) {
    var PB = g.AirPickPowerBankCarryon;
    var opt = pbById(inp.pb);
    var links = [{ href: 'powerbank-carryon.html', label: '보조배터리 Wh 계산기에서 정확한 Wh·항공사 기준 확인' }];
    if (!opt || opt.id === 'none') {
      return item('powerbank', '보조배터리 기내 반입', 'ok', '보조배터리 없음 — 해당 없습니다.', links, '해당 없음');
    }
    if (!PB) {
      return item('powerbank', '보조배터리 기내 반입', 'warn', '보조배터리 판정 모듈을 불러오지 못했습니다. 보조배터리 Wh 계산기에서 확인하세요.', links, '확인 필요');
    }
    var cnt = pbCountById(inp.pbcount) || PB_COUNTS[0];
    var r = PB.evaluate({
      unit: 'mah', mah: String(opt.mah), volts: '3.7', count: String(cnt.count),
      airline: inp.airline, date: inp.depart,
      checks: { insulation: true, carry: true, body: true, nocharge: true, label: true }
    });
    if (!r.valid) {
      return item('powerbank', '보조배터리 기내 반입', 'warn', r.headline || '보조배터리 입력값을 확인하세요.', links, '확인 필요');
    }
    var status = r.status === 'ok' ? 'ok' : (r.status === 'warn' ? 'warn' : 'danger');
    var verdict = r.status === 'ok' ? '반입 가능' : (r.status === 'warn' ? '항공사 승인 필요' : (r.seg === 'over' ? '160Wh 초과 반입 불가' : (r.count > PB.MAX_COUNT ? '1인 2개 초과' : '100Wh 초과 반입 불가')));
    var calc = opt.text + (cnt.count > 1 ? ' · ' + cnt.label : '');
    var reason = r.headline + ' (' + calc + '). 단락 방지(절연테이프·보호캡·파우치), 위탁 불가, 기내 선반 보관 금지·기내 충전 금지는 그대로 지켜야 합니다.';
    return item('powerbank', '보조배터리 기내 반입', status, reason, links, verdict);
  }

  /* ③ 환승 최소 시간 — AirPickTransitLayover.evaluate 그대로 */
  function transitItem(inp) {
    var links = [{ href: 'transit.html', label: '환승 판정기에서 시내 나들이·무료 환승투어까지' }];
    if (inp.transit === 'direct') {
      return item('transit', '환승 최소 시간', 'ok', '직항 — 환승 대기 시간·수하물 재위탁 확인이 필요 없습니다.', links, '직항');
    }
    var TL = g.TransitLayover || g.AirPickTransitLayover;
    if (!TL) {
      return item('transit', '환승 최소 시간', 'warn', '환승 판정 모듈을 불러오지 못했습니다. 환승 판정기에서 확인하세요.', links, '확인 필요');
    }
    var airportId = inp.transit === 'icn' ? 'icn' : inp.airport;
    var min = clamp(toInt(inp.layover, 150), 30, 1440);
    var r = TL.evaluate({
      airportId: airportId, hours: Math.floor(min / 60), minutes: min % 60,
      baggage: inp.connect === 'recheck' ? 'recheck' : 'through', terminalChange: !!inp.terminal
    });
    if (!r.ok) {
      return item('transit', '환승 최소 시간', 'warn', r.reason || '환승 조건을 확인하세요.', links, '확인 필요');
    }
    var status = r.badge.key === 'danger' ? 'danger' : (r.badge.key === 'tight' ? 'warn' : 'ok');
    var reason = r.airport.name + '(' + r.airport.code + ') 환승 ' + TL.minutesText(r.layoverMin) + ' · ' +
      (r.baggage === 'recheck' ? '수하물 찾아 재위탁' : '수하물 자동 연결') +
      (r.terminalChange ? ' · 다른 터미널로 이동' : ' · 같은 터미널') +
      ' — 최소 권장 ' + TL.minutesText(r.requiredMin) + '(기본 ' + TL.minutesText(r.mct) +
      (r.terminalExtra ? ' + 터미널 이동 ' + TL.minutesText(r.terminalExtra) : '') +
      (r.recheckExtra ? ' + 재위탁 ' + TL.minutesText(r.recheckExtra) : '') + ') 대비 ' + TL.signedMinutes(r.slackMin) +
      ' (' + r.badge.label + '). ' + r.badge.desc;
    if (r.baggage === 'recheck') reason += ' 항공권을 따로 산 셀프 환승은 입국심사·수하물 수취·재체크인이 필요해 최소 3시간을 잡으세요.';
    return item('transit', '환승 최소 시간', status, reason, links, r.badge.label);
  }

  /* ④ 수하물 — 위탁에 보조배터리를 넣으면 안 되는지 */
  function baggageItem(inp) {
    var hasPb = inp.pb !== 'none';
    if (inp.baggage === 'checked') {
      if (hasPb) {
        return item('baggage', '위탁 수하물·보조배터리', 'warn',
          '위탁 수하물 포함 — 보조배터리는 용량과 관계없이 위탁 수하물로 부칠 수 없습니다. 체크인 전에 위탁 가방에서 꺼내 기내 가방으로 옮기세요(충전식 전자담배·예비 리튬배터리도 위탁 금지).',
          [{ href: 'powerbank-carryon.html', label: '보조배터리 기내 반입 판정' }], '위탁 전 빼기');
      }
      return item('baggage', '위탁 수하물·보조배터리', 'ok',
        '위탁 수하물 포함 — 보조배터리는 없습니다. 리튬배터리·충전식 전자담배·보조배터리는 위탁 금지 품목이니 기내로 직접 들고 타세요.',
        [{ href: 'carryon.html', label: '기내 수하물·항공사별 규격 체크' }], '위탁 금지 품목 주의');
    }
    return item('baggage', '위탁 수하물·보조배터리', 'ok',
      '기내 수하물만 — 위탁 수하물 없이 기내 규정(액체 100mL, 보조배터리 100Wh 이하 2개)만 지키면 됩니다.',
      [{ href: 'carryon.html', label: '기내 수하물·항공사별 규격 체크' }], '기내만');
  }

  /* ⑤ 기내 액체류 */
  function liquidItem(inp) {
    var LIQ = g.AirPickLiquidCarryon;
    var ml = LIQ ? LIQ.CONTAINER_ML : 100;
    var bag = LIQ ? (LIQ.BAG_ML / 1000) : 2;
    var links = [{ href: 'liquid-carryon.html', label: '기내 액체류 100mL·oz 환산 계산기' }];
    if (inp.liquid) {
      return item('liquid', '기내 액체류', 'danger',
        '기내에 ' + ml + 'mL를 넘는 액체·젤·스프레이 용기는 반입할 수 없습니다 — 위탁 수하물로 부치거나 ' + ml + 'mL 이하 용기로 덜어 담으세요. 면세점에서 산 액체류는 STEB 봉인봉투에 영수증과 함께 봉인하면 용량과 관계없이 기내 반입이 가능합니다(최종 목적지까지 개봉 금지).',
        links, '100mL 초과 기내 불가');
    }
    return item('liquid', '기내 액체류', 'ok',
      '100mL 초과 액체 없음 — ' + ml + 'mL 이하 용기, 1인 1L 지퍼백 1개 기준만 지키면 됩니다(위탁 스프레이는 용기당 500mL·합계 2L 이내).',
      links, '100mL 이하');
  }

  /* ⑥ 면세품·면세 한도 */
  function dutyfreeItem(inp) {
    var links = [
      { href: 'dutyfree.html', label: '면세 한도 $800 초과 관세·텍스리펀 계산기' },
      { href: 'dutyfree-compare.html', label: '주류·향수·담배 한도 비교' }
    ];
    if (inp.dutyfree) {
      return item('dutyfree', '면세품·면세 한도', 'warn',
        '면세품 구매 예정 — 기본 면세 한도는 해외에서 산 물품 합계 $800(1인)이고, 주류는 총 2L 이하이면서 $400 이하, 향수 100mL, 담배 200개비가 별도 한도입니다. 액체 면세품은 STEB 봉인봉투를 받아 밀봉을 유지하세요(환승 시 100mL 재검사). 한도 초과분은 입국 시 자진신고하면 30% 경감(최대 20만 원)됩니다.',
        links, '한도·STEB 확인');
    }
    return item('dutyfree', '면세품·면세 한도', 'ok',
      '면세품 구매 계획 없음 — 해외에서 산 물품도 합계 $800까지는 면세이고 주류 2L·$400, 향수 100mL, 담배 200개비는 별도입니다.',
      links, '해당 없음');
  }

  /* ⑦ 출국 피크·공항버스 */
  function peakItem(inp) {
    var links = [
      { href: 'congestion.html', label: '공항 출국장 혼잡도 예측·도착 타임라인' },
      { href: 'night-bus.html', label: '심야·첫차 공항버스·공항철도 찾기' }
    ];
    if (inp.peak) {
      return item('peak', '출국 피크·공항버스', 'ok', '출국 피크 시간대와 공항버스 첫차·막차 확인됨.', links, '확인됨');
    }
    return item('peak', '출국 피크·공항버스', 'warn',
      '출국 피크 시간대와 공항버스 첫차·막차를 아직 확인하지 않았습니다 — 인천 T1·T2 출국장은 시간대별 대기 차이가 크고, 공항버스는 첫차 전이면 택시뿐입니다.',
      links, '미확인');
  }

  /* ⑧ eSIM·로밍·전압 */
  function esimItem(inp) {
    var dest = destById(inp.dest) || DESTS[DESTS.length - 1];
    var links = [
      { href: 'roaming.html', label: '로밍 vs eSIM vs 포켓와이파이 비교기' },
      { href: 'travel.html#local-guide', label: '국가별 전압·어댑터·유심 가이드' }
    ];
    var volt = dest.volt
      ? dest.label + ' ' + dest.volt + ' · ' + dest.adapter + (dest.voltNote ? '. ' + dest.voltNote : '')
      : dest.label + ' — 전압·플러그를 출발 전에 직접 확인하세요.';
    if (inp.esim) {
      return item('esim', 'eSIM·로밍·전압', 'ok', 'eSIM·로밍과 현지 전압(플러그) 확인됨 — ' + volt, links, '확인됨');
    }
    return item('esim', 'eSIM·로밍·전압', 'warn', 'eSIM·로밍과 현지 전압(플러그)을 아직 확인하지 않았습니다 — ' + volt, links, '미확인');
  }

  /* ------------------------------------------------------------ 종합 판정 */
  function evaluate(input) {
    var raw = input || {};
    var dest = destById(raw.dest) || DESTS[DESTS.length - 1];
    var inp = {
      dest: dest.id,
      depart: String(raw.depart || '').trim(),
      ret: String(raw.ret || '').trim(),
      expiry: String(raw.expiry || '').trim(),
      airline: (g.AirPickPowerBankCarryon && g.AirPickPowerBankCarryon.airlineById(raw.airline)) ? raw.airline : 'ke',
      transit: transitById(raw.transit) ? raw.transit : 'direct',
      airport: raw.airport || 'nrt',
      layover: String(raw.layover === undefined || raw.layover === '' ? DEFAULTS.layover : raw.layover),
      connect: raw.connect === 'recheck' ? 'recheck' : 'through',
      baggage: raw.baggage === 'checked' ? 'checked' : 'carry',
      terminal: !!raw.terminal,
      pb: pbById(raw.pb) ? raw.pb : 'none',
      pbcount: pbCountById(raw.pbcount) ? String(raw.pbcount) : '1',
      liquid: !!raw.liquid, dutyfree: !!raw.dutyfree, peak: raw.peak === undefined ? DEFAULTS.peak : !!raw.peak,
      esim: raw.esim === undefined ? DEFAULTS.esim : !!raw.esim
    };
    var today = parseISO(raw.today) !== null ? raw.today : todayKst();

    /* 여권 판정이 날짜 입력을 먼저 검사합니다 — 잘못된 날짜면 전체 판정을 멈춥니다. */
    var pass = passportItem(inp, today);
    if (pass.invalid) return { ok: false, reason: pass.invalid };

    var items = [
      pass,
      powerbankItem(inp),
      transitItem(inp),
      baggageItem(inp),
      liquidItem(inp),
      dutyfreeItem(inp),
      peakItem(inp),
      esimItem(inp)
    ];

    var counts = { danger: 0, warn: 0, ok: 0 };
    for (var i = 0; i < items.length; i++) counts[items[i].status]++;

    var groups = [];
    for (var gi = 0; gi < GROUPS.length; gi++) {
      var gk = GROUPS[gi].key, list = [];
      for (var ii = 0; ii < items.length; ii++) if (items[ii].status === gk) list.push(items[ii]);
      groups.push({ key: gk, title: GROUPS[gi].title, count: list.length, items: list });
    }

    var first = function (k) {
      for (var j = 0; j < items.length; j++) if (items[j].status === k) return items[j];
      return null;
    };
    var verdict;
    if (counts.danger > 0) {
      var fd = first('danger');
      verdict = {
        key: 'danger',
        label: '출발 전 꼭 해결 ' + counts.danger + '건!',
        headline: '출발 전 꼭 해결 ' + counts.danger + '건 — ' + fd.title + (counts.danger > 1 ? ' 외 ' + (counts.danger - 1) + '건' : ''),
        desc: '아래 꼭 해결 항목을 먼저 처리한 뒤 다시 진단하세요. 그대로 출국하면 체크인·보안검색·입국에서 막힐 수 있습니다.'
      };
    } else if (counts.warn > 0) {
      var fw = first('warn');
      verdict = {
        key: 'warn',
        label: '주의해서 출발 ' + counts.warn + '건',
        headline: '주의해서 출발 ' + counts.warn + '건 — ' + fw.title + (counts.warn > 1 ? ' 외 ' + (counts.warn - 1) + '건' : ''),
        desc: '출국 자체가 막히는 항목은 없지만 놓치면 체크인·보안검색·입국에서 문제가 될 수 있습니다.'
      };
    } else {
      verdict = {
        key: 'ok',
        label: '바로 출발 가능',
        headline: '바로 출발 가능 — ' + items.length + '개 항목 모두 통과',
        desc: '여권·보조배터리·환승·수하물·액체류·면세·피크·통신까지 확인된 상태입니다.'
      };
    }

    var PV = g.AirPickPassportValidity;
    var pvRes = PV ? PV.evaluate({ expiry: inp.expiry, depart: inp.depart, returnDate: inp.ret, destId: dest.pv, issued: '', today: today }) : null;
    var ruleText = pvRes && pvRes.ok ? pvRes.dest.rule : '';
    var dday = diffDays(today, inp.depart);
    var ddayText = dday > 0 ? 'D-' + dday : (dday === 0 ? 'D-Day' : 'D+' + (-dday));
    var tripDays = diffDays(inp.depart, inp.ret) + 1;
    var nights = tripDays - 1;
    var airlineName = '대한항공';
    var AIRS = g.AirPickPowerBankCarryon ? g.AirPickPowerBankCarryon.AIRLINES : null;
    if (AIRS) for (var ai = 0; ai < AIRS.length; ai++) if (AIRS[ai].id === inp.airline) airlineName = AIRS[ai].name;
    var transitLabel = inp.transit === 'direct' ? '직항' : (inp.transit === 'icn' ? '인천 경유' : '해외 경유');

    var numbers = [
      { label: '출발일', strong: formatYmdKo(inp.depart), em: ddayText + ' · ' + nights + '박 ' + tripDays + '일' + (inp.depart === '2027-02-05' ? ' · 설 연휴 전날' : '') },
      { label: '여행지', strong: dest.label, em: ruleText || dest.adapter },
      { label: '항공편', strong: airlineName + ' · ' + transitLabel, em: inp.baggage === 'checked' ? '위탁 포함' : '기내 수하물만' },
      { label: '항목 합계', strong: '통과 ' + counts.ok + ' · 주의 ' + counts.warn + ' · 위험 ' + counts.danger, em: items.length + '개 항목 자동 판정' }
    ];

    return {
      ok: true, today: today, input: inp, dest: dest,
      dday: dday, ddayText: ddayText, tripDays: tripDays, nights: nights,
      airlineName: airlineName, airlineId: inp.airline, transitLabel: transitLabel,
      verdict: verdict, counts: counts, groups: groups, items: items, numbers: numbers,
      foot: '기준일 ' + UPDATED + ' · 여권 규정(외교부·각국 대사관 안내) · 보조배터리(국토교통부 2026-04-20 기준·IATA DGR 68판·국적 항공사 10곳 2027-01-01 공지) · 환승 최소 시간(공항별 참고값)을 기존 이륙보드 도구와 같은 값으로 판정한 참고용 결과입니다. 최종 입국·탑승 여부는 각국 입국심사와 항공사 안내가 우선합니다.'
    };
  }

  /* ------------------------------------------------------------ 결과 HTML */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function linksHTML(links) {
    if (!links || !links.length) return '';
    var out = '<p class="pfl__links">';
    for (var i = 0; i < links.length; i++) {
      out += (i ? '<span class="pfl__sep" aria-hidden="true"> · </span>' : '') +
        '<a href="' + esc(links[i].href) + '">' + esc(links[i].label) + ' →</a>';
    }
    return out + '</p>';
  }

  function resultHTML(res) {
    if (!res) return '';
    if (!res.ok) {
      return '<div class="pfl__top pfl__top--danger"><p class="pfl__rhead"><a class="pfl__back" href="#pfl-form">조건 바꾸기 ↑</a></p><span class="pfl__badge pfl__badge--danger">입력 확인</span>' +
        '<p class="pfl__headline">' + esc(res.reason || '입력값을 확인하세요.') + '</p>' +
        '<p class="pfl__desc">여권 만료일·출발일·귀국일을 날짜 형식으로 넣으면 다시 판정합니다.</p></div>';
    }
    var html = '<div class="pfl__top pfl__top--' + res.verdict.key + '">' +
      '<p class="pfl__rhead"><a class="pfl__back" href="#pfl-form">조건 바꾸기 ↑</a></p>' +
      '<span class="pfl__badge pfl__badge--' + res.verdict.key + '">' + esc(res.verdict.label) + '</span>' +
      '<p class="pfl__headline">' + esc(res.verdict.headline) + '</p>' +
      '<p class="pfl__desc">' + esc(res.verdict.desc) + '</p>' +
      '<ul class="pfl__numbers">';
    for (var i = 0; i < res.numbers.length; i++) {
      var n = res.numbers[i];
      html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong><em>' + esc(n.em) + '</em></li>';
    }
    html += '</ul></div>';

    for (var gi = 0; gi < res.groups.length; gi++) {
      var grp = res.groups[gi];
      html += '<section class="pfl__group pfl__group--' + grp.key + '" aria-label="' + esc(grp.title) + ' ' + grp.count + '건">' +
        '<h3 class="pfl__gh"><span class="pfl__gt">' + esc(grp.title) + '</span> <span class="pfl__gc">' + grp.count + '건</span></h3>';
      if (!grp.items.length) {
        html += '<p class="pfl__empty">해당 없음</p>';
      } else {
        html += '<ul class="pfl__list">';
        for (var j = 0; j < grp.items.length; j++) {
          var it = grp.items[j];
          html += '<li class="pfl__item pfl__item--' + it.status + '" data-pfl-item="' + esc(it.id) + '">' +
            '<div class="pfl__ih"><span class="pfl__pill pfl__pill--' + it.status + '">' + esc(it.statusLabel) + '</span>' +
            '<strong class="pfl__it">' + esc(it.title) + '</strong>' +
            (it.verdict ? '<span class="pfl__iv">' + esc(it.verdict) + '</span>' : '') + '</div>' +
            '<p class="pfl__r">' + esc(it.reason) + '</p>' + linksHTML(it.links) + '</li>';
        }
        html += '</ul>';
      }
      html += '</section>';
    }
    html += '<p class="pfl__foot">' + esc(res.foot) + '</p>';
    return html;
  }

  /* 한 줄 요약 — 복사·공유용 */
  function summaryText(res) {
    if (!res) return '';
    if (!res.ok) return '[이륙보드 출발 전 1분 진단] ' + (res.reason || '입력값을 확인하세요.');
    var titles = function (k) {
      var out = [];
      for (var i = 0; i < res.items.length; i++) if (res.items[i].status === k) out.push(res.items[i].title);
      return out.length ? out.join(', ') : '없음';
    };
    return '[이륙보드 출발 전 1분 진단] ' + formatYmdKo(res.input.depart) + ' ' + res.dest.label + ' · ' + res.airlineName + ' ' + res.transitLabel +
      ' · ' + (res.input.baggage === 'checked' ? '위탁 포함' : '기내 수하물만') + ' → ' + res.verdict.label +
      ' (통과 ' + res.counts.ok + '·주의 ' + res.counts.warn + '·위험 ' + res.counts.danger + ')' +
      ' — 꼭 해결: ' + titles('danger') + ' / 주의: ' + titles('warn') +
      ' · https://airpick-kr.github.io/preflight-check.html';
  }

  /* ================================================================ 화면 연결 */
  /* select 로 받는 항목 — 세그먼트 버튼(환승·수하물·보조배터리 개수)은 segState 로 따로 읽습니다. */
  var KEYS = ['dest', 'depart', 'ret', 'expiry', 'airline', 'airport', 'layover', 'connect', 'pb'];
  var TOGGLE_KEYS = ['liquid', 'dutyfree', 'peak', 'esim'];
  var SEGS = [
    { key: 'transit', attr: 'data-pfl-transit', boxId: 'pfl-transit-seg' },
    { key: 'baggage', attr: 'data-pfl-baggage', boxId: 'pfl-baggage-seg' },
    { key: 'pbcount', attr: 'data-pfl-pbcount', boxId: 'pfl-pbcount-seg' }
  ];
  var segState = { transit: DEFAULTS.transit, baggage: DEFAULTS.baggage, pbcount: DEFAULTS.pbcount };
  var lastResult = null;

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function setStatus(msg) { var node = el('pfl-copy-status'); if (node) node.textContent = msg || ''; }
  function domId(key) { return 'pfl-' + key; }

  function setSegUI(boxId, attr, value) {
    var box = el(boxId);
    if (!box || !box.querySelectorAll) return;
    var btns = box.querySelectorAll('button[' + attr + ']');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', btns[i].getAttribute(attr) === String(value) ? 'true' : 'false');
    }
  }

  function readSegFromDom() {
    for (var s = 0; s < SEGS.length; s++) {
      var box = el(SEGS[s].boxId);
      if (!box || !box.querySelector) continue;
      var on = box.querySelector('button[' + SEGS[s].attr + '][aria-pressed="true"]');
      if (!on) continue;
      var v = on.getAttribute(SEGS[s].attr);
      if (SEGS[s].key === 'transit') segState.transit = transitById(v) ? v : DEFAULTS.transit;
      else if (SEGS[s].key === 'baggage') segState.baggage = v === 'checked' ? 'checked' : 'carry';
      else segState.pbcount = pbCountById(v) ? String(v) : DEFAULTS.pbcount;
    }
  }

  function readForm() {
    var raw = {};
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      raw[KEYS[i]] = node ? node.value : DEFAULTS[KEYS[i]];
    }
    raw.transit = segState.transit;
    raw.baggage = segState.baggage;
    raw.pbcount = segState.pbcount;
    var tEl = el('pfl-terminal');
    raw.terminal = tEl ? !!tEl.checked : false;
    for (var t = 0; t < TOGGLE_KEYS.length; t++) {
      var ck = el(domId(TOGGLE_KEYS[t]));
      raw[TOGGLE_KEYS[t]] = ck ? !!ck.checked : DEFAULTS[TOGGLE_KEYS[t]];
    }
    return raw;
  }

  function syncVisibility(raw) {
    var detail = el('pfl-transit-detail');
    if (detail) detail.hidden = raw.transit === 'direct';
    var airField = el('pfl-airport-field');
    if (airField) airField.hidden = raw.transit !== 'intl';
  }

  function update() {
    var raw = readForm();
    syncVisibility(raw);
    syncPresetUI(raw);
    var result = evaluate(raw);
    lastResult = result;
    var box = el('pfl-result');
    if (box) box.innerHTML = resultHTML(result);
  }

  /* 프리셋 버튼 — 지금 조건과 같은 프리셋만 aria-pressed="true" */
  function syncPresetUI(raw) {
    var box = el('pfl-presets');
    if (!box || !box.querySelectorAll) return;
    var hit = matchPreset(raw);
    var btns = box.querySelectorAll('button[data-pfl-preset]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', (hit && btns[i].getAttribute('data-pfl-preset') === hit.id) ? 'true' : 'false');
    }
  }

  /* 프리셋 클릭 — 입력칸·세그먼트·토글을 한 번에 채우고 기존 evaluate()를 그대로 다시 실행 */
  function applyPreset(preset) {
    if (!preset) return;
    var st = preset.state;
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      if (node && st[KEYS[i]] !== undefined) node.value = String(st[KEYS[i]]);
    }
    segState.transit = transitById(st.transit) ? st.transit : DEFAULTS.transit;
    segState.baggage = st.baggage === 'checked' ? 'checked' : 'carry';
    segState.pbcount = pbCountById(st.pbcount) ? String(st.pbcount) : DEFAULTS.pbcount;
    for (var s = 0; s < SEGS.length; s++) setSegUI(SEGS[s].boxId, SEGS[s].attr, segState[SEGS[s].key]);
    var tEl = el('pfl-terminal'); if (tEl) tEl.checked = !!st.terminal;
    for (var t = 0; t < TOGGLE_KEYS.length; t++) {
      var ck = el(domId(TOGGLE_KEYS[t]));
      if (ck) ck.checked = !!st[TOGGLE_KEYS[t]];
    }
    setStatus('‘' + preset.label + '’ 프리셋 조건을 채웠습니다 — 아래 결과를 확인하세요.');
    update();
  }

  function applyDefaults() {
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      if (node) node.value = (KEYS[i] === 'layover') ? String(DEFAULTS.layover) : DEFAULTS[KEYS[i]];
    }
    segState.transit = DEFAULTS.transit;
    segState.baggage = DEFAULTS.baggage;
    segState.pbcount = DEFAULTS.pbcount;
    for (var s = 0; s < SEGS.length; s++) setSegUI(SEGS[s].boxId, SEGS[s].attr, segState[SEGS[s].key]);
    var tEl = el('pfl-terminal'); if (tEl) tEl.checked = !!DEFAULTS.terminal;
    for (var t = 0; t < TOGGLE_KEYS.length; t++) {
      var ck = el(domId(TOGGLE_KEYS[t]));
      if (ck) ck.checked = !!DEFAULTS[TOGGLE_KEYS[t]];
    }
    setStatus('');
    update();
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) { setStatus(ok ? '진단 한 줄 요약을 복사했습니다. 메모·단톡방에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 한 줄 요약을 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '이륙보드 출발 전 1분 진단', text: text }, done);
    else copySummary();
  }

  function shareUrl() {
    var base = '';
    try { base = String(g.location.href).split('#')[0].split('?')[0]; } catch (e) { base = 'https://airpick-kr.github.io/preflight-check.html'; }
    if (g.AirPickUrlState && typeof g.AirPickUrlState.buildFor === 'function') {
      try { return g.AirPickUrlState.buildFor(el('pfl-link') || el('pfl-form'), base); } catch (e1) { /* 기본 주소 */ }
    }
    return base;
  }

  function copyLink() {
    var url = shareUrl();
    function done(ok) { setStatus(ok ? '조건이 담긴 공유 링크를 복사했습니다 — 붙여넣어 열면 같은 조건으로 다시 진단합니다.' : '링크 복사가 막혔습니다. 주소 표시줄의 주소를 복사하세요.'); }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(url, done); return; }
    done(false);
  }

  function bindSeg(seg) {
    var box = el(seg.boxId);
    if (!box) return;
    box.addEventListener('click', function (ev) {
      var t = ev.target;
      while (t && t !== box && !(t.getAttribute && t.getAttribute(seg.attr))) t = t.parentNode;
      if (!t || t === box || !t.getAttribute) return;
      var v = t.getAttribute(seg.attr);
      if (seg.key === 'transit') segState.transit = transitById(v) ? v : 'direct';
      else if (seg.key === 'baggage') segState.baggage = v === 'checked' ? 'checked' : 'carry';
      else segState.pbcount = pbCountById(v) ? String(v) : '1';
      setSegUI(seg.boxId, seg.attr, segState[seg.key]);
      setStatus('');
      update();
    });
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('pfl-form')) return;
    readSegFromDom();
    var ids = [];
    for (var i = 0; i < KEYS.length; i++) ids.push(domId(KEYS[i]));
    ids.push('pfl-terminal');
    for (var t = 0; t < TOGGLE_KEYS.length; t++) ids.push(domId(TOGGLE_KEYS[t]));
    for (var j = 0; j < ids.length; j++) {
      var node = el(ids[j]);
      if (!node) continue;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    }
    for (var s = 0; s < SEGS.length; s++) bindSeg(SEGS[s]);
    var pbox = el('pfl-presets');
    if (pbox) {
      pbox.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== pbox && !(t.getAttribute && t.getAttribute('data-pfl-preset'))) t = t.parentNode;
        if (!t || t === pbox || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-pfl-preset')));
      });
    }
    var form = el('pfl-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('pfl-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('pfl-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var linkBtn = el('pfl-link'); if (linkBtn) linkBtn.addEventListener('click', copyLink);
    var resetBtn = el('pfl-reset'); if (resetBtn) resetBtn.addEventListener('click', applyDefaults);
    update();
  }

  g.AirPickPreflight = {
    UPDATED: UPDATED,
    TODAY_DEFAULT: TODAY_DEFAULT,
    DESTS: DESTS,
    PB_OPTIONS: PB_OPTIONS,
    PB_COUNTS: PB_COUNTS,
    TRANSITS: TRANSITS,
    LAYOVERS: LAYOVERS,
    BAGGAGES: BAGGAGES,
    CONNECTS: CONNECTS,
    TOGGLES: TOGGLES,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    STATUS_LABEL: STATUS_LABEL,
    destById: destById,
    pbById: pbById,
    pbCountById: pbCountById,
    transitById: transitById,
    connectById: connectById,
    toggleById: toggleById,
    presetById: presetById,
    presetMatches: presetMatches,
    matchPreset: matchPreset,
    parseISO: parseISO,
    diffDays: diffDays,
    addDays: addDays,
    weekdayKo: weekdayKo,
    formatDot: formatDot,
    formatYmdKo: formatYmdKo,
    todayKst: todayKst,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML,
    esc: esc
  };
  g.PreflightUI = {
    init: init,
    render: update,
    segState: segState,
    setSeg: function (key, value) {
      for (var s = 0; s < SEGS.length; s++) if (SEGS[s].key === key) { segState[key] = String(value); setSegUI(SEGS[s].boxId, SEGS[s].attr, value); }
      update();
    },
    readForm: readForm,
    currentResult: function () { return lastResult; },
    applyDefaults: applyDefaults,
    applyPreset: applyPreset,
    syncPresetUI: syncPresetUI,
    copySummary: copySummary,
    shareSummary: shareSummary,
    shareUrl: shareUrl,
    copyLink: copyLink
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
