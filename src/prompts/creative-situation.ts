/**
 * الوضعيات المشكلة الإبداعية (قرار الأستاذ 2026-10-02):
 * المذكرة مرجعٌ للاستئناس لا نصٌّ للنسخ — النموذج يصمم الوضعية الانطلاقية
 * والجزئية من سياق الدرس (كفاءة، مفاهيم، سندات، مضامين، ولاية) إبداعًا أصيلًا.
 * حدود الإبداع: لا اختلاق أرقام/تواريخ رسمية خارج المضامين المعطاة.
 */
import { z } from "zod";
import type { LessonMeta } from "@/schemas/lesson";
import type { SituationExtended } from "@/schemas/curriculum";
import { compactSupports } from "@/services/kb-memo";

export const creativeSituationSchema = z.object({
  global: z.string().min(40, "الوضعية الانطلاقية قصيرة جدًا"),
  partial: z.string().min(30, "الوضعية الجزئية قصيرة جدًا"),
});
export type CreativeSituation = z.infer<typeof creativeSituationSchema>;

export function buildCreativeSituationPrompt(
  meta: LessonMeta,
  kb: SituationExtended,
): { system: string; user: string; version: string } {
  const knowledge = Object.values(kb.instructions ?? {})
    .map((i) => (typeof i === "string" ? i : (i as { knowledge?: string }).knowledge ?? ""))
    .join(" ")
    .slice(0, 700);
  const concepts = (kb.concepts ?? []).slice(0, 8).join("، ");
  const supports = compactSupports(kb.supports) || "سندات من نوع الصور/النصوص/الخرائط";
  const memoGlobal = kb.problemSituation?.global ?? "";
  const memoPartial = kb.problemSituation?.partial ?? "";
  return {
    version: "1",
    system:
      "أنت خبير ديداكتيك جزائري في مادة الاجتماعيات، تصمم وضعيات مشكلة وفق المقاربة بالكفاءات. " +
      "الوضعية الانطلاقية: سياق من حياة المتعلم الحقيقية (المدرسة، الحي، الولاية، الإعلام، الأسرة) يولد خللًا معرفيًا أو تساؤلًا مشروعًا، وينتهي بسؤال مفتوح منسجم مع أفعال التعليمات. " +
      "الوضعية الجزئية: سياق فرعي أضيق يمهّد لأول مرحلة تعلمية ويثير حاجة معرفية واحدة. " +
      "قواعد صارمة: لا تنسخ المثال المرجعي ولا تعيد صياغته بمرادفات فقط — ابنِ سياقًا جديدًا أصيلًا؛ " +
      "لا تخترع أرقامًا أو تواريخ أو أسماء رسمية غير واردة في المضامين المعطاة؛ أرقام غربية؛ عربية فصحى مناسبة للمستوى؛ " +
      "طول كل وضعية 60-110 كلمة؛ إن ذُكرت الولاية فاربط السياق بها.",
    user:
      `المستوى: ${meta.level} | المادة: ${meta.subject} | المقطع: ${meta.unit} | عنوان الوضعية: ${meta.title}\n` +
      `منطوق الكفاءة: ${kb.competency}\n` +
      `المفاهيم المستهدفة: ${concepts}\n` +
      `أنواع السندات المتاحة: ${supports}\n` +
      `خلاصة المضامين المعرفية (حدود الأرقام المسموحة): ${knowledge}\n` +
      (meta.region ? `ولاية المؤسسة: ${meta.region}\n` : "") +
      (meta.regionNotes ? `خصوصيات المحيط: ${meta.regionNotes}\n` : "") +
      `مثال مذكرة الميدان للاستئناس فقط — ممنوع نسخه: [أم: ${memoGlobal.slice(0, 300)} | جزئية: ${memoPartial.slice(0, 200)}]\n` +
      `أعد JSON بحقلين: global (الوضعية الانطلاقية)، partial (الوضعية الجزئية).`,
  };
}
