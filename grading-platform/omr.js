/* قراءة ورقة التظليل داخل المتصفح (بدون ذكاء اصطناعي)
   كل المقاسات بالملليمتر على ورقة A4 (210×297). */
(function (G) {
  const MK = 8;                       // ضلع المربع الأسود
  const MARK = [[14, 14], [196, 14], [14, 283], [196, 283]]; // مراكز المربعات: أعلى يسار، أعلى يمين، أسفل يسار، أسفل يمين
  const BUB = 4.6;                    // قطر الدائرة
  // نصف ورقة A4 بالعرض (210×148.5) بدون رقم الطالب: نسختان في كل ورقة تُقصّان من المنتصف
  const HALF = {W: 210, H: 148.5, MK: 7, MARK: [[11, 11], [199, 11], [11, 137.5], [199, 137.5]]};
  const FULL = {W: 210, H: 297, MK, MARK};
  const geo = ex => ex && ex.half ? HALF : FULL;
  // أقصى عدد أسئلة يتسع له نصف الورقة
  const halfCap = opts => Math.floor(182 / (9 + opts * 6.6)) * 16;

  /* ترقيم الأوراق: شريط 18 مربعًا صغيرًا على الحافة اليسرى بين المربعين الأسودين
     10 بتات لرقم الورقة + 6 بتات لرمز الاختبار + بت تحقق لكل منهما */
  const NB = 18, CELL = 2.6;
  const strip = G => ({x: G.MARK[0][0], y0: G === HALF ? 23 : 32, pitch: 5.4});
  const examHash = ex => { let h = 7; for (const c of String(ex.id || '')) h = (h * 31 + c.charCodeAt(0)) % 9973; return h % 64; };
  const par = (v, n) => { let p = 0; for (let i = 0; i < n; i++) p ^= (v >> i) & 1; return p; };
  function snBits(sn, eh) {
    const b = []; for (let i = 0; i < 10; i++) b.push((sn >> i) & 1); for (let i = 0; i < 6; i++) b.push((eh >> i) & 1);
    b.push(par(sn, 10)); b.push(1 ^ par(eh, 6)); return b;
  }
  function stripHTML(G, sn, eh, mm) {
    if (!sn) return '';
    const S = strip(G); return snBits(sn, eh).map((v, i) => v ? `<i class="sb" style="left:${mm(S.x - CELL / 2)};top:${mm(S.y0 + i * S.pitch - CELL / 2)}"></i>` : '').join('');
  }

  function layoutHalf(ex) {
    const q = ex.q, opts = ex.opts, maxCols = Math.floor(182 / (9 + opts * 6.6));
    const cols = Math.min(maxCols, Math.max(Math.ceil(q / 16), Math.ceil(q / 10)));
    const perCol = Math.ceil(q / cols), pitch = perCol <= 11 ? 7.6 : 5.9;
    const left = 14, right = 196, colW = (right - left) / cols;
    const qs = [];
    for (let i = 0; i < q; i++) {
      const c = Math.floor(i / perCol), r = i % perCol, colRight = right - c * colW - (colW - (9 + opts * 6.6)) / 2;
      const y = 47 + r * pitch, row = [];
      for (let o = 0; o < opts; o++) row.push({x: colRight - 11 - o * 6.6, y});
      qs.push({n: i + 1, labelX: colRight - 4, y, opts: row});
    }
    return {id: [], qs, digits: 0, colW};
  }

  function layout(ex) {
    if (ex.half) return layoutHalf(ex);
    const q = ex.q, opts = ex.opts, digits = ex.idDigits || 6;
    // رقم الطالب: أعمدة من اليسار، كل عمود أرقام 0-9 من أعلى لأسفل
    const id = [];
    for (let d = 0; d < digits; d++) {
      const col = [];
      for (let n = 0; n < 10; n++) col.push({x: 24 + d * 7, y: 50 + n * 5.6});
      id.push(col);
    }
    // الأسئلة: أعمدة من اليمين لليسار، 25 سؤالًا في كل عمود، البدائل أ ب ج… من اليمين لليسار
    // الاختبار الشامل: بدائل كل سؤال حسب نوعه (صح وخطأ = خياران)، وصفوف درجات المقالي في الأسفل
    const qo = i => ex.qo ? ex.qo[i] || opts : opts, E = ex.ess || [], T = (ex.tms || []).slice(0, 10);
    // مربعات «اكتب المصطلح» فوق صفوف المقالي، والأسئلة تأخذ المساحة الباقية
    const tTop = T.length ? (E.length ? 249 : 286) - Math.ceil(T.length / 2) * 10.5 - 6 : 0;
    const perCol = T.length ? Math.min(25, Math.floor((tTop - 124) / 6.2) + 1) : E.length ? 20 : 25, cols = Math.max(1, Math.ceil(q / perCol));
    const left = 16, right = 194, colW = (right - left) / Math.max(cols, 4);
    const qs = [];
    for (let i = 0; i < q; i++) {
      const c = Math.floor(i / perCol), r = i % perCol;
      const colRight = right - c * colW;
      const y = 120 + r * 6.2;
      const row = [];
      for (let o = 0; o < qo(i); o++) row.push({x: colRight - 11 - o * 6.6, y});
      qs.push({n: i + 1, labelX: colRight - 4, y, opts: row, tf: ex.qo && qo(i) === 2});
    }
    E.slice(0, 6).forEach((e, k) => {
      const colRight = 194 - (k % 2) * 89, y = 257 + Math.floor(k / 2) * 7.5;
      qs.push({n: 'م' + (k + 1), labelX: colRight - 4, y, es: e.vals, opts: e.vals.map((v, o) => ({x: colRight - 13 - o * 6.6, y}))});
    });
    const terms = T.map((t, k) => { const x1 = 194 - (k % 2) * 89, y0 = tTop + 6 + Math.floor(k / 2) * 10.5; return {n: 'ك' + (k + 1), x0: x1 - 87, x1, y0, y1: y0 + 9, R: [x1 - 87, y0, x1 - 8, y0 + 9]}; });
    return {id, qs, digits, colW, essY: E.length ? 249 : 0, terms, tTop, perCol};
  }
  // أقصى عدد لأسئلة التظليل في الاختبار الشامل حسب عدد المصطلحات والمقالي
  function partsCap(nTerms, nEss) { const lo = layout({q: 1, opts: 4, tms: Array(Math.min(10, nTerms)).fill(0), ess: Array(nEss).fill({vals: []})}); return lo.perCol * 5; }

  /* ---------- ورقة التظليل للطباعة ---------- */
  // opt = {from, count, names: [..]} للأوراق المرقّمة
  function sheetHTML(ex, subjectName, logo, opt) {
    if (ex.half) return sheetHalfHTML(ex, subjectName, logo, opt);
    const L = ['أ', 'ب', 'ج', 'د', 'هـ'];
    const lo = layout(ex), mm = v => v.toFixed(2) + 'mm', eh = examHash(ex);
    const bub = (p, cls = '') => `<i class="b ${cls}" style="left:${mm(p.x - BUB / 2)};top:${mm(p.y - BUB / 2)}"></i>`;
    const copy = (sn, nm) => { let h = stripHTML(FULL, sn, eh, mm);
    if (sn) h += `<div class="snb"><small>رقم الورقة</small><b>${sn}</b></div>`;
    MARK.forEach(([x, y]) => h += `<i class="mk" style="left:${mm(x - MK / 2)};top:${mm(y - MK / 2)}"></i>`);
    h += `<div class="hd"><img src="${logo}"><div><b>مدارس التربية الإسلامية – ورقة إجابة</b><span>${esc(subjectName)} · ${esc(ex.name)}</span></div></div>`;
    h += `<div class="nm"><div>اسم الطالب الرباعي: ${nm ? `<b class="pn">${esc(nm[0])}</b>` : ''}</div><div>الشعبة: ${nm ? `<b class="pn">${esc(nm[1] || '')}</b>` : ''}</div><div class="hint">ظلّل الدائرة بالكامل بقلم رصاص غامق · لا تكتب بجوار المربعات السوداء</div></div>`;
    h += `<div class="lbl" style="left:${mm(20)};top:${mm(34.5)};width:${mm(lo.digits * 7 + 2)}">رقم الطالب</div>`;
    lo.id.forEach((col, d) => {
      h += `<div class="box" style="left:${mm(col[0].x - 3)};top:${mm(40)}"></div>`;
      col.forEach((p, n) => h += bub(p, 'd') + `<span class="dn" style="left:${mm(p.x - BUB / 2)};top:${mm(p.y - BUB / 2)}">${n}</span>`);
    });
    const heads = new Set();
    const TF = ['ص', 'خ'], inner = (p, t) => `<span class="dn" style="left:${mm(p.x - BUB / 2)};top:${mm(p.y - BUB / 2)}">${t}</span>`;
    lo.qs.forEach(q => {
      const key = q.labelX.toFixed(1);
      if (!q.es && !heads.has(key)) { heads.add(key); [0, 1, 2, 3].slice(0, Math.max(...lo.qs.filter(x => !x.es && x.labelX.toFixed(1) === key).map(x => x.opts.length))).forEach(o => h += `<span class="oh" style="left:${mm(q.opts[0].x - o * 6.6 - 3)};top:${mm(113)}">${L[o]}</span>`); }
      h += `<span class="qn" style="left:${mm(q.labelX - (q.es ? 6 : 4))};top:${mm(q.y - 2.2)}">${q.n}</span>`;
      q.opts.forEach((p, o) => h += bub(p) + (q.tf ? inner(p, TF[o]) : q.es ? inner(p, q.es[o]) : ''));
    });
    if (lo.terms.length) { h += `<div class="esh" style="top:${mm(lo.tTop)}">اكتب المصطلح العلمي داخل المربع بخط واضح · <b>يُصحَّح بالذكاء الاصطناعي</b></div>`;
      lo.terms.forEach(t => h += `<div class="tb" style="left:${mm(t.x0)};top:${mm(t.y0)};width:${mm(t.x1 - t.x0)};height:${mm(t.y1 - t.y0)}"><span>${t.n}</span></div>`); }
    if (lo.essY) h += `<div class="esh" style="top:${mm(lo.essY)}">درجات الأسئلة المقالية · <b>يظللها المعلم</b> بعد تصحيح الإجابة المكتوبة</div>`;
    if (ex.legend) h += `<div class="leg">${esc(ex.legend)}</div>`;
    return `<div class="pg">${h}<div class="ft">منصة التصحيح الإلكتروني للاختبارات · <span dir="ltr">by Ahmed Soliman</span></div></div>`; };
    const pages = opt && opt.count ? Array.from({length: opt.count}, (_, i) => copy(opt.from + i, opt.names && opt.names[i])).join('') : copy(0);
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>ورقة إجابة – ${esc(ex.name)}</title>
<style>@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Tajawal,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{position:relative;width:210mm;height:297mm;overflow:hidden;page-break-after:always}
.sb{position:absolute;width:${CELL}mm;height:${CELL}mm;background:#000}
.snb{position:absolute;left:21mm;top:22mm;border:.4mm solid #0b4d1f;border-radius:2mm;padding:.5mm 2.5mm;text-align:center;line-height:1.1}.snb small{display:block;font-size:2.4mm;color:#555}.snb b{font-size:5mm;color:#0b4d1f}
.pn{font-size:4.2mm;color:#000}
.mk{position:absolute;width:${MK}mm;height:${MK}mm;background:#000}
.b{position:absolute;width:${BUB}mm;height:${BUB}mm;border:.35mm solid #333;border-radius:50%}
.dn{position:absolute;width:${BUB}mm;height:${BUB}mm;font-size:2.6mm;line-height:${BUB}mm;text-align:center;color:#999;font-style:normal}
.qn{position:absolute;width:6mm;text-align:left;font-size:3.2mm;font-weight:700}
.oh{position:absolute;width:6mm;text-align:center;font-size:3.2mm;font-weight:700;color:#0b4d1f}
.hd{position:absolute;left:24mm;right:24mm;top:9mm;display:flex;align-items:center;gap:4mm;justify-content:center}
.hd img{height:14mm}.hd b{display:block;font-size:5mm;color:#0b4d1f}.hd span{font-size:3.8mm}
.nm{position:absolute;right:16mm;top:38mm;width:118mm;height:70mm;border:.4mm solid #0b4d1f;border-radius:3mm;padding:3mm 4mm;font-size:4mm}
.nm div{height:14mm;border-bottom:.3mm dashed #999;margin-bottom:4mm}.nm .hint{border:0;font-size:3mm;color:#555;height:auto;margin-top:10mm}
.lbl{position:absolute;text-align:center;font-size:3.4mm;font-weight:700;color:#0b4d1f}
.box{position:absolute;width:6mm;height:6mm;border:.3mm solid #999}
.esh{position:absolute;left:16mm;right:16mm;text-align:center;font-size:3.2mm;color:#0b4d1f;border-top:.4mm solid #0b4d1f;padding-top:1mm}
.tb{position:absolute;border:.35mm solid #0b4d1f;border-radius:1.5mm}.tb span{position:absolute;right:0;top:0;bottom:0;width:8mm;background:#eef6f0;border-left:.3mm solid #0b4d1f;font-size:3.4mm;font-weight:700;color:#0b4d1f;display:flex;align-items:center;justify-content:center}
.leg{position:absolute;right:20mm;width:110mm;top:95mm;font-size:2.9mm;line-height:1.5;color:#0b4d1f;background:#eef6f0;border-radius:1.5mm;padding:1mm 2mm}
.ft{position:absolute;bottom:6mm;left:0;right:0;text-align:center;font-size:2.8mm;color:#777}
</style></head><body>${pages}
<script>onload=()=>setTimeout(()=>print(),400)<\/script></body></html>`;
  }
  function sheetHalfHTML(ex, subjectName, logo, opt) {
    const L = ['أ', 'ب', 'ج', 'د', 'هـ'], G = HALF;
    const lo = layoutHalf(ex), mm = v => v.toFixed(2) + 'mm', eh = examHash(ex);
    const bub = p => `<i class="b" style="left:${mm(p.x - BUB / 2)};top:${mm(p.y - BUB / 2)}"></i>`;
    const copy = (sn, nm) => { let h = stripHTML(G, sn, eh, mm);
    G.MARK.forEach(([x, y]) => h += `<i class="mk" style="left:${mm(x - G.MK / 2)};top:${mm(y - G.MK / 2)}"></i>`);
    h += `<div class="hd"><img src="${logo}"><div><b>مدارس التربية الإسلامية – ورقة إجابة</b><span>${esc(subjectName)} · ${esc(ex.name)}</span></div></div>`;
    h += `<div class="nm"><div class="n1">اسم الطالب الرباعي: ${nm ? `<b class="pn">${esc(nm[0])}</b>` : ''}</div><div class="n2">الشعبة: ${nm ? `<b class="pn">${esc(nm[1] || '')}</b>` : ''}</div>${sn ? `<div class="snb"><small>رقم الورقة</small><b>${sn}</b></div>` : ''}</div>`;
    h += `<div class="hint">ظلّل الدائرة بالكامل بقلم رصاص غامق · لا تكتب بجوار المربعات السوداء</div>`;
    const heads = new Set();
    lo.qs.forEach(q => {
      const key = q.labelX.toFixed(1);
      if (!heads.has(key)) { heads.add(key); q.opts.forEach((p, o) => h += `<span class="oh" style="left:${mm(p.x - 3)};top:${mm(lo.qs[0].y - 7.5)}">${L[o]}</span>`); }
      h += `<span class="qn" style="left:${mm(q.labelX - 4)};top:${mm(q.y - 2.2)}">${q.n}</span>`;
      q.opts.forEach(p => h += bub(p));
    });
    return `<div class="half">${h}<div class="ft">منصة التصحيح الإلكتروني للاختبارات · <span dir="ltr">by Ahmed Soliman</span></div></div>`; };
    const N = opt && opt.count ? opt.count : 0, cp = i => N ? copy(opt.from + i, opt.names && opt.names[i]) : copy(0);
    // الشكل الثالث: الإجابات في النصف العلوي، والنصف السفلي لمعلومات الطالب ورسالة تشجيعية
    const info = `<div class="half info"><div class="ib"><b>بيانات الطالب</b><div class="ln2"><span>الشعبة: </span><span>التاريخ: </span></div>
<div class="ln2"><span>الدرجة: ........ من ${ex.q * (ex.mark || 1)}</span><span>توقيع المعلم: </span></div><div class="ln">ملاحظات المعلم: </div></div>
<div class="msg">«اللهم لا سهل إلا ما جعلته سهلًا، وأنت تجعل الحزن إذا شئت سهلًا»<br><small>ثق بنفسك، اقرأ السؤال بهدوء، وابدأ بما تعرفه.. بالتوفيق يا بطل 🌟</small></div></div>`;
    let pages = '';
    if (ex.sheet === 'top') for (let i = 0; i < Math.max(1, N); i++) pages += `<div class="pg">${cp(i)}${info}</div>`;
    else for (let i = 0; i < Math.max(1, N); i += 2) pages += `<div class="pg">${cp(i)}${N && i + 1 >= N ? '<div class="half"></div>' : cp(N ? i + 1 : 0)}<div class="cut">✂ قص هنا</div></div>`;
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>ورقة إجابة – ${esc(ex.name)}</title>
<style>@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Tajawal,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{position:relative;width:210mm;height:297mm;overflow:hidden;page-break-after:always}
.sb{position:absolute;width:${CELL}mm;height:${CELL}mm;background:#000}
.snb{flex:none;border-inline-start:.3mm solid #0b4d1f;padding-inline-start:3mm;text-align:center;line-height:1.05}.snb small{display:block;font-size:2.3mm;color:#555}.snb b{font-size:4.6mm;color:#0b4d1f}
.pn{font-size:4mm;color:#000}
.half{position:relative;width:210mm;height:148.5mm;overflow:hidden}
.half+.half{border-top:.3mm dashed #999}
.cut{position:absolute;left:0;right:0;top:146.5mm;text-align:center;font-size:2.6mm;color:#999}
.mk{position:absolute;width:${G.MK}mm;height:${G.MK}mm;background:#000}
.b{position:absolute;width:${BUB}mm;height:${BUB}mm;border:.35mm solid #333;border-radius:50%}
.qn{position:absolute;width:6mm;text-align:left;font-size:3.2mm;font-weight:700}
.oh{position:absolute;width:6mm;text-align:center;font-size:3.2mm;font-weight:700;color:#0b4d1f}
.hd{position:absolute;left:22mm;right:22mm;top:5mm;display:flex;align-items:center;gap:3mm;justify-content:center}
.hd img{height:11mm}.hd b{display:block;font-size:4.4mm;color:#0b4d1f}.hd span{font-size:3.4mm}
.nm{position:absolute;right:16mm;left:16mm;top:19.5mm;height:12mm;border:.4mm solid #0b4d1f;border-radius:2.5mm;padding:0 4mm;font-size:3.8mm;display:flex;gap:6mm;align-items:center}
.nm .n1{flex:3}.nm .n2{flex:1}
.hint{position:absolute;left:0;right:0;top:32.5mm;text-align:center;font-size:2.8mm;color:#555}
.ft{position:absolute;bottom:2.5mm;left:0;right:0;text-align:center;font-size:2.4mm;color:#888}
.info{padding:10mm 16mm 0}.ib{border:.4mm solid #0b4d1f;border-radius:3mm;padding:3mm 5mm;font-size:3.8mm}.ib b{color:#0b4d1f;font-size:4.2mm}
.ln,.ln2{border-bottom:.3mm dashed #999;height:10mm;line-height:13mm}.ln2{display:flex;gap:6mm}.ln2 span{flex:1}
.msg{margin-top:7mm;text-align:center;font-size:4.6mm;color:#0b4d1f;font-weight:700;line-height:1.7}.msg small{font-size:3.6mm;color:#444;font-weight:400}
</style></head><body>${pages}
<script>onload=()=>setTimeout(()=>print(),400)<\/script></body></html>`;
  }
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

  /* ---------- معالجة الصورة ---------- */
  // تحويل لونين باستخدام عتبة محلية (يتحمل اختلاف الإضاءة)
  function binarize(g, w, h) {
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
    const r = Math.max(8, Math.round(Math.min(w, h) / 24)), out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        const sum = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
        const mean = sum / ((x1 - x0) * (y1 - y0));
        out[y * w + x] = g[y * w + x] < mean * 0.78 && g[y * w + x] < 170 ? 1 : 0;
      }
    }
    return out;
  }

  // البحث عن المربعات السوداء الأربعة
  function findMarkers(b, w, h, G) {
    const MARK = G.MARK;
    const seen = new Uint8Array(w * h), comps = [], minA = (Math.min(w, h) * 0.012) ** 2, maxA = (Math.min(w, h) * 0.09) ** 2;
    const stack = new Int32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (!b[i] || seen[i]) continue;
      let sp = 0, area = 0, sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
      stack[sp++] = i; seen[i] = 1;
      while (sp) {
        const p = stack[--sp], x = p % w, y = (p / w) | 0;
        area++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && b[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack[sp++] = p - 1; }
        if (x < w - 1 && b[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack[sp++] = p + 1; }
        if (y > 0 && b[p - w] && !seen[p - w]) { seen[p - w] = 1; stack[sp++] = p - w; }
        if (y < h - 1 && b[p + w] && !seen[p + w]) { seen[p + w] = 1; stack[sp++] = p + w; }
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, ar = bw / bh, fill = area / (bw * bh);
      if (area >= minA && area <= maxA && ar > 0.55 && ar < 1.8 && fill > 0.68) comps.push({x: sx / area, y: sy / area, area});
    }
    // المربعات السوداء أكبر من الدوائر المظللة: نجرب أولًا بالمرشحين الكبار فقط (حتى لا تزاحمها الدوائر)، ثم بالكل
    const big = Math.max(0, ...comps.map(c => c.area)) * 0.5;
    return pickMarkers(comps.filter(c => c.area >= big), w, h, MARK, G) || pickMarkers(comps, w, h, MARK, G);
  }

  function pickMarkers(comps, w, h, MARK, G) {
    // لكل ركن: أقرب 5 مرشحين، ثم نختار التركيبة الأفضل (مساحات متقاربة + شكل رباعي محدّب منطقي)
    const corners = [[0, 0], [w, 0], [0, h], [w, h]], diag = Math.hypot(w, h);
    const cand = corners.map(([cx, cy]) => comps.map((c, k) => ({k, d: Math.hypot(c.x - cx, c.y - cy)}))
      .filter(o => o.d < diag * 0.5).sort((a, b) => a.d - b.d).slice(0, 5).map(o => o.k));
    if (cand.some(a => !a.length)) return null;
    const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const found = [];
    for (const a of cand[0]) for (const b of cand[1]) for (const c of cand[2]) for (const d of cand[3]) {
      if (new Set([a, b, c, d]).size < 4) continue;
      const q = [comps[a], comps[b], comps[c], comps[d]];
      const ar = q.map(m => m.area), mx = Math.max(...ar), mn = Math.min(...ar);
      if (mx / mn > 2.6) continue;
      // ترتيب الدوران: أعلى يسار ← أعلى يمين ← أسفل يمين ← أسفل يسار يجب أن يكون محدّبًا بنفس الاتجاه
      const ring = [q[0], q[1], q[3], q[2]], sg = ring.map((p, i) => Math.sign(cross(p, ring[(i + 1) % 4], ring[(i + 2) % 4])));
      if (!sg.every(v => v === sg[0] && v !== 0)) continue;
      // كل زاوية داخلية بين 55° و125° (ورقة مستطيلة مصوّرة بميل معقول)
      if (!ring.every((p, i) => { const a = ring[(i + 3) % 4], c = ring[(i + 1) % 4], ux = a.x - p.x, uy = a.y - p.y, vx = c.x - p.x, vy = c.y - p.y;
        const cs = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy)); return Math.abs(cs) < 0.42; })) continue;
      const top = Math.hypot(q[1].x - q[0].x, q[1].y - q[0].y), bot = Math.hypot(q[3].x - q[2].x, q[3].y - q[2].y);
      const lef = Math.hypot(q[2].x - q[0].x, q[2].y - q[0].y), rig = Math.hypot(q[3].x - q[1].x, q[3].y - q[1].y);
      const ratio = ((top + bot) / 2) / ((lef + rig) / 2), want = (MARK[1][0] - MARK[0][0]) / (MARK[2][1] - MARK[0][1]);
      if (ratio < want * 0.65 || ratio > want * 1.5) continue;
      // الأضلاع المتقابلة متقاربة في الطول (يرفض تركيبة من مربعات نسختين مختلفتين)
      if (Math.max(top, bot) / Math.min(top, bot) > 1.4 || Math.max(lef, rig) / Math.min(lef, rig) > 1.4) continue;
      if (Math.min(top, bot, lef, rig) < Math.sqrt(mx) * 8) continue;
      // حجم المربع يجب أن يناسب حجم الإطار (8 ملم من 182 ملم) والإطار يغطي جزءًا معقولًا من الصورة
      const side = q.reduce((t, m) => t + Math.sqrt(m.area), 0) / 4, rel = side / ((top + bot) / 2), wantRel = G.MK / (MARK[1][0] - MARK[0][0]);
      if (rel < wantRel * 0.6 || rel > wantRel * 1.8) continue;
      if ((top + bot) * (lef + rig) / 4 < w * h * 0.15) continue;
      // النقاط: مساحة الإطار (الأكبر أفضل) مع عقوبة لاختلاف المساحات والنسبة
      const score = (top + bot) * (lef + rig) / (w * h) - 0.15 * Math.log(mx / mn) - 0.5 * Math.abs(Math.log(ratio / want));
      found.push({q, score});
    }
    return found.length ? found.sort((a, c) => c.score - a.score).slice(0, 8).map(f => f.q) : null;
  }

  // تحويل منظوري من إحداثيات الورقة (ملم) إلى بكسلات الصورة
  function homography(src, dst) {
    const A = [], B = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
    }
    for (let c = 0; c < 8; c++) { // حذف غاوس
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
      for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c]; }
    }
    const H = B.map((v, i) => v / A[i][i]);
    return (x, y) => { const d = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; };
  }

  function readGray(g, w, h, ex) {
    const G = geo(ex), MARK = G.MARK, b = binarize(g, w, h), quads = findMarkers(b, w, h, G);
    if (!quads) return {error: 'لم أجد المربعات السوداء الأربعة. صوّر الورقة كاملة من الأعلى وفي إضاءة جيدة.'};
    // من بين الأطر المحتملة نختار الذي تقع دوائر الأسئلة المطبوعة فيه على أماكنها
    const lo0 = layout(ex), ringFit = m => {
      let hit = 0, n = 0;
      lo0.qs.forEach(q => q.opts.forEach(p => { for (let a = 0; a < 12; a++) {
        const [x, y] = m(p.x + BUB / 2 * Math.cos(a * Math.PI / 6), p.y + BUB / 2 * Math.sin(a * Math.PI / 6)), xi = Math.round(x), yi = Math.round(y); n++;
        if (xi < 1 || yi < 1 || xi >= w - 1 || yi >= h - 1) continue;
        if (b[yi * w + xi] || b[yi * w + xi + 1] || b[yi * w + xi - 1] || b[(yi + 1) * w + xi] || b[(yi - 1) * w + xi]) hit++;
      } }));
      return hit / n;
    };
    // عدد الدوائر المظللة في الإطار: لو صُوّرت ورقة فيها نسختان غير مقصوصتين نختار النسخة المظللة
    const filled = m => { let c = 0; lo0.qs.forEach(q => q.opts.forEach(p => { const [x, y] = m(p.x, p.y), xi = Math.round(x), yi = Math.round(y);
      if (xi > 0 && yi > 0 && xi < w && yi < h && b[yi * w + xi]) c++; })); return c; };
    // نجرب كل إطار بالاتجاهين (الورقة المقلوبة 180° تُقرأ صحيحة)
    const all = quads.flatMap(q => [q, [q[3], q[2], q[1], q[0]]]);
    const cands = all.map(q => { const mp = homography(MARK, q.map(m => [m.x, m.y])); return {q, mp, f: ringFit(mp), d: filled(mp)}; });
    const bestF = Math.max(...cands.map(c => c.f)), win = cands.filter(c => c.f >= bestF - 0.05).sort((a, c) => c.d - a.d)[0];
    const mk = win.q, map = win.mp;
    const pxPerMm = Math.hypot(mk[1].x - mk[0].x, mk[1].y - mk[0].y) / (MARK[1][0] - MARK[0][0]);
    const rad = Math.max(1.5, BUB * 0.3 * pxPerMm);
    const dark = (p) => {
      const [cx, cy] = map(p.x, p.y); let n = 0, d = 0;
      for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h || (x - cx) ** 2 + (y - cy) ** 2 > rad * rad) continue;
        n++; d += b[y * w + x];
      }
      return n ? d / n : 0;
    };
    const pick = vals => {
      const s = vals.map((v, i) => [v, i]).sort((a, c) => c[0] - a[0]);
      const [top, second] = [s[0], s[1] || [0, -1]];
      if (top[0] < 0.25) return {v: -1, unsure: false};                          // فارغ
      if (second[0] > 0.45) return {v: -2, unsure: true};                         // أكثر من خيار
      if (top[0] < 0.45 || second[0] > 0.25) return {v: top[1], unsure: true};    // تظليل غير واضح
      return {v: top[1], unsure: false};
    };
    const lo = layout(ex);
    const idRes = lo.id.map(col => pick(col.map(dark)));
    const idOk = idRes.length > 0 && idRes.every(r => r.v >= 0 && !r.unsure);
    const id = idRes.map(r => r.v >= 0 ? r.v : '?').join('');
    const qRes = lo.qs.map(q => pick(q.opts.map(dark)));
    const ans = qRes.map(r => r.unsure ? -2 : r.v);
    const pts = lo.qs.map(q => q.opts.map(p => map(p.x, p.y)));
    // شريط رقم الورقة
    const S = strip(G), cr = Math.max(1.2, CELL * 0.3 * pxPerMm);
    const cell = i => { const [cx, cy] = map(S.x, S.y0 + i * S.pitch); let n = 0, d = 0;
      for (let y = Math.floor(cy - cr); y <= cy + cr; y++) for (let x = Math.floor(cx - cr); x <= cx + cr; x++) { if (x < 0 || y < 0 || x >= w || y >= h) continue; n++; d += b[y * w + x]; }
      return n ? d / n : 0; };
    const bits = Array.from({length: NB}, (_, i) => cell(i) > 0.5 ? 1 : 0);
    let sn = 0, snHash = -1, snOk = false;
    if (bits.some(v => v)) {
      for (let i = 0; i < 10; i++) sn |= bits[i] << i; snHash = 0; for (let i = 0; i < 6; i++) snHash |= bits[10 + i] << i;
      snOk = sn > 0 && bits[16] === par(sn, 10) && bits[17] === (1 ^ par(snHash, 6));
      if (!snOk) sn = 0;
    }
    return {id, idOk, ans, unsure: qRes.map(r => r.unsure), markers: mk, pts, rad, map, fit: win.f, sn, snHash, snOk, snSeen: bits.some(v => v)};
  }

  // قص خانة اسم الطالب وتعديل ميلها (لقراءتها بالذكاء الاصطناعي أو عرضها للمعلم)
  function nameCrop(d, w, h, map, ex, k = 5, q = .6, gray = false) { return cropR(d, w, h, map, ex.half ? [16, 19.5, 194, 31.5] : [76, 39, 194, 56], k, q, gray); }
  function cropR(d, w, h, map, R, k, q, gray) {
    const W = Math.round((R[2] - R[0]) * k), H = Math.round((R[3] - R[1]) * k);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), o = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [sx, sy] = map(R[0] + x / k, R[1] + y / k), xi = Math.round(sx), yi = Math.round(sy), j = (y * W + x) * 4;
      if (xi < 0 || yi < 0 || xi >= w || yi >= h) { o.data[j] = o.data[j + 1] = o.data[j + 2] = 255; o.data[j + 3] = 255; continue; }
      const i = (yi * w + xi) * 4; if (gray) { const v = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) | 0; o.data[j] = o.data[j + 1] = o.data[j + 2] = v; } else { o.data[j] = d[i]; o.data[j + 1] = d[i + 1]; o.data[j + 2] = d[i + 2]; } o.data[j + 3] = 255;
    }
    g.putImageData(o, 0, 0);
    return c.toDataURL('image/jpeg', q);
  }

  // قراءة من صورة (في المتصفح)
  async function readImage(src, ex) {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
    const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) | 0;
    const res = readGray(g, w, h, ex);
    res.canvas = c; res.w = w; res.h = h;
    if (!res.error) try { res.nameCrop = nameCrop(d, w, h, res.map, ex); res.nameThumb = nameCrop(d, w, h, res.map, ex, 4, .5, true); } catch (_) {}
    if (!res.error && ex.tms) try { res.tc = layout(ex).terms.map(t => cropR(d, w, h, res.map, t.R, 6, .6, true)); } catch (_) {}
    return res;
  }

  G.OMR = {layout, partsCap, sheetHTML, readGray, readImage, MARK, HALF, halfCap, examHash};
})(typeof window !== 'undefined' ? window : globalThis);
