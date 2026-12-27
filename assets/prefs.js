/* =========================================================================
   에어픽(AirPick) — 화면 설정(23차): 다크모드 · 글자 크게 보기 + 27차 점프 바 스크롤 안내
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
    if (g.addEventListener && !d.__airpickJbResizeBound) {
      d.__airpickJbResizeBound = true;
      g.addEventListener('resize', refreshJumpbars);
      g.addEventListener('load', refreshJumpbars);
      g.addEventListener('orientationchange', refreshJumpbars);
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
    refreshJumpbars: refreshJumpbars
  };
  g.AirPickPrefs = api;

  function boot() {
    var d = doc();
    if (!d) return;
    syncButtons();
    bindJumpbars();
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
