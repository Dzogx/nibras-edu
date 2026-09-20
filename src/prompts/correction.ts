import { z } from "zod";
import { PEDAGOGUE_SYSTEM, type PromptSpec } from "./base";
import type { LessonMeta } from "@/schemas/lesson";

/* ============================================================
 * مساعد التصحيح — تقويم إجابة تلميذ بالمعايير الرسمية الأربعة
 * (الوجاهة، الاستعمال السليم لأدوات المادة، الانسجام، الإتقان)
 * الحكم النهائي للأستاذ — المساعد يقترح فقط
 * ============================================================ */

export const correctionResultSchemaShape = {
  /** الوجاهة: هل الإجابة مناسبة للوضعية؟ (من نقاط الوضعية) */
  relevanceScore: z_number(),
  relevanceNote: z_string(),
  /** الاستعمال السليم لأدوات المادة */
  toolsScore: z_number(),
  toolsNote: z_string(),
  /** الانسجام: التسلسل والمنطق واللغة */
  coherenceScore: z_number(),
  coherenceNote: z_string(),
  /** الإتقان: الاكتمال والشكل */
  masteryScore: z_number(),
  masteryNote: z_string(),
  totalScore: z_number(),
  /** جملة ملاحظة عامة كتبت بلغة تربوية مشجعة */
  feedback: z_string(),
  strengths: z_array(z_string()),
  improvements: z_array(z_string()),
  /** اقتراح علامة نهائية (خاصة، لا تُعرض للتلميذ) */
  teacherPrivateNote: z_string(),
  /**
   * P4.4: علامة كل وضعية/سؤال على حدة (تشخيصي) —
   * اختياري للتوافق الخلفي؛ يُوحَّد حتميًا بعد المزود.
   */
  questionScores: z
    .array(
      z.object({
        index: z.coerce.number().int().min(1),
        score: z.coerce.number().min(0),
        max: z.coerce.number().min(0.5),
      }),
    )
    .optional(),
};

// أدوات Zod مصغرة محليًا
function z_number() {
  return z.coerce.number().min(0);
}
function z_string() {
  return z.string().default("");
}
function z_array(item: z.ZodTypeAny) {
  return z.array(item).default([]);
}

export const correctionResultSchema = z.object(correctionResultSchemaShape);
export type CorrectionResult = z.infer<typeof correctionResultSchema>;

export interface CorrectionRecord {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  studentName: string;
  maxPoints: number;
  variant?: "support" | "enrichment";
  result: CorrectionResult;
  answerExcerpt?: string;
  createdAt: string;
  /** مخرجات عقد التوليد: هل اجتاز التقدير التحقق الحتمي للعلامات؟ */
  validation?: { passed: boolean; issues: string[]; score: number };
  /** مصدر التقدير (مزود/نموذج/محلي) وحالة مطابقة الدرس */
  provenance?: {
    sourceTitle: string;
    sourceFile: string;
    sourceLocation: string;
    matchingStatus: "confirmed" | "probable_needs_review" | "unmatched";
    confidence: number;
    generatedAt?: string;
    generator?: string;
    model?: string;
  };
}

export function buildCorrectionPrompt(input: {
  meta: LessonMeta;
  assessmentTitle: string;
  maxPoints: number;
  /** أسئلة التقويم مع إجاباتها النموذجية */
  questions: { text: string; answer: string; points: number; document?: string }[];
  studentName: string;
  studentAnswer: string;
  hasPhoto: boolean;
}): PromptSpec {
  const { meta, assessmentTitle, maxPoints, questions, studentName, studentAnswer, hasPhoto } = input;

  // توزيع نقاط المعايير الأربعة على العلامة الكلية (المرجع الرسمي)
  const q = maxPoints / 4;

  const questionsText = questions
    .map(
      (qu, i) =>
        `السؤال ${i + 1} (${qu.points} ن): ${qu.text}\nالإجابة النموذجية: ${qu.answer || "—"}`,
    )
    .join("\n\n");

  return {
    system: `${PEDAGOGUE_SYSTEM}

أنت مصحح تربوي خبير في تقويم الكفاءات بالمعايير — تقترح فقط، والأستاذ صاحب الحكم النهائي.`,
    version: "correction-v1",
    user: `قيّم إجابة التلميذ التالية بالمعايير الرسمية الأربعة.

## السياق:
المادة: ${meta.subject} — المستوى: ${meta.level} — الوضعية: ${meta.title}
التقويم: ${assessmentTitle} — العلامة الكلية: ${maxPoints} نقطة

## أسئلة التقويم وإجاباتها النموذجية:
${questionsText}

## إجابة التلميذ (الاسم: ${studentName}):
${hasPhoto ? "[الإجابة في الصورة المرفقة — اقرأها بدقة وقيّمها]" : ""}
«${studentAnswer}»

## المعايير الأربعة وتوزيع النقاط (من ${maxPoints}):
1. الوجاهة (فهم التعليمة ومطابقة الإجابة للمطلوب): من ${round2(q)} ن
2. الاستعمال السليم لأدوات المادة (المصطلحات، الوثائق، الأدوات): من ${round2(q)} ن
3. الانسجام (تسلسل منطقي، لغة سليمة): من ${round2(q)} ن
4. الإتقان (اكتمال، شكل، دقة): من ${round2(q)} ن

أعد JSON:
{
  "relevanceScore": عدد, "relevanceNote": "ملاحظة موجزة",
  "toolsScore": عدد, "toolsNote": "ملاحظة",
  "coherenceScore": عدد, "coherenceNote": "ملاحظة",
  "masteryScore": عدد, "masteryNote": "ملاحظة",
  "totalScore": المجموع,
  "feedback": "فقرة ملاحظة عامة بلغة تربوية مشجعة ومحددة — تخاطب التلميذ باسمه",
  "strengths": ["نقطة قوة 1", "نقطة قوة 2"],
  "improvements": ["جانب للتحسين 1", "جانب للتحسين 2"],
  "teacherPrivateNote": "ملاحظة خاصة للأستاذ فقط: ما الذي يبدو أن التلميذ لم يتقنه تحديدًا؟",
  "questionScores": [{"index": 1, "score": علامة الوضعية1, "max": نقاطها}, {"index": 2, "score": علامة الوضعية2, "max": نقاطها}]
}

أضف "questionScores": علامة جزئية لكل وضعية/سؤال من أسئلة التقويم أعلاه (index يبدأ من 1 بترتيبها، لا تتجاوز نقاطها) — هي تشخيصية وتساعد الأستاذ على معرفة الوضعية التي تعثر فيها التلميذ تحديدًا.

كن عادلًا ومشجعًا: ابدأ من نقاط القوة، وحدد الخلل بدقة (معيار بعينه)، ولا تعط أصفارًا جزافًا — نصف نقطة للتلميذ الذي حاول.`,
  };
}

function round2(n: number): number {
  return Math.round(n * 2) / 2;
}
