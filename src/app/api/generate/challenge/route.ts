import { checkRateLimit } from "@/lib/rate-limit";
import { handleRoute, ok, fail, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { runDocumentGenerator } from "@/services/generator-pipeline";
import { z } from "zod";
import { logger } from "@/lib/logger";
import type { LessonPlanContent } from "@/schemas/lesson";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/* ============================================================
 * وضعية التحدي — وضعية أصعب من آخر ما دُرِّس، تُشارك مع التلاميذ
 * عبر صفحة HTML مستقلة بروح المنافسة (اختبار ذاتي التصحيح).
 * ============================================================ */

const bodySchema = z.object({
  lessonId: z.string().min(1),
});

const challengeSchema = z.object({
  title: z.string(),
  situation: z.string(),
  hint: z.string(),
  questions: z.array(
    z.object({
      text: z.string(),
      options: z.array(z.string()).default([]),
      correctIndex: z.number().int().min(0).optional(),
      answer: z.string().optional(),
      type: z.enum(["mcq", "open"]),
    }),
  ).default([]),
});

export type ChallengeContent = z.infer<typeof challengeSchema>;

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    /* حارس الحصص المجانية — حماية من الاستنزاف لا من الاستعمال */
    const limited = checkRateLimit(`gen:chal:${user.id}`, 12, 3600000);
    if (!limited.allowed) {
      const minutes = Math.ceil(limited.resetInMs / 60000);
      return fail(`بلغت حد تحديات التلاميذ لهذه الساعة (${minutes} دقيقة متبقية) — حصص الذكاء المجانية مشتركة بين الأساتذة، والحد يحميها للجميع.`, "RATE_LIMITED", 429);
    }

    const body = await parseBody(request, bodySchema);

    const repo = await getRepository();
    const lesson = await repo.getLesson(user.id, body.lessonId);
    if (!lesson) return fail("الدرس غير موجود.", "NOT_FOUND", 404);

    const resources = await repo.listResources(user.id, { lessonId: body.lessonId });
    const planResource = resources.find((r) => r.type === "lesson_plan");
    if (!planResource) {
      return fail("لا مذكرة لهذا الدرس — ولّد الحزمة أولًا.", "BAD_REQUEST", 400);
    }
    const plan = planResource.content as LessonPlanContent;

    const system = `أنت أستاذ اجتماعيات جزائري مبدع في تصميم وضعيات التحدي للتلاميذ المتوسطين.
الوضعية يجب أن تكون أصعب من وضعية الحصة العادية — بروح المسابقة والتحدي —
لكن في حدود ما دُرِّس (لا مفاهيم خارج الدرس).
كل سؤال بثلاثة خيارات (MCQ) أو سؤال مفتوح بإجابة نموذجية قصيرة.`;

    const prompt = `## الدرس المُدرَّس:
${plan.meta.title} — ${plan.meta.subject} — ${plan.meta.level}

## الوضعية الأصلية:
${plan.dailyMemo?.entrySituation ?? ""}

## المفاهيم الأساسية:
${plan.keyTerms.map((t) => t.term).join("، ")}

## أُطلق التحدي (JSON صارم):
{
  "title": "عنوان التحدي بروح المنافسة (مثال: تحدَّ تلميذ 4/1 — هل تستطيع ربط موقع الجزائر بمناخك؟)",
  "situation": "وضعية تحدٍ أصعب من الأصلية — من واقع التلميذ اليومي",
  "hint": "تلميح واحد يوجه بلا أن يحل",
  "questions": [
    { "type": "mcq", "text": "السؤال", "options": ["أ", "ب", "ج"], "correctIndex": 0 },
    { "type": "open", "text": "سؤال مفتوح", "answer": "الإجابة النموذجية الموجزة" }
  ]
}`;

    try {
      /* وضعية التحدي عبر عقد التوليد الموحد — سياق + مواصفة + تحقق + مصدر */
      const run = await runDocumentGenerator({
        task: "assessment",
        documentType: "challenge",
        prompt: { system, user: prompt, version: "challenge-v2" },
        schema: challengeSchema,
        input: { lessonId: body.lessonId },
        userId: user.id,
        anchor: {
          level: (plan.meta as { level?: string }).level ?? "",
          subject: (plan.meta as { subject?: string }).subject ?? "",
          lessonTitle: (plan.meta as { sequence?: string; title?: string }).sequence || (plan.meta as { title?: string }).title || "",
          segment: (plan.meta as { unit?: string }).unit,
        },
      });

      /* توليد صفحة HTML مستقلة بروح المنافسة */
      const challenge = run.data as ChallengeContent;
      const html = buildChallengeHtml(challenge, lesson.title, plan.meta.subject, plan.meta.level);
      return ok({
        challenge: { ...challenge, provenance: run.provenance, ...(run.validation.passed ? {} : { needsReview: true, validationIssues: run.validation.issues }) },
        html,
      });
    } catch (error) {
      logger.error("challenge generation failed", {
        message: error instanceof Error ? error.message : String(error),
      });
      return fail("تعذّر توليد التحدي — المحرك مشغول. أعد المحاولة.", "CHALLENGE_FAILED", 502);
    }
  });
}

function buildChallengeHtml(
  c: ChallengeContent,
  lessonTitle: string,
  subject: string,
  level: string,
): string {
  const questionsHtml = c.questions
    .map((q, i) => {
      if (q.type === "mcq" && q.options.length > 0) {
        const options = q.options
          .map(
            (opt, j) =>
              `<button class="opt" data-q="${i}" data-correct="${q.correctIndex === j}" onclick="check(this)">${opt}</button>`,
          )
          .join("");
        return `<div class="q-block"><p class="q-text">${i + 1}. ${q.text}</p><div class="opts">${options}</div><p class="feedback" id="fb-${i}"></p></div>`;
      }
      return `<div class="q-block"><p class="q-text">${i + 1}. ${q.text}</p><details class="reveal"><summary>اكشف الإجابة 👁️</summary><p class="ans">${q.answer ?? "—"}</p></details></div>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>⚡ ${c.title}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',Tahoma,sans-serif;background:#0f172a;color:#f8fafc;padding:20px;min-height:100vh}
.wrap{max-width:520px;margin:0 auto}
.hero{text-align:center;padding:30px 15px;border-radius:20px;background:linear-gradient(135deg,#1f7060,#c9a227);margin-bottom:20px;box-shadow:0 10px 30px rgba(26,92,79,.3)}
.hero h1{font-size:1.3rem;text-shadow:0 2px 4px rgba(0,0,0,.3)}
.hero p{font-size:.85rem;margin-top:8px;opacity:.9}
.badge{display:inline-block;background:#fff;color:#174a41;padding:3px 14px;border-radius:99px;font-size:.75rem;font-weight:800;margin-top:10px}
.situation{background:#1e293b;border-radius:16px;padding:18px;margin-bottom:20px;border-left:4px solid #c9a227;font-size:.9rem;line-height:1.8}
.hint{background:#334155;border-radius:12px;padding:12px 16px;margin-bottom:20px;font-size:.8rem;color:#94a3b8}
.hint b{color:#fbbf24}
.q-block{background:#1e293b;border-radius:16px;padding:16px;margin-bottom:14px}
.q-text{font-size:.9rem;font-weight:600;margin-bottom:12px}
.opts{display:grid;gap:8px}
.opt{background:#334155;border:2px solid #475569;color:#e2e8f0;padding:12px 16px;border-radius:12px;font-size:.85rem;font-family:inherit;cursor:pointer;text-align:right;transition:all .3s}
.opt:hover{border-color:#1f7060;background:#0c4a6e20}
.opt.correct{border-color:#10b981;background:#064e3b;color:#a7f3d0}
.opt.wrong{border-color:#ef4444;background:#450a0a;color:#fca5a5}
.feedback{margin-top:8px;font-size:.8rem;display:none}
.feedback.show{display:block}
.feedback.ok{color:#34d399}
.feedback.no{color:#f87171}
.reveal{margin-top:10px}
.reveal summary{cursor:pointer;color:#fbbf24;font-size:.8rem;font-weight:700}
.reveal .ans{margin-top:8px;padding:10px;background:#334155;border-radius:8px;font-size:.82rem;color:#a5f3fc}
.score{position:sticky;bottom:15px;background:linear-gradient(135deg,#1f7060,#174a41);border-radius:16px;padding:15px;text-align:center;font-size:1rem;font-weight:800;box-shadow:0 6px 20px rgba(26,92,79,.4);display:none}
.footer{text-align:center;padding:20px;font-size:.7rem;color:#64748b}
.footer b{color:#1f7060}
</style>
</head>
<body>
<div class="wrap">
<div class="hero">
<h1>⚡ ${c.title}</h1>
<p>${subject} · ${level}</p>
<span class="badge">من درس: ${lessonTitle}</span>
</div>
<div class="situation">🎯 ${c.situation}</div>
<div class="hint">💡 <b>تلميح:</b> ${c.hint}</div>
${questionsHtml}
<div class="score" id="score"></div>
<div class="footer">نبراس — <b>nibras-edu.vercel.app</b> · شارك التحدي مع زملائك 🌿</div>
</div>
<script>
var score = 0, total = ${c.questions.length};
function check(btn) {
  var q = btn.dataset.q, isCorrect = btn.dataset.correct === "true";
  var block = btn.closest(".q-block");
  var opts = block.querySelectorAll(".opt");
  opts.forEach(function(o) { o.disabled = true; });
  if (isCorrect) {
    btn.classList.add("correct");
    score++;
    showFeedback(q, "✓ إجابة صحيحة! أحسنت 🎉", true);
  } else {
    btn.classList.add("wrong");
    opts.forEach(function(o) { if (o.dataset.correct === "true") o.classList.add("correct"); });
    showFeedback(q, "✗ الإجابة الصحيحة ظهرت بالأخضر", false);
  }
  var el = document.getElementById("score");
  el.style.display = "block";
  el.textContent = "النتيجة: " + score + " / " + total + (score === total ? " — تحدٍ مكتمل! 🏆" : "");
}
function showFeedback(q, text, ok) {
  var fb = document.getElementById("fb-" + q);
  if (fb) { fb.textContent = text; fb.className = "feedback show " + (ok ? "ok" : "no"); }
}
</script>
</body>
</html>`;
}
