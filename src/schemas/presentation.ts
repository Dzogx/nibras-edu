import { z } from "zod";
import { generationMetaSchema } from "./common";

/* ============================================================
 * العرض التقديمي — يُولَّد حتميًا من مذكرة الدرس القائمة
 * لا يُخزَّن كمورد مستقل (بلا جدول جديد) — يُبنى عند الطلب
 * ============================================================ */

export const slideTypeSchema = z.enum([
  "title",       // شريحة العنوان
  "competency",  // الكفاءة المستهدفة
  "objectives",  // الأهداف التعليمية
  "situation",   // الوضعية المشكلة
  "instructions", // تعليمات بناء التعلمات
  "phase",       // مرحلة من سير الحصة
  "keyterms",    // المصطلحات والمفاهيم
  "assessment",  // التقويم
  "homework",    // الواجب المنزلي
  "summary",     // الخلاصة
  "end",         // شريحة الختام
]);
export type SlideType = z.infer<typeof slideTypeSchema>;

export const slideSchema = z.object({
  type: slideTypeSchema,
  title: z.string().default(""),
  /** المحتوى الرئيسي (نص أو قائمة) */
  body: z.string().default(""),
  /** عناصر فرعية (أسئلة موجهة، منتوج منتظر…) */
  bullets: z.array(z.string()).default([]),
  /** ملاحظة سفلية (السند، الوسيلة…) */
  footer: z.string().default(""),
  /** رقم الشريحة */
  index: z.number().int().min(1),
});
export type Slide = z.infer<typeof slideSchema>;

export const presentationContentSchema = z.object({
  title: z.string().default(""),
  slides: z.array(slideSchema).min(1),
  meta_info: generationMetaSchema,
});
export type PresentationContent = z.infer<typeof presentationContentSchema>;
