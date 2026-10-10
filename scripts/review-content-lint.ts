/* ============================================================
 * مصحّة محتوى الوثائق المولّدة — تفحص كل مورد مرتبط بدرس
 * (محلي المحرك أو الذكاء) ضد قواعد المنصة الصريحة:
 *   1 اكتمال meta · 2 مراحل ≥3 وأزمنة = المدة · 3 أهداف ≥3
 *   4 مفاهيم: تعريف فارغ ⇒ «تُدوَّن أثناء الحصة» · 5 منتوج كتابي
 *   6 لا نوابض/placeholder · 7 أرقام غربية · 8 لا بُتر في الجمل
 *   9 PR-8: لا تسريب وضعيات جزئية · 10 وضعية مشكلة حقيقية
 *   11 بطاقة تعلم نشط: مهام ≥2 ومرتبطة بالوضعية
 *   12 تقويم: أسئلة بمعيار رسمي
 * الاستعمال: npx vite-node scripts/review-content-lint.ts
 * ============================================================ */
import { readFileSync, writeFileSync } from "node:fs";

type Obj = Record<string, any>;
const dump = JSON.parse(readFileSync("/home/user/مخرجات-نبراس/مراجعة-المحتوى/dump.json", "utf8")) as {
  profiles: { id: string; full_name?: string }[];
  lessons: Obj[];
  resources: Obj[];
};

const nameOf = (id: string) => dump.profiles.find((p) => p.id === id)?.full_name ?? id.slice(0, 8);
const lessonOf = new Map(dump.lessons.map((l) => [l.id as string, l]));

const PLACEHOLDER = /\b(TODO|FIXME|lorem|NaN|undefined|XXX)\b|\[object Object\]/;
const ARABIC_DIGITS = /[٠-٩]/;
const ENDS_OK = /[.!?…»\])0-9]\s*$/;

interface Finding {
  check: string;
  severity: "high" | "mid" | "low";
  resource: string;
  type: string;
  lesson: string;
  owner: string;
  detail: string;
}
const findings: Finding[] = [];
const add = (check: string, severity: Finding["severity"], r: Obj, detail: string) =>
  findings.push({
    check,
    severity,
    resource: String(r.id).slice(0, 8),
    type: String(r.type),
    lesson: String(r.lesson_id ?? "-").slice(0, 8),
    owner: nameOf(String(r.user_id)),
    detail,
  });

/* أفواج: حقيقي/عرض · صنادق عرض · تدريبات داخلية */
const REAL = ["الهاشمي عبيدلي", "الأستاذ الهاشمي عبيدلي — عرض الخبراء", "حساب التدقيق الخارجي"];
const SANDBOX = ["وضع المعاينة", "جودة ثانية", "برهان القيمة", "احتياطي"];
const COHORT = (process.env.COHORT ?? "real") as "real" | "sandbox" | "drills" | "all";
const ownerName = (r: Obj) => nameOf(String(r.user_id));
const scoped = dump.resources.filter((r) => {
  if (!r.lesson_id) return false;
  const n = ownerName(r);
  if (COHORT === "all") return true;
  if (COHORT === "real") return REAL.includes(n);
  if (COHORT === "sandbox") return SANDBOX.includes(n);
  return !REAL.includes(n) && !SANDBOX.includes(n);
});
console.log(`نطاق المراجعة: ${scoped.length} موردًا مرتبطًا بدروس (${dump.lessons.length} درسًا)`);

let orphans = 0;
for (const r of scoped) {
  const c: Obj = typeof r.content === "string" ? JSON.parse(r.content) : r.content ?? {};
  const lesson = lessonOf.get(String(r.lesson_id));
  if (!lesson) { orphans++; add("orphan", "mid", r, "مورد يشير إلى درس محذوف"); continue; }

  /* 6 نوابض */
  const blob = JSON.stringify(c);
  if (PLACEHOLDER.test(blob)) add("placeholder", "high", r, "نص نابض داخل المحتوى");
  /* 7 أرقام هندية */
  if (ARABIC_DIGITS.test(blob)) add("arabic-digits", "mid", r, "أرقام مشرقية داخل وثيقة");

  /* وثائق تشخيص القسم تُخزَّن في جدول lesson_plans وليست مذكرات */
  const isDiagnosis = r.type === "lesson_plan" && (c.weakest || c.criteriaAvgs);
  if (isDiagnosis) {
    if (!String(c.weakest?.label ?? "").trim()) add("diagnosis", "mid", r, "تشخيص بلا معيار أضعف");
    continue;
  }
  if (r.type === "lesson_plan") {
    const meta: Obj = c.meta ?? {};
    for (const k of ["country", "cycle", "level", "subject", "unit", "title"])
      if (!String(meta[k] ?? "").trim()) add("meta", "high", r, `حقل meta.${k} فارغ`);
    const dur = Number(meta.durationMin ?? 0);
    if (!(dur >= 15 && dur <= 240)) add("meta", "mid", r, `مدة غير منطقية ${dur}`);

    const phases: Obj[] = c.phases ?? [];
    if (phases.length < 3) add("phases", "high", r, `مراحل=${phases.length} < 3`);
    let sum = 0;
    for (const [i, ph] of phases.entries()) {
      if (!String(ph.title ?? "").trim()) add("phases", "mid", r, `عنوان المرحلة ${i + 1} فارغ`);
      for (const k of ["teacherRole", "learnerRole", "activity"])
        if (!String(ph[k] ?? "").trim()) add("phases", "mid", r, `المرحلة ${i + 1}: ${k} فارغ`);
      sum += Number(ph.durationMin ?? ph.timeMin ?? 0);
    }
    if (phases.length && dur && sum !== dur) add("phases", "mid", r, `مجموع أزمنة المراحل ${sum} ≠ المدة ${dur}`);

    const obj = c.objectives ?? {};
    const total = (obj.cognitive?.length ?? 0) + (obj.skill?.length ?? 0) + (obj.affective?.length ?? 0);
    if (total < 3) add("objectives", "high", r, `أهداف=${total} < 3`);

    for (const [i, t] of (c.keyTerms ?? []).entries() as [number, Obj][]) {
      if (!String(t.term ?? "").trim()) add("concepts", "mid", r, `مفهوم ${i + 1} بلا مصطلح`);
      else if (!String(t.definition ?? "").trim() && !JSON.stringify(t).includes("تُدوَّن أثناء الحصة"))
        add("concepts", "high", r, `تعريف «${String(t.term).slice(0, 24)}» فارغ بلا شارة التدوين`);
    }

    const wp = c.writtenProduct ?? [];
    if (!wp.length) add("written-product", "high", r, "لا منتوج كتابي");
    else for (const [i, w] of (wp as Obj[]).entries())
      if (!String(w.title ?? "").trim() || !String(w.body ?? "").trim()) add("written-product", "mid", r, `منتوج ${i + 1} ناقص`);

    /* 8 بُتر: فقرات المنتوج والخلاصة */
    for (const w of wp as Obj[]) {
      const body = String(w.body ?? "").trim();
      const endsBad = /[،،]\s*$|…$|\s(و|أو|من|إلى|في|على|ثم|فـ)$/ .test(body);
      if (body.length > 60 && !ENDS_OK.test(body) && endsBad) add("truncation", "low", r, `منتوج «${String(w.title).slice(0, 18)}» ينتهي وسط جملة: …${body.slice(-24)}`);
    }
    const summary = String(c.summary ?? "").trim();
    const sumBad = /[،،]\s*$|…$|\s(و|أو|من|إلى|في|على|ثم|فـ)$/.test(summary);
    if (summary.length > 60 && !ENDS_OK.test(summary) && sumBad) add("truncation", "low", r, `خلاصة مبتورة: …${summary.slice(-24)}`);

    /* 9 PR-8 */
    if (Array.isArray(c.partialSituations) && c.partialSituations.length && (c.keyTerms ?? []).length)
      add("pr8", "high", r, "تسريب وضعيات جزئية مع مفاهيم KB");

    /* 10 وضعية */
    const sit = c.situation ?? c.learningSituation ?? {};
    const sitText = String(c.segmentLaunchSituation ?? sit.text ?? sit.statement ?? "").trim();
    if (sitText.length < 80) add("situation", "mid", r, `نص الوضعية قصير (${sitText.length})`);
  }

  if (r.type === "active_card") {
    const tasks: Obj[] = c.tasks ?? c.steps ?? c.missions ?? [];
    if (tasks.length < 2) add("card-tasks", "high", r, `مهام البطاقة=${tasks.length} < 2`);
    /* الارتباط بالوضعية: مشاركة ≥3 كلمات محتوى مع وضعية الدرس */
    const lp = dump.resources.find((x) => x.lesson_id === r.lesson_id && x.type === "lesson_plan");
    const lpSit = lp ? String(((lp.content as Obj)?.situation?.text) ?? "").trim() : "";
    if (lpSit) {
      const words = new Set(lpSit.split(/\s+/).filter((w) => w.length > 4));
      const cardWords = blob.split(/\s+/).filter((w) => w.length > 4);
      const shared = cardWords.filter((w) => words.has(w)).length;
      if (shared < 3) add("card-situation", "mid", r, `البطاقة لا تشترك مع وضعية الدرس إلا بـ${shared} كلمة`);
    }
  }

  if (r.type === "assessment") {
    const qs: Obj[] = c.questions ?? c.items ?? [];
    if (!qs.length) add("assessment", "high", r, "لا أسئلة");
    for (const [i, q] of qs.entries()) {
      if (!String(q.text ?? q.question ?? "").trim()) add("assessment", "mid", r, `سؤال ${i + 1} بلا نص`);
      if (!q.criterion && !q.criteria) add("assessment-criterion-legacy", "low", r, `سؤال ${i + 1} بلا وسم معيار (وثيقة سابقة لميزة المعايير)`);
    }
  }

  if (["mind_map", "activities", "rubric"].includes(String(r.type))) {
    if (blob.length < 200) add("thin", "mid", r, "محتوى هشّ (<200 محرف)");
  }
}

const byCheck = new Map<string, number>();
for (const f of findings) byCheck.set(f.check, (byCheck.get(f.check) ?? 0) + 1);
console.log(`\n${findings.length} ملاحظة (منها يتامى: ${orphans}):`);
for (const [k, n] of [...byCheck].sort((a, b) => b[1] - a[1])) console.log(`  ${k}: ${n}`);
const bySev = new Map<string, number>();
for (const f of findings) bySev.set(f.severity, (bySev.get(f.severity) ?? 0) + 1);
console.log("خطورة:", [...bySev].map(([s, n]) => `${s}=${n}`).join(" · "));
writeFileSync("/home/user/مخرجات-نبراس/مراجعة-المحتوى/lint-findings.json", JSON.stringify({ at: new Date().toISOString(), total: findings.length, findings }, null, 1));
console.log("التقرير: مخرجات-نبراس/مراجعة-المحتوى/lint-findings.json");
/* عينات عالية الخطورة */
for (const f of findings.filter((x) => x.severity === "high").slice(0, 12))
  console.log(`  ⛔ [${f.type}] ${f.lesson}/${f.resource} (${f.owner}) — ${f.check}: ${f.detail.slice(0, 90)}`);
