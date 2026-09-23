"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Lightbulb,
  Sparkles,
  Pencil,
  Printer,
  FileCheck,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * مولّد التقويم التحصيلي لكل مقطع
 * لكل مستوى/مادة 3 مقاطع = 3 فصول — زر واحد لكل مقطع،
 * يعمل حتى بلا مذكرات مسبقة (fallback للوضعيات الرسمية)،
 * والناتج قابل للتعديل الكامل قبل الطباعة.
 * ============================================================ */

const LEVELS = [
  "السنة الأولى متوسط",
  "السنة الثانية متوسط",
  "السنة الثالثة متوسط",
  "السنة الرابعة متوسط",
];

const SUBJECTS = ["التاريخ", "الجغرافيا", "التربية المدنية"];

interface PreviewResponse {
  bySemester: Record<
    string,
    { title: string; segment: string; hasCorrections: boolean; subject: string }[]
  >;
  officialBySemester: Record<string, { title: string; segment: string; subject: string }[]>;
  segmentNames: string[];
  total: number;
}

interface GenerateResponse {
  lessonId: string;
  situationsUsed: string[];
  overallWeakest: string | null;
  usedOfficialFallback?: boolean;
  message: string;
}

export default function ExamBuilderPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [level, setLevel] = React.useState("السنة الأولى متوسط");
  const [subject, setSubject] = React.useState("التاريخ");
  const [semester, setSemester] = React.useState<1 | 2 | 3>(1);
  const [generating, setGenerating] = React.useState(false);

  const { data: preview, isLoading: previewLoading } = useQuery({
    queryKey: ["exam-preview", level, subject],
    queryFn: () =>
      api<PreviewResponse>(
        `/api/generate/semester-exam?level=${encodeURIComponent(level)}&subject=${encodeURIComponent(subject)}`,
      ),
    enabled: Boolean(level && subject),
  });

  const taught = preview?.bySemester?.[String(semester)] ?? [];
  const official = preview?.officialBySemester?.[String(semester)] ?? [];
  const segmentNames = preview?.segmentNames ?? ["الأول", "الثاني", "الثالث"];
  const segName = segmentNames[semester - 1] ?? `المقطع ${semester}`;
  const isCombined = subject === "التاريخ" || subject === "الجغرافيا";
  const hasCorrections = taught.some((s) => s.hasCorrections);
  const histCountTaught = taught.filter((s) => s.subject === "التاريخ").length;
  const geoCountTaught = taught.filter((s) => s.subject === "الجغرافيا").length;
  const displaySituations = taught.length > 0 ? taught : official;
  const isFallback = taught.length === 0 && official.length > 0;

  async function generate() {
    setGenerating(true);
    try {
      const res = await api<GenerateResponse>("/api/generate/semester-exam", {
        method: "POST",
        body: JSON.stringify({ level, subject, semester }),
      });
      push({
        tone: "success",
        title: "وُلّد التقويم التحصيلي 🎉",
        description: res.message,
      });
      await queryClient.invalidateQueries();
      router.push(`/lessons/${res.lessonId}?tab=exam`);
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر التوليد",
        description: e instanceof Error ? e.message : "أعد المحاولة",
      });
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <GraduationCap className="size-6 text-brand-700" aria-hidden />
          التقويم التحصيلي — لكل مقطع
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          اختر <b>المستوى والمادة والمقطع</b> — يولّد لك المنصة اختبار 20 نقطة / 90 دقيقة بالبنية الرسمية
          (وضعيات بسيطة + وضعية إدماجية بسياق وسند وتعليمة). إن كانت لديك مذكرات في هذا المقطع
          يستعملها؛ وإلا يولّد من <b>الوضعيات الرسمية للمقطع</b> مباشرة — الزر عملي حتى للأستاذ الجديد.
          الناتج <b>مسودة قابلة للتعديل الكامل</b> قبل الاعتماد والطباعة.
        </p>
      </div>

      {/* الاختيارات — المستوى / المادة / المقطع */}
      <Card>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-3">
          <div>
            <Label>المستوى</Label>
            <Select value={level} onChange={(e) => setLevel(e.target.value)}>
              {LEVELS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>المادة</Label>
            <Select value={subject} onChange={(e) => setSubject(e.target.value)}>
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>المقطع (الفصل)</Label>
            <Select value={String(semester)} onChange={(e) => setSemester(Number(e.target.value) as 1 | 2 | 3)}>
              {([1, 2, 3] as const).map((n) => {
                const name = segmentNames[n - 1] ?? `المقطع ${n}`;
                return (
                  <option key={n} value={String(n)}>
                    المقطع {n}: {name}
                  </option>
                );
              })}
            </Select>
            <p className="mt-1 text-[11px] font-bold text-brand-700">المقطع {semester}: «{segName}»</p>
          </div>
        </CardContent>
      </Card>

      {/* معاينة الوضعيات — من مذكراتك أو رسمية */}
      <Card className="border-brand-300">
        <CardContent className="p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
            <BookOpen className="size-5 text-brand-700" aria-hidden />
            وضعيات مقطع «{segName}» — مصدر أسئلة التقويم
          </h2>
          <p className="mb-3 text-xs text-ink-500">
            {isCombined ? (
              <>ورقة واحدة رسمية <b>التاريخ والجغرافيا</b> — {level} — مقطع «{segName}»</>
            ) : (
              <>{subject} — {level} — مقطع «{segName}»</>
            )}
            {isFallback && <span className="ms-2 font-bold text-amber-700">· من الوضعيات الرسمية (لا مذكرات في هذا المقطع بعد)</span>}
            {!isFallback && taught.length > 0 && <span className="ms-2 font-bold text-emerald-700">· من مذكراتك ({taught.length})</span>}
          </p>

          {previewLoading ? (
            <div className="rounded-xl border border-sand-200 bg-sand-50 p-4 text-sm text-ink-500">يُحمّل…</div>
          ) : displaySituations.length === 0 ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-bold">لا وضعيات في هذا المقطع</p>
              <p className="mt-1 text-xs">تحقق من اختيار المستوى والمادة — أو تواصل إن كان المقطع غير ظاهر.</p>
            </div>
          ) : (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                {displaySituations.map((s, i) => {
                  const isTaught = taught.some((t) => t.title === s.title);
                  return (
                    <div
                      key={i}
                      className={`flex items-start justify-between gap-2 rounded-xl border bg-white p-3 ${isTaught ? "border-emerald-200" : "border-amber-200 bg-amber-50/40"}`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink-900">{s.title}</p>
                        <p className="mt-0.5 text-[11px] text-ink-500">
                          {isCombined ? (
                            <span
                              className={`me-1 rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                                s.subject === "التاريخ"
                                  ? "bg-brand-50 text-brand-800"
                                  : "bg-amber-50 text-amber-800"
                              }`}
                            >
                              {s.subject}
                            </span>
                          ) : null}
                          {s.segment}
                        </p>
                      </div>
                      {isTaught && (s as { hasCorrections?: boolean }).hasCorrections ? (
                        <Badge tone="default">
                          <CheckCircle2 className="me-1 inline size-3" aria-hidden />
                          مصححة
                        </Badge>
                      ) : isTaught ? (
                        <Badge tone="sand">من مذكراتك</Badge>
                      ) : (
                        <Badge tone="sand">رسمية</Badge>
                      )}
                    </div>
                  );
                })}
              </div>
              {isFallback && (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
                  لا تملك مذكرات في هذا المقطع بعد — سيولّد التقويم من الوضعيات الرسمية أعلاه. بعد توليد مذكراتك سيقرأها تلقائيًا في المرة القادمة.
                </p>
              )}
            </>
          )}

          {hasCorrections ? (
            <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-900">
              <Lightbulb className="me-1 inline size-3.5" aria-hidden />
              لديك تصحيحات محفوظة في هذا المقطع — سيقرأها المحرك ويركّز أسئلة التقويم على أضعف معيار عند قسمك.
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* زر التوليد — دائمًا مفعّل (حتى بلا مذكرات) */}
      <Card>
        <CardContent className="p-5">
          <Button
            onClick={generate}
            loading={generating}
            disabled={generating}
            className="w-full"
          >
            <Sparkles className="size-4" aria-hidden />
            {generating
              ? "يولّد التقويم التحصيلي…"
              : isCombined
                ? `ولّد التقويم التحصيلي — مقطع «${segName}» — ورقة التاريخ والجغرافيا`
                : `ولّد التقويم التحصيلي — مقطع «${segName}» — ${subject}`}
          </Button>
          <p className="mt-2 text-center text-[11px] leading-relaxed text-ink-500">
            البنية الرسمية: وضعيات بسيطة متدرجة + وضعية إدماجية (سياق+سندان+تعليمة) • التوزيع 13+7 في 4AM و10+10 في 1-3AM • مسودة قابلة للتعديل ثم اعتماد وطباعة A4
          </p>
          {isFallback && !generating && (
            <p className="mt-1 text-center text-[11px] font-bold text-amber-700">
              سيُبنى من الوضعيات الرسمية — يمكنك تعديل أي سؤال بعد التوليد قبل الطباعة
            </p>
          )}
          {taught.length > 0 && !generating && (
            <p className="mt-1 text-center text-[11px] font-bold text-emerald-700">
              سيُبنى من {taught.length} وضعية من مذكراتك{hasCorrections ? " + رؤى من تصحيحاتك" : ""} — {isCombined ? `${histCountTaught} تاريخ + ${geoCountTaught} جغرافيا` : `${taught.length} وضعية`}
            </p>
          )}
        </CardContent>
      </Card>

      {/* ما بعد التوليد — تلميح التعديل */}
      <Card className="border-violet-200 bg-violet-50/50">
        <CardContent className="flex items-start gap-3 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
            <Pencil className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black text-violet-900">بعد التوليد: عدّل بحرية ثم اعتمد</p>
            <p className="mt-1 text-xs leading-relaxed text-violet-700">
              يُفتح التقويم في مساحة الدرس — تبويب «الاختبار» — محرر كامل: غيّر نص أي سؤال، نقاطه، نوعه (اختيار/صح-خطأ/مطابقة/ترتيب/قصير/تحليلي/إدماجية)، سنداته، ومفتاحه. <span className="font-bold">اعتمد</span> عند رضاك، ثم <span className="inline-flex items-center gap-1 font-bold"><Printer className="size-3" /> اطبع A4</span> أو <span className="inline-flex items-center gap-1 font-bold"><FileCheck className="size-3" /> صدّر DOCX/LaTeX</span>.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
