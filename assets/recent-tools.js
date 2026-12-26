/* =========================================================================
   에어픽(AirPick) — 24차: 최근 쓴 도구 · 이어하기 (홈 재방문 장치)
   -------------------------------------------------------------------------
   · 로그인 없이 이 브라우저(localStorage airpick.recent.v1)에만 저장합니다.
       { items: [ { id, s, ts }, ... ] }   ← 최근 쓴 것이 앞, 최대 5개
     · id : 도구 id (AirPickRetention.CATALOG 키)
     · s  : 마지막 입력값 복원 문자열(?s= 값, 예 'v1~value:150~unit:ml'). 없으면 ''
     · ts : 마지막으로 쓴 시각(ms)
   · 기록 시점
     · 전용 페이지 32종: 페이지를 실제로 열면 기록하고, 입력·선택을 바꾸면
       그 도구의 현재 입력값을 ?s= 문자열로 다시 저장합니다(= '이어하기' 링크).
     · travel.html: 도구 섹션 안에서 입력·클릭하거나 #해시로 들어오면 그 섹션을 기록합니다.
   · 홈(index.html)의 #recent-tools
     · 저장 내역이 없으면 영역이 통째로 숨겨집니다(html.has-airpick-recent 없음 → display:none,
       높이 0px · 첫 화면 높이 영향 0). <head> 인라인 스크립트가 첫 페인트 전에 클래스를 붙여
       재방문자도 레이아웃 이동(CLS)이 없도록 카드 높이를 고정합니다.
     · 항목마다 ×(개별 삭제)·'전체 지우기' 버튼이 있고, 지운 도구는 airpick.retention.v1 의
       최근 목록에서도 함께 지워 다시 나타나지 않게 합니다.
     · 예전(23차) 최근 목록만 있는 재방문자도 빈 카드 없이 이어서 보이도록
       airpick.retention.v1.recent 의 도구 id 를 뒤에 채워 보여 줍니다.
   · 순수 함수(normalizeState·touchItem·setInput·removeItem·buildHref·listHTML)는
     tests/recent-tools.test.js 에서 검증합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var STORE_KEY = 'airpick.recent.v1';
  var MAX = 5;
  var HTML_CLASS = 'has-airpick-recent';
  var S_MAX = 1500;

  function retention() {
    return (g && g.AirPickRetention) ? g.AirPickRetention : null;
  }

  function catalog() {
    var r = retention();
    return (r && r.CATALOG) ? r.CATALOG : {};
  }

  function isKnown(id) {
    var c = catalog();
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(c, id);
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function cleanS(s) {
    var v = String(s === null || s === undefined ? '' : s).replace(/^[?&]?s=/, '');
    if (!v || v.charAt(0) !== 'v') return '';
    if (v.length > S_MAX) return '';
    /* url-state.js 의 encodePairs 가 만든 URL-준비 형태 그대로 보관합니다(값은 %XX·한글로 인코딩됨).
       주소를 끊을 수 있는 문자는 받지 않습니다. */
    if (/[\s<>"'`&#]/.test(v)) return '';
    return v;
  }

  function emptyState() { return { items: [] }; }

  /* 저장값(JSON)이 망가졌거나 오래된 id 가 섞여도 안전하게 정리합니다. */
  function normalizeState(raw) {
    var out = emptyState();
    if (!raw || typeof raw !== 'object') return out;
    var list = Object.prototype.toString.call(raw.items) === '[object Array]' ? raw.items : [];
    var seen = {};
    for (var i = 0; i < list.length && out.items.length < MAX; i++) {
      var it = list[i];
      if (!it || typeof it !== 'object') continue;
      var id = it.id;
      if (!isKnown(id) || seen[id]) continue;
      seen[id] = true;
      var ts = Number(it.ts);
      out.items.push({
        id: id,
        s: cleanS(it.s),
        ts: (isFinite(ts) && ts > 0) ? Math.round(ts) : 0
      });
    }
    return out;
  }

  /* 맨 앞으로 옮기고(중복 제거) 마지막 입력값을 붙입니다. 최대 MAX개.
     s 를 undefined/null 로 넘기면 그 도구에 저장돼 있던 입력값을 그대로 유지합니다(페이지를 다시 연 경우). */
  function touchItem(state, id, s, ts) {
    var cur = normalizeState(state);
    if (!isKnown(id)) return cur;
    var prevS = '';
    for (var k = 0; k < cur.items.length; k++) if (cur.items[k].id === id) prevS = cur.items[k].s;
    var keep = (s === undefined || s === null) ? prevS : cleanS(s);
    var next = [{ id: id, s: keep, ts: (isFinite(Number(ts)) && Number(ts) > 0) ? Math.round(Number(ts)) : 0 }];
    for (var i = 0; i < cur.items.length && next.length < MAX; i++) {
      if (cur.items[i].id !== id) next.push(cur.items[i]);
    }
    cur.items = next;
    return cur;
  }

  /* 순서는 그대로 두고 입력값만 갱신합니다. 없으면 맨 앞에 추가합니다. */
  function setInput(state, id, s, ts) {
    var cur = normalizeState(state);
    if (!isKnown(id)) return cur;
    var found = false;
    for (var i = 0; i < cur.items.length; i++) {
      if (cur.items[i].id === id) {
        cur.items[i].s = cleanS(s);
        var t = Number(ts);
        if (isFinite(t) && t > 0) cur.items[i].ts = Math.round(t);
        found = true;
        break;
      }
    }
    if (!found) return touchItem(cur, id, s, ts);
    return cur;
  }

  function removeItem(state, id) {
    var cur = normalizeState(state);
    var next = [];
    for (var i = 0; i < cur.items.length; i++) if (cur.items[i].id !== id) next.push(cur.items[i]);
    cur.items = next;
    return cur;
  }

  /* ?s= 문자열에 담긴 입력값 개수(안내 문구용). */
  function inputCount(s) {
    var v = cleanS(s);
    if (!v) return 0;
    var parts = v.split('~');
    var n = 0;
    for (var i = 1; i < parts.length; i++) if (parts[i].indexOf(':') > 0) n++;
    return n;
  }

  /* 도구 주소(예 'travel.html#duty-free')에 ?s= 를 해시 앞에 붙입니다.
     s 는 url-state.js 가 만든 URL-준비 문자열을 그대로 씁니다(공유 링크와 같은 형식 ?s=v1~키:값). */
  function buildHref(href, s) {
    var base = String(href || '');
    var v = cleanS(s);
    if (!v) return base;
    var hashAt = base.indexOf('#');
    var head = hashAt >= 0 ? base.slice(0, hashAt) : base;
    var hash = hashAt >= 0 ? base.slice(hashAt) : '';
    return head + '?s=' + v + hash;
  }

  /* 홈 카드에 보여 줄 목록: 내 기록(입력값 포함) → 예전 최근 목록(입력값 없음)으로 최대 MAX개. */
  function displayItems(state, retState) {
    var cur = normalizeState(state);
    var out = [];
    var seen = {};
    var c = catalog();
    for (var i = 0; i < cur.items.length && out.length < MAX; i++) {
      var it = cur.items[i];
      seen[it.id] = true;
      out.push({ id: it.id, name: c[it.id].name, href: c[it.id].href, s: it.s, ts: it.ts });
    }
    var legacy = (retState && Object.prototype.toString.call(retState.recent) === '[object Array]') ? retState.recent : [];
    for (var j = 0; j < legacy.length && out.length < MAX; j++) {
      var id = legacy[j];
      if (!isKnown(id) || seen[id]) continue;
      seen[id] = true;
      out.push({ id: id, name: c[id].name, href: c[id].href, s: '', ts: 0 });
    }
    return out;
  }

  function listHTML(items) {
    if (!items || !items.length) return '';
    var html = '';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var n = inputCount(it.s);
      var href = buildHref(it.href, it.s);
      var go = n > 0 ? '이어하기 →' : '다시 열기 →';
      var title = n > 0 ? ('마지막 입력값 ' + n + '개로 이어서 열기') : '다시 열기';
      html += '<li class="recent-tool">' +
        '<a class="recent-tool__link" href="' + esc(href) + '" title="' + esc(it.name + ' — ' + title) + '">' +
          '<span class="recent-tool__name">' + esc(it.name) + '</span>' +
          '<span class="recent-tool__go' + (n > 0 ? '' : ' recent-tool__go--plain') + '">' + esc(go) + '</span>' +
        '</a>' +
        '<button type="button" class="recent-tool__remove" data-recent-remove="' + esc(it.id) + '"' +
          ' aria-label="최근 도구에서 삭제: ' + esc(it.name) + '" title="최근 도구에서 삭제">×</button>' +
      '</li>';
    }
    return html;
  }

  /* ------------------------------------------------------------- 저장소 */
  function storage() {
    try {
      return (typeof localStorage !== 'undefined' && localStorage) ? localStorage : null;
    } catch (e) { return null; }
  }

  function readState() {
    var s = storage();
    if (!s) return emptyState();
    try { return normalizeState(JSON.parse(s.getItem(STORE_KEY) || 'null')); } catch (e) { return emptyState(); }
  }

  function writeState(state) {
    var s = storage();
    if (!s) return false;
    var cur = normalizeState(state);
    try {
      s.setItem(STORE_KEY, JSON.stringify({ items: cur.items }));
      return true;
    } catch (e) { return false; }
  }

  function hasItems(state) {
    return normalizeState(state).items.length > 0;
  }

  /* ------------------------------------------------------------- 화면 연결 */
  function doc() { return (typeof document !== 'undefined') ? document : null; }

  function now() { return Date.now ? Date.now() : (new Date()).getTime(); }

  function announce(msg) {
    var d = doc();
    if (!d || !d.getElementById) return;
    var box = d.getElementById('recent-tools-status');
    if (!box) return;
    box.textContent = '';
    if (typeof g.setTimeout === 'function') g.setTimeout(function () { box.textContent = msg || ''; }, 30);
    else box.textContent = msg || '';
  }

  function readRetentionState() {
    var r = retention();
    if (!r || typeof r.readState !== 'function') return { recent: [], favs: [] };
    try { return r.readState(); } catch (e) { return { recent: [], favs: [] }; }
  }

  function writeRetentionRecent(ids) {
    var r = retention();
    if (!r || typeof r.readState !== 'function' || typeof r.writeState !== 'function') return;
    try {
      var st = r.readState();
      st.recent = ids || [];
      r.writeState(st);
      if (typeof r.renderStrip === 'function') r.renderStrip(st);
      if (typeof r.syncAllToggles === 'function') r.syncAllToggles(st);
    } catch (e) { /* 무시 */ }
  }

  /* 현재 입력 상태를 ?s= 문자열로 캡처합니다(url-state.js 가 있을 때). */
  function captureS(section, baseUrl) {
    var U = g.AirPickUrlState;
    if (!U || typeof U.buildUrlWithState !== 'function' || !section) return '';
    try {
      var base = baseUrl || ((g.location && g.location.pathname) ? g.location.pathname : '');
      var url = U.buildUrlWithState(base, section);
      var m = /[?&]s=([^&#]*)/.exec(String(url));
      return m ? m[1] : '';
    } catch (e) { return ''; }
  }

  /* 주소창의 ?s= 값(URL 에 담긴 그대로, 디코딩하지 않음 — url-state.js 의 readParam 과 같은 원문). */
  function readSFromLocation() {
    var search = (g.location && g.location.search) ? g.location.search : '';
    var m = /[?&]s=([^&#]*)/.exec(search);
    if (!m) return '';
    return cleanS(m[1]);
  }

  function sectionOf(node, stop) {
    while (node && node !== stop && node.nodeType !== 9) {
      if (node.tagName === 'SECTION' && node.id && node.className &&
          (' ' + node.className + ' ').indexOf(' travel-section ') >= 0) {
        return node;
      }
      node = node.parentNode;
    }
    return null;
  }

  var rootBound = {};

  function bindRoot(section, id, baseUrl) {
    if (!section || rootBound[id]) return;
    rootBound[id] = true;
    var timer = null;
    function schedule() {
      if (timer && typeof g.clearTimeout === 'function') g.clearTimeout(timer);
      var run = function () {
        timer = null;
        var s = captureS(section, baseUrl);
        var cur = readState();
        var before = '';
        for (var i = 0; i < cur.items.length; i++) if (cur.items[i].id === id) before = cur.items[i].s;
        if (s === before) return;
        writeState(setInput(cur, id, s, now()));
      };
      if (typeof g.setTimeout === 'function') timer = g.setTimeout(run, 350); else run();
    }
    var types = ['input', 'change', 'click', 'submit'];
    for (var t = 0; t < types.length; t++) section.addEventListener(types[t], schedule, true);
  }

  function initDedicatedPage(d) {
    var toggle = d.querySelector ? d.querySelector('.fav-toggle[data-fav-tool]') : null;
    if (!toggle) return false;
    var id = toggle.getAttribute('data-fav-tool');
    if (!isKnown(id)) return false;
    var section = d.getElementById(id) || (toggle.closest ? toggle.closest('section') : null);
    var s = readSFromLocation();
    writeState(touchItem(readState(), id, s ? s : undefined, now()));
    if (section) bindRoot(section, id, g.location ? g.location.pathname : '');
    return true;
  }

  function initTravel(d) {
    if (!d.getElementById || !d.getElementById('travel-toc')) return false;
    function note(section) {
      if (!section || !isKnown(section.id)) return;
      var base = (g.location && g.location.pathname ? g.location.pathname : '') + '#' + section.id;
      var s = captureS(section, base);
      writeState(setInput(readState(), section.id, s, now()));
    }
    var timer = null, pending = null;
    function schedule(section) {
      pending = section;
      if (timer && typeof g.clearTimeout === 'function') g.clearTimeout(timer);
      var run = function () { timer = null; note(pending); };
      if (typeof g.setTimeout === 'function') timer = g.setTimeout(run, 350); else run();
    }
    var handler = function (event) {
      var section = sectionOf(event && event.target, d.body);
      if (section) schedule(section);
    };
    var types = ['input', 'change', 'click', 'submit'];
    for (var t = 0; t < types.length; t++) d.addEventListener(types[t], handler, true);
    var noteHash = function () {
      var h = (g.location && g.location.hash) || '';
      if (h.charAt(0) !== '#') return;
      var id = h.slice(1);
      try { id = decodeURIComponent(id); } catch (e) { /* 그대로 */ }
      var section = d.getElementById ? d.getElementById(id) : null;
      if (section && isKnown(id)) {
        var hs = readSFromLocation();
        writeState(touchItem(readState(), id, hs ? hs : undefined, now()));
        note(section);
      }
    };
    noteHash();
    if (g.addEventListener) g.addEventListener('hashchange', noteHash);
    return true;
  }

  function renderHome(d) {
    var host = d.getElementById('recent-tools');
    if (!host) return;
    var list = d.getElementById('recent-tools-list');
    var cur = readState();
    var items = displayItems(cur, readRetentionState());
    var has = items.length > 0;
    if (list) list.innerHTML = listHTML(items);
    if (d.documentElement && d.documentElement.classList) {
      if (has) d.documentElement.classList.add(HTML_CLASS);
      else d.documentElement.classList.remove(HTML_CLASS);
    }
    host.setAttribute('data-recent-count', String(items.length));
    var clearBtn = d.getElementById('recent-tools-clear');
    if (clearBtn) clearBtn.hidden = !has;
  }

  function removeOne(d, id) {
    var cur = readState();
    writeState(removeItem(cur, id));
    var r = readRetentionState();
    if (r && Object.prototype.toString.call(r.recent) === '[object Array]' && r.recent.indexOf(id) >= 0) {
      var next = [];
      for (var i = 0; i < r.recent.length; i++) if (r.recent[i] !== id) next.push(r.recent[i]);
      writeRetentionRecent(next);
    }
    renderHome(d);
    var c = catalog();
    announce(((c[id] ? c[id].name + ' ' : '') + '최근 도구에서 삭제했습니다.').trim());
  }

  function clearAll(d) {
    writeState(emptyState());
    writeRetentionRecent([]);
    renderHome(d);
    announce('최근 쓴 도구를 모두 지웠습니다.');
  }

  function bindHome(d) {
    var host = d.getElementById('recent-tools');
    if (!host) return;
    host.addEventListener('click', function (event) {
      var t = event.target;
      while (t && t !== host && !(t.getAttribute && t.getAttribute('data-recent-remove'))) t = t.parentNode;
      if (t && t !== host && t.getAttribute && t.getAttribute('data-recent-remove')) {
        var id = t.getAttribute('data-recent-remove');
        var hadFocus = (d.activeElement === t);
        removeOne(d, id);
        if (hadFocus) {
          var nextBtns = host.querySelectorAll('[data-recent-remove]');
          var target = nextBtns.length ? nextBtns[0] : d.getElementById('recent-tools-clear');
          if (target && target.focus) { try { target.focus(); } catch (e) { /* 무시 */ } }
        }
        event.preventDefault();
        return;
      }
      var clearBtn = d.getElementById('recent-tools-clear');
      if (clearBtn && (event.target === clearBtn || (clearBtn.contains && clearBtn.contains(event.target)))) {
        clearAll(d);
      }
    });
    if (g.addEventListener) {
      g.addEventListener('storage', function (event) {
        if (!event || !event.key || event.key === STORE_KEY || event.key === 'airpick.retention.v1') renderHome(d);
      });
      g.addEventListener('pageshow', function () { renderHome(d); });
    }
  }

  var initialized = false;
  function init() {
    var d = doc();
    if (!d || !d.getElementById) return;
    if (initialized) { renderHome(d); return; }
    initialized = true;

    if (d.getElementById('recent-tools')) {
      bindHome(d);
      renderHome(d);
      return;
    }
    if (d.getElementById('travel-toc')) { initTravel(d); return; }
    initDedicatedPage(d);
  }

  g.AirPickRecent = {
    STORE_KEY: STORE_KEY,
    MAX: MAX,
    HTML_CLASS: HTML_CLASS,
    emptyState: emptyState,
    normalizeState: normalizeState,
    touchItem: touchItem,
    setInput: setInput,
    removeItem: removeItem,
    inputCount: inputCount,
    buildHref: buildHref,
    displayItems: displayItems,
    listHTML: listHTML,
    readState: readState,
    writeState: writeState,
    hasItems: hasItems,
    captureS: captureS,
    renderHome: renderHome,
    init: init
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
