import { PEDAGOGUE_SYSTEM, type PromptSpec } from "./base";
import { buildOfficialExamSpec, getCombinedExamStructure, semesterLabels } from "@/data/assessment-rules";

/* ============================================================
 * مولّد اختبار الفصل التلقائي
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

  return {
    system: PEDAGOGUE_SYSTEM,
    version: "semester-exam-v1",
    user: `أنشئ **اختبار ${semLabel}** الرسمي الكامل — من وضعيات دُرست فعلاً في أقسام هذا الأستاذ.

## السياق:
- المستوى: ${level}
- المادة: ${combined.isCombined ? "التاريخ والجغرافيا (مشترك)" : subject}
- عدد المتعلمين: ${input.learnerCount ?? 32}

${officialSpec}

## الوضعيات التي دُرست فعلاً (مصدر الأسئلة — لا تخرج عنها):
${situationsText}
${insights}

## قواعد صارمة إضافية:
1. **كل سؤال يجب أن يقيس وضعية من القائمة أعلاه** — لا تخترع مواضيع لم تُدرس.
2. في الجزء الأول: وزّع الأسئلة على الوضعيات المدروسة بالتساوي تقريبًا.
3. الوضعية الإدماجية في كل مادة يجب أن تُركّب مفاهيم من وضعيات متعددة من المقطع.
4. أدرج "part": 1 أو 2، و"subject": "التاريخ" أو "الجغرافيا" لكل سؤال.
5. اجعل العنوان: «اختبار ${semLabel} في مادة ${combined.isCombined ? "التاريخ والجغرافيا" : subject}».
6. المدة: ${combined.durationMin} دقيقة | المجموع: ${combined.totalPoints} نقطة.`,
  };
}
