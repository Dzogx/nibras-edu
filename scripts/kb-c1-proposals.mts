/* مقترحات مفاهيم الوضعيات الإدماجية (18) — مشتقة من شقيقات الوحدة، لا تُطبَّق بلا إذن الأستاذ */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const map = JSON.parse(readFileSync(resolve(process.cwd(), "src/data/curriculum-map.json"), "utf8")) as Record<
  string,
  Record<string, { units: { unitNumber: number; unitTitle: string; situations: { situationNumber: number; situationTitle: string; concepts?: string[] }[] }[] }>
>;
const LEVEL_AR: Record<string, string> = { "1AM": "السنة الأولى متوسط", "2AM": "السنة الثانية متوسط", "3AM": "السنة الثالثة متوسط", "4AM": "السنة الرابعة متوسط" };
const SUBJ_AR: Record<string, string> = { "sub-hist": "التاريخ", "sub-geo": "الجغرافيا", "sub-civ": "التربية المدنية" };

const report = JSON.parse(readFileSync(resolve(process.cwd(), "docs/evidence/kb-lint-report.json"), "utf8")) as { findings: { quadruple: string; code: string }[] };
const out: { quadruple: string; unitTitle: string; proposedConcepts: string[]; basis: string }[] = [];
for (const f of report.findings) {
  if (f.code !== "C1w") continue;
  const [lv, sb, un, sn] = f.quadruple.split("|");
  const unit = (map[LEVEL_AR[lv]!]?.[SUBJ_AR[sb]!]?.units ?? []).find((u) => u.unitNumber === Number(un));
  if (!unit) continue;
  const siblings = unit.situations.filter((s) => s.situationNumber !== Number(sn) && (s.concepts ?? []).length > 0);
  const union = [...new Set(siblings.flatMap((s) => s.concepts ?? []))].slice(0, 8);
  if (union.length < 2) continue;
  out.push({
    quadruple: f.quadruple,
    unitTitle: unit.unitTitle,
    proposedConcepts: union,
    basis: "اتحاد مفاهيم وضعيات الوحدة الشقيقة — اشتقاق تربوي قياسي للإدماج، يتطلب إذن الأستاذ",
  });
}
writeFileSync(resolve(process.cwd(), "docs/evidence/kb-c1-integration-proposals.json"), JSON.stringify(out, null, 2));
console.log(`مقترحات إدماجية: ${out.length}/18`);
