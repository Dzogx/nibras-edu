/* ============================================================
 * خطّاف الافتتاح — جملة تفتح بها الحصة (حتمية، بلا ذكاء)
 * ------------------------------------------------------------
 * إن كان في تقويم الدرس سؤالٌ استفهامي نُقدّمه كما هو؛ وإلا
 * صغنا خطّافًا من أول مفهومين: «لو غاب زميلك أسبوعًا…».
 * تُوسم دائمًا كمقترح من نبراس لا كنص رسمي.
 * ============================================================ */

export function openingHook(content: unknown): string {
  const c = (content ?? {}) as Record<string, unknown>;
  const evalFormative = (c.evaluation as { formative?: unknown } | undefined)?.formative;
  const questions: string[] = [
    ...(Array.isArray(evalFormative) ? (evalFormative as string[]) : []),
    ...(Array.isArray(c.promptingQuestions) ? (c.promptingQuestions as string[]) : []),
  ];
  const interrogative = questions.find((q) => /[؟?]/.test(q));
  if (interrogative) return interrogative.trim().slice(0, 140);
  const terms: string[] = (Array.isArray(c.keyTerms) ? (c.keyTerms as { term?: unknown }[]) : [])
    .map((t) => String(t?.term ?? ""))
    .filter(Boolean);
  const a = terms[0] ?? "المفهوم الأول";
  const b = terms[1] ?? "المفهوم الثاني";
  return `لو غاب زميلك أسبوعًا كاملًا، كيف تشرح له في دقيقتين الفرق بين «${a}» و«${b}» بمثال من محيطكم؟`;
}
