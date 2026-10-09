import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { Card, CardContent } from "@/components/ui/card";

/* ============================================================
 * مساعد التصحيح — الفهرس
 *
 * كان رابط المحطة 3 في دليل الأستاذ (/correct) يعطي 404 لأن
 * المساعد يعيش على /correct/[id] لكل درس. هذه الصفحة تجمع
 * دروس الأستاذ بروابط مساعدها، بلا اختراع وبلا بيانات وهمية.
 * ============================================================ */

export const dynamic = "force-dynamic";

export const metadata = { title: "مساعد التصحيح — نبراس" };

export default async function CorrectIndexPage() {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const repo = await getRepository();
  const lessons = await repo.listLessons(user.id).catch(() => []);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-ink-900">مساعد التصحيح</h1>
          <p className="mt-1 text-sm text-ink-600">
            اختر درسًا لفتح مساعده: تصوير أو كتابة إجابة التلميذ، علامة مقترحة بالمعايير الأربعة الرسمية،
            ثم لوحة القسم والمعالجة.
          </p>
        </div>
        <Link
          href="/generate"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sand-300 bg-white px-4 py-2 text-sm font-bold text-ink-800 transition-colors hover:border-brand-400 hover:bg-brand-50/40"
        >
          <Plus className="size-4" aria-hidden /> حضّر درسًا جديدًا
        </Link>
      </header>

      {lessons.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <ClipboardList className="size-10 text-ink-300" aria-hidden />
            <p className="font-bold text-ink-700">لا دروس بعد — المساعد ينتظر أول مذكرة</p>
            <p className="max-w-md text-sm text-ink-600">
              حضّر درسك الأول من المعالج؛ ما إن تُحفظ المذكرة وتقويمها حتى يظهر درسك هنا مع مساعده.
            </p>
            <Link
              href="/generate"
              className="inline-flex min-h-11 items-center rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white shadow-soft transition-colors hover:bg-brand-800"
            >
              ابدأ أول حزمة تعليمية
            </Link>
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {lessons.map((l) => (
            <li key={l.id}>
              <Link
                href={`/correct/${l.id}`}
                className="block rounded-2xl border border-sand-300 bg-white p-4 transition-colors hover:border-brand-400 hover:bg-brand-50/40"
              >
                <p className="font-bold text-ink-900">{l.title}</p>
                <p className="mt-1 text-xs text-ink-600">
                  {l.meta?.level} · {l.meta?.subject} · {l.meta?.unit}
                </p>
                <p className="mt-2 text-xs font-bold text-brand-700">افتح مساعد التصحيح ←</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
