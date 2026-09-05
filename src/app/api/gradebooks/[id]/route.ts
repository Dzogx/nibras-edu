import { z } from "zod";
import { handleRoute, ok, fail, isMissingTableError } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import {
  gradebookContentSchema,
  levelSchema,
  semesterSchema,
  markKindSchema,
  nextColumnLabel,
  newMarkId,
  normalizeGradebookContent,
  MARK_KIND_MAX,
  type GradebookContent,
} from "@/schemas/gradebook";

/**
 * دفتر تنقيط واحد (قسم + فصل) — وفق الوثيقة الوزارية:
 * انضباط/10 + أنشطة/10 = تقويم مستمر /20 (محسوبة) + فرض /20 + اختبار فصلي /20.
 * GET: جلب. PATCH: حفظ الشبكة. POST: تسجيل نقطة (من مساعد التصحيح).
 * DELETE: حذف الدفتر.
 */
export const dynamic = "force-dynamic";

function tableMissingResponse() {
  return fail(
    "جدول دفتر التنقيط غير مُنشأ بعد في قاعدة البيانات — شغّل السكربت من صفحة دفتر التنقيط (مرة واحدة).",
    "GRADEBOOK_TABLE_MISSING",
    503,
  );
}

function missingTable(error: unknown): boolean {
  return isMissingTableError(error, "gradebooks");
}

async function loadGradebook(userId: string, id: string) {
  const repo = await getRepository();
  const record = await repo.getGradebook(userId, id);
  if (!record) return null;
  const content: GradebookContent = normalizeGradebookContent(record.content ?? {});
  return { repo, record: { ...record, content } };
}

type RouteParams = { params: Promise<{ id: string }> };

/** GET: دفتر واحد */
export async function GET(request: Request, { params }: RouteParams) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    try {
      const loaded = await loadGradebook(user.id, id);
      if (!loaded) return fail("دفتر التنقيط غير موجود.", "NOT_FOUND", 404);
      return ok({ gradebook: loaded.record });
    } catch (error) {
      if (missingTable(error)) return tableMissingResponse();
      throw error;
    }
  });
}

const patchSchema = z.object({
  className: z.string().min(1).max(40).optional(),
  level: levelSchema.optional(),
  semester: semesterSchema.optional(),
  content: gradebookContentSchema.optional(),
});

/** PATCH: حفظ الدفتر (الشبكة كاملة + بيانات القسم) */
export async function PATCH(request: Request, { params }: RouteParams) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    const body = await patchSchema.parseAsync(await request.json().catch(() => ({})));
    if (body.content) {
      if (body.content.columns.length > 24) {
        return fail("الحد الأقصى 24 عمودًا في الدفتر.", "BAD_REQUEST", 400);
      }
      if (body.content.students.length > 150) {
        return fail("الحد الأقصى 150 تلميذًا في القسم.", "BAD_REQUEST", 400);
      }
    }
    const repo = await getRepository();
    try {
      const updated = await repo.updateGradebook(user.id, id, {
        ...(body.className !== undefined
          ? { className: body.className.trim().replace(/\s+/g, " ") }
          : {}),
        ...(body.level !== undefined ? { level: body.level } : {}),
        ...(body.semester !== undefined ? { semester: body.semester } : {}),
        ...(body.content !== undefined ? { content: body.content } : {}),
      });
      if (!updated) return fail("دفتر التنقيط غير موجود.", "NOT_FOUND", 404);
      return ok({ gradebook: updated });
    } catch (error) {
      if (missingTable(error)) return tableMissingResponse();
      throw error;
    }
  });
}

const markSchema = z
  .object({
    studentName: z.string().min(1, "اسم التلميذ مطلوب").max(80),
    kind: markKindSchema,
    score: z.coerce.number().min(0).max(20),
  })
  .refine((b) => b.score <= MARK_KIND_MAX[b.kind], {
    message: "معايير التقويم المستمر (انضباط/أدوات/مشاركة/واجبات) من 5 والفرض والاختبار من 20",
  });

/**
 * POST: تسجيل نقطة.
 * - الفروض: أول عمود فرض فارغ للتلميذ، وإلا عمود فرض جديد.
 * - الانضباط/الأنشطة/الاختبار: عمودها الرسمي (تُحدَّث قيمته).
 */
export async function POST(request: Request, { params }: RouteParams) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    const body = await markSchema.parseAsync(await request.json().catch(() => ({})));
    try {
      const loaded = await loadGradebook(user.id, id);
      if (!loaded) return fail("دفتر التنقيط غير موجود.", "NOT_FOUND", 404);
      const { repo, record } = loaded;
      const content = record.content;

      const norm = (s: string) => s.trim().replace(/\s+/g, " ");
      let student = content.students.find((s) => norm(s.name) === norm(body.studentName));
      if (!student) {
        student = { id: newMarkId(), name: norm(body.studentName), marks: {} };
        content.students.push(student);
      }

      let column;
      if (body.kind === "devoir") {
        const devoirs = content.columns.filter((c) => c.kind === "devoir");
        column =
          devoirs.find((c) => student!.marks[c.id] === undefined) ??
          (() => {
            const col = {
              id: newMarkId(),
              kind: "devoir" as const,
              label: nextColumnLabel("devoir", devoirs.length),
            };
            content.columns.push(col);
            return col;
          })();
      } else {
        column = content.columns.find((c) => c.kind === body.kind);
        if (!column) {
          column = {
            id: newMarkId(),
            kind: body.kind,
            label: nextColumnLabel(body.kind, 0),
          };
          content.columns.push(column);
        }
      }
      student.marks[column.id] = body.score;

      const updated = await repo.updateGradebook(user.id, id, { content });
      if (!updated) return fail("دفتر التنقيط غير موجود.", "NOT_FOUND", 404);
      return ok({ gradebook: updated, columnLabel: column.label });
    } catch (error) {
      if (missingTable(error)) return tableMissingResponse();
      throw error;
    }
  });
}

/** DELETE: حذف الدفتر */
export async function DELETE(request: Request, { params }: RouteParams) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    const repo = await getRepository();
    try {
      const deleted = await repo.deleteGradebook(user.id, id);
      if (!deleted) return fail("دفتر التنقيط غير موجود.", "NOT_FOUND", 404);
      return ok({ deleted: true });
    } catch (error) {
      if (missingTable(error)) return tableMissingResponse();
      throw error;
    }
  });
}
