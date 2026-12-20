/* =========================================================================
   에어픽(AirPick) — 결과 복사·공유 공통 도우미
   -------------------------------------------------------------------------
   · 모바일에서는 navigator.share(네이티브 공유 시트)를 먼저 쓰고,
     지원하지 않거나 실패하면 클립보드 복사로 넘어갑니다.
   · 클립보드 API가 막힌 환경(구형 iOS·비보안 컨텍스트)에서는
     textarea + execCommand('copy')로 한 번 더 시도합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  function legacyCopy(text) {
    try {
      if (typeof document === 'undefined' || !document.body) return false;
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      area.style.left = '-1000px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.focus();
      area.select();
      if (area.setSelectionRange) area.setSelectionRange(0, text.length);
      var ok = !!(document.execCommand && document.execCommand('copy'));
      document.body.removeChild(area);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function copyText(text, done) {
    var value = String(text == null ? '' : text);
    function finish(ok) {
      if (typeof done === 'function') done(!!ok);
    }
    var nav = g.navigator;
    if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
      try {
        nav.clipboard.writeText(value).then(function () { finish(true); }, function () { finish(legacyCopy(value)); });
        return;
      } catch (e) { /* 아래 fallback으로 */ }
    }
    finish(legacyCopy(value));
  }

  /* opts: { title, text } — 결과: 'shared' | 'copied' | 'cancel' | 'failed' */
  function shareResult(opts, done) {
    var options = opts || {};
    var text = String(options.text == null ? '' : options.text);
    var title = String(options.title == null ? '' : options.title);
    function finish(state) {
      if (typeof done === 'function') done(state);
    }
    var nav = g.navigator;
    if (nav && typeof nav.share === 'function') {
      try {
        var promise = nav.share({ title: title, text: text });
        if (promise && typeof promise.then === 'function') {
          promise.then(function () { finish('shared'); }, function (err) {
            if (err && err.name === 'AbortError') { finish('cancel'); return; }
            copyText(text, function (ok) { finish(ok ? 'copied' : 'failed'); });
          });
          return;
        }
        finish('shared');
        return;
      } catch (e) { /* 공유 API를 못 쓰면 복사로 */ }
    }
    copyText(text, function (ok) { finish(ok ? 'copied' : 'failed'); });
  }

  g.AirPickShare = {
    copyText: copyText,
    shareResult: shareResult,
    legacyCopy: legacyCopy
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
