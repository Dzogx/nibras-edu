import { z } from "zod";
import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { createAdminClient } from "@/lib/data/supabase/client";
import { lessonPlanContentSchema } from "@/schemas/lesson";

/**
 * مكتبة المشاركة — مذكرات معتمدة يشاركها الأساتذة.
 * النشر: POST يعلّم المذكرة كمنشورة (داخل محتواها) + يرفع عدّادًا في جدول lessons.
 * التصفح: GET يقرأ عبر عميل service-role كل المذكرات المنشورة عبر كل المستخدمين
 * (مع سقوط آمن إلى قائمة المستخدم الحالي إن لم يتوفر المفتاح الإداري).
 */
export const dynamic = "force-dynamic";

/* ---------- GET: قائمة المنشورات ---------- */
export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);
    const url = new URL(request.url);
    const subject = url.searchParams.get("subject") ?? "";

    // 1) المسار الكامل: عميل إداري يقرأ عبر المستخدمين
    const admin = createAdminClient();
    if (admin) {
      const q = admin
        .from("lesson_plans")
        .select("id, title, content, created_at, lessons!inner(title, meta)")
        .eq("is_favorite", true) // نستعمل is_favorite كعلم النشر (عمود موجود)
        .limit(50);
      const { data, error } = await q;
      if (!error && data) {
        const items = (data as unknown as SharedRow[])
          .map((row) => toSharedItem(row))
          .filter((x) => x !== null)
          .filter((x) => !subject || x.subject === subject);
        return ok({ items });
      }
    }

    // 2) سقوط آمن: مذكرات المستخدم الحالي المنشورة فقط
    const user = await requireUser(request);
    const repo = await getRepository();
    const lessons = await repo.listLessons(user.id);
    const items: ReturnType<typeof toSharedItem>[] = [];
    for (const lesson of lessons.slice(0, 30)) {
      const resources = await repo.listResources(user.id, { lessonId: lesson.id, types: ["lesson_plan"] });
      const plan = resources[0];
      if (!plan) continue;
      const shared = (plan.content as { shared?: { published?: boolean } })?.shared?.published;
      if (!shared) continue;
      const parsed = lessonPlanContentSchema.safeParse(plan.content);
      if (!parsed.success) continue;
      const item = {
        id: plan.id,
        title: lesson.title,
        subject: lesson.meta?.subject ?? "",
        level: lesson.meta?.level ?? "",
        unit: lesson.meta?.unit ?? "",
        author: "أنت",
        approvalDate: plan.updatedAt,
        downloads: 0,
      };
      items.push(item);
    }
    return ok({ items: items.filter((x): x is NonNullable<typeof x> => x !== null && (!subject || x.subject === subject)) });
  });
}

/* ---------- POST: نشر مذكرة معتمدة ---------- */
const publishSchema = z.object({ lessonId: z.string().min(1) });

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await publishSchema.parseAsync(await request.json().catch(() => ({})));
    const repo = await getRepository();

    const lessons = await repo.listLessons(user.id);
    const lesson = lessons.find((l) => l.id === body.lessonId);
    if (!lesson) return fail("الدرس غير موجود.", "NOT_FOUND", 404);

    const resources = await repo.listResources(user.id, {
      lessonId: lesson.id,
      types: ["lesson_plan"],
    });
    const plan = resources[0];
    if (!plan) return fail("لا مذكرة لهذا الدرس — ولّدها أولًا.", "BAD_REQUEST", 400);

    const approval = (plan.content as { approval?: { status?: string } })?.approval?.status;
    if (approval !== "approved") {
      return fail("انشر فقط المذكرات المعتمدة: اعتمدها أولًا من صفحة الدرس ✓.", "BAD_REQUEST", 400);
    }

    // نضع علم النشر داخل المحتوى + علم is_favorite (يُقرأ عبر service-role)
    const content = {
      ...(plan.content as Record<string, unknown>),
      shared: { published: true, publishedAt: new Date().toISOString() },
    };
    await repo.updateResource(user.id, "lesson_plan", plan.id, {
      content,
      isFavorite: true,
    });

    return ok({ published: true });
  });
}

/* ---------- أدوات ---------- */
interface SharedRow {
  id: string;
  title: string;
  content: {
    approval?: { status?: string; approvedAt?: string };
    shared?: { published?: boolean };
    meta?: { subject?: string; level?: string; unit?: string };
  };
  created_at: string;
  lessons?: { title?: string; meta?: { subject?: string; level?: string; unit?: string } } | { title?: string; meta?: { subject?: string; level?: string; unit?: string } }[];
}

function toSharedItem(row: SharedRow) {
  const lesson = Array.isArray(row.lessons) ? row.lessons[0] : row.lessons;
  const meta = row.content?.meta ?? lesson?.meta ?? {};
  const approval = row.content?.approval;
  if (approval?.status !== "approved") return null;
  if (!row.content?.shared?.published) return null;
  return {
    id: row.id,
    title: lesson?.title ?? row.title,
    subject: meta.subject ?? "",
    level: meta.level ?? "",
    unit: meta.unit ?? "",
    author: "زميل/زميلة",
    approvalDate: approval.approvedAt ?? row.created_at,
    downloads: 0,
  };
}

