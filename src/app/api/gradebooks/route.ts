import { z } from "zod";
import { handleRoute, ok, fail, isMissingTableError } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { levelSchema, semesterSchema, defaultColumns, newMarkId } from "@/schemas/gradebook";

/**
 * دفتر التنقيط — نقاط الفروض والتقويم المستمر لكل قسم/فصل.
 * GET: قائمة الأقسام. POST: إنشاء دفتر قسم جديد بأعمدة البداية.
 */
export const dynamic = "force-dynamic";

/** GET: قائمة دفاتر أقسام الأستاذ */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    try {
      const gradebooks = await repo.listGradebooks(user.id);
      return ok({ gradebooks });
    } catch (error) {
      if (isMissingTableError(error, "gradebooks")) {
        return fail(
          "جدول دفتر التنقيط غير مُنشأ بعد في قاعدة البيانات — شغّل السكربت من صفحة دفتر التنقيط (مرة واحدة).",
          "GRADEBOOK_TABLE_MISSING",
          503,
        );
      }
      throw error;
    }
  });
}

const createSchema = z.object({
  className: z.string().min(1, "اسم القسم مطلوب (مثال: 4/1)").max(40),
  level: levelSchema,
  semester: semesterSchema,
  /** قائمة التلاميذ (من استيراد الرقمنة) */
  students: z.array(z.string().min(2).max(80)).max(150).optional(),
});

/** POST: إنشاء دفتر قسم جديد */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await createSchema.parseAsync(await request.json().catch(() => ({})));
    const repo = await getRepository();
    try {
      const roster = (body.students ?? []).map((name) => ({
        id: newMarkId(),
        name: name.trim().replace(/\s+/g, " "),
        marks: {} as Record<string, number>,
      }));
      const gradebook = await repo.createGradebook(user.id, {
        className: body.className.trim().replace(/\s+/g, " "),
        level: body.level,
        semester: body.semester,
        content: { columns: defaultColumns(), students: roster, months: {}, reminders: [], attendance: {}, seating: { rows: 4, cols: 5, seats: {} } },
      });
      return ok({ gradebook });
    } catch (error) {
      if (isMissingTableError(error, "gradebooks")) {
        return fail(
          "جدول دفتر التنقيط غير مُنشأ بعد في قاعدة البيانات — شغّل السكربت من صفحة دفتر التنقيط (مرة واحدة).",
          "GRADEBOOK_TABLE_MISSING",
          503,
        );
      }
      throw error;
    }
  });
}
