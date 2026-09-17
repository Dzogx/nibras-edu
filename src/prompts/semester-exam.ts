import { PEDAGOGUE_SYSTEM, type PromptSpec } from "./base";
import { buildOfficialExamSpec, getCombinedExamStructure, semesterLabels } from "@/data/assessment-rules";

/* ============================================================
 * مولّد التقويم التحصيلي التلقائي
 * يجمع من مذكرات الأستاذ المعتمدة + تصحيحاته المحفوظة
 * الوضعيات المدروسة فعلاً ويولّد منها اختباراً رسمياً كاملاً
 * ============================================================ */

export interface TaughtSituation {
  title: string;
  segment: string;
  subject: string;
  competency?: string;
  /** أضعف معيار عند القسم في هذه الوضعية (من التصحيحات) */
  weakestCriterion?: string;
}

export function buildSemesterExamPrompt(input: {
  level: string;
  subject: string;
  semester: 1 | 2 | 3;
  situations: TaughtSituation[];
  /** متوسط أضعف معيار عام (من لوحة القسم) */
  overallWeakest?: string;
  /** عدد المتعلمين */
  learnerCount?: number;
}): PromptSpec {
  const { level, subject, semester, situations } = input;
  const semLabel = semesterLabels[semester];
  const combined = getCombinedExamStructure(level, subject);

  // تنظيم الوضعيات حسب المادة
  const bySubject = new Map<string, TaughtSituation[]>();
  for (const s of situations) {
    const list = bySubject.get(s.subject) ?? [];
    list.push(s);
    bySubject.set(s.subject, list);
  }

  const situationsText = [...bySubject.entries()]
    .map(([subj, list]) => {
      return `### ${subj} — الوضعيات المدروسة في ${semLabel}:
${list
  .map(
    (s) =>
      `- «${s.title}» (المقطع: ${s.segment})${s.competency ? ` — الكفاءة: ${s.competency}` : ""}${s.weakestCriterion ? ` — تعثر القسم في: ${s.weakestCriterion}` : ""}`,
  )
  .join("\n")}`;
    })
    .join("\n\n");

  const officialSpec = buildOfficialExamSpec({
    level,
    subject,
    segment: `مقاطع ${semLabel}`,
    situations: situations.map((s) => s.title).join("، "),
  });

  const insights = input.overallWeakest
    ? `\n## رؤية من تصحيحاتك المحفوظة:
أضعف معيار عام عند القسم هو: **${input.overallWeakest}** — وزّع أسئلة الاختبار بحيث تُتاح للتلميذ فرصة إثبات تقدمه في هذا المعيار تحديدًا (دون تخفييف بقية المعايير).`
    : "";

  /* الورقة المشتركة: مادة بلا مذكرات → أسئلتها من موضوعات المقطع الرسمية */
  const missingSubjects = combined.isCombined
    ? ["التاريخ", "الجغرافيا"].filter((subj) => !bySubject.has(subj))
    : [];
  const missingNote =
    missingSubjects.length > 0
      ? `\n## ملاحظة مهمة:\nلا توجد مذكرات ${missingSubjects.join(" ولا ")} مسجلة في هذا الفصل — اجعل أسئلة ${missingSubjects.join(" و")} من **موضوعات ${semLabel} الرسمية للمستوى** (البرنامج الرسمي لمقطع ${semLabel}).`
      : "";

  /* هيكل JSON — البنية الرسمية: جزء تاريخ ثم جزء جغرافيا، وكل بند وضعية */
  const skeleton = `## صيغة JSON (أعدها بالضبط — بلا أي نص خارج JSON):

**البنية الرسمية للتقويم التحصيلي المشترك:**
- **الجزء الأول: التاريخ** — وضعيات بسيطة ثم الوضعية الإدماجية
- **الجزء الثاني: الجغرافيا** — وضعيات بسيطة ثم الوضعية الإدماجية

{ "kind": "exam", "title": "التقويم التحصيلي ${semLabel} — ${combined.isCombined ? "التاريخ والجغرافيا" : subject}", "instructions": "تعليمات عامة موجزة", "durationMin": ${combined.durationMin}, "totalPoints": ${combined.totalPoints}, "questions": [
  {"subject": "التاريخ", "part": 1, "type": "short", "text": "نص الوضعية الأولى في التاريخ (بصياغة وضعية-مشكلة لا سؤال مباشر)", "document": "السند إن لزم", "points": 2, "bloom": "remember", "difficulty": "easy", "answer": "الإجابة النموذجية"},
  {"subject": "التاريخ", "part": 1, "type": "mcq", "text": "نص الوضعية الثانية (اختيار من متعدد بصياغة وضعية)", "options": [{"text": "صحيح", "isCorrect": true}, {"text": "خطأ", "isCorrect": false}], "points": 2, "bloom": "understand", "difficulty": "easy", "answer": "الصحيح مع تعليل"},
  {"subject": "التاريخ", "part": 2, "type": "integration", "text": "تعليمة الوضعية الإدماجية في التاريخ — تُركّب مفاهيم من وضعيات متعددة", "document": "نص السند كاملًا (وثيقة، نص تاريخي، مبيان...)", "points": ${combined.isCombined ? "4" : "8"}, "bloom": "analyze", "difficulty": "hard", "answer": "الإجابة النموذجية + شبكة التقويم بالمعايير الأربعة"}${combined.isCombined ? `,
  {"subject": "الجغرافيا", "part": 1, "type": "short", "text": "نص الوضعية الأولى في الجغرافيا", "document": "السند إن لزم", "points": 2, "bloom": "remember", "difficulty": "easy", "answer": "الإجابة"},
  {"subject": "الجغرافيا", "part": 1, "type": "fill_blank", "text": "وضعية جغرافية بسيطة بفراغ", "points": 2, "bloom": "understand", "difficulty": "easy", "answer": "الكلمات الناقصة"},
  {"subject": "الجغرافيا", "part": 2, "type": "integration", "text": "تعليمة الوضعية الإدماجية في الجغرافيا — تُركّب مفاهيم من وضعيات متعددة", "document": "السند الجغرافي (خريطة، مبيان، جدول...)", "points": 3, "bloom": "analyze", "difficulty": "hard", "answer": "الإجابة + الشبكة"}` : ""} ] }

**ترتيب الوضعيات في المصفوفة: كل وضعيات التاريخ أولًا (جزء 1 ثم جزء 2) ثم كل وضعيات الجغرافيا (جزء 1 ثم جزء 2).**`;

  return {
    system: PEDAGOGUE_SYSTEM,
    version: "semester-exam-v2",
    user: `أنشئ **التقويم التحصيلي ${semLabel}** الرسمي — من وضعيات دُرست فعلاً في أقسام هذا الأستاذ. البنية: **الجزء الأول: التاريخ** (وضعيات بسيطة + وضعية إدماجية) ثم **الجزء الثاني: الجغرافيا** (وضعيات بسيطة + وضعية إدماجية).

## السياق:
- المستوى: ${level}
- المادة: ${combined.isCombined ? "التاريخ والجغرافيا (مشترك)" : subject}
- عدد المتعلمين: ${input.learnerCount ?? 32}

${officialSpec}

## الوضعيات التي دُرست فعلاً (مصدر الأسئلة — لا تخرج عنها):
${situationsText}
${missingNote}
${insights}

${skeleton}

## قواعد صارمة:
1. **صياغة الوضعيات**: كل بند يُصاغ كـ«وضعية» لا سؤال مباشر — سياق قصير + تعليمة بفعل إجرائي (استنتج، حلل، علل، قارن...).
2. **كل وضعية تقيس وضعية مدروسة من القائمة أعلاه** — لا تخرج عنها.
3. **مطابقة المادة**: وضعيات التاريخ من مقرر التاريخ حصرًا ووضعيات الجغرافيا من مقرر الجغرافيا حصرًا.
4. **الجزء الأول** في كل مادة: وضعيات بسيطة مستقلة متدرجة الصعوبة.
5. **الجزء الثاني** في كل مادة: وضعية إدماجية واحدة تُركّب مفاهيم من وضعيات متعددة من المقطع، مع سند وثائقي كامل.
6. **ترتيب المصفوفة**: كل وضعيات التاريخ (جزء 1 ثم جزء 2) ← ثم كل وضعيات الجغرافيا (جزء 1 ثم جزء 2).
7. خيارات «الاختيار من متعدد»: كائنات { "text", "isCorrect" } — خيار صحيح واحد.
8. العنوان: «التقويم التحصيلي ${semLabel} — ${combined.isCombined ? "التاريخ والجغرافيا" : subject}».
9. المدة: ${combined.durationMin} دقيقة | المجموع: ${combined.totalPoints} نقطة.
10. كل وضعية إدماجية يجب أن تشمل في "answer" شبكة التقويم بالمعايير الأربعة (الملاءمة، أدوات المادة، الانسجام، الإتقان).`, 
  };
}
