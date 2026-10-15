/* ============================================================
 * تدقيق الوضعيات — عين الأستاذ (2026-10-11)
 * ------------------------------------------------------------
 * لكل مذكرة: هل لها وضعية إطلاقية/دخول بنص ≥80 محرفًا؟ تعليمات
 * ≥2؟ وسم المصدر (situationOrigin)؟ الناقص يُستكمل عبر
 * enforceInspectorStandard (رسمي أولًا، وإلا معياري موسوم) —
 * لا اختلاق أبدًا. تقرير قبل/بعد في مخرجات-نبراس.
 * الاستعمال: COHORT=real|sandbox npx vite-node -c vitest.config.ts scripts/audit-situations.ts
 * ============================================================ */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { enforceInspectorStandard } from "../src/services/inspector-enforce";
import { lessonPlanContentSchema, type LessonMeta } from "../src/schemas/lesson";

const E: Record<string, string> = {};
for (const line of readFileSync(resolve(process.cwd(), ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) E[m[1]!] = m[2]!.trim().replace(/^"|"$/g, "");
}
const U = E.NEXT_PUBLIC_SUPABASE_URL!;
const S = E.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: S, Authorization: `Bearer ${S}`, "Content-Type": "application/json", Prefer: "return=minimal" };

const dump = JSON.parse(readFileSync("/home/user/مخرجات-نبراس/مراجعة-المحتوى/dump.json", "utf8")) as {
  profiles: { id: string; full_name?: string }[];
  resources: Record<string, any>[];
};
const nameOf = (id: string) => dump.profiles.find((p) => p.id === id)?.full_name ?? id.slice(0, 8);
const REAL = ["الهاشمي عبيدلي", "الأستاذ الهاشمي عبيدلي — عرض الخبراء", "حساب التدقيق الخارجي"];
const SANDBOX = ["وضع المعاينة", "جودة ثانية", "برهان القيمة", "احتياطي"];
const COHORT = process.env.COHORT ?? "real";
const inCohort = (n: string) => (COHORT === "real" ? REAL.includes(n) : SANDBOX.includes(n));

const log: Record<string, unknown>[] = [];
let checked = 0, weak = 0, fixed = 0;
for (const r of dump.resources) {
  if (r.type !== "lesson_plan" || !r.lesson_id) continue;
  const owner = nameOf(String(r.user_id));
  if (!inCohort(owner)) continue;
  const parsed = lessonPlanContentSchema.safeParse(r.content);
  if (!parsed.success) continue;
  const c = parsed.data as any;
  checked++;
  const launch = String(c.segmentLaunchSituation ?? "").trim();
  const entry = String(c.dailyMemo?.entrySituation ?? "").trim();
  const instructions: unknown[] = c.dailyMemo?.instructions ?? [];
  const problems: string[] = [];
  if (launch.length < 80 && entry.length < 80) problems.push("نص الوضعية قصير/غائب");
  if (instructions.length < 2) problems.push("تعليمات <2");
  if (!c.situationOrigin && !c.meta?.situationOrigin) problems.push("بلا وسم مصدر");
  if (!problems.length) continue;
  weak++;
  const meta = ((r.content as any).meta ?? {}) as LessonMeta;
  const before = { launch: launch.length, entry: entry.length, instructions: instructions.length };
  enforceInspectorStandard(c, meta);
  /* وسم مصدر شفاف: معياري مولّد ← creative · رسمي/موثوق ← memo-fallback */
  if (!(c.meta as any)?.situationOrigin) {
    (c.meta as any).situationOrigin = String(c.segmentLaunchSituation ?? "").includes("مولّدة معياريًا")
      ? "creative"
      : "memo-fallback";
    problems.push("وُسم المصدر: " + (c.meta as any).situationOrigin);
  }
  const after = {
    launch: String(c.segmentLaunchSituation ?? "").length,
    entry: String(c.dailyMemo?.entrySituation ?? "").length,
    instructions: (c.dailyMemo?.instructions ?? []).length,
  };
  if (process.env.DRY === "1") {
    log.push({ resource: String(r.id).slice(0, 8), owner, problems, before, after, dry: true });
    continue;
  }
  const res = await fetch(`${U}/rest/v1/lesson_plans?id=eq.${r.id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify({ content: c }),
  });
  if (res.ok || res.status === 204) fixed++;
  log.push({ resource: String(r.id).slice(0, 8), owner, problems, before, after });
}
writeFileSync(
  `/home/user/مخرجات-نبراس/مراجعة-المحتوى/situations-audit-${COHORT}-2026-10-11.json`,
  JSON.stringify({ at: new Date().toISOString(), cohort: COHORT, checked, weak, fixed, log }, null, 1),
);
console.log(`${COHORT}: فُحصت ${checked} مذكرة · ضعيفة ${weak} · أُصلحت ${fixed}`);
for (const l of log.slice(0, 10)) { const b = l.before as { launch: number }; const a = l.after as { launch: number }; console.log(`  • ${l.resource} (${l.owner}): ${(l.problems as string[]).join(" + ")} → launch ${b.launch}→${a.launch}`); }
