/* =========================================================================
   에어픽(AirPick) · 여행 경비 N인 정산기 (다통화 · 최소 송금)
   -------------------------------------------------------------------------
   · 순수 계산 로직(TripSplitCalc)과 화면 연결(TripSplitCalcUI)을 나눕니다.
     계산은 tests/trip-split-calc.test.js 에서 검증합니다.
   · 함께 여행한 인원(2~10명)이 숙박·식사·교통·쇼핑 등을 누가 얼마나 냈는지
     기록하면, 통화가 달라도 원화로 환산해 총 경비와 1인 부담금(모든 지출을
     N명이 똑같이 나눔)을 계산합니다.
   · 송금 횟수는 상계해도 0이 되는 묶음(부분 합 = 0)을 먼저 찾아 최소화합니다.
     인원이 10명 이하이면 비트마스크 DP로 정확한 최소값을 구하고, 묶음 안에서는
     가장 큰 채권자·채무자를 짝지어 (묶음 인원 - 1)건으로 마무리합니다.
   · 통화 환율은 assets/fx.js 의 실시간 환율(open.er-api.com) 또는 내장 기준
     환율(2026-12-17 09:02 KST)을 씁니다. 카드 결제 환율·수수료는 반영하지
     않으므로 실제 청구액과 1~2% 차이가 날 수 있습니다.
   · 기준일 2026-12-23. 참고용 계산이며 실제 정산 금액은 각자 확인하세요.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-23';
  var MAX_MEMBERS = 10;

  /* 원/1단위. fx.js 내장 기준 환율(2026-12-17 09:02 KST)과 같은 값입니다. */
  var FALLBACK_RATES = {
    KRW: 1,
    JPY: 8.3491,
    USD: 1353.18,
    EUR: 1449.2754,
    GBP: 1727.1157,
    TWD: 40.9299,
    VND: 0.052,
    THB: 39.8279,
    SGD: 1038.4216,
    AUD: 865.8009,
    HKD: 172.8011,
    CNY: 200.5616,
    PHP: 21.1198
  };

  var CURRENCIES = [
    { code: 'KRW', symbol: '₩', digits: 0, name: '대한민국 원' },
    { code: 'JPY', symbol: '¥', digits: 0, name: '일본 엔' },
    { code: 'USD', symbol: '$', digits: 2, name: '미국 달러' },
    { code: 'EUR', symbol: '€', digits: 2, name: '유로' },
    { code: 'GBP', symbol: '£', digits: 2, name: '영국 파운드' },
    { code: 'TWD', symbol: 'NT$', digits: 0, name: '대만 달러' },
    { code: 'VND', symbol: '₫', digits: 0, name: '베트남 동' },
    { code: 'THB', symbol: '฿', digits: 2, name: '태국 바트' },
    { code: 'SGD', symbol: 'S$', digits: 2, name: '싱가포르 달러' },
    { code: 'AUD', symbol: 'A$', digits: 2, name: '호주 달러' },
    { code: 'HKD', symbol: 'HK$', digits: 2, name: '홍콩 달러' },
    { code: 'CNY', symbol: '¥', digits: 2, name: '중국 위안' },
    { code: 'PHP', symbol: '₱', digits: 2, name: '필리핀 페소' }
  ];

  var CATEGORIES = [
    { id: 'stay', label: '숙박' },
    { id: 'food', label: '식사' },
    { id: 'transit', label: '교통' },
    { id: 'shop', label: '쇼핑' },
    { id: 'ticket', label: '입장·액티비티' },
    { id: 'etc', label: '기타' }
  ];

  var DEFAULTS = {
    members: ['나', '친구 1', '친구 2'],
    expenses: []
  };

  var PRESETS = [
    {
      id: 'japan3', label: '일본 3인 · 엔화 식비',
      members: ['나', '친구 1', '친구 2'],
      expenses: [
        { payer: 0, amount: 48000, currency: 'KRW', category: 'stay', memo: '도쿄 호텔 2박' },
        { payer: 1, amount: 12800, currency: 'JPY', category: 'food', memo: '스시 저녁' },
        { payer: 0, amount: 3600, currency: 'JPY', category: 'transit', memo: '지하철·버스' },
        { payer: 2, amount: 15000, currency: 'JPY', category: 'ticket', memo: '입장권' }
      ]
    },
    {
      id: 'europe4', label: '유럽 4인 · 유로·파운드·달러',
      members: ['나', '민서', '준호', '지연'],
      expenses: [
        { payer: 0, amount: 420, currency: 'EUR', category: 'stay', memo: '파리 호텔' },
        { payer: 1, amount: 180, currency: 'EUR', category: 'food', memo: '저녁 식사' },
        { payer: 2, amount: 95, currency: 'GBP', category: 'transit', memo: '유로스타' },
        { payer: 3, amount: 60, currency: 'USD', category: 'etc', memo: '현지 투어' }
      ]
    },
    {
      id: 'sea2', label: '동남아 2인 · 바트·동',
      members: ['나', '여행 메이트'],
      expenses: [
        { payer: 0, amount: 3500, currency: 'THB', category: 'food', memo: '식사·카페' },
        { payer: 1, amount: 850000, currency: 'VND', category: 'stay', memo: '호텔' }
      ]
    },
    {
      id: 'family4', label: '제주 4인 · 원화만',
      members: ['나', '배우자', '아이 1', '아이 2'],
      expenses: [
        { payer: 0, amount: 360000, currency: 'KRW', category: 'stay', memo: '펜션 2박' },
        { payer: 0, amount: 180000, currency: 'KRW', category: 'transit', memo: '렌터카' },
        { payer: 1, amount: 210000, currency: 'KRW', category: 'food', memo: '식비' }
      ]
    },
    {
      id: 'group6', label: '동창 6인 · 뒤섞인 결제',
      members: ['나', '대호', '수빈', '민재', '하나', '도윤'],
      expenses: [
        { payer: 0, amount: 540000, currency: 'KRW', category: 'stay', memo: '게스트하우스 3박' },
        { payer: 1, amount: 220000, currency: 'KRW', category: 'food', memo: '첫날 저녁' },
        { payer: 2, amount: 96000, currency: 'KRW', category: 'transit', memo: '공항버스·택시' },
        { payer: 3, amount: 145000, currency: 'KRW', category: 'ticket', memo: '액티비티' },
        { payer: 4, amount: 88000, currency: 'KRW', category: 'food', memo: '장보기' }
      ]
    }
  ];

  var CURRENCY_MAP = {};
  var CATEGORY_MAP = {};
  (function () {
    var i;
    for (i = 0; i < CURRENCIES.length; i++) CURRENCY_MAP[CURRENCIES[i].code] = CURRENCIES[i];
    for (i = 0; i < CATEGORIES.length; i++) CATEGORY_MAP[CATEGORIES[i].id] = CATEGORIES[i];
  })();

  var HAS = Object.prototype.hasOwnProperty;
  var TO_STRING = Object.prototype.toString;

  function isArray(v) { return TO_STRING.call(v) === '[object Array]'; }

  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원¥$€£₩%]/g, '');
    if (!text) return 0;
    var n = parseFloat(text);
    return isFinite(n) ? n : 0;
  }

  function clampInt(value, min, max, fallback) {
    var n = Math.round(toNumber(value));
    if (!isFinite(n)) n = fallback;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function groupDigits(text) {
    var parts = String(text).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function formatWon(n) {
    var value = Math.round(toNumber(n));
    var sign = value < 0 ? '-' : '';
    return sign + groupDigits(String(Math.abs(value))) + '원';
  }

  function formatAmount(amount, code) {
    var cur = CURRENCY_MAP[code] || CURRENCY_MAP.KRW;
    var value = toNumber(amount);
    var fixed = value.toFixed(cur.digits);
    return cur.symbol + groupDigits(fixed);
  }

  function currencyLabel(code) {
    var cur = CURRENCY_MAP[code] || CURRENCY_MAP.KRW;
    return cur.code + ' · ' + cur.name;
  }

  function categoryLabel(id) {
    return (CATEGORY_MAP[id] || CATEGORY_MAP.etc).label;
  }

  function rateFor(code, rates) {
    var key = String(code || 'KRW').toUpperCase();
    if (key === 'KRW') return 1;
    var table = rates && typeof rates === 'object' ? rates : FALLBACK_RATES;
    var r = Number(table[key]);
    if (isFinite(r) && r > 0) return r;
    var fb = Number(FALLBACK_RATES[key]);
    return isFinite(fb) && fb > 0 ? fb : 1;
  }

  function normalizeMembers(list) {
    var src = isArray(list) ? list : [];
    var out = [];
    var i;
    for (i = 0; i < src.length && out.length < MAX_MEMBERS; i++) {
      var raw = src[i];
      var name = raw && typeof raw === 'object' ? raw.name : raw;
      name = String(name === null || name === undefined ? '' : name).replace(/\s+/g, ' ').trim();
      if (!name) name = '친구 ' + (out.length + 1);
      if (name.length > 12) name = name.slice(0, 12);
      out.push(name);
    }
    for (i = out.length; out.length < 2; i++) {
      var def = DEFAULTS.members[out.length];
      out.push(def || ('친구 ' + (out.length + 1)));
    }
    return out;
  }

  function normalizeExpenses(list, memberCount) {
    var src = isArray(list) ? list : [];
    var out = [];
    for (var i = 0; i < src.length; i++) {
      var e = src[i] || {};
      var amount = toNumber(e.amount);
      if (!(amount > 0)) continue;
      if (amount > 100000000) amount = 100000000;
      var payer = parseInt(e.payer, 10);
      if (!isFinite(payer) || payer < 0 || payer >= memberCount) payer = 0;
      var code = String(e.currency || 'KRW').toUpperCase();
      if (!HAS.call(CURRENCY_MAP, code)) code = 'KRW';
      var cat = String(e.category || 'etc');
      if (!HAS.call(CATEGORY_MAP, cat)) cat = 'etc';
      var memo = String(e.memo === null || e.memo === undefined ? '' : e.memo).replace(/\s+/g, ' ').trim();
      if (memo.length > 30) memo = memo.slice(0, 30);
      out.push({ payer: payer, amount: amount, currency: code, category: cat, memo: memo });
    }
    return out;
  }

  /* --------------------------------------------------- 최소 송금 (정확 계산) */
  function greedyList(debtors, creditors, names, out) {
    var di = 0, ci = 0;
    while (di < debtors.length && ci < creditors.length) {
      var amount = Math.min(debtors[di].v, creditors[ci].v);
      if (amount > 0) {
        out.push({
          from: debtors[di].i, to: creditors[ci].i,
          fromName: names[debtors[di].i] || ('인원 ' + (debtors[di].i + 1)),
          toName: names[creditors[ci].i] || ('인원 ' + (creditors[ci].i + 1)),
          amount: amount
        });
      }
      debtors[di].v -= amount;
      creditors[ci].v -= amount;
      if (debtors[di].v === 0) di++;
      if (creditors[ci].v === 0) ci++;
    }
  }

  /* balances(원 단위 정수, 합계 0)를 서로 주고받을 최소 횟수의 송금 목록으로 바꿉니다.
     양수 = 받을 돈, 음수 = 낼 돈. */
  function optimalTransfers(balances, names) {
    var list = isArray(balances) ? balances : [];
    var label = isArray(names) ? names : [];
    var idx = [], vals = [];
    var i;
    for (i = 0; i < list.length; i++) {
      var v = Math.round(toNumber(list[i]));
      if (v !== 0) { idx.push(i); vals.push(v); }
    }
    var k = vals.length;
    if (!k) return [];

    /* 인원이 많으면(안전장치) 큰 것끼리 짝지어 바로 정리합니다. */
    if (k > 12) {
      var gd = [], gc = [];
      for (i = 0; i < k; i++) {
        if (vals[i] < 0) gd.push({ i: idx[i], v: -vals[i] });
        else gc.push({ i: idx[i], v: vals[i] });
      }
      gd.sort(function (a, b) { return b.v - a.v; });
      gc.sort(function (a, b) { return b.v - a.v; });
      var gOut = [];
      greedyList(gd, gc, label, gOut);
      return gOut;
    }

    var full = (1 << k) - 1;
    var sum = new Array(full + 1);
    sum[0] = 0;
    var mask, bit, bi;
    for (mask = 1; mask <= full; mask++) {
      bit = mask & -mask;
      bi = 0;
      while ((1 << bi) !== bit) bi++;
      sum[mask] = sum[mask ^ bit] + vals[bi];
    }
    /* groups[mask] = mask 를 (합 0인) 묶음들로 나눌 때 가장 많은 묶음 수 */
    var groups = new Array(full + 1);
    var split = new Array(full + 1);
    for (mask = 1; mask <= full; mask++) {
      if (sum[mask] !== 0) { groups[mask] = -1; continue; }
      groups[mask] = 1;
      split[mask] = 0;
      var first = mask & -mask;
      var rest = mask ^ first;
      if (!rest) continue;
      for (var sub = rest; sub > 0; sub = (sub - 1) & rest) {
        var part = sub | first;
        if (part === mask) continue;
        var other = mask ^ part;
        if (sum[part] === 0 && groups[part] > 0 && groups[other] > 0) {
          if (groups[part] + groups[other] > groups[mask]) {
            groups[mask] = groups[part] + groups[other];
            split[mask] = part;
          }
        }
      }
    }

    var out = [];
    function emit(m) {
      if (!m) return;
      if (split[m]) {
        emit(split[m]);
        emit(m ^ split[m]);
        return;
      }
      var debtors = [], creditors = [];
      for (var b = 0; b < k; b++) {
        if (!(m & (1 << b))) continue;
        if (vals[b] < 0) debtors.push({ i: idx[b], v: -vals[b] });
        else creditors.push({ i: idx[b], v: vals[b] });
      }
      debtors.sort(function (a, b) { return b.v - a.v; });
      creditors.sort(function (a, b) { return b.v - a.v; });
      greedyList(debtors, creditors, label, out);
    }
    emit(full);
    return out;
  }

  /* ------------------------------------------------------------- 정산 계산 */
  function evaluate(input) {
    var src = input || {};
    var members = normalizeMembers(src.members);
    var expenses = normalizeExpenses(src.expenses, members.length);
    var rates = src.rates && typeof src.rates === 'object' ? src.rates : FALLBACK_RATES;
    var n = members.length;
    var i;

    var paid = [];
    for (i = 0; i < n; i++) paid.push(0);

    var totalKrw = 0;
    var rows = [];
    var byCurrencyMap = {};
    var byCategoryMap = {};
    var currencyOrder = [];
    var categoryOrder = [];

    for (i = 0; i < expenses.length; i++) {
      var e = expenses[i];
      var rate = rateFor(e.currency, rates);
      var krw = Math.round(e.amount * rate);
      if (krw < 0) krw = 0;
      totalKrw += krw;
      paid[e.payer] += krw;

      if (!byCurrencyMap[e.currency]) {
        byCurrencyMap[e.currency] = { code: e.currency, amount: 0, krw: 0, count: 0 };
        currencyOrder.push(e.currency);
      }
      byCurrencyMap[e.currency].amount += e.amount;
      byCurrencyMap[e.currency].krw += krw;
      byCurrencyMap[e.currency].count += 1;

      if (!byCategoryMap[e.category]) {
        byCategoryMap[e.category] = { id: e.category, label: categoryLabel(e.category), krw: 0, count: 0 };
        categoryOrder.push(e.category);
      }
      byCategoryMap[e.category].krw += krw;
      byCategoryMap[e.category].count += 1;

      rows.push({
        index: i, payer: e.payer, payerName: members[e.payer],
        amount: e.amount, currency: e.currency, currencyLabel: currencyLabel(e.currency),
        category: e.category, categoryLabel: categoryLabel(e.category),
        memo: e.memo, rate: rate, krw: krw
      });
    }

    var byCurrency = [];
    for (i = 0; i < currencyOrder.length; i++) byCurrency.push(byCurrencyMap[currencyOrder[i]]);
    byCurrency.sort(function (a, b) { return b.krw - a.krw; });
    var byCategory = [];
    for (i = 0; i < categoryOrder.length; i++) byCategory.push(byCategoryMap[categoryOrder[i]]);
    byCategory.sort(function (a, b) { return b.krw - a.krw; });

    if (!expenses.length) {
      return {
        valid: false, reason: '지출을 1건 이상 추가해 주세요.',
        members: members, expenses: [], rows: [], totalKrw: 0,
        shareBase: 0, shareRemainder: 0, shares: [], paid: paid, balances: [],
        byMember: [], transfers: [], byCurrency: [], byCategory: [],
        rates: rates, updated: UPDATED
      };
    }

    var base = Math.floor(totalKrw / n);
    var rem = totalKrw - base * n;
    var shares = [];
    var balances = [];
    var byMember = [];
    for (i = 0; i < n; i++) {
      var share = base + (i < rem ? 1 : 0);
      var bal = paid[i] - share;
      shares.push(share);
      balances.push(bal);
      byMember.push({ index: i, name: members[i], paidKrw: paid[i], shareKrw: share, balance: bal });
    }
    var transfers = optimalTransfers(balances, members);

    return {
      valid: true,
      members: members,
      expenses: expenses,
      rows: rows,
      totalKrw: totalKrw,
      shareBase: base,
      shareRemainder: rem,
      shares: shares,
      paid: paid,
      balances: balances,
      byMember: byMember,
      transfers: transfers,
      byCurrency: byCurrency,
      byCategory: byCategory,
      rates: rates,
      updated: UPDATED
    };
  }

  /* ----------------------------------------------------------- 요약·화면 HTML */
  function summaryText(result) {
    var r = result;
    if (!r || !r.valid) return '에어픽 여행 경비 정산 — 지출을 1건 이상 추가하면 정산 결과가 나옵니다.';
    var lines = [];
    lines.push('에어픽 여행 경비 정산 (' + r.members.length + '명 · 지출 ' + r.expenses.length + '건)');
    lines.push('총 경비 ' + formatWon(r.totalKrw) + ' · 1인 부담 ' + formatWon(r.shareBase) +
      (r.shareRemainder ? ' (나머지 ' + r.shareRemainder + '원은 앞선 인원이 1원씩 더)' : ''));
    lines.push('');
    if (r.transfers.length) {
      lines.push('정산 송금 ' + r.transfers.length + '건');
      for (var i = 0; i < r.transfers.length; i++) {
        var t = r.transfers[i];
        lines.push((i + 1) + '. ' + t.fromName + ' → ' + t.toName + ' ' + formatWon(t.amount));
      }
    } else {
      lines.push('보낼 돈이 없습니다 — 모두 같은 금액을 냈습니다.');
    }
    lines.push('');
    var mem = [];
    for (var j = 0; j < r.byMember.length; j++) {
      var m = r.byMember[j];
      var tag = m.balance > 0 ? '+' + formatWon(m.balance) : (m.balance < 0 ? '-' + formatWon(-m.balance) : '0원');
      mem.push(m.name + ' ' + tag);
    }
    lines.push('멤버별: ' + mem.join(' / '));
    if (r.byCurrency.length > 1) {
      var cur = [];
      for (var c = 0; c < r.byCurrency.length; c++) {
        cur.push(r.byCurrency[c].code + ' ' + formatAmount(r.byCurrency[c].amount, r.byCurrency[c].code));
      }
      lines.push('통화별: ' + cur.join(' + '));
    }
    lines.push('기준일 ' + UPDATED + ' · 원화 환산은 open.er-api.com 환율(실패 시 2026-12-17 기준값)');
    lines.push('airpick-kr.github.io/travel.html#trip-split-calc');
    return lines.join('\n');
  }

  function resultHTML(r) {
    if (!r || !r.valid) {
      return '<div class="tsc__top tsc__top--empty">' +
        '<span class="tsc__badge tsc__badge--none">정산 대기</span>' +
        '<p class="tsc__headline">' + esc((r && r.reason) || '지출을 추가해 주세요.') + '</p>' +
        '<p class="tsc__desc">결제한 사람·금액·통화를 넣고 <strong>지출 추가</strong>를 누르면 1인 부담금과 최소 송금 정산표가 바로 나옵니다.</p>' +
      '</div>';
    }
    var html = '<div class="tsc__top tsc__top--ok">';
    html += '<span class="tsc__badge tsc__badge--ok">' +
      (r.transfers.length ? '정산 완료 · 송금 ' + r.transfers.length + '건' : '정산 완료 · 송금 불필요') + '</span>';
    html += '<p class="tsc__headline">총 경비 ' + esc(formatWon(r.totalKrw)) + ' · 1인 부담 ' + esc(formatWon(r.shareBase)) + '</p>';
    html += '<p class="tsc__desc">' + r.members.length + '명 · 지출 ' + r.expenses.length + '건 · 통화 ' +
      r.byCurrency.length + '종 (' + esc(r.byCurrency.map(function (c) { return c.code; }).join('·')) + ')</p>';

    html += '<ul class="tsc__numbers">' +
      '<li><span>총 경비</span><strong>' + esc(formatWon(r.totalKrw)) + '</strong><em>지출 ' + r.expenses.length + '건 원화 환산 합계</em></li>' +
      '<li><span>1인 부담</span><strong>' + esc(formatWon(r.shareBase)) +
        (r.shareRemainder ? ' <em>+1원 ' + r.shareRemainder + '명</em>' : '') + '</strong><em>' + r.members.length + '명 똑같이 나눔</em></li>' +
      '</ul>';

    html += '<h3 class="tsc__sub">누가 누구에게 얼마를 보내나요?</h3>';
    if (r.transfers.length) {
      html += '<ol class="tsc__transfers">';
      for (var i = 0; i < r.transfers.length; i++) {
        var t = r.transfers[i];
        html += '<li><span class="tsc__who">' + esc(t.fromName) + '</span>' +
          '<span class="tsc__arrow" aria-hidden="true">→</span>' +
          '<span class="tsc__who tsc__who--to">' + esc(t.toName) + '</span>' +
          '<strong class="tsc__amt">' + esc(formatWon(t.amount)) + '</strong></li>';
      }
      html += '</ol>';
    } else {
      html += '<p class="tsc__even">각자 낸 돈과 부담할 돈이 같아 보낼 돈이 없습니다.</p>';
    }

    html += '<h3 class="tsc__sub">멤버별 결제·부담</h3><ul class="tsc__member-list">';
    for (var j = 0; j < r.byMember.length; j++) {
      var m = r.byMember[j];
      var state, tone;
      if (m.balance > 0) { state = '받을 돈 ' + formatWon(m.balance); tone = 'tsc__bal tsc__bal--plus'; }
      else if (m.balance < 0) { state = '보낼 돈 ' + formatWon(-m.balance); tone = 'tsc__bal tsc__bal--minus'; }
      else { state = '정산 끝'; tone = 'tsc__bal tsc__bal--zero'; }
      html += '<li><span class="tsc__mname">' + esc(m.name) + '</span>' +
        '<span class="tsc__mdetail">결제 ' + esc(formatWon(m.paidKrw)) + ' · 부담 ' + esc(formatWon(m.shareKrw)) + '</span>' +
        '<strong class="' + tone + '">' + esc(state) + '</strong></li>';
    }
    html += '</ul>';

    if (r.byCurrency.length > 1) {
      html += '<h3 class="tsc__sub">통화별 결제 내역 (원화 환산)</h3><ul class="tsc__lines">';
      for (var c = 0; c < r.byCurrency.length; c++) {
        var b = r.byCurrency[c];
        html += '<li><span>' + esc(b.code) + ' ' + esc(formatAmount(b.amount, b.code)) + ' <em>(' + b.count + '건)</em></span>' +
          '<strong>' + esc(formatWon(b.krw)) + '</strong></li>';
      }
      html += '</ul>';
    }

    html += '<h3 class="tsc__sub">항목별 합계</h3><ul class="tsc__lines">';
    for (var k = 0; k < r.byCategory.length; k++) {
      var cat = r.byCategory[k];
      html += '<li><span>' + esc(cat.label) + ' <em>(' + cat.count + '건)</em></span><strong>' + esc(formatWon(cat.krw)) + '</strong></li>';
    }
    html += '</ul>';

    html += '<p class="tsc__foot">기준일 ' + UPDATED + ' · 환율은 open.er-api.com 하루 1회 갱신(실패 시 2026-12-17 09:02 KST 기준값)입니다. 카드 수수료·결제 환율은 반영하지 않았으니 실제 청구액은 조금 다를 수 있습니다. 모든 지출을 ' + r.members.length + '명이 똑같이 나눈다고 계산합니다.</p>';
    html += '</div>';
    return html;
  }

  /* ============================================================= 화면 연결 */
  var uiState = {
    members: DEFAULTS.members.slice(),
    expenses: []
  };
  var lastResult = null;
  var presetApplied = false;

  function el(id) { return document.getElementById(id); }

  function ratesTable() {
    var ui = g.FxUI && g.FxUI.state;
    if (ui && ui.rates && ui.rates.krw) return ui.rates.krw;
    if (g.Fx && g.Fx.FALLBACK && g.Fx.FALLBACK.krw) return g.Fx.FALLBACK.krw;
    return FALLBACK_RATES;
  }

  function ratesLabel() {
    var ui = g.FxUI && g.FxUI.state;
    if (ui && ui.live) return '실시간 환율' + (ui.rates && ui.rates.date ? ' ' + ui.rates.date + ' 기준' : '') + ' (open.er-api.com)';
    return '에어픽 기준 환율 2026-12-17 09:02 KST 확인값';
  }

  function fillSelect(sel, items, valueKey, labelKey) {
    if (!sel || sel.options.length) return;
    var html = '';
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      html += '<option value="' + esc(item[valueKey]) + '">' + esc(item[labelKey]) + '</option>';
    }
    sel.innerHTML = html;
  }

  function renderMembers() {
    var box = el('tsc-members');
    if (!box) return;
    var html = '';
    for (var i = 0; i < uiState.members.length; i++) {
      html += '<span class="tsc__member">' +
        '<input class="tsc__name" type="text" maxlength="12" data-tsc-name="' + i + '" aria-label="' + (i + 1) + '번째 인원 이름" value="' + esc(uiState.members[i]) + '" />' +
        (uiState.members.length > 2
          ? '<button type="button" class="tsc__member-del" data-tsc-remove="' + i + '" aria-label="' + esc(uiState.members[i]) + ' 빼기">×</button>'
          : '') +
        '</span>';
    }
    box.innerHTML = html;
    var cnt = el('tsc-member-count');
    if (cnt) cnt.textContent = uiState.members.length + '명';
    var addBtn = el('tsc-add-member');
    if (addBtn) addBtn.disabled = uiState.members.length >= MAX_MEMBERS;
  }

  function renderPayerOptions() {
    var sel = el('tsc-payer');
    if (!sel) return;
    var cur = sel.value;
    var html = '';
    for (var i = 0; i < uiState.members.length; i++) {
      html += '<option value="' + i + '">' + esc(uiState.members[i] || ('친구 ' + (i + 1))) + '</option>';
    }
    sel.innerHTML = html;
    if (cur !== '' && Number(cur) < uiState.members.length) sel.value = cur;
    else sel.value = '0';
  }

  function renderExpenses() {
    var box = el('tsc-expenses');
    if (!box) return;
    if (!uiState.expenses.length) {
      box.innerHTML = '<p class="tsc__empty">아직 추가한 지출이 없습니다. 위에서 결제한 사람·금액·통화를 넣고 <strong>지출 추가</strong>를 누르세요.</p>';
      return;
    }
    var rates = ratesTable();
    var html = '';
    for (var i = 0; i < uiState.expenses.length; i++) {
      var e = uiState.expenses[i];
      var krw = Math.round(toNumber(e.amount) * rateFor(e.currency, rates));
      var payer = uiState.members[e.payer] || ('친구 ' + (e.payer + 1));
      var title = e.memo || categoryLabel(e.category);
      html += '<div class="tsc__expense">' +
        '<div class="tsc__expense-main"><strong>' + esc(title) + '</strong>' +
        '<span class="tsc__expense-meta">' + esc(payer) + ' 결제 · ' + esc(categoryLabel(e.category)) + '</span></div>' +
        '<div class="tsc__expense-amt">' + esc(formatAmount(e.amount, e.currency)) +
        '<span>' + esc(formatWon(krw)) + '</span></div>' +
        '<button type="button" class="tsc__expense-del" data-tsc-del="' + i + '" aria-label="' + esc(title) + ' 지출 삭제">×</button>' +
        '</div>';
    }
    box.innerHTML = html;
  }

  function setStatus(text) {
    var node = el('tsc-copy-status');
    if (node) node.textContent = text || '';
  }

  function update() {
    renderExpenses();
    var res = evaluate({ members: uiState.members, expenses: uiState.expenses, rates: ratesTable() });
    lastResult = res;
    var box = el('tsc-result');
    if (box) box.innerHTML = resultHTML(res);
    var note = el('tsc-rate-note');
    if (note) note.textContent = '환율 — ' + ratesLabel();
  }

  function applyPreset(p) {
    if (!p) return;
    uiState.members = p.members.slice();
    uiState.expenses = [];
    for (var i = 0; i < p.expenses.length; i++) {
      var e = p.expenses[i];
      uiState.expenses.push({ payer: e.payer, amount: e.amount, currency: e.currency, category: e.category, memo: e.memo });
    }
    presetApplied = true;
    renderMembers();
    renderPayerOptions();
    setStatus('');
    update();
  }

  function addMember() {
    if (uiState.members.length >= MAX_MEMBERS) {
      setStatus('인원은 최대 ' + MAX_MEMBERS + '명까지 넣을 수 있습니다.');
      return;
    }
    uiState.members.push('친구 ' + (uiState.members.length + 1));
    renderMembers();
    renderPayerOptions();
    update();
  }

  function removeMember(index) {
    if (uiState.members.length <= 2) return;
    uiState.members.splice(index, 1);
    for (var i = 0; i < uiState.expenses.length; i++) {
      var e = uiState.expenses[i];
      if (e.payer === index) e.payer = 0;
      else if (e.payer > index) e.payer -= 1;
    }
    renderMembers();
    renderPayerOptions();
    update();
  }

  function addExpense() {
    var amountNode = el('tsc-amount');
    var amount = toNumber(amountNode ? amountNode.value : 0);
    if (!(amount > 0)) {
      setStatus('결제 금액을 0보다 크게 입력하세요.');
      if (amountNode && amountNode.focus) amountNode.focus();
      return;
    }
    var payerSel = el('tsc-payer');
    var payer = payerSel ? parseInt(payerSel.value, 10) : 0;
    if (!isFinite(payer) || payer < 0 || payer >= uiState.members.length) payer = 0;
    var curSel = el('tsc-currency');
    var catSel = el('tsc-category');
    var memoNode = el('tsc-memo');
    var currency = curSel && curSel.value ? curSel.value : 'KRW';
    var category = catSel && catSel.value ? catSel.value : 'etc';
    var memo = memoNode ? String(memoNode.value || '').replace(/\s+/g, ' ').trim().slice(0, 30) : '';
    if (uiState.expenses.length >= 40) {
      setStatus('지출은 최대 40건까지 추가할 수 있습니다.');
      return;
    }
    uiState.expenses.push({ payer: payer, amount: amount, currency: currency, category: category, memo: memo });
    if (amountNode) amountNode.value = '';
    if (memoNode) memoNode.value = '';
    setStatus('');
    update();
  }

  function resetAll() {
    presetApplied = false;
    uiState.members = DEFAULTS.members.slice();
    uiState.expenses = [];
    renderMembers();
    renderPayerOptions();
    setStatus('');
    applyPreset(PRESETS[0]);
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) {
      setStatus(ok ? '정산 결과를 복사했습니다. 단톡방·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 정산 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 여행 경비 N인 정산', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('tsc-form')) return;

    var payerSel = el('tsc-payer');
    if (payerSel && !payerSel.options.length) {
      payerSel.innerHTML = '<option value="0">나</option>';
    }
    fillSelect(el('tsc-currency'), CURRENCIES.map(function (c) {
      return { code: c.code, label: c.code + ' (' + c.symbol + ')' };
    }), 'code', 'label');
    fillSelect(el('tsc-category'), CATEGORIES, 'id', 'label');

    if (!presetApplied) applyPreset(PRESETS[0]);
    else { renderMembers(); renderPayerOptions(); update(); }

    var membersBox = el('tsc-members');
    if (membersBox) {
      membersBox.addEventListener('input', function (event) {
        var t = event.target;
        if (!t || !t.getAttribute) return;
        var idx = t.getAttribute('data-tsc-name');
        if (idx === null) return;
        var i = parseInt(idx, 10);
        if (!isFinite(i) || i < 0 || i >= uiState.members.length) return;
        var value = String(t.value || '').replace(/\s+/g, ' ').slice(0, 12);
        uiState.members[i] = value.trim() ? value : ('친구 ' + (i + 1));
        renderPayerOptions();
        update();
      });
      membersBox.addEventListener('focusout', function (event) {
        var t = event.target;
        if (!t || !t.getAttribute) return;
        var idx = t.getAttribute('data-tsc-name');
        if (idx === null) return;
        var i = parseInt(idx, 10);
        if (!isFinite(i) || i < 0 || i >= uiState.members.length) return;
        var clean = String(t.value || '').replace(/\s+/g, ' ').trim().slice(0, 12) || ('친구 ' + (i + 1));
        t.value = clean;
        uiState.members[i] = clean;
        renderPayerOptions();
        update();
      });
      membersBox.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== membersBox && !(t.getAttribute && t.getAttribute('data-tsc-remove') !== null)) t = t.parentNode;
        if (!t || t === membersBox || !t.getAttribute) return;
        var i = parseInt(t.getAttribute('data-tsc-remove'), 10);
        if (isFinite(i)) removeMember(i);
      });
    }

    var addMemberBtn = el('tsc-add-member');
    if (addMemberBtn) addMemberBtn.addEventListener('click', addMember);

    var addBtn = el('tsc-add');
    if (addBtn) addBtn.addEventListener('click', addExpense);

    var amountNode = el('tsc-amount');
    if (amountNode) {
      amountNode.addEventListener('keydown', function (event) {
        if (event && event.key === 'Enter') { event.preventDefault(); addExpense(); }
      });
    }

    var expensesBox = el('tsc-expenses');
    if (expensesBox) {
      expensesBox.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== expensesBox && !(t.getAttribute && t.getAttribute('data-tsc-del') !== null)) t = t.parentNode;
        if (!t || t === expensesBox || !t.getAttribute) return;
        var i = parseInt(t.getAttribute('data-tsc-del'), 10);
        if (!isFinite(i) || i < 0 || i >= uiState.expenses.length) return;
        uiState.expenses.splice(i, 1);
        setStatus('');
        update();
      });
    }

    var presets = el('tsc-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-tsc-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var id = t.getAttribute('data-tsc-preset');
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) applyPreset(PRESETS[i]);
      });
    }

    var form = el('tsc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('tsc-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('tsc-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('tsc-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    if (g.FxUI && g.FxUI.load && g.FxUI.state && !g.FxUI.state.loading && !g.FxUI.state.live) {
      g.FxUI.load();
    }
    var prevFx = g.AirpickOnFxRates;
    g.AirpickOnFxRates = function (fxState) {
      if (typeof prevFx === 'function' && prevFx !== g.AirpickOnFxRates) {
        try { prevFx(fxState); } catch (e) { /* 다른 도구 오류가 환율 표시를 막지 않게 */ }
      }
      if (el('tsc-form')) update();
    };
  }

  var api = {
    UPDATED: UPDATED,
    MAX_MEMBERS: MAX_MEMBERS,
    FALLBACK_RATES: FALLBACK_RATES,
    CURRENCIES: CURRENCIES,
    CATEGORIES: CATEGORIES,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    toNumber: toNumber,
    formatWon: formatWon,
    formatAmount: formatAmount,
    currencyLabel: currencyLabel,
    categoryLabel: categoryLabel,
    rateFor: rateFor,
    normalizeMembers: normalizeMembers,
    normalizeExpenses: normalizeExpenses,
    optimalTransfers: optimalTransfers,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.TripSplitCalc = api;
  g.TripSplitCalcUI = {
    init: init,
    render: update,
    state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset,
    addMember: addMember,
    removeMember: removeMember,
    addExpense: addExpense,
    resetAll: resetAll,
    copySummary: copySummary,
    shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
