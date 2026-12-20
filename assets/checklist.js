/* =========================================================================
   에어픽(AirPick) · 출국 D-day 체크리스트
   -------------------------------------------------------------------------
   · 항목 데이터와 계산 로직(Checklist)은 화면과 분리해 tests/checklist.test.js 에서 검증합니다.
   · 체크 상태는 브라우저 로컬 저장소(airpick.checklist.v1)에만 저장되고 서버로 보내지 않습니다.
   · 문구 기준: 인천공항 출국 안내, 국토교통부·ICAO 액체류·보조배터리 기준(2026-04-20 시행),
     항공사별 체크인 마감 시각 안내(2026-12-18 확인).
   ========================================================================= */
(function (g) {
  'use strict';

  var KEY = 'airpick.checklist.v1';
  var VERSION = 1;

  var GROUPS = [
    { id: 'before', label: 'D-7 이전', caption: '서류와 예약을 먼저 정리합니다.' },
    { id: 'packing', label: 'D-3 ~ D-1', caption: '짐과 기내 반입 물품을 확인합니다.' },
    { id: 'day', label: '출국 당일', caption: '공항에서 마지막으로 확인합니다.' }
  ];

  var ITEMS = [
    { id: 'passport', group: 'before', text: '여권 유효기간이 6개월 이상 남았는지 확인', hint: '목적지에 따라 6개월 이상을 요구하는 나라가 있습니다. 여권 사진면과 서명란도 확인하세요.' },
    { id: 'visa', group: 'before', text: '비자·전자여행허가(ESTA·ETA 등) 신청 결과 확인', hint: '무비자 입국이라도 전자허가가 필요한 나라가 있고, 승인까지 며칠 걸릴 수 있습니다.' },
    { id: 'ticket-baggage', group: 'before', text: '항공권 운임 이름과 포함된 위탁 수하물 확인', hint: '저비용항공사는 가장 싼 운임에 위탁 수하물이 없는 경우가 많습니다. e-티켓의 수하물 칸이 기준입니다.' },
    { id: 'insurance', group: 'before', text: '여행자보험 가입 (휴대폰·장비 파손 담보 포함 여부 확인)', hint: '카드 부가보험이 있다면 보장 항목과 한도를 먼저 확인하세요.' },
    { id: 'esim', group: 'before', text: 'eSIM·유심 구입 또는 로밍 요금제 확인', hint: 'eSIM은 출국 전에 설치하고, 활성화는 도착 후에 하는 편이 안전합니다.' },
    { id: 'money', group: 'before', text: '트래블카드·해외결제 카드 한도와 수수료 확인, 소액 현지 통화 환전', hint: '현금은 공항보다 시중은행 환전이 유리한 경우가 많습니다.' },
    { id: 'copies', group: 'before', text: '여권 사본과 사진을 휴대폰·클라우드에 보관', hint: '여권을 잃어버렸을 때 재발급과 신고에 필요합니다.' },
    { id: 'medicine', group: 'before', text: '복용 중인 약의 처방전·영문 소견서 필요 여부 확인', hint: '마약류·향정신성 성분은 국가별 반입 규정이 다릅니다.' },
    { id: 'seat', group: 'before', text: '좌석 지정과 기내식 사전 주문 확인', hint: '특별식은 출발 24~48시간 전에 마감되는 경우가 있습니다.' },

    { id: 'weigh', group: 'packing', text: '위탁 캐리어 무게 재기', hint: '1개 최대 32kg, 3변 합 158cm(항공사에 따라 203cm)가 한도입니다. 항공사별 기준은 위 비교표에서 확인하세요.' },
    { id: 'liquids', group: 'packing', text: '기내 액체류는 100ml 이하 용기, 1L 투명 지퍼백 1개에 담기', hint: '용기 자체가 100ml 이하여야 합니다. 200ml 용기에 절반만 담아도 반입이 안 됩니다.' },
    { id: 'powerbank', group: 'packing', text: '보조배터리는 기내 가방에 넣기 (1인 2개·개당 160Wh 이하)', hint: '위탁 수하물에는 넣을 수 없습니다. 단자를 테이프나 파우치로 막고 기내에서 충전은 하지 마세요.' },
    { id: 'lighter', group: 'packing', text: '라이터·성냥은 몸에 1개만, 위탁 가방에는 넣지 않기', hint: '토치형 라이터와 전자담배 액상은 별도 규정이 있습니다.' },
    { id: 'chargers', group: 'packing', text: '충전기·멀티어댑터·변환 플러그 챙기기', hint: '목적지 콘센트 모양을 확인하고, 기내 좌석 콘센트는 기종에 따라 없을 수 있습니다.' },
    { id: 'meds', group: 'packing', text: '상비약·멀미약·소화제 챙기기', hint: '액체약은 100ml 규정에 걸리므로 위탁 가방에 넣는 편이 편합니다.' },
    { id: 'clothes', group: 'packing', text: '기내에서 입을 겉옷을 꺼내기 쉬운 곳에 넣기', hint: '기내 온도는 노선과 좌석에 따라 다르게 느껴집니다.' },

    { id: 'checkin', group: 'day', text: '모바일 체크인 완료', hint: '국제선은 보통 출발 48~24시간 전에 열립니다. 수하물을 부칠 곳이 없어도 카운터 확인은 필요할 수 있습니다.' },
    { id: 'boarding-pass', group: 'day', text: '탑승권·e-티켓을 휴대폰에 저장하고 오프라인에서 열리는지 확인', hint: '공항 와이파이가 느릴 때를 대비해 화면 캡처나 PDF로도 보관하세요.' },
    { id: 'transport', group: 'day', text: '공항 가는 첫차·막차 시각과 소요 시간 확인', hint: '공항철도 첫차는 서울역 기준 05:20(일반), 직통 06:00입니다.' },
    { id: 'arrival', group: 'day', text: '공항 도착 시각 정하기 (국제선 출발 2시간 30분~3시간 전, 국내선 1시간 전)', hint: '성수기·연휴·유아 동반·서류 확인이 필요하면 3시간 전보다 여유 있게 도착하세요.' },
    { id: 'weather', group: 'day', text: '출발일 날씨와 지연·결항 여부 확인', hint: '에어픽 운항표와 공항 날씨에서 같은 날 상황을 볼 수 있습니다.' },
    { id: 'documents', group: 'day', text: '여권·탑승권·지갑을 한 곳에 챙기기', hint: '여권은 유효기간과 이름 표기를 탑승권과 대조하세요.' },
    { id: 'bags-check', group: 'day', text: '위탁 가방에 보조배터리·라이터가 없는지 마지막 확인', hint: '카운터에서 적발되면 다시 꺼내야 하고, 항공사에 따라 추가 확인이 필요합니다.' },
    { id: 'security', group: 'day', text: '액체류 지퍼백과 노트북을 꺼내기 쉽게 정리', hint: '보안검색대에서 노트북·태블릿은 꺼내는 공항이 많습니다.' },
    { id: 'gate', group: 'day', text: '탑승구 번호와 탑승 시작 시각 확인', hint: '탑승구는 수시로 바뀝니다. 공항 안내 화면과 항공사 앱 알림을 함께 보세요.' },
    { id: 'esim-on', group: 'day', text: 'eSIM·로밍은 도착 후에 켜기', hint: '출국 전에 켜면 국내 인증·문자 수신이 안 될 수 있습니다.' }
  ];

  function ids() {
    return ITEMS.map(function (item) { return item.id; });
  }

  function groupOf(id) {
    for (var i = 0; i < ITEMS.length; i++) {
      if (ITEMS[i].id === id) return ITEMS[i].group;
    }
    return null;
  }

  function itemsOf(group) {
    return ITEMS.filter(function (item) { return item.group === group; });
  }

  function countDone(done) {
    var map = done || {};
    var count = 0;
    for (var i = 0; i < ITEMS.length; i++) {
      if (map[ITEMS[i].id]) count++;
    }
    return count;
  }

  function percent(done) {
    if (!ITEMS.length) return 0;
    return Math.round((countDone(done) / ITEMS.length) * 100);
  }

  function toggle(done, id) {
    var next = {};
    var map = done || {};
    Object.keys(map).forEach(function (key) { next[key] = map[key]; });
    if (groupOf(id) === null) return next;
    if (next[id]) {
      delete next[id];
    } else {
      next[id] = true;
    }
    return next;
  }

  function parse(raw) {
    if (!raw) return {};
    try {
      var data = JSON.parse(raw);
      var done = data && data.done ? data.done : (data || {});
      var clean = {};
      ids().forEach(function (id) {
        if (done && done[id]) clean[id] = true;
      });
      return clean;
    } catch (err) {
      return {};
    }
  }

  function serialize(done) {
    return JSON.stringify({
      v: VERSION,
      done: done || {},
      savedAt: new Date().toISOString()
    });
  }

  /* 카톡·메모 공유용 출국 체크리스트 요약 (화면과 분리한 순수 함수) */
  function summaryText(done) {
    var map = done || {};
    var total = ITEMS.length;
    var n = countDone(map);
    var pct = percent(map);
    var lines = ['[에어픽 출국 D-day 체크리스트]'];
    lines.push(n + ' / ' + total + ' 완료 (' + pct + '%)');
    for (var g = 0; g < GROUPS.length; g++) {
      var items = itemsOf(GROUPS[g].id);
      lines.push('');
      lines.push('[' + GROUPS[g].label + ']');
      for (var i = 0; i < items.length; i++) {
        lines.push((map[items[i].id] ? '☑ ' : '☐ ') + items[i].text);
      }
    }
    lines.push('');
    lines.push('airpick-kr.github.io/travel.html#checklist');
    return lines.join('\n');
  }

  g.Checklist = {
    KEY: KEY,
    VERSION: VERSION,
    GROUPS: GROUPS,
    ITEMS: ITEMS,
    ids: ids,
    itemsOf: itemsOf,
    countDone: countDone,
    percent: percent,
    toggle: toggle,
    parse: parse,
    serialize: serialize,
    summaryText: summaryText
  };

  /* --------------------------------------------------------------- 화면 연결 */
  var state = { done: {} };

  function el(id) {
    return typeof document === 'undefined' ? null : document.getElementById(id);
  }

  function store() {
    try {
      return g.localStorage || null;
    } catch (err) {
      return null;
    }
  }

  function esc(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function save() {
    var storage = store();
    if (!storage) return;
    try {
      storage.setItem(KEY, serialize(state.done));
    } catch (err) { /* 저장 공간이 막힌 브라우저에서는 조용히 넘어갑니다. */ }
  }

  function load() {
    var storage = store();
    if (!storage) return {};
    try {
      return parse(storage.getItem(KEY));
    } catch (err) {
      return {};
    }
  }

  function renderProgress() {
    var total = ITEMS.length;
    var done = countDone(state.done);
    var text = el('cl-progress');
    if (text) text.textContent = done + ' / ' + total + ' 완료';
    var bar = el('cl-bar');
    if (bar) {
      bar.style.width = percent(state.done) + '%';
      bar.parentNode.setAttribute('aria-valuenow', String(percent(state.done)));
    }
    var reset = el('cl-reset');
    if (reset) reset.disabled = done === 0;
  }

  function renderGroups() {
    var box = el('cl-groups');
    if (!box) return;
    box.innerHTML = GROUPS.map(function (group) {
      var items = itemsOf(group.id);
      var done = items.filter(function (item) { return state.done[item.id]; }).length;
      var rows = items.map(function (item) {
        var checked = !!state.done[item.id];
        var hintId = 'cl-hint-' + item.id;
        return '' +
          '<li class="cl__item' + (checked ? ' is-done' : '') + '">' +
            '<label class="cl__label">' +
              '<input type="checkbox" class="cl__check" data-cl-id="' + esc(item.id) + '"' +
                (checked ? ' checked' : '') + ' aria-describedby="' + hintId + '" />' +
              '<span class="cl__text">' + esc(item.text) + '</span>' +
            '</label>' +
            '<p class="cl__hint" id="' + hintId + '">' + esc(item.hint) + '</p>' +
          '</li>';
      }).join('');
      return '' +
        '<section class="cl__group" aria-labelledby="cl-g-' + esc(group.id) + '">' +
          '<div class="cl__head">' +
            '<h3 class="cl__title" id="cl-g-' + esc(group.id) + '">' + esc(group.label) + '</h3>' +
            '<span class="cl__count">' + done + ' / ' + items.length + '</span>' +
          '</div>' +
          '<p class="cl__caption">' + esc(group.caption) + '</p>' +
          '<ul class="cl__list">' + rows + '</ul>' +
        '</section>';
    }).join('');
  }

  function render() {
    renderGroups();
    renderProgress();
  }

  function setShareStatus(msg) {
    var node = el('cl-copy-status');
    if (node) node.textContent = msg || '';
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      if (ta.setSelectionRange) ta.setSelectionRange(0, text.length);
      var ok = !!document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function copyChecklist() {
    var text = summaryText(state.done);
    function done(ok) {
      setShareStatus(ok
        ? '출국 체크리스트를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 체크리스트를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) g.AirPickShare.copyText(text, done);
    else done(legacyCopy(text));
  }

  function shareChecklist() {
    var text = summaryText(state.done);
    function done(result) {
      setShareStatus(result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 체크리스트를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 체크리스트를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 출국 D-day 체크리스트', text: text }, done);
    } else {
      var ok = legacyCopy(text);
      done(ok ? 'copied' : 'failed');
    }
  }

  function init() {
    var box = el('cl-groups');
    if (!box) return;
    state.done = load();
    render();

    box.addEventListener('change', function (event) {
      var target = event.target;
      if (!target || !target.getAttribute || !target.getAttribute('data-cl-id')) return;
      state.done = toggle(state.done, target.getAttribute('data-cl-id'));
      save();
      render();
    });

    var reset = el('cl-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        state.done = {};
        save();
        setShareStatus('');
        render();
      });
    }
    var copyBtn = el('cl-copy');
    if (copyBtn) copyBtn.addEventListener('click', copyChecklist);
    var shareBtn = el('cl-share');
    if (shareBtn) shareBtn.addEventListener('click', shareChecklist);
  }

  g.ChecklistUI = { init: init, render: render, state: state, copyChecklist: copyChecklist, shareChecklist: shareChecklist };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
