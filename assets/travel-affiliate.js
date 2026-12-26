/* =========================================================================
   에어픽(AirPick) — 여행 제휴(클룩·아고다·트립닷컴) 슬롯 렌더러
   -------------------------------------------------------------------------
   · assets/affiliate-config.js 의 enabled 가 false 이거나 발급 ID 가 비어 있으면
     DOM 을 전혀 만들지 않습니다(숨김 요소도 없음 → 높이·CLS 영향 0).
   · 승인 후 설정을 켜면 이 스크립트가 붙은 페이지의 <section class="promo"> 앞에
     공정위 고지문과 함께 담백한 예약 링크 목록(.trip-aff)을 한 번만 붙입니다.
   · 링크는 rel="noopener sponsored nofollow" · target="_blank" 로 엽니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var PARTNERS = {
    klook: { name: '클룩', base: 'https://www.klook.com/ko/', param: 'aid' },
    agoda: { name: '아고다', base: 'https://www.agoda.com/', param: 'cid' },
    trip: { name: '트립닷컴', base: 'https://www.trip.com/', param: 'Allianceid' }
  };

  /* 페이지별 노출 파트너와 한 줄 문구. 페이지 파일명(확장자 제외)을 키로 씁니다. */
  var PLACEMENTS = {
    'leave-2027': {
      title: '연휴 항공권·숙소 미리 보기',
      links: {
        trip: '항공권+호텔 한 번에 찾기',
        agoda: '연휴 숙소 요금 비교',
        klook: '현지 투어·입장권 미리 예약'
      }
    },
    'budget': {
      title: '예산 잡기 전 실제 가격 확인',
      links: {
        agoda: '숙소 요금 보기',
        klook: '투어·패스 비용 보기',
        trip: '항공권 가격 보기'
      }
    },
    'roaming': {
      title: '현지 유심·eSIM 예약',
      links: {
        klook: '유심·eSIM 요금 보기'
      }
    },
    'airport-access': {
      title: '공항 이동·픽업 예약',
      links: {
        klook: '공항 픽업·교통 패스 보기',
        trip: '공항 픽업·택시 미리 예약'
      }
    },
    'insurance': {
      title: '출국 전 예약 챙기기',
      links: {
        klook: '여행자보험·액티비티 보기'
      }
    },
    'terminal': {
      title: '공항에서 바로 쓸 것들',
      links: {
        klook: '공항 서비스·교통 패스 보기'
      }
    }
  };

  function clean(v) {
    if (typeof v === 'string') return v.trim();
    if (typeof v === 'number' && isFinite(v)) return String(v);
    return '';
  }

  function getConfig() {
    var c = g && g.AFFILIATE_CONFIG;
    return c && typeof c === 'object' ? c : null;
  }

  function partnerConfig(c, key) {
    return (c && c.partners && c.partners[key]) ? c.partners[key] : null;
  }

  /* 실제로 노출 가능한 파트너인지: 전체 on + 파트너 on + 필수 ID(또는 https 추적 링크) */
  function isReady(c, key) {
    if (!c || c.enabled !== true) return false;
    var p = partnerConfig(c, key);
    if (!p || p.enabled !== true) return false;
    var url = clean(p.url);
    if (url) return url.indexOf('https://') === 0;
    if (key === 'trip') return !!(clean(p.aid) && clean(p.sid));
    return !!clean(p.id);
  }

  function buildLink(c, key) {
    if (!isReady(c, key)) return '';
    var p = partnerConfig(c, key);
    var url = clean(p.url);
    if (url) return url;
    if (key === 'trip') {
      return PARTNERS.trip.base + '?Allianceid=' + encodeURIComponent(clean(p.aid)) +
        '&SID=' + encodeURIComponent(clean(p.sid));
    }
    return PARTNERS[key].base + '?' + PARTNERS[key].param + '=' + encodeURIComponent(clean(p.id));
  }

  function disclosure(c, keys) {
    var names = keys.map(function (k) { return PARTNERS[k].name; }).join('·');
    var custom = clean(c && c.disclosure);
    if (custom) return custom.replace('{partners}', names);
    return '이 페이지에는 ' + names + ' 제휴 활동의 일환으로 수수료를 제공받는 링크가 포함되어 있습니다. ' +
      '링크를 통해 예약해도 추가 비용은 없습니다.';
  }

  function activeLinks(c, page) {
    var pl = PLACEMENTS[page];
    if (!c || c.enabled !== true || !pl) return [];
    var out = [];
    var keys = Object.keys(pl.links);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (!PARTNERS[key] || !isReady(c, key)) continue;
      out.push({ key: key, name: PARTNERS[key].name, label: pl.links[key], href: buildLink(c, key) });
    }
    return out;
  }

  function pageKey(loc) {
    var path = (loc && loc.pathname) || '';
    var file = path.split('/').pop() || '';
    return file.replace(/\.html?$/i, '');
  }

  /* DOM 에 그립니다. 꺼져 있거나 붙일 곳이 없으면 null. */
  function render(doc, c, page) {
    if (!doc || !c || c.enabled !== true) return null;
    if (typeof doc.getElementById === 'function') {
      var existing = doc.getElementById('trip-aff');
      if (existing) return existing;
    }
    var links = activeLinks(c, page);
    if (!links.length) return null;
    if (typeof doc.querySelector !== 'function') return null;
    var anchor = doc.querySelector('section.promo') || doc.querySelector('.see-also');
    if (!anchor || !anchor.parentNode) return null;

    var sec = doc.createElement('section');
    sec.className = 'trip-aff';
    sec.id = 'trip-aff';
    sec.setAttribute('aria-labelledby', 'trip-aff-title');

    var h = doc.createElement('h2');
    h.id = 'trip-aff-title';
    h.className = 'trip-aff__title';
    h.textContent = PLACEMENTS[page].title;
    sec.appendChild(h);

    var ul = doc.createElement('ul');
    ul.className = 'trip-aff__list';
    for (var i = 0; i < links.length; i++) {
      var l = links[i];
      var li = doc.createElement('li');
      var a = doc.createElement('a');
      a.className = 'trip-aff__link';
      a.href = l.href;
      a.target = '_blank';
      a.rel = 'noopener sponsored nofollow';
      a.setAttribute('data-partner', l.key);
      a.textContent = l.name + ' · ' + l.label;
      li.appendChild(a);
      ul.appendChild(li);
    }
    sec.appendChild(ul);

    var note = doc.createElement('p');
    note.className = 'trip-aff__disclosure';
    note.textContent = disclosure(c, links.map(function (l) { return l.key; }));
    sec.appendChild(note);

    anchor.parentNode.insertBefore(sec, anchor);
    return sec;
  }

  /* 23차 — 페이지별 '준비물 추천' 상품 슬롯. enabled·productSlots.enabled 가 모두 true 이고
     items[].url 이 https 링크일 때만 노출합니다. 기본 설정(꺼짐)에서는 아무것도 만들지 않습니다. */
  function productSlot(c, page) {
    if (!c || c.enabled !== true) return null;
    var ps = c.productSlots;
    if (!ps || ps.enabled !== true || !ps.pages) return null;
    var slot = ps.pages[page];
    if (!slot || !slot.items || !slot.items.length) return null;
    var out = [];
    for (var i = 0; i < slot.items.length; i++) {
      var it = slot.items[i] || {};
      var url = clean(it.url);
      if (!url || url.indexOf('https://') !== 0) continue;
      out.push({ key: clean(it.key) || ('item' + i), label: clean(it.label), note: clean(it.note), href: url });
    }
    return out.length ? { title: clean(slot.title) || '여행 준비물 추천', items: out } : null;
  }

  function productDisclosure(c) {
    var custom = clean(c && c.disclosure);
    if (custom) return custom.replace('{partners}', '상품 제휴');
    return '이 페이지에는 상품 제휴 활동의 일환으로 수수료를 제공받는 링크가 포함되어 있습니다. ' +
      '링크를 통해 구매해도 추가 비용은 없습니다.';
  }

  function renderProducts(doc, c, page) {
    if (!doc || !c || c.enabled !== true) return null;
    if (typeof doc.getElementById === 'function') {
      var existing = doc.getElementById('trip-aff-products');
      if (existing) return existing;
    }
    var slot = productSlot(c, page);
    if (!slot) return null;
    if (typeof doc.querySelector !== 'function') return null;
    var anchor = doc.querySelector('section.promo') || doc.querySelector('.see-also');
    if (!anchor || !anchor.parentNode) return null;

    var sec = doc.createElement('section');
    sec.className = 'trip-aff trip-aff--products';
    sec.id = 'trip-aff-products';
    sec.setAttribute('aria-labelledby', 'trip-aff-products-title');

    var h = doc.createElement('h2');
    h.id = 'trip-aff-products-title';
    h.className = 'trip-aff__title';
    h.textContent = slot.title;
    sec.appendChild(h);

    var ul = doc.createElement('ul');
    ul.className = 'trip-aff__list';
    for (var i = 0; i < slot.items.length; i++) {
      var it = slot.items[i];
      var li = doc.createElement('li');
      var a = doc.createElement('a');
      a.className = 'trip-aff__link';
      a.href = it.href;
      a.target = '_blank';
      a.rel = 'noopener sponsored nofollow';
      a.setAttribute('data-partner', 'product');
      a.setAttribute('data-item', it.key);
      a.textContent = it.label;
      li.appendChild(a);
      if (it.note) {
        var note = doc.createElement('span');
        note.className = 'trip-aff__prod-note';
        note.textContent = ' · ' + it.note;
        li.appendChild(note);
      }
      ul.appendChild(li);
    }
    sec.appendChild(ul);

    var d = doc.createElement('p');
    d.className = 'trip-aff__disclosure';
    d.textContent = productDisclosure(c);
    sec.appendChild(d);

    anchor.parentNode.insertBefore(sec, anchor);
    return sec;
  }

  function boot() {
    var c = getConfig();
    if (!c || c.enabled !== true) return null;
    if (!g.document) return null;
    var page = pageKey(g.location);
    return render(g.document, c, page) || renderProducts(g.document, c, page);
  }

  g.AirPickAffiliate = {
    PARTNERS: PARTNERS,
    PLACEMENTS: PLACEMENTS,
    isReady: isReady,
    buildLink: buildLink,
    activeLinks: activeLinks,
    disclosure: disclosure,
    productSlot: productSlot,
    productDisclosure: productDisclosure,
    renderProducts: renderProducts,
    render: render,
    pageKey: pageKey,
    boot: boot
  };

  if (g.document) {
    if (g.document.readyState === 'loading' && g.document.addEventListener) {
      g.document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
