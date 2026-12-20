/* =========================================================================
   에어픽(AirPick) · 해외 직구·면세 합산 관세 계산기 (목록통관 $150 / 미국 $200)
   -------------------------------------------------------------------------
   · 해외 직구(특송) 물품의 주문(물품)을 줄별로 넣으면
     1) 목록통관 면세 한도 — 원칙 미화 150달러 이하, 한미 FTA 특송
        물품 통관 특례에 해당하는 미국발 물품은 200달러 이하 — 안인지
     2) 같은 해외공급자·같은 날 구매를 나눠 받거나 한 운송장(B/L·AWB)으로
        묶여 들어온 '합산 대상' 묶음을 합쳐 판정하고 합산과세 주의를 안내
     3) 품목별 관세율(의류·신발 13%, 화장품·가방·시계·완구·건강기능식품
        등 8%, IT 기기 0%)과 부가가치세 10%로 예상 세액을 계산
     4) 영양제·건강기능식품은 목록통관 배제 품목(미국발도 150달러 기준)으로
        보고, 자가사용 인정기준 총 6병 초과 여부를 경고
   · 기준일 2026-12-21.
       - 관세법 제94조 제4호, 같은 법 시행규칙 제45조 제2항 제1호
         (2026-07-31 시행): 자가사용 소액물품 물품가격 150달러 이하 관세 면제
       - 부가가치세법 제27조 제6호: 관세가 면제되는 소액물품은 부가가치세도 면제
       - 한미 FTA 특례법 시행령 제35조·시행규칙 제29조, 특송물품 수입통관
         사무처리에 관한 고시(관세청고시 제2026-56호, 2026-09-29 시행)
         제9조 제1항: 목록통관 특송물품 150달러 이하(한미 FTA 특례 물품 200달러)
       - 수입통관 사무처리에 관한 고시(관세청고시 제2025-66호, 2025-12-17 시행)
         제67조·제68조·별표 11: 같은 해외공급자·같은 날 구매 분할 반입(제3호),
         하나의 B/L·AWB 분할 통관(제1호) 합산. 입항일 기준(옛 제2호)은
         2022-11-17 삭제. 합산 금액은 150달러 기준과 비교(조문상 '소액물품'
         기준). 건강기능식품 자가사용 인정기준 총 6병(종류 합산)
       - 관세율: 관세청 예상세액 조회 기준 대표 기본세율 — 의류·신발 13%,
         가방·시계·화장품·건강기능식품·완구·기타 8%, ITA 품목(스마트폰·
         노트북·태블릿) 0%. 부가세 10%. 도서는 부가세 면제
       - 과세가격 = 물품가격(상품가 + 현지 세금·현지 배송비) + 국제 운임·보험료.
         면세 한도 판정은 물품가격, 과세는 과세가격 전체
       - 관세청 고시환율 기본값 1,317.78원(2026-12-13 ~ 12-19)
   · (tests/overseas-customs.test.js 에서 검증)
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-21';

  var RULES = {
    generalThresholdUsd: 150,
    usThresholdUsd: 200,
    combinedThresholdUsd: 150,
    vatRate: 0.10,
    defaultFx: 1317.78,
    fxPeriod: '2026-12-13 ~ 2026-12-19',
    supplementMaxBottles: 6,
    exciseThresholdKrw: 2000000,
    perfumeExciseMl: 60,
    clothingRate: 0.13,
    shoesRate: 0.13,
    generalDutyRate: 0.08
  };

  /* 품목 분류 — clearance: 'list' 목록통관 대상 / 'excluded' 목록통관 배제 */
  var CATEGORIES = [
    { id: 'clothing', label: '의류', dutyRate: 0.13, clearance: 'list', vat: true,
      note: '상의·하의·아우터 (소재 무관)' },
    { id: 'shoes', label: '신발', dutyRate: 0.13, clearance: 'list', vat: true,
      note: '운동화·구두 포함' },
    { id: 'bag', label: '가방·지갑', dutyRate: 0.08, clearance: 'list', vat: true,
      note: '과세가격 200만원 초과 시 개별소비세 20% 추가' },
    { id: 'watch', label: '시계', dutyRate: 0.08, clearance: 'list', vat: true,
      note: '과세가격 200만원 초과 시 개별소비세 20% 추가' },
    { id: 'cosmetics', label: '화장품', dutyRate: 0.08, clearance: 'list', vat: true,
      note: '일반 화장품 (기능성 화장품은 목록통관 배제) · 향수 60ml 초과는 개별소비세 별도' },
    { id: 'supplement', label: '영양제·건강기능식품', dutyRate: 0.08, clearance: 'excluded', vat: true,
      note: '목록통관 배제 — 미국발도 $150 기준 · 자가사용 총 6병' },
    { id: 'it', label: '전자제품 (스마트폰·노트북·태블릿)', dutyRate: 0.0, clearance: 'list', vat: true,
      note: '정보기술협정(ITA) 관세 0% — 부가세만' },
    { id: 'electronics', label: '전자제품 (이어폰·카메라·TV·가전)', dutyRate: 0.08, clearance: 'list', vat: true,
      note: '전파 적합성평가 대상은 개인 1대 자가사용 면제 조건 확인' },
    { id: 'toys', label: '완구·스포츠·기타 잡화', dutyRate: 0.08, clearance: 'list', vat: true,
      note: '완구·운동용품·취미용품 등' },
    { id: 'book', label: '도서', dutyRate: 0.0, clearance: 'list', vat: false,
      note: '책은 관세·부가세 모두 면제' }
  ];

  var COUNTRIES = [
    { id: 'US', label: '미국' },
    { id: 'other', label: '그 외 국가' }
  ];

  /* 빠른 예시 — 금액은 샘플 */
  var EXAMPLES = {
    usClothing: {
      currency: 'USD',
      rows: [{ name: '미국 재킷', category: 'clothing', price: 180, shipping: 15, country: 'US', combined: false }]
    },
    usClothingOver: {
      currency: 'USD',
      rows: [{ name: '미국 재킷', category: 'clothing', price: 230, shipping: 20, country: 'US', combined: false }]
    },
    usSupplement: {
      currency: 'USD',
      rows: [{ name: '비타민 6병', category: 'supplement', price: 130, shipping: 12, bottles: 6, country: 'US', combined: false }]
    },
    usSupplementOver: {
      currency: 'USD',
      rows: [{ name: '비타민·오메가3 7병', category: 'supplement', price: 160, shipping: 12, bottles: 7, country: 'US', combined: false }]
    },
    splitSame: {
      currency: 'USD',
      rows: [
        { name: '같은 판매자 주문 1', category: 'clothing', price: 90, shipping: 0, country: 'US', combined: true },
        { name: '같은 판매자 주문 2', category: 'toys', price: 80, shipping: 0, country: 'US', combined: true }
      ]
    },
    splitOther: {
      currency: 'USD',
      rows: [
        { name: '다른 판매자 주문 1', category: 'clothing', price: 90, shipping: 0, country: 'US', combined: false },
        { name: '다른 판매자 주문 2', category: 'toys', price: 80, shipping: 0, country: 'US', combined: false }
      ]
    }
  };

  /* ------------------------------------------------------------- 도우미 */
  function num(value) {
    var n = Number(value);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function categoryById(id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i];
    }
    return null;
  }

  function countryLabel(id) {
    for (var i = 0; i < COUNTRIES.length; i++) {
      if (COUNTRIES[i].id === id) return COUNTRIES[i].label;
    }
    return '그 외 국가';
  }

  function formatKrw(value) {
    var n = Math.round(Number(value) || 0);
    var neg = n < 0;
    if (neg) n = -n;
    var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s + '원';
  }

  function formatUsd(value, digits) {
    var d = digits === undefined ? 2 : digits;
    var n = Number(value) || 0;
    return '$' + n.toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatRate(value) {
    var n = Number(value) || 0;
    return String(Math.round(n * 100) / 100);
  }

  function ratePercent(rate) {
    return Math.round((Number(rate) || 0) * 1000) / 10;
  }

  /* ------------------------------------------------------------- 계산 */
  function thresholdFor(cat, country) {
    if (!cat || cat.clearance === 'excluded') return RULES.generalThresholdUsd;
    return country === 'US' ? RULES.usThresholdUsd : RULES.generalThresholdUsd;
  }

  /* input: { fx, currency('USD'|'KRW'), rows:[{name, category, price, shipping, bottles, country, combined}] } */
  function evaluate(input) {
    var o = input || {};
    var fx = num(o.fx) || RULES.defaultFx;
    var currency = o.currency === 'KRW' ? 'KRW' : 'USD';
    var rawRows = Array.isArray(o.rows) ? o.rows : [];
    var rows = [];
    var i;

    for (i = 0; i < rawRows.length; i++) {
      var raw = rawRows[i] || {};
      var cat = categoryById(raw.category) || CATEGORIES[CATEGORIES.length - 1];
      var rawPrice = num(raw.price);
      var rawShip = num(raw.shipping);
      if (rawPrice <= 0 && rawShip <= 0) continue;
      var priceUsd = currency === 'KRW' ? rawPrice / fx : rawPrice;
      var shipUsd = currency === 'KRW' ? rawShip / fx : rawShip;
      if (priceUsd <= 0 && shipUsd <= 0) continue;
      var country = raw.country === 'US' ? 'US' : 'other';
      var bottles = cat.id === 'supplement' ? Math.floor(num(raw.bottles)) : 0;
      rows.push({
        index: rows.length,
        name: String(raw.name || '').trim() || cat.label,
        category: cat.id,
        categoryLabel: cat.label,
        categoryNote: cat.note,
        dutyRate: cat.dutyRate,
        vatExempt: cat.vat === false,
        clearance: cat.clearance,
        listAllowed: cat.clearance !== 'excluded',
        country: country,
        countryLabel: countryLabel(country),
        combined: !!raw.combined,
        priceUsd: priceUsd,
        shippingUsd: shipUsd,
        assessUsd: priceUsd + shipUsd,
        bottles: bottles,
        thresholdUsd: thresholdFor(cat, country),
        inCombinedGroup: false,
        taxable: false,
        assessKrw: 0,
        duty: 0,
        vat: 0,
        tax: 0
      });
    }

    /* 합산과세 묶음: 합산 대상으로 체크한 줄이 2개 이상일 때만 한 묶음으로 합산 */
    var combinedRows = [];
    for (i = 0; i < rows.length; i++) if (rows[i].combined) combinedRows.push(rows[i]);
    var combinedUsed = combinedRows.length >= 2;
    var combinedGoodsUsd = 0;
    var combinedShipUsd = 0;
    var combinedTaxable = false;
    for (i = 0; i < rows.length; i++) {
      if (combinedUsed && rows[i].combined) {
        rows[i].inCombinedGroup = true;
        combinedGoodsUsd += rows[i].priceUsd;
        combinedShipUsd += rows[i].shippingUsd;
      }
    }
    if (combinedUsed) {
      combinedTaxable = combinedGoodsUsd > RULES.combinedThresholdUsd;
      for (i = 0; i < rows.length; i++) {
        if (!rows[i].inCombinedGroup) continue;
        rows[i].thresholdUsd = RULES.combinedThresholdUsd;
        rows[i].taxable = combinedTaxable || rows[i].priceUsd > rows[i].thresholdUsd;
      }
    }
    for (i = 0; i < rows.length; i++) {
      if (rows[i].inCombinedGroup) continue;
      rows[i].taxable = rows[i].priceUsd > rows[i].thresholdUsd;
    }

    /* 세액 — 과세가격 = (물품가 + 국제 배송비) × 환율, 관세 = 과세가격 × 관세율, 부가세 = (과세가격 + 관세) × 10% */
    var totalDuty = 0;
    var totalVat = 0;
    var totalTax = 0;
    var taxableCount = 0;
    var exemptCount = 0;
    var supplementBottles = 0;
    var hasSupplement = false;
    var hasUs = false;
    var hasCosmetics = false;
    var exciseWatch = false;

    for (i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.country === 'US') hasUs = true;
      if (row.category === 'supplement') {
        hasSupplement = true;
        supplementBottles += row.bottles;
      }
      if (row.category === 'cosmetics') hasCosmetics = true;
      row.assessKrw = row.assessUsd * fx;
      if (row.taxable) {
        taxableCount += 1;
        row.duty = Math.round(row.assessKrw * row.dutyRate);
        row.vat = row.vatExempt ? 0 : Math.round((row.assessKrw + row.duty) * RULES.vatRate);
        row.tax = row.duty + row.vat;
        totalDuty += row.duty;
        totalVat += row.vat;
        totalTax += row.tax;
        if ((row.category === 'bag' || row.category === 'watch') && row.assessKrw > RULES.exciseThresholdKrw) exciseWatch = true;
      } else {
        exemptCount += 1;
      }
    }
    var supplementOver = supplementBottles > RULES.supplementMaxBottles;

    var empty = rows.length === 0;
    var verdict = empty ? 'empty' : (taxableCount > 0 ? 'taxable' : 'exempt');
    var badge;
    var headline;
    if (empty) {
      badge = '주문을 넣어 주세요';
      headline = '물품과 금액을 넣으면 면세 여부와 예상 관세·부가세를 계산합니다.';
    } else if (verdict === 'exempt') {
      badge = '면세 한도 안 — 세금 0원';
      headline = '면세 수입 가능 — 물품 가격이 적용 한도 이하라 관세·부가세가 없습니다.';
    } else {
      badge = '한도 초과 — 예상 세액 ' + formatKrw(totalTax);
      headline = '과세 대상 — 한도를 넘으면 넘은 금액이 아니라 물품 전체에 관세·부가세가 붙습니다.';
    }

    var flags = [];
    if (combinedUsed) {
      if (combinedTaxable) {
        flags.push({ tone: 'warn', text: '합산과세 — 합산 대상 ' + combinedRows.length + '건의 물품 가격 합계는 ' + formatUsd(combinedGoodsUsd, 2) + '으로 합산 기준 ' + formatUsd(RULES.combinedThresholdUsd, 0) + '을 넘어, 묶음의 모든 줄에 세금이 붙습니다.' });
      } else {
        flags.push({ tone: 'ok', text: '합산 대상 ' + combinedRows.length + '건의 물품 가격 합계는 ' + formatUsd(combinedGoodsUsd, 2) + ' — 합산 기준 ' + formatUsd(RULES.combinedThresholdUsd, 0) + ' 이하라 면세입니다.' });
      }
      flags.push({ tone: 'info', text: '같은 날 입항했다는 이유만으로는 합산과세되지 않습니다(2022-11-17 고시 개정). 같은 해외공급자에게 같은 날 구매해 나눠 받거나, 하나의 운송장(B/L·AWB)으로 묶여 분할 통관할 때만 합산합니다.' });
    }
    if (hasUs) {
      flags.push({ tone: 'info', text: '미국발 $200 목록통관 특례 — 한미 FTA 특송물품 통관 특례에 해당하는 물품에만 적용됩니다. 목록통관 배제 품목(영양제·건강기능식품 등)이거나 일반수입신고 대상이면 미국발이라도 $150 기준입니다.' });
    }
    if (hasSupplement) {
      flags.push({ tone: 'info', text: '영양제·건강기능식품은 목록통관 배제 품목 — 일반수입신고 대상이라 미국발도 $150 기준이고, 자가사용 인정기준은 종류를 합쳐 총 6병(증정품 포함)입니다.' });
    }
    if (supplementOver) {
      flags.push({ tone: 'warn', text: '영양제 총 ' + supplementBottles + '병 — 자가사용 인정기준 6병 초과: 세금과 별개로 식약처 수입 요건확인이 필요하고, 요건을 갖추지 못하면 반송·폐기될 수 있습니다.' });
    }
    if (hasCosmetics) {
      flags.push({ tone: 'info', text: '향수는 용량 60ml 초과 시 개별소비세 7%와 교육세가 따로 붙습니다(이 계산에는 반영하지 않았습니다). 기능성 화장품은 목록통관 배제 품목입니다.' });
    }
    if (exciseWatch) {
      flags.push({ tone: 'warn', text: '가방·시계는 과세가격 200만원을 넘으면 개별소비세 20%(교육세 30% 포함)가 추가로 붙습니다. 이 계산에는 반영하지 않았습니다.' });
    }
    flags.push({ tone: 'info', text: '면세 판정은 물품 가격(상품가 + 현지 세금·현지 배송비) 기준이고, 과세가격은 여기에 국제 배송비·보험료를 더해 계산합니다. 참고용 계산이므로 실제 세액은 세관의 품목분류·과세가격 결정과 입국일의 고시환율에 따라 달라집니다.' });

    return {
      empty: empty,
      ok: !empty,
      verdict: verdict,
      badge: badge,
      headline: headline,
      fx: fx,
      currency: currency,
      rows: rows,
      totalDuty: totalDuty,
      totalVat: totalVat,
      totalTax: totalTax,
      taxableCount: taxableCount,
      exemptCount: exemptCount,
      combinedUsed: combinedUsed,
      combinedCount: combinedRows.length,
      combinedGoodsUsd: combinedGoodsUsd,
      combinedShipUsd: combinedShipUsd,
      combinedThresholdUsd: RULES.combinedThresholdUsd,
      combinedTaxable: combinedTaxable,
      hasSupplement: hasSupplement,
      supplementBottles: supplementBottles,
      supplementOver: supplementOver,
      flags: flags
    };
  }

  /* ------------------------------------------------------------- 화면 */
  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function pill(taxable) {
    return taxable
      ? '<span class="oc__pill oc__pill--over">과세</span>'
      : '<span class="oc__pill oc__pill--ok">면세</span>';
  }

  function resultHTML(result) {
    var r = result || evaluate({});
    var i;
    if (r.empty) {
      return '<div class="oc__top oc__top--empty">' +
        '<span class="oc__badge oc__badge--none">' + esc(r.badge) + '</span>' +
        '<p class="oc__headline">' + esc(r.headline) + '</p>' +
        '<p class="oc__desc">품목과 물품 가격(달러 또는 원화)을 넣고, 국제 배송비가 있으면 따로 적어 주세요. 맨 위 예시를 누르면 바로 채워집니다.</p>' +
      '</div>';
    }
    var topCls = r.verdict === 'exempt' ? 'oc__top oc__top--ok' : 'oc__top oc__top--over';
    var badgeCls = r.verdict === 'exempt' ? 'oc__badge oc__badge--ok' : 'oc__badge oc__badge--over';
    var html = '<div class="' + topCls + '">' +
      '<span class="' + badgeCls + '">' + esc(r.badge) + '</span>' +
      '<p class="oc__headline">' + esc(r.headline) + '</p>' +
      '<p class="oc__desc">과세 환율 1달러 ' + formatRate(r.fx) + '원 · 입력 통화 ' + (r.currency === 'KRW' ? '원화(KRW)' : '달러(USD)') + '</p>' +
    '</div>';

    html += '<ul class="oc__numbers">' +
      '<li class="' + (r.totalTax > 0 ? 'oc__num--bad' : 'oc__num--good') + '"><span>예상 세액 합계</span><strong>' + formatKrw(r.totalTax) + '</strong><em>관세 ' + formatKrw(r.totalDuty) + ' · 부가세 ' + formatKrw(r.totalVat) + '</em></li>' +
      '<li><span>주문 판정</span><strong>' + r.exemptCount + '면세 · ' + r.taxableCount + '과세</strong><em>총 ' + r.rows.length + '건' + (r.combinedUsed ? ' · 합산 묶음 ' + r.combinedCount + '건' : '') + '</em></li>' +
    '</ul>';

    html += '<h3 class="oc__sub">주문별 판정</h3><ul class="oc__rows">';
    for (i = 0; i < r.rows.length; i++) {
      var row = r.rows[i];
      var thresholdText = row.inCombinedGroup
        ? '합산 기준 ' + formatUsd(r.combinedThresholdUsd, 0)
        : (row.listAllowed
          ? (row.country === 'US' ? '미국 목록통관 $200' : '목록통관 $150')
          : '목록통관 배제 · $150');
      html += '<li class="oc__rowitem' + (row.taxable ? ' oc__rowitem--tax' : '') + '">' +
        '<div class="oc__rowitem-head"><strong>' + esc(row.name) + '</strong>' + pill(row.taxable) + '</div>' +
        '<p class="oc__rowitem-sub">' + esc(row.categoryLabel) + ' · ' + esc(row.countryLabel) + ' · 관세율 ' + ratePercent(row.dutyRate) + '%' +
          (row.bottles ? ' · ' + row.bottles + '병' : '') + (row.inCombinedGroup ? ' · 합산 대상' : '') + '</p>' +
        '<p class="oc__rowitem-line">물품 ' + formatUsd(row.priceUsd, 2) + (row.shippingUsd > 0 ? ' + 국제 배송 ' + formatUsd(row.shippingUsd, 2) : '') +
          ' → 과세가격 ' + formatKrw(row.assessKrw) + ' · 한도 ' + esc(thresholdText) + '</p>' +
        (row.taxable
          ? '<p class="oc__rowitem-tax">관세 ' + ratePercent(row.dutyRate) + '% ' + formatKrw(row.duty) +
            (row.vatExempt ? ' · 부가세 면제(도서)' : ' · 부가세 10% ' + formatKrw(row.vat)) +
            ' → <strong>' + formatKrw(row.tax) + '</strong></p>'
          : '<p class="oc__rowitem-line">면세 한도 이하 — 세금 0원</p>') +
      '</li>';
    }
    html += '</ul>';

    if (r.combinedUsed) {
      html += '<div class="oc__box">' +
        '<h3 class="oc__sub">합산과세 체크</h3>' +
        '<ul class="oc__lines">' +
          '<li><span>합산 대상 물품 가격 합계</span><strong>' + formatUsd(r.combinedGoodsUsd, 2) + '</strong></li>' +
          '<li><span>합산 기준 (조문상 소액물품 기준)</span><strong>' + formatUsd(r.combinedThresholdUsd, 0) + '</strong></li>' +
          '<li class="' + (r.combinedTaxable ? 'oc__line-bad' : 'oc__line-good') + '"><span>판정</span><strong>' + (r.combinedTaxable ? '합산 기준 초과 — 전체 과세' : '합산 기준 이하 — 면세') + '</strong></li>' +
        '</ul>' +
      '</div>';
    }

    if (r.hasSupplement) {
      html += '<div class="oc__box">' +
        '<h3 class="oc__sub">영양제 자가사용 6병 체크</h3>' +
        '<ul class="oc__lines">' +
          '<li><span>영양제·건강기능식품 병 수 합계</span><strong>' + r.supplementBottles + '병</strong></li>' +
          '<li class="' + (r.supplementOver ? 'oc__line-bad' : 'oc__line-good') + '"><span>자가사용 인정기준 6병</span><strong>' + (r.supplementOver ? '초과 — 요건확인 필요' : '이내') + '</strong></li>' +
        '</ul>' +
      '</div>';
    }

    html += '<ul class="oc__flags">';
    for (i = 0; i < r.flags.length; i++) {
      var f = r.flags[i];
      var cls = f.tone === 'warn' ? 'oc__flag oc__flag--warn' : (f.tone === 'ok' ? 'oc__flag oc__flag--ok' : 'oc__flag oc__flag--info');
      html += '<li class="' + cls + '">' + esc(f.text) + '</li>';
    }
    html += '</ul>';

    html += '<p class="oc__foot">기준일 ' + UPDATED + ' · 관세법 시행규칙 제45조(2026-07-31 시행), 특송물품 수입통관 사무처리에 관한 고시(관세청고시 제2026-56호, 2026-09-29 시행) 제9조, 수입통관 사무처리에 관한 고시(관세청고시 제2025-66호) 제67·68조, 관세법 시행령 별표 2·관세율표 대표 세율. 실제 세액은 관세청 여행자 휴대품 예상세액 조회·해외직구물품 예상세액 조회 또는 관세청 고객지원센터(125)에서 확인하세요.</p>';
    return html;
  }

  function summaryText(result) {
    var r = result || evaluate({});
    if (r.empty) return '[에어픽] 해외 직구 관세 계산 — 주문(물품)을 넣으면 면세 여부와 예상 세액을 계산합니다.\nairpick-kr.github.io/travel.html#overseas-customs';
    var lines = [];
    lines.push('[에어픽] 해외 직구 관세 계산 (목록통관 $150 / 미국 $200)');
    lines.push('· 예상 세액 ' + formatKrw(r.totalTax) + ' (관세 ' + formatKrw(r.totalDuty) + ' · 부가세 ' + formatKrw(r.totalVat) + ') — 면세 ' + r.exemptCount + '건 · 과세 ' + r.taxableCount + '건');
    for (var i = 0; i < r.rows.length; i++) {
      var row = r.rows[i];
      lines.push('· ' + row.name + ': 물품 ' + formatUsd(row.priceUsd, 2) + (row.shippingUsd > 0 ? ' + 배송 ' + formatUsd(row.shippingUsd, 2) : '') +
        ' → ' + (row.taxable ? '과세 ' + formatKrw(row.tax) + ' (관세 ' + formatKrw(row.duty) + ' + 부가세 ' + formatKrw(row.vat) + ')' : '면세'));
    }
    if (r.combinedUsed) {
      lines.push('· 합산과세 묶음 ' + r.combinedCount + '건 합계 ' + formatUsd(r.combinedGoodsUsd, 2) + ' → ' + (r.combinedTaxable ? '합산 기준 $150 초과(과세)' : '합산 기준 $150 이하(면세)'));
    }
    if (r.hasSupplement) {
      lines.push('· 영양제 ' + r.supplementBottles + '병 — 자가사용 6병 ' + (r.supplementOver ? '초과(요건확인 필요)' : '이내'));
    }
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html#overseas-customs');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------- 화면 연결 */
  var state = {
    fx: RULES.defaultFx,
    currency: 'USD',
    rows: []
  };

  function defaultRow() {
    return { name: '미국 재킷', category: 'clothing', price: 180, shipping: 15, bottles: 1, country: 'US', combined: false };
  }

  function cloneRows(rows) {
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i] || {};
      out.push({
        name: r.name || '',
        category: r.category || 'clothing',
        price: r.price === undefined ? 0 : r.price,
        shipping: r.shipping === undefined ? 0 : r.shipping,
        bottles: r.bottles === undefined ? 1 : r.bottles,
        country: r.country === 'US' ? 'US' : 'other',
        combined: !!r.combined
      });
    }
    return out;
  }

  function currentResult() {
    return evaluate({ fx: state.fx, currency: state.currency, rows: state.rows });
  }

  function categoryOptions(selected) {
    var html = '';
    for (var i = 0; i < CATEGORIES.length; i++) {
      html += '<option value="' + CATEGORIES[i].id + '"' + (CATEGORIES[i].id === selected ? ' selected' : '') + '>' + esc(CATEGORIES[i].label) + '</option>';
    }
    return html;
  }

  function rowHTML(row, index) {
    var cur = state.currency === 'KRW' ? '원' : 'USD';
    var isSupp = row.category === 'supplement';
    return '<div class="oc-row" data-oc-index="' + index + '">' +
      '<div class="oc-row__head">' +
        '<select class="input oc-row__cat" data-oc-field="category" aria-label="품목 분류">' + categoryOptions(row.category) + '</select>' +
        '<input class="input oc-row__name" type="text" data-oc-field="name" maxlength="40" placeholder="품명 (예: 재킷)" aria-label="품명" value="' + esc(row.name) + '" />' +
        '<button type="button" class="oc-row__del" data-oc-del aria-label="이 주문 삭제">✕</button>' +
      '</div>' +
      '<div class="oc-row__grid">' +
        '<label class="oc-row__field"><span class="oc-row__k">물품 가격 <em class="oc-row__cur">' + cur + '</em></span>' +
          '<input class="input" type="number" inputmode="decimal" min="0" step="0.01" data-oc-field="price" value="' + esc(row.price) + '" /></label>' +
        '<label class="oc-row__field"><span class="oc-row__k">국제 배송비 <em class="oc-row__cur">' + cur + '</em></span>' +
          '<input class="input" type="number" inputmode="decimal" min="0" step="0.01" data-oc-field="shipping" value="' + esc(row.shipping) + '" /></label>' +
        '<label class="oc-row__field oc-row__field--bottles"' + (isSupp ? '' : ' hidden') + '><span class="oc-row__k">영양제 병 수</span>' +
          '<input class="input" type="number" inputmode="numeric" min="0" step="1" data-oc-field="bottles" value="' + esc(row.bottles) + '" /></label>' +
        '<label class="oc-row__field"><span class="oc-row__k">발송 국가</span>' +
          '<select class="input" data-oc-field="country" aria-label="발송 국가">' +
            '<option value="US"' + (row.country === 'US' ? ' selected' : '') + '>미국</option>' +
            '<option value="other"' + (row.country !== 'US' ? ' selected' : '') + '>그 외 국가</option>' +
          '</select></label>' +
      '</div>' +
      '<label class="oc-row__combine"><input type="checkbox" data-oc-field="combined"' + (row.combined ? ' checked' : '') + ' />' +
        '<span>합산 대상 — 같은 해외공급자에게 같은 날 구매해 나눠 받거나 한 운송장(합배송)으로 묶여 들어옴</span></label>' +
    '</div>';
  }

  function renderRows() {
    var box = el('oc-rows');
    if (!box) return;
    var html = '';
    for (var i = 0; i < state.rows.length; i++) html += rowHTML(state.rows[i], i);
    box.innerHTML = html;
  }

  function update() {
    var box = el('oc-result');
    if (!box) return;
    box.innerHTML = resultHTML(currentResult());
  }

  function setCurrency(currency) {
    var next = currency === 'KRW' ? 'KRW' : 'USD';
    if (next === state.currency) return;
    var fx = num(state.fx) || RULES.defaultFx;
    for (var i = 0; i < state.rows.length; i++) {
      var r = state.rows[i];
      if (next === 'KRW') {
        r.price = Math.round(num(r.price) * fx);
        r.shipping = Math.round(num(r.shipping) * fx);
      } else {
        r.price = Math.round((num(r.price) / fx) * 100) / 100;
        r.shipping = Math.round((num(r.shipping) / fx) * 100) / 100;
      }
    }
    state.currency = next;
    var chips = el('oc-currency');
    if (chips) {
      var btns = chips.querySelectorAll('[data-oc-currency]');
      for (var b = 0; b < btns.length; b++) {
        var on = btns[b].getAttribute('data-oc-currency') === next;
        btns[b].classList.toggle('is-active', on);
        btns[b].setAttribute('aria-checked', on ? 'true' : 'false');
      }
    }
    renderRows();
    update();
  }

  function applyExample(key) {
    var ex = EXAMPLES[key];
    if (!ex) return;
    if (ex.currency && ex.currency !== state.currency) {
      state.currency = ex.currency;
      var chips = el('oc-currency');
      if (chips) {
        var btns = chips.querySelectorAll('[data-oc-currency]');
        for (var b = 0; b < btns.length; b++) {
          var on = btns[b].getAttribute('data-oc-currency') === state.currency;
          btns[b].classList.toggle('is-active', on);
          btns[b].setAttribute('aria-checked', on ? 'true' : 'false');
        }
      }
    }
    state.rows = cloneRows(ex.rows);
    renderRows();
    update();
  }

  function resetAll() {
    state.currency = 'USD';
    state.fx = RULES.defaultFx;
    var fxInput = el('oc-fx');
    if (fxInput) fxInput.value = String(RULES.defaultFx);
    var chips = el('oc-currency');
    if (chips) {
      var btns = chips.querySelectorAll('[data-oc-currency]');
      for (var b = 0; b < btns.length; b++) {
        var on = btns[b].getAttribute('data-oc-currency') === 'USD';
        btns[b].classList.toggle('is-active', on);
        btns[b].setAttribute('aria-checked', on ? 'true' : 'false');
      }
    }
    var st = el('oc-copy-status');
    if (st) st.textContent = '';
    state.rows = [defaultRow()];
    renderRows();
    update();
  }

  function copySummary() {
    var res = currentResult();
    var text = summaryText(res);
    var status = el('oc-copy-status');
    function done(ok) {
      if (status) status.textContent = ok ? '결과를 복사했습니다.' : '복사하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var res = currentResult();
    var text = summaryText(res);
    var status = el('oc-copy-status');
    function done(result) {
      if (!status) return;
      status.textContent = result === 'shared' ? '공유 창을 열었습니다.' : (result === 'copied' ? '결과를 복사했습니다.' : (result === 'cancel' ? '' : '공유하지 못했습니다.'));
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 해외 직구 관세 계산 결과', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('oc-form')) return;
    if (!state.rows.length) state.rows = [defaultRow()];
    var fxInput = el('oc-fx');
    if (fxInput) {
      fxInput.value = String(state.fx);
      fxInput.addEventListener('input', function () {
        var v = Number(fxInput.value);
        if (isFinite(v) && v > 0) state.fx = v;
        update();
      });
    }
    var curBox = el('oc-currency');
    if (curBox) {
      curBox.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== curBox && !(t.getAttribute && t.getAttribute('data-oc-currency'))) t = t.parentNode;
        if (!t || t === curBox || !t.getAttribute) return;
        setCurrency(t.getAttribute('data-oc-currency'));
      });
    }
    var exBox = el('oc-examples');
    if (exBox) {
      exBox.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== exBox && !(t.getAttribute && t.getAttribute('data-oc-example'))) t = t.parentNode;
        if (!t || t === exBox || !t.getAttribute) return;
        var key = t.getAttribute('data-oc-example');
        if (key && EXAMPLES[key]) applyExample(key);
      });
    }
    var rowsBox = el('oc-rows');
    if (rowsBox) {
      function rowIndexFrom(node) {
        var n = node;
        while (n && n !== rowsBox && !(n.getAttribute && n.getAttribute('data-oc-index') !== null)) n = n.parentNode;
        if (!n || n === rowsBox || !n.getAttribute) return -1;
        return parseInt(n.getAttribute('data-oc-index'), 10);
      }
      function onField(event) {
        var t = event.target;
        if (!t || !t.getAttribute) return;
        var field = t.getAttribute('data-oc-field');
        if (!field) return;
        var idx = rowIndexFrom(t);
        if (idx < 0 || !state.rows[idx]) return;
        var row = state.rows[idx];
        if (field === 'combined') {
          row.combined = !!t.checked;
        } else if (field === 'bottles') {
          row.bottles = Math.max(0, Math.floor(Number(t.value) || 0));
        } else if (field === 'price' || field === 'shipping') {
          row[field] = Number(t.value) || 0;
        } else {
          row[field] = t.value;
        }
        if (field === 'category') {
          var wrap = t;
          while (wrap && wrap !== rowsBox && !(wrap.className && String(wrap.className).indexOf('oc-row') >= 0 && wrap.getAttribute('data-oc-index') !== null)) wrap = wrap.parentNode;
          if (wrap && wrap.querySelector) {
            var bf = wrap.querySelector('.oc-row__field--bottles');
            if (bf) bf.hidden = row.category !== 'supplement';
          }
        }
        update();
      }
      rowsBox.addEventListener('input', function (event) {
        var t = event.target;
        if (!t || !t.getAttribute) return;
        var f = t.getAttribute('data-oc-field');
        if (f === 'category' || f === 'country' || f === 'combined') return; /* change 이벤트에서 처리 */
        onField(event);
      });
      rowsBox.addEventListener('change', onField);
      rowsBox.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== rowsBox && !(t.getAttribute && t.getAttribute('data-oc-del') !== null)) t = t.parentNode;
        if (!t || t === rowsBox || !t.getAttribute) return;
        var idx = rowIndexFrom(t);
        if (idx < 0) return;
        if (state.rows.length <= 1) {
          state.rows = [defaultRow()];
          renderRows();
          update();
          return;
        }
        state.rows.splice(idx, 1);
        renderRows();
        update();
      });
    }
    var addBtn = el('oc-add');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        state.rows.push({ name: '', category: 'clothing', price: '', shipping: 0, bottles: 1, country: state.rows.length && state.rows[state.rows.length - 1].country === 'US' ? 'US' : 'other', combined: false });
        renderRows();
        update();
      });
    }
    var resetBtn = el('oc-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);
    var copyBtn = el('oc-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('oc-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var form = el('oc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });

    renderRows();
    update();
  }

  var api = {
    UPDATED: UPDATED,
    RULES: RULES,
    CATEGORIES: CATEGORIES,
    COUNTRIES: COUNTRIES,
    EXAMPLES: EXAMPLES,
    evaluate: evaluate,
    resultHTML: resultHTML,
    summaryText: summaryText,
    thresholdFor: thresholdFor,
    categoryById: categoryById,
    formatKrw: formatKrw,
    formatUsd: formatUsd
  };
  g.OverseasCustoms = api;
  g.OverseasCustomsUI = { init: init, render: update, state: state, currentResult: currentResult, copySummary: copySummary, shareSummary: shareSummary, applyExample: applyExample, resetAll: resetAll };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
