/* =========================================================================
   에어픽(AirPick) · 수하물 파손·분실·지연 보상 한도 계산기 (SDR)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickBaggageCompSDR)과 화면 연결(BaggageCompSDRUI)을 나눕니다.
     계산은 tests/baggage-comp-sdr.test.js 에서 검증합니다.
   · 국제선 수하물 손해(파손·분실·지연): 몬트리올 협약 제22조 제2항 — 여객 1명당
     1,519 SDR (ICAO 2024년 개정, 2024-12-28 시행. 그 전 2019년 개정 1,288 SDR,
     최초 1,000 SDR). 지연·파손 통지 기한은 협약 제31조 — 파손 7일, 지연 21일.
   · 국내선 수하물 손해: 상법 제910조 — 여객 1명당 1,131 계산단위(1 계산단위 =
     1 SDR). 제911조 통지 기한 — 파손 즉시(발견 어려우면 7일), 연착 21일.
   · 1 SDR 원화 환산: IMF SDR 평가 바스켓(Rule O-1, 2022-08-01~2027-07-31)의
     0.57813 USD + 0.37379 EUR + 1.0993 CNY + 13.452 JPY + 0.080870 GBP를
     에어픽 환율(open.er-api.com, 실패 시 2026-12-17 09:02 KST 내장값)로 합산합니다.
   · 기준일 2026-12-23. 한도는 배상 상한이며, 입증한 실제 손해액 범위에서 인정됩니다.
     항공사 약관·개별 사안에 따라 달라질 수 있어 참고용으로만 쓰세요.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-23';
  var TODAY_DEFAULT = '2026-12-23';
  var DAY_MS = 86400000;
  var WD_KO = ['일', '월', '화', '수', '목', '금', '토'];

  /* 몬트리올 협약 2024년 개정 한도(2024-12-28 시행, ICAO)와 상법 항공운송편 한도 */
  var LIMITS = {
    intl: {
      label: '국제선 — 몬트리올 협약',
      baggage: 1519,
      delay: 6303,
      injury: 151880,
      cargoKg: 26,
      basis: '몬트리올 협약 제22조 제2항 · ICAO 2024년 개정(2024-12-28 시행)',
      basisShort: '몬트리올 협약 · 2024-12-28 개정'
    },
    domestic: {
      label: '국내선 — 상법',
      baggage: 1131,
      delay: 4694,
      delayDomestic: 1000,
      injury: 113100,
      cargoKg: 19,
      cargoKgDomestic: 15,
      basis: '상법 제910조 · 여객 1명당 1,131 계산단위',
      basisShort: '상법 제910조'
    }
  };

  var KINDS = [
    { id: 'damage', label: '파손·분실', noticeDays: 7,
      noticeRule: '받은 날부터 7일 이내 서면 통지(즉시 발견되는 훼손은 수령 즉시)' },
    { id: 'delay', label: '도착 지연', noticeDays: 21,
      noticeRule: '짐을 처분할 수 있는 날부터 21일 이내 이의' }
  ];

  /* IMF SDR 평가 바스켓 (Rule O-1, 2022-08-01 ~ 2027-07-31) */
  var SDR_BASKET = [
    { code: 'USD', amount: 0.57813, label: '미국 달러' },
    { code: 'EUR', amount: 0.37379, label: '유로' },
    { code: 'CNY', amount: 1.0993, label: '중국 위안' },
    { code: 'JPY', amount: 13.452, label: '일본 엔' },
    { code: 'GBP', amount: 0.080870, label: '영국 파운드' }
  ];

  /* open.er-api.com 2026-12-17 09:02 KST 내장값(fx.js FALLBACK 과 동일) */
  var FALLBACK_RATES = { USD: 1353.18, EUR: 1449.2754, CNY: 200.5616, JPY: 8.3491, GBP: 1727.1157 };

  var DEFAULTS = { route: 'intl', kind: 'damage', loss: 350000, declared: '', received: '' };

  var PRESETS = [
    { id: 'carry-damage', label: '캐리어 파손 35만원 · 국제선', route: 'intl', kind: 'damage', loss: 350000, declared: '' },
    { id: 'lost-250', label: '가방 분실·내용물 250만원 · 국제선', route: 'intl', kind: 'damage', loss: 2500000, declared: '' },
    { id: 'delay-120', label: '짐 지연 도착 12만원 · 국제선', route: 'intl', kind: 'delay', loss: 120000, declared: '' },
    { id: 'domestic-180', label: '국내선 파손 180만원', route: 'domestic', kind: 'damage', loss: 1800000, declared: '' }
  ];

  /* ------------------------------------------------------------ 날짜·숫자 */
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

  function toNumber(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var text = String(v === null || v === undefined ? '' : v).replace(/[,\s원]/g, '');
    if (!text) return 0;
    var n = parseFloat(text);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function groupDigits(s) { return String(s).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function formatWon(n) {
    var v = Math.round(Number(n) || 0);
    if (v < 0) return '-' + groupDigits(-v) + '원';
    return groupDigits(v) + '원';
  }

  function todayKst() {
    try { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); } catch (e) { return TODAY_DEFAULT; }
  }

  /* ------------------------------------------------------------ SDR 환산 */
  function sdrRate(rates) {
    var r = rates || FALLBACK_RATES;
    var sum = 0, parts = [];
    for (var i = 0; i < SDR_BASKET.length; i++) {
      var b = SDR_BASKET[i];
      var rate = Number(r[b.code]);
      if (!(rate > 0)) rate = FALLBACK_RATES[b.code];
      var krw = b.amount * rate;
      sum += krw;
      parts.push({ code: b.code, amount: b.amount, rate: rate, krw: krw });
    }
    return { krw: sum, parts: parts };
  }

  function routeById(id) { return id === 'domestic' ? LIMITS.domestic : LIMITS.intl; }
  function kindById(id) {
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i].id === id) return KINDS[i];
    return KINDS[0];
  }

  /* ------------------------------------------------------------ 계산 로직 */
  function evaluate(input) {
    var raw = input || {};
    var route = raw.route === 'domestic' ? 'domestic' : 'intl';
    var kind = kindById(raw.kind);
    var today = parseISO(raw.today) !== null ? raw.today : TODAY_DEFAULT;
    var received = parseISO(raw.received) !== null ? raw.received : today;
    var loss = toNumber(raw.loss);
    var declared = toNumber(raw.declared);

    var lim = routeById(route);
    var sdr = sdrRate(raw.rates);
    var sdrKrw = sdr.krw;
    var limitSdr = lim.baggage;
    var limitKrw = Math.round(limitSdr * sdrKrw);
    var usingDeclared = declared > 0;
    var effectiveLimit = usingDeclared ? Math.round(declared) : limitKrw;

    var payable = loss > 0 ? Math.min(loss, effectiveLimit) : 0;
    var excess = loss > effectiveLimit ? loss - effectiveLimit : 0;

    var noticeDate = addDays(received, kind.noticeDays);
    var noticeDday = diffDays(today, noticeDate);
    var noticeStatus = noticeDday < 0 ? 'passed' : (noticeDday === 0 ? 'today' : 'open');

    var status, statusLabel, headline;
    if (loss <= 0) {
      status = 'empty';
      statusLabel = '손해액 입력 필요';
      headline = '수리비·교체비·내용물 가치 등 입증할 수 있는 손해액을 넣으면 예상 배상액을 계산합니다.';
    } else if (loss <= effectiveLimit) {
      status = 'within';
      statusLabel = '한도 이내';
      headline = '입증한 손해액 ' + formatWon(loss) + ' → 예상 배상액 ' + formatWon(payable) + ' (한도 이내)';
    } else {
      status = 'over';
      statusLabel = '한도 초과';
      headline = '입증한 손해액 ' + formatWon(loss) + ' 중 최대 ' + formatWon(effectiveLimit) + '까지만 배상 (초과 ' + formatWon(excess) + ')';
    }
    var desc = lim.label + ' · ' + kind.label + ' · ' + (usingDeclared ? '예정가액 신고액 적용' : '한도 ' + groupDigits(limitSdr) + ' SDR (' + lim.basisShort + ')');

    return {
      ok: true,
      today: today,
      received: received,
      receivedGiven: parseISO(raw.received) !== null,
      route: route,
      kind: kind.id,
      routeLabel: lim.label,
      kindLabel: kind.label,
      loss: loss,
      declared: declared,
      usingDeclared: usingDeclared,
      limitSdr: limitSdr,
      limitKrw: limitKrw,
      effectiveLimit: effectiveLimit,
      payable: payable,
      excess: excess,
      sdrKrw: sdrKrw,
      sdrParts: sdr.parts,
      basis: lim.basis,
      noticeDays: kind.noticeDays,
      noticeRule: kind.noticeRule,
      noticeDate: noticeDate,
      noticeDday: noticeDday,
      noticeStatus: noticeStatus,
      status: status,
      statusLabel: statusLabel,
      headline: headline,
      desc: desc
    };
  }

  /* ------------------------------------------------------------ 요약·결과 HTML */
  function noticeLine(r) {
    var tail = r.noticeStatus === 'passed' ? '기한 지남(' + (-r.noticeDday) + '일 초과)'
      : (r.noticeStatus === 'today' ? '오늘이 마감일' : 'D-' + r.noticeDday + ' 남음');
    return formatDot(r.noticeDate) + '까지 (' + r.noticeDays + '일) · ' + tail;
  }

  function summaryText(result) {
    var r = result;
    if (!r || !r.ok) return '에어픽 수하물 보상 한도 계산기 — 노선과 손해액을 넣으면 몬트리올 협약·상법 한도를 계산합니다.';
    var lines = [];
    lines.push('에어픽 수하물 파손·분실·지연 보상 한도 (' + r.today + ' 기준)');
    lines.push(r.routeLabel + ' · ' + r.kindLabel);
    lines.push('적용 한도: ' + formatWon(r.limitKrw) + ' (' + groupDigits(r.limitSdr) + ' SDR · 1 SDR = ' + groupDigits(Math.round(r.sdrKrw * 100) / 100) + '원)');
    if (r.usingDeclared) lines.push('예정가액 신고액 ' + formatWon(r.declared) + ' 적용 → 배상 한도 ' + formatWon(r.effectiveLimit));
    if (r.status !== 'empty') {
      lines.push('입증한 손해액 ' + formatWon(r.loss) + ' → 예상 배상액 ' + formatWon(r.payable) + (r.excess > 0 ? ' (한도 초과 ' + formatWon(r.excess) + ')' : ''));
    }
    lines.push('통지 기한: 수령일 ' + formatDot(r.received) + ' → ' + noticeLine(r) + ' — ' + r.noticeRule);
    lines.push('근거: ' + r.basis + ' · 한도는 상한이며 입증된 손해액 범위에서 인정');
    lines.push('airpick-kr.github.io/baggage-comp.html');
    return lines.join('\n');
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function resultHTML(result) {
    var r = result;
    if (!r) {
      return '<div class="bcs__top bcs__top--empty"><p class="bcs__headline">노선과 손해액을 넣으면 배상 한도가 계산됩니다.</p></div>';
    }
    var tier = r.status === 'within' ? 'ok' : (r.status === 'over' ? 'warn' : 'empty');
    var html = '<div class="bcs__top bcs__top--' + tier + '">';
    html += '<span class="bcs__badge bcs__badge--' + tier + '">' + esc(r.statusLabel) + '</span>';
    html += '<p class="bcs__headline">' + esc(r.headline) + '</p>';
    html += '<p class="bcs__desc">' + esc(r.desc) + '</p>';
    html += '<ul class="bcs__numbers">' +
      '<li><span>적용 한도</span><strong>' + esc(formatWon(r.limitKrw)) + '</strong><em>' + esc(groupDigits(r.limitSdr)) + ' SDR · ' + esc(r.basisShort) + '</em></li>' +
      '<li><span>내 손해액</span><strong>' + (r.loss > 0 ? esc(formatWon(r.loss)) : '—') + '</strong><em>' + esc(r.kindLabel) + '</em></li>' +
      '<li><span>예상 배상액</span><strong>' + (r.status !== 'empty' ? esc(formatWon(r.payable)) : '—') + '</strong><em>' + (r.usingDeclared ? '예정가액 신고액 기준' : '한도 이내') + '</em></li>' +
      '<li><span>' + (r.excess > 0 ? '한도 초과분' : '한도 여유') + '</span><strong>' + (r.excess > 0 ? '−' + esc(formatWon(r.excess)) : (r.loss > 0 ? '+' + esc(formatWon(Math.max(0, r.effectiveLimit - r.loss))) : '—')) + '</strong><em>' + (r.usingDeclared ? '신고액 ' + esc(formatWon(r.declared)) : '1인 1건 합산 기준') + '</em></li>' +
      '</ul>';
    html += '</div>';

    html += '<ul class="bcs__rows">';
    html += '<li><span class="bcs__row-name">SDR 환산</span><strong>1 SDR = ' + esc(groupDigits(Math.round(r.sdrKrw * 100) / 100)) + '원</strong>' +
      '<em>IMF SDR 바스켓(0.57813 USD + 0.37379 EUR + 1.0993 CNY + 13.452 JPY + 0.080870 GBP) × 에어픽 환율</em></li>';
    html += '<li><span class="bcs__row-name">적용 근거</span><strong>' + esc(r.basis) + '</strong><em>' + (r.route === 'intl' ? '출발지·도착지가 모두 협약 당사국인 국제선' : '출발지·도착지·중간 착륙지가 모두 국내인 운송') + '</em></li>';
    html += '<li class="bcs__row--' + (r.noticeStatus === 'passed' ? 'passed' : 'open') + '"><span class="bcs__row-name">통지 기한</span><strong>' + esc(noticeLine(r)) + '</strong>' +
      '<em>수령일 ' + esc(formatDot(r.received)) + (r.receivedGiven ? '' : ' (오늘 기준)') + ' · ' + esc(r.noticeRule) + '</em></li>';
    html += '<li><span class="bcs__row-name">신고 가액</span><strong>' + (r.usingDeclared ? esc(formatWon(r.declared)) + ' 신고 → 이 금액이 한도' : '신고 안 함 → 협약·법정 한도 적용') + '</strong><em>운임을 더 내고 예정가액을 신고하면 신고액이 배상 한도가 됩니다(협약 제22조·상법 제910조)</em></li>';
    html += '</ul>';
    html += '<p class="bcs__foot">기준일 ' + UPDATED + ' · 한도는 배상 상한이고 실제 배상은 영수증·사진 등으로 입증한 손해액 범위에서 정해집니다. 지연 때는 식비·숙박비·필수품 구입비도 같은 한도 안에서 합산됩니다. 항공사 자체 약관과 개별 사안에 따라 달라질 수 있으니 청구 전 항공사 안내를 확인하세요. 국제선 여객 지연 한도 6,303 SDR, 사망·부상 151,880 SDR, 화물 26 SDR/kg(2024-12-28 시행).</p>';
    html += '<p class="bcs__foot">짐이 늦게 도착하면 <a href="travel.html#emergency-phrase">26번 현장 대처·보상 청구 문구</a>에서 PIR·통지 문장을 만들고, 항공사 귀책 결항·지연은 <a href="travel.html#flight-delay-comp">44번 지연·결항 보상 계산기</a>에서 확인하세요.</p>';
    return html;
  }

  /* ================================================================ 화면 연결 */
  var uiState = { route: DEFAULTS.route, kind: DEFAULTS.kind, loss: DEFAULTS.loss, declared: '', received: '' };
  var lastResult = null;
  var presetApplied = false;

  function el(id) { return document.getElementById(id); }

  function setStatus(msg) {
    var node = el('bcs-copy-status');
    if (node) node.textContent = msg || '';
  }

  function ratesNow() {
    if (g.FxUI && g.FxUI.state && g.FxUI.state.rates && g.FxUI.state.rates.krw) return g.FxUI.state.rates.krw;
    if (g.Fx && g.Fx.FALLBACK && g.Fx.FALLBACK.krw) return g.Fx.FALLBACK.krw;
    return FALLBACK_RATES;
  }

  function setSegment(boxId, attr, value) {
    var box = el(boxId);
    if (!box) return;
    var btns = box.querySelectorAll('button[' + attr + ']');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute(attr) === value;
      btns[i].setAttribute('aria-checked', on ? 'true' : 'false');
      if (on) btns[i].classList.add('is-active'); else btns[i].classList.remove('is-active');
    }
  }

  function syncDom() {
    var routeSel = el('bcs-route');
    if (routeSel) routeSel.value = uiState.route;
    var loss = el('bcs-loss');
    if (loss) loss.value = uiState.loss ? String(uiState.loss) : '';
    var decl = el('bcs-declared');
    if (decl) decl.value = uiState.declared ? String(uiState.declared) : '';
    var rec = el('bcs-received');
    if (rec) rec.value = uiState.received || '';
    setSegment('bcs-kind', 'data-bcs-kind', uiState.kind);
  }

  function readForm() {
    return {
      route: el('bcs-route') ? el('bcs-route').value : uiState.route,
      kind: uiState.kind,
      loss: el('bcs-loss') ? el('bcs-loss').value : uiState.loss,
      declared: el('bcs-declared') ? el('bcs-declared').value : uiState.declared,
      received: el('bcs-received') ? el('bcs-received').value : uiState.received
    };
  }

  function update() {
    var raw = readForm();
    uiState.route = raw.route === 'domestic' ? 'domestic' : 'intl';
    uiState.loss = toNumber(raw.loss);
    uiState.declared = toNumber(raw.declared);
    uiState.received = raw.received;
    lastResult = evaluate({
      route: uiState.route, kind: uiState.kind, loss: uiState.loss, declared: uiState.declared,
      received: uiState.received, today: todayKst(), rates: ratesNow()
    });
    var box = el('bcs-result');
    if (box) box.innerHTML = resultHTML(lastResult);
  }

  function applyPreset(p) {
    if (!p) return;
    uiState.route = p.route;
    uiState.kind = p.kind;
    uiState.loss = p.loss;
    uiState.declared = p.declared || '';
    uiState.received = p.received || '';
    presetApplied = true;
    syncDom();
    setStatus('');
    update();
  }

  function resetAll() {
    uiState.route = DEFAULTS.route;
    uiState.kind = DEFAULTS.kind;
    uiState.loss = DEFAULTS.loss;
    uiState.declared = '';
    uiState.received = '';
    presetApplied = false;
    syncDom();
    setStatus('');
    update();
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) {
      setStatus(ok ? '수하물 보상 한도 계산을 복사했습니다. 메모·단톡방에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 계산을 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 수하물 보상 한도 계산', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('bcs-form')) return;

    var routeSel = el('bcs-route');
    if (routeSel && (!routeSel.options || !routeSel.options.length)) {
      routeSel.innerHTML = '<option value="intl">' + esc(LIMITS.intl.label) + '</option><option value="domestic">' + esc(LIMITS.domestic.label) + '</option>';
    }
    syncDom();

    if (routeSel) routeSel.addEventListener('change', function () { setStatus(''); update(); });
    ['bcs-loss', 'bcs-declared', 'bcs-received'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });

    var kindBox = el('bcs-kind');
    if (kindBox) {
      kindBox.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== kindBox && !(t.getAttribute && t.getAttribute('data-bcs-kind'))) t = t.parentNode;
        if (!t || t === kindBox || !t.getAttribute) return;
        uiState.kind = t.getAttribute('data-bcs-kind') === 'delay' ? 'delay' : 'damage';
        setSegment('bcs-kind', 'data-bcs-kind', uiState.kind);
        setStatus('');
        update();
      });
    }

    var presets = el('bcs-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-bcs-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var id = t.getAttribute('data-bcs-preset');
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) applyPreset(PRESETS[i]);
      });
    }

    var form = el('bcs-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('bcs-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('bcs-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('bcs-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    /* 실시간 환율이 도착하면 SDR 원화 환산을 다시 그립니다. (다른 도구의 핸들러를 덮어쓰지 않도록 감쌉니다) */
    var prevFx = g.AirpickOnFxRates;
    g.AirpickOnFxRates = function (fxState) {
      if (typeof prevFx === 'function' && prevFx !== g.AirpickOnFxRates) prevFx(fxState);
      update();
    };

    if (!presetApplied) update();
  }

  var api = {
    UPDATED: UPDATED,
    TODAY_DEFAULT: TODAY_DEFAULT,
    LIMITS: LIMITS,
    KINDS: KINDS,
    SDR_BASKET: SDR_BASKET,
    FALLBACK_RATES: FALLBACK_RATES,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    parseISO: parseISO,
    addDays: addDays,
    diffDays: diffDays,
    formatDot: formatDot,
    toNumber: toNumber,
    formatWon: formatWon,
    sdrRate: sdrRate,
    routeById: routeById,
    kindById: kindById,
    noticeLine: noticeLine,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.AirPickBaggageCompSDR = api;
  g.BaggageCompSDRUI = {
    init: init,
    render: update,
    state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset,
    resetAll: resetAll,
    copySummary: copySummary,
    shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
