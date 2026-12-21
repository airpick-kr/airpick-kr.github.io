/* =========================================================================
   에어픽(AirPick) · 항공사 초과 수하물 요금 & 캐리어 분배 계산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(BaggageFeeCalc)과 화면 연결(BaggageFeeCalcUI)을 나눕니다.
     계산은 tests/baggage-fee-calc.test.js 에서 검증합니다.
   · 대표 항공사 8곳의 무료 위탁 기준과 초과 요금(참고 기준)을 담았습니다.
       대한항공 · 아시아나항공 · 제주항공 · 진에어 · 트리니티항공(옛 티웨이) ·
       에어부산 · 에어서울 · 이스타항공
     기준일 2026-12-22. 각 항공사 공식 수하물 안내(2026-10~12 확인)와
     2026-10-15 제주항공 공항 현장 요금 인상, 2025-09-08 에어부산 요금 개정,
     2026-10-25 트리니티항공 일부 노선 허용량 축소를 반영했습니다.
   · 요금 구조
       weight 모드: 1인 무료 무게(freeKg) 안에서 가방 무게를 나눠 담고, 넘는 kg × perKg.
         국내선 대형항공사와 LCC 대부분이 이 구조입니다.
       piece 모드: 1인 무료 가방 수(freePieces) × 가방 1개 23kg. 개수 초과는 개당 정액,
         24~32kg은 무게 구간 정액(대한항공 50,000~100,000원, 아시아나 24~28kg/29~32kg)입니다.
   · 분배 제안
       "가방 순서대로 1인에 하나씩" 부친다고 가정한 그대로의 요금과, 가방 사이 무게를
       옮겨(리패킹) 추가 요금을 가장 낮춘 배분의 차이·이동량을 보여 줍니다.
       항공사·운임·노선·발권일·현장 계산 방식에 따라 실제 요금이 다를 수 있으므로
       참고용으로만 쓰고, 결제 전 항공사 공식 조회 화면과 e-티켓에서 확인하세요.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-22';
  var MAX_BAG_KG = 32;
  var MAX_BAGS = 6;

  var REGIONS = [
    { id: 'dom', label: '국내선' },
    { id: 'ne', label: '일본·중국·동북아' },
    { id: 'sea', label: '동남아·아시아' },
    { id: 'long', label: '유럽·중동·대양주' },
    { id: 'us', label: '미주 (괌·사이판 포함)' }
  ];

  /* weight 모드: { mode:'weight', freeKg, perKg, note }
     piece 모드 : { mode:'piece', freeKg:23, freePieces, extraPiece, extraPieceNext, bands:[{max,fee}], note } */
  var AIRLINES = [
    {
      id: 'KE', code: 'KE', name: '대한항공',
      note: '일반석 기준 · 국내선 초과 1kg당 2,000원 · 국제선은 개수·무게 초과를 각각 부과',
      routes: {
        dom: { mode: 'weight', freeKg: 20, perKg: 2000, note: '일반석 20kg · 초과 1kg당 2,000원' },
        ne: { mode: 'piece', freeKg: 23, freePieces: 1, extraPiece: 70000, extraPieceNext: 100000, bands: [{ max: 32, fee: 50000 }], note: '1개 23kg 무료 · 2번째 가방 70,000원 · 3번째부터 100,000원 · 24~32kg 50,000원' },
        sea: { mode: 'piece', freeKg: 23, freePieces: 1, extraPiece: 100000, extraPieceNext: 150000, bands: [{ max: 32, fee: 75000 }], note: '아시아 내(괌·팔라우 포함) · 2번째 100,000원 · 3번째부터 150,000원 · 24~32kg 75,000원' },
        long: { mode: 'piece', freeKg: 23, freePieces: 1, extraPiece: 130000, extraPieceNext: 200000, bands: [{ max: 32, fee: 100000 }], note: '유럽·중동·아프리카·대양주 · 2번째 130,000원 · 3번째부터 200,000원 · 24~32kg 100,000원' },
        us: { mode: 'piece', freeKg: 23, freePieces: 2, extraPiece: 200000, extraPieceNext: 200000, bands: [{ max: 32, fee: 100000 }], note: '미주 출도착 2개 각 23kg(세이버 운임은 1개) · 추가 가방 200,000원 · 24~32kg 100,000원' }
      }
    },
    {
      id: 'OZ', code: 'OZ', name: '아시아나항공',
      note: '일반석 기준 · 국내선 초과 1kg당 2,000원 · 국제선은 개수·무게·크기 초과를 각각 합산',
      routes: {
        dom: { mode: 'weight', freeKg: 20, perKg: 2000, note: '일반석 20kg · 초과 1kg당 2,000원' },
        ne: { mode: 'piece', freeKg: 23, freePieces: 1, extraPiece: 80000, extraPieceNext: 110000, bands: [{ max: 28, fee: 40000 }, { max: 32, fee: 60000 }], note: '1개 23kg 무료 · 개수 초과 1개 80,000원(2개 초과부터 110,000원) · 24~28kg 40,000원 · 29~32kg 60,000원 · 1시간 30분 이내 단거리(후쿠오카 등)는 60,000/35,000/50,000원' },
        sea: { mode: 'piece', freeKg: 23, freePieces: 1, extraPiece: 110000, extraPieceNext: 160000, bands: [{ max: 28, fee: 60000 }, { max: 32, fee: 90000 }], note: '아시아 내 · 개수 초과 1개 110,000원(2개 초과부터 160,000원) · 24~28kg 60,000원 · 29~32kg 90,000원' },
        long: { mode: 'piece', freeKg: 23, freePieces: 1, extraPiece: 140000, extraPieceNext: 210000, bands: [{ max: 28, fee: 90000 }, { max: 32, fee: 110000 }], note: '유럽·중동·아프리카·대양주 · 개수 초과 1개 140,000원(2개 초과부터 210,000원) · 24~28kg 90,000원 · 29~32kg 110,000원' },
        us: { mode: 'piece', freeKg: 23, freePieces: 2, extraPiece: 200000, extraPieceNext: 200000, bands: [{ max: 32, fee: 100000 }], note: '미주 2개 각 23kg · 개수 초과 1개 200,000원 · 24~32kg 100,000원' }
      }
    },
    {
      id: '7C', code: '7C', name: '제주항공',
      note: '스탠다드 15kg · 베이직 0kg · BIZ LITE 30kg — e-티켓의 무료 수하물을 확인하세요',
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, note: '스탠다드·국내선 15kg · 공항 초과 1kg당 3,000원' },
        ne: { mode: 'weight', freeKg: 15, perKg: 15000, note: '일본·중국(산둥) 1kg당 15,000원(2026-10-15부터) · 중국 그 외·홍콩·마카오·대만·몽골은 18,000원' },
        sea: { mode: 'weight', freeKg: 15, perKg: 21000, note: '동남아 1kg당 21,000원 · 인도네시아 24,000원 · 사전 구매 5kg 단위(일본 40,000원)' }
      }
    },
    {
      id: 'LJ', code: 'LJ', name: '진에어',
      note: '전 운임 15kg(괌 23kg 1개) · 가방 1개 32kg·3변 합 203cm 이내',
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, note: '국내선 15kg · 공항 초과 1kg당 3,000원(사전 5kg 10,000원, 제주 노선 8,000원)' },
        ne: { mode: 'weight', freeKg: 15, perKg: 12000, note: '일본 1kg당 12,000원 · 중국 그 외·홍콩·마카오·대만은 15,000원 · 사전 구매 5kg 단위(일본 45,000원)' },
        sea: { mode: 'weight', freeKg: 15, perKg: 18000, note: '동남아·몽골 1kg당 18,000원 · 사전 구매 5kg 단위(65,000원)' }
      }
    },
    {
      id: 'TW', code: 'TW', name: '트리니티항공 (옛 티웨이)',
      note: '이벤트 0kg · 스마트 15kg · 일반 20kg · 가족·일행 무게 합산 가능(미주·캐나다·몽골·우즈베키스탄 제외)',
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, note: '스마트 15kg·일반 20kg·이벤트 0kg · 공항 초과 1kg당 3,000원' },
        ne: { mode: 'weight', freeKg: 15, perKg: 15000, note: '일본·중국 단거리 1kg당 15,000원 · 중국 장거리·대만·홍콩·마카오·러시아 18,000원' },
        sea: { mode: 'weight', freeKg: 15, perKg: 20000, note: '태국·베트남·필리핀 등 동남아 1kg당 20,000원' },
        long: { mode: 'weight', freeKg: 15, perKg: 30000, note: '유럽·호주 1kg당 30,000원 · 1개 32kg·3변 합 203cm 이내' }
      }
    },
    {
      id: 'BX', code: 'BX', name: '에어부산',
      note: '특가·이벤트 0kg · 실속·일반 15kg · 가방 1개 32kg·3변 합 203cm 이내',
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, note: '실속·일반 15kg · 초과 1kg당 3,000원(제주 노선 2,000원)' },
        ne: { mode: 'weight', freeKg: 15, perKg: 12000, note: '일본 1kg당 12,000원 · 중국 등 동북아 15,000원' },
        sea: { mode: 'weight', freeKg: 15, perKg: 18000, note: '동남아·몽골 1kg당 18,000원 · 발리 21,000원' },
        us: { mode: 'piece', freeKg: 23, freePieces: 1, extraPiece: 50000, extraPieceNext: 50000, bands: [{ max: 32, fee: 50000 }], note: '괌 23kg 1개 무료 · 개수 초과 50,000원 · 23~32kg 무게 초과 50,000원(둘 다면 합산)' }
      }
    },
    {
      id: 'RS', code: 'RS', name: '에어서울',
      note: '국내선 15kg · 국제선 정규·할인 10kg · 특가 0kg',
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, note: '국내선 전 운임 15kg · 초과 1kg당 3,000원(사전 5kg 8,000원)' },
        ne: { mode: 'weight', freeKg: 10, perKg: 12000, note: '국제선 정규·할인 10kg(특가 0kg) · 일본 1kg당 12,000원 · 중국 15,000원' },
        sea: { mode: 'weight', freeKg: 10, perKg: 18000, note: '국제선 정규·할인 10kg(특가 0kg) · 동남아 1kg당 18,000원' }
      }
    },
    {
      id: 'ZE', code: 'ZE', name: '이스타항공',
      note: '국내선 15kg · 국제선 할인·일반 15kg · 특가 0kg · 가방 1개 32kg 이내',
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, note: '국내선 15kg · 초과 1kg당 3,000원(사전 5kg 10,000원부터)' },
        ne: { mode: 'weight', freeKg: 15, perKg: 15000, note: '일본 1kg당 15,000원 · 중국·대만·홍콩 등 동북아 18,000원' },
        sea: { mode: 'weight', freeKg: 15, perKg: 20000, note: '동남아 1kg당 20,000원 · 사전 구매 10kg 130,000원' }
      }
    }
  ];

  var PRESETS = [
    { id: 'jeju-japan', label: '제주항공 2명 · 22kg+6kg', airlineId: '7C', regionId: 'ne', passengers: 2, bags: [22, 6] },
    { id: 'jeju-dom', label: '제주항공 1명 · 18kg', airlineId: '7C', regionId: 'dom', passengers: 1, bags: [18] },
    { id: 'ke-us', label: '대한항공 미주 1명 · 26kg+10kg', airlineId: 'KE', regionId: 'us', passengers: 1, bags: [26, 10] },
    { id: 'oz-japan', label: '아시아나 일본 1명 · 25kg+20kg', airlineId: 'OZ', regionId: 'ne', passengers: 1, bags: [25, 20] },
    { id: 'busan-sea', label: '에어부산 동남아 1명 · 19kg', airlineId: 'BX', regionId: 'sea', passengers: 1, bags: [19] }
  ];

  var DEFAULTS = {
    airlineId: '7C', regionId: 'ne', passengers: 2, bags: [22, 6],
    freeKgOverride: null, freePiecesOverride: null
  };

  /* ------------------------------------------------------------- 도우미 */
  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0kg]/g, '');
    if (!text) return 0;
    var n = parseFloat(text);
    return isFinite(n) ? n : 0;
  }

  function nonNegative(value) {
    var n = toNumber(value);
    return n > 0 ? n : 0;
  }

  function round1(n) { return Math.round((Number(n) || 0) * 10) / 10; }
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function ceilKg(n) { return Math.ceil(round2(n) - 1e-9); }
  function sum(list) { var s = 0; for (var i = 0; i < list.length; i++) s += Number(list[i]) || 0; return s; }
  function zeros(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }

  function groupDigits(text) {
    return String(text).replace(/\B(?=(?:\d{3})+(?!\d))/g, ',');
  }

  function formatWon(number) {
    var n = Math.round(Number(number) || 0);
    return (n < 0 ? '-' : '') + groupDigits(Math.abs(n)) + '원';
  }

  function formatKg(number) {
    var n = round1(number);
    var text = Math.abs(n - Math.round(n)) < 1e-9 ? String(Math.round(n)) : n.toFixed(1);
    return text + 'kg';
  }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function findAirline(id) {
    for (var i = 0; i < AIRLINES.length; i++) if (AIRLINES[i].id === id) return AIRLINES[i];
    return null;
  }

  function findRegion(id) {
    for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === id) return REGIONS[i];
    return null;
  }

  function routeOf(airlineId, regionId) {
    var airline = findAirline(airlineId);
    if (!airline) return null;
    return airline.routes[regionId] || null;
  }

  /** 항공사·노선 기본 허용량(화면 자동 채우기용) */
  function defaultAllowance(airlineId, regionId) {
    var route = routeOf(airlineId, regionId);
    if (!route) return null;
    return {
      mode: route.mode,
      freeKg: route.freeKg,
      freePieces: route.mode === 'piece' ? route.freePieces : 0,
      note: route.note
    };
  }

  /* ------------------------------------------------------------- 분배 로직 */
  /** 현재 가방 무게 목록에서 목표 무게 목록으로 옮기는 이동량 목록 */
  function diffMoves(fromW, target) {
    var cur = fromW.slice();
    var moves = [];
    var guard = 0;
    while (guard++ < 100) {
      var from = -1;
      var to = -1;
      for (var i = 0; i < cur.length; i++) {
        if (cur[i] > target[i] + 1e-6) { from = i; break; }
      }
      if (from < 0) break;
      for (var j = 0; j < cur.length; j++) {
        if (cur[j] < target[j] - 1e-6) { to = j; break; }
      }
      if (to < 0) break;
      var amount = Math.min(cur[from] - target[from], target[to] - cur[to]);
      if (amount <= 1e-6) break;
      moves.push({ from: from, to: to, kg: round1(amount) });
      cur[from] -= amount;
      cur[to] += amount;
    }
    return moves;
  }

  /** 물의 무게를 목표 목록에 맞게 아주 조금 조정(반올림 오차 보정) */
  function fixTargetSum(target, total, maxPerBag) {
    var diff = round2(total - sum(target));
    if (Math.abs(diff) < 0.01) return target;
    if (diff > 0) {
      for (var i = 0; i < target.length && diff > 0.01; i++) {
        var room = maxPerBag - target[i];
        if (room > 0.01) {
          var add = Math.min(room, diff);
          target[i] = round2(target[i] + add);
          diff = round2(diff - add);
        }
      }
    } else {
      var need = -diff;
      for (var k = target.length - 1; k >= 0 && need > 0.01; k--) {
        var take = Math.min(target[k], need);
        if (take > 0.01) {
          target[k] = round2(target[k] - take);
          need = round2(need - take);
        }
      }
    }
    return target;
  }

  /** weight 모드 최적 배분 */
  function optimizeWeight(n, freeKg, bags, perKg) {
    var B = bags.length;
    var total = sum(bags);
    var cap = MAX_BAG_KG;
    var out = {
      mode: 'weight', infeasible: false, excessKg: 0, fee: 0,
      target: bags.slice(), moves: [], perBagFreeCap: Math.min(cap, freeKg)
    };

    /* 현재 배치(가방 순서대로 1인에 하나씩) */
    var loads = zeros(n);
    for (var i = 0; i < B; i++) loads[i % n] += bags[i];
    var baseExcess = 0;
    var baseFee = 0;
    for (var p = 0; p < n; p++) {
      var over = Math.max(0, loads[p] - freeKg);
      baseExcess += over;
      if (over > 0) baseFee += ceilKg(over) * perKg;
    }

    if (total > B * cap + 1e-9) {
      out.infeasible = true;
      out.reason = '전체 ' + formatKg(total) + '은 가방 ' + B + '개(1개 최대 ' + cap + 'kg)에 담을 수 없습니다. 가방을 더 챙기거나 짐을 줄이세요.';
      return { baseline: { fee: baseFee, excessKg: baseExcess, loads: loads }, optimized: out };
    }

    var perBagFreeCap = Math.min(cap, freeKg);
    var freeUsable = freeKg <= 0 ? 0 : Math.min(n * freeKg, B * perBagFreeCap);
    var optExcess = Math.max(0, total - freeUsable);
    var target = zeros(B);
    var remaining = total;
    for (var a = 0; a < B && remaining > 1e-9; a++) {
      var take = Math.min(remaining, perBagFreeCap);
      target[a] = round2(take);
      remaining = round2(remaining - take);
    }
    for (var b = 0; b < B && remaining > 1e-9; b++) {
      var add = Math.min(remaining, cap - target[b]);
      target[b] = round2(target[b] + add);
      remaining = round2(remaining - add);
    }
    if (remaining > 0.01) {
      out.infeasible = true;
      out.reason = '전체 ' + formatKg(total) + '을 가방 ' + B + '개(1개 최대 ' + cap + 'kg)에 담을 수 없습니다. 가방을 더 챙기거나 짐을 줄이세요.';
      return { baseline: { fee: baseFee, excessKg: baseExcess, loads: loads }, optimized: out };
    }
    target = fixTargetSum(target, total, cap);

    out.target = target;
    out.moves = diffMoves(bags, target);
    out.excessKg = optExcess;
    out.fee = ceilKg(optExcess) * perKg;
    return { baseline: { fee: baseFee, excessKg: baseExcess, loads: loads }, optimized: out };
  }

  /** piece 모드 무게 초과 구간 최소 비용 DP — 반환 { cost, extraByBag } */
  function minWeightFeePiece(excessKg, bagCount, freeKgPerPiece, bands) {
    if (excessKg <= 1e-9) return { cost: 0, extraByBag: zeros(bagCount) };
    var units = Math.ceil(round2(excessKg) * 2 - 1e-9); /* 0.5kg 단위 */
    var INF = Infinity;
    var layers = [{ dp: new Array(units + 1).fill(INF), parent: new Array(units + 1).fill(null) }];
    layers[0].dp[0] = 0;
    for (var b = 0; b < bagCount; b++) {
      var prevDp = layers[b].dp;
      var nextDp = new Array(units + 1).fill(INF);
      var par = new Array(units + 1).fill(null);
      for (var k = 0; k <= units; k++) {
        if (prevDp[k] === INF) continue;
        if (prevDp[k] <= nextDp[k]) {
          nextDp[k] = prevDp[k];
          par[k] = { prevK: k, band: -1 };
        }
        for (var bi = 0; bi < bands.length; bi++) {
          var capU = Math.round((bands[bi].max - freeKgPerPiece) * 2);
          if (capU <= 0) continue;
          var nk = Math.min(units, k + capU);
          var cost = prevDp[k] + bands[bi].fee;
          if (cost < nextDp[nk]) {
            nextDp[nk] = cost;
            par[nk] = { prevK: k, band: bi };
          }
        }
      }
      layers.push({ dp: nextDp, parent: par });
    }
    var best = layers[bagCount].dp[units];
    if (!isFinite(best)) return { cost: null, extraByBag: null };
    var extraUnits = zeros(bagCount);
    var curK = units;
    for (var b2 = bagCount; b2 >= 1; b2--) {
      var node = layers[b2].parent[curK];
      if (!node) break;
      if (node.band >= 0) extraUnits[b2 - 1] = curK - node.prevK;
      curK = node.prevK;
    }
    return { cost: best, extraByBag: extraUnits.map(function (u) { return u / 2; }) };
  }

  /** piece 모드 최적 배분 */
  function optimizePiece(n, freePieces, freeKgPerPiece, bags, route) {
    var B = bags.length;
    var total = sum(bags);
    var bands = route.bands || [];
    var maxBand = bands.length ? bands[bands.length - 1].max : freeKgPerPiece;
    var freePiecesTotal = n * freePieces;
    var extraPieces = Math.max(0, B - freePiecesTotal);
    var extraFee = extraPieces > 0 ? (route.extraPiece + (extraPieces - 1) * route.extraPieceNext) : 0;

    function weightFeeOf(w) {
      if (w <= freeKgPerPiece + 1e-9) return 0;
      for (var i = 0; i < bands.length; i++) {
        if (w <= bands[i].max + 1e-9) return bands[i].fee;
      }
      return null; /* 32kg 초과 — 부칠 수 없음 */
    }

    var baseWeightFee = 0;
    var overCap = [];
    for (var i = 0; i < B; i++) {
      var f = weightFeeOf(bags[i]);
      if (f === null) overCap.push(i);
      else baseWeightFee += f;
    }
    var baseline = {
      fee: extraFee + baseWeightFee,
      excessKg: Math.max(0, total - B * freeKgPerPiece),
      extraPieces: extraPieces, extraFee: extraFee, weightFee: baseWeightFee,
      overCap: overCap
    };

    var out = {
      mode: 'piece', infeasible: false, excessKg: 0, fee: 0,
      extraPieces: extraPieces, extraFee: extraFee, weightFee: 0,
      target: bags.slice(), moves: [], freeKgPerPiece: freeKgPerPiece
    };

    if (total > B * maxBand + 1e-9) {
      out.infeasible = true;
      out.reason = '전체 ' + formatKg(total) + '은 가방 ' + B + '개(가방당 최대 ' + maxBand + 'kg)에 담을 수 없습니다. 가방을 더 챙기거나 짐을 줄이세요.';
      return { baseline: baseline, optimized: out };
    }

    var excessKg = Math.max(0, total - B * freeKgPerPiece);
    var dp = minWeightFeePiece(excessKg, B, freeKgPerPiece, bands);
    if (dp.cost === null) {
      out.infeasible = true;
      out.reason = '가방당 최대 ' + maxBand + 'kg 안에서 ' + formatKg(total) + '을 나눠 담을 수 없습니다. 가방을 더 챙기거나 짐을 줄이세요.';
      return { baseline: baseline, optimized: out };
    }

    /* 목표 무게: 가방마다 freeKgPerPiece 까지 채우고, 남은 초과분을 DP 배분대로 얹음 */
    var target = zeros(B);
    var remaining = total;
    for (var a = 0; a < B && remaining > 1e-9; a++) {
      var take = Math.min(remaining, freeKgPerPiece);
      target[a] = round2(take);
      remaining = round2(remaining - take);
    }
    for (var b = 0; b < B && remaining > 1e-9; b++) {
      var capExtra = (dp.extraByBag[b] || 0);
      if (capExtra <= 0) continue;
      var add = Math.min(remaining, capExtra);
      target[b] = round2(target[b] + add);
      remaining = round2(remaining - add);
    }
    if (remaining > 0.01) {
      /* 반올림으로 남은 분량은 가장 마지막 가방의 한도 안에서 메움 */
      target = fixTargetSum(target, total, maxBand);
      if (Math.abs(sum(target) - total) > 0.01) {
        out.infeasible = true;
        out.reason = '가방당 최대 ' + maxBand + 'kg 안에서 ' + formatKg(total) + '을 나눠 담을 수 없습니다. 가방을 더 챙기거나 짐을 줄이세요.';
        return { baseline: baseline, optimized: out };
      }
    }

    out.target = target;
    out.moves = diffMoves(bags, target);
    out.excessKg = excessKg;
    out.weightFee = dp.cost;
    out.fee = extraFee + dp.cost;
    return { baseline: baseline, optimized: out };
  }

  /* --------------------------------------------------------------- 계산 */
  function evaluate(input) {
    var src = input || {};
    var airlineId = src.airlineId || DEFAULTS.airlineId;
    var regionId = src.regionId || DEFAULTS.regionId;
    var airline = findAirline(airlineId);
    var region = findRegion(regionId);
    if (!airline) return { valid: false, reason: '항공사를 선택해 주세요.' };
    if (!region) return { valid: false, reason: '노선을 선택해 주세요.' };
    var route = airline.routes[regionId];
    if (!route) {
      return {
        valid: false,
        reason: airline.name + '은(는) "' + region.label + '" 노선의 초과 수하물 기준을 이 계산기에 담고 있지 않습니다. 항공사 공식 수하물 조회 화면에서 확인하세요.'
      };
    }

    var n = Math.round(nonNegative(src.passengers));
    if (n < 1) n = 1;
    if (n > 9) n = 9;

    var rawBags = Array.isArray(src.bags) ? src.bags : [];
    var bags = [];
    for (var i = 0; i < rawBags.length && bags.length < MAX_BAGS; i++) {
      var w = round1(nonNegative(rawBags[i]));
      if (w > 0.05) bags.push(w);
    }
    if (!bags.length) {
      return { valid: false, reason: '부칠 가방의 무게를 1개 이상 넣어 주세요.' };
    }

    var mode = route.mode;
    var freeKg = (src.freeKg === undefined || src.freeKg === null || src.freeKg === '')
      ? route.freeKg : Math.max(0, round1(toNumber(src.freeKg)));
    var freePieces = mode === 'piece'
      ? ((src.freePieces === undefined || src.freePieces === null || src.freePieces === '')
        ? route.freePieces : Math.max(0, Math.round(toNumber(src.freePieces))))
      : 0;

    var total = round2(sum(bags));
    var maxBag = Math.max.apply(null, bags);
    var result;

    if (mode === 'weight') {
      result = optimizeWeight(n, freeKg, bags, route.perKg);
    } else {
      result = optimizePiece(n, freePieces, freeKg, bags, route);
    }

    var baseline = result.baseline;
    var optimized = result.optimized;
    var saving = optimized.infeasible ? 0 : Math.max(0, baseline.fee - optimized.fee);

    /* ---- 배지·헤드라인 ---- */
    var badge = { text: '추가 요금', tone: 'warn' };
    var headline = '';
    if (optimized.infeasible) {
      badge = { text: '짐 나누기 필요', tone: 'warn' };
      headline = optimized.reason;
    } else if (optimized.fee === 0) {
      badge = { text: '추가 요금 0원 가능', tone: 'ok' };
      if (saving > 0) {
        headline = '가방 사이 무게를 옮기면 추가 요금 0원 — 지금대로면 ' + formatWon(baseline.fee) + '입니다';
      } else if (baseline.overCap && baseline.overCap.length) {
        headline = '무게를 다시 나누면 무료 한도 안에서 0원으로 부칠 수 있습니다';
      } else {
        headline = '지금 무게 그대로도 무료 위탁 허용량 안입니다 — 추가 요금 0원';
      }
    } else if (saving > 0) {
      badge = { text: '재분배로 ' + formatWon(saving) + ' 절감', tone: 'mid' };
      headline = '무게를 나누면 추가 요금 ' + formatWon(baseline.fee) + ' → ' + formatWon(optimized.fee);
    } else {
      badge = { text: '추가 요금 ' + formatWon(optimized.fee), tone: 'warn' };
      if (mode === 'weight') {
        headline = '무료 허용량을 초과한 ' + formatKg(optimized.excessKg) + '만큼 ' + formatWon(optimized.fee) + '이 붙습니다';
      } else {
        headline = (optimized.extraPieces > 0 ? '추가 가방 ' + optimized.extraPieces + '개 ' + formatWon(optimized.extraFee) : '') +
          (optimized.weightFee > 0 ? (optimized.extraPieces > 0 ? ' + ' : '') + '무게 초과 ' + formatWon(optimized.weightFee) : '') +
          ' — 추가 요금 ' + formatWon(optimized.fee);
      }
    }

    /* ---- 허용량 문구 ---- */
    var allowanceText;
    var allowanceNote;
    if (mode === 'weight') {
      allowanceText = '1인 ' + formatKg(freeKg) + ' × ' + n + '명 = ' + formatKg(freeKg * n);
      allowanceNote = freeKg <= 0
        ? '무료 위탁 수하물 0kg 운임 — 전체 무게가 초과 요금 대상입니다.'
        : '가방 순서대로 1인에 하나씩 부친다고 가정한 "지금대로"와, 가방 사이 무게를 옮긴 최소 배분을 비교합니다.';
    } else {
      allowanceText = '1인 ' + freePieces + '개 × ' + formatKg(freeKg) + ' × ' + n + '명 = ' + (freePieces * n) + '개';
      allowanceNote = '가방 ' + bags.length + '개 중 무료 ' + (freePieces * n) + '개, 추가 가방 ' + Math.max(0, bags.length - freePieces * n) + '개. 24kg부터 무게 구간 요금이 붙습니다.';
    }

    /* ---- 안내 문구 ---- */
    var flags = [];
    if (mode === 'piece' && baseline.overCap && baseline.overCap.length) {
      flags.push({ tone: 'warn', text: '가방 ' + baseline.overCap.map(function (idx) { return idx + 1; }).join(', ') + '번이 ' + MAX_BAG_KG + 'kg을 넘습니다. ' + MAX_BAG_KG + 'kg 초과 가방은 부칠 수 없으니 짐을 나눠야 합니다.' });
    }
    if (mode === 'weight' && maxBag > MAX_BAG_KG) {
      flags.push({ tone: 'warn', text: '가방 1개 최대 ' + MAX_BAG_KG + 'kg(대부분 항공사) 기준을 넘는 가방이 있습니다. 넘는 kg은 다른 가방으로 옮기세요.' });
    }
    if (mode === 'piece' && optimized.fee > 0 && optimized.extraPieces > 0) {
      flags.push({ tone: 'info', text: '추가 가방 요금은 첫 추가 ' + formatWon(route.extraPiece) + (route.extraPieceNext !== route.extraPiece ? ' · 그다음 ' + formatWon(route.extraPieceNext) : '') + '입니다. 가방 수를 줄일 수 있으면 개수 요금이 먼저 줄어듭니다.' });
    }
    if (saving > 0 && optimized.moves && optimized.moves.length) {
      flags.push({ tone: 'ok', text: '무게를 옮기면 초과 요금을 ' + formatWon(saving) + ' 줄일 수 있습니다. 단, 항공사 규정상 다른 승객의 무료 허용량을 합산할 수 없는 경우가 있으니 같은 예약·일행 안에서 나누세요.' });
    }
    flags.push({ tone: 'info', text: '참고 기준입니다. 항공사·운임 등급·노선·발권일·예약 시점·공항 현장 계산 방식에 따라 실제 요금이 달라질 수 있으니 결제 전 항공사 공식 수하물 조회 화면과 e-티켓에서 확인하세요. 1kg 미만 초과분은 1kg로 올림해 계산했습니다.' });

    var extraNotes = [];
    if (route.note) extraNotes.push(route.note);

    var subline = airline.name + ' ' + airline.code + ' · ' + region.label + ' · ' + n + '명 · 가방 ' + bags.length + '개(' +
      bags.map(formatKg).join(' + ') + ') · ' + allowanceText;

    return {
      valid: true,
      updated: UPDATED,
      airline: { id: airline.id, code: airline.code, name: airline.name, note: airline.note },
      region: { id: region.id, label: region.label },
      mode: mode,
      passengers: n,
      bags: bags,
      freeKg: freeKg,
      freePieces: freePieces,
      perKg: mode === 'weight' ? route.perKg : 0,
      extraPiece: mode === 'piece' ? route.extraPiece : 0,
      extraPieceNext: mode === 'piece' ? route.extraPieceNext : 0,
      totalKg: total,
      maxBagKg: maxBag,
      allowanceText: allowanceText,
      allowanceNote: allowanceNote,
      baseline: baseline,
      optimized: optimized,
      saving: saving,
      badge: badge,
      headline: headline,
      subline: subline,
      flags: flags,
      notes: extraNotes
    };
  }

  /* ------------------------------------------------------------ 요약 문구 */
  function summaryText(r) {
    if (!r || !r.valid) return '에어픽 초과 수하물 요금 계산 — 입력값을 확인해 주세요.';
    var lines = [];
    lines.push('[에어픽] 초과 수하물 요금 · 캐리어 분배 계산');
    lines.push(r.subline);
    lines.push('· 전체 ' + formatKg(r.totalKg) + ' · 무료 허용 ' + r.allowanceText);
    lines.push('· 지금 그대로: ' + formatWon(r.baseline.fee) + (r.baseline.excessKg > 0 ? ' (초과 ' + formatKg(r.baseline.excessKg) + ')' : ''));
    if (r.optimized.infeasible) {
      lines.push('· ' + r.optimized.reason);
    } else {
      lines.push('· 재분배 후 최소: ' + formatWon(r.optimized.fee) + (r.saving > 0 ? ' (절감 ' + formatWon(r.saving) + ')' : ''));
      if (r.optimized.moves && r.optimized.moves.length) {
        lines.push('· 이동 제안: ' + r.optimized.moves.map(function (mv) {
          return '가방 ' + (mv.from + 1) + ' → 가방 ' + (mv.to + 1) + ' ' + formatKg(mv.kg);
        }).join(', '));
      }
    }
    lines.push('· 결과 배분: ' + (r.optimized.target || r.bags).map(function (w, i) { return '가방 ' + (i + 1) + ' ' + formatKg(w); }).join(' · '));
    lines.push('기준일 ' + UPDATED + ' · 참고 기준(항공사 공식 확인 필요) · 에어픽');
    return lines.join('\n');
  }

  /* -------------------------------------------------------------- 결과 HTML */
  function bagListHtml(weights) {
    return weights.map(function (w, i) { return '<li><span>가방 ' + (i + 1) + '</span><strong>' + formatKg(w) + '</strong></li>'; }).join('');
  }

  function movesHtml(moves, bags) {
    if (!moves || !moves.length) return '';
    return '<ul class="bfc__moves">' + moves.map(function (mv) {
      return '<li><span class="bfc__move-from">가방 ' + (mv.from + 1) + ' (' + formatKg(bags[mv.from]) + ') → 가방 ' + (mv.to + 1) + ' (' + formatKg(bags[mv.to]) + ')</span>' +
        '<strong>' + formatKg(mv.kg) + ' 이동</strong></li>';
    }).join('') + '</ul>';
  }

  function resultHTML(r) {
    if (!r || !r.valid) {
      var reason = (r && r.reason) || '입력값을 확인해 주세요.';
      return '<div class="bfc__top bfc__top--empty">' +
        '<span class="bfc__badge bfc__badge--none">입력 확인</span>' +
        '<p class="bfc__headline">' + esc(reason) + '</p>' +
        '</div>';
    }

    var tone = r.badge.tone;
    var opt = r.optimized;
    var base = r.baseline;
    var target = opt.target || r.bags;
    var targetFeeText = opt.infeasible ? '계산 불가' : formatWon(opt.fee);
    var html = '<div class="bfc__top bfc__top--' + tone + '">' +
      '<span class="bfc__badge bfc__badge--' + tone + '">' + esc(r.badge.text) + '</span>' +
      '<p class="bfc__headline">' + esc(r.headline) + '</p>' +
      '<p class="bfc__desc">' + esc(r.subline) + '</p>' +
      '<ul class="bfc__numbers">' +
        '<li><span>전체 수하물</span><strong>' + formatKg(r.totalKg) + '</strong><em>' + r.bags.length + '개 · 가장 무거운 가방 ' + formatKg(r.maxBagKg) + '</em></li>' +
        '<li><span>무료 위탁 허용량</span><strong>' + esc(r.allowanceText) + '</strong><em>' + (r.mode === 'weight' ? '1인 ' + formatKg(r.freeKg) + ' 기준' : '가방 1개 ' + formatKg(r.freeKg) + ' 기준') + '</em></li>' +
        '<li class="' + (base.fee > 0 ? 'bfc__num--warn' : 'bfc__num--good') + '"><span>지금 그대로 예상 요금</span><strong>' + formatWon(base.fee) + '</strong><em>' + (base.excessKg > 0 ? '초과 ' + formatKg(base.excessKg) : (base.extraPieces > 0 ? '추가 가방 ' + base.extraPieces + '개' : '무료 한도 안')) + '</em></li>' +
        '<li class="' + (opt.infeasible ? 'bfc__num--warn' : (opt.fee === 0 ? 'bfc__num--good' : '')) + '"><span>재분배 후 최소 요금</span><strong>' + targetFeeText + '</strong><em>' + (opt.infeasible ? '짐 나누기 필요' : (r.saving > 0 ? '절감 ' + formatWon(r.saving) : '추가 절감 없음')) + '</em></li>' +
      '</ul>' +
      '<p class="bfc__sub">가방 무게 배분</p>' +
      '<ul class="bfc__compare">' +
        '<li class="bfc__compare-row"><div class="bfc__compare-col"><span>지금 가방 무게</span><ul class="bfc__bag-list">' + bagListHtml(r.bags) + '</ul></div>' +
        '<div class="bfc__compare-col bfc__compare-col--target"><span>재분배 목표</span><ul class="bfc__bag-list">' + bagListHtml(target) + '</ul></div></li>' +
      '</ul>';

    if (opt.infeasible) {
      html += '<p class="bfc__flag bfc__flag--warn">' + esc(opt.reason) + '</p>';
    } else {
      if (opt.moves && opt.moves.length) {
        html += '<p class="bfc__sub">어디로 옮기면 최소가 되나</p>' + movesHtml(opt.moves, r.bags);
      } else if (base.fee === 0) {
        html += '<p class="bfc__flag bfc__flag--ok">지금 배분 그대로도 추가 요금이 없습니다. 가방 순서만 바꿔도 달라지지 않습니다.</p>';
      } else {
        html += '<p class="bfc__flag bfc__flag--warn">가방 무게를 다시 나눠도 줄일 수 있는 요금이 없습니다. 짐을 덜어내거나 사전 구매·추가 가방을 비교하세요.</p>';
      }

      html += '<p class="bfc__sub">요금 breakdown</p>' +
        '<ul class="bfc__lines">';
      if (r.mode === 'weight') {
        html += '<li><span>지금 그대로 초과 무게</span><strong>' + formatKg(base.excessKg) + '</strong></li>' +
          '<li><span>초과 요금 = 올림 초과 kg × ' + formatWon(r.perKg) + '</span><strong>' + formatWon(base.fee) + '</strong></li>' +
          '<li><span>재분배 후 초과 무게</span><strong>' + formatKg(opt.excessKg) + '</strong></li>' +
          '<li><span>재분배 후 요금</span><strong>' + formatWon(opt.fee) + '</strong></li>';
      } else {
        html += '<li><span>추가 가방 ' + base.extraPieces + '개</span><strong>' + formatWon(base.extraFee) + '</strong></li>' +
          '<li><span>지금 그대로 무게 초과 구간</span><strong>' + formatWon(base.weightFee) + '</strong></li>' +
          '<li><span>지금 그대로 합계</span><strong>' + formatWon(base.fee) + '</strong></li>' +
          '<li><span>재분배 후 무게 초과 구간</span><strong>' + formatWon(opt.weightFee) + '</strong></li>' +
          '<li><span>재분배 후 합계</span><strong>' + formatWon(opt.fee) + '</strong></li>';
      }
      html += '</ul>';
    }

    html += '<ul class="bfc__flags">' +
      r.flags.map(function (f) { return '<li class="bfc__flag bfc__flag--' + esc(f.tone) + '">' + esc(f.text) + '</li>'; }).join('') +
      '</ul>' +
      '<p class="bfc__foot">기준일 ' + UPDATED + ' · ' + esc(r.airline.name + ' ' + r.region.label) + ' 참고 기준(항공사별 약관·노선·운임 등급에 따라 다름) · 참고용 계산입니다.</p>' +
      '</div>';
    return html;
  }

  /* ============================================================ 화면 연결 */
  var state = {
    airlineId: DEFAULTS.airlineId,
    regionId: DEFAULTS.regionId,
    passengers: DEFAULTS.passengers,
    bags: DEFAULTS.bags.slice(),
    freeKgOverride: null,
    freePiecesOverride: null
  };

  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function currentInput() {
    return {
      airlineId: state.airlineId,
      regionId: state.regionId,
      passengers: state.passengers,
      bags: state.bags.slice(),
      freeKg: state.freeKgOverride === null ? undefined : state.freeKgOverride,
      freePieces: state.freePiecesOverride === null ? undefined : state.freePiecesOverride
    };
  }

  function currentResult() { return evaluate(currentInput()); }

  function setStatus(message) {
    var st = el('bfc-copy-status');
    if (st) st.textContent = message || '';
  }

  function renderAirlineOptions() {
    var sel = el('bfc-airline');
    if (!sel) return;
    sel.innerHTML = AIRLINES.map(function (a) {
      return '<option value="' + esc(a.id) + '">' + esc(a.name) + ' (' + esc(a.code) + ')</option>';
    }).join('');
    sel.value = state.airlineId;
  }

  function renderRegionOptions() {
    var sel = el('bfc-region');
    if (!sel) return;
    sel.innerHTML = REGIONS.map(function (r) {
      return '<option value="' + esc(r.id) + '">' + esc(r.label) + '</option>';
    }).join('');
    sel.value = state.regionId;
  }

  function renderBags() {
    var box = el('bfc-bags');
    if (!box) return;
    box.innerHTML = state.bags.map(function (w, i) {
      return '<div class="bfc__bag">' +
        '<label class="bfc__bag-label" for="bfc-bag-' + i + '">가방 ' + (i + 1) + '</label>' +
        '<div class="field__inline bfc__bag-field">' +
          '<input id="bfc-bag-' + i + '" class="input" type="number" inputmode="decimal" min="0" max="45" step="0.5" value="' + esc(w) + '" data-bfc-bag="' + i + '" aria-label="가방 ' + (i + 1) + ' 무게 (kg)" />' +
          '<span class="field__unit">kg</span>' +
        '</div>' +
        (state.bags.length > 1
          ? '<button type="button" class="ghost bfc__bag-remove" data-bfc-bag-remove="' + i + '" aria-label="가방 ' + (i + 1) + ' 삭제">✕</button>'
          : '') +
        '</div>';
    }).join('');
  }

  function syncAllowance() {
    var allowance = defaultAllowance(state.airlineId, state.regionId);
    var freeKgInput = el('bfc-free-kg');
    var freeKgLabel = el('bfc-free-kg-label');
    var piecesField = el('bfc-free-pieces-field');
    var piecesInput = el('bfc-free-pieces');
    var hint = el('bfc-allowance-hint');
    var addBtn = el('bfc-bag-add');

    if (!allowance) {
      if (hint) hint.textContent = '이 항공사·노선 조합은 기준 데이터가 없습니다. 다른 노선을 골라 주세요.';
      if (piecesField) piecesField.hidden = true;
      if (addBtn) addBtn.hidden = true;
      return;
    }
    if (addBtn) addBtn.hidden = false;
    if (freeKgLabel) freeKgLabel.textContent = allowance.mode === 'piece' ? '가방 1개 무료 무게 (kg)' : '1인 무료 위탁 무게 (kg)';
    if (freeKgInput) {
      freeKgInput.value = String(state.freeKgOverride === null ? allowance.freeKg : state.freeKgOverride);
    }
    if (piecesField) piecesField.hidden = allowance.mode !== 'piece';
    if (piecesInput && allowance.mode === 'piece') {
      piecesInput.value = String(state.freePiecesOverride === null ? allowance.freePieces : state.freePiecesOverride);
    }
    if (hint) hint.textContent = allowance.note || '';
  }

  function update() {
    syncAllowance();
    var result = currentResult();
    var box = el('bfc-result');
    if (box) box.innerHTML = resultHTML(result);
    var presets = el('bfc-presets');
    if (presets) {
      var btns = presets.querySelectorAll('[data-bfc-preset]');
      for (var i = 0; i < btns.length; i++) {
        var id = btns[i].getAttribute('data-bfc-preset');
        var p = null;
        for (var k = 0; k < PRESETS.length; k++) if (PRESETS[k].id === id) p = PRESETS[k];
        var active = !!p && p.airlineId === state.airlineId && p.regionId === state.regionId &&
          p.passengers === state.passengers && p.bags.length === state.bags.length &&
          p.bags.every(function (w, idx) { return Number(w) === Number(state.bags[idx]); });
        btns[i].classList.toggle('is-active', active);
      }
    }
  }

  function resetAll() {
    state.airlineId = DEFAULTS.airlineId;
    state.regionId = DEFAULTS.regionId;
    state.passengers = DEFAULTS.passengers;
    state.bags = DEFAULTS.bags.slice();
    state.freeKgOverride = null;
    state.freePiecesOverride = null;
    renderAirlineOptions();
    renderRegionOptions();
    renderBags();
    var pax = el('bfc-passengers');
    if (pax) pax.value = String(state.passengers);
    setStatus('');
    update();
  }

  function applyPreset(p) {
    if (!p) return;
    state.airlineId = p.airlineId;
    state.regionId = p.regionId;
    state.passengers = p.passengers;
    state.bags = p.bags.slice();
    state.freeKgOverride = null;
    state.freePiecesOverride = null;
    renderAirlineOptions();
    renderRegionOptions();
    renderBags();
    var pax = el('bfc-passengers');
    if (pax) pax.value = String(state.passengers);
    setStatus('');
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
      g.AirPickShare.shareResult({ title: '에어픽 초과 수하물 요금 계산', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('bfc-form')) return;

    renderAirlineOptions();
    renderRegionOptions();
    renderBags();
    var pax = el('bfc-passengers');
    if (pax) pax.value = String(state.passengers);

    var airlineSel = el('bfc-airline');
    if (airlineSel) airlineSel.addEventListener('change', function () {
      state.airlineId = airlineSel.value;
      state.freeKgOverride = null;
      state.freePiecesOverride = null;
      setStatus(''); update();
    });
    var regionSel = el('bfc-region');
    if (regionSel) regionSel.addEventListener('change', function () {
      state.regionId = regionSel.value;
      state.freeKgOverride = null;
      state.freePiecesOverride = null;
      setStatus(''); update();
    });
    if (pax) pax.addEventListener('input', function () { state.passengers = pax.value; setStatus(''); update(); });

    var freeKgInput = el('bfc-free-kg');
    if (freeKgInput) freeKgInput.addEventListener('input', function () {
      state.freeKgOverride = freeKgInput.value === '' ? null : freeKgInput.value;
      setStatus(''); update();
    });
    var piecesInput = el('bfc-free-pieces');
    if (piecesInput) piecesInput.addEventListener('input', function () {
      state.freePiecesOverride = piecesInput.value === '' ? null : piecesInput.value;
      setStatus(''); update();
    });

    var bagsBox = el('bfc-bags');
    if (bagsBox) {
      bagsBox.addEventListener('input', function (event) {
        var t = event.target;
        if (!t || !t.getAttribute) return;
        var idx = t.getAttribute('data-bfc-bag');
        if (idx === null) return;
        state.bags[Number(idx)] = t.value;
        setStatus(''); update();
      });
      bagsBox.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== bagsBox && !(t.getAttribute && t.getAttribute('data-bfc-bag-remove'))) t = t.parentNode;
        if (!t || t === bagsBox || !t.getAttribute) return;
        if (state.bags.length <= 1) return;
        state.bags.splice(Number(t.getAttribute('data-bfc-bag-remove')), 1);
        renderBags();
        setStatus(''); update();
      });
    }
    var addBtn = el('bfc-bag-add');
    if (addBtn) addBtn.addEventListener('click', function () {
      if (state.bags.length >= MAX_BAGS) { setStatus('가방은 최대 ' + MAX_BAGS + '개까지 넣을 수 있습니다.'); return; }
      state.bags.push(0);
      renderBags();
      setStatus(''); update();
    });

    var presets = el('bfc-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-bfc-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var id = t.getAttribute('data-bfc-preset');
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) applyPreset(PRESETS[i]);
      });
    }

    var form = el('bfc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('bfc-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('bfc-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('bfc-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    update();
  }

  var api = {
    UPDATED: UPDATED,
    MAX_BAG_KG: MAX_BAG_KG,
    MAX_BAGS: MAX_BAGS,
    REGIONS: REGIONS,
    AIRLINES: AIRLINES,
    PRESETS: PRESETS,
    DEFAULTS: DEFAULTS,
    findAirline: findAirline,
    findRegion: findRegion,
    routeOf: routeOf,
    defaultAllowance: defaultAllowance,
    diffMoves: diffMoves,
    minWeightFeePiece: minWeightFeePiece,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML,
    formatWon: formatWon,
    formatKg: formatKg
  };
  g.BaggageFeeCalc = api;
  g.BaggageFeeCalcUI = {
    init: init,
    render: update,
    state: state,
    currentInput: currentInput,
    currentResult: currentResult,
    copySummary: copySummary,
    shareSummary: shareSummary,
    resetAll: resetAll,
    applyPreset: applyPreset
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
