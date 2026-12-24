/* =========================================================================
   에어픽(AirPick) · 기내 액체류 100ml·oz 환산·지퍼백 계산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickLiquidCarryon)과 화면 연결(LiquidCarryonUI)을 나눕니다.
     계산은 tests/liquid-carryon.test.js 에서 검증합니다.
   · 기준(2026-12-24 확인)
       - 국토교통부 고시 「액체·분무·겔류 등 항공기내 휴대 반입 금지물질 운영기준」
         제5조(시행 2021-06-14): 모든 LAGs는 용량 100ml(또는 3.4온스·100g) 이하 용기,
         100ml 초과 용기에 일부만 담아도 안 됨(빈 용기는 가능), 1L 이하 투명 지퍼백
         (20.5×20.5cm 또는 15×25cm) 1인 1개, 완전히 닫힐 정도만.
       - 인천국제공항공사 「제한물품」·보안검색 안내(2026-12 확인): 국제선 100ml 이하
         용기(내용물 잔여량과 무관, 용기 용량 기준), 1L 투명 지퍼백 1인 1개, 국내선은
         제한 없음, 인화성 없는 스프레이류는 위탁 시 총 2kg(2L) 이내·개당 500g(500ml) 이하,
         인화성 살충제는 객실·위탁 모두 불가. 면세점 구입 액체류는 STEB 봉인봉투+영수증,
         최종 목적지까지 미개봉. 만 6세 이하 동반 유아의 우유·이유식 등은 여행 중 필요한
         분량만 예외. 100ml 초과 액체 의약품은 의사 소견서·처방전 지참 시 필요한 양만 허용.
       - 미국 TSA 3-1-1(3.4oz/100ml·1쿼트 지퍼백), EU 100ml·1L 지퍼백,
         영국은 공항별(대부분 100ml, 히스로·개트윅·버밍엄 등 2L) 기준.
       - 인천공항은 CT 검색장비(용기당 2L 판독)를 도입했지만 2026-12 현재 국제선 기준은
         여전히 용기당 100ml입니다(국토부 고시).
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-24';
  var ML_PER_OZ = 29.5735;
  var CONTAINER_ML = 100;
  var CONTAINER_OZ = 3.4;
  var BAG_ML = 1000;
  var SPRAY_CHECKED_PER_ML = 500;
  var SPRAY_CHECKED_TOTAL_ML = 2000;
  var MAX_COUNT = 20;

  var TYPES = [
    { id: 'liquid', label: '액체·젤·크림 (일반)' },
    { id: 'spray', label: '인화성 없는 스프레이' },
    { id: 'flammable', label: '인화성 스프레이·살충제' },
    { id: 'medicine', label: '의약품 (처방전·소견서)' },
    { id: 'baby', label: '유아식·우유 (만 6세 이하 동반)' },
    { id: 'dutyfree', label: '면세점 구입 액체 (STEB)' }
  ];

  var ROUTES = [
    { id: 'intl', label: '국제선 (인천 출발)' },
    { id: 'domestic', label: '국내선' }
  ];

  var DEFAULTS = { value: 50, unit: 'ml', count: 1, typeId: 'liquid', routeId: 'intl' };

  var PRESETS = [
    { id: 'kit', label: '트래블 키트 50ml', value: 50, unit: 'ml', count: 1, typeId: 'liquid', routeId: 'intl' },
    { id: 'skin', label: '스킨 150ml', value: 150, unit: 'ml', count: 1, typeId: 'liquid', routeId: 'intl' },
    { id: 'perfume', label: '향수 100ml', value: 100, unit: 'ml', count: 1, typeId: 'liquid', routeId: 'intl' },
    { id: 'spray', label: '헤어스프레이 200ml', value: 200, unit: 'ml', count: 1, typeId: 'spray', routeId: 'intl' },
    { id: 'duty', label: '면세 주류 1L', value: 1000, unit: 'ml', count: 1, typeId: 'dutyfree', routeId: 'intl' }
  ];

  function typeById(id) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i];
    return null;
  }

  function routeById(id) {
    for (var i = 0; i < ROUTES.length; i++) if (ROUTES[i].id === id) return ROUTES[i];
    return null;
  }

  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  function round1(n) { return Math.round(n * 10) / 10; }
  function round2(n) { return Math.round(n * 100) / 100; }

  function fmt(n) {
    var v = Math.round(n * 10) / 10;
    var s = (Math.abs(v - Math.round(v)) < 1e-9) ? String(Math.round(v)) : v.toFixed(1);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function toMl(value, unit) {
    return (unit === 'oz') ? value * ML_PER_OZ : value;
  }

  function toOz(ml) {
    return ml / ML_PER_OZ;
  }

  /* 100ml 또는 이와 동등한 3.4온스 이하인지 — 입력 단위 그대로 비교합니다. */
  function isPerContainerOk(value, unit) {
    return (unit === 'oz') ? (value <= CONTAINER_OZ + 1e-6) : (value <= CONTAINER_ML + 1e-6);
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function invalidResult() {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '용기를 입력하세요',
      headline: '용기 용량을 0보다 크게 입력하세요',
      desc: '예: 50ml, 100ml, 3.4oz. 용기 표시 용량(내용물 양이 아님)을 넣으세요.',
      colors: [], rows: [], numbers: [], foot: ''
    };
  }

  /* ------------------------------------------------------------ 판정 로직 */
  function evaluate(input) {
    var raw = input || {};
    var value = Number(raw.value);
    var count = Math.round(Number(raw.count));
    var unit = raw.unit === 'oz' ? 'oz' : 'ml';
    var type = typeById(raw.typeId) || typeById('liquid');
    var route = routeById(raw.routeId) || routeById('intl');

    if (!isFinite(value) || value <= 0) return invalidResult();
    if (!isFinite(count) || count < 1) count = 1;
    if (count > MAX_COUNT) count = MAX_COUNT;

    var rawMl = toMl(value, unit);
    var ml = round1(rawMl);
    var oz = round2(toOz(rawMl));
    var totalMl = round1(rawMl * count);
    var totalOz = round2(toOz(rawMl) * count);
    var perOk = isPerContainerOk(value, unit);
    var bagPct = Math.min(999, Math.round(totalMl / BAG_ML * 100));
    var maxInBag = (perOk && rawMl > 0) ? Math.floor(BAG_ML / rawMl + 1e-9) : 0;
    var marginMl = round1(CONTAINER_ML - rawMl);
    if (unit === 'oz' && perOk && marginMl < 0) marginMl = 0;

    var status, tone, badge, headline, desc;
    var rows = [];
    var numbers = [];

    function pushNum(label, strong, em) {
      numbers.push({ label: label, strong: strong, em: em || '' });
    }
    function pushRow(name, strong, em) {
      rows.push({ name: name, strong: strong, em: em || '' });
    }

    var capText = fmt(ml) + 'ml · ' + oz + ' fl oz';
    var totalText = '총 ' + fmt(totalMl) + 'ml · ' + totalOz + ' fl oz (' + count + '개)';

    if (type.id === 'flammable') {
      status = 'prohibited'; tone = 'need';
      badge = '기내·위탁 모두 반입 불가';
      headline = '인화성 스프레이·살충제는 객실과 위탁 모두 실을 수 없습니다';
      desc = '인천공항 기준 인화성 살충제(에프킬라 등)는 객실·위탁수하물 모두 반입이 금지됩니다. 인화성 스프레이도 위험물로 분류될 수 있어 항공사·공항 안내를 확인하세요.';
      pushRow('기내 반입', '불가', '인화성 스프레이·살충제는 객실 반입 금지');
      pushRow('위탁수하물', '불가', '인화성 살충제는 위탁도 반입 불가 · 항공사 확인');
      pushRow('대안', '인화성 없는 스프레이로 준비', '위탁 시 1개 500ml 이하·총 2kg(2L) 이내');
    } else if (route.id === 'domestic') {
      status = 'domestic'; tone = 'ok';
      badge = '국내선 — 액체류 100ml 제한 없음';
      headline = '국내선은 액체류 100ml 제한이 없습니다';
      desc = '국내선은 국제선과 달리 액체·젤류 100ml 제한과 1L 지퍼백 규정이 없습니다. 다만 인화성 스프레이 등 항공위험물 기준은 적용됩니다.';
      if (type.id === 'spray') {
        pushRow('기내 반입', '가능', '국내선 액체류 제한 없음 · 인화성 없는 스프레이');
        pushRow('위탁수하물', '2kg(2L)·개당 500ml 이내', '항공위험물운송기준(인화성 없는 스프레이)');
      } else if (type.id === 'dutyfree') {
        pushRow('기내 반입', '가능', '국내선은 STEB 봉인봉투 규정 없음 · 면세점 안내 확인');
        pushRow('위탁수하물', '용량 제한 없음', '국내선 액체류 제한 없음');
      } else {
        pushRow('기내 반입', '가능', '국내선은 100ml·1L 지퍼백 규정 없음');
        pushRow('위탁수하물', '가능', '일반 액체류 용량 제한 없음');
      }
      pushRow('참고', '국제선 환승 시 기준', '환승·귀국편이 국제선이면 100ml·1L 기준이 다시 적용됩니다');
    } else if (type.id === 'medicine') {
      status = 'exempt'; tone = 'ok';
      badge = '의약품 — 처방전 있으면 100ml 초과도 가능';
      headline = '여행 중 필요한 양만 처방전·소견서와 함께 기내 반입할 수 있습니다';
      desc = '100ml를 넘는 액체 의약품(인슐린 등)은 의사 소견서 또는 처방전(국문·영문)을 지참하면 여행 중 사용할 만큼만 기내 반입할 수 있습니다. 여분은 위탁수하물로 보내세요.';
      pushRow('기내 반입', perOk ? '100ml 이하 — 지퍼백 규정 적용' : '처방전·소견서 지참 시 필요한 양만 허용', '인천공항 안내 · 검색요원에게 먼저 제시');
      pushRow('위탁수하물', '여분은 위탁', '처방전이 없으면 100ml 이하만 기내 반입 가능');
      pushRow('준비물', '처방전·의사 소견서', '국문 또는 영문 · 해외 공항 반입은 항공사에 확인');
    } else if (type.id === 'baby') {
      status = 'exempt'; tone = 'ok';
      badge = '유아식 — 여행 중 필요한 양 예외';
      headline = '만 6세 이하 자녀 동반 시 필요한 분량만 100ml 규정에서 예외됩니다';
      desc = '어린아이(만 6세 이하)를 동반한 승객이 휴대한 우유·물·주스·이유식·물티슈 등은 여행 중 사용할 분량에 한해 기내 반입이 허용됩니다. 1L 지퍼백에 억지로 넣지 않아도 되지만 검색 시 꺼내 보여 주세요.';
      pushRow('기내 반입', '가능 — 필요한 분량', '만 6세 이하 자녀 동반 승객 · 액체·젤·죽 형태 음식 포함');
      pushRow('검색', '따로 꺼내 제시', '추가 검색이 있을 수 있음');
      pushRow('참고', '자녀 나이 확인', '만 6세를 넘으면 100ml 이하 용기·1L 지퍼백 규정 적용');
    } else if (type.id === 'dutyfree') {
      status = 'dutyfree'; tone = 'ok';
      badge = '면세품 — STEB 봉인봉투 유지';
      headline = 'STEB 봉인봉투에 영수증과 함께 넣어 최종 목적지까지 개봉하지 마세요';
      desc = '공항 면세점에서 산 주류·화장품 등 액체류는 액체류 전용 변조 방지 봉투(STEB)에 넣어 봉인한 경우 용량과 관계없이 기내 반입이 가능합니다. 봉투를 열거나 영수증을 빼면 100ml 규정이 적용됩니다.';
      pushRow('기내 반입', '가능 — 용량 무관', 'STEB 봉인봉투+구매 영수증 · 최종 목적지까지 미개봉');
      pushRow('환승', '재검색 시 공항별 기준', '환승 공항에서 봉투를 열거나 재검색을 요구하면 달라질 수 있음');
      pushRow('위탁', '일반 액체 용량 제한 없음', '인화성 주류는 위탁도 제한(도수 기준)');
      pushRow('입력 용량', capText, '면세품은 용량보다 봉인 상태가 기준');
    } else if (type.id === 'spray') {
      if (perOk) {
        if (totalMl <= BAG_ML + 1e-9) {
          status = 'ok'; tone = 'ok';
          badge = '기내 반입 가능 — 스프레이';
          headline = '100ml 이하 용기 — 1L 투명 지퍼백에 담아 기내 반입';
          desc = '인화성 없는 스프레이는 100ml 이하 용기로 1L 투명 지퍼백(1인 1개)에 넣으면 기내 반입이 가능합니다. 위탁할 때는 1개 500ml 이하·총 2kg(2L) 이내입니다.';
          pushRow('기내 반입', '가능 — 100ml 이하', '1L 투명 지퍼백 1인 1개 · 완전히 닫히게');
          pushRow('위탁수하물', '1개 500ml 이하 · 총 2kg(2L)', '인화성 없는 스프레이 기준');
        } else {
          status = 'bag_over'; tone = 'warn';
          badge = '1L 지퍼백 초과 — 일부 위탁 필요';
          headline = '용기는 100ml 이하지만 총량이 1L를 넘습니다';
          desc = '한 사람당 1L 투명 지퍼백 1개만 기내에 들 수 있습니다. 지퍼백에 담을 수 있는 개수만큼만 기내로, 나머지는 위탁하세요.';
          pushRow('기내 반입', '일부만 — 1L 지퍼백 1개', '최대 ' + maxInBag + '개까지 담을 수 있음');
          pushRow('위탁수하물', '1개 500ml 이하 · 총 2kg(2L)', '인화성 없는 스프레이 기준');
        }
      } else if (rawMl <= SPRAY_CHECKED_PER_ML + 1e-9) {
        status = 'checked'; tone = 'warn';
        badge = '100ml 초과 — 위탁만 가능';
        headline = '기내 반입은 불가, 위탁수하물로 보내세요';
        desc = '100ml를 넘는 스프레이는 기내 반입이 불가합니다. 인화성 없는 스프레이는 위탁 시 1개 500ml 이하·총 2kg(2L) 이내에서 가능합니다.';
        pushRow('기내 반입', '불가 — 100ml 초과', '용기 표시 용량 기준');
        pushRow('위탁수하물', '가능 — 1개 ' + fmt(ml) + 'ml', '500ml 이하 · ' + count + '개 총 ' + fmt(totalMl) + 'ml(2,000ml 이내' + (totalMl <= SPRAY_CHECKED_TOTAL_ML ? '' : ' 아님') + ')');
      } else {
        status = 'checked_over'; tone = 'need';
        badge = '위탁 기준 500ml 초과 — 반입 불가';
        headline = '500ml를 넘는 스프레이는 기내·위탁 모두 반입할 수 없습니다';
        desc = '인화성 없는 스프레이는 위탁수하물도 1개 500ml 이하·총 2kg(2L) 이내만 가능합니다. 500ml를 넘는 용기는 나눠 담거나 다른 제품으로 준비하세요.';
        pushRow('기내 반입', '불가 — 100ml 초과', '용기 표시 용량 기준');
        pushRow('위탁수하물', '불가 — 500ml 초과', '1개 500ml 이하·총 2kg(2L) 이내');
      }
    } else {
      if (perOk) {
        if (totalMl <= BAG_ML + 1e-9) {
          status = 'ok'; tone = 'ok';
          badge = '기내 반입 가능';
          headline = '100ml 이하 용기 — 1L 투명 지퍼백에 담아 기내 반입';
          desc = '모든 용기가 100ml 이하이고 합계가 1L 이하면 투명하고 닫을 수 있는 지퍼백(20.5×20.5 또는 15×25cm) 1개에 담아 기내에 들 수 있습니다. 내용물이 적어도 용기 표시 용량이 기준입니다.';
          pushRow('기내 반입', '가능 — 100ml 이하', '1L 투명 지퍼백 1인 1개 · 완전히 닫힐 만큼만');
          pushRow('위탁수하물', '가능 — 용량 제한 없음', '100ml 초과 용기·남은 양은 위탁으로');
          pushRow('1L 지퍼백', '최대 ' + maxInBag + '개까지', '총 ' + fmt(totalMl) + 'ml · 지퍼백의 ' + bagPct + '%');
        } else {
          status = 'bag_over'; tone = 'warn';
          badge = '1L 지퍼백 초과 — 일부 위탁 필요';
          headline = '용기는 100ml 이하지만 합계가 1L를 넘습니다';
          desc = '한 사람당 1L 투명 지퍼백 1개만 기내에 들 수 있습니다. 지퍼백에 담을 수 있는 개수만큼만 기내로, 나머지는 위탁하세요.';
          pushRow('기내 반입', '일부만 — 1L 지퍼백 1개', '최대 ' + maxInBag + '개까지 · 나머지는 위탁');
          pushRow('위탁수하물', '가능 — 용량 제한 없음', '일반 액체류는 위탁 용량 제한 없음');
        }
      } else {
        status = 'checked'; tone = 'need';
        badge = '100ml 초과 — 위탁 필요';
        headline = '용기 표시 용량이 100ml를 넘어 기내 반입이 불가합니다';
        desc = '내용물이 조금 남아 있어도 용기 표시 용량이 100ml를 넘으면 기내에 들 수 없습니다. 여행용 공병에 덜어 담거나 위탁수하물로 부치세요. 일반 액체류는 위탁 용량 제한이 없습니다.';
        pushRow('기내 반입', '불가 — 100ml 초과', '내용물 잔여량과 무관 · 용기 용량 기준');
        pushRow('위탁수하물', '가능 — 용량 제한 없음', '일반 액체·젤·크림');
        pushRow('대안', '100ml 이하 공병에 나눠 담기', '공병도 용기 표시 용량이 100ml 이하여야 함');
      }
    }

    pushNum('용기 용량', fmt(ml) + ' ml', oz + ' fl oz');
    if (route.id === 'domestic') {
      pushNum('100ml 기준', '국내선 제한 없음', '국제선 환승 시 적용');
    } else if (perOk) {
      pushNum('100ml 기준', marginMl > 0 ? '여유 ' + fmt(marginMl) + 'ml' : '기준 이내', '용기 표시 용량 기준');
    } else {
      /* 20차 수정: marginMl은 초과일 때 음수다. 예전 코드는 Math.max(0, marginMl)로 0을 만든 뒤
         -1을 곱해 150ml 용기도 '초과 0ml'로 표시했다. 실제 초과량(rawMl - 100)을 그대로 쓴다. */
      var overMl = round1(rawMl - CONTAINER_ML);
      if (overMl <= 0) overMl = 0.1;
      pushNum('100ml 기준', '초과 ' + fmt(overMl) + 'ml', '기내 반입 불가');
    }
    pushNum('전체 용량 (' + count + '개)', fmt(totalMl) + ' ml', totalOz + ' fl oz · 지퍼백 ' + bagPct + '%');
    pushNum('1L 지퍼백 최대', (perOk && route.id !== 'domestic' ? maxInBag + '개' : (route.id === 'domestic' ? '제한 없음' : '0개')), '1인 1개 · 1,000ml 기준');

    var foot = '기준일 ' + UPDATED + ' · 인천국제공항공사 보안검색 안내와 국토교통부 「액체·분무·겔류 등 항공기내 휴대 반입 금지물질 운영기준」 제5조를 정리한 참고값입니다. 항공사·도착지 공항에 따라 더 엄격할 수 있으니 출국 전 공식 안내를 다시 확인하세요.';

    return {
      valid: true,
      status: status, tone: tone, badge: badge,
      headline: headline, desc: desc,
      ml: ml, oz: oz, totalMl: totalMl, totalOz: totalOz,
      count: count, unit: unit, typeId: type.id, routeId: route.id,
      perOk: perOk, bagPct: bagPct, maxInBag: maxInBag, marginMl: marginMl,
      capText: capText, totalText: totalText,
      numbers: numbers, rows: rows, foot: foot
    };
  }

  /* ------------------------------------------------------------ 결과 HTML */
  function summaryText(r) {
    if (!r || !r.valid) return '에어픽 기내 액체류 계산기 — 용기를 입력하세요.\nairpick-kr.github.io/liquid-carryon.html';
    var type = typeById(r.typeId), route = routeById(r.routeId);
    var lines = [];
    lines.push('[에어픽 기내 액체류 100ml·oz 계산]');
    lines.push('- 입력: ' + fmt(r.ml) + 'ml(' + r.oz + ' fl oz) × ' + r.count + '개 · ' + (type ? type.label : '') + ' · ' + (route ? route.label : ''));
    lines.push('- 판정: ' + r.badge);
    lines.push('- ' + r.headline);
    for (var i = 0; i < r.rows.length; i++) {
      lines.push('- ' + r.rows[i].name + ': ' + r.rows[i].strong + (r.rows[i].em ? ' (' + r.rows[i].em + ')' : ''));
    }
    lines.push('- 전체 ' + fmt(r.totalMl) + 'ml · 1L 지퍼백 ' + r.bagPct + '% · 최대 ' + r.maxInBag + '개');
    lines.push('airpick-kr.github.io/liquid-carryon.html');
    return lines.join('\n');
  }

  function resultHTML(r) {
    if (!r) return '';
    var html = '<div class="liq__top liq__top--' + r.tone + '">';
    html += '<span class="liq__badge liq__badge--' + r.tone + '">' + esc(r.badge) + '</span>';
    html += '<p class="liq__headline">' + esc(r.headline) + '</p>';
    html += '<p class="liq__desc">' + esc(r.desc) + '</p>';
    if (r.numbers && r.numbers.length) {
      html += '<ul class="liq__numbers">';
      for (var i = 0; i < r.numbers.length; i++) {
        var n = r.numbers[i];
        html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' +
          (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.rows && r.rows.length) {
      html += '<ul class="liq__rows">';
      for (var j = 0; j < r.rows.length; j++) {
        var row = r.rows[j];
        html += '<li><span class="liq__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' +
          (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.foot) html += '<p class="liq__foot">' + esc(r.foot) + '</p>';
    html += '</div>';
    return html;
  }

  /* ================================================================ 화면 연결 */
  var uiState = {
    value: DEFAULTS.value, unit: DEFAULTS.unit, count: DEFAULTS.count,
    typeId: DEFAULTS.typeId, routeId: DEFAULTS.routeId
  };
  var lastResult = null;
  var presetApplied = false;

  function el(id) { return document.getElementById(id); }

  function setStatus(msg) {
    var node = el('liq-copy-status');
    if (node) node.textContent = msg || '';
  }

  function syncDom() {
    if (el('liq-value')) el('liq-value').value = uiState.value;
    if (el('liq-unit')) el('liq-unit').value = uiState.unit;
    if (el('liq-count')) el('liq-count').value = uiState.count;
    if (el('liq-type')) el('liq-type').value = uiState.typeId;
    if (el('liq-route')) el('liq-route').value = uiState.routeId;
  }

  function readForm() {
    return {
      value: el('liq-value') ? el('liq-value').value : uiState.value,
      unit: el('liq-unit') ? el('liq-unit').value : uiState.unit,
      count: el('liq-count') ? el('liq-count').value : uiState.count,
      typeId: el('liq-type') ? el('liq-type').value : uiState.typeId,
      routeId: el('liq-route') ? el('liq-route').value : uiState.routeId
    };
  }

  function update() {
    var raw = readForm();
    uiState.value = raw.value;
    uiState.unit = raw.unit === 'oz' ? 'oz' : 'ml';
    uiState.count = raw.count;
    uiState.typeId = raw.typeId || 'liquid';
    uiState.routeId = raw.routeId || 'intl';
    var result = evaluate({
      value: uiState.value, unit: uiState.unit, count: uiState.count,
      typeId: uiState.typeId, routeId: uiState.routeId
    });
    lastResult = result;
    var box = el('liq-result');
    if (box) box.innerHTML = resultHTML(result);
  }

  function applyPreset(p) {
    if (!p) return;
    uiState.value = p.value;
    uiState.unit = p.unit;
    uiState.count = p.count;
    uiState.typeId = p.typeId;
    uiState.routeId = p.routeId;
    presetApplied = true;
    syncDom();
    setStatus('');
    update();
  }

  function resetAll() {
    uiState.value = DEFAULTS.value;
    uiState.unit = DEFAULTS.unit;
    uiState.count = DEFAULTS.count;
    uiState.typeId = DEFAULTS.typeId;
    uiState.routeId = DEFAULTS.routeId;
    presetApplied = false;
    syncDom();
    setStatus('');
    update();
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) {
      setStatus(ok ? '기내 액체류 판정을 복사했습니다. 메모·단톡방에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 판정을 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 기내 액체류 100ml 계산', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('liq-form')) return;

    syncDom();
    ['liq-value', 'liq-unit', 'liq-count', 'liq-type', 'liq-route'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });

    var presets = el('liq-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-liq-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var id = t.getAttribute('data-liq-preset');
        applyPreset(presetById(id));
      });
    }

    var form = el('liq-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('liq-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('liq-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('liq-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    if (!presetApplied) update();
  }

  var api = {
    UPDATED: UPDATED,
    ML_PER_OZ: ML_PER_OZ,
    CONTAINER_ML: CONTAINER_ML,
    CONTAINER_OZ: CONTAINER_OZ,
    BAG_ML: BAG_ML,
    MAX_COUNT: MAX_COUNT,
    TYPES: TYPES,
    ROUTES: ROUTES,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    typeById: typeById,
    routeById: routeById,
    presetById: presetById,
    round1: round1,
    round2: round2,
    fmt: fmt,
    toMl: toMl,
    toOz: toOz,
    isPerContainerOk: isPerContainerOk,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.AirPickLiquidCarryon = api;
  g.LiquidCarryonUI = {
    init: init,
    render: update,
    state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset,
    resetAll: resetAll,
    copySummary: copySummary,
    shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
