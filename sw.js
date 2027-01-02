/* =========================================================================
   이륙보드 — Service Worker (22차 PWA · 24차 · 12/27 시즌 원복 · 25차 2027 전환 · 26차 신규 2종 · 27차 CLS 예약 · 28차 현지 명절 체크 · 29차 좌석 간격 비교 · 30차 반려동물 기내 동반 · 31차 솅겐 체류일수 · 32차 여권 영문 이름 변환 · 33차 여권 사진 규격 체크 · 34차 병역 미필 국외여행허가 체크 · 35차 보조배터리 Wh 계산기 · 36차 해외여행 짐 싸기 체크리스트 · 37차 전국 공항 주차요금 계산기 · 38차 해외여행 예방접종 체크리스트 · 39차 지방 공항버스·철도 요금 비교 · 40차 특수수하물 요금·규격 비교 · 41차 12/31 공식 출처 대조 · 42차 내실 2차(에어프레미아 100Wh 공지·Wh 전압차·travel 경량화) · 45차 출발 전 1분 진단기 · 46차 진단기 프리셋·보조배터리 100Wh 착지 요약 · 47차 기내 반입 4총사 3초 요약·설 연휴 3초 체크 · 48차 보조배터리 100Wh 도해 SVG 3종 CACHE_VERSION 갱신)
   -------------------------------------------------------------------------
   · HTML 문서: network-first — 배포 즉시 새 내용을 받고, 오프라인일 때만
     offline.html 을 대신 보여 줍니다(HTML 자체는 캐시하지 않아 낡은 문서가 남지 않음).
   · 같은 사이트의 정적 자산(CSS·JS·이미지): 캐시 우선 + 뒤에서 갱신(stale-while-revalidate).
   · 외부 출처(광고·애드센스·쿠팡·환율 API·운항 API 등)는 절대 가로채거나 캐시하지
     않습니다. 같은 출처라도 /api/ 경로와 sw.js·manifest 는 캐시하지 않습니다.
   · CACHE_VERSION 을 올리면 activate 단계에서 예전 캐시를 모두 지웁니다.
   ========================================================================= */
var CACHE_VERSION = 'airpick-20270102c';
var CACHE_NAME = 'airpick-static-' + CACHE_VERSION;
var OFFLINE_URL = './offline.html';

var PRECACHE = [
  './offline.html',
  './manifest.webmanifest',
  './assets/style.css',
  './assets/prefs.js',
  './assets/recent-tools.js',
  './assets/favicon.svg',
  './favicon.ico',
  './assets/apple-touch-icon.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE.map(function (u) { return new Request(u, { cache: 'reload' }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key.indexOf('airpick-') === 0 && key !== CACHE_NAME) return caches.delete(key);
        return Promise.resolve(false);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isCacheableAsset(url) {
  var p = url.pathname;
  if (p.endsWith('/sw.js') || p.endsWith('/manifest.webmanifest')) return false;
  if (p.indexOf('/api/') === 0 || p.indexOf('/worker/') === 0) return false;
  return /\.(css|js|png|jpg|jpeg|svg|webp|ico|woff2?)$/i.test(p);
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  /* 외부 출처(광고·애드센스·쿠팡·외부 API)는 절대 캐시하지 않음 — 브라우저 기본 동작에 맡깁니다. */
  if (url.origin !== self.location.origin) return;

  /* 문서 요청: network-first → 실패 시 offline.html */
  if (req.mode === 'navigate' || req.destination === 'document') {
    event.respondWith(
      fetch(req).catch(function () {
        return caches.match(OFFLINE_URL, { ignoreSearch: true }).then(function (res) {
          return res || new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><title>오프라인 — 이륙보드</title><p>오프라인 상태입니다. 인터넷에 연결된 뒤 다시 열어 주세요.</p></html>', {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        });
      })
    );
    return;
  }

  /* 정적 자산만 캐시 */
  if (!isCacheableAsset(url)) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
