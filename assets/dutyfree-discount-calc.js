/* =========================================================================
   에어픽(AirPick) · 면세점·백화점 적립금·쿠폰·카드할인 실구매가 계산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(DutyfreeDiscountCalc)과 화면 연결(DutyfreeDiscountCalcUI)을
     분리합니다. 계산은 tests/dutyfree-discount-calc.test.js 에서 검증합니다.
   · 입력한 면세 정가($)에 아래 순서로 할인을 적용해 최종 실구매가를 구합니다.
       ① 등급할인: 정가 × (1 − 등급할인%)
       ② 제휴 적립금·포인트: 등급할인 후 금액의 사용 한도%(보통 30%) 안에서만 차감
       ③ 카드 청구할인: ②까지 반영한 결제액 × (1 − 카드 청구할인%)
       ④ 원화 환산: 최종 달러 금액 × 환율
   · 같은 모델의 국내 백화점·온라인 최저가(원)와 비교해 어느 쪽이 얼마나 싼지,
     두 가격이 같아지는 손익분기 환율(원/$)까지 보여 줍니다.
   · 기준일 2026-12-21. 출처: 신라면세점·롯데면세점·신세계면세점 이용 안내
     (적립금은 총 주문금액의 30% 이하 사용, 일부 브랜드·상품은 사용 제한),
     카드사 청구할인 프로모션 조건 일반 안내. 관세청 고시환율 기본값은
     assets/dutyfree-compare.js 와 같은 2026-12-13~12-19 기준 1,317.78원입니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-21';

  var RULES = {
    defaultFx: 1317.78,
    fxPeriod: '2026-12-13 ~ 2026-12-19',
    fxNote: '관세청 고시환율',
    defaultGradePct: 10,
    defaultPointsUsd: 100,
    defaultPointCapPct: 30,
    pointCapMaxPct: 30,
    defaultCardPct: 5,
    dutyFreeAllowanceUsd: 800,
    similarThresholdKrw: 10000
  };

  var DEFAULTS = {
    priceUsd: 300,
    fx: 1317.78,
    gradePct: 10,
    pointsUsd: 100,
    pointCapPct: 30,
    cardPct: 5,
    domesticKrw: 420000
  };

  var PRESETS = [
    { id: 'perfume', label: '향수·화장품 $250', priceUsd: 250, fx: 1317.78, gradePct: 10, pointsUsd: 60, pointCapPct: 30, cardPct: 5, domesticKrw: 380000 },
    { id: 'sunglasses', label: '선글라스 $320', priceUsd: 320, fx: 1317.78, gradePct: 15, pointsUsd: 120, pointCapPct: 30, cardPct: 5, domesticKrw: 490000 },
    { id: 'bag', label: '가방 $950', priceUsd: 950, fx: 1317.78, gradePct: 10, pointsUsd: 200, pointCapPct: 30, cardPct: 5, domesticKrw: 1500000 },
    { id: 'watch', label: '시계 $1,800', priceUsd: 1800, fx: 1317.78, gradePct: 5, pointsUsd: 250, pointCapPct: 30, cardPct: 3, domesticKrw: 2900000 }
  ];

  /* ------------------------------------------------------------- 도우미 */
  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원$₩]/g, '');
    if (!text) return 0;
    var n = parseFloat(text);
    return isFinite(n) ? n : 0;
  }

  function nonNegative(value) {
    var n = toNumber(value);
    return n > 0 ? n : 0;
  }

  function clampPct(value) {
    var n = toNumber(value);
    if (!(n > 0)) return 0;
    return n > 100 ? 100 : n;
  }

  function groupDigits(text) {
    return String(text).replace(/\B(?=(?:\d{3})+(?!\d))/g, ',');
  }

  function formatNumber(number) {
    return groupDigits(Math.round(Number(number) || 0));
  }

  function formatKrw(number) {
    var n = Math.round(Number(number) || 0);
    return (n < 0 ? '-' : '') + groupDigits(Math.abs(n)) + '원';
  }

  function formatSignedKrw(number) {
    var n = Math.round(Number(number) || 0);
    if (n === 0) return '0원';
    return (n > 0 ? '+' : '-') + groupDigits(Math.abs(n)) + '원';
  }

  function formatUsd(number, decimals) {
    var n = Number(number) || 0;
    var digits = decimals === 2 ? 2 : 0;
    var fixed = Math.abs(n).toFixed(digits);
    var parts = fixed.split('.');
    return (n < 0 ? '-' : '') + '$' + groupDigits(parts[0]) + (parts[1] ? '.' + parts[1] : '');
  }

  function formatFx(number) {
    var n = Number(number) || 0;
    var fixed = n.toFixed(2);
    var parts = fixed.split('.');
    return groupDigits(parts[0]) + '.' + parts[1] + '원';
  }

  function formatPct(number) {
    var n = Number(number) || 0;
    var rounded = Math.round(n * 10) / 10;
    var text = Math.abs(rounded - Math.round(rounded)) < 1e-9 ? String(Math.round(rounded)) : rounded.toFixed(1);
    return text + '%';
  }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* 전용 페이지(dutyfree-calc.html)에는 #dutyfree-taxrefund 섹션이 없으므로 travel.html 의 같은 섹션으로 보냅니다. */
  function taxRefundHref() {
    try {
      if (typeof document !== 'undefined' && document.getElementById && document.getElementById('dutyfree-taxrefund')) {
        return '#dutyfree-taxrefund';
      }
    } catch (e) { /* 기본 경로 사용 */ }
    return 'travel.html#dutyfree-taxrefund';
  }

  /* ------------------------------------------------------------- 계산 */
  function evaluate(input) {
    var src = input || {};
    var priceUsd = nonNegative(src.priceUsd);
    var fx = nonNegative(src.fx);
    var gradePct = clampPct(src.gradePct);
    var pointsUsd = nonNegative(src.pointsUsd);
    var pointCapPct = clampPct(src.pointCapPct);
    var cardPct = clampPct(src.cardPct);
    var domesticKrw = nonNegative(src.domesticKrw);

    if (priceUsd <= 0 || fx <= 0) {
      return {
        valid: false,
        reason: '면세 정가($)와 환율(원/$)을 0보다 크게 넣어 주세요.',
        priceUsd: priceUsd,
        fx: fx
      };
    }

    var listPriceKrw = priceUsd * fx;

    /* ① 등급할인 */
    var gradeSaveUsd = priceUsd * gradePct / 100;
    var afterGradeUsd = priceUsd - gradeSaveUsd;

    /* ② 적립금 — 등급할인 후 결제금액 기준 한도 */
    var capBaseUsd = afterGradeUsd;
    var pointCapUsd = capBaseUsd * pointCapPct / 100;
    var usedPointsUsd = Math.min(pointsUsd, pointCapUsd);
    var leftoverPointsUsd = Math.max(0, pointsUsd - usedPointsUsd);
    var capApplied = pointsUsd > pointCapUsd + 1e-9;
    var pointsSaveUsd = usedPointsUsd;
    var afterPointsUsd = Math.max(0, afterGradeUsd - usedPointsUsd);

    /* ③ 카드 청구할인 */
    var cardSaveUsd = afterPointsUsd * cardPct / 100;
    var finalUsd = Math.max(0, afterPointsUsd - cardSaveUsd);
    var finalKrw = Math.round(finalUsd * fx);

    /* 국내 최저가 비교 */
    var diffKrw = Math.round(domesticKrw - finalKrw);          /* 양수: 면세점이 쌈 */
    var cheaper = 'similar';
    if (domesticKrw > 0) {
      if (diffKrw > RULES.similarThresholdKrw) cheaper = 'dutyfree';
      else if (diffKrw < -RULES.similarThresholdKrw) cheaper = 'domestic';
    }
    var diffPctOfDomestic = domesticKrw > 0 ? (diffKrw / domesticKrw) * 100 : 0;
    var effectiveDiscountPct = listPriceKrw > 0 ? (1 - finalKrw / listPriceKrw) * 100 : 0;

    var breakEvenFx = (finalUsd > 0 && domesticKrw > 0) ? domesticKrw / finalUsd : 0;
    var fxVsBreakEven = breakEvenFx > 0 ? ((fx - breakEvenFx) / breakEvenFx) * 100 : 0;

    var totalSaveUsd = priceUsd - finalUsd;
    var totalDiscountPct = priceUsd > 0 ? (totalSaveUsd / priceUsd) * 100 : 0;

    return {
      valid: true,
      updated: UPDATED,
      priceUsd: priceUsd,
      fx: fx,
      gradePct: gradePct,
      pointsUsd: pointsUsd,
      pointCapPct: pointCapPct,
      cardPct: cardPct,
      domesticKrw: domesticKrw,
      listPriceKrw: listPriceKrw,
      gradeSaveUsd: gradeSaveUsd,
      afterGradeUsd: afterGradeUsd,
      pointCapUsd: pointCapUsd,
      usedPointsUsd: usedPointsUsd,
      leftoverPointsUsd: leftoverPointsUsd,
      capApplied: capApplied,
      pointsSaveUsd: pointsSaveUsd,
      afterPointsUsd: afterPointsUsd,
      cardSaveUsd: cardSaveUsd,
      finalUsd: finalUsd,
      finalKrw: finalKrw,
      totalSaveUsd: totalSaveUsd,
      totalDiscountPct: totalDiscountPct,
      effectiveDiscountPct: effectiveDiscountPct,
      diffKrw: diffKrw,
      diffPctOfDomestic: diffPctOfDomestic,
      cheaper: cheaper,
      breakEvenFx: breakEvenFx,
      fxVsBreakEvenPct: fxVsBreakEven
    };
  }

  /* ------------------------------------------------------------- 요약·HTML */
  function summaryText(result) {
    if (!result || !result.valid) return '에어픽 면세점 실구매가 — 입력값을 확인해 주세요.';
    var lines = [];
    lines.push('[에어픽] 면세점·백화점 실구매가 비교');
    lines.push('면세 정가 ' + formatUsd(result.priceUsd, 2).replace('.00', '') + ' × ' + formatFx(result.fx) +
      ' = ' + formatKrw(result.listPriceKrw));
    lines.push('· 등급할인 ' + formatPct(result.gradePct) + ': −' + formatUsd(result.gradeSaveUsd));
    lines.push('· 제휴 적립금·포인트: −' + formatUsd(result.usedPointsUsd) +
      (result.capApplied ? ' (한도 ' + formatPct(result.pointCapPct) + ' 적용 · 요청 ' + formatUsd(result.pointsUsd) + ' 중 ' + formatUsd(result.leftoverPointsUsd) + ' 미사용)' : ''));
    lines.push('· 카드 청구할인 ' + formatPct(result.cardPct) + ': −' + formatUsd(result.cardSaveUsd));
    lines.push('→ 면세점 최종 실구매가: ' + formatKrw(result.finalKrw) + ' (' + formatUsd(result.finalUsd) + ')');
    lines.push('→ 국내 백화점·온라인 최저가: ' + formatKrw(result.domesticKrw));
    if (result.cheaper === 'dutyfree') {
      lines.push('→ 면세점이 ' + formatKrw(result.diffKrw) + ' 저렴 (국내 최저가 대비 ' + formatPct(Math.abs(result.diffPctOfDomestic)) + ')');
    } else if (result.cheaper === 'domestic') {
      lines.push('→ 국내 최저가가 ' + formatKrw(Math.abs(result.diffKrw)) + ' 저렴 (면세 실구매가 대비 ' + formatPct(Math.abs(result.diffPctOfDomestic)) + ')');
    } else {
      lines.push('→ 두 가격이 비슷합니다 (차이 ' + formatSignedKrw(result.diffKrw) + ')');
    }
    lines.push('· 실효 할인율: 정가 대비 ' + formatPct(result.effectiveDiscountPct) + ' (총 ' + formatPct(result.totalDiscountPct) + ' 할인)');
    if (result.breakEvenFx > 0) {
      lines.push('· 손익분기 환율: ' + formatFx(result.breakEvenFx) + ' — 이보다 환율이 낮으면 면세점, 높으면 국내가 유리');
    }
    lines.push('기준일 ' + UPDATED + ' · 참고용 추정 · 에어픽');
    return lines.join('\n');
  }

  function resultHTML(result) {
    if (!result || !result.valid) {
      var reason = (result && result.reason) || '면세 정가($)와 환율(원/$)을 0보다 크게 넣어 주세요.';
      return '<div class="dfd__top dfd__top--empty">' +
        '<span class="dfd__badge dfd__badge--none">입력 확인</span>' +
        '<p class="dfd__headline">' + esc(reason) + '</p>' +
        '</div>';
    }

    var verdictClass = result.cheaper === 'dutyfree' ? 'dfd__top--ok' : (result.cheaper === 'domestic' ? 'dfd__top--warn' : 'dfd__top--mid');
    var badgeClass = result.cheaper === 'dutyfree' ? 'dfd__badge--ok' : (result.cheaper === 'domestic' ? 'dfd__badge--warn' : 'dfd__badge--mid');
    var badgeText;
    var headline;
    if (result.cheaper === 'dutyfree') {
      badgeText = '면세점이 더 쌈';
      headline = '면세점 최종 실구매가가 국내 최저가보다 ' + formatKrw(result.diffKrw) + ' 저렴합니다.';
    } else if (result.cheaper === 'domestic') {
      badgeText = '국내가가 더 쌈';
      headline = '국내 백화점·온라인 최저가가 면세점보다 ' + formatKrw(Math.abs(result.diffKrw)) + ' 저렴합니다.';
    } else {
      badgeText = '비슷함';
      headline = '면세점과 국내 최저가 차이는 ' + formatSignedKrw(result.diffKrw) + '로 거의 같습니다.';
    }

    var html = '<div class="dfd__top ' + verdictClass + '">' +
      '<span class="dfd__badge ' + badgeClass + '">' + esc(badgeText) + '</span>' +
      '<p class="dfd__headline">' + esc(headline) + '</p>' +
      '<p class="dfd__desc">면세 정가 ' + formatUsd(result.priceUsd).replace('$', '$') + '에서 등급할인·적립금·카드 청구할인을 차례로 적용한 금액입니다. 적립금은 등급할인 후 결제금액의 ' +
        formatPct(result.pointCapPct) + '(=$' + formatNumber(result.pointCapUsd) + ')까지 쓸 수 있습니다.</p>' +
      '<ul class="dfd__numbers">' +
        '<li class="dfd__num--good"><span>면세점 최종 실구매가</span><strong>' + formatKrw(result.finalKrw) + '</strong><em>' + formatUsd(result.finalUsd) + ' · 정가 대비 ' + formatPct(result.effectiveDiscountPct) + ' 할인</em></li>' +
        '<li><span>국내 백화점·온라인 최저가</span><strong>' + formatKrw(result.domesticKrw) + '</strong><em>입력한 비교 가격</em></li>' +
        '<li class="' + (result.diffKrw >= 0 ? 'dfd__num--good' : 'dfd__num--bad') + '"><span>' + (result.diffKrw >= 0 ? '면세점이 저렴' : '국내가 저렴') + '</span><strong>' + formatKrw(Math.abs(result.diffKrw)) + '</strong><em>국내 최저가 대비 ' + formatPct(Math.abs(result.diffPctOfDomestic)) + '</em></li>' +
        '<li><span>손익분기 환율</span><strong>' + formatFx(result.breakEvenFx) + '</strong><em>이보다 낮으면 면세점 유리</em></li>' +
      '</ul>';

    html += '<p class="dfd__sub">할인 차례대로 계산</p>';
    html += '<ul class="dfd__steps">' +
      '<li class="dfd__step"><div class="dfd__step-head"><strong>면세 정가</strong><span>' + formatUsd(result.priceUsd) + ' · ' + formatKrw(result.listPriceKrw) + '</span></div><em>환율 ' + formatFx(result.fx) + ' 적용</em></li>' +
      '<li class="dfd__step"><div class="dfd__step-head"><strong>① 등급할인 ' + formatPct(result.gradePct) + '</strong><span>−' + formatUsd(result.gradeSaveUsd) + '</span></div><em>등급할인 후 ' + formatUsd(result.afterGradeUsd) + '</em></li>' +
      '<li class="dfd__step' + (result.capApplied ? ' dfd__step--warn' : '') + '"><div class="dfd__step-head"><strong>② 제휴 적립금·포인트</strong><span>−' + formatUsd(result.usedPointsUsd) + '</span></div><em>' +
        (result.capApplied
          ? '요청 ' + formatUsd(result.pointsUsd) + ' 중 ' + formatUsd(result.leftoverPointsUsd) + '은 한도(' + formatPct(result.pointCapPct) + ' = ' + formatUsd(result.pointCapUsd) + ') 초과로 이번 결제에 못 씁니다.'
          : '사용 한도 ' + formatPct(result.pointCapPct) + ' = ' + formatUsd(result.pointCapUsd) + ' 안에서 전액 사용') + '</em></li>' +
      '<li class="dfd__step"><div class="dfd__step-head"><strong>③ 카드 청구할인 ' + formatPct(result.cardPct) + '</strong><span>−' + formatUsd(result.cardSaveUsd) + '</span></div><em>적립금 차감 후 금액 기준</em></li>' +
      '<li class="dfd__step dfd__step--total"><div class="dfd__step-head"><strong>최종 결제</strong><span>' + formatKrw(result.finalKrw) + '</span></div><em>' + formatUsd(result.finalUsd) + ' × ' + formatFx(result.fx) + '</em></li>' +
      '</ul>';

    html += '<ul class="dfd__flags">';
    if (result.breakEvenFx > 0) {
      if (result.fx <= result.breakEvenFx) {
        html += '<li class="dfd__flag dfd__flag--ok">지금 환율(' + formatFx(result.fx) + ')은 손익분기 환율 ' + formatFx(result.breakEvenFx) + '보다 낮아 면세점에 유리합니다. 환율이 ' + formatPct(Math.abs(result.fxVsBreakEvenPct)) + ' 오르면 두 가격이 같아집니다.</li>';
      } else {
        html += '<li class="dfd__flag dfd__flag--warn">지금 환율(' + formatFx(result.fx) + ')은 손익분기 환율 ' + formatFx(result.breakEvenFx) + '보다 높습니다. 환율이 조금만 내려도 면세점이 유리해집니다.</li>';
      }
    }
    if (result.capApplied) {
      html += '<li class="dfd__flag dfd__flag--warn">적립금 사용 한도에 걸렸습니다. 한도를 넘는 ' + formatUsd(result.leftoverPointsUsd) + '은 다음 결제로 남겨 두거나, 한도가 다른 상품·결제일을 확인하세요.</li>';
    }
    if (result.domesticKrw <= 0) {
      html += '<li class="dfd__flag dfd__flag--info">국내 최저가를 넣으면 어느 쪽이 얼마나 싼지, 손익분기 환율까지 같이 계산합니다.</li>';
    }
    var dutyFreeTotal = result.priceUsd;
    if (dutyFreeTotal > RULES.dutyFreeAllowanceUsd) {
      html += '<li class="dfd__flag dfd__flag--warn">면세 정가가 1인 면세 한도 $800을 넘습니다. 입국 시 초과분에는 관세·부가세가 붙을 수 있으니 <a href="' + taxRefundHref() + '">24번 면세 한도·텍스리펀 계산기</a>에서 세액을 함께 확인하세요.</li>';
    }
    html += '<li class="dfd__flag dfd__flag--info">등급·적립금·카드 청구할인은 브랜드·상품·카드 전월실적·행사 기간에 따라 적용되지 않을 수 있습니다. 럭셔리 브랜드는 적립금 사용이 5% 이하로 제한되거나 불가한 경우가 있으니 결제 직전 장바구니에서 확인하세요.</li>';
    html += '</ul>';
    html += '<p class="dfd__foot">기준일 ' + UPDATED + ' · 적립금 사용 한도는 등급할인 후 결제금액 기준으로 계산했습니다(면세점마다 기준이 다를 수 있음) · 참고용 추정입니다.</p>';
    html += '</div>';
    return html;
  }

  /* ------------------------------------------------------------- 화면 연결 */
  var state = {
    priceUsd: DEFAULTS.priceUsd,
    fx: DEFAULTS.fx,
    gradePct: DEFAULTS.gradePct,
    pointsUsd: DEFAULTS.pointsUsd,
    pointCapPct: DEFAULTS.pointCapPct,
    cardPct: DEFAULTS.cardPct,
    domesticKrw: DEFAULTS.domesticKrw
  };

  var FIELD_IDS = {
    priceUsd: 'dfd-price',
    fx: 'dfd-fx',
    gradePct: 'dfd-grade',
    pointsUsd: 'dfd-points',
    pointCapPct: 'dfd-cap',
    cardPct: 'dfd-card',
    domesticKrw: 'dfd-domestic'
  };

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }

  function currentInput() {
    return {
      priceUsd: state.priceUsd,
      fx: state.fx,
      gradePct: state.gradePct,
      pointsUsd: state.pointsUsd,
      pointCapPct: state.pointCapPct,
      cardPct: state.cardPct,
      domesticKrw: state.domesticKrw
    };
  }

  function currentResult() { return evaluate(currentInput()); }

  function setStatus(message) {
    var st = el('dfd-copy-status');
    if (st) st.textContent = message || '';
  }

  function applyStateToDom() {
    Object.keys(FIELD_IDS).forEach(function (key) {
      var node = el(FIELD_IDS[key]);
      if (node) node.value = String(state[key]);
    });
  }

  function findPreset(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  function update() {
    var result = currentResult();
    var box = el('dfd-result');
    if (box) box.innerHTML = resultHTML(result);
    var presets = el('dfd-presets');
    if (presets) {
      var btns = presets.querySelectorAll('[data-dfd-preset]');
      for (var i = 0; i < btns.length; i++) {
        var p = findPreset(btns[i].getAttribute('data-dfd-preset'));
        var active = !!p && Number(p.priceUsd) === Number(state.priceUsd) && Number(p.domesticKrw) === Number(state.domesticKrw);
        btns[i].classList.toggle('is-active', active);
      }
    }
  }

  function resetAll() {
    Object.keys(DEFAULTS).forEach(function (key) { state[key] = DEFAULTS[key]; });
    setStatus('');
    applyStateToDom();
    update();
  }

  function copySummary() {
    var text = summaryText(currentResult());
    function done(ok) {
      setStatus(ok ? '계산 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(currentResult());
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 계산 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 면세점 실구매가 vs 국내 최저가', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('dfd-form')) return;

    applyStateToDom();

    Object.keys(FIELD_IDS).forEach(function (key) {
      var input = el(FIELD_IDS[key]);
      if (!input) return;
      function sync() {
        state[key] = input.value;
        setStatus('');
        update();
      }
      input.addEventListener('input', sync);
      input.addEventListener('change', sync);
    });

    var presets = el('dfd-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-dfd-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var p = findPreset(t.getAttribute('data-dfd-preset'));
        if (!p) return;
        Object.keys(FIELD_IDS).forEach(function (key) {
          if (p[key] !== undefined) state[key] = p[key];
        });
        applyStateToDom();
        setStatus('');
        update();
      });
    }

    var form = el('dfd-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('dfd-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('dfd-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('dfd-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    update();
  }

  var api = {
    UPDATED: UPDATED,
    RULES: RULES,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    formatKrw: formatKrw,
    formatUsd: formatUsd,
    formatPct: formatPct,
    formatFx: formatFx,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.DutyfreeDiscountCalc = api;
  g.DutyfreeDiscountCalcUI = {
    init: init,
    render: update,
    state: state,
    currentInput: currentInput,
    currentResult: currentResult,
    copySummary: copySummary,
    shareSummary: shareSummary,
    resetAll: resetAll
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
