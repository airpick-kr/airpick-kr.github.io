/* =========================================================================
   이륙보드 · 해외여행 예방접종·감염병 체크리스트 (TravelVaccine)
   -------------------------------------------------------------------------
   · 순수 로직(AirPickTravelVaccine)과 화면 연결(TravelVaccineUI)을 나눠 둡니다.
     상수·분류·타임라인·수수료는 tests/travel-vaccine.test.js 에서 검증합니다.
   · 여행 조건 3가지 — 권역 9곳(동남아·남아시아·일본/중국/대만·유럽·북미·
     중남미/남미·아프리카·중동·오세아니아) · 여행 유형 3종(도심/리조트 ·
     로컬/배낭 · 장기체류/봉사) · 출국 예정일.
   · 출국일에서 거꾸로 D-42(6주)·D-28(4주)·D-21(3주)·D-14(2주)·D-10·D-7·D-3·D-Day
     타임라인을 계산하고, 여행지·유형에 맞는 항목을 필수(입국 증명·검역) /
     권장(예방접종·예방약) / 주의(모기·음식·동물·호흡기)로 자동 분류합니다.
   · 기준 (2026-12-30 확인)
       - 질병관리청 여행건강알림e / 해외감염병NOW(’27년 4월까지 여행건강알림e로 자동 전환),
         해외여행 전 예방접종 안내(2026-11-17 최종검토), 국제공인예방접종기관 안내.
       - 황열: 증명서 요구 21개국(아프리카 19 + 볼리비아·프랑스령 기아나) —
         CDC Yellow Book 2026 Table 4.21.4, 질병관리청 국제공인예방접종 가이드.
         황열 위험국가 42개국(아프리카 29·중미남미 13) — CDC Table 4.21.1 / WHO.
         접종 후 10일부터 평생 유효, 9개월~만 59세, 국제공인예방접종지정기관에서만 접종.
         비용(2026-06-15 기준): 백신비 38,250원 + 접종시행비용(6세 이상 19,610원,
         1~5세 20,750원, 1세 미만 22,380원) + 증명서 발급 수수료 1,000원 = 성인 58,860원.
         백신비·증명서 수수료는 종이문서용 정부수입인지, 시행비용은 의료기관 납부.
       - A형간염 2회(0·6~12개월), 장티푸스 주사 1회(D-14·2년) 또는 경구 4캡슐
         (0·2·4일·D-7 완료·3년), 파상풍 Td 10년마다, MMR 2회(4주 간격),
         일본뇌염 불활성화 2회(7~28일 간격·마지막 1주 전), 광견병 3회(0·7·21일),
         말라리아 예방약 출국 1~2주 전부터, 인플루엔자 매년, B형간염 3회(0·1·6개월),
         콜레라 경구 2회, 폴리오 성인 1회 추가.
       - Q-CODE: 2027년 1분기 중점검역관리지역(2027-01-01 시행) 20개국·지역 —
         아시아 1(중국 신장위구르자치구), 중동 3(사우디아라비아·아랍에미리트·카타르),
         아프리카 16(나이지리아·남수단·르완다·부룬디·소말리아·수단·앙골라·에티오피아·
         우간다·잠비아·중앙아프리카공화국·지부티·케냐·콩고·콩고민주공화국·탄자니아).
         중점검역관리지역 방문·경유 입국자는 전원 Q-CODE(또는 건강상태질문서) 제출 의무,
         검역관리지역(15개 감염병 177개국)은 증상이 있을 때 제출 의무. 미제출 시
         1,000만원 이하 과태료. 도착 7일 전부터 입력.
   · 체크 상태·조건은 이 브라우저(localStorage airpick.vaccine.v1)에만 저장합니다.
     서버로 보내지 않으며 기존 저장 키는 건드리지 않습니다.
   · 의료 진단·처방을 대신하지 않는 참고용 안내입니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-30';
  var KEY = 'airpick.vaccine.v1';
  var VERSION = 1;

  var DEFAULTS = { region: 'africa', type: 'city', date: '2027-01-15' };

  /* 공식 기준 숫자·출처 (화면·FAQ 와 같은 값 — tests/travel-vaccine.test.js 에서 검증) */
  var FACTS = {
    updated: UPDATED,
    yfValidityDays: 10,
    yfMinAgeMonths: 9,
    yfMaxAgeYears: 59,
    yfVaccineFee: 38250,
    yfCertFee: 1000,
    yfInjectOver6: 19610,
    yfInject1to5: 20750,
    yfInjectUnder1: 22380,
    yfAdultTotal: 58860,
    choleraVaccineFee: 34230,
    yfRequiredCount: 21,
    yfRiskCount: 42,
    quarantineRegionDiseases: 15,
    quarantineRegionCountries: 177,
    qcodeFromDays: 7,
    qcodeFine: 10000000,
    chickenpoxNo: 0,
    srcKdcaBefore: 'https://kdca.go.kr/kdca/4916/subview.do',
    srcKdcaBeforeName: '질병관리청 — 해외여행 전(예방접종 안내, 2026-11-17 최종검토)',
    srcKdcaInst: 'https://travelhealth.kdca.go.kr/travel/nqs/vaccinInfo.do',
    srcKdcaInstName: '질병관리청 여행건강알림e — 국제공인예방접종기관 안내(지정기관·수수료)',
    srcKdcaFaq: 'https://travelhealth.kdca.go.kr/travel/bbs/BD_selectBbsList.do?q_bbsSn=1057&q_clsfNo=3',
    srcKdcaFaqName: '질병관리청 여행건강알림e — FAQ(황열 접종 연령·유효기간·비용)',
    srcKdcaQcode: 'https://travelhealth.kdca.go.kr/travel/cd/qcoInfo.do',
    srcKdcaQcodeName: '질병관리청 여행건강알림e — Q-CODE 발급 안내',
    srcQ1: 'https://travelhealth.kdca.go.kr/travel/bbs/BD_selectBbs.do?q_bbsDocNo=20261228112748880&q_bbsSn=1026',
    srcQ1Name: '질병관리청 — 2027년 1분기 중점검역관리지역 및 검역관리지역 안내(2027-01-01 기준, 2026-12-28)',
    srcQ4: 'https://travelhealth.kdca.go.kr/travel/bbs/BD_selectBbs.do?q_bbsDocNo=20261223085849400&q_bbsSn=1026',
    srcQ4Name: '질병관리청 — 2026년 4분기 중점검역관리지역 안내(2026-12-23 기준)',
    srcDengue: 'https://travelhealth.kdca.go.kr/travel/bbs/BD_selectBbs.do?q_bbsDocNo=20261224112129982&q_bbsSn=1038',
    srcDengueName: '질병관리청 보도참고자료 — 중남미·동남아 등 뎅기열 유행(2026-12-24)',
    srcCdcYf: 'https://www.cdc.gov/yellow-book/hcp/travel-associated-infections-diseases/yellow-fever.html',
    srcCdcYfName: 'CDC Yellow Book 2026 — Yellow Fever (Table 4.21.1·4.21.4)',
    srcCdcGuide: 'https://wwwnc.cdc.gov/travel/page/vaccine-guide',
    srcCdcGuideName: 'CDC Travelers’ Health — Think Travel Vaccine Guide',
    srcWhoYf: 'https://www.who.int/docs/default-source/travel-and-health/countries-with-risk-of-yellow-fever-transmission.pdf',
    srcWhoYfName: 'WHO International Travel and Health — Countries with risk of yellow fever transmission'
  };

  /* 황열 국제공인예방접종증명서를 요구하는 국가(모든 입국자, CDC Table 4.21.4 / 질병관리청 21개국) */
  var YF_REQUIRED = [
    '가나', '가봉', '기니', '기니비사우', '남수단', '니제르', '말리', '베냉', '부룬디', '부르키나파소',
    '시에라리온', '앙골라', '우간다', '카메룬', '중앙아프리카공화국', '코트디부아르', '콩고', '콩고민주공화국', '토고',
    '볼리비아', '프랑스령 기아나'
  ];
  var YF_REQUIRED_AFRICA = YF_REQUIRED.slice(0, 19);

  /* 황열 위험국가 42개국(CDC Table 4.21.1 / WHO) */
  var YF_RISK = [
    '앙골라', '베냉', '부르키나파소', '부룬디', '카메룬', '중앙아프리카공화국', '차드', '콩고', '코트디부아르',
    '콩고민주공화국', '적도 기니', '에티오피아', '가봉', '감비아', '가나', '기니', '기니비사우', '케냐',
    '라이베리아', '말리', '모리타니', '니제르', '나이지리아', '세네갈', '시에라리온', '남수단', '수단', '토고', '우간다',
    '아르헨티나', '볼리비아', '브라질', '콜롬비아', '에콰도르', '프랑스령 기아나', '가이아나', '파나마', '파라과이',
    '페루', '수리남', '트리니다드 토바고', '베네수엘라'
  ];

  /* 2027년 1분기 중점검역관리지역(2027-01-01 시행) — 20개국·지역 */
  var QCODE_2027Q1 = {
    asia: ['중국 신장위구르자치구'],
    mideast: ['사우디아라비아', '아랍에미리트', '카타르'],
    africa: ['나이지리아', '남수단', '르완다', '부룬디', '소말리아', '수단', '앙골라', '에티오피아', '우간다', '잠비아',
      '중앙아프리카공화국', '지부티', '케냐', '콩고', '콩고민주공화국', '탄자니아']
  };
  var QCODE_2026Q4_NOTE = '2026년 4분기(12-23 기준) 34개국·지역 — 페스트(마다가스카르·몽골·미국 뉴멕시코주·콩고민주공화국), ' +
    '동물인플루엔자 인체감염증(미국 미시간·워싱턴주·방글라데시·브라질·중국 11개 성·캄보디아), MERS(중동 13개국+중국 신장), ' +
    '에볼라(아프리카 13개국), 니파(방글라데시·인도) → 2027년 1분기에는 MERS 4개국·에볼라 16개국만 유지';

  var REGIONS = [
    { id: 'seasia', label: '동남아', countries: '베트남·태국·필리핀·인도네시아·캄보디아·말레이시아·라오스·미얀마·싱가포르·브루나이·동티모르' },
    { id: 'sasia', label: '남아시아', countries: '인도·네팔·스리랑카·방글라데시·파키스탄·몰디브·부탄' },
    { id: 'neasia', label: '일본·중국·대만', countries: '일본·중국·대만·홍콩·마카오·몽골' },
    { id: 'europe', label: '유럽', countries: '서유럽·중부유럽·동유럽·영국·북유럽·튀르키예' },
    { id: 'namerica', label: '북미', countries: '미국·캐나다' },
    { id: 'latam', label: '중남미·남미', countries: '멕시코·중미·카리브·브라질·페루·칠레·아르헨티나' },
    { id: 'africa', label: '아프리카', countries: '북아프리카·서아프리카·동아프리카·남아프리카·마다가스카르' },
    { id: 'mideast', label: '중동', countries: '사우디아라비아·아랍에미리트·카타르·이스라엘·요르단·튀르키예·이란' },
    { id: 'oceania', label: '오세아니아', countries: '호주·뉴질랜드·피지·파푸아뉴기니·태평양 섬나라' }
  ];

  var TYPES = [
    { id: 'city', label: '도심·리조트', note: '호텔·도심 위주, 2주 이내' },
    { id: 'backpack', label: '로컬·배낭', note: '현지 음식·장거리 이동·야외 활동' },
    { id: 'long', label: '장기체류·봉사', note: '1개월 이상, 봉사·의료·교환학생·근무' }
  ];

  var CATS = [
    { id: 'required', label: '필수', badge: '필수', caption: '입국 증명·귀국 검역 — 공식 요구' },
    { id: 'recommend', label: '권장', badge: '권장', caption: '예방접종·예방약 — 여행지와 유형에 맞춰' },
    { id: 'caution', label: '주의', badge: '주의', caption: '모기·음식·동물·호흡기 예방수칙' }
  ];

  var TIMELINE = [
    { d: 42, title: '여행 전 상담·예약', detail: '출국 4~6주 전 병원(여행자 클리닉)에서 상담합니다. 황열은 국제공인예방접종지정기관에 예약하고, A형간염 1차·MMR 1차·일본뇌염 1차·광견병 1차를 이 무렵 시작합니다.' },
    { d: 28, title: '2차 접종·파상풍 10년 확인', detail: 'MMR 2차(4주 간격)·일본뇌염 2차·광견병 2차·B형간염 1차. 파상풍(Td/Tdap)은 10년 내 접종력을 확인합니다.' },
    { d: 21, title: '광견병 접종 시작 마지막 기한', detail: '광견병은 3회(0·7·21일) 또는 2회(0·7일) 일정이라 늦어도 이날 1차를 맞아야 출국 전에 끝납니다.' },
    { d: 14, title: '출국 2주 전 — 늦어도 이번 주까지', detail: 'A형간염 1차·장티푸스 주사·인플루엔자·콜레라·폴리오 접종. 말라리아 예방약은 이 무렵부터 복용을 시작합니다. 질병관리청은 출국 최소 2주 전 접종을 권고합니다.' },
    { d: 10, title: '황열 예방접종 마지막 기한', detail: '황열 백신은 접종 후 10일부터 항체가 생깁니다. 이날까지 맞아야 국제공인예방접종증명서가 유효합니다.' },
    { d: 7, title: '경구백신 완료·Q-CODE 입력 시작', detail: '장티푸스 경구 4캡슐 완료, 일본뇌염 2차(최소 1주 전). 한국 도착 7일 전부터 여행건강알림e의 Q-CODE 발급 메뉴에서 입력할 수 있습니다.' },
    { d: 3, title: '서류·물품 챙기기', detail: '국제공인예방접종증명서, 영문 처방전·복용약 목록, 모기 기피제·긴팔 옷, 여행자보험 증권을 챙깁니다.' },
    { d: 0, title: '출국·귀국 대비', detail: '여권과 함께 증명서를 휴대하고, 귀국 시 발열·기침 등 증상이 있으면 Q-CODE(또는 건강상태질문서)로 검역관에게 신고합니다.' }
  ];

  function inList(v, arr) { return arr.indexOf(v) >= 0; }

  /* --------------------------------------------------------------- 항목 정의
     cat: required | recommend | caution
     due: 출국 D-day 며칠 전까지 (0이면 귀국 후)
     when(ctx): true 일 때만 목록에 넣습니다. */
  var ITEMS = [
    /* ---------------------------------------------------- 필수 */
    { id: 'yellowfever', cat: 'required', due: 10,
      when: function (c) { return c.region === 'africa' || c.region === 'latam'; },
      label: '황열 예방접종 + 국제공인예방접종증명서 (출국 10일 전까지)',
      hint: function (c) {
        if (c.region === 'africa') {
          return '황열 증명서 요구 19개국(가나·가봉·기니·기니비사우·남수단·니제르·말리·베냉·부룬디·부르키나파소·시에라리온·앙골라·우간다·카메룬·중앙아프리카공화국·코트디부아르·콩고·콩고민주공화국·토고) 입국 시 필수. 케냐·나이지리아·에티오피아 등 황열 위험 지역만 가면 권장입니다. 지정기관에서만 접종(9개월~만 59세), 접종 후 10일부터 평생 유효.';
        }
        return '볼리비아·프랑스령 기아나 입국 시 필수. 브라질·페루·콜롬비아·에콰도르 등 황열 위험 지역은 권장입니다. 지정기관에서만 접종(9개월~만 59세), 접종 후 10일부터 평생 유효.';
      } },
    { id: 'qcode', cat: 'required', due: 7,
      when: function (c) { return c.region === 'africa' || c.region === 'mideast' || c.region === 'neasia'; },
      label: '귀국 시 Q-CODE 제출 — 중점검역관리지역 방문·경유(전원 의무)',
      hint: function (c) {
        if (c.region === 'africa') {
          return '2027-01-01 시행 중점검역관리지역 아프리카 16개국(나이지리아·남수단·르완다·부룬디·소말리아·수단·앙골라·에티오피아·우간다·잠비아·중앙아프리카공화국·지부티·케냐·콩고·콩고민주공화국·탄자니아) 방문·경유 시 전원 제출 의무. 그 밖의 아프리카 국가(검역관리지역)는 발열·기침 등 증상이 있을 때만 제출합니다. 한국 도착 7일 전부터 여행건강알림e Q-CODE 발급 메뉴에서 입력하고 QR을 캡처해 두세요. 미제출·허위신고는 1,000만원 이하 과태료.';
        }
        if (c.region === 'mideast') {
          return '2027-01-01 시행 중점검역관리지역 중동 3개국(사우디아라비아·아랍에미리트·카타르) 방문·경유 시 전원 제출 의무. 그 밖의 중동 국가는 검역관리지역으로 증상이 있을 때만 제출합니다. 한국 도착 7일 전부터 여행건강알림e Q-CODE 발급 메뉴에서 입력. 미제출·허위신고는 1,000만원 이하 과태료.';
        }
        return '중점검역관리지역은 중국 신장위구르자치구 1곳(2027-01-01 시행)입니다. 이 지역을 방문·경유하면 전원 Q-CODE 제출 의무. 중국 그 밖 지역과 대만·일본은 검역관리지역으로 발열·기침 등 증상이 있을 때만 제출합니다. 한국 도착 7일 전부터 여행건강알림e Q-CODE 발급 메뉴에서 입력.';
      } },

    /* ---------------------------------------------------- 권장 */
    { id: 'hepa', cat: 'recommend', due: 14,
      when: function (c) { return c.region !== 'europe' && c.region !== 'namerica' && c.region !== 'oceania'; },
      label: 'A형간염 예방접종 (2회: 0·6~12개월 간격)',
      hint: function (c) {
        var base = '40세 미만은 항체검사 없이, 40세 이상은 항체검사 후 접종합니다. 늦어도 출국 2주 전 1차(1회로도 단기 여행은 예방 효과), 2차는 6~12개월 후.';
        if (c.region === 'neasia') return base + ' 일본은 A형간염 위험국가에서 제외되지만 중국·대만·홍콩은 위험 지역입니다.';
        return base;
      } },
    { id: 'typhoid', cat: 'recommend', due: 14,
      when: function (c) {
        if (c.region === 'seasia' || c.region === 'sasia') return true;
        return (c.type === 'backpack' || c.type === 'long') && (c.region === 'africa' || c.region === 'latam' || c.region === 'mideast' || c.region === 'neasia');
      },
      label: '장티푸스 예방접종 (주사 1회 또는 경구 4캡슐)',
      hint: '주사형(지로티프) 1회·출국 2주 전·2년마다 재접종 / 경구형(비보티프) 0·2·4일 4캡슐·출국 1주 전 완료·3년마다 재접종. 접종 전후 1주일은 항균제·말라리아 예방약을 피하세요.' },
    { id: 'tetanus', cat: 'recommend', due: 28,
      when: function () { return true; },
      label: '파상풍·디프테리아(Td/Tdap) — 10년 내 접종 확인',
      hint: '10년 이상 지났거나 접종력이 불확실하면 1회 접종합니다. 소아 접종을 완료하지 않았으면 3회(0·4~8주·6~12개월). 여행 중 상처·동물 물림을 조심하세요.' },
    { id: 'mmr', cat: 'recommend', due: 28,
      when: function () { return true; },
      label: '홍역(MMR) — 면역이 없으면 4주 간격 2회',
      hint: '2026년 미주·동남아 홍역이 전년보다 2배·7배 늘고 방글라데시가 검역관리지역으로 추가됐습니다. 1968년 이후 출생은 접종력을 확인하고, 면역이 없으면 4주 간격 2회. 임신 중이면 생백신은 접종하지 않습니다.' },
    { id: 'flu', cat: 'recommend', due: 14,
      when: function () { return true; },
      label: '인플루엔자(독감) — 매년 1회',
      hint: '유행 시기(10~4월) 여행이면 출국 2주 전 접종. 65세 이상·심장·폐질환·임신 등 고위험군은 특히 권장합니다.' },
    { id: 'je', cat: 'recommend', due: 28,
      when: function (c) { return (c.region === 'seasia' || c.region === 'sasia' || c.region === 'neasia') && (c.type === 'backpack' || c.type === 'long'); },
      label: '일본뇌염 예방접종 (불활성화 2회·7~28일 간격)',
      hint: '1개월 이상 체류하거나 농촌·야외 활동이 많으면 권장합니다. 마지막 접종은 출국 1주 전까지 — D-28 1차, D-7 2차. 모기(저녁·논·축사)가 매개합니다.' },
    { id: 'rabies', cat: 'recommend', due: 21,
      when: function (c) { return c.type === 'backpack' || c.type === 'long' || c.region === 'sasia'; },
      label: '광견병 예방접종 (3회: 0·7·21일)',
      hint: '1개월 이상 체류, 농촌·동굴·트레킹, 개·원숭이 접촉이 많으면 권장합니다. 질병관리청은 3회(0·7·21일), CDC는 2회(0·7일) — 늦어도 D-21에는 1차를 맞아야 출국 전에 끝납니다. 물리면 즉시 비누와 흐르는 물로 15분 세척 후 병원.' },
    { id: 'malaria', cat: 'recommend', due: 14,
      when: function (c) { return inList(c.region, ['africa', 'sasia', 'seasia', 'latam', 'oceania']); },
      label: '말라리아 예방약 (의사 처방)',
      hint: function (c) {
        var base = '출국 1~2주 전부터 복용을 시작합니다(약 종류마다 시작 시점이 달라 의사 처방 필요). 예방약을 먹어도 걸릴 수 있어 귀국 후 2달 이내 열이 나면 즉시 병원에 가고, 긴팔·모기장·기피제를 함께 씁니다.';
        if (c.region === 'oceania') return base + ' 오세아니아에서는 파푸아뉴기니 등 열대 섬 지역만 해당합니다.';
        return base;
      } },
    { id: 'hepb', cat: 'recommend', due: 28,
      when: function (c) { return c.region === 'africa' || c.region === 'seasia' || c.type === 'long'; },
      label: 'B형간염 예방접종 (3회: 0·1·6개월)',
      hint: '아프리카·동남아에서 현지인과 밀접 접촉, 의료·봉사 활동, 장기 체류가 예정이면 권장합니다. 0·1·6개월 3회 — 출국 전에 끝내기 어려우면 1·2차라도 맞습니다.' },
    { id: 'cholera', cat: 'recommend', due: 14,
      when: function (c) { return c.type === 'long' && (c.region === 'africa' || c.region === 'sasia'); },
      label: '콜레라 경구백신 (2회)',
      hint: '봉사·난민캠프·의료 활동 등 노출 위험이 높을 때 권장합니다. 경구 백신 2회(0·1~6주). 현재 입국 조건으로 콜레라 증명서를 요구하는 국가는 없습니다.' },
    { id: 'polio', cat: 'recommend', due: 14,
      when: function (c) { return c.type === 'long' && (c.region === 'sasia' || c.region === 'africa'); },
      label: '소아마비(폴리오) 추가접종 1회',
      hint: '파키스탄·아프가니스탄·나이지리아 등 폴리오 유행 지역에 장기 체류·봉사하면 성인이 된 후 1회 추가접종을 권장합니다.' },

    /* ---------------------------------------------------- 주의 */
    { id: 'mosquito', cat: 'caution', due: 3,
      when: function (c) { return inList(c.region, ['seasia', 'sasia', 'latam', 'africa']); },
      label: '모기 기피제·밝은색 긴팔·긴바지 — 모기 매개 감염병 예방',
      hint: '뎅기열·말라리아·지카·치쿤구니야·일본뇌염. 기피제는 3~4시간 간격으로 바르고, 방충망·에어컨이 있는 숙소를 고르며 풀숲·산 속은 피합니다.' },
    { id: 'dengue', cat: 'caution', due: 3,
      when: function (c) { return inList(c.region, ['seasia', 'sasia', 'latam']); },
      label: '뎅기열 — 국내 예방백신 없음, 모기 물림 방지가 최선',
      hint: '2026-12-19 기준 국내 뎅기열 환자 148명(전년 동기 대비 +34.5%)으로 베트남·인도네시아·필리핀·캄보디아·말레이시아가 많았습니다. 입국 시 발열·두통·근육통이 있으면 검역관에게 신고하고 국립검역소 무료 신속검사를 받으세요.' },
    { id: 'foodwater', cat: 'caution', due: 3,
      when: function (c) { return c.region !== 'europe' && c.region !== 'namerica'; },
      label: '안전한 물·음식 — 생수·끓인 물, 얼음·길거리 음식 주의',
      hint: 'A형간염·장티푸스·여행자 설사 예방. 물은 생수나 끓인 물, 얼음은 피하고, 음식은 익혀 먹고 과일은 껍질을 벗겨 먹습니다. 30초 이상 손 씻기.' },
    { id: 'animal', cat: 'caution', due: 3,
      when: function (c) { return inList(c.region, ['sasia', 'seasia', 'africa', 'latam']) || c.type === 'backpack' || c.type === 'long'; },
      label: '동물 접촉 피하기 — 개·원숭이·박쥐',
      hint: '광견병은 발병하면 치사율이 거의 100%입니다. 동물을 만지거나 먹이를 주지 말고, 물리면 즉시 비누와 흐르는 물로 15분간 씻은 뒤 곧바로 의료기관에서 노출 후 예방접종을 받습니다.' },
    { id: 'tick', cat: 'caution', due: 3,
      when: function (c) { return (c.type === 'backpack' || c.type === 'long') && inList(c.region, ['seasia', 'sasia', 'neasia']); },
      label: '진드기·쯔쯔가무시 — 풀숲·산행 시 긴옷·기피제',
      hint: '풀숲·산길을 걸을 때는 피부 노출을 줄이고, 귀가 후 옷을 털고 샤워합니다. 발열·피부 병변 등이 생기면 진료받으세요.' },
    { id: 'mask', cat: 'caution', due: 3,
      when: function (c) { return c.type === 'long' || c.region === 'neasia' || c.region === 'europe'; },
      label: '호흡기·손위생 — 사람 많은 실내 마스크·손 씻기',
      hint: '인플루엔자·홍역·결핵 등. 발열·기침 증상이 있으면 입국 시 검역관에게 신고하고, 귀국 후에도 증상이 이어지면 의료기관을 찾습니다.' },
    { id: 'qcode_sym', cat: 'caution', due: 7,
      when: function (c) { return !(c.region === 'africa' || c.region === 'mideast' || c.region === 'neasia'); },
      label: '귀국 시 Q-CODE — 검역관리지역 방문 후 증상이 있으면 제출',
      hint: '2026년 4분기 검역관리지역은 15개 감염병 177개국(황열 42·홍역 107·뎅기열 107·콜레라 36·치쿤구니야 43·지카 15·폴리오 18 등)입니다. 발열·기침·두통·발진 등 증상이 있으면 Q-CODE(또는 건강상태질문서) 제출 의무 — 미제출 시 1,000만원 이하 과태료. 한국 도착 7일 전부터 입력.' },
    { id: 'returnsym', cat: 'caution', due: 0,
      when: function () { return true; },
      label: '귀국 후 2주 이내 발열·발진·황달·설사 — 해외여행력 알리기',
      hint: '의료기관을 방문할 때 다녀온 국가를 의료진에게 알리고, 질병관리청 콜센터 1339에 상담하세요. 뎅기열·말라리아는 귀국 후에도 발병할 수 있습니다.' }
  ];

  /* ------------------------------------------------------------ 날짜 도우미 */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function parseISO(iso) {
    var s = trim(iso);
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }
  function toISO(dt) {
    return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
  }
  function addDays(iso, n) {
    var dt = parseISO(iso);
    if (!dt) return '';
    dt.setUTCDate(dt.getUTCDate() + n);
    return toISO(dt);
  }
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  function weekdayKo(iso) {
    var dt = parseISO(iso);
    return dt ? WEEKDAYS[dt.getUTCDay()] : '';
  }
  function formatKo(iso) {
    var dt = parseISO(iso);
    if (!dt) return '';
    return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate()) + ' (' + WEEKDAYS[dt.getUTCDay()] + ')';
  }
  function formatShort(iso) {
    var dt = parseISO(iso);
    if (!dt) return '';
    return (dt.getUTCMonth() + 1) + '월 ' + dt.getUTCDate() + '일 (' + WEEKDAYS[dt.getUTCDay()] + ')';
  }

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
  function typeById(id) { return byId(TYPES, id); }
  function catById(id) { return byId(CATS, id); }
  function itemById(id) {
    for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) return ITEMS[i];
    return null;
  }
  function resolveVal(v, ctx) { return typeof v === 'function' ? v(ctx) : v; }

  /* -------------------------------------------------------------- 조합 */
  function invalidResult(msg) {
    return { valid: false, error: msg || '여행 조건을 확인하세요', conditions: null, ctx: null, items: [], groups: [], timeline: [], total: 0, counts: { required: 0, recommend: 0, caution: 0 }, firstDue: null };
  }

  function evaluate(input) {
    var raw = input || {};
    var region = regionById(raw.region === undefined || raw.region === '' ? DEFAULTS.region : raw.region);
    if (!region) return invalidResult('여행지를 목록에서 고르세요');
    var type = typeById(raw.type === undefined || raw.type === '' ? DEFAULTS.type : raw.type);
    if (!type) return invalidResult('여행 유형을 목록에서 고르세요');
    var dateStr = trim(raw.date === undefined || raw.date === '' ? DEFAULTS.date : raw.date);
    var dt = parseISO(dateStr);
    if (!dt) return invalidResult('출국 예정일을 YYYY-MM-DD 형식으로 입력하세요');
    var year = dt.getUTCFullYear();
    if (year < 2026 || year > 2035) return invalidResult('출국 예정일은 2026~2035년 사이로 입력하세요');
    var dateISO = toISO(dt);

    var ctx = { region: region.id, type: type.id, date: dateISO };
    var auto = [];
    for (var i = 0; i < ITEMS.length; i++) {
      var def = ITEMS[i];
      if (def.when && !def.when(ctx)) continue;
      auto.push({
        id: def.id, cat: def.cat, due: def.due,
        text: String(resolveVal(def.label, ctx)),
        hint: String(resolveVal(def.hint, ctx) || ''),
        dueLabel: def.due > 0 ? 'D-' + def.due + '까지' : '귀국 후'
      });
    }

    var groups = [];
    for (var g1 = 0; g1 < CATS.length; g1++) {
      var list = [];
      for (var j = 0; j < auto.length; j++) if (auto[j].cat === CATS[g1].id) list.push(auto[j]);
      if (!list.length) continue;
      groups.push({ id: CATS[g1].id, label: CATS[g1].label, badge: CATS[g1].badge, caption: CATS[g1].caption, items: list });
    }

    var counts = { required: 0, recommend: 0, caution: 0 };
    for (var k = 0; k < auto.length; k++) counts[auto[k].cat]++;

    var timeline = [];
    var firstDue = null;
    for (var t = 0; t < TIMELINE.length; t++) {
      var st = TIMELINE[t];
      var dueItems = [];
      for (var q = 0; q < auto.length; q++) {
        if (auto[q].due === st.d && st.d > 0) dueItems.push(auto[q].text);
      }
      var dueISO = addDays(dateISO, -st.d);
      timeline.push({
        d: st.d, label: st.d > 0 ? 'D-' + st.d : 'D-Day', title: st.title, detail: st.detail,
        date: dueISO, dateKo: formatKo(dueISO), shortKo: formatShort(dueISO), items: dueItems
      });
    }
    for (var m = 0; m < auto.length; m++) {
      /* 가장 이른 날짜의 마감 = 출국일에서 가장 멀리 떨어진 D-day */
      if (auto[m].due > 0 && (firstDue === null || auto[m].due > firstDue)) firstDue = auto[m].due;
    }

    var conditions = {
      region: region.id, regionLabel: region.label, countries: region.countries,
      type: type.id, typeLabel: type.label, typeNote: type.note,
      date: dateISO, dateKo: formatKo(dateISO), dateShort: formatShort(dateISO)
    };

    return {
      valid: true, error: '', conditions: conditions, ctx: ctx, items: auto, groups: groups, timeline: timeline,
      total: auto.length, counts: counts, firstDue: firstDue
    };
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

  /* ------------------------------------------------------------ 상태 저장 */
  function normalizeCond(raw) {
    var c = raw || {};
    var region = regionById(c.region);
    var type = typeById(c.type);
    var dateStr = trim(c.date);
    var dt = parseISO(dateStr);
    var dateISO = dt ? toISO(dt) : DEFAULTS.date;
    var y = dt ? dt.getUTCFullYear() : 0;
    if (!dt || y < 2026 || y > 2035) dateISO = DEFAULTS.date;
    return {
      region: region ? region.id : DEFAULTS.region,
      type: type ? type.id : DEFAULTS.type,
      date: dateISO
    };
  }
  function parseState(raw) {
    var base = { cond: normalizeCond(null), checked: {} };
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
        if (!/^[a-z0-9_-]+$/.test(k)) continue;
        base.checked[k] = true;
      }
    }
    return base;
  }
  function serializeState(state) {
    var s = state || {};
    return JSON.stringify({ v: VERSION, cond: normalizeCond(s.cond), checked: s.checked || {} });
  }

  /* ------------------------------------------------------------ 요약 텍스트 */
  function summaryText(input, checked) {
    var res = evaluate(input);
    if (!res.valid) return '[이륙보드 해외여행 예방접종 체크리스트]\n' + res.error;
    var c = res.conditions;
    var p = progress(res.items, checked);
    var map = checked || {};
    var lines = [];
    lines.push('[이륙보드 해외여행 예방접종·감염병 체크리스트]');
    lines.push(c.regionLabel + ' · ' + c.typeLabel + ' · 출국 ' + c.dateKo);
    lines.push('진행: ' + p.done + ' / ' + p.total + ' 완료 (' + p.pct + '%) — 필수 ' + res.counts.required + ' · 권장 ' + res.counts.recommend + ' · 주의 ' + res.counts.caution);
    for (var i = 0; i < res.groups.length; i++) {
      var gr = res.groups[i];
      var gp = progress(gr.items, map);
      lines.push('');
      lines.push('[' + gr.label + '] ' + gp.done + '/' + gp.total);
      for (var j = 0; j < gr.items.length; j++) {
        var it = gr.items[j];
        lines.push((map[it.id] ? '☑ ' : '☐ ') + '[' + it.dueLabel + '] ' + it.text);
      }
    }
    lines.push('');
    lines.push('출국 타임라인: ' + res.timeline[0].label + ' ' + res.timeline[0].shortKo + ' 상담 → D-10 황열 → D-7 경구백신·Q-CODE → D-Day ' + res.conditions.dateShort);
    lines.push('airpick-kr.github.io/travel-vaccine.html');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------ 결과 HTML */
  function resultHTML(res, checked) {
    if (!res) return '';
    if (!res.valid) {
      return '<div class="tvac__top tvac__top--need"><span class="tvac__badge tvac__badge--need">입력을 확인하세요</span>' +
        '<p class="tvac__headline">' + esc(res.error) + '</p>' +
        '<p class="tvac__desc">여행지·여행 유형·출국 예정일을 다시 고르세요.</p></div>';
    }
    var c = res.conditions;
    var p = progress(res.items, checked);
    var tone = p.pct >= 100 ? 'ok' : 'info';
    var badge, headline;
    if (p.pct >= 100) {
      badge = '모두 확인 — 출국 준비 완료';
      headline = c.regionLabel + ' · ' + c.typeLabel + ' · ' + c.dateKo + ' 출국 — 체크리스트 ' + res.total + '개를 모두 확인했습니다.';
    } else if (p.done > 0) {
      badge = '체크리스트 ' + res.total + '개 중 ' + p.done + '개 확인 (' + p.pct + '%)';
      headline = c.regionLabel + ' · ' + c.typeLabel + ' · ' + c.dateKo + ' 출국 — ' + res.total + '개 중 ' + p.done + '개를 확인했습니다. ' + (res.total - p.done) + '개 남았습니다.';
    } else {
      badge = '체크리스트 ' + res.total + '개 — 아직 확인 전';
      headline = c.regionLabel + ' · ' + c.typeLabel + ' · ' + c.dateKo + ' 출국 — 예방접종·감염병 체크리스트 ' + res.total + '개를 자동으로 정리했습니다.';
    }
    var desc = '필수 ' + res.counts.required + ' · 권장 ' + res.counts.recommend + ' · 주의 ' + res.counts.caution + '. 항목마다 마감(D-day)이 붙어 있고, 체크한 내용은 이 브라우저에만 저장됩니다.';

    var firstLabel = '';
    if (res.firstDue !== null) {
      var dueISO = addDays(c.date, -res.firstDue);
      firstLabel = 'D-' + res.firstDue + ' · ' + formatShort(dueISO);
    } else {
      firstLabel = '해당 없음';
    }

    var html = '<div class="tvac__top tvac__top--' + tone + '">' +
      '<span class="tvac__badge tvac__badge--' + tone + '">' + esc(badge) + '</span>' +
      '<p class="tvac__headline">' + esc(headline) + '</p>' +
      '<p class="tvac__desc">' + esc(desc) + '</p>' +
      '<ul class="tvac__numbers">' +
      '<li><span>여행 조건</span><strong>' + esc(c.regionLabel + ' · ' + c.typeLabel) + '</strong><em>' + esc(c.typeNote) + '</em></li>' +
      '<li><span>분류</span><strong>' + res.total + '개</strong><em>필수 ' + res.counts.required + ' · 권장 ' + res.counts.recommend + ' · 주의 ' + res.counts.caution + '</em></li>' +
      '<li><span>가장 이른 마감</span><strong>' + esc(firstLabel) + '</strong><em>출국 ' + esc(c.dateKo) + ' 기준</em></li>' +
      '<li><span>진행률</span><strong>' + p.done + ' / ' + p.total + ' (' + p.pct + '%)</strong><em>체크는 이 브라우저에만 저장</em></li>' +
      '</ul><ul class="tvac__rows">';
    var stats = groupStats(res, checked);
    for (var i = 0; i < stats.length; i++) {
      html += '<li><span class="tvac__row-name">' + esc(stats[i].label) + '</span><strong>' + stats[i].done + ' / ' + stats[i].total + ' 확인</strong>' +
        (stats[i].caption ? '<em>' + esc(stats[i].caption) + '</em>' : '') + '</li>';
    }
    html += '</ul>';
    html += '<p class="tvac__foot">기준일 ' + UPDATED + ' · 질병관리청 여행건강알림e·CDC Yellow Book 2026·WHO 기준을 반영했습니다. 의료 진단·처방을 대신하지 않는 참고용 안내이므로 접종 여부와 시기는 의료진·국제공인예방접종지정기관과 상담하고, 입국 요건은 방문국 대사관에 확인하세요.</p></div>';
    return html;
  }

  function groupsHTML(res, checked) {
    if (!res || !res.valid) return '';
    var map = checked || {};
    var out = '';
    for (var i = 0; i < res.groups.length; i++) {
      var gr = res.groups[i];
      var gp = progress(gr.items, map);
      out += '<div class="tvac__group" data-tvac-cat="' + esc(gr.id) + '">' +
        '<div class="tvac__head"><h3 class="tvac__gt">' + esc(gr.label) + '</h3>' +
        '<span class="tvac__gc" id="tvac-gc-' + esc(gr.id) + '">' + gp.done + ' / ' + gp.total + '</span></div>' +
        '<p class="tvac__cap">' + esc(gr.caption) + '</p><ul class="tvac__list">';
      for (var j = 0; j < gr.items.length; j++) {
        var it = gr.items[j];
        var done = !!map[it.id];
        out += '<li class="tvac__item' + (done ? ' is-done' : '') + '" data-tvac-id="' + esc(it.id) + '">' +
          '<label class="tvac__label" for="tvac-chk-' + esc(it.id) + '">' +
          '<input type="checkbox" class="tvac__check" id="tvac-chk-' + esc(it.id) + '" data-tvac-item="' + esc(it.id) + '"' + (done ? ' checked' : '') + ' />' +
          '<span class="tvac__text">' + esc(it.text) + '</span>' +
          '<span class="tvac__kind tvac__kind--' + esc(it.cat) + '">' + esc(catById(it.cat) ? catById(it.cat).badge : '') + '</span>' +
          '<span class="tvac__due">' + esc(it.dueLabel) + '</span>' +
          '</label>' +
          (it.hint ? '<p class="tvac__hint">' + esc(it.hint) + '</p>' : '') +
          '</li>';
      }
      out += '</ul></div>';
    }
    return out;
  }

  function timelineHTML(res) {
    if (!res || !res.valid) return '';
    var out = '';
    for (var i = 0; i < res.timeline.length; i++) {
      var st = res.timeline[i];
      out += '<li class="tvac__stage"><span class="tvac__sd">' + esc(st.label) + '</span>' +
        '<div class="tvac__sbody"><strong class="tvac__st">' + esc(st.title) + '</strong>' +
        '<span class="tvac__sdate">' + esc(st.dateKo) + '</span>' +
        '<p class="tvac__sdesc">' + esc(st.detail) + '</p>' +
        (st.items.length ? '<p class="tvac__sitems">이 날 마감: ' + esc(st.items.join(' · ')) + '</p>' : '') +
        '</div></li>';
    }
    return out;
  }

  /* ================================================================ 화면 연결 */
  var state = { cond: normalizeCond(null), checked: {} };
  var lastRes = null;

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function setStatus(msg) {
    var node = el('tvac-copy-status');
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
    return { region: state.cond.region, type: state.cond.type, date: state.cond.date };
  }
  function syncDomCond() {
    var ids = ['region', 'type', 'date'];
    for (var i = 0; i < ids.length; i++) {
      var n = el('tvac-' + ids[i]);
      if (n) n.value = state.cond[ids[i]];
    }
  }
  function renderProgress() {
    if (!lastRes || !lastRes.valid) return;
    var p = progress(lastRes.items, state.checked);
    var fill = el('tvac-bar');
    if (fill) fill.style.width = p.pct + '%';
    var bar = el('tvac-progressbar');
    if (bar) { bar.setAttribute('aria-valuenow', String(p.pct)); bar.setAttribute('aria-valuetext', p.done + ' / ' + p.total + ' 완료'); }
    var txt = el('tvac-progress');
    if (txt) txt.textContent = p.done + ' / ' + p.total + ' 완료 (' + p.pct + '%)';
    var reset = el('tvac-reset');
    if (reset) reset.disabled = (p.done === 0);
  }
  function renderGroups() {
    var box = el('tvac-groups');
    if (box) box.innerHTML = groupsHTML(lastRes, state.checked);
  }
  function renderTimeline() {
    var box = el('tvac-timeline');
    if (box) box.innerHTML = timelineHTML(lastRes);
  }
  function renderResult() {
    var box = el('tvac-result');
    if (box) box.innerHTML = resultHTML(lastRes, state.checked);
  }
  function renderAll() {
    lastRes = evaluate(condInput());
    renderGroups();
    renderTimeline();
    renderResult();
    renderProgress();
  }
  function refreshCheckState() {
    if (!lastRes || !lastRes.valid) return;
    var box = el('tvac-groups');
    if (box) {
      var items = box.querySelectorAll('li.tvac__item');
      for (var i = 0; i < items.length; i++) {
        var id = items[i].getAttribute('data-tvac-id');
        if (state.checked[id]) items[i].classList.add('is-done');
        else items[i].classList.remove('is-done');
      }
      var stats = groupStats(lastRes, state.checked);
      for (var j = 0; j < stats.length; j++) {
        var gc = el('tvac-gc-' + stats[j].id);
        if (gc) gc.textContent = stats[j].done + ' / ' + stats[j].total;
      }
    }
    renderResult();
    renderProgress();
  }

  function onCondChange() {
    var ids = ['region', 'type', 'date'];
    for (var i = 0; i < ids.length; i++) {
      var n = el('tvac-' + ids[i]);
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
    var id = t.getAttribute('data-tvac-item');
    if (!id) return;
    state.checked = toggle(state.checked, id);
    save();
    setStatus('');
    refreshCheckState();
  }
  function resetChecks() {
    state.checked = {};
    save();
    refreshCheckState();
    var cmsg = el('tvac-copy-status');
    if (cmsg) cmsg.textContent = '체크를 모두 지웠습니다.';
  }
  function copySummary() {
    var text = summaryText(condInput(), state.checked);
    function done(ok) {
      var node = el('tvac-copy-status');
      if (node) node.textContent = ok ? '예방접종 체크리스트를 복사했습니다.' : '복사가 막혔습니다. 체크리스트를 길게 눌러 직접 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }
  function shareSummary() {
    var text = summaryText(condInput(), state.checked);
    function done(result) {
      var node = el('tvac-copy-status');
      if (!node) return;
      if (result === 'shared') node.textContent = '공유 창을 열었습니다.';
      else if (result === 'cancel') node.textContent = '';
      else if (result === 'copied') node.textContent = '공유 기능이 없는 브라우저라 체크리스트를 복사했습니다.';
      else node.textContent = '공유하지 못했습니다. 체크리스트를 길게 눌러 복사하세요.';
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '이륙보드 해외여행 예방접종·감염병 체크리스트', text: text }, done);
    else copySummary();
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('tvac-form')) return;
    var saved = load();
    if (saved) { state.cond = saved.cond; state.checked = saved.checked; }
    syncDomCond();
    var ids = ['region', 'type', 'date'];
    for (var i = 0; i < ids.length; i++) {
      var n = el('tvac-' + ids[i]);
      if (n) n.addEventListener('change', onCondChange);
    }
    var groups = el('tvac-groups');
    if (groups) groups.addEventListener('change', onGroupsChange);
    var copyBtn = el('tvac-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('tvac-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('tvac-reset'); if (resetBtn) resetBtn.addEventListener('click', resetChecks);
    var form = el('tvac-form');
    if (form) form.addEventListener('submit', function (ev) { ev.preventDefault(); });
    renderAll();
  }

  g.AirPickTravelVaccine = {
    UPDATED: UPDATED,
    KEY: KEY,
    VERSION: VERSION,
    DEFAULTS: DEFAULTS,
    FACTS: FACTS,
    YF_REQUIRED: YF_REQUIRED,
    YF_REQUIRED_AFRICA: YF_REQUIRED_AFRICA,
    YF_RISK: YF_RISK,
    QCODE_2027Q1: QCODE_2027Q1,
    QCODE_2026Q4_NOTE: QCODE_2026Q4_NOTE,
    REGIONS: REGIONS,
    TYPES: TYPES,
    CATS: CATS,
    TIMELINE: TIMELINE,
    ITEMS: ITEMS,
    regionById: regionById,
    typeById: typeById,
    catById: catById,
    itemById: itemById,
    parseISO: parseISO,
    addDays: addDays,
    weekdayKo: weekdayKo,
    formatKo: formatKo,
    formatShort: formatShort,
    evaluate: evaluate,
    progress: progress,
    groupStats: groupStats,
    toggle: toggle,
    normalizeCond: normalizeCond,
    parseState: parseState,
    serializeState: serializeState,
    summaryText: summaryText,
    esc: esc,
    resultHTML: resultHTML,
    groupsHTML: groupsHTML,
    timelineHTML: timelineHTML
  };
  g.TravelVaccineUI = {
    init: init,
    render: renderAll,
    state: state,
    currentResult: function () { return lastRes; },
    resetChecks: resetChecks,
    copySummary: copySummary,
    shareSummary: shareSummary,
    onCondChange: onCondChange
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
