/* =========================================================================
   에어픽(AirPick) · 세관·검역·상비약 체크 (CustomsQuarantine)
   -------------------------------------------------------------------------
   · 순수 데이터·로직(CustomsQuarantine)과 화면 연결(CustomsQuarantineUI)을 분리합니다.
     데이터·표시 문구는 tests/customs-quarantine.test.js 에서 검증합니다.
   · 방향 두 가지
       - 해외 출국(outbound): 목적지 7개 국가·지역(일본·미국·호주·대만·베트남·태국·유럽)으로
         들어갈 때 반입금지·검역 품목과 처방약·감기약·수면제 규정
       - 한국 귀국(inbound): 한국 세관·검역 기준(미화 800달러·자진신고 30% 감면 최대 20만원·
         미신고 가산세 40%/60%, 육류·과일 반입 금지, Q-CODE) + 출발 국가별 주의사항
   · 기준일 2026-12-20. 출처: 관세청 여행자 휴대품 통관, 농림축산검역본부·인천공항 동식물 검역,
     질병관리청 Q-CODE(2026년 4분기 중점·검역관리지역), 법제처 찾기 쉬운 생활법령,
     일본 MAFF·후생노동성·마약단속부, 미국 CBP·APHIS·FDA, 호주 DAFF·ODC·TGA,
     대만 관무서·동식물방역검역서, 베트남·태국·EU 공식 안내. 규정은 바뀔 수 있어
     출발 전 공식 안내를 다시 확인하도록 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';
  var STORAGE_KEY = 'airpick.customs.v1';
  var VERSION = 1;

  var DIRECTIONS = [
    { id: 'outbound', label: '해외 출국', caption: '목적지 국가로 들어갈 때' },
    { id: 'inbound', label: '한국 귀국', caption: '한국 세관·검역으로 들어올 때' }
  ];

  var STATUS = {
    banned: { id: 'banned', label: '반입 금지' },
    limited: { id: 'limited', label: '조건부·허가' },
    declare: { id: 'declare', label: '신고·검역' },
    allowed: { id: 'allowed', label: '가능' }
  };
  var STATUS_ORDER = { banned: 0, limited: 1, declare: 2, allowed: 3 };

  var MED_LEVELS = {
    ban: { id: 'ban', label: '반입 금지·사전 확인' },
    limit: { id: 'limit', label: '수량·서류 제한' },
    check: { id: 'check', label: '확인 필요' }
  };

  var COUNTRIES = [
    { id: 'japan', label: '일본', en: 'Japan', qcode: '검역관리지역', qcodeNote: '증상(발열·기침 등)이 있을 때 Q-CODE 또는 건강상태질문서 제출 의무 — 2026년 4분기 기준 검역관리지역(홍역·뎅기열 등)' },
    { id: 'usa', label: '미국', en: 'United States', qcode: '중점·검역관리지역', qcodeNote: '뉴멕시코주(페스트), 미시간주·워싱턴주(조류인플루엔자 인체감염증)를 방문·경유했다면 중점검역관리지역으로 Q-CODE 제출 의무. 그 외 주는 검역관리지역(증상 시)' },
    { id: 'australia', label: '호주', en: 'Australia', qcode: '검역관리지역', qcodeNote: '증상이 있을 때 Q-CODE 또는 건강상태질문서 제출 의무 — 2026년 4분기 기준 검역관리지역' },
    { id: 'taiwan', label: '대만', en: 'Taiwan', qcode: '검역관리지역', qcodeNote: '증상이 있을 때 Q-CODE 또는 건강상태질문서 제출 의무 — 2026년 4분기 기준 검역관리지역(뎅기열 등)' },
    { id: 'vietnam', label: '베트남', en: 'Vietnam', qcode: '검역관리지역', qcodeNote: '증상이 있을 때 Q-CODE 또는 건강상태질문서 제출 의무 — 2026년 4분기 기준 검역관리지역' },
    { id: 'thailand', label: '태국', en: 'Thailand', qcode: '검역관리지역', qcodeNote: '증상이 있을 때 Q-CODE 또는 건강상태질문서 제출 의무 — 2026년 4분기 기준 검역관리지역(콜레라·뎅기열 등)' },
    { id: 'europe', label: '유럽', en: 'Europe (EU·솅겐)', qcode: '검역관리지역(주요국)', qcodeNote: '독일·프랑스·이탈리아·스페인·영국·오스트리아·벨기에·폴란드 등은 검역관리지역(증상 시). 2026년 4분기 중점검역관리지역에는 해당하지 않음' }
  ];

  /* ----------------------------------------------------- 해외 출국(목적지 기준) */
  var OUTBOUND = {
    japan: {
      summary: '육류·육가공품과 생과일·채소는 원칙적으로 반입 금지입니다. 진공포장·가열·면세점 구매도 예외가 없어요. 상비약은 처방약 1개월분 이내, 각성제·마약류·슈도에페드린 성분은 엄격히 봅니다.',
      items: [
        { id: 'jp-meat', name: '육류·육가공품 (육포·햄·소시지·만두·김밥)', status: 'banned', detail: '쇠고기·돼지고기·닭고기와 육포·햄·소시지·베이컨·살라미는 물론 고기 만두·햄 샌드위치·김밥까지, 고기가 조금이라도 들어간 제품은 반입할 수 없습니다. 진공포장·가열 제품·공항 면세점 구매품·일본어 라벨 제품도 예외가 아니고, 기내식에 든 고기·남은 식사도 버려야 합니다.' },
        { id: 'jp-fruit', name: '생과일·채소·곡류', status: 'banned', detail: '대부분의 생과일·채소는 반입 금지입니다. 씨앗·묘목·구근·곡물·콩류 등 식물은 반입이 가능하더라도 수출국 정부의 식물검역증명서가 필요합니다.' },
        { id: 'jp-soil', name: '흙·곤충·병해충', status: 'banned', detail: '흙과 흙이 붙은 식물, 살아있는 곤충(장수풍뎅이·사슴벌레 포함) 일부는 반입 금지입니다. 벌레·식물 표본을 가져가려면 출발 전 일본 식물방역소에 확인하세요.' },
        { id: 'jp-dairy', name: '유제품·계란·동물성 제품', status: 'limited', detail: '우유·치즈·버터 같은 유제품과 계란·뼈·가죽 등 동물성 제품도 동물검역 대상입니다. 개인 휴대품이라도 수출국 정부의 검역증명서가 없으면 반입이 거의 불가능하다고 보면 됩니다. 신고·검역 카운터에서 확인받으세요.' },
        { id: 'jp-allow', name: '가열·가공 식품(고기 성분 없는 것)', status: 'allowed', detail: '육류·동물성 성분이 없는 과자·초콜릿·조미김·라면(고기·계란 성분 없는 제품) 등은 대체로 가능합니다. 성분표에 고기·계란·유제품(분유·치즈분말)이 있는지 확인하세요.' }
      ],
      meds: [
        { id: 'jp-rx', name: '처방약', level: 'limit', detail: '본인 사용 목적의 경구·외용 처방약은 1개월분 이내면 수입 확인서 없이 반입할 수 있습니다(독극물·처방약 기준). 일반 OTC(기타 의약품·준의약품)는 2개월분 이내, 외용제는 품목당 24개 이내입니다. 인슐린 등 주사제는 프리필드 시린지·자기주사 키트만 1개월분 이내 가능합니다.' },
        { id: 'jp-cold', name: '감기약·코막힘약 (슈도에페드린)', level: 'ban', detail: '슈도에페드린은 일본에서 각성제 원료 물질로 규정돼 있습니다. 슈도에페드린 10% 초과 OTC 감기약은 반입 금지이고, 함량이 있는 처방약·대량 반입은 문제가 될 수 있습니다. 2026년 9월 한국 총영사관도 감기약·진통제·수면제 성분으로 입국 과정에서 압수·억류된 사례를 경고했습니다.' },
        { id: 'jp-sleep', name: '수면제·신경안정제 (졸피뎀·디아제팜·알프라졸람 등)', level: 'limit', detail: '향정신성의약품 목록에 든 약은 정해진 수량(1개월분 이내, 주사제 제외)이면 의사 증명서·허가 없이 반입할 수 있지만, 목록에 따라 다르고 1개월분을 넘으면 후생노동성에 문의해야 합니다. 처방전·약 봉투·성분명을 준비하고, 출발 전 후생노동성·마약단속부(NCD) 목록에서 성분을 확인하세요.' },
        { id: 'jp-adhd', name: 'ADHD약·각성제·마약성 진통제 (애더럴·메틸페니데이트·코데인·모르핀 등)', level: 'ban', detail: '암페타민 계열(애더럴 등)과 메스암페타민·헤로인 등은 처방전이 있어도 반입 금지입니다. 리즈덱삼페타민·슈도에페드린 같은 각성제 원료, 모르핀·펜타닐·옥시코돈·코데인 같은 마약류는 사전에 일본 정부(지역 보건복지국)의 허가가 필요하며 최소 14일 전에 신청해야 합니다. 메틸페니데이트 등 향정신성의약품은 사전 확인 없이 반입하면 불법 마약류로 처벌받을 수 있다는 안내가 있습니다.' }
      ],
      checklist: [
        { id: 'jp-c1', text: '육포·소시지·햄·만두·김밥 등 고기 들어간 음식은 가방에 넣지 않았나요?' },
        { id: 'jp-c2', text: '처방약은 1개월분 이내·원래 용기·영문 처방전 준비했나요?' },
        { id: 'jp-c3', text: '감기약·코막힘약 성분표에서 슈도에페드린 함량을 확인했나요?' },
        { id: 'jp-c4', text: '수면제·ADHD약·마약성 진통제는 후생노동성·NCD 목록에서 확인하거나 사전 허가를 받았나요?' },
        { id: 'jp-c5', text: 'Visit Japan Web 등록(입국심사·세관 QR)을 마쳤나요?' }
      ],
      notes: [
        '일본은 면세점에서 산 육포·소시지도 반입 금지입니다. 선물용이라면 공항에서 사지 말고 현지에서 소비하세요.',
        '공동운항편은 실제 운항 항공사의 터미널·수속 기준을 따릅니다.'
      ],
      links: [
        { label: '일본 식물방역소(MAFF)', url: 'https://www.maff.go.jp/pps/j/pqaqinfo_en.html' },
        { label: '일본 동물검역소(MAFF)', url: 'https://www.maff.go.jp/aqs/english/product/import.html' },
        { label: '후생노동성 개인 수입 의약품', url: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iyakuhin/kojinyunyu/topics/tp010401-1_00001.html' }
      ]
    },
    usa: {
      summary: '모든 육류·신선 과일·채소·식물·흙은 신고 대상이고 대부분 반입 금지입니다. 신고만 하면 못 들여가도 처벌은 없지만, 숨기다 적발되면 1차 위반만으로도 최대 1,000달러 과태료가 나옵니다.',
      items: [
        { id: 'us-meat', name: '육류·육가공품', status: 'banned', detail: '대부분의 외국산 신선·건조·일부 통조림 육류와 육류 성분 제품(육수 포함)은 반입 금지입니다. 라면 스프·스낵·소스에 소고기·돼지고기 분말이 들어 있어도 해당될 수 있으니 성분표를 확인하고 신고하세요.' },
        { id: 'us-fruit', name: '신선 과일·채소', status: 'banned', detail: '거의 모든 생과일·생채소(통째든 잘랐든, 기내식으로 받은 것도)는 반입 금지입니다. 냉동도 대부분 불가. 상업용 통조림은 신고·검사 후 가능하지만 집에서 만든 통조림은 반입할 수 없습니다.' },
        { id: 'us-dried', name: '건과일·견과류·콩', status: 'limited', detail: '대추·무화과·건포도·렌틸콩 같은 콩류·땅콩·피스타치오 등 일부 건과·견과는 신고·검사 후 반입 가능합니다. 밤·도토리는 반입 금지입니다.' },
        { id: 'us-plant', name: '식물·씨앗·흙·동물', status: 'declare', detail: '모든 식물·종자·흙·동물·동물성 제품을 신고해야 합니다. 재식용 식물·씨앗은 사전에 수출국 식물검역증명서가 필요하고, 흙은 반입 금지입니다. 농장·축사를 방문했거나 가축과 접촉했다면 신고서에 체크하세요(신발·가방에 묻은 흙 검사).' },
        { id: 'us-declare', name: '신고 방법 — CBP 신고서 11번', status: 'declare', detail: '세관 신고서(CBP Form 6059B) 11번 항목에 육류·과일·채소·식물·씨앗·흙·동물성 제품이 있는지 체크하세요. 기내 반입·위탁 가방·차량 모두 포함입니다. 신고한 물품은 검사관이 반입 가능 여부를 판정하고, 못 들여가면 폐기·압수로 끝납니다.' }
      ],
      meds: [
        { id: 'us-rx', name: '처방약·일반의약품', level: 'limit', detail: '원래 용기·라벨을 유지하고 영문 처방전 또는 의사 소견서를 지참하세요. 체류 기간에 필요한 만큼만(보통 최대 90일분) 가져가고, 처방받지 않은 타인 약이나 미국에서 허가되지 않은 외국약은 반입이 제한됩니다.' },
        { id: 'us-controlled', name: '수면제·진통제·ADHD약 (코데인·트라마돌·벤조디아제핀 등)', level: 'limit', detail: '마약성·통제 성분이 있으면 세관에 신고하고 원래 용기·영문 처방전을 준비하세요. 미국에서 합법적으로 처방 가능한 약만 개인 사용분을 들여올 수 있고, 주별 규정도 다릅니다. 애더럴 등 각성제는 연방 통제물질(Class II)이므로 영문 소견서와 DEA·CBP 규정을 확인하세요.' },
        { id: 'us-cold', name: '감기약·코감기약', level: 'check', detail: '슈도에페드린 등 감기약 성분은 미국에서도 연방·주 규정으로 구매·소지가 제한될 수 있습니다. 여행 일수만큼 소량만, 원래 포장 그대로 챙기세요.' },
        { id: 'us-cannabis', name: '대마·CBD 제품', level: 'ban', detail: '주법에서 합법이어도 미국은 연방법상 대마 반입이 금지됩니다. CBD 사탕·오일·전자담배도 공항 세관에서 압수될 수 있습니다.' }
      ],
      checklist: [
        { id: 'us-c1', text: 'CBP 신고서 11번에 육류·과일·채소·식물·농장 방문 여부를 체크할 준비를 했나요?' },
        { id: 'us-c2', text: '기내식 과일·견과·샌드위치를 남겨서 가져가지 않기로 했나요?' },
        { id: 'us-c3', text: '라면·스낵·소스 성분표에서 고기 성분을 확인했나요?' },
        { id: 'us-c4', text: '처방약은 영문 처방전·원래 용기·90일분 이내로 챙겼나요?' },
        { id: 'us-c5', text: 'ESTA 승인 상태와 여권 유효기간을 확인했나요? (입국서류 섹션 참고)' }
      ],
      notes: [
        '신고하고 검사받은 물품은 반입이 안 돼도 처벌하지 않는 것이 원칙입니다(AHPIS). 숨기는 것이 가장 큰 위험입니다.',
        '육류·과일 규정은 국가별 동물·식물 질병 상황에 따라 자주 바뀝니다.'
      ],
      links: [
        { label: 'CBP 농산물·식품 반입 안내', url: 'https://www.cbp.gov/travel/clearing-cbp/bringing-agricultural-products-united-states' },
        { label: 'CBP 금지·제한 품목', url: 'https://www.cbp.gov/travel/us-citizens/know-before-you-go/prohibited-and-restricted-items' },
        { label: 'APHIS 여행자 안내', url: 'https://www.aphis.usda.gov/traveling-with-ag-products' }
      ]
    },
    australia: {
      summary: '세계에서 가장 엄격한 바이오보안 검역입니다. 모든 식품·식물성·동물성 제품은 신고 의무이고, 신고하지 않으면 최대 A$6,600 과태료·비자 취소·입국 거부까지 가능합니다. 신고만 하면 처벌은 없습니다.',
      items: [
        { id: 'au-fresh', name: '신선 과일·채소, 생육류, 계란, 유제품, 생식물, 씨앗', status: 'banned', detail: '생과일·채소(냉동·건조·절임 포함), 생육·가금·해산물, 계란, 우유·치즈·요거트, 살아있는 식물·씨앗·구근은 반입할 수 없습니다. 꿀·건과일·견과류도 검사 후 반입 여부가 결정됩니다.' },
        { id: 'au-packaged', name: '가공식품·스낵·인스턴트면·기내식', status: 'declare', detail: '상업 포장·가공 제품도 전부 신고 대상입니다. 라면·스낵·커피·차·허브·향신료·영양제·한방 제품도 신고하고 검사받으세요. 기내식·배에서 내려온 음식은 공항 폐기함에 버리거나 신고해야 합니다.' },
        { id: 'au-honey', name: '꿀·견과·건과일·건강식품', status: 'limited', detail: '꿀·건과일·견과류·마카다미아는 신고 후 검사로 반입 여부가 정해집니다. 상업 포장이어도 신고를 빠뜨리면 과태료 대상입니다.' },
        { id: 'au-soil', name: '작업화·등산화·야외장비·농장 방문', status: 'declare', detail: '흙·동물 배설물·씨앗이 묻었을 수 있는 신발·텐트·캠핑 장비·스포츠 장비는 세척한 뒤 신고하세요. 농장·축사를 방문한 사실도 신고 대상입니다.' },
        { id: 'au-penalty', name: '미신고 시 제재', status: 'declare', detail: '허위·미신고 적발 시 최대 A$6,600의 위반 통지서, 민사·형사 처벌, 비자 취소·입국 거부(최대 3년 재입국 제한)가 가능합니다. 신고한 물품은 반입 불가여도 처벌하지 않습니다.' }
      ],
      meds: [
        { id: 'au-rx', name: '처방약 (여행자 면제)', level: 'limit', detail: '본인 또는 동반 직계가족용으로 3개월분 이내면 여행자 면제(Traveller\u2019s exemption)가 적용됩니다. 처방전·의사 소견서(약 이름 명시), 원래 포장·라벨을 지참하고 입국 시 반드시 신고하세요. 모르핀·옥시코돈·벤조디아제핀·메틸페니데이트 등 통제 성분도 이 범위에서 가능합니다.' },
        { id: 'au-otc', name: '일반약·비타민·한방·영양제', level: 'limit', detail: '모든 의약품(처방약·일반약·대체의학·한약·비타민·미네랄·성능향상제)을 신고해야 합니다. 양이 적어도 신고를 지나치면 과태료 대상입니다.' },
        { id: 'au-ban', name: '반입 금지 성분', level: 'ban', detail: '메타미졸(디피론 계열 진통제), 미페프리스톤(RU486), 요힘빈, 아미그달린(라에트릴) 등은 여행자 면제로도 반입할 수 없습니다. 해외에서 산 진통제·보조제 성분표를 확인하세요.' }
      ],
      checklist: [
        { id: 'au-c1', text: 'Incoming Passenger Card(또는 디지털 신고서)에 식품·식물·동물·의약품을 모두 신고하나요?' },
        { id: 'au-c2', text: '등산화·운동화 밑창의 흙·풀씨를 털고 신고할 준비를 했나요?' },
        { id: 'au-c3', text: '꿀·육포·건과일·견과류 선물은 두고 왔거나 신고 목록에 넣었나요?' },
        { id: 'au-c4', text: '처방약은 3개월분 이내·영문 처방전·원래 포장으로 챙겼나요?' },
        { id: 'au-c5', text: '비자 또는 ETA 상태를 확인했나요?' }
      ],
      notes: [
        '호주는 의심스러우면 신고하라고 안내합니다. 신고 자체로는 처벌하지 않고, 검사관이 반입 가능 여부를 결정합니다.',
        '뉴질랜드·호주행 항공은 기내식 반입 규정을 따로 안내합니다. 남은 음식은 기내에 두고 내리세요.'
      ],
      links: [
        { label: '호주 바이오보안(DAFF) 여행자 안내', url: 'https://www.agriculture.gov.au/sites/default/files/documents/travelling-returning-australia-english.pdf' },
        { label: '호주 Smartraveller 바이오보안', url: 'https://www.smartraveller.gov.au/travel-essentials/australias-biosecurity-and-border-controls' },
        { label: '호주 ODC 의약품 반입', url: 'https://www.odc.gov.au/travellers/travelling-or-australia-medicines-and-medical-devices' }
      ]
    },
    taiwan: {
      summary: '육류·육가공품은 반입 금지이고, 아프리카돼지열병 발생지역산 돼지고기는 1차 적발만으로 NT$200,000 과태료입니다. 생과일·식물도 검역 대상이고, 가공 유제품·인스턴트면은 가능해요.',
      items: [
        { id: 'tw-meat', name: '육류·육가공품 (육포·소시지·만두·고기빵)', status: 'banned', detail: '돼지·소·닭·양·오리 등 모든 육류와 가공품(신선·조리·진공포장, 육포·육송·소시지·햄·핫도그·고기만두·고기 주먹밥·반숙 계란·치킨 스낵 포함)은 반입할 수 없습니다. 미신고 적발 시 NT$10,000~1,000,000, 아프리카돼지열병 발생지역 돼지고기는 1차 적발에도 NT$200,000이 부과됩니다.' },
        { id: 'tw-fruit', name: '생과일·생채소·흙·생식물', status: 'banned', detail: '생과일(기내식 포함)·흙·살아있는 식물·해로운 벌레는 반입 금지입니다. 신고하지 않은 식물류 적발 시 NT$3,000~15,000 과태료가 부과됩니다.' },
        { id: 'tw-processed', name: '건과일·건버섯·차·볶은 견과', status: 'allowed', detail: '건과일(건포도·대추 등)·건버섯·건채소·차·볶은 견과·커피·향신료 가루 등 가공·건조 식물 제품은 대체로 반입 가능합니다. 다만 종자·생땅콩·생강 등은 검역 신고가 필요합니다.' },
        { id: 'tw-dairy', name: '가공 유제품·인스턴트면·인스턴트밥', status: 'limited', detail: '밀크푸딩·밀크롤케이크 같은 가공 유제품과 인스턴트면·인스턴트밥·인스턴트죽은 반입할 수 있지만, 생과일 장식·계란·고기 포함 제품은 불가합니다. 호화 제품도 신고해 검역대에서 확인받는 것이 안전합니다.' },
        { id: 'tw-amount', name: '개인 휴대 농축수산물 한도', status: 'declare', detail: '농축수산물 총 6kg 이내(쌀·볶은 땅콩·건마늘·건백합·건버섯·차는 각 1kg 이내) 범위에서 통관하며, 생동물·생식물·생과일은 한도와 관계없이 반입 금지입니다. 신고할 물품은 빨간색(신고) 통로로 가세요.' }
      ],
      meds: [
        { id: 'tw-otc', name: '비처방약·영양제', level: 'limit', detail: '비처방약은 한 종류당 12개(병·상자·캔·포), 1인 총 36개 이내까지 가능합니다. 정제·캡슐 형태의 건강식품도 같은 기준(종류당 12개·총 36개)이 적용됩니다.' },
        { id: 'tw-rx', name: '처방약', level: 'limit', detail: '처방전이 없으면 최대 2개월분, 처방전·진단서가 있으면 처방량 이내이면서 최대 6개월분까지 반입할 수 있습니다. 주사제는 처방전·진단서를 세관에 제시해야 합니다.' },
        { id: 'tw-controlled', name: '통제약·마약류', level: 'limit', detail: '통제약은 본인 명의 처방전·진단서를 제시하고 처방량 이내(최대 6개월분)로만 반입할 수 있습니다.' }
      ],
      checklist: [
        { id: 'tw-c1', text: '소시지·육포·고기빵·반숙 계란은 가방에 넣지 않았나요?' },
        { id: 'tw-c2', text: '기내식 생과일·점심 상자에 든 고기를 남겨서 가져가지 않나요?' },
        { id: 'tw-c3', text: '신고할 물품이 있으면 빨간 통로(신고)로 가나요?' },
        { id: 'tw-c4', text: '처방약은 처방전·원래 포장과 함께 2~6개월분 이내로 챙겼나요?' },
        { id: 'tw-c5', text: 'TWAC(전자입국신고서) 작성을 확인했나요? (입국서류 섹션 참고)' }
      ],
      notes: [
        '대만은 공항 입국장에 농축산물 폐기함이 있습니다. 자신 없는 식품은 통관 전에 버리세요.',
        '돼지고기·가금류 제품과 계란은 조리·진공포장 여부와 관계없이 반입이 제한됩니다.'
      ],
      links: [
        { label: '대만 관무서(식품 반입·ASF)', url: 'https://web.customs.gov.tw/en/singlehtml/3457?cntId=cus16_178818_3457' },
        { label: '대만 동식물방역검역서(APHI)', url: 'https://www.aphia.gov.tw/' },
        { label: '대만 개인용 의약품·식품 한도', url: 'https://web.customs.gov.tw/etaipei/download/bf34ebc7deb54e12bb95a5f73247fe37' }
      ]
    },
    vietnam: {
      summary: '2027년 1월 1일부터 생육류·가공육류 등 육상동물성 제품의 개인 휴대 반입이 금지됩니다. 생과일·식물·씨앗은 검역·허가 대상이고, 전자담배·액상은 소지 금지입니다.',
      items: [
        { id: 'vn-meat', name: '생육류·가공육류 (2027-01-01 시행)', status: 'banned', detail: '농업환경부 시행령(52/2026/TT-BNNMT, 2027-01-01 시행)부터 생육·반가공 육류·육상동물성 제품을 개인 휴대품으로 들여올 수 없습니다. 적발되면 몰수·폐기됩니다. 가공·밀봉 포장 5kg 이내 개인용은 검역 면제 범위로 안내되지만, 생육·반가공·비포장 육류는 해당하지 않습니다.' },
        { id: 'vn-fruit', name: '생과일·생채소·씨앗·생식물', status: 'declare', detail: '신선 과일·채소·씨앗·묘목·살아있는 식물은 식물검역 대상입니다. 허가·검역증명서가 없으면 반입이 어렵고 신고하지 않으면 몰수·폐기됩니다. 상업 포장·가공품은 소량 개인용에 한해 허용됩니다.' },
        { id: 'vn-vape', name: '전자담배·액상·가열담배', status: 'banned', detail: '2025년 1월부터 전자담배(기기·액상·포드)와 가열담배의 소지·사용이 금지됩니다. 세관에서 몰수·벌금 대상입니다.' },
        { id: 'vn-processed', name: '상업용 가공식품·스낵', status: 'allowed', detail: '밀봉·상업 포장된 과자·라면(육류 성분 없는 것)·커피 등은 소량 개인용으로 가능합니다. 가공육이 들어간 라면·스낵은 2027년부터 제한 대상이 될 수 있으니 성분표를 확인하세요.' },
        { id: 'vn-herbal', name: '한약·희귀동물 성분', status: 'banned', detail: '호랑이뼈·곰쓸개·코뿔소 뿔 등 멸종위기종 성분이 든 약재·식품은 반입 금지입니다.' }
      ],
      meds: [
        { id: 'vn-rx', name: '처방약·일반약', level: 'limit', detail: '개인 치료용으로 여행 일수만큼만, 원래 포장·라벨·의사 처방전(영문 또는 베트남어)을 지참하세요. 마약류·향정신성·원료약이 아닌 일반 의약품은 세관가액 1회 US$200 이내·연 3회 이내 범위에서 통관하도록 안내됩니다.' },
        { id: 'vn-narcotic', name: '수면제·향정신성 약·마약성 진통제', level: 'limit', detail: '마약성 의약품은 처방량 이내·최대 7일분, 향정신성 의약품·원료약은 최대 10일분까지 세관 신고와 처방전 첨부로 반입할 수 있습니다. 이를 넘으면 통관 전에 세관에 신고해 허가를 받아야 합니다.' },
        { id: 'vn-cold', name: '감기약·진통제', level: 'check', detail: '코데인 등 마약 성분이 든 기침약·진통제는 7일분 제한에 걸릴 수 있습니다. 성분표를 확인하세요.' }
      ],
      checklist: [
        { id: 'vn-c1', text: '육류·육가공품·반가공 고기는 가방에 넣지 않았나요?' },
        { id: 'vn-c2', text: '전자담배·액상·가열담배를 두고 왔나요?' },
        { id: 'vn-c3', text: '생과일·씨앗·생식물을 가져가지 않나요?' },
        { id: 'vn-c4', text: '처방약은 여행 일수만큼·처방전과 함께, 마약·향정신성 약은 7~10일분 이내인가요?' },
        { id: 'vn-c5', text: '무비자 체류 기간(45일) 또는 e-VOA·입국서류를 확인했나요?' }
      ],
      notes: [
        '베트남은 설 연휴(뗏) 전후로 검역이 강화됩니다. 건조 과일·가공품도 성분표를 확인하세요.',
        '규정은 시행령 시행(2027-01-01)을 앞두고 현장 적용이 달라질 수 있어 세관 안내를 다시 확인하세요.'
      ],
      links: [
        { label: '베트남 총영사관 안내 — 의약품 반입', url: 'https://vietnamembassy.org.au/en/bring-medication-viet-nam' },
        { label: '베트남 통관·금지 품목 안내(베트남어/영문)', url: 'https://luatvietnam.vn/linh-vuc-khac/co-duoc-mang-thit-tuoi-song-san-pham-dong-vat-so-che-tu-nuoc-ngoai-ve-viet-nam-trong-hanh-ly-ca-nhan-khong-883-117343-article.html' }
      ]
    },
    thailand: {
      summary: '전자담배(기기·액상·가열담배)는 반입 금지입니다. 육류·생과일·식물은 검역 허가 없이 반입이 어렵고, 일반 약은 30일분 이내, 마약·향정신성 약은 사전 허가·처방전이 필요합니다.',
      items: [
        { id: 'th-vape', name: '전자담배·액상·가열담배 (IQOS 등)', status: 'banned', detail: '기기·액상·포드·담배 스틱 모두 수입 금지 품목입니다. 숨기다 적발되면 몰수와 벌금, 경우에 따라 구금까지 가능합니다. 기내 반입·위탁 가방·불용 기기 모두 해당됩니다.' },
        { id: 'th-meat', name: '육류·육가공품·유제품·계란', status: 'limited', detail: '축산물은 태국 축산개발청(DLD)의 검역 허가가 필요합니다. 소세지·햄도 밀봉 포장이라 해도 허가 없이 반입할 수 없습니다. FDA 개인용 한도(가공육 5kg)는 검역 허가를 대체하지 못합니다.' },
        { id: 'th-fruit', name: '생과일·생채소·식물·씨앗', status: 'banned', detail: '수완나품공항 반입 금지 목록에 모든 생과일이 포함됩니다. 채소·식물·식물성 제품은 식물검역증명서와 허가가 필요하고, 허가 없는 식물은 몰수·폐기됩니다.' },
        { id: 'th-cannabis', name: '마리화나·헴프 식품·화장품·한약', status: 'banned', detail: '대마·헴프 성분이 든 식품·음료·화장품·한방 제품은 반입할 수 없습니다.' },
        { id: 'th-food', name: '개인용 가공식품 한도', status: 'limited', detail: '개인 소비용 식품은 전체 10kg(또는 L) 이내, 스낵·디저트 5kg, 건조식물·과일 2.5kg, 낙농제품 2.5kg, 조미료·소스 10kg 등 품목별 한도가 있고 최근 3개월 내 같은 식품을 수입한 적이 없어야 합니다.' }
      ],
      meds: [
        { id: 'th-otc', name: '일반약·처방약', level: 'limit', detail: '개인 사용에 필요한 30일분 이내까지 지참할 수 있습니다. 원래 포장·라벨과 영문 처방전·진단서를 준비하세요.' },
        { id: 'th-narcotic', name: '마약성 약 (2·3류 마약)', level: 'limit', detail: '2·3류 마약이 든 약은 최대 90일분까지 가능하지만, 태국 FDA의 사전 허가가 필요합니다(최소 15일 전 신청). 허가 없이 가져가면 처벌 대상입니다.' },
        { id: 'th-psycho', name: '수면제·ADHD약 (향정신성의약품)', level: 'limit', detail: '2·3·4류 향정신성 약은 30일분 이내면 의사 처방전·진단서를 지참하고 반입할 수 있고, 31~90일분은 태국 FDA 사전 허가가 필요합니다. 1류 향정신성 물질은 반입이 금지됩니다.' }
      ],
      checklist: [
        { id: 'th-c1', text: '전자담배·액상·IQOS 스틱을 가방에서 모두 뺐나요?' },
        { id: 'th-c2', text: '육류·소시지·햄을 검역 허가 없이 가져가지 않나요?' },
        { id: 'th-c3', text: '생과일·씨앗을 가져가지 않나요?' },
        { id: 'th-c4', text: '수면제·ADHD약은 30일분 이내·처방전을 준비했거나 사전 허가를 받았나요?' },
        { id: 'th-c5', text: '입국서류(TDAC)를 확인했나요? (입국서류 섹션 참고)' }
      ],
      notes: [
        '태국은 전자담배에 관대하지 않습니다. 공항 면세점·현지에서도 판매하지 않으며, 버리는 것만으로는 부족할 수 있으니 출발 전에 두고 오세요.',
        '마약 성분(코데인 등)이 든 기침약은 2·3류 마약에 해당할 수 있어 처방전을 꼭 챙기세요.'
      ],
      links: [
        { label: '수완나품공항 반입 금지 품목', url: 'https://suvarnabhumi.airportthai.co.th/service/transportation/detail/1272' },
        { label: '태국 FDA 건강제품 반입', url: 'https://en.fda.moph.go.th/consumer/consumer-bringing-of-health-products-into-the-kingdom-of-thailand' },
        { label: '수완나품공항 여행자 건강제품 규정', url: 'https://suvarnabhumi.airportthai.co.th/service/airport-guide/detail/HealthProductsRegulationsforTravelers' }
      ]
    },
    europe: {
      summary: 'EU 밖에서 들어오는 육류·육가공품과 우유·유제품(치즈·버터·요거트)은 원칙적으로 반입 금지입니다. 과일·채소·식물은 식물검역증이 필요하고, 처방약은 보통 3개월분 이내·영문 처방전이 기준입니다.',
      items: [
        { id: 'eu-meat', name: '육류·육가공품, 우유·유제품', status: 'banned', detail: '햄·소시지·파테·푸아그라·육포와 치즈·버터·요거트·생크림은 EU 비회원국에서 들여올 수 없습니다. 미신고 시 몰수·폐기와 벌금 대상입니다. 영아용 분유·유아식·의료용 식품은 2kg 이내·상업 포장·미개봉이면 예외입니다.' },
        { id: 'eu-plant', name: '생과일·채소·식물·씨앗', status: 'limited', detail: '식물검역증명서가 있으면 반입할 수 있고, 바나나·두리안·코코넛·파인애플·대추야자는 증명서 없이 가능합니다. 흙·포도나무·감귤류·재식용 감자는 반입 금지입니다.' },
        { id: 'eu-fish', name: '수산물·꿀·달팽이 등', status: 'limited', detail: '내장을 제거한 신선·가공 수산물은 20kg(또는 생선 1마리 무게) 이내, 꿀·살아있는 굴·홍합·달팽이 등 기타 동물성 제품은 2kg 이내까지 개인용으로 가능합니다.' },
        { id: 'eu-declare', name: '동물성 제품은 신고·제출', status: 'declare', detail: '가방에 든 동물성 제품은 세관에 신고·제시해야 합니다. 신고하지 않은 육류·유제품은 압수·폐기되고 벌금·형사처벌까지 갈 수 있습니다.' }
      ],
      meds: [
        { id: 'eu-rx', name: '처방약·일반약', level: 'limit', detail: '개인용 처방약은 보통 3개월분 이내까지 반입할 수 있습니다(프랑스 등은 3개월 초과 시 처방전). 영문 처방전·의사 소견서와 원래 포장·라벨을 챙기세요.' },
        { id: 'eu-controlled', name: '마약류·향정신성의약품 (수면제·진통제·ADHD약)', level: 'limit', detail: '국가별로 규정이 다르고, 마약성·향정신성 약은 솅겐 증명서(Schengen certificate)나 사전 허가가 필요할 수 있습니다. 출발 전 주재 대사관·항공사에 확인하고 영문 처방전·진단서를 준비하세요.' },
        { id: 'eu-cold', name: '감기약·코감약', level: 'check', detail: '일부 국가는 슈도에페드린 등 감기약 성분을 제한합니다. 소량·원래 포장으로 챙기세요.' }
      ],
      checklist: [
        { id: 'eu-c1', text: '치즈·햄·소시지·버터·요거트를 가져가지 않나요?' },
        { id: 'eu-c2', text: '분유·유아식·의료식은 2kg 이내·상업 포장·미개봉인가요?' },
        { id: 'eu-c3', text: '과일·채소·씨앗은 식물검역증이 없으면 두고 가나요?' },
        { id: 'eu-c4', text: '처방약은 3개월분 이내·영문 처방전·원래 포장으로 챙겼나요?' },
        { id: 'eu-c5', text: 'ETIAS·EES 등 입국 제도를 확인했나요? (입국서류 섹션 참고)' }
      ],
      notes: [
        'EU와 솅겐 지역은 입국 심사는 같지만 나라마다 마약류·의약품 규정이 조금씩 다릅니다. 여러 나라를 도는 일정이면 첫 입국 국가 기준을 먼저 확인하세요.',
        '영국은 EU 규정과 별도로 육류·유제품 반입이 제한됩니다. 영국행도 같은 원칙으로 준비하세요.'
      ],
      links: [
        { label: 'EU You Europe — 음식·식물 반입', url: 'https://europa.eu/youreurope/citizens/travel/carry/meat-dairy-animal/index_en.htm' },
        { label: '유럽연합 집행위원회 개인 반입', url: 'https://food.ec.europa.eu/animals/animal-products-movements/personal-imports_en' },
        { label: '프랑스 관세청 여행자 안내', url: 'https://www.douane.gouv.fr/en/actualites/traveling-abroad-what-food-can-you-carry-your-suitcase' }
      ]
    }
  };

  /* ----------------------------------------------------- 한국 귀국(한국 세관·검역 기준) */
  var KOREA_INBOUND = {
    items: [
      { id: 'kr-meat', name: '육류·육가공품 (육포·소시지·햄·통조림)', status: 'banned', detail: '전 세계 모든 나라에서 고기(소·돼지·닭·오리 등)와 가공품(육포·소시지·햄·장조림·통조림)은 반입 금지입니다. 신고해도 반입할 수 없고 폐기되며, 신고하지 않고 들여오다 적발되면 최고 1,000만원 과태료가 부과됩니다(가축전염병 예방법).' },
      { id: 'kr-fruit', name: '생과일·채소·흙·씨앗·묘목', status: 'banned', detail: '생과일과 열매채소는 반입 금지입니다(기내식으로 받은 과일도 포함). 흙, 씨앗·묘목·구근 같은 재식용 식물은 식물검역증명서가 필요합니다. 수입 금지 식물을 들여오면 3년 이하 징역 또는 3,000만원 이하 벌금, 신고 누락 등은 과태료 대상입니다.' },
      { id: 'kr-dairy', name: '유제품·계란·알가공품', status: 'limited', detail: '우유·치즈·버터 같은 유제품과 계란·알가공품은 동물검역 신고 대상입니다. 수출국 정부의 검역증명서가 있어야 검사 후 반입이 가능해 여행자가 들고 오기는 사실상 어렵습니다. 신고 없이 반입하면 과태료 대상입니다.' },
      { id: 'kr-processed', name: '김치·떡 등 가공 식물성 식품', status: 'allowed', detail: '가열·가공해 병해충이 잠복할 수 없는 가공식물류(김치·떡·볶은 견과·건과일 등)는 식물검사 대상이 아닙니다. 다만 고기·동물성 성분이 들어 있으면 동물검역 대상이니 성분표를 확인하세요.' },
      { id: 'kr-herbal', name: '한약재·생약·녹용 등', status: 'declare', detail: '한약재·생약·녹용·녹각·우황 등은 식물·동물 검역 신고 대상입니다. 여행자 휴대품 신고서에 체크하고 검역관에게 제출해 검역을 받으세요.' },
      { id: 'kr-customs', name: '세관 신고 — 미화 800달러 기준', status: 'declare', detail: '해외와 국내 면세점에서 산 물품의 과세가격 합계가 1인 미화 800달러를 넘으면 신고 대상입니다. 술(총 2L 이하·총 400달러 이하), 담배 200개비, 향수 100ml는 별도 한도입니다. 자세한 세액 계산은 이 화면의 면세 계산기(#duty-free)에서 할 수 있습니다.' },
      { id: 'kr-credit', name: '자진신고 30% 감면과 가산세', status: 'declare', detail: '세관에 자진신고하면 부과될 세액의 30%를 최대 20만원까지 경감받습니다. 신고하지 않다가 적발되면 납부할 세액의 40%(2년 안에 2회 이상 미신고 시 60%)가 가산세로 붙습니다.' }
    ],
    meds: [
      { id: 'kr-otc', name: '일반 의약품·건강기능식품 (자가 사용)', level: 'limit', detail: '자가 사용 목적의 의약품은 6병 또는 용법상 3개월 복용량 이내, 건강기능식품은 6병 이내까지 면세 통관 범위에서 요건 확인을 면제받습니다. 1인당 면세 한도 미화 800달러에 합산됩니다.' },
      { id: 'kr-psycho', name: '수면제·신경안정제 등 향정신성의약품', level: 'limit', detail: '졸피뎀·디아제팜·알프라졸람·로라제팜 등이 든 약은 국적과 관계없이 식품의약품안전처의 사전 승인(자가치료용 마약류 휴대 반입 허가)을 받아야 합니다. 온라인(nedrug.mfds.go.kr)으로 신청하고 영업일 기준 10일 이상 걸려 입국 10일 전에 신청해야 하며, 최대 90일분으로 제한됩니다. 관련 처방약은 기내 반입 수하물로만 반입합니다.' },
      { id: 'kr-common', name: '덱스트로메토르판 등 일반 감기약 성분', level: 'check', detail: '해외 감기약·기침약에 흔한 덱스트로메토르판은 한국에서 향정신성의약품으로 분류돼 사전 승인이 필요할 수 있습니다. 약 성분표를 확인하고, 처방받은 약은 영문 처방전·진단서를 챙기세요.' },
      { id: 'kr-cannabis', name: '대마·CBD 제품', level: 'ban', detail: '대마와 대마 성분(CBD 포함) 제품은 의료용이어도 반입이 제한됩니다. 현지에서 합법이어도 한국에서는 사전 승인 없는 반입이 금지됩니다.' }
    ],
    checklist: [
      { id: 'kr-c1', text: '해외·국내 면세점 구입액이 1인 US$800을 넘나요? (술 2L·$400, 담배 200개비, 향수 100ml 별도)' },
      { id: 'kr-c2', text: '초과분이 있으면 입국장 세관에 자진신고해 30% 감면(최대 20만원)을 받을 준비를 했나요?' },
      { id: 'kr-c3', text: '육류·육가공품·생과일을 가방에서 뺐나요? (기내식 포함)' },
      { id: 'kr-c4', text: '동·식물 검역 물품은 여행자 휴대품 신고서에 체크하고 검역관에게 제출할 준비를 했나요?' },
      { id: 'kr-c5', text: 'Q-CODE(또는 건강상태질문서)를 도착 7일 전부터 입력했거나 종이 질문서를 준비했나요?' },
      { id: 'kr-c6', text: '수면제·향정신성 약은 식약처 사전 승인을 받았거나 승인 대상이 아닌지 확인했나요?' }
    ],
    qcodeTitle: 'Q-CODE 검역 체크리스트',
    qcodeSteps: [
      '대한민국 도착 7일 전부터 Q-CODE 누리집(travelhealth.kdca.go.kr)에서 입국 정보를 입력합니다.',
      '검역정보·건강상태를 입력하고 발급된 QR코드를 저장하거나 캡처해 둡니다.',
      '입국 시 검역관에게 QR코드를 제시합니다. 종이 건강상태질문서로 대체할 수 있습니다.',
      '중점검역관리지역을 방문(체류·경유)했다면 제출이 의무이고, 검역관리지역 방문자는 발열·기침 등 증상이 있을 때 제출합니다. 미제출 시 1,000만원 이하 과태료가 부과될 수 있습니다.'
    ],
    notes: [
      '검역본부는 여름 휴가철과 명절 때 중국·베트남·태국·몽골 노선을 중심으로 특별검역과 AI 엑스레이 판독을 강화합니다. 과일·육포는 두고 오세요.',
      '해외에서 가축농장을 방문했다면 입국 후 5일간 가축과의 접촉을 피하세요.',
      '검역 신고 대상은 여행자 휴대품 신고서에 체크하거나 검역관에게 말로 신고하면 됩니다.'
    ],
    links: [
      { label: '관세청 여행자 휴대품 통관', url: 'https://customs.go.kr/kcs/cm/cntnts/cntntsView.do?cntntsId=829&mi=2837' },
      { label: '인천공항 동식물 검역 안내', url: 'https://www.airport.kr/ap_ko/916/subview.do' },
      { label: '질병관리청 Q-CODE', url: 'https://travelhealth.kdca.go.kr/travel/cd/qcoInfo.do' }
    ]
  };

  /* ----------------------------------------------------- 출발 국가별 귀국 주의사항 */
  var INBOUND_FROM = {
    japan: {
      summary: '일본에서 귀국할 때도 일본산 소·돼지고기·생과일은 예외 없이 반입 금지입니다. 면세점에서 산 일본 과자 중 고기·생과일이 들어간 제품은 두고 오세요.',
      items: [
        { id: 'in-jp-1', name: '일본산 육류·생과일·쌀', status: 'banned', detail: '일본에서 유행하는 구제역·아프리카돼지열병·과수화상병 등을 막기 위해 일본산 소·돼지고기와 생과일·쌀은 예외 없이 반입 금지입니다. 일본 면세점의 육포·과일잼(멸균 가공 제외)·사과·딸기 등은 가져오지 마세요.' },
        { id: 'in-jp-2', name: '일본 여행 후 — 일본산 가공식품', status: 'allowed', detail: '고기·동물성 성분이 없는 가공식품(초콜릿·센베이·말차 스낵·볶은 견과)은 대체로 가능합니다. 성분표에 쇠고기·돼지고기·닭고기·유제품·계란이 있는지 확인하세요.' }
      ],
      checklist: [{ id: 'in-jp-c1', text: '일본 면세점에서 산 육포·소시지·고기만두·생과일은 가방에서 뺐나요?' }],
      notes: ['일본은 한국과 가까워 지난 여름 특별검역에서 적발 사례가 많았던 노선입니다. 특히 육류·과일 적발이 잦습니다.']
    },
    usa: {
      summary: '미국에서 귀국할 때 미국산 육류·육포도 반입 금지입니다. 미국 일부 주는 질병관리청 중점검역관리지역으로 Q-CODE 제출이 의무입니다.',
      items: [
        { id: 'in-us-1', name: '미국산 육류·육가공품·생과일', status: 'banned', detail: '미국산 쇠고기·돼지고기·육포(jerky)·소시지와 오렌지·딸기 등 생과일은 반입 금지입니다. 신고 없이 반입하다 적발되면 과태료 대상입니다.' },
        { id: 'in-us-2', name: '볶은 견과·건과일', status: 'allowed', detail: '아몬드·피스타치오 등 볶은 견과와 건포도·크랜베리 같은 건과일은 가공식품으로 대체로 가능합니다. 생땅콩·생아몬드·생과일은 검역 대상이니 피하세요.' }
      ],
      checklist: [{ id: 'in-us-c1', text: '뉴멕시코주·미시간주·워싱턴주를 다녀왔다면 Q-CODE를 입력했나요?' }],
      notes: ['미국 뉴멕시코주는 페스트, 미시간주·워싱턴주는 조류인플루엔자 인체감염증 중점검역관리지역(2026년 4분기)입니다.']
    },
    australia: {
      summary: '호주산 쇠고기·양고기·유제품·꿀은 상업 수입은 가능해도 여행객 휴대 반입은 금지입니다. 마카다미아·건과일 등 선물도 성분을 확인하세요.',
      items: [
        { id: 'in-au-1', name: '호주산 육류·유제품·꿀·생과일', status: 'banned', detail: '호주산 쇠고기·양고기·유제품(우유·치즈)·계란·꿀과 생과일(체리·포도 등)은 여행객 휴대 반입이 금지됩니다. 한국 검역본부가 축산물 검역증명서를 요구합니다.' },
        { id: 'in-au-2', name: '호주 매카다미아·건과일·초콜릿', status: 'allowed', detail: '가공·건조된 견과(볶은 마카다미아)와 초콜릿·과자 등 가공식품은 대체로 가능합니다. 다만 원물·생견과·꿀·건과일은 검역 신고 대상이니 확인하세요.' }
      ],
      checklist: [{ id: 'in-au-c1', text: '호주에서 산 꿀·치즈·육류·생과일은 가방에서 뺐나요?' }],
      notes: ['호주는 한국과 계절이 반대라 과일·채소 반입 검역이 특히 엄격합니다.']
    },
    taiwan: {
      summary: '대만산 돼지고기와 가공품(육포·소시지·완제품)은 한국에도 반입이 금지입니다. 타이완에서 오는 항공편은 검역이 강화되는 편입니다.',
      items: [
        { id: 'in-tw-1', name: '대만산 육류·육가공품·생과일', status: 'banned', detail: '대만은 한국이 아프리카돼지열병 방역 지역으로 관리하는 곳이라 대만산 돼지고기·육가공품(육포·육송·소시지·만두)은 반입할 수 없습니다. 대만산 망고·파파야·구아바 등 생과일도 반입 금지입니다.' },
        { id: 'in-tw-2', name: '대만산 건과일·볶은 견과', status: 'allowed', detail: '건과일(건망고 등 가공품)과 볶은 견과·차·고기 없는 과자는 대체로 가능합니다. 성분표에 고기·동물성 성분이 없어야 합니다.' }
      ],
      checklist: [{ id: 'in-tw-c1', text: '대만에서 산 육포·소시지·고기 과자·생과일은 가방에서 뺐나요?' }],
      notes: ['대만은 한국 검역본부가 아프리카돼지열병 발생 지역으로 지정한 곳입니다. 타이완에서 온 여행객은 검역본부가 집중 단속합니다.']
    },
    vietnam: {
      summary: '베트남에서 귀국할 때 생과일(망고스틴·드래건프루트·망고 등)과 육류는 반입 금지입니다. 검역본부가 베트남·태국·중국 노선을 집중 검역합니다.',
      items: [
        { id: 'in-vn-1', name: '베트남산 육류·생과일', status: 'banned', detail: '베트남산 돼지고기·가금류·육가공품과 망고스틴·드래건프루트·망고·두리안 등 생과일은 반입 금지입니다. 시장에서 산 건어·육포도 성분과 검역 여부를 확인하세요.' },
        { id: 'in-vn-2', name: '베트남산 가공식품·커피', status: 'allowed', detail: '커피·볶은 견과·과자 등 가열·가공한 식물성 식품은 가능합니다. 고기·동물성 성분이 든 가공품은 동물검역 대상입니다.' }
      ],
      checklist: [{ id: 'in-vn-c1', text: '베트남에서 산 생과일·육류·육포를 가방에서 뺐나요?' }],
      notes: ['검역본부가 여름·명절 기간 베트남·태국·중국 노선에 검역 인력과 탐지견을 집중 배치합니다.']
    },
    thailand: {
      summary: '태국산 망고·두리안·망고스틴 등 생과일은 반입 금지입니다. 태국에서 넘어오는 가방은 검역본부가 집중 단속하는 노선 중 하나입니다.',
      items: [
        { id: 'in-th-1', name: '태국산 생과일·육류', status: 'banned', detail: '태국산 망고·두리안·망고스틴·용과·람부탄 등 생과일과 돼지고기·가금류·육가공품은 반입 금지입니다. 시장에서 산 잘린 과일도 가져올 수 없습니다.' },
        { id: 'in-th-2', name: '태국산 건과일·가공품', status: 'allowed', detail: '건망고·건두리안·코코넛 칩·과자 등 가공식품은 대체로 가능합니다. 태국 FDA 한도와 무관하게 한국 기준으로 고기·동물성 성분이 없어야 합니다.' }
      ],
      checklist: [{ id: 'in-th-c1', text: '태국에서 산 생과일·시장 과일·육류를 가방에서 뺐나요?' }],
      notes: ['태국에서 사온 망고·두리안은 공항 통관 전에 드시거나 두고 오세요. 기내식에 나온 과일도 반입 금지입니다.']
    },
    europe: {
      summary: '유럽에서 귀국할 때 유럽산 치즈·햄·소시지·버터는 반입 금지입니다. 초콜릿·비스킷·고기 성분 없는 가공식품은 가능합니다.',
      items: [
        { id: 'in-eu-1', name: '유럽산 치즈·햄·소시지·생과일', status: 'banned', detail: '유럽산 치즈·버터·요거트·햄·소시지·파테와 체리·포도·사과 등 생과일은 반입 금지입니다. 동물검역·식물검역 대상이라 신고해도 반입하기 어렵습니다.' },
        { id: 'in-eu-2', name: '유럽산 초콜릿·비스킷·커피', status: 'allowed', detail: '고기·동물성 성분이 없는 초콜릿·비스킷·과자·커피·볶은 견과는 대체로 가능합니다. 치즈·버터가 든 과자·초콜릿은 성분을 확인하세요.' }
      ],
      checklist: [{ id: 'in-eu-c1', text: '유럽에서 산 치즈·햄·소시지·생과일은 가방에서 뺐나요?' }],
      notes: ['유럽산 가공육·치즈는 한국 동물검역 대상입니다. 선물용으로 사 두었다면 통관 전에 포기하세요.']
    }
  };

  /* ----------------------------------------------------- 상비약 준비 공통 카드 */
  var MED_KIT = [
    { id: 'med-rx', title: '영문 처방전·의사 소견서', text: '약의 성분명(일반명), 용량, 1일 복용량, 투약 일수, 환자 이름, 처방 의사 성명·면허번호·연락처를 영문으로 적습니다. 종이와 휴대폰 사진을 둘 다 준비하세요.' },
    { id: 'med-box', title: '원래 용기·약국 라벨 그대로', text: '알약을 다른 통에 섞지 말고 약국에서 받은 원래 포장·라벨을 유지하세요. 라벨과 영문 처방전의 약 이름이 같아야 통관이 빠릅니다.' },
    { id: 'med-days', title: '여행 일수 + 3~5일 여유분만', text: '목적지별 허용 기간(일본 처방약 1개월, 호주 3개월, 태국 30일, 베트남 마약류 7일 등)을 넘기면 압수·처벌 대상이 될 수 있습니다.' },
    { id: 'med-carry', title: '필수약은 기내 가방에', text: '상비약·처방약·인슐린은 위탁 수하물이 아닌 기내 가방에 넣으세요. 액체약은 100ml 이하 용기·1L 지퍼백 기준을 따르고, 의료용 액체는 검색대에 미리 알리세요.' },
    { id: 'med-ing', title: '성분표 확인 — 국제 공통 주의 성분', text: '슈도에페드린(감기·코막힘약), 코데인·트라마돌(기침·진통약), 졸피뎀·디아제팜·알프라졸람(수면·신경안정제), 메틸페니데이트·암페타민(ADHD·식욕억제), 덱스트로메토르판(한국 향정신성). 나라마다 반입 금지·사전 허가 대상이 달라요.' }
  ];

  /* ------------------------------------------------------------- 도우미 */
  function str(value) {
    return String(value === undefined || value === null ? '' : value);
  }

  function directionById(id) {
    for (var i = 0; i < DIRECTIONS.length; i++) if (DIRECTIONS[i].id === id) return DIRECTIONS[i];
    return null;
  }

  function countryById(id) {
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].id === id) return COUNTRIES[i];
    return null;
  }

  function sortItems(items) {
    var copy = items.slice();
    copy.sort(function (a, b) {
      var sa = STATUS_ORDER[a.status] === undefined ? 9 : STATUS_ORDER[a.status];
      var sb = STATUS_ORDER[b.status] === undefined ? 9 : STATUS_ORDER[b.status];
      return sa - sb;
    });
    return copy;
  }

  function getContent(directionId, countryId) {
    var dir = directionById(directionId) || DIRECTIONS[0];
    var country = countryById(countryId) || COUNTRIES[0];

    if (dir.id === 'inbound') {
      var from = INBOUND_FROM[country.id] || {};
      var inItems = sortItems((from.items || []).concat(KOREA_INBOUND.items));
      var inMeds = KOREA_INBOUND.meds.slice();
      var inChecklist = KOREA_INBOUND.checklist.concat(from.checklist || []);
      return {
        direction: dir.id,
        directionLabel: dir.label,
        countryId: country.id,
        countryLabel: country.label,
        headline: country.label + '에서 한국으로 귀국',
        countryHint: '출발 국가',
        summary: from.summary || country.label + '에서 한국으로 들어올 때의 세관·검역 기준입니다.',
        items: inItems,
        meds: inMeds,
        checklist: inChecklist,
        qcode: {
          level: country.qcode,
          note: country.qcodeNote,
          title: KOREA_INBOUND.qcodeTitle,
          steps: KOREA_INBOUND.qcodeSteps
        },
        notes: (from.notes || []).concat(KOREA_INBOUND.notes),
        links: (from.links || KOREA_INBOUND.links)
      };
    }

    var out = OUTBOUND[country.id] || OUTBOUND.japan;
    return {
      direction: dir.id,
      directionLabel: dir.label,
      countryId: country.id,
      countryLabel: country.label,
      headline: country.label + ' 입국 기준',
      countryHint: '목적지 국가',
      summary: out.summary,
      items: sortItems(out.items),
      meds: out.meds,
      checklist: out.checklist,
      qcode: null,
      notes: out.notes || [],
      links: out.links || []
    };
  }

  function countByStatus(items) {
    var counts = { banned: 0, limited: 0, declare: 0, allowed: 0 };
    for (var i = 0; i < items.length; i++) {
      if (counts[items[i].status] !== undefined) counts[items[i].status]++;
    }
    return counts;
  }

  function checkKey(directionId, countryId, itemId) {
    return str(directionId) + '|' + str(countryId) + '|' + str(itemId);
  }

  function progress(content, checked, directionId, countryId) {
    var total = content && content.checklist ? content.checklist.length : 0;
    var done = 0;
    var map = checked || {};
    if (content && content.checklist) {
      for (var i = 0; i < content.checklist.length; i++) {
        if (map[checkKey(directionId || content.direction, countryId || content.countryId, content.checklist[i].id)]) done++;
      }
    }
    return { done: done, total: total, percent: total ? Math.round(done / total * 100) : 0 };
  }

  function loadState() {
    var fallback = { direction: 'outbound', country: 'japan', checked: {} };
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return fallback;
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      var data = JSON.parse(raw);
      return {
        direction: directionById(data.direction) ? data.direction : 'outbound',
        country: countryById(data.country) ? data.country : 'japan',
        checked: data.checked && typeof data.checked === 'object' ? data.checked : {}
      };
    } catch (err) {
      return fallback;
    }
  }

  function saveState(state) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          direction: state.direction,
          country: state.country,
          checked: state.checked || {}
        }));
      }
    } catch (err) { /* 무시 */ }
  }

  var api = {
    UPDATED: UPDATED,
    STORAGE_KEY: STORAGE_KEY,
    VERSION: VERSION,
    DIRECTIONS: DIRECTIONS,
    COUNTRIES: COUNTRIES,
    STATUS: STATUS,
    MED_LEVELS: MED_LEVELS,
    OUTBOUND: OUTBOUND,
    KOREA_INBOUND: KOREA_INBOUND,
    INBOUND_FROM: INBOUND_FROM,
    MED_KIT: MED_KIT,
    directionById: directionById,
    countryById: countryById,
    getContent: getContent,
    countByStatus: countByStatus,
    checkKey: checkKey,
    progress: progress,
    loadState: loadState,
    saveState: saveState
  };
  g.CustomsQuarantine = api;

  /* ================================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = { direction: 'outbound', country: 'japan', checked: {} };
  var current = null;

  function el(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function renderDirections() {
    var box = el('cq-dirs');
    if (!box) return;
    box.innerHTML = DIRECTIONS.map(function (d) {
      var on = state.direction === d.id;
      return '<button type="button" class="chip chip--filter cq__chip' + (on ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-cq-dir="' + esc(d.id) + '"' +
        ' title="' + esc(d.caption) + '">' + esc(d.label) + '</button>';
    }).join('');
  }

  function renderCountries() {
    var box = el('cq-countries');
    if (!box) return;
    var label = el('cq-country-label');
    if (label) label.textContent = state.direction === 'inbound' ? '출발 국가' : '목적지 국가';
    var radios = state.direction === 'inbound' ? 'radiogroup' : 'radiogroup';
    box.setAttribute('role', radios);
    box.innerHTML = COUNTRIES.map(function (c) {
      var on = state.country === c.id;
      return '<button type="button" class="chip chip--filter cq__chip' + (on ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-cq-country="' + esc(c.id) + '"' +
        ' title="' + esc(c.en) + '">' + esc(c.label) + '</button>';
    }).join('');
  }

  function renderSummary() {
    var box = el('cq-summary');
    if (!box || !current) return;
    var counts = countByStatus(current.items);
    box.innerHTML = '<strong>' + esc(current.headline) + '</strong>' +
      '<span>' + esc(current.summary) + '</span>' +
      '<span class="cq__stats">반입 금지 ' + counts.banned + ' · 조건부·허가 ' + counts.limited +
      ' · 신고·검역 ' + counts.declare + ' · 가능 ' + counts.allowed +
      ' · <span class="cq__date">기준일 ' + esc(UPDATED) + '</span></span>';
  }

  function itemHtml(item) {
    var st = STATUS[item.status] || STATUS.declare;
    return '<article class="cq__card cq__card--' + esc(item.status) + '" data-cq-item="' + esc(item.id) + '">' +
      '<header class="cq__card-head">' +
        '<h4 class="cq__card-name">' + esc(item.name) + '</h4>' +
        '<span class="cq__badge cq__badge--' + esc(item.status) + '">' + esc(st.label) + '</span>' +
      '</header>' +
      '<p class="cq__card-body">' + esc(item.detail) + '</p>' +
    '</article>';
  }

  function renderItems() {
    var box = el('cq-items');
    if (!box || !current) return;
    box.innerHTML = current.items.map(itemHtml).join('');
  }

  function medHtml(m) {
    var lv = MED_LEVELS[m.level] || MED_LEVELS.check;
    return '<article class="cq__med cq__med--' + esc(m.level) + '" data-cq-med="' + esc(m.id) + '">' +
      '<header class="cq__card-head">' +
        '<h4 class="cq__card-name">' + esc(m.name) + '</h4>' +
        '<span class="cq__badge cq__badge--' + esc(m.level) + '">' + esc(lv.label) + '</span>' +
      '</header>' +
      '<p class="cq__card-body">' + esc(m.detail) + '</p>' +
    '</article>';
  }

  function renderMeds() {
    var box = el('cq-meds');
    if (!box || !current) return;
    box.innerHTML = current.meds.map(medHtml).join('');
  }

  function renderKit() {
    var box = el('cq-kit');
    if (!box) return;
    box.innerHTML = MED_KIT.map(function (k) {
      return '<article class="cq__kititem" data-cq-kit="' + esc(k.id) + '">' +
        '<h4 class="cq__kit-title">' + esc(k.title) + '</h4>' +
        '<p class="cq__card-body">' + esc(k.text) + '</p>' +
      '</article>';
    }).join('');
  }

  function renderQcode() {
    var box = el('cq-qcode');
    if (!box) return;
    if (!current || !current.qcode) {
      box.innerHTML = '';
      box.hidden = true;
      return;
    }
    box.hidden = false;
    var q = current.qcode;
    box.innerHTML = '<h3 class="cq__sub" id="cq-qcode-title">' + esc(q.title) + '</h3>' +
      '<p class="cq__qcode-level"><span class="cq__badge cq__badge--declare">' + esc(q.level) + '</span>' +
      '<span>' + esc(q.note) + '</span></p>' +
      '<ol class="cq__steps">' + q.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
  }

  function renderChecklist() {
    var box = el('cq-checklist');
    if (!box || !current) return;
    var keyDir = state.direction;
    var keyCountry = state.country;
    box.innerHTML = current.checklist.map(function (item) {
      var key = checkKey(keyDir, keyCountry, item.id);
      var on = !!state.checked[key];
      return '<li class="cq__checkitem">' +
        '<label class="cq__checklabel">' +
          '<input type="checkbox" class="cq__checkbox" data-cq-check="' + esc(item.id) + '"' + (on ? ' checked' : '') + ' />' +
          '<span>' + esc(item.text) + '</span>' +
        '</label>' +
      '</li>';
    }).join('');
    var p = progress(current, state.checked, keyDir, keyCountry);
    var text = el('cq-progress');
    var bar = el('cq-bar');
    if (text) text.textContent = p.done + ' / ' + p.total + ' 완료';
    if (bar) bar.style.width = p.percent + '%';
    var reset = el('cq-reset');
    if (reset) reset.disabled = p.done === 0;
  }

  function renderNotes() {
    var box = el('cq-notes');
    if (!box || !current) return;
    box.innerHTML = current.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
    var links = el('cq-links');
    if (links) {
      links.innerHTML = current.links.map(function (l) {
        return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a>';
      }).join('');
    }
  }

  function renderAll() {
    current = getContent(state.direction, state.country);
    renderDirections();
    renderCountries();
    renderSummary();
    renderItems();
    renderMeds();
    renderQcode();
    renderChecklist();
    renderNotes();
  }

  function init() {
    var saved = loadState();
    state.direction = saved.direction;
    state.country = saved.country;
    state.checked = saved.checked || {};

    renderKit();
    renderAll();

    var dirs = el('cq-dirs');
    if (dirs) {
      dirs.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-cq-dir]') : null;
        if (!btn) return;
        state.direction = btn.getAttribute('data-cq-dir');
        saveState(state);
        renderAll();
      });
    }

    var countries = el('cq-countries');
    if (countries) {
      countries.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-cq-country]') : null;
        if (!btn) return;
        state.country = btn.getAttribute('data-cq-country');
        saveState(state);
        renderAll();
      });
    }

    var list = el('cq-checklist');
    if (list) {
      list.addEventListener('change', function (event) {
        var box = event.target;
        if (!box || !box.getAttribute) return;
        var id = box.getAttribute('data-cq-check');
        if (!id) return;
        var key = checkKey(state.direction, state.country, id);
        if (box.checked) state.checked[key] = true; else delete state.checked[key];
        saveState(state);
        renderChecklist();
      });
    }

    var reset = el('cq-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        var prefix = state.direction + '|' + state.country + '|';
        var keys = Object.keys(state.checked);
        for (var i = 0; i < keys.length; i++) {
          if (keys[i].indexOf(prefix) === 0) delete state.checked[keys[i]];
        }
        saveState(state);
        renderChecklist();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
