import { PEDAGOGUE_SYSTEM, lessonContextText, socialStudiesGuidance, type PromptSpec } from "./base";
import type { LessonMeta } from "@/schemas/lesson";

/* ============================================================
 * مولّد مذكرة المعالجة البيداغوجية
 * يقرأ التشخيص الحقيقي من تصحيحات الأستاذ المحفوظة (ذاكرة القسم)
 * ويبني مذكرة علاج رسمية كاملة تستهدف أضعف معيار تحديدًا.
 * ============================================================ */

export interface RemediationDiagnosis {
  /** عدد الأوراق المصححة */
  count: number;
  /** متوسط العلامة الكاملة للتقييم */
  avgMaxPoints: number;
  /** متوسطات المعايير الأربعة (من نقاطها، والمتاح لكل معيار = المجموع ÷ 4) */
  criteriaAvgs: { key: string; label: string; avg: number; max: number }[];
  /** أضعف معيار (تسميته العربية) */
  weakest: string;
  /** المتعثرون: تحت نصف العلامة */
  weakCount: number;
  /** أقوى الملاحظات من التغذية الراجعة (بلا أسماء) */
  notes: string[];
  /** عنوان التقييم المصحَّح */
  assessmentTitle: string;
}

export interface RemediationContext {
  meta: LessonMeta;
  diagnosis: RemediationDiagnosis;
  /** المفاهيم المدروسة (من المذكرة الأصلية إن وُجدت) */
  keyTerms: { term: string; definition: string }[];
  /** كفاءة الدرس الأصلية */
  competencyTarget: string;
  /** أسئلة التقييم المصحَّح (نص + إجابة نموذجية) */
  questions: { text: string; answer: string; points: number }[];
}

export function buildRemediationPrompt(input: RemediationContext): PromptSpec {
  const { meta, diagnosis } = input;
  const social = socialStudiesGuidance(meta.subject);
  const pct = (v: number) => Math.round(v);

  const criteriaText = diagnosis.criteriaAvgs
    .map(
      (c) =>
        `- ${c.label}: ${c.avg}/${c.max} (${pct((c.avg / (c.max || 1)) * 100)}%)${
          c.label.startsWith(diagnosis.weakest) ? " ← **الأضعف**" : ""
        }`,
    )
    .join("\n");

  const notesText =
    diagnosis.notes.length > 0
      ? `\n- ملاحظات تكررت في التغذية الراجعة على الأوراق:\n${diagnosis.notes
          .map((n) => `  - «${n}»`)
          .join("\n")}`
      : "";

  const keyTermsText =
    input.keyTerms.length > 0
      ? `\n## المفاهيم كما دُرِّست في الوضعية (المذكرة الأصلية):\n${input.keyTerms
          .map((t) => `- ${t.term}: ${t.definition}`)
          .join("\n")}`
      : "";

  const questionsText =
    input.questions.length > 0
      ? `\n## أسئلة التقييم الذي شُخِّص على أثرها (مصدر التمارين العلاجية — لا تكررها حرفيًا بل صمّم تمارين مكافئة):\n${input.questions
          .map((q, i) => `${i + 1}. ${q.text}${q.answer ? ` (الإجابة النموذجية: ${q.answer.slice(0, 140)})` : ""}`)
          .join("\n")}`
      : "";

  return {
    system: PEDAGOGUE_SYSTEM,
    version: "remediation-v1",
    user: `أنشئ **مذكرة معالجة بيداغوجية** لوضعية دُرِّست وصُحِّحت تقويماتها — تعالج التعثر المُشخَّص فعليًا في هذا القسم.

سياق الوضعية الأصلية:
${lessonContextText(meta)}${social}

## التشخيص البيداغوجي (من تصحيحات حقيقية محفوظة لهذا الدرس):
- الأوراق المصححة: ${diagnosis.count}
- التقييم المصحَّح: «${diagnosis.assessmentTitle}» على ${Math.round(diagnosis.avgMaxPoints)} نقطة
- متوسطات المعايير الأربعة:
${criteriaText}
- **أضعف معيار عند القسم: ${diagnosis.weakest}** ← المعالجة تركّز عليه أساسًا دون إهمال البقية
- المتعثرون (تحت نصف العلامة): ${diagnosis.weakCount} من ${diagnosis.count}${
    diagnosis.count > 0 ? ` (${pct((diagnosis.weakCount / diagnosis.count) * 100)}%)` : ""
  } — لا تذكر أسماء التلاميذ في المذكرة إطلاقًا (المجموعات تُشكَّل في القسم)${notesText}
${keyTermsText}
${questionsText}

الكفاءة المستهدفة (كما في المذكرة الأصلية): ${input.competencyTarget || "استنتجها من الوضعية"}

## بنية مذكرة المعالجة — نفس بنية المذكرة الرسمية بمحتوى علاجي:
أعد JSON بهذه الحقول حرفيًا:
- meta: نسخ من سياق الوضعية أعلاه مع تعديل title إلى «معالجة — {العنوان الأصلي}» وdurationMin = ${Math.min(meta.durationMin || 55, 55)} وsequence إلى «مذكرة معالجة»
- objectives: أهداف علاجية دقيقة (2-3 كحد أقصى) تستهدف **${diagnosis.weakest}** تحديدًا — تبدأ بـ«أن يعالج المتعثر…» / «أن يصحح…»
- competency: كما في الأصل مع components تشير إلى المركب المتعثر
- prerequisites: المكتسبات القبلية المتعثرة التي ظهرت في التشخيص
- materials: وسائل العلاج (نماذج مصححة، بطاقات، السبورة…)
- teachingMethods: منها العمل بالمجموعات ودعم الأقران
- phases[]: خمس مراحل بهذا الترتيب: (1) وضعية انطلاق علاجية قصيرة تعيد الثقة بلا إحراج (2) تذكير سريع بالمفاهيم المتعثرة (3) نشاط تصحيحي بعمل المجموعات: متعثرون + متفوقون مساعدون (4) تمارين إعادة الاستثمار المكافئة للتقييم المصحَّح (5) تقويم العلاج — كل مرحلة بحقولها الكاملة { title, durationMin, teacherRole, learnerRole, activity, tools[], assessment } ومجموع durationMin يساوي المدة بالضبط
- dailyMemo (إلزامي): { competencyComponent: المركب المتعثر, product: المنتوج العلاجي المتوقع (مثل: ورقة تصحيح مؤشرات الخطأ), entrySituation: وضعية علاجية بسيطة من واقع القسم تعيد الدافعية وتنتهي بطلب مساعدة, partialSituations: [], instructions: 2-3 تعليمات علاجية متدرجة { text: فعل إجرائي علاجي, sources: السند, knowledge: المضامين المعرفية للعلاج, concepts: المفاهيم المتعثرة, indicators: مؤشر التجاوز }, integrationSituation: وضعية إدماج مكافئة للتقييم المصحَّح لكن مبسطة درجة }
- assessment: خطة تقويم العلاج (كيف نتحقق من زوال التعثر)
- summary: سطر «علاج مستهدف لـ{weakest} لدى N متعثر…»
- keyTerms: المفاهيم المتعثرة بتعريفات مبسطة (3-5)

## قواعد صارمة:
1. لا أسماء تلاميذ في أي حقل — استخدام «المتعثرون/المجموعة» فقط.
2. لغة تشجيعية تحفظ الكرامة: العلاج فرصة لا عقاب.
3. كل نشاط علاجي يستهدف ${diagnosis.weakest} صراحة.
4. تمارين إعادة الاستثمار مكافئة لأسئلة التقييم أعلاه (نفس البنية، مستوى أبسط درجة).
5. bloom من: remember/understand/apply/analyze/synthesize/evaluate — أهداف العلاج غالبًا understand/apply.`,
  };
}
