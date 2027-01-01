/* =========================================================
   이륙보드 홈·여행 도구 — 빠른 검색 · 분야 필터
   ---------------------------------------------------------
   · 실시간 검색: 띄어쓰기 무시 부분일치 + 한글 초성(ㅇㄱ → 여권) + 동의어 키워드
   · 분야 필터 칩 6개: 전체 / 공항·출입국 / 수하물·액체 / 비용·면세 / 항공·지연 / 준비·안전
     (한 도구가 두 분야에 걸칠 수 있음 — TOOLS[key].c)
   · 대상: [data-hs-item] 요소. data-hs-key 로 TOOLS 를 찾고, 없으면 전체에서만 보입니다.
     index.html 은 기능 목록(li 99개), travel.html 은 목차(li 67개) + 전용 페이지 46개.
   · 검색·필터 결과가 0건이면 안내 + '검색 초기화' 버튼
   · 외부 요청 없음. 검색어는 브라우저 안에서만 쓰고 어디에도 저장·전송하지 않음
   ========================================================= */
(function (global) {
  'use strict';

  var CATS = {
    "airport": "공항·출입국",
    "bag": "수하물·액체",
    "cost": "비용·면세",
    "flight": "항공·지연",
    "prep": "준비·안전"
  };

  /* key → { c: 분류(cats), k: 검색 동의어·보조 키워드 } */
  var TOOLS = {
    "duty-free": { c: "cost", k: "면세 관세 한도 800달러 $800 초과 세액 텍스리펀 환급 간이세율 자진신고 관부가세" },
    "rules": { c: "cost", k: "간이세율 자진신고 규칙 면세 관세 기본공제" },
    "baggage-rules": { c: "bag", k: "기내 위탁 수하물 반입 금지 품목 보조배터리 steb 고데기 통조림 액체 스프레이" },
    "airline-baggage": { c: "bag", k: "항공사 수하물 무게 초과요금 위탁 기내 무료" },
    "checklist": { c: "prep bag", k: "출국 d-day 체크리스트 여권 액체류 보조배터리 준비물" },
    "dday-calendar": { c: "prep", k: "출국 d-day 캘린더 ics 일정 알림 여권 체크인" },
    "packing": { c: "bag prep", k: "스마트 짐싸기 패킹 짐 체크리스트 반입 판정 여행 준비물" },
    "lounges": { c: "airport prep", k: "공항 라운지 편의시설 샤워 수면" },
    "parking": { c: "cost airport", k: "공항 주차비 주차 요금 감면 주차장" },
    "smartpass": { c: "airport", k: "스마트패스 자동출입국심사 ses 출국 우대 셀프" },
    "compensation": { c: "flight", k: "항공권 지연 결항 보상 소비자분쟁해결기준 eu261 현장 증빙" },
    "fx": { c: "cost", k: "환율 환전 환산 달러 엔화 유로 위안 원화 취항지" },
    "travel-cards": { c: "cost", k: "트래블카드 은행 환전 환율 수수료 카드 수수료" },
    "roaming-esim": { c: "cost prep", k: "로밍 esim 유심 포켓와이파이 와이파이 데이터 통신 휴대폰" },
    "destinations": { c: "airport prep", k: "취항지 시차 입국서류 비자 전압 현지 시각 도시" },
    "entry-docs": { c: "airport prep", k: "입국서류 비자 전자여행허가 esta visit japan web etias tdac twac d-day" },
    "phrasebook": { c: "prep", k: "회화 여행 필수 회화 영어 일본어 중국어 베트남어 태국어 번역 말하기" },
    "local-guide": { c: "prep", k: "전압 어댑터 팁 긴급연락처 유심 교통카드 영사콜센터 국가별 콘센트" },
    "terminal-guide": { c: "airport prep", k: "공항 편의시설 위치 가이드 샤워 수면 수유실 유모차 약국 유심 물품보관 충전" },
    "insurance-check": { c: "prep flight", k: "여행자보험 항공권 취소수수료 취소 보험 특약 무료취소 세금 환급" },
    "customs-quarantine": { c: "airport prep", k: "세관 검역 상비약 반입금지 처방약 q-code 검역대" },
    "checkin-guide": { c: "airport", k: "항공사 터미널 셀프백드랍 공항 도착 시각 계산 체크인 카운터 집 출발" },
    "trip-budget": { c: "cost", k: "여행 예산 환전 환율 트래블카드 배분 경비 1일 예산" },
    "dutyfree-taxrefund": { c: "cost", k: "면세 한도 초과 관세 텍스리펀 vat 환급 세금" },
    "jetlag-planner": { c: "prep", k: "시차 적응 수면 스케줄 플래너 시차병 비행기 잠" },
    "emergency-phrase": { c: "prep", k: "해외 현장 대처 문구 여권 분실 병원 카드 결항 수하물 지연 5개국어 응급" },
    "transit-layover": { c: "airport", k: "경유 환승 시간 안전도 시내 나들이 환승투어 경유지" },
    "airport-lounge-card": { c: "airport cost", k: "공항 라운지 카드 pp 손익 계산 연회비 라운지 프라이오리티패스" },
    "fuel": { c: "flight cost", k: "항공 유류할증료 유류비 유류 할증료 유가" },
    "arex": { c: "airport cost", k: "공항철도 인천공항 서울역 철도 arex 직통 일반열차" },
    "bus": { c: "airport cost", k: "리무진 공항버스 심야버스 시간표 버스 노선" },
    "bus-routes": { c: "airport", k: "공항 리무진 노선 검색 공항버스 정류장 승차장 첫차 막차" },
    "gimpo": { c: "airport", k: "김포공항 철도 연결 공항철도 김포" },
    "roaming-wifi-compare": { c: "cost prep", k: "로밍 esim 포켓와이파이 와이파이 3종 비교 통신 데이터" },
    "rental-idp-check": { c: "airport prep", k: "렌터카 국제운전면허 운전 idp 좌우측 통행 ztl 보험 운전면허" },
    "night-bus": { c: "airport cost", k: "심야 공항버스 공항철도 막차 첫차 심야버스 택시 심야 할증 새벽" },
    "dutyfree-compare": { c: "cost", k: "면세 주류 향수 담배 한도 시중가 비교 술 2l 200개비" },
    "overseas-customs": { c: "cost", k: "해외 직구 관세 목록통관 합산과세 영양제 면세 통관" },
    "congestion-forecast": { c: "airport", k: "공항 출국장 혼잡도 예측 도착 타임라인 대기 시간 성수기 보안검색" },
    "carryon-battery-check": { c: "bag", k: "기내 수하물 보조배터리 규격 체크 wh 100wh 160wh 세 변 합 무게 항공사" },
    "safety-medical-guide": { c: "prep", k: "해외 소매치기 분실 응급 병원 약국 안전 의료 대사관 치안" },
    "dcc-card-compare": { c: "cost", k: "해외 카드 결제 dcc 원화결제 현지통화 트래블카드 환전 수수료" },
    "dutyfree-discount-calc": { c: "cost", k: "면세점 적립금 카드할인 실구매가 등급할인 쿠폰 백화점 할인" },
    "flight-delay-comp": { c: "flight", k: "항공 지연 결항 보상금 eu261 계산기 식음료 숙박 지원 보상" },
    "baggage-fee-calc": { c: "bag cost", k: "항공사 초과 수하물 요금 캐리어 분배 무게 위탁 초과요금" },
    "mileage-value-calc": { c: "flight cost", k: "항공 마일리지 가치 소멸 스카이패스 아시아나 공제표" },
    "tip-receipt-calc": { c: "cost", k: "해외 식당 카페 팁 영수증 팁 계산 서비스차지 분담 봉사료" },
    "trip-split-calc": { c: "cost", k: "여행 경비 정산 n인 정산 더치페이 다통화 송금 분담" },
    "airport-access-compare": { c: "airport cost", k: "공항 가는 방법 총비용 비교 주차 발렛 택시 공항버스 공항철도 교통비" },
    "leave-2027": { c: "prep", k: "2027 황금연휴 설 연휴 연차 조합 휴가 공휴일 대체공휴일 연차 계산" },
    "passport-validity": { c: "airport prep", k: "여권 유효기간 만료 d-day 여권 만료 6개월 갱신 잔여" },
    "baggage-comp-sdr": { c: "bag cost", k: "수하물 파손 분실 지연 보상 한도 몬트리올 협약 sdr 상법 배상" },
    "minor-travel-docs": { c: "airport prep", k: "미성년자 동반 해외출국 서류 부모동의서 가족관계증명서 weg 비동반 소아 um 공증 아포스티유 아이 어린이" },
    "liquid-carryon": { c: "bag", k: "기내 액체류 100ml oz 지퍼백 화장품 스프레이 면세 steb 액체" },
    "infant-child-fare": { c: "prep flight", k: "유아 소아 항공권 유아 요금 소아 요금 무료 수하물 유모차 기내 반입 탑승구 위탁 요람 배시넷 카시트 유아 10% 소아 75% 대한항공 아시아나 제주항공 진에어 트리니티 에어부산 이스타" },
    "passport-issuance": { c: "prep airport", k: "여권 발급 기간 여권 수수료 여권 재발급 여권 발급 비용 여권 온라인 재발급 정부24 긴급여권 우편배송 국제교류기여금 2027 설 연휴 여권 언제" },
    "airfare-total": { c: "flight cost", k: "항공권 총액 유류할증료 공항이용료 출국납부금 2027년 1월 12월 발권 대한항공 국내선 17000 7000 20900 부대비용 세금" },
    "winter-weather": { c: "prep", k: "2027 설 연휴 신정 해외여행 날씨 옷차림 1월 2월 평년 기온 강수 도쿄 오사카 삿포로 다낭 발리 괌 시드니 우기 건기 한파" },
    "seollal-abroad": { c: "prep", k: "2027 설 연휴 해외여행 현지 명절 베트남 뗏 중국 춘절 대만 홍콩 마카오 싱가포르 말레이시아 음력설 공휴일 겹침 문 닫는 곳 설명절 여행" },
    "seat-guide": { c: "prep", k: "항공사별 이코노미 좌석 간격 너비 시트 피치 비교 대한항공 제주항공 트리니티항공 에어프레미아 에어부산 ANA JAL 기내 콘센트 USB 좌석 기울기 모니터" },
    "pet-flight": { c: "prep bag", k: "반려동물 강아지 고양이 반려견 반려묘 비행기 기내 동반 케이지 이동장 무게 7kg 9kg 위탁 화물칸 요금 검역증명서 광견병 항체검사 일본 180일 미국 CDC EU 90일 호주 대만 싱가포르 태국 베트남" },
    "schengen-days": { c: "prep", k: "솅겐 90일 180일 체류일수 계산 유럽 무비자 체류 가능일 초과 초과체류 EES ETIAS 프랑스 양자협정 며칠 더 90/180 불가리아 루마니아 키프로스 아일랜드" },
    "passport-name": { c: "prep", k: "여권 영문 이름 로마자 변환기 성씨 이름 철자 항공권 이름 오타 불일치 정정 수수료 여권법 로마자 표기법 김 Kim 이 Lee 박 Park 최 Choi 정 Jung 변경 신청서 개명" },
    "passport-photo": { c: "prep", k: "여권 사진 규격 3.5 4.5cm 머리 길이 3.2 3.6 413 531 픽셀 500kb dpi 해상도 증명사진 온라인 재발급 반려 흰색 배경 6개월 인화" },
    "military-travel": { c: "prep", k: "국외여행허가 병역 미필 해외여행 25세 27세 1회 1개월 단기 국외여행 입영일 5일 전 출국 2일 전 25세 1월 15일 병역준비역 보충역 대체역 복무 중 36세 면제 병무청" },
    "powerbank-carryon": { c: "prep", k: "보조배터리 Wh 와트시 계산기 기내 반입 100Wh 160Wh 27000mAh 30000mAh 20000mAh 보조배터리 2개 1인 2개 5개 2027년 1월 1일 100Wh 초과 반입 금지 IATA DGR 68판 위탁 금지 선반 보관 금지 기내 충전 금지 절연테이프 단락방지 파우치 대한항공 제주항공 진에어 트리니티항공 에어부산 이스타항공 에어프레미아" },
    "special-baggage": { c: "bag cost", k: "특수수하물 골프백 골프채 스키 스노보드 자전거 서핑보드 위탁 수수료 요금 규격 292cm 277cm 203cm 32kg 하드케이스 셀프백드랍 불가 카운터 대한항공 유예 아시아나 통합 제주항공 스포츠 20000 진에어 10000 트리니티항공 에어부산 이스타항공 에어서울 에어프레미아 10000 악기 유모차 스키 여행 겨울 성수기 사전 결제 멤버십 무료 위탁 0kg 베이직 특가" },
    "preflight-check": { c: "prep", k: "출발 전 진단 출발전 체크리스트 해외여행 준비 여권 6개월 유효기간 보조배터리 100wh 2개 2027 환승 최소시간 인천공항 경유 셀프환승 수하물 재위탁 위탁 액체류 100ml 1l 지퍼백 면세 한도 800달러 주류 2l 향수 담배 200개비 출국 피크 혼잡 공항버스 첫차 막차 esim 로밍 전압 플러그 어댑터 1분 진단기 출국" },
    "packing-list": { c: "prep", k: "해외여행 짐 싸기 준비물 체크리스트 짐싸기 옷 속옷 양말 티셔츠 수량 며칠치 바지 잠옷 기내 위탁 몸에 소지 배지 보조배터리 액체류 100ml 지퍼백 여권 6개월 캐리어 패킹 리스트 여행 준비물 목록 커플 아이 동반 부모님 일본 동남아 유럽 미주 캐나다 대만 홍콩 호주 뉴질랜드 한겨울 봄 가을 더위 장마 우기 변환 플러그" },
    "airport-parking": { c: "cost airport", k: "공항 주차요금 주차비 계산기 인천공항 김포 김해 제주 청주 대구 단기 장기 예약주차장 24시간 상한 평일 주말 공휴일 성수기 감면 경차 저공해 1 2종 3종 다자녀 장애인 유공자 50% 20% 발렛 주차대행 주차비 비교" },
    "travel-vaccine": { c: "prep", k: "해외여행 예방접종 감염병 체크리스트 황열 예방접종 증명서 국제공인예방접종증명서 21개국 42개국 10일 전 58,860원 38,250원 지정기관 A형간염 장티푸스 파상풍 홍역 MMR 인플루엔자 일본뇌염 광견병 말라리아 예방약 뎅기열 B형간염 콜레라 소아마비 Q-CODE 중점검역관리지역 검역관리지역 2027년 1분기 20개국 여행건강알림e 해외감염병NOW 질병관리청 CDC WHO 출국일 D-day D-42 타임라인 필수 권장 주의" },
    "regional-airport-bus": { c: "airport cost", k: "지방 공항버스 리무진 철도 요금 막차 첫차 김해공항 부산김해경전철 공항리무진 1 2 9500 6000 해운대 서면 부전 부산역 남포동 광안리 울산 창원 307 3003 제주공항 급행 101 102 181 182 리무진 600 800 801 심야 800-1 22:30 23:00 중문 서귀포 성산 애월 청주공항 747 B3 오송역 세종 대전 서울 시외버스 407 충북선 청주공항역 대구공항 급행1 401 101 719 동대구역 수성못 팔고산 구미 리무진 경주 포항 안동 택시 손익분기 1인 분담 왕복 편도 청소년 어린이" },
    "faq": { c: "", k: "자주 묻는 질문 faq" },
    "sources": { c: "", k: "자료 출처 기준일 sources" },
    "lounge": { c: "airport cost", k: "공항 라운지 카드 pp 손익 계산 연회비 라운지 프라이오리티패스" },
    "dutyfree": { c: "cost", k: "면세 한도 800달러 텍스리펀 관세 초과 세액 환급" },
    "budget": { c: "cost", k: "여행 예산 환전 환율 트래블카드 배분 경비 1일 예산" },
    "transit": { c: "airport", k: "경유 환승 시간 판정 시내 나들이 환승투어 경유지" },
    "congestion": { c: "airport", k: "공항 출국장 혼잡도 도착 타임라인 대기 시간" },
    "roaming": { c: "cost prep", k: "로밍 esim 포켓와이파이 와이파이 비교 통신 데이터" },
    "checkin": { c: "airport", k: "항공사 터미널 공항 도착 계산 체크인 카운터 셀프백드랍" },
    "jetlag": { c: "prep", k: "시차 적응 수면 스케줄 플래너 시차병" },
    "emergency": { c: "prep", k: "해외 현장 대처 문구 5개국어 여권 분실 병원 결항 응급" },
    "insurance": { c: "prep flight", k: "여행자보험 항공권 취소수수료 취소 보험 특약" },
    "terminal": { c: "airport prep", k: "공항 편의시설 위치 가이드 샤워 수면 수유실 약국 유심" },
    "carryon": { c: "bag", k: "기내 수하물 보조배터리 규격 체크 wh 세 변 합 무게" },
    "safety": { c: "prep", k: "해외 소매치기 안전 의료 가이드 응급 병원 대사관" },
    "dcc-compare": { c: "cost", k: "해외 카드 결제 dcc 원화결제 현지통화 트래블카드" },
    "dutyfree-calc": { c: "cost", k: "면세점 적립금 카드할인 실구매가 등급할인 쿠폰" },
    "delay-comp": { c: "flight", k: "항공 지연 결항 보상금 eu261 계산기 식음료 숙박" },
    "baggage-fee": { c: "bag cost", k: "항공사 초과 수하물 요금 캐리어 분배 무게 위탁" },
    "mileage": { c: "flight cost", k: "항공 마일리지 가치 소멸 스카이패스 아시아나 공제표" },
    "tip-calc": { c: "cost", k: "해외 식당 카페 팁 영수증 팁 계산 서비스차지 분담" },
    "trip-split": { c: "cost", k: "여행 경비 정산 n인 정산 더치페이 다통화 송금" },
    "airport-access": { c: "airport cost", k: "공항 가는 방법 총비용 비교 주차 발렛 택시 공항버스 공항철도 교통비" },
    "baggage-comp": { c: "bag cost", k: "수하물 파손 분실 지연 보상 한도 몬트리올 협약 sdr 배상" },
    "index-feat": { c: "airport flight", k: "편명 검색 지금 ±3시간 인기 취항지 공동운항 터미널 빠른 찾기 내 항공편 핀 고정 실시간 운항표 도착 출발" },
    "index-skymap": { c: "flight", k: "하늘길 라이브 항로 지도 비행 위치 fr24 항로" },
    "index-timeline": { c: "airport prep", k: "출국 타임라인 역산기 도착 수속 탑승 시각 계산" }
  };

  /* ---------- 한글 초성 ---------- */
  var CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  function choseong(s) {
    var out = '';
    var str = String(s == null ? '' : s).toLowerCase();
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xac00 && c <= 0xd7a3) out += CHO[Math.floor((c - 0xac00) / 588)];
      else if (c >= 0x3131 && c <= 0x314e) out += str.charAt(i);
      else if (c === 32 || c === 9 || c === 10 || c === 13) continue;
      else out += str.charAt(i);
    }
    return out;
  }

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[\s\u00a0]+/g, '');
  }

  function isJamo(s) { return /^[ㄱ-ㅎ]+$/.test(s); }

  function tokensOf(query) {
    var q = String(query == null ? '' : query).toLowerCase().replace(/[\u00a0]+/g, ' ').trim();
    if (!q) return [];
    var parts = q.split(/\s+/);
    var out = [];
    for (var i = 0; i < parts.length; i++) if (parts[i]) out.push(parts[i]);
    return out;
  }

  /** entry = {hay, cho} — 모든 토큰이 부분일치 또는 초성일치해야 통과 */
  function matches(query, entry) {
    if (!entry) return false;
    var toks = tokensOf(query);
    if (!toks.length) return true;
    for (var i = 0; i < toks.length; i++) {
      var t = norm(toks[i]);
      if (!t) continue;
      if (entry.hay.indexOf(t) >= 0) continue;
      if (isJamo(t) && entry.cho.indexOf(t) >= 0) continue;
      return false;
    }
    return true;
  }

  function catsOf(key) {
    var t = TOOLS[key];
    if (!t || !t.c) return [];
    var parts = String(t.c).split(/\s+/);
    var out = [];
    for (var i = 0; i < parts.length; i++) if (parts[i] && CATS[parts[i]]) out.push(parts[i]);
    return out;
  }

  function keywordsOf(key) {
    var t = TOOLS[key];
    return t && t.k ? t.k : '';
  }

  /* 검색 대상 글 = 화면 문구 + 동의어 키워드. 분야 이름은 넣지 않습니다 —
     분야는 칩으로 고르고, '면세' 같은 검색어가 비용 분야 전체(34개)를 끌고 오지 않게. */
  function buildEntry(key, text) {
    var cats = catsOf(key);
    var hay = String(text || '') + ' ' + keywordsOf(key);
    return { key: key, cats: cats, hay: norm(hay), cho: choseong(hay) };
  }

  function init(d) {
    d = d || global.document;
    if (!d || typeof d.querySelectorAll !== 'function') return null;
    var finder = d.getElementById ? d.getElementById('tool-finder') : null;
    var input = d.getElementById ? d.getElementById('tool-search') : null;
    if (!finder || !input) return null;
    var nodes = d.querySelectorAll('[data-hs-item]');
    var chips = finder.querySelectorAll('[data-cat]');
    var note = d.getElementById('filter-note');
    var emptyBox = d.getElementById('tool-empty');
    var clearBtn = d.getElementById('tool-search-clear');
    var resetBtn = d.getElementById('tool-search-reset');
    if (!nodes || !nodes.length || !chips || !chips.length) return null;

    var entries = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var key = el.getAttribute('data-hs-key') || '';
      entries.push({ el: el, entry: buildEntry(key, el.textContent || '') });
    }
    var total = entries.length;
    var activeCat = 'all';
    var details = finder.parentNode && typeof finder.parentNode.querySelector === 'function'
      ? finder.parentNode.querySelector('details.tocfold') : null;
    if (details && typeof finder.parentNode.querySelector === 'function' && !details) {
      details = d.querySelector('details.tocfold');
    }
    var detailsInitOpen = details ? !!details.open : false;
    var touched = false;

    function catLabel(cat) { return cat === 'all' ? '전체' : (CATS[cat] || cat); }

    function countFor(cat) {
      if (cat === 'all') return total;
      var n = 0;
      for (var k = 0; k < entries.length; k++) if (entries[k].entry.cats.indexOf(cat) >= 0) n++;
      return n;
    }

    function refreshCounts() {
      for (var c = 0; c < chips.length; c++) {
        var chip = chips[c];
        var cat = chip.getAttribute('data-cat') || 'all';
        var n = chip.querySelector ? chip.querySelector('.chip__n') : null;
        if (n) n.textContent = String(countFor(cat));
      }
    }

    function apply() {
      var q = String(input.value || '').trim();
      var shown = 0;
      for (var n = 0; n < entries.length; n++) {
        var e = entries[n];
        var catOK = activeCat === 'all' || e.entry.cats.indexOf(activeCat) >= 0;
        var qOK = matches(q, e.entry);
        var on = catOK && qOK;
        e.el.hidden = !on;
        if (on) shown++;
      }
      for (var c = 0; c < chips.length; c++) {
        var chip = chips[c];
        var on2 = (chip.getAttribute('data-cat') || 'all') === activeCat;
        if (typeof chip.setAttribute === 'function') chip.setAttribute('aria-pressed', on2 ? 'true' : 'false');
      }
      if (clearBtn) clearBtn.hidden = !q;
      if (emptyBox) emptyBox.hidden = shown > 0;
      if (note) {
        if (shown === 0) {
          note.textContent = '조건에 맞는 도구를 찾지 못했습니다.';
        } else if (q) {
          note.textContent = '‘' + q + '’ 검색 결과 ' + shown + '개' + (activeCat === 'all' ? '' : ' · ' + catLabel(activeCat));
        } else if (activeCat !== 'all') {
          note.textContent = catLabel(activeCat) + ' 도구 ' + shown + '개';
        } else {
          note.textContent = '도구 ' + total + '개를 모두 보여줍니다.';
        }
      }
      if (details && (q || activeCat !== 'all') && shown > 0) {
        details.open = true;
        touched = true;
      }
      return shown;
    }

    function reset() {
      input.value = '';
      activeCat = 'all';
      apply();
      if (details && detailsInitOpen === false) details.open = false;
      touched = false;
      if (typeof input.focus === 'function') { try { input.focus(); } catch (e) { /* 무시 */ } }
    }

    function onInput() { apply(); }
    if (typeof input.addEventListener === 'function') {
      input.addEventListener('input', onInput);
      input.addEventListener('search', onInput);
    }
    if (clearBtn && typeof clearBtn.addEventListener === 'function') {
      clearBtn.addEventListener('click', function () {
        input.value = '';
        apply();
        if (typeof input.focus === 'function') { try { input.focus(); } catch (e) { /* 무시 */ } }
      });
    }
    if (resetBtn && typeof resetBtn.addEventListener === 'function') {
      resetBtn.addEventListener('click', reset);
    }
    for (var k = 0; k < chips.length; k++) {
      (function (chip) {
        if (typeof chip.addEventListener !== 'function') return;
        chip.addEventListener('click', function () {
          activeCat = chip.getAttribute('data-cat') || 'all';
          apply();
        });
      })(chips[k]);
    }

    refreshCounts();
    apply();
    return { apply: apply, reset: reset, state: function () { return { cat: activeCat, total: total }; }, countFor: countFor };
  }

  global.AirPickHomeSearch = {
    CATS: CATS,
    TOOLS: TOOLS,
    choseong: choseong,
    norm: norm,
    tokensOf: tokensOf,
    matches: matches,
    catsOf: catsOf,
    keywordsOf: keywordsOf,
    buildEntry: buildEntry,
    init: init
  };

  if (global.document) {
    if (typeof global.document.addEventListener === 'function' && global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', function () { init(global.document); });
    } else if (typeof global.document.querySelectorAll === 'function') {
      init(global.document);
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
