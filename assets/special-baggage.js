/* =========================================================================
   이륙보드 · 특수수하물(골프백·스키·자전거·서핑보드) 요금·규격 비교 (SpecialBag)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickSpecialBag)과 화면 연결(SpecialBagUI)을 나눠 둡니다.
     데이터·요금 계산은 tests/special-baggage.test.js 에서 검증합니다.
   · 대상 항공사 8곳 — 대한항공(아시아나 통합, 2026-12-17 통합 출범) · 제주항공 ·
     진에어 · 트리니티항공(옛 티웨이) · 에어부산 · 이스타항공 · 에어서울 · 에어프레미아.
   · 대상 장비 4종 — 골프백 · 스키/스노보드 · 자전거 · 서핑보드.
     악기·유모차는 참고 요약(정적 표)으로만 다룹니다.
   · 항공사 · 장비 · 노선(국내선/국제선 세부 구간) · 장비 무게 · 동반 가방 무게 ·
     무료 허용량 0kg 운임 여부를 고르면 예상 추가 요금(별도 특수수하물 수수료 +
     무게·개수 초과 수하물 요금)과 규격 · 포장 · 사전 신청 · 체크인 카운터를 보여 줍니다.
   · 기준 (2026-12-30 확인) — 각 항공사 공식 수하물 안내(특수·스포츠 수하물, 초과 수하물,
     무료 위탁 수하물). 공식 누리집에서 확인하지 못했거나 안내가 서로 다른 항목은
     추정값으로 채우지 않고 '항공사 확인 필요'로 표시합니다.
   · 조건은 이 브라우저(localStorage airpick.specialBag.v1)에만 저장합니다.
     서버로 보내지 않으며 기존 저장 키는 건드리지 않습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-30';
  var KEY = 'airpick.specialBag.v1';
  var VERSION = 1;
  var MAX_KG = 45;

  var DEFAULTS = { airline: 'KE', equip: 'golf', route: 'ne', equipKg: 14, bagKg: 12, zeroFare: false };

  var EQUIPS = [
    { id: 'golf', label: '골프백', short: '골프백', defaultKg: 14 },
    { id: 'ski', label: '스키·스노보드', short: '스키/스노보드', defaultKg: 12 },
    { id: 'bike', label: '자전거', short: '자전거', defaultKg: 16 },
    { id: 'surf', label: '서핑보드', short: '서핑보드', defaultKg: 8 }
  ];

  var ROUTES = [
    { id: 'dom', label: '국내선', kind: 'dom', short: '국내선' },
    { id: 'ne', label: '국제선 일본·중국·동북아', kind: 'intl', short: '일본·중국·동북아' },
    { id: 'sea', label: '국제선 동남아·아시아', kind: 'intl', short: '동남아·아시아' },
    { id: 'long', label: '국제선 유럽·중동·대양주', kind: 'intl', short: '유럽·중동·대양주' },
    { id: 'us', label: '국제선 미주(괌·사이판 포함)', kind: 'intl', short: '미주(괌·사이판 포함)' }
  ];

  var FACTS = {
    updated: '2026-12-30',
    keMaxSum: 292, keMaxKg: 32, keFreeIntl: 23, keBandNe: 50000, keBandSea: 75000, keBandLong: 100000, keBandUs: 100000,
    jejuSportsFee: 20000, jejuSportsOnline: 15000, jinSportsFee: 10000, trinitySportsFee: 20000, busanSportsFee: 10000,
    eastarSportsFee: 20000, seoulSportsFee: 20000, premiaHandling: 10000,
    jinMaxSum: 277, trinityMaxSum: 277, eastarMaxSum: 203, seoulMaxSum: 277, busanGeneralMaxSum: 203
  };

  /* routes 설정
       weight 모드: { mode:'weight', freeKg, perKg, freeText }
       piece  모드: { mode:'piece', freeKg, freePieces, bandFee(23~freeKg 초과 구간, null=미확인),
                      extraPiece, extraNext, sportsFree(일반 1 + 스포츠 1 무료), freeText }
     equip 설정
       kind: 'waiver'(골프백·스키 국제선 합산 유예) | 'weight'(무게 허용량 합산) | 'piece'(위탁 1개로 간주)
       fee: 별도 특수·스포츠 수수료(1개·편도, KRW) — 0이면 별도 수수료 없음
       feeOnline: 온라인 사전 결제 금액(제주항공만) */
  var AIRLINES = [
    {
      id: 'KE', code: 'KE', name: '대한항공', label: '대한항공 (아시아나 통합)', short: '대한항공',
      tag: '아시아나 통합 · 2026-12-17',
      maxSum: 292, maxKg: 32, zeroFare: false,
      pre: '사전 신청 없음 — 카운터 위탁',
      preNote: '공동운항편은 실제 운항사의 규정이 적용됩니다. 2026-12-17 통합 대한항공(아시아나 KE 통합) 기준이며, 통합 전 아시아나 규정과 다른 부분은 항공사 확인 필요.',
      feeNote: '별도 스포츠 수수료 없음 — 무료 위탁 허용량 초과 시 초과 수하물 요금만 부과',
      checkin: { term: '인천 T2', counter: 'A~D · D·F · G~J', sbd: '불가 — 골프백 등 특수 수하물은 일반 카운터(C 등)', cutoff: '국제선 60분 전 · 국내선 30분 전' },
      routes: {
        dom: { mode: 'weight', freeKg: 20, perKg: 2000, freeText: '국내선 일반석 20kg · 초과 1kg당 2,000원' },
        ne: { mode: 'piece', freeKg: 23, freePieces: 1, bandFee: 50000, extraPiece: 70000, extraNext: 100000, freeText: '일반석 23kg 1개 · 추가 가방 70,000원 · 24~32kg 50,000원' },
        sea: { mode: 'piece', freeKg: 23, freePieces: 1, bandFee: 75000, extraPiece: 100000, extraNext: 150000, freeText: '일반석 23kg 1개 · 추가 가방 100,000원 · 24~32kg 75,000원' },
        long: { mode: 'piece', freeKg: 23, freePieces: 1, bandFee: 100000, extraPiece: 130000, extraNext: 200000, freeText: '일반석 23kg 1개 · 추가 가방 130,000원 · 24~32kg 100,000원' },
        us: { mode: 'piece', freeKg: 23, freePieces: 2, bandFee: 100000, extraPiece: 200000, extraNext: 200000, freeText: '미주 출도착 일반석 23kg 2개 · 추가 가방 200,000원 · 24~32kg 100,000원' }
      },
      equip: {
        golf: { kind: 'waiver', fee: 0, maxSum: 292, pack: '전용 하드케이스(미사용 시 파손 보상 불가) · 골프채 기내 반입 금지',
          free: '포함 — 국제선(대한항공 운항편): 골프백+일반가방 합 23kg 이하 1개 · 23~32kg 1개+무게 초과 요금 · 32kg 초과 2개. 국내선은 일반석 20kg 안에 포함' },
        ski: { kind: 'waiver', fee: 0, maxSum: 292, pack: '전용 스키·보드 가방에 안전하게 포장',
          free: '포함 — 국제선 유예: 스키·보드 가방+일반가방 합 23kg 이하 1개 · 23~32kg 1개+무게 초과 · 32kg 초과 2개. 국내선은 일반석 20kg 안' },
        bike: { kind: 'piece', fee: 0, maxSum: 292, pack: '페달 분리 · 핸들 고정 · 완충재 내장 전용 하드케이스(동력 자전거 운송 불가)',
          free: '포함 — 자전거 1대 = 위탁 1개(일반석 국제선 1개·미주 2개, 국내선 20kg 안). 일반 가방을 함께 부치면 그만큼 개수·무게가 늘어납니다' },
        surf: { kind: 'piece', fee: 0, maxSum: 292, pack: '핀(Fin) 탈착 후 서핑보드 전용 가방 · 세 변 합 292cm 이하만 운송 가능',
          free: '포함 — 서프보드 가방 1개(가방 단위 요금, 위탁 1개로 간주). 일반석 국제선 무료 1개 안, 국내선 20kg 안' }
      }
    },
    {
      id: '7C', code: '7C', name: '제주항공', label: '제주항공', short: '제주항공',
      tag: '스포츠 수수료 온라인 25% 할인',
      maxSum: 292, maxKg: 32, zeroFare: true, zeroLabel: '베이직 0kg',
      pre: '온라인 사전 결제 가능(출발 24시간 전 15,000원) · 현장 결제 20,000원',
      preNote: '공항 카운터에서 특수 수하물(스포츠 수하물) 위탁 서약서를 작성합니다. 항공기 탑재 상황·노선·기상에 따라 위탁이 어려울 수 있습니다.',
      feeNote: '스포츠 용품 위탁 수수료 — 공항 현장 20,000원(USD 20) / 온라인 사전 결제 15,000원(USD 15), 1개·편도',
      checkin: { term: '인천 T1', counter: 'L13~L36', sbd: '불가 — 특가운임·초과·스포츠용품 등 특수 수하물', cutoff: '국제선 60분 전 · 국내선 30분 전' },
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, freeText: '스탠다드 15kg(BIZ LITE 30kg · 베이직 0kg) · 초과 1kg당 3,000원' },
        ne: { mode: 'weight', freeKg: 15, perKg: 15000, freeText: '스탠다드 15kg · 베이직 0kg · 일본·중국 1kg당 15,000원(2026-10-15부터)' },
        sea: { mode: 'weight', freeKg: 15, perKg: 21000, freeText: '스탠다드 15kg · 베이직 0kg · 동남아 1kg당 21,000원' },
        us: { mode: 'piece', freeKg: 23, freePieces: 1, bandFee: null, extraPiece: null, extraNext: null, freeText: '괌·사이판 스탠다드 1개 23kg(BIZ LITE 2개) — 초과 요금 항공사 확인 필요' }
      },
      equip: {
        golf: { kind: 'weight', fee: 0, maxSum: 292, pack: '전용 하드케이스(미사용 시 파손 보상 불가) · 골프채 기내 반입 금지',
          free: '포함 — 골프클럽은 스포츠 용품 수수료 미부과 품목. 무료 허용량(스탠다드 15kg·BIZ LITE 30kg) 안에서 부치고 초과 시 무게 요금만' },
        ski: { kind: 'weight', fee: 20000, feeOnline: 15000, maxSum: 292, pack: '전용 스키·보드 가방에 포장(가방 단위로 수수료 부과)',
          free: '무게 허용량 포함 + 스포츠 용품 위탁 수수료 별도(현장 20,000원 · 온라인 15,000원/개) · 초과 시 무게 요금 추가' },
        bike: { kind: 'weight', fee: 20000, feeOnline: 15000, maxSum: 292, pack: '페달 분리 · 핸들 고정 · 완충제 내장 전용 하드케이스(접이식 포함 1대 = 위탁 1개)',
          free: '무게 허용량 포함 + 스포츠 용품 위탁 수수료 별도(현장 20,000원 · 온라인 15,000원/개) · 초과 시 무게 요금 추가' },
        surf: { kind: 'weight', fee: 20000, feeOnline: 15000, maxSum: 292, pack: '보드 1개 = 위탁 1개 · 케이스 포함 세 변 합 292cm 이내 · 전용 가방',
          free: '무게 허용량 포함 + 스포츠 용품 위탁 수수료 별도(현장 20,000원 · 온라인 15,000원/개) · 초과 시 무게 요금 추가' }
      }
    },
    {
      id: 'LJ', code: 'LJ', name: '진에어', label: '진에어', short: '진에어',
      tag: '기본요금 10,000원 + 초과 요금',
      maxSum: 277, maxKg: 32, zeroFare: false,
      pre: '사전 신청 없음 — 공항 카운터 접수(기본요금 현장 징수)',
      preNote: '공식 규정은 스포츠 장비 32kg·세 변 합 277cm 이상은 위탁 불가로 안내합니다. 2026년 일부 안내는 292cm로 표기하므로 출발 전 항공사 확인 필요.',
      feeNote: '스포츠 장비 기본요금 10,000원/개(KRW 10,000 = USD 10 = JPY 1,000) + 무료 수하물 초과 시 초과 요금',
      checkin: { term: '인천 T2', counter: 'K·L열 · 셀프백드랍 F 카운터 05:00~20:00', sbd: '불가 — 골프백·스포츠장비 등 특수 수하물은 일반 카운터', cutoff: '국제선 50분 전 · 국내선 30분 전' },
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, freeText: '국내선 15kg · 공항 초과 1kg당 3,000원(사전 5kg 10,000원)' },
        ne: { mode: 'weight', freeKg: 15, perKg: 12000, freeText: '일본·중국 15kg · 공항 1kg당 12,000원(사전 5kg 45,000원)' },
        sea: { mode: 'weight', freeKg: 15, perKg: 18000, freeText: '동남아·몽골 15kg · 공항 1kg당 18,000원(사전 5kg 65,000원)' },
        us: { mode: 'piece', freeKg: 23, freePieces: 1, bandFee: null, extraPiece: 50000, extraNext: 50000, freeText: '괌 23kg 1개 · 개수 초과 1개당 50,000원 · 무게 초과 요금 항공사 확인 필요' }
      },
      equip: {
        golf: { kind: 'weight', fee: 0, maxSum: 277, pack: '전용케이스 또는 개별 포장(미포장 파손 보상 불가)',
          free: '포함 — 골프백은 기타 스포츠 장비(골프백 포함)로 별도 기본요금 없음. 무료 15kg 안에서 부치고 초과 시 무게 요금만' },
        ski: { kind: 'weight', fee: 10000, maxSum: 277, pack: '전용케이스 또는 개별 포장(미포장 파손 보상 불가) · 플레이트·보드 포함 시 적용',
          free: '무게 허용량 포함 + 스포츠 장비 기본요금 10,000원/개 + 초과 수하물 요금' },
        bike: { kind: 'weight', fee: 10000, maxSum: 277, pack: '전용케이스 또는 개별 포장(미포장 파손 보상 불가)',
          free: '무게 허용량 포함 + 스포츠 장비 기본요금 10,000원/개 + 초과 수하물 요금' },
        surf: { kind: 'weight', fee: 10000, maxSum: 277, pack: '전용케이스 또는 개별 포장(미포장 파손 보상 불가)',
          free: '무게 허용량 포함 + 스포츠 장비 기본요금 10,000원/개 + 초과 수하물 요금' }
      }
    },
    {
      id: 'TW', code: 'TW', name: '트리니티항공', label: '트리니티항공 (옛 티웨이)', short: '트리니티항공',
      tag: '옛 티웨이 · 특수 수하물 개당 20,000원',
      maxSum: 277, maxKg: 32, zeroFare: true, zeroLabel: '이벤트 0kg',
      pre: '사전 신청 없음 — 공항 카운터 접수(스킨스쿠버 장비만 사전 승인)',
      preNote: '모든 특수 수하물은 무료 위탁 허용 무게와 상관없이 별도 요금이 붙고, 허용 무게를 넘으면 초과 요금도 냅니다. 특수 수하물은 세 면의 합 277cm를 넘을 수 없습니다. 자전거는 편당 탑재 한도(국내선 골판지 20대·천 케이스 30대, 국제선 7대·15대)가 있습니다.',
      feeNote: '특수 수하물 요금 1개당 KRW 20,000(일본 출발 JPY 2,000 · USD 20 · EUR 20) — 국내선·국제선 동일',
      checkin: { term: '인천 T1', counter: 'A01~C34', sbd: '불가 — 특수 수하물·한 변 90cm 초과·초과 수하물', cutoff: '국제선 50분 전 · 국내선 30분 전' },
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, freeText: '스마트 15kg · 일반 20kg · 이벤트 0kg · 공항 초과 1kg당 3,000원' },
        ne: { mode: 'weight', freeKg: 15, perKg: 15000, freeText: '스마트 15kg · 일본·중국 단거리 1kg당 15,000원' },
        sea: { mode: 'weight', freeKg: 15, perKg: 20000, freeText: '스마트 15kg · 동남아 1kg당 20,000원' },
        long: { mode: 'weight', freeKg: 15, perKg: 30000, freeText: '스마트 15kg · 유럽·호주 1kg당 30,000원' }
      },
      equip: {
        golf: { kind: 'weight', fee: 0, maxSum: 203, pack: '전용 하드케이스(전용 포장용기) · 골프백은 일반 위탁 규정 적용',
          free: '일반 위탁 규정 — 트리니티항공 특수 수하물 품목(보드류·스킨스쿠버·자전거)에 없어 별도 요금 없음(스마트 15kg·일반 20kg·이벤트 0kg) · 일반 위탁 기준 203cm·32kg' },
        ski: { kind: 'weight', fee: 20000, maxSum: 277, pack: '전용 가방에 안전하게 포장(하드 케이스 권장)',
          free: '별도 — 무료 위탁 허용량과 상관없이 개당 20,000원 + 허용 무게 초과 시 초과 요금' },
        bike: { kind: 'weight', fee: 20000, maxSum: 277, pack: '페달 분리 · 핸들 고정 · 하드케이스 또는 카드보드 박스',
          free: '별도 — 무료 위탁 허용량과 상관없이 개당 20,000원 + 허용 무게 초과 시 초과 요금' },
        surf: { kind: 'weight', fee: 20000, maxSum: 277, pack: '전용 가방에 안전하게 포장(하드 케이스 권장)',
          free: '별도 — 무료 위탁 허용량과 상관없이 개당 20,000원 + 허용 무게 초과 시 초과 요금' }
      }
    },
    {
      id: 'BX', code: 'BX', name: '에어부산', label: '에어부산', short: '에어부산',
      tag: '스포츠 세트당 10,000원',
      maxSum: 203, maxKg: 32, zeroFare: true, zeroLabel: '특가·이벤트 0kg',
      pre: '사전 신청 없음 — 접수 시간이 걸려 여유 있게 일반 카운터로',
      preNote: '특수 수하물 접수는 시간이 걸릴 수 있어 여유 있는 수속을 권장합니다. 3면 합 203cm를 넘는 대형 수하물은 개당 10,000원이 별도로 붙고, 32kg·203cm를 넘으면 운송이 제한될 수 있어 예약센터 문의가 필요합니다. 미주 노선은 무료 수하물을 일반 1개 + 스포츠 장비 1개로 제한합니다.',
      feeNote: '스포츠 장비 세트당 10,000원(USD 10) — 편도 기준, 초과 수하물 요금 별도. 대형 수하물(3면 합 203cm 초과)도 개당 10,000원',
      checkin: { term: '인천 T2', counter: 'K·L열', sbd: '확인 필요 — 자동 위탁 운영 시간 미공개, 유인 카운터 권장', cutoff: '국제선 50분 전 · 국내선 30분 전' },
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, freeText: '실속·일반 15kg · 공항 초과 1kg당 3,000원(제주 노선 2,000원) · 특가·이벤트 0kg' },
        ne: { mode: 'weight', freeKg: 15, perKg: 12000, freeText: '일본 15kg · 1kg당 12,000원 · 중국 등 동북아 15,000원' },
        sea: { mode: 'weight', freeKg: 15, perKg: 18000, freeText: '동남아·몽골 15kg · 1kg당 18,000원 · 발리 21,000원' },
        us: { mode: 'piece', freeKg: 23, freePieces: 1, sportsFree: true, bandFee: 50000, extraPiece: 50000, extraNext: 50000, freeText: '괌 23kg 1개 + 스포츠 장비 1개 · 개수 초과 50,000원 · 23~32kg 50,000원' }
      },
      equip: {
        golf: { kind: 'weight', fee: 0, maxSum: 203, pack: '전용 하드케이스(미보관 골프채 파손 보상 불가) · 일반 캐리어 1개 + 골프백 1개 = 1세트',
          free: '포함 — 일반 수하물 1개 + 골프백 1개를 1세트로 보고 무료 허용량(15kg)에 합산 · 별도 특수 수수료 없음 · 203cm·32kg' },
        ski: { kind: 'weight', fee: 10000, maxSum: 203, pack: '전용 가방에 개별 포장(스키 1쌍+폴 1쌍+부츠 1쌍 = 1세트) · 미포장 시 접수 거절 가능',
          free: '무게 허용량(15kg) 합산 + 스포츠 장비 세트당 10,000원 별도 · 미주는 일반 1개 + 스포츠 1개' },
        bike: { kind: 'weight', fee: 10000, maxSum: 203, pack: '페달 분리 · 핸들 고정 · 완충재 내장 하드케이스에 개별 포장(자전거 1대 = 1세트)',
          free: '무게 허용량(15kg) 합산 + 스포츠 장비 세트당 10,000원 별도 · 미주는 일반 1개 + 스포츠 1개' },
        surf: { kind: 'weight', fee: 10000, maxSum: 203, pack: '전용 가방에 개별 포장 · 서프보드 1개(가장 긴 면 2.5m 미만) = 1세트',
          free: '무게 허용량(15kg) 합산 + 스포츠 장비 세트당 10,000원 별도 · 서프보드는 가장 긴 면 2.5m 미만만 탑재' }
      }
    },
    {
      id: 'ZE', code: 'ZE', name: '이스타항공', label: '이스타항공', short: '이스타항공',
      tag: '스포츠 용품 개당 20,000원 · 203cm',
      maxSum: 203, maxKg: 32, zeroFare: true, zeroLabel: '특가 0kg',
      pre: '사전 신청 없음 — 공항 카운터(스쿠버 다이빙 장비만 사전 승인)',
      preNote: '스포츠 용품은 무료 위탁 허용량과 상관없이 별도 운임이 붙고, 허용량을 넘으면 초과 요금도 냅니다. 특수 수하물의 세 변 합은 203cm, 32kg을 넘을 수 없습니다.',
      feeNote: '스포츠 용품 20,000원(USD 20 · JPY 2,000 · TWD 600) — 1개·편도, 세 변 합 203cm·32kg 이하',
      checkin: { term: '인천 T1', counter: 'F19~G13', sbd: '불가 — 골프클럽·특수 수하물·무료 수하물 초과', cutoff: '국제선 60분 전 · 국내선 30분 전' },
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, freeText: '국내선 15kg · 공항 초과 1kg당 3,000원' },
        ne: { mode: 'weight', freeKg: 15, perKg: 15000, freeText: '일본 15kg · 1kg당 15,000원 · 중국·대만·홍콩 등 18,000원' },
        sea: { mode: 'weight', freeKg: 15, perKg: 20000, freeText: '동남아 15kg · 1kg당 20,000원 · 사전 구매 10kg 130,000원' }
      },
      equip: {
        golf: { kind: 'weight', fee: 0, maxSum: 203, pack: '전용 하드케이스 또는 Box에 견고히 포장(미포장 시 접수 거절·보상 불가)',
          free: '일반 위탁 — 이스타항공 스포츠 용품 품목(자전거·서프보드·스키·스노보드·스쿠버)에 없어 별도 요금 없음(할인·일반 15kg·특가 0kg) · 203cm·32kg' },
        ski: { kind: 'weight', fee: 20000, maxSum: 203, pack: '전용케이스 또는 Box에 견고히 포장(하드케이스 없으면 접수 거절·보상 불가)',
          free: '별도 — 무료 허용량과 상관없이 개당 20,000원 + 허용량 초과 시 초과 요금 · 203cm·32kg' },
        bike: { kind: 'weight', fee: 20000, maxSum: 203, pack: '전용케이스 또는 Box에 견고히 포장(접이식 자전거 포함 1대)',
          free: '별도 — 무료 허용량과 상관없이 개당 20,000원 + 허용량 초과 시 초과 요금 · 203cm·32kg' },
        surf: { kind: 'weight', fee: 20000, maxSum: 203, pack: '전용케이스 또는 Box에 견고히 포장',
          free: '별도 — 무료 허용량과 상관없이 개당 20,000원 + 허용량 초과 시 초과 요금 · 203cm·32kg' }
      }
    },
    {
      id: 'RS', code: 'RS', name: '에어서울', label: '에어서울', short: '에어서울',
      tag: '스포츠 장비 개당 20,000원 · 277cm',
      maxSum: 277, maxKg: 30, zeroFare: true, zeroLabel: '특가 0kg',
      pre: '사전 신청 없음 — 공항 카운터',
      preNote: '스포츠 장비는 무료 위탁 허용량과 상관없이 별도 수수료가 붙고, 무료 허용량을 넘으면 초과 요금도 부과됩니다. 세 면의 합 277cm를 넘으면 위탁할 수 없고, 위탁수하물 1개는 30kg을 넘을 수 없습니다.',
      feeNote: '스포츠 장비 20,000원/개(JPY 2,000 · CNY 140 · USD 20) — 초과 수하물 요금 별도',
      checkin: { term: '인천 T2', counter: 'K·L열 · 셀프백드랍 F 카운터 04:30~12:30', sbd: '불가 — 특수 수하물·초과 수하물·유아 동반(일반석 탑승권만)', cutoff: '국제선 60분 전 · 국내선 30분 전' },
      routes: {
        dom: { mode: 'weight', freeKg: 15, perKg: 3000, freeText: '국내선 전 운임 15kg · 공항 초과 1kg당 3,000원' },
        ne: { mode: 'weight', freeKg: 10, perKg: 12000, freeText: '국제선 정규·할인 10kg(특가 0kg) · 일본 1kg당 12,000원 · 중국 15,000원' },
        sea: { mode: 'weight', freeKg: 10, perKg: 18000, freeText: '국제선 정규·할인 10kg(특가 0kg) · 동남아 1kg당 18,000원' }
      },
      equip: {
        golf: { kind: 'weight', fee: 0, maxSum: 277, pack: '전용 하드케이스(미보관 골프채 파손 보상 불가) · 277cm 초과 시 위탁 불가',
          free: '포함 — 골프백은 무료 수하물 허용량 안에서 별도 요금 없음(국내선 15kg · 국제선 정규·할인 10kg · 특가 0kg) · 277cm·30kg' },
        ski: { kind: 'weight', fee: 20000, maxSum: 277, pack: '스포츠 장비 포장 기준(전용 케이스) · 277cm 초과 시 위탁 불가',
          free: '무게 허용량 포함 + 스포츠 장비 개당 20,000원 별도 + 초과 수하물 요금 · 277cm·30kg' },
        bike: { kind: 'weight', fee: 20000, maxSum: 277, pack: '스포츠 장비 포장 기준(전용 케이스) · 277cm 초과 시 위탁 불가',
          free: '무게 허용량 포함 + 스포츠 장비 개당 20,000원 별도 + 초과 수하물 요금 · 277cm·30kg' },
        surf: { kind: 'weight', fee: 20000, maxSum: 277, pack: '스포츠 장비 포장 기준(전용 케이스) · 277cm 초과 시 위탁 불가',
          free: '무게 허용량 포함 + 스포츠 장비 개당 20,000원 별도 + 초과 수하물 요금 · 277cm·30kg' }
      }
    },
    {
      id: 'YP', code: 'YP', name: '에어프레미아', label: '에어프레미아', short: '에어프레미아',
      tag: '골프·스키 수수료 없음 · 292cm',
      maxSum: 292, maxKg: 32, zeroFare: false,
      pre: '사전 신청 없음 — 탑승수속 시 특수 수하물 운송 서약서 작성',
      preNote: '국내선은 운항하지 않습니다. 골프백·스노보드·스노우스키는 별도 취급수수료가 없고, 그 밖의 스포츠 장비(서핑보드·자전거 등)는 무료 허용량과 상관없이 취급수수료 10,000원이 붙습니다. 탑승수속에서 특수 수하물 운송 서약서를 씁니다.',
      feeNote: '골프백·스노보드·스키는 별도 수수료 없음 · 서핑보드·자전거 등은 1개당 취급수수료 10,000원(USD 10)',
      checkin: { term: '인천 T1', counter: 'C05~C32 · 셀프백드랍 C 카운터(출발 3시간 30분 전~1시간 전)', sbd: '불가 — 골프채·특수 수하물·무료 수하물 초과', cutoff: '국제선 60분 전' },
      routes: {
        ne: { mode: 'piece', freeKg: 23, freePieces: 1, bandFee: null, extraPiece: null, extraNext: null, freeText: '일반 이코노미 23kg 1개(라이트 등 운임별 15kg 등 상이 — e-티켓 확인) · 초과 요금은 구간별 항공사 확인 필요' },
        sea: { mode: 'piece', freeKg: 23, freePieces: 1, bandFee: null, extraPiece: null, extraNext: null, freeText: '일반 이코노미 23kg 1개(운임별 상이 — e-티켓 확인) · 초과 요금은 구간별 항공사 확인 필요' },
        long: { mode: 'piece', freeKg: 23, freePieces: 1, bandFee: null, extraPiece: null, extraNext: null, freeText: '일반 이코노미 23kg 1개(운임별 상이 — e-티켓 확인) · 초과 요금은 구간별 항공사 확인 필요' },
        us: { mode: 'piece', freeKg: 23, freePieces: 1, bandFee: null, extraPiece: null, extraNext: null, freeText: '일반 이코노미 23kg 1개(운임별 상이 — e-티켓 확인) · 초과 요금은 구간별 항공사 확인 필요' }
      },
      equip: {
        golf: { kind: 'waiver', fee: 0, maxSum: 292, pack: '전용 하드케이스 또는 내부 완충제가 있는 상자 · 특수 수하물 운송 서약서',
          free: '포함 — 골프백 1개 + 일반가방 1개 무게 합이 해당 클래스 무료 1개 무게(23kg): 23kg 이하 1개 · 32kg 이하 1개+무게 초과 요금 · 32~45kg 2개 · 별도 수수료 없음' },
        ski: { kind: 'waiver', fee: 0, maxSum: 292, pack: '전용 하드케이스 또는 내부 완충제가 있는 상자 · 특수 수하물 운송 서약서',
          free: '포함 — 스노보드·스노우스키는 골프백과 같은 합산 규정(일반가방과 합 23kg 이하 1개 · 32kg 이하 무게 초과 요금 · 32~45kg 2개) · 별도 수수료 없음' },
        bike: { kind: 'piece', fee: 10000, maxSum: 292, pack: '핸들 고정 · 페달 제거 · 완충제 내장 전용 케이스 또는 종이박스(전동 자전거·호버보드 반입 불가)',
          free: '무료 허용량 포함(위탁 1개) + 취급수수료 10,000원 별도 · 세 변 합 292cm 이내 크기 초과 요금 없음' },
        surf: { kind: 'piece', fee: 10000, maxSum: 292, pack: '전용 하드케이스 또는 내부 완충제가 있는 상자 · 특수 수하물 운송 서약서',
          free: '무료 허용량 포함(위탁 1개) + 취급수수료 10,000원 별도 · 세 변 합 292cm 이내 크기 초과 요금 없음' }
      }
    }
  ];

  var HAS = Object.prototype.hasOwnProperty;

  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0kg]/g, '');
    if (!text) return 0;
    var n = parseFloat(text);
    return isFinite(n) ? n : 0;
  }

  function clampKg(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    var n = toNumber(value);
    if (!isFinite(n)) n = fallback;
    if (n < 0) n = 0;
    if (n > MAX_KG) n = MAX_KG;
    return Math.round(n * 10) / 10;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatWon(n) {
    var value = Math.round(toNumber(n));
    var sign = value < 0 ? '-' : '';
    return sign + String(Math.abs(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  function formatKg(n) {
    var v = Math.round(toNumber(n) * 10) / 10;
    return (v === Math.round(v) ? String(Math.round(v)) : v.toFixed(1)) + 'kg';
  }

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function airlineById(id) { return byId(AIRLINES, id) || AIRLINES[0]; }
  function equipById(id) { return byId(EQUIPS, id) || EQUIPS[0]; }
  function routeById(id) { return byId(ROUTES, id) || ROUTES[1]; }

  function routesForAirline(airlineId) {
    var a = airlineById(airlineId);
    var out = [];
    for (var i = 0; i < ROUTES.length; i++) if (HAS.call(a.routes, ROUTES[i].id)) out.push(ROUTES[i]);
    return out;
  }

  function normalizeCond(input) {
    var src = input || {};
    var a = airlineById(String(src.airline || DEFAULTS.airline));
    var e = equipById(String(src.equip || DEFAULTS.equip));
    var r = routeById(String(src.route || DEFAULTS.route));
    return {
      airline: a.id,
      equip: e.id,
      route: r.id,
      equipKg: clampKg(src.equipKg, DEFAULTS.equipKg),
      bagKg: clampKg(src.bagKg, DEFAULTS.bagKg),
      zeroFare: a.zeroFare ? !!src.zeroFare : false
    };
  }

  function limitText(a, e, equipId) {
    var eid = equipId || e.id;
    var sum = (e.maxSum !== null && e.maxSum !== undefined) ? e.maxSum : a.maxSum;
    var special = '';
    if (a.id === 'BX' && eid === 'surf') special = ' (가장 긴 면 2.5m 미만)';
    if (a.id === 'BX' && (eid === 'ski' || eid === 'bike')) special = ' (203cm 초과 시 대형 수수료 10,000원)';
    return sum + 'cm' + special + ' · ' + a.maxKg + 'kg';
  }

  /* ================================================================ 평가 */
  function evaluate(input) {
    var cond = normalizeCond(input);
    var a = airlineById(cond.airline);
    var e = equipById(cond.equip);
    var r = routeById(cond.route);
    var E = a.equip[e.id];
    var R = a.routes[r.id];

    var res = {
      valid: false, cond: cond, airline: a, equip: e, route: r, equipData: E, routeData: R,
      fee: 0, feeOnline: null, overage: 0, overageKnown: true,
      total: 0, tone: 'need', badge: '', headline: '', desc: '',
      overNote: '', overLabel: '', pieces: 0, excessKg: 0,
      limitText: limitText(a, E, e.id), freeText: E.free, packText: E.pack,
      preText: a.pre, preNote: a.preNote, feeNote: '', checkin: a.checkin
    };

    if (!R) {
      res.badge = '운항 여부 확인 필요';
      res.headline = a.short + ' · ' + e.label + ' · ' + r.label;
      res.desc = (a.id === 'YP' && r.id === 'dom') ? '에어프레미아는 국내선을 운항하지 않습니다 — 국제선 노선을 선택하세요.' : (a.short + ' — 이 노선은 운항하지 않거나 수하물 안내를 확인하지 못했습니다. 운항 여부와 규정을 항공사에서 확인하세요.');
      res.overLabel = '확인 필요';
      return res;
    }

    res.valid = true;
    res.fee = E.fee || 0;
    res.feeOnline = (E.feeOnline !== undefined && E.feeOnline !== null) ? E.feeOnline : null;

    var zero = cond.zeroFare && a.zeroFare;
    var eqKg = cond.equipKg;
    var bagKg = cond.bagKg;
    var totalKg = Math.round((eqKg + bagKg) * 10) / 10;
    var overage = 0;
    var overageKnown = true;
    var overNote = '';
    var pieces = 0;
    var excessKg = 0;

    /* 가방 1개 무게 상한 초과 → 운송 불가 안내 */
    if (eqKg > a.maxKg || bagKg > a.maxKg) {
      res.valid = false;
      res.badge = formatKg(a.maxKg) + ' 초과 — 나눠 포장';
      res.headline = a.short + ' · ' + e.label + ' — 장비 ' + formatKg(eqKg) + ' / 동반 가방 ' + formatKg(bagKg);
      res.desc = '가방 1개가 ' + formatKg(a.maxKg) + '를 넘으면 위탁할 수 없어 나눠 포장해야 합니다(최대 ' + res.limitText + '). 무게를 고치거나 장비를 나눠 접수하세요.';
      res.overage = null; res.overageKnown = false; res.total = null;
      res.overLabel = '운송 불가';
      return res;
    }

    if (R.mode === 'weight') {
      var freeKg = zero ? 0 : R.freeKg;
      excessKg = Math.max(0, Math.round((totalKg - freeKg) * 10) / 10);
      overage = excessKg * R.perKg;
      pieces = 1;
      overNote = excessKg > 0
        ? '무료 ' + formatKg(freeKg) + ' 초과 ' + formatKg(excessKg) + ' × ' + formatWon(R.perKg)
        : '무료 허용량 ' + formatKg(freeKg) + ' 안';
      res.overLabel = excessKg > 0 ? '무게 초과 ' + formatKg(excessKg) : '무료 허용량 안';
      res.freeKg = freeKg;
      res.perKg = R.perKg;
    } else if (E.kind === 'waiver') {
      /* 대한항공·에어프레미아 국제선 유예 — 장비 가방 1 + 일반 가방 1 합산 */
      var wFree = zero ? 0 : R.freeKg;
      var freePieces = zero ? 0 : R.freePieces;
      pieces = 1;
      if (totalKg <= wFree) {
        overage = 0;
        overNote = '장비+일반가방 합 ' + formatKg(totalKg) + ' — 무료 ' + formatKg(wFree) + ' 이하로 위탁 1개';
        res.overLabel = '무료 허용량 안';
      } else if (totalKg <= 32) {
        if (R.bandFee === null || R.bandFee === undefined) {
          overageKnown = false;
          overNote = '합 ' + formatKg(totalKg) + ' — ' + formatKg(wFree) + ' 초과(32kg 이하) 무게 초과 요금은 항공사 확인 필요';
          res.overLabel = '무게 초과 — 확인 필요';
        } else {
          overage = R.bandFee;
          overNote = '장비+일반가방 합 ' + formatKg(totalKg) + '(' + formatKg(wFree) + ' 초과~32kg) — 위탁 1개로 보고 무게 초과 요금 ' + formatWon(R.bandFee);
          res.overLabel = '무게 초과 ' + formatKg(Math.round((totalKg - wFree) * 10) / 10) + ' 구간';
        }
      } else if (totalKg <= 45) {
        pieces = 2;
        var needExtra = Math.max(0, pieces - freePieces);
        var wExtra = 0, wExtraKnown = true, wExtraNote = '';
        if (needExtra > 0) {
          if (R.extraPiece === null || R.extraPiece === undefined) {
            wExtraKnown = false; wExtraNote = '추가 1개 요금은 항공사 확인 필요';
          } else {
            wExtra = R.extraPiece * needExtra;
            wExtraNote = '추가 수하물 ' + needExtra + '개 × ' + formatWon(R.extraPiece);
          }
        }
        var wBandCount = (eqKg > wFree ? 1 : 0) + (bagKg > wFree ? 1 : 0);
        var wBand = 0, wBandKnown = true, wBandNote = '';
        if (wBandCount > 0) {
          if (R.bandFee === null || R.bandFee === undefined) {
            wBandKnown = false; wBandNote = formatKg(wFree) + ' 초과 가방 ' + wBandCount + '개 무게 요금은 항공사 확인 필요';
          } else {
            wBand = wBandCount * R.bandFee;
            wBandNote = formatKg(wFree) + ' 초과 가방 ' + wBandCount + '개 × ' + formatWon(R.bandFee);
          }
        }
        overageKnown = wExtraKnown && wBandKnown;
        overage = overageKnown ? (wExtra + wBand) : null;
        var parts = [wExtraNote, wBandNote].filter(function (x) { return !!x; });
        overNote = '합 ' + formatKg(totalKg) + ' — 2개로 간주(가방마다 ' + formatKg(a.maxKg) + ' 이하 분리 포장)' + (parts.length ? ' · ' + parts.join(' · ') : ' · 무료 위탁 ' + freePieces + '개 안');
        res.overLabel = overageKnown ? (overage > 0 ? '2개로 간주 · 추가 ' + formatWon(overage) : '2개로 간주 · 무료') : '2개로 간주 — 확인 필요';
      } else {
        res.valid = false;
        res.badge = '합 ' + formatKg(totalKg) + ' — 항공사 확인 필요';
        res.headline = a.short + ' · ' + e.label + ' — 장비 ' + formatKg(eqKg) + ' + 일반가방 ' + formatKg(bagKg) + ' = ' + formatKg(totalKg);
        res.desc = '장비와 일반가방을 합친 무게가 45kg을 넘습니다. 3개 이상으로 간주되거나 운송이 제한될 수 있으니 항공사 예약센터에 확인하세요.';
        res.overage = null; res.overageKnown = false; res.total = null;
        res.overLabel = '항공사 확인 필요';
        return res;
      }
      res.freeKg = wFree;
    } else {
      /* piece 모드 — 장비 1개(또는 1대) = 위탁 1개, 일반 가방은 따로 1개 */
      var basePieces = zero ? 0 : R.freePieces;
      var freeP = basePieces + (R.sportsFree ? 1 : 0);
      var bagCount = bagKg > 0 ? 1 : 0;
      pieces = 1 + bagCount;
      var extraCount = Math.max(0, pieces - freeP);
      var extraFee = 0;
      var extraKnown = true;
      var extraNote = '';
      if (extraCount > 0) {
        if (R.extraPiece === null || R.extraPiece === undefined) {
          extraKnown = false;
          extraNote = '무료 ' + freeP + '개 초과 ' + extraCount + '개 — 추가 수하물 요금 항공사 확인 필요';
        } else {
          extraFee = R.extraPiece + Math.max(0, extraCount - 1) * (R.extraNext === null || R.extraNext === undefined ? R.extraPiece : R.extraNext);
          extraNote = '무료 ' + freeP + '개 초과 ' + extraCount + '개 × ' + formatWon(R.extraPiece);
        }
      }
      var bandCount = 0;
      if (eqKg > R.freeKg) bandCount += 1;
      if (bagKg > R.freeKg) bandCount += 1;
      var bandFee = 0;
      var bandKnown = true;
      var bandNote = '';
      if (bandCount > 0) {
        if (R.bandFee === null || R.bandFee === undefined) {
          bandKnown = false;
          bandNote = formatKg(Math.max(eqKg, bagKg)) + ' 가방 무게 초과(' + formatKg(R.freeKg) + ' 초과) — 무게 초과 요금 항공사 확인 필요';
        } else {
          bandFee = bandCount * R.bandFee;
          bandNote = formatKg(R.freeKg) + ' 초과 가방 ' + bandCount + '개 × ' + formatWon(R.bandFee);
        }
      }
      overageKnown = extraKnown && bandKnown;
      overage = overageKnown ? (extraFee + bandFee) : null;
      overNote = [extraNote, bandNote].filter(function (s) { return !!s; }).join(' · ') || ('무료 위탁 ' + freeP + '개 · ' + formatKg(R.freeKg) + ' 안');
      res.overLabel = extraCount > 0 && bandCount > 0 ? '개수 초과 + 무게 초과'
        : extraCount > 0 ? '개수 초과 ' + extraCount + '개'
        : bandCount > 0 ? '무게 초과 가방 ' + bandCount + '개' : '무료 허용량 안';
      res.freePieces = freeP;
      res.freeKg = R.freeKg;
    }
    res.pieces = pieces;
    res.excessKg = excessKg;
    res.overageKnown = overageKnown;
    res.overage = overageKnown ? overage : null;
    res.overNote = overNote;

    var fee = res.fee;
    res.total = overageKnown ? fee + overage : null;

    var tripNote = '';
    if (res.feeOnline !== null) tripNote = ' (온라인 사전 결제 ' + formatWon(res.feeOnline) + ')';

    /* 배지·톤 */
    if (!overageKnown) {
      res.tone = 'need';
      res.badge = (fee > 0 ? '별도 수수료 ' + formatWon(fee) + ' + 초과 요금 확인 필요' : '초과 요금 항공사 확인 필요');
    } else if (res.total === 0) {
      res.tone = 'ok';
      res.badge = '추가 요금 없음 — 무료 위탁 허용량 안';
    } else {
      res.tone = 'info';
      res.badge = '예상 추가 요금 ' + formatWon(res.total) + (tripNote ? tripNote : '');
    }

    var head = a.short + ' · ' + e.label + ' · ' + r.label + ' — ';
    var wtext = '장비 ' + formatKg(eqKg) + (bagKg > 0 ? ' + 동반 가방 ' + formatKg(bagKg) : '') + ' = ' + formatKg(totalKg);
    if (!overageKnown) {
      res.headline = head + wtext + '. ' + overNote + '.';
    } else if (res.total === 0) {
      res.headline = head + wtext + '. 별도 특수수하물 수수료 ' + formatWon(fee) + ', 초과 수하물 요금 0원 — 추가 요금 없이 부칠 수 있습니다.';
    } else if (fee > 0 && overage > 0) {
      res.headline = head + wtext + '. 별도 특수수하물 수수료 ' + formatWon(fee) + tripNote + ' + 초과 수하물 요금 ' + formatWon(overage) + ' = ' + formatWon(res.total) + '.';
    } else if (fee > 0) {
      res.headline = head + wtext + '. 별도 특수수하물 수수료 ' + formatWon(fee) + tripNote + ' — 무게는 무료 허용량 안이라 초과 요금은 없습니다.';
    } else {
      res.headline = head + wtext + '. 별도 특수수하물 수수료는 없고 초과 수하물 요금 ' + formatWon(overage) + '이 붙습니다.';
    }

    res.desc = '무료 위탁 ' + (zero ? '0kg 운임 기준 — ' : '') + R.freeText + ' · 한도 ' + res.limitText + ' · ' + a.pre + '. ' + wtext + ' 기준(편도 1명). ' + overNote + '.';
    return res;
  }

  /* ================================================================ 요약 텍스트 */
  function summaryText(input) {
    var r = evaluate(input);
    var lines = [];
    lines.push('[이륙보드] ' + r.airline.short + ' · ' + r.equip.label + ' · ' + r.route.label);
    if (!r.valid) {
      lines.push(r.badge + ' — ' + r.desc);
      lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/special-baggage.html');
      return lines.join('\n');
    }
    lines.push('장비 ' + formatKg(r.cond.equipKg) + ' + 동반 가방 ' + formatKg(r.cond.bagKg) + (r.cond.zeroFare ? ' · 무료 0kg 운임' : ''));
    if (r.overageKnown) {
      lines.push('예상 추가 요금(편도 1명): ' + formatWon(r.total) + ' (별도 특수수하물 수수료 ' + formatWon(r.fee) + (r.feeOnline !== null ? ', 온라인 ' + formatWon(r.feeOnline) : '') + ' + 초과 수하물 요금 ' + formatWon(r.overage) + ')');
    } else {
      lines.push('예상 추가 요금(편도 1명): 별도 특수수하물 수수료 ' + formatWon(r.fee) + ' + 초과 수하물 요금 항공사 확인 필요');
    }
    lines.push('초과: ' + r.overNote);
    lines.push('무료 위탁: ' + r.freeText);
    lines.push('한도: ' + r.limitText + ' · 포장: ' + r.packText);
    lines.push('사전 신청: ' + r.preText);
    lines.push('체크인: ' + r.checkin.term + ' ' + r.checkin.counter + ' · ' + r.checkin.sbd + ' · ' + r.checkin.cutoff);
    lines.push('기준일 ' + UPDATED + ' · 공식 안내를 확인한 참고값 · airpick-kr.github.io/special-baggage.html');
    return lines.join('\n');
  }

  /* ================================================================ 결과 HTML */
  function resultHTML(res) {
    if (!res) return '';
    if (!res.valid && (res.total === undefined || res.total === null)) {
      return '<div class="sb__top sb__top--need"><span class="sb__badge sb__badge--need">' + esc(res.badge) + '</span>' +
        '<p class="sb__headline">' + esc(res.headline) + '</p>' +
        '<p class="sb__desc">' + esc(res.desc) + '</p></div>';
    }
    var a = res.airline, e = res.equip, c = res.checkin;
    var out = '<div class="sb__top sb__top--' + res.tone + '">';
    out += '<span class="sb__badge sb__badge--' + res.tone + '">' + esc(res.badge) + '</span>';
    out += '<p class="sb__headline">' + esc(res.headline) + '</p>';
    out += '<p class="sb__desc">' + esc(res.desc) + '</p>';
    out += '<ul class="sb__numbers">';
    out += '<li><span>예상 추가 요금 (편도 1명)</span><strong>' + (res.total === null ? '확인 필요' : esc(formatWon(res.total))) + '</strong><em>' +
      (res.total === null ? '초과 요금은 항공사 확인' : (res.total === 0 ? '추가 요금 없음' : (res.feeOnline !== null ? '온라인 사전 결제 시 ' + esc(formatWon(res.total - res.fee + res.feeOnline)) : '별도 수수료 + 초과 수하물 요금'))) + '</em></li>';
    out += '<li><span>별도 특수수하물 수수료</span><strong>' + esc(formatWon(res.fee)) + '</strong><em>' +
      (res.fee > 0 ? (res.feeOnline !== null ? '1개·편도 · 온라인 ' + esc(formatWon(res.feeOnline)) : '1개·편도 · 현장 결제') : '별도 수수료 없음') + '</em></li>';
    out += '<li><span>초과 수하물 요금</span><strong>' + (res.overageKnown ? esc(formatWon(res.overage)) : '확인 필요') + '</strong><em>' + esc(res.overLabel) + '</em></li>';
    out += '<li><span>최대 규격</span><strong>' + esc(res.limitText) + '</strong><em>세 변의 합 · 가방 1개 무게</em></li>';
    out += '</ul>';

    out += '<ul class="sb__facts">';
    out += '<li class="sb__fact"><span class="sb__fact-k">무료 위탁 포함</span><span class="sb__fact-v">' + esc(res.freeText) + '</span></li>';
    out += '<li class="sb__fact"><span class="sb__fact-k">별도 수수료</span><span class="sb__fact-v">' + esc(a.feeNote) + '</span></li>';
    out += '<li class="sb__fact"><span class="sb__fact-k">포장·하드케이스</span><span class="sb__fact-v">' + esc(res.packText) + '</span></li>';
    out += '<li class="sb__fact"><span class="sb__fact-k">사전 신청</span><span class="sb__fact-v">' + esc(res.preText) + '</span></li>';
    out += '<li class="sb__fact"><span class="sb__fact-k">체크인 카운터</span><span class="sb__fact-v">' + esc(c.term + ' · ' + c.counter + ' · 셀프백드랍 ' + c.sbd + ' · 마감 ' + c.cutoff) + '</span></li>';
    out += '<li class="sb__fact"><span class="sb__fact-k">초과 계산</span><span class="sb__fact-v">' + esc(res.overNote) + '</span></li>';
    out += '</ul>';

    out += '<p class="sb__foot">기준일 ' + esc(UPDATED) + ' · ' + esc(a.label) + ' 공식 수하물 안내 확인값 · ' + esc(a.preNote) + '</p>';
    out += '</div>';
    return out;
  }

  function routeOptionsHTML(airlineId) {
    var list = routesForAirline(airlineId);
    var out = '';
    for (var i = 0; i < list.length; i++) out += '<option value="' + esc(list[i].id) + '">' + esc(list[i].label) + '</option>';
    return out;
  }

  /* ================================================================ 저장 */
  function serializeCond(cond) {
    return JSON.stringify({ v: VERSION, cond: normalizeCond(cond) });
  }
  function parseCond(raw) {
    if (!raw) return null;
    try {
      var obj = JSON.parse(raw);
      if (!obj || obj.v !== VERSION || !obj.cond) return null;
      return normalizeCond(obj.cond);
    } catch (e) { return null; }
  }

  /* ================================================================ 화면 연결 */
  var state = { cond: normalizeCond(null) };
  var lastRes = null;
  var filteredEquip = 'golf';

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function store() { try { return g.localStorage || null; } catch (e) { return null; } }

  function setStatus(msg) {
    var node = el('sb-copy-status');
    if (node) node.textContent = msg || '';
  }
  function save() {
    var s = store();
    if (!s) return;
    try { s.setItem(KEY, serializeCond(state.cond)); } catch (e) { /* 저장이 막힌 브라우저에서는 조용히 넘어갑니다. */ }
  }
  function load() {
    var s = store();
    if (!s) return null;
    try { return parseCond(s.getItem(KEY)); } catch (e) { return null; }
  }

  function condInput() {
    return { airline: state.cond.airline, equip: state.cond.equip, route: state.cond.route,
      equipKg: state.cond.equipKg, bagKg: state.cond.bagKg, zeroFare: state.cond.zeroFare };
  }
  function rebuildRoutes() {
    var rsel = el('sb-route');
    if (!rsel) return;
    rsel.innerHTML = routeOptionsHTML(state.cond.airline);
    rsel.value = state.cond.route;
  }
  function syncDomCond() {
    var asel = el('sb-airline'); if (asel) asel.value = state.cond.airline;
    var esel = el('sb-equip'); if (esel) esel.value = state.cond.equip;
    var ek = el('sb-equip-kg'); if (ek) ek.value = String(state.cond.equipKg);
    var bk = el('sb-bag-kg'); if (bk) bk.value = String(state.cond.bagKg);
    var zf = el('sb-zero'); if (zf) { zf.checked = !!state.cond.zeroFare; zf.disabled = !airlineById(state.cond.airline).zeroFare; }
    rebuildRoutes();
  }
  function render() {
    lastRes = evaluate(condInput());
    var box = el('sb-result');
    if (box) box.innerHTML = resultHTML(lastRes);
    var reset = el('sb-reset');
    if (reset) reset.disabled = !(state.cond.airline !== DEFAULTS.airline || state.cond.equip !== DEFAULTS.equip ||
      state.cond.route !== DEFAULTS.route || state.cond.equipKg !== DEFAULTS.equipKg ||
      state.cond.bagKg !== DEFAULTS.bagKg || state.cond.zeroFare !== DEFAULTS.zeroFare);
  }
  function readForm() {
    var ap = el('sb-airline'); if (ap) state.cond.airline = ap.value;
    var eq = el('sb-equip'); if (eq) state.cond.equip = eq.value;
    var rt = el('sb-route'); if (rt) state.cond.route = rt.value;
    var ek = el('sb-equip-kg'); if (ek) state.cond.equipKg = ek.value;
    var bk = el('sb-bag-kg'); if (bk) state.cond.bagKg = bk.value;
    var zf = el('sb-zero'); if (zf) state.cond.zeroFare = zf.checked;
    state.cond = normalizeCond(state.cond);
  }
  function onAirlineChange() {
    var ap = el('sb-airline');
    if (ap) state.cond.airline = ap.value;
    var a = airlineById(state.cond.airline);
    if (!HAS.call(a.routes, state.cond.route)) {
      var avail = routesForAirline(a.id);
      state.cond.route = avail.length ? avail[0].id : state.cond.route;
    }
    state.cond = normalizeCond(state.cond);
    syncDomCond();
    save();
    setStatus('');
    render();
  }
  function onEquipChange() {
    var prev = equipById(state.cond.equip);
    var esel = el('sb-equip');
    if (esel) state.cond.equip = esel.value;
    var next = equipById(state.cond.equip);
    var ek = el('sb-equip-kg');
    if (ek && (toNumber(ek.value) === prev.defaultKg || ek.value === '')) { ek.value = String(next.defaultKg); state.cond.equipKg = next.defaultKg; }
    state.cond = normalizeCond(state.cond);
    syncDomCond();
    save();
    setStatus('');
    render();
  }
  function onFormChange() {
    readForm();
    syncDomCond();
    save();
    setStatus('');
    render();
  }
  function resetCond() {
    state.cond = normalizeCond(DEFAULTS);
    syncDomCond();
    filterEquip(state.cond.equip);
    save();
    render();
    setStatus('기본 조건(대한항공 · 골프백 · 국제선 일본·중국·동북아 · 14kg + 12kg)으로 되돌렸습니다.');
  }
  function copySummary() {
    var text = summaryText(condInput());
    function done(ok) {
      setStatus(ok ? '특수수하물 요금 비교 결과를 복사했습니다.' : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }
  function shareSummary() {
    var text = summaryText(condInput());
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과를 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '이륙보드 특수수하물 요금·규격 비교', text: text }, done);
    } else copySummary();
  }

  /* 장비별 비교표 필터(#compare) */
  function filterEquip(id, scroll) {
    var e = equipById(String(id || 'golf'));
    filteredEquip = e.id;
    if (typeof document === 'undefined' || !document.querySelectorAll) return;
    var cards = document.querySelectorAll('[data-sb-equip]');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].getAttribute('data-sb-equip') === e.id) cards[i].removeAttribute('hidden');
      else cards[i].setAttribute('hidden', 'hidden');
    }
    var btns = document.querySelectorAll('[data-sb-filter]');
    for (var j = 0; j < btns.length; j++) {
      btns[j].setAttribute('aria-pressed', btns[j].getAttribute('data-sb-filter') === e.id ? 'true' : 'false');
    }
    var note = el('sb-filter-note');
    if (note) note.textContent = e.label + ' — 항공사 8곳의 무료 위탁 포함 여부·별도 수수료·최대 규격·포장·사전 신청 비교';
  }
  function pickEquip(id, scrollToCalc) {
    var e = equipById(String(id || 'golf'));
    state.cond.equip = e.id;
    state.cond.equipKg = e.defaultKg;
    state.cond = normalizeCond(state.cond);
    syncDomCond();
    save();
    filterEquip(e.id);
    render();
    setStatus('');
    if (typeof document !== 'undefined' && scrollToCalc) {
      var target = el('special-baggage');
      if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function onDocumentClick(event) {
    var t = event.target;
    while (t && t !== document && !(t.getAttribute && (t.getAttribute('data-sb-filter') || t.getAttribute('data-sb-pick')))) t = t.parentNode;
    if (!t || t === document || !t.getAttribute) return;
    var f = t.getAttribute('data-sb-filter');
    if (f) { event.preventDefault(); filterEquip(f); return; }
    var p = t.getAttribute('data-sb-pick');
    if (p) { event.preventDefault(); pickEquip(p, true); }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('sb-form')) return;
    var saved = load();
    if (saved) state.cond = saved;
    syncDomCond();
    var ap = el('sb-airline'); if (ap) ap.addEventListener('change', onAirlineChange);
    var eq = el('sb-equip'); if (eq) eq.addEventListener('change', onEquipChange);
    var ids = ['route', 'equip-kg', 'bag-kg', 'zero'];
    for (var i = 0; i < ids.length; i++) {
      var n = el('sb-' + ids[i]);
      if (n) { n.addEventListener('change', onFormChange); n.addEventListener('input', onFormChange); }
    }
    var copyBtn = el('sb-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('sb-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('sb-reset'); if (resetBtn) resetBtn.addEventListener('click', resetCond);
    var form = el('sb-form');
    if (form) form.addEventListener('submit', function (ev) { ev.preventDefault(); });
    document.addEventListener('click', onDocumentClick);
    filterEquip(state.cond.equip);
    render();
  }

  g.AirPickSpecialBag = {
    UPDATED: UPDATED,
    KEY: KEY,
    VERSION: VERSION,
    MAX_KG: MAX_KG,
    DEFAULTS: DEFAULTS,
    EQUIPS: EQUIPS,
    ROUTES: ROUTES,
    FACTS: FACTS,
    AIRLINES: AIRLINES,
    airlineById: airlineById,
    equipById: equipById,
    routeById: routeById,
    routesForAirline: routesForAirline,
    normalizeCond: normalizeCond,
    limitText: limitText,
    evaluate: evaluate,
    formatWon: formatWon,
    formatKg: formatKg,
    summaryText: summaryText,
    serializeCond: serializeCond,
    parseCond: parseCond,
    routeOptionsHTML: routeOptionsHTML,
    resultHTML: resultHTML,
    esc: esc
  };
  g.SpecialBagUI = {
    init: init,
    render: render,
    state: state,
    currentResult: function () { return lastRes; },
    resetCond: resetCond,
    copySummary: copySummary,
    shareSummary: shareSummary,
    onAirlineChange: onAirlineChange,
    onEquipChange: onEquipChange,
    onFormChange: onFormChange,
    filterEquip: filterEquip,
    pickEquip: pickEquip,
    filtered: function () { return filteredEquip; }
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
