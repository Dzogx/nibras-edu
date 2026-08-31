"use client";

import * as React from "react";
import { Award, BarChart3, FileSearch, MessageSquareQuote, Target, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  BEM_SITUATIONS,
  BEM_TOPIC_STATS,
  BEM_OPENERS,
  bemCoverageYears,
  type BemSubject,
} from "@/data/bem-exams";
import { useRouter } from "next/navigation";

/* ============================================================
 * مختبر BEM — تحليل 18 سنة من امتحانات الشهادة (2007-2024)
 * الإحصاءات + الوضعيات الرسمية الحقيقية + دليل البنية
 * ============================================================ */

const SUBJECTS: { id: BemSubject | "all"; name: string; color: string }[] = [
  { id: "all", name: "كل المواد", color: "#0c2b33" },
  { id: "التاريخ", name: "التاريخ", color: "#8b5e3c" },
  { id: "الجغرافيا", name: "الجغرافيا", color: "#2d6a4f" },
  { id: "التربية المدنية", name: "المدنية", color: "#7c3aed" },
];

export default function BemLabPage() {
  const router = useRouter();
  const [subject, setSubject] = React.useState<BemSubject | "all">("all");
  const coverage = bemCoverageYears();

  const filtered = React.useMemo(
    () => (subject === "all" ? BEM_SITUATIONS : BEM_SITUATIONS.filter((s) => s.subject === subject)),
    [subject],
  );

  const maxCount = Math.max(...BEM_TOPIC_STATS.map((t) => t.count));

  return (
    <div className="space-y-6">
      {/* الترويسة */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <Award className="size-6 text-brand-700" aria-hidden />
          مختبر BEM — تحليل امتحانات الشهادة
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          تحليل {coverage.count} سنة من امتحانات شهادة التعليم المتوسط الرسمية ({coverage.from}-{coverage.to})
          بالحلول وسلالم التنقيط: الوضعيات الإدماجية الحقيقية، المواضيع الأكثر تكرارًا، والبنية
          الرسمية الثابتة — يستعملها المحرك لتوليد وضعيات بنفس قلم لجنة الامتحانات.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-white border border-sand-300 px-3 py-1 font-bold text-ink-700">
            {BEM_SITUATIONS.length} وضعية إدماجية رسمية موثقة
          </span>
          <span className="rounded-lg bg-white border border-sand-300 px-3 py-1 font-bold text-ink-700">
            {BEM_TOPIC_STATS.length} موضوعًا مرصودًا
          </span>
          <span className="rounded-lg bg-white border border-sand-300 px-3 py-1 font-bold text-ink-700">
            {BEM_OPENERS.length} صيغة افتتاحية رسمية
          </span>
        </div>
      </div>

      {/* المواضيع الأكثر تكرارًا */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
            <TrendingUp className="size-5 text-brand-700" aria-hidden />
            المواضيع الأكثر ورودًا في امتحانات BEM
          </h2>
          <p className="mb-4 text-xs text-ink-500">
            رصد عبر 18 سنة (2007-2024) — كلما زاد العدد زادت احتمالية الورود: وجّه مراجعة تلاميذك
            بناءً عليها
          </p>
          <div className="space-y-2.5">
            {BEM_TOPIC_STATS.map((t, i) => (
              <div key={t.topic} className="flex items-center gap-3">
                <span className="w-7 shrink-0 text-center text-sm font-black text-ink-400">{i + 1}</span>
                <div className="flex-1">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-ink-900">{t.topic}</p>
                    <span className="text-xs font-black text-brand-700">{t.count} مرة</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-sand-100">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(8, (t.count / maxCount) * 100)}%`,
                        background:
                          t.subjects[0] === "التاريخ"
                            ? "linear-gradient(to left, #8b5e3c, #b4794f)"
                            : t.subjects[0] === "الجغرافيا"
                              ? "linear-gradient(to left, #2d6a4f, #4c9a72)"
                              : "linear-gradient(to left, #7c3aed, #a78bfa)",
                      }}
                    />
                  </div>
                </div>
                <span
                  className="w-14 shrink-0 rounded-md px-1.5 py-0.5 text-center text-[10px] font-bold text-white"
                  style={{
                    background:
                      t.subjects[0] === "التاريخ" ? "#8b5e3c" : t.subjects[0] === "الجغرافيا" ? "#2d6a4f" : "#7c3aed",
                  }}
                >
                  {t.subjects[0] === "التربية المدنية" ? "مدنية" : t.subjects[0]}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* الصيغ الافتتاحية */}
      <Card className="border-amber-300 bg-amber-50/40">
        <CardContent className="p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
            <MessageSquareQuote className="size-5 text-amber-700" aria-hidden />
            الصيغ الافتتاحية الرسمية للوضعيات الإدماجية
          </h2>
          <p className="mb-3 text-xs text-ink-500">
            القالب الثابت الذي تفتتح به لجنة الامتحانات وضعياتها — تدرب عليها تلاميذك
          </p>
          <div className="flex flex-wrap gap-2">
            {BEM_OPENERS.map((o, i) => (
              <span
                key={i}
                className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700"
              >
                «{o}…»
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* الوضعيات الرسمية */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <FileSearch className="size-5 text-brand-700" aria-hidden />
            الوضعيات الإدماجية الرسمية ({filtered.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {SUBJECTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSubject(s.id)}
                aria-pressed={subject === s.id}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  subject === s.id
                    ? "border-brand-700 bg-brand-700 text-white"
                    : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          {filtered.map((s, i) => (
            <Card key={i}>
              <CardContent className="p-5">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-brand-700 px-2.5 py-1 text-xs font-black text-white">
                    دورة {s.year}
                  </span>
                  <span
                    className="rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                    style={{
                      background:
                        s.subject === "التاريخ" ? "#8b5e3c" : s.subject === "الجغرافيا" ? "#2d6a4f" : "#7c3aed",
                    }}
                  >
                    {s.subject}
                  </span>
                  {s.topics.map((t) => (
                    <span
                      key={t}
                      className="rounded-md bg-sand-100 border border-sand-200 px-2 py-0.5 text-[10px] font-bold text-ink-600"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                <p className="text-sm font-semibold leading-relaxed text-ink-800">{s.context}</p>
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <p className="text-[11px] font-black text-amber-900">📜 السندات:</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-700">{s.sources}</p>
                </div>
                <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <p className="text-[11px] font-black text-emerald-900">✍️ التعليمة:</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-700">{s.instruction}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* بطاقة التوليد */}
      <Card className="border-brand-300">
        <CardContent className="p-5">
          <h2 className="mb-2 flex items-center gap-2 text-base font-black text-ink-900">
            <Target className="size-5 text-brand-700" aria-hidden />
            ولّد وضعية BEM الآن
          </h2>
          <p className="mb-3 text-sm leading-relaxed text-ink-600">
            عند توليد اختبار في السنة الرابعة متوسط، يحقن المحرك هذه الوضعيات الحقيقية والبنية
            الرسمية في المطالبة — فيولّد الذكاء الاصطناعي وضعيات بنفس أسلوب لجنة الامتحانات:
            السياق الحياتي + السندات بمراجعها + التعليمة بعدد الأسطر.
          </p>
          <Button onClick={() => router.push("/generate")}>
            <BarChart3 className="size-4" aria-hidden />
            إنشاء اختبار بمواصفات BEM
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 text-xs leading-relaxed text-ink-600">
          <p className="font-bold text-ink-800">📎 المصدر</p>
          <p className="mt-1">
            امتحانات شهادة التعليم المتوسط الرسمية مع الحلول (2007-2024) من بنك سندات الزملاء —
            استخراج آلي (OCR) وتنقيح يدوي. الوثيقة الأصلية متاحة في صفحة «بنك السندات».
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
