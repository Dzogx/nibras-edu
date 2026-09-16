import { z } from "zod";
import { handleRoute, ok, fail, isMissingTableError } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import {
  markKindSchema,
  nextColumnLabel,
  newMarkId,
  normalizeGradebookContent,
  MARK_KIND_MAX,
  type GradebookContent,
} from "@/schemas/gradebook";

/**
 * التسجيل الجماعي في دفتر التنقيط — من مساعد التصحيح.
 * دفعة واحدة (كل أوراق التقويم نفسه) ← عمود واحد + صفوف الطلبة.
 * - الفرض: عمود فرض جديد بعنوان التقويم (كل الدفعة في نفس العمود).
 * - بقية الأصناف: العمود الرسمي (تُحدَّث القيم).
 * - التلاميذ الجدد (أسماء غير موجودة) تُضاف للقائمة ويُبلَّغ عنهم.
 */
export const dynamic = "force-dynamic";

const entrySchema = z.object({
  studentName: z.string().min(1).max(80),
  score: z.coerce.number().min(0).max(20),
});

const bulkSchema = z.object({
  kind: markKindSchema,
  /** عنوان العمود (اسم التقويم) — للفروض */
  label: z.string().max(60).optional(),
  entries: z.array(entrySchema).min(1, "لا نتائج للتسجيل").max(200),
});

function missingTable(error: unknown): boolean {
  return isMissingTableError(error, "gradebooks");
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;
    const body = await bulkSchema.parseAsync(await request.json().catch(() => ({})));
    for (const e of body.entries) {
      if (e.score > MARK_KIND_MAX[body.kind]) {
        return fail(
          `الصنف «${body.kind}» سقفه ${MARK_KIND_MAX[body.kind]} نقاط — توجد قيمة ${e.score}.`,
          "BAD_REQUEST",
          400,
        );
      }
    }
    try {
      const repo = await getRepository();
      const record = await repo.getGradebook(user.id, id);
      if (!record) return fail("دفتر التنقيط غير موجود.", "NOT_FOUND", 404);
      const content: GradebookContent = normalizeGradebookContent(record.content ?? {});

      const norm = (s: string) => s.trim().replace(/\s+/g, " ");

      /* عمود الدفعة: فرض ← عمود جديد بعنوان التقويم، غيره ← العمود الرسمي */
      let column;
      if (body.kind === "devoir") {
        const devoirs = content.columns.filter((c) => c.kind === "devoir");
        column = {
          id: newMarkId(),
          kind: "devoir" as const,
          label: body.label?.trim() || nextColumnLabel("devoir", devoirs.length),
        };
        content.columns.push(column);
        if (content.columns.length > 24) {
          return fail("الحد الأقصى 24 عمودًا في الدفتر — احذف أعمدة قديمة أولًا.", "BAD_REQUEST", 400);
        }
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

      /* آخر تصحيح لكل تلميذ هو المعتمد (الاسم نفسه بصحتين ← الأخيرة) */
      const byStudent = new Map<string, number>();
      for (const e of body.entries) {
        byStudent.set(norm(e.studentName), e.score);
      }

      const added: string[] = [];
      for (const [name, score] of byStudent) {
        let student = content.students.find((s) => norm(s.name) === name);
        if (!student) {
          student = { id: newMarkId(), name, marks: {} };
          content.students.push(student);
          added.push(name);
        }
        student.marks[column.id] = score;
      }
      if (content.students.length > 150) {
        return fail("الحد الأقصى 150 تلميذًا في القسم.", "BAD_REQUEST", 400);
      }

      const updated = await repo.updateGradebook(user.id, id, { content });
      if (!updated) return fail("دفتر التنقيط غير موجود.", "NOT_FOUND", 404);

      return ok({
        recorded: byStudent.size,
        addedStudents: added,
        columnLabel: column.label,
        gradebook: updated,
      });
    } catch (error) {
      if (missingTable(error)) {
        return fail(
          "جدول دفتر التنقيط غير مُنشأ بعد — شغّل السكربت من صفحة دفتر التنقيط (مرة واحدة).",
          "GRADEBOOK_TABLE_MISSING",
          503,
        );
      }
      throw error;
    }
  });
}
