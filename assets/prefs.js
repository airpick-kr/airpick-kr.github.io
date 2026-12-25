/* =========================================================================
   에어픽(AirPick) — 화면 설정(23차): 다크모드 · 글자 크게 보기
   -------------------------------------------------------------------------
   · 저장 키 (localStorage, 서버 전송 없음)
       theme     : 'light' | 'dark'      (없으면 <head> 인라인 스니펫이 시스템 설정을 참고)
       fontScale : 'normal' | 'large' | 'xlarge'  → html[data-font] (100% / 112% / 125%)
   · 첫 페인트 전 적용은 각 페이지 <head> 인라인 스니펫이 담당합니다(FOUC 0).
     이 스크립트는 헤더 버튼(.prefs)을 연결하고 상태를 동기화합니다.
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
    syncButtons: syncButtons
  };
  g.AirPickPrefs = api;

  function boot() {
    var d = doc();
    if (!d) return;
    syncButtons();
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
