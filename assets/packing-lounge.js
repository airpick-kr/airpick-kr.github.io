/* =========================================================================
   에어픽(AirPick) · 스마트 패킹 & 공항 라운지·편의시설 가이드
   -------------------------------------------------------------------------
   · 순수 데이터·로직(PackingLounge)과 화면 연결(PackingLoungeUI)을 분리합니다.
     데이터와 계산은 tests/packing-lounge.test.js 에서 검증합니다.
   · 스마트 패킹
       - 여행 성격(일본·동남아·미주/유럽·겨울·휴양) + 일수(2·3·5·7·10·14일)
         선택에 따라 체크리스트를 자동으로 만듭니다.
       - 체크 상태와 선택은 브라우저(airpick.packing.v1)에만 저장합니다.
       - 기내·위탁 반입 판정은 assets/baggage.js 의 품목 데이터(54종)를
         '기내만 가능 / 위탁만 가능 / 둘 다 가능 / 반입 금지' 네 갈래로 묶어
         검색·필터로 보여 줍니다.
       - 2026-04-20 시행 ICAO·국토교통부 보조배터리 기준 반영:
         기내 휴대만, 1인 2개, 개당 160Wh 이하, 100Wh 초과~160Wh는 항공사 승인,
         160Wh 초과는 기내·위탁 모두 반입 금지, 기내 충전·사용 금지.
   · 공항 라운지·편의시설 (2026-12-18 확인)
       - 인천공항 T1·탑승동·T2, 김포, 김해의 주요 라운지와 휴식·샤워·키즈·약국·
         의료·충전 시설을 터미널·종류 필터와 검색으로 비교합니다.
       - 인천공항 공용 샤워실은 공식 시설 안내상 '유료 샤워실'(일반 15,000원·
         환승 7,000원/30분, 05:00~23:00)이며, 냅존·퍼블릭 라운지·릴렉스존은
         무료(24시간, 출국심사 후 4층)입니다. 약국·의료센터는 24시간이 아닙니다.
       - 운영시간·제휴 조건은 고지 없이 바뀔 수 있어 결과마다 '출국 전 재확인'을
         함께 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  /* ================================================================ 스마트 패킹 */
  var KEY = 'airpick.packing.v1';
  var VERSION = 1;

  var PROFILES = [
    { id: 'japan', label: '일본', caption: '짧은 거리·도심 이동·많이 걷기' },
    { id: 'seasia', label: '동남아', caption: '덥고 습한 날씨·모기·물놀이' },
    { id: 'west', label: '미주·유럽', caption: '장거리·환승·기온차' },
    { id: 'winter', label: '겨울', caption: '영하·눈·한파' },
    { id: 'resort', label: '휴양', caption: '리조트·비치·수영' }
  ];

  var DAYS = [2, 3, 5, 7, 10, 14];

  var GROUPS = [
    { id: 'essentials', label: '필수·서류', caption: '여권부터 보험·결제까지' },
    { id: 'tech', label: '전자기기·가방', caption: '배터리 규정을 꼭 확인하세요' },
    { id: 'clothes', label: '의류·세면', caption: '일수와 날씨에 맞춰' },
    { id: 'local', label: '현지 맞춤·건강', caption: '목적지에서 필요한 것' }
  ];

  var ITEMS = [
    /* ---------------------------------------------------- 필수·서류 */
    { id: 'passport', group: 'essentials', text: '여권 — 유효기간 6개월 이상 확인', hint: '도착일 기준 6개월 이상 남았는지 확인하고, 사진면을 휴대폰에 저장하세요.' },
    { id: 'ticket', group: 'essentials', text: '항공권 e-티켓·탑승권(오프라인 저장)', hint: '공항 와이파이가 느릴 때를 대비해 PDF·화면 캡처로도 저장하세요.' },
    { id: 'visa', group: 'essentials', text: '비자·전자입국신고(Visit Japan Web·ESTA·ETA 등) 확인', hint: '무비자라도 전자허가·도착신고가 필요한 나라가 있습니다. 승인 화면이나 QR을 저장하세요.' },
    { id: 'insurance', group: 'essentials', text: '여행자보험 가입·증권 저장(휴대폰 파손 담보 확인)', hint: '카드 부가보험이 있다면 보장 항목과 한도를 먼저 확인하세요.' },
    { id: 'wallet', group: 'essentials', text: '지갑·신용카드·현지 통화 소액', hint: '해외결제 수수료와 ATM 수수료를 비교하고, 현금은 시내에서 환전하는 편이 유리한 경우가 많습니다.' },
    { id: 'esim', group: 'essentials', text: 'eSIM·유심 구입 또는 로밍 요금제 확인', hint: 'eSIM은 출국 전에 설치하고 활성화는 도착 후에 하세요.' },
    { id: 'healthkit', group: 'essentials', text: '상비약 — 감기약·소화제·진통제·멀미약·밴드', hint: '액체약은 100ml 규정에 걸리니 위탁 가방에 넣는 편이 편합니다. 처방약은 영문 소견서를 챙기세요.' },
    { id: 'emergency', group: 'essentials', text: '긴급 연락처·대사관 번호·보험 청구 번호 저장', hint: '여권 분실 시 대사관과 항공사 연락처를 휴대폰에 저장하세요.' },
    { id: 'home', group: 'essentials', text: '집 열쇠·도어락 비밀번호 확인, 가스·전기 끄기', hint: '장기 여행이면 귀국 후 바로 쓸 집 물품과 택배 일정도 확인하세요.' },

    /* ---------------------------------------------------- 전자기기·가방 */
    { id: 'powerbank', group: 'tech', text: '보조배터리 — 기내 가방에 (1인 2개·160Wh 이하)', hint: '2026년 4월 20일 시행 ICAO·국토부 기준입니다. 위탁 불가, 100Wh 초과~160Wh는 항공사 사전 승인, 160Wh 초과는 반입 금지입니다. 단자를 절연하고 몸이나 좌석 앞주머니에 보관하세요. 기내 충전·사용은 금지입니다.' },
    { id: 'charger', group: 'tech', text: '휴대폰 충전기·케이블(여분 1개)', hint: '멀티 케이블과 보조배터리 충전용 케이블을 함께 챙기세요.' },
    { id: 'adapter', group: 'tech', text: '변환 플러그·멀티어댑터', hint: '일본은 100V·A형, 미국은 110~120V·A/B형, 유럽은 230V·C/F형, 베트남·태국은 220V입니다. 멀티어댑터 1개면 대부분 해결됩니다.' },
    { id: 'camera', group: 'tech', text: '카메라·여분 배터리·메모리카드', hint: '여분 리튬배터리는 기내 휴대만 가능하고 100Wh를 넘으면 항공사 승인이 필요합니다.' },
    { id: 'earbuds', group: 'tech', text: '이어폰·노이즈캔슬링 헤드폰', hint: '장거리 비행이면 유선 연결 어댑터도 함께 챙기세요.' },
    { id: 'laptop', group: 'tech', text: '노트북·태블릿(기내 휴대)', hint: '위탁하면 파손·분실 위험이 있어 기내 휴대를 권장합니다.', when: function (p, d) { return p === 'west' || d >= 5; } },
    { id: 'liquids', group: 'tech', text: '기내 액체류 — 100ml 이하 용기, 1L 지퍼백 1개', hint: '용기 표시 용량이 100ml 이하여야 합니다. 200ml 용기에 절반만 담아도 반입되지 않습니다.' },
    { id: 'neckpillow', group: 'tech', text: '목베개·안대·귀마개', hint: '장거리·야간 비행에서 수면에 도움이 됩니다.', when: function (p, d) { return p === 'west' || d >= 7; } },
    { id: 'waterproof', group: 'tech', text: '방수팩·휴대폰 방수케이스', hint: '물놀이·우천 시 휴대폰과 지갑을 보호하세요.', when: function (p) { return p === 'seasia' || p === 'resort'; } },

    /* ---------------------------------------------------- 의류·세면 */
    { id: 'clothes-short', group: 'clothes', text: '옷 2~3벌 + 속옷·양말 3일치', hint: '2~3일 일정은 기내 가방만으로 갈 수 있는지 항공사 기내 수하물 규격을 먼저 확인하세요.', when: function (p, d) { return d <= 4; } },
    { id: 'clothes-mid', group: 'clothes', text: '옷 3~4벌 + 속옷·양말 5일치', hint: '중간에 한 번 세탁하면 7일도 가볍게 다닐 수 있습니다.', when: function (p, d) { return d >= 5 && d <= 7; } },
    { id: 'clothes-long', group: 'clothes', text: '옷 4~5벌 + 속옷·양말 7일치 + 세탁 계획', hint: '8일 이상이면 세탁 세제 시트나 접이식 세탁망을 챙기면 짐이 확 줄어듭니다.', when: function (p, d) { return d >= 8; } },
    { id: 'laundry', group: 'clothes', text: '세탁 세제 시트·접이식 세탁망', hint: '세탁실·빨래방을 이용할 계획이면 동전·결제 수단도 확인하세요.', when: function (p, d) { return d >= 7; } },
    { id: 'shoes', group: 'clothes', text: '편하게 많이 걸을 수 있는 운동화', hint: '새 신발보다는 길이 든 신발이 안전합니다.' },
    { id: 'outer', group: 'clothes', text: '얇은 겉옷·카디건(냉방·기온차 대비)', hint: '동남아도 실내 냉방이 강하고, 비행기 안은 서늘합니다.', when: function (p) { return p !== 'winter'; } },
    { id: 'toiletries', group: 'clothes', text: '칫솔·치약(100g 이하)·세면도구', hint: '치약·젤류는 100ml(g) 이하만 기내 지퍼백에 담을 수 있습니다.' },

    /* ---------------------------------------------------- 현지 맞춤·건강 */
    { id: 'jp-ic', group: 'local', text: '일본 교통 IC카드(Suica·ICOCA) 또는 모바일 교통카드', hint: '휴대폰 지갑에 넣으면 충전·개찰이 빠릅니다. 현금 충전이 필요한 경우가 있습니다.', when: function (p) { return p === 'japan'; } },
    { id: 'jp-cash', group: 'local', text: '엔화 현금(소액 동전 포함)', hint: '작은 식당·신사·노포는 카드 결제가 안 되는 곳이 있습니다.', when: function (p) { return p === 'japan'; } },
    { id: 'jp-umbrella', group: 'local', text: '접이식 우산', hint: '갑작스러운 비가 잦습니다.', when: function (p) { return p === 'japan'; } },
    { id: 'jp-vjw', group: 'local', text: 'Visit Japan Web 입국·세관 QR 저장', hint: '입국심사와 세관신고 QR을 미리 발급받아 화면 캡처해 두세요.', when: function (p) { return p === 'japan'; } },

    { id: 'sea-mosquito', group: 'local', text: '모기기피제·모기향', hint: '뎅기열 등 위험이 있는 지역이 있으니 여행 전 외교부 해외안전여행을 확인하세요.', when: function (p) { return p === 'seasia'; } },
    { id: 'sea-stomach', group: 'local', text: '지사제·전해질(이온음료 가루)', hint: '물·얼음은 조심하고, 생수는 밀봉된 병으로 마시세요.', when: function (p) { return p === 'seasia'; } },
    { id: 'sea-rain', group: 'local', text: '우비·접이식 우산', hint: '스콜이 짧고 강하게 옵니다.', when: function (p) { return p === 'seasia'; } },
    { id: 'sea-clothes', group: 'local', text: '통풍 잘되는 옷·긴팔 1장', hint: '실내 냉방과 모기 대비에 긴팔 한 장이 유용합니다.', when: function (p) { return p === 'seasia'; } },
    { id: 'sea-sun', group: 'local', text: '선크림·모자', hint: '자외선이 강합니다. 선스프레이도 100ml 이하만 기내에 됩니다.', when: function (p) { return p === 'seasia'; } },

    { id: 'west-meds', group: 'local', text: '처방약 영문 소견서·복용 중인 약 목록', hint: '마약류·향정신성 성분은 국가별 반입 규정이 다릅니다.', when: function (p) { return p === 'west'; } },
    { id: 'west-transit', group: 'local', text: '환승 공항·수하물 직송·도착 터미널 확인', hint: '환승 시간과 수하물이 최종 목적지까지 연결되는지 확인하세요.', when: function (p) { return p === 'west'; } },
    { id: 'west-weight', group: 'local', text: '위탁 23kg 개수제·기내 수하물 무게 확인', hint: '미주·유럽 노선은 23kg 개수제가 많습니다. 항공사 비교표에서 확인하세요.', when: function (p) { return p === 'west'; } },
    { id: 'west-tip', group: 'local', text: '달러·유로 현금 소액과 팁 문화 확인', hint: '호텔·식당 팁과 세금 별도 표시 여부를 확인하세요.', when: function (p) { return p === 'west'; } },

    { id: 'win-coat', group: 'local', text: '패딩·방풍 재킷', hint: '현지 기온과 바람을 확인하고, 입고 타면 캐리어 공간을 아낍니다.', when: function (p) { return p === 'winter'; } },
    { id: 'win-base', group: 'local', text: '내복·보온 레이어(상하)', hint: '기모 내의 2세트를 챙기면 체감이 다릅니다.', when: function (p) { return p === 'winter'; } },
    { id: 'win-acc', group: 'local', text: '장갑·목도리·귀마개·털모자', hint: '바람이 부는 날은 장갑과 목도리만으로 체감이 크게 달라집니다.', when: function (p) { return p === 'winter'; } },
    { id: 'win-shoes', group: 'local', text: '방수·미끄럼 방지 신발과 두꺼운 양말', hint: '눈·얼음 길에서는 바닥 무늬가 있는 신발이 안전합니다.', when: function (p) { return p === 'winter'; } },
    { id: 'win-care', group: 'local', text: '보습 크림·립밤·핸드크림', hint: '건조한 실내·기내에서 피부가 트기 쉽습니다.', when: function (p) { return p === 'winter'; } },
    { id: 'win-hotpack', group: 'local', text: '핫팩·손난로', hint: '충전식 손난로는 리튬배터리 내장이라 기내 휴대만 가능하고 위탁은 안 됩니다. 일회용 핫팩은 항공사별로 제한이 있을 수 있습니다.', when: function (p) { return p === 'winter'; } },

    { id: 'resort-swim', group: 'local', text: '수영복·래시가드', hint: '리조트 수영장·바다용으로 여분 1벌 있으면 좋습니다.', when: function (p) { return p === 'resort' || p === 'seasia'; } },
    { id: 'resort-beach', group: 'local', text: '샌들·아쿠아슈즈·모자·선글라스', hint: '모래·물가에서는 미끄러지지 않는 샌들이 편합니다.', when: function (p) { return p === 'resort'; } },
    { id: 'resort-sun', group: 'local', text: '선크림·애프터선', hint: '자외선이 강한 지역에서는 물놀이 후에도 자주 발라 주세요.', when: function (p) { return p === 'resort'; } },
    { id: 'resort-shuttle', group: 'local', text: '리조트 셔틀·체크인 시간 확인', hint: '공항에서 리조트까지 셔틀 시간과 체크인 마감 시간을 확인하세요.', when: function (p) { return p === 'resort'; } }
  ];

  function profileById(id) {
    for (var i = 0; i < PROFILES.length; i++) {
      if (PROFILES[i].id === id) return PROFILES[i];
    }
    return null;
  }

  function normalizeDays(days) {
    var n = parseInt(days, 10);
    if (!n || n < 1) return 7;
    if (n > 30) n = 30;
    return n;
  }

  /* 여행 성격과 일수에 맞는 체크리스트 항목을 순서대로 돌려줍니다. */
  function buildChecklist(profileId, days) {
    var profile = profileById(profileId) ? profileId : 'japan';
    var n = normalizeDays(days);
    var list = [];
    for (var i = 0; i < ITEMS.length; i++) {
      var item = ITEMS[i];
      if (item.when && !item.when(profile, n)) continue;
      list.push(item);
    }
    return list;
  }

  function groupChecklist(items) {
    var list = items || [];
    var groups = [];
    for (var i = 0; i < GROUPS.length; i++) {
      var group = { group: GROUPS[i], items: [] };
      for (var j = 0; j < list.length; j++) {
        if (list[j].group === GROUPS[i].id) group.items.push(list[j]);
      }
      if (group.items.length) groups.push(group);
    }
    return groups;
  }

  function countDone(items, done) {
    var map = done || {};
    var count = 0;
    for (var i = 0; i < (items || []).length; i++) {
      if (map[items[i].id]) count++;
    }
    return count;
  }

  function percent(items, done) {
    if (!items || !items.length) return 0;
    return Math.round((countDone(items, done) / items.length) * 100);
  }

  function toggle(done, id) {
    var next = {};
    var map = done || {};
    for (var key in map) {
      if (Object.prototype.hasOwnProperty.call(map, key)) next[key] = map[key];
    }
    if (next[id]) delete next[id];
    else next[id] = true;
    return next;
  }

  function parseState(raw) {
    var fallback = { profile: 'japan', days: 7, done: {}, query: '', verdict: 'all' };
    if (!raw) return fallback;
    try {
      var data = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!data || typeof data !== 'object') return fallback;
      return {
        profile: profileById(data.profile) ? data.profile : fallback.profile,
        days: DAYS.indexOf(parseInt(data.days, 10)) >= 0 ? parseInt(data.days, 10) : fallback.days,
        done: data.done && typeof data.done === 'object' ? data.done : {},
        query: '',
        verdict: 'all'
      };
    } catch (err) {
      return fallback;
    }
  }

  function serializeState(state) {
    var s = state || {};
    return JSON.stringify({
      v: VERSION,
      profile: profileById(s.profile) ? s.profile : 'japan',
      days: normalizeDays(s.days),
      done: s.done && typeof s.done === 'object' ? s.done : {}
    });
  }

  /* ============================================================ 반입 판정기 */
  var VERDICTS = [
    { id: 'all', label: '전체' },
    { id: 'carry', label: '기내만 가능' },
    { id: 'checked', label: '위탁만 가능' },
    { id: 'both', label: '둘 다 가능' },
    { id: 'banned', label: '반입 금지' }
  ];

  var VERDICT_LABEL = {
    carry: '기내만 가능',
    checked: '위탁만 가능',
    both: '둘 다 가능',
    banned: '반입 금지'
  };

  var VERDICT_NOTE = {
    carry: '위탁 수하물에는 넣을 수 없고 기내 휴대만 됩니다. 조건이 있으면 항공사 안내를 확인하세요.',
    checked: '기내에는 들고 탈 수 없고 위탁 수하물로 부쳐야 합니다.',
    both: '기내·위탁 모두 가능합니다. “조건부”가 붙은 품목은 본문의 주의 조건을 확인하세요.',
    banned: '기내·위탁 모두 반입할 수 없습니다.'
  };

  var POWERBANK_RULE = {
    effective: '2026-04-20',
    maxWh: 160,
    approvalOverWh: 100,
    maxCount: 2,
    inCabinOnly: true,
    chargingBanned: true,
    note: '2026년 4월 20일 시행 ICAO·국토교통부 기준 — 보조배터리는 위탁 불가·기내 휴대만, 1인 2개, 개당 160Wh 이하. 100Wh 초과~160Wh는 항공사 사전 승인, 160Wh 초과는 반입 금지. 기내에서 충전하거나 다른 기기를 충전하는 데 쓰는 것도 금지됩니다.'
  };

  /* 품목의 기내·위탁 가능 여부를 네 갈래 판정으로 묶습니다. */
  function verdictOf(item) {
    if (!item) return '';
    var c = item.carry;
    var k = item.checked;
    if (c === 'no' && k === 'no') return 'banned';
    if (k === 'no') return 'carry';
    if (c === 'no') return 'checked';
    return 'both';
  }

  /* 조건부(COND) 표시가 있는지 알려 줍니다. */
  function isConditional(item) {
    return !!item && (item.carry === 'cond' || item.checked === 'cond');
  }

  function packingSource() {
    return (g.Baggage && g.Baggage.ITEMS) ? g.Baggage.ITEMS : [];
  }

  function packNormalize(text) {
    if (g.Baggage && g.Baggage.normalize) return g.Baggage.normalize(text);
    return String(text || '').toLowerCase().replace(/[\s\-_·/]/g, '');
  }

  function packHaystack(item) {
    var parts = [item.name].concat(item.aliases || []);
    return packNormalize(parts.join(' '));
  }

  function searchPacking(options) {
    var opts = options || {};
    var verdict = opts.verdict && opts.verdict !== 'all' ? opts.verdict : '';
    var tokens = packNormalize(opts.query).split(/\s+/).filter(function (token) { return !!token; });
    var source = packingSource();
    var list = [];
    for (var i = 0; i < source.length; i++) {
      var item = source[i];
      var v = verdictOf(item);
      if (verdict && v !== verdict) continue;
      if (tokens.length) {
        var hay = packHaystack(item);
        var matched = true;
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) === -1) { matched = false; break; }
        }
        if (!matched) continue;
      }
      list.push(item);
    }
    return list;
  }

  function countByVerdict() {
    var counts = { all: 0, carry: 0, checked: 0, both: 0, banned: 0 };
    var source = packingSource();
    for (var i = 0; i < source.length; i++) {
      var v = verdictOf(source[i]);
      counts[v] += 1;
      counts.all += 1;
    }
    return counts;
  }

  /* ====================================================== 공항 라운지·편의시설 */
  var LOUNGE_TERMINALS = [
    { id: 'ICN:T1', airport: 'ICN', label: '인천 T1', caption: '제1여객터미널 본관' },
    { id: 'ICN:CON', airport: 'ICN', label: '인천 탑승동', caption: '101~132번 게이트' },
    { id: 'ICN:T2', airport: 'ICN', label: '인천 T2', caption: '제2여객터미널' },
    { id: 'GMP', airport: 'GMP', label: '김포', caption: '국제선·국내선' },
    { id: 'PUS', airport: 'PUS', label: '김해', caption: '국제선·국내선' }
  ];

  var LOUNGE_KINDS = [
    { id: 'all', label: '전체' },
    { id: 'lounge', label: '라운지' },
    { id: 'rest', label: '휴식·수면' },
    { id: 'shower', label: '샤워실' },
    { id: 'kids', label: '키즈·수유' },
    { id: 'medical', label: '약국·의료' },
    { id: 'charge', label: '충전·인터넷' }
  ];

  var LOUNGE_KIND_LABEL = {
    lounge: '라운지',
    rest: '휴식·수면',
    shower: '샤워실',
    kids: '키즈·수유',
    medical: '약국·의료',
    charge: '충전·인터넷'
  };

  var LOUNGES = [
    /* ---------------------------------------------- 인천공항 제1여객터미널 */
    {
      id: 'icn-t1-skyhub-east', terminal: 'ICN:T1', kind: 'lounge', name: '스카이허브라운지 (동편)',
      place: '4층 면세지역 동편 환승구역, 11번 게이트 인근', hours: '24시간 (브레이크 21:30~22:00)',
      access: 'Priority Pass·LoungeKey·제휴 카드·현장 유료(성인 US$45·아동 US$19 기준)', phone: '032-743-4814',
      note: '새벽 출국·밤늦은 환승이면 24시간인 이곳이 먼저입니다. 음식·음료는 21:30에 마감하고, 최대 이용 시간은 카드·제휴사마다 다릅니다.'
    },
    {
      id: 'icn-t1-skyhub-west', terminal: 'ICN:T1', kind: 'lounge', name: '스카이허브라운지 (서편)',
      place: '4층 서편 환승구역, 42번 게이트 부근', hours: '24시간 (브레이크 21:30~22:00)',
      access: 'Priority Pass·LoungeKey·제휴 카드·현장 유료', phone: '032-743-4811',
      note: '42번 게이트 쪽 탑승구가 가깝습니다. 2026년 11월 임시 정비 시간 공지가 있었으니 심야 이용 전 전화로 확인하세요.'
    },
    {
      id: 'icn-t1-matina-east', terminal: 'ICN:T1', kind: 'lounge', name: '마티나 라운지 (동편)',
      place: '4층 면세지역 11번 게이트 부근', hours: '06:00~22:00 (식음료 21:30 마감)',
      access: 'Priority Pass·제휴 카드·현장 유료(성인 US$45·아동 US$19 기준)', phone: '032-743-3012',
      note: '라운지 안에 샤워실이 있습니다(20:00 마감, 대기 상황에 따라 조기 마감). 뷔페 식사가 목적이면 마티나, 심야라면 스카이허브를 고르세요.'
    },
    {
      id: 'icn-t1-matina-west', terminal: 'ICN:T1', kind: 'lounge', name: '마티나 라운지 (서편)',
      place: '4층 면세지역 43번 게이트 부근', hours: '06:00~22:00 (식음료 21:30 마감)',
      access: 'Priority Pass·제휴 카드·현장 유료', phone: '032-743-3006',
      note: '43번 게이트 쪽 탑승구가 가깝습니다.'
    },
    {
      id: 'icn-t1-asiana-center', terminal: 'ICN:T1', kind: 'lounge', name: '아시아나 비즈니스 라운지 (중앙)',
      place: '4층 면세지역 26번 게이트 부근', hours: '06:00~22:00',
      access: '아시아나항공·스타얼라이언스 비즈니스 클래스, 아시아나클럽 상위 회원', phone: '1588-8000',
      note: '항공사 라운지라 현장 결제로는 들어갈 수 없고 좌석 등급·회원 자격을 확인해야 합니다.'
    },
    {
      id: 'icn-t1-asiana-west', terminal: 'ICN:T1', kind: 'lounge', name: '아시아나 비즈니스 라운지 (서편)',
      place: '4층 면세지역 42번 게이트 부근', hours: '06:00~00:30',
      access: '아시아나항공·스타얼라이언스 비즈니스 클래스, 아시아나클럽 상위 회원', phone: '1588-8000',
      note: '본관 라운지 중 마감이 가장 늦은 편(00:30)입니다.'
    },
    {
      id: 'icn-t1-oneworld', terminal: 'ICN:T1', kind: 'lounge', name: '원월드 라운지',
      place: '4층 면세지역 28번 게이트 부근', hours: '05:30~01:30',
      access: '원월드 항공사 비즈니스·퍼스트 클래스, 원월드 상위 회원', phone: '032-744-6535',
      note: '원월드 소속 항공사(캐세이퍼시픽·JAL·아메리칸 등) 탑승객용입니다.'
    },
    {
      id: 'icn-t1-ke-other', terminal: 'ICN:T1', kind: 'lounge', name: 'KE 라운지 (외항사)',
      place: '4층 면세지역 28번 게이트 부근', hours: '06:30~21:30 (일요일 06:00~21:30)',
      access: '대한항공 프레스티지·모닝캄 등 상위 회원, 스카이팀 엘리트 회원', phone: '1588-2001',
      note: '대한항공 직영 라운지는 제2터미널에 있습니다. 이곳은 T1 외항사용입니다.'
    },

    /* ---------------------------------------------- 인천공항 탑승동 */
    {
      id: 'icn-con-skyhub', terminal: 'ICN:CON', kind: 'lounge', name: '스카이허브라운지 (탑승동)',
      place: '탑승동 4층 중앙, 115번 게이트 맞은편 위층', hours: '06:00~22:00 (입장 마감 21:30)',
      access: 'Priority Pass·제휴 카드·현장 유료', phone: '032-743-4816',
      note: '탑승동 라운지는 24시간이 아닙니다. 셔틀트레인으로 탑승동에 건너오면 본관으로 돌아갈 수 없으니, 본관 라운지를 쓸 계획이면 열차를 타기 전에 들르세요.'
    },

    /* ---------------------------------------------- 인천공항 제2여객터미널 */
    {
      id: 'icn-t2-skyhub-west', terminal: 'ICN:T2', kind: 'lounge', name: '스카이허브라운지 (서편)',
      place: '4층 서편 환승구역, 231번 게이트 인근', hours: '24시간 (브레이크 21:30~22:00)',
      access: 'Priority Pass·LoungeKey·제휴 카드·현장 유료(US$39~)', phone: '032-743-4795',
      note: 'T2 서편 230번대 탑승구가 가깝습니다. 음식·음료는 21:30까지.'
    },
    {
      id: 'icn-t2-skyhub-east', terminal: 'ICN:T2', kind: 'lounge', name: '스카이허브라운지 (동편)',
      place: '4층 동편 환승구역, 268번 게이트 인근', hours: '24시간 (브레이크 21:30~22:00)',
      access: 'Priority Pass·LoungeKey·제휴 카드·현장 유료(US$39~)', phone: '032-743-4818',
      note: '2026년 11월 공지에는 22:00~06:00 정비 표기도 있어, 심야에는 당일 공항 안내를 확인하세요.'
    },
    {
      id: 'icn-t2-matina', terminal: 'ICN:T2', kind: 'lounge', name: '마티나 라운지',
      place: '4층 252번 게이트 맞은편', hours: '06:00~22:00 (식음료 21:30 마감)',
      access: 'Priority Pass·제휴 카드·현장 유료(성인 US$45)', phone: '032-743-5050',
      note: '252번 게이트 근처 에스컬레이터로 4층에 올라가 다리를 건너입니다.'
    },
    {
      id: 'icn-t2-matina-gold', terminal: 'ICN:T2', kind: 'lounge', name: '마티나 골드 라운지',
      place: '4층 249번 게이트 맞은편', hours: '06:00~22:00 (식음료 21:30 마감)',
      access: '더라운지·제휴 카드·현장 유료(성인 US$55·아동 US$22 기준). Priority Pass 불가', phone: '032-743-5060',
      note: '마티나보다 한 단계 위 라운지로 PP 카드는 들어갈 수 없습니다.'
    },
    {
      id: 'icn-t2-kal-prestige-west', terminal: 'ICN:T2', kind: 'lounge', name: '대한항공 프레스티지 라운지 (서편)',
      place: '248번 게이트 맞은편 위층(4F)', hours: '04:00~23:30',
      access: '대한항공 프레스티지·일등석, 모닝캄 프리미엄·밀리언 마일러, 스카이팀 엘리트 플러스', phone: '1588-2001',
      note: 'T2 라운지 중 문을 가장 일찍(04:00) 열고 늦게(23:30) 닫습니다. 수면실·샤워실 운영.'
    },
    {
      id: 'icn-t2-kal-prestige-garden-west', terminal: 'ICN:T2', kind: 'lounge', name: '대한항공 프레스티지 라운지 (가든 서편)',
      place: '218번 게이트 맞은편 위층(4F)', hours: '04:00~22:00',
      access: '대한항공 프레스티지·모닝캄 프리미엄·밀리언 마일러 등', phone: '1588-2001',
      note: '수면실·샤워실이 있습니다.'
    },
    {
      id: 'icn-t2-kal-prestige-garden-east', terminal: 'ICN:T2', kind: 'lounge', name: '대한항공 프레스티지 라운지 (가든 동편)',
      place: '281번 게이트 맞은편 위층(4F)', hours: '06:00~22:00',
      access: '대한항공 프레스티지·모닝캄 프리미엄·밀리언 마일러 등', phone: '1588-2001',
      note: '수면실·샤워실이 있습니다.'
    },
    {
      id: 'icn-t2-kal-prestige-east', terminal: 'ICN:T2', kind: 'lounge', name: '대한항공 프레스티지 라운지 (동편 좌·우측)',
      place: '253번 게이트 맞은편 위층(4F)', hours: '06:00~22:00',
      access: '대한항공 프레스티지·모닝캄 프리미엄·밀리언 마일러 등', phone: '1588-2001',
      note: '253번 게이트 맞은편에 좌측·우측 두 곳이 나란히 있습니다.'
    },
    {
      id: 'icn-t2-kal-first', terminal: 'ICN:T2', kind: 'lounge', name: '대한항공 일등석 라운지',
      place: '249번 게이트 맞은편 위층(4F)', hours: '06:00~23:00',
      access: '대한항공 일등석 승객 및 자격 회원', phone: '1588-2001',
      note: '249번 게이트 맞은편에는 마티나 골드 라운지도 함께 있습니다.'
    },
    {
      id: 'icn-t2-kal-miler', terminal: 'ICN:T2', kind: 'lounge', name: '대한항공 마일러 클럽',
      place: '248번 게이트 맞은편 위층(4F)', hours: '06:00~23:00',
      access: '대한항공 SKYPASS 회원 등급별 이용', phone: '1588-2001',
      note: '248번 게이트 맞은편에는 프레스티지 라운지(서편)도 있습니다.'
    },

    /* ---------------------------------------------- 김포공항 */
    {
      id: 'gmp-skyhub', terminal: 'GMP', kind: 'lounge', name: '스카이허브 라운지 (김포 국제선)',
      place: '국제선 3층 출국장 면세구역, 35번 게이트·R1 부근', hours: '06:30~20:00 (시설안내 20:10, 식음 19:30 마감)',
      access: 'Priority Pass·더라운지·제휴 카드·현장 유료(성인 US$45)', phone: '02-2667-0680',
      note: '김포 국제선에서 카드로 들어갈 수 있는 거의 유일한 라운지입니다. 한식·양식·베이커리·안마의자.'
    },
    {
      id: 'gmp-kal-intl', terminal: 'GMP', kind: 'lounge', name: '대한항공 라운지 (김포 국제선)',
      place: '국제선 4층 면세구역 (보안검색·출국심사 후)', hours: '06:30~20:00',
      access: '대한항공 프레스티지 승객, 모닝캄 프리미엄·밀리언 마일러, 스카이팀 엘리트 플러스', phone: '1588-2001',
      note: '20:00에 닫아 늦은 저녁 출발편은 이용이 어렵습니다.'
    },
    {
      id: 'gmp-asiana-intl', terminal: 'GMP', kind: 'lounge', name: '아시아나항공 라운지 (김포 국제선)',
      place: '국제선 4층 면세구역 (보안검색·출국심사 후)', hours: '06:30~20:00',
      access: '아시아나항공·스타얼라이언스 비즈니스 클래스, 아시아나클럽 상위 회원', phone: '1588-8000',
      note: '국제선 라운지는 4층에 있습니다.'
    },
    {
      id: 'gmp-kal-dom', terminal: 'GMP', kind: 'lounge', name: '대한항공 라운지 (김포 국내선)',
      place: '국내선 4층 보안검색 후', hours: '05:30~21:00',
      access: '대한항공 상위 클래스·회원', phone: '1588-2001',
      note: '국내선 청사에는 카드 제휴 라운지가 없습니다.'
    },
    {
      id: 'gmp-asiana-dom', terminal: 'GMP', kind: 'lounge', name: '아시아나항공 라운지 (김포 국내선)',
      place: '국내선 4층 보안검색 후', hours: '05:10~21:00',
      access: '아시아나항공 상위 회원', phone: '1588-8000',
      note: '국내선 청사에는 카드 제휴 라운지가 없습니다.'
    },

    /* ---------------------------------------------- 김해공항 */
    {
      id: 'pus-skyhub', terminal: 'PUS', kind: 'lounge', name: '스카이허브 라운지 (김해)',
      place: '국제선 2층 면세구역, 9~10번 게이트 사이', hours: '06:30~21:30 (푸드 21:00 마감)',
      access: 'Priority Pass·LoungeKey·더라운지·현장 유료(US$39~)', phone: '051-973-8680',
      note: '오래된 라운지로 접근성이 좋지만 성수기에는 붐빌 수 있습니다.'
    },
    {
      id: 'pus-n-skyhub', terminal: 'PUS', kind: 'lounge', name: 'N 스카이허브 라운지 (김해)',
      place: '국제선 2층 면세구역, 2~3번 게이트 부근', hours: '06:30~21:30',
      access: 'Priority Pass(최대 5시간)·현장 유료(US$45~)', phone: '051-973-8680',
      note: '2025년 4월 문을 연 90석 규모의 새 라운지입니다. 마사지 베드·프라이빗 존·식물성 메뉴존이 있고, 좌석마다 콘센트·USB가 있습니다.'
    },
    {
      id: 'pus-airbusan', terminal: 'PUS', kind: 'lounge', name: '에어부산 라운지 (김해)',
      place: '국제선 3층 출국장 (출국심사 후)', hours: '06:00~22:00',
      access: '에어부산 이용객·Priority Pass·LoungeKey·현장 구매(온라인 27,000원·현장 32,000원)', phone: '1666-3060',
      note: '김해 국제선 라운지 중 가장 일찍(06:00) 엽니다.'
    },
    {
      id: 'pus-kal', terminal: 'PUS', kind: 'lounge', name: '대한항공 라운지 (김해)',
      place: '국제선 3층 4번 게이트 인근', hours: '07:00~13:00 (Priority Pass 안내 기준)',
      access: '대한항공·스카이팀 운항편 승객, 대한항공 라운지 보너스(1인 4,000마일)', phone: '051-970-3226',
      note: 'Priority Pass 안내가 오전 시간대만 열려 있으니, 항공사 자격으로 갈 때는 대한항공 안내를 확인하세요.'
    },

    /* ---------------------------------------------- 인천 T1 편의시설 */
    {
      id: 'icn-t1-nap', terminal: 'ICN:T1', kind: 'rest', name: '냅존 (수면실·T1 동편)', cost: '무료',
      place: '4층 면세지역 동편 환승라운지', hours: '24시간', access: '출국심사 후 누구나 무료', phone: '1577-2600',
      note: '긴 의자형 수면 공간입니다. 예약 없이 이용하고, 자리는 현장 상황에 따라 달라집니다.'
    },
    {
      id: 'icn-t1-cozy', terminal: 'ICN:T1', kind: 'rest', name: '코지존 (T1 동편)', cost: '무료',
      place: '4층 면세지역 동편 환승라운지', hours: '24시간', access: '출국심사 후 무료', phone: '1577-2600',
      note: '냅존 옆 휴식 공간입니다.'
    },
    {
      id: 'icn-t1-refresh', terminal: 'ICN:T1', kind: 'rest', name: '리프레시존 (T1 동편)', cost: '무료',
      place: '4층 면세지역 동편 환승라운지', hours: '24시간', access: '출국심사 후 무료', phone: '1577-2600',
      note: '충전 시설이 있는 휴식 공간입니다.'
    },
    {
      id: 'icn-t1-relax', terminal: 'ICN:T1', kind: 'rest', name: '릴렉스존 (T1 서편)', cost: '무료',
      place: '4층 면세지역 서편 환승라운지', hours: '24시간', access: '출국심사 후 무료', phone: '1577-2600',
      note: '휴식 의자와 무료 휴대폰 충전이 함께 있습니다.'
    },
    {
      id: 'icn-t1-shower-east', terminal: 'ICN:T1', kind: 'shower', name: '유료 샤워실 (동편)', cost: '유료',
      place: '4층 면세지역 25번 게이트 부근 (동편 환승라운지)', hours: '05:00~23:00',
      access: '일반 15,000원·환승객 7,000원 (30분, 수건·어메니티 제공)', phone: '1577-2600',
      note: '공항 공식 분류는 “유료 샤워실”입니다. 과거 무료 샤워실 후기는 예전 기준이니 요금을 미리 확인하세요.'
    },
    {
      id: 'icn-t1-shower-west', terminal: 'ICN:T1', kind: 'shower', name: '유료 샤워실 (서편)', cost: '유료',
      place: '4층 면세지역 29번 게이트 부근 (서편 환승구역)', hours: '05:00~23:00',
      access: '일반 15,000원·환승객 7,000원 (30분)', phone: '1577-2600',
      note: '입장은 22:30까지입니다.'
    },
    {
      id: 'icn-t1-kids', terminal: 'ICN:T1', kind: 'kids', name: '어린이놀이시설 (키즈존)', cost: '무료',
      place: '3층 면세지역 9·11·14·41·45번 게이트 인근, 4층 동·서편 환승라운지', hours: '24시간',
      access: '무료', phone: '1577-2600',
      note: '3층과 4층 곳곳에 여러 곳이 있습니다. 유아휴게실(수유실)도 1·3·4층에 24시간 운영합니다.'
    },
    {
      id: 'icn-t1-pharmacy-annyeong', terminal: 'ICN:T1', kind: 'medical', name: '안녕약국 (면세지역)', cost: '',
      place: '3층 면세지역 28번 게이트 부근', hours: '06:00~22:00',
      access: '출국심사 후 이용', phone: '032-743-3453',
      note: '출국심사를 지난 뒤에도 살 수 있는 T1 면세지역 약국입니다. 24시간은 아닙니다.'
    },
    {
      id: 'icn-t1-pharmacy-skywell', terminal: 'ICN:T1', kind: 'medical', name: '스카이웰 약국', cost: '',
      place: '3층 일반지역 H 체크인카운터 부근', hours: '06:00~22:00',
      access: '출국심사 전 일반지역', phone: '032-743-3450',
      note: '체크인 전에 상비약을 사기 좋습니다.'
    },
    {
      id: 'icn-t1-pharmacy-star', terminal: 'ICN:T1', kind: 'medical', name: '더블유스토어 스타약국', cost: '',
      place: '3층 일반지역 G 체크인카운터 부근', hours: '06:00~22:00',
      access: '출국심사 전 일반지역', phone: '032-743-3828',
      note: '체크인 전에 들르기 좋습니다.'
    },
    {
      id: 'icn-t1-pharmacy-shinsegae', terminal: 'ICN:T1', kind: 'medical', name: '신세계약국', cost: '',
      place: '지하 1층 동편', hours: '07:00~20:30',
      access: '일반지역', phone: '032-743-3399',
      note: '공항의료센터(T1 지하 1층 동편)와 같은 편에 있어 처방 조제가 편합니다.'
    },
    {
      id: 'icn-t1-clinic', terminal: 'ICN:T1', kind: 'medical', name: '인하대병원 제1여객터미널 공항의료센터', cost: '',
      place: '지하 1층 동편', hours: '08:00~20:00 (12:00~13:00, 17:30~18:00 휴진)',
      access: '출국심사 전 일반지역 진료', phone: '032-743-3119',
      note: '24시간이 아닙니다. 응급이라고 판단되면 119에 전화하거나 공항 직원에게 알리세요.'
    },
    {
      id: 'icn-t1-charge', terminal: 'ICN:T1', kind: 'charge', name: '무료 충전·인터넷존 (T1)', cost: '무료',
      place: '4층 면세지역 25·29번 게이트 부근(릴렉스존·냅존), 3층 일반지역 곳곳', hours: '24시간',
      access: '무료', phone: '1577-2600',
      note: '릴렉스존·냅존 좌석에 콘센트·USB가 있습니다. 4층 25·29번 게이트 부근에는 인터넷 전용 키오스크도 있습니다.'
    },

    /* ---------------------------------------------- 인천 탑승동 편의시설 */
    {
      id: 'icn-con-pharmacy', terminal: 'ICN:CON', kind: 'medical', name: '성약국 (탑승동)', cost: '',
      place: '탑승동 3층 중앙부', hours: '06:00~22:00',
      access: '출국심사 후', phone: '032-743-6380',
      note: '탑승동에는 약국이 이곳 한 곳입니다.'
    },
    {
      id: 'icn-con-kids', terminal: 'ICN:CON', kind: 'kids', name: '어린이놀이시설 (탑승동)', cost: '무료',
      place: '탑승동 3층 110·121번 게이트 인근', hours: '24시간',
      access: '무료', phone: '1577-2600',
      note: '유아휴게실(수유실)은 3층 113·121번 게이트 인근에 있습니다.'
    },

    /* ---------------------------------------------- 인천 T2 편의시설 */
    {
      id: 'icn-t2-nap-east', terminal: 'ICN:T2', kind: 'rest', name: '냅존 (수면실·T2 동편)', cost: '무료',
      place: '4층 면세지역 268번 게이트 부근', hours: '24시간', access: '출국심사 후 무료', phone: '1577-2600',
      note: '예약 없이 무료로 이용합니다.'
    },
    {
      id: 'icn-t2-nap-west', terminal: 'ICN:T2', kind: 'rest', name: '냅존 (수면실·T2 서편)', cost: '무료',
      place: '4층 면세지역 231번 게이트 부근', hours: '24시간', access: '출국심사 후 무료', phone: '1577-2600',
      note: '패밀리 좌석이 마련된 구역도 있습니다.'
    },
    {
      id: 'icn-t2-public', terminal: 'ICN:T2', kind: 'rest', name: '퍼블릭 라운지 (T2 동·서편)', cost: '무료',
      place: '4층 면세지역 268·231번 게이트 부근', hours: '24시간', access: '출국심사 후 무료', phone: '1577-2600',
      note: '냅존 옆에 있는 무료 휴식 공간입니다.'
    },
    {
      id: 'icn-t2-shower-east', terminal: 'ICN:T2', kind: 'shower', name: '유료 샤워실 (T2 동편)', cost: '유료',
      place: '4층 면세지역 268번 게이트 부근', hours: '05:00~23:00',
      access: '일반 15,000원·환승객 7,000원 (30분)', phone: '1577-2600',
      note: '공식 분류는 “유료 샤워실”입니다.'
    },
    {
      id: 'icn-t2-shower-west', terminal: 'ICN:T2', kind: 'shower', name: '유료 샤워실 (T2 서편)', cost: '유료',
      place: '4층 면세지역 231번 게이트 부근', hours: '05:00~23:00',
      access: '일반 15,000원·환승객 7,000원 (30분)', phone: '1577-2600',
      note: '입장은 22:30까지입니다.'
    },
    {
      id: 'icn-t2-kids', terminal: 'ICN:T2', kind: 'kids', name: '어린이놀이시설 (T2)', cost: '무료',
      place: '3층 면세지역 232·243·256·266번 게이트 인근', hours: '24시간', access: '무료', phone: '1577-2600',
      note: '유아휴게실(수유실)도 1·2·3층과 패밀리라운지에 있습니다.'
    },
    {
      id: 'icn-t2-pharmacy-prime', terminal: 'ICN:T2', kind: 'medical', name: '프라임약국 (면세지역)', cost: '',
      place: '3층 면세지역 251번 게이트 맞은편', hours: '06:30~22:00', access: '출국심사 후', phone: '032-743-7230',
      note: 'T2 면세지역 약국입니다. 24시간은 아닙니다.'
    },
    {
      id: 'icn-t2-pharmacy-skypharm', terminal: 'ICN:T2', kind: 'medical', name: '스카이팜 약국', cost: '',
      place: '3층 출국장 중앙', hours: '05:30~21:30', access: '출국심사 전 일반지역', phone: '032-743-0020',
      note: '인천공항 약국 중 가장 일찍(05:30) 엽니다.'
    },
    {
      id: 'icn-t2-pharmacy-balance', terminal: 'ICN:T2', kind: 'medical', name: '밸런스약국', cost: '',
      place: '지하 1층 서편', hours: '07:00~21:00', access: '일반지역', phone: '',
      note: '공항의료센터(T2 지하 1층 서편)와 같은 편에 있어 처방 조제가 편합니다.'
    },
    {
      id: 'icn-t2-clinic', terminal: 'ICN:T2', kind: 'medical', name: '인하대병원 제2여객터미널 공항의료센터', cost: '',
      place: '지하 1층 서편', hours: '평일 08:30~19:00 · 주말·공휴일 08:30~15:00 (12:00~13:00 휴진)',
      access: '출국심사 전 일반지역 진료', phone: '032-743-7080',
      note: '24시간이 아닙니다. 응급이라고 판단되면 119에 전화하거나 공항 직원에게 알리세요.'
    },
    {
      id: 'icn-t2-charge', terminal: 'ICN:T2', kind: 'charge', name: '무료 충전·인터넷존 (T2)', cost: '무료',
      place: '4층 면세지역 268·231번 게이트 부근(냅존·퍼블릭 라운지)', hours: '24시간',
      access: '무료', phone: '1577-2600',
      note: '냅존·퍼블릭 라운지 좌석에 콘센트·USB가 있습니다.'
    },

    /* ---------------------------------------------- 김포공항 편의시설 */
    {
      id: 'gmp-kids-dom', terminal: 'GMP', kind: 'kids', name: '맘편한놀이터 (국내선 어린이놀이터)', cost: '무료',
      place: '국내선 3층 일반대합실 (보안검색 전)', hours: '06:00~21:00',
      access: '만 7세 이하 미취학 아동·보호자 동반, 무료 (동시 15명 제한)', phone: '',
      note: '탑승권이 없어도 이용할 수 있고, 음식 반입은 안 됩니다. 보안검색 전이니 이용 시간을 넉넉히 남기세요.'
    },
    {
      id: 'gmp-kids-intl', terminal: 'GMP', kind: 'kids', name: '어린이놀이터 (국제선)', cost: '무료',
      place: '국제선 3층', hours: '항공기 운항 시간대', access: '보호자 동반, 무료', phone: '',
      note: '음식물 반입은 안 됩니다.'
    },
    {
      id: 'gmp-pharmacy-intl', terminal: 'GMP', kind: 'medical', name: '국제공항약국', cost: '',
      place: '국제선 3층 출국장 옆 (일반지역)', hours: '06:30~19:00 (자료에 따라 07:00~21:00 표기)',
      access: '출국심사 전 일반지역', phone: '02-2664-1350',
      note: '운영시간이 자료마다 달라 이른 아침·저녁에는 전화로 확인하세요. 김포 국제선은 출국심사 후 약국이 없습니다.'
    },
    {
      id: 'gmp-pharmacy-dom', terminal: 'GMP', kind: 'medical', name: '웰케어 국내선 약국', cost: '',
      place: '국내선 3층 일반구역', hours: '07:00~21:00', access: '보안검색 전 일반구역', phone: '02-2663-3898',
      note: '2026년 10월 새로 등록된 약국입니다. 예전 안내의 “웰빙 국내선 약국”과 같은 자리입니다.'
    },
    {
      id: 'gmp-charge', terminal: 'GMP', kind: 'charge', name: '무료 충전소 (김포)', cost: '무료',
      place: '국제선 3층 34~35번 게이트 사이·1층 입국장 인근, 국내선 1층·2·3층 대합실', hours: '운영시간 표기 없음',
      access: '무료', phone: '1661-2626',
      note: '충전대 위치는 공항공사 안내 기준입니다. 국제선은 4층에 콘센트가 많은 편입니다.'
    },
    {
      id: 'gmp-nursery', terminal: 'GMP', kind: 'kids', name: '유아휴게실 (수유실·김포)', cost: '무료',
      place: '국제선 3층 35·38번 탑승구 인근·4층, 국내선 1·3층', hours: '운영시간 현장 확인',
      access: '무료', phone: '1661-2626',
      note: '기저귀 갈이대·세면대·정수기·소파가 있습니다.'
    },

    /* ---------------------------------------------- 김해공항 편의시설 */
    {
      id: 'pus-kids', terminal: 'PUS', kind: 'kids', name: '어린이 놀이터 (김해 국제선)', cost: '무료',
      place: '국제선 3층 출국심사 후 (격리구역)', hours: '06:00~23:00', access: '무료', phone: '1661-2626',
      note: '놀이터 안에 무료 휴대폰 충전 시설이 있습니다.'
    },
    {
      id: 'pus-charge', terminal: 'PUS', kind: 'charge', name: '무료 충전소 (김해)', cost: '무료',
      place: '국제선 2층 출국장 안 3·8·10번 탑승구 인근, 9번 탑승구 인근 노트북 충전석', hours: '운영시간 표기 없음',
      access: '무료', phone: '1661-2626',
      note: '케이블·어댑터는 직접 챙기는 편이 안전합니다. 1층 중앙 관광안내카운터 부근에도 충전소가 있습니다.'
    },
    {
      id: 'pus-pharmacy', terminal: 'PUS', kind: 'medical', name: '누가 약국 (김해 국제선)', cost: '',
      place: '국제선 2층 (보안검색 전)', hours: '05:30~20:30', access: '출국심사 전 일반지역', phone: '051-973-7022',
      note: '출국심사 후에는 약국이 없으니 수속 전에 들르세요.'
    },
    {
      id: 'pus-clinic', terminal: 'PUS', kind: 'medical', name: '김해국제공항의원', cost: '',
      place: '국내선 1층 서편', hours: '09:00~18:00', access: '일반지역 진료', phone: '051-974-2888',
      note: '국제선 청사에는 별도 진료 시설이 확인되지 않습니다. 응급은 119.'
    },
    {
      id: 'pus-nursery', terminal: 'PUS', kind: 'kids', name: '유아휴게실 (수유실·김해)', cost: '무료',
      place: '국제선 3층 KT 로밍센터 근처(보안검색 전)·2층 4번 탑승구 근처(보안검색 후)', hours: '운영시간 현장 확인',
      access: '무료', phone: '1661-2626',
      note: '세면대와 앉아 쉴 공간이 마련되어 있습니다.'
    }
  ];

  var LOUNGE_NOTES = {
    updated: '2026-12-18',
    shower: '인천공항 공용 샤워실은 2026년 12월 공식 시설 안내 기준 “유료 샤워실”(일반 15,000원·환승객 7,000원, 30분, 05:00~23:00)입니다. 무료라는 예전 후기는 과거 기준이니 참고만 하세요.',
    night: '인천공항 24시간 라운지는 T1 스카이허브 동·서편, T2 스카이허브 동·서편뿐입니다(21:30~22:00 정비). 탑승동 스카이허브와 마티나·대한항공 라운지는 22:00 전후에 마감합니다.',
    pharmacy: '인천공항 약국은 05:30~22:00, 공항의료센터는 08:00~20:00(터미널별 상이)으로 24시간 운영하지 않습니다. 심야 응급 상황은 119입니다.'
  };

  function terminalById(id) {
    for (var i = 0; i < LOUNGE_TERMINALS.length; i++) {
      if (LOUNGE_TERMINALS[i].id === id) return LOUNGE_TERMINALS[i];
    }
    return null;
  }

  function kindById(id) {
    for (var i = 0; i < LOUNGE_KINDS.length; i++) {
      if (LOUNGE_KINDS[i].id === id) return LOUNGE_KINDS[i];
    }
    return null;
  }

  function loungeHaystack(item) {
    return packNormalize([item.name, item.place, item.hours, item.access, item.note, LOUNGE_KIND_LABEL[item.kind] || ''].join(' '));
  }

  function searchLounges(options) {
    var opts = options || {};
    var terminal = opts.terminal && opts.terminal !== 'all' ? opts.terminal : '';
    var kind = opts.kind && opts.kind !== 'all' ? opts.kind : '';
    var tokens = packNormalize(opts.query).split(/\s+/).filter(function (token) { return !!token; });
    var list = [];
    for (var i = 0; i < LOUNGES.length; i++) {
      var item = LOUNGES[i];
      if (terminal && item.terminal !== terminal) continue;
      if (kind && item.kind !== kind) continue;
      if (tokens.length) {
        var hay = loungeHaystack(item);
        var matched = true;
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) === -1) { matched = false; break; }
        }
        if (!matched) continue;
      }
      list.push(item);
    }
    return list;
  }

  function loungeCounts() {
    var counts = { all: LOUNGES.length, byTerminal: {}, byKind: {} };
    for (var i = 0; i < LOUNGE_TERMINALS.length; i++) counts.byTerminal[LOUNGE_TERMINALS[i].id] = 0;
    for (var k = 0; k < LOUNGE_KINDS.length; k++) counts.byKind[LOUNGE_KINDS[k].id] = 0;
    for (var j = 0; j < LOUNGES.length; j++) {
      if (counts.byTerminal[LOUNGES[j].terminal] !== undefined) counts.byTerminal[LOUNGES[j].terminal] += 1;
      if (counts.byKind[LOUNGES[j].kind] !== undefined) counts.byKind[LOUNGES[j].kind] += 1;
    }
    return counts;
  }

  /* 카톡·메모 공유용 체크리스트 요약 (화면과 분리한 순수 함수) */
  function summaryText(profileId, days, done) {
    var p = profileById(profileId) || PROFILES[0];
    var d = normalizeDays(days);
    var items = buildChecklist(p.id, d);
    var map = done || {};
    var total = items.length;
    var n = countDone(items, map);
    var pct = percent(items, map);
    var lines = ['[에어픽 스마트 패킹 체크리스트]'];
    lines.push(p.label + ' · ' + d + '일 · ' + n + ' / ' + total + ' 완료 (' + pct + '%)');
    var groups = groupChecklist(items);
    for (var i = 0; i < groups.length; i++) {
      lines.push('');
      lines.push('[' + groups[i].group.label + ']');
      for (var j = 0; j < groups[i].items.length; j++) {
        var item = groups[i].items[j];
        lines.push((map[item.id] ? '☑ ' : '☐ ') + item.text);
      }
    }
    lines.push('');
    lines.push('airpick-kr.github.io/travel.html#packing');
    return lines.join('\n');
  }

  var api = {
    KEY: KEY,
    PROFILES: PROFILES,
    DAYS: DAYS,
    GROUPS: GROUPS,
    ITEMS: ITEMS,
    VERDICTS: VERDICTS,
    VERDICT_LABEL: VERDICT_LABEL,
    POWERBANK_RULE: POWERBANK_RULE,
    LOUNGE_TERMINALS: LOUNGE_TERMINALS,
    LOUNGE_KINDS: LOUNGE_KINDS,
    LOUNGE_KIND_LABEL: LOUNGE_KIND_LABEL,
    LOUNGES: LOUNGES,
    LOUNGE_NOTES: LOUNGE_NOTES,
    profileById: profileById,
    normalizeDays: normalizeDays,
    buildChecklist: buildChecklist,
    groupChecklist: groupChecklist,
    countDone: countDone,
    percent: percent,
    toggle: toggle,
    parseState: parseState,
    serializeState: serializeState,
    summaryText: summaryText,
    verdictOf: verdictOf,
    isConditional: isConditional,
    searchPacking: searchPacking,
    countByVerdict: countByVerdict,
    terminalById: terminalById,
    kindById: kindById,
    searchLounges: searchLounges,
    loungeCounts: loungeCounts
  };
  g.PackingLounge = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = { profile: 'japan', days: 7, done: {}, query: '', verdict: 'all' };
  var loungeState = { terminal: 'all', kind: 'all', query: '' };

  function el(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function load() {
    try {
      if (typeof localStorage === 'undefined') return;
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var loaded = parseState(raw);
      state.profile = loaded.profile;
      state.days = loaded.days;
      state.done = loaded.done || {};
    } catch (err) { /* 저장소를 쓸 수 없으면 기본값 */ }
  }

  function save() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(KEY, serializeState(state));
    } catch (err) { /* 무시 */ }
  }

  function currentItems() {
    return buildChecklist(state.profile, state.days);
  }

  function renderPackControls() {
    var profiles = el('pack-profile');
    if (profiles) {
      profiles.innerHTML = PROFILES.map(function (p) {
        var active = state.profile === p.id;
        return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '"' +
          ' role="radio" aria-checked="' + active + '" data-pack-profile="' + p.id + '" title="' + esc(p.caption) + '">' +
          esc(p.label) + '</button>';
      }).join('');
    }
    var days = el('pack-days');
    if (days) {
      days.innerHTML = DAYS.map(function (d) {
        var active = state.days === d;
        return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '"' +
          ' role="radio" aria-checked="' + active + '" data-pack-days="' + d + '">' + d + '일</button>';
      }).join('');
    }
  }

  function renderPacking() {
    var box = el('pack-groups');
    if (!box) return;
    var items = currentItems();
    var percentValue = percent(items, state.done);
    var count = countDone(items, state.done);
    var bar = el('pack-bar');
    if (bar) bar.style.width = percentValue + '%';
    var progress = el('pack-progress');
    if (progress) progress.textContent = count + ' / ' + items.length + ' 완료 (' + percentValue + '%)';
    var wrap = box.parentNode;
    if (wrap && wrap.querySelector) {
      var barWrap = wrap.querySelector('.pk__bar');
      if (barWrap) barWrap.setAttribute('aria-valuenow', String(percentValue));
    }
    var reset = el('pack-reset');
    if (reset) reset.disabled = count === 0;

    var groups = groupChecklist(items);
    box.innerHTML = groups.map(function (group) {
      var rows = group.items.map(function (item) {
        var checked = !!state.done[item.id];
        return '<li class="pk__row">' +
          '<label class="pk__label">' +
            '<input type="checkbox" class="pk__check" data-pack-id="' + item.id + '"' + (checked ? ' checked' : '') + ' />' +
            '<span class="pk__text">' + esc(item.text) + '</span>' +
          '</label>' +
          '<p class="pk__hint">' + esc(item.hint) + '</p>' +
        '</li>';
      }).join('');
      return '<section class="pk__group" aria-label="' + esc(group.group.label) + '">' +
        '<div class="pk__head"><h3 class="pk__title">' + esc(group.group.label) + '</h3>' +
        '<span class="pk__count">' + group.items.length + '개</span></div>' +
        '<p class="pk__caption">' + esc(group.group.caption) + '</p>' +
        '<ul class="pk__list">' + rows + '</ul>' +
      '</section>';
    }).join('');
  }

  function verdictClass(v) {
    if (v === 'carry') return 'is-carry';
    if (v === 'checked') return 'is-checked';
    if (v === 'both') return 'is-both';
    return 'is-banned';
  }

  function renderVerdicts() {
    var wrap = el('pack-verdicts');
    if (!wrap) return;
    var counts = countByVerdict();
    wrap.innerHTML = VERDICTS.map(function (v) {
      var active = state.verdict === v.id;
      return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + active + '" data-pack-verdict="' + v.id + '">' +
        v.label + '<span class="chip__n">' + (counts[v.id] || 0) + '</span></button>';
    }).join('');
  }

  function renderPackingList() {
    var list = el('pack-list');
    if (!list) return;
    var found = searchPacking({ query: state.query, verdict: state.verdict });
    var count = el('pack-count');
    if (count) {
      count.textContent = found.length
        ? '품목 ' + found.length + '개' + (state.query ? ' · “' + state.query + '” 검색' : '') +
          (state.verdict !== 'all' ? ' · ' + VERDICT_LABEL[state.verdict] : '')
        : '검색 결과가 없습니다';
    }
    var empty = el('pack-empty');
    if (empty) empty.hidden = found.length > 0;
    if (!found.length) { list.innerHTML = ''; return; }

    var order = ['carry', 'checked', 'both', 'banned'];
    var html = [];
    for (var o = 0; o < order.length; o++) {
      var v = order[o];
      var items = [];
      for (var i = 0; i < found.length; i++) {
        if (verdictOf(found[i]) === v) items.push(found[i]);
      }
      if (!items.length) continue;
      html.push('<section class="pk__vgroup" aria-label="' + VERDICT_LABEL[v] + '">' +
        '<h3 class="pk__vtitle">' + VERDICT_LABEL[v] + ' <span class="pk__count">' + items.length + '</span></h3>' +
        '<p class="pk__vnote">' + VERDICT_NOTE[v] + '</p>' +
        '<div class="pk__items">' + items.map(function (item) {
          return '<article class="bag__item pk__item" role="listitem" data-pack-verdict-id="' + item.id + '">' +
            '<div class="bag__head">' +
              '<h4 class="bag__name">' + esc(item.name) + '</h4>' +
              '<span class="pk__badge ' + verdictClass(v) + '">' + VERDICT_LABEL[v] +
                (isConditional(item) ? ' · 조건부' : '') + '</span>' +
            '</div>' +
            '<p class="bag__note">' + esc(item.note) + '</p>' +
          '</article>';
        }).join('') + '</div>' +
      '</section>');
    }
    list.innerHTML = html.join('');
  }

  function setShareStatus(msg) {
    var node = el('pack-copy-status');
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
    var text = summaryText(state.profile, state.days, state.done);
    function done(ok) {
      setShareStatus(ok
        ? '체크리스트를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 체크리스트를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) g.AirPickShare.copyText(text, done);
    else done(legacyCopy(text));
  }

  function shareChecklist() {
    var text = summaryText(state.profile, state.days, state.done);
    function done(result) {
      setShareStatus(result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 체크리스트를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 체크리스트를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 스마트 패킹 체크리스트', text: text }, done);
    } else {
      var ok = legacyCopy(text);
      done(ok ? 'copied' : 'failed');
    }
  }

  function initPacking() {
    if (!el('pack-groups') && !el('pack-list')) return;
    load();
    renderPackControls();
    renderPacking();
    renderVerdicts();
    renderPackingList();

    var box = el('pack-groups');
    if (box) {
      box.addEventListener('change', function (event) {
        var target = event.target;
        if (!target || !target.getAttribute) return;
        var id = target.getAttribute('data-pack-id');
        if (!id) return;
        state.done = toggle(state.done, id);
        save();
        renderPacking();
      });
    }
    var profiles = el('pack-profile');
    if (profiles) {
      profiles.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== profiles) {
          if (target.getAttribute && target.getAttribute('data-pack-profile')) {
            state.profile = target.getAttribute('data-pack-profile');
            save();
            renderPackControls();
            renderPacking();
            return;
          }
          target = target.parentNode;
        }
      });
    }
    var days = el('pack-days');
    if (days) {
      days.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== days) {
          if (target.getAttribute && target.getAttribute('data-pack-days')) {
            state.days = parseInt(target.getAttribute('data-pack-days'), 10);
            save();
            renderPackControls();
            renderPacking();
            return;
          }
          target = target.parentNode;
        }
      });
    }
    var reset = el('pack-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        state.done = {};
        save();
        setShareStatus('');
        renderPacking();
      });
    }
    var copyBtn = el('pack-copy');
    if (copyBtn) copyBtn.addEventListener('click', copyChecklist);
    var shareBtn = el('pack-share');
    if (shareBtn) shareBtn.addEventListener('click', shareChecklist);

    var input = el('pack-search');
    if (input) {
      var timer = null;
      input.addEventListener('input', function () {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          state.query = input.value;
          renderPackingList();
        }, 100);
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          input.value = '';
          state.query = '';
          renderPackingList();
        }
      });
    }
    var clear = el('pack-clear');
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) { input.value = ''; input.focus(); }
        state.query = '';
        renderPackingList();
      });
    }
    var verdicts = el('pack-verdicts');
    if (verdicts) {
      verdicts.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== verdicts) {
          if (target.getAttribute && target.getAttribute('data-pack-verdict')) {
            state.verdict = target.getAttribute('data-pack-verdict');
            renderVerdicts();
            renderPackingList();
            return;
          }
          target = target.parentNode;
        }
      });
    }
  }

  /* ------------------------------------------------------- 라운지 화면 연결 */
  function renderLoungeControls() {
    var terminals = el('lounge-terminals');
    if (terminals) {
      var counts = loungeCounts();
      var list = [{ id: 'all', label: '전체' }].concat(LOUNGE_TERMINALS);
      terminals.innerHTML = list.map(function (t) {
        var active = loungeState.terminal === t.id;
        return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '"' +
          ' role="radio" aria-checked="' + active + '" data-lounge-terminal="' + t.id + '">' +
          esc(t.label) + '<span class="chip__n">' + (t.id === 'all' ? counts.all : (counts.byTerminal[t.id] || 0)) + '</span></button>';
      }).join('');
    }
    var kinds = el('lounge-kinds');
    if (kinds) {
      var kcounts = loungeCounts();
      kinds.innerHTML = LOUNGE_KINDS.map(function (k) {
        var active = loungeState.kind === k.id;
        return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '"' +
          ' role="radio" aria-checked="' + active + '" data-lounge-kind="' + k.id + '">' +
          esc(k.label) + '<span class="chip__n">' + (k.id === 'all' ? kcounts.all : (kcounts.byKind[k.id] || 0)) + '</span></button>';
      }).join('');
    }
  }

  function loungeCard(item) {
    var term = terminalById(item.terminal);
    var cost = item.cost ? '<span class="lg__cost is-' + (item.cost === '무료' ? 'free' : 'paid') + '">' + esc(item.cost) + '</span>' : '';
    return '<article class="lg__card" role="listitem" data-lounge-id="' + item.id + '">' +
      '<div class="lg__top">' +
        '<div class="lg__tags">' +
          '<span class="lg__term">' + esc(term ? term.label : item.terminal) + '</span>' +
          '<span class="lg__kind">' + esc(LOUNGE_KIND_LABEL[item.kind] || item.kind) + '</span>' +
          cost +
        '</div>' +
        '<h3 class="lg__name">' + esc(item.name) + '</h3>' +
      '</div>' +
      '<dl class="lg__facts">' +
        '<div><dt>위치</dt><dd>' + esc(item.place) + '</dd></div>' +
        '<div><dt>운영</dt><dd>' + esc(item.hours) + '</dd></div>' +
        '<div><dt>이용</dt><dd>' + esc(item.access) + '</dd></div>' +
        (item.phone ? '<div><dt>문의</dt><dd>' + esc(item.phone) + '</dd></div>' : '') +
      '</dl>' +
      '<p class="lg__note">' + esc(item.note) + '</p>' +
    '</article>';
  }

  function renderLoungeList() {
    var list = el('lounge-list');
    if (!list) return;
    var found = searchLounges({ terminal: loungeState.terminal, kind: loungeState.kind, query: loungeState.query });
    var count = el('lounge-count');
    if (count) {
      count.textContent = found.length
        ? '시설 ' + found.length + '곳' + (loungeState.query ? ' · “' + loungeState.query + '” 검색' : '') +
          (loungeState.terminal !== 'all' ? ' · ' + (terminalById(loungeState.terminal) || {}).label : '') +
          (loungeState.kind !== 'all' ? ' · ' + (kindById(loungeState.kind) || {}).label : '')
        : '조건에 맞는 시설이 없습니다';
    }
    var empty = el('lounge-empty');
    if (empty) empty.hidden = found.length > 0;
    if (!found.length) { list.innerHTML = ''; return; }

    var html = [];
    for (var t = 0; t < LOUNGE_TERMINALS.length; t++) {
      var term = LOUNGE_TERMINALS[t];
      var items = [];
      for (var i = 0; i < found.length; i++) {
        if (found[i].terminal === term.id) items.push(found[i]);
      }
      if (!items.length) continue;
      html.push('<section class="lg__group" aria-label="' + esc(term.label) + '">' +
        '<h3 class="lg__grouptitle">' + esc(term.label) + ' <span class="lg__groupcap">' + esc(term.caption) + '</span>' +
          '<span class="pk__count">' + items.length + '</span></h3>' +
        '<div class="lg__grid">' + items.map(loungeCard).join('') + '</div>' +
      '</section>');
    }
    list.innerHTML = html.join('');
  }

  function initLounges() {
    if (!el('lounge-list')) return;
    renderLoungeControls();
    renderLoungeList();

    var terminals = el('lounge-terminals');
    if (terminals) {
      terminals.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== terminals) {
          if (target.getAttribute && target.getAttribute('data-lounge-terminal')) {
            loungeState.terminal = target.getAttribute('data-lounge-terminal');
            renderLoungeControls();
            renderLoungeList();
            return;
          }
          target = target.parentNode;
        }
      });
    }
    var kinds = el('lounge-kinds');
    if (kinds) {
      kinds.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== kinds) {
          if (target.getAttribute && target.getAttribute('data-lounge-kind')) {
            loungeState.kind = target.getAttribute('data-lounge-kind');
            renderLoungeControls();
            renderLoungeList();
            return;
          }
          target = target.parentNode;
        }
      });
    }
    var input = el('lounge-search');
    if (input) {
      var timer = null;
      input.addEventListener('input', function () {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          loungeState.query = input.value;
          renderLoungeList();
        }, 100);
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          input.value = '';
          loungeState.query = '';
          renderLoungeList();
        }
      });
    }
    var clear = el('lounge-clear');
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) { input.value = ''; input.focus(); }
        loungeState.query = '';
        renderLoungeList();
      });
    }
  }

  function init() {
    initPacking();
    initLounges();
  }

  g.PackingLoungeUI = { init: init, state: state, loungeState: loungeState, renderPacking: renderPacking, renderLoungeList: renderLoungeList };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
