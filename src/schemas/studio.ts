import { z } from "zod";

/* ============================================================
 * استوديو نبراس — مخططات السيناريو والمونتاج
 * الفلسفة: نبراس مخرجُك ومركِّبك، وأدوات الفيديو المجانية
 * (Kling/Veo/Hailuo…) طاقم التصوير — أنت تلصق البرومبت فقط.
 * ============================================================ */

/** أصوات السرد — جزائرية أولًا */
export const STUDIO_VOICES = [
  { id: "ar-DZ-AminaNeural", label: "أمينة (جزائري — أنثوي)" },
  { id: "ar-DZ-IsmaelNeural", label: "إسماعيل (جزائري — ذكوري)" },
  { id: "ar-SA-ZariyahNeural", label: "زارية (سعودي — أنثوي)" },
  { id: "ar-EG-ShakirNeural", label: "شاكر (مصري — ذكوري)" },
] as const;

export const studioVoiceSchema = z.enum([
  "ar-DZ-AminaNeural",
  "ar-DZ-IsmaelNeural",
  "ar-SA-ZariyahNeural",
  "ar-EG-ShakirNeural",
]);
export type StudioVoice = z.infer<typeof studioVoiceSchema>;

/** نوع المشهد: بطاقة عنوان (تولد آليًا) أو مقطع مصوَّر (تولّده أنت) */
export const studioSceneKindSchema = z.enum(["title", "clip", "ending"]);
export type StudioSceneKind = z.infer<typeof studioSceneKindSchema>;

/** مشهد في سيناريو الاستوديو */
export const studioSceneSchema = z.object({
  id: z.string().min(1),
  kind: studioSceneKindSchema,
  /** عنوان المشهد (يظهر في البطاقة وقائمة المشاهد) */
  title: z.string().min(1).max(120),
  /** نص السرد العربي — يُنطق بصوت نبراس */
  narration: z.string().max(600),
  /** برومبت جاهز للنسخ إلى أداة الفيديو (إنجليزي — النماذج تفهمه أفضل) */
  promptEn: z.string().max(600).optional(),
  /** وصف عربي للمشهد المطلوب */
  promptAr: z.string().max(600).optional(),
  /** مدة تقديرية بالثواني */
  durationHint: z.number().int().min(3).max(20).default(8),
});
export type StudioScene = z.infer<typeof studioSceneSchema>;

/** السيناريو الكامل لدرس */
export const studioScenarioSchema = z.object({
  lessonId: z.string().min(1),
  lessonTitle: z.string().min(1),
  subject: z.string(),
  level: z.string(),
  /** توجيه أسلوب المشاهد حسب المادة */
  visualStyle: z.enum(["historical", "geographic", "civic", "generic"]),
  scenes: z.array(studioSceneSchema).min(2).max(14),
});
export type StudioScenario = z.infer<typeof studioScenarioSchema>;

/** مشهد في طلب المونتاج (من العميل) — المرئيات ملفات محلية */
export const composeSceneSchema = z.object({
  id: z.string().min(1),
  kind: studioSceneKindSchema,
  narration: z.string().max(600),
  /** true = استعمل صوت المقطع الأصلي بدل السرد */
  useOriginalAudio: z.boolean().default(false),
});
export type ComposeScene = z.infer<typeof composeSceneSchema>;
