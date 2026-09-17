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
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * مولّد التقويم التحصيلي التلقائي
 * يجمع من مذكراتك المعتمدة + تصحيحاتك المحفوظة
 * الوضعيات المدروسة فعلاً ويولّد منها التقويم التحصيلي الرسمي
 * ============================================================ */

const LEVELS = [
  "السنة الأولى متوسط",
  "السنة الثانية متوسط",
  "السنة الثالثة متوسط",
  "السنة الرابعة متوسط",
];

const SUBJECTS = ["التاريخ", "الجغرافيا", "التربية المدنية"];
const SEMESTERS = [
  { value: 1, label: "الفصل الأول" },
  { value: 2, label: "الفصل الثاني" },
  { value: 3, label: "الفصل الثالث" },
];

interface PreviewResponse {
  bySemester: Record<
    string,
    { title: string; segment: string; hasCorrections: boolean; subject: string }[]
  >;
  total: number;
}

interface GenerateResponse {
  lessonId: string;
  situationsUsed: string[];
  overallWeakest: string | null;
  message: string;
}

export default function ExamBuilderPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [level, setLevel] = React.useState("السنة الرابعة متوسط");
  const [subject, setSubject] = React.useState("التاريخ");
  const [semester, setSemester] = React.useState<1 | 2 | 3>(1);
  const [generating, setGenerating] = React.useState(false);

  const { data: preview } = useQuery({
    queryKey: ["exam-preview", level, subject],
    queryFn: () =>
      api<PreviewResponse>(
        `/api/generate/semester-exam?level=${encodeURIComponent(level)}&subject=${encodeURIComponent(subject)}`,
      ),
    enabled: Boolean(level && subject),
  });

  const situations = preview?.bySemester?.[String(semester)] ?? [];
  const hasCorrections = situations.some((s) => s.hasCorrections);
  const isCombined = subject === "التاريخ" || subject === "الجغرافيا";
  const histCount = situations.filter((s) => s.subject === "التاريخ").length;
  const geoCount = situations.filter((s) => s.subject === "الجغرافيا").length;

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
      router.push(`/lessons/${res.lessonId}`);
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
          مولّد التقويم التحصيلي التلقائي
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          يقرأ المنصة مذكراتك المعتمدة وتصحيحاتك المحفوظة، فيعرف <b>ما دُرِس فعلاً</b> و<b>ما تعثر فيه
          القسم</b> — ويولّد التقويم التحصيلي الرسمي من هذه المعطيات وحدها، بالبنية والتوزيع الرسميين.
        </p>
      </div>

      {/* الاختيارات */}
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
            <Label>الفصل</Label>
            <Select value={semester} onChange={(e) => setSemester(Number(e.target.value) as 1 | 2 | 3)}>
              {SEMESTERS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* معاينة الوضعيات */}
      <Card className="border-brand-300">
        <CardContent className="p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
            <BookOpen className="size-5 text-brand-700" aria-hidden />
            الوضعيات المدروسة في {SEMESTERS.find((s) => s.value === semester)?.label}
          </h2>
          <p className="mb-3 text-xs text-ink-500">
            {isCombined ? (
              <>
                ورقة واحدة رسمية تجمع <b>التاريخ والجغرافيا</b> — من مذكراتك في المادتين ({level})
              </>
            ) : (
              <>
                من مذكراتك في {subject} — {level} — مصدر أسئلة التقويم التحصيلي
              </>
            )}
          </p>

          {situations.length === 0 ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-bold">لا وضعيات مدروسة في هذا الفصل بعد</p>
              <p className="mt-1 text-xs">
                ولّد مذكرات وضعيات هذا المقطع أولًا (من «إنشاء مورد»)، ثم عُد هنا لبناء التقويم التحصيلي منها.
              </p>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {situations.map((s, i) => (
                <div
                  key={i}
                  className="flex items-start justify-between gap-2 rounded-xl border border-sand-200 bg-white p-3"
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
                  {s.hasCorrections ? (
                    <Badge tone="default">
                      <CheckCircle2 className="me-1 inline size-3" aria-hidden />
                      مصححة
                    </Badge>
                  ) : null}
                </div>
              ))}
            </div>
          )}

          {hasCorrections ? (
            <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-900">
              <Lightbulb className="me-1 inline size-3.5" aria-hidden />
              لديك تصحيحات محفوظة — سيقرأها المحرك ويركّز أسئلة التقويم التحصيلي على أضعف معيار عند قسمك.
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* زر التوليد */}
      <Card>
        <CardContent className="p-5">
          <Button
            onClick={generate}
            loading={generating}
            disabled={generating || situations.length === 0}
            className="w-full"
          >
            <Sparkles className="size-4" aria-hidden />
            {generating
              ? "يقرأ مذكراتك وتصحيحاتك ويولّد الاختبار…"
              : isCombined
                ? `ولّد الورقة المشتركة من ${histCount} وضعية تاريخ + ${geoCount} وضعية جغرافيا`
                : `ولّد اختبار ${SEMESTERS.find((s) => s.value === semester)?.label} من ${situations.length} وضعية مدروسة`}
          </Button>
          <p className="mt-2 text-center text-[11px] text-ink-500">
            البنية: وضعيات بسيطة + وضعية إدماجية لكل مادة • التوزيع الرسمي (13+7 في 4AM،
            10+10 في 1-3AM) • قالب LaTeX جاهز
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
