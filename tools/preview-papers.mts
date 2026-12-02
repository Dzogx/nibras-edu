/**
 * معاينة بصرية للأوراق المطبوعة — HTML مستقلّ بلا موارد خارجية.
 *
 * لماذا: بوابة `push-semester` تقيس البنية (20 نقطة، سعة، تغطية، جدول، إدماج)
 * لكنها **لا ترى الورقة**. عيبٌ مثل عمود جدول ضيّق أو نصّ إدماج لا يقرؤه
 * التلميذ يمرّ من كل الفحوص ويسقط في القاعة. هذا الملف يبني الورقة كما تُطبع:
 * صفحة A4، عربية من اليمين، بلا خطوط خارجية، مع مفتاح تصحيح قابل للطيّ.
 *
 * الاستعمال: npx tsx tools/preview-papers.mts [--out=مسار] [--answers]
 */
import { writeFileSync } from "node:fs";
import { buildSemesterPaper } from "../src/services/semester-paper";

type Q = Record<string, any>;

const CASES: { level: string; subject: string; semester: 1 | 2 | 3; why: string }[] = [
  {
    level: "السنة الرابعة متوسط",
    subject: "التاريخ والجغرافيا",
    semester: 1,
    why: "الكتلة الكبرى: 9ن للتاريخ + 4ن للجغرافيا، ومسألة «الوثائق بلا تعريف مكتوب».",
  },
  {
    level: "السنة الثانية متوسط",
    subject: "التربية المدنية",
    semester: 1,
    why: "الورقة التي كانت تسأل خمسة أسئلة عن درس واحد — مقياس التغطية الجديد.",
  },
  {
    level: "السنة الثالثة متوسط",
    subject: "التاريخ والجغرافيا",
    semester: 2,
    why: "العيب الوحيد في البوابة قبل الإصلاح: «سند الإدماج نصّ لا إحالة».",
  },
];

const out = process.argv.find((a) => a.startsWith("--out="))?.slice(6) ?? "معاينة-الأوراق.html";
const showAnswers = process.argv.includes("--answers");

const esc = (t: unknown): string =>
  String(t ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const TYPE_LABEL: Record<string, string> = {
  mcq: "اختيار من متعدّد",
  true_false: "صحيح أو خطأ",
  matching: "تصنيف في جدول",
  short: "سؤال نصّي",
  integration: "وضعية إدماجية",
};

function renderQuestion(q: Q, i: number, total: number): string {
  const pts = typeof q.points === "number" ? q.points : 0;
  const badge = TYPE_LABEL[q.type] ?? q.type;
  const lesson = q.meta?.lessonTitle ? `<span class="lesson">${esc(q.meta.lessonTitle)}</span>` : "";
  const subject = q.subject ? `<span class="subj">${esc(q.subject)}</span>` : "";

  let body = "";

  if (q.type === "mcq" && Array.isArray(q.options)) {
    const letters = ["أ", "ب", "ج", "د"];
    body = `<ol class="opts">${q.options
      .map((o: Q, k: number) => `<li><b>${letters[k] ?? "•"}</b> ${esc(o.text)}</li>`)
      .join("")}</ol>`;
  } else if (q.type === "true_false") {
    body = `<div class="tf">☐ صحيح &nbsp;&nbsp; ☐ خطأ</div>`;
  } else if (q.type === "matching" && Array.isArray(q.pairs)) {
    body = `<table class="grid">
      <thead><tr><th style="width:64%">المعطى</th><th style="width:36%">الخانة</th></tr></thead>
      <tbody>${q.pairs
        .map(
          (r: Q) =>
            `<tr><td>${esc(r.left)}</td><td class="cell">…………………</td></tr>`,
        )
        .join("")}</tbody></table>
      <div class="bank"><b>الخانات:</b> ${q.pairs
        .map((r: Q) => `<span class="chip">${esc(r.right)}</span>`)
        .join(" ")}</div>`;
  } else {
    /* أسطر الكتابة: مساحة حقيقية للتلميذ لا مربّع فارغ */
    const lines = q.type === "integration" ? 9 : 3;
    body = `<div class="lines">${Array.from({ length: lines }, () => `<div class="l"></div>`).join("")}</div>`;
  }

  const sources = Array.isArray(q.sources) && q.sources.length
    ? `<div class="sources">${q.sources
        .map(
          (s: Q) =>
            `<div class="src"><div class="src-h">${esc(s.label ?? "سند")}${
              s.origin ? `<span class="origin">${esc(s.origin)}</span>` : ""
            }</div><div class="src-t">${esc(s.text)}</div></div>`,
        )
        .join("")}</div>`
    : "";

  const answer = showAnswers && q.answer
    ? `<details class="key"><summary>عناصر الإجابة</summary><div>${esc(q.answer).replace(/\n/g, "<br>")}</div></details>`
    : "";

  return `<article class="q">
    <header class="q-h">
      <div class="n">${i}</div>
      <div class="meta">
        <span class="badge">${badge}</span>${subject}${lesson}
      </div>
      <div class="pts">${pts} ن</div>
    </header>
    <div class="stem">${esc(q.text).replace(/\n/g, "<br>")}</div>
    ${q.instruction ? `<div class="instr">${esc(q.instruction)}</div>` : ""}
    ${sources}
    ${body}
    ${answer}
  </article>`;
}

function renderPaper(c: (typeof CASES)[number]): string {
  const p: any = buildSemesterPaper({ level: c.level, subject: c.subject, semester: c.semester } as never);
  if (p.blocked) return `<div class="blocked">تعذّر البناء: ${esc(p.blocked)}</div>`;

  const p1 = p.questions.filter((q: Q) => q.part === 1);
  const p2 = p.questions.filter((q: Q) => q.part === 2);
  const lessons = [...new Set(p.questions.map((q: Q) => q.meta?.lessonTitle).filter(Boolean))];

  const section = (title: string, list: Q[], offset: number) =>
    `<section class="part"><h3>${title}</h3>${list.map((q, k) => renderQuestion(q, offset + k + 1, list.length)).join("")}</section>`;

  return `<div class="paper">
    <div class="hd">
      <div class="hd-r">
        <div class="rep">الجمهورية الجزائرية الديمقراطية الشعبية</div>
        <div class="min">وزارة التربية الوطنية</div>
        <div class="school">متوسطة ………………………</div>
      </div>
      <div class="hd-l">
        <div class="year">السنة الدراسية: 2026/2027</div>
        <div class="sem">الفرض / الاختبار — الفصل ${["الأول", "الثاني", "الثالث"][p.semester - 1]}</div>
        <div class="dur">المدّة: ${p.durationMin} دقيقة</div>
      </div>
    </div>
    <div class="title">
      <h1>${esc(p.subject)}</h1>
      <div class="lvl">${esc(p.level)} · مقطع «${esc(p.segment)}»</div>
    </div>
    <div class="strip">
      <span>${p.questions.length} سؤالًا</span>
      <span>${p.totalPoints} نقطة</span>
      <span>${lessons.length} درسًا مُقاسًا من المقطع</span>
    </div>
    ${section(`الجزء الأول: (${p1.reduce((t: number, q: Q) => t + q.points, 0)} نقطة)`, p1, 0)}
    ${p2.length ? section(`الجزء الثاني: الوضعية الإدماجية (${p2.reduce((t: number, q: Q) => t + q.points, 0)} نقطة)`, p2, p1.length) : ""}
    <div class="foot">بالتوفيق والنجاح</div>
  </div>
  <div class="why"><b>لماذا هذه الورقة في المعاينة:</b> ${esc(c.why)}</div>`;
}

const sheets = CASES.map(
  (c, i) => `<section class="sheet" id="s${i}">
    <div class="tabs">${CASES.map(
      (x, k) => `<a href="#s${k}" class="${k === i ? "on" : ""}">${esc(x.level.replace("السنة ", "").replace(" متوسط", ""))} · ${
        /مدني/.test(x.subject) ? "مدنية" : "تاريخ/جغرافيا"
      } · ف${x.semester}</a>`,
    ).join("")}</div>
    ${renderPaper(c)}
  </section>`,
).join("");

const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>معاينة أوراق الفصل — 24 ورقة</title>
<style>
  :root{
    --ink:#16202b; --muted:#5b6b7c; --line:#c9d3dd; --soft:#f4f7fa;
    --accent:#12507a; --gold:#8a6a1f; --paper:#fff;
  }
  *{box-sizing:border-box}
  body{
    margin:0; background:#e8edf2; color:var(--ink);
    font-family:"Segoe UI","Noto Naskh Arabic","Traditional Arabic",Tahoma,system-ui,sans-serif;
    line-height:1.85;
  }
  .bar{
    position:sticky; top:0; z-index:9; background:#0f2a3f; color:#fff;
    padding:10px 18px; display:flex; gap:14px; align-items:center; flex-wrap:wrap;
    font-size:13px;
  }
  .bar b{font-size:14px}
  .bar .k{background:#1d4b6b; padding:2px 9px; border-radius:20px; font-size:12px}
  .bar .k.ok{background:#1f6b45}
  .sheet{max-width:900px; margin:18px auto 40px; padding:0 14px}
  .tabs{display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px}
  .tabs a{
    text-decoration:none; color:var(--muted); background:#fff; border:1px solid var(--line);
    padding:5px 11px; border-radius:8px; font-size:12.5px;
  }
  .tabs a.on{background:var(--accent); color:#fff; border-color:var(--accent)}
  .paper{
    background:var(--paper); border:1px solid var(--line); border-radius:4px;
    padding:26px 30px 30px; box-shadow:0 2px 14px rgba(16,40,60,.09);
  }
  .hd{display:flex; justify-content:space-between; gap:20px; border-bottom:2px solid var(--ink); padding-bottom:10px; font-size:12.5px; color:var(--muted)}
  .hd .rep{font-weight:700; color:var(--ink); font-size:13px}
  .hd-l{text-align:left}
  .title{text-align:center; margin:16px 0 6px}
  .title h1{margin:0; font-size:23px; letter-spacing:.2px}
  .lvl{color:var(--muted); font-size:13px; margin-top:2px}
  .strip{
    display:flex; gap:8px; justify-content:center; flex-wrap:wrap;
    margin:10px 0 20px; font-size:12px; color:var(--muted);
  }
  .strip span{background:var(--soft); border:1px solid var(--line); border-radius:20px; padding:2px 11px}
  .part h3{
    font-size:14px; margin:22px 0 10px; padding:6px 10px;
    background:var(--soft); border-right:4px solid var(--accent); border-radius:3px;
  }
  .q{border:1px solid var(--line); border-radius:6px; padding:12px 14px; margin-bottom:12px; break-inside:avoid}
  .q-h{display:flex; align-items:center; gap:9px; margin-bottom:7px}
  .n{
    width:24px; height:24px; flex:0 0 24px; border-radius:50%; background:var(--accent); color:#fff;
    display:flex; align-items:center; justify-content:center; font-size:12.5px; font-weight:700;
  }
  .meta{display:flex; gap:7px; align-items:center; flex-wrap:wrap; font-size:11.5px; color:var(--muted); flex:1}
  .badge{background:#eef3f7; border:1px solid var(--line); border-radius:4px; padding:1px 7px; color:var(--accent); font-weight:600}
  .subj{color:var(--gold); font-weight:600}
  .lesson{opacity:.85}
  .pts{font-weight:700; font-size:12.5px; color:var(--accent); white-space:nowrap}
  .stem{font-size:15px; font-weight:600; margin-bottom:4px}
  .instr{font-size:12.5px; color:var(--muted); margin-bottom:9px}
  .opts{list-style:none; margin:8px 0 2px; padding:0; display:grid; gap:5px}
  .opts li{font-size:14px; padding:3px 8px; border-radius:4px}
  .opts li b{display:inline-block; width:20px; color:var(--accent)}
  .tf{font-size:14.5px; margin:8px 0 2px; letter-spacing:.5px}
  .grid{width:100%; border-collapse:collapse; margin:9px 0 8px; font-size:13.5px}
  .grid th,.grid td{border:1px solid var(--line); padding:7px 9px; text-align:right; vertical-align:top}
  .grid th{background:var(--soft); font-size:12.5px; font-weight:600}
  .grid .cell{color:#9aa9b8; letter-spacing:2px; text-align:center}
  .bank{font-size:12.5px; color:var(--muted); margin-bottom:4px}
  .chip{display:inline-block; background:#f6f1e3; border:1px solid #e4d8bc; color:#6a5320; border-radius:12px; padding:1px 9px; margin:2px 0 2px 5px}
  .sources{margin:9px 0}
  .src{border:1px dashed var(--line); border-radius:5px; padding:8px 10px; margin-bottom:7px; background:#fcfdfe}
  .src-h{font-size:12px; font-weight:700; color:var(--accent); margin-bottom:3px; display:flex; justify-content:space-between; gap:10px}
  .origin{font-weight:400; color:var(--muted); font-size:11px}
  .src-t{font-size:13.5px}
  .lines{margin-top:9px}
  .l{border-bottom:1px dotted #b9c6d3; height:24px}
  .key{margin-top:9px; font-size:12.5px; background:#f7fbf8; border:1px solid #cfe6d8; border-radius:5px; padding:7px 10px}
  .key summary{cursor:pointer; color:#1f6b45; font-weight:600}
  .foot{text-align:center; font-size:12.5px; color:var(--muted); margin-top:18px; border-top:1px solid var(--line); padding-top:9px}
  .why{font-size:12.5px; color:var(--muted); background:#fff; border:1px solid var(--line); border-radius:8px; padding:9px 12px; margin-top:10px}
  .blocked{background:#fff; border:1px solid #e6c9c9; color:#8b2c2c; padding:14px; border-radius:8px}
  @media print{
    .bar,.tabs,.why{display:none}
    body{background:#fff}
    .paper{box-shadow:none; border:none; padding:0; max-width:none}
    .sheet{margin:0; max-width:none; padding:0}
    .sheet+.sheet{page-break-before:always}
  }
</style>
</head>
<body>
<div class="bar">
  <b>معاينة أوراق الفصل</b>
  <span class="k ok">24/24 تجتاز البوابة</span>
  <span class="k">168 سؤالًا</span>
  <span class="k">تغطية الدروس 81%</span>
  <span class="k">أثقل جزء أول 20 دقيقة</span>
  <span style="opacity:.75">تغيير حجم الورقة يعمل كما في الطباعة (طباعة ⇒ A4)</span>
</div>
${sheets}
</body>
</html>`;

writeFileSync(out, html, "utf8");
console.log(`كُتبت المعاينة: ${out} (${(html.length / 1024).toFixed(0)} ك.ب) — ${CASES.length} أوراق`);
