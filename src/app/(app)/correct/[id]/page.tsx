"use client";

import * as React from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  ClipboardCheck,
  Gauge,
  GraduationCap,
  HeartPulse,
  Lightbulb,
  Loader2,
  Sparkles,
  TrendingDown,
  Users,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import type { CorrectionRecord } from "@/prompts/correction";
import { toScale, MARK_KIND_MAX, type MarkKind } from "@/schemas/gradebook";
import {
  CORRECTION_CRITERIA as CRITERIA,
  buildClassDiagnosis,
} from "@/services/class-diagnosis";

/* ============================================================
 * مساعد التصحيح + ذاكرة القسم
 * المحطة 3: تصوير/كتابة إجابة التلميذ ← علامة مقترحة بالمعايير
 * المحطة 4: لوحة القسم — المتوسطات، المعيار الأضعف، المتعثرون
 * ============================================================ */

interface LessonResponse {
  lesson: { id: string; title: string };
  resources: { id: string; type: string; kind: string | null; title: string; content: unknown }[];
}

/* المعايير الأربعة — من مصدر واحد مشترك (class-diagnosis) منذ P4.2 */

export default function CorrectPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { push } = useToast();
  /* رابط التسلسل: ?assessment=<id> يحدد التقويم سلفًا، و?view=dashboard يفتح على لوحة النتائج */
  const presetAssessmentId = searchParams.get("assessment") ?? "";
  const openDashboard = searchParams.get("view") === "dashboard";

  const [lesson, setLesson] = React.useState<LessonResponse | null>(null);
  const [assessments, setAssessments] = React.useState<
    { id: string; title: string; variant?: string; points: number; kind?: string | null }[]
  >([]);
  const [assessmentId, setAssessmentId] = React.useState("");
  const [studentName, setStudentName] = React.useState("");
  const [answerText, setAnswerText] = React.useState("");
  const [photoName, setPhotoName] = React.useState("");
  const [photoData, setPhotoData] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<CorrectionRecord | null>(null);
  const [corrections, setCorrections] = React.useState<CorrectionRecord[]>([]);

  /* دفتر التنقيط — لتسجيل النقطة مباشرة بعد التصحيح */
  const [gradebooks, setGradebooks] = React.useState<
    { id: string; className: string; level: string; semester: number }[]
  >([]);
  const [gbId, setGbId] = React.useState("");
  const [markKindOverride, setMarkKindOverride] = React.useState<MarkKind | null>(null);
  const [savingMark, setSavingMark] = React.useState(false);
  const [remediating, setRemediating] = React.useState(false);
  const [bulkSaving, setBulkSaving] = React.useState(false);
  const [gbStudents, setGbStudents] = React.useState<string[]>([]);

  React.useEffect(() => {
    api<{ gradebooks: { id: string; className: string; level: string; semester: number }[] }>(
      "/api/gradebooks",
    )
      .then((d) => {
        setGradebooks(d.gradebooks ?? []);
        if (d.gradebooks?.[0]) setGbId(d.gradebooks[0]!.id);
      })
      .catch(() => undefined);
  }, []);

  /* قائمة تلاميذ الدفتر المختار — لاختيار الاسم لا كتابته */
  React.useEffect(() => {
    if (!gbId) {
      setGbStudents([]);
      return;
    }
    api<{ gradebook: { content?: { students?: { name: string }[] } } }>(`/api/gradebooks/${gbId}`)
      .then((d) => setGbStudents((d.gradebook?.content?.students ?? []).map((s) => s.name)))
      .catch(() => setGbStudents([]));
  }, [gbId]);

  React.useEffect(() => {
    api<LessonResponse>(`/api/lessons/${params.id}`)
      .then((d) => {
        setLesson(d);
        const list = d.resources
          .filter((r) => r.type === "assessment")
          .map((r) => {
            const c = r.content as {
              totalPoints?: number;
              differentiation?: { variant?: string };
            };
            return {
              id: r.id,
              title: r.title,
              variant: c.differentiation?.variant,
              points: c.totalPoints ?? 20,
              kind: r.kind,
            };
          });
        setAssessments(list);
        const preset = presetAssessmentId ? list.find((a) => a.id === presetAssessmentId) : null;
        if (preset) setAssessmentId(preset.id);
        else if (list[0]) setAssessmentId(list[0]!.id);
      })
      .catch(() => push({ tone: "error", title: "تعذر تحميل الدرس" }));
    api<{ corrections: CorrectionRecord[] }>(`/api/correct?lessonId=${params.id}`)
      .then((d) => setCorrections(d.corrections ?? []))
      .catch(() => undefined);
  }, [params.id, push, presetAssessmentId]);

  /* فتح على لوحة النتائج/التشخيص عند القدوم من زر «تحليل النتائج» */
  React.useEffect(() => {
    if (!openDashboard) return;
    const el = document.getElementById("class-dashboard");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [openDashboard, lesson]);

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4_000_000) {
      push({ tone: "warning", title: "الصورة كبيرة", description: "الحد 4 ميغابايت — صوّر بدقة أقل" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoData(String(reader.result));
      setPhotoName(file.name);
    };
    reader.readAsDataURL(file);
  }

  async function evaluate() {
    if (!assessmentId || !studentName.trim() || (!answerText.trim() && !photoData)) {
      push({
        tone: "warning",
        title: "أكمل البيانات",
        description: "اختر التقويم، اكتب اسم التلميذ، واكتب/صوّر الإجابة",
      });
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await api<{ correction: CorrectionRecord }>("/api/correct", {
        method: "POST",
        body: JSON.stringify({
          lessonId: params.id,
          assessmentId,
          studentName: studentName.trim(),
          answerText: answerText.trim() || undefined,
          photoDataUrl: photoData || undefined,
        }),
      });
      setResult(res.correction);
      push({ tone: "success", title: "التقدير جاهز — راجعه وعدّل ما تشاء" });
      const list = await api<{ corrections: CorrectionRecord[] }>(`/api/correct?lessonId=${params.id}`);
      setCorrections(list.corrections ?? []);
      void queryClient;
    } catch (e) {
      push({
        tone: "error",
        title: "تعذر التقييم",
        description: e instanceof Error ? e.message : "أعد المحاولة",
      });
    } finally {
      setLoading(false);
    }
  }

  /* ═══ تسجيل النقطة في دفتر التنقيط ═══ */
  const selectedAssessment = assessments.find((a) => a.id === assessmentId);
  const effectiveMarkKind: MarkKind =
    markKindOverride ?? (selectedAssessment?.kind === "exam" ? "devoir" : "homework");
  const markTargetMax = MARK_KIND_MAX[effectiveMarkKind];

  async function recordToGradebook() {
    if (!result || !gbId) return;
    setSavingMark(true);
    try {
      const score = toScale(
        (result.result.totalScore as number) ?? 0,
        result.maxPoints || 20,
        markTargetMax,
      );
      const res = await api<{ columnLabel: string }>(`/api/gradebooks/${gbId}`, {
        method: "POST",
        body: JSON.stringify({ studentName: result.studentName, kind: effectiveMarkKind, score }),
      });
      push({
        tone: "success",
        title: `سُجّلت ${score}/${markTargetMax} في دفتر التنقيط ✓`,
        description: `${result.studentName} — عمود «${res.columnLabel}»`,
      });
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر التسجيل في الدفتر",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setSavingMark(false);
    }
  }

  /* ═══ التسجيل الجماعي: كل أوراق التقويم ← عمود واحد في الدفتر ═══ */
  async function bulkToGradebook() {
    if (!gbId || !assessmentId) return;
    const forAssessment = corrections.filter((c) => c.assessmentId === assessmentId);
    if (forAssessment.length === 0) {
      push({
        tone: "warning",
        title: "لا تصحيحات محفوظة لهذا التقويم بعد",
        description: "صحّح أوراق القسم أولًا — ثم سجّلها كلها هنا بنقرة واحدة",
      });
      return;
    }
    setBulkSaving(true);
    try {
      const res = await api<{
        recorded: number;
        addedStudents: string[];
        columnLabel: string;
        linkedToAssessment?: boolean;
      }>(`/api/gradebooks/${gbId}/bulk`, {
        method: "POST",
        body: JSON.stringify({
          kind: effectiveMarkKind,
          label: selectedAssessment?.title.slice(0, 60),
          /* P4.2: ربط العمود بالتقويم المصدر — الرجوع إليه لاحقًا */
          assessmentId: assessmentId || undefined,
          entries: forAssessment.map((c) => ({
            studentName: c.studentName,
            score: toScale((c.result.totalScore as number) ?? 0, c.maxPoints || 20, markTargetMax),
          })),
        }),
      });
      push({
        tone: "success",
        title: `سُجّلت ${res.recorded} نتيجة في عمود «${res.columnLabel}» ✓`,
        description:
          res.addedStudents.length > 0
            ? `أُضيفوا لقائمة القسم (لم يكونوا في الدفتر): ${res.addedStudents.join("، ")}`
            : res.linkedToAssessment
              ? "العمود مرتبط بالتقويم المصدر — يمكن الرجوع إليه من مساحة العمل ✓"
              : "كل الأسماء موجودة في قائمة القسم — لا أخطاء إملائية ✓",
      });
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر التسجيل الجماعي",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBulkSaving(false);
    }
  }

  /* ═══ مذكرة المعالجة — من التشخيص إلى العلاج ═══ */
  async function generateRemediation() {
    if (remediating) return;
    setRemediating(true);
    try {
      const res = await api<{ message: string; lessonId: string }>(
        "/api/generate/remediation",
        {
          method: "POST",
          /* P4.3: التقويم المحدد في اللوحة هو المصدر الصريح للمعالجة */
          body: JSON.stringify({
            lessonId: params.id,
            assessmentId: assessmentId || undefined,
          }),
        },
      );
      push({ tone: "success", title: "وُلّدت مذكرة المعالجة 🩺", description: res.message });
      window.open(`/lessons/${res.lessonId}`, "_blank");
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر توليد المعالجة",
        description: e instanceof Error ? e.message : "أعد المحاولة بعد قليل",
      });
    } finally {
      setRemediating(false);
    }
  }

  /* ═══ لوحة القسم (المحطة 4) — من مصدر التشخيص الموحد (P4.2) ═══ */
  const classStats = React.useMemo(() => buildClassDiagnosis(corrections), [corrections]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <ClipboardCheck className="size-6 text-brand-700" aria-hidden />
          مساعد التصحيح بالمعايير
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-600">
          {lesson?.lesson.title ?? "…"} — صوّر ورقة التلميذ أو اكتب إجابته، فيقترح المحرك علامة بكل
          معيار (الوجاهة، الاستعمال السليم، الانسجام، الإتقان) وملاحظة تربوية.{" "}
          <b>الحكم النهائي لك دائمًا</b> — هذا مساعد لا مصحح.
        </p>
      </div>

      {/* نموذج التصحيح */}
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>التقويم المستهدف</Label>
              <Select value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)}>
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.variant === "support" ? "🧡 " : a.variant === "enrichment" ? "💜 " : ""}
                    {a.title} ({a.points} ن)
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>اسم التلميذ</Label>
              <Input
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="مثال: محمد بن عيسى"
                list="nibras-gb-students"
              />
              <datalist id="nibras-gb-students">
                {gbStudents.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              {gbStudents.length > 0 && (
                <p className="mt-1 text-[10px] font-bold text-ink-400">
                  📋 {gbStudents.length} اسمًا من قائمة دفترك — اكتب أول حروف الاسم واختر
                </p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="answer">إجابة التلميذ (اكتبها أو الصقها)</Label>
            <textarea
              id="answer"
              rows={5}
              className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm leading-relaxed"
              placeholder="مثال: أرى أن استقلال الجزائر انتُزع بالدم لأن مليون ونصف شهيد…"
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-brand-400 bg-brand-50 px-4 py-2.5 text-sm font-bold text-brand-800">
              <Camera className="size-4" aria-hidden />
              {photoName ? `📎 ${photoName}` : "صوّر ورقة التلميذ (اختياري)"}
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={onPhoto} />
            </label>
            {photoData ? (
              <img src={photoData} alt="معاينة الورقة" className="h-16 rounded-lg border border-sand-300" /* eslint-disable-line @next/next/no-img-element */ />
            ) : null}
            <Button onClick={evaluate} loading={loading} disabled={loading}>
              {loading ? "جارٍ التقييم بالمعايير…" : "قيّم بالمعايير الأربعة"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* النتيجة */}
      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-3 p-10 text-brand-800">
            <Loader2 className="size-6 animate-spin" aria-hidden />
            يقرأ المحرك الإجابة ويقارنها بالإجابة النموذجية وشبكة التقويم…
          </CardContent>
        </Card>
      ) : null}

      {result ? (
        <Card className="border-brand-300">
          <CardContent className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black text-ink-900">
                <GraduationCap className="me-1 inline size-5 text-brand-700" aria-hidden />
                {result.studentName}
              </h2>
              <div className="flex items-center gap-2">
                <Badge tone="amber">{result.assessmentTitle.slice(0, 35)}</Badge>
                <span className="rounded-xl bg-brand-700 px-4 py-1.5 text-lg font-black text-white">
                  {(result.result.totalScore as number) ?? 0} / {result.maxPoints}
                </span>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {CRITERIA.map((c) => {
                const score = (result.result[c.key] as number) ?? 0;
                const max = result.maxPoints / 4;
                const note = result.result[`${c.key.replace("Score", "")}Note` as keyof typeof result.result] as string;
                return (
                  <div key={c.key} className="rounded-xl border border-sand-300 bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-black text-ink-800">{c.label}</p>
                      <span className="rounded-lg bg-sand-100 px-2 py-0.5 text-sm font-black text-ink-800">
                        {score} / {Math.round(max * 2) / 2}
                      </span>
                    </div>
                    {note ? <p className="mt-1 text-[11px] leading-relaxed text-ink-600">{note}</p> : null}
                  </div>
                );
              })}
            </div>

            {typeof result.result.feedback === "string" && result.result.feedback ? (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm leading-relaxed text-ink-800">
                <b className="text-emerald-900">💬 ملاحظة للتلميذ:</b> {result.result.feedback}
              </div>
            ) : null}

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-teal-50 border border-teal-200 p-3">
                <p className="text-xs font-bold text-teal-900">✓ نقاط القوة</p>
                <ul className="mt-1 space-y-0.5 text-[11.5px] text-ink-700">
                  {(result.result.strengths ?? []).map((s, i) => <li key={i}>• {String(s)}</li>)}
                </ul>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                <p className="text-xs font-bold text-amber-900">↑ للتحسين</p>
                <ul className="mt-1 space-y-0.5 text-[11.5px] text-ink-700">
                  {(result.result.improvements ?? []).map((s, i) => <li key={i}>• {String(s)}</li>)}
                </ul>
              </div>
            </div>

            {/* P4.4: العلامات الجزئية لكل وضعية — أين تعثر التلميذ تحديدًا */}
            {(result.result.questionScores ?? []).length > 0 && (
              <div className="mt-3 rounded-xl border border-brand-200 bg-white p-3">
                <p className="text-xs font-black text-brand-900">
                  علاماته في كل وضعية (تشخيصي)
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(result.result.questionScores as { index: number; score: number; max: number }[]).map((q) => {
                    const r = q.max ? q.score / q.max : 0;
                    return (
                      <span
                        key={q.index}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                          r < 0.5
                            ? "border-red-200 bg-red-50 text-red-700"
                            : r < 0.7
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        الوضعية {q.index}: {q.score}/{q.max}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {result.result.teacherPrivateNote ? (
              <div className="mt-3 rounded-xl border border-dashed border-gray-400 bg-gray-50 p-3 text-xs leading-relaxed text-gray-700">
                <b>🔒 خاص بك (لا يُعرض للتلميذ):</b> {result.result.teacherPrivateNote}
              </div>
            ) : null}

            {/* تسجيل النقطة في دفتر التنقيط */}
            <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50 p-3">
              <p className="text-xs font-black text-brand-900">📊 سجّل النقطة في دفتر التنقيط</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {gradebooks.length > 0 ? (
                  <>
                    <Select
                      value={gbId}
                      onChange={(e) => setGbId(e.target.value)}
                      className="!w-44"
                      title="القسم"
                    >
                      {gradebooks.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.className || "قسم"} — {g.semester === 1 ? "ف1" : g.semester === 2 ? "ف2" : "ف3"}
                        </option>
                      ))}
                    </Select>
                    <Select
                      value={effectiveMarkKind}
                      onChange={(e) => setMarkKindOverride(e.target.value as MarkKind)}
                      className="!w-40"
                      title="نوع النقطة"
                    >
                      <option value="devoir">نقطة فرض /20</option>
                      <option value="assessment">الاختبار الفصلي /20</option>
                      <option value="homework">الواجبات /5</option>
                    </Select>
                    <Button
                      size="sm"
                      onClick={() => void recordToGradebook()}
                      loading={savingMark}
                      disabled={savingMark}
                    >
                      تسجيل (
                      {toScale(
                        (result.result.totalScore as number) ?? 0,
                        result.maxPoints || 20,
                        markTargetMax,
                      )}
                      /{markTargetMax})
                    </Button>
                  </>
                ) : (
                  <p className="text-[11px] leading-relaxed text-ink-600">
                    لا أقسام بعد —{" "}
                    <a
                      href="/gradebook"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-black text-brand-700 underline"
                    >
                      أنشئ دفتر قسمك
                    </a>{" "}
                    ثم سجّل نقاط التصحيح بنقرة واحدة.
                  </p>
                )}
              </div>
            </div>

            <p className="mt-3 text-center text-[11px] text-ink-500">
              هذا اقتراح — اضبط العلامات بما تراه، فأنت صاحب الحكم النهائي
            </p>
          </CardContent>
        </Card>
      ) : null}

      {/* ═══ لوحة القسم — ذاكرة القسم (المحطة 4) ═══ */}
      <div id="class-dashboard" className="scroll-mt-24" />
      {classStats ? (
        <Card className="border-violet-300">
          <CardContent className="p-5">
            <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
              <Users className="size-5 text-violet-700" aria-hidden />
              لوحة القسم — ذاكرة التصحيحات
            </h2>
            <p className="mb-4 text-xs text-ink-500">
              {classStats.count} تصحيحًا محفوظًا في هذا الدرس — تُبنى منها المعالجة تلقائيًا
            </p>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-300 bg-violet-50 p-3.5">
              <div className="min-w-0">
                <p className="text-sm font-black text-violet-900">
                  <ClipboardCheck className="me-1 inline size-4" aria-hidden />
                  دفعة واحدة إلى دفتر التنقيط
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-violet-800">
                  {"سجّل كل تصحيحات «"}
                  {(selectedAssessment?.title ?? "التقويم المحدد").slice(0, 40)}
                  {"» في عمود واحد — "}
                  {corrections.filter((c) => c.assessmentId === assessmentId).length} نتيجة محفوظة
                  (آخر تصحيح لكل تلميذ هو المعتمد).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {gradebooks.length > 1 && (
                  <Select
                    value={gbId}
                    onChange={(e) => setGbId(e.target.value)}
                    className="!w-40"
                    title="القسم"
                  >
                    {gradebooks.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.className || "قسم"} — {g.semester === 1 ? "ف1" : g.semester === 2 ? "ف2" : "ف3"}
                      </option>
                    ))}
                  </Select>
                )}
                <Button
                  size="sm"
                  className="bg-violet-700 hover:bg-violet-800"
                  loading={bulkSaving}
                  disabled={bulkSaving}
                  onClick={() => void bulkToGradebook()}
                >
                  📊 سجّل الكل في الدفتر
                </Button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5">
              <div className="min-w-0">
                <p className="text-sm font-black text-rose-900">
                  <HeartPulse className="me-1 inline size-4" aria-hidden />
                  من التشخيص إلى العلاج
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-rose-800">
                  يقرأ المحرك تصحيحاتك المحفوظة فيولّد مذكرة معالجة رسمية تستهدف أضعف معيار
                  ({classStats.weakest?.label.split(" ")[0]}) وتمارين مكافئة للتقييم المصحَّح.
                </p>
              </div>
              <Button
                size="sm"
                className="bg-rose-700 hover:bg-rose-800"
                loading={remediating}
                disabled={remediating}
                onClick={() => void generateRemediation()}
              >
                {remediating ? "يقرأ التشخيص ويولّد العلاج…" : "🩺 مذكرة المعالجة"}
              </Button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-violet-50 border border-violet-200 p-3 text-center">
                <p className="text-2xl font-black text-violet-800">{classStats.count}</p>
                <p className="text-[10px] font-bold text-violet-600">أوراق مصححة</p>
              </div>
              <div className="rounded-xl bg-brand-50 border border-brand-200 p-3 text-center">
                <p className="text-2xl font-black text-brand-800">
                  {classStats.totalAvg}/{Math.round(classStats.maxAvg)}
                </p>
                <p className="text-[10px] font-bold text-brand-600">متوسط القسم</p>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-center">
                <p className="text-2xl font-black text-amber-800">{classStats.weakest?.label.split(" ")[0]}</p>
                <p className="text-[10px] font-bold text-amber-600">أضعف معيار</p>
              </div>
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-center">
                <p className="text-2xl font-black text-red-700">{classStats.weakStudents.length}</p>
                <p className="text-[10px] font-bold text-red-500">يحتاجون دعمًا</p>
              </div>
            </div>

            <div className="space-y-2">
              {classStats.criteriaAvgs.map((c) => {
                const ratio = c.max ? c.avg / c.max : 0;
                return (
                  <div key={c.key} className="flex items-center gap-3">
                    <p className="w-44 shrink-0 text-xs font-bold text-ink-700">{c.label}</p>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-sand-100">
                      <div
                        className={`h-full rounded-full ${ratio < 0.5 ? "bg-red-400" : ratio < 0.7 ? "bg-amber-400" : "bg-teal-600"}`}
                        style={{ width: `${Math.max(5, ratio * 100)}%` }}
                      />
                    </div>
                    <span className="w-14 text-left text-xs font-black text-ink-700">
                      {c.avg}/{Math.round(c.max * 2) / 2}
                    </span>
                  </div>
                );
              })}
            </div>

            {classStats.weakStudents.length > 0 ? (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5">
                <p className="flex items-center gap-1.5 text-sm font-black text-amber-900">
                  <TrendingDown className="size-4" aria-hidden />
                  يحتاجون دعمًا (أقل من نصف العلامة):
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {classStats.weakStudents.map((n, i) => (
                    <span key={i} className="rounded-lg bg-white border border-amber-300 px-2.5 py-1 text-xs font-bold text-ink-800">
                      {n}
                    </span>
                  ))}
                </div>
                <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-ink-700">
                  <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden />
                  اقتراح المعالجة: أضعف معيار هو «{classStats.weakest?.label}» — ولّد «نسخة الدعم 🧡»
                  للتقويم من صفحة الدرس: منذ P4.4 تُوجَّه نسخة الدعم تلقائيًا بهذا التشخيص الفعلي
                  (أسماء المتعثرين وأضعف معيار) لا بتبسيط عام.
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* سجل التصحيحات */}
      {corrections.length > 0 ? (
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-black text-ink-900">
              <Gauge className="size-5 text-brand-700" aria-hidden />
              سجل التصحيحات ({corrections.length})
            </h2>
            <div className="space-y-2">
              {corrections
                .slice()
                .reverse()
                .map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sand-200 bg-white p-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-lg bg-sand-100 px-2.5 py-1 text-sm font-black text-ink-800">
                        {c.studentName}
                      </span>
                      <span className="text-xs text-ink-500">{c.assessmentTitle.slice(0, 30)}</span>
                      {c.variant === "support" ? <Badge tone="amber">دعم</Badge> : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-brand-800">
                        {(c.result.totalScore as number) ?? 0}/{c.maxPoints}
                      </span>
                      <span className="text-[10px] text-ink-400">
                        {new Date(c.createdAt).toLocaleDateString("ar-DZ")}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setStudentName(c.studentName);
                          setAssessmentId(c.assessmentId);
                          setResult(c);
                        }}
                        className="rounded-lg bg-sand-100 px-2 py-1 text-[11px] font-bold text-ink-700 hover:bg-sand-200"
                        aria-label="فتح"
                      >
                        <Sparkles className="inline size-3" aria-hidden /> فتح
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
