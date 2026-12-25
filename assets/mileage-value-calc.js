/* =========================================================================
   에어픽(AirPick) · 항공 마일리지 가치 계산기 & 소멸 예정 마일리지 활용
   -------------------------------------------------------------------------
   · 순수 계산 로직(MileageValueCalc)과 화면 연결(MileageValueCalcUI)을 나눕니다.
     계산은 tests/mileage-value-calc.test.js 에서 검증합니다.
   · 2026-12-17 통합 대한항공 출범 이후 기준입니다.
       - 새로 쌓는 마일리지는 대한항공 스카이패스(SKYPASS)로 일괄 적립
       - 기존 아시아나 마일리지는 10년간 별도 운영(대한항공 운항편 일반석·프레스티지석만,
         기존 아시아나 공제표 적용). 원할 때 전환(탑승 1:1 · 제휴 0.82, 전액·비가역)
   · 스카이패스 보너스 항공권 공제표(한국 출발, 편도 1인, 평수기 / 성수기)
       국내선               일반 5,000 / 7,500        프레스티지 6,000 / 9,000      일등석 없음
       일본·중국·동북아     일반 15,000 / 22,500      프레스티지 22,500 / 32,500    일등석 32,500 / 47,500
       동남아·괌            일반 20,000 / 30,000      프레스티지 35,000 / 52,500    일등석 45,000 / 67,500
       서남아·타슈켄트      일반 25,000 / 37,500      프레스티지 45,000 / 67,500    일등석 57,500 / 87,500
       미주·유럽·중동·대양주 일반 35,000 / 52,500      프레스티지 62,500 / 92,500    일등석 80,000 / 120,000
       (동남아·괌에는 싱가포르 노선 한정 프리미엄석 30,000 / 45,000이 따로 있음 — 이 계산기에는 없음)
   · 아시아나 마일리지 공제표(대한항공 운항편, 편도, 평수기 / 성수기)
       국내선               일반 5,000 / 7,500        프레스티지 6,000 / 9,000
       일본·중국·동북아     일반 15,000 / 22,500      프레스티지 22,500 / 33,750
       동남아·괌            일반 20,000 / 30,000      프레스티지 30,000 / 45,000
       서남아               일반 25,000 / 37,500      프레스티지 37,500 / 56,250
       유럽·북미·대양주     일반 35,000 / 52,500      프레스티지 62,500 / 93,750
       중동                 일반 35,000 / 52,500      프레스티지 62,500 / 92,500
       (일등석 없음. 아시아나 마일리지로는 스카이팀·제휴 항공사 보너스 불가)
   · 마일리지 가치 = (같은 일정 유상 항공권 가격 − 마일리지 발권 시 내는 세금·유류할증료)
                      ÷ 사용 마일리지  (원/마일)
       "1마일 15원"은 항공사·정부가 고시한 공식 값이 아니라 업계에서 통용되는
       비공식 참고 수준입니다(8원 미만 ~ 40원 이상까지 편차).
   · 세금·유류할증료 기본값 = 대한항공 2027년 1월 발권분 유류할증료(편도, 구간별) +
     인천공항 출국 기준 공항이용료 17,000원·출국납부금 7,000원(합 24,000원)/편도.
     국내선은 유류할증료 20,900원 + 공항이용료 참고값 5,000원/편도.
     실제 금액은 노선·환율·발권 시점·좌석에 따라 달라지므로 입력값을 직접 고칠 수 있습니다.
   · 유효기간: 스카이패스는 2008-07-01 이후 적립분에 대해 탑승일(제휴 적립은 적립일) 기준
     10년이 되는 해 12월 31일 소멸(한국 시각). 아시아나는 탑승·적립 시 회원 등급에 따라
     10년 또는 12년째 해 12월 31일 소멸하며 통합 후에도 연장되지 않습니다.
   · 기준일 2026-12-22. 참고용이며 실제 공제 마일·세금·좌석은 예약 화면에서 확인하세요.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-22';
  var TODAY_DEFAULT = '2026-12-22';

  var RULES = {
    validityYears: 10,
    expiryRule: '스카이패스: 탑승일·적립일 기준 10년이 되는 해 12월 31일 소멸(한국 시각) · 2008-06-30까지 적립분은 유효기간 없음 · 아시아나: 등급에 따라 10년(다이아몬드·플래티넘 12년)째 해 12월 31일 소멸',
    benchmarkWonPerMile: 15,
    grade: { veryLow: 8, low: 12, mid: 15, high: 20 },
    asianaConvert: { flight: 1, partner: 0.82 },
    awardTaxMinUsd: { dom: 15, intl: 30 },
    airportFeePerLeg: { dom: 5000, intl: 24000 },
    cashAndMiles: { minMiles: 100, unitMiles: 10, maxFarePct: 40, currencies: 'KRW·USD·JPY·CNY', allKeFlights: true },
    minAwardMiles: 5000
  };

  var PROGRAMS = [
    {
      id: 'skypass',
      label: '대한항공 스카이패스',
      hint: '한국 출발 편도 1인 기준 · 일반석·프레스티지석·일등석 · 평수기/성수기(약 1.5배)'
    },
    {
      id: 'asiana',
      label: '아시아나 마일리지',
      hint: '통합 후 10년간 별도 운영 · 대한항공 운항편 일반석·프레스티지석만(기존 아시아나 공제표) · 일등석·제휴 항공사 불가'
    }
  ];

  var CABINS = [
    { id: 'eco', label: '일반석' },
    { id: 'pre', label: '프레스티지석' },
    { id: 'first', label: '일등석' }
  ];

  var SEASONS = [
    { id: 'off', label: '평수기' },
    { id: 'peak', label: '성수기' }
  ];

  var TRIPS = [
    { id: 'one', label: '편도' },
    { id: 'round', label: '왕복' }
  ];

  /* 한국 출발 · 편도 1인 · [평수기, 성수기] 마일 */
  var REGIONS = [
    {
      id: 'dom', label: '국내선 (김포–제주·부산 등)', short: '국내선',
      fuel: 20900, feePerLeg: 5000,
      fuelNote: '2027년 1월 발권분 대한항공 국내선 유류할증료 20,900원(편도)',
      skypass: { eco: [5000, 7500], pre: [6000, 9000], first: null },
      asiana: { eco: [5000, 7500], pre: [6000, 9000] }
    },
    {
      id: 'ne', label: '일본·중국·동북아 (도쿄·오사카·타이베이·홍콩)', short: '일본·중국·동북아',
      fuel: 46600, feePerLeg: 24000,
      fuelNote: '도쿄·오사카 기준 2027년 1월 46,600원(편도) · 후쿠오카 등 499마일 이하 34,600원 · 홍콩·울란바타르 65,300원',
      skypass: { eco: [15000, 22500], pre: [22500, 32500], first: [32500, 47500] },
      asiana: { eco: [15000, 22500], pre: [22500, 33750] }
    },
    {
      id: 'sea', label: '동남아·괌 (방콕·싱가포르·다낭·발리·괌)', short: '동남아·괌',
      fuel: 102500, feePerLeg: 24000,
      fuelNote: '방콕·싱가포르·괌 기준 2027년 1월 102,500원(편도) · 다낭·하노이 81,200원 · 발리 103,800원',
      skypass: { eco: [20000, 30000], pre: [35000, 52500], first: [45000, 67500] },
      asiana: { eco: [20000, 30000], pre: [30000, 45000] }
    },
    {
      id: 'sw', label: '서남아·타슈켄트 (델리·카트만두·타슈켄트)', short: '서남아·타슈켄트',
      fuel: 171700, feePerLeg: 24000,
      fuelNote: '4,000~4,999마일 구간 기준 2027년 1월 171,700원(편도)',
      skypass: { eco: [25000, 37500], pre: [45000, 67500], first: [57500, 87500] },
      asiana: { eco: [25000, 37500], pre: [37500, 56250] }
    },
    {
      id: 'long', label: '미주·유럽·중동·대양주 (LA·뉴욕·파리·런던·시드니)', short: '미주·유럽·대양주',
      fuel: 232900, feePerLeg: 24000,
      fuelNote: 'LA·런던·파리·시드니 기준 2027년 1월 232,900원(편도) · 뉴욕 등 6,500마일 이상 256,900원 · 두바이 171,700원',
      skypass: { eco: [35000, 52500], pre: [62500, 92500], first: [80000, 120000] },
      asiana: { eco: [35000, 52500], pre: [62500, 93750] }
    }
  ];

  var DEFAULTS = {
    program: 'skypass',
    region: 'sea',
    cabin: 'eco',
    season: 'off',
    trip: 'round',
    cashFare: 800000,
    taxes: '',
    balance: 42000,
    expiring: 8000,
    expiryDate: '',
    asianaMiles: 0,
    asianaType: 'partner'
  };

  var PRESETS = [
    { id: 'japan-eco', label: '일본 왕복 일반석 · 42만원', program: 'skypass', region: 'ne', cabin: 'eco', season: 'off', trip: 'round', cashFare: 420000 },
    { id: 'sea-eco-peak', label: '동남아 성수기 왕복 · 90만원', program: 'skypass', region: 'sea', cabin: 'eco', season: 'peak', trip: 'round', cashFare: 900000 },
    { id: 'long-eco', label: '미주·유럽 왕복 일반석 · 180만원', program: 'skypass', region: 'long', cabin: 'eco', season: 'off', trip: 'round', cashFare: 1800000 },
    { id: 'long-pre', label: '미주·유럽 왕복 프레스티지 · 480만원', program: 'skypass', region: 'long', cabin: 'pre', season: 'off', trip: 'round', cashFare: 4800000 },
    { id: 'asiana-sea-pre', label: '아시아나 마일리지 동남아 프레스티지 · 160만원', program: 'asiana', region: 'sea', cabin: 'pre', season: 'off', trip: 'round', cashFare: 1600000 }
  ];

  /* ------------------------------------------------------------- 기본 도구 */
  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원마일]/g, '');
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

  function groupDigits(text) {
    return String(text).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatNumber(n) {
    var v = Number(n) || 0;
    var neg = v < 0;
    var abs = Math.abs(v);
    var rounded = Math.round(abs * 10) / 10;
    var fixed = (Math.abs(rounded - Math.round(rounded)) < 0.05) ? String(Math.round(rounded)) : rounded.toFixed(1);
    return (neg ? '-' : '') + groupDigits(fixed);
  }

  function formatKrw(n) {
    return groupDigits(Math.round(Number(n) || 0)) + '원';
  }

  function formatMiles(n) {
    return groupDigits(Math.round(Number(n) || 0)) + '마일';
  }

  function esc(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function findProgram(id) {
    for (var i = 0; i < PROGRAMS.length; i++) if (PROGRAMS[i].id === id) return PROGRAMS[i];
    return null;
  }

  function findRegion(id) {
    for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === id) return REGIONS[i];
    return null;
  }

  function findCabin(id) {
    for (var i = 0; i < CABINS.length; i++) if (CABINS[i].id === id) return CABINS[i];
    return null;
  }

  function findSeason(id) {
    for (var i = 0; i < SEASONS.length; i++) if (SEASONS[i].id === id) return SEASONS[i];
    return null;
  }

  function findTrip(id) {
    for (var i = 0; i < TRIPS.length; i++) if (TRIPS[i].id === id) return TRIPS[i];
    return null;
  }

  function cabinLabel(programId, cabinId) {
    if (programId === 'asiana' && cabinId === 'pre') return '프레스티지석(구 아시아나 비즈니스)';
    var c = findCabin(cabinId);
    return c ? c.label : cabinId;
  }

  function cabinAvailable(programId, cabinId) {
    for (var i = 0; i < REGIONS.length; i++) {
      var table = REGIONS[i][programId === 'asiana' ? 'asiana' : 'skypass'];
      if (table && table[cabinId]) return true;
    }
    return false;
  }

  function chartMiles(programId, region, cabinId, seasonIdx) {
    var table = region[programId === 'asiana' ? 'asiana' : 'skypass'];
    var row = table ? table[cabinId] : null;
    if (!row) return 0;
    return row[seasonIdx === 1 ? 1 : 0];
  }

  function autoTaxes(region, legs) {
    var fee = region.id === 'dom' ? (region.feePerLeg || RULES.airportFeePerLeg.dom) : (region.feePerLeg || RULES.airportFeePerLeg.intl);
    return (region.fuel + fee) * (legs === 2 ? 2 : 1);
  }

  function gradeOf(wonPerMile) {
    var b = RULES.grade;
    if (!(wonPerMile > 0)) {
      return { id: 'none', label: '계산 불가', tone: 'warn', note: '부대비용이 유상 항공권 가격보다 큽니다. 이 노선은 현금 발권이 낫습니다.' };
    }
    if (wonPerMile >= b.high) {
      return { id: 'top', label: '매우 좋음', tone: 'ok', note: '장거리 상위 좌석·성수기처럼 현금가가 높을 때 나오는 가치입니다. 보너스 좌석이 있으면 적극적으로 쓰기 좋습니다.' };
    }
    if (wonPerMile >= b.mid) {
      return { id: 'good', label: '좋음', tone: 'ok', note: '업계 비공식 참고치(1마일 15원) 이상입니다. 쓸 만한 가치가 있습니다.' };
    }
    if (wonPerMile >= b.low) {
      return { id: 'mid', label: '보통', tone: 'mid', note: '업계 비공식 참고치(1마일 15원)보다 낮습니다. 일정에 여유가 있으면 다른 노선·좌석을 비교해 보세요.' };
    }
    if (wonPerMile >= b.veryLow) {
      return { id: 'low', label: '낮음', tone: 'warn', note: '단거리 일반석·유류할증료가 큰 시기에는 현금 특가가 더 쌀 수 있습니다.' };
    }
    return { id: 'verylow', label: '매우 낮음', tone: 'warn', note: '현금 항공권이 저렴하거나 부대비용이 커서 마일리지 발권 이점이 거의 없습니다. 다른 사용처가 낫습니다.' };
  }

  /* ---------------------------------------------------------- 날짜 도우미 */
  function parseDate(text) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || '').trim());
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var t = Date.UTC(y, mo - 1, d);
    var dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return t;
  }

  function diffDays(fromText, toText) {
    var a = parseDate(fromText), b = parseDate(toText);
    if (a === null || b === null) return null;
    return Math.round((b - a) / 86400000);
  }

  function todayKst() {
    try {
      var now = new Date();
      var kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
      return kst.toISOString().slice(0, 10);
    } catch (e) {
      return TODAY_DEFAULT;
    }
  }

  /* ------------------------------------------------------- 보유 마일 활용 */
  function awardLabel(programId, region, cabinId, seasonIdx, legs) {
    return region.short + ' ' + (legs === 2 ? '왕복' : '편도') + ' ' + cabinLabel(programId, cabinId).replace('(구 아시아나 비즈니스)', '') +
      ' (' + (seasonIdx === 1 ? '성수기' : '평수기') + ')';
  }

  function reachableAwards(programId, balance) {
    var list = [];
    var prog = programId === 'asiana' ? 'asiana' : 'skypass';
    for (var r = 0; r < REGIONS.length; r++) {
      var region = REGIONS[r];
      for (var c = 0; c < CABINS.length; c++) {
        var cabin = CABINS[c];
        if (!region[prog][cabin.id]) continue;
        for (var s = 0; s < 2; s++) {
          for (var legIdx = 0; legIdx < 2; legIdx++) {
            var legs = legIdx === 0 ? 1 : 2;
            var miles = chartMiles(prog, region, cabin.id, s) * legs;
            if (!miles) continue;
            var key = region.id + '|' + cabin.id + '|' + s + '|' + legs;
            list.push({
              key: key, regionId: region.id, cabinId: cabin.id, seasonIdx: s, legs: legs, miles: miles,
              cabinRank: cabin.id === 'first' ? 3 : (cabin.id === 'pre' ? 2 : 1),
              label: awardLabel(prog, region, cabin.id, s, legs)
            });
          }
        }
      }
    }
    list.sort(function (a, b) {
      if (a.legs !== b.legs) return b.legs - a.legs;
      if (b.miles !== a.miles) return b.miles - a.miles;
      if (b.cabinRank !== a.cabinRank) return b.cabinRank - a.cabinRank;
      return a.key < b.key ? -1 : 1;
    });
    var reachable = [], seen = {};
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (it.miles > balance) continue;
      var dedupe = it.regionId + '|' + it.cabinId + '|' + it.legs;
      if (seen[dedupe]) continue;
      seen[dedupe] = true;
      reachable.push({ label: it.label, miles: it.miles, left: balance - it.miles });
      if (reachable.length >= 6) break;
    }
    /* 다음 목표: 보유보다 많은 가장 저렴한 편도·왕복 옵션 */
    var next = null;
    for (var j = list.length - 1; j >= 0; j--) {
      var cand = list[j];
      if (cand.miles > balance) {
        if (!next || cand.miles < next.miles) next = { label: cand.label, miles: cand.miles, need: cand.miles - balance };
      }
    }
    return { reachable: reachable, next: next };
  }

  function usageAdvice(o) {
    var advice = [];
    var balance = o.balance;
    var expiring = o.expiring;
    var days = o.daysLeft;
    var programId = o.program;

    if (expiring > 0) {
      if (days !== null && days !== undefined && days < 0) {
        advice.push({ tone: 'warn', text: '소멸 예정일이 이미 지났습니다. 발권·사용 내역과 소멸 처리 결과를 대한항공 마이페이지 > 보유 마일리지에서 확인하세요.' });
      } else if (days !== null && days !== undefined && days <= 60) {
        advice.push({ tone: 'warn', text: '소멸까지 ' + days + '일 남았습니다. 대한항공은 유효기간이 짧게 남은 마일리지부터 자동으로 차감하므로, 예약·발권을 서둘러야 이 마일리지부터 쓸 수 있습니다.' });
      } else {
        advice.push({ tone: 'info', text: '소멸 예정 ' + formatMiles(expiring) + '은 보너스 항공권 발권 시 유효기간이 짧은 마일리지부터 자동으로 빠집니다. ' + (days !== null && days !== undefined ? '소멸까지 ' + days + '일 남았습니다.' : '소멸 예정일을 넣으면 남은 일수(D-day)를 함께 보여 줍니다.') });
      }
    }

    if (balance <= 0) {
      advice.push({ tone: 'info', text: '보유 마일리지를 입력하면 지금 바로 받을 수 있는 보너스 항공권과 다음 목표까지 필요한 마일리지를 함께 계산합니다.' });
      return advice;
    }

    if (balance < RULES.minAwardMiles) {
      advice.push({ tone: 'warn', text: formatMiles(balance) + '은 보너스 항공권 최소 공제(국내선 편도 평수기 5,000마일)보다 적습니다. 캐시 앤 마일즈(최소 100마일·운임 최대 40%·10마일 단위, 전 여정 KE 편명)나 마일리지몰·기내면세점·쇼핑에 쓰는 방법이 있습니다.' });
      return advice;
    }

    if (expiring > 0) {
      if (expiring < RULES.minAwardMiles) {
        advice.push({ tone: 'info', text: '소멸 예정 금액이 ' + formatMiles(expiring) + '뿐이면 단독으로는 보너스 항공권을 만들 수 없으니, 같은 계정의 다른 마일리지와 합쳐 쓰거나 캐시 앤 마일즈로 현금 부담을 줄이는 편이 낫습니다.' });
      } else if (expiring >= 10000) {
        advice.push({ tone: 'ok', text: '소멸 예정 ' + formatMiles(expiring) + '만으로 국내선 왕복(평수기 10,000마일)이나 일본·동북아 편도(15,000마일) 같은 보너스 항공권을 만들 수 있습니다. 가까운 평수기 날짜부터 보너스 좌석을 찾아보세요.' });
      } else {
        advice.push({ tone: 'info', text: '소멸 예정 ' + formatMiles(expiring) + '은 일본·동북아 편도(평수기 15,000마일)까지 ' + formatMiles(15000 - expiring) + '이 부족합니다. 보유 마일리지와 합쳐 왕복(30,000마일)으로 쓰거나 국내선·좌석 승급을 비교해 보세요.' });
      }
    }

    advice.push({ tone: 'info', text: '유효기간: ' + RULES.expiryRule + '.' });

    if (programId === 'asiana') {
      advice.push({ tone: 'info', text: '아시아나 마일리지는 전환하지 않아도 대한항공 운항 전 노선에서 기존 아시아나 공제표로 일반석·프레스티지석 보너스 항공권을 받을 수 있습니다. 동남아 프레스티지(30,000마일)처럼 스카이패스(35,000마일)보다 적게 드는 구간이 있어, 바꾸기 전에 쓰려는 노선을 먼저 비교하세요.' });
    } else {
      advice.push({ tone: 'info', text: '소멸이 가깝고 여행 계획이 없다면 캐시 앤 마일즈(최소 100마일·항공 운임의 최대 40%·10마일 단위·KRW/USD/JPY/CNY·전 여정 KE 편명·2028-12-31까지 시범 운영)로 유상 항공권 결제액을 줄일 수 있습니다. 결제 화면에서 현금 감소액 ÷ 사용 마일로 1마일 가치를 꼭 확인하세요.' });
    }
    return advice;
  }

  function asianaConversion(asianaMiles, type) {
    var miles = Math.max(0, Math.floor(toNumber(asianaMiles)));
    var rate = type === 'flight' ? RULES.asianaConvert.flight : RULES.asianaConvert.partner;
    var converted = miles > 0 ? Math.ceil(miles * rate) : 0;
    return { miles: miles, type: type === 'flight' ? 'flight' : 'partner', rate: rate, converted: converted };
  }

  /* ---------------------------------------------------------------- 평가 */
  function evaluate(input) {
    var o = input || {};
    var program = o.program === 'asiana' ? 'asiana' : 'skypass';
    var region = findRegion(o.region) || REGIONS[0];
    var cabinId = (o.cabin === 'pre' || o.cabin === 'first') ? o.cabin : 'eco';
    var seasonIdx = o.season === 'peak' ? 1 : 0;
    var tripId = o.trip === 'one' ? 'one' : 'round';
    var legs = tripId === 'round' ? 2 : 1;

    var perLeg = chartMiles(program, region, cabinId, seasonIdx);
    if (!perLeg) {
      return {
        valid: false,
        reason: program === 'asiana'
          ? '아시아나 마일리지로는 일반석·프레스티지석 보너스 항공권만 받을 수 있습니다(일등석·스카이팀 제휴 항공사 불가). 좌석 등급을 바꾸거나 대한항공 스카이패스를 선택하세요.'
          : '이 노선·좌석 조합은 공제표에 없습니다. 다른 조건을 선택하세요.'
      };
    }
    var miles = perLeg * legs;

    var cashFare = toNumber(o.cashFare);
    if (!(cashFare > 0)) {
      return { valid: false, reason: '같은 일정의 유상 항공권 가격(원)을 입력해 주세요.' };
    }

    var auto = autoTaxes(region, legs);
    var rawTax = o.taxes;
    var taxesAuto = (rawTax === undefined || rawTax === null || String(rawTax).trim() === '');
    var taxes = taxesAuto ? auto : toNumber(rawTax);
    if (taxes < 0) taxes = 0;

    var saving = cashFare - taxes;
    var wonPerMile = saving / miles;
    var grade = gradeOf(wonPerMile);

    var balance = Math.max(0, Math.floor(toNumber(o.balance)));
    var expiring = Math.min(balance, Math.max(0, Math.floor(toNumber(o.expiring))));
    var expiryDate = parseDate(o.expiryDate) !== null ? String(o.expiryDate) : '';
    var today = parseDate(o.today) !== null ? String(o.today) : todayKst();
    var daysLeft = expiryDate ? diffDays(today, expiryDate) : null;
    var monthsLeft = daysLeft === null ? null : Math.floor(daysLeft / 30);

    var awards = reachableAwards(program, balance);
    var advice = usageAdvice({ program: program, balance: balance, expiring: expiring, daysLeft: daysLeft });

    var asiana = asianaConversion(o.asianaMiles, o.asianaType);

    var regionName = region.label;
    var cabinName = cabinLabel(program, cabinId);
    var seasonName = SEASONS[seasonIdx].label;
    var tripName = findTrip(tripId).label;
    var programName = findProgram(program).label;

    var headline = region.short + ' ' + tripName + ' ' + cabinName + ' · ' + seasonName + ' — ' + formatMiles(miles);
    var subline = programName + ' · 편도 ' + formatMiles(perLeg) + (legs === 2 ? ' × 2' : '') +
      ' · 유상가 ' + formatKrw(cashFare) + ' − 세금·유류할증료 ' + formatKrw(taxes) + ' = ' + formatKrw(saving);

    var flags = [];
    if (taxes > 0 && cashFare > 0 && taxes / cashFare >= 0.5) {
      flags.push({ tone: 'warn', text: '세금·유류할증료가 유상 항공권 가격의 ' + Math.round(taxes / cashFare * 100) + '%입니다. 유류할증료가 낮아지는 달(예: 2027년 1월 발권분은 12월보다 내려감)에 발권하면 마일 가치가 올라갑니다.' });
    }
    if (taxesAuto) {
      flags.push({ tone: 'info', text: '세금·유류할증료 ' + formatKrw(auto) + '은 2027년 1월 발권분 대한항공 유류할증료(' + formatKrw(region.fuel) + '×' + legs + ')와 인천공항 공항이용료·출국납부금 참고값(' + formatKrw(region.id === 'dom' ? 5000 : 24000) + '×' + legs + ')으로 자동 채운 값입니다. ' + region.fuelNote + '. 예약 화면의 실제 금액으로 바꿔 보세요.' });
    }
    if (region.id === 'sea' && program === 'skypass') {
      flags.push({ tone: 'info', text: '동남아·괌 지역에는 싱가포르 노선 한정 프리미엄석(평수기 30,000 / 성수기 45,000마일, 편도)이 따로 있습니다.' });
    }
    if (program === 'asiana') {
      flags.push({ tone: 'info', text: '아시아나 마일리지 중동 노선 프레스티지석은 62,500 / 92,500마일로 미주·유럽·대양주(62,500 / 93,750마일)와 성수기 금액이 조금 다릅니다.' });
      flags.push({ tone: 'warn', text: '아시아나 마일리지는 전액 전환만 가능하고 전환 후 취소할 수 없으며(탑승 1:1 · 제휴 0.82, 1마일 미만 올림), 한 보너스에 스카이패스와 합쳐 쓸 수 없습니다. 스카이팀·제휴 항공사 보너스를 쓰려면 전환해야 합니다.' });
    }
    if (expiring > 0 && daysLeft !== null) {
      flags.push({ tone: daysLeft <= 60 ? 'warn' : 'info', text: '소멸 예정일 ' + expiryDate + '까지 ' + (daysLeft > 0 ? 'D-' + daysLeft + '일' : '종료') + ' · 이 중 소멸 예정 ' + formatMiles(expiring) + '. 대한항공은 유효기간이 짧게 남은 마일부터 사용합니다.' });
    }

    return {
      valid: true,
      program: program,
      programLabel: programName,
      regionId: region.id,
      regionLabel: regionName,
      regionShort: region.short,
      cabinId: cabinId,
      cabinLabel: cabinName,
      seasonIdx: seasonIdx,
      seasonLabel: seasonName,
      tripId: tripId,
      tripLabel: tripName,
      legs: legs,
      perLegMiles: perLeg,
      miles: miles,
      cashFare: cashFare,
      taxes: taxes,
      taxesAuto: taxesAuto,
      autoTaxes: auto,
      saving: saving,
      wonPerMile: wonPerMile,
      grade: grade,
      balance: balance,
      expiring: expiring,
      expiryDate: expiryDate,
      daysLeft: daysLeft,
      monthsLeft: monthsLeft,
      awards: awards,
      advice: advice,
      asiana: asiana,
      headline: headline,
      subline: subline,
      flags: flags
    };
  }

  /* ------------------------------------------------------------ 요약 문구 */
  function summaryText(r) {
    if (!r || !r.valid) return '에어픽 마일리지 가치 계산 — ' + ((r && r.reason) || '입력값을 확인해 주세요.');
    var lines = [];
    lines.push('[에어픽] 항공 마일리지 가치 계산');
    lines.push(r.programLabel + ' · ' + r.regionLabel);
    lines.push(r.headline + ' → 필요 ' + formatMiles(r.miles));
    lines.push('1마일 가치 ' + (Math.round(r.wonPerMile * 10) / 10) + '원 (' + r.grade.label + ')');
    lines.push('유상가 ' + formatKrw(r.cashFare) + ' − 세금·유류할증료 ' + formatKrw(r.taxes) + ' = 절약 ' + formatKrw(r.saving));
    if (r.balance > 0) {
      lines.push('보유 ' + formatMiles(r.balance) + (r.expiring > 0 ? ' (소멸 예정 ' + formatMiles(r.expiring) + ')' : ''));
      if (r.awards && r.awards.reachable && r.awards.reachable.length) {
        lines.push('가능: ' + r.awards.reachable[0].label + ' (' + formatMiles(r.awards.reachable[0].miles) + ')');
      }
      if (r.awards && r.awards.next) {
        lines.push('다음 목표: ' + r.awards.next.label + ' — ' + formatMiles(r.awards.next.need) + ' 더 필요');
      }
    }
    if (r.asiana && r.asiana.miles > 0) {
      lines.push('아시아나 마일리지 ' + formatMiles(r.asiana.miles) + ' → 스카이패스 전환 시 ' + formatMiles(r.asiana.converted));
    }
    lines.push('기준일 ' + UPDATED + ' · 참고용(1마일 15원은 비공식 참고치) · 에어픽');
    return lines.join('\n');
  }

  /* -------------------------------------------------------------- 결과 HTML */
  function resultHTML(r) {
    if (!r || !r.valid) {
      var reason = (r && r.reason) || '입력값을 확인해 주세요.';
      return '<div class="mvc__top mvc__top--empty">' +
        '<span class="mvc__badge mvc__badge--none">입력 확인</span>' +
        '<p class="mvc__headline">' + esc(reason) + '</p>' +
        '</div>';
    }
    var tone = r.grade.tone;
    var won = Math.round(r.wonPerMile * 10) / 10;
    var html = '<div class="mvc__top mvc__top--' + tone + '">' +
      '<span class="mvc__badge mvc__badge--' + tone + '">1마일 ' + formatNumber(won) + '원 · ' + esc(r.grade.label) + '</span>' +
      '<p class="mvc__headline">' + esc(r.headline) + '</p>' +
      '<p class="mvc__desc">' + esc(r.subline) + '</p>' +
      '<ul class="mvc__numbers">' +
        '<li><span>필요 마일리지</span><strong>' + esc(formatMiles(r.miles)) + '</strong><em>편도 ' + esc(formatMiles(r.perLegMiles)) + (r.legs === 2 ? ' × 2' : '') + ' · ' + esc(r.seasonLabel) + '</em></li>' +
        '<li class="' + (tone === 'ok' ? 'mvc__num--good' : (tone === 'warn' ? 'mvc__num--warn' : '')) + '"><span>1마일 가치</span><strong>' + esc(formatNumber(won) + '원') + '</strong><em>참고치 1마일 15원(비공식)</em></li>' +
        '<li><span>절약액</span><strong>' + esc(formatKrw(r.saving)) + '</strong><em>유상가 − 세금·유류할증료</em></li>' +
        '<li><span>마일리지 발권 현금</span><strong>' + esc(formatKrw(r.taxes)) + '</strong><em>' + (r.taxesAuto ? '자동 계산(수정 가능)' : '직접 입력') + '</em></li>' +
      '</ul>' +
      '<p class="mvc__desc">' + esc(r.grade.note) + '</p>' +
      '<p class="mvc__sub">소멸 예정·보유 마일리지 활용 (' + esc(formatMiles(r.balance)) + ')</p>' +
      '<ul class="mvc__advice">' +
        r.advice.map(function (a) {
          return '<li class="mvc__advice-item mvc__advice-item--' + esc(a.tone) + '">' + esc(a.text) + '</li>';
        }).join('') +
      '</ul>';

    if (r.awards && r.awards.reachable.length) {
      html += '<p class="mvc__sub">보유 마일리지로 받을 수 있는 보너스 항공권</p>' +
        '<ul class="mvc__awards">' +
        r.awards.reachable.map(function (a) {
          return '<li><span>' + esc(a.label) + '</span><strong>' + esc(formatMiles(a.miles)) + '</strong><em>잔여 ' + esc(formatMiles(a.left)) + '</em></li>';
        }).join('') +
        '</ul>';
    }
    if (r.awards && r.awards.next) {
      html += '<p class="mvc__next">다음 목표 — <strong>' + esc(r.awards.next.label) + '</strong> ' + esc(formatMiles(r.awards.next.miles)) +
        ' · <strong>' + esc(formatMiles(r.awards.next.need)) + '</strong> 더 모으면 됩니다.</p>';
    }

    if (r.asiana.miles > 0) {
      html += '<p class="mvc__sub">아시아나 마일리지 → 스카이패스 전환</p>' +
        '<ul class="mvc__lines">' +
          '<li><span>아시아나 마일리지</span><strong>' + esc(formatMiles(r.asiana.miles)) + '</strong></li>' +
          '<li><span>전환 비율 (' + (r.asiana.type === 'flight' ? '탑승 적립 1:1' : '제휴·카드 적립 1:0.82') + ')</span><strong>' + esc(r.asiana.rate) + '배</strong></li>' +
          '<li><span>전환 후 스카이패스 마일리지</span><strong>' + esc(formatMiles(r.asiana.converted)) + '</strong></li>' +
        '</ul>' +
        '<p class="mvc__desc">전환은 전액 한 번에만 가능하고 되돌릴 수 없습니다. 그대로 두면 기존 아시아나 공제표로 대한항공 운항편 일반석·프레스티지석 보너스 항공권을 받을 수 있습니다.</p>';
    }

    if (r.flags.length) {
      html += '<ul class="mvc__flags">' +
        r.flags.map(function (f) {
          return '<li class="mvc__flag mvc__flag--' + esc(f.tone) + '">' + esc(f.text) + '</li>';
        }).join('') +
        '</ul>';
    }

    html += '<p class="mvc__foot">기준일 ' + UPDATED + ' · 대한항공 스카이패스·아시아나 마일리지 공제표와 2027년 1월 발권분 유류할증료 공지를 바탕으로 한 <strong>참고용</strong> 계산입니다. 실제 공제 마일·세금·보너스 좌석은 대한항공 예약 화면에서 확인하세요. 세금·유류할증료 비교는 <a href="travel.html#fuel">29번 항공 유류할증료</a>에서도 볼 수 있습니다.</p>';
    return html;
  }

  /* ============================================================ 화면 연결 */
  var state = {
    program: DEFAULTS.program,
    region: DEFAULTS.region,
    cabin: DEFAULTS.cabin,
    season: DEFAULTS.season,
    trip: DEFAULTS.trip,
    cashFare: DEFAULTS.cashFare,
    taxes: DEFAULTS.taxes,
    balance: DEFAULTS.balance,
    expiring: DEFAULTS.expiring,
    expiryDate: DEFAULTS.expiryDate,
    asianaMiles: DEFAULTS.asianaMiles,
    asianaType: DEFAULTS.asianaType
  };
  var lastResult = null;

  function el(id) { return document.getElementById(id); }

  function renderProgramChips() {
    var group = el('mvc-program');
    if (!group) return;
    group.innerHTML = PROGRAMS.map(function (p) {
      var active = p.id === state.program;
      return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '" role="radio" aria-checked="' + active + '" data-mvc-program="' + p.id + '">' + esc(p.label) + '</button>';
    }).join('');
    var hint = el('mvc-program-hint');
    var prog = findProgram(state.program);
    if (hint && prog) hint.textContent = prog.hint;
  }

  function renderRegionOptions() {
    var sel = el('mvc-region');
    if (!sel) return;
    if (!sel.options || !sel.options.length) {
      sel.innerHTML = REGIONS.map(function (r) {
        return '<option value="' + r.id + '">' + esc(r.short || r.label) + '</option>';
      }).join('');
    }
    sel.value = state.region;
  }

  function renderCabinChips() {
    var group = el('mvc-cabin');
    if (!group) return;
    group.innerHTML = CABINS.map(function (c) {
      var ok = cabinAvailable(state.program, c.id);
      var active = c.id === state.cabin;
      return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '" role="radio" aria-checked="' + active + '" data-mvc-cabin="' + c.id + '"' + (ok ? '' : ' disabled aria-disabled="true"') + '>' + esc(programCabinLabel(state.program, c.id)) + '</button>';
    }).join('');
  }

  function programCabinLabel(program, cabinId) {
    return cabinLabel(program, cabinId);
  }

  function renderSeasonChips() {
    var group = el('mvc-season');
    if (!group) return;
    group.innerHTML = SEASONS.map(function (s) {
      var active = s.id === state.season;
      return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '" role="radio" aria-checked="' + active + '" data-mvc-season="' + s.id + '">' + esc(s.label) + '</button>';
    }).join('');
  }

  function renderTripChips() {
    var group = el('mvc-trip');
    if (!group) return;
    group.innerHTML = TRIPS.map(function (t) {
      var active = t.id === state.trip;
      return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '" role="radio" aria-checked="' + active + '" data-mvc-trip="' + t.id + '">' + esc(t.label) + '</button>';
    }).join('');
  }

  function renderAsianaTypeChips() {
    var group = el('mvc-asiana-type');
    if (!group) return;
    var opts = [{ id: 'partner', label: '카드·제휴 적립 (0.82)' }, { id: 'flight', label: '항공 탑승 적립 (1:1)' }];
    group.innerHTML = opts.map(function (o) {
      var active = o.id === state.asianaType;
      return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '" role="radio" aria-checked="' + active + '" data-mvc-asiana-type="' + o.id + '">' + esc(o.label) + '</button>';
    }).join('');
  }

  function applyStateToDom() {
    var map = {
      'mvc-cash': state.cashFare,
      'mvc-taxes': state.taxes,
      'mvc-balance': state.balance,
      'mvc-expiring': state.expiring,
      'mvc-expiry-date': state.expiryDate,
      'mvc-asiana': state.asianaMiles
    };
    Object.keys(map).forEach(function (id) {
      var node = el(id);
      if (node) node.value = map[id] === undefined || map[id] === null ? '' : String(map[id]);
    });
    var sel = el('mvc-region');
    if (sel) sel.value = state.region;
  }

  function readForm() {
    var taxes = el('mvc-taxes') ? el('mvc-taxes').value : state.taxes;
    var cashFare = el('mvc-cash') ? el('mvc-cash').value : state.cashFare;
    var balance = el('mvc-balance') ? el('mvc-balance').value : state.balance;
    var expiring = el('mvc-expiring') ? el('mvc-expiring').value : state.expiring;
    var expiryDate = el('mvc-expiry-date') ? el('mvc-expiry-date').value : state.expiryDate;
    var asiana = el('mvc-asiana') ? el('mvc-asiana').value : state.asianaMiles;
    var regionSel = el('mvc-region');
    return {
      program: state.program,
      region: regionSel ? regionSel.value : state.region,
      cabin: state.cabin,
      season: state.season,
      trip: state.trip,
      cashFare: cashFare,
      taxes: taxes,
      balance: balance,
      expiring: expiring,
      expiryDate: expiryDate,
      asianaMiles: asiana,
      asianaType: state.asianaType,
      today: todayKst()
    };
  }

  function currentInput() { return readForm(); }
  function currentResult() { return lastResult; }

  function setStatus(text) {
    var node = el('mvc-copy-status');
    if (node) node.textContent = text || '';
  }

  function update() {
    var raw = readForm();
    state.region = raw.region || state.region;
    state.cashFare = raw.cashFare;
    state.taxes = raw.taxes;
    state.balance = raw.balance;
    state.expiring = raw.expiring;
    state.expiryDate = raw.expiryDate;
    state.asianaMiles = raw.asianaMiles;

    var region = findRegion(state.region) || REGIONS[0];
    var legs = state.trip === 'round' ? 2 : 1;
    var hint = el('mvc-taxes-hint');
    if (hint) {
      hint.textContent = '비우면 ' + region.fuelNote + ' + 인천공항 공항이용료·출국납부금 ' +
        (region.id === 'dom' ? '5,000원' : '24,000원(17,000+7,000)') + ' 기준으로 ' + formatKrw(autoTaxes(region, legs)) + '을 자동으로 넣습니다.';
    }

    lastResult = evaluate(raw);
    var box = el('mvc-result');
    if (box) box.innerHTML = resultHTML(lastResult);
  }

  function resetAll() {
    Object.keys(DEFAULTS).forEach(function (k) { state[k] = DEFAULTS[k]; });
    renderProgramChips();
    renderRegionOptions();
    renderCabinChips();
    renderAsianaTypeChips();
    applyStateToDom();
    setStatus('');
    update();
  }

  function applyPreset(p) {
    if (!p) return;
    ['program', 'region', 'cabin', 'season', 'trip', 'cashFare'].forEach(function (key) {
      if (p[key] !== undefined) state[key] = p[key];
    });
    state.taxes = '';
    renderProgramChips();
    renderRegionOptions();
    renderCabinChips();
    applyStateToDom();
    setStatus('');
    update();
  }

  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) {
      setStatus(ok ? '계산 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 계산 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 항공 마일리지 가치 계산', text: text }, done);
    } else {
      copySummary();
    }
  }

  function onChipGroup(groupId, attr, handler) {
    var group = el(groupId);
    if (!group) return;
    group.addEventListener('click', function (event) {
      var t = event.target;
      while (t && t !== group && !(t.getAttribute && t.getAttribute(attr))) t = t.parentNode;
      if (!t || t === group || !t.getAttribute) return;
      if (t.disabled) return;
      handler(t.getAttribute(attr));
      setStatus('');
      update();
    });
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('mvc-form')) return;

    renderProgramChips();
    renderRegionOptions();
    renderCabinChips();
    renderSeasonChips();
    renderTripChips();
    renderAsianaTypeChips();
    applyStateToDom();

    onChipGroup('mvc-program', 'data-mvc-program', function (v) {
      state.program = v === 'asiana' ? 'asiana' : 'skypass';
      if (state.program === 'asiana' && !cabinAvailable('asiana', state.cabin)) state.cabin = 'eco';
      renderProgramChips();
      renderCabinChips();
    });
    onChipGroup('mvc-cabin', 'data-mvc-cabin', function (v) {
      state.cabin = v;
      renderCabinChips();
    });
    onChipGroup('mvc-season', 'data-mvc-season', function (v) { state.season = v; renderSeasonChips(); });
    onChipGroup('mvc-trip', 'data-mvc-trip', function (v) { state.trip = v; renderTripChips(); });
    onChipGroup('mvc-asiana-type', 'data-mvc-asiana-type', function (v) { state.asianaType = v; renderAsianaTypeChips(); });

    var regionSel = el('mvc-region');
    if (regionSel) regionSel.addEventListener('change', function () { state.region = regionSel.value; setStatus(''); update(); });

    ['mvc-cash', 'mvc-taxes', 'mvc-balance', 'mvc-expiring', 'mvc-expiry-date', 'mvc-asiana'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });

    var presets = el('mvc-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-mvc-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var id = t.getAttribute('data-mvc-preset');
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) applyPreset(PRESETS[i]);
      });
    }

    var form = el('mvc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('mvc-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('mvc-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('mvc-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    update();
  }

  var api = {
    UPDATED: UPDATED,
    RULES: RULES,
    PROGRAMS: PROGRAMS,
    CABINS: CABINS,
    SEASONS: SEASONS,
    TRIPS: TRIPS,
    REGIONS: REGIONS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    findProgram: findProgram,
    findRegion: findRegion,
    findCabin: findCabin,
    chartMiles: chartMiles,
    cabinAvailable: cabinAvailable,
    cabinLabel: cabinLabel,
    autoTaxes: autoTaxes,
    gradeOf: gradeOf,
    diffDays: diffDays,
    reachableAwards: reachableAwards,
    asianaConversion: asianaConversion,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML,
    formatKrw: formatKrw,
    formatMiles: formatMiles,
    formatNumber: formatNumber,
    toNumber: toNumber
  };
  g.MileageValueCalc = api;
  g.MileageValueCalcUI = {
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
