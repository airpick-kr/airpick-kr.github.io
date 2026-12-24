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
  }
};

if (typeof globalThis !== 'undefined') {
  globalThis.AFFILIATE_CONFIG = AFFILIATE_CONFIG;
}
