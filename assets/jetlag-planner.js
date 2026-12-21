/* =========================================================================
   에어픽(AirPick) · 시차 적응·수면 스케줄 플래너 (JetLag)
   -------------------------------------------------------------------------
   · 순수 계산 로직(JetLag)과 화면 연결(JetLagUI)을 나눠 둡니다.
     계산 로직은 tests/jetlag-planner.test.js 에서 검증합니다.
   · 출발지(한국 공항, 모두 KST=UTC+9)와 도착 도시/권역(21개, IANA 시간대)을 고르고
     출발·도착 시각(또는 비행 시간)과 평소 취침·기상 시각을 넣으면
       - 시차(시간 차이)와 동향(동쪽)/서향(서쪽) 비행 판별
       - 출발 2일 전 ~ 출발일 ~ 비행 중(기내 수면 추천 구간) ~ 도착 후 3일의
         일자별 추천 취침·기상·카페인 마감·햇빛 노출/차단 시간표
       - 카톡·메모 저장용 요약 복사
     를 만듭니다.
   · 시각 차이는 브라우저 Intl.DateTimeFormat + IANA 시간대로 계산해 서머타임(DST)이
     자동 반영됩니다. Intl 이 없는 실행 환경(테스트 러너 quickjs 등)에서는 같은 이름의
     시간대에 한해 표준시·대략적 DST 월 범위로 대신 계산합니다.
   · 수면 위생 일반 원칙(동향=리듬 앞당기기·아침 햇빛 / 서향=리듬 늦추기·저녁 빛,
     카페인은 취침 6시간 전 마감, 하루 30~60분씩 이동)을 참고한 일반 안내이며
     의학적 진단·치료 조언이 아닙니다. 기준일 2026-12-20.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';
  var ORIGIN_KEY = 'airpick.jetlag.origin.v1';
  var DEST_KEY = 'airpick.jetlag.dest.v1';

  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  /* 출발지 — 한국은 전국이 한국 표준시(KST, UTC+9) 한 시간대입니다. */
  var ORIGINS = [
    { id: 'seoul', label: '서울 · 인천 ICN / 김포 GMP', code: 'ICN·GMP', tz: 'Asia/Seoul' },
    { id: 'busan', label: '부산 · 김해 PUS', code: 'PUS', tz: 'Asia/Seoul' },
    { id: 'daegu', label: '대구 · 대구 TAE', code: 'TAE', tz: 'Asia/Seoul' },
    { id: 'cheongju', label: '청주 · 청주 CJJ', code: 'CJJ', tz: 'Asia/Seoul' },
    { id: 'jeju', label: '제주 · 제주 CJU', code: 'CJU', tz: 'Asia/Seoul' }
  ];

  /* 도착 도시·권역 — flightMin 은 국적 항공사 대표 직항 소요시간(분, 2026-12 기준). */
  var DESTINATIONS = [
    { id: 'tokyo', city: '도쿄', en: 'Tokyo', country: '일본', code: 'NRT·HND', tz: 'Asia/Tokyo', flightMin: 130 },
    { id: 'osaka', city: '오사카', en: 'Osaka', country: '일본', code: 'KIX', tz: 'Asia/Tokyo', flightMin: 100 },
    { id: 'fukuoka', city: '후쿠오카', en: 'Fukuoka', country: '일본', code: 'FUK', tz: 'Asia/Tokyo', flightMin: 80 },
    { id: 'sapporo', city: '삿포로', en: 'Sapporo', country: '일본', code: 'CTS', tz: 'Asia/Tokyo', flightMin: 140 },
    { id: 'taipei', city: '타이베이', en: 'Taipei', country: '대만', code: 'TPE', tz: 'Asia/Taipei', flightMin: 150 },
    { id: 'hongkong', city: '홍콩', en: 'Hong Kong', country: '홍콩', code: 'HKG', tz: 'Asia/Hong_Kong', flightMin: 230 },
    { id: 'macau', city: '마카오', en: 'Macau', country: '마카오', code: 'MFM', tz: 'Asia/Macau', flightMin: 235 },
    { id: 'bangkok', city: '방콕', en: 'Bangkok', country: '태국', code: 'BKK·DMK', tz: 'Asia/Bangkok', flightMin: 330 },
    { id: 'danang', city: '다낭', en: 'Da Nang', country: '베트남', code: 'DAD', tz: 'Asia/Ho_Chi_Minh', flightMin: 275 },
    { id: 'nhatrang', city: '나트랑', en: 'Nha Trang', country: '베트남', code: 'CXR', tz: 'Asia/Ho_Chi_Minh', flightMin: 305 },
    { id: 'cebu', city: '세부', en: 'Cebu', country: '필리핀', code: 'CEB', tz: 'Asia/Manila', flightMin: 275 },
    { id: 'singapore', city: '싱가포르', en: 'Singapore', country: '싱가포르', code: 'SIN', tz: 'Asia/Singapore', flightMin: 385 },
    { id: 'bali', city: '발리', en: 'Bali', country: '인도네시아', code: 'DPS', tz: 'Asia/Makassar', flightMin: 425 },
    { id: 'guam', city: '괌', en: 'Guam', country: '미국(괌)', code: 'GUM', tz: 'Pacific/Guam', flightMin: 265 },
    { id: 'honolulu', city: '호놀룰루', en: 'Honolulu', country: '미국(하와이)', code: 'HNL', tz: 'Pacific/Honolulu', flightMin: 470 },
    { id: 'losangeles', city: '로스앤젤레스', en: 'Los Angeles', country: '미국 서부', code: 'LAX', tz: 'America/Los_Angeles', flightMin: 660 },
    { id: 'newyork', city: '뉴욕', en: 'New York', country: '미국 동부', code: 'JFK', tz: 'America/New_York', flightMin: 840 },
    { id: 'paris', city: '파리', en: 'Paris', country: '프랑스', code: 'CDG', tz: 'Europe/Paris', flightMin: 870 },
    { id: 'london', city: '런던', en: 'London', country: '영국', code: 'LHR', tz: 'Europe/London', flightMin: 890 },
    { id: 'frankfurt', city: '프랑크푸르트', en: 'Frankfurt', country: '독일', code: 'FRA', tz: 'Europe/Berlin', flightMin: 860 },
    { id: 'sydney', city: '시드니', en: 'Sydney', country: '호주', code: 'SYD', tz: 'Australia/Sydney', flightMin: 605 }
  ];

  /* Intl 이 없을 때 쓰는 근사 오프셋(분). 서머타임은 월 범위로만 어림합니다. */
  var FALLBACK_OFFSETS = {
    'Asia/Seoul': { std: 540 },
    'Asia/Tokyo': { std: 540 },
    'Asia/Taipei': { std: 480 },
    'Asia/Hong_Kong': { std: 480 },
    'Asia/Macau': { std: 480 },
    'Asia/Bangkok': { std: 420 },
    'Asia/Ho_Chi_Minh': { std: 420 },
    'Asia/Manila': { std: 480 },
    'Asia/Singapore': { std: 480 },
    'Asia/Makassar': { std: 480 },
    'Pacific/Guam': { std: 600 },
    'Pacific/Honolulu': { std: -600 },
    'America/Los_Angeles': { std: -480, dst: -420, rule: 'us' },
    'America/New_York': { std: -300, dst: -240, rule: 'us' },
    'Europe/London': { std: 0, dst: 60, rule: 'eu' },
    'Europe/Paris': { std: 60, dst: 120, rule: 'eu' },
    'Europe/Berlin': { std: 60, dst: 120, rule: 'eu' },
    'Europe/Rome': { std: 60, dst: 120, rule: 'eu' },
    'Australia/Sydney': { std: 600, dst: 660, rule: 'au' }
  };

  var TIPS = [
    '도착 첫 3일은 현지 낮에 밖에서 햇빛을 쬐고, 밤에는 어둡고 조용한 환경에서 자세요.',
    '낮잠은 20~30분 이내, 오후 3시 이후에는 자지 않는 것이 좋습니다.',
    '기내에서는 물을 자주 마시고 알코올·카페인은 줄이세요.',
    '동향(동쪽) 비행은 아침 햇빛이, 서향(서쪽) 비행은 저녁 빛이 리듬 적응을 돕습니다.',
    '수면제·멜라토닌은 나라별 규정과 건강 상태에 따라 다르므로 의사·약사와 상담하세요.'
  ];

  /* --------------------------------------------------------------- 도우미 */
  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function originById(id) {
    for (var i = 0; i < ORIGINS.length; i++) if (ORIGINS[i].id === id) return ORIGINS[i];
    return null;
  }
  function destById(id) {
    for (var i = 0; i < DESTINATIONS.length; i++) if (DESTINATIONS[i].id === id) return DESTINATIONS[i];
    return null;
  }

  function parseYmd(str) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(str || '').trim());
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return { y: y, m: mo, d: d };
  }

  function hhmmToMinutes(str) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(str || '').trim());
    if (!m) return null;
    var h = Number(m[1]), mi = Number(m[2]);
    if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
    return h * 60 + mi;
  }

  function minutesToHhmm(total) {
    var t = ((Math.round(total) % 1440) + 1440) % 1440;
    return pad2(Math.floor(t / 60)) + ':' + pad2(t % 60);
  }

  function ymdAdd(da, days) {
    var dt = new Date(Date.UTC(da.y, da.m - 1, da.d + days));
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), wd: dt.getUTCDay() };
  }
  function ymdKey(da) { return da.y + '-' + pad2(da.m) + '-' + pad2(da.d); }
  function ymdLabel(da) { return da.m + '/' + da.d + ' (' + WEEKDAYS[da.wd] + ')'; }

  function minutesText(min) {
    var m = Math.abs(Math.round(min));
    var h = Math.floor(m / 60), r = m % 60;
    if (h && r) return h + '시간 ' + r + '분';
    if (h) return h + '시간';
    return r + '분';
  }

  function utcLabel(offMin) {
    var sign = offMin < 0 ? '-' : '+';
    var abs = Math.abs(offMin);
    var h = Math.floor(abs / 60), m = abs % 60;
    return 'UTC' + sign + h + (m ? ':' + pad2(m) : '');
  }

  /* ------------------------------------------------------------ 시간대 계산 */
  var intlReady = null;
  function hasIntl() {
    if (intlReady !== null) return intlReady;
    try {
      if (typeof Intl === 'undefined' || !Intl || typeof Intl.DateTimeFormat !== 'function') { intlReady = false; return false; }
      var fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', hour: '2-digit' });
      intlReady = !!(fmt && fmt.formatToParts);
    } catch (err) { intlReady = false; }
    return intlReady;
  }

  function fallbackOffset(tz, ms) {
    var info = FALLBACK_OFFSETS[tz];
    if (!info) return 0;
    if (!info.rule) return info.std;
    var month = new Date(ms).getUTCMonth() + 1;
    var dst = false;
    if (info.rule === 'us') dst = month >= 3 && month <= 10;
    else if (info.rule === 'eu') dst = month >= 4 && month <= 9;
    else if (info.rule === 'au') dst = month >= 11 || month <= 3;
    return dst ? info.dst : info.std;
  }

  function intlParts(ms, tz) {
    try {
      var fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
      });
      var arr = fmt.formatToParts(new Date(ms));
      var out = {};
      for (var i = 0; i < arr.length; i++) {
        if (arr[i] && arr[i].type && arr[i].type !== 'literal') out[arr[i].type] = arr[i].value;
      }
      var hour = Number(out.hour);
      if (hour === 24) hour = 0;
      if (!out.year || isNaN(hour)) return null;
      return { y: Number(out.year), m: Number(out.month), d: Number(out.day), hh: hour, mm: Number(out.minute) };
    } catch (err) { return null; }
  }

  /* UTC 기준 분 오프셋. 서머타임은 지정한 시각의 IANA 규칙으로 자동 결정됩니다. */
  function tzOffsetMinutes(tz, ms) {
    var time = ms instanceof Date ? ms.getTime() : Number(ms);
    if (hasIntl()) {
      var p = intlParts(time, tz);
      if (p) {
        var asUTC = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, 0);
        var whole = Math.floor(time / 60000) * 60000;
        return Math.round((asUTC - whole) / 60000);
      }
    }
    return fallbackOffset(tz, time);
  }

  function zonedParts(ms, tz) {
    var time = ms instanceof Date ? ms.getTime() : Number(ms);
    var p = hasIntl() ? intlParts(time, tz) : null;
    if (!p) {
      var off = fallbackOffset(tz, time);
      var d = new Date(time + off * 60000);
      p = { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), hh: d.getUTCHours(), mm: d.getUTCMinutes() };
    }
    p.wd = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
    return p;
  }

  /* 지정한 시간대의 '벽시계 날짜·시각'을 UTC 밀리초로 바꿉니다. */
  function wallToUtcMs(dateStr, timeStr, tz) {
    var da = parseYmd(dateStr);
    var min = hhmmToMinutes(timeStr);
    if (!da || min === null) return null;
    var naive = Date.UTC(da.y, da.m - 1, da.d, Math.floor(min / 60), min % 60, 0);
    var off1 = tzOffsetMinutes(tz, naive);
    var utc = naive - off1 * 60000;
    var off2 = tzOffsetMinutes(tz, utc);
    if (off2 !== off1) utc = naive - off2 * 60000;
    return utc;
  }

  /* 도착지 오프셋 − 출발지 오프셋(분)을 24시간 원에서 짧은 쪽으로 동/서 판별.
     east = 동향(몸의 리듬을 앞당김, advance) / west = 서향(리듬을 늦춤, delay). */
  function classifyShift(diffMinutes) {
    var diff = Math.round(Number(diffMinutes) || 0);
    var adv = ((diff % 1440) + 1440) % 1440;
    if (adv === 0) return { direction: 'none', shiftMinutes: 0, advanceMinutes: 0 };
    if (adv <= 720) return { direction: 'east', shiftMinutes: adv, advanceMinutes: adv };
    return { direction: 'west', shiftMinutes: 1440 - adv, advanceMinutes: -(1440 - adv) };
  }

  function directionLabel(dir) {
    if (dir === 'east') return '동향(동쪽) 비행';
    if (dir === 'west') return '서향(서쪽) 비행';
    return '시차 없음';
  }

  function directionSummary(dir, shiftMinutes) {
    if (dir === 'east') {
      return '동향(동쪽) 비행 — 몸의 시계를 앞당겨야(phase advance) 해요. 출발 며칠 전부터 취침·기상을 30~60분씩 앞당기고, 도착 후에는 아침 햇빛을 쬐며 저녁 늦은 빛을 줄이세요.';
    }
    if (dir === 'west') {
      return '서향(서쪽) 비행 — 몸의 시계를 늦춰야(phase delay) 해요. 출발 며칠 전부터 취침·기상을 30~60분씩 늦추고, 도착 후에는 저녁까지 밝은 빛을 쬐며 이른 아침 빛을 가리세요.';
    }
    return '한국과 시차가 없는 시간대예요. 평소 수면 시간을 그대로 유지하면 됩니다.';
  }

  function diffText(diffMinutes, destOffsetMin) {
    var diff = Math.round(diffMinutes);
    if (diff === 0) return '시차 없음 (한국과 같은 시간대 · ' + utcLabel(destOffsetMin) + ')';
    var span = minutesText(Math.abs(diff));
    return '한국보다 ' + span + (diff > 0 ? ' 빠름' : ' 느림') + ' · 현지 ' + utcLabel(destOffsetMin);
  }

  /* 비행 구간(depUtc~arrUtc) 안에서 도착지 현지 '밤'(취침~기상)과 겹치는 구간.
     45분 이상 겹칠 때만 기내 수면 추천 구간으로 안내합니다. */
  function destNightOverlaps(depUtc, arrUtc, tz, bedM, wakeM) {
    var sleepLen = ((wakeM - bedM) + 1440) % 1440;
    if (sleepLen <= 0) return [];
    var startP = zonedParts(depUtc, tz);
    var endP = zonedParts(arrUtc, tz);
    var d0 = { y: startP.y, m: startP.m, d: startP.d };
    var days = Math.round((Date.UTC(endP.y, endP.m - 1, endP.d) - Date.UTC(startP.y, startP.m - 1, startP.d)) / 86400000);
    var out = [];
    for (var i = -1; i <= days; i++) {
      var da = ymdAdd(d0, i);
      var nightStart = wallToUtcMs(ymdKey(da), minutesToHhmm(bedM), tz);
      if (nightStart === null) continue;
      var nightEnd = nightStart + sleepLen * 60000;
      var s = Math.max(depUtc, nightStart), e = Math.min(arrUtc, nightEnd);
      if (e - s >= 45 * 60000) out.push({ startUtc: s, endUtc: e });
    }
    out.sort(function (a, b) { return a.startUtc - b.startUtc; });
    var merged = [];
    for (var j = 0; j < out.length; j++) {
      var last = merged[merged.length - 1];
      if (last && out[j].startUtc <= last.endUtc) {
        if (out[j].endUtc > last.endUtc) last.endUtc = out[j].endUtc;
      } else {
        merged.push({ startUtc: out[j].startUtc, endUtc: out[j].endUtc });
      }
    }
    return merged;
  }

  /* ------------------------------------------------------------ 스케줄 계산 */
  function lightItem(dir, wakeMin, bedMin, prefix) {
    if (dir === 'east') {
      return [
        { kind: 'light', label: '아침 햇빛', time: minutesToHhmm(wakeMin) + '~' + minutesToHhmm(wakeMin + 60),
          note: (prefix || '') + '기상 후 30~60분 밝은 낮빛(산책·창가). 몸의 시계를 앞당깁니다.' },
        { kind: 'light', label: '저녁 빛 차단', time: minutesToHhmm(bedMin - 150) + '~' + minutesToHhmm(bedMin),
          note: '취침 2~3시간 전부터 밝은 빛·스마트폰 화면을 줄이세요.' }
      ];
    }
    if (dir === 'west') {
      return [
        { kind: 'light', label: '저녁 햇빛', time: minutesToHhmm(bedMin - 180) + '~' + minutesToHhmm(bedMin - 30),
          note: (prefix || '') + '저녁까지 밝은 빛을 쬐어 리듬을 늦춥니다.' },
        { kind: 'light', label: '아침 빛 차단', time: minutesToHhmm(wakeMin) + '~' + minutesToHhmm(wakeMin + 90),
          note: '이른 아침 햇빛은 선글라스·커튼으로 가리세요.' }
      ];
    }
    return [
      { kind: 'light', label: '햇빛', time: minutesToHhmm(wakeMin) + '~' + minutesToHhmm(wakeMin + 60),
        note: '오전 햇빛을 30분 정도 쬐면 수면 리듬 유지에 좋습니다.' }
    ];
  }

  function buildPlan(opts) {
    var o = opts || {};
    var origin = originById(o.originId) || ORIGINS[0];
    var dest = destById(o.destId) || DESTINATIONS[0];
    var originTz = origin.tz, destTz = dest.tz;

    var depMin = hhmmToMinutes(o.depTime);
    var bedM = hhmmToMinutes(o.bedTime);
    var wakeM = hhmmToMinutes(o.wakeTime);
    if (!parseYmd(o.depDate) || depMin === null) return { ok: false, error: '출발 날짜와 시각을 입력해 주세요.' };
    if (bedM === null || wakeM === null) return { ok: false, error: '평소 취침·기상 시각을 입력해 주세요.' };
    var sleepLen = ((wakeM - bedM) + 1440) % 1440;
    if (sleepLen < 180 || sleepLen > 840) return { ok: false, error: '평소 취침·기상 시각을 확인해 주세요. 수면 시간이 3~14시간이 되게 넣어 주세요.' };

    var depUtc = wallToUtcMs(o.depDate, o.depTime, originTz);
    if (depUtc === null) return { ok: false, error: '출발 시각을 확인해 주세요.' };

    var flightMin = null, arrUtc = null;
    if (o.arrivalMode === 'duration') {
      var dh = Number(o.durH), dm = Number(o.durM);
      if (!isFinite(dh) || !isFinite(dm) || dh < 0 || dm < 0 || (dh === 0 && dm === 0)) {
        return { ok: false, error: '비행 시간(시간·분)을 입력해 주세요.' };
      }
      flightMin = Math.round(dh * 60 + dm);
      if (flightMin > 60 * 30) return { ok: false, error: '비행 시간이 30시간을 넘습니다. 다시 확인해 주세요.' };
      arrUtc = depUtc + flightMin * 60000;
    } else {
      arrUtc = wallToUtcMs(o.arrDate, o.arrTime, destTz);
      if (arrUtc === null) return { ok: false, error: '도착 날짜와 현지 시각을 입력해 주세요.' };
      flightMin = Math.round((arrUtc - depUtc) / 60000);
      if (flightMin <= 0) return { ok: false, error: '도착 시각이 출발 시각보다 빨라요. 도착 날짜·시각을 확인해 주세요.' };
      if (flightMin > 60 * 30) return { ok: false, error: '비행 시간이 30시간을 넘습니다. 도착 날짜를 확인해 주세요.' };
    }

    var depP = zonedParts(depUtc, originTz);
    var arrP = zonedParts(arrUtc, destTz);
    var offOrg = tzOffsetMinutes(originTz, depUtc);
    var offDest = tzOffsetMinutes(destTz, arrUtc);
    var diffMin = offDest - offOrg;
    var cls = classifyShift(diffMin);
    var dir = cls.direction;
    var advance = cls.advanceMinutes; /* east + / west - */
    var flightText = minutesText(flightMin);

    /* ---- 출발 전: 출발 2일 전, 1일 전, 출발일 (한국 시간) */
    var depDate = { y: depP.y, m: depP.m, d: depP.d, wd: depP.wd };
    var preCaps = [30, 60, 90]; /* 출발 2일 전·1일 전·출발일 누적 앞당김/늦춤(분) */
    var days = [];

    for (var k = 2; k >= 0; k--) {
      var da = ymdAdd(depDate, -k);
      var cum = 0;
      if (dir !== 'none') {
        var mag = Math.min(preCaps[2 - k], cls.shiftMinutes);
        cum = advance > 0 ? mag : -mag;
      }
      var wakeT = wakeM - cum;
      var bedT = bedM - cum;
      var preItems = [];
      var wakeNote = cum > 0 ? '평소보다 ' + cum + '분 이른 기상' : (cum < 0 ? '평소보다 ' + (-cum) + '분 늦은 기상' : '평소 기상 시각');
      var bedNote = cum > 0 ? '평소보다 ' + cum + '분 이른 취침' : (cum < 0 ? '평소보다 ' + (-cum) + '분 늦은 취침' : '평소 취침 시각');
      if (dir !== 'none') bedNote += ' · 하루 30~60분씩 옮기는 것이 안전합니다.';

      preItems.push({ kind: 'wake', label: '기상', time: minutesToHhmm(wakeT), note: wakeNote });
      var lights = lightItem(dir, wakeT, bedT, '');
      for (var l = 0; l < lights.length; l++) preItems.push(lights[l]);
      preItems.push({ kind: 'caffeine', label: '카페인 마감', time: minutesToHhmm(bedT - 360),
        note: '이 시각 이후 커피·에너지드링크·콜라·녹차를 피하세요(카페인 반감기 5~6시간).' });
      preItems.push({ kind: 'sleep', label: '취침', time: minutesToHhmm(bedT), note: bedNote });
      if (k === 0) {
        preItems.push({ kind: 'flight', label: '출발', time: String(o.depTime) + ' (' + origin.code + ')',
          note: '도착 ' + arrP.m + '/' + arrP.d + ' ' + pad2(arrP.hh) + ':' + pad2(arrP.mm) + ' 현지 시각 (' + dest.code + ') · 비행 ' + flightText });
      }
      days.push({
        kind: 'pre',
        badge: k === 2 ? '출발 2일 전' : (k === 1 ? '출발 1일 전' : '출발일'),
        dateLabel: ymdLabel(da),
        zoneLabel: '한국 시간 (KST)',
        items: preItems
      });
    }

    /* ---- 비행 중 (기내 수면 추천 구간) */
    var flightItems = [];
    var nights = destNightOverlaps(depUtc, arrUtc, destTz, bedM, wakeM);
    if (nights.length) {
      for (var n = 0; n < nights.length; n++) {
        var blk = nights[n];
        var sP = zonedParts(blk.startUtc, destTz), eP = zonedParts(blk.endUtc, destTz);
        var sO = zonedParts(blk.startUtc, originTz), eO = zonedParts(blk.endUtc, originTz);
        flightItems.push({
          kind: 'sleep', label: nights.length > 1 ? '기내 수면 ' + (n + 1) : '기내 수면',
          time: '현지 ' + pad2(sP.hh) + ':' + pad2(sP.mm) + '~' + pad2(eP.hh) + ':' + pad2(eP.mm) +
                ' · 한국 ' + pad2(sO.hh) + ':' + pad2(sO.mm) + '~' + pad2(eO.hh) + ':' + pad2(eO.mm),
          note: '수면 ' + minutesText((blk.endUtc - blk.startUtc) / 60000) + ' — 도착지 현지 밤 시간에 맞춰 자면 적응이 빠릅니다.'
        });
        var cafUtc = blk.startUtc - 360 * 60000;
        var cafP = zonedParts(cafUtc, destTz), cafO = zonedParts(cafUtc, originTz);
        flightItems.push({
          kind: 'caffeine', label: '카페인 마감',
          time: '한국 ' + pad2(cafO.hh) + ':' + pad2(cafO.mm) + ' · 현지 ' + pad2(cafP.hh) + ':' + pad2(cafP.mm),
          note: '기내 수면 시작 6시간 전부터 커피·알코올을 줄이고 물을 마시세요.'
        });
      }
    } else {
      flightItems.push({
        kind: 'sleep', label: '기내 수면', time: '해당 없음',
        note: '비행 시간이 도착지 밤 시간과 겹치지 않아요. 기내에서 억지로 자지 말고, 도착 후 현지 밤에 푹 자는 것이 좋습니다.'
      });
    }
    flightItems.push({
      kind: 'light', label: '기내 환경', time: '탑승 중',
      note: '기내 조명이 켜지면 도착지 기준 낮, 꺼지면 밤이라고 생각하세요. 알코올·카페인은 줄이고 물을 자주 마시세요.'
    });
    days.push({
      kind: 'inflight',
      badge: '비행 중',
      dateLabel: '탑승 ' + flightText,
      zoneLabel: '현지·한국 시각 함께 표시',
      items: flightItems
    });

    /* ---- 도착일 + 도착 후 3일 (현지 시간) */
    var arrDate = { y: arrP.y, m: arrP.m, d: arrP.d, wd: arrP.wd };
    var arrMin = arrP.hh * 60 + arrP.mm;

    var arrItems = [];
    arrItems.push({
      kind: 'flight', label: '도착', time: pad2(arrP.hh) + ':' + pad2(arrP.mm) + ' (' + dest.code + ')',
      note: '현지 ' + ymdLabel(arrDate) + ' · 출발 ' + o.depTime + ' KST + ' + flightText
    });
    if (arrMin >= 360 && arrMin < 1080) {
      arrItems.push({
        kind: 'light', label: '도착 직후 햇빛', time: '도착 후 30분 이상',
        note: dir === 'east'
          ? '야외에서 밝은 낮빛을 30분 이상 쬐면 몸의 시계가 빨리 현지에 맞춰집니다.'
          : '가능한 한 낮 시간에 밖에서 시간을 보내고, 저녁까지 밝은 빛을 쬐세요.'
      });
    } else {
      arrItems.push({
        kind: 'light', label: '야간 도착', time: '도착~기상',
        note: '도착지가 밤이면 밝은 곳을 피하고 바로 취침 준비를 하세요. 다음 날 아침 햇빛을 꼭 쬐세요.'
      });
    }
    arrItems.push({ kind: 'caffeine', label: '카페인 마감', time: minutesToHhmm(bedM - 360),
      note: '현지 취침 6시간 전부터 카페인을 피하세요.' });
    arrItems.push({ kind: 'sleep', label: '취침', time: minutesToHhmm(bedM),
      note: arrMin >= bedM - 60 ? '도착이 늦은 편이니 도착 후 밝은 곳을 피하고 바로 잠자리에 드세요.' : '도착 첫날은 현지 밤 시간에 맞춰 자는 것이 가장 중요합니다. 낮잠은 20~30분 이내, 오후 늦게는 피하세요.' });
    days.push({
      kind: 'arrival',
      badge: '도착일',
      dateLabel: ymdLabel(arrDate),
      zoneLabel: '현지 시간',
      items: arrItems
    });

    for (var p = 1; p <= 3; p++) {
      var pda = ymdAdd(arrDate, p);
      var postItems = [];
      postItems.push({ kind: 'wake', label: '기상', time: minutesToHhmm(wakeM),
        note: p === 1 ? '도착 다음 날 — 늦잠 대신 현지 기상 시각에 맞춰 일어나세요.' : '현지 기상 시각을 유지하세요.' });
      var plights = lightItem(dir, wakeM, bedM, '');
      for (var q = 0; q < plights.length; q++) postItems.push(plights[q]);
      postItems.push({ kind: 'caffeine', label: '카페인 마감', time: minutesToHhmm(bedM - 360),
        note: '이 시각 이후 카페인을 피하면 잠드는 힘이 빨라집니다.' });
      postItems.push({ kind: 'sleep', label: '취침', time: minutesToHhmm(bedM),
        note: '현지 취침 시각에 맞춰 잠자리에 드세요. 낮잠은 20~30분 이내, 오후 3시 이후는 피하세요.' });
      days.push({
        kind: 'post',
        badge: '도착 +' + p + '일',
        dateLabel: ymdLabel(pda),
        zoneLabel: '현지 시간',
        items: postItems
      });
    }

    var plan = {
      ok: true,
      updated: UPDATED,
      origin: origin,
      dest: dest,
      dep: { y: depP.y, m: depP.m, d: depP.d, hh: depP.hh, mm: depP.mm, wd: depP.wd, date: o.depDate, time: o.depTime, utc: depUtc },
      arr: { y: arrP.y, m: arrP.m, d: arrP.d, hh: arrP.hh, mm: arrP.mm, wd: arrP.wd, utc: arrUtc },
      flightMin: flightMin,
      flightText: flightText,
      diffMin: diffMin,
      diffText: diffText(diffMin, offDest),
      originOffset: offOrg,
      destOffset: offDest,
      direction: dir,
      directionLabel: directionLabel(dir),
      directionText: directionSummary(dir, cls.shiftMinutes),
      shiftMin: cls.shiftMinutes,
      advanceMin: advance,
      sleepLen: sleepLen,
      bedTime: o.bedTime,
      wakeTime: o.wakeTime,
      days: days,
      tips: TIPS
    };
    plan.summary = summaryText(plan);
    return plan;
  }

  function summaryText(plan) {
    if (!plan || !plan.ok) return '';
    var lines = [];
    lines.push('[에어픽 시차 적응 플래너] ' + plan.origin.label.split(' · ')[0] + '(' + plan.origin.code + ') → ' + plan.dest.city + '(' + plan.dest.code + ')');
    lines.push('출발 ' + plan.dep.y + '-' + pad2(plan.dep.m) + '-' + pad2(plan.dep.d) + ' ' + plan.dep.time + ' (KST) · 도착 ' +
      plan.arr.m + '/' + plan.arr.d + ' ' + pad2(plan.arr.hh) + ':' + pad2(plan.arr.mm) + ' 현지 · 비행 ' + plan.flightText);
    lines.push('시차: ' + plan.diffText + ' / ' + plan.directionLabel);
    lines.push('평소 취침 ' + plan.bedTime + ' ~ 기상 ' + plan.wakeTime);
    lines.push('');
    for (var i = 0; i < plan.days.length; i++) {
      var day = plan.days[i];
      lines.push('■ ' + day.badge + ' ' + day.dateLabel + ' · ' + day.zoneLabel);
      for (var j = 0; j < day.items.length; j++) {
        var it = day.items[j];
        lines.push('  ' + it.label + ' ' + it.time + (it.note ? ' — ' + it.note : ''));
      }
    }
    lines.push('');
    lines.push(plan.directionText);
    lines.push('기준일 ' + UPDATED + ' · 에어픽 여행 도구 travel.html#jetlag-planner');
    return lines.join('\n');
  }

  var api = {
    UPDATED: UPDATED,
    ORIGIN_KEY: ORIGIN_KEY,
    DEST_KEY: DEST_KEY,
    ORIGINS: ORIGINS,
    DESTINATIONS: DESTINATIONS,
    TIPS: TIPS,
    originById: originById,
    destById: destById,
    parseYmd: parseYmd,
    hhmmToMinutes: hhmmToMinutes,
    minutesToHhmm: minutesToHhmm,
    minutesText: minutesText,
    ymdAdd: ymdAdd,
    ymdKey: ymdKey,
    ymdLabel: ymdLabel,
    utcLabel: utcLabel,
    tzOffsetMinutes: tzOffsetMinutes,
    zonedParts: zonedParts,
    wallToUtcMs: wallToUtcMs,
    classifyShift: classifyShift,
    directionLabel: directionLabel,
    diffText: diffText,
    destNightOverlaps: destNightOverlaps,
    buildPlan: buildPlan,
    summaryText: summaryText
  };
  g.JetLag = api;

  /* ============================================================ 화면 연결 */
  var state = { arrivalMode: 'arrival', arrTouched: false, plan: null, modalId: '' };
  var lastFocus = null;
  var statusTimer = null;

  function el(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function setCopyStatus(message) {
    var box = el('jl-copy-status');
    if (!box) return;
    if (statusTimer) { clearTimeout(statusTimer); statusTimer = null; }
    box.textContent = message || '';
    if (message) statusTimer = setTimeout(function () { box.textContent = ''; }, 6000);
  }

  function loadChoice(key, fallback, isValid) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return fallback;
      var raw = localStorage.getItem(key);
      return raw && isValid(raw) ? raw : fallback;
    } catch (err) { return fallback; }
  }
  function saveChoice(key, value) {
    try { if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem(key, value); } catch (err) { /* 무시 */ }
  }

  function todayKst() {
    var p = zonedParts(Date.now(), 'Asia/Seoul');
    return p.y + '-' + pad2(p.m) + '-' + pad2(p.d);
  }

  function readForm() {
    return {
      originId: el('jl-origin') ? el('jl-origin').value : 'seoul',
      destId: el('jl-dest') ? el('jl-dest').value : 'newyork',
      depDate: el('jl-dep-date') ? el('jl-dep-date').value : '',
      depTime: el('jl-dep-time') ? el('jl-dep-time').value : '',
      arrivalMode: state.arrivalMode,
      arrDate: el('jl-arr-date') ? el('jl-arr-date').value : '',
      arrTime: el('jl-arr-time') ? el('jl-arr-time').value : '',
      durH: el('jl-dur-h') ? el('jl-dur-h').value : '',
      durM: el('jl-dur-m') ? el('jl-dur-m').value : '',
      bedTime: el('jl-bed') ? el('jl-bed').value : '',
      wakeTime: el('jl-wake') ? el('jl-wake').value : ''
    };
  }

  /* 도착 도시 미리보기: 시차(대표 시각 기준)와 대표 비행시간 안내 */
  function updateDestHint() {
    var hint = el('jl-dest-hint');
    var dest = el('jl-dest') ? destById(el('jl-dest').value) : null;
    if (!hint || !dest) return;
    var depTime = el('jl-dep-time') && el('jl-dep-time').value ? el('jl-dep-time').value : '10:00';
    var depDate = el('jl-dep-date') && el('jl-dep-date').value ? el('jl-dep-date').value : todayKst();
    var depUtc = wallToUtcMs(depDate, depTime, 'Asia/Seoul');
    var arrUtc = (depUtc === null ? Date.now() : depUtc) + dest.flightMin * 60000;
    var offDest = tzOffsetMinutes(dest.tz, arrUtc);
    var diff = offDest - 540;
    var cls = classifyShift(diff);
    hint.textContent = dest.city + ' (' + dest.code + ', ' + dest.country + ') · ' +
      (diff === 0 ? '시차 없음' : diffText(diff, offDest).replace(' · 현지 ' + utcLabel(offDest), '')) + ' · ' +
      directionLabel(cls.direction) + ' · 대표 비행 ' + minutesText(dest.flightMin);
  }

  function fillArrivalFromDuration() {
    var dest = el('jl-dest') ? destById(el('jl-dest').value) : null;
    var depDate = el('jl-dep-date') ? el('jl-dep-date').value : '';
    var depTime = el('jl-dep-time') ? el('jl-dep-time').value : '';
    var arrDateEl = el('jl-arr-date'), arrTimeEl = el('jl-arr-time');
    if (!dest || !arrDateEl || !arrTimeEl) return;
    var depUtc = wallToUtcMs(depDate, depTime, 'Asia/Seoul');
    if (depUtc === null) return;
    var arrP = zonedParts(depUtc + dest.flightMin * 60000, dest.tz);
    arrDateEl.value = arrP.y + '-' + pad2(arrP.m) + '-' + pad2(arrP.d);
    arrTimeEl.value = pad2(arrP.hh) + ':' + pad2(arrP.mm);
  }

  function fillDurationFromDest() {
    var dest = el('jl-dest') ? destById(el('jl-dest').value) : null;
    if (!dest) return;
    var hEl = el('jl-dur-h'), mEl = el('jl-dur-m');
    if (hEl) hEl.value = String(Math.floor(dest.flightMin / 60));
    if (mEl) mEl.value = String(dest.flightMin % 60);
  }

  function itemsHtml(items) {
    var out = '';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      out += '<li class="jl__item jl__item--' + esc(it.kind) + '">' +
        '<span class="jl__k">' + esc(it.label) + '</span>' +
        '<span class="jl__body"><strong class="jl__time">' + esc(it.time) + '</strong>' +
        (it.note ? '<span class="jl__note">' + esc(it.note) + '</span>' : '') + '</span></li>';
    }
    return out;
  }

  function renderResult(plan) {
    var box = el('jl-result');
    if (!box) return;
    if (!plan || !plan.ok) {
      box.innerHTML = '<p class="result__empty">' + esc((plan && plan.error) || '입력값을 확인해 주세요.') + '</p>';
      return;
    }
    var dirClass = plan.direction === 'east' ? 'jl__badge--east' : (plan.direction === 'west' ? 'jl__badge--west' : 'jl__badge--none');
    var html = '';
    html += '<p class="result__label">시차 적응 플래너 · 기준일 ' + esc(UPDATED) + '</p>';
    html += '<p class="result__big">' + esc(plan.diffText) + '</p>';
    html += '<p class="result__sub">' + esc(plan.origin.label + ' → ' + plan.dest.city + ' (' + plan.dest.code + ')') + '</p>';
    html += '<p class="jl__badge ' + dirClass + '">' + esc(plan.directionLabel) + (plan.direction === 'none' ? '' : ' · 조정 ' + esc(minutesText(plan.shiftMin))) + '</p>';
    html += '<ul class="result__lines">' +
      '<li><span>출발</span><strong>' + esc(plan.dep.y + '-' + pad2(plan.dep.m) + '-' + pad2(plan.dep.d) + ' ' + plan.dep.time + ' (KST)') + '</strong></li>' +
      '<li><span>도착 (현지)</span><strong>' + esc(plan.arr.m + '/' + plan.arr.d + ' ' + pad2(plan.arr.hh) + ':' + pad2(plan.arr.mm) + ' (' + plan.dest.code + ')') + '</strong></li>' +
      '<li><span>비행 시간</span><strong>' + esc(plan.flightText) + '</strong></li>' +
      '<li><span>몸의 시계 조정</span><strong>' + esc(plan.direction === 'none' ? '필요 없음' : (plan.direction === 'east' ? '앞당기기' : '늦추기') + ' (' + minutesText(plan.shiftMin) + ')') + '</strong></li>' +
      '</ul>';

    html += '<h3 class="result__title">일자별 수면 스케줄</h3>';
    html += '<div class="jl__days">';
    for (var i = 0; i < plan.days.length; i++) {
      var day = plan.days[i];
      html += '<article class="jl__day jl__day--' + esc(day.kind) + '">' +
        '<header class="jl__dayhead"><h4 class="jl__daybadge">' + esc(day.badge) + '</h4>' +
        '<span class="jl__date">' + esc(day.dateLabel) + '</span>' +
        '<span class="jl__zone">' + esc(day.zoneLabel) + '</span></header>' +
        '<ul class="jl__items">' + itemsHtml(day.items) + '</ul>' +
        '</article>';
    }
    html += '</div>';

    html += '<h3 class="result__title">적응 요령</h3>';
    html += '<ul class="jl__tips">';
    for (var t = 0; t < plan.tips.length; t++) html += '<li>' + esc(plan.tips[t]) + '</li>';
    html += '</ul>';
    box.innerHTML = html;
  }

  function render() {
    state.plan = buildPlan(readForm());
    renderResult(state.plan);
  }

  function copySummary() {
    var plan = state.plan;
    if (!plan || !plan.ok) { setCopyStatus('복사할 스케줄이 없습니다. 입력값을 확인해 주세요.'); return; }
    var text = plan.summary;
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        setCopyStatus(ok ? '요약을 복사했습니다. 카톡·메모에 붙여넣으세요.' : '복사하지 못했습니다. 브라우저 주소창에서 허용 여부를 확인해 주세요.');
      } catch (err) {
        setCopyStatus('복사하지 못했습니다. 스케줄을 길게 눌러 직접 복사해 주세요.');
      }
    }
    if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        setCopyStatus('요약을 복사했습니다. 카톡·메모에 붙여넣으세요.');
      }, fallback);
    } else {
      fallback();
    }
  }

  function shareSummary() {
    var plan = state.plan;
    if (!plan || !plan.ok) { setCopyStatus('공유할 스케줄이 없습니다. 입력값을 확인해 주세요.'); return; }
    var text = plan.summary;
    function done(result) {
      setCopyStatus(result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '요약을 복사했습니다. 카톡·메모에 붙여넣으세요.'
        : '복사하지 못했습니다. 스케줄을 길게 눌러 직접 복사해 주세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 시차 적응·수면 스케줄', text: text }, done);
    } else if (g.AirPickShare && g.AirPickShare.copyText) {
      g.AirPickShare.copyText(text, function (ok) { done(ok ? 'copied' : 'failed'); });
    } else if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done('copied'); }, function () { done('failed'); });
    } else {
      done('failed');
    }
  }

  function fillSelect(select, items, labelFn) {
    if (!select) return;
    select.innerHTML = items.map(function (it) {
      return '<option value="' + esc(it.id) + '">' + esc(labelFn(it)) + '</option>';
    }).join('');
  }

  function setMode(mode) {
    if (mode !== 'arrival' && mode !== 'duration') return;
    state.arrivalMode = mode;
    var box = el('jl-mode');
    if (box) {
      var btns = box.querySelectorAll('[data-jl-mode]');
      for (var i = 0; i < btns.length; i++) {
        var on = btns[i].getAttribute('data-jl-mode') === mode;
        btns[i].classList.toggle('is-active', on);
        btns[i].setAttribute('aria-checked', on ? 'true' : 'false');
      }
    }
    var fArr = el('jl-arrival-fields'), fDur = el('jl-duration-fields');
    if (fArr) fArr.hidden = mode !== 'arrival';
    if (fDur) fDur.hidden = mode !== 'duration';
    if (mode === 'duration') fillDurationFromDest();
    render();
  }

  function init() {
    var form = el('jl-form');
    if (!form) return;

    fillSelect(el('jl-origin'), ORIGINS, function (o) { return o.label; });
    fillSelect(el('jl-dest'), DESTINATIONS, function (d) { return d.city + ' (' + d.code + ') · ' + d.country; });

    var originSel = el('jl-origin'), destSel = el('jl-dest');
    if (originSel) originSel.value = loadChoice(ORIGIN_KEY, 'seoul', function (v) { return !!originById(v); });
    if (destSel) destSel.value = loadChoice(DEST_KEY, 'newyork', function (v) { return !!destById(v); });

    var depDate = el('jl-dep-date');
    if (depDate && !depDate.value) depDate.value = todayKst();
    var depTime = el('jl-dep-time');
    if (depTime && !depTime.value) depTime.value = '10:00';
    var bed = el('jl-bed');
    if (bed && !bed.value) bed.value = '23:30';
    var wake = el('jl-wake');
    if (wake && !wake.value) wake.value = '07:00';

    fillDurationFromDest();
    if (!state.arrTouched) fillArrivalFromDuration();
    updateDestHint();
    setMode('arrival');

    if (originSel) originSel.addEventListener('change', function () {
      saveChoice(ORIGIN_KEY, originSel.value);
      render();
    });
    if (destSel) destSel.addEventListener('change', function () {
      saveChoice(DEST_KEY, destSel.value);
      fillDurationFromDest();
      if (!state.arrTouched) fillArrivalFromDuration();
      updateDestHint();
      render();
    });
    if (depDate) depDate.addEventListener('change', function () {
      if (!state.arrTouched) fillArrivalFromDuration();
      updateDestHint();
      render();
    });
    if (depTime) depTime.addEventListener('change', function () {
      if (!state.arrTouched) fillArrivalFromDuration();
      updateDestHint();
      render();
    });

    var arrDateEl = el('jl-arr-date'), arrTimeEl = el('jl-arr-time');
    function markArrTouched() { state.arrTouched = true; render(); }
    if (arrDateEl) arrDateEl.addEventListener('change', markArrTouched);
    if (arrTimeEl) arrTimeEl.addEventListener('change', markArrTouched);

    var durH = el('jl-dur-h'), durM = el('jl-dur-m');
    if (durH) durH.addEventListener('input', render);
    if (durM) durM.addEventListener('input', render);

    if (bed) bed.addEventListener('change', render);
    if (wake) wake.addEventListener('change', render);

    var modeBox = el('jl-mode');
    if (modeBox) {
      modeBox.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== modeBox && !(target.getAttribute && target.getAttribute('data-jl-mode'))) target = target.parentNode;
        if (!target || target === modeBox) return;
        setMode(target.getAttribute('data-jl-mode'));
      });
    }

    form.addEventListener('submit', function (event) { event.preventDefault(); });

    var copyBtn = el('jl-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('jl-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);

    var resetBtn = el('jl-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.arrTouched = false;
        if (originSel) originSel.value = 'seoul';
        if (destSel) destSel.value = 'newyork';
        if (depDate) depDate.value = todayKst();
        if (depTime) depTime.value = '10:00';
        if (bed) bed.value = '23:30';
        if (wake) wake.value = '07:00';
        fillDurationFromDest();
        fillArrivalFromDuration();
        updateDestHint();
        setCopyStatus('');
        render();
      });
    }
  }

  api.copySummary = copySummary;
  api.shareSummary = shareSummary;
  g.JetLagUI = { init: init, state: state, render: render, setMode: setMode, copySummary: copySummary, shareSummary: shareSummary };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
