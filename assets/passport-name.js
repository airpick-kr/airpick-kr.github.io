/* =========================================================================
   에어픽(AirPick) · 여권 영문 이름 로마자 변환·항공권 이름 불일치 체크 (PassportName)
   -------------------------------------------------------------------------
   · 순수 계산 로직(AirPickPassportName)과 화면 연결(PassportNameUI)을 나눠 둡니다.
     표기 규칙·통계·항공사 안내는 tests/passport-name.test.js 에서 검증합니다.
   · 규칙(2026-12-28 확인):
       - 여권법 시행규칙 제2조의2 제1항: 가족관계등록부의 한글 성명을 문화체육관광부장관이
         정하여 고시하는 표기 방법(국어의 로마자 표기법, 문화체육관광부고시 제2024-27호)에
         따라 음절 단위로 음역에 맞게 로마자로 표기.
       - 국어의 로마자 표기법 제3장 제4항: 인명은 성과 이름의 순서로 띄어 쓴다. 이름은
         붙여 쓰는 것을 원칙으로 하되 음절 사이에 붙임표(-)를 쓰는 것을 허용한다.
         (1) 이름에서 일어나는 음운 변화는 표기에 반영하지 않는다.
             예: 민용하 Min Yongha, 송나리 Song Nari, 한복남 Han Boknam, 홍빛나 Hong Bitna.
         (2) 성의 표기는 따로 정한다. → 성씨는 관용 표기(김 KIM, 이 LEE, 박 PARK 등)를 인정.
       - 제2장 표기 일람: ㄱ g/k, ㄷ d/t, ㅂ b/p(모음 앞 g·d·b, 자음 앞·어말 k·t·p),
         ㄹ r/l(모음 앞 r, 자음 앞·어말 l), 받침 ㄱ k·ㄴ n·ㄷ t·ㄹ l·ㅁ m·ㅂ p·ㅇ ng.
       - 외교부 여권안내(passport.go.kr): 영문 성명은 대문자, 이름은 붙여쓰기 원칙·붙임표 허용·
         희망 시 띄어쓰기 허용(종전 여권 표기 승계). 붙여쓰기를 바꾸면 '여권 로마자성명 변경
         신청서' 제출. 외국식 이름 허용(김에스더 KIM ESTHER), 번역어 형태 성경 이름 불가
         (김요셉 KIM YOSEP O / KIM JOSEPH X). 존칭·직함·약어(CEO·DR·SIR)·숫자·특수기호·세례명 불가.
       - 여권법 시행령 제3조의2 제2항: 로마자성명 변경·정정 허용 사유 11가지.
       - 외교부고시 제2024-10호(2024-10-31 여권 통계): 성 20개·이름 음절 100개의 통계상
         50% 이상 또는 1만 명 이상이 쓰는 표기는 변경 제한. 이 파일의 통계 표기·비율은 그 별표.
       - 항공권 이름 정정 수수료(2026-12-28 확인): 대한항공(동일인·1회·재발행 수수료 면제,
         영문 철자 3자 이내 등), 제주항공(국내 5,000·국제 20,000원), 진에어(국내 5,000·국제
         10,000원), 트리니티항공(국내 5,000·국제 10,000원), 이스타항공(국내 5,000·국제
         10,000원), 에어서울(국내 0·국제 10,000원·PNR당), 에어부산(국제 10,000원·구간당).
         다른 사람으로의 명의 변경은 원칙적으로 불가.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-28';
  var STATS_DATE = '2024-10-31';
  var RULE_NAME = '국어의 로마자 표기법(문화체육관광부고시 제2024-27호)';

  /* ---------------------------------------------------- 국어의 로마자 표기법 표기 일람 */
  var CHO = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  var JUNG = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
  /* 종성 28(0 = 받침 없음): ㄱ k · ㄴ n · ㄷ t · ㄹ l · ㅁ m · ㅂ p · ㅇ ng, 나머지는 대표음 */
  var JONG = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
  var JONG_COMPLEX = { 3: 'ㄳ', 5: 'ㄵ', 6: 'ㄶ', 9: 'ㄺ', 10: 'ㄻ', 11: 'ㄼ', 12: 'ㄽ', 13: 'ㄾ', 14: 'ㄿ', 15: 'ㅀ', 18: 'ㅄ' };

  /* ------------------------------------------- 성씨 20개 — 외교부 여권 통계(2024-10-31) 별표
     [표기, 비율%] 모두 여권 통계상 50% 이상 또는 1만 명 이상이 사용한 변경 제한 표기. */
  var SURNAMES20 = [
    { ko: '김', list: [['KIM', 99.55], ['GIM', 0.42]] },
    { ko: '이', list: [['LEE', 98.77], ['YI', 0.92]] },
    { ko: '박', list: [['PARK', 96.59], ['BAK', 1.61], ['PAK', 1.51]] },
    { ko: '정', list: [['JUNG', 46.13], ['JEONG', 42.48], ['CHUNG', 7.13], ['JOUNG', 1.78], ['CHEONG', 0.56]] },
    { ko: '최', list: [['CHOI', 94.45], ['CHOE', 5.26]] },
    { ko: '조', list: [['CHO', 67.85], ['JO', 31.33]] },
    { ko: '강', list: [['KANG', 98.98]] },
    { ko: '윤', list: [['YOON', 49.40], ['YUN', 41.82], ['YOUN', 8.51]] },
    { ko: '장', list: [['JANG', 88.40], ['CHANG', 11.30]] },
    { ko: '임', list: [['LIM', 71.28], ['IM', 23.35], ['YIM', 3.25]] },
    { ko: '신', list: [['SHIN', 95.94], ['SIN', 3.77]], note: 'SIN은 부정적 의미로 변경 가능' },
    { ko: '유', list: [['YOO', 39.16], ['YU', 35.79], ['YOU', 15.33], ['RYU', 7.83]] },
    { ko: '한', list: [['HAN', 99.54]] },
    { ko: '오', list: [['OH', 99.41]] },
    { ko: '서', list: [['SEO', 91.23], ['SUH', 6.86]] },
    { ko: '전', list: [['JEON', 73.63], ['JUN', 17.91], ['CHUN', 4.65]] },
    { ko: '권', list: [['KWON', 85.79], ['GWON', 7.89], ['KWEON', 3.39]] },
    { ko: '송', list: [['SONG', 99.76]] },
    { ko: '배', list: [['BAE', 96.97]] },
    { ko: '백', list: [['BAEK', 74.37], ['BACK', 9.49], ['BAIK', 6.04]] }
  ];

  /* 성씨 20개에 들지 않은 성 — 공식 통계 목록이 아니라 흔히 쓰는 관용 표기 예시(2026-12-28 정리).
     순서는 '많이 쓰는 순'. 여권 통계 비율은 밝히지 않습니다(공표 자료에 없음). */
  var SURNAMES_EXTRA = {
    '황': ['HWANG', 'WHANG'], '안': ['AHN', 'AN'], '홍': ['HONG'], '고': ['KO', 'GO', 'KOH'],
    '문': ['MOON', 'MUN'], '양': ['YANG'], '손': ['SON', 'SOHN'], '허': ['HEO', 'HUR', 'HUH'],
    '남': ['NAM'], '심': ['SHIM', 'SIM'], '노': ['NOH', 'ROH', 'NO'], '하': ['HA'],
    '곽': ['KWAK', 'GWAK'], '성': ['SUNG', 'SEONG'], '차': ['CHA'], '주': ['JOO', 'JU'],
    '우': ['WOO'], '구': ['KOO', 'KU', 'GU'], '민': ['MIN'], '진': ['JIN'], '지': ['JI', 'JEE'],
    '나': ['NA'], '류': ['RYU'], '선': ['SUN', 'SEON'], '천': ['CHUN', 'CHEON'], '방': ['BANG'],
    '현': ['HYUN', 'HYEON'], '함': ['HAM'], '변': ['BYUN', 'BYEON'], '염': ['YEOM', 'YUM'],
    '여': ['YEO'], '추': ['CHU'], '도': ['DO'], '석': ['SEOK', 'SUK'], '설': ['SEOL', 'SUL'],
    '마': ['MA'], '길': ['GIL'], '연': ['YEON', 'YUN'], '위': ['WI', 'WEE'], '표': ['PYO'],
    '명': ['MYUNG', 'MYEONG'], '기': ['KI', 'GI'], '왕': ['WANG'], '금': ['GEUM', 'KEUM'],
    '옥': ['OK'], '육': ['YUK', 'YOOK'], '인': ['IN'], '맹': ['MAENG'], '탁': ['TAK'],
    '국': ['GUK', 'KOOK'], '어': ['EO'], '은': ['EUN'], '용': ['YONG'], '봉': ['BONG'],
    '경': ['KYUNG', 'GYEONG'], '태': ['TAE'], '승': ['SEUNG'], '상': ['SANG'],
    '남궁': ['NAMGUNG'], '황보': ['HWANGBO'], '제갈': ['JEGAL'], '선우': ['SEONU'],
    '사공': ['SAGONG'], '서문': ['SEOMUN'], '독고': ['DOKGO']
  };

  /* --------------------------------------- 이름 음절 100개 — 외교부 여권 통계(2024-10-31) 별표 */
  var NAME_SYLLABLES = {
    '건': [['GEON', 57.86], ['GUN', 21.14], ['KUN', 9.42], ['KEON', 8.41]],
    '경': [['KYUNG', 47.79], ['KYOUNG', 17.59], ['GYEONG', 15.63], ['KYEONG', 11.68], ['KYONG', 2.84], ['GYUNG', 1.70]],
    '관': [['KWAN', 62.56], ['GWAN', 32.50]],
    '광': [['KWANG', 74.05], ['GWANG', 23.79]],
    '구': [['GU', 52.16], ['GOO', 16.88], ['KOO', 15.95], ['KU', 14.41]],
    '국': [['GUK', 29.45], ['KOOK', 28.50], ['KUK', 28.46]],
    '규': [['KYU', 46.74], ['GYU', 46.01], ['KYOO', 1.88]],
    '균': [['KYUN', 45.26], ['GYUN', 43.64]],
    '근': [['GEUN', 51.41], ['KEUN', 33.57], ['KUN', 6.22], ['GUN', 4.52]],
    '금': [['GEUM', 46.58], ['KEUM', 31.62], ['KUM', 13.53], ['GUM', 5.81]],
    '기': [['KI', 58.31], ['GI', 36.96], ['KEE', 3.15]],
    '길': [['GIL', 63.60], ['KIL', 33.56]],
    '나': [['NA', 91.04], ['NAH', 8.51]],
    '남': [['NAM', 99.85]],
    '대': [['DAE', 94.82]],
    '덕': [['DEOK', 53.34], ['DUK', 24.78], ['DUCK', 12.02]],
    '도': [['DO', 72.30], ['DOH', 27.28]],
    '동': [['DONG', 99.68]],
    '두': [['DOO', 56.05], ['DU', 41.41]],
    '란': [['RAN', 88.98], ['LAN', 8.93]],
    '례': [['RYE', 79.64]],
    '만': [['MAN', 99.08]],
    '명': [['MYUNG', 45.12], ['MYEONG', 35.54], ['MYOUNG', 13.33], ['MYONG', 3.05]],
    '문': [['MOON', 58.47], ['MUN', 40.53]],
    '미': [['MI', 94.34], ['MEE', 3.85], ['ME', 1.64]],
    '민': [['MIN', 99.85]],
    '범': [['BEOM', 63.14], ['BUM', 32.41]],
    '병': [['BYUNG', 45.56], ['BYEONG', 35.49], ['BYOUNG', 12.96], ['BYONG', 2.57]],
    '보': [['BO', 96.20]],
    '복': [['BOK', 91.77], ['BOG', 4.88]],
    '봉': [['BONG', 99.16]],
    '분': [['BUN', 68.27], ['BOON', 30.51]],
    '상': [['SANG', 99.70]],
    '서': [['SEO', 98.03]],
    '석': [['SEOK', 67.32], ['SUK', 24.40], ['SEOG', 2.23], ['SUCK', 1.45]],
    '선': [['SUN', 61.59], ['SEON', 37.28]],
    '섭': [['SEOP', 31.18], ['SUB', 29.35], ['SEOB', 21.47], ['SUP', 13.81]],
    '성': [['SUNG', 57.70], ['SEONG', 39.86], ['SOUNG', 1.03]],
    '세': [['SE', 85.75], ['SEI', 4.64], ['SAE', 4.60], ['SEA', 4.06]],
    '소': [['SO', 82.78], ['SOH', 17.06]],
    '수': [['SU', 56.98], ['SOO', 42.83]],
    '숙': [['SUK', 48.99], ['SOOK', 48.76], ['SUG', 1.62]],
    '순': [['SOON', 63.67], ['SUN', 35.89]],
    '승': [['SEUNG', 93.44], ['SUNG', 3.20], ['SEOUNG', 1.35]],
    '식': [['SIK', 85.23], ['SHIK', 5.20], ['SIG', 4.94]],
    '신': [['SHIN', 61.28], ['SIN', 37.96]],
    '아': [['A', 64.53], ['AH', 35.29]],
    '애': [['AE', 94.80]],
    '양': [['YANG', 99.21]],
    '연': [['YEON', 83.49], ['YOUN', 7.73], ['YUN', 4.14], ['YEUN', 1.87], ['YON', 1.06]],
    '열': [['YEOL', 62.67], ['YOUL', 10.84], ['YUL', 9.85]],
    '영': [['YOUNG', 79.67], ['YEONG', 18.65], ['YUNG', 1.02]],
    '예': [['YE', 80.79], ['YEE', 7.71], ['YEA', 3.92], ['YEH', 2.37]],
    '오': [['OH', 64.04], ['O', 34.91]],
    '옥': [['OK', 83.42], ['OCK', 10.55], ['OG', 4.17]],
    '완': [['WAN', 96.70]],
    '용': [['YONG', 94.97], ['YOUNG', 4.34]],
    '우': [['WOO', 92.22], ['U', 7.31]],
    '욱': [['WOOK', 58.08], ['UK', 34.75]],
    '운': [['WOON', 54.74], ['UN', 34.00], ['OUN', 7.26]],
    '웅': [['WOONG', 68.56], ['UNG', 24.57]],
    '원': [['WON', 97.17], ['WEON', 2.04]],
    '유': [['YU', 67.35], ['YOU', 14.57], ['YOO', 14.39], ['EU', 3.20]],
    '윤': [['YUN', 55.11], ['YOON', 37.25], ['YOUN', 7.35]],
    '은': [['EUN', 99.22]],
    '이': [['YI', 37.24], ['I', 20.12], ['LEE', 13.29], ['E', 12.43], ['EI', 4.31], ['IH', 4.02]],
    '인': [['IN', 99.09]],
    '일': [['IL', 94.91], ['ILL', 4.07]],
    '임': [['IM', 73.53], ['NIM', 14.48], ['LIM', 8.77]],
    '자': [['JA', 98.78]],
    '재': [['JAE', 95.29], ['JAI', 1.65], ['JEA', 1.49]],
    '정': [['JUNG', 47.97], ['JEONG', 47.09], ['JOUNG', 2.38], ['JEUNG', 0.54], ['CHUNG', 0.50]],
    '종': [['JONG', 96.74], ['CHONG', 2.04]],
    '주': [['JU', 70.72], ['JOO', 28.61]],
    '준': [['JUN', 82.04], ['JOON', 15.27], ['JUNE', 2.33]],
    '중': [['JUNG', 60.35], ['JOONG', 35.32]],
    '지': [['JI', 94.96], ['JEE', 3.38], ['GI', 0.57]],
    '진': [['JIN', 98.85]],
    '찬': [['CHAN', 99.83]],
    '창': [['CHANG', 99.81]],
    '철': [['CHEOL', 45.92], ['CHUL', 45.66], ['CHOL', 2.07]],
    '춘': [['CHUN', 73.29], ['CHOON', 25.52]],
    '태': [['TAE', 95.04], ['TAI', 2.60], ['TEA', 1.53]],
    '택': [['TAEK', 78.46]],
    '하': [['HA', 99.71]],
    '학': [['HAK', 89.60]],
    '한': [['HAN', 99.65]],
    '해': [['HAE', 91.96]],
    '헌': [['HEON', 67.22], ['HUN', 27.21]],
    '혁': [['HYEOK', 48.67], ['HYUK', 40.80], ['HYUCK', 4.73]],
    '현': [['HYUN', 67.96], ['HYEON', 30.03], ['HYOUN', 0.66], ['HYON', 0.50]],
    '형': [['HYUNG', 46.30], ['HYEONG', 36.47], ['HYOUNG', 13.71]],
    '혜': [['HYE', 89.61], ['HAE', 5.32], ['HEA', 2.91]],
    '호': [['HO', 99.93]],
    '홍': [['HONG', 99.52]],
    '화': [['HWA', 94.99], ['WHA', 3.38]],
    '환': [['HWAN', 95.05], ['WHAN', 2.87]],
    '효': [['HYO', 99.17]],
    '훈': [['HOON', 52.44], ['HUN', 47.15]],
    '희': [['HEE', 84.24], ['HUI', 12.34], ['HI', 1.60], ['HEUI', 1.06]]
  };

  /* ------------------------------------------------------------ 항공사 이름 정정 안내
     verified: true = 2026-12-28 항공사 공식 페이지(운임·수수료 안내·공지)에서 확인
     verified: false = 공식 안내를 직접 열지 못하고 2차 자료·검색 안내로 확인 → ※ 표시 */
  var AIRLINES = [
    {
      id: 'ke', name: '대한항공', domestic: '재발행 수수료 없음', intl: '재발행 수수료 없음',
      scope: '동일인 확인 + 개명·영문 철자 3자 이내·영문 이름을 한글로 정정·성별 변경 등 1회, 서비스센터',
      exempt: '다른 항공사가 포함된 여정은 정정이 제한될 수 있음 · 여행사·대리점 예약은 예약처에 문의',
      verified: false, src: 'https://www.koreanair.com/', srcName: '대한항공 예약 FAQ(2차 보도 2026-10·11 동일 내용)'
    },
    {
      id: '7c', name: '제주항공', domestic: '5,000원', intl: '20,000원',
      scope: '유효한 신분증으로 동일인 확인 후 철자 정정, 공항 지점·예약센터(성인·소아 동일)',
      exempt: '성·이름 역순, 성별 오입력, 24개월 미만 좌석 미점유 유아, 개명 증빙(확인서·초본), 외국인 전체 Middle Name 추가 · 예약 취소해도 수수료 환불 없음',
      verified: true, src: 'https://www.jejuair.net/ko/prepare/fare/internationalBenefit.do', srcName: '제주항공 국제선 운임 안내'
    },
    {
      id: 'lj', name: '진에어', domestic: '5,000원', intl: '10,000원',
      scope: '동일인(동일 발음)에 한해 성·이름 관계없이 철자 변경, 편도 1인(한국 발권) · 미주·대양주·필리핀·베트남·라오스 USD 10, 일본 JPY 1,000, 중국 CNY 70, 홍콩 HKD 100, 대만 TWD 300, 태국 THB 400, 말레이시아 MYR 40',
      exempt: '성별 오입력, 성·이름 역순, 24개월 미만 좌석 미점유 유아, 외국인 Middle Name 추가, 영문→국문(국문 신분증·동일 발음), 개명(개명 확인서·초본), 결혼에 따른 성 변경 · 2024-12-12부터 ICN-GUM/HKT·PUS-GUM/DAD/CEB·국내선 GMP/CJJ/KWJ/PUS-CJU 미징수 · 타인 명의 변경·양도 불가',
      verified: true, src: 'https://agent.jinair.com/announce/getDetail?seq=663', srcName: '진에어 대리점 공지(2026-01-02 개정)'
    },
    {
      id: 'tw', name: '트리니티항공', domestic: '5,000원', intl: '10,000원',
      scope: '동일한 발음 내에서 철자가 다른 경우(글자 수 제한 없음), 공항 지점·예약센터, 편도 1인(성인·소아 동일) · 일본 JPY 1,000, 중국 CNY 70, 홍콩 HKD 100, 대만 TWD 300, 태국 THB 400, USD 10, EUR 10',
      exempt: '성·이름 역순, 개명(초본·여권), 24개월 미만 유아, Middle Name 추가',
      verified: true, src: 'https://www.trinityairways.com/app/serviceInfo/feeInfo', srcName: '트리니티항공 운임 및 수수료 안내'
    },
    {
      id: 'ze', name: '이스타항공', domestic: '5,000원', intl: '10,000원',
      scope: '한국인은 동일 발음 내 철자 오류(글자 수 제한 없음), 외국인은 최대 6자 이내, 공항 지점·예약센터만, 편도 1인 · JPY 1,000, CNY 60, HKD 80, TWD 300, THB 400, USD 10',
      exempt: '성·이름 역순, 개명(초본·여권), 24개월 미만 유아, 외국인 Middle Name 통째 추가, 직원 실수',
      verified: true, src: 'https://www.eastarjet.com/newstar/PGWIH00001', srcName: '이스타항공 항공권 변경/취소 안내'
    },
    {
      id: 'rs', name: '에어서울', domestic: '0원', intl: '10,000원',
      scope: '동일 발음·동일인 범주 내 한글 1글자·영문 4자 이내 철자 오류 또는 키보드 위치 실수, 예약번호(PNR)당 부과 · 2025-04-08 이후 발권 기준',
      exempt: '성·이름 역순, 개명(초본·여권), 직원 실수, 시스템상 영문·타 언어 기재, 이름에 성별 포함(성별 제외 이름은 신분증과 동일)',
      verified: true, src: 'https://flyairseoul.com/CW/ko/fare_information_02.do', srcName: '에어서울 예약/운임/수수료 안내'
    },
    {
      id: 'bx', name: '에어부산', domestic: '5,000원 ※', intl: '10,000원',
      scope: '동일 발음·동일인 확인 후 철자 변경, 공항 지점·예약센터, 1인 구간당(왕복 20,000원) ※ 공식 페이지 검색 확인 — 구매처 재확인',
      exempt: '성·이름 역순, 개명(초본·여권), 24개월 미만 유아, 외국인 Middle Name 추가, 직원 실수, 성별 오입력 ※',
      verified: false, src: 'https://www.airbusan.com/', srcName: '에어부산 이름 철자 변경 안내(2차 확인)'
    }
  ];

  var FACTS = {
    ruleName: RULE_NAME,
    statsDate: STATS_DATE,
    statsRule: '성 20개·이름 음절 100개, 50% 이상 또는 1만 명 이상 사용 표기는 변경 제한(외교부고시 제2024-10호)',
    law: '여권법 시행령 제3조의2 제2항·시행규칙 제2조의2',
    icao: 'ICAO Doc 9303',
    passportSite: 'https://www.passport.go.kr/home/kor/contents.do?menuPos=37',
    statsSite: 'https://www.law.go.kr/LSW/admRulInfoR.do?admRulSeq=2100000252156',
    ruleSite: 'https://www.law.go.kr/LSW/admRulInfoR.do?admRulSeq=2100000241560'
  };

  var STYLES = [
    { id: 'join', label: '붙여쓰기 (원칙)' },
    { id: 'hyphen', label: '붙임표 (GIL-DONG)' },
    { id: 'space', label: '띄어쓰기 (GIL DONG)' }
  ];
  var BASES = [
    { id: 'stats', label: '많이 쓰는 여권 표기 (2024 통계 우선)' },
    { id: 'rule', label: '국어의 로마자 표기법 원칙' }
  ];

  var DEFAULTS = {
    surname: '김', given: '민서', style: 'join', basis: 'stats', surVar: 'KIM', booking: 'KIM MINSEO'
  };

  var PRESETS = [
    { id: 'hong-gildong', label: '홍길동 · HONG GILDONG (일치)', surname: '홍', given: '길동', style: 'join', basis: 'rule', surVar: 'HONG', booking: 'HONG GILDONG' },
    { id: 'kim-bitna', label: '김빛나 · 예약 KIM BINNA (철자 1자)', surname: '김', given: '빛나', style: 'join', basis: 'rule', surVar: 'KIM', booking: 'KIM BINNA' },
    { id: 'kim-minseo', label: '김민서 · 예약 KIM MIN SEO (공백만 다름)', surname: '김', given: '민서', style: 'join', basis: 'stats', surVar: 'KIM', booking: 'KIM MIN SEO' },
    { id: 'lee-seojun', label: '이서준 · 예약 SEOJUN LEE (순서 뒤바뀜)', surname: '이', given: '서준', style: 'join', basis: 'stats', surVar: 'LEE', booking: 'SEOJUN LEE' },
    { id: 'choi-hyeonwoo', label: '최현우 · 예약 CHOI HYEONWOO (철자 2자)', surname: '최', given: '현우', style: 'join', basis: 'stats', surVar: 'CHOI', booking: 'CHOI HYEONWOO' },
    { id: 'jung-daeun', label: '정다은 · 예약 JEONG DAUN (철자 3자)', surname: '정', given: '다은', style: 'join', basis: 'stats', surVar: 'JUNG', booking: 'JEONG DAUN' }
  ];

  /* ------------------------------------------------------------ 한글 음절 분해·로마자 */
  function isHangulSyllable(ch) {
    if (typeof ch !== 'string' || ch.length !== 1) return false;
    var c = ch.charCodeAt(0);
    return c >= 0xAC00 && c <= 0xD7A3;
  }
  function decompose(ch) {
    if (!isHangulSyllable(ch)) return null;
    var c = ch.charCodeAt(0) - 0xAC00;
    return { cho: Math.floor(c / 588), jung: Math.floor((c % 588) / 28), jong: c % 28 };
  }
  /* 음절 하나를 국어의 로마자 표기법 원칙으로 음역 — 이름의 음운 변화는 반영하지 않는다. */
  function romanizeSyllable(ch) {
    var d = decompose(ch);
    if (!d) return { ok: false, reason: '는 한글이 아닙니다', ch: ch };
    return {
      ok: true, ch: ch,
      rule: (CHO[d.cho] + JUNG[d.jung] + JONG[d.jong]).toUpperCase(),
      cho: CHO[d.cho], jung: JUNG[d.jung], jong: JONG[d.jong],
      complexFinal: JONG_COMPLEX[d.jong] || '',
      hasFinal: d.jong > 0, hasInitialL: d.cho === 5, silentInitial: d.cho === 11
    };
  }

  function romanizeWord(word) {
    var out = [], errors = [];
    var s = String(word === null || word === undefined ? '' : word).trim();
    for (var i = 0; i < s.length; i++) {
      var r = romanizeSyllable(s[i]);
      if (!r.ok) { errors.push('"' + s[i] + '"' + r.reason + ' — 한글만 입력할 수 있습니다'); continue; }
      out.push(r);
    }
    return { parts: out, errors: errors };
  }

  /* ------------------------------------------------------------ 성씨 정보 */
  function surnameRecord(ko) {
    for (var i = 0; i < SURNAMES20.length; i++) if (SURNAMES20[i].ko === ko) return SURNAMES20[i];
    return null;
  }

  /* 성씨 표기 선택지: [{ value, label, pct, kind, restricted }] */
  function surnameOptions(ko) {
    var s = String(ko === null || ko === undefined ? '' : ko).trim();
    var opts = [], seen = {};
    if (!s) return opts;
    var rec = romanizeWord(s);
    if (rec.errors.length) return opts;
    var rule = '';
    for (var i = 0; i < rec.parts.length; i++) rule += rec.parts[i].rule;
    var st = surnameRecord(s);
    var extra = SURNAMES_EXTRA[s] || null;
    if (st) {
      for (var a = 0; a < st.list.length; a++) {
        var sp = st.list[a][0], pct = st.list[a][1];
        var lbl = sp + ' · 여권 통계 ' + pct.toFixed(2) + '%';
        if (sp === rule) lbl = sp + ' · 원칙·통계 ' + pct.toFixed(2) + '%';
        opts.push({ value: sp, label: lbl, pct: pct, kind: 'stats', restricted: true });
        seen[sp] = 1;
      }
      if (!seen[rule]) {
        opts.push({ value: rule, label: rule + ' · 로마자 원칙', pct: null, kind: 'rule', restricted: false });
        seen[rule] = 1;
      }
    } else if (extra) {
      for (var b = 0; b < extra.length; b++) {
        var x = extra[b];
        var l2 = x + ' · 관용 표기';
        if (x === rule) l2 = x + ' · 원칙·관용';
        opts.push({ value: x, label: l2, pct: null, kind: 'extra', restricted: false });
        seen[x] = 1;
      }
      if (!seen[rule]) {
        opts.push({ value: rule, label: rule + ' · 로마자 원칙', pct: null, kind: 'rule', restricted: false });
        seen[rule] = 1;
      }
    } else {
      opts.push({ value: rule, label: rule + ' · 로마자 원칙', pct: null, kind: 'rule', restricted: false });
    }
    return opts;
  }

  function givenPartInfo(ch) {
    var r = romanizeSyllable(ch);
    if (!r.ok) return null;
    var list = NAME_SYLLABLES[ch] || null;
    return {
      ch: ch, rule: r.rule,
      list: list,
      top: list ? list[0][0] : r.rule,
      topPct: list ? list[0][1] : null,
      hasStats: !!list,
      complexFinal: r.complexFinal
    };
  }

  /* ------------------------------------------------------------ 이름 표기 조합 */
  function joinGiven(parts, pick, style) {
    var arr = [];
    for (var i = 0; i < parts.length; i++) arr.push(pick(parts[i]));
    if (style === 'hyphen') return arr.join('-');
    if (style === 'space') return arr.join(' ');
    return arr.join('');
  }

  /* ------------------------------------------------------------ 이름 비교(Levenshtein + 정렬) */
  function normalizeName(s) {
    return String(s === null || s === undefined ? '' : s).toUpperCase().replace(/[\s\-.'’`,]/g, '');
  }

  function levenshtein(a, b) {
    var m = a.length, n = b.length;
    var dp = [];
    for (var i = 0; i <= m; i++) { dp.push(new Array(n + 1)); dp[i][0] = i; }
    for (var j = 0; j <= n; j++) dp[0][j] = j;
    for (var x = 1; x <= m; x++) {
      for (var y = 1; y <= n; y++) {
        var cost = a[x - 1] === b[y - 1] ? 0 : 1;
        dp[x][y] = Math.min(dp[x - 1][y] + 1, dp[x][y - 1] + 1, dp[x - 1][y - 1] + cost);
      }
    }
    return dp[m][n];
  }

  /* 여권(a)을 기준으로 예약(b)을 정렬: ops eq(같음) sub(바뀜) ins(예약에 추가) del(예약에서 빠짐) */
  function alignNames(a, b) {
    var m = a.length, n = b.length;
    var dp = [];
    for (var i = 0; i <= m; i++) { dp.push(new Array(n + 1)); dp[i][0] = i; }
    for (var j = 0; j <= n; j++) dp[0][j] = j;
    for (var x = 1; x <= m; x++) {
      for (var y = 1; y <= n; y++) {
        var cost = a[x - 1] === b[y - 1] ? 0 : 1;
        dp[x][y] = Math.min(dp[x - 1][y] + 1, dp[x][y - 1] + 1, dp[x - 1][y - 1] + cost);
      }
    }
    var ops = [];
    var cx = m, cy = n;
    while (cx > 0 || cy > 0) {
      if (cx > 0 && cy > 0 && dp[cx][cy] === dp[cx - 1][cy - 1] + (a[cx - 1] === b[cy - 1] ? 0 : 1)) {
        ops.push({ op: a[cx - 1] === b[cy - 1] ? 'eq' : 'sub', a: a[cx - 1], b: b[cy - 1] });
        cx--; cy--;
      } else if (cx > 0 && dp[cx][cy] === dp[cx - 1][cy] + 1) {
        ops.push({ op: 'del', a: a[cx - 1], b: '' });
        cx--;
      } else {
        ops.push({ op: 'ins', a: '', b: b[cy - 1] });
        cy--;
      }
    }
    ops.reverse();
    var counts = { eq: 0, sub: 0, ins: 0, del: 0 };
    for (var k = 0; k < ops.length; k++) counts[ops[k].op]++;
    return { ops: ops, counts: counts, dist: dp[m][n] };
  }

  /* ------------------------------------------------------------ 대조 평가 */
  function compareNames(passS, passG, bookingRaw) {
    var rawOrig = String(bookingRaw === null || bookingRaw === undefined ? '' : bookingRaw).trim();
    var raw = rawOrig.toUpperCase();
    var s = String(passS || '').toUpperCase(), gv = String(passG || '').toUpperCase();
    var full = s + gv;
    var rev = gv + s;
    var bNorm = normalizeName(rawOrig);
    if (!bNorm) {
      return {
        status: 'nobooking', tone: 'info', verdict: '예약 이름 미입력', dist: 0,
        counts: { eq: 0, sub: 0, ins: 0, del: 0 }, ops: [],
        bookingRaw: rawOrig, bookingNorm: '', full: full, reversed: rev,
        reversedLooks: false, missing: '', separated: false
      };
    }
    var sep = /[\s\-.'’`,]/.test(rawOrig);
    var dFull = levenshtein(bNorm, full);
    var dRev = levenshtein(bNorm, rev);
    var alignedFull = alignNames(full, bNorm);
    var alignedRev = alignNames(rev, bNorm);
    var out = {
      bookingRaw: rawOrig, bookingNorm: bNorm, full: full, reversed: rev,
      separated: sep, reversedLooks: false, missing: '',
      counts: alignedFull.counts, dist: dFull
    };
    if (bNorm === full) {
      out.ops = alignedFull.ops;
      var canonical = (raw === full || raw === (s + ' ' + gv));
      if (!canonical) { out.status = 'format'; out.tone = 'info'; out.verdict = '공백·붙임표만 다름'; }
      else { out.status = 'match'; out.tone = 'ok'; out.verdict = '일치'; }
      return out;
    }
    if (bNorm === rev && rev !== full) {
      out.status = 'reversed'; out.tone = 'warn'; out.verdict = '성·이름 순서 뒤바뀜';
      out.reversedLooks = true; out.ops = alignedRev.ops; out.counts = alignedRev.counts; out.dist = dRev;
      return out;
    }
    if (bNorm === s || bNorm === gv) {
      out.status = 'partial';
      out.tone = 'need';
      out.missing = bNorm === s ? '이름' : '성';
      out.verdict = (bNorm === s ? '이름 누락' : '성 누락') + ' — 불일치 ' + dFull + '글자';
      out.ops = alignedFull.ops;
      return out;
    }
    if (dRev < dFull && dRev <= 3 && rev !== full) {
      out.status = 'reversed-typo'; out.tone = 'warn';
      out.reversedLooks = true;
      out.verdict = '순서 뒤바뀜 + 철자 ' + dRev + '글자';
      out.ops = alignedRev.ops; out.counts = alignedRev.counts; out.dist = dRev;
      return out;
    }
    out.ops = alignedFull.ops;
    out.dist = dFull;
    if (dFull <= 3) { out.status = 'typo'; out.tone = 'warn'; out.verdict = '철자 차이 ' + dFull + '글자'; }
    else { out.status = 'mismatch'; out.tone = 'need'; out.verdict = '불일치 ' + dFull + '글자'; }
    return out;
  }

  /* ------------------------------------------------------------ 입력 정리·검증 */
  function cleanKorean(s) {
    return String(s === null || s === undefined ? '' : s).replace(/\s+/g, '');
  }

  function invalidResult(msg, errors) {
    return {
      valid: false, status: 'invalid', tone: 'need', badge: '입력을 확인하세요',
      headline: msg || '한글 성과 이름을 확인하세요',
      desc: '성과 이름에는 한글만 넣을 수 있습니다(예: 김 / 민서). 최대 성 2자·이름 5자까지 변환합니다.',
      errors: errors || [], numbers: [], rows: [], parts: [], compare: null
    };
  }

  /* ------------------------------------------------------------ 핵심 평가 */
  function evaluate(input) {
    var raw = input || {};
    var surKo = cleanKorean(raw.surname);
    var givKo = cleanKorean(raw.given);
    var style = raw.style === 'hyphen' || raw.style === 'space' ? raw.style : 'join';
    var basis = raw.basis === 'rule' ? 'rule' : 'stats';

    if (!surKo && !givKo) return invalidResult('한글 성과 이름을 넣어 주세요');
    if (!surKo) return invalidResult('성(姓)을 한글로 넣어 주세요');
    if (!givKo) return invalidResult('이름을 한글로 넣어 주세요');
    if (surKo.length > 2) return invalidResult('성은 1~2자까지 입력할 수 있습니다 (예: 김, 남궁)');
    if (givKo.length > 5) return invalidResult('이름은 5자까지 입력할 수 있습니다');

    var surRec = romanizeWord(surKo);
    if (surRec.errors.length) return invalidResult(surRec.errors[0], surRec.errors);
    var givRec = romanizeWord(givKo);
    if (givRec.errors.length) return invalidResult(givRec.errors[0], givRec.errors);

    var surRule = '';
    for (var i = 0; i < surRec.parts.length; i++) surRule += surRec.parts[i].rule;

    /* 성 표기 선택 */
    var surOpts = surnameOptions(surKo);
    var chosenSur = String(raw.surVar === null || raw.surVar === undefined ? '' : raw.surVar).toUpperCase().replace(/[^A-Z]/g, '');
    var surOpt = null;
    for (var o = 0; o < surOpts.length; o++) if (surOpts[o].value === chosenSur) surOpt = surOpts[o];
    if (!surOpt) { surOpt = surOpts[0]; chosenSur = surOpt.value; }

    /* 이름 음절별 정보 */
    var parts = [];
    for (var p = 0; p < givRec.parts.length; p++) {
      var info = givenPartInfo(givRec.parts[p].ch);
      if (info) { info.ruleSingle = givRec.parts[p].rule; parts.push(info); }
    }
    var missingStats = [];
    for (var q = 0; q < parts.length; q++) if (!parts[q].hasStats) missingStats.push(parts[q].ch);

    var pickRule = function (pt) { return pt.rule; };
    var pickTop = function (pt) { return pt.top; };
    var pickBasis = basis === 'rule' ? pickRule : pickTop;

    var givJoin = joinGiven(parts, pickBasis, 'join');
    var givHyphen = joinGiven(parts, pickBasis, 'hyphen');
    var givSpace = joinGiven(parts, pickBasis, 'space');
    var givRuleJoin = joinGiven(parts, pickRule, 'join');
    var givRuleHyphen = joinGiven(parts, pickRule, 'hyphen');
    var givStatsJoin = joinGiven(parts, pickTop, 'join');
    var givStatsHyphen = joinGiven(parts, pickTop, 'hyphen');
    var givStatsSpace = joinGiven(parts, pickTop, 'space');

    var givApplied = style === 'hyphen' ? givHyphen : (style === 'space' ? givSpace : givJoin);
    var display = chosenSur + ' ' + givApplied;

    var ruleDisplay = surRule + ' ' + (style === 'hyphen' ? givRuleHyphen : givRuleJoin);
    var statsSur = surnameOptions(surKo).length ? surOpts[0].value : surRule;
    var statsDisplay = statsSur + ' ' + (style === 'hyphen' ? givStatsHyphen : givStatsJoin);

    var cmp = compareNames(chosenSur, givJoin, raw.booking);

    /* ---------- 숫자 4칸 ---------- */
    var shortVerdict = cmp.status === 'nobooking' ? '대조 대기' : cmp.verdict;
    var numbers = [
      { label: '대조 결과', strong: shortVerdict, em: verdictEm(cmp) },
      { label: '여권 영문 이름', strong: display, em: (basis === 'rule' ? '국어의 로마자 표기법 원칙' : '많이 쓰는 여권 표기 기준') + ' · ' + (style === 'hyphen' ? '붙임표' : style === 'space' ? '띄어쓰기' : '붙여쓰기') },
      { label: '예약 영문 이름', strong: cmp.bookingRaw ? cmp.bookingRaw.toUpperCase() : '—', em: cmp.bookingRaw ? ('공백·붙임표 제외: ' + cmp.bookingNorm) : '아래 예약 이름 칸에 넣으세요' },
      { label: '다른 글자', strong: cmp.status === 'nobooking' ? '—' : (cmp.dist + '글자'), em: cmp.status === 'nobooking' ? '여권 표기만 변환했습니다' : ('바뀜 ' + cmp.counts.sub + ' · 빠짐 ' + cmp.counts.del + ' · 추가 ' + cmp.counts.ins) }
    ];

    /* ---------- 행 목록 ---------- */
    var rows = [];
    function pushRow(name, strong, em) { rows.push({ name: name, strong: strong, em: em || '' }); }

    pushRow('판정 기준', '성과 이름을 붙여 대조', '대소문자·공백·붙임표·마침표 차이는 같은 철자로 봅니다');
    pushRow('성·이름 순서', orderStrong(cmp), '성과 이름을 뒤집어 입력하면 제주항공·진에어·트리니티항공·이스타항공·에어서울·에어부산이 수수료 면제 사유로 안내합니다');
    pushRow('철자 차이', cmp.status === 'nobooking' ? '예약 이름을 넣으면 계산' : (cmp.dist === 0 ? '없음 — 철자 같음' : cmp.dist + '글자'), '같은 발음(동일인) 오타는 정정 가능 — 대한항공은 성·이름 구분 없이 영문 철자 3자 이내·1회, 재발행 수수료 없음');
    pushRow('공백·붙임표', cmp.separated ? '예약 이름에 구분자가 있음' : '예약 이름은 붙여 쓰기', '예약 화면에는 보통 붙여서 입력 — 여권의 붙임표·띄어쓰기는 예약명 철자와 별개로 봅니다');
    pushRow('정정 수수료', '항공사·운임·구매처마다 다름', '제주항공 국제선 20,000원·국내선 5,000원 / 진에어·트리니티·이스타·에어서울·에어부산 국제선 10,000원 / 대한항공 재발행 수수료 없음');
    pushRow('구매처', '항공사 직접 구매 = 항공사 / 여행사·OTA = 구매처', '이름 정정·재발행은 실제 발권처에서 처리 — 대행 수수료가 더해질 수 있음');
    pushRow('개명한 경우', '증빙(초본·여권) 제출 시 대부분 수수료 면제', '여권 영문 이름도 개명 후 새로 발급된 여권 표기가 기준입니다');
    pushRow('주의', '다른 사람으로 명의 변경 불가', '가족·친구에게 표를 넘길 수 없습니다 — 취소 후 다시 예약해야 합니다');

    var foot = '기준일 ' + UPDATED + ' · ' + RULE_NAME + ' · 외교부 여권안내(passport.go.kr) · 외교부고시 제2024-10호 여권 통계(' + STATS_DATE + ') · 항공사 운임·수수료 안내 기준. 이 도구는 참고용이며 실제 여권 표기·항공권 정정 가능 여부는 외교부와 항공사·구매처가 결정합니다.';

    return {
      valid: true, status: cmp.status,
      tone: cmp.tone,
      badge: badgeOf(cmp, display),
      headline: headlineOf(cmp, chosenSur, display),
      desc: '여권 영문 이름은 새로 만드는 표기가 아니라 실제 여권 사진면에 적힌 표기를 기준으로 대조해야 합니다. 항공권 이름은 e-티켓에 적힌 이름 그대로 넣었습니다.',
      numbers: numbers, rows: rows,
      surname: { ko: surKo, rule: surRule, chosen: chosenSur, source: surOpt.kind, pct: surOpt.pct, options: surOpts,
        name: (function () { var nm = ''; for (var z = 0; z < surRec.parts.length; z++) nm += surRec.parts[z].ch; return nm; })() },
      given: { ko: givKo, parts: parts, missingStats: missingStats,
        ruleJoin: givRuleJoin, ruleHyphen: givRuleHyphen, statsJoin: givStatsJoin, statsHyphen: givStatsHyphen, statsSpace: givStatsSpace,
        appliedJoin: givJoin, appliedHyphen: givHyphen, appliedSpace: givSpace },
      primary: { display: display, full: chosenSur + givJoin, style: style, basis: basis,
        ruleDisplay: ruleDisplay, statsDisplay: statsDisplay },
      compare: cmp,
      foot: foot,
      src: FACTS.passportSite, srcName: '외교부 여권안내 로마자성명 표기',
      src2: FACTS.statsSite, src2Name: '외교부고시 제2024-10호(여권 통계 변경 제한 기준)'
    };
  }

  function verdictEm(cmp) {
    if (cmp.status === 'nobooking') return '예약 이름을 넣으면 불일치를 대조합니다';
    if (cmp.status === 'match') return '여권 표기와 같은 철자입니다';
    if (cmp.status === 'format') return '구분자를 빼면 철자가 같습니다';
    if (cmp.status === 'reversed') return '제주·진에어·트리니티·이스타 등 수수료 면제 사유';
    if (cmp.status === 'reversed-typo') return '순서 + 철자를 함께 확인';
    if (cmp.status === 'partial') return cmp.missing + ' 부분이 빠졌습니다';
    if (cmp.status === 'typo') return '동일인 오타면 항공사 정정 가능';
    return '발음이 다르면 정정 불가·취소 후 재예약';
  }
  function orderStrong(cmp) {
    if (cmp.status === 'nobooking') return '예약 이름을 넣으면 판정';
    if (cmp.status === 'reversed' || cmp.status === 'reversed-typo') return '성·이름이 뒤바뀐 것으로 보임';
    if (cmp.status === 'match' || cmp.status === 'format' || cmp.status === 'typo') return '여권과 같은 순서(성 → 이름)';
    if (cmp.status === 'partial') return cmp.missing + ' 누락';
    return '순서가 다를 수 있음 — 대조 확인';
  }
  function badgeOf(cmp, display) {
    if (cmp.status === 'nobooking') return '여권 표기 변환됨 — 예약 이름 대조 대기';
    if (cmp.status === 'match') return '항공권 이름 일치 — 여권 표기와 같습니다';
    if (cmp.status === 'format') return '공백·붙임표만 다름 — 철자는 같습니다';
    if (cmp.status === 'reversed') return '성·이름 순서 뒤바뀜 — 수수료 없이 정정되는 경우 많음';
    if (cmp.status === 'reversed-typo') return '순서 뒤바뀜 + 철자 ' + cmp.dist + '글자 — 구매처에 정정 문의';
    if (cmp.status === 'partial') return cmp.missing + ' 누락 — 불일치 ' + cmp.dist + '글자';
    if (cmp.status === 'typo') return '철자 차이 ' + cmp.dist + '글자 — 동일인 오타면 정정 가능';
    return '불일치 ' + cmp.dist + '글자 — 정정 범위 확인 필요';
  }
  function headlineOf(cmp, sur, display) {
    var b = cmp.bookingRaw ? cmp.bookingRaw.toUpperCase() : '';
    if (cmp.status === 'nobooking') {
      return '여권 영문 이름은 ' + display + '입니다. 항공권 예약 영문 이름을 넣으면 여권 표기와 한 글자씩 대조합니다.';
    }
    if (cmp.status === 'match') {
      return '여권 표기 ' + display + '와 예약 이름 ' + b + '가 같습니다. 대소문자·공백·붙임표 차이는 같은 철자로 봤습니다.';
    }
    if (cmp.status === 'format') {
      return '예약 이름 ' + b + '는 공백·붙임표 같은 구분자가 들어갔지만, 구분자를 빼면 여권 표기 ' + display + '와 같습니다.';
    }
    if (cmp.status === 'reversed') {
      return '예약 이름 ' + b + '는 성과 이름이 뒤바뀐 것으로 보입니다 — 여권 표기는 ' + display + '입니다. 제주항공·진에어·트리니티항공·이스타항공·에어서울·에어부산은 성·이름 역순 입력을 수수료 면제 사유로 안내합니다.';
    }
    if (cmp.status === 'reversed-typo') {
      return '예약 이름 ' + b + '는 성·이름 순서가 뒤바뀐 데다 철자가 ' + cmp.dist + '글자 다릅니다(여권 ' + display + '). 같은 발음 범위인지 구매처에 확인하세요.';
    }
    if (cmp.status === 'partial') {
      return '예약 이름 ' + b + '에는 ' + cmp.missing + '이 빠졌습니다 — 여권 표기 ' + display + '와 ' + cmp.dist + '글자 차이입니다.';
    }
    if (cmp.status === 'typo') {
      return '예약 이름 ' + b + '는 여권 표기 ' + display + '와 철자 ' + cmp.dist + '글자가 다릅니다. 같은 발음(동일인) 오타라면 항공사 정정이 가능할 수 있습니다.';
    }
    return '예약 이름 ' + b + '는 여권 표기 ' + display + '와 ' + cmp.dist + '글자가 다릅니다. 발음이 다르면 이름 정정이 어려워 취소·재예약이 필요할 수 있습니다.';
  }

  /* ------------------------------------------------------------ 결과 HTML */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function diffHTML(cmp) {
    if (!cmp || !cmp.ops || !cmp.ops.length) return '';
    var a = '', b = '';
    for (var i = 0; i < cmp.ops.length; i++) {
      var o = cmp.ops[i];
      var ca = o.op === 'eq' ? 'pnc__d pnc__d--eq' : (o.op === 'sub' ? 'pnc__d pnc__d--sub' : (o.op === 'del' ? 'pnc__d pnc__d--del' : 'pnc__d pnc__d--gap'));
      var cb = o.op === 'eq' ? 'pnc__d pnc__d--eq' : (o.op === 'sub' ? 'pnc__d pnc__d--sub' : (o.op === 'ins' ? 'pnc__d pnc__d--ins' : 'pnc__d pnc__d--gap'));
      a += '<span class="' + ca + '">' + esc(o.a || '·') + '</span>';
      b += '<span class="' + cb + '">' + esc(o.b || '·') + '</span>';
    }
    return '<div class="pnc__diff"><div class="pnc__diff-row"><span class="pnc__diff-label">여권</span><span class="pnc__diff-cells">' + a + '</span></div>' +
      '<div class="pnc__diff-row"><span class="pnc__diff-label">예약</span><span class="pnc__diff-cells">' + b + '</span></div></div>';
  }

  function resultHTML(r) {
    if (!r) return '';
    if (!r.valid) {
      return '<div class="pnc__top pnc__top--need"><span class="pnc__badge pnc__badge--need">' + esc(r.badge) + '</span>' +
        '<p class="pnc__headline">' + esc(r.headline) + '</p><p class="pnc__desc">' + esc(r.desc) + '</p></div>';
    }
    var html = '<div class="pnc__top pnc__top--' + r.tone + '">' +
      '<span class="pnc__badge pnc__badge--' + r.tone + '">' + esc(r.badge) + '</span>' +
      '<p class="pnc__headline">' + esc(r.headline) + '</p>' +
      '<p class="pnc__desc">' + esc(r.desc) + '</p>';
    if (r.compare && r.compare.ops && r.compare.ops.length) html += diffHTML(r.compare);
    html += '<ul class="pnc__numbers">';
    for (var i = 0; i < r.numbers.length; i++) {
      var n = r.numbers[i];
      html += '<li><span>' + esc(n.label) + '</span><strong>' + esc(n.strong) + '</strong>' + (n.em ? '<em>' + esc(n.em) + '</em>' : '') + '</li>';
    }
    html += '</ul><ul class="pnc__rows">';
    for (var j = 0; j < r.rows.length; j++) {
      var row = r.rows[j];
      html += '<li><span class="pnc__row-name">' + esc(row.name) + '</span><strong>' + esc(row.strong) + '</strong>' + (row.em ? '<em>' + esc(row.em) + '</em>' : '') + '</li>';
    }
    html += '</ul>';
    html += '<p class="pnc__src">출처: <a href="' + esc(r.src) + '" target="_blank" rel="noopener">' + esc(r.srcName) + '</a> · <a href="' + esc(r.src2) + '" target="_blank" rel="noopener">' + esc(r.src2Name) + '</a></p>';
    html += '<p class="pnc__foot">' + esc(r.foot) + '</p></div>';
    return html;
  }

  function syllablesTableHTML(r) {
    if (!r || !r.valid) return '';
    var out = '';
    out += '<tr><th scope="row">성</th><td>' + esc(r.surname.ko) + '</td><td>' + esc(r.surname.rule) + '</td>' +
      '<td>' + (r.surname.source === 'stats' ? esc(r.surname.options[0].value) + ' <span class="pnc__pct">' + r.surname.options[0].pct.toFixed(2) + '%</span>' :
        (r.surname.source === 'extra' ? esc(r.surname.options[0].value) + ' <span class="pnc__pct">관용 예시</span>' : '— <span class="pnc__pct">통계 목록 외</span>')) + '</td>' +
      '<td class="pnc__applied">' + esc(r.surname.chosen) + '</td></tr>';
    for (var i = 0; i < r.given.parts.length; i++) {
      var pt = r.given.parts[i];
      var top = pt.hasStats ? esc(pt.top) + ' <span class="pnc__pct">' + pt.topPct.toFixed(2) + '%</span>' : '— <span class="pnc__pct">통계 목록 외</span>';
      var applied = r.primary.basis === 'rule' ? pt.rule : pt.top;
      out += '<tr><th scope="row">이름</th><td>' + esc(pt.ch) + '</td><td>' + esc(pt.rule) + '</td><td>' + top + '</td>' +
        '<td class="pnc__applied">' + esc(applied) + (pt.complexFinal ? ' <span class="pnc__pct">겹받침 ' + esc(pt.complexFinal) + ' — 발음 확인</span>' : '') + '</td></tr>';
    }
    return out;
  }

  function syllablesSummary(r) {
    if (!r || !r.valid) return '한글 성과 이름을 넣으면 음절별 로마자 표기를 보여 줍니다.';
    var s = '성 ' + r.surname.ko.length + '자(' + r.surname.rule + ' → ' + r.surname.chosen + ') · 이름 ' + r.given.ko.length + '자(원칙 ' + r.given.ruleJoin + ', 많이 쓰는 표기 ' + r.given.statsJoin + ')';
    if (r.given.missingStats.length) s += ' · 통계 목록 외 음절 ' + r.given.missingStats.join('·') + '는 원칙 표기';
    return s;
  }

  function summaryText(r) {
    if (!r) return '';
    if (!r.valid) return '[에어픽 여권 영문 이름 변환·항공권 이름 대조]\n' + r.headline;
    var lines = [];
    lines.push('[에어픽 여권 영문 이름 변환·항공권 이름 대조]');
    lines.push('여권 영문 이름: ' + r.primary.display + ' (' + (r.primary.basis === 'rule' ? '국어의 로마자 표기법 원칙' : '많이 쓰는 여권 표기(2024 통계)') + ')');
    lines.push('국어의 로마자 표기법 원칙: ' + r.primary.ruleDisplay + ' · 여권 통계 다수 표기: ' + r.primary.statsDisplay);
    lines.push('판정: ' + r.badge);
    lines.push(r.headline);
    if (r.compare && r.compare.bookingRaw) {
      lines.push('- 예약 영문 이름: ' + r.compare.bookingRaw.toUpperCase() + ' (구분자 제외 ' + r.compare.bookingNorm + ')');
      lines.push('- 다른 글자: ' + r.compare.dist + '글자 (바뀜 ' + r.compare.counts.sub + ' · 빠짐 ' + r.compare.counts.del + ' · 추가 ' + r.compare.counts.ins + ')');
    }
    for (var i = 0; i < r.rows.length; i++) lines.push('- ' + r.rows[i].name + ': ' + r.rows[i].strong);
    lines.push('기준일 ' + UPDATED + ' · ' + RULE_NAME + ' · 외교부 여권 통계(' + STATS_DATE + ') · 참고용');
    return lines.join('\n');
  }

  /* ================================================================ 화면 연결 */
  var uiState = {
    surname: DEFAULTS.surname, given: DEFAULTS.given, style: DEFAULTS.style,
    basis: DEFAULTS.basis, surVar: DEFAULTS.surVar, booking: DEFAULTS.booking
  };
  var lastResult = null;

  function el(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
  function setStatus(msg) { var node = el('pnc-copy-status'); if (node) node.textContent = msg || ''; }

  var FIELDS = ['surname', 'given', 'style', 'basis', 'surVar', 'booking'];
  function domId(key) {
    if (key === 'surVar') return 'pnc-sur';
    return 'pnc-' + key;
  }
  function syncDom() {
    for (var i = 0; i < FIELDS.length; i++) {
      var k = FIELDS[i], node = el(domId(k));
      if (node) node.value = uiState[k];
    }
  }
  function readForm() {
    var raw = {};
    for (var i = 0; i < FIELDS.length; i++) {
      var k = FIELDS[i], node = el(domId(k));
      raw[k] = node ? node.value : uiState[k];
    }
    return raw;
  }
  /* 성이 바뀌면 성 표기 선택지를 새로 그립니다. */
  function refreshSurOptions(surKo, preferred) {
    var sel = el('pnc-sur');
    if (!sel) return preferred;
    var opts = surnameOptions(cleanKorean(surKo));
    if (!opts.length) { sel.innerHTML = ''; return preferred; }
    var want = String(preferred || '').toUpperCase();
    var found = false;
    for (var i = 0; i < opts.length; i++) if (opts[i].value === want) found = true;
    var val = found ? want : opts[0].value;
    var html = '';
    for (var j = 0; j < opts.length; j++) {
      html += '<option value="' + esc(opts[j].value) + '"' + (opts[j].value === val ? ' selected' : '') + '>' + esc(opts[j].label) + '</option>';
    }
    sel.innerHTML = html;
    sel.value = val;
    return val;
  }
  function update() {
    var raw = readForm();
    for (var i = 0; i < FIELDS.length; i++) uiState[FIELDS[i]] = raw[FIELDS[i]];
    var chosen = refreshSurOptions(raw.surname, raw.surVar);
    if (chosen !== raw.surVar) { uiState.surVar = chosen; }
    raw.surVar = chosen;
    var result = evaluate(raw);
    lastResult = result;
    var box = el('pnc-result');
    if (box) box.innerHTML = resultHTML(result);
    var body = el('pnc-syll-body');
    if (body) body.innerHTML = syllablesTableHTML(result);
    var sum = el('pnc-syll-summary');
    if (sum) sum.textContent = syllablesSummary(result);
  }
  function applyPreset(p) {
    if (!p) return;
    uiState.surname = p.surname; uiState.given = p.given; uiState.style = p.style;
    uiState.basis = p.basis; uiState.surVar = p.surVar; uiState.booking = p.booking;
    refreshSurOptions(p.surname, p.surVar);
    syncDom(); setStatus(''); update();
  }
  function resetAll() {
    uiState.surname = DEFAULTS.surname; uiState.given = DEFAULTS.given; uiState.style = DEFAULTS.style;
    uiState.basis = DEFAULTS.basis; uiState.surVar = DEFAULTS.surVar; uiState.booking = DEFAULTS.booking;
    refreshSurOptions(DEFAULTS.surname, DEFAULTS.surVar);
    syncDom(); setStatus(''); update();
  }
  function copySummary() {
    var text = summaryText(lastResult);
    function done(ok) { setStatus(ok ? '여권 영문 이름·대조 결과를 복사했습니다.' : '복사가 막혔습니다. 결과 영역을 길게 눌러 직접 복사하세요.'); }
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
    if (g.AirPickShare && g.AirPickShare.shareResult) g.AirPickShare.shareResult({ title: '에어픽 여권 영문 이름 변환·항공권 이름 대조', text: text }, done);
    else copySummary();
  }

  function init() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (!el('pnc-form')) return;
    for (var i = 0; i < FIELDS.length; i++) {
      var k = FIELDS[i], node = el(domId(k));
      if (node) uiState[k] = node.value;
    }
    refreshSurOptions(uiState.surname, uiState.surVar);
    syncDom();
    for (var j = 0; j < FIELDS.length; j++) {
      var nd = el(domId(FIELDS[j]));
      if (!nd) continue;
      nd.addEventListener('input', function () { setStatus(''); update(); });
      nd.addEventListener('change', function () { setStatus(''); update(); });
    }
    var presets = el('pnc-presets');
    if (presets) {
      presets.addEventListener('click', function (event) {
        var t = event.target;
        while (t && t !== presets && !(t.getAttribute && t.getAttribute('data-pnc-preset'))) t = t.parentNode;
        if (!t || t === presets || !t.getAttribute) return;
        applyPreset(presetById(t.getAttribute('data-pnc-preset')));
      });
    }
    var form = el('pnc-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
    var copyBtn = el('pnc-copy'); if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('pnc-share'); if (shareBtn) shareBtn.addEventListener('click', shareSummary);
    var resetBtn = el('pnc-reset'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    update();
  }

  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  function airlineById(id) {
    for (var i = 0; i < AIRLINES.length; i++) if (AIRLINES[i].id === id) return AIRLINES[i];
    return null;
  }
  function rowOf(r, name) {
    for (var i = 0; i < (r.rows || []).length; i++) if (r.rows[i].name === name) return r.rows[i];
    return null;
  }
  function numOf(r, label) {
    for (var i = 0; i < (r.numbers || []).length; i++) if (r.numbers[i].label === label) return r.numbers[i];
    return null;
  }

  g.AirPickPassportName = {
    UPDATED: UPDATED, STATS_DATE: STATS_DATE, RULE_NAME: RULE_NAME,
    CHO: CHO, JUNG: JUNG, JONG: JONG,
    SURNAMES20: SURNAMES20, SURNAMES_EXTRA: SURNAMES_EXTRA, NAME_SYLLABLES: NAME_SYLLABLES,
    AIRLINES: AIRLINES, FACTS: FACTS, STYLES: STYLES, BASES: BASES,
    DEFAULTS: DEFAULTS, PRESETS: PRESETS,
    isHangulSyllable: isHangulSyllable,
    decompose: decompose,
    romanizeSyllable: romanizeSyllable,
    romanizeWord: romanizeWord,
    surnameRecord: surnameRecord,
    surnameOptions: surnameOptions,
    givenPartInfo: givenPartInfo,
    normalizeName: normalizeName,
    levenshtein: levenshtein,
    alignNames: alignNames,
    compareNames: compareNames,
    evaluate: evaluate,
    presetById: presetById,
    airlineById: airlineById,
    rowOf: rowOf,
    numOf: numOf,
    esc: esc,
    diffHTML: diffHTML,
    resultHTML: resultHTML,
    syllablesTableHTML: syllablesTableHTML,
    syllablesSummary: syllablesSummary,
    summaryText: summaryText
  };
  g.PassportNameUI = {
    init: init, render: update, state: uiState,
    currentResult: function () { return lastResult; },
    applyPreset: applyPreset, resetAll: resetAll, copySummary: copySummary, shareSummary: shareSummary,
    refreshSurOptions: refreshSurOptions
  };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
