/* =========================================================================
   에어픽(AirPick) · 2027 설 연휴 해외여행 현지 음력설(춘절·뗏) 겹침 체크
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickSeollalAbroad)과 화면 연결(SeollalAbroadUI)을 나눕니다.
     계산은 tests/seollal-abroad.test.js 에서 검증합니다.
   · 기준(2026-12-27 정리): 각국 정부·공식 기관이 발표한 2027년 공휴일 일정입니다.
       - 한국: 우주항공청 「2027년 월력요항」(2026-06-29) — 설날 2/7(일),
         설 연휴 2/6(토)~9(화, 2/9 대체공휴일)
       - 베트남: 정부사무소 공문 10065/VPCP-KGVX(2026-10-02) — 뗏 2/6,
         공무원 2/4~10, 민간은 2/3~9·2/4~10·2/5~11 중 선택
       - 중국: 국무원 판공청 国办发明电〔2026〕10号(2026-11-05) — 春节 2/5~13(9일)
       - 대만: 행정원 인사행정총처 2027년(민국 116년) 정부기관 달력(2026-05-21) — 2/4~10(7일)
       - 홍콩: 정부 공보 2027년 일반 공휴일(2026-05-15) — 2/6·2/8·2/9 (2/7 일요일은 초2)
       - 마카오: 특구 관보 제16기(2026-04-22) — 공휴일 2/6~8, 공무원 2/9~10 보충휴일
       - 싱가포르: 인력부(MOM) 2027년 공휴일(2026-06-18) — 2/6·2/7, 2/8 대체휴일
       - 말레이시아: 총리부 BKPP 2027 연방·주 공휴일 일정 — 2/6~7, 대체 2/8(조호르 2/9)
       - 인도네시아: 3부처 공동결정 SKB 3 Menteri(2026-09-15) — 임렉 2/6, cuti bersama 2/5
       - 필리핀: 대통령 포고령 제1427호(2026-09-08) — 2/6 특별 비근무일
       - 브루나이: 총리부 공고 4/2026 — 2/6, 2/8(라마단 시작일, 변경 가능)
       - 태국: 중앙은행 공고 37/2569(2026-08-17) — 2027년 은행 공휴일에 음력설 없음
       - 일본: 내각부 「국민의 축일」 2027년 — 음력설 없음, 2/11 건국기념일·2/23 천황탄생일
       - 미국: 인사관리처(OPM) 2027 연방 공휴일 — 음력설 없음, 2/15 워싱턴 탄생일
       - 호주: 연방·주 공휴일에 음력설 없음
   · 문 닫는 곳·여는 곳·팁은 위 공휴일 일정과 일반적인 여행 관행을 바탕으로 한
     참고 안내입니다. 실제 영업 여부는 방문 전에 확인하세요.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-27';
  var YEAR = 2027;
  var CAL_START = '2027-02-03';
  var CAL_DAYS = 12;

  var KOREA = {
    name: '한국',
    lnyDate: '2027-02-07',
    breakStart: '2027-02-06',
    breakEnd: '2027-02-09',
    offDays: ['2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09'],
    label: '설 연휴 2/6(토)~9(화) 4일',
    note: '설날 2/7(일) · 2/9(화) 대체공휴일'
  };

  var IMPACT_TEXT = { 3: '매우 큼', 2: '큼', 1: '조금', 0: '없음' };
  var RISK = {
    high: { key: 'high', text: '매우 큼', tone: 'need', verdict: '현지 명절과 거의 완전히 겹칩니다' },
    mid: { key: 'mid', text: '큼', tone: 'warn', verdict: '현지 명절과 상당 부분 겹칩니다' },
    low: { key: 'low', text: '조금', tone: 'info', verdict: '현지 명절과 일부만 겹칩니다' },
    none: { key: 'none', text: '없음', tone: 'ok', verdict: '현지 음력설 공휴일과 겹치지 않습니다' }
  };

  /* impact: 3 매우 큼 · 2 큼 · 1 조금 · 0 없음 (현지 명절이 여행에 미치는 영향) */
  var DESTINATIONS = [
    {
      id: 'vietnam', name: '베트남', label: '베트남 — 다낭·하노이·호찌민', aliases: '다낭 하노이 호찌민 나트랑 푸꾸옥 뗏 TET',
      lnyDate: '2027-02-06', lnyName: '뗏 (Tết Nguyên Đán)', lnyShort: '뗏',
      holidayKind: '공공부문 중심 (민간 일정 선택)',
      breakStart: '2027-02-04', breakEnd: '2027-02-10',
      offDays: ['2027-02-04', '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-02-10'],
      publicOnlyDays: [],
      impact: 3,
      summary: '뗏 연휴가 2/4~2/10으로 한국 설 연휴(2/6~9)와 거의 겹칩니다. 식당·시장 휴무와 교통 혼잡이 가장 큰 나라입니다.',
      dateNote: '공무원·공공기관 2/4~2/10(7일) · 민간은 2/3~2/9·2/4~2/10·2/5~2/11 중 선택',
      closed: '시장·소규모 식당·상점·관공서·은행 대부분 휴무(2/5~2/8 특히), 투어·장거리 버스·기차 운행 축소',
      open: '호텔·리조트·공항, 일부 한인·관광지 식당, 대형 관광지(인파 많음)',
      tip: '2/4~2/8 식당·투어는 미리 예약하고 현금을 넉넉히 준비하세요. 2/9~2/10부터 시내 상점이 정상화됩니다.',
      source: '베트남 정부사무소 공문 10065/VPCP-KGVX(2026-10-02): 뗏 2/6, 공무원 2/4~2/10'
    },
    {
      id: 'china', name: '중국', label: '중국 — 상하이·베이징·칭다오', aliases: '상하이 베이징 칭다오 청도 선양 다롄 춘절 春节',
      lnyDate: '2027-02-06', lnyName: '춘절 (春节)', lnyShort: '춘절',
      holidayKind: '전국 공휴일',
      breakStart: '2027-02-05', breakEnd: '2027-02-13',
      offDays: ['2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11', '2027-02-12', '2027-02-13'],
      publicOnlyDays: [],
      impact: 3,
      summary: '중국 춘절 연휴가 2/5~2/13 9일입니다. 한국 설 연휴(2/6~9)보다 앞뒤로 길어 이동·관광지 혼잡이 큽니다.',
      dateNote: '2/5(除夕)~2/13(정월 초8) 9일 · 1/31(일)·2/14(일) 대체근무',
      closed: '관공서·은행·택배·소규모 식당·상점 다수 휴무, 관광지 사전예약제 확대·입장 대기',
      open: '대형 쇼핑몰·체인점·호텔·공항, 주요 관광지(매우 혼잡)',
      tip: '2/5~2/6·2/13 이동일은 기차·항공권이 매진되기 쉬우니 미리 예약하세요. 인기 관광지는 온라인 사전예약이 필요합니다.',
      source: '중국 국무원 판공청 国办发明电〔2026〕10号(2026-11-05): 春节 2/5~2/13'
    },
    {
      id: 'taiwan', name: '대만', label: '대만 — 타이베이·가오슝', aliases: '타이베이 가오슝 타이중 지우펀 춘절 春節',
      lnyDate: '2027-02-06', lnyName: '춘절 (春節)', lnyShort: '춘절',
      holidayKind: '전국 공휴일 (정부기관·학교 휴무)',
      breakStart: '2027-02-04', breakEnd: '2027-02-10',
      offDays: ['2027-02-04', '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-02-10'],
      publicOnlyDays: [],
      impact: 3,
      summary: '대만 춘절 연휴가 2/4~2/10 7일입니다. 2/5~2/7은 야시장·소규모 식당 휴무가 많아 식사 계획을 미리 세워야 합니다.',
      dateNote: '2/4(小年夜)·2/5(除夕)·2/6~8(春節)·2/9~10(補假) 7일 · 2/11 복귀',
      closed: '야시장 일부·소규모 식당·상점·박물관 일부 휴무(특히 2/5~2/7), 관공서·은행 휴무',
      open: '편의점·백화점·체인 식당·호텔·온천, 주요 관광지',
      tip: '2/5~2/7은 식당·야시장 영업 여부를 미리 확인하세요. 고속철도·버스 예약을 서둘러야 합니다.',
      source: '대만 행정원 인사행정총처 2027년(민국 116년) 정부기관 달력(2026-05-21): 2/4~2/10'
    },
    {
      id: 'hongkong', name: '홍콩', label: '홍콩', aliases: 'HKG 침사추이 몽콕 디즈니랜드 오션파크',
      lnyDate: '2027-02-06', lnyName: '음력설 (農曆新年)', lnyShort: '음력설',
      holidayKind: '전국 공휴일',
      breakStart: '2027-02-06', breakEnd: '2027-02-09',
      offDays: ['2027-02-06', '2027-02-08', '2027-02-09'],
      publicOnlyDays: [],
      impact: 3,
      summary: '홍콩은 2/6(초1)·2/8(초3)·2/9(초4 대체)이 공휴일이고 2/7(일)이 초2라 4일 연휴입니다. 작은 상점 휴무가 많습니다.',
      dateNote: '2/6(초1)·2/8(초3)·2/9(초4 대체) 공휴일 — 2/7(일)이 초2라 2/9를 대체휴일로 지정',
      closed: '작은 상점·식당 일부 휴무, 관공서·은행 2/6·2/8·2/9 휴무',
      open: '대형 쇼핑몰·체인점·호텔·테마파크, 2/7(일)은 일반 일요일처럼 영업',
      tip: '디즈니랜드·오션파크는 연휴에 혼잡하고 가격이 오릅니다. 2/10부터 대부분 정상 영업입니다.',
      source: '홍콩 정부 공보 2027년 일반 공휴일(2026-05-15): 2/6·2/8·2/9'
    },
    {
      id: 'macau', name: '마카오', label: '마카오', aliases: 'MAC 카지노 베네시안',
      lnyDate: '2027-02-06', lnyName: '음력설 (農曆新年)', lnyShort: '음력설',
      holidayKind: '전국 공휴일',
      breakStart: '2027-02-06', breakEnd: '2027-02-08',
      offDays: ['2027-02-06', '2027-02-07', '2027-02-08'],
      publicOnlyDays: ['2027-02-09', '2027-02-10'],
      impact: 2,
      summary: '마카오 공휴일은 2/6~2/8이고 공무원은 2/9~2/10도 보충휴일입니다. 카지노·리조트는 정상 영업합니다.',
      dateNote: '공휴일 2/6~8 · 공무원은 2/5 오후 휴무·2/9~10 보충휴일',
      closed: '관공서·은행·작은 상점 일부 휴무(2/6~8), 현지인 식당 일부 휴무',
      open: '카지노·호텔·리조트·대형 쇼핑몰은 연중 정상 영업',
      tip: '카지노·리조트는 연중무휴라 큰 불편은 없지만 현지 식당은 2/6~8 휴무가 있을 수 있어 호텔 식음 위주로 준비하세요.',
      source: '마카오 특구 관보 제16기(2026-04-22)·gov.mo 2027년 공휴일: 2/6~8, 공무원 2/9~10 보충휴일'
    },
    {
      id: 'singapore', name: '싱가포르', label: '싱가포르', aliases: 'SIN 창이 센토사 마리나베이',
      lnyDate: '2027-02-06', lnyName: '중국설 (Chinese New Year)', lnyShort: '중국설',
      holidayKind: '전국 공휴일',
      breakStart: '2027-02-06', breakEnd: '2027-02-08',
      offDays: ['2027-02-06', '2027-02-07', '2027-02-08'],
      publicOnlyDays: [],
      impact: 2,
      summary: '싱가포르는 2/6~2/7이 공휴일이고 2/8(월)이 대체휴일이라 3일 연휴입니다. 차이나타운·리버밸리가 특히 붐빕니다.',
      dateNote: '2/6(토)·2/7(일) 공휴일, 2/8(월) 대체휴일',
      closed: '일부 중국계 상점·식당 휴무, 관공서·은행·학교 휴무(2/8)',
      open: '대부분의 쇼핑몰·호텔·관광지·센토사',
      tip: '2/6~8 3일 연휴로 차이나타운·리버밸리가 붐빕니다. 2/9부터 관공서·은행이 정상화됩니다.',
      source: '싱가포르 인력부(MOM) 2027년 공휴일(2026-06-18): 2/6·2/7·2/8(월 대체)'
    },
    {
      id: 'malaysia', name: '말레이시아', label: '말레이시아 — 쿠알라룸푸르·코타키나발루', aliases: '쿠알라룸푸르 KL 페낭 코타키나발루 조호르',
      lnyDate: '2027-02-06', lnyName: '중국설 (Tahun Baharu Cina)', lnyShort: '중국설',
      holidayKind: '전국 공휴일 (주별 대체휴일 차이)',
      breakStart: '2027-02-06', breakEnd: '2027-02-08',
      offDays: ['2027-02-06', '2027-02-07', '2027-02-08'],
      publicOnlyDays: [],
      impact: 2,
      summary: '말레이시아는 2/6~2/7이 연방 공휴일이고 대부분 주에서 2/8(월)이 대체휴일입니다(조호르는 2/9).',
      dateNote: '2/6~7 연방 공휴일 · 대체휴일 2/8(월, 쿠알라룸푸르·셀랑고르·페낭 등), 조호르 2/9(화)',
      closed: '중국계 식당·상점 일부 휴무, 관공서·은행 휴무(2/6~8)',
      open: '대형 쇼핑몰·호텔·관광지 대부분 정상',
      tip: '2/8(월)은 대부분 주 대체휴일이고 조호르는 2/9(화)입니다. 페낭·쿠알라룸푸르 중국계 식당은 미리 예약하세요.',
      source: '말레이시아 총리부 BKPP 2027 연방·주 공휴일 일정: 2/6~7, 대체 2/8(조호르 2/9)'
    },
    {
      id: 'indonesia', name: '인도네시아', label: '인도네시아 — 발리·자카르타', aliases: '발리 덴파사르 자카르타 임렉 Imlek',
      lnyDate: '2027-02-06', lnyName: '임렉 (Tahun Baru Imlek 2578)', lnyShort: '임렉',
      holidayKind: '전국 공휴일 1일 + 공동휴일',
      breakStart: '2027-02-05', breakEnd: '2027-02-07',
      offDays: ['2027-02-06'],
      publicOnlyDays: ['2027-02-05'],
      impact: 1,
      summary: '인도네시아는 2/6(토)이 임렉 국경일이고 2/5(금)은 cuti bersama(공공부문 공동휴일)입니다. 발리 여행 영향은 적습니다.',
      dateNote: '2/6(토) 임렉 국경일 · 2/5(금) cuti bersama(공공부문)',
      closed: '관공서·은행 2/6 휴무, 화교계 상점 일부 휴무',
      open: '발리·자카르타 관광지·식당·쇼핑몰 대부분 정상',
      tip: '발리 여행은 영향이 적습니다. 2/5은 cuti bersama로 공공기관이 쉽니다.',
      source: '인도네시아 3부처 공동결정 SKB 3 Menteri(No. 1205·3·2/2026, 2026-09-15): 임렉 2/6, cuti bersama 2/5'
    },
    {
      id: 'philippines', name: '필리핀', label: '필리핀 — 세부·마닐라·보라카이', aliases: '세부 마닐라 보라카이 비논도',
      lnyDate: '2027-02-06', lnyName: '중국설 (Chinese New Year)', lnyShort: '중국설',
      holidayKind: '특별 비근무일 1일',
      breakStart: '2027-02-06', breakEnd: '2027-02-06',
      offDays: ['2027-02-06'],
      publicOnlyDays: [],
      impact: 1,
      summary: '필리핀은 2/6(토) 하루가 특별 비근무일입니다. 세부·보라카이 등 휴양지 여행 영향은 적습니다.',
      dateNote: '2/6(토) Chinese New Year 특별 비근무일 1일',
      closed: '관공서·은행 2/6 휴무, 마닐라 비논도·차이나타운 상점 일부 휴무',
      open: '세부·보라카이·리조트·쇼핑몰 대부분 정상',
      tip: '1일 공휴일이라 여행 영향이 적습니다. 마닐라 비논도·왕빈 차이나타운은 축제로 혼잡합니다.',
      source: '필리핀 대통령 포고령 제1427호(2026-09-08): 2/6 Chinese New Year'
    },
    {
      id: 'brunei', name: '브루나이', label: '브루나이', aliases: 'BWN 반다르스리브가완',
      lnyDate: '2027-02-06', lnyName: '중국설 (Tahun Baharu Cina)', lnyShort: '중국설',
      holidayKind: '전국 공휴일 1일',
      breakStart: '2027-02-06', breakEnd: '2027-02-06',
      offDays: ['2027-02-06'],
      publicOnlyDays: [],
      impact: 1,
      summary: '브루나이는 2/6(토) 하루가 공휴일이고 2/8(월)은 라마단 시작일 공휴일(예정)입니다.',
      dateNote: '2/6(토) 1일 · 2/8(월) 라마단 시작일 공휴일(예정)',
      closed: '관공서·상점 일부 휴무(2/6)',
      open: '호텔·주요 관광지 대부분 정상',
      tip: '1일 공휴일이 토요일과 겹쳐 여행 영향이 적습니다. 2/8(월)은 라마단 시작일 공휴일(예정)입니다.',
      source: '브루나이 총리부 공고 4/2026(2027 공휴일): 2/6, 2/8(라마단 시작일, 변경 가능)'
    },
    {
      id: 'thailand', name: '태국', label: '태국 — 방콕·치앙마이·푸켓', aliases: '방콕 치앙마이 푸켓 푸껫 야오와랏',
      lnyDate: '2027-02-06', lnyName: '음력설 (국가 공휴일 아님)', lnyShort: '음력설(비공휴일)',
      holidayKind: '공휴일 없음 (지역 축제)',
      breakStart: '', breakEnd: '',
      offDays: [],
      publicOnlyDays: [],
      impact: 1,
      summary: '태국은 음력설이 국가 공휴일이 아닙니다. 방콕 야오와랏·푸켓 올드타운·핫야이 축제가 열리고 관공서·은행은 정상 영업합니다.',
      dateNote: '국가 공휴일 없음 · 남부 5개 주 은행 지점만 조건부 휴무',
      closed: '국가 공휴일 아님 — 관공서·은행·대부분 상점 정상 영업',
      open: '모든 관광지·쇼핑몰, 방콕 야오와랏·푸켓 올드타운·핫야이 축제',
      tip: '태국은 음력설이 공휴일이 아닙니다. 방콕 야오와랏·푸켓 올드타운 축제는 관광 명소이고, 중국 춘절(2/5~13) 기간에는 중국인 관광객이 많이 늘어 인기 관광지가 붐빕니다.',
      source: '태국 중앙은행 공고 37/2569(2026-08-17): 2027년 은행 공휴일에 음력설 없음'
    },
    {
      id: 'japan', name: '일본', label: '일본 — 도쿄·오사카·후쿠오카·삿포로', aliases: '도쿄 오사카 후쿠오카 삿포로 오키나와 나하',
      lnyDate: null, lnyName: '음력설 공휴일 없음', lnyShort: '음력설 없음',
      holidayKind: '공휴일 없음 (2/11·2/23 일본 공휴일)',
      breakStart: '', breakEnd: '',
      offDays: [],
      publicOnlyDays: [],
      impact: 0,
      summary: '일본에는 음력설 공휴일이 없습니다. 2/11(목) 건국기념일과 2/23(화) 천황탄생일이 일본 공휴일입니다.',
      dateNote: '음력설 공휴일 없음 · 일본 공휴일 2/11(목) 건국기념일, 2/23(화) 천황탄생일',
      closed: '음력설 공휴일 없음 — 상점·관광지 모두 정상 영업',
      open: '모두 정상 (2/11·2/23은 일본 공휴일)',
      tip: '일본에는 음력설 공휴일이 없습니다. 다만 중국 춘절(2/5~13) 기간 중국인 관광객이 몰려 도쿄·오사카·삿포로가 혼잡할 수 있습니다.',
      source: '일본 내각부 「국민의 축일」 2027년: 2/11 建国記念の日 · 2/23 天皇誕生日 (음력설 없음)'
    },
    {
      id: 'guam', name: '괌·사이판', label: '괌·사이판 — 미국(괌·북마리아나)', aliases: '괌 GUM 사이판 SPN 투몬',
      lnyDate: null, lnyName: '음력설 공휴일 없음', lnyShort: '음력설 없음',
      holidayKind: '공휴일 없음',
      breakStart: '', breakEnd: '',
      offDays: [],
      publicOnlyDays: [],
      impact: 0,
      summary: '괌·사이판에는 음력설 공휴일이 없습니다. 미국 연방 공휴일은 2/15(월) 워싱턴 탄생일입니다.',
      dateNote: '음력설 공휴일 없음 · 미국 연방 공휴일 2/15(월) 워싱턴 탄생일',
      closed: '음력설 공휴일 없음 — 모든 상점·관광지 정상',
      open: '모두 정상',
      tip: '음력설 공휴일이 없어 여행 영향이 없습니다. 설 연휴는 한국 출발 성수기라 항공권·호텔 가격이 높습니다.',
      source: '미국 인사관리처(OPM) 2027 연방 공휴일: 2/15 Washington’s Birthday (음력설 없음)'
    },
    {
      id: 'hawaii', name: '하와이', label: '하와이 — 호놀룰루', aliases: '호놀룰루 HNL 오아후',
      lnyDate: null, lnyName: '음력설 공휴일 없음', lnyShort: '음력설 없음',
      holidayKind: '공휴일 없음',
      breakStart: '', breakEnd: '',
      offDays: [],
      publicOnlyDays: [],
      impact: 0,
      summary: '하와이에는 음력설 공휴일이 없습니다. 미국 연방 공휴일은 2/15(월) 워싱턴 탄생일입니다.',
      dateNote: '음력설 공휴일 없음 · 미국 연방 공휴일 2/15(월) 워싱턴 탄생일',
      closed: '음력설 공휴일 없음 — 모든 상점·관광지 정상',
      open: '모두 정상',
      tip: '음력설 공휴일이 없어 여행 영향이 없습니다. 2월은 하와이 성수기라 숙소를 일찍 예약하세요.',
      source: '미국 인사관리처(OPM) 2027 연방 공휴일: 2/15 Washington’s Birthday (음력설 없음)'
    },
    {
      id: 'australia', name: '호주', label: '호주 — 시드니·멜버른', aliases: '시드니 SYD 멜버른 MEL 케언즈',
      lnyDate: null, lnyName: '음력설 공휴일 없음', lnyShort: '음력설 없음',
      holidayKind: '공휴일 없음',
      breakStart: '', breakEnd: '',
      offDays: [],
      publicOnlyDays: [],
      impact: 0,
      summary: '호주에는 음력설 공휴일이 없습니다. 시드니·멜버른의 중국계 설 축제는 열리지만 상점·관광지는 정상 영업입니다.',
      dateNote: '음력설 공휴일 없음 — 연방·주 공휴일에 음력설 없음',
      closed: '음력설 공휴일 없음 — 모든 상점·관광지 정상',
      open: '모두 정상 (시드니·멜버른 중국계 축제는 열림)',
      tip: '호주는 음력설이 공휴일이 아닙니다. 1~2월은 호주 여름 성수기라 숙소·항공권을 일찍 예약하세요.',
      source: '호주 연방·주 공휴일에 음력설 없음 (2027)'
    }
  ];

  var DEFAULTS = { dest: 'vietnam', start: '2027-02-06', days: 4 };

  var PRESETS = [
    { id: 'vietnam-seollal', label: '베트남 · 설 연휴 2/6~9 · 4일', dest: 'vietnam', start: '2027-02-06', days: 4 },
    { id: 'vietnam-long', label: '베트남 · 연차 붙여 2/6~14 · 9일', dest: 'vietnam', start: '2027-02-06', days: 9 },
    { id: 'china-5', label: '중국 · 2/5~9 · 5일', dest: 'china', start: '2027-02-05', days: 5 },
    { id: 'taiwan-seollal', label: '대만 · 설 연휴 2/6~9 · 4일', dest: 'taiwan', start: '2027-02-06', days: 4 },
    { id: 'hongkong-seollal', label: '홍콩 · 설 연휴 2/6~9 · 4일', dest: 'hongkong', start: '2027-02-06', days: 4 },
    { id: 'japan-seollal', label: '일본 · 설 연휴 2/6~9 · 4일', dest: 'japan', start: '2027-02-06', days: 4 }
  ];

  var DOW = ['일', '월', '화', '수', '목', '금', '토'];

  /* ------------------------------------------------------------ 날짜 도우미 */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function parseISO(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var p = s.split('-');
    var y = parseInt(p[0], 10), m = parseInt(p[1], 10), d = parseInt(p[2], 10);
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }
  function toISO(dt) {
    return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
  }
  function addDaysISO(iso, n) {
    var dt = parseISO(iso);
    if (!dt) return null;
    dt.setUTCDate(dt.getUTCDate() + n);
    return toISO(dt);
  }
  function dowIdx(iso) { var dt = parseISO(iso); return dt ? dt.getUTCDay() : 0; }
  function dowText(iso) { return DOW[dowIdx(iso)]; }
  function mdText(iso) {
    var dt = parseISO(iso);
    return dt ? (dt.getUTCMonth() + 1) + '/' + dt.getUTCDate() : '';
  }
  function mdDow(iso) { return mdText(iso) + '(' + dowText(iso) + ')'; }
  function dotDate(iso) {
    var dt = parseISO(iso);
    return dt ? dt.getUTCFullYear() + '.' + pad2(dt.getUTCMonth() + 1) + '.' + pad2(dt.getUTCDate()) : '';
  }
  function compressRanges(list) {
    if (!list || !list.length) return '';
    var arr = list.slice().sort();
    var out = [], i = 0;
    while (i < arr.length) {
      var start = arr[i], end = arr[i], j = i + 1;
      while (j < arr.length && arr[j] === addDaysISO(start, j - i)) { end = arr[j]; j++; }
      out.push(start === end ? mdText(start) : mdText(start) + '~' + mdText(end));
      i = j;
    }
    return out.join(', ');
  }

  function destById(id) {
    for (var i = 0; i < DESTINATIONS.length; i++) if (DESTINATIONS[i].id === id) return DESTINATIONS[i];
    return DESTINATIONS[0];
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function tripDates(start, days) {
    var out = [];
    for (var i = 0; i < days; i++) out.push(addDaysISO(start, i));
    return out;
  }

  function inRange(d, a, b) { return !!a && !!b && d >= a && d <= b; }

  function riskFor(dest, overlapDays, days) {
    if (!overlapDays || !days) return RISK.none;
    var share = overlapDays / days;
    var score = (dest.impact || 0) * share;
    if (score >= 2.4) return RISK.high;
    if (score >= 1.2) return RISK.mid;
    if (score > 0) return RISK.low;
    return RISK.none;
  }

  function invalidResult(msg) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '여행지와 출발일·일수를 확인하세요',
      desc: '여행지는 목록에서 고르고, 출발일(2027년)과 여행 일수(1~21일)를 입력해 주세요.',
      numbers: [], rows: [], cal: [], foot: ''
    };
  }

  function evaluate(input) {
    var raw = input || {};
    var dest = destById(raw.dest);
    var start = parseISO(raw.start);
    var days = Math.round(Number(raw.days));
    if (!start) return invalidResult('출발일을 2027-MM-DD 형식으로 입력하세요');
    if (start.getUTCFullYear() !== YEAR) return invalidResult('2027년 설 연휴(2/6~9) 기준 자료입니다. 2027년 날짜를 입력하세요');
    if (!isFinite(days) || days < 1 || days > 21) return invalidResult('여행 일수는 1~21일 사이로 입력하세요');

    var startISO = toISO(start);
    var trip = tripDates(startISO, days);
    var endISO = trip[trip.length - 1];

    var hasBreak = !!(dest.breakStart && dest.breakEnd);
    var overlapList = [], offHits = [], halfHits = [];
    for (var i = 0; i < trip.length; i++) {
      var d = trip[i];
      if (hasBreak && inRange(d, dest.breakStart, dest.breakEnd)) overlapList.push(d);
      if (dest.offDays && dest.offDays.indexOf(d) >= 0) offHits.push(d);
      if (dest.publicOnlyDays && dest.publicOnlyDays.indexOf(d) >= 0) halfHits.push(d);
    }
    var overlapDays = overlapList.length;
    var risk = riskFor(dest, overlapDays, days);
    var impactLabel = IMPACT_TEXT[dest.impact] || '없음';

    var badge = dest.name + ' · ' + dest.lnyShort + ' — 겹침 ' + risk.text;
    var headline;
    if (overlapDays > 0) {
      headline = '여행 ' + mdText(startISO) + '~' + mdText(endISO) + '(' + days + '일) 중 ' + overlapDays + '일이 ' + dest.name + ' 현지 명절 휴일 기간과 겹칩니다';
    } else if (dest.lnyDate && !hasBreak) {
      headline = '여행 ' + mdText(startISO) + '~' + mdText(endISO) + '(' + days + '일) · ' + dest.name + '은 음력설이 국가 공휴일이 아닙니다';
    } else if (dest.lnyDate) {
      headline = '여행 ' + mdText(startISO) + '~' + mdText(endISO) + '(' + days + '일)은 ' + dest.name + ' 현지 명절 휴일과 겹치지 않습니다';
    } else {
      headline = '여행 ' + mdText(startISO) + '~' + mdText(endISO) + '(' + days + '일) · ' + dest.name + '에는 음력설 공휴일이 없습니다';
    }
    var desc = dest.summary;

    var numbers = [], rows = [];
    function pushNum(label, strong, em) { numbers.push({ label: label, strong: strong, em: em || '' }); }
    function pushRow(name, strong, em) { rows.push({ name: name, strong: strong, em: em || '' }); }

    var breakDays = hasBreak ? overlapRangeLen(dest.breakStart, dest.breakEnd) : 0;
    var breakText = hasBreak ? ((dest.breakStart === dest.breakEnd ? mdText(dest.breakStart) : mdText(dest.breakStart) + '~' + mdText(dest.breakEnd)) + ' (' + breakDays + '일)') : '없음';
    pushNum('현지 공휴일 기간', breakText, dest.holidayKind);
    pushNum('여행과 겹침', overlapDays + '일 / ' + days + '일', overlapDays ? compressRanges(overlapList) : '겹치는 날 없음');
    pushNum('겹침 위험', risk.text, '현지 영향 ' + impactLabel);
    pushNum('현지 음력설', dest.lnyDate ? mdDow(dest.lnyDate) : '없음', '한국 설날 ' + mdDow(KOREA.lnyDate));

    pushRow('현지 명절', dest.lnyName + (dest.lnyDate ? ' — ' + dotDate(dest.lnyDate) + '(' + dowText(dest.lnyDate) + ')' : ''), '');
    pushRow('공휴일 유형', dest.holidayKind, '');
    pushRow('공식 휴일', dest.dateNote, '');
    pushRow('여행 기간', dotDate(startISO) + ' ~ ' + dotDate(endISO) + ' (' + days + '일)', overlapDays ? ('겹치는 날 ' + compressRanges(overlapList)) : '겹치는 날 없음');
    if (offHits.length) pushRow('공휴일 당일', compressRanges(offHits) + ' (' + offHits.length + '일)', halfHits.length ? ('공공부문 휴일 ' + compressRanges(halfHits)) : '');
    pushRow('문 닫는 곳', dest.closed, '');
    pushRow('여는 곳', dest.open, '');
    pushRow('한국 설날 비교', dest.lnyDate
      ? ('한국 설날 ' + mdDow(KOREA.lnyDate) + ' · 현지 음력설 ' + mdDow(dest.lnyDate) + ' — 표준시 차이로 하루 빠름')
      : ('한국 설날 ' + mdDow(KOREA.lnyDate) + ' · 현지 음력설 공휴일 없음'), '');
    pushRow('팁', dest.tip, '');
    pushRow('출처', dest.source, '');

    /* 달력 띠 2/3~2/14 */
    var cal = [];
    for (var c = 0; c < CAL_DAYS; c++) {
      var cd = addDaysISO(CAL_START, c);
      cal.push({
        date: cd, day: parseInt(cd.slice(8), 10), dow: dowText(cd),
        trip: trip.indexOf(cd) >= 0,
        off: (dest.offDays || []).indexOf(cd) >= 0,
        half: (dest.publicOnlyDays || []).indexOf(cd) >= 0,
        kr: KOREA.offDays.indexOf(cd) >= 0,
        lny: dest.lnyDate === cd
      });
    }

    var foot = '기준일 ' + UPDATED + ' · 각국 정부·공식 기관이 발표한 2027년 공휴일 일정을 정리한 참고 정보입니다. 임시공휴일·추가 발표로 바뀔 수 있으니 출발 전에 항공사·현지 공식 안내를 한 번 더 확인하세요.';

    return {
      valid: true, status: risk.key, tone: risk.tone, risk: risk.key, riskText: risk.text,
      badge: badge, headline: headline, desc: desc,
      destId: dest.id, destName: dest.name, lnyShort: dest.lnyShort, lnyName: dest.lnyName,
      start: startISO, end: endISO, days: days,
      overlapDays: overlapDays, overlapList: overlapList, offHits: offHits, halfHits: halfHits,
      impact: dest.impact, impactText: impactLabel,
      breakText: breakText, dateNote: dest.dateNote,
      numbers: numbers, rows: rows, cal: cal, foot: foot
    };
  }

  function overlapRangeLen(a, b) {
    var x = parseISO(a), y = parseISO(b);
    if (!x || !y) return 0;
    return Math.round((y.getTime() - x.getTime()) / 86400000) + 1;
  }

  function summaryText(r) {
    if (!r || !r.valid) return '에어픽 2027 설 연휴 해외여행 현지 명절 체크 — 여행지와 출발일을 골라 주세요.\nairpick-kr.github.io/seollal-abroad.html';
    var lines = [];
    lines.push('[에어픽 2027 설 연휴 해외여행 현지 명절 체크]');
    lines.push('- 조건: ' + r.destName + ' · ' + dotDate(r.start) + '~' + dotDate(r.end) + ' (' + r.days + '일)');
    lines.push('- 판정: ' + r.badge);
    lines.push('- ' + r.headline);
    lines.push('- 현지 공휴일: ' + r.breakText + ' · ' + r.dateNote);
    var closed = '', tip = '';
    for (var i = 0; i < r.rows.length; i++) {
      if (r.rows[i].name === '문 닫는 곳') closed = r.rows[i].strong;
      if (r.rows[i].name === '팁') tip = r.rows[i].strong;
    }
    if (closed) lines.push('- 문 닫는 곳: ' + closed);
    if (tip) lines.push('- 팁: ' + tip);
    lines.push('airpick-kr.github.io/seollal-abroad.html');
    return lines.join('\n');
  }

  function calHTML(r) {
    if (!r.cal || !r.cal.length) return '';
    var html = '<div class="lnb__cal" role="img" aria-label="2027년 2월 3일~14일 달력 — 여행 기간과 현지 공휴일">';
    for (var i = 0; i < r.cal.length; i++) {
      var c = r.cal[i];
      var cls = 'lnb__d';
      if (c.trip) cls += ' is-trip';
      if (c.off) cls += ' is-off';
      if (c.half) cls += ' is-half';
      if (c.kr) cls += ' is-kr';
      if (c.lny) cls += ' is-lny';
      html += '<span class="' + cls + '" title="' + mdDow(c.date) + (c.trip ? ' · 여행' : '') + (c.off ? ' · 현지 공휴일' : '') + (c.half ? ' · 공공부문 휴일' : '') + '"><b>' + c.day + '</b><i>' + esc(c.dow) + '</i></span>';
    }
    html += '</div>';
    html += '<p class="lnb__legend"><span class="lnb__lg lnb__lg--trip">여행</span><span class="lnb__lg lnb__lg--off">현지 공휴일</span><span class="lnb__lg lnb__lg--half">공공부문 휴일</span><span class="lnb__lg lnb__lg--kr">한국 설 연휴</span></p>';
    return html;
  }

  function resultHTML(r) {
    if (!r) return '';
    var html = '<div class="lnb__top lnb__top--' + r.tone + '">';
    html += '<span class="lnb__badge lnb__badge--' + r.tone + '">' + esc(r.badge) + '</span>';
    html += '<p class="lnb__headline">' + esc(r.headline) + '</p>';
    html += '<p class="lnb__desc">' + esc(r.desc) + '</p>';
    if (r.numbers && r.numbers.length) {
      html += '<ul class="lnb__numbers">';
      for (var i = 0; i < r.numbers.length; i++) {
        var n = r.numbers[i];
        html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    html += calHTML(r);
    if (r.rows && r.rows.length) {
      html += '<ul class="lnb__rows">';
      for (var j = 0; j < r.rows.length; j++) {
        var row = r.rows[j];
        html += '<li><span class="lnb__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
      }
      html += '</ul>';
    }
    if (r.foot) html += '<p class="lnb__foot">' + esc(r.foot) + '</p>';
    html += '</div>';
    return html;
  }

  /* ================================================================ 화면 연결 */
  var uiState = { dest: DEFAULTS.dest, start: DEFAULTS.start, days: DEFAULTS.days };
  var lastResult = null;
  var presetApplied = false;

  function el(id) { return document.getElementById(id); }
  function setStatus(msg) { var node = el('lnb-copy-status'); if (node) node.textContent = msg || ''; }

  function syncDom() {
    if (el('lnb-dest')) el('lnb-dest').value = uiState.dest;
    if (el('lnb-start')) el('lnb-start').value = uiState.start;
    if (el('lnb-days')) el('lnb-days').value = uiState.days;
  }
  function readForm() {
    return {
      dest: el('lnb-dest') ? el('lnb-dest').value : uiState.dest,
      start: el('lnb-start') ? el('lnb-start').value : uiState.start,
      days: el('lnb-days') ? el('lnb-days').value : uiState.days
    };
  }
  function update() {
    var raw = readForm();
    for (var k in raw) if (Object.prototype.hasOwnProperty.call(raw, k)) uiState[k] = raw[k];
    var result = evaluate({ dest: uiState.dest, start: uiState.start, days: uiState.days });
    lastResult = result;
    var box = el('lnb-result');
    if (box) box.innerHTML = resultHTML(result);
  }
  function applyPreset(p) {
    if (!p) return;
    uiState.dest = p.dest; uiState.start = p.start; uiState.days = p.days;
    presetApplied = true;
    syncDom(); setStatus(''); update();
  }
  function resetAll() {
    for (var k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) uiState[k] = DEFAULTS[k];
    presetApplied = false;
    syncDom(); setStatus(''); update();
  }
  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) { setStatus(ok ? '현지 명절 체크 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    done(false);
  }
  function shareSummary() {
    var text = summaryText(lastResult);
    function done(result) {
      if (result === 'shared') setStatus('공유 창을 열었습니다.');
      else if (result === 'cancel') setStatus('');
      else if (result === 'copied') setStatus('공유 기능이 없는 브라우저라 결과를 복사했습니다.');
      else setStatus('공유하지 못했습니다. 결과 영역을 길게 눌러 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '에어픽 2027 설 연휴 해외여행 현지 명절 체크', text: text }, done);
    else copySummary();
  }
  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('lnb-form')) return;
    syncDom();
    ['lnb-dest', 'lnb-start', 'lnb-days'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener('input', function () { setStatus(''); update(); });
      node.addEventListener('change', function () { setStatus(''); update(); });
    });
    var presets = el('lnb-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-lnb-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-lnb-preset')));
      });
    }
    var form = el('lnb-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('lnb-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('lnb-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('lnb-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    if (!presetApplied) update();
  }

  g.AirPickSeollalAbroad = {
    UPDATED: UPDATED,
    YEAR: YEAR,
    KOREA: KOREA,
    DESTINATIONS: DESTINATIONS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    IMPACT_TEXT: IMPACT_TEXT,
    RISK: RISK,
    destById: destById,
    presetById: presetById,
    parseISO: parseISO,
    addDaysISO: addDaysISO,
    mdText: mdText,
    mdDow: mdDow,
    compressRanges: compressRanges,
    esc: esc,
    evaluate: evaluate,
    summaryText: summaryText,
    resultHTML: resultHTML
  };
  g.SeollalAbroadUI = {
    init: init, render: update, state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
