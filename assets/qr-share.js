/* =========================================================
   에어픽(AirPick) — QR · 링크 공유 (20차)
   ---------------------------------------------------------
   · 외부 QR API를 전혀 쓰지 않습니다. QR 행렬·오류정정(Reed–Solomon)·
     마스크 선택·렌더(SVG/Canvas)를 모두 이 파일 안에서 계산합니다(외부 전송 0).
   · QR 규격: 바이트 모드(UTF-8) · 오류정정 M · 버전 1~9 자동 선택 ·
     quiet zone 4모듈 포함. 최대 180바이트(URL 용).
   · 버튼: [data-qr-share] → 모달
       ① 현재 URL + [링크 복사]
       ② 스캔 가능한 QR 코드(SVG)
       ③ [QR 이미지 저장](PNG, 12px/모듈)
       ④ Web Share API(navigator.share) 지원 시 [공유하기]
   · 순수 클라이언트. 브라우저 저장소·쿠키·네트워크를 사용하지 않습니다.
   ========================================================= */
(function (g) {
  'use strict';

  var QUIET = 4;
  var MAX_VERSION = 9;
  var BTN_ATTR = 'data-qr-share';

  /* 버전 1~9 · 오류정정 M — [데이터 코드워드 수, 블록당 EC 코드워드 수, [[블록 수, 블록당 데이터], ...]] */
  var VERSIONS_M = [
    null,
    [16, 10, [[1, 16]]],
    [28, 16, [[1, 28]]],
    [44, 26, [[1, 44]]],
    [64, 18, [[2, 32]]],
    [86, 24, [[2, 43]]],
    [108, 16, [[4, 27]]],
    [124, 18, [[4, 31]]],
    [154, 22, [[2, 38], [2, 39]]],
    [182, 22, [[3, 36], [2, 37]]]
  ];

  /* 정렬 패턴 중심 좌표 (버전 1~9) */
  var ALIGN = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46]
  ];

  /* 버전 정보 18비트 (버전 7~9) */
  var VERSION_INFO = [0, 0, 0, 0, 0, 0, 0, 0x07C94, 0x085BC, 0x09A99];

  /* ---------- GF(256) · Reed–Solomon ---------- */
  var GF_EXP = [];
  var GF_LOG = [];
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (var j = 255; j < 512; j++) GF_EXP[j] = GF_EXP[j - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsDivisor(degree) {
    var result = [];
    for (var i = 0; i < degree; i++) result.push(0);
    result[degree - 1] = 1;
    var root = 1;
    for (var n = 0; n < degree; n++) {
      for (var j = 0; j < result.length; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return result;
  }

  function rsRemainder(data, divisor) {
    var result = [];
    for (var i = 0; i < divisor.length; i++) result.push(0);
    for (var k = 0; k < data.length; k++) {
      var factor = data[k] ^ result.shift();
      result.push(0);
      for (var j = 0; j < divisor.length; j++) result[j] ^= gfMul(divisor[j], factor);
    }
    return result;
  }

  /* ---------- 바이트 · 데이터 코드워드 ---------- */
  function utf8Bytes(text) {
    var s = String(text === null || text === undefined ? '' : text);
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length) {
        var c2 = s.charCodeAt(i + 1);
        if (c2 >= 0xDC00 && c2 <= 0xDFFF) {
          c = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
          i++;
        }
      }
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
      } else if (c < 0x10000) {
        out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      } else {
        out.push(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
    }
    return out;
  }

  function pickVersion(byteLen) {
    for (var v = 1; v <= MAX_VERSION; v++) {
      var capBits = VERSIONS_M[v][0] * 8;
      if (4 + 8 + byteLen * 8 <= capBits) return v;
    }
    return 0;
  }

  function buildDataCodewords(bytes, version) {
    var capBits = VERSIONS_M[version][0] * 8;
    var bits = [];
    function push(val, len) {
      for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    }
    push(4, 4);                 /* 바이트 모드 0100 */
    push(bytes.length, 8);      /* 버전 1~9는 8비트 길이 */
    for (var b = 0; b < bytes.length; b++) push(bytes[b], 8);
    var term = Math.min(4, capBits - bits.length);
    for (var t = 0; t < term; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var words = [];
    for (var i = 0; i < bits.length; i += 8) {
      var v = 0;
      for (var k = 0; k < 8; k++) v = (v << 1) | bits[i + k];
      words.push(v);
    }
    var pads = [0xEC, 0x11];
    var pi = 0;
    while (words.length < VERSIONS_M[version][0]) {
      words.push(pads[pi % 2]);
      pi++;
    }
    return words;
  }

  function interleave(words, version) {
    var spec = VERSIONS_M[version];
    var ecLen = spec[1];
    var groups = spec[2];
    var divisor = rsDivisor(ecLen);
    var blocks = [];
    var ecBlocks = [];
    var maxLen = 0;
    var k = 0;
    for (var gi = 0; gi < groups.length; gi++) {
      var count = groups[gi][0];
      var len = groups[gi][1];
      if (len > maxLen) maxLen = len;
      for (var c = 0; c < count; c++) {
        var dat = words.slice(k, k + len);
        k += len;
        blocks.push(dat);
        ecBlocks.push(rsRemainder(dat, divisor));
      }
    }
    var out = [];
    var i, j, b2;
    for (i = 0; i < maxLen; i++) {
      for (j = 0; j < blocks.length; j++) if (i < blocks[j].length) out.push(blocks[j][i]);
    }
    for (i = 0; i < ecLen; i++) {
      for (b2 = 0; b2 < ecBlocks.length; b2++) out.push(ecBlocks[b2][i]);
    }
    return out;
  }

  function getBit(x, i) { return ((x >>> i) & 1) !== 0; }

  /* ---------- 행렬 ---------- */
  function drawFormatBits(modules, size, mask) {
    /* 오류정정 M = 00 */
    var data = (0 << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;
    function set(x, y, dark) { modules[y][x] = !!dark; }
    /* 첫 번째 복사본 (좌상단 파인더 주변) */
    for (var a = 0; a <= 5; a++) set(8, a, getBit(bits, a));
    set(8, 7, getBit(bits, 6));
    set(8, 8, getBit(bits, 7));
    set(7, 8, getBit(bits, 8));
    for (var b = 9; b < 15; b++) set(14 - b, 8, getBit(bits, b));
    /* 두 번째 복사본 (좌하단·우상단) */
    for (var c = 0; c < 8; c++) set(size - 1 - c, 8, getBit(bits, c));
    for (var d = 8; d < 15; d++) set(8, size - 15 + d, getBit(bits, d));
    set(8, size - 8, true); /* 다크 모듈 */
  }

  function buildBase(version, codewords) {
    var size = version * 4 + 17;
    var modules = [];
    var isFunc = [];
    var y, x;
    for (y = 0; y < size; y++) {
      var rowM = [], rowF = [];
      for (x = 0; x < size; x++) { rowM.push(false); rowF.push(false); }
      modules.push(rowM);
      isFunc.push(rowF);
    }
    function setFunc(fx, fy, dark) {
      if (fx < 0 || fy < 0 || fx >= size || fy >= size) return;
      modules[fy][fx] = !!dark;
      isFunc[fy][fx] = true;
    }
    /* 타이밍 패턴 */
    for (var i = 0; i < size; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }
    /* 파인더 패턴 + 분리 여백 */
    function drawFinder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFunc(cx + dx, cy + dy, dist !== 2 && dist !== 4);
        }
      }
    }
    drawFinder(3, 3);
    drawFinder(size - 4, 3);
    drawFinder(3, size - 4);
    /* 정렬 패턴 */
    var centers = ALIGN[version];
    var last = centers.length - 1;
    for (var ci = 0; ci < centers.length; ci++) {
      for (var cj = 0; cj < centers.length; cj++) {
        if ((ci === 0 && cj === 0) || (ci === 0 && cj === last) || (ci === last && cj === 0)) continue;
        var acx = centers[ci], acy = centers[cj];
        for (var ay = -2; ay <= 2; ay++) {
          for (var ax = -2; ax <= 2; ax++) {
            setFunc(acx + ax, acy + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1);
          }
        }
      }
    }
    /* 버전 정보 (버전 7~9) */
    if (version >= 7) {
      var vb = VERSION_INFO[version];
      for (var vi = 0; vi < 18; vi++) {
        var bit = getBit(vb, vi);
        var va = size - 11 + (vi % 3);
        var vb2 = Math.floor(vi / 3);
        setFunc(va, vb2, bit);
        setFunc(vb2, va, bit);
      }
    }
    /* 포맷 정보 자리 확보(마스크 0으로 임시 기록) */
    drawFormatBits(modules, size, 0);
    /* 포맷 정보 위치를 함수 영역으로 표시 */
    for (var f = 0; f <= 5; f++) isFunc[f][8] = true;
    isFunc[7][8] = true;
    isFunc[8][8] = true;
    isFunc[8][7] = true;
    for (var f2 = 9; f2 < 15; f2++) isFunc[8][14 - f2] = true;
    for (var f3 = 0; f3 < 8; f3++) isFunc[8][size - 1 - f3] = true;
    for (var f4 = 8; f4 < 15; f4++) isFunc[size - 15 + f4][8] = true;
    isFunc[size - 8][8] = true;

    /* 데이터 배치 — 오른쪽 아래에서 위·아래 지그재그 */
    var bitIdx = 0;
    var totalBits = codewords.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var px = right - j;
          var upward = ((right + 1) & 2) === 0;
          var py = upward ? size - 1 - vert : vert;
          if (!isFunc[py][px] && bitIdx < totalBits) {
            modules[py][px] = getBit(codewords[bitIdx >>> 3], 7 - (bitIdx & 7));
            bitIdx++;
          }
        }
      }
    }
    return { size: size, modules: modules, isFunc: isFunc };
  }

  function maskAt(mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return (x * y) % 2 + (x * y) % 3 === 0;
      case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
      case 7: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
      default: return false;
    }
  }

  function applyMask(base, mask) {
    var size = base.size;
    var modules = [];
    for (var y = 0; y < size; y++) {
      var row = [];
      for (var x = 0; x < size; x++) {
        var v = base.modules[y][x];
        if (!base.isFunc[y][x] && maskAt(mask, x, y)) v = !v;
        row.push(v);
      }
      modules.push(row);
    }
    drawFormatBits(modules, size, mask);
    return modules;
  }

  function countFinderLike(line) {
    var n = 0;
    for (var i = 0; i + 11 <= line.length; i++) {
      var s = line.substr(i, 11);
      if (s === '10111010000' || s === '00001011101') n++;
    }
    return n;
  }

  function penalty(modules, size) {
    var result = 0;
    var dark = 0;
    var x, y;
    for (y = 0; y < size; y++) {
      var runColor = false;
      var run = 0;
      var line = '';
      for (x = 0; x < size; x++) {
        var cell = modules[y][x];
        if (cell) dark++;
        line += cell ? '1' : '0';
        if (cell === runColor) {
          run++;
          if (run === 5) result += 3;
          else if (run > 5) result += 1;
        } else {
          runColor = cell;
          run = 1;
        }
      }
      result += countFinderLike(line) * 40;
    }
    for (x = 0; x < size; x++) {
      var runColorC = false;
      var runC = 0;
      var lineC = '';
      for (y = 0; y < size; y++) {
        var cellC = modules[y][x];
        lineC += cellC ? '1' : '0';
        if (cellC === runColorC) {
          runC++;
          if (runC === 5) result += 3;
          else if (runC > 5) result += 1;
        } else {
          runColorC = cellC;
          runC = 1;
        }
      }
      result += countFinderLike(lineC) * 40;
    }
    for (y = 0; y < size - 1; y++) {
      for (x = 0; x < size - 1; x++) {
        var c0 = modules[y][x];
        if (c0 === modules[y][x + 1] && c0 === modules[y + 1][x] && c0 === modules[y + 1][x + 1]) result += 3;
      }
    }
    var total = size * size;
    var k = Math.floor(Math.abs(dark * 100 / total - 50) / 5);
    result += k * 10;
    return result;
  }

  /* 공개: 텍스트 → QR 행렬 */
  function encode(text) {
    var str = String(text === null || text === undefined ? '' : text);
    if (!str) return null;
    var bytes = utf8Bytes(str);
    var version = pickVersion(bytes.length);
    if (!version) return null;
    var words = buildDataCodewords(bytes, version);
    var codewords = interleave(words, version);
    var base = buildBase(version, codewords);
    var bestMask = 0;
    var bestModules = null;
    var bestScore = Infinity;
    for (var m = 0; m < 8; m++) {
      var candidate = applyMask(base, m);
      var score = penalty(candidate, base.size);
      if (score < bestScore) {
        bestScore = score;
        bestMask = m;
        bestModules = candidate;
      }
    }
    return {
      text: str,
      version: version,
      size: base.size,
      mask: bestMask,
      penalty: bestScore,
      ecc: 'M',
      modules: bestModules
    };
  }

  /* 공개: QR → SVG 문자열 (quiet zone 포함, 인라인용 — xmlns 생략) */
  function toSvg(matrix, opts) {
    if (!matrix || !matrix.modules) return '';
    var quiet = (opts && typeof opts.quiet === 'number') ? opts.quiet : QUIET;
    var n = matrix.size;
    var dim = n + quiet * 2;
    var d = '';
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (matrix.modules[y][x]) d += 'M' + (x + quiet) + ' ' + (y + quiet) + 'h1v1h-1z';
      }
    }
    var label = (opts && opts.label) ? String(opts.label).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') : 'QR 코드';
    return '<svg class="qr-svg" viewBox="0 0 ' + dim + ' ' + dim + '" width="' + (opts && opts.px ? opts.px : 240) + '" height="' + (opts && opts.px ? opts.px : 240) +
      '" role="img" aria-label="' + label + '" shape-rendering="crispEdges">' +
      '<rect x="0" y="0" width="' + dim + '" height="' + dim + '" fill="#ffffff"/>' +
      '<path d="' + d + '" fill="#000000"/>' +
      '</svg>';
  }

  /* 화면(Canvas)용 그리기 — PNG 저장에 사용 */
  function drawToCanvas(matrix, opts, canvas) {
    var quiet = (opts && typeof opts.quiet === 'number') ? opts.quiet : QUIET;
    var scale = (opts && opts.scale) ? opts.scale : 12;
    var dim = (matrix.size + quiet * 2) * scale;
    var c = canvas || document.createElement('canvas');
    c.width = dim;
    c.height = dim;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = '#000000';
    for (var y = 0; y < matrix.size; y++) {
      for (var x = 0; x < matrix.size; x++) {
        if (matrix.modules[y][x]) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
      }
    }
    return c;
  }

  function pageSlug(url) {
    var s = String(url || '');
    var hashAt = s.indexOf('#');
    var noHash = (hashAt >= 0 ? s.substring(0, hashAt) : s).split('?')[0];
    var file = noHash.substring(noHash.lastIndexOf('/') + 1).replace(/\.html?$/i, '') || 'home';
    var hash = hashAt >= 0 ? s.substring(hashAt + 1).replace(/[^a-z0-9\-]/gi, '') : '';
    return (file + (hash ? '-' + hash : '')).toLowerCase();
  }

  function qrFilename(url) {
    return 'airpick-qr-' + pageSlug(url) + '.png';
  }

  /* ---------- 모달 UI ---------- */
  var modal = null;
  var lastFocus = null;
  var currentUrl = '';

  function q(sel, root) { return (root || document).querySelector(sel); }

  function setStatus(msg) {
    if (!modal) return;
    var el = q('[data-qr-status]', modal);
    if (el) el.textContent = msg || '';
  }

  function ensureModal() {
    if (modal || typeof document === 'undefined' || !document.createElement) return modal;
    modal = document.createElement('div');
    modal.className = 'qr-overlay';
    modal.id = 'qr-modal';
    modal.hidden = true;
    modal.innerHTML =
      '<div class="qr-modal" role="dialog" aria-modal="true" aria-labelledby="qr-modal-title">' +
        '<div class="qr-modal__head">' +
          '<h2 class="qr-modal__title" id="qr-modal-title">QR · 링크 공유</h2>' +
          '<button type="button" class="qr-modal__close" data-qr-close aria-label="닫기">닫기</button>' +
        '</div>' +
        '<p class="qr-modal__sub">휴대폰 카메라로 아래 QR을 스캔하면 이 화면을 바로 엽니다.</p>' +
        '<div class="qr-modal__qr" data-qr-code></div>' +
        '<div class="qr-modal__urlrow">' +
          '<input type="text" class="qr-modal__url" data-qr-url readonly aria-label="공유 링크" />' +
          '<button type="button" class="qr-modal__btn qr-modal__btn--primary" data-qr-copy>링크 복사</button>' +
        '</div>' +
        '<div class="qr-modal__actions">' +
          '<button type="button" class="qr-modal__btn" data-qr-save>QR 이미지 저장</button>' +
          '<button type="button" class="qr-modal__btn" data-qr-web-share hidden>공유하기</button>' +
        '</div>' +
        '<p class="qr-modal__status" data-qr-status role="status" aria-live="polite"></p>' +
        '<p class="qr-modal__note">QR 코드는 이 기기에서 바로 만들어지며 외부로 전송되지 않습니다. 계산기 입력값이 있으면 링크에 함께 담겨 열면 그대로 복원됩니다.</p>' +
      '</div>';
    document.body.appendChild(modal);

    modal.addEventListener('click', function (event) {
      var t = event.target;
      if (t === modal) { closeModal(); return; }
      while (t && t !== modal && !(t.getAttribute && (t.getAttribute('data-qr-close') !== null || t.getAttribute('data-qr-copy') !== null || t.getAttribute('data-qr-save') !== null || t.getAttribute('data-qr-web-share') !== null))) t = t.parentNode;
      if (!t || t === modal) return;
      if (t.getAttribute('data-qr-close') !== null) { closeModal(); return; }
      if (t.getAttribute('data-qr-copy') !== null) { copyLink(); return; }
      if (t.getAttribute('data-qr-save') !== null) { saveQrPng(); return; }
      if (t.getAttribute('data-qr-web-share') !== null) { webShare(); return; }
    });
    return modal;
  }

  function withState(btn, url) {
    /* 22차: 계산기 입력값이 기본값과 다르면 ?s=… 로 링크에 함께 담습니다(열면 그대로 복원). */
    if (g.AirPickUrlState && typeof g.AirPickUrlState.buildFor === 'function') {
      try {
        var next = g.AirPickUrlState.buildFor(btn, url);
        if (next) return next;
      } catch (e) { /* 상태 모듈 오류는 무시하고 기본 링크 */ }
    }
    return url;
  }

  function currentShareUrl(btn, loc) {
    var l = loc || g.location || {};
    var href = String(l.href || '');
    var base = href.split('#')[0].split('?')[0];
    var doc = (btn && btn.ownerDocument) || (typeof document !== 'undefined' ? document : null);
    if (doc && doc.querySelectorAll) {
      var btns = doc.querySelectorAll('[' + BTN_ATTR + ']');
      if (btns.length > 1 && btn && btn.closest) {
        var sec = btn.closest('section[id]');
        if (sec && sec.id) return withState(btn, base + '#' + sec.id);
      }
    }
    return withState(btn, base);
  }

  function copyLink() {
    if (!currentUrl) return;
    var done = function (ok) {
      setStatus(ok ? '링크를 복사했습니다.' : '복사하지 못했습니다. 주소를 길게 눌러 복사해 주세요.');
    };
    var fallback = function () {
      try {
        var input = q('[data-qr-url]', modal);
        if (input) { input.focus(); input.select(); }
        var ok = document.execCommand && document.execCommand('copy');
        done(!!ok);
      } catch (e) { done(false); }
    };
    if (g.navigator && g.navigator.clipboard && g.navigator.clipboard.writeText) {
      g.navigator.clipboard.writeText(currentUrl).then(function () { done(true); }, fallback);
    } else {
      fallback();
    }
  }

  function saveQrPng() {
    if (!currentUrl) return;
    var matrix = encode(currentUrl);
    if (!matrix) { setStatus('QR을 만들 수 없습니다.'); return; }
    var canvas = drawToCanvas(matrix, { scale: 12, quiet: QUIET });
    var name = qrFilename(currentUrl);
    function finish(ok) { setStatus(ok ? 'QR 이미지(PNG)를 저장했습니다.' : '이미지를 저장하지 못했습니다.'); }
    var download = function (hrefOrBlob, isObject) {
      try {
        var a = document.createElement('a');
        a.download = name;
        if (isObject) {
          var blobUrl = (g.URL && g.URL.createObjectURL) ? g.URL.createObjectURL(hrefOrBlob) : '';
          if (!blobUrl) { finish(false); return; }
          a.href = blobUrl;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { try { g.URL.revokeObjectURL(blobUrl); } catch (e) {} }, 4000);
        } else {
          a.href = hrefOrBlob;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
        finish(true);
      } catch (e) { finish(false); }
    };
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) { if (blob) download(blob, true); else download(canvas.toDataURL('image/png'), false); }, 'image/png');
    } else {
      download(canvas.toDataURL('image/png'), false);
    }
  }

  function webShare() {
    if (!currentUrl || !g.navigator || typeof g.navigator.share !== 'function') return;
    try {
      var p = g.navigator.share({ title: document.title || '에어픽', url: currentUrl });
      if (p && p.then) p.then(function () { setStatus('공유 창을 열었습니다.'); }, function () {});
    } catch (e) { /* 사용자가 취소하거나 미지원 */ }
  }

  function openModal(url, title) {
    if (typeof document === 'undefined') return null;
    ensureModal();
    if (!modal) return null;
    currentUrl = String(url || '');
    var input = q('[data-qr-url]', modal);
    if (input) input.value = currentUrl;
    var qrBox = q('[data-qr-code]', modal);
    var matrix = encode(currentUrl);
    if (qrBox) {
      qrBox.innerHTML = matrix ? toSvg(matrix, { quiet: QUIET, px: 240, label: (title || '에어픽') + ' QR 코드' }) : '';
    }
    var shareBtn = q('[data-qr-web-share]', modal);
    if (shareBtn) {
      var canShare = !!(g.navigator && typeof g.navigator.share === 'function');
      if (canShare) shareBtn.removeAttribute('hidden');
      else shareBtn.setAttribute('hidden', 'hidden');
    }
    setStatus('');
    lastFocus = document.activeElement || null;
    modal.hidden = false;
    if (document.documentElement && document.documentElement.classList) document.documentElement.classList.add('qr-open');
    var closeBtn = q('[data-qr-close]', modal);
    if (closeBtn && closeBtn.focus) closeBtn.focus();
    return modal;
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    if (document.documentElement && document.documentElement.classList) document.documentElement.classList.remove('qr-open');
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
    lastFocus = null;
  }

  function handleClick(btn) {
    var url = currentShareUrl(btn);
    var title = '';
    try {
      var d = (btn && btn.ownerDocument) || document;
      var multi = d.querySelectorAll('[' + BTN_ATTR + ']').length > 1;
      var h = multi && btn.closest ? (btn.closest('section') || {}).querySelector && btn.closest('section').querySelector('h2, h1') : null;
      title = h ? String(h.textContent || '').replace(/\s+/g, ' ').trim() : (d.title || '에어픽');
    } catch (e) { title = '에어픽'; }
    openModal(url, title);
  }

  /* 키보드 접근성: 모달 안에서 Tab 포커스가 빠져나가지 않도록 순환시킵니다. */
  function focusables(root) {
    if (!root || !root.querySelectorAll) return [];
    var list = root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.hidden || el.getAttribute('hidden') !== null) continue;
      if (typeof el.getClientRects === 'function' && !el.getClientRects().length) continue;
      out.push(el);
    }
    return out;
  }

  function trapTab(event, root) {
    var list = focusables(root);
    if (!list.length) return;
    var first = list[0], last = list[list.length - 1];
    var active = document.activeElement;
    var inside = !!(active && root.contains && root.contains(active));
    if (event.shiftKey) {
      if (!inside || active === first) { if (event.preventDefault) event.preventDefault(); try { last.focus(); } catch (e) {} }
    } else if (!inside || active === last) {
      if (event.preventDefault) event.preventDefault(); try { first.focus(); } catch (e) {}
    }
  }

  var bound = false;
  function init() {
    if (bound || typeof document === 'undefined' || !document.addEventListener) return;
    bound = true;
    document.addEventListener('click', function (event) {
      var t = event.target;
      while (t && t !== document && !(t.getAttribute && t.getAttribute(BTN_ATTR) !== null)) t = t.parentNode;
      if (!t || t === document || !t.getAttribute) return;
      event.preventDefault();
      handleClick(t);
    });
    document.addEventListener('keydown', function (event) {
      if (!modal || modal.hidden || !event) return;
      if (event.key === 'Escape' || event.key === 'Esc') { closeModal(); return; }
      if (event.key === 'Tab') trapTab(event, modal);
    });
  }

  g.AirPickQrShare = {
    QUIET: QUIET,
    MAX_VERSION: MAX_VERSION,
    BTN_ATTR: BTN_ATTR,
    VERSIONS_M: VERSIONS_M,
    utf8Bytes: utf8Bytes,
    pickVersion: pickVersion,
    buildDataCodewords: buildDataCodewords,
    interleave: interleave,
    rsDivisor: rsDivisor,
    rsRemainder: rsRemainder,
    encode: encode,
    toSvg: toSvg,
    drawToCanvas: drawToCanvas,
    pageSlug: pageSlug,
    qrFilename: qrFilename,
    currentShareUrl: currentShareUrl,
    openModal: openModal,
    closeModal: closeModal,
    focusables: focusables,
    trapTab: trapTab,
    handleClick: handleClick,
    init: init
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
