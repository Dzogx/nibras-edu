/* الصحة البيداغوجية لقاعدة المعرفة — تقرير أرقام حقيقية بلا ادعاء */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CONCEPT_DEFINITIONS } from "../src/data/concept-definitions";

const map = JSON.parse(readFileSync(resolve(process.cwd(), "src/data/curriculum-map.json"), "utf8")) as Record<
  string, Record<string, { units: { unitNumber: number; unitTitle: string; situations: Record<string, unknown>[] }[] }>
>;
let sit = 0, withConcepts = 0, withInstructions = 0, withProduct = 0, conceptsTotal = 0, conceptsDefined = 0;
for (const subjects of Object.values(map))
  for (const sub of Object.values(subjects))
    for (const u of sub.units)
      for (const s of u.situations as { concepts?: string[]; instructions?: unknown; product?: string }[]) {
        sit++;
        if ((s.concepts ?? []).length) withConcepts++;
        if (s.instructions) withInstructions++;
        if (s.product) withProduct++;
        for (const c of s.concepts ?? []) { conceptsTotal++; if (CONCEPT_DEFINITIONS[c.trim()]) conceptsDefined++; }
      }
const report = {
  generatedAt: new Date().toISOString(),
  situations: sit,
  withConcepts, withInstructions, withProduct,
  conceptsTotal, conceptsDefined,
  conceptBankCoverage: Math.round((conceptsDefined / Math.max(1, conceptsTotal)) * 100) + "%",
};
writeFileSync(resolve(process.cwd(), "docs/evidence/pedagogical-health-2026-10-06.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 1));
