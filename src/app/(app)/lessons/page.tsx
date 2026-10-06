import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen, GraduationCap } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { timeAgoAr } from "@/lib/utils";

/* ============================================================
 * دروسي — v1.1: بطاقة واحدة لكل درس بلا عناصر متراكبة:
 * شريط مادة ملوّن + عنوان واضح + تذييل بإجراءين صريحين
 * ============================================================ */

/** لون شريط المادة — هوية بصرية بنظرة واحدة */
function subjectStrip(subject: string | undefined): string {
  if (!subject) return "bg-sand-300";
  if (/مدني/.test(subject)) return "bg-violet-400";
  if (/جغراف/.test(subject)) return "bg-blue-400";
  return "bg-brand-400"; /* التاريخ */
}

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
  // التقويم التحصيلي لا يُعرض في (دروسي) — مكانه الصحيح في المكتبة
  // إخفاء الدروس الوهمية القديمة التي أُنشئت قبل الإصلاح (التقويم التحصيلي)
  const displayLessons = lessons.filter(
    (l) => !/التقويم التحصيلي/.test(l.title) && !/التقويم التحصيلي/.test(l.meta?.sequence ?? "") && !/التقويم التحصيلي/.test(l.meta?.title ?? "")
  );
  const hiddenCount = lessons.length - displayLessons.length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-900 md:text-3xl">دروسي</h1>
        <p className="mt-1 text-sm text-ink-500">
          كل درس يحتوي حزمته التعليمية الكاملة — {displayLessons.length} درس
          {hiddenCount > 0 ? (
            <span className="ms-2 font-bold text-brand-700">
              — {hiddenCount} تقويم تحصيلي محفوظ في المكتبة (لا يُحسب هنا)
            </span>
          ) : null}
        </p>
        {hiddenCount > 0 ? (
          <p className="mt-1 text-xs text-ink-400">
            التقويمات التحصيلية الآن في <a href="/library" className="font-bold text-brand-700 underline">المكتبة → التقويمات والاختبارات</a> — ولا تظهر هنا حتى لا تختلط بالمذكرات.
          </p>
        ) : null}
      </div>

      {displayLessons.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/40 p-6 text-center">
          <p className="text-sm font-black text-brand-900">لا دروس بعد — لنبدأ بأول مذكرة</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-600">
            ولّد مذكرة بمعيار المفتش في دقيقة، أو الصق جدولك الأسبوعي أولًا لتُربط حصصك وتوزيعك السنوي تلقائيًا.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Link href="/generate" className="rounded-lg bg-brand-700 px-3 py-1.5 text-[11px] font-bold text-white">
              أنشئ أول مذكرة
            </Link>
            <Link href="/timetable" className="rounded-lg border border-brand-300 bg-white px-3 py-1.5 text-[11px] font-bold text-brand-800">
              الصق جدولك
            </Link>
            <Link href="/guide" className="rounded-lg border border-sand-300 bg-white px-3 py-1.5 text-[11px] font-bold text-ink-700">
              دليل الأستاذ
            </Link>
          </div>
        </div>
      )}

      {displayLessons.length === 0 ? (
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
          {displayLessons.map((lesson) => (
            <div
              key={lesson.id}
              className="group relative overflow-hidden rounded-2xl border border-sand-200 bg-white transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg"
            >
              {/* شريط المادة — توقيع لوني على الحافة */}
              <span
                className={`absolute inset-y-0 start-0 w-1.5 ${subjectStrip(lesson.meta.subject)}`}
                aria-hidden
              />
              <div className="p-5 ps-6">
                <div className="flex items-start justify-between gap-2">
                  {/* العنوان — الرابط الرئيسي بمساحة لمس كبيرة */}
                  <Link href={`/lessons/${lesson.id}`} className="flex min-h-9 min-w-0 flex-1 items-center py-0.5">
                    <h2 className="text-lg font-bold text-ink-900 group-hover:text-brand-800">
                      {lesson.title}
                    </h2>
                  </Link>
                  <Badge tone={lesson.status === "complete" ? "default" : "sand"}>
                    {lesson.status === "complete" ? "مكتمل" : "مسودة"}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-ink-500">
                  {lesson.meta.subject} — {lesson.meta.level}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-500">
                  <span className="font-bold text-ink-600">{counts.get(lesson.id) ?? 0} موردًا</span>
                  <span>{lesson.meta.durationMin} دقيقة</span>
                  {lesson.isFavorite ? <span className="text-gold-600">⭐ مفضل</span> : null}
                  <span>آخر تحديث {timeAgoAr(lesson.updatedAt)}</span>
                </div>

                {/* تذييل الإجراءات — هدفان صريحان بلا تراكب */}
                <div className="mt-4 flex items-stretch gap-2 border-t border-sand-100 pt-3">
                  <Link
                    href={`/lessons/${lesson.id}`}
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-50 px-3 text-xs font-bold text-brand-800 transition-colors hover:bg-brand-100"
                  >
                    <BookOpen className="size-3.5" aria-hidden />
                    فتح الدرس
                  </Link>
                  <Link
                    href={`/workspace/lesson/${lesson.id}`}
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-sand-200 px-3 text-xs font-bold text-ink-700 transition-colors hover:border-brand-300 hover:text-brand-800"
                    title="كل المخرجات والإجراءات في مكان واحد"
                  >
                    <GraduationCap className="size-3.5" aria-hidden />
                    مساحة الدرس
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
