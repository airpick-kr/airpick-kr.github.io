/* =========================================================================
   에어픽(AirPick) · 현장 대처 & 보상 청구 문구 생성기 (EmergencyPhrase)
   -------------------------------------------------------------------------
   · 순수 데이터·조회 로직(EmergencyPhrase)과 화면 연결(EmergencyPhraseUI)을 나눠 둡니다.
     데이터·조회는 tests/emergency-phrase.test.js 에서 검증합니다.
   · 상황 5종: 수하물 지연·파손 / 여권 분실·도난 / 현지 병원·약국 / 카드 분실·도난 /
               항공편 결항·탑승거부
   · 언어 5종: 영어(en-US) · 일본어(ja-JP) · 중국어(zh-CN, 보통화·간체) ·
               베트남어(vi-VN) · 태국어(th-TH)
   · 상황마다 현장에서 보여 주거나 따라 읽을 문장(원어·한글 발음·한국어 뜻),
     현장 대처 순서, 현장 증빙 체크리스트를 함께 담습니다.
   · 한글 발음은 초보자가 바로 읽도록 적은 근사 표기입니다. 성조가 있는 언어는
     들려주기(Web Speech API, speechSynthesis)나 화면의 원어를 함께 확인하세요.
   · 기준일 2026-12-20. 증빙·청구 기한은 항공사·보험사·국가별 약관에 따라 다를 수 있어
     화면에서도 다시 확인하도록 안내합니다.
   ========================================================================= */
(function (g) {
  'use strict';

  var UPDATED = '2026-12-20';
  var SIT_KEY = 'airpick.emergency.sit.v1';
  var LANG_KEY = 'airpick.emergency.lang.v1';
  var CONSULAR_PHONE = '+82-2-3210-0404';
  var CONSULAR_TEL = 'tel:+82232100404';
  var CONSULAR_URL = 'https://www.0404.go.kr/';

  var LANGUAGES = [
    {
      id: 'en', label: '영어', native: 'English', speech: 'en-US', htmlLang: 'en',
      note: '한글 발음은 미국식 영어 기준 근사치입니다. 영어 음성은 웬만한 기기에 기본으로 들어 있습니다.',
      emergencyNote: '미국·캐나다 911 · 영국 999 · 호주 000 · 유럽 대부분 112 · 필리핀 911'
    },
    {
      id: 'ja', label: '일본어', native: '日本語', speech: 'ja-JP', htmlLang: 'ja',
      note: '일본어 화면 문장은 정중한 です·ます체입니다. 조사 は·へ·を는 ‘와·에·오’로 읽습니다.',
      emergencyNote: '일본 경찰 110 · 구급·화재 119'
    },
    {
      id: 'zh', label: '중국어', native: '中文 (普通话)', speech: 'zh-CN', htmlLang: 'zh-CN',
      note: '중국어는 보통화(간체) 기준입니다. 성조(4성)는 한글 발음으로 살리기 어려우니 들려주기를 함께 쓰세요.',
      emergencyNote: '중국 경찰 110 · 구급 120 · 화재 119 (대만 경찰 110 · 구급 119)'
    },
    {
      id: 'vi', label: '베트남어', native: 'Tiếng Việt', speech: 'vi-VN', htmlLang: 'vi',
      note: '베트남어는 성조 6성으로 뜻이 갈립니다. 한글 발음은 근사치이므로 중요한 말은 들려주기로 확인하세요.',
      emergencyNote: '베트남 경찰 113 · 구급 115 · 화재 114'
    },
    {
      id: 'th', label: '태국어', native: 'ภาษาไทย', speech: 'th-TH', htmlLang: 'th',
      note: '태국어 문장 끝의 ครับ(크랍)은 남성, ค่ะ(카)는 여성이 붙입니다. 자기 성별에 맞는 쪽만 말하세요.',
      emergencyNote: '태국 경찰 191 · 관광경찰 1155 · 구급 1669'
    }
  ];

  /* ------------------------------------------------------------ 상황별 데이터 */
  var SITUATIONS = [
    {
      id: 'baggage',
      label: '수하물 지연·파손',
      summary: '짐이 나오지 않거나 파손됐을 때 — 공항 수하물 서비스 데스크에서 PIR(수하물 이상 보고서)를 먼저 만드세요.',
      steps: [
        '출국장 밖으로 나가기 전에 도착장의 항공사 수하물 서비스 데스크로 가세요.',
        '수하물 이상 보고서(PIR)를 작성하고 번호와 사본을 꼭 받으세요.',
        '파손은 접수 전에 여러 각도로 사진을 찍고, 탑승권·수하물 태그(짐표)를 보관하세요.',
        '항공사 보상 기준과 지출 한도를 확인한 뒤 영수증을 모아 청구하세요.'
      ],
      checklist: [
        { id: 'bag-pir', label: '수하물 이상 보고서(PIR) 접수증·번호', note: '짐이 나오지 않으면 도착장 수하물 서비스 데스크에서 작성합니다. 사본과 접수 번호를 꼭 받으세요.' },
        { id: 'bag-ticket', label: '항공권·탑승권, 수하물 태그(짐표) 사진', note: '수하물 번호와 소유자를 확인하는 기본 서류입니다.' },
        { id: 'bag-photo', label: '파손 사진', note: '공항을 떠나기 전, 접수 전 상태를 여러 각도로 촬영해 두세요.' },
        { id: 'bag-cert', label: '항공사 지연·파손 확인서', note: '항공사 데스크 또는 앱에서 확인서를 받아 두면 보험 청구에 도움이 됩니다.' },
        { id: 'bag-receipt', label: '생필품·교통비 영수증', note: '항공사가 안내한 지출 한도 안에서 쓰고 영수증 원본을 보관하세요.' },
        { id: 'bag-insurance', label: '여행자보험 휴대품 손해·항공기 지연 특약 확인', note: '보험사에 사고 접수하고 필요 서류를 확인하세요.' },
        { id: 'bag-deadline', label: '신고 기한 확인 (몬트리올협약 기준 파손 7일·지연 21일)', note: '항공사 안내와 약관에 따라 다를 수 있으니 접수할 때 기한을 함께 확인하세요.' }
      ],
      phrases: [
        {
          id: 'bag-report', ko: '제 짐이 나오지 않았습니다. 분실 신고를 하고 싶어요.',
          en: { text: "My baggage did not arrive. I'd like to file a missing baggage report.", pron: '마이 배기지 디드 낫 어라이브. 아이드 라이크 투 파일 어 미싱 배기지 리포트' },
          ja: { text: '荷物が届きません。紛失の届け出をしたいです。', pron: '니모츠가 토도키마센. 훈시츠노 토도케데오 시타이데스' },
          zh: { text: '我的行李没有出来。我想办理行李丢失登记。', pron: '워더 싱리 메이요우 추라이. 워 샹 반리 싱리 디우스 덩지' },
          vi: { text: 'Hành lý của tôi chưa ra. Tôi muốn khai báo mất hành lý.', pron: '하인리 꾸어 토이 쯔아 라. 토이 무온 카이 바오 멋 하인리' },
          th: { text: 'กระเป๋าเดินทางของฉันยังไม่มา ขอแจ้งของหายครับ/ค่ะ', pron: '끄라빠오 뜬탕 콩짠 양 마이 마 커 째엥 콩하이 크랍/카' }
        },
        {
          id: 'bag-pir', ko: '수하물 이상 보고서(PIR)를 작성하고 사본을 받을 수 있을까요?',
          en: { text: 'Could you fill out a Property Irregularity Report and give me a copy?', pron: '쿠드 유 필 아웃 어 프라퍼티 이레귤래리티 리포트 앤드 기브 미 어 카피' },
          ja: { text: '手荷物事故報告書を作って、コピーをもらえますか。', pron: '테니모츠 지코 홀코쿠쇼오 츠쿠테, 코피이오 모라에마스카' },
          zh: { text: '可以帮我填写行李事故报告单，并给我一份复印件吗？', pron: '커이 방워 티엔시에 싱리 스구 빠오까오단, 삥 게이 워 이펀 푸인찌엔 마' },
          vi: { text: 'Bạn có thể lập phiếu báo sự cố hành lý và đưa tôi một bản sao không?', pron: '반 꺼 테 럽 피에우 바오 스 꼬 하인리 바 꾸어 토이 멋 반 사오 컴' },
          th: { text: 'ช่วยเขียนใบรายงานเหตุผิดปกติกระเป๋าและให้สำเนาหนึ่งใบได้ไหมครับ/ค่ะ', pron: '추어이 키얀 바이 라이응안 헷 핏빡까띠 끄라빠오 래 까이 쌈나 능 바이 다이 마이 크랍/카' }
        },
        {
          id: 'bag-damage', ko: '제 캐리어가 파손되었습니다. 사진을 찍어 두었어요.',
          en: { text: 'My suitcase is damaged. I have photos.', pron: '마이 슈트케이스 이즈 대미지드. 아이 해브 포토즈' },
          ja: { text: 'スーツケースが壊れました。写真を撮ってあります。', pron: '수우츠케에스가 코와레마시타. 샤신오 톳테 아리마스' },
          zh: { text: '我的行李箱坏了。我拍了照片。', pron: '워더 싱리샹 후완러. 워 파이러 자오피엔' },
          vi: { text: 'Vali của tôi bị hỏng. Tôi đã chụp ảnh.', pron: '바리 꾸어 토이 비 헝. 토이 다 쭙 아인' },
          th: { text: 'กระเป๋าเดินทางของฉันเสียหาย ถ่ายรูปไว้แล้วครับ/ค่ะ', pron: '끄라빠오 뜬탕 콩짠 시아하이. 타이루업 와이 래오 크랍/카' }
        },
        {
          id: 'bag-claim', ko: '보상 또는 수리비 청구는 어떻게 하나요?',
          en: { text: 'How do I claim compensation or repair costs?', pron: '하우 두 아이 클레임 컴펜세이션 오어 리페어 코스츠' },
          ja: { text: '補償や修理代の請求はどうすればいいですか。', pron: '호쇼오야 슈우리다이노 세이큐우와 도오 스레바 이이데스카' },
          zh: { text: '赔偿或修理费应该怎么申请？', pron: '페이창 워 시우리페이 잉가이 쩐머 선칭' },
          vi: { text: 'Tôi làm thế nào để yêu cầu bồi thường hoặc chi phí sửa chữa?', pron: '토이 남 테 나오 데 여우 꺼우 보이 트엉 홱 찌 피 슈어 쯔어' },
          th: { text: 'ขอค่าชดเชยหรือค่าซ่อมได้อย่างไรครับ/ค่ะ', pron: '커 카 촛처이 르어 카 쏨 다이 양라이 크랍/카' }
        },
        {
          id: 'bag-essentials', ko: '짐이 도착할 때까지 필요한 생필품을 살 수 있나요?',
          en: { text: 'Can I buy essentials until my baggage arrives?', pron: '캔 아이 바이 이센셜즈 언틸 마이 배기지 어라이브즈' },
          ja: { text: '荷物が届くまで、必要な日用品を買ってもいいですか。', pron: '니모츠가 토도쿠마데, 히츠요오나 닛푸힌오 캇테모 이이데스카' },
          zh: { text: '行李到之前，我可以先买一些生活必需品吗？', pron: '싱리 따오 즈찌엔, 워 커이 시엔 마이 이시에 성훠 비쉬핀 마' },
          vi: { text: 'Trước khi hành lý đến, tôi có thể mua đồ dùng thiết yếu không?', pron: '쯔억 키 하인리 덴, 토이 꺼 테 무아 도 중 티엣 여우 컴' },
          th: { text: 'ระหว่างรอกระเป๋า ขอซื้อของใช้จำเป็นได้ไหมครับ/ค่ะ', pron: '라왕 라오 끄라빠오 커 쓰어 콩차이 짬뻰 다이 마이 크랍/카' }
        }
      ]
    },
    {
      id: 'passport',
      label: '여권 분실·도난',
      summary: '여권을 잃어버렸을 때 — 경찰 신고서를 먼저 받고 대사관·영사콜센터로 긴급 여권(여행증명서)을 상담하세요.',
      steps: [
        '가까운 경찰서에 분실·도난 신고를 하고 신고서 사본을 받으세요.',
        '여권 사본·사진(휴대폰 포함)과 여권용 사진 2매를 준비하세요.',
        '대한민국 대사관·영사관을 방문하거나 외교부 영사콜센터(+82-2-3210-0404)에 먼저 전화해 절차를 확인하세요.',
        '긴급 여권(여행증명서)을 신청하고, 항공사·호텔·투어에 여권 정보 변경을 알리세요.'
      ],
      checklist: [
        { id: 'pp-police', label: '경찰 분실·도난 신고서(사본)', note: '재발급과 여행자보험 청구의 기본 서류입니다.' },
        { id: 'pp-copy', label: '여권 사본·사진(휴대폰 사진 포함)', note: '본인 확인과 재발급 신청에 도움이 됩니다. 없으면 주민등록증·운전면허증 사본을 준비하세요.' },
        { id: 'pp-photo', label: '여권용 사진 2매 (3.5×4.5cm)', note: '재외공관에서 요구할 수 있습니다. 현지 사진관에서 즉시 촬영할 수 있습니다.' },
        { id: 'pp-emergency', label: '긴급 여권(여행증명서) 신청·영수증', note: '재외공관 방문 전 영사콜센터나 대사관 안내로 수수료·처리 기간을 확인하세요.' },
        { id: 'pp-consul', label: '대사관 영사 확인서(필요한 경우)', note: '비자·입국심사·항공사 확인용으로 요청될 수 있습니다.' },
        { id: 'pp-ticket', label: '항공권·호텔 예약 확인서', note: '재발권·체크인 때 신분 확인에 사용합니다.' },
        { id: 'pp-insurance', label: '여행자보험 여권 분실 특약 확인', note: '보험사에 사고 접수하세요. 접수 기한이 정해져 있으니 약관을 확인하세요.' }
      ],
      phrases: [
        {
          id: 'pp-lost', ko: '여권을 잃어버렸습니다. 경찰에 신고하고 싶어요.',
          en: { text: "I lost my passport. I'd like to file a police report.", pron: '아이 로스트 마이 패스포트. 아이드 라이크 투 파일 어 폴리스 리포트' },
          ja: { text: 'パスポートをなくしました。警察に紛失届を出したいです。', pron: '파스포오토오 나쿠시마시타. 케이사츠니 훈시츠토도케오 다시타이데스' },
          zh: { text: '我的护照丢了。我想去警察局报案。', pron: '워더 후자오 디우러. 워 샹 취 짱차쥐 빠오안' },
          vi: { text: 'Tôi bị mất hộ chiếu. Tôi muốn trình báo với cảnh sát.', pron: '토이 비 멋 호찌에우. 토이 무온 찐 바오 버이 깐삿' },
          th: { text: 'พาสปอร์ตหาย ขอใบแจ้งความจากตำรวจครับ/ค่ะ', pron: '파스뽀 하이 커 바이 째엥콰암 짝 땀루앝 크랍/카' }
        },
        {
          id: 'pp-embassy', ko: '대한민국 대사관(영사관) 연락처를 알려 주세요.',
          en: { text: 'Could you give me the contact number of the Korean embassy?', pron: '쿠드 유 기브 미 더 컨택트 넘버 오브 더 코리안 엠버시' },
          ja: { text: '韓国大使館の連絡先を教えてください。', pron: '칸코쿠 타이시칸노 렌라쿠사키오 오시에테 쿠다사이' },
          zh: { text: '请告诉我韩国大使馆的联系方式。', pron: '칭 까오쑤 워 한궈 따스관더 롄시팡스' },
          vi: { text: 'Làm ơn cho tôi số liên lạc của Đại sứ quán Hàn Quốc.', pron: '람언 쩌 토이 소 리엔 락 꾸어 다이 스 꽌 한꾸옥' },
          th: { text: 'ขอเบอร์ติดต่อสถานทูตเกาหลีครับ/ค่ะ', pron: '커 버 띳또 싸탄투 까오리 크랍/카' }
        },
        {
          id: 'pp-emergency', ko: '긴급 여권(여행증명서)을 신청하고 싶습니다. 여권 사본이 있어요.',
          en: { text: "I'd like to apply for an emergency travel document. I have a copy of my passport.", pron: '아이드 라이크 투 어플라이 포 언 이머전시 트래블 다큐먼트. 아이 해브 어 카피 오브 마이 패스포트' },
          ja: { text: '緊急の旅行証明書を申請したいです。パスポートのコピーがあります。', pron: '킨큐우노 료코오 쇼오메이쇼오 신세이 시타이데스. 파스포오토노 코피이가 아리마스' },
          zh: { text: '我想申请紧急旅行证明。我有护照复印件。', pron: '워 샹 선칭 진지 뤼싱 정밍. 워 요우 후자오 푸인찌엔' },
          vi: { text: 'Tôi muốn xin giấy thông hành khẩn cấp. Tôi có bản sao hộ chiếu.', pron: '토이 무온 신 저이 통한 컨껍. 토이 꺼 반 사오 호찌에우' },
          th: { text: 'ขอทำหนังสือเดินทางชั่วคราวฉุกเฉิน มีสำเนาพาสปอร์ตครับ/ค่ะ', pron: '커 탐 능쓰 므 띤탕 츠아크라오 축껀 미 쌈나 파스뽀 크랍/카' }
        },
        {
          id: 'pp-found', ko: '접수된 분실물 중에 제 여권이 있나요?',
          en: { text: 'Has anyone turned in a Korean passport?', pron: '해즈 애니원 턴드 인 어 코리안 패스포트' },
          ja: { text: '届けられた韓国のパスポートはありますか。', pron: '토도케라레타 칸코쿠노 파스포오토와 아리마스카' },
          zh: { text: '有人交来韩国护照吗？', pron: '요우런 지아오라이 한궈 후자오 마' },
          vi: { text: 'Có ai giao nộp hộ chiếu Hàn Quốc không?', pron: '꺼 아이 지아오 넙 호찌에우 한꾸옥 컴' },
          th: { text: 'มีคนส่งพาสปอร์ตเกาหลีมาบ้างไหมครับ/ค่ะ', pron: '미 콘 송 파스뽀 까오리 마 방 마이 크랍/카' }
        },
        {
          id: 'pp-howlong', ko: '긴급 여권(여행증명서)은 얼마나 걸려서 받을 수 있나요?',
          en: { text: 'How long does it take to get an emergency travel document?', pron: '하우 롱 더즈 잇 테이크 투 겟 언 이머전시 트래블 다큐먼트' },
          ja: { text: '緊急の旅行証明書はどのくらいで受け取れますか。', pron: '킨큐우노 료코오 쇼오메이쇼와 도노쿠라이데 우케토레마스카' },
          zh: { text: '紧急旅行证明要多久能拿到？', pron: '진지 뤼싱 정밍 야오 두어지우 넝 나다오' },
          vi: { text: 'Bao lâu thì tôi nhận được giấy thông hành khẩn cấp?', pron: '바오 러우 티 토이 년 드억 저이 통한 컨껍' },
          th: { text: 'หนังสือเดินทางชั่วคราวใช้เวลากี่วันครับ/ค่ะ', pron: '능쓰 므 띤탕 츠아크라오 차이 웨라 끼 완 크랍/카' }
        }
      ]
    },
    {
      id: 'medical',
      label: '현지 병원·약국',
      summary: '아플 때 — 진료를 받고 진단서·영수증을 받아 두면 여행자보험 청구가 수월합니다.',
      steps: [
        '응급이면 현지 구급 번호에 연락하고, 아니면 가까운 병원·약국을 찾으세요.',
        '접수할 때 여권과 보험 증권을 제시하고 필요하면 통역을 요청하세요.',
        '진단서(영문)·진료비 영수증·처방전을 꼭 받아 두세요.',
        '보험사 긴급지원 번호나 앱으로 사고를 접수하고 필요 서류를 확인하세요.'
      ],
      checklist: [
        { id: 'med-receipt', label: '병원 진료비 영수증·세부 내역서', note: '진료 항목과 금액이 적힌 내역서까지 받아 두세요.' },
        { id: 'med-cert', label: '진단서(영문) 또는 의무기록 사본', note: '보험사가 영문 서류를 요구할 수 있습니다.' },
        { id: 'med-rx', label: '처방전·약국 영수증', note: '약값 청구와 복용 확인에 필요합니다.' },
        { id: 'med-pay', label: '카드 결제 전표·현금 인출 영수증', note: '본인 부담금 증빙으로 보관하세요.' },
        { id: 'med-police', label: '사고·도난 관련 경찰 신고서(있으면)', note: '사고·도난이 원인이면 함께 첨부하세요.' },
        { id: 'med-insurance', label: '여행자보험 해외실손의료비 청구 접수', note: '보험사마다 접수 기한이 다릅니다(보통 사고일로부터 30일 이내). 약관을 확인하세요.' },
        { id: 'med-hotline', label: '보험사 긴급지원 번호·영사콜센터 연락처 저장', note: '응급 시 현지 구급 번호(일본 119 등)와 영사콜센터(+82-2-3210-0404)를 함께 확인하세요.' }
      ],
      phrases: [
        {
          id: 'med-hospital', ko: '병원을 찾고 있습니다. 진료를 받고 싶어요.',
          en: { text: 'I need to see a doctor. Where is the nearest hospital?', pron: '아이 니드 투 시 어 닥터. 웨어 이즈 더 니어리스트 하스피털' },
          ja: { text: '病院を探しています。診察を受けたいです。', pron: '뵤오인오 사가시테이마스. 신사츠오 우케타이데스' },
          zh: { text: '我在找医院。我想看病。', pron: '워 짜이 자오 이위안. 워 샹 칸삥' },
          vi: { text: 'Tôi đang tìm bệnh viện. Tôi muốn đi khám bệnh.', pron: '토이 당 티므 벤 비엔. 토이 무온 디 캄 벤' },
          th: { text: 'กำลังหาโรงพยาบาล อยากพบแพทย์ครับ/ค่ะ', pron: '깜랑 하 롱파야반 야크 폽 패팃 크랍/카' }
        },
        {
          id: 'med-symptom', ko: '열이 나고 여기가 아픕니다. (아픈 곳을 가리키며)',
          en: { text: 'I have a fever and it hurts here.', pron: '아이 해브 어 피버 앤드 잇 허츠 히어' },
          ja: { text: '熱があって、ここが痛いです。', pron: '네츠가 앗테, 코코가 이타이데스' },
          zh: { text: '我发烧，这里疼。', pron: '워 파샤오, 쩌리 텅' },
          vi: { text: 'Tôi bị sốt và đau ở đây.', pron: '토이 비 쏫 바 다우 어 더이' },
          th: { text: 'มีไข้และปวดตรงนี้ครับ/ค่ะ', pron: '미 카이 래 뿌앗 뜨롱니 크랍/카' }
        },
        {
          id: 'med-insurance', ko: '여행자보험 청구용 진단서와 영수증이 필요합니다.',
          en: { text: 'I need a medical certificate and receipts for my travel insurance claim.', pron: '아이 니드 어 메디컬 서티피킷 앤드 리시츠 포 마이 트래블 인슈런스 클레임' },
          ja: { text: '旅行保険の請求に、診断書と領収書が必要です。', pron: '료코오 혼켄노 세이큐우니, 신단쇼토 료오슈우쇼가 히츠요오데스' },
          zh: { text: '我需要用于旅行保险理赔的诊断书和收据。', pron: '워 쉬야오 용위 뤼싱 바오시엔 리페이 더 전돤수 워 셔우쥐' },
          vi: { text: 'Tôi cần giấy chẩn đoán và hóa đơn để làm bảo hiểm du lịch.', pron: '토이 껀 저이 쩐 돤 바 호아 던 데 남 바오 히엠 주 릭' },
          th: { text: 'ต้องใช้ใบรับรองแพทย์และใบเสร็จสำหรับเคลมประกันการเดินทางครับ/ค่ะ', pron: '떵 차이 바이랍컹 패탯 래 바이쎗 쌈랍 클렘 쁘라깐 깐떠인탕 크랍/카' }
        },
        {
          id: 'med-pharmacy', ko: '처방전 없이 살 수 있는 약이 있나요?',
          en: { text: 'Do you have any medicine I can buy without a prescription?', pron: '두 유 해브 애니 메디신 아이 캔 바이 위드아웃 어 프리스크립션' },
          ja: { text: '処方箋なしで買える薬はありますか。', pron: '쇼호오센 나시데 카에루 쿠스리와 아리마스카' },
          zh: { text: '有不用处方就能买的药吗？', pron: '요우 부용 츄팡 쥐우 넝 마이더 야오 마' },
          vi: { text: 'Có loại thuốc nào mua không cần đơn không?', pron: '꺼 로아이 트윽 나오 무아 컴 껀 던 컴' },
          th: { text: 'มียาที่ซื้อได้โดยไม่ต้องมีใบสั่งแพทย์ไหมครับ/ค่ะ', pron: '미 야 티 쓰 다이 도이 마이 떵 미 바이쌍 패탯 마이 크랍/카' }
        },
        {
          id: 'med-interpreter', ko: '한국어 통역을 부탁할 수 있을까요?',
          en: { text: 'Could I have a Korean interpreter, please?', pron: '쿠드 아이 해브 어 코리안 인터프리터, 플리즈' },
          ja: { text: '韓国語の通訳をお願いできますか。', pron: '칸코쿠고노 츠우야쿠오 오네가이 데키마스카' },
          zh: { text: '可以请一位韩语翻译吗？', pron: '커이 칭 워이 한위 판이 마' },
          vi: { text: 'Có thể nhờ phiên dịch tiếng Hàn không?', pron: '꺼 테 너 피엔 딕 띠엥 한 컴' },
          th: { text: 'ขอล่ามภาษาเกาหลีได้ไหมครับ/ค่ะ', pron: '커 람 파사 까오리 다이 마이 크랍/카' }
        }
      ]
    },
    {
      id: 'card',
      label: '카드 분실·도난',
      summary: '카드를 잃어버렸을 때 — 카드사에 즉시 사용 정지를 요청하고, 도난이면 경찰 신고서를 받으세요.',
      steps: [
        '카드사 앱 또는 해외 상담 번호로 바로 분실신고·사용 정지를 요청하세요.',
        '도난이면 경찰서에서 신고서를 받으세요.',
        '최근 결제 내역을 확인하고 부정 사용이 보이면 이의제기하세요.',
        '대체 카드·긴급 현금 지원과 여행자보험 보장 여부를 확인하세요.'
      ],
      checklist: [
        { id: 'card-report', label: '카드사 분실신고 접수번호·일시', note: '신고 일시와 접수 번호를 메모해 두세요.' },
        { id: 'card-police', label: '경찰 신고서(도난·분실 신고 사본)', note: '도난 사실을 증명하는 서류입니다.' },
        { id: 'card-history', label: '최근 부정 사용 의심 내역·명세서 캡처', note: '이의제기와 보험 청구에 사용합니다.' },
        { id: 'card-id', label: '신분증(여권 또는 사본)', note: '본인 확인에 필요합니다.' },
        { id: 'card-replace', label: '대체 카드·긴급 현금 지원 안내 확인', note: '카드사·카드 네트워크에 따라 지원 방법이 다릅니다.' },
        { id: 'card-insurance', label: '여행자보험 휴대품 손해(도난) 특약 확인', note: '현금·카드 도난 보장 여부는 약관에 따라 다릅니다.' },
        { id: 'card-block', label: '카드사 앱에서 해외 사용 차단·재발급 요청', note: '정지 후 재발급까지 걸리는 시간을 확인하세요.' }
      ],
      phrases: [
        {
          id: 'card-block', ko: '카드를 잃어버렸습니다. 이 카드를 정지해 주세요.',
          en: { text: 'I lost my card. Please block this card.', pron: '아이 로스트 마이 카드. 플리즈 블락 디스 카드' },
          ja: { text: 'カードをなくしました。このカードを停止してください。', pron: '카아도오 나쿠시마시타. 코노 카아도오 테이시 시테 쿠다사이' },
          zh: { text: '我的卡丢了。请把这张卡停掉。', pron: '워더 카 디우러. 칭 빠 쩌장 카 팅다오' },
          vi: { text: 'Tôi bị mất thẻ. Làm ơn khóa thẻ này.', pron: '토이 비 멋 테. 람언 콰 테 나이' },
          th: { text: 'บัตรหาย โปรดอายัดบัตรนี้ครับ/ค่ะ', pron: '밧 하이 프로드 아얏 밧 니 크랍/카' }
        },
        {
          id: 'card-stolen', ko: '카드를 도난당했습니다. 경찰 신고서를 받고 싶어요.',
          en: { text: 'My card was stolen. I want to file a police report.', pron: '마이 카드 워즈 스톨른. 아이 원트 투 파일 어 폴리스 리포트' },
          ja: { text: 'カードを盗まれました。警察に届け出たいです。', pron: '카아도오 누스마레마시타. 케이사츠니 토도케데타이데스' },
          zh: { text: '我的卡被偷了。我想报警。', pron: '워더 카 베이 토우러. 워 샹 빠오징' },
          vi: { text: 'Thẻ của tôi bị đánh cắp. Tôi muốn báo cảnh sát.', pron: '테 꾸어 토이 비 다인 깝. 토이 무온 바오 깐삿' },
          th: { text: 'บัตรของฉันถูกขโมย อยากแจ้งความครับ/ค่ะ', pron: '밧 콩짠 뚝 카모이 야크 째엥콰암 크랍/카' }
        },
        {
          id: 'card-history', ko: '최근 결제 내역을 확인하고 싶습니다.',
          en: { text: "I'd like to check my recent transactions.", pron: '아이드 라이크 투 쳇 마이 리센트 트랜잭션즈' },
          ja: { text: '最近の利用明細を確認したいです。', pron: '사이킨노 리요오 메이사이오 카쿠닌 시타이데스' },
          zh: { text: '我想查看最近的消费记录。', pron: '워 샹 차칸 쭈이진더 샤오페이 찔루' },
          vi: { text: 'Tôi muốn kiểm tra lịch sử giao dịch gần đây.', pron: '토이 무온 끼엠 짜 릭 쓰 지아오 딕 껀 더이' },
          th: { text: 'ขอดูรายการใช้งานล่าสุดครับ/ค่ะ', pron: '커 두 라이깐 차이응안 라쑷 크랍/카' }
        },
        {
          id: 'card-cash', ko: '대체 카드나 긴급 현금을 받을 방법이 있나요?',
          en: { text: 'Is there a way to get a replacement card or emergency cash?', pron: '이즈 데어 어 웨이 투 겟 어 리플레이스먼트 카드 오어 이머전시 캐시' },
          ja: { text: '代わりのカードか緊急の現金を受け取る方法はありますか。', pron: '카와리노 카아도카 킨큐우노 겐킨오 우케토루 호오호오와 아리마스카' },
          zh: { text: '可以有补办卡或紧急现金的办法吗？', pron: '커이 요우 부반카 훠 진지 시엔진더 반파 마' },
          vi: { text: 'Có cách nào để nhận thẻ thay thế hoặc tiền mặt khẩn cấp không?', pron: '꺼 깍 나오 데 년 테 타이 테 홱 띠엔 맛 컨껍 컴' },
          th: { text: 'มีวิธีรับบัตรใหม่หรือเงินสดฉุกเฉินไหมครับ/ค่ะ', pron: '미 위티 랍 밧 마이 르어 응언솟 축껀 마이 크랍/카' }
        },
        {
          id: 'card-contact', ko: '카드사에 연락하는 방법을 알려 주세요.',
          en: { text: 'How do I contact my card company?', pron: '하우 두 아이 컨택트 마이 카드 컴퍼니' },
          ja: { text: 'カード会社に連絡する方法を教えてください。', pron: '카아도가이샤니 렌라쿠스루 호오호오오 오시에테 쿠다사이' },
          zh: { text: '请告诉我怎么联系发卡行。', pron: '칭 까오쑤 워 쩐머 롄시 파카항' },
          vi: { text: 'Làm ơn chỉ cách liên lạc với ngân hàng phát hành thẻ.', pron: '람언 찌 깍 리엔 락 버이 응언항 팟한 테' },
          th: { text: 'ขอวิธีติดต่อบริษัทบัตรครับ/ค่ะ', pron: '커 위티 띳또 버릿싿 밧 크랍/카' }
        }
      ]
    },
    {
      id: 'flight',
      label: '항공편 결항·탑승거부',
      summary: '결항·탑승거부를 당했을 때 — 대체편과 확인서를 먼저 받고, 보상·숙소·식사 절차를 확인하세요.',
      steps: [
        '항공사 카운터 또는 앱에서 대체편 재예약이나 환불을 먼저 요청하세요.',
        '지연·결항 확인서와 탑승 거부 사유서를 서면으로 요청하세요.',
        '숙소·식사·교통 영수증을 모으고 항공사가 안내한 비용 범위를 확인하세요.',
        '보험사·1372 소비자상담센터·EU261(해당 시) 청구 절차를 확인하세요.'
      ],
      checklist: [
        { id: 'fl-cert', label: '지연·결항 확인서', note: '항공사 카운터·앱에서 받아 두세요. 보험·보상 청구의 기본 서류입니다.' },
        { id: 'fl-ticket', label: '탑승권(예약 확인증)·탑승 거부 통지서', note: '탑승 거부를 당하면 사유를 서면으로 요청하세요.' },
        { id: 'fl-rebook', label: '대체편 예약·탑승권 또는 환불 접수증', note: '재예약·환불 처리 결과를 확인하세요.' },
        { id: 'fl-receipt', label: '숙박·식사·교통 영수증', note: '항공사·공항이 안내한 비용 범위에서 지출하고 영수증 원본을 보관하세요.' },
        { id: 'fl-insurance', label: '여행자보험 항공기 지연 특약 확인', note: '지연 시간 기준과 면책 사유(기상 악화 등)는 약관을 확인하세요.' },
        { id: 'fl-eu261', label: 'EU261 보상 대상 여부 확인', note: 'EU/EEA 출발편 또는 EU/EEA 항공사 도착편이 3시간 이상 지연·결항이면 거리별 €250·€400·€600을 청구할 수 있습니다.' },
        { id: 'fl-consumer', label: '소비자분쟁해결기준·1372 소비자상담센터 확인', note: '국내선·국제선 보상 기준은 소비자분쟁해결기준과 항공교통이용자 보호기준을 확인하세요.' }
      ],
      phrases: [
        {
          id: 'fl-cancel', ko: '항공편이 결항되었습니다. 대체 항공편을 예약하고 싶습니다.',
          en: { text: "My flight was cancelled. I'd like to rebook the next available flight.", pron: '마이 플라이트 워즈 캔슬드. 아이드 라이크 투 리북 더 넥스트 어베일러블 플라이트' },
          ja: { text: 'フライトが欠航になりました。代替便を予約したいです。', pron: '후라이토가 켁코오니 나리마시타. 다이타이빈오 요야쿠 시타이데스' },
          zh: { text: '我的航班取消了。我想改签下一班飞机。', pron: '워더 항반 취샤오러. 워 샹 까이치엔 시아이빤 페이지' },
          vi: { text: 'Chuyến bay của tôi bị hủy. Tôi muốn đặt chuyến bay thay thế.', pron: '쭈옌 바이 꾸어 토이 비 후이. 토이 무온 닷 쭈옌 바이 타이 테' },
          th: { text: 'เที่ยวบินของฉันถูกยกเลิก ขอจองเที่ยวบินใหม่ครับ/ค่ะ', pron: '티아우빈 콩짠 뚝 욕릭 커 쫑 티아우빈 마이 크랍/카' }
        },
        {
          id: 'fl-letter', ko: '결항(지연) 확인서를 받을 수 있을까요?',
          en: { text: 'Could I get a cancellation (delay) certificate?', pron: '쿠드 아이 겟 어 캔슬레이션 딜레이 서티피킷' },
          ja: { text: '欠航（遅延）証明書をもらえますか。', pron: '켁코오(치엔) 쇼오메이쇼오오 모라에마스카' },
          zh: { text: '可以给我一份航班取消（延误）证明吗？', pron: '커이 게이 워 이펀 항반 취샤오(옌우) 정밍 마' },
          vi: { text: 'Tôi có thể xin giấy xác nhận chuyến bay bị hủy (trễ) không?', pron: '토이 꺼 테 신 저이 싹년 쭈옌 바이 비 후이 (쩨) 컴' },
          th: { text: 'ขอใบรับรองการยกเลิก (ล่าช้า) ของเที่ยวบินได้ไหมครับ/ค่ะ', pron: '커 바이랍컹 깐 욕릭 (라차오) 콩 티아우빈 다이 마이 크랍/카' }
        },
        {
          id: 'fl-denied', ko: '탑승을 거부당했습니다. 사유를 서면으로 받을 수 있나요?',
          en: { text: 'I was denied boarding. Could I get the reason in writing?', pron: '아이 워즈 디나인드 보딩. 쿠드 아이 겟 더 리즌 인 라이팅' },
          ja: { text: '搭乗を拒否されました。理由を書面でもらえますか。', pron: '토오죠오오 쿄히사레마시타. 리유우오 쇼멘데 모라에마스카' },
          zh: { text: '我被拒绝登机了。可以给我书面理由吗？', pron: '워 베이 쥐쥐에 덩지러. 커이 게이 워 수미엔 리여우 마' },
          vi: { text: 'Tôi bị từ chối lên máy bay. Tôi có thể xin lý do bằng văn bản không?', pron: '토이 비 뜨 쩌이 렌 마이 바이. 토이 꺼 테 신 리 도 방 반 컴' },
          th: { text: 'ถูกปฏิเสธการขึ้นเครื่อง ขอเหตุผลเป็นลายลักษณ์อักษรได้ไหมครับ/ค่ะ', pron: '뚝 빠띠쎗 깐 큰크르엉 커 헷폰 뻰 라이락싸나억싹 다이 마이 크랍/카' }
        },
        {
          id: 'fl-comp', ko: '보상금과 숙소·식사 제공 절차를 알려 주세요.',
          en: { text: 'What is the process for compensation and hotel or meal vouchers?', pron: '왓 이즈 더 프로세스 포 컴펜세이션 앤드 호텔 오어 밀 바우처즈' },
          ja: { text: '補償と宿泊・食事の提供について教えてください。', pron: '호쇼오토 슈쿠하쿠 쇼쿠지노 테이쿄오니 츠이테 오시에테 쿠다사이' },
          zh: { text: '请告诉我赔偿和住宿、餐饮安排的流程。', pron: '칭 까오쑤 워 페이창 워 쭈쑤, 찬인 안파이더 류청' },
          vi: { text: 'Xin cho tôi biết thủ tục bồi thường và bố trí khách sạn, bữa ăn.', pron: '신 쩌 토이 비엣 투 툭 보이 트엉 바 보 찌 깍 싼, 브어 안' },
          th: { text: 'ขอบอกขั้นตอนการชดเชยและที่พัก อาหารครับ/ค่ะ', pron: '커 벅 큰떤 깐 촛처이 래 티팍 아한 크랍/카' }
        },
        {
          id: 'fl-voucher', ko: '다음 항공편이 언제인지, 새 탑승권을 받을 수 있는지 알려 주세요.',
          en: { text: 'When is the next flight, and can I get a new boarding pass?', pron: '웬 이즈 더 넥스트 플라이트, 앤드 캔 아이 겟 어 뉴 보딩 패스' },
          ja: { text: '次の便はいつですか。新しい搭乗券をもらえますか。', pron: '츠기노 빈와 이츠데스카. 아타라시이 토오죠오켄오 모라에마스카' },
          zh: { text: '下一班飞机是什么时候？可以给我新的登机牌吗？', pron: '시아이빤 페이지 스 션머 스허우. 커이 게이 워 신더 덩지파이 마' },
          vi: { text: 'Chuyến bay tiếp theo là khi nào, và tôi có thể nhận thẻ lên máy bay mới không?', pron: '쭈옌 바이 띱 테오 라 키 나오, 바 토이 꺼 테 냔 테 렌 마이 바이 머이 컴' },
          th: { text: 'เที่ยวบินถัดไปคือเมื่อไหร่ และขอบัตรผ่านขึ้นเครื่องใหม่ได้ไหมครับ/ค่ะ', pron: '티아우빈 탓빠이 크르 므어라이 래 커 밧 파안 큰크르엉 마이 다이 마이 크랍/카' }
        }
      ]
    }
  ];

  /* --------------------------------------------------------------- 도우미 */
  function langById(id) {
    for (var i = 0; i < LANGUAGES.length; i++) if (LANGUAGES[i].id === id) return LANGUAGES[i];
    return null;
  }
  function situationById(id) {
    for (var i = 0; i < SITUATIONS.length; i++) if (SITUATIONS[i].id === id) return SITUATIONS[i];
    return null;
  }
  function phraseById(id) {
    for (var s = 0; s < SITUATIONS.length; s++) {
      var list = SITUATIONS[s].phrases;
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    }
    return null;
  }

  function translation(phraseId, langId) {
    var p = phraseById(phraseId);
    if (!p) return null;
    var tr = p[langId];
    if (!tr || !tr.text || !tr.pron) return null;
    return tr;
  }

  function phrasesFor(situationId, langId) {
    var sit = situationById(situationId);
    if (!sit) return [];
    var out = [];
    for (var i = 0; i < sit.phrases.length; i++) {
      var tr = sit.phrases[i][langId];
      if (tr) out.push({ id: sit.phrases[i].id, ko: sit.phrases[i].ko, text: tr.text, pron: tr.pron });
    }
    return out;
  }

  function isLang(id) { return !!langById(id); }
  function isSituation(id) { return !!situationById(id); }

  /* 복사·메모용 텍스트: 현재 상황·언어의 문장 + 대처 순서 + 증빙 체크리스트 + 영사콜센터 */
  function copyText(situationId, langId) {
    var sit = situationById(situationId);
    var lang = langById(langId);
    if (!sit || !lang) return '';
    var lines = [];
    lines.push('[에어픽 현장 대처 문구] ' + sit.label + ' · ' + lang.label + ' (' + lang.native + ')');
    lines.push(sit.summary);
    lines.push('');
    lines.push('■ 현장에서 보여 주거나 따라 읽기');
    for (var i = 0; i < sit.phrases.length; i++) {
      var p = sit.phrases[i], tr = p[langId];
      if (!tr) continue;
      lines.push((i + 1) + '. ' + p.ko);
      lines.push('   ' + tr.text);
      lines.push('   [한글 발음] ' + tr.pron);
    }
    lines.push('');
    lines.push('■ 현장 대처 순서');
    for (var s = 0; s < sit.steps.length; s++) lines.push('  ' + (s + 1) + ') ' + sit.steps[s]);
    lines.push('');
    lines.push('■ 현장 증빙 체크리스트');
    for (var c = 0; c < sit.checklist.length; c++) lines.push('  □ ' + sit.checklist[c].label + (sit.checklist[c].note ? ' — ' + sit.checklist[c].note : ''));
    lines.push('');
    lines.push('■ 외교부 영사콜센터 (24시간, 한국어): ' + CONSULAR_PHONE);
    lines.push('현지 긴급번호: ' + (lang.emergencyNote || ''));
    lines.push('기준일 ' + UPDATED + ' · 에어픽 여행 도구 travel.html#emergency-phrase');
    return lines.join('\n');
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
    var best = null, partial = null;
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
    try { if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem(key, value); } catch (err) { /* 무시 */ }
  }

  var api = {
    UPDATED: UPDATED,
    SIT_KEY: SIT_KEY,
    LANG_KEY: LANG_KEY,
    CONSULAR_PHONE: CONSULAR_PHONE,
    CONSULAR_TEL: CONSULAR_TEL,
    CONSULAR_URL: CONSULAR_URL,
    LANGUAGES: LANGUAGES,
    SITUATIONS: SITUATIONS,
    langById: langById,
    situationById: situationById,
    phraseById: phraseById,
    translation: translation,
    phrasesFor: phrasesFor,
    copyText: copyText,
    speechSupported: speechSupported,
    pickVoice: pickVoice,
    loadChoice: loadChoice,
    saveChoice: saveChoice
  };
  g.EmergencyPhrase = api;

  /* ============================================================ 화면 연결 */
  var state = { situation: 'baggage', lang: 'en' };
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
    var box = el('ep-voice-status');
    if (!box) return;
    if (statusTimer) { clearTimeout(statusTimer); statusTimer = null; }
    box.textContent = message || '';
    box.hidden = !message;
    if (message) statusTimer = setTimeout(function () { box.hidden = true; }, 6000);
  }

  function setCopyStatus(message) {
    var box = el('ep-copy-status');
    if (!box) return;
    box.textContent = message || '';
    if (message) setTimeout(function () { if (box.textContent === message) box.textContent = ''; }, 6000);
  }

  function renderSits() {
    var box = el('ep-sits');
    if (!box) return;
    box.innerHTML = SITUATIONS.map(function (s) {
      var on = state.situation === s.id;
      return '<button type="button" class="chip chip--filter" role="radio" data-ep-sit="' + esc(s.id) + '"' +
        ' aria-checked="' + (on ? 'true' : 'false') + '">' + esc(s.label) +
        '<span class="chip__n">' + s.phrases.length + '</span></button>';
    }).join('');
  }

  function renderLangs() {
    var box = el('ep-langs');
    if (!box) return;
    box.innerHTML = LANGUAGES.map(function (l) {
      var on = state.lang === l.id;
      return '<button type="button" class="chip chip--filter" role="radio" data-ep-lang="' + esc(l.id) + '"' +
        ' aria-checked="' + (on ? 'true' : 'false') + '">' + esc(l.label) + '</button>';
    }).join('');
  }

  function cardHtml(p, lang) {
    var tr = p[state.lang];
    if (!tr) return '';
    return '<article class="pb__card ep__card" role="listitem" data-ep-id="' + esc(p.id) + '">' +
      '<div class="pb__card-body">' +
        '<p class="pb__ko">' + esc(p.ko) + '</p>' +
        '<p class="pb__native" lang="' + esc(lang.htmlLang) + '">' + esc(tr.text) + '</p>' +
        '<p class="pb__pron"><span class="pb__pron-k">한글 발음</span>' + esc(tr.pron) + '</p>' +
      '</div>' +
      '<div class="pb__actions">' +
        '<button type="button" class="pb__btn pb__btn--play" data-ep-play="' + esc(p.id) + '" aria-label="' + esc(p.ko) + ' ' + esc(lang.label) + '로 듣기">들려주기</button>' +
        '<button type="button" class="pb__btn" data-ep-big="' + esc(p.id) + '" aria-label="' + esc(p.ko) + ' 크게 보기">크게 보기</button>' +
      '</div>' +
    '</article>';
  }

  function renderPanel() {
    var sit = situationById(state.situation);
    var lang = langById(state.lang);
    if (!sit || !lang) return;

    var box = el('ep-phrases');
    if (box) box.innerHTML = sit.phrases.map(function (p) { return cardHtml(p, lang); }).join('');

    var count = el('ep-count');
    if (count) {
      count.textContent = sit.label + ' · ' + lang.label + ' ' + sit.phrases.length + '문장 · ' +
        sit.checklist.length + '개 증빙 항목 · 기준일 ' + UPDATED;
    }

    var intro = el('ep-intro');
    if (intro) intro.textContent = sit.summary;

    var steps = el('ep-steps');
    if (steps) steps.innerHTML = sit.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');

    var list = el('ep-checklist');
    if (list) {
      list.innerHTML = sit.checklist.map(function (c) {
        return '<li class="ep__check"><strong>' + esc(c.label) + '</strong>' +
          (c.note ? '<span>' + esc(c.note) + '</span>' : '') + '</li>';
      }).join('');
    }

    var localNum = el('ep-local-num');
    if (localNum) localNum.textContent = '현지 긴급번호 (' + lang.label + ' 사용 국가 기준): ' + lang.emergencyNote;

    var note = el('ep-lang-note');
    if (note) note.textContent = lang.label + ' (' + lang.native + ') · ' + lang.speech + ' — ' + lang.note;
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
      if (voice) setStatus(lang.label + ' 음성으로 재생합니다 · ' + tr.text);
      else setStatus(lang.label + ' 음성으로 재생을 시도합니다. 소리가 안 들리면 기기에 ' + lang.label + ' 음성 엔진이 없는 것입니다.');
    } catch (err) {
      setStatus('음성을 재생하지 못했습니다. 이 브라우저에서는 한글 발음을 참고해 주세요.');
    }
  }

  function openModal(phraseId) {
    var modal = el('ep-modal');
    var p = phraseById(phraseId);
    var lang = langById(state.lang);
    var tr = translation(phraseId, state.lang);
    if (!modal || !p || !lang || !tr) return;
    modalId = phraseId;
    lastFocus = document.activeElement;
    var mLang = el('ep-modal-lang');
    var mText = el('ep-modal-text');
    var mPron = el('ep-modal-pron');
    var mKo = el('ep-modal-ko');
    if (mLang) mLang.textContent = lang.label + ' · ' + lang.native;
    if (mText) { mText.textContent = tr.text; mText.setAttribute('lang', lang.htmlLang); }
    if (mPron) mPron.textContent = '한글 발음 · ' + tr.pron;
    if (mKo) mKo.textContent = p.ko;
    modal.hidden = false;
    document.body.classList.add('pb-modal-open');
    var close = modal.querySelector ? modal.querySelector('[data-ep-close]') : null;
    if (close && close.focus) close.focus();
  }

  function closeModal() {
    var modal = el('ep-modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modalId = '';
    document.body.classList.remove('pb-modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    lastFocus = null;
  }

  function copyAll() {
    var text = copyText(state.situation, state.lang);
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        setCopyStatus(ok ? '현재 상황의 문구·체크리스트를 복사했습니다.' : '복사하지 못했습니다. 브라우저 주소창에서 허용 여부를 확인해 주세요.');
      } catch (err) {
        setCopyStatus('복사하지 못했습니다. 문장을 길게 눌러 직접 복사해 주세요.');
      }
    }
    if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        setCopyStatus('현재 상황의 문구·체크리스트를 복사했습니다.');
      }, fallback);
    } else {
      fallback();
    }
  }

  function shareAll() {
    var text = copyText(state.situation, state.lang);
    if (!text) return;
    function done(result) {
      setCopyStatus(result === 'shared' ? '공유 창을 열었습니다.'
        : result === 'cancel' ? '공유를 취소했습니다.'
        : result === 'copied' ? '현재 상황의 문구·체크리스트를 복사했습니다.'
        : '복사하지 못했습니다. 문장을 길게 눌러 직접 복사해 주세요.');
    }
    if (g.AirPickShare && g.AirPickShare.shareResult) {
      g.AirPickShare.shareResult({ title: '에어픽 해외 현장 대처 문구', text: text }, done);
    } else if (g.AirPickShare && g.AirPickShare.copyText) {
      g.AirPickShare.copyText(text, function (ok) { done(ok ? 'copied' : 'failed'); });
    } else if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done('copied'); }, function () { done('failed'); });
    } else {
      done('failed');
    }
  }

  function init() {
    var list = el('ep-phrases');
    if (!list) return;

    state.situation = loadChoice(SIT_KEY, 'baggage', isSituation);
    state.lang = loadChoice(LANG_KEY, 'en', isLang);

    renderSits();
    renderLangs();
    renderPanel();

    var sits = el('ep-sits');
    if (sits) {
      sits.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== sits && !(target.getAttribute && target.getAttribute('data-ep-sit'))) target = target.parentNode;
        if (!target || target === sits) return;
        var id = target.getAttribute('data-ep-sit');
        if (!isSituation(id) || id === state.situation) return;
        state.situation = id;
        saveChoice(SIT_KEY, id);
        stopSpeech();
        closeModal();
        setStatus('');
        setCopyStatus('');
        renderSits();
        renderPanel();
      });
    }

    var langs = el('ep-langs');
    if (langs) {
      langs.addEventListener('click', function (event) {
        var target = event.target;
        while (target && target !== langs && !(target.getAttribute && target.getAttribute('data-ep-lang'))) target = target.parentNode;
        if (!target || target === langs) return;
        var id = target.getAttribute('data-ep-lang');
        if (!isLang(id) || id === state.lang) return;
        state.lang = id;
        saveChoice(LANG_KEY, id);
        stopSpeech();
        closeModal();
        setStatus('');
        setCopyStatus('');
        renderLangs();
        renderPanel();
      });
    }

    list.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== list && !(target.getAttribute && (target.getAttribute('data-ep-play') || target.getAttribute('data-ep-big')))) target = target.parentNode;
      if (!target || target === list) return;
      var playId = target.getAttribute('data-ep-play');
      if (playId) { speak(playId); return; }
      var bigId = target.getAttribute('data-ep-big');
      if (bigId) openModal(bigId);
    });

    var modal = el('ep-modal');
    if (modal) {
      modal.addEventListener('click', function (event) {
        var target = event.target;
        if (target && target.getAttribute && target.getAttribute('id') === 'ep-modal-play') {
          if (modalId) speak(modalId);
          return;
        }
        if (target && target.getAttribute && (target.getAttribute('data-ep-close') !== null || target.getAttribute('id') === 'ep-modal')) {
          closeModal();
        }
      });
    }

    var copyBtn = el('ep-copy');
    if (copyBtn) copyBtn.addEventListener('click', copyAll);
    var shareBtn = el('ep-share');
    if (shareBtn) shareBtn.addEventListener('click', shareAll);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && modalId) closeModal();
    });
  }

  api.copyAll = copyAll;
  api.shareAll = shareAll;
  g.EmergencyPhraseUI = { init: init, state: state, speak: speak, openModal: openModal, closeModal: closeModal, copyAll: copyAll, shareAll: shareAll };

  if (typeof document !== 'undefined' && document.getElementById) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
