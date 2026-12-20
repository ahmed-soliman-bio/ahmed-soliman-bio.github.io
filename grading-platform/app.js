/* منصة التصحيح الإلكتروني – نسخة العرض (المرحلة الأولى)
   كل البيانات تُحفظ في متصفح الجهاز (localStorage). */
const KEY = 'grading-platform-v1';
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

let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!db || !db.subjects) { db = seed(); save(); }
db.exams.forEach(e => e.name = e.name.replace(' (مثال)', ''));
function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
$('#reset').onclick = e => { e.preventDefault(); if (confirm('ستُحذف كل البيانات المحفوظة في هذا الجهاز وتعود البيانات التجريبية. متابعة؟')) { db = seed(); save(); location.hash = '#/'; route(); } };

/* ---------- الحساب ---------- */
function score(ex, r) {
  let c = 0, flags = 0;
  r.ans.forEach((a, i) => { if (a === ex.key[i]) c++; if (a === -2) flags++; });
  const mcq = c * ex.mark, essay = Number(r.essay) || 0, max = ex.q * ex.mark + (Number(ex.essayMax) || 0);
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
  return ex.key.map((k, qi) => {
    const counts = Array(ex.opts).fill(0); let c = 0, flag = 0, blank = 0;
    rows.forEach(r => { const a = r.ans[qi]; if (a === k) c++; if (a >= 0) counts[a]++; else if (a === -2) flag++; else blank++; });
    let wrong = -1, wc = 0;
    counts.forEach((n, o) => { if (o !== k && n > wc) { wc = n; wrong = o; } });
    return {q: qi + 1, key: k, pct: rows.length ? c / rows.length : 0, wrong, wrongPct: rows.length ? wc / rows.length : 0, flag};
  });
}
const secRows = (ex, sec) => ex.results.filter(r => !sec || r.section === sec);

/* ---------- التوجيه ---------- */
window.addEventListener('hashchange', route);
function route() {
  charts.forEach(c => c.destroy()); charts = [];
  const [, page, id, tab] = location.hash.split('/');
  if (page === 's') return subjectPage(id);
  if (page === 'e') return examPage(id, tab || 'grade');
  home();
}

function home() {
  const VALUES = [['💎','الإحسان','إتقان المنسوب لعمله وإجادته لكل كبيرة وصغيرة داخل البيئة المدرسية وخارجها، والإحسان جزء من عقيدة المسلم.'],['🌟','القدوة','أن يكون المنسوب المثل الأعلى الذي يُقتدى به في تصرفاته وأفعاله، حيث يطابق قوله عمله وتصرفه؛ لأن المتعلم يتعلم بالقدوة أكثر من تعلمه من النص والمحاضرة.'],['😊','البهجة','هي شعور يكون بابتسامة أو ضحكة وتنتقل إلى من حولنا، فتعاملنا مع أحباب الله يحتم علينا إضافة البهجة إلى بيئة المدارس.'],['⚡','الإيجابية','الحافز الذي يدفعنا للنجاح وتحقيق الأهداف رغمًا عن التحديات، والإيمان أن قادم الأيام أجمل، ويكون ذلك من خلال ما نقوم به اليوم دون تذمر أو استثقال أو جفاف.'],['🔥','الشغف','هو الحافز والداعم لنا لهذه الرسالة النبيلة، فلا نيأس حتى نصل إلى غايتنا لنكون المدرسة الأنموذج في الشرق الأوسط.']];
  app.innerHTML = `<div class="home"><div class="mainc"><section class="hero reveal"><img class="glow" src="logo.png?v=5" alt="شعار المدرسة"><h2>مرحبًا بك في منصة التصحيح الإلكتروني</h2>
  <p>صوّر ورقة الطالب، والمنصة تصحح وتحلل وتستخرج النتائج في ثوانٍ</p><span class="motto">شعارنا: لنتقن فن الحياة</span></section>
  <div class="sec-title"><h2>المواد الدراسية</h2></div>
  <div class="grid">${db.subjects.map((s, i) => {
    const n = db.exams.filter(e => e.subjectId === s.id).length;
    return `<a class="card subj reveal" style="animation-delay:${.1 + i * .1}s" href="#/s/${s.id}"><span class="ic">${esc(s.icon)}</span><b>${esc(s.name)}</b><small>${n} اختبار</small></a>`;
  }).join('')}<div class="card subj add reveal" style="animation-delay:${.1 + db.subjects.length * .1}s" id="addSubj"><span class="ic">➕</span><b>إضافة مادة</b></div></div>
  <div class="note reveal" style="margin-top:18px;animation-delay:.5s">طريقة العمل: اختر المادة ← أنشئ اختبارًا وأدخل نموذج الإجابة ← صوّر أوراق التظليل ← تظهر الدرجات والإحصائيات ويمكن تصديرها Excel.</div>
  <div class="sec-title"><h2>رؤيتنا ورسالتنا</h2></div>
  <section class="vm"><div class="vmc reveal"><i>◎</i><h3>الرؤية</h3><p>أن نكون المؤسسة التعليمية الأنموذج في الشرق الأوسط من حيث تميز الخريجين من الناحية الشخصية والأخلاقية.</p></div>
  <div class="vmc reveal" style="animation-delay:.15s"><i>✦</i><h3>الرسالة</h3><p>تمكين المتعلمين من اكتساب المعارف والمهارات اللازمة ليصبحوا مواطنين مفكرين ومتعلمين مدى الحياة، مساهمين في بناء هذا العالم المتغير، مع التزامهم بالقيم الإسلامية وتمكنهم من لغتهم العربية.</p></div></section>
  <div class="sec-title"><h2>قيم المدارس</h2></div>
  <div class="values">${VALUES.map((v, i) => `<div class="val reveal" style="animation-delay:${i * .08}s"><span>${v[0]}</span><b>${v[1]}</b><small>${v[2]}</small></div>`).join('')}</div>
  <blockquote class="quote reveal">«المعيار الحقيقي لنجاح المعلم ليس الدرجة التي يحصل عليها طلابه، إنما هو تأثرهم بشخصيته، واقتداؤهم بفضائله»<cite>الدكتور محمد الرشيد – رحمه الله –</cite></blockquote></div>
  <aside class="side"><div class="sched reveal"><div class="sh"><span>📅</span><div><b>جدول الاختبارات النهائية</b><small>الفصل الدراسي الأول 2027</small></div></div>
  ${db.subjects.slice(0, 4).map(s => `<div class="srow"><span>${esc(s.icon)} ${esc(s.name)}</span><i class="sk"></i></div>`).join('')}
  <div class="soonb">قريبًا</div><p>سيُعلن الجدول هنا فور اعتماده</p></div></aside></div>`;
  $('#addSubj').onclick = () => {
    const name = prompt('اسم المادة الجديدة:'); if (!name) return;
    const id = uid(); db.subjects.push({id, name: name.trim(), icon: '📘'}); db.rosters[id] = []; save(); home();
  };
}

function subjectPage(id) {
  const s = db.subjects.find(x => x.id === id); if (!s) return home();
  const exams = db.exams.filter(e => e.subjectId === id);
  const roster = db.rosters[id] || [];
  const secs = [...new Set(roster.map(r => r.section))];
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> › ${esc(s.name)}</div>
  <h2>${esc(s.icon)} ${esc(s.name)}</h2>
  <div class="row" style="margin-bottom:12px"><button class="btn" id="newEx">＋ اختبار جديد</button>
  <label class="btn light" style="margin:0">📥 رفع كشف الطلاب (Excel)<input type="file" id="rosterF" accept=".xlsx,.xls,.csv" hidden></label>
  ${s.id.length > 4 ? `<button class="btn light" id="delSubj">حذف المادة</button>` : ''}</div>
  <div class="card list">${exams.length ? exams.map(e => {
    const st = stats(e, e.results);
    return `<div class="item"><div><b>${esc(e.name)}</b><br><small>${e.q} سؤالًا · ${e.sections.join('، ')} · ${st.n} ورقة مصححة</small></div><a class="btn sm" href="#/e/${e.id}">فتح</a></div>`;
  }).join('') : '<p>لا توجد اختبارات بعد.</p>'}</div>
  <h3>كشف الطلاب</h3><p><small>${roster.length} طالبًا في ${secs.length} شعب (${secs.join('، ') || '—'}). الكشف: عمود رقم الطالب، الاسم الرباعي، الشعبة.</small></p>`;
  $('#newEx').onclick = () => newExam(s, secs);
  $('#rosterF').onchange = e => readRoster(e.target.files[0], s.id);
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
  <label>الشعب المشمولة</label><input id="sc" value="${esc(secs.join('، ') || '3/1، 3/2')}">
  <label>نموذج الإجابة (اختياري هنا: اكتب الحروف مثل 1-أ 2-ج … أو اتركه فارغًا وتختار الإجابات بالضغط في الخطوة التالية)</label><textarea id="k" placeholder="1-أ 2-ج 3-ب 4-د"></textarea>
  
  <div class="row"><button class="btn" id="ok">حفظ الاختبار</button><button class="btn light" id="cx">إلغاء</button></div></div>`;
  document.body.appendChild(m);
  m.querySelector('#cx').onclick = () => m.remove();
  m.querySelector('#ok').onclick = () => {
    const v = id => m.querySelector('#' + id).value;
    const q = +v('q'), opts = +v('o'), empty = !v('k').trim(), key = empty ? Array(q).fill(0) : parseKey(v('k'), q, opts);
    if (!key) return alert(`نموذج الإجابة يجب أن يحوي ${q} إجابة من الحروف المسموحة (${L.slice(0, opts).join(' ')}).`);
    const ex = {id: uid(), subjectId: s.id, name: v('n') || 'اختبار', q, opts, mark: +v('mk') || 1, essayMax: +v('es') || 0, sections: v('sc').split(/[،,]/).map(x => x.trim()).filter(Boolean), key, results: [], date: new Date().toISOString().slice(0, 10)};
    db.exams.push(ex); save(); m.remove(); location.hash = `#/e/${ex.id}`; if (empty) setTimeout(() => keyEditor(ex, () => route()), 300);
  };
}

/* ---------- صفحة الاختبار ---------- */
function examPage(id, tab) {
  const ex = db.exams.find(e => e.id === id); if (!ex) return home();
  const s = db.subjects.find(x => x.id === ex.subjectId);
  const T = {grade: '📷 التصحيح', results: '📋 النتائج', stats: '📊 الإحصائيات', analysis: '🔍 تحليل الأسئلة'};
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> › <a href="#/s/${s.id}">${esc(s.name)}</a> › ${esc(ex.name)}</div>
  <div class="row" style="justify-content:space-between"><h2>${esc(ex.name)}</h2><button class="btn gold" id="xl">⬇️ تصدير Excel</button></div>
  <p><small>${ex.q} سؤالًا × ${ex.opts} بدائل · درجة السؤال ${ex.mark} · المقالي ${ex.essayMax} · الشعب: ${ex.sections.join('، ')}</small></p>
  <div class="tabs">${Object.entries(T).map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" onclick="location.hash='#/e/${ex.id}/${k}'">${t}</button>`).join('')}</div><div id="tab"></div>`;
  $('#xl').onclick = () => exportXL(ex, s);
  ({grade: gradeTab, results: resultsTab, stats: statsTab, analysis: analysisTab})[tab](ex, $('#tab'));
}

function demoAnswers(ex) {
  return ex.key.map(k => { const r = Math.random(); return r < 0.03 ? -2 : r < 0.75 ? k : Math.floor(Math.random() * ex.opts); });
}
function pickStudent(ex) {
  const roster = (db.rosters[ex.subjectId] || []).filter(r => !ex.sections.length || ex.sections.includes(r.section));
  const done = new Set(ex.results.filter(r => !r.demo).map(r => r.num));
  return roster.find(r => !done.has(r.num)) || roster[Math.floor(Math.random() * roster.length)] || {num: '—', name: 'طالب (مثال)', section: ex.sections[0] || '—'};
}
function bubblesHTML(ex, ans) {
  return `<div class="bubbles">${ans.map((a, i) => a === -2 ? `<div class="bub f">${i + 1}: مراجعة</div>` : `<div class="bub ${a === ex.key[i] ? 'c' : 'w'}">${i + 1}: ${a >= 0 ? L[a] : '—'}</div>`).join('')}</div>`;
}
function upsert(ex, rec) {
  const i = ex.results.findIndex(r => r.num === rec.num);
  if (i >= 0) ex.results[i] = rec; else ex.results.push(rec);
  save();
}

function keyEditor(ex, done) {
  const k = ex.key.slice();
  const m = document.createElement('div'); m.className = 'modal';
  const draw = () => m.querySelector('#kg').innerHTML = k.map((a, i) => `<div class="krow"><span>${i + 1}</span>${L.slice(0, ex.opts).map((l, o) => `<button class="kb ${a === o ? 'on' : ''}" data-q="${i}" data-o="${o}">${l}</button>`).join('')}</div>`).join('');
  m.innerHTML = `<div class="card"><h3>✏️ نموذج الإجابة – اضغط الإجابة الصحيحة لكل سؤال</h3>
  <label>أو الصق الإجابات مرة واحدة (مثل: 1-أ 2-ج 3-ب … أو أجبد…)</label><div class="row" style="flex-wrap:nowrap"><input id="kt" placeholder="أجبدأ..."><button class="btn sm" id="ka">تطبيق</button></div>
  <div id="kg" class="kgrid"></div>
  <div class="row" style="margin-top:12px"><button class="btn" id="ok">💾 حفظ النموذج</button><button class="btn light" id="cx">إلغاء</button></div></div>`;
  document.body.appendChild(m); draw();
  m.querySelector('#kg').onclick = e => { const t = e.target.closest('.kb'); if (!t) return; k[+t.dataset.q] = +t.dataset.o; draw(); };
  m.querySelector('#ka').onclick = () => { const p = parseKey(m.querySelector('#kt').value, ex.q, ex.opts); if (!p) return alert(`اكتب ${ex.q} إجابة من الحروف (${L.slice(0, ex.opts).join(' ')}).`); p.forEach((x, i) => k[i] = x); draw(); };
  m.querySelector('#cx').onclick = () => m.remove();
  m.querySelector('#ok').onclick = () => { ex.key = k; save(); m.remove(); done && done(); };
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

function gradeTab(ex, el) {
  el.innerHTML = `<div class="step"><div class="sn">1</div><div class="sb"><h3>نموذج الإجابة</h3>
  <p class="mut">أدخله مرة واحدة قبل التصحيح، والمنصة تصحح كل الأوراق على أساسه.</p>
  <div class="keyview">${ex.key.map((a, i) => `<span><small>${i + 1}</small>${L[a]}</span>`).join('')}</div>
  <div class="row" style="margin-top:10px"><button class="btn light" id="editKey">✏️ إدخال / تعديل بالكتابة</button>
  <label class="btn light" style="margin:0">📷 تصوير ورقة النموذج المظللة<input type="file" id="keyCam" accept="image/*" hidden></label></div></div></div>
  <div class="step"><div class="sn">2</div><div class="sb"><h3>تصحيح أوراق الطلاب</h3>
  <div class="choices"><button class="choice" id="cam"><span>📷</span><b>صوّر ورقة</b><small>تفتح الكاميرا على الجوال أو الآيباد أو الماك، والدرجة تظهر فورًا</small></button>
  <label class="choice"><span>🗂️</span><b>تصحيح دفعة واحدة</b><small>اختر صور كل الأوراق مرة واحدة، فتُصحَّح تباعًا</small><input type="file" id="batch" accept="image/*" multiple hidden></label></div>
  <p class="mut" style="font-size:13px">السؤال المظلل بأكثر من خيار أو غير الواضح يُعلَّم «مراجعة» ولا يُخمَّن. قراءة التظليل الفعلية تعمل مع ورقة التظليل الموحّدة (المرحلة الثانية)، والدرجة الظاهرة الآن للعرض.</p></div></div>
  <div id="out"></div>`;
  $('#editKey').onclick = () => keyEditor(ex, () => gradeTab(ex, el));
  $('#keyCam').onchange = () => alert('تم استلام الصورة. قراءة نموذج الإجابة من الورقة المظللة تُفعَّل مع ورقة التظليل الموحّدة في المرحلة الثانية، واستخدم الآن الإدخال بالكتابة.');
  $('#cam').onclick = () => openCamera(src => {
    const st = pickStudent(ex), ans = demoAnswers(ex);
    const rec = {num: st.num, name: st.name, section: st.section, ans, essay: 0, demo: true};
    const sc = score(ex, rec);
    $('#out').innerHTML = `<div class="card"><div class="scan"><img src="${src}"><div class="badge">${sc.mcq} / ${ex.q * ex.mark}</div></div>
    <h3>${esc(st.name)} <small>(${esc(st.num)} · ${esc(st.section)})</small></h3>
    <p>صحيح ${sc.correct} من ${ex.q}${sc.flags ? ` · <span class="pill warn">${sc.flags} سؤال للمراجعة</span>` : ''}</p>${bubblesHTML(ex, ans)}
    <label>درجة المقالي (من ${ex.essayMax})</label><input id="ess" type="number" min="0" max="${ex.essayMax}" step="0.5" value="0" style="max-width:140px">
    <div class="row" style="margin-top:10px"><button class="btn" id="sv">✔ حفظ والانتقال للورقة التالية</button></div></div>`;
    $('#out').scrollIntoView({behavior: 'smooth'});
    $('#sv').onclick = () => { rec.essay = Math.min(+$('#ess').value || 0, ex.essayMax); upsert(ex, rec); $('#out').innerHTML = `<div class="note">تم حفظ درجة ${esc(st.name)}.</div>`; $('#cam').click(); };
  });
  $('#batch').onchange = e => {
    const files = [...e.target.files]; if (!files.length) return;
    const recs = files.map(() => { const st = pickStudent(ex); const rec = {num: st.num, name: st.name, section: st.section, ans: demoAnswers(ex), essay: 0, demo: true}; upsert(ex, rec); return rec; });
    $('#out').innerHTML = `<div class="card"><h3>تم تصحيح ${files.length} ورقة <span class="pill warn">توضيحي</span></h3><div class="tbl"><table><tr><th>#</th><th>رقم الطالب</th><th>الاسم</th><th>الشعبة</th><th>الاختيار من متعدد</th><th>ملاحظة</th></tr>
    ${recs.map((r, i) => { const sc = score(ex, r); return `<tr><td>${i + 1}</td><td>${esc(r.num)}</td><td>${esc(r.name)}</td><td>${esc(r.section)}</td><td>${sc.mcq} / ${ex.q * ex.mark}</td><td>${sc.flags ? `<span class="pill warn">${sc.flags} للمراجعة</span>` : '<span class="pill ok">سليم</span>'}</td></tr>`; }).join('')}</table></div>
    <p><a href="#/e/${ex.id}/results">عرض كل النتائج ←</a></p></div>`;
  };
}

function secSelect(ex, cur) {
  return `<select id="sec" style="max-width:200px"><option value="">كل الشعب</option>${ex.sections.map(s => `<option ${s === cur ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
}

function resultsTab(ex, el, sec = '') {
  const rows = secRows(ex, sec).map(r => ({r, s: score(ex, r)})).sort((a, b) => b.s.total - a.s.total);
  el.innerHTML = `<div class="row" style="margin-bottom:10px">${secSelect(ex, sec)}<small>${rows.length} طالبًا · درجة المقالي قابلة للتعديل مباشرة</small></div>
  <div class="tbl"><table><tr><th>رقم الطالب</th><th>الاسم الرباعي</th><th>الشعبة</th><th>اختيار من متعدد</th><th>المقالي</th><th>المجموع</th><th>النسبة</th><th>الحالة</th></tr>
  ${rows.map(({r, s}) => `<tr><td>${esc(r.num)}</td><td>${esc(r.name)}</td><td>${esc(r.section)}</td><td>${s.mcq}${s.flags ? ` <span class="pill warn" title="أسئلة تحتاج مراجعة">${s.flags}؟</span>` : ''}</td>
  <td><input class="ess" type="number" min="0" max="${ex.essayMax}" step="0.5" value="${s.essay}" data-n="${esc(r.num)}"></td><td><b>${s.total}</b> / ${s.max}</td><td>${Math.round(s.pct * 100)}%</td>
  <td>${s.pct >= TOP ? '<span class="pill ok">متفوق</span>' : s.pct < PASS ? '<span class="pill bad">علاجي</span>' : s.pct < WEAK ? '<span class="pill warn">متابعة</span>' : ''}</td></tr>`).join('') || '<tr><td colspan="8">لا توجد نتائج بعد.</td></tr>'}</table></div>`;
  $('#sec').onchange = e => resultsTab(ex, el, e.target.value);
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
  <div class="card"><h3>نسبة الإجابة الصحيحة لكل سؤال حسب الشعبة</h3><canvas id="c3" height="110"></canvas></div>
  <h3>أكثر بديل خاطئ اختاره الطلاب (لاكتشاف المفاهيم الخاطئة)</h3>
  <div class="tbl"><table><tr><th>السؤال</th><th>الإجابة الصحيحة</th><th>نسبة الصحيح</th>${ex.sections.map(s => `<th>${esc(s)}</th>`).join('')}<th>أكثر بديل خاطئ</th><th>نسبة اختياره</th><th>للمراجعة</th></tr>
  ${qa.map((q, i) => `<tr><td>${q.q}</td><td>${L[q.key]}</td><td><div class="row" style="flex-wrap:nowrap"><div class="bar ${q.pct < .5 ? 'low' : ''}"><i style="width:${q.pct * 100}%"></i></div>${Math.round(q.pct * 100)}%</div></td>
  ${perSec.map(p => `<td>${Math.round(p[i].pct * 100)}%</td>`).join('')}<td>${q.wrong >= 0 ? `<b style="color:var(--bad)">${L[q.wrong]}</b>` : '—'}</td><td>${Math.round(q.wrongPct * 100)}%</td><td>${q.flag || ''}</td></tr>`).join('')}</table></div>`;
  $('#sec').onchange = e => analysisTab(ex, el, e.target.value);
  chart($('#c3'), {type: 'bar', data: {labels: qa.map(q => 'س' + q.q), datasets: ex.sections.map((sc, i) => ({label: sc, data: perSec[i].map(q => Math.round(q.pct * 100)), backgroundColor: PAL[i % PAL.length]}))}, options: {scales: {y: {max: 100, beginAtZero: true}}}});
}

/* ---------- تصدير Excel ---------- */
function exportXL(ex, s) {
  const wb = XLSX.utils.book_new();
  const add = (name, aoa) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!views'] = [{RTL: true}]; ws['!cols'] = aoa[0].map((_, i) => ({wch: i === 1 ? 30 : 14})); XLSX.utils.book_append_sheet(wb, ws, name.replace(/[\\/?*[\]:]/g, '-').slice(0, 31)); };
  ex.sections.forEach(sc => {
    const rows = secRows(ex, sc).map(r => ({r, s: score(ex, r)})).sort((a, b) => b.s.total - a.s.total);
    add('شعبة ' + sc, [['رقم الطالب', 'الاسم الرباعي', 'الشعبة', 'الاختيار من متعدد', 'المقالي', 'المجموع', 'النسبة %', 'أسئلة للمراجعة'],
      ...rows.map(({r, s}) => [r.num, r.name, r.section, s.mcq, s.essay, s.total, Math.round(s.pct * 100), s.flags])]);
  });
  add('الإحصائيات', [['الشعبة', 'عدد الطلاب', 'المتوسط', 'أعلى درجة', 'أقل درجة', 'نسبة النجاح %', 'الدرجة الكاملة'],
    ...[...ex.sections, ''].map(sc => { const st = stats(ex, secRows(ex, sc)); return [sc || 'الكل', st.n, r1(st.avg), st.hi, st.lo, Math.round(st.pass * 100), st.max]; })]);
  const qa = qAnalysis(ex, ex.results), perSec = ex.sections.map(sc => qAnalysis(ex, secRows(ex, sc)));
  add('تحليل الأسئلة', [['السؤال', 'الإجابة الصحيحة', 'نسبة الصحيح %', ...ex.sections.map(x => 'شعبة ' + x + ' %'), 'أكثر بديل خاطئ', 'نسبة اختياره %'],
    ...qa.map((q, i) => [q.q, L[q.key], Math.round(q.pct * 100), ...perSec.map(p => Math.round(p[i].pct * 100)), q.wrong >= 0 ? L[q.wrong] : '', Math.round(q.wrongPct * 100)])]);
  wb.Workbook = {Views: [{RTL: true}]};
  XLSX.writeFile(wb, `${s.name} - ${ex.name}.xlsx`);
}

route();
