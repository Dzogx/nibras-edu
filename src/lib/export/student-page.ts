import type { LessonMeta } from "@/schemas/lesson";
import { questionSchema, type Question } from "@/schemas/assessment";
import { branchColor } from "@/lib/mindmap/layout";
import { DRAFT_BANNER_TEXT } from "@/lib/document-lifecycle";

/** الحقول التي تحتاجها الصفحة من المذكرة (متسامحة — الدرس الحقيقي أغنى) */
export interface StudentPlanLike {
  dailyMemo?: { entrySituation?: string; integrationSituation?: string } | null;
  objectives?: {
    cognitive?: { text: string }[];
    skill?: { text: string }[];
    affective?: { text: string }[];
  } | null;
  keyTerms?: { term: string; definition: string }[] | null;
  summary?: string | null;
}

/** الحقول التي تحتاجها الصفحة من الخريطة الذهنية */
export interface StudentMindMapLike {
  root?: string | null;
  branches?: { title: string; children?: string[] }[] | null;
}

/* ============================================================
 * صفحة التلميذ الرقمية — ملف HTML واحد مستقل تمامًا:
 * يُرسل للتلاميذ (واتساب…) ويعمل بلا خادم وبلا إنترنت.
 * الوضعية المشكلة + ماذا سأتعلم + المفاهيم + الخريطة الذهنية
 * + اختبار ذاتي مصحح فورًا ( vanilla JS مضمّن ).
 * ============================================================ */

/** أنواع أسئلة الاختبار الذاتي في الصفحة */
type QuizQuestion =
  | { kind: "mcq"; text: string; doc?: string; options: { text: string; isCorrect: boolean }[]; answer: string }
  | { kind: "tf"; text: string; doc?: string; correct: boolean; answer: string }
  | { kind: "fill"; text: string; doc?: string; answer: string }
  | { kind: "open"; text: string; doc?: string; answer: string };

export interface StudentPageInput {
  meta: LessonMeta;
  plan?: StudentPlanLike | null;
  mindMap?: StudentMindMapLike | null;
  assessment?: { questions?: Question[] } | null;
  /** تصدير مسودة (بوابة دورة الحياة): يوسم الصفحة بوسم المسودة الصريح في رأسها */
  draftBanner?: boolean;
}

/** إنقاذ الأسئلة السليمة من تقويم فشل تحليله كاملًا */
export function salvageQuestions(content: unknown): Question[] {
  const raw = content as { questions?: unknown[] } | null | undefined;
  if (!Array.isArray(raw?.questions)) return [];
  return raw.questions
    .map((q) => questionSchema.safeParse(q).data)
    .filter((q): q is Question => Boolean(q));
}

/* ── أدوات ── */

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** JSON آمن للتضمين داخل <script>: يمنع إغلاق الوسم */
function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/-->/g, "--\\u003e");
}

const firstWord = (s: string) => (s || "").trim().split(/[\s:،,.]+/)[0] ?? "";

/** هل جواب سؤال صح/خطأ يبدأ بـ«صح» أو «خطأ»؟ */
function parseTrueFalse(answer: string): boolean | null {
  const w = firstWord(answer);
  if (!w) return null;
  if (/^صح/.test(w) && !/خطأ/.test(w)) return true;
  if (/^خطأ/.test(w)) return false;
  return null;
}

/** تحويل سؤال التقويم إلى نوع صفحة التلميذ */
function toQuizQuestion(q: Question): QuizQuestion | null {
  const base = { text: q.text ?? "", doc: q.document || undefined, answer: q.answer ?? "" };
  if (q.type === "mcq" && (q.options ?? []).length >= 2) {
    return {
      kind: "mcq",
      ...base,
      options: q.options.slice(0, 5).map((o) => ({ text: o.text, isCorrect: Boolean(o.isCorrect) })),
    };
  }
  if (q.type === "true_false") {
    const correct = parseTrueFalse(q.answer ?? "");
    if (correct === null) return { kind: "open", ...base };
    return { kind: "tf", ...base, correct };
  }
  if (q.type === "fill_blank") return { kind: "fill", ...base };
  return { kind: "open", ...base };
}

/* ── الأقسام ── */

function sectionHead(icon: string, title: string, hint?: string): string {
  return `<div class="sec-head"><span class="sec-icon">${icon}</span><h2>${esc(title)}</h2>${
    hint ? `<span class="sec-hint">${esc(hint)}</span>` : ""
  }</div>`;
}

function objectivesSection(plan: StudentPlanLike): string {
  const obj = plan.objectives ?? {};
  const items = [...(obj.cognitive ?? []), ...(obj.skill ?? []), ...(obj.affective ?? [])].slice(0, 8);
  if (items.length === 0) return "";
  return `<section class="card">
  ${sectionHead("🎯", "ماذا سأتعلم في هذه الوضعية؟", "أشّر عند تحقق الهدف")}
  <ul class="objectives">${items
    .map(
      (o) =>
        `<li><label><input type="checkbox"><span class="obj-text">${esc(o.text)}</span></label></li>`,
    )
    .join("")}</ul>
</section>`;
}

function keyTermsSection(plan: StudentPlanLike): string {
  const terms = (plan.keyTerms ?? []).filter((t) => t.term).slice(0, 12);
  if (terms.length === 0) return "";
  return `<section class="card">
  ${sectionHead("💡", "المفاهيم المفتاحية", "احفظها جيدًا — ستقيسها وضعية الإدماج")}
  <div class="terms">${terms
    .map(
      (t) =>
        `<div class="term"><p class="term-name">${esc(t.term)}</p><p class="term-def">${esc(t.definition)}</p></div>`,
    )
    .join("")}</div>
</section>`;
}

function mindMapSection(mm: StudentMindMapLike): string {
  const branches = mm.branches ?? [];
  if (branches.length === 0) return "";
  return `<section class="card">
  ${sectionHead("🗺️", "الخريطة الذهنية", "تلخيص الوضعية كلها في نظرة واحدة")}
  <div class="mm">
    <div class="mm-root">${esc(mm.root || "الوضعية")}</div>
    <div class="mm-branches">${branches
      .map(
        (b, i) => `<div class="mm-branch" style="--bc:${branchColor(i)}">
      <div class="mm-branch-title">${esc(b.title)}</div>
      <div class="mm-children">${(b.children ?? [])
        .map((c) => `<span class="mm-chip">${esc(c)}</span>`)
        .join("")}</div>
    </div>`,
      )
      .join("")}</div>
  </div>
</section>`;
}

function challengeSection(plan: StudentPlanLike): string {
  const s = plan.dailyMemo?.integrationSituation?.trim();
  if (!s) return "";
  return `<section class="card challenge">
  ${sectionHead("🏆", "تحدي الإدماج — تمرّن في بيتك", "ستنجزه كتابةً في الحصة القادمة")}
  <p class="challenge-text">${esc(s)}</p>
</section>`;
}

/* ── بناء الصفحة ── */

export function buildStudentPageHtml(input: StudentPageInput): string {
  const { meta, plan, mindMap, assessment, draftBanner } = input;
  const memo = plan?.dailyMemo;
  const situation = memo?.entrySituation?.trim() || plan?.summary?.trim() || "";
  const quizQuestions = (assessment?.questions ?? [])
    .map(toQuizQuestion)
    .filter((q): q is QuizQuestion => q !== null)
    .slice(0, 12);

  const quizData = {
    questions: quizQuestions,
    labels: {
      check: "تحقّق",
      reveal: "عرض الإجابة النموذجية",
      correct: "إجابة صحيحة! 🌟",
      wrong: "إجابة غير صحيحة — راجع المفاهيم",
      answer: "الإجابة النموذجية",
      score: "نتيجتك",
      done: "أحسنت! أكملت الاختبار",
      retry: "إعادة المحاولة",
      excellent: "ممتاز! أنت جاهز للوضعية الإدماجية 🌟",
      good: "جيد جدًا — راجع المفاهيم التي أخطأت فيها ثم أعد المحاولة",
      weak: "لا بأس — أعد قراءة الخريطة الذهنية والمفاهيم ثم حاول من جديد",
      q: "السؤال",
      tfTrue: "صح ✓",
      tfFalse: "خطأ ✗",
    },
  };

  const bodySections = [
    situation
      ? `<section class="card situation">
          <div class="sec-head"><span class="sec-icon">🧭</span><h2>الوضعية المشكلة</h2></div>
          <p class="situation-text">${esc(situation)}</p>
        </section>`
      : "",
    plan ? objectivesSection(plan) : "",
    plan ? keyTermsSection(plan) : "",
    mindMap ? mindMapSection(mindMap) : "",
    quizQuestions.length > 0
      ? `<section class="card">
          ${sectionHead("✍️", "اختبر نفسك", "تصحيح فوري — بدون نتيجة رسمية")}
          <div id="quiz"></div>
          <div id="quiz-score" class="quiz-score" hidden></div>
          <div class="quiz-actions"><button id="quiz-retry" class="btn ghost" hidden>↻ ${esc(quizData.labels.retry)}</button></div>
        </section>
        <script id="quiz-data" type="application/json">${safeJson(quizData)}</script>`
      : "",
    plan ? challengeSection(plan) : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(meta.title)} — صفحة مراجعة</title>
<style>
:root{--teal:#0d9488;--teal-dark:#0f766e;--amber:#d97706;--ink:#1f2937;--muted:#6b7280;--bg:#f7f3ea;--card:#ffffff;--line:#e5e7eb;--ok:#059669;--no:#dc2626}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Segoe UI","Noto Naskh Arabic",Tahoma,Arial,sans-serif;background:var(--bg);color:var(--ink);line-height:1.9;font-size:16px}
.wrap{max-width:760px;margin:0 auto;padding:14px 14px 40px}
header.page{background:linear-gradient(135deg,var(--teal) 0%,var(--teal-dark) 100%);color:#fff;border-radius:18px;padding:22px 18px;margin-bottom:16px}
header.page .crumbs{font-size:12.5px;opacity:.92;font-weight:600}
header.page h1{font-size:22px;font-weight:800;margin-top:6px;line-height:1.6}
header.page .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
header.page .chip{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:2px 12px;font-size:12px;font-weight:700}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 16px;margin-bottom:16px;box-shadow:0 1px 3px rgba(31,41,55,.05)}
.sec-head{display:flex;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap}
.sec-head h2{font-size:17px;font-weight:800;color:var(--teal-dark)}
.sec-icon{font-size:20px}
.sec-hint{font-size:12px;color:var(--muted);font-weight:600;margin-inline-start:auto}
.situation{border-inline-start:5px solid var(--amber);background:#fffaf0}
.situation-text{font-size:15.5px;white-space:pre-line}
.objectives{list-style:none}
.objectives li{border-bottom:1px dashed var(--line);padding:6px 0}
.objectives li:last-child{border-bottom:0}
.objectives label{display:flex;gap:10px;align-items:flex-start;cursor:pointer}
.objectives input{width:19px;height:19px;margin-top:6px;accent-color:var(--teal);flex-shrink:0}
.objectives input:checked + .obj-text{color:var(--muted);text-decoration:line-through}
.terms{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
.term{border:1px solid var(--line);border-inline-start:4px solid var(--teal);border-radius:12px;padding:10px 12px;background:#fbfdfc}
.term-name{font-weight:800;color:var(--teal-dark);font-size:14.5px}
.term-def{font-size:13.5px;color:#374151;margin-top:2px}
.mm-root{background:var(--teal);color:#fff;font-weight:800;border-radius:12px;padding:8px 16px;text-align:center;font-size:15.5px;margin-bottom:12px}
.mm-branches{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.mm-branch{border:1.5px solid var(--bc);border-radius:12px;overflow:hidden}
.mm-branch-title{background:var(--bc);color:#fff;font-weight:800;padding:6px 10px;font-size:14px}
.mm-children{padding:8px;display:flex;flex-wrap:wrap;gap:6px}
.mm-chip{background:#f3f4f6;border:1px solid var(--line);border-radius:999px;padding:2px 10px;font-size:12.5px;font-weight:600}
.qcard{border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:12px;background:#fdfdfb}
.qcard.locked{opacity:.94}
.qtext{font-weight:800;font-size:15px;margin-bottom:4px}
.qdoc{background:#f3f4f6;border-radius:10px;padding:8px 12px;font-size:13.5px;margin:8px 0;white-space:pre-line;color:#374151}
.qopts{display:grid;gap:8px;margin-top:10px}
.qopt{text-align:start;background:#fff;border:1.5px solid var(--line);border-radius:12px;padding:10px 14px;font-size:14.5px;font-weight:700;cursor:pointer;font-family:inherit;color:var(--ink);transition:border-color .15s}
.qopt:active{border-color:var(--teal)}
.qopt.ok{border-color:var(--ok);background:#ecfdf5}
.qopt.no{border-color:var(--no);background:#fef2f2}
.qtf{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.fill-row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.fill-row input{flex:1;min-width:150px;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;font-size:15px;font-family:inherit}
.btn{background:var(--teal);color:#fff;border:0;border-radius:12px;padding:10px 18px;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit}
.btn.ghost{background:#fff;color:var(--teal-dark);border:1.5px solid var(--teal)}
.feedback{margin-top:10px;border-radius:10px;padding:9px 12px;font-size:14px;font-weight:700;display:none}
.feedback.ok{display:block;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0}
.feedback.no{display:block;background:#fef2f2;color:#991b1b;border:1px solid #fecaca}
.model-answer{margin-top:8px;background:#f0fdfa;border:1px dashed var(--teal);border-radius:10px;padding:9px 12px;font-size:13.5px;display:none}
.model-answer.show{display:block}
.model-answer b{color:var(--teal-dark)}
.quiz-score{position:sticky;bottom:10px;background:var(--ink);color:#fff;border-radius:14px;padding:12px 16px;text-align:center;font-weight:800;font-size:15px;box-shadow:0 6px 20px rgba(0,0,0,.25)}
.quiz-score .verdict{font-size:13.5px;font-weight:600;margin-top:2px;opacity:.95}
.quiz-actions{text-align:center;margin-top:6px}
.challenge{border-inline-start:5px solid var(--teal);background:#f0fdfa}
.challenge-text{font-size:15px;white-space:pre-line}
footer.page{text-align:center;color:var(--muted);font-size:12px;margin-top:26px;line-height:1.8}
@media print{body{background:#fff}.card{break-inside:avoid;box-shadow:none}}
</style>
</head>
<body>
${draftBanner ? `<div style="background:#fdf3e3;border:2px dashed #d97706;color:#92400e;padding:12px 16px;border-radius:8px;margin:16px auto;max-width:820px;text-align:center;font-weight:700">⚠ ${esc(DRAFT_BANNER_TEXT)}</div>` : ""}
<div class="wrap">
<header class="page">
  <p class="crumbs">${esc(meta.subject)} • ${esc(meta.level)}</p>
  <h1>${esc(meta.title)}</h1>
  <div class="chips">
    <span class="chip">${esc(meta.unit)}</span>
    ${meta.sequence ? `<span class="chip">${esc(meta.sequence)}</span>` : ""}
    ${assessment ? `<span class="chip">اختبار ذاتي: ${quizQuestions.length} أسئلة</span>` : ""}
  </div>
</header>
${bodySections}
<footer class="page">
  صفحة مراجعة رقمية — أُعدّت بواسطة أستاذك(ة) بمساعدة منصة نبراس 🌟<br>
  اعمل بها بضمير مسترشدًا بالمقولة: «من جدّ وجد»
</footer>
</div>
<script>
(function () {
  "use strict";
  var dataEl = document.getElementById("quiz-data");
  if (!dataEl) return;
  var data = JSON.parse(dataEl.textContent);
  var L = data.labels;
  var host = document.getElementById("quiz");
  var scoreEl = document.getElementById("quiz-score");
  var retryEl = document.getElementById("quiz-retry");
  var state = { answered: 0, correct: 0, auto: 0 };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function lock(card) { card.classList.add("locked"); }
  function feedback(card, ok, answerText) {
    var fb = el("div", ok ? "feedback ok" : "feedback no", ok ? L.correct : L.wrong);
    card.appendChild(fb);
    if (answerText) {
      var ma = el("div", "model-answer");
      ma.appendChild(el("b", null, L.answer + ": "));
      ma.appendChild(document.createTextNode(answerText));
      card.appendChild(ma);
      ma.classList.add("show");
    }
  }
  function score() {
    if (state.auto === 0 || state.answered < state.auto) return;
    var pct = Math.round((state.correct / state.auto) * 100);
    var verdict = pct >= 80 ? L.excellent : pct >= 50 ? L.good : L.weak;
    scoreEl.hidden = false;
    scoreEl.textContent = "";
    scoreEl.appendChild(el("div", null, L.score + ": " + state.correct + " / " + state.auto + "  (" + pct + "%)"));
    scoreEl.appendChild(el("div", "verdict", L.done + " — " + verdict));
    retryEl.hidden = false;
    scoreEl.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  data.questions.forEach(function (q, qi) {
    var card = el("div", "qcard");
    card.appendChild(el("p", "qtext", (qi + 1) + ". " + q.text));
    if (q.doc) card.appendChild(el("div", "qdoc", q.doc));

    if (q.kind === "mcq") {
      state.auto++;
      var opts = el("div", "qopts");
      var done = false;
      q.options.forEach(function (o) {
        var b = el("button", "qopt", o.text);
        b.type = "button";
        b.addEventListener("click", function () {
          if (done) return;
          done = true;
          if (o.isCorrect) b.classList.add("ok");
          else { b.classList.add("no"); state.answered++; }
          if (o.isCorrect) { state.answered++; state.correct++; }
          lock(card);
          feedback(card, o.isCorrect, q.answer);
          score();
        });
        opts.appendChild(b);
      });
      card.appendChild(opts);
    } else if (q.kind === "tf") {
      state.auto++;
      var row = el("div", "qtf");
      var done2 = false;
      [{ t: L.tfTrue, v: true }, { t: L.tfFalse, v: false }].forEach(function (choice) {
        var b = el("button", "qopt", choice.t);
        b.type = "button";
        b.addEventListener("click", function () {
          if (done2) return;
          done2 = true;
          var ok = choice.v === q.correct;
          if (ok) state.correct++;
          state.answered++;
          b.classList.add(ok ? "ok" : "no");
          lock(card);
          feedback(card, ok, q.answer);
          score();
        });
        row.appendChild(b);
      });
      card.appendChild(row);
    } else if (q.kind === "fill") {
      state.auto++;
      var frow = el("div", "fill-row");
      var inp = document.createElement("input");
      inp.type = "text";
      inp.placeholder = "اكتب كلمة أو كلمتين…";
      var btn = el("button", "btn", L.check);
      btn.type = "button";
      var done3 = false;
      function norm(s) {
        return String(s || "").replace(/[\\u064B-\\u065F\\u0670]/g, "").replace(/[.،,؛:!؟?\\s]+/g, " ").trim();
      }
      btn.addEventListener("click", function () {
        if (done3) return;
        var u = norm(inp.value);
        if (!u) { inp.focus(); return; }
        done3 = true;
        var a = norm(q.answer);
        var ok = a.indexOf(u) !== -1 || u.indexOf(a) !== -1;
        if (ok) state.correct++;
        state.answered++;
        inp.disabled = true;
        lock(card);
        feedback(card, ok, q.answer);
        score();
      });
      frow.appendChild(inp);
      frow.appendChild(btn);
      card.appendChild(frow);
    } else {
      var orow = el("div", "fill-row");
      var rbtn = el("button", "btn ghost", L.reveal);
      rbtn.type = "button";
      rbtn.addEventListener("click", function () {
        rbtn.disabled = true;
        var ma = el("div", "model-answer show");
        ma.appendChild(el("b", null, L.answer + ": "));
        ma.appendChild(document.createTextNode(q.answer || "—"));
        card.appendChild(ma);
      });
      orow.appendChild(rbtn);
      card.appendChild(orow);
    }
    host.appendChild(card);
  });

  retryEl.addEventListener("click", function () { location.reload(); });
})();
</script>
</body>
</html>`;
}

/** اسم ملف التحميل (عربي) */
export function studentPageFileName(title: string): string {
  const clean = (title || "مراجعة").replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return `صفحة التلميذ - ${clean}.html`;
}
