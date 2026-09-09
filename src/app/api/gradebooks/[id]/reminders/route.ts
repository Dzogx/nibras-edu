import { z } from "zod";
import { handleRoute, ok, fail, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { reminderSchema, type GradebookContent, type Reminder } from "@/schemas/gradebook";

export const dynamic = "force-dynamic";

/* ============================================================
 * عمليات التذكيرات — تُستعمل من «يوم الأستاذ» (إتمام/حذف)
 * ومن أي واجهة خارجية دون إعادة إرسال الدفتر كاملًا.
 * ============================================================ */

const bodySchema = z.object({
  action: z.enum(["add", "toggle", "delete"]),
  reminderId: z.string().optional(),
  studentId: z.string().optional(),
  note: z.string().min(1).max(300).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

function contentWithDefaults(raw: unknown): GradebookContent {
  const c = (raw ?? {}) as Partial<GradebookContent>;
  return {
    columns: c.columns ?? [],
    students: c.students ?? [],
    months: c.months ?? {},
    reminders: c.reminders ?? [],
    attendance: c.attendance ?? {},
    seating: c.seating ?? { rows: 4, cols: 5, seats: {} },
  };
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    const body = await parseBody(request, bodySchema);

    const repo = await getRepository();
    const gradebook = await repo.getGradebook(user.id, id);
    if (!gradebook) return fail("الدفتر غير موجود.", "NOT_FOUND", 404);

    const content = contentWithDefaults(gradebook.content);
    const reminders = [...content.reminders];

    if (body.action === "add") {
      if (!body.studentId || !body.note || !body.dueDate) {
        return fail("التلميذ والملاحظة والتاريخ مطلوبة.", "BAD_REQUEST", 400);
      }
      const reminder: Reminder = reminderSchema.parse({
        id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentId: body.studentId,
        note: body.note,
        dueDate: body.dueDate,
        status: "open",
        createdAt: new Date().toISOString(),
      });
      reminders.push(reminder);
    } else if (body.action === "toggle") {
      if (!body.reminderId) return fail("معرّف التذكير مطلوب.", "BAD_REQUEST", 400);
      const target = reminders.find((r) => r.id === body.reminderId);
      if (!target) return fail("التذكير غير موجود.", "NOT_FOUND", 404);
      target.status = target.status === "open" ? "done" : "open";
    } else {
      if (!body.reminderId) return fail("معرّف التذكير مطلوب.", "BAD_REQUEST", 400);
      const index = reminders.findIndex((r) => r.id === body.reminderId);
      if (index === -1) return fail("التذكير غير موجود.", "NOT_FOUND", 404);
      reminders.splice(index, 1);
    }

    await repo.updateGradebook(user.id, id, {
      content: { ...content, reminders },
    });

    return ok({ reminders });
  });
}
