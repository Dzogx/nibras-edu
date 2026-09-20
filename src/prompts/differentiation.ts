import { PEDAGOGUE_SYSTEM, lessonContextText, type PromptSpec } from "./base";
import type { LessonMeta } from "@/schemas/lesson";

/* ============================================================
 * الفروق الفردية — توليد نسخة الدعم أو الإثراء من مورد قائم
 * الدعم: تبسيط وتقليص وتوجيه خطوة بخطوة للمتعثرين
 * الإثراء: تعميق وتحدي ومهام بحث للمتفوقين
 * ============================================================ */

export type DifferentiationVariant = "support" | "enrichment";

export const variantLabels: Record<DifferentiationVariant, { label: string; icon: string; desc: string }> = {
  support: {
    label: "نسخة الدعم",
    icon: "🧡",
    desc: "للمتعثرين: لغة مبسطة، عدد أقل، دعامات خطوة بخطوة",
  },
  enrichment: {
    label: "نسخة الإثراء",
    icon: "💜",
    desc: "للمتفوقين: أسئلة أعمق، مهام بحث، تحديات",
  },
};

/** تشخيص القسم الفعلي (من المصدر الموحد) — يُمرر للفروق الفردية عند توفر تصحيحات */
export interface DifferentiationDiagnosis {
  weakestLabel: string;
  weakCount: number;
  studentsCount: number;
  /** أسماء المتعثرين (للدعم) — الأستاذ يراها أصلًا في لوحة النتائج */
  weakStudents: string[];
  /** متوسطو الأداء (للإثراء) */
  strongStudents: string[];
}

export function buildDifferentiationPrompt(input: {
  meta: LessonMeta;
  variant: DifferentiationVariant;
  /** نوع المورد الأصلي: تقويم أو أنشطة */
  resourceType: "assessment" | "activities";
  /** محتوى المورد الأصلي (JSON) */
  baseContent: unknown;
  /** P4.4: تشخيص فعلي من التصحيحات المحفوظة — اختياري */
  diagnosis?: DifferentiationDiagnosis | null;
}): PromptSpec {
  const { variant, resourceType, baseContent, diagnosis } = input;
  const v = variantLabels[variant];

  /* P4.4: قسم التشخيص الفعلي — الفروق الفردية تُوجَّه بأرقام القسم الحقيقية */
  const diagnosisText = diagnosis
    ? `\n## تشخيص القسم الفعلي (من ${diagnosis.weakCount} متعثرًا من ${diagnosis.studentsCount} تلميذًا مصححًا):
- أضعف معيار ظهر في التصحيح: **${diagnosis.weakestLabel}** — ${
        variant === "support"
          ? "ركّز نسخة الدعم على تمارين تعالج هذا المعيار تحديدًا (لا مجرد تبسيط عام)"
          : "المتفوقون أتقنوا غيره — عمّق في هذا الجانب وارفع سقف التعبير عنه"
      }
- ${variant === "support" ? `المتعثرون (${diagnosis.weakCount}): ${diagnosis.weakStudents.slice(0, 12).join("، ")}` : `مؤهلون للإثراء (${diagnosis.strongStudents.length}): ${diagnosis.strongStudents.slice(0, 12).join("، ")}`}
\n`
    : "";

  const guidance =
    variant === "support"
      ? `## قواعد نسخة الدعم (للمتعثرين):
1. بسّط اللغة: جمل قصيرة، مفردات مألوفة، وترجم المصطلح الصعب بين قوسين
2. قلّص العدد إلى النصف تقريبًا، واحتفظ بالأسئلة الجوهرية فقط
3. أضف دعامة (scaffolding) قبل كل سؤال: تذكير بالمفهوم أو مثال محلول قصير
4. اجعل الأسئلة موجهة خطوة بخطوة (سؤال واحد = خطوة واحدة)
5. في الوضعية الإدماجية: قسّمها إلى أسئلة صغيرة متدرجة بدل مهمة واحدة كبيرة
6. خفّض النقاط المطلوبة للعلامة الكلية وأعد توزيعها على الأسئلة المبسطة
7. الشكل نفسه (نفس بنية JSON) لكن أسهل وأوضح وأرحم`
      : `## قواعد نسخة الإثراء (للمتفوقين):
1. عمّق الأسئلة: من التذكر والفهم إلى التحليل والتركيب والتقويم النقدي (بلوم العليا)
2. أضف وضعية تحدٍّ إضافية تربط الدرس بقضية معاصرة (بيئة، تنمية، مواطنة)
3. أدرج مهمة بحث قصيرة: مصدر يبحث فيه التلميذ بنفسه ويستخرج منه معطيات
4. اجعل السندات أغنى: معطيات إحصائية أزيد، وثائق أعقد قليلًا
5. اطلب التعليل والمقارنة والموقف المعلل — لا الاسترجاع
6. الشكل نفسه (نفس بنية JSON) لكن أعمق وأثري وأشمل`;

  const typeNote =
    resourceType === "assessment"
      ? "أعد بنية JSON لتقويم (kind, title, instructions, durationMin, totalPoints, questions[]) بنفس أنواع الأسئلة المسموحة، مع الاحتفاظ بالسند document حيث يلزم."
      : "أعد بنية JSON للأنشطة (items[]) بنفس البنية: title, type, durationMin, difficulty, description, instructions[], materials[].";

  return {
    system: PEDAGOGUE_SYSTEM,
    version: `differentiation-v1-${variant}`,
    user: `أعد صياغة ${resourceType === "assessment" ? "التقويم" : "الأنشطة"} التالي إلى **${v.label}** وفق الفروق الفردية.

السياق:
${lessonContextText(input.meta)}
${diagnosisText}
${guidance}

## المورد الأصلي (النسخة العادية):
${JSON.stringify(baseContent).slice(0, 6000)}

## المطلوب:
${typeNote}
اجعل العنوان يبدأ بـ«${v.label}:» ثم العنوان الأصلي، والتعليمات تشير إلى الفئة المستهدفة بلطف مهني (بلا وسم «ضعيف» أو «متفوق» أمام التلاميذ).`,
  };
}
