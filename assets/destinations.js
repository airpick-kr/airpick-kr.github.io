/* =========================================================================
   에어픽(AirPick) · 주요 취항지 시차·비행시간·입국서류 가이드
   -------------------------------------------------------------------------
   · 인천(ICN) 직항 인기 취항지 20곳의 IANA 시간대, 대표 직항 비행시간,
     비자·전자입국신고서, 전압·플러그, 여권 잔여 유효기간을 담습니다.
   · 현지 시각과 한국과의 시차는 Intl.DateTimeFormat + IANA 시간대로 계산해
     서머타임(DST)이 자동 반영됩니다. (tests/destinations.test.js 에서 검증)
   · 입국 규정은 2026년 12월 18일 공식 안내 기준으로 확인한 값입니다.
     제도가 바뀔 수 있으므로 출발 전 외교부 해외안전여행·대사관·공식 사이트에서
     다시 확인하도록 화면에서도 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-18';
  var SEOUL_TZ = 'Asia/Seoul';

  var REGIONS = [
    { id: 'all', label: '전체' },
    { id: 'japan', label: '일본' },
    { id: 'chinaeast', label: '중화권/동남아' },
    { id: 'americas', label: '미주/대양주' },
    { id: 'europe', label: '유럽' }
  ];

  /* outMin = 인천 → 현지(가는 편), backMin = 현지 → 인천(오는 편).
     비행시간은 국적 항공사 2026년 12월 시간표의 대표 직항값을 분 단위로 적었습니다. */
  var DESTINATIONS = [
    /* ------------------------------------------------------------- 일본 */
    {
      id: 'tokyo', city: '도쿄', en: 'Tokyo', country: '일본', airport: '나리타 NRT · 하네다 HND',
      region: 'japan', tz: 'Asia/Tokyo', outMin: 130, backMin: 140,
      visa: '무비자 90일', visaNote: '관광·친지 방문·회의 등 비영리 단기체재',
      entryLevel: 'recommended', entryName: 'Visit Japan Web',
      entryText: '입국심사와 세관신고 QR을 하나로 통합했습니다. 종이 입국카드·세관신고서로도 입국할 수 있고, 출국 전 등록하면 수속이 빠릅니다. 무료.',
      entryUrl: 'https://www.vjw.digital.go.jp/',
      passport: '체류 기간 동안 유효', passportNote: '6개월 이상 권장(일본은 6개월 의무 규정 없음)',
      power: '100V · A/B형', plug: '어댑터 필요', note: ''
    },
    {
      id: 'osaka', city: '오사카', en: 'Osaka', country: '일본', airport: '간사이 KIX',
      region: 'japan', tz: 'Asia/Tokyo', outMin: 100, backMin: 110,
      visa: '무비자 90일', visaNote: '관광·친지 방문·회의 등 비영리 단기체재',
      entryLevel: 'recommended', entryName: 'Visit Japan Web',
      entryText: '입국심사와 세관신고 QR을 하나로 통합했습니다. 종이 입국카드·세관신고서로도 입국할 수 있고, 출국 전 등록하면 수속이 빠릅니다. 무료.',
      entryUrl: 'https://www.vjw.digital.go.jp/',
      passport: '체류 기간 동안 유효', passportNote: '6개월 이상 권장(일본은 6개월 의무 규정 없음)',
      power: '100V · A/B형', plug: '어댑터 필요', note: ''
    },
    {
      id: 'fukuoka', city: '후쿠오카', en: 'Fukuoka', country: '일본', airport: '후쿠오카 FUK',
      region: 'japan', tz: 'Asia/Tokyo', outMin: 80, backMin: 85,
      visa: '무비자 90일', visaNote: '관광·친지 방문·회의 등 비영리 단기체재',
      entryLevel: 'recommended', entryName: 'Visit Japan Web',
      entryText: '입국심사와 세관신고 QR을 하나로 통합했습니다. 종이 입국카드·세관신고서로도 입국할 수 있고, 출국 전 등록하면 수속이 빠릅니다. 무료.',
      entryUrl: 'https://www.vjw.digital.go.jp/',
      passport: '체류 기간 동안 유효', passportNote: '6개월 이상 권장(일본은 6개월 의무 규정 없음)',
      power: '100V · A/B형', plug: '어댑터 필요', note: ''
    },
    {
      id: 'sapporo', city: '삿포로', en: 'Sapporo', country: '일본', airport: '신치토세 CTS',
      region: 'japan', tz: 'Asia/Tokyo', outMin: 140, backMin: 160,
      visa: '무비자 90일', visaNote: '관광·친지 방문·회의 등 비영리 단기체재',
      entryLevel: 'recommended', entryName: 'Visit Japan Web',
      entryText: '입국심사와 세관신고 QR을 하나로 통합했습니다. 종이 입국카드·세관신고서로도 입국할 수 있고, 출국 전 등록하면 수속이 빠릅니다. 무료.',
      entryUrl: 'https://www.vjw.digital.go.jp/',
      passport: '체류 기간 동안 유효', passportNote: '6개월 이상 권장(일본은 6개월 의무 규정 없음)',
      power: '100V · A/B형', plug: '어댑터 필요', note: ''
    },

    /* --------------------------------------------------- 중화권·동남아 */
    {
      id: 'taipei', city: '타이베이', en: 'Taipei', country: '대만', airport: '타오위안 TPE',
      region: 'chinaeast', tz: 'Asia/Taipei', outMin: 150, backMin: 145,
      visa: '무비자 90일', visaNote: '무비자 체류는 연장 불가 · 확정된 왕복(또는 제3국행) 항공권 필요',
      entryLevel: 'required', entryName: 'TWAC 온라인 입국신고서',
      entryText: '2025년 10월 1일부터 종이 입국신고서가 폐지되어 온라인 제출만 받습니다. 도착 7일 전부터 무료로 등록하고, 공식 twac.immigration.gov.tw에서만 작성하세요.',
      entryUrl: 'https://twac.immigration.gov.tw/',
      passport: '입국일 기준 6개월 이상', passportNote: '한국 여권은 예외 없음',
      power: '110V · A/B형', plug: '어댑터 필요', note: ''
    },
    {
      id: 'hongkong', city: '홍콩', en: 'Hong Kong', country: '홍콩', airport: '홍콩 HKG',
      region: 'chinaeast', tz: 'Asia/Hong_Kong', outMin: 230, backMin: 215,
      visa: '무비자 90일', visaNote: '귀국 또는 제3국행 항공권, 체류 경비 증명 준비',
      entryLevel: 'none', entryName: '입국신고서 없음',
      entryText: '2024년 10월 16일부터 방문객의 입국·출국신고서 제출이 폐지됐습니다. 여권을 제시하면 되고, 여권에 도장 대신 체류 기한이 적힌 종이 슬립을 받습니다.',
      entryUrl: 'https://www.immd.gov.hk/',
      passport: '체류 기간 외 1개월 이상', passportNote: '외교부 기준 · 긴급여권 3개월, e-Channel 등록은 6개월 이상',
      power: '220V · G형', plug: '어댑터 필요', note: ''
    },
    {
      id: 'macau', city: '마카오', en: 'Macau', country: '마카오', airport: '마카오 MFM',
      region: 'chinaeast', tz: 'Asia/Macau', outMin: 235, backMin: 225,
      visa: '무비자 90일', visaNote: '귀국 또는 제3국행 항공권 필요',
      entryLevel: 'none', entryName: '입국신고서 없음',
      entryText: '2013년 7월부터 입국신고서를 쓰지 않습니다. 여권에 도장을 찍지 않고 체류 기한이 적힌 종이 슬립을 주니 출국할 때까지 보관하세요.',
      entryUrl: 'https://www.macaotourism.gov.mo/ko/travelessential/before-you-travel/entry-requirements',
      passport: '체류 종료 후 90일 이상', passportNote: '외교부 안내: 여행 일정 제외 최소 3개월',
      power: '220V · G/D형', plug: '어댑터 필요', note: ''
    },
    {
      id: 'bangkok', city: '방콕', en: 'Bangkok', country: '태국', airport: '수완나품 BKK · 돈므앙 DMK',
      region: 'chinaeast', tz: 'Asia/Bangkok', outMin: 330, backMin: 335,
      visa: '무비자 90일', visaNote: '한·태 사증면제협정(1981년). 2026년 9월 15일 제도 개편 후에도 한국은 90일 유지',
      entryLevel: 'required', entryName: 'TDAC 전자입국신고서',
      entryText: '2025년 5월 1일부터 모든 외국인에게 의무입니다. 도착 3일 전부터 tdac.immigration.go.th에서 무료로 제출하고 확인 메일을 보관하세요. 입국 시 1인 2만 밧 상당 현금을 확인할 수 있습니다.',
      entryUrl: 'https://tdac.immigration.go.th/',
      passport: '입국일 기준 6개월 이상', passportNote: '주태국 대사관 권장 기준',
      power: '220V · A/B/C형', plug: '어댑터 권장', note: ''
    },
    {
      id: 'danang', city: '다낭', en: 'Da Nang', country: '베트남', airport: '다낭 DAD',
      region: 'chinaeast', tz: 'Asia/Ho_Chi_Minh', outMin: 275, backMin: 270,
      visa: '무비자 45일', visaNote: '2028년 3월 14일까지(결의 44/NQ-CP). 45일 초과 시 e-visa 최대 90일(단수 25달러·복수 50달러)',
      entryLevel: 'none', entryName: '사전 입국신고 없음',
      entryText: '입국 전에 의무적으로 내는 온라인 신고는 없습니다. 출국 항공권과 숙소 정보를 준비하세요. 호찌민(깜랑) 공항은 전자입국카드가 권장 단계로만 운영됩니다.',
      entryUrl: 'https://evisa.gov.vn/',
      passport: '입국일 기준 6개월 이상', passportNote: '',
      power: '220V · A/C형', plug: '어댑터 권장', note: ''
    },
    {
      id: 'nhatrang', city: '나트랑', en: 'Nha Trang', country: '베트남', airport: '깜라인 CXR',
      region: 'chinaeast', tz: 'Asia/Ho_Chi_Minh', outMin: 305, backMin: 300,
      visa: '무비자 45일', visaNote: '2028년 3월 14일까지(결의 44/NQ-CP). 45일 초과 시 e-visa 최대 90일(단수 25달러·복수 50달러)',
      entryLevel: 'none', entryName: '사전 입국신고 없음',
      entryText: '입국 전에 의무적으로 내는 온라인 신고는 없습니다. 출국 항공권과 숙소 정보를 준비하세요. 호찌민(깜랑) 공항은 전자입국카드가 권장 단계로만 운영됩니다.',
      entryUrl: 'https://evisa.gov.vn/',
      passport: '입국일 기준 6개월 이상', passportNote: '',
      power: '220V · A/C형', plug: '어댑터 권장', note: ''
    },
    {
      id: 'cebu', city: '세부', en: 'Cebu', country: '필리핀', airport: '막탄-세부 CEB',
      region: 'chinaeast', tz: 'Asia/Manila', outMin: 275, backMin: 270,
      visa: '무비자 30일', visaNote: '30일 초과 시 현지 이민국에서 29일 연장 또는 국내에서 59일 임시방문비자',
      entryLevel: 'required', entryName: 'eTravel 전자입국신고',
      entryText: '도착 72시간 전부터 etravel.gov.ph에서 무료로 등록합니다. 입국신고·건강신고·세관신고를 QR 하나로 처리하며, QR은 화면 캡처해 보관하세요.',
      entryUrl: 'https://etravel.gov.ph/',
      passport: '입국일 기준 6개월 이상', passportNote: '필리핀을 떠나는 항공권 필요',
      power: '220V · A/B/C형', plug: '어댑터 권장', note: ''
    },
    {
      id: 'singapore', city: '싱가포르', en: 'Singapore', country: '싱가포르', airport: '창이 SIN',
      region: 'chinaeast', tz: 'Asia/Singapore', outMin: 385, backMin: 380,
      visa: '무비자 90일', visaNote: '관광·단기 출장 목적',
      entryLevel: 'required', entryName: 'SGAC 도착카드',
      entryText: '도착일을 포함해 3일 전부터 SG Arrival Card(전자 건강신고 포함)를 무료로 제출합니다. 웹(eservices.ica.gov.sg) 또는 MyICA 앱에서 작성하세요.',
      entryUrl: 'https://eservices.ica.gov.sg/sgarrivalcard/',
      passport: '입국일 기준 6개월 이상', passportNote: '주싱가포르 대사관 안내 기준',
      power: '230V · G형', plug: '어댑터 필요', note: ''
    },
    {
      id: 'bali', city: '발리', en: 'Bali', country: '인도네시아', airport: '덴파사르 DPS',
      region: 'chinaeast', tz: 'Asia/Makassar', outMin: 425, backMin: 415,
      visa: '도착비자 30일', visaNote: 'B1 VOA 또는 e-VOA 50만 루피아(약 3만 6천 원), 1회 30일 연장 가능. 한국은 무비자 대상이 아님',
      entryLevel: 'required', entryName: 'e-VOA · All Indonesia · 발리 관광세',
      entryText: 'e-VOA는 evisa.imigrasi.go.id에서 미리 신청하거나 공항에서 도착비자를 받습니다. All Indonesia 도착신고를 도착 3일 전부터 무료로 내고, 발리 관광세 15만 루피아(약 1만 1천 원)는 Love Bali에서 따로 냅니다.',
      entryUrl: 'https://evisa.imigrasi.go.id/',
      passport: '입국일 기준 6개월 이상', passportNote: '귀국 또는 제3국행 항공권 필요',
      power: '230V · C/F형', plug: '그대로 사용 가능',
      note: '도착비자 요금 인상안(2026년 8월 발표)은 시행일이 정해지지 않았습니다. 결제 화면의 실제 금액을 확인하세요.'
    },

    /* --------------------------------------------------- 미주·대양주 */
    {
      id: 'guam', city: '괌', en: 'Guam', country: '미국(괌)', airport: '괌 GUM',
      region: 'americas', tz: 'Pacific/Guam', outMin: 265, backMin: 260,
      visa: '무비자 45일(G-CNMI)', visaNote: '유효한 ESTA가 있으면 최대 90일',
      entryLevel: 'required', entryName: 'G-CNMI ETA (무료)',
      entryText: '2024년 11월 30일부터 의무입니다. 출발 5일 전까지 g-cnmi-eta.cbp.dhs.gov에서 무료로 신청하고, 유효한 ESTA·미국 비자가 있으면 면제됩니다. 괌 전자세관신고서(EDF)는 따로 작성합니다.',
      entryUrl: 'https://g-cnmi-eta.cbp.dhs.gov/',
      passport: '체류 기간 동안 유효', passportNote: '한국은 미국 6개월 규정 면제국 · 6개월 이상 권장',
      power: '110V · A/B형', plug: '어댑터 필요', note: ''
    },
    {
      id: 'honolulu', city: '호놀룰루', en: 'Honolulu', country: '미국(하와이)', airport: '호놀룰루 HNL',
      region: 'americas', tz: 'Pacific/Honolulu', outMin: 470, backMin: 655,
      visa: '무비자 90일(VWP)', visaNote: '비자면제프로그램 · 전자여권 필수',
      entryLevel: 'required', entryName: 'ESTA',
      entryText: '전자여권으로 출발 전 ESTA 승인을 받아야 탑승할 수 있습니다. 수수료 40.62달러(2026년 10월 16일부터), 승인 시 2년 또는 여권 만료일까지 유효합니다. 공식 esta.cbp.dhs.gov에서만 신청하세요.',
      entryUrl: 'https://esta.cbp.dhs.gov/',
      passport: '체류 기간 동안 유효', passportNote: '한국은 미국 6개월 규정 면제국 · 6개월 이상 권장',
      power: '120V · A/B형', plug: '어댑터 필요', note: ''
    },
    {
      id: 'losangeles', city: '로스앤젤레스', en: 'Los Angeles', country: '미국', airport: '로스앤젤레스 LAX',
      region: 'americas', tz: 'America/Los_Angeles', outMin: 660, backMin: 815,
      visa: '무비자 90일(VWP)', visaNote: '비자면제프로그램 · 전자여권 필수',
      entryLevel: 'required', entryName: 'ESTA',
      entryText: '전자여권으로 출발 전 ESTA 승인을 받아야 탑승할 수 있습니다. 수수료 40.62달러(2026년 10월 16일부터), 승인 시 2년 또는 여권 만료일까지 유효합니다. 공식 esta.cbp.dhs.gov에서만 신청하세요.',
      entryUrl: 'https://esta.cbp.dhs.gov/',
      passport: '체류 기간 동안 유효', passportNote: '한국은 미국 6개월 규정 면제국 · 6개월 이상 권장',
      power: '120V · A/B형', plug: '어댑터 필요', note: ''
    },
    {
      id: 'newyork', city: '뉴욕', en: 'New York', country: '미국', airport: '존 F. 케네디 JFK',
      region: 'americas', tz: 'America/New_York', outMin: 840, backMin: 945,
      visa: '무비자 90일(VWP)', visaNote: '비자면제프로그램 · 전자여권 필수',
      entryLevel: 'required', entryName: 'ESTA',
      entryText: '전자여권으로 출발 전 ESTA 승인을 받아야 탑승할 수 있습니다. 수수료 40.62달러(2026년 10월 16일부터), 승인 시 2년 또는 여권 만료일까지 유효합니다. 공식 esta.cbp.dhs.gov에서만 신청하세요.',
      entryUrl: 'https://esta.cbp.dhs.gov/',
      passport: '체류 기간 동안 유효', passportNote: '한국은 미국 6개월 규정 면제국 · 6개월 이상 권장',
      power: '120V · A/B형', plug: '어댑터 필요', note: ''
    },

    /* ------------------------------------------------------------- 유럽 */
    {
      id: 'paris', city: '파리', en: 'Paris', country: '프랑스', airport: '샤를드골 CDG',
      region: 'europe', tz: 'Europe/Paris', outMin: 870, backMin: 740,
      visa: '무비자 90일(쉥겐)', visaNote: '180일 중 90일. 프랑스는 한·프랑스 협정으로 본토 90일 추가 가능(국경에서 의사 밝힘)',
      entryLevel: 'none', entryName: 'ETIAS 시행 전 · EES 입국등록',
      entryText: '2026년 12월 현재 ETIAS는 시행 전이며 운영 개시는 2027년 2분기로 계획되어 있습니다. 지금은 신청할 수 없으니 결제를 요구하는 사이트에 주의하세요. EES는 2026년 4월 10일부터 전면 시행되어 첫 입국 때 지문과 얼굴을 등록합니다.',
      entryUrl: 'https://travel-europe.europa.eu/etias_ko',
      passport: '출국일 기준 3개월 이상', passportNote: '발급일로부터 10년 이내 여권',
      power: '230V · C/E형', plug: '그대로 사용 가능', note: ''
    },
    {
      id: 'london', city: '런던', en: 'London', country: '영국', airport: '히스로 LHR',
      region: 'europe', tz: 'Europe/London', outMin: 890, backMin: 750,
      visa: '무비자 6개월', visaNote: '관광·가족 방문 등 비영리 단기 방문',
      entryLevel: 'required', entryName: '영국 ETA',
      entryText: '2026년 2월 25일부터 한국인에게 ETA가 의무입니다. 수수료 20파운드, 승인 시 2년 또는 여권 만료일까지 유효합니다. gov.uk/eta 또는 UK ETA 앱에서 신청하고 보통 1일 이내(최대 3일) 결과가 나옵니다.',
      entryUrl: 'https://www.gov.uk/eta',
      passport: '체류 기간 동안 유효', passportNote: '6개월 의무 규정 없음',
      power: '230V · G형', plug: '어댑터 필요', note: ''
    },

    /* ------------------------------------------------------------- 대양주 */
    {
      id: 'sydney', city: '시드니', en: 'Sydney', country: '호주', airport: '킹스포드 스미스 SYD',
      region: 'americas', tz: 'Australia/Sydney', outMin: 605, backMin: 640,
      visa: '무비자 3개월(ETA)', visaNote: '입국할 때마다 최대 3개월 · 승인일부터 12개월 복수 입국',
      entryLevel: 'required', entryName: '호주 ETA (서브클래스 601)',
      entryText: '호주 내무부 Australian ETA 앱에서만 신청합니다. 앱 서비스 요금 20호주달러, 승인은 대개 즉시 나옵니다. 여권을 새로 발급받으면 ETA도 다시 신청해야 합니다.',
      entryUrl: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/electronic-travel-authority-601',
      passport: '체류 기간 동안 유효', passportNote: '공식 최소 기간 없음 · 6개월 이상 권장',
      power: '230V · I형', plug: '어댑터 필요', note: ''
    },
  ];

  /* ------------------------------------------------------------- 계산·표시 */
  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function minutesToText(min) {
    var m = Math.round(Number(min) || 0);
    var h = Math.floor(m / 60);
    var r = m % 60;
    if (h && r) return h + '시간 ' + r + '분';
    if (h) return h + '시간';
    return r + '분';
  }

  function flightOutText(d) { return '약 ' + minutesToText(d.outMin); }
  function flightBackText(d) { return '약 ' + minutesToText(d.backMin); }
  function roundTripMin(d) { return (d.outMin || 0) + (d.backMin || 0); }
  function roundTripText(d) { return '약 ' + minutesToText(roundTripMin(d)); }

  function findById(id) {
    for (var i = 0; i < DESTINATIONS.length; i++) {
      if (DESTINATIONS[i].id === id) return DESTINATIONS[i];
    }
    return null;
  }

  function regionById(id) {
    for (var i = 0; i < REGIONS.length; i++) {
      if (REGIONS[i].id === id) return REGIONS[i];
    }
    return null;
  }

  function regionLabel(id) {
    var r = regionById(id);
    return r ? r.label : '';
  }

  function countForRegion(region) {
    if (!region || region === 'all') return DESTINATIONS.length;
    var n = 0;
    for (var i = 0; i < DESTINATIONS.length; i++) {
      if (DESTINATIONS[i].region === region) n++;
    }
    return n;
  }

  function entryBadge(d) {
    if (d.entryLevel === 'required') return '사전 절차 필수';
    if (d.entryLevel === 'recommended') return '등록 권장';
    return '사전 신고 없음';
  }

  /* --------------------------------------------------------------- 시간대 */
  function intlAvailable() {
    return typeof Intl !== 'undefined' && Intl && typeof Intl.DateTimeFormat === 'function';
  }

  var WEEKDAYS = { Sun: '일', Mon: '월', Tue: '화', Wed: '수', Thu: '목', Fri: '금', Sat: '토' };

  /* 주어진 시각(date)을 IANA 시간대의 연·월·일·시·분·초·요일로 바꿉니다. */
  function partsOf(date, timeZone) {
    if (!intlAvailable()) return null;
    var fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      weekday: 'short', hourCycle: 'h23'
    });
    var arr = fmt.formatToParts ? fmt.formatToParts(date) : null;
    if (!arr) return null;
    var out = {};
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] && arr[i].type && arr[i].type !== 'literal') out[arr[i].type] = arr[i].value;
    }
    var hour = Number(out.hour);
    if (hour === 24) hour = 0;
    return {
      year: Number(out.year), month: Number(out.month), day: Number(out.day),
      hour: hour, minute: Number(out.minute), second: Number(out.second),
      weekday: out.weekday || ''
    };
  }

  /* UTC 기준 분 오프셋. 서머타임은 지정한 시각의 IANA 규칙으로 자동 결정됩니다. */
  function tzOffsetMinutes(timeZone, date) {
    var d = date instanceof Date ? date : new Date(date || Date.now());
    var p = partsOf(d, timeZone);
    if (!p) return null;
    var asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    var whole = Math.floor(d.getTime() / 1000) * 1000;
    return Math.round((asUTC - whole) / 60000);
  }

  /* 목적지 시간대 오프셋 − 서울 오프셋 (분). 양수면 한국보다 빠름. */
  function timeDiffMinutes(timeZone, date) {
    var d = date instanceof Date ? date : new Date(date || Date.now());
    var target = tzOffsetMinutes(timeZone, d);
    var seoul = tzOffsetMinutes(SEOUL_TZ, d);
    if (target === null || seoul === null) return null;
    return target - seoul;
  }

  function describeDiff(minutes) {
    if (minutes === null || typeof minutes === 'undefined') return '시차 계산 불가';
    if (minutes === 0) return '한국과 시차 없음';
    var abs = Math.abs(minutes);
    var h = Math.floor(abs / 60);
    var m = abs % 60;
    var span = h ? (h + '시간' + (m ? ' ' + m + '분' : '')) : (m + '분');
    return minutes > 0 ? ('한국보다 ' + span + ' 빠름') : ('한국보다 ' + span + ' 느림');
  }

  function formatTime(date, timeZone) {
    var p = partsOf(date, timeZone);
    if (!p) return '--:--:--';
    return pad2(p.hour) + ':' + pad2(p.minute) + ':' + pad2(p.second);
  }

  function formatDate(date, timeZone) {
    var p = partsOf(date, timeZone);
    if (!p) return '';
    return p.month + '월 ' + p.day + '일 (' + (WEEKDAYS[p.weekday] || '') + ')';
  }

  /* --------------------------------------------------------------- 검색 */
  function searchBlob(d) {
    return [
      d.city, d.en, d.country, d.airport, d.visa, d.visaNote,
      d.entryName, d.entryText, d.passport, d.passportNote,
      d.power, d.plug, d.note || ''
    ].join(' ').toLowerCase();
  }

  function filterDestinations(list, region, query) {
    var items = list || DESTINATIONS;
    var r = region || 'all';
    var tokens = String(query || '').toLowerCase().replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    return items.filter(function (d) {
      if (r !== 'all' && d.region !== r) return false;
      if (!tokens.length) return true;
      var blob = searchBlob(d);
      for (var i = 0; i < tokens.length; i++) {
        if (blob.indexOf(tokens[i]) < 0) return false;
      }
      return true;
    });
  }

  g.Destinations = {
    UPDATED: UPDATED,
    SEOUL_TZ: SEOUL_TZ,
    REGIONS: REGIONS,
    DESTINATIONS: DESTINATIONS,
    minutesToText: minutesToText,
    flightOutText: flightOutText,
    flightBackText: flightBackText,
    roundTripMin: roundTripMin,
    roundTripText: roundTripText,
    findById: findById,
    regionById: regionById,
    regionLabel: regionLabel,
    countForRegion: countForRegion,
    entryBadge: entryBadge,
    partsOf: partsOf,
    tzOffsetMinutes: tzOffsetMinutes,
    timeDiffMinutes: timeDiffMinutes,
    describeDiff: describeDiff,
    formatTime: formatTime,
    formatDate: formatDate,
    searchBlob: searchBlob,
    filterDestinations: filterDestinations
  };

  /* --------------------------------------------------------------- 화면 */
  var state = { region: 'all', query: '' };
  var clockRefs = [];
  var timer = null;

  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function esc(text) {
    return String(text === null || typeof text === 'undefined' ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function badgeClass(level) {
    if (level === 'required') return 'is-required';
    if (level === 'recommended') return 'is-recommended';
    return 'is-none';
  }

  function cardHTML(d) {
    var out = '' +
      '<article class="dest__card" data-dest-id="' + esc(d.id) + '" aria-labelledby="dest-h-' + esc(d.id) + '">' +
        '<header class="dest__head">' +
          '<div class="dest__heading">' +
            '<h3 class="dest__city" id="dest-h-' + esc(d.id) + '">' + esc(d.city) +
              '<span class="dest__country">' + esc(d.country) + '</span></h3>' +
            '<p class="dest__airport">' + esc(d.airport) + '</p>' +
          '</div>' +
          '<span class="dest__badge ' + badgeClass(d.entryLevel) + '">' + esc(entryBadge(d)) + '</span>' +
        '</header>' +
        '<div class="dest__clock">' +
          '<span class="dest__time" data-dest-time="' + esc(d.id) + '">--:--:--</span>' +
          '<span class="dest__date" data-dest-date="' + esc(d.id) + '"></span>' +
          '<span class="dest__diff" data-dest-diff="' + esc(d.id) + '"></span>' +
        '</div>' +
        '<dl class="dest__facts">' +
          '<div class="dest__fact">' +
            '<dt>인천 출발 직항</dt>' +
            '<dd><strong>왕복 ' + esc(roundTripText(d)) + '</strong>' +
              '<span class="dest__sub">가는 편 ' + esc(flightOutText(d)) + ' · 오는 편 ' + esc(flightBackText(d)) + '</span></dd>' +
          '</div>' +
          '<div class="dest__fact">' +
            '<dt>비자·체류</dt>' +
            '<dd><strong>' + esc(d.visa) + '</strong>' +
              (d.visaNote ? '<span class="dest__sub">' + esc(d.visaNote) + '</span>' : '') + '</dd>' +
          '</div>' +
          '<div class="dest__fact">' +
            '<dt>전자입국·신고</dt>' +
            '<dd><strong>' + esc(d.entryName) + '</strong>' +
              '<span class="dest__sub">' + esc(d.entryText) + '</span></dd>' +
          '</div>' +
          '<div class="dest__fact">' +
            '<dt>전압·플러그</dt>' +
            '<dd><strong>' + esc(d.power) + '</strong>' +
              '<span class="dest__sub">' + esc(d.plug) + '</span></dd>' +
          '</div>' +
          '<div class="dest__fact">' +
            '<dt>여권 유효기간</dt>' +
            '<dd><strong>' + esc(d.passport) + '</strong>' +
              (d.passportNote ? '<span class="dest__sub">' + esc(d.passportNote) + '</span>' : '') + '</dd>' +
          '</div>' +
        '</dl>' +
        '<p class="dest__official"><a href="' + esc(d.entryUrl) + '" target="_blank" rel="noopener">공식 안내 확인 →</a></p>' +
        (d.note ? '<p class="dest__note">' + esc(d.note) + '</p>' : '') +
      '</article>';
    return out;
  }

  function renderChips() {
    var box = el('dest-chips');
    if (!box) return;
    box.innerHTML = REGIONS.map(function (r) {
      var checked = state.region === r.id;
      return '<button type="button" class="chip chip--filter" role="radio" data-dest-region="' + esc(r.id) + '"' +
        ' aria-checked="' + (checked ? 'true' : 'false') + '">' + esc(r.label) +
        '<span class="chip__n">' + countForRegion(r.id) + '</span></button>';
    }).join('');
  }

  function bindClockRefs() {
    var list = el('dest-list');
    clockRefs = [];
    if (!list) return;
    var cards = list.querySelectorAll('.dest__card');
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].getAttribute('data-dest-id');
      var d = findById(id);
      if (!d) continue;
      clockRefs.push({
        dest: d,
        time: cards[i].querySelector('.dest__time'),
        date: cards[i].querySelector('.dest__date'),
        diff: cards[i].querySelector('.dest__diff')
      });
    }
  }

  function tick() {
    if (!clockRefs.length) return;
    var now = new Date();
    for (var i = 0; i < clockRefs.length; i++) {
      var ref = clockRefs[i];
      if (ref.time) ref.time.textContent = formatTime(now, ref.dest.tz);
      if (ref.date) ref.date.textContent = formatDate(now, ref.dest.tz);
      if (ref.diff) ref.diff.textContent = describeDiff(timeDiffMinutes(ref.dest.tz, now));
    }
  }

  function updateCount(shown) {
    var count = el('dest-count');
    if (!count) return;
    var total = DESTINATIONS.length;
    count.textContent = (shown === total ? '전체 ' + total + '곳' : shown + '곳 / 전체 ' + total + '곳') +
      ' · 현지 시각은 이 기기 시계 기준으로 1초마다 갱신 · 기준일 ' + UPDATED;
  }

  function renderCards() {
    var list = el('dest-list');
    if (!list) return;
    var items = filterDestinations(DESTINATIONS, state.region, state.query);
    list.innerHTML = items.map(cardHTML).join('');
    list.hidden = items.length === 0;
    var empty = el('dest-empty');
    if (empty) empty.hidden = items.length > 0;
    updateCount(items.length);
    bindClockRefs();
    tick();
  }

  function setRegion(region) {
    if (!regionById(region)) region = 'all';
    state.region = region;
    var box = el('dest-chips');
    if (box) {
      var buttons = box.querySelectorAll('[data-dest-region]');
      for (var i = 0; i < buttons.length; i++) {
        var on = buttons[i].getAttribute('data-dest-region') === region;
        buttons[i].setAttribute('aria-checked', on ? 'true' : 'false');
      }
    }
    renderCards();
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    var box = el('dest-list');
    if (!box) return;

    renderChips();
    renderCards();

    var chips = el('dest-chips');
    if (chips) {
      chips.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== chips && !target.getAttribute('data-dest-region')) {
          target = target.parentNode;
        }
        if (!target || target === chips) return;
        setRegion(target.getAttribute('data-dest-region'));
      });
    }

    var input = el('dest-search');
    var clear = el('dest-clear');
    var syncClear = function () {
      if (clear) clear.hidden = !(input && input.value);
    };
    if (input) {
      input.addEventListener('input', function () {
        state.query = input.value;
        syncClear();
        renderCards();
      });
    }
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) {
          input.value = '';
          input.focus();
        }
        state.query = '';
        syncClear();
        renderCards();
      });
    }
    var form = el('dest-form');
    if (form) {
      form.addEventListener('submit', function (event) { event.preventDefault(); });
    }
    syncClear();

    if (timer === null && g.setInterval) {
      timer = g.setInterval(tick, 1000);
    }
  }

  g.DestinationsUI = { init: init, render: renderCards, tick: tick, state: state };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
