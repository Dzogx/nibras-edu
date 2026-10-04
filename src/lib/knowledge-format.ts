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

const ENUM_SPLIT = /(?:^|\s)(?:\d+\s*[-.)،]|[-•*·✓])\s+/;
const ORDINALS = ["أولًا", "ثانيًا", "ثالثًا", "رابعًا", "خامسًا", "سادسًا", "سابعًا", "ثامنًا"];
const DEF_PAIR = /([^:،؛\n]{2,40}):\s*([^:\n]{2,120})/g;
const FLOW_SPLIT = /\s*(→|←|⟵|⟶|ثم بعدها|ثم|يؤدي إلى|ينتج عنه|ينتج عن)\s*/;

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** تقسيم نص إلى عناصر إن حمل ترقيمًا أو تعدادًا */
function splitEnum(text: string): string[] | null {
  const hasMarkers = ENUM_SPLIT.test(text) || ORDINALS.some((o) => text.includes(o));
  if (!hasMarkers) return null;
  const parts = text
    .replace(new RegExp(`(${ORDINALS.join("|")})`, "g"), " $1 ")
    .split(ENUM_SPLIT)
    .map(clean)
    .filter((p) => p.length > 1);
  /* دمج ما ليس بادئة تعداد إلى سابقه */
  const out: string[] = [];
  for (const p of parts) {
    const isHead = /^\d+\s*[-.)،]/.test(p) || ORDINALS.some((o) => p.startsWith(o));
    if (isHead || out.length === 0) out.push(p.replace(/^\d+\s*[-.)،]\s*/, "").replace(new RegExp(`^(${ORDINALS.join("|")})\\s*`), ""));
    else out[out.length - 1] = clean(`${out[out.length - 1]} ${p}`);
  }
  return out.length >= 2 ? out : null;
}

/** جدول مصطلح/مضمون عند وجود تعاريف متعانظة */
function splitDefs(text: string): [string, string][] | null {
  if (text.includes("→") || text.includes("←")) return null;
  const rows: [string, string][] = [];
  for (const m of text.matchAll(DEF_PAIR)) {
    const term = clean(m[1]!);
    const def = clean(m[2]!);
    if (term.length >= 2 && def.length >= 4 && !/\d/.test(term.slice(0, 2))) rows.push([term, def]);
  }
  return rows.length >= 2 ? rows : null;
}

/** مخطط تتابع عند وجود أسهم/روابط سببية */
function splitFlow(text: string): string[] | null {
  if (!/(→|←|يؤدي إلى|ينتج عن|ينتج عنه)/.test(text)) return null;
  const steps = text.split(FLOW_SPLIT).map(clean).filter((s) => s.length > 1 && !/^(→|←|ثم|يؤدي إلى|ينتج عنه|ينتج عن)$/.test(s));
  return steps.length >= 2 ? steps : null;
}

/** فقرات طويلة → عناصر مرقمة_sentences_ */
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
