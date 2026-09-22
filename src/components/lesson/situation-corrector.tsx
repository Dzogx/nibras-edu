"use client";

import * as React from "react";
import {
  BookOpenCheck,
  CheckCircle2,
  ClipboardPaste,
  Loader2,
  Lightbulb,
  Send,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/* ============================================================
 * مصحّح الوضعيات — يلصق الأستاذ نص إجابة التلميذ فيحصل على
 * تحليل كامل: مفاهيم، علامات على المعايير، ملاحظة للولي.
 * ============================================================ */

interface CorrectionResult {
  correction: {
    conceptsUsed: string[];
    conceptsMissing: string[];
    misconceptions: string[];
    criteriaScores: { criterion: string; score: number; max: number; comment: string }[];
    overallScore: number;
    parentNote: string;
    teacherTip: string;
  };
  studentName: string | null;
  lessonTitle: string;
}

export function SituationCorrector({ lessonId }: { lessonId: string }) {
  const [answer, setAnswer] = React.useState("");
  const [studentName, setStudentName] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<CorrectionResult | null>(null);
  const [error, setError] = React.useState("");

  async function correct() {
    if (answer.trim().length < 10) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await api<CorrectionResult>("/api/correct/situation", {
        method: "POST",
        body: JSON.stringify({
          lessonId,
          answer: answer.trim(),
          studentName: studentName.trim() || undefined,
        }),
      });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر التصحيح");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-5">
        <h3 className="flex items-center gap-2 text-sm font-black text-ink-900">
          <BookOpenCheck className="size-5 text-brand-700" aria-hidden />
          مصحّح الوضعيات — تصحيح بالمعايير من مذكرة الدرس
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">
          الصق نص إجابة التلميذ على الوضعية الإدماجية (يدويًا أو صورة) — يحللها المحرك وفق
          معايير شبكة تقييم هذا الدرس تحديدًا.
        </p>

        <div className="mt-4 space-y-3">
          <input
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="اسم التلميذ (اختياري — للشخصنة)"
            className="w-full rounded-xl border border-sand-300 bg-sand-50 px-3 py-2 text-sm text-ink-900"
            aria-label="اسم التلميذ"
          />
          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={5}
            placeholder="الصق هنا نص إجابة التلميذ على الوضعية الإدماجية…&#10;مثال: بعد دراسة موقع الجزائر وأهميته، طُلب من التلميذ كتابة فقرة تُقنع فيها زميلك بأن موقع الجزائر استراتيجي…"
            className="w-full rounded-xl border border-sand-300 bg-sand-50 px-3 py-2.5 text-sm leading-relaxed text-ink-900 placeholder:text-ink-400"
            aria-label="نص إجابة التلميذ"
          />
          {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
          <Button onClick={() => void correct()} disabled={loading || answer.trim().length < 10} className="w-full">
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                يحلل الإجابة وفق المعايير…
              </>
            ) : (
              <>
                <Send className="size-4" aria-hidden />
                صحّح بالمعايير
              </>
            )}
          </Button>
        </div>

        {result && (
          <div className="mt-5 space-y-4 border-t border-sand-200 pt-4">
            {/* الدرجة الكلية */}
            <div className="flex items-center justify-between rounded-xl border-2 border-brand-300 bg-brand-50 px-4 py-3">
              <span className="text-sm font-black text-brand-900">
                الدرجة الإجمالية {result.studentName ? `— ${result.studentName}` : ""}
              </span>
              <span className="bg-gradient-to-l from-brand-600 to-amber-500 bg-clip-text text-2xl font-black text-transparent">
                {result.correction.overallScore}/20
              </span>
            </div>

            {/* العلامات على المعايير */}
            {result.correction.criteriaScores.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-black text-ink-700">التفصيل على المعايير</p>
                <div className="space-y-1.5">
                  {result.correction.criteriaScores.map((c, i) => (
                    <div key={i} className="flex items-center gap-3 rounded-lg border border-sand-200 bg-sand-50 px-3 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-bold text-ink-900">{c.criterion}</span>
                        <span className="block text-[11px] text-ink-500">{c.comment}</span>
                      </span>
                      <span
                        className={`shrink-0 rounded-lg px-2 py-1 text-xs font-black ${
                          c.score / c.max >= 0.7
                            ? "bg-brand-100 text-brand-800"
                            : c.score / c.max >= 0.5
                              ? "bg-amber-100 text-amber-800"
                              : "bg-red-100 text-red-700"
                        }`}
                      >
                        {c.score}/{c.max}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* المفاهيم */}
            <div className="grid gap-3 sm:grid-cols-2">
              {result.correction.conceptsUsed.length > 0 && (
                <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3">
                  <p className="mb-1.5 flex items-center gap-1 text-xs font-black text-brand-800">
                    <CheckCircle2 className="size-4" aria-hidden />
                    مفاهيم وظّفها صحيحًا
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {result.correction.conceptsUsed.map((c) => (
                      <span key={c} className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-brand-800 shadow-sm">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {result.correction.conceptsMissing.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <p className="mb-1.5 flex items-center gap-1 text-xs font-black text-amber-800">
                    <XCircle className="size-4" aria-hidden />
                    مفاهيم غائبة (كان يجب توظيفها)
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {result.correction.conceptsMissing.map((c) => (
                      <span key={c} className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-amber-700 shadow-sm">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* أخطاء تصورية */}
            {result.correction.misconceptions.length > 0 && (
              <div className="rounded-xl border border-red-200 bg-red-50/60 p-3">
                <p className="mb-1.5 text-xs font-black text-red-700">⚠️ أخطاء تصورية مكتشفة</p>
                <ul className="list-inside list-disc space-y-1 text-xs text-red-800">
                  {result.correction.misconceptions.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* ملاحظة الولي */}
            <div className="rounded-xl border-2 border-teal-300 bg-teal-50/70 p-3.5">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-black text-teal-800">
                <ClipboardPaste className="size-4" aria-hidden />
                ملاحظة جاهزة للولي (انسخها أو شاركها)
              </p>
              <p className="text-sm leading-relaxed text-teal-900">{result.correction.parentNote}</p>
            </div>

            {/* نصيحة الأستاذ */}
            <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-3">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-black text-violet-800">
                <Lightbulb className="size-4" aria-hidden />
                نصيحة للمعالجة في الحصة القادمة
              </p>
              <p className="text-sm leading-relaxed text-violet-900">{result.correction.teacherTip}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
