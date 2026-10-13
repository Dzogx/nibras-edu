"use client";

import * as React from "react";
import Link from "next/link";
import { Check, CircleDashed, Sparkles, School } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/* ============================================================
 * رفيق البداية — الأستاذ الجديد لا يُترك ليخمن الخطوة الأولى
 * ------------------------------------------------------------
 * يظهر أعلى شاشة اليوم ما دامت الرحلة الأولى لم تكتمل، ويختفي
 * وحده حين تكتمل. لا يحجب شيئًا (ليس مودالًا): الصفحة تعمل كلها
 * من دونه. القرار بعد جولة «الأستاذ الجديد» 2026-10-13: المودال
 * الترحيبي كان يأخذ نقرة ولا يوصل لشيء؛ الرفيق يوصل.
 * ============================================================ */

export interface CompanionState {
  lessons: number;
  approved: number;
  firstApprovedLessonId: string | null;
  hasTimetable: boolean;
}

export function FirstRunCompanion({ s }: { s: CompanionState }) {
  const done1 = s.lessons > 0;
  const done2 = s.approved > 0;
  const done3 = s.approved > 0;
  const done4 = s.hasTimetable;
  if (done1 && done2 && done3 && done4) return null;

  const steps: { done: boolean; optional?: boolean; title: string; hint: string; href: string }[] = [
    {
      done: done1,
      title: "1) ولّد أول مذكرة",
      hint: "اختر مستواك ومادتك ووضعية درسك المقبل — المنصة تعرف المنهاج الرسمي عنك",
      href: "/generate",
    },
    {
      done: done2,
      title: "2) راجعها واعتمدها",
      hint: "كل مذكرة تبدأ مسودة؛ تختمها بـ✓ فتصير وثيقتك الصفية",
      href: "/lessons",
    },
    {
      done: done3,
      title: "3) خذ عدّتها واطبعها",
      hint: "ورقة القسم، ورقة المتعلم، السبورة، بطاقة الخروج — بضغطة واحدة",
      href: s.firstApprovedLessonId ? `/kit/${s.firstApprovedLessonId}` : "/lessons",
    },
    {
      done: done4,
      optional: true,
      title: "4) الصق جدولك الأسبوعي (اختياري لكنه يغيّر كل شيء)",
      hint: "سطر لكل حصة من ورقتك الورقية؛ فتصبح شاشة اليوم تعرف حصصك قبل أن تسأل",
      href: "/timetable",
    },
  ];

  return (
    <Card className="border-brand-300 bg-gradient-to-l from-brand-50 to-sand-50">
      <CardContent className="p-5">
        <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
          <School className="size-5 text-brand-700" aria-hidden />
          رفيق البداية — أربع خطوات وتفصلك عن أول حصة مجهّزة
        </h2>
        <ol className="mt-3 space-y-2">
          {steps.map((st) => (
            <li key={st.title}>
              <Link
                href={st.href}
                className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${
                  st.done ? "border-emerald-200 bg-emerald-50/60" : "border-sand-200 bg-white hover:border-brand-400"
                }`}
              >
                {st.done ? (
                  <Check className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
                ) : (
                  <CircleDashed className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
                )}
                <span className="min-w-0">
                  <span className={`block text-sm font-black ${st.done ? "text-emerald-900 line-through" : "text-ink-900"}`}>
                    {st.title}
                    {st.optional ? <span className="ms-1 text-[10px] font-bold text-ink-500 no-underline">اختياري</span> : null}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-ink-600">{st.hint}</span>
                </span>
                {!st.done ? <Sparkles className="ms-auto mt-0.5 size-4 shrink-0 text-brand-500" aria-hidden /> : null}
              </Link>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
