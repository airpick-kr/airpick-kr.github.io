/* =========================================================================
   에어픽(AirPick) · 여권 발급·재발급 기간·수수료 계산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickPassportIssuance)과 화면 연결(PassportIssuanceUI)을 나눕니다.
     계산은 tests/passport-issuance.test.js 에서 검증합니다.
   · 기준(2026-12-25 확인)
       - 외교부 여권안내 passport.go.kr 「수수료 안내」(2026-03-01 시행 2,000원 인상 반영):
         10년 복수(만 18세 이상) 58면 52,000원(발급 40,000 + 국제교류기여금 12,000) /
         26면 49,000원(37,000 + 12,000), 5년 복수(만 18세 미만) 만 8세 이상 58면
         44,000원(35,000 + 9,000) / 26면 41,000원(32,000 + 9,000), 만 8세 미만
         58면 35,000원 / 26면 32,000원, 5년 미만 복수 26면 17,000원, 단수(1년 이내)
         17,000원, 긴급여권(비전자·1년 이내) 50,000원(친족 사망·위독 증빙 17,000원),
         잔여 유효기간 부여 재발급 27,000원, 여행증명서 25,000원. 온라인 결제
         이용료는 발급 수수료의 1.32~3.63% 별도.
       - 정부24 「여권 발급」: 일반여권 발급(만 18세 이상·미만) 처리기간 총 8일.
         지자체 안내 4~10일(토·일·법정공휴일 제외), 도서 지역은 더 걸릴 수 있음.
       - 재발급: 기존 전자여권 발급 이력이 있으면 정부24(국내 수령)·KB스타뱅킹 앱·
         재외동포365민원포털(국외 수령)에서 온라인 신청. 최초 발급, 정보 변경·분실·
         훼손·행정기관 착오 재발급은 방문만. 온라인 신청은 방문 수령 필수·수령 기관
         변경 불가. KB스타뱅킹 18세 미만 신청은 준비 중.
       - 개별 우편배송(개별우편배송서비스): 5,500원(카드만) · 근무일 3~4일 추가,
         온라인 재발급·긴급여권은 이용 불가.
       - 긴급여권 총 1일(50,000원·1년 이내) · 여행증명서 총 1일(25,000원).
         긴급여권 접수: 외교부 여권과 민원실·여권사무 대행기관(시·도청), 인천공항
         제1여객터미널 여권민원실 09:00~18:00(토·일 정상, 법정공휴일 휴무) ·
         제2여객터미널 09:00~18:00(365일 운영).
       - 발급일로부터 6개월 이내 수령하지 않으면 직권 폐기(수수료 환급 없음).
       - 2027년 공휴일 24일은 우주항공청 「2027년 월력요항」 기준(leave-2027.js와 동일).
         임시공휴일은 반영하지 않았습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-25';
  var DAY_MS = 86400000;
  var WD_KO = ['일', '월', '화', '수', '목', '금', '토'];
  var BASE_DAYS = 8;          /* 정부24 일반여권 발급 처리기간 총 8일(영업일) */
  var MAIL_FEE = 5500;        /* 개별 우편배송 5,500원(카드만) */
  var MAIL_DAYS = 4;          /* 우편배송 근무일 3~4일 → 보수적으로 4영업일 */
  var URGENT_DAYS = 1;        /* 긴급여권·여행증명서 총 1일 */
  var RANGE_END = '2028-12-31';

  /* 2026년 남은 공휴일 + 2027년 관공서 공휴일·대체공휴일(우주항공청 월력요항). */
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
  (function () { for (var i = 0; i < HOLIDAYS.length; i++) HOLIDAY_MAP[HOLIDAYS[i].date] = HOLIDAYS[i].name; })();

  var REASONS = [
    { id: 'new', label: '최초 발급 (여권이 없음)', online: false, kind: 'normal' },
    { id: 'expire', label: '유효기간 만료 재발급', online: true, kind: 'normal' },
    { id: 'early', label: '만료 전 자발적 재발급 (새 유효기간)', online: true, kind: 'normal' },
    { id: 'lost', label: '분실·훼손 재발급', online: false, kind: 'normal' },
    { id: 'change', label: '수록정보 변경 재발급 (이름·사진 등)', online: false, kind: 'normal' },
    { id: 'remain', label: '남은 유효기간만 부여해 재발급 (27,000원)', online: true, kind: 'remain' },
    { id: 'urgent', label: '긴급여권 (출국 임박 · 비전자 1년)', online: false, kind: 'urgent' },
    { id: 'travel', label: '여행증명서 (긴급 · 1회)', online: false, kind: 'travel' }
  ];

  var WAYS = [
    { id: 'visit', label: '방문 접수 — 시·도청·시·군·구청 여권사무 대행기관' },
    { id: 'online', label: '온라인 재발급 — 정부24·KB스타뱅킹 앱' },
    { id: 'abroad', label: '재외공관 — 재외동포365민원포털·공관 방문' }
  ];

  var RECEIVES = [
    { id: 'visit', label: '신청 기관 방문 수령' },
    { id: 'mail', label: '개별 우편배송 (5,500원 · 카드만)' }
  ];

  /* 기본 접수일은 오늘(한국 시간) 이후 첫 영업일입니다. 2026-12-28보다 앞으로는 가지 않고,
     출발일 기본값은 접수일 + 39일(2026-12-28 → 2027-02-05, 2027 설 연휴 전)입니다. */
  function defaultStartDate() {
    var iso;
    try { iso = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); } catch (e) { iso = '2026-12-28'; }
    if (parseISO(iso) === null || iso < '2026-12-28') iso = '2026-12-28';
    for (var i = 0; i < 40 && !isBusinessDay(iso); i++) iso = addDays(iso, 1);
    return iso;
  }
  var DEFAULT_START = defaultStartDate();
  var DEFAULTS = {
    age: 30, pages: '58', reasonId: 'expire', wayId: 'visit', receiveId: 'visit',
    history: 'yes', date: DEFAULT_START, depart: addDays(DEFAULT_START, 39)
  };

  var PRESETS = [
    { id: 'seollal-visit', label: '설 연휴 출국(2/5) · 30세 · 12/28 방문 접수', age: 30, pages: '58', reasonId: 'expire', wayId: 'visit', receiveId: 'visit', history: 'yes', date: '2026-12-28', depart: '2027-02-05' },
    { id: 'online-gov24', label: '정부24 온라인 재발급 · 30세', age: 30, pages: '58', reasonId: 'expire', wayId: 'online', receiveId: 'visit', history: 'yes', date: '2026-12-28', depart: '2027-02-12' },
    { id: 'child-5y', label: '만 7세 아이 · 5년 26면 · 우편 수령', age: 7, pages: '26', reasonId: 'new', wayId: 'visit', receiveId: 'mail', history: 'no', date: '2026-12-28', depart: '2027-02-05' },
    { id: 'lost', label: '분실 재발급 · 30세 (방문만)', age: 30, pages: '58', reasonId: 'lost', wayId: 'visit', receiveId: 'visit', history: 'yes', date: '2026-12-28', depart: '2027-02-20' },
    { id: 'urgent', label: '출국 3일 전 긴급여권', age: 30, pages: '58', reasonId: 'urgent', wayId: 'visit', receiveId: 'visit', history: 'yes', date: '2026-12-28', depart: '2026-12-31' },
    { id: 'late', label: '출국 5일 전 신청 — 늦음', age: 30, pages: '58', reasonId: 'new', wayId: 'visit', receiveId: 'visit', history: 'no', date: '2026-12-28', depart: '2027-01-05' }
  ];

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
  function weekday(iso) {
    var ms = parseISO(iso);
    if (ms === null) return -1;
    return new Date(ms).getUTCDay();
  }
  function isHoliday(iso) { return Object.prototype.hasOwnProperty.call(HOLIDAY_MAP, iso); }
  function isBusinessDay(iso) {
    var w = weekday(iso);
    return w >= 1 && w <= 5 && !isHoliday(iso);
  }
  function holidayName(iso) { return HOLIDAY_MAP[iso] || ''; }

  /* 접수일부터 n번째 영업일(접수일이 영업일이면 접수일 = 1일째). */
  function nthBusinessDay(fromIso, n) {
    var iso = fromIso;
    var count = 0;
    var guard = 0;
    var first = true;
    while (guard++ < 600) {
      if (isBusinessDay(iso)) {
        count += 1;
        if (count >= n) return iso;
      } else if (first && !isBusinessDay(fromIso)) {
        /* 접수일이 주말·공휴일이면 다음 영업일이 1일째 — 루프가 알아서 셉니다. */
      }
      iso = addDays(iso, 1);
      first = false;
      if (iso === null) return null;
    }
    return null;
  }

  /* from(포함) ~ to(포함) 사이의 공휴일 이름 목록 */
  function holidaysBetween(fromIso, toIso) {
    var out = [];
    var a = parseISO(fromIso), b = parseISO(toIso);
    if (a === null || b === null || b < a) return out;
    for (var i = 0; i < HOLIDAYS.length; i++) {
      var ms = parseISO(HOLIDAYS[i].date);
      if (ms >= a && ms <= b) out.push(HOLIDAYS[i]);
    }
    return out;
  }

  function fmtDate(iso) {
    var ms = parseISO(iso);
    if (ms === null) return iso || '';
    var dt = new Date(ms);
    return (dt.getUTCMonth() + 1) + '월 ' + dt.getUTCDate() + '일(' + WD_KO[dt.getUTCDay()] + ')';
  }
  function fmtWon(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function reasonById(id) {
    for (var i = 0; i < REASONS.length; i++) if (REASONS[i].id === id) return REASONS[i];
    return null;
  }
  function wayById(id) {
    for (var i = 0; i < WAYS.length; i++) if (WAYS[i].id === id) return WAYS[i];
    return null;
  }
  function receiveById(id) {
    for (var i = 0; i < RECEIVES.length; i++) if (RECEIVES[i].id === id) return RECEIVES[i];
    return null;
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  /* ------------------------------------------------------------ 수수료표
     age: 만 나이 · pages: '58' | '26' · reasonId · 반환 { ok, label, issueFee, fund, total, note } */
  function feeFor(age, pages, reasonId) {
    var reason = reasonById(reasonId) || REASONS[0];
    var page = String(pages) === '26' ? '26' : '58';
    if (reason.id === 'urgent') return { label: '긴급여권(비전자 · 1년 이내)', issueFee: 50000, fund: 0, total: 50000, note: '친족 사망·위독 증빙 시 17,000원' };
    if (reason.id === 'travel') return { label: '여행증명서(1회 · 긴급)', issueFee: 25000, fund: 0, total: 25000, note: '해외 공관·공항에서 발급' };
    if (reason.id === 'remain') return { label: '남은 유효기간 부여 재발급 (26면)', issueFee: 27000, fund: 0, total: 27000, note: '기존 여권의 남은 유효기간만 부여' };
    if (age >= 18) {
      if (page === '26') return { label: '10년 복수여권 · 26면', issueFee: 37000, fund: 12000, total: 49000, note: '만 18세 이상은 유효기간 10년으로 발급(기간 선택 불가)' };
      return { label: '10년 복수여권 · 58면', issueFee: 40000, fund: 12000, total: 52000, note: '만 18세 이상은 유효기간 10년으로 발급(기간 선택 불가)' };
    }
    if (age < 8) {
      if (page === '26') return { label: '5년 복수여권(만 8세 미만) · 26면', issueFee: 32000, fund: 0, total: 32000, note: '국제교류기여금 없음' };
      return { label: '5년 복수여권(만 8세 미만) · 58면', issueFee: 35000, fund: 0, total: 35000, note: '국제교류기여금 없음' };
    }
    if (page === '26') return { label: '5년 복수여권(만 8세 이상) · 26면', issueFee: 32000, fund: 9000, total: 41000, note: '만 18세 미만은 유효기간 5년' };
    return { label: '5년 복수여권(만 8세 이상) · 58면', issueFee: 35000, fund: 9000, total: 44000, note: '만 18세 미만은 유효기간 5년' };
  }

  /* 온라인 재발급 가능 여부 판정 */
  function onlineCheck(age, reasonId, wayId, history) {
    var reason = reasonById(reasonId) || REASONS[0];
    if (!reason.online) {
      var why = '최초 발급은 시·군·구청 등 접수기관 방문만 가능';
      if (reason.id === 'lost') why = '분실·훼손 재발급은 방문 신청만 가능';
      else if (reason.id === 'change') why = '수록정보 변경 재발급은 방문 신청만 가능';
      else if (reason.id === 'urgent' || reason.id === 'travel') why = '긴급여권·여행증명서는 기관 방문 접수';
      return { ok: false, text: '온라인 재발급 불가 — 방문 신청', detail: why };
    }
    if (history !== 'yes') return { ok: false, text: '온라인 재발급 불가 — 전자여권 발급 이력 없음', detail: '2008-08-25 전자여권 시행 이후 발급 이력이 있어야 정부24·KB스타뱅킹 온라인 신청이 가능' };
    var text = '온라인 재발급 가능';
    var detail = '정부24·KB스타뱅킹 앱(18세 미만 KB스타뱅킹은 준비 중 → 정부24) · 해외 거주는 재외동포365민원포털';
    if (wayId === 'online' && age < 18) detail += ' · 18세 미만은 정부24로 신청';
    return { ok: true, text: text, detail: detail };
  }

  function docsFor(age, reasonId) {
    var docs = ['신분증', '여권용 사진 1매(6개월 이내 촬영 · AI 편집·필터 보정 불가)'];
    var reason = reasonById(reasonId) || REASONS[0];
    if (reason.id === 'new') docs.push('여권발급신청서(접수처 작성)');
    if (reason.id === 'expire' || reason.id === 'early' || reason.id === 'remain' || reason.id === 'change') docs.push('유효기간이 남은 기존 여권(재발급 시 반납)');
    if (reason.id === 'lost') docs.push('분실 사유서(접수처 안내) · 기존 여권은 발견 시 반납');
    if (reason.id === 'change') docs.push('변경 사유 증빙(개명 등) · 로마자성명 변경 신청서');
    if (reason.id === 'urgent') docs.push('긴급여권 발급신청 사유서 · 항공권 등 출국 증빙');
    if (age < 18) {
      docs.push('법정대리인 동의서');
      docs.push('인감증명서·본인서명사실확인서 중 1(미성년자 본인 신청·2촌 이내 친족 신청·법정대리인 미방문 시)');
      docs.push('위임장 + 위임인 신분증(2촌 이내 친족 신청 시)');
    }
    docs.push('가족관계·주민등록표 등은 행정정보 공동이용으로 확인 → 제출 생략 가능(미동의 시 제출)');
    return docs;
  }

  function invalidResult(msg) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '나이·접수일·출발일을 확인하세요',
      desc: '만 나이 0~120세, 접수 예정일과 출발일을 YYYY-MM-DD 형식으로 넣어 주세요.',
      numbers: [], rows: [], foot: ''
    };
  }

  /* ------------------------------------------------------------ 판정 로직 */
  function evaluate(input) {
    var raw = input || {};
    var age = Math.round(Number(raw.age));
    var reason = reasonById(raw.reasonId) || REASONS[0];
    var way = wayById(raw.wayId) || WAYS[0];
    var receive = receiveById(raw.receiveId) || RECEIVES[0];
    var history = raw.history === 'yes' ? 'yes' : 'no';
    var date = String(raw.date || '');
    var depart = String(raw.depart || '');
    if (!isFinite(age) || age < 0 || age > 120) return invalidResult('만 나이를 0~120 사이로 입력하세요');
    if (parseISO(date) === null) return invalidResult('접수 예정일을 YYYY-MM-DD 형식으로 입력하세요');
    if (date > RANGE_END) return invalidResult('2028년 이후 날짜는 공휴일이 반영되지 않아 계산할 수 없습니다');
    if (depart && parseISO(depart) === null) return invalidResult('출발일을 YYYY-MM-DD 형식으로 입력하세요');
    if (depart && diffDays(date, depart) < 0) return invalidResult('출발일이 접수일보다 빠릅니다 — 날짜를 바꿔 주세요');

    var fee = feeFor(age, raw.pages, reason.id);
    var online = onlineCheck(age, reason.id, way.id, history);

    /* 온라인 신청 가능 여부와 실제 선택 방법이 어긋나면 안내 */
    var wayNote = '';
    if (way.id === 'online' && !online.ok) wayNote = '선택한 방법(온라인)으로는 신청할 수 없습니다 — ' + online.detail;
    if (way.id === 'online' && receive.id === 'mail') receive = RECEIVES[0]; /* 온라인 신청은 방문 수령 필수 */

    /* 처리 일수 */
    var baseDays = BASE_DAYS;
    if (reason.kind === 'urgent' || reason.kind === 'travel') baseDays = URGENT_DAYS;
    if (way.id === 'abroad') baseDays = BASE_DAYS; /* 재외공관도 8일 기준으로 계산(공관별 상이) */

    var readyDate = nthBusinessDay(date, baseDays);
    var pickupDate = readyDate;
    var mailApplied = (receive.id === 'mail' && reason.kind !== 'urgent' && reason.kind !== 'travel' && way.id !== 'online');
    if (mailApplied) pickupDate = nthBusinessDay(readyDate, MAIL_DAYS + 1); /* 발급 다음날부터 4영업일 추가 */

    var spare = depart ? diffDays(pickupDate, depart) : null;
    var hols = holidaysBetween(date, pickupDate);
    var seollalIn = false;
    for (var hi = 0; hi < hols.length; hi++) if (hols[hi].name.indexOf('설') >= 0) seollalIn = true;

    var status, tone, badge, headline, desc;
    if (way.id === 'online' && !online.ok) {
      status = 'noonline'; tone = 'need';
      badge = '온라인 신청 불가 — 방문 접수로 바꾸세요';
      headline = online.text;
      desc = online.detail + '. 아래 일정은 방문 접수(8영업일) 기준으로 계산했습니다.';
    } else if (reason.kind === 'urgent' || reason.kind === 'travel') {
      status = 'urgent'; tone = 'warn';
      badge = (reason.kind === 'urgent' ? '긴급여권' : '여행증명서') + ' — 총 1일 처리';
      headline = fmtDate(pickupDate) + ' 수령 가능 — ' + fee.label + ' ' + fmtWon(fee.total);
      desc = '긴급여권(비전자 · 1년 이내)은 신청 당일~다음 영업일에 받을 수 있습니다. 인천공항 제2여객터미널 여권민원실은 365일 운영(09:00~18:00), 제1여객터미널은 토·일 정상 근무·법정공휴일 휴무입니다.';
    } else if (spare !== null && spare < 0) {
      status = 'late'; tone = 'need';
      badge = '출발일보다 ' + Math.abs(spare) + '일 늦음 — 지금 접수로는 어렵습니다';
      headline = '예상 수령일 ' + fmtDate(pickupDate) + ' · 출발일 ' + fmtDate(depart) + '보다 늦습니다';
      desc = '접수 예정일을 앞당기거나(오늘 접수) 긴급여권(1일 · 50,000원)을 검토하세요. 성수기·연휴 직전에는 지연될 수 있어 여유 7~10일을 두는 편이 안전합니다.';
    } else if (spare !== null && spare <= 3) {
      status = 'tight'; tone = 'warn';
      badge = '아슬아슬 — 출발 ' + spare + '일 전 수령';
      headline = '예상 수령일 ' + fmtDate(pickupDate) + ' · 출발까지 ' + spare + '일 여유';
      desc = '발급 지연·공휴일이 겹치면 출국에 늦을 수 있습니다. 더 일찍 접수하거나 긴급여권(1일)을 함께 고려하세요.';
    } else {
      status = 'ok'; tone = 'ok';
      badge = '출발 ' + spare + '일 전 수령 가능';
      headline = '예상 수령일 ' + fmtDate(pickupDate) + ' · 출발까지 ' + spare + '일 여유';
      desc = '접수 예정일 ' + fmtDate(date) + '부터 ' + (reason.kind === 'urgent' || reason.kind === 'travel' ? '1일' : '영업일 기준 8일') + ' 뒤에 발급됩니다. 온라인 신청은 방문 수령만 가능하고 수령 기관을 바꿀 수 없습니다.';
    }

    if (wayNote) desc += ' ' + wayNote;

    var numbers = [], rows = [];
    function pushNum(label, strong, em) { numbers.push({ label: label, strong: strong, em: em || '' }); }
    function pushRow(name, strongText, em) { rows.push({ name: name, strong: strongText, em: em || '' }); }

    pushNum('대상 여권', fee.label, (age >= 18 ? '만 18세 이상 · 유효기간 10년' : (age >= 8 ? '만 8세 이상~18세 미만 · 5년' : '만 8세 미만 · 5년')));
    pushNum('발급 수수료', fmtWon(fee.total), '발급수수료 ' + fmtWon(fee.issueFee) + (fee.fund ? ' + 국제교류기여금 ' + fmtWon(fee.fund) : ' · 국제교류기여금 없음'));
    pushNum('예상 수령일', fmtDate(pickupDate), '접수 ' + fmtDate(date) + ' · ' + (mailApplied ? '우편배송 +4영업일' : (reason.kind === 'urgent' || reason.kind === 'travel' ? '1일 처리' : '영업일 기준 8일')));
    if (spare !== null) pushNum('출발일 여유', spare >= 0 ? '출발 ' + spare + '일 전' : '출발 ' + Math.abs(spare) + '일 늦음', '출발 ' + fmtDate(depart));

    pushRow('수수료', fmtWon(fee.total), fee.note + (mailApplied ? ' · 우편배송 ' + fmtWon(MAIL_FEE) + ' 별도(카드만)' : ''));
    pushRow('온라인 재발급', online.text, online.detail);
    pushRow('국제교류기여금', fee.fund ? fmtWon(fee.fund) : '없음', '10년 복수 12,000원 · 5년(만 8세 이상) 9,000원 — 수수료에 포함');
    pushRow('온라인 결제 이용료', '발급 수수료의 1.32~3.63%', '정부24 등에서 카드·간편결제로 낼 때 별도');
    pushRow('우편배송', mailApplied ? '5,500원 · +4영업일' : (receive.id === 'mail' ? '이용 불가 — 온라인 재발급·긴급여권 제외' : '방문 수령 선택'), '개별우편배송서비스 · 카드만 · 근무일 3~4일(지역에 따라 10일 이상)');
    pushRow('접수 방법', way.label, '최초 발급·분실·훼손·정보 변경은 방문만 가능');
    pushRow('수령 지연 공휴일', hols.length ? hols.map(function (h) { return h.date.slice(5).replace('-', '/') + ' ' + h.name; }).join(' · ') : '없음', '주말·법정공휴일은 처리하지 않습니다');
    pushRow('준비 서류', docsFor(age, reason.id).slice(0, 3).join(' · '), docsFor(age, reason.id).slice(3).join(' · '));
    pushRow('유의사항', '발급일부터 6개월 이내 수령', '미수령 시 직권 폐기 · 수수료 환급 없음 · 기존 여권은 반납');

    var foot = '기준일 ' + UPDATED + ' · 외교부 여권안내(2026-03-01 수수료 개정)·정부24 여권 발급 처리기간(총 8일)을 정리한 참고값입니다. 지자체 안내는 4~10일(도서 지역은 더 걸릴 수 있음)로 달라 실제 발급일은 접수처·성수기 상황에 따라 다를 수 있습니다. 공휴일은 2027년 월력요항 기준이며 임시공휴일은 반영하지 않았습니다.';

    return {
      valid: true, status: status, tone: tone, badge: badge, headline: headline, desc: desc,
      age: age, reasonId: reason.id, wayId: way.id, receiveId: receive.id, history: history,
      date: date, depart: depart, fee: fee, online: online, wayNote: wayNote,
      baseDays: baseDays, readyDate: readyDate, pickupDate: pickupDate, mailApplied: mailApplied,
      spare: spare, holidays: hols, seollalIn: seollalIn,
      numbers: numbers, rows: rows, foot: foot
    };
  }

  /* ------------------------------------------------------------ 결과 HTML */
  function summaryText(r) {
    if (!r || !r.valid) return '에어픽 여권 발급 기간·수수료 계산기 — 날짜와 나이를 입력하세요.\nairpick-kr.github.io/passport-issuance.html';
    var reason = reasonById(r.reasonId), way = wayById(r.wayId);
    var lines = [];
    lines.push('[에어픽 여권 발급 기간·수수료 계산]');
    lines.push('- 입력: 만 ' + r.age + '세 · ' + (reason ? reason.label : '') + ' · ' + (way ? way.label : '') + ' · 접수 ' + r.date + ' · 출발 ' + (r.depart || '미정'));
    lines.push('- 판정: ' + r.badge);
    lines.push('- ' + r.headline);
    for (var i = 0; i < r.numbers.length; i++) lines.push('- ' + r.numbers[i].label + ': ' + r.numbers[i].strong + (r.numbers[i].em ? ' (' + r.numbers[i].em + ')' : ''));
    lines.push('airpick-kr.github.io/passport-issuance.html');
    return lines.join('\n');
  }

  function resultHTML(r) {
    if (!r) return '';
    var html = '<div class="pvi__top pvi__top--' + r.tone + '">';
    html += '<span class="pvi__badge pvi__badge--' + r.tone + '">' + esc(r.badge) + '</span>';
    html += '<p class="pvi__headline">' + esc(r.headline) + '</p>';
    html += '<p class="pvi__desc">' + esc(r.desc) + '</p>';
    if (r.numbers && r.numbers.length) {
      html += '<ul class="pvi__numbers">';
      for (var i = 0; i < r.numbers.length; i++) {
        var n = r.numbers[i];
        html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.rows && r.rows.length) {
      html += '<ul class="pvi__rows">';
      for (var j = 0; j < r.rows.length; j++) {
        var row = r.rows[j];
        html += '<li><span class="pvi__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.foot) html += '<p class="pvi__foot">' + esc(r.foot) + '</p>';
    html += '</div>';
    return html;
  }

  /* ================================================================ 화면 연결 */
  var uiState = {
    age: DEFAULTS.age, pages: DEFAULTS.pages, reasonId: DEFAULTS.reasonId, wayId: DEFAULTS.wayId,
    receiveId: DEFAULTS.receiveId, history: DEFAULTS.history, date: DEFAULTS.date, depart: DEFAULTS.depart
  };
  var lastResult = null;
  var presetApplied = false;

  function el(id) { return document.getElementById(id); }
  function setStatus(msg) { var node = el('pvi-copy-status'); if (node) node.textContent = msg || ''; }

  function syncDom() {
    if (el('pvi-age')) el('pvi-age').value = uiState.age;
    if (el('pvi-pages')) el('pvi-pages').value = uiState.pages;
    if (el('pvi-reason')) el('pvi-reason').value = uiState.reasonId;
    if (el('pvi-way')) el('pvi-way').value = uiState.wayId;
    if (el('pvi-receive')) el('pvi-receive').value = uiState.receiveId;
    if (el('pvi-history')) el('pvi-history').value = uiState.history;
    if (el('pvi-date')) el('pvi-date').value = uiState.date;
    if (el('pvi-depart')) el('pvi-depart').value = uiState.depart;
  }
  function readForm() {
    return {
      age: el('pvi-age') ? el('pvi-age').value : uiState.age,
      pages: el('pvi-pages') ? el('pvi-pages').value : uiState.pages,
      reasonId: el('pvi-reason') ? el('pvi-reason').value : uiState.reasonId,
      wayId: el('pvi-way') ? el('pvi-way').value : uiState.wayId,
      receiveId: el('pvi-receive') ? el('pvi-receive').value : uiState.receiveId,
      history: el('pvi-history') ? el('pvi-history').value : uiState.history,
      date: el('pvi-date') ? el('pvi-date').value : uiState.date,
      depart: el('pvi-depart') ? el('pvi-depart').value : uiState.depart
    };
  }
  function update() {
    var raw = readForm();
    for (var k in raw) if (Object.prototype.hasOwnProperty.call(raw, k)) uiState[k] = raw[k];
    var result = evaluate({
      age: uiState.age, pages: uiState.pages, reasonId: uiState.reasonId, wayId: uiState.wayId,
      receiveId: uiState.receiveId, history: uiState.history, date: uiState.date, depart: uiState.depart
    });
    lastResult = result;
    var box = el('pvi-result');
    if (box) box.innerHTML = resultHTML(result);
  }
  function applyPreset(p) {
    if (!p) return;
    uiState.age = p.age; uiState.pages = p.pages; uiState.reasonId = p.reasonId; uiState.wayId = p.wayId;
    uiState.receiveId = p.receiveId; uiState.history = p.history; uiState.date = p.date; uiState.depart = p.depart;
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
    function done(ok) { setStatus(ok ? '여권 발급 기간·수수료 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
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
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '에어픽 여권 발급 기간·수수료 계산', text: text }, done);
    else copySummary();
  }
  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('pvi-form')) return;
    syncDom();
    ['pvi-age', 'pvi-pages', 'pvi-reason', 'pvi-way', 'pvi-receive', 'pvi-history', 'pvi-date', 'pvi-depart'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });
    var presets = el('pvi-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-pvi-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-pvi-preset')));
      });
    }
    var form = el('pvi-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('pvi-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('pvi-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('pvi-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    if (!presetApplied) update();
  }

  g.AirPickPassportIssuance = {
    UPDATED: UPDATED,
    BASE_DAYS: BASE_DAYS,
    MAIL_FEE: MAIL_FEE,
    MAIL_DAYS: MAIL_DAYS,
    URGENT_DAYS: URGENT_DAYS,
    HOLIDAYS: HOLIDAYS,
    REASONS: REASONS,
    WAYS: WAYS,
    RECEIVES: RECEIVES,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    reasonById: reasonById,
    wayById: wayById,
    receiveById: receiveById,
    presetById: presetById,
    parseISO: parseISO,
    addDays: addDays,
    diffDays: diffDays,
    weekday: weekday,
    isHoliday: isHoliday,
    isBusinessDay: isBusinessDay,
    nthBusinessDay: nthBusinessDay,
    holidaysBetween: holidaysBetween,
    fmtDate: fmtDate,
    fmtWon: fmtWon,
    esc: esc,
    feeFor: feeFor,
    onlineCheck: onlineCheck,
    docsFor: docsFor,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.PassportIssuanceUI = {
    init: init, render: update, state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
