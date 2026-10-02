import { NextResponse } from "next/server";
import { handleRoute } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  backupFileName,
  type BackupFile,
} from "@/schemas/backup";
/**
 * النسخة الاحتياطية الكاملة — GET /api/backup
 * يُنزَّل ملف JSON واحد بكل بيانات الأستاذ:
 * الدروس (بمذكراتها وتصحيحاتها داخل meta) + الموارد بأنواعها السبعة
 * + دفاتر التنقيط بالاستيفائي الشهري + الوثائق المرجعية المرفقة.
 * لا يشمل: سجل استخدام الذكاء الاصطناعي وتاريخ النسخ (يُخفف الحجم).
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const repo = await getRepository();

    const [lessons, allResources, gradebooks, profile] = await Promise.all([
      repo.listLessons(user.id),
      repo.listResources(user.id, { limit: 5000 }),
      repo.listGradebooks(user.id).catch(() => []),
      repo.getProfile(user.id).catch(() => null),
    ]);

    /* كيانات التشخيص الداخلية جزء من حالة الأستاذ: تُنسخ وإن أُخفيت من قوائم UI */
    const diagRows = await repo.listKindRows(user.id, ["diagnosis"]).catch(() => []);
    const allResourcesWithDiag = [...allResources, ...diagRows];

    /* الوثائق المرجعية: تُجلب درسًا درسًا */
    const documents: BackupFile["data"]["documents"] = [];
    for (const lesson of lessons.slice(0, 500)) {
      const docs = await repo
        .listLessonDocuments(user.id, lesson.id)
        .catch(() => []);
      for (const d of docs) {
        documents.push({ lessonId: lesson.id, fileName: d.fileName, text: d.text, pages: d.pages ?? null });
      }
    }

    const backup: BackupFile = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      profile: { fullName: profile?.fullName, country: profile?.country },
      counts: {
        lessons: lessons.length,
        resources: allResourcesWithDiag.length,
        gradebooks: gradebooks.length,
        documents: documents.length,
      },
      data: {
        lessons: lessons.map((l) => ({
          id: l.id,
          title: l.title,
          meta: l.meta as unknown,
          objectives: (l.objectives as unknown) ?? null,
          strategy: l.strategy ?? null,
          status: l.status,
          isFavorite: l.isFavorite,
          tags: l.tags,
          createdAt: l.createdAt,
          updatedAt: l.updatedAt,
        })),
        resources: allResourcesWithDiag.map((r) => ({
          id: r.id,
          lessonId: r.lessonId,
          type: r.type,
          kind: r.kind,
          title: r.title,
          content: r.content,
          isFavorite: r.isFavorite,
          tags: r.tags,
        })),
        gradebooks: gradebooks.map((g) => ({
          id: g.id,
          className: g.className,
          level: g.level,
          semester: g.semester,
          content: g.content as unknown,
          createdAt: g.createdAt,
          updatedAt: g.updatedAt,
        })),
        documents,
      },
    };

    const json = JSON.stringify(backup, null, 2);
    const name = backupFileName();

    return new NextResponse(json, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="nibras-backup.json"; filename*=UTF-8''${encodeURIComponent(name)}`,
        "Cache-Control": "private, no-store",
      },
    }) as NextResponse;
  });
}
