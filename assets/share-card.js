/* =========================================================================
   에어픽(AirPick) — 결과 공유 이미지 카드(1080×1080 PNG) 생성기
   -------------------------------------------------------------------------
   · 외부 서버 전송·외부 이미지 없이 브라우저 Canvas API(도형·텍스트·인라인
     벡터)만으로 카드를 그립니다. tainted canvas 가 생길 요소가 없습니다.
   · 카드 내용: 사이트명(에어픽)·도구명, 핵심 판정 배지, 요약 결과,
     세부 항목 3~6줄, 기준일·참고용 안내, 하단 URL(airpick-kr.github.io/...).
   · 모바일 Web Share API(files)를 지원하면 이미지 파일로 공유하고,
     지원하지 않으면 <a download>로 PNG 저장 + 토스트 안내를 띄웁니다.
   · 버튼: <button data-share-card="mtd">이미지 저장</button> 처럼 data-share-card
     에 도구 접두어(전용 페이지·travel.html 패널의 공유 버튼 id 접두어)를 적습니다.
   · 도구별 정밀 카드 데이터는 providers(5종: mtd·liq·pv·bcs·lp)가 만들고,
     나머지 도구는 결과 패널 DOM에서 공통 선택자로 추출합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var WIDTH = 1080;
  var HEIGHT = 1080;

  var PALETTE = {
    navy: '#0b1a2b',
    navy2: '#12263d',
    navy3: '#1c3550',
    white: '#ffffff',
    ink: '#0f172a',
    ink2: '#334155',
    muted: '#64748b',
    line: '#cbd5e1',
    sky: '#38bdf8',
    skySoft: '#7dd3fc',
    accent: '#0284c7',
    accentInk: '#075985',
    accentSoft: '#e0f2fe',
    ok: '#15803d', okBg: '#dcfce7',
    warn: '#b45309', warnBg: '#fef3c7',
    need: '#b91c1c', needBg: '#fee2e2',
    info: '#075985', infoBg: '#e0f2fe'
  };

  var FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Noto Sans CJK KR",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  var MAX_LINES = 6;
  var MAX_LINE_CHARS = 78;
  var DEFAULT_NOTICE = '참고용 판정입니다. 출발 전 공식 기관·항공사 안내를 확인하세요.';

  /* ------------------------------------------------ 텍스트 유틸(순수 함수) */
  function clean(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').replace(/\u00a0/g, ' ').trim();
  }

  function toneColors(tone) {
    var t = String(tone || '').toLowerCase();
    if (t === 'ok' || t === 'good' || t === 'easy') return { bg: PALETTE.okBg, fg: PALETTE.ok, dot: PALETTE.ok };
    if (t === 'warn' || t === 'mid' || t === 'caution') return { bg: PALETTE.warnBg, fg: PALETTE.warn, dot: PALETTE.warn };
    if (t === 'need' || t === 'short' || t === 'bad' || t === 'high') return { bg: PALETTE.needBg, fg: PALETTE.need, dot: PALETTE.need };
    return { bg: PALETTE.infoBg, fg: PALETTE.info, dot: PALETTE.accent };
  }

  function fontOf(weight, size) {
    return (weight || 600) + ' ' + size + 'px ' + FONT;
  }

  function fitText(text, font, maxWidth, measure) {
    var t = clean(text);
    if (!measure || measure(t, font) <= maxWidth) return t;
    var cut = t;
    while (cut.length > 1 && measure(cut + '…', font) > maxWidth) cut = cut.slice(0, -1);
    return cut.replace(/\s+$/, '') + '…';
  }

  function wrapLines(text, font, maxWidth, maxLines, measure) {
    var t = clean(text);
    if (!t) return [];
    if (!measure) return [t];
    var words = t.split(' ');
    var lines = [];
    var cur = '';
    function pushWord(word) {
      while (word.length > 0) {
        var test = cur ? cur + ' ' + word : word;
        if (measure(test, font) <= maxWidth) { cur = test; word = ''; break; }
        if (cur) { lines.push(cur); cur = ''; continue; }
        /* 한 단어가 한 줄을 넘으면 글자 단위로 자른다 */
        var piece = word;
        while (piece.length > 1 && measure(piece, font) > maxWidth) piece = piece.slice(0, -1);
        lines.push(piece);
        word = word.slice(piece.length);
      }
    }
    for (var i = 0; i < words.length; i++) {
      if (lines.length > maxLines) break;
      if (cur) {
        var joined = cur + ' ' + words[i];
        if (measure(joined, font) <= maxWidth) { cur = joined; continue; }
        lines.push(cur);
        cur = '';
      }
      pushWord(words[i]);
    }
    if (cur) lines.push(cur);
    if (!lines.length) return [];
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = fitText(lines[maxLines - 1] + ' …', font, maxWidth, measure);
      if (lines[maxLines - 1].slice(-1) !== '…') lines[maxLines - 1] = lines[maxLines - 1] + '…';
    }
    return lines;
  }

  function todayISO() {
    try {
      var d = new Date();
      var m = d.getMonth() + 1, day = d.getDate();
      return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
    } catch (e) { return ''; }
  }

  function normalizeDate(value) {
    var s = clean(value);
    var m = s.match(/(\d{4})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})/);
    if (!m) return todayISO();
    return m[1] + '-' + (m[2].length < 2 ? '0' + m[2] : m[2]) + '-' + (m[3].length < 2 ? '0' + m[3] : m[3]);
  }

  /* ------------------------------------------------ 카드 데이터 정규화 */
  function normalize(data) {
    var d = data || {};
    var lines = [];
    var src = d.lines && d.lines.length ? d.lines : [];
    for (var i = 0; i < src.length && lines.length < MAX_LINES; i++) {
      var line = clean(src[i]);
      if (!line) continue;
      if (line.length > MAX_LINE_CHARS) line = line.slice(0, MAX_LINE_CHARS - 1).replace(/\s+$/, '') + '…';
      lines.push(line);
    }
    var tone = String(d.tone || 'info').toLowerCase();
    var tool = clean(d.tool) || '에어픽 여행 도구';
    var badge = clean(d.badge);
    var headline = clean(d.headline);
    var url = clean(d.url) || 'airpick-kr.github.io';
    var date = normalizeDate(d.date);
    var notice = clean(d.notice) || DEFAULT_NOTICE;
    var filename = clean(d.filename) || 'airpick-card.png';
    if (!/\.png$/i.test(filename)) filename += '.png';
    return {
      site: clean(d.site) || '에어픽 AirPick',
      tagline: clean(d.tagline) || '공항·여행 도구 · 무료 계산기',
      tool: tool,
      tone: tone,
      badge: badge || tool,
      headline: headline || tool,
      lines: lines,
      date: date,
      notice: notice,
      url: url,
      filename: filename
    };
  }

  /* ------------------------------------------------ 레이아웃 → 그리기 명령 */
  function compose(data, measure) {
    var d = normalize(data);
    var tp = toneColors(d.tone);
    var ops = [];
    var P = PALETTE;

    /* 배경(딥네이비) + 항공 궤적 장식(인라인 원호) */
    ops.push({ op: 'rect', x: 0, y: 0, w: WIDTH, h: HEIGHT, fill: P.navy });
    ops.push({ op: 'circle', cx: 1080, cy: 0, r: 380, stroke: 'rgba(56,189,248,0.10)', lw: 2 });
    ops.push({ op: 'circle', cx: 1080, cy: 0, r: 268, stroke: 'rgba(56,189,248,0.08)', lw: 2 });
    ops.push({ op: 'circle', cx: 0, cy: 1080, r: 320, stroke: 'rgba(56,189,248,0.07)', lw: 2 });

    /* 헤더 — 브랜드 마크(벡터 비행기) + 사이트명 */
    ops.push({ op: 'rect', x: 64, y: 52, w: 68, h: 68, r: 18, fill: P.accent });
    ops.push({ op: 'poly', pts: [[82, 93], [118, 72], [104, 108], [96, 94]], fill: '#ffffff' });
    ops.push({ op: 'text', x: 152, y: 84, text: '에어픽 AirPick', size: 36, weight: 800, color: '#ffffff' });
    ops.push({ op: 'text', x: 152, y: 118, text: d.tagline, size: 20, weight: 500, color: P.skySoft });

    /* 카드(클린 화이트) — 보딩패스 감성의 펀치 노치 + 점선 */
    ops.push({ op: 'rect', x: 64, y: 170, w: 952, h: 744, r: 34, fill: 'rgba(3,10,20,0.45)' });
    ops.push({ op: 'rect', x: 64, y: 160, w: 952, h: 744, r: 34, fill: P.white });

    /* 도구명(에디토리얼 아이브로우) */
    var toolFont = fontOf(800, 25);
    ops.push({ op: 'text', x: 120, y: 222, text: fitText(d.tool, toolFont, 820, measure), size: 25, weight: 800, color: P.accent });

    /* 핵심 판정 배지 */
    var badgeFont = fontOf(800, 29);
    var badgeText = fitText(d.badge, badgeFont, 760, measure);
    var bw = Math.min(840, (measure ? measure(badgeText, badgeFont) : badgeText.length * 16) + 56);
    ops.push({ op: 'rect', x: 120, y: 244, w: bw, h: 58, r: 29, fill: tp.bg });
    ops.push({ op: 'circle', cx: 146, cy: 273, r: 7, fill: tp.dot });
    ops.push({ op: 'text', x: 166, y: 283, text: badgeText, size: 29, weight: 800, color: tp.fg });

    /* 요약 결과(굵은 헤드라인, 최대 2줄) */
    var headFont = fontOf(800, 44);
    var headLines = wrapLines(d.headline, headFont, 840, 2, measure);
    for (var h = 0; h < headLines.length; h++) {
      ops.push({ op: 'text', x: 120, y: 356 + h * 54, text: headLines[h], size: 44, weight: 800, color: P.ink });
    }

    /* 세부 항목 3~6줄 */
    var lineFont = fontOf(600, 27);
    for (var i = 0; i < d.lines.length && i < MAX_LINES; i++) {
      var ly = 486 + i * 48;
      ops.push({ op: 'circle', cx: 128, cy: ly - 9, r: 5, fill: tp.dot });
      ops.push({ op: 'text', x: 148, y: ly, text: fitText(d.lines[i], lineFont, 812, measure), size: 27, weight: 600, color: P.ink2 });
    }

    /* 점선 + 펀치 노치 */
    ops.push({ op: 'circle', cx: 64, cy: 756, r: 20, fill: P.navy });
    ops.push({ op: 'circle', cx: 1016, cy: 756, r: 20, fill: P.navy });
    ops.push({ op: 'line', x1: 112, y1: 756, x2: 968, y2: 756, color: P.line, lw: 2, dash: [10, 8] });

    /* 기준일 + 참고용 안내 */
    var noticeFont = fontOf(600, 21);
    var noticeText = '기준일 ' + d.date + ' · ' + d.notice;
    ops.push({ op: 'text', x: 120, y: 802, text: fitText(noticeText, noticeFont, 840, measure), size: 21, weight: 600, color: P.muted });

    /* 하단 URL(airpick-kr.github.io/...) */
    ops.push({ op: 'text', x: 72, y: 980, text: fitText(d.url, fontOf(800, 30), 936, measure), size: 30, weight: 800, color: '#e0f2fe' });
    ops.push({ op: 'text', x: 72, y: 1018, text: '무료 여행 도구 · 공식 기관 안내를 함께 확인하세요', size: 20, weight: 500, color: '#94a3b8' });

    return { width: WIDTH, height: HEIGHT, ops: ops };
  }

  /* ------------------------------------------------ Canvas 렌더 */
  function roundRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r || 0, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawOps(ctx, ops) {
    for (var i = 0; i < ops.length; i++) {
      var o = ops[i];
      if (o.op === 'rect') {
        roundRectPath(ctx, o.x, o.y, o.w, o.h, o.r || 0);
        ctx.fillStyle = o.fill;
        ctx.fill();
        if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 1; ctx.stroke(); }
      } else if (o.op === 'circle') {
        ctx.beginPath();
        ctx.arc(o.cx, o.cy, o.r, 0, Math.PI * 2);
        if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); }
        if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 1; ctx.stroke(); }
      } else if (o.op === 'line') {
        ctx.beginPath();
        ctx.setLineDash(o.dash || []);
        ctx.moveTo(o.x1, o.y1);
        ctx.lineTo(o.x2, o.y2);
        ctx.strokeStyle = o.color;
        ctx.lineWidth = o.lw || 1;
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (o.op === 'poly') {
        ctx.beginPath();
        for (var p = 0; p < o.pts.length; p++) {
          if (p === 0) ctx.moveTo(o.pts[p][0], o.pts[p][1]); else ctx.lineTo(o.pts[p][0], o.pts[p][1]);
        }
        if (o.fill) { ctx.closePath(); ctx.fillStyle = o.fill; ctx.fill(); }
        if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 1; ctx.stroke(); }
      } else if (o.op === 'text') {
        ctx.font = fontOf(o.weight, o.size);
        ctx.fillStyle = o.color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(o.text, o.x, o.y);
      }
    }
  }

  function render(canvas, data) {
    if (!canvas) return null;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    function measure(text, font) {
      ctx.font = font;
      return ctx.measureText(text).width;
    }
    drawOps(ctx, compose(data, measure).ops);
    return canvas;
  }

  function toBlob(canvas, done) {
    if (canvas && typeof canvas.toBlob === 'function') {
      canvas.toBlob(function (blob) { done(blob || null); }, 'image/png');
      return;
    }
    done(null);
  }

  function downloadBlob(blob, filename, done) {
    try {
      var nav = g.navigator;
      if (nav && nav.msSaveOrOpenBlob) { nav.msSaveOrOpenBlob(blob, filename); done('saved'); return; }
      var url = (g.URL || g.webkitURL).createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      if (a.parentNode) a.parentNode.removeChild(a);
      setTimeout(function () { try { (g.URL || g.webkitURL).revokeObjectURL(url); } catch (e) {} }, 4000);
      done('saved');
    } catch (e) {
      done('failed');
    }
  }

  /* 저장 또는 공유: 'shared' | 'saved' | 'cancel' | 'failed' */
  function save(data, done) {
    function finish(state) { if (typeof done === 'function') done(state); }
    if (typeof document === 'undefined') { finish('failed'); return; }
    var d = normalize(data);
    var canvas;
    try {
      canvas = document.createElement('canvas');
      render(canvas, d);
    } catch (e) { finish('failed'); return; }
    toBlob(canvas, function (blob) {
      if (!blob) { finish('failed'); return; }
      var nav = g.navigator;
      var file = null;
      try { file = new File([blob], d.filename, { type: 'image/png' }); } catch (e) { file = null; }
      var canShareFiles = false;
      if (file && nav && typeof nav.share === 'function' && typeof nav.canShare === 'function') {
        try { canShareFiles = !!nav.canShare({ files: [file] }); } catch (e) { canShareFiles = false; }
      }
      if (canShareFiles) {
        try {
          var p = nav.share({ files: [file], title: '에어픽 — ' + d.tool, text: d.headline + ' · ' + d.url });
          if (p && typeof p.then === 'function') {
            p.then(function () { finish('shared'); }, function (err) {
              if (err && err.name === 'AbortError') { finish('cancel'); return; }
              downloadBlob(blob, d.filename, finish);
            });
            return;
          }
          finish('shared');
          return;
        } catch (e) { /* 공유 API 실패 → 다운로드 */ }
      }
      downloadBlob(blob, d.filename, finish);
    });
  }

  /* ------------------------------------------------ 토스트·상태 문구 */
  var TOAST_STYLE = '.share-card-toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,8px);z-index:120;' +
    'max-width:calc(100vw - 32px);padding:11px 16px;border-radius:12px;background:#0b1a2b;color:#fff;font-size:13.5px;' +
    'font-weight:600;line-height:1.45;text-align:center;box-shadow:0 10px 28px rgba(15,23,42,.28);opacity:0;' +
    'pointer-events:none;transition:opacity .18s ease,transform .18s ease}' +
    '.share-card-toast.is-on{opacity:1;transform:translate(-50%,0)}';
  var toastTimer = null;

  function toast(message) {
    if (typeof document === 'undefined' || !document.body) return;
    if (!document.getElementById('share-card-toast-style')) {
      var st = document.createElement('style');
      st.id = 'share-card-toast-style';
      st.textContent = TOAST_STYLE;
      document.head.appendChild(st);
    }
    var node = document.getElementById('share-card-toast');
    if (!node) {
      node = document.createElement('div');
      node.id = 'share-card-toast';
      node.className = 'share-card-toast';
      node.setAttribute('role', 'status');
      node.setAttribute('aria-live', 'polite');
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.className = 'share-card-toast is-on';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.className = 'share-card-toast'; }, 3200);
  }

  function setStatus(prefix, message) {
    if (typeof document === 'undefined') return;
    var node = document.getElementById((prefix || '') + '-copy-status');
    if (node) node.textContent = message || '';
  }

  /* ------------------------------------------------ 도구별 정밀 provider */
  var providers = {};

  function dotDate(iso) {
    var s = clean(iso);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.replace(/-/g, '.') : s;
  }
  function shortDate(iso) {
    var m = clean(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return clean(iso);
    return parseInt(m[2], 10) + '/' + parseInt(m[3], 10);
  }
  function groupDigits(n) {
    return String(typeof n === 'number' ? Math.round(n) : n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function wonText(n) {
    var v = Math.round(Number(n) || 0);
    return (v < 0 ? '-' : '') + groupDigits(Math.abs(v)) + '원';
  }
  function monthsDaysText(md) {
    if (!md) return '';
    var sign = md.months < 0 || md.days < 0 ? '-' : '';
    return sign + Math.abs(md.months) + '개월 ' + Math.abs(md.days) + '일';
  }
  function dateFromResult(prefix) {
    if (typeof document === 'undefined') return '';
    var box = document.getElementById(prefix + '-result') || document.getElementById(prefix + '-summary');
    if (!box) return '';
    var foot = box.querySelector('[class*="__foot"]');
    var m = clean(foot ? foot.textContent : '').match(/기준일\s*(\d{4}[-.]\d{1,2}[-.]\d{1,2})/);
    if (!m) return '';
    return normalizeDate(m[1]);
  }

  providers.mtd = function () {
    var ui = g.MinorTravelDocsUI;
    var r = ui && ui.currentResult ? ui.currentResult() : null;
    if (!r || !r.valid) return null;
    var lines = [];
    var docs = r.docs || [];
    for (var i = 0; i < docs.length && lines.length < 4; i++) {
      if (docs[i].level === '해당 없음') continue;
      lines.push(docs[i].name + ' · ' + docs[i].level);
    }
    if (r.numbers && r.numbers[1]) lines.push('공증 · ' + r.numbers[1].strong);
    if (r.numbers && r.numbers[2]) lines.push('아포스티유 · ' + r.numbers[2].strong);
    return {
      tool: '미성년자 동반 출국 서류 체크', tone: r.tone, badge: r.badge, headline: r.headline,
      lines: lines.slice(0, 6), date: dateFromResult('mtd'),
      url: 'airpick-kr.github.io/minor-travel-docs.html', filename: 'airpick-minor-travel-docs.png'
    };
  };

  providers.liq = function () {
    var ui = g.LiquidCarryonUI;
    var r = ui && ui.currentResult ? ui.currentResult() : null;
    if (!r || !r.valid) return null;
    var lines = [];
    var rows = r.rows || [];
    for (var i = 0; i < rows.length && lines.length < 3; i++) lines.push(rows[i].name + ' · ' + rows[i].strong);
    var nums = r.numbers || [];
    for (var j = 1; j < nums.length && lines.length < 6; j++) lines.push(nums[j].label + ' · ' + nums[j].strong);
    return {
      tool: '기내 액체류 100ml·oz 계산', tone: r.tone, badge: r.badge, headline: r.headline,
      lines: lines.slice(0, 6), date: dateFromResult('liq'),
      url: 'airpick-kr.github.io/liquid-carryon.html', filename: 'airpick-liquid-carryon.png'
    };
  };

  providers.icf = function () {
    var ui = g.InfantChildFareUI;
    var r = ui && ui.currentResult ? ui.currentResult() : null;
    if (!r || !r.valid) return null;
    var lines = [];
    var rows = r.rows || [];
    for (var i = 0; i < rows.length && lines.length < 4; i++) lines.push(rows[i].name + ' · ' + rows[i].strong);
    return {
      tool: '유아·소아 항공권 요금·수하물 체크', tone: r.tone, badge: r.badge, headline: r.headline,
      lines: lines.slice(0, 6), date: dateFromResult('icf'),
      url: 'airpick-kr.github.io/infant-child-fare.html', filename: 'airpick-infant-child-fare.png'
    };
  };

  providers.pvi = function () {
    var ui = g.PassportIssuanceUI;
    var r = ui && ui.currentResult ? ui.currentResult() : null;
    if (!r || !r.valid) return null;
    var lines = [];
    var nums = r.numbers || [];
    for (var i = 0; i < nums.length && lines.length < 4; i++) lines.push(nums[i].label + ' · ' + nums[i].strong);
    var rows = r.rows || [];
    for (var j = 0; j < rows.length && lines.length < 6; j++) {
      if (rows[j].name === '수수료' || rows[j].name === '온라인 재발급') lines.push(rows[j].name + ' · ' + rows[j].strong);
    }
    return {
      tool: '여권 발급·재발급 기간·수수료', tone: r.tone, badge: r.badge, headline: r.headline,
      lines: lines.slice(0, 6), date: dateFromResult('pvi'),
      url: 'airpick-kr.github.io/passport-issuance.html', filename: 'airpick-passport-issuance.png'
    };
  };

  providers.pv = function () {
    var ui = g.PassportValidityUI;
    var r = ui && ui.currentResult ? ui.currentResult() : null;
    if (!r || !r.ok) return null;
    var tone = r.status === 'ok' ? 'ok' : (r.status === 'warn' ? 'warn' : 'need');
    var margin = r.marginDays >= 0 ? '+' + r.marginDays + '일 여유' : Math.abs(r.marginDays) + '일 부족';
    var lines = [
      '여권 만료 ' + r.ddayText + ' (' + dotDate(r.expiry) + ')',
      '귀국일 기준 잔여 ' + monthsDaysText(r.remain),
      '필요 최소 만료일 ' + dotDate(r.requiredExpiry),
      '규정 대비 ' + margin + ' · ' + (r.dest ? r.dest.label : ''),
      '6개월 권장 기준 ' + dotDate(r.sixMonthDate) + '까지',
      '여행 일정 ' + dotDate(r.depart) + ' ~ ' + dotDate(r.returnDate) + ' (' + r.tripDays + '일)'
    ];
    return {
      tool: '여권 유효기간·만료 D-day 체크', tone: tone, badge: r.statusLabel, headline: r.headline,
      lines: lines, date: dateFromResult('pv'),
      url: 'airpick-kr.github.io/passport-validity.html', filename: 'airpick-passport-validity.png'
    };
  };

  providers.bcs = function () {
    var ui = g.BaggageCompSDRUI;
    var r = ui && ui.currentResult ? ui.currentResult() : null;
    if (!r || !r.ok || r.status === 'empty') return null;
    var tone = r.status === 'within' ? 'ok' : 'warn';
    var over = r.excess > 0;
    var lines = [
      '적용 한도 ' + wonText(r.limitKrw) + ' (' + groupDigits(r.limitSdr) + ' SDR)',
      '내 손해액 ' + wonText(r.loss) + ' · ' + r.kindLabel,
      '예상 배상액 ' + wonText(r.payable) + (over ? ' (한도 초과 ' + wonText(r.excess) + ')' : ''),
      over ? '한도 초과분 -' + wonText(r.excess) : '한도 여유 +' + wonText(Math.max(0, r.effectiveLimit - r.loss)),
      '통지 기한 ' + dotDate(r.noticeDate) + '까지 (' + r.noticeDays + '일)',
      r.routeLabel + ' · ' + r.kindLabel
    ];
    return {
      tool: '수하물 보상 한도 계산', tone: tone, badge: r.statusLabel, headline: r.headline,
      lines: lines, date: dateFromResult('bcs'),
      url: 'airpick-kr.github.io/baggage-comp.html', filename: 'airpick-baggage-comp.png'
    };
  };

  providers.lp = function () {
    var ui = g.Leave2027UI;
    var r = ui && ui.currentResult ? ui.currentResult() : null;
    if (!r || !r.best) return null;
    var b = r.best;
    var bk = b.booking || {};
    var leaveDates = b.leaveDates || [];
    var used = [];
    for (var i = 0; i < leaveDates.length; i++) used.push(shortDate(leaveDates[i]));
    var gold = bk.status === 'wait' ? 'D-' + bk.goldDday : (bk.status === 'passed' ? '골든타임 지남' : '지난 일정');
    var lines = [
      '최대 연속 여행일 ' + b.days + '일 · 연차 ' + r.leaveDays + '일',
      '출국 추천일 ' + shortDate(b.start) + ' · 귀국일 ' + shortDate(b.end),
      '연차 사용일 ' + (used.length ? used.join(', ') : '없음'),
      '예약 골든타임 ' + gold + ' (' + dotDate(bk.goldDate) + ' · ' + (bk.routeLabel || '') + ' ' + bk.windowDays + '일 전)',
      '출국까지 ' + (bk.tripDday >= 0 ? 'D-' + bk.tripDday : '지남') + ' (' + dotDate(r.today) + ' 기준)'
    ];
    return {
      tool: '2027 황금연휴 연차 조합', tone: 'ok',
      badge: '연차 ' + r.leaveDays + '일 · 최대 ' + b.days + '일',
      headline: dotDate(b.start) + ' ~ ' + dotDate(b.end) + ' — ' + b.label + ' ' + b.days + '일',
      lines: lines, date: dateFromResult('lp'),
      url: 'airpick-kr.github.io/leave-2027.html', filename: 'airpick-leave-2027.png'
    };
  };

  function register(prefix, fn) {
    if (prefix && typeof fn === 'function') providers[String(prefix)] = fn;
  }

  /* ------------------------------------------------ 결과 패널 DOM 추출 */
  function q(root, sel) {
    if (!root) return null;
    try { return root.querySelector(sel); } catch (e) { return null; }
  }
  function qa(root, sel) {
    if (!root) return [];
    try { return Array.prototype.slice.call(root.querySelectorAll(sel)); } catch (e) { return []; }
  }
  function textOf(node) { return node ? clean(node.textContent) : ''; }

  var SPECIAL_CONTAINERS = {
    ed: ['ed-panel'], ic: ['ic-summary'], ep: ['ep-phrases'], tg: ['tg-list'], cl: ['cl-groups'], pack: ['pack-groups']
  };

  function findResultContainer(prefix, btn) {
    if (typeof document === 'undefined') return null;
    var ids = [prefix + '-result', prefix + '-summary'].concat(SPECIAL_CONTAINERS[prefix] || []);
    for (var i = 0; i < ids.length; i++) {
      var n = document.getElementById(ids[i]);
      if (n) return n;
    }
    return null;
  }

  function cleanHeading(s) {
    var t = clean(s).replace(/^\s*\d+\.\s*/, '');
    t = t.split(/\s+[—–-]\s+/)[0];
    return clean(t).slice(0, 42);
  }

  function toolNameFor(btn, root) {
    if (typeof document === 'undefined') return '에어픽 여행 도구';
    var h1s = document.querySelectorAll('h1');
    var rows = document.querySelectorAll('.calc__actions, .cl__actions, .pk__actions, .ed__actions, .ep__actions');
    if (rows.length <= 1 && h1s.length === 1) return cleanHeading(h1s[0].textContent) || '에어픽 여행 도구';
    var hs = document.querySelectorAll('h1, h2, h3');
    var best = '';
    for (var i = 0; i < hs.length; i++) {
      var h = hs[i];
      if (root && root.contains(h)) continue;
      if (h === btn || (h.compareDocumentPosition && (h.compareDocumentPosition(btn) & 4))) best = textOf(h);
    }
    if (best) return cleanHeading(best);
    return h1s.length ? cleanHeading(h1s[0].textContent) : '에어픽 여행 도구';
  }

  function urlLabelFor() {
    if (typeof document === 'undefined') return 'airpick-kr.github.io';
    var link = document.querySelector('link[rel="canonical"]');
    var href = link ? (link.getAttribute('href') || '') : '';
    if (!href) return location.host + location.pathname;
    return href.replace(/^https?:\/\//, '').replace(/\/$/, '/') || 'airpick-kr.github.io';
  }

  function dateFromRoot(root) {
    if (root) {
      var foot = q(root, '[class*="__foot"]');
      var m = clean(foot ? foot.textContent : '').match(/기준일\s*(\d{4}[-.]\d{1,2}[-.]\d{1,2})/);
      if (m) return normalizeDate(m[1]);
      var whole = q(root, '[class*="__meta"]');
      var m2 = clean(whole ? whole.textContent : '').match(/(?:기준일|확인일)\s*(\d{4}[-.]\d{1,2}[-.]\d{1,2})/);
      if (m2) return normalizeDate(m2[1]);
    }
    return todayISO();
  }

  function lineOfLi(li) {
    var span = q(li, 'span'), strong = q(li, 'strong');
    if (span && strong) return clean(textOf(span) + ' · ' + textOf(strong));
    return textOf(li);
  }

  function collectGenericLines(root) {
    var sels = ['[class*="__numbers"] > li', '.result__lines > li', '[class*="__lines"] > li',
      '[class*="__rows"] > li', '[class*="__checks"] > li', '[class*="__list"] > li', '[class*="__tels"] > li'];
    var out = [], seen = {};
    for (var s = 0; s < sels.length && out.length < MAX_LINES; s++) {
      var nodes = qa(root, sels[s]);
      for (var i = 0; i < nodes.length && out.length < MAX_LINES; i++) {
        var line = lineOfLi(nodes[i]);
        if (!line || seen[line]) continue;
        seen[line] = true;
        out.push(line);
      }
    }
    return out;
  }

  function pickNode(root, sels) {
    for (var i = 0; i < sels.length; i++) {
      var node = q(root, sels[i]);
      if (node && textOf(node)) return node;
    }
    return null;
  }

  function toneFromClass(node) {
    var cls = node ? String(node.className || '') : '';
    if (/--(ok|good|easy|gain|best|yes)\b/.test(cls) || /\b(is-ok|is-best)\b/.test(cls)) return 'ok';
    if (/--(warn|mid|caution|notice)\b/.test(cls)) return 'warn';
    if (/--(need|short|bad|high|risk|no)\b/.test(cls)) return 'need';
    return '';
  }

  function pickText(root, sels) {
    var node = pickNode(root, sels);
    return node ? textOf(node) : '';
  }

  var specialExtractors = {
    ed: function (root, base) {
      base.badge = textOf(q(root, '.ed__badge'));
      base.headline = textOf(q(root, '.ed__title'));
      var badgeNode = q(root, '.ed__badge');
      var cls = badgeNode ? String(badgeNode.className) : '';
      base.tone = /required/.test(cls) ? 'warn' : (/free|ok/.test(cls) ? 'ok' : 'info');
      var lines = [];
      qa(root, '.ed__fact').forEach(function (f) {
        var k = textOf(q(f, '.ed__fact-k')), v = textOf(q(f, 'strong'));
        if (k && v && lines.length < 4) lines.push(k + ' · ' + v);
      });
      qa(root, '.ed__doc').forEach(function (d) {
        var b = textOf(q(d, '.ed__doc-badge')), n = textOf(q(d, 'strong'));
        if (b && n && lines.length < 6) lines.push(b + ' · ' + n);
      });
      base.lines = lines;
      return base;
    },
    ic: function (root, base) {
      var strong = textOf(q(root, 'strong'));
      var span = textOf(q(root, 'span'));
      var parts = span.split(' · ');
      base.badge = parts[0] || '보험 체크';
      base.headline = strong || '여행자보험·취소수수료 체크';
      base.tone = 'info';
      var lines = [];
      qa(root.ownerDocument || root, '#ic-covs .ic__cov').forEach(function (c) {
        var n = textOf(q(c, '.ic__cov-name')), b = textOf(q(c, '.ic__badge'));
        if (n && lines.length < 5) lines.push(n + ' · ' + b);
      });
      if (parts.length > 1 && lines.length < 6) lines.push(parts.slice(1).join(' · '));
      base.lines = (lines.length >= 3 ? lines.slice(0, 6) : collectGenericLines(root));
      return base;
    },
    ep: function (root, base) {
      var count = textOf(document.getElementById('ep-count'));
      var title = textOf(document.getElementById('ep-title'));
      base.badge = count.split(' · ')[0] || '현장 대처 문구';
      base.headline = title || '현장 대처·보상 청구 문구';
      base.tone = 'info';
      var lines = [];
      qa(root, '.pb__ko').forEach(function (p) { if (lines.length < 4) lines.push(textOf(p)); });
      count.split(' · ').slice(1, 3).forEach(function (p) { if (p && lines.length < 6) lines.push(p); });
      base.lines = lines;
      return base;
    },
    tg: function (root, base) {
      var count = textOf(document.getElementById('tg-count'));
      var parts = count.split(' · ');
      base.badge = parts.slice(0, 2).join(' · ') || '공항 시설';
      base.headline = base.tool;
      base.tone = 'info';
      var lines = [];
      qa(root, '.tg__card').forEach(function (c) {
        var t = textOf(q(c, '.tg__title')), m = textOf(q(c, '.tg__meta'));
        if (t && lines.length < 6) lines.push(m ? t + ' · ' + m : t);
      });
      base.lines = lines;
      return base;
    },
    cl: function (root, base) {
      var prog = textOf(document.getElementById('cl-progress'));
      base.badge = prog || '출국 체크리스트';
      base.headline = base.tool;
      base.tone = 'info';
      var lines = [];
      qa(root, '.cl__group').forEach(function (g) {
        var t = textOf(q(g, '.cl__title')), c = textOf(q(g, '.cl__count'));
        if (t && lines.length < 6) lines.push(c ? t + ' · ' + c : t);
      });
      base.lines = lines.length ? lines : ['체크한 항목은 이 브라우저에만 저장됩니다'];
      return base;
    },
    pack: function (root, base) {
      var prog = textOf(document.getElementById('pack-progress'));
      base.badge = prog || '스마트 패킹';
      base.headline = base.tool;
      base.tone = 'info';
      var lines = [];
      qa(root, '.pk__group').forEach(function (g) {
        var t = textOf(q(g, '.pk__title')), c = textOf(q(g, '.pk__count'));
        if (t && lines.length < 6) lines.push(c ? t + ' · ' + c : t);
      });
      base.lines = lines.length ? lines : ['체크한 항목은 이 브라우저에만 저장됩니다'];
      return base;
    },
    cg: function (root, base) {
      var cols = qa(root, '.cg__res-col');
      if (cols.length >= 2) {
        var l0 = textOf(q(cols[0], '.cg__res-label')), b0 = textOf(q(cols[0], '.cg__res-big')), s0 = textOf(q(cols[0], '.cg__res-sub'));
        var l1 = textOf(q(cols[1], '.cg__res-label')), b1 = textOf(q(cols[1], '.cg__res-big')), s1 = textOf(q(cols[1], '.cg__res-sub'));
        base.badge = '공항 도착 ' + b0 + ' · 집 출발 ' + b1;
        base.headline = s0 || (l0 + ' ' + b0);
        base.lines = [l0 + ' ' + b0, l1 + ' ' + b1, s0, s1];
        base.tone = 'ok';
        return base;
      }
      return null;
    },
    rwc: function (root, base) {
      base.badge = textOf(q(root, '.rwc__badge'));
      base.headline = textOf(q(root, '.rwc__combo'));
      var detail = textOf(q(root, '.rwc__detail'));
      var card = q(root, '.rwc__card--best') || q(root, '.rwc__card');
      if (card) {
        var items = qa(card, '.rwc__items li');
        var lines = [];
        items.forEach(function (li) {
          var k = textOf(q(li, '.rwc__k')), v = textOf(q(li, '.rwc__v'));
          if (k && lines.length < 6) lines.push(k + ' · ' + v);
        });
        if (lines.length >= 3) {
          base.lines = lines;
          base.tone = 'ok';
          return base;
        }
      }
      if (detail) {
        base.lines = [detail];
        base.tone = 'ok';
        return base;
      }
      return null;
    },
    nb: function (root, base) {
      base.badge = pickText(root, ['[class*="__badge"]']);
      base.headline = pickText(root, ['[class*="__headline"]']);
      var lines = [];
      qa(root, '.nb__card').forEach(function (c) {
        var name = textOf(q(c, '.nb__routename')), state = textOf(q(c, '.nb__state'));
        var meta = textOf(q(c, '.nb__meta'));
        if (name && lines.length < 6) lines.push(state ? name + ' · ' + state : (meta ? name + ' · ' + meta : name));
      });
      if (lines.length) {
        base.lines = lines;
        base.tone = 'info';
        return base;
      }
      return null;
    }
  };

  function extractFromDom(prefix, btn) {
    if (typeof document === 'undefined') return null;
    var root = findResultContainer(prefix, btn);
    if (!root) return null;
    var base = {
      tool: toolNameFor(btn, root), tone: 'info', badge: '', headline: '', lines: [],
      date: dateFromRoot(root), url: urlLabelFor(), filename: 'airpick-' + prefix + '-card.png'
    };
    var badgeSels = ['[class*="__badge"]', '[class*="__verdict"]', '.result__pill', '[class*="__country"]'];
    var headSels = ['[class*="__headline"]', '.result__big', '[class*="__combo"]', '[class*="__res-big"]', '.result__sub'];
    var badgeNode = null;
    var special = specialExtractors[prefix];
    if (special) {
      var res = null;
      try { res = special(root, base, btn); } catch (e) { res = null; }
      if (res) {
        if (!res.badge) {
          badgeNode = pickNode(root, badgeSels);
          res.badge = badgeNode ? textOf(badgeNode) : '';
        }
        if (!res.headline) res.headline = pickText(root, headSels);
        if (!res.lines || !res.lines.length) res.lines = collectGenericLines(root);
        if (!res.tone || res.tone === 'info') { var tt = toneFromClass(badgeNode); if (tt) res.tone = tt; }
        if (res.lines && res.lines.length) return res;
      }
    }
    badgeNode = pickNode(root, badgeSels);
    base.badge = badgeNode ? textOf(badgeNode) : '';
    base.headline = pickText(root, headSels);
    base.lines = collectGenericLines(root);
    var inferred = toneFromClass(badgeNode);
    if (inferred) base.tone = inferred;
    if (!base.badge && !base.headline && !base.lines.length) return null;
    return base;
  }

  function resolveData(prefix, btn) {
    var data = null;
    var fn = providers[prefix];
    if (fn) {
      try { data = fn(btn); } catch (e) { data = null; }
    }
    if (!data) {
      try { data = extractFromDom(prefix, btn); } catch (e) { data = null; }
    }
    if (!data) return null;
    if (!data.url) data.url = urlLabelFor();
    if (!data.date) data.date = todayISO();
    if (!data.filename) data.filename = 'airpick-' + prefix + '-card.png';
    return normalize(data);
  }

  /* ------------------------------------------------ 버튼 연결 */
  function handleClick(btn) {
    var prefix = btn.getAttribute('data-share-card') || '';
    if (!prefix) return;
    var data = resolveData(prefix, btn);
    if (!data) {
      setStatus(prefix, '이미지를 만들 결과가 없습니다. 입력을 확인한 뒤 다시 눌러 주세요.');
      toast('이미지를 만들 결과가 없습니다');
      return;
    }
    btn.disabled = true;
    save(data, function (state) {
      btn.disabled = false;
      var msg = '';
      if (state === 'shared') msg = '결과 이미지를 공유했습니다.';
      else if (state === 'saved') msg = '결과 이미지(PNG)를 저장했습니다.';
      else if (state === 'failed') msg = '이미지를 저장하지 못했습니다. 다시 시도해 주세요.';
      setStatus(prefix, msg);
      if (msg) toast(msg);
    });
  }

  var bound = false;
  function init() {
    if (bound || typeof document === 'undefined') return;
    bound = true;
    document.addEventListener('click', function (event) {
      var t = event.target;
      while (t && t !== document && !(t.getAttribute && t.getAttribute('data-share-card'))) t = t.parentNode;
      if (!t || t === document || !t.getAttribute) return;
      event.preventDefault();
      handleClick(t);
    });
  }

  g.AirPickShareCard = {
    WIDTH: WIDTH,
    HEIGHT: HEIGHT,
    PALETTE: PALETTE,
    MAX_LINES: MAX_LINES,
    normalize: normalize,
    toneColors: toneColors,
    fitText: fitText,
    wrapLines: wrapLines,
    compose: compose,
    render: render,
    save: save,
    register: register,
    providers: providers,
    extractFromDom: extractFromDom,
    resolveData: resolveData,
    handleClick: handleClick,
    toast: toast,
    init: init
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
