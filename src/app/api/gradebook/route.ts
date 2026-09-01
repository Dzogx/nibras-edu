import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { gradebookSchema, type GradeEntry, type GradebookContent } from "@/schemas/gradebook";
import { randomUUID } from "crypto";

/**
 * كشف التنقيط — يُخزَّن داخل lesson.meta.gradebook (مرن، بلا هجرة).
 * يتغذى تلقائيًا من مساعد التصحيح (الوضعية الإدماجية).
 */
export const dynamic = "force-dynamic";

const gradebookKey = "gradebook";

async function getGradebook(repo: Awaited<ReturnType<typeof getRepository>>, userId: string, lessonId: string): Promise<GradebookContent> {
  const lesson = await repo.getLesson(userId, lessonId);
  if (!lesson) return { className: "", entries: [] };
  const meta = (lesson.meta ?? {}) as Record<string, unknown>;
  const raw = meta[gradebookKey];
  const parsed = gradebookSchema.safeParse(raw);
  return parsed.success ? parsed.data : { className: "", entries: [] };
}

async function saveGradebook(repo: Awaited<ReturnType<typeof getRepository>>, userId: string, lessonId: string, gb: GradebookContent) {
  const lesson = await repo.getLesson(userId, lessonId);
  if (!lesson) throw new Error("الدرس غير موجود");
  const meta = { ...lesson.meta, [gradebookKey]: gb } as Record<string, unknown>;
  await repo.updateLesson(userId, lessonId, { meta: meta as never });
}

/** GET: جلب كشف التنقيط + إحصاءات */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const url = new URL(request.url);
    const lessonId = url.searchParams.get("lessonId");
    if (!lessonId) return fail("lessonId مطلوب", "BAD_REQUEST", 400);

    const repo = await getRepository();
    const gb = await getGradebook(repo, user.id, lessonId);

    // إحصاءات
    const byStudent = new Map<string, GradeEntry[]>();
    for (const e of gb.entries) {
      const list = byStudent.get(e.studentName) ?? [];
      list.push(e);
      byStudent.set(e.studentName, list);
    }

    const students = [...byStudent.entries()].map(([name, entries]) => {
      const avg = entries.reduce((a, e) => a + e.score, 0) / entries.length;
      const weakest = entries
        .map((e) => e.weakestCriterion)
        .filter((x): x is string => Boolean(x))
        .sort((a, b) => a.localeCompare(b))[0];
      return {
        name,
        count: entries.length,
        average: Math.round(avg * 2) / 2,
        lastScore: entries[entries.length - 1]?.score ?? 0,
        trend: entries.length >= 2 ? (entries[entries.length - 1]!.score >= entries[entries.length - 2]!.score ? "up" : "down") : "flat",
        weakest,
        entries: entries.map((e) => ({ title: e.assessmentTitle, score: e.score, kind: e.kind, date: e.date })),
      };
    }).sort((a, b) => b.average - a.average);

    const classAvg = gb.entries.length > 0
      ? Math.round((gb.entries.reduce((a, e) => a + e.score, 0) / gb.entries.length) * 2) / 2
      : 0;

    // توزيع المستويات
    const distribution = { excellent: 0, good: 0, average: 0, weak: 0, veryWeak: 0 };
    for (const s of students) {
      if (s.average >= 16) distribution.excellent++;
      else if (s.average >= 12) distribution.good++;
      else if (s.average >= 8) distribution.average++;
      else if (s.average >= 5) distribution.weak++;
      else distribution.veryWeak++;
    }

    return ok({ gradebook: gb, students, classAvg, distribution, totalEntries: gb.entries.length });
  });
}

/** POST: إضافة علامة (يدويًا أو من مساعد التصحيح) */
const addSchema = z.object({
  lessonId: z.string().min(1),
  studentName: z.string().min(1).max(80),
  score: z.coerce.number().min(0).max(20),
  assessmentTitle: z.string().default(""),
  kind: z.enum(["formative", "exam", "integration"]).default("formative"),
  weakestCriterion: z.string().optional(),
  note: z.string().optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await addSchema.parseAsync(await request.json().catch(() => ({})));
    const repo = await getRepository();

    const gb = await getGradebook(repo, user.id, body.lessonId);
    const entry: GradeEntry = {
      id: randomUUID(),
      studentName: body.studentName,
      assessmentId: undefined,
      assessmentTitle: body.assessmentTitle || "تقويم",
      kind: body.kind,
      score: body.score,
      weakestCriterion: body.weakestCriterion,
      note: body.note,
      date: new Date().toISOString(),
    };
    gb.entries.push(entry);
    await saveGradebook(repo, user.id, body.lessonId, gb);
    return ok({ entry, total: gb.entries.length });
  });
}

/** DELETE: حذف علامة */
export async function DELETE(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const url = new URL(request.url);
    const lessonId = url.searchParams.get("lessonId");
    const entryId = url.searchParams.get("entryId");
    if (!lessonId || !entryId) return fail("lessonId وentryId مطلوبان", "BAD_REQUEST", 400);

    const repo = await getRepository();
    const gb = await getGradebook(repo, user.id, lessonId);
    gb.entries = gb.entries.filter((e) => e.id !== entryId);
    await saveGradebook(repo, user.id, lessonId, gb);
    return ok({ deleted: true, total: gb.entries.length });
  });
}

/** PATCH: تصدير كشف الفصل الرسمي (نص قابل للطباعة) */
export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await z.object({ lessonId: z.string(), className: z.string().default("") }).parseAsync(await request.json().catch(() => ({})));
    const repo = await getRepository();
    const gb = await getGradebook(repo, user.id, body.lessonId);
    if (body.className) {
      gb.className = body.className;
      await saveGradebook(repo, user.id, body.lessonId, gb);
    }

    // نص كشف الفصل
    const byStudent = new Map<string, GradeEntry[]>();
    for (const e of gb.entries) {
      const list = byStudent.get(e.studentName) ?? [];
      list.push(e);
      byStudent.set(e.studentName, list);
    }

    const lines: string[] = [
      "الجمهورية الجزائرية الديمقراطية الشعبية — وزارة التربية الوطنية",
      "",
      `كشف التنقيط — ${gb.className || "القسم"}`,
      "المادة: الاجتماعيات (تاريخ وجغرافيا ومدنية)",
      "",
      "الرقم | اللقب والاسم | تكويني | اختبار 1 | اختبار 2 | المعدل | ملاحظات",
      "-" .repeat(70),
    ];

    let num = 1;
    for (const [name, entries] of byStudent) {
      const formative = entries.filter((e) => e.kind === "formative");
      const exams = entries.filter((e) => e.kind !== "formative");
      const fAvg = formative.length > 0 ? (formative.reduce((a, e) => a + e.score, 0) / formative.length).toFixed(1) : "—";
      const e1 = exams[0]?.score.toFixed(1) ?? "—";
      const e2 = exams[1]?.score.toFixed(1) ?? "—";
      const overall = (entries.reduce((a, e) => a + e.score, 0) / entries.length).toFixed(2);
      const weakest = entries.find((e) => e.weakestCriterion)?.weakestCriterion ?? "";
      lines.push(`${num} | ${name} | ${fAvg} | ${e1} | ${e2} | ${overall} | ${weakest}`);
      num++;
    }

    lines.push("", "-" .repeat(70));
    lines.push(`متوسط القسم: ${(gb.entries.reduce((a, e) => a + e.score, 0) / Math.max(1, gb.entries.length)).toFixed(2)}`);
    lines.push("", "توقيع الأستاذ(ة): _______________        تأشير المفتش(ة): _______________");

    return ok({ text: lines.join("\n"), className: gb.className, students: byStudent.size });
  });
}
