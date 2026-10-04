/* وسم بلوم مقترح للأهداف المتعارِضة (من فعل الصياغة) — اقتراح للاطلاع لا تطبيق */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { analyzeBloomText } from "../src/services/bloom-validator";

const src = JSON.parse(readFileSync(resolve(process.cwd(), "docs/evidence/review-bloom-mismatches.json"), "utf8")) as {
  lesson: string; lessonId: string; bloom: string; text: string; note: string;
}[];
const out = src.map((x) => {
  const h = analyzeBloomText(x.text);
  return { ...x, proposedBloom: h.level ?? x.bloom, confidence: h.confidence };
});
writeFileSync(resolve(process.cwd(), "docs/evidence/review-bloom-proposals.json"), JSON.stringify(out, null, 2));
console.log(`مقترحات بلوم: ${out.length} (واثق: ${out.filter((o) => o.confidence === "high").length})`);
