# 에어픽(AirPick) · 국내공항 운항조회

인천국제공항(제1·제2여객터미널), 김포, 김해·부산, 제주, 청주, 대구, 광주, 무안공항의
**출발·도착 시간과 편명**을 한 화면에서 조회하는 모바일 우선 정적 웹사이트입니다.
편명·항공사·도시 검색, 상태(정시·지연·결항·탑승) 필터, 터미널·탑승구·체크인 카운터·수하물 수취대·입국장 표시를 지원합니다.
예정 시각과 변경(예상) 시각이 **10분 이상** 다르면 예정 시각에 취소선을 치고 변경 시각과 ‘25분 지연’ 배지를 띄웁니다.
각 행의 📋 버튼으로 ‘[KE011] 인천 T2 · 19:40 출발 (예상 20:05) · 체크인 H01~H18 · 게이트 232’ 같은 **카톡 요약**을 바로 복사할 수 있습니다.
항공편을 📌 로 고정하면 화면 위 **내 항공편 추적** 카드에서 출발·도착까지 남은 시간(카운트다운)과 탑승구·체크인 카운터·운항 상태를 계속 볼 수 있고,
**출국 타임라인 역산기**에서 출발 시각만으로 공항 도착·수속 마감·탑승 시각을 거꾸로 계산합니다.
공항별 **권장 도착 시간**과 공항공사 공식 주차·출국장 혼잡도 페이지 바로가기를 함께 제공합니다.
운항표 위에는 현재 조회 결과의 **총 편수·정시·정상·지연·결항 요약 배지**와 정시율이 표시되고,
**도쿄·오사카·후쿠오카·방콕·다낭·타이베이·제주 인기 취항지 칩**을 누르면 해당 목적지 편만 즉시 걸러집니다.
`travel.html` 에는 **기내 반입 vs 위탁 수하물 금지물품 검색기(56개 품목 · 주제별 필터 · 핵심 주의 배지)**, **국가별 입국서류·비자 빠른 체크리스트(15개국 · D-Day 체크)**, **인천 T1·T2·김포·김해 공항 주차비 계산기**,
**취항지 환율·원화 환산기**, **최신 유류할증료 표(2026년 12월·2027년 1월)**, **주요 취항지 20곳의 실시간 현지 시각·시차·왕복 비행시간·비자/전자입국서류·전압·여권 유효기간 가이드**, **인천 T1·T2·김포 국내·국제선·김해 공항 편의시설 위치 가이드(73곳)**, **여행자보험 보장·항공권 취소수수료 체크기**, **세관·검역·상비약 체크(해외 7개국·한국 귀국 Q-CODE)**, **항공사별 터미널·셀프백드랍·공항 도착 시각 계산기(인천 T1·T2·김포 국제선 52곳)**, **해외여행 일별 예산·환전·트래블카드 배분 계산기**, **면세 한도 초과 관세·텍스리펀(VAT 환급) 계산기**, **시차 적응·수면 스케줄 플래너(도착지 21곳)**, **현장 대처·보상 청구 5개국어 문구 생성기(5상황 × 5개국어 · 증빙 체크리스트 · 영사콜센터)**, **경유·환승 시간 안전도 & 공항 밖 시내 나들이 판정기(경유 공항 12곳)**, **공항 라운지 카드·PP 손익 계산기 & 국내 공항 제휴 라운지 안내(인천 T1·T2·김포·김해 14곳)** 가 함께 있습니다.

- 문의: ksakist4@gmail.com
- 기술: 순수 HTML/CSS/JavaScript(빌드 도구 없음) + Cloudflare Worker 프록시 + 공공데이터포털(data.go.kr) 오픈API
- 배포: GitHub Pages 등 정적 호스팅 어디서나 동작

---

## 1. 지금은 '샘플(미리보기) 모드'입니다

`assets/config.js` 의 `PROXY_URL` 이 비어 있으면 **샘플 시간표**가 표시됩니다.

- 화면 상단에 다음 안내 배너가 고정으로 나옵니다:
  > 현재는 화면 미리보기용 샘플 시간표입니다. 공공데이터포털(data.go.kr) API 키 연결 시 실시간 운항정보로 전환됩니다.
- 모든 행에 `샘플` 태그가 붙고, 표 아래에 `샘플 데이터 · 실제 항공편과 무관` 이 표시됩니다.
- 샘플 시간은 현재 시각을 기준으로 만들어져 필터·검색 동작을 그대로 체험할 수 있습니다.

실시간 연동 후에는 배너가 사라지고 `인천국제공항공사 실시간 운항정보` / `한국공항공사 실시간 운항정보` 출처가 표시됩니다.
실시간 호출이 실패하면 **샘플로 자동 대체하면서 이유를 배너에 명시**합니다(실시간 데이터로 오인되지 않도록).

---

## 2. 폴더 구조

```
airport-flight-site/
├─ index.html                  운항 조회 화면 (검색·필터·운항표·공항 이용 안내·FAQ)
├─ guide.html                  공항 이용 가이드 (T1·T2, 스마트패스, 국내선, 반입 규정, 지연 대처)
├─ travel.html                 여행자 도구 (면세 계산기 · 수하물 규정 검색 · 입국서류 체크리스트 · 주차비 계산 · 환율 · 유류할증료 · 취항지 시차·입국서류 · 공항철도·심야버스)
├─ about.html                  사이트 소개 / 데이터 출처 / 광고·운영 원칙
├─ privacy.html                개인정보처리방침 (쿠키·로컬 저장소·AdSense 고지 포함)
├─ 404.html                    오류 페이지 (스타일 내장, 어느 경로에서도 동작)
├─ robots.txt / sitemap.xml    검색엔진 수집 설정
├─ assets/
│  ├─ style.css                디자인 (모바일 우선, 860px 이상 표 형태)
│  ├─ config.js                ★ PROXY_URL·브랜드·문의처·새로고침 주기
│  ├─ airports.js              공항 8곳 기준정보 + 항공사 코드표
│  ├─ terminals.js             항공사별 인천 T1·T2 / 김포 청사 기준정보 (기준일 2026-12-17)
│  ├─ flight-api.js            ★ API 응답 파서·정규화·요청 계획 (순수 로직)
│  ├─ sky-data.js              ★ 항로 지도 기준 데이터 (공항 151곳 좌표 · 세계 육지 윤곽)
│  ├─ sky-map.js               ★ 하늘길 라이브 항로 지도 (대권항로·예상 위치 계산 + SVG) · Flightradar24 링크
│  ├─ sample-data.js           샘플 시간표 (실제 항공편 아님)
│  ├─ timeline.js              ★ 출국 타임라인 역산 로직(순수 함수) + 화면 연결
│  ├─ app.js                   화면 상태·검색·필터·렌더링·요약 복사
│  ├─ travel.js                ★ 면세 한도 계산 로직(순수 함수) + 계산기 화면 연결
│  ├─ baggage.js               ★ 기내·위탁 수하물 50여 개 데이터·검색(순수 함수) + 화면 연결
│  ├─ parking.js               ★ 공항 주차 요금 계산(순수 함수) + 계산기 화면 연결
│  ├─ fx.js                    ★ 취항지 환율 파싱·환산(순수 함수) + open.er-api.com 연결
│  ├─ destinations.js          ★ 주요 취항지 20곳 시차(Intl·IANA 시간대)·비행시간·비자·전압·여권 기준 데이터 + 검색·지역 필터
│  ├─ entry-docs.js            ★ 국가별 입국서류·비자 체크리스트(15개국·필수 서류·D-Day 체크·럭키드로우) + 화면 연결
│  ├─ terminal-guide.js        ★ 인천 T1·T2·김포 국내·국제선·김해 공항 편의시설 위치 가이드(73곳·6분류) + 화면 연결
│  ├─ insurance-check.js       ★ 여행자보험 보장·항공권 취소수수료 체크기(권역·일수·동반자 추천) + 화면 연결
│  ├─ customs-quarantine.js    ★ 세관·검역·상비약 체크(해외 7개국 반입금지·의약품·한국 귀국 800달러·자진신고·Q-CODE) + 화면 연결
│  ├─ checkin-guide.js         ★ 항공사별 터미널·체크인 카운터·모바일 체크인·셀프백드랍·공항 도착·집 출발 시각 계산기 + 화면 연결
│  ├─ trip-budget.js           ★ 해외여행 일별 예산·환전·트래블카드 배분 계산기(여행지 10곳·스타일 3종·현금 비중) + 화면 연결
│  ├─ dutyfree-taxrefund.js    ★ 면세 한도($800) 초과 관세·텍스리펀(VAT 환급) 계산기(탭 A·B · 국가 9곳) + 화면 연결
│  ├─ jetlag-planner.js        ★ 시차 적응·수면 스케줄 플래너(출발지 5곳·도착지 21곳 · 동향/서향 판별 · 출발 2일 전~기내 수면~도착 후 3일 · 요약 복사) + 화면 연결
│  ├─ emergency-phrase.js      ★ 현장 대처·보상 청구 문구 생성기(수하물·여권·병원·카드·결항 5상황 × 5개국어 · 한글 발음·음성·크게 보기 · 증빙 체크리스트 · 영사콜센터) + 화면 연결
│  ├─ transit-layover.js       ★ 경유·환승 시간 안전도 & 공항 밖 시내 나들이 판정기(경유 공항 12곳 · 최소 권장 환승 시간 · 판정 배지 · 시내 왕복/무료 환승투어) + 화면 연결
│  ├─ lounge-card.js           ★ 공항 라운지 카드·PP 손익 계산기(왕복 1~12회 · 연 N회 무료/PP 무제한/전월실적/정가 결제 비교 · 본전 계산) & 국내 공항 제휴 라운지 14곳 + 화면 연결
│  ├─ weather.js               ★ 공항별 오늘 날씨(METAR) 해석·표시 + Iowa Environmental Mesonet 연결
│  ├─ favicon.svg / og-image.png
├─ worker/
│  ├─ cloudflare-worker.js     ★ CORS + 서비스키 보관 프록시
│  └─ wrangler.toml            배포 설정 (환경변수)
├─ tools/
│  ├─ set_site_url.py          배포 주소 일괄 변경
│  └─ make_og_image.py         OG 이미지 재생성 (도메인 변경 시)
└─ tests/
   ├─ verify_site.py           전체 검증 스크립트
   ├─ flight.test.js           파싱·필터·공동운항·핀·터미널 안내·시간 변경·요약 복사·Worker 단위 테스트 69건
   ├─ timeline.test.js         출국 타임라인 역산 단위 테스트 12건
   ├─ travel.test.js           면세 한도·간이세율·자진신고 감면·가산세 단위 테스트 25건
   ├─ baggage.test.js          수하물 데이터·검색 단위 테스트
   ├─ parking.test.js          인천·김포·김해 주차 요금·감면 단위 테스트
   ├─ fx.test.js               환율 파싱·원화 환산 단위 테스트
   ├─ destinations.test.js     취항지 데이터·지역 필터·검색·타임존(서머타임 포함) 단위 테스트
   ├─ board.test.js            운항 요약 배지·인기 취항지 필터 단위 테스트
   ├─ sky-map.test.js          항로 지도(대권거리·예상 위치·투영·FR24 링크) 단위 테스트
   ├─ weather.test.js          공항 날씨(METAR 해석·단위 변환·주의 배지·갱신 지연) 단위 테스트
   ├─ harness-stubs.js         quickjs 실행용 웹 API 스텁
   └─ fixtures/                IIAC·KAC 실제 응답 형태 픽스처
```

---

## 3. 로컬에서 보기

```bash
cd airport-flight-site
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000
```

`index.html` 을 파일로 직접 열어도 동작하지만(스크립트가 상대경로), 로컬 서버 사용을 권장합니다.

---

## 4. 실시간으로 전환하기 (3단계)

### 4-1. 공공데이터포털 활용신청

| 데이터 | data.go.kr | 인증키 발급 후 하루 호출 한도(개발계정) |
| --- | --- | --- |
| 인천국제공항공사_여객편 운항현황(다국어) | `15095093` | 1,000 |
| 한국공항공사_실시간 항공기 운항정보 조회_GW | `15158625` | 5,000 |
| (대안) 한국공항공사_항공기 운항정보(레거시) | `15000126` | 5,000 |

1. 위 데이터를 각각 **활용신청**합니다(개발단계는 자동승인).
2. 마이페이지 → 오픈API → 인증키에서 **일반 인증키(Decoding)** 값을 복사합니다.
   Encoding 키를 그대로 붙여 넣으려면 Worker 환경변수 `SERVICE_KEY_IS_ENCODED=true` 를 설정하세요.
3. 인증키는 **절대 `assets/config.js` 나 HTML 에 넣지 마세요.** 아래 Worker 의 Secret 으로만 등록합니다.

### 4-2. Cloudflare Worker 배포

```bash
cd airport-flight-site/worker
npm install -g wrangler
wrangler login

# 서비스키를 Secret 으로 등록 (파일에 남지 않습니다)
wrangler secret put DATA_GO_KR_SERVICE_KEY

wrangler deploy
# → https://airpick-api.<계정>.workers.dev 배포
```

`wrangler.toml` 환경변수

| 이름 | 기본값 | 설명 |
| --- | --- | --- |
| `KAC_MODE` | `gw` | `gw` = `apis.data.go.kr/B551178/flight-status`(권장) / `legacy` = `openapi.airport.co.kr/.../FlightStatusList` |
| `ALLOWED_ORIGIN` | `*` | 배포 후 실제 사이트 주소로 좁히세요 (예: `https://airpick-kr.github.io`) |
| `CACHE_TTL` | `45` | 업스트림 응답 캐시(초). 호출 한도 절약 |
| `FORECAST_CACHE_TTL` | `600` | 기상청 단기예보(`/forecast`) 캐시(초). 예보는 3시간마다 갱신 |
| `SERVICE_KEY_IS_ENCODED` | (없음) | `true` 면 인코딩된 키를 그대로 사용 |

동작 확인:

```bash
curl "https://airpick-api.<계정>.workers.dev/?airport=ICN&dir=dep&from=1200&to=1800"
# {"ok":true,"source":"iiac","body":{...},"cached":false,...}
curl "https://airpick-api.<계정>.workers.dev/?airport=GMP&dir=arr"
# {"ok":true,"source":"kac","mode":"gw",...}
curl "https://airpick-api.<계정>.workers.dev/forecast?airport=ICN"
# {"ok":true,"source":"kma-vilage","baseDate":"20261218","baseTime":"0500","items":[{"c":"TMP",...}],...}
```

`{"ok":false,"error":"MISSING_KEY"}` → Secret 미등록
`{"ok":false,"error":"BAD_AIRPORT"}` → 지원하지 않는 공항 코드
`{"ok":false,"error":"FORECAST_UNAVAILABLE","code":"30"}` → 기상청 단기예보 서비스에 키 미등록(활용신청 필요)

### 4-3. 사이트에 주소 연결

`assets/config.js`:

```js
PROXY_URL: 'https://airpick-api.<계정>.workers.dev',
```

저장 후 새로고침하면 배너가 사라지고 실시간 데이터가 표시됩니다(60초 자동 갱신).

---

## 5. 연동 API 정리

### 인천국제공항공사 (ICN)

- 출발: `https://apis.data.go.kr/B551177/StatusOfPassengerFlightsOdp/getPassengerDeparturesOdp`
- 도착: `https://apis.data.go.kr/B551177/StatusOfPassengerFlightsOdp/getPassengerArrivalsOdp`
- 파라미터: `serviceKey`(필), `from_time`(HHMM), `to_time`(HHMM), `airport`(상대 공항 IATA), `flight_id`, `airline`, `lang=K`, `type=json|xml`
- 주요 응답: `airline`, `flightId`, `scheduleDateTime`, `estimatedDateTime`, `airport`(도시명), `airportCode`, `cityCode`, `terminalId`(`P01`=T1, `P02`=탑승동(T1), `P03`=T2), `gatenumber`, `carousel`, `chkinrange`(체크인 카운터), `exitnumber`(입국장·출구), `remark`(출발/도착/지연/결항/회항/탑승중…), `codeshare`, `masterflightid`, 경유지 `firstopover`~`tenstopover`
- 방향별 제공 범위(2026-12-17 실측): **출발편**은 `chkinrange`·`gatenumber`(980편 중 976·978건), **도착편**은 `carousel`·`exitnumber`·`gatenumber`(933편 중 907·933·933건)가 내려옵니다. `carousel`·`exitnumber`는 출발편에 없습니다.
- `scheduleDateTime` 은 기본 조회에서 `HHMM`, 상세 조회에서 `YYYYMMDDHHMM` 이므로 **둘 다 처리**합니다.

### 한국공항공사 (ICN 제외 7개 공항)

1) **GW (기본값)** `KAC_MODE=gw`

- 출발: `https://apis.data.go.kr/B551178/flight-status/depart`
- 도착: `https://apis.data.go.kr/B551178/flight-status/arrival`
- 파라미터: `serviceKey`, `pageNo`, `numOfRows`, `searchday`(YYYYMMDD), `from_time`, `to_time`, `airport_code`(GMP/PUS/CJU/CJJ/TAE/KWJ/MWX), `flight_id`, `line`(D/I), `type=json`
- 2026-12 기준 두 경로 모두 응답 확인(`/departure` 가 아니라 **`/depart`** 입니다).
- 응답에는 탑승구·체크인 카운터·수하물 수취대 필드가 **없습니다**(공항공사 제공 범위). 그래서 이들 항목은 인천공항 편에서만 표시되고, 나머지 공항은 터미널·운항 상태 중심으로 보입니다.

2) **레거시** `KAC_MODE=legacy`

- `https://openapi.airport.co.kr/service/rest/FlightStatusList/getFlightStatusList`
- 파라미터: `ServiceKey`, `numOfRows`, `pageNo`, `schAirCode`, `schDate`
- 응답 XML: `airFln`, `airlineKorean`, `airport`(조회 공항), `arrivedKor`/`boardingKor`, `city`(상대 도시 IATA), `std`(예정), `etd`(변경), `gate`, `io`(O=출발/I=도착), `line`(국내/국제), `rmkKor`, `flightDate`
- **주의**: 2026-12-17 현재 `openapi.airport.co.kr` 호스트가 응답하지 않습니다(타임아웃). 공공데이터포털 목록에서도 제외된 상태라 **실서비스는 `gw` 사용을 권장**합니다. 레거시 파서는 데이터 형태가 돌아올 경우를 대비해 유지합니다.

---

## 6. 보기 방식 · 항공사별 터미널 안내

### 6-1. 시간대 빠른 필터 · 공동운항 묶기

- 운항표는 처음에 **지금 ±3시간**(현재 시각 3시간 전 ~ 3시간 뒤)만 보여 줍니다. 공항 하루 전체를 보려면 시간대에서 **전체**를 누릅니다.
- 선택은 브라우저 `localStorage`(`airpick.view.v1`)에 기억되어 다음 방문에도 유지됩니다.
- **공동운항(코드셰어)**: `묶기`(기본)는 실제 운항편 한 줄로 모으고 `공동운항 N편 보기` 버튼으로 펼쳐 봅니다. `숨기기`는 공동운항 중복 편을 감추고, `모두 보기`는 모든 편명을 각각 표시합니다.
- 목록은 **60행씩** 나누어 그리고 `더 보기`로 이어서 그립니다. 인천공항처럼 하루 900편이 넘는 날에도 첫 화면이 가볍습니다.
- 목록 중간에 **지금 시각** 구분선을 넣어 지난 편과 곧 출발하는 편을 구분합니다.
- **시간 변경 하이라이트**: 예정과 변경(예상) 시각이 **10분 이상** 차이 나면 예정 시각에 취소선, 변경 시각 강조 색, ‘25분 지연·10분 빠름’ 배지를 함께 보여 줍니다. 운항 상태가 ‘지연’인 편은 차이가 작아도 강조하고, 몇 분 수준의 조정은 📌 내 항공편 카드에서만 ‘예상’ 시각으로 나옵니다(실시간 응답은 980편 전부 예상 시각이 몇 분씩 달라 전부 강조하면 신호가 사라집니다).
- **📋 카톡 요약 복사**: 행마다 `[KE011] 인천 T2 · 19:40 출발 (예상 20:05) · 체크인 H01~H18 · 게이트 232` 형식의 한 줄을 클립보드로 복사합니다. 도착편은 `게이트 · 수하물 · 입국장`, 결항편은 `(결항)`으로 표기합니다.

### 6-2. 항공사별 터미널·체크인 카운터 빠른 찾기

- 편명을 몰라도 항공사 이름·코드(예: `대한항공`, `KE`, `7C`)로 인천 T1·T2와 김포 국내선·국제선 청사를 확인할 수 있습니다(`assets/terminals.js`).
- 결과 카드의 `인천 T2 운항표` / `김포 운항표`를 누르면 그 항공사 편만 걸러 운항표로 이동하며, 실시간 데이터의 **체크인 카운터**(예: `J01-J09`)까지 바로 보입니다.
- 2026-12-17 기준: 통합 대한항공 출범으로 아시아나항공(OZ) 편명이 KE로 바뀌었고, 두 항공사 모두 T2입니다. 아시아나항공은 2026-01-14 T2로 이전했고, 티웨이항공은 2026-09-10 트리니티항공으로 이름을 바꿨습니다(T1 유지).
- 공동운항편은 표를 산 항공사가 아니라 실제 운항사(Operated by)의 터미널을 이용합니다.

### 6-3. 내 항공편 핀 고정

- 운항표의 각 행 오른쪽 `📌` 버튼으로 고정/해제합니다(최대 8개).
- 저장 위치는 **브라우저 `localStorage`** (`airpick.pins.v1`) 뿐입니다. 서버로 보내지 않고, 다른 기기·브라우저와 공유되지 않습니다.
- 저장 항목: 공항·방향·편명(앞자리 0 무시)·예정 시각 + 마지막으로 확인한 운항 스냅샷.
- 핀이 있으면 운항표 위 **내 항공편 추적** 카드가 나타나 `출발 1시간 42분 전` 같은 카운트다운과 터미널·탑승구·체크인 카운터(도착편은 수하물 수취대)·상태 배지를 보여 줍니다.
- 카운트다운은 20초마다, 운항 데이터는 운항표 갱신(기본 60초) 때마다 다시 계산됩니다. 현재 보고 있지 않은 공항의 핀은 5분마다 따로 조회해 갱신합니다.
- 지연이 있으면 예정이 아닌 **변경(예상) 시각** 기준으로 남은 시간을 계산합니다.
- 카드에는 터미널·탑승구·체크인 카운터(도착편은 수하물 수취대·입국장)와 경유지가 표시되고, **📋 요약 복사**와 **출국 타임라인 →** 링크가 붙습니다. 추적 카드 머리의 **📋 요약 복사**는 핀 고정한 모든 출발·도착편을 여러 줄로 한 번에 복사합니다.

### 6-4. 권장 도착 시간 · 주차·혼잡도

- 국제선 **2시간 30분~3시간 전**, 국내선 **1시간 전**을 기준으로 공항별 표를 제공하고, 핀 고정한 출발편이 있으면 그 시각에서 거꾸로 계산한 권장 도착 시각을 보여 줍니다.
- 주차장 잔여 면수·출국장 대기 시간은 **공항공사 공식 실시간 페이지로 연결**합니다.

| 필요한 데이터 | 공공데이터포털 | 엔드포인트 | 현재 상태 |
| --- | --- | --- | --- |
| 인천공항 주차 정보 | `15095047` | `https://apis.data.go.kr/B551177/StatusOfParking/getTrackingParking` | **별도 활용신청 필요** |
| 한국공항공사 전국공항 주차장 혼잡도_GW | `15158689` | `https://apis.data.go.kr/B551178/parking-congestion/info` | **별도 활용신청 필요** |
| 인천공항 출국장 혼잡도 조회 | `15148225` | (T1만 제공, 운영단계 심의승인) | **별도 활용신청 필요** |

- 현재 Worker 키는 운항정보 API(`15095093`, `15158625`)만 승인된 상태라, 위 주차·혼잡도 API를 붙이면 승인 없는 호출이 되어 오류가 납니다.
  따라서 **Worker(`worker/cloudflare-worker.js`)는 건드리지 않았고**, 사이트에는 안내와 공식 링크만 두었습니다.
- 연동하려면 data.go.kr에서 위 데이터를 각각 활용신청한 뒤, Worker에 `?kind=parking` 같은 경로를 추가해 프록시하면 됩니다(같은 서비스키로 호출 가능).

---

## 7. 데이터 정규화 규칙 (`assets/flight-api.js`)

| 항목 | 규칙 |
| --- | --- |
| 상태 | `결항→canceled`, `회항→diverted`, `지연→delayed`, `탑승마감→closing`, `탑승중→boarding`, `출발→departed`, `도착/착륙→arrived`, `정시→ontime`, 그 외 `scheduled` |
| 지연 계산 | `변경−예정`. 음수가 720분보다 크면 자정 통과로 보고 +1440분 보정 (예: 23:50 → 00:35 = 45분 지연) |
| 결항 편 | 레거시 API가 변경시간을 `0000` 으로 주는 경우가 있어 **시각이 아닌 값 없음**으로 처리 |
| 터미널 | `P01→T1`, `P02→T1(탑승동)`, `P03→T2`, `line=국내/국제→국내선/국제선` |
| 방향 | 레거시의 `io`(O/I)를 우선 사용하고, GW·IIAC 는 호출한 엔드포인트로 판단 |
| 필터 | 레거시 응답은 한 번에 출발·도착이 섞여 오므로 `io`·`schAirCode`·`flightDate` 로 걸러 냅니다 |
| 편명 검색 | `KE081` 과 `KE81` 을 같은 편으로 정규화 |
| 체크인 카운터 | `A B C D F H J` → `A·B·C·D·F·H·J`, `H01-H18` → `H01~H18` 로 정리 |
| 시간 변경 | `변경−예정` 10분 이상 또는 상태가 `delayed` 면 강조, 그 미만은 핀 카드에서만 ‘예상’으로 표시(`CHANGE_MINUTES`) |
| 입국장·경유 | 도착편 `exitnumber` → 입국장, `firstopover`~`tenstopover` → 경유지 목록 |
| 실제 remark 값 | `마감예정→closing`, `체크인오픈`·`수속중→checkin`, `탑승준비→ready` 로 세분화 |

---

## 8. 배포

### GitHub Pages (루트 사이트 또는 사용자 도메인 권장)

```bash
# 1) 저장소에 올리기 (예: gh CLI)
cd airport-flight-site
git init && git add . && git commit -m "feat: 에어픽 국내공항 운항조회"
gh repo create <저장소> --public --source=. --push

# 2) Settings → Pages → Branch: main / (root)
```

배포 주소가 정해지면 주소를 한 번에 바꿉니다.

```bash
python3 tools/set_site_url.py https://airpick-kr.github.io
# 또는
python3 tools/set_site_url.py https://<아이디>.github.io
```

`canonical`, `og:url`, `sitemap.xml`, `robots.txt`, 404 페이지 링크가 함께 바뀝니다.
(`assets/config.js` 의 `SITE_URL` 도 갱신됩니다.)

### 하위 경로(`https://<아이디>.github.io/airport/`)에 올리는 경우

- 일반 페이지의 내부 링크는 **상대경로**라 그대로 동작합니다.
- `404.html` 은 브라우저 주소가 임의 경로일 수 있어 **절대주소**를 씁니다.
  `python3 tools/set_site_url.py https://<아이디>.github.io/airport` 로 한 번 바꿔 주세요.
- 검색엔진에는 루트 도메인 사이트가 아니라 하위 경로 사이트로 등록됩니다. 가능하면 **사용자 도메인**(예: `airpick.kr`) 연결을 권장합니다.

### 커스텀 도메인

GitHub Pages → Settings → Custom domain 에 도메인을 넣고, DNS 에 `CNAME`(예: `airpick.kr` → `<아이디>.github.io`)과 `A` 레코드를 설정합니다.
저장소 루트에 `CNAME` 파일(도메인 한 줄)을 추가하면 설정이 유지됩니다. HTTPS 강제 설정을 켜세요.

---

## 9. AdSense 준비

- 광고 슬롯 2곳이 `index.html` 에 주석으로 준비되어 있습니다(운항표 아래, FAQ 아래).
- `index.html` `<head>` 의 AdSense 스크립트 주석을 풀고 `ca-pub-…`, `data-ad-slot` 값을 채우세요.
- `privacy.html` 에 쿠키·맞춤 광고 고지와 거부 링크(Google 광고 설정, aboutads.info)가 포함되어 있습니다.
- 승인 전에는 광고 코드를 넣지 마세요. 빈 광고 영역은 CSS `.ad-slot:empty` 로 숨겨집니다.

---

## 10. SEO

- 페이지별 `title`/`description`/`canonical`/Open Graph/Twitter 카드
- `index.html`: `WebApplication` + `FAQPage` 구조화 데이터(JSON-LD)
- `guide.html`: `Article` + `FAQPage` + `BreadcrumbList` 구조화 데이터(JSON-LD)
- `travel.html`: `WebApplication` + `BreadcrumbList` + `FAQPage` 구조화 데이터(JSON-LD)
- `sitemap.xml`(5개 URL), `robots.txt`(사이트맵 안내, 404 제외)
- 404 페이지 `noindex`
- 공항 8곳 이름·기능 설명을 HTML 본문에 포함(자바스크립트 없이도 수집 가능)
- OG 이미지(`assets/og-image.png`)에는 `airpick.kr` 이 그려져 있습니다. 다른 도메인으로 배포하면 `python3 tools/make_og_image.py` 로 도메인 표기를 고쳐 다시 만들 수 있습니다.

---

## 11. 개인정보·브랜드 원칙

- 사이트 파일 어디에도 **운영자 실명·개인 핸들·기존 브랜드명이 들어가지 않습니다** (`tests/verify_site.py` 가 검사).
- 브랜드는 **에어픽(AirPick)**, 문의는 `ksakist4@gmail.com` 만 사용합니다.
- 회원가입·결제·개인정보 입력 기능이 없습니다.
- 서비스키는 Worker Secret 에만 보관하며 브라우저로 전달되지 않습니다.
- 공공데이터 출처(인천국제공항공사·한국공항공사·공공데이터포털)를 모든 페이지 하단에 표시합니다.

---

## 12. 테스트

```bash
cd airport-flight-site
python3 tests/verify_site.py
```

검사 항목

1. **HTTP**: 6개 페이지 + 자산 21개 200 응답, 없는 경로 404
2. **HTML**: 중복 id, h1, 메타 길이, canonical/og:url 일치, 내부 링크, JSON-LD 파싱, 광고 슬롯, 샘플 배너 문구 일치
3. **가이드·페이지 연결**: `guide.html` 필수 섹션·주제(스마트패스·수하물 마감·보조배터리·지연 대처 등)와 모든 페이지의 푸터·상단 메뉴 링크 확인
4. **개인정보**: 실명·핸들·기존 브랜드 문자열 스캔
5. **SEO 파일**: sitemap XML 파싱·URL 정합성, robots 사이트맵
6. **Worker 정적 점검**: 키 노출 없음, 필수 요소 존재
7. **JS 실행(quickjs)**: 174건
   - XML 파서(CDATA·엔티티·반복 노드)
   - IIAC JSON/XML 정규화(상태·터미널·지연·자정 보정·코드쉐어·카운터·수하물 수취대·입국장)
   - KAC 레거시 정규화(io/공항/날짜 필터, 결항 `0000` 처리) · KAC GW 정규화
   - 오류·빈 응답 처리
   - 검색(편명 0 생략)·상태/터미널/시간창(±1·±3시간 포함) 필터·자정 시간창·배지·이스케이프
   - 공동운항 묶기/숨기기/모두 보기·대표 편 선택·묶인 편수·행 버튼 렌더링
   - 항공사별 터미널 안내(이름·코드·편명·개명 전 이름 검색, T1/T2·김포 필터, 카드 데이터 형식)
   - 핀 키·핀 매칭·카운트다운·권장 도착 시각·핀 버튼 렌더링
   - 체크인 카운터·입국장 표기 정리, 실제 remark 값 상태 매핑, 시간 변경(10분 기준·지연 상태·자정 보정), 카톡 요약·전체 복사
   - **출국 타임라인(timeline.js) 12건**: 국제선/국내선·수하물 유무 기준값, 예상 시각 반영, 자정 넘김·전날 표시, 다음 단계·남은 시간, 결항 경고, 시각 파싱
   - 샘플 데이터 무결성(8개 공항 × 2방향, 상태 그룹 커버, 터미널 표기)
   - 업스트림 요청 계획 · **Worker CORS/검증/키 인코딩/캐시/오류 전달** · 클라이언트↔Worker 계획 일치
   - **하늘길 항로 지도(sky-map.js)**: 공항 좌표 표·육지 윤곽 데이터, 대권거리(인천–나리타·뉴욕·김포–제주)·보간·방위각, 거리별 예상 비행시간, Flightradar24 주소(소문자 편명·운항 기록), 비행 중/출발 전/도착 후 단계와 진행률, 자정 넘김 보정, 좌표 없는 취항지 제외, 화면 창 맞춤(비율·세로 확대 상한), 경도 되접힘·항로 좌표 연속성, DOM 스텁으로 실제 SVG 그리기·팝업·모드 전환
   - **면세 계산기(travel.js) 25건**: 기본 면세 800달러·별도 면세·고세율 우선 공제·품목별 간이세율(15/18/19/21%, 고급 시계·가방·보석 정액+45%)·자진신고 30% 경감(20만원 한도)·미신고 가산세 40%·원화 입력·10원 절사·표시 형식

`quickjs` 가 없으면 JS 단계만 건너뜁니다: `pip install quickjs`

---

## 13. 운영 팁 · 한계

- **조회 창**: 기본 `-60분 ~ +360분`. `config.js` 의 `WINDOW_BEFORE_MIN` / `WINDOW_AFTER_MIN` 으로 조정합니다. 자정을 넘는 구간은 하루 전체(`0000~2400`)로 요청합니다.
- **자동 갱신**: `REFRESH_MS`(기본 60초), 탭이 숨겨지면 멈춥니다.
- **호출 한도**: Worker 캐시(45초)·브라우저 캐시로 완화하지만, 트래픽이 늘면 운영계정 전환(활용사례 등록)이 필요합니다. 기상청 단기예보(공공데이터포털 15084084)는 개발계정 10,000건/일이고, Worker가 10분 캐시(`FORECAST_CACHE_TTL`)로 호출을 줄입니다(공항 8곳 × 24시간 → 최대 하루 약 1,150여 건).
- **시간 변경 기준**: `assets/flight-api.js` 의 `CHANGE_MINUTES`(기본 10분). 실시간 응답은 거의 모든 편의 예상 시각이 몇 분씩 다르므로 기준을 줄이면 목록이 온통 취소선이 됩니다.
- **KAC 페이지네이션**: `numOfRows=400` 1페이지만 사용합니다. 공항별 하루 운항 편수가 이를 넘는 경우(제주 등 성수기) 일부가 누락될 수 있어, 필요하면 Worker 에 페이지 반복 수집을 추가하세요.
- **최종 확인**: 공공데이터는 참고 정보입니다. 실제 탑승·출발 여부는 항공사 안내가 우선입니다(사이트에도 명시).
- **용어**: 인천공항 `P02` 는 탑승동으로 T1 소속이므로 `T1` 으로 표시합니다.

---

## 14. 공항 이용 가이드 콘텐츠 관리

`guide.html` 과 `index.html` 하단 안내는 애드센스 심사 대비용 **실용 정보 콘텐츠**입니다. 작성·수정 시 다음을 지킵니다.

- **기준일 표기**: 각 페이지에 기준일(현재 2026-12-17)을 적고, 공항공사·항공사·국토교통부 공개 안내를 확인해 반영합니다.
- **출처 링크**: `guide.html` 하단 ‘자료 출처와 기준일’의 공식 링크를 깨지지 않게 유지합니다.
- **단정 금지**: 확인되지 않은 규정은 단정하지 않고 “항공사·공항 안내 확인”으로 안내합니다.
- **변경 시 함께 고칠 곳**: 터미널 배정(`assets/terminals.js`, `index.html` 터미널 표), 항공사 마감 시간(`guide.html` 2-5), 반입 규정(`guide.html` 4), 공항 운영 상태(`guide.html` 3-4, `index.html` 도착 안내).
- **구조화 데이터**: `guide.html` 의 `Article`/`FAQPage`/`BreadcrumbList` JSON-LD는 화면에 보이는 내용과 일치해야 합니다.

현재 반영된 주요 기준:

| 항목 | 반영 내용 | 확인 출처 |
| --- | --- | --- |
| 인천 T1·T2 | 2026-12-17 통합 대한항공 출범, OZ→KE, 수속 T2 일원화, 카운터 재배치 | 대한항공·인천공항공사 안내, 보도(2026-12) |
| 스마트패스 | 여권·얼굴·탑승권 등록, 5년, 만 7세 이상, 전용 출국장·참여 항공사 | 인천공항공사 스마트패스 안내 |
| 수하물 마감 | 대한항공·제주항공·에어서울 60분 전, 에어부산·트리니티 50분 전 | 각 항공사 탑승수속 안내 |
| 액체류 | 국제선 용기당 100ml·1L 지퍼백 1인 1개, 국내선 제한 없음 | 인천공항공사 제한물품 안내 |
| 보조배터리 | 2026-04-20부터 1인 2개·160Wh 이하, 위탁 불가, 기내 충전·사용 금지 | 국토교통부 보도자료 |
| 무안공항 | 2024-12-29 이후 운항 중단, 재개항 목표 2027년 말 | 국토교통부·한국공항공사 발표(2026-12) |

---

## 15. 여행자 도구 (travel.html) — 면세 계산기·공항 교통

`travel.html` 은 귀국할 때 쓰는 **면세 한도 계산기**와 인천·김포공항 **철도·버스 안내**를 한 화면에 모은 페이지입니다.

### 15-1. 면세 한도 계산기 (`assets/travel.js`)

- **기본 면세** 미화 800달러(1인) + **별도 면세** 주류 2L·$400, 담배 200개비, 향수 100ml
- 물품을 여러 줄로 넣고 품목 종류를 고르면 **품목별 간이세율**이 적용됩니다.
  - 일반 15%, 의류·신발·가죽/섬유 18%, 모피 19%, 녹용 21%
  - 고급 시계·가방 `288,450원 + 1,923,000원 초과분의 45%`, 보석·귀금속 `721,200원 + 4,808,000원 초과분의 45%`
  - **2023-02-28 폐지된 ‘1,000달러 이하 일괄 20%’ 단일세율은 쓰지 않습니다.**
- **공제 순서**: 세율이 높은 품목부터 800달러를 공제합니다(고시 제18조②).
- **세액**: (신고금액 − $800)을 원화로 환산한 뒤 세율 적용, 세액 10원 미만 절사.
- **자진신고**: 세액의 30%를 20만원 한도에서 경감. **미신고 적발**: 세액의 40% 가산세(2년 내 2회 이상 60%).
- **환율**: 기본값은 관세청 고시환율(2026-12-13~19, 1USD=1,317.78원)이며 사용자가 직접 수정할 수 있습니다.
- 계산 입력값은 **서버로 보내지 않고** 브라우저 안에서만 처리합니다.
- 술·담배는 간이세율이 적용되지 않으므로 계산기는 **한도 초과 여부만 표시**하고, 정확한 세액은 관세청 예상세액 조회로 안내합니다.

### 15-2. 공항 교통 안내

- **공항철도(AREX)**: 직통 43분(T1)·51분(T2)·13,000원, 일반 59분·66분·4,750원·5,350원, 직통 첫차 06:00·막차 23:00(서울역), 공항 출발 막차 T2 22:40·T1 22:48
- **리무진**: 6001·6002·6701·6702·6703 노선의 T1 첫차·막차와 요금
- **심야버스**: N6000·N6002·N6701·N6703 (N6001은 2025-08-01 N6002로 통합), T2는 약 20분 먼저 출발, 경기 방면 N4000·N5300·N5700·N7000·N7001·N7200·N8842·N8843·N8844·N8877
- **김포공항**: 5호선·9호선·공항철도·김포골드라인·서해선 연결과 대략 첫차·막차
- 정확한 당일 시각은 **공식 사이트 링크**(공항철도, 인천공항 버스 검색·심야버스, 김포공항)로 바로 연결합니다.

### 15-3. 고칠 때 함께 볼 곳

| 항목 | 파일 |
| --- | --- |
| 면세 한도·간이세율·경감률 | `assets/travel.js` 의 `DUTY` 상수 |
| 출국 타임라인 기준값(도착·마감·탑승 시각) | `assets/timeline.js` 의 `RULES` (guide.html 1장과 동일하게 유지) |
| 별도 면세 표·간이세율 표·주의 문구 | `travel.html` 2장 |
| 운임·소요시간·첫차·막차 | `travel.html` 3~5장 |
| 계산기 스타일 | `assets/style.css` 의 `면세 계산기·공항 교통(travel)` 블록 |
| 검증 | `tests/travel.test.js`, `tests/timeline.test.js`, `tests/verify_site.py` 의 `check_travel()` |

---

## 16. 추가 도구 — 수하물 검색 · 주차비 · 환율 · 유류할증료

| 도구 | 위치 | 기준·출처 | 검증 |
| --- | --- | --- | --- |
| 인기 취항지 칩 · 운항 요약 배지 | `index.html`, `assets/app.js` (`DESTINATIONS`, `boardSummary`) | 현재 조회 조건(공항·방향·터미널·시간대·검색어) 기준 | `tests/board.test.js` |
| 기내 반입 vs 위탁 수하물 금지물품 검색기 | `travel.html#baggage-rules`(=`#baggage`), `assets/baggage.js` (`ITEMS` 56개 · 주제 필터 7개) | 인천공항 제한물품 안내, 국토부·ICAO 2026-04-20 시행 보조배터리 기준, 2026-12-19 재확인 | `tests/baggage.test.js` |
| 국가별 입국서류·비자 빠른 체크리스트 | `travel.html#entry-docs`, `assets/entry-docs.js` (`COUNTRIES` 15개국) | 각국 정부·대사관 공식 안내 2026-12-19 확인(ESTA 40.62달러·중국 무비자 2028-12-31·대만 TWAC 7일·태국 TDAC 등) | `tests/entry-docs.test.js` |
| 공항 편의시설 위치 가이드 | `travel.html#terminal-guide`, `assets/terminal-guide.js` (`ITEMS` 73곳 · 터미널 5 · 분류 6) | 인천국제공항공사 편의·공공시설 안내, 한국공항공사 김포·김해 시설 안내, 운영사(짐캐리·한진택배·와이파이도시락) 안내, 2026-12-20 확인. 샤워실은 유료(일반 15,000원·환승객 7,000원) | `tests/terminal-guide.test.js` |
| 여행자보험·항공권 취소수수료 체크기 | `travel.html#insurance-check`, `assets/insurance-check.js` (`REGIONS` 3 · `PARTIES` 4) | 공정거래위원회 소비자분쟁해결기준(고시 제2025-14호), 외교부 해외안전여행, 금감원 보도자료, 국내 보험사·카드사 안내, 항공사 운임 규정, 미국 DOT 14 CFR Part 260, 2026-12-20 확인 | `tests/insurance-check.test.js` |
| 세관·검역·상비약 체크 | `travel.html#customs-quarantine`, `assets/customs-quarantine.js` (`COUNTRIES` 7 · 방향 2 · `MED_KIT` 5) | 관세청 여행자 휴대품 통관, 농림축산검역본부·인천공항 동식물 검역, 질병관리청 Q-CODE(2026년 4분기), 법제처 생활법령, 일본 MAFF·후생노동성·NCD, 미국 CBP·APHIS·FDA, 호주 DAFF·ODC·TGA, 대만 관무서·APHI, 베트남·태국·EU 공식 안내, 2026-12-20 확인. 체크 상태는 `airpick.customs.v1` 에만 저장 | `tests/customs-quarantine.test.js` |
| 항공사별 터미널·셀프백드랍·공항 도착 시각 계산기 | `travel.html#checkin-guide`, `assets/checkin-guide.js` (`TERMINALS` 3 · `AIRLINES` 52) | 인천국제공항공사 셀프체크인/백드랍(891)·체크인(894)·T2 카운터 개편(2026-12-17 시행), guide.html 출국 시간표, 항공사 온라인 체크인 안내, 한국공항공사 스마트공항서비스, 2026-12-20 확인. 입력값은 `airpick.checkin.v1` 에만 저장 | `tests/checkin-guide.test.js` |
| 해외여행 일별 예산·환전·트래블카드 배분 계산기 | `travel.html#trip-budget`, `assets/trip-budget.js` (`DESTINATIONS` 10곳 · `STYLES` 3종) | 공개 여행경비 시세를 참고한 참고용 추정치, 나라별 현금 사용 관행, 에어픽 환율(open.er-api.com / 2026-12-17 기준값), 2026-12-20 | `tests/trip-budget.test.js` |
| 면세 한도 초과 관세·텍스리펀(VAT 환급) 계산기 | `travel.html#dutyfree-taxrefund`, `assets/dutyfree-taxrefund.js` (`REFUND_COUNTRIES` 9곳 · `IMPORT_RULES`) | 관세청 여행자 휴대품 통관·관세청고시 제2026-16호·관세법 시행규칙 제48조, 일본(2026-11-01 환급 전환)·프랑스·이탈리아·스페인·독일·태국·싱가포르·호주·대만 공식 안내, 2026-12-20 확인 | `tests/dutyfree-taxrefund.test.js` |
| 시차 적응·수면 스케줄 플래너 | `travel.html#jetlag-planner`, `assets/jetlag-planner.js` (`ORIGINS` 5곳 · `DESTINATIONS` 21곳) | IANA 시간대(Intl.DateTimeFormat, 서머타임 자동 반영), 국적 항공사 2026년 12월 직항 대표 비행시간, 수면의학 일반 권고(동향 앞당김·서향 늦춤, 아침/저녁 빛 노출, 카페인 반감기 5~6시간) — 일반 참고용, 2026-12-20. 출발지·도착지 선택은 `airpick.jetlag.*` 에만 저장 | `tests/jetlag-planner.test.js` |
| 현장 대처·보상 청구 문구 생성기 | `travel.html#emergency-phrase`, `assets/emergency-phrase.js` (`SITUATIONS` 5종 × 문장 25개 · `LANGUAGES` 5개국어) | 외교부 영사콜센터(+82-2-3210-0404)·각국 대사관 영사 안내, 몬트리올협약 제31조(파손 7일·지연 21일), EU 규정(EC) 261/2004, 소비자분쟁해결기준, 각국 긴급번호, 2026-12-20 확인. 상황·언어 선택은 `airpick.emergency.*` 에만 저장 | `tests/emergency-phrase.test.js` |
| 경유·환승 시간 안전도 & 시내 나들이 판정기 | `travel.html#transit-layover`, `assets/transit-layover.js` (`AIRPORTS` 12곳 · `mct`·`terminalChange`·`cityOneWayMin`·`transitTour`) | 인천국제공항·대한항공·아시아나항공·나리타공항·JAL·ANA 환승 안내, 창이공항 Free Singapore Tour(5.5~24시간), 타이베이 Free Half-Day Tour(7~24시간), Touristanbul(6~24시간), 인천공항 환승투어(체류 24시간 이하), 각 도시 공항철도 시각표, 2026-12-20 확인. 수하물 재위탁 +90분·입국 45분·출국 90분 기준의 참고용 추정, 선택은 `airpick.transit.*` 에만 저장 | `tests/transit-layover.test.js` |
| 공항 라운지 카드·PP 손익 계산기 & 제휴 라운지 안내 | `travel.html#airport-lounge-card`, `assets/lounge-card.js` (`LOUNGES` 14곳 · `MODES` 4종 · `PARTIES` 3종) | 인천국제공항공사 편의·공공시설 안내, 워커힐 마티나·마티나 골드, 풀무원푸드앤컬처 스카이허브, 한국공항공사 김포·김해 안내, Priority Pass, 더라운지, 2026-12-20 확인. 현장 정가 US$39~55, PP 동반 US$35, SPC 라운지는 2023-12-31 종료(스카이허브 T2 동편으로 교체). 환율 기본값은 에어픽 내장 2026-12-17 기준(1,353.18원), 입력은 `airpick.loungecard.v1` 에만 저장 | `tests/lounge-card.test.js` |
| 공항 주차비 계산기 | `travel.html#parking`, `assets/parking.js` (`LOTS`) | 인천국제공항공사 주차요금, 한국공항공사 주차요금(김포·김해), 2026-12-17 확인 | `tests/parking.test.js` |
| 취항지 환율·원화 환산기 | `travel.html#fx`, `index.html` 환율 띠, `assets/fx.js` | open.er-api.com(무료·CORS 허용), 실패 시 2026-12-17 내장 기준환율 | `tests/fx.test.js` |
| 항공사별 무료 수하물·초과 요금 비교 | `travel.html#airline-baggage`, `assets/airline-baggage.js` (`AIRLINES` 7곳) | 각 항공사 공식 수하물 안내, 2026-12-18 확인. 대한항공·진에어·트리니티(TW)·제주항공·에어부산·에어서울·이스타항공 | `tests/airline-baggage.test.js` |
| 출국 D-day 체크리스트 | `travel.html#checklist`, `assets/checklist.js` (`ITEMS` 26개) | 인천공항 출국 안내, 국토부·ICAO 액체류·보조배터리 기준, 항공사 체크인 마감. 체크 상태는 `airpick.checklist.v1` 에만 저장 | `tests/checklist.test.js` |
| 공항별 오늘 날씨 | `index.html#wx`, `assets/weather.js` | 공항 기상 실황(METAR) · Iowa Environmental Mesonet(무료·상업적 이용 허용), 실패 시 직전 캐시 | `tests/weather.test.js` |
| 유류할증료 표 | `travel.html#fuel` | 대한항공 등 항공사 공지(2026년 12월·2027년 1월), 국토부 보도자료 | `tests/verify_site.py` `check_travel()` |

- 주차 요금은 입차 시각부터 24시간 단위로 끊고, 김포·김해는 그 24시간이 시작한 요일(월~목 / 금~일·공휴일)의 상한을 적용합니다.
- 감면은 경차·저공해 1·2종·다자녀 50%, 저공해 3종 20%이며 중복 적용되지 않습니다.
- 환율은 6시간 동안 브라우저(localStorage, `airpick.fx.v1`)에 캐시하고, 요청이 실패하면 내장 기준 환율을 쓰면서 기준일과 이유를 화면에 표시합니다.
- 유류할증료는 **발권일 기준**이며, 아직 공지되지 않은 달은 표에 넣지 않습니다.

---

## 17. 하늘길 라이브 항로 지도 + Flightradar24 (`assets/sky-map.js`)

운항표 아래에 **지금 비행 중인 편이 어디쯤 있는지** 보여 주는 지도 섹션(`#skymap`)입니다.

- **위치 계산**: 공공데이터의 예정·예상 시각과 대권항로(구면 선형 보간)만으로 계산합니다.
  외부 ADS-B(OpenSky·adsb.lol 등)를 쓰지 않으므로 그쪽 서비스의 상업 사이트 이용 제한과 무관합니다.
  지도에 뜨는 위치는 **예상값**이며, 실제 기체 위치는 Flightradar24 링크로 확인하도록 안내합니다.
- **예상 비행시간**: `durationMinutes(km)` — 700km 미만 `거리/560×60+18분`, 1,600km 미만 `거리/720×60+26분`,
  그 이상 `거리/850×60+30분`(순항 속도 + 이륙·착륙·지상 이동 여유). 노선별 실제 소요시간과 몇 분~수십 분 차이가 날 수 있습니다.
- **지도 표시**: 비행 중(최대 48편) · 출발 3시간 이내(최대 24편) · 막 착륙(20분 이내 6편).
  공항 하나에 출발 예정 점은 10개까지만 그리고 나머지는 `+N`으로 표시합니다.
- **지도 투영**: 등장방형(plate carrée). 화면 창은 보이는 항로 전체에 맞추고, 좁은 화면에서는 세로를 최대 1.6배까지만 늘려 빈 공간을 줄입니다.
  날짜변경선을 넘는 항로(인천–미주)도 끊기지 않게 경도를 펴서 그립니다.
- **데이터**: `sky-data.js` — 공항 좌표 151곳(OurAirports 공개 데이터, 퍼블릭 도메인)과
  Natural Earth 1:110m 육지 윤곽(퍼블릭 도메인, 0.32° 단순화). 좌표를 모르는 취항지는 지도에서 빼고 상태 문구에 편수를 적습니다.
- **Flightradar24**: 운항표 각 행의 `FR24` 버튼과 지도 팝업에서 `https://www.flightradar24.com/{편명 소문자}`,
  운항 기록은 `…/data/flights/{편명}`으로 연결합니다. (예: `KE081` → `flightradar24.com/ke081`)
- **팝업**: 편명·항공사·출발/도착 시각·진행률·게이트와 FR24 링크, ‘운항표에서 보기’(편명 검색으로 이동) 버튼.
- **성능**: 20초마다 위치를 다시 계산하고, 검색·필터로 운항표만 다시 그릴 때는 4초 이내 재계산을 건너뜁니다.

---

## 18. 공항별 오늘 날씨 · 오늘~모레 단기예보 (`assets/weather.js`)

운항 요약 바 바로 위에 **선택한 공항의 오늘 날씨** 카드(`#wx`)를 둡니다.
공항 탭(인천·김포·김해·제주·청주·대구·광주·무안)을 바꾸면 카드와 3일 예보도 함께 바뀌고,
‘새로고침’을 누르면 10분 캐시(예보 30분 캐시)를 무시하고 다시 받아 옵니다.

- **표시 항목**: 현재 기온(°C) · 오늘 최고·최저 · 현재 날씨(맑음/구름조금/비/눈/안개…) ·
  강수(있으면 mm) · 풍속(m/s)·풍향·돌풍·km/h · 시정 · 하늘 상태.
- **운항 참고 배지**: 강풍(평균 13.9m/s 이상 또는 돌풍 15m/s 이상) · 뇌우 · 눈 · 강한 비 ·
  안개(시정 1km 미만 또는 FG) · 저시정(3km 미만) · 결빙(FZ).
- **오늘~모레 3일 예보**(`#wx-fcst`, 카드 안 아래쪽): 날짜(오늘/내일/모레) · 최저·최고 기온 ·
  날씨 아이콘·문구 · 강수확률(%) · 예상 강수량(mm).

### 데이터 출처와 라이선스 (중요)

| 항목 | 내용 |
| --- | --- |
| 엔드포인트 | `https://mesonet.agron.iastate.edu/json/current.py?network=KR__ASOS&station=RKSI` |
| 제공 | Iowa Environmental Mesonet (IEM) — 미국 아이오와주립대 농학과 |
| 원자료 | 각 공항의 항공기상 실황(METAR/ASOS). 매시간(필요 시 특별관측) 발표 |
| 관측소 | ICN `RKSI` · GMP `RKSS` · PUS `RKPK` · CJU `RKPC` · CJJ `RKTU` · TAE `RKTN` · KWJ `RKJJ` · MWX `RKJB` |
| 라이선스 | IEM API 안내(<https://mesonet.agron.iastate.edu/api/>)에 **“You are free to use these services for any lawful purpose (including commercial …)”** 라고 명시 — 광고·제휴로 수익을 내는 이 사이트에서도 사용 가능. **비상업 전용 소스(Open-Meteo 무료 플랜 등)는 쓰지 않습니다.** |
| 키·CORS | API 키 없음(사이트 코드에 비밀값 없음), `Access-Control-Allow-Origin: *` 이므로 브라우저에서 직접 호출 |

### 표시 규칙

- `airtemp[F]`·`max_dayairtemp[F]`·`min_dayairtemp[F]` → °C, `windspeed[kt]` → m/s·km/h(1kt = 0.514444m/s),
  `visibility[mile]` → km(9999 = 10km 이상), `precip_today[in]` → mm.
- 돌풍은 원문 METAR의 `…G25KT` 에서 뽑습니다(IEM JSON에는 돌풍 필드가 없습니다).
- `presentwx`(`-RA`·`+SHRA`·`SN`·`BR`·`FG` …)와 `skycover[code]`(FEW/SCT/BKN/OVC)를 한글로 바꾸고,
  `CAVOK` 는 ‘맑음’으로 읽습니다.
- **갱신 지연**: 관측이 3시간을 넘으면 카드에 ‘갱신 지연’, 하루를 넘으면 값을 지우고
  ‘실시간 관측 자료가 없습니다’로 표시합니다(예: 광주 `RKJJ` 는 IEM 피드가 2026-03 이후 끊겨 있습니다).
- **실패 시**: 직전에 받아 둔 값(공항별 최근 8개, localStorage `airpick.wx.v1`)이 있으면
  ‘저장된 값’으로 표시하고, 없으면 ‘불러오지 못했습니다’만 보여 줍니다. 값을 지어내지 않습니다.
- 캐시는 10분(`CACHE_MS`)이며, 새 값이 필요하면 공항을 다시 고르거나 ‘새로고침’을 누릅니다.

> 강수량은 METAR에 1시간 강수(`P` 그룹)가 있을 때만 mm로 나옵니다. 한국 공항 METAR는 강수량을
> 자주 보고하지 않아, 지금 날씨의 mm 값은 드물게 표시됩니다. 날짜별 mm 단위 예상 강수량은
> 아래 18-1의 **기상청 단기예보**에서 보여 줍니다.

### 18-1. 오늘~모레 단기예보 (기상청 · Worker `/forecast`)

| 항목 | 내용 |
| --- | --- |
| 원본 | 기상청 **단기예보 조회서비스** `VilageFcstInfoService_2.0/getVilageFcst` — 공공데이터포털 `15084084` |
| 라이선스 | **공공저작물 출처표시(제1유형)** — 상업적 이용·변형 허용(출처: 기상청·공공데이터포털). 카드 하단에 출처를 표시합니다. |
| 호출 경로 | 브라우저 → 에어픽 Cloudflare Worker `GET /forecast?airport=ICN` → 기상청 API. 서비스키는 Worker Secret(`DATA_GO_KR_SERVICE_KEY`, 운항정보와 같은 키)에만 있습니다. |
| 격자(nx, ny) | ICN 51·124 · GMP 57·127 · PUS 95·76 · CJU 52·38 · CJJ 69·108 · TAE 90·91 · KWJ 57·74 · MWX 50·71 (기상청 격자 변환 공식) |
| 발표 시각 | 02·05·08·11·14·17·20·23시(3시간 간격). Worker가 KST 기준으로 가장 최근 발표 시각을 고르고(발표 15분 뒤 조회), 비어 있으면 3시간 전 발표로 한 번 더 조회합니다. |
| 캐시 | Worker 10분(`FORECAST_CACHE_TTL=600`) · 브라우저 30분(localStorage `airpick.wxf.v1`, 공항별 최근 8개) |
| 응답 항목 | Worker가 필요한 항목만 남깁니다: `TMP`(기온) `TMN`/`TMX`(일 최저/최고) `SKY`(하늘: 1 맑음·3 구름많음·4 흐림) `PTY`(강수형태: 1 비·2 비/눈·3 눈·4 소나기) `POP`(강수확률) `PCP`(1시간 강수량) `SNO`(신적설) |

**날짜별 묶기 규칙 (`Wx.fcstFromWorker`)**

- 응답의 `fcstDate` 별로 묶고, 오늘(KST)부터 **오늘·내일·모레 3일만** 보여 줍니다(23시 발표는 글피까지 4일이 오지만 잘라 냅니다).
- 최저·최고 기온은 `TMN`/`TMX` 가 있으면 그 값을, 없으면 시간별 `TMP` 의 최소·최대로 구합니다.
- 날씨 문구는 강수형태(`PTY`)를 우선합니다(눈 > 비/눈 > 비 > 소나기). 강수형태가 없으면 15시의 `SKY`(하늘상태)를 씁니다.
- 강수확률은 그날 `POP` 의 최댓값(%), 강수량은 시간별 `PCP` 범위를 합산합니다.
  예: `1.0~4.9mm` + `5.0~9.9mm` → `6~15mm`, `50.0mm 이상` → `50mm 이상`, `강수없음` → `0mm`.
  `1mm 미만`은 하한 0·상한 1mm 로 합산해서, 한 시간이면 `1mm 미만`, 여러 시간이면 `5mm 미만` 처럼 표시합니다.
- **실패 시**: 직전에 받아 둔 예보(30분 캐시)가 있으면 ‘저장된 값’으로 표시하고,
  없으면 ‘예보를 불러오지 못했습니다’만 보여 줍니다. 값을 지어내지 않습니다.
- **주의**: `PCP` 는 기상청이 구간(범주)으로 주는 값이라 합산한 mm 도 구간입니다.
  ‘예보를 불러오지 못했습니다’가 계속 뜨면 Worker의 키가 기상청 단기예보 서비스에
  등록(활용신청)됐는지, `wrangler.toml`·`worker/cloudflare-worker.js` 의 `/forecast` 라우트가
  배포됐는지를 확인합니다.

## 19. 크리스마스·산타 시즌 장식 (2026-12-27 00:00 KST 자동 원복)

연말·크리스마스 기간에만 **산타 썰매 일러스트와 전구 가랜드**로 사이트를 꾸밉니다.
12월 27일 0시(KST)가 지나면 장식이 **저절로 사라지고** 원래 화면으로 돌아갑니다.

### 무엇이 들어가나

| 위치 | 내용 |
| --- | --- |
| 모든 페이지 공통(지금은 index·travel) | 로고 타일 위 **산타 모자**(`.xmas-hat`, 인라인 SVG) |
| `index.html` 히어로 | 상단 **전구 가랜드**(`.xmas-lights`) · 오른쪽 **산타 썰매 + 루돌프 장면**(`.xmas-scene`) · 밤하늘 배경과 눈발 |
| `travel.html` 페이지 히어로 | 같은 가랜드 + 썰매 장면(2단 배치) · 밤하늘 배경 |
| 두 페이지 공통 | 시즌 배지(`.xmas-badge`, "🎄 연말·크리스마스 여행 시즌") |

장면 안에는 달·별·눈송이·눈더미·**트리 3그루와 선물 상자 3개**, 산타 썰매와 고삐, 빨간 코가 빛나는
루돌프, 그리고 "🎅 산타 1편 · 북극 → 서울 · 정시 출발" 캡션이 들어 있습니다. 모두 **인라인 SVG + 순수 CSS**
이며 외부 이미지·핫링크는 쓰지 않습니다(용량 부담 없음, HTTP 요청 0건 추가).

### 어떻게 시즌에만 보이나 (자동 원복 구조)

1. 각 페이지 `<head>`의 작은 스크립트가 현재 시각을 보고 시즌이면 `<html class="xmas-season">`을 붙입니다.

   ```js
   if (Date.now() < Date.UTC(2026, 11, 26, 15, 0, 0)) {   // 2026-12-27 00:00 KST
     document.documentElement.classList.add("xmas-season");
   }
   ```

2. `assets/style.css`의 시즌 블록은 **`html.xmas-season` 아래에서만** 장식을 보여 줍니다.
   기본값은 `.xmas-lights, .xmas-scene, .xmas-badge { display: none; }` 이므로, 시각이 지나 클래스가
   붙지 않으면 마크업이 남아 있어도 화면에는 아무것도 나오지 않습니다.
3. 그래서 12월 27일 0시를 넘기면 **배포를 다시 하지 않아도** 배지·가랜드·산타 장면·밤하늘 배경·산타 모자가
   한꺼번에 사라지고 흰 히어로로 돌아갑니다. (`style.css` 캐시 버전은 그대로여도 됩니다.)

> 시즌을 더 일찍 끝내려면 각 페이지의 `Date.UTC(2026, 11, 26, 15, 0, 0)` 값을 고치거나
> `classList.add("xmas-season")` 줄을 지우면 됩니다. 마크업까지 지우고 싶으면 `.xmas-lights` ·
> `.xmas-scene` · `.xmas-hat` · `.xmas-badge` 블록과 `style.css`의 시즌 블록을 함께 지우면 됩니다.

### 시즌에 묶지 않은 것 (상시 기능)

`⛽ 유류할증료` 띠, `#wx` 공항 날씨 카드, 하늘길 항로 지도·Flightradar24 링크, 운항표·터미널 안내,
AdSense(`ca-pub-2802554156227715`)와 `ads.txt`, 소유확인 메타·파일은 **시즌 클래스와 무관**합니다.
`style.css`의 시즌 블록은 `.hero`·`.page-hero`·`.xmas-*`·`.brand__mark`(모자 위치)만 건드리고,
`verify_site.py`의 `check_xmas()` 가 위 상시 기능이 시즌 규칙에 섞이지 않았는지 검사합니다.

### 움직임 · 접근성

- 눈은 **CSS 배경 점**이고 JS 애니메이션이나 리스너는 없습니다. 전구는 `@keyframes xmas-twinkle`(3.6~5.8초)로
  아주 약하게 반짝이며, `prefers-reduced-motion: reduce` 에서는 애니메이션을 끕니다.
- 장식은 모두 `aria-hidden="true"` 인 그림이라 화면 낭독기와 검색 로봇이 읽는 본문에는 영향이 없습니다.
- 모바일(390px)에서는 썰매 장면이 제목 오른쪽의 작은 그림(104px, 5:4)으로 줄어 첫 화면을 거의 쓰지 않습니다(가로 넘침 0).

### 고칠 때 볼 곳

- 아트(썰매·루돌프·트리·선물)는 `xmas-art/airpick.py`(작업용, 저장소 밖)에서 만들고
  `xmas-art/build-airpick.py apply` 로 두 HTML에 인라인 SVG를 넣습니다. 손으로 고칠 때는
  `<div class="xmas-scene">` 안의 `<svg>` 좌표만 바꾸면 됩니다(그라디언트 id는 `xm*` 접두사).
- 가랜드는 전구마다 `style="left:…%;top:…px;--bulb:…;--glow:…"` 인라인 값으로 줄의 처짐을 따라갑니다.
- 장식을 늘리거나 줄이면 `tests/verify_site.py` 의 `check_xmas()` 기대값(마크업·시즌 규칙·원복 시각)도 함께 봅니다.

## 20. 상단 슬림화 · 첫 화면 즉시 조회 (2026-12-18)

첫 화면에서 스크롤 없이 **공항 선택 · 출발/도착 · 검색 · 운항표**가 올라오도록 상단을 다시 정리했습니다.

### 무엇을 옮겼나

| 위치 | 이전 | 지금 |
| --- | --- | --- |
| 핵심 바로가기 1줄 바 (`nav.jumpbar`) | 히어로 아래 | **헤더 바로 아래(최상단)** · index · travel 모두 |
| 히어로 설명·바로가기 칩 13개 (`ul.hero__points`) | 히어로 안 | 운항표 아래 `section.features`("에어픽에서 할 수 있는 것")로 이동 (검색·링크 문구 그대로) |
| ⛽ 유류할증료 띠 | 히어로 위 | **운항표 카드 바로 아래** (전체 폭 띠) |
| 오늘의 취항지 환율 (`#fx-strip`) | 운항표 위 | 운항표 아래 |
| 공항 날씨 카드 (`#wx`) | 공항 탭과 운항 요약 사이 | **운항표 목록 아래**(출처 안내 앞) — 목록이 먼저 보이도록 |
| 조회 결과 요약 `.bsum` | 4개 큰 박스 | 한 줄 띠(편수·정시·지연·결항·정시율) |
| travel 목차 `#travel-toc` | 16줄 세로 목록 | 2~4열 컴팩트 그리드(`.guide-toc--compact`) |

### 높이 (실측, 1280x900 / 390x844, 라이브 기준 = 샘플 배너 없음)

- index: 히어로 756px → **177px**(데스크톱) / 1,200px → **158px**(모바일), 운항표 시작 1,085px → **253px** / 1,596px → **239px**.
- 1280x900: 공항 칩·터미널·출발/도착·검색·필터·인기 취항지·요약 + **표 머리줄과 첫 편**이 첫 화면에 보입니다.
- 390x844: 위 컨트롤 전부 + **첫 항공편 행**이 첫 화면에 보입니다.
- travel: 첫 도구(면세 한도 계산기)가 1,100px → **~536px**(데스크톱) / 1,249px → **~603px**(모바일)에서 시작합니다.

### 유지한 것

산타 썰매·전구 가랜드·시즌 배지(모바일은 장면을 작게, 배지 문구는 한 줄), 하늘길 지도·Flightradar24,
3일 날씨, 항공사별 수하물·체크리스트·취항지 20곳·공항버스·트래블카드·유류할증료, 터미널 찾기,
AdSense(`pub-2802554156227715`)·`ads.txt`·쿠팡 배너, FAQ·출처·안내 문구.

### 고칠 때 볼 곳

- 히어로 마크업은 `<div class="hero__inner">` 안의 `.xmas-scene`(장면) + `.hero__text`(배지·h1·리드) 구조입니다.
  모바일에서 리드의 뒷부분은 `.hero__lead-more` 로 감싸 숨깁니다(짧은 한 줄 유지).
- 모바일 압축 규칙은 `style.css` 맨 아래 `첫 화면 컴팩트 (390px)` 블록에 모아 두었습니다.
- `verify_site.py` 의 `check_weather()` 는 날씨 카드가 **운항표 목록과 출처 안내 사이**에 있는지 확인합니다(이동 반영).

---

## 21. 해외 로밍 vs eSIM vs 포켓와이파이 (`assets/roaming-esim.js`, travel §9)

`travel.html#roaming-esim` — 권역(일본·동남아·중화권·미주·유럽) · 일수(3/5/7/10/14일) · 데이터 사용량(가벼움 0.4GB·보통 1GB·많음 2GB·무제한) · 인원(1~4명)을 고르면
**통신 3사 로밍 / eSIM 각자 / 포켓와이파이 1대**의 예상 비용을 전체·1인 기준으로 계산합니다.

| 항목 | 내용 |
| --- | --- |
| 기준일 | 2026-12-18, 부가세 포함 |
| 통신사 | SK텔레콤 baro·OnePass·가족로밍, KT 함께 쓰는 로밍·하루종일 로밍·알뜰 로밍, LG유플러스 로밍패스·제로 프리미엄·안심옵션 |
| eSIM | 국내 판매처 공개 판매가 중 최저가(쿠폰 제외), 14일 여행은 15일 상품 가격 |
| 포켓와이파이 | 와이파이도시락(일본·미국, 6일째 할인) · 글로벌와이파이(동남아·중화권·유럽) |
| 검증 | `tests/roaming-esim.test.js` (12건) + `tests/verify_site.py` `check_roaming_esim()` |

- 2인 이상이면 **대표 1명이 가입하는 '데이터 함께 쓰기' 상품**을 먼저 비교하고, 그 데이터로 부족하면 가장 많은 데이터를 주는 공유 상품을 `고속 부족`으로 표시합니다(최저 비교에서 제외).
- 인원이 2명 이상일 때 1인 전용 하루 상품은 후보에서 빼 두었습니다(가족이 각자 하루 상품을 사는 조합은 실제로 쓰지 않음).
- 만 34세 이하 전용 요금(baro YT·Y 함께 쓰는 로밍)은 계산에서 빼고 안내 문구로만 다룹니다.
- 화면에는 방법별 조건 비교표, 출국 전 4단계(컨트리락·eSIM 지원·QR 사전 설치·회선 전환), 듀얼심 설정 6항목, 공항 유심 수령 vs QR 비교, 통신 3사 요금 표가 함께 있습니다.
- 요금·프로모션은 수시로 바뀌므로 `roaming-esim.js` 상단 주석의 출처와 함께 갱신하세요.

---

## 22. 검색 전용 페이지 5종 (2026-12-20, 2026-12-21 FAQ·OG 보강)

`travel.html`에 모아 두었던 도구 중 검색 수요가 높은 다섯 가지를 **구글·네이버 검색 유입용 개별 URL(.html)**로 분리했습니다.
리다이렉트가 아니라 각각 독립된 SEO 페이지이며, 페이지 안에서 실제 계산기·판정기가 바로 동작합니다.

| 페이지 | 도구 | 섹션 id | 스크립트 |
| --- | --- | --- | --- |
| `lounge.html` | 공항 라운지 카드·PP 손익 계산기 & 인천·김포·김해 제휴 라운지 | `#airport-lounge-card` | `assets/lounge-card.js` |
| `dutyfree.html` | 면세 한도 $800 초과 관세·텍스리펀(VAT 환급) 계산기 | `#dutyfree-taxrefund` | `assets/dutyfree-taxrefund.js` (+ `assets/fx.js`) |
| `budget.html` | 해외여행 일별 예산·환전·트래블카드 배분 계산기 | `#trip-budget` | `assets/trip-budget.js` (+ `assets/fx.js`) |
| `transit.html` | 경유·환승 시간 안전도 & 공항 밖 시내 나들이 판정기 | `#transit-layover` | `assets/transit-layover.js` |
| `entry-docs.html` | 국가별 입국서류·전자여행허가 D-Day 체크리스트 | `#entry-docs` | `assets/entry-docs.js` |

### 공통 구성

- 고유 `<title>`·`<meta name="description">`·`<link rel="canonical">`·Open Graph/Twitter 메타, JSON-LD(`WebApplication` + `BreadcrumbList` + `FAQPage` 6문항).
- 히어로 아래에 **이 도구만의 안내 글(prose)**, **실사용 팁 목록**, **자주 묻는 질문 6개**(`details.faq`, JSON-LD와 질문·답변 글자까지 일치)를 두었습니다. 기준일·출처를 각 글 끝에 표시합니다.
- 2026-12-21 보강: 전용 페이지 5종에 실사용 팁과 FAQ 2문항씩을 더하고, `index.html`(17문항)·`travel.html`(38문항)·`guide.html`(10문항)·`about.html`(4문항, FAQPage 신규)의 JSON-LD를 화면 FAQ와 글자까지 같게 맞췄습니다. `about.html`·`privacy.html`에도 OG 이미지 크기·alt와 Twitter 메타를 채웠습니다.
- 상단 헤더 아래 `nav.jumpbar`와 바닥글 `nav.site-footer__nav`에서 홈(`index.html`), `travel.html`, 나머지 전용 페이지 4개로 서로 이동합니다. 본문 아래 "에어픽의 다른 여행 도구" 목록도 같은 역할을 합니다.
- `index.html` 기능 목록·바닥글, `travel.html` 목차·바닥글에서도 다섯 페이지로 연결합니다.
- 크리스마스·연말 시즌 배지·가랜드·산타 장면(2026-12-27 00:00 KST 자동 원복), 쿠팡 파트너스 배너(`AF5533407`, "쿠팡 추천 상품"), AdSense(`ca-pub-2802554156227715`) 스크립트를 다른 페이지와 같은 형태로 넣었습니다.

### 고칠 때 볼 거리

- 도구 본문은 `travel.html`의 해당 섹션을 그대로 옮겨 온 뒤 번호 접두사(`23.` 등)만 뺀 것입니다. 계산 로직·문구를 고칠 때는 `travel.html`과 전용 페이지의 섹션 **둘 다** 맞춰야 합니다(테스트는 모듈과 travel.html을 기준으로 검사).
- 전용 페이지 안에서 `travel.html#…` 앵커(예: `#travel-cards`, `#lounges`, `#terminal-guide`)로 나가는 링크는 travel.html 쪽 섹션을 가리킵니다.
- `sitemap.xml`에 다섯 URL(`lastmod 2026-12-21`)이 들어 있고, `tests/verify_site.py`의 `check_seo_pages()`가 메타·JSON-LD·실사용 팁·도구 요소·상호 연결·사이트맵을, `check_faq_consistency()`가 전 페이지 화면 FAQ와 JSON-LD FAQPage의 질문·답변 글자 일치를 확인합니다.
- 검색엔진 색인 요청(구글 서치 콘솔·네이버 서치어드바이저)은 새 페이지 배포 뒤 별도로 진행합니다.
