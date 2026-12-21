/* =========================================================================
   에어픽(AirPick) · 항공 지연·결항 보상금·대응 계산기
   -------------------------------------------------------------------------
   · 순수 계산 로직(FlightDelayComp)과 화면 연결(FlightDelayCompUI)을 나눕니다.
     계산은 tests/flight-delay-comp.test.js 에서 검증합니다.
   · 노선 구분을 셋으로 나눕니다.
       dom  = 국내선 → 공정거래위원회 「소비자분쟁해결기준」 항공(국내여객)
       intl = 국제선(한국 출발·도착) → 같은 기준 항공(국제여객)
       eu   = EU/EEA 출발 또는 EU/EEA 항공사 도착편 → EU 규정 (EC) 261/2004
   · 기준(2026-12-22 확인)
       - 공정위 「소비자분쟁해결기준」(고시 제2025-14호, 2025-12-18 개정)
           국내선 지연(목적지 도착 기준): 1~2시간 10%, 2~3시간 20%, 3시간 이상 30%
           국제선 지연: 2~4시간 10%, 4~12시간 20%, 12시간 초과 30%
           국내선 운송 불이행(결항 등): 대체편 1~3시간 20%, 3시간 이후(12시간 이내) 30%,
             대체편 없음(12시간 이내 미제공) → 구간 운임 환급 + 항공권 또는 교환권
           국제선 운송 불이행: 운항 4시간(약 3,500km) 이내 대체편 2~4시간 USD 200 /
             4시간 초과 USD 400 · 운항 4시간 초과 대체편 2~4시간 USD 300 / 4시간 초과 USD 600 ·
             대체편 없음 → 구간 운임 환급 + USD 600(숙식비 등 경비 포함 최고한도)
           지연·불이행 모두 '체재 필요 시 적정 숙식비 등 경비부담'
           면책(항공사가 증명): 국토교통부 정비기준에 따른 항공기 점검, 기상, 공항 사정,
             항공기 접속관계, 안전운항을 위한 예견하지 못한 조치
       - EU 규정 (EC) 261/2004 (개정 (EU) 2026/2202는 2027-10-23 시행 예정 — 현행 기준)
           최종 목적지 도착 3시간 이상 지연: 1,500km 이하 €250 · 1,500~3,500km €400 ·
             3,500km 초과 €600(3~4시간 도착 지연은 50% 감액 €300 가능)
           결항: 14일 전 이상 통보 → 정액 보상 없음 · 7~13일 전 통보 + 4시간 이내 도착
             대체편 → 면제 · 7일 미만 통보 + 2시간 이내 도착 대체편 → 면제
           특별한 사정(기상·ATC·보안 등)은 항공사가 입증하면 정액 보상 면제
           지원(제9조): 음료·식사·무료 연락 2회(1,500km 이하 2시간↑, 1,500~3,500km 3시간↑,
             3,500km 초과 4시간↑ 지연), 1박 이상 필요 시 호텔 숙박·공항↔호텔 교통.
             지원은 특별한 사정에도 남을 수 있습니다. 출발 5시간 이상 지연 시 환급 선택(제6조).
       - 국토교통부 「항공교통이용자 보호기준」(고시 제2026-116호, 2026-03-18 시행) ·
         「항공사업법」 제61조의2
           한국 출발 항공권 30분 이상 지연·결항 시 문자·이메일 등 지체 없는 안내 의무
           이동지역(기내) 대기: 30분마다 사유·진행 상황 안내, 2시간 초과 시 적절한 음식물 제공,
             국내선 3시간·국제선 4시간 초과 대기 금지
   · 통화 환산(EUR·USD → 원)은 open.er-api.com 2026-12-17 09:02 KST 조회값(에어픽
     assets/fx.js 내장 기준 환율과 동일)을 참고용으로만 보여 줍니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-22';
  var FX = { EUR: 1449.28, USD: 1353.18, date: '2026-12-17' };

  var RULES = {
    euAmounts: { short: 250, mid: 400, long: 600 },
    euHalfMaxMin: 240,          /* 3,500km 초과 노선 3시간 이상 ~ 4시간 미만 → 50% 감액 */
    euMinDelayMin: 180,         /* EU261 지연 보상 최소 도착 지연 3시간 */
    careMin: { short: 120, mid: 180, long: 240 },
    euRefundDelayMin: 300,      /* 출발 5시간 이상 지연 시 환급 선택 */
    krDomDelay: [
      { min: 180, rate: 30, label: '3시간 이상' },
      { min: 120, rate: 20, label: '2시간 이상 ~ 3시간 이내' },
      { min: 60, rate: 10, label: '1시간 이상 ~ 2시간 이내' }
    ],
    krIntlDelay: [
      { min: 721, rate: 30, label: '12시간 초과' },
      { min: 240, rate: 20, label: '4시간 이상 ~ 12시간 이내' },
      { min: 120, rate: 10, label: '2시간 이상 ~ 4시간 이내' }
    ],
    krIntlCancelUsd: {
      short: { '2to4': 200, over4: 400 },
      long: { '2to4': 300, over4: 600 },
      none: 600
    },
    maxMinutes: 2880
  };

  var ROUTES = [
    { id: 'dom', label: '국내선', hint: '대한민국 소비자분쟁해결기준(국내 여객)' },
    { id: 'intl', label: '국제선 · 한국 출발·도착', hint: '대한민국 소비자분쟁해결기준(국제 여객)' },
    { id: 'eu', label: 'EU261 · EU 출발·항공사', hint: 'EU 규정 (EC) 261/2004' }
  ];

  var DISTANCES = [
    { id: 'short', label: '단거리 · 1,500km 이하' },
    { id: 'mid', label: '중거리 · 1,500~3,500km' },
    { id: 'long', label: '장거리 · 3,500km 초과' }
  ];

  var STATUSES = [
    { id: 'delay', label: '지연' },
    { id: 'cancel', label: '결항 · 운송 불이행' }
  ];

  var REASONS = [
    {
      id: 'airline', label: '항공사 귀책 (승무원·운항계획·과실·초과판매 등)',
      krExempt: false, euExempt: false,
      note: '항공사 귀책으로 보는 사유입니다. 증빙 부담은 항공사에 있습니다.'
    },
    {
      id: 'maintenance', label: '항공기 정비·기술 결함 (기체결함)',
      krExempt: true, euExempt: false,
      krNote: '국토교통부 정비기준에 따른 항공기 점검을 항공사가 증명하면 소비자분쟁해결기준 배상에서 제외됩니다. 정비 인력·부품 수급 등 대비할 수 있었던 사정까지 당연히 면책되는 것은 아닙니다.',
      euNote: 'EU261에서는 일반적인 기술 결함을 특별한 사정으로 보지 않는 경우가 대부분입니다(항공사가 모든 합리적 조치를 했음을 입증해야 함).'
    },
    {
      id: 'weather', label: '기상악화·천재지변 (불가항력)',
      krExempt: true, euExempt: true,
      note: '항공사가 증명하면 배상 면책이지만, 체재가 필요할 때 숙식비 등 경비 부담은 별도 협의 대상입니다. EU261에서도 식사·호텔 등 지원 의무는 남을 수 있습니다.'
    },
    {
      id: 'airport', label: '공항 사정·항공교통관제(ATC)·보안',
      krExempt: true, euExempt: true,
      note: '공항 폐쇄·관제 제한·보안 위협 등은 면책 사유로 인정될 수 있습니다. 항공사가 구체적 근거와 조치 내용을 입증해야 합니다.'
    },
    {
      id: 'connection', label: '앞 편 지연 (항공기 접속관계)',
      krExempt: true, euExempt: false,
      krNote: '소비자분쟁해결기준에는 항공기 접속관계가 면책 사유로 적혀 있어 항공사가 증명하면 제외됩니다.',
      euNote: 'EU261에서는 항공기 접속관계(앞 편 지연)가 원칙적으로 특별한 사정이 아니어서 보상 대상입니다.'
    },
    {
      id: 'unknown', label: '사유 미확인 · 기타',
      krExempt: false, euExempt: false,
      note: '항공사가 구체적인 지연·결항 사유를 서면(문자·이메일·확인서)으로 남기도록 요청하세요. 사유를 입증하지 못하면 면책을 주장하기 어렵습니다.'
    }
  ];

  var REBOOK_OPTIONS = {
    dom: [
      { id: 'within1', label: '1시간 이내 대체편 제공' },
      { id: '1to3', label: '1시간 초과 ~ 3시간 이내 대체편 제공' },
      { id: 'over3', label: '3시간 초과 ~ 12시간 이내 대체편 제공' },
      { id: 'none', label: '12시간 이내 대체편 없음' }
    ],
    intl: [
      { id: 'under2', label: '2시간 이내 대체편 제공' },
      { id: '2to4', label: '2시간 초과 ~ 4시간 이내 대체편 제공' },
      { id: 'over4', label: '4시간 초과 ~ 12시간 이내 대체편 제공' },
      { id: 'none', label: '12시간 이내 대체편 없음' }
    ],
    eu: [
      { id: 'lt2', label: '대체편으로 2시간 미만 도착 (예정 도착 대비)' },
      { id: '2to4', label: '대체편으로 2시간 이상 ~ 4시간 이내 도착' },
      { id: 'over4', label: '대체편으로 4시간 초과 도착' },
      { id: 'none', label: '대체편 없이 환급' }
    ]
  };

  var NOTICE_OPTIONS = [
    { id: 'd14', label: '출발 14일 전 이상 미리 통보' },
    { id: 'd7', label: '출발 7~13일 전 통보' },
    { id: 'd0', label: '출발 7일 미만(임박) 통보' }
  ];

  var PRESETS = [
    { id: 'dom-delay', label: '국내선 3시간 지연', route: 'dom', distance: 'short', status: 'delay', minutes: 180, reason: 'airline', fare: 120000 },
    { id: 'intl-delay', label: '국제선 5시간 지연', route: 'intl', distance: 'mid', status: 'delay', minutes: 300, reason: 'airline', fare: 800000 },
    { id: 'eu-delay', label: 'EU 장거리 4시간 지연', route: 'eu', distance: 'long', status: 'delay', minutes: 240, reason: 'airline', fare: 0 },
    { id: 'eu-weather', label: 'EU 중거리 3시간 지연 · 기상', route: 'eu', distance: 'mid', status: 'delay', minutes: 180, reason: 'weather', fare: 0 },
    { id: 'intl-cancel', label: '국제선 결항 · 대체편 5시간', route: 'intl', distance: 'long', status: 'cancel', minutes: 300, reason: 'airline', rebook: 'over4', fare: 950000 },
    { id: 'eu-cancel', label: 'EU 결항 · 7일 미만 통보', route: 'eu', distance: 'mid', status: 'cancel', minutes: 0, reason: 'airline', notice: 'd0', rebook: '2to4', fare: 0 }
  ];

  var DEFAULTS = {
    route: 'intl', distance: 'mid', status: 'delay', minutes: 240,
    reason: 'airline', fare: 800000, rebook: '2to4', notice: 'd7'
  };

  /* ------------------------------------------------------------- 도우미 */
  function toNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var text = String(value).replace(/[,\s\u00a0원€$]/g, '');
    if (!text) return 0;
    var n = parseFloat(text);
    return isFinite(n) ? n : 0;
  }

  function nonNegative(value) {
    var n = toNumber(value);
    return n > 0 ? n : 0;
  }

  function oneOf(value, list, fallback) {
    for (var i = 0; i < list.length; i++) if (list[i].id === value) return value;
    return fallback;
  }

  function groupDigits(text) {
    return String(text).replace(/\B(?=(?:\d{3})+(?!\d))/g, ',');
  }

  function formatKrw(number) {
    var n = Math.round(Number(number) || 0);
    return (n < 0 ? '-' : '') + groupDigits(Math.abs(n)) + '원';
  }

  function formatEur(number) {
    return '€' + groupDigits(Math.round(Number(number) || 0));
  }

  function formatUsd(number) {
    return 'USD ' + groupDigits(Math.round(Number(number) || 0));
  }

  function formatMinutes(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    var h = Math.floor(m / 60);
    var rest = m % 60;
    if (h && rest) return h + '시간 ' + rest + '분';
    if (h) return h + '시간';
    return rest + '분';
  }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function findReason(id) {
    for (var i = 0; i < REASONS.length; i++) if (REASONS[i].id === id) return REASONS[i];
    return REASONS[REASONS.length - 1];
  }

  function routeLabel(route) {
    for (var i = 0; i < ROUTES.length; i++) if (ROUTES[i].id === route) return ROUTES[i].label;
    return route;
  }

  function distanceLabel(distance) {
    for (var i = 0; i < DISTANCES.length; i++) if (DISTANCES[i].id === distance) return DISTANCES[i].label;
    return '';
  }

  /* 이전(11번) 보상 체크기와 같은 공유 링크용 섹션 이동 */
  function compensationHref() {
    return 'travel.html#compensation';
  }

  /* ---------------------------------------------------- 대한민국 기준 계산 */
  function koreanDelay(route, minutes, fare) {
    var table = route === 'dom' ? RULES.krDomDelay : RULES.krIntlDelay;
    var out = { applies: false, rate: 0, amount: 0, label: '', detail: '' };
    for (var i = 0; i < table.length; i++) {
      if (minutes >= table[i].min) {
        out.applies = true;
        out.rate = table[i].rate;
        out.amount = fare > 0 ? Math.floor(fare * out.rate / 100) : 0;
        out.label = table[i].label + ' · 지연 구간 운임의 ' + out.rate + '%';
        out.detail = '목적지 도착 지연 기준으로 지연된 해당 구간 운임의 ' + out.rate + '%가 소비자분쟁해결기준입니다. 운임은 유류할증료·공항이용료를 뺀 구간 운임입니다.';
        return out;
      }
    }
    out.label = route === 'dom' ? '1시간 미만 지연' : '2시간 미만 지연';
    out.detail = route === 'dom'
      ? '국내선은 목적지 도착 지연 1시간 이상부터 소비자분쟁해결기준 배상(운임의 10%) 대상입니다.'
      : '국제선은 목적지 도착 지연 2시간 이상부터 소비자분쟁해결기준 배상(운임의 10%) 대상입니다.';
    return out;
  }

  function koreanCancel(route, distance, rebook, fare) {
    var out = { applies: false, rate: 0, amount: 0, usd: 0, refund: false, label: '', detail: '' };
    if (route === 'dom') {
      if (rebook === 'none') {
        out.applies = true;
        out.refund = true;
        out.label = '대체편 없음 · 운임 환급 + 항공권 또는 교환권';
        out.detail = '국내선은 12시간 이내 대체편(타 항공사 포함)을 제공하지 못하면 불이행된 해당 구간 운임을 환급하고 해당 구간 항공권 또는 교환권을 제공해야 합니다.';
      } else if (rebook === 'within1') {
        out.label = '1시간 이내 대체편 제공';
        out.detail = '국내선은 1시간 이후~3시간 이내 대체편 제공 시 운임의 20%, 3시간 이후(12시간 이내) 제공 시 30%가 기준입니다. 1시간 이내 제공은 별도 현금 배상 기준이 없습니다.';
      } else if (rebook === '1to3') {
        out.applies = true;
        out.rate = 20;
        out.amount = fare > 0 ? Math.floor(fare * 20 / 100) : 0;
        out.label = '대체편 1~3시간 이내 제공 · 불이행 구간 운임의 20%';
        out.detail = '대체편은 다른 항공사를 포함해 12시간 이내 제공된 경우를 말합니다.';
      } else {
        out.applies = true;
        out.rate = 30;
        out.amount = fare > 0 ? Math.floor(fare * 30 / 100) : 0;
        out.label = '대체편 3시간 이후(12시간 이내) 제공 · 불이행 구간 운임의 30%';
        out.detail = '대체편은 다른 항공사를 포함해 12시간 이내 제공된 경우를 말합니다. 12시간을 넘기면 대체편 없음 기준(운임 환급 + 항공권 또는 교환권)으로 봅니다.';
      }
      return out;
    }

    /* 국제선: 운항 4시간(약 3,500km) 이내/초과로 나눔 */
    var haul = distance === 'long' ? 'long' : 'short';
    if (rebook === 'none') {
      out.applies = true;
      out.refund = true;
      out.usd = RULES.krIntlCancelUsd.none;
      out.label = '대체편 없음 · 구간 운임 환급 + ' + formatUsd(out.usd);
      out.detail = '국제선은 불이행된 해당 구간 운임을 환급하고 USD 600(숙식비 등 경비 포함 최고한도)을 배상하는 기준입니다.';
    } else if (rebook === 'under2') {
      out.label = '2시간 이내 대체편 제공';
      out.detail = '국제선은 대체편이 2시간 이후~4시간 이내 제공되면 ' +
        formatUsd(haul === 'short' ? 200 : 300) + ', 4시간을 넘으면 ' +
        formatUsd(haul === 'short' ? 400 : 600) + ' 기준입니다. 2시간 이내 제공은 별도 정액 배상 기준이 없습니다.';
    } else {
      out.applies = true;
      out.usd = RULES.krIntlCancelUsd[haul][rebook === 'over4' ? 'over4' : '2to4'];
      out.label = (rebook === 'over4' ? '대체편 4시간 초과 제공' : '대체편 2~4시간 이내 제공') + ' · ' + formatUsd(out.usd) + ' (최고한도)';
      out.detail = '국제선 금액은 숙식비 등 경비를 포함한 최고한도입니다. 비행시간 4시간을 운항거리 3,500km와 같게 봅니다(' +
        (haul === 'long' ? '3,500km 초과 노선' : '3,500km 이내 노선') + ').';
    }
    return out;
  }

  /* --------------------------------------------------------- EU261 계산 */
  function euDayNoticeDays(notice) {
    if (notice === 'd14') return 14;
    if (notice === 'd7') return 7;
    return 0;
  }

  function euResult(route, distance, status, minutes, reason, notice, rebook) {
    if (route !== 'eu') return null;
    var full = RULES.euAmounts[distance] || RULES.euAmounts.mid;
    var careThreshold = RULES.careMin[distance] || RULES.careMin.mid;
    var out = {
      applies: true, eligible: false, amount: 0, full: full, half: false,
      label: '', detail: '', careThreshold: careThreshold,
      careActive: false, exemptByReason: !!reason.euExempt, refundChoice: false
    };

    if (status === 'delay') {
      out.careActive = minutes >= careThreshold;
      if (minutes < RULES.euMinDelayMin) {
        out.label = '최종 목적지 3시간 미만 지연';
        out.detail = 'EU261 정액 보상은 최종 목적지에 3시간 이상 늦게 도착한 경우에 청구할 수 있습니다. 지연이 거리별 기준(1,500km 이하 2시간·1,500~3,500km 3시간·3,500km 초과 4시간)을 넘으면 음료·식사 등 지원을 요청하세요.';
        return out;
      }
      if (reason.euExempt) {
        out.label = '특별한 사정 — 정액 보상 면제 가능';
        out.detail = reason.euNote || reason.note || '항공사가 기상·ATC 등 특별한 사정을 입증하면 정액 보상 의무가 면제됩니다. 다만 항공사는 모든 합리적 조치를 다했음도 함께 입증해야 하며, 식사·숙박 등 지원 의무는 남을 수 있습니다.';
        return out;
      }
      if (distance === 'long' && minutes < RULES.euHalfMaxMin) {
        out.eligible = true;
        out.amount = 300;
        out.half = true;
        out.label = '3시간 이상 ~ 4시간 미만 지연 · €300 (€600의 50% 감액)';
        out.detail = '3,500km 초과 노선은 최종 목적지 도착 지연이 4시간을 넘지 않으면 €600의 50%인 €300으로 감액될 수 있습니다(EC 261/2004 제7조 제2항).';
        return out;
      }
      out.eligible = true;
      out.amount = full;
      out.label = '최종 목적지 3시간 이상 지연 · ' + formatEur(full);
      out.detail = distanceLabel(distance) + ' 기준 ' + formatEur(full) + '입니다. 항공사가 특별한 사정과 합리적 조치를 입증하지 못하면 지급 대상입니다.';
      return out;
    }

    /* EU261 결항 */
    out.careActive = true;
    var noticeDays = euDayNoticeDays(notice);
    if (noticeDays >= 14) {
      out.label = '출발 14일 전 이상 통보 — 정액 보상 없음';
      out.detail = '결항을 출발 14일 전 이상 미리 알렸다면 EU261 정액 보상 대상이 아닙니다. 다만 환급 또는 대체편 제공 의무와 지원(음료·식사·숙박)은 있습니다.';
      return out;
    }
    if (reason.euExempt) {
      out.label = '특별한 사정 — 정액 보상 면제 가능';
      out.detail = reason.euNote || reason.note || '항공사가 특별한 사정을 입증하면 정액 보상 면제가 가능합니다. 환급·대체편 제공과 식사·숙박 지원 의무는 남을 수 있습니다.';
      return out;
    }
    if (rebook === 'none') {
      out.eligible = true;
      out.amount = full;
      out.label = '대체편 없음(환급) · ' + formatEur(full);
      out.detail = '결항 후 대체편을 제공하지 못하면 운임 환불에 더해 거리 기준 ' + formatEur(full) + ' 보상이 기준입니다. 환불·대체편 중 선택은 승객이 정합니다.';
      return out;
    }
    if (noticeDays >= 7) {
      if (rebook === 'lt2' || rebook === '2to4') {
        out.label = '7~13일 전 통보 + 4시간 이내 도착 대체편 — 보상 면제';
        out.detail = '출발 7~13일 전에 결항을 알리고, 원래 출발보다 2시간 넘게 앞당기지 않으면서 예정 도착보다 4시간 넘지 않게 도착하는 대체편을 제공했다면 보상 의무가 면제됩니다(EC 261/2004 제5조 제1항 (c)(ii)).';
        return out;
      }
      out.eligible = true;
      out.amount = full;
      out.label = '7~13일 전 통보 + 4시간 초과 도착 · ' + formatEur(full);
      out.detail = '통보 시점이 7일 이상 남았더라도 대체편 도착이 예정보다 4시간을 넘으면 거리 기준 ' + formatEur(full) + ' 보상 기준에 해당합니다.';
      return out;
    }
    /* 7일 미만 통보 */
    if (rebook === 'lt2') {
      out.label = '7일 미만 통보 + 2시간 미만 도착 대체편 — 보상 면제';
      out.detail = '출발 7일 미만 전에 결항을 알렸더라도, 원래 출발보다 1시간 넘게 앞당기지 않으면서 예정 도착보다 2시간 미만에 도착하는 대체편을 제공했다면 보상 의무가 면제됩니다(EC 261/2004 제5조 제1항 (c)(iii)).';
      return out;
    }
    out.eligible = true;
    if (distance === 'long' && rebook === '2to4') {
      out.amount = 300;
      out.half = true;
      out.label = '7일 미만 통보 + 2~4시간 도착 · €300 (€600의 50% 감액)';
      out.detail = '7일 미만 전 통보라 보상 대상이지만, 3,500km 초과 노선에서 대체편 도착이 예정보다 4시간을 넘지 않으면 €600의 50%인 €300으로 감액될 수 있습니다(제7조 제2항).';
      return out;
    }
    out.amount = full;
    out.label = '7일 미만 통보 · ' + (rebook === '2to4' ? '2~4시간 도착 대체편 · ' : '4시간 초과 도착 대체편 · ') + formatEur(full);
    out.detail = '통보 시점과 대체편 도착 지연이 면제 기준을 넘어 거리 기준 ' + formatEur(full) + ' 보상 기준에 해당합니다.';
    return out;
  }

  /* ------------------------------------------------------------ 증빙·대응 */
  function evidenceList(route, status, reason) {
    var list = [
      { label: '탑승권·전자항공권·예약확인서', detail: '모바일 탑승권은 화면 캡처, 수하물표와 대체편 예약 내역도 함께 보관합니다.' },
      { label: '지연·결항 확인서', detail: '편명, 예정·변경 시각, 지연·결항 사유가 적힌 항공사 발급 서류(카운터 또는 앱). 현장에서 받지 못하면 이메일로 요청하세요.' },
      { label: '항공사 안내 문자·앱 알림 캡처', detail: '사전 통보 시각과 사유가 보이도록 날짜·시간까지 캡처합니다. EU261 통보 시점 판단과 국내 기준 청구에 쓰입니다.' },
      { label: '식비·숙박비·교통비 상세 영수증', detail: '품목·금액·결제 시각이 보이는 상세 영수증. 숙박은 호텔 영수증과 체크인·체크아웃 일시가 필요합니다.' },
      { label: '대체편 탑승권·예약 내역', detail: '대체편 제공 시각과 도착 지연을 확인하는 자료입니다.' },
      { label: '항공사 청구·답변 기록', detail: '항공사 청구 창구(앱·이메일)에 보낸 요청과 회신을 날짜와 함께 보관합니다. 거절 답변은 1372 소비자상담센터·한국소비자원 상담에 쓸 수 있습니다.' },
      { label: '여행자보험 증권·카드사 지연 보상 서류', detail: '지연·결항 특약, 지연 시간 기준과 한도, 사전 통보 면책 여부를 확인합니다.' }
    ];
    if (route === 'eu') {
      list.push({ label: 'EU261 청구용 서면 사유 요청', detail: '운항 항공사에 특별한 사정 여부와 합리적 조치 내용을 서면으로 요청하고 답변을 보관합니다.' });
    }
    if (reason.krExempt || reason.euExempt) {
      list.push({ label: '사유 증빙 요구 기록', detail: '항공사가 면책을 주장하면 기상 자료·정비 기록·관제 통보 등 구체적 증빙을 요청하고, 피해 방지를 위한 합리적 조치 내용도 함께 물어보세요.' });
    }
    if (status === 'cancel') {
      list.push({ label: '12시간 이내 대체편 제공 시각 기록', detail: '대체편 출발·도착 시각과 예약 내역을 남기면 국내 기준의 대체편 제공 시점·EU261 도착 지연을 따질 수 있습니다.' });
    }
    return list;
  }

  function actionList(route, status) {
    var list = [
      '현장 카운터에서 지연·결항 확인서와 사유를 서면으로 받고, 항공사 안내 문자·앱 알림을 캡처하세요.',
      '대체편·환급 중 선택할 수 있는지 확인하고, 받은 식사·호텔 지원과 영수증을 모두 보관하세요.',
      route === 'eu'
        ? 'EU261은 운항 항공사(취소·지연을 낸 항공사)에 서면으로 청구하세요. 항공사 앱·홈페이지의 지연·결항 보상 창구나 이메일을 씁니다.'
        : '항공사 앱·홈페이지의 지연·결항 보상 창구나 이메일로 청구하세요. 운임·구간·계좌 정보를 함께 적습니다.',
      '답변이 없거나 거절되면 1372 소비자상담센터·한국소비자원에 상담하거나, EU261은 각국 국가집행기구(NEB)에 민원을 넣을 수 있습니다.',
      '카드사·여행자보험의 지연·결항 보상 특약은 별도로 청구하세요.'
    ];
    if (status === 'cancel') list.splice(1, 0, '결항이면 환급 또는 대체편 중 무엇을 원하는지 먼저 정하고, 대체편을 받았다면 그 편의 도착 시각을 기록하세요.');
    return list;
  }

  /* --------------------------------------------------------------- 계산 */
  function evaluate(input) {
    var src = input || {};
    var route = oneOf(src.route, ROUTES, DEFAULTS.route);
    var status = oneOf(src.status, STATUSES, DEFAULTS.status);
    var distance = oneOf(src.distance, DISTANCES, DEFAULTS.distance);
    var reason = findReason(src.reason || DEFAULTS.reason);
    var minutes = Math.round(nonNegative(src.minutes));
    if (minutes > RULES.maxMinutes) minutes = RULES.maxMinutes;
    var fare = Math.round(nonNegative(src.fare));
    var notice = oneOf(src.notice, NOTICE_OPTIONS, 'd7');
    var rebook = String(src.rebook || '');
    var rebookOptions = REBOOK_OPTIONS[route];
    var okRebook = false;
    for (var i = 0; i < rebookOptions.length; i++) if (rebookOptions[i].id === rebook) okRebook = true;
    if (!okRebook) rebook = rebookOptions[rebookOptions.length - 1].id;

    var kr = null;
    var eu = null;
    if (route === 'eu') {
      eu = euResult(route, distance, status, minutes, reason, notice, rebook);
    } else if (status === 'delay') {
      kr = koreanDelay(route, minutes, fare);
      kr.exempt = !!reason.krExempt;
      kr.detail = kr.detail + (kr.exempt
        ? ' 항공사가 "' + reason.label + '"을 증명하면 이 기준의 배상에서 제외됩니다.'
        : '');
    } else {
      kr = koreanCancel(route, distance, rebook, fare);
      kr.exempt = !!reason.krExempt;
      if (kr.exempt && kr.label) {
        kr.detail = kr.detail + ' 항공사가 "' + reason.label + '"을 증명하면 이 기준의 배상에서 제외됩니다(운임 환급·대체편 제공 의무는 별도).';
      }
    }

    /* 지연 시간 기준 라벨(결항일 때 분 입력 대신 대체편 시점 사용) */
    var timeText = '';
    if (status === 'delay') timeText = formatMinutes(minutes);
    if (route === 'eu' && status === 'cancel') {
      var nDays = euDayNoticeDays(notice);
      var nLabel = nDays >= 14 ? '14일 전 이상 통보' : nDays >= 7 ? '7~13일 전 통보' : '7일 미만 통보';
      var rbLabel = '';
      for (var r = 0; r < rebookOptions.length; r++) if (rebookOptions[r].id === rebook) rbLabel = rebookOptions[r].label;
      timeText = nLabel + ' · ' + rbLabel;
    }

    /* ---- 판정 결과: badge / headline / 금액 ---- */
    var badge = { text: '기준상 보상 없음', tone: 'none' };
    var headline = '';
    var amountText = '0원';
    var amountNote = '';
    var basisText = '';
    var basisNote = '';
    var careText = '';
    var careNote = '';

    if (route === 'eu') {
      basisText = 'EU 규정 (EC) 261/2004';
      if (eu.eligible) {
        badge = { text: 'EU261 보상 기준 해당', tone: 'ok' };
        amountText = formatEur(eu.amount);
        amountNote = '약 ' + formatKrw(eu.amount * FX.EUR) + ' (1€=' + groupDigits(FX.EUR.toFixed(2)) + '원, ' + FX.date + ' 기준 참고 환율)' + (eu.half ? ' · 50% 감액 반영' : '');
        headline = 'EU261 거리 기준 ' + formatEur(eu.amount) + ' — ' + eu.label;
      } else if (eu.exemptByReason && (status === 'cancel' ? euDayNoticeDays(notice) < 14 : minutes >= RULES.euMinDelayMin)) {
        badge = { text: '특별한 사정 · 면책 주장 가능', tone: 'warn' };
        amountText = '정액 보상 0원 가능';
        amountNote = '항공사가 특별한 사정과 합리적 조치를 입증하면 면제 — 지원 의무는 별도';
        headline = '항공사가 특별한 사정을 입증하면 정액 보상이 면제됩니다';
      } else if (status === 'delay' && minutes < RULES.euMinDelayMin) {
        badge = eu.careActive ? { text: '지원(음료·식사) 대상', tone: 'mid' } : { text: '3시간 미만 지연', tone: 'none' };
        amountText = '정액 보상 없음';
        amountNote = '최종 목적지 3시간 이상 지연부터 ' + formatEur(eu.full) + ' 기준';
        headline = eu.careActive
          ? '3시간 미만이라 정액 보상은 없지만, 음료·식사 지원을 요청할 수 있습니다'
          : '최종 목적지 3시간 미만 지연 — 정액 보상 기준에 못 미칩니다';
      } else {
        badge = { text: '보상 면제 · 기준 미달', tone: 'none' };
        amountText = '정액 보상 없음';
        amountNote = eu.label;
        headline = eu.label;
      }
      basisText = 'EU 규정 (EC) 261/2004 · ' + eu.label;
      basisNote = eu.detail;
      if (eu.careActive) {
        careText = '음료·식사 + 무료 연락 2회' + (status === 'cancel' ? ' + 1박 필요 시 호텔·교통' : ' · 1박 필요 시 호텔·교통');
        careNote = '거리별 지원 기준: 1,500km 이하 2시간↑ · 1,500~3,500km 3시간↑ · 3,500km 초과 4시간↑ 지연. 특별한 사정에도 지원 의무는 남습니다.';
      } else {
        careText = '지연 ' + formatMinutes(eu.careThreshold) + ' 이상 시 지원 대상';
        careNote = '거리별 기준(1,500km 이하 2시간·1,500~3,500km 3시간·3,500km 초과 4시간)을 넘으면 음료·식사·무료 연락 2회를 요청하세요.';
      }
    } else {
      /* 국내·국제선: 소비자분쟁해결기준 */
      basisText = '소비자분쟁해결기준 (' + (route === 'dom' ? '국내 여객' : '국제 여객') + ')';
      var krApplies = kr.applies && (kr.rate > 0 || kr.usd > 0 || kr.refund);
      if (krApplies && kr.exempt) {
        badge = { text: '면책 주장 가능 · 증빙 확인 필요', tone: 'warn' };
        if (kr.rate > 0) {
          amountText = fare > 0 ? formatKrw(kr.amount) + ' (운임의 ' + kr.rate + '%)' : '운임의 ' + kr.rate + '%';
          amountNote = '항공사가 사유를 증명하면 0원 — 증명 못 하면 지급';
        } else if (kr.usd > 0) {
          amountText = formatUsd(kr.usd) + ' (약 ' + formatKrw(kr.usd * FX.USD) + ')';
          amountNote = '항공사가 사유를 증명하면 0원 — 최고한도';
        } else {
          amountText = '운임 환급 + 항공권/교환권';
          amountNote = '항공사가 사유를 증명해도 운임 환급 의무는 별도';
        }
        headline = '항공사가 "' + reason.label + '"을 증명하면 배상에서 제외됩니다';
      } else if (krApplies) {
        badge = { text: status === 'cancel' ? '결항 배상 기준 해당' : '지연 배상 기준 해당', tone: 'ok' };
        if (kr.rate > 0) {
          amountText = fare > 0 ? formatKrw(kr.amount) + ' (운임의 ' + kr.rate + '%)' : '운임의 ' + kr.rate + '%';
          amountNote = fare > 0 ? '지연·불이행 구간 운임 ' + formatKrw(fare) + ' 기준' : '지연·불이행 구간 운임을 넣으면 금액을 계산합니다';
        } else if (kr.usd > 0) {
          amountText = formatUsd(kr.usd) + ' (약 ' + formatKrw(kr.usd * FX.USD) + ')';
          amountNote = '숙식비 등 경비 포함 최고한도 · 1$=' + groupDigits(FX.USD.toFixed(2)) + '원 참고';
        } else {
          amountText = '운임 환급 + 항공권 또는 교환권';
          amountNote = '대체편 없음(12시간 이내 미제공) 기준';
        }
        headline = kr.label + (kr.rate > 0 && fare > 0 ? ' — ' + formatKrw(kr.amount) : '');
      } else {
        badge = { text: '기준상 보상 없음', tone: 'none' };
        amountText = '0원';
        amountNote = kr.label;
        headline = kr.label + ' — 이 시간대는 소비자분쟁해결기준 배상 대상이 아닙니다';
      }
      basisText = '소비자분쟁해결기준 (' + (route === 'dom' ? '국내 여객' : '국제 여객') + ') · ' + kr.label;
      basisNote = kr.detail;
      if (kr.exempt) {
        careText = '면책 증명 시 숙식비 부담 제외 가능';
        careNote = '소비자분쟁해결기준은 "체재 필요 시 적정 숙식비 등 경비부담"을 정하지만, 항공사가 면책을 증명하면 이 부담에서 벗어날 수 있습니다. 실제 지원은 항공사 약관·현장 안내를 확인하세요.';
      } else {
        careText = '체재 필요 시 숙식비 등 경비 부담';
        careNote = '소비자분쟁해결기준은 운송 지연·불이행 모두 "체재 필요 시 적정 숙식비 등 경비부담"을 정합니다.';
      }
    }

    var subline = routeLabel(route) + (route !== 'dom' ? ' · ' + distanceLabel(distance) : '') +
      ' · ' + (status === 'cancel' ? '결항·운송 불이행' : '지연') +
      (status === 'delay' ? ' ' + formatMinutes(minutes) : (timeText ? ' · ' + timeText : '')) +
      ' · ' + reason.label;

    /* ---- 지원(식음료·숙박) 목록 ---- */
    var support = [];
    if (route === 'eu') {
      support.push({
        ok: eu.careActive ? 'yes' : 'cond',
        title: '음료·식사 (대기 시간에 비례)',
        detail: eu.careActive
          ? '지금 조건이면 무료 지원 대상입니다. 항공사가 제공하지 않으면 영수증을 챙겨 나중에 필요·합리적 범위에서 환급을 청구하세요.'
          : '지연이 ' + formatMinutes(eu.careThreshold) + '(+) 이상이면 무료 지원 대상이 됩니다. 현재는 기준 미달입니다.'
      });
      support.push({
        ok: eu.careActive ? 'yes' : 'cond',
        title: '무료 연락 2회 (전화·이메일·팩스)',
        detail: '음료·식사와 같은 지연 기준부터 지원 대상입니다.'
      });
      support.push({
        ok: 'cond',
        title: '호텔 숙박 + 공항↔호텔 교통',
        detail: '1박 이상 머물러야 하면(예상 출발이 다음 날) 무료 호텔과 교통을 요청하세요. 특별한 사정이어도 지원 의무는 남을 수 있습니다.'
      });
      if (status === 'delay') {
        support.push({
          ok: minutes >= RULES.euRefundDelayMin ? 'yes' : 'cond',
          title: '출발 5시간 이상 지연 시 예약 환급 선택',
          detail: '대기 중인 출발이 5시간 이상 지연되면 미사용 항공권의 원금 환급(제8조)을 선택할 수 있습니다. 도착 지연 ' + formatMinutes(minutes) + ' 기준으로는 출발 지연 여부를 따로 확인하세요.'
        });
      } else {
        support.push({
          ok: 'yes',
          title: '환급 또는 대체편 선택 (제8조)',
          detail: '결항이면 승객이 환급과 대체편 중 선택합니다. 환급 시 7일 이내 지급, 대체편은 최대한 빨리·동등한 조건으로 제공해야 합니다.'
        });
      }
      support.push({
        ok: 'no',
        title: '정액 보상(€250/€400/€600)',
        detail: eu.eligible
          ? formatEur(eu.amount) + ' 보상 기준에 해당합니다.'
          : (eu.exemptByReason && (status === 'cancel' ? euDayNoticeDays(notice) < 14 : minutes >= RULES.euMinDelayMin)
            ? '특별한 사정이어도 지원 의무는 남을 수 있습니다.'
            : '현재 조건은 정액 보상 기준이 아닙니다.')
      });
    } else {
      support.push({
        ok: kr.exempt ? 'cond' : 'yes',
        title: '체재 필요 시 숙식비 등 경비 부담',
        detail: kr.exempt
          ? '항공사가 면책을 증명하면 소비자분쟁해결기준상 숙식비 부담은 제외될 수 있습니다. 현장 지원은 항공사 약관을 확인하세요.'
          : '소비자분쟁해결기준이 운송 지연·불이행 모두에 정한 내용입니다. 숙박이 필요하면 항공사에 직접 요청하고 영수증을 보관하세요.'
      });
      support.push({
        ok: 'yes',
        title: '기내(이동지역) 대기 — 2시간 초과 시 음식물',
        detail: '항공사업법 제61조의2: 30분마다 사유·진행 상황 안내, 2시간 초과 시 적절한 음식물 제공, 국내선 3시간·국제선 4시간 초과 대기는 금지(안전·보안 사유 등 예외).'
      });
      support.push({
        ok: 'yes',
        title: '한국 출발편 30분 이상 지연·결항 안내',
        detail: '항공교통이용자 보호기준: 한국 출발 항공권은 30분 이상 지연·결항을 알게 된 뒤 문자·이메일·전화 등으로 지체 없이 안내해야 합니다(출발 임박 시 공항 내 안내로 갈음).'
      });
      support.push({
        ok: 'no',
        title: 'EU261 정액 보상 (€250/€400/€600)',
        detail: 'EU/EEA 출발편이나 EU/EEA 항공사 도착편이면 EU261이 적용됩니다. 노선 구분을 "EU261"으로 바꿔 확인하세요.'
      });
    }

    /* ---- 안내 문구 ---- */
    var flags = [];
    flags.push({ tone: 'info', text: '소비자분쟁해결기준은 합의·권고의 기준(법적 강제력 없음)이며 항공사 약관이 우선할 수 있습니다. EU261은 EU/EEA 노선에 직접 적용되는 규정입니다.' });
    if (route !== 'eu' && status === 'cancel' && (rebook === 'none' || kr.usd > 0)) {
      flags.push({ tone: 'info', text: '국제선 정액 배상 금액은 숙식비 등 경비를 포함한 최고한도입니다. 실제 지급액은 항공사 약관·증빙에 따라 달라질 수 있습니다.' });
    }
    if (route === 'eu') {
      flags.push({ tone: 'info', text: '2027-10-23 시행 예정인 개정 규정 (EU) 2026/2202 이전 현행 EC 261/2004 기준입니다. 항공사는 지연·결항 사유를 서면으로 안내할 의무가 있습니다.' });
    }
    if (reason.krExempt || reason.euExempt) {
      flags.push({ tone: 'warn', text: '면책·특별한 사정은 항공사가 구체적으로 입증해야 합니다. 사유와 피해 방지를 위한 조치 내용을 서면으로 요청하세요.' });
    }
    if (route !== 'eu' && fare <= 0 && (kr.rate > 0)) {
      flags.push({ tone: 'info', text: '지연·불이행 구간 운임을 넣으면 예상 배상액(운임의 ' + kr.rate + '%)을 원 단위로 계산합니다.' });
    }

    return {
      valid: true,
      updated: UPDATED,
      route: route, distance: distance, status: status, minutes: minutes,
      reason: reason, fare: fare, notice: notice, rebook: rebook,
      badge: badge, headline: headline, subline: subline,
      amountText: amountText, amountNote: amountNote,
      basisText: basisText, basisNote: basisNote,
      careText: careText, careNote: careNote,
      kr: kr, eu: eu,
      support: support,
      evidence: evidenceList(route, status, reason),
      actions: actionList(route, status),
      flags: flags
    };
  }

  /* ------------------------------------------------------------ 요약 문구 */
  function summaryText(r) {
    if (!r || !r.valid) return '에어픽 항공 지연·결항 보상 계산 — 입력값을 확인해 주세요.';
    var lines = [];
    lines.push('[에어픽] 항공 지연·결항 보상 계산');
    lines.push(r.subline);
    lines.push('→ ' + r.badge.text + ' · ' + r.amountText);
    if (r.amountNote) lines.push('· ' + r.amountNote);
    lines.push('· 근거: ' + r.basisText);
    lines.push('· 식음료·숙박: ' + r.careText);
    lines.push('· 준비 증빙: 탑승권·지연(결항) 확인서·항공사 안내 캡처·식비·숙박 영수증');
    lines.push('기준일 ' + UPDATED + ' · 참고용 · 에어픽');
    return lines.join('\n');
  }

  /* -------------------------------------------------------------- 결과 HTML */
  function supportMark(ok) {
    if (ok === 'yes') return '<span class="fdc__mark fdc__mark--yes" aria-hidden="true">✓</span>';
    if (ok === 'cond') return '<span class="fdc__mark fdc__mark--cond" aria-hidden="true">△</span>';
    return '<span class="fdc__mark fdc__mark--no" aria-hidden="true">–</span>';
  }

  function resultHTML(r) {
    if (!r || !r.valid) {
      var reason = (r && r.reason) || '입력값을 확인해 주세요.';
      return '<div class="fdc__top fdc__top--empty">' +
        '<span class="fdc__badge fdc__badge--none">입력 확인</span>' +
        '<p class="fdc__headline">' + esc(reason) + '</p>' +
        '</div>';
    }

    var tone = r.badge.tone;
    var html = '<div class="fdc__top fdc__top--' + tone + '">' +
      '<span class="fdc__badge fdc__badge--' + tone + '">' + esc(r.badge.text) + '</span>' +
      '<p class="fdc__headline">' + esc(r.headline) + '</p>' +
      '<p class="fdc__desc">' + esc(r.subline) + '</p>' +
      '<ul class="fdc__numbers">' +
        '<li class="' + (tone === 'ok' ? 'fdc__num--good' : (tone === 'warn' ? 'fdc__num--warn' : '')) + '"><span>예상 보상</span><strong>' + esc(r.amountText) + '</strong><em>' + esc(r.amountNote) + '</em></li>' +
        '<li><span>식음료·숙박 지원</span><strong>' + esc(r.careText) + '</strong><em>' + (r.route === 'eu' ? '특별한 사정에도 지원 의무 잔존' : '체재가 필요한 경우 기준') + '</em></li>' +
      '</ul>' +
      '<p class="fdc__sub">적용 기준</p>' +
      '<ul class="fdc__lines">' +
        '<li><strong>' + esc(r.basisText) + '</strong></li>' +
        '<li>' + esc(r.basisNote) + '</li>' +
      '</ul>' +
      '<p class="fdc__sub">식음료·숙박 지원 여부</p>' +
      '<ul class="fdc__support">' +
        r.support.map(function (item) {
          return '<li class="fdc__sup fdc__sup--' + esc(item.ok) + '">' + supportMark(item.ok) +
            '<div class="fdc__sup-body"><strong>' + esc(item.title) + '</strong><em>' + esc(item.detail) + '</em></div></li>';
        }).join('') +
      '</ul>' +
      '<p class="fdc__sub">준비할 증빙</p>' +
      '<ul class="fdc__evidence">' +
        r.evidence.map(function (item) {
          return '<li><strong>' + esc(item.label) + '</strong><span>' + esc(item.detail) + '</span></li>';
        }).join('') +
      '</ul>' +
      '<p class="fdc__sub">대응 순서</p>' +
      '<ol class="fdc__actions">' +
        r.actions.map(function (step) { return '<li>' + esc(step) + '</li>'; }).join('') +
      '</ol>' +
      '<ul class="fdc__flags">' +
        r.flags.map(function (f) {
          return '<li class="fdc__flag fdc__flag--' + esc(f.tone) + '">' + esc(f.text) + '</li>';
        }).join('') +
      '</ul>' +
      '<p class="fdc__foot">기준일 ' + UPDATED + ' · 참고용 안내입니다. 실제 보상·지원 여부는 항공사 약관과 증빙에 따라 달라집니다. 더 세부적인 판정은 <a href="' + compensationHref() + '">11번 항공권 지연·결항 보상 체크기</a>에서 확인하세요.</p>' +
      '</div>';
    return html;
  }

  /* ============================================================ 화면 연결 */
  var state = {
    route: DEFAULTS.route,
    distance: DEFAULTS.distance,
    status: DEFAULTS.status,
    minutes: DEFAULTS.minutes,
    reason: DEFAULTS.reason,
    fare: DEFAULTS.fare,
    rebook: DEFAULTS.rebook,
    notice: DEFAULTS.notice
  };

  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function currentInput() {
    return {
      route: state.route, distance: state.distance, status: state.status,
      minutes: state.minutes, reason: state.reason, fare: state.fare,
      rebook: state.rebook, notice: state.notice
    };
  }

  function currentResult() { return evaluate(currentInput()); }

  function setStatus(message) {
    var st = el('fdc-copy-status');
    if (st) st.textContent = message || '';
  }

  function chipButtons(items, attr, active, labelKey) {
    return items.map(function (item) {
      var on = item.id === active;
      return '<button type="button" class="chip chip--filter' + (on ? ' is-active' : '') + '" role="radio" aria-checked="' +
        (on ? 'true' : 'false') + '" data-' + attr + '="' + esc(item.id) + '">' + esc(item[labelKey || 'label']) + '</button>';
    }).join('');
  }

  function renderChips() {
    var r = el('fdc-route');
    if (r) r.innerHTML = chipButtons(ROUTES, 'fdc-route', state.route);
    var d = el('fdc-distance');
    if (d) d.innerHTML = chipButtons(DISTANCES, 'fdc-distance', state.distance);
    var s = el('fdc-status');
    if (s) s.innerHTML = chipButtons(STATUSES, 'fdc-status', state.status);
  }

  function renderRebookOptions() {
    var sel = el('fdc-rebook');
    if (!sel) return;
    var opts = REBOOK_OPTIONS[state.route];
    var found = false;
    for (var i = 0; i < opts.length; i++) if (opts[i].id === state.rebook) found = true;
    if (!found) state.rebook = opts[opts.length - 1].id;
    sel.innerHTML = opts.map(function (o) {
      return '<option value="' + esc(o.id) + '">' + esc(o.label) + '</option>';
    }).join('');
    sel.value = state.rebook;
  }

  function syncFields() {
    var distField = el('fdc-distance-field');
    if (distField) distField.hidden = state.route === 'dom';
    var fareField = el('fdc-fare-field');
    if (fareField) fareField.hidden = state.route === 'eu';
    var minutesField = el('fdc-minutes-field');
    if (minutesField) minutesField.hidden = state.status === 'cancel';
    var rebookField = el('fdc-rebook-field');
    if (rebookField) rebookField.hidden = state.status !== 'cancel';
    var noticeField = el('fdc-notice-field');
    if (noticeField) noticeField.hidden = !(state.route === 'eu' && state.status === 'cancel');
    var minutesLabel = el('fdc-minutes-label');
    if (minutesLabel) {
      minutesLabel.textContent = state.route === 'eu'
        ? '최종 목적지 도착 지연 (분)'
        : '목적지 도착 지연 (분)';
    }
    var hint = el('fdc-route-hint');
    if (hint) {
      for (var i = 0; i < ROUTES.length; i++) if (ROUTES[i].id === state.route) hint.textContent = ROUTES[i].hint;
    }
  }

  function applyStateToDom() {
    var minutesInput = el('fdc-minutes');
    if (minutesInput) minutesInput.value = String(state.minutes);
    var fareInput = el('fdc-fare');
    if (fareInput) fareInput.value = String(state.fare);
    var reasonSel = el('fdc-reason');
    if (reasonSel) reasonSel.value = state.reason;
    var noticeSel = el('fdc-notice');
    if (noticeSel) noticeSel.value = state.notice;
    var rebookSel = el('fdc-rebook');
    if (rebookSel) rebookSel.value = state.rebook;
  }

  function update() {
    syncFields();
    var result = currentResult();
    var box = el('fdc-result');
    if (box) box.innerHTML = resultHTML(result);
    var presets = el('fdc-presets');
    if (presets) {
      var btns = presets.querySelectorAll('[data-fdc-preset]');
      for (var i = 0; i < btns.length; i++) {
        var id = btns[i].getAttribute('data-fdc-preset');
        var p = null;
        for (var k = 0; k < PRESETS.length; k++) if (PRESETS[k].id === id) p = PRESETS[k];
        var active = !!p && p.route === state.route && p.status === state.status && p.minutes === state.minutes && p.reason === state.reason;
        btns[i].classList.toggle('is-active', active);
      }
    }
  }

  function resetAll() {
    state.route = DEFAULTS.route;
    state.distance = DEFAULTS.distance;
    state.status = DEFAULTS.status;
    state.minutes = DEFAULTS.minutes;
    state.reason = DEFAULTS.reason;
    state.fare = DEFAULTS.fare;
    state.rebook = DEFAULTS.rebook;
    state.notice = DEFAULTS.notice;
    renderChips();
    renderRebookOptions();
    applyStateToDom();
    setStatus('');
    update();
  }

  function applyPreset(p) {
    if (!p) return;
    ['route', 'distance', 'status', 'minutes', 'reason', 'fare', 'rebook', 'notice'].forEach(function (key) {
      if (p[key] !== undefined) state[key] = p[key];
    });
    renderChips();
    renderRebookOptions();
    applyStateToDom();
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
      g.AirPickShare.shareResult({ title: '에어픽 항공 지연·결항 보상 계산', text: text }, done);
    } else {
      copySummary();
    }
  }

  function onChipGroup(groupId, attr, key) {
    var group = el(groupId);
    if (!group) return;
    group.addEventListener('click', function (event) {
      var t = event.target;
      while (t && t !== group && !(t.getAttribute && t.getAttribute(attr))) t = t.parentNode;
      if (!t || t === group || !t.getAttribute) return;
      state[key] = t.getAttribute(attr);
      if (key === 'route') renderRebookOptions();
      renderChips();
      setStatus('');
      update();
    });
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('fdc-form')) return;

    renderChips();
    renderRebookOptions();
    applyStateToDom();

    onChipGroup('fdc-route', 'data-fdc-route', 'route');
    onChipGroup('fdc-distance', 'data-fdc-distance', 'distance');
    onChipGroup('fdc-status', 'data-fdc-status', 'status');

    var minutesInput = el('fdc-minutes');
    if (minutesInput) {
      minutesInput.addEventListener('input', function () { state.minutes = minutesInput.value; setStatus(''); update(); });
    }
    var fareInput = el('fdc-fare');
    if (fareInput) {
      fareInput.addEventListener('input', function () { state.fare = fareInput.value; setStatus(''); update(); });
    }
    var reasonSel = el('fdc-reason');
    if (reasonSel) {
      reasonSel.addEventListener('change', function () { state.reason = reasonSel.value; setStatus(''); update(); });
    }
    var noticeSel = el('fdc-notice');
    if (noticeSel) {
      noticeSel.addEventListener('change', function () { state.notice = noticeSel.value; setStatus(''); update(); });
    }
    var rebookSel = el('fdc-rebook');
    if (rebookSel) {
      rebookSel.addEventListener('change', function () { state.rebook = rebookSel.value; setStatus(''); update(); });
    }

    var minuteChips = el('fdc-minutes-chips');
    if (minuteChips) {
      minuteChips.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== minuteChips && !(t.getAttribute && t.getAttribute('data-fdc-minutes'))) t = t.parentNode;
        if (!t || t === minuteChips || !t.getAttribute) return;
        state.minutes = t.getAttribute('data-fdc-minutes');
        var mi = el('fdc-minutes');
        if (mi) mi.value = state.minutes;
        setStatus('');
        update();
      });
    }

    var presets = el('fdc-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-fdc-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        var id = t.getAttribute('data-fdc-preset');
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) applyPreset(PRESETS[i]);
      });
    }

    var form = el('fdc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('fdc-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('fdc-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('fdc-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    update();
  }

  var api = {
    UPDATED: UPDATED,
    FX: FX,
    RULES: RULES,
    ROUTES: ROUTES,
    DISTANCES: DISTANCES,
    STATUSES: STATUSES,
    REASONS: REASONS,
    REBOOK_OPTIONS: REBOOK_OPTIONS,
    NOTICE_OPTIONS: NOTICE_OPTIONS,
    PRESETS: PRESETS,
    DEFAULTS: DEFAULTS,
    findReason: findReason,
    koreanDelay: koreanDelay,
    koreanCancel: koreanCancel,
    euResult: euResult,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML,
    formatKrw: formatKrw,
    formatEur: formatEur,
    formatUsd: formatUsd,
    formatMinutes: formatMinutes
  };
  g.FlightDelayComp = api;
  g.FlightDelayCompUI = {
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
