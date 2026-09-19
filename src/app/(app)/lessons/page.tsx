import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { Card, CardContent, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { timeAgoAr } from "@/lib/utils";

export default async function LessonsPage() {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const repo = await getRepository();
  const lessons = await repo.listLessons(user.id);
  const resources = await repo.listResources(user.id);
  const counts = new Map<string, number>();
  for (const r of resources) {
    if (r.lessonId) counts.set(r.lessonId, (counts.get(r.lessonId) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-ink-900 md:text-3xl">دروسي</h1>
        <p className="mt-1 text-sm text-ink-500">
          كل درس يحتوي حزمته التعليمية الكاملة — {lessons.length} درس
        </p>
      </div>

      {lessons.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="size-7" aria-hidden />}
          title="لم تنشئ أي درس بعد"
          description="ابدأ بإنشاء أول حزمة تعليمية"
          action={
            <Link href="/generate">
              <Button>إنشاء حزمة تعليمية</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {lessons.map((lesson) => (
            <div key={lesson.id} className="relative">
              <Link href={`/lessons/${lesson.id}`}>
                <Card className="h-full cursor-pointer transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-black text-ink-900">{lesson.title}</h2>
                      <Badge tone={lesson.status === "complete" ? "default" : "sand"}>
                        {lesson.status === "complete" ? "مكتمل" : "مسودة"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-ink-500">
                      {lesson.meta.subject} — {lesson.meta.level}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                    <Badge tone="sand">{counts.get(lesson.id) ?? 0} موردًا</Badge>
                    <Badge tone="sand">{lesson.meta.durationMin} دقيقة</Badge>
                    {lesson.isFavorite ? <Badge tone="amber">⭐ مفضل</Badge> : null}
                    <span>آخر تحديث {timeAgoAr(lesson.updatedAt)}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
            <Link
              href={`/workspace/lesson/${lesson.id}`}
              className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-lg bg-brand-50 border border-brand-200 px-2 py-1 text-[10px] font-bold text-brand-800 hover:bg-brand-100 transition-colors"
              title="مساحة الدرس: كل المخرجات والإجراءات في مكان واحد"
            >
              🎓 مساحة الدرس
            </Link>
          </div>
          ))}
        </div>
      )}
    </div>
  );
}
