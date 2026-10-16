/*
 * يملأ شارة «تُدوَّن أثناء الحصة» في مذكرات الأستاذ المالك فقط، بمطابقة
 * تامة للمفتاح في teacher-glossary. الافتراضي جاف؛ التشغيل الفعلي يتطلب
 * --apply وOWNER_ID صريحًا. لا يلمس حسابات بقية الأساتذة.
 * Usage: OWNER_ID=<uuid> npx tsx scripts/fill-teacher-keyterms.mts [--apply]
 */
import { readFileSync } from "node:fs";
import { TEACHER_GLOSSARY } from "../src/data/teacher-glossary";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/))
    .filter((m): m is RegExpMatchArray => Boolean(m))
    .map((m) => [m[1]!, m[2]!.trim().replace(/^"|"$/g, "")]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL!;
const key = env.SUPABASE_SERVICE_ROLE_KEY!;
const owner = process.env.OWNER_ID;
if (!owner || !/^[0-9a-f-]{36}$/i.test(owner)) throw new Error("مرّر OWNER_ID صالحًا؛ لا تعديل جماعي افتراضيًا.");
const apply = process.argv.includes("--apply");
const badge = "(تُدوَّن أثناء الحصة)";
const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" };
const get = await fetch(`${url}/rest/v1/lesson_plans?user_id=eq.${owner}&select=id,content&limit=1000`, { headers });
if (!get.ok) throw new Error(`قراءة الدروس فشلت: ${get.status}`);
type KeyTermRow = { term?: string; definition?: string };
type PlanContent = {
  weakest?: unknown;
  criteriaAvgs?: unknown;
  keyTerms?: KeyTermRow[];
  [key: string]: unknown;
};
const rows = (await get.json()) as { id: string; content: PlanContent }[];
let rowsChanged = 0;
let conceptsFilled = 0;
const unresolved = new Map<string, number>();
for (const row of rows) {
  const content = row.content;
  if (!content || content.weakest || content.criteriaAvgs || !Array.isArray(content.keyTerms)) continue;
  let changed = false;
  for (const item of content.keyTerms as { term?: string; definition?: string }[]) {
    if ((item.definition ?? "").trim() !== badge) continue;
    const term = (item.term ?? "").trim();
    const definition = TEACHER_GLOSSARY[term];
    if (!definition) {
      unresolved.set(term, (unresolved.get(term) ?? 0) + 1);
      continue;
    }
    console.log(`${apply ? "↻" : "·"} ${row.id} | ${term} → ${definition}`);
    if (apply) item.definition = definition;
    conceptsFilled++;
    changed = true;
  }
  if (changed) {
    rowsChanged++;
    if (apply) {
      const patch = await fetch(`${url}/rest/v1/lesson_plans?id=eq.${row.id}&user_id=eq.${owner}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ content, updated_at: new Date().toISOString() }),
      });
      if (!patch.ok) throw new Error(`تعديل ${row.id} فشل: ${patch.status} ${await patch.text()}`);
    }
  }
}
console.log(`\n${apply ? "تم" : "تخطيط جاف"}: ${conceptsFilled} تعريفًا في ${rowsChanged} مذكرة لصاحب الحساب فقط.`);
if (unresolved.size) {
  console.log(`مصطلحات غير محسومة من المرجع (تُترك كما هي ولا نخترع لها): ${unresolved.size}`);
  for (const [term, count] of unresolved) console.log(`  ${term} (${count})`);
}
