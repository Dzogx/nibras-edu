/**
 * رفع حزمة التقويم التحصيلي إلى Supabase — صفًّا لكل ورقة في `assessments`.
 *
 * لماذا هذا السكربت: `src/app/api/generate/semester-exam/route.ts` يحفظ الورقة
 * بعد `buildSemesterPaper` مباشرةً (سلسلة `applyPipelineMeta` + التسليم + الوزن)
 * وهذا الحفظ يحتاج جلسة أستاذ عبر الواجهة. أمّا ما في `عيّنات-الاختبارات/`
 * فمخرَج البناء نفسه لكنه لم يمرّ بتلك السلسلة. فالرفع يبني كل ورقة هنا **ثم**
 * يمرّرها على مدقّق الورقة ومدقّق المعايير الملزِمة قبل أي كتابة: لا صفَّ
 * مسودةً كان يمكن أن يُرفض في الإنتاج. أي ورقة يُعلن البناء تعذّرها أو يفشل
 * فحصها **لا تُرفع** وتُدرج في تقرير الفشل.
 *
 * الاستعمال:
 *   node tools/push-semester.mjs --dry-run        # يبني + يدقّق + يكتب تقريرًا بلا كتابة
 *   node tools/push-semester.mjs --confirm        # يكتب فعلًا (upsert بمفتاح level|subject|semester)
 *
 * البيئة: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (مفتاح الخدمة على الخادم فقط).
 * الوسم: content.pushBatch = "semester-golden-YYYY-MM-DD" حتى تُستخرج الدفعة
 * أو تُحذف وحدها دون المساس بأوراق الأستاذ.
 */
import { writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { buildSemesterPaper } from "/home/user/nibras-edu/src/services/semester-paper";
/* بوابة المعايير الملزِمة: نفس مدقّق الورقة المطبوعة الذي يقيس الحزمة
   (tools/audit-papers.mjs). البوابتان مستقلّتان عن محرّك البناء:
   الأولى بنيوية (نجاح/فشل)، والثانية تُقاس على الورقة كما تُقرأ. */
import { auditPaperQuality } from "/home/user/nibras-edu/src/services/exam-paper-quality";
import { runChecks } from "/home/user/nibras-edu/tools/audit-checks.mjs";

const BATCH = "semester-golden-2026-10-17d";
const LEVELS = ["السنة الأولى متوسط", "السنة الثانية متوسط", "السنة الثالثة متوسط", "السنة الرابعة متوسط"];
const SUBJECTS = ["التاريخ والجغرافيا", "التربية المدنية"];
const SEMESTERS = [1, 2, 3];

const dryRun = !process.argv.includes("--confirm");
const reportPath = process.argv.find((a) => a.startsWith("--report="))?.slice("--report=".length);

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

const rows = [];
const failures = [];
const stats = { built: 0, passed: 0, questions: 0, sum20: 0 };

for (const level of LEVELS) {
  for (const subject of SUBJECTS) {
    for (const semester of SEMESTERS) {
      const tag = `${level} · ${subject} · ف${semester}`;
      const paper = buildSemesterPaper({ level, subject, semester });
      if (paper.blocked) {
        failures.push({ tag, stage: "build", reason: paper.blocked });
        continue;
      }
      stats.built++;
      const sum = paper.questions.reduce((a, q) => a + (q.points ?? 0), 0);
      const audit = auditPaperQuality(paper, {
        level,
        subject,
        semesters: [semester],
        mode: "with-context",
        expectStructuralRoles: true,
        expectScoringGrid: true,
        verbLevelFromText: true,
      });
      /* بنيوية: «لا فحص» ليست فشلًا — الفشل ما نُفِّذ ولم يتحقّق. */
      const failed = audit.checks.filter((c) => !c.pass && !/لا فحص|تُقيَّم آليًا|مراجعة بشرية/.test(c.note ?? ""));
      if (failed.length) {
        failures.push({ tag, stage: "audit", reason: failed.map((c) => `${c.ruleId}: ${c.note ?? ""}`.trim()) });
        continue;
      }
      /* الورقة المطبوعة: 19 معيارًا على المخرَج نفسه */
      const printed = runChecks({
        level,
        subject,
        semester,
        notes: paper.notes,
        totalPoints: paper.totalPoints,
        questions: paper.questions,
      });
      if (printed.length) {
        failures.push({ tag, stage: "printed", reason: printed });
        continue;
      }
      if (Math.abs(sum - 20) > 0.01) {
        failures.push({ tag, stage: "points", reason: `مجموع ${sum}` });
        continue;
      }
      stats.passed++;
      stats.questions += paper.questions.length;
      stats.sum20++;

      rows.push({
        id: randomUUID(),
        /* لا lesson_id: الورقة تُحفظ في المكتبة كحاوية مستقلة، كما يفعل المسار */
        user_id: null, // يُملأ من المتغيّر OWNER_USER_ID أو من صاحب أول ورقة في الدفعة
        title: paper.title,
        kind: "exam",
        content: {
          kind: "exam",
          title: paper.title,
          durationMin: paper.durationMin,
          totalPoints: paper.totalPoints,
          examMeta: paper.examMeta,
          questions: paper.questions,
          situationsUsed: paper.situationsUsed,
          notes: paper.notes,
          approval: { status: "draft" },
          sourceNote: "حزمة ذهبية مولَّدة من الوضعيات الرسمية (tools/push-semester.mjs)",
          paperSettings: {
            examTitle: paper.title,
            level,
            subject,
            showStudentFields: false,
            footerText: "بالتوفيق والنجاح",
            fontFamily: "Traditional Arabic",
            marginsMm: 10,
            fontSizePt: 12,
          },
          pushBatch: BATCH,
          pushKey: `${level}|${subject}|${semester}`,
        },
        total_points: paper.totalPoints,
        duration: paper.durationMin,
      });
    }
  }
}

const report = { batch: BATCH, dryRun, stats, failures, pushed: [], skipped: [] };
console.log(`بناء: ${stats.built} · نجحت الفحوص: ${stats.passed} · أسئلة: ${stats.questions} · مجموع=20: ${stats.sum20} · فشل: ${failures.length}`);
for (const f of failures) console.log(`  ✘ ${f.tag} [${f.stage}] ${JSON.stringify(f.reason)}`);

if (dryRun) {
  console.log("— تجربة بلا كتابة (--dry-run). أضف --confirm للرفع الفعلي.");
} else {
  if (!url || !key) {
    console.error("✘ SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY غير مضبوطين — لم يُكتب شيء.");
    process.exitCode = 1;
  } else {
    const db = createClient(url, key, { auth: { persistSession: false } });
    /* صاحب الدفعة: صريح عبر OWNER_USER_ID، وإلا فمعلَّق (فشل معلن لا صمت) */
    const owner = process.env.OWNER_USER_ID;
    if (!owner) {
      console.error("✘ OWNER_USER_ID غير مضبوط — لا يصلح ترك user_id فارغًا (قيود RLS).");
      process.exitCode = 1;
    } else {
      for (const payload of rows) {
        const row = { ...payload, user_id: owner };
        /* الورقة نفسها تُستبدل لا تُكرَّر: احذف أي صفّ من الدفعة بمفتاحه */
        const { data: old } = await db
          .from("assessments")
          .select("id")
          .eq("user_id", owner)
          .eq("kind", "exam")
          .filter("content->>pushKey", "eq", row.content.pushKey);
        for (const o of old ?? []) await db.from("assessments").delete().eq("id", o.id);
        const { error } = await db.from("assessments").insert(row);
        if (error) {
          failures.push({ tag: row.content.pushKey, stage: "insert", reason: error.message });
          report.failures = failures;
        } else {
          report.pushed.push({ key: row.content.pushKey, id: row.id, questions: row.content.questions.length });
        }
      }
      console.log(`رفع: ${report.pushed.length} ورقة · إخفاق: ${failures.filter((f) => f.stage === "insert").length}`);
    }
  }
}

if (reportPath) {
  writeFileSync(reportPath, JSON.stringify(report, null, 1), "utf8");
  console.log(`تقرير: ${reportPath}`);
}
