/* ============================================================
 * وسم المعايير للتقويمات السابقة لميزة المعايير (2026-10-06)
 * ------------------------------------------------------------
 * قاعدة شفافة حتمية (لا ذكاء ولا اختلاق): تُسند كل سؤال بلا وسم
 * إلى معيار من معايير نبراس الأربعة بحسب أمارات لفظية/نوعية
 * مصرّحة أدناه، وتُعرض القاعدة للأستاذ في المحرر قبل التطبيق.
 * ============================================================ */

export type LegacyCriterion = "relevance" | "tools" | "coherence" | "mastery";

export const LEGACY_TAG_RULES: { criterion: LegacyCriterion; label: string; marks: string }[] = [
  {
    criterion: "relevance",
    label: "الوجاهة (فهم التعليمة)",
    marks: "سند/وثيقة/معطيات/مخطط/خريطة/جدول في نص السؤال أو سنده",
  },
  {
    criterion: "tools",
    label: "الاستعمال السليم لأدوات المادة",
    marks: "أفعال: احسب، قِس، ارسم، حدّد على، استخرج، معدّل، نسبة، مساحة، طول",
  },
  {
    criterion: "coherence",
    label: "الانسجام (التسلسل واللغة)",
    marks: "أفعال: قارن، علّل، فسّر، اربط، صنّف، رتّب، العلاقة، بسبب",
  },
  {
    criterion: "mastery",
    label: "الإتقان (الاكتمال والشكل)",
    marks: "ما عدا ذلك: تعريف، ذكر، تعداد، شرح — اكتمال المعرفي",
  },
];

const RE_TOOLS = /(احسب|ق[ِيي]س|ارسم|حد[ّدద]+ على|استخرج|معد[ّلل]|نسبة|مساحة|طول|مقدار)/;
const RE_COHERENCE = /(قارن|عل[ّلل]|فس[ّرر]|اربط|صن[ّفف]|رت[ّبب]|العلاقة|بسبب|لماذا)/;
const RE_RELEVANCE = /(وثيقة|سند|معطيات|مخطط|خريطة|جدول|نص|الشكل أدناه|المستند)/;

export function legacyCriterionFor(q: { text?: string; question?: string; document?: string; type?: string }): LegacyCriterion {
  const blob = `${q.text ?? ""} ${q.question ?? ""} ${q.document ?? ""}`;
  if (RE_TOOLS.test(blob)) return "tools";
  if (RE_COHERENCE.test(blob)) return "coherence";
  if (RE_RELEVANCE.test(blob)) return "relevance";
  return "mastery";
}
