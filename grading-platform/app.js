/* منصة التصحيح الإلكتروني – البيانات محفوظة سحابيًا (cloud.js) */
const L = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
const PASS = 0.5, TOP = 0.9, WEAK = 0.6;
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const r1 = n => Math.round(n * 10) / 10;
let charts = [];

/* ---------- بيانات تجريبية ---------- */
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const FN = ['محمد','أحمد','عبدالله','خالد','فهد','سعود','عمر','يوسف','إبراهيم','عبدالرحمن','سلطان','ناصر','فيصل','تركي','بدر','ماجد','راشد','حمد','سلمان','زياد','مشعل','نواف','هشام','وليد','ياسر','مازن'];
const LN = ['العتيبي','القحطاني','الشمري','الدوسري','الحربي','الغامدي','الزهراني','المطيري','السبيعي','العنزي','الشهري','البقمي','الرشيدي','الخالدي','السلمي','الجهني'];

function seed() {
  const R = rng(2027);
  const pick = a => a[Math.floor(R() * a.length)];
  const subjects = [
    {id: 'bio1', name: 'الأحياء 1', icon: '🧬'},
    {id: 'bio2', name: 'الأحياء 2', icon: '🌿'},
    {id: 'phy', name: 'الفيزياء', icon: '⚛️'},
    {id: 'chem', name: 'الكيمياء', icon: '⚗️'},
  ];
  const sections = ['3/1', '3/2', '3/3'];
  const roster = [];
  let n = 1001;
  sections.forEach(sec => { for (let i = 0; i < 24; i++) roster.push({num: String(n++), name: `${pick(FN)} ${pick(FN)} ${pick(FN)} ${pick(LN)}`, section: sec}); });
  const exams = subjects.map((s, si) => {
    const q = 20, opts = 4;
    const key = Array.from({length: q}, () => Math.floor(R() * opts));
    const trap = key.map(k => (k + 1 + Math.floor(R() * 3)) % opts); // بديل خاطئ شائع
    const hard = new Set([3, 7, 12, 16].map(x => (x + si) % q));
    const results = roster.map((st, i) => {
      const ability = 0.35 + R() * 0.6 + (st.section === '3/1' ? 0.08 : st.section === '3/3' ? -0.08 : 0);
      const ans = key.map((k, qi) => {
        const r = R();
        if (r < 0.02) return -2; // تظليل متعدد/غير واضح
        const p = hard.has(qi) ? ability - 0.3 : ability;
        if (R() < p) return k;
        return R() < 0.65 ? trap[qi] : Math.floor(R() * opts);
      });
      return {num: st.num, name: st.name, section: st.section, ans, essay: Math.round((3 + R() * 7) * 2) / 2, demo: true};
    });
    return {id: 'ex-' + s.id, subjectId: s.id, name: 'الاختبار النهائي', q, opts, mark: 1, essayMax: 10, sections, key, results, demo: true, date: '2027-01-10'};
  });
  return {subjects, rosters: Object.fromEntries(subjects.map(s => [s.id, roster])), exams};
}

let db = null, EDIT = false; // يُحمَّلان من cloud.js بعد تسجيل الدخول
/* الأقسام: كل مادة تتبع قسمًا، وكل مشرف يرى مواد قسمه فقط */
const DEPTS = [
  {id: 'sci', name: 'العلوم', icon: '🔬', kw: ['علوم', 'أحياء', 'احياء', 'فيزياء', 'كيمياء', 'علم الأرض', 'بيئة']},
  {id: 'math', name: 'الرياضيات', icon: '📐', kw: ['رياضيات', 'رياضيّات', 'إحصاء']},
  {id: 'isl', name: 'الدراسات الإسلامية', icon: '📖', kw: ['قرآن', 'القرآن', 'تجويد', 'توحيد', 'فقه', 'حديث', 'تفسير', 'إسلامية', 'اسلامية']},
  {id: 'ar', name: 'اللغة العربية', icon: '✍️', kw: ['لغتي', 'عربية', 'العربية', 'نحو', 'أدب', 'بلاغة', 'كفايات', 'إملاء']},
  {id: 'en', name: 'اللغة الإنجليزية', icon: '🔤', kw: ['english', 'انجليزي', 'إنجليزي', 'الإنجليزية']},
  {id: 'soc', name: 'الاجتماعيات', icon: '🌍', kw: ['اجتماعيات', 'تاريخ', 'جغرافيا', 'مواطنة', 'وطنية']},
  {id: 'oth', name: 'مواد أخرى', icon: '📘', kw: []},
];
const STAGES = ['ابتدائي', 'متوسط', 'ثانوي'];
const deptName = id => (DEPTS.find(d => d.id === id) || DEPTS[DEPTS.length - 1]).name;
const guessDept = name => (DEPTS.find(d => d.kw.some(k => String(name).toLowerCase().includes(k))) || {id: 'oth'}).id;
const myEmail = () => ((typeof auth !== "undefined" && auth.currentUser) || {}).email || "";
const myDepts = () => ROLE === 'sup' ? PROFILE.depts : DEPTS.map(d => d.id);

/* ---------- الاختبار الشامل (أقسام) ---------- */
// [رمز، اسم، عدد البدائل (0 = مكتوب)، طريقة الإجابة]
const PT = {mcq: ['📝', 'اختيار من متعدد', 4, 'يظلل أ ب ج د'], tf: ['✔✗', 'صح وخطأ', 2, 'يظلل ص أو خ'], match: ['🔗', 'التوصيل', 4, 'يظلل حرف الإجابة من العمود الثاني'],
  label: ['🏷️', 'تعيين أجزاء الرسم', 4, 'يظلل حرف الجزء على الرسم'], order: ['🔢', 'الترتيب', 4, 'يظلل رقم الترتيب'], bank: ['🧺', 'أكمل من بنك الكلمات', 4, 'يظلل حرف الكلمة المناسبة'],
  odd: ['🚫', 'الكلمة الشاذة', 4, 'يظلل حرف الكلمة المختلفة'], cls: ['🗂️', 'التصنيف', 3, 'يظلل الفئة (أ، ب، ج)'], data: ['📊', 'قراءة جدول أو رسم بياني', 4, 'يظلل الإجابة من البيانات'],
  term: ['🔤', 'اكتب المصطلح العلمي', 0, 'يكتبه في مربع · يصححه الذكاء الاصطناعي'], blank: ['✏️', 'أكمل الفراغ (كتابة)', 0, 'يكتب الكلمة في مربع · يصححه الذكاء الاصطناعي'],
  num: ['🔢', 'الإجابة الرقمية (مسائل)', 0, 'يكتب الناتج في مربع · يصححه الذكاء الاصطناعي'], essay: ['✍️', 'مقالي', 0, 'يصححه المعلم ويظلل الدرجة']};
const WR = t => PT[t] && PT[t][2] === 0 && t !== 'essay'; // أسئلة مكتوبة يقرؤها الذكاء الاصطناعي
const r1x = v => Math.round(v * 100) / 100;
const tmMax = ex => (ex.tms || []).reduce((t, e) => t + e.mark, 0);
const tmGot = (ex, r) => (ex.tms || []).reduce((t, e, k) => t + (r.tm && r.tm[k] === 1 ? e.mark : 0), 0);
const objMax = ex => r1x((ex.qm ? ex.qm.reduce((a, b) => a + b, 0) : ex.q * ex.mark) + tmMax(ex));
const essMax = ex => (ex.ess || []).reduce((t, e) => t + e.max, 0);
const optsOf = (ex, i) => ex.qo ? ex.qo[i] || ex.opts : ex.opts;
const labOf = (ex, i, o) => optsOf(ex, i) === 2 && ex.qo ? ['ص', 'خ'][o] : L[o];
const essVals = max => max <= 5 ? Array.from({length: max * 2 + 1}, (_, i) => i / 2) : Array.from({length: Math.min(10, max) + 1}, (_, i) => i);
// يحوّل أقسام الاختبار إلى أسئلة: لكل سؤال عدد بدائله ودرجته، والمقالي صفوف درجات يظللها المعلم
function applyParts(ex, parts) {
  ex.parts = parts; ex.qo = []; ex.qm = []; ex.ess = []; ex.tms = []; let from = 1, ek = 1;
  parts.forEach(p => {
    if (WR(p.t)) { p.from = ex.tms.length + 1; for (let i = 0; i < p.n; i++) ex.tms.push({t: p.t, part: p.title, mark: p.mark}); return; }
    if (p.t === 'essay') { p.from = ek; for (let i = 0; i < p.n; i++) ex.ess.push({part: p.title, max: p.max, vals: essVals(p.max)}); ek += p.n; return; }
    p.from = from; for (let i = 0; i < p.n; i++) { ex.qo.push(PT[p.t][2]); ex.qm.push(p.mark); } from += p.n;
  });
  ex.q = ex.qo.length; ex.opts = 4; ex.mark = ex.qm[0] || 1; ex.half = false; delete ex.sheet;
  ex.legend = parts.map(p => WR(p.t) ? `${p.title}: ك${p.from}${p.n > 1 ? '–ك' + (p.from + p.n - 1) : ''} (يكتب في المربعات)` : p.t === 'essay' ? `${p.title}: م${p.from}${p.n > 1 ? '–م' + (p.from + p.n - 1) : ''} (يظلل المعلم الدرجة)` : `${p.title}: ${p.from}–${p.from + p.n - 1}${p.t === 'tf' ? ' (ص = صح، خ = خطأ)' : ''}`).join(' · ');
  if (!ex.ess.length) delete ex.ess;
  if (!ex.tms.length) { delete ex.tms; delete ex.tkey; } else ex.tkey = ex.tms.map((_, k) => (ex.tkey || [])[k] || '');
}
// درجات الطالب في كل قسم
function partScores(ex, r) {
  return (ex.parts || []).map(p => { if (WR(p.t)) { const v = (r.tm || []).slice(p.from - 1, p.from - 1 + p.n); while (v.length < p.n) v.push(null); return {p, got: r1x(v.filter(x => x === 1).length * p.mark), max: r1x(p.n * p.mark), open: v.some(x => x == null)}; }
    if (p.t === 'essay') { const v = (r.es || []).slice(p.from - 1, p.from - 1 + p.n); return {p, got: v.reduce((t, x) => t + (+x || 0), 0), max: p.n * p.max, open: v.some(x => x == null)}; }
    let got = 0; for (let i = p.from - 1; i < p.from - 1 + p.n; i++) if (r.ans[i] === ex.key[i]) got += ex.qm[i]; return {p, got: r1x(got), max: r1x(p.n * p.mark)}; });
}
const partOfQ = (ex, i) => (ex.parts || []).find(p => p.t !== 'essay' && !WR(p.t) && i + 1 >= p.from && i + 1 < p.from + p.n);

/* ---------- الحساب ---------- */
function score(ex, r) {
  let c = 0, flags = 0;
  r.ans.forEach((a, i) => { if (a === ex.key[i]) c++; if (a === -2) flags++; });
  const P = ex.qm, mcq = (P ? r.ans.reduce((t, a, i) => t + (a === ex.key[i] ? P[i] || 0 : 0), 0) : c * ex.mark) + tmGot(ex, r);
  const essay = (Number(r.essay) || 0) + (r.es || []).reduce((t, v) => t + (+v || 0), 0), max = objMax(ex) + essMax(ex) + (Number(ex.essayMax) || 0);
  const total = mcq + essay;
  return {correct: c, flags, mcq, essay, total, max, pct: max ? total / max : 0};
}
function stats(ex, rows) {
  const s = rows.map(r => score(ex, r));
  if (!s.length) return {n: 0, avg: 0, hi: 0, lo: 0, pass: 0, max: score(ex, {ans: [], essay: 0}).max, list: s};
  const tot = s.map(x => x.total);
  return {n: s.length, avg: tot.reduce((a, b) => a + b, 0) / s.length, hi: Math.max(...tot), lo: Math.min(...tot), pass: s.filter(x => x.pct >= PASS).length / s.length, max: s[0].max, list: s};
}
function qAnalysis(ex, rows) {
  // معامل التمييز: الفرق بين نسبة الصحيح في أعلى 27% وأدنى 27% من الطلاب
  const ranked = rows.slice().sort((a, b) => score(ex, b).total - score(ex, a).total);
  const g = rows.length >= 4 ? Math.max(1, Math.round(rows.length * 0.27)) : 0, up = ranked.slice(0, g), dn = ranked.slice(-g);
  return ex.key.map((k, qi) => {
    const counts = Array(ex.opts).fill(0); let c = 0, flag = 0, blank = 0;
    rows.forEach(r => { const a = r.ans[qi]; if (a === k) c++; if (a >= 0) counts[a]++; else if (a === -2) flag++; else blank++; });
    let wrong = -1, wc = 0;
    counts.forEach((n, o) => { if (o !== k && n > wc) { wc = n; wrong = o; } });
    const pc = arr => arr.filter(r => r.ans[qi] === k).length / arr.length;
    return {q: qi + 1, key: k, pct: rows.length ? c / rows.length : 0, wrong, wrongPct: rows.length ? wc / rows.length : 0, flag, D: g ? pc(up) - pc(dn) : null};
  });
}
const diffLabel = p => p >= .85 ? ['سهل جدًا', 'ok'] : p >= .6 ? ['سهل', 'ok'] : p >= .3 ? ['متوسط', ''] : ['صعب', 'bad'];
const discLabel = D => D === null ? ['—', ''] : D >= .4 ? ['ممتاز', 'ok'] : D >= .3 ? ['جيد', 'ok'] : D >= .2 ? ['مقبول', 'warn'] : D >= 0 ? ['ضعيف – يُراجع', 'bad'] : ['سالب – راجع النموذج', 'bad'];
const secRows = (ex, sec) => ex.results.filter(r => !sec || r.section === sec);

/* ---------- التوجيه ---------- */
window.addEventListener('hashchange', route);
const DCOL = {sci: '#2E7D32', math: '#1565C0', isl: '#00796B', ar: '#8D5524', en: '#6A1B9A', soc: '#E65100', oth: '#546E7A'};
let CUR_DEPT = localStorage.getItem('dept') || 'all';
const barDepts = () => ROLE === 'sup' ? myDepts() : DEPTS.filter(d => d.id !== 'oth' || db.subjects.some(x => (x.dept || 'oth') === 'oth')).map(d => d.id);
const viewDepts = () => { const ok = myDepts(); if (CUR_DEPT !== 'all' && !ok.includes(CUR_DEPT)) CUR_DEPT = 'all'; if (CUR_DEPT === 'all' && ROLE === 'sup' && ok.length === 1) CUR_DEPT = ok[0]; return CUR_DEPT === 'all' ? ok : [CUR_DEPT]; };
function supOfDept(dp) {
  if (ROLE === 'sup') return PROFILE.person || PROFILE.name;
  const u = Object.values(db.users || {}).find(u => u.active !== false && (u.depts || []).includes(dp)); return u ? (u.person || u.name) : '';
}
/* شريط الأقسام + شريط الأحداث المتحرك */
function renderBars() {
  const nav = document.getElementById('hdepts'); let tk = document.getElementById('ticker');
  if (!tk) { tk = document.createElement('div'); tk.id = 'ticker'; document.querySelector('header.top').after(tk); }
  viewDepts();
  const [, page, id] = location.hash.split('/');
  const cur = page === 's' ? ((db.subjects.find(x => x.id === id) || {}).dept || 'oth') : page === 'e' ? ((db.subjects.find(x => x.id === (db.exams.find(e => e.id === id) || {}).subjectId) || {}).dept || '') : CUR_DEPT;
  const cnt = dp => db.exams.filter(e => ((db.subjects.find(x => x.id === e.subjectId) || {}).dept || 'oth') === dp).length;
  const ds = barDepts(), pills = (ROLE !== 'sup' || ds.length > 1 ? [['all', '🏫', ROLE === 'sup' ? 'أقسامي' : 'كل الأقسام', db.exams.filter(e => db.subjects.some(x => x.id === e.subjectId && ds.includes(x.dept || 'oth'))).length, '#C9A227']] : [])
    .concat(ds.map(dp => { const D = DEPTS.find(d => d.id === dp); return [dp, D.icon, D.name, cnt(dp), DCOL[dp]]; }));
  nav.innerHTML = `<div class="dseg">${pills.map(([k, ic, nm, n, c]) => `<button class="dpill ${k === cur ? 'on' : ''}" data-k="${k}" style="--dc:${c}"><i>${ic}</i><span>${nm.replace(/^(الدراسات |اللغة )/, '')}</span>${n ? `<b>${n}</b>` : ''}</button>`).join('')}</div>`;
  nav.querySelectorAll('.dpill').forEach(b => b.onclick = () => { CUR_DEPT = b.dataset.k; localStorage.setItem('dept', CUR_DEPT); if (location.hash.length > 2) location.hash = '#/'; else route(); scrollTo({top: 0, behavior: 'smooth'}); });
  const on = nav.querySelector('.on'); on && on.scrollIntoView({inline: 'center', block: 'nearest'});
  const items = tickerItems();
  const strip = items.map(t => `<span class="tki">${t}</span>`).join('<span class="tks">◆</span>');
  tk.innerHTML = `<div class="tkl"><i></i>مباشر</div><div class="tkw"><div class="tkm" style="animation-duration:${Math.max(25, items.length * 7)}s">${strip}<span class="tks">◆</span>${strip}<span class="tks">◆</span></div></div>`;
}
function tickerItems() {
  const out = [], now = Date.now(), dk = d => new Date(d + 'T12:00').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', {weekday: 'long', day: 'numeric', month: 'long'});
  const list = (db.schedule || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const today = new Date().toISOString().slice(0, 10), tmr = new Date(now + 864e5).toISOString().slice(0, 10);
  const nm = x => esc(x.name.replace(' – ', ' '));
  const tdy = list.filter(x => x.date === today), tm = list.filter(x => x.date === tmr), nxt = list.find(x => new Date(`${x.date}T${x.time || '08:00'}`).getTime() > now);
  if (tdy.length) out.push(`📝 اختبارات اليوم: <b>${tdy.map(nm).join('، ')}</b>، بالتوفيق لأبنائنا`);
  if (tm.length) out.push(`⏰ غدًا: <b>${tm.map(nm).join('، ')}</b> الساعة ${esc(tm[0].time || '')}`);
  else if (nxt && !tdy.length) { const d = Math.ceil((new Date(nxt.date + 'T00:00') - new Date(today + 'T00:00')) / 864e5); out.push(`⏳ الاختبار القادم بعد ${d} ${d > 10 ? 'يومًا' : d > 2 ? 'أيام' : 'يوم'}: <b>${nm(nxt)}</b> · ${dk(nxt.date)}`); }
  if (list.length && !nxt) out.push('🎉 انتهت الاختبارات النهائية، بارك الله في جهود الجميع');
  const vis = viewDepts();
  const rows = db.exams.map(e => ({e, s: db.subjects.find(x => x.id === e.subjectId)})).filter(r => r.s && vis.includes(r.s.dept || 'oth')).map(r => ({...r, st: stats(r.e, r.e.results)}));
  const papers = rows.reduce((a, r) => a + r.st.n, 0);
  if (papers) out.push(`✅ تم تصحيح <b>${papers}</b> ورقة إلكترونيًا في ${(k => k > 2 && k < 11 ? k + ' اختبارات' : k + ' اختبار')(rows.filter(r => r.st.n).length)}`);
  rows.filter(r => r.e.approved).sort((a, b) => b.e.approved.at - a.e.approved.at).slice(0, 2).forEach(r => out.push(`✔ اعتُمدت نتائج <b>${esc(r.s.name)}</b> – ${esc(r.e.name)}`));
  const wait = rows.filter(r => r.st.n && !r.e.approved).length; if (wait && ROLE !== 'school') out.push(`🕓 ${wait} ${wait > 2 && wait < 11 ? 'اختبارات' : 'اختبار'} بانتظار الاعتماد`);
  const best = rows.filter(r => r.st.n).sort((a, b) => b.st.pass - a.st.pass)[0];
  if (best) out.push(`🏆 أعلى نسبة نجاح: <b>${esc(best.s.name)}</b> (${Math.round(best.st.pass * 100)}%)`);
  const al = rows.filter(r => r.st.n && r.st.pass < .6).length; if (al && ROLE !== 'school') out.push(`⚠️ ${al} اختبار نسبة النجاح فيه أقل من 60% يحتاج متابعة`);
  out.push('💎 قيمتنا: الإحسان، القدوة، البهجة، الإيجابية، الشغف', '🌱 شعارنا: لنتقن فن الحياة');
  return out;
}
function route() {
  if (!db) return;
  renderBars();
  charts.forEach(c => c.destroy()); charts = [];
  const [, page, id, tab] = location.hash.split('/');
  if (page === 's') return subjectPage(id);
  if (page === 'e') return examPage(id, tab || 'grade');
  if (page === 'st') return studentPage(decodeURIComponent(id));
  if (page === 'users') return usersPage();
  if (page === 'students') return studentsPage();
  if (page === 'dash') return dashPage();
  if (page === 'archive') return archivePage();
  home();
}

/* أدوات الصفحة الرئيسية: [أيقونة، اسم، وصف، للمعلم فقط، الإجراء] */
function pickExam(title, go) {
  const list = db.exams.slice().reverse();
  if (!list.length) return alert('لا توجد اختبارات بعد. أنشئ اختبارًا من صفحة المادة.');
  if (list.length === 1) return go(list[0]);
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card"><h3>${title}: اختر الاختبار</h3><div class="list">${list.map(e => { const s = db.subjects.find(x => x.id === e.subjectId) || {}; return `<div class="item"><div><b>${esc(s.icon || '')} ${esc(s.name || '')} – ${esc(e.name)}</b><br><small>${esc(e.date)} · ${e.results.length} ورقة</small></div><button class="btn sm" data-id="${e.id}">اختيار</button></div>`; }).join('')}</div>
  <div class="row" style="margin-top:10px"><button class="btn light" id="cx">إلغاء</button></div></div>`;
  document.body.appendChild(m);
  m.querySelector('#cx').onclick = () => m.remove();
  m.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { m.remove(); go(db.exams.find(e => e.id === b.dataset.id)); });
}
function findStudentModal() {
  const all = [...new Map([...(db.students || []), ...Object.values(db.rosters).flat(), ...db.exams.flatMap(e => e.results).filter(r => !r.pending)].map(r => [normName(r.name), r])).values()];
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card"><h3>👤 ملف الطالب</h3><input id="q" placeholder="اكتب اسم الطالب أو رقمه"><div id="res" class="list"></div><div class="row" style="margin-top:10px"><button class="btn light" id="cx">إغلاق</button></div></div>`;
  document.body.appendChild(m);
  const q = m.querySelector('#q'); q.focus();
  q.oninput = () => { const t = q.value.trim(); m.querySelector('#res').innerHTML = (t ? all.filter(r => normName(r.name).includes(normName(t)) || String(r.num) === t).slice(0, 12) : []).map(r => `<div class="item"><div><b>${esc(r.name)}</b><br><small>${r.grade ? esc(r.grade) + ' · ' : ''}${esc(r.section)}</small></div><a class="btn sm" href="#/st/${encodeURIComponent(r.num)}">فتح الملف</a></div>`).join(''); };
  m.onclick = e => { if (e.target.id === 'cx' || e.target.closest('a')) m.remove(); };
}
let installEvt; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
function installHelp() {
  if (installEvt) return installEvt.prompt();
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card"><h3>📱 تثبيت المنصة كتطبيق</h3>
  <p><b>آيفون / آيباد (Safari):</b> اضغط زر المشاركة <b>⬆️</b> ثم «إضافة إلى الشاشة الرئيسية».</p>
  <p><b>ماك (Safari):</b> من قائمة «ملف» اختر «إضافة إلى Dock».</p>
  <p><b>أندرويد أو Chrome:</b> من القائمة ⋮ اختر «تثبيت التطبيق».</p>
  <p class="mut">بعد التثبيت تفتح المنصة بأيقونة المدرسة مثل أي تطبيق، وتعمل حتى لو كان الإنترنت ضعيفًا.</p>
  <div class="row"><button class="btn" id="cx">تم</button></div></div>`;
  document.body.appendChild(m); m.querySelector('#cx').onclick = () => m.remove();
}
const TOOLS = [
  ['📷', 'تصحيح بالتظليل', 'اطبع ورقة التظليل وصوّر أوراق الطلاب', true, () => pickExam('التصحيح', e => location.hash = `#/e/${e.id}/grade`)],
  ['📱', 'تطبيق على الجوال', 'ثبّت المنصة على الشاشة الرئيسية', false, installHelp],
  ['👤', 'ملف الطالب', 'تطور درجات أي طالب في كل المواد', false, findStudentModal],
  ['🖨️', 'تقرير الإدارة PDF', 'تقرير جاهز للطباعة بضغطة', false, () => pickExam('تقرير الإدارة', e => adminReport(e, db.subjects.find(x => x.id === e.subjectId)))],
  ['🔍', 'الصعوبة والتمييز', 'جودة كل سؤال في الاختبار', false, () => pickExam('تحليل الأسئلة', e => location.hash = `#/e/${e.id}/analysis`)],
  ['📤', 'بطاقة ولي الأمر', 'صورة نتيجة الطالب للواتساب', false, () => pickExam('بطاقات أولياء الأمور', e => location.hash = `#/e/${e.id}/results`)],
  ['📅', 'جدول الاختبارات', 'المواعيد والعدّ التنازلي', 'owner', schedEditor],
  ['👥', 'المشرفون والصلاحيات', 'حسابات مشرفي الأقسام', 'owner', () => location.hash = '#/users'],
  ['📈', 'لوحة المتابعة', 'إنجاز كل قسم ومشرف ومقارنة الفصول', false, () => location.hash = '#/dash'],
  ['🗄️', 'أرشيف الأوراق', 'صور أوراق الطلاب المرفوعة لكل اختبار', false, () => location.hash = '#/archive'],
  ['💾', 'نسخة احتياطية', 'احفظ كل الاختبارات والنتائج على جهازك', false, backupTool],
  ['🎓', 'سجل الطلاب', 'كشوف الصفوف والفصول للمدرسة', false, () => location.hash = '#/students'],
  ['🤖', 'قراءة الأسماء', 'قراءة اسم الطالب المكتوب بخط اليد', 'owner', () => aiKeyEditor()],
];
const toolOK = t => t[3] === 'owner' ? ROLE === 'owner' : EDIT || !t[3];
function home() {
  const VALUES = [['💎','الإحسان','إتقان المنسوب لعمله وإجادته لكل كبيرة وصغيرة داخل البيئة المدرسية وخارجها، والإحسان جزء من عقيدة المسلم.'],['🌟','القدوة','أن يكون المنسوب المثل الأعلى الذي يُقتدى به في تصرفاته وأفعاله، حيث يطابق قوله عمله وتصرفه؛ لأن المتعلم يتعلم بالقدوة أكثر من تعلمه من النص والمحاضرة.'],['😊','البهجة','هي شعور يكون بابتسامة أو ضحكة وتنتقل إلى من حولنا، فتعاملنا مع أحباب الله يحتم علينا إضافة البهجة إلى بيئة المدارس.'],['⚡','الإيجابية','الحافز الذي يدفعنا للنجاح وتحقيق الأهداف رغمًا عن التحديات، والإيمان أن قادم الأيام أجمل، ويكون ذلك من خلال ما نقوم به اليوم دون تذمر أو استثقال أو جفاف.'],['🔥','الشغف','هو الحافز والداعم لنا لهذه الرسالة النبيلة، فلا نيأس حتى نصل إلى غايتنا لنكون المدرسة الأنموذج في الشرق الأوسط.']];
  app.innerHTML = `<div class="home">${ROLE === 'owner' && (!db.aiKey || !(db.students || []).length) ? `<section class="qsetup reveal"><h2>⚙️ خطوتين لتجهيز المنصة</h2>
    <div class="qs ${(db.students || []).length ? 'done' : ''}"><span>1</span><div><b>كشف الطلاب</b><small>${(db.students || []).length ? `✔ تم (${db.students.length} طالب)` : 'اضغط الزر واختر ملف «سجل الطلاب الموحد 1448»'}</small></div>${(db.students || []).length ? '' : '<label class="btn gold">📥 اختر الملف<input type="file" id="qsF" accept=".xlsx,.xls" hidden></label>'}</div>
    <div class="qs ${db.aiKey ? 'done' : ''}"><span>2</span><div><b>مفتاح قراءة الأسماء</b><small>${db.aiKey ? '✔ تم' : 'الصق المفتاح اللي يبدأ بـ AQ. واضغط حفظ'}</small></div>${db.aiKey ? '' : '<input id="qsK" dir="ltr" placeholder="AQ.…"><button class="btn gold" id="qsS">💾 حفظ</button>'}</div></section>` : ''}<section class="hero2 reveal"><img class="glow" src="logo.png?v=6" alt="شعار المدرسة"><div><h2>مرحبًا بك في منصة التصحيح الإلكتروني</h2>
  <p>صوّر ورقة الطالب، والمنصة تصحح وتحلل وتستخرج النتائج في ثوانٍ</p><span class="motto">شعارنا: لنتقن فن الحياة</span></div></section>
  <section class="sched2 reveal"><div class="s2h"><span class="s2i">📅</span><div><h2>جدول الاختبارات النهائية · المواد العلمية</h2><small>الفصل الدراسي الأول – 1448هـ / 2026–2027م</small></div>${ROLE === 'owner' ? '<button class="btn sm light" id="editSched">✏️ تعديل الجدول</button>' : ''}</div>
  ${schedHTML()}</section>
  ${deptHero()}<div id="board"></div>
  <div class="sec-title"><h2>${CUR_DEPT !== 'all' ? 'مواد ' + deptName(CUR_DEPT) : ROLE === 'sup' ? 'مواد قسمي' : 'المواد الدراسية'}</h2></div>
  ${viewDepts().map(dp => { const subs = db.subjects.filter(x => (x.dept || 'oth') === dp); const D = DEPTS.find(d => d.id === dp);
    if (!subs.length && !(EDIT && (ROLE === 'sup' || dp === 'sci' || CUR_DEPT === dp))) return '';
    return `<div class="dept-h">${D.icon} ${D.name}</div><div class="grid">${subs.map((s, i) => {
      const n = db.exams.filter(e => e.subjectId === s.id).length;
      return `<a class="card subj reveal" style="animation-delay:${.1 + i * .1}s" href="#/s/${s.id}"><span class="ic">${esc(s.icon)}</span><b>${esc(s.name)}</b><small>${s.stage ? esc(s.stage) + ' · ' : ''}${n} اختبار</small></a>`;
    }).join('')}${EDIT ? `<div class="card subj add reveal own addSubj" data-d="${dp}"><span class="ic">➕</span><b>إضافة مادة</b></div>` : ''}</div>`; }).join('')}
  ${ROLE === 'owner' ? `<div class="row" style="margin-top:8px"><button class="btn light" id="addSubjAny">➕ إضافة مادة لقسم آخر</button></div>` : ''}
  <div class="sec-title"><h2>أدوات المنصة</h2></div>
  <div class="tools">${TOOLS.map((t, i) => toolOK(t) ?  `<button class="tool reveal" style="animation-delay:${i * .06}s" data-t="${i}"><span>${t[0]}</span><b>${t[1]}</b><small>${t[2]}</small></button>` : '').join('')}</div>
  <div class="note reveal" style="margin-top:18px;animation-delay:.5s">طريقة العمل: اختر المادة ← أنشئ اختبارًا وأدخل نموذج الإجابة ← صوّر أوراق التظليل ← تظهر الدرجات والإحصائيات ويمكن تصديرها Excel.</div>
  <div class="sec-title"><h2>رؤيتنا ورسالتنا</h2></div>
  <section class="vm"><div class="vmc reveal"><i>◎</i><h3>الرؤية</h3><p>أن نكون المؤسسة التعليمية الأنموذج في الشرق الأوسط من حيث تميز الخريجين من الناحية الشخصية والأخلاقية.</p></div>
  <div class="vmc reveal" style="animation-delay:.15s"><i>✦</i><h3>الرسالة</h3><p>تمكين المتعلمين من اكتساب المعارف والمهارات اللازمة ليصبحوا مواطنين مفكرين ومتعلمين مدى الحياة، مساهمين في بناء هذا العالم المتغير، مع التزامهم بالقيم الإسلامية وتمكنهم من لغتهم العربية.</p></div></section>
  <div class="sec-title"><h2>قيم المدارس</h2></div>
  <div class="values">${VALUES.map((v, i) => `<div class="val reveal" style="animation-delay:${i * .08}s"><span>${v[0]}</span><b>${v[1]}</b><small>${v[2]}</small></div>`).join('')}</div>
  <blockquote class="quote reveal">«المعيار الحقيقي لنجاح المعلم ليس الدرجة التي يحصل عليها طلابه، إنما هو تأثرهم بشخصيته، واقتداؤهم بفضائله»<cite>الدكتور محمد الرشيد – رحمه الله –</cite></blockquote></div>`;
  tickCountdown();
  ROLE === 'owner' && ($('#editSched').onclick = schedEditor);
  board();
  app.querySelectorAll('.tool').forEach(b => b.onclick = () => TOOLS[+b.dataset.t][4]());
  app.querySelectorAll('.addSubj').forEach(b => b.onclick = () => subjectEditor(null, b.dataset.d));
  const aa = $('#addSubjAny'); if (aa) aa.onclick = () => subjectEditor(null, 'math');
  const qf = $('#qsF'); if (qf) qf.onchange = async e => { await importStudents([...e.target.files]); location.hash = '#/'; home(); };
  const qs = $('#qsS'); if (qs) qs.onclick = () => { const v = $('#qsK').value.trim(); if (!/^(AQ\.|AIza)/.test(v)) return alert('الصق المفتاح كامل (يبدأ بـ AQ.)'); db.aiKey = v; save(); home(); alert('✔ تم حفظ المفتاح.'); };
}

function subjectPage(id) {
  const s = db.subjects.find(x => x.id === id); if (!s) return home();
  const exams = db.exams.filter(e => e.subjectId === id).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const roster = subjRoster(id);
  const secs = [...new Set(roster.map(r => r.section))];
  const dp = s.dept || 'oth', D = DEPTS.find(d => d.id === dp), col = DCOL[dp] || '#1F6B3A';
  const all = exams.map(e => ({e, st: stats(e, e.results)})), papers = all.reduce((a, x) => a + x.st.n, 0);
  const passAll = papers ? Math.round(all.reduce((a, x) => a + x.st.pass * x.st.n, 0) / papers * 100) : 0;
  const avgAll = papers ? Math.round(all.reduce((a, x) => a + (x.st.max ? x.st.avg / x.st.max : 0) * x.st.n, 0) / papers * 100) : 0;
  const ring = (pct, n) => { const c = !n ? '#b9c4bd' : pct >= 75 ? '#1d9b3c' : pct >= 60 ? '#d39a12' : '#d0402b', L2 = 2 * Math.PI * 26;
    return `<div class="xring" style="--rc:${c}"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" class="bg"/><circle cx="32" cy="32" r="26" class="fg" stroke-dasharray="${(n ? pct : 0) / 100 * L2} ${L2}"/></svg><b>${n ? pct + '%' : '—'}</b><small>النجاح</small></div>`; };
  const card = ({e, st}, i) => {
    const keyOk = e.keySet || e.key.some(k => k !== 0), graded = st.n > 0, pend = e.results.filter(r => r.pending).length, pct = Math.round(st.pass * 100);
    const steps = [['🔑', 'النموذج', keyOk], ['✅', 'التصحيح', graded], ['✔', 'الاعتماد', !!e.approved]];
    const badge = pend ? `<span class="xb warn">🟠 ${pend} اسم ناقص</span>` : e.approved ? '<span class="xb ok">✔ معتمد</span>' : graded ? '<span class="xb wait">⏳ بانتظار الاعتماد</span>' : keyOk ? '<span class="xb info">📷 جاهز للتصحيح</span>' : '<span class="xb info">🔑 أدخل النموذج</span>';
    return `<a class="xcard reveal" style="animation-delay:${.05 + i * .07}s" href="#/e/${e.id}/${graded ? 'results' : 'grade'}">
      <div class="xtop"><div class="xinfo"><h3>${esc(e.name)}</h3>
        <div class="xchips"><span>📝 ${e.q} سؤالًا</span>${e.sections.length ? `<span>👥 ${esc(e.sections.join('، '))}</span>` : ''}${e.date ? `<span>📅 ${esc(e.date)}</span>` : ''}<span>📄 ${st.n} ورقة</span></div></div>
        ${ring(pct, st.n)}</div>
      <div class="xsteps">${steps.map(([ic, t, ok], k) => `<span class="${ok ? 'on' : ''}"><i>${ic}</i>${t}</span>${k < 2 ? `<em class="${ok ? 'on' : ''}"></em>` : ''}`).join('')}</div>
      <div class="xfoot">${badge}${graded ? `<small>المتوسط ${st.max ? Math.round(st.avg / st.max * 100) : 0}%</small>` : ''}
        <div class="xacts">${EDIT ? `<button data-go="#/e/${e.id}/grade" title="تصحيح">📷</button>` : ''}<button data-go="#/e/${e.id}/results" title="النتائج">📋</button><button data-go="#/e/${e.id}/stats" title="الإحصائيات">📊</button><button data-go="#/e/${e.id}/review" title="الاعتماد">✔</button></div></div></a>`;
  };
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> › ${esc(s.name)}</div>
  <section class="shero reveal" style="--dc:${col}"><span class="sic">${esc(s.icon)}</span><div class="stx"><h2>${esc(s.name)}</h2><small>${D.icon} قسم ${D.name}${s.grade ? ' · ' + esc(s.grade) : s.stage ? ' · ' + esc(s.stage) : ''}</small></div>
    <div class="dst"><div><b>${exams.length}</b><small>اختبار</small></div><div><b>${papers}</b><small>ورقة مصححة</small></div><div><b>${papers ? avgAll + '%' : '—'}</b><small>المتوسط</small></div><div><b>${papers ? passAll + '%' : '—'}</b><small>النجاح</small></div></div></section>
  ${EDIT ? `<div class="sacts"><button class="sact" id="newEx" style="--ac:#1F6B3A"><i>➕</i><b>اختبار جديد</b><small>نموذج، تصحيح، نتائج</small></button>
    ${s.grade && (db.students || []).some(r => r.grade === s.grade) ? `<a class="sact" href="#/students" style="--ac:#1565C0"><i>🎓</i><b>طلاب ${esc(s.grade)}</b><small>${roster.length} طالبًا من سجل المدرسة</small></a>`
      : `<label class="sact" style="--ac:#1565C0"><i>📥</i><b>كشف الطلاب</b><small>${roster.length ? `${roster.length} طالبًا · تحديث من Excel` : 'اربط المادة بصفها من ✏️ أو ارفع Excel'}</small><input type="file" id="rosterF" accept=".xlsx,.xls,.csv" hidden></label>`}
    <button class="sact" id="edSubj" style="--ac:#8D5524"><i>✏️</i><b>القسم والصف</b><small>${esc(deptName(dp))}${s.grade ? ' · ' + esc(s.grade) : ' · اختر الصف'}</small></button>
    ${s.id.length > 4 && ROLE === 'owner' ? `<button class="sact" id="delSubj" style="--ac:#c0392b"><i>🗑️</i><b>حذف المادة</b><small>للمدير فقط</small></button>` : ''}</div>` : ''}
  <div class="sec-title"><h2>الاختبارات</h2></div>
  <div class="xgrid">${all.length ? all.map(card).join('') : `<div class="xempty"><div>📝</div><b>لا توجد اختبارات بعد</b>${EDIT ? '<small>اضغط «اختبار جديد» للبدء</small>' : ''}</div>`}</div>
  <div class="sec-title"><h2>كشف الطلاب</h2></div>
  ${secs.length ? `<div class="secg">${secs.map((x, i) => `<button class="secc reveal" style="animation-delay:${i * .05}s" data-s="${esc(x)}"><b>${esc(x)}</b><small>${roster.filter(r => r.section === x).length} طالب</small></button>`).join('')}</div>`
    : `<p class="mut">لم يُرفع كشف طلاب بعد. الكشف ملف Excel بثلاثة أعمدة: رقم الطالب، الاسم الرباعي، الشعبة.</p>`}
  <div class="sq"><span>🔎</span><input id="stq" placeholder="ابحث باسم الطالب أو رقمه لفتح ملفه"></div><div id="stl" class="card list" style="display:none"></div>`;
  app.querySelectorAll('.xacts button').forEach(b => b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); location.hash = b.dataset.go; });
  app.querySelectorAll('.secc').forEach(b => b.onclick = () => { const box = $('#stl'), L3 = roster.filter(r => r.section === b.dataset.s);
    app.querySelectorAll('.secc').forEach(x => x.classList.toggle('on', x === b));
    box.style.display = ''; box.innerHTML = L3.map(r => `<a class="item" href="#/st/${encodeURIComponent(r.num)}"><div><b>${esc(r.name)}</b><br><small>${esc(r.num)} · ${esc(r.section)}</small></div><span class="mut">ملف الطالب ←</span></a>`).join(''); });
  $('#stq').oninput = e => {
    const q = e.target.value.trim(), box = $('#stl');
    const hits = q ? roster.filter(r => r.name.includes(q) || String(r.num).includes(q)).slice(0, 12) : [];
    box.style.display = hits.length ? '' : 'none';
    box.innerHTML = hits.map(r => `<div class="item"><div><b>${esc(r.name)}</b><br><small>${esc(r.num)} · ${esc(r.section)}</small></div><a class="btn sm" href="#/st/${encodeURIComponent(r.num)}">ملف الطالب</a></div>`).join('');
  };
  if (!EDIT) return;
  $('#newEx').onclick = () => newExam(s, secs);
  $('#edSubj').onclick = () => subjectEditor(s);
  const rf = $('#rosterF'); if (rf) rf.onchange = e => readRoster(e.target.files[0], s.id);
  const d = $('#delSubj'); if (d) d.onclick = () => { if (confirm('حذف المادة واختباراتها؟')) { db.subjects = db.subjects.filter(x => x.id !== id); db.exams = db.exams.filter(x => x.subjectId !== id); save(); location.hash = '#/'; } };
}

function readRoster(file, sid) {
  if (!file) return;
  const fr = new FileReader();
  fr.onload = () => {
    const wb = XLSX.read(fr.result, {type: 'array'});
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header: 1}).filter(r => r.length >= 2);
    const body = isNaN(Number(rows[0]?.[0])) ? rows.slice(1) : rows;
    const list = body.map(r => ({num: String(r[0]).trim(), name: String(r[1] || '').trim(), section: String(r[2] || 'بدون شعبة').trim()})).filter(r => r.num && r.name);
    if (!list.length) return alert('لم أجد بيانات. تأكد أن الأعمدة: رقم الطالب، الاسم، الشعبة.');
    db.rosters[sid] = list; save(); alert(`تم رفع ${list.length} طالبًا.`); subjectPage(sid);
  };
  fr.readAsArrayBuffer(file);
}

function parseKey(txt, q, opts) {
  txt = txt.replace(/(^|[\s\-–:.)])ص(?=$|[\s,،])/g, '$1أ').replace(/(^|[\s\-–:.)])خ(?=$|[\s,،])/g, '$1ب').replace(/✓|✔/g, 'أ').replace(/✗|✘/g, 'ب');
  const t = txt.replace(/[0-9٠-٩]+\s*[-–:.)]\s*/g, ' ').replace(/هـ/g, 'ه').split(/[\s,،]+/).filter(Boolean);
  const letters = t.length >= q ? t : [...txt.replace(/[^أابجدهـو]/g, '').replace(/هـ/g, 'ه')];
  const map = {'أ': 0, 'ا': 0, 'ب': 1, 'ج': 2, 'د': 3, 'ه': 4, 'و': 5};
  const k = letters.slice(0, q).map(x => map[x[0]]);
  return k.length === q && k.every(x => x !== undefined && x < opts) ? k : null;
}

function newExam(s, secs) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card"><h3>اختبار جديد – ${esc(s.name)}</h3>
  <label>اسم الاختبار</label><input id="n" value="اختبار نهائي">
  <div class="form2"><div><label>عدد الأسئلة</label><input id="q" type="number" value="20" min="1" max="100"></div>
  <div><label>عدد البدائل</label><select id="o"><option>3</option><option selected>4</option><option>5</option></select></div>
  <div><label>درجة كل سؤال</label><input id="mk" type="number" value="1" step="0.5" min="0.5"></div>
  <div><label>درجة المقالي (يدوي)</label><input id="es" type="number" value="10" min="0"></div></div>
  <label>شكل ورقة التظليل</label><select id="fm"><option value="half" selected>نصف ورقة A4 · نسختان في الورقة تُقصّان · بدون رقم (الاسم بخط اليد)</option><option value="top">ورقة A4 · الإجابات في النصف العلوي وتحتها بيانات الطالب ورسالة تشجيعية</option><option value="full">ورقة A4 كاملة بالأعمدة · فيها رقم الطالب</option><option value="parts">🧩 اختبار شامل بأقسام: اختيار، صح وخطأ، توصيل، تعيين، ترتيب، مقالي</option></select>
  <div id="pz" class="pz" hidden><b>✅ علّم على أنواع الأسئلة الموجودة في اختبارك فقط</b><small class="mut">حدد عدد الأسئلة ودرجة السؤال لكل نوع. ورقة الإجابة تطلع فيها الأنواع اللي اخترتها بس، بنفس ترتيب القائمة، وأرقام الأسئلة تتسلسل تلقائيًا.</small><div id="pzl" class="pzg"></div>
  <div id="tkW" hidden><label>🔤 الإجابات الصحيحة للأسئلة المكتوبة بالترتيب (ك1، ك2…)، كل إجابة في سطر</label><textarea id="tk" rows="3" placeholder="البناء الضوئي&#10;الميتوكوندريا&#10;9.8"></textarea></div><div id="pzSum" class="pzs"></div></div>
  <label>الفصول المشمولة</label>${secs.length ? `<div class="deptc" id="scb">${secs.map(x => `<label><input type="checkbox" value="${esc(x)}" checked> ${esc(x)} <small class="mut">(${subjRoster(s.id).filter(r => r.section === x).length})</small></label>`).join('')}</div>` : `<input id="sc" value="3/1، 3/2">`}
  <label>نموذج الإجابة (اختياري هنا: اكتب الحروف مثل 1-أ 2-ج … أو اتركه فارغًا وتختار الإجابات بالضغط في الخطوة التالية)</label><textarea id="k" placeholder="1-أ 2-ج 3-ب 4-د"></textarea>
  
  <div class="row"><button class="btn" id="ok">حفظ الاختبار</button><button class="btn light" id="cx">إلغاء</button></div></div>`;
  document.body.appendChild(m);
  m.querySelector('#cx').onclick = () => m.remove();
  // محرر الأقسام للاختبار الشامل
  const D0 = {mcq: 10, tf: 5}, mx = t => t === 'essay' ? 6 : WR(t) ? 10 : 80;
  m.querySelector('#pzl').innerHTML = Object.entries(PT).map(([t, v]) => `<div class="pzc${D0[t] ? ' on' : ''}" data-t="${t}"><label class="pzh"><input type="checkbox" class="pc"${D0[t] ? ' checked' : ''}><span class="pzi">${v[0]}</span><span><b>${v[1]}</b><small>${v[3]}</small></span></label>
    <div class="pzf"><label>عدد <input class="pn" type="number" min="1" max="${mx(t)}" value="${D0[t] || (t === 'essay' ? 2 : 4)}"></label><label>${t === 'essay' ? 'درجة كل سؤال' : 'درجة السؤال'} <input class="pv" type="number" min="0.5" step="0.5" max="${t === 'essay' ? 10 : 20}" value="${t === 'essay' ? 3 : 1}"></label></div></div>`).join('');
  const readParts = () => [...m.querySelectorAll('.pzc')].filter(c => c.querySelector('.pc').checked).map(c => { const t = c.dataset.t, n = Math.min(mx(t), Math.max(1, +c.querySelector('.pn').value || 1)), v = +c.querySelector('.pv').value || 1;
    return t === 'essay' ? {t, title: PT[t][1], n, max: Math.min(10, Math.round(v))} : {t, title: PT[t][1], n, mark: v}; });
  const cnt = (P, f) => P.filter(f).reduce((t, p) => t + p.n, 0);
  const pzSum = () => { const P = readParts(), o = P.filter(p => p.t !== 'essay' && !WR(p.t)), w = P.filter(p => WR(p.t)), e = P.filter(p => p.t === 'essay');
    const nw = cnt(P, p => WR(p.t)), ne = cnt(P, p => p.t === 'essay'), cap = Math.min(80, OMR.partsCap(nw, ne)), no = cnt(o, () => 1);
    m.querySelector('#tkW').hidden = !nw;
    const tot = r1x(P.reduce((t, p) => t + p.n * (p.t === 'essay' ? p.max : p.mark), 0));
    m.querySelector('#pzSum').innerHTML = !P.length ? '<span class="pill warn">اختر نوعًا واحدًا على الأقل</span>' : `<b>الدرجة الكلية: ${tot}</b> · ${no} سؤال تظليل${nw ? ` · ${nw} سؤال مكتوب` : ''}${ne ? ` · ${ne} مقالي` : ''}` +
      (no > cap ? ` <span class="pill bad">ورقة الإجابة تتسع لـ ${cap} سؤال تظليل فقط مع هذه الاختيارات</span>` : '') + (nw > 10 ? ' <span class="pill bad">أقصى عدد للأسئلة المكتوبة 10</span>' : '') + (ne > 6 ? ' <span class="pill bad">أقصى عدد للمقالي 6</span>' : ''); };
  m.querySelectorAll('.pzc').forEach(c => { const cb = c.querySelector('.pc'); cb.onchange = () => { c.classList.toggle('on', cb.checked); pzSum(); }; c.querySelectorAll('.pzf input').forEach(x => x.oninput = () => { if (!cb.checked) { cb.checked = true; c.classList.add('on'); } pzSum(); }); });
  m.querySelector('#fm').onchange = () => { const on = m.querySelector('#fm').value === 'parts'; m.querySelector('#pz').hidden = !on; m.querySelector('.form2').style.display = on ? 'none' : ''; m.querySelector('.card').classList.toggle('wide', on); pzSum(); };
  m.querySelector('#ok').onclick = () => {
    const v = id => m.querySelector('#' + id).value;
    if (v('fm') === 'parts') {
      const P = readParts(), nw = cnt(P, p => WR(p.t)), ne = cnt(P, p => p.t === 'essay'), oq = cnt(P, p => p.t !== 'essay' && !WR(p.t)), cap = Math.min(80, OMR.partsCap(nw, ne));
      if (!P.length) return alert('علّم على نوع واحد من الأسئلة على الأقل.');
      if (oq > cap) return alert(`ورقة الإجابة تتسع لـ ${cap} سؤال تظليل فقط مع الأسئلة المكتوبة والمقالية المختارة. قلّل العدد.`);
      if (nw > 10) return alert('أقصى عدد للأسئلة المكتوبة (المصطلح، أكمل الفراغ، الرقمية) 10 أسئلة.');
      if (ne > 6) return alert('أقصى عدد للأسئلة المقالية في ورقة الإجابة 6 أسئلة.');
      const ex = {id: uid(), subjectId: s.id, name: v('n') || 'اختبار', essayMax: 0, sections: m.querySelector('#scb') ? [...m.querySelectorAll('#scb input:checked')].map(c => c.value) : v('sc').split(/[،,]/).map(x => x.trim()).filter(Boolean), results: [], date: new Date().toISOString().slice(0, 10)};
      ex.tkey = v('tk').split(/\n+/).map(x => x.trim()).filter(Boolean);
      applyParts(ex, P);
      const empty = !v('k').trim(), key = empty ? Array(ex.q).fill(0) : parseKey(v('k'), ex.q, 4);
      if (!key) return alert(`نموذج الإجابة يجب أن يحوي ${ex.q} إجابة (أ ب ج د، ولصح وخطأ: ص أو خ).`);
      ex.key = key; if (!empty) ex.keySet = true;
      db.exams.push(ex); save(); m.remove(); location.hash = `#/e/${ex.id}`; if ((empty && ex.q) || (ex.tms && ex.tkey.some(x => !x))) setTimeout(() => keyEditor(ex, () => route()), 300); return;
    }
    const q = +v('q'), opts = +v('o'), empty = !v('k').trim(), key = empty ? Array(q).fill(0) : parseKey(v('k'), q, opts);
    const half = v('fm') !== 'full';
    if (half && q > OMR.halfCap(opts)) return alert(`نصف الورقة يتسع حتى ${OMR.halfCap(opts)} سؤالًا مع ${opts} بدائل. اختر الورقة الكاملة أو قلّل الأسئلة.`);
    if (!key) return alert(`نموذج الإجابة يجب أن يحوي ${q} إجابة من الحروف المسموحة (${L.slice(0, opts).join(' ')}).`);
    const ex = {id: uid(), subjectId: s.id, name: v('n') || 'اختبار', q, opts, mark: +v('mk') || 1, essayMax: +v('es') || 0, sections: m.querySelector('#scb') ? [...m.querySelectorAll('#scb input:checked')].map(c => c.value) : v('sc').split(/[،,]/).map(x => x.trim()).filter(Boolean), key, results: [], date: new Date().toISOString().slice(0, 10)};
    if (half) ex.half = true;
    if (!empty) ex.keySet = true;
    if (v('fm') === 'top') ex.sheet = 'top';
    db.exams.push(ex); save(); m.remove(); location.hash = `#/e/${ex.id}`; if (empty) setTimeout(() => keyEditor(ex, () => route()), 300);
  };
}

/* ---------- صفحة الاختبار ---------- */
function examPage(id, tab) {
  const ex = db.exams.find(e => e.id === id); if (!ex) return home();
  const s = db.subjects.find(x => x.id === ex.subjectId);
  const T = {grade: '📷 التصحيح', results: '📋 النتائج', stats: '📊 الإحصائيات', analysis: '🔍 تحليل الأسئلة', review: `${ex.approved ? '✔' : '⏳'} الاعتماد والملاحظات${(ex.notes || []).length ? ` (${ex.notes.length})` : ''}`, log: '🕓 السجل'};
  if (!EDIT) { delete T.grade; if (tab === 'grade') tab = 'results'; }
  if (ROLE === 'school' && !ex.approved) { ['results', 'stats', 'analysis'].forEach(k => delete T[k]); tab = 'review'; }
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> › <a href="#/s/${s.id}">${esc(s.name)}</a> › ${esc(ex.name)}</div>
  <div class="row" style="justify-content:space-between"><h2>${esc(ex.name)}</h2><div class="row"><button class="btn gold" id="xl">⬇️ تصدير Excel</button><button class="btn" id="rep">🖨️ تقرير الإدارة PDF</button>${ROLE === 'owner' ? '<button class="btn light" id="delEx">🗑️ حذف الاختبار</button>' : ''}</div></div>
  <p><small>${ex.parts ? `🧩 اختبار شامل: ${ex.parts.map(p => `${PT[p.t][0]} ${esc(p.title)} (${p.n})`).join(' · ')} · الدرجة الكلية ${objMax(ex) + essMax(ex)}` : `${ex.q} سؤالًا × ${ex.opts} بدائل · درجة السؤال ${ex.mark} · المقالي ${ex.essayMax}`} · الشعب: ${ex.sections.join('، ')}</small></p>
  <div class="tabs">${Object.entries(T).map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" onclick="location.hash='#/e/${ex.id}/${k}'">${t}</button>`).join('')}</div><div id="tab"></div>`;
  $('#xl').onclick = () => exportXL(ex, s);
  $('#rep').onclick = () => adminReport(ex, s);
  if (ROLE === 'owner') $('#delEx').onclick = () => { if (confirm(`حذف «${ex.name}» ونتائجه نهائيًا؟`)) { db.exams = db.exams.filter(x => x.id !== ex.id); save(); location.hash = '#/s/' + s.id; } };
  ({grade: gradeTab, results: resultsTab, stats: statsTab, analysis: analysisTab, review: reviewTab, log: logTab})[T[tab] ? tab : Object.keys(T)[0]](ex, $('#tab'));
}

/* رقم الطالب في ورقة التظليل: عدد الخانات حسب أطول رقم في كشف المادة */
function idDigitsFor(ex) {
  if (ex.half) return 0;
  if (ex.idDigits) return ex.idDigits;
  const ln = Math.max(0, ...(db.rosters[ex.subjectId] || []).map(r => String(r.num).trim().length));
  return Math.min(8, Math.max(4, ln || 6));
}
function subjRoster(sid) { const s = db.subjects.find(x => x.id === sid) || {}; const reg = s.grade ? (db.students || []).filter(r => r.grade === s.grade) : []; return reg.length ? reg : (db.rosters[sid] || []); }
function rosterOf(ex) { const R = subjRoster(ex.subjectId), f = R.filter(r => !ex.sections.length || ex.sections.includes(r.section)); return f.length ? f : R; }
// الطلاب بترتيب الكشف مع نتائجهم، والغائب بلا نتيجة، ثم من صُحّح ولم يرد في الكشف
function ordered(ex, sec) {
  const R0 = rosterOf(ex).filter(r => !sec || r.section === sec), by = new Map(ex.results.map(r => [String(r.num), r]));
  const out = R0.map(st => ({st, r: by.get(String(st.num)) || null})); const inR = new Set(R0.map(x => String(x.num)));
  ex.results.filter(r => !inR.has(String(r.num)) && (!sec || r.section === sec)).forEach(r => out.push({st: r, r}));
  return out;
}
function findStudent(ex, id) {
  if (!/^\d+$/.test(id)) return null;
  return rosterOf(ex).find(r => String(r.num).trim() === id || Number(r.num) === Number(id)) || null;
}
function printSheet(ex, isKey, opt) {
  if (!ex.idDigits && !ex.half) { ex.idDigits = idDigitsFor(ex); save(); }
  const s = db.subjects.find(x => x.id === ex.subjectId) || {name: ''};
  const w = window.open('', '_blank'); if (!w) return alert('اسمح للمتصفح بفتح النوافذ المنبثقة لطباعة الورقة.');
  w.document.write(OMR.sheetHTML(ex, (isKey ? 'نموذج الإجابة · ' : '') + s.name, new URL('logo.png', location.href).href, opt)); w.document.close();
}
/* ترقيم الأوراق: الأرقام المطبوعة، ومن صُحّحت ورقته، والناقص */
function snInfo(ex) {
  const P = ex.printed; if (!P) return null;
  const got = new Set(ex.results.filter(r => r.sn).map(r => r.sn)), miss = [];
  for (let n = P.from; n < P.from + P.count; n++) if (!got.has(n)) miss.push(n);
  return {P, got: P.count - miss.length, miss};
}
function snNote(ex) {
  const I = snInfo(ex); if (!I) return '';
  const list = I.miss.slice(0, 40).map(n => (ex.snMap && ex.snMap[n] ? `${n} (${esc(ex.snMap[n].name)})` : n)).join('، ');
  return `<div class="note ${I.miss.length ? 'warn' : ''}" style="margin-top:10px">📋 الأوراق المرقّمة ${I.P.from}–${I.P.from + I.P.count - 1}: صُحّحت ${I.got} من ${I.P.count}${I.miss.length ? `<br>⏳ لم تُصحّح بعد: ${list}${I.miss.length > 40 ? '…' : ''}` : ' ✔ اكتملت كل الأوراق'}</div>`;
}
function snStudent(ex, sn) { const m = sn && ex.snMap && ex.snMap[sn]; return m ? {num: m.num, name: m.name, section: m.section} : null; }
function bubblesHTML(ex, ans) {
  return `<div class="bubbles">${ans.map((a, i) => a === -2 ? `<div class="bub f">${i + 1}: مراجعة</div>` : `<div class="bub ${a === ex.key[i] ? 'c' : 'w'}">${i + 1}: ${a >= 0 ? labOf(ex, i, a) : '—'}</div>`).join('')}</div>`;
}
function upsert(ex, rec) {
  if (rec.sn) { (ex.snMap ||= {})[rec.sn] = {num: rec.num, name: rec.name, section: rec.section}; }
  const i = ex.results.findIndex(r => r.num === rec.num);
  if (i >= 0) ex.results[i] = rec; else ex.results.push(rec);
  save();
}

function keyEditor(ex, done) {
  const k = ex.key.slice();
  const m = document.createElement('div'); m.className = 'modal';
  const draw = () => m.querySelector('#kg').innerHTML = k.map((a, i) => `${ex.parts && partOfQ(ex, i) && partOfQ(ex, i).from === i + 1 ? `<div class="kpart">${PT[partOfQ(ex, i).t][0]} ${esc(partOfQ(ex, i).title)}</div>` : ''}<div class="krow"><span>${i + 1}</span>${L.slice(0, optsOf(ex, i)).map((l, o) => `<button class="kb ${a === o ? 'on' : ''}" data-q="${i}" data-o="${o}">${labOf(ex, i, o)}</button>`).join('')}</div>`).join('');
  m.innerHTML = `<div class="card"><h3>✏️ نموذج الإجابة – اضغط الإجابة الصحيحة لكل سؤال</h3>
  <label>أو الصق الإجابات مرة واحدة (مثل: 1-أ 2-ج 3-ب … أو أجبد…)</label><div class="row" style="flex-wrap:nowrap"><input id="kt" placeholder="أجبدأ..."><button class="btn sm" id="ka">تطبيق</button></div>
  <div id="kg" class="kgrid"></div>
  ${ex.tms ? `<div class="kpart">🔤 الأسئلة المكتوبة: اكتب الإجابة الصحيحة (يقارن بها الذكاء الاصطناعي)</div>${ex.tms.map((t, j) => `<div class="krow"><span>ك${j + 1}</span><small class="mut" style="min-width:90px">${PT[t.t] ? PT[t.t][0] + ' ' + esc(t.part) : ''}</small><input class="tki" value="${esc((ex.tkey || [])[j] || '')}" placeholder="${t.t === 'num' ? 'الناتج مثل 9.8 أو 25 م/ث' : 'الإجابة الصحيحة'}" style="flex:1"></div>`).join('')}` : ''}
  <div class="row" style="margin-top:12px"><button class="btn" id="ok">💾 حفظ النموذج</button><button class="btn light" id="cx">إلغاء</button></div></div>`;
  document.body.appendChild(m); draw();
  m.querySelector('#kg').onclick = e => { const t = e.target.closest('.kb'); if (!t) return; k[+t.dataset.q] = +t.dataset.o; draw(); };
  m.querySelector('#ka').onclick = () => { const p = parseKey(m.querySelector('#kt').value, ex.q, ex.opts); if (!p) return alert(`اكتب ${ex.q} إجابة من الحروف (${L.slice(0, ex.opts).join(' ')}).`); p.forEach((x, i) => k[i] = x); draw(); };
  m.querySelector('#cx').onclick = () => m.remove();
  m.querySelector('#ok').onclick = () => { ex.key = k; ex.keySet = true; if (ex.tms) ex.tkey = [...m.querySelectorAll('.tki')].map(i => i.value.trim()); save(); m.remove(); done && done(); };
}

/* استيراد نموذج الإجابة من ملف: معاينة ← «طابق» ← مراجعة ← اعتماد */
async function pdfText(f) {
  const lib = await loadPdfjs(), doc = await lib.getDocument({data: await f.arrayBuffer()}).promise; let t = '';
  for (let p = 1; p <= Math.min(doc.numPages, 4); p++) { const c = await (await doc.getPage(p)).getTextContent(); t += '\n' + c.items.map(i => i.str).join('\n'); }
  return t.replace(/[\u200e\u200f\u202a-\u202e]/g, '');
}
function keyFromText(t, q, opts) {
  const map = {'أ': 0, 'ا': 0, 'ب': 1, 'ج': 2, 'د': 3, 'ه': 4, 'و': 5}, k = Array(q).fill(-1);
  t = t.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/هـ/g, 'ه');
  const set = (n, l) => { const v = map[l]; if (n >= 1 && n <= q && k[n - 1] < 0 && v !== undefined && v < opts) k[n - 1] = v; };
  // 1) جدول: صف أرقام متتالية يليه صف حروف بنفس العدد
  const tk = t.split(/\n+/).map(x => x.trim()).filter(Boolean);
  for (let i = 0; i < tk.length; i++) {
    let j = i; while (j < tk.length && /^\d{1,3}$/.test(tk[j]) && (j === i || Math.abs(+tk[j] - +tk[j - 1]) === 1)) j++;
    const n = j - i; if (n < 3) continue;
    const lt = tk.slice(j, j + n); if (lt.length === n && lt.every(x => /^[أابجدهو]$/.test(x))) { lt.forEach((l, z) => set(+tk[i + z], l)); i = j + n - 1; }
  }
  // 2) أزواج مثل «1-ب» أو «1) ب» أو المعكوسة «-ب 1»
  const flat = tk.join(' '); let m;
  const re1 = /(?<![\d])(\d{1,3})\s*[-–:.)]?\s*([أابجدهو])(?![\u0621-\u064A])/g, re2 = /-\s*([أابجدهو])\s+(\d{1,3})(?!\d)/g;
  const k2 = Array(q).fill(-1), set2 = (n, l) => { const v = map[l]; if (n >= 1 && n <= q && k2[n - 1] < 0 && v !== undefined && v < opts) k2[n - 1] = v; };
  while ((m = re2.exec(flat))) set2(+m[2], m[1]);
  if (!k2.every(v => v >= 0)) while ((m = re1.exec(flat))) set2(+m[1], m[2]);
  if (k.every(v => v >= 0)) return k;
  if (k2.every(v => v >= 0)) return k2;
  return null;
}
async function keyImport(ex, f, done) {
  const m = document.createElement('div'); m.className = 'modal'; document.body.appendChild(m);
  m.innerHTML = '<div class="card"><div class="note">⏳ جاري فتح الملف…</div></div>';
  let pages; try { pages = await filesToPages([f]); } catch (_) { m.remove(); return alert('تعذّر فتح الملف.'); }
  let pg = 0, k = null, src = '';
  const draw = (msg = '') => {
    m.innerHTML = `<div class="card" style="max-width:900px"><h3>🔑 نموذج الإجابة من الملف</h3>
    <div class="kimp"><div class="kprev"><img src="${pages[pg].src}" alt="">${pages.length > 1 ? `<div class="row" style="justify-content:center">${pages.map((_, i) => `<button class="btn sm ${i === pg ? '' : 'light'}" data-p="${i}">ص${i + 1}</button>`).join('')}</div>` : ''}</div>
    <div>${msg ? `<div class="note ${k ? '' : 'warn'}">${msg}</div>` : `<p class="mut">تأكد أن الصفحة الظاهرة هي نموذج الإجابة، ثم اضغط «طابق».</p>`}
    ${k ? `<p class="mut">راجع الإجابات، واضغط أي سؤال لتغيير إجابته.</p><div class="kgrid2">${k.map((a, i) => `<button class="kc ${a < 0 ? 'miss' : ''}" data-q="${i}"><small>${i + 1}</small>${a >= 0 ? L[a] : '؟'}</button>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:12px">${k ? `<button class="btn gold shine" id="kOk">✔ اعتمد النموذج</button><button class="btn light" id="kGo">🔄 طابق مرة أخرى</button>` : '<button class="btn gold big shine" id="kGo">🔍 طابق الإجابات</button>'}<button class="btn light" id="kCx">إلغاء</button></div>
    ${src ? `<small class="mut">طريقة القراءة: ${src}</small>` : ''}</div></div></div>`;
    m.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { pg = +b.dataset.p; k = null; src = ''; draw(); });
    m.querySelector('#kCx').onclick = () => m.remove();
    m.querySelector('#kGo').onclick = match;
    m.querySelectorAll('.kc').forEach(b => b.onclick = () => { const i = +b.dataset.q; k[i] = (k[i] + 1) % ex.opts; draw(msg); });
    const ok = m.querySelector('#kOk');
    if (ok) ok.onclick = () => { if (k.some(a => a < 0)) return alert('حدّد إجابة كل سؤال عليه «؟» أولًا.'); ex.key = k.slice(); ex.keySet = true; save(); m.remove(); done && done(); };
  };
  const match = async () => {
    const b = m.querySelector('#kGo'); b.disabled = true; b.textContent = '⏳ جاري المطابقة…';
    k = null; src = '';
    // 1) نص الملف (نموذج إجابة مكتوب بالكمبيوتر)
    if (isPdf(f)) try { k = keyFromText(await pdfText(f), ex.q, ex.opts); if (k) src = 'نص الملف'; } catch (_) {}
    // 2) ورقة تظليل مظللة بالإجابات الصحيحة
    if (!k) { const r = await scanSheet(ex, pages[pg].src); if (!r.error && r.fit > .6 && r.ans.filter(a => a >= 0).length >= ex.q * .8) { k = r.ans.map(a => a >= 0 ? a : -1); src = 'قراءة التظليل'; } }
    // 3) أي صورة أخرى (جدول، خط يد، صورة جوال) بالذكاء الاصطناعي
    if (!k && db.aiKey) {
      try {
        const out = await aiCall([{text: `هذه صورة نموذج إجابة لاختبار اختيار من متعدد فيه ${ex.q} سؤالًا، والبدائل ${L.slice(0, ex.opts).join('، ')}. انقل الإجابة الصحيحة لكل سؤال من 1 إلى ${ex.q} كما هي مكتوبة أو مظللة أو محددة في الصورة (جدول، سطر إجابات، دوائر مظللة، أو علامات). لا تحل الأسئلة بنفسك؛ إن لم تجد الإجابة مكتوبة أو محددة لسؤال فاكتب "؟". أعد JSON فقط: {"key": ["أ","ب",...]} بطول ${ex.q}، واكتب "؟" لأي سؤال غير واضح.`}, {inline_data: {mime_type: 'image/jpeg', data: await toJpeg64(pages[pg].src)}}]);
        const map = {'أ': 0, 'ا': 0, 'ب': 1, 'ج': 2, 'د': 3, 'ه': 4, 'هـ': 4, 'و': 5};
        const arr = (out && out.key) || []; if (arr.length) { k = Array.from({length: ex.q}, (_, i) => { const v = map[String(arr[i] || '').trim()]; return v !== undefined && v < ex.opts ? v : -1; }); src = '🤖 الذكاء الاصطناعي'; }
      } catch (e) { return draw(aiErrMsg(e) || 'تعذّرت المطابقة.'); }
    }
    if (!k) return draw(`لم أستطع قراءة الإجابات من هذه الصفحة${db.aiKey ? '' : ' (فعّل 🤖 قراءة الأسماء لقراءة الصور والجداول)'}. جرّب صفحة أخرى أو اكتب النموذج يدويًا.`);
    const miss = k.filter(a => a < 0).length;
    draw(miss ? `تمت المطابقة، و${miss} سؤال غير واضح عليه «؟».` : `✔ تمت مطابقة ${ex.q} إجابة.`);
  };
  draw();
}
async function toJpeg64(src) {
  if (src.startsWith('data:image/jpeg')) return src.split(',')[1];
  const img = new Image(); img.src = src; await img.decode();
  const s = Math.min(1, 2200 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85).split(',')[1];
}

/* كاميرا مباشرة (جوال، آيباد، ماك) مع بديل اختيار صورة */
function openCamera(onShot) {
  const fallback = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.capture = 'environment'; i.onchange = () => i.files[0] && onShot(URL.createObjectURL(i.files[0])); i.click(); };
  if (!navigator.mediaDevices?.getUserMedia) return fallback();
  const m = document.createElement('div'); m.className = 'modal cam';
  m.innerHTML = `<div class="card"><h3>📷 ضع الورقة كاملة داخل الإطار</h3><div class="vf"><video autoplay playsinline muted></video><i class="frame-guide"></i></div>
  <div class="row" style="justify-content:center;margin-top:10px"><button class="btn gold" id="snap">⦿ التقاط</button><button class="btn light" id="file">اختيار صورة</button><button class="btn light" id="cx">إغلاق</button></div></div>`;
  document.body.appendChild(m);
  const v = m.querySelector('video'); let stream;
  const close = () => { stream && stream.getTracks().forEach(t => t.stop()); m.remove(); };
  navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment', width: {ideal: 1920}}}).then(st => { stream = st; v.srcObject = st; }).catch(() => { close(); fallback(); });
  m.querySelector('#cx').onclick = close;
  m.querySelector('#file').onclick = () => { close(); fallback(); };
  m.querySelector('#snap').onclick = () => { const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); close(); onShot(c.toDataURL('image/jpeg', .85)); };
}

/* ملفات PDF: كل صفحة = ورقة (pdf.js مجاني داخل المتصفح، يُحمَّل عند الحاجة فقط) */
let pdfjsP;
function loadPdfjs() {
  return pdfjsP ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/pdf.min.js'; s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; ok(pdfjsLib); }; s.onerror = no; document.head.appendChild(s); });
}
const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
// يحوّل قائمة ملفات (صور و/أو PDF) إلى صور: [{name, src}]
async function filesToPages(files, onProg) {
  const out = [];
  for (const f of files) {
    if (f.aid) { out.push({name: f.name, src: f.src, aid: f.aid}); continue; } // صفحة من الأرشيف
    if (!isPdf(f)) { out.push({name: f.name, src: URL.createObjectURL(f)}); continue; }
    const lib = await loadPdfjs(), doc = await lib.getDocument({data: await f.arrayBuffer()}).promise;
    for (let p = 1; p <= doc.numPages; p++) {
      onProg && onProg(`⏳ تجهيز صفحة ${p} من ${doc.numPages} في ${f.name}…`);
      const pg = await doc.getPage(p), v0 = pg.getViewport({scale: 1}), sc = 1800 / Math.max(v0.width, v0.height), vp = pg.getViewport({scale: sc});
      const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await pg.render({canvasContext: g, viewport: vp}).promise;
      out.push({name: `${f.name} · ص${p}`, src: c.toDataURL('image/jpeg', .9)});
    }
  }
  return out;
}

/* قراءة صورة ورقة بالتظليل الفعلي */
async function scanSheet(ex, src) {
  let r; try { r = await OMR.readImage(src, {...ex, idDigits: idDigitsFor(ex)}); }
  catch (e) { return {error: 'تعذّر فتح الصورة. جرّب صورة أخرى.'}; }
  if (!r.error && r.sn && r.snHash !== OMR.examHash(ex)) return {error: `هذه الورقة (رقم ${r.sn}) مطبوعة لاختبار آخر، وليست لهذا الاختبار. تأكد أنك فتحت الاختبار الصحيح.`, wrong: true};
  if (!r.error && ex.ess) { const ea = r.ans.slice(ex.q); r.es = ea.map((a, k) => a >= 0 ? ex.ess[k].vals[a] : a === -1 ? 0 : null); r.ans = r.ans.slice(0, ex.q); r.pts = r.pts.slice(0, ex.q); }
  return r;
}
// رسم النتيجة فوق صورة الورقة: أخضر صحيح، أحمر خطأ (والصحيح بإطار أخضر)، برتقالي للمراجعة
function overlay(ex, res, ans) {
  const c = res.canvas, g = c.getContext('2d'), r = res.rad * 1.9;
  g.lineWidth = Math.max(2, r / 4);
  res.pts.forEach((row, i) => {
    const a = ans[i], k = ex.key[i];
    const ring = (o, col) => { const [x, y] = row[o]; g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
    if (a === -2) row.forEach((_, o) => ring(o, '#e67e00'));
    else if (a === k) ring(a, '#1d9b3c');
    else { if (a >= 0) ring(a, '#d22'); if (row[k]) ring(k, '#1d9b3c'); }
  });
  return c.toDataURL('image/jpeg', .8);
}

function gradeTab(ex, el) {
  const queue = []; // أوراق الدفعة التي تحتاج مراجعة
  let pending = []; // الملفات المختارة قبل الضغط على «صحّح الآن»
  const keyDone = ex.key.some(k => k !== 0) || ex.keySet, graded = ex.results.length;
  const sheetTxt = ex.half ? (ex.sheet === 'top' ? `ورقة A4: الإجابات في النصف العلوي، وتحتها بيانات الطالب ورسالة تشجيعية.` : `نصف ورقة A4 · نسختان في كل ورقة، قصّهما من المنتصف.`) + ' الطالب يكتب اسمه بخط يده.' : `ورقة A4 كاملة · رقم الطالب ${idDigitsFor(ex)} خانات.`;
  el.innerHTML = `<div class="gsteps">
    <a class="gs done" href="#g1"><i>🖨️</i><b>الورقة</b></a><span class="gl ${keyDone ? 'on' : ''}"></span>
    <a class="gs ${keyDone ? 'done' : 'now'}" href="#g2"><i>🔑</i><b>نموذج الإجابة</b></a><span class="gl ${graded ? 'on' : ''}"></span>
    <a class="gs ${graded ? 'done' : keyDone ? 'now' : ''}" href="#g3"><i>✅</i><b>التصحيح</b></a><span class="gl ${graded ? 'on' : ''}"></span>
    <a class="gs ${graded ? 'done' : ''}" href="#/e/${ex.id}/results"><i>📊</i><b>النتائج${graded ? ` (${graded})` : ''}</b></a></div>
  <div class="gcards">
    <div class="gcard" id="g1"><div class="gico float">🖨️</div><h3>ورقة التظليل</h3>
      <p class="mut">${ex.q} سؤالًا × ${ex.opts} بدائل · ${sheetTxt}</p>
      ${ex.results.length || ex.parts ? (ex.parts ? `<p class="mut" style="font-size:13px">🧩 ${esc(ex.legend)}</p>` : '') : `<select id="fmt"><option value="half"${ex.half && ex.sheet !== 'top' ? ' selected' : ''}>✂️ نصف ورقة A4 · نسختان تُقصّان</option><option value="top"${ex.sheet === 'top' ? ' selected' : ''}>📄 A4 · الإجابات فوق وبيانات الطالب تحت</option><option value="full"${ex.half ? '' : ' selected'}>🧾 A4 كاملة بالأعمدة ورقم الطالب</option></select>`}
      <label class="snopt"><input type="checkbox" id="numb" ${ex.printed ? 'checked' : ''}> 🔢 ترقيم الأوراق <small>(تكشف المكرر والناقص وورقة الاختبار الخطأ)</small></label>
      <div id="numbx" class="snbox" ${ex.printed ? '' : 'hidden'}><div class="row" style="gap:8px"><label>من رقم <input id="nfrom" type="number" min="1" max="1000" value="${ex.printed ? ex.printed.from : 1}"></label><label>عدد الأوراق <input id="ncnt" type="number" min="1" max="500" value="${ex.printed ? ex.printed.count : rosterOf(ex).length || 30}"></label></div>
      ${rosterOf(ex).length ? `<label class="snopt"><input type="checkbox" id="nnames"> اطبع اسم كل طالب على ورقته بترتيب الكشف (${rosterOf(ex).length} طالب)</label>` : ''}</div>
      <div class="row"><button class="btn gold shine" id="prt">🖨️ طباعة الورقة</button><button class="btn light" id="prtK">ورقة للنموذج</button></div></div>
    <div class="gcard" id="g2"><div class="gico float d2">🔑</div><h3>نموذج الإجابة ${keyDone ? '<span class="pill ok">جاهز ✔</span>' : '<span class="pill warn">لم يُدخل بعد</span>'}</h3>
      <div class="keyview">${ex.key.map((a, i) => `<span><small>${i + 1}</small>${L[a]}</span>`).join('')}</div>
      <div class="row" style="margin-top:10px"><button class="btn light" id="editKey">✏️ كتابة</button><button class="btn light" id="keyCam">📷 تصوير</button>
      <label class="btn light" style="cursor:pointer">📄 رفع أو اسحب PDF/صورة<input type="file" id="keyFile" accept="application/pdf,image/*" hidden></label></div></div>
  </div>
  <div class="gcard big" id="g3"><h3>✅ تصحيح أوراق الطلاب</h3>
    <label class="drop" id="drop"><input type="file" id="batch" accept="image/*,application/pdf" multiple hidden>
      <div class="gico bounce">📥</div><b>اسحب الأوراق هنا أو اضغط للاختيار</b><small>صور أو ملف PDF فيه كل الأوراق (كل صفحة = ورقة طالب)</small><div class="chips" id="chips"></div></label>
    <div class="gmode">${[['all', '⚡ تصحيح كلي', 'كل الأوراق مرة واحدة، والنتيجة فورًا'], ['one', '🔍 تصحيح فردي', 'ورقة ورقة مع المراجعة']].map(([k, t, d]) => `<button data-m="${k}" class="${(localStorage.getItem('gmode') || 'all') === k ? 'on' : ''}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
    <p class="mut" style="font-size:13px;margin:4px 0 8px">${db.aiKey ? `🤖 قراءة أسماء الطلاب المكتوبة بخط اليد: <b>مفعّلة</b>${rosterOf(ex).length ? ' · مع المطابقة من كشف الطلاب' : ' · ارفع كشف الطلاب لدقة أعلى'}` : ROLE === 'owner' ? '🤖 قراءة الأسماء بالذكاء الاصطناعي غير مفعّلة. <a href="#" id="aiOn">فعّلها</a>' : ''}</p>
    ${ex.results.some(r => r.pending) ? `<div class="note warn">🟠 ${ex.results.filter(r => r.pending).length} ورقة اسمها يحتاج تأكيد. <button class="btn sm gold" id="nmBtn0">✍️ تأكيد الأسماء</button></div>` : ''}
    <div class="row gact"><button class="btn gold big shine" id="go" disabled>✔ صحّح الآن</button><button class="btn light" id="cam">📷 صوّر ورقة بالكاميرا</button></div>
    <div class="gprog" id="gprog" hidden><i></i><span></span></div>
    <p class="mut" style="font-size:13px">السؤال المظلل بأكثر من خيار أو غير الواضح يُعلَّم «مراجعة» ولا يُخمَّن، وتختار أنت الإجابة بنظرة على الصورة. الورقة المقلوبة تُقرأ صحيحة تلقائيًا.</p><div id="snn">${snNote(ex)}</div></div>
  <div class="gcard arch"><h3>🗄️ أرشيف أوراق الطلاب</h3><p class="mut" style="margin-top:-4px;font-size:13px">كل ورقة ترفعها تتحفظ هنا أونلاين تلقائيًا. تقدر تفتحها من أي جهاز وتعيد تصحيحها في أي وقت.</p><div class="row"><b id="arN">${ex.arch ? ex.arch + ' ورقة محفوظة' : 'لا توجد أوراق محفوظة بعد'}</b><button class="btn sm gold" id="arO"${ex.arch ? '' : ' hidden'}>📂 فتح الأرشيف</button><button class="btn sm" id="arR"${ex.arch ? '' : ' hidden'}>🔁 أعد تصحيح كل الأرشيف</button></div><div id="arM"></div></div>
  <div class="gcard" id="prevF" hidden><h3>📁 الملفات المرفوعة سابقًا</h3><p class="mut" style="margin-top:-4px;font-size:13px">محفوظة على هذا الجهاز. أعد التصحيح منها بدون ما ترفع الملف تاني.</p><div class="list" id="prevL"></div></div>
  <div id="gout"></div>`;
  el.querySelectorAll('.gs[href^="#g"]').forEach(a => a.onclick = e => { e.preventDefault(); el.querySelector(a.getAttribute('href')).scrollIntoView({behavior: 'smooth', block: 'center'}); });
  const out = el.querySelector('#gout');
  $('#numb').onchange = () => { $('#numbx').hidden = !$('#numb').checked; };
  const nn = $('#nnames'); if (nn) nn.onchange = () => { if (nn.checked) { $('#nfrom').value = 1; $('#ncnt').value = rosterOf(ex).length; } };
  $('#prt').onclick = () => {
    if (!$('#numb').checked) return printSheet(ex);
    const from = Math.max(1, +$('#nfrom').value || 1), count = Math.min(500, Math.max(1, +$('#ncnt').value || 1));
    if (from + count - 1 > 1023) return alert('أكبر رقم ممكن 1023.');
    let names;
    if (nn && nn.checked) { const R = rosterOf(ex); names = R.slice(0, count).map(r => [r.name, r.section]);
      ex.snMap = ex.snMap || {}; R.slice(0, count).forEach((r, i) => ex.snMap[from + i] = {num: r.num, name: r.name, section: r.section}); }
    ex.printed = {from, count}; save();
    printSheet(ex, false, {from, count, names});
    const g3 = el.querySelector('#snn'); if (g3) g3.innerHTML = snNote(ex);
  };
  const fmt = $('#fmt');
  if (fmt) fmt.onchange = () => {
    if (fmt.value !== 'full' && ex.q > OMR.halfCap(ex.opts)) { alert(`هذا الشكل يتسع حتى ${OMR.halfCap(ex.opts)} سؤالًا.`); fmt.value = 'full'; return; }
    if (fmt.value !== 'full') ex.half = true; else delete ex.half;
    if (fmt.value === 'top') ex.sheet = 'top'; else delete ex.sheet;
    save(); gradeTab(ex, el);
  };
  $('#prtK').onclick = () => printSheet(ex, true);
  $('#editKey').onclick = () => keyEditor(ex, () => gradeTab(ex, el));
  const readKey = async src => {
    out.innerHTML = '<div class="note">⏳ جاري قراءة النموذج…</div>';
    const res = await scanSheet(ex, src);
    if (res.error) return out.innerHTML = `<div class="note bad">${esc(res.error)}</div>`;
    const miss = res.ans.map((a, i) => a < 0 ? i + 1 : 0).filter(Boolean);
    ex.key = res.ans.map((a, i) => a >= 0 ? a : ex.key[i]); save();
    if (miss.length) { alert(`تمت قراءة النموذج. الأسئلة ${miss.join('، ')} غير واضحة أو فارغة، حدّد إجابتها الآن.`); keyEditor(ex, () => gradeTab(ex, el)); }
    else { ex.keySet = true; save(); gradeTab(ex, el); el.querySelector('#gout').innerHTML = '<div class="note">✔ تمت قراءة نموذج الإجابة من الورقة. راجعه في البطاقة أعلاه.</div>'; }
  };
  $('#keyCam').onclick = () => openCamera(readKey);
  $('#keyFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) keyImport(ex, f, () => gradeTab(ex, el)); };
  const g2 = el.querySelector('#g2');
  ['dragover', 'dragenter'].forEach(t => g2.addEventListener(t, e => { e.preventDefault(); g2.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => g2.addEventListener(t, () => g2.classList.remove('over')));
  g2.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) keyImport(ex, f, () => gradeTab(ex, el)); });

  // بطاقة مراجعة ورقة واحدة
  const review = (src, res, next, lbl, pre) => {
    const ans = res.ans.slice();
    let st = (pre && pre.st) || (res.idOk && res.id ? findStudent(ex, res.id) : null) || snStudent(ex, res.sn);
    const aiRead = pre && !pre.st && pre.ai && pre.ai.read;
    const dupSn = res.sn && ex.results.find(r => r.sn === res.sn);
    const draw = () => {
      const rec = {ans}, sc = score(ex, rec), flagged = ans.map((a, i) => a === -2 ? i : -1).filter(i => i >= 0);
      const roster = rosterOf(ex), done = new Set(ex.results.map(r => String(r.num)));
      out.innerHTML = `<div class="card rcard">${lbl ? `<div class="rhead">📝 ${lbl}</div>` : ''}${res.sn ? `<div class="pill" style="margin-bottom:6px">🔢 ورقة رقم ${res.sn}</div>` : res.snSeen ? '<div class="note warn">رقم الورقة غير واضح في الصورة.</div>' : ''}${dupSn ? `<div class="note bad">⚠️ الورقة رقم ${res.sn} صُحّحت قبل كده باسم <b>${esc(dupSn.name)}</b>. يبدو أنها مصوّرة مرتين.</div>` : ''}<div class="scan"><img src="${overlay(ex, res, ans)}"><div class="badge">${sc.mcq} / ${objMax(ex)}</div></div>
      ${st ? `<h3>${esc(st.name)} <small>(${esc(st.section)})</small>${pre && pre.byAI ? ` <span class="pill ok" title="قرأه الذكاء الاصطناعي">🤖 ${pre.byAI}%</span>` : ''}</h3>`
        : `<div class="note warn">${ex.half ? 'اقرأ اسم الطالب من أعلى الورقة في الصورة، ثم اختره من الكشف أو اكتبه:' : `${res.idOk ? `الرقم المظلل <b>${esc(res.id)}</b> غير موجود في كشف الشعب.` : `رقم الطالب غير واضح (${esc(res.id)}).`} اختر الطالب:`}</div>
        ${roster.length ? `<select id="who"><option value="">— اختر الطالب من الكشف —</option>${roster.map(r => `<option value="${esc(r.num)}">${done.has(String(r.num)) ? '✔ ' : ''}${esc(r.name)} · ${esc(r.section)}</option>`).join('')}</select>` : ''}
        ${res.nameCrop ? `<img class="ncrop" src="${res.nameCrop}" alt="">` : ''}<div class="row" style="gap:8px;margin-top:6px"><input id="tname" value="${esc(aiRead || '')}" placeholder="${roster.length ? 'أو اكتب الاسم إن لم يكن في الكشف' : 'اكتب اسم الطالب'}" style="flex:3;min-width:180px"><input id="tsec" placeholder="الشعبة" value="${esc(ex.sections[0] || '')}" style="flex:1;min-width:80px"></div>`}
      <p>صحيح ${sc.correct} من ${ex.q}${flagged.length ? ` · <span class="pill warn">${flagged.length} سؤال للمراجعة</span>` : ''}</p>
      ${flagged.length ? `<div class="fix"><b>اختر إجابة كل سؤال للمراجعة كما تراه في الصورة:</b>${flagged.map(i => `<div class="krow"><span>${i + 1}</span>${L.slice(0, optsOf(ex, i)).map((l, o) => `<button class="kb" data-q="${i}" data-o="${o}">${labOf(ex, i, o)}</button>`).join('')}<button class="kb x" data-q="${i}" data-o="-1">فارغ/ملغى</button></div>`).join('')}</div>` : ''}
      ${bubblesHTML(ex, ans)}
      ${ex.ess ? `<label>درجات الأسئلة المقالية (كما ظللها المعلم)</label><div class="row" style="gap:6px">${ex.ess.map((e, k) => `<span class="esin">م${k + 1}<input id="es${k}" type="number" min="0" max="${e.max}" step="0.5" value="${res.es && res.es[k] != null ? res.es[k] : ''}" placeholder="؟" style="${res.es && res.es[k] == null ? 'border-color:#e67e00' : ''}"><small>/${e.max}</small></span>`).join('')}</div>` : ''}
      ${ex.tms ? `<label>🔤 الأسئلة المكتوبة (راجع حكم الذكاء الاصطناعي)</label>${termRows(ex, res)}` : ''}
      <label${ex.essayMax ? '' : ' hidden'}>درجة المقالي (من ${ex.essayMax})</label><input id="ess" type="number" min="0" max="${ex.essayMax}" step="0.5" value="0" style="max-width:140px"${ex.essayMax ? '' : ' hidden'}>
      <div class="row" style="margin-top:10px"><button class="btn" id="sv">✔ حفظ ${next ? 'والتالي' : 'والانتقال للورقة التالية'}</button>${next ? '<button class="btn light" id="skip">تخطي</button>' : ''}</div></div>`;
      out.scrollIntoView({behavior: 'smooth'});
      out.querySelectorAll('.fix .kb').forEach(b => b.onclick = () => { ans[+b.dataset.q] = +b.dataset.o; draw(); });
      const who = $('#who'); if (who) who.onchange = () => { st = roster.find(r => String(r.num) === who.value) || null; draw(); };
      $('#sv').onclick = () => {
        const tn = $('#tname') && $('#tname').value.trim();
        if (!st && tn) {
          const same = ex.results.find(r => r.name === tn);
          st = same ? {num: same.num, name: same.name, section: same.section} : {num: 'h' + Date.now().toString(36), name: tn, section: ($('#tsec').value || '').trim() || 'بدون شعبة'};
        }
        if (!st) return alert('اختر الطالب أو اكتب اسمه أولًا.');
        if (ans.includes(-2) && !confirm('ما زالت هناك أسئلة للمراجعة، وستُحسب خطأ حتى تعدّلها. حفظ؟')) return;
        if (dupSn && String(dupSn.num) !== String(st.num) && !confirm(`هذه الورقة رقم ${res.sn} محفوظة باسم ${dupSn.name}. حفظها أيضًا باسم ${st.name}؟`)) return;
        if (ex.results.some(r => String(r.num) === String(st.num)) && !confirm(`${st.name} له نتيجة محفوظة. استبدالها؟`)) return;
        upsert(ex, {num: st.num, name: st.name, section: st.section, ans: ans.slice(), essay: Math.min(+$('#ess').value || 0, ex.essayMax), ...(ex.ess ? {es: ex.ess.map((e, k) => { const x = $('#es' + k); return x && x.value !== '' ? Math.min(+x.value, e.max) : null; })} : {}), ...(ex.tms ? {tm: ex.tms.map((_, k) => { const x = $('#tm' + k); return x && x.value !== '' ? +x.value : null; }), tw: res.tw || []} : {}), ...(res.sn ? {sn: res.sn} : {}), ...(res.nameThumb ? {crop: res.nameThumb} : {})});
        const sn1 = el.querySelector('#snn'); if (sn1) sn1.innerHTML = snNote(ex);
        if (next) return next();
        const saved = ex.results.find(x => String(x.num) === String(st.num));
        out.innerHTML = `<div class="note">✔ تم حفظ درجة ${esc(st.name)}. <button class="btn sm gold" id="pr1">🖨️ طباعة ورقته المصححة</button> <button class="btn sm light" id="nx1">📷 الورقة التالية</button></div>`;
        $('#pr1').onclick = () => printGraded(ex, [saved]); $('#nx1').onclick = () => $('#cam').click();
      };
      if (next) $('#skip').onclick = next;
    };
    draw();
  };

  $('#cam').onclick = () => openCamera(async src => {
    out.innerHTML = '<div class="note">⏳ جاري قراءة الورقة…</div>';
    const res = await scanSheet(ex, src);
    if (res.error) { out.innerHTML = `<div class="card"><div class="note bad">${esc(res.error)}</div><img src="${src}" style="max-width:100%;max-height:40vh;border-radius:12px"><div class="row" style="margin-top:10px"><button class="btn" id="again">📷 إعادة التصوير</button></div></div>`; $('#again').onclick = () => $('#cam').click(); return; }
    const it = {res, st: (res.idOk && res.id ? findStudent(ex, res.id) : null) || snStudent(ex, res.sn)};
    if (!it.st && db.aiKey) { out.innerHTML = '<div class="note">🤖 جاري قراءة اسم الطالب…</div>'; await aiResolve(ex, [it]); }
    if (ex.tms) { out.innerHTML = '<div class="note">🤖 جاري تصحيح الأسئلة المكتوبة…</div>'; const e = await aiGradeTerms(ex, [res]); if (e) alert(e); }
    review(src, res, null, '', it);
  });

  el.querySelectorAll('.gmode button').forEach(b => b.onclick = () => { localStorage.setItem('gmode', b.dataset.m); el.querySelectorAll('.gmode button').forEach(x => x.classList.toggle('on', x === b)); });
  const aon = $('#aiOn'); if (aon) aon.onclick = e => { e.preventDefault(); aiKeyEditor(); };
  const nb0 = $('#nmBtn0'); if (nb0) nb0.onclick = () => namesScreen(ex, () => gradeTab(ex, el));
  const prog = el.querySelector('#gprog'), chips = el.querySelector('#chips'), go = el.querySelector('#go'), drop = el.querySelector('#drop');
  const setProg = (t, f) => { prog.hidden = false; prog.querySelector('span').textContent = t; prog.querySelector('i').style.width = Math.round(f * 100) + '%'; };
  const addFiles = list => {
    pending = pending.concat([...list].filter(f => isPdf(f) || /^image\//.test(f.type)));
    chips.innerHTML = pending.map(f => `<span>${isPdf(f) ? '📄' : '🖼️'} ${esc(f.name)}</span>`).join('');
    go.disabled = !pending.length; go.textContent = pending.length ? `✔ صحّح الآن (${pending.length} ملف)` : '✔ صحّح الآن';
  };
  $('#batch').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
  ['dragover', 'dragenter'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, () => drop.classList.remove('over')));
  drop.addEventListener('drop', e => { e.preventDefault(); addFiles(e.dataTransfer.files); });
  const arO = el.querySelector('#arO'); if (arO) arO.onclick = () => archiveModal(ex);
  const arR = el.querySelector('#arR'); if (arR) arR.onclick = async () => {
    if (ex.results.length && !confirm(`إعادة تصحيح كل أوراق الأرشيف (${ex.arch} ورقة)؟\nسيتم استبدال النتائج الحالية (${ex.results.length} ورقة) بنتائج التصحيح الجديد.`)) return;
    arR.disabled = true; arR.textContent = '⏳ جاري تحميل الأرشيف…';
    let L; try { L = await archiveList(ex); } catch (e) { arR.disabled = false; arR.textContent = '🔁 أعد تصحيح كل الأرشيف'; return alert(archErr(e)); }
    ex.results = []; ex.snMap = {}; addFiles(L.map(d => ({aid: d.id, name: d.name, src: d.img}))); go.click(); };
  listUploads(ex.id).then(L => { const box = el.querySelector('#prevF'); if (!box || !L.length) return; box.hidden = false;
    el.querySelector('#prevL').innerHTML = L.map(x => `<div class="item"><div><b>${isPdf(x) ? '📄' : '🖼️'} ${esc(x.name)}</b><br><small class="mut">${esc(fmtAt(x.at))} · ${Math.round(x.size / 1024)} ك.ب</small></div><div class="row" style="gap:6px"><button class="btn sm gold" data-re="${esc(x.id)}">🔁 أعد التصحيح</button><button class="btn sm light" data-add="${esc(x.id)}">➕ أضف للدفعة</button><button class="btn sm light" data-del="${esc(x.id)}" title="حذف من الجهاز">🗑️</button></div></div>`).join('');
    const get = id => { const x = L.find(y => y.id === id); return new File([x.blob], x.name, {type: x.type || x.blob.type}); };
    el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { addFiles([get(b.dataset.add)]); drop.scrollIntoView({behavior: 'smooth', block: 'center'}); });
    el.querySelectorAll('[data-re]').forEach(b => b.onclick = () => {
      if (ex.results.length && !confirm(`إعادة التصحيح من «${L.find(y => y.id === b.dataset.re).name}»؟\nسيتم استبدال النتائج الحالية (${ex.results.length} ورقة) بنتائج التصحيح الجديد.`)) return;
      ex.results = []; ex.snMap = {}; addFiles([get(b.dataset.re)]); go.click(); });
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { await delUpload(b.dataset.del); gradeTab(ex, el); });
  });
  go.onclick = async () => {
    const raw = pending; pending = []; addFiles([]); if (!raw.length) return;
    saveUploads(ex.id, raw.filter(f => !f.aid));
    go.disabled = true; out.innerHTML = '';
    const mode = localStorage.getItem('gmode') || 'all';
    let files;
    try { files = await filesToPages(raw, m => setProg(m.replace('⏳ ', ''), 0)); }
    catch (_) { prog.hidden = true; out.innerHTML = '<div class="note bad">تعذّر فتح أحد الملفات.</div>'; return; }
    const items = [], before = ex.results.length;
    for (let i = 0; i < files.length; i++) {
      setProg(`جاري تصحيح الورقة ${i + 1} من ${files.length}…`, (i + 1) / files.length * .8);
      const src = files[i].src, res = await scanSheet(ex, src);
      items.push({f: files[i].name, src, res, st: res.error ? null : (res.idOk && res.id ? findStudent(ex, res.id) : null) || snStudent(ex, res.sn)});
    }
    const aiErr = await aiResolve(ex, items, t => setProg(t, .9));
    const tErr = await aiGradeTerms(ex, items.map(i => i.res), t => setProg(t, .95));
    items.forEach((it, i) => it.aid = files[i].aid);
    const arP = archiveScans(ex, items, t => setProg(t, .98));
    const rows = [];
    let k = ex.results.filter(r => r.pending).length;
    for (const it of items) {
      const {res, st} = it, row = {f: it.f, st, sn: res.sn, ai: it.byAI};
      rows.push(row);
      if (res.error) { row.why = res.wrong ? 'اختبار آخر' : 'لم تُقرأ'; continue; }
      const dupSn = res.sn && ex.results.find(r => r.sn === res.sn);
      if (dupSn) { row.st = dupSn; row.why = 'ورقة مكررة'; continue; }
      const dup = st && ex.results.some(r => String(r.num) === String(st.num));
      const flags = res.ans.filter(a => a === -2).length;
      if (st && !dup && (mode === 'all' || !flags)) {
        upsert(ex, {num: st.num, name: st.name, section: st.section, ans: res.ans, essay: 0, ...(res.es ? {es: res.es} : {}), ...(res.tm ? {tm: res.tm, tw: res.tw} : {}), ...(res.sn ? {sn: res.sn} : {}), ...(it.byAI ? {ai: it.byAI} : {}), ...(res.nameThumb ? {crop: res.nameThumb} : {})});
        Object.assign(row, {ok: true, sc: score(ex, {ans: res.ans, tm: res.tm}), flags}); continue;
      }
      if (mode === 'all' && !st) { // تُحفظ الدرجة الآن، والاسم يُؤكَّد لاحقًا من شاشة الأسماء
        k++; const tmp = {num: 'u' + uid(), name: `ورقة بدون اسم ${k}`, section: ex.sections[0] || 'بدون شعبة', ans: res.ans, essay: 0, ...(res.es ? {es: res.es} : {}), ...(res.tm ? {tm: res.tm, tw: res.tw} : {}), pending: true, ...(res.nameThumb ? {crop: res.nameThumb} : {}), ...(it.ai && it.ai.read ? {aiRead: it.ai.read} : {}), ...(res.sn ? {sn: res.sn} : {})};
        upsert(ex, tmp); Object.assign(row, {ok: true, pend: true, st: tmp, sc: score(ex, {ans: res.ans, tm: res.tm}), flags}); continue;
      }
      row.why = dup ? 'محفوظ سابقًا' : !st ? (ex.half ? 'اختيار الاسم' : 'رقم الطالب') : 'أسئلة للمراجعة';
      queue.push({src, res, pre: it});
    }
    const arErr = await arP;
    prog.hidden = true;
    const pend = ex.results.filter(r => r.pending).length;
    const summary = `<div class="card"><h3>${mode === 'all' ? '⚡ ' : ''}تم تصحيح ${rows.filter(r => r.ok).length} من ${files.length} ورقة${rows.some(r => r.ai) ? ` · 🤖 ${rows.filter(r => r.ai).length} اسم قرأه الذكاء الاصطناعي` : ''}</h3>
    ${aiErr ? `<div class="note warn">${esc(aiErr)}</div>` : ''}${tErr ? `<div class="note warn">${esc(tErr)}</div>` : ''}${arErr ? `<div class="note warn">${esc(arErr)}</div>` : ''}
    ${pend ? `<div class="note warn">🟠 ${pend} ورقة اسمها يحتاج تأكيد. <button class="btn sm gold" id="nmBtn">✍️ تأكيد الأسماء</button></div>` : ''}
    <div class="tbl"><table><tr><th>#</th><th>رقم الورقة</th><th>الطالب</th><th>الاختيار من متعدد</th><th>الحالة</th></tr>
    ${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${r.sn || '—'}</td><td>${r.st ? esc(r.st.name) : '—'}${r.ai ? ` <span class="pill ok" title="قرأه الذكاء الاصطناعي بثقة ${r.ai}%">🤖</span>` : ''}</td><td>${r.ok ? `${r.sc.mcq} / ${objMax(ex)}` : '—'}</td>
    <td>${r.ok ? (r.pend ? '<span class="pill warn">🟠 الاسم يحتاج تأكيد</span>' : '<span class="pill ok">حُفظت</span>') + (r.flags ? ` <span class="pill warn">${r.flags} سؤال غير واضح</span>` : '') : `<span class="pill ${r.why === 'لم تُقرأ' || r.why === 'اختبار آخر' ? 'bad' : 'warn'}">${r.why}</span>`}</td></tr>`).join('')}</table></div>
    ${queue.length ? `<button class="btn gold" id="rv">🔍 مراجعة ${queue.length} ورقة الآن</button>` : ''} <a class="btn light" href="#/e/${ex.id}/results">📋 عرض كل النتائج</a>${snNote(ex)}</div>`;
    const total = queue.length;
    const nextQ = () => { const it = queue.shift(); if (!it) { out.innerHTML = `<div class="gcard big" style="text-align:center"><div style="font-size:46px">🎉</div><h3 style="justify-content:center">انتهى التصحيح: حُفظت ${ex.results.length - before} ورقة من ${files.length}</h3>${snNote(ex)}<a class="btn gold big shine" href="#/e/${ex.id}/results">📊 عرض النتائج</a></div>`; return; } review(it.src, it.res, nextQ, `ورقة ${total - queue.length} من ${total} للمراجعة`, it.pre); };
    if (queue.length && mode === 'one') return nextQ();
    out.innerHTML = summary;
    const rv = $('#rv'); if (rv) rv.onclick = nextQ;
    const nb = $('#nmBtn'); if (nb) nb.onclick = () => namesScreen(ex, () => gradeTab(ex, el));
  };
}

/* ---------- أرشيف أوراق الطلاب (Firestore: scans) ---------- */
const exDept = ex => (db.subjects.find(s => s.id === ex.subjectId) || {}).dept || 'oth';
const archErr = e => /permission|insufficient/i.test(String(e && (e.code || e.message))) ? 'الأرشيف لسه مش مفعّل: محتاج تحديث قواعد Firebase مرة واحدة (موجود في رسالة Claude).' : 'تعذّر الوصول للأرشيف. تأكد من الإنترنت.';
// تصغير صورة الورقة لتناسب الأرشيف (أقل من 200 ك.ب تقريبًا)
async function shrinkImg(src, max = 1300, q = .55) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  let u = c.toDataURL('image/jpeg', q); if (u.length > 900000) u = c.toDataURL('image/jpeg', .35); return u;
}
async function archiveScans(ex, items, onProg) {
  if (typeof fs === 'undefined') return '';
  const dept = exDept(ex), by = ME(); let ok = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i], st = it.st ? {num: it.st.num, name: it.st.name, section: it.st.section} : null;
    onProg && onProg(`🗄️ حفظ الأوراق في الأرشيف ${i + 1} من ${items.length}…`);
    try {
      if (it.aid) { await fs.collection('scans').doc(it.aid).update({st, dept}); continue; }
      const img = await shrinkImg(it.src), id = ex.id + '_' + uid();
      await fs.collection('scans').doc(id).set({examId: ex.id, subjectId: ex.subjectId, dept, name: it.f || 'ورقة', img, st, by, at: Date.now()});
      it.aid = id; ok++;
    } catch (e) { return archErr(e); }
  }
  if (ok) { ex.arch = (ex.arch || 0) + ok; save(); }
  return '';
}
async function archiveList(ex) {
  const q = await fs.collection('scans').where('examId', '==', ex.id).where('dept', '==', exDept(ex)).get(), L = [];
  q.forEach(d => L.push({id: d.id, ...d.data()})); L.sort((a, b) => a.at - b.at);
  if (L.length !== (ex.arch || 0) && EDIT) { ex.arch = L.length; save(); }
  return L;
}
async function archiveModal(ex) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card wide"><h3>🗄️ أرشيف أوراق «${esc(ex.name)}»</h3><div id="arG" class="argrid"><div class="note">⏳ جاري التحميل…</div></div><div class="row" style="margin-top:10px"><button class="btn light" id="cx">إغلاق</button></div></div>`;
  document.body.appendChild(m); m.querySelector('#cx').onclick = () => m.remove();
  let L; try { L = await archiveList(ex); } catch (e) { m.querySelector('#arG').innerHTML = `<div class="note bad">${esc(archErr(e))}</div>`; return; }
  const draw = () => { m.querySelector('#arG').innerHTML = L.length ? L.map(d => `<figure class="arf"><img src="${d.img}" data-id="${esc(d.id)}" loading="lazy" alt=""><figcaption><b>${d.st ? esc(d.st.name) : '— بدون اسم —'}</b><small>${d.st && d.st.section ? esc(d.st.section) + ' · ' : ''}${esc(fmtAt(d.at))}</small>${ROLE === 'owner' ? `<button class="btn sm light ard" data-id="${esc(d.id)}" title="حذف من الأرشيف">🗑️</button>` : ''}</figcaption></figure>`).join('') : '<div class="note">الأرشيف فاضي.</div>';
    m.querySelectorAll('.arf img').forEach(i => i.onclick = () => { const w = open('', '_blank'); if (w) { w.document.write(`<title>ورقة</title><body style="margin:0;background:#333"><img src="${i.src}" style="max-width:100%;display:block;margin:auto">`); w.document.close(); } });
    m.querySelectorAll('.ard').forEach(b => b.onclick = async () => { if (!confirm('حذف هذه الورقة من الأرشيف نهائيًا؟')) return; try { await fs.collection('scans').doc(b.dataset.id).delete(); L = L.filter(d => d.id !== b.dataset.id); ex.arch = L.length; save(); draw(); } catch (e) { alert(archErr(e)); } }); };
  draw();
}
function archivePage() {
  const ex = db.exams.filter(e => e.arch && viewDepts().includes(exDept(e)));
  const subs = db.subjects.filter(s => ex.some(e => e.subjectId === s.id));
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> › أرشيف الأوراق</div><section class="shero reveal" style="--dc:#0f5a2c"><span class="sic">🗄️</span><div class="stx"><h2>أرشيف أوراق الطلاب</h2><small>كل أوراق الإجابة المرفوعة، محفوظة أونلاين · ${ex.reduce((t, e) => t + e.arch, 0)} ورقة</small></div></section>
  ${subs.length ? subs.map(s => `<div class="card"><h3>${esc(s.name)}</h3><div class="list">${ex.filter(e => e.subjectId === s.id).map(e => `<div class="item"><div><b>${esc(e.name)}</b><br><small class="mut">${e.arch} ورقة · ${esc(e.date || '')}</small></div><div class="row" style="gap:6px"><button class="btn sm gold" data-o="${e.id}">📂 فتح</button>${EDIT ? `<a class="btn sm light" href="#/e/${e.id}/grade">🔁 إعادة التصحيح</a>` : ''}</div></div>`).join('')}</div></div>`).join('') : '<div class="note">لا توجد أوراق في الأرشيف بعد. أي ورقة ترفعها للتصحيح تتحفظ هنا تلقائيًا.</div>'}`;
  app.querySelectorAll('[data-o]').forEach(b => b.onclick = () => archiveModal(db.exams.find(e => e.id === b.dataset.o)));
}

/* ---------- قراءة اسم الطالب المكتوب بخط اليد (Gemini) ---------- */
const AI_MODELS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-3-flash-preview', 'gemini-2.5-flash'];
const aiBusy = {}; // نموذج مشغول: نتخطاه دقيقتين
async function aiCall(parts) {
  if (!db.aiKey) throw new Error('nokey');
  for (let round = 0; round < 3; round++) {
    for (const m of AI_MODELS) {
      if (round === 0 && aiBusy[m] > Date.now()) continue;
      let r;
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 45000);
      try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(db.aiKey)}`, {method: 'POST', headers: {'Content-Type': 'application/json'}, signal: ac.signal,
        body: JSON.stringify({contents: [{parts}], generationConfig: {responseMimeType: 'application/json', temperature: 0}})}); }
      catch (e) { clearTimeout(tm); if (e.name === 'AbortError') continue; throw new Error('net'); }
      clearTimeout(tm);
      if (r.ok) { const j = await r.json(); const t = (((j.candidates || [])[0] || {}).content || {parts: []}).parts.map(p => p.text || '').join(''); try { return JSON.parse(t); } catch (_) { continue; } }
      if (r.status === 400 || r.status === 401 || r.status === 403) throw new Error('key');
      aiBusy[m] = Date.now() + 120000;
    }
    await new Promise(ok => setTimeout(ok, 3000 * (round + 1)));
  }
  throw new Error('busy');
}
async function aiReadNames(list, roster, onProg) {
  const names = roster.map(r => r.name);
  const ask = `كل صورة فيها خانة «اسم الطالب الرباعي» في ورقة اختبار، والاسم مكتوب بخط اليد بالعربية. تجاهل الكلمات المطبوعة («اسم الطالب الرباعي»، «الشعبة»، «رقم الورقة») والأرقام.
${names.length ? `كشف الطلاب (مرقّم من 0): ${JSON.stringify(names)}\nلكل صورة اختر رقم الطالب المطابق من الكشف (قد يكتب الطالب اسمه ناقصًا أو بخط سيئ؛ طابق بالاسم الأول واسم الأب والعائلة)، أو -1 إن لم يوجد مطابق مقنع.` : 'لا يوجد كشف، اقرأ الاسم كما هو.'}
أعد JSON فقط: [{"i": رقم الصورة, "read": "الاسم كما هو مكتوب", "match": ${names.length ? 'رقم الطالب في الكشف أو -1' : '-1'}, "conf": نسبة ثقتك في المطابقة من 0 إلى 100}]`;
  for (let i = 0; i < list.length; i += 8) {
    const b = list.slice(i, i + 8); onProg && onProg(i, list.length);
    const parts = [{text: ask}];
    b.forEach((it, n) => { parts.push({text: `صورة ${n + 1}:`}); parts.push({inline_data: {mime_type: 'image/jpeg', data: it.crop.split(',')[1]}}); });
    const out = await aiCall(parts);
    (Array.isArray(out) ? out : []).forEach(o => { const it = b[(o.i | 0) - 1]; if (it) it.ai = {read: String(o.read || '').trim(), idx: Number.isInteger(+o.match) ? +o.match : -1, conf: +o.conf || 0}; });
  }
}
// تصحيح الأسئلة المكتوبة (المصطلح، أكمل الفراغ، الرقمية) بمقارنة صورة المربع بالإجابة الصحيحة
async function aiGradeTerms(ex, list, onProg) {
  if (!ex.tms) return '';
  const R = list.filter(r => r && !r.error && r.tc); if (!R.length) return '';
  R.forEach(r => { r.tm = ex.tms.map(() => null); r.tw = ex.tms.map(() => ''); });
  if (!db.aiKey) return 'لم يُضف مفتاح Gemini، فالأسئلة المكتوبة لم تُصحَّح. صحّحها من النتائج بزر 🔤.';
  const key = ex.tkey || [], flat = [];
  R.forEach(r => r.tc.forEach((c, k) => k < ex.tms.length && flat.push({r, k, c})));
  const kind = {term: 'مصطلح علمي', blank: 'كلمة تكمل فراغًا في جملة', num: 'ناتج رقمي لمسألة'};
  const ask = `كل صورة مربع إجابة في ورقة اختبار، كتب فيه الطالب إجابته بخط اليد (وقد يكون فارغًا). تجاهل الرمز المطبوع على يمين المربع (ك1، ك2…).
لكل صورة: اقرأ ما كتبه الطالب وقارنه بالإجابة الصحيحة المكتوبة قبلها.
- المصطلح وأكمل الفراغ: صحيح إذا كان نفس الكلمة ولو بخطأ إملائي بسيط (الهمزات، التاء المربوطة، ال التعريف، حرف ناقص) أو مرادف علمي بنفس المعنى؛ خطأ إذا كان مصطلحًا آخر.
- الإجابة الرقمية: صحيح إذا كانت القيمة نفسها (الأرقام العربية والهندية سواء، وتقريب بسيط مقبول، والوحدة إن كُتبت يجب ألا تكون خاطئة).
- المربع الفارغ أو المشطوب: خطأ.
أعد JSON فقط: [{"i": رقم الصورة, "read": "ما كتبه الطالب أو \"\" إن كان فارغًا", "ok": true أو false, "conf": ثقتك في الحكم من 0 إلى 100}]`;
  for (let i = 0; i < flat.length; i += 12) {
    const b = flat.slice(i, i + 12); onProg && onProg(`🤖 جاري تصحيح الأسئلة المكتوبة ${Math.min(i + 12, flat.length)} من ${flat.length}…`);
    const parts = [{text: ask}];
    b.forEach((it, n) => { parts.push({text: `صورة ${n + 1} · النوع: ${kind[ex.tms[it.k].t] || 'إجابة قصيرة'} · الإجابة الصحيحة: «${key[it.k] || 'غير محددة'}»`}); parts.push({inline_data: {mime_type: 'image/jpeg', data: it.c.split(',')[1]}}); });
    let out; try { out = await aiCall(parts); } catch (e) { return e.message === 'key' ? 'مفتاح Gemini غير صالح، فالأسئلة المكتوبة لم تُصحَّح.' : 'تعذّر تصحيح الأسئلة المكتوبة الآن (الإنترنت أو الخدمة مشغولة). الدرجات الأخرى حُفظت، وصحّح المكتوب من النتائج بزر 🔤.'; }
    (Array.isArray(out) ? out : []).forEach(o => { const it = b[(o.i | 0) - 1]; if (!it) return; const rd = String(o.read || '').trim(); it.r.tw[it.k] = rd;
      if (!rd) it.r.tm[it.k] = 0; else if (key[it.k] && (+o.conf || 0) >= 60) it.r.tm[it.k] = o.ok === true ? 1 : 0; });
  }
  return '';
}
// صفوف مراجعة الأسئلة المكتوبة: صورة المربع (إن وُجدت) + ما قرأه الذكاء الاصطناعي + الحكم
function termRows(ex, r) {
  return `<div class="tmg">${ex.tms.map((t, k) => { const v = r.tm ? r.tm[k] : null; return `<div class="tmr"><b>ك${k + 1}</b>${r.tc && r.tc[k] ? `<img src="${r.tc[k]}" alt="">` : ''}<span>كتب: <b>${esc((r.tw || [])[k] || '—')}</b><small class="mut"> · الصحيح: ${esc((ex.tkey || [])[k] || 'غير محدد')}</small></span>
    <select id="tm${k}" style="${v == null ? 'border-color:#e67e00' : ''}"><option value=""${v == null ? ' selected' : ''}>؟ يحتاج حكم</option><option value="1"${v === 1 ? ' selected' : ''}>✔ صحيح (${t.mark})</option><option value="0"${v === 0 ? ' selected' : ''}>✗ خطأ</option></select></div>`; }).join('')}</div>`;
}
function termsEdit(ex, r, done) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card"><h3>🔤 الأسئلة المكتوبة – ${esc(r.name)}</h3>${termRows(ex, r)}<div class="row" style="margin-top:10px"><button class="btn" id="ok">💾 حفظ</button><button class="btn light" id="cx">إلغاء</button></div></div>`;
  document.body.appendChild(m);
  m.querySelector('#cx').onclick = () => m.remove();
  m.querySelector('#ok').onclick = () => { r.tm = ex.tms.map((_, k) => { const x = m.querySelector('#tm' + k).value; return x === '' ? null : +x; }); save(); m.remove(); done(); };
}
const aiErrMsg = e => ({nokey: '', key: 'مفتاح Gemini غير صالح. تأكد أنك نسخته كاملًا.', net: 'لا يوجد إنترنت لقراءة الأسماء. الدرجات حُفظت، وأكّد الأسماء لاحقًا من «تأكيد الأسماء».', busy: 'خدمة قراءة الأسماء مشغولة الآن. الدرجات حُفظت، وأعد المحاولة من «تأكيد الأسماء».'})[e.message] ?? 'تعذّرت قراءة الأسماء.';
// يحدد الطالب للأوراق بلا اسم معروف؛ يعيد رسالة خطأ إن فشل
async function aiResolve(ex, items, setMsg) {
  const need = items.filter(it => !it.st && !it.res.error && it.res.nameCrop);
  if (!need.length || !db.aiKey) return '';
  need.forEach(it => it.crop = it.res.nameCrop);
  const roster = rosterOf(ex);
  try { await aiReadNames(need, roster, (i, n) => setMsg && setMsg(`🤖 جاري قراءة أسماء الطلاب ${Math.min(i + 8, n)} من ${n}…`)); }
  catch (e) { return aiErrMsg(e); }
  const taken = new Set(ex.results.map(r => String(r.num))); items.forEach(it => it.st && taken.add(String(it.st.num)));
  need.forEach(it => { const a = it.ai; if (!a) return;
    if (roster.length) { const r = roster[a.idx]; if (r && a.conf >= 75 && !taken.has(String(r.num))) { it.st = {num: r.num, name: r.name, section: r.section}; it.byAI = a.conf; taken.add(String(r.num)); } }
    else if (a.read && a.conf >= 60) { const same = ex.results.find(r => r.name === a.read); if (!same) { it.st = {num: 'h' + uid(), name: a.read, section: ex.sections[0] || 'بدون شعبة'}; it.byAI = a.conf; } }
  });
  return '';
}
/* شاشة تأكيد الأسماء: صورة الاسم من الورقة + خانة للاسم من الكشف */
function namesScreen(ex, done, only) {
  const P = () => ex.results.filter(r => r.pending && (!only || r === only)), roster = rosterOf(ex);
  const m = document.createElement('div'); m.className = 'modal';
  const draw = (msg = '') => {
    const list = P();
    if (!list.length) { m.remove(); return done && done(); }
    m.innerHTML = `<div class="card" style="max-width:760px"><h3>✍️ تأكيد أسماء الطلاب (${list.length})</h3>
    <p class="mut">اكتب أول حرفين ويظهر الاسم من الكشف. اترك الخانة فارغة لتأجيلها.</p>${msg ? `<div class="note warn">${esc(msg)}</div>` : ''}
    <datalist id="rl">${roster.map(r => `<option value="${esc(r.name)}">${esc(r.section)}</option>`).join('')}</datalist>
    <div class="nlist">${list.map(r => `<div class="nrow">${r.crop ? `<img src="${r.crop}" alt="">` : '<div class="mut">لا توجد صورة للاسم</div>'}
      <div class="row" style="gap:8px"><input list="rl" data-n="${esc(r.num)}" value="${esc(r.aiRead || (/^ورقة بدون اسم/.test(r.name) ? '' : r.name))}" placeholder="اسم الطالب"><small class="mut">${esc(r.name)} · ${score(ex, r).mcq} / ${objMax(ex)}</small></div></div>`).join('')}</div>
    ${!db.aiKey && list.some(r => r.crop) ? `<div class="note warn">🤖 قراءة الأسماء بالذكاء الاصطناعي غير مفعّلة بعد.${ROLE === 'owner' ? ' <button class="btn sm gold" id="nKey">فعّلها الآن</button>' : ' اطلب من مدير المنصة تفعيلها.'}</div>` : ''}
    <div class="row" style="margin-top:12px">${db.aiKey && list.some(r => r.crop) ? `<button class="btn gold shine" id="nAi">🤖 اقرأ ${list.filter(r => r.crop).length} اسم بالذكاء الاصطناعي</button>` : ''}<button class="btn gold" id="nOk">💾 حفظ الأسماء</button><button class="btn light" id="nCx">إغلاق</button></div></div>`;
    m.querySelector('#nCx').onclick = () => { if (only && only.pending && !/^ورقة بدون اسم/.test(only.name)) delete only.pending; m.remove(); done && done(); };
    const nk = m.querySelector('#nKey'); if (nk) nk.onclick = async () => { await aiKeyEditor(); draw(); };
    const ai = m.querySelector('#nAi');
    if (ai) ai.onclick = async () => {
      ai.disabled = true; ai.textContent = '🤖 جاري القراءة…';
      const items = P().filter(r => r.crop).map(r => ({r, crop: r.crop}));
      try { await aiReadNames(items, roster, (i, n) => ai.textContent = `🤖 جاري القراءة ${Math.min(i + 8, n)} من ${n}…`); } catch (e) { return draw(aiErrMsg(e)); }
      items.forEach(({r, ai}) => { if (!ai) return; const st = roster[ai.idx]; r.aiRead = st && ai.conf >= 50 ? st.name : ai.read; });
      draw(`✔ تمت قراءة ${items.filter(x => x.ai && x.ai.read).length} اسم. راجعها ثم اضغط «حفظ الأسماء».${roster.length ? '' : ' (لا يوجد كشف طلاب لهذه المادة، فالأسماء مكتوبة كما قرأها)'}`);
    };
    m.querySelector('#nOk').onclick = () => {
      let bad = [];
      m.querySelectorAll('input[data-n]').forEach(inp => {
        const v = inp.value.trim(); if (!v) return;
        const r = ex.results.find(x => x.num === inp.dataset.n); if (!r) return;
        const st = roster.find(x => x.name === v) || ex.results.find(x => !x.pending && x.name === v);
        const num = st ? st.num : 'h' + uid();
        if (ex.results.some(x => x !== r && String(x.num) === String(num))) return bad.push(v);
        Object.assign(r, {num, name: st ? st.name : v, section: st ? st.section : r.section}); delete r.pending; delete r.aiRead;
        if (r.sn) (ex.snMap ||= {})[r.sn] = {num: r.num, name: r.name, section: r.section};
      });
      save(); draw(bad.length ? `هؤلاء لهم نتيجة محفوظة بالفعل ولم يُكرروا: ${bad.join('، ')}` : '');
    };
  };
  document.body.appendChild(m); draw();
}
/* كتابة أسماء الأوراق بلا اسم تلقائيًا من صورة الاسم */
async function autoNames(ex, onProg) {
  const roster = rosterOf(ex), items = ex.results.filter(r => r.pending && r.crop).map(r => ({r, crop: r.crop}));
  if (!items.length) return '';
  try { await aiReadNames(items, roster, (i, n) => onProg && onProg(`🤖 جاري الكتابة ${Math.min(i + 8, n)} من ${n}…`)); }
  catch (e) { if (e.message === 'key') { db.aiKey = ''; save(); } return aiErrMsg(e); }
  const taken = new Set(ex.results.filter(r => !r.pending).map(r => String(r.num))); let n = 0;
  items.forEach(({r, ai}) => { if (!ai) return;
    const st = roster.length ? roster[ai.idx] : null;
    if (st && ai.conf >= 50 && !taken.has(String(st.num))) { Object.assign(r, {num: st.num, name: st.name, section: st.section}); taken.add(String(st.num)); }
    else if (!roster.length && ai.read) r.name = ai.read; else { r.aiRead = ai.read; return; }
    r.ai = ai.conf; delete r.pending; delete r.aiRead; if (r.sn) (ex.snMap ||= {})[r.sn] = {num: r.num, name: r.name, section: r.section}; n++; });
  save();
  const left = ex.results.filter(r => r.pending).length;
  return left ? `✔ كُتب ${n} اسم. ${left} ورقة اسمها غير مقروء، اكتبه من زر ✏️.` : '';
}
/* ---------- سجل الطلاب الموحد (الصف ← الفصل) ---------- */
const gradeKey = g => { const st = ['ابتدائي', 'متوسط', 'ثانوي'].findIndex(x => g.includes(x)), o = ['أول', 'ثاني', 'ثالث', 'رابع', 'خامس', 'سادس'].findIndex(x => g.startsWith(x)); return (st < 0 ? 9 : st) * 10 + (o < 0 ? 9 : o); };
const gradesOf = () => [...new Set((db.students || []).map(r => r.grade))].sort((a, b) => gradeKey(a) - gradeKey(b) || a.localeCompare(b, 'ar'));
function studentsPage() {
  const S = db.students || [], own = ROLE === 'owner';
  const G = gradesOf();
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> › سجل الطلاب</div>
  <section class="shero reveal" style="--dc:#1565C0"><span class="sic">🎓</span><div class="stx"><h2>سجل الطلاب</h2><small>الصف ← الفصل · يُستخدم لمطابقة الأسماء وترتيب كشوف الدرجات</small></div>
  <div class="dst"><div><b>${S.length}</b><small>طالب</small></div><div><b>${G.length}</b><small>صف</small></div><div><b>${new Set(S.map(r => r.grade + '|' + r.section)).size}</b><small>فصل</small></div></div></section>
  ${own ? `<div class="sacts"><label class="sact" style="--ac:#1F6B3A"><i>📥</i><b>رفع كشف (Excel)</b><small>أي ترتيب للأعمدة · كشف نور يعمل</small><input type="file" id="regF" accept=".xlsx,.xls,.csv" multiple hidden></label>
    <button class="sact" id="regT" style="--ac:#8D5524"><i>📄</i><b>تنزيل قالب فارغ</b><small>الاسم · الصف · الفصل · الرقم</small></button>
    ${S.length ? '<button class="sact" id="regX" style="--ac:#c0392b"><i>🗑️</i><b>مسح السجل</b><small>للبدء من جديد</small></button>' : ''}</div>` : ''}
  ${G.length ? G.map(g => { const secs = [...new Set(S.filter(r => r.grade === g).map(r => r.section))].sort((a, b) => a.localeCompare(b, 'ar')), subs = db.subjects.filter(x => x.grade === g);
    return `<div class="sec-title"><h2>${esc(g)}</h2></div><p class="mut" style="margin-top:-6px">${S.filter(r => r.grade === g).length} طالبًا${subs.length ? ' · المواد: ' + subs.map(x => esc(x.name)).join('، ') : ''}</p>
    <div class="secg">${secs.map(x => `<button class="secc" data-g="${esc(g)}" data-s="${esc(x)}"><b>${esc(x)}</b><small>${S.filter(r => r.grade === g && r.section === x).length} طالب</small></button>`).join('')}</div>`; }).join('')
    : `<div class="xempty"><div>🎓</div><b>لم يُرفع سجل الطلاب بعد</b><small>ارفع ملف Excel فيه: اسم الطالب، الصف، الفصل (ورقم الطالب اختياري). أو أرسل الكشف Word/PDF لأحوله لك.</small></div>`}
  <div id="regL" class="card list" style="display:none;margin-top:10px"></div>`;
  app.querySelectorAll('.secc').forEach(b => b.onclick = () => { app.querySelectorAll('.secc').forEach(x => x.classList.toggle('on', x === b)); const box = $('#regL'), L4 = S.filter(r => r.grade === b.dataset.g && r.section === b.dataset.s);
    box.style.display = ''; box.innerHTML = `<div class="item"><b>${esc(b.dataset.g)} · ${esc(b.dataset.s)}</b><span class="mut">${L4.length} طالب</span></div>` + L4.map((r, i) => `<a class="item" href="#/st/${encodeURIComponent(r.num)}"><div>${i + 1}. <b>${esc(r.name)}</b>${/^n/.test(r.num) ? '' : ` <small class="mut">${esc(r.num)}</small>`}</div><span class="mut">ملف الطالب ←</span></a>`).join(''); box.scrollIntoView({behavior: 'smooth'}); });
  if (!own) return;
  $('#regF').onchange = e => importStudents([...e.target.files]);
  $('#regT').onclick = () => { const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet([['رقم الطالب', 'اسم الطالب الرباعي', 'الصف', 'الفصل'], ['', 'محمد أحمد علي الشهري', 'أول ثانوي', '1/أ']]); ws['!views'] = [{RTL: true}]; ws['!cols'] = [{wch: 14}, {wch: 34}, {wch: 14}, {wch: 10}]; XLSX.utils.book_append_sheet(wb, ws, 'الطلاب'); wb.Workbook = {Views: [{RTL: true}]}; XLSX.writeFile(wb, 'قالب سجل الطلاب.xlsx'); };
  const x = $('#regX'); if (x) x.onclick = () => { if (confirm('مسح سجل الطلاب كله؟ (لا يمس النتائج المحفوظة)')) { db.students = []; save(); studentsPage(); } };
}
async function importStudents(files) {
  const all = [];
  for (const f of files) {
    const wb = XLSX.read(await f.arrayBuffer(), {type: 'array'});
    for (const sn of wb.SheetNames) {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], {header: 1, defval: ''}).map(r => r.map(c => String(c).trim()));
      const hi = rows.findIndex(r => r.some(c => /اسم/.test(c))); const H = hi >= 0 ? rows[hi] : [];
      const col = re => H.findIndex(c => re.test(c));
      let cN = col(/اسم/), cG = col(/الصف|المرحلة|الصفوف/), cS = col(/الفصل|الشعبة|فصل|شعبة/), cI = col(/رقم|هوية|سجل|إقامة/);
      const body = hi >= 0 ? rows.slice(hi + 1) : rows;
      if (cN < 0) { const w = Math.max(...body.slice(0, 20).map(r => r.length)); let best = -1, bl = 0; for (let c = 0; c < w; c++) { const l = body.slice(0, 20).reduce((a, r) => a + (/[\u0621-\u064A]/.test(r[c] || '') ? (r[c] || '').length : 0), 0); if (l > bl) { bl = l; best = c; } } cN = best; }
      body.forEach(r => { const name = (r[cN] || '').replace(/\s+/g, ' ').trim(); if (!name || !/[\u0621-\u064A]/.test(name) || name.split(' ').length < 2) return;
        all.push({name, grade: (cG >= 0 && r[cG]) || '', section: (cS >= 0 && r[cS]) || '', num: (cI >= 0 && r[cI]) || '', sheet: sn}); });
    }
  }
  if (!all.length) return alert('لم أجد أسماء طلاب في الملف. تأكد أن فيه عمودًا عنوانه «اسم الطالب».');
  let defG = '';
  if (all.some(r => !r.grade)) { defG = prompt('بعض الطلاب بلا عمود «الصف». اكتب الصف لهم (مثل: أول ثانوي):', 'أول ثانوي'); if (defG === null) return; }
  all.forEach(r => { r.grade = (r.grade || defG.trim()).replace(/\s+/g, ' ');
    if (!r.section) r.section = r.sheet && !/^sheet|ورقة/i.test(r.sheet) ? r.sheet : 'فصل 1';
    r.section = String(r.section).replace(/\s+/g, ''); if (!r.num) r.num = 'n' + [...(r.grade + r.section + r.name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36); delete r.sheet; });
  const grades = [...new Set(all.map(r => r.grade))];
  if (!confirm(`وجدت ${all.length} طالبًا في ${grades.length} صف: ${grades.map(g => `${g} (${all.filter(r => r.grade === g).length})`).join('، ')}.\nسيُستبدل كشف هذه الصفوف فقط. متابعة؟`)) return;
  db.students = (db.students || []).filter(r => !grades.includes(r.grade)).concat(all); save(); studentsPage();
  const unlinked = db.subjects.filter(s => !s.grade).length; if (unlinked) setTimeout(() => alert(`✔ تم. اربط كل مادة بصفها من صفحة المادة ← ✏️ القسم والصف (${unlinked} مادة غير مربوطة).`), 300);
}

/* كشف الدرجات للطباعة: الاسم بخط الطالب + الاسم المكتوب + الدرجة */
function marksList(ex, list, sec) {
  const subj = (db.subjects.find(x => x.id === ex.subjectId) || {name: ''}).name;
  const rows = ordered(ex, sec);
  const w = window.open('', '_blank'); if (!w) return alert('اسمح للمتصفح بفتح النوافذ المنبثقة للطباعة.');
  w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كشف الدرجات – ${esc(ex.name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;800&display=swap" rel="stylesheet">
<style>@page{size:A4;margin:10mm}body{font-family:Tajawal,Arial,sans-serif;color:#1d2a22;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.h{display:flex;align-items:center;gap:4mm;border-bottom:.6mm solid #0b4d1f;padding-bottom:2mm;margin-bottom:3mm}.h img{height:14mm}.h b{display:block;font-size:5mm;color:#0b4d1f}
table{width:100%;border-collapse:collapse;font-size:3.5mm}th{background:#0b4d1f;color:#fff;padding:1.6mm}td{border-bottom:.2mm solid #ccc;padding:1.2mm 1.6mm;vertical-align:middle}tr:nth-child(even) td{background:#f4f9f5}
td img{height:7mm;max-width:60mm;object-fit:contain;mix-blend-mode:multiply}.c{text-align:center}.bad{color:#c0392b;font-weight:700}.ft{margin-top:6mm;display:flex;justify-content:space-between;font-size:3.4mm}
.ap img{height:12mm;vertical-align:middle}</style></head><body>
<div class="h"><img src="${new URL('logo.png', location.href).href}"><div><b>كشف درجات – ${esc(subj)}</b>${esc(ex.name)}${sec ? ' · الشعبة ' + esc(sec) : ''} · ${rows.filter(x => x.r).length} من ${rows.length} طالبًا</div></div>
<table><tr><th>م</th><th>اسم الطالب بخط يده</th><th>اسم الطالب</th><th>الشعبة</th><th>اختيار من متعدد</th>${ex.essayMax ? '<th>المقالي</th>' : ''}<th>المجموع</th><th>النسبة</th></tr>
${rows.map(({st, r}, i) => { if (!r) return `<tr><td class="c">${i + 1}</td><td></td><td><b>${esc(st.name)}</b></td><td class="c">${esc(st.section)}</td><td class="c" colspan="${ex.essayMax ? 4 : 3}"><span class="bad">غائب / لم تُصحح</span></td></tr>`; const s = score(ex, r); return `<tr><td class="c">${i + 1}</td><td>${r.crop ? `<img src="${r.crop}">` : ''}</td><td><b>${esc(r.name)}</b></td><td class="c">${esc(r.section)}</td><td class="c">${s.mcq}</td>${ex.essayMax ? `<td class="c">${s.essay}</td>` : ''}<td class="c ${s.pct < PASS ? 'bad' : ''}"><b>${s.total}</b> / ${s.max}</td><td class="c">${Math.round(s.pct * 100)}%</td></tr>`; }).join('')}</table>
<div class="ft"><span>المعلم: ....................</span><span class="ap">اعتماد مشرف المادة: ${ex.approved ? `${ex.approved.sig ? `<img src="${ex.approved.sig}">` : ''} ${esc(ex.approved.name)}` : '....................'}</span></div>
<script>onload=()=>setTimeout(()=>print(),600)<\/script></body></html>`); w.document.close();
}
/* مفتاح Gemini (للمدير) */
async function aiKeyEditor() {
  const v = prompt('ألصق مفتاح Gemini API من aistudio.google.com/apikey\n(اتركه فارغًا لإيقاف قراءة الأسماء)', db.aiKey || ''); if (v === null) return;
  db.aiKey = v.trim(); save();
  if (!db.aiKey) return alert('تم إيقاف قراءة الأسماء بالذكاء الاصطناعي.');
  return aiCall([{text: 'أعد JSON فقط: {"ok":true}'}]).then(() => alert('✔ المفتاح يعمل. المنصة ستقرأ أسماء الطلاب تلقائيًا أثناء التصحيح.')).catch(e => alert(e.message === 'key' ? '✖ المفتاح غير صالح.' : '✔ تم الحفظ (الخدمة مشغولة الآن للتجربة، ستعمل أثناء التصحيح).'));
}

function secSelect(ex, cur) {
  return `<select id="sec" style="max-width:200px"><option value="">كل الشعب</option>${ex.sections.map(s => `<option ${s === cur ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
}


/* إضافة مادة / تعديل قسمها ومرحلتها */
function subjectEditor(s, dept) {
  const isNew = !s; s = s || {id: uid(), name: '', icon: (DEPTS.find(d => d.id === dept) || {}).icon || '📘', dept, stage: ''};
  const allowed = myDepts();
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card"><h3>${isNew ? '➕ مادة جديدة' : '✏️ بيانات المادة'}</h3>
  <label>اسم المادة</label><input id="sn" value="${esc(s.name)}" placeholder="مثال: رياضيات 1 – أول ثانوي">
  <div class="form2"><div><label>القسم</label><select id="sd">${DEPTS.filter(d => allowed.includes(d.id)).map(d => `<option value="${d.id}"${d.id === s.dept ? ' selected' : ''}>${d.icon} ${d.name}</option>`).join('')}</select></div>
  <div><label>المرحلة</label><select id="ss"><option value="">—</option>${STAGES.map(x => `<option${x === s.stage ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
  <div><label>الأيقونة</label><input id="si" value="${esc(s.icon)}" maxlength="4"></div>
  <div><label>الصف (من سجل الطلاب)</label><select id="sg"><option value="">—</option>${gradesOf().map(g => `<option${g === s.grade ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></div></div>
  ${gradesOf().length ? '' : '<p class="mut" style="font-size:13px">ارفع سجل الطلاب من «🎓 سجل الطلاب» لتظهر الصفوف هنا.</p>'}
  <div class="row" style="margin-top:12px"><button class="btn" id="ok">💾 حفظ</button><button class="btn light" id="cx">إلغاء</button></div></div>`;
  document.body.appendChild(m);
  m.querySelector('#cx').onclick = () => m.remove();
  m.querySelector('#sn').oninput = e => { if (isNew) { const g = guessDept(e.target.value); if (allowed.includes(g)) m.querySelector('#sd').value = g; } };
  m.querySelector('#ok').onclick = () => {
    const name = m.querySelector('#sn').value.trim(); if (!name) return alert('اكتب اسم المادة.');
    Object.assign(s, {name, dept: m.querySelector('#sd').value, stage: m.querySelector('#ss').value, grade: m.querySelector('#sg').value, icon: m.querySelector('#si').value.trim() || '📘'});
    if (isNew) { db.subjects.push(s); db.rosters[s.id] = []; }
    save(); m.remove(); route();
  };
}

/* لوحة القسم: كل اختبارات القسم مع نسبة النجاح والتنبيه والاعتماد */
function deptHero() {
  if (CUR_DEPT === 'all') return '';
  const dp = CUR_DEPT, D = DEPTS.find(d => d.id === dp), subs = db.subjects.filter(x => (x.dept || 'oth') === dp);
  const rows = db.exams.filter(e => subs.some(s => s.id === e.subjectId)).map(e => stats(e, e.results)).filter(s => s.n);
  const n = rows.reduce((a, s) => a + s.n, 0), pass = n ? Math.round(rows.reduce((a, s) => a + s.pass * s.n, 0) / n * 100) : 0, who = supOfDept(dp);
  return `<section class="dhero reveal" style="--dc:${DCOL[dp]}"><span class="dic">${D.icon}</span><div class="dtx"><h2>قسم ${D.name}</h2>${who ? `<small>👤 المشرف: ${esc(who)}</small>` : ''}</div>
  <div class="dst"><div><b>${subs.length}</b><small>مادة</small></div><div><b>${db.exams.filter(e => subs.some(s => s.id === e.subjectId)).length}</b><small>اختبار</small></div><div><b>${n}</b><small>ورقة مصححة</small></div><div><b>${n ? pass + '%' : '—'}</b><small>نسبة النجاح</small></div></div></section>`;
}
function board() {
  const el = $('#board'); if (!el || !db.exams.length) return;
  const rows = db.exams.map(e => ({e, s: db.subjects.find(x => x.id === e.subjectId), st: stats(e, e.results)})).filter(x => x.s);
  const depts = viewDepts().filter(d => rows.some(r => (r.s.dept || 'oth') === d)); if (!depts.length) return;
  el.innerHTML = `<div class="sec-title"><h2>📊 ${ROLE === 'sup' ? 'لوحة قسمي' : 'لوحة الأقسام'}</h2></div><div class="boards">${depts.map(dp => { const D = DEPTS.find(d => d.id === dp), rs = rows.filter(r => (r.s.dept || 'oth') === dp);
    const alerts = rs.filter(r => r.st.n && r.st.pass < .6).length;
    return `<div class="bcard"><div class="bh"><span>${D.icon}</span><b>${D.name}</b><small>${rs.length} اختبار${alerts ? ` · <em class="pill bad">⚠️ ${alerts} تحتاج متابعة</em>` : ''}</small></div>
    <div class="tbl"><table><tr><th>المادة</th><th>الاختبار</th><th>الأوراق</th><th>المتوسط</th><th>النجاح</th><th>الحالة</th></tr>${rs.map(r => `<tr class="${r.st.n && r.st.pass < .6 ? 'alert' : ''}"><td>${esc(r.s.name)}</td><td><a href="#/e/${r.e.id}/review">${esc(r.e.name)}</a></td><td>${r.st.n}</td><td>${r.st.n ? Math.round(r.st.avg / r.st.max * 100) + '%' : '—'}</td>
    <td>${r.st.n ? `<span class="pill ${r.st.pass < .6 ? 'bad' : 'ok'}">${Math.round(r.st.pass * 100)}%</span>` : '—'}</td><td>${r.e.approved ? '<span class="pill ok">✔ معتمد</span>' : '<span class="pill warn">بانتظار الاعتماد</span>'}${(r.e.notes || []).length ? ` 💬${r.e.notes.length}` : ''}</td></tr>`).join('')}</table></div></div>`; }).join('')}</div>`;
}

/* تبويب الاعتماد والملاحظات */
function reviewTab(ex, el) {
  const notes = ex.notes || [], me = ROLE === 'owner' ? 'أ. أحمد سليمان' : (PROFILE && (PROFILE.person || PROFILE.name)) || 'مشرف';
  const fmt = t => new Date(t).toLocaleString('ar-SA-u-ca-gregory-nu-latn', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
  el.innerHTML = `<div class="gcard big"><h3>${ex.approved ? `<span class="pill ok">✔ النتائج معتمدة</span> <small class="mut">اعتمدها ${esc(ex.approved.name)} · ${fmt(ex.approved.at)}</small>` : '<span class="pill warn">⏳ النتائج بانتظار الاعتماد</span>'}</h3>
  <p class="mut">بعد الاعتماد تظهر النتائج لحساب الإدارة.</p>
  ${EDIT ? `<button class="btn ${ex.approved ? 'light' : 'gold shine'}" id="apv">${ex.approved ? '↩️ إلغاء الاعتماد' : '✔ اعتماد النتائج'}</button>` : ''}</div>
  <div class="gcard"><h3>💬 ملاحظات على الاختبار</h3>
  ${notes.length ? notes.map((n, i) => `<div class="nt"><b>${esc(n.name)}</b> <small>${fmt(n.at)}</small><p>${esc(n.text)}</p>${EDIT && (ROLE === 'owner' || n.by === myEmail()) ? `<button class="btn sm light" data-del="${i}">حذف</button>` : ''}</div>`).join('') : '<p class="mut">لا توجد ملاحظات بعد.</p>'}
  ${EDIT ? `<textarea id="nt" placeholder="اكتب ملاحظة، مثل: السؤال 7 يحتاج مراجعة في الصياغة"></textarea><button class="btn" id="addN" style="margin-top:8px">➕ إضافة الملاحظة</button>` : ''}</div>`;
  if (!EDIT) return;
  $('#apv').onclick = () => {
    if (ex.approved) { if (confirm('إلغاء اعتماد النتائج؟')) { ex.approved = null; save(); reviewTab(ex, el); } return; }
    signaturePad(null, {title: '✍️ توقيع اعتماد النتائج', hint: 'وقّع مرة واحدة بقلم الآيباد أو بإصبعك، ويُطبع توقيعك في خانة «الاعتماد» على كل أوراق هذا الاختبار.', ok: '✔ اعتماد وتوقيع',
      save: sig => { ex.approved = {by: myEmail(), name: me, at: Date.now(), sig}; save(); reviewTab(ex, el); }});
  };
  $('#addN').onclick = () => { const t = $('#nt').value.trim(); if (!t) return; (ex.notes = notes).push({by: myEmail(), name: me, text: t, at: Date.now()}); save(); reviewTab(ex, el); };
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { notes.splice(+b.dataset.del, 1); ex.notes = notes; save(); reviewTab(ex, el); });
}

/* صفحة المشرفين (لصاحب المنصة فقط) */
function sendLogin(em, u, pw) {
  if (pw === undefined) { pw = prompt('اكتب كلمة المرور لإضافتها للرسالة (أو اتركها فارغة):', ''); if (pw === null) return; }
  const url = location.origin + location.pathname;
  const t = `السلام عليكم ورحمة الله${u.person ? ' ' + u.person : ''}،\nهذه بيانات دخول ${u.name} على منصة التصحيح الإلكتروني للاختبارات:\n🔗 ${url}\n📧 البريد: ${em}${pw ? `\n🔑 كلمة المرور: ${pw}` : ''}\nيظهر لك مواد قسمك فقط، مع جدول الاختبارات العام.\nأ. أحمد سليمان`;
  open('https://wa.me/?text=' + encodeURIComponent(t), '_blank');
}
function usersPage() {
  if (ROLE !== 'owner') return home();
  const U = db.users || (db.users = {});
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> › المشرفون والصلاحيات</div><h2>👥 المشرفون والصلاحيات</h2>
  <p class="mut">كل مشرف يرى ويتحكم في مواد قسمه فقط، وجدول الاختبارات العام يظهر للجميع. الإيقاف يمنع الدخول فورًا.</p>
  <div class="tbl"><table><tr><th>الحساب / المشرف</th><th>البريد (اسم الدخول)</th><th>الأقسام</th><th>الحالة</th><th></th></tr>
  ${Object.entries(U).map(([em, u]) => `<tr><td><b>${esc(u.name)}</b>${u.person ? `<br><span class="mut" style="font-size:13px">${esc(u.person)}</span>` : ''}</td><td dir="ltr">${esc(em)}</td><td>${u.depts.map(deptName).join('، ')}</td>
  <td>${u.active !== false ? '<span class="pill ok">مفعّل</span>' : '<span class="pill bad">موقوف</span>'}</td>
  <td><button class="btn sm light" data-tog="${esc(em)}">${u.active !== false ? '⏸️ إيقاف' : '▶️ تفعيل'}</button> <button class="btn sm light" data-wa="${esc(em)}" title="إرسال بيانات الدخول بالواتساب">📤</button> <button class="btn sm light" data-ed="${esc(em)}">✏️</button> <button class="btn sm light" data-rm="${esc(em)}">🗑️</button></td></tr>`).join('') || '<tr><td colspan="5">لا يوجد مشرفون بعد.</td></tr>'}</table></div>
  <div class="gcard" style="margin-top:16px"><h3>➕ إضافة مشرف</h3>
  <div class="form2"><div><label>اسم الحساب (القسم)</label><input id="un" placeholder="مشرف قسم العلوم"></div><div><label>اسم المشرف</label><input id="upn" placeholder="أ. محمد فريد"></div><div><label>البريد (اسم الدخول)</label><input id="ue" dir="ltr" placeholder="sci@tarbiya-grading.app"></div>
  <div><label>كلمة المرور (6 أحرف على الأقل)</label><input id="up" dir="ltr" type="text" autocomplete="off"></div></div>
  <label>الأقسام</label><div class="deptc">${DEPTS.map(d => `<label><input type="checkbox" value="${d.id}"> ${d.icon} ${d.name}</label>`).join('')}</div>
  <button class="btn gold shine" id="addU" style="margin-top:10px">💾 إنشاء الحساب</button><p class="mut" style="font-size:13px">لو الحساب موجود مسبقًا في Firebase اترك كلمة المرور فارغة، وستُحفظ الصلاحيات فقط.</p></div>`;
  app.querySelectorAll('[data-tog]').forEach(b => b.onclick = () => { const u = U[b.dataset.tog]; u.active = u.active === false; save(); usersPage(); });
  app.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { if (confirm('حذف صلاحيات هذا المشرف؟ (لن يستطيع رؤية أي بيانات)')) { delete U[b.dataset.rm]; save(); usersPage(); } });
  app.querySelectorAll('[data-wa]').forEach(b => b.onclick = () => sendLogin(b.dataset.wa, U[b.dataset.wa]));
  app.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { const em = b.dataset.ed, u = U[em];
    $('#un').value = u.name; $('#upn').value = u.person || ''; $('#ue').value = em; app.querySelectorAll('.deptc input').forEach(c => c.checked = u.depts.includes(c.value)); $('#un').scrollIntoView({behavior: 'smooth'}); });
  $('#addU').onclick = async () => {
    const name = $('#un').value.trim(), person = $('#upn').value.trim(), em = $('#ue').value.trim().toLowerCase(), pw = $('#up').value, depts = [...app.querySelectorAll('.deptc input:checked')].map(c => c.value);
    if (!name || !/^\S+@\S+\.\S+$/.test(em) || !depts.length) return alert('اكتب الاسم والبريد واختر قسمًا واحدًا على الأقل.');
    if (OWNER_EMAILS.includes(em) || em === SCHOOL_EMAIL) return alert('هذا البريد محجوز.');
    if (pw) {
      if (pw.length < 6) return alert('كلمة المرور 6 أحرف على الأقل.');
      try { const a2 = (firebase.apps.find(a => a.name === 'mk') || firebase.initializeApp(FB_CONFIG, 'mk')).auth(); await a2.createUserWithEmailAndPassword(em, pw); await a2.signOut(); }
      catch (e) { if (e.code !== 'auth/email-already-in-use') return alert(/admin-restricted|operation-not-allowed/.test(e.code) ? 'إنشاء الحسابات الجديدة مقفل في Firebase للأمان. أنشئ الحساب من Firebase ← Authentication ← Add user، ثم احفظه هنا بدون كلمة مرور.' : 'تعذّر إنشاء الحساب: ' + e.code); }
    }
    U[em] = {...(U[em] || {}), name, person, depts, active: true, created: (U[em] && U[em].created) || Date.now()}; save(); usersPage();
    if (confirm(`✔ تم. بيانات دخول ${name}:\nالبريد: ${em}${pw ? `\nكلمة المرور: ${pw}` : ''}\n\nإرسالها بالواتساب الآن؟`)) sendLogin(em, U[em], pw);
  };
}

/* ---------- الورقة المصححة للطباعة + التوقيع الإلكتروني ---------- */
function signaturePad(done, opt = {}) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card"><h3>${opt.title || '✍️ توقيعك الإلكتروني'}</h3><p class="mut">${opt.hint || 'وقّع بالماوس أو بإصبعك أو بقلم الآيباد. يُحفظ مرة واحدة ويظهر على كل الأوراق المصححة.'}</p>
  <canvas id="sp" width="600" height="220" style="width:100%;max-width:600px;aspect-ratio:600/220;border:2px dashed var(--gold);border-radius:14px;background:#fff;touch-action:none;cursor:crosshair"></canvas>
  ${!opt.save && db.signature ? `<p class="mut" style="font-size:13px">التوقيع الحالي: <img src="${db.signature}" style="height:40px;vertical-align:middle"></p>` : ''}
  <div class="row" style="margin-top:10px"><button class="btn" id="ok">${opt.ok || '💾 حفظ التوقيع'}</button><button class="btn light" id="clr">مسح</button>${!opt.save && db.signature ? '<button class="btn light" id="del">حذف التوقيع</button>' : ''}<button class="btn light" id="cx">إلغاء</button></div></div>`;
  document.body.appendChild(m);
  const c = m.querySelector('#sp'), g = c.getContext('2d'); let drawing = false, any = false;
  g.lineWidth = 3.2; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#0a2a6b';
  const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.onpointerdown = e => { drawing = any = true; c.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...pt(e)); };
  c.onpointermove = e => { if (!drawing) return; g.lineTo(...pt(e)); g.stroke(); };
  c.onpointerup = c.onpointercancel = () => drawing = false;
  m.querySelector('#clr').onclick = () => { g.clearRect(0, 0, c.width, c.height); any = false; };
  m.querySelector('#cx').onclick = () => m.remove();
  const del = m.querySelector('#del'); if (del) del.onclick = () => { db.signature = ''; save(); m.remove(); done && done(); };
  m.querySelector('#ok').onclick = () => {
    if (!any) return alert('وقّع أولًا داخل المربع.');
    // قصّ الفراغ حول التوقيع
    const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const t = document.createElement('canvas'); t.width = x1 - x0 + 12; t.height = y1 - y0 + 12;
    t.getContext('2d').drawImage(c, x0 - 6, y0 - 6, t.width, t.height, 0, 0, t.width, t.height);
    const url = t.toDataURL('image/png'); m.remove();
    if (opt.save) return opt.save(url);
    db.signature = url; save(); done && done();
  };
}

function gradedSheetHTML(ex, r, subj) {
  const s = score(ex, r), L5 = L.slice(0, ex.opts), wrong = [];
  const per = Math.ceil(ex.q / Math.max(1, Math.min(5, Math.ceil(ex.q / 10))));
  const cols = []; for (let i = 0; i < ex.q; i += per) cols.push([...Array(Math.min(per, ex.q - i)).keys()].map(k => i + k));
  const cell = i => { const a = r.ans[i], k = ex.key[i]; if (a !== k) wrong.push(i + 1);
    return `<div class="gq"><span class="gn">${i + 1}</span>${L5.slice(0, optsOf(ex, i)).map((l, o) => `<i class="${o === k && a === k ? 'ok' : o === a ? 'no' : o === k ? 'key' : ''}">${o === a && a !== k ? '✗' : o === k && a === k ? '✔' : labOf(ex, i, o)}</i>`).join('')}</div>`; };
  const body = cols.map(c => `<div class="gcol">${c.map(cell).join('')}</div>`).join('');
  return `<div class="gs-sheet"><div class="gh"><img src="${new URL('logo.png', location.href).href}"><div class="gt"><b>مدارس التربية الإسلامية – ورقة نتيجة مصححة</b><span>${esc(subj)} · ${esc(ex.name)} · ${esc(ex.date || '')}</span></div>
  <div class="gsc"><b>${s.total}</b><small>من ${s.max}</small></div></div>
  <div class="gi"><span class="gnm">الطالب: ${r.crop ? `<img src="${r.crop}" alt="">` : ''}<b>${esc(r.name)}</b></span><span>الشعبة: <b>${esc(r.section)}</b></span><span>صحيح: <b>${s.correct}</b> من ${ex.q}</span>${ex.essayMax ? `<span>المقالي: <b>${s.essay}</b> / ${ex.essayMax}</span>` : ''}<span>النسبة: <b>${Math.round(s.pct * 100)}%</b></span></div>
  <div class="gb">${body}</div>
  ${ex.parts ? `<div class="gpp">${partScores(ex, r).map(x => `<span>${PT[x.p.t][0]} ${esc(x.p.title)}: <b>${x.got}</b> / ${x.max}</span>`).join('')}${ex.ess ? `<span>✍️ المقالي: ${ex.ess.map((e, k) => `م${k + 1} <b>${r.es && r.es[k] != null ? r.es[k] : '—'}</b>/${e.max}`).join(' · ')}</span>` : ''}</div>` : ''}
  <div class="gw">${wrong.length ? `أسئلة الخطأ: <b>${wrong.join('، ')}</b>` : '🌟 إجابات صحيحة بالكامل، ما شاء الله'}</div>
  <div class="gap"><div class="gapb"><b>اعتماد مشرف المادة</b><div class="gapr"><div><small>الاسم</small><span>${ex.approved ? esc(ex.approved.name) : ''}</span></div><div><small>التوقيع</small><span>${ex.approved && ex.approved.sig ? `<img src="${ex.approved.sig}">` : ''}</span></div></div></div></div>
  <div class="gleg">✔ إجابة صحيحة · ✗ إجابة الطالب الخاطئة · الحرف المحاط بالأخضر هو الإجابة الصحيحة</div></div>`;
}

function printGraded(ex, list) {
  if (!list.length) return alert('لا توجد نتائج للطباعة.');
  const subj = (db.subjects.find(x => x.id === ex.subjectId) || {name: ''}).name;
  const sheets = list.slice().sort((a, b) => String(a.section).localeCompare(String(b.section)) || a.name.localeCompare(b.name, 'ar')).map(r => gradedSheetHTML(ex, r, subj));
  const pages = []; for (let i = 0; i < sheets.length; i += 2) pages.push(`<div class="pg">${sheets[i]}${sheets[i + 1] || ''}</div>`);
  const w = window.open('', '_blank'); if (!w) return alert('اسمح للمتصفح بفتح النوافذ المنبثقة للطباعة.');
  w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>الأوراق المصححة – ${esc(ex.name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;800&display=swap" rel="stylesheet">
<style>@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Tajawal,Arial,sans-serif;color:#1d2a22;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{width:210mm;height:297mm;page-break-after:always;overflow:hidden}.pg:last-child{page-break-after:auto}
.gs-sheet{height:148.5mm;padding:7mm 10mm 5mm;display:flex;flex-direction:column;gap:2.2mm;border-bottom:.3mm dashed #aaa}
.gh{display:flex;align-items:center;gap:4mm}.gh img{height:12mm}.gt{flex:1}.gt b{display:block;color:#0b4d1f;font-size:4.4mm}.gt span{font-size:3.3mm;color:#555}
.gsc{width:20mm;height:20mm;border-radius:50%;border:1mm solid #c9a227;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0b4d1f;color:#f6e39b}.gsc b{font-size:7mm;line-height:1}.gsc small{font-size:2.6mm}
.gi{display:flex;flex-wrap:wrap;align-items:center;gap:2mm 6mm;font-size:3.4mm;background:#eef6f0;border-radius:2mm;padding:1.6mm 3mm}.gnm{display:flex;align-items:center;gap:2mm;flex-basis:100%}.gnm img{height:9mm;max-width:120mm;object-fit:contain;object-position:right;background:#fff;border-radius:1mm;mix-blend-mode:multiply}
.gb{display:flex;gap:4mm;justify-content:center;flex:1}.gcol{display:flex;flex-direction:column;gap:.9mm}
.gq{display:flex;align-items:center;gap:1.2mm}.gn{width:6mm;text-align:left;font-weight:800;font-size:3.2mm}
.gq i{width:5mm;height:5mm;border-radius:50%;border:.3mm solid #999;display:grid;place-items:center;font-style:normal;font-size:2.7mm;color:#888}
.gq i.ok{background:#1d9b3c;border-color:#1d9b3c;color:#fff;font-weight:800}.gq i.no{background:#d33;border-color:#d33;color:#fff;font-weight:800}.gq i.key{border:.7mm solid #1d9b3c;color:#1d9b3c;font-weight:800}
.gpp{display:flex;flex-wrap:wrap;gap:1mm 4mm;font-size:3.1mm;color:#0b4d1f}.gpp span{background:#eef6f0;border-radius:1.5mm;padding:.6mm 2mm}
.gw{font-size:3.3mm;background:#fff6e0;border-right:1mm solid #c9a227;padding:1.3mm 3mm;border-radius:1.5mm}
.gap{display:flex;justify-content:center}.gapb{width:100mm;border:.35mm solid #0b4d1f;border-radius:2.5mm;padding:1.2mm 4mm 1.5mm;text-align:center;background:linear-gradient(#fff,#f6fbf7)}
.gapb>b{display:block;color:#0b4d1f;font-size:3.6mm;border-bottom:.25mm solid #c9a227;padding-bottom:.8mm;margin:0 18mm 1mm}
.gapr{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.gapr div{display:flex;flex-direction:column;align-items:center}.gapr small{font-size:2.7mm;color:#666}
.gapr span{height:9mm;width:100%;border-bottom:.25mm dotted #999;display:flex;align-items:center;justify-content:center;font-size:3.2mm;font-weight:700}.gapr img{max-height:9mm;max-width:100%;object-fit:contain}
.gsig{display:grid;grid-template-columns:70mm;justify-content:start;gap:4mm}.gsig div{height:18mm!important;display:flex;flex-direction:column;align-items:center}.gsig small{align-self:stretch}.gsig img{max-height:9mm!important;flex:1;object-fit:contain}.gsig em{position:static!important;font-size:2.8mm!important}.gsig div{height:15mm;border:.3mm solid #bbb;border-radius:2mm;position:relative;padding:1mm 2mm;text-align:center}
.gsig small{display:block;text-align:right;font-size:2.8mm;color:#666}.gsig img{max-height:9mm;max-width:60%}.gsig em{position:absolute;bottom:.6mm;left:2mm;font-style:normal;font-size:2.6mm;color:#555}
.gleg{font-size:2.6mm;color:#777;text-align:center}
</style></head><body>${pages.join('')}<script>document.fonts.ready.then(()=>setTimeout(()=>print(),500))<\/script></body></html>`);
  w.document.close();
}

function resultsTab(ex, el, sec = '') {
  const rows = secRows(ex, sec).map(r => ({r, s: score(ex, r)})).sort((a, b) => b.s.total - a.s.total);
  el.innerHTML = `<div class="row" style="margin-bottom:10px">${secSelect(ex, sec)}<small>${rows.length} طالبًا · درجة المقالي قابلة للتعديل مباشرة</small>
  <button class="btn shine" id="marks">📋 كشف الدرجات (طباعة)</button><button class="btn gold shine" id="prAll">🖨️ طباعة الأوراق المصححة${sec ? ` (${esc(sec)})` : ' (الكل)'}</button>${EDIT && db.aiKey && ex.results.some(r => r.crop) && subjRoster(ex.subjectId).length ? '<button class="btn light" id="reM" title="يعيد قراءة أسماء كل الأوراق من صورها المحفوظة ويطابقها مع كشف الصف">🔁 إعادة مطابقة الأسماء مع الكشف</button>' : ''}</div>
  <div class="tbl"><table><tr><th>رقم الطالب</th><th>الاسم الرباعي</th><th>الشعبة</th><th>اختيار من متعدد</th><th>المقالي</th><th>المجموع</th><th>النسبة</th><th>الحالة</th><th>ولي الأمر</th></tr>
  ${rows.map(({r, s}) => `<tr><td>${/^[nhu]/.test(String(r.num)) ? '' : esc(r.num)}</td><td>${r.crop ? `<img class="rcrop" src="${r.crop}" alt="">` : ''}${r.pending ? `<span class="pill warn">🟠 ${esc(r.name)}</span>` : `<a href="#/st/${encodeURIComponent(r.num)}">${esc(r.name)}</a>`}${r.ai ? ' <span title="قرأه الذكاء الاصطناعي">🤖</span>' : ''}${EDIT ? ` <button class="btn sm light rnm" data-n="${esc(r.num)}" title="تعديل الاسم">✏️</button>` : ''}</td><td>${esc(r.section)}</td><td>${s.mcq}${s.flags ? ` <span class="pill warn" title="أسئلة تحتاج مراجعة">${s.flags}؟</span>` : ''}${ex.parts ? `<div class="pchips">${partScores(ex, r).filter(x => x.p.t !== 'essay').map(x => `<span title="${esc(x.p.title)}"${x.open ? ' class="op"' : ''}>${PT[x.p.t][0]} ${x.got}/${x.max}${x.open ? '؟' : ''}</span>`).join('')}${ex.tms && EDIT ? `<button class="btn sm light tmb" data-n="${esc(r.num)}" title="مراجعة الأسئلة المكتوبة">🔤</button>` : ''}</div>` : ''}</td>
  <td>${ex.ess ? `<b>${s.essay}</b> / ${essMax(ex)}${(r.es || []).some(v => v == null) ? ' <span class="pill warn">ناقص</span>' : ''}${EDIT ? ` <button class="btn sm light esb" data-n="${esc(r.num)}" title="تعديل درجات المقالي">✏️</button>` : ''}` : `<input class="ess" ${EDIT ? '' : 'disabled'} type="number" min="0" max="${ex.essayMax}" step="0.5" value="${s.essay}" data-n="${esc(r.num)}">`}</td><td><b>${s.total}</b> / ${s.max}</td><td>${Math.round(s.pct * 100)}%</td>
  <td>${s.pct >= TOP ? '<span class="pill ok">متفوق</span>' : s.pct < PASS ? '<span class="pill bad">علاجي</span>' : s.pct < WEAK ? '<span class="pill warn">متابعة</span>' : ''}</td><td><button class="btn sm light card1" data-n="${esc(r.num)}" title="بطاقة نتيجة لولي الأمر">📤 بطاقة</button> <button class="btn sm light pr1" data-n="${esc(r.num)}" title="طباعة الورقة المصححة">🖨️</button></td></tr>`).join('') || '<tr><td colspan="9">لا توجد نتائج بعد.</td></tr>'}</table></div>`;
  $('#sec').onchange = e => resultsTab(ex, el, e.target.value);
  if (EDIT && ex.results.some(r => r.pending)) {
    const n = ex.results.filter(r => r.pending).length, d = document.createElement('div'); d.className = 'note warn';
    d.innerHTML = db.aiKey ? `🟠 ${n} ورقة بدون اسم. <button class="btn sm gold shine" id="autoN">🤖 اكتب الأسماء تلقائيًا</button> <button class="btn sm light" id="manN">✍️ يدويًا</button>`
      : ROLE === 'owner' ? `🟠 ${n} ورقة بدون اسم. لكتابة الأسماء تلقائيًا من خط الطلاب الصق مفتاح Gemini مرة واحدة:<div class="row" style="margin-top:6px"><input id="kIn" dir="ltr" placeholder="AQ.… أو AIza…" style="flex:1;min-width:220px"><button class="btn sm gold shine" id="kSave">💾 حفظ واكتب الأسماء</button></div>`
      : `🟠 ${n} ورقة بدون اسم. <button class="btn sm gold" id="manN">✍️ كتابة الأسماء</button>`;
    el.prepend(d);
    const go = async () => { const b = d.querySelector('#autoN, #kSave'); b.disabled = true; const msg = await autoNames(ex, t => b.textContent = t); resultsTab(ex, el, sec); if (msg) alert(msg); };
    const a = d.querySelector('#autoN'); if (a) a.onclick = go;
    const mn = d.querySelector('#manN'); if (mn) mn.onclick = () => namesScreen(ex, () => resultsTab(ex, el, sec));
    const ks = d.querySelector('#kSave'); if (ks) ks.onclick = () => { const v = d.querySelector('#kIn').value.trim(); if (!v) return alert('الصق المفتاح أولًا.'); db.aiKey = v; save(); go(); };
  }
  el.querySelectorAll('.esb').forEach(b => b.onclick = () => { const r = ex.results.find(x => String(x.num) === b.dataset.n); if (!r) return; const es = (r.es || []).slice();
    for (let k = 0; k < ex.ess.length; k++) { const v = prompt(`${r.name}\nدرجة السؤال المقالي م${k + 1} (من ${ex.ess[k].max}):`, es[k] ?? ''); if (v === null) return; es[k] = v === '' ? null : Math.max(0, Math.min(ex.ess[k].max, +v || 0)); }
    r.es = es; save(); resultsTab(ex, el, sec); });
  el.querySelectorAll('.tmb').forEach(b => b.onclick = () => { const r = ex.results.find(x => String(x.num) === b.dataset.n); if (r) termsEdit(ex, r, () => resultsTab(ex, el, sec)); });
  el.querySelectorAll('.card1').forEach(b => b.onclick = () => parentCard(ex, ex.results.find(x => x.num === b.dataset.n)));
  el.querySelectorAll('.pr1').forEach(b => b.onclick = () => printGraded(ex, [ex.results.find(x => x.num === b.dataset.n)]));
  el.querySelectorAll('.rnm').forEach(b => b.onclick = () => { const r = ex.results.find(x => String(x.num) === b.dataset.n); if (!r) return; r.pending = true; namesScreen(ex, () => resultsTab(ex, el, sec), r); });
  $('#marks').onclick = () => marksList(ex, rows.map(x => x.r), sec);
  const rm = $('#reM'); if (rm) rm.onclick = async () => { if (!confirm(`إعادة قراءة أسماء ${ex.results.filter(r => r.crop).length} ورقة ومطابقتها مع كشف ${(db.subjects.find(x => x.id === ex.subjectId) || {}).grade || 'المادة'}؟\nالدرجات لا تتغير، الأسماء والشعب فقط.`)) return; rm.disabled = true; const msg = await rematchNames(ex, t => rm.textContent = t); resultsTab(ex, el, sec); alert(msg); };
  $('#prAll').onclick = () => { if (!ex.approved && !confirm('النتائج لم تُعتمد بعد، فستُطبع خانة «اعتماد مشرف المادة» فارغة.\nللاعتماد بالتوقيع: تبويب «الاعتماد والملاحظات».\nطباعة الآن؟')) return; printGraded(ex, rows.map(x => x.r)); };
  const sg = $('#sig'); if (sg) sg.onclick = () => signaturePad(() => resultsTab(ex, el, sec));
  el.querySelectorAll('.ess').forEach(i => i.onchange = () => {
    const r = ex.results.find(x => x.num === i.dataset.n); r.essay = Math.max(0, Math.min(+i.value || 0, ex.essayMax)); save(); resultsTab(ex, el, sec);
  });
}

function chart(el, cfg) { const c = new Chart(el, cfg); charts.push(c); }
Chart && (Chart.defaults.font.family = 'Tajawal, Arial', Chart.defaults.color = '#1d2a22');
const PAL = ['#1d6b34', '#c9a227', '#1f5fa8', '#8e44ad', '#c0392b', '#16a085'];

function statsTab(ex, el, sec = '') {
  charts.forEach(c => c.destroy()); charts = [];
  const rows = secRows(ex, sec), st = stats(ex, rows);
  const bins = Array(10).fill(0); st.list.forEach(s => bins[Math.min(9, Math.floor(s.pct * 10))]++);
  const bySec = ex.sections.map(sc => ({sc, st: stats(ex, secRows(ex, sc))}));
  const ranked = rows.map(r => ({r, s: score(ex, r)})).sort((a, b) => b.s.total - a.s.total);
  const top = ranked.filter(x => x.s.pct >= TOP), weak = ranked.filter(x => x.s.pct < PASS).reverse();
  el.innerHTML = `<div class="row" style="margin-bottom:10px">${secSelect(ex, sec)}</div>
  <div class="kpis"><div class="kpi"><b>${st.n}</b><span>عدد الطلاب</span></div><div class="kpi"><b>${r1(st.avg)}</b><span>المتوسط من ${st.max}</span></div>
  <div class="kpi"><b>${st.hi}</b><span>أعلى درجة</span></div><div class="kpi"><b>${st.lo}</b><span>أقل درجة</span></div><div class="kpi"><b>${Math.round(st.pass * 100)}%</b><span>نسبة النجاح</span></div></div>
  <div class="charts"><div class="card"><h3>توزيع الدرجات (النسبة المئوية)</h3><canvas id="c1"></canvas></div>
  <div class="card"><h3>مقارنة الشعب: المتوسط ونسبة النجاح</h3><canvas id="c2"></canvas></div></div>
  <h3>مقارنة الشعب</h3><div class="tbl"><table><tr><th>الشعبة</th><th>الطلاب</th><th>المتوسط</th><th>أعلى</th><th>أقل</th><th>نسبة النجاح</th></tr>
  ${bySec.map(({sc, st}) => `<tr><td>${esc(sc)}</td><td>${st.n}</td><td>${r1(st.avg)}</td><td>${st.hi}</td><td>${st.lo}</td><td>${Math.round(st.pass * 100)}%</td></tr>`).join('')}</table></div>
  <div class="charts" style="margin-top:12px"><div class="card"><h3>🏆 المتفوقون (${top.length})</h3>${top.map(x => `<div>${esc(x.r.name)} <small>(${esc(x.r.section)})</small> – <b>${x.s.total}</b></div>`).join('') || '—'}</div>
  <div class="card"><h3>🩺 يحتاجون خطة علاجية (${weak.length})</h3>${weak.map(x => `<div>${esc(x.r.name)} <small>(${esc(x.r.section)})</small> – <b>${x.s.total}</b></div>`).join('') || '—'}</div></div>`;
  $('#sec').onchange = e => statsTab(ex, el, e.target.value);
  chart($('#c1'), {type: 'bar', data: {labels: bins.map((_, i) => `${i * 10}-${i * 10 + 9}`).map((l, i) => i === 9 ? '90-100' : l), datasets: [{label: 'عدد الطلاب', data: bins, backgroundColor: bins.map((_, i) => i < 5 ? '#c0392b' : i >= 9 ? '#c9a227' : '#1d6b34')}]}, options: {plugins: {legend: {display: false}}}});
  chart($('#c2'), {type: 'bar', data: {labels: bySec.map(x => x.sc), datasets: [{label: 'المتوسط %', data: bySec.map(x => r1(x.st.avg / (x.st.max || 1) * 100)), backgroundColor: '#1d6b34'}, {label: 'نسبة النجاح %', data: bySec.map(x => Math.round(x.st.pass * 100)), backgroundColor: '#c9a227'}]}, options: {scales: {y: {max: 100, beginAtZero: true}}}});
}

function analysisTab(ex, el, sec = '') {
  charts.forEach(c => c.destroy()); charts = [];
  const qa = qAnalysis(ex, secRows(ex, sec));
  const perSec = ex.sections.map(sc => qAnalysis(ex, secRows(ex, sc)));
  el.innerHTML = `<div class="row" style="margin-bottom:10px">${secSelect(ex, sec)}<small>الأسئلة التي تقل نسبة إجابتها الصحيحة عن 50% باللون الأحمر.</small></div>
  ${(() => { const bad = qa.filter(q => q.D !== null && q.D < .2); return `<div class="kpis"><div class="kpi"><b>${qa.filter(q => q.pct < .3).length}</b><span>أسئلة صعبة (أقل من 30%)</span></div><div class="kpi"><b>${qa.filter(q => q.pct >= .85).length}</b><span>أسئلة سهلة جدًا</span></div><div class="kpi"><b>${qa.filter(q => q.D >= .3).length}</b><span>أسئلة مميِّزة جيدًا</span></div><div class="kpi"><b>${bad.length}</b><span>أسئلة تحتاج مراجعة صياغتها</span></div></div>
  <div class="note"><b>معامل الصعوبة</b> = نسبة من أجاب صحيحًا. <b>معامل التمييز</b> = نسبة الصحيح عند أعلى 27% من الطلاب ناقص نسبته عند أدنى 27%؛ 0.4 فأكثر ممتاز، وأقل من 0.2 يعني أن السؤال لا يفرّق بين المتمكن وغيره${bad.length ? ` (راجع: ${bad.map(q => 'س' + q.q).join('، ')})` : ''}.</div>`; })()}
  ${ex.parts ? (() => { const R = secRows(ex, sec); return `<div class="card"><h3>🧩 أداء الطلاب في كل قسم</h3><div class="tbl"><table><tr><th>القسم</th><th>الأسئلة</th><th>متوسط الدرجة</th><th>النسبة</th>${ex.sections.map(x => `<th>${esc(x)}</th>`).join('')}<th>أصعب سؤال</th></tr>${ex.parts.map((p, pi) => { const avg = L4 => L4.length ? L4.reduce((t, r) => t + partScores(ex, r)[pi].got, 0) / L4.length : 0, mx = p.t === 'essay' ? p.n * p.max : p.n * p.mark, a = avg(R);
    const hq = p.t === 'essay' || WR(p.t) ? null : qa.slice(p.from - 1, p.from - 1 + p.n).sort((x, y) => x.pct - y.pct)[0];
    return `<tr><td>${PT[p.t][0]} <b>${esc(p.title)}</b></td><td>${p.t === 'essay' ? `م${p.from}–م${p.from + p.n - 1}` : WR(p.t) ? `ك${p.from}–ك${p.from + p.n - 1}` : `${p.from}–${p.from + p.n - 1}`}</td><td>${r1(a)} / ${mx}</td><td><div class="row" style="flex-wrap:nowrap"><div class="bar ${a / mx < .5 ? 'low' : ''}"><i style="width:${mx ? a / mx * 100 : 0}%"></i></div>${mx ? Math.round(a / mx * 100) : 0}%</div></td>${ex.sections.map(x => `<td>${mx ? Math.round(avg(secRows(ex, x)) / mx * 100) : 0}%</td>`).join('')}<td>${hq ? `س${hq.q} (${Math.round(hq.pct * 100)}%)` : '—'}</td></tr>`; }).join('')}</table></div></div>`; })() : ''}
  <div class="card"><h3>نسبة الإجابة الصحيحة لكل سؤال حسب الشعبة</h3><canvas id="c3" height="110"></canvas></div>
  <h3>أكثر بديل خاطئ اختاره الطلاب (لاكتشاف المفاهيم الخاطئة)</h3>
  <div class="tbl"><table><tr><th>السؤال</th><th>الإجابة الصحيحة</th><th>نسبة الصحيح</th>${ex.sections.map(s => `<th>${esc(s)}</th>`).join('')}<th>الصعوبة</th><th>التمييز</th><th>أكثر بديل خاطئ</th><th>نسبة اختياره</th><th>للمراجعة</th></tr>
  ${qa.map((q, i) => `<tr><td>${ex.parts && partOfQ(ex, i) ? PT[partOfQ(ex, i).t][0] + ' ' : ''}${q.q}</td><td>${labOf(ex, i, q.key)}</td><td><div class="row" style="flex-wrap:nowrap"><div class="bar ${q.pct < .5 ? 'low' : ''}"><i style="width:${q.pct * 100}%"></i></div>${Math.round(q.pct * 100)}%</div></td>
  ${perSec.map(p => `<td>${Math.round(p[i].pct * 100)}%</td>`).join('')}<td><span class="pill ${diffLabel(q.pct)[1]}">${diffLabel(q.pct)[0]}</span></td><td>${q.D === null ? '—' : r1(q.D * 100) / 100} <span class="pill ${discLabel(q.D)[1]}">${discLabel(q.D)[0]}</span></td><td>${q.wrong >= 0 ? `<b style="color:var(--bad)">${L[q.wrong]}</b>` : '—'}</td><td>${Math.round(q.wrongPct * 100)}%</td><td>${q.flag || ''}</td></tr>`).join('')}</table></div>`;
  $('#sec').onchange = e => analysisTab(ex, el, e.target.value);
  chart($('#c3'), {type: 'bar', data: {labels: qa.map(q => 'س' + q.q), datasets: ex.sections.map((sc, i) => ({label: sc, data: perSec[i].map(q => Math.round(q.pct * 100)), backgroundColor: PAL[i % PAL.length]}))}, options: {scales: {y: {max: 100, beginAtZero: true}}}});
}

/* ---------- ملف الطالب ---------- */
const pctOf = (ex, r) => score(ex, r).pct;
function studentInfo(num) {
  const k = String(num);
  return (db.students || []).find(r => String(r.num) === k) || Object.values(db.rosters).flat().find(r => String(r.num) === k)
    || db.exams.flatMap(e => e.results).find(r => String(r.num) === k && !r.pending);
}
function studentRecords(num) {
  const info = studentInfo(num), nn = info ? normName(info.name) : null;
  return db.exams.map(ex => ({ex, r: ex.results.find(x => String(x.num) === String(num)) || (nn && ex.results.find(x => !x.pending && normName(x.name) === nn))})).filter(x => x.r)
    .sort((a, b) => String(a.ex.date).localeCompare(String(b.ex.date)));
}
function studentPage(num) {
  const recs = studentRecords(num);
  const info = studentInfo(num) || recs[0]?.r;
  if (!info) return home();
  const subj = id => db.subjects.find(x => x.id === id) || {name: '', icon: ''};
  const rows = recs.map(({ex, r}) => {
    const sc = score(ex, r), peers = secRows(ex, r.section).map(x => score(ex, x).total).sort((a, b) => b - a);
    return {ex, r, sc, rank: peers.indexOf(sc.total) + 1, of: peers.length, avg: stats(ex, secRows(ex, r.section)).avg / (sc.max || 1)};
  });
  const avg = rows.length ? rows.reduce((t, x) => t + x.sc.pct, 0) / rows.length : 0;
  const last = rows[rows.length - 1], prev = rows[rows.length - 2];
  const drop = last && prev && prev.sc.pct - last.sc.pct >= .1;
  // أضعف الأسئلة: أكثر بديل خاطئ اختاره الطالب في الأسئلة التي أخطأ فيها كثير منهم
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> › ملف الطالب</div>
  <div class="card prof"><div class="av">${esc((info.name || '؟').trim()[0])}</div><div><h2>${esc(info.name)}</h2><small>${info.grade ? esc(info.grade) + ' · ' : ''}الشعبة ${esc(info.section)}${/^[nhu]/.test(String(info.num)) ? '' : ' · رقم ' + esc(info.num)}</small></div></div>
  ${drop ? `<div class="note bad">⚠️ تراجع مستوى الطالب من ${Math.round(prev.sc.pct * 100)}% إلى ${Math.round(last.sc.pct * 100)}% في آخر اختبار؛ يُنصح بالمتابعة.</div>` : ''}
  <div class="kpis"><div class="kpi"><b>${rows.length}</b><span>اختبارات مصححة</span></div><div class="kpi"><b>${Math.round(avg * 100)}%</b><span>متوسط الأداء</span></div>
  <div class="kpi"><b>${rows.length ? Math.round(Math.max(...rows.map(x => x.sc.pct)) * 100) + '%' : '—'}</b><span>أفضل نتيجة</span></div>
  <div class="kpi"><b>${last ? `${last.rank} / ${last.of}` : '—'}</b><span>ترتيبه في الشعبة (آخر اختبار)</span></div></div>
  ${rows.length ? `<div class="sec-title"><h2>أداؤه عبر المواد</h2></div><div class="subsum">${[...new Set(rows.map(x => x.ex.subjectId))].map(id => { const L = rows.filter(x => x.ex.subjectId === id), p = L.reduce((t, x) => t + x.sc.pct, 0) / L.length, c = L.reduce((t, x) => t + x.avg, 0) / L.length, col = p >= TOP ? '#C9A227' : p >= PASS ? '#1F6B3A' : '#c0392b';
    return `<div class="ssc"><div class="xring" style="--rc:${col}"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" class="bg"/><circle cx="32" cy="32" r="26" class="fg" stroke-dasharray="${p * 163.4} 163.4"/></svg><b style="margin:0">${Math.round(p * 100)}%</b></div><div><b>${esc(subj(id).icon)} ${esc(subj(id).name)}</b><small>${L.length} اختبار · متوسط الشعبة ${Math.round(c * 100)}%</small><small class="${p >= c ? 'up' : 'dn'}">${p >= c ? '▲ أعلى' : '▼ أقل'} من متوسط شعبته بـ ${Math.abs(Math.round((p - c) * 100))}%</small></div></div>`; }).join('')}</div>` : ''}
  ${rows.length ? `<div class="card"><h3>تطور الأداء مقارنة بمتوسط الشعبة</h3><canvas id="c4" height="110"></canvas></div>` : '<p>لا توجد نتائج مصححة لهذا الطالب بعد.</p>'}
  <div class="tbl"><table><tr><th>المادة</th><th>الاختبار</th><th>التاريخ</th><th>الدرجة</th><th>النسبة</th><th>متوسط الشعبة</th><th>الترتيب</th><th>ولي الأمر</th></tr>
  ${rows.map(x => `<tr><td>${esc(subj(x.ex.subjectId).icon)} ${esc(subj(x.ex.subjectId).name)}</td><td><a href="#/e/${x.ex.id}/results">${esc(x.ex.name)}</a></td><td>${esc(x.ex.date)}</td><td><b>${x.sc.total}</b> / ${x.sc.max}</td><td>${Math.round(x.sc.pct * 100)}%</td><td>${Math.round(x.avg * 100)}%</td><td>${x.rank} / ${x.of}</td><td><button class="btn sm light" data-e="${x.ex.id}">📤 بطاقة</button></td></tr>`).join('')}</table></div>`;
  app.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { const ex = db.exams.find(e => e.id === b.dataset.e); parentCard(ex, ex.results.find(r => String(r.num) === String(num))); });
  if (rows.length) chart($('#c4'), {type: 'line', data: {labels: rows.map(x => `${subj(x.ex.subjectId).name} – ${x.ex.name}`),
    datasets: [{label: 'الطالب %', data: rows.map(x => Math.round(x.sc.pct * 100)), borderColor: '#1d6b34', backgroundColor: '#1d6b34', tension: .3, borderWidth: 3},
      {label: 'متوسط الشعبة %', data: rows.map(x => Math.round(x.avg * 100)), borderColor: '#c9a227', backgroundColor: '#c9a227', borderDash: [6, 4], tension: .3}]},
    options: {scales: {y: {min: 0, max: 100}}}});
}

/* ---------- بطاقة نتيجة لولي الأمر (صورة تُرسل واتساب) ---------- */
let LOGO_IMG;
const logoImg = () => LOGO_IMG || (LOGO_IMG = new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'logo.png'; }));
async function parentCard(ex, r) {
  if (!r) return;
  const s = db.subjects.find(x => x.id === ex.subjectId) || {name: ''}, sc = score(ex, r), st = stats(ex, secRows(ex, r.section));
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.direction = 'rtl'; g.textAlign = 'center';
  const F = (w, z) => `${w} ${z}px Tajawal, "Segoe UI", Tahoma, sans-serif`;
  await document.fonts?.ready;
  g.fillStyle = '#f4f7f2'; g.fillRect(0, 0, W, H);
  const grd = g.createLinearGradient(0, 0, W, 0); grd.addColorStop(0, '#1d6b34'); grd.addColorStop(1, '#0b4d1f');
  g.fillStyle = grd; g.fillRect(0, 0, W, 300);
  g.fillStyle = '#c9a227'; g.fillRect(0, 300, W, 8);
  const lg = await logoImg(); if (lg) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(W / 2 - 170, 40, 340, 190, 30); g.fill(); g.drawImage(lg, W / 2 - 150, 50, 300, 160); }
  g.fillStyle = '#fff'; g.font = F(800, 40); g.fillText('مدارس التربية الإسلامية – قسم البنين', W / 2, 280);
  g.fillStyle = '#0b4d1f'; g.font = F(800, 52); g.fillText('بطاقة نتيجة الطالب', W / 2, 400);
  g.fillStyle = '#222'; g.font = F(700, 46); g.fillText(r.name, W / 2, 480);
  g.fillStyle = '#666'; g.font = F(500, 32); g.fillText(`الشعبة ${r.section} · ${s.name} · ${ex.name}`, W / 2, 535);
  // دائرة النسبة
  const cx = W / 2, cy = 790, R = 170, col = sc.pct >= TOP ? '#c9a227' : sc.pct >= PASS ? '#1d6b34' : '#c0392b';
  g.lineWidth = 34; g.strokeStyle = '#e3e9df'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = col; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(.01, sc.pct)); g.stroke();
  g.fillStyle = col; g.font = F(800, 96); g.fillText(Math.round(sc.pct * 100) + '%', cx, cy + 20);
  g.fillStyle = '#444'; g.font = F(700, 38); g.fillText(`${sc.total} من ${sc.max}`, cx, cy + 75);
  const msg = sc.pct >= TOP ? 'أداء متميز، بارك الله فيه 🌟' : sc.pct >= WEAK ? 'أداء جيد، ونتطلع للمزيد' : sc.pct >= PASS ? 'ناجح، ويحتاج مزيدًا من المتابعة' : 'يحتاج خطة علاجية ومتابعة من المنزل';
  g.fillStyle = col; g.font = F(800, 44); g.fillText(msg, W / 2, 1060);
  g.fillStyle = '#555'; g.font = F(500, 32);
  g.fillText(`الاختيار من متعدد ${sc.mcq} · المقالي ${sc.essay} · متوسط الشعبة ${Math.round(st.avg / (st.max || 1) * 100)}%`, W / 2, 1125);
  g.fillStyle = '#0b4d1f'; g.fillRect(0, H - 120, W, 120);
  g.fillStyle = '#fff'; g.font = F(700, 32); g.fillText('أ. أحمد سليمان · منصة التصحيح الإلكتروني للاختبارات', W / 2, H - 50);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
  const file = new File([blob], `نتيجة ${r.name}.png`, {type: 'image/png'});
  const text = `نتيجة الطالب ${r.name} في ${s.name} (${ex.name}): ${sc.total} من ${sc.max} (${Math.round(sc.pct * 100)}%).`;
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card"><h3>📤 بطاقة نتيجة لولي الأمر</h3><img src="${URL.createObjectURL(blob)}" style="width:100%;max-height:60vh;object-fit:contain;border-radius:12px">
  <div class="row" style="margin-top:10px"><button class="btn" id="sh">مشاركة (واتساب وغيره)</button><button class="btn light" id="dl">⬇️ حفظ الصورة</button><button class="btn light" id="cx">إغلاق</button></div></div>`;
  document.body.appendChild(m);
  const dl = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); };
  m.querySelector('#cx').onclick = () => m.remove();
  m.querySelector('#dl').onclick = dl;
  m.querySelector('#sh').onclick = async () => {
    if (navigator.canShare?.({files: [file]})) { try { await navigator.share({files: [file], text}); } catch (e) {} }
    else { dl(); open('https://wa.me/?text=' + encodeURIComponent(text + ' (البطاقة مرفقة كصورة)'), '_blank'); }
  };
}

/* ---------- تقرير الإدارة (طباعة / PDF) ---------- */
function chartImg(cfg, w = 900, h = 380) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ch = new Chart(c, {...cfg, options: {...(cfg.options || {}), animation: false, responsive: false, devicePixelRatio: 2}});
  const url = ch.toBase64Image(); ch.destroy(); return url;
}
function adminReport(ex, s) {
  const st = stats(ex, ex.results), qa = qAnalysis(ex, ex.results);
  const bySec = ex.sections.map(sc => ({sc, st: stats(ex, secRows(ex, sc))}));
  const ranked = ex.results.map(r => ({r, s: score(ex, r)})).sort((a, b) => b.s.total - a.s.total);
  const top = ranked.filter(x => x.s.pct >= TOP), weak = ranked.filter(x => x.s.pct < PASS).reverse();
  const bins = Array(10).fill(0); st.list.forEach(x => bins[Math.min(9, Math.floor(x.pct * 10))]++);
  const img1 = chartImg({type: 'bar', data: {labels: bins.map((_, i) => i === 9 ? '90-100' : `${i * 10}-${i * 10 + 9}`), datasets: [{data: bins, backgroundColor: bins.map((_, i) => i < 5 ? '#c0392b' : i >= 9 ? '#c9a227' : '#1d6b34')}]}, options: {plugins: {legend: {display: false}}}});
  const img2 = chartImg({type: 'bar', data: {labels: qa.map(q => 'س' + q.q), datasets: [{data: qa.map(q => Math.round(q.pct * 100)), backgroundColor: qa.map(q => q.pct < .5 ? '#c0392b' : '#1d6b34')}]}, options: {plugins: {legend: {display: false}}, scales: {y: {min: 0, max: 100}}}}, 1000, 320);
  const hard = qa.slice().sort((a, b) => a.pct - b.pct).slice(0, 5);
  const today = new Date().toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', {year: 'numeric', month: 'long', day: 'numeric'});
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقرير ${esc(s.name)} – ${esc(ex.name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;800&display=swap" rel="stylesheet">
<style>@page{size:A4;margin:12mm}body{font-family:Tajawal,Tahoma,sans-serif;color:#222;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.hd{display:flex;align-items:center;gap:14px;border-bottom:3px solid #c9a227;padding-bottom:8px}.hd img{height:60px}.hd h1{margin:0;color:#0b4d1f;font-size:20px}.hd p{margin:2px 0;color:#555;font-size:13px}
.k{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:12px 0}.k div{background:#eef4ec;border-radius:8px;padding:8px;text-align:center}.k b{display:block;font-size:22px;color:#0b4d1f}.k span{font-size:11px;color:#555}
h2{font-size:15px;color:#0b4d1f;margin:14px 0 6px;border-right:4px solid #1d6b34;padding-right:8px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ccc;padding:4px 6px;text-align:center}th{background:#0b4d1f;color:#fff}
img.ch{width:100%}.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.sig{display:flex;justify-content:space-between;margin-top:26px;font-size:13px}.ft{text-align:center;color:#888;font-size:11px;margin-top:16px}
.pb{page-break-before:always}</style></head><body>
<div class="hd"><img src="${new URL('logo.png', location.href).href}"><div><h1>تقرير نتائج ${esc(s.name)} – ${esc(ex.name)}</h1><p>مدارس التربية الإسلامية – قسم البنين · الفصل الدراسي الأول 2027 · ${today}</p><p>${ex.q} سؤال اختيار من متعدد · المقالي ${ex.essayMax} درجة · الشعب: ${ex.sections.join('، ')}</p></div></div>
<div class="k"><div><b>${st.n}</b><span>عدد الطلاب</span></div><div><b>${r1(st.avg)} / ${st.max}</b><span>المتوسط</span></div><div><b>${Math.round(st.pass * 100)}%</b><span>نسبة النجاح</span></div><div><b>${top.length}</b><span>متفوقون (90% فأكثر)</span></div><div><b>${weak.length}</b><span>يحتاجون خطة علاجية</span></div></div>
<h2>مقارنة الشعب</h2><table><tr><th>الشعبة</th><th>الطلاب</th><th>المتوسط</th><th>أعلى</th><th>أقل</th><th>نسبة النجاح</th></tr>${bySec.map(({sc, st}) => `<tr><td>${esc(sc)}</td><td>${st.n}</td><td>${r1(st.avg)}</td><td>${st.hi}</td><td>${st.lo}</td><td>${Math.round(st.pass * 100)}%</td></tr>`).join('')}</table>
<h2>توزيع الدرجات</h2><img class="ch" src="${img1}">
<h2>نسبة الإجابة الصحيحة لكل سؤال</h2><img class="ch" src="${img2}">
<h2>أصعب الأسئلة</h2><table><tr><th>السؤال</th><th>الإجابة الصحيحة</th><th>نسبة الصحيح</th><th>أكثر بديل خاطئ</th><th>معامل التمييز</th></tr>${hard.map(q => `<tr><td>${q.q}</td><td>${L[q.key]}</td><td>${Math.round(q.pct * 100)}%</td><td>${q.wrong >= 0 ? L[q.wrong] + ` (${Math.round(q.wrongPct * 100)}%)` : '—'}</td><td>${q.D === null ? '—' : (Math.round(q.D * 100) / 100) + ' – ' + discLabel(q.D)[0]}</td></tr>`).join('')}</table>
<div class="two pb"><div><h2>🏆 المتفوقون</h2><table><tr><th>الاسم</th><th>الشعبة</th><th>الدرجة</th></tr>${top.map(x => `<tr><td>${esc(x.r.name)}</td><td>${esc(x.r.section)}</td><td>${x.s.total}</td></tr>`).join('') || '<tr><td colspan="3">—</td></tr>'}</table></div>
<div><h2>🩺 الخطة العلاجية</h2><table><tr><th>الاسم</th><th>الشعبة</th><th>الدرجة</th></tr>${weak.map(x => `<tr><td>${esc(x.r.name)}</td><td>${esc(x.r.section)}</td><td>${x.s.total}</td></tr>`).join('') || '<tr><td colspan="3">—</td></tr>'}</table></div></div>
<div class="sig"><span>معلم المادة: أ. أحمد سليمان</span><span>رئيس القسم: ....................</span><span>مدير المدرسة: ....................</span></div>
<div class="ft">صدر من منصة التصحيح الإلكتروني للاختبارات</div>
<script>onload=()=>setTimeout(()=>print(),700)<\/script></body></html>`;
  const w = window.open('', '_blank'); if (!w) return alert('اسمح للمتصفح بفتح النوافذ المنبثقة لعرض التقرير.');
  w.document.write(html); w.document.close();
}

/* ---------- جدول الاختبارات والعدّ التنازلي ---------- */
let schedTimer;
const SUBJ_STYLE = [['أحياء', '🧬', 'bio'], ['كيمياء', '🧪', 'chem'], ['فيزياء', '⚛️', 'phy'], ['علوم', '🔬', 'sci']];
function schedHTML() {
  const list = (db.schedule || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (!list.length) return `<div class="s2empty"><div class="soonb">قريبًا</div><p>سيُعلن الجدول هنا فور اعتماده</p></div>`;
  const now = Date.now(), at = x => new Date(`${x.date}T${x.time || '08:00'}`).getTime();
  const days = []; list.forEach(x => { const d = days.find(g => g.date === x.date); d ? d.items.push(x) : days.push({date: x.date, time: x.time, items: [x]}); });
  const next = days.find(d => at(d) + 3 * 36e5 > now);
  const D = d => new Date(d.date + 'T12:00');
  const wd = d => D(d).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', {weekday: 'long'}), mo = d => D(d).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', {month: 'long'});
  const chip = x => { const [m, ...g] = x.name.split(' – '), st = SUBJ_STYLE.find(s => m.includes(s[0])) || ['', '📘', 'oth'];
    return `<div class="chip ${st[2]}"><i>${st[1]}</i><div><b>${esc(m.replace(/^\S*\p{Extended_Pictographic}\S*\s*/u, ''))}</b>${g.length ? `<small>${esc(g.join(' – '))}</small>` : ''}</div></div>`; };
  return `${next ? `<div class="cd2 cd" data-t="${at(next)}"><div class="cdl"><small>⏳ الاختبار القادم · ${wd(next)} ${D(next).getDate()} ${mo(next)}</small><b>${next.items.map(x => esc(x.name.split(' – ')[0])).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}</b></div><div class="cdn"></div></div>` : '<div class="soonb">انتهت الاختبارات، بالتوفيق للجميع 🎉</div>'}
  <div class="days">${days.map((d, i) => { const past = at(d) + 3 * 36e5 < now, nx = d === next;
    return `<div class="day ${past ? 'past' : ''} ${nx ? 'nx' : ''}" style="animation-delay:${i * .08}s"><div class="dh"><small>${wd(d)}</small><b>${D(d).getDate()}</b><small>${mo(d)}</small>${past ? '<em>✔ انتهى</em>' : nx ? '<em>القادم</em>' : ''}</div>
    <div class="dl">${d.items.map(chip).join('')}</div><div class="dt">🕢 ${esc(d.time || '')}</div></div>`; }).join('')}</div>`;
}
function tickCountdown() {
  clearInterval(schedTimer);
  const el = document.querySelector('.cd'); if (!el) return;
  const t = +el.dataset.t, out = el.querySelector('.cdn');
  const f = () => {
    if (!document.body.contains(el)) return clearInterval(schedTimer);
    let d = Math.max(0, t - Date.now()); const D = Math.floor(d / 864e5); d -= D * 864e5; const H = Math.floor(d / 36e5); d -= H * 36e5; const M = Math.floor(d / 6e4); const S = Math.floor((d - M * 6e4) / 1e3);
    out.innerHTML = [[D, 'يوم'], [H, 'ساعة'], [M, 'دقيقة'], [S, 'ثانية']].map(([v, l]) => `<span><b>${v}</b><i>${l}</i></span>`).join('');
  };
  f(); schedTimer = setInterval(f, 1000);
}
function schedEditor() {
  const rows = (db.schedule || []).map(x => ({...x}));
  const m = document.createElement('div'); m.className = 'modal';
  const draw = () => m.querySelector('#sl').innerHTML = rows.map((x, i) => `<div class="srowE"><input data-i="${i}" data-k="name" value="${esc(x.name)}" list="subjL" placeholder="المادة"><input data-i="${i}" data-k="date" type="date" value="${esc(x.date)}"><input data-i="${i}" data-k="time" type="time" value="${esc(x.time)}"><button class="btn sm light" data-del="${i}">✕</button></div>`).join('') || '<p class="mut">لا توجد مواعيد بعد.</p>';
  m.innerHTML = `<div class="card"><h3>📅 جدول الاختبارات النهائية</h3><datalist id="subjL">${db.subjects.map(s => `<option value="${esc(s.icon + ' ' + s.name)}">`).join('')}</datalist>
  <div id="sl"></div><button class="btn sm light" id="add" style="margin-top:8px">＋ إضافة موعد</button>
  <div class="row" style="margin-top:12px"><button class="btn" id="ok">💾 حفظ ونشر</button><button class="btn light" id="cx">إلغاء</button></div></div>`;
  document.body.appendChild(m); draw();
  m.querySelector('#sl').oninput = e => { const t = e.target; if (t.dataset.k) rows[+t.dataset.i][t.dataset.k] = t.value; };
  m.querySelector('#sl').onclick = e => { const d = e.target.dataset.del; if (d !== undefined) { rows.splice(+d, 1); draw(); } };
  m.querySelector('#add').onclick = () => { rows.push({name: '', date: '', time: '08:00'}); draw(); };
  m.querySelector('#cx').onclick = () => m.remove();
  m.querySelector('#ok').onclick = () => { db.schedule = rows.filter(x => x.name.trim() && x.date); save(); m.remove(); home(); };
}

/* ---------- تصدير Excel ---------- */
function exportXL(ex, s) {
  const wb = XLSX.utils.book_new();
  const add = (name, aoa) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!views'] = [{RTL: true}]; ws['!cols'] = aoa[0].map((h, i) => ({wch: /الاسم/.test(h) ? 32 : i === 0 ? 5 : 14})); XLSX.utils.book_append_sheet(wb, ws, name.replace(/[\\/?*[\]:]/g, '-').slice(0, 31)); };
  (ex.sections.length ? ex.sections : ['']).forEach(sc => {
    const rows = ordered(ex, sc);
    add(sc ? 'فصل ' + sc : 'الطلاب', [['م', 'رقم الطالب', 'الاسم الرباعي', 'الفصل', 'الاختيار من متعدد', 'المقالي', 'المجموع', 'النسبة %', 'ملاحظة'],
      ...rows.map(({st, r}, i) => { if (!r) return [i + 1, /^[nh]/.test(st.num) ? '' : st.num, st.name, st.section, '', '', 'غائب', '', 'لم تُصحح له ورقة'];
        const s = score(ex, r); return [i + 1, /^[nhu]/.test(String(r.num)) ? '' : r.num, r.name, r.section, s.mcq, s.essay, s.total, Math.round(s.pct * 100), s.flags ? s.flags + ' سؤال للمراجعة' : '']; })]);
  });
  if (ex.parts) add('درجات الأقسام', [['الاسم', 'الشعبة', ...ex.parts.map(p => `${p.title} (${p.t === 'essay' ? p.n * p.max : r1x(p.n * p.mark)})`), ...(ex.ess || []).map((e, k) => `م${k + 1} (${e.max})`), ...(ex.tms || []).map((e, k) => `ك${k + 1}: ما كتبه`), 'المجموع'],
    ...ex.results.map(r => [r.name, r.section, ...partScores(ex, r).map(x => x.got), ...(ex.ess || []).map((e, k) => r.es && r.es[k] != null ? r.es[k] : ''), ...(ex.tms || []).map((e, k) => ((r.tw || [])[k] || '') + (r.tm && r.tm[k] === 1 ? ' ✔' : r.tm && r.tm[k] === 0 ? ' ✗' : ' ؟')), score(ex, r).total])]);
  add('الإحصائيات', [['الشعبة', 'عدد الطلاب', 'المتوسط', 'أعلى درجة', 'أقل درجة', 'نسبة النجاح %', 'الدرجة الكاملة'],
    ...[...ex.sections, ''].map(sc => { const st = stats(ex, secRows(ex, sc)); return [sc || 'الكل', st.n, r1(st.avg), st.hi, st.lo, Math.round(st.pass * 100), st.max]; })]);
  const qa = qAnalysis(ex, ex.results), perSec = ex.sections.map(sc => qAnalysis(ex, secRows(ex, sc)));
  add('تحليل الأسئلة', [['السؤال', 'الإجابة الصحيحة', 'نسبة الصحيح %', ...ex.sections.map(x => 'شعبة ' + x + ' %'), 'معامل الصعوبة', 'مستوى الصعوبة', 'معامل التمييز', 'جودة التمييز', 'أكثر بديل خاطئ', 'نسبة اختياره %'],
    ...qa.map((q, i) => [q.q, L[q.key], Math.round(q.pct * 100), ...perSec.map(p => Math.round(p[i].pct * 100)), r1(q.pct * 100) / 100, diffLabel(q.pct)[0], q.D === null ? '' : Math.round(q.D * 100) / 100, discLabel(q.D)[0], q.wrong >= 0 ? L[q.wrong] : '', Math.round(q.wrongPct * 100)])]);
  wb.Workbook = {Views: [{RTL: true}]};
  XLSX.writeFile(wb, `${s.name} - ${ex.name}.xlsx`);
}


/* ======================= الدفعة الثانية ======================= */
const ME = () => ROLE === 'owner' ? 'أ. أحمد سليمان' : ROLE === 'sup' ? (PROFILE.person || PROFILE.name || 'مشرف') : 'الإدارة';
const normName = s => String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
const fmtAt = t => new Date(t).toLocaleString('ar-SA-u-ca-gregory-nu-latn', {weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'});

/* سجل التعديلات: يُستدعى قبل كل حفظ ويقارن كل اختبار بآخر نسخة محفوظة */
function logEdits() {
  if (!db || typeof synced === 'undefined') return;
  const at = Date.now(), by = ME();
  db.exams.forEach(ex => {
    const prev = synced['exams/' + ex.id], L = ex.log ? ex.log.slice() : [];
    const push = (t, k, f) => { const z = L[L.length - 1]; if (k && z && z.k === k && z.by === by && at - z.at < 18e4) { z.t = t(z.f); z.at = at; return; } L.push({at, by, t: t(f), ...(k ? {k, f} : {})}); };
    if (!prev) { if (!L.length) push(() => 'إنشاء الاختبار'); }
    else {
      const o = JSON.parse(prev), J = JSON.stringify;
      if (J(o.key) !== J(ex.key)) push(() => 'تعديل نموذج الإجابة', 'key');
      if (!o.approved && ex.approved) push(() => 'اعتماد النتائج'); else if (o.approved && !ex.approved) push(() => 'إلغاء الاعتماد');
      const oR = o.results || [], om = new Map(oR.map(r => [String(r.num), r])), nm = new Set(ex.results.map(r => String(r.num)));
      const removed = oR.filter(r => !nm.has(String(r.num))), fresh = [];
      ex.results.filter(r => !om.has(String(r.num))).forEach(r => { const i = removed.findIndex(x => J(x.ans) === J(r.ans)); if (i < 0) return fresh.push(r); const x = removed.splice(i, 1)[0]; if (x.name !== r.name) push(() => `تعديل اسم: «${x.name}» ← «${r.name}»`); });
      if (fresh.length) push(() => fresh.length > 2 ? `تصحيح ${fresh.length} ورقة` : fresh.map(r => 'تصحيح ورقة ' + r.name).join('، '));
      removed.forEach(r => push(() => 'حذف ورقة ' + r.name));
      ex.results.forEach(r => { const x = om.get(String(r.num)); if (!x) return;
        if (x.name !== r.name) push(f => `تعديل اسم: «${f}» ← «${r.name}»`, 'nm' + r.num, x.name);
        if ((+x.essay || 0) !== (+r.essay || 0)) push(f => `درجة المقالي لـ ${r.name}: ${f} ← ${+r.essay || 0}`, 'es' + r.num, +x.essay || 0);
        if (J(x.ans) !== J(r.ans)) { const d = r.ans.reduce((n, a, i) => n + (a !== x.ans[i]), 0); push(() => `تعديل ${d} إجابة لـ ${r.name}`, 'an' + r.num); }
        if (x.section !== r.section) push(() => `نقل ${r.name} إلى شعبة ${r.section}`); });
    }
    if (L.length > 300) L.splice(0, L.length - 300);
    if (L.length && J2(L) !== J2(ex.log)) ex.log = L;
  });
}
const J2 = x => JSON.stringify(x || []);
function logTab(ex, el) {
  const L = (ex.log || []).slice().reverse();
  el.innerHTML = `<div class="card"><h3>🕓 سجل التعديلات</h3><p class="mut" style="margin-top:-4px">كل تصحيح أو تعديل على الأسماء والدرجات والنموذج والاعتماد يُسجَّل تلقائيًا باسم من قام به ووقته.</p>
  ${L.length ? `<div class="logl">${L.map(x => `<div class="logi"><span class="lgt">${esc(fmtAt(x.at))}</span><b>${esc(x.by)}</b><span>${esc(x.t)}</span></div>`).join('')}</div>` : '<p class="mut">لا توجد تعديلات مسجلة بعد. السجل يبدأ من الآن.</p>'}</div>`;
}

/* النسخة الاحتياطية */
function backupTool() {
  const m = document.createElement('div'); m.className = 'modal'; const own = ROLE === 'owner', last = localStorage.getItem('lastBackup');
  m.innerHTML = `<div class="card"><h3>💾 النسخة الاحتياطية</h3><p class="mut">احفظ نسخة من كل الاختبارات والنتائج على جهازك (يُنصح بعد كل يوم تصحيح).${last ? `<br>آخر نسخة من هذا الجهاز: <b>${esc(fmtAt(+last))}</b>` : ''}</p>
  <div class="sacts" style="grid-template-columns:1fr 1fr"><button class="sact" id="bkJ" style="--ac:#1F6B3A"><i>💾</i><b>نسخة كاملة</b><small>ملف واحد للاسترجاع عند الحاجة</small></button>
  <button class="sact" id="bkX" style="--ac:#8D5524"><i>📗</i><b>Excel لكل النتائج</b><small>كل المواد والاختبارات في ملف</small></button>
  ${own ? '<label class="sact" style="--ac:#c0392b"><i>♻️</i><b>استرجاع من نسخة</b><small>يستبدل البيانات الحالية</small><input type="file" id="bkR" accept=".json" hidden></label>' : ''}</div>
  <div class="row" style="margin-top:10px"><button class="btn light" id="cx">إغلاق</button></div></div>`;
  document.body.appendChild(m); m.querySelector('#cx').onclick = () => m.remove();
  const stamp = new Date().toISOString().slice(0, 10), dl = (blob, n) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  m.querySelector('#bkJ').onclick = () => {
    const data = {subjects: db.subjects, rosters: db.rosters, exams: db.exams, students: db.students || [], schedule: db.schedule || [], signature: db.signature || ''};
    dl(new Blob([JSON.stringify({app: 'grading-platform', v: 1, at: Date.now(), by: ME(), data})], {type: 'application/json'}), `نسخة احتياطية منصة التصحيح ${stamp}.json`);
    localStorage.setItem('lastBackup', Date.now());
  };
  m.querySelector('#bkX').onclick = () => {
    const rows = [['المادة', 'الاختبار', 'التاريخ', 'الشعبة', 'الطالب', 'الاختيار من متعدد', 'المقالي', 'المجموع', 'من', 'النسبة %', 'الاعتماد']];
    db.exams.forEach(ex => { const s = db.subjects.find(x => x.id === ex.subjectId) || {name: ''};
      ex.results.forEach(r => { const c = score(ex, r); rows.push([s.name, ex.name, ex.date, r.section, r.name, c.mcq, c.essay, c.total, c.max, Math.round(c.pct * 100), ex.approved ? 'معتمد' : '']); }); });
    const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(rows); ws['!views'] = [{RTL: true}]; ws['!cols'] = rows[0].map(h => ({wch: h === 'الطالب' ? 32 : 13}));
    XLSX.utils.book_append_sheet(wb, ws, 'كل النتائج'); wb.Workbook = {Views: [{RTL: true}]}; XLSX.writeFile(wb, `كل النتائج ${stamp}.xlsx`);
  };
  const r = m.querySelector('#bkR'); if (r) r.onchange = async e => {
    let B; try { B = JSON.parse(await e.target.files[0].text()); } catch (_) { return alert('الملف غير صالح.'); }
    if (!B || B.app !== 'grading-platform' || !B.data) return alert('هذا ليس ملف نسخة احتياطية من المنصة.');
    const d = B.data, n = (d.exams || []).reduce((t, x) => t + x.results.length, 0);
    if (!confirm(`نسخة بتاريخ ${fmtAt(B.at)} (${B.by}):\n${(d.subjects || []).length} مادة · ${(d.exams || []).length} اختبار · ${n} ورقة مصححة · ${(d.students || []).length} طالب.\n\n⚠️ سيتم استبدال كل البيانات الحالية بهذه النسخة. متابعة؟`)) return;
    Object.assign(db, {subjects: d.subjects || [], rosters: d.rosters || {}, exams: d.exams || [], students: d.students || [], schedule: d.schedule || [], signature: d.signature || ''});
    db.exams.forEach(x => (x.log = x.log || []).push({at: Date.now(), by: ME(), t: 'استرجاع من نسخة احتياطية'}));
    save(); m.remove(); route(); alert('✔ تم الاسترجاع.');
  };
}

/* لوحة المتابعة: إنجاز كل قسم ومشرف + مقارنة الفصول */
function dashPage() {
  const deps = viewDepts(), S = id => db.subjects.find(x => x.id === id);
  const rows = db.exams.map(e => { const s = S(e.subjectId); if (!s || !deps.includes(s.dept || 'oth')) return null;
    const exp = rosterOf(e).length, n = e.results.length, st = stats(e, e.results), lg = (e.log || [])[e.log ? e.log.length - 1 : 0];
    return {e, s, exp, n, st, pend: e.results.filter(r => r.pending).length, last: lg ? lg : null}; }).filter(Boolean);
  const K = rs => rs.filter(r => r.exp), done = rs => K(rs).reduce((t, r) => t + Math.min(r.n, r.exp), 0), need = rs => K(rs).reduce((t, r) => t + r.exp, 0), tn = rows.reduce((t, r) => t + r.n, 0), te = need(rows), ap = rows.filter(r => r.e.approved).length;
  const bar = (a, b, c) => `<div class="pbar" style="--c:${c || '#1F6B3A'}"><i style="width:${b ? Math.min(100, Math.round(a / b * 100)) : 0}%"></i></div>`;
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  // مقارنة الفصول: لكل صف، الشعب × المواد
  const groups = {}; rows.forEach(r => { const g = r.s.grade || r.s.stage || 'صف غير محدد'; (groups[g] = groups[g] || []).push(r); });
  const heat = p => p == null ? '' : `background:hsl(${Math.round(p * 120)},62%,${92 - p * 12}%)`;
  const cmp = Object.entries(groups).map(([g, rs]) => { const subs = [...new Set(rs.map(r => r.s.id))].map(S), secs = [...new Set(rs.flatMap(r => r.e.results.map(x => x.section)))].sort();
    if (!secs.length) return '';
    const cell = (sid, sec) => { const L = rs.filter(r => r.s.id === sid).flatMap(r => r.e.results.filter(x => x.section === sec && !x.pending).map(x => score(r.e, x).pct)); return L.length ? L.reduce((a, b) => a + b, 0) / L.length : null; };
    const all = sec => { const L = rs.flatMap(r => r.e.results.filter(x => x.section === sec && !x.pending).map(x => score(r.e, x).pct)); return L.length ? L.reduce((a, b) => a + b, 0) / L.length : null; };
    const best = secs.slice().sort((a, b) => (all(b) || 0) - (all(a) || 0))[0];
    return `<div class="card"><h3>${esc(g)}</h3><div class="tbl"><table class="cmp"><tr><th>الشعبة</th>${subs.map(s => `<th>${esc(s.icon || '')} ${esc(s.name)}</th>`).join('')}<th>المتوسط العام</th></tr>
    ${secs.map(sec => `<tr><td><b>${esc(sec)}</b>${sec === best && secs.length > 1 ? ' 🏆' : ''}</td>${subs.map(s => { const p = cell(s.id, sec); return `<td style="${heat(p)}">${p == null ? '—' : Math.round(p * 100) + '%'}</td>`; }).join('')}<td style="${heat(all(sec))}"><b>${all(sec) == null ? '—' : Math.round(all(sec) * 100) + '%'}</b></td></tr>`).join('')}</table></div></div>`; }).join('');
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> › لوحة المتابعة</div>
  <section class="shero reveal" style="--dc:#0f5a2c"><span class="sic">📈</span><div class="stx"><h2>لوحة المتابعة</h2><small>${CUR_DEPT === 'all' ? 'كل الأقسام' : deptName(CUR_DEPT)} · نسبة إنجاز التصحيح والاعتماد</small></div>
  <div class="dst"><div><b>${pct(done(rows), te)}</b><small>إنجاز التصحيح</small></div><div><b>${tn}</b><small>ورقة مصححة</small></div><div><b>${ap}/${rows.length}</b><small>اختبار معتمد</small></div></div></section>
  <div class="dgrid">${deps.map(dp => { const rs = rows.filter(r => (r.s.dept || 'oth') === dp); if (!rs.length) return ''; const D = DEPTS.find(d => d.id === dp), n = rs.reduce((t, r) => t + r.n, 0), dn = done(rs), e = need(rs), a = rs.filter(r => r.e.approved).length, pd = rs.reduce((t, r) => t + r.pend, 0);
    const lastAt = Math.max(0, ...rs.map(r => r.last ? r.last.at : 0));
    return `<div class="dcard" style="--dc:${DCOL[dp]}"><div class="dch"><span>${D.icon}</span><div><b>${D.name}</b><small>${esc(supOfDept(dp) || 'بدون مشرف')}</small></div><em>${pct(dn, e)}</em></div>
    <label>التصحيح <small>${e ? `${dn} من ${e} طالب` : `${n} ورقة (اربط المواد بسجل الطلاب لحساب النسبة)`}</small></label>${bar(dn, e, DCOL[dp])}<label>الاعتماد <small>${a} من ${rs.length} اختبار</small></label>${bar(a, rs.length, '#C9A227')}
    <div class="dcf">${pd ? `<span class="pill warn">🟠 ${pd} اسم ناقص</span>` : ''}${lastAt ? `<span class="mut">آخر نشاط: ${esc(fmtAt(lastAt))}</span>` : ''}</div></div>`; }).join('')}</div>
  <div class="sec-title"><h2>تفاصيل الاختبارات</h2></div>
  <div class="tbl"><table><tr><th>المادة</th><th>الاختبار</th><th>التصحيح</th><th>أسماء ناقصة</th><th>النجاح</th><th>الاعتماد</th><th>آخر تعديل</th></tr>
  ${rows.map(r => `<tr><td>${esc(r.s.icon || '')} ${esc(r.s.name)}</td><td><a href="#/e/${r.e.id}/log">${esc(r.e.name)}</a></td><td style="min-width:140px">${r.n} / ${r.exp || '؟'} ${r.exp ? bar(r.n, r.exp) : ''}</td><td>${r.pend ? `<span class="pill warn">${r.pend}</span>` : '✔'}</td>
  <td>${r.st.n ? `<span class="pill ${r.st.pass < .6 ? 'bad' : 'ok'}">${Math.round(r.st.pass * 100)}%</span>` : '—'}</td><td>${r.e.approved ? `<span class="pill ok">✔ ${esc(r.e.approved.name || '')}</span>` : '<span class="pill warn">بانتظار</span>'}</td>
  <td>${r.last ? `<small>${esc(r.last.by)}<br>${esc(fmtAt(r.last.at))}</small>` : '—'}</td></tr>`).join('')}</table></div>
  ${cmp ? `<div class="sec-title"><h2>🏫 مقارنة الفصول</h2></div><p class="mut" style="margin-top:-6px">متوسط نسبة الطلاب في كل مادة لكل شعبة (الأخضر أعلى، الأحمر أقل).</p>${cmp}` : ''}`;
}

/* إعادة مطابقة أسماء كل الأوراق مع كشف الصف (من صور الأسماء المحفوظة، بدون رفع الملف مرة أخرى) */
async function rematchNames(ex, onProg) {
  const roster = subjRoster(ex.subjectId), items = ex.results.filter(r => r.crop).map(r => ({r, crop: r.crop}));
  if (!roster.length) return 'لا يوجد كشف طلاب لهذه المادة. اربط المادة بصفها من «✏️ القسم والصف».';
  if (!items.length) return 'لا توجد صور أسماء محفوظة لهذه الأوراق.';
  try { await aiReadNames(items, roster, (i, n) => onProg && onProg(`🤖 جاري المطابقة ${Math.min(i + 8, n)} من ${n}…`)); }
  catch (e) { return aiErrMsg(e) || 'تعذّرت المطابقة.'; }
  const taken = new Set(); let ok = 0, left = 0, k = 0;
  items.slice().sort((a, b) => ((b.ai || {}).conf || 0) - ((a.ai || {}).conf || 0)).forEach(({r, ai}) => {
    const st = ai && ai.conf >= 50 ? roster[ai.idx] : null;
    if (st && !taken.has(String(st.num))) { taken.add(String(st.num)); Object.assign(r, {num: st.num, name: st.name, section: st.section, ai: ai.conf}); delete r.pending; delete r.aiRead; ok++; }
    else { Object.assign(r, {num: 'u' + uid(), name: 'ورقة بدون اسم ' + (++k), pending: true, aiRead: ai ? ai.read : ''}); delete r.ai; left++; }
  });
  ex.snMap = {}; ex.results.forEach(r => { if (r.sn && !r.pending) ex.snMap[r.sn] = {num: r.num, name: r.name, section: r.section}; });
  const secs = [...new Set(ex.results.filter(r => !r.pending).map(r => r.section))].sort((a, b) => a.localeCompare(b, 'ar'));
  if (secs.length) { ex.sections = secs; ex.results.filter(r => r.pending).forEach(r => r.section = secs[0]); }
  save();
  return `✔ تمت مطابقة ${ok} ورقة مع كشف الطلاب.${left ? ` ${left} ورقة لم تتضح، اختر اسمها من زر ✏️.` : ''}`;
}

/* الملفات المرفوعة سابقًا: تُحفظ على هذا الجهاز لإعادة التصحيح بدون رفعها مرة أخرى */
const fdb = () => new Promise((ok, no) => { const q = indexedDB.open('gp-files', 1); q.onupgradeneeded = () => q.result.createObjectStore('f', {keyPath: 'id'}); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
async function fstore(mode, fn) { const d = await fdb(); return new Promise((ok, no) => { const t = d.transaction('f', mode), s = t.objectStore('f'), r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }); }
async function saveUploads(exId, files) {
  try { for (const f of files) await fstore('readwrite', s => s.put({id: exId + '|' + f.name + '|' + f.size, exId, name: f.name, size: f.size, type: f.type, at: Date.now(), blob: f})); } catch (e) { console.warn(e); }
}
async function listUploads(exId) { try { return ((await fstore('readonly', s => s.getAll())) || []).filter(x => x.exId === exId).sort((a, b) => b.at - a.at); } catch (_) { return []; } }
async function delUpload(id) { try { await fstore('readwrite', s => s.delete(id)); } catch (_) {} }
