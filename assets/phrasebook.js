/* =========================================================================
   에어픽(AirPick) · 5개국어 여행 필수 회화 & 음성 재생
   -------------------------------------------------------------------------
   · 순수 데이터·검색 로직(Phrasebook)과 화면 연결(PhrasebookUI)을 나눠 둡니다.
     데이터와 검색은 tests/phrasebook.test.js 에서 검증합니다.
   · 언어: 영어(en-US) · 일본어(ja-JP) · 중국어(zh-CN, 보통화·간체) ·
           베트남어(vi-VN) · 태국어(th-TH)
   · 상황: 입국·공항 / 식당·주문 / 쇼핑·결제 / 교통·택시 / 응급·병원·분실
   · 한글 발음은 초보자가 바로 읽을 수 있도록 적은 근사 표기입니다.
     성조(베트남어·태국어·중국어)와 장단음은 글자로 완전히 옮길 수 없어
     들려주기(Web Speech API, speechSynthesis)로 원어를 함께 듣도록 안내합니다.
   · 기준일 2026-12-20.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';
  var LANG_KEY = 'airpick.phrasebook.lang.v1';
  var SIT_KEY = 'airpick.phrasebook.sit.v1';

  var LANGUAGES = [
    {
      id: 'en', label: '영어', native: 'English', speech: 'en-US', htmlLang: 'en',
      note: '한글 발음은 미국식 영어를 기준으로 적은 근사치입니다. 영어 음성은 웬만한 기기에 기본으로 들어 있어 바로 들을 수 있습니다.'
    },
    {
      id: 'ja', label: '일본어', native: '日本語', speech: 'ja-JP', htmlLang: 'ja',
      note: '일본어 조사 は·へ·を는 각각 ‘와·에·오’로 읽고, 장음(おう·う)은 길게 발음합니다. 화면의 문장은 정중한 です·ます체입니다.'
    },
    {
      id: 'zh', label: '중국어', native: '中文 (普通话)', speech: 'zh-CN', htmlLang: 'zh-CN',
      note: '중국어는 보통화(간체) 기준입니다. 한글 발음으로는 성조(4성)를 살리기 어려우니 들려주기를 함께 써 보세요. 대만·홍콩에서는 번체 문자를 주로 씁니다.'
    },
    {
      id: 'vi', label: '베트남어', native: 'Tiếng Việt', speech: 'vi-VN', htmlLang: 'vi',
      note: '베트남어는 성조 6성으로 뜻이 갈립니다. 한글 발음은 근사치이므로, 중요한 말은 들려주기로 원어를 확인하거나 화면을 보여 주세요.'
    },
    {
      id: 'th', label: '태국어', native: 'ภาษาไทย', speech: 'th-TH', htmlLang: 'th',
      note: '태국어 문장 끝의 ครับ(크랍)은 남성, ค่ะ(카)는 여성이 붙입니다. 화면에는 ‘크랍/카’로 적어 두었으니 자기 성별에 맞는 쪽만 말하면 됩니다.'
    }
  ];

  var SITUATIONS = [
    { id: 'all', label: '전체' },
    { id: 'airport', label: '입국·공항' },
    { id: 'food', label: '식당·주문' },
    { id: 'shop', label: '쇼핑·결제' },
    { id: 'transit', label: '교통·택시' },
    { id: 'emergency', label: '응급·병원·분실' }
  ];

  /* 각 문장: ko(한국어 뜻), en·ja·zh·vi·th — 원어(text) + 한글 발음(pron) */
  var PHRASES = [
    /* ---------------------------------------------- 입국·공항 */
    {
      id: 'airport-passport', situation: 'airport', ko: '여권 여기 있습니다.',
      en: { text: 'Here is my passport.', pron: '히어 이즈 마이 패스포트' },
      ja: { text: 'パスポートはこちらです。', pron: '파스포오토와 코치라데스' },
      zh: { text: '这是我的护照。', pron: '쩌스 워더 후자오' },
      vi: { text: 'Đây là hộ chiếu của tôi.', pron: '더이 라 호 찌에우 꾸어 토이' },
      th: { text: 'นี่คือพาสปอร์ตของฉันครับ/ค่ะ', pron: '니커 파스뽀 콩짠 크랍/카' }
    },
    {
      id: 'airport-toilet', situation: 'airport', ko: '화장실이 어디예요?',
      en: { text: 'Where is the restroom?', pron: '웨어 이즈 더 레스트룸' },
      ja: { text: 'トイレはどこですか。', pron: '토이레와 도코데스카' },
      zh: { text: '洗手间在哪儿？', pron: '시서우찌엔 짜이 나르' },
      vi: { text: 'Nhà vệ sinh ở đâu?', pron: '냐 베신 어 더우' },
      th: { text: 'ห้องน้ำอยู่ที่ไหนครับ/ค่ะ', pron: '홍남 유 티나이 크랍/카' }
    },
    {
      id: 'airport-sightseeing', situation: 'airport', ko: '관광하러 왔습니다.',
      en: { text: "I'm here for sightseeing.", pron: '아임 히어 포 사이트시잉' },
      ja: { text: '観光で来ました。', pron: '칸코오데 키마시타' },
      zh: { text: '我是来旅游的。', pron: '워스 라이 뤼유더' },
      vi: { text: 'Tôi đến đây du lịch.', pron: '토이 덴 더이 주릭' },
      th: { text: 'มาท่องเที่ยวครับ/ค่ะ', pron: '마 텅티아우 크랍/카' }
    },
    {
      id: 'airport-baggage', situation: 'airport', ko: '짐 찾는 곳이 어디예요?',
      en: { text: 'Where is baggage claim?', pron: '웨어 이즈 배기지 클레임' },
      ja: { text: '手荷物受け取りはどこですか。', pron: '테니모츠 우케토리와 도코데스카' },
      zh: { text: '行李提取处在哪儿？', pron: '싱리 티취츄 짜이 나르' },
      vi: { text: 'Nơi nhận hành lý ở đâu?', pron: '너이 냔 하인리 어 더우' },
      th: { text: 'จุดรับกระเป๋าอยู่ที่ไหนครับ/ค่ะ', pron: '쭛 랍 끄라빠오 유 티나이 크랍/카' }
    },
    {
      id: 'airport-exchange', situation: 'airport', ko: '환전소가 어디에 있나요?',
      en: { text: 'Where is the currency exchange?', pron: '웨어 이즈 더 커런시 익스체인지' },
      ja: { text: '両替所はどこですか。', pron: '료오가에죠와 도코데스카' },
      zh: { text: '换钱的地方在哪儿？', pron: '환치엔더 디팡 짜이 나르' },
      vi: { text: 'Chỗ đổi tiền ở đâu?', pron: '쪼 도이 띠엔 어 더우' },
      th: { text: 'ที่แลกเงินอยู่ที่ไหนครับ/ค่ะ', pron: '티 랙응언 유 티나이 크랍/카' }
    },
    {
      id: 'airport-taxi', situation: 'airport', ko: '택시 타는 곳이 어디예요?',
      en: { text: 'Where is the taxi stand?', pron: '웨어 이즈 더 택시 스탠드' },
      ja: { text: 'タクシー乗り場はどこですか。', pron: '타쿠시 노리바와 도코데스카' },
      zh: { text: '出租车站在哪儿？', pron: '추쭈처짠 짜이 나르' },
      vi: { text: 'Bến taxi ở đâu?', pron: '벤 택시 어 더우' },
      th: { text: 'จุดขึ้นแท็กซี่อยู่ที่ไหนครับ/ค่ะ', pron: '쭛 큰 택시 유 티나이 크랍/카' }
    },
    {
      id: 'airport-wifi', situation: 'airport', ko: '여기 와이파이가 되나요?',
      en: { text: 'Is there Wi-Fi here?', pron: '이즈 데어 와이파이 히어' },
      ja: { text: 'ここにWi-Fiはありますか。', pron: '코코니 와이파이와 아리마스카' },
      zh: { text: '这里有Wi-Fi吗？', pron: '쩌리 요우 와이파이 마' },
      vi: { text: 'Ở đây có Wi-Fi không?', pron: '어 더이 꺼 와이파이 컴' },
      th: { text: 'ที่นี่มีไวไฟไหมครับ/ค่ะ', pron: '티니 미 와이파이 마이 크랍/카' }
    },

    /* ---------------------------------------------- 식당·주문 */
    {
      id: 'food-table', situation: 'food', ko: '두 명인데 자리 있나요?',
      en: { text: 'Do you have a table for two?', pron: '두 유 해브 어 테이블 포 투' },
      ja: { text: '二人ですが、席はありますか。', pron: '후타리데스가 세키와 아리마스카' },
      zh: { text: '两个人，有座位吗？', pron: '량꺼런, 요우 쭈어웨이 마' },
      vi: { text: 'Hai người, có bàn không?', pron: '하이 응어이, 꺼 반 컴' },
      th: { text: 'สองคน มีโต๊ะไหมครับ/ค่ะ', pron: '썽콘 미 또 마이 크랍/카' }
    },
    {
      id: 'food-recommend', situation: 'food', ko: '추천 메뉴가 뭐예요?',
      en: { text: 'What do you recommend?', pron: '왓 두 유 레커멘드' },
      ja: { text: 'おすすめは何ですか。', pron: '오스스메와 난데스카' },
      zh: { text: '有什么推荐的？', pron: '요우 션머 투이치엔더' },
      vi: { text: 'Bạn gợi ý món gì?', pron: '반 거이이 몬 지' },
      th: { text: 'แนะนำเมนูอะไรครับ/ค่ะ', pron: '내남 메누 아라이 크랍/카' }
    },
    {
      id: 'food-notspicy', situation: 'food', ko: '안 맵게 해 주세요.',
      en: { text: 'Not spicy, please.', pron: '낫 스파이시, 플리즈' },
      ja: { text: '辛くしないでください。', pron: '카라쿠 시나이데 쿠다사이' },
      zh: { text: '请不要放辣。', pron: '칭 버야오 팡 라' },
      vi: { text: 'Đừng cho cay nhé.', pron: '등 쩌 까이 녜' },
      th: { text: 'ไม่ใส่เผ็ดครับ/ค่ะ', pron: '마이 사이 펫 크랍/카' }
    },
    {
      id: 'food-check', situation: 'food', ko: '계산서 주세요.',
      en: { text: 'Check, please.', pron: '첵, 플리즈' },
      ja: { text: 'お会計をお願いします。', pron: '오카이케이오 오네가이시마스' },
      zh: { text: '请结账。', pron: '칭 지에장' },
      vi: { text: 'Cho tôi thanh toán.', pron: '쩌 토이 타인 똔' },
      th: { text: 'เช็คบิลครับ/ค่ะ', pron: '첵빈 크랍/카' }
    },
    {
      id: 'food-card', situation: 'food', ko: '카드로 결제할 수 있나요?',
      en: { text: 'Can I pay by card?', pron: '캔 아이 페이 바이 카드' },
      ja: { text: 'カードで払えますか。', pron: '카아도데 하라에마스카' },
      zh: { text: '可以刷卡吗？', pron: '커이 슈아카 마' },
      vi: { text: 'Tôi trả bằng thẻ được không?', pron: '토이 짜 방 테 드억 컴' },
      th: { text: 'จ่ายบัตรได้ไหมครับ/ค่ะ', pron: '짜이 밧 다이 마이 크랍/카' }
    },
    {
      id: 'food-togo', situation: 'food', ko: '포장해 주세요.',
      en: { text: 'To go, please.', pron: '투 고, 플리즈' },
      ja: { text: '持ち帰りでお願いします。', pron: '모치카에리데 오네가이시마스' },
      zh: { text: '打包带走。', pron: '따바오 따이쩌우' },
      vi: { text: 'Cho tôi mang đi.', pron: '쩌 토이 망 디' },
      th: { text: 'ใส่ถุงกลับบ้านครับ/ค่ะ', pron: '사이 퉁 랍반 크랍/카' }
    },

    /* ---------------------------------------------- 쇼핑·결제 */
    {
      id: 'shop-howmuch', situation: 'shop', ko: '이거 얼마예요?',
      en: { text: 'How much is this?', pron: '하우 머치 이즈 디스' },
      ja: { text: 'これはいくらですか。', pron: '코레와 이쿠라데스카' },
      zh: { text: '这个多少钱？', pron: '쩌꺼 두어사오 치엔' },
      vi: { text: 'Cái này bao nhiêu tiền?', pron: '까이 나이 바오 니에우 띠엔' },
      th: { text: 'อันนี้ราคาเท่าไหร่ครับ/ค่ะ', pron: '안니 라카 타오라이 크랍/카' }
    },
    {
      id: 'shop-cheaper', situation: 'shop', ko: '더 싼 거 있어요?',
      en: { text: 'Do you have a cheaper one?', pron: '두 유 해브 어 치퍼 원' },
      ja: { text: 'もっと安いのはありますか。', pron: '못토 야스이노와 아리마스카' },
      zh: { text: '有便宜一点的吗？', pron: '요우 피엔이이띠엔더 마' },
      vi: { text: 'Có loại rẻ hơn không?', pron: '꺼 로아이 레 헌 컴' },
      th: { text: 'มีแบบถูกกว่านี้ไหมครับ/ค่ะ', pron: '미 뱁 투욱꽈니 마이 크랍/카' }
    },
    {
      id: 'shop-color', situation: 'shop', ko: '다른 색 있나요?',
      en: { text: 'Do you have another color?', pron: '두 유 해브 어나더 컬러' },
      ja: { text: '別の色はありますか。', pron: '베츠노 이로와 아리마스카' },
      zh: { text: '有别的颜色吗？', pron: '요우 비에더 옌써 마' },
      vi: { text: 'Có màu khác không?', pron: '꺼 머우 칵 컴' },
      th: { text: 'มีสีอื่นไหมครับ/ค่ะ', pron: '미 시은 마이 크랍/카' }
    },
    {
      id: 'shop-taxfree', situation: 'shop', ko: '면세(택스 리펀드) 되나요?',
      en: { text: 'Is tax refund available?', pron: '이즈 택스 리펀드 어베일러블' },
      ja: { text: '免税になりますか。', pron: '멘제이니 나리마스카' },
      zh: { text: '可以退税吗？', pron: '커이 투이수이 마' },
      vi: { text: 'Có được hoàn thuế không?', pron: '꺼 드억 호안 뚜에 컴' },
      th: { text: 'ขอคืนภาษีได้ไหมครับ/ค่ะ', pron: '커 큰 파시 다이 마이 크랍/카' }
    },
    {
      id: 'shop-bag', situation: 'shop', ko: '봉투 하나 주세요.',
      en: { text: 'Can I get a bag, please?', pron: '캔 아이 겟 어 배그, 플리즈' },
      ja: { text: '袋をください。', pron: '후쿠로오 쿠다사이' },
      zh: { text: '请给我一个袋子。', pron: '칭 게이 워 이꺼 따이쯔' },
      vi: { text: 'Cho tôi một cái túi.', pron: '쩌 토이 못 까이 뚜이' },
      th: { text: 'ขอถุงหนึ่งใบครับ/ค่ะ', pron: '커 퉁 능 바이 크랍/카' }
    },
    {
      id: 'shop-card', situation: 'shop', ko: '이 카드 받나요?',
      en: { text: 'Do you accept this card?', pron: '두 유 억셉트 디스 카드' },
      ja: { text: 'このカードは使えますか。', pron: '코노 카아도와 츠카에마스카' },
      zh: { text: '这张卡能用吗？', pron: '쩌장 카 넝융 마' },
      vi: { text: 'Thẻ này dùng được không?', pron: '테 나이 중 드억 컴' },
      th: { text: 'บัตรนี้ใช้ได้ไหมครับ/ค่ะ', pron: '밧 니 차이 다이 마이 크랍/카' }
    },

    /* ---------------------------------------------- 교통·택시 */
    {
      id: 'transit-address', situation: 'transit', ko: '여기로 가 주세요. (주소·지도를 보여 주며)',
      en: { text: 'Please take me to this address.', pron: '플리즈 테이크 미 투 디스 어드레스' },
      ja: { text: 'この住所までお願いします。', pron: '코노 주우쇼마데 오네가이시마스' },
      zh: { text: '请带我去这个地址。', pron: '칭 따이 워 취 쩌꺼 디즈' },
      vi: { text: 'Làm ơn đưa tôi đến địa chỉ này.', pron: '람언 드어 토이 덴 디아찌 나이' },
      th: { text: 'ช่วยพาไปที่อยู่นี้ครับ/ค่ะ', pron: '추어이 파 빠이 티유니 크랍/카' }
    },
    {
      id: 'transit-howlong', situation: 'transit', ko: '얼마나 걸려요?',
      en: { text: 'How long does it take?', pron: '하우 롱 더즈 잇 테이크' },
      ja: { text: 'どのくらいかかりますか。', pron: '도노쿠라이 카카리마스카' },
      zh: { text: '要多久？', pron: '야오 두어지우' },
      vi: { text: 'Mất bao lâu?', pron: '멋 바오 러우' },
      th: { text: 'ใช้เวลานานเท่าไหร่ครับ/ค่ะ', pron: '차이 웨라 나 타오라이 크랍/카' }
    },
    {
      id: 'transit-stop', situation: 'transit', ko: '여기서 세워 주세요.',
      en: { text: 'Please stop here.', pron: '플리즈 스탑 히어' },
      ja: { text: 'ここで降ろしてください。', pron: '코코데 오로시테 쿠다사이' },
      zh: { text: '请在这里停车。', pron: '칭 짜이 쩌리 팅처' },
      vi: { text: 'Dừng ở đây nhé.', pron: '등 어 더이 녜' },
      th: { text: 'จอดตรงนี้ครับ/ค่ะ', pron: '쩓 뜨롱니 크랍/카' }
    },
    {
      id: 'transit-bus', situation: 'transit', ko: '이 버스 공항에 가요?',
      en: { text: 'Does this bus go to the airport?', pron: '더즈 디스 버스 고 투 디 에어포트' },
      ja: { text: 'このバスは空港に行きますか。', pron: '코노 바스와 쿠우코오니 이키마스카' },
      zh: { text: '这辆巴士去机场吗？', pron: '쩌량 빠스 취 지창 마' },
      vi: { text: 'Xe buýt này đi sân bay không?', pron: '세 부잇 나이 디 썬바이 컴' },
      th: { text: 'รถเมล์นี้ไปสนามบินไหมครับ/ค่ะ', pron: '롯메니 빠이 사나암빈 마이 크랍/카' }
    },
    {
      id: 'transit-ticket', situation: 'transit', ko: '편도 표 한 장 주세요.',
      en: { text: 'One one-way ticket, please.', pron: '원 원웨이 티켓, 플리즈' },
      ja: { text: '片道切符を一枚ください。', pron: '카타미치 킷푸오 이치마이 쿠다사이' },
      zh: { text: '我要一张单程票。', pron: '워 야오 이장 단청피아오' },
      vi: { text: 'Cho tôi một vé một chiều.', pron: '쩌 토이 못 베 멋 찌에우' },
      th: { text: 'ขอตั๋วเที่ยวเดียวหนึ่งใบครับ/ค่ะ', pron: '커 뚜아 티아오디아우 능 바이 크랍/카' }
    },
    {
      id: 'transit-transfer', situation: 'transit', ko: '여기서 갈아타나요?',
      en: { text: 'Do I transfer here?', pron: '두 아이 트랜스퍼 히어' },
      ja: { text: 'ここで乗り換えますか。', pron: '코코데 노리카에마스카' },
      zh: { text: '在这里换乘吗？', pron: '짜이 쩌리 환청 마' },
      vi: { text: 'Có phải chuyển tuyến ở đây không?', pron: '꺼 파이 쭈옌 뚜옌 어 더이 컴' },
      th: { text: 'ต้องเปลี่ยนรถที่นี่ไหมครับ/ค่ะ', pron: '떵 쁠리안롯 티니 마이 크랍/카' }
    },

    /* ---------------------------------------------- 응급·병원·분실 */
    {
      id: 'emg-help', situation: 'emergency', ko: '도와주세요!',
      en: { text: 'Help me!', pron: '헬프 미!' },
      ja: { text: '助けてください！', pron: '타스케테 쿠다사이!' },
      zh: { text: '救命！', pron: '지우밍!' },
      vi: { text: 'Giúp tôi với!', pron: '줍 토이 버이!' },
      th: { text: 'ช่วยด้วยครับ/ค่ะ', pron: '추어이 두어이 크랍/카' }
    },
    {
      id: 'emg-ambulance', situation: 'emergency', ko: '구급차 불러 주세요.',
      en: { text: 'Please call an ambulance.', pron: '플리즈 콜 언 앰뷸런스' },
      ja: { text: '救急車を呼んでください。', pron: '큐우큐우샤오 욘데 쿠다사이' },
      zh: { text: '请叫救护车。', pron: '칭 지아오 지우후처' },
      vi: { text: 'Gọi xe cấp cứu giúp tôi.', pron: '거이 세 껍끄우 줍 토이' },
      th: { text: 'ช่วยเรียกรถพยาบาลด้วยครับ/ค่ะ', pron: '추어이 리앗 롯파야반 두어이 크랍/카' }
    },
    {
      id: 'emg-wallet', situation: 'emergency', ko: '지갑을 잃어버렸어요.',
      en: { text: 'I lost my wallet.', pron: '아이 로스트 마이 월릿' },
      ja: { text: '財布をなくしました。', pron: '사이후오 나쿠시마시타' },
      zh: { text: '我的钱包丢了。', pron: '워더 치엔바오 디우러' },
      vi: { text: 'Tôi bị mất ví.', pron: '토이 비 멋 비' },
      th: { text: 'กระเป๋าสตางค์หายครับ/ค่ะ', pron: '끄라빠오 스땅 하이 크랍/카' }
    },
    {
      id: 'emg-passport', situation: 'emergency', ko: '여권을 잃어버렸어요.',
      en: { text: 'I lost my passport.', pron: '아이 로스트 마이 패스포트' },
      ja: { text: 'パスポートをなくしました。', pron: '파스포오토오 나쿠시마시타' },
      zh: { text: '我的护照丢了。', pron: '워더 후자오 디우러' },
      vi: { text: 'Tôi bị mất hộ chiếu.', pron: '토이 비 멋 호찌에우' },
      th: { text: 'พาสปอร์ตหายครับ/ค่ะ', pron: '파스뽀 하이 크랍/카' }
    },
    {
      id: 'emg-korean', situation: 'emergency', ko: '한국어 하시는 분 계세요?',
      en: { text: 'Does anyone speak Korean?', pron: '더즈 애니원 스픽 코리안' },
      ja: { text: '韓国語が話せる人はいますか。', pron: '칸코쿠고가 하나세루 히토와 이마스카' },
      zh: { text: '有人会说韩语吗？', pron: '요우런 후이쒀 한위 마' },
      vi: { text: 'Có ai nói được tiếng Hàn không?', pron: '꺼 아이 노이 드억 띠엥한 컴' },
      th: { text: 'มีคนพูดภาษาเกาหลีได้ไหมครับ/ค่ะ', pron: '미 콘 풋 파사 까오리 다이 마이 크랍/카' }
    },
    {
      id: 'emg-police', situation: 'emergency', ko: '경찰에 신고하고 싶어요.',
      en: { text: 'I want to report to the police.', pron: '아이 원트 투 리포트 투 더 폴리스' },
      ja: { text: '警察に届けたいです。', pron: '케이사츠니 토도케타이데스' },
      zh: { text: '我想报警。', pron: '워 샹 빠오징' },
      vi: { text: 'Tôi muốn báo cảnh sát.', pron: '토이 무온 바오 깐삿' },
      th: { text: 'อยากแจ้งตำรวจครับ/ค่ะ', pron: '야크 째엥 땀루앗 크랍/카' }
    }
  ];

  /* ------------------------------------------------------------- 도우미 */
  function langById(id) {
    for (var i = 0; i < LANGUAGES.length; i++) if (LANGUAGES[i].id === id) return LANGUAGES[i];
    return null;
  }

  function situationById(id) {
    for (var i = 0; i < SITUATIONS.length; i++) if (SITUATIONS[i].id === id) return SITUATIONS[i];
    return null;
  }

  function situationLabel(id) {
    var s = situationById(id);
    return s ? s.label : '';
  }

  function phraseById(id) {
    for (var i = 0; i < PHRASES.length; i++) if (PHRASES[i].id === id) return PHRASES[i];
    return null;
  }

  function normalize(text) {
    return String(text || '').toLowerCase()
      .replace(/[\s\-_·/()\[\].,!?'"“”‘’~:;]/g, '');
  }

  function haystack(phrase) {
    if (!phrase) return '';
    var parts = [phrase.ko, situationLabel(phrase.situation)];
    for (var i = 0; i < LANGUAGES.length; i++) {
      var tr = phrase[LANGUAGES[i].id];
      if (tr) parts.push(tr.text, tr.pron);
    }
    return normalize(parts.join(' '));
  }

  /* options: { lang: 'en'|..., situation: 'all'|..., query: '' } */
  function search(options) {
    var opts = options || {};
    var sit = opts.situation && opts.situation !== 'all' ? opts.situation : '';
    var tokens = normalize(opts.query).split(/\s+/).filter(function (token) { return !!token; });
    var list = [];
    for (var i = 0; i < PHRASES.length; i++) {
      var p = PHRASES[i];
      if (sit && p.situation !== sit) continue;
      if (tokens.length) {
        var hay = haystack(p);
        var matched = true;
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) === -1) { matched = false; break; }
        }
        if (!matched) continue;
      }
      list.push(p);
    }
    return list;
  }

  function countForSituation(situationId) {
    if (!situationId || situationId === 'all') return PHRASES.length;
    var n = 0;
    for (var i = 0; i < PHRASES.length; i++) if (PHRASES[i].situation === situationId) n++;
    return n;
  }

  /* 이 문장을 해당 언어로 말할 수 있는지(원어·발음 모두 있는지) */
  function translation(phraseId, langId) {
    var p = phraseById(phraseId);
    if (!p) return null;
    var tr = p[langId];
    if (!tr || !tr.text || !tr.pron) return null;
    return tr;
  }

  /* 브라우저의 음성 합성 지원 여부 (테스트에서는 window를 넘겨 확인) */
  function speechSupported(win) {
    var w = win || g;
    if (!w) return false;
    if (!w.speechSynthesis || typeof w.speechSynthesis.speak !== 'function') return false;
    if (typeof w.SpeechSynthesisUtterance === 'undefined') return false;
    return true;
  }

  /* 원하는 언어 코드에 가장 잘 맞는 음성 고르기: 정확 일치 → 언어 앞부분 일치 */
  function pickVoice(voices, code) {
    var want = String(code || '').toLowerCase();
    var base = want.split('-')[0];
    var best = null;
    var partial = null;
    for (var i = 0; i < (voices || []).length; i++) {
      var v = voices[i];
      var lang = String(v && v.lang ? v.lang : '').toLowerCase().replace(/_/g, '-');
      if (!lang) continue;
      if (lang === want && !best) best = v;
      else if (lang.indexOf(base) === 0 && !partial) partial = v;
    }
    return best || partial || null;
  }

  function loadChoice(key, fallback, isValid) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return fallback;
      var raw = localStorage.getItem(key);
      return raw && isValid(raw) ? raw : fallback;
    } catch (err) { return fallback; }
  }

  function saveChoice(key, value) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem(key, value);
    } catch (err) { /* 저장소를 쓸 수 없으면 화면 상태만 유지 */ }
  }

  function isLang(id) { return !!langById(id); }
  function isSituation(id) { return !!situationById(id); }

  var api = {
    UPDATED: UPDATED,
    LANG_KEY: LANG_KEY,
    SIT_KEY: SIT_KEY,
    LANGUAGES: LANGUAGES,
    SITUATIONS: SITUATIONS,
    PHRASES: PHRASES,
    langById: langById,
    situationById: situationById,
    situationLabel: situationLabel,
    phraseById: phraseById,
    normalize: normalize,
    haystack: haystack,
    search: search,
    countForSituation: countForSituation,
    translation: translation,
    speechSupported: speechSupported,
    pickVoice: pickVoice,
    loadChoice: loadChoice,
    saveChoice: saveChoice
  };
  g.Phrasebook = api;

  /* ============================================================ 화면 연결 */
  if (typeof document === 'undefined' || !document.getElementById) return;

  var state = { lang: 'en', situation: 'all', query: '' };
  var modalId = '';
  var lastFocus = null;
  var statusTimer = null;

  function el(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function setStatus(message) {
    var box = el('pb-voice-status');
    if (!box) return;
    if (statusTimer) { clearTimeout(statusTimer); statusTimer = null; }
    box.textContent = message || '';
    box.hidden = !message;
    if (message) {
      statusTimer = setTimeout(function () { box.hidden = true; }, 6000);
    }
  }

  function renderLangs() {
    var box = el('pb-langs');
    if (!box) return;
    box.innerHTML = LANGUAGES.map(function (l) {
      var on = state.lang === l.id;
      return '<button type="button" class="chip chip--filter" role="radio" data-pb-lang="' + esc(l.id) + '"' +
        ' aria-checked="' + (on ? 'true' : 'false') + '">' + esc(l.label) + '</button>';
    }).join('');
  }

  function renderSits() {
    var box = el('pb-sits');
    if (!box) return;
    box.innerHTML = SITUATIONS.map(function (s) {
      var on = state.situation === s.id;
      return '<button type="button" class="chip chip--filter" role="radio" data-pb-sit="' + esc(s.id) + '"' +
        ' aria-checked="' + (on ? 'true' : 'false') + '">' + esc(s.label) +
        '<span class="chip__n">' + countForSituation(s.id) + '</span></button>';
    }).join('');
  }

  function renderNote() {
    var box = el('pb-lang-note');
    var lang = langById(state.lang);
    if (box && lang) box.textContent = lang.label + ' (' + lang.native + ') · ' + lang.speech + ' — ' + lang.note;
  }

  function cardHtml(p) {
    var lang = langById(state.lang);
    var tr = p[state.lang];
    if (!lang || !tr) return '';
    return '<article class="pb__card" role="listitem" data-pb-id="' + esc(p.id) + '">' +
      '<div class="pb__card-body">' +
        '<p class="pb__ko">' + esc(p.ko) + '</p>' +
        '<p class="pb__native" lang="' + esc(lang.htmlLang) + '">' + esc(tr.text) + '</p>' +
        '<p class="pb__pron"><span class="pb__pron-k">한글 발음</span>' + esc(tr.pron) + '</p>' +
      '</div>' +
      '<div class="pb__actions">' +
        '<button type="button" class="pb__btn pb__btn--play" data-pb-play="' + esc(p.id) + '" aria-label="' + esc(p.ko) + ' ' + esc(lang.label) + '로 듣기">들려주기</button>' +
        '<button type="button" class="pb__btn" data-pb-big="' + esc(p.id) + '" aria-label="' + esc(p.ko) + ' 크게 보기">크게 보기</button>' +
      '</div>' +
    '</article>';
  }

  function renderList() {
    var box = el('pb-list');
    if (!box) return;
    var found = search({ situation: state.situation, query: state.query });
    box.innerHTML = found.map(cardHtml).join('');
    var lang = langById(state.lang);
    var count = el('pb-count');
    if (count) {
      var sitLabel = state.situation === 'all' ? '전체' : situationLabel(state.situation);
      count.textContent = (lang ? lang.label : '') + ' · ' + sitLabel + ' ' + found.length + '문장' +
        (state.query ? ' (“' + state.query + '” 검색)' : '') + ' · 기준일 ' + UPDATED;
    }
    var empty = el('pb-empty');
    if (empty) empty.hidden = found.length > 0;
    box.hidden = found.length === 0;
  }

  function stopSpeech() {
    if (!speechSupported()) return;
    try { g.speechSynthesis.cancel(); } catch (err) { /* 무시 */ }
  }

  function speak(phraseId) {
    var lang = langById(state.lang);
    var tr = translation(phraseId, state.lang);
    if (!lang || !tr) return;
    if (!speechSupported()) {
      setStatus('이 브라우저는 음성 재생(Web Speech API)을 지원하지 않습니다. 화면의 한글 발음을 참고해 주세요.');
      return;
    }
    try {
      var synth = g.speechSynthesis;
      synth.cancel();
      var u = new g.SpeechSynthesisUtterance(tr.text);
      u.lang = lang.speech;
      var voice = pickVoice(synth.getVoices ? synth.getVoices() : [], lang.speech);
      if (voice) u.voice = voice;
      u.rate = 0.9;
      u.onerror = function () {
        setStatus('음성을 재생하지 못했습니다. 이 기기에 ' + lang.label + ' 음성 엔진이 없거나 음성 출력이 막혀 있을 수 있습니다. 한글 발음을 참고해 주세요.');
      };
      synth.speak(u);
      if (voice) {
        setStatus(lang.label + ' 음성으로 재생합니다 · ' + tr.text);
      } else {
        setStatus(lang.label + ' 음성으로 재생을 시도합니다. 소리가 안 들리면 기기에 ' + lang.label + ' 음성 엔진이 없는 것입니다.');
      }
    } catch (err) {
      setStatus('음성을 재생하지 못했습니다. 이 브라우저에서는 한글 발음을 참고해 주세요.');
    }
  }

  function openModal(phraseId) {
    var modal = el('pb-modal');
    var p = phraseById(phraseId);
    var lang = langById(state.lang);
    var tr = translation(phraseId, state.lang);
    if (!modal || !p || !lang || !tr) return;
    modalId = phraseId;
    lastFocus = document.activeElement;
    var mLang = el('pb-modal-lang');
    var mText = el('pb-modal-text');
    var mPron = el('pb-modal-pron');
    var mKo = el('pb-modal-ko');
    if (mLang) mLang.textContent = lang.label + ' · ' + lang.native;
    if (mText) { mText.textContent = tr.text; mText.setAttribute('lang', lang.htmlLang); }
    if (mPron) mPron.textContent = '한글 발음 · ' + tr.pron;
    if (mKo) mKo.textContent = p.ko;
    modal.hidden = false;
    document.body.classList.add('pb-modal-open');
    var close = modal.querySelector ? modal.querySelector('[data-pb-close]') : null;
    if (close && close.focus) close.focus();
  }

  function closeModal() {
    var modal = el('pb-modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modalId = '';
    document.body.classList.remove('pb-modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    lastFocus = null;
  }

  function init() {
    var list = el('pb-list');
    if (!list) return;

    state.lang = loadChoice(LANG_KEY, 'en', isLang);
    state.situation = loadChoice(SIT_KEY, 'all', isSituation);

    renderLangs();
    renderSits();
    renderNote();
    renderList();

    var langs = el('pb-langs');
    if (langs) {
      langs.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== langs && !(target.getAttribute && target.getAttribute('data-pb-lang'))) target = target.parentNode;
        if (!target || target === langs) return;
        var id = target.getAttribute('data-pb-lang');
        if (!isLang(id) || id === state.lang) return;
        state.lang = id;
        saveChoice(LANG_KEY, id);
        stopSpeech();
        closeModal();
        setStatus('');
        renderLangs();
        renderNote();
        renderList();
      });
    }

    var sits = el('pb-sits');
    if (sits) {
      sits.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== sits && !(target.getAttribute && target.getAttribute('data-pb-sit'))) target = target.parentNode;
        if (!target || target === sits) return;
        var id = target.getAttribute('data-pb-sit');
        if (!isSituation(id)) return;
        state.situation = id;
        saveChoice(SIT_KEY, id);
        renderSits();
        renderList();
      });
    }

    var input = el('pb-search');
    var clear = el('pb-clear');
    var syncClear = function () { if (clear) clear.hidden = !(input && input.value); };
    if (input) {
      input.addEventListener('input', function () {
        state.query = input.value;
        syncClear();
        renderList();
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          input.value = '';
          state.query = '';
          syncClear();
          renderList();
        }
      });
    }
    if (clear) {
      clear.addEventListener('click', function () {
        if (input) { input.value = ''; input.focus(); }
        state.query = '';
        syncClear();
        renderList();
      });
    }
    var form = el('pb-form');
    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); });
    syncClear();

    list.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== list && !(target.getAttribute && (target.getAttribute('data-pb-play') || target.getAttribute('data-pb-big')))) target = target.parentNode;
      if (!target || target === list) return;
      var playId = target.getAttribute('data-pb-play');
      if (playId) { speak(playId); return; }
      var bigId = target.getAttribute('data-pb-big');
      if (bigId) openModal(bigId);
    });

    var modal = el('pb-modal');
    if (modal) {
      modal.addEventListener('click', function (event) {
        var target = event.target;
        if (target && target.getAttribute && target.getAttribute('id') === 'pb-modal-play') {
          if (modalId) speak(modalId);
          return;
        }
        if (target && target.getAttribute && (target.getAttribute('data-pb-close') !== null || target.getAttribute('id') === 'pb-modal')) {
          closeModal();
        }
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && modalId) closeModal();
    });
  }

  g.PhrasebookUI = { init: init, state: state, speak: speak, openModal: openModal, closeModal: closeModal };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
