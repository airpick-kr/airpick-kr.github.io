/* =========================================================================
   에어픽(AirPick) — 공항·항공사 기준정보
   -------------------------------------------------------------------------
   · source  : 'iiac' = 인천국제공항공사 API, 'kac' = 한국공항공사 API
   · terminal: 터미널 선택 탭이 있는 공항만 지정
   · 공식 링크는 2026-12 기준으로 실제 열리는 주소만 사용합니다.
   ========================================================================= */
var AIRPORTS = [
  {
    code: 'ICN',
    name: '인천국제공항',
    short: '인천',
    city: '서울·인천',
    source: 'iiac',
    note: '제1·제2여객터미널',
    terminals: [
      { id: 'all', label: '전체 터미널' },
      { id: 'T1', label: '제1여객터미널' },
      { id: 'T2', label: '제2여객터미널' }
    ],
    tel: '1577-2600',
    telName: '인천공항 고객센터',
    site: 'https://www.airport.kr/ap_ko/index.do',
    flightInfo: 'https://www.airport.kr/ap_ko/index.do',
    parking: 'https://www.airport.kr/ap_ko/955/subview.do'
  },
  {
    code: 'GMP',
    name: '김포국제공항',
    short: '김포',
    city: '서울',
    source: 'kac',
    note: '국내선·국제선',
    terminals: null,
    tel: '1661-2626',
    telName: '한국공항공사 고객센터',
    site: 'https://www.airport.co.kr/gimpo/index.do',
    flightInfo: 'https://www.airport.co.kr/mKor/cms/frCon/index.do?MENU_ID=10',
    parking: 'https://www.airport.co.kr/gimpo/cms/frCon/index.do?MENU_ID=1360'
  },
  {
    code: 'PUS',
    name: '김해국제공항',
    short: '김해·부산',
    city: '부산',
    source: 'kac',
    note: '국내선·국제선',
    terminals: null,
    tel: '1661-2626',
    telName: '한국공항공사 고객센터',
    site: 'https://www.airport.co.kr/gimhae/index.do',
    flightInfo: 'https://www.airport.co.kr/mKor/cms/frCon/index.do?MENU_ID=10',
    parking: 'https://www.airport.co.kr/gimhae/index.do'
  },
  {
    code: 'CJU',
    name: '제주국제공항',
    short: '제주',
    city: '제주',
    source: 'kac',
    note: '국내선·국제선',
    terminals: null,
    tel: '1661-2626',
    telName: '한국공항공사 고객센터',
    site: 'https://www.airport.co.kr/jeju/index.do',
    flightInfo: 'https://www.airport.co.kr/mKor/cms/frCon/index.do?MENU_ID=10',
    parking: 'https://www.airport.co.kr/jeju/index.do'
  },
  {
    code: 'CJJ',
    name: '청주국제공항',
    short: '청주',
    city: '청주',
    source: 'kac',
    note: '국내선·국제선',
    terminals: null,
    tel: '1661-2626',
    telName: '한국공항공사 고객센터',
    site: 'https://www.airport.co.kr/cheongju/index.do',
    flightInfo: 'https://www.airport.co.kr/mKor/cms/frCon/index.do?MENU_ID=10',
    parking: 'https://www.airport.co.kr/cheongju/index.do'
  },
  {
    code: 'TAE',
    name: '대구국제공항',
    short: '대구',
    city: '대구',
    source: 'kac',
    note: '국내선·국제선',
    terminals: null,
    tel: '1661-2626',
    telName: '한국공항공사 고객센터',
    site: 'https://www.airport.co.kr/daegu/index.do',
    flightInfo: 'https://www.airport.co.kr/mKor/cms/frCon/index.do?MENU_ID=10',
    parking: 'https://www.airport.co.kr/daegu/index.do'
  },
  {
    code: 'KWJ',
    name: '광주공항',
    short: '광주',
    city: '광주',
    source: 'kac',
    note: '국내선',
    terminals: null,
    tel: '1661-2626',
    telName: '한국공항공사 고객센터',
    site: 'https://www.airport.co.kr/gwangju/index.do',
    flightInfo: 'https://www.airport.co.kr/mKor/cms/frCon/index.do?MENU_ID=10',
    parking: 'https://www.airport.co.kr/gwangju/index.do'
  },
  {
    code: 'MWX',
    name: '무안국제공항',
    short: '무안',
    city: '목포·무안',
    source: 'kac',
    note: '국내선·국제선',
    terminals: null,
    tel: '1661-2626',
    telName: '한국공항공사 고객센터',
    site: 'https://www.airport.co.kr/muan/index.do',
    flightInfo: 'https://www.airport.co.kr/mKor/cms/frCon/index.do?MENU_ID=10',
    parking: 'https://www.airport.co.kr/muan/index.do'
  }
];

/* 항공사 코드 → 한글명. API가 항공사명을 주지 않을 때 보완용으로 사용합니다. */
var AIRLINES = {
  KE: '대한항공',
  OZ: '아시아나항공',
  '7C': '제주항공',
  LJ: '진에어',
  TW: '티웨이항공',
  BX: '에어부산',
  RS: '에어서울',
  RF: '에어로케이',
  YP: '에어프레미아',
  DL: '델타항공',
  AF: '에어프랑스',
  KL: 'KLM네덜란드항공',
  LH: '루프트한자',
  SQ: '싱가포르항공',
  CX: '캐세이퍼시픽',
  NH: '전일본공수(ANA)',
  JL: '일본항공(JAL)',
  MU: '중국동방항공',
  CZ: '중국남방항공',
  CA: '중국국제항공',
  HX: '홍콩항공',
  UO: '홍콩익스프레스',
  GK: '제트스타재팬',
  MM: '피치항공',
  TG: '타이항공',
  VN: '베트남항공',
  VJ: '비엣젯항공',
  '3U': '쓰촨항공',
  HO: '길상항공',
  GS: '톈진항공',
  QW: '칭다오항공',
  SC: '산동항공',
  '5J': '세부퍼시픽',
  PR: '필리핀항공',
  EK: '에미레이트항공',
  QR: '카타르항공',
  TK: '터키항공',
  ET: '에티오피아항공',
  CI: '중화항공',
  BR: '에바항공',
  'IT': '타이거에어',
  TR: '스쿠트',
  AK: '에어아시아',
  MH: '말레이시아항공',
  GA: '가루다인도네시아',
  '8M': '미얀마항공'
};

function getAirport(code) {
  var key = String(code || '').toUpperCase();
  for (var i = 0; i < AIRPORTS.length; i++) {
    if (AIRPORTS[i].code === key) return AIRPORTS[i];
  }
  return null;
}

function airlineName(code, fallback) {
  var key = String(code || '').toUpperCase();
  if (AIRLINES[key]) return AIRLINES[key];
  return fallback || key || '';
}

if (typeof globalThis !== 'undefined') {
  globalThis.AIRPORTS = AIRPORTS;
  globalThis.AIRLINES = AIRLINES;
  globalThis.getAirport = getAirport;
  globalThis.airlineName = airlineName;
}
