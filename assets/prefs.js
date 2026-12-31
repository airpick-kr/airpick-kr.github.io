/* =========================================================================
   이륙보드 — 화면 설정(23차): 다크모드 · 글자 크게 보기 + 27차 점프 바 스크롤 안내
   -------------------------------------------------------------------------
   · 저장 키 (localStorage, 서버 전송 없음)
       theme     : 'light' | 'dark'      (없으면 <head> 인라인 스니펫이 시스템 설정을 참고)
       fontScale : 'normal' | 'large' | 'xlarge'  → html[data-font] (100% / 112% / 125%)
   · 첫 페인트 전 적용은 각 페이지 <head> 인라인 스니펫이 담당합니다(FOUC 0).
     이 스크립트는 헤더 버튼(.prefs)을 연결하고 상태를 동기화합니다.
   · 27차: 상단 점프 바(.jumpbar__inner)가 가로로 넘칠 때만 오른쪽 끝 페이드 안내(html 클래스 없이
     요소 클래스 is-jb-scroll · 끝까지 넘기면 is-jb-end)를 켜고 끕니다. 넘치지 않으면 아무 클래스도 붙이지 않습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var THEME_KEY = 'theme';
  var FONT_KEY = 'fontScale';
  var FONT_ORDER = ['normal', 'large', 'xlarge'];
  var FONT_LABEL = { normal: '보통', large: '크게', xlarge: '아주 크게' };

  function doc() { return g.document || null; }
  function root() { var d = doc(); return d ? d.documentElement : null; }

  function safeGet(key) {
    try { return g.localStorage ? g.localStorage.getItem(key) : null; } catch (e) { return null; }
  }
  function safeSet(key, val) {
    try { if (g.localStorage) g.localStorage.setItem(key, val); } catch (e) {}
  }

  function systemTheme() {
    try {
      if (g.matchMedia && g.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    } catch (e) {}
    return 'light';
  }

  function currentTheme() {
    var r = root();
    var v = r && r.getAttribute('data-theme');
    if (v === 'dark' || v === 'light') return v;
    return systemTheme();
  }

  function currentFont() {
    var r = root();
    var v = r && r.getAttribute('data-font');
    return FONT_ORDER.indexOf(v) > -1 ? v : 'normal';
  }

  function syncButtons() {
    var d = doc();
    if (!d || !d.querySelectorAll) return;
    var theme = currentTheme();
    var font = currentFont();
    var tb = d.querySelectorAll('[data-pref-theme]');
    for (var i = 0; i < tb.length; i++) {
      tb[i].setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
      tb[i].setAttribute('aria-label', theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
      tb[i].setAttribute('title', theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
      tb[i].textContent = theme === 'dark' ? '☀️' : '🌙';
    }
    var fb = d.querySelectorAll('[data-pref-font]');
    for (var j = 0; j < fb.length; j++) {
      fb[j].setAttribute('data-font', font);
      fb[j].setAttribute('aria-label', '글자 크기: ' + FONT_LABEL[font] + ' (누르면 ' + FONT_LABEL[FONT_ORDER[(FONT_ORDER.indexOf(font) + 1) % FONT_ORDER.length]] + ')');
      fb[j].setAttribute('title', '글자 크기: ' + FONT_LABEL[font]);
    }
  }

  function setTheme(theme, persist) {
    var r = root();
    if (!r) return currentTheme();
    var t = theme === 'dark' ? 'dark' : 'light';
    r.setAttribute('data-theme', t);
    if (persist !== false) safeSet(THEME_KEY, t);
    syncButtons();
    return t;
  }

  function toggleTheme() {
    return setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  }

  function setFont(scale, persist) {
    var r = root();
    if (!r) return currentFont();
    var f = FONT_ORDER.indexOf(scale) > -1 ? scale : 'normal';
    if (f === 'normal') r.removeAttribute('data-font');
    else r.setAttribute('data-font', f);
    if (persist !== false) safeSet(FONT_KEY, f);
    syncButtons();
    refreshJumpbars();
    return f;
  }

  function cycleFont() {
    var cur = FONT_ORDER.indexOf(currentFont());
    return setFont(FONT_ORDER[(cur + 1) % FONT_ORDER.length]);
  }

  function onClick(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var themeBtn = t.closest('[data-pref-theme]');
    if (themeBtn) { toggleTheme(); return; }
    var fontBtn = t.closest('[data-pref-font]');
    if (fontBtn) { cycleFont(); }
  }

  /* ------------------------------------------------------- 27차: 점프 바 가로 스크롤 안내 */
  var JB_SCROLL = 'is-jb-scroll';
  var JB_END = 'is-jb-end';
  /* 41차: 점프 바 밖에서 가로로 넘치는 줄들 — 공항 칩·상태 칩·인기 취항지·시즌 허브 */
  var SCROLLERS = '.winter-hub__inner, .airports, .chips, .retention-strip__inner';

  /* 넘침 여부와 '끝까지 넘겼는지' 판정 — 순수 함수(테스트용) */
  function jumpbarState(left, clientWidth, scrollWidth) {
    var l = Number(left) || 0, cw = Number(clientWidth) || 0, sw = Number(scrollWidth) || 0;
    var scrollable = (sw - cw) > 2;
    var atEnd = !scrollable || (l + cw) >= (sw - 2);
    return { scrollable: scrollable, atEnd: atEnd };
  }

  function syncJumpbar(box) {
    if (!box || !box.classList) return null;
    var st = jumpbarState(box.scrollLeft, box.clientWidth, box.scrollWidth);
    if (st.scrollable) box.classList.add(JB_SCROLL); else box.classList.remove(JB_SCROLL);
    if (st.scrollable && st.atEnd) box.classList.add(JB_END); else box.classList.remove(JB_END);
    return st;
  }

  function refreshJumpbars() {
    var d = doc();
    if (!d || !d.querySelectorAll) return;
    var boxes = d.querySelectorAll('.jumpbar__inner');
    for (var i = 0; i < boxes.length; i++) syncJumpbar(boxes[i]);
    /* 41차: 공항 칩·상태 칩·인기 취항지·시즌 허브처럼 가로로 넘치는 줄에도 같은 페이드 마스크를 적용합니다. */
    var more = d.querySelectorAll(SCROLLERS);
    for (var j = 0; j < more.length; j++) syncJumpbar(more[j]);
    if (d.getElementById) {
      var winter = d.getElementById('winter-hub');
      if (winter && winter.classList && winter.classList.contains('is-open')) placeWinterPanel();
    }
  }

  function bindJumpbars() {
    var d = doc();
    if (!d || !d.querySelectorAll) return;
    var boxes = d.querySelectorAll('.jumpbar__inner');
    for (var i = 0; i < boxes.length; i++) {
      (function (box) {
        if (!box || box.__airpickJbBound) return;
        box.__airpickJbBound = true;
        if (box.addEventListener) box.addEventListener('scroll', function () { syncJumpbar(box); }, { passive: true });
        syncJumpbar(box);
      })(boxes[i]);
    }
    var more = d.querySelectorAll(SCROLLERS);
    for (var j = 0; j < more.length; j++) {
      (function (box) {
        if (!box || box.__airpickJbBound) return;
        box.__airpickJbBound = true;
        if (box.addEventListener) box.addEventListener('scroll', function () { syncJumpbar(box); }, { passive: true });
        syncJumpbar(box);
      })(more[j]);
    }
    if (g.addEventListener && !d.__airpickJbResizeBound) {
      d.__airpickJbResizeBound = true;
      g.addEventListener('resize', refreshJumpbars);
      g.addEventListener('load', refreshJumpbars);
      g.addEventListener('orientationchange', refreshJumpbars);
    }
  }

  /* ------------------------------------------------------- 41차: 홈 첫 화면 다이어트 — 접기 토글 두 개
     · #winter-toggle → #winter-hub : 점프 바 안의 '2027 설·겨울 ▾' 칩이 시즌 허브 1줄을 오버레이로 펼칩니다.
     · #filter-toggle → #board-more : 모바일(≤640px)에서만 보이는 '필터 ▾' 버튼이 시간대·공동운항·인기 취항지를 접습니다.
     접힘 자체는 CSS(html.js / @media max-width:640px)가 담당해 첫 페인트부터 높이가 0이고, 여기는 열림 상태만 토글합니다. */
  var FOLD_PAIRS = [
    { btn: 'winter-toggle', panel: 'winter-hub' },
    { btn: 'filter-toggle', panel: 'board-more' }
  ];

  function placeWinterPanel() {
    var d = doc();
    if (!d || !d.getElementById) return;
    var panel = d.getElementById('winter-hub');
    if (!panel || !panel.style) return;
    var bar = d.querySelector ? d.querySelector('.jumpbar') : null;
    var bottom = 94;
    if (bar && bar.getBoundingClientRect) bottom = Math.round(bar.getBoundingClientRect().bottom);
    if (!(bottom >= 57)) bottom = 94;
    panel.style.top = bottom + 'px';
  }

  function setFold(btn, panel, open) {
    if (!panel || !panel.classList) return false;
    if (open) panel.classList.add('is-open'); else panel.classList.remove('is-open');
    if (btn && btn.setAttribute) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && panel.id === 'winter-hub') placeWinterPanel();
    return !!open;
  }

  function toggleFold(btn, panel) {
    var open = !(panel && panel.classList && panel.classList.contains('is-open'));
    return setFold(btn, panel, open);
  }

  function closeFolds() {
    var d = doc();
    if (!d || !d.getElementById) return;
    for (var i = 0; i < FOLD_PAIRS.length; i++) {
      var btn = d.getElementById(FOLD_PAIRS[i].btn);
      var panel = d.getElementById(FOLD_PAIRS[i].panel);
      if (panel && panel.classList && panel.classList.contains('is-open')) setFold(btn, panel, false);
    }
  }

  function bindFolds() {
    var d = doc();
    if (!d || !d.getElementById) return;
    for (var i = 0; i < FOLD_PAIRS.length; i++) {
      (function (pair) {
        var btn = d.getElementById(pair.btn);
        var panel = d.getElementById(pair.panel);
        if (!btn || !panel || btn.__airpickFoldBound) return;
        btn.__airpickFoldBound = true;
        btn.addEventListener('click', function (ev) {
          if (ev && ev.stopPropagation) ev.stopPropagation();
          toggleFold(btn, panel);
          refreshJumpbars();
        });
      })(FOLD_PAIRS[i]);
    }
    if (d.addEventListener && !d.__airpickFoldDocBound) {
      d.__airpickFoldDocBound = true;
      d.addEventListener('click', function (ev) {
        /* 칩을 누르면 innerHTML 이 다시 그려져 대상 노드가 도중에 DOM 에서 떨어집니다.
           그 경우에도 '패널 안 클릭'을 놓치지 않도록 이벤트 경로(composedPath)로 먼저 판정합니다. */
        var t = ev && ev.target;
        var path = ev && ev.composedPath ? ev.composedPath() : null;
        for (var i = 0; i < FOLD_PAIRS.length; i++) {
          var btn = d.getElementById(FOLD_PAIRS[i].btn);
          var panel = d.getElementById(FOLD_PAIRS[i].panel);
          if (!panel || !panel.classList || !panel.classList.contains('is-open')) continue;
          if (path && path.indexOf(panel) > -1) continue;
          if (btn && btn.contains && btn.contains(t)) continue;
          if (panel.contains && panel.contains(t)) continue;
          setFold(btn, panel, false);
        }
      });
      d.addEventListener('keydown', function (ev) {
        if (ev && ev.key === 'Escape') closeFolds();
      });
    }
  }

  var api = {
    THEME_KEY: THEME_KEY,
    FONT_KEY: FONT_KEY,
    FONT_ORDER: FONT_ORDER,
    FONT_LABEL: FONT_LABEL,
    currentTheme: currentTheme,
    currentFont: currentFont,
    setTheme: setTheme,
    toggleTheme: toggleTheme,
    setFont: setFont,
    cycleFont: cycleFont,
    syncButtons: syncButtons,
    jumpbarState: jumpbarState,
    syncJumpbar: syncJumpbar,
    refreshJumpbars: refreshJumpbars,
    toggleFold: toggleFold,
    setFold: setFold,
    closeFolds: closeFolds,
    placeWinterPanel: placeWinterPanel
  };
  g.AirPickPrefs = api;

  function boot() {
    var d = doc();
    if (!d) return;
    syncButtons();
    bindJumpbars();
    bindFolds();
    if (d.addEventListener && !d.__airpickPrefsBound) {
      d.addEventListener('click', onClick);
      d.__airpickPrefsBound = true;
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (doc()) {
    if (doc().readyState === 'loading' && doc().addEventListener) {
      doc().addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
  if (g.addEventListener) {
    /* 다른 탭에서 바꾼 설정을 이 탭에도 반영 */
    g.addEventListener('storage', function (ev) {
      if (!ev) return;
      if (ev.key === THEME_KEY) setTheme(ev.newValue === 'dark' ? 'dark' : 'light', false);
      else if (ev.key === FONT_KEY) setFont(ev.newValue || 'normal', false);
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
