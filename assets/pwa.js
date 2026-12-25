/* =========================================================================
   에어픽(AirPick) — PWA 서비스 워커 등록 (22차)
   -------------------------------------------------------------------------
   · 페이지 로드가 끝난 뒤(load) 조용히 등록합니다 — 렌더링·CLS에 영향 없음.
   · https 또는 localhost 에서만 등록합니다(file:// 등에서는 건너뜀).
   · 등록에 실패해도 페이지 동작에는 아무 영향이 없습니다.
   ========================================================================= */
(function (g) {
  'use strict';
  var nav = g.navigator;
  if (!nav || !('serviceWorker' in nav)) return;
  var loc = g.location || {};
  var proto = String(loc.protocol || '');
  var host = String(loc.hostname || '');
  var secure = proto === 'https:' || host === 'localhost' || host === '127.0.0.1';
  if (!secure) return;

  function register() {
    try {
      nav.serviceWorker.register('./sw.js', { scope: './' }).catch(function () { /* 무시 */ });
    } catch (e) { /* 무시 */ }
  }
  if (g.document && g.document.readyState === 'complete') register();
  else if (g.addEventListener) g.addEventListener('load', register);
})(typeof globalThis !== 'undefined' ? globalThis : this);
