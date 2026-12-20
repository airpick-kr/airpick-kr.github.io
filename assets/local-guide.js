/* =========================================================================
   에어픽(AirPick) · 국가별 전압·어댑터·팁·유심·긴급연락처 가이드
   -------------------------------------------------------------------------
   · 순수 데이터·검색 로직(LocalGuide)과 화면 연결(LocalGuideUI)을 나눠 둡니다.
     데이터와 검색은 tests/local-guide.test.js 에서 검증합니다.
   · 기준일 2026-12-20. 전압·플러그·응급번호처럼 잘 안 바뀌는 값은 각국 정부·
     공항·관광청 안내를 바탕으로 적었고, 팁·요금·제도는 바뀔 수 있어 출발 전
     재확인을 안내합니다.
   · 한국(220V·60Hz, C·F 둥근 2핀) 기준으로 “그대로 꽂히는지”를 적었습니다.
   · 해외 사건·사고 때는 어느 나라에서든 외교부 영사콜센터
     +82-2-3210-0404 (24시간)로 전화할 수 있습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';
  var STORAGE_KEY = 'airpick.localguide.country.v1';

  var REGIONS = [
    { id: 'all', label: '전체' },
    { id: 'asia', label: '아시아' },
    { id: 'americas', label: '미주' },
    { id: 'europe', label: '유럽' },
    { id: 'oceania', label: '오세아니아' }
  ];

  var CONSULAR = {
    label: '외교부 영사콜센터 (24시간)',
    display: '+82-2-3210-0404',
    tel: '+82-2-3210-0404',
    note: '해외에서 여권 분실·사건·사고·체포 등 도움이 필요할 때 24시간 한국어로 상담할 수 있습니다(국제전화 요금 부과).'
  };

  var ADAPTER = {
    need: { label: '어댑터 필요', badge: 'need' },
    caution: { label: '어댑터 권장', badge: 'caution' },
    ok: { label: '대체로 그대로 사용 가능', badge: 'ok' }
  };

  var COUNTRIES = [
    {
      id: 'japan', name: '일본', full: '일본 (도쿄·오사카·후쿠오카·홋카이도)', region: 'asia',
      aliases: ['도쿄', '오사카', '교토', '후쿠오카', '삿포로', '오키나와', '나리타', '하네다', '간사이', 'NRT', 'HND', 'KIX', 'Japan'],
      volt: '100V', freq: '50Hz(도쿄·동일본) / 60Hz(오사카·서일본)',
      plug: 'A·B (납작 2핀)',
      adapter: 'need',
      adapterNote: '한국 플러그(C·F)는 그대로 꽂을 수 없습니다. 100–240V 겸용 충전기는 어댑터만 있으면 되고, 220V 전용 가전(드라이기 등)은 출력이 크게 떨어집니다. 일본 전압은 100V로 한국(220V)의 절반 아래입니다.',
      tipLevel: 'none', tipLabel: '팁 문화 없음 — 주면 거절당할 수 있음',
      tips: [
        '식당·택시·호텔 모두 팁을 주지 않는 것이 원칙입니다. 돈을 더 얹으면 거스름돈으로 오해하거나 정중히 거절할 수 있습니다.',
        '이자카야 좌석료(お通し, 오토오시 300~500엔)나 고급 식당의 서비스료(10%)는 메뉴에 표시된 매장 요금이지 팁이 아닙니다.',
        '고마움은 “아리가토오 고자이마스(ありがとうございます)”와 고개 숙인 인사로 표현하면 충분합니다.'
      ],
      connect: [
        { k: '유심·eSIM', v: '공항·시내에서 여행용 eSIM이나 선불 SIM을 살 수 있고, 한국 통신사 로밍도 쓸 수 있습니다. 며칠 이상이면 eSIM이 가장 간편합니다.' },
        { k: '교통카드', v: 'Suica·ICOCA·PASMO 같은 IC 카드를 역 발매기에서 사서 지하철·버스·편의점에 씁니다. 아이폰은 Apple 지갑에 Suica를 바로 추가할 수 있습니다.' },
        { k: '결제', v: '카드가 넓게 통하지만 작은 식당·노점·신사는 현금만 받는 곳이 있습니다. 1만~2만엔은 현금으로 나눠 챙기세요.' }
      ],
      emergency: [
        { label: '경찰', num: '110' },
        { label: '구급·화재', num: '119' },
        { label: '일본 방문자 핫라인 (24시간, 한국어 상담)', num: '050-3816-2787' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '일부 감기약 성분은 일본에서 반입이 제한될 수 있으니, 상비약은 성분표를 확인하고 장기 복용 약은 처방전(영문)을 챙기세요. 110·119는 무료입니다.'
    },
    {
      id: 'usa', name: '미국', full: '미국 본토 (뉴욕·LA·하와이)', region: 'americas',
      aliases: ['미국', '뉴욕', '로스앤젤레스', 'LA', '하와이', '호놀룰루', '샌프란시스코', '시카고', 'JFK', 'LAX', 'HNL', 'USA', 'United States'],
      volt: '120V', freq: '60Hz',
      plug: 'A·B (납작 2핀)',
      adapter: 'need',
      adapterNote: '한국 플러그(C·F)는 그대로 꽂을 수 없습니다. 110~120V라서 220V 전용 가전은 변압기(승압기)가 필요하고, 100–240V 겸용 충전기는 어댑터만 있으면 됩니다.',
      tipLevel: 'expected', tipLabel: '팁 필수에 가까움 — 식당 15~20%',
      tips: [
        '테이블 서비스 식당은 세전 금액의 15~20%(보통 18~20%)가 표준입니다. 서버 수입 대부분이 팁이라 안 주면 문제가 생길 수 있습니다.',
        '바는 1잔에 1~2달러, 택시·우버는 15~20%, 호텔 하우스키핑은 하루 2~5달러, 벨보이 짐은 1개에 2~5달러 정도입니다.',
        '6인 이상 큰 테이블은 계산서에 서비스 차지(gratuity) 18~20%가 미리 붙기도 하니 먼저 확인하세요. 진열 가격에는 판매세가 빠져 있어 계산서가 더 나옵니다.'
      ],
      connect: [
        { k: '유심·eSIM', v: '며칠 이상 머물면 여행용 eSIM이나 공항·시내 매장의 선불 SIM(T-Mobile·AT&T 등)이 저렴합니다. 한국 통신사 로밍도 됩니다.' },
        { k: '교통카드', v: '뉴욕 지하철은 OMNY(해외 컨택리스 카드)나 메트로카드, LA는 TAP 카드를 씁니다. 렌터카 여행이면 주차 요금과 유료도로 통행료를 미리 확인하세요.' },
        { k: '결제', v: '카드가 기본이라 카드의 해외결제 차단을 풀어 두세요. 1달러 지폐는 팁·자판기용으로 몇 장 있으면 편합니다.' }
      ],
      emergency: [
        { label: '경찰·구급·화재 (통합)', num: '911' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '뉴욕·LA 같은 대도시는 지하철과 관광지 소매치기, 차량 털이가 잦습니다. 여권 사본과 카드 분실 신고 번호를 휴대폰과 종이에 따로 저장해 두세요.'
    },
    {
      id: 'guam', name: '괌·사이판', full: '괌·사이판 (미국령 마리아나)', region: 'americas',
      aliases: ['괌', '사이판', 'Guam', 'Saipan', 'GUM', 'SPN', '마리아나'],
      volt: '120V', freq: '60Hz',
      plug: 'A·B (납작 2핀)',
      adapter: 'need',
      adapterNote: '미국 본토와 같은 120V·납작 2핀(A·B)이라 한국 플러그는 그대로 꽂을 수 없습니다. 220V 전용 가전은 변압기가 필요합니다.',
      tipLevel: 'expected', tipLabel: '팁 문화 있음 — 식당 15~20%',
      tips: [
        '미국 본토와 같은 팁 문화입니다. 테이블 식당 15~20%, 택시 15~20%, 호텔 하우스키핑은 하루 2~5달러가 기준입니다.',
        '괌·사이판 일부 식당은 계산서에 서비스 차지(10~15%)를 먼저 붙이기도 하니, 포함 여부를 보고 이중으로 내지 않도록 하세요.',
        '렌터카 투어 가이드나 패키지 가이드에게는 1인 5~10달러 정도가 일반적입니다.'
      ],
      connect: [
        { k: '유심·eSIM', v: '한국에서 괌·사이판 전용 eSIM을 미리 사거나 공항 매장에서 현지 선불 SIM을 살 수 있습니다. 통신사 요금제에 로밍이 포함되는지 앱에서 먼저 확인하세요.' },
        { k: '교통', v: '대중교통이 적어 렌터카나 호텔 셔틀을 주로 씁니다. 렌터카는 한국 면허증으로 빌릴 수 있고 주차장은 대부분 무료입니다.' },
        { k: '결제', v: '카드가 넓게 통하지만 관광지 밖 작은 가게는 현금이 필요할 수 있습니다. 괌 달러(USD)를 그대로 씁니다.' }
      ],
      emergency: [
        { label: '경찰·구급·화재 (통합)', num: '911' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '괌·사이판은 미국령이지만 ESTA 대신 G-CNMI ETA(무료)와 괌은 Guam EDF가 필요합니다. 자세한 내용은 이 화면의 입국서류 섹션(#entry-docs)에서 확인하세요.'
    },
    {
      id: 'france', name: '프랑스', full: '프랑스 (파리·니스·리옹)', region: 'europe',
      aliases: ['프랑스', '파리', '니스', '리옹', '마르세유', 'CDG', 'ORY', 'France', 'Paris'],
      volt: '230V', freq: '50Hz',
      plug: 'C·E (둥근 2핀, 접지 구멍 2핀)',
      adapter: 'ok',
      adapterNote: '한국 둥근 2핀(C·F) 플러그가 프랑스 C·E 콘센트에 대체로 그대로 들어갑니다. 다만 오래된 건물의 움푹 들어간 E 구멍은 전용 어댑터가 편할 수 있고, 50Hz라 모터 가전 소리가 조금 다를 수 있습니다.',
      tipLevel: 'included', tipLabel: '봉사료 포함 — 팁 없음에 가까움',
      tips: [
        '프랑스는 법으로 음식 가격에 봉사료(service compris, 15%)가 포함되어 있어 팁이 필수가 아닙니다.',
        '마음에 들면 잔돈을 남기거나 5~10%를 두는 정도가 관례이고, 적지 않아도 눈치를 주지 않습니다.',
        '카페 테라스도 진열 가격에 봉사료가 포함됩니다. 택시는 잔돈을 올려 주는 정도면 충분합니다.'
      ],
      connect: [
        { k: '유심·eSIM', v: '한국 통신사 EU 로밍이나 여행용 eSIM이 편합니다. 프랑스 번호가 길게 필요하면 Orange·SFR 선불 SIM을 시내에서 살 수 있습니다.' },
        { k: '교통', v: '파리는 지하철·버스·RER에 Navigo Easy 카드나 컨택리스 카드·휴대폰 페이로 탈 수 있습니다. 표는 탈 때 반드시 개찰구에 태그하세요.' },
        { k: '결제', v: '카드가 거의 모든 곳에서 통하지만 소액은 카드 거절이 있을 수 있어 동전 몇 개를 두면 편합니다. 프랑스는 유로(€)를 씁니다.' }
      ],
      emergency: [
        { label: '경찰', num: '17' },
        { label: '구급 (SAMU)', num: '15' },
        { label: '소방', num: '18' },
        { label: '유럽 공통 응급', num: '112' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '파리 지하철과 관광지는 소매치기·가방 날치기가 많습니다. 휴대폰·지갑은 앞주머니나 지퍼 가방에 넣고, 시위·집회가 열리는 광장은 우회하세요.'
    },
    {
      id: 'italy', name: '이탈리아', full: '이탈리아 (로마·밀라노·베니스·피렌체)', region: 'europe',
      aliases: ['이탈리아', '로마', '밀라노', '베니스', '베네치아', '피렌체', '나폴리', 'FCO', 'MXP', 'Italy', 'Rome'],
      volt: '230V', freq: '50Hz',
      plug: 'C·F·L (둥근 2핀, 오래된 3핀 L)',
      adapter: 'caution',
      adapterNote: '호텔·신축 건물은 한국 둥근 플러그(C·F)가 맞지만, 오래된 건물은 3핀 둥근 L 콘센트라 멀티 어댑터가 필요할 수 있습니다. 만능 어댑터 하나를 챙기면 안전합니다.',
      tipLevel: 'optional', tipLabel: '팁 없음 관례 — “코페르토”만 확인',
      tips: [
        '이탈리아는 팁이 필수가 아닙니다. 좋으면 잔돈을 남기거나 5~10% 정도만 두는 경우가 많습니다.',
        '식당에는 자리·식탁세트 값인 코페르토(coperto)가 1인 1~3유로 붙는 곳이 있습니다. 팁이 아니라 업소 요금입니다.',
        '단체 손님이면 서비스료(servizio) 10~15%가 미리 붙기도 하니 메뉴 표시를 확인하세요. 택시는 잔돈 올림 정도면 충분합니다.'
      ],
      connect: [
        { k: '유심·eSIM', v: 'EU 로밍이나 여행용 eSIM이 편합니다. 시내 TIM·Vodafone 매장에서 선불 SIM을 팔기도 합니다.' },
        { k: '교통', v: '기차(트레니탈리아·이탈로)와 버스·트램 표는 탈 때 기계에 꼭 태그하거나 개찰해야 합니다. 안 찍으면 무임승차로 벌금이 나옵니다.' },
        { k: '결제', v: '카드 사용이 늘었지만 작은 식당·시장·교회 기부함은 현금이 필요할 수 있습니다. 20~50유로권 현금을 조금 두세요.' }
      ],
      emergency: [
        { label: '통합 응급 (경찰·구급·소방)', num: '112' },
        { label: '경찰 (Polizia)', num: '113' },
        { label: '구급 (Ambulanza)', num: '118' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '로마·밀라노·나폴리 관광지는 소매치기와 가방 날치기가 많습니다. 성당 입장 시 어깨·무릎을 가리는 옷이 필요하고, 도시별 관광세(1박 몇 유로)를 숙소에서 받기도 합니다.'
    },
    {
      id: 'uk', name: '영국', full: '영국 (런던·에든버러·맨체스터)', region: 'europe',
      aliases: ['영국', '런던', '에든버러', '맨체스터', 'LHR', 'LGW', 'UK', 'United Kingdom', 'London'],
      volt: '230V', freq: '50Hz',
      plug: 'G (세모 직사각형 3핀)',
      adapter: 'need',
      adapterNote: '한국 플러그와 모양이 완전히 다릅니다(영국식 3핀 G). 어댑터가 꼭 필요하고, 퓨즈가 들어간 정품 어댑터를 쓰세요.',
      tipLevel: 'optional', tipLabel: '서비스료 확인 — 없으면 10~15%',
      tips: [
        '웬만한 레스토랑은 계산서에 서비스 차지(보통 10~12.5%)가 붙습니다. 붙어 있으면 팁을 더 주지 않아도 됩니다.',
        '서비스가 빠진 계산서라면 10~15% 정도가 적당합니다. 펍(Pub)은 카운터에서 주문하고 팁이 원칙적으로 없으며 잔돈을 두는 정도면 됩니다.',
        '택시는 10% 정도, 호텔 짐 도움은 1~2파운드 정도입니다.'
      ],
      connect: [
        { k: '유심·eSIM', v: '영국은 EU 로밍이 무료가 아닐 수 있어(브렉시트) 영국 전용 eSIM이나 현지 SIM(EE·Vodafone·Three)이 안전합니다.' },
        { k: '교통', v: '런던은 튜브·버스·DLR에서 해외 컨택리스 카드나 휴대폰 페이로 바로 탈 수 있고 하루 상한(daily cap)이 있습니다. 오이스터 카드도 됩니다.' },
        { k: '결제', v: '카드가 기본이지만 시장·작은 카페는 현금만 받기도 합니다. 5~10파운드권을 조금 챙기세요. 영국은 파운드(£)를 씁니다.' }
      ],
      emergency: [
        { label: '경찰·구급·소방', num: '999' },
        { label: '유럽 공통 응급 (휴대폰)', num: '112' },
        { label: 'NHS 비응급 의료 상담', num: '111' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '런던 지하철과 관광지는 소매치기·휴대폰 날치기가 많습니다. 휴대폰은 손에 들고 걷지 말고, 999는 정말 급할 때만 쓰세요. EU를 함께 여행해도 영국은 별도 입국 허가(ETA)가 필요합니다.'
    },
    {
      id: 'germany', name: '독일', full: '독일 (프랑크푸르트·뮌헨·베를린)', region: 'europe',
      aliases: ['독일', '프랑크푸르트', '뮌헨', '베를린', '쾰른', 'FRA', 'MUC', 'BER', 'Germany', 'Berlin'],
      volt: '230V', freq: '50Hz',
      plug: 'C·F (둥근 2핀)',
      adapter: 'ok',
      adapterNote: '한국 둥근 2핀(C·F) 플러그가 독일의 C·F 콘센트에 그대로 맞습니다. 220V/230V라 대부분의 가전을 그대로 쓸 수 있습니다.',
      tipLevel: 'optional', tipLabel: '팁 없음 관례 — 잔돈 올림·5~10%',
      tips: [
        '독일은 서비스료가 가격에 포함되어 있어 팁이 의무가 아닙니다. 마음에 들면 5~10%를 더하거나 잔돈을 올려 주는 정도가 관례입니다.',
        '현금으로 낼 때는 총액을 불러 “함께 계산(Zusammen)”하면 잔돈 일부를 팁으로 얹어 줍니다.',
        '택시·호텔 짐 도움은 1~2유로 정도면 충분합니다.'
      ],
      connect: [
        { k: '유심·eSIM', v: 'EU 로밍이나 여행용 eSIM이 편합니다. 시내 Telekom·Vodafone 매장에서 선불 SIM을 팔기도 합니다.' },
        { k: '교통', v: '철도는 도이체반(DB) 앱, 도시 지하철·버스는 역 발매기에서 표를 삽니다. DB 장거리 기차는 좌석 예약이 별도라 미리 잡아 두면 좋습니다.' },
        { k: '결제', v: '카드 사용이 늘었지만 빵집·시장·약국·작은 식당은 현금만 받는 곳이 아직 많습니다. 현금 50~100유로를 나눠 챙기세요.' }
      ],
      emergency: [
        { label: '경찰', num: '110' },
        { label: '구급·화재', num: '112' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '베를린·뮌헨 같은 대도시 중앙역과 관광지는 소매치기가 있습니다. 일요일에는 대부분의 상점이 문을 닫고, 인기 박물관·성은 시간 예약제인 곳이 많습니다.'
    },
    {
      id: 'taiwan', name: '대만', full: '대만 (타이베이·가오슝·타이중)', region: 'asia',
      aliases: ['대만', '타이베이', '타이페이', '가오슝', '타이중', 'TPE', 'KHH', 'Taiwan', 'Taipei'],
      volt: '110V', freq: '60Hz',
      plug: 'A·B (납작 2핀)',
      adapter: 'need',
      adapterNote: '대만은 110V·납작 2핀(A·B)이라 한국 플러그(C·F)는 그대로 꽂을 수 없습니다. 100–240V 겸용 충전기는 어댑터만 있으면 되고, 220V 전용 가전은 변압기가 필요합니다.',
      tipLevel: 'none', tipLabel: '팁 문화 없음',
      tips: [
        '대만은 팁 문화가 거의 없습니다. 식당·택시·호텔 모두 팁을 주지 않는 것이 일반적입니다.',
        '일부 레스토랑은 서비스료 10%를 계산서에 붙입니다. 이건 팁이 아니라 매장 요금입니다.',
        '택시는 요금을 올려 주거나 잔돈을 두는 정도면 충분합니다. 감사는 “셰셰(謝謝)” 한마디면 됩니다.'
      ],
      connect: [
        { k: '유심·eSIM', v: '타오위안 공항에서 관광객용 5G 선불 SIM(3~30일)을 살 수 있고, 여행용 eSIM도 편합니다. 한국 통신사 로밍도 됩니다.' },
        { k: '교통카드', v: '타이베이 지하철(MRT)·버스·편의점에는 이지카드(悠遊卡, EasyCard) 하나면 됩니다. 공항·역에서 사고 잔액을 충전해 씁니다.' },
        { k: '결제', v: '편의점·식당은 현금과 카드가 모두 통하고, 야시장·노점은 현금만 받습니다. 대만 달러(NT$) 소액권을 두세요.' }
      ],
      emergency: [
        { label: '경찰', num: '110' },
        { label: '구급·소방', num: '119' },
        { label: '관광 핫라인 (24시간, 한국어 등)', num: '0800-011-765' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '야시장·관광지는 소매치기가 적지만 사람이 많은 곳에서는 가방을 앞으로 두세요. 지진이 잦아 큰 건물의 비상구 위치를 확인하면 좋습니다. 무비자 90일·TWAC 제출은 입국서류 섹션(#entry-docs)에서 확인하세요.'
    },
    {
      id: 'vietnam', name: '베트남', full: '베트남 (하노이·호치민·다낭·푸꾸옥)', region: 'asia',
      aliases: ['베트남', '하노이', '호치민', '다낭', '나트랑', '푸꾸옥', '호이안', 'HAN', 'SGN', 'DAD', 'Vietnam'],
      volt: '220V', freq: '50Hz',
      plug: 'A·C·F (납작 2핀·둥근 2핀 혼재)',
      adapter: 'caution',
      adapterNote: '220V라 한국 가전 출력은 그대로 쓸 수 있지만, 오래된 숙소·식당은 납작 2핀(A) 콘센트가 많아 한국 둥근 플러그가 안 맞을 수 있습니다. 만능 어댑터 하나면 모든 콘센트에 대응됩니다.',
      tipLevel: 'optional', tipLabel: '필수는 아니지만 환영 — 5~10%',
      tips: [
        '팁은 필수가 아니지만 관광지에서는 기대하는 경우가 많습니다. 식당은 5~10%, 마사지·투어 가이드는 50,000~100,000동 정도가 무난합니다.',
        '일부 식당은 서비스료 5~10%나 VAT 8~10%가 계산서에 붙으니 먼저 확인하세요.',
        '택시·그랩은 잔돈을 올려 주거나 10,000~20,000동을 더하는 식으로 합니다. 지폐 단위가 커서(500,000동) 거스름돈을 꼭 세어 보세요.'
      ],
      connect: [
        { k: '유심·eSIM', v: '노이바이·떤선녓 공항이나 시내에서 Viettel·Vinaphone·Mobifone 관광객 SIM을 삽니다. 여행용 eSIM이 더 편한 경우도 있습니다.' },
        { k: '교통', v: '그랩(Grab) 앱으로 차·오토바이를 부르면 요금이 미리 정해져 안심입니다. 택시는 마이린(Mai Linh)·비나선(Vinasun) 같은 메이저 회사를 쓰세요.' },
        { k: '결제', v: '호텔·마트는 카드가 되지만 노점·시장·사원은 현금만 받습니다. ATM 수수료가 있으니 큰 액수는 한 번에 찾는 편이 낫습니다.' }
      ],
      emergency: [
        { label: '경찰', num: '113' },
        { label: '구급', num: '115' },
        { label: '소방', num: '114' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '호치민·하노이의 오토바이 날치기(휴대폰·가방)에 주의하세요. 노점·택시 바가지와 저가 투어 사기가 있어 요금은 미리 확인하고, 호텔 명함을 챙기세요. 수돗물은 마시지 마세요.'
    },
    {
      id: 'thailand', name: '태국', full: '태국 (방콕·푸켓·치앙마이)', region: 'asia',
      aliases: ['태국', '방콕', '푸켓', '치앙마이', '파타야', 'BKK', 'DMK', 'HKT', 'Thailand', 'Bangkok'],
      volt: '230V', freq: '50Hz',
      plug: 'A·B·C (납작 2핀·둥근 2핀 혼재)',
      adapter: 'caution',
      adapterNote: '230V라 한국 가전은 그대로 쓸 수 있지만, 숙소·식당 벽면은 납작 2핀(A·B)이 많아 한국 둥근 플러그(C·F)가 헐거울 수 있습니다. 만능 어댑터를 챙기면 편합니다.',
      tipLevel: 'optional', tipLabel: '필수 아님 — 잔돈·20~100바트',
      tips: [
        '태국은 팁이 필수가 아니지만 관광지에서는 흔합니다. 식당 20~100바트, 마사지 50~100바트, 호텔 짐 도움 20~50바트 정도가 무난합니다.',
        '메뉴에 서비스료 10%와 VAT 7%가 이미 붙는 곳이 많습니다. 포함돼 있으면 팁을 더 주지 않아도 됩니다.',
        '택시·뚝뚝은 미터 요금을 올려 주거나 10~20바트를 더하는 정도면 됩니다. 미터를 안 켜고 흥정하는 택시는 거르세요.'
      ],
      connect: [
        { k: '유심·eSIM', v: '수완나품·돈므앙 공항이나 시내에서 AIS·True·dtac 관광객 SIM을 팔고, 여행용 eSIM도 편합니다.' },
        { k: '교통카드', v: '방콕 BTS는 래빗 카드나 역 발매기 티켓, MRT는 목적지 티켓이나 컨택리스 카드를 씁니다. 그랩·볼트 앱이 가격이 정해져 있어 편합니다.' },
        { k: '결제', v: '쇼핑몰·편의점은 카드·프롬프트페이가 되지만 노점·시장·뚝뚝은 현금이 필요합니다. 수수료 때문에 ATM은 한 번에 많이 찾는 편이 낫습니다.' }
      ],
      emergency: [
        { label: '경찰', num: '191' },
        { label: '구급 (의료 응급)', num: '1669' },
        { label: '소방', num: '199' },
        { label: '관광경찰 (영어)', num: '1155' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '태국은 불교 국가라 머리·발을 함부로 대하거나 승려·불상에 가까이 닿지 않도록 예의를 지키세요. 한국인은 해외에서 대마를 써도 국내법으로 처벌받을 수 있으니 주의하세요.'
    },
    {
      id: 'singapore', name: '싱가포르', full: '싱가포르', region: 'asia',
      aliases: ['싱가포르', '창이', 'SIN', 'Singapore', 'Changi'],
      volt: '230V', freq: '50Hz',
      plug: 'G (세모 직사각형 3핀)',
      adapter: 'need',
      adapterNote: '싱가포르는 영국식 3핀(G) 콘센트라 한국 플러그는 그대로 꽂을 수 없습니다. 어댑터가 꼭 필요합니다.',
      tipLevel: 'none', tipLabel: '팁 문화 없음 — 봉사료 포함',
      tips: [
        '싱가포르는 팁이 거의 없습니다. 많은 식당이 서비스 차지 10%와 GST 9%를 계산서에 이미 붙입니다.',
        '택시는 미터 요금이 기본이고 팁은 선택입니다. 호텔 짐 도움도 1~2싱가포르달러 정도면 충분합니다.',
        '호커센터(야외 먹자골목)는 팁 문화가 전혀 없고, 식사 후 트레이를 반납하는 것이 에티켓입니다.'
      ],
      connect: [
        { k: '유심·eSIM', v: '창이 공항에서 관광객 SIM이나 eSIM을 살 수 있고, 한국 통신사 로밍과 여행용 eSIM도 편합니다.' },
        { k: '교통카드', v: 'MRT·버스는 해외 컨택리스 은행 카드나 휴대폰 페이로 탈 수 있고 EZ-Link·NETS 카드도 됩니다. 탈 때와 내릴 때 꼭 태그하세요.' },
        { k: '결제', v: '카드와 모바일 결제가 거의 모든 곳에서 됩니다. 현금은 호커센터 노점·소액 결제용으로 조금 있으면 충분합니다.' }
      ],
      emergency: [
        { label: '경찰', num: '999' },
        { label: '구급·소방', num: '995' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '싱가포르는 껌 반입·무단투기·전자담배(베이프)에 벌금이 큰 법이 엄격합니다. 지하철 음식물 반입·흡연 구역 위반에도 벌금이 있으니 “노 팁”보다 “노 위반”을 기억하세요.'
    },
    {
      id: 'australia', name: '호주', full: '호주 (시드니·멜버른·브리즈번)', region: 'oceania',
      aliases: ['호주', '시드니', '멜버른', '브리즈번', '골드코스트', 'SYD', 'MEL', 'BNE', 'Australia', 'Sydney'],
      volt: '230V', freq: '50Hz',
      plug: 'I (기울어진 3핀 납작)',
      adapter: 'need',
      adapterNote: '호주는 3핀 납작(I) 콘센트라 한국 플러그는 그대로 꽂을 수 없습니다. 어댑터가 꼭 필요합니다.',
      tipLevel: 'optional', tipLabel: '팁 없음 관례 — 10%는 선택',
      tips: [
        '호주는 팁이 필수가 아닙니다. 카페·펍·택시는 잔돈을 두는 정도면 충분하고, 레스토랑 테이블 서비스에 10% 정도를 두는 사람이 늘고 있습니다.',
        '주말·공휴일에는 일부 카페·식당이 서차지(surcharge) 10~15%를 붙이니 계산서에 표시되어 있습니다.',
        '호텔 하우스키핑·투어 가이드는 하루·1인 5~10호주달러 정도가 무난합니다.'
      ],
      connect: [
        { k: '유심·eSIM', v: '시드니·멜버른 공항이나 시내에서 Telstra·Optus·Vodafone 선불 SIM을 팔고, 여행용 eSIM도 편합니다.' },
        { k: '교통카드', v: '시드니는 오팔(Opal) 카드나 컨택리스 카드로 기차·버스·페리를 타고, 멜버른은 마이키(myki) 카드를 씁니다. 탈 때와 내릴 때 꼭 태그하세요.' },
        { k: '결제', v: '카드·컨택리스가 거의 기본입니다. 노점·시장은 현금만 받기도 해서 50호주달러권 하나쯤은 두면 좋습니다.' }
      ],
      emergency: [
        { label: '경찰·구급·소방', num: '000' },
        { label: '휴대폰 응급 (000 연결)', num: '112' }
      ],
      links: [{ label: '외교부 해외안전여행', url: 'https://www.0404.go.kr/' }],
      caution: '호주는 식품·동식물 검역이 매우 엄격해 육포·견과류·씨앗·흙 묻은 신발도 신고 대상입니다. 신고하지 않으면 과태료가 큽니다. 자외선이 강해 자외선 차단제와 모자를 챙기세요.'
    }
  ];

  /* ------------------------------------------------------------- 도우미 */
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

  function adapterInfo(id) {
    return ADAPTER[id] || null;
  }

  function normalize(text) {
    return String(text || '').toLowerCase()
      .replace(/[\s\-_·/()\[\].,!?'"“”‘’~:;]/g, '');
  }

  function haystack(country) {
    if (!country) return '';
    var parts = [country.name, country.full, country.volt, country.freq, country.plug,
      country.adapterNote, country.tipLabel, country.caution, regionLabel(country.region)];
    parts = parts.concat(country.aliases || []);
    var tips = country.tips || [];
    for (var i = 0; i < tips.length; i++) parts.push(tips[i]);
    var connect = country.connect || [];
    for (var c = 0; c < connect.length; c++) parts.push(connect[c].k, connect[c].v);
    var emergency = country.emergency || [];
    for (var e = 0; e < emergency.length; e++) parts.push(emergency[e].label, emergency[e].num);
    var info = adapterInfo(country.adapter);
    if (info) parts.push(info.label);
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

  /* tel: 링크에 넣을 숫자만 남기기 ('+82-2-3210-0404' → '+82232100404') */
  function telDigits(num) {
    return String(num == null ? '' : num).replace(/[^0-9+]/g, '');
  }

  function telHref(num) {
    var d = telDigits(num);
    return d ? 'tel:' + d : '';
  }

  function loadCountry() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return '';
      var v = localStorage.getItem(STORAGE_KEY) || '';
      return countryById(v) ? v : '';
    } catch (err) { return ''; }
  }

  function saveCountry(id) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem(STORAGE_KEY, id || '');
    } catch (err) { /* 무시 */ }
  }

  var api = {
    UPDATED: UPDATED,
    STORAGE_KEY: STORAGE_KEY,
    REGIONS: REGIONS,
    CONSULAR: CONSULAR,
    ADAPTER: ADAPTER,
    COUNTRIES: COUNTRIES,
    regionOf: regionOf,
    regionLabel: regionLabel,
    countryById: countryById,
    adapterInfo: adapterInfo,
    normalize: normalize,
    haystack: haystack,
    search: search,
    countForRegion: countForRegion,
    telDigits: telDigits,
    telHref: telHref,
    loadCountry: loadCountry,
    saveCountry: saveCountry
  };
  g.LocalGuide = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = { country: 'japan', region: 'all', query: '' };

  function el(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function renderRegions() {
    var box = el('lg-regions');
    if (!box) return;
    box.innerHTML = REGIONS.map(function (r) {
      var on = state.region === r.id;
      return '<button type="button" class="chip chip--filter" role="radio" data-lg-region="' + esc(r.id) + '"' +
        ' aria-checked="' + (on ? 'true' : 'false') + '">' + esc(r.label) +
        '<span class="chip__n">' + countForRegion(r.id) + '</span></button>';
    }).join('');
  }

  function renderCountries() {
    var box = el('lg-countries');
    if (!box) return [];
    var found = search({ region: state.region, query: state.query });
    if (found.length && !found.some(function (c) { return c.id === state.country; })) {
      state.country = found[0].id;
    }
    box.innerHTML = found.map(function (c) {
      var on = state.country === c.id;
      return '<button type="button" class="chip chip--filter lg__country' + (on ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-lg-country="' + esc(c.id) + '">' +
        esc(c.name) + '</button>';
    }).join('');
    var count = el('lg-count');
    if (count) {
      count.textContent = (state.query ? '“' + state.query + '” 검색 ' + found.length + '개국' : found.length + '개국') +
        ' · 기준일 ' + UPDATED;
    }
    var empty = el('lg-empty');
    if (empty) empty.hidden = found.length > 0;
    var panel = el('lg-panel');
    if (panel) panel.hidden = found.length === 0;
    return found;
  }

  function telHtml(e) {
    var href = telHref(e.num);
    return '<a class="lg__tel" href="' + esc(href) + '">' +
      '<span class="lg__tel-k">' + esc(e.label) + '</span>' +
      '<strong class="lg__tel-n">' + esc(e.num) + '</strong>' +
      '<span class="lg__tel-go">전화 걸기</span>' +
    '</a>';
  }

  function panelHtml(c) {
    var info = adapterInfo(c.adapter) || { label: c.adapter, badge: 'caution' };
    var tipsHtml = (c.tips || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    var connectHtml = (c.connect || []).map(function (row) {
      return '<div class="lg__kv-row"><dt>' + esc(row.k) + '</dt><dd>' + esc(row.v) + '</dd></div>';
    }).join('');
    var telsHtml = (c.emergency || []).map(telHtml).join('');
    var consular = '<a class="lg__tel lg__tel--kr" href="' + esc(telHref(CONSULAR.tel)) + '">' +
      '<span class="lg__tel-k">' + esc(CONSULAR.label) + '</span>' +
      '<strong class="lg__tel-n">' + esc(CONSULAR.display) + '</strong>' +
      '<span class="lg__tel-go">전화 걸기</span>' +
    '</a>';
    var linksHtml = (c.links || []).map(function (l) {
      return '<a class="lg__link" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + ' →</a>';
    }).join('');

    return '' +
      '<article class="lg__card" data-lg-id="' + esc(c.id) + '" aria-labelledby="lg-h-' + esc(c.id) + '">' +
        '<header class="lg__head">' +
          '<div class="lg__heading">' +
            '<h3 class="lg__title" id="lg-h-' + esc(c.id) + '">' + esc(c.full) + '</h3>' +
            '<p class="lg__meta">' + esc(regionLabel(c.region)) + ' · 기준일 ' + esc(UPDATED) + '</p>' +
          '</div>' +
          '<span class="lg__badge lg__badge--' + esc(info.badge) + '">' + esc(info.label) + '</span>' +
        '</header>' +

        '<div class="lg__summary">' +
          '<div class="lg__fact"><span class="lg__fact-k">전압·주파수</span><strong>' + esc(c.volt) + '</strong><span>' + esc(c.freq) + '</span></div>' +
          '<div class="lg__fact"><span class="lg__fact-k">플러그</span><strong>' + esc(c.plug) + '</strong><span>한국 기준 220V·60Hz · C·F 둥근 2핀</span></div>' +
        '</div>' +
        '<p class="lg__adapter lg__adapter--' + esc(info.badge) + '"><strong>어댑터</strong> ' + esc(c.adapterNote) + '</p>' +

        '<div class="lg__block">' +
          '<h4 class="lg__sub">팁 문화 — ' + esc(c.tipLabel) + '</h4>' +
          '<ul class="lg__tips">' + tipsHtml + '</ul>' +
        '</div>' +

        '<div class="lg__block">' +
          '<h4 class="lg__sub">유심·eSIM · 교통카드 · 결제</h4>' +
          '<dl class="lg__kv">' + connectHtml + '</dl>' +
        '</div>' +

        '<div class="lg__block">' +
          '<h4 class="lg__sub">현지 긴급연락처 — 원탭 전화</h4>' +
          '<div class="lg__tels">' + telsHtml + consular + '</div>' +
          '<p class="lg__hint">' + esc(CONSULAR.note) + '</p>' +
        '</div>' +

        '<p class="lg__caution"><strong>주의</strong> ' + esc(c.caution) + '</p>' +
        '<div class="lg__links">' + linksHtml + '</div>' +
      '</article>';
  }

  function renderPanel() {
    var panel = el('lg-panel');
    if (!panel) return;
    var c = countryById(state.country);
    panel.innerHTML = c ? panelHtml(c) : '';
  }

  function renderAll() {
    renderRegions();
    var found = renderCountries();
    if (found) renderPanel();
  }

  function init() {
    var panel = el('lg-panel');
    if (!panel) return;

    var saved = loadCountry();
    if (saved) state.country = saved;
    renderAll();

    var regions = el('lg-regions');
    if (regions) {
      regions.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== regions && !(target.getAttribute && target.getAttribute('data-lg-region'))) target = target.parentNode;
        if (!target || target === regions) return;
        state.region = target.getAttribute('data-lg-region') || 'all';
        renderRegions();
        var found = renderCountries();
        if (found) renderPanel();
      });
    }

    var countries = el('lg-countries');
    if (countries) {
      countries.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== countries && !(target.getAttribute && target.getAttribute('data-lg-country'))) target = target.parentNode;
        if (!target || target === countries) return;
        var id = target.getAttribute('data-lg-country');
        if (!countryById(id)) return;
        state.country = id;
        saveCountry(id);
        renderCountries();
        renderPanel();
      });
    }

    var input = el('lg-search');
    var clear = el('lg-clear');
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
    var form = el('lg-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); });
    syncClear();
  }

  g.LocalGuideUI = { init: init, render: renderAll, state: state };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
