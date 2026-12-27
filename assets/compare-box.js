/* =========================================================
   에어픽(AirPick) — 비교함 (결과 저장 · 나란히 비교)
   ---------------------------------------------------------
   순수 클라이언트(localStorage)만 사용합니다. 외부 전송 0.
     · 키: airpick_saved_results_v1 (최대 20건, 오래된 것부터 자동 정리)
     · 저장 버튼: 기존 액션 줄의 [data-compare-save="<prefix>"] (비교함에 저장)
       데이터는 같은 페이지의 결과 공유 카드(AirPickShareCard.resolveData)에서
       뽑은 스냅샷을 그대로 씁니다 — 도구명·판정 배지·요약 결과·세부 3~6항목.
     · 화면: 오른쪽 아래 '비교함 N' 칩 → 아래에서 올라오는 드로어.
       같은 도구의 저장 결과 2~3개를 A·B·C로 골라 나란히 비교표 · 개별 삭제 ·
       전체 비우기 · 다시 열기(도구 페이지 링크). 저장된 결과가 없으면 칩·드로어
       모두 없음(높이 0).
     · 프라이빗 모드 등 localStorage를 못 쓰면 메모리에만 임시 보관하고 그 사실을
       드로어 안에 알립니다.
   ========================================================= */
(function (global) {
  'use strict';

  var KEY = 'airpick_saved_results_v1';
  var MAX = 20;
  var MAX_COLS = 3;
  var TAGS = ['A', 'B', 'C'];
  var memory = [];
  var memOnly = false;
  var storageOverride = null;

  function str(v) { return v === null || v === undefined ? '' : String(v); }
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function isArray(v) { return Object.prototype.toString.call(v) === '[object Array]'; }
  function clean(v) { return str(v).replace(/\s+/g, ' ').trim(); }

  /* ---------- 저장소 ---------- */
  function storage() {
    if (storageOverride) return storageOverride;
    try {
      var s = global.localStorage;
      if (!s) return null;
      var probe = '__ap_cmp_probe__';
      s.setItem(probe, '1');
      s.removeItem(probe);
      return s;
    } catch (e) {
      return null;
    }
  }

  /* 저장된 링크는 https/http 또는 사이트 안 상대 경로만 허용 (javascript: 등 차단) */
  function safeUrl(u) {
    var s = str(u).trim();
    if (!s) return '';
    if (/^https?:\/\/[^\s]+$/i.test(s)) return s;
    if (/^[a-z0-9][a-z0-9\-\/\.]*\.html(#[a-zA-Z0-9_\-]+)?(\?[^\s]*)?$/i.test(s)) return s;
    if (/^[a-z0-9][a-z0-9\-\/\.]*(#[a-zA-Z0-9_\-]+)?$/i.test(s) && s.indexOf(':') < 0) return s;
    return '';
  }

  var seq = 0;
  function genId(page) {
    seq += 1;
    return str(page).replace(/\.html$/i, '').replace(/[^a-z0-9\-]/gi, '').toLowerCase() + '-' +
      Date.now().toString(36) + '-' + seq.toString(36) + Math.floor(Math.random() * 1296).toString(36);
  }

  function nowISO() {
    try {
      var d = new Date();
      return typeof d.toISOString === 'function' ? d.toISOString() : String(d.getTime());
    } catch (e) {
      return '';
    }
  }

  function sanitize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var page = str(raw.page).replace(/[^a-z0-9\-]/gi, '').slice(0, 30);
    var title = clean(raw.title).slice(0, 90);
    if (!page || !title) return null;
    var tone = str(raw.tone).toLowerCase();
    if (tone !== 'ok' && tone !== 'warn' && tone !== 'need' && tone !== 'info') tone = 'info';
    var rows = [];
    if (isArray(raw.rows)) {
      for (var i = 0; i < raw.rows.length && rows.length < 6; i++) {
        var r = raw.rows[i] || {};
        var label = clean(r.label).slice(0, 46);
        var value = clean(r.value).slice(0, 110);
        if (!label && !value) continue;
        var pos = typeof r.pos === 'number' && r.pos >= 0 && r.pos < 6 ? Math.floor(r.pos) : -1;
        rows.push({ label: label, value: value, pos: pos });
      }
    }
    var date = clean(raw.date).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = '';
    return {
      id: str(raw.id).slice(0, 80) || genId(page),
      page: page,
      title: title,
      url: safeUrl(raw.url),
      savedAt: str(raw.savedAt).slice(0, 40),
      date: date,
      tone: tone,
      badge: clean(raw.badge).slice(0, 70),
      headline: clean(raw.headline).slice(0, 160),
      rows: rows
    };
  }

  function read() {
    var s = storage();
    if (!s) { memOnly = true; return memory.slice(); }
    memOnly = false;
    var txt = null;
    try { txt = s.getItem(KEY); } catch (e) { memOnly = true; return memory.slice(); }
    if (!txt) return [];
    var arr = null;
    try { arr = JSON.parse(txt); } catch (e2) { return []; }
    if (!isArray(arr)) return [];
    var out = [];
    for (var i = 0; i < arr.length && out.length < MAX; i++) {
      var item = sanitize(arr[i]);
      if (item) out.push(item);
    }
    return out;
  }

  function write(list) {
    var out = [];
    if (isArray(list)) {
      for (var i = 0; i < list.length && out.length < MAX; i++) {
        var it = sanitize(list[i]);
        if (it) out.push(it);
      }
    }
    memory = out.slice();
    var s = storage();
    if (!s) { memOnly = true; return memory.slice(); }
    try {
      s.setItem(KEY, JSON.stringify(out));
      memOnly = false;
    } catch (e) {
      memOnly = true;
    }
    return memory.slice();
  }

  function find(list, id) {
    if (!id || !isArray(list)) return null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ---------- 세부 항목 줄 → {label, value} ---------- */
  /* 공유 카드 데이터(provider 5종)의 줄은 '라벨 · 값' 형태가 아닌 경우가 있어
     도구별로 앞머리 라벨을 정확히 떼어 냅니다. 비교표에서 두 결과의 같은 항목이
     같은 줄에 나란히 오게 하기 위해서입니다. */
  var PREFIX_LABELS = {
    pv: ['여권 만료', '귀국일 기준 잔여', '필요 최소 만료일', '규정 대비', '6개월 권장 기준', '여행 일정'],
    bcs: ['적용 한도', '내 손해액', '예상 배상액', '한도 초과분', '한도 여유', '통지 기한'],
    lp: ['최대 연속 여행일', '출국 추천일', '연차 사용일', '예약 골든타임', '출국까지']
  };

  function splitLine(prefix, line, idx) {
    var s = clean(line);
    if (!s) return null;
    var labels = PREFIX_LABELS[prefix];
    if (labels) {
      for (var i = 0; i < labels.length; i++) {
        var lb = labels[i];
        if (s === lb) return { label: lb, value: '', pos: -1 };
        if (s.indexOf(lb + ' ') === 0) {
          return { label: lb, value: clean(s.slice(lb.length)), pos: -1 };
        }
      }
      if (prefix === 'bcs') return { label: '적용 구간', value: s, pos: -1 };
    }
    var k = s.indexOf(' · ');
    if (k > 0 && k <= 24) {
      return { label: clean(s.slice(0, k)), value: clean(s.slice(k + 3)), pos: -1 };
    }
    return { label: '', value: s, pos: idx };
  }

  function rowsFromLines(prefix, lines) {
    var rows = [];
    if (!isArray(lines)) return rows;
    for (var i = 0; i < lines.length && rows.length < 6; i++) {
      var row = splitLine(prefix, lines[i], i);
      if (row && (row.label || row.value)) rows.push(row);
    }
    return rows;
  }

  /* ---------- 다시 열기 링크 ---------- */
  function reopenUrl(btn, doc) {
    var d = doc || global.document;
    var loc = global.location || {};
    var file = String(loc.pathname || '').split('/').pop() || 'index.html';
    if (!/\.html$/i.test(file)) file = 'index.html';
    var url = file;
    if (file === 'travel.html') {
      var sec = null;
      try {
        var n = btn;
        while (n && n !== d) {
          if (n.tagName && String(n.tagName).toLowerCase() === 'section' && n.id) { sec = n; break; }
          n = n.parentNode;
        }
      } catch (e) { sec = null; }
      url = sec && sec.id ? ('travel.html#' + sec.id) : 'travel.html';
    }
    /* 22차: 다시 열 때도 같은 입력값으로 — 공유·QR 링크와 같은 ?s= 상태를 붙입니다. */
    if (global.AirPickUrlState && typeof global.AirPickUrlState.buildFor === 'function') {
      try { url = global.AirPickUrlState.buildFor(btn, url); } catch (e) { /* 무시 */ }
    }
    return url;
  }

  /* ---------- 스냅샷 만들기 (결과 공유 카드 데이터 재사용) ---------- */
  function snapshotFromData(prefix, data, url) {
    if (!data || typeof data !== 'object') return null;
    var title = clean(data.tool) || '에어픽 여행 도구';
    var badge = clean(data.badge);
    var headline = clean(data.headline);
    var rows = rowsFromLines(prefix, data.lines);
    if (!badge && !headline && !rows.length) return null;
    return sanitize({
      id: genId(prefix),
      page: prefix,
      title: title,
      url: url || '',
      savedAt: nowISO(),
      date: data.date || '',
      tone: data.tone || 'info',
      badge: badge,
      headline: headline || badge || title,
      rows: rows
    });
  }

  function snapshotFor(prefix, btn) {
    var card = global.AirPickShareCard;
    if (!card || typeof card.resolveData !== 'function') return null;
    var data = null;
    try { data = card.resolveData(prefix, btn); } catch (e) { data = null; }
    if (!data) return null;
    return snapshotFromData(prefix, data, reopenUrl(btn));
  }

  /* ---------- 목록 조작 ---------- */
  function signature(item) {
    var it = sanitize(item);
    if (!it) return '';
    var parts = [it.page, it.badge, it.headline];
    for (var i = 0; i < it.rows.length; i++) parts.push(it.rows[i].label + '=' + it.rows[i].value);
    return parts.join('|');
  }

  function add(item) {
    var it = sanitize(item);
    if (!it) return { ok: false, reason: 'invalid', list: read() };
    var sig = signature(it);
    var list = read();
    var updated = false;
    for (var i = 0; i < list.length; i++) {
      if (signature(list[i]) === sig) {
        it.id = list[i].id;
        it.savedAt = nowISO();
        list.splice(i, 1);
        updated = true;
        break;
      }
    }
    list.unshift(it);
    var dropped = 0;
    if (list.length > MAX) { dropped = list.length - MAX; list = list.slice(0, MAX); }
    var out = write(list);
    return { ok: true, item: it, updated: updated, dropped: dropped, list: out };
  }

  function remove(id) {
    var list = read();
    var next = [];
    for (var i = 0; i < list.length; i++) if (list[i].id !== id) next.push(list[i]);
    return write(next);
  }

  function clear() { return write([]); }

  /* ---------- 비교표 ---------- */
  function buildCompare(items) {
    var arr = (isArray(items) ? items : []).filter(Boolean).slice(0, MAX_COLS);
    if (arr.length < 2) return null;
    var page = arr[0].page;
    for (var p = 1; p < arr.length; p++) if (arr[p].page !== page) return null;
    var cols = [];
    for (var c = 0; c < arr.length; c++) {
      var it = arr[c];
      cols.push({
        id: it.id, tag: TAGS[c] || String(c + 1), title: it.title,
        badge: it.badge || '—', tone: it.tone || 'info',
        headline: it.headline || '—', date: it.date || '', savedAt: it.savedAt || ''
      });
    }
    var rows = [];
    rows.push({ key: 'badge', label: '판정', kind: 'badge', vals: cols.map(function (x) { return x.badge; }), tones: cols.map(function (x) { return x.tone; }) });
    rows.push({ key: 'headline', label: '핵심 결과', kind: 'hero', vals: cols.map(function (x) { return x.headline; }) });

    var seen = {}, order = [];
    var i, j, r;
    for (i = 0; i < arr.length; i++) {
      var rs = arr[i].rows || [];
      for (j = 0; j < rs.length; j++) {
        r = rs[j];
        if (!r.label) continue;
        if (!hasOwn(seen, r.label)) { seen[r.label] = 1; order.push(r.label); }
      }
    }
    function valLabeled(item, label) {
      var list = item.rows || [];
      for (var k = 0; k < list.length; k++) if (list[k].label === label) return list[k].value || '—';
      return '—';
    }
    for (i = 0; i < order.length; i++) {
      rows.push({ key: 'l' + i, label: order[i], kind: 'text', vals: cols.map(function (_x, idx) { return valLabeled(arr[idx], order[i]); }) });
    }

    /* 라벨 없는 줄은 순서(pos)대로 나란히 */
    var maxPos = -1;
    for (i = 0; i < arr.length; i++) {
      var rows2 = arr[i].rows || [];
      for (j = 0; j < rows2.length; j++) {
        if (!rows2[j].label && rows2[j].pos > maxPos) maxPos = rows2[j].pos;
      }
    }
    function valPos(item, pos) {
      var list = item.rows || [];
      for (var k = 0; k < list.length; k++) if (!list[k].label && list[k].pos === pos) return list[k].value || '—';
      return '—';
    }
    for (var pos = 0; pos <= maxPos && pos < 6; pos++) {
      rows.push({ key: 'p' + pos, label: '세부 ' + (pos + 1), kind: 'text', vals: cols.map(function (_x, idx) { return valPos(arr[idx], pos); }) });
    }

    rows.push({ key: 'date', label: '기준일', kind: 'text', vals: cols.map(function (x) { return x.date || '—'; }) });
    return { cols: cols, rows: rows, page: page, title: arr[0].title };
  }

  /** 저장 목록에서 기본 비교 묶음 고르기: 현재 도구(2건 이상) → 가장 최근 도구 묶음 */
  function defaultPick(list, prefix) {
    if (!isArray(list) || !list.length) return [];
    function top(filterPage) {
      var ids = [];
      for (var i = 0; i < list.length && ids.length < MAX_COLS; i++) {
        if (!filterPage || list[i].page === filterPage) ids.push(list[i].id);
      }
      return ids;
    }
    if (prefix) {
      var mine = top(prefix);
      if (mine.length >= 2) return mine;
    }
    var pages = [];
    for (var i = 0; i < list.length; i++) if (pages.indexOf(list[i].page) < 0) pages.push(list[i].page);
    for (var p = 0; p < pages.length; p++) {
      var t = top(pages[p]);
      if (t.length >= 2) return t;
    }
    return [];
  }

  /** 비교 대상 토글: 같은 도구만 함께 고릅니다. 최대 3개. */
  function togglePick(picked, list, id) {
    var cur = isArray(picked) ? picked.slice() : [];
    var item = find(list, id);
    var note = '';
    if (!item) return { picked: cur, note: note };
    var at = cur.indexOf(id);
    if (at >= 0) { cur.splice(at, 1); return { picked: cur, note: note }; }
    if (cur.length && find(list, cur[0]) && find(list, cur[0]).page !== item.page) {
      cur = [];
      note = '다른 도구의 결과는 함께 비교할 수 없어 선택을 새로 시작했습니다.';
    }
    if (cur.length >= MAX_COLS) {
      note = '나란히 비교는 최대 3개까지 고를 수 있습니다. 하나를 빼고 다시 골라 주세요.';
      return { picked: cur, note: note };
    }
    cur.push(id);
    return { picked: cur, note: note };
  }

  /* ---------- 표시 도우미 ---------- */
  function two(n) { return (n < 10 ? '0' : '') + n; }

  function fmtSaved(item) {
    var s = str(item && item.savedAt);
    var d = s ? new Date(s) : null;
    if (d && !isNaN(d.getTime && d.getTime())) {
      return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + ' 저장';
    }
    return '저장됨';
  }

  var state = { picked: [], open: false, confirmClear: false, confirmTimer: null };
  var refs = {};

  function doc() { return global.document; }

  function say(msg, bad) {
    if (global.AirPickShareCard && typeof global.AirPickShareCard.toast === 'function') {
      try { global.AirPickShareCard.toast(msg, bad); return; } catch (e) { /* 무시 */ }
    }
    setNote(msg);
  }

  function make(tag, cls, text) {
    var d = doc();
    var n = d.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function currentPrefix() {
    var d = doc();
    if (!d || typeof d.querySelectorAll !== 'function') return '';
    var btns = d.querySelectorAll('[data-compare-save]');
    if (btns && btns.length === 1 && btns[0].getAttribute) return btns[0].getAttribute('data-compare-save') || '';
    return '';
  }

  /* ---------- '비교함에 저장' ---------- */
  function onSave(btn) {
    if (!btn || !btn.getAttribute) return { ok: false, reason: 'button' };
    var prefix = btn.getAttribute('data-compare-save') || '';
    if (!prefix) return { ok: false, reason: 'prefix' };
    var snap = snapshotFor(prefix, btn);
    if (!snap) {
      var msg = '결과를 먼저 계산한 뒤 비교함에 저장할 수 있습니다.';
      var st = doc() && doc().getElementById ? doc().getElementById(prefix + '-copy-status') : null;
      if (st) st.textContent = msg;
      say(msg, true);
      return { ok: false, reason: 'empty' };
    }
    var res = add(snap);
    if (!res.ok) {
      say('비교함에 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.', true);
      return res;
    }
    state.picked = [];
    refreshChip();
    if (state.open) renderDrawer();
    var n = res.list.length;
    if (res.updated) say('같은 결과가 이미 있어 최신으로 갱신했습니다 · 비교함 ' + n + '개', false);
    else if (res.dropped) say('비교함에 저장했습니다 · ' + n + '개 (가장 오래된 ' + res.dropped + '건 정리)');
    else say('비교함에 저장했습니다 · ' + n + '개 (오른쪽 아래 비교함)');
    return res;
  }

  /* ---------- 고정 칩 ---------- */
  function refreshChip() {
    var d = doc();
    if (!d || !d.body || typeof d.getElementById !== 'function') return;
    var list = read();
    var chip = d.getElementById('compare-chip');
    if (!list.length) {
      if (chip && chip.parentNode && typeof chip.parentNode.removeChild === 'function') chip.parentNode.removeChild(chip);
      if (state.open) closeDrawer();
      return;
    }
    if (!chip) {
      chip = make('button', 'cmp-chip', '');
      chip.type = 'button';
      chip.id = 'compare-chip';
      chip.setAttribute('aria-haspopup', 'dialog');
      chip.setAttribute('aria-controls', 'compare-drawer');
      if (typeof chip.addEventListener === 'function') chip.addEventListener('click', openDrawer);
      d.body.appendChild(chip);
    }
    chip.textContent = '비교함 ' + list.length;
    /* 27차: 화면 읽기 프로그램·호버 안내 — 겉글자는 '비교함 N' 그대로 두고 이름만 풀어 씁니다. */
    chip.setAttribute('aria-label', '비교함 ' + list.length + '개 열기 — 저장한 결과 나란히 비교');
    chip.setAttribute('title', '비교함 ' + list.length + '개 — 저장한 결과 나란히 비교');
    chip.setAttribute('aria-expanded', state.open ? 'true' : 'false');
  }

  /* ---------- 드로어 ---------- */
  function ensureDrawer() {
    var d = doc();
    if (refs.overlay && refs.overlay.parentNode) return;
    var overlay = make('div', 'cmp-overlay');
    overlay.id = 'compare-overlay';
    overlay.hidden = true;
    if (typeof overlay.addEventListener === 'function') overlay.addEventListener('click', closeDrawer);

    var drawer = make('div', 'cmp-drawer');
    drawer.id = 'compare-drawer';
    drawer.hidden = true;
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-labelledby', 'compare-title');
    drawer.addEventListener('click', function (ev) { if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation(); });
    overlay.appendChild(drawer);

    var head = make('div', 'cmp-drawer__head');
    var h = make('h2', 'cmp-drawer__title', '비교함');
    h.id = 'compare-title';
    var sub = make('p', 'cmp-drawer__sub', '저장한 결과는 이 기기의 브라우저에만 보관됩니다(최대 20건 · 외부 전송 없음).');
    var close = make('button', 'cmp-drawer__close', '닫기');
    close.type = 'button';
    close.setAttribute('aria-label', '비교함 닫기');
    close.addEventListener('click', closeDrawer);
    head.appendChild(h);
    head.appendChild(sub);
    head.appendChild(close);

    var note = make('p', 'cmp-note', '');
    note.id = 'compare-note';
    note.setAttribute('role', 'status');
    note.setAttribute('aria-live', 'polite');
    note.hidden = true;

    var cmp = make('div', 'cmp-result');
    cmp.id = 'compare-result';

    var listBox = make('div', 'cmp-list');
    listBox.id = 'compare-list';

    var foot = make('div', 'cmp-drawer__foot');
    var clearBtn = make('button', 'cmp-clear', '전체 비우기');
    clearBtn.type = 'button';
    clearBtn.id = 'compare-clear';
    clearBtn.addEventListener('click', onClearClick);
    foot.appendChild(clearBtn);

    drawer.appendChild(head);
    drawer.appendChild(note);
    drawer.appendChild(cmp);
    drawer.appendChild(listBox);
    drawer.appendChild(foot);
    d.body.appendChild(overlay);

    if (typeof d.addEventListener === 'function') {
      d.addEventListener('keydown', function (ev) {
        if (!state.open || !ev) return;
        if (ev.key === 'Escape' || ev.key === 'Esc') { closeDrawer(); return; }
        if (ev.key === 'Tab') trapTab(ev, refs.drawer);
      });
    }

    refs = { overlay: overlay, drawer: drawer, note: note, cmp: cmp, listBox: listBox, clearBtn: clearBtn, closeBtn: close };
  }

  /* 키보드 접근성: 비교함 드로어 안에서 Tab 포커스가 빠져나가지 않도록 순환시킵니다. */
  function focusables(root) {
    if (!root || !root.querySelectorAll) return [];
    var list = root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.hidden || el.getAttribute('hidden') !== null) continue;
      if (typeof el.getClientRects === 'function' && !el.getClientRects().length) continue;
      out.push(el);
    }
    return out;
  }

  function trapTab(event, root) {
    var list = focusables(root);
    if (!list.length) return;
    var first = list[0], last = list[list.length - 1];
    var active = doc() && doc().activeElement;
    var inside = !!(active && root.contains && root.contains(active));
    if (event.shiftKey) {
      if (!inside || active === first) { if (event.preventDefault) event.preventDefault(); try { last.focus(); } catch (e) {} }
    } else if (!inside || active === last) {
      if (event.preventDefault) event.preventDefault(); try { first.focus(); } catch (e) {}
    }
  }

  function setNote(msg) {
    if (!refs.note) return;
    if (!msg) { refs.note.hidden = true; refs.note.textContent = ''; return; }
    refs.note.hidden = false;
    refs.note.textContent = msg;
  }

  function openDrawer() {
    var list = read();
    if (!list.length) {
      say('저장된 결과가 아직 없습니다. 결과 줄의 ‘비교함에 저장’을 눌러 보세요.');
      return false;
    }
    ensureDrawer();
    var picked = state.picked.filter(function (id) { return !!find(list, id); });
    if (picked.length < 2) picked = defaultPick(list, currentPrefix());
    state.picked = picked.slice(0, MAX_COLS);
    state.open = true;
    state.confirmClear = false;
    refs.overlay.hidden = false;
    refs.drawer.hidden = false;
    if (doc().body && doc().body.classList) doc().body.classList.add('cmp-open');
    var chipOpen = doc().getElementById('compare-chip');
    if (chipOpen && chipOpen.setAttribute) chipOpen.setAttribute('aria-expanded', 'true');
    setNote('');
    renderDrawer();
    try { refs.closeBtn.focus(); } catch (e) { /* 무시 */ }
    return true;
  }

  function closeDrawer() {
    if (!refs.overlay) { state.open = false; return; }
    refs.overlay.hidden = true;
    refs.drawer.hidden = true;
    state.open = false;
    state.confirmClear = false;
    if (refs.clearBtn) { refs.clearBtn.textContent = '전체 비우기'; if (refs.clearBtn.classList) refs.clearBtn.classList.remove('is-confirm'); }
    if (doc().body && doc().body.classList) doc().body.classList.remove('cmp-open');
    var chip = doc().getElementById('compare-chip');
    if (chip && chip.setAttribute) chip.setAttribute('aria-expanded', 'false');
    if (chip && typeof chip.focus === 'function') { try { chip.focus(); } catch (e2) { /* 무시 */ } }
  }

  function onPick(id) {
    var list = read();
    var res = togglePick(state.picked, list, id);
    state.picked = res.picked;
    setNote(res.note);
    renderDrawer();
  }

  function onDelete(id) {
    remove(id);
    state.picked = state.picked.filter(function (x) { return x !== id; });
    var list = read();
    refreshChip();
    if (!list.length) { closeDrawer(); say('비교함을 비웠습니다.'); return; }
    if (state.picked.length < 2) {
      var pick = defaultPick(list, currentPrefix());
      for (var i = 0; i < pick.length && state.picked.length < MAX_COLS; i++) {
        if (state.picked.indexOf(pick[i]) < 0) state.picked.push(pick[i]);
      }
    }
    renderDrawer();
    setNote('비교함에서 삭제했습니다.');
  }

  function onClearClick() {
    if (!state.confirmClear) {
      state.confirmClear = true;
      refs.clearBtn.textContent = '한 번 더 누르면 전체 삭제';
      if (refs.clearBtn.classList) refs.clearBtn.classList.add('is-confirm');
      if (state.confirmTimer) clearTimeout(state.confirmTimer);
      state.confirmTimer = setTimeout(function () {
        state.confirmClear = false;
        if (refs.clearBtn) {
          refs.clearBtn.textContent = '전체 비우기';
          if (refs.clearBtn.classList) refs.clearBtn.classList.remove('is-confirm');
        }
      }, 3500);
      return;
    }
    if (state.confirmTimer) clearTimeout(state.confirmTimer);
    state.confirmClear = false;
    clear();
    state.picked = [];
    refreshChip();
    closeDrawer();
    say('비교함을 모두 비웠습니다.');
  }

  function renderComparison(list) {
    var box = refs.cmp;
    while (box.firstChild) box.removeChild(box.firstChild);
    var picked = state.picked.map(function (id) { return find(list, id); }).filter(Boolean);
    if (picked.length < 2) {
      var hint = make('p', 'cmp-hint', list.length === 1
        ? '같은 도구에서 조건을 바꿔 한 번 더 저장하면 나란히 비교표가 나타납니다.'
        : '아래 목록에서 같은 도구의 결과 2~3개를 골라 나란히 비교표로 보여 드립니다.');
      box.appendChild(hint);
      return false;
    }
    var table = buildCompare(picked);
    if (!table) {
      box.appendChild(make('p', 'cmp-hint', '같은 도구의 결과만 나란히 비교할 수 있습니다.'));
      return false;
    }
    var title = make('h3', 'cmp-result__title', table.cols.length === 2 ? 'A vs B 나란히 비교' : 'A vs B vs C 나란히 비교');
    var tool = make('p', 'cmp-result__tool', table.title);
    box.appendChild(title);
    box.appendChild(tool);

    var wrap = make('div', 'cmp-table-wrap');
    var el = make('table', 'cmp-table');
    el.id = 'compare-table';
    var thead = make('thead');
    var trh = make('tr');
    var th0 = make('th', '', '항목');
    th0.setAttribute('scope', 'col');
    trh.appendChild(th0);
    for (var c = 0; c < table.cols.length; c++) {
      var col = table.cols[c];
      var th = make('th', '', '');
      th.setAttribute('scope', 'col');
      var badge = make('span', 'cmp-tag cmp-tag--' + col.tag.toLowerCase(), col.tag);
      th.appendChild(badge);
      th.appendChild(make('span', 'cmp-th-date', fmtSaved(col)));
      trh.appendChild(th);
    }
    thead.appendChild(trh);
    el.appendChild(thead);

    var tbody = make('tbody');
    for (var i = 0; i < table.rows.length; i++) {
      var row = table.rows[i];
      var tr = make('tr', row.kind === 'hero' ? 'is-hero' : '');
      var th = make('th', 'cmp-row-label', row.label);
      th.setAttribute('scope', 'row');
      tr.appendChild(th);
      var allSame = true;
      for (var j = 0; j < row.vals.length; j++) if (row.vals[j] !== row.vals[0]) allSame = false;
      for (var k = 0; k < row.vals.length; k++) {
        var td = make('td', 'cmp-cell cmp-cell--' + (TAGS[k] || '').toLowerCase(), row.vals[k]);
        if (row.kind === 'hero') td.className += ' is-hero';
        if (row.kind === 'badge') td.className += ' is-badge cmp-tone--' + (row.tones[k] || 'info');
        if (!allSame && row.kind !== 'badge') td.className += ' is-diff';
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    el.appendChild(tbody);
    wrap.appendChild(el);
    box.appendChild(wrap);
    return true;
  }

  function renderList(list) {
    var box = refs.listBox;
    while (box.firstChild) box.removeChild(box.firstChild);
    box.appendChild(make('p', 'cmp-list__count', '저장된 결과 ' + list.length + '개 · 비교할 결과를 2~3개 골라 보세요.'));

    for (var i = 0; i < list.length; i++) {
      (function (item) {
        var row = make('div', 'cmp-item');
        row.setAttribute('data-id', item.id);
        row.setAttribute('data-page', item.page);
        var at = state.picked.indexOf(item.id);
        if (at >= 0) row.className += ' is-picked is-' + (TAGS[at] || '').toLowerCase();

        var main = make('div', 'cmp-item__main');
        var top = make('div', 'cmp-item__top');
        top.appendChild(make('span', 'cmp-item__title', item.title));
        top.appendChild(make('span', 'cmp-item__date', fmtSaved(item)));
        main.appendChild(top);
        if (item.badge) {
          var b = make('span', 'cmp-badge cmp-tone--' + item.tone, item.badge);
          main.appendChild(b);
        }
        main.appendChild(make('strong', 'cmp-item__value', item.headline || '—'));

        var acts = make('div', 'cmp-item__actions');
        for (var s = 0; s < MAX_COLS; s++) {
          var tag = TAGS[s];
          var pick = make('button', 'cmp-pick cmp-pick--' + tag.toLowerCase(), tag);
          pick.type = 'button';
          pick.setAttribute('data-pick', tag);
          pick.setAttribute('aria-pressed', at === s ? 'true' : 'false');
          pick.setAttribute('aria-label', tag + '로 선택: ' + item.title + ' ' + (item.headline || ''));
          pick.addEventListener('click', (function (id) { return function () { onPick(id); }; })(item.id));
          acts.appendChild(pick);
        }

        if (item.url) {
          var a = make('a', 'cmp-open-link', '다시 열기');
          a.setAttribute('href', item.url);
          a.setAttribute('aria-label', '도구 다시 열기: ' + item.title);
          acts.appendChild(a);
        }

        var del = make('button', 'cmp-del', '삭제');
        del.type = 'button';
        del.setAttribute('data-del', item.id);
        del.setAttribute('aria-label', '삭제: ' + item.title + ' ' + fmtSaved(item));
        del.addEventListener('click', (function (id) { return function () { onDelete(id); }; })(item.id));
        acts.appendChild(del);

        row.appendChild(main);
        row.appendChild(acts);
        box.appendChild(row);
      })(list[i]);
    }
  }

  function renderDrawer() {
    if (!refs.overlay) return;
    var list = read();
    renderComparison(list);
    renderList(list);
    if (memOnly) setNote('이 브라우저에서는 저장이 유지되지 않습니다(프라이빗 모드). 창을 닫으면 비교함이 비워집니다.');
  }

  /* ---------- 초기화 ---------- */
  var bound = false;
  function bind() {
    var d = doc();
    if (!d || !d.body) return false;
    if (!bound && typeof d.addEventListener === 'function') {
      bound = true;
      d.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== d && !(t.getAttribute && t.getAttribute('data-compare-save'))) t = t.parentNode;
        if (!t || t === d || !t.getAttribute) return;
        if (typeof event.preventDefault === 'function') event.preventDefault();
        onSave(t);
      });
    }
    refreshChip();
    return true;
  }

  global.AirPickCompare = {
    KEY: KEY,
    MAX: MAX,
    MAX_COLS: MAX_COLS,
    TAGS: TAGS,
    PREFIX_LABELS: PREFIX_LABELS,
    read: read,
    write: write,
    add: add,
    remove: remove,
    clear: clear,
    find: find,
    safeUrl: safeUrl,
    sanitize: sanitize,
    splitLine: splitLine,
    rowsFromLines: rowsFromLines,
    snapshotFromData: snapshotFromData,
    snapshotFor: snapshotFor,
    signature: signature,
    buildCompare: buildCompare,
    defaultPick: defaultPick,
    togglePick: togglePick,
    onSave: onSave,
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    focusables: focusables,
    trapTab: trapTab,
    refreshChip: refreshChip,
    bind: bind,
    setStorage: function (s) { storageOverride = s || null; return storageOverride; },
    isMemoryOnly: function () { return memOnly; },
    _state: state
  };

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('storage', function () {
      refreshChip();
      if (state.open) renderDrawer();
    });
  }
  if (global.document) {
    if (typeof global.document.addEventListener === 'function' && global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', bind);
    } else if (typeof global.document.querySelectorAll === 'function') {
      bind();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
