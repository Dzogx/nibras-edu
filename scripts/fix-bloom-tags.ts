/* ============================================================
 *修正 وسوم بلوم — حكم الأستاذ وكيلًا (2026-10-11)
 * ------------------------------------------------------------
 * قاعدة شفافة حتمية: الفعل الصداري في صياغة الهدف يحدد المستوى:
 *   يذكر/يعدد/يعرّف → remember · يشرح/يفسر/يلخص/يوضح → understand
 *   يطبق/يستخدم/يستخرج/يحسب/يصمم/يمثل → apply
 *   يحلل/يقارن/يميز/يربط/يفحص → analyze
 *   يقوّم/ينقد/يبرر/يحكم → evaluate · يقترح/يبتكر/يؤلف/يخطط → create
 * لا يُلمس هدف تتطابق وسومه مع فعله؛ كل تغيير يُسجل قبل/بعد.
 * الاستعمال: npx vite-node -c vitest.config.ts scripts/fix-bloom-tags.ts
 * ============================================================ */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const E: Record<string, string> = {};
for (const line of readFileSync(resolve(process.cwd(), ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) E[m[1]!] = m[2]!.trim().replace(/^"|"$/g, "");
}
const U = E.NEXT_PUBLIC_SUPABASE_URL!;
const S = E.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: S, Authorization: `Bearer ${S}`, "Content-Type": "application/json", Prefer: "return=minimal" };

type Bloom = "remember" | "understand" | "apply" | "analyze" | "evaluate" | "create";
const VERB_MAP: [RegExp, Bloom][] = [
  [/^(يذكر|يعدد|يعرف|يعرّف|يتذكر|يستظهر)/, "remember"],
  [/^(يشرح|يفسر|يفهم|يلخص|يلخّص|يوضح|يبيّن|يبين)/, "understand"],
  [/^(يطبق|يستخدم|يستخرج|يحسب|يصمم|يمثل|ينفذ|يوظف|يكمل)/, "apply"],
  [/^(يحلل|يقارن|يميز|يربط|يفحص|يجزئ|يصنف)/, "analyze"],
  [/^(يقوّم|ينقد|يبرر|يحكم|يقيّم)/, "evaluate"],
  [/^(يقترح|يبتكر|يؤلف|يخطط|ينتج|يكتب)/, "create"],
];
export function verbLevel(text: string): Bloom | null {
  const t = text.trim();
  for (const [re, lv] of VERB_MAP) if (re.test(t)) return lv;
  const inner = t.match(/(يقارن|يحلل|يشرح|يستخرج|يصمم|يحسب|يقترح|يبرر|ينقد)/);
  if (inner) return verbLevel(inner[1] + "…");
  return null;
}

const items = (JSON.parse(readFileSync(resolve(process.cwd(), "docs/evidence/review-bloom-proposals.json"), "utf8")) as Record<string, unknown>[]);
const dump = JSON.parse(readFileSync("/home/user/مخرجات-نبراس/مراجعة-المحتوى/dump.json", "utf8")) as {
  lessons: Record<string, any>[];
  profiles: { id: string; full_name?: string }[];
};
const nameOf = (id: string) => dump.profiles.find((p) => p.id === id)?.full_name ?? id.slice(0, 8);

const log: Record<string, unknown>[] = [];
let patched = 0, skipped = 0;
for (const it of items) {
  const lessonId = String(it.lessonId ?? "");
  const row = (await fetch(`${U}/rest/v1/lessons?id=eq.${lessonId}&select=id,user_id,objectives`, { headers: H }).then((r) => r.json())) as Record<string, any>[];
  const lesson = row[0];
  if (!lesson) { skipped++; continue; }
  const text = String(it.text ?? "");
  const verb = verbLevel(text);
  const target = verb ?? (String(it.confidence) === "high" ? (it.proposedBloom as Bloom) : null);
  const obj = lesson.objectives as Record<string, { text: string; bloom?: string }[]> | undefined;
  if (!obj || !target) { skipped++; continue; }
  let hit = false;
  for (const cat of ["cognitive", "skill", "affective"]) {
    for (const o of obj[cat] ?? []) {
      if (String(o.text ?? "").trim() === text.trim() && o.bloom && o.bloom !== target) {
        log.push({ lesson: lessonId.slice(0, 8), owner: nameOf(String(lesson.user_id)), text: text.slice(0, 60), from: o.bloom, to: target, byVerb: Boolean(verb) });
        o.bloom = target;
        hit = true;
      }
    }
  }
  if (!hit) { skipped++; continue; }
  const res = await fetch(`${U}/rest/v1/lessons?id=eq.${lessonId}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify({ objectives: obj }),
  });
  if (res.ok || res.status === 204) patched++;
  else console.log(`  ✗ PATCH ${lessonId.slice(0, 8)}: ${res.status}`);
}
writeFileSync(
 "/home/user/مخرجات-نبراس/مراجعة-المحتوى/bloom-retag-2026-10-11.json",
  JSON.stringify({ at: new Date().toISOString(), patched, skipped, log }, null, 1),
);
console.log(`بلوم: رُقّعت دروس=${patched} · تُركت=${skipped}`);
for (const l of log) console.log(`  • ${l.lesson} (${l.owner}): «${l.text}» ${l.from} → ${l.to}${l.byVerb ? " (فعل)" : " (ثقة عالية)"}`);
