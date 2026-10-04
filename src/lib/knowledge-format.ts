/* ============================================================
 * منظّم المضامين المعرفية (قرار الأستاذ 2026-10-04):
 * العناصر بالترقيم، والجداول للمتعانظرات، والمخططات للتتابعات —
 * تحويل حتمي لنص المعرفة إلى كتل منظمة عند العرض والطباعة.
 * لا يلمس المخزون: التنسيقات مشتقة عرضيًا من النص المخزون.
 * ============================================================ */

export interface KnowledgeBlock {
  type: "ol" | "table" | "flow" | "p";
  items?: string[];
  rows?: [string, string][];
  text?: string;
}

const MARKER = /(?:^|\s)(\d+\s*[-.)،]|[-•*·✓]|أولًا|ثانيًا|ثالثًا|رابعًا|خامسًا|سادسًا|سابعًا|ثامنًا)\s+/;
const ORDINALS = ["أولًا", "ثانيًا", "ثالثًا", "رابعًا", "خامسًا", "سادسًا", "سابعًا", "ثامنًا"];
const DEF_PAIR = /([^:،؛\n]{2,40}):\s*([^:،؛\n]{2,120})/g;
const FLOW_SPLIT = /\s*(→|←|⟵|⟶|ثم بعدها|يؤدي إلى|ينتج عنه|ينتج عن|ثم)\s*/;

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** تقسيم تعداد مع الحفاظ على رؤوس العناصر (المحتوى بين رأسين متتاليين) */
function splitEnum(text: string): string[] | null {
  const re = new RegExp(MARKER.source, "g");
  const marks: { at: number; start: number }[] = [];
  for (const m of text.matchAll(re)) marks.push({ at: m.index ?? 0, start: (m.index ?? 0) + m[0].length });
  if (marks.length < 2) return null;
  const preamble = clean(text.slice(0, marks[0]!.at));
  const items = marks.map((mk, i) =>
    clean(text.slice(mk.start, i + 1 < marks.length ? marks[i + 1]!.at : text.length)),
  ).filter((x) => x.length > 1);
  if (items.length < 2) return null;
  if (preamble) items[0] = clean(`${preamble}: ${items[0]}`);
  return items;
}

/** جدول مصطلح/مضمون عند وجود تعاريف متعانظة */
function splitDefs(text: string): [string, string][] | null {
  if (text.includes("→") || text.includes("←")) return null;
  const rows: [string, string][] = [];
  for (const m of text.matchAll(DEF_PAIR)) {
    const term = clean(m[1]!);
    const def = clean(m[2]!);
    if (term.length >= 2 && def.length >= 4 && !/^\d/.test(term)) rows.push([term, def]);
  }
  return rows.length >= 2 ? rows : null;
}

/** مخطط تتابع عند وجود أسهم/روابط سببية */
function splitFlow(text: string): string[] | null {
  if (!/(→|←|يؤدي إلى|ينتج عن|ينتج عنه)/.test(text)) return null;
  const steps = text.split(FLOW_SPLIT).map(clean).filter((s) => s.length > 1 && !/^(→|←|ثم|ثم بعدها|يؤدي إلى|ينتج عنه|ينتج عن)$/.test(s));
  return steps.length >= 2 ? steps : null;
}

/** فقرات طويلة → عناصر مرقمة */
function splitSentences(text: string): string[] | null {
  const sentences = text.split(/(?<=[.!?؟])\s+/).map(clean).filter((s) => s.length > 15);
  return sentences.length >= 3 ? sentences : null;
}

export function structureKnowledge(raw: string | undefined | null): KnowledgeBlock[] {
  const text = clean(raw ?? "");
  if (!text) return [];
  const enums = splitEnum(text);
  if (enums) return [{ type: "ol", items: enums }];
  const flow = splitFlow(text);
  if (flow) return [{ type: "flow", items: flow }];
  const defs = splitDefs(text);
  if (defs) return [{ type: "table", rows: defs }];
  const sentences = splitSentences(text);
  if (sentences) return [{ type: "ol", items: sentences }];
  return [{ type: "p", text }];
}

/** نسخة نصية صريحة الترقيم لمسار DOCX (بلا CSS): عناصر مرقمة وجداول ومخططات */
export function knowledgeToPlainText(raw: string | undefined | null): string {
  const blocks = structureKnowledge(raw);
  return blocks
    .map((b) => {
      if (b.type === "ol") return b.items!.map((it, i) => `${i + 1}. ${it}`).join("\n");
      if (b.type === "table") return b.rows!.map(([t, d]) => `${t}: ${d}`).join("\n");
      if (b.type === "flow") return b.items!.join(" ← ");
      return b.text ?? "";
    })
    .join("\n");
}
