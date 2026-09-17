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

  /* هيكل JSON كامل — النماذج تلتزم البنية حين تُعرض عليها صريحة */
  const skeleton = `## صيغة JSON المطلوبة (أعد هذه البنية بالضبط — بلا أي نص خارج JSON):
{ "kind": "exam", "title": "اختبار ${semLabel} في مادة ${combined.isCombined ? "التاريخ والجغرافيا" : subject}", "instructions": "تعليمات عامة موجزة للتلميذ", "durationMin": ${combined.durationMin}, "totalPoints": ${combined.totalPoints}, "questions": [
  { "subject": "${combined.isCombined ? "التاريخ" : subject}", "part": 1, "type": "short", "text": "وضعية بسيطة مستقلة", "document": "السند إن لزم", "points": 2, "bloom": "remember", "difficulty": "easy", "answer": "الإجابة النموذجية" },
  { "subject": "${combined.isCombined ? "التاريخ" : subject}", "part": 1, "type": "mcq", "text": "سؤال اختيار من متعدد", "options": [ { "text": "خيار صحيح", "isCorrect": true }, { "text": "خيار", "isCorrect": false }, { "text": "خيار", "isCorrect": false } ], "points": 2, "bloom": "understand", "difficulty": "easy", "answer": "الخيار الصحيح مع تعليل قصير" },
  { "subject": "${combined.isCombined ? "التاريخ" : subject}", "part": 2, "type": "integration", "text": "تعليمة الوضعية الإدماجية", "document": "نص السند كاملًا", "points": 6, "bloom": "analyze", "difficulty": "hard", "answer": "الإجابة النموذجية + شبكة التقويم بالمعايير الأربعة" }${combined.isCombined ? `,
  { "subject": "الجغرافيا", "part": 1, "type": "fill_blank", "text": "وضعية جغرافية بسيطة", "points": 2, "bloom": "understand", "difficulty": "easy", "answer": "الكلمات الناقصة" },
  { "subject": "الجغرافيا", "part": 2, "type": "integration", "text": "تعليمة الوضعية الإدماجية في الجغرافيا", "document": "السند الجغرافي", "points": 6, "bloom": "analyze", "difficulty": "hard", "answer": "الإجابة النموذجية + الشبكة" }` : ""} ] }`;

  return {
    system: PEDAGOGUE_SYSTEM,
    version: "semester-exam-v2",
    user: `أنشئ **اختبار ${semLabel}** الرسمي الكامل — من وضعيات دُرست فعلاً في أقسام هذا الأستاذ.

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

## قواعد صارمة إضافية:
1. **كل سؤال يجب أن يقيس وضعية من القائمة أعلاه** — لا تخترع مواضيع لم تُدرس (إلا المادة الناقصة المذكورة في الملاحظة أعلاه إن وُجدت).
2. **مطابقة المادة**: أسئلة التاريخ من وضعيات التاريخ حصرًا وأسئلة الجغرافيا من وضعيات الجغرافيا حصرًا.
3. في الجزء الأول: وزّع الأسئلة على الوضعيات المدروسة بالتساوي تقريبًا.
4. الوضعية الإدماجية في كل مادة يجب أن تُركّب مفاهيم من وضعيات متعددة من المقطع.
5. أدرج "part": 1 أو 2، و"subject": "${combined.isCombined ? "التاريخ أو الجغرافيا" : subject}" لكل سؤال.
6. خيارات «الاختيار من متعدد» كائنات { "text", "isCorrect" } حصرًا — خيار صحيح واحد فقط.
7. اجعل العنوان: «اختبار ${semLabel} في مادة ${combined.isCombined ? "التاريخ والجغرافيا" : subject}».
8. المدة: ${combined.durationMin} دقيقة | المجموع: ${combined.totalPoints} نقطة.`, 
  };
}
