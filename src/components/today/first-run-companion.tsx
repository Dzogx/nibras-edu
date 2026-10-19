"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { NibrasCreate, NibrasExam, NibrasGradebook } from "@/components/icons/nibras";

export interface CompanionState {
  lessons: number;
  approved: number;
  firstApprovedLessonId: string | null;
  hasTimetable: boolean;
}

/** ثلاث مداخل عمل — بلا مودال وبلا تدرج تسويقي */
export function FirstRunCompanion({ s }: { s: CompanionState }) {
  const cards = [
    {
      href: "/generate",
      icon: NibrasCreate,
      title: "حضّر درس اليوم",
      hint: s.lessons > 0 ? "لديك دروس — أنشئ المورد التالي من المنهاج." : "اختر الوضعية الرسمية وابنِ المذكرة.",
    },
    {
      href: "/exam-builder",
      icon: NibrasExam,
      title: "ابنِ اختبار الفصل",
      hint: "ورقة A4 من وضعيات المقطع — تاريخ وجغرافيا معًا أو مدنية مستقلة.",
    },
    {
      href: "/gradebook",
      icon: NibrasGradebook,
      title: "افتح الدفتر",
      hint: "تنقيط القسم والمعايير بعد الحصة.",
    },
  ];

  return (
    <Card className="border-sand-200 bg-white">
      <CardContent className="p-5">
        <h2 className="text-base font-bold text-ink-900">ماذا تعمل الآن؟</h2>
        <p className="mt-1 text-xs text-ink-500">ثلاث مهام الأستاذ — بلا تخمين.</p>
        <p className="mt-2 text-[11px] leading-relaxed text-ink-500">سلسلة المقطع: توزيع → مذكرة → حصة → تصحيح → معالجة → فرض الفصل.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {cards.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="nb-lift rounded-xl border border-sand-200 bg-sand-50 p-4 hover:border-brand-400 hover:bg-white"
            >
              <c.icon className="size-6 text-brand-700" aria-hidden />
              <span className="mt-2 block text-sm font-bold text-ink-900">{c.title}</span>
              <span className="mt-1 block text-xs leading-relaxed text-ink-600">{c.hint}</span>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
