// Service worker: yalnızca uygulama kabuğunu (HTML, CSS, JS, simgeler) önbelleğe alır.
// Servis (script.google.com) isteklerine ASLA dokunmaz.
//
// ÖNEMLİ: Güncelleme yaptığınızda bu SURUM'u config.js'deki SURUM ile aynı değere getirin.
// Tarayıcı yeni sürümü ancak bu dosya değiştiğinde fark eder.
const SURUM = '1.9.0';
const ONBELLEK = 'kt-' + SURUM;

const KABUK = [
  './',
  './index.html',
  './kilavuz.html',
  './manifest.webmanifest',
  './config.js',
  './css/app.css',
  './vendor/auto-animate.js',
  './vendor/tsparticles.confetti.bundle.min.js',
  './vendor/fonts/inter-latin-400-normal.woff2',
  './vendor/fonts/inter-latin-500-normal.woff2',
  './vendor/fonts/inter-latin-600-normal.woff2',
  './vendor/fonts/inter-latin-700-normal.woff2',
  './vendor/fonts/inter-latin-ext-400-normal.woff2',
  './vendor/fonts/inter-latin-ext-500-normal.woff2',
  './vendor/fonts/inter-latin-ext-600-normal.woff2',
  './vendor/fonts/inter-latin-ext-700-normal.woff2',
  './js/simgeler.js',
  './js/bicim.js',
  './js/api.js',
  './js/foto.js',
  './js/zip.js',
  './js/toplu.js',
  './js/ekranlar.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/logo-128.png'
];

self.addEventListener('install', (olay) => {
  // cache: 'reload' → tarayıcının HTTP önbelleğini atla, sunucudan taze al.
  olay.waitUntil(
    caches.open(ONBELLEK).then((c) => c.addAll(KABUK.map((u) => new Request(u, { cache: 'reload' }))))
  );
  // skipWaiting burada çağrılmaz: kullanıcı "Yenile"ye basınca çağrılır.
});

self.addEventListener('activate', (olay) => {
  olay.waitUntil(
    caches.keys()
      .then((adlar) => Promise.all(
        adlar.filter((a) => a.startsWith('kt-') && a !== ONBELLEK).map((a) => caches.delete(a))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (olay) => {
  if (olay.data && olay.data.tip === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (olay) => {
  const istek = olay.request;
  if (istek.method !== 'GET') return;
  const url = new URL(istek.url);
  if (url.origin !== self.location.origin) return; // servis ve diğer kökenler: ağdan, önbelleksiz

  olay.respondWith(
    caches.open(ONBELLEK).then(async (c) => {
      const kayitli = await c.match(istek, { ignoreSearch: true });
      if (kayitli) return kayitli;
      if (istek.mode === 'navigate') {
        // Önbellekte olmayan sayfa (ör. tanitim.html): önce internetten; olmazsa uygulamayı aç.
        try {
          return await fetch(istek);
        } catch (e) {
          const sayfa = await c.match('./index.html');
          if (sayfa) return sayfa;
          throw e;
        }
      }
      return fetch(istek);
    })
  );
});
