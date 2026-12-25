/* =========================================================================
   에어픽(AirPick) · 공항 면세점 주류·향수·담배 한도 & 시중가 비교 체크기
   -------------------------------------------------------------------------
   · 면세점에서 살 주류·향수·담배(와 기타 물품)를 줄별로 넣으면
     1) 별도 면세 한도 — 술: 합계 2L 이하 & 총 가격 $400 이하(2025-03-21
        병 수 제한 폐지) · 향수 100ml · 담배 200개비 — 안인지
     2) 한도를 넘으면 초과분(병 단위)에 붙는 예상 세액
     3) 국내 시중가·현지 가격 대비 세전·세후 실제 절약액을 계산합니다.
   · 기준일 2026-12-21.
       - 관세법 시행규칙 제48조 (2026-07-31 시행), 「여행자 및 승무원
         휴대품 통관에 관한 고시」(관세청고시 제2026-16호, 2026-04-01 시행)
       - 관세법 시행령 제96조 별표2 간이세율: 향수·기타 15%
         (단일 20% 구간은 2023-02-28 폐지)
       - 관세법 제96조② 자진신고 30% 경감(20만원 한도) — 주류·담배는
         순수 관세액에서만 감면, 향수·기타는 간이세액 전체에서 감면
       - 주류(관세법 시행령 별표2 제4호 제외, 주종별): 위스키·보드카·럼·진
         관세 20% / 브랜디·꼬냑 15% / 소주·고량주 30% / 와인·사케·과실주 15%
         / 맥주 30%, 주세 증류주 72%·발효주 30%·맥주 L당 885.7원,
         교육세 주세의 30%(발효주 10%), 부가세 10%
       - 담배: 관세 40%, 개별소비세 궐련 20개비당 594원(궐련형 스틱 529원),
         담배소비세 20개비당 1,007원(스틱 897원), 지방교육세 담배소비세의
         43.99%, 부가세 10%. 두 종류 이상 반입하면 한 종류만 면세
       - 관세청 고시환율 기본값 1,317.78원(2026-12-13 ~ 12-19)
   · (tests/dutyfree-compare.test.js 에서 검증)
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-21';

  var RULES = {
    usdAllowance: 800,
    alcoholMaxMl: 2000,
    alcoholMaxUsd: 400,
    perfumeMaxMl: 100,
    tobaccoMaxSticks: 200,
    declareDiscountRate: 0.30,
    declareDiscountCap: 200000,
    penaltyRate: 0.40,
    penaltyRateRepeat: 0.60,
    perfumeRate: 15,
    generalRate: 15,
    tobaccoDutyRate: 0.40,
    tobaccoEduRate: 0.4399,
    defaultFx: 1317.78,
    fxPeriod: '2026-12-13 ~ 2026-12-19',
    alcoholBottleNote: '병 수 제한 없음 (2025-03-21 폐지)',
    vatRate: 0.10
  };

  var ALCOHOL_TYPES = [
    { id: 'whisky', label: '위스키', duty: 0.20, liquor: 0.72, edu: 0.30, totalRate: 155.55 },
    { id: 'brandy', label: '브랜디·꼬냑', duty: 0.15, liquor: 0.72, edu: 0.30, totalRate: 144.90 },
    { id: 'spirits', label: '보드카·럼·진', duty: 0.20, liquor: 0.72, edu: 0.30, totalRate: 155.55 },
    { id: 'soju', label: '소주·고량주(중국 백주)', duty: 0.30, liquor: 0.72, edu: 0.30, totalRate: 176.85 },
    { id: 'wine', label: '와인·사케·과실주', duty: 0.15, liquor: 0.30, edu: 0.10, totalRate: 68.25 },
    { id: 'beer', label: '맥주', duty: 0.30, liquor: null, beerPerLiter: 885.7, edu: 0.30, totalRate: null }
  ];

  var TOBACCO_TYPES = [
    { id: 'cigarette', label: '궐련 (일반 담배)', maxSticks: 200, excisePer20: 594, localPer20: 1007, dutyRate: 0.40 },
    { id: 'heated', label: '궐련형 전자담배 스틱', maxSticks: 200, excisePer20: 529, localPer20: 897, dutyRate: 0.40 }
  ];

  var KINDS = [
    { id: 'alcohol', label: '주류' },
    { id: 'perfume', label: '향수' },
    { id: 'tobacco', label: '담배' },
    { id: 'general', label: '기타 물품' }
  ];

  /* --------------------------------------------------------------- 계산 */
  function positive(value) {
    var n = Number(value);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function nonNegative(value) {
    var n = Number(value);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function floor10(number) {
    return Math.floor((Number(number) || 0) / 10) * 10;
  }

  function groupDigits(text) {
    return String(text).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatNumber(number) {
    var n = Math.round(Number(number) || 0);
    return groupDigits(n);
  }

  function formatKrw(number) {
    return groupDigits(Math.round(Number(number) || 0)) + '원';
  }

  function formatUsd(number, decimals) {
    var digits = decimals === 2 ? 2 : 0;
    var value = Number(number) || 0;
    var fixed = Math.abs(value).toFixed(digits);
    var parts = fixed.split('.');
    return (value < 0 ? '-' : '') + '$' + groupDigits(parts[0]) + (parts[1] ? '.' + parts[1] : '');
  }

  function formatRate(number) {
    var value = Number(number) || 0;
    if (Math.abs(value - Math.round(value)) < 1e-9) return formatNumber(value);
    return formatNumber(Math.floor(value)) + '.' + value.toFixed(2).split('.')[1];
  }

  function formatMl(ml) {
    var v = Number(ml) || 0;
    if (v >= 1000) {
      var l = v / 1000;
      return (Math.round(l * 100) / 100) + 'L';
    }
    return Math.round(v) + 'ml';
  }

  function alcoholTypeById(id) {
    for (var i = 0; i < ALCOHOL_TYPES.length; i++) if (ALCOHOL_TYPES[i].id === id) return ALCOHOL_TYPES[i];
    return ALCOHOL_TYPES[0];
  }

  function tobaccoTypeById(id) {
    for (var i = 0; i < TOBACCO_TYPES.length; i++) if (TOBACCO_TYPES[i].id === id) return TOBACCO_TYPES[i];
    return TOBACCO_TYPES[0];
  }

  function kindById(id) {
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i].id === id) return KINDS[i];
    return KINDS[3];
  }

  /* 한 병(한 항목)에 대한 주류 세금 — 과세가격(원) 기준 */
  function alcoholTaxForBottle(priceKrw, typeId, ml) {
    var t = alcoholTypeById(typeId);
    var price = Math.max(0, Number(priceKrw) || 0);
    var duty = price * t.duty;
    var liquor;
    if (t.beerPerLiter !== undefined) {
      liquor = (Math.max(0, Number(ml) || 0) / 1000) * t.beerPerLiter;
    } else {
      liquor = (price + duty) * t.liquor;
    }
    var edu = liquor * t.edu;
    var vat = (price + duty + liquor + edu) * RULES.vatRate;
    var total = duty + liquor + edu + vat;
    return { duty: duty, liquor: liquor, edu: edu, vat: vat, total: total };
  }

  /* 담배 초과 개비에 대한 세금. priceKrwForSticks 는 그 개비 전체의 과세가격(원) */
  function tobaccoTaxForSticks(sticks, priceKrwForSticks, typeId) {
    var t = tobaccoTypeById(typeId);
    var n = Math.max(0, Number(sticks) || 0);
    var price = Math.max(0, Number(priceKrwForSticks) || 0);
    var packs = n / 20;
    var duty = price * t.dutyRate;
    var excise = packs * t.excisePer20;
    var vat = (price + duty + excise) * RULES.vatRate;
    var local = packs * t.localPer20;
    var edu = local * RULES.tobaccoEduRate;
    var total = duty + excise + vat + local + edu;
    return { duty: duty, excise: excise, vat: vat, local: local, edu: edu, total: total };
  }

  /* 면세로 뺄 병 조합 고르기.
     items: [{ ml, usd, ... }] · limitMl·limitUsd 안에서 절약(=tax)이 가장 큰 조합.
     병이 14개 이하면 모든 조합을, 그보다 많으면 세금이 큰 병부터 채웁니다. */
  function chooseExempt(items, limitMl, limitUsd) {
    var n = items.length;
    var flags = [];
    var i;
    var totalMl = 0;
    var totalUsd = 0;
    for (i = 0; i < n; i++) {
      totalMl += items[i].ml;
      totalUsd += items[i].usd;
      flags.push(false);
    }
    if (totalMl <= limitMl + 1e-6 && totalUsd <= limitUsd + 1e-6) {
      for (i = 0; i < n; i++) flags[i] = true;
      return { flags: flags, ml: totalMl, usd: totalUsd, saved: null, all: true };
    }
    if (n <= 14) {
      var bestMask = 0;
      var bestSave = -1;
      var bestMl = 0;
      var bestUsd = 0;
      var combos = 1 << n;
      for (var mask = 1; mask < combos; mask++) {
        var ml = 0;
        var usd = 0;
        var saved = 0;
        for (var j = 0; j < n; j++) {
          if (mask & (1 << j)) {
            ml += items[j].ml;
            usd += items[j].usd;
            saved += items[j].tax || 0;
          }
        }
        if (ml > limitMl + 1e-6 || usd > limitUsd + 1e-6) continue;
        if (saved > bestSave + 1e-9) {
          bestSave = saved;
          bestMask = mask;
          bestMl = ml;
          bestUsd = usd;
        }
      }
      for (var k = 0; k < n; k++) flags[k] = !!(bestMask & (1 << k));
      return { flags: flags, ml: bestMl, usd: bestUsd, saved: bestSave < 0 ? 0 : bestSave, all: false };
    }
    /* 병이 많을 때: 세금이 큰 병부터 담되 용량·금액 한도 안에서 */
    var order = [];
    for (i = 0; i < n; i++) order.push(i);
    order.sort(function (a, b) { return (items[b].tax || 0) - (items[a].tax || 0); });
    var useMl = 0;
    var useUsd = 0;
    var totalSaved = 0;
    for (i = 0; i < order.length; i++) {
      var idx = order[i];
      if (useMl + items[idx].ml <= limitMl + 1e-6 && useUsd + items[idx].usd <= limitUsd + 1e-6) {
        flags[idx] = true;
        useMl += items[idx].ml;
        useUsd += items[idx].usd;
        totalSaved += items[idx].tax || 0;
      }
    }
    return { flags: flags, ml: useMl, usd: useUsd, saved: totalSaved, all: false };
  }

  function normalizeItems(list) {
    var out = [];
    var src = list || [];
    for (var i = 0; i < src.length; i++) {
      var raw = src[i] || {};
      var kind = String(raw.kind || 'alcohol');
      if (kind !== 'alcohol' && kind !== 'perfume' && kind !== 'tobacco' && kind !== 'general') kind = 'general';
      var item = {
        kind: kind,
        name: String(raw.name || '').slice(0, 60),
        subtype: raw.subtype || (kind === 'alcohol' ? 'whisky' : (kind === 'tobacco' ? 'cigarette' : '')),
        ml: nonNegative(raw.ml),
        count: kind === 'alcohol' || kind === 'perfume' ? Math.min(60, Math.floor(Math.max(1, positive(raw.count) || 1))) : 1,
        sticks: kind === 'tobacco' ? nonNegative(raw.sticks) : 0,
        priceUsd: nonNegative(raw.priceUsd),
        retailKrw: nonNegative(raw.retailKrw)
      };
      if (kind === 'general') {
        item.ml = 0;
        item.count = 1;
        item.sticks = 0;
        item.subtype = '';
      }
      if (kind === 'tobacco') {
        item.ml = 0;
        item.count = 1;
        if (item.subtype !== 'cigarette' && item.subtype !== 'heated') item.subtype = 'cigarette';
      }
      if (kind === 'alcohol') {
        if (!alcoholTypeById(item.subtype) || alcoholTypeById(item.subtype).id !== item.subtype) item.subtype = 'whisky';
      }
      out.push(item);
    }
    return out;
  }

  /* --------------------------------------------------------------- 판정 */
  function evaluate(options) {
    var opts = options || {};
    var fx = positive(opts.fx) || RULES.defaultFx;
    var declare = opts.declare === undefined ? true : !!opts.declare;
    /* 가격이 비어 있는 줄(0달러)은 아직 담지 않은 품목으로 보고 계산에서 뺍니다. */
    var items = normalizeItems(opts.items).filter(function (x) { return x.priceUsd > 0; });

    var totalUsd = 0;
    var dutyFreeKrw = 0;
    var retailKrw = 0;
    var hasRetail = false;

    var alcoholBottles = [];
    var perfumeBottles = [];
    var tobaccoByType = {};
    var generalUsd = 0;

    var i, j;

    /* 1) 품목을 병·개비 단위로 펼치기 */
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.kind === 'alcohol') {
        var aType = alcoholTypeById(it.subtype);
        for (j = 0; j < it.count; j++) {
          var aPrice = it.priceUsd * fx;
          var aTax = alcoholTaxForBottle(aPrice, it.subtype, it.ml);
          alcoholBottles.push({
            row: i, name: it.name, subtype: it.subtype, typeLabel: aType.label,
            ml: it.ml, usd: it.priceUsd, priceKrw: aPrice, retail: it.retailKrw,
            tax: aTax.total, breakdown: aTax
          });
        }
        totalUsd += it.priceUsd * it.count;
        dutyFreeKrw += it.priceUsd * fx * it.count;
        if (it.retailKrw > 0) { hasRetail = true; retailKrw += it.retailKrw * it.count; }
      } else if (it.kind === 'perfume') {
        for (j = 0; j < it.count; j++) {
          var pPrice = it.priceUsd * fx;
          perfumeBottles.push({
            row: i, name: it.name, ml: it.ml, usd: it.priceUsd, priceKrw: pPrice,
            retail: it.retailKrw, tax: pPrice * RULES.perfumeRate / 100
          });
        }
        totalUsd += it.priceUsd * it.count;
        dutyFreeKrw += it.priceUsd * fx * it.count;
        if (it.retailKrw > 0) { hasRetail = true; retailKrw += it.retailKrw * it.count; }
      } else if (it.kind === 'tobacco') {
        var tt = tobaccoTypeById(it.subtype);
        if (!tobaccoByType[tt.id]) tobaccoByType[tt.id] = { id: tt.id, label: tt.label, sticks: 0, usd: 0, krw: 0, rows: [] };
        var bucket = tobaccoByType[tt.id];
        bucket.sticks += it.sticks;
        bucket.usd += it.priceUsd;
        bucket.krw += it.priceUsd * fx;
        bucket.rows.push(i);
        totalUsd += it.priceUsd;
        dutyFreeKrw += it.priceUsd * fx;
        if (it.retailKrw > 0) { hasRetail = true; retailKrw += it.retailKrw; }
      } else {
        generalUsd += it.priceUsd;
        totalUsd += it.priceUsd;
        dutyFreeKrw += it.priceUsd * fx;
        if (it.retailKrw > 0) { hasRetail = true; retailKrw += it.retailKrw; }
      }
    }
    retailKrw = Math.round(retailKrw);
    dutyFreeKrw = Math.round(dutyFreeKrw);

    /* 2) 주류 — 합계 2L 이하 & $400 이하(병 수 제한 없음) */
    var alcMl = 0, alcUsd = 0;
    for (i = 0; i < alcoholBottles.length; i++) { alcMl += alcoholBottles[i].ml; alcUsd += alcoholBottles[i].usd; }
    var alcChoice = chooseExempt(alcoholBottles, RULES.alcoholMaxMl, RULES.alcoholMaxUsd);
    var alcoholTax = { duty: 0, liquor: 0, edu: 0, vat: 0, total: 0 };
    var alcTaxedCount = 0;
    var alcExemptCount = 0;
    for (i = 0; i < alcoholBottles.length; i++) {
      if (alcChoice.flags[i]) { alcoholBottles[i].exempt = true; alcExemptCount++; }
      else {
        alcoholBottles[i].exempt = false;
        alcTaxedCount++;
        alcoholTax.duty += alcoholBottles[i].breakdown.duty;
        alcoholTax.liquor += alcoholBottles[i].breakdown.liquor;
        alcoholTax.edu += alcoholBottles[i].breakdown.edu;
        alcoholTax.vat += alcoholBottles[i].breakdown.vat;
        alcoholTax.total += alcoholBottles[i].breakdown.total;
      }
    }
    var alcohol = {
      bottles: alcoholBottles,
      count: alcoholBottles.length,
      totalMl: alcMl,
      totalUsd: alcUsd,
      exemptCount: alcExemptCount,
      taxedCount: alcTaxedCount,
      exemptMl: alcChoice.ml,
      exemptUsd: alcChoice.usd,
      empty: alcoholBottles.length === 0,
      exempt: alcoholBottles.length > 0 && alcTaxedCount === 0,
      over: alcTaxedCount > 0,
      overMl: Math.max(0, alcMl - RULES.alcoholMaxMl),
      overUsd: Math.max(0, alcUsd - RULES.alcoholMaxUsd),
      tax: alcoholTax
    };

    /* 3) 향수 — 100ml 이하 (병 기준) */
    var perMl = 0;
    for (i = 0; i < perfumeBottles.length; i++) perMl += perfumeBottles[i].ml;
    var perChoice = chooseExempt(perfumeBottles, RULES.perfumeMaxMl, 1e12);
    var perfumeTax = 0;
    var perTaxedCount = 0;
    for (i = 0; i < perfumeBottles.length; i++) {
      if (perChoice.flags[i]) { perfumeBottles[i].exempt = true; }
      else { perfumeBottles[i].exempt = false; perTaxedCount++; perfumeTax += perfumeBottles[i].tax; }
    }
    var perfume = {
      bottles: perfumeBottles,
      count: perfumeBottles.length,
      totalMl: perMl,
      exemptCount: perfumeBottles.length - perTaxedCount,
      taxedCount: perTaxedCount,
      exemptMl: perChoice.ml,
      empty: perfumeBottles.length === 0,
      exempt: perfumeBottles.length > 0 && perTaxedCount === 0,
      over: perTaxedCount > 0,
      overMl: Math.max(0, perMl - RULES.perfumeMaxMl),
      tax: perfumeTax
    };

    /* 4) 담배 — 200개비, 두 종류 이상이면 한 종류만 면세 */
    var tobaccoTypes = [];
    var tobaccoTotalSticks = 0;
    for (var key in tobaccoByType) {
      if (!Object.prototype.hasOwnProperty.call(tobaccoByType, key)) continue;
      var b = tobaccoByType[key];
      tobaccoTypes.push(b);
      tobaccoTotalSticks += b.sticks;
    }
    var tobaccoTax = { duty: 0, excise: 0, vat: 0, local: 0, edu: 0, total: 0 };
    var tobaccoExemptSticks = 0;
    var tobaccoTaxedSticks = 0;
    var tobaccoExemptType = '';
    var tobaccoOver = false;
    if (tobaccoTypes.length) {
      var bestIdx = -1;
      var bestSaved = -1;
      for (i = 0; i < tobaccoTypes.length; i++) {
        var tb = tobaccoTypes[i];
        var perStick = tb.sticks > 0 ? tb.krw / tb.sticks : 0;
        var allTaxed = tobaccoTaxForSticks(tb.sticks, tb.krw, tb.id);
        var exSticks = Math.min(tb.sticks, RULES.tobaccoMaxSticks);
        var remTax = tobaccoTaxForSticks(tb.sticks - exSticks, perStick * (tb.sticks - exSticks), tb.id);
        var saved = allTaxed.total - remTax.total;
        tb._perStick = perStick;
        tb._allTaxed = allTaxed;
        tb._exempt = exSticks;
        tb._saved = saved;
        if (saved > bestSaved + 1e-9) { bestSaved = saved; bestIdx = i; }
      }
      for (i = 0; i < tobaccoTypes.length; i++) {
        var t2 = tobaccoTypes[i];
        var ex = i === bestIdx ? Math.min(t2.sticks, RULES.tobaccoMaxSticks) : 0;
        var taxed = t2.sticks - ex;
        var part = tobaccoTaxForSticks(taxed, t2._perStick * taxed, t2.id);
        t2.exemptSticks = ex;
        t2.taxedSticks = taxed;
        t2.exempt = ex > 0;
        t2.tax = part;
        if (ex > 0) tobaccoExemptType = t2.label;
        tobaccoExemptSticks += ex;
        tobaccoTaxedSticks += taxed;
        tobaccoTax.duty += part.duty;
        tobaccoTax.excise += part.excise;
        tobaccoTax.vat += part.vat;
        tobaccoTax.local += part.local;
        tobaccoTax.edu += part.edu;
        tobaccoTax.total += part.total;
        if (taxed > 0) tobaccoOver = true;
      }
    }
    var tobacco = {
      types: tobaccoTypes,
      totalSticks: tobaccoTotalSticks,
      exemptSticks: tobaccoExemptSticks,
      taxedSticks: tobaccoTaxedSticks,
      exemptType: tobaccoExemptType,
      mixed: tobaccoTypes.length > 1,
      empty: tobaccoTypes.length === 0,
      exempt: tobaccoTypes.length > 0 && tobaccoTaxedSticks === 0,
      over: tobaccoOver,
      tax: tobaccoTax
    };

    /* 5) 기타 물품 — 기본 한도 $800 */
    var generalOverUsd = Math.max(0, generalUsd - RULES.usdAllowance);
    var generalTax = generalOverUsd * fx * RULES.generalRate / 100;
    var general = {
      totalUsd: generalUsd,
      overUsd: generalOverUsd,
      remainingUsd: Math.max(0, RULES.usdAllowance - generalUsd),
      empty: generalUsd === 0,
      exempt: generalUsd > 0 && generalOverUsd === 0,
      over: generalOverUsd > 0,
      tax: generalTax
    };

    var simplifiedTax = perfumeTax + generalTax;
    var pureDuty = alcoholTax.duty + tobaccoTax.duty;
    var baseTax = alcoholTax.total + perfumeTax + tobaccoTax.total + generalTax;
    var discount = declare ? Math.min(RULES.declareDiscountCap, (simplifiedTax + pureDuty) * RULES.declareDiscountRate) : 0;
    var payable = declare ? Math.max(0, baseTax - discount) : baseTax * (1 + RULES.penaltyRate);
    var penalty = declare ? 0 : baseTax * RULES.penaltyRate;

    var overCount = (alcohol.over ? 1 : 0) + (perfume.over ? 1 : 0) + (tobacco.over ? 1 : 0) + (general.over ? 1 : 0);
    var emptyAll = items.length === 0;

    var savingsBeforeTax = hasRetail ? retailKrw - dutyFreeKrw : 0;
    var netSavings = hasRetail ? savingsBeforeTax - payable : 0;
    var savingsRate = hasRetail && retailKrw > 0 ? (netSavings / retailKrw * 100) : 0;

    /* 6) 줄별 결과 */
    var rows = [];
    for (i = 0; i < items.length; i++) {
      var row = items[i];
      var rowKrw = row.kind === 'tobacco' || row.kind === 'general' ? row.priceUsd * fx : row.priceUsd * fx * row.count;
      var rowRetail = row.kind === 'tobacco' || row.kind === 'general' ? row.retailKrw : row.retailKrw * row.count;
      rows.push({
        kind: row.kind, name: row.name || kindById(row.kind).label, count: row.count,
        priceKrw: rowKrw, retailKrw: rowRetail,
        saving: rowRetail > 0 ? rowRetail - rowKrw : 0
      });
    }

    var flags = [];
    if (!emptyAll) {
      if (overCount === 0) {
        flags.push({ level: 'ok', text: '모두 면세 범위 안입니다. 세관 신고 없이 통과할 수 있습니다(성인 1인 기준, 술·담배는 만 19세 이상).' });
      } else {
        if (alcohol.over) {
          flags.push({ level: 'warn', text: '주류: ' + alcohol.exemptCount + '병은 면세로 빠지고 ' + alcohol.taxedCount + '병은 병 전체 가격에 주종별 세금(관세+주세+교육세+부가세)이 붙습니다. 술은 병 수 제한이 없어 2L·$400 안에 드는 병부터 면세로 골랐습니다.' });
        }
        if (perfume.over) {
          flags.push({ level: 'warn', text: '향수: 100ml를 넘는 병은 전체 가격에 간이세율 15%가 붙습니다. 100ml 이하인 병은 면세입니다.' });
        }
        if (tobacco.over) {
          flags.push({ level: 'warn', text: '담배: 200개비를 넘는 개비에 관세 40%·개별소비세·담배소비세·지방교육세·부가세가 붙습니다.' + (tobacco.mixed ? ' 두 종류 이상 반입해 한 종류(' + tobacco.exemptType + ')만 면세됐습니다.' : '') });
        }
        if (general.over) {
          flags.push({ level: 'warn', text: '기타 물품: $800 기본 한도를 넘은 ' + formatUsd(general.overUsd, 2) + '에 간이세율 15%가 붙습니다.' });
        }
        if (declare) {
          flags.push({ level: 'ok', text: '자진신고로 ' + formatKrw(discount) + '을 경감받습니다(관세·간이세액 30%, 최대 20만원). 주류·담배는 순수 관세에서만, 향수·기타는 간이세액 전체에서 깎입니다.' });
        } else {
          flags.push({ level: 'warn', text: '미신고 적발 시 납부할 세액의 40%(' + formatKrw(baseTax * RULES.penaltyRate) + ')가 가산세로 붙습니다(2년 내 2회 이상 60%). 자진신고하면 ' + formatKrw(baseTax - Math.min(RULES.declareDiscountCap, (simplifiedTax + pureDuty) * RULES.declareDiscountRate)) + '만 내면 됩니다.' });
        }
      }
      if (hasRetail && retailKrw > 0) {
        if (netSavings > 0) flags.push({ level: 'ok', text: '국내 시중가·현지 가격 대비 세전 ' + formatKrw(savingsBeforeTax) + ', 예상 세액까지 빼면 실제 ' + formatKrw(netSavings) + '(' + Math.round(savingsRate) + '%)를 아낍니다.' });
        else flags.push({ level: 'warn', text: (payable > 0 ? '세금까지 내면 ' : '면세라도 ') + '국내 시중가보다 ' + formatKrw(-netSavings) + ' 비쌉니다. 면세점 가격을 다시 비교해 보세요.' });
      }
    }
    flags.push({ level: 'info', text: '참고용 계산입니다. 실제 세액은 세관의 품목분류·과세가격 결정과 입국일의 관세청 고시환율에 따라 달라집니다.' });

    var verdict, badge, headline;
    if (emptyAll) {
      verdict = 'empty';
      badge = '품목을 담아 주세요';
      headline = '면세점에서 살 주류·향수·담배를 아래에 추가하면 한도·예상 세액·절약액을 계산합니다.';
    } else if (overCount === 0) {
      verdict = 'exempt';
      badge = '면세 범위 안 — 세금 0원';
      headline = '면세 한도 안입니다' + (hasRetail && retailKrw > 0 ? ' · 세전 절약액 ' + formatKrw(savingsBeforeTax) : '');
    } else {
      verdict = 'over';
      badge = '한도 초과 ' + overCount + '개 품목 — 예상 세액 ' + formatKrw(payable);
      headline = (declare ? '자진신고 기준 예상 세액 ' : '미신고 적발 기준 예상 세액 ') + formatKrw(payable) + (hasRetail && retailKrw > 0 ? ' · 세후 실제 절약액 ' + formatKrw(netSavings) : '');
    }

    return {
      ok: true,
      updated: UPDATED,
      fx: fx,
      fxPeriod: RULES.fxPeriod,
      declare: declare,
      empty: emptyAll,
      items: items,
      rows: rows,
      alcohol: alcohol,
      perfume: perfume,
      tobacco: tobacco,
      general: general,
      totalUsd: totalUsd,
      dutyFreeKrw: dutyFreeKrw,
      retailKrw: retailKrw,
      hasRetail: hasRetail,
      savingsBeforeTax: savingsBeforeTax,
      savingsRate: savingsRate,
      taxBase: baseTax,
      tax: {
        base: baseTax, discount: discount, penalty: penalty, payable: payable,
        simplified: simplifiedTax, pureDuty: pureDuty,
        alcohol: alcoholTax, perfume: perfumeTax, tobacco: tobaccoTax, general: generalTax
      },
      overCount: overCount,
      verdict: verdict,
      badge: badge,
      headline: headline,
      flags: flags,
      netSavings: netSavings
    };
  }

  /* ----------------------------------------------------------- 요약 문구 */
  function summaryText(result) {
    var r = result || evaluate({});
    var lines = [];
    lines.push('[에어픽] 면세점 주류·향수·담배 한도 & 시중가 비교 — ' + r.badge);
    lines.push('환율 1 USD = ' + formatRate(r.fx) + '원 (' + r.fxPeriod + ' 고시환율) · ' + (r.declare ? '자진신고 반영' : '미신고 적발 기준'));
    if (r.empty) {
      lines.push('담은 품목이 없습니다.');
    } else {
      lines.push('면세점 구매가 ' + formatUsd(r.totalUsd, 2) + ' (' + formatKrw(r.dutyFreeKrw) + ')' + (r.hasRetail ? ' / 시중가 ' + formatKrw(r.retailKrw) : ''));
      lines.push('주류: ' + (r.alcohol.empty ? '없음' : (r.alcohol.exempt ? '면세' : r.alcohol.exemptCount + '병 면세 · ' + r.alcohol.taxedCount + '병 과세')) +
        (r.alcohol.empty ? '' : ' (' + formatMl(r.alcohol.totalMl) + ' · ' + formatUsd(r.alcohol.totalUsd, 0) + ')') +
        (r.alcohol.over ? ' — 주류 세금 ' + formatKrw(r.alcohol.tax.total) : ''));
      lines.push('향수: ' + (r.perfume.empty ? '없음' : (r.perfume.exempt ? '면세' : r.perfume.exemptCount + '병 면세 · ' + r.perfume.taxedCount + '병 과세')) +
        (r.perfume.empty ? '' : ' (' + formatMl(r.perfume.totalMl) + ')') +
        (r.perfume.over ? ' — 향수 세금 ' + formatKrw(r.perfume.tax) : ''));
      lines.push('담배: ' + (r.tobacco.empty ? '없음' : (r.tobacco.exempt ? '면세' : '면세 ' + r.tobacco.exemptSticks + '개비 · 과세 ' + r.tobacco.taxedSticks + '개비')) +
        (r.tobacco.empty ? '' : ' (' + r.tobacco.totalSticks + '개비)') +
        (r.tobacco.over ? ' — 담배 세금 ' + formatKrw(r.tobacco.tax.total) : ''));
      if (!r.general.empty) {
        lines.push('기타 물품: ' + formatUsd(r.general.totalUsd, 0) + (r.general.over ? ' — 한도 초과 ' + formatUsd(r.general.overUsd, 0) : ' — $800 한도 안'));
      }
      if (r.verdict === 'over') {
        lines.push((r.declare ? '자진신고 감면 ' + formatKrw(r.tax.discount) + ' · ' : '미신고 가산세 ' + formatKrw(r.tax.penalty) + ' · ') + '예상 세액 ' + formatKrw(r.tax.payable));
      }
      if (r.hasRetail) {
        lines.push('시중가 대비 세전 절약 ' + formatKrw(r.savingsBeforeTax) + ' · 세후 실제 절약 ' + formatKrw(r.netSavings) + ' (' + Math.round(r.savingsRate) + '%)');
      }
    }
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html#dutyfree-compare');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------- 화면 */
  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function pill(status, label) {
    var cls = status === 'over' ? 'dfc__pill dfc__pill--over' : (status === 'exempt' ? 'dfc__pill dfc__pill--ok' : 'dfc__pill dfc__pill--none');
    return '<span class="' + cls + '">' + esc(label) + '</span>';
  }

  function resultHTML(result) {
    var r = result || evaluate({});
    var html = '';
    if (r.empty) {
      return '<div class="dfc__top dfc__top--empty">' +
        '<span class="dfc__badge dfc__badge--none">' + esc(r.badge) + '</span>' +
        '<p class="dfc__headline">' + esc(r.headline) + '</p>' +
        '<p class="dfc__desc">주류는 용량(ml)과 1병 가격(USD), 향수는 용량과 1병 가격, 담배는 개비 수와 가격을 넣습니다. 맨 위 “자주 담는 조합 예시”를 눌러 바로 채워 볼 수도 있습니다.</p>' +
      '</div>';
    }
    var topCls = r.verdict === 'exempt' ? 'dfc__top dfc__top--ok' : 'dfc__top dfc__top--over';
    var badgeCls = r.verdict === 'exempt' ? 'dfc__badge dfc__badge--ok' : 'dfc__badge dfc__badge--over';
    html += '<div class="' + topCls + '">' +
      '<span class="' + badgeCls + '">' + esc(r.badge) + '</span>' +
      '<p class="dfc__headline">' + esc(r.headline) + '</p>' +
      '<p class="dfc__desc">' + (r.declare ? '자진신고(관세·간이세액 30% 경감, 최대 20만원) 반영' : '미신고 적발(세액 40% 가산세) 기준') + ' · 환율 1달러 ' + formatRate(r.fx) + '원</p>' +
    '</div>';

    html += '<ul class="dfc__numbers">' +
      '<li><span>면세점 구매가</span><strong>' + formatKrw(r.dutyFreeKrw) + '</strong><em>' + formatUsd(r.totalUsd, 2) + '</em></li>' +
      (r.hasRetail
        ? '<li><span>국내 시중가</span><strong>' + formatKrw(r.retailKrw) + '</strong><em>비교 가격 합계</em></li>' +
          '<li><span>세전 절약액</span><strong>' + formatKrw(r.savingsBeforeTax) + '</strong><em>' + (r.retailKrw > 0 ? Math.round(r.savingsBeforeTax / r.retailKrw * 100) : 0) + '%</em></li>' +
          '<li class="' + (r.netSavings >= 0 ? 'dfc__num--good' : 'dfc__num--bad') + '"><span>세후 실제 절약액</span><strong>' + formatKrw(r.netSavings) + '</strong><em>' + (r.retailKrw > 0 ? Math.round(r.savingsRate) + '%' : '') + '</em></li>'
        : '<li><span>예상 세액</span><strong>' + formatKrw(r.tax.payable) + '</strong><em>' + (r.overCount ? '한도 초과 ' + r.overCount + '개' : '면세') + '</em></li>') +
    '</ul>';

    if (r.verdict === 'over') {
      html += '<div class="dfc__taxbox">' +
        '<h3 class="dfc__sub">예상 세액 — ' + (r.declare ? '자진신고 기준' : '미신고 적발 기준') + '</h3>' +
        '<ul class="dfc__lines">' +
        (r.alcohol.over ? '<li><span>주류 (' + r.alcohol.taxedCount + '병 과세)</span><strong>' + formatKrw(r.alcohol.tax.total) + '</strong></li>' : '') +
        (r.alcohol.over ? '<li class="dfc__line-sub"><span>관세 ' + formatKrw(r.alcohol.tax.duty) + ' · 주세 ' + formatKrw(r.alcohol.tax.liquor) + ' · 교육세 ' + formatKrw(r.alcohol.tax.edu) + ' · 부가세 ' + formatKrw(r.alcohol.tax.vat) + '</span></li>' : '') +
        (r.perfume.over ? '<li><span>향수 (' + r.perfume.taxedCount + '병 과세 · 간이세율 15%)</span><strong>' + formatKrw(r.perfume.tax) + '</strong></li>' : '') +
        (r.tobacco.over ? '<li><span>담배 (' + r.tobacco.taxedSticks + '개비 과세)</span><strong>' + formatKrw(r.tobacco.tax.total) + '</strong></li>' : '') +
        (r.tobacco.over ? '<li class="dfc__line-sub"><span>관세 ' + formatKrw(r.tobacco.tax.duty) + ' · 개별소비세 ' + formatKrw(r.tobacco.tax.excise) + ' · 부가세 ' + formatKrw(r.tobacco.tax.vat) + ' · 담배소비세 ' + formatKrw(r.tobacco.tax.local) + ' · 지방교육세 ' + formatKrw(r.tobacco.tax.edu) + '</span></li>' : '') +
        (r.general.over ? '<li><span>기타 물품 (' + formatUsd(r.general.overUsd, 2) + ' 초과 · 간이세율 15%)</span><strong>' + formatKrw(r.general.tax) + '</strong></li>' : '') +
        '<li><span>감면 전 세액 합계</span><strong>' + formatKrw(r.tax.base) + '</strong></li>' +
        (r.declare
          ? '<li class="dfc__line-good"><span>자진신고 경감 (30%, 최대 20만원)</span><strong>−' + formatKrw(r.tax.discount) + '</strong></li>'
          : '<li class="dfc__line-bad"><span>미신고 가산세 (40%)</span><strong>+' + formatKrw(r.tax.penalty) + '</strong></li>') +
        '<li class="dfc__line-total"><span>' + (r.declare ? '자진신고 시 납부 예상' : '적발 시 납부 예상') + '</span><strong>' + formatKrw(r.tax.payable) + '</strong></li>' +
        '</ul>' +
      '</div>';
    }

    var alcStatus = r.alcohol.empty ? 'none' : (r.alcohol.exempt ? 'exempt' : 'over');
    var alcText = r.alcohol.empty ? '없음'
      : (r.alcohol.exempt ? '면세 — ' + r.alcohol.count + '병 · ' + formatMl(r.alcohol.totalMl) + ' · ' + formatUsd(r.alcohol.totalUsd, 0)
        : r.alcohol.exemptCount + '병 면세 · ' + r.alcohol.taxedCount + '병 과세');
    var perStatus = r.perfume.empty ? 'none' : (r.perfume.exempt ? 'exempt' : 'over');
    var perText = r.perfume.empty ? '없음'
      : (r.perfume.exempt ? '면세 — ' + r.perfume.count + '병 · ' + formatMl(r.perfume.totalMl)
        : r.perfume.exemptCount + '병 면세 · ' + r.perfume.taxedCount + '병 과세');
    var tobStatus = r.tobacco.empty ? 'none' : (r.tobacco.exempt ? 'exempt' : 'over');
    var tobText = r.tobacco.empty ? '없음'
      : (r.tobacco.exempt ? '면세 — ' + r.tobacco.totalSticks + '개비' + (r.tobacco.exemptType ? ' (' + r.tobacco.exemptType + ')' : '')
        : '면세 ' + r.tobacco.exemptSticks + '개비 · 과세 ' + r.tobacco.taxedSticks + '개비');
    var genStatus = r.general.empty ? 'none' : (r.general.exempt ? 'exempt' : 'over');
    var genText = r.general.empty ? '없음'
      : (r.general.exempt ? '한도 안 — ' + formatUsd(r.general.totalUsd, 2) : '초과 ' + formatUsd(r.general.overUsd, 2));

    html += '<h3 class="dfc__sub">별도 면세 한도 체크</h3>' +
      '<ul class="dfc__checks">' +
        '<li class="dfc__check-' + alcStatus + '"><div class="dfc__check-head"><strong>주류</strong>' + pill(alcStatus, alcStatus === 'over' ? '초과' : (alcStatus === 'exempt' ? '면세' : '없음')) + '</div>' +
          '<span class="dfc__check-main">' + esc(alcText) + '</span>' +
          '<span class="dfc__check-note">한도: 합계 2L 이하 &amp; 총 가격 $400 이하 · 병 수 제한 없음(2025-03-21 폐지)' + (r.alcohol.over ? ' · 한도 밖 ' + r.alcohol.taxedCount + '병은 병 전체 가격에 과세' : '') + '</span></li>' +
        '<li class="dfc__check-' + perStatus + '"><div class="dfc__check-head"><strong>향수</strong>' + pill(perStatus, perStatus === 'over' ? '초과' : (perStatus === 'exempt' ? '면세' : '없음')) + '</div>' +
          '<span class="dfc__check-main">' + esc(perText) + '</span>' +
          '<span class="dfc__check-note">한도: 100ml 이하 (병 수 무관) · 100ml를 넘는 병은 전체 가격에 간이세율 15%</span></li>' +
        '<li class="dfc__check-' + tobStatus + '"><div class="dfc__check-head"><strong>담배</strong>' + pill(tobStatus, tobStatus === 'over' ? '초과' : (tobStatus === 'exempt' ? '면세' : '없음')) + '</div>' +
          '<span class="dfc__check-main">' + esc(tobText) + '</span>' +
          '<span class="dfc__check-note">한도: 궐련 200개비(1보루) · 두 종류 이상 반입하면 한 종류만 면세' + (r.tobacco.mixed ? ' · ' + esc(r.tobacco.exemptType) + '만 면세' : '') + '</span></li>' +
        '<li class="dfc__check-' + genStatus + '"><div class="dfc__check-head"><strong>기타 물품</strong>' + pill(genStatus, genStatus === 'over' ? '초과' : (genStatus === 'exempt' ? '면세' : '없음')) + '</div>' +
          '<span class="dfc__check-main">' + esc(genText) + '</span>' +
          '<span class="dfc__check-note">한도: 술·담배·향수를 뺀 나머지 물품 합계 $800 (1인) · 초과분 간이세율 15%</span></li>' +
      '</ul>';

    html += '<h3 class="dfc__sub">품목별 절약액</h3><ul class="dfc__rows">';
    for (var i = 0; i < r.rows.length; i++) {
      var row = r.rows[i];
      html += '<li class="dfc__rowitem"><div class="dfc__rowitem-main"><strong>' + esc(row.name) + '</strong>' +
        '<span class="dfc__rowitem-sub">' + esc(kindById(row.kind).label) + ' · ' + formatUsd(row.priceKrw / r.fx, 2) + ' (' + formatKrw(row.priceKrw) + ')' + (row.count > 1 ? ' · ' + row.count + '병' : '') + '</span></div>' +
        (row.retailKrw > 0 ? '<div class="dfc__rowitem-side"><span>시중가 ' + formatKrw(row.retailKrw) + '</span><strong class="' + (row.saving >= 0 ? 'dfc__save' : 'dfc__lose') + '">' + (row.saving >= 0 ? '+' : '') + formatKrw(row.saving) + '</strong></div>' : '<div class="dfc__rowitem-side"><span class="dfc__tiny">시중가 미입력</span></div>') +
      '</li>';
    }
    html += '</ul>';

    html += '<ul class="dfc__flags">';
    for (var k = 0; k < r.flags.length; k++) {
      var f = r.flags[k];
      html += '<li class="dfc__flag dfc__flag--' + esc(f.level) + '">' + esc(f.text) + '</li>';
    }
    html += '</ul>';
    html += '<p class="dfc__foot">기준일 ' + UPDATED + ' · 관세법 시행규칙 제48조 · 관세법 시행령 별표2 간이세율 · 관세청 고시환율 ' + esc(r.fxPeriod) + ' 기준. 실제 세액은 세관의 품목분류·과세가격과 입국일 고시환율에 따라 달라집니다.</p>';
    return html;
  }

  /* ------------------------------------------------------------- UI */
  var state = { fx: RULES.defaultFx, declare: true };
  var api = {
    UPDATED: UPDATED,
    RULES: RULES,
    ALCOHOL_TYPES: ALCOHOL_TYPES,
    TOBACCO_TYPES: TOBACCO_TYPES,
    KINDS: KINDS,
    alcoholTypeById: alcoholTypeById,
    tobaccoTypeById: tobaccoTypeById,
    kindById: kindById,
    alcoholTaxForBottle: alcoholTaxForBottle,
    tobaccoTaxForSticks: tobaccoTaxForSticks,
    chooseExempt: chooseExempt,
    normalizeItems: normalizeItems,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML,
    formatKrw: formatKrw,
    formatUsd: formatUsd,
    formatRate: formatRate,
    formatMl: formatMl
  };

  var EXAMPLES = {
    whisky2: [
      { kind: 'alcohol', name: '위스키 A (700ml)', subtype: 'whisky', ml: 700, count: 2, priceUsd: 85, retailKrw: 190000 }
    ],
    whiskyWine: [
      { kind: 'alcohol', name: '위스키 1L', subtype: 'whisky', ml: 1000, count: 1, priceUsd: 120, retailKrw: 260000 },
      { kind: 'alcohol', name: '와인 750ml', subtype: 'wine', ml: 750, count: 1, priceUsd: 28, retailKrw: 45000 }
    ],
    perfumeTobacco: [
      { kind: 'perfume', name: '향수 100ml', ml: 100, count: 1, priceUsd: 95, retailKrw: 210000 },
      { kind: 'tobacco', name: '궐련 1보루', subtype: 'cigarette', sticks: 200, priceUsd: 32, retailKrw: 45000 }
    ],
    over: [
      { kind: 'alcohol', name: '위스키 1L', subtype: 'whisky', ml: 1000, count: 1, priceUsd: 160, retailKrw: 320000 },
      { kind: 'alcohol', name: '위스키 700ml', subtype: 'whisky', ml: 700, count: 2, priceUsd: 150, retailKrw: 300000 },
      { kind: 'perfume', name: '향수 150ml', ml: 150, count: 1, priceUsd: 180, retailKrw: 380000 },
      { kind: 'tobacco', name: '궐련 2보루', subtype: 'cigarette', sticks: 400, priceUsd: 70, retailKrw: 90000 }
    ]
  };

  function subtypeOptions(kind, selected) {
    var list = kind === 'alcohol' ? ALCOHOL_TYPES : TOBACCO_TYPES;
    var html = '';
    for (var i = 0; i < list.length; i++) {
      html += '<option value="' + list[i].id + '"' + (list[i].id === selected ? ' selected' : '') + '>' + esc(list[i].label) + '</option>';
    }
    return html;
  }

  function kindOptions(selected) {
    var html = '';
    for (var i = 0; i < KINDS.length; i++) {
      html += '<option value="' + KINDS[i].id + '"' + (KINDS[i].id === selected ? ' selected' : '') + '>' + esc(KINDS[i].label) + '</option>';
    }
    return html;
  }

  function buildRow(selected) {
    var data = selected || { kind: 'alcohol', name: '', subtype: 'whisky', ml: 750, count: 1, sticks: 200, priceUsd: '', retailKrw: '' };
    var amountVal = data.kind === 'tobacco'
      ? (data.sticks !== undefined && data.sticks !== null && data.sticks !== '' ? data.sticks : (data.ml !== undefined && data.ml !== null ? data.ml : ''))
      : (data.ml !== undefined && data.ml !== null && data.ml !== '' ? data.ml : '');
    var row = document.createElement('div');
    row.className = 'dfc-row';
    row.setAttribute('data-kind', data.kind);
    row.innerHTML =
      '<div class="dfc-row__head">' +
        '<select class="input dfc-row__kind" data-dfc-field="kind" aria-label="품목 종류">' + kindOptions(data.kind) + '</select>' +
        '<input class="input dfc-row__name" data-dfc-field="name" type="text" maxlength="60" placeholder="품명 (예: 위스키 700ml)" value="' + esc(data.name || '') + '" aria-label="품명" />' +
        '<button type="button" class="dfc-row__del" aria-label="이 품목 줄 삭제">✕</button>' +
      '</div>' +
      '<div class="dfc-row__grid">' +
        '<label class="dfc-row__field dfc-row__field--subtype"><span class="dfc-row__k">주종</span><select class="input dfc-row__subtype" data-dfc-field="subtype" aria-label="주종">' + subtypeOptions(data.kind === 'tobacco' ? 'tobacco' : 'alcohol', data.subtype || 'whisky') + '</select></label>' +
        '<label class="dfc-row__field dfc-row__field--ml"><span class="dfc-row__k">용량 (ml)</span><input class="input dfc-row__ml" data-dfc-field="ml" type="number" inputmode="numeric" min="0" step="10" placeholder="750" value="' + amountVal + '" /></label>' +
        '<label class="dfc-row__field dfc-row__field--count"><span class="dfc-row__k">병 수</span><input class="input dfc-row__count" data-dfc-field="count" type="number" inputmode="numeric" min="1" max="60" step="1" placeholder="1" value="' + (data.count || 1) + '" /></label>' +
        '<label class="dfc-row__field dfc-row__field--price"><span class="dfc-row__k">1병 가격 (USD)</span><input class="input dfc-row__price" data-dfc-field="price" type="number" inputmode="decimal" min="0" step="0.01" placeholder="예: 85" value="' + (data.priceUsd !== undefined && data.priceUsd !== null && data.priceUsd !== '' ? data.priceUsd : '') + '" /></label>' +
        '<label class="dfc-row__field dfc-row__field--retail"><span class="dfc-row__k">1병 시중가 (원)</span><input class="input dfc-row__retail" data-dfc-field="retail" type="number" inputmode="numeric" min="0" step="1000" placeholder="예: 190000" value="' + (data.retailKrw !== undefined && data.retailKrw !== null && data.retailKrw !== '' ? data.retailKrw : '') + '" /></label>' +
      '</div>';
    syncRow(row, data.kind);
    return row;
  }

  function syncRow(row, kind) {
    var subtypeWrap = row.querySelector('.dfc-row__field--subtype');
    var subtypeSel = row.querySelector('.dfc-row__subtype');
    var mlWrap = row.querySelector('.dfc-row__field--ml');
    var mlInput = row.querySelector('.dfc-row__ml');
    var mlLabel = row.querySelector('.dfc-row__field--ml .dfc-row__k');
    var countWrap = row.querySelector('.dfc-row__field--count');
    var countInput = row.querySelector('.dfc-row__count');
    var priceLabel = row.querySelector('.dfc-row__field--price .dfc-row__k');
    var retailLabel = row.querySelector('.dfc-row__field--retail .dfc-row__k');
    row.setAttribute('data-kind', kind);

    subtypeWrap.hidden = (kind === 'perfume' || kind === 'general');
    mlWrap.hidden = (kind === 'general');
    countWrap.hidden = (kind === 'general' || kind === 'tobacco');

    if (subtypeSel) {
      var wantTobacco = (kind === 'tobacco');
      var cur = subtypeSel.value;
      var list = wantTobacco ? TOBACCO_TYPES : ALCOHOL_TYPES;
      var valid = false;
      for (var i = 0; i < list.length; i++) if (list[i].id === cur) valid = true;
      if (!valid) cur = wantTobacco ? 'cigarette' : 'whisky';
      subtypeSel.innerHTML = subtypeOptions(wantTobacco ? 'tobacco' : 'alcohol', cur);
      subtypeSel.setAttribute('aria-label', wantTobacco ? '담배 종류' : '주종');
    }
    if (kind === 'tobacco') {
      if (mlLabel) mlLabel.textContent = '개비 수 (1보루=200)';
      if (mlInput) { mlInput.placeholder = '200'; mlInput.step = '20'; }
      if (priceLabel) priceLabel.textContent = '총 가격 (USD)';
      if (retailLabel) retailLabel.textContent = '총 시중가 (원)';
    } else if (kind === 'general') {
      if (priceLabel) priceLabel.textContent = '총 가격 (USD)';
      if (retailLabel) retailLabel.textContent = '총 시중가 (원)';
    } else {
      if (mlLabel) mlLabel.textContent = '용량 (ml)';
      if (mlInput) { mlInput.placeholder = kind === 'perfume' ? '100' : '750'; mlInput.step = '10'; }
      if (priceLabel) priceLabel.textContent = '1병 가격 (USD)';
      if (retailLabel) retailLabel.textContent = '1병 시중가 (원)';
      if (countInput && !countInput.value) countInput.value = '1';
    }
  }

  function readRows() {
    var box = el('dfc-rows');
    if (!box) return [];
    var nodes = box.querySelectorAll('.dfc-row');
    var items = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var kind = n.querySelector('.dfc-row__kind').value;
      var subtypeEl = n.querySelector('.dfc-row__subtype');
      var item = {
        kind: kind,
        name: (n.querySelector('.dfc-row__name').value || '').trim(),
        subtype: subtypeEl ? subtypeEl.value : '',
        ml: n.querySelector('.dfc-row__ml').value,
        count: n.querySelector('.dfc-row__count').value,
        priceUsd: n.querySelector('.dfc-row__price').value,
        retailKrw: n.querySelector('.dfc-row__retail').value
      };
      if (kind === 'tobacco') {
        item.sticks = Number(item.ml) || 0;
        item.ml = 0;
        item.count = 1;
      }
      if (kind === 'general') {
        item.ml = 0; item.count = 1; item.subtype = '';
      }
      items.push(item);
    }
    return items;
  }

  function readState() {
    var fxInput = el('dfc-fx');
    var decl = el('dfc-declare');
    state.fx = fxInput ? (Number(fxInput.value) || RULES.defaultFx) : RULES.defaultFx;
    state.declare = decl ? !!decl.checked : true;
    return { fx: state.fx, declare: state.declare, items: readRows() };
  }

  function update() {
    var box = el('dfc-result');
    if (!box) return;
    box.innerHTML = resultHTML(evaluate(readState()));
  }

  function addRow(data) {
    var box = el('dfc-rows');
    if (!box) return null;
    var row = buildRow(data);
    box.appendChild(row);
    return row;
  }

  function setRows(list) {
    var box = el('dfc-rows');
    if (!box) return;
    box.innerHTML = '';
    var rows = list && list.length ? list : [{ kind: 'alcohol', subtype: 'whisky', ml: 750, count: 1 }];
    for (var i = 0; i < rows.length; i++) addRow(rows[i]);
    update();
  }

  function bindRowEvents() {
    var box = el('dfc-rows');
    if (!box) return;
    box.addEventListener('change', function (event) {
      var t = event.target;
      var row = t;
      while (row && row !== box && !(row.classList && row.classList.contains('dfc-row'))) row = row.parentNode;
      if (!row || row === box) return;
      if (t.classList.contains('dfc-row__kind')) {
        syncRow(row, t.value);
      }
      update();
    });
    box.addEventListener('input', function (event) {
      var t = event.target;
      if (t.classList.contains('dfc-row__name')) return;
      update();
    });
    box.addEventListener('click', function (event) {
      var t = event.target;
      while (t && t !== box && !(t.classList && t.classList.contains('dfc-row__del'))) t = t.parentNode;
      if (!t || t === box) return;
      var row = t;
      while (row && row !== box && !(row.classList && row.classList.contains('dfc-row'))) row = row.parentNode;
      if (!row || row === box) return;
      box.removeChild(row);
      if (!box.querySelectorAll('.dfc-row').length) addRow({ kind: 'alcohol', subtype: 'whisky', ml: 750, count: 1 });
      update();
    });
  }

  function copySummary() {
    var text = summaryText(evaluate(readState()));
    function done(ok) {
      var node = el('dfc-copy-status');
      if (node) node.textContent = ok
        ? '면세 한도·절약액 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    if (g.navigator && g.navigator.clipboard && g.navigator.clipboard.writeText) {
      g.navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else {
      done(legacyCopy(text));
    }
  }

  function shareSummary() {
    var text = summaryText(evaluate(readState()));
    function done(result) {
      var node = el('dfc-copy-status');
      if (node) node.textContent = result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 면세 한도·절약액 비교 결과', text: text }, done);
    } else if (g.navigator && g.navigator.clipboard && g.navigator.clipboard.writeText) {
      g.navigator.clipboard.writeText(text).then(function () { done('copied'); }, function () { done(legacyCopy(text) ? 'copied' : 'failed'); });
    } else {
      done(legacyCopy(text) ? 'copied' : 'failed');
    }
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    var box = el('dfc-result');
    if (!box) return;

    var rowsBox = el('dfc-rows');
    if (rowsBox && !rowsBox.querySelectorAll('.dfc-row').length) {
      setRows([
        { kind: 'alcohol', name: '위스키 700ml', subtype: 'whisky', ml: 700, count: 1, priceUsd: 85, retailKrw: 190000 }
      ]);
    }

    bindRowEvents();

    var addAlcohol = el('dfc-add-alcohol');
    if (addAlcohol) addAlcohol.addEventListener('click', function () { addRow({ kind: 'alcohol', subtype: 'whisky', count: 1 }); update(); });
    var addPerfume = el('dfc-add-perfume');
    if (addPerfume) addPerfume.addEventListener('click', function () { addRow({ kind: 'perfume', count: 1 }); update(); });
    var addTobacco = el('dfc-add-tobacco');
    if (addTobacco) addTobacco.addEventListener('click', function () { addRow({ kind: 'tobacco', subtype: 'cigarette', count: 1 }); update(); });
    var addGeneral = el('dfc-add-general');
    if (addGeneral) addGeneral.addEventListener('click', function () { addRow({ kind: 'general' }); update(); });

    var exBox = el('dfc-examples');
    if (exBox) {
      exBox.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== exBox && !(t.getAttribute && t.getAttribute('data-dfc-example'))) t = t.parentNode;
        if (!t || t === exBox || !t.getAttribute) return;
        var key = t.getAttribute('data-dfc-example');
        if (key && EXAMPLES[key]) setRows(EXAMPLES[key]);
      });
    }

    var fxInput = el('dfc-fx');
    if (fxInput) fxInput.addEventListener('input', update);
    var decl = el('dfc-declare');
    if (decl) decl.addEventListener('change', update);

    var copyBtn = el('dfc-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('dfc-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);

    var resetBtn = el('dfc-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        var st = el('dfc-copy-status');
        if (st) st.textContent = '';
        if (fxInput) fxInput.value = String(RULES.defaultFx);
        if (decl) decl.checked = true;
        setRows([{ kind: 'alcohol', subtype: 'whisky', ml: 750, count: 1 }]);
      });
    }

    var form = el('dfc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });

    update();
  }

  api.state = state;
  api.init = init;
  api.render = update;
  api.copySummary = copySummary;
  api.shareSummary = shareSummary;
  api.readState = readState;
  api.setRows = setRows;
  api.addRow = addRow;
  api.EXAMPLES = EXAMPLES;
  g.DutyfreeCompare = api;
  g.DutyfreeCompareUI = { init: init, render: update, state: state, copySummary: copySummary, shareSummary: shareSummary, setRows: setRows, readState: readState, EXAMPLES: EXAMPLES };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
