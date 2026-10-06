/* بنك تعريفات مقتبسة من كتب المذكرات الرسمية للمفاهيم التي تخلو منها قاعدة المعرفة */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const books = JSON.parse(readFileSync(resolve(process.cwd(), "docs/evidence/corpus-books.json"), "utf8")) as { level: string; text: string }[];
const map = JSON.parse(readFileSync(resolve(process.cwd(), "src/data/curriculum-map.json"), "utf8")) as Record<string, Record<string, { units: { situations: { concepts?: string[] }[] }[] }>>;

const norm = (s: string) => s.replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ");
const bank: Record<string, { definition: string; level: string }> = {};

const terms = new Set<string>();
for (const subjects of Object.values(map)) for (const sub of Object.values(subjects)) for (const u of sub.units) for (const s of u.situations) for (const c of s.concepts ?? []) terms.add(c.trim());

for (const term of terms) {
  const nt = norm(term);
  if (nt.length < 3) continue;
  for (const b of books) {
    const tb = norm(b.text);
    const i = tb.indexOf(nt);
    if (i < 0) continue;
    /* جملة تحتوي المصطلح: من آخر فاصل قبله إلى أول فاصل بعده */
    let from = Math.max(0, i - 90);
    let to = Math.min(tb.length, i + nt.length + 150);
    const cb = tb.lastIndexOf("،", i); if (cb > from) from = cb + 1;
    const cb2 = tb.lastIndexOf(":", i); if (cb2 > from) from = cb2 + 1;
    const ce = tb.indexOf("،", i + nt.length); if (ce > 0 && ce < to) to = ce;
    const ce2 = tb.indexOf(".", i + nt.length); if (ce2 > 0 && ce2 < to) to = ce2;
    const frag = tb.slice(from, to).replace(/\s+/g, " ").trim();
    const bad = /المفاهيم الاساسيه|المفاهيم الأساسية/.test(frag) || (frag.match(/[-–—]/g) ?? []).length >= 3;
    const defLike = /هو|هي|يعني|يقصد|يمثل|تطلق|يسمى|هي أن|ويقصد/.test(frag) || frag.includes(nt + " ");
    if (frag.length >= 25 && frag.includes(nt) && !bad && defLike) { bank[term] = { definition: frag, level: b.level }; break; }
  }
}
writeFileSync(resolve(process.cwd(), "src/data/concept-definitions.json"), JSON.stringify(bank, null, 1));
console.log("تعريفات مقتبسة:", Object.keys(bank).length, "من", terms.size, "مفهومًا");
