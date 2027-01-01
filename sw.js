/* 고기없소 서비스워커 — 앱 껍데기는 캐시, 가게 타일은 최신 우선 */
const SHELL = 'gogieopso-shell-v38'; // v38: 1-2 새벽 보강(12차 정밀 격자 신설·완주 — 화성 196셀 + 중소 대도시 원주·진주·아산 164셀 = 360셀, 2.5km × 한우·육회·숯불구이·대패 → 화성 88·원주 142·진주 99·아산 58, +387곳 · 평점 +74 · 영업시간 +140 · 전화 +343 · 예약 +61 · 삼겹값 +65 · 맥주값 +14) + '네이버 메뉴 기준 · 2027-01-02' + 커버 타이틀 54,770곳 · v37: 1-1 새벽 보강(10차 정밀 격자 — 대도시급 김해·구미·포항 2.5km × 한우·육회·숯불구이·대패, 264셀 → 김해 193·포항 169·구미 116, + 11차 경기 대도시급 용인·평택 2.5km × K4, 312셀 → 용인 135·평택 114, 합계 +725곳 · 평점 +161 · 영업시간 +282 · 전화 +665 · 예약 +69 · 삼겹값 +76 · 맥주값 +19 · 백년가게 +1) + '네이버 메뉴 기준 · 2027-01-01' + 커버 타이틀 54,383곳 · v36: 12-31 새벽 보강(9차 정밀 격자 신설·완주 — 대도시급 6곳 수원·고양·창원·청주·전주·천안 2.5km × 한우·육회·숯불구이·대패, 492셀 → +779곳 · 평점 +212 · 영업시간 +347 · 전화 +723 · 예약 +74 · 삼겹값 +81 · 맥주값 +23) + '네이버 메뉴 기준 · 2026-12-31' + 커버 타이틀 53,658곳 · v35: 첫 화면 10초 실사 영상 커버(assets/video/gogieopso_cover_loop.mp4 · poster.webp, 720×1280 H.264 Main 3.1 30fps 무음 10.0초) + '전국 52,879곳 고깃집 지도' 커버 타이틀 · 영상은 프리캐시·런타임 캐시에서 제외 · v34: 12-29 새벽 보강(8차 정밀 격자 신설·완주 — 울산·세종 2.5km × 한우·육회·숯불구이·대패, 336셀 → +331곳 · 평점 +90 · 영업시간 +158 · 전화 +298 · 예약 +69 · 삼겹값 +79 · 맥주값 +13) + '네이버 메뉴 기준 · 2026-12-29' · v33: 12-28 새벽 보강(7차 정밀 격자 신설·완주 — 경기 도시 13곳 3km × 삼겹살·곱창·갈비, 178셀 → +963곳 · 평점 +324 · 영업시간 +514 · 전화 +893 · 예약 +80 · 삼겹값 +58 · 맥주값 +26) + '네이버 메뉴 기준 · 2026-12-28' · v32: 12-27 새벽 보강(6차 정밀 격자 신설·완주 — 군 단위 중소도시 36곳 486셀 → +1,180곳 · 평점 +244 · 영업시간 +560 · 전화 +1,103 · 예약 +75 · 삼겹값 +78 · 맥주값 +19 · 백년가게 +7) + '네이버 메뉴 기준 · 2026-12-27' · v31: 12-26 새벽 보강(5차 정밀 격자 신설·완주 — 경북·경남·전북·전남·충북 중소도시 531셀 → +2,201곳 · 평점 +500 · 영업시간 +1,009 · 전화 +2,018 · 예약 +68 · 삼겹값 +62 · 맥주값 +23) + '네이버 메뉴 기준 · 2026-12-26' · v30: 12-25 새벽 보강(4차 정밀 격자 완주 6,377/6,377셀 → +1,285곳 · 영업시간 +665 · 전화 +1,211 · 예약 +74 · 삼겹값 +77 · 맥주값 +17) + '네이버 메뉴 기준 · 2026-12-25' · v29: 12-24 새벽 보강(4차 정밀 격자 신설 — 경기 외곽·강원·충남 소도시·제주 동/서부 3km, 537/1,112셀 → +1,877곳 · 영업시간·전화·예약·가격) + '네이버 메뉴 기준 · 2026-12-24' · v28: 12-23 보강(3차 정밀 격자 완주 +332곳) · v27: 12-22 보강 · v26: 12-21 보강 · v25: 12-20 보강 · v24: 가격 출처 표기 · v23: 소주값 제거
const DATA = 'gogieopso-data-v1';
const SHELL_FILES = [
  './', './index.html', './cuts.js', './pkl-auth.js', './pkl-rate.js', './manifest.json',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon-32.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== SHELL && k !== DATA).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 가게 타일: 네트워크 우선(새로 구운 데이터가 바로 보이게), 실패하면 캐시
  // — 브라우저 HTTP 캐시에 옛 타일이 남아 새 가게가 안 보이는 일이 있어 no-cache 로 확인한다
  if (url.pathname.includes('/data/')) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-cache' });
        const cache = await caches.open(DATA);
        cache.put(req, fresh.clone());
        return fresh;
      } catch (err) {
        const hit = await caches.match(req);
        return hit || new Response('[]', { headers: { 'Content-Type': 'application/json' } });
      }
    })());
    return;
  }

  if (url.origin !== location.origin) return;   // 카카오/네이버/OSM 등은 그대로

  // 커버 영상·포스터는 앱 셸 프리캐시에도, 런타임 캐시에도 넣지 않는다 (Range 206 응답은 캐시 불가 → 영상 재생을 막지 않도록 그대로 통과)
  if (url.pathname.includes('/assets/video/')) return;

  e.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) {
      fetch(req).then(r => { if (r && r.ok) caches.open(SHELL).then(c => c.put(req, r)); }).catch(() => { });
      return hit;
    }
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) (await caches.open(SHELL)).put(req, fresh.clone());
      return fresh;
    } catch (err) {
      return (await caches.match('./index.html')) || Response.error();
    }
  })());
});
