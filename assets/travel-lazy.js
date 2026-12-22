/* =========================================================================
   에어픽(AirPick) — travel.html 도구 스크립트 지연 로더
   -------------------------------------------------------------------------
   · travel.html 한 장에 47개 도구가 모여 있어 도구 스크립트만 43개입니다.
     첫 화면에 꼭 필요한 공유 도우미·환율·면세 계산기·배너 스케일만 바로 읽고,
     나머지 도구 스크립트는 아래 시점에 그때 내려받아 실행합니다.
       1) 그 도구 섹션이 화면에 가까워질 때 (IntersectionObserver, 위아래 1000px)
       2) 목차·본문의 #앵커 링크를 누를 때 (click)
       3) 주소창 해시로 바로 들어오거나 해시가 바뀔 때 (첫 진입·hashchange)
   · 매니페스트는 travel.html 안의
       <script type="text/plain" data-src="assets/xxx.js?v=..." data-section="섹션id ...">
     태그들이고, 실행될 스크립트가 아니라서 브라우저가 미리 내려받지 않습니다.
   · 도구 스크립트는 실행되자마자 스스로 init() 하므로
     (document.readyState !== 'loading' → 즉시 init)
     동적으로 넣어 주기만 하면 됩니다. 순서는 섞여도 서로 독립적입니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var doc = g.document;
  if (!doc || !doc.querySelectorAll || !doc.createElement) return;

  var ROOT_MARGIN = '1000px 0px 1000px 0px';

  var items = [];            // { src, sections: [...] }
  var bySection = {};        // 섹션 id -> [src, ...]
  var srcState = {};         // src -> 'loading' | 'done' | 'error'
  var srcWaiters = {};       // src -> [fn]
  var sectionState = {};     // 섹션 id -> 'loading' | 'done'
  var sectionWaiters = {};   // 섹션 id -> [fn]
  var anchor = (doc.currentScript && doc.currentScript.parentNode) || doc.body || doc.documentElement;

  function splitSections(value) {
    var out = [];
    var parts = String(value || '').split(/\s+/);
    for (var i = 0; i < parts.length; i++) if (parts[i]) out.push(parts[i]);
    return out;
  }

  (function readManifest() {
    var nodes = doc.querySelectorAll('script[type="text/plain"][data-src]');
    for (var i = 0; i < nodes.length; i++) {
      var src = nodes[i].getAttribute('data-src');
      if (!src) continue;
      var secs = splitSections(nodes[i].getAttribute('data-section'));
      items.push({ src: src, sections: secs });
      for (var j = 0; j < secs.length; j++) {
        var key = secs[j];
        if (!bySection[key]) bySection[key] = [];
        if (bySection[key].indexOf(src) < 0) bySection[key].push(src);
      }
    }
  })();
  if (!items.length) return;

  function flush(list) {
    for (var i = 0; i < list.length; i++) {
      try { list[i](); } catch (e) { /* 도구 하나가 실패해도 나머지 도구는 계속 */ }
    }
  }

  function loadSrc(src, done) {
    var state = srcState[src];
    if (state === 'done' || state === 'error') {
      if (done) done();
      return;
    }
    if (state === 'loading') {
      if (done) (srcWaiters[src] || (srcWaiters[src] = [])).push(done);
      return;
    }
    srcState[src] = 'loading';
    if (done) srcWaiters[src] = [done];

    var script = doc.createElement('script');
    script.src = src;
    script.async = true;
    script.setAttribute('data-lazy-loaded', '');

    function settle(nextState) {
      script.onload = script.onerror = null;
      srcState[src] = nextState;
      var waiters = srcWaiters[src] || [];
      delete srcWaiters[src];
      flush(waiters);
    }
    script.onload = function () { settle('done'); };
    script.onerror = function () { settle('error'); };
    anchor.appendChild(script);
  }

  function loadSection(id, done) {
    if (!id) { if (done) done(); return; }
    var srcs = bySection[id];
    if (!srcs) { if (done) done(); return; }
    if (sectionState[id] === 'done') { if (done) done(); return; }
    if (done) (sectionWaiters[id] || (sectionWaiters[id] = [])).push(done);
    if (sectionState[id] === 'loading') return;

    sectionState[id] = 'loading';
    var left = srcs.length;
    for (var i = 0; i < srcs.length; i++) {
      loadSrc(srcs[i], function () {
        left -= 1;
        if (left > 0) return;
        sectionState[id] = 'done';
        var waiters = sectionWaiters[id] || [];
        delete sectionWaiters[id];
        flush(waiters);
      });
    }
  }

  /* 요소(앵커)가 속한 지연 섹션 id — #baggage-rules 처럼 섹션 안쪽 앵커도 섹션으로 올라갑니다. */
  function sectionOf(el) {
    var node = el;
    while (node && node !== doc) {
      if (node.id && bySection[node.id]) return node.id;
      node = node.parentNode;
    }
    return null;
  }

  function idFromHash(hash) {
    var value = String(hash || '');
    if (value.charAt(0) !== '#') return '';
    var id = value.slice(1);
    try { id = decodeURIComponent(id); } catch (e) { /* 그대로 */ }
    return id;
  }

  function activateId(id) {
    if (!id) return null;
    var el = doc.getElementById(id);
    var section = sectionOf(el);
    if (section) loadSection(section);
    return section;
  }

  function activateHash() {
    if (!g.location) return null;
    return activateId(idFromHash(g.location.hash));
  }

  /* 목차·본문 #앵커 클릭: 스크롤이 끝나기를 기다리지 않고 바로 내려받습니다. */
  doc.addEventListener('click', function (event) {
    var node = event.target;
    while (node && node !== doc && !(node.nodeName && node.nodeName === 'A')) node = node.parentNode;
    if (!node || node === doc || !node.getAttribute) return;
    var href = node.getAttribute('href');
    if (!href || href.charAt(0) !== '#') return;
    activateId(idFromHash(href));
  }, true);

  g.addEventListener('hashchange', function () { activateHash(); });

  var sectionIds = [];
  for (var key in bySection) {
    if (Object.prototype.hasOwnProperty.call(bySection, key)) sectionIds.push(key);
  }

  if (typeof g.IntersectionObserver === 'function') {
    var observer = new g.IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (entry.target.id) loadSection(entry.target.id);
      }
    }, { rootMargin: ROOT_MARGIN, threshold: 0 });
    for (var s = 0; s < sectionIds.length; s++) {
      var sectionEl = doc.getElementById(sectionIds[s]);
      if (sectionEl) observer.observe(sectionEl);
    }
  } else {
    for (var f = 0; f < sectionIds.length; f++) loadSection(sectionIds[f]);
  }

  /* 첫 진입 해시가 지연 섹션을 가리키면 관찰 결과를 기다리지 않고 바로 내려받습니다. */
  activateHash();

  g.TravelLazy = {
    load: loadSection,
    loadSrc: loadSrc,
    whenReady: function (id, fn) {
      if (typeof fn !== 'function') return;
      if (!id || !bySection[id] || sectionState[id] === 'done') { fn(); return; }
      loadSection(id, fn);
    },
    isLoaded: function (id) { return sectionState[id] === 'done'; },
    state: function (id) { return sectionState[id] || 'idle'; },
    sections: sectionIds
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
