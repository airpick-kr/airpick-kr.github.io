/* =========================================================================
   에어픽(AirPick) — 여행 제휴(클룩·아고다·트립닷컴) 설정
   -------------------------------------------------------------------------
   ★ 기본값은 전부 꺼짐입니다(enabled: false, 빈 ID). 이 상태에서는
     travel-affiliate.js 가 아무 DOM 도 만들지 않아 화면·높이·CLS 변화가 0 입니다.

   ★ 제휴 승인과 추적 링크 발급을 받은 뒤에만 값을 채우세요.
     - 먼저 아래 enabled 를 true 로
     - 해당 파트너의 enabled 를 true 로
     - id(또는 포털에서 받은 추적 링크 url)를 채웁니다.
     승인 전에 가짜 ID·미승인 링크를 넣지 마세요 (공정위 표시광고·제휴 계약 위반).

   파트너별로 채울 값
     klook : id  ← 클룩 제휴 포털 > My Account > 사이트별 Affiliate ID (AID, 숫자)
                   자동 링크: https://www.klook.com/ko/?aid=<id>
     agoda : id  ← 아고다 파트너 센터 > Manage Your Sites 의 CID (Site ID)
                   자동 링크: https://www.agoda.com/?cid=<id>
     trip  : aid + sid ← 트립닷컴 Account > Manage My Sites 의 AID(Allianceid) 와 SID
                   자동 링크: https://www.trip.com/?Allianceid=<aid>&SID=<sid>
   · 포털에서 페이지별 추적 링크를 직접 받았다면 url 에 그 주소를 그대로 붙여넣으면
     자동 조립 대신 그 링크를 그대로 씁니다(https:// 로 시작해야 함).
   · 문서: downloads/airpick-travel-affiliate-2026-12-24/SETUP_GUIDE.md
   ========================================================================= */
var AFFILIATE_CONFIG = {
  enabled: false,   // 전체 스위치 — 배포 상태에서는 반드시 false

  /* 공정위 추천·보증 등에 관한 표시·광고 심사지침에 맞춘 고지문.
     {partners} 자리에 실제로 노출되는 파트너 이름이 들어갑니다. 비워 두면 기본 문구 사용. */
  disclosure: '',

  partners: {
    klook: {
      enabled: false,
      id: '',    // 예) '12345'
      url: ''    // (선택) 포털에서 받은 추적 링크를 그대로 쓸 때만 입력
    },
    agoda: {
      enabled: false,
      id: '',    // 예) '1234567'
      url: ''
    },
    trip: {
      enabled: false,
      aid: '',   // Allianceid
      sid: '',   // SID
      url: ''
    }
  },

  /* 23차 — 전용 도구 페이지별 '준비물 추천' 상품 슬롯(준비만, 꺼짐).
     · 지금은 productSlots.enabled = false 이고 items[].url 이 비어 있어 화면에 아무것도 그리지 않습니다.
     · 상품 제휴(쿠팡 파트너스 등) 추적 링크를 받으면 items[].url 에 https 링크를 넣고
       productSlots.enabled = true, 맨 위 enabled 도 true 로 바꾸면 travel-affiliate.js 가
       section.promo 앞에 공정위 고지문과 함께 .trip-aff--products 로 노출합니다.
     · 승인 전에 가짜 링크를 넣지 마세요. */
  productSlots: {
    enabled: false,
    pages: {
      'infant-child-fare': {
        title: '아이와의 여행 준비물',
        items: [
          { key: 'stroller', label: '유아 휴대용 유모차 (기내 반입 세 변 합 115cm 이하)', note: '항공사별 기내 반입 기준 확인', url: '' },
          { key: 'carseat', label: '카시트 (기내·위탁 기준 확인)', note: '항공사 좌석·위탁 기준 확인', url: '' },
          { key: 'earplug', label: '유아 귀마개 (기압·소음 보호)', note: '이륙·착륙 때 사용', url: '' }
        ]
      },
      'passport-issuance': {
        title: '여권 발급 전에 챙길 것들',
        items: [
          { key: 'passport-case', label: '여권 케이스', note: '여권·카드·탑승권 수납', url: '' },
          { key: 'photo-pouch', label: '여권 사진 보관 파우치', note: '여권용 사진(3.5×4.5cm) 여분 보관', url: '' },
          { key: 'passport-holder', label: '여권·탑승권 지갑', note: '출국 당일 한 손에', url: '' }
        ]
      }
    }
  }
};

if (typeof globalThis !== 'undefined') {
  globalThis.AFFILIATE_CONFIG = AFFILIATE_CONFIG;
}
