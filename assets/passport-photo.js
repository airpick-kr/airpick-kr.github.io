/* =========================================================================
   에어픽(AirPick) · 여권 사진 규격 체크·픽셀 환산기 (PassportPhoto)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickPassportPhoto)과 화면 연결(PassportPhotoUI)을 나눠 둡니다.
     규격 상수·판정은 tests/passport-photo.test.js 에서 검증합니다.
   · 공식 기준(2026-12-28 확인, 외교부 여권안내 passport.go.kr):
       - 「여권 사진」(menuPos=32, 2022.10 개정): 크기 가로 3.5cm × 세로 4.5cm,
         머리 길이(정수리 — 머리카락을 제외한 머리 최상부 — 부터 턱까지) 3.2~3.6cm,
         배경은 균일하고 잉크 자국이 없는 흰색·테두리 없음, 여권발급 신청일 전
         6개월 이내 촬영, 천연색 상반신 정면, 편집 프로그램·필터·AI 활용 편집·
         가공·합성·창조 제작물 불가, 인화지에 선명하게(해상도 300DPI 권장).
       - 「온라인용 사진파일 안내」(menuPos=12): 파일 크기 500KB 이하, 형식 JPG/JPEG,
         가로 413 × 세로 531 pixel 권장(가로 395~431 pixel, 세로 507~550 pixel 이내만
         업로드 가능), 해상도 300dpi 권장, 6개월 이내 촬영.
       - 머리 길이는 온라인 파일도 '가로 3.5cm × 세로 4.5cm로 인화했다는 가정' 아래
         3.2~3.6cm가 되도록 촬영해야 합니다(온라인용 사진파일 안내).
   · 사진 규격(숫자)만 계산합니다. 배경·표정·복장·안경 등은 공식 안내 표와 셀프 체크,
     접수처(외교부·지자체 여권민원실) 판단이 우선입니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-28';
  var PHOTO_W = 35;        /* mm */
  var PHOTO_H = 45;        /* mm */
  var HEAD_MIN = 32;       /* mm */
  var HEAD_MAX = 36;       /* mm */
  var MONTH_MAX = 6;       /* 개월 */
  var DPI_RECOMMEND = 300;
  var DPI_FLOOR = 250;
  var KB_SOFT = 450;       /* 500KB 한도에 가까운지 */
  var ONLINE = {
    w: 413, h: 531,
    wMin: 395, wMax: 431,
    hMin: 507, hMax: 550,
    kbMax: 500,
    dpi: 300
  };

  /* 3.5×4.5cm 인화 기준 해상도별 픽셀 (반올림 — 413×531 은 외교부 권장값) */
  var DPI_TABLE = [
    { dpi: 200, w: 276, h: 354 },
    { dpi: 300, w: 413, h: 531 },
    { dpi: 350, w: 482, h: 620 },
    { dpi: 600, w: 827, h: 1063 }
  ];

  var FORMATS = [
    { id: 'jpg', label: 'JPG / JPEG' },
    { id: 'png', label: 'PNG' },
    { id: 'heic', label: 'HEIC' },
    { id: 'pdf', label: 'PDF' }
  ];

  var FACTS = {
    widthCm: '3.5cm',
    heightCm: '4.5cm',
    headMinCm: '3.2cm',
    headMaxCm: '3.6cm',
    months: '6개월',
    onlineW: 413,
    onlineH: 531,
    onlineWMin: 395,
    onlineWMax: 431,
    onlineHMin: 507,
    onlineHMax: 550,
    kbMax: 500,
    dpi: 300,
    src1: 'https://www.passport.go.kr/home/kor/contents.do?menuPos=32',
    src1Name: '외교부 여권안내 — 여권 사진(2022.10 개정)',
    src2: 'https://www.passport.go.kr/home/kor/contents.do?menuPos=12',
    src2Name: '외교부 여권안내 — 온라인용 사진파일 안내'
  };

  var DEFAULTS = { w: '35', h: '45', head: '34', months: '1', pw: '413', ph: '531', kb: '250', fmt: 'jpg' };

  var PRESETS = [
    { id: 'standard', label: '정석 사진 · 35×45 · 머리 34mm · 1개월', w: '35', h: '45', head: '34', months: '1', pw: '413', ph: '531', kb: '250', fmt: 'jpg' },
    { id: 'short', label: '머리 짧음 · 30mm (기준 32~36)', w: '35', h: '45', head: '30', months: '1', pw: '413', ph: '531', kb: '250', fmt: 'jpg' },
    { id: 'long', label: '머리 긺 · 38mm (기준 32~36)', w: '35', h: '45', head: '38', months: '1', pw: '413', ph: '531', kb: '250', fmt: 'jpg' },
    { id: 'old', label: '6개월 지난 사진 · 7개월', w: '35', h: '45', head: '34', months: '7', pw: '413', ph: '531', kb: '250', fmt: 'jpg' },
    { id: 'small', label: '온라인 파일 작음 · 380×490px', w: '35', h: '45', head: '34', months: '1', pw: '380', ph: '490', kb: '180', fmt: 'jpg' },
    { id: 'big', label: 'PNG · 620KB (500KB 초과)', w: '35', h: '45', head: '34', months: '1', pw: '413', ph: '531', kb: '620', fmt: 'png' }
  ];

  /* ------------------------------------------------------------ 숫자·문자 유틸 */
  function trim(v) { return String(v === undefined || v === null ? '' : v).trim(); }
  function num(v) {
    var s = trim(v).replace(/,/g, '');
    if (!s) return null;
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function fmtN(n) {
    return String(Math.round(n * 1000) / 1000);
  }
  function f1(n) {
    var r = Math.round(n * 10) / 10;
    return (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : r.toFixed(1);
  }
  function fmtLabelOf(id) {
    var s = String(id || '').toLowerCase();
    for (var i = 0; i < FORMATS.length; i++) if (FORMATS[i].id === s) return FORMATS[i].label;
    return s ? s.toUpperCase() : 'JPG / JPEG';
  }
  function isJpg(id) {
    var s = String(id || '').toLowerCase();
    return s === 'jpg' || s === 'jpeg';
  }
  function fmtOf(id) {
    var s = String(id || '').toLowerCase();
    return (s === 'jpeg') ? 'jpg' : s;
  }
  function monthTxt(n) {
    return (n === 1) ? '1개월' : f1(n) + '개월';
  }

  /* -------------------------------------------------------------- 계산 */
  function invalidResult(msg, errors) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '사진 규격 값을 확인하세요',
      desc: '사진 크기는 가로·세로(mm), 머리 길이는 정수리부터 턱까지(mm), 온라인 파일은 가로·세로(px)와 용량(KB)을 숫자로 입력하세요.',
      errors: errors || [], numbers: [], rows: [], checks: [], onlineOn: true
    };
  }

  function evaluate(input) {
    var raw = input || {};
    var w = num(raw.w), h = num(raw.h), head = num(raw.head), months = num(raw.months);
    if (w === null || h === null) return invalidResult('사진 가로·세로(mm)를 숫자로 입력하세요');
    if (w < 10 || w > 100 || h < 10 || h > 120) return invalidResult('사진 크기는 가로 10~100mm · 세로 10~120mm 사이로 입력하세요');
    if (head === null) return invalidResult('머리 길이(mm)를 숫자로 입력하세요');
    if (head < 5 || head > 80) return invalidResult('머리 길이는 5~80mm 사이로 입력하세요');
    if (head > h) return invalidResult('머리 길이가 사진 세로(' + fmtN(h) + 'mm)보다 큽니다 — 머리 길이는 사진 세로 안쪽으로 입력하세요');
    if (months === null) return invalidResult('촬영 후 경과한 개월 수를 숫자로 입력하세요');
    if (months < 0 || months > 60) return invalidResult('촬영 후 경과는 0~60개월 사이로 입력하세요');

    var pwS = trim(raw.pw), phS = trim(raw.ph), kbS = trim(raw.kb);
    var onlineOn = !(pwS === '' && phS === '' && kbS === '');
    var pw = null, ph = null, kb = null, fmtId = fmtOf(raw.fmt || 'jpg'), fmtLabel = fmtLabelOf(fmtId);
    if (onlineOn) {
      pw = num(pwS); ph = num(phS); kb = num(kbS);
      if (pw === null || ph === null || kb === null) {
        return invalidResult('온라인 파일 가로·세로(px)와 용량(KB)을 모두 숫자로 입력하거나, 온라인 제출을 하지 않으면 세 칸을 비워 두세요');
      }
      if (pw < 100 || pw > 3000 || ph < 100 || ph > 4000) return invalidResult('온라인 파일 픽셀은 가로 100~3000px · 세로 100~4000px 사이로 입력하세요');
      if (kb <= 0 || kb > 20000) return invalidResult('파일 크기는 1~20000KB 사이로 입력하세요');
    }

    /* ---------- 판정 값 ---------- */
    var wOK = Math.abs(w - PHOTO_W) < 0.01;
    var hOK = Math.abs(h - PHOTO_H) < 0.01;
    var sizeOK = wOK && hOK;
    var headOK = head >= HEAD_MIN - 1e-9 && head <= HEAD_MAX + 1e-9;
    var headEdge = headOK && (Math.abs(head - HEAD_MIN) < 0.01 || Math.abs(head - HEAD_MAX) < 0.01);
    var monthsOK = months <= MONTH_MAX + 1e-9;
    var headRatio = (head / h) * 100;
    var ratioMin = (HEAD_MIN / PHOTO_H) * 100;   /* 71.111... */
    var ratioMax = (HEAD_MAX / PHOTO_H) * 100;   /* 80 */
    var headPx = onlineOn ? Math.round(ph * (head / h)) : null;

    var dpiW = 0, dpiH = 0, dpiRaw = 0, dpi = 0;
    var pxOK = false, pwOK = false, phOK = false, pxRecommended = false;
    var kbOK = false, fmtOK = false;
    if (onlineOn) {
      pwOK = pw >= ONLINE.wMin && pw <= ONLINE.wMax;
      phOK = ph >= ONLINE.hMin && ph <= ONLINE.hMax;
      pxOK = pwOK && phOK;
      pxRecommended = (pw === ONLINE.w && ph === ONLINE.h);
      kbOK = kb <= ONLINE.kbMax + 1e-9;
      fmtOK = isJpg(fmtId);
      dpiW = (pw * 25.4) / w;
      dpiH = (ph * 25.4) / h;
      dpiRaw = Math.min(dpiW, dpiH);
      dpi = Math.round(dpiRaw);
    }

    /* ---------- 조정 필요(fails) · 확인(warns) ---------- */
    var fails = [], warns = [];
    function fail(text) { fails.push(text); }
    function warn(text) { warns.push(text); }

    if (!sizeOK) {
      if (!wOK && !hOK) fail('사진 크기 ' + fmtN(w) + ' × ' + fmtN(h) + 'mm — 기준 35 × 45mm와 다릅니다');
      else if (!wOK) fail('사진 가로 ' + fmtN(w) + 'mm — 기준 35mm와 ' + f1(Math.abs(w - PHOTO_W)) + 'mm 차이');
      else fail('사진 세로 ' + fmtN(h) + 'mm — 기준 45mm와 ' + f1(Math.abs(h - PHOTO_H)) + 'mm 차이');
    }
    if (!headOK) {
      if (head < HEAD_MIN) fail('머리 길이 ' + f1(head) + 'mm — 기준 32~36mm보다 ' + f1(HEAD_MIN - head) + 'mm 짧습니다');
      else fail('머리 길이 ' + f1(head) + 'mm — 기준 32~36mm보다 ' + f1(head - HEAD_MAX) + 'mm 깁니다');
    } else if (headEdge) {
      warn('머리 길이 ' + f1(head) + 'mm — 기준 경계값(32~36mm)이라 오차가 있으면 반려될 수 있습니다');
    }
    if (!monthsOK) fail('촬영 후 ' + f1(months) + '개월 — 여권발급 신청일 전 6개월이 지났습니다');
    if (onlineOn) {
      if (!pxOK) {
        var pxParts = [];
        if (!pwOK) pxParts.push('가로 ' + fmtN(pw) + 'px(허용 395~431px)');
        if (!phOK) pxParts.push('세로 ' + fmtN(ph) + 'px(허용 507~550px)');
        fail('온라인 파일 ' + pxParts.join(' · ') + ' — 업로드 허용 범위 밖');
      } else if (!pxRecommended) {
        warn('온라인 파일 ' + fmtN(pw) + ' × ' + fmtN(ph) + 'px — 권장 413×531px과 다르지만 허용 범위 안');
      }
      if (!kbOK) fail('파일 크기 ' + fmtN(kb) + 'KB — 500KB 이하만 업로드 가능');
      else if (kb > KB_SOFT) warn('파일 크기 ' + fmtN(kb) + 'KB — 500KB 한도에 가깝습니다');
      if (!fmtOK) fail('파일 형식 ' + fmtLabel + ' — JPG/JPEG만 업로드 가능');
      if (pxOK && dpi < DPI_RECOMMEND) {
        warn('해상도 ' + dpi + 'dpi — 권장 300dpi 미만' + (dpi < DPI_FLOOR ? ', 흐릿하면 반려될 수 있습니다' : ''));
      }
    }

    /* ---------- 판정 ---------- */
    var status, tone, badge, headline;
    if (fails.length) {
      status = 'need'; tone = 'need';
      badge = '반려 위험 — ' + fails.length + '가지 조정 필요';
      headline = fails[0] + (fails.length > 1 ? ' 외 ' + (fails.length - 1) + '가지 — 아래 항목을 고친 뒤 다시 확인하세요.' : ' — 이 사진은 규격에 맞지 않아 반려될 수 있습니다.');
    } else if (warns.length) {
      status = 'warn'; tone = 'warn';
      badge = '규격 적합 — 확인할 항목 ' + warns.length + '가지';
      headline = '기본 규격(35×45mm·머리 ' + f1(head) + 'mm·' + monthTxt(months) + ')은 충족합니다. ' + warns[0] + (warns.length > 1 ? ' 외 ' + (warns.length - 1) + '가지' : '') + '.';
    } else {
      status = 'ok'; tone = 'ok';
      badge = '규격 적합 — ' + (onlineOn ? '인화 사진·온라인 파일 모두 기준 충족' : '인화 사진 기준 충족');
      headline = '사진 ' + fmtN(w) + '×' + fmtN(h) + 'mm · 머리 길이 ' + f1(head) + 'mm(기준 32~36mm) · 촬영 후 ' + monthTxt(months) + ' — ' +
        (onlineOn ? ('온라인 파일 ' + fmtN(pw) + '×' + fmtN(ph) + 'px · ' + fmtN(kb) + 'KB · ' + fmtLabel + ' 모두 규격에 맞습니다.') : '인화 사진 규격에 맞습니다.');
    }

    var desc = '외교부 여권안내 「여권 사진」(2022.10 개정)과 「온라인용 사진파일 안내」(2026-12-28 확인) 기준으로 판정했습니다. 배경·표정·복장처럼 숫자로 잴 수 없는 항목은 아래 공식 안내와 셀프 체크로 확인하세요.';

    /* ---------- 숫자 4칸 ---------- */
    var sizeEm = sizeOK ? '기준 35 × 45mm — 일치' : ('기준 35 × 45mm — ' + (!wOK && !hOK ? '다름' : (!wOK ? '가로 ' + (w > PHOTO_W ? '+' : '-') + f1(Math.abs(w - PHOTO_W)) + 'mm' : '세로 ' + (h > PHOTO_H ? '+' : '-') + f1(Math.abs(h - PHOTO_H)) + 'mm')));
    var headEm;
    if (!headOK) headEm = '기준 32~36mm · ' + (head < HEAD_MIN ? f1(HEAD_MIN - head) + 'mm 부족' : f1(head - HEAD_MAX) + 'mm 초과');
    else headEm = '기준 32~36mm · 여유 ' + f1(Math.min(head - HEAD_MIN, HEAD_MAX - head)) + 'mm';
    var monthsEm = monthsOK ? ('6개월 이내 · 여유 ' + f1(MONTH_MAX - months) + '개월') : ('6개월 초과 · ' + f1(months - MONTH_MAX) + '개월 지남');
    var onlineStrong = onlineOn ? (fmtN(pw) + ' × ' + fmtN(ph) + 'px') : '온라인 제출 안 함';
    var onlineEm;
    if (!onlineOn) onlineEm = '인화 사진만 판정';
    else if (!pxOK) onlineEm = '허용 395~431 × 507~550px 밖';
    else onlineEm = (pxRecommended ? '권장 413×531px' : '허용 범위 안 · 권장 413×531px') + ' · ' + dpi + 'dpi';

    var numbers = [
      { label: '사진 크기', strong: fmtN(w) + ' × ' + fmtN(h) + 'mm', em: sizeEm },
      { label: '머리 길이', strong: f1(head) + 'mm', em: headEm },
      { label: '촬영 후 경과', strong: monthTxt(months), em: monthsEm },
      { label: '온라인 파일', strong: onlineStrong, em: onlineEm }
    ];

    /* ---------- 행 ---------- */
    var rows = [];
    function pushRow(name, strong, em) { rows.push({ name: name, strong: strong, em: em || '' }); }

    pushRow('사진 크기 판정', sizeOK ? '기준과 일치 (35 × 45mm)' : ('기준과 다름 (' + fmtN(w) + ' × ' + fmtN(h) + 'mm)'),
      '외교부 기준 가로 3.5cm × 세로 4.5cm — 규격보다 크거나 작은 사진은 반려');
    pushRow('머리 길이 판정', headOK ? ('기준 충족 (' + f1(head) + 'mm)') : (head < HEAD_MIN ? ('기준보다 ' + f1(HEAD_MIN - head) + 'mm 짧음 (' + f1(head) + 'mm)') : ('기준보다 ' + f1(head - HEAD_MAX) + 'mm 긺 (' + f1(head) + 'mm)')),
      '정수리(머리카락을 제외한 머리 최상부)부터 턱까지 3.2~3.6cm');
    pushRow('머리 길이 비율', '사진 세로의 ' + f1(headRatio) + '%' + (onlineOn ? (' · ' + fmtN(ph) + 'px 파일이면 ' + headPx + 'px') : ''),
      '인화 3.5×4.5cm 기준 머리 3.2~3.6cm = 사진 세로의 71.1~80.0% (413×531px이면 머리 378~425px)');
    pushRow('촬영 시점', monthsOK ? ('6개월 이내 (' + monthTxt(months) + ' 경과)') : ('6개월 초과 (' + monthTxt(months) + ' 경과)'),
      '여권발급 신청일 전 6개월 이내 촬영 — 구여권·이전 비자에 쓴 사진 재사용은 반려');
    pushRow('온라인 파일 픽셀', !onlineOn ? '온라인 제출 안 함' : (pxOK ? ('허용 범위 안 (' + fmtN(pw) + ' × ' + fmtN(ph) + 'px)') : ('허용 범위 밖 (' + fmtN(pw) + ' × ' + fmtN(ph) + 'px)')),
      '권장 가로 413 × 세로 531px · 업로드 허용 가로 395~431px · 세로 507~550px');
    pushRow('파일 크기·형식', !onlineOn ? '온라인 제출 안 함' : (fmtN(kb) + 'KB · ' + fmtLabel + ((kbOK && fmtOK) ? '' : ' — 기준 벗어남')),
      '파일 크기 500KB 이하 · 형식 JPG/JPEG만 업로드 가능');
    pushRow('해상도', !onlineOn ? '온라인 제출 안 함' : (dpi + 'dpi' + (dpi >= DPI_RECOMMEND ? ' — 300dpi 이상' : ' — 권장 300dpi 미만')),
      '가로 ' + fmtN(w) + ' × 세로 ' + fmtN(h) + 'mm 인화 기준(px × 25.4 ÷ mm) · 300dpi 권장 · 인화지는 유광·무광');
    pushRow('배경·편집', '흰색 배경 · 편집 없음 (셀프 체크)',
      '균일하고 잉크 자국 없는 흰색·테두리 없음 — 편집 프로그램 배경 제거·합성, 필터·AI 보정 사진은 제출 불가');
    pushRow('얼굴·복장', '정면·무표정·눈썹·귀 노출 (셀프 체크)',
      '치아 노출·안경 빛 반사·모자·머리띠·이어폰 불가 — 머리카락이 눈·눈썹·얼굴 윤곽을 가리면 반려');
    pushRow('주의', '사진이 실물과 다르면 여권 발급 반려·자동출입국심사 불편',
      '흰옷은 어깨선 구분이 어려워 반려될 수 있음 · 최종 판단은 접수처(외교부·지자체 여권민원실)와 공식 안내');

    /* ---------- 항목별 판정표 ---------- */
    var O = 'ok', W = 'warn', N = 'need', I = 'info';
    var checks = [];
    function pushCheck(item, standard, mine, verdict, label) {
      checks.push({ item: item, standard: standard, mine: mine, verdict: verdict, label: label });
    }
    pushCheck('사진 크기', '35 × 45mm', fmtN(w) + ' × ' + fmtN(h) + 'mm', sizeOK ? O : N, sizeOK ? '적합' : '조정 필요');
    pushCheck('머리 길이', '32~36mm', f1(head) + 'mm', headOK ? (headEdge ? W : O) : N, headOK ? (headEdge ? '경계값' : '적합') : '조정 필요');
    pushCheck('촬영 시점', '6개월 이내', monthTxt(months), monthsOK ? O : N, monthsOK ? '적합' : '조정 필요');
    pushCheck('온라인 파일 픽셀', '395~431 × 507~550px · 권장 413×531', onlineOn ? (fmtN(pw) + ' × ' + fmtN(ph) + 'px') : '—',
      !onlineOn ? I : (pxOK ? (pxRecommended ? O : W) : N), !onlineOn ? '해당 없음' : (pxOK ? (pxRecommended ? '적합' : '권장과 다름') : '조정 필요'));
    pushCheck('파일 크기', '500KB 이하', onlineOn ? (fmtN(kb) + 'KB') : '—',
      !onlineOn ? I : (kbOK ? (kb > KB_SOFT ? W : O) : N), !onlineOn ? '해당 없음' : (kbOK ? (kb > KB_SOFT ? '한도에 가까움' : '적합') : '조정 필요'));
    pushCheck('파일 형식', 'JPG/JPEG', onlineOn ? fmtLabel : '—', !onlineOn ? I : (fmtOK ? O : N), !onlineOn ? '해당 없음' : (fmtOK ? '적합' : '조정 필요'));
    pushCheck('해상도 (권장)', '300dpi 권장', onlineOn ? (dpi + 'dpi') : '—', !onlineOn ? I : (dpi >= DPI_RECOMMEND ? O : W), !onlineOn ? '해당 없음' : (dpi >= DPI_RECOMMEND ? '적합' : '확인'));

    var foot = '기준일 ' + UPDATED + ' · 외교부 여권안내 「여권 사진」(2022.10 개정)·「온라인용 사진파일 안내」 기준. 이 계산기는 참고용이며 실제 사진 적합 여부는 접수처(외교부·지자체 여권민원실)와 온라인 사진 품질검사가 결정합니다.';

    return {
      valid: true, status: status, tone: tone, badge: badge, headline: headline, desc: desc,
      numbers: numbers, rows: rows, checks: checks,
      onlineOn: onlineOn,
      size: { w: w, h: h, ok: sizeOK },
      head: { mm: head, ok: headOK, ratio: headRatio, ratioMin: ratioMin, ratioMax: ratioMax, px: headPx },
      months: { value: months, ok: monthsOK },
      online: { on: onlineOn, pw: pw, ph: ph, kb: kb, fmt: fmtId, fmtLabel: fmtLabel, pxOK: pxOK, pxRecommended: pxRecommended, kbOK: kbOK, fmtOK: fmtOK, dpi: dpi },
      fails: fails, warns: warns,
      src: FACTS.src1, srcName: FACTS.src1Name, src2: FACTS.src2, src2Name: FACTS.src2Name, foot: foot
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

  /* ------------------------------------------------------------ 결과 HTML */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function resultHTML(r) {
    if (!r) return '';
    if (!r.valid) {
      return '<div class="pph__top pph__top--need"><span class="pph__badge pph__badge--need">' + esc(r.badge) + '</span>' +
        '<p class="pph__headline">' + esc(r.headline) + '</p><p class="pph__desc">' + esc(r.desc) + '</p></div>';
    }
    var html = '<div class="pph__top pph__top--' + r.tone + '">' +
      '<span class="pph__badge pph__badge--' + r.tone + '">' + esc(r.badge) + '</span>' +
      '<p class="pph__headline">' + esc(r.headline) + '</p>' +
      '<p class="pph__desc">' + esc(r.desc) + '</p>';
    html += '<ul class="pph__numbers">';
    for (var i = 0; i < r.numbers.length; i++) {
      var n = r.numbers[i];
      html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
    }
    html += '</ul><ul class="pph__rows">';
    for (var j = 0; j < r.rows.length; j++) {
      var row = r.rows[j];
      html += '<li><span class="pph__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
    }
    html += '</ul>';
    html += '<p class="pph__src">출처: <a href="' + esc(r.src) + '" target="_blank" rel="noopener">' + esc(r.srcName) + '</a> · <a href="' + esc(r.src2) + '" target="_blank" rel="noopener">' + esc(r.src2Name) + '</a></p>';
    html += '<p class="pph__foot">' + esc(r.foot) + '</p></div>';
    return html;
  }

  function checkTableHTML(r) {
    if (!r || !r.valid) return '';
    var out = '';
    for (var i = 0; i < r.checks.length; i++) {
      var c = r.checks[i];
      out += '<tr><th scope="row">' + esc(c.item) + '</th><td>' + esc(c.standard) + '</td><td class="pph__num">' + esc(c.mine) +
        '</td><td><span class="pph__pill pph__pill--' + c.verdict + '">' + esc(c.label) + '</span></td></tr>';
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
    if (!r.valid) return '[에어픽 여권 사진 규격 체크]\n' + r.headline;
    var lines = [];
    lines.push('[에어픽 여권 사진 규격 체크]');
    lines.push('판정: ' + r.badge);
    lines.push(r.headline);
    for (var i = 0; i < r.numbers.length; i++) lines.push('- ' + r.numbers[i].label + ': ' + r.numbers[i].strong + (r.numbers[i].em ? ' · ' + r.numbers[i].em : ''));
    for (var j = 0; j < r.rows.length; j++) lines.push('- ' + r.rows[j].name + ': ' + r.rows[j].strong);
    lines.push('기준일 ' + UPDATED + ' · 외교부 여권안내 여권 사진 규격 · 참고용');
    return lines.join('\n');
  }

  /* ================================================================ 화면 연결 */
  var KEYS = ['w', 'h', 'head', 'months', 'pw', 'ph', 'kb', 'fmt'];
  var uiState = { w: DEFAULTS.w, h: DEFAULTS.h, head: DEFAULTS.head, months: DEFAULTS.months, pw: DEFAULTS.pw, ph: DEFAULTS.ph, kb: DEFAULTS.kb, fmt: DEFAULTS.fmt };
  var lastResult = null;

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function setStatus(msg) { var node = el('pph-copy-status'); if (node) node.textContent = msg || ''; }
  function domId(key) { return 'pph-' + key; }

  function syncDom() {
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      if (node) node.value = uiState[KEYS[i]];
    }
  }
  function readForm() {
    var raw = {};
    for (var i = 0; i < KEYS.length; i++) {
      var node = el(domId(KEYS[i]));
      raw[KEYS[i]] = node ? node.value : uiState[KEYS[i]];
    }
    return raw;
  }
  function update() {
    var raw = readForm();
    for (var k in raw) if (Object.prototype.hasOwnProperty.call(raw, k)) uiState[k] = raw[k];
    var result = evaluate(raw);
    lastResult = result;
    var box = el('pph-result');
    if (box) box.innerHTML = resultHTML(result);
    var body = el('pph-check-body');
    if (body) body.innerHTML = checkTableHTML(result);
    var sum = el('pph-check-summary');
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
    function done(ok) { setStatus(ok ? '여권 사진 규격 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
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
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '에어픽 여권 사진 규격 체크', text: text }, done);
    else copySummary();
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('pph-form')) return;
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
    var presets = el('pph-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-pph-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-pph-preset')));
      });
    }
    var form = el('pph-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('pph-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('pph-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('pph-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    update();
  }

  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  g.AirPickPassportPhoto = {
    UPDATED: UPDATED,
    PHOTO_W: PHOTO_W,
    PHOTO_H: PHOTO_H,
    HEAD_MIN: HEAD_MIN,
    HEAD_MAX: HEAD_MAX,
    MONTH_MAX: MONTH_MAX,
    DPI_RECOMMEND: DPI_RECOMMEND,
    DPI_FLOOR: DPI_FLOOR,
    KB_SOFT: KB_SOFT,
    ONLINE: ONLINE,
    DPI_TABLE: DPI_TABLE,
    FORMATS: FORMATS,
    FACTS: FACTS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    presetById: presetById,
    evaluate: evaluate,
    rowOf: rowOf,
    numOf: numOf,
    esc: esc,
    resultHTML: resultHTML,
    checkTableHTML: checkTableHTML,
    checkSummary: checkSummary,
    summaryText: summaryText
  };
  g.PassportPhotoUI = {
    init: init, render: update, state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
