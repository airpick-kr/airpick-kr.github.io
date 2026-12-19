/* =========================================================================
   에어픽(AirPick) · 기내·위탁 수하물 빠른 검색기
   -------------------------------------------------------------------------
   · 순수 데이터·검색 로직(Baggage)과 화면 연결(BaggageUI)을 나눠 둡니다.
     데이터와 검색만 tests/baggage.test.js 에서 그대로 검증합니다.
   · 기준(2026-12-17 확인)
       - 인천국제공항공사 「제한물품」·「기내반입 물품 허용 기준」
         (액체·분무·젤류: 1개 용기 100ml 이하, 1인 1L 투명 지퍼백 1개, 국내선 제한 없음)
       - 국토교통부·ICAO 항공위험물운송기술지침(Doc 9284) 부록 1 (2026-03-27 승인,
         2026-04-20 국내 시행): 보조배터리는 기내 휴대만, 1인 2개, 개당 160Wh 이하,
         100Wh 초과~160Wh 이하는 항공사 승인, 기내 충전·사용 금지
       - 인천공항 제한물품 안내: 라이터·성냥은 1인 1개 몸에 소지(위탁 불가),
         전자담배는 기내 휴대만, 창·도검류·공구류는 위탁만
       - 국토교통부 「휴대 vs 위탁 수하물 상식」: 무선 고데기는 배터리 분리형이면
         본체 위탁·배터리 기내, 일체형은 물리적 차단장치가 있을 때 기내 휴대
   · 항공사·노선·도착국에 따라 더 엄격한 기준이 있을 수 있으므로, 결과마다
     '항공사 확인' 안내를 함께 보여 줍니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var CATEGORIES = [
    { id: 'battery', label: '배터리·전자기기' },
    { id: 'liquid', label: '액체·화장품' },
    { id: 'food', label: '음식·건강' },
    { id: 'smoke', label: '담배·라이터' },
    { id: 'tool', label: '공구·날카로운 물건' },
    { id: 'medicine', label: '의약품' },
    { id: 'gear', label: '여행용품' }
  ];

  var YES = 'yes';
  var NO = 'no';
  var COND = 'cond';

  var ITEMS = [
    /* ---------------------------------------------------- 배터리·전자기기 */
    {
      id: 'powerbank-100', name: '보조배터리 (100Wh 이하)', category: 'battery',
      aliases: ['보조 배터리', '파워뱅크', 'power bank', '배터리', '충전기', '20000mAh', '10000mAh'],
      carry: YES, checked: NO,
      note: '기내 휴대만 가능하고 1인 2개까지입니다(2026년 4월 20일 ICAO·국토부 기준). 용량은 개당 160Wh 이하만 반입할 수 있고, 100Wh를 넘으면 항공사 승인이 필요합니다. 단락(합선) 방지를 위해 단자를 절연테이프나 개별 파우치로 막고, 머리 위 선반이 아니라 몸이나 좌석 앞주머니에 보관하세요. 기내에서 충전하거나 다른 기기를 충전하는 데 쓰면 안 됩니다.'
    },
    {
      id: 'powerbank-160', name: '보조배터리 (100Wh 초과~160Wh 이하)', category: 'battery',
      aliases: ['보조 배터리', '파워뱅크', '대용량 배터리', '160Wh', '43000mAh'],
      carry: COND, checked: NO,
      note: '항공사 사전 승인을 받아야 하고 1인 2개 한도에 포함됩니다. 160Wh(약 43,000mAh)를 넘으면 기내·위탁 모두 반입할 수 없습니다. 용량은 mAh × 3.7V ÷ 1000으로 계산합니다.'
    },
    {
      id: 'powerbank-over', name: '보조배터리 (160Wh 초과)', category: 'battery',
      aliases: ['캠핑 배터리', '대용량 파워뱅크', '200Wh', '50000mAh'],
      carry: NO, checked: NO,
      note: '160Wh를 넘는 보조배터리는 기내·위탁 모두 반입이 금지됩니다. 캠핑용 대형 배터리·전동공구 배터리도 같은 기준입니다.'
    },
    {
      id: 'laptop', name: '노트북', category: 'battery',
      aliases: ['랩탑', '맥북', '그램', '컴퓨터', '노트북 배터리'],
      carry: YES, checked: YES,
      note: '기내·위탁 모두 가능하지만 파손·분실 위험이 있어 기내 휴대를 권장합니다. 위탁할 때는 전원을 완전히 끄고, 배터리 분리형은 배터리를 빼서 기내로 가져가세요.'
    },
    {
      id: 'tablet', name: '태블릿·스마트폰', category: 'battery',
      aliases: ['아이패드', '갤럭시탭', '휴대폰', '핸드폰', '스마트폰'],
      carry: YES, checked: YES,
      note: '기내·위탁 모두 가능합니다. 위탁 시 전원을 끄고 보호 케이스에 넣으세요. 기기 본체에 내장된 배터리는 보조배터리 2개 개수 제한에 포함되지 않습니다.'
    },
    {
      id: 'camera', name: '카메라·액션캠', category: 'battery',
      aliases: ['dslr', '미러리스', '고프로', '액션캠', '카메라 배터리'],
      carry: YES, checked: YES,
      note: '본체는 기내·위탁 모두 가능합니다. 여분 배터리는 반드시 기내로 가져가고, 100Wh를 넘는 교체용 배터리는 항공사 승인 대상입니다.'
    },
    {
      id: 'toothbrush', name: '전동칫솔', category: 'battery',
      aliases: ['전동 칫솔', '칫솔', '구강 세정기', '워터픽'],
      carry: YES, checked: YES,
      note: '리튬배터리 내장 제품은 위탁할 때 전원을 차단하세요. 배터리 분리형은 배터리를 기내로 가져가야 합니다.'
    },
    {
      id: 'hairiron-wireless-fixed', name: '무선 헤어고데기 (배터리 일체형)', category: 'battery',
      aliases: ['고데기', '헤어고데기', '헤어아이언', '매직기', '무선 고데기', '배터리 고데기'],
      carry: COND, checked: NO,
      note: '리튬배터리가 일체형이라 위탁할 수 없습니다. 물리적인 배터리 차단장치가 있는 제품만 기내 휴대가 허용되며, 기내에서 사용·충전은 금지입니다. 제품 설명서와 항공사 안내를 확인하세요.'
    },
    {
      id: 'hairiron-wireless-detach', name: '무선 헤어고데기 (배터리 분리형)', category: 'battery',
      aliases: ['고데기', '헤어고데기', '헤어아이언', '매직기', '분리형 고데기'],
      carry: COND, checked: COND,
      note: '배터리를 완전히 분리하면 본체는 위탁할 수 있고, 배터리는 반드시 기내로 가져가야 합니다. 배터리 단자를 절연하고 보조배터리 2개 한도에 포함되는지 항공사에 확인하세요.'
    },
    {
      id: 'hairiron-wired', name: '유선 헤어고데기·드라이기', category: 'battery',
      aliases: ['고데기', '유선 고데기', '헤어드라이기', '드라이어', '고데기 유선'],
      carry: YES, checked: YES,
      note: '배터리가 없는 유선 제품은 기내·위탁 모두 가능합니다. 다만 기내에서는 사용할 수 없고, 110/220V 전압과 플러그 모양을 미리 확인하세요.'
    },
    {
      id: 'drone', name: '드론', category: 'battery',
      aliases: ['드론', 'dji', '매빅', '촬영 장비'],
      carry: COND, checked: COND,
      note: '본체는 위탁할 수 있지만 리튬 배터리는 기내로만 가져가야 합니다. 항공사마다 배터리 개수·용량 제한이 더 엄격할 수 있고, 국가별 드론 반입 규정도 따로 확인해야 합니다.'
    },
    {
      id: 'handwarmer', name: '충전식 손난로', category: 'battery',
      aliases: ['손난로', '핫팩', '전기 손난로', '보조배터리 손난로'],
      carry: YES, checked: NO,
      note: '리튬배터리 내장 충전식은 기내 휴대만 가능합니다. 일회용 철가루 핫팩은 위험물은 아니지만 항공사별로 반입을 제한하는 경우가 있어 확인이 필요합니다.'
    },
    {
      id: 'razor-electric', name: '전기면도기', category: 'battery',
      aliases: ['면도기', '전기 면도기', '쉐이버'],
      carry: YES, checked: YES,
      note: '기내·위탁 모두 가능합니다. 안전면도기(일체형)도 기내에 들고 탈 수 있습니다.'
    },

    /* ------------------------------------------------------- 액체·화장품 */
    {
      id: 'liquid-100', name: '액체류 (100ml 이하 용기)', category: 'liquid',
      aliases: ['액체', '액체류', '지퍼백', '1L 지퍼백', '화장품', '스킨', '로션'],
      carry: YES, checked: YES,
      note: '개별 용기 100ml 이하 제품을 1L 이하 투명 지퍼백(20.5×20.5cm 또는 15×25cm) 1개에 담아야 합니다. 1인 1개만 허용되고 국내선은 제한이 없습니다.'
    },
    {
      id: 'liquid-over', name: '액체류 (100ml 초과 용기)', category: 'liquid',
      aliases: ['큰 화장품', '200ml 로션', '500ml', '샴푸 대용량', '스프레이'],
      carry: NO, checked: YES,
      note: '기준은 남은 양이 아니라 용기에 표시된 용량입니다. 200ml 병에 조금 남아 있어도 기내 반입이 안 되고 위탁해야 합니다. 위탁은 용량 제한이 없습니다.'
    },
    {
      id: 'cosmetics-200', name: '스킨·로션 (200ml)', category: 'liquid',
      aliases: ['스킨', '로션', '에센스', '크림', '화장품'],
      carry: NO, checked: YES,
      note: '100ml를 넘는 용기는 기내 불가입니다. 여행용 공병(100ml 이하)에 덜어 담으면 기내 지퍼백에 넣어 들고 탈 수 있습니다.'
    },
    {
      id: 'toothpaste', name: '치약 (120g)', category: 'liquid',
      aliases: ['치약', '구강용품', '120g'],
      carry: NO, checked: YES,
      note: '치약은 젤류로 분류되어 용기 100g(100ml) 이하만 기내 지퍼백에 담을 수 있습니다. 120g짜리는 위탁하거나 여행용으로 바꾸세요.'
    },
    {
      id: 'shampoo', name: '샴푸·린스 (100ml 이하)', category: 'liquid',
      aliases: ['샴푸', '린스', '컨디셔너', '바디워시'],
      carry: YES, checked: YES,
      note: '100ml 이하 용기면 지퍼백에 담아 기내로, 대용량은 위탁으로 보내세요.'
    },
    {
      id: 'perfume', name: '향수 (100ml 이하)', category: 'liquid',
      aliases: ['향수', '퍼퓸', '100ml'],
      carry: YES, checked: YES,
      note: '100ml 이하만 기내 지퍼백에 담아 반입할 수 있습니다(입국 면세도 100ml). 100ml를 넘으면 위탁하세요.'
    },
    {
      id: 'perfume-dutyfree', name: '면세 향수·주류 (STEB 봉인봉투)', category: 'liquid',
      aliases: ['면세 향수', '면세 주류', 'steb', '봉인봉투', '면세점 술'],
      carry: YES, checked: YES,
      note: '면세점에서 산 액체류를 영수증과 함께 STEB 봉인봉투에 담아 밀봉하면 용량과 관계없이 기내 반입이 가능합니다. 최종 목적지 항공기 탑승 전까지 개봉하면 안 됩니다.'
    },
    {
      id: 'dutyfree-liquid', name: '면세점 액체류·주류 (STEB 봉인봉투)', category: 'liquid',
      aliases: ['면세점 액체류', 'steb', '봉인봉투', '면세 주류', '면세점 술', '면세 화장품', '탬퍼에비던트', '환승 액체류'],
      carry: YES, checked: YES,
      note: '면세점에서 산 100ml 초과 액체류(술·향수·화장품)는 영수증과 함께 STEB(Security Tamper-Evident Bag) 봉인봉투에 밀봉하면 용량과 관계없이 기내 반입이 가능합니다. 봉투는 보통 구매 면세점에서 무료로 주며, 한 번 열거나 찢어지면 환승·최종 목적지 탑승 때 압수될 수 있습니다. 영수증을 봉투 안에 넣고 최종 목적지까지 개봉하지 마세요.'
    },
    {
      id: 'spray', name: '헤어스프레이 (200ml)', category: 'liquid',
      aliases: ['스프레이', '헤어스프레이', '부탄 스프레이', '헤어 무스'],
      carry: NO, checked: COND,
      note: '기내는 100ml 이하만 가능합니다. 위탁은 인화성이 없는 스프레이에 한해 1개 500ml·총 2L 이내로 제한됩니다.'
    },
    {
      id: 'handsanitizer', name: '손소독제 (100ml)', category: 'liquid',
      aliases: ['손소독제', '알코올', '소독제', '젤'],
      carry: YES, checked: YES,
      note: '알코올 70% 이하 제품을 100ml 이하로 지퍼백에 담으면 기내 반입이 가능합니다.'
    },
    {
      id: 'sunscreen', name: '선크림 (100ml)', category: 'liquid',
      aliases: ['선크림', '자외선차단제', '선스프레이'],
      carry: YES, checked: YES,
      note: '100ml 이하 용기면 기내 지퍼백에 담아 반입할 수 있습니다.'
    },

    /* --------------------------------------------------------- 음식·건강 */
    {
      id: 'kimchi', name: '김치', category: 'food',
      aliases: ['김치', '포기김치', '겉절이', '반찬'],
      carry: NO, checked: YES,
      note: '국제선 기내는 100ml 이하 용기에 담아 지퍼백에 넣은 것만 가능합니다. 위탁은 용량 제한 없이 가능하지만 누액·냄새가 새지 않게 이중 포장하고, 항공사에 위탁 가능 여부를 확인하세요.'
    },
    {
      id: 'gochujang', name: '고추장', category: 'food',
      aliases: ['고추장', '된장', '장류', '쌈장', '양념'],
      carry: NO, checked: YES,
      note: '젤류로 분류됩니다. 기내는 100ml 이하 용기만 지퍼백에 담을 수 있고, 위탁은 가능합니다. 초피·액체류와 함께 비닐로 밀봉하세요.'
    },
    {
      id: 'canned', name: '통조림 (참치·과일·스팸 등)', category: 'food',
      aliases: ['통조림', '참치캔', '스팸', '캔', '병조림', '기내 통조림', '罐头'],
      carry: YES, checked: YES,
      note: '고체·밀봉 캔 제품은 항공 보안상 기내·위탁 모두 가능합니다. 다만 육류·가금류 통조림(스팸 등)은 호주·뉴질랜드·미국 등 도착 국가의 검역 규정에 따라 반입이 금지될 수 있으니 도착지 검역 안내를 확인하세요. 내용물이 많은 캔은 파손에 대비해 위탁을 권장합니다.'
    },
    {
      id: 'jeotgal', name: '젓갈·액젓', category: 'food',
      aliases: ['젓갈', '액젓', '새우젓', '멸치액젓'],
      carry: NO, checked: YES,
      note: '액체류로 분류되어 기내는 100ml 이하만 가능합니다. 위탁 시 밀봉 용기와 이중 비닐 포장이 필요합니다.'
    },
    {
      id: 'cupramen', name: '컵라면·가공식품', category: 'food',
      aliases: ['라면', '컵라면', '인스턴트', '가공식품'],
      carry: YES, checked: YES,
      note: '가루 스프는 괜찮지만 액체 스프·건더기 액이 100ml를 넘으면 기내 반입이 제한됩니다. 위탁은 자유롭습니다.'
    },
    {
      id: 'ginseng', name: '홍삼 스틱 (10ml)', category: 'food',
      aliases: ['홍삼', '홍삼스틱', '건강식품', '한약'],
      carry: YES, checked: YES,
      note: '액상이 든 소용량 스틱은 지퍼백에 담아 기내로 가져갈 수 있습니다. 100ml를 넘는 병은 위탁하세요. 가루·알약 형태는 제한이 없습니다.'
    },
    {
      id: 'snack', name: '견과류·과자', category: 'food',
      aliases: ['견과류', '과자', '스낵', '마른 안주'],
      carry: YES, checked: YES,
      note: '고체 식품은 기내·위탁 모두 가능합니다. 다만 견과류·육류 가공품은 도착 국가의 검역 규정을 따로 확인하세요.'
    },
    {
      id: 'water', name: '생수·음료 (500ml)', category: 'food',
      aliases: ['물', '생수', '음료', '커피', '주스'],
      carry: NO, checked: YES,
      note: '보안검색 전에 산 물·음료는 국제선 기내로 가져갈 수 없습니다(국내선은 제한 없음). 면세구역 안에서 산 음료는 탑승할 때까지 마시거나 버려야 합니다.'
    },
    {
      id: 'icepack', name: '아이스팩·젤팩', category: 'food',
      aliases: ['아이스팩', '젤팩', '보냉', '얼음'],
      carry: NO, checked: YES,
      note: '100ml를 넘는 젤 형태는 기내 반입이 안 됩니다. 위탁은 가능하며, 액체가 새지 않게 포장하세요.'
    },

    /* ------------------------------------------------------- 담배·라이터 */
    {
      id: 'cigarette', name: '담배 (궐련 1보루)', category: 'smoke',
      aliases: ['담배', '궐련', '보루', '기호품'],
      carry: YES, checked: COND,
      note: '기내 휴대는 가능하지만 사용은 금지입니다. 위탁은 항공사·도착국 규정에 따라 다르므로 확인이 필요합니다. 입국 면세는 200개비입니다.'
    },
    {
      id: 'ecig', name: '전자담배 (액상형·궐련형)', category: 'smoke',
      aliases: ['전자담배', '액상형', '궐련형', '아이코스', '릴', '베이프'],
      carry: YES, checked: NO,
      note: '위탁 수하물로 보낼 수 없고 기내 휴대만 가능합니다. 기내에서 사용·충전은 금지이며, 액상은 100ml 이하 용기만 지퍼백에 담을 수 있습니다.'
    },
    {
      id: 'ecig-liquid', name: '전자담배 액상', category: 'smoke',
      aliases: ['액상', '전자담배 액상', '리퀴드', '니코틴 액상'],
      carry: YES, checked: YES,
      note: '100ml 이하 용기는 기내 지퍼백에 담아 반입할 수 있고 위탁도 가능합니다. 누액 방지를 위해 밀봉하세요.'
    },
    {
      id: 'lighter', name: '라이터 (휴대용)', category: 'smoke',
      aliases: ['라이터', '일회용 라이터', '불', '담뱃불'],
      carry: YES, checked: NO,
      note: '1인 1개까지 몸에 지녀 기내로 가져갈 수 있습니다. 위탁 수하물에는 넣을 수 없고, 토치형·제트라이터는 1개라도 반입이 금지됩니다.'
    },
    {
      id: 'matches', name: '성냥 (안전성냥)', category: 'smoke',
      aliases: ['성냥', '안전성냥', 'match'],
      carry: YES, checked: NO,
      note: '1인 1개(1갑)까지 몸에 소지하고 기내로 가져갈 수 있습니다. 위탁은 불가하며, 저절로 불이 붙는 성냥은 금지입니다.'
    },
    {
      id: 'torch-lighter', name: '토치·제트 라이터', category: 'smoke',
      aliases: ['토치', '제트라이터', '토치라이터', '부탄토치'],
      carry: NO, checked: NO,
      note: '토치형·제트라이터는 1개라도 기내·위탁 모두 반입이 금지됩니다.'
    },
    {
      id: 'butane', name: '부탄가스·라이터 가스', category: 'smoke',
      aliases: ['부탄가스', '가스', '라이터 가스', '캠핑 가스'],
      carry: NO, checked: NO,
      note: '인화성 가스는 기내·위탁 모두 반입 금지입니다. 캠핑용 가스통도 같은 기준입니다.'
    },

    /* ------------------------------------------------ 공구·날카로운 물건 */
    {
      id: 'cutter', name: '커터칼·과도', category: 'tool',
      aliases: ['커터칼', '칼', '과도', '식칼', '문구칼'],
      carry: NO, checked: YES,
      note: '창·도검류는 기내 반입이 금지되고 위탁만 가능합니다. 둥근 날 버터칼과 안전면도기는 예외적으로 기내 반입이 허용됩니다.'
    },
    {
      id: 'tools', name: '공구 (망치·렌치·드라이버)', category: 'tool',
      aliases: ['공구', '망치', '렌치', '드라이버', '펜치', '전동드라이버'],
      carry: NO, checked: YES,
      note: '공구류는 기내 반입이 금지되고 위탁만 가능합니다. 배터리가 내장된 전동공구는 배터리를 분리해 기내로 가져가세요.'
    },
    {
      id: 'scissors', name: '가위 (문구용)', category: 'tool',
      aliases: ['가위', '문구가위', '손톱가위'],
      carry: NO, checked: YES,
      note: '인천공항 제한물품 안내에서 창·도검류로 분류되어 기내 반입이 제한됩니다. 손톱가위처럼 아주 작은 제품도 보안검색원 판단에 따라 달라질 수 있어 위탁을 권장합니다.'
    },
    {
      id: 'tentpeg', name: '텐트 말뚝·팩', category: 'tool',
      aliases: ['텐트', '말뚝', '팩', '캠핑 장비'],
      carry: NO, checked: YES,
      note: '금속 말뚝·팩은 기내 반입이 금지되고 위탁만 가능합니다. 텐트 본체는 위탁 수하물로 보내세요.'
    },
    {
      id: 'golfclub', name: '골프채', category: 'tool',
      aliases: ['골프', '골프채', '클럽', '스포츠 장비'],
      carry: NO, checked: YES,
      note: '스포츠 장비는 위탁으로 보내야 합니다. 항공사별 위탁 규정과 추가 요금을 확인하고, 보호 케이스를 사용하세요.'
    },
    {
      id: 'fishhook', name: '낚싯바늘·낚싯대', category: 'tool',
      aliases: ['낚시', '낚싯바늘', '낚싯대', '바늘'],
      carry: NO, checked: YES,
      note: '낚싯바늘은 기내 반입이 제한되고 위탁만 가능합니다. 낚싯대는 항공사별 스포츠 장비 규정을 확인하세요.'
    },
    {
      id: 'tripod', name: '삼각대', category: 'tool',
      aliases: ['삼각대', '카메라 삼각대', '촬영 장비', '모노포드'],
      carry: COND, checked: YES,
      note: '접이식 삼각대는 기내 반입이 가능하지만, 크기·무게가 기내 수하물 기준을 넘거나 보안검색에서 둔기로 판단되면 위탁해야 합니다. 촬영 장비는 위탁을 권장합니다.'
    },
    {
      id: 'selfiestick', name: '셀카봉', category: 'tool',
      aliases: ['셀카봉', '삼각대 셀카봉', '모노포드'],
      carry: COND, checked: YES,
      note: '접었을 때 기내 수하물 규격 안이면 들고 탈 수 있습니다. 배터리가 내장된 제품은 전원을 차단하고, 기내 사용은 금지입니다.'
    },
    {
      id: 'umbrella', name: '우산 (장우산)', category: 'tool',
      aliases: ['우산', '장우산', '양산'],
      carry: COND, checked: YES,
      note: '접이식 우산은 보통 기내 반입이 가능하지만, 긴 장우산은 보안검색 판단에 따라 제한될 수 있어 위탁을 권장합니다.'
    },

    /* ---------------------------------------------------------- 의약품 */
    {
      id: 'pills', name: '알약·상비약', category: 'medicine',
      aliases: ['약', '알약', '상비약', '감기약', '소화제'],
      carry: YES, checked: YES,
      note: '기내·위탁 모두 가능합니다. 처방전이나 약 봉투를 함께 두면 보안검색이 빠르고, 도착 국가의 반입 규정도 확인하세요.'
    },
    {
      id: 'liquid-medicine', name: '액체 의약품 (100ml 초과)', category: 'medicine',
      aliases: ['물약', '시럽', '액체 약', '의약품'],
      carry: COND, checked: YES,
      note: '의사 소견서나 처방전을 지참하면 여행 중 필요한 양만 기내에 반입할 수 있습니다. 여분은 위탁하세요.'
    },
    {
      id: 'insulin', name: '인슐린·주사기', category: 'medicine',
      aliases: ['인슐린', '주사기', '주사바늘', '당뇨'],
      carry: COND, checked: YES,
      note: '의료용 주사기·침은 기내·위탁 모두 가능합니다. 100ml를 넘는 액체 의약품은 처방전·의사 소견서가 필요하고, 기내에서 쓸 양만 꺼내세요.'
    },

    /* --------------------------------------------------------- 여행용품 */
    {
      id: 'stroller', name: '유모차', category: 'gear',
      aliases: ['유모차', '아기', '베이비'],
      carry: COND, checked: YES,
      note: '탑승구까지 끌고 가서 맡기는 게이트 체크가 일반적입니다. 접이 크기와 항공사별 규정을 확인하세요.'
    },
    {
      id: 'carseat', name: '카시트', category: 'gear',
      aliases: ['카시트', '아기 의자', '부스터'],
      carry: COND, checked: YES,
      note: '기내 좌석에 설치하려면 항공사 승인이 필요합니다. 위탁할 경우 파손되지 않게 포장하세요.'
    },
    {
      id: 'trekkingpole', name: '등산스틱', category: 'gear',
      aliases: ['등산스틱', '스틱', '트레킹폴'],
      carry: NO, checked: YES,
      note: '둔기로 분류되어 기내 반입이 제한되고 위탁만 가능합니다.'
    },
    {
      id: 'bottle', name: '빈 물병·텀블러', category: 'gear',
      aliases: ['물병', '텀블러', '보온병', '빈 병'],
      carry: YES, checked: YES,
      note: '비어 있으면 기내로 가져갈 수 있습니다. 보안검색대 통과 후 급수대에서 물을 받아 쓰세요.'
    }
  ];

  /* ------------------------------------------------- 주제별 빠른 필터 */
  /* 브리프의 7개 주제(보조배터리·액체류·STEB·전자담배·고데기·김치/통조림·삼각대/우산).
     품목은 기존 7개 카테고리에도 그대로 남아 있고, 주제 필터와 교차해서 쓸 수 있습니다. */
  var TOPICS = [
    { id: 'power', label: '보조배터리·리튬배터리', hint: '100Wh/160Wh · 단락방지', ids: [
      'powerbank-100', 'powerbank-160', 'powerbank-over', 'laptop', 'tablet', 'camera', 'toothbrush', 'handwarmer', 'drone'
    ] },
    { id: 'liquid', label: '액체류 100ml·1L 지퍼백', hint: '1개 용기 100ml 이하 · 1인 1L 지퍼백', ids: [
      'liquid-100', 'liquid-over', 'cosmetics-200', 'toothpaste', 'shampoo', 'perfume', 'spray', 'handsanitizer', 'sunscreen', 'icepack', 'liquid-medicine'
    ] },
    { id: 'steb', label: '면세점 액체류 STEB', hint: '봉인봉투 · 환승까지 개봉 금지', ids: [
      'dutyfree-liquid', 'perfume-dutyfree'
    ] },
    { id: 'smoke', label: '전자담배·라이터', hint: '기내 휴대만 · 1인 1개', ids: [
      'cigarette', 'ecig', 'ecig-liquid', 'lighter', 'matches', 'torch-lighter', 'butane'
    ] },
    { id: 'hairiron', label: '고데기 (무선 vs 유선)', hint: '배터리 일체형·분리형·유선 구분', ids: [
      'hairiron-wireless-fixed', 'hairiron-wireless-detach', 'hairiron-wired'
    ] },
    { id: 'food', label: '김치·고추장·통조림', hint: '젤류는 위탁 · 통조림은 검역 확인', ids: [
      'kimchi', 'gochujang', 'canned', 'jeotgal', 'cupramen'
    ] },
    { id: 'gear', label: '삼각대·우산', hint: '기내 조건부 · 위탁 가능', ids: [
      'tripod', 'selfiestick', 'umbrella', 'trekkingpole'
    ] }
  ];

  /* 품목별 핵심 주의사항 배지 (카드에 한 줄로 표시) */
  var WARN_INFO = {
    'powerbank-100': '1인 2개 · 단락방지 · 기내 휴대만',
    'powerbank-160': '항공사 승인 · 1인 2개 · 단락방지',
    'powerbank-over': '160Wh 초과 반입 금지',
    'laptop': '기내 휴대 권장 · 전원 끄기',
    'tablet': '기내 휴대 권장 · 전원 끄기',
    'camera': '여분 배터리는 기내로',
    'toothbrush': '배터리 분리형은 기내로',
    'hairiron-wireless-fixed': '일체형 위탁 불가 · 차단장치 시 기내',
    'hairiron-wireless-detach': '배터리 분리 시 본체 위탁 가능',
    'hairiron-wired': '기내 사용 금지 · 전압 확인',
    'drone': '배터리 기내 · 국가별 규정 확인',
    'handwarmer': '충전식은 기내 휴대만',
    'razor-electric': '기내·위탁 모두 가능',
    'liquid-100': '100ml 이하 · 1L 지퍼백 1개',
    'liquid-over': '표시 용량 100ml 초과 · 위탁',
    'cosmetics-200': '100ml 초과 · 공병으로 덜어 담기',
    'toothpaste': '100g(100ml) 초과 · 위탁',
    'shampoo': '100ml 이하만 지퍼백',
    'perfume': '100ml 이하 지퍼백 · 면세도 100ml',
    'perfume-dutyfree': 'STEB 봉인봉투 밀봉 · 개봉 금지',
    'dutyfree-liquid': 'STEB 봉인봉투 밀봉 · 개봉 금지',
    'spray': '기내 100ml 이하 · 위탁 500ml 이내',
    'handsanitizer': '알코올 70% 이하 · 100ml 이하',
    'sunscreen': '100ml 이하 지퍼백',
    'kimchi': '국제선 기내 불가 · 이중 포장 위탁',
    'gochujang': '젤류 · 100ml 초과 기내 불가',
    'canned': '육류 통조림은 도착국 검역 확인',
    'jeotgal': '액체류 · 위탁 시 이중 밀봉',
    'cupramen': '액체 스프 100ml 초과 주의',
    'ginseng': '액상은 100ml 이하 지퍼백',
    'snack': '도착국 검역 규정 확인',
    'water': '보안검색 전 구매분 기내 불가',
    'icepack': '100ml 초과 젤 기내 불가 · 위탁',
    'cigarette': '기내 사용 금지 · 입국 면세 200개비',
    'ecig': '기내 휴대만 · 사용·충전 금지',
    'ecig-liquid': '100ml 이하 지퍼백',
    'lighter': '1인 1개 몸에 소지 · 위탁 불가',
    'matches': '1인 1개(1갑) · 위탁 불가',
    'torch-lighter': '토치·제트라이터 반입 금지',
    'butane': '인화성 가스 · 기내·위탁 금지',
    'cutter': '기내 불가 · 위탁만',
    'tools': '기내 불가 · 위탁만',
    'scissors': '기내 제한 · 위탁 권장',
    'tentpeg': '기내 불가 · 위탁만',
    'golfclub': '위탁만 · 추가 요금 확인',
    'fishhook': '기내 제한 · 위탁만',
    'tripod': '접이식은 기내 가능 · 크면 위탁',
    'selfiestick': '기내 사용 금지 · 배터리 차단',
    'umbrella': '장우산은 위탁 권장',
    'pills': '처방전·약 봉투 지참 권장',
    'liquid-medicine': '처방전·소견서 시 기내 가능',
    'insulin': '의료용 주사기 · 처방전 지참',
    'stroller': '게이트 체크 · 접이 크기 확인',
    'carseat': '기내 좌석은 항공사 승인',
    'trekkingpole': '기내 불가 · 위탁만',
    'bottle': '비어 있으면 기내 가능'
  };

  function topicById(id) {
    for (var i = 0; i < TOPICS.length; i++) if (TOPICS[i].id === id) return TOPICS[i];
    return null;
  }

  function topicIds(id) {
    var topic = topicById(id);
    return topic ? topic.ids : null;
  }

  function countByTopic() {
    var counts = {};
    for (var t = 0; t < TOPICS.length; t++) counts[TOPICS[t].id] = TOPICS[t].ids.length;
    return counts;
  }

  function warnOf(item) {
    if (!item) return '';
    return item.warn || WARN_INFO[item.id] || '';
  }

  function normalize(text) {
    return String(text || '').toLowerCase().replace(/[\s\-_·/]/g, '');
  }

  function categoryOf(id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i];
    }
    return null;
  }

  function itemById(id) {
    for (var i = 0; i < ITEMS.length; i++) {
      if (ITEMS[i].id === id) return ITEMS[i];
    }
    return null;
  }

  function haystackOf(item) {
    if (!item) return '';
    var parts = [item.name].concat(item.aliases || []);
    return normalize(parts.join(' '));
  }

  /* 검색어를 공백으로 나눠 모두 들어 있는 항목만 남깁니다. */
  function search(options) {
    var opts = options || {};
    var category = opts.category && opts.category !== 'all' ? opts.category : '';
    var topic = opts.topic && opts.topic !== 'all' ? opts.topic : '';
    var ids = topic ? topicIds(topic) : null;
    if (topic && !ids) return [];
    var tokens = normalize(opts.query).split(/\s+/).filter(function (token) { return !!token; });
    var list = [];
    for (var i = 0; i < ITEMS.length; i++) {
      var item = ITEMS[i];
      if (category && item.category !== category) continue;
      if (ids && ids.indexOf(item.id) === -1) continue;
      if (tokens.length) {
        var hay = haystackOf(item);
        var matched = true;
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) === -1) { matched = false; break; }
        }
        if (!matched) continue;
      }
      list.push(item);
    }
    return list;
  }

  /* 카테고리 순서대로 묶어 화면에서 소제목을 붙일 수 있게 합니다. */
  function groupByCategory(items) {
    var groups = [];
    for (var c = 0; c < CATEGORIES.length; c++) {
      var group = { category: CATEGORIES[c], items: [] };
      for (var i = 0; i < (items || []).length; i++) {
        if (items[i].category === CATEGORIES[c].id) group.items.push(items[i]);
      }
      if (group.items.length) groups.push(group);
    }
    return groups;
  }

  function statusLabel(value) {
    if (value === YES) return '가능';
    if (value === NO) return '불가';
    return '조건부';
  }

  function statusClass(value) {
    if (value === YES) return 'is-yes';
    if (value === NO) return 'is-no';
    return 'is-cond';
  }

  function countByCategory() {
    var counts = { all: ITEMS.length };
    for (var c = 0; c < CATEGORIES.length; c++) counts[CATEGORIES[c].id] = 0;
    for (var i = 0; i < ITEMS.length; i++) {
      if (counts[ITEMS[i].category] !== undefined) counts[ITEMS[i].category] += 1;
    }
    return counts;
  }

  var api = {
    CATEGORIES: CATEGORIES,
    TOPICS: TOPICS,
    ITEMS: ITEMS,
    YES: YES,
    NO: NO,
    COND: COND,
    normalize: normalize,
    categoryOf: categoryOf,
    itemById: itemById,
    search: search,
    groupByCategory: groupByCategory,
    statusLabel: statusLabel,
    statusClass: statusClass,
    countByCategory: countByCategory,
    topicById: topicById,
    countByTopic: countByTopic,
    warnOf: warnOf
  };
  g.Baggage = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = { query: '', category: 'all', topic: 'all' };

  function el(id) { return document.getElementById(id); }

  function badge(kind, value) {
    return '<span class="bag__badge ' + statusClass(value) + '">' +
      '<span class="bag__badge-k">' + kind + '</span>' + statusLabel(value) + '</span>';
  }

  function itemHtml(item) {
    var category = categoryOf(item.category);
    var warn = warnOf(item);
    return '<article class="bag__item" role="listitem" data-bag-id="' + item.id + '">' +
      '<div class="bag__head">' +
        '<h3 class="bag__name">' + item.name + '</h3>' +
        '<span class="bag__cat">' + (category ? category.label : '') + '</span>' +
      '</div>' +
      '<div class="bag__badges">' + badge('기내', item.carry) + badge('위탁', item.checked) +
        (warn ? '<span class="bag__warn">⚠ ' + warn + '</span>' : '') + '</div>' +
      '<p class="bag__note">' + item.note + '</p>' +
      '</article>';
  }

  function renderCats() {
    var wrap = el('bag-cats');
    if (!wrap) return;
    var counts = countByCategory();
    var items = [{ id: 'all', label: '전체' }].concat(CATEGORIES);
    wrap.innerHTML = items.map(function (category) {
      var active = state.category === category.id;
      return '<button type="button" class="chip chip--filter' + (active ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + active + '" data-bag-cat="' + category.id + '">' +
        category.label +
        '<span class="chip__n">' + (counts[category.id] || 0) + '</span></button>';
    }).join('');
  }

  function renderTopics() {
    var wrap = el('bag-topic');
    if (!wrap) return;
    var counts = countByTopic();
    var items = [{ id: 'all', label: '전체', hint: '' }].concat(TOPICS);
    wrap.innerHTML = items.map(function (topic) {
      var active = state.topic === topic.id;
      return '<button type="button" class="chip chip--filter chip--topic' + (active ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + active + '" data-bag-topic="' + topic.id + '"' +
        ' title="' + topic.hint + '">' +
        topic.label +
        (topic.id === 'all' ? '' : '<span class="chip__n">' + (counts[topic.id] || 0) + '</span>') + '</button>';
    }).join('');
  }

  function renderList() {
    var list = el('bag-list');
    if (!list) return;
    var found = search({ query: state.query, category: state.category, topic: state.topic });
    var count = el('bag-count');
    if (count) {
      var topic = state.topic !== 'all' ? topicById(state.topic) : null;
      count.textContent = found.length
        ? '품목 ' + found.length + '개' + (topic ? ' · ' + topic.label : '') + (state.query ? ' · “' + state.query + '” 검색' : '')
        : '검색 결과가 없습니다';
    }
    var empty = el('bag-empty');
    if (empty) empty.hidden = found.length > 0;

    if (!found.length) {
      list.innerHTML = '';
      return;
    }
    var groups = groupByCategory(found);
    var html = [];
    for (var i = 0; i < groups.length; i++) {
      html.push('<section class="bag__group" aria-label="' + groups[i].category.label + '">' +
        '<h3 class="bag__group-title">' + groups[i].category.label +
        ' <span class="bag__group-n">' + groups[i].items.length + '</span></h3>' +
        '<div class="bag__items">' + groups[i].items.map(itemHtml).join('') + '</div>' +
        '</section>');
    }
    list.innerHTML = html.join('');
  }

  function render() {
    renderCats();
    renderTopics();
    renderList();
  }

  function init() {
    var input = el('bag-search');
    var form = el('bag-form');
    if (!input && !el('bag-list')) return;

    render();

    if (input) {
      var timer = null;
      input.addEventListener('input', function () {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          state.query = input.value;
          renderList();
        }, 100);
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          input.value = '';
          state.query = '';
          renderList();
        }
      });
    }
    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        state.query = input ? input.value : '';
        renderList();
      });
    }
    var clear = el('bag-clear');
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) {
          input.value = '';
          input.focus();
        }
        state.query = '';
        renderList();
      });
    }
    var cats = el('bag-cats');
    if (cats) {
      cats.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== cats) {
          if (target.getAttribute && target.getAttribute('data-bag-cat')) {
            state.category = target.getAttribute('data-bag-cat');
            state.topic = 'all';
            render();
            return;
          }
          target = target.parentNode;
        }
      });
    }
    var topics = el('bag-topic');
    if (topics) {
      topics.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== topics) {
          if (target.getAttribute && target.getAttribute('data-bag-topic')) {
            state.topic = target.getAttribute('data-bag-topic');
            state.category = 'all';
            render();
            return;
          }
          target = target.parentNode;
        }
      });
    }
    var quick = el('bag-quick');
    if (quick) {
      quick.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== quick) {
          if (target.getAttribute && target.getAttribute('data-bag-q')) {
            var word = target.getAttribute('data-bag-q');
            state.query = word;
            state.category = 'all';
            state.topic = 'all';
            if (input) input.value = word;
            render();
            return;
          }
          target = target.parentNode;
        }
      });
    }
  }

  g.BaggageUI = { init: init, render: render, state: state };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
