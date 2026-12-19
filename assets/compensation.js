/* =========================================================================
   에어픽(AirPick) · 항공권 지연·결항 보상 체크기
   -------------------------------------------------------------------------
   · 순수 로직(AirComp)과 화면 연결(AirCompUI)을 나눠 둡니다.
     계산 로직은 tests/compensation.test.js 에서 검증합니다.
   · 기준(2026-12-19 확인)
       - 공정거래위원회 「소비자분쟁해결기준」 (공정위 고시 제2025-14호, 2025-12-18 개정)
           국내선 운송 지연(목적지 도착 기준): 1~2시간 10%, 2~3시간 20%, 3시간 이상 30%
           국제선 운송 지연: 2~4시간 10%, 4~12시간 20%, 12시간 초과 30%
           국내선 운송 불이행(결항·초과판매 등): 대체편 1~3시간 20%, 3시간 이후 30%,
             대체편 없음 → 해당 구간 운임 환급 + 항공권 또는 교환권(대체편은 12시간 이내 제공)
           국제선 운송 불이행: 운항 4시간 이내(3,500km) 대체편 2~4시간 USD 200, 4시간 초과 USD 400
             운항 4시간 초과 대체편 2~4시간 USD 300, 4시간 초과 USD 600
             대체편 없음 → 구간 운임 환급 + USD 600 (금액은 숙식비 포함 최고한도)
           면책: 국토교통부 정비기준에 따른 항공기 점검, 기상, 공항 사정, 항공기 접속관계,
             안전운항을 위한 예견하지 못한 조치를 항공사가 증명한 경우
       - EU 규정 (EC) No 261/2004 (2027-10-23 개정 규정 (EU) 2026/2202 시행 전 현행)
           최종 목적지 3시간 이상 지연: 거리별 €250 / €400 / €600
             3,500km 초과 노선은 3~4시간 지연 시 50%인 €300
           결항: 14일 전까지 통보 시 보상 없음, 통보 시점·대체편 조건에 따라 면제/감액
           특별한 사정(기상·ATC·보안 등)은 보상 면제(항공사가 입증), 식사·숙박 등 지원은 별도
       - 국토교통부 「항공교통이용자 보호기준」 (국토교통부고시 제2026-116호, 2026-03-18 시행)
           초과판매 탑승거부 시 소비자분쟁해결기준 최고한도 배상 의무(한국 출발편)
           지연(30분 이상)·결항 발생 시 문자·이메일 등으로 지체 없이 안내 의무
   ========================================================================= */
(function (g) {
  'use strict';

  var KR_DELAY = {
    dom: [
      { min: 180, rate: 30, label: '3시간 이상' },
      { min: 120, rate: 20, label: '2시간 이상 ~ 3시간 이내' },
      { min: 60, rate: 10, label: '1시간 이상 ~ 2시간 이내' }
    ],
    intl: [
      { min: 721, rate: 30, label: '12시간 초과' },
      { min: 240, rate: 20, label: '4시간 이상 ~ 12시간 이내' },
      { min: 120, rate: 10, label: '2시간 이상 ~ 4시간 이내' }
    ]
  };

  var KR_INTL_CANCEL = {
    short: { '2to4': 200, over4: 400, none: 600 },
    long: { '2to4': 300, over4: 600, none: 600 }
  };

  var EU_AMOUNT = { short: 250, mid: 400, long: 600 };

  var REASONS = [
    {
      id: 'airline', label: '항공사 사정 (승무원·운항계획·과실 등)',
      krExempt: false, euExempt: false,
      note: '항공사 귀책으로 보는 사유입니다. 증빙 부담은 항공사에 있습니다.'
    },
    {
      id: 'maintenance', label: '항공기 정비·기술 결함',
      krExempt: true, euExempt: false,
      krNote: '국토교통부 정비기준에 따른 항공기 점검을 항공사가 증명하면 소비자분쟁해결기준 배상에서 제외됩니다.',
      euNote: 'EU261에서는 일반적인 기술 결함을 특별한 사정으로 보지 않는 경우가 대부분입니다(항공사가 모든 합리적 조치를 했음을 입증해야 함).'
    },
    {
      id: 'weather', label: '기상 악화 (태풍·폭설·안개 등)',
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

  var ROUTES = [
    { id: 'dom', label: '국내선' },
    { id: 'intl_short', label: '국제선 · 운항 4시간 이내 (약 3,500km 이내)' },
    { id: 'intl_long', label: '국제선 · 운항 4시간 초과' },
    { id: 'eu', label: 'EU261 적용편 (EU/EEA 출발 또는 EU/EEA 항공사 도착)' }
  ];

  var EU_DISTANCES = [
    { id: 'short', label: '1,500km 이하' },
    { id: 'mid', label: '1,500km 초과 ~ 3,500km 이내' },
    { id: 'long', label: '3,500km 초과' }
  ];

  var TYPES = [
    { id: 'delay', label: '지연' },
    { id: 'cancel', label: '결항 · 운송 불이행' }
  ];

  function toNumber(value, fallback) {
    var n = Number(String(value === undefined || value === null ? '' : value).replace(/,/g, ''));
    return isNaN(n) ? fallback : n;
  }

  function toInt(value, fallback) {
    var n = parseInt(value, 10);
    return isNaN(n) ? fallback : n;
  }

  function findReason(id) {
    for (var i = 0; i < REASONS.length; i++) {
      if (REASONS[i].id === id) return REASONS[i];
    }
    return REASONS[REASONS.length - 1];
  }

  function groupDigits(text) {
    return String(text).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatKrw(number) {
    return groupDigits(Math.round(Number(number) || 0)) + '원';
  }

  function formatUsd(number) {
    return 'USD ' + groupDigits(Math.round(Number(number) || 0));
  }

  function formatHours(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    var h = Math.floor(m / 60);
    var rest = m % 60;
    if (h && rest) return h + '시간 ' + rest + '분';
    if (h) return h + '시간';
    return rest + '분';
  }

  /** 항공사가 면책을 증명할 수 있는 '면책 사유'인지 (기준표상) */
  function isKrExempt(reasonId) {
    return !!findReason(reasonId).krExempt;
  }

  /** EU261상 특별한 사정에 해당할 수 있는 사유인지 */
  function isEuExempt(reasonId) {
    return !!findReason(reasonId).euExempt;
  }

  /** EU261 거리 구간 — 3,500km 기준(운항 4시간 상당)을 소비자분쟁해결기준 국제선 구분에 맞춤 */
  function euDistanceTier(euDist) {
    if (euDist === 'short') return 'short';
    if (euDist === 'mid') return 'mid';
    return 'long';
  }

  function krRouteKind(route, euDist) {
    if (route === 'dom') return 'dom';
    if (route === 'intl_short') return 'intl_short';
    if (route === 'intl_long') return 'intl_long';
    /* route === 'eu' — 4시간(3,500km) 기준으로 국제선 단거리·장거리 구분 */
    return euDist === 'long' ? 'intl_long' : 'intl_short';
  }

  /**
   * 대한민국 소비자분쟁해결기준(국내선·국제선) 계산
   * @returns {{applicable:boolean, exempt:boolean, rate:number, amount:number, usd:number|null, label:string, detail:string}}
   */
  function koreanStandard(input) {
    input = input || {};
    var type = input.type === 'cancel' ? 'cancel' : 'delay';
    var route = input.route || 'dom';
    var kind = krRouteKind(route, input.euDist);
    var reason = findReason(input.reason);
    var delayMin = Math.max(0, Math.round(toNumber(input.delayHours, 0) * 60));
    var rebookHours = Math.max(0, toNumber(input.rebookHours, 0));
    var fare = Math.max(0, Math.round(toNumber(input.fare, 0)));

    var out = {
      applicable: true,
      exempt: !!reason.krExempt,
      rate: 0,
      amount: 0,
      usd: null,
      label: '',
      detail: ''
    };

    if (type === 'delay') {
      var table = kind === 'dom' ? KR_DELAY.dom : KR_DELAY.intl;
      var hit = null;
      for (var i = 0; i < table.length; i++) {
        if (delayMin >= table[i].min) { hit = table[i]; break; }
      }
      if (!hit) {
        out.applicable = false;
        out.label = kind === 'dom' ? '1시간 미만 지연' : '2시간 미만 지연';
        out.detail = kind === 'dom'
          ? '국내선은 목적지 도착 지연 1시간 이상부터 소비자분쟁해결기준 배상(운임의 10%) 대상입니다.'
          : '국제선은 목적지 도착 지연 2시간 이상부터 소비자분쟁해결기준 배상(운임의 10%) 대상입니다.';
      } else {
        out.rate = hit.rate;
        out.label = hit.label + ' · 지연 구간 운임의 ' + hit.rate + '%';
        out.amount = Math.floor(fare * hit.rate / 100);
        out.detail = out.exempt
          ? '항공사가 "' + reason.label + '"을 증명하면 배상 대상에서 제외됩니다. 항공사에 구체적 증빙과 피해 방지를 위한 합리적 조치 내용을 요구하세요.'
          : '목적지 도착 지연 기준으로 지연된 해당 구간 운임의 ' + hit.rate + '%를 청구할 수 있습니다.';
      }
    } else {
      var isDom = kind === 'dom';
      out.exempt = !!reason.krExempt;
      if (rebookHours <= 0) {
        if (isDom) {
          out.label = '대체편 없음 · 운임 환급 + 항공권 또는 교환권';
          out.detail = '국내선은 대체편을 제공하지 못하면 불이행된 해당 구간 운임을 환급하고 해당 구간 항공권 또는 교환권을 제공해야 합니다.';
        } else {
          out.usd = 600;
          out.label = '대체편 없음 · 운임 환급 + ' + formatUsd(600);
          out.detail = '국제선은 해당 구간 운임 환급에 USD 600(숙식비 등 경비 포함 최고한도)을 더한 기준입니다.';
        }
      } else if (isDom) {
        if (rebookHours <= 1) {
          out.applicable = false;
          out.label = '1시간 이내 대체편 제공';
          out.detail = '국내선은 1시간 이후~3시간 이내 대체편 제공 시 운임의 20%, 3시간 이후 제공 시 30%가 기준입니다. 1시간 이내 제공은 별도 현금 배상 기준이 없습니다.';
        } else if (rebookHours < 3) {
          out.rate = 20;
          out.label = '대체편 1~3시간 이내 제공 · 불이행 구간 운임의 20%';
          out.amount = Math.floor(fare * 20 / 100);
          out.detail = '대체편은 다른 항공사를 포함해 12시간 이내 제공된 경우를 말합니다.';
        } else if (rebookHours <= 12) {
          out.rate = 30;
          out.label = '대체편 3시간 이후 제공 · 불이행 구간 운임의 30%';
          out.amount = Math.floor(fare * 30 / 100);
          out.detail = '대체편은 다른 항공사를 포함해 12시간 이내 제공된 경우를 말합니다.';
        } else {
          out.label = '12시간 초과 · 대체편 없음으로 간주 (운임 환급 + 항공권·교환권)';
          out.detail = '국내선 대체편은 12시간 이내 제공된 경우만 인정합니다. 12시간을 넘으면 대체편을 제공하지 못한 경우 기준(운임 환급 + 항공권 또는 교환권)으로 봅니다.';
        }
      } else {
        var haul = kind === 'intl_short' ? 'short' : 'long';
        var amounts = KR_INTL_CANCEL[haul];
        if (rebookHours < 2) {
          out.applicable = false;
          out.label = '2시간 이내 대체편 제공';
          out.detail = '국제선은 대체편이 2시간 이후~4시간 이내 제공되면 ' +
            formatUsd(haul === 'short' ? 200 : 300) + ', 4시간을 넘으면 ' +
            formatUsd(haul === 'short' ? 400 : 600) + ' 기준입니다. 2시간 이내 제공은 별도 정액 배상 기준이 없습니다.';
        } else if (rebookHours <= 4) {
          out.usd = amounts['2to4'];
        } else {
          out.usd = amounts.over4;
        }
        if (out.usd) {
          out.label = (rebookHours <= 4 ? '대체편 2~4시간 이내 제공' : '대체편 4시간 초과 제공') +
            ' · ' + formatUsd(out.usd) + ' (최고한도)';
          out.detail = '국제선 금액은 숙식비 등 경비를 포함한 최고한도입니다. 비행시간 4시간을 운항거리 3,500km와 같게 봅니다.';
        }
      }
      if (out.exempt && out.label) {
        out.detail += ' 항공사가 "' + reason.label + '"을 증명하면 이 기준의 배상에서 제외됩니다.';
      }
    }
    return out;
  }

  /**
   * EU261(EC 261/2004) 보상 가능성 계산 — route === 'eu' 일 때만 적용
   * @returns {Object} applies, eligible, amount, half, label, detail, care
   */
  function eu261(input) {
    input = input || {};
    var route = input.route;
    if (route !== 'eu') {
      return {
        applies: false,
        eligible: false,
        amount: 0,
        label: 'EU261 대상 아님',
        detail: 'EU261은 EU/EEA 공항에서 출발하는 편(항공사 무관) 또는 EU/EEA 항공사로 EU/EEA 공항에 도착하는 편에 적용됩니다. 한국 출발·도착 비EU 항공사 편은 EU261 대상이 아닙니다.'
      };
    }
    var type = input.type === 'cancel' ? 'cancel' : 'delay';
    var tier = euDistanceTier(input.euDist);
    var reason = findReason(input.reason);
    var delayMin = Math.max(0, Math.round(toNumber(input.delayHours, 0) * 60));
    var rebookHours = Math.max(0, toNumber(input.rebookHours, 0));
    var noticeDays = toInt(input.noticeDays, 0);
    var full = EU_AMOUNT[tier];

    var out = {
      applies: true,
      eligible: false,
      amount: 0,
      full: full,
      label: '',
      detail: '',
      care: 'EU261의 식사·숙박·통신(2회) 지원은 특별한 사정에도 적용될 수 있습니다. 거리별로 출발 2시간(1,500km 이하)·3시간(1,500~3,500km)·4시간(3,500km 초과) 이상 지연되면 지원을 요청하세요.'
    };

    if (type === 'delay') {
      if (delayMin < 180) {
        out.label = '최종 목적지 3시간 미만 지연';
        out.detail = 'EU261 지연 보상은 최종 목적지에 3시간 이상 늦게 도착한 경우에 청구할 수 있습니다.';
        return out;
      }
      if (reason.euExempt) {
        out.label = '특별한 사정 — 보상 면제 가능';
        out.detail = reason.euNote || reason.note || '항공사가 기상·ATC 등 특별한 사정을 입증하면 보상 의무가 면제됩니다. 다만 항공사는 모든 합리적 조치를 다했음도 함께 입증해야 합니다.';
        return out;
      }
      if (tier === 'long' && delayMin < 240) {
        out.eligible = true;
        out.amount = 300;
        out.half = true;
        out.label = '3시간 이상 ~ 4시간 미만 · 최대 €300 (50% 감액)';
        out.detail = '3,500km 초과 노선은 3시간 이상 4시간 미만 도착 지연 시 €600의 50%인 €300이 기준입니다. 항공사가 감액 요건을 적용할 수 있습니다.';
      } else {
        out.eligible = true;
        out.amount = full;
        out.label = '최종 목적지 3시간 이상 지연 · €' + full;
        out.detail = '거리 ' + (tier === 'short' ? '1,500km 이하' : tier === 'mid' ? '1,500~3,500km' : '3,500km 초과') +
          ' 기준 €' + full + '입니다. 항공사가 특별한 사정과 합리적 조치를 입증하지 못하면 지급 대상입니다.';
      }
      return out;
    }

    /* 결항 */
    if (noticeDays >= 14) {
      out.label = '출발 14일 전까지 통보 — 보상 없음';
      out.detail = '결항을 출발 14일 전까지 미리 알렸다면 EU261 정액 보상 대상이 아닙니다. 다만 환불 또는 대체편 제공 의무는 있습니다.';
      return out;
    }
    var rerouted = rebookHours > 0;
    if (!rerouted) {
      if (reason.euExempt) {
        out.label = '특별한 사정 — 보상 면제 가능';
        out.detail = reason.euNote || reason.note || '항공사가 특별한 사정을 입증하면 보상 면제가 가능합니다.';
        return out;
      }
      out.eligible = true;
      out.amount = full;
      out.label = '대체편 없음(환불) · €' + full;
      out.detail = '결항 후 대체편을 제공하지 못하면 운임 환불에 더해 거리 기준 €' + full + ' 보상이 기준입니다. 환불·대체편 중 선택은 승객이 정합니다.';
      return out;
    }

    /* 대체편을 받은 경우: 통보 시점과 도착 지연에 따라 면제·감액 */
    var late = delayMin;
    if (noticeDays >= 7) {
      if (late < 240) {
        out.label = '7~13일 전 통보 + 4시간 미만 도착 — 보상 면제 가능';
        out.detail = '출발 7~13일 전에 결항을 알리고 원래 출발보다 2시간 넘게 앞당기지 않는 대체편으로 4시간 미만에 도착했다면 보상 의무가 면제됩니다.';
        return out;
      }
    } else if (late < 120) {
      out.label = '7일 미만 전 통보 + 2시간 미만 도착 — 보상 면제 가능';
      out.detail = '출발 7일 전보다 늦게 알렸더라도 원래 출발보다 1시간 넘게 앞당기지 않는 대체편으로 2시간 미만에 도착했다면 보상 의무가 면제됩니다.';
      return out;
    }
    if (reason.euExempt) {
      out.label = '특별한 사정 — 보상 면제 가능';
      out.detail = reason.euNote || reason.note || '항공사가 특별한 사정을 입증하면 보상 면제가 가능합니다.';
      return out;
    }
    out.eligible = true;
    out.amount = full;
    out.label = '대체편 이용 · 최대 €' + full;
    out.detail = '통보 시점과 대체편 도착 지연이 면제 기준을 넘어 보상 기준에 해당합니다.';
    if (tier === 'long' && late <= 240) {
      out.amount = 300;
      out.half = true;
      out.label = '대체편 이용 · 3,500km 초과 4시간 이내 도착 — €300 (50% 감액)';
    } else if (tier === 'mid' && late <= 180) {
      out.amount = 200;
      out.half = true;
      out.label = '대체편 이용 · 1,500~3,500km 3시간 이내 도착 — €200 (50% 감액)';
    } else if (tier === 'short' && late <= 120) {
      out.amount = 125;
      out.half = true;
      out.label = '대체편 이용 · 1,500km 이하 2시간 이내 도착 — €125 (50% 감액)';
    }
    return out;
  }

  function evidenceList(input) {
    input = input || {};
    var type = input.type === 'cancel' ? 'cancel' : 'delay';
    var list = [
      { label: '지연·결항 확인서', detail: '편명, 예정·변경 시각, 지연·결항 사유가 적힌 항공사 발급 서류(카운터 또는 앱). 현장에서 받지 못하면 이메일로 요청하세요.', critical: true },
      { label: '탑승권·전자항공권·예약확인서', detail: '모바일 탑승권은 화면 캡처, 수하물표와 대체편 예약 내역도 함께 보관합니다.', critical: true },
      { label: '항공사 안내 문자·앱 알림 캡처', detail: '사전 통보 시각과 사유가 보이도록 날짜·시간까지 캡처합니다. EU261 통보 시점·국내 기준 청구에 쓰입니다.', critical: true },
      { label: '식비·숙박비·교통비 상세 영수증', detail: '품목·금액·결제 시각이 보이는 상세 영수증. 숙박은 호텔 영수증과 체크인·체크아웃 일시가 필요합니다.', critical: type === 'cancel' },
      { label: '대체편 탑승권·예약 내역', detail: '대체편 제공 시각과 도착 지연을 확인하는 자료입니다.', critical: type === 'cancel' },
      { label: '여행자보험 증권·카드사 청구 양식', detail: '지연·결항 특약, 지연 시간 기준과 한도, 사전 통보 면책 여부를 확인합니다.', critical: false }
    ];
    if (input.route === 'eu') {
      list.push({ label: 'EU261 청구용 서면 사유', detail: '항공사에 특별한 사정 여부와 합리적 조치 내용을 서면으로 요청하고, 답변을 보관합니다.', critical: true });
    }
    if (isKrExempt(input.reason) || findReason(input.reason).euExempt) {
      list.push({ label: '사유 증빙 요구 기록', detail: '항공사가 면책을 주장하면 기상 자료·정비 기록·관제 통보 등 구체적 증빙을 요청하고, 피해 방지를 위한 합리적 조치 내용도 함께 물어보세요.', critical: true });
    }
    return list;
  }

  /**
   * 전체 판정
   * @param {Object} input
   *   type {'delay'|'cancel'}
   *   route {'dom'|'intl_short'|'intl_long'|'eu'}
   *   euDist {'short'|'mid'|'long'} (route==='eu' 일 때)
   *   reason {'airline'|'maintenance'|'weather'|'airport'|'connection'|'unknown'}
   *   delayHours {number} 목적지 도착 기준 지연 시간(시간)
   *   rebookHours {number} 결항 시 대체편 제공까지 걸린 시간(0=대체편 없음)
   *   noticeDays {number} EU 결항 통보 시점(일 전)
   *   fare {number} 지연·불이행 구간 운임(원, 유류할증료·공항이용료 제외)
   */
  function evaluate(input) {
    input = input || {};
    var type = input.type === 'cancel' ? 'cancel' : 'delay';
    var route = input.route || 'dom';
    var euDist = route === 'eu' ? (input.euDist || 'long') : '';
    var reason = findReason(input.reason);
    var delayHours = Math.max(0, toNumber(input.delayHours, 0));
    var rebookHours = Math.max(0, toNumber(input.rebookHours, 0));
    var fare = Math.max(0, Math.round(toNumber(input.fare, 0)));

    var kr = koreanStandard({
      type: type, route: route, euDist: euDist, reason: reason.id,
      delayHours: delayHours, rebookHours: rebookHours, fare: fare
    });
    var eu = eu261({
      type: type, route: route, euDist: euDist, reason: reason.id,
      delayHours: delayHours, rebookHours: rebookHours,
      noticeDays: toInt(input.noticeDays, 0)
    });

    var headline = '';
    if (kr.applicable && kr.exempt) {
      headline = '면책 주장 가능 · 증빙 확인 필요';
    } else if (kr.applicable) {
      headline = '보상 기준 해당';
    } else {
      headline = kr.label;
    }
    if (eu.applies && eu.eligible) {
      headline = '보상 기준 해당 · EU261 최대 €' + eu.amount;
    } else if (eu.applies && eu.label.indexOf('면제') >= 0) {
      headline = '특별한 사정 · 보상 면제 가능';
    }

    return {
      type: type,
      route: route,
      euDist: euDist,
      reason: reason,
      kr: kr,
      eu: eu,
      evidence: evidenceList({ type: type, route: route, reason: reason.id }),
      headline: headline,
      dangerNote: '소비자분쟁해결기준은 합의·권고의 기준(강제력 없음)이며, 항공사 약관이 우선할 수 있습니다. EU261은 EU/EEA 노선에 직접 적용되는 규정입니다. 실제 지급 여부·금액은 항공사 약관과 증빙에 따라 달라질 수 있습니다.'
    };
  }

  var api = {
    KR_DELAY: KR_DELAY,
    KR_INTL_CANCEL: KR_INTL_CANCEL,
    EU_AMOUNT: EU_AMOUNT,
    REASONS: REASONS,
    ROUTES: ROUTES,
    EU_DISTANCES: EU_DISTANCES,
    TYPES: TYPES,
    findReason: findReason,
    isKrExempt: isKrExempt,
    isEuExempt: isEuExempt,
    euDistanceTier: euDistanceTier,
    koreanStandard: koreanStandard,
    eu261: eu261,
    evidenceList: evidenceList,
    evaluate: evaluate,
    formatKrw: formatKrw,
    formatUsd: formatUsd,
    formatHours: formatHours
  };
  g.AirComp = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = { type: 'delay', route: 'dom' };

  function el(id) { return document.getElementById(id); }

  function renderChips(wrapId, attr, items, active) {
    var wrap = el(wrapId);
    if (!wrap) return;
    wrap.innerHTML = items.map(function (item) {
      var on = item.id === active;
      return '<button type="button" class="chip chip--filter' + (on ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + on + '" data-' + attr + '="' + item.id + '">' + item.label + '</button>';
    }).join('');
  }

  function syncFields() {
    var euField = el('cmp-eu-field');
    if (euField) euField.hidden = state.route !== 'eu';
    var rebookField = el('cmp-rebook-field');
    if (rebookField) rebookField.hidden = state.type !== 'cancel';
    var noticeField = el('cmp-notice-field');
    if (noticeField) noticeField.hidden = !(state.route === 'eu' && state.type === 'cancel');
    var delayLabel = el('cmp-delay-label');
    if (delayLabel) {
      delayLabel.textContent = state.type === 'cancel'
        ? '대체편 도착 지연 (목적지 기준, 시간)'
        : '도착 지연 (목적지 기준, 시간)';
    }
  }

  function currentInput() {
    return {
      type: state.type,
      route: state.route,
      euDist: el('cmp-eu-dist') ? el('cmp-eu-dist').value : 'long',
      reason: el('cmp-reason') ? el('cmp-reason').value : 'airline',
      delayHours: el('cmp-delay') ? el('cmp-delay').value : 0,
      rebookHours: el('cmp-rebook') ? el('cmp-rebook').value : 0,
      noticeDays: el('cmp-notice') ? el('cmp-notice').value : 0,
      fare: el('cmp-fare') ? el('cmp-fare').value : 0
    };
  }

  function render() {
    var box = el('cmp-result');
    if (!box) return;
    syncFields();
    var input = currentInput();
    var r = evaluate(input);
    var kr = r.kr;
    var eu = r.eu;

    var html = '';
    html += '<div class="result__head">';
    html += '<p class="result__label">보상 가능성 판정 · ' + (r.type === 'cancel' ? '결항·운송 불이행' : '지연') + '</p>';
    html += '<p class="result__big result__big--comp">' + r.headline + '</p>';
    html += '<p class="result__sub">' + (r.route === 'dom' ? '국내선' : r.route === 'intl_short' ? '국제선(운항 4시간 이내)' : r.route === 'intl_long' ? '국제선(운항 4시간 초과)' : 'EU261 적용편') +
      ' · ' + r.reason.label + '</p>';
    var pillClass = (kr.applicable && kr.exempt && !(eu.applies && eu.eligible)) ? 'result__pill--warn' : 'result__pill--ok';
    var pillText = (kr.applicable && kr.exempt) ? '소비자분쟁해결기준 면책 주장 가능' : (eu.applies && eu.eligible ? 'EU261 최대 €' + eu.amount : '대한민국 기준 적용');
    html += '<p class="result__pill ' + pillClass + '">' + pillText + '</p>';
    html += '</div>';

    html += '<h3 class="result__title">대한민국 소비자분쟁해결기준</h3>';
    html += '<ul class="result__lines">';
    html += '<li><span>적용 구분</span><strong>' + (kr.label || '—') + '</strong></li>';
    if (kr.rate > 0) {
      html += '<li><span>배상 비율</span><strong>운임의 ' + kr.rate + '%</strong></li>';
      html += '<li><span>입력 운임 기준 예상액</span><strong>' + (kr.amount > 0 ? formatKrw(kr.amount) : '운임 입력 시 계산') + '</strong></li>';
    }
    if (kr.usd) {
      html += '<li><span>정액 배상 기준</span><strong>' + formatUsd(kr.usd) + ' (최고한도)</strong></li>';
    }
    html += '<li><span>면책 해당</span><strong>' + (kr.applicable && kr.exempt ? '항공사 증명 시 제외' : '해당 없음') + '</strong></li>';
    html += '</ul>';
    html += '<p class="result__sub" style="margin-top:8px">' + kr.detail + '</p>';

    html += '<h3 class="result__title">EU261 (EC 261/2004)</h3>';
    if (eu.applies) {
      html += '<ul class="result__lines">';
      html += '<li><span>판정</span><strong>' + eu.label + '</strong></li>';
      if (eu.eligible) html += '<li><span>보상 기준액</span><strong>€' + eu.amount + '</strong></li>';
      html += '</ul>';
      html += '<p class="result__sub" style="margin-top:8px">' + eu.detail + '</p>';
      html += '<p class="result__sub" style="margin-top:6px">' + eu.care + '</p>';
    } else {
      html += '<p class="result__sub">' + eu.detail + '</p>';
    }

    html += '<h3 class="result__title">현장 필수 증빙 체크리스트</h3>';
    html += '<div class="result__items">';
    for (var i = 0; i < r.evidence.length; i++) {
      var ev = r.evidence[i];
      html += '<div class="result__item cmp__evidence' + (ev.critical ? ' is-critical' : '') + '">' +
        '<div class="result__item-head"><strong>' + ev.label + '</strong>' +
        '<span class="result__badge ' + (ev.critical ? 'result__badge--warn' : '') + '">' + (ev.critical ? '필수' : '확인') + '</span></div>' +
        '<p class="result__item-meta">' + ev.detail + '</p></div>';
    }
    html += '</div>';

    html += '<ul class="result__flags">';
    html += '<li class="flag flag--warn">' + r.dangerNote + '</li>';
    html += '<li class="flag flag--info">청구·상담: 항공사 고객센터 → 합의가 안 되면 1372 소비자상담센터(한국소비자원). EU261은 항공사 청구 창구 또는 국가별 집행기관에 문의하세요.</li>';
    html += '</ul>';

    box.innerHTML = html;
  }

  function init() {
    var form = el('cmp-form');
    if (!form) return;

    var reasonSelect = el('cmp-reason');
    if (reasonSelect) {
      reasonSelect.innerHTML = REASONS.map(function (item) {
        return '<option value="' + item.id + '">' + item.label + '</option>';
      }).join('');
      reasonSelect.value = 'airline';
    }
    var euSelect = el('cmp-eu-dist');
    if (euSelect) {
      euSelect.innerHTML = EU_DISTANCES.map(function (item) {
        return '<option value="' + item.id + '">' + item.label + '</option>';
      }).join('');
      euSelect.value = 'long';
    }

    renderChips('cmp-type', 'cmp-type', TYPES, state.type);
    renderChips('cmp-route', 'cmp-route', ROUTES.map(function (item) {
      return { id: item.id, label: item.label.replace(' · ', ' ').replace(' (약 3,500km 이내)', '') };
    }), state.route);

    form.addEventListener('input', render);
    form.addEventListener('change', render);
    form.addEventListener('click', function (event) {
      var target = event.target;
      var hit = false;
      while (target && target !== form) {
        if (target.getAttribute) {
          if (target.getAttribute('data-cmp-type')) {
            state.type = target.getAttribute('data-cmp-type');
            hit = true;
          }
          if (target.getAttribute('data-cmp-route')) {
            state.route = target.getAttribute('data-cmp-route');
            hit = true;
          }
        }
        target = target.parentNode;
      }
      if (hit) {
        renderChips('cmp-type', 'cmp-type', TYPES, state.type);
        renderChips('cmp-route', 'cmp-route', ROUTES.map(function (item) {
          return { id: item.id, label: item.label.replace(' · ', ' ').replace(' (약 3,500km 이내)', '') };
        }), state.route);
        render();
      }
    });

    var reset = el('cmp-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        state.type = 'delay';
        state.route = 'dom';
        renderChips('cmp-type', 'cmp-type', TYPES, state.type);
        renderChips('cmp-route', 'cmp-route', ROUTES.map(function (item) {
          return { id: item.id, label: item.label.replace(' · ', ' ').replace(' (약 3,500km 이내)', '') };
        }), state.route);
        if (el('cmp-reason')) el('cmp-reason').value = 'airline';
        if (el('cmp-eu-dist')) el('cmp-eu-dist').value = 'long';
        if (el('cmp-delay')) el('cmp-delay').value = '3';
        if (el('cmp-rebook')) el('cmp-rebook').value = '4';
        if (el('cmp-notice')) el('cmp-notice').value = '1';
        if (el('cmp-fare')) el('cmp-fare').value = '';
        render();
      });
    }

    render();
  }

  g.AirCompUI = { init: init, render: render };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
