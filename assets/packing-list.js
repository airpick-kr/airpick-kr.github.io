/* =========================================================================
   이륙보드 · 해외여행 짐 싸기·준비물 체크리스트 (PackingList)
   -------------------------------------------------------------------------
   · 순수 로직(AirPickPackingList)과 화면 연결(PackingListUI)을 나눠 둡니다.
     상수·수량·구성은 tests/packing-list.test.js 에서 검증합니다.
   · 여행 조건 4가지 — 지역(일본·동남아·유럽·미주·캐나다·대만·홍콩·호주·뉴질랜드 6곳) ·
     계절·기온(한겨울·봄/가을·더위·장마/우기) · 박 수(1~14박) · 동반자(혼자·커플·
     아이 동반·부모님 동반).
   · 박 수로 자동 수량(속옷·양말·티셔츠 = 박 수 + 1벌 × 성인 인원, 바지 = 1~3박 2벌
     · 4~7박 3벌 · 8~10박 4벌 · 11~14박 5벌 × 성인 인원, 5박 이상은 잠옷 2벌).
     커플·2인은 성인 2인, 부모님 동반은 본인 포함 성인 3인 기준입니다.
   · 항목마다 가방 위치 배지 — 기내(cabin) / 위탁(checked) / 몸에 소지(body).
     공식 기준(2026-12-30 확인):
       - 보조배터리(powerbank-carryon.html 기준): 2026-04-20 시행 1인 최대 2개
         (100Wh 이하 승인 불요 · 100Wh 초과~160Wh 항공사 승인 · 160Wh 초과 반입 불가),
         위탁 금지, 기내 선반 보관·기내 충전 금지, 단락 방지(절연테이프·보호 파우치).
         2027-01-01 시행 IATA DGR 68판 + 국적 항공사 공지 — 100Wh 초과 반입 불가.
       - 기내 액체류(liquid-carryon.html 기준): 100ml 이하 용기, 1L 투명 지퍼백 1개,
         면세점 액체류는 STEB 봉인 봉투 그대로.
       - 여권(passport-validity.html 기준): 도착일 기준 6개월 이상 유효기간(목적지별 상이).
   · 체크 상태·조건·직접 추가 항목은 이 브라우저(localStorage airpick.packlist.v1)에만
     저장합니다. 서버로 보내지 않습니다. 기존 스마트 패킹(travel.html)의
     airpick.packing.v1 키는 건드리지 않습니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-30';
  var KEY = 'airpick.packlist.v1';
  var VERSION = 1;
  var MIN_NIGHTS = 1;
  var MAX_NIGHTS = 14;
  var MAX_CUSTOM = 20;
  var LABEL_MAX = 60;

  var DEFAULTS = { region: 'japan', season: 'mild', nights: '3', companion: 'solo' };

  /* 공식 기준 숫자·출처 (화면 힌트·FAQ 와 같은 값 — tests/packing-list.test.js 에서 검증) */
  var FACTS = {
    updated: UPDATED,
    liquidMl: 100,
    liquidBagL: 1,
    powerbankWhFree: 100,
    powerbankWhMax: 160,
    powerbankCount: 2,
    powerbankCutover: '2027-01-01',
    passportMonths: 6,
    srcMolit: 'https://www.molit.go.kr/USR/NEWS/m_71/dtl.jsp?id=95091874',
    srcMolitName: '국토교통부 보도자료 — 보조배터리 2개 제한, 기내 사용·충전 전면 금지(2026-04-08)',
    srcKorea: 'https://www.korea.kr/news/policyNewsView.do?newsId=148962298',
    srcKoreaName: '대한민국 정책브리핑 — 보조배터리 여객기 반입, 20일부터 1인당 2개(2026-04-08)',
    srcJin: 'https://agent.jinair.com/announce/getDetail?seq=1695',
    srcJinName: '진에어 공지 — 2027년 1월 1일부 보조배터리 항공기 반입 강화 규정(IATA DGR 68판)',
    srcLaw: 'https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulNm=%ED%95%AD%EA%B3%B5%EC%9C%84%ED%97%98%EB%AC%BC%EC%9A%B4%EC%86%A1%EA%B8%B0%EC%88%A0%EA%B8%B0%EC%A4%80',
    srcLawName: '국가법령정보센터 — 항공위험물운송기술기준(국토교통부고시 제2026-783호, 2026-12-17 시행)'
  };

  var REGIONS = [
    { id: 'japan', label: '일본', plug: 'A·B 2구 · 100V', plugNote: '한국과 같은 2구 모양 · 100V 그대로 사용(변환 플러그 불필요)', tip: '길거리 쓰레기통이 적어 작은 비닐봉투가 유용합니다' },
    { id: 'seasia', label: '동남아', plug: 'A·B·C·G · 220~230V', plugNote: '한국 2구는 대체로 호환 · 접지 3구 기기는 변환 플러그 필요', tip: '모기 기피제·얇은 긴팔·방수팩' },
    { id: 'europe', label: '유럽', plug: 'C·F 원형 2핀 · 230V', plugNote: '원형 2핀(C·F) 변환 플러그 필요', tip: '소매치기 주의 — 도난 방지 가방' },
    { id: 'america', label: '미주·캐나다', plug: 'A·B 2구 · 120V', plugNote: '한국과 같은 모양 · 110V 전용 기기 확인(충전기 표기)', tip: 'ESTA·eTA 승인 화면·팁용 소액 달러' },
    { id: 'china-hk', label: '대만·홍콩', plug: '대만 A·B 110V · 홍콩 G 220V', plugNote: '홍콩은 영국식 3핀(G) 변환 플러그 필요 · 대만은 A·B', tip: '교통카드(대만 이지카드·홍콩 옥토퍼스)' },
    { id: 'oceania', label: '호주·뉴질랜드', plug: 'I 역삼각 3핀 · 230V', plugNote: '역삼각 3핀(I) 변환 플러그 필요', tip: '자외선 차단제·모기 기피제' }
  ];

  var SEASONS = [
    { id: 'winter', label: '한겨울 (-5~5°C)', tip: '패딩·기모 내복·핫팩' },
    { id: 'mild', label: '봄·가을 (10~20°C)', tip: '가디건·얇은 재킷·일교차 대비' },
    { id: 'hot', label: '더위 (28°C 이상)', tip: '반팔·반바지·자외선 차단제·모자' },
    { id: 'rainy', label: '장마·우기 (비 잦음)', tip: '접이식 우산·방수 샌들·여분 양말' }
  ];

  var COMPANIONS = [
    { id: 'solo', label: '혼자', adults: 1, note: '성인 1인 기준' },
    { id: 'couple', label: '커플·2인', adults: 2, note: '성인 2인 기준 — 옷·세면도구 수량이 2배' },
    { id: 'child', label: '아이 동반', adults: 1, note: '성인 1인 + 아이 전용 항목 추가' },
    { id: 'parents', label: '부모님 동반', adults: 3, note: '본인 포함 성인 3인 기준 — 부모님 항목 추가' }
  ];

  var WHERES = [
    { id: 'cabin', label: '기내' },
    { id: 'checked', label: '위탁' },
    { id: 'body', label: '몸에 소지' }
  ];

  var CATS = [
    { id: 'docs', label: '필수 서류', caption: '여권·입국서류·예약 확인서' },
    { id: 'tech', label: '전자기기', caption: '충전기·보조배터리·변환 플러그' },
    { id: 'cabin', label: '기내 필수', caption: '손에 들고 타는 것·기내 반입 규정' },
    { id: 'clothes', label: '의류·계절', caption: '박 수와 날씨에 맞춰 수량 자동' },
    { id: 'health', label: '세면·상비약', caption: '100ml 이하·위탁 구분' },
    { id: 'local', label: '현지 편의', caption: '교통·통신·현지에서 쓸 것' }
  ];

  /* --------------------------------------------------------------- 항목 정의
     where: cabin(기내) | checked(위탁) | body(몸에 소지)
     qty(ctx): 숫자를 돌려주면 "×N" 으로 표시합니다.
     when(ctx): true 일 때만 목록에 넣습니다. */
  var ITEMS = [
    /* ---------------------------------------------------- 필수 서류 */
    { id: 'passport', cat: 'docs', where: 'body',
      label: '여권 (도착일 기준 6개월 이상 남았는지 확인)',
      hint: '목적지에 따라 6개월 이상을 요구합니다. 남은 기간은 여권 유효기간 계산기에서 확인하세요.' },
    { id: 'ticket', cat: 'docs', where: 'body',
      label: '항공권 e-티켓·탑승권 (오프라인 저장)',
      hint: '공항 와이파이가 느릴 때를 대비해 PDF·화면 캡처로도 저장하세요. 예약 영문 이름이 여권과 같은지 확인하세요.' },
    { id: 'entrydoc', cat: 'docs', where: 'body',
      label: '입국서류·전자여행허가 승인 화면 (QR·PDF)',
      hint: '국가별로 필요한 서류가 다릅니다. 입국서류 체크리스트에서 확인하세요.' },
    { id: 'insurance', cat: 'docs', where: 'cabin',
      label: '여행자보험 증권·긴급 연락처',
      hint: '카드 부가보험이 있다면 보장 항목과 한도를 먼저 확인하세요.' },
    { id: 'hotel', cat: 'docs', where: 'cabin',
      label: '숙소·렌터카 예약 확인서',
      hint: '예약자 영문 이름과 여권 이름이 같은지 확인하세요.' },
    { id: 'cards', cat: 'docs', where: 'body',
      label: '신용카드·체크카드 2장 이상 + 현지 통화 소액',
      hint: '해외 결제 수수료와 ATM 수수료를 비교하고, 현금은 시내 환전이 유리한 경우가 많습니다.' },
    { id: 'copypassport', cat: 'docs', where: 'body',
      label: '여권 사진면 사본 (휴대폰·클라우드 저장)',
      hint: '여권을 잃어버렸을 때 재발급·신고에 필요합니다.' },
    { id: 'idp', cat: 'docs', where: 'body',
      when: function (c) { return c.region === 'america' || c.region === 'oceania' || c.region === 'europe'; },
      label: '국제운전면허증 (렌터카 이용 시)',
      hint: '운전면허증 원본과 함께 챙기세요. 렌터카 예약이 없다면 빼도 됩니다.' },
    { id: 'parentmeds', cat: 'docs', where: 'cabin',
      when: function (c) { return c.companion === 'parents'; },
      label: '부모님 처방약 목록·복용 시간표 (영문)',
      hint: '약 이름·용량·복용 시간을 적어 두면 입국 심사와 현지 병원에서 도움이 됩니다.' },
    { id: 'childdocs', cat: 'docs', where: 'cabin',
      when: function (c) { return c.companion === 'child'; },
      label: '가족관계증명서(영문)·부모동의서 (국가별 필요)',
      hint: '미성년자 동반 해외출국 서류 체크에서 국가별 요구 서류를 확인하세요.' },

    /* ---------------------------------------------------- 전자기기 */
    { id: 'phone', cat: 'tech', where: 'cabin',
      label: '스마트폰·충전기',
      hint: 'eSIM·지도·번역 앱을 미리 설치하고 오프라인 지도를 받아 두세요.' },
    { id: 'powerbank', cat: 'tech', where: 'cabin',
      label: '보조배터리 — 100Wh 이하 · 1인 최대 2개 · 위탁 불가',
      hint: '기내 필수 · 1인 2개 · 2027-01-01부터 100Wh 초과 반입 불가. 100~160Wh는 항공사 승인(2026-12-31 탑승분까지), 160Wh 초과 반입 불가. 단자에 절연테이프·보호 파우치, 기내 선반 보관·충전 금지.' },
    { id: 'adapter', cat: 'tech', where: 'cabin',
      label: function (c) { return '변환 플러그·멀티어댑터 (' + regionById(c.region).plug + ')'; },
      hint: function (c) { return regionById(c.region).plugNote + '. 3구 접지 기기·110V 전용 제품은 별도 확인하세요.'; } },
    { id: 'cables', cat: 'tech', where: 'cabin',
      label: '충전 케이블·보조 케이블',
      hint: '케이블 1개가 고장 나면 충전이 막힙니다. 하나는 여유로 챙기세요.' },
    { id: 'earbuds', cat: 'tech', where: 'cabin',
      label: '무선이어폰·헤드폰 (충전 케이블 포함)',
      hint: '이어폰·헤드폰 충전 케이블도 함께 챙기세요.' },
    { id: 'tablet', cat: 'tech', where: 'cabin',
      label: '태블릿·전자책 (오프라인 콘텐츠 저장)',
      hint: '비행 중에 볼 영상·책을 미리 내려받아 두세요.' },
    { id: 'camera', cat: 'tech', where: 'cabin',
      label: '카메라·여분 배터리 (배터리는 기내 휴대)',
      hint: '카메라 여분 배터리도 보조배터리처럼 위탁 불가입니다. 기내 가방에 넣으세요.' },

    /* ---------------------------------------------------- 기내 필수 */
    { id: 'liquids', cat: 'cabin', where: 'cabin',
      label: '기내 액체류 — 100ml 이하 용기 · 1L 투명 지퍼백 1개',
      hint: '용기 자체가 100ml 이하여야 합니다. 200ml 용기에 절반만 담아도 반입 불가. 면세점 액체류는 STEB 봉인 봉투 그대로.' },
    { id: 'medscabin', cat: 'cabin', where: 'cabin',
      label: '기내 상비약 (진통제·소화제·멀미약)',
      hint: '멀미약은 탑승 30분~1시간 전에 먹는 제품이 많습니다. 액상은 100ml 이하.' },
    { id: 'neckpillow', cat: 'cabin', where: 'cabin',
      label: '목베개·수면 안대·귀마개',
      hint: '장거리·야간 비행이면 특히 챙기세요.' },
    { id: 'mask', cat: 'cabin', where: 'cabin',
      label: '마스크 여분 2~3장',
      hint: '기내가 건조해 목이 아플 때 갈아 쓰기 좋습니다.' },
    { id: 'bottle', cat: 'cabin', where: 'cabin',
      label: '빈 물병 (보안검색 후 물 받기)',
      hint: '보안검색대 전에는 물을 비워야 합니다. 100ml 이하 소형 생수는 통과됩니다.' },
    { id: 'snack', cat: 'cabin', where: 'cabin',
      label: '간식 (빵·견과·초콜릿)',
      hint: '육류·과일·채소·유제품은 국가별 반입 금지일 수 있어 남은 간식은 도착 전에 처리하세요.' },
    { id: 'outercabin', cat: 'cabin', where: 'cabin',
      label: '얇은 겉옷 (기내 냉방 대비)',
      hint: '기내 온도는 노선·좌석에 따라 다르게 느껴집니다.' },
    { id: 'pen', cat: 'cabin', where: 'cabin',
      label: '볼펜 (입국신고서·세관신고서 작성)',
      hint: '기내에서 나눠 주는 신고서를 미리 써 둘 수 있습니다.' },
    { id: 'zipbag', cat: 'cabin', where: 'cabin',
      label: '투명 지퍼백 여유분 1~2장',
      hint: '액체류 지퍼백이 젖거나 찢어졌을 때를 대비합니다.' },

    /* ---------------------------------------------------- 의류·계절 */
    { id: 'underwear', cat: 'clothes', where: 'checked',
      label: '속옷', qty: function (c) { return (c.nights + 1) * c.adults; },
      hint: '박 수 + 1벌 × 성인 인원.' },
    { id: 'socks', cat: 'clothes', where: 'checked',
      label: '양말', qty: function (c) { return (c.nights + 1) * c.adults; },
      hint: '박 수 + 1벌 × 성인 인원. 많이 걷는 여행은 1켤레 더.' },
    { id: 'tshirt', cat: 'clothes', where: 'checked',
      label: '티셔츠·상의', qty: function (c) { return (c.nights + 1) * c.adults; },
      hint: '하루 1벌 기준. 5박 이상은 세탁 한 번으로 절반까지 줄일 수 있어요.' },
    { id: 'pants', cat: 'clothes', where: 'checked',
      label: '바지·하의', qty: function (c) { var n = c.nights; var per = n <= 3 ? 2 : (n <= 7 ? 3 : (n <= 10 ? 4 : 5)); return per * c.adults; },
      hint: '1~3박 2벌 · 4~7박 3벌 · 8~10박 4벌 · 11~14박 5벌 × 성인 인원.' },
    { id: 'pajama', cat: 'clothes', where: 'checked',
      label: '잠옷·실내복', qty: function (c) { return (c.nights >= 5 ? 2 : 1) * c.adults; },
      hint: '5박 이상은 2벌.' },
    { id: 'shoes', cat: 'clothes', where: 'checked',
      label: '편한 운동화 (많이 걷기)',
      hint: '새 신발보다 신어 본 신발이 좋습니다.' },
    { id: 'slippers', cat: 'clothes', where: 'checked',
      label: '슬리퍼·욕실화',
      hint: '호텔·리조트에 따라 슬리퍼가 없습니다.' },
    { id: 'padding', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'winter'; },
      label: '패딩·다운 재킷 (입고 이동)',
      hint: '캐리어 자리를 아끼려면 입고 타세요.' },
    { id: 'thermal', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'winter'; },
      label: '기모 내복', qty: function (c) { return c.adults; },
      hint: '영하권이면 상하 1세트씩.' },
    { id: 'scarf', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'winter'; },
      label: '목도리·장갑·모자',
      hint: '체감 온도를 가장 크게 올려 줍니다.' },
    { id: 'hotpack', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'winter'; },
      label: '핫팩',
      hint: '기내 반입 가능(1인 몇 개 제한 여부는 항공사 확인).' },
    { id: 'boots', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'winter'; },
      label: '방수·미끄럼 방지 신발',
      hint: '눈·빙판길용.' },
    { id: 'jacket', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'mild'; },
      label: '가디건·재킷',
      hint: '아침저녁 일교차 대비.' },
    { id: 'scarf-light', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'mild'; },
      label: '스카프·얇은 목도리',
      hint: '바람이 부는 날 목을 보호합니다.' },
    { id: 'shorts', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'hot'; },
      label: '반바지', qty: function (c) { return c.adults; },
      hint: '더운 날씨에 1벌 이상.' },
    { id: 'sunglasses', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'hot'; },
      label: '선글라스·모자',
      hint: '자외선 차단에 도움이 됩니다.' },
    { id: 'swim', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'hot'; },
      label: '수영복 (물놀이 계획 시)',
      hint: '리조트·해변 일정이 있으면.' },
    { id: 'raincoat', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'rainy'; },
      label: '우비·방수 겉옷',
      hint: '우산보다 바람에 강합니다.' },
    { id: 'sandals', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'rainy'; },
      label: '방수 샌들',
      hint: '젖은 신발은 마르는 데 하루가 걸립니다.' },
    { id: 'drybag', cat: 'clothes', where: 'checked',
      when: function (c) { return c.season === 'rainy'; },
      label: '방수 파우치 (휴대폰·여권)',
      hint: '비가 잦은 지역에서는 여권·전자기기가 젖지 않게.' },
    { id: 'laundry', cat: 'clothes', where: 'checked',
      when: function (c) { return c.nights >= 5; },
      label: '세탁망·세제 시트 (지퍼백)',
      hint: '5박 이상이면 세탁 한 번으로 속옷·양말·티셔츠를 절반까지 줄일 수 있어요.' },
    { id: 'compression', cat: 'clothes', where: 'checked',
      when: function (c) { return c.nights >= 4; },
      label: '압축팩·정리 파우치',
      hint: '4박 이상은 짐이 늘어납니다.' },

    /* ---------------------------------------------------- 세면·상비약 */
    { id: 'toothbrush', cat: 'health', where: 'checked',
      label: '칫솔·치약 (호텔 어매니티 미제공 대비)', qty: function (c) { return c.adults; },
      hint: '숙소에 따라 어매니티를 유료로 판매합니다.' },
    { id: 'facewash', cat: 'health', where: 'checked',
      label: '세안제·클렌저',
      hint: '100ml 이하 제품은 기내, 큰 용량은 위탁 가방으로.' },
    { id: 'shampoo', cat: 'health', where: 'checked',
      label: '샴푸·바디워시 (100ml 초과는 위탁)',
      hint: '기내 가방에는 100ml 이하만.' },
    { id: 'sunscreen', cat: 'health', where: 'checked',
      when: function (c) { return c.season === 'hot' || c.season === 'rainy' || c.region === 'seasia' || c.region === 'oceania'; },
      label: '자외선 차단제',
      hint: '100ml 이하 스프레이는 기내 가능, 100ml 초과는 위탁. 스프레이 위탁 규정도 확인하세요.' },
    { id: 'razor', cat: 'health', where: 'checked',
      label: '면도기·트리머',
      hint: '면도날은 기내 반입이 제한될 수 있어 위탁을 권합니다.' },
    { id: 'meds', cat: 'health', where: 'checked',
      label: '상비약 세트 (감기약·소화제·진통제·설사약)',
      hint: '정도에 따라 원래 포장 그대로 챙기세요.' },
    { id: 'band', cat: 'health', where: 'checked',
      label: '밴드·소독약·연고',
      hint: '많이 걷다 발이 까졌을 때.' },
    { id: 'motion', cat: 'health', where: 'cabin',
      label: '멀미약',
      hint: '탑승 전에 먹는 제품은 기내 가방에 넣으세요.' },
    { id: 'mosquito', cat: 'health', where: 'checked',
      when: function (c) { return c.region === 'seasia' || c.season === 'rainy' || c.season === 'hot'; },
      label: '모기 기피제·패치',
      hint: '스프레이는 100ml 초과 시 위탁. 액체류 규정을 받습니다.' },
    { id: 'wipes', cat: 'health', where: 'cabin',
      label: '물티슈·손소독제 (100ml 이하)',
      hint: '손소독제는 100ml 이하 1개까지 기내 반입.' },
    { id: 'rx', cat: 'health', where: 'checked',
      label: '복용 중인 처방약·영문 소견서',
      hint: '마약류·향정신성 성분은 국가별 반입 규정이 다릅니다. 약은 원래 포장 그대로 소지하세요.' },

    /* ---------------------------------------------------- 현지 편의 */
    { id: 'cash', cat: 'local', where: 'body',
      label: '현지 통화 소액 현금·동전',
      hint: '택시·노점·팁용으로 소액권을 나눠 두세요.' },
    { id: 'transit', cat: 'local', where: 'body',
      label: function (c) {
        var m = {
          japan: '교통 IC 카드 (스이카·이코카) 또는 모바일 IC',
          seasia: '현지 교통·택시 호출 앱 (Grab 등) 설치',
          europe: '유레일패스·도시 교통권 여부 확인',
          america: '교통 카드·렌터카 예약 확인서',
          'china-hk': '교통카드 (대만 이지카드·홍콩 옥토퍼스)',
          oceania: '교통 카드 (오팔·AT 호퍼) 또는 렌터카 예약서'
        };
        return m[c.region] || '현지 교통카드';
      },
      hint: '교통카드는 현지 공항·편의점에서 발급할 수 있어요.' },
    { id: 'esim', cat: 'local', where: 'body',
      label: 'eSIM·유심·포켓와이파이 (로밍 요금제 확인)',
      hint: 'eSIM은 출국 전에 설치하고 활성화는 도착 후에 하세요. 로밍 비교에서 요금을 먼저 확인하세요.' },
    { id: 'tote', cat: 'local', where: 'checked',
      label: '에코백·접이식 가방',
      hint: '현지에서 산 물건을 담을 가방.' },
    { id: 'umbrella', cat: 'local', where: 'cabin',
      when: function (c) { return c.season === 'rainy' || c.region === 'seasia' || c.region === 'japan'; },
      label: '접이식 우산',
      hint: '기내 반입 가능, 위탁도 됩니다.' },
    { id: 'plastic', cat: 'local', where: 'checked',
      when: function (c) { return c.region === 'japan' || c.region === 'seasia'; },
      label: '작은 비닐봉투·쓰레기봉투',
      hint: '일본·동남아는 길거리 쓰레기통이 적어 작은 봉투가 유용합니다.' },
    { id: 'laundrybag', cat: 'local', where: 'checked',
      when: function (c) { return c.nights >= 3; },
      label: '빨래 분리 봉투',
      hint: '더러운 옷을 따로 담으면 가방이 오염되지 않습니다.' },
    { id: 'lang', cat: 'local', where: 'cabin',
      label: '번역·지도·택시 앱 오프라인 준비',
      hint: '데이터가 끊겼을 때를 대비해 오프라인 지도를 받아 두세요.' },
    { id: 'emergency', cat: 'local', where: 'cabin',
      label: '대사관·카드사·보험 긴급 번호 메모',
      hint: '여권 분실·카드 도난 시 바로 연락할 번호입니다.' },
    { id: 'childdiaper', cat: 'local', where: 'checked',
      when: function (c) { return c.companion === 'child'; },
      label: '기저귀·물티슈 (필요 장수 + 여유)',
      hint: '현지에서 구하기 어려울 수 있어 1~2일분은 여유 있게.' },
    { id: 'childsnack', cat: 'local', where: 'cabin',
      when: function (c) { return c.companion === 'child'; },
      label: '아이 간식·빨대컵·물',
      hint: '이륙·착륙 때 귀가 아플 수 있어 물이나 빨대컵이 도움이 됩니다.' },
    { id: 'childtoy', cat: 'local', where: 'cabin',
      when: function (c) { return c.companion === 'child'; },
      label: '장난감·색연필·태블릿(오프라인 영상)',
      hint: '비행 중 아이가 지루해하지 않게.' },
    { id: 'stroller', cat: 'local', where: 'cabin',
      when: function (c) { return c.companion === 'child'; },
      label: '접이식 유모차 (기내 반입 115cm 이하 — 항공사 확인)',
      hint: '유모차는 항공사별로 기내 반입 기준이 다릅니다. 국제선 유아·소아 항공권 비교기에서 확인하세요.' },
    { id: 'childmed', cat: 'local', where: 'checked',
      when: function (c) { return c.companion === 'child'; },
      label: '아동용 해열제·체온계',
      hint: '체온계는 기내 휴대 가능. 해열제는 아이 체중에 맞는 제품으로.' },
    { id: 'pglasses', cat: 'local', where: 'body',
      when: function (c) { return c.companion === 'parents'; },
      label: '돋보기·여분 안경',
      hint: '여행 중 안경을 잃으면 불편합니다.' },
    { id: 'pcard', cat: 'local', where: 'body',
      when: function (c) { return c.companion === 'parents'; },
      label: '부모님 영문 성명·응급 연락처 카드',
      hint: '예약 영문 이름과 같은 철자로 적어 두세요.' },
    { id: 'wheelchair', cat: 'local', where: 'cabin',
      when: function (c) { return c.companion === 'parents'; },
      label: '공항 휠체어·교통약자 서비스 예약',
      hint: '항공사에 출발 48시간 전까지 요청하면 공항 이동 지원을 받을 수 있습니다.' },
    { id: 'pcomf', cat: 'local', where: 'cabin',
      when: function (c) { return c.companion === 'parents'; },
      label: '목쿠션·무릎 담요·편한 신발',
      hint: '장시간 비행·오래 걷는 일정 대비.' }
  ];

  /* -------------------------------------------------------------- 유틸 */
  function trim(v) { return String(v === undefined || v === null ? '' : v).trim(); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function byId(list, id) {
    var s = String(id === undefined || id === null ? '' : id).trim();
    for (var i = 0; i < list.length; i++) if (list[i].id === s) return list[i];
    return null;
  }
  function regionById(id) { return byId(REGIONS, id); }
  function seasonById(id) { return byId(SEASONS, id); }
  function companionById(id) { return byId(COMPANIONS, id); }
  function catById(id) { return byId(CATS, id); }
  function whereById(id) { return byId(WHERES, id); }
  function whereLabel(id) { var w = whereById(id); return w ? w.label : ''; }
  function itemById(id) {
    for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) return ITEMS[i];
    return null;
  }
  function resolveVal(v, ctx) { return typeof v === 'function' ? v(ctx) : v; }

  /* -------------------------------------------------------------- 조합 */
  function invalidResult(msg) {
    return { valid: false, error: msg || '여행 조건을 확인하세요', conditions: null, ctx: null, items: [], groups: [], total: 0, autoCount: 0, customCount: 0, counts: { cabin: 0, checked: 0, body: 0 } };
  }

  function evaluate(input) {
    var raw = input || {};
    var region = regionById(raw.region === undefined || raw.region === '' ? DEFAULTS.region : raw.region);
    if (!region) return invalidResult('지역을 목록에서 고르세요');
    var season = seasonById(raw.season === undefined || raw.season === '' ? DEFAULTS.season : raw.season);
    if (!season) return invalidResult('계절·기온을 목록에서 고르세요');
    var companion = companionById(raw.companion === undefined || raw.companion === '' ? DEFAULTS.companion : raw.companion);
    if (!companion) return invalidResult('동반자를 목록에서 고르세요');
    var nStr = trim(raw.nights === undefined || raw.nights === '' ? DEFAULTS.nights : raw.nights);
    if (!/^\d+$/.test(nStr)) return invalidResult('박 수는 1~14 사이 정수로 입력하세요');
    var nights = Number(nStr);
    if (nights < MIN_NIGHTS || nights > MAX_NIGHTS) return invalidResult('박 수는 1~14 사이로 입력하세요');

    var ctx = { region: region.id, season: season.id, nights: nights, companion: companion.id, adults: companion.adults };
    var auto = [];
    for (var i = 0; i < ITEMS.length; i++) {
      var def = ITEMS[i];
      if (def.when && !def.when(ctx)) continue;
      var q = def.qty ? def.qty(ctx) : 0;
      var text = String(resolveVal(def.label, ctx));
      if (q > 0) text += ' ×' + q;
      auto.push({
        id: def.id, cat: def.cat, text: text, hint: String(resolveVal(def.hint, ctx) || ''),
        where: def.where, whereLabel: whereLabel(def.where), qty: q || 0, custom: false
      });
    }

    var custom = sanitizeCustom(raw.custom);
    var customItems = [];
    for (var ci = 0; ci < custom.length; ci++) {
      customItems.push({
        id: custom[ci].id, cat: 'custom', text: custom[ci].label,
        hint: '직접 추가한 항목입니다. 오른쪽 삭제 버튼으로 지울 수 있어요.',
        where: custom[ci].where, whereLabel: whereLabel(custom[ci].where), qty: 0, custom: true
      });
    }
    var items = auto.concat(customItems);

    var groups = [];
    for (var g1 = 0; g1 < CATS.length; g1++) {
      var list = [];
      for (var j = 0; j < items.length; j++) if (items[j].cat === CATS[g1].id) list.push(items[j]);
      groups.push({ id: CATS[g1].id, label: CATS[g1].label, caption: CATS[g1].caption, items: list });
    }
    if (customItems.length) {
      groups.push({ id: 'custom', label: '직접 추가한 항목', caption: '표에 없는 준비물을 직접 적어 추가한 항목입니다.', items: customItems });
    }

    var counts = whereCounts(items);
    var conditions = {
      region: region.id, regionLabel: region.label, plug: region.plug, plugNote: region.plugNote,
      season: season.id, seasonLabel: season.label,
      nights: nights,
      companion: companion.id, companionLabel: companion.label, adults: companion.adults
    };
    var tip = '';
    if (nights >= 5) tip = '5박 이상은 세탁 한 번을 넣으면 속옷·양말·티셔츠를 절반으로 줄일 수 있어요.';

    return {
      valid: true, error: '', conditions: conditions, ctx: ctx, items: items, groups: groups,
      total: items.length, autoCount: auto.length, customCount: customItems.length, counts: counts, tip: tip
    };
  }

  function whereCounts(items) {
    var out = { cabin: 0, checked: 0, body: 0 };
    for (var i = 0; i < (items || []).length; i++) if (out.hasOwnProperty(items[i].where)) out[items[i].where]++;
    return out;
  }

  function progress(items, checked) {
    var list = items || [];
    var map = checked || {};
    var done = 0;
    for (var i = 0; i < list.length; i++) if (map[list[i].id]) done++;
    var total = list.length;
    var pct = total ? Math.round((done / total) * 100) : 0;
    return { done: done, total: total, pct: pct };
  }

  function groupStats(res, checked) {
    var out = [];
    if (!res || !res.valid) return out;
    for (var i = 0; i < res.groups.length; i++) {
      var p = progress(res.groups[i].items, checked);
      out.push({ id: res.groups[i].id, label: res.groups[i].label, caption: res.groups[i].caption, items: res.groups[i].items, done: p.done, total: p.total, pct: p.pct });
    }
    return out;
  }

  function toggle(checked, id) {
    var key = trim(id);
    var next = {};
    var map = checked || {};
    for (var k in map) if (Object.prototype.hasOwnProperty.call(map, k) && map[k]) next[k] = true;
    if (!key) return next;
    if (next[key]) delete next[key];
    else next[key] = true;
    return next;
  }

  /* ------------------------------------------------------------ 직접 추가 */
  function sanitizeCustom(raw) {
    if (!raw || typeof raw !== 'object' || typeof raw.length !== 'number') return [];
    var out = [], seen = {};
    for (var i = 0; i < raw.length && out.length < MAX_CUSTOM; i++) {
      var it = raw[i];
      if (!it || typeof it !== 'object') continue;
      var label = trim(it.label);
      if (!label || label.length > LABEL_MAX) continue;
      var where = trim(it.where);
      if (!whereById(where)) continue;
      var id = trim(it.id);
      if (!/^c\d+$/.test(id) || seen[id]) id = nextCustomId(out);
      if (seen[id]) continue;
      seen[id] = true;
      out.push({ id: id, label: label, where: where });
    }
    return out;
  }
  function nextCustomId(list) {
    var max = 0;
    for (var i = 0; i < (list || []).length; i++) {
      var m = /^c(\d+)$/.exec(String(list[i].id || ''));
      if (m && Number(m[1]) > max) max = Number(m[1]);
    }
    return 'c' + (max + 1);
  }
  function addCustom(list, label, where) {
    var arr = sanitizeCustom(list);
    var text = trim(label);
    var w = trim(where);
    if (!text) return { ok: false, error: '추가할 항목 이름을 입력하세요', list: arr, item: null };
    if (text.length > LABEL_MAX) return { ok: false, error: '항목 이름은 ' + LABEL_MAX + '자 이내로 입력하세요', list: arr, item: null };
    if (!whereById(w)) return { ok: false, error: '기내·위탁·몸에 소지 중에서 고르세요', list: arr, item: null };
    if (arr.length >= MAX_CUSTOM) return { ok: false, error: '직접 추가 항목은 ' + MAX_CUSTOM + '개까지 저장할 수 있습니다', list: arr, item: null };
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].label === text) return { ok: false, error: '이미 같은 항목이 있습니다', list: arr, item: null };
    }
    var item = { id: nextCustomId(arr), label: text, where: w };
    return { ok: true, error: '', list: arr.concat([item]), item: item };
  }
  function removeCustom(list, id) {
    var arr = sanitizeCustom(list);
    var out = [];
    for (var i = 0; i < arr.length; i++) if (arr[i].id !== id) out.push(arr[i]);
    return out;
  }

  /* ------------------------------------------------------------ 상태 저장 */
  function normalizeCond(raw) {
    var c = raw || {};
    var region = regionById(c.region);
    var season = seasonById(c.season);
    var companion = companionById(c.companion);
    var nStr = trim(c.nights);
    var nights = /^\d+$/.test(nStr) ? Number(nStr) : Number(DEFAULTS.nights);
    if (nights < MIN_NIGHTS) nights = MIN_NIGHTS;
    if (nights > MAX_NIGHTS) nights = MAX_NIGHTS;
    return {
      region: region ? region.id : DEFAULTS.region,
      season: season ? season.id : DEFAULTS.season,
      nights: String(nights),
      companion: companion ? companion.id : DEFAULTS.companion
    };
  }
  function parseState(raw) {
    var base = { cond: normalizeCond(null), checked: {}, custom: [] };
    if (!raw) return base;
    var data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); } catch (e) { return base; }
    }
    if (!data || typeof data !== 'object') return base;
    base.cond = normalizeCond(data.cond || data);
    var chk = data.checked;
    if (chk && typeof chk === 'object') {
      for (var k in chk) {
        if (!Object.prototype.hasOwnProperty.call(chk, k)) continue;
        if (!chk[k]) continue;
        if (!/^[a-z0-9-]+$/.test(k)) continue;
        base.checked[k] = true;
      }
    }
    base.custom = sanitizeCustom(data.custom);
    return base;
  }
  function serializeState(state) {
    var s = state || {};
    return JSON.stringify({
      v: VERSION,
      cond: normalizeCond(s.cond),
      checked: s.checked || {},
      custom: sanitizeCustom(s.custom)
    });
  }

  /* ------------------------------------------------------------ 요약 텍스트 */
  function summaryText(input, checked) {
    var res = evaluate(input);
    if (!res.valid) return '[이륙보드 해외여행 짐 싸기 체크리스트]\n' + res.error;
    var c = res.conditions;
    var p = progress(res.items, checked);
    var map = checked || {};
    var lines = [];
    lines.push('[이륙보드 해외여행 짐 싸기 체크리스트]');
    lines.push(c.regionLabel + ' · ' + c.seasonLabel + ' · ' + c.nights + '박 · ' + c.companionLabel);
    lines.push('진행: ' + p.done + ' / ' + p.total + ' 완료 (' + p.pct + '%)');
    for (var i = 0; i < res.groups.length; i++) {
      var gr = res.groups[i];
      var gp = progress(gr.items, map);
      lines.push('');
      lines.push('[' + gr.label + '] ' + gp.done + '/' + gp.total);
      for (var j = 0; j < gr.items.length; j++) {
        var it = gr.items[j];
        lines.push((map[it.id] ? '☑ ' : '☐ ') + '[' + it.whereLabel + '] ' + it.text);
      }
    }
    lines.push('');
    lines.push('airpick-kr.github.io/packing-list.html');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------ 결과 HTML */
  function resultHTML(res, checked) {
    if (!res) return '';
    if (!res.valid) {
      return '<div class="pkl__top pkl__top--need"><span class="pkl__badge pkl__badge--need">입력을 확인하세요</span>' +
        '<p class="pkl__headline">' + esc(res.error) + '</p>' +
        '<p class="pkl__desc">박 수는 1~14 사이로 입력하세요.</p></div>';
    }
    var c = res.conditions;
    var p = progress(res.items, checked);
    var tone = p.pct >= 100 ? 'ok' : 'info';
    var badge, headline;
    if (p.pct >= 100) {
      badge = '모두 확인 — 출국 준비 완료';
      headline = c.regionLabel + ' · ' + c.seasonLabel + ' · ' + c.nights + '박 · ' + c.companionLabel + ' — 준비물 ' + res.total + '개를 모두 확인했습니다.';
    } else if (p.done > 0) {
      badge = '체크리스트 ' + res.total + '개 중 ' + p.done + '개 확인 (' + p.pct + '%)';
      headline = c.regionLabel + ' · ' + c.seasonLabel + ' · ' + c.nights + '박 · ' + c.companionLabel + ' — 준비물 ' + res.total + '개 중 ' + p.done + '개를 확인했습니다. ' + (res.total - p.done) + '개 남았습니다.';
    } else {
      badge = '체크리스트 ' + res.total + '개 — 아직 확인 전';
      headline = c.regionLabel + ' · ' + c.seasonLabel + ' · ' + c.nights + '박 · ' + c.companionLabel + ' — 준비물 ' + res.total + '개를 자동으로 정리했습니다.';
    }
    var desc = '항목마다 기내·위탁·몸에 소지 배지가 붙어 있습니다. 체크한 내용은 이 브라우저에만 저장됩니다.' + (res.tip ? ' ' + res.tip : '');

    var html = '<div class="pkl__top pkl__top--' + tone + '">' +
      '<span class="pkl__badge pkl__badge--' + tone + '">' + esc(badge) + '</span>' +
      '<p class="pkl__headline">' + esc(headline) + '</p>' +
      '<p class="pkl__desc">' + esc(desc) + '</p>' +
      '<ul class="pkl__numbers">' +
      '<li><span>여행 조건</span><strong>' + esc(c.regionLabel + ' · ' + c.nights + '박 · ' + c.companionLabel) + '</strong><em>' + esc(c.seasonLabel + ' · 성인 ' + c.adults + '인') + '</em></li>' +
      '<li><span>준비물</span><strong>' + res.total + '개</strong><em>자동 ' + res.autoCount + ' · 직접 추가 ' + res.customCount + '</em></li>' +
      '<li><span>가방 나누기</span><strong>기내 ' + res.counts.cabin + ' · 위탁 ' + res.counts.checked + ' · 몸에 소지 ' + res.counts.body + '</strong><em>항목 옆 배지 기준</em></li>' +
      '<li><span>진행률</span><strong>' + p.done + ' / ' + p.total + ' (' + p.pct + '%)</strong><em>체크는 이 브라우저에만 저장</em></li>' +
      '</ul><ul class="pkl__rows">';
    var stats = groupStats(res, checked);
    for (var i = 0; i < stats.length; i++) {
      html += '<li><span class="pkl__row-name">' + esc(stats[i].label) + '</span><strong>' + stats[i].done + ' / ' + stats[i].total + ' 확인</strong>' +
        (stats[i].caption ? '<em>' + esc(stats[i].caption) + '</em>' : '') + '</li>';
    }
    html += '</ul>';
    html += '<p class="pkl__foot">기준일 ' + UPDATED + ' · 액체류 100ml 이하·1L 지퍼백, 보조배터리 1인 최대 2개(2026-04-20 시행)·2027-01-01부터 100Wh 초과 반입 불가, 여권 6개월 기준을 반영했습니다. 실제 반입 여부는 항공사와 공항 보안검색 판단이 우선합니다.</p></div>';
    return html;
  }

  function groupsHTML(res, checked) {
    if (!res || !res.valid) return '';
    var map = checked || {};
    var out = '';
    for (var i = 0; i < res.groups.length; i++) {
      var gr = res.groups[i];
      var gp = progress(gr.items, map);
      out += '<div class="pkl__group" data-pkl-cat="' + esc(gr.id) + '">' +
        '<div class="pkl__head"><h3 class="pkl__gt">' + esc(gr.label) + '</h3>' +
        '<span class="pkl__gc" id="pkl-gc-' + esc(gr.id) + '">' + gp.done + ' / ' + gp.total + '</span></div>' +
        '<p class="pkl__cap">' + esc(gr.caption) + '</p><ul class="pkl__list">';
      for (var j = 0; j < gr.items.length; j++) {
        var it = gr.items[j];
        var done = !!map[it.id];
        out += '<li class="pkl__item' + (done ? ' is-done' : '') + '" data-pkl-id="' + esc(it.id) + '">' +
          '<label class="pkl__label" for="pkl-chk-' + esc(it.id) + '">' +
          '<input type="checkbox" class="pkl__check" id="pkl-chk-' + esc(it.id) + '" data-pkl-item="' + esc(it.id) + '"' + (done ? ' checked' : '') + ' />' +
          '<span class="pkl__text">' + esc(it.text) + '</span>' +
          '<span class="pkl__where pkl__where--' + esc(it.where) + '">' + esc(it.whereLabel) + '</span>' +
          '</label>' +
          (it.hint ? '<p class="pkl__hint">' + esc(it.hint) + '</p>' : '') +
          (it.custom ? '<button type="button" class="pkl__del" data-pkl-del="' + esc(it.id) + '">삭제</button>' : '') +
          '</li>';
      }
      out += '</ul></div>';
    }
    return out;
  }

  /* ================================================================ 화면 연결 */
  var state = { cond: normalizeCond(null), checked: {}, custom: [] };
  var lastRes = null;

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function setStatus(msg) {
    var node = el('pkl-copy-status');
    if (node) node.textContent = msg || '';
  }
  function store() { try { return g.localStorage || null; } catch (e) { return null; } }
  function save() {
    var s = store();
    if (!s) return;
    try { s.setItem(KEY, serializeState(state)); } catch (e) { /* 저장이 막힌 브라우저에서는 조용히 넘어갑니다. */ }
  }
  function load() {
    var s = store();
    if (!s) return null;
    try { return parseState(s.getItem(KEY)); } catch (e) { return null; }
  }

  function condInput() {
    return { region: state.cond.region, season: state.cond.season, nights: state.cond.nights, companion: state.cond.companion, custom: state.custom };
  }
  function syncDomCond() {
    var ids = ['region', 'season', 'nights', 'companion'];
    for (var i = 0; i < ids.length; i++) {
      var n = el('pkl-' + ids[i]);
      if (n) n.value = state.cond[ids[i]];
    }
  }
  function renderProgress() {
    if (!lastRes || !lastRes.valid) return;
    var p = progress(lastRes.items, state.checked);
    var fill = el('pkl-bar');
    if (fill) fill.style.width = p.pct + '%';
    var bar = el('pkl-progressbar');
    if (bar) { bar.setAttribute('aria-valuenow', String(p.pct)); bar.setAttribute('aria-valuetext', p.done + ' / ' + p.total + ' 완료'); }
    var txt = el('pkl-progress');
    if (txt) txt.textContent = p.done + ' / ' + p.total + ' 완료 (' + p.pct + '%)';
    var reset = el('pkl-reset');
    if (reset) reset.disabled = (p.done === 0);
  }
  function renderGroups() {
    var box = el('pkl-groups');
    if (box) box.innerHTML = groupsHTML(lastRes, state.checked);
  }
  function renderResult() {
    var box = el('pkl-result');
    if (box) box.innerHTML = resultHTML(lastRes, state.checked);
  }
  function renderAll() {
    lastRes = evaluate(condInput());
    renderGroups();
    renderResult();
    renderProgress();
  }
  function refreshCheckState() {
    if (!lastRes || !lastRes.valid) return;
    var box = el('pkl-groups');
    if (box) {
      var items = box.querySelectorAll('li.pkl__item');
      for (var i = 0; i < items.length; i++) {
        var id = items[i].getAttribute('data-pkl-id');
        if (state.checked[id]) items[i].classList.add('is-done');
        else items[i].classList.remove('is-done');
      }
      var stats = groupStats(lastRes, state.checked);
      for (var j = 0; j < stats.length; j++) {
        var gc = el('pkl-gc-' + stats[j].id);
        if (gc) gc.textContent = stats[j].done + ' / ' + stats[j].total;
      }
    }
    renderResult();
    renderProgress();
  }

  function onCondChange() {
    var ids = ['region', 'season', 'nights', 'companion'];
    for (var i = 0; i < ids.length; i++) {
      var n = el('pkl-' + ids[i]);
      if (n) state.cond[ids[i]] = n.value;
    }
    state.cond = normalizeCond(state.cond);
    syncDomCond();
    save();
    setStatus('');
    renderAll();
  }
  function onGroupsChange(event) {
    var t = event.target;
    if (!t || !t.getAttribute) return;
    var id = t.getAttribute('data-pkl-item');
    if (!id) return;
    var next = toggle(state.checked, id);
    state.checked = next;
    save();
    setStatus('');
    refreshCheckState();
  }
  function onGroupsClick(event) {
    var t = event.target;
    while (t && t !== event.currentTarget && !(t.getAttribute && t.getAttribute('data-pkl-del'))) t = t.parentNode;
    if (!t || !t.getAttribute) return;
    var id = t.getAttribute('data-pkl-del');
    if (!id) return;
    state.custom = removeCustom(state.custom, id);
    delete state.checked[id];
    save();
    var cmsg = el('pkl-custom-status');
    if (cmsg) cmsg.textContent = '항목을 삭제했습니다.';
    renderAll();
  }
  function onAddCustom() {
    var input = el('pkl-custom-input');
    var whereSel = el('pkl-custom-where');
    var cmsg = el('pkl-custom-status');
    var label = input ? input.value : '';
    var where = whereSel ? whereSel.value : 'checked';
    var out = addCustom(state.custom, label, where);
    if (!out.ok) { if (cmsg) cmsg.textContent = out.error; return; }
    state.custom = out.list;
    if (input) input.value = '';
    if (cmsg) cmsg.textContent = '추가했습니다 — 체크리스트 맨 아래 ‘직접 추가한 항목’에 들어갑니다.';
    save();
    renderAll();
  }
  function resetChecks() {
    state.checked = {};
    save();
    refreshCheckState();
    var cmsg = el('pkl-copy-status');
    if (cmsg) cmsg.textContent = '체크를 모두 지웠습니다.';
  }
  function copySummary() {
    var text = summaryText(condInput(), state.checked);
    function done(ok) {
      var node = el('pkl-copy-status');
      if (node) node.textContent = ok ? '짐 싸기 체크리스트를 복사했습니다.' : '복사가 막혔습니다. 체크리스트를 길게 눌러 직접 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }
  function shareSummary() {
    var text = summaryText(condInput(), state.checked);
    function done(result) {
      var node = el('pkl-copy-status');
      if (!node) return;
      if (result === 'shared') node.textContent = '공유 창을 열었습니다.';
      else if (result === 'cancel') node.textContent = '';
      else if (result === 'copied') node.textContent = '공유 기능이 없는 브라우저라 체크리스트를 복사했습니다.';
      else node.textContent = '공유하지 못했습니다. 체크리스트를 길게 눌러 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '이륙보드 해외여행 짐 싸기 체크리스트', text: text }, done);
    else copySummary();
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('pkl-form')) return;
    var saved = load();
    if (saved) { state.cond = saved.cond; state.checked = saved.checked; state.custom = saved.custom; }
    syncDomCond();
    var ids = ['region', 'season', 'nights', 'companion'];
    for (var i = 0; i < ids.length; i++) {
      var n = el('pkl-' + ids[i]);
      if (n) n.addEventListener('change', onCondChange);
    }
    var groups = el('pkl-groups');
    if (groups) {
      groups.addEventListener('change', onGroupsChange);
      groups.addEventListener('click', onGroupsClick);
    }
    var addBtn = el('pkl-custom-add');
    if (addBtn) addBtn.addEventListener('click', onAddCustom);
    var input = el('pkl-custom-input');
    if (input) input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); onAddCustom(); } });
    var copyBtn = el('pkl-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('pkl-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('pkl-reset'); if (resetBtn) resetBtn.addEventListener('click', resetChecks);
    var form = el('pkl-form');
    if (form) form.addEventListener('submit', function (ev) { ev.preventDefault(); });
    renderAll();
  }

  g.AirPickPackingList = {
    UPDATED: UPDATED,
    KEY: KEY,
    VERSION: VERSION,
    MIN_NIGHTS: MIN_NIGHTS,
    MAX_NIGHTS: MAX_NIGHTS,
    MAX_CUSTOM: MAX_CUSTOM,
    LABEL_MAX: LABEL_MAX,
    DEFAULTS: DEFAULTS,
    FACTS: FACTS,
    REGIONS: REGIONS,
    SEASONS: SEASONS,
    COMPANIONS: COMPANIONS,
    WHERES: WHERES,
    CATS: CATS,
    ITEMS: ITEMS,
    regionById: regionById,
    seasonById: seasonById,
    companionById: companionById,
    catById: catById,
    whereById: whereById,
    whereLabel: whereLabel,
    itemById: itemById,
    evaluate: evaluate,
    whereCounts: whereCounts,
    progress: progress,
    groupStats: groupStats,
    toggle: toggle,
    sanitizeCustom: sanitizeCustom,
    nextCustomId: nextCustomId,
    addCustom: addCustom,
    removeCustom: removeCustom,
    normalizeCond: normalizeCond,
    parseState: parseState,
    serializeState: serializeState,
    summaryText: summaryText,
    esc: esc,
    resultHTML: resultHTML,
    groupsHTML: groupsHTML
  };
  g.PackingListUI = {
    init: init,
    render: renderAll,
    state: state,
    currentResult: function () { return lastRes; },
    resetChecks: resetChecks,
    copySummary: copySummary,
    shareSummary: shareSummary,
    onAddCustom: onAddCustom,
    onCondChange: onCondChange
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
