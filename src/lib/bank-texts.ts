/* ============================================================
 * بنك نصوص السندات — نصوص مرجعية يلصقها الأستاذ مرة
 * وتُحقن تلقائيًا في توليد المذكرات والتقويمات المتوافقة.
 * ============================================================ */

export interface BankText {
  id: string;
  title: string;
  level: string;
  subject: string;
  text: string;
  source?: string | null;
}

/** أقصى طول للنص الواحد عند الحقن (يقيّد حجم التوجيه) */
const MAX_TEXT_CHARS = 3000;
/** أقصى عدد نصوص تُحقن في توليد واحد */
const MAX_DOCS = 2;

const normalizeLevel = (s: string) =>
  (s ?? "")
    .replace(/السنة\s*/g, "")
    .replace(/\s*متوسط/g, "")
    .replace(/1AM|الأولى/g, "1")
    .replace(/2AM|الثانية/g, "2")
    .replace(/3AM|الثالثة/g, "3")
    .replace(/4AM|الرابعة/g, "4")
    .trim();

const words = (s: string) =>
  (s ?? "")
    .replace(/[^\u0600-\u06FF\sA-Za-z0-9]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);

/** درجة الملاءمة: تطابق المستوى والمادة + تقاطع كلمات العنوان مع الوضعية */
function score(doc: BankText, level: string, subject: string, situationTitle: string): number {
  let score = 0;
  if (doc.level && normalizeLevel(doc.level) === normalizeLevel(level)) score += 5;
  if (doc.subject && subject && doc.subject.trim() === subject.trim()) score += 3;
  const situationWords = new Set([...words(situationTitle), ...words(subject)]);
  const hits = words(doc.title).filter((w) => situationWords.has(w)).length;
  score += Math.min(hits, 4);
  return score;
}

/**
 * انتقاء النصوص الملائمة لتوليد وضعية معينة:
 * مرشّحان صارمان أولًا (المستوى والمادة إن حُدّدا في النص)
 * ثم ترتيب بالملاءمة (تطابق المادة + تقاطع العنوان) ودرجة ≥ 3.
 */
export function pickBankTexts(
  docs: BankText[],
  meta: { level: string; subject: string; title?: string; sequence?: string },
): BankText[] {
  const situation = `${meta.sequence ?? ""} ${meta.title ?? ""}`;
  return docs
    .filter((d) => {
      if (d.level && meta.level && normalizeLevel(d.level) !== normalizeLevel(meta.level)) return false;
      if (d.subject && meta.subject && d.subject.trim() !== meta.subject.trim()) return false;
      return true;
    })
    .map((d) => ({ d, s: score(d, meta.level, meta.subject, situation) }))
    .filter((x) => x.s >= 3)
    .sort((a, b) => b.s - a.s)
    .slice(0, MAX_DOCS)
    .map((x) => x.d);
}

/** صيغة الحقن في التوجيه — بنفس منطق الوثيقة المرجعية */
export function bankTextsSection(docs: BankText[]): string {
  const picked = docs.slice(0, MAX_DOCS);
  if (picked.length === 0) return "";
  const body = picked
    .map(
      (d) =>
        `### ${d.title}${d.source ? ` (المصدر: ${d.source})` : ""}\n${d.text.slice(0, MAX_TEXT_CHARS)}${d.text.length > MAX_TEXT_CHARS ? "…" : ""}`,
    )
    .join("\n\n");
  return `

--- نصوص سندات من بنكك المحفوظ (مصدر أساسي للسندات — لا تنسخها حرفيًا بل وظّفها) ---
${body}
--- نهاية نصوص البنك ---`;
}
