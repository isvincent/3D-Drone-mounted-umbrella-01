// 離線快取：修改檔案後執行 python tools/release.py，會依內容自動更新 VERSION
const VERSION = 'drone-umbrella-d6413d45fb';
const FILES = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest',
  'js/main.js', 'js/util.js', 'js/world.js', 'js/people.js', 'js/drone.js', 'js/weather.js', 'js/physics.js', 'js/audio.js', 'js/guide.js', 'js/scenarios.js', 'js/dashboard.js', 'js/gsap-shim.js', 'js/details.js', 'js/lab.js', 'js/fleet.js', 'js/nav.js', 'js/sense.js', 'js/talk.js',
  'vendor/three.module.min.js', 'vendor/OrbitControls.js', 'vendor/RoundedBoxGeometry.js', 'vendor/BufferGeometryUtils.js', 'vendor/gsap.min.js', 'vendor/tone.js', 'vendor/rapier.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('drone-umbrella-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return hit;
    try { return await fetch(e.request); } catch (err) { if (e.request.mode === 'navigate') return c.match('index.html'); throw err; }
  }));
});
