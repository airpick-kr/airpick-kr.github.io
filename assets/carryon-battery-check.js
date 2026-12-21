/* =========================================================================
   에어픽(AirPick) · 기내 수하물·보조배터리 항공사별 규격 체크기 (CarryOnBatteryCheck)
   -------------------------------------------------------------------------
   · 순수 데이터·판정 로직(CarryOnBatteryCheck)과 화면 연결(CarryOnBatteryCheckUI)을
     분리합니다. 데이터·계산은 tests/carryon-battery-check.test.js 에서 검증합니다.
   · 항공사 21곳(국내 12곳 · 외항사 9곳) 일반석 기준
     - 대한항공·아시아나·제주항공·진에어·트리니티항공(옛 티웨이)·에어부산·
       에어서울·이스타·에어로케이·에어프레미아·파라타·섬에어
     - ANA·JAL·피치·유나이티드·델타·루프트한자·에어프랑스·싱가포르항공·비엣젯
   · 판정 기준
     1) 기내 캐리어: 세 변 합(115cm 등)과 각 변 한도(55×40×20 등), 무게 한도
        - 바퀴·손잡이 포함 외바퀴 치수, 항공사마다 개인 소지품 합산 여부가 다름
        - 진에어(각 변 미만·일부 노선 12kg), 에어서울(세 변 합 115cm 미만),
          섬에어(100cm·8kg), 싱가포르항공(7kg), 루프트한자(8kg),
          유나이티드·델타(무게 제한 미공개) 등
     2) 보조배터리: 2026-04-20 시행 ICAO·국토교통부 기준
        - 1인 최대 2개, 개당 160Wh 이하만 기내 반입(위탁 불가)
        - 100Wh 이하: 별도 승인 없이 반입 가능
        - 100Wh 초과~160Wh 이하: 항공사 사전 승인 필요
        - 160Wh 초과: 반입 불가
        - Wh = mAh × V ÷ 1000 (20,000mAh × 3.7V = 74Wh)
        - 단자 절연테이프·보호캡·개별 파우치·지퍼백 1개씩 단락 방지 조치 필수,
          기내 선반 보관 금지(몸에 소지 또는 좌석 앞주머니), 기내 사용·충전 금지
     3) 2027-01-01 시행 IATA 위험물규정(DGR) 68판은 100Wh 초과 보조배터리
        승객 휴대를 금지하도록 바뀝니다. 국내 고시 반영은 아직 확인되지 않아
        결과에 '주의·출발 전 확인' 안내로만 표시합니다.
   · 기준일 2026-12-21. 출처: 각 항공사 공식 수하물 안내(2026-09~12 확인),
     국토교통부 보도자료(2026-04-08)·고시 제2026-584호(2026-10-22),
     ICAO 기술지침 추록(2026-03-27), IATA DGR 68판 주요 변경.
     규정은 수시로 바뀌므로 출발 전 항공사 공식 안내를 다시 확인하도록 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-21';

  var RULES = {
    ruleDate: '2026-04-20',
    freeWh: 100,
    maxWh: 160,
    maxCount: 2,
    iataChangeDate: '2027-01-01',
    defaultVolts: 3.7,
    sumTightCm: 1,
    weightTightKg: 0.5
  };

  /* ------------------------------------------------------------ 항공사 데이터 */
  /* dims: [가장 긴 변, 중간 변, 가장 짧은 변] (cm) — 바퀴·손잡이 포함 외부 치수 */
  var AIRLINES = [
    /* ---------------- 국내 항공사 12곳 ---------------- */
    {
      id: 'korean-air', name: '대한항공', code: 'KE', group: 'domestic',
      dims: [55, 40, 20], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: true,
      personal: '개인 소지품 1개 40×30×15cm 이내(앞좌석 아래)',
      note: '일반석·프리미엄석 기준. 프레스티지·일등석은 캐리어 2개 합계 18kg. 수치는 바퀴·손잡이를 포함합니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 항공사 승인 · 기내 사용·충전 금지'
    },
    {
      id: 'asiana', name: '아시아나항공', code: 'OZ', group: 'domestic',
      dims: null, perDim: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: false,
      personal: '개인 물품 1개 40×30×20cm',
      note: '2026-12-17 출발편부터 아시아나항공 항공편은 대한항공이 운항합니다. 세 변 합 115cm 이내(각 변 제한 없음) 기준은 대한항공 통합 전 안내이므로, 12월 17일 이후 출발편은 변경된 항공권과 대한항공 기준을 확인하세요.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 통합 이후 대한항공 기준 확인'
    },
    {
      id: 'jejuair', name: '제주항공', code: '7C', group: 'domestic',
      dims: [55, 40, 20], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: true,
      personal: '개인 소지품 1개 40×30×15cm 이내(면세품 포함)',
      note: '가방 1개 + 개인 소지품 1개 합계 10kg(면세품 포함). 100~160Wh 보조배터리 승인은 체크인 카운터에서 받습니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100~160Wh 승인은 체크인 카운터 · 기내 충전·사용 금지'
    },
    {
      id: 'jinair', name: '진에어', code: 'LJ', group: 'domestic',
      dims: [55, 40, 20], perDim: true, dimStrict: true, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: false,
      personal: '개인 소지품 1개 40×30×15cm 이내(노트북 가방·서류가방·핸드백)',
      note: '각 변 55×40×20cm “미만”(딱 맞으면 초과), 세 변 합 115cm 이하. 무게는 캐리어 기준 10kg이며 일부 노선은 12kg입니다(국내선 제주·김포·청주·광주·부산, 인천–괌·푸껫, 부산–괌·다낭·세부).',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 기내 사용·충전 금지'
    },
    {
      id: 'trinity', name: '트리니티항공(옛 티웨이)', code: 'TW', group: 'domestic',
      dims: [55, 40, 20], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: true,
      personal: '개인 소지품 1개 40×30×15cm',
      note: '2026-09-10부터 티웨이항공에서 사명을 바꿨습니다(항공사 코드 TW·편명 유지). 일반·스마트·이벤트 운임은 가방 1개 + 개인 소지품 1개 합계 10kg입니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 기내 충전·사용 금지'
    },
    {
      id: 'airbusan', name: '에어부산', code: 'BX', group: 'domestic',
      dims: [55, 40, 20], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: false,
      personal: '노트북 가방 또는 소형 핸드백 1개(세 변 합 60cm 이하)',
      note: '기내 가방 1개 10kg 이내. 어느 한 변이라도 최대치를 넘으면 기내 반입할 수 없습니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 기내 사용·충전 금지'
    },
    {
      id: 'airseoul', name: '에어서울', code: 'RS', group: 'domestic',
      dims: [55, 40, 20], perDim: true, dimStrict: false, sum: 115, sumStrict: true,
      weightKg: 10, weightCombined: true,
      personal: '좌석 앞 주머니나 앞좌석 하단에 들어가는 크기 1개',
      note: '세 변 합 115cm “미만”, 각 변 최대 55×40×20cm. 가방 1개 + 추가 반입품 1개 합계 10kg입니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 기내 사용·충전 금지'
    },
    {
      id: 'eastar', name: '이스타항공', code: 'ZE', group: 'domestic',
      dims: null, perDim: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: false,
      personal: '핸드백·소형 기기·소량의 면세품 등 1개',
      note: '세 변 합 115cm 이하(각 변 제한 없음, 안내 치수 55×40×20cm). 가방 1개 10kg 이하입니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 기내 사용·충전 금지'
    },
    {
      id: 'aerok', name: '에어로케이', code: 'RF', group: 'domestic',
      dims: [55, 40, 20], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: true,
      personal: '작은 핸드백·서류가방 등 1개',
      note: '가방 1개 + 추가 휴대품 포함 합계 10kg. 세 변 합 115cm 이내·각 변 55×40×20cm 이하입니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 기내 사용·충전 금지'
    },
    {
      id: 'airpremia', name: '에어프레미아', code: 'YP', group: 'domestic',
      dims: [55, 40, 20], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: true,
      personal: '개인 가방 1개(세 변 합 100cm·각 변 50×30×20cm 이내)',
      note: '이코노미 가방 1개·개인 휴대품 포함 10kg. 와이드 프리미엄은 가방 2개가 허용됩니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 기내 사용·충전 금지'
    },
    {
      id: 'parata', name: '파라타항공', code: '', group: 'domestic',
      dims: [55, 40, 22], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: false,
      personal: '40×30×15cm 이내 노트북 가방·핸드백·소량의 면세품',
      note: '컴포트·컴포트+ 가방 1개 10kg 이하. 세 변 합 115cm 이하·각 변 최대 55×40×22cm, 비즈니스는 가방 2개입니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 기내 사용·충전 금지'
    },
    {
      id: 'sumair', name: '섬에어', code: '', group: 'domestic',
      dims: [45, 35, 20], perDim: true, dimStrict: false, sum: 100, sumStrict: false,
      weightKg: 8, weightCombined: false,
      personal: '소형 전자제품·외투·우산 등 추가 가능',
      note: '국내선 기준. 세 변 합 100cm 이하·45×35×20cm이며 두께 20cm를 넘으면 기내 반입할 수 없습니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 항공사 안내 확인'
    },

    /* ---------------- 외항사 9곳 ---------------- */
    {
      id: 'ana', name: 'ANA(일본)', code: 'NH', group: 'foreign',
      dims: [55, 40, 25], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: true,
      personal: '개인 소지품 1개 40×30×20cm(가방과 합산 10kg)',
      note: '국제선·100석 이상 국내선 기준. 세 변 합 115cm 이내이면서 각 변 55×40×25cm 이내여야 합니다. 100석 미만 소형기는 45×35×20cm·세 변 합 100cm입니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 기내 사용·충전 금지'
    },
    {
      id: 'jal', name: 'JAL(일본)', code: 'JL', group: 'foreign',
      dims: [55, 40, 25], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 10, weightCombined: true,
      personal: '신변용품 1개(쇼핑백·핸드백 등)',
      note: '국제선·100석 이상 국내선 기준. 100석 미만 소형기는 45×35×20cm·세 변 합 100cm입니다. JAL은 2027년 1월 이후 100Wh 초과 보조배터리 제한 가능성을 공지했습니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 2027년 1월 기준 변경 가능성 공지'
    },
    {
      id: 'peach', name: '피치항공(일본 LCC)', code: 'MM', group: 'foreign',
      dims: [55, 40, 25], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 7, weightCombined: true,
      personal: '핸드백·카메라 등 앞좌석 아래 크기 1개',
      note: '기내 수하물 1개 + 개인 물품 1개 합계 7kg. 2026년 4월 일본 정기항공협회 공통 규정으로 본인이 직접 선반에 올릴 수 있는 크기·무게만 반입됩니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 기내 사용·충전 금지'
    },
    {
      id: 'united', name: '유나이티드항공(미국)', code: 'UA', group: 'foreign',
      dims: [56, 35, 23], perDim: true, dimStrict: false, sum: 114, sumStrict: false,
      weightKg: null, weightCombined: false,
      personal: '43×25×22cm 개인 소지품 1개',
      note: '22×14×9인치(세 변 합 약 114cm). 무게 제한은 공개하지 않았습니다. Basic Economy는 많은 노선에서 개인 소지품 1개만 허용됩니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 항공사 안내 확인'
    },
    {
      id: 'delta', name: '델타항공(미국)', code: 'DL', group: 'foreign',
      dims: [56, 35, 23], perDim: true, dimStrict: false, sum: 114, sumStrict: false,
      weightKg: null, weightCombined: false,
      personal: '개인 소지품 1개',
      note: '22×14×9인치(세 변 합 약 114cm). 무게 제한은 공개하지 않았습니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 항공사 안내 확인'
    },
    {
      id: 'lufthansa', name: '루프트한자(독일)', code: 'LH', group: 'foreign',
      dims: [55, 40, 23], perDim: true, dimStrict: false, sum: null, sumStrict: false,
      weightKg: 8, weightCombined: false,
      personal: '40×30×15cm 개인 소지품 1개',
      note: '55×40×23cm·8kg. 단거리 Economy Basic 운임은 개인 소지품만 포함됩니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 항공사 안내 확인'
    },
    {
      id: 'airfrance', name: '에어프랑스(프랑스)', code: 'AF', group: 'foreign',
      dims: [55, 35, 25], perDim: true, dimStrict: false, sum: null, sumStrict: false,
      weightKg: 12, weightCombined: true,
      personal: '40×30×15cm 개인 소지품 1개(합산 12kg)',
      note: '55×35×25cm·가방과 작은 가방 합계 12kg. Economy Basic 운임은 작은 가방만 포함됩니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 항공사 안내 확인'
    },
    {
      id: 'singapore', name: '싱가포르항공', code: 'SQ', group: 'foreign',
      dims: null, perDim: false, sum: 115, sumStrict: false,
      weightKg: 7, weightCombined: false,
      personal: '40×30×10cm 개인 소지품 1개',
      note: '이코노미 기준 세 변 합 115cm 이하·7kg. 각 변 치수는 별도 공개하지 않습니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 항공사 안내 확인'
    },
    {
      id: 'vietjet', name: '비엣젯항공(베트남)', code: 'VJ', group: 'foreign',
      dims: [56, 36, 23], perDim: true, dimStrict: false, sum: 115, sumStrict: false,
      weightKg: 7, weightCombined: true,
      personal: '30×20×10cm(또는 노트북 가방 40×30×10cm) 1개',
      note: 'Eco·Deluxe는 합계 7kg, SkyBoss는 10~14kg입니다. 기내 수하물 라벨을 체크인 카운터에서 받아야 합니다.',
      batteryNote: '1인 2개(160Wh 이하) · 100Wh 초과는 승인 · 항공사 안내 확인'
    }
  ];

  var BATTERY_CHECKLIST = [
    { id: 'carry-only', label: '위탁 수하물 금지 — 보조배터리는 기내 휴대만', detail: '용량과 상관없이 부치는 짐에 넣을 수 없습니다.' },
    { id: 'insulate', label: '단락 방지 조치 — 단자 절연테이프·보호캡·개별 파우치·지퍼백 1개씩', detail: '네 가지 방법 중 하나를 택해 배터리마다 개별 보호합니다.' },
    { id: 'seat', label: '기내 선반 보관 금지 — 몸에 소지하거나 좌석 앞주머니·앞좌석 아래', detail: '머리 위 선반에 두면 화재 발견이 늦어집니다.' },
    { id: 'no-use', label: '기내에서 보조배터리 사용·충전 금지', detail: '보조배터리로 다른 기기를 충전하거나 보조배터리 자체를 충전할 수 없습니다.' },
    { id: 'approval', label: '100Wh 초과~160Wh는 항공사 사전 승인·스티커 부착', detail: '체크인 카운터에서 승인받고 100Wh 이하와 합쳐 1인 2개까지입니다.' },
    { id: 'report', label: '과열·부풀어 오름 등 이상 징후가 보이면 즉시 승무원에게 신고', detail: '충격·압력을 가하지 말고 주변에 알려 주세요.' }
  ];

  /* ------------------------------------------------------------- 도우미 */
  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function toNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    var n = Number(value);
    if (!isFinite(n)) return null;
    return n;
  }

  function formatNumber(n) {
    if (n === null || n === undefined) return '';
    var r = round1(n);
    var parts = String(r).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function airlineById(id) {
    for (var i = 0; i < AIRLINES.length; i++) if (AIRLINES[i].id === id) return AIRLINES[i];
    return null;
  }

  function whFrom(mAh, volts) {
    var cap = toNumber(mAh);
    var v = toNumber(volts);
    if (cap === null || v === null) return null;
    if (cap <= 0 || v <= 0) return null;
    return round1(cap * v / 1000);
  }

  /* ------------------------------------------------------------- 판정 로직 */
  function evaluateSize(airline, width, height, depth) {
    var dims = [toNumber(width), toNumber(height), toNumber(depth)];
    if (dims[0] === null || dims[1] === null || dims[2] === null) return null;
    if (dims[0] <= 0 || dims[1] <= 0 || dims[2] <= 0) return null;
    var sorted = dims.slice().sort(function (a, b) { return b - a; });
    var sum = round1(sorted[0] + sorted[1] + sorted[2]);
    var checks = [];
    var ok = true;
    var overCm = 0;

    if (airline.sum !== null && airline.sum !== undefined) {
      var sumPass = airline.sumStrict ? (sum < airline.sum - 1e-9) : (sum <= airline.sum + 1e-9);
      var sumOver = sumPass ? 0 : round1(sum - airline.sum);
      if (!sumPass) { ok = false; overCm = Math.max(overCm, sumOver); }
      checks.push({
        key: 'sum', label: '세 변 합', value: sum, limit: airline.sum, unit: 'cm',
        pass: sumPass, strict: !!airline.sumStrict, over: sumOver, equal: !sumPass && sumOver === 0
      });
    }

    if (airline.perDim && airline.dims) {
      var names = ['가장 긴 변', '중간 변', '가장 짧은 변'];
      for (var i = 0; i < 3; i++) {
        var limit = airline.dims[i];
        var pass = airline.dimStrict ? (sorted[i] < limit - 1e-9) : (sorted[i] <= limit + 1e-9);
        var over = pass ? 0 : round1(sorted[i] - limit);
        if (!pass) { ok = false; overCm = Math.max(overCm, over); }
        checks.push({
          key: 'dim-' + i, label: names[i], value: sorted[i], limit: limit, unit: 'cm',
          pass: pass, strict: !!airline.dimStrict, over: over, equal: !pass && over === 0
        });
      }
    }

    return {
      ok: ok, sorted: sorted, sum: sum, checks: checks, overCm: overCm,
      tight: ok && airline.sum !== null && airline.sum !== undefined ? (airline.sum - sum > 0 && airline.sum - sum <= RULES.sumTightCm) : false
    };
  }

  function evaluateWeight(airline, weightKg) {
    var w = toNumber(weightKg);
    if (w === null || w < 0) return null;
    if (airline.weightKg === null || airline.weightKg === undefined) {
      return { ok: true, value: w, limit: null, none: true, overKg: 0, tight: false };
    }
    var pass = w <= airline.weightKg + 1e-9;
    var over = pass ? 0 : round1(w - airline.weightKg);
    return {
      ok: pass, value: w, limit: airline.weightKg, none: false, overKg: over,
      tight: pass && (airline.weightKg - w > 0 && airline.weightKg - w <= RULES.weightTightKg)
    };
  }

  function evaluateBattery(mAh, volts, count) {
    var wh = whFrom(mAh, volts);
    var n = toNumber(count);
    if (n === null) n = 1;
    n = Math.round(n);
    if (wh === null) return null;
    if (n < 1) n = 1;

    var status = 'ok';
    var badge = '기내 반입 가능';
    var headline = '';
    var detail = '';

    if (wh > RULES.maxWh) {
      status = 'forbidden';
      badge = '반입 불가';
      headline = formatNumber(wh) + 'Wh — 160Wh 초과로 기내 반입 불가';
      detail = '160Wh를 넘는 보조배터리는 승인으로도 기내·위탁 모두 반입할 수 없습니다. 용량이 작은 제품으로 바꾸세요.';
    } else if (n > RULES.maxCount) {
      status = 'count';
      badge = '인원 초과';
      headline = n + '개 — 1인 최대 2개를 넘습니다';
      detail = '2026년 4월 20일부터 보조배터리는 1인당 최대 2개(개당 160Wh 이하)만 기내에 들고 탈 수 있습니다. 개수를 줄여야 합니다.';
    } else if (wh > RULES.freeWh) {
      status = 'approval';
      badge = '승인 필요';
      headline = formatNumber(wh) + 'Wh — 100Wh 초과로 항공사 사전 승인 필요';
      detail = '100Wh 초과~160Wh 이하는 체크인 카운터에서 항공사 승인을 받고 승인 스티커를 부착해야 합니다. 100Wh 이하 제품과 합쳐 1인 2개까지입니다.';
    } else {
      status = 'ok';
      badge = '승인 불요';
      headline = formatNumber(wh) + 'Wh — 100Wh 이하, 별도 승인 없이 기내 반입 가능';
      detail = '100Wh 이하는 승인 없이 1인 2개까지 기내에 들고 탈 수 있습니다. 단락 방지 조치와 보관 규정은 똑같이 지켜야 합니다.';
    }

    return {
      wh: wh, count: n, status: status, badge: badge, headline: headline, detail: detail,
      iataWarn: wh > RULES.freeWh && wh <= RULES.maxWh
    };
  }

  function evaluate(input) {
    var opts = input || {};
    var airline = airlineById(opts.airlineId) || AIRLINES[0];
    var size = evaluateSize(airline, opts.width, opts.height, opts.depth);
    var weight = evaluateWeight(airline, opts.weightKg);
    var battery = evaluateBattery(opts.mAh, opts.volts, opts.count);

    var hasAny = !!(size || weight || battery);
    var fails = [];
    if (size && !size.ok) fails.push('캐리어 규격 초과');
    if (weight && !weight.ok) fails.push('무게 초과');
    if (battery && (battery.status === 'forbidden' || battery.status === 'count')) fails.push('보조배터리 기준 초과');

    var verdict = 'ok';
    var badge = '기내 반입 가능';
    if (!hasAny) {
      verdict = 'empty';
      badge = '입력 대기';
    } else if (fails.length) {
      verdict = 'fail';
      badge = '기준 초과 — 반입 불가 항목 있음';
    } else if (battery && battery.status === 'approval') {
      verdict = 'warn';
      badge = '항공사 승인 필요';
    } else if ((size && size.tight) || (weight && weight.tight)) {
      verdict = 'warn';
      badge = '기준에 아슬아슬 — 경계';
    }

    var headline = '';
    if (verdict === 'fail') {
      headline = fails.join(' · ');
    } else if (verdict === 'warn') {
      headline = battery && battery.status === 'approval' ? '보조배터리 항공사 사전 승인을 받으세요' : '기준 이내지만 여유가 적으니 한 번 더 재 보세요';
    } else if (verdict === 'ok') {
      headline = '입력한 치수·무게·보조배터리 모두 기준 이내입니다';
    } else {
      headline = '치수·무게·보조배터리 용량을 넣으면 바로 판정합니다';
    }

    return {
      ok: true,
      airline: airline,
      size: size,
      weight: weight,
      battery: battery,
      verdict: verdict,
      badge: badge,
      headline: headline,
      fails: fails
    };
  }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function sizeLineLabel(c) {
    var limitText = (c.strict ? c.limit + c.unit + ' 미만' : c.limit + c.unit + ' 이하');
    var state = c.pass ? '통과' : (c.equal ? '한도와 같음(미만이어야 함)' : ('초과 +' + formatNumber(c.over) + c.unit));
    return c.label + ' ' + formatNumber(c.value) + c.unit + ' / 기준 ' + limitText + ' — ' + state;
  }

  function summaryText(result) {
    var r = result || evaluate({});
    var a = r.airline;
    var lines = [];
    lines.push('[에어픽 기내 수하물·보조배터리 판정] ' + a.name + (a.code ? '(' + a.code + ')' : ''));
    if (r.size) {
      lines.push('· 캐리어 ' + r.size.sorted.map(formatNumber).join('×') + 'cm · 세 변 합 ' + formatNumber(r.size.sum) + 'cm → ' +
        (r.size.ok ? '기준 이내' : '기준 초과 +' + formatNumber(r.size.overCm) + 'cm'));
      for (var i = 0; i < r.size.checks.length; i++) lines.push('  - ' + sizeLineLabel(r.size.checks[i]));
    }
    if (r.weight) {
      if (r.weight.none) lines.push('· 무게 ' + formatNumber(r.weight.value) + 'kg → 항공사 무게 제한 없음(미공개)');
      else lines.push('· 무게 ' + formatNumber(r.weight.value) + 'kg → ' + (r.weight.ok ? '기준 이내' : '기준 초과 +' + formatNumber(r.weight.overKg) + 'kg') +
        ' (' + formatNumber(r.weight.limit) + 'kg' + (a.weightCombined ? ', 개인 소지품 합산' : '') + ')');
    }
    if (r.battery) {
      var b = r.battery;
      var capText = (b.wh > 160 ? '160Wh 초과' : (b.wh > 100 ? '100~160Wh' : '100Wh 이하'));
      lines.push('· 보조배터리 ' + formatNumber(b.wh) + 'Wh × ' + b.count + '개 → ' + capText + ' · ' + b.badge + ' (1인 최대 2개)');
      if (b.iataWarn) lines.push('  ※ 2027-01-01 IATA DGR 68판은 100Wh 초과 보조배터리 휴대를 금지 — 출발 전 항공사 공지 확인');
    }
    lines.push('→ 종합: ' + r.badge);
    lines.push('체크: 위탁 불가 · 단자 절연테이프/보호캡/개별 파우치/지퍼백 1개씩 · 기내 선반 보관 금지(몸 또는 좌석 앞주머니) · 기내 사용·충전 금지');
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html#carryon-battery-check');
    return lines.join('\n');
  }

  function resultHTML(result) {
    var r = result || evaluate({});
    var a = r.airline;
    var html = '';
    html += '<div class="cb__top cb__top--' + r.verdict + '">' +
      '<span class="cb__badge cb__badge--' + r.verdict + '">' + esc(r.badge) + '</span>' +
      '<p class="cb__headline">' + esc(r.headline) + '</p>' +
      '<p class="cb__desc">' + esc(a.name) + (a.code ? ' (' + esc(a.code) + ')' : '') + ' · 일반석 기준 · 기준일 ' + esc(UPDATED) + '</p>' +
      '</div>';

    /* 숫자 카드 4개 */
    var sizeOk = r.size ? r.size.ok : null;
    var weightOk = r.weight ? r.weight.ok : null;
    var batt = r.battery;
    html += '<ul class="cb__numbers">';
    html += '<li><span>캐리어 세 변 합</span><strong>' + (r.size ? esc(formatNumber(r.size.sum)) + ' cm' : '—') + '</strong><em>' +
      (r.size ? (a.sum !== null && a.sum !== undefined ? (sizeOk ? '기준 ' + a.sum + 'cm 이하 ✓' : '기준 ' + a.sum + 'cm 초과 ✕') : '세 변 합 기준 없음') : '치수를 입력하세요') + '</em></li>';
    html += '<li><span>무게</span><strong>' + (r.weight ? esc(formatNumber(r.weight.value)) + ' kg' : '—') + '</strong><em>' +
      (r.weight ? (r.weight.none ? '항공사 무게 제한 없음' : (weightOk ? '기준 ' + r.weight.limit + 'kg 이하 ✓' : '기준 ' + r.weight.limit + 'kg 초과 ✕')) : '무게를 입력하세요') + '</em></li>';
    html += '<li><span>보조배터리</span><strong>' + (batt ? esc(formatNumber(batt.wh)) + ' Wh' : '—') + '</strong><em>' +
      (batt ? esc(batt.badge) + (batt.status === 'ok' ? ' ✓' : '') : 'mAh·전압을 입력하세요') + '</em></li>';
    html += '<li><span>보조배터리 개수</span><strong>' + (batt ? batt.count + '개' : '—') + '</strong><em>' +
      (batt ? (batt.count > RULES.maxCount ? '1인 최대 2개 초과 ✕' : '1인 최대 2개 이내 ✓') : '개수를 입력하세요') + '</em></li>';
    html += '</ul>';

    /* 캐리어 규격 판정 */
    html += '<h3 class="cb__sub">기내 캐리어 규격 판정</h3>';
    if (r.size) {
      html += '<ul class="cb__checks">';
      for (var i = 0; i < r.size.checks.length; i++) {
        var c = r.size.checks[i];
        html += '<li class="cb__check ' + (c.pass ? 'cb__check--ok' : 'cb__check--ng') + '">' +
          '<span class="cb__mark" aria-hidden="true">' + (c.pass ? '✓' : '✕') + '</span>' +
          '<span class="cb__checktext">' + esc(c.label) + ' ' + esc(formatNumber(c.value)) + esc(c.unit) +
          ' <em>/ 기준 ' + esc(c.limit) + esc(c.unit) + (c.strict ? ' 미만' : ' 이하') + '</em>' +
          (c.pass ? '' : (c.equal ? ' <strong>한도와 같음 — 미만이어야 함</strong>' : ' <strong>+' + esc(formatNumber(c.over)) + esc(c.unit) + ' 초과</strong>')) + '</span></li>';
      }
      html += '</ul>';
    } else {
      html += '<p class="cb__muted">가로·세로·높이를 모두 넣으면 세 변 합과 각 변 한도를 판정합니다.</p>';
    }

    /* 무게 판정 */
    html += '<h3 class="cb__sub">무게 판정</h3>';
    if (r.weight) {
      if (r.weight.none) {
        html += '<p class="cb__flag cb__flag--info">' + esc(a.name) + '은(는) 기내 수하물 무게 제한을 공개하지 않습니다. 공항 현장 안내를 확인하세요.</p>';
      } else {
        html += '<p class="cb__flag ' + (r.weight.ok ? 'cb__flag--ok' : 'cb__flag--ng') + '">' +
          '입력 ' + esc(formatNumber(r.weight.value)) + 'kg · 한도 ' + esc(formatNumber(r.weight.limit)) + 'kg' +
          (a.weightCombined ? ' (가방 + 개인 소지품 합산)' : ' (기내 가방 기준)') +
          (r.weight.ok ? ' — 기준 이내' : ' — ' + esc(formatNumber(r.weight.overKg)) + 'kg 초과') + '</p>';
      }
    } else {
      html += '<p class="cb__muted">무게를 넣으면 한도와 비교합니다. 비워 두면 크기로만 판정합니다.</p>';
    }

    /* 보조배터리 판정 */
    html += '<h3 class="cb__sub">보조배터리 판정 — 2026-04-20 시행 국토부·ICAO 기준</h3>';
    if (batt) {
      html += '<p class="cb__flag ' + (batt.status === 'ok' ? 'cb__flag--ok' : (batt.status === 'approval' ? 'cb__flag--warn' : 'cb__flag--ng')) + '">' +
        esc(batt.headline) + '</p>';
      html += '<p class="cb__muted">' + esc(batt.detail) + '</p>';
      if (batt.iataWarn) {
        html += '<p class="cb__flag cb__flag--warn"><strong>2027년 1월 1일 IATA 변경 예고</strong> — IATA 위험물규정(DGR) 68판은 100Wh 초과 보조배터리를 승객이 들고 탈 수 없게 바꿉니다. 국내 고시 반영은 아직 확인되지 않았으니 2027년 출발편은 항공사 공지를 꼭 확인하세요.</p>';
      }
    } else {
      html += '<p class="cb__muted">보조배터리 용량(mAh)과 전압(V)을 넣으면 Wh(와트시)를 계산해 100Wh·160Wh·개수 기준으로 판정합니다. Wh = mAh × V ÷ 1000.</p>';
    }

    html += '<h3 class="cb__sub">보조배터리 기내 반입 체크리스트</h3><ul class="cb__checklist">';
    for (var j = 0; j < BATTERY_CHECKLIST.length; j++) {
      html += '<li><strong>' + esc(BATTERY_CHECKLIST[j].label) + '</strong><em>' + esc(BATTERY_CHECKLIST[j].detail) + '</em></li>';
    }
    html += '</ul>';

    /* 항공사 안내 */
    html += '<h3 class="cb__sub">' + esc(a.name) + ' 안내</h3>';
    html += '<ul class="cb__notes">' +
      '<li><strong>개인 소지품</strong> ' + esc(a.personal || '항공사 안내 확인') + '</li>' +
      '<li><strong>수하물</strong> ' + esc(a.note) + '</li>' +
      '<li><strong>보조배터리</strong> ' + esc(a.batteryNote) + '</li>' +
      '</ul>';
    html += '<p class="cb__foot">바퀴·손잡이 포함 치수 기준이며 공동운항편은 실제 운항하는 항공사의 규정을 따릅니다. 기준일 ' + esc(UPDATED) + ' · 출발 전 항공사 공식 안내를 다시 확인하세요.</p>';
    return html;
  }

  /* ------------------------------------------------------------- 화면 연결 */
  var DEFAULTS = {
    airlineId: 'korean-air', width: '55', height: '40', depth: '20', weightKg: '9',
    mAh: '20000', volts: '3.7', count: '1'
  };
  var state = {
    airlineId: DEFAULTS.airlineId, width: DEFAULTS.width, height: DEFAULTS.height, depth: DEFAULTS.depth,
    weightKg: DEFAULTS.weightKg, mAh: DEFAULTS.mAh, volts: DEFAULTS.volts, count: DEFAULTS.count
  };

  function el(id) { return document.getElementById(id); }

  function currentInput() {
    return {
      airlineId: state.airlineId,
      width: state.width, height: state.height, depth: state.depth,
      weightKg: state.weightKg, mAh: state.mAh, volts: state.volts, count: state.count
    };
  }

  function currentResult() { return evaluate(currentInput()); }

  function setStatus(message) {
    var box = el('cb-copy-status');
    if (box) box.textContent = message || '';
  }

  function applyStateToDom() {
    var sel = el('cb-airline');
    if (sel) sel.value = state.airlineId;
    var map = { 'cb-width': 'width', 'cb-height': 'height', 'cb-depth': 'depth', 'cb-weight': 'weightKg', 'cb-mah': 'mAh', 'cb-volts': 'volts', 'cb-count': 'count' };
    Object.keys(map).forEach(function (id) {
      var input = el(id);
      if (input) input.value = state[map[id]];
    });
  }

  function update() {
    var result = currentResult();
    var box = el('cb-result');
    if (box) box.innerHTML = resultHTML(result);

    var hint = el('cb-airline-hint');
    if (hint) {
      var a = result.airline;
      hint.textContent = a.group === 'domestic'
        ? '국내 항공사 일반석 기준 · 세 변 합 ' + (a.sum !== null ? a.sum + 'cm' : '제한 없음') +
          ' · 무게 ' + (a.weightKg !== null ? a.weightKg + 'kg' + (a.weightCombined ? '(개인 소지품 합산)' : '') : '제한 없음(미공개)')
        : '외항사 일반석 기준 · 공동운항편은 실제 운항 항공사 규정을 따릅니다.';
    }
    var quick = el('cb-mah-quick');
    if (quick) {
      var buttons = quick.querySelectorAll('[data-cb-mah]');
      for (var i = 0; i < buttons.length; i++) {
        var on = String(state.mAh) === buttons[i].getAttribute('data-cb-mah');
        buttons[i].classList.toggle('is-active', on);
      }
    }
  }

  function resetAll() {
    state.airlineId = DEFAULTS.airlineId;
    state.width = DEFAULTS.width; state.height = DEFAULTS.height; state.depth = DEFAULTS.depth;
    state.weightKg = DEFAULTS.weightKg; state.mAh = DEFAULTS.mAh; state.volts = DEFAULTS.volts; state.count = DEFAULTS.count;
    setStatus('');
    applyStateToDom();
    update();
  }

  function copySummary() {
    var text = summaryText(currentResult());
    function done(ok) {
      setStatus(ok ? '판정 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText(currentResult());
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 판정 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 기내 수하물·보조배터리 판정', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('cb-form')) return;

    var sel = el('cb-airline');
    if (sel) {
      if (sel.value && airlineById(sel.value)) state.airlineId = sel.value;
      sel.addEventListener('change', function () { state.airlineId = sel.value; setStatus(''); update(); });
    }

    function bindNumber(id, key) {
      var input = el(id);
      if (!input) return;
      function sync() { state[key] = input.value; setStatus(''); update(); }
      input.addEventListener('input', sync);
      input.addEventListener('change', sync);
    }
    bindNumber('cb-width', 'width');
    bindNumber('cb-height', 'height');
    bindNumber('cb-depth', 'depth');
    bindNumber('cb-weight', 'weightKg');
    bindNumber('cb-mah', 'mAh');
    bindNumber('cb-volts', 'volts');
    bindNumber('cb-count', 'count');

    var quick = el('cb-mah-quick');
    if (quick) {
      quick.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== quick && !(t.getAttribute && t.getAttribute('data-cb-mah'))) t = t.parentNode;
        if (!t || t === quick || !t.getAttribute) return;
        var v = t.getAttribute('data-cb-mah');
        if (!v) return;
        state.mAh = v;
        var mahInput = el('cb-mah');
        if (mahInput) mahInput.value = v;
        setStatus('');
        update();
      });
    }

    var form = el('cb-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('cb-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('cb-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('cb-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    applyStateToDom();
    update();
  }

  var api = {
    UPDATED: UPDATED,
    RULES: RULES,
    AIRLINES: AIRLINES,
    BATTERY_CHECKLIST: BATTERY_CHECKLIST,
    airlineById: airlineById,
    whFrom: whFrom,
    evaluateSize: evaluateSize,
    evaluateWeight: evaluateWeight,
    evaluateBattery: evaluateBattery,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML,
    formatNumber: formatNumber,
    round1: round1
  };
  g.CarryOnBatteryCheck = api;
  g.CarryOnBatteryCheckUI = {
    init: init, render: update, state: state, currentResult: currentResult,
    copySummary: copySummary, shareSummary: shareSummary, resetAll: resetAll
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
