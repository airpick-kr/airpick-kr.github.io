/* =========================================================================
   에어픽(AirPick) · 해외 소매치기·분실·응급 병원/약국 대처 가이드 (SafetyMedicalGuide)
   -------------------------------------------------------------------------
   · 순수 데이터·로직(SafetyMedicalGuide)과 화면 연결(SafetyMedicalGuideUI)을
     분리합니다. 데이터·조회는 tests/safety-medical-guide.test.js 에서 검증합니다.
   · 여행지 16곳: 일본·대만·중국·홍콩·베트남·태국·필리핀·싱가포르·인도네시아·
     미국·프랑스·이탈리아·스페인·독일·영국·호주
   · 여행지마다 담는 내용
     - 현지 긴급 전화(경찰·구급·소방·관광경찰)와 원탭 전화
     - 주재 한국 대사관·영사관(대표전화·긴급전화)과 외교부 영사안전콜센터
       (+82-2-3210-0404, 24시간)
     - 소매치기·날치기 빈발 지역과 수법, 예방 팁
     - 현지 약국·응급실 이용 요령(야간·휴일 당번 약국, 응급실, 구급차 번호)
     - 증상별 필수 표현 5개국어(영어·일본어·중국어·베트남어·태국어) —
       원어·한글 발음·한국어 뜻
     - 여행자보험 청구 서류 체크리스트
   · 기준일 2026-12-21. 출처: 외교부 해외안전여행(0404.go.kr) 재외공관·현지
     연락처, 각 재외공관 공지, 국가별 긴급번호·의료 안내. 대사관 전화번호·
     긴급번호는 바뀔 수 있고, 대사관 근무시간 외에는 영사안전콜센터(24시간)를
     이용하도록 안내합니다. 이 화면은 참고용이며 의학적 진단·치료 조언이 아닙니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-21';

  var CONSULAR = {
    label: '외교부 영사안전콜센터 (24시간, 한국어)',
    display: '+82-2-3210-0404',
    tel: '+82-2-3210-0404',
    url: 'https://www.0404.go.kr/',
    note: '해외에서 여권 분실·소매치기·사건·사고·체포 등 긴급 상황을 365일 24시간 한국어로 상담합니다(국제전화 요금). 외국어 통역(영·중·일·베·프·러·스)도 연결됩니다.'
  };

  var LANGUAGES = [
    { id: 'en', label: '영어', native: 'English' },
    { id: 'ja', label: '일본어', native: '日本語' },
    { id: 'zh', label: '중국어', native: '中文' },
    { id: 'vi', label: '베트남어', native: 'Tiếng Việt' },
    { id: 'th', label: '태국어', native: 'ภาษาไทย' }
  ];

  var THEFT_LEVELS = {
    low: { label: '낮음', note: '소매치기 피해가 비교적 적은 편이지만 호텔·해변·카페의 분실 사고는 늘 있습니다.' },
    mid: { label: '보통', note: '관광지·번화가의 인파 속 소매치기와 바가지·사기에 주의하세요.' },
    high: { label: '높음', note: '관광지·대중교통의 소매치기와 날치기가 잦습니다. 가방을 몸 앞으로 두고 귀중품을 나눠 소지하세요.' }
  };

  /* --------------------------------------------------------------- 여행지 데이터 */
  var COUNTRIES = [
    {
      id: 'japan', name: '일본', region: '동아시아', defaultLang: 'ja', theft: 'low',
      emergency: [
        { label: '경찰', num: '110' },
        { label: '구급·화재', num: '119' },
        { label: '일본 방문자 핫라인 (24시간, 한국어)', num: '050-3816-2787' }
      ],
      embassy: {
        name: '주일본 대한민국 대사관 (도쿄)',
        tel: '+81-3-3452-7611',
        urgent: '+81-70-2153-5454',
        note: '영사업무 +81-3-3455-2601 · 근무시간 외·휴일 긴급전화'
      },
      theftSpots: ['도쿄 신주쿠·시부야·아사쿠사', '오사카 난바·신사이바시', '교토·후쿠오카 번화가'],
      theftTricks: [
        '소매치기는 적은 편이지만 식당·카페에서 가방을 의자 등받이에 걸거나 테이블에 둔 채 자리를 비우면 지갑·휴대폰을 잃는 사고가 흔합니다.',
        '전철·버스에서 휴대폰을 손에 든 채 졸거나 가방 지퍼를 연 채 두면 분실·절도로 이어질 수 있습니다.',
        '신주쿠·롯폰기 등 유흥가에서 길에서 손님을 끄는 스카우트·바가지 업소를 따라가지 마세요.'
      ],
      safetyTips: [
        '여권·큰 현금은 호텔 금고에 두고, 외출할 때는 하루 쓸 만큼만 챙깁니다.',
        '가방 지퍼는 몸 앞쪽으로 두고, 사람이 많은 전철에서는 등에 멘 가방을 앞으로 돌립니다.',
        '물건을 잃으면 역 유실물 센터(駅 遺失物センター)에 문의하고 경찰(交番) 신고 번호를 받아 두면 보험 청구에 도움이 됩니다.',
        '110·119는 무료이고, 일본 방문자 핫라인(050-3816-2787)은 한국어로 안내받을 수 있습니다.'
      ],
      medical: {
        pharmacy: '드럭스토어(마츠모토 키요시·다이코쿠·스기)와 약국(薬局)에서 감기약·위장약·진통제를 살 수 있습니다. 약사에게 증상을 말하고 복용 중인 약·알레르기를 알리세요.',
        er: '야간·휴일에는 #7119(구급상담)나 119에 문의해 진료 가능한 병원을 찾습니다. 큰 병원 응급실은 예약 없이 이용할 수 있지만 일본어 통역이 없을 수 있으니 문장 카드를 보여 주세요.',
        tips: [
          '보험 없이 진료하면 비용이 크므로 영수증·진단서를 꼭 받으세요.',
          '처방약은 처방전(処方箋)이 필요하고, 일부 감기약 성분은 한국 반입이 제한될 수 있습니다.'
        ]
      }
    },
    {
      id: 'taiwan', name: '대만', region: '동아시아', defaultLang: 'zh', theft: 'low',
      emergency: [
        { label: '경찰', num: '110' },
        { label: '구급·소방', num: '119' },
        { label: '관광 핫라인 (24시간, 한국어 등)', num: '0800-011-765' }
      ],
      embassy: {
        name: '주타이베이 대한민국 대표부 (타이베이)',
        tel: '+886-2-2758-8320',
        urgent: '+886-912-069-230',
        note: '근무시간 외 사건·사고 긴급전화'
      },
      theftSpots: ['타이베이 시먼딩·야시장', '타이베이 지하철(捷運) 혼잡 시간대', '가오슝·타이중 번화가'],
      theftTricks: [
        '야시장에서 음식 사진을 찍느라 휴대폰을 들고 있으면 지나가는 사람과 부딪혀 소매치기를 당할 수 있습니다.',
        '버스·지하철에서 가방을 등 뒤로 멘 채 잠들지 마세요.',
        '지진이 잦은 지역이라 큰 건물에서는 비상구 위치를 확인해 두면 좋습니다.'
      ],
      safetyTips: [
        '가방은 몸 앞으로 메고, 야시장 인파에서는 지갑을 앞주머니에 넣습니다.',
        '여권 사본과 여권 사진을 휴대폰에 저장해 두세요.',
        '지갑을 잃으면 110(경찰)이나 관광 핫라인(0800-011-765)에 문의하세요.'
      ],
      medical: {
        pharmacy: '약국(藥局)이 많고 약사가 증상을 듣고 일반의약품을 권해 줍니다. 편의점에서도 상비약을 살 수 있습니다.',
        er: '응급 상황은 119에 신고해 구급차를 요청하고, 큰 병원 응급실(急診)을 이용합니다.',
        tips: [
          '외국인은 건강보험이 없어 진료비가 크므로 영수증·진단서를 꼭 받으세요.',
          '영문 진단서 발급이 가능한 큰 병원을 안내받으려면 119 통역 또는 관광 핫라인을 이용하세요.'
        ]
      }
    },
    {
      id: 'china', name: '중국', region: '동아시아', defaultLang: 'zh', theft: 'mid',
      emergency: [
        { label: '경찰', num: '110' },
        { label: '구급', num: '120' },
        { label: '화재', num: '119' },
        { label: '교통사고', num: '122' }
      ],
      embassy: {
        name: '주중국 대한민국 대사관 (베이징)',
        tel: '+86-10-8531-0700',
        urgent: '+86-186-1173-0089',
        note: '근무시간 외 사건·사고 긴급전화'
      },
      theftSpots: ['베이징 왕푸징·이허위안', '상하이 난징루·와이탄', '시안 회민거리·칭다오 관광지'],
      theftTricks: [
        '인파 속 소매치기와 가방 지퍼 열기가 있습니다. 지하철·관광지에서 가방을 등 뒤에 두지 마세요.',
        '관광지에서 “티켓을 싸게 사 주겠다”거나 사진사·기념품 판매를 빙자해 접근하는 사람을 조심하세요.',
        '밤길 유흥가 바가지·가짜 택시와 ATM 카드 복제(스키밍)에 주의하세요.'
      ],
      safetyTips: [
        '택시는 공식 승차장이나 디디추싱(滴滴) 앱을 이용하고 미터 사용을 확인하세요.',
        '여권 원본은 호텔 금고에 두고, 외출할 때는 사본과 소액 현금만 챙깁니다.',
        '길거리에서 현금을 꺼내거나 휴대폰을 오래 들고 걷지 마세요.'
      ],
      medical: {
        pharmacy: '약국(药店)에서 일반의약품을 살 수 있고, 큰 도시에는 외국인 진료가 가능한 국제클리닉이 있습니다.',
        er: '응급 상황은 120에 전화해 구급차를 요청하고 가장 가까운 병원 응급실(急诊)로 갑니다.',
        tips: [
          '중국어를 못 하면 문장 카드를 보여 주고, 병원에서 영문 진단서·영수증 발급이 가능한지 먼저 확인하세요.',
          '여행자보험 청구용 영수증·진단서는 진료 당일 받아 두세요.'
        ]
      }
    },
    {
      id: 'hongkong', name: '홍콩', region: '동아시아', defaultLang: 'zh', theft: 'mid',
      emergency: [
        { label: '경찰·구급·소방 (통합)', num: '999' }
      ],
      embassy: {
        name: '주홍콩 대한민국 총영사관',
        tel: '+852-2529-4141',
        urgent: '+852-9731-0092',
        note: '근무시간 외 사건·사고 긴급전화'
      },
      theftSpots: ['몽콕·침사추이·템플스트리트', '코즈웨이베이·센트럴 인파', '전자제품 상가'],
      theftTricks: [
        '인파 속 소매치기와 가방 지퍼 열기가 있습니다. 시장·상가에서 가방을 앞으로 두세요.',
        '전자제품 상가에서 중고·복제품을 정품처럼 파는 사례가 있어 정식 판매점과 영수증을 확인하세요.',
        '길에서 명품·복제폰을 권하는 사람이나 가짜 공연 티켓을 조심하세요.'
      ],
      safetyTips: [
        '옥토퍼스 카드와 현금·카드를 나눠 소지하고, 큰 현금은 호텔 금고에 둡니다.',
        '여권 사본을 휴대폰에 저장해 두고, 분실 시 999와 총영사관에 연락합니다.',
        '지하철·버스에서 가방 지퍼를 잠그고 졸지 마세요.'
      ],
      medical: {
        pharmacy: '약국(藥房·Pharmacy)에서 약사 상담 후 일반의약품을 살 수 있습니다.',
        er: '응급 상황은 999로 신고하고 공립·사립 병원 응급실(A&E)을 이용합니다. 외국인은 진료비를 먼저 결제할 수 있습니다.',
        tips: [
          '응급실 접수 시 여권과 여행자보험 정보를 보여 주고 영수증·진단서를 요청하세요.',
          '비응급 진료는 사립 클리닉·약국이 빠르고 저렴할 수 있습니다.'
        ]
      }
    },
    {
      id: 'vietnam', name: '베트남', region: '동남아시아', defaultLang: 'vi', theft: 'high',
      emergency: [
        { label: '경찰', num: '113' },
        { label: '구급', num: '115' },
        { label: '소방', num: '114' }
      ],
      embassy: {
        name: '주베트남 대한민국 대사관 (하노이)',
        tel: '+84-24-3771-0404',
        urgent: '+84-90-402-6126',
        note: '주호치민 총영사관 +84-28-3822-5757 · 주다낭 총영사관 +84-23-6356-6100'
      },
      theftSpots: ['호치민 1군·부이비엔 거리', '하노이 호안끼엠·구시가지', '다낭 해변 도로·야시장'],
      theftTricks: [
        '오토바이를 탄 채 휴대폰·가방·목걸이를 낚아채는 날치기가 가장 흔합니다. 길가에서 휴대폰을 들고 지도를 보지 마세요.',
        '택시·뚝뚝 바가지와 가짜 미터기 조작이 있어 Grab(그랩)이나 메이저 택시(마이린·비나선)를 쓰세요.',
        '노점·시장에서 잔돈을 세지 않고 건네면 적게 주거나 지폐를 바꿔치기하는 사례가 있습니다.'
      ],
      safetyTips: [
        '가방은 몸 앞으로 메거나 오토바이 통행 반대쪽 어깨에 겁니다.',
        '여권 원본보다 사본·사진을 들고 다니고, 원본은 호텔 금고에 보관하세요.',
        '수돗물은 마시지 말고 생수·얼음 위생을 확인하세요. 수상·렌터카 업소에 여권을 담보로 맡기지 마세요.'
      ],
      medical: {
        pharmacy: '약국(Hiệu thuốc·Nhà thuốc)이 많고 약사가 상담해 주지만 처방전이 필요한 약도 있습니다.',
        er: '호치민 FV병원·Vinmec, 하노이 Vinmec·Family Medical, 다낭 Family Medical 같은 국제병원 응급실을 이용하고 115로 구급차를 요청합니다.',
        tips: [
          '국제병원은 카드 결제가 되지만 현금·보험 확인이 필요할 수 있습니다.',
          '영문 진단서·세부 영수증을 요청하고, 식중독·뎅기열 예방(모기 기피제)에 신경 쓰세요.'
        ]
      }
    },
    {
      id: 'thailand', name: '태국', region: '동남아시아', defaultLang: 'th', theft: 'high',
      emergency: [
        { label: '경찰', num: '191' },
        { label: '관광경찰 (영어)', num: '1155' },
        { label: '구급 (의료 응급)', num: '1669' },
        { label: '소방', num: '199' }
      ],
      embassy: {
        name: '주태국 대한민국 대사관 (방콕)',
        tel: '+66-2-481-6000',
        urgent: '+66-81-914-5803',
        note: '근무시간 외 사건·사고 긴급전화'
      },
      theftSpots: ['방콕 카오산로드·왓포·짜뚜짝 주말시장', '방콕 수쿰빗·야오와랏', '푸켓 방라로드·파통 해변, 치앙마이 나이트 바자'],
      theftTricks: [
        '인파 속에서 가방 지퍼를 열거나 “옷에 얼룩이 묻었다”며 닦아 주는 척하며 지갑을 노리는 수법이 있습니다.',
        '툭툭·택시가 미터를 안 켜고 바가지를 씌우거나, “왕궁은 오늘 문 닫았다”며 가짜 투어로 유도하는 사기가 있습니다.',
        '유흥가에서 무분별하게 술·샴페인을 주문하면 과도한 계산서(청구서 바가지)가 나올 수 있습니다.'
      ],
      safetyTips: [
        '여권은 호텔 금고에 두고, 렌터카·호텔에 여권 원본을 담보로 맡기지 마세요.',
        '공항 택시는 공식 승차대에서 번호표를 받아 타고, 시내에서는 Grab·미터 택시를 이용하세요.',
        '대마(카나비스)는 합법이지만 한국인은 해외에서 사용해도 국내법으로 처벌받을 수 있으니 접촉하지 마세요.',
        '사원에서는 승려·불상에 함부로 닿거나 머리·발을 높이 올리지 마세요.'
      ],
      medical: {
        pharmacy: '약국(Pharmacy)이 많고 상비약을 쉽게 살 수 있습니다. 약사에게 증상·복용 중인 약을 말하세요.',
        er: '방콕 사뮤티벳·분룽랏, 푸켓 방콕병원 같은 국제병원 응급실을 이용하고 1669로 구급차를 요청합니다.',
        tips: [
          '식중독·뎅기열에 주의하고, 수돗물 대신 생수를 드세요.',
          '영수증·진단서(영문)와 처방전을 받아 두면 여행자보험 청구가 수월합니다.'
        ]
      }
    },
    {
      id: 'philippines', name: '필리핀', region: '동남아시아', defaultLang: 'en', theft: 'high',
      emergency: [
        { label: '경찰·구급·소방 (통합)', num: '911' }
      ],
      embassy: {
        name: '주필리핀 대한민국 대사관 (마닐라)',
        tel: '+63-2-8856-9210',
        urgent: '+63-917-817-5703',
        note: '근무시간 외 사건·사고 긴급전화'
      },
      theftSpots: ['마닐라 퀴아포·에르미타·말라테', '세부·보홀 관광지', '공항·터미널 택시 승차장'],
      theftTricks: [
        '공항·터미널의 악덕 택시(미터 거부·바가지)와 “호텔까지 데려다준다”며 추가 요금을 요구하는 기사가 있습니다. Grab을 쓰세요.',
        '인파 속 가방·휴대폰 소매치기, ATM에서 “도와주겠다”며 카드·비밀번호를 요구하는 사기가 있습니다.',
        '렌터카·투어 선금만 받고 잠적하는 사기도 있으니 공식 업체를 이용하세요.'
      ],
      safetyTips: [
        '심야에는 혼자 걷지 말고, 모르는 사람이 권하는 투어·환전소를 따라가지 마세요.',
        '지갑·휴대폰은 앞주머니에, 가방은 몸 앞으로 맵니다.',
        '외곽 지역·밤 시간대는 차량 이동을 권장하고, 여권 사본과 대사관 번호를 따로 저장하세요.'
      ],
      medical: {
        pharmacy: 'Watsons·Mercury Drug 같은 약국에서 일반의약품을 살 수 있고 약사 상담을 받을 수 있습니다.',
        er: '마닐라 Makati Medical Center·St. Luke’s, 세부 Chong Hua 같은 병원 응급실을 이용하고 911로 구급차를 요청합니다.',
        tips: [
          '병원에 따라 보증금·선결제를 요구할 수 있어 카드와 현금을 함께 준비하세요.',
          '영수증·진단서(영문)를 받고, 여행자보험사에 먼저 연락해 결제 방법을 확인하면 좋습니다.'
        ]
      }
    },
    {
      id: 'singapore', name: '싱가포르', region: '동남아시아', defaultLang: 'en', theft: 'low',
      emergency: [
        { label: '경찰', num: '999' },
        { label: '구급·소방', num: '995' }
      ],
      embassy: {
        name: '주싱가포르 대한민국 대사관',
        tel: '+65-6256-1188',
        urgent: '+65-9654-3528',
        note: '근무시간 외 사건·사고 긴급전화'
      },
      theftSpots: ['창이공항·호커센터', '오차드로드·센토사 인파', 'MRT 혼잡 시간대'],
      theftTricks: [
        '도난은 드문 편이지만 호커센터·관광지에서 휴대폰·가방을 테이블에 두고 자리를 뜨면 잃어버릴 수 있습니다.',
        '껌 반입·무단투기·전자담배(베이프) 등 벌금이 큰 규정을 모르고 걸리면 큰 벌금이 나옵니다.'
      ],
      safetyTips: [
        'MRT에서 음식물 반입·취식은 금지이고, 흡연 구역을 지키세요.',
        '여권·지갑은 호텔 금고에 두어도 될 만큼 치안이 좋지만, 인파 속 소매치기 주의는 필요합니다.',
        '분실물은 가까운 경찰서나 MRT 고객센터에 문의하세요.'
      ],
      medical: {
        pharmacy: 'Guardian·Unity·Watsons 같은 약국에서 약사 상담 후 약을 삽니다. 처방이 필요한 약은 구분됩니다.',
        er: '응급 상황은 995로 구급차를 요청하고 Singapore General Hospital·Tan Tock Seng Hospital 등 응급실(A&E)을 이용합니다.',
        tips: [
          '응급실은 비응급 환자에게 높은 수수료를 받을 수 있어 가벼운 증상은 클리닉·약국을 먼저 이용하세요.',
          '영수증·진단서·처방전을 받아 두세요.'
        ]
      }
    },
    {
      id: 'indonesia', name: '인도네시아', region: '동남아시아', defaultLang: 'en', theft: 'mid',
      emergency: [
        { label: '경찰', num: '110' },
        { label: '구급', num: '118·119' },
        { label: '소방', num: '113' }
      ],
      embassy: {
        name: '주인도네시아 대한민국 대사관 (자카르타)',
        tel: '+62-21-2967-2555',
        urgent: '+62-811-852-446',
        note: '주발리 분관 +62-361-958-8040'
      },
      theftSpots: ['발리 쿠타·스미냑·꾸따 해변', '자카르타 블록M·따나방', '관광지 환전소·시장'],
      theftTricks: [
        '발리에서 오토바이를 탄 채 가방·휴대폰을 낚아채는 날치기와, 길거리 환전소의 수수료·잔돈 속이기가 흔합니다.',
        '스쿠터 렌터카 사고·바가지와 국제운전면허(IDP) 없는 운전 단속에 주의하세요.',
        '해변에서는 가방을 두고 물놀이하지 말고, 이안류·지진·화산 정보를 확인하세요.'
      ],
      safetyTips: [
        '환전은 공식 환전소(BMC·Central Kuta 등)를 이용하고 잔돈을 자리에서 세세요.',
        '스쿠터를 탈 때는 헬멧을 쓰고, 가방은 오토바이 통행 반대쪽으로 맵니다.',
        '여권·큰 현금은 호텔 금고에 두고, 발리 관광세 등 입국 비용을 확인하세요.'
      ],
      medical: {
        pharmacy: 'Apotek·Guardian·Watsons 약국에서 일반의약품을 살 수 있습니다.',
        er: '발리 BIMC·Siloam 병원, 자카르타 국제병원 응급실을 이용하고 118·119로 구급차를 요청합니다.',
        tips: [
          '수돗물은 마시지 말고 생수를 드세요. 설사·뎅기열에 주의하세요.',
          '병원에 따라 선결제가 필요하니 여행자보험 긴급지원 번호를 미리 저장하세요.'
        ]
      }
    },
    {
      id: 'usa', name: '미국', region: '미주', defaultLang: 'en', theft: 'high',
      emergency: [
        { label: '경찰·구급·화재 (통합)', num: '911' }
      ],
      embassy: {
        name: '주미국 대한민국 대사관 (워싱턴 D.C.)',
        tel: '+1-202-939-5600',
        urgent: '+1-202-641-8761',
        note: '지역별 총영사관 연락처는 0404.go.kr에서 확인'
      },
      theftSpots: ['뉴욕 지하철·타임스퀘어·페실베이니아역', 'LA 할리우드·다운타운', '샌프란시스코 마켓스트리트·차량 털이'],
      theftTricks: [
        '지하철 문이 닫히기 직전 휴대폰·가방을 낚아채고 뛰어내리는 수법과, “지갑 떨어뜨렸어요”라며 시선을 돌리는 팀 소매치기가 있습니다.',
        '관광지에서 기념품·CD·사진을 건네거나 “무료 티켓·설문”을 빙자한 사기가 있습니다.',
        '차 안에 가방·전자기기를 보이게 두면 유리창을 깨는 차량 털이(break-in)가 잦습니다.'
      ],
      safetyTips: [
        '지하철·번화가에서 휴대폰은 손에 들지 말고 가방 앞주머니·지퍼에 넣으세요.',
        '밤 시간대 외곽 지역·역 주변은 되도록 우버·택시 등 차량을 이용하세요.',
        '여권 사본·카드 분실 신고 번호를 휴대폰과 종이에 따로 저장하세요.',
        '계산서에는 판매세와 팁이 따로 붙으니 금액을 확인하세요.'
      ],
      medical: {
        pharmacy: 'CVS·Walgreens 같은 약국에서 약사 상담을 받을 수 있고, 처방전이 필요한 약과 일반의약품이 구분됩니다.',
        er: '가벼운 증상은 Urgent Care를, 생명이 위중한 응급 상황은 911과 Emergency Room(응급실)을 이용하세요. 응급실 진료비가 매우 큽니다.',
        tips: [
          '병원 접수 시 여행자보험 정보를 보여 주고, 보험사에 먼저 전화해 결제·보증금 안내를 받으세요.',
          '영문 진단서·의무기록(Medical Records)·세부 영수증을 요청하세요.'
        ]
      }
    },
    {
      id: 'france', name: '프랑스', region: '유럽', defaultLang: 'en', theft: 'high',
      emergency: [
        { label: '경찰', num: '17' },
        { label: '구급 (SAMU)', num: '15' },
        { label: '소방', num: '18' },
        { label: '유럽 공통 응급', num: '112' }
      ],
      embassy: {
        name: '주프랑스 대한민국 대사관 (파리)',
        tel: '+33-1-4753-0101',
        urgent: '+33-6-8028-5396',
        note: '근무시간 외 사건·사고 긴급전화(24시간)'
      },
      theftSpots: ['파리 샤틀레·생쉴피스·몽마르트르', '에펠탑·루브르 주변', '지하철 1·4·14호선, RER B(공항 노선)'],
      theftTricks: [
        '서명·설문을 부탁하며 종이로 시선을 가린 사이 가방·휴대폰을 가져가거나, 친구인 척 다가와 포옹하며 소매치기를 합니다.',
        '지하철 문이 닫히기 직전 휴대폰·가방을 낚아채거나, 공항 RER 열차 안에서 가방을 여는 수법이 있습니다.',
        '에펠탑·몽마르트르에서 팔찌를 끼워 주거나 카드 게임으로 유인하는 사기가 있습니다.'
      ],
      safetyTips: [
        '가방은 몸 앞쪽에, 지퍼는 잠그고 휴대폰은 손에 들고 걷지 않습니다.',
        '지하철 문 근처에서 휴대폰을 보지 말고, 가방을 의자 옆에 두지 마세요.',
        '여권 원본은 호텔 금고에 두고 사본만 챙기며, 시위·집회가 열리는 광장은 우회하세요.'
      ],
      medical: {
        pharmacy: '약국(Pharmacie, 초록 십자)에서 약사 상담을 받고, 야간·공휴일에는 당번 약국(Pharmacie de garde)을 확인하세요.',
        er: '응급 상황은 15(SAMU) 또는 112에 신고해 구급차를 요청하고 응급실(Urgences)을 이용합니다. 야간·휴일 방문 진료는 SOS Médecins를 이용할 수 있습니다.',
        tips: [
          '영어가 통하는 약국도 많지만 증상 카드를 보여 주면 정확합니다.',
          '영수증·처방전·진단서를 받아 두세요.'
        ]
      }
    },
    {
      id: 'italy', name: '이탈리아', region: '유럽', defaultLang: 'en', theft: 'high',
      emergency: [
        { label: '통합 응급 (경찰·구급·소방)', num: '112' },
        { label: '경찰 (Polizia)', num: '113' },
        { label: '구급 (Ambulanza)', num: '118' }
      ],
      embassy: {
        name: '주이탈리아 대한민국 대사관 (로마)',
        tel: '+39-06-802461',
        urgent: '+39-335-185-0499',
        note: '근무시간 외 사건·사고 긴급전화'
      },
      theftSpots: ['로마 테르미니역·콜로세움·트레비 분수', '로마 64번·40번 버스, 메트로 A·B선', '밀라노 두오모·중앙역, 나폴리 관광지'],
      theftTricks: [
        '오토바이로 지나가며 가방끈을 자르거나, “아기를 안은 사람들”이 에워싸며 시선을 돌리는 사이 가방을 엽니다.',
        '트레비 분수·콜로세움에서 “무료 기념품·입장권”을 건네며 지갑을 노립니다.',
        '버스 계단에서 손바닥으로 휴대폰을 쳐서 떨어뜨린 뒤 줍는 척 가져가는 수법이 있습니다.'
      ],
      safetyTips: [
        '가방은 몸 앞으로, 크로스백은 가슴 앞쪽으로 조입니다.',
        '메트로·버스에서는 문이 열리고 닫히는 순간을 특히 조심하세요.',
        '현금·카드·여권을 한 가방에 모아 두지 말고 나눠 소지합니다.',
        '관광지에서 사진·서명을 부탁하는 사람을 경계하세요.'
      ],
      medical: {
        pharmacy: '약국(Farmacia, 초록 십자)에서 약사 상담을 받고, 야간·휴일에는 당번 약국(Farmacia di turno) 안내문을 확인하세요.',
        er: '응급 상황은 118(구급)로 구급차를 요청하고 병원 응급실(Pronto Soccorso)을 이용합니다. 야간·휴일 가벼운 진료는 Guardia Medica를 이용할 수 있습니다.',
        tips: [
          '응급실은 우선순위에 따라 대기 시간이 길 수 있습니다.',
          '영수증·진단서·처방전을 받아 두세요.'
        ]
      }
    },
    {
      id: 'spain', name: '스페인', region: '유럽', defaultLang: 'en', theft: 'high',
      emergency: [
        { label: '통합 응급 (경찰·구급·소방)', num: '112' },
        { label: '국가경찰', num: '091' },
        { label: '지방경찰', num: '092' }
      ],
      embassy: {
        name: '주스페인 대한민국 대사관 (마드리드)',
        tel: '+34-91-353-2000',
        urgent: '+34-648-924-695',
        note: '근무시간 외 사건·사고 긴급전화'
      },
      theftSpots: ['바르셀로나 람블라스·고딕지구·사그라다파밀리아', '마드리드 솔광장·그란비아', '바르셀로나·마드리드 메트로'],
      theftTricks: [
        '람블라스 대로에서 가방끈을 자르거나, 거리 공연·설문으로 시선을 끌고 팀으로 가방을 여는 수법이 있습니다.',
        '지하철 문이 닫히기 직전 가방·휴대폰을 낚아채거나, “도와주겠다”며 지갑·카드를 꺼내게 합니다.',
        '카드 맞히기 노상 도박·가짜 경찰 신분증으로 지갑 검사를 요구하는 수법을 조심하세요.'
      ],
      safetyTips: [
        '람블라스·솔 광장 같은 혼잡 지역에서는 가방을 앞으로 두고 휴대폰을 손에 들지 마세요.',
        '지하철 문 근처·출입구에서는 가방을 몸 앞에 두고 내리세요.',
        '가짜 경찰은 신분증·배지를 보여 달라고 요청하고 현장에서 돈을 건네지 마세요.'
      ],
      medical: {
        pharmacy: '약국(Farmacia, 초록 십자)에서 야간 당번 약국(Farmacia de guardia) 안내를 확인하세요.',
        er: '응급 상황은 112로 신고해 구급차를 요청하고 병원 응급실(Urgencias)을 이용합니다.',
        tips: [
          '영수증·진단서·처방전을 받아 두세요.',
          '여권 분실 시 112 또는 091에 신고하고 신고서 사본을 받으세요.'
        ]
      }
    },
    {
      id: 'germany', name: '독일', region: '유럽', defaultLang: 'en', theft: 'mid',
      emergency: [
        { label: '경찰', num: '110' },
        { label: '구급·화재', num: '112' }
      ],
      embassy: {
        name: '주독일 대한민국 대사관 (베를린)',
        tel: '+49-30-260-650',
        urgent: '+49-173-407-6943',
        note: '근무시간 외 사건·사고 긴급전화'
      },
      theftSpots: ['베를린 알렉산더플라츠·중앙역·노이쾰른', '뮌헨 중앙역·마리엔플라츠', '프랑크푸르트 중앙역'],
      theftTricks: [
        '역·광장에서 가방을 의자 옆에 두거나 잠시 떼어 놓으면 소매치기를 당합니다.',
        '인파 속 가방 지퍼 열기, 자전거·전동킥보드 절도, “짐을 실어 주겠다”며 차에 실어주는 척 훔치는 수법이 있습니다.',
        '야간 클럽·역 주변에서 팀 소매치기와 바가지가 있을 수 있습니다.'
      ],
      safetyTips: [
        '중앙역·광장에서는 가방을 몸 앞으로 두고, 짐을 잠시도 떼어 놓지 마세요.',
        '자전거·렌터카 차량 안에 짐을 보이게 두지 마세요.',
        '야간 기차·지하철에서는 사람이 있는 칸 중앙에 앉으세요.'
      ],
      medical: {
        pharmacy: '약국(Apotheke, 빨간 A)에서 약사 상담을 받고, 야간·휴일 당번 약국(Notdienst)은 116117이나 약국 앱에서 확인하세요.',
        er: '응급 상황은 112로 구급차를 요청하고 병원 응급실(Notaufnahme)을 이용합니다.',
        tips: [
          '현금만 받는 약국·병원이 있어 유로 현금을 조금 준비하세요.',
          '영수증·진단서·처방전을 받아 두세요.'
        ]
      }
    },
    {
      id: 'uk', name: '영국', region: '유럽', defaultLang: 'en', theft: 'high',
      emergency: [
        { label: '경찰·구급·소방', num: '999' },
        { label: '유럽 공통 응급 (휴대폰)', num: '112' },
        { label: 'NHS 비응급 의료 상담', num: '111' }
      ],
      embassy: {
        name: '주영국 대한민국 대사관 (런던)',
        tel: '+44-20-7227-5500',
        urgent: '+44-78-7650-6895',
        note: '근무시간 외 사건·사고 긴급전화'
      },
      theftSpots: ['런던 옥스퍼드스트리트·웨스트민스터·빅벤', '캠든타운·코벤트가든·지하철(Tube)', '에든버러 로열마일'],
      theftTricks: [
        '자전거·모터사이클을 탄 채 휴대폰을 낚아채는 ‘폰 스내칭’이 많습니다.',
        '인파 속 가방 지퍼 열기와 “지갑 떨어뜨렸어요”라며 주의를 돌리는 수법이 있습니다.',
        '가짜 공연 티켓·노점 바가지·설문을 빙자한 카드 사기를 조심하세요.'
      ],
      safetyTips: [
        '휴대폰을 손에 들고 걷거나 지하철 문 근처에서 이어폰을 끼고 보지 마세요.',
        '가방은 몸 앞으로, 지퍼가 있는 가방을 쓰세요.',
        '길거리에서 휴대폰·지갑을 꺼내 길을 묻지 말고 매장 안에서 확인하세요.',
        '999는 정말 급할 때만 쓰고, 비응급 의료 상담은 111을 이용하세요.'
      ],
      medical: {
        pharmacy: '약국(Pharmacy, Boots·Lloyds)에서 약사 상담을 받을 수 있습니다.',
        er: '응급 상황은 999로 신고해 A&E(응급실)를 이용하고, 비응급 증상은 NHS 111의 안내를 받으세요.',
        tips: [
          'NHS 111은 24시간 전화 상담을 제공합니다.',
          '영수증·진단서를 받아 두고 여행자보험 청구에 사용하세요.'
        ]
      }
    },
    {
      id: 'australia', name: '호주', region: '오세아니아', defaultLang: 'en', theft: 'low',
      emergency: [
        { label: '경찰·구급·소방 (통합)', num: '000' },
        { label: '휴대폰 응급 (000 연결)', num: '112' },
        { label: '비긴급 경찰 지원', num: '131-444' },
        { label: '통역 서비스', num: '131-450' }
      ],
      embassy: {
        name: '주호주 대한민국 대사관 (캔버라)',
        tel: '+61-2-6270-4100',
        urgent: '+61-408-815-922',
        note: '주시드니 총영사관 +61-2-9210-0200 · 긴급 +61-403-546-058'
      },
      theftSpots: ['시드니 서큘러키·조지스트리트·본다이', '멜버른 CBD·퀸빅마켓', '해변·카페 야외 테이블'],
      theftTricks: [
        '카페 테이블·해변에 가방·휴대폰을 두고 자리를 뜨면 도난당할 수 있습니다.',
        '차량 안에 가방·전자기기를 보이게 두면 유리창 파손 절도가 있습니다.'
      ],
      safetyTips: [
        '해변·카페에서 귀중품을 맡기지 말고 가방 지퍼를 잠그세요.',
        '자외선이 강하니 자외선 차단제와 모자를 챙기고, 통역이 필요하면 131-450을 이용하세요.',
        '육포·견과류·씨앗 등 식품·동식물 검역이 엄격하니 입국 시 신고하세요.'
      ],
      medical: {
        pharmacy: 'Pharmacy·Chemist Warehouse 같은 약국에서 약사 상담을 받을 수 있습니다.',
        er: '응급 상황은 000으로 신고해 병원 응급실을 이용하고, 비응급 의료 상담은 Healthdirect 1800 022 222(24시간)를 이용하세요.',
        tips: [
          '병원·의원에 따라 외국인 선결제를 요구할 수 있습니다.',
          '영수증·진단서를 받아 두세요.'
        ]
      }
    }
  ];

  /* --------------------------------------------------------------- 증상별 5개국어 문구 */
  var SYMPTOM_PHRASES = [
    {
      id: 'fever', ko: '열이 나고 몸살 기운이 있어요.',
      en: { text: 'I have a fever and body aches.', pron: '아이 해브 어 피버 앤드 바디 에익스' },
      ja: { text: '熱があって、体がだるいです。', pron: '네츠가 앗테, 카라다가 다루이데스' },
      zh: { text: '我发烧了，浑身酸痛。', pron: '워 파사오 러, 훈션 쏸통' },
      vi: { text: 'Tôi bị sốt và đau nhức khắp người.', pron: '토이 비 쏫 바 다우 느억 캅 응어이' },
      th: { text: 'ฉันมีไข้และปวดเมื่อยตามตัวครับ/ค่ะ', pron: '찬 미 카이 래 빠욧 므어이 땀 뚜아 크랍/카' }
    },
    {
      id: 'stomach', ko: '배가 아프고 설사를 해요.',
      en: { text: 'I have a stomachache and diarrhea.', pron: '아이 해브 어 스터머케이크 앤드 다이어리아' },
      ja: { text: 'お腹が痛くて、下痢をしています。', pron: '오나카가 이타쿠테, 게리오 시테이마스' },
      zh: { text: '我肚子疼，还拉肚子。', pron: '워 뚜즈 텅, 하이 라 뚜즈' },
      vi: { text: 'Tôi bị đau bụng và tiêu chảy.', pron: '토이 비 다우 붕 바 띠에우 째이' },
      th: { text: 'ฉันปวดท้องและท้องเสียครับ/ค่ะ', pron: '찬 뿌앗 통 래 통 시아 크랍/카' }
    },
    {
      id: 'nausea', ko: '속이 메스껍고 토할 것 같아요.',
      en: { text: 'I feel nauseous and I think I might vomit.', pron: '아이 필 노셔스 앤드 아이 씽크 아이 마이트 보밋' },
      ja: { text: '吐き気がして、吐きそうです。', pron: '하키케가 시테, 하키소오데스' },
      zh: { text: '我恶心想吐。', pron: '워 어씬 샹 토우' },
      vi: { text: 'Tôi thấy buồn nôn và muốn nôn.', pron: '토이 타이 부온 논 바 무온 논' },
      th: { text: 'ฉันคลื่นไส้และอยากอาเจียนครับ/ค่ะ', pron: '찬 크른싸이 래 야-악 아찌언 크랍/카' }
    },
    {
      id: 'headache', ko: '머리가 심하게 아프고 어지러워요.',
      en: { text: 'I have a bad headache and I feel dizzy.', pron: '아이 해브 어 배드 헤데이크 앤드 아이 필 디지' },
      ja: { text: '頭がひどく痛くて、めまいがします。', pron: '아타마가 히도쿠 이타쿠테, 메마이가 시마스' },
      zh: { text: '我头痛得厉害，还头晕。', pron: '워 토우통 더 리하이, 하이 토우윈' },
      vi: { text: 'Tôi bị đau đầu dữ dội và chóng mặt.', pron: '토이 비 다우 더우 즈 조이 바 쫑 맛' },
      th: { text: 'ฉันปวดหัวมากและเวียนศีรษะครับ/ค่ะ', pron: '찬 뿌앗 후아 막 래 위언 씨싸 크랍/카' }
    },
    {
      id: 'cut', ko: '여기 상처가 났어요. 피가 나요.',
      en: { text: "I have a cut here. It's bleeding.", pron: '아이 해브 어 컷 히어. 잇츠 블리딩' },
      ja: { text: 'ここにけがをしました。出血しています。', pron: '코코니 케가오 시마시타. 슛케츠 시테이마스' },
      zh: { text: '我这里受伤了，在流血。', pron: '워 쩌리 셔우샹 러, 짜이 리우시에' },
      vi: { text: 'Tôi bị thương ở đây. Đang chảy máu.', pron: '토이 비 트엉 어 더이. 당 째이 마우' },
      th: { text: 'ฉันบาดเจ็บตรงนี้ มีเลือดออกครับ/ค่ะ', pron: '찬 바찝 뜽니 미 르앗억 크랍/카' }
    },
    {
      id: 'allergy', ko: '약에 알레르기가 있어요. 이 약을 먹어도 되나요?',
      en: { text: 'I have a drug allergy. Can I take this medicine?', pron: '아이 해브 어 드러그 앨러지. 캔 아이 테이크 디스 메디신' },
      ja: { text: '薬のアレルギーがあります。この薬を飲んでも大丈夫ですか。', pron: '쿠스리노 아레루기이 가 아리마스. 코노 쿠스리오 논데모 다이죠오부데스카' },
      zh: { text: '我对药物过敏。可以吃这个药吗？', pron: '워 뛔이 야오우 궈민. 커이이 츠 쩌거 야오 마' },
      vi: { text: 'Tôi bị dị ứng thuốc. Tôi uống thuốc này được không?', pron: '토이 비 지 응 톸. 토이 우옹 톸 나이 드억 컴' },
      th: { text: 'ฉันแพ้ยา ทานยานี้ได้ไหมครับ/ค่ะ', pron: '찬 패어 야 타안 야니 다이 마이 크랍/카' }
    },
    {
      id: 'otc', ko: '처방전 없이 살 수 있는 약이 있나요?',
      en: { text: 'Do you have medicine I can buy without a prescription?', pron: '두 유 해브 메디신 아이 캔 바이 위드아웃 어 프리스크립션' },
      ja: { text: '処方箋なしで買える薬はありますか。', pron: '쇼호오센 나시데 카에루 쿠스리와 아리마스카' },
      zh: { text: '有不用处方就能买的药吗？', pron: '요우 부용 추팡 지우 넝 마이 더 야오 마' },
      vi: { text: 'Có thuốc nào mua không cần đơn bác sĩ không?', pron: '꼬 톸 나오 무아 콩 껀 던 박 씨 콩' },
      th: { text: 'มียาที่ซื้อได้โดยไม่ต้องมีใบสั่งแพทย์ไหมครับ/ค่ะ', pron: '미 야 티 쓰어 다이 도이 마이 똥 미 바이 쌍 팻타이 마이 크랍/카' }
    },
    {
      id: 'er', ko: '가장 가까운 응급실이 어디예요?',
      en: { text: 'Where is the nearest emergency room?', pron: '웨어 이즈 더 니어리스트 이머전시 룸' },
      ja: { text: '一番近い救急外来はどこですか。', pron: '이치반 치카이 큐우큐우가이와 도코데스카' },
      zh: { text: '最近的急诊室在哪里？', pron: '쮀이진 더 지전스 짜이 나리' },
      vi: { text: 'Phòng cấp cứu gần nhất ở đâu?', pron: '퐁 껍 끼우 건 녓 어 더우' },
      th: { text: 'ห้องฉุกเฉินที่ใกล้ที่สุดอยู่ที่ไหนครับ/ค่ะ', pron: '홍 축첸 티 끌라이 티쑤 유티나이 크랍/카' }
    },
    {
      id: 'ambulance', ko: '구급차를 불러 주세요.',
      en: { text: 'Please call an ambulance.', pron: '플리즈 콜 언 앰뷸런스' },
      ja: { text: '救急車を呼んでください。', pron: '큐우큐우샤오 욘데 쿠다사이' },
      zh: { text: '请叫救护车。', pron: '칭 지아오 지우후쳐' },
      vi: { text: 'Làm ơn gọi xe cứu thương.', pron: '람 언 고이 세 끼우 트엉' },
      th: { text: 'ช่วยเรียกรถพยาบาลด้วยครับ/ค่ะ', pron: '추어이 리억 롯 파야반 두어이 크랍/카' }
    },
    {
      id: 'interpreter', ko: '한국어 통역을 부탁할 수 있나요?',
      en: { text: 'Could I have a Korean interpreter, please?', pron: '쿠드 아이 해브 어 코리언 인터프리터 플리즈' },
      ja: { text: '韓国語の通訳をお願いできますか。', pron: '칸코쿠고노 츠우야쿠오 오네가이 데키마스카' },
      zh: { text: '可以帮我找韩语翻译吗？', pron: '커이 방워 자오 한위 판이 마' },
      vi: { text: 'Tôi có thể nhờ phiên dịch tiếng Hàn không?', pron: '토이 꼬 테 너 피엔 딕 띠엥 한 콩' },
      th: { text: 'ขอล่ามภาษาเกาหลีได้ไหมครับ/ค่ะ', pron: '커 라암 파사 까오리 다이 마이 크랍/카' }
    },
    {
      id: 'insurance', ko: '여행자보험 청구용 영수증과 진단서가 필요해요.',
      en: { text: 'I need a receipt and a medical certificate for my travel insurance claim.', pron: '아이 니드 어 리시트 앤드 어 메디컬 서티피킷 포 마이 트래블 인슈어런스 클레임' },
      ja: { text: '海外旅行保険の請求用に、領収書と診断書が必要です。', pron: '카이가이 료코오 호켄노 세이큐우요오니, 료오슈우쇼토 신단쇼가 히츠요오데스' },
      zh: { text: '我需要收据和诊断证明来申请旅游保险。', pron: '워 슈야오 셔우쥐 한 전단정밍 라이 션칭 뤼유 바오시엔' },
      vi: { text: 'Tôi cần hóa đơn và giấy chẩn đoán để làm hồ sơ bảo hiểm du lịch.', pron: '토이 껀 화 더언 바 저이 쩐 도안 더 람 호 써 바오 히엠 주 릭' },
      th: { text: 'ฉันต้องใช้ใบเสร็จและใบรับรองแพทย์เพื่อเคลมประกันการเดินทางครับ/ค่ะ', pron: '찬 똥 차이 바이 셋 래 바이 랍 롱 팻 페어 클레임 쁘라깐 깐 떠언탕 크랍/카' }
    },
    {
      id: 'cost', ko: '진료비는 얼마예요?',
      en: { text: 'How much is the medical bill?', pron: '하우 머치 이즈 더 메디컬 빌' },
      ja: { text: '診療代はいくらですか。', pron: '신료오다이와 이쿠라데스카' },
      zh: { text: '诊疗费多少钱？', pron: '전랴오페이 뚜어사오 촨' },
      vi: { text: 'Chi phí khám bệnh là bao nhiêu?', pron: '찌 피 캄 벤 라 바오 니에우' },
      th: { text: 'ค่ารักษาเท่าไหร่ครับ/ค่ะ', pron: '카 락싸 타오라이 크랍/카' }
    }
  ];

  var INSURANCE_CHECKLIST = [
    { id: 'cert', label: '진단서(영문) 또는 의무기록 사본', note: '병원에서 영문 발급을 요청하고, 보험사 양식이 있으면 미리 보여 주세요.' },
    { id: 'receipt', label: '진료비 영수증·세부 내역서(원본)', note: '진료 항목과 금액이 적힌 세부 내역서까지 받아 두세요.' },
    { id: 'rx', label: '처방전·약국 영수증', note: '약값 청구와 복용 약 확인에 필요합니다.' },
    { id: 'pay', label: '카드 결제 전표·현금 인출 영수증', note: '본인 부담금 증빙으로 보관하세요.' },
    { id: 'police', label: '경찰 신고서(분실·도난·강도 사고 사본)', note: '소매치기·강도 피해라면 현지 경찰 신고서가 기본 서류입니다.' },
    { id: 'pir', label: '수하물 이상 보고서(PIR)·항공사 지연 확인서', note: '수하물 지연·파손이나 항공 지연이 원인이면 함께 첨부하세요.' },
    { id: 'id', label: '여권 사본·탑승권·항공권 예약 확인서', note: '본인 확인과 일정 증빙에 사용합니다.' },
    { id: 'photo', label: '현장 사진(상처·피해 물품·상황)', note: '촬영 시각이 남는 휴대폰 사진이 도움이 됩니다.' },
    { id: 'claim', label: '보험사 사고 접수·청구서(보험사 양식)', note: '사고 접수 번호와 담당자 안내를 메모하세요.' },
    { id: 'deadline', label: '청구 기한 확인(보험사마다 다름, 보통 30일 이내)', note: '귀국 후 바로 청구하고 접수 기한을 약관에서 확인하세요.' }
  ];

  /* ------------------------------------------------------------- 도우미 */
  function countryById(id) {
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].id === id) return COUNTRIES[i];
    return null;
  }

  function langById(id) {
    for (var i = 0; i < LANGUAGES.length; i++) if (LANGUAGES[i].id === id) return LANGUAGES[i];
    return null;
  }

  function phraseById(id) {
    for (var i = 0; i < SYMPTOM_PHRASES.length; i++) if (SYMPTOM_PHRASES[i].id === id) return SYMPTOM_PHRASES[i];
    return null;
  }

  function evalCountry(countryId, langId) {
    var country = countryById(countryId) || COUNTRIES[0];
    var lang = langById(langId) || langById(country.defaultLang) || LANGUAGES[0];
    var level = THEFT_LEVELS[country.theft] || THEFT_LEVELS.mid;
    return { ok: true, country: country, lang: lang, theft: level };
  }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function telHref(num) {
    return String(num || '').replace(/[^0-9+]/g, '');
  }

  function summaryText(input) {
    var opts = input || {};
    var r = typeof opts.country === 'object' && opts.country ? { ok: true, country: opts.country, lang: langById(opts.langId) || langById(opts.country.defaultLang) || LANGUAGES[0] }
      : evalCountry(opts.countryId, opts.langId);
    var c = r.country;
    var lang = r.lang;
    var level = THEFT_LEVELS[c.theft] || THEFT_LEVELS.mid;
    var lines = [];
    lines.push('[에어픽 해외 안전·의료 대처 가이드] ' + c.name + ' (' + c.region + ')');
    lines.push('· 긴급 전화: ' + c.emergency.map(function (e) { return e.label.replace(/\s*\(.*\)/, '') + ' ' + e.num; }).join(' / '));
    lines.push('· ' + c.embassy.name + ' 대표 ' + c.embassy.tel + (c.embassy.urgent ? ' · 긴급 ' + c.embassy.urgent : ''));
    lines.push('· 외교부 영사안전콜센터 ' + CONSULAR.display + ' (24시간)');
    lines.push('· 소매치기 위험 ' + level.label + ' — ' + c.theftSpots.slice(0, 3).join(', '));
    for (var i = 0; i < c.safetyTips.length && i < 3; i++) lines.push('  - ' + c.safetyTips[i]);
    lines.push('· 증상 표현 (' + lang.label + '): ' + SYMPTOM_PHRASES[0].ko + ' → ' + SYMPTOM_PHRASES[0][lang.id].text + ' [' + SYMPTOM_PHRASES[0][lang.id].pron + ']');
    lines.push('  ' + SYMPTOM_PHRASES[7].ko + ' → ' + SYMPTOM_PHRASES[7][lang.id].text + ' [' + SYMPTOM_PHRASES[7][lang.id].pron + ']');
    lines.push('· 보험 청구 서류: ' + INSURANCE_CHECKLIST.map(function (it) { return it.label; }).join(' / '));
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html#safety-medical-guide');
    return lines.join('\n');
  }

  function emergencyHTML(c) {
    var html = '<ul class="sm__tels">';
    for (var i = 0; i < c.emergency.length; i++) {
      var e = c.emergency[i];
      html += '<li class="sm__tel"><span class="sm__tel-label">' + esc(e.label) + '</span>' +
        '<a class="sm__tel-btn" href="tel:' + esc(telHref(e.num)) + '">' + esc(e.num) + '</a></li>';
    }
    html += '</ul>';
    return html;
  }

  function resultHTML(result) {
    var r = result || evalCountry();
    var c = r.country;
    var lang = r.lang;
    var level = r.theft || THEFT_LEVELS[c.theft] || THEFT_LEVELS.mid;
    var html = '';

    html += '<div class="sm__top">' +
      '<span class="sm__country">' + esc(c.name) + ' · ' + esc(c.region) + '</span>' +
      '<p class="sm__headline">' + esc(c.name) + ' 여행 — 긴급 전화, 대사관, 소매치기·응급 대처</p>' +
      '<p class="sm__desc">현지 긴급 번호는 원탭으로 전화 연결되고, 대사관 근무시간 외에는 영사안전콜센터(24시간)를 이용하세요.</p>' +
      '</div>';

    /* 1. 긴급 전화 */
    html += '<h3 class="sm__sub">1. 현지 긴급 전화</h3>' + emergencyHTML(c);

    /* 2. 대사관·영사콜센터 */
    html += '<h3 class="sm__sub">2. 한국 대사관·영사관 · 영사안전콜센터</h3>';
    html += '<div class="sm__embassy">' +
      '<p class="sm__emb-name">' + esc(c.embassy.name) + '</p>' +
      '<div class="sm__emb-tels">' +
        '<a class="sm__tel-btn" href="tel:' + esc(telHref(c.embassy.tel)) + '">대표 ' + esc(c.embassy.tel) + '</a>' +
        (c.embassy.urgent ? '<a class="sm__tel-btn sm__tel-btn--urgent" href="tel:' + esc(telHref(c.embassy.urgent)) + '">긴급 ' + esc(c.embassy.urgent) + '</a>' : '') +
      '</div>' +
      '<p class="sm__muted">' + esc(c.embassy.note || '') + '</p>' +
      '</div>';
    html += '<div class="sm__consular">' +
      '<div class="sm__consular-text"><strong>' + esc(CONSULAR.label) + '</strong><span>' + esc(CONSULAR.note) + '</span></div>' +
      '<a class="sm__tel-btn sm__tel-btn--urgent" href="tel:' + esc(telHref(CONSULAR.tel)) + '">' + esc(CONSULAR.display) + ' 전화 걸기</a>' +
      '</div>';

    /* 3. 소매치기 */
    html += '<h3 class="sm__sub">3. 소매치기·날치기 — 위험도 ' + esc(level.label) + '</h3>';
    html += '<p class="sm__flag sm__flag--' + esc(c.theft) + '">' + esc(level.note) + '</p>';
    html += '<p class="sm__label">빈발 지역</p><div class="chips sm__spots">' +
      c.theftSpots.map(function (s) { return '<span class="chip sm__spot">' + esc(s) + '</span>'; }).join('') + '</div>';
    html += '<p class="sm__label">자주 쓰는 수법</p><ul class="sm__list sm__list--tricks">' +
      c.theftTricks.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
    html += '<p class="sm__label">예방 팁</p><ul class="sm__list sm__list--tips">' +
      c.safetyTips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';

    /* 4. 약국·응급실 */
    html += '<h3 class="sm__sub">4. 약국·응급실 이용 요령</h3>';
    html += '<ul class="sm__list sm__list--medical">' +
      '<li><strong>약국</strong> ' + esc(c.medical.pharmacy) + '</li>' +
      '<li><strong>응급실</strong> ' + esc(c.medical.er) + '</li>' +
      c.medical.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';

    /* 5. 5개국어 증상 표현 */
    html += '<h3 class="sm__sub">5. 약국·응급실 필수 표현 — ' + esc(lang.label) + ' (' + esc(lang.native) + ')</h3>';
    html += '<div class="sm__phrases">';
    for (var i = 0; i < SYMPTOM_PHRASES.length; i++) {
      var p = SYMPTOM_PHRASES[i];
      var t = p[lang.id] || { text: '', pron: '' };
      html += '<div class="sm__phrase">' +
        '<p class="sm__ph-ko">' + esc(p.ko) + '</p>' +
        '<p class="sm__ph-text" lang="' + (lang.id === 'zh' ? 'zh-CN' : lang.id) + '">' + esc(t.text) + '</p>' +
        '<p class="sm__ph-pron">[한글 발음] ' + esc(t.pron) + '</p>' +
        '</div>';
    }
    html += '</div>';
    html += '<p class="sm__muted">언어 탭에서 영어·일본어·중국어·베트남어·태국어를 바꿀 수 있습니다. 원어를 화면에 크게 보여 주거나 따라 읽어 주세요.</p>';

    /* 6. 보험 청구 서류 */
    html += '<h3 class="sm__sub">6. 여행자보험 청구 서류 체크리스트</h3><ul class="sm__checklist">';
    for (var j = 0; j < INSURANCE_CHECKLIST.length; j++) {
      var it = INSURANCE_CHECKLIST[j];
      html += '<li><span class="sm__ck-box" aria-hidden="true">□</span><span class="sm__ck-body"><strong>' + esc(it.label) + '</strong><em>' + esc(it.note) + '</em></span></li>';
    }
    html += '</ul>';

    html += '<p class="sm__foot">기준일 ' + esc(UPDATED) + ' · 외교부 해외안전여행(0404.go.kr) 재외공관·현지 연락처와 각 국가 긴급번호를 바탕으로 정리한 참고 자료입니다. 전화번호·약국 운영시간은 바뀔 수 있어 현장 안내를 우선하세요. 응급 상황은 먼저 현지 응급 번호로 신고하세요.</p>';
    return html;
  }

  /* ------------------------------------------------------------- 화면 연결 */
  var state = { countryId: 'japan', langId: 'ja' };

  function el(id) { return document.getElementById(id); }
  function currentResult() { return evalCountry(state.countryId, state.langId); }
  function setStatus(message) {
    var box = el('sm-copy-status');
    if (box) box.textContent = message || '';
  }

  function renderLangs() {
    var box = el('sm-langs');
    if (!box) return;
    box.innerHTML = LANGUAGES.map(function (l) {
      var on = state.langId === l.id;
      return '<button type="button" class="chip chip--filter' + (on ? ' is-active' : '') + '" role="radio" aria-checked="' +
        (on ? 'true' : 'false') + '" data-sm-lang="' + esc(l.id) + '">' + esc(l.label) + '</button>';
    }).join('');
  }

  function update() {
    var r = currentResult();
    var box = el('sm-result');
    if (box) box.innerHTML = resultHTML(r);
    renderLangs();
    var hint = el('sm-lang-hint');
    if (hint) hint.textContent = r.country.name + '에서 기본으로 보여 주는 언어는 ' + (langById(r.country.defaultLang) || r.lang).label + '입니다. 다른 언어로 바꿔 보여 줄 수 있습니다.';
    var sel = el('sm-country');
    if (sel && sel.value !== r.country.id) sel.value = r.country.id;
  }

  function copySummary() {
    var text = summaryText({ countryId: state.countryId, langId: state.langId });
    function done(ok) {
      setStatus(ok ? '안전·의료 가이드를 복사했습니다. 카톡·메모에 붙여넣어 보세요.' : '복사가 막혔습니다. 화면을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }

  function shareSummary() {
    var text = summaryText({ countryId: state.countryId, langId: state.langId });
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 가이드를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 화면을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 해외 안전·의료 대처 가이드', text: text }, done);
    } else {
      copySummary();
    }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('sm-form')) return;

    var sel = el('sm-country');
    if (sel) {
      var start = countryById(sel.value) ? sel.value : state.countryId;
      state.countryId = start;
      var c0 = countryById(start);
      state.langId = c0.defaultLang;
      sel.value = start;
      sel.addEventListener('change', function () {
        state.countryId = sel.value;
        var c = countryById(state.countryId) || COUNTRIES[0];
        state.langId = c.defaultLang;
        setStatus('');
        update();
      });
    }

    var langs = el('sm-langs');
    if (langs) {
      langs.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== langs && !(t.getAttribute && t.getAttribute('data-sm-lang'))) t = t.parentNode;
        if (!t || t === langs || !t.getAttribute) return;
        var v = t.getAttribute('data-sm-lang');
        if (!v) return;
        state.langId = v;
        setStatus('');
        update();
      });
    }

    var form = el('sm-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('sm-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('sm-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);

    update();
  }

  var api = {
    UPDATED: UPDATED,
    CONSULAR: CONSULAR,
    LANGUAGES: LANGUAGES,
    COUNTRIES: COUNTRIES,
    SYMPTOM_PHRASES: SYMPTOM_PHRASES,
    INSURANCE_CHECKLIST: INSURANCE_CHECKLIST,
    THEFT_LEVELS: THEFT_LEVELS,
    countryById: countryById,
    langById: langById,
    phraseById: phraseById,
    evaluate: evalCountry,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.SafetyMedicalGuide = api;
  g.SafetyMedicalGuideUI = {
    init: init, render: update, state: state, currentResult: currentResult,
    copySummary: copySummary, shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
