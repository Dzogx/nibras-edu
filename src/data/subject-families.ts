/**
 * عائلات المواد — تكييف الواجهة والتوليد حسب طبيعة المادة.
 * الاجتماعيات (تاريخ/جغرافيا/مدنية): تنظيم بالمقاطع والوضعيات لا بالوحدات.
 */

const SOCIAL_PATTERN = /تاريخ|جغراف|مدني|اجتماعي/i;

/** هل المادة من عائلة الاجتماعيات؟ */
export function isSocialStudies(subject: string | undefined | null): boolean {
  if (!subject) return false;
  return SOCIAL_PATTERN.test(subject);
}

/** المقاطع المعيارية الثلاثة في مخططات الاجتماعيات */
export const SOCIAL_SEGMENTS = ["المقطع الأول", "المقطع الثاني", "المقطع الثالث"] as const;

export type SituationType = "learning" | "integration";

export const situationTypeLabels: Record<SituationType, string> = {
  learning: "وضعية تعليمية تعلمية",
  integration: "وضعية إدماج كلي",
};

/** تسميات متكيفة حسب عائلة المادة */
export function fieldLabelsFor(subject: string | undefined | null) {
  const social = isSocialStudies(subject);
  return {
    unit: social ? "المقطع" : "الوحدة",
    unitPlaceholder: social ? "اختر المقطع…" : "اختر الوحدة…",
    sequence: social ? "الوضعية (اختياري)" : "المقطع التعلمي",
    sequencePlaceholder: social ? "مثال: الوضعية الأولى" : "اختياري",
    title: social ? "عنوان الوضعية / الدرس" : "عنوان الدرس",
  };
}
