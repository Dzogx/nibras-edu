import { getCombinedExamStructure } from "@/data/assessment-rules";
import { isDetectorExamPaper } from "@/lib/document-lifecycle";
import { auditExamGrounding } from "@/services/exam-grounding";
import { deterministicNormalize, validateDocument } from "@/services/pedagogical-spec";

/* ============================================================
 * إعادة التحقق الحتمي لورقة التقويم التحصيلي بعد التوليد (P0-1/P0-3)
 *
 * المشكلة التي يعالجها (تدقيق 28 نوفمبر 2026): الاعتماد والتعديل لم يكونا يعيدان
 * التحقق، فكانت ورقة كُسر فيها توزيع 13/7 بعد التحقق تُعتمد وتُصدَّر بدرجة قديمة.
 *
 * القواعد:
 * - الفحص هنا حتمي بالكامل (علامات، بنية، إدماج، سندات بلا أصل) — لا استنتاج دلالي ولا AI.
 * - ما يتطلب حزم المصادر (إشارة إلى وسيلة إعلام غير واردة، تاريخ خارج الحزمة،
 *   معايير المفتش) لا يُعاد حسابه هنا؛ يُحمَل كما خُزِّن ولا يُمحى بالتعديل.
 * - يقتصر على أوراق التحصيلي المولَّدة عبر pipeline
 *   (provenance.generator = semester_exam) وأوراق detector الحتمية
 *   (مختومة بـgenerator=detector أو قديمة بـpaperSource=detector)، حتى لا
 *   يتغير سلوك بقية أنواع التقويم — ومنها فروض pipeline (generator=exam).
 * ============================================================ */

interface ExamLike {
  kind?: string;
  questions?: unknown[];
  paperSource?: string;
  provenance?: { generator?: string };
  examMeta?: { level?: string; subject?: string };
  paperSettings?: { level?: string; subject?: string };
  validation?: { issues?: string[] };
  validationIssues?: string[];
}

/** هل الوثيقة ورقة تحصيلي مولَّدة تُعاد معها قواعد التحقق الحتمية؟ */
export function isRevalidatableExam(content: unknown): boolean {
  const c = (content ?? {}) as ExamLike;
  return (
    c.kind === "exam" &&
    (c.provenance?.generator === "semester_exam" || isDetectorExamPaper(c)) &&
    Array.isArray(c.questions) &&
    c.questions.length > 0
  );
}

/** القضايا المخزَّنة حاليًا في الوثيقة (كائن التحقق + الحقل القديم) بلا تكرار */
export function storedIssuesOf(content: unknown): string[] {
  const c = (content ?? {}) as ExamLike;
  return dedupeIssues([...(c.validation?.issues ?? []), ...(c.validationIssues ?? [])]);
}

export function dedupeIssues(issues: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of issues) {
    const issue = String(raw ?? "").trim();
    if (!issue || seen.has(issue)) continue;
    seen.add(issue);
    out.push(issue);
  }
  return out;
}

/** قضية تُسجَّل حين يتعذّر الفحص الآلي لبنية غير مألوفة: لا تمرّ بصمت ولا تُسقط الطلب (500) */
export const UNVERIFIABLE_ISSUE = "تعذّر التحقق الآلي من بنية الورقة (محتوى غير مألوف) — راجعها يدويًا قبل الاعتماد.";

/** تحقق حتمي طازج من المحتوى الحالي: نفس قواعد التوليد بلا حزم مصادر */
export function freshExamIssues(content: unknown): { issues: string[]; score: number } {
  try {
    return freshExamIssuesUnsafe(content);
  } catch {
    // بنية مشوّهة (أسئلة null، مصادر ليست مصفوفة…): تُعامَل كقضية تستلزم إقرارًا صريحًا
    return { issues: [UNVERIFIABLE_ISSUE], score: 0 };
  }
}

function freshExamIssuesUnsafe(content: unknown): { issues: string[]; score: number } {
  const c = (content ?? {}) as ExamLike;
  const level = c.examMeta?.level ?? c.paperSettings?.level;
  const subject = c.examMeta?.subject ?? c.paperSettings?.subject;
  const expectedPoints = level && subject ? getCombinedExamStructure(level, subject).totalPoints : undefined;
  const extra = { level, subject, expectedPoints };

  const normalized = deterministicNormalize("semester_exam", content, extra);
  const typed = validateDocument("semester_exam", normalized.data, extra);
  const grounding = auditExamGrounding((c.questions ?? []) as never, "");
  const issues = dedupeIssues([...normalized.issues, ...typed.issues, ...grounding]);
  const score = Math.max(0, typed.score - (normalized.issues.length > 0 ? 10 : 0));
  return { issues, score };
}

/**
 * القضايا التي تبقى معلَّقة بعد تعديل: الطازجة للمحتوى الجديد + ما كان مخزَّنًا
 * ولم يكن ناتجًا عن الفحص الحتمي للمحتوى السابق (أي قضايا التأصيل/المفتش المبنية
 * على حزم لا نملكها هنا). التعديل لا يمحو قضية؛ يمحوها إعادة تحقق تثبت زوالها.
 */
export function outstandingAfterEdit(prev: unknown, next: unknown): { issues: string[]; score: number } {
  const priorFresh = new Set(freshExamIssues(prev).issues);
  const carried = storedIssuesOf(prev).filter((issue) => !priorFresh.has(issue));
  const now = freshExamIssues(next);
  return { issues: dedupeIssues([...now.issues, ...carried]), score: now.score };
}

/** القضايا التي يجب أن يقرّ بها الأستاذ قبل الاعتماد: الطازجة + المخزَّنة */
export function outstandingForApproval(content: unknown): { issues: string[]; score: number } {
  const fresh = freshExamIssues(content);
  return { issues: dedupeIssues([...fresh.issues, ...storedIssuesOf(content)]), score: fresh.score };
}

/** مطابقة الإقرار لنص القضية بعد توحيد المسافات */
export function normalizeIssue(issue: string): string {
  return issue.replace(/\s+/g, " ").trim();
}

/** القضايا الخالية من إقرار صريح بنصّها */
export function unacknowledgedIssues(outstanding: string[], acknowledged: string[] | undefined): string[] {
  const acked = new Set((acknowledged ?? []).map(normalizeIssue));
  return outstanding.filter((issue) => !acked.has(normalizeIssue(issue)));
}
