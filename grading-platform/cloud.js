/* الحفظ السحابي وتسجيل الدخول (Firebase) */
const FB_CONFIG = {
  apiKey: "AIzaSyDvlN-0IYO-rC_k1dJ5SmScqYqgO511x_E",
  authDomain: "grading-platform-cbc4e.firebaseapp.com",
  projectId: "grading-platform-cbc4e",
  storageBucket: "grading-platform-cbc4e.firebasestorage.app",
  messagingSenderId: "326636425859",
  appId: "1:326636425859:web:a55e19434199b41bd781b6"
};
// صاحب المنصة: له صلاحية التعديل. أي حساب آخر يُضاف في Firebase يكون للاطلاع والتصدير فقط.
const OWNER_EMAILS = ['tr.ahmed.soliman@gmail.com'];

// جدول الاختبارات النهائية للمواد العلمية فقط، مرتب بالتاريخ (من جدول المدرسة)
const SCIENCE_SCHEDULE = [
  {name: '🧪 كيمياء ثاني ثانوي', date: '2026-12-27', time: '07:30'},
  {name: '🔬 علوم ثاني متوسط · 🧪 كيمياء أول ثانوي · ⚛️ فيزياء ثاني ثانوي', date: '2026-12-29', time: '07:30'},
  {name: '🧬 أحياء أول ثانوي · 🧬 أحياء ثاني ثانوي · 🧪 كيمياء ثالث ثانوي', date: '2026-12-31', time: '07:30'},
  {name: '🔬 علوم الرابع والخامس ابتدائي وأول متوسط · ⚛️ فيزياء ثالث ثانوي', date: '2027-01-03', time: '07:30'},
  {name: '🔬 علوم السادس ابتدائي وثالث متوسط (بانتظار جدول الوزارة)', date: '2027-01-05', time: '07:30'},
];

firebase.initializeApp(FB_CONFIG);
const auth = firebase.auth();
const fs = firebase.firestore();
fs.enablePersistence({synchronizeTabs: true}).catch(() => {});
let synced = {}; // آخر نسخة محفوظة من كل مستند

function setSync(state) {
  const el = document.getElementById('sync'); if (!el) return;
  el.className = 'sync ' + state;
  el.textContent = {ok: '☁️ محفوظ', saving: '⏳ جارٍ الحفظ…', off: '📴 بدون إنترنت، سيُحفظ عند الاتصال', err: '⚠️ تعذّر الحفظ'}[state];
}
window.addEventListener('offline', () => setSync('off'));
window.addEventListener('online', () => setSync('ok'));

function docsOf(d) {
  const out = {'meta/main': {subjects: d.subjects, schedule: d.schedule || []}};
  Object.entries(d.rosters || {}).forEach(([k, v]) => out['rosters/' + k] = {list: v});
  d.exams.forEach(e => out['exams/' + e.id] = e);
  return out;
}

function save() {
  if (!EDIT || !db) return;
  const now = docsOf(db), batch = fs.batch(); let n = 0;
  for (const [path, data] of Object.entries(now)) {
    const s = JSON.stringify(data);
    if (synced[path] !== s) { batch.set(fs.doc(path), JSON.parse(s)); synced[path] = s; n++; }
  }
  for (const path of Object.keys(synced)) if (!now[path]) { batch.delete(fs.doc(path)); delete synced[path]; n++; }
  if (!n) return;
  setSync(navigator.onLine ? 'saving' : 'off');
  batch.commit().then(() => setSync('ok')).catch(e => { console.error(e); setSync('err'); alert('تعذّر الحفظ: ' + (e.code === 'permission-denied' ? 'هذا الحساب للاطلاع فقط.' : e.message)); });
}

async function loadCloud() {
  const [meta, rosters, exams] = await Promise.all([fs.doc('meta/main').get(), fs.collection('rosters').get(), fs.collection('exams').get()]);
  if (!meta.exists) {
    if (!EDIT) return {subjects: [], rosters: {}, exams: []};
    const d = seed(); db = d; save(); return d;
  }
  const d = {subjects: meta.data().subjects || [], schedule: meta.data().schedule || [], rosters: {}, exams: []};
  rosters.forEach(r => d.rosters[r.id] = r.data().list || []);
  exams.forEach(e => d.exams.push(e.data()));
  d.exams.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  synced = {}; for (const [p, v] of Object.entries(docsOf(d))) synced[p] = JSON.stringify(v);
  return d;
}

function loginView(msg = '') {
  document.body.classList.add('locked');
  app.innerHTML = `<div class="login reveal"><img class="glow" src="logo.png?v=6" alt="">
  <h2>تسجيل الدخول</h2><p class="mut">المنصة خاصة بالمعلم والإدارة. أدخل بيانات الدخول.</p>
  <form id="lf"><label>اسم المستخدم (البريد)</label><input id="le" type="email" autocomplete="username" required dir="ltr">
  <label>كلمة المرور</label><input id="lp" type="password" autocomplete="current-password" required dir="ltr">
  <p class="lerr">${esc(msg)}</p><button class="btn" style="width:100%;justify-content:center">دخول</button></form></div>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault(); $('.lerr').textContent = '…';
    try { await auth.signInWithEmailAndPassword($('#le').value.trim(), $('#lp').value); }
    catch (err) { $('.lerr').textContent = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(err.code) ? 'اسم المستخدم أو كلمة المرور غير صحيحة.' : err.code === 'auth/too-many-requests' ? 'محاولات كثيرة، انتظر قليلًا ثم حاول.' : err.code === 'auth/user-disabled' ? 'هذا الحساب موقوف.' : 'تعذّر الدخول: ' + err.code; }
  };
}

auth.onAuthStateChanged(async user => {
  const bar = document.getElementById('userbar');
  if (!user) { db = null; bar.innerHTML = ''; return loginView(); }
  EDIT = OWNER_EMAILS.includes((user.email || '').toLowerCase());
  document.body.classList.remove('locked');
  document.body.classList.toggle('ro', !EDIT);
  bar.innerHTML = `<span id="sync" class="sync ok">☁️ محفوظ</span><span class="who">${EDIT ? '👤 المعلم' : '🏫 الإدارة (اطلاع)'}</span><button class="btn sm light" id="logout">خروج</button>`;
  $("#logout").onclick = () => { if (confirm("تسجيل الخروج من المنصة؟")) auth.signOut(); };
  app.innerHTML = '<p class="mut" style="text-align:center;padding:40px">⏳ جارٍ تحميل البيانات…</p>';
  try {
    db = await loadCloud();
    // جدول المواد العلمية (الفصل الأول 1448هـ) يُعبّأ تلقائيًا إن كان الجدول فارغًا، ويُعدَّل من زر الجدول
    if (!(db.schedule || []).length) { db.schedule = SCIENCE_SCHEDULE.map(x => ({...x})); if (EDIT) save(); }
    route();
  }
  catch (e) { console.error(e); app.innerHTML = `<div class="note">تعذّر تحميل البيانات (${esc(e.code || e.message)}).</div>`; }
});
