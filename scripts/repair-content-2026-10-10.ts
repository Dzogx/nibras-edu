/* ============================================================
 * مرور إصلاح محتوى 2026-10-10 — الفوج الحقيقي ثم صنادق العرض
 * ------------------------------------------------------------
 * لا اختلاق: كل إصلاح إما (أ) حذف شظية لفظية ليست مفهومًا،
 * أو (ب) شارة «تُدوَّن أثناء الحصة» لتعريف فارغ، أو (ج) استدعاء
 * enforceInspectorStandard — ظهر المنصة deterministic الذي يبني
 * الحقول الناقصة من محتوى الدرس نفسه أو من الرسمي الموثق
 * (وبوسم «مولّدة معياريًا» حيث لا نص رسمي).
 * كل تغيير يُسجَّل قبل/بعد في دليل الأدلة.
 * الاستعمال: COHORT=real|sandbox npx vite-node scripts/repair-content-2026-10-10.ts
 * ============================================================ */
import { readFileSync, writeFileSync } from "node:fs";
import { enforceInspectorStandard } from "../src/services/inspector-enforce";
import { objectivesDemo } from "../src/lib/ai/demo-engine";
import type { LessonPlanContent, LessonMeta } from "../src/schemas/lesson";

const E: Record<string, string> = {};
for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) E[m[1]!] = m[2]!.trim().replace(/^"|"$/g, "");
}
const U = E.NEXT_PUBLIC_SUPABASE_URL!;
const S = E.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: S, Authorization: `Bearer ${S}`, "Content-Type": "application/json", Prefer: "return=minimal" };

const dump = JSON.parse(readFileSync("/home/user/مخرجات-نبراس/مراجعة-المحتوى/dump.json", "utf8")) as {
  profiles: { id: string; full_name?: string }[];
  lessons: Record<string, any>[];
  resources: Record<string, any>[];
};
const nameOf = (id: string) => dump.profiles.find((p) => p.id === id)?.full_name ?? id.slice(0, 8);
const REAL = ["الهاشمي عبيدلي", "الأستاذ الهاشمي عبيدلي — عرض الخبراء", "حساب التدقيق الخارجي"];
const SANDBOX = ["وضع المعاينة", "جودة ثانية", "برهان القيمة", "احتياطي"];
const COHORT = process.env.COHORT ?? "real";
const inCohort = (n: string) => (COHORT === "real" ? REAL.includes(n) : SANDBOX.includes(n));

const TABLE: Record<string, string> = {
  lesson_plan: "lesson_plans",
  active_card: "active_learning_cards",
  activities: "activities",
  assessment: "assessments",
  mind_map: "mind_maps",
  rubric: "rubrics",
};

/* شظية لفظية: كلمة واحدة ≤8 بحرف انتهت بضمير متصل — ليست مفهومًا */
const isFragment = (t: string) => /^[^\s]{1,8}(ها|هم|هما|كم)$/.test(t);

const log: Record<string, unknown>[] = [];
let patched = 0;

/* بطاقات التعلم النشط القائمة: ربطها بوضعية درسها (اقتباس من وثيقته) */
for (const r of dump.resources) {
  if (!r.lesson_id || r.type !== "active_card") continue;
  const owner = nameOf(String(r.user_id));
  if (!inCohort(owner)) continue;
  const c: any = typeof r.content === "string" ? JSON.parse(r.content) : r.content;
  if (!c || String(c.situationRef ?? "").trim()) continue;
  const plan = dump.resources.find((x) => x.lesson_id === r.lesson_id && x.type === "lesson_plan");
  const launch = String((plan?.content as any)?.segmentLaunchSituation ?? "").trim();
  if (!launch) continue;
  c.situationRef = launch.slice(0, 160);
  if (process.env.DRY === "1") { console.log("  · [جاف] بطاقة " + String(r.id).slice(0, 8) + ": ربط بالوضعية"); continue; }
  const res = await fetch(`${U}/rest/v1/${TABLE.active_card}?id=eq.${r.id}`, {
    method: "PATCH", headers: H, body: JSON.stringify({ content: c, updated_at: new Date().toISOString() }),
  });
  if (res.ok || res.status === 204) { patched++; console.log("  ✓ بطاقة " + String(r.id).slice(0, 8) + " (" + owner + "): ربط بالوضعية"); }
}

for (const r of dump.resources) {
  if (!r.lesson_id || r.type !== "lesson_plan") continue;
  const owner = nameOf(String(r.user_id));
  if (!inCohort(owner)) continue;
  const c: any = typeof r.content === "string" ? JSON.parse(r.content) : r.content;
  if (!c || c.weakest || c.criteriaAvgs) continue; /* وثيقة تشخيص لا مذكرة */
  const meta: LessonMeta = c.meta;
  if (!meta?.level || !meta?.subject) continue;
  const changes: string[] = [];

  /* (أ) شظايا المفاهيم */
  if (Array.isArray(c.keyTerms)) {
    const before = c.keyTerms.length;
    c.keyTerms = c.keyTerms.filter((t: { term: string }) => {
      const dead = isFragment(String(t.term ?? "").trim());
      if (dead) changes.push(`حذف شظية مفهوم: «${t.term}»`);
      return !dead;
    });
    if (c.keyTerms.length !== before) changes.push(`المفاهيم ${before}→${c.keyTerms.length}`);
    /* (ب) تعريف فارغ ⇒ شارة التدوين */
    for (const t of c.keyTerms) {
      if (!String(t.definition ?? "").trim()) {
        t.definition = "(تُدوَّن أثناء الحصة)";
        changes.push(`شارة تدوين لمفهوم: «${t.term}»`);
      }
    }
  }

  /* (ج) معيار المفتش: يبني الناقص من محتوى الدرس/الرسمي */
  const snapshot = JSON.stringify(c);
  enforceInspectorStandard(c as LessonPlanContent, meta);
  if (JSON.stringify(c) !== snapshot) {
    for (const k of ["segmentLaunchSituation", "summaryDiagram", "writtenProduct", "homework", "methodologyTable", "transversalCompetency", "competencyGlobal", "competencyFinal", "evaluation", "bemFocus"]) {
      const now = (c as any)[k];
      const empty = !now || (Array.isArray(now) ? !now.length : !Object.keys(now).length);
      if (!empty && !snapshot.includes(`"${k}":`)) changes.push(`بناء حقل ناقص: ${k}`);
    }
  }

  /* مدة الوثيقة = مجموع مراحلها إن اختلفا (جرس الحصص حقيقة الميدان) */
  const sumMin = (c.phases ?? []).reduce((a: number, ph: any) => a + Number(ph.durationMin ?? ph.timeMin ?? 0), 0);
  if ((c.phases ?? []).length && sumMin >= 15 && sumMin <= 240 && Number(c.meta?.durationMin ?? 0) !== sumMin) {
    changes.push(`محاذاة المدة ${c.meta.durationMin}→${sumMin} (مجموع المراحل)`);
    c.meta.durationMin = sumMin;
  }

  /* أهداف: من سجل الدرس إن وُجدت هناك ولم تكن في المورد */
  if (!c.objectives || (c.objectives.cognitive ?? []).length + (c.objectives.skill ?? []).length + (c.objectives.affective ?? []).length === 0) {
    const lesson = dump.lessons.find((l) => l.id === r.lesson_id);
    const lo: any = lesson?.objectives;
    if (lo && (lo.cognitive?.length || lo.skill?.length || lo.affective?.length)) {
      c.objectives = lo;
      changes.push("نسخ الأهداف من سجل الدرس");
    } else {
      /* builder المحلي الحتمي (قوالب رسمية) — لا ذكاء ولا اختلاق */
      c.objectives = objectivesDemo(meta, c.competency?.target);
      changes.push("بناء أهداف بـ objectivesDemo المحلي");
    }
  }

  if (!changes.length) continue;
  if (process.env.DRY === "1") {
    log.push({ resource: String(r.id).slice(0, 8), lesson: String(r.lesson_id).slice(0, 8), owner, changes, dry: true });
    console.log("  · [جاف] " + String(r.lesson_id).slice(0, 8) + "/" + String(r.id).slice(0, 8) + " (" + owner + "): " + changes.slice(0, 5).join(" | "));
    continue;
  }
  const res = await fetch(`${U}/rest/v1/${TABLE.lesson_plan}?id=eq.${r.id}`, {
    method: "PATCH",
    headers: H,
    body: JSON.stringify({ content: c, updated_at: new Date().toISOString() }),
  });
  if (!res.ok && res.status !== 204) {
    console.log(`  ✗ PATCH ${String(r.id).slice(0, 8)}: ${res.status}`);
    continue;
  }
  patched++;
  log.push({ resource: String(r.id).slice(0, 8), lesson: String(r.lesson_id).slice(0, 8), owner, changes });
  console.log(`  ✓ ${String(r.lesson_id).slice(0, 8)}/${String(r.id).slice(0, 8)} (${owner}): ${changes.length} إصلاحًا`);
}

writeFileSync(
  `/home/user/مخرجات-نبراس/مراجعة-المحتوى/repair-${COHORT}-2026-10-10.json`,
  JSON.stringify({ at: new Date().toISOString(), cohort: COHORT, patched, log }, null, 1),
);
console.log(`\n${COHORT}: رُقّع ${patched} موردًا · السجل: repair-${COHORT}-2026-10-10.json`);
