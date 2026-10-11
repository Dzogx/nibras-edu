import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { backupFileSchema } from "@/schemas/backup";
import { lessonMetaSchema, type LessonMeta, type ObjectivesSet } from "@/schemas/lesson";
import { resourceTypeSchema } from "@/schemas/common";

/**
 * استعادة نسخة احتياطية — POST /api/backup/restore
 * ملف JSON بجسم الطلب (مثلث { backup: {...} } أو الملف مباشرة).
 * الاستعادة تتخطى أي سجل موجود مسبقًا بنفس المعرف — آمنة للتكرار
 * ولا تمس بياناتك الحالية إطلاقًا (إضافة فقط، لا حذف ولا تعديل).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_BODY_CHARS = 4_500_000; // ~4.5MB حد الطلبات في Vercel

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);

    const raw = await request.text().catch(() => "");
    if (!raw) return fail("الملف فارغ — اختر ملف النسخة الاحتياطية.", "BAD_REQUEST", 400);
    if (raw.length > MAX_BODY_CHARS) {
      return fail(
        "الملف أكبر من الحد المسموح (4.5MB) — النسخ القديمة الكبيرة جدًا تحتاج تقسيمًا. تواصل معنا.",
        "BAD_REQUEST",
        413,
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      return fail("الملف ليس JSON صالحًا — تأكد أنه ملف نسخة نبراس كما نُزّل.", "BAD_REQUEST", 400);
    }

    /* نقبل الملف مباشرة أو ملفوفًا في { backup } */
    const candidate =
      parsedJson && typeof parsedJson === "object" && "backup" in (parsedJson as Record<string, unknown>)
        ? (parsedJson as Record<string, unknown>).backup
        : parsedJson;

    const parsed = backupFileSchema.safeParse(candidate);
    if (!parsed.success) {
      return fail(
        "هذا الملف ليس نسخة احتياطية من نبراس (البنية غير مطابقة).",
        "VALIDATION_ERROR",
        400,
      );
    }
    const backup = parsed.data;
    const repo = await getRepository();

    const stats = { lessons: 0, resources: 0, gradebooks: 0, documents: 0, skipped: 0, failed: 0, remapped: 0 };
    const lessonIdMap = new Map<string, string>();
    const resourceIdMap = new Map<string, string>();
    const isDup = (e: unknown) => String(e instanceof Error ? e.message : e).includes("duplicate key");
    const firstErrors: string[] = [];
    const guard = async (label: string, fn: () => Promise<unknown>): Promise<boolean> => {
      try {
        await fn();
        return true;
      } catch (e) {
        stats.failed++;
        if (firstErrors.length < 3) firstErrors.push(`${label}: ${String(e instanceof Error ? e.message : e).slice(0, 140)}`);
        return false;
      }
    };

    /* 1) الدروس — بمعرفاتها الأصلية لتبقى مراجع المواد صحيحة */
    for (const lesson of backup.data.lessons) {
      const existing = await repo.getLesson(user.id, lesson.id).catch(() => null);
      if (existing) {
        stats.skipped++;
        continue;
      }
      const metaCheck = lessonMetaSchema.safeParse(lesson.meta);
      if (!metaCheck.success) {
        stats.skipped++;
        continue;
      }
      let lessonTargetId = lesson.id;
      let okL = false;
      const mkLesson = (id: string) =>
        repo.createLesson(user.id, {
          id,
          title: lesson.title || "درس مستعاد",
          meta: metaCheck.data as LessonMeta,
          objectives: (lesson.objectives as ObjectivesSet | null) ?? null,
          strategy: lesson.strategy ?? null,
          status: lesson.status === "complete" ? "complete" : "draft",
        });
      try {
        await mkLesson(lesson.id);
        okL = true;
      } catch (e) {
        if (isDup(e)) {
          lessonTargetId = crypto.randomUUID();
          lessonIdMap.set(lesson.id, lessonTargetId);
          stats.remapped++;
          okL = await guard(`درس ${lesson.id.slice(0, 8)} (معاد الربط)`, () => mkLesson(lessonTargetId));
        } else {
          stats.failed++;
          if (firstErrors.length < 3) firstErrors.push(`درس ${lesson.id.slice(0, 8)}: ${String(e instanceof Error ? e.message : e).slice(0, 140)}`);
        }
      }
      if (okL) stats.lessons++;
    }

    /* 2) الموارد — نوع محفوظ + معرف أصلي، ودرسها إن وُجد */
    for (const res of backup.data.resources) {
      const typeCheck = resourceTypeSchema.safeParse(res.type);
      if (!typeCheck.success) {
        stats.skipped++;
        continue;
      }
      const existing = await repo.getResource(user.id, typeCheck.data, res.id).catch(() => null);
      if (existing) {
        stats.skipped++;
        continue;
      }
      const resTargetId = crypto.randomUUID();
      let okR = false;
      const mkRes = (id: string) =>
        repo.createResource(user.id, {
          id,
          userId: user.id,
          lessonId: res.lessonId ? (lessonIdMap.get(res.lessonId) ?? res.lessonId) : null,
          type: typeCheck.data,
          kind: res.kind ?? null,
          title: res.title || "مورد مستعاد",
          content: res.content,
          isFavorite: Boolean(res.isFavorite),
          tags: res.tags ?? [],
        });
      try {
        await mkRes(res.id);
        okR = true;
      } catch (e) {
        if (isDup(e)) {
          resourceIdMap.set(res.id, resTargetId);
          stats.remapped++;
          okR = await guard(`مورد ${res.id.slice(0, 8)} (معاد الربط)`, () => mkRes(resTargetId));
        } else {
          stats.failed++;
          if (firstErrors.length < 3) firstErrors.push(`مورد ${res.id.slice(0, 8)}: ${String(e instanceof Error ? e.message : e).slice(0, 140)}`);
        }
      }
      if (okR) stats.resources++;
    }

    /* 3) دفاتر التنقيط */
    for (const gb of backup.data.gradebooks) {
      const existing = await repo.getGradebook(user.id, gb.id).catch(() => null);
      if (existing) {
        stats.skipped++;
        continue;
      }
      const okG = await guard(`دفتر ${gb.id.slice(0, 8)}`, () =>
        repo.createGradebook(user.id, {
          id: gb.id,
          className: gb.className,
          level: gb.level,
          semester: gb.semester,
          content: gb.content as never,
        }),
      );
      if (okG) stats.gradebooks++;
    }

    /* 4) الوثائق المرجعية — لدرسها إن وُجد، وبلا تكرار (نفس الاسم لنفس الدرس) */
    const docsByLesson = new Map<string, Set<string>>();
    for (const doc of backup.data.documents) {
      const docLessonId = lessonIdMap.get(doc.lessonId) ?? doc.lessonId;
      const lesson = await repo.getLesson(user.id, docLessonId).catch(() => null);
      if (!lesson) {
        stats.skipped++;
        continue;
      }
      let existing = docsByLesson.get(docLessonId);
      if (!existing) {
        const current = await repo.listLessonDocuments(user.id, docLessonId).catch(() => []);
        existing = new Set(current.map((d) => d.fileName));
        docsByLesson.set(docLessonId, existing);
      }
      if (existing.has(doc.fileName)) {
        stats.skipped++;
        continue;
      }
      existing.add(doc.fileName);
      const okD = await guard(`وثيقة ${doc.fileName.slice(0, 20)}`, () =>
        repo.addLessonDocument(user.id, docLessonId, {
          fileName: doc.fileName,
          text: doc.text,
          pages: doc.pages ?? null,
        }),
      );
      if (okD) stats.documents++;
    }

    return ok({
      restored: stats,
      firstErrors,
      message:
        `استُعيدت النسخة: ${stats.lessons} درسًا، ${stats.resources} موردًا، ` +
        `${stats.gradebooks} دفتر تنقيط، ${stats.documents} وثيقة` +
        (stats.skipped > 0 ? ` — وتخطي ${stats.skipped} سجلًا موجودًا مسبقًا` : "") +
        (stats.failed > 0 ? ` — تعذّر ${stats.failed} سجلًا (انظر firstErrors)` : ""),
    });
  });
}
