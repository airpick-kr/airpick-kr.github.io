# 에어픽(AirPick) · 국내공항 운항조회

인천국제공항(제1·제2여객터미널), 김포, 김해·부산, 제주, 청주, 대구, 광주, 무안공항의
**출발·도착 시간과 편명**을 한 화면에서 조회하는 모바일 우선 정적 웹사이트입니다.
편명·항공사·도시 검색, 상태(정시·지연·결항·탑승) 필터, 터미널·탑승구·체크인 카운터·수하물 수취대 표시를 지원합니다.
항공편을 📌 로 고정하면 화면 위 **내 항공편 추적** 카드에서 출발·도착까지 남은 시간(카운트다운)과 탑승구·체크인 카운터·운항 상태를 계속 볼 수 있고,
공항별 **권장 도착 시간**과 공항공사 공식 주차·출국장 혼잡도 페이지 바로가기를 함께 제공합니다.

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
├─ travel.html                 여행자 도구 (면세 한도 계산기 · 공항철도·리무진·심야버스·김포공항 철도)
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
│  ├─ sample-data.js           샘플 시간표 (실제 항공편 아님)
│  ├─ app.js                   화면 상태·검색·필터·렌더링
│  ├─ travel.js                ★ 면세 한도 계산 로직(순수 함수) + 계산기 화면 연결
│  ├─ favicon.svg / og-image.png
├─ worker/
│  ├─ cloudflare-worker.js     ★ CORS + 서비스키 보관 프록시
│  └─ wrangler.toml            배포 설정 (환경변수)
├─ tools/
│  ├─ set_site_url.py          배포 주소 일괄 변경
│  └─ make_og_image.py         OG 이미지 재생성 (도메인 변경 시)
└─ tests/
   ├─ verify_site.py           전체 검증 스크립트
   ├─ flight.test.js           파싱·필터·공동운항·핀·터미널 안내·Worker 단위 테스트 62건
   ├─ travel.test.js           면세 한도·간이세율·자진신고 감면·가산세 단위 테스트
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
| `SERVICE_KEY_IS_ENCODED` | (없음) | `true` 면 인코딩된 키를 그대로 사용 |

동작 확인:

```bash
curl "https://airpick-api.<계정>.workers.dev/?airport=ICN&dir=dep&from=1200&to=1800"
# {"ok":true,"source":"iiac","body":{...},"cached":false,...}
curl "https://airpick-api.<계정>.workers.dev/?airport=GMP&dir=arr"
# {"ok":true,"source":"kac","mode":"gw",...}
```

`{"ok":false,"error":"MISSING_KEY"}` → Secret 미등록
`{"ok":false,"error":"BAD_AIRPORT"}` → 지원하지 않는 공항 코드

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
- 주요 응답: `airline`, `flightId`, `scheduleDateTime`, `estimatedDateTime`, `airport`(도시명), `airportCode`, `cityCode`, `terminalId`(`P01`=T1, `P02`=탑승동(T1), `P03`=T2), `gatenumber`, `carousel`, `chkinrange`(체크인 카운터), `remark`(출발/도착/지연/결항/회항/탑승중…), `codeshare`, `masterflightid`
- `scheduleDateTime` 은 기본 조회에서 `HHMM`, 상세 조회에서 `YYYYMMDDHHMM` 이므로 **둘 다 처리**합니다.

### 한국공항공사 (ICN 제외 7개 공항)

1) **GW (기본값)** `KAC_MODE=gw`

- 출발: `https://apis.data.go.kr/B551178/flight-status/depart`
- 도착: `https://apis.data.go.kr/B551178/flight-status/arrival`
- 파라미터: `serviceKey`, `pageNo`, `numOfRows`, `searchday`(YYYYMMDD), `from_time`, `to_time`, `airport_code`(GMP/PUS/CJU/CJJ/TAE/KWJ/MWX), `flight_id`, `line`(D/I), `type=json`
- 2026-12 기준 두 경로 모두 응답 확인(`/departure` 가 아니라 **`/depart`** 입니다).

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

1. **HTTP**: 6개 페이지 + 자산 13개 200 응답, 없는 경로 404
2. **HTML**: 중복 id, h1, 메타 길이, canonical/og:url 일치, 내부 링크, JSON-LD 파싱, 광고 슬롯, 샘플 배너 문구 일치
3. **가이드·페이지 연결**: `guide.html` 필수 섹션·주제(스마트패스·수하물 마감·보조배터리·지연 대처 등)와 모든 페이지의 푸터·상단 메뉴 링크 확인
4. **개인정보**: 실명·핸들·기존 브랜드 문자열 스캔
5. **SEO 파일**: sitemap XML 파싱·URL 정합성, robots 사이트맵
6. **Worker 정적 점검**: 키 노출 없음, 필수 요소 존재
7. **JS 실행(quickjs)**: 87건
   - XML 파서(CDATA·엔티티·반복 노드)
   - IIAC JSON/XML 정규화(상태·터미널·지연·자정 보정·코드쉐어·카운터)
   - KAC 레거시 정규화(io/공항/날짜 필터, 결항 `0000` 처리) · KAC GW 정규화
   - 오류·빈 응답 처리
   - 검색(편명 0 생략)·상태/터미널/시간창(±1·±3시간 포함) 필터·자정 시간창·배지·이스케이프
   - 공동운항 묶기/숨기기/모두 보기·대표 편 선택·묶인 편수·행 버튼 렌더링
   - 항공사별 터미널 안내(이름·코드·편명·개명 전 이름 검색, T1/T2·김포 필터, 카드 데이터 형식)
   - 핀 키·핀 매칭·카운트다운·권장 도착 시각·핀 버튼 렌더링
   - 샘플 데이터 무결성(8개 공항 × 2방향, 상태 그룹 커버, 터미널 표기)
   - 업스트림 요청 계획 · **Worker CORS/검증/키 인코딩/캐시/오류 전달** · 클라이언트↔Worker 계획 일치
   - **면세 계산기(travel.js) 25건**: 기본 면세 800달러·별도 면세·고세율 우선 공제·품목별 간이세율(15/18/19/21%, 고급 시계·가방·보석 정액+45%)·자진신고 30% 경감(20만원 한도)·미신고 가산세 40%·원화 입력·10원 절사·표시 형식

`quickjs` 가 없으면 JS 단계만 건너뜁니다: `pip install quickjs`

---

## 13. 운영 팁 · 한계

- **조회 창**: 기본 `-60분 ~ +360분`. `config.js` 의 `WINDOW_BEFORE_MIN` / `WINDOW_AFTER_MIN` 으로 조정합니다. 자정을 넘는 구간은 하루 전체(`0000~2400`)로 요청합니다.
- **자동 갱신**: `REFRESH_MS`(기본 60초), 탭이 숨겨지면 멈춥니다.
- **호출 한도**: Worker 캐시(45초)와 브라우저 캐시로 완화하지만, 트래픽이 늘면 운영계정 전환(활용사례 등록)이 필요합니다.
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
| 별도 면세 표·간이세율 표·주의 문구 | `travel.html` 2장 |
| 운임·소요시간·첫차·막차 | `travel.html` 3~5장 |
| 계산기 스타일 | `assets/style.css` 의 `면세 계산기·공항 교통(travel)` 블록 |
| 검증 | `tests/travel.test.js`, `tests/verify_site.py` 의 `check_travel()` |
