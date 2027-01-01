/* =========================================================================
   이륙보드 — 재방문 기능: 최근 본 여행 도구 · 즐겨찾기
   -------------------------------------------------------------------------
   · 로그인 없이 이 브라우저(localStorage airpick.retention.v1)에만 저장합니다.
       { recent: [도구 id ...], favs: [도구 id ...] }
     recent 는 최근 쓴 것이 앞(최대 6개), favs 는 최근에 저장한 것이 앞입니다.
   · 전용 페이지(48종)
       - 페이지를 열면 그 도구를 recent 에 기록합니다.
       - 히어로의 .fav-toggle[data-fav-tool] 버튼으로 즐겨찾기(저장)를 켜고 끕니다.
   · travel.html
       - 도구 섹션 안에서 입력·변경·클릭하거나 해시로 이동하면 그 섹션을 recent 에 기록합니다.
   · index.html · travel.html · 전용 페이지 34종 (27차)
       - #retention-strip 이 비어 있지 않으면 '최근 · 즐겨찾기' 한 줄 스트립을 그립니다.
         전용 페이지에서는 지금 보고 있는 도구를 '최근' 칩에서 빼고(이미 그 화면이라), 다른 최근 도구나
         즐겨찾기가 있을 때만 <head> 스크립트가 has-airpick-history 를 먼저 붙여 보여 줍니다(CLS 0).
         즐겨찾기는 앞의 12개까지 보여 주고, 칩 옆 ×(data-fav-remove)로 개별 해제합니다.
         스트립 표시 여부(html.has-airpick-history)는 <head> 인라인 스크립트가 첫 페인트 전에
         정하므로 첫 방문자는 높이 0px, 재방문자도 레이아웃 이동(CLS)이 없습니다.
   · 순수 함수(CATALOG·normalizeState·pushRecent·toggleFav·visibleItems)는
     tests/retention.test.js 에서 검증합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var STORE_KEY = 'airpick.retention.v1';
  var RECENT_MAX = 6;
  var FAVS_MAX = 30;
  var FAV_STRIP_MAX = 12;
  var HTML_CLASS = 'has-airpick-history';

  /* 도구 id(섹션 id) → 스트립에 보여 줄 짧은 이름과 이동 주소.
     전용 페이지가 있는 30종은 그 페이지로, 나머지는 travel.html#섹션으로 보냅니다. */
  var CATALOG = {
    'duty-free': { name: '면세 한도 계산', href: 'travel.html#duty-free' },
    'baggage': { name: '수하물 검색', href: 'travel.html#baggage' },
    'airline-baggage': { name: '항공사 수하물 비교', href: 'travel.html#airline-baggage' },
    'checklist': { name: '출국 D-day 체크리스트', href: 'travel.html#checklist' },
    'dday-calendar': { name: '출국 D-Day 캘린더', href: 'travel.html#dday-calendar' },
    'packing': { name: '스마트 패킹', href: 'travel.html#packing' },
    'parking': { name: '공항 주차비 계산', href: 'travel.html#parking' },
    'compensation': { name: '지연·결항 보상 체크', href: 'travel.html#compensation' },
    'fx': { name: '취항지 환율 계산', href: 'travel.html#fx' },
    'travel-cards': { name: '트래블카드 환전 비교', href: 'travel.html#travel-cards' },
    'roaming-esim': { name: '로밍·eSIM 비교', href: 'travel.html#roaming-esim' },
    'destinations': { name: '취항지 시차·입국서류', href: 'travel.html#destinations' },
    'entry-docs': { name: '입국서류 체크', href: 'entry-docs.html' },
    'phrasebook': { name: '5개국어 회화', href: 'travel.html#phrasebook' },
    'local-guide': { name: '국가별 전압·어댑터', href: 'travel.html#local-guide' },
    'terminal-guide': { name: '공항 편의시설', href: 'terminal.html' },
    'insurance-check': { name: '보험·취소 체크', href: 'insurance.html' },
    'customs-quarantine': { name: '세관·검역 체크', href: 'travel.html#customs-quarantine' },
    'checkin-guide': { name: '터미널·도착 시각', href: 'checkin.html' },
    'trip-budget': { name: '여행 예산 계산', href: 'budget.html' },
    'dutyfree-taxrefund': { name: '면세·텍스리펀', href: 'dutyfree.html' },
    'jetlag-planner': { name: '시차 적응 플래너', href: 'jetlag.html' },
    'emergency-phrase': { name: '현장 대처 문구', href: 'emergency.html' },
    'transit-layover': { name: '환승·경유 판정', href: 'transit.html' },
    'airport-lounge-card': { name: '라운지 카드 손익', href: 'lounge.html' },
    'bus-routes': { name: '공항버스 노선 검색', href: 'travel.html#bus-routes' },
    'roaming-wifi-compare': { name: '로밍·eSIM 3종 비교', href: 'roaming.html' },
    'rental-idp-check': { name: '렌터카·국제운전면허', href: 'travel.html#rental-idp-check' },
    'night-bus': { name: '심야버스·철도', href: 'night-bus.html' },
    'dutyfree-compare': { name: '면세 술·담배 비교', href: 'dutyfree-compare.html' },
    'overseas-customs': { name: '직구 관세', href: 'overseas-customs.html' },
    'congestion-forecast': { name: '출국장 혼잡도', href: 'congestion.html' },
    'carryon-battery-check': { name: '기내 수하물·배터리', href: 'carryon.html' },
    'safety-medical-guide': { name: '안전·의료 대처', href: 'safety.html' },
    'dcc-card-compare': { name: 'DCC 결제 비교', href: 'dcc-compare.html' },
    'dutyfree-discount-calc': { name: '면세 실구매가', href: 'dutyfree-calc.html' },
    'flight-delay-comp': { name: '지연·결항 보상', href: 'delay-comp.html' },
    'baggage-fee-calc': { name: '초과 수하물 요금', href: 'baggage-fee.html' },
    'mileage-value-calc': { name: '마일리지 가치', href: 'mileage.html' },
    'tip-receipt-calc': { name: '팁·영수증 계산', href: 'tip-calc.html' },
    'trip-split-calc': { name: '여행 경비 정산', href: 'trip-split.html' },
    'airport-access-compare': { name: '공항 교통비 비교', href: 'airport-access.html' },
    'leave-2027': { name: '2027 연차 조합', href: 'leave-2027.html' },
    'passport-validity': { name: '여권 유효기간 체크', href: 'passport-validity.html' },
    'baggage-comp-sdr': { name: '수하물 보상 한도', href: 'baggage-comp.html' },
    'minor-travel-docs': { name: '미성년자 출국 서류', href: 'minor-travel-docs.html' },
    'liquid-carryon': { name: '기내 액체류 100ml', href: 'liquid-carryon.html' },
    'infant-child-fare': { name: '유아·소아 항공권', href: 'infant-child-fare.html' },
    'passport-issuance': { name: '여권 발급 기간·수수료', href: 'passport-issuance.html' },
    'airfare-total': { name: '항공권 총액·부대비용', href: 'airfare-total.html' },
    'winter-weather': { name: '설 연휴 날씨·옷차림', href: 'winter-weather.html' },
    'seollal-abroad': { name: '설 연휴 현지 명절 체크', href: 'seollal-abroad.html' },
    'seat-guide': { name: '항공사별 좌석 간격·너비 비교', href: 'seat-guide.html' },
    'pet-flight': { name: '반려동물 비행기 기내 동반', href: 'pet-flight.html' },
    'schengen-days': { name: '솅겐 90/180 체류일수 계산', href: 'schengen-days.html' },
    'passport-name': { name: '여권 영문 이름 변환·항공권 이름 대조', href: 'passport-name.html' },
    'passport-photo': { name: '여권 사진 규격 체크', href: 'passport-photo.html' },
    'military-travel': { name: '병역 미필 국외여행허가 체크', href: 'military-travel.html' },
    'powerbank-carryon': { name: '보조배터리 Wh 계산기·기내 반입 판정', href: 'powerbank-carryon.html' },
    'packing-list': { name: '해외여행 짐 싸기·준비물 체크리스트', href: 'packing-list.html' },
    'airport-parking': { name: '전국 공항 주차요금 계산기', href: 'airport-parking.html' },
    'travel-vaccine': { name: '해외여행 예방접종·감염병 체크리스트', href: 'travel-vaccine.html' },
    'regional-airport-bus': { name: '지방 공항버스·리무진·철도 요금·막차 비교', href: 'regional-airport-bus.html' },
    'special-baggage': { name: '골프백·스키·자전거·서핑보드 특수수하물 요금·규격 비교', href: 'special-baggage.html' },
    'preflight-check': { name: '해외여행 출발 전 1분 진단기', href: 'preflight-check.html' }
  };

  var HAS = Object.prototype.hasOwnProperty;

  function isKnown(id) {
    return typeof id === 'string' && HAS.call(CATALOG, id);
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function emptyState() {
    return { recent: [], favs: [] };
  }

  /* 저장값(JSON)이 망가졌거나 오래된 도구 id 가 섞여 있어도 안전하게 정리합니다. */
  function normalizeState(raw) {
    var out = emptyState();
    if (!raw || typeof raw !== 'object') return out;
    var rec = Object.prototype.toString.call(raw.recent) === '[object Array]' ? raw.recent : [];
    var fav = Object.prototype.toString.call(raw.favs) === '[object Array]' ? raw.favs : [];
    var seen = {};
    var i, id;
    for (i = 0; i < rec.length && out.recent.length < RECENT_MAX; i++) {
      id = rec[i];
      if (isKnown(id) && !seen[id]) { seen[id] = true; out.recent.push(id); }
    }
    seen = {};
    for (i = 0; i < fav.length && out.favs.length < FAVS_MAX; i++) {
      id = fav[i];
      if (isKnown(id) && !seen[id]) { seen[id] = true; out.favs.push(id); }
    }
    return out;
  }

  /* 최근 목록: id 를 맨 앞으로 옮기고(중복 제거) 최대 RECENT_MAX개만 남깁니다. */
  function pushRecent(state, id) {
    var cur = normalizeState(state);
    if (!isKnown(id)) return cur;
    var next = [id];
    for (var i = 0; i < cur.recent.length && next.length < RECENT_MAX; i++) {
      if (cur.recent[i] !== id) next.push(cur.recent[i]);
    }
    cur.recent = next;
    return cur;
  }

  function isFav(state, id) {
    var cur = normalizeState(state);
    if (!isKnown(id)) return false;
    return cur.favs.indexOf(id) >= 0;
  }

  function toggleFav(state, id) {
    var cur = normalizeState(state);
    if (!isKnown(id)) return cur;
    var at = cur.favs.indexOf(id);
    if (at >= 0) {
      cur.favs.splice(at, 1);
    } else {
      cur.favs.unshift(id);
      if (cur.favs.length > FAVS_MAX) cur.favs = cur.favs.slice(0, FAVS_MAX);
    }
    return cur;
  }

  /* 즐겨찾기 하나만 해제합니다(홈 스트립의 × 버튼). */
  function removeFav(state, id) {
    var cur = normalizeState(state);
    if (!isKnown(id)) return cur;
    var at = cur.favs.indexOf(id);
    if (at >= 0) cur.favs.splice(at, 1);
    return cur;
  }

  function resolve(ids) {
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      if (HAS.call(CATALOG, ids[i])) {
        out.push({ id: ids[i], name: CATALOG[ids[i]].name, href: CATALOG[ids[i]].href });
      }
    }
    return out;
  }

  function visibleItems(state) {
    var cur = normalizeState(state);
    return { recent: resolve(cur.recent), favs: resolve(cur.favs) };
  }

  function hasItems(state) {
    var cur = normalizeState(state);
    return cur.recent.length > 0 || cur.favs.length > 0;
  }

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
      s.setItem(STORE_KEY, JSON.stringify({ recent: cur.recent, favs: cur.favs }));
      return true;
    } catch (e) { return false; }
  }

  /* ------------------------------------------------------------- 화면 그리기 */
  function doc() { return (typeof document !== 'undefined') ? document : null; }

  function groupHTML(label, labelCls, aria, items, chipCls) {
    var links = '';
    for (var i = 0; i < items.length; i++) {
      links += '<a class="' + chipCls + '" href="' + esc(items[i].href) + '">' + esc(items[i].name) + '</a>';
    }
    return '<div class="retention-strip__group" role="group" aria-label="' + esc(aria) + '">' +
      '<span class="retention-strip__label' + labelCls + '">' + esc(label) + '</span>' + links + '</div>';
  }

  function favGroupHTML(items) {
    var links = '';
    var shown = items.slice(0, FAV_STRIP_MAX);
    for (var i = 0; i < shown.length; i++) {
      links += '<span class="retention-chip-wrap">' +
        '<a class="retention-chip retention-chip--fav" href="' + esc(shown[i].href) + '">' + esc(shown[i].name) + '</a>' +
        '<button type="button" class="retention-chip__remove" data-fav-remove="' + esc(shown[i].id) + '"' +
        ' aria-label="즐겨찾기 해제: ' + esc(shown[i].name) + '" title="즐겨찾기 해제">×</button></span>';
    }
    return '<div class="retention-strip__group" role="group" aria-label="즐겨찾기 도구">' +
      '<span class="retention-strip__label retention-strip__label--fav">★ 즐겨찾기</span>' + links + '</div>';
  }

  /* opts.onlyFavs — 홈(index.html)에 24차 '최근 쓴 도구 · 이어하기' 카드(#recent-tools)가 있으면
     최근 목록은 그 카드가 맡으므로 스트립은 즐겨찾기만 보여 줍니다(같은 목록 중복 방지).
     opts.skipId — 27차: 지금 보고 있는 전용 도구(히어로의 .fav-toggle[data-fav-tool])를 '최근' 칩에서
     뺍니다. 첫 방문자는 빼고 나면 남는 기록이 없어 스트립이 숨고(높이 0 · CLS 0), 다시 찾는 도구만 보입니다. */
  function stripItems(state, opts) {
    var items = visibleItems(state || emptyState());
    var onlyFavs = !!(opts && opts.onlyFavs);
    var skipId = (opts && opts.skipId) ? String(opts.skipId) : '';
    if (skipId) {
      var kept = [];
      for (var i = 0; i < items.recent.length; i++) if (items.recent[i].id !== skipId) kept.push(items.recent[i]);
      items.recent = kept;
    }
    if (onlyFavs) items.recent = [];
    return items;
  }

  function stripHTML(state, opts) {
    var items = stripItems(state, opts);
    if (!items.recent.length && !items.favs.length) return '';
    var parts = [];
    if (items.recent.length) {
      parts.push(groupHTML('최근', '', '최근 본 여행 도구', items.recent, 'retention-chip'));
    }
    if (items.favs.length) {
      parts.push(favGroupHTML(items.favs));
    }
    if (!parts.length) return '';
    var html = '<div class="wrap retention-strip__inner">';
    for (var i = 0; i < parts.length; i++) {
      if (i > 0) html += '<span class="retention-strip__sep" aria-hidden="true"></span>';
      html += parts[i];
    }
    return html + '</div>';
  }

  /* 화면 읽기 프로그램용 안내(보이지 않는 라이브 영역). */
  function announce(msg) {
    var d = doc();
    if (!d || !d.body || typeof d.createElement !== 'function') return;
    var box = d.getElementById('retention-status');
    if (!box) {
      box = d.createElement('p');
      box.id = 'retention-status';
      box.className = 'sr-only';
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      d.body.appendChild(box);
    }
    box.textContent = '';
    if (typeof g.setTimeout === 'function') {
      g.setTimeout(function () { box.textContent = msg || ''; }, 30);
    } else { box.textContent = msg || ''; }
  }

  /* 27차: 지금 보고 있는 전용 도구 id — 히어로의 .fav-toggle[data-fav-tool]. 없으면 '' (index·travel). */
  function currentToolId(d) {
    var t = (d && d.querySelector) ? d.querySelector('.fav-toggle[data-fav-tool]') : null;
    return (t && t.getAttribute) ? (t.getAttribute('data-fav-tool') || '') : '';
  }

  /* 스트립에 실제로 그릴 항목과 표시 여부를 정합니다. */
  function stripOpts(d, onlyFavs) {
    if (onlyFavs) return { onlyFavs: true };
    var selfId = currentToolId(d);
    return selfId ? { skipId: selfId } : null;
  }

  function renderStrip(state) {
    var d = doc();
    if (!d || !d.getElementById) return;
    var strip = d.getElementById('retention-strip');
    if (!strip) return;
    var cur = state ? normalizeState(state) : readState();
    var onlyFavs = !!(d.getElementById('recent-tools'));
    var opts = stripOpts(d, onlyFavs);
    strip.innerHTML = stripHTML(cur, opts);
    var left = stripItems(cur, opts);
    var visible = left.recent.length > 0 || left.favs.length > 0;
    if (d.documentElement && d.documentElement.classList) {
      if (visible) d.documentElement.classList.add(HTML_CLASS);
      else d.documentElement.classList.remove(HTML_CLASS);
    }
  }

  function syncToggle(btn, state) {
    if (!btn || !btn.getAttribute) return;
    var id = btn.getAttribute('data-fav-tool');
    var on = isFav(state || readState(), id);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    var icon = btn.querySelector ? btn.querySelector('.fav-toggle__icon') : null;
    var label = btn.querySelector ? btn.querySelector('.fav-toggle__label') : null;
    if (icon) icon.textContent = on ? '★' : '☆';
    if (label) label.textContent = on ? '즐겨찾기 저장됨' : '즐겨찾기 저장';
  }

  function syncAllToggles(state) {
    var d = doc();
    if (!d || !d.querySelectorAll) return;
    var list = d.querySelectorAll('.fav-toggle[data-fav-tool]');
    for (var i = 0; i < list.length; i++) syncToggle(list[i], state || readState());
  }

  /* travel.html 의 도구 섹션 안에서 일어난 입력·클릭을 그 섹션 id 로 바꿉니다. */
  function sectionOf(node) {
    while (node && node.nodeType !== 9) {
      if (node.tagName === 'SECTION' && node.id && node.className &&
          (' ' + node.className + ' ').indexOf(' travel-section ') >= 0) {
        return node.id;
      }
      node = node.parentNode;
    }
    return '';
  }

  function noteRecent(id) {
    if (!isKnown(id)) return;
    var cur = pushRecent(readState(), id);
    writeState(cur);
  }

  function init() {
    var d = doc();
    if (!d || !d.getElementById) return;

    /* 1) 전용 페이지: 즐겨찾기 토글 연결 + 방문 기록 */
    if (d.querySelectorAll) {
      var toggles = d.querySelectorAll('.fav-toggle[data-fav-tool]');
      for (var i = 0; i < toggles.length; i++) {
        (function (btn) {
          var id = btn.getAttribute('data-fav-tool');
          if (!isKnown(id)) return;
          syncToggle(btn, readState());
          btn.addEventListener('click', function () {
            var cur = toggleFav(readState(), id);
            writeState(cur);
            syncToggle(btn, cur);
            renderStrip(cur);
            var item = CATALOG[id];
            announce((item ? item.name + ' ' : '') + (isFav(cur, id) ? '즐겨찾기에 저장했습니다.' : '즐겨찾기에서 해제했습니다.'));
          });
        })(toggles[i]);
      }
      var first = d.querySelector('.fav-toggle[data-fav-tool]');
      if (first) noteRecent(first.getAttribute('data-fav-tool'));
    }

    /* 2) 최근 · 즐겨찾기 스트립(index.html·travel.html) */
    renderStrip();

    /* 3) travel.html: 도구를 실제로 쓰면(입력·변경·클릭) 최근 목록에 기록 */
    var isTravel = !!(d.getElementById('travel-toc'));
    if (isTravel) {
      var handler = function (event) {
        var id = sectionOf(event && event.target);
        if (id) noteRecent(id);
      };
      var types = ['input', 'change', 'click', 'submit'];
      for (var t = 0; t < types.length; t++) d.addEventListener(types[t], handler, true);

      var noteHash = function () {
        var h = (g.location && g.location.hash) || '';
        if (h.charAt(0) !== '#') return;
        var id = h.slice(1);
        try { id = decodeURIComponent(id); } catch (e) { /* 그대로 */ }
        noteRecent(id);
      };
      noteHash();
      g.addEventListener('hashchange', noteHash);
    }

    /* 4) 홈 스트립 즐겨찾기 개별 해제(×) */
    var stripNode = d.getElementById('retention-strip');
    if (stripNode) {
      stripNode.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== stripNode && !(t.getAttribute && t.getAttribute('data-fav-remove'))) t = t.parentNode;
        if (!t || t === stripNode || !t.getAttribute) return;
        var favId = t.getAttribute('data-fav-remove');
        var hadFocus = (d.activeElement === t);
        var removeBtns = stripNode.querySelectorAll('.retention-chip__remove');
        var idx = 0;
        for (var ri = 0; ri < removeBtns.length; ri++) if (removeBtns[ri] === t) idx = ri;
        var next = removeFav(readState(), favId);
        writeState(next);
        renderStrip(next);
        syncAllToggles(next);
        if (hadFocus) {
          var left = stripNode.querySelectorAll('.retention-chip__remove');
          var target = left.length ? left[Math.min(idx, left.length - 1)]
            : (stripNode.querySelector('.retention-chip--fav') || stripNode.querySelector('.retention-chip') || d.querySelector('.fav-toggle'));
          if (target && target.focus) { try { target.focus(); } catch (e) { /* 무시 */ } }
        }
        var removedItem = CATALOG[favId];
        announce((removedItem ? removedItem.name + ' ' : '') + '즐겨찾기에서 해제했습니다.');
      });
    }

    /* 다른 탭에서 바뀐 저장값과 뒤로 가기(bfcache) 복원도 다시 그립니다. */
    g.addEventListener('storage', function (event) {
      if (!event || event.key === null || event.key === STORE_KEY) {
        var cur = readState();
        renderStrip(cur);
        syncAllToggles(cur);
      }
    });
    g.addEventListener('pageshow', function () {
      var cur = readState();
      renderStrip(cur);
      syncAllToggles(cur);
    });
  }

  g.AirPickRetention = {
    STORE_KEY: STORE_KEY,
    RECENT_MAX: RECENT_MAX,
    FAVS_MAX: FAVS_MAX,
    FAV_STRIP_MAX: FAV_STRIP_MAX,
    HTML_CLASS: HTML_CLASS,
    CATALOG: CATALOG,
    isKnown: isKnown,
    emptyState: emptyState,
    normalizeState: normalizeState,
    pushRecent: pushRecent,
    isFav: isFav,
    toggleFav: toggleFav,
    removeFav: removeFav,
    visibleItems: visibleItems,
    hasItems: hasItems,
    readState: readState,
    writeState: writeState,
    stripItems: stripItems,
    stripHTML: stripHTML,
    currentToolId: currentToolId,
    renderStrip: renderStrip,
    syncToggle: syncToggle,
    syncAllToggles: syncAllToggles,
    init: init
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
