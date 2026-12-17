/* =========================================================================
   에어픽(AirPick) · 여행자 도구 — 면세 한도 계산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(DutyFree)과 화면 연결(TravelUI)을 나눠 둡니다.
     계산 로직만 tests/travel.test.js 에서 그대로 검증합니다.
   · 기준(2026-12-17 확인)
       - 관세법 시행규칙 제48조: 기본 면세 미화 800달러(1인), 주류 2L·$400,
         담배 200개비, 향수 100ml 별도
       - 여행자 및 승무원 휴대품 통관에 관한 고시 제25조: (신고금액 - $800)을
         원화로 환산한 뒤 해당 물품 세율 적용, 제18조②: 고세율 품목부터 공제
       - 관세법 제96조②: 자진신고 시 세액의 30% 경감(20만원 한도)
       - 관세법 제241조⑤: 미신고 적발 시 납부세액의 40% 가산세(2년 내 2회 이상 60%)
       - 관세법 시행령 제96조 별표2 간이세율: 일반 15%, 의류·신발 18%,
         모피 19%, 녹용 21%, 고급 시계·가방·보석은 정액 + 기준금액 초과분 45%
       - 2023-02-28 폐지된 '1,000달러 이하 일괄 20%' 단일세율은 쓰지 않습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var DUTY = {
    usdAllowance: 800,
    alcoholMaxLiters: 2,
    alcoholMaxUsd: 400,
    cigarettesMax: 200,
    perfumeMaxMl: 100,
    declareDiscountRate: 0.30,
    declareDiscountCap: 200000,
    penaltyRate: 0.40,
    penaltyRateRepeat: 0.60,
    highValueKrw: 10000000,
    defaultFx: 1317.78,
    fxPeriod: '2026-12-13 ~ 2026-12-19',
    /* 간이세율(관세법 시행령 별표2). bracket 은 '정액 + 기준금액 초과분 45%' 구조입니다. */
    categories: [
      { id: 'general', label: '일반 물품 (대부분)', rate: 15 },
      { id: 'apparel', label: '의류·신발·가방(가죽/섬유)', rate: 18 },
      { id: 'fur', label: '모피 의류·모피 제품', rate: 19 },
      { id: 'antler', label: '녹용', rate: 21 },
      {
        id: 'watchbag', label: '고급 시계·고급 가방', rate: 15,
        bracket: { base: 288450, threshold: 1923000, margin: 45 }
      },
      {
        id: 'jewelry', label: '보석·귀금속 제품', rate: 15,
        bracket: { base: 721200, threshold: 4808000, margin: 45 }
      }
    ]
  };

  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) && value > 0 ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원$]/g, '');
    if (!text) return 0;
    var number = parseFloat(text);
    return isFinite(number) && number > 0 ? number : 0;
  }

  function floor10(number) {
    return Math.floor(number / 10) * 10;
  }

  function sum(list, key) {
    var total = 0;
    for (var i = 0; i < list.length; i++) total += list[i][key] || 0;
    return total;
  }

  function findCategory(id) {
    for (var i = 0; i < DUTY.categories.length; i++) {
      if (DUTY.categories[i].id === id) return DUTY.categories[i];
    }
    return null;
  }

  /* 공제 순서를 정할 때 쓰는 세율: 고급 시계·가방·보석은 물품 가격이 기준금액을
     넘으면 45%, 넘지 않으면 15%(그 밖의 물품)로 봅니다. */
  function rankRate(category, fullKrw) {
    if (category.bracket) return fullKrw > category.bracket.threshold ? category.bracket.margin : category.rate;
    return category.rate;
  }

  function itemTax(category, taxableKrw) {
    if (taxableKrw <= 0) return 0;
    if (category.bracket && taxableKrw > category.bracket.threshold) {
      return floor10(category.bracket.base + (taxableKrw - category.bracket.threshold) * category.bracket.margin / 100);
    }
    return floor10(taxableKrw * category.rate / 100);
  }

  /**
   * @param {Object} input
   *   fx        {number|string} 1 USD 당 원화 (관세청 고시환율)
   *   currency  'USD' | 'KRW'   물품 금액 입력 통화
   *   items     [{ category, amount }]
   *   alcohol   { liters, usd }  주류(별도 면세 범위 확인용, $800 합계에 포함하지 않음)
   *   cigarettes{ sticks }       담배 개비
   *   perfume   { ml }           향수 ml
   *   declare   {boolean}        자진신고 여부
   */
  function computeDutyFree(input) {
    input = input || {};
    var fx = toNumber(input.fx) || DUTY.defaultFx;
    var currency = input.currency === 'KRW' ? 'KRW' : 'USD';
    var rawItems = Object.prototype.toString.call(input.items) === '[object Array]' ? input.items : [];
    var items = [];
    var i;

    for (i = 0; i < rawItems.length; i++) {
      var raw = rawItems[i] || {};
      var amount = toNumber(raw.amount);
      if (!amount) continue;
      var category = findCategory(raw.category) || DUTY.categories[0];
      var usd = currency === 'KRW' ? amount / fx : amount;
      var krw = usd * fx;
      items.push({
        category: category.id,
        label: category.label,
        usd: usd,
        krw: krw,
        allowanceUsd: 0,
        taxableKrw: 0,
        rate: rankRate(category, krw),
        tax: 0
      });
    }

    var totalUsd = sum(items, 'usd');
    var totalKrw = totalUsd * fx;

    /* 고세율 품목부터 $800 공제 (동률이면 금액이 큰 품목 먼저) */
    var order = items.slice().sort(function (a, b) {
      return (b.rate - a.rate) || (b.usd - a.usd);
    });
    var allowanceLeftUsd = DUTY.usdAllowance;
    for (i = 0; i < order.length; i++) {
      var used = Math.min(allowanceLeftUsd, order[i].usd);
      order[i].allowanceUsd = used;
      allowanceLeftUsd -= used;
      order[i].taxableKrw = Math.max(0, (order[i].usd - used) * fx);
    }

    for (i = 0; i < items.length; i++) {
      var cat = findCategory(items[i].category) || DUTY.categories[0];
      items[i].rate = cat.bracket
        ? (items[i].taxableKrw > cat.bracket.threshold ? cat.bracket.margin : cat.rate)
        : cat.rate;
      items[i].tax = itemTax(cat, items[i].taxableKrw);
    }

    var taxableKrw = sum(items, 'taxableKrw');
    var tax = sum(items, 'tax');
    var declare = !!input.declare;
    var discount = declare ? floor10(Math.min(tax * DUTY.declareDiscountRate, DUTY.declareDiscountCap)) : 0;
    var payableDeclared = tax - discount;
    var penalty = floor10(tax * DUTY.penaltyRate);
    var payableUndeclared = tax + penalty;

    var alcohol = input.alcohol || {};
    var liters = toNumber(alcohol.liters);
    var alcoholUsd = toNumber(alcohol.usd);
    var sticks = toNumber((input.cigarettes || {}).sticks);
    var perfumeMl = toNumber((input.perfume || {}).ml);

    var separate = {
      alcohol: {
        liters: liters,
        usd: alcoholUsd,
        empty: liters === 0 && alcoholUsd === 0,
        exempt: liters <= DUTY.alcoholMaxLiters && alcoholUsd <= DUTY.alcoholMaxUsd,
        overLiters: liters > DUTY.alcoholMaxLiters,
        overUsd: alcoholUsd > DUTY.alcoholMaxUsd
      },
      cigarettes: {
        sticks: sticks,
        empty: sticks === 0,
        exempt: sticks <= DUTY.cigarettesMax,
        over: sticks > DUTY.cigarettesMax
      },
      perfume: {
        ml: perfumeMl,
        empty: perfumeMl === 0,
        exempt: perfumeMl <= DUTY.perfumeMaxMl,
        over: perfumeMl > DUTY.perfumeMaxMl
      }
    };

    var flags = [];
    if (totalUsd > DUTY.usdAllowance) {
      flags.push({ level: 'warn', text: '기본 면세 한도($800)를 넘었습니다. 세관 신고 대상이며, 초과분에 간이세율이 적용됩니다.' });
    }
    if (separate.alcohol.overLiters || separate.alcohol.overUsd) {
      flags.push({ level: 'warn', text: '주류가 별도 면세 범위(2L·$400)를 넘었습니다. 주류는 간이세율이 아니라 주종별 세율(관세+주세+교육세+부가세)로 계산하므로, 정확한 세액은 관세청 예상세액 조회에서 확인하세요.' });
    }
    if (separate.cigarettes.over) {
      flags.push({ level: 'warn', text: '담배가 별도 면세 범위(200개비)를 넘었습니다. 담배는 간이세율이 적용되지 않아 관세·담배소비세 등을 따로 계산합니다.' });
    }
    if (separate.perfume.over) {
      flags.push({ level: 'warn', text: '향수가 별도 면세 범위(100ml)를 넘었습니다. 초과분은 과세 대상입니다.' });
    }
    for (i = 0; i < items.length; i++) {
      if (items[i].krw > DUTY.highValueKrw) {
        flags.push({ level: 'warn', text: '개당 과세가격이 1,000만원을 넘는 물품이 있습니다. 이 경우 간이세율이 적용되지 않고 품목별 관세율과 내국세를 따로 계산합니다.' });
        break;
      }
    }
    if (tax === 0 && totalUsd > 0 && items.length) {
      flags.push({ level: 'ok', text: '기본 면세 한도 안이라 예상 세액이 0원입니다. 다만 술·담배·향수는 별도 한도를 따로 확인하세요.' });
    }
    flags.push({ level: 'info', text: '참고용 계산입니다. 실제 세액은 세관의 품목분류·과세가격 결정과 입국일 고시환율에 따라 달라집니다.' });

    return {
      ok: true,
      fx: fx,
      currency: currency,
      items: items,
      totalUsd: totalUsd,
      totalKrw: totalKrw,
      allowance: DUTY.usdAllowance,
      allowanceUsedUsd: Math.min(totalUsd, DUTY.usdAllowance),
      remainingUsd: Math.max(0, DUTY.usdAllowance - totalUsd),
      overUsd: Math.max(0, totalUsd - DUTY.usdAllowance),
      taxableKrw: taxableKrw,
      tax: tax,
      declare: declare,
      discount: discount,
      payableDeclared: payableDeclared,
      penalty: penalty,
      payableUndeclared: payableUndeclared,
      separate: separate,
      flags: flags
    };
  }

  /* ------------------------------------------------------------- 표시 형식 */
  function groupDigits(text) {
    return String(text).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatNumber(number) {
    if (!isFinite(number)) return '0';
    return groupDigits(Math.round(number));
  }

  function formatKrw(number) {
    return formatNumber(number) + '원';
  }

  function formatDecimal(number, digits) { return (Math.round((Number(number) || 0) * Math.pow(10, digits)) / Math.pow(10, digits)).toFixed(digits); }

  function formatUsd(number, decimals) {
    var digits = decimals === 2 ? 2 : 0;
    var value = Number(number) || 0;
    var fixed = Math.abs(value).toFixed(digits);
    var parts = fixed.split('.');
    var text = groupDigits(parts[0]) + (parts[1] ? '.' + parts[1] : '');
    return (value < 0 ? '-' : '') + '$' + text;
  }

  var api = {
    DUTY: DUTY,
    computeDutyFree: computeDutyFree,
    findCategory: findCategory,
    toNumber: toNumber,
    floor10: floor10,
    formatKrw: formatKrw,
    formatUsd: formatUsd,
    formatNumber: formatNumber
  };
  g.DutyFree = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = { currency: 'USD' };

  function el(id) { return document.getElementById(id); }

  function categoryOptions(select, selected) {
    for (var i = 0; i < DUTY.categories.length; i++) {
      var option = document.createElement('option');
      option.value = DUTY.categories[i].id;
      option.textContent = DUTY.categories[i].label;
      select.appendChild(option);
    }
    if (selected) select.value = selected;
  }

  function buildRow(selected) {
    var row = document.createElement('div');
    row.className = 'crow';

    var catWrap = document.createElement('div');
    catWrap.className = 'crow__cell crow__cell--cat';
    var select = document.createElement('select');
    select.className = 'crow__select';
    select.setAttribute('aria-label', '물품 종류');
    categoryOptions(select, selected || 'general');
    catWrap.appendChild(select);

    var amountWrap = document.createElement('div');
    amountWrap.className = 'crow__cell crow__cell--amount';
    var input = document.createElement('input');
    input.type = 'number';
    input.className = 'crow__input';
    input.min = '0';
    input.step = '1';
    input.inputMode = 'decimal';
    input.placeholder = '0';
    input.setAttribute('aria-label', '물품 금액');
    var unit = document.createElement('span');
    unit.className = 'crow__unit';
    unit.textContent = state.currency;
    amountWrap.appendChild(input);
    amountWrap.appendChild(unit);

    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'crow__del';
    remove.textContent = '✕';
    remove.setAttribute('aria-label', '이 물품 줄 삭제');
    remove.addEventListener('click', function () {
      var list = el('calc-rows');
      if (list && list.children.length > 1) {
        list.removeChild(row);
        update();
      } else if (input) {
        input.value = '';
        update();
      }
    });

    row.appendChild(catWrap);
    row.appendChild(amountWrap);
    row.appendChild(remove);
    return row;
  }

  function addRow(selected) {
    var list = el('calc-rows');
    if (!list) return null;
    var row = buildRow(selected);
    list.appendChild(row);
    return row;
  }

  function readForm() {
    var rows = el('calc-rows') ? el('calc-rows').querySelectorAll('.crow') : [];
    var items = [];
    for (var i = 0; i < rows.length; i++) {
      items.push({
        category: rows[i].querySelector('.crow__select').value,
        amount: rows[i].querySelector('.crow__input').value
      });
    }
    return {
      fx: el('calc-fx') ? el('calc-fx').value : DUTY.defaultFx,
      currency: state.currency,
      items: items,
      alcohol: {
        liters: el('calc-alcohol-l') ? el('calc-alcohol-l').value : '',
        usd: el('calc-alcohol-usd') ? el('calc-alcohol-usd').value : ''
      },
      cigarettes: { sticks: el('calc-cigarettes') ? el('calc-cigarettes').value : '' },
      perfume: { ml: el('calc-perfume') ? el('calc-perfume').value : '' },
      declare: el('calc-declare') ? el('calc-declare').checked : true
    };
  }

  function separateStatus(label, status, detail) {
    var cls = status === 'over' ? 'result__badge result__badge--warn' : (status === 'empty' ? 'result__badge' : 'result__badge result__badge--ok');
    var text = status === 'over' ? '초과' : (status === 'empty' ? '입력 없음' : '범위 안');
    return '<li><span>' + label + '</span><span class="' + cls + '">' + text + (detail ? ' · ' + detail : '') + '</span></li>';
  }

  function render(result) {
    var box = el('calc-result');
    if (!box) return;

    if (!result.items.length) {
      box.innerHTML =
        '<p class="result__empty">물품 금액을 입력하면 예상 세액이 여기에 표시됩니다.<br />' +
        '<span class="muted">입력한 내용은 서버로 전송되지 않고 이 브라우저 안에서만 계산됩니다.</span></p>' +
        '<ul class="result__lines">' +
        '<li><span>기본 면세 한도</span><strong>$800 · 1인</strong></li>' +
        '<li><span>주류 별도 면세</span><strong>2L · $400 이하</strong></li>' +
        '<li><span>담배·향수 별도 면세</span><strong>200개비 · 100ml</strong></li>' +
        '</ul>';
      return;
    }

    var mainValue = result.declare ? result.payableDeclared : result.payableUndeclared;
    var mainLabel = result.declare ? '자진신고 시 예상 납부액' : '미신고 적발 시 예상 총액';
    var subText = result.declare
      ? '미신고 적발 시 ' + formatKrw(result.payableUndeclared) + ' (가산세 40% 포함)'
      : '자진신고하면 ' + formatKrw(result.payableDeclared) + ' (30% 경감, 최대 20만원)';

    var html = '';
    html += '<div class="result__head">';
    html += '<p class="result__label">' + mainLabel + '</p>';
    html += '<p class="result__big">' + formatKrw(mainValue) + '</p>';
    html += '<p class="result__sub">' + subText + '</p>';
    if (result.overUsd === 0) {
      html += '<p class="result__pill result__pill--ok">기본 면세 한도 안 · 남은 한도 ' + formatUsd(result.remainingUsd, 2) + '</p>';
    } else {
      html += '<p class="result__pill result__pill--warn">한도 초과 ' + formatUsd(result.overUsd, 2) + '</p>';
    }
    html += '</div>';

    html += '<ul class="result__lines">';
    html += '<li><span>총 취득가액</span><strong>' + formatUsd(result.totalUsd, 2) + ' · ' + formatKrw(result.totalKrw) + '</strong></li>';
    html += '<li><span>기본 면세 공제</span><strong>-' + formatUsd(result.allowanceUsedUsd, 2) + '</strong></li>';
    html += '<li><span>과세 대상 금액</span><strong>' + formatKrw(result.taxableKrw) + '</strong></li>';
    html += '<li><span>산출 세액 (간이세율)</span><strong>' + formatKrw(result.tax) + '</strong></li>';
    html += '<li><span>자진신고 경감 (30%·최대 20만원)</span><strong>-' + formatKrw(result.discount) + '</strong></li>';
    html += '<li><span>자진신고 시 납부액</span><strong>' + formatKrw(result.payableDeclared) + '</strong></li>';
    html += '<li><span>미신고 가산세 (40%)</span><strong>+' + formatKrw(result.penalty) + '</strong></li>';
    html += '<li><span>미신고 적발 시 총액</span><strong>' + formatKrw(result.payableUndeclared) + '</strong></li>';
    html += '</ul>';

    html += '<div class="table-wrap"><table class="result__table"><caption class="sr-only">품목별 면세 공제와 예상 세액</caption>';
    html += '<thead><tr><th scope="col">품목</th><th scope="col">금액</th><th scope="col">공제</th><th scope="col">과세가격</th><th scope="col">세율</th><th scope="col">세액</th></tr></thead><tbody>';
    for (var i = 0; i < result.items.length; i++) {
      var item = result.items[i];
      html += '<tr><th scope="row">' + item.label + '</th>' +
        '<td>' + formatUsd(item.usd, 2) + '</td>' +
        '<td>' + formatUsd(item.allowanceUsd, 2) + '</td>' +
        '<td>' + formatKrw(item.taxableKrw) + '</td>' +
        '<td>' + item.rate + '%</td>' +
        '<td>' + formatKrw(item.tax) + '</td></tr>';
    }
    html += '</tbody></table></div>';

    html += '<h3 class="result__title">주류·담배·향수 별도 면세</h3><ul class="result__lines">';
    html += separateStatus('주류 (2L 이하 · $400 이하)',
      result.separate.alcohol.empty ? 'empty' : (result.separate.alcohol.exempt ? 'ok' : 'over'),
      result.separate.alcohol.empty ? '' : formatDecimal(result.separate.alcohol.liters, 1) + 'L · ' + formatUsd(result.separate.alcohol.usd, 2));
    html += separateStatus('담배 (200개비)',
      result.separate.cigarettes.empty ? 'empty' : (result.separate.cigarettes.exempt ? 'ok' : 'over'),
      result.separate.cigarettes.empty ? '' : formatNumber(result.separate.cigarettes.sticks) + '개비');
    html += separateStatus('향수 (100ml)',
      result.separate.perfume.empty ? 'empty' : (result.separate.perfume.exempt ? 'ok' : 'over'),
      result.separate.perfume.empty ? '' : formatNumber(result.separate.perfume.ml) + 'ml');
    html += '</ul>';

    html += '<ul class="result__flags">';
    for (var f = 0; f < result.flags.length; f++) {
      html += '<li class="flag flag--' + result.flags[f].level + '">' + result.flags[f].text + '</li>';
    }
    html += '</ul>';

    box.innerHTML = html;
  }

  function update() {
    var result = computeDutyFree(readForm());
    render(result);
  }

  function setCurrency(currency) {
    state.currency = currency === 'KRW' ? 'KRW' : 'USD';
    var buttons = document.querySelectorAll('#calc-currency [data-currency]');
    for (var i = 0; i < buttons.length; i++) {
      var active = buttons[i].getAttribute('data-currency') === state.currency;
      buttons[i].setAttribute('aria-checked', active ? 'true' : 'false');
      buttons[i].className = 'chip chip--filter' + (active ? ' is-active' : '');
    }
    var units = document.querySelectorAll('.crow__unit');
    for (var u = 0; u < units.length; u++) units[u].textContent = state.currency;
    var fxHint = el('calc-fx-hint');
    if (fxHint) {
      fxHint.textContent = state.currency === 'KRW'
        ? '원으로 입력하면 위 환율로 달러 환산액을 함께 계산합니다.'
        : '달러로 입력하면 위 환율로 원화 과세가격을 계산합니다.';
    }
    update();
  }

  function reset() {
    var list = el('calc-rows');
    if (list) {
      list.innerHTML = '';
      addRow('general');
    }
    ['calc-alcohol-l', 'calc-alcohol-usd', 'calc-cigarettes', 'calc-perfume'].forEach(function (id) {
      var node = el(id);
      if (node) node.value = '';
    });
    var fx = el('calc-fx');
    if (fx) fx.value = String(DUTY.defaultFx);
    var declare = el('calc-declare');
    if (declare) declare.checked = true;
    setCurrency('USD');
  }

  function init() {
    var form = el('calc-form');
    if (!form) return;

    var list = el('calc-rows');
    if (list && !list.children.length) {
      addRow('general');
      addRow('apparel');
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);

    var addButton = el('calc-add');
    if (addButton) {
      addButton.addEventListener('click', function () {
        addRow('general');
        update();
      });
    }

    var resetButton = el('calc-reset');
    if (resetButton) resetButton.addEventListener('click', reset);

    var currencyBox = el('calc-currency');
    if (currencyBox) {
      currencyBox.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== currencyBox) {
          if (target.getAttribute && target.getAttribute('data-currency')) {
            setCurrency(target.getAttribute('data-currency'));
            return;
          }
          target = target.parentNode;
        }
      });
    }

    setCurrency('USD');
  }

  g.TravelUI = { init: init, update: update, reset: reset, setCurrency: setCurrency };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
