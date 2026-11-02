/**
 * ═══════════════════════════════════════════════════════════
 * باحث السندات الملائمة للتقويم — يبحث في بنوك السندات الحقيقية فقط:
 *  • بنك الحقائق الموثقة (الكتاب المدرسي + المخطط الرسمي + BEM)
 *  • مختبر الوثائق — الخط الزمني ذو التواريخ المقررة
 * لا يخترع نصًا ولا تاريخًا ولا مصدرًا، ولا يأخذ من حزمة الدرس
 * أو مذكرة الأستاذ (قاعدة التقويم: السند ليس منهما).
 * ═══════════════════════════════════════════════════════════
 */
import { contentWords } from "@/lib/arabic";
import { LAB_SETS } from "@/data/lab-documents";
import { VERIFIED_FACTS } from "@/data/verified-facts";

/** نداء نوفمبر ≠ وثيقة 1830/دي بورمون داخل نفس السؤال. */
export function supportConflictsLesson(title: string, text: string): boolean {
  const nov = /نوفمبر|جبهة التحرير|جيش التحرير/;
  const occupy = /بورمون|بولينياك|1830|دي بورمون/;
  if (nov.test(title) && occupy.test(text)) return true;
  if (occupy.test(title) && nov.test(text)) return true;
  return false;
}

export interface ExamSupport {
  text: string;
  origin: string;
}

interface ScoredSupport extends ExamSupport {
  score: number;
}

const FACT_ORIGIN = "بنك الحقائق الموثقة — الكتاب المدرسي والمخطط الرسمي";
const LAB_ORIGIN = "مختبر الوثائق — تواريخ مقررة في الكتاب المدرسي";

function levelShortOf(level: string): "" | "1AM" | "2AM" | "3AM" | "4AM" {
  return /أولى|\b1\b/.test(level) ? "1AM" :
    /ثانية|\b2\b/.test(level) ? "2AM" :
    /ثالثة|\b3\b/.test(level) ? "3AM" :
    /الرابعة|\b4\b/.test(level) ? "4AM" : "";
}

function subjectOfEra(era: string): string {
  if (/جغراف|تضاريس/.test(era)) return "الجغرافيا";
  if (/مدنية/.test(era)) return "التربية المدنية";
  return "التاريخ";
}

function sameSubject(a: string, b: string): boolean {
  const stem = (s: string) => s.replace("التربية ", "").replace(/^ال/, "").trim();
  const x = stem(a);
  const y = stem(b);
  if (!x || !y) return true;
  return x.includes(y.slice(0, 4)) || y.includes(x.slice(0, 4));
}

function tokenHit(word: string, words: string[]): boolean {
  return words.some((h) => h === word || (h.length >= 4 && word.includes(h)) || (word.length >= 4 && h.includes(word)));
}

/**
 * يبحث عن سندات ملائمة لوضعية التقويم. النتائج مرتبة بالملاءمة،
 * وكل نص يحمل مصدره الحقيقي. عند غياب المطابقة يعيد [] بصراحة.
 */
export function findExamSupports(
  meta: { level?: string; subject: string; title: string; segment?: string },
  limit = 2,
): ExamSupport[] {
  const tokens = contentWords([meta.title, meta.segment ?? ""].join(" ")).filter((w) => w.length >= 4);
  if (!tokens.length) return [];
  const found: ScoredSupport[] = [];

  for (const fact of VERIFIED_FACTS) {
    if (!sameSubject(subjectOfEra(fact.era), meta.subject)) continue;
    const eventWords = contentWords(fact.event);
    const allWords = [...eventWords, ...contentWords(fact.era)];
    let score = 0;
    for (const w of tokens) {
      if (tokenHit(w, eventWords)) score += 2;
      else if (tokenHit(w, allWords)) score += 1;
    }
    if (score <= 0) continue;
    const text = `${fact.value}: ${fact.event}`;
    if (supportConflictsLesson(meta.title, text)) continue;
    found.push({ text, origin: FACT_ORIGIN, score });
  }

  if (sameSubject("التاريخ", meta.subject)) {
    const lv = levelShortOf(meta.level ?? "");
    for (const set of LAB_SETS) {
      if (lv && set.level !== lv) continue;
      for (const ev of set.events) {
        const words = contentWords(`${ev.label} ${ev.description}`);
        let score = 0;
        for (const w of tokens) if (tokenHit(w, words)) score += 2;
        if (score <= 0) continue;
        const text = `${ev.year}: ${ev.label} — ${ev.description}`;
        if (supportConflictsLesson(meta.title, text)) continue;
        found.push({ text, origin: LAB_ORIGIN, score: score - 0.5 });
      }
    }
  }

  found.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const out: ExamSupport[] = [];
  for (const s of found) {
    const key = s.text.trim();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text: s.text, origin: s.origin });
    if (out.length >= limit) break;
  }
  return out;
}
