/* =========================================================================
   에어픽(AirPick) · 병역 미필 국외여행허가 체크·계산기 (MilitaryTravel)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickMilitaryTravel)과 화면 연결(MilitaryTravelUI)을 나눠 둡니다.
     상수·판정은 tests/military-travel.test.js 에서 검증합니다.
   · 공식 기준(2026-12-28 확인, 병무청 mma.go.kr · 국가법령정보센터 law.go.kr):
       - 병역법 제70조(국외여행의 허가 및 취소)
           ① 1. 25세 이상인 병역준비역, 보충역 또는 대체역으로서 소집되지 아니한 사람
             2. 승선근무예비역, 보충역 또는 대체복무요원으로 복무 중인 사람
           ③ 허가기간에 귀국하기 어려운 경우 기간만료 15일 전까지,
              25세가 되기 전에 출국한 사람은 25세가 되는 해의 1월 15일까지
              기간연장허가 또는 국외여행허가를 받아야 함
       - 병역법 제2조 제2항: "○○세부터"는 그 연령이 되는 해의 1월 1일부터,
         "○○세까지"는 그 연령이 되는 해의 12월 31일까지 (생일이 아니라 출생연도 기준).
         예) 2001년생 → 25세가 되는 해 2026-01-01부터 대상, 27세 상한 2028-12-31.
       - 병역법 시행령 제145조 제1항: 출국 예정일 2일 전까지 병무청장에게 제출.
         25세 전에 출국한 사람은 25세가 되는 해의 1월 15일까지.
       - 병무청 「단기여행」(별표 1 제1호 가목, 2026-05-03 시행):
           병역준비역·사회복무요원소집대상·대체복무요원소집대상 —
           27세를 초과하지 않는 범위(영 제124조 제1항 제4호로 28세까지 연기 가능한
           사람은 그 기간까지, 사회복무요원 소집업무규정 제17조 제1항 제5호 해당자는
           30세까지)에서 1) 1회에 1개월 이내(동일사유 기간연장허가 2회까지)
           2) 통틀어 2년 이내 3) 입영일이 결정된 경우에는 입영일 5일 전까지
           (기간연장 불가). 2026-05-02까지 신청분은 종전 기준(1회 6개월)을 적용.
         나목 — 사회복무요원, 대체복무요원, 예술·체육요원, 전문연구요원, 산업기능요원,
           공중보건의사 등, 특수병과 사관후보생 등: 1회 1개월 범위에서 소속기관장·
           업체장 추천기간 범위 내(입영일 결정 시 입영일 5일 전까지), 동일사유 연장 불가.
       - 병역법 제71조 제1항: 병역판정검사·현역병입영·소집 의무는 36세부터 면제되어
         전시근로역에 편입(기피 사실 등이 있는 사람은 38세부터).
       - 병역법 제94조: 허가 없이 출국·국외 체재 또는 정당한 사유 없이 허가기간에
         귀국하지 않으면 3년 이하의 징역(기피·감면 목적이면 1년 이상 5년 이하).
       - 병무청 안내: 온라인 단기 국외여행허가는 즉시 자동처리(복무 중·기간연장·
         허가 제한자는 제외), 처리기간 2일(기간연장 10일), 수수료 없음.
         단기국외여행은 허가시작일 기준 90일 이내 범위에서 신청 가능(2026-01-05 안내).
   · 날짜 계산은 UTC 달력 날짜 기준입니다. "1개월"은 출국일의 다음 달 같은 날의
     전일까지로 계산합니다(그 달에 같은 날이 없으면 말일의 전일 — 민법 제160조 방식).
     실제 허가기간은 병무청 허가서에 적힌 기간이 우선합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-28';
  var AGE_START = 25;
  var AGE_SHORT = 27;
  var AGE_EXC_GRAD = 28;
  var AGE_EXC_SOCIAL = 30;
  var AGE_EXEMPT = 36;
  var AGE_EXEMPT_LATE = 38;
  var SHORT_MONTHS = 1;
  var SHORT_EXT_MAX = 2;
  var SHORT_TOTAL_MONTHS = 24;
  var ARMY_DAYS_BEFORE = 5;
  var APPLY_DAYS_BEFORE = 2;
  var EXT_DAYS_BEFORE = 15;
  var JAN15_DAY = 15;
  var WINDOW_DAYS = 90;

  var STATUSES = [
    { id: 'ready', label: '병역준비역 (입영 전)', long: '병역준비역(병역판정검사·입영 대상)', short: '병역준비역', kind: 'short' },
    { id: 'supp', label: '보충역·대체역 (미소집)', long: '25세 이상 미소집 보충역·대체역', short: '보충역·대체역', kind: 'short' },
    { id: 'serving', label: '복무 중 (사회복무요원 등)', long: '사회복무요원·대체복무요원·전문/산업기능요원·승선근무예비역 등 복무 중', short: '복무 중', kind: 'serving' },
    { id: 'special', label: '특수병과 사관후보생 등', long: '특수병과 사관후보생·기본병과장교편입대상자(의무·법무·군종·수의사관후보생 등)', short: '특수병과 사관후보생 등', kind: 'serving' },
    { id: 'done', label: '군 복무 중·마침·면제', long: '군 복무 중·복무 마침(예비역)·면제·전시근로역', short: '복무 마침·면제', kind: 'none' }
  ];

  var CAPS = [
    { id: 'none', label: '해당 없음 (27세까지)', age: 27 },
    { id: 'grad', label: '28세까지 (박사과정 등)', age: 28 },
    { id: 'social', label: '30세까지 (소집업무 해당)', age: 30 }
  ];

  var FACTS = {
    ageStart: 25,
    ageShort: 27,
    ageExcGrad: 28,
    ageExcSocial: 30,
    ageExempt: 36,
    ageExemptLate: 38,
    shortMonths: 1,
    shortExtMax: 2,
    shortTotalMonths: 24,
    armyDaysBefore: 5,
    applyDaysBefore: 2,
    extDaysBefore: 15,
    jan15Day: 15,
    windowDays: 90,
    srcMma: 'https://www.mma.go.kr/minwon/contents.do?mc=usr0000186',
    srcMmaName: '병무청 — 허가 절차 안내(국외여행·국외체재)',
    srcShort: 'https://www.mma.go.kr/contents.do?mc=mma0000787',
    srcShortName: '병무청 — 단기여행 허가 기준(별표 1 제1호)',
    srcLaw70: 'https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1033557539',
    srcLaw70Name: '병역법 제70조(국외여행의 허가 및 취소)',
    srcLaw145: 'https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1028465457',
    srcLaw145Name: '병역법 시행령 제145조(국외여행허가 등)'
  };

  var DEFAULTS = { birth: '2001', status: 'ready', cap: 'none', depart: '2027-02-05', ret: '2027-02-12', army: '' };

  var PRESETS = [
    { id: 'ok', label: '정석 · 2001년생 · 2/5~2/12', birth: '2001', status: 'ready', cap: 'none', depart: '2027-02-05', ret: '2027-02-12', army: '' },
    { id: 'young', label: '24세 이하 · 2004년생 · 1/10~1/15', birth: '2004', status: 'ready', cap: 'none', depart: '2027-01-10', ret: '2027-01-15', army: '' },
    { id: 'cross', label: '25세 전 출국 · 계속 체재 (2002년생)', birth: '2002', status: 'ready', cap: 'none', depart: '2026-12-20', ret: '2027-01-10', army: '' },
    { id: 'over', label: '1회 1개월 초과 · 3/20 귀국', birth: '2001', status: 'ready', cap: 'none', depart: '2027-02-05', ret: '2027-03-20', army: '' },
    { id: 'army', label: '입영일 5일 전 초과 · 입영 3/16', birth: '2001', status: 'ready', cap: 'none', depart: '2027-02-20', ret: '2027-03-14', army: '2027-03-16' },
    { id: 'cap', label: '27세 상한 초과 · 1999년생', birth: '1999', status: 'ready', cap: 'none', depart: '2027-02-05', ret: '2027-02-12', army: '' }
  ];

  /* ------------------------------------------------------------ 날짜·숫자 유틸 */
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
  function utc(y, m, d) { return Date.UTC(y, m, d); }   /* m: 0-based month */
  function addDays(t, n) { return t + n * 86400000; }
  function diffDays(a, b) { return Math.round((b - a) / 86400000); }
  /* 출국일의 다음 달 같은 날의 전일(그 달에 같은 날이 없으면 말일의 전일) */
  function addMonthsMinusDay(t, months) {
    var d = new Date(t);
    var y = d.getUTCFullYear(), mon = d.getUTCMonth() + months, day = d.getUTCDate();
    var last = new Date(Date.UTC(y, mon + 1, 0)).getUTCDate();
    var clamped = Math.min(day, last);
    return Date.UTC(y, mon, clamped) - 86400000;
  }
  function dday(target, today) {
    var n = diffDays(today, target);
    if (n > 0) return 'D-' + n;
    if (n === 0) return 'D-DAY';
    return 'D+' + (-n) + ' 지남';
  }
  function localToday() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function statusById(id) {
    var s = String(id || '').toLowerCase();
    for (var i = 0; i < STATUSES.length; i++) if (STATUSES[i].id === s) return STATUSES[i];
    return null;
  }
  function capById(id) {
    var s = String(id || '').toLowerCase();
    for (var i = 0; i < CAPS.length; i++) if (CAPS[i].id === s) return CAPS[i];
    return null;
  }
  function fmtLabelOfStatus(id) { var s = statusById(id); return s ? s.label : ''; }

  /* -------------------------------------------------------------- 계산 */
  function invalidResult(msg, errors) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '입력값을 확인하세요',
      desc: '출생연도(4자리), 병역 상태, 출국·귀국 날짜(YYYY-MM-DD)를 확인하세요. 입영일은 정해지지 않았으면 비워 두세요.',
      errors: errors || [], numbers: [], rows: [], checks: [], branch: 'invalid'
    };
  }

  function evaluate(input) {
    var raw = input || {};

    /* ---------- 입력 검사 ---------- */
    var birth = Number(trim(raw.birth));
    if (!trim(raw.birth) || !/^\d{4}$/.test(trim(raw.birth))) return invalidResult('출생연도를 4자리 숫자로 입력하세요');
    if (birth < 1950 || birth > 2015) return invalidResult('출생연도는 1950~2015년 사이로 입력하세요');

    var st = statusById(raw.status === undefined ? 'ready' : raw.status);
    if (!st) return invalidResult('병역 상태를 목록에서 선택하세요');
    var cap = capById(raw.cap === undefined || trim(raw.cap) === '' ? 'none' : raw.cap);
    if (!cap) return invalidResult('27세 상한 예외를 목록에서 선택하세요');

    var dDep = parseDate(raw.depart);
    if (dDep === null) return invalidResult('출국 예정일을 YYYY-MM-DD 형식으로 입력하세요');
    var dRet = parseDate(raw.ret);
    if (dRet === null) return invalidResult('귀국 예정일을 YYYY-MM-DD 형식으로 입력하세요');
    if (dRet < dDep) return invalidResult('귀국 예정일이 출국 예정일보다 이전입니다');
    var dDepY = new Date(dDep).getUTCFullYear(), dRetY = new Date(dRet).getUTCFullYear();
    if (dDepY < 2000 || dDepY > 2100 || dRetY > 2100) return invalidResult('날짜는 2000~2100년 사이로 입력하세요');

    var dArmy = null;
    if (trim(raw.army) !== '') {
      dArmy = parseDate(raw.army);
      if (dArmy === null) return invalidResult('입영일은 YYYY-MM-DD 형식으로 입력하거나 비워 두세요');
    }
    var dToday = parseDate(raw.today === undefined || trim(raw.today) === '' ? UPDATED : raw.today);
    if (dToday === null) return invalidResult('기준일(오늘)을 YYYY-MM-DD 형식으로 입력하세요');

    /* ---------- 기준 날짜 ---------- */
    var t25 = utc(birth + AGE_START, 0, 1);
    var t25Jan15 = utc(birth + AGE_START, 0, JAN15_DAY);
    var t27End = utc(birth + AGE_SHORT, 11, 31);
    var t36 = utc(birth + AGE_EXEMPT, 0, 1);

    var ageDep = dDepY - birth;
    var tripDays = diffDays(dDep, dRet) + 1;
    var limit1m = addMonthsMinusDay(dDep, SHORT_MONTHS);
    var applyBy = addDays(dDep, -APPLY_DAYS_BEFORE);
    var armyLimit = dArmy !== null ? addDays(dArmy, -ARMY_DAYS_BEFORE) : null;

    var stShort = st.short, stLong = st.long;
    var fails = [], warns = [];
    function fail(text) { fails.push(text); }
    function warn(text) { warns.push(text); }

    var numbers = [], rows = [], checks = [];
    function pushRow(name, strong, em) { rows.push({ name: name, strong: strong, em: em || '' }); }
    function pushNum(label, strong, em) { numbers.push({ label: label, strong: strong, em: em || '' }); }
    function pushCheck(item, standard, mine, verdict, label) {
      checks.push({ item: item, standard: standard, mine: mine, verdict: verdict, label: label });
    }

    var status, tone, badge, headline, desc, branch;
    desc = '병무청 「허가 절차 안내」·「단기여행」 표와 병역법 제70조·제71조·제94조, 시행령 제145조(2026-12-28 확인)를 기준으로 판정했습니다. 실제 허가 여부와 기간은 관할 지방병무청의 결정과 허가서가 우선합니다.';

    var commonFoot = '기준일 ' + UPDATED + ' · 병무청 허가 절차 안내·단기여행 표, 병역법 제70조·제71조·제94조, 시행령 제145조 기준. 이 계산기는 참고용이며 실제 허가 기간·여부는 관할 지방병무청 결정과 허가서가 우선합니다.';

    var serveLike = (st.kind === 'serving');

    /* ================================================================ 분기 */
    if (st.kind === 'none') {
      /* ---------- 허가 대상 아님: 군 복무 중·복무 마침·면제 ---------- */
      branch = 'done'; status = 'info'; tone = 'info';
      badge = '국외여행허가 대상 아님 — 병역 상태';
      headline = '「' + stLong + '」은 병역법 제70조 국외여행허가 대상(25세 이상 병역준비역, 25세 이상 미소집 보충역·대체역, 복무 중인 사람)에 해당하지 않습니다. 군 복무 중이면 소속 부대의 국외여행 절차를 따르세요.';
      pushNum('허가 대상', '대상 아님', stShort + ' — 병역법 제70조 대상 아님');
      pushNum('병역 상태', stShort, '군 복무·복무 마침·면제는 국외여행허가 대상 아님');
      pushNum('25세 기준일', ymd(t25), '25세가 되는 해 1월 1일 — 생일 무관');
      pushNum('36세 면제', ymd(t36), '36세가 되는 해 1월 1일 — 입영 의무 면제');
      pushRow('허가 대상 판정', '대상 아님 — ' + stShort, '병역법 제70조 — 25세 이상 병역준비역, 미소집 보충역·대체역, 복무 중인 사람만 해당');
      pushRow('병역 상태', stLong, '군 복무 중이면 소속 부대 절차 · 예비역·면제·전시근로역은 국외여행허가 해당 없음');
      pushRow('신청 기한', '해당 없음', '국외여행허가 신청 대상이 아닙니다');
      pushRow('1회 1개월', '해당 없음', '단기 국외여행 1회 1개월 기준은 허가 대상에게 적용');
      pushRow('연령 기준', '출국일 기준 ' + ageDep + '세', '병역법 제2조 제2항 — ○○세부터는 그 연령이 되는 해 1월 1일부터');
      pushRow('처리·수수료', '해당 없음', '허가 신청 대상이 아니면 수수료·처리기간 없음');
      pushRow('주의', '예비역도 40세까지 예비군 편성 대상', '예비군 훈련 등 병역 의무는 남아 있습니다 — 해외 체류 시 국외여행 신고·연기 제도를 확인하세요');
      pushCheck('허가 대상', '25세 이상 36세 미만', stShort, 'info', '해당 없음');
      pushCheck('1회 1개월 이내', '1개월 이내 (단기)', '—', 'info', '해당 없음');
      pushCheck('27세 상한', '27세까지', '—', 'info', '해당 없음');
      pushCheck('입영일 5일 전', '입영일 5일 전까지', '—', 'info', '해당 없음');
      pushCheck('신청 기한', '출국 2일 전까지', '—', 'info', '해당 없음');
      pushCheck('25세 전 출국 계속 체재', '25세 되는 해 1월 15일까지', '—', 'info', '해당 없음');
      pushCheck('36세 면제', '36세부터 입영 의무 면제', '—', 'info', '해당 없음');
    } else if (serveLike) {
      /* ---------- 복무 중·특수병과: 나이와 관계없이 허가 대상 ---------- */
      branch = 'serving'; status = 'ok'; tone = 'ok';
      if (dRet > limit1m) fail('여행 기간 ' + tripDays + '일(귀국 ' + ymd(dRet) + ') — 1회 1개월 한도(' + ymd(limit1m) + '까지)를 ' + diffDays(limit1m, dRet) + '일 초과');
      if (dArmy !== null) {
        if (dDep > armyLimit) fail('출국일 ' + ymd(dDep) + ' — 입영일 5일 전(' + ymd(armyLimit) + ') 이후에는 출국할 수 없습니다');
        else if (dRet > armyLimit) fail('귀국일 ' + ymd(dRet) + ' — 입영일 5일 전(' + ymd(armyLimit) + ')을 ' + diffDays(armyLimit, dRet) + '일 초과 (기간연장 불가)');
      }
      if (dToday > applyBy) {
        if (dToday > dDep) fail('출국일(' + ymd(dDep) + ')이 이미 지났습니다 — 날짜를 확인하세요');
        else fail('신청 기한(출국 2일 전 ' + ymd(applyBy) + ')이 지났습니다 — 오늘 신청해도 출국 ' + diffDays(dToday, dDep) + '일 전입니다');
      }
      /* 복무 중·특수병과는 소속기관장 추천기간 내 1회 1개월만 허가 */
      warn('복무 중·특수병과는 소속기관장(업체장) 추천기간 내 1회 1개월만 허가 — 동일 사유 기간연장 불가');
      if (diffDays(dToday, dDep) > WINDOW_DAYS) warn('출국일까지 ' + diffDays(dToday, dDep) + '일 남음 — 단기국외여행은 허가시작일 기준 90일 이내(' + ymd(addDays(dDep, -WINDOW_DAYS)) + '부터) 신청할 수 있습니다');

      var svCapRow = (st.id === 'special')
        ? '특수병과 사관후보생·기본병과장교편입대상자 — 소속기관장 추천기간 내 1회 1개월(동일사유 연장 불가)'
        : '사회복무요원·대체복무요원·예술·체육요원·전문연구요원·산업기능요원·승선근무예비역 등 복무 중 — 소속기관장(업체장) 추천기간 내 1회 1개월(동일사유 연장 불가)';

      if (fails.length) {
        status = 'need'; tone = 'need';
        badge = '국외여행허가 대상 — 조정 필요 ' + fails.length + '가지';
        headline = fails[0] + (fails.length > 1 ? ' 외 ' + (fails.length - 1) + '가지 — 아래 판정표에서 조정할 항목을 확인하세요.' : ' — 아래 판정표를 확인하세요.');
      } else if (warns.length) {
        status = 'warn'; tone = 'warn';
        badge = '국외여행허가 대상 — 확인할 항목 ' + warns.length + '가지';
        headline = '허가 대상(복무 중·특수병과)입니다. ' + warns[0] + (warns.length > 1 ? ' 외 ' + (warns.length - 1) + '가지' : '') + '.';
      } else {
        status = 'ok'; tone = 'ok';
        badge = '국외여행허가 대상 — 단기 1개월 이내 신청 가능';
        headline = '출국 ' + ymd(dDep) + ' ~ 귀국 ' + ymd(dRet) + '(' + tripDays + '일) — 허가 대상입니다. 출국 2일 전(' + ymd(applyBy) + ')까지 신청하세요.';
      }

      pushNum('허가 대상', '대상 — 신청 필요', stShort + ' · 나이 무관 허가 대상');
      pushNum('신청 마감', ymd(applyBy), '출국 2일 전까지 · ' + dday(applyBy, dToday));
      pushNum('추천기간', '소속기관장 추천기간 내', '1회 1개월 범위 · 동일사유 연장 불가');
      pushNum('1회 허가 한도', ymd(limit1m), '출국일부터 1개월 · 여행 ' + tripDays + '일');

      pushRow('허가 대상 판정', '국외여행허가 대상 — ' + stShort, st.id === 'special' ? '병무청 허가 대상 — 특수병과 사관후보생·기본병과장교편입대상자' : '병역법 제70조 제1항 제2호 — 승선근무예비역, 보충역 또는 대체복무요원으로 복무 중인 사람(나이 제한 없음)');
      pushRow('허가기간 기준', svCapRow, '별표 1 제1호 나목 — 1회 1개월 범위, 추천기간 범위 내, 동일사유 기간연장 불가');
      pushRow('1회 1개월 판정', (dRet > limit1m ? '1개월 초과 (' + tripDays + '일 — ' + diffDays(limit1m, dRet) + '일 초과)' : '1개월 이내 (여행 ' + tripDays + '일)'), '출국일부터 1개월(' + ymd(limit1m) + '까지) · 동일사유 연장 불가');
      pushRow('입영일 5일 전', dArmy === null ? '해당 없음 (입영일 미정)' : ((dRet > armyLimit || dDep > armyLimit) ? '입영일 5일 전 초과 (' + ymd(armyLimit) + '까지)' : '입영일 ' + ymd(dArmy) + ' → ' + ymd(armyLimit) + '까지'), '입영일이 결정되면 입영일 5일 전까지 귀국 · 기간연장 불가');
      pushRow('신청 기한', ymd(applyBy) + '까지 (' + dday(applyBy, dToday) + ')', '출국 예정일 2일 전까지 — 병역법 시행령 제145조 제1항');
      pushRow('신청 방법', '병무청 누리집·모바일 앱 또는 관할 지방병무청 민원실', '사회복무요원·예술·체육요원·대체복무요원·전문연구요원·산업기능요원은 병적 관할 지방병무청 민원실(긴급 시 인천공항 병무민원센터)');
      pushRow('처리기간·수수료', '수수료 없음 · 처리 2일 (복무 중은 자동처리 제외)', '온라인 단기 허가 즉시 자동처리는 복무 중·기간연장·허가 제한자를 제외');
      pushRow('허가 제한·위반 제재', '기피·허가 위반 이력은 허가 제한 · 위반 시 3년 이하 징역', '병역법 제94조 — 기피 목적 1년 이상 5년 이하 · 여권 효력 상실·출국금지·취업 제한');

      pushCheck('허가 대상', '복무 중 — 나이 무관', stShort, 'ok', '대상');
      pushCheck('1회 1개월 이내', '1개월 이내', '여행 ' + tripDays + '일 (한도 ' + ymd(limit1m) + ')', dRet > limit1m ? 'need' : 'ok', dRet > limit1m ? '초과' : '적합');
      pushCheck('추천기간', '소속기관장 추천기간 내', '복무 중', 'info', '해당 없음');
      pushCheck('입영일 5일 전', '입영일 5일 전까지', dArmy === null ? '입영일 미정' : ('입영 ' + ymd(dArmy) + ' · ' + ymd(armyLimit) + '까지'), dArmy === null ? 'info' : ((dRet > armyLimit || dDep > armyLimit) ? 'need' : 'ok'), dArmy === null ? '해당 없음' : ((dRet > armyLimit || dDep > armyLimit) ? '초과' : '적합'));
      pushCheck('신청 기한', '출국 2일 전까지', '마감 ' + ymd(applyBy) + ' · ' + dday(applyBy, dToday), dToday > applyBy ? 'need' : 'ok', dToday > applyBy ? '기한 지남' : '신청 가능');
      pushCheck('25세 전 출국 계속 체재', '25세 되는 해 1월 15일까지', '해당 없음', 'info', '해당 없음');
      pushCheck('36세 면제', '36세부터 입영 의무 면제', '해당 없음 (복무 중)', 'info', '해당 없음');
    } else if (dDep < t25) {
      if (dRet >= t25) {
        /* ---------- 25세 전 출국 · 25세 이후 계속 체재 ---------- */
        branch = 'cross'; status = 'warn'; tone = 'warn';
        var capC = cap.age;
        var capEndC = utc(birth + capC, 11, 31);
        var limitFrom25 = addMonthsMinusDay(t25, SHORT_MONTHS);
        if (dToday > t25Jan15) fail('25세가 되는 해 1월 15일(' + ymd(t25Jan15) + ')이 지났습니다 — 허가 없이 25세 이후에도 국외에 체재하면 국외여행허가 의무 위반입니다');
        if (dArmy !== null) {
          if (dDep > armyLimit) fail('출국일 ' + ymd(dDep) + ' — 입영일 5일 전(' + ymd(armyLimit) + ') 이후에는 출국할 수 없습니다');
          else if (dRet > armyLimit) fail('귀국일 ' + ymd(dRet) + ' — 입영일 5일 전(' + ymd(armyLimit) + ')을 ' + diffDays(armyLimit, dRet) + '일 초과 (기간연장 불가)');
        }
        if (dRet > capEndC) fail('귀국일 ' + ymd(dRet) + ' — ' + capC + '세 상한(' + ymd(capEndC) + ')을 ' + diffDays(capEndC, dRet) + '일 초과');
        warn('허가기간은 25세가 되는 해의 1월 1일(' + ymd(t25) + ')부터 시작하며 목적별 허가기간(단기 1개월 등) 범위를 넘을 수 없습니다');
        if (dRet > limitFrom25) warn('귀국일이 25세가 되는 해 1월 1일부터 1개월(' + ymd(limitFrom25) + '까지)을 넘습니다 — 단기여행은 1개월 이내, 그 이상은 유학·연수 등 목적별 허가를 확인하세요');
        if (fails.length) {
          status = 'need'; tone = 'need';
          badge = '25세 전 출국 · 계속 체재 — 기한 지남 ' + fails.length + '가지';
          headline = fails[0] + (fails.length > 1 ? ' 외 ' + (fails.length - 1) + '가지 — 아래 판정표를 확인하세요.' : ' — 아래 판정표를 확인하세요.');
        } else {
          badge = '25세 전 출국 · 계속 체재 — 1월 15일까지 허가 신청';
          headline = '25세가 되기 전(' + ageDep + '세)에 출국해 25세가 되는 해(' + (birth + AGE_START) + ') 이후에도 계속 국외에 체재합니다. ' + ymd(t25Jan15) + '까지 국외여행(기간연장)허가를 받아야 하고, 허가기간은 ' + ymd(t25) + '부터 시작합니다.';
        }

        pushNum('허가 대상', '대상 — 25세 이후 계속 체재', '25세 전 출국자 · ' + stShort);
        pushNum('신청 마감', ymd(t25Jan15), '25세가 되는 해 1월 15일 · ' + dday(t25Jan15, dToday));
        pushNum('허가기간 시작', ymd(t25), '25세가 되는 해 1월 1일부터');
        pushNum('1회 단기 한도', ymd(limitFrom25), '시작일부터 1개월 · 여행 ' + tripDays + '일');

        pushRow('허가 대상 판정', '대상 — 25세 전 출국 · 계속 체재', '병역법 제70조 제3항 — 25세가 되기 전에 출국한 사람은 25세가 되는 해 1월 15일까지 허가(기간연장허가) 필요');
        pushRow('신청 기한', ymd(t25Jan15) + '까지 (' + dday(t25Jan15, dToday) + ')', '병역법 시행령 제145조 제1항 — 25세가 되기 전에 출국한 사람은 25세가 되는 해 1월 15일까지');
        pushRow('허가기간 시작', ymd(t25), '25세가 되는 해 1월 1일부터 시작 — 24세부터 미리 허가 가능(업무처리 규정 제7조 제5항)');
        pushRow('허가기간 범위', '목적별 허가기간 이내 (단기 1개월 등)', '별표 1·별표 3 범위를 넘을 수 없음 — 25세가 되는 해 1월 1일부터 단기 1개월이면 ' + ymd(limitFrom25) + '까지');
        pushRow('1회 1개월 판정', dRet > limitFrom25 ? '1개월 초과 — 목적별 허가 확인' : '1개월 이내', '단기 국외여행 1회 1개월 — 2026-05-03 시행, 동일사유 연장 2회까지, 통틀어 2년 이내');
        pushRow('27세 상한', dRet > capEndC ? '상한 초과' : '상한 이내 (' + ymd(capEndC) + '까지)', capC + '세가 되는 해 12월 31일까지 — 28세(박사과정 등)·30세 예외 별도');
        pushRow('입영일 5일 전', dArmy === null ? '해당 없음 (입영일 미정)' : ((dRet > armyLimit || dDep > armyLimit) ? '입영일 5일 전 초과 (' + ymd(armyLimit) + '까지)' : '입영일 ' + ymd(dArmy) + ' → ' + ymd(armyLimit) + '까지'), '입영일이 결정되면 입영일 5일 전까지 귀국 · 기간연장 불가');
        pushRow('처리·신청', '처리 10일 · 재외공관 또는 지방병무청', '국외취업·국외이주 외 사유는 재외공관을 거치지 않고 병무청장에게 직접 제출 가능 · 수수료 없음');
        pushRow('위반 제재', '허가 없이 25세 이후 체재 시 3년 이하 징역', '병역법 제94조 — 기피 목적 1년 이상 5년 이하 · 여권 효력 상실·출국금지·취업 제한');

        pushCheck('허가 대상', '25세 전 출국 · 계속 체재', ageDep + '세 출국 → 25세 이후 체재', 'ok', '대상');
        pushCheck('1회 1개월 이내', '시작일부터 1개월', '여행 ' + tripDays + '일 (한도 ' + ymd(limitFrom25) + ')', dRet > limitFrom25 ? 'warn' : 'ok', dRet > limitFrom25 ? '목적별 확인' : '적합');
        pushCheck('27세 상한', capC + '세까지 (' + ymd(capEndC) + ')', ymd(dRet) + ' 귀국', dRet > capEndC ? 'need' : 'ok', dRet > capEndC ? '초과' : '적합');
        pushCheck('입영일 5일 전', '입영일 5일 전까지', dArmy === null ? '입영일 미정' : ('입영 ' + ymd(dArmy) + ' · ' + ymd(armyLimit) + '까지'), dArmy === null ? 'info' : ((dRet > armyLimit || dDep > armyLimit) ? 'need' : 'ok'), dArmy === null ? '해당 없음' : ((dRet > armyLimit || dDep > armyLimit) ? '초과' : '적합'));
        pushCheck('신청 기한', '25세 되는 해 1월 15일까지', '마감 ' + ymd(t25Jan15) + ' · ' + dday(t25Jan15, dToday), dToday > t25Jan15 ? 'need' : 'ok', dToday > t25Jan15 ? '기한 지남' : '신청 가능');
        pushCheck('25세 전 출국 계속 체재', '25세 되는 해 1월 15일까지', '해당 — ' + ymd(t25Jan15) + '까지', 'ok', '해당');
        pushCheck('36세 면제', '36세부터 입영 의무 면제', '해당 없음 (' + ageDep + '세)', 'info', '해당 없음');
      } else {
        /* ---------- 25세 미만 — 허가 없이 출국 가능 ---------- */
        branch = 'under25'; status = 'info'; tone = 'info';
        badge = '국외여행허가 대상 아님 — 25세 미만';
        headline = '출국일 ' + ymd(dDep) + ' 기준 25세 미만(연령 ' + ageDep + '세)입니다. 25세가 되기 전에 출국해 25세가 되는 해(' + (birth + AGE_START) + ') 이전에 귀국하면 국외여행허가 없이 출국할 수 있습니다.';
        warn('25세가 되는 해(' + (birth + AGE_START) + ') 1월 1일(' + ymd(t25) + ') 이후에도 국외에 계속 체재하면 25세가 되는 해 1월 15일(' + ymd(t25Jan15) + ')까지 국외여행허가를 받아야 합니다');
        warn('병역판정검사·입영 기피 등 제한 사유가 있으면 25세 미만도 국외여행이 제한될 수 있습니다(병역법 제70조 제2항)');

        pushNum('허가 대상', '대상 아님 — 25세 미만', '24세 이하 · 허가 없이 출국 가능');
        pushNum('25세 기준일', ymd(t25), '이날부터 25세 — 생일과 무관');
        pushNum('27세 상한', ymd(t27End), '27세가 되는 해 12월 31일');
        pushNum('36세 면제', ymd(t36), '36세가 되는 해 1월 1일 — 입영 의무 면제');

        pushRow('허가 대상 판정', '대상 아님 (25세 미만)', '병역법 제70조 — 25세 이상 병역준비역·미소집 보충역·대체역이 대상 · 25세 미만은 허가 없이 출국 가능');
        pushRow('연령 기준', '출국일 기준 ' + ageDep + '세', '출생연도 ' + birth + '년 · 25세가 되는 해 ' + (birth + AGE_START) + '년 1월 1일(' + ymd(t25) + ')부터 허가 대상');
        pushRow('25세 계속 체재', '해당 없음 (25세 전 귀국)', '25세가 되는 해 1월 1일 이후에도 국외에 체재하면 25세가 되는 해 1월 15일(' + ymd(t25Jan15) + ')까지 허가 필요');
        pushRow('신청 기한', '해당 없음', '허가 없이 출국 가능 — 여권 유효기간이 출국·귀국일보다 길어야 합니다');
        pushRow('1회 1개월', '해당 없음', '단기 국외여행 1회 1개월 기준은 허가 대상에게 적용');
        pushRow('신청 방법', '해당 없음', '출국 시 병역관계 서류를 요구받을 수 있으니 여권을 챙기세요');
        pushRow('처리기간·수수료', '해당 없음', '허가 신청 대상이 아닙니다');
        pushRow('주의', '병역판정검사·입영 기피 시 25세 미만도 출국 제한 가능', '병역법 제70조 제2항 — 가족의 사망 등 부득이한 사유는 예외');

        pushCheck('허가 대상', '25세 이상 36세 미만', ageDep + '세 (25세 미만)', 'info', '해당 없음');
        pushCheck('1회 1개월 이내', '1개월 이내 (단기)', '—', 'info', '해당 없음');
        pushCheck('27세 상한', '27세까지', '—', 'info', '해당 없음');
        pushCheck('입영일 5일 전', '입영일 5일 전까지', '—', 'info', '해당 없음');
        pushCheck('신청 기한', '출국 2일 전까지', '—', 'info', '해당 없음');
        pushCheck('25세 전 출국 계속 체재', '25세 되는 해 1월 15일까지', '해당 없음 (25세 전 귀국)', 'info', '해당 없음');
        pushCheck('36세 면제', '36세부터 입영 의무 면제', '—', 'info', '해당 없음');
      }
    } else if (dDep >= t36) {
      /* ---------- 36세 이상 — 입영 의무 면제·전시근로역 ---------- */
      branch = 'over36'; status = 'info'; tone = 'info';
      badge = '국외여행허가 대상 아님 — 36세 이상';
      headline = '출국일 ' + ymd(dDep) + ' 기준 36세 이상(연령 ' + ageDep + '세)입니다. 병역법 제71조에 따라 병역판정검사·입영·소집 의무가 36세부터 면제되고 전시근로역에 편입되어 국외여행허가 대상에서 빠집니다.';
      warn('병역판정검사·입영 기피 사실 등이 있으면 38세부터 면제됩니다 — 허가 제한·의무가 남을 수 있습니다');

      pushNum('허가 대상', '대상 아님 — 36세 이상', '입영 의무 면제 · 전시근로역 편입');
      pushNum('25세 기준일', ymd(t25), '지남 (25세가 되는 해 1월 1일)');
      pushNum('36세 면제', ymd(t36), '36세가 되는 해 1월 1일 — 면제');
      pushNum('27세 상한', ymd(t27End), '지남 (27세가 되는 해 12월 31일)');

      pushRow('허가 대상 판정', '대상 아님 (36세 이상)', '병역법 제71조 제1항 — 병역판정검사·현역병입영·소집 의무는 36세부터 면제, 전시근로역 편입');
      pushRow('연령 기준', '출국일 기준 ' + ageDep + '세', '36세가 되는 해 ' + (birth + AGE_EXEMPT) + '년 1월 1일(' + ymd(t36) + ')부터 면제');
      pushRow('예외 (38세 면제)', '기피 사실 등이 있으면 38세부터 면제', '병역법 제71조 제1항 단서 — 38세가 되는 해 ' + (birth + AGE_EXEMPT_LATE) + '년 1월 1일까지 의무가 남을 수 있음');
      pushRow('신청 기한', '해당 없음', '국외여행허가 신청 대상이 아닙니다');
      pushRow('1회 1개월', '해당 없음', '단기 국외여행 1회 1개월 기준은 허가 대상에게 적용');
      pushRow('신청 방법', '해당 없음', '일반 여권으로 출국 — 목적지 입국 규정(비자·전자여행허가)만 확인하세요');
      pushRow('처리·수수료', '해당 없음', '허가 신청 대상이 아닙니다');
      pushRow('주의', '기피·허가 위반 이력은 별도 확인', '허가 제한 대상이면 나이와 관계없이 출국이 제한될 수 있습니다');

      pushCheck('허가 대상', '25세 이상 36세 미만', ageDep + '세 (36세 이상)', 'info', '해당 없음');
      pushCheck('1회 1개월 이내', '1개월 이내 (단기)', '—', 'info', '해당 없음');
      pushCheck('27세 상한', '27세까지', '지남', 'info', '해당 없음');
      pushCheck('입영일 5일 전', '입영일 5일 전까지', '—', 'info', '해당 없음');
      pushCheck('신청 기한', '출국 2일 전까지', '—', 'info', '해당 없음');
      pushCheck('25세 전 출국 계속 체재', '25세 되는 해 1월 15일까지', '—', 'info', '해당 없음');
      pushCheck('36세 면제', '36세부터 입영 의무 면제', '면제 — ' + ymd(t36) + '부터', 'ok', '면제');
    } else {
      /* ---------- 25세 이상 36세 미만 — 단기여행 허가 대상 ---------- */
      branch = 'target';
      var capAge = cap.age;
      var capEnd = utc(birth + capAge, 11, 31);
      var capLabel = capAge + '세 상한';

      if (dRet > limit1m) fail('여행 기간 ' + tripDays + '일(귀국 ' + ymd(dRet) + ') — 1회 1개월 한도(' + ymd(limit1m) + '까지)를 ' + diffDays(limit1m, dRet) + '일 초과');
      if (dDep > capEnd) fail('출국일 ' + ymd(dDep) + ' — ' + capAge + '세 상한(' + ymd(capEnd) + ') 이후입니다' + (capAge === AGE_SHORT ? ' (박사과정 등 28세·소집업무 30세 예외 해당자는 상한 예외를 선택하세요)' : ''));
      else if (dRet > capEnd) fail('귀국일 ' + ymd(dRet) + ' — ' + capAge + '세 상한(' + ymd(capEnd) + ')을 ' + diffDays(capEnd, dRet) + '일 초과');
      if (dArmy !== null) {
        if (dDep > armyLimit) fail('출국일 ' + ymd(dDep) + ' — 입영일 5일 전(' + ymd(armyLimit) + ') 이후에는 출국할 수 없습니다');
        else if (dRet > armyLimit) fail('귀국일 ' + ymd(dRet) + ' — 입영일 5일 전(' + ymd(armyLimit) + ')을 ' + diffDays(armyLimit, dRet) + '일 초과 (기간연장 불가)');
      }
      if (dToday > applyBy) {
        if (dToday > dDep) fail('출국일(' + ymd(dDep) + ')이 이미 지났습니다 — 날짜를 확인하세요');
        else fail('신청 기한(출국 2일 전 ' + ymd(applyBy) + ')이 지났습니다 — 오늘 신청해도 출국 ' + diffDays(dToday, dDep) + '일 전입니다');
      }
      if (diffDays(dToday, dDep) > WINDOW_DAYS) warn('출국일까지 ' + diffDays(dToday, dDep) + '일 남음 — 단기국외여행은 허가시작일 기준 90일 이내(' + ymd(addDays(dDep, -WINDOW_DAYS)) + '부터) 신청할 수 있습니다');
      if (dArmy !== null && dRet <= armyLimit && dDep <= armyLimit) {
        /* 입영일이 있으면 기간연장 불가 — 별도 경고 */
        warn('입영일이 결정되어 기간연장허가를 할 수 없습니다 — 입영일 5일 전(' + ymd(armyLimit) + ')까지 귀국해야 합니다');
      }

      if (fails.length) {
        status = 'need'; tone = 'need';
        badge = '국외여행허가 대상 — 조정 필요 ' + fails.length + '가지';
        headline = fails[0] + (fails.length > 1 ? ' 외 ' + (fails.length - 1) + '가지 — 아래 판정표에서 조정할 항목을 확인하세요.' : ' — 아래 판정표를 확인하세요.');
      } else if (warns.length) {
        status = 'warn'; tone = 'warn';
        badge = '국외여행허가 대상 — 확인할 항목 ' + warns.length + '가지';
        headline = '기본 요건은 충족합니다. ' + warns[0] + (warns.length > 1 ? ' 외 ' + (warns.length - 1) + '가지' : '') + '.';
      } else {
        status = 'ok'; tone = 'ok';
        badge = '국외여행허가 대상 — 단기 1개월 이내 신청 가능';
        headline = '출국 ' + ymd(dDep) + ' ~ 귀국 ' + ymd(dRet) + '(' + tripDays + '일) — 국외여행허가 대상입니다. 출국 2일 전(' + ymd(applyBy) + ')까지 병무청에 신청하면 단기 1개월 안에 다녀올 수 있습니다.';
      }

      pushNum('허가 대상', '대상 — 신청 필요', '25세 이상 36세 미만 · ' + stShort);
      pushNum('신청 마감', ymd(applyBy), '출국 2일 전까지 · ' + dday(applyBy, dToday));
      pushNum(capLabel, ymd(capEnd), capAge + '세가 되는 해 12월 31일' + (capAge > AGE_SHORT ? ' · 예외' : ''));
      pushNum('1회 허가 한도', ymd(limit1m), '출국일부터 1개월 · 여행 ' + tripDays + '일');

      pushRow('허가 대상 판정', '국외여행허가 대상 — ' + stShort, '병역법 제70조 — 25세 이상 병역준비역·미소집 보충역·대체역(나이 기준: 출생연도+25년 1월 1일부터)');
      pushRow('연령 기준', '출국일 기준 ' + ageDep + '세 · ' + ymd(t25) + '부터 대상', '출생연도 ' + birth + '년 + 25년 = ' + (birth + AGE_START) + '년 1월 1일 — 생일과 무관(병역법 제2조 제2항)');
      pushRow('1회 허가기간 판정', (dRet > limit1m ? '1개월 초과 (' + tripDays + '일 — ' + diffDays(limit1m, dRet) + '일 초과)' : '1개월 이내 (여행 ' + tripDays + '일)'), '병무청 별표 1 제1호 — 1회 1개월 이내(2026-05-03 시행), 동일사유 연장 2회까지, 통틀어 2년 이내');
      pushRow(capLabel + ' 판정', (dDep > capEnd ? capAge + '세 상한 이후 출국' : (dRet > capEnd ? capAge + '세 상한 초과 (' + diffDays(capEnd, dRet) + '일)' : '상한 이내 (' + ymd(capEnd) + '까지)')), capAge + '세가 되는 해 12월 31일까지 · 28세(영 제124조 제1항 제4호)·30세 예외는 별도 선택');
      pushRow('입영일 5일 전', dArmy === null ? '해당 없음 (입영일 미정)' : ((dRet > armyLimit || dDep > armyLimit) ? '입영일 5일 전 초과 (' + ymd(armyLimit) + '까지)' : '입영일 ' + ymd(dArmy) + ' → ' + ymd(armyLimit) + '까지'), '입영일이 결정되면 입영일 5일 전까지 귀국 · 기간연장 불가');
      pushRow('신청 기한', ymd(applyBy) + '까지 (' + dday(applyBy, dToday) + ')', '출국 예정일 2일 전까지 — 병역법 시행령 제145조 제1항');
      pushRow('25세 전 출국 계속 체재', '해당 없음', '25세가 되기 전에 출국해 25세가 되는 해 이후에도 체재하면 25세가 되는 해 1월 15일까지 허가 신청(병역법 제70조 제3항)');
      pushRow('연장 기준', '만료 15일 전까지 신청 · 처리 10일', '동일사유 기간연장 2회까지 · 통틀어 2년 이내 · 병역법 제70조 제3항');
      pushRow('처리기간·수수료', '수수료 없음 · 온라인 단기 허가 즉시 자동처리', '복무 중·기간연장·허가 제한자는 자동처리 제외 — 일반 2일, 연장 10일');
      pushRow('허가 제한·위반 제재', '기피·허가 위반 이력은 허가 제한 · 위반 시 3년 이하 징역', '병역법 제94조 — 기피 목적 1년 이상 5년 이하 · 여권 효력 상실·출국금지·취업 제한');

      pushCheck('허가 대상', '25세 이상 36세 미만', ageDep + '세 · ' + stShort, 'ok', '대상');
      pushCheck('1회 1개월 이내', '1개월 이내', '여행 ' + tripDays + '일 (한도 ' + ymd(limit1m) + ')', dRet > limit1m ? 'need' : 'ok', dRet > limit1m ? '초과' : '적합');
      pushCheck(capLabel, capAge + '세까지 (' + ymd(capEnd) + ')', ymd(dRet) + ' 귀국', (dDep > capEnd || dRet > capEnd) ? 'need' : 'ok', (dDep > capEnd || dRet > capEnd) ? '초과' : '적합');
      pushCheck('입영일 5일 전', '입영일 5일 전까지', dArmy === null ? '입영일 미정' : ('입영 ' + ymd(dArmy) + ' · ' + ymd(armyLimit) + '까지'), dArmy === null ? 'info' : ((dRet > armyLimit || dDep > armyLimit) ? 'need' : 'ok'), dArmy === null ? '해당 없음' : ((dRet > armyLimit || dDep > armyLimit) ? '초과' : '적합'));
      pushCheck('신청 기한', '출국 2일 전까지', '마감 ' + ymd(applyBy) + ' · ' + dday(applyBy, dToday), dToday > applyBy ? 'need' : 'ok', dToday > applyBy ? '기한 지남' : '신청 가능');
      pushCheck('25세 전 출국 계속 체재', '25세 되는 해 1월 15일까지', '해당 없음', 'info', '해당 없음');
      pushCheck('36세 면제', '36세부터 입영 의무 면제', '해당 없음 (' + ageDep + '세)', 'info', '해당 없음');
    }

    return {
      valid: true, branch: branch, status: status, tone: tone, badge: badge, headline: headline, desc: desc,
      numbers: numbers, rows: rows, checks: checks, fails: fails, warns: warns,
      birth: birth, statusId: st.id, statusLabel: st.label, capId: cap.id, capAge: cap.age,
      depart: ymd(dDep), ret: ymd(dRet), army: dArmy !== null ? ymd(dArmy) : null, today: ymd(dToday),
      tripDays: tripDays, limit1m: ymd(limit1m), applyBy: ymd(applyBy),
      t25: ymd(t25), t25Jan15: ymd(t25Jan15), t27End: ymd(t27End), t36: ymd(t36),
      src: FACTS.srcMma, srcName: FACTS.srcMmaName, src2: FACTS.srcShort, src2Name: FACTS.srcShortName,
      src3: FACTS.srcLaw70, src3Name: FACTS.srcLaw70Name, src4: FACTS.srcLaw145, src4Name: FACTS.srcLaw145Name,
      foot: commonFoot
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

  /* ------------------------------------------------------------ 결과 HTML */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function resultHTML(r) {
    if (!r) return '';
    if (!r.valid) {
      return '<div class="ovp__top ovp__top--need"><span class="ovp__badge ovp__badge--need">' + esc(r.badge) + '</span>' +
        '<p class="ovp__headline">' + esc(r.headline) + '</p><p class="ovp__desc">' + esc(r.desc) + '</p></div>';
    }
    var html = '<div class="ovp__top ovp__top--' + r.tone + '">' +
      '<span class="ovp__badge ovp__badge--' + r.tone + '">' + esc(r.badge) + '</span>' +
      '<p class="ovp__headline">' + esc(r.headline) + '</p>' +
      '<p class="ovp__desc">' + esc(r.desc) + '</p>';
    html += '<ul class="ovp__numbers">';
    for (var i = 0; i < r.numbers.length; i++) {
      var n = r.numbers[i];
      html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
    }
    html += '</ul><ul class="ovp__rows">';
    for (var j = 0; j < r.rows.length; j++) {
      var row = r.rows[j];
      html += '<li><span class="ovp__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
    }
    html += '</ul>';
    html += '<p class="ovp__src">출처: <a href="' + esc(r.src) + '" target="_blank" rel="noopener">' + esc(r.srcName) + '</a> · <a href="' + esc(r.src2) + '" target="_blank" rel="noopener">' + esc(r.src2Name) + '</a> · <a href="' + esc(r.src3) + '" target="_blank" rel="noopener">' + esc(r.src3Name) + '</a> · <a href="' + esc(r.src4) + '" target="_blank" rel="noopener">' + esc(r.src4Name) + '</a></p>';
    html += '<p class="ovp__foot">' + esc(r.foot) + '</p></div>';
    return html;
  }

  function checkTableHTML(r) {
    if (!r || !r.valid) return '';
    var out = '';
    for (var i = 0; i < r.checks.length; i++) {
      var c = r.checks[i];
      out += '<tr><th scope="row">' + esc(c.item) + '</th><td>' + esc(c.standard) + '</td><td class="ovp__num">' + esc(c.mine) +
        '</td><td><span class="ovp__pill ovp__pill--' + c.verdict + '">' + esc(c.label) + '</span></td></tr>';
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
    if (need) parts.push('조정 필요 ' + need + '개');
    if (skip) parts.push('해당 없음 ' + skip + '개');
    return parts.join(' · ') + ' — ' + r.badge;
  }

  function summaryText(r) {
    if (!r) return '';
    if (!r.valid) return '[에어픽 병역 미필 국외여행허가 체크]\n' + r.headline;
    var lines = [];
    lines.push('[에어픽 병역 미필 국외여행허가 체크]');
    lines.push('판정: ' + r.badge);
    lines.push(r.headline);
    for (var i = 0; i < r.numbers.length; i++) lines.push('- ' + r.numbers[i].label + ': ' + r.numbers[i].strong + (r.numbers[i].em ? ' · ' + r.numbers[i].em : ''));
    for (var j = 0; j < r.rows.length; j++) lines.push('- ' + r.rows[j].name + ': ' + r.rows[j].strong);
    lines.push('기준일 ' + UPDATED + ' · 병무청·병역법 기준 · 참고용');
    return lines.join('\n');
  }

  /* ================================================================ 화면 연결 */
  var KEYS = ['birth', 'status', 'cap', 'depart', 'ret', 'army'];
  var uiState = { birth: DEFAULTS.birth, status: DEFAULTS.status, cap: DEFAULTS.cap, depart: DEFAULTS.depart, ret: DEFAULTS.ret, army: DEFAULTS.army };
  var lastResult = null;

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function setStatus(msg) { var node = el('ovp-copy-status'); if (node) node.textContent = msg || ''; }
  function domId(key) { return 'ovp-' + key; }

  function syncDom() {
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      if (node) node.value = uiState[KEYS[i]];
    }
  }
  function readForm() {
    var raw = { today: localToday() };
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      raw[KEYS[i]] = node ? node.value : uiState[KEYS[i]];
    }
    return raw;
  }
  function update() {
    var raw = readForm();
    for (var i = 0; i < KEYS.length; i++) uiState[KEYS[i]] = raw[KEYS[i]];
    var result = evaluate(raw);
    lastResult = result;
    var box = el('ovp-result');
    if (box) box.innerHTML = resultHTML(result);
    var body = el('ovp-check-body');
    if (body) body.innerHTML = checkTableHTML(result);
    var sum = el('ovp-check-summary');
    if (sum) sum.textContent = checkSummary(result);
  }
  function applyPreset(p) {
    if (!p) return;
    for (var i = 0; i < KEYS.length; i++) uiState[KEYS[i]] = p[KEYS[i]] !== undefined ? p[KEYS[i]] : DEFAULTS[KEYS[i]];
    syncDom(); setStatus(''); update();
  }
  function resetAll() {
    for (var i = 0; i < KEYS.length; i++) uiState[KEYS[i]] = DEFAULTS[KEYS[i]];
    syncDom(); setStatus(''); update();
  }
  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) { setStatus(ok ? '국외여행허가 판정 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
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
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '에어픽 병역 미필 국외여행허가 체크', text: text }, done);
    else copySummary();
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('ovp-form')) return;
    for (var k0 = 0; k0 < KEYS.length; k0++) {
      var nd0 = el(domId(KEYS[k0]));
      if (nd0) uiState[KEYS[k0]] = nd0.value;
    }
    syncDom();
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      if (!node) continue;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    }
    var presets = el('ovp-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-ovp-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-ovp-preset')));
      });
    }
    var form = el('ovp-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('ovp-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('ovp-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('ovp-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    update();
  }

  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  g.AirPickMilitaryTravel = {
    UPDATED: UPDATED,
    AGE_START: AGE_START,
    AGE_SHORT: AGE_SHORT,
    AGE_EXC_GRAD: AGE_EXC_GRAD,
    AGE_EXC_SOCIAL: AGE_EXC_SOCIAL,
    AGE_EXEMPT: AGE_EXEMPT,
    AGE_EXEMPT_LATE: AGE_EXEMPT_LATE,
    SHORT_MONTHS: SHORT_MONTHS,
    SHORT_EXT_MAX: SHORT_EXT_MAX,
    SHORT_TOTAL_MONTHS: SHORT_TOTAL_MONTHS,
    ARMY_DAYS_BEFORE: ARMY_DAYS_BEFORE,
    APPLY_DAYS_BEFORE: APPLY_DAYS_BEFORE,
    EXT_DAYS_BEFORE: EXT_DAYS_BEFORE,
    JAN15_DAY: JAN15_DAY,
    WINDOW_DAYS: WINDOW_DAYS,
    STATUSES: STATUSES,
    CAPS: CAPS,
    FACTS: FACTS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    presetById: presetById,
    parseDate: parseDate,
    ymd: ymd,
    addMonthsMinusDay: addMonthsMinusDay,
    diffDays: diffDays,
    dday: dday,
    evaluate: evaluate,
    rowOf: rowOf,
    numOf: numOf,
    checkOf: checkOf,
    esc: esc,
    resultHTML: resultHTML,
    checkTableHTML: checkTableHTML,
    checkSummary: checkSummary,
    summaryText: summaryText
  };
  g.MilitaryTravelUI = {
    init: init, render: update, state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
