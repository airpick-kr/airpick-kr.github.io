/* =========================================================================
   에어픽(AirPick) · 국내공항 운항조회 — 사이트 설정
   -------------------------------------------------------------------------
   PROXY_URL
     Cloudflare Worker 프록시 주소를 넣으면 실시간 운항정보로 전환됩니다.
     예) PROXY_URL: 'https://airpick-api.your-name.workers.dev'
     비워 두면 샘플(미리보기) 모드로 동작하며, 화면 상단에 안내 배너가 표시됩니다.
     ※ data.go.kr 서비스키는 절대 이 파일에 넣지 마세요. Worker의 Secret으로만 보관합니다.

   SITE_URL
     canonical / Open Graph / sitemap.xml 에 쓰이는 배포 주소입니다.
     배포 주소가 정해지면 `python3 tools/set_site_url.py https://내주소` 로 한 번에 바꾸세요.
   ========================================================================= */
var CONFIG = {
  BRAND_NAME: '에어픽',
  BRAND_NAME_EN: 'AirPick',
  BRAND_TAGLINE: '국내공항 운항조회',

  SITE_URL: 'https://airpick-kr.github.io',
  CONTACT_EMAIL: 'ksakist4@gmail.com',

  /* 실시간 연동: Worker 주소가 비어 있으면 샘플 모드 */
  PROXY_URL: 'https://airpick-proxy.ksakist4.workers.dev',

  /* 조회 창(분). 현재 시각 기준 -60분 ~ +360분 구간의 항공편을 가져옵니다. */
  WINDOW_BEFORE_MIN: 60,
  WINDOW_AFTER_MIN: 360,

  /* 자동 새로고침 주기(ms). 0이면 자동 새로고침하지 않습니다. */
  REFRESH_MS: 60000,

  /* 프록시 요청 제한 시간(ms) */
  REQUEST_TIMEOUT_MS: 12000,

  /* 샘플 모드에서 반드시 그대로 노출되는 안내 문구 */
  DEMO_NOTICE: '현재는 화면 미리보기용 샘플 시간표입니다. 공공데이터포털(data.go.kr) API 키 연결 시 실시간 운항정보로 전환됩니다.'
};

if (typeof globalThis !== 'undefined') {
  globalThis.CONFIG = CONFIG;
}
