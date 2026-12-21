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
  ['كيمياء', 'ثاني ثانوي', '2026-12-27'],
  ['علوم', 'ثاني متوسط', '2026-12-29'], ['كيمياء', 'أول ثانوي', '2026-12-29'], ['فيزياء', 'ثاني ثانوي', '2026-12-29'],
  ['أحياء', 'أول ثانوي', '2026-12-31'], ['أحياء', 'ثاني ثانوي', '2026-12-31'], ['كيمياء', 'ثالث ثانوي', '2026-12-31'],
  ['علوم', 'الرابع ابتدائي', '2027-01-03'], ['علوم', 'الخامس ابتدائي', '2027-01-03'], ['علوم', 'أول متوسط', '2027-01-03'], ['فيزياء', 'ثالث ثانوي', '2027-01-03'],
  ['علوم', 'السادس ابتدائي (بانتظار جدول الوزارة)', '2027-01-05'], ['علوم', 'ثالث متوسط (بانتظار جدول الوزارة)', '2027-01-05'],
].map(([m, g, date]) => ({name: `${m} – ${g}`, date, time: '07:30'}));

firebase.initializeApp(FB_CONFIG);
const auth = firebase.auth();
const fs = firebase.firestore();
fs.enablePersistence({synchronizeTabs: true}).catch(() => {});
let synced = {}; // آخر نسخة محفوظة من كل مستند

function setSync(state) {
  const el = document.getElementById('sync'); if (!el) return;
  el.className = 'sync ' + state;
  const d = document.getElementById('sdot'); if (d) { d.className = 'sdot ' + state; d.title = {ok: 'محفوظ', saving: 'جارٍ الحفظ', off: 'بدون إنترنت', err: 'تعذّر الحفظ'}[state]; }
  el.textContent = {ok: '☁️ محفوظ', saving: '⏳ جارٍ الحفظ…', off: '📴 بدون إنترنت، سيُحفظ عند الاتصال', err: '⚠️ تعذّر الحفظ'}[state];
}
// العمل بدون إنترنت: عدد التعديلات المحفوظة على الجهاز ولم تُرفع بعد
let pendingN = 0, hadPending = false;
function offBar() {
  let el = document.getElementById('offbar');
  if (!el) { el = document.createElement('div'); el.id = 'offbar'; document.body.appendChild(el); }
  if (!navigator.onLine) { el.className = 'off show'; el.innerHTML = `📴 تعمل الآن بدون إنترنت · التصحيح يعمل عادي${pendingN ? ` · <b>${pendingN}</b> تعديل محفوظ على الجهاز سيُرفع تلقائيًا عند عودة الاتصال` : ''}`; return; }
  if (pendingN) { el.className = 'up show'; el.innerHTML = `⏳ جارٍ رفع <b>${pendingN}</b> تعديل…`; return; }
  if (hadPending) { hadPending = false; el.className = 'ok show'; el.innerHTML = '✅ تم رفع كل التعديلات إلى السحابة'; setTimeout(() => el.classList.remove('show'), 4000); return; }
  el.classList.remove('show');
}
window.addEventListener('offline', () => { setSync('off'); offBar(); });
window.addEventListener('online', () => { setSync(pendingN ? 'saving' : 'ok'); offBar(); });

// الأدوار: owner (صاحب المنصة) · sup (مشرف قسم: مواد قسمه فقط) · school (الإدارة: اطلاع)
let ROLE = '', PROFILE = null, loginMsg = '';
const SCHOOL_EMAIL = 'school@tarbiya-grading.app';
const deptOfSubject = id => (db && db.subjects.find(x => x.id === id) || {}).dept || 'oth';

function docsOf(d) {
  const out = {'meta/main': {schedule: d.schedule || [], signature: d.signature || '', aiKey: d.aiKey || '', migrated: true}, 'meta/students': {list: d.students || []}};
  d.subjects.forEach(x => out['subjects/' + x.id] = x);
  Object.entries(d.rosters || {}).forEach(([k, v]) => out['rosters/' + k] = {list: v, dept: (d.subjects.find(x => x.id === k) || {}).dept || 'oth'});
  d.exams.forEach(e => out['exams/' + e.id] = {...e, dept: (d.subjects.find(x => x.id === e.subjectId) || {}).dept || e.dept || 'oth'});
  if (ROLE === 'owner') Object.entries(d.users || {}).forEach(([k, v]) => out['users/' + k] = v);
  return out;
}

function save() {
  if (!EDIT || !db) return;
  try { logEdits(); } catch (e) { console.warn(e); }
  const now = docsOf(db), batch = fs.batch(); let n = 0;
  const mine = p => ROLE === 'owner' || !/^(meta|users)\//.test(p); // المشرف لا يكتب الإعدادات العامة
  for (const [path, data] of Object.entries(now)) {
    if (!mine(path)) continue;
    const s = JSON.stringify(data);
    if (synced[path] !== s) { batch.set(fs.doc(path), JSON.parse(s)); synced[path] = s; n++; }
  }
  for (const path of Object.keys(synced)) if (!now[path] && mine(path)) { batch.delete(fs.doc(path)); delete synced[path]; n++; }
  if (!n) return;
  setSync(navigator.onLine ? 'saving' : 'off');
  pendingN += n; hadPending = true; offBar();
  batch.commit().then(() => { pendingN = Math.max(0, pendingN - n); setSync(pendingN ? 'saving' : 'ok'); offBar(); }).catch(e => { pendingN = Math.max(0, pendingN - n); offBar(); throw e; }).catch(e => { console.error(e); setSync('err'); alert('تعذّر الحفظ: ' + (e.code === 'permission-denied' ? 'ليست لديك صلاحية على هذه البيانات.' : e.message)); });
}

async function loadCloud() {
  const sup = ROLE === 'sup', depts = sup ? PROFILE.depts.slice(0, 10) : null;
  const q = c => sup ? (depts.length ? fs.collection(c).where('dept', 'in', depts).get() : Promise.resolve({forEach() {}, empty: true})) : fs.collection(c).get();
  const [meta, subs, rosters, exams, users, stu] = await Promise.all([fs.doc('meta/main').get(), q('subjects'), q('rosters'), q('exams'), ROLE === 'owner' ? fs.collection('users').get() : Promise.resolve(null), fs.doc('meta/students').get().catch(() => null)]);
  if (!meta.exists && ROLE === 'owner') { const d = seed(); d.subjects.forEach(x => x.dept = guessDept(x.name)); d.users = {}; db = d; save(); return d; }
  const m = meta.exists ? meta.data() : {};
  const d = {subjects: [], schedule: m.schedule || [], signature: m.signature || '', aiKey: m.aiKey || '', rosters: {}, exams: [], users: {}, students: stu && stu.exists ? stu.data().list || [] : []};
  subs.forEach(x => d.subjects.push(x.data()));
  // ترحيل لمرة واحدة: المواد كانت داخل meta/main
  if (!d.subjects.length && (m.subjects || []).length && !sup) d.subjects = m.subjects.map(x => ({...x, dept: x.dept || guessDept(x.name)}));
  d.subjects.sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || String(a.name).localeCompare(String(b.name), 'ar'));
  rosters.forEach(r => d.rosters[r.id] = r.data().list || []);
  exams.forEach(e => d.exams.push(e.data()));
  users && users.forEach(u => d.users[u.id] = u.data());
  d.exams.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  synced = {}; for (const [p, v] of Object.entries(docsOf(d))) synced[p] = JSON.stringify(v);
  if (ROLE === 'owner' && (!m.migrated || d.exams.some(e => !e.dept))) { synced = {}; db = d; save(); } // يكتب المواد والأقسام لأول مرة
  return d;
}

function loginView(msg = '') {
  document.querySelectorAll('#ticker').forEach(x => x.remove()); const hd = document.getElementById('hdepts'); if (hd) hd.innerHTML = '';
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
  if (!user) { db = null; bar.innerHTML = ''; const m = loginMsg; loginMsg = ''; return loginView(m); }
  const email = (user.email || '').toLowerCase();
  ROLE = ''; PROFILE = null;
  if (OWNER_EMAILS.includes(email)) ROLE = 'owner';
  else {
    try { const p = await fs.doc('users/' + email).get(); if (p.exists && p.data().active !== false) { PROFILE = p.data(); ROLE = 'sup'; } } catch (_) {}
    if (!ROLE && email === SCHOOL_EMAIL) ROLE = 'school';
  }
  if (!ROLE) { loginMsg = 'هذا الحساب غير مفعّل أو موقوف. تواصل مع أ. أحمد سليمان.'; return auth.signOut(); }
  EDIT = ROLE !== 'school';
  document.body.classList.remove('locked');
  document.body.classList.toggle('ro', !EDIT);
  document.body.classList.toggle('sup', ROLE === 'sup');
  const [nm, rl] = ROLE === 'owner' ? ['أ. أحمد سليمان', 'مدير المنصة'] : ROLE === 'sup' ? [PROFILE.person || PROFILE.name || 'مشرف', (PROFILE.person ? PROFILE.name : 'مشرف') + ' · ' + PROFILE.depts.map(deptName).join('، ')] : ['الإدارة', 'اطلاع وتصدير'];
  const ini = String(nm).replace(/^أ\.\s*/, '').trim()[0] || '؟';
  bar.innerHTML = `<button class="uchip" id="uchip"><span class="ut"><b>${esc(nm)}</b><small>${esc(rl)}</small></span><i class="sdot ok" id="sdot"></i><span class="av">${esc(ini)}</span></button>
  <div class="umenu" id="umenu"><div class="umh"><span class="av big">${esc(ini)}</span><div><b>${esc(nm)}</b><small>${esc(rl)}</small><small dir="ltr">${esc(user.email)}</small></div></div>
  <div id="sync" class="sync ok">☁️ محفوظ</div>${ROLE === 'owner' ? '<a href="#/users">👥 المشرفون والصلاحيات</a><a href="#" id="umAi">🤖 قراءة الأسماء</a>' : ''}<a href="#/">🏠 الرئيسية</a><button id="logout">🚪 تسجيل الخروج</button></div>`;
  $('#uchip').onclick = e => { e.stopPropagation(); $('#umenu').classList.toggle('open'); };
  document.addEventListener('click', e => { const m = document.getElementById('umenu'); if (m && !m.contains(e.target)) m.classList.remove('open'); });
  const umAi = document.getElementById('umAi'); if (umAi) umAi.onclick = e => { e.preventDefault(); aiKeyEditor(); };
  $("#logout").onclick = () => {
    if ((pendingN || !navigator.onLine) && !confirm(`⚠️ ${pendingN ? `فيه ${pendingN} تعديل لم يُرفع للسحابة بعد` : 'أنت بدون إنترنت'}. لو خرجت الآن قد تضيع التعديلات غير المرفوعة.\nالأفضل تنتظر عودة الإنترنت. هل تريد الخروج رغم ذلك؟`)) return;
    if (confirm("تسجيل الخروج من المنصة؟")) auth.signOut();
  };
  offBar();
  // تعديلات من جلسة سابقة (أُغلق المتصفح بدون إنترنت): تُرفع تلقائيًا
  if (!navigator.onLine) fs.waitForPendingWrites().then(() => { hadPending = true; offBar(); }).catch(() => {});
  app.innerHTML = '<p class="mut" style="text-align:center;padding:40px">⏳ جارٍ تحميل البيانات…</p>';
  try {
    db = await loadCloud();
    // جدول المواد العلمية (الفصل الأول 1448هـ) يُعبّأ تلقائيًا إن كان الجدول فارغًا، ويُعدَّل من زر الجدول
    if (!(db.schedule || []).length || db.schedule.some(x => x.name.includes(' · '))) { db.schedule = SCIENCE_SCHEDULE.map(x => ({...x})); if (ROLE === 'owner') save(); }
    route();
  }
  catch (e) { console.error(e); app.innerHTML = `<div class="note">تعذّر تحميل البيانات (${esc(e.code || e.message)}).</div>`; }
});
