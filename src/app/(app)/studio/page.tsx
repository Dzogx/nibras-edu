import { redirect } from "next/navigation";
import Link from "next/link";
import { Clapperboard, ChevronLeft } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { timeAgoAr } from "@/lib/utils";

/* ============================================================
 * استوديو نبراس — قائمة الدروس الجاهزة للتحويل إلى فيديو
 * ============================================================ */

export const dynamic = "force-dynamic";

export default async function StudioHomePage() {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const repo = await getRepository();
  const lessons = await repo.listLessons(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink-900 md:text-3xl">
          <Clapperboard className="size-7 text-brand-700" aria-hidden />
          استوديو نبراس
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          حوّل مذكرتك إلى فيديو درس — نبراس يكتب السيناريو والسرد، وأنت تصوّر المشاهد بأدوات مجانية
        </p>
      </div>

      {lessons.length === 0 ? (
        <EmptyState
          icon={<Clapperboard className="size-7" aria-hidden />}
          title="لا دروس بعد"
          description="أنشئ حزمة تعليمية أولًا ثم عد لصناعة الفيديو"
          action={
            <Link href="/generate">
              <Button>إنشاء حزمة تعليمية</Button>
            </Link>
          }
        />
      ) : (
        <div className="divide-y divide-sand-100 rounded-2xl border border-sand-200 bg-white">
          {lessons.map((lesson) => (
            <Link
              key={lesson.id}
              href={`/studio/${lesson.id}`}
              className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-sand-50"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Clapperboard className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 py-0.5">
                <span className="block truncate text-base font-bold text-ink-900 group-hover:text-brand-800">
                  {lesson.title}
                </span>
                <span className="block text-xs text-ink-500">
                  {lesson.meta.subject} — {lesson.meta.level} · آخر تحديث {timeAgoAr(lesson.updatedAt)}
                </span>
              </span>
              <ChevronLeft className="size-4 shrink-0 text-ink-300 transition-transform group-hover:-translate-x-0.5" aria-hidden />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
