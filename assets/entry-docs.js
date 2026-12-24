/* =========================================================================
   에어픽(AirPick) · 국가별 입국서류·비자 빠른 체크리스트
   -------------------------------------------------------------------------
   · 순수 데이터·계산 로직(EntryDocs)과 화면 연결(EntryDocsUI)을 나눠 둡니다.
     데이터와 계산은 tests/entry-docs.test.js 에서 검증합니다.
   · 기준일 2026-12-19. 값은 각국 정부·대사관 공식 안내를 확인해 적었습니다.
       - 일본: 무비자 90일, Visit Japan Web(권장·무료), JESTA는 시행 전
       - 미국: ESTA 필수, 40.62달러(2026-10-16부터), 2년 또는 여권 만료일까지
       - 괌·사이판: G-CNMI ETA(무료, 출발 5일 전까지) + Guam EDF(도착 72시간 전부터)
       - 유럽(쉥겐): 무비자 90/180일, ETIAS 2027년 2분기 예정(현재 신청 불가),
         EES 2026-04-10 전면 시행, 여권 출국일 기준 3개월 이상·발급 10년 이내
       - 영국: ETA 20파운드, 2년 또는 여권 만료일까지
       - 태국: 무비자 90일(한·태 협정), TDAC(무료, 도착일 포함 3일 이내)
       - 베트남: 무비자 45일(2028-03-14까지), PAI(권장), e-Visa(최대 90일·25/50달러)
       - 대만: 무비자 90일, TWAC(무료, 도착일 포함 7일 이내), 재방문 럭키드로우
       - 중국: 무비자 30일(2028-12-31까지 연장, 2026-12-01 발표)
       - 필리핀 eTravel, 싱가포르 SGAC, 인도네시아 e-VOA·All Indonesia·발리 관세,
         호주 ETA, 홍콩·마카오 입국신고 없음
   · 입국 규정은 예고 없이 바뀔 수 있으므로 화면에서 외교부 해외안전여행·공식
     사이트 재확인을 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-19';
  var STORAGE_KEY = 'airpick.entrydocs.v1';
  var DATE_KEY = 'airpick.entrydocs.date.v1';

  var REGIONS = [
    { id: 'all', label: '전체' },
    { id: 'japan', label: '일본' },
    { id: 'chinaeast', label: '중화권' },
    { id: 'seasia', label: '동남아' },
    { id: 'americas', label: '미주·괌' },
    { id: 'europe', label: '유럽·대양주' }
  ];

  var REQUIRED = 'required';
  var RECOMMEND = 'recommend';
  var INFO = 'info';

  var COUNTRIES = [
    {
      id: 'japan', flag: '🇯🇵', name: '일본', full: '일본 (도쿄·오사카·후쿠오카·삿포로)', region: 'japan',
      aliases: ['도쿄', '오사카', '후쿠오카', '삿포로', '나리타', '하네다', '간사이', '신치토세', 'NRT', 'HND', 'KIX', 'CTS', 'Japan'],
      visa: '무비자 90일',
      visaNote: '관광·친지 방문·회의 등 비영리 단기체재. 취업·유학은 별도 비자 필요',
      passport: '체류 기간 동안 유효',
      passportNote: '일본은 최소 잔여기간 규정이 없고 6개월 이상 권장',
      entryLevel: 'recommended', entryName: 'Visit Japan Web (권장 · 무료)',
      entryCost: '무료',
      entryWhen: '출발 전 등록 · 도착 전 QR 완료',
      entryValidity: '1회 입국마다 새로 등록 · 가족은 1인씩',
      entryText: '입국심사와 세관신고 QR을 하나로 통합한 일본 디지털청 서비스입니다. 필수는 아니어서 종이 입국카드·세관신고서로도 입국할 수 있지만, 미리 등록하면 수속이 빠릅니다.',
      entryNote: '일본판 전자여행허가 JESTA는 2026년 6월 법 공포 후 아직 시행 전(2028년도 도입 목표)이라 지금은 신청할 것이 없습니다. 비슷한 이름의 유료 대행 사이트에 주의하세요.',
      links: [
        { label: 'Visit Japan Web 공식', url: 'https://www.vjw.digital.go.jp/' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '여권', detail: '체류 기간 동안 유효 · 6개월 이상 권장', level: REQUIRED },
        { label: '왕복(출국) 항공권', detail: '예약 확인서 또는 e-티켓 저장', level: REQUIRED },
        { label: 'Visit Japan Web QR', detail: '입국심사·세관신고 통합 · 무료 · 권장', level: RECOMMEND },
        { label: '숙소·귀국 일정', detail: '입국심사에서 확인될 수 있어 예약 내역을 화면 캡처', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 유효기간 확인', detail: '체류 기간 동안 유효한지 확인하고, 만료가 가까우면 6개월 이상 남도록 재발급하세요.' },
        { id: 'vjw', offset: 7, label: 'Visit Japan Web 등록 (권장)', detail: '여권·항공편명·숙소 주소를 넣고 입국심사·세관신고 QR을 만듭니다.' },
        { id: 'stay', offset: 3, label: '숙소·귀국 항공권 저장', detail: '첫 숙소 이름·주소와 귀국 항공편을 오프라인에서도 볼 수 있게 저장하세요.' },
        { id: 'qr', offset: 1, label: 'QR·여권 사진 캡처', detail: '입국심사 QR 화면과 여권 사진면을 휴대폰에 저장해 두세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·탑승권 준비', detail: '입국심사에서 지문·얼굴을 등록하고 체류지를 확인받을 수 있습니다.' }
      ],
      caution: '무비자 체류는 연장·취업이 불가능합니다. 입국심사관이 방문 목적을 확인할 수 있으니 귀국 항공권과 숙소 정보를 준비하세요.'
    },
    {
      id: 'usa', flag: '🇺🇸', name: '미국', full: '미국 본토 (뉴욕·LA·하와이)', region: 'americas',
      aliases: ['미국', '뉴욕', '로스앤젤레스', 'LA', '하와이', '호놀룰루', 'JFK', 'LAX', 'HNL', 'USA', 'United States', 'ESTA'],
      visa: '무비자 90일 (VWP)',
      visaNote: '비자면제프로그램 · 전자여권 필수 · 체류 연장 불가',
      passport: '체류 기간 동안 유효',
      passportNote: '한국은 미국의 6개월 규정 면제국 · 6개월 이상 권장 · 전자여권 필수',
      entryLevel: 'required', entryName: 'ESTA (전자여행허가)',
      entryCost: '40.62달러 (2026-10-16부터)',
      entryWhen: '출발 전 승인 필수 · 예약 즉시 신청 권장',
      entryValidity: '승인일부터 2년 또는 여권 만료일까지 · 1회 90일',
      entryText: '전자여권 소지 비자면제프로그램(VWP) 여행자는 출발 전 ESTA 승인을 받아야 탑승할 수 있습니다. 승인돼도 입국을 보장하지 않으며, 도착 시 CBP 심사를 받습니다.',
      entryNote: '수수료는 2026년 10월 16일부터 40.62달러입니다(2026년 1월 40.27달러, 그전 21달러에서 인상). 새 여권을 발급받으면 ESTA도 다시 신청해야 합니다. 공식 사이트 esta.cbp.dhs.gov 외의 유료 대행에 주의하세요.',
      links: [
        { label: 'ESTA 공식 신청', url: 'https://esta.cbp.dhs.gov/' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '전자여권', detail: '체류 기간 동안 유효 · 6개월 이상 권장', level: REQUIRED },
        { label: 'ESTA 승인', detail: '출발 전 승인 필수 · 40.62달러 · 2년 또는 여권 만료일까지', level: REQUIRED },
        { label: '왕복(출국) 항공권', detail: '예약 확인서 저장', level: REQUIRED },
        { label: '숙소·일정 확인서', detail: '도착 시 체류지·방문 목적을 확인받을 수 있음', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '전자여권·유효기간 확인', detail: '전자여권이어야 ESTA를 신청할 수 있습니다. 새 여권이면 ESTA도 새로 신청하세요.' },
        { id: 'esta', offset: 14, label: 'ESTA 신청', detail: 'esta.cbp.dhs.gov에서 여권·항공편 정보로 신청합니다. 보통 즉시~72시간 안에 결과가 나옵니다.' },
        { id: 'stay', offset: 3, label: '숙소·일정 정리', detail: '첫 숙소 주소와 귀국 항공편을 저장하세요.' },
        { id: 'approval', offset: 1, label: 'ESTA 승인번호 저장', detail: '승인 화면·승인번호를 캡처해 두세요. 출력본은 입국 때 꼭 필요한 것은 아닙니다.' },
        { id: 'depart', offset: 0, label: '출국 — 전자여권·탑승권', detail: '탑승 전 항공사가 ESTA 승인을 확인합니다.' }
      ],
      caution: 'ESTA는 비자가 아닙니다. 취업·유학·90일 초과 체류는 별도 비자가 필요하고, 승인 뒤에도 입국 가능 여부는 CBP가 결정합니다.'
    },
    {
      id: 'guam', flag: '🇬🇺', name: '괌·사이판', full: '괌·북마리아나제도 (사이판)', region: 'americas',
      aliases: ['괌', '사이판', '북마리아나', 'GUM', 'SPN', 'Guam', 'Saipan', 'G-CNMI ETA', 'EDF'],
      visa: '무비자 45일 (Guam-CNMI VWP)',
      visaNote: '괌·북마리아나제도에만 45일 이내 체류. 하와이·본토 경유·방문 시 ESTA 필요',
      passport: '체류 기간 동안 유효',
      passportNote: 'G-CNMI VWP 참가국 여권은 6개월 이상 유효기간 필요',
      entryLevel: 'required', entryName: 'G-CNMI ETA (무료) + Guam EDF',
      entryCost: '무료 (ETA·EDF 모두)',
      entryWhen: 'ETA 출발 5일 전까지 · EDF 도착 72시간 전부터',
      entryValidity: 'ETA 2년 또는 여권 만료일까지 · 1회 45일',
      entryText: '괌·사이판 전용 비자면체프로그램(G-CNMI VWP)으로 갈 때는 무료 G-CNMI ETA를 받아야 합니다. 유효한 ESTA가 있으면 ETA는 면제됩니다. 도착 전에는 괌 전자세관신고서(Guam EDF)를 따로 냅니다.',
      entryNote: '유아·어린이를 포함해 모든 탑승자가 각자 ETA·EDF 대상입니다(EDF는 같은 가구 가족 1건). 하와이나 미국 본토를 경유·방문하는 일정이면 ESTA(40.62달러) 또는 미국 비자가 필요합니다.',
      links: [
        { label: 'G-CNMI ETA 공식', url: 'https://g-cnmi-eta.cbp.dhs.gov/' },
        { label: '괌 전자세관신고서(Guam EDF)', url: 'https://cqa.guam.gov/' },
        { label: '괌 관광청 입국 안내', url: 'https://www.visitguam.com/about-guam/entry-and-exit-formalities/' }
      ],
      docs: [
        { label: '여권', detail: '체류 기간 동안 유효 · 6개월 이상 필요', level: REQUIRED },
        { label: 'G-CNMI ETA', detail: '출발 5일 전까지 신청 · 무료 · 유효한 ESTA 있으면 면제', level: REQUIRED },
        { label: 'Guam EDF', detail: '도착 72시간 전부터 · 같은 가구 가족 1건', level: REQUIRED },
        { label: '45일 이내 출국 항공권', detail: '귀국 또는 제3국행 항공권', level: REQUIRED }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 6개월 이상 확인', detail: '괌·사이판은 여권 6개월 이상 유효기간이 필요합니다.' },
        { id: 'eta', offset: 14, label: 'G-CNMI ETA 신청', detail: '출발 5일 전까지 무료로 신청하세요. 유효한 ESTA가 있으면 하지 않아도 됩니다.' },
        { id: 'edf', offset: 3, label: 'Guam EDF 제출', detail: '괌 도착 예정 시각 72시간 전부터 전자세관신고서를 냅니다.' },
        { id: 'save', offset: 1, label: 'ETA 승인·EDF QR 저장', detail: '승인 화면과 EDF 확인 화면을 캡처해 두세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·항공권', detail: '환승 없이 괌·사이판으로 직행하는 일정인지 확인하세요.' }
      ],
      caution: 'G-CNMI ETA는 괌·사이판에만 유효합니다. 하와이·미국 본토를 거치거나 방문하는 일정이면 ESTA가 필요합니다.'
    },
    {
      id: 'europe', flag: '🇪🇺', name: '유럽(쉥겐)', full: '유럽 쉥겐 (프랑스·독일·이탈리아·스페인 등)', region: 'europe',
      aliases: ['유럽', '파리', '프랑스', '독일', '이탈리아', '스페인', '네덜란드', '스위스', '체코', 'CDG', 'Europe', 'Schengen', 'ETIAS', 'EES'],
      visa: '무비자 90일 (180일 중 90일)',
      visaNote: '프랑스는 한·프랑스 협정으로 본토 90일 추가 가능(국경에서 의사 밝힘)',
      passport: '출국일 기준 3개월 이상',
      passportNote: '발급일로부터 10년 이내 여권 · 입국일 기준 3개월 이상 남아야 함',
      entryLevel: 'none', entryName: 'ETIAS 준비 전 · EES 입국등록',
      entryCost: 'ETIAS 시행 시 20유로 예정 (현재 신청 불가)',
      entryWhen: 'ETIAS는 2027년 2분기 운영 개시 예정 · EES는 2026-04-10 전면 시행',
      entryValidity: 'ETIAS는 시행 후 3년 · 1회 90일',
      entryText: '2026년 12월 현재 ETIAS는 시행 전이라 신청할 수 없습니다. 지금은 신청을 요구하는 사이트에 주의하세요. EES(입국·출국 시스템)는 2026년 4월 10일부터 전면 시행되어 첫 입국 때 지문과 얼굴을 등록합니다.',
      entryNote: 'ETIAS가 시작되면 한국인도 사전 온라인 여행허가가 필요해집니다. 시행일은 최소 몇 달 전에 공식 발표되니 출발 전 travel-europe.europa.eu에서 확인하세요.',
      links: [
        { label: 'ETIAS·EES 공식 안내', url: 'https://travel-europe.europa.eu/etias_ko' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '여권', detail: '출국일 기준 3개월 이상 · 발급 10년 이내', level: REQUIRED },
        { label: '왕복(출국) 항공권', detail: '예약 확인서 저장', level: REQUIRED },
        { label: '숙소·일정·체류 경비', detail: '입국 심사에서 확인될 수 있음', level: RECOMMEND },
        { label: '여행자보험', detail: '쉥겐 지역 필수는 아니지만 권장', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 3개월 이상·10년 이내 확인', detail: '출국일 기준 3개월 이상 남고, 발급일로부터 10년 이내여야 합니다.' },
        { id: 'etias', offset: 14, label: 'ETIAS 시행 여부 확인', detail: '2026-12 기준 시행 전(2027년 2분기 예정)입니다. 결제를 요구하는 사이트는 공식이 아닙니다.' },
        { id: 'stay', offset: 7, label: '항공권·숙소·보험 준비', detail: '첫 입국 공항과 숙소 주소를 정리하고 예약 확인서를 저장하세요.' },
        { id: 'ees', offset: 1, label: 'EES 첫 입국 안내 확인', detail: '첫 입국 때 지문·얼굴을 등록합니다. 여권과 함께 탑승권을 꺼내기 쉽게 두세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·항공권', detail: '입국 심사에서 숙소·귀국 일정·체류 경비를 확인받을 수 있습니다.' }
      ],
      caution: '쉥겐 90일은 180일 안에 합산되며 국가별로 따로 늘어나지 않습니다. 장기 체류·취업·유학은 별도 비자가 필요합니다.'
    },
    {
      id: 'uk', flag: '🇬🇧', name: '영국', full: '영국 (런던·에든버러 등)', region: 'europe',
      aliases: ['영국', '런던', '에든버러', 'LHR', 'LGW', 'UK', 'Britain', 'ETA'],
      visa: '무비자 6개월',
      visaNote: '관광·가족 방문 등 비영리 단기 방문',
      passport: '체류 기간 동안 유효',
      passportNote: '영국은 최소 잔여기간 규정 없음 · 6개월 이상 권장',
      entryLevel: 'required', entryName: '영국 ETA (전자여행허가)',
      entryCost: '20파운드',
      entryWhen: '출발 전 승인 필수 · 최소 3영업일 여유 권장',
      entryValidity: '2년 또는 여권 만료일까지 · 1회 최대 6개월',
      entryText: '2026년 2월 25일부터 한국인에게 영국 ETA가 의무입니다. GOV.UK 또는 UK ETA 앱에서 신청하고, 보통 1일 이내(최대 3영업일) 결과가 나옵니다.',
      entryNote: '영국 공항에서 환승하며 입국심사를 거치는 경우에도 ETA가 필요합니다. 신청할 때 쓴 여권과 같은 여권으로 입국해야 합니다.',
      links: [
        { label: 'GOV.UK ETA 신청', url: 'https://www.gov.uk/eta' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '여권', detail: '체류 기간 동안 유효 · 신청한 여권과 동일하게', level: REQUIRED },
        { label: '영국 ETA', detail: '20파운드 · 2년 또는 여권 만료일까지', level: REQUIRED },
        { label: '왕복(출국) 항공권', detail: '예약 확인서 저장', level: REQUIRED },
        { label: '숙소 확인서', detail: '숙소 주소·예약 내역', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 유효기간 확인', detail: '여권을 새로 만들 계획이면 새 여권으로 ETA를 신청하세요.' },
        { id: 'eta', offset: 14, label: '영국 ETA 신청', detail: 'GOV.UK 또는 UK ETA 앱에서 20파운드를 결제합니다. 최소 3영업일 전에 신청하세요.' },
        { id: 'stay', offset: 3, label: '항공권·숙소 저장', detail: '여권 촬영본과 예약 확인서를 오프라인으로 저장하세요.' },
        { id: 'approval', offset: 1, label: 'ETA 승인 메일 저장', detail: '16자리 ETA 참조번호가 담긴 승인 메일을 보관하세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·탑승권', detail: 'ETA는 여권에 전자 연결되어 여권만 제시하면 됩니다.' }
      ],
      caution: 'ETA는 입국을 보장하지 않습니다. 체류 6개월을 넘거나 일·유학 목적이면 별도 비자가 필요합니다.'
    },
    {
      id: 'thailand', flag: '🇹🇭', name: '태국', full: '태국 (방콕·푸켓·치앙마이)', region: 'seasia',
      aliases: ['태국', '방콕', '푸켓', '치앙마이', 'BKK', 'DMK', 'HKT', 'Thailand', 'TDAC'],
      visa: '무비자 90일',
      visaNote: '한·태 사증면제협정(1981년). 2026-09-15 제도 개편 후에도 한국은 90일 유지',
      passport: '입국일 기준 6개월 이상',
      passportNote: '훼손 없는 여권 · 6개월 미만이면 입국 거부 가능',
      entryLevel: 'required', entryName: 'TDAC (태국 디지털 입국카드)',
      entryCost: '무료',
      entryWhen: '도착일 포함 3일 이내(최대 72시간 전부터)',
      entryValidity: '1회 입국마다 새로 제출 · 가족은 1인씩',
      entryText: '2025년 5월 1일부터 종이 입국신고서(TM6)를 대신하는 온라인 입국신고서입니다. 무비자 입국자·비자 소지자 모두 태국에 들어가면 의무이고, 아이도 각자 제출합니다.',
      entryNote: '공식 주소는 tdac.immigration.go.th 한 곳이며 수수료가 없습니다. 검색에 보이는 유사 사이트가 결제를 요구하면 공식이 아닙니다. 도착 3일 전보다 일찍은 제출할 수 없습니다.',
      links: [
        { label: 'TDAC 공식', url: 'https://tdac.immigration.go.th/' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '여권', detail: '입국일 기준 6개월 이상', level: REQUIRED },
        { label: 'TDAC 확인 QR', detail: '도착일 포함 3일 이내 제출 · 무료 · 화면 캡처', level: REQUIRED },
        { label: '출국 항공권', detail: '귀국 또는 제3국행 항공권', level: REQUIRED },
        { label: '숙소·체류 경비', detail: '숙소 예약 내역과 현금·카드(1인 2만 밧 상당 확인 가능)', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 6개월 이상 확인', detail: '입국일 기준 6개월 이상 남고 훼손이 없어야 합니다.' },
        { id: 'stay', offset: 7, label: '항공권·숙소·경비 준비', detail: '숙소 영문 주소와 출국 항공권을 저장하세요.' },
        { id: 'tdac', offset: 3, label: 'TDAC 제출', detail: '도착일을 포함해 3일 이내에 tdac.immigration.go.th에서 무료로 제출합니다.' },
        { id: 'qr', offset: 1, label: 'TDAC 확인 메일·QR 저장', detail: '입국심사장 인터넷이 불안정할 수 있어 캡처나 출력본을 준비하세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·TDAC 제시', detail: '입국심사에서 여권과 TDAC 접수 확인을 보여 주세요.' }
      ],
      caution: '태국은 2026년 9월 15일 무비자 제도를 개편했지만 한국은 한·태 협정으로 90일이 그대로 유지됩니다. TDAC를 낸 뒤 도착일이 바뀌면 다시 제출해야 합니다.'
    },
    {
      id: 'vietnam', flag: '🇻🇳', name: '베트남', full: '베트남 (다낭·나트랑·하노이·호찌민)', region: 'seasia',
      aliases: ['베트남', '다낭', '나트랑', '하노이', '호찌민', '푸꾸옥', 'DAD', 'CXR', 'HAN', 'SGN', 'Vietnam', 'e-visa', 'PAI'],
      visa: '무비자 45일',
      visaNote: '결의 44/NQ-CP으로 2028-03-14까지 · 45일 초과 시 e-Visa 최대 90일(단수 25·복수 50달러)',
      passport: '입국일 기준 6개월 이상',
      passportNote: '긴급여권은 무비자 입국 불가 · 14세 미만은 부모·보호자 동반 필요',
      entryLevel: 'recommended', entryName: 'PAI 사전입국신고 (권장) · e-Visa (45일 초과 시)',
      entryCost: 'PAI 무료 · e-Visa 단수 25달러 / 복수 50달러',
      entryWhen: 'PAI 도착일 포함 3일 전부터 · e-Visa는 출발 2주 전 신청 권장(3영업일 처리)',
      entryValidity: 'e-Visa 최대 90일 · PAI 1회 입국',
      entryText: '무비자 입국은 의무 사전 신고가 없지만, 베트남 공안부가 운영하는 PAI(prearrival.immigration.gov.vn) 사전입국신고를 도착 3일 전부터 무료로 낼 수 있고 대사관은 입국 72시간 이내 작성을 권장합니다.',
      entryNote: '45일을 넘거나 긴급여권·여권 6개월 미만이면 e-Visa가 필요합니다. e-Visa는 베트남 밖에서만 신청할 수 있고 수수료는 거절돼도 환불되지 않습니다.',
      links: [
        { label: 'e-Visa 공식', url: 'https://evisa.gov.vn/' },
        { label: 'PAI 사전입국신고', url: 'https://prearrival.immigration.gov.vn/' },
        { label: '주베트남 대사관 출입국 FAQ', url: 'https://overseas.mofa.go.kr/vn-ko/brd/m_26405/view.do?seq=11' }
      ],
      docs: [
        { label: '여권', detail: '입국일 기준 6개월 이상 · 긴급여권 불가', level: REQUIRED },
        { label: '출국 항공권', detail: '귀국 또는 제3국행 항공권 예약', level: REQUIRED },
        { label: 'PAI 사전입국신고', detail: '도착 3일 전부터 · 무료 · 권장', level: RECOMMEND },
        { label: 'e-Visa', detail: '45일 초과 체류 시 필수 · 최대 90일 · 25/50달러', level: INFO }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 6개월 이상 확인', detail: '무비자 입국은 입국일 기준 6개월 이상 유효해야 하며 긴급여권은 안 됩니다.' },
        { id: 'evisa', offset: 14, label: 'e-Visa 신청 (45일 초과 시)', detail: 'evisa.gov.vn에서 신청합니다. 처리 기간 3영업일, 단수 25달러·복수 50달러입니다.' },
        { id: 'pai', offset: 3, label: 'PAI 사전입국신고 (권장)', detail: '도착 3일 전부터 prearrival.immigration.gov.vn에서 무료로 작성합니다.' },
        { id: 'save', offset: 1, label: '예약 확인서·바우처 저장', detail: '항공권, 숙소, e-Visa 또는 PAI 확인 화면을 캡처하세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·항공권', detail: '입국심사에서 방문 목적과 숙소를 확인받을 수 있습니다.' }
      ],
      caution: '무비자 45일은 2028년 3월 14일까지 정해져 있어 그 이후 여행은 재확인이 필요합니다. 14세 미만 어린이는 부모·보호자와 함께 입국해야 합니다.'
    },
    {
      id: 'taiwan', flag: '🇹🇼', name: '대만', full: '대만 (타이베이·가오슝)', region: 'chinaeast',
      aliases: ['대만', '타이베이', '가오슝', '타이중', 'TPE', 'KHH', 'Taiwan', 'TWAC', '럭키드로우'],
      visa: '무비자 90일',
      visaNote: '무비자 체류는 원칙적으로 연장 불가 · 확정된 왕복(또는 제3국행) 항공권 필요',
      passport: '입국일 기준 6개월 이상',
      passportNote: '정식 여권만 해당 · 긴급·임시여권은 무비자 불가 · 불법체류 이력은 1년간 무비자 불허',
      entryLevel: 'required', entryName: 'TWAC 온라인 입국신고서',
      entryCost: '무료',
      entryWhen: '도착일 포함 7일 이내 (2026-07-15부터 7일 전으로 확대)',
      entryValidity: '1회 입국마다 새로 제출 · 가족은 1인씩(최대 16명 대표 등록)',
      entryText: '2025년 10월 1일부터 종이 입국신고서가 폐지되어 온라인 제출만 받습니다. 도착 7일 전부터 twac.immigration.gov.tw에서 무료로 등록하고, 확인 메일을 캡처해 두세요.',
      entryNote: 'TWAC 공식 사이트는 결제를 요구하지 않습니다. 검색에 보이는 유료 대행 사이트에 주의하세요. 입국 때 완료 화면을 꼭 보여 줄 필요는 없지만 확인 메일은 보관하는 편이 안전합니다.',
      links: [
        { label: 'TWAC 공식', url: 'https://twac.immigration.gov.tw/' },
        { label: '대만 재방문 럭키드로우', url: 'https://5000.taiwan.net.tw/index_kr.html' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      bonus: {
        title: '🎁 대만 재방문·행운이 두 배 럭키드로우 (2026-10-10 ~ 2027-03-31 입국)',
        text: '대만에 2023년 1월 1일 이후 다녀온 재방문객은 대만 도착 7~90일 전에 공식 사이트에서 등록하면 매주 수요일 낮 12시(대만 시간) 자동 추첨으로 소비지원금 NT$5,000을 받을 수 있습니다. 2023년 이후 방문 기록이 없는 동행 친지 1명을 함께 등록하면 그 사람도 NT$3,000을 받습니다. 당첨되면 입국 후 24시간 안에 귀국 항공권 사진으로 인증하고, 24시간 안에 대만 7-ELEVEN에서 QR·여권을 제시해 교통카드 충전 형태로 받습니다. 개인 자유여행객(3~90일 체류)만 대상이고, 행사는 2026-10-10~2027-03-31 입국분에 한하며 예산 소진 시 조기 종료됩니다.',
        url: 'https://5000.taiwan.net.tw/index_kr.html',
        label: '럭키드로우 공식 안내'
      },
      docs: [
        { label: '여권', detail: '입국일 기준 6개월 이상 · 정식 여권', level: REQUIRED },
        { label: '확정 왕복(제3국행) 항공권', detail: '출국편 좌석 예약 포함', level: REQUIRED },
        { label: 'TWAC 온라인 입국신고서', detail: '도착일 포함 7일 이내 · 무료 · 1인씩', level: REQUIRED },
        { label: '숙소 확인서', detail: 'TWAC에 적을 숙소 주소·예약 내역', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 6개월 이상·왕복 항공권 확인', detail: '입국일 기준 6개월 이상 남은 정식 여권과 확정된 출국 항공권이 필요합니다.' },
        { id: 'lucky', offset: 14, label: '럭키드로우 등록 (재방문자·대상 시)', detail: '대만 도착 7~90일 전, 공식 사이트에서 등록하면 도착 전까지 매주 추첨됩니다.' },
        { id: 'twac', offset: 7, label: 'TWAC 제출', detail: 'twac.immigration.gov.tw에서 도착일을 포함해 7일 이내에 무료로 제출합니다.' },
        { id: 'save', offset: 1, label: 'TWAC 확인 메일·항공권 캡처', detail: '확인 메일과 귀국 항공권 사진을 오프라인 저장하세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·탑승권', detail: '입국심사 전까지 TWAC를 제출해야 합니다.' }
      ],
      caution: '무비자 체류는 연장할 수 없고, 1일이라도 불법체류 기록이 있으면 이후 1년간 무비자 입국이 제한됩니다. 취업 등 허가가 필요한 활동은 별도 비자가 필요합니다.'
    },
    {
      id: 'china', flag: '🇨🇳', name: '중국', full: '중국 (베이징·상하이·칭다오 등)', region: 'chinaeast',
      aliases: ['중국', '베이징', '상하이', '칭다오', '선전', '광저우', 'PEK', 'PVG', 'TAO', 'China', '무비자 30일'],
      visa: '무비자 30일 (2028-12-31까지)',
      visaNote: '일반여권 · 관광·비즈니스·친지 방문·경유·교류 방문 · 2026-12-01 연장 발표',
      passport: '체류 기간 동안 유효',
      passportNote: '6개월 이상 권장 · 일반여권만 무비자 적용',
      entryLevel: 'none', entryName: '온라인 사전 신고 없음',
      entryCost: '없음',
      entryWhen: '도착 시 입국심사 · 호텔 외 숙박 시 주숙등기',
      entryValidity: '1회 입국 30일 이내',
      entryText: '중국 외교부가 2026년 12월 1일 한국을 포함한 49개국 대상 일방적 무비자 정책을 2028년 12월 31일까지 연장했습니다. 무비자로 입국할 때는 방문 목적·숙소 연락처·귀국 항공권을 준비하세요.',
      entryNote: '취업·학업·영리 활동 등은 무비자로 할 수 없습니다. 중국 내 친척·지인 집에 묵으면 24시간 안에 관할 파출소에서 주숙등기를 해야 하고(호텔은 호텔이 처리), 과거 처벌·추방 이력이 있으면 무비자 입국이 거절될 수 있습니다.',
      links: [
        { label: '주한 중국대사관 공지', url: 'https://kr.china-embassy.gov.cn/kor/lsfw/lszj/' },
        { label: '중국관광청 한국 공식 안내', url: 'https://visitchina.or.kr/' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '일반여권', detail: '체류 기간 동안 유효 · 6개월 이상 권장', level: REQUIRED },
        { label: '귀국(제3국행) 항공권', detail: '체류 기간과 방문 목적을 소명할 수 있어야 함', level: REQUIRED },
        { label: '숙소·중국 내 연락처', detail: '호텔 주소 또는 지인 연락처', level: RECOMMEND },
        { label: '초청장·일정 증빙', detail: '교류 방문이면 초청기관 공식 초청장 지참 권장', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '일반여권·항공권·숙소 연락처 확인', detail: '무비자 조건(관광·친지 방문·비즈니스 등, 30일 이내)에 맞는지 확인하세요.' },
        { id: 'check', offset: 7, label: '무비자 정책·입국 목적 재확인', detail: '취업·학업 등 장기·영리 목적이면 미리 해당 비자를 받아야 합니다.' },
        { id: 'stay', offset: 3, label: '숙소·일정 증빙 정리', detail: '방문지·일정과 호텔 주소를 저장하고, 교류 방문이면 초청장을 챙기세요.' },
        { id: 'registration', offset: 1, label: '주숙등기 방법 확인', detail: '호텔 외 지인 집에 묵으면 24시간 안에 관할 파출소에서 주숙등기를 해야 합니다.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·탑승권', detail: '입국심사에서 방문 목적과 체류 기간을 확인받을 수 있습니다.' }
      ],
      caution: '무비자 정책은 2028년 12월 31일까지입니다. 반간첩법 시행 등 주의 사항이 있으니 대사관 공지를 확인하세요.'
    },
    {
      id: 'hongkong', flag: '🇭🇰', name: '홍콩', full: '홍콩 (Hong Kong)', region: 'chinaeast',
      aliases: ['홍콩', 'HKG', 'Hong Kong'],
      visa: '무비자 90일',
      visaNote: '귀국 또는 제3국행 항공권, 체류 경비 증명 준비',
      passport: '체류 기간 동안 유효',
      passportNote: '6개월 이상 권장',
      entryLevel: 'none', entryName: '입국신고서 없음',
      entryCost: '없음',
      entryWhen: '2024-10-16부터 입국·출국신고서 폐지',
      entryValidity: '1회 입국 90일',
      entryText: '2024년 10월 16일부터 방문객의 입국·출국신고서 제출이 폐지됐습니다. 여권을 제시하면 되고, 여권에 도장 대신 체류 기한이 적힌 종이 슬립을 받습니다.',
      entryNote: '체류 기한이 적힌 종이 슬립은 출국할 때까지 보관하세요. 중국 본토로 넘어갔다가 홍콩으로 다시 들어오면 새로 입국하는 것으로 봅니다.',
      links: [
        { label: '홍콩 입경처', url: 'https://www.immd.gov.hk/' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '여권', detail: '체류 기간 동안 유효 · 6개월 이상 권장', level: REQUIRED },
        { label: '왕복(제3국행) 항공권', detail: '예약 확인서 저장', level: REQUIRED },
        { label: '숙소·체류 경비', detail: '숙소 예약 내역과 카드·현금', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 유효기간 확인', detail: '체류 기간 동안 유효하고 6개월 이상 남은 여권을 권장합니다.' },
        { id: 'stay', offset: 7, label: '항공권·숙소 저장', detail: '예약 확인서와 숙소 주소를 저장하세요.' },
        { id: 'money', offset: 3, label: '체류 경비 수단 확인', detail: '해외결제 카드와 소액 현금을 준비하세요.' },
        { id: 'save', offset: 1, label: '예약 확인서 캡처', detail: '오프라인에서도 볼 수 있게 저장하세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·탑승권', detail: '입국심사에서 체류 기한 슬립을 받으면 출국까지 보관하세요.' }
      ],
      caution: '홍콩 무비자 체류는 취업·유학이 불가능합니다. 중국 본토 방문이 일정에 있으면 중국 입국 요건을 따로 확인하세요.'
    },
    {
      id: 'macau', flag: '🇲🇴', name: '마카오', full: '마카오 (Macau)', region: 'chinaeast',
      aliases: ['마카오', 'MFM', 'Macau', 'Macao'],
      visa: '무비자 90일',
      visaNote: '귀국 또는 제3국행 항공권 필요',
      passport: '체류 기간 동안 유효',
      passportNote: '6개월 이상 권장',
      entryLevel: 'none', entryName: '입국신고서 없음',
      entryCost: '없음',
      entryWhen: '2013년 7월부터 입국신고서 폐지',
      entryValidity: '1회 입국 90일',
      entryText: '2013년 7월부터 입국신고서를 쓰지 않습니다. 여권에 도장을 찍지 않고 체류 기한이 적힌 종이 슬립을 주니 출국할 때까지 보관하세요.',
      entryNote: '',
      links: [
        { label: '마카오 정부관광청 입국 안내', url: 'https://www.macaotourism.gov.mo/ko/travelessential/before-you-travel/entry-requirements' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '여권', detail: '체류 기간 동안 유효 · 6개월 이상 권장', level: REQUIRED },
        { label: '왕복(제3국행) 항공권', detail: '예약 확인서 저장', level: REQUIRED },
        { label: '숙소·체류 경비', detail: '숙소 예약 내역과 카드·현금', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 유효기간 확인', detail: '체류 기간 동안 유효하고 6개월 이상 남은 여권을 권장합니다.' },
        { id: 'stay', offset: 7, label: '항공권·숙소 저장', detail: '예약 확인서와 숙소 주소를 저장하세요.' },
        { id: 'money', offset: 3, label: '체류 경비 수단 확인', detail: '해외결제 카드와 소액 현금을 준비하세요.' },
        { id: 'save', offset: 1, label: '예약 확인서 캡처', detail: '오프라인에서도 볼 수 있게 저장하세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·탑승권', detail: '입국심사에서 체류 기한 슬립을 받으면 출국까지 보관하세요.' }
      ],
      caution: '마카오 무비자 체류는 취업·유학이 불가능합니다. 홍콩을 함께 방문하면 홍콩 입국 요건도 확인하세요.'
    },
    {
      id: 'philippines', flag: '🇵🇭', name: '필리핀', full: '필리핀 (세부·보라카이·마닐라)', region: 'seasia',
      aliases: ['필리핀', '세부', '보라카이', '마닐라', 'CEB', 'MNL', 'Philippines', 'eTravel'],
      visa: '무비자 30일',
      visaNote: '30일 초과 시 현지 이민국에서 29일 연장 또는 국내에서 59일 임시방문비자',
      passport: '입국일 기준 6개월 이상',
      passportNote: '필리핀을 떠나는 항공권 필요',
      entryLevel: 'required', entryName: 'eTravel 전자입국신고',
      entryCost: '무료',
      entryWhen: '도착 72시간 전부터 (출국 72시간 전에도 등록)',
      entryValidity: '1회 입국 · 가족은 1인씩',
      entryText: '도착 72시간 전부터 etravel.gov.ph에서 무료로 등록합니다. 입국신고·건강신고·세관신고를 QR 하나로 처리하며, 탑승 전 항공사가 QR을 요구할 수 있어 화면 캡처나 PDF로 저장하세요.',
      entryNote: 'QR이 초록색이면 바로 입국심사, 빨간색이면 검역 추가 확인입니다. eTravel 등록은 무료이고 카드 결제를 요구하는 사이트는 공식이 아닙니다.',
      links: [
        { label: 'eTravel 공식', url: 'https://etravel.gov.ph/' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '여권', detail: '입국일 기준 6개월 이상', level: REQUIRED },
        { label: 'eTravel QR', detail: '도착 72시간 전부터 · 무료 · 캡처 또는 PDF', level: REQUIRED },
        { label: '출국 항공권', detail: '귀국 또는 제3국행 항공권', level: REQUIRED },
        { label: '숙소 확인서', detail: '첫 숙소 주소·예약 내역', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 6개월 이상 확인', detail: '입국일 기준 6개월 이상 남아야 합니다.' },
        { id: 'stay', offset: 14, label: '항공권·숙소·환전 준비', detail: '예약 확인서를 저장하고 세부·보라카이 이동편을 확인하세요.' },
        { id: 'etravel', offset: 3, label: 'eTravel 등록', detail: '도착 72시간 전부터 etravel.gov.ph에서 무료로 등록합니다.' },
        { id: 'qr', offset: 1, label: 'eTravel QR 저장', detail: '초록색 QR인지 확인하고 캡처·PDF로 저장하세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·eTravel QR', detail: '탑승 수속과 입국심사에서 QR을 보여 주세요.' }
      ],
      caution: '무비자 30일을 넘기려면 현지에서 연장 절차를 밟아야 합니다. 도착 항공편이 바뀌면 eTravel을 수정하거나 다시 등록하세요.'
    },
    {
      id: 'singapore', flag: '🇸🇬', name: '싱가포르', full: '싱가포르 (Singapore)', region: 'seasia',
      aliases: ['싱가포르', '창이', 'SIN', 'Singapore', 'SGAC', 'SG Arrival Card'],
      visa: '무비자 90일',
      visaNote: '관광·단기 출장 목적',
      passport: '입국일 기준 6개월 이상',
      passportNote: '주싱가포르 대사관 안내 기준',
      entryLevel: 'required', entryName: 'SGAC (SG Arrival Card)',
      entryCost: '무료',
      entryWhen: '도착일 포함 3일 이내',
      entryValidity: '1회 제출로 최대 3개 여행 · 건강 상태가 바뀌면 업데이트',
      entryText: '도착일을 포함해 3일 전부터 SG Arrival Card(전자 건강신고 포함)를 무료로 제출합니다. 웹(eservices.ica.gov.sg) 또는 MyICA 앱에서 작성하고, 환승만 해 입국심사를 받지 않으면 필요 없습니다.',
      entryNote: 'SGAC는 비자가 아닙니다. 거짓 건강신고는 처벌받을 수 있고, 제출 후 건강 상태가 바뀌면 Update SGAC로 고쳐야 합니다.',
      links: [
        { label: 'SGAC 공식', url: 'https://eservices.ica.gov.sg/sgarrivalcard/' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '여권', detail: '입국일 기준 6개월 이상', level: REQUIRED },
        { label: 'SGAC 확인', detail: '도착일 포함 3일 이내 · 무료 · 건강신고 포함', level: REQUIRED },
        { label: '출국 항공권', detail: '귀국 또는 제3국행 항공권', level: REQUIRED },
        { label: '숙소 확인서', detail: '첫 숙소 주소·예약 내역', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 6개월 이상 확인', detail: '입국일 기준 6개월 이상 남아야 합니다.' },
        { id: 'stay', offset: 7, label: '항공권·숙소 저장', detail: 'SGAC에 적을 도착 항공편·숙소를 정리하세요.' },
        { id: 'sgac', offset: 3, label: 'SGAC 제출', detail: '도착일을 포함해 3일 이내에 ICA SGAC e-Service 또는 MyICA 앱에서 무료로 냅니다.' },
        { id: 'save', offset: 1, label: 'SGAC 확인·QR 저장', detail: '확인 화면을 캡처하고, 건강 상태가 바뀌면 Update SGAC로 수정하세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·SGAC', detail: '입국심사에서 여권과 SGAC 확인을 제시하세요.' }
      ],
      caution: 'SGAC는 입국심사를 받지 않는 환승객에게는 필요 없습니다. 무비자 90일을 넘거나 취업·유학은 별도 비자가 필요합니다.'
    },
    {
      id: 'indonesia', flag: '🇮🇩', name: '인도네시아·발리', full: '인도네시아 (발리·자카르타)', region: 'seasia',
      aliases: ['인도네시아', '발리', '자카르타', 'DPS', 'CGK', 'Indonesia', 'Bali', 'e-VOA', 'All Indonesia', 'Love Bali'],
      visa: '도착비자 30일 (VOA · e-VOA)',
      visaNote: 'B1 VOA 500,000루피아(약 3만 6천 원) · 1회 30일 연장 가능 · 한국은 무비자 대상이 아님',
      passport: '입국일 기준 6개월 이상',
      passportNote: '귀국 또는 제3국행 항공권 필요',
      entryLevel: 'required', entryName: 'e-VOA · All Indonesia · 발리 관광세',
      entryCost: 'e-VOA 500,000루피아(약 3.6만 원) · All Indonesia 무료 · 발리 관광세 150,000루피아(약 1.1만 원)',
      entryWhen: 'e-VOA 출발 전 신청 권장 · All Indonesia 도착 3일 전부터 · 관광세 Love Bali에서 별도',
      entryValidity: 'e-VOA 30일 + 1회 30일 연장 · 발급 후 90일 안에 입국',
      entryText: 'e-VOA는 evisa.imigrasi.go.id에서 미리 신청하거나 공항에서 도착비자를 받습니다. 입국·세관·건강 신고를 합친 All Indonesia를 도착 3일 전부터 무료로 내고, 발리 관광세는 Love Bali에서 따로 냅니다.',
      entryNote: '도착비자 요금 인상안(2026년 8월 발표)은 시행일이 정해지지 않았습니다. 결제 화면의 실제 금액을 확인하세요. 신청 사이트 주소가 imigrasi.go.id로 끝나는지 확인하세요.',
      links: [
        { label: 'e-Visa(e-VOA) 공식', url: 'https://evisa.imigrasi.go.id/' },
        { label: 'All Indonesia 도착신고', url: 'https://allindonesia.imigrasi.go.id/' },
        { label: 'Love Bali 관광세', url: 'https://lovebali.baliprov.go.id/' }
      ],
      docs: [
        { label: '여권', detail: '입국일 기준 6개월 이상', level: REQUIRED },
        { label: 'e-VOA(도착비자)', detail: '500,000루피아 · 30일 · 공항에서 VOA 가능', level: REQUIRED },
        { label: 'All Indonesia QR', detail: '도착 3일 전부터 · 무료 · 입국·세관·건강 통합', level: REQUIRED },
        { label: '발리 관광세 바우처', detail: '발리 방문 시 150,000루피아 · Love Bali 별도 결제', level: REQUIRED },
        { label: '귀국(제3국행) 항공권', detail: '예약 확인서 저장', level: REQUIRED }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 6개월 이상·항공권 확인', detail: '입국일 기준 6개월 이상 남아야 하고 귀국 또는 제3국행 항공권이 필요합니다.' },
        { id: 'voa', offset: 14, label: 'e-VOA 신청', detail: 'evisa.imigrasi.go.id에서 여권·사진을 올리고 카드로 결제합니다. 공항 VOA 카운터도 있습니다.' },
        { id: 'levy', offset: 7, label: '발리 관광세 결제 (발리 방문 시)', detail: 'Love Bali에서 150,000루피아를 결제하고 바우처를 저장하세요.' },
        { id: 'allindo', offset: 3, label: 'All Indonesia 제출', detail: '도착 3일 전부터 allindonesia.imigrasi.go.id에서 무료로 제출합니다.' },
        { id: 'save', offset: 1, label: 'QR·바우처 캡처', detail: 'All Indonesia QR과 관광세 바우처를 오프라인 저장하세요.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·e-VOA·QR', detail: '입국심사에서 여권과 e-VOA·All Indonesia QR을 보여 주세요.' }
      ],
      caution: '한국은 무비자 대상이 아니라 도착비자(30일)가 필요합니다. 30일을 넘기려면 현지에서 1회 연장하거나 미리 비자를 받으세요.'
    },
    {
      id: 'australia', flag: '🇦🇺', name: '호주', full: '호주 (시드니·멜버른·브리즈번)', region: 'europe',
      aliases: ['호주', '시드니', '멜버른', '브리즈번', 'SYD', 'MEL', 'BNE', 'Australia', 'ETA'],
      visa: '무비자 3개월 (ETA)',
      visaNote: '입국할 때마다 최대 3개월 · 승인일부터 12개월 복수 입국',
      passport: '체류 기간 동안 유효',
      passportNote: '영주권·시민권이 아니면 6개월 이상 권장 · 여권을 새로 받으면 ETA 재신청',
      entryLevel: 'required', entryName: '호주 ETA (서브클래스 601)',
      entryCost: '20호주달러 (앱 서비스 요금)',
      entryWhen: '출발 전 승인 필수 · Australian ETA 앱에서 대개 즉시 승인',
      entryValidity: '승인일부터 12개월 또는 여권 만료일까지 · 1회 최대 3개월',
      entryText: '호주 내무부 Australian ETA 앱에서만 신청합니다. 여권 칩을 읽고 얼굴을 촬영한 뒤 20호주달러를 결제하면 대개 즉시 승인됩니다.',
      entryNote: '웹사이트로 신청을 받는 대행 사이트는 공식 경로가 아닙니다. 여권을 새로 발급받으면 ETA도 다시 신청해야 합니다.',
      links: [
        { label: '호주 내무부 ETA 안내', url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/electronic-travel-authority-601' },
        { label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }
      ],
      docs: [
        { label: '여권', detail: '체류 기간 동안 유효 · 6개월 이상 권장', level: REQUIRED },
        { label: '호주 ETA 승인', detail: 'Australian ETA 앱 · 20호주달러 · 12개월', level: REQUIRED },
        { label: '왕복(출국) 항공권', detail: '예약 확인서 저장', level: REQUIRED },
        { label: '숙소·체류 경비', detail: '예약 확인서와 카드·현금', level: RECOMMEND }
      ],
      steps: [
        { id: 'passport', offset: 30, label: '여권 유효기간 확인', detail: '만료가 1년 안이면 여권을 먼저 새로 발급받고 ETA를 신청하세요.' },
        { id: 'eta', offset: 14, label: '호주 ETA 신청', detail: 'Australian ETA 앱에서 여권 칩·얼굴 촬영 후 20호주달러를 결제합니다.' },
        { id: 'stay', offset: 3, label: '항공권·숙소·호주 입국카드 확인', detail: '숙소 주소와 입국 시 신고할 물품(식품·동식물)을 미리 확인하세요.' },
        { id: 'approval', offset: 1, label: 'ETA 승인 저장', detail: '승인 메일·앱 화면을 캡처해 두세요. 여권에 전자 연결됩니다.' },
        { id: 'depart', offset: 0, label: '출국 — 여권·탑승권', detail: '호주는 식품·동식물 검역이 엄격해 신고 대상이 있으면 반드시 신고하세요.' }
      ],
      caution: 'ETA로는 일하거나 3개월을 넘어 체류할 수 없습니다. 호주 입국 시 식품·동식물 신고를 빠뜨리면 과태료가 부과될 수 있습니다.'
    }
  ];

  /* ------------------------------------------------------------- 도우미 */
  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function regionOf(id) {
    for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === id) return REGIONS[i];
    return null;
  }

  function regionLabel(id) {
    var r = regionOf(id);
    return r ? r.label : '';
  }

  function countryById(id) {
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].id === id) return COUNTRIES[i];
    return null;
  }

  function normalize(text) {
    return String(text || '').toLowerCase().replace(/[\s\-_·/()]/g, '');
  }

  function haystack(country) {
    if (!country) return '';
    var parts = [country.name, country.full, country.visa, country.visaNote, country.entryName,
      country.entryCost, country.entryWhen, country.passport, country.passportNote, country.entryText, country.entryNote,
      regionLabel(country.region)];
    parts = parts.concat(country.aliases || []);
    var docs = country.docs || [];
    for (var i = 0; i < docs.length; i++) parts.push(docs[i].label, docs[i].detail);
    var steps = country.steps || [];
    for (var s = 0; s < steps.length; s++) parts.push(steps[s].label, steps[s].detail);
    if (country.bonus) parts.push(country.bonus.title, country.bonus.text);
    return normalize(parts.join(' '));
  }

  function search(options) {
    var opts = options || {};
    var region = opts.region && opts.region !== 'all' ? opts.region : '';
    var tokens = normalize(opts.query).split(/\s+/).filter(function (token) { return !!token; });
    var list = [];
    for (var i = 0; i < COUNTRIES.length; i++) {
      var c = COUNTRIES[i];
      if (region && c.region !== region) continue;
      if (tokens.length) {
        var hay = haystack(c);
        var matched = true;
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) === -1) { matched = false; break; }
        }
        if (!matched) continue;
      }
      list.push(c);
    }
    return list;
  }

  function countForRegion(region) {
    if (!region || region === 'all') return COUNTRIES.length;
    var n = 0;
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].region === region) n++;
    return n;
  }

  function entryBadge(country) {
    if (!country) return '';
    if (country.entryLevel === 'required') return '사전 절차 필수';
    if (country.entryLevel === 'recommended') return '등록 권장';
    return '사전 신고 없음';
  }

  function badgeClass(level) {
    if (level === 'required') return 'is-required';
    if (level === 'recommended') return 'is-recommended';
    return 'is-none';
  }

  function docLevelLabel(level) {
    if (level === REQUIRED) return '필수';
    if (level === RECOMMEND) return '권장';
    return '해당 시';
  }

  function ddayLabel(offset) {
    var n = Math.round(Number(offset) || 0);
    return n <= 0 ? 'D-DAY' : 'D-' + n;
  }

  /* steps는 오프셋이 큰 순서(D-30 → D-DAY)로 돌려줍니다. */
  function stepsFor(country) {
    var list = (country && country.steps ? country.steps.slice() : []);
    list.sort(function (a, b) { return b.offset - a.offset; });
    return list;
  }

  function parseISODate(text) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }

  /* 출발일(YYYY-MM-DD)에서 offset일 전 날짜를 YYYY-MM-DD로 돌려줍니다. */
  function dateFor(dateText, offset) {
    var dt = parseISODate(dateText);
    if (!dt) return '';
    var t = dt.getTime() - (Math.round(Number(offset) || 0) * 86400000);
    var d = new Date(t);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  /* '2026-12-18' → '12월 18일 (금)' */
  function formatDate(dateText) {
    var dt = parseISODate(dateText);
    if (!dt) return '';
    return (dt.getUTCMonth() + 1) + '월 ' + dt.getUTCDate() + '일 (' + WEEKDAYS[dt.getUTCDay()] + ')';
  }

  function progress(country, done) {
    var steps = stepsFor(country);
    var map = done || {};
    var n = 0;
    for (var i = 0; i < steps.length; i++) if (map[steps[i].id]) n++;
    return { done: n, total: steps.length, percent: steps.length ? Math.round((n / steps.length) * 100) : 0 };
  }

  function emptyDone() { return {}; }

  function loadSaved() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return {};
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) { return {}; }
  }

  function saveSaved(saved) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem(STORAGE_KEY, JSON.stringify(saved || {}));
    } catch (err) { /* 저장소를 쓸 수 없으면 화면 상태만 유지 */ }
  }

  function loadDate() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return '';
      var v = localStorage.getItem(DATE_KEY) || '';
      return parseISODate(v) ? v : '';
    } catch (err) { return ''; }
  }

  function saveDate(value) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem(DATE_KEY, value || '');
    } catch (err) { /* 무시 */ }
  }

  /* 카톡·메모 공유용 입국서류 체크리스트 요약 (화면과 분리한 순수 함수) */
  function summaryText(country, done, dateText) {
    var c = typeof country === 'string' ? countryById(country) : country;
    if (!c) return '';
    var map = done || {};
    var steps = stepsFor(c);
    var prog = progress(c, map);
    var lines = ['[에어픽 입국서류 체크리스트] ' + c.full];
    lines.push('비자·체류: ' + c.visa + (c.visaNote ? ' — ' + c.visaNote : ''));
    lines.push('여권 유효기간: ' + c.passport + (c.passportNote ? ' — ' + c.passportNote : ''));
    lines.push('전자 허가·입국신고: ' + c.entryName + ' · ' + c.entryCost + ' · ' + c.entryWhen);
    if (parseISODate(dateText)) lines.push('출발일: ' + dateText + ' (' + formatDate(dateText) + ')');
    lines.push('');
    lines.push('[출발 전 D-Day 체크리스트] ' + prog.done + ' / ' + prog.total + ' 완료 (' + prog.percent + '%)');
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      var when = parseISODate(dateText) ? ' (' + formatDate(dateFor(dateText, s.offset)) + ')' : '';
      lines.push((map[s.id] ? '☑ ' : '☐ ') + ddayLabel(s.offset) + ' · ' + s.label + when);
    }
    lines.push('');
    for (var k = 0; k < (c.links || []).length; k++) {
      lines.push('- ' + c.links[k].label + ': ' + c.links[k].url);
    }
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/entry-docs.html');
    return lines.join('\n');
  }

  var api = {
    UPDATED: UPDATED,
    STORAGE_KEY: STORAGE_KEY,
    DATE_KEY: DATE_KEY,
    REGIONS: REGIONS,
    COUNTRIES: COUNTRIES,
    REQUIRED: REQUIRED,
    RECOMMEND: RECOMMEND,
    INFO: INFO,
    normalize: normalize,
    regionOf: regionOf,
    regionLabel: regionLabel,
    countryById: countryById,
    haystack: haystack,
    search: search,
    countForRegion: countForRegion,
    entryBadge: entryBadge,
    badgeClass: badgeClass,
    docLevelLabel: docLevelLabel,
    ddayLabel: ddayLabel,
    stepsFor: stepsFor,
    parseISODate: parseISODate,
    dateFor: dateFor,
    formatDate: formatDate,
    progress: progress,
    summaryText: summaryText,
    emptyDone: emptyDone,
    loadSaved: loadSaved,
    saveSaved: saveSaved,
    loadDate: loadDate,
    saveDate: saveDate
  };
  g.EntryDocs = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = { country: 'japan', region: 'all', query: '', date: '', saved: {} };

  function el(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function doneFor(countryId) {
    if (!state.saved[countryId] || typeof state.saved[countryId] !== 'object') state.saved[countryId] = {};
    return state.saved[countryId];
  }

  function renderRegions() {
    var box = el('ed-regions');
    if (!box) return;
    box.innerHTML = REGIONS.map(function (r) {
      var on = state.region === r.id;
      return '<button type="button" class="chip chip--filter" role="radio" data-ed-region="' + esc(r.id) + '"' +
        ' aria-checked="' + (on ? 'true' : 'false') + '">' + esc(r.label) +
        '<span class="chip__n">' + countForRegion(r.id) + '</span></button>';
    }).join('');
  }

  function renderCountries() {
    var box = el('ed-countries');
    if (!box) return;
    var found = search({ region: state.region, query: state.query });
    if (found.length && !found.some(function (c) { return c.id === state.country; })) {
      state.country = found[0].id;
    }
    box.innerHTML = found.map(function (c) {
      var on = state.country === c.id;
      return '<button type="button" class="chip chip--filter ed__country' + (on ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-ed-country="' + esc(c.id) + '">' +
        esc(c.name) + '</button>';
    }).join('');
    var count = el('ed-count');
    if (count) {
      count.textContent = (state.query
        ? '“' + state.query + '” 검색 ' + found.length + '개국'
        : found.length + '개국') + ' · 기준일 ' + UPDATED;
    }
    var empty = el('ed-empty');
    if (empty) empty.hidden = found.length > 0;
    var panel = el('ed-panel');
    if (panel) panel.hidden = found.length === 0;
    return found;
  }

  function stepDate(offset) {
    if (!state.date) return '';
    return formatDate(dateFor(state.date, offset));
  }

  function panelHtml(c) {
    var done = doneFor(c.id);
    var steps = stepsFor(c);
    var prog = progress(c, done);
    var region = regionLabel(c.region);

    var docsHtml = (c.docs || []).map(function (d) {
      return '<li class="ed__doc ed__doc--' + esc(d.level) + '">' +
        '<span class="ed__doc-badge">' + esc(docLevelLabel(d.level)) + '</span>' +
        '<span class="ed__doc-body"><strong>' + esc(d.label) + '</strong>' + esc(d.detail) + '</span></li>';
    }).join('');

    var linksHtml = (c.links || []).map(function (l) {
      return '<a class="ed__link" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + ' →</a>';
    }).join('');

    var stepsHtml = steps.map(function (s) {
      var checked = !!done[s.id];
      var when = stepDate(s.offset);
      return '<li class="ed__step' + (checked ? ' is-done' : '') + '">' +
        '<label class="ed__step-label">' +
          '<input type="checkbox" class="ed__check" data-ed-step="' + esc(s.id) + '"' + (checked ? ' checked' : '') + ' />' +
          '<span class="ed__step-day">' + esc(ddayLabel(s.offset)) + '</span>' +
          '<span class="ed__step-body"><strong>' + esc(s.label) + '</strong>' +
            (when ? '<span class="ed__step-date">' + esc(when) + '</span>' : '') +
            '<span class="ed__step-detail">' + esc(s.detail) + '</span>' +
          '</span>' +
        '</label>' +
      '</li>';
    }).join('');

    var bonusHtml = '';
    if (c.bonus) {
      bonusHtml = '<div class="ed__bonus">' +
        '<h4 class="ed__bonus-title">' + esc(c.bonus.title) + '</h4>' +
        '<p class="ed__bonus-text">' + esc(c.bonus.text) + '</p>' +
        '<a class="ed__link" href="' + esc(c.bonus.url) + '" target="_blank" rel="noopener">' + esc(c.bonus.label) + ' →</a>' +
      '</div>';
    }

    return '' +
      '<article class="ed__card" data-ed-id="' + esc(c.id) + '" aria-labelledby="ed-h-' + esc(c.id) + '">' +
        '<header class="ed__head">' +
          '<div class="ed__heading">' +
            '<h3 class="ed__title" id="ed-h-' + esc(c.id) + '">' + esc(c.full) + '</h3>' +
            '<p class="ed__meta">' + esc(region) + ' · 공식 안내 확인일 ' + esc(UPDATED) + '</p>' +
          '</div>' +
          '<span class="dest__badge ed__badge ' + badgeClass(c.entryLevel) + '">' + esc(entryBadge(c)) + '</span>' +
        '</header>' +

        '<div class="ed__summary">' +
          '<div class="ed__fact"><span class="ed__fact-k">비자·체류</span>' +
            '<strong>' + esc(c.visa) + '</strong><span>' + esc(c.visaNote) + '</span></div>' +
          '<div class="ed__fact"><span class="ed__fact-k">여권 유효기간</span>' +
            '<strong>' + esc(c.passport) + '</strong><span>' + esc(c.passportNote) + '</span></div>' +
          '<div class="ed__fact"><span class="ed__fact-k">전자 허가·입국신고</span>' +
            '<strong>' + esc(c.entryName) + '</strong><span>' + esc(c.entryCost) + ' · ' + esc(c.entryWhen) + '</span></div>' +
        '</div>' +

        '<div class="ed__block">' +
          '<h4 class="ed__sub">필수 서류 한눈에</h4>' +
          '<ul class="ed__docs">' + docsHtml + '</ul>' +
        '</div>' +

        '<div class="ed__block ed__entry">' +
          '<h4 class="ed__sub">' + esc(c.entryName) + '</h4>' +
          '<p class="ed__text">' + esc(c.entryText) + '</p>' +
          (c.entryNote ? '<p class="ed__text ed__text--muted">' + esc(c.entryNote) + '</p>' : '') +
          '<div class="ed__links">' + linksHtml + '</div>' +
        '</div>' +

        bonusHtml +

        '<div class="ed__block ed__plan">' +
          '<div class="ed__plan-head">' +
            '<h4 class="ed__sub">출발 전 D-Day 체크리스트</h4>' +
            '<div class="ed__actions">' +
              '<button type="button" class="ghost ed__copy" id="ed-copy" data-ed-copy="' + esc(c.id) + '">체크리스트 복사</button>' +
              '<button type="button" class="ghost ed__share" id="ed-share" data-ed-share="' + esc(c.id) + '">공유</button>' +
              '<button type="button" class="ghost" id="ed-img" data-share-card="ed">이미지 저장</button>' +
              '<button type="button" id="ed-cmp-save" class="ghost" data-compare-save="ed">비교함에 저장</button>' +
              '<button type="button" class="ghost" data-print-report="1">인쇄·PDF</button>' +
              '<button type="button" class="ghost" data-qr-share="1">QR · 공유</button>' +
              '<button type="button" class="ghost ed__reset" id="ed-reset" data-ed-reset="' + esc(c.id) + '"' + (prog.done ? '' : ' disabled') + '>체크 초기화</button>' +
            '</div>' +
          '</div>' +
          '<div class="ed__progress" role="group" aria-label="체크 진행률">' +
            '<span class="ed__bar"><span class="ed__bar-fill" id="ed-bar" style="width:' + prog.percent + '%"></span></span>' +
            '<span class="ed__progress-text" id="ed-progress" aria-live="polite">' + prog.done + ' / ' + prog.total + ' 완료</span>' +
          '</div>' +
          '<p class="field__hint ed__share-status" id="ed-copy-status" role="status" aria-live="polite"></p>' +
          '<ol class="ed__steps">' + stepsHtml + '</ol>' +
          '<p class="ed__hint">체크 상태는 이 브라우저에만 저장됩니다(서버 전송 없음).' +
            (state.date ? ' 출발일 ' + esc(formatDate(state.date)) + ' 기준 날짜를 표시합니다.' : ' 출발일을 넣으면 단계별 날짜를 계산해 줍니다.') + '</p>' +
        '</div>' +

        '<p class="ed__caution"><strong>주의</strong> ' + esc(c.caution) + '</p>' +
      '</article>';
  }

  function renderPanel() {
    var panel = el('ed-panel');
    if (!panel) return;
    var c = countryById(state.country);
    panel.innerHTML = c ? panelHtml(c) : '';
  }

  function updateProgress() {
    var c = countryById(state.country);
    var panel = el('ed-panel');
    if (!c || !panel) return;
    var prog = progress(c, doneFor(c.id));
    var text = el('ed-progress');
    var bar = el('ed-bar');
    var reset = el('ed-reset');
    if (text) text.textContent = prog.done + ' / ' + prog.total + ' 완료';
    if (bar) bar.style.width = prog.percent + '%';
    if (reset) reset.disabled = !prog.done;
  }

  function renderAll() {
    renderRegions();
    var found = renderCountries();
    if (found) renderPanel();
  }

  function setShareStatus(msg) {
    var node = el('ed-copy-status');
    if (node) node.textContent = msg || '';
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      if (ta.setSelectionRange) ta.setSelectionRange(0, text.length);
      var ok = !!document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function copyEntryDocs(country, done) {
    var text = api.summaryText(country, done, state.date);
    function finish(ok) {
      setShareStatus(ok
        ? '입국서류 체크리스트를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) g.AirPickShare.copyText(text, finish);
    else finish(legacyCopy(text));
  }

  function shareEntryDocs(country, done) {
    var text = api.summaryText(country, done, state.date);
    function finish(result) {
      setShareStatus(result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 체크리스트를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 입국서류 체크리스트', text: text }, finish);
    } else {
      var ok = legacyCopy(text);
      finish(ok ? 'copied' : 'failed');
    }
  }

  function init() {
    var panel = el('ed-panel');
    if (!panel) return;

    state.saved = loadSaved();
    state.date = loadDate();
    var dateInput = el('ed-date');
    if (dateInput) dateInput.value = state.date;

    renderAll();

    var regions = el('ed-regions');
    if (regions) {
      regions.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== regions && !(target.getAttribute && target.getAttribute('data-ed-region'))) target = target.parentNode;
        if (!target || target === regions) return;
        state.region = target.getAttribute('data-ed-region') || 'all';
        renderRegions();
        var found = renderCountries();
        if (found) renderPanel();
      });
    }

    var countries = el('ed-countries');
    if (countries) {
      countries.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== countries && !(target.getAttribute && target.getAttribute('data-ed-country'))) target = target.parentNode;
        if (!target || target === countries) return;
        state.country = target.getAttribute('data-ed-country') || state.country;
        renderCountries();
        renderPanel();
      });
    }

    var input = el('ed-search');
    var clear = el('ed-clear');
    var syncClear = function () { if (clear) clear.hidden = !(input && input.value); };
    if (input) {
      input.addEventListener('input', function () {
        state.query = input.value;
        syncClear();
        var found = renderCountries();
        if (found) renderPanel();
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          input.value = '';
          state.query = '';
          syncClear();
          var found = renderCountries();
          if (found) renderPanel();
        }
      });
    }
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) { input.value = ''; input.focus(); }
        state.query = '';
        syncClear();
        var found = renderCountries();
        if (found) renderPanel();
      });
    }
    var form = el('ed-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); });
    syncClear();

    if (dateInput) {
      dateInput.addEventListener('change', function () {
        state.date = parseISODate(dateInput.value) ? dateInput.value : '';
        saveDate(state.date);
        renderPanel();
      });
    }

    panel.addEventListener('change', function (event) {
      var target = event.target;
      if (!target || !target.getAttribute || !target.getAttribute('data-ed-step')) return;
      var c = countryById(state.country);
      if (!c) return;
      var done = doneFor(c.id);
      var stepId = target.getAttribute('data-ed-step');
      if (target.checked) done[stepId] = true; else delete done[stepId];
      saveSaved(state.saved);
      var row = target;
      while (row && row.tagName !== 'LI') row = row.parentNode;
      if (row && row.classList) row.classList.toggle('is-done', !!target.checked);
      updateProgress();
    });

    panel.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== panel && !(target.getAttribute &&
        (target.getAttribute('data-ed-reset') || target.getAttribute('data-ed-copy') || target.getAttribute('data-ed-share')))) {
        target = target.parentNode;
      }
      if (!target || target === panel) return;
      var copyId = target.getAttribute('data-ed-copy');
      var shareId = target.getAttribute('data-ed-share');
      if (copyId || shareId) {
        var cc = countryById(copyId || shareId);
        if (!cc) return;
        if (copyId) copyEntryDocs(cc, doneFor(cc.id));
        else shareEntryDocs(cc, doneFor(cc.id));
        return;
      }
      var id = target.getAttribute('data-ed-reset');
      state.saved[id] = {};
      saveSaved(state.saved);
      renderPanel();
    });
  }

  g.EntryDocsUI = { init: init, render: renderAll, state: state, copyEntryDocs: copyEntryDocs, shareEntryDocs: shareEntryDocs };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
