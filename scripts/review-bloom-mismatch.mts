/* ============================================================
 * محدّد أهداف بلوم المتعارِضة (وسم النموذج ≠ فعل الصياغة)
 * قراءة فقط على حساب المعاينة — يخرج قائمة للمراجعة البشرية
 *   npx tsx scripts/review-bloom-mismatch.mts
 * ============================================================ */
import { writeFileSync } from "node:fs";
import { compareBloom } from "../src/services/bloom-validator";

const BASE = "https://nibras-edu.vercel.app";
const login = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "preview.sandbox@nibras-edu.dz", password: "Nibras!Preview-2026-Xk9" }),
});
const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
const H = { cookie };

const lessons = ((await (await fetch(`${BASE}/api/lessons`, { headers: H })).json()).lessons ?? []) as {
  id: string;
  title: string;
}[];

const out: { lesson: string; lessonId: string; bloom: string; text: string; note: string }[] = [];
for (const l of lessons) {
  const det = await (await fetch(`${BASE}/api/lessons/${l.id}`, { headers: H })).json();
  for (const r of (det.resources ?? []) as { type: string; content: Record<string, any> | null }[]) {
    if (r.type !== "lesson_plan" || !r.content?.objectives) continue;
    const o = r.content.objectives as Record<string, { text?: string; bloom?: string }[]>;
    for (const group of ["cognitive", "skill", "affective"]) {
      for (const obj of o[group] ?? []) {
        try {
          const v = compareBloom(String(obj.bloom ?? ""), String(obj.text ?? ""));
          if (v.verdict === "mismatch") {
            out.push({ lesson: l.title, lessonId: l.id, bloom: String(obj.bloom), text: String(obj.text), note: v.note });
          }
        } catch {
          /* نتابع */
        }
      }
    }
  }
}
console.log(`أهداف متعارِضة: ${out.length}`);
for (const x of out) console.log(`- [${x.lesson}] وسم=${x.bloom} ← ${x.text.slice(0, 90)}`);
writeFileSync("docs/evidence/review-bloom-mismatches.json", JSON.stringify(out, null, 2));
