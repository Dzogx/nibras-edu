/**
 * نصّ العنصر والخلية — دوالّ مشتركة بين مولّد الأسئلة (`demo-questions`)
 * وباني ورقة الفصل (`semester-paper`).
 *
 * ═══ العيب الذي وُلدت له ═══
 * مذكرات الأستاذ تلصق عنوان الدرس بأول جملة، أو تُدخل الحقيقة ببادئة مصدرية:
 *   «مهام وصلاحيات المنظمات الإقليمية. العمل مع منظمات الأمم المتحدة…»
 *   «المفاهيم الأساسية: الآثار- علم الآثار-علماء الآثار- كربون»
 * فيصير الاسم جملةً كاملة، والخلية تصنيفًا مصدريًّا («عناصر من الدرس»،
 * «المفاهيم الأساسية»)، والصفّ في جدول التصنيف لا يصنّف شيئًا: سؤال
 *   «أيُّ ما يلي يندرج ضمن «<الجملة كلها>»؟»
 * لا معنى له. فتُستخلص العناوين والمضامين هنا مرة واحدة، ويستعملها الطرفان.
 *
 * القواعد ليست ذوقًا بل قياس على 24 ورقة مولَّدة من المذكرات نفسها.
 */

export const nameWords = (t: string): number => (t ?? "").split(/\s+/).filter(Boolean).length;

/** بادئات مصدرية أو ضمائر ليست عنوان مفهوم */
export const NOT_A_CELL =
  /^(عناصر من الدرس|المفاهيم( الأساسية)?|السياق|الوضعية|الادماج|الإدماج|الاندماج|الادماح|الردماج|بها|به|فيه|فيها|منها|لها|له|الذين|التي|الذي)(?=\s|$)/u;

/**
 * ترقيم القوائم في مذكرات المصدر ليس جزءًا من اسم المفهوم:
 *   «أ. القضاء العادي» ← «القضاء العادي» · «1- الموقع» ← «الموقع» · «(2) …»
 */
export function stripLeadLabel(name: string): string {
  return (name ?? "")
    .replace(/^\s*(?:\([\d\u0660-\u0669]+\)|[\d\u0660-\u0669]+\s*[-.)]|[\u0621-\u064A]\s*\.\s*|[\u0621-\u064A]\s*[-)]\s)\s*/u, "")
    .trim();
}

/** عنوان العنصر: كما هو إن كان عنوانًا (≤ 8 كلمات)، وإلا أول جملة قبل النقطة */
export function cleanTitle(name: string): string {
  const text = stripLeadLabel(name);
  if (nameWords(text) <= 8) return text;
  const first = text.split(/[.؟!]/)[0]?.trim() ?? "";
  return nameWords(first) >= 2 && nameWords(first) <= 8 ? first : text;
}

/** «مدنية وسياسية (الحياة، الكرامة، المساواة)» ← العنوان «مدنية وسياسية» وتعداد القوس صفوفًا */
export function splitParen(title: string): { title: string; items: string[] } {
  const m = /^([^()]{2,60}?)\s*\((.+)\)\s*$/.exec((title ?? "").trim());
  if (!m) return { title, items: [] };
  const items = m[2]!
    .split(/[،,؛;]/)
    .map((x) => x.replace(/[…\.]+$/, "").trim())
    .filter((x) => x.length >= 3);
  return items.length >= 2 ? { title: m[1]!.trim(), items } : { title, items: [] };
}

/**
 * محتوى حقيقة كخلية جدول: بلا بادئة الخانة، وبلا بادئة مصدرية.
 *   «مناطق التجمع السكاني -ماكاو…»  ← «-ماكاو…»          (بادئة الخانة)
 *   «تطورها السياسي: النشأة…»        ← «النشأة…»          (بادئة مفهوم قصيرة)
 *   «الإعفاء: هي حالة تسقط واجب…»    ← «الإعفاء»           (تعريف: المصطلح خلية)
 */
export function factContent(raw: string, cell: string): string {
  let text = (raw ?? "").trim();
  const c = (cell ?? "").replace(/[.،]$/, "").trim();
  if (c.length >= 3 && text.startsWith(c)) text = text.slice(c.length).replace(/^\s*[:：-]?\s*/, "").trim();
  const lead = /^([^:：]{2,40})[:：]\s*(.+)$/.exec(text);
  if (lead && nameWords(lead[1]!) <= 2 && nameWords(lead[2]!) >= 2) {
    text = /^(هو|هي|هى|يُقصد|يقصد|تعني|يعني|عبارة عن|حالة|مجموعة|مؤسسة|وثيقة|عملية|قوم)(?=\s|$)/u.test(lead[2]!.trim())
      ? lead[1]!.trim()
      : lead[2]!.trim();
  }
  return text;
}

/**
 * حقيقة صالحة صفًّا: جملة (كلمتان فأكثر)، لا تعدادًا.
 * التعداد يُعرف عدديًّا: قوس/شرطة تفصل مفردات قصيرة، أو قائمة مفصولة
 * بفواصل ثلاثُ بنودها فأكثر. («الآثار- علم الآثار-علماء الآثار- كربون»)
 */
export function isRowWorthy(raw: string): boolean {
  const t = (raw ?? "").trim();
  if (nameWords(t) < 2) return false;
  if (/[	()]/u.test(t)) return false;
  const hyphenated = /-\s|-| -/u.test(t);
  const items = t.split(/[،,؛;]|-/u).map((x) => x.trim()).filter((x) => x.length >= 2);
  const listy = items.length >= 3 && items.every((x) => nameWords(x) <= 3);
  if (hyphenated && (listy || nameWords(t) > 6)) return false;
  return !(listy && items.length >= 3);
}
