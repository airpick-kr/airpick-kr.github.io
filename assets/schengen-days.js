/* =========================================================================
   에어픽(AirPick) · 솅겐 90/180 체류일수 계산기 (SchengenDays)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickSchengenDays)과 화면 연결(SchengenDaysUI)을 나눠 둡니다.
     계산 로직·국가 목록·규정 상수는 tests/schengen-days.test.js 에서 검증합니다.
   · 규칙(2026-12-28 확인):
       - Regulation (EU) 2016/399 (Schengen Borders Code) 제6조 제1항: 단기 체류는
         '어떤 180일 기간 중 90일' 이하. 체류 중인 각 날마다 그 날을 포함한 직전 180일
         (180일 기간 preceding each day of stay)을 거꾸로 세어 체류일수가 90일 이하인지 본다.
       - 같은 조 제2항: 입국일(entry)이 체류 첫째 날, 출국일(exit)이 체류 마지막 날 —
         입국일과 출국일을 모두 1일로 셉니다.
       - 같은 조 제2항: 거주 허가(residence permit)·장기 비자(long-stay visa) 체류 기간은
         계산에서 제외합니다.
       - EU 집행위원회 Short-stay calculator 안내(2025-10-27): "You must count back
         180 days from each day of your stay and ensure the total number does not exceed 90."
         계획(Planning) 모드는 특정 입국일에 최대 며칠 머물 수 있는지 계산합니다.
       - 솅겐 지역 29개국: EU 25개국(키프로스·아일랜드 제외) + 아이슬란드·노르웨이·스위스·
         리히텐슈타인. 불가리아·루마니아는 2025-01-01부터 완전 가입(EU 집행위원회).
         키프로스는 내부 국경 통제 유지(가입 준비 중), 아일랜드는 옵트아웃.
       - EES(Entry/Exit System): 2025-10-12 단계적 시행 → 2026-04-10 전면 시행
         (키프로스·아일랜드 제외). 여권 스탬프 대신 입출국 전자 기록, 90/180 초과 자동 적발.
       - ETIAS: 2026-12-01 EU 집행위원회 문서 기준 2027년 2분기 예정(현재 신청 불가).
       - 프랑스·덴마크·아이슬란드 등 일부 국가는 한국과의 양자 사증면제협정으로 솅겐 90일
         뒤 그 국가에서만 추가 체류가 가능할 수 있습니다(주한 프랑스대사관 2026-01-15 안내,
         외교부 해외안전여행 0404.go.kr). 이 계산기는 솅겐 90/180 규칙만 계산합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-28';
  var TODAY_DEFAULT = '2026-12-28';
  var LIMIT = 90;
  var WINDOW = 180;
  var MAX_STAYS = 6;
  var MIN_YEAR = 2020;
  var MAX_YEAR = 2035;

  var WD_KO = ['일', '월', '화', '수', '목', '금', '토'];

  /* 솅겐 29개국 — EU 집행위원회 'Schengen area'(2026-07-07 최신 검토)·Consilium 기준 */
  var COUNTRIES = [
    { id: 'austria', ko: '오스트리아', region: '중부유럽', bloc: 'EU' },
    { id: 'belgium', ko: '벨기에', region: '서유럽', bloc: 'EU' },
    { id: 'bulgaria', ko: '불가리아', region: '동유럽', bloc: 'EU', note: '2025-01-01 완전 가입' },
    { id: 'croatia', ko: '크로아티아', region: '남유럽', bloc: 'EU', note: '2023-01-01 가입' },
    { id: 'czechia', ko: '체코', region: '중부유럽', bloc: 'EU' },
    { id: 'denmark', ko: '덴마크', region: '북유럽', bloc: 'EU', note: '그린란드·페로제도는 제외' },
    { id: 'estonia', ko: '에스토니아', region: '발트', bloc: 'EU' },
    { id: 'finland', ko: '핀란드', region: '북유럽', bloc: 'EU' },
    { id: 'france', ko: '프랑스', region: '서유럽', bloc: 'EU', note: '본토·코르시카 기준(양자협정 별도)' },
    { id: 'germany', ko: '독일', region: '중부유럽', bloc: 'EU' },
    { id: 'greece', ko: '그리스', region: '남유럽', bloc: 'EU' },
    { id: 'hungary', ko: '헝가리', region: '중부유럽', bloc: 'EU' },
    { id: 'iceland', ko: '아이슬란드', region: '북유럽', bloc: 'EFTA' },
    { id: 'italy', ko: '이탈리아', region: '남유럽', bloc: 'EU' },
    { id: 'latvia', ko: '라트비아', region: '발트', bloc: 'EU' },
    { id: 'liechtenstein', ko: '리히텐슈타인', region: '중부유럽', bloc: 'EFTA' },
    { id: 'lithuania', ko: '리투아니아', region: '발트', bloc: 'EU' },
    { id: 'luxembourg', ko: '룩셈부르크', region: '서유럽', bloc: 'EU' },
    { id: 'malta', ko: '몰타', region: '남유럽', bloc: 'EU' },
    { id: 'netherlands', ko: '네덜란드', region: '서유럽', bloc: 'EU' },
    { id: 'norway', ko: '노르웨이', region: '북유럽', bloc: 'EFTA', note: '스발바르 제외' },
    { id: 'poland', ko: '폴란드', region: '중부유럽', bloc: 'EU' },
    { id: 'portugal', ko: '포르투갈', region: '남유럽', bloc: 'EU' },
    { id: 'romania', ko: '루마니아', region: '동유럽', bloc: 'EU', note: '2025-01-01 완전 가입' },
    { id: 'slovakia', ko: '슬로바키아', region: '중부유럽', bloc: 'EU' },
    { id: 'slovenia', ko: '슬로베니아', region: '남유럽', bloc: 'EU' },
    { id: 'spain', ko: '스페인', region: '남유럽', bloc: 'EU' },
    { id: 'sweden', ko: '스웨덴', region: '북유럽', bloc: 'EU' },
    { id: 'switzerland', ko: '스위스', region: '중부유럽', bloc: 'EFTA' }
  ];

  /* 솅겐이 아닌 유럽 — 체류일 계산에 들어가지 않음 */
  var NON_SCHENGEN = [
    { ko: '영국', note: '솅겐 아님 — 영국 무비자 규정 별도(한국인 6개월 이하 무비자, 영국 ETA)' },
    { ko: '아일랜드', note: '솅겐 옵트아웃 — 아일랜드 규정 별도' },
    { ko: '키프로스', note: 'EU지만 솅겐 내부 국경 통제 유지(가입 준비 중)' },
    { ko: '그린란드·페로제도', note: '덴마크령이지만 솅겐 밖' },
    { ko: '스발바르', note: '노르웨이령이지만 솅겐 밖' },
    { ko: '알바니아·보스니아·몬테네그로·북마케도니아·세르비아·몰도바·우크라이나·튀르키예 등', note: '솅겐 아님 — 나라별 무비자 규정 별도' }
  ];

  /* 외교부 해외안전여행(0404.go.kr) 솅겐협약 안내 — 양자 사증면제협정 우선 적용 현황 */
  var BILATERAL = {
    bilateralFirst: ['네덜란드', '독일', '루마니아', '리투아니아', '벨기에', '오스트리아', '이탈리아', '체코', '몰타', '노르웨이', '덴마크', '스웨덴', '아이슬란드'],
    schengenFirst: ['그리스', '룩셈부르크', '라트비아', '리히텐슈타인', '불가리아', '스위스', '스페인', '슬로바키아', '슬로베니아', '에스토니아', '포르투갈', '폴란드', '프랑스', '핀란드', '크로아티아', '헝가리']
  };

  /* 카드·표에 쓰는 공식 사실 */
  var FACTS = {
    rule: '90일 / 180일',
    regulation: 'Regulation (EU) 2016/399 제6조',
    eesStart: '2025-10-12',
    eesFull: '2026-04-10',
    etias: '2027년 2분기 예정(현재 신청 불가)',
    passportValidity: '출국 예정일 기준 3개월 이상 남은 여권',
    schengenCount: 29,
    euCount: 25,
    eftaCount: 4
  };

  var DEFAULTS = {
    check: TODAY_DEFAULT,
    in1: '2026-09-01', out1: '2026-09-20',
    in2: '', out2: '',
    in3: '', out3: '',
    in4: '', out4: '',
    in5: '', out5: '',
    in6: '', out6: ''
  };

  var PRESETS = [
    { id: 'paris-20', label: '파리 20일 · 9/1~9/20', check: '2026-12-28', stays: [['2026-09-01', '2026-09-20']] },
    { id: 'east-40', label: '동유럽 40일 · 7/1~8/9', check: '2026-12-28', stays: [['2026-07-01', '2026-08-09']] },
    { id: 'over-95', label: '95일 체류 (5일 초과 예시)', check: '2026-12-28', stays: [['2026-06-01', '2026-09-03']] },
    { id: 'business-3', label: '출장 3번 · 3월·6월·9월 각 10일', check: '2026-12-28', stays: [['2026-03-02', '2026-03-11'], ['2026-06-01', '2026-06-10'], ['2026-09-07', '2026-09-16']] },
    { id: 'ninety-again', label: '90일 꽉 채우고 6/30 재입국', check: '2026-06-30', stays: [['2026-01-01', '2026-03-31']] },
    { id: 'full-90', label: '90일 가득 사용 · 9/29~12/27', check: '2026-12-28', stays: [['2026-09-29', '2026-12-27']] }
  ];

  /* ------------------------------------------------------------ 날짜 유틸 */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function parseISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s === null || s === undefined ? '' : s).trim());
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var t = Date.UTC(y, mo - 1, d);
    var dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return Math.floor(t / 86400000);
  }

  function isoOf(n) {
    return new Date(n * 86400000).toISOString().slice(0, 10);
  }

  function dowOf(n) { return new Date(n * 86400000).getUTCDay(); }

  function addDays(iso, n) {
    var d = parseISO(iso);
    if (d === null) return '';
    return isoOf(d + n);
  }

  function diffDays(aISO, bISO) {
    var a = parseISO(aISO), b = parseISO(bISO);
    if (a === null || b === null) return null;
    return b - a;
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function fmtDot(iso) {
    var n = parseISO(iso);
    if (n === null) return '';
    return iso.replace(/-/g, '.') + '(' + WD_KO[dowOf(n)] + ')';
  }

  function fmtD(iso) {
    var n = parseISO(iso);
    if (n === null) return '';
    return iso.replace(/-/g, '.');
  }

  function num(n) { return String(n); }
  function days(n) { return n + '일'; }

  /* ------------------------------------------------------------ 입력 읽기 */
  function readStays(raw, checkN) {
    var stays = [], errors = [];
    for (var i = 1; i <= MAX_STAYS; i++) {
      var a = raw['in' + i], b = raw['out' + i];
      a = (a === undefined || a === null) ? '' : String(a).trim();
      b = (b === undefined || b === null) ? '' : String(b).trim();
      if (!a && !b) continue;
      if (!a) { errors.push(i + '번 체류의 입국일이 비어 있습니다'); continue; }
      var inN = parseISO(a);
      if (inN === null) { errors.push(i + '번 체류의 입국일을 YYYY-MM-DD 형식으로 입력하세요'); continue; }
      var minN = Date.UTC(MIN_YEAR, 0, 1) / 86400000, maxN = Date.UTC(MAX_YEAR, 11, 31) / 86400000;
      if (inN < minN || inN > maxN) { errors.push(i + '번 체류의 입국일이 ' + MIN_YEAR + '~' + MAX_YEAR + '년 범위를 벗어났습니다'); continue; }
      var outN, ongoing = false, outBlank = false;
      if (!b) {
        ongoing = true; outBlank = true;
        outN = (checkN !== null && checkN >= inN) ? checkN : inN;
      } else {
        outN = parseISO(b);
        if (outN === null) { errors.push(i + '번 체류의 출국일을 YYYY-MM-DD 형식으로 입력하세요'); continue; }
        if (outN < inN) { errors.push(i + '번 체류의 출국일이 입국일보다 빠릅니다'); continue; }
        if (outN - inN > 500) { errors.push(i + '번 체류가 500일을 넘습니다 — 거주 허가·장기 체류는 이 계산 대상이 아닙니다'); continue; }
      }
      stays.push({
        no: i, inN: inN, outN: outN, inISO: isoOf(inN), outISO: isoOf(outN),
        days: outN - inN + 1, ongoing: ongoing, outBlank: outBlank
      });
    }
    return { stays: stays, errors: errors };
  }

  /* -------------------------------------------------------------- 계산 */
  function invalidResult(msg, errors) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '체류 기록을 확인하세요',
      desc: '입국일·출국일은 YYYY-MM-DD 형식으로 넣고, 출국일이 입국일보다 빠르면 계산할 수 없습니다. 아직 출국 전인 체류는 출국일을 비워 두면 기준일까지 체류로 계산합니다.',
      errors: errors || [], numbers: [], rows: [], stays: [], summaryRows: []
    };
  }

  function evaluate(input) {
    var raw = input || {};
    var checkN = parseISO(raw.check);
    if (checkN === null) return invalidResult('기준일을 YYYY-MM-DD 형식으로 입력하세요');
    var minN = Date.UTC(MIN_YEAR, 0, 1) / 86400000, maxN = Date.UTC(MAX_YEAR, 11, 31) / 86400000;
    if (checkN < minN || checkN > maxN) return invalidResult('기준일은 ' + MIN_YEAR + '~' + MAX_YEAR + '년 사이로 입력하세요');

    var rd = readStays(raw, checkN);
    if (rd.errors.length) return invalidResult(rd.errors[0], rd.errors);
    var stays = rd.stays;

    /* 점유 배열 — 넉넉한 여백(시뮬레이션·창 회복 계산용)을 두고 만듭니다 */
    var base = checkN - 600, top = checkN + 900;
    var allMin = checkN, allMax = checkN;
    for (var i = 0; i < stays.length; i++) {
      if (stays[i].inN < allMin) allMin = stays[i].inN;
      if (stays[i].outN > allMax) allMax = stays[i].outN;
    }
    if (allMin - 200 < base) base = allMin - 200;
    if (allMax + 200 > top) top = allMax + 200;
    var len = top - base + 1;
    var occ = new Array(len);
    for (var j = 0; j < len; j++) occ[j] = 0;
    for (var s = 0; s < stays.length; s++) {
      for (var d = stays[s].inN; d <= stays[s].outN; d++) occ[d - base] = 1;
    }
    var pref = new Array(len + 1);
    pref[0] = 0;
    for (var k = 0; k < len; k++) pref[k + 1] = pref[k] + occ[k];

    function isOcc(n) { return (n >= base && n <= top) ? occ[n - base] === 1 : false; }
    function countRange(a, b) {
      if (b < a) return 0;
      var lo = Math.max(a, base), hi = Math.min(b, top);
      if (hi < lo) return 0;
      return pref[hi - base + 1] - pref[lo - base];
    }
    function usedOn(n) { return countRange(n - (WINDOW - 1), n); }

    /* 점유된 날 목록 */
    var activeDays = [];
    for (var q = 0; q < len; q++) if (occ[q]) activeDays.push(base + q);

    var peak = { days: 0, n: checkN };
    var overDaysCount = 0, firstOver = null, lastOver = null;
    for (var p = 0; p < activeDays.length; p++) {
      var dd = activeDays[p];
      var c = usedOn(dd);
      if (c > peak.days) { peak.days = c; peak.n = dd; }
      if (c > LIMIT) {
        overDaysCount++;
        if (firstOver === null) firstOver = dd;
        lastOver = dd;
      }
    }
    var overAmount = Math.max(0, peak.days - LIMIT);

    /* 기준일 창 */
    var wStart = checkN - (WINDOW - 1);
    var usedC = usedOn(checkN);
    var remaining = LIMIT - usedC;

    /* 체류별 창 포함 일수 */
    for (var t = 0; t < stays.length; t++) {
      var st = stays[t];
      var lo = Math.max(st.inN, wStart), hi = Math.min(st.outN, checkN);
      st.inWindow = (hi >= lo) ? countRange(lo, hi) : 0;
      st.inWindowFlag = st.inWindow > 0;
    }

    /* 계획(Planning): fromN에 입국해 계속 머문다면 최대 며칠 */
    function planMax(fromN) {
      var extra = [];
      var max = 0;
      for (var L = 1; L <= 92; L++) {
        var day = fromN + L - 1;
        var trial = extra.slice();
        if (!isOcc(day)) trial.push(day);
        var c = usedOn(day);
        for (var e = 0; e < trial.length; e++) if (trial[e] >= day - (WINDOW - 1)) c++;
        if (c > LIMIT) break;
        extra = trial;
        max = L;
      }
      return max;
    }

    var planDays = planMax(checkN);
    var planLastISO = planDays > 0 ? isoOf(checkN + planDays - 1) : '';

    /* 90일 가득 입국 가능일 — 기준일부터 180일 안에서 planMax === 90 인 첫 날 */
    var earliestFullN = null;
    for (var f = 0; f <= 180; f++) {
      if (planMax(checkN + f) >= LIMIT) { earliestFullN = checkN + f; break; }
    }
    var earliestFullISO = earliestFullN === null ? '' : isoOf(earliestFullN);

    /* 창 완전 회복일 — 기준일 이후 처음으로 180일 창의 체류일수가 0이 되는 날 */
    var emptyN = null;
    if (usedC === 0) emptyN = checkN;
    else {
      var lastOcc = allMax;
      var scanTo = lastOcc + WINDOW;
      for (var z = checkN + 1; z <= scanTo; z++) {
        if (usedOn(z) === 0) { emptyN = z; break; }
      }
      if (emptyN === null) emptyN = lastOcc + WINDOW;
    }
    var emptyISO = isoOf(emptyN);

    /* ---------- 판정·문구 ---------- */
    var tone, badge, status;
    if (overAmount > 0) {
      status = 'over'; tone = 'need';
      badge = '90일 한도 초과 — 최대 ' + overAmount + '일 초과';
    } else if (remaining <= 0) {
      status = 'full'; tone = 'warn';
      badge = '한도 도달 — 남은 0일';
    } else if (remaining <= 14) {
      status = 'low'; tone = 'warn';
      badge = '체류 가능 — 남은 ' + remaining + '일 (여유 적음)';
    } else {
      status = 'ok'; tone = 'ok';
      badge = '체류 가능 — 90일 중 ' + remaining + '일 남음';
    }

    var windowTxt = fmtD(isoOf(wStart)) + ' ~ ' + fmtD(isoOf(checkN));
    var headline;
    if (status === 'over') {
      headline = '90일 한도를 최대 ' + overAmount + '일 초과합니다 — ' + fmtDot(isoOf(firstOver)) + '부터 초과' +
        (lastOver !== null && lastOver !== firstOver ? ' ~ ' + fmtDot(isoOf(lastOver)) : '') +
        '. 초과일에는 입국·체류가 거부되거나 향후 입국이 제한될 수 있습니다.';
    } else if (status === 'full') {
      headline = '기준일 기준 최근 180일(' + windowTxt + ')에 ' + usedC + '일을 써 90일 한도가 찼습니다 — 기준일부터 0일. 90일 가득 입국 가능일은 ' + fmtDot(earliestFullISO) + '입니다.';
    } else {
      headline = '기준일 ' + fmtDot(isoOf(checkN)) + ' · 최근 180일(' + windowTxt + ')에 ' + usedC + '일 사용 — 90일 중 ' + remaining + '일 남음. ' +
        '기준일부터 최대 ' + planDays + '일(' + fmtDot(planLastISO) + ' 출국)까지 체류 가능.';
    }

    var desc = '솅겐 단기 체류 90/180 규칙(Regulation (EU) 2016/399 제6조)으로 계산했습니다. 입국일과 출국일을 모두 1일로 셉니다.';

    var numbers = [
      { label: '기준일 180일 창 사용', strong: usedC + '일', em: remaining >= 0 ? ('한도 90일 · 남은 ' + remaining + '일') : ('한도 90일 · ' + (usedC - LIMIT) + '일 초과') },
      { label: '기준일부터 최대 체류', strong: planDays > 0 ? planDays + '일' : '0일 (입국 불가)', em: planDays > 0 ? ('출국 가능일 ' + fmtDot(planLastISO)) : '기준일 기준 90일 한도가 이미 참' },
      { label: '90일 가득 입국 가능일', strong: earliestFullISO ? fmtDot(earliestFullISO) : '180일 뒤', em: earliestFullN === checkN ? '기준일부터 90일 체류 가능' : '이날 입국하면 90일 체류 가능' },
      { label: '기록 중 최대 사용', strong: peak.days + '일', em: fmtDot(isoOf(peak.n)) + (overAmount > 0 ? ' · ' + overAmount + '일 초과' : ' · 한도 이내') }
    ];

    var rows = [];
    function pushRow(name, strong, em) { rows.push({ name: name, strong: strong, em: em || '' }); }

    pushRow('기준일 180일 창', windowTxt, '기준일을 포함한 직전 180일 — 각 날마다 그날부터 180일을 거꾸로 셉니다');
    pushRow('체류 기록', stays.length ? (stays.length + '회 · 합계 ' + sumDays(stays) + '일') : '기록 없음 — 90일 모두 사용 가능',
      stays.length ? '입국일·출국일 모두 1일로 계산' + (ongoingCount(stays) ? ' · 출국일을 비운 체류 ' + ongoingCount(stays) + '회는 기준일까지 체류로 계산' : '') : '아래 체류 기록에 입국일·출국일을 넣으면 180일 창 기준으로 다시 계산합니다');
    var activeTotal = countRange(base, top);
    if (stays.length > 1 && activeTotal < sumDays(stays)) {
      pushRow('겹치는 체류', '겹친 날은 한 번만 계산했습니다', '날짜가 겹칩니다 — 실제로는 같은 날 한 번만 체류한 것이므로 날짜를 다시 확인하세요');
    }
    if (overAmount > 0) {
      pushRow('90일 초과', overAmount + '일 초과 (' + fmtDot(isoOf(firstOver)) + ' ~ ' + fmtDot(isoOf(lastOver)) + ')',
        '초과일 ' + overDaysCount + '일 — 출국·입국 일정을 줄이거나 미뤄야 합니다');
    } else {
      pushRow('90일 초과', '없음', '체류한 모든 날의 직전 180일 합계가 90일 이하입니다');
    }
    pushRow('창 완전 회복일', fmtDot(emptyISO), usedC === 0 ? '기준일 창에 남은 체류가 없습니다' : '이날이 지나면 180일 창에 남은 체류가 0일 — 90일을 새로 쓸 수 있습니다');
    pushRow('같은 날 입국·출국', '1일로 계산', '출국일이 체류 마지막 날(제6조 제2항) — 입국 당일 출국하면 1일');
    pushRow('양자협정 체류', '프랑스 등 일부 국가는 솅겐 90일 뒤 추가 체류 가능', '이 계산기는 솅겐 90/180만 계산 — 프랑스는 180일까지 가능하지만 국경에서 의사를 밝혀야 EES 기록이 수정됩니다');
    pushRow('비솅겐 지역', '영국·아일랜드·키프로스·그린란드 등은 계산 제외', '비솅겐에서 보낸 날은 입력하지 마세요 — 180일 창은 그대로 흐르지만 체류일수에는 들어가지 않습니다');
    pushRow('주의', '거주 허가·장기비자(D) 체류는 계산에서 제외', 'EES 전면 시행(2026-04-10) — 입출국 기록이 전산화되어 90/180 초과가 자동으로 적발됩니다');

    var foot = '기준일 ' + UPDATED + ' · Regulation (EU) 2016/399 제6조·EU 집행위원회 Short-stay calculator 안내 기준. 이 계산기는 참고용이며 실제 입국 허용·체류 일수는 국경 심사관과 각국 당국이 결정합니다.';

    return {
      valid: true, status: status, tone: tone, badge: badge, headline: headline, desc: desc,
      numbers: numbers, rows: rows, stays: stays, summaryRows: rows,
      check: { iso: isoOf(checkN), windowStart: isoOf(wStart), windowEnd: isoOf(checkN), used: usedC, remaining: remaining },
      peak: { days: peak.days, iso: isoOf(peak.n) },
      over: { amount: overAmount, days: overDaysCount, firstISO: firstOver === null ? '' : isoOf(firstOver), lastISO: lastOver === null ? '' : isoOf(lastOver) },
      plan: { days: planDays, lastISO: planLastISO },
      earliestFullISO: earliestFullISO,
      emptyISO: emptyISO,
      src: 'https://home-affairs.ec.europa.eu/policies/schengen/schengen-visas/short-stay-calculator_en',
      srcName: 'EU 집행위원회 Short-stay calculator',
      src2: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32016R0399',
      src2Name: 'Regulation (EU) 2016/399 (Schengen Borders Code)',
      foot: foot
    };
  }

  function sumDays(stays) {
    var s = 0;
    for (var i = 0; i < stays.length; i++) s += stays[i].days;
    return s;
  }
  function ongoingCount(stays) {
    var n = 0;
    for (var i = 0; i < stays.length; i++) if (stays[i].ongoing) n++;
    return n;
  }

  function rowOf(r, name) {
    for (var i = 0; i < (r.rows || []).length; i++) if (r.rows[i].name === name) return r.rows[i];
    return null;
  }
  function numOf(r, label) {
    for (var i = 0; i < (r.numbers || []).length; i++) if (r.numbers[i].label === label) return r.numbers[i];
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
      return '<div class="scd__top scd__top--need"><span class="scd__badge scd__badge--need">' + esc(r.badge) + '</span>' +
        '<p class="scd__headline">' + esc(r.headline) + '</p><p class="scd__desc">' + esc(r.desc) + '</p></div>';
    }
    var html = '<div class="scd__top scd__top--' + r.tone + '">' +
      '<span class="scd__badge scd__badge--' + r.tone + '">' + esc(r.badge) + '</span>' +
      '<p class="scd__headline">' + esc(r.headline) + '</p>' +
      '<p class="scd__desc">' + esc(r.desc) + '</p>';
    html += '<ul class="scd__numbers">';
    for (var i = 0; i < r.numbers.length; i++) {
      var n = r.numbers[i];
      html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
    }
    html += '</ul><ul class="scd__rows">';
    for (var j = 0; j < r.rows.length; j++) {
      var row = r.rows[j];
      html += '<li><span class="scd__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
    }
    html += '</ul>';
    html += '<p class="scd__src">출처: <a href="' + esc(r.src) + '" target="_blank" rel="noopener">' + esc(r.srcName) + '</a> · <a href="' + esc(r.src2) + '" target="_blank" rel="noopener">' + esc(r.src2Name) + '</a></p>';
    html += '<p class="scd__foot">' + esc(r.foot) + '</p></div>';
    return html;
  }

  function staysTableHTML(r) {
    if (!r || !r.valid) return '';
    if (!r.stays.length) return '<tr><td colspan="5" class="scd__empty">입력한 체류 기록이 없습니다 — 위에 입국일·출국일을 넣어 보세요.</td></tr>';
    var out = '';
    for (var i = 0; i < r.stays.length; i++) {
      var st = r.stays[i];
      var note = st.ongoing ? (st.outBlank ? '출국일 미정 — 기준일까지 체류로 계산' : '기준일이 입국일보다 빨라 1일로 계산') : '';
      out += '<tr><th scope="row">' + st.no + '</th><td>' + esc(fmtD(st.inISO)) + '</td><td>' + esc(st.ongoing ? '미정' : fmtD(st.outISO)) +
        '</td><td class="scd__num">' + st.days + '일</td><td class="scd__num">' + st.inWindow + '일</td>' +
        (note ? '<td>' + esc(note) + '</td>' : '<td>—</td>') + '</tr>';
    }
    return out;
  }

  function staysSummary(r) {
    if (!r || !r.valid) return '';
    if (!r.stays.length) return '체류 기록 없음 — 기준일 ' + r.check.iso + '부터 90일 모두 사용 가능';
    return '체류 ' + r.stays.length + '회 · 합계 ' + sumDays(r.stays) + '일 · 기준일 ' + r.check.iso + ' 창에 든 날 ' + r.check.used + '일';
  }

  function summaryText(r) {
    if (!r) return '';
    if (!r.valid) return '[에어픽 솅겐 90/180 체류일수 계산기]\n' + r.headline;
    var lines = [];
    lines.push('[에어픽 솅겐 90/180 체류일수 계산기]');
    lines.push('기준일 ' + r.check.iso + ' · 최근 180일 창 ' + r.check.windowStart + ' ~ ' + r.check.windowEnd);
    lines.push('판정: ' + r.badge);
    lines.push(r.headline);
    for (var i = 0; i < r.numbers.length; i++) lines.push('- ' + r.numbers[i].label + ': ' + r.numbers[i].strong + (r.numbers[i].em ? ' · ' + r.numbers[i].em : ''));
    for (var j = 0; j < r.rows.length; j++) lines.push('- ' + r.rows[j].name + ': ' + r.rows[j].strong);
    lines.push('기준일 ' + UPDATED + ' · Regulation (EU) 2016/399 제6조 · 참고용');
    return lines.join('\n');
  }

  /* ================================================================ 화면 연결 */
  var uiState = { check: DEFAULTS.check, in1: '', out1: '', in2: '', out2: '', in3: '', out3: '', in4: '', out4: '', in5: '', out5: '', in6: '', out6: '' };
  var lastResult = null;

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function setStatus(msg) { var node = el('scd-copy-status'); if (node) node.textContent = msg || ''; }

  function stateKeys() {
    var keys = ['check'];
    for (var i = 1; i <= MAX_STAYS; i++) { keys.push('in' + i); keys.push('out' + i); }
    return keys;
  }
  function domId(key) {
    if (key === 'check') return 'scd-check';
    var m = /^(in|out)(\d)$/.exec(key);
    return m ? ('scd-' + m[1] + '-' + m[2]) : ('scd-' + key);
  }
  function syncDom() {
    var keys = stateKeys();
    for (var i = 0; i < keys.length; i++) {
      var node = el(domId(keys[i]));
      if (node) node.value = uiState[keys[i]];
    }
  }
  function readForm() {
    var raw = {};
    var keys = stateKeys();
    for (var i = 0; i < keys.length; i++) {
      var node = el(domId(keys[i]));
      raw[keys[i]] = node ? node.value : uiState[keys[i]];
    }
    return raw;
  }
  function update() {
    var raw = readForm();
    for (var k in raw) if (Object.prototype.hasOwnProperty.call(raw, k)) uiState[k] = raw[k];
    var result = evaluate(raw);
    lastResult = result;
    var box = el('scd-result');
    if (box) box.innerHTML = resultHTML(result);
    var body = el('scd-stays-body');
    if (body) body.innerHTML = staysTableHTML(result);
    var sum = el('scd-stays-summary');
    if (sum) sum.textContent = staysSummary(result);
  }
  function applyPreset(p) {
    if (!p) return;
    var keys = stateKeys();
    for (var i = 0; i < keys.length; i++) uiState[keys[i]] = '';
    uiState.check = p.check;
    for (var s = 0; s < p.stays.length && s < MAX_STAYS; s++) {
      uiState['in' + (s + 1)] = p.stays[s][0];
      uiState['out' + (s + 1)] = p.stays[s][1];
    }
    syncDom(); setStatus(''); update();
  }
  function resetAll() {
    var keys = stateKeys();
    for (var i = 0; i < keys.length; i++) uiState[keys[i]] = DEFAULTS[keys[i]] || '';
    uiState.check = todayISO();
    syncDom(); setStatus(''); update();
  }
  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) { setStatus(ok ? '솅겐 체류일수 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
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
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '에어픽 솅겐 90/180 체류일수 계산기', text: text }, done);
    else copySummary();
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('scd-form')) return;
    /* 처음 열었을 때(공유 링크 ?s= 없음) 기준일을 오늘로 — 정적 프리렌더 값과 다르면 다시 계산 */
    var checkNode = el('scd-check');
    if (checkNode && !(g.location && /[?&]s=/.test(g.location.search))) {
      var today = todayISO();
      if (!checkNode.value || checkNode.value === TODAY_DEFAULT) checkNode.value = today;
    }
    /* 처음 화면에 프리렌더된 입력값을 상태로 읽어 둡니다(빈 상태로 덮어쓰지 않게) */
    var keysInit = stateKeys();
    for (var k0 = 0; k0 < keysInit.length; k0++) {
      var nd = el(domId(keysInit[k0]));
      if (nd) uiState[keysInit[k0]] = nd.value;
    }
    syncDom();
    var keys = stateKeys();
    for (var i = 0; i < keys.length; i++) {
      var node = el(domId(keys[i]));
      if (!node) continue;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    }
    var presets = el('scd-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-scd-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-scd-preset')));
      });
    }
    var form = el('scd-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('scd-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('scd-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('scd-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    update();
  }

  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  function countryById(id) {
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].id === id) return COUNTRIES[i];
    return null;
  }

  g.AirPickSchengenDays = {
    UPDATED: UPDATED,
    TODAY_DEFAULT: TODAY_DEFAULT,
    LIMIT: LIMIT,
    WINDOW: WINDOW,
    MAX_STAYS: MAX_STAYS,
    COUNTRIES: COUNTRIES,
    NON_SCHENGEN: NON_SCHENGEN,
    BILATERAL: BILATERAL,
    FACTS: FACTS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    parseISO: parseISO,
    isoOf: isoOf,
    addDays: addDays,
    diffDays: diffDays,
    todayISO: todayISO,
    fmtDot: fmtDot,
    fmtD: fmtD,
    presetById: presetById,
    countryById: countryById,
    readStays: readStays,
    evaluate: evaluate,
    rowOf: rowOf,
    numOf: numOf,
    esc: esc,
    resultHTML: resultHTML,
    staysTableHTML: staysTableHTML,
    staysSummary: staysSummary,
    summaryText: summaryText
  };
  g.SchengenDaysUI = {
    init: init, render: update, state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
