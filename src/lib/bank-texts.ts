/* ============================================================
 * بنك نصوص السندات — نصوص مرجعية يلصقها الأستاذ مرة
 * وتُحقن تلقائيًا في توليد المذكرات والتقويمات المتوافقة.
 * ============================================================ */

import { contentWords } from "@/lib/arabic";
import { SITUATIONS } from "@/data/situations";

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

/** تقاطع الكلمات الدالة بين عنوانين (بعد التطبيع العربي) */
function titleOverlap(a: string, b: string): number {
  const wa = new Set(contentWords(a));
  const wb = contentWords(b);
  if (wa.size === 0 || wb.length === 0) return 0;
  let hits = 0;
  for (const w of wb) if (wa.has(w)) hits++;
  return hits;
}

/** عناوين الوضعيات الرسمية الأخرى لنفس المستوى والمادة (الوضعيات الشقيقة) */
function siblingSituationTitles(level: string, subject: string, currentTitle: string): string[] {
  const shortLevel: string | undefined =
    normalizeLevel(level) === "1"
      ? "1AM"
      : normalizeLevel(level) === "2"
        ? "2AM"
        : normalizeLevel(level) === "3"
          ? "3AM"
          : normalizeLevel(level) === "4"
            ? "4AM"
            : undefined;
  const subjectKey: string | undefined = /جغراف/.test(subject ?? "")
    ? "sub-geo"
    : /مدني/.test(subject ?? "")
      ? "sub-civ"
      : /تاريخ/.test(subject ?? "")
        ? "sub-hist"
        : undefined;
  if (!shortLevel || !subjectKey) return [];
  const bySubject = SITUATIONS[shortLevel]?.[subjectKey];
  if (!bySubject) return [];
  const titles: string[] = [];
  for (const situations of Object.values(bySubject)) {
    for (const s of situations) {
      if (!s.integration && s.title !== currentTitle && !titles.includes(s.title)) {
        titles.push(s.title);
      }
    }
  }
  return titles;
}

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
 * حارس الوضعيات الشقيقة: نص عنوانه أقرب إلى درس آخر من نفس
 * المستوى والمادة (وضعية مستقلة أخرى) لا يُحقن في هذا الدرس —
 * فكل وضعية لها مذكرة خاصة.
 */
export function pickBankTexts(
  docs: BankText[],
  meta: { level: string; subject: string; title?: string; sequence?: string },
): BankText[] {
  const situation = `${meta.sequence ?? ""} ${meta.title ?? ""}`;
  const currentTitle = (meta.sequence || meta.title || "").trim();
  const siblings = currentTitle ? siblingSituationTitles(meta.level, meta.subject, currentTitle) : [];
  return docs
    .filter((d) => {
      if (d.level && meta.level && normalizeLevel(d.level) !== normalizeLevel(meta.level)) return false;
      if (d.subject && meta.subject && d.subject.trim() !== meta.subject.trim()) return false;
      return true;
    })
    .filter((d) => {
      if (siblings.length === 0) return true;
      /* النص أقرب لوضعية شقيقة منه للوضعية الحالية → نص درس آخر */
      const here = titleOverlap(d.title, currentTitle);
      const there = siblings.reduce((mx, t) => Math.max(mx, titleOverlap(d.title, t)), 0);
      return here > 0 || there === 0;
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
