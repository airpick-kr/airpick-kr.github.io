/* =========================================================================
   에어픽(AirPick) — 24차: 결과 기반 쿠팡 추천 정밀화 (result-promo)
   -------------------------------------------------------------------------
   · 전용 도구 페이지의 '쿠팡 추천 상품'(.shop-pick[data-result-promo]) 블록을
     그 도구의 실제 계산·조회 결과에 맞춰 다시 씁니다.
       - 문구(.shop-pick__sub): 예) '100ml 기준 여유 50ml — 1L 투명 지퍼백에 담아 기내 반입'
       - 키워드·링크 3개(.shop-pick__list): 결과 상황에 맞는 검색어
       - subId: 기본 ap-<페이지> 뒤에 상황 꼬리표 — 예) ap-liquid-carryon-over
         (쿠팡 파트너스 리포트에서 어느 결과 상황이 클릭·구매로 이어지는지 볼 수 있음)
   · 지켜지는 것
       - 쿠팡 파트너스 추적 코드 AF5533407 · 검색 링크 AFFSRP 유지
       - 링크는 target="_blank" rel="noopener sponsored nofollow"
       - 공정위 대가성 고지문(.shop-pick__disclosure)은 정적 HTML 그대로 — 건드리지 않음
       - 결과가 바뀌지 않으면 DOM 을 다시 쓰지 않음(깜빡임·높이 변화 최소화)
       - 결과와 상관없는 클릭·입력에는 반응하지 않음(그 도구 섹션 안에서만)
   · 정적 HTML 은 자바스크립트가 없거나 첫 렌더 전에도 기존 기본 추천(ap-<페이지>)을 보여 줍니다.
   · 순수 함수(RULES·recommend·linkURL)는 tests/result-promo.test.js 에서 검증합니다.
   · 여행 제휴(클룩·아고다·트립닷컴, assets/affiliate-config.js enabled:false)와는 무관합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var TRACKING_CODE = 'AF5533407';
  var AFF_BASE = 'https://link.coupang.com/re/AFFSRP?lptag=' + TRACKING_CODE + '&pageKey=';
  var LINK_REL = 'noopener sponsored nofollow';

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function it(label, keyword) { return { label: label, keyword: keyword || label }; }
  function rec(key, sub, items) { return { key: key, sub: sub, items: items }; }

  /* 숫자 표시: 불필요한 .0 은 떼고 천 단위 쉼표 */
  function fmt(n) {
    if (!isFinite(n)) return '';
    var v = Math.round(n * 10) / 10;
    var s = (Math.abs(v - Math.round(v)) < 1e-9) ? String(Math.round(v)) : v.toFixed(1);
    var p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return p.join('.');
  }

  /* ------------------------------------------------------------- DOM 읽기 도우미 */
  function fVal(d, id) {
    var e = (d && d.getElementById) ? d.getElementById(id) : null;
    return e ? String(e.value === null || e.value === undefined ? '' : e.value) : '';
  }
  function fNum(d, id) {
    var v = parseFloat(fVal(d, id));
    return isFinite(v) ? v : NaN;
  }
  function fChecked(d, id) {
    var e = (d && d.getElementById) ? d.getElementById(id) : null;
    return !!(e && e.checked);
  }
  function fText(d, sel) {
    var e = (d && d.querySelector) ? d.querySelector(sel) : null;
    return e ? String(e.textContent || '').trim() : '';
  }
  function fClassMatch(d, sel, re) {
    var e = (d && d.querySelector) ? d.querySelector(sel) : null;
    if (!e) return '';
    var m = re.exec(String(e.className || ''));
    return m ? m[1] : '';
  }
  function fFirstCardId(d, sel) {
    var e = (d && d.querySelector) ? d.querySelector(sel) : null;
    return e ? String(e.getAttribute('data-dest-id') || '') : '';
  }

  /* ================================================================ 규칙 */
  var RULES = {};

  /* 1) 기내 액체류 100ml — 기내 반입 가능/초과·부족, 면세 STEB, 유아식, 의약품, 국내선 */
  RULES['liquid-carryon'] = {
    base: 'ap-liquid-carryon',
    read: function (d) {
      return {
        value: fNum(d, 'liq-value'),
        unit: fVal(d, 'liq-unit') === 'oz' ? 'oz' : 'ml',
        count: fNum(d, 'liq-count'),
        type: fVal(d, 'liq-type') || 'liquid',
        route: fVal(d, 'liq-route') || 'intl'
      };
    },
    resolve: function (p) {
      var ml = (p.unit === 'oz') ? p.value * 29.5735 : p.value;
      var count = isFinite(p.count) && p.count >= 1 ? Math.round(p.count) : 1;
      if (!isFinite(ml) || ml <= 0) {
        return rec('default', '출국 전 액체류 준비 — 여행용 공병·1L 투명 지퍼백·세면 파우치', [
          it('여행용 공병'), it('투명 지퍼백'), it('여행용 세면 파우치')
        ]);
      }
      if (p.type === 'flammable') {
        return rec('no', '인화성 스프레이·살충제는 반입 불가 — 비인화성 제품으로', [
          it('고체 샴푸바'), it('여행용 세면 세트'), it('여행용 세면 파우치')
        ]);
      }
      if (p.route === 'domestic') {
        return rec('dom', '국내선은 100ml 제한 없음 — 가방 정리·세면 파우치', [
          it('여행용 세면 파우치'), it('여행용 압축 파우치'), it('여행용 캐리어')
        ]);
      }
      if (p.type === 'baby') {
        return rec('baby', '만 6세 이하 유아식 — 보온병·이유식 용기·아기 물티슈', [
          it('유아 보온병'), it('이유식 용기'), it('아기 물티슈')
        ]);
      }
      if (p.type === 'medicine') {
        return rec('med', '의약품 반입 — 상비약 파우치·약 보관 케이스·처방전', [
          it('여행용 상비약 파우치'), it('약 보관 케이스'), it('여행 서류 파우치')
        ]);
      }
      if (p.type === 'dutyfree') {
        return rec('duty', '면세 액체류 — STEB 봉인봉투 유지·와인 에어백·보냉 파우치', [
          it('와인 에어백 보호슬리브'), it('여행용 보온보냉 파우치'), it('투명 지퍼백')
        ]);
      }
      var total = ml * count;
      var perOk = ml <= 100 + 1e-6;
      if (!perOk) {
        if (p.type === 'spray') {
          if (ml > 500 + 1e-6) {
            return rec('spray-no', '500ml 초과 스프레이는 위탁도 불가 — 100ml 공병에 나눠 담기', [
              it('여행용 100ml 공병'), it('스프레이 공병'), it('투명 지퍼백')
            ]);
          }
          return rec('spray-over', '스프레이 100ml 초과 — 위탁(500ml 이하)·기내용 공병 준비', [
            it('여행용 공병'), it('투명 지퍼백'), it('여행용 세면 파우치')
          ]);
        }
        var over = Math.round((ml - 100) * 10) / 10;
        return rec('over', '용기 ' + fmt(ml) + 'ml · 100ml보다 ' + fmt(over) + 'ml 큼 — 100ml 이하 공병에 나눠 담기', [
          it('여행용 100ml 공병'), it('스프레이 공병'), it('투명 지퍼백')
        ]);
      }
      if (total > 1000 + 1e-6) {
        return rec('bag', '합계 ' + fmt(total) + 'ml로 1L 지퍼백 초과 — 위탁 압축 파우치·지퍼백 여분', [
          it('여행용 압축 파우치'), it('투명 지퍼백'), it('여행용 세면 파우치')
        ]);
      }
      var margin = Math.round((100 - ml) * 10) / 10;
      var okSub = margin > 0
        ? ('100ml 기준 여유 ' + fmt(margin) + 'ml — 1L 투명 지퍼백에 담아 기내 반입')
        : '100ml 딱 맞음(초과 불가) — 1L 투명 지퍼백에 담아 기내 반입';
      return rec('ok', okSub, [
        it('1L 투명 지퍼백', '투명 지퍼백'), it('여행용 100ml 공병'), it('여행용 세면 파우치')
      ]);
    }
  };

  /* 2) 유아·소아 항공권 — 유아(INF)/소아(CHD)/성인, 유모차 115cm 초과 */
  RULES['infant-child-fare'] = {
    base: 'ap-infant-child-fare',
    read: function (d) {
      return { age: fNum(d, 'icf-age'), stroller: fNum(d, 'icf-stroller'), route: fVal(d, 'icf-route') || 'intl' };
    },
    resolve: function (p) {
      if (!isFinite(p.age) || p.age < 0) {
        return rec('default', '아이와 비행기 — 휴대용 유모차·유아용 카시트·기내 준비물', [
          it('휴대용 유모차'), it('유아용 카시트'), it('아기 여행 준비물')
        ]);
      }
      var strollerOver = isFinite(p.stroller) && p.stroller > 115 + 1e-6;
      var strollerOn = isFinite(p.stroller) && p.stroller > 0;
      if (p.age < 2) {
        if (strollerOver) {
          return rec('stroll', '유모차 ' + fmt(p.stroller) + 'cm — 115cm 초과로 탑승구 위탁 · 기내 준비물', [
            it('유모차 보관 가방'), it('유아 귀마개'), it('아기 여행 준비물')
          ]);
        }
        return rec('infant', strollerOn
          ? '만 2세 미만 유아 · 유모차 ' + fmt(p.stroller) + 'cm 기내 반입 — 유아 귀마개·준비물'
          : '만 2세 미만 유아 — 기내 반입 유모차·유아 귀마개·기내 준비물', [
            it('휴대용 유모차'), it('유아 귀마개'), it('아기 여행 준비물')
          ]);
      }
      if (p.age < 12) {
        if (strollerOver) {
          return rec('stroll', '유모차 ' + fmt(p.stroller) + 'cm — 115cm 초과로 탑승구 위탁 · 기내 준비물', [
            it('유모차 보관 가방'), it('유아 귀마개'), it('어린이 여행 준비물')
          ]);
        }
        return rec('child', '만 2~11세 소아 — 휴대용 카시트·아이 목베개·어린이 준비물', [
          it('휴대용 카시트', '유아용 카시트'), it('아이 목베개', '어린이 목베개'), it('어린이 여행 준비물')
        ]);
      }
      return rec('teen', '만 12세 이상은 성인 운임 — 목베개·보조배터리·여행용 캐리어', [
        it('목베개'), it('보조배터리'), it('여행용 캐리어')
      ]);
    }
  };

  /* 3) 여권 발급 기간 — 출발까지 D-day(늦음/아슬아슬/긴급/온라인/여유) */
  RULES['passport-issuance'] = {
    base: 'ap-passport-issuance',
    read: function (d) {
      return {
        age: fNum(d, 'pvi-age'),
        reason: fVal(d, 'pvi-reason') || 'expire',
        way: fVal(d, 'pvi-way') || 'visit',
        badge: fText(d, '#pvi-result .pvi__badge')
      };
    },
    resolve: function (p) {
      var b = String(p.badge || '');
      if (b.indexOf('늦음') >= 0) {
        return rec('late', '출국이 빠듯해요 — 긴급여권·여권 사진·여권 케이스', [
          it('여권 사진'), it('여권 케이스'), it('여행 서류 파우치')
        ]);
      }
      if (b.indexOf('아슬아슬') >= 0) {
        return rec('tight', '출발 직전 수령 — 여권 사진·여권 케이스·서류 파우치 준비', [
          it('여권 사진'), it('여권 케이스'), it('여행 서류 파우치')
        ]);
      }
      if (p.reason === 'urgent' || p.reason === 'travel' || b.indexOf('긴급여권') >= 0 || b.indexOf('여행증명서') >= 0) {
        return rec('urgent', '긴급여권·여행증명서 — 여권 사진·여권 케이스·서류 파우치', [
          it('여권 사진'), it('여권 케이스'), it('여행 서류 파우치')
        ]);
      }
      if (p.way === 'online' || b.indexOf('온라인') >= 0) {
        return rec('online', '정부24 온라인 재발급 — 여권 사진·사진 보관 파우치·여권 케이스', [
          it('여권 사진'), it('여권 사진 보관 파우치'), it('여권 케이스')
        ]);
      }
      if (isFinite(p.age) && p.age < 18) {
        return rec('child', '미성년 여권 — 여권 케이스·사진 보관 파우치·서류 파우치', [
          it('여권 케이스'), it('여권 사진 보관 파우치'), it('여행 서류 파우치')
        ]);
      }
      if (!b) {
        return rec('default', '출국 전 여권 준비 — 여권 케이스·여권 사진·캐리어', [
          it('여권 케이스'), it('여권 사진'), it('여행용 캐리어')
        ]);
      }
      return rec('ok', '출국까지 여유 — 여권 케이스·여권 사진·여행용 캐리어', [
        it('여권 케이스'), it('여권 사진'), it('여행용 캐리어')
      ]);
    }
  };

  /* 4) 기내 수하물·보조배터리 — 규격·무게 초과, 100Wh 초과 승인, 가능 */
  RULES['carryon-battery-check'] = {
    base: 'ap-carryon',
    read: function (d) {
      return {
        verdict: fClassMatch(d, '#cb-result .cb__top', /cb__top--([a-z]+)/),
        badge: fText(d, '#cb-result .cb__badge'),
        headline: fText(d, '#cb-result .cb__headline'),
        width: fNum(d, 'cb-width'), height: fNum(d, 'cb-height'), depth: fNum(d, 'cb-depth'),
        weight: fNum(d, 'cb-weight'), mah: fNum(d, 'cb-mah'), volts: fNum(d, 'cb-volts'), count: fNum(d, 'cb-count')
      };
    },
    resolve: function (p) {
      var wh = (isFinite(p.mah) && isFinite(p.volts)) ? p.mah * p.volts / 1000 : NaN;
      var sum = (isFinite(p.width) && isFinite(p.height) && isFinite(p.depth)) ? p.width + p.height + p.depth : NaN;
      var cnt = isFinite(p.count) ? Math.round(p.count) : 1;
      var v = String(p.verdict || '');
      if (!v) {
        return rec('default', '겨울·설 연휴 기내 반입 — 보온·배터리·압축', [
          it('기내용 무릎 담요'), it('보조배터리'), it('여행용 압축 파우치'), it('디지털 캐리어 저울')
        ]);
      }
      if (v === 'empty') {
        return rec('empty', '치수·무게·보조배터리를 넣으면 결과에 맞춰 추천이 바뀝니다', [
          it('보조배터리'), it('여행용 압축 파우치'), it('디지털 캐리어 저울')
        ]);
      }
      var battHeavy = isFinite(wh) && (wh > 100 + 1e-6 || cnt > 2);
      if (v === 'fail') {
        if (battHeavy) {
          return rec('batt', '보조배터리 ' + fmt(wh) + 'Wh · ' + cnt + '개 — 100Wh 이하·1인 2개로 준비', [
            it('100Wh 이하 보조배터리', '보조배터리'), it('보조배터리 파우치'), it('단자 보호캡', '보조배터리 보호캡')
          ]);
        }
        return rec('size', (isFinite(sum) ? '세 변 합 ' + fmt(sum) + 'cm' : '기내 규격') +
          (isFinite(p.weight) ? ' · ' + fmt(p.weight) + 'kg' : '') + ' 기준 초과 — 압축 파우치·저울로 줄이기', [
          it('여행용 압축 파우치'), it('디지털 캐리어 저울'), it('기내용 캐리어')
        ]);
      }
      if (v === 'warn') {
        if (battHeavy) {
          return rec('approve', '보조배터리 ' + fmt(wh) + 'Wh — 100Wh 초과 승인 확인·단자 보호', [
            it('보조배터리 파우치'), it('보조배터리 보호캡', '보조배터리 단자 보호캡'), it('여행용 파우치')
          ]);
        }
        return rec('tight', '기준에 아슬아슬 — 디지털 캐리어 저울·압축 파우치로 한 번 더', [
          it('디지털 캐리어 저울'), it('여행용 압축 파우치'), it('기내용 캐리어')
        ]);
      }
      return rec('ok', '기내 반입 가능' + (isFinite(sum) ? ' · 세 변 합 ' + fmt(sum) + 'cm' : '') +
        ' — 보조배터리 파우치·압축 파우치', [
        it('보조배터리 파우치'), it('여행용 압축 파우치'), it('디지털 캐리어 저울')
      ]);
    }
  };

  /* 5) 여행 예산 — 목적지 권역(현금·카드·기후)과 체류 일수(박) */
  var BUDGET_REGION = {
    japan: 'east', taiwan: 'east', hongkong: 'east',
    vietnam: 'sea', thailand: 'sea', philippines: 'sea', singapore: 'sea',
    usa: 'west', europe: 'west', australia: 'west'
  };
  RULES['trip-budget'] = {
    base: 'ap-budget',
    read: function (d) {
      var sel = (d && d.getElementById) ? d.getElementById('tb-dest') : null;
      var label = '';
      if (sel && sel.options && sel.selectedIndex >= 0 && sel.options[sel.selectedIndex]) {
        label = String(sel.options[sel.selectedIndex].textContent || '').split('(')[0].trim();
      }
      return {
        dest: fVal(d, 'tb-dest'), label: label,
        nights: fNum(d, 'tb-nights'), people: fNum(d, 'tb-people'),
        stay: fChecked(d, 'tb-stay')
      };
    },
    resolve: function (p) {
      var region = BUDGET_REGION[p.dest];
      if (!region) {
        return rec('default', '설·겨울 환전한 현금과 카드 정리', [
          it('RFID 차단 여행 지갑'), it('동전 지갑'), it('여행용 미니 크로스백')
        ]);
      }
      var nights = isFinite(p.nights) && p.nights >= 1 ? Math.round(p.nights) : 3;
      var len = nights <= 3 ? 'short' : (nights <= 6 ? 'mid' : 'long');
      var label = p.label || ({ east: '일본·중화권', sea: '동남아', west: '미주·유럽·호주' })[region];
      var days = nights + 1;
      if (region === 'east') {
        if (len === 'short') {
          return rec('east-short', label + ' ' + nights + '박 — 현금 위주, 동전 지갑·RFID 지갑', [
            it('RFID 차단 여행 지갑'), it('동전 지갑'), it('여행용 미니 크로스백')
          ]);
        }
        return rec('east-' + len, label + ' ' + nights + '박 ' + days + '일 — 동전 지갑·RFID 지갑·압축 파우치', [
          it('RFID 차단 여행 지갑'), it('동전 지갑'), it('여행용 압축 파우치')
        ]);
      }
      if (region === 'sea') {
        if (len === 'short') {
          return rec('sea-short', label + ' ' + nights + '박 — 덥고 습한 날씨, 방수 파우치·휴대용 우산', [
            it('방수 파우치'), it('휴대용 우산'), it('여행용 미니 크로스백')
          ]);
        }
        return rec('sea-' + len, label + ' ' + nights + '박 ' + days + '일 — 방수 파우치·우산·압축 파우치', [
          it('방수 파우치'), it('여행용 압축 파우치'), it('휴대용 우산')
        ]);
      }
      if (len === 'short') {
        return rec('west-short', label + ' ' + nights + '박 — 카드 위주, 멀티어댑터·RFID 지갑', [
          it('글로벌 멀티어댑터'), it('RFID 차단 여행 지갑'), it('여행용 미니 크로스백')
        ]);
      }
      return rec('west-' + len, label + ' ' + nights + '박 ' + days + '일 — 멀티어댑터·RFID 지갑·압축 파우치', [
        it('글로벌 멀티어댑터'), it('RFID 차단 여행 지갑'), it('여행용 압축 파우치')
      ]);
    }
  };

  /* 6) 시차 적응 플래너 — 비행 시간(장거리/단거리)과 비행 방향(동향/서향) */
  var FLIGHT_MIN = {
    tokyo: 130, osaka: 100, fukuoka: 80, sapporo: 140, taipei: 150, hongkong: 230, macau: 235,
    bangkok: 330, danang: 275, nhatrang: 305, cebu: 275, singapore: 385, bali: 425,
    guam: 265, honolulu: 470, losangeles: 660, newyork: 840, paris: 870, london: 890,
    frankfurt: 860, sydney: 605
  };
  RULES['jetlag-planner'] = {
    base: 'ap-jetlag',
    read: function (d) {
      var sel = (d && d.getElementById) ? d.getElementById('jl-dest') : null;
      var label = '';
      if (sel && sel.options && sel.selectedIndex >= 0 && sel.options[sel.selectedIndex]) {
        label = String(sel.options[sel.selectedIndex].textContent || '').split(' (')[0].split(' ·')[0].trim();
      }
      return {
        dest: fVal(d, 'jl-dest'), label: label,
        badge: fText(d, '#jl-result .jl__badge'),
        durH: fNum(d, 'jl-dur-h'), durM: fNum(d, 'jl-dur-m')
      };
    },
    resolve: function (p) {
      var badge = String(p.badge || '');
      var dir = badge.indexOf('동향') >= 0 ? 'east' : (badge.indexOf('서향') >= 0 ? 'west' : '');
      var mins = FLIGHT_MIN[p.dest];
      if (!isFinite(mins)) {
        if (isFinite(p.durH) && p.durH > 0) mins = p.durH * 60 + (isFinite(p.durM) ? p.durM : 0);
        else mins = 0;
      }
      if (!badge && !mins) {
        return rec('default', '겨울·설 장거리 기내 수면 준비', [
          it('목베개'), it('수면안대'), it('이어플러그')
        ]);
      }
      var label = p.label || '도착지';
      if (mins >= 480) {
        if (dir === 'east') {
          return rec('east', label + ' 동향 장거리 — 수면안대·목베개·이어플러그', [
            it('수면안대'), it('목베개'), it('이어플러그')
          ]);
        }
        if (dir === 'west') {
          return rec('west', label + ' 서향 장거리 — 목베개·압축 양말·수면안대', [
            it('목베개'), it('압축 양말'), it('수면안대')
          ]);
        }
        return rec('long', label + ' 장거리 — 목베개·수면안대·이어플러그', [
          it('목베개'), it('수면안대'), it('이어플러그')
        ]);
      }
      if (mins > 0) {
        var h = Math.floor(mins / 60), m = mins % 60;
        var dur = h > 0 ? ('약 ' + h + '시간' + (m ? ' ' + m + '분' : '')) : ('약 ' + m + '분');
        return rec('short', label + ' 단거리 ' + dur + ' — 목베개·멀티 충전기·보조배터리', [
          it('목베개'), it('여행용 멀티 충전기'), it('보조배터리')
        ]);
      }
      return rec('default', '겨울·설 장거리 기내 수면 준비', [
        it('목베개'), it('수면안대'), it('이어플러그')
      ]);
    }
  };

  /* 7) 초과 수하물 요금 — 무료 한도 안 / 무게 재분배 절감 / 추가 요금 발생 */
  RULES['baggage-fee-calc'] = {
    base: 'ap-baggage-fee',
    read: function (d) {
      return {
        badge: fText(d, '#bfc-result .bfc__badge'),
        tone: fClassMatch(d, '#bfc-result .bfc__top', /bfc__top--([a-z]+)/),
        region: fVal(d, 'bfc-region') || 'ne',
        freeKg: fNum(d, 'bfc-free-kg')
      };
    },
    resolve: function (p) {
      var b = String(p.badge || '');
      if (!b) {
        return rec('default', '수하물 무게·분실 대비', [
          it('디지털 캐리어 저울'), it('여행용 압축 파우치'), it('수하물 네임택')
        ]);
      }
      if (p.tone === 'ok' || b.indexOf('추가 요금 0원') >= 0) {
        return rec('ok', '무료 한도 안 — 디지털 캐리어 저울·수하물 네임택·압축 파우치', [
          it('디지털 캐리어 저울'), it('수하물 네임택'), it('여행용 압축 파우치')
        ]);
      }
      if (b.indexOf('절감') >= 0 || b.indexOf('짐 나누기') >= 0 || p.tone === 'mid') {
        return rec('split', '무게를 나누면 절감 — 디지털 저울·접이식 보스턴백·압축 파우치', [
          it('디지털 캐리어 저울'), it('접이식 보스턴백'), it('여행용 압축 파우치')
        ]);
      }
      return rec('over', '추가 요금 발생 — 디지털 저울·압축 파우치·접이식 보스턴백', [
        it('디지털 캐리어 저울'), it('여행용 압축 파우치'), it('접이식 보스턴백')
      ]);
    }
  };

  /* 8) 취항지 시차·입국서류(travel.html #destinations) — 목적지 권역·기후·비행시간 */
  var DEST_REGION = {
    tokyo: 'japan', osaka: 'japan', fukuoka: 'japan', sapporo: 'japan',
    taipei: 'chinaeast', hongkong: 'chinaeast', macau: 'chinaeast',
    bangkok: 'sea', danang: 'sea', nhatrang: 'sea', cebu: 'sea', singapore: 'sea', bali: 'sea',
    guam: 'americas', honolulu: 'americas', losangeles: 'americas', newyork: 'americas', sydney: 'americas',
    paris: 'europe', london: 'europe'
  };
  RULES['destinations'] = {
    base: 'ap-tr-destinations',
    read: function (d) {
      var chip = (d && d.querySelector) ? d.querySelector('#dest-chips [data-dest-region][aria-checked="true"]') : null;
      return {
        region: chip ? String(chip.getAttribute('data-dest-region') || 'all') : 'all',
        query: fVal(d, 'dest-search'),
        firstId: fFirstCardId(d, '#dest-list .dest__card')
      };
    },
    resolve: function (p) {
      var region = '';
      if (p.region && p.region !== 'all') region = p.region;
      else if (p.firstId && String(p.query || '').trim()) region = DEST_REGION[p.firstId] || '';
      if (!region) {
        return rec('default', '겨울·설 해외여행 전압·플러그 확인', [
          it('글로벌 멀티어댑터'), it('보조배터리'), it('여행용 멀티 충전기')
        ]);
      }
      if (region === 'sea' || (region === 'chinaeast' && DEST_REGION[p.firstId] === 'sea')) {
        return rec('sea', '동남아 — 덥고 습한 날씨, 방수 파우치·휴대용 우산·선풍기', [
          it('방수 파우치'), it('휴대용 우산'), it('휴대용 미니 선풍기')
        ]);
      }
      if (region === 'japan') {
        return rec('japan', '일본 — 100V A/B 플러그, 동전 지갑·RFID 지갑', [
          it('RFID 차단 여행 지갑'), it('동전 지갑'), it('여행용 미니 크로스백')
        ]);
      }
      if (region === 'chinaeast') {
        return rec('cn', '중화권 — 220V 멀티어댑터·RFID 지갑·미니 크로스백', [
          it('글로벌 멀티어댑터'), it('RFID 차단 여행 지갑'), it('여행용 미니 크로스백')
        ]);
      }
      if (region === 'americas') {
        return rec('us', '미주·대양주 장거리 — 멀티어댑터·목베개·보조배터리', [
          it('글로벌 멀티어댑터'), it('목베개'), it('보조배터리')
        ]);
      }
      if (region === 'europe') {
        return rec('eu', '유럽 — C/F 플러그 멀티어댑터·RFID 지갑·크로스백', [
          it('글로벌 멀티어댑터'), it('RFID 차단 여행 지갑'), it('여행용 미니 크로스백')
        ]);
      }
      return rec('default', '겨울·설 해외여행 전압·플러그 확인', [
        it('글로벌 멀티어댑터'), it('보조배터리'), it('여행용 멀티 충전기')
      ]);
    }
  };

  /* ------------------------------------------------------------- 순수 계산 */
  function subIdFor(toolId, key) {
    var rule = RULES[toolId];
    if (!rule) return '';
    return rule.base + ((key && key !== 'default') ? '-' + key : '');
  }

  /* 규칙의 입력값(평범한 객체)으로 추천 결과를 만듭니다. */
  function recommend(toolId, inputs) {
    var rule = RULES[toolId];
    if (!rule) return null;
    var r = rule.resolve(inputs || {});
    if (!r) return null;
    return {
      key: r.key,
      subId: subIdFor(toolId, r.key),
      sub: r.sub,
      items: r.items.slice()
    };
  }

  function recommendFromDom(toolId, d) {
    var rule = RULES[toolId];
    if (!rule || !d) return null;
    try { return recommend(toolId, rule.read(d)); } catch (e) { return null; }
  }

  function linkURL(keyword, subId) {
    return AFF_BASE + encodeURIComponent(String(keyword || '')) + '&subId=' + encodeURIComponent(String(subId || ''));
  }

  function itemsHTML(items, subId) {
    var html = '';
    for (var i = 0; i < items.length; i++) {
      html += '<li><a class="shop-pick__link" href="' + esc(linkURL(items[i].keyword, subId)) + '"' +
        ' target="_blank" rel="' + LINK_REL + '">' + esc(items[i].label) + '</a></li>';
    }
    return html;
  }

  /* ------------------------------------------------------------- 화면 적용 */
  function doc() { return (typeof document !== 'undefined') ? document : null; }

  function stateKeyOf(r) {
    var k = r.key + '|' + r.subId + '|' + r.sub;
    for (var i = 0; i < r.items.length; i++) k += '|' + r.items[i].label + '>' + r.items[i].keyword;
    return k;
  }

  function apply(d, host, toolId) {
    if (!d || !host) return null;
    var r = recommendFromDom(toolId, d);
    if (!r || !r.items || !r.items.length) return null;
    var key = stateKeyOf(r);
    if (host.getAttribute('data-promo-state') === key) return r;
    host.setAttribute('data-promo-state', key);
    host.setAttribute('data-promo-key', r.key);
    var subEl = host.querySelector('.shop-pick__sub');
    if (subEl) subEl.textContent = r.sub;
    var listEl = host.querySelector('.shop-pick__list');
    if (listEl) listEl.innerHTML = itemsHTML(r.items, r.subId);
    return r;
  }

  function sectionOf(node, stop) {
    while (node && node !== stop && node.nodeType !== 9) {
      if (node.tagName === 'SECTION') return node;
      node = node.parentNode;
    }
    return null;
  }

  function init() {
    var d = doc();
    if (!d || !d.querySelectorAll) return;
    var hosts = d.querySelectorAll('.shop-pick[data-result-promo]');
    for (var i = 0; i < hosts.length; i++) {
      (function (host) {
        var toolId = host.getAttribute('data-result-promo');
        if (!toolId || !RULES[toolId]) return;
        apply(d, host, toolId);
        var section = sectionOf(host.parentNode, d.body);
        if (!section) return;
        var timer = null;
        function schedule() {
          if (timer && typeof g.clearTimeout === 'function') g.clearTimeout(timer);
          var run = function () { timer = null; apply(d, host, toolId); };
          if (typeof g.setTimeout === 'function') timer = g.setTimeout(run, 120); else run();
        }
        var types = ['input', 'change', 'click', 'submit'];
        for (var t = 0; t < types.length; t++) section.addEventListener(types[t], schedule, true);
        /* 취항지 카드 목록은 지연 로드·검색으로 다시 그려지므로 결과 목록 변화도 지켜봅니다. */
        if (toolId === 'destinations' && typeof g.MutationObserver === 'function') {
          var list = d.getElementById('dest-list');
          if (list) { try { new g.MutationObserver(schedule).observe(list, { childList: true }); } catch (e) { /* 무시 */ } }
        }
      })(hosts[i]);
    }
  }

  g.AirPickResultPromo = {
    TRACKING_CODE: TRACKING_CODE,
    AFF_BASE: AFF_BASE,
    LINK_REL: LINK_REL,
    RULES: RULES,
    subIdFor: subIdFor,
    recommend: recommend,
    recommendFromDom: recommendFromDom,
    linkURL: linkURL,
    itemsHTML: itemsHTML,
    apply: apply,
    init: init
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
