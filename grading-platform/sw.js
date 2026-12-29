/* يعمل بدون إنترنت: الشبكة أولًا ثم النسخة المحفوظة */
const C = 'grading-v158';
const CORE = ['./', 'index.html', 'style.css?v=158', 'theme.css?v=158', 'theme.js?v=158', 'boot.js?v=158', 'omr.js?v=158', 'app.js?v=158', 'archive.js?v=158', 'analysis.js?v=158', 'manual.js?v=158', 'review.js?v=158', 'live.js?v=158', 'guard.js?v=158', 'cloud.js?v=158', 'help.js?v=158', 'nui.js?v=158', 'nui.css?v=158', 'logo.png', 'icon-192.png', 'manifest.webmanifest',
  'vendor/chart.umd.min.js', 'vendor/xlsx.full.min.js', 'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js', 'vendor/exam-analysis.xlsx?v=2', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // الخط العربي من Google: من النسخة المحفوظة أولًا، حتى يبقى شكل الصفحة بدون إنترنت
  if (e.request.method === 'GET' && /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); return res; })));
    return;
  }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // طلبات Firebase تمر كما هي
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, {ignoreSearch: e.request.mode === 'navigate'}).then(r => r || caches.match('index.html'))));
});
