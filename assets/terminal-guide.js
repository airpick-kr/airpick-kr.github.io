/* =========================================================================
   에어픽(AirPick) · 인천·김포·김해 공항 편의시설 위치 가이드(TerminalFacilities)
   -------------------------------------------------------------------------
   · 순수 데이터·로직(TerminalFacilities)과 화면 연결(TerminalGuideUI)을 분리합니다.
     데이터와 검색·집계는 tests/terminal-guide.test.js 에서 검증합니다.
   · 대상 터미널: 인천 T1, 인천 T2, 김포 국내선, 김포 국제선, 김해(국제·국내)
   · 시설 분류: 샤워·수면/휴식, 수유실·유모차·키즈존, 약국·병원,
     유심·와이파이 수령처, 무료 와이파이·충전, 물품보관·외투보관
   · 기준일 2026-12-20. 출처: 인천국제공항공사 편의·공공시설 안내(airport.kr),
     한국공항공사 김포·김해공항 시설 안내(airport.co.kr), 운영사(짐캐리·한진택배·
     와이파이도시락) 안내. 운영시간·요금은 바뀔 수 있어 현장 재확인을 안내합니다.
   · 인천공항 공용 샤워실은 공식 분류가 '유료 샤워실'입니다(일반 15,000원·
     환승객 7,000원 / 30분). 무료인 곳은 냅존·퍼블릭 라운지·릴렉스존 같은 수면·
     휴식 공간이므로 데이터에서도 유료/무료를 구분해 표시합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';
  var STORAGE_KEY = 'airpick.terminalguide.v1';
  var VERSION = 1;

  var TERMINALS = [
    { id: 'ICN:T1', airport: 'ICN', label: '인천 T1', caption: '제1여객터미널' },
    { id: 'ICN:T2', airport: 'ICN', label: '인천 T2', caption: '제2여객터미널' },
    { id: 'GMP:DOM', airport: 'GMP', label: '김포 국내선', caption: '국내선 청사' },
    { id: 'GMP:INT', airport: 'GMP', label: '김포 국제선', caption: '국제선 청사' },
    { id: 'PUS', airport: 'PUS', label: '김해', caption: '국제선·국내선 청사' }
  ];

  var CATS = [
    { id: 'all', label: '전체' },
    { id: 'rest', label: '샤워·수면/휴식' },
    { id: 'family', label: '수유실·유모차·키즈존' },
    { id: 'medical', label: '약국·병원' },
    { id: 'sim', label: '유심·와이파이 수령' },
    { id: 'wifi', label: '무료 Wi-Fi·충전' },
    { id: 'storage', label: '물품보관·외투보관' }
  ];

  var ITEMS = [
    /* ================================================================ 인천 T1 */
    {
      id: 'icn-t1-nap', terminal: 'ICN:T1', cat: 'rest', zone: '면세구역',
      name: '냅존(수면실)·코지존', place: '4층 면세지역 동편 환승라운지',
      hours: '24시간', cost: '무료',
      tip: '예약 없이 이용하는 긴 의자형 수면 공간이고, 옆에 휴식 공간인 코지존이 있습니다. 자리는 현장 상황에 따라 달라집니다.'
    },
    {
      id: 'icn-t1-relax', terminal: 'ICN:T1', cat: 'rest', zone: '면세구역',
      name: '릴렉스존·리프레시존', place: '4층 면세지역 서편(릴렉스존)·동편(리프레시존) 환승라운지',
      hours: '24시간', cost: '무료',
      tip: '휴식 의자와 무료 휴대폰 충전(콘센트·USB)이 함께 있습니다.'
    },
    {
      id: 'icn-t1-shower-east', terminal: 'ICN:T1', cat: 'rest', zone: '면세구역',
      name: '유료 샤워실 (동편)', place: '4층 면세지역 25번 게이트 부근',
      hours: '05:00~23:00 (입장 22:30까지)', cost: '유료 · 일반 15,000원·환승객 7,000원 (30분)',
      tip: '공항 공식 시설 분류가 “유료 샤워실”입니다. 무료라는 예전 후기는 과거 기준이니 요금을 미리 확인하세요.'
    },
    {
      id: 'icn-t1-shower-west', terminal: 'ICN:T1', cat: 'rest', zone: '면세구역',
      name: '유료 샤워실 (서편)', place: '4층 면세지역 29번 게이트 부근',
      hours: '05:00~23:00 (입장 22:30까지)', cost: '유료 · 일반 15,000원·환승객 7,000원 (30분)',
      tip: '출국심사(보안검색)를 마친 뒤에만 갈 수 있습니다.'
    },
    {
      id: 'icn-t1-nursery', terminal: 'ICN:T1', cat: 'family', zone: '면세구역·일반구역',
      name: '유아휴게실(수유실)', place: '3층 면세지역 25·29·45번 게이트 부근, 4층 면세지역 25번 게이트 부근 / 3층 일반지역 D·K 체크인카운터 부근, 1층 B·E 입국장 부근',
      hours: '24시간', cost: '무료',
      tip: '수유실, 기저귀갈이대, 세면대, 젖병소독기, 정수기, 체중계가 있습니다. 임산부·유아 동반 여객이 대상입니다.'
    },
    {
      id: 'icn-t1-stroller', terminal: 'ICN:T1', cat: 'family', zone: '일반구역·면세구역',
      name: '무료 유모차 대여', place: '3층 일반지역 중앙(8번 출구 앞), 1층 B 입국장 앞 / 3층 면세지역 12·29번 게이트 부근',
      hours: '안내데스크 운영시간', cost: '무료',
      tip: '공항 안내데스크에서 무료로 빌려줍니다. 성수기에는 다 나가 있을 수 있으니 대여·반납 위치를 안내데스크에 확인하세요.'
    },
    {
      id: 'icn-t1-kids', terminal: 'ICN:T1', cat: 'family', zone: '면세구역',
      name: '어린이놀이시설(키즈존)', place: '3층 면세지역 9·11·14·41·45번 게이트 인근, 4층 동·서편 환승라운지',
      hours: '24시간', cost: '무료',
      tip: '8세 미만 어린이와 보호자가 대상입니다.'
    },
    {
      id: 'icn-t1-pharm-annyeong', terminal: 'ICN:T1', cat: 'medical', zone: '면세구역',
      name: '안녕약국 (면세지역)', place: '3층 면세지역 28번 게이트 부근',
      hours: '06:00~22:00', cost: '',
      tip: '출국심사를 지난 뒤에도 살 수 있는 T1 면세지역 약국입니다. 24시간은 아닙니다.'
    },
    {
      id: 'icn-t1-pharm-skywell', terminal: 'ICN:T1', cat: 'medical', zone: '일반구역',
      name: '스카이웰 약국', place: '3층 일반지역 H 체크인카운터 부근',
      hours: '06:00~22:00', cost: '',
      tip: '체크인 전에 상비약을 사기 좋습니다.'
    },
    {
      id: 'icn-t1-pharm-star', terminal: 'ICN:T1', cat: 'medical', zone: '일반구역',
      name: '더블유스토어 스타약국', place: '3층 일반지역 G 체크인카운터 부근',
      hours: '06:00~22:00', cost: '',
      tip: '체크인 전에 들르기 좋습니다.'
    },
    {
      id: 'icn-t1-pharm-shinsegae', terminal: 'ICN:T1', cat: 'medical', zone: '일반구역',
      name: '신세계약국', place: '지하 1층 동편',
      hours: '07:00~20:30', cost: '',
      tip: '공항의료센터(지하 1층 동편)와 같은 편에 있어 처방 조제가 편합니다.'
    },
    {
      id: 'icn-t1-clinic', terminal: 'ICN:T1', cat: 'medical', zone: '일반구역',
      name: '인하대병원 제1여객터미널 공항의료센터', place: '지하 1층 동편',
      hours: '08:00~20:00 (12:00~13:00, 17:30~18:00 휴진)', cost: '',
      tip: '24시간이 아닙니다. 응급이라고 판단되면 119에 전화하거나 공항 직원에게 알리세요.'
    },
    {
      id: 'icn-t1-sim-24', terminal: 'ICN:T1', cat: 'sim', zone: '일반구역',
      name: '로밍센터 24시간 (SKT·KT·LG U+)', place: '1층 서편 F 입국장 부근',
      hours: '24시간', cost: '',
      tip: '새벽·심야에도 유심·로밍을 받을 수 있는 T1의 24시간 창구입니다. 세 통신사가 함께 있습니다.'
    },
    {
      id: 'icn-t1-sim-3f', terminal: 'ICN:T1', cat: 'sim', zone: '일반구역',
      name: '로밍센터 3층 출국장 (SKT·KT·LG U+)', place: '3층 서편 4번 출국장 부근(SKT 06:00~22:00, KT 06:00~14:00), 3층 동편 3번 출국장 부근(KT·LG U+ 06:00~22:00)',
      hours: '06:00~22:00 (KT 서편 4번 출국장은 14:00까지)', cost: '',
      tip: 'KT 서편 4번 출국장 창구는 14:00에 닫습니다. 오후에는 동편 3번 출국장 쪽으로 가세요. 로밍센터 전화는 SKT 02-6343-9000, KT 02-2190-0901, LG U+ 02-3416-7010입니다.'
    },
    {
      id: 'icn-t1-sim-duty', terminal: 'ICN:T1', cat: 'sim', zone: '면세구역',
      name: 'SKT 로밍센터 (면세지역)', place: '3층 면세지역 중앙 27번 게이트 부근',
      hours: '07:00~21:00', cost: '',
      tip: '출국심사 후에는 SKT만 창구가 있습니다. 공항 센터의 유심 교체는 당일 출국자만 가능하니 여권과 탑승권을 챙기세요.'
    },
    {
      id: 'icn-t1-wifidosirak', terminal: 'ICN:T1', cat: 'sim', zone: '일반구역',
      name: '와이파이도시락 (포켓와이파이 수령)', place: '1층 서편 F 입국장 부근',
      hours: '06:00~22:00', cost: '',
      tip: '예약한 포켓와이파이를 찾고 귀국 후 반납하는 창구입니다.'
    },
    {
      id: 'icn-t1-wifi', terminal: 'ICN:T1', cat: 'wifi', zone: '전 구역',
      name: '무료 와이파이 (AirportWiFi)', place: '여객터미널·탑승동 전 지역',
      hours: '24시간', cost: '무료',
      tip: '회원가입 없이 신호 목록에서 AirportWiFi를 고르면 됩니다. 인증이 필요한 화면이 뜨면 안내에 따라 연결하세요.'
    },
    {
      id: 'icn-t1-charge', terminal: 'ICN:T1', cat: 'wifi', zone: '면세구역·일반구역',
      name: '무료 충전대 (110V·220V·USB)', place: '4층 면세지역 25·29번 게이트 부근(릴렉스존·냅존), 3층 체크인카운터·출국장, 1층 입국장',
      hours: '24시간', cost: '무료',
      tip: '케이블은 빌려주지 않으니 직접 챙기세요. 무선 충전 패드가 있는 좌석도 있습니다.'
    },
    {
      id: 'icn-t1-bag-west', terminal: 'ICN:T1', cat: 'storage', zone: '일반구역',
      name: '짐캐리 서편 (수하물 보관)', place: '3층 13번 게이트 안쪽(서편, N 체크인카운터 부근)',
      hours: '00:00~23:50 (공항 시설 안내는 24시간)', cost: '캐리어 24시간 5,000원(55cm 이하)~10,000원(71cm 이상)',
      tip: '새벽에 맡기거나 찾을 때는 서편 매장을 이용하세요. 출국심사 전 일반구역에 있습니다.'
    },
    {
      id: 'icn-t1-bag-east', terminal: 'ICN:T1', cat: 'storage', zone: '일반구역',
      name: '짐캐리 동편 (수하물 보관)', place: '3층 2번 게이트 안쪽(동편, B 체크인카운터 부근)',
      hours: '07:00~22:00 (공항 안내는 21:00까지 표기)', cost: '캐리어 24시간 5,000원(55cm 이하)~10,000원(71cm 이상)',
      tip: '3층 매장은 캐리어 가장 긴 변 기준의 24시간 요금입니다. 가방은 3,000원부터입니다.'
    },
    {
      id: 'icn-t1-bag-arex', terminal: 'ICN:T1', cat: 'storage', zone: '일반구역',
      name: '짐캐리 공항철도역점', place: '지하 1층 공항철도 일반열차 개찰구 오른편',
      hours: '07:00~22:00', cost: '기본 4시간 5,000원(55cm 이하)부터 · 1일 최대 10,000~20,000원',
      tip: '3층 매장과 달리 4시간 기준 뒤에 시간당 요금이 붙습니다. 4시간을 넘기면 3층 24시간 요금과 비교하세요.'
    },
    {
      id: 'icn-t1-coat', terminal: 'ICN:T1', cat: 'storage', zone: '일반구역',
      name: '외투보관 (짐캐리 T1)', place: '3층 2번·13번 게이트 안쪽 짐캐리',
      hours: '동편 07:00~22:00 · 서편 00:00~23:50', cost: '1벌 3,000원 / 4벌 10,000원 (24시간)',
      tip: '패딩·코트·자켓을 맡기는 외투보관입니다. 출국심사 전에 맡겨야 합니다.'
    },

    /* ================================================================ 인천 T2 */
    {
      id: 'icn-t2-nap-east', terminal: 'ICN:T2', cat: 'rest', zone: '면세구역',
      name: '냅존(수면실·동편)', place: '4층 면세지역 268번 게이트 부근',
      hours: '24시간', cost: '무료',
      tip: '예약 없이 무료로 이용합니다.'
    },
    {
      id: 'icn-t2-nap-west', terminal: 'ICN:T2', cat: 'rest', zone: '면세구역',
      name: '냅존(수면실·서편)', place: '4층 면세지역 231번 게이트 부근',
      hours: '24시간', cost: '무료',
      tip: '패밀리 좌석이 마련된 구역도 있습니다.'
    },
    {
      id: 'icn-t2-public', terminal: 'ICN:T2', cat: 'rest', zone: '면세구역',
      name: '퍼블릭 라운지', place: '4층 면세지역 268·231번 게이트 부근',
      hours: '24시간', cost: '무료',
      tip: '냅존 옆에 있는 무료 휴식 공간입니다.'
    },
    {
      id: 'icn-t2-shower-east', terminal: 'ICN:T2', cat: 'rest', zone: '면세구역',
      name: '유료 샤워실 (동편)', place: '4층 면세지역 268번 게이트 부근',
      hours: '05:00~23:00 (입장 22:30까지)', cost: '유료 · 일반 15,000원·환승객 7,000원 (30분)',
      tip: '공항 공식 분류는 “유료 샤워실”입니다.'
    },
    {
      id: 'icn-t2-shower-west', terminal: 'ICN:T2', cat: 'rest', zone: '면세구역',
      name: '유료 샤워실 (서편)', place: '4층 면세지역 231번 게이트 부근',
      hours: '05:00~23:00 (입장 22:30까지)', cost: '유료 · 일반 15,000원·환승객 7,000원 (30분)',
      tip: '출국심사 후에만 갈 수 있습니다.'
    },
    {
      id: 'icn-t2-nursery', terminal: 'ICN:T2', cat: 'family', zone: '면세구역·일반구역',
      name: '유아휴게실(수유실)', place: '3층 면세지역 221·243·256·278번 게이트 인근 / 3층 일반지역 1번 출국장 서편·2번 출국장 동편, 2층 패밀리라운지 / 1층 A·B 입국장',
      hours: '24시간', cost: '무료',
      tip: '수유실, 기저귀갈이대, 세면대, 젖병소독기, 정수기, 체중계가 있습니다.'
    },
    {
      id: 'icn-t2-stroller', terminal: 'ICN:T2', cat: 'family', zone: '일반구역·면세구역',
      name: '무료 유모차 대여', place: '3층 D 체크인카운터 인근, 1층 안내데스크 / 3층 면세지역 250번 게이트',
      hours: '안내데스크 운영시간', cost: '무료',
      tip: '공항 안내데스크에서 무료로 빌려줍니다. 반납 위치는 빌릴 때 확인하세요.'
    },
    {
      id: 'icn-t2-kids', terminal: 'ICN:T2', cat: 'family', zone: '면세구역',
      name: '어린이놀이시설(키즈존)', place: '3층 면세지역 232·243·256·266번 게이트 인근',
      hours: '24시간', cost: '무료',
      tip: '8세 미만 어린이와 보호자가 대상입니다.'
    },
    {
      id: 'icn-t2-pharm-prime', terminal: 'ICN:T2', cat: 'medical', zone: '면세구역',
      name: '프라임약국 (면세지역)', place: '3층 면세지역 251번 게이트 맞은편',
      hours: '06:30~22:00', cost: '',
      tip: '출국심사 후에 살 수 있는 T2 면세지역 약국입니다. 24시간은 아닙니다.'
    },
    {
      id: 'icn-t2-pharm-skypharm', terminal: 'ICN:T2', cat: 'medical', zone: '일반구역',
      name: '스카이팜 약국', place: '3층 출국장 중앙',
      hours: '05:30~21:30', cost: '',
      tip: '인천공항 약국 중 가장 일찍(05:30) 엽니다.'
    },
    {
      id: 'icn-t2-pharm-balance', terminal: 'ICN:T2', cat: 'medical', zone: '일반구역',
      name: '밸런스약국', place: '지하 1층 서편',
      hours: '07:00~21:00', cost: '',
      tip: '공항의료센터(지하 1층 서편)와 같은 편에 있어 처방 조제가 편합니다.'
    },
    {
      id: 'icn-t2-clinic', terminal: 'ICN:T2', cat: 'medical', zone: '일반구역',
      name: '인하대병원 제2여객터미널 공항의료센터', place: '지하 1층 서편',
      hours: '평일 08:30~19:00 · 주말·공휴일 08:30~15:00 (12:00~13:00 휴진)', cost: '',
      tip: '24시간이 아닙니다. 응급이라고 판단되면 119에 전화하거나 공항 직원에게 알리세요.'
    },
    {
      id: 'icn-t2-sim-3f', terminal: 'ICN:T2', cat: 'sim', zone: '일반구역',
      name: '로밍센터 3층 (SKT·KT·LG U+)', place: '3층 F-G 체크인카운터 사이',
      hours: '06:00~22:00', cost: '',
      tip: '세 통신사 창구가 나란히 있습니다.'
    },
    {
      id: 'icn-t2-sim-1f', terminal: 'ICN:T2', cat: 'sim', zone: '일반구역',
      name: '로밍센터 1층 24시간', place: '1층 4번 출입구 부근(KT·LG U+ 24시간), 1층 7번 출입구 부근(SKT 24시간, LG U+ 06:00~22:00)',
      hours: '24시간 (통신사별 상이)', cost: '',
      tip: '새벽·심야에는 1층 창구를 이용하세요. 통신사별로 24시간 운영 창구 위치가 다릅니다.'
    },
    {
      id: 'icn-t2-sim-duty', terminal: 'ICN:T2', cat: 'sim', zone: '면세구역',
      name: 'SKT 로밍센터 (면세지역)', place: '3층 면세지역 251번 게이트 부근',
      hours: '07:00~21:00', cost: '',
      tip: '출국심사 후에는 SKT만 창구가 있습니다. 공항 센터 유심 교체는 당일 출국자만 가능합니다.'
    },
    {
      id: 'icn-t2-wifidosirak', terminal: 'ICN:T2', cat: 'sim', zone: '일반구역',
      name: '와이파이도시락 (포켓와이파이 수령)', place: '1층 3번 출입구 부근',
      hours: '06:00~22:00', cost: '',
      tip: '예약한 포켓와이파이를 찾고 반납하는 창구입니다.'
    },
    {
      id: 'icn-t2-wifi', terminal: 'ICN:T2', cat: 'wifi', zone: '전 구역',
      name: '무료 와이파이 (AirportWiFi)', place: '제2여객터미널 전 지역',
      hours: '24시간', cost: '무료',
      tip: '회원가입 없이 신호 목록에서 AirportWiFi를 고르면 됩니다.'
    },
    {
      id: 'icn-t2-charge', terminal: 'ICN:T2', cat: 'wifi', zone: '면세구역·일반구역',
      name: '무료 충전대 (110V·220V·USB)', place: '4층 면세지역 268·231번 게이트 부근(냅존·퍼블릭 라운지), 3층 E 카운터 뒤 충전 코너',
      hours: '24시간', cost: '무료',
      tip: '케이블은 빌려주지 않으니 직접 챙기세요.'
    },
    {
      id: 'icn-t2-bag', terminal: 'ICN:T2', cat: 'storage', zone: '일반구역',
      name: '한진택배 수하물보관소', place: '3층 서편 1번 게이트 부근(택배·보관·포장존)',
      hours: '24시간', cost: '24시간 기준 5,000원부터 (무게·세 변의 합에 따라 5,000~20,000원)',
      tip: '요금은 무게와 가로·세로·높이 세 변의 합으로 정합니다. 짐을 맡기기 전에 032-743-5835로 확인하세요.'
    },
    {
      id: 'icn-t2-bag-1f', terminal: 'ICN:T2', cat: 'storage', zone: '일반구역',
      name: '한진택배 1층 창구', place: '1층 서편 끝 1번 게이트 부근',
      hours: '현장 확인', cost: '',
      tip: '택배·포장 접수 위주 창구입니다. 보관은 3층 보관소 이용 여부를 먼저 문의하세요(032-743-5834).'
    },

    /* ============================================================ 김포 국내선 */
    {
      id: 'gmp-dom-rest', terminal: 'GMP:DOM', cat: 'rest', zone: '전 구역',
      name: '전용 냅존·샤워실 없음', place: '국내선 청사 (공식 시설 안내에 냅존·샤워실 없음)',
      hours: '—', cost: '—',
      tip: '일반대합실 의자와 충전대로 휴식하는 수준입니다. 라운지는 항공사 자격이 필요한 대한항공·아시아나항공 라운지만 있습니다.'
    },
    {
      id: 'gmp-dom-nursery', terminal: 'GMP:DOM', cat: 'family', zone: '일반구역',
      name: '수유 및 임산부 휴게실', place: '1층 동편(롯데리아 옆), 1층 도착장, 3층 동편, 3층 14번 게이트 옆',
      hours: '현장 확인', cost: '무료',
      tip: '기저귀갈이대, 세면대, 정수기, 소파가 있습니다.'
    },
    {
      id: 'gmp-dom-stroller', terminal: 'GMP:DOM', cat: 'family', zone: '일반구역',
      name: '유모차 대여', place: '1층 안내데스크, 2층 안내데스크',
      hours: '안내데스크 운영시간', cost: '무료',
      tip: '신분증을 맡기고 빌립니다. 이용 전 안내데스크에 대여 가능 여부를 확인하세요.'
    },
    {
      id: 'gmp-dom-kids', terminal: 'GMP:DOM', cat: 'family', zone: '일반구역',
      name: '맘편한놀이터 (국내선 어린이놀이터)', place: '국내선 3층 일반대합실 (보안검색 전)',
      hours: '06:00~21:00', cost: '무료',
      tip: '탑승권이 없어도 이용할 수 있고, 음식 반입은 안 됩니다. 보안검색 전이니 시간을 넉넉히 남기세요.'
    },
    {
      id: 'gmp-dom-pharm', terminal: 'GMP:DOM', cat: 'medical', zone: '일반구역',
      name: '웰케어 국내선 약국', place: '국내선 3층 일반구역',
      hours: '07:00~21:00', cost: '',
      tip: '보안검색 전 일반구역에 있습니다. 문의 02-2663-3898.'
    },
    {
      id: 'gmp-dom-sim', terminal: 'GMP:DOM', cat: 'sim', zone: '일반구역',
      name: '유심·로밍 — 국내선 청사에는 창구 없음', place: '국제선 청사 1층 1·2번 게이트 옆(SKT)·1층(KT·LG U+)',
      hours: '06:30~23:00', cost: '',
      tip: '국내선 청사에는 로밍센터가 없고 국제선 청사 1층에 있습니다. 같은 층의 와이파이도시락(06:00~21:00)도 국제선에 있습니다.'
    },
    {
      id: 'gmp-dom-wifi', terminal: 'GMP:DOM', cat: 'wifi', zone: '전 구역',
      name: '무료 와이파이', place: '국내선 청사 대합실',
      hours: '24시간', cost: '무료',
      tip: '신호 목록에서 공항 무료 와이파이를 골라 연결합니다.'
    },
    {
      id: 'gmp-dom-charge', terminal: 'GMP:DOM', cat: 'wifi', zone: '일반구역',
      name: '무료 충전소', place: '국내선 1층·2층·3층 대합실',
      hours: '운영시간 표기 없음', cost: '무료',
      tip: '충전대 위치는 한국공항공사 안내 기준입니다.'
    },
    {
      id: 'gmp-dom-bag', terminal: 'GMP:DOM', cat: 'storage', zone: '일반구역',
      name: '짐캐리 (김포 국내선)', place: '국내선 1층 2번 게이트 안쪽(우체국 맞은편)',
      hours: '05:00~21:00', cost: '캐리어 기본 4시간 5,000원(55cm 이하)~10,000원(71cm 이상) · 1일 최대 10,000~20,000원',
      tip: '기본 요금이 4시간 기준이고 이후 시간당 요금이 붙습니다. 김포공항에는 24시간 보관소가 없습니다.'
    },
    {
      id: 'gmp-dom-coat', terminal: 'GMP:DOM', cat: 'storage', zone: '일반구역',
      name: '외투보관 (짐캐리 김포)', place: '국내선 1층 2번 게이트 안쪽 짐캐리',
      hours: '05:00~21:00', cost: '1벌 3,000원 / 4벌 10,000원 (일 최대)',
      tip: '국제선 청사에도 수하물토탈서비스(보관·포장·택배)가 1층에 있습니다.'
    },

    /* ============================================================ 김포 국제선 */
    {
      id: 'gmp-int-rest', terminal: 'GMP:INT', cat: 'rest', zone: '전 구역',
      name: '전용 냅존·샤워실 없음', place: '국제선 청사 (공식 시설 안내에 냅존·샤워실 없음)',
      hours: '—', cost: '—',
      tip: '국제선 청사도 전용 냅존·샤워실은 공식 시설 목록에 없습니다. 출국심사 후 라운지(스카이허브·대한항공·아시아나)를 이용하거나 일반대합실 의자·충전대를 쓰게 됩니다.'
    },
    {
      id: 'gmp-int-nursery', terminal: 'GMP:INT', cat: 'family', zone: '면세구역·일반구역',
      name: '유아휴게실(수유실)', place: '국제선 3층 35·38번 탑승구 인근(출국심사 후), 4층(출국심사 전)',
      hours: '현장 확인', cost: '무료',
      tip: '기저귀갈이대·세면대·정수기·소파가 있습니다.'
    },
    {
      id: 'gmp-int-stroller', terminal: 'GMP:INT', cat: 'family', zone: '일반구역',
      name: '유모차 대여', place: '국제선 1층·2층 안내데스크',
      hours: '안내데스크 운영시간', cost: '무료',
      tip: '신분증을 맡기고 빌립니다. 대여 가능 여부는 안내데스크에서 확인하세요.'
    },
    {
      id: 'gmp-int-kids', terminal: 'GMP:INT', cat: 'family', zone: '면세구역',
      name: '어린이놀이터 (국제선)', place: '국제선 3층 (출국심사 후)',
      hours: '항공기 운항 시간대', cost: '무료',
      tip: '보호자 동반으로 이용하고 음식물 반입은 안 됩니다.'
    },
    {
      id: 'gmp-int-pharm', terminal: 'GMP:INT', cat: 'medical', zone: '일반구역',
      name: '국제공항약국', place: '국제선 3층 출국장 옆 (일반지역)',
      hours: '06:30~19:00 (자료에 따라 07:00~21:00 표기)', cost: '',
      tip: '운영시간이 자료마다 달라 이른 아침·저녁에는 전화로 확인하세요. 김포 국제선은 출국심사 후 약국이 없습니다.'
    },
    {
      id: 'gmp-int-sim', terminal: 'GMP:INT', cat: 'sim', zone: '일반구역',
      name: '로밍센터 (SKT·KT·LG U+)', place: '국제선 1층 1·2번 게이트 옆(SKT), 1층(KT·LG U+)',
      hours: '06:30~23:00', cost: '',
      tip: '공항 시설 안내에 일부 카운터 유심 업무 중단 표시가 있어 방문 전 통신사에 확인하는 편이 안전합니다.'
    },
    {
      id: 'gmp-int-wifidosirak', terminal: 'GMP:INT', cat: 'sim', zone: '일반구역',
      name: '와이파이도시락 (포켓와이파이 수령)', place: '국제선 1층',
      hours: '06:00~21:00', cost: '',
      tip: '예약한 기기를 찾고 반납하는 창구입니다.'
    },
    {
      id: 'gmp-int-wifi', terminal: 'GMP:INT', cat: 'wifi', zone: '전 구역',
      name: '무료 와이파이', place: '국제선 청사 대합실',
      hours: '24시간', cost: '무료',
      tip: '신호 목록에서 공항 무료 와이파이를 골라 연결합니다.'
    },
    {
      id: 'gmp-int-charge', terminal: 'GMP:INT', cat: 'wifi', zone: '면세구역·일반구역',
      name: '무료 충전소', place: '국제선 3층 34~35번 게이트 사이, 1층 입국장 인근',
      hours: '운영시간 표기 없음', cost: '무료',
      tip: '국제선은 4층에 콘센트가 많은 편입니다.'
    },
    {
      id: 'gmp-int-bag', terminal: 'GMP:INT', cat: 'storage', zone: '일반구역',
      name: '수하물토탈서비스 (보관·포장·택배)', place: '국제선 1층 일반지역 (1번 게이트 인근)',
      hours: '07:00~19:00', cost: '현장 확인',
      tip: '24시간 보관소는 없습니다. 공항 시설 안내에 요금이 없어 맡기기 전에 현장에서 확인하세요.'
    },

    /* ================================================================== 김해 */
    {
      id: 'pus-rest', terminal: 'PUS', cat: 'rest', zone: '전 구역',
      name: '전용 냅존·샤워실 없음', place: '김해 국제선·국내선 청사 (공식 시설 안내에 냅존·샤워실 없음)',
      hours: '—', cost: '—',
      tip: '출국심사 후에는 라운지(스카이허브·N 스카이허브·에어부산)를 이용하게 됩니다. 국제선 청사와 국내선 청사는 연결통로가 없어 무료 순환버스(05:00~22:48, 12분 간격)로 이동합니다.'
    },
    {
      id: 'pus-nursery', terminal: 'PUS', cat: 'family', zone: '면세구역·일반구역',
      name: '유아휴게실(수유실)', place: '국제선 3층 KT 로밍센터 근처(보안검색 전), 2층 4번 탑승구 근처(보안검색 후)',
      hours: '현장 확인', cost: '무료',
      tip: '세면대와 앉아 쉴 공간이 있습니다. 국내선은 2층 1번 게이트·36번 탑승구 근처에도 있습니다.'
    },
    {
      id: 'pus-stroller', terminal: 'PUS', cat: 'family', zone: '일반구역',
      name: '유모차 대여', place: '국제선 1층 2번 게이트 옆 안내데스크',
      hours: '안내데스크 운영시간', cost: '무료',
      tip: '신분증을 맡기고 빌리며 일반대합실에서만 쓸 수 있습니다(보안검색 후 사용 불가). 최대 3시간, 하루 전 예약 가능합니다.'
    },
    {
      id: 'pus-kids', terminal: 'PUS', cat: 'family', zone: '면세구역',
      name: '어린이 놀이터 (김해 국제선)', place: '국제선 3층 출국심사 후 (격리구역)',
      hours: '06:00~23:00', cost: '무료',
      tip: '놀이터 안에 무료 휴대폰 충전 시설이 있습니다.'
    },
    {
      id: 'pus-pharm', terminal: 'PUS', cat: 'medical', zone: '일반구역',
      name: '누가 약국 (김해 국제선)', place: '국제선 2층 (보안검색 전)',
      hours: '05:30~20:30', cost: '',
      tip: '출국심사 후에는 약국이 없으니 수속 전에 들르세요. 문의 051-973-7022.'
    },
    {
      id: 'pus-clinic', terminal: 'PUS', cat: 'medical', zone: '일반구역',
      name: '김해국제공항의원', place: '국내선 1층 서편',
      hours: '09:00~18:00', cost: '',
      tip: '국제선 청사에는 별도 진료 시설이 확인되지 않습니다. 응급은 119. 문의 051-974-2888.'
    },
    {
      id: 'pus-sim-1f', terminal: 'PUS', cat: 'sim', zone: '일반구역',
      name: '로밍센터 (SKT·KT·LG U+)', place: '국제선 1층 3번 게이트 부근',
      hours: '06:00~22:00', cost: '',
      tip: '3층에도 KT·LG U+ 로밍 카운터(06:00~21:30)가 있습니다. 일부 카운터는 유심 업무 중단 표시가 있어 방문 전 확인하세요.'
    },
    {
      id: 'pus-wifidosirak', terminal: 'PUS', cat: 'sim', zone: '일반구역',
      name: '와이파이도시락 (포켓와이파이 수령)', place: '국제선 1층 3번 게이트 부근',
      hours: '06:00~22:00', cost: '',
      tip: '예약한 기기를 찾고 반납하는 창구입니다.'
    },
    {
      id: 'pus-wifi', terminal: 'PUS', cat: 'wifi', zone: '전 구역',
      name: '무료 와이파이 (Public WiFi FREE)', place: '국제선·국내선 대합실 전체',
      hours: '24시간', cost: '무료',
      tip: '신호 목록에서 Public WiFi FREE를 고르면 됩니다.'
    },
    {
      id: 'pus-charge', terminal: 'PUS', cat: 'wifi', zone: '면세구역·일반구역',
      name: '무료 충전소', place: '국제선 2층 출국장 안 3·8·10번 탑승구 인근, 9번 탑승구 인근 노트북 충전석, 1층 중앙 관광안내카운터 부근',
      hours: '운영시간 표기 없음', cost: '무료',
      tip: '케이블·어댑터는 직접 챙기는 편이 안전합니다.'
    },
    {
      id: 'pus-bag', terminal: 'PUS', cat: 'storage', zone: '일반구역',
      name: '짐캐리 (김해 국제선)', place: '국제선 3층',
      hours: '06:00~21:00 (현장 안내에 따라 21:30까지)', cost: '현장 확인',
      tip: '국내선 청사 2층에도 짐캐리 매장(06:00~20:00)이 있습니다. 보관 요금은 현장에서 확인하세요.'
    }
  ];

  /* ------------------------------------------------------------ 조회 도우미 */
  function terminalById(id) {
    for (var i = 0; i < TERMINALS.length; i++) if (TERMINALS[i].id === id) return TERMINALS[i];
    return null;
  }

  function catById(id) {
    for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i];
    return null;
  }

  function catLabel(id) {
    var c = catById(id);
    return c ? c.label : id;
  }

  function itemById(id) {
    for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) return ITEMS[i];
    return null;
  }

  function normalize(text) {
    return String(text == null ? '' : text).toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function haystack(item) {
    var t = terminalById(item.terminal);
    return normalize([
      item.name, item.place, item.zone, item.hours, item.cost, item.tip,
      catLabel(item.cat), t ? t.label : '', t ? t.caption : ''
    ].join(' '));
  }

  function search(options) {
    var opts = options || {};
    var terminal = opts.terminal || 'all';
    var cat = opts.cat || 'all';
    var tokens = normalize(opts.query).split(' ').filter(function (token) { return !!token; });
    var out = [];
    for (var i = 0; i < ITEMS.length; i++) {
      var item = ITEMS[i];
      if (terminal !== 'all' && item.terminal !== terminal) continue;
      if (cat !== 'all' && item.cat !== cat) continue;
      if (tokens.length) {
        var hay = haystack(item);
        var matched = true;
        for (var k = 0; k < tokens.length; k++) {
          if (hay.indexOf(tokens[k]) === -1) { matched = false; break; }
        }
        if (!matched) continue;
      }
      out.push(item);
    }
    return out;
  }

  function countForTerminal(terminal, cat) {
    if (!terminal || terminal === 'all') {
      if (!cat || cat === 'all') return ITEMS.length;
      var total = 0;
      for (var a = 0; a < ITEMS.length; a++) if (ITEMS[a].cat === cat) total++;
      return total;
    }
    var n = 0;
    var c = cat || 'all';
    for (var i = 0; i < ITEMS.length; i++) {
      if (ITEMS[i].terminal !== terminal) continue;
      if (c !== 'all' && ITEMS[i].cat !== c) continue;
      n++;
    }
    return n;
  }

  function countForCat(cat, terminal) {
    if (!cat || cat === 'all') return countForTerminal(terminal || 'all');
    var n = 0;
    for (var i = 0; i < ITEMS.length; i++) {
      if (ITEMS[i].cat !== cat) continue;
      if (terminal && terminal !== 'all' && ITEMS[i].terminal !== terminal) continue;
      n++;
    }
    return n;
  }

  function countForAirport(airport) {
    var n = 0;
    for (var i = 0; i < ITEMS.length; i++) {
      var t = terminalById(ITEMS[i].terminal);
      if (t && t.airport === airport) n++;
    }
    return n;
  }

  function summaryText(options) {
    var opts = options || {};
    var terminal = opts.terminal && terminalById(opts.terminal) ? opts.terminal : 'ICN:T1';
    var cat = opts.cat && catById(opts.cat) ? opts.cat : 'all';
    var query = opts.query ? String(opts.query) : '';
    var t = terminalById(terminal);
    var found = search({ terminal: terminal, cat: cat, query: query });
    var lines = [];
    lines.push('[에어픽 공항 편의시설] ' + (t ? t.label : terminal) + ' · ' + (cat === 'all' ? '전체 시설' : catLabel(cat)) +
      (query ? ' · 검색어 “' + query + '”' : '') + ' ' + found.length + '곳');
    for (var i = 0; i < found.length && i < 10; i++) {
      var it = found[i];
      lines.push('· ' + it.name + ' (' + it.zone + ') — ' + it.place + ' · ' + it.hours + (it.cost ? ' · ' + it.cost : ''));
    }
    if (found.length > 10) lines.push('  외 ' + (found.length - 10) + '곳');
    if (!found.length) lines.push('조건에 맞는 시설이 없습니다. ‘전체’를 누르거나 짧게 다시 검색해 보세요.');
    lines.push('기준일 ' + UPDATED + ' · airpick-kr.github.io/travel.html#terminal-guide');
    return lines.join('\n');
  }

  function loadState() {
    var empty = { terminal: 'ICN:T1', cat: 'all', query: '' };
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return empty;
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return empty;
      var data = JSON.parse(raw);
      return {
        terminal: terminalById(data.terminal) ? data.terminal : empty.terminal,
        cat: catById(data.cat) ? data.cat : 'all',
        query: typeof data.query === 'string' ? data.query : ''
      };
    } catch (err) { return empty; }
  }

  function saveState(state) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          terminal: state.terminal || 'ICN:T1',
          cat: state.cat || 'all',
          query: state.query || ''
        }));
      }
    } catch (err) { /* 무시 */ }
  }

  var api = {
    UPDATED: UPDATED,
    STORAGE_KEY: STORAGE_KEY,
    VERSION: VERSION,
    TERMINALS: TERMINALS,
    CATS: CATS,
    ITEMS: ITEMS,
    terminalById: terminalById,
    catById: catById,
    catLabel: catLabel,
    itemById: itemById,
    normalize: normalize,
    haystack: haystack,
    search: search,
    countForTerminal: countForTerminal,
    countForCat: countForCat,
    countForAirport: countForAirport,
    summaryText: summaryText,
    loadState: loadState,
    saveState: saveState
  };
  g.TerminalFacilities = api;

  /* ================================================================ 화면 연결 */
  var state = { terminal: 'ICN:T1', cat: 'all', query: '' };

  function el(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function renderTerminals() {
    var box = el('tg-terminals');
    if (!box) return;
    box.innerHTML = TERMINALS.map(function (t) {
      var on = state.terminal === t.id;
      return '<button type="button" class="chip chip--filter tg__chip' + (on ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-tg-terminal="' + esc(t.id) + '"' +
        ' title="' + esc(t.caption) + '">' + esc(t.label) +
        '<span class="chip__n">' + countForTerminal(t.id) + '</span></button>';
    }).join('');
  }

  function renderCats() {
    var box = el('tg-cats');
    if (!box) return;
    box.innerHTML = CATS.map(function (c) {
      var on = state.cat === c.id;
      var n = c.id === 'all' ? countForTerminal(state.terminal) : countForCat(c.id, state.terminal);
      return '<button type="button" class="chip chip--filter tg__chip' + (on ? ' is-active' : '') + '"' +
        ' role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-tg-cat="' + esc(c.id) + '">' +
        esc(c.label) + '<span class="chip__n">' + n + '</span></button>';
    }).join('');
  }

  function costBadge(cost) {
    if (!cost) return '';
    var cls = cost.indexOf('유료') === 0 ? 'need' : (cost.indexOf('무료') === 0 ? 'ok' : 'caution');
    var label = cost.indexOf('유료') === 0 ? '유료' : (cost.indexOf('무료') === 0 ? '무료' : cost);
    return '<span class="tg__badge tg__badge--' + cls + '">' + esc(label) + '</span>';
  }

  function cardHtml(item) {
    var t = terminalById(item.terminal);
    var c = catById(item.cat);
    return '' +
      '<article class="tg__card" data-tg-id="' + esc(item.id) + '" aria-labelledby="tg-h-' + esc(item.id) + '">' +
        '<header class="tg__head">' +
          '<div class="tg__heading">' +
            '<h3 class="tg__title" id="tg-h-' + esc(item.id) + '">' + esc(item.name) + '</h3>' +
            '<p class="tg__meta">' + esc(t ? t.label : item.terminal) + ' · ' + esc(c ? c.label : item.cat) + '</p>' +
          '</div>' +
          '<div class="tg__badges">' +
            '<span class="tg__badge tg__badge--zone">' + esc(item.zone) + '</span>' +
            costBadge(item.cost) +
          '</div>' +
        '</header>' +
        '<dl class="tg__facts">' +
          '<div class="tg__row"><dt>위치</dt><dd>' + esc(item.place) + '</dd></div>' +
          '<div class="tg__row"><dt>운영시간</dt><dd>' + esc(item.hours) + '</dd></div>' +
          (item.cost ? '<div class="tg__row"><dt>이용료</dt><dd>' + esc(item.cost) + '</dd></div>' : '') +
        '</dl>' +
        (item.tip ? '<p class="tg__tip"><strong>팁</strong> ' + esc(item.tip) + '</p>' : '') +
      '</article>';
  }

  function renderList() {
    var list = el('tg-list');
    if (!list) return [];
    var found = search({ terminal: state.terminal, cat: state.cat, query: state.query });
    list.innerHTML = found.map(cardHtml).join('');
    var t = terminalById(state.terminal);
    var count = el('tg-count');
    if (count) {
      var base = (t ? t.label : '') + ' · ' + (state.cat === 'all' ? '전체 시설' : catLabel(state.cat));
      count.textContent = (state.query ? '“' + state.query + '” 검색 ' : '') + base + ' ' + found.length + '곳 · 기준일 ' + UPDATED;
    }
    var empty = el('tg-empty');
    if (empty) empty.hidden = found.length > 0;
    return found;
  }

  function currentSummaryText() {
    return summaryText({ terminal: state.terminal, cat: state.cat, query: state.query });
  }

  function setCopyStatus(message) {
    var box = el('tg-copy-status');
    if (box) box.textContent = message || '';
  }

  function copySummary() {
    var text = currentSummaryText();
    function done(ok) {
      setCopyStatus(ok ? '시설 목록을 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 화면의 시설을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.copyText) { g.AirPickShare.copyText(text, done); return; }
    if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else {
      done(false);
    }
  }

  function shareSummary() {
    var text = currentSummaryText();
    function done(result) {
      setCopyStatus(result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '공유 기능이 없는 브라우저라 시설 목록을 복사했습니다. 카톡·메모에 붙여넣어 보세요.'
        : '복사가 막혔습니다. 화면의 시설을 길게 눌러 직접 복사하세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 공항 편의시설 위치', text: text }, done);
    } else if (g.AirPickShare && g.AirPickShare.copyText) {
      g.AirPickShare.copyText(text, function (ok) { done(ok ? 'copied' : 'failed'); });
    } else if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done('copied'); }, function () { done('failed'); });
    } else {
      done('failed');
    }
  }

  function syncClear() {
    var input = el('tg-search');
    var clear = el('tg-clear');
    if (clear) clear.hidden = !(input && input.value);
  }

  function init() {
    var saved = loadState();
    state.terminal = saved.terminal;
    state.cat = saved.cat;
    state.query = saved.query;

    var input = el('tg-search');
    if (input && state.query) input.value = state.query;

    renderTerminals();
    renderCats();
    renderList();
    syncClear();

    var terminals = el('tg-terminals');
    if (terminals) {
      terminals.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-tg-terminal]') : null;
        if (!btn) return;
        state.terminal = btn.getAttribute('data-tg-terminal');
        saveState(state);
        renderTerminals();
        renderCats();
        renderList();
      });
    }

    var cats = el('tg-cats');
    if (cats) {
      cats.addEventListener('click', function (event) {
        var btn = event.target && event.target.closest ? event.target.closest('[data-tg-cat]') : null;
        if (!btn) return;
        state.cat = btn.getAttribute('data-tg-cat');
        saveState(state);
        renderCats();
        renderList();
      });
    }

    var form = el('tg-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); });

    if (input) {
      input.addEventListener('input', function () {
        state.query = input.value;
        saveState(state);
        renderList();
        syncClear();
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          input.value = '';
          state.query = '';
          saveState(state);
          renderList();
          syncClear();
        }
      });
    }

    var clear = el('tg-clear');
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) { input.value = ''; input.focus(); }
        state.query = '';
        saveState(state);
        renderList();
        syncClear();
      });
    }

    var copyBtn = el('tg-copy');
    if (copyBtn) copyBtn.addEventListener('click', copySummary);
    var shareBtn = el('tg-share');
    if (shareBtn) shareBtn.addEventListener('click', shareSummary);
  }

  api.copySummary = copySummary;
  api.shareSummary = shareSummary;
  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
