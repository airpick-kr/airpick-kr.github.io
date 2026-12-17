/* =========================================================================
   에어픽(AirPick) — 항공사별 터미널·체크인 카운터 기준정보
   -------------------------------------------------------------------------
   · 기준일: 2026-12-17
     - 인천국제공항공사 취항정보(터미널별 취항 항공사)
     - 에어픽 실시간 운항정보(IIAC)의 실제 운항사(Master) 터미널 표시
     - 2026-01-14 아시아나항공 T2 이전, 2026-12-17 통합 대한항공 출범(OZ→KE)
   · icn : 'T1' | 'T2' — 인천공항 이용 터미널
     gmp : 'both' | 'dom' | 'intl' | '' — 김포공항 청사(노선에 따라 달라짐)
   · counters 는 공식 안내로 확인된 항공사만 채웁니다. 비어 있으면
     "출발 당일 공항 안내" 문구를 보여 주고, 운항표의 실시간 체크인 카운터로 연결합니다.
   ========================================================================= */
(function (global) {
  'use strict';

  var TERMINAL_GUIDE_UPDATED = '2026-12-17';

  var TERMINAL_META = {
    ICN: {
      name: '인천국제공항',
      short: '인천',
      terminals: {
        T1: { code: 'T1', label: '제1여객터미널', short: 'T1', note: '제주·트리니티(구 티웨이)·이스타·에어프레미아 등 국적 LCC와 대부분의 외항사' },
        T2: { code: 'T2', label: '제2여객터미널', short: 'T2', note: '대한항공(아시아나 통합)·진에어·에어부산·에어서울·델타·에어프랑스·KLM 등' }
      }
    },
    GMP: {
      name: '김포국제공항',
      short: '김포',
      terminals: {
        DOM: { code: 'DOM', label: '국내선 청사', short: '국내선', note: '제주·부산·광주·여수·포항·울산·사천 등 국내선 노선' },
        INT: { code: 'INT', label: '국제선 청사', short: '국제선', note: '하네다·간사이·베이징·상하이홍차오·타이베이쑹산 등 국제선 노선' }
      }
    }
  };

  /* 국적 항공사 → 외항사 순. codes 에는 같은 터미널을 쓰는 통합·개명 전 코드를 함께 넣습니다. */
  var TERMINAL_AIRLINES = [
    {
      code: 'KE', codes: ['KE', 'OZ'], name: '대한항공', en: 'Korean Air',
      aliases: ['아시아나항공', '아시아나', '통합 대한항공', 'KAL'],
      icn: 'T2', gmp: 'both',
      counters: 'T2 3층 · 좌석·노선별 A~D(1번 출국장, 일등·프레스티지·우수회원) · D·F(미주·동남아·중국 일반석) · G~J(일본·유럽·대양주 일반석)',
      note: '2026년 12월 17일 통합 대한항공 출범으로 아시아나항공(OZ) 편명이 KE로 바뀌었습니다. 아시아나 예약도 T2 대한항공 구역에서 수속합니다.'
    },
    {
      code: 'LJ', name: '진에어', en: 'Jin Air', aliases: ['JIN AIR'],
      icn: 'T2', gmp: 'dom'
    },
    {
      code: 'BX', name: '에어부산', en: 'Air Busan', aliases: [],
      icn: 'T2', gmp: 'dom'
    },
    {
      code: 'RS', name: '에어서울', en: 'Air Seoul', aliases: [],
      icn: 'T2', gmp: 'dom'
    },
    {
      code: '7C', name: '제주항공', en: 'Jeju Air', aliases: ['제주 에어'],
      icn: 'T1', gmp: 'both'
    },
    {
      code: 'TW', name: '트리니티항공', en: 'Trinity Airlines', aliases: ['티웨이항공', '티웨이', 'TWAY', 'tway'],
      icn: 'T1', gmp: 'dom',
      note: '2026년 9월 10일 티웨이항공에서 트리니티항공으로 이름을 바꿨습니다. 터미널은 T1 그대로입니다.'
    },
    {
      code: 'ZE', name: '이스타항공', en: 'Eastar Jet', aliases: ['이스타'],
      icn: 'T1', gmp: 'both'
    },
    {
      code: 'YP', name: '에어프레미아', en: 'Air Premia', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: 'RF', name: '에어로케이', en: 'Aero K', aliases: ['에어로케이항공'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'WE', name: '파라타항공', en: 'Parata Airlines', aliases: ['플라이강원', '파라타'],
      icn: 'T1', gmp: 'dom'
    },
    {
      code: 'DL', name: '델타항공', en: 'Delta Air Lines', aliases: ['델타'],
      icn: 'T2', gmp: ''
    },
    {
      code: 'AF', name: '에어프랑스', en: 'Air France', aliases: ['프랑스항공'],
      icn: 'T2', gmp: ''
    },
    {
      code: 'KL', name: 'KLM네덜란드항공', en: 'KLM Royal Dutch Airlines', aliases: ['KLM', '네덜란드항공'],
      icn: 'T2', gmp: ''
    },
    {
      code: 'CI', name: '중화항공', en: 'China Airlines', aliases: ['차이나에어라인스'],
      icn: 'T2', gmp: 'intl'
    },
    {
      code: 'MF', name: '샤먼항공', en: 'Xiamen Air', aliases: ['하문항공', '시아멘항공'],
      icn: 'T2', gmp: 'intl'
    },
    {
      code: 'GA', name: '가루다인도네시아', en: 'Garuda Indonesia', aliases: ['가루다'],
      icn: 'T2', gmp: ''
    },
    {
      code: 'AM', name: '아에로멕시코', en: 'Aeromexico', aliases: ['아에로멕시코항공'],
      icn: 'T2', gmp: ''
    },
    {
      code: 'VS', name: '버진애틀랜틱항공', en: 'Virgin Atlantic', aliases: ['버진 애틀랜틱'],
      icn: 'T2', gmp: ''
    },
    {
      code: 'SK', name: '스칸디나비아항공', en: 'SAS', aliases: ['SAS', '스칸디나비아'],
      icn: 'T2', gmp: ''
    },
    {
      code: 'SQ', name: '싱가포르항공', en: 'Singapore Airlines', aliases: ['싱가폴항공'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'TR', name: '스쿠트항공', en: 'Scoot', aliases: ['스쿠트'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'TG', name: '타이항공', en: 'Thai Airways', aliases: ['태국항공'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'VN', name: '베트남항공', en: 'Vietnam Airlines', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: 'VJ', name: '비엣젯항공', en: 'VietJet Air', aliases: ['비엣젯'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'CX', name: '캐세이퍼시픽항공', en: 'Cathay Pacific', aliases: ['캐세이퍼시픽', '캐세이'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'HX', name: '홍콩항공', en: 'Hong Kong Airlines', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: 'UO', name: '홍콩익스프레스', en: 'HK Express', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: 'BR', name: '에바항공', en: 'EVA Air', aliases: ['에바'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'IT', name: '타이거에어타이완', en: 'Tigerair Taiwan', aliases: ['타이거에어'],
      icn: 'T1', gmp: 'intl'
    },
    {
      code: 'MM', name: '피치항공', en: 'Peach Aviation', aliases: ['피치'],
      icn: 'T1', gmp: 'intl'
    },
    {
      code: 'NH', name: '전일본공수', en: 'ANA', aliases: ['ANA', '에이엔에이'],
      icn: 'T1', gmp: 'intl'
    },
    {
      code: 'JL', name: '일본항공', en: 'Japan Airlines', aliases: ['JAL'],
      icn: 'T1', gmp: 'intl'
    },
    {
      code: 'MU', name: '중국동방항공', en: 'China Eastern', aliases: ['동방항공'],
      icn: 'T1', gmp: 'intl'
    },
    {
      code: 'CZ', name: '중국남방항공', en: 'China Southern', aliases: ['남방항공'],
      icn: 'T1', gmp: 'intl'
    },
    {
      code: 'CA', name: '중국국제항공', en: 'Air China', aliases: ['에어차이나'],
      icn: 'T1', gmp: 'intl'
    },
    {
      code: 'FM', name: '상하이항공', en: 'Shanghai Airlines', aliases: ['상해항공'],
      icn: 'T1', gmp: 'intl'
    },
    {
      code: 'UA', name: '유나이티드항공', en: 'United Airlines', aliases: ['유나이티드'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'AA', name: '아메리칸항공', en: 'American Airlines', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: 'AC', name: '에어캐나다', en: 'Air Canada', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: 'LH', name: '루프트한자', en: 'Lufthansa', aliases: ['루프트한자 독일항공'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'AY', name: '핀에어', en: 'Finnair', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: 'EK', name: '에미레이트항공', en: 'Emirates', aliases: ['에미레이트'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'QR', name: '카타르항공', en: 'Qatar Airways', aliases: ['카타르'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'TK', name: '터키항공', en: 'Turkish Airlines', aliases: ['터키'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'EY', name: '에티하드항공', en: 'Etihad Airways', aliases: ['에티하드'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'MH', name: '말레이시아항공', en: 'Malaysia Airlines', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: 'PR', name: '필리핀항공', en: 'Philippine Airlines', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: '5J', name: '세부퍼시픽', en: 'Cebu Pacific', aliases: ['세부퍼시픽항공'],
      icn: 'T1', gmp: ''
    },
    {
      code: 'ET', name: '에티오피아항공', en: 'Ethiopian Airlines', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: 'OM', name: '몽골항공', en: 'MIAT Mongolian Airlines', aliases: [],
      icn: 'T1', gmp: ''
    },
    {
      code: 'JQ', name: '젯스타', en: 'Jetstar', aliases: [],
      icn: 'T1', gmp: ''
    }
  ];

  function str(value) {
    return String(value === undefined || value === null ? '' : value);
  }

  function normalizeTerminalQuery(value) {
    return str(value).toUpperCase().replace(/[\s\-_.]/g, '');
  }

  function getTerminalMeta(airport, terminalCode) {
    var airportMeta = TERMINAL_META[str(airport).toUpperCase()];
    if (!airportMeta) return null;
    return airportMeta.terminals[terminalCode] || null;
  }

  function terminalLabelFor(airline, airport) {
    if (!airline) return '';
    var code = str(airport).toUpperCase();
    if (code === 'ICN') {
      var meta = getTerminalMeta('ICN', airline.icn);
      return meta ? meta.label : '';
    }
    if (code === 'GMP') {
      if (airline.gmp === 'both') return '국내선·국제선 청사';
      var gmpMeta = getTerminalMeta('GMP', airline.gmp === 'dom' ? 'DOM' : (airline.gmp === 'intl' ? 'INT' : ''));
      return gmpMeta ? gmpMeta.label : '';
    }
    return '';
  }

  function matchesTerminalFilter(airline, filter) {
    var value = str(filter).toUpperCase();
    if (!value || value === 'ALL') return true;
    var parts = value.split(':');
    var airport = parts[0];
    var terminal = parts[1] || '';
    if (airport === 'ICN') return airline.icn === terminal;
    if (airport === 'GMP') {
      if (terminal === 'DOM') return airline.gmp === 'dom' || airline.gmp === 'both';
      if (terminal === 'INT') return airline.gmp === 'intl' || airline.gmp === 'both';
    }
    return true;
  }

  function airlineHaystack(airline) {
    var parts = [airline.code, airline.name, airline.en, airline.note]
      .concat(airline.codes || [])
      .concat(airline.aliases || []);
    return normalizeTerminalQuery(parts.join(' '));
  }

  /* 항공사 이름·코드로 찾습니다. 편명(KE081)을 넣으면 앞 두 글자(KE)로 항공사를 찾습니다. */
  function matchTerminalAirline(airline, query) {
    var needle = normalizeTerminalQuery(query);
    if (!needle) return true;
    if (airlineHaystack(airline).indexOf(needle) !== -1) return true;
    var codeMatch = needle.match(/^([A-Z0-9]{2})\d{1,4}$/);
    if (codeMatch) {
      var prefix = codeMatch[1];
      if (str(airline.code).toUpperCase() === prefix) return true;
      var codes = airline.codes || [];
      for (var i = 0; i < codes.length; i++) {
        if (str(codes[i]).toUpperCase() === prefix) return true;
      }
    }
    return false;
  }

  function findTerminalAirlines(options) {
    var opts = options || {};
    var list = [];
    for (var i = 0; i < TERMINAL_AIRLINES.length; i++) {
      var airline = TERMINAL_AIRLINES[i];
      if (!matchesTerminalFilter(airline, opts.filter)) continue;
      if (!matchTerminalAirline(airline, opts.query)) continue;
      list.push(airline);
    }
    return list;
  }

  function getTerminalAirline(code) {
    var key = str(code).toUpperCase();
    for (var i = 0; i < TERMINAL_AIRLINES.length; i++) {
      var airline = TERMINAL_AIRLINES[i];
      if (str(airline.code).toUpperCase() === key) return airline;
      var codes = airline.codes || [];
      for (var j = 0; j < codes.length; j++) {
        if (str(codes[j]).toUpperCase() === key) return airline;
      }
    }
    return null;
  }

  var TerminalGuide = {
    UPDATED: TERMINAL_GUIDE_UPDATED,
    AIRPORTS: TERMINAL_META,
    AIRLINES: TERMINAL_AIRLINES,
    normalizeTerminalQuery: normalizeTerminalQuery,
    getTerminalMeta: getTerminalMeta,
    terminalLabelFor: terminalLabelFor,
    matchesTerminalFilter: matchesTerminalFilter,
    matchTerminalAirline: matchTerminalAirline,
    findTerminalAirlines: findTerminalAirlines,
    getTerminalAirline: getTerminalAirline
  };

  global.TerminalGuide = TerminalGuide;

  /* 전역 이름은 기존 스크립트(airports.js) 규칙을 따릅니다. */
  global.TERMINAL_AIRLINES = TERMINAL_AIRLINES;
  global.findTerminalAirlines = findTerminalAirlines;
})(typeof globalThis !== 'undefined' ? globalThis : this);
