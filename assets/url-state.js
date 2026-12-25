/* =========================================================================
   에어픽(AirPick) — 공유·QR 링크 입력값 복원 (22차)
   -------------------------------------------------------------------------
   · 계산기 입력값(input·select·textarea·체크박스)과 토글 버튼(aria-pressed·
     aria-checked·aria-selected) 상태를 URL의 ?s= 파라미터에 짧게 담고,
     그 링크를 열면 입력값을 그대로 되살려 결과를 다시 계산합니다.
   · 상태 문자열: ?s=v1~키:값~키:값 …  (기본값과 다른 값만 담습니다)
       - 전용 페이지: 페이지의 모든 입력 id가 공유하는 접두어(예: liq-, icf-)를
         떼어 키로 씁니다. 예) ?s=v1~value:150~unit:ml~count:2
       - data 속성으로 구분되는 입력(체크박스 등): data-icf-check.save-policy 처럼
         '속성.값' 형태로 키를 만듭니다.
       - 토글 버튼: '버튼속성.값' 예) ic-region.west
       - 값은 %·~·:·&·#·=·+·공백만 퍼센트 인코딩하고 한글은 그대로 둡니다.
   · travel.html처럼 한 화면에 여러 도구가 있으면 해시(#섹션)의 도구 섹션만
     범위로 잡습니다. 도구 스크립트가 지연 로드되는 페이지는 TravelLazy.whenReady로
     도구 스크립트가 실행된 뒤에 값을 되살립니다.
   · 브라우저 밖으로 아무것도 보내지 않습니다(네트워크·저장소 사용 없음).
     링크에 담긴 입력값은 URL 자체에만 있습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var PARAM = 's';
  var VERSION = 'v1';
  var SKIP_ATTR = {
    'data-fav-tool': 1, 'data-hs-item': 1, 'data-hs-key': 1, 'data-qr-share': 1,
    'data-print-report': 1, 'data-share-card': 1, 'data-compare-save': 1, 'data-cat': 1,
    'data-src': 1, 'data-section': 1, 'data-sky-mode': 1, 'data-window': 1,
    'data-tfilter': 1, 'data-share': 1, 'data-open': 1, 'data-tool': 1
  };
  var SKIP_INPUT_TYPES = {
    hidden: 1, submit: 1, button: 1, reset: 1, image: 1, file: 1, password: 1, search: 1, color: 1
  };
  var SKIP_CONTAINER_IDS = { 'tool-finder': 1, 'skymap': 1, board: 1, 'qr-modal': 1, 'retention-strip': 1 };

  function escVal(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/%/g, '%25').replace(/~/g, '%7E').replace(/:/g, '%3A')
      .replace(/&/g, '%26').replace(/#/g, '%23').replace(/=/g, '%3D')
      .replace(/\+/g, '%2B').replace(/ /g, '%20').replace(/\n/g, '%0A').replace(/\r/g, '');
  }
  function unescVal(v) {
    try { return decodeURIComponent(String(v || '')); } catch (e) { return String(v || ''); }
  }
  function escKey(k) {
    /* 키에 '#'(여러 줄 인덱스 구분), '&'·'=' 같은 URL 예약 문자가 들어가도 주소가 끊기지 않게 값과 같은 규칙으로 인코딩 */
    return String(k === null || k === undefined ? '' : k)
      .replace(/%/g, '%25').replace(/~/g, '%7E').replace(/:/g, '%3A')
      .replace(/&/g, '%26').replace(/#/g, '%23').replace(/=/g, '%3D')
      .replace(/\+/g, '%2B').replace(/ /g, '%20');
  }

  function encodePairs(pairs) {
    if (!pairs || !pairs.length) return '';
    var out = [VERSION];
    for (var i = 0; i < pairs.length; i++) out.push(escKey(pairs[i][0]) + ':' + escVal(pairs[i][1]));
    return out.join('~');
  }

  function decodeState(raw) {
    var s = String(raw || '');
    if (!s) return null;
    var parts = s.split('~');
    if (!parts.length || parts[0] !== VERSION) return null;
    var out = [];
    for (var i = 1; i < parts.length; i++) {
      var p = parts[i];
      if (!p) continue;
      var at = p.indexOf(':');
      if (at <= 0) continue;
      out.push([unescVal(p.slice(0, at)), unescVal(p.slice(at + 1))]);
    }
    return out;
  }

  /* ---------- 요소 분류 ---------- */
  function isSkippedAttr(attr) {
    if (!attr) return true;
    var a = String(attr).toLowerCase();
    if (SKIP_ATTR[a]) return true;
    if (/-preset$/.test(a)) return true;
    if (a.indexOf('data-star') === 0 || a.indexOf('data-share') === 0) return true;
    return false;
  }

  function stateAttrOf(el) {
    var attrs = el && el.attributes;
    if (!attrs) return null;
    for (var i = 0; i < attrs.length; i++) {
      var n = String(attrs[i].name || '').toLowerCase();
      if (n.indexOf('data-') !== 0) continue;
      if (isSkippedAttr(n)) continue;
      return { name: n, value: String(attrs[i].value) };
    }
    return null;
  }

  function insideSkipped(el, root) {
    var n = el;
    while (n && n !== root && n !== (g.document || null)) {
      if (n.id && SKIP_CONTAINER_IDS[n.id]) return true;
      n = n.parentNode;
    }
    return false;
  }

  function controlList(root) {
    if (!root || !root.querySelectorAll) return [];
    var list = root.querySelectorAll('input, select, textarea');
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var tag = String(el.tagName || '').toLowerCase();
      if (tag === 'input') {
        var type = String(el.type || 'text').toLowerCase();
        if (SKIP_INPUT_TYPES[type]) continue;
      }
      if (el.disabled || el.readOnly) continue;
      if (insideSkipped(el, root)) continue;
      out.push(el);
    }
    return out;
  }

  /* 입력 id들이 공유하는 접두어(마지막 '-' 포함) — 없으면 '' */
  function idPrefix(root) {
    var list = controlList(root);
    var ids = [];
    for (var i = 0; i < list.length; i++) if (list[i].id) ids.push(String(list[i].id));
    if (!ids.length) return '';
    var p = ids[0];
    for (var j = 1; j < ids.length && p; j++) {
      var other = ids[j];
      var k = 0;
      while (k < p.length && k < other.length && p.charAt(k) === other.charAt(k)) k++;
      p = p.slice(0, k);
    }
    var dash = p.lastIndexOf('-');
    return dash >= 0 ? p.slice(0, dash + 1) : '';
  }

  function defaultControlValue(el) {
    var tag = String(el.tagName || '').toLowerCase();
    if (tag === 'select') {
      var opts = el.options || [];
      for (var i = 0; i < opts.length; i++) if (opts[i].defaultSelected) return opts[i].value;
      return opts.length ? opts[0].value : '';
    }
    if (tag === 'textarea') return el.defaultValue !== undefined ? String(el.defaultValue) : String(el.textContent || '');
    if (tag === 'input') {
      var type = String(el.type || 'text').toLowerCase();
      if (type === 'checkbox' || type === 'radio') return el.defaultChecked ? '1' : '0';
      return el.defaultValue !== undefined ? String(el.defaultValue) : String(el.value || '');
    }
    return '';
  }

  function keyForControl(el, prefix) {
    if (el.id) {
      var id = String(el.id);
      if (prefix && id.indexOf(prefix) === 0 && id.length > prefix.length) return id.slice(prefix.length);
      return id;
    }
    var da = stateAttrOf(el);
    if (da) {
      var same = [];
      var list = (el.ownerDocument || g.document).querySelectorAll('[data-' + da.name.slice(5) + ']');
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].getAttribute(da.name)) === da.value) same.push(list[i]);
      }
      var idx = same.indexOf(el);
      return da.name.slice(5) + '.' + da.value + (idx > 0 ? '#' + idx : '');
    }
    if (el.name) return 'name.' + el.name;
    return null;
  }

  function findControlByKey(root, key, prefix) {
    if (key.indexOf('#') > 0 && key.indexOf('.') > 0) {
      var hashAt = key.lastIndexOf('#');
      var base = key.slice(0, hashAt), idx = parseInt(key.slice(hashAt + 1), 10) || 0;
      var dot0 = base.indexOf('.');
      var attr0 = base.slice(0, dot0), val0 = base.slice(dot0 + 1);
      var nodes = [];
      try { nodes = root.querySelectorAll('[data-' + attr0 + ']'); } catch (e0) { nodes = []; }
      var matches = [];
      for (var i = 0; i < nodes.length; i++) if (String(nodes[i].getAttribute('data-' + attr0)) === val0) matches.push(nodes[i]);
      return matches[idx] || null;
    }
    if (key.indexOf('.') > 0) {
      /* data-속성 키(예: ic-check.save-policy, tsc-name.1) */
      var d = key.indexOf('.');
      var a = key.slice(0, d), v = key.slice(d + 1);
      var first = null;
      try { first = root.querySelector('[data-' + a + '="' + String(v).replace(/"/g, '\\"') + '"]'); } catch (e1) { first = null; }
      if (first && first.tagName && /^(input|select|textarea)$/i.test(String(first.tagName))) return first;
      if (first) return first;
    }
    var doc = el_doc(root);
    if (doc && doc.getElementById) {
      if (prefix) {
        var byId = doc.getElementById(prefix + key);
        if (byId) return byId;
      }
      var direct = doc.getElementById(key);
      if (direct) return direct;
    }
    return null;
  }

  function el_doc(root) {
    return (root && root.ownerDocument) || (g.document || null);
  }

  /* ---------- 토글 버튼 ---------- */
  function toggleList(root) {
    if (!root || !root.querySelectorAll) return [];
    var list = root.querySelectorAll('button[aria-pressed], button[aria-checked], button[aria-selected]');
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.disabled) continue;
      if (el.getAttribute('data-fav-tool') !== null) continue;
      if (el.getAttribute('data-cat') !== null) continue;
      if (el.getAttribute('data-qr-share') !== null) continue;
      if (insideSkipped(el, root)) continue;
      var da = stateAttrOf(el);
      if (!da) continue;
      out.push(el);
    }
    return out;
  }

  function toggleState(el) {
    var a = el.getAttribute('aria-pressed');
    if (a === null) a = el.getAttribute('aria-checked');
    if (a === null) a = el.getAttribute('aria-selected');
    return String(a) === 'true';
  }

  function toggleKey(el) {
    var da = stateAttrOf(el);
    return da ? (da.name.slice(5) + '.' + da.value) : null;
  }

  /* 페이지가 처음 그려졌을 때의 상태 스냅샷(도구 섹션별).
     모듈이 체크박스·select를 다시 그리며 checked·selected 속성을 다시 쓰는 도구도
     "처음 상태와 다른 값"을 정확히 잡도록, 속성 기본값이 아니라 첫 상태와 비교합니다.
     첫 값이 우선이며, 나중에 그려진 컨트롤(지연 로딩·동적 행)은 비어 있는 키만 채웁니다. */
  var snapshots = [];

  function findSnapshot(root) {
    for (var i = 0; i < snapshots.length; i++) if (snapshots[i].root === root) return snapshots[i];
    return null;
  }

  function snapshotSection(root) {
    if (!root || !root.querySelectorAll) return null;
    var snap = findSnapshot(root);
    if (!snap) { snap = { root: root, prefix: idPrefix(root), map: {} }; snapshots.push(snap); }
    var map = snap.map;
    function has(k) { return Object.prototype.hasOwnProperty.call(map, k); }
    var list = controlList(root);
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var key = keyForControl(el, snap.prefix);
      if (!key || has(key)) continue;
      var tag = String(el.tagName || '').toLowerCase();
      var type = String(el.type || '').toLowerCase();
      if (tag === 'input' && (type === 'checkbox' || type === 'radio')) map[key] = el.checked ? '1' : '0';
      else map[key] = String(el.value === undefined || el.value === null ? '' : el.value);
    }
    var toggles = toggleList(root);
    for (var j = 0; j < toggles.length; j++) {
      var tk = toggleKey(toggles[j]);
      if (!tk) continue;
      var tkey = '@' + tk;
      if (has(tkey)) continue;
      map[tkey] = toggleState(toggles[j]) ? '1' : '0';
    }
    return snap;
  }

  function snapshotAll() {
    if (typeof document === 'undefined' || !document.querySelectorAll) return;
    var secs = document.querySelectorAll('section.travel-section, section[id]');
    for (var i = 0; i < secs.length; i++) snapshotSection(secs[i]);
    if (g.TravelLazy && typeof g.TravelLazy.whenReady === 'function' && g.TravelLazy.sections) {
      var ids = g.TravelLazy.sections;
      for (var k = 0; k < ids.length; k++) {
        (function (id) {
          g.TravelLazy.whenReady(id, function () {
            var sec = document.getElementById ? document.getElementById(id) : null;
            if (sec) snapshotSection(sec);
          });
        })(ids[k]);
      }
    }
  }

  /* (구 이름 유지) 문서 전체 첫 상태 기록 */
  function snapshotToggleDefaults() { snapshotAll(); }

  /* ---------- 범위(root) 결정 ---------- */
  function sectionFromHash(doc) {
    if (!doc || !g.location) return null;
    var h = String(g.location.hash || '');
    if (h.charAt(0) !== '#') return null;
    var id = h.slice(1);
    try { id = decodeURIComponent(id); } catch (e) { /* 그대로 */ }
    var el = doc.getElementById ? doc.getElementById(id) : null;
    if (!el) return null;
    var n = el;
    while (n && n !== doc) {
      if (n.tagName && String(n.tagName).toLowerCase() === 'section' && n.id && String(n.className || '').indexOf('travel-section') >= 0) return n;
      n = n.parentNode;
    }
    return null;
  }

  function scopeFor(btn) {
    var doc = (btn && btn.ownerDocument) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var sec = null;
    try { sec = btn && btn.closest ? btn.closest('section.travel-section, section[id]') : null; } catch (e) { sec = null; }
    if (sec && sec.id) return sec;
    return sectionFromHash(doc) || (doc.querySelector ? doc.querySelector('main') : null) || doc.body || doc;
  }

  /* ---------- 사용자가 만진 컨트롤 기록 ----------
     국가를 바꾸면 스위치가 초기화되는 등 도구의 연동 동작 때문에, 만졌다가
     첫 상태로 되돌아온 컨트롤(예: 국가 변경 → 세금 포함 자동 켜짐 → 사용자가 다시 끔)도
     링크에 명시적으로 담아야 복원 결과가 같아집니다. */
  var touchedIds = {}, touchedData = {}, touchedToggles = {};

  function markTouched(el) {
    if (!el || !el.tagName) return;
    var tag = String(el.tagName).toLowerCase();
    if (tag === 'button') {
      if (el.getAttribute('aria-pressed') !== null || el.getAttribute('aria-checked') !== null || el.getAttribute('aria-selected') !== null) {
        var tk = toggleKey(el);
        if (tk) touchedToggles[tk] = 1;
      }
      return;
    }
    if (tag !== 'input' && tag !== 'select' && tag !== 'textarea') return;
    if (el.id) { touchedIds[el.id] = 1; return; }
    var da = stateAttrOf(el);
    if (da) touchedData[da.name + '=' + da.value] = 1;
  }

  function isTouchedControl(el) {
    if (el.id && touchedIds[el.id]) return true;
    var da = stateAttrOf(el);
    if (da && touchedData[da.name + '=' + da.value]) return true;
    return false;
  }

  function onTouchedEvent(ev) {
    var t = ev && ev.target;
    if (!t) return;
    if (t.closest && t.closest('#qr-modal, .qr-overlay, #urlstate-note')) return;
    markTouched(t);
    if (t.type === 'checkbox' || t.type === 'radio' || t.type === 'select-one') return;
  }

  /* ---------- 캡처 ---------- */
  function capture(root) {
    var pairs = [];
    if (!root) return pairs;
    var snap = findSnapshot(root);
    var prefix = snap ? snap.prefix : idPrefix(root);
    var map = snap ? snap.map : null;
    function snapHas(k) { return !!(map && Object.prototype.hasOwnProperty.call(map, k)); }
    var list = controlList(root);
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var key = keyForControl(el, prefix);
      if (!key) continue;
      var tag = String(el.tagName || '').toLowerCase();
      var type = String(el.type || '').toLowerCase();
      var cur, def;
      var touched = isTouchedControl(el);
      if (tag === 'input' && (type === 'checkbox' || type === 'radio')) {
        cur = el.checked ? '1' : '0';
        def = snapHas(key) ? map[key] : (el.defaultChecked ? '1' : '0');
        if (cur === def && !touched) continue;
      } else {
        cur = String(el.value === undefined || el.value === null ? '' : el.value);
        def = snapHas(key) ? map[key] : defaultControlValue(el);
        if (cur === def && !touched) continue;
      }
      pairs.push([key, cur]);
    }
    var toggles = toggleList(root);
    var seen = {};
    for (var j = 0; j < toggles.length; j++) {
      var t = toggles[j];
      var tk = toggleKey(t);
      if (!tk || seen[tk]) continue;
      var on = toggleState(t);
      var defOn = snapHas('@' + tk) ? (map['@' + tk] === '1') : false;
      if (on === defOn && !touchedToggles[tk]) continue;
      seen[tk] = 1;
      pairs.push([tk, on ? '1' : '0']);
    }
    return pairs;
  }

  function buildUrlWithState(baseUrl, root) {
    var pairs = capture(root);
    if (!pairs.length) return baseUrl;
    var enc = encodePairs(pairs);
    var hashAt = String(baseUrl).indexOf('#');
    var head = hashAt >= 0 ? baseUrl.slice(0, hashAt) : baseUrl;
    var hash = hashAt >= 0 ? baseUrl.slice(hashAt) : '';
    head = head.split('?')[0];
    return head + '?' + PARAM + '=' + enc + hash;
  }

  function buildFor(btn, baseUrl) {
    try {
      var root = scopeFor(btn);
      if (!root) return baseUrl;
      return buildUrlWithState(baseUrl, root);
    } catch (e) { return baseUrl; }
  }

  /* ---------- 적용 ---------- */
  function fire(el) {
    var doc = el_doc(el);
    var EventCtor = (doc && doc.defaultView && doc.defaultView.Event) || (typeof Event === 'function' ? Event : null);
    var names = ['input', 'change'];
    for (var n = 0; n < names.length; n++) {
      try {
        var ev;
        if (EventCtor) ev = new EventCtor(names[n], { bubbles: true });
        else if (doc && doc.createEvent) { ev = doc.createEvent('Event'); ev.initEvent(names[n], true, true); }
        if (ev && el.dispatchEvent) el.dispatchEvent(ev);
      } catch (e) { /* 무시 */ }
    }
  }

  function applyPairs(root, pairs) {
    var applied = 0;
    if (!root || !pairs || !pairs.length) return applied;
    var prefix = idPrefix(root);
    var i, k, v;

    /* 1) 토글 버튼 먼저 — 토글이 입력 기본값·표시를 바꾸는 도구가 있어서 */
    for (i = 0; i < pairs.length; i++) {
      k = pairs[i][0]; v = pairs[i][1];
      var dot = k.indexOf('.');
      if (dot <= 0) continue;
      var attr = k.slice(0, dot), val = k.slice(dot + 1);
      if (k.indexOf('#') > 0 && !/^[a-z0-9-]+$/i.test(attr)) {
        /* data-속성 + 인덱스 키는 아래 컨트롤 단계에서 처리 */
      }
      var sel = 'button[data-' + attr + ']';
      var btns = [];
      try { btns = root.querySelectorAll(sel); } catch (e) { btns = []; }
      for (var b = 0; b < btns.length; b++) {
        if (String(btns[b].getAttribute('data-' + attr)) !== val) continue;
        var wantOn = (v !== '0');
        if (toggleState(btns[b]) !== wantOn && btns[b].click) { try { btns[b].click(); applied++; } catch (e2) { /* 무시 */ } }
        break;
      }
    }

    /* 2) 입력 컨트롤 */
    for (i = 0; i < pairs.length; i++) {
      k = pairs[i][0]; v = pairs[i][1];
      /* 토글 키(버튼 속성)는 이미 처리 — 같은 attribute를 가진 input(체크박스 등)도 있으므로 둘 다 시도 */
      var el = findControlByKey(root, k, prefix);
      if (!el) continue;
      var tag = String(el.tagName || '').toLowerCase();
      if (tag !== 'input' && tag !== 'select' && tag !== 'textarea') continue;
      var type = String(el.type || '').toLowerCase();
      if (tag === 'input' && (type === 'checkbox' || type === 'radio')) {
        var want = (v === '1' || v === 'true' || v === 'on');
        if (!!el.checked === want) continue;
        el.checked = want;
        fire(el); applied++;
      } else if (tag === 'select') {
        var found = false;
        for (var o = 0; o < (el.options || []).length; o++) if (String(el.options[o].value) === String(v)) { found = true; break; }
        if (!found) continue;
        if (String(el.value) === String(v)) continue;
        el.value = String(v);
        fire(el); applied++;
      } else {
        if (type === 'number' && (String(v).trim() === '' || !isFinite(Number(v)))) continue;
        if (String(el.value) === String(v)) continue;
        el.value = String(v);
        fire(el); applied++;
      }
    }
    return applied;
  }

  /* ---------- 안내 토스트 ---------- */
  function showNote(msg) {
    if (typeof document === 'undefined' || !document.body || !document.createElement) return;
    var el = document.getElementById ? document.getElementById('urlstate-note') : null;
    if (!el) {
      el = document.createElement('div');
      el.id = 'urlstate-note';
      el.className = 'urlstate-note';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = 'urlstate-note is-on';
    if (typeof g.setTimeout === 'function') {
      g.setTimeout(function () { if (el) el.className = 'urlstate-note'; }, 4000);
    }
  }

  function readParam(search) {
    var s = String(search || '');
    var m = /[?&]s=([^&#]*)/.exec(s);
    return m ? unescapePlus(m[1]) : '';
  }
  function unescapePlus(v) {
    var raw = String(v || '').replace(/\+/g, '%2B');
    try { return decodeURIComponent(raw); } catch (e) { return raw; }
  }

  /* ---------- 초기화 ---------- */
  var initialized = false;

  function applyFromLocation() {
    if (typeof document === 'undefined' || !g.location) return 0;
    var raw = readParam(g.location.search);
    if (!raw) return 0;
    var pairs = decodeState(raw);
    if (!pairs || !pairs.length) return 0;
    var root = sectionFromHash(document) || (document.querySelector ? document.querySelector('main') : null) || document.body;

    function run() {
      var n = applyPairs(root, pairs);
      if (n > 0) showNote('공유 링크의 입력값 ' + n + '개를 불러왔습니다.');
      return n;
    }

    /* 지연 로딩 페이지(travel.html): 해시 섹션의 도구 스크립트가 끝난 뒤 적용 */
    var secId = root && root.id ? root.id : '';
    if (secId && g.TravelLazy && typeof g.TravelLazy.whenReady === 'function') {
      g.TravelLazy.whenReady(secId, function () {
        if (typeof g.setTimeout === 'function') g.setTimeout(run, 0); else run();
      });
      return -1;
    }
    return run();
  }

  function init() {
    if (initialized) return;
    initialized = true;
    snapshotAll();
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('input', onTouchedEvent, true);
      document.addEventListener('change', onTouchedEvent, true);
      document.addEventListener('click', onTouchedEvent, true);
    }
    applyFromLocation();
  }

  g.AirPickUrlState = {
    PARAM: PARAM,
    VERSION: VERSION,
    encodePairs: encodePairs,
    decodeState: decodeState,
    escVal: escVal,
    unescVal: unescVal,
    capture: capture,
    buildUrlWithState: buildUrlWithState,
    buildFor: buildFor,
    applyPairs: applyPairs,
    applyFromLocation: applyFromLocation,
    readParam: readParam,
    idPrefix: idPrefix,
    init: init,
    snapshotToggleDefaults: snapshotToggleDefaults,
    snapshotSection: snapshotSection,
    markTouched: markTouched,
    touchedIds: touchedIds, touchedData: touchedData, touchedToggles: touchedToggles,
    toggleKey: toggleKey
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
