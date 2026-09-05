import { z } from "zod";

/* ============================================================
 * النسخة الاحتياطية الكاملة — ملف JSON واحد بكل بيانات الأستاذ
 * التصدير: GET /api/backup | الاستعادة: POST /api/backup/restore
 * الاستعادة تتخطى السجلات الموجودة (نفس المعرف) — آمنة للتكرار
 * ============================================================ */

export const BACKUP_FORMAT = "nibras-backup";
export const BACKUP_VERSION = 1;

/** درس في النسخة الاحتياطية */
export const backupLessonSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  meta: z.unknown(),
  objectives: z.unknown().nullable().optional(),
  strategy: z.string().nullable().optional(),
  status: z.enum(["draft", "generating", "complete"]).optional(),
  isFavorite: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

/** مورد في النسخة الاحتياطية */
export const backupResourceSchema = z.object({
  id: z.string().min(1),
  lessonId: z.string().nullable().optional(),
  type: z.string().min(1),
  kind: z.string().nullable().optional(),
  title: z.string(),
  content: z.unknown(),
  isFavorite: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
});

/** دفتر تنقيط في النسخة الاحتياطية */
export const backupGradebookSchema = z.object({
  id: z.string().min(1),
  className: z.string(),
  level: z.string(),
  semester: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  content: z.unknown(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

/** وثيقة مرجعية مرفقة بدرس */
export const backupDocumentSchema = z.object({
  lessonId: z.string().min(1),
  fileName: z.string(),
  text: z.string(),
  pages: z.number().nullable().optional(),
});

export const backupFileSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.string(),
  profile: z.object({ fullName: z.string().optional(), country: z.string().optional() }).optional(),
  counts: z
    .object({
      lessons: z.number(),
      resources: z.number(),
      gradebooks: z.number(),
      documents: z.number(),
    })
    .optional(),
  data: z.object({
    lessons: z.array(backupLessonSchema).default([]),
    resources: z.array(backupResourceSchema).default([]),
    gradebooks: z.array(backupGradebookSchema).default([]),
    documents: z.array(backupDocumentSchema).default([]),
  }),
});
export type BackupFile = z.infer<typeof backupFileSchema>;

/** اسم ملف التنزيل: نبراس-نسخة-2026-09-05.json */
export function backupFileName(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `نبراس-نسخة-احتياطية-${y}-${m}-${d}.json`;
}
