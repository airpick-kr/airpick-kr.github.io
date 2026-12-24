/* =========================================================
   에어픽(AirPick) — 인쇄 / PDF 리포트 (20차)
   ---------------------------------------------------------
   · [data-print-report] 버튼을 누르면 브라우저 인쇄 창을 엽니다.
     - 전용 페이지(도구 1개): <main> 전체를 인쇄합니다.
     - travel.html·dutyfree.html 처럼 도구가 여러 개인 페이지:
       누른 버튼이 속한 <section>만 인쇄합니다(나머지는 인쇄 중에만 숨김).
   · 인쇄 전용 리포트 헤더(에어픽 · 도구명 · 출력 날짜 · 현재 URL)와
     하단 안내(.print-report__foot)를 화면에서는 display:none 으로 두고
     @media print 에서만 보여 줍니다 — 화면 레이아웃·CLS 변화 0.
   · 순수 클라이언트. 외부 전송 0.
   ========================================================= */
(function (g) {
  'use strict';

  var SCOPE_CLASS = 'print-scope';
  var HIDE_CLASS = 'print-hide';
  var TARGET_CLASS = 'print-target';
  var BTN_ATTR = 'data-print-report';
  var HEAD_CLASS = 'print-report';
  var FOOT_CLASS = 'print-report__foot';
  var BRAND_TEXT = '에어픽 · AirPick — 여행 도구 리포트';
  var FOOT_TEXT = '이 리포트는 에어픽(airpick-kr.github.io)이 정리한 참고 자료입니다. 공항·항공사·정부 기관의 공식 안내가 우선이며, 출국 전 최신 기준을 다시 확인하세요.';

  var hidden = [];
  var restoreBound = false;
  var headEl = null;
  var footEl = null;
  var pendingTitle = '';

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* 출력 시각 — 'YYYY-MM-DD HH:MM' (기기 현지 시각) */
  function stamp(date) {
    var d = date || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function clean(s) {
    return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim();
  }

  var curDoc = typeof document !== 'undefined' ? document : null;

  function mainOf(doc) {
    var d = doc || curDoc || (g.document || null);
    if (!d) return null;
    return d.getElementById('content') || d.querySelector('main') || d.body;
  }

  function pageTitle(doc) {
    var d = doc || curDoc || (g.document || null);
    if (!d) return '에어픽';
    var h = d.querySelector ? d.querySelector('h1') : null;
    if (h) return clean(h.textContent);
    return clean(d.title || '에어픽');
  }

  /* 도구명 — 여러 도구가 있는 페이지에서는 버튼이 속한 섹션 제목을 씁니다. */
  function toolTitle(btn, doc) {
    var d = doc || curDoc || (g.document || null);
    if (!d) return '에어픽';
    var btns = d.querySelectorAll ? d.querySelectorAll('[' + BTN_ATTR + ']') : [];
    if (btn && btns && btns.length > 1 && btn.closest) {
      var sec = btn.closest('section');
      var h = sec && sec.querySelector ? sec.querySelector('h2, h1') : null;
      if (h) return clean(h.textContent);
    }
    return pageTitle(d);
  }

  /* 숨길 형제 요소 목록 — target에서 body까지 올라가며 경로 밖의 형제만 모읍니다. */
  function collectSiblings(target, doc) {
    var out = [];
    var body = (doc || curDoc || {}).body || null;
    var node = target;
    while (node && node.parentNode && node !== body) {
      var parent = node.parentNode;
      var kids = parent.children || [];
      for (var i = 0; i < kids.length; i++) {
        var sib = kids[i];
        if (sib === node) continue;
        var cls = sib.classList;
        if (cls && (cls.contains(HEAD_CLASS) || cls.contains(FOOT_CLASS))) continue;
        var tag = sib.tagName || '';
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK') continue;
        out.push(sib);
      }
      node = parent;
    }
    return out;
  }

  function findScope(btn, doc) {
    var d = doc || curDoc || (g.document || null);
    if (!d) return null;
    var btns = d.querySelectorAll ? d.querySelectorAll('[' + BTN_ATTR + ']') : [];
    if (btn && btns && btns.length > 1 && btn.closest) {
      var sec = btn.closest('section[id]') || btn.closest('section');
      if (sec) return sec;
    }
    return mainOf(d);
  }

  function endScope() {
    if (typeof document === 'undefined') return;
    for (var i = 0; i < hidden.length; i++) {
      if (hidden[i].classList) hidden[i].classList.remove(HIDE_CLASS);
    }
    hidden = [];
    var targets = document.querySelectorAll('.' + TARGET_CLASS);
    for (var j = 0; j < targets.length; j++) targets[j].classList.remove(TARGET_CLASS);
    document.documentElement.classList.remove(SCOPE_CLASS);
  }

  function bindRestore() {
    if (restoreBound || typeof g.addEventListener !== 'function') return;
    restoreBound = true;
    g.addEventListener('afterprint', endScope);
    if (typeof g.matchMedia === 'function') {
      try {
        var mq = g.matchMedia('print');
        var onChange = function (ev) { if (!ev.matches) endScope(); };
        if (mq.addEventListener) mq.addEventListener('change', onChange);
        else if (mq.addListener) mq.addListener(onChange);
      } catch (e) { /* matchMedia 없는 환경 */ }
    }
  }

  function startScopeFor(target, doc) {
    if (!target) return [];
    endScope();
    hidden = collectSiblings(target, doc);
    for (var i = 0; i < hidden.length; i++) {
      if (hidden[i].classList) hidden[i].classList.add(HIDE_CLASS);
    }
    if (target.classList) target.classList.add(TARGET_CLASS);
    if (typeof document !== 'undefined') document.documentElement.classList.add(SCOPE_CLASS);
    bindRestore();
    return hidden;
  }

  function startScope(btn) {
    return startScopeFor(findScope(btn));
  }

  /* ---------- 리포트 헤더·푸터 ---------- */
  function ensureReport() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var main = mainOf(document);
    if (!main) return null;
    if (!headEl) {
      headEl = document.querySelector('.' + HEAD_CLASS);
    }
    if (!headEl) {
      headEl = document.createElement('div');
      headEl.className = HEAD_CLASS;
      headEl.setAttribute('aria-hidden', 'true');
      headEl.innerHTML = '<p class="print-report__brand"></p>' +
        '<p class="print-report__title"></p>' +
        '<p class="print-report__meta"><span class="print-report__date"></span>' +
        '<span class="print-report__sep"> · </span><span class="print-report__url"></span></p>';
      var brand = headEl.querySelector('.print-report__brand');
      if (brand) brand.textContent = BRAND_TEXT;
      if (main.firstChild) main.insertBefore(headEl, main.firstChild);
      else main.appendChild(headEl);
    }
    if (!footEl) {
      footEl = document.querySelector('.' + FOOT_CLASS);
    }
    if (!footEl) {
      footEl = document.createElement('p');
      footEl.className = FOOT_CLASS;
      footEl.setAttribute('aria-hidden', 'true');
      footEl.textContent = FOOT_TEXT;
      main.appendChild(footEl);
    }
    return headEl;
  }

  function currentUrl() {
    try {
      var l = g.location;
      /* 리포트에는 추적·캐시 쿼리(?v=·?cb=)를 뺀 깔끔한 주소를 적습니다. 해시(#섹션)는 유지. */
      if (l && l.origin && l.pathname) return String(l.origin + l.pathname + (l.hash || ''));
      return String(l.href);
    } catch (e) { return ''; }
  }

  function updateHead(title, date) {
    var h = ensureReport();
    if (!h) return null;
    var t = title || pendingTitle || pageTitle(document);
    var tEl = h.querySelector('.print-report__title');
    var dEl = h.querySelector('.print-report__date');
    var uEl = h.querySelector('.print-report__url');
    if (tEl) tEl.textContent = t;
    if (dEl) dEl.textContent = '출력 ' + stamp(date);
    if (uEl) uEl.textContent = currentUrl();
    if (footEl) footEl.textContent = FOOT_TEXT + ' 출력 ' + stamp(date) + '.';
    return h;
  }

  function onBeforePrint() {
    if (typeof document === 'undefined') return;
    if (!document.documentElement.classList.contains(SCOPE_CLASS)) {
      var hash = '';
      try { hash = String(g.location.hash || '').replace(/^#/, ''); } catch (e) { hash = ''; }
      var btns = document.querySelectorAll('[' + BTN_ATTR + ']');
      if (hash && btns.length > 1) {
        var sec = document.getElementById(hash);
        if (sec) {
          pendingTitle = toolTitleForSection(sec);
          startScopeFor(sec);
        }
      }
    }
    if (!document.documentElement.classList.contains(SCOPE_CLASS)) {
      updateHead(pageTitle(document));
    } else {
      updateHead(pendingTitle || pageTitle(document));
    }
  }

  function toolTitleForSection(sec) {
    if (!sec || !sec.querySelector) return pageTitle(document);
    var h = sec.querySelector('h2, h1');
    return h ? clean(h.textContent) : pageTitle(document);
  }

  function onAfterPrint() {
    endScope();
    pendingTitle = '';
  }

  /* ---------- 버튼 연결 ---------- */
  function handlePrintClick(btn) {
    if (typeof document === 'undefined') return;
    ensureReport();
    var target = findScope(btn);
    if (target && document.querySelectorAll('[' + BTN_ATTR + ']').length > 1) {
      pendingTitle = toolTitle(btn, document);
      startScopeFor(target);
    } else {
      pendingTitle = pageTitle(document);
      endScope();
    }
    updateHead(pendingTitle);
    try {
      if (typeof g.print === 'function') g.print();
      else if (g.window && typeof g.window.print === 'function') g.window.print();
    } catch (e) { /* 인쇄를 막은 환경 */ }
    /* 인쇄 미리보기를 닫으면 afterprint(또는 matchMedia change)가 범위를 되돌립니다. */
  }

  var bound = false;
  function init() {
    if (bound || typeof document === 'undefined' || !document.addEventListener) return;
    bound = true;
    document.addEventListener('click', function (event) {
      var t = event.target;
      while (t && t !== document && !(t.getAttribute && t.getAttribute(BTN_ATTR))) t = t.parentNode;
      if (!t || t === document || !t.getAttribute) return;
      event.preventDefault();
      handlePrintClick(t);
    });
    g.addEventListener('beforeprint', onBeforePrint);
    g.addEventListener('afterprint', onAfterPrint);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { updateHead(pageTitle(document)); });
    else updateHead(pageTitle(document));
  }

  g.AirPickPrintReport = {
    BTN_ATTR: BTN_ATTR,
    HEAD_CLASS: HEAD_CLASS,
    FOOT_CLASS: FOOT_CLASS,
    HIDE_CLASS: HIDE_CLASS,
    SCOPE_CLASS: SCOPE_CLASS,
    TARGET_CLASS: TARGET_CLASS,
    BRAND_TEXT: BRAND_TEXT,
    FOOT_TEXT: FOOT_TEXT,
    stamp: stamp,
    clean: clean,
    currentUrl: currentUrl,
    pageTitle: pageTitle,
    toolTitle: toolTitle,
    findScope: findScope,
    collectSiblings: collectSiblings,
    startScopeFor: startScopeFor,
    endScope: endScope,
    ensureReport: ensureReport,
    updateHead: updateHead,
    handlePrintClick: handlePrintClick,
    init: init
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
