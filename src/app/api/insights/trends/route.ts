import { handleRoute, ok } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { buildTrends } from "@/services/class-trends";
import { toCorrectionRecords } from "@/services/class-diagnosis";
import type { TaggedCorrection } from "@/services/class-trends";
import { logger } from "@/lib/logger";

/* ============================================================
 * P4.5 — اتجاهات القسم عبر الزمن (من التصحيحات الأصلية)
 * القراءة: من جدول corrections (مرآة استعلامية)؛ وإن تعذر
 * (جدول غير منشأ/فارغ) نطرح البيانات الأصلية نفسها من
 * lesson.meta.corrections — النتيجة الحتمية نفسها.
 * ============================================================ */

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();
    const limit = 2000;

    let source: "corrections-table" | "lessons-meta" = "corrections-table";
    let records: TaggedCorrection[] = [];

    try {
      const rows = await repo.listCorrections(user.id, { limit });
      records = rows as unknown as TaggedCorrection[];
    } catch (error) {
      /* الجدول غير منشأ بعد — سقوط آمن إلى المصدر الأصلي */
      logger.warn("trends: corrections table unavailable — falling back to lessons meta", {
        error: String(error).slice(0, 120),
      });
      source = "lessons-meta";
    }

    if (source === "lessons-meta" || records.length === 0) {
      const lessons = await repo.listLessons(user.id);
      const tagged: TaggedCorrection[] = [];
      for (const lesson of lessons) {
        const meta = lesson.meta as { corrections?: unknown; subject?: string; sequence?: string; title?: string } | null;
        for (const c of toCorrectionRecords(meta?.corrections)) {
          tagged.push({
            ...c,
            lessonId: lesson.id,
            subject: meta?.subject ?? "",
            lessonTitle: meta?.sequence ?? meta?.title ?? lesson.title,
          });
        }
      }
      /* الجدول فارغ فعلاً (لا بيانات بعد) → نستعمل المصدر دائمًا */
      if (tagged.length > 0 || records.length === 0) {
        records = tagged;
        source = "lessons-meta";
      }
    } else {
      /* إثراء السجلات بمادة الدرس من قائمة الدروس */
      const lessons = await repo.listLessons(user.id);
      const byId = new Map(
        lessons.map((l) => [
          l.id,
          {
            subject: (l.meta as { subject?: string } | null)?.subject ?? "",
            lessonTitle:
              (l.meta as { sequence?: string; title?: string } | null)?.sequence ??
              l.title,
          },
        ]),
      );
      records = records.map((r) => ({
        ...r,
        subject: byId.get(r.lessonId)?.subject ?? r.subject ?? "",
        lessonTitle: byId.get(r.lessonId)?.lessonTitle ?? r.lessonTitle ?? "",
      }));
    }

    const trends = buildTrends(records);
    return ok({ trends, source, papers: trends?.papers ?? 0 });
  });
}
