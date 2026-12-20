/* =========================================================================
   에어픽(AirPick) · 해외 렌터카·국제운전면허·국가별 운전 규칙 체크기
   -------------------------------------------------------------------------
   · 여행 국가 13곳(일본·미국·괌/사이판·프랑스·이탈리아·스페인·독일·영국·
     호주·뉴질랜드·캐나다·태국·대만), 운전자 나이(만 21세 미만 / 21~24세 /
     25세 이상), 운전 경력을 고르면
     통행 방향, 필요한 서류(IDP 포함), 국가별 도로 규칙·톨게이트·ZTL·주차,
     보험(CDW·면책금 제로·책임보험) 체크리스트를 보여 줍니다.
   · 기준일 2026-12-20.
       - 한국도로교통공단 국제운전면허증 안내(제네바 협약 1949, 수수료 9,000원,
         유효기간 1년, 2026-09 확인)
       - 외교부·주타이베이 대표부(대만 IDP 상호인정 2022-02-17, 30일 규칙)
       - 각국 정부·교통 당국(일본 경시청·JAF, 미국 주 교통국, 프랑스·이탈리아·
         스페인·독일·영국 정부, 호주 주 교통국, NZTA, 캐나다 주 정부, 태국
         관광청, 대만 교통부 공로국)의 2026년 12월 공개 안내
   · 나이·운전경력 조건은 렌터카 업체 정책이라 예약 전에 다시 확인해야 합니다.
   · (tests/rental-idp-check.test.js 에서 검증)
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';

  var AGE_OPTIONS = [
    { id: 'under21', label: '만 21세 미만', years: 20, short: '만 21세 미만' },
    { id: 'young', label: '만 21~24세', years: 22, short: '만 21~24세' },
    { id: 'adult', label: '만 25세 이상', years: 30, short: '만 25세 이상' }
  ];

  var EXP_OPTIONS = [
    { id: 'under1', label: '1년 미만', years: 0.5, short: '운전 경력 1년 미만' },
    { id: 'mid', label: '1~3년', years: 2, short: '운전 경력 1~3년' },
    { id: 'over', label: '3년 이상', years: 5, short: '운전 경력 3년 이상' }
  ];

  var IDP_LABELS = {
    required: '필수',
    recommended: '권장',
    not_required: '불필요',
    conditional: '조건부',
    optional: '권장'
  };

  var COMMON_RULES_NOTE = '통행 방향과 신호·양보 규칙이 한국과 다릅니다. 렌터카를 받으면 출발 전에 좌우 방향지시등·와이퍼 레버 위치와 주행 차로를 먼저 확인하세요.';

  var COUNTRIES = [
    {
      id: 'jp', label: '일본', side: 'left',
      minAge: 18, youngAge: 25, expMin: 1,
      youngFee: '법정 운전 나이는 만 18세 — 일부 업체는 만 21세 이상만 빌려줍니다',
      idpStatus: 'required',
      idpName: '국제운전면허증 (제네바 협약 1949)',
      idpNote: '제네바 협약(1949) 책자형 IDP만 인정 — 카드형·스마트폰 IDP 불인정. 입국일부터 1년·발급일부터 1년 이내.',
      stay: '입국일부터 최대 1년 (IDP 발급일부터 1년 이내)',
      rules: [
        '좌측 통행·우측 핸들 — 주차장에서 도로로 나갈 때 반대 차로로 들어가기 쉬우니 특히 주의',
        '‘止まれ(토마레)’ 표지·철길 건널목에서는 완전히 정지한 뒤 좌우 확인',
        '횡단보도 보행자 우선 — 우회전·좌회전 때 보행자와 자전거 확인',
        '운전 중 휴대폰·스마트폰 사용 금지, 뒷좌석까지 안전벨트 착용',
        '음주운전은 엄격 처벌 — 동승자도 처벌 대상',
        '주황색 실선은 차선 변경·추월 금지'
      ],
      toll: '고속도로 대부분 유료 — 렌터카 회사 ETC 카드를 빌려 통과하고 반납 때 정산합니다. ETC 전용 차선은 20km/h 이하로 진입하세요.',
      ztl: '별도 저배출구역(ZTL)은 없습니다. 도심 주차금지·주정차금지 구역 단속이 엄격하니 지정 주차장(코인파킹)만 이용하세요.',
      parking: '도로변 주차 금지 — 위반 시 1만엔~. 관광지·숙소의 유료 주차장을 미리 확인하고, 렌터카 내비게이션의 주차장 검색을 활용하세요.',
      extraDocs: [],
      zeroNote: '면책금 제로(免責補償) + NOC(영업손실) 보험을 따로 파는 경우가 많습니다 — 둘 다 가입 여부를 확인하세요.',
      liabNote: '대인·대물 보험 포함이 기본이지만 보상 한도가 상품마다 다릅니다 — 대인·대물 한도를 확인하세요.',
      cautions: [
        '자동 출입국 게이트를 쓰면 입국 스탬프가 없으니 입국심사 사무소에서 스탬프를 받아 두세요(IDP 유효기간 확인용).',
        '눈이 오는 지역은 스노타이어·체인 필수 — 예약 시 옵션과 취소 규정을 확인하세요.',
        ' 좁은 골목·자전거·보행자가 많아 첫날은 속도를 줄이고 익숙해진 뒤 이동하세요.'
      ]
    },
    {
      id: 'us', label: '미국 본토', side: 'right',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '약 US$25~35/일 (업체별)',
      idpStatus: 'recommended',
      idpName: '국제운전면허증 (제네바 협약 1949)',
      idpNote: '주마다 인정 범위가 달라 한국 면허만으로 되는 주와 IDP를 요구하는 주가 있습니다. 렌터카 업체도 요구하는 곳이 있어 IDP를 함께 챙기세요.',
      stay: '주별로 다름 — 대부분 방문 기간',
      rules: [
        '사거리 정지표지(4-Way Stop)는 먼저 도착한 차부터 정지 후 진행',
        '적신호 우회전은 완전히 멈춘 뒤 가능 — ‘No Turn on Red’ 표지가 있으면 금지',
        '스쿨버스가 STOP 팔을 펴면 반대편 차로도 정지',
        '보행자·횡단보도 우선, 안전벨트는 전원 착용',
        '음주운전 기준 0.08% — 주마다 속도·교통법이 조금씩 다릅니다'
      ],
      toll: '유료도로는 대부분 무인 전자결제(E-ZPass·SunPass·PlatePass 등)입니다. 렌터카 통행료 패키지에 가입하거나 번호판 후불 청구 방식을 확인하세요. 미납 시 렌터카 업체 수수료가 붙습니다.',
      ztl: 'ZTL(제한구역)은 없지만 뉴욕 맨해튼 혼잡통행료, LA·마이애미 유료 차로(Express Lane) 등 도시별 별도 요금이 있습니다.',
      parking: '소화전 앞·Tow-away 구역·청소 시간대 주차는 즉시 견인됩니다. 미터기·주차 앱(ParkMobile 등)으로 결제하고 표지를 확인하세요.',
      extraDocs: [],
      zeroNote: '렌터카 카운터 판매 — 하루 $15~30 상당. 한국 신용카드에 해외 렌터카 CDW가 무료로 포함된 경우도 있으니 카드사 앱에서 확인하세요.',
      liabNote: '렌터카 기본 책임보험 한도가 낮은 경우가 많아 추가 책임보험(LIS·SL)을 권장합니다.',
      cautions: [
        '주유소에서 한국 카드가 승인되지 않으면 매장 안에서 먼저 결제하고 주유하세요. 반납 시 가득 채우는 것이 원칙입니다.',
        '보험 처리 대비 차량 인수 때 흠집을 사진·영상으로 남기고, 사고 시 경찰 신고서를 받으세요.',
        '주마다 IDP 요구와 음주·속도 규정이 다르니 방문하는 주의 교통국 안내를 확인하세요.'
      ]
    },
    {
      id: 'gu', label: '괌·사이판', side: 'right',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '업체별(허츠 등 25세 미만 추가요금)',
      idpStatus: 'not_required',
      idpName: '국제운전면허증 (선택)',
      idpNote: '괌·사이판은 한국 면허증 실물로 입국일부터 30일까지 운전할 수 있습니다(허츠·내셔널·롯데렌터카 안내). 다만 업체·보험 처리에 대비해 IDP를 함께 챙기는 것이 안전합니다.',
      stay: '입국일부터 30일 (30일 초과 시 현지 면허 필요)',
      rules: [
        '우측 통행·좌측 핸들 — 한국과 방향이 같습니다',
        '일반 도로 제한속도 35mph(약 56km/h), 학교 앞 15mph',
        '4-Way Stop은 먼저 도착한 차부터, 안전벨트는 전원 착용',
        '4세 미만 카시트, 4~11세·키 145cm 미만 부스터 사용',
        '사이판은 가로등 없는 도로·비포장도로가 많아 야간 운전을 피하세요'
      ],
      toll: '유료도로가 없습니다.',
      ztl: '저배출구역(ZTL)이 없습니다.',
      parking: '호텔·관광지 주차장을 이용하세요. 해변·공공주차장은 주차 가능 시간·구역 표지를 확인하세요.',
      extraDocs: [],
      zeroNote: 'ZDS·ZDC 이름으로 판매 — 하파다이 기준 하루 $12(기본 차량). 허츠 25세 미만은 추가요금과 함께 보험 가입을 권장합니다.',
      liabNote: '허츠 괌·사이판은 대인·대물 2만 5천 달러 한도(LIS 별도) — 부족하면 상향을 고려하세요. 하파다이 기본 CDW는 차 대 차 사고만 보상하는 등 업체별 조건이 다릅니다.',
      cautions: [
        '모바일 면허·사진·임시 면허 불가 — 플라스틱 운전면허증 실물을 챙기세요.',
        '사이판 내셔널은 만 18세 이상이지만 하파다이·허츠는 만 21세 이상입니다.',
        '기본 CDW가 있어도 사물 충돌·경찰 신고서 없는 사고는 제외되는 상품이 있습니다.'
      ]
    },
    {
      id: 'fr', label: '프랑스', side: 'right',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '약 €40/일·최대 €400 (Sixt 기준) — 업체별',
      idpStatus: 'required',
      idpName: '국제운전면허증 (제네바 1949 / 비엔나 1968)',
      idpNote: '비EU 면허는 IDP 또는 프랑스 공증 번역이 함께 있어야 유효합니다. 없으면 €135 벌금과 렌터카 인수 거부 위험이 있습니다.',
      stay: '방문 기간(거주 시작 시 1년 내 교환)',
      rules: [
        '우측 통행 — ‘오른쪽 우선(priorité à droite)’ 무표지 교차로에서는 우측 차에 양보',
        '회전교차로에서는 이미 들어가 회전 중인 차량에 양보',
        '적신호 우회전 금지, 신호가 있어도 보행자·자전거 우선',
        '음주 0.05%(초보 0.02%), 안전삼각대·형광조끼 차내 비치',
        '산악 지역은 겨울 스노타이어·체인 규정(11~3월) 확인'
      ],
      toll: '고속도로(autoroute) 대부분이 유료(일부 터널·교량 포함) — 진입 시 티켓을 받아 하차 시 카드·현금으로 결제하고, 티켓은 분실하지 마세요.',
      ztl: '저배출구역(ZFE)은 Crit’Air 스티커 등급에 따라 제한합니다(파리·리옹·그르노블·스트라스부르·마르세유 등). 렌터카에 스티커가 부착돼 있는지 인수 때 확인하세요 — 없으면 €68 벌금.',
      parking: '지하주차장·노상 유료 주차가 기본입니다. 파리는 노상 주차가 비싸고 견인이 잦으니 지하주차장을 예약·검색하세요.',
      extraDocs: [
        { id: 'critair', label: 'Crit’Air 저배출 스티커(렌터카 부착 확인)', status: 'conditional', note: 'ZFE 진입 시 필요 — 공식 사이트 certificat-air.gouv.fr에서만 발급. 렌터카에 부착됐는지 인수 시 확인.' }
      ],
      zeroNote: 'Rachat de franchise — 하루 €15~25 상당. 유리·타이어 포함 여부를 확인하세요.',
      liabNote: '법정 최소 책임보험 포함 — 추가 보장은 선택입니다.',
      cautions: [
        'Crit’Air 스티커·통행료·과태료를 사칭하는 문자 링크가 많습니다 — 공식 사이트(gouv.fr)인지 확인하세요.',
        '렌터카 업체는 법보다 엄격한 서류 조건을 두는 경우가 많아 IDP 원본이 없으면 차를 내주지 않습니다.',
        '파리 도심은 대중교통이 빠르고 저렴해 차는 도시 밖 이동에만 쓰는 편이 좋습니다.'
      ]
    },
    {
      id: 'it', label: '이탈리아', side: 'right',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '업체별 — 25세 미만 추가요금·차종 제한',
      idpStatus: 'required',
      idpName: '국제운전면허증 (제네바 1949 / 비엔나 1968)',
      idpNote: '비EU 면허는 IDP 또는 이탈리아 공증 번역(traduzione giurata)이 함께 있어야 합니다. 이탈리아는 제네바(1949)·비엔나(1968) IDP 모두 인정합니다. 없으면 €408~1,634 벌금.',
      stay: '최대 1년',
      rules: [
        '우측 통행 — 회전교차로 진입 시 회전 중 차량에 양보',
        'ZTL 진입은 카메라로 자동 단속 — 허가 없이 들어가면 €83~333 + 렌터카 수수료',
        '도심 외 지역은 주간에도 전조등 켜기',
        '음주 0.05%, 운전 중 핸즈프리만 허용',
        '안전삼각대·형광조끼 비치'
      ],
      toll: '고속도로(Autostrada)는 유료 — 진입 시 티켓을 받고 하차 시 카드·현금으로 결제합니다. ‘Telepass’ 전용 차로는 장비 없는 차량은 들어갈 수 없습니다.',
      ztl: 'ZTL(Zona a Traffico Limitato)은 로마·피렌체·밀라노 등 구도심 전체가 카메라로 단속됩니다. ‘VARCO ATTIVO’ 표시가 켜져 있으면 들어갈 수 없고, 호텔이 ZTL 안이면 호텔에 번호판 등록을 요청하세요.',
      parking: '흰 줄 무료 · 파란 줄 유료 · 노란 줄 지정(장애인·거주자)입니다. 노란 줄 주차는 견인·과태료 대상이니 피하세요.',
      extraDocs: [
        { id: 'ztl', label: 'ZTL 진입 허가·호텔 번호판 등록', status: 'conditional', note: '로마·피렌체 등 구도심 ZTL은 허가 없이 진입 금지 — 차량 번호판을 미리 알려 주차·진입을 등록.' }
      ],
      zeroNote: '업체별 — 면책금 제로를 들어도 타이어·유리·하부가 빠지는 상품이 많습니다.',
      liabNote: '법정 책임보험 포함 — 추가 보장은 선택입니다.',
      cautions: [
        'ZTL은 진입 순간 눈치 못 채 지나쳐도 몇 달 뒤 렌터카 업체를 통해 청구서가 옵니다.',
        '구도심 골목은 매우 좁고 주차 공간이 없어 외곽 주차장에 세우고 대중교통·도보를 섞는 편이 낫습니다.',
        '렌터카 업체에 따라 만 25세 미만은 소형차만, 일부는 만 21세 이상만 빌려줍니다.'
      ]
    },
    {
      id: 'es', label: '스페인', side: 'right',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '업체별 — 25세 미만(일부 23세)',
      idpStatus: 'required',
      idpName: '국제운전면허증 (제네바 협약 1949)',
      idpNote: '비EU 면허는 국제운전면허증(IDP)이 필수입니다 — 영문 운전면허증만으로는 부족합니다.',
      stay: '방문 기간(거주 시 교환)',
      rules: [
        '우측 통행 — 회전교차로에서는 회전 중 차량에 양보',
        '도심 제한속도 30km/h 구역이 많으니 표지 확인',
        '음주 0.05%(초보 0.02%)',
        '안전삼각대·형광조끼 비치, 고속도로 톨게이트 카드·현금 결제'
      ],
      toll: '일부 고속도로(AP-7 일부·AP-68 등)는 유료, 대부분의 고속도로는 무료입니다. 유료 구간은 진입 시 티켓을 받아 하차 시 결제합니다.',
      ztl: 'ZBE(저배출구역) — 마드리드 전역은 스티커 없는 A등급 차량 진입 금지, Distrito Centro·Plaza Elíptica는 B/C 차량도 공영주차장 진입 목적으로만 들어갑니다. 바르셀로나 ZBE Rondes는 평일 07:00~20:00 제한이며, 스페인 등록 렌터카는 DGT 스티커(0·ECO·C·B)를 확인하세요. 위반은 €100~200.',
      parking: '파란 줄(유료 시간제)·녹색 줄(거주자)·흰 줄(무료) 구분을 확인하세요. 마드리드는 SER 앱으로 노상 주차를 결제합니다.',
      extraDocs: [
        { id: 'zbe', label: 'ZBE(저배출구역) 스티커·등급 확인', status: 'conditional', note: '마드리드·바르셀로나 ZBE — 렌터카 앞유리의 DGT 환경 스티커 등급(0·ECO·C·B)을 인수 때 확인.' }
      ],
      zeroNote: '업체별 — 하루 €10~20 상당. 유리·타이어 포함 여부를 확인하세요.',
      liabNote: '법정 책임보험 포함 — 추가 보장은 선택입니다.',
      cautions: [
        '스페인 스티커가 없는 외국 등록 차량은 마드리드·바르셀로나 ZBE에 사전 등록이 필요합니다 — 스페인에서 빌린 차로 여행하세요.',
        '바르셀로나 순환도로(B-10·B-20) 자체는 ZBE 밖이라 도심 주차장으로만 진입하면 됩니다.',
        '일부 업체는 만 18~20세도 소형차를 빌려주지만 추가요금·차종 제한이 큽니다.'
      ]
    },
    {
      id: 'de', label: '독일', side: 'right',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '업체별 — 23~25세 미만',
      idpStatus: 'required',
      idpName: '국제운전면허증 (제네바 협약 1949)',
      idpNote: '독일어가 아닌 면허는 공인 번역 또는 IDP가 함께 있어야 합니다 — 한국 면허는 IDP(제네바 1949)나 독일어 공인 번역본을 지참하세요. 렌터카 업체도 요구하는 곳이 많습니다.',
      stay: '거주 시작 후 6개월까지 — 관광·단기 체류는 통상 체류 기간(최대 6개월~1년)',
      rules: [
        '우측 통행 — 아우토반 제한 없는 구간도 권장속도 130km/h, 공사구간 단속이 엄격',
        '회전교차로·무표지 교차로에서 우측 차 우선',
        '음주 0.05% — 21세 미만·면허 취득 2년 미만은 0.0%',
        '안전삼각대·형광조끼·구급함 비치 필수',
        '악천후(눈·얼음) 시 스노타이어 의무'
      ],
      toll: '승용차는 일반 고속도로 통행료가 없습니다 — 일부 민자 터널·교량만 유료입니다.',
      ztl: 'Umweltzone(환경구역)은 베를린·뮌헨·프랑크푸르트·쾰른·슈투트가르트 등 35곳에 있습니다. 초록색 Umweltplakette(환경 스티커)가 필요하며, 렌터카 대부분 부착돼 있지만 인수 때 앞유리를 확인하세요 — 없으면 €80~100 벌금.',
      parking: '파란 표지 구역은 주차 디스크(Parkdisk)를 두거나 앱으로 시간을 등록해야 합니다. 도심 주차비가 비싸고 견인이 잦습니다.',
      extraDocs: [
        { id: 'umwelt', label: '초록색 Umweltplakette(환경 스티커)', status: 'conditional', note: 'Umweltzone 진입 시 필요 — 렌터카 대부분 부착, 인수 때 앞유리에서 초록 스티커 확인.' }
      ],
      zeroNote: 'SB-Reduzierung — 하루 €10~20 상당. 유리·도난·타이어 포함 여부를 확인하세요.',
      liabNote: '법정 책임보험 포함 — 추가 보장은 선택입니다.',
      cautions: [
        '아우토반 공사구간(Stau) 후미 추돌이 잦습니다 — 차간거리를 충분히 두고 속도 제한을 지키세요.',
        '일부 업체는 만 18~20세에게 소형차를 빌려주지만 상위 차종은 만 23~25세 이상만 됩니다.',
        '겨울철에는 렌터카에 윈터타이어가 장착됐는지 예약·인수 때 확인하세요.'
      ]
    },
    {
      id: 'uk', label: '영국', side: 'left',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '약 £61/일(Hertz 기준) — 업체별, 25세 미만은 최저 면책 보험 판매 제한 있음',
      idpStatus: 'required',
      idpName: '국제운전면허증 (제네바 협약 1949)',
      idpNote: '법적으로는 본국 면허로 마지막 입국일부터 12개월까지 운전할 수 있지만, 영국 렌터카 업체(Enterprise·Sixt·Hertz 등) 다수가 비EU·비로마자 면허에 IDP를 요구합니다 — 지참하세요.',
      stay: '마지막 입국일부터 12개월',
      rules: [
        '좌측 통행·우측 핸들 — 회전교차로(roundabout)는 진입 전 오른쪽 차에 양보',
        '빨간불 우회전 없음 — 신호와 양보 표지(Give Way)를 따릅니다',
        '도심 30mph, 일반 60mph, 고속도로 70mph — 표지 기준',
        '음주 0.08%(스코틀랜드 0.05%), 안전벨트 전원',
        '런던 혼잡통행료·ULEZ·블랙월 터널 요금은 번호판 자동 부과 — 선납·당일 결제'
      ],
      toll: 'Dartford Crossing 편도 £3.50(06~22시), Blackwall·Silvertown 터널 £4.20, M6 Toll 등이 있습니다. 대부분 번호판 자동결제라 렌터카 업체가 선납·대납하는지 확인하세요.',
      ztl: '런던 ULEZ는 그레이터 런던 전역 24시간이며, 기준 미달 차량은 하루 £12.50입니다. 렌터카 대부분은 최신 차량이라 해당 없지만 번호판으로 꼭 확인하세요. 혼잡통행료(Congestion Charge)는 평일 07:00~18:00·주말·공휴일 12:00~18:00 하루 £18(3일 내 납부 £21)입니다.',
      parking: '런던 웨스트민스터 노상 주차는 시간당 £7~8 수준입니다. 노란선·빨간선은 정차 금지·견인 대상이라 주차장에 세우는 편이 안전합니다.',
      extraDocs: [
        { id: 'ulez', label: '혼잡통행료·ULEZ 결제 담당 확인', status: 'conditional', note: '런던 혼잡통행료 £18/일·ULEZ 기준 미달 차량 £12.50/일 — 번호판과 결제 담당(렌터카 업체 vs 본인)을 확인.' }
      ],
      zeroNote: '기본 면책금이 £1,600~3,000으로 높습니다 — Super CDW(면책금 제로)를 확인하세요. 25세 미만은 일부 업체가 최저 면책 보험을 팔지 않습니다.',
      liabNote: '법정 책임보험 포함 — 추가 보장은 선택입니다.',
      cautions: [
        '런던 시내 운전은 혼잡통행료·ULEZ·터널 요금이 겹쳐 비추천합니다 — 도시 밖으로 나갈 때만 차를 받으세요.',
        '요금 미납은 렌터카 업체를 거쳐 £180 벌금(14일 내 £90)에 업체 수수료가 붙습니다.',
        '영국 렌터카는 보통 만 25세 이상이 기본이고, 만 21~24세는 소형차·추가요금 조건입니다.'
      ]
    },
    {
      id: 'au', label: '호주', side: 'left',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: 'A$16.50~30/일 (21~24세)',
      idpStatus: 'required',
      idpName: '국제운전면허증 (제네바 협약 1949)',
      idpNote: '한국 면허는 영문 표기가 일부뿐이라 IDP 또는 공인 영문 번역본이 사실상 필수입니다. 렌터카 업체도 면허증 원본과 IDP를 함께 확인합니다.',
      stay: '주별로 다름 — NSW·VIC 6개월, WA·NT 3개월, QLD·SA 방문 기간',
      rules: [
        '좌측 통행·우측 핸들 — 회전교차로에서는 오른쪽에서 오는 차에 양보(시계 방향)',
        '멜버른 시내는 ‘HOOK TURN’ 표지가 있는 곳에서만 훅턴',
        '좌회전 시 맞은편 직진 차량·보행자 우선, 유턴은 허용 표지에서만',
        '스쿨존은 40km/h 내외 — 속도 카메라 단속이 엄격',
        '음주 0.05% — L·P·초보 면허는 0.00%'
      ],
      toll: '시드니·멜버른·브리즈번 유료도로는 모두 번호판 인식이고 현금 창구가 없습니다. 렌터카 톨 패스(하루 A$3~5)를 쓰거나 번호판 후불 청구서를 받습니다 — 반납 후에도 청구가 올 수 있습니다.',
      ztl: '대도시 저배출구역(ZTL)은 없습니다. 도심 Clearway·러시아워 정차 금지 구역만 주의하세요.',
      parking: 'Clearway·No Stopping 구역은 즉시 견인됩니다. 미터기·주차 앱으로 결제하고 해변 주차 규정을 확인하세요.',
      extraDocs: [
        { id: 'add-driver', label: '추가 운전자 계약서 등록', status: 'conditional', note: '두 사람이 번갈아 운전하면 반드시 추가 운전자로 등록 — 미등록 사고는 보험이 무효가 될 수 있습니다.' }
      ],
      zeroNote: '기본 면책금이 A$2,000~5,000으로 높습니다 — Zero Excess(면책금 제로)와 유리·타이어 포함 여부를 확인하세요.',
      liabNote: '법정 책임보험(CTP)은 사람 피해만 다룹니다 — 차량 손해·대물은 렌터카 보험 조건을 확인하세요.',
      cautions: [
        '도시 사이 거리가 멀어 하루 4시간 이하로 계획하고, 2시간마다 쉬며 기회 있을 때마다 주유하세요.',
        '캥거루 등 야생동물이 새벽·해질녘에 도로로 나옵니다 — 야간·황혼 운전을 피하세요.',
        '추가 운전자 등록과 톨 미납 수수료가 가장 흔한 추가 비용입니다.'
      ]
    },
    {
      id: 'nz', label: '뉴질랜드', side: 'left',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '업체별(허츠 21~24세 등 · 에이펙스는 없음)',
      idpStatus: 'required',
      idpName: '국제운전면허증 (제네바 협약 1949)',
      idpNote: '영어가 아닌 면허는 IDP 또는 NZTA 승인 영문 번역본을 원본 면허증과 함께 지참해야 합니다. IDP만으로는 운전할 수 없습니다.',
      stay: '최근 입국일부터 12개월 (2026-11-01부터 18개월 → 12개월)',
      rules: [
        '좌측 통행·우측 핸들 — 회전교차로는 오른쪽 차에 양보',
        '끝나는 도로가 만나는 무신호 T자 교차로: 끝나는 도로 차량이 양보',
        '빨간불 좌회전 금지, 노란 중심선 추월 금지',
        '편도 교량(one-lane bridge)은 양보 표지 우선 차량부터',
        '음주 0.05%(20세 미만 0.00%), 개방도로 100km/h·도심 50km/h'
      ],
      toll: '유료도로는 북섬 3곳뿐입니다(Northern Gateway, Tauranga Eastern Link, Takitimu Drive). 번호판 인식으로 이용 후 10일 내 온라인 납부하거나 렌터카 업체 선납 방식을 확인하세요. 남섬은 유료도로가 없습니다.',
      ztl: '저배출구역(ZTL)이 없습니다.',
      parking: '대도시는 유료 주차·시간 제한 주차가 많으니 주차 앱·표지를 확인하세요.',
      extraDocs: [],
      zeroNote: '기본 면책금이 NZ$2,000~5,000으로 높습니다 — Zero Excess와 유리·타이어·겨울 산악도로 제외 조건을 확인하세요.',
      liabNote: '법정 책임보험이 없어 렌터카 업체 보험·추가 보장 조건을 꼼꼼히 확인하세요.',
      cautions: [
        '산악·비포장도로·편도 교량이 많아 지도 예상 시간보다 30~50% 더 잡으세요.',
        '겨울 남섬 산악도로는 체인·스노타이어 규정을 확인하세요.',
        '퀸스타운·오클랜드 외곽은 주유소 간격이 멀어 출발 전에 가득 채우세요.'
      ]
    },
    {
      id: 'ca', label: '캐나다', side: 'right',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '업체별 — 25세 미만 영 드라이버 추가요금',
      idpStatus: 'recommended',
      idpName: '국제운전면허증 (제네바 협약 1949)',
      idpNote: '영문 병기 운전면허증이 있으면 주정부 기준으로는 인정되지만, 한글 면허만 있거나 렌터카·경찰 확인에 대비하려면 IDP를 함께 챙기세요. IDP는 한국에서 출국 전에만 발급됩니다.',
      stay: '주별로 다름 — 온타리오 3개월, BC·퀘벡 6개월, 앨버타 1년',
      rules: [
        '우측 통행 — 적신호 우회전은 정지 후 가능(몬트리올섬 등 금지 구역·표지 확인)',
        '4-Way Stop은 먼저 도착한 차부터, 퀘벡 STOP 표지는 ‘ARRÊT’',
        '음주 0.08% — BC주는 0.05% 이상 경고·면허 정지',
        '겨울 타이어: 퀘벡 12/1~3/15 의무(위반 C$200~300), BC 산악도로 10/1~4/30 윈터타이어·체인',
        '속도·거리는 km/h·리터 — 한국과 단위가 같습니다'
      ],
      toll: '토론토 근교 407 ETR은 번호판을 촬영해 차량 소유주에게 청구하고 렌터카 업체가 수수료를 붙여 다시 청구합니다. 내비게이션의 ‘유료도로 회피’를 켜 두거나 업체 톨 패스를 확인하세요. 앨버타·BC는 거의 없습니다.',
      ztl: '저배출구역(ZTL)이 없습니다. 겨울철 제설차량 통행 시간대 주차 금지(견인)와 겨울 타이어 규정을 주의하세요.',
      parking: '도심은 주차 앱·미터기 결제이며, 겨울철 제설 시간대 주차는 견인됩니다.',
      extraDocs: [],
      zeroNote: '기본 면책금 C$1,000~3,000 — 면책금 제로와 유리·타이어·겨울 타이어 손상 제외 여부를 확인하세요.',
      liabNote: '주별 법정 최소 책임보험 포함 — 한도를 확인하세요.',
      cautions: [
        '퀘벡에서 렌터카를 빌리면 12/1~3/15 윈터타이어가 의무이니 인수 시 눈꽃 마크 타이어인지 확인하세요.',
        '겨울 산악도로는 블랙아이스·폭설로 통제될 수 있어 일정에 여유를 두세요.',
        '캐나다 렌터카는 한국어 예약 특가가 많지만 한국 여권·면허 조건이 붙는 경우가 있습니다.'
      ]
    },
    {
      id: 'th', label: '태국', side: 'left',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '업체별 — 18~20세는 별도 추가요금 업체 있음',
      idpStatus: 'required',
      idpName: '국제운전면허증 (제네바 협약 1949)',
      idpNote: '한국 면허증 원본 + IDP가 함께 있어야 합니다 — 영문 운전면허증만으로는 불충분합니다. 없이 운전하면 ฿500~1,000 벌금과 사고 시 보험 거부 위험이 있습니다.',
      stay: '방문 기간(단기)',
      rules: [
        '좌측 통행·우측 핸들 — 오토바이·툭툭·썽태우가 갑자기 끼어들 수 있어 방어운전',
        '좌회전 시 맞은편 직진 차량 우선, 회전교차로 양보',
        '음주 0.05%, 운전 중 핸즈프리만 허용',
        '고속도로·유료도로 요금소에서 현금·카드 결제',
        '과속·주차 단속 카메라 과태료는 차량 소유주(렌터카 회사)에게 청구됩니다'
      ],
      toll: '방콕 고속도로(Expressway) 등 유료도로는 요금소에서 현금·카드로 결제하거나 자동결제 장치를 확인하세요.',
      ztl: '저배출구역(ZTL)이 없습니다. 다만 방콕 도심 혼잡통행료는 없고, 일부 도로 통행 제한은 표지를 따르세요.',
      parking: '노점·오토바이 때문에 갈 곳이 좁습니다 — 숙소에 주차장이 있는지 먼저 확인하고 주차 금지 구역 단속을 주의하세요.',
      extraDocs: [],
      zeroNote: 'SCDW 이름으로 판매 — 타이어·휠·유리·실내·열쇠·침수 제외 상품이 많습니다. 면책 항목을 계약서에서 확인하세요.',
      liabNote: '기본 책임보험 한도가 낮은 편 — 상향 옵션과 사고 시 보험사 연락처를 확인하세요.',
      cautions: [
        '2025-12-30부터 렌터카 계약이 태국 소비자보호위원회(OCPB) 규제 대상입니다 — 계약서에 보증금·면책금·위약금이 적혀 있는지 확인하고 사본을 보관하세요.',
        '우기에는 도로 침수가 잦고 침수 구간 운전은 보험 제외인 상품이 있습니다 — 물이 고인 길은 들어가지 마세요.',
        '사고 시 현장에서 현금 합의하지 말고 렌터카 회사에 먼저 연락하세요(관광경찰 1155).'
      ]
    },
    {
      id: 'tw', label: '대만', side: 'right',
      minAge: 21, youngAge: 25, expMin: 1,
      youngFee: '업체별 — 일부 업체 만 25세 이상 요구',
      idpStatus: 'required',
      idpName: '국제운전면허증 (한국 IDP 인정 — 2022 상호인정)',
      idpNote: '한국과 대만은 2022-02-17 국제운전면허증 상호인정 양해각서를 맺어 한국 IDP + 한국 면허증 원본 + 여권으로 입국 후 30일까지 바로 운전할 수 있습니다. “대만은 IDP 불인정·번역공증 필수”는 2022년 이전 정보이거나 대만 면허로 전환할 때의 이야기입니다.',
      stay: '입국 후 30일 이내 IDP 사용 — 30일 초과 시 공로감리기관에 사증 등록(NT$150, 최대 1년)',
      rules: [
        '우측 통행·좌측 핸들 — 한국과 방향이 같지만 스쿠터가 많아 사각지대 주의',
        '스쿠터 대상 이단계 좌회전(兩段式左轉) 표지 — 자동차 적용 여부 표지 확인',
        '음주 0.03% — 한국보다 엄격',
        '고속도로(국도 1·3·5호 등)는 게이트 없는 전자요금(eTag) — 렌터카 정산 방식 확인',
        '지우펀·화롄 산길은 급커브·비포장 구간, 태풍·지진 시 통제 확인'
      ],
      toll: '고속도로는 게이트 없이 eTag·번호판 인식으로 요금을 나중에 정산합니다 — 렌터카 업체가 대납하고 청구하는지 확인하세요.',
      ztl: '저배출구역(ZTL)이 없습니다.',
      parking: '타이베이 도심은 주차 타워·지하 유료 주차장을 이용하세요. 노상 주차는 요금·시간 제한 표지를 확인하세요.',
      extraDocs: [
        { id: 'tw30', label: '30일 초과 체류 시 국제면허 사증', status: 'conditional', note: '입국 후 30일이 지나 계속 운전하면 공로감리기관(公路監理機關)에서 사증 등록(NT$150, 최대 1년). 대만 면허로 전환하려면 한국 면허 중국어 번역인증(NT$128)+신체검사가 따로 필요합니다.' }
      ],
      zeroNote: '업체별 — 면책금 제로와 유리·타이어 포함 여부를 확인하세요.',
      liabNote: '법정 책임보험 포함 — 한도를 확인하세요.',
      cautions: [
        '오토바이(스쿠터)는 한국 운전면허에 오토바이 면허가 있어야 IDP로 운전할 수 있습니다 — 자동차 면허만으로는 스쿠터 대여·운전 불가.',
        '많은 업체가 만 21~25세 이상·면허 취득 1년 이상을 요구합니다 — 예약 전에 나이·경력 조건을 확인하세요.',
        '30일이 지난 뒤 사증 없이 운전하면 무면허 운전으로 보험 처리가 거부될 수 있습니다.'
      ]
    }
  ];

  var AGE_LABELS = { under21: '만 21세 미만', young: '만 21~24세', adult: '만 25세 이상' };

  /* ------------------------------------------------------------- 유틸 */
  function countryById(id) {
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].id === id) return COUNTRIES[i];
    return COUNTRIES[0];
  }

  function ageById(id) {
    for (var i = 0; i < AGE_OPTIONS.length; i++) if (AGE_OPTIONS[i].id === id) return AGE_OPTIONS[i];
    return AGE_OPTIONS[2];
  }

  function expById(id) {
    for (var i = 0; i < EXP_OPTIONS.length; i++) if (EXP_OPTIONS[i].id === id) return EXP_OPTIONS[i];
    return EXP_OPTIONS[2];
  }

  function sideLabel(country) {
    return country.side === 'left' ? '좌측 통행 (운전석 오른쪽)' : '우측 통행 (운전석 왼쪽)';
  }

  function idpLabel(status) {
    return IDP_LABELS[status] || status;
  }

  /* --------------------------------------------------------- 필요 서류 */
  function buildDocs(country) {
    var docs = [
      {
        id: 'license',
        label: '한국 운전면허증 원본',
        status: 'required',
        note: '플라스틱 실물 카드만 인정 — 모바일 운전면허증·사진·사본은 불가합니다.'
      },
      {
        id: 'idp',
        label: country.idpName || '국제운전면허증 (제네바 협약 1949)',
        status: country.idpStatus,
        note: country.idpNote
      },
      {
        id: 'passport',
        label: '여권 원본',
        status: 'required',
        note: '영문 이름이 운전면허증·IDP와 한 글자라도 같아야 합니다.'
      },
      {
        id: 'card',
        label: '운전자 본인 명의 신용카드',
        status: 'required',
        note: '보증금 사전 승인용 — 체크카드·트래블카드·가족 명의 카드는 거절될 수 있습니다.'
      },
      {
        id: 'booking',
        label: '예약 확인서(바우처)',
        status: 'optional',
        note: '예약 사이트 앱·이메일에 있는 바우처를 준비하세요.'
      }
    ];
    var extras = country.extraDocs || [];
    for (var i = 0; i < extras.length; i++) docs.push(extras[i]);
    return docs;
  }

  /* --------------------------------------------------------- 보험 체크 */
  function buildInsurance(country) {
    return [
      {
        id: 'cdw',
        label: 'CDW/LDW(자차 손해 면책) 포함 여부',
        text: '기본 포함이라도 사고 시 자기부담금(면책금)이 남습니다 — 계약서의 면책금 금액을 확인하세요.'
      },
      {
        id: 'zero',
        label: '면책금 제로(Super CDW·Zero Excess) 가입',
        text: country.zeroNote
      },
      {
        id: 'liab',
        label: '책임보험(대인·대물) 한도 확인',
        text: country.liabNote
      },
      {
        id: 'exclude',
        label: '제외 항목 — 타이어·유리·하부·열쇠·휴차료',
        text: '면책금 제로를 들어도 타이어·휠·유리·실내·열쇠·견인·휴차료(영업손실)가 빠지는 상품이 많습니다.'
      },
      {
        id: 'driver',
        label: '추가 운전자 등록 · 사고 시 경찰 신고',
        text: '이름을 올리지 않은 사람이 운전하면 보험이 무효가 될 수 있고, 사고 시 경찰 신고와 렌터카 회사 연락이 필수입니다.'
      }
    ];
  }

  /* ------------------------------------------------------------- 판정 */
  function evaluate(options) {
    var opts = options || {};
    var country = countryById(opts.country);
    var age = ageById(opts.age);
    var exp = expById(opts.exp);

    var level = 'ok';
    var reasons = [];
    var headline = '';

    if (age.id === 'under21') {
      if (country.minAge >= 21) {
        level = 'no';
        reasons.push(country.label + ' 렌터카는 보통 만 ' + country.minAge + '세 이상만 빌려줍니다 — 만 21세 미만은 대부분 업체에서 대여가 거절됩니다.');
        headline = '대여 어려움 — 만 21세 미만';
      } else {
        if (level !== 'no') level = 'caution';
        reasons.push(country.label + ' 법정 운전 나이는 만 ' + country.minAge + '세지만 렌터카 업체는 보통 만 21세 이상을 요구합니다 — ' + country.youngFee + '.');
        headline = '조건부 가능 — 업체별 나이 기준 확인';
      }
    }
    if (exp.id === 'under1' && country.expMin >= 1) {
      if (level !== 'no') level = 'caution';
      reasons.push('운전 경력 1년 미만 — 대부분 업체가 운전면허 취득 후 1년 이상을 요구합니다.');
      if (level === 'caution' && (!headline || headline.indexOf('조건부') < 0)) headline = '조건부 가능 — 면허 소지 기간 요건 확인';
    }
    if (age.id === 'young' && country.youngAge === 25) {
      if (level !== 'no') level = 'caution';
      reasons.push('만 21~24세 영드라이버 추가요금 대상입니다 — ' + country.youngFee + '.');
      if (!headline || headline.indexOf('조건부') < 0) headline = '조건부 가능 — 영드라이버 추가요금';
    }
    if (level === 'ok') {
      headline = '운전 가능 — 서류만 챙기면 됩니다';
      reasons.push(country.label + ' 기준 나이·운전 경력 요건에 맞습니다. 서류 체크리스트를 확인하고 예약 시 차종별 나이 제한을 한 번 더 보세요.');
    }

    var result = {
      country: country,
      age: age,
      exp: exp,
      side: sideLabel(country),
      verdict: { level: level, headline: headline, text: reasons.join(' ') },
      idp: { status: country.idpStatus, label: idpLabel(country.idpStatus), note: country.idpNote, stay: country.stay },
      docs: buildDocs(country),
      rules: country.rules.slice(),
      toll: country.toll,
      ztl: country.ztl,
      parking: country.parking,
      insurance: buildInsurance(country),
      cautions: country.cautions.slice(),
      commonRuleNote: COMMON_RULES_NOTE
    };
    result.summary = summaryText(result);
    return result;
  }

  function summaryText(result) {
    var r = result || evaluate({});
    var lines = [];
    lines.push('[에어픽] 해외 렌터카·국제운전면허 체크 — ' + r.country.label + ' · ' + r.age.label + ' · ' + r.exp.short);
    lines.push('판정: ' + r.verdict.headline + ' — ' + r.verdict.text);
    lines.push('통행 방향: ' + r.side);
    lines.push('국제운전면허증: ' + r.idp.label + ' — ' + r.idp.note + ' (운전 가능 기간: ' + r.idp.stay + ')');
    var docTexts = r.docs.map(function (d) { return d.label + '(' + idpLabel(d.status) + ')'; });
    lines.push('필요 서류: ' + docTexts.join(', '));
    lines.push('도로 규칙: ' + r.rules.join(' / '));
    lines.push('톨게이트·ZTL·주차: ' + r.toll + ' ' + r.ztl + ' ' + r.parking);
    lines.push('보험 체크: ' + r.insurance.map(function (x) { return x.label; }).join(', '));
    if (r.cautions.length) lines.push('주의: ' + r.cautions.join(' '));
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------- 화면 */
  function el(id) {
    return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null;
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function statusClass(status) {
    if (status === 'required') return 'ric__st ric__st--req';
    if (status === 'recommended' || status === 'optional') return 'ric__st ric__st--rec';
    if (status === 'conditional') return 'ric__st ric__st--cond';
    if (status === 'not_required') return 'ric__st ric__st--no';
    return 'ric__st';
  }

  function resultHTML(result) {
    var v = result.verdict;
    var top = '<div class="ric__top">' +
      '<span class="ric__verdict ric__verdict--' + esc(v.level) + '">' + esc(v.headline) + '</span>' +
      '<p class="ric__headline">' + esc(result.country.label) + ' · ' + esc(result.age.label) + ' · ' + esc(result.exp.short) + '</p>' +
      '<p class="ric__desc">' + esc(v.text) + '</p>' +
    '</div>';

    var info =
      '<div class="ric__info">' +
        '<div class="ric__info-item"><span class="ric__info-k">통행 방향</span><strong>' + esc(result.side) + '</strong></div>' +
        '<div class="ric__info-item"><span class="ric__info-k">국제운전면허증</span><strong>' + esc(result.idp.label) + '</strong><span class="ric__info-n">' + esc(result.idp.stay) + '</span></div>' +
        '<div class="ric__info-item"><span class="ric__info-k">최소 나이 / 경력</span><strong>만 ' + result.country.minAge + '세 이상 · 면허 ' + result.country.expMin + '년 이상(업체별)</strong><span class="ric__info-n">' + esc(result.country.youngFee) + '</span></div>' +
      '</div>';

    var idpNote = '<p class="ric__idpnote"><strong>국제운전면허증 안내</strong> — ' + esc(result.idp.note) + '</p>';

    var docs = '<h3 class="ric__sub">필요 서류 체크</h3>' +
      '<ul class="ric__docs">' + result.docs.map(function (d, i) {
        return '<li class="ric__doc">' +
          '<label class="ric__check">' +
            '<input type="checkbox" data-ric-doc="' + esc(d.id) + '" id="ric-doc-' + i + '" />' +
            '<span class="ric__doc-body">' +
              '<span class="ric__doc-head"><strong>' + esc(d.label) + '</strong><span class="' + statusClass(d.status) + '">' + esc(idpLabel(d.status)) + '</span></span>' +
              '<span class="ric__doc-note">' + esc(d.note) + '</span>' +
            '</span>' +
          '</label>' +
        '</li>';
      }).join('') + '</ul>';

    var rules = '<h3 class="ric__sub">핵심 도로 규칙</h3>' +
      '<ul class="ric__rules">' + result.rules.map(function (rule) {
        return '<li>' + esc(rule) + '</li>';
      }).join('') + '</ul>' +
      '<p class="ric__muted">' + esc(result.commonRuleNote) + '</p>';

    var roads = '<h3 class="ric__sub">톨게이트 · ZTL/저배출구역 · 주차</h3>' +
      '<div class="ric__roads">' +
        '<div class="ric__road"><span class="ric__road-k">톨게이트</span><p>' + esc(result.toll) + '</p></div>' +
        '<div class="ric__road"><span class="ric__road-k">ZTL · 저배출구역</span><p>' + esc(result.ztl) + '</p></div>' +
        '<div class="ric__road"><span class="ric__road-k">주차</span><p>' + esc(result.parking) + '</p></div>' +
      '</div>';

    var ins = '<h3 class="ric__sub">보험 체크리스트 — CDW · 면책금 제로 · 책임보험</h3>' +
      '<ul class="ric__ins">' + result.insurance.map(function (x, i) {
        return '<li class="ric__ins-item">' +
          '<label class="ric__check">' +
            '<input type="checkbox" data-ric-ins="' + esc(x.id) + '" id="ric-ins-' + i + '" />' +
            '<span class="ric__doc-body"><strong>' + esc(x.label) + '</strong>' +
            '<span class="ric__doc-note">' + esc(x.text) + '</span></span>' +
          '</label>' +
        '</li>';
      }).join('') + '</ul>';

    var cautions = result.cautions.length
      ? '<div class="ric__cautions"><strong>놓치기 쉬운 주의점</strong><ul>' +
        result.cautions.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') +
        '</ul></div>'
      : '';

    return top + info + idpNote + docs + rules + roads + ins + cautions;
  }

  /* ------------------------------------------------------------- 상태 */
  var state = { country: 'jp', age: 'adult', exp: 'over' };
  var api = {
    UPDATED: UPDATED,
    AGE_OPTIONS: AGE_OPTIONS,
    EXP_OPTIONS: EXP_OPTIONS,
    IDP_LABELS: IDP_LABELS,
    COUNTRIES: COUNTRIES,
    countryById: countryById,
    ageById: ageById,
    expById: expById,
    sideLabel: sideLabel,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };

  function fillCountrySelect() {
    var sel = el('ric-country');
    if (!sel) return;
    if (sel.options && sel.options.length === COUNTRIES.length) return;
    sel.innerHTML = COUNTRIES.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.label) + '</option>';
    }).join('');
  }

  function syncAll() {
    var sel = el('ric-country');
    if (sel) sel.value = state.country;
    syncGroup('ric-age', 'data-ric-age', state.age);
    syncGroup('ric-exp', 'data-ric-exp', state.exp);
    var note = el('ric-country-note');
    if (note) {
      var c = countryById(state.country);
      note.textContent = c.label + ' — ' + sideLabel(c) + ' · 국제운전면허증 ' + idpLabel(c.idpStatus);
    }
  }

  function syncGroup(id, attr, current) {
    var box = el(id);
    if (!box) return;
    var buttons = box.querySelectorAll('[' + attr + ']');
    for (var i = 0; i < buttons.length; i++) {
      var value = buttons[i].getAttribute(attr);
      var on = String(value) === String(current);
      buttons[i].setAttribute('aria-checked', on ? 'true' : 'false');
      if (on) buttons[i].classList.add('is-active');
      else buttons[i].classList.remove('is-active');
    }
  }

  function update() {
    var box = el('ric-result');
    if (!box) return;
    box.innerHTML = resultHTML(evaluate(state));
    syncAll();
  }

  function bindGroup(id, attr, key) {
    var box = el(id);
    if (!box) return;
    box.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== box && !(target.getAttribute && target.getAttribute(attr))) {
        target = target.parentNode;
      }
      if (!target || target === box || !target.getAttribute) return;
      var raw = target.getAttribute(attr);
      if (!raw) return;
      state[key] = raw;
      update();
    });
  }

  function copySummary() {
    var text = summaryText(evaluate(state));
    function done(ok) {
      var node = el('ric-copy-status');
      if (node) node.textContent = ok
        ? '렌터카·국제운전면허 체크 결과를 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 결과를 길게 눌러 직접 복사하세요.';
    }
    if (g.navigator && g.navigator.clipboard && g.navigator.clipboard.writeText) {
      g.navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else {
      done(legacyCopy(text));
    }
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    var box = el('ric-result');
    if (!box) return;

    fillCountrySelect();

    var sel = el('ric-country');
    if (sel) {
      sel.addEventListener('change', function () {
        state.country = countryById(sel.value).id;
        update();
      });
    }
    bindGroup('ric-age', 'data-ric-age', 'age');
    bindGroup('ric-exp', 'data-ric-exp', 'exp');

    var copyBtn = el('ric-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);

    var resetBtn = el('ric-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.country = 'jp';
        state.age = 'adult';
        state.exp = 'over';
        var st = el('ric-copy-status');
        if (st) st.textContent = '';
        update();
      });
    }

    var form = el('ric-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });

    syncAll();
    update();
  }

  api.state = state;
  api.init = init;
  api.render = update;
  api.copySummary = copySummary;
  g.RentalIdpCheck = api;
  g.RentalIdpCheckUI = { init: init, render: update, state: state, copySummary: copySummary };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
