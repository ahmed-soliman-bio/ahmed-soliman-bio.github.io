/* يعمل بدون إنترنت: الشبكة أولًا ثم النسخة المحفوظة */
const C = 'grading-v122';
const CORE = ['./', 'index.html', 'style.css?v=122', 'theme.css?v=122', 'theme.js?v=122', 'boot.js?v=122', 'omr.js?v=122', 'app.js?v=122', 'archive.js?v=122', 'analysis.js?v=122', 'manual.js?v=122', 'review.js?v=122', 'live.js?v=122', 'cloud.js?v=122', 'help.js?v=122', 'logo.png', 'icon-192.png', 'manifest.webmanifest',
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
