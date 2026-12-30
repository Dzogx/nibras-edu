import { normalizeAr } from "@/lib/arabic";

/* ============================================================
 * P1-1: الإحالات المرجعية بلا مورد مقابل (حتمي، بلا AI)
 *
 * تعليمة مثل «اعتمادًا على الوثيقة المرفقة» أو «قارن بين السند الأول والثالث»
 * أو «استعن بالخريطة المرفقة» تفترض موردًا موجودًا في الورقة. إن لم يوجد في
 * sources أو context أو answerTable (أو نصّ مُدرَج بين علامتي اقتباس) فالإحالة
 * معلّقة: التلميذ سيجد تعليمة بلا سند. تُسجَّل قضية تستلزم مراجعة الأستاذ.
 *
 * حدود مقصودة (تقليلًا للإنذار الزائف): لا تُعدّ «وثيقة درستها» أو «الوثائق
 * التاريخية» إحالة؛ فقط الصيغ التي تدلّ على مورد حاضر في الورقة (مرفق / أدناه /
 * الآتي / المقابل / ترتيب «الثالث» أو رقم / مثنّى).
 * ============================================================ */

interface QuestionLike {
  text?: unknown;
  instruction?: unknown;
  context?: unknown;
  sources?: unknown;
  answerTable?: unknown;
}

/* الأنماط تُطبَّق على نصّ مُطبَّع (ة→ه، أ/إ/آ→ا، ى→ي، ئ→ي) */
const NOUN =
  "(?:الوثيقه|الوثيقتين|الوثايق|السند|السندين|السندات|الخريطه|الخريطتين|الجدول|الجدولين|المنحني|الرسم|الصوره|الشكل|المخطط|النص)";
const ATTACHED = new RegExp(`${NOUN}\\s+(?:ال)?مرفق\\w*`);
/* «أدناه/الآتي/التالي/المقابل»: لا تُعدّ إحالة إلا مع الوثائق والسندات؛ أما «الجدول التالي»
   و«المخطط الآتي» و«الخريطة التالية» فكثيرًا ما تعني شيئًا يُنجزه التلميذ في الورقة نفسها
   (جدول يُملأ، مخطط يُكمل)، فلا تُنذَر إلا مع «المرفق» أو «أدناه» الصريحين. */
const BELOW = new RegExp(
  "(?:(?:الوثيقه|الوثيقتين|الوثايق|السند|السندين|السندات)\\s+(?:ادناه|الاتيه|الاتي|التاليه|التالي|المقابله|المقابل)" +
    `|${NOUN}\\s+ادناه)`,
);
const DUAL = /(?:السندين|الوثيقتين|الخريطتين|الجدولين)/;
const ORDINALS: Record<string, number> = {
  الاولي: 1, الاول: 1, الثانيه: 2, الثاني: 2, الثالثه: 3, الثالث: 3,
  الرابعه: 4, الرابع: 4, الخامسه: 5, الخامس: 5,
};
const ORDINAL = new RegExp(
  `(?:الوثيقه|السند)\\s+(?:رقم\\s+)?(${Object.keys(ORDINALS).join("|")}|\\d{1,2})(?![\\w])`,
  "g",
);

const str = (v: unknown): string => (typeof v === "string" ? v : "");

function sourceCount(q: QuestionLike): number {
  if (!Array.isArray(q.sources)) return 0;
  return q.sources.filter((s) => s && typeof s === "object" && str((s as { text?: unknown }).text).trim().length >= 10).length;
}

function hasContext(q: QuestionLike): boolean {
  return str(q.context).trim().length >= 40;
}

function hasTable(q: QuestionLike): boolean {
  const t = q.answerTable as { headers?: unknown; rows?: unknown } | undefined;
  return Boolean(t && ((Array.isArray(t.headers) && t.headers.length > 0) || (Array.isArray(t.rows) && t.rows.length > 0)));
}

/** نصّ مُدرَج في السؤال نفسه: مقتبس بين « » أو مقدّمة طويلة جدًا */
function hasInlineResource(q: QuestionLike): boolean {
  const whole = `${str(q.text)} ${str(q.instruction)}`;
  if (/«[^»]{20,}»/.test(whole)) return true;
  return str(q.text).trim().length >= 160;
}

function ordinalsIn(normalized: string): number[] {
  const out: number[] = [];
  for (const m of normalized.matchAll(ORDINAL)) {
    const token = m[1]!;
    const n = /^\d+$/.test(token) ? Number(token) : ORDINALS[token];
    if (n && n >= 1 && n <= 9) out.push(n);
  }
  return out;
}

/**
 * قضايا الإحالات المعلّقة في أسئلة ورقة. لا ترمي على بنية مشوّهة:
 * العنصر غير الكائن يُتجاهل (قضايا البنية موضوع قواعد أخرى).
 */
export function findDanglingReferences(questions: unknown): string[] {
  if (!Array.isArray(questions)) return [];
  const issues: string[] = [];
  questions.forEach((raw, index) => {
    if (!raw || typeof raw !== "object") return;
    const q = raw as QuestionLike;
    const instruction = str(q.instruction);
    const normalized = normalizeAr(`${str(q.text)} ${instruction}`);
    if (!normalized) return;

    const srcs = sourceCount(q);
    const anyResource = srcs > 0 || hasContext(q) || hasTable(q) || hasInlineResource(q);
    const reasons: string[] = [];

    const maxOrdinal = Math.max(0, ...ordinalsIn(normalized));
    if (maxOrdinal > 0 && srcs < maxOrdinal && !hasInlineResource(q)) {
      reasons.push(`تحيل إلى السند/الوثيقة رقم ${maxOrdinal} وفي الوضعية ${srcs === 0 ? "لا سند" : `${srcs} سند فقط`}`);
    }
    if (DUAL.test(normalized) && srcs < 2 && !hasInlineResource(q) && !hasTable(q)) {
      reasons.push(`تحيل إلى مورد مثنّى (سندين/وثيقتين) وفي الوضعية ${srcs === 0 ? "لا سند" : "سند واحد فقط"}`);
    }
    if ((ATTACHED.test(normalized) || BELOW.test(normalized)) && !anyResource) {
      reasons.push("تحيل إلى وثيقة/سند/خريطة مرفقة ولا مورد مقابل لها في السندات أو السياق");
    }
    if (reasons.length === 0) return;

    const snippet = instruction.trim().replace(/\s+/g, " ").slice(0, 60);
    issues.push(
      `الوضعية ${index + 1}: ${reasons.join("؛ ")}${snippet ? ` («${snippet}»)` : ""} — أرفق المورد أو أعد صياغة التعليمة [DANGLING_REFERENCE]`,
    );
  });
  return issues;
}
