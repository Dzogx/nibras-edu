import { z } from "zod";
import { generationMetaSchema, approvalSchema } from "./common";

/* ============================================================
 * الوضعية التعليمية التعلمية — وضعية-مشكلة ذات معنى مرتبطة بالدرس
 * تُخزَّن موردًا من نوع activities مع وسم docType داخل المحتوى
 * (لا يتطلب أي تغيير في قاعدة البيانات).
 * البنية وفق مواصفة learning_situation في محرك المواصفات:
 *   السياق + المشكلة/السند + التعليمة + الإنتاج المنتظر
 * ============================================================ */

export const learningSituationContentSchema = z.object({
  /** وسم النوع — يميز الوضعية التعليمية عن الأنشطة العادية */
  docType: z.literal("learning_situation"),
  title: z.string().min(3, "عنوان الوضعية مطلوب"),
  /** السياق: واقع المتعلم (≤ 5 أسطر وفق المواصفة) */
  context: z.string().min(30, "السياق قصير جدًا — يجب أن يكون من واقع المتعلم"),
  /** المشكلة/السند الدافع للتعلم */
  problem: z.string().min(20, "المشكلة أو السند مطلوب"),
  /** التعليمة: فعل إجرائي واضح */
  instruction: z.string().min(15, "التعليمة الإجرائية مطلوبة"),
  /** الإنتاج المنتظر من المتعلم */
  expectedOutput: z.string().min(10, "الإنتاج المنتظر مطلوب"),
  /**
   * P8.1: عناصر المنتوج المقترح — المنتوج في المنهاج الجزائري
   * ليس نصًا واحدًا بل عناصر قابلة للتقويم كل عنصر على حدة
   * (جدول معطيات + فقرة تحليلية + خريطة مبسطة…)
   */
  productElements: z.array(z.string()).default([]),
  /**
   * P8.1: سياق الجدول الأسبوعي — القسم واليوم والحصة
   * يُستنتج تلقائيًا من الجدول عند التوليد إن وُجدت حصة مطابقة
   */
  timetableContext: z
    .object({
      section: z.string().default(""),
      day: z.string().default(""),
      timeSlot: z.string().default(""),
    })
    .optional(),
  /** الأهداف المستهدفة (من مذكرة الدرس عبر السلسلة) */
  objectives: z.array(z.string()).default([]),
  /** الكفاءة المستهدفة */
  competency: z.string().default(""),
  /** الزمن المتوقع */
  durationMin: z.coerce.number().int().min(5).max(120).default(30),
  /** معايير النجاح */
  successCriteria: z.array(z.string()).default([]),
  approval: approvalSchema.optional(),
  meta_info: generationMetaSchema,
});
export type LearningSituationContent = z.infer<typeof learningSituationContentSchema>;
