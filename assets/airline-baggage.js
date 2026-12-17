/* =========================================================================
   에어픽(AirPick) · 항공사별 무료 수하물 무게·크기·초과요금 비교
   -------------------------------------------------------------------------
   · 순수 데이터·검색 로직(AirlineBaggage)과 화면 연결(AirlineBaggageUI)을 나눕니다.
   · 기준(2026-12-18 확인): 각 항공사 공식 수하물 안내와 2026년 11~12월 공지.
     - 대한항공: 통합 대한항공 기준. 기내 일반석 가방 1개 + 개인 소지품 1개 합산 10kg,
       국내선 일반석 20kg, 국제선(미주·브라질 제외) 23kg 1개, 미주 출도착 23kg 2개(세이버 1개).
       초과: 국내선 kg당 2,000원, 한국↔일본·중국 24~32kg 1개 50,000원(미주 100,000원).
     - 진에어: 전 운임 15kg(괌 23kg 1개, 하와이 23kg 2개). 초과 국내 kg당 3,000원,
       일본 kg당 12,000원, 동남아 kg당 18,000원. 사전 구매는 5kg 단위(일본 45,000원).
     - 트리니티항공(옛 티웨이, 코드 TW): 국내선·일반 국제선 이벤트 0kg / 스마트 15kg /
       일반 20kg / 비즈니스 30kg. 초과 국내 kg당 3,000원, 일본 15,000원, 동남아 20,000원.
     - 제주항공: 베이직 0kg / 스탠다드 15kg / BIZ LITE 30kg(괌·사이판은 23kg 개수제).
       1개 3변 합 158cm·32kg. 초과 국내 kg당 3,000원, 일본 15,000원, 동남아 21,000원.
     - 에어부산: 특가·이벤트 0kg / 실속·일반 15kg. 초과 국내 kg당 3,000원(제주 노선 2,000원),
       일본 12,000원, 중국 15,000원, 동남아 18,000원(2025-09-08 발권분부터).
     - 에어서울: 국내선 모든 운임 15kg, 국제선 정규·할인 10kg·특가 없음(미주 23kg 2개).
       1개 3변 합 203cm·30kg. 초과 국내 사전 8,000원/5kg·현장 kg당 3,000원,
       일본 12,000원, 중국 15,000원, 동남아 18,000원.
     - 이스타항공: 국내선 모든 운임 15kg, 국제선 할인·일반 15kg·특가 없음.
       초과 국내 kg당 3,000원, 일본 15,000원, 동북아 18,000원, 동남아 20,000원.
   · 운임 이름·노선·발권일에 따라 달라지므로 화면에서 항상 e-티켓 확인을 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var CHECKED_AT = '2026-12-18';

  var TYPES = [
    { id: 'all', label: '전체' },
    { id: 'fsc', label: '대형항공사' },
    { id: 'lcc', label: '저비용항공사' }
  ];

  var AIRLINES = [
    {
      code: 'KE',
      name: '대한항공',
      en: 'Korean Air',
      type: 'fsc',
      typeLabel: '대형항공사',
      aliases: ['통합 대한항공', '아시아나', 'KAL', 'koreanair', '스카이팀'],
      cabin: { weight: '10kg', size: '55×40×20cm', note: '가방 1개 + 개인 소지품 1개 합산' },
      domestic: { free: '20kg', note: '일반석' },
      intl: { free: '23kg 1개', note: '미주 출도착 2개(세이버 1개)' },
      piece: { size: '3변 합 158cm', max: '32kg' },
      excess: { domestic: '2,000원/kg', japan: '24~32kg 50,000원', note: '미주 24~32kg 100,000원 · 무게·개수·크기 초과는 각각 합산' },
      url: 'https://www.koreanair.com/contents/plan-your-travel/baggage/checked-baggage'
    },
    {
      code: 'LJ',
      name: '진에어',
      en: 'Jin Air',
      type: 'lcc',
      typeLabel: '저비용항공사',
      aliases: ['JIN', 'jinair', '괌', '하와이'],
      cabin: { weight: '10kg', size: '55×40×20cm', note: '캐리어만 10kg · 소지품 별도(일부 노선 12kg)' },
      domestic: { free: '15kg', note: '전 운임' },
      intl: { free: '15kg', note: '전 운임 · 괌 23kg 1개' },
      piece: { size: '3변 합 203cm', max: '32kg' },
      excess: { domestic: '3,000원/kg', japan: '12,000원/kg', note: '동남아 18,000원/kg · 사전 구매 5kg 단위(일본 45,000원)' },
      url: 'https://www.jinair.com/'
    },
    {
      code: 'TW',
      name: '트리니티항공',
      en: 'Trinity Airways',
      type: 'lcc',
      typeLabel: '저비용항공사',
      aliases: ['티웨이', '티웨이항공', 'tway', 'trinity', '이벤트', '스마트'],
      cabin: { weight: '10kg', size: '55×40×20cm', note: '가방 1개 + 소지품 1개 합산(면세품 포함)' },
      domestic: { free: '스마트 15kg', note: '이벤트 0kg · 일반 20kg' },
      intl: { free: '스마트 15kg', note: '이벤트 0kg · 일반 20kg' },
      piece: { size: '3변 합 203cm', max: '32kg' },
      excess: { domestic: '3,000원/kg', japan: '15,000원/kg', note: '동남아 20,000원/kg · 이벤트 운임은 첫 10kg 일본 60,000원' },
      url: 'https://www.twayair.com/'
    },
    {
      code: '7C',
      name: '제주항공',
      en: 'Jeju Air',
      type: 'lcc',
      typeLabel: '저비용항공사',
      aliases: ['JEJU', 'jejuair', '베이직', '스탠다드', '비즈라이트'],
      cabin: { weight: '10kg', size: '55×40×20cm', note: '가방 1개 + 소지품 1개 합산' },
      domestic: { free: '스탠다드 15kg', note: '베이직 0kg · BIZ LITE 30kg' },
      intl: { free: '스탠다드 15kg', note: '베이직 0kg · 괌·사이판 23kg 개수제' },
      piece: { size: '3변 합 158cm', max: '32kg' },
      excess: { domestic: '3,000원/kg', japan: '15,000원/kg', note: '동남아 21,000원/kg · 사전 구매 5kg 단위(일본 40,000원)' },
      url: 'https://www.jejuair.net/'
    },
    {
      code: 'BX',
      name: '에어부산',
      en: 'Air Busan',
      type: 'lcc',
      typeLabel: '저비용항공사',
      aliases: ['AIRBUSAN', 'airbusan', '특가', '실속'],
      cabin: { weight: '10kg', size: '55×40×20cm', note: '캐리어만 10kg · 소지품 별도(3변 합 60cm)' },
      domestic: { free: '실속·일반 15kg', note: '특가 0kg' },
      intl: { free: '실속·일반 15kg', note: '특가·이벤트 0kg · 괌 23kg 2개' },
      piece: { size: '3변 합 203cm', max: '32kg' },
      excess: { domestic: '3,000원/kg', japan: '12,000원/kg', note: '중국 15,000원/kg · 동남아 18,000원/kg · 제주 노선 국내 2,000원/kg' },
      url: 'https://www.airbusan.com/content/common/service/baggage/free'
    },
    {
      code: 'RS',
      name: '에어서울',
      en: 'Air Seoul',
      type: 'lcc',
      typeLabel: '저비용항공사',
      aliases: ['AIRSEOUL', 'flyairseoul', '정규', '할인'],
      cabin: { weight: '10kg', size: '55×40×20cm', note: '캐리어 1개 + 추가 1개 합산 10kg' },
      domestic: { free: '15kg', note: '특가 포함 전 운임' },
      intl: { free: '정규·할인 10kg', note: '특가 0kg · 미주 23kg 2개' },
      piece: { size: '3변 합 203cm', max: '30kg' },
      excess: { domestic: '3,000원/kg', japan: '12,000원/kg', note: '중국 15,000원/kg · 동남아 18,000원/kg · 국내 사전 5kg 8,000원' },
      url: 'https://www.flyairseoul.com/'
    },
    {
      code: 'ZE',
      name: '이스타항공',
      en: 'Eastar Jet',
      type: 'lcc',
      typeLabel: '저비용항공사',
      aliases: ['EASTAR', 'eastarjet', '특가', '할인'],
      cabin: { weight: '10kg', size: '55×40×20cm', note: '가방 1개 + 개인 소지품' },
      domestic: { free: '15kg', note: '모든 운임' },
      intl: { free: '할인·일반 15kg', note: '특가 0kg' },
      piece: { size: '3변 합 203cm', max: '32kg' },
      excess: { domestic: '3,000원/kg', japan: '15,000원/kg', note: '동북아 18,000원/kg · 동남아 20,000원/kg' },
      url: 'https://www.eastarjet.com/newstar/PGWIK00001'
    }
  ];

  var ORDER = AIRLINES.map(function (a) { return a.code; });

  function normalize(value) {
    return String(value == null ? '' : value).toLowerCase().replace(/\s+/g, '');
  }

  function byCode(code) {
    for (var i = 0; i < AIRLINES.length; i++) {
      if (AIRLINES[i].code === String(code || '').toUpperCase()) return AIRLINES[i];
    }
    return null;
  }

  function matches(airline, query) {
    var q = normalize(query);
    if (!q) return true;
    var hay = [airline.code, airline.name, airline.en, airline.typeLabel].concat(airline.aliases || []);
    for (var i = 0; i < hay.length; i++) {
      if (normalize(hay[i]).indexOf(q) >= 0) return true;
    }
    return false;
  }

  /**
   * 항공사 목록을 검색어·유형·항공사 코드로 걸러 돌려줍니다.
   * @param {{query?:string, type?:string, code?:string}} options
   */
  function search(options) {
    var opts = options || {};
    var type = opts.type || 'all';
    var code = String(opts.code || 'all').toUpperCase();
    return AIRLINES.filter(function (airline) {
      if (type !== 'all' && airline.type !== type) return false;
      if (code !== 'ALL' && airline.code !== code) return false;
      return matches(airline, opts.query);
    });
  }

  function countByType() {
    var out = { all: AIRLINES.length, fsc: 0, lcc: 0 };
    AIRLINES.forEach(function (a) { out[a.type] = (out[a.type] || 0) + 1; });
    return out;
  }

  g.AirlineBaggage = {
    CHECKED_AT: CHECKED_AT,
    TYPES: TYPES,
    AIRLINES: AIRLINES,
    ORDER: ORDER,
    byCode: byCode,
    search: search,
    countByType: countByType
  };

  /* --------------------------------------------------------------- 화면 연결 */
  var state = { query: '', code: 'all' };

  function el(id) {
    return typeof document === 'undefined' ? null : document.getElementById(id);
  }

  function esc(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function rowHtml(airline) {
    return '' +
      '<tr data-code="' + esc(airline.code) + '">' +
        '<th scope="row" class="abf__air">' +
          '<span class="abf__name">' + esc(airline.name) + '</span>' +
          '<span class="abf__meta">' + esc(airline.code) + ' · ' + esc(airline.typeLabel) + '</span>' +
        '</th>' +
        '<td data-label="기내 수하물">' +
          '<span class="abf__strong">' + esc(airline.cabin.weight) + '</span>' +
          '<span class="abf__sub">' + esc(airline.cabin.size) + '</span>' +
          '<span class="abf__sub">' + esc(airline.cabin.note) + '</span>' +
        '</td>' +
        '<td data-label="무료 위탁 · 국내선">' +
          '<span class="abf__strong">' + esc(airline.domestic.free) + '</span>' +
          '<span class="abf__sub">' + esc(airline.domestic.note) + '</span>' +
        '</td>' +
        '<td data-label="무료 위탁 · 국제선">' +
          '<span class="abf__strong">' + esc(airline.intl.free) + '</span>' +
          '<span class="abf__sub">' + esc(airline.intl.note) + '</span>' +
        '</td>' +
        '<td data-label="1개 한도">' +
          '<span class="abf__strong">' + esc(airline.piece.size) + '</span>' +
          '<span class="abf__sub">1개 최대 ' + esc(airline.piece.max) + '</span>' +
        '</td>' +
        '<td data-label="초과 요금">' +
          '<span class="abf__sub">국내 <strong>' + esc(airline.excess.domestic) + '</strong></span>' +
          '<span class="abf__sub">일본 <strong>' + esc(airline.excess.japan) + '</strong></span>' +
          '<span class="abf__sub abf__sub--note">' + esc(airline.excess.note) + '</span>' +
        '</td>' +
      '</tr>';
  }

  function renderChips() {
    var box = el('abf-chips');
    if (!box) return;
    var html = [{ code: 'all', name: '전체' }].concat(AIRLINES).map(function (airline) {
      var active = state.code === airline.code;
      return '<button type="button" class="chip chip--filter" role="radio" aria-checked="' + (active ? 'true' : 'false') +
        '" data-abf-code="' + esc(airline.code) + '">' + esc(airline.name) + '</button>';
    }).join('');
    box.innerHTML = html;
  }

  function renderList() {
    var body = el('abf-tbody');
    if (!body) return;
    var items = search({ query: state.query, code: state.code });
    body.innerHTML = items.map(rowHtml).join('');
    var empty = el('abf-empty');
    if (empty) empty.hidden = items.length > 0;
    var count = el('abf-count');
    if (count) {
      count.textContent = items.length
        ? items.length + '개 항공사 · 기준일 ' + CHECKED_AT
        : '조건에 맞는 항공사가 없습니다.';
    }
    var wrap = el('abf-table-wrap');
    if (wrap) wrap.hidden = items.length === 0;
  }

  function init() {
    var input = el('abf-search');
    if (!input && !el('abf-tbody')) return;
    renderChips();
    renderList();

    if (input) {
      var timer = null;
      input.addEventListener('input', function () {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          state.query = input.value;
          renderList();
        }, 100);
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          input.value = '';
          state.query = '';
          renderList();
        }
      });
    }
    var clear = el('abf-clear');
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) { input.value = ''; input.focus(); }
        state.query = '';
        renderList();
      });
    }
    var chips = el('abf-chips');
    if (chips) {
      chips.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== chips) {
          if (target.getAttribute && target.getAttribute('data-abf-code')) {
            state.code = target.getAttribute('data-abf-code');
            renderChips();
            renderList();
            return;
          }
          target = target.parentNode;
        }
      });
    }
  }

  g.AirlineBaggageUI = { init: init, render: renderList, state: state };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
