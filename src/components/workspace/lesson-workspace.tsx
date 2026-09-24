"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronLeft,
  Clapperboard,
  ClipboardList,
  FileText,
  GraduationCap,
  HeartPulse,
  Info,
  Loader2,
  Presentation,
  Sparkles,
  TrendingDown,
  Users,
} from "lucide-react";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChainActions } from "@/components/chain/chain-actions";
import { CHAIN_ACTIONS } from "@/schemas/chain";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";
import type { TeacherContext } from "@/services/teacher-context";
import type {
  ClassDiagnosis,
  StudentDiagnosis,
  ImpactEntry,
  ImprovementComparison,
  QuestionStat,
} from "@/services/class-diagnosis";


/* ============================================================
 * مساحة الدرس البيداغوجية — Lesson-Centric Workspace
 * الدرس هو الارتكاز: كل المخرجات والإجراءات تنطلق منه.
 * البيانات مبنية خادميًا من نفس مصدر العقد — لا نسخ موازية.
 * ============================================================ */

export interface WorkspaceOutput {
  id: string;
  type: string;
  kind: string | null;
  title: string;
  updatedAt: string;
  lifecycle: {
    validationState: string;
    approved: boolean;
    needsReview: boolean;
    exportedAt?: string;
    documentStatus: string;
    issues: string[];
  };
  provenance: {
    sourceTitle?: string;
    matchingStatus?: string;
    confidence?: number;
  } | null;
  chain:
    | {
        sourceType?: string;
        target?: string;
        sourceAssessmentId?: string;
        weakestCriterion?: string;
      }
    | null;
  reassessmentFocus?: { passed?: unknown } | null;
}

export interface WorkspaceLesson {
  id: string;
  title: string;
  meta: {
    level?: string;
    subject?: string;
    unit?: string;
    sequence?: string;
    domain?: string;
    durationMin?: number;
    title?: string;
  } | null;
  objectives: { cognitive: { text: string }[]; skill: { text: string }[]; affective: { text: string }[] } | null;
  strategy: string | null;
  status: string;
  updatedAt: string;
}

/* تسميات أنواع المخرجات — من schemas/common الموجودة */
const KIND_LABELS: Record<string, string> = {
  formative: "تقويم تكويني",
  exam: "فرض كتابي",
  remediation: "معالجة",
  learning_situation: "وضعية تعليمية",
  support: "نسخة دعم",
  enrichment: "نسخة إثراء",
};

const PROVENANCE_LABELS: Record<string, { text: string; tone: "ok" | "warn" | "err" }> = {
  confirmed: { text: "📚 مستند إلى مرجع مؤكد", tone: "ok" },
  probable_needs_review: { text: "⚠ يحتاج إلى مراجعة المصدر", tone: "warn" },
  unmatched: { text: "⚠ غير مستند إلى مرجع رسمي مؤكد", tone: "err" },
};

const LIFECYCLE_LABELS: Record<string, { text: string; cls: string }> = {
  draft: { text: "مسودة", cls: "border-sand-300 bg-sand-50 text-ink-600" },
  generated: { text: "مولَّدة", cls: "border-sky-200 bg-sky-50 text-sky-700" },
  validated: { text: "✓ تم التحقق منه", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  needs_review: { text: "⚠ يحتاج مراجعة", cls: "border-amber-200 bg-amber-50 text-amber-800" },
};

function formatDate(iso: string | undefined): string {
  if (!iso) return "غير محدد";
  try {
    return new Date(iso).toLocaleDateString("ar-DZ", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "غير محدد";
  }
}

export function LessonWorkspaceView({
  lesson,
  teacherContext,
  contextError,
  outputs,
  diagnosis,
  impact,
  questionStats,
  linkedExams,
}: {
  lesson: WorkspaceLesson;
  teacherContext: TeacherContext | null;
  contextError: string;
  outputs: WorkspaceOutput[];
  diagnosis?: ClassDiagnosis | null;
  impact?: ImpactEntry[];
  questionStats?: Record<string, QuestionStat[]>;
  linkedExams?: { id: string; title: string; lessonId: string | null; updatedAt: string }[];
}) {
  const router = useRouter();
  const { push } = useToast();
  const [generatingType, setGeneratingType] = React.useState<string | null>(null);
  const meta = lesson.meta ?? {};
  const level = meta.level ?? "غير محدد";
  const subject = meta.subject ?? "غير محدد";
  const unit = meta.unit ?? "غير محدد";
  const sequence = meta.sequence ?? meta.title ?? lesson.title;
  const competency = teacherContext?.competency || meta.domain || "غير محدد";
  const durationMin = meta.durationMin ? `${meta.durationMin} دقيقة` : "غير محدد";

  /* تصنيف المخرجات حسب النوع */
  const outputsByType = new Map<string, WorkspaceOutput[]>();
  for (const o of outputs) {
    const key: string = o.type;
    const list: WorkspaceOutput[] = outputsByType.get(key) ?? [];
    list.push(o);
    outputsByType.set(key, list);
  }

  /* أنواع المخرجات المتوقعة (من المولدات الموجودة فقط) */
  const expectedTypes: { type: string; label: string; action: string }[] = [
    { type: "lesson_plan", label: "تخطيط الدرس", action: "إنشاء تخطيط الدرس" },
    { type: "active_card", label: "استراتيجية تعلم نشط", action: "إنشاء استراتيجية" },
    { type: "activities", label: "نشاط / وضعية تعليمية", action: "إنشاء نشاط" },
    { type: "assessment", label: "تقويم", action: "إنشاء تقويم" },
    { type: "mind_map", label: "خريطة ذهنية", action: "إنشاء خريطة ذهنية" },
  ];

  /* P4.2: توليد فوري من مساحة العمل — نفس مسار /api/generate/[type] القائم
   * (نفس عقد التوليد الموحد: سياق + مواصفة + تحقق + نسب) — لا مسار موازٍ. */
  const QUICK_GENERABLE: Record<string, { kind?: string; label: string }[]> = {
    active_card: [{ label: "إنشاء فورًا" }],
    activities: [{ label: "إنشاء فورًا" }],
    mind_map: [{ label: "إنشاء فورًا" }],
    assessment: [
      { kind: "formative", label: "تكويني فورًا" },
      { kind: "exam", label: "فرض فورًا" },
    ],
  };

  async function generateNow(type: string, kind?: string) {
    const busyKey = kind ? `${type}:${kind}` : type;
    if (generatingType) return;
    setGeneratingType(busyKey);
    try {
      await api<{ resourceId: string }>(`/api/generate/${type}`, {
        method: "POST",
        body: JSON.stringify({ lessonId: lesson.id, options: kind ? { kind } : {} }),
      });
      push({ tone: "success", title: "تم التوليد ✓", description: "الوثيقة مرتبطة بهذا الدرس" });
      router.refresh();
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر التوليد",
        description: e instanceof Error ? e.message : "أعد المحاولة بعد قليل",
      });
    } finally {
      setGeneratingType(null);
    }
  }

  const ctx = teacherContext;
  const provTone =
    ctx?.provenance?.matchingStatus === "confirmed"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : ctx?.provenance?.matchingStatus === "probable_needs_review"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-red-200 bg-red-50 text-red-800";

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-ink-400" aria-label="مسار التنقل">
        <Link href="/dashboard" className="hover:text-brand-700">الرئيسية</Link>
        <ChevronLeft className="size-3" aria-hidden />
        <Link href="/lessons" className="hover:text-brand-700">دروسي</Link>
        <ChevronLeft className="size-3" aria-hidden />
        <span className="font-bold text-ink-700">مساحة الدرس</span>
      </nav>

      {/* ═══ أ. بطاقة تعريف الدرس ═══ */}
      <Card>
        <CardContent className="p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-black text-ink-900 md:text-2xl">{lesson.title}</h1>
                <Badge tone={lesson.status === "complete" ? "default" : "sand"}>
                  {lesson.status === "complete" ? "مكتمل" : "مسودة"}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-ink-500">
                {subject} · {level} · {unit}
              </p>
            </div>
            <Link href={`/lessons/${lesson.id}`}>
              <Button variant="outline" size="sm">
                <FileText className="size-3.5" aria-hidden />
                فتح صفحة الدرس التفصيلية
              </Button>
            </Link>
            <Link href={`/slides/${lesson.id}`} target="_blank">
              <Button variant="outline" size="sm">
                <Presentation className="size-3.5" aria-hidden />
                عرض تقديمي
              </Button>
            </Link>
            <Link href={`/studio/${lesson.id}`}>
              <Button variant="outline" size="sm">
                <Clapperboard className="size-3.5" aria-hidden />
                استوديو الفيديو
              </Button>
            </Link>
          </div>

          {/* الشبكة التعريفية */}
          <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <InfoField label="المستوى" value={level} />
            <InfoField label="المادة" value={subject} />
            <InfoField label="المقطع / الوحدة" value={unit} />
            <InfoField label="الوضعية" value={sequence} />
            <InfoField label="الكفاءة المستهدفة" value={competency} multiline />
            <InfoField label="المدة" value={durationMin} />
            <InfoField label="الاستراتيجية" value={lesson.strategy ? "محددة" : "غير محدد"} />
            <InfoField label="آخر تحديث" value={formatDate(lesson.updatedAt)} />
          </div>

          {/* Provenance */}
          <div className={`mt-3 rounded-xl border px-3 py-2 text-xs ${provTone}`}>
            {ctx?.provenance?.matchingStatus === "confirmed" && (
              <span className="font-bold">
                📚 مستند إلى مرجع مؤكد: {ctx.provenance?.sourceTitle || "مصدر رسمي"}
                {ctx.provenance?.confidence ? ` (ثقة ${Math.round(ctx.provenance.confidence * 100)}%)` : ""}
              </span>
            )}
            {ctx?.provenance?.matchingStatus === "probable_needs_review" && (
              <span className="font-bold">
                ⚠ يحتاج إلى مراجعة المصدر — المرجع المحتمل: {ctx.provenance?.sourceTitle || "غير محدد"}
              </span>
            )}
            {(!ctx || ctx.provenance?.matchingStatus === "unmatched") && (
              <span className="font-bold">
                ⚠ غير مستند إلى مرجع رسمي مؤكد — راجع المحتوى قبل الاستعمال الصفي
              </span>
            )}
            {contextError && (
              <span className="block font-bold text-red-700">⚠ تعذر بناء السياق: {contextError}</span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ═══ مسار الدرس — القلب (Context → Export) ═══ */}
      <Card className="border-sand-200 bg-white">
        <CardContent className="p-4">
          <p className="text-xs font-bold tracking-wide text-ink-500">مسار الدرس — من السياق إلى الصف</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className={`rounded-full border px-2.5 py-1 ${teacherContext ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sand-200 bg-sand-50 text-ink-500"}`}>◈ السياق{teacherContext ? " ✓" : ""}</span>
            <span className="text-ink-300">→</span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-800">📄 المذكرة ✓</span>
            <span className="text-ink-300">→</span>
            <span className={`rounded-full border px-2.5 py-1 ${(outputsByType.get("active_card")?.length ?? 0) > 0 ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sand-200 bg-sand-50 text-ink-500"}`}>🎯 الاستراتيجية{(outputsByType.get("active_card")?.length ?? 0) > 0 ? " ✓" : ""}</span>
            <span className="text-ink-300">→</span>
            <span className={`rounded-full border px-2.5 py-1 ${(outputsByType.get("assessment")?.length ?? 0) > 0 ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sand-200 bg-sand-50 text-ink-500"}`}>📝 التقويم{(outputsByType.get("assessment")?.length ?? 0) > 0 ? " ✓" : ""}</span>
            <span className="text-ink-300">→</span>
            <span className={`rounded-full border px-2.5 py-1 ${outputs.some(o => Boolean(o.chain?.sourceAssessmentId)) ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sand-200 bg-sand-50 text-ink-500"}`}>✓ التصحيح{outputs.some(o => Boolean(o.chain?.sourceAssessmentId)) ? " ✓" : ""}</span>
            <span className="text-ink-300">→</span>
            <span className={`rounded-full border px-2.5 py-1 ${outputs.some(o => o.type === "activities" && String(o.title).includes("معالجة")) ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sand-200 bg-sand-50 text-ink-500"}`}>💡 المعالجة</span>
            <span className="text-ink-300">→</span>
            <span className={`rounded-full border px-2.5 py-1 ${outputs.some(o => o.lifecycle.approved) ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sand-200 bg-sand-50 text-ink-500"}`}>✔ الاعتماد</span>
            <span className="text-ink-300">→</span>
            <span className={`rounded-full border px-2.5 py-1 ${outputs.some(o => Boolean(o.lifecycle.exportedAt)) ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sand-200 bg-sand-50 text-ink-500"}`}>⬇ التصدير</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-600">
            هذا الدرس <b>→ مذكرته</b> <b>→ استراتيجيته</b> <b>→ تقويمه</b> <b>→ تصحيحه</b> <b>→ معالجته</b> <b>→ اعتماده</b> <b>→ تصديره</b> — كلها مرتبطة، لا تبحث عن التقويم في مكان آخر.
          </p>
        </CardContent>
      </Card>

      {/* ═══ ب. TeacherContext ═══ */}
      <Card>
        <CardContent className="p-5">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <GraduationCap className="size-5 text-brand-700" aria-hidden />
            السياق التربوي
          </h2>
          {ctx ? (
            <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <InfoField label="المستوى" value={ctx.level} />
              <InfoField label="المادة" value={ctx.subject} />
              <InfoField label="المقطع" value={ctx.segment || "غير محدد"} />
              <InfoField label="الدرس" value={ctx.lessonTitle || "غير محدد"} />
              <InfoField label="الكفاءة الختامية" value={ctx.competency || "غير محدد"} multiline />
              <InfoField label="الكفاءة الشاملة" value={ctx.comprehensiveCompetency || "غير محدد"} multiline />
              <InfoField label="درس رسمي في البرنامج" value={ctx.isOfficialLesson ? "نعم" : "لا"} />
              <InfoField label="مذكرة مرجعية" value={ctx.memoAvailable ? `متاحة: ${ctx.memoSource}` : "غير متاحة"} />
              <InfoField
                label="المفاهيم الأساسية"
                value={ctx.keyConcepts.length > 0 ? ctx.keyConcepts.slice(0, 5).join("، ") : "غير محدد"}
                multiline
              />
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle className="mb-1 size-4" aria-hidden />
              {contextError
                ? `تعذر بناء السياق التربوي: ${contextError}`
                : "السياق التربوي غير متاح لهذا الدرس — تحقق من المستوى والمادة."}
            </div>
          )}
          {ctx && ctx.keyConcepts.length === 0 && (
            <p className="mt-2 text-xs text-ink-400">
              ملاحظة: لم تُستخرج مفاهيم أساسية من المذكرات المرجعية لهذا الدرس.
            </p>
          )}
        </CardContent>
      </Card>

      {/* ═══ ج. قائمة المخرجات المرتبطة ═══ */}
      <Card>
        <CardContent className="p-5">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <ClipboardList className="size-5 text-brand-700" aria-hidden />
            المخرجات التعليمية المرتبطة بالدرس
          </h2>

          {outputs.length === 0 && (
            <div className="mt-3 rounded-xl border border-dashed border-sand-300 bg-white px-6 py-8 text-center">
              <p className="text-sm font-bold text-ink-700">لا مخرجات مرتبطة بهذا الدرس بعد</p>
              <p className="mt-1 text-xs text-ink-400">أنشئ أول مخرج تعليمي من الأزرار أدناه</p>
            </div>
          )}

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead>
                <tr className="border-b border-sand-200 text-right text-xs text-ink-400">
                  <th className="pb-2 pr-3 font-bold">المخرج</th>
                  <th className="pb-2 font-bold">الحالة</th>
                  <th className="pb-2 font-bold">المصدر</th>
                  <th className="pb-2 font-bold">آخر تحديث</th>
                  <th className="pb-2 font-bold">الإجراء</th>
                </tr>
              </thead>
              <tbody>
                {expectedTypes.map(({ type, label }) => {
                  const items = outputsByType.get(type) ?? [];
                  if (items.length === 0) {
                    const quick = QUICK_GENERABLE[type];
                    return (
                      <tr key={type} className="border-b border-sand-100 text-ink-400">
                        <td className="py-2.5 pr-3 font-semibold">{label}</td>
                        <td className="py-2.5"><span className="text-xs">غير منشأ</span></td>
                        <td className="py-2.5 text-xs">—</td>
                        <td className="py-2.5 text-xs">—</td>
                        <td className="py-2.5">
                          {quick ? (
                            <span className="inline-flex flex-wrap items-center gap-1.5">
                              {quick.map((q) => {
                                const busyKey = q.kind ? `${type}:${q.kind}` : type;
                                return (
                                  <button
                                    key={busyKey}
                                    type="button"
                                    onClick={() => void generateNow(type, q.kind)}
                                    disabled={generatingType !== null}
                                    className="inline-flex items-center gap-1 rounded-lg border border-brand-300 bg-brand-50 px-2 py-1 text-[11px] font-bold text-brand-800 transition-colors hover:bg-brand-100 disabled:opacity-50"
                                  >
                                    {generatingType === busyKey ? (
                                      <Loader2 className="size-3 animate-spin" aria-hidden />
                                    ) : (
                                      <Sparkles className="size-3" aria-hidden />
                                    )}
                                    {q.label}
                                  </button>
                                );
                              })}
                            </span>
                          ) : (
                            <span className="text-xs">استخدم أزرار الإنشاء أدناه</span>
                          )}
                        </td>
                      </tr>
                    );
                  }
                  return items.map((item: WorkspaceOutput) => {
                    const lc = LIFECYCLE_LABELS[item.lifecycle.validationState] ?? LIFECYCLE_LABELS.draft!;
                    const prov = item.provenance?.matchingStatus
                      ? PROVENANCE_LABELS[item.provenance.matchingStatus]
                      : null;
                    return (
                      <tr key={item.id} className="border-b border-sand-100">
                        <td className="py-2.5 pr-3">
                          <span className="font-semibold text-ink-800">
                            {label}
                            {item.kind && KIND_LABELS[item.kind] ? ` (${KIND_LABELS[item.kind]})` : ""}
                          </span>
                          {item.chain?.target === "reassessment" && (
                            <span
                              className={`mr-1.5 inline-flex items-center rounded-lg border px-1.5 py-0.5 text-[10px] font-bold ${
                                item.reassessmentFocus?.passed === false
                                  ? "border-amber-300 bg-amber-50 text-amber-800"
                                  : "border-violet-300 bg-violet-50 text-violet-800"
                              }`}
                              title={`مرتبط بمذكرة المعالجة — الأضعف وقت الإنشاء: ${item.chain.weakestCriterion ?? "غير محدد"}`}
                            >
                              {item.reassessmentFocus?.passed === false
                                ? "⚠ تقويم تحقق — لا يستهدف الأضعف (راجعه)"
                                : "✓ تقويم تحقق من المعالجة"}
                            </span>
                          )}
                          {item.chain?.sourceType && (
                            <span className="mr-1.5 text-[10px] text-ink-400">↗ من {item.chain.sourceType}</span>
                          )}
                        </td>
                        <td className="py-2.5">
                          <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${lc.cls}`}>
                            {item.lifecycle.approved ? "✓ معتمد من الأستاذ" : lc.text}
                          </span>
                          {item.lifecycle.exportedAt && (
                            <span className="mr-1 text-[10px] text-ink-400">⬇ صُدِّر</span>
                          )}
                        </td>
                        <td className="py-2.5 text-xs">
                          {prov ? (
                            <span className={prov.tone === "ok" ? "text-emerald-700" : prov.tone === "warn" ? "text-amber-700" : "text-red-700"}>
                              {prov.text}
                            </span>
                          ) : (
                            <span className="text-ink-400">غير محدد</span>
                          )}
                        </td>
                        <td className="py-2.5 text-xs text-ink-500">{formatDate(item.updatedAt)}</td>
                        <td className="py-2.5">
                          <Link href={`/lessons/${lesson.id}?tab=${type === "assessment" ? (item.kind ?? "formative") : type}&rid=${item.id}`}>
                            <Button variant="outline" size="sm">فتح</Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ═══ ج-مكرر (P4.2). النتائج والتشخيص ═══ */}
      {diagnosis && (
        <Card className="border-violet-300">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
                  <Users className="size-5 text-violet-700" aria-hidden />
                  نتائج القسم وتشخيصه
                </h2>
                <p className="mt-1 text-xs text-ink-500">
                  {diagnosis.count} أوراق مصححة لـ{diagnosis.studentsCount} تلميذًا في هذا الدرس —
                  آخر تصحيح لكل تلميذ هو المعتمد، ومنه تُبنى المعالجة تلقائيًا.
                </p>
              </div>
              <Link href={`/correct/${lesson.id}?view=dashboard`}>
                <Button variant="outline" size="sm">
                  <ClipboardList className="size-3.5" aria-hidden />
                  لوحة التصحيح الكاملة
                </Button>
              </Link>
            </div>

            {/* بطاقات المؤشرات */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-center">
                <p className="text-2xl font-black text-violet-800">{diagnosis.count}</p>
                <p className="text-[10px] font-bold text-violet-600">أوراق مصححة</p>
              </div>
              <div className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-center">
                <p className="text-2xl font-black text-brand-800">
                  {diagnosis.totalAvg}/{Math.round(diagnosis.maxAvg)}
                </p>
                <p className="text-[10px] font-bold text-brand-600">متوسط القسم</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center">
                <p className="text-2xl font-black text-amber-800">
                  {diagnosis.weakest?.label.split(" ")[0] ?? "—"}
                </p>
                <p className="text-[10px] font-bold text-amber-600">أضعف معيار</p>
              </div>
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-center">
                <p className="text-2xl font-black text-red-700">{diagnosis.weakStudents.length}</p>
                <p className="text-[10px] font-bold text-red-500">يحتاجون دعمًا</p>
              </div>
            </div>

            {/* أشرطة المعايير الأربعة */}
            <div className="mt-4 space-y-2">
              {diagnosis.criteriaAvgs.map((c) => {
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

            {/* حسب التقويم */}
            {diagnosis.byAssessment.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <p className="mb-2 text-xs font-bold text-ink-500">النتائج حسب التقويم:</p>
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="border-b border-sand-200 text-right text-xs text-ink-400">
                      <th className="pb-1.5 pr-2 font-bold">التقويم</th>
                      <th className="pb-1.5 font-bold">أوراق</th>
                      <th className="pb-1.5 font-bold">المتوسط</th>
                      <th className="pb-1.5 font-bold">يحتاجون دعمًا</th>
                      <th className="pb-1.5 font-bold">أضعف وضعية</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diagnosis.byAssessment.map((a) => (
                      <tr key={a.assessmentId} className="border-b border-sand-100">
                        <td className="py-2 pr-2 text-xs font-semibold text-ink-800">
                          {a.assessmentTitle}
                        </td>
                        <td className="py-2 text-xs">{a.count}</td>
                        <td className="py-2 text-xs font-bold text-ink-800">
                          {a.avg}/{Math.round(a.maxAvg)}
                        </td>
                        <td className="py-2 text-xs">
                          {a.weakCount > 0 ? (
                            <span className="font-black text-red-600">{a.weakCount}</span>
                          ) : (
                            <span className="text-emerald-600">0 ✓</span>
                          )}
                        </td>
                        <td className="py-2 text-xs">
                          {weakestQuestion(questionStats?.[a.assessmentId])}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* التلاميذ المحتاجون للدعم */}
            {diagnosis.weakStudents.length > 0 && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5">
                <p className="flex items-center gap-1.5 text-sm font-black text-amber-900">
                  <TrendingDown className="size-4" aria-hidden />
                  يحتاجون دعمًا (أقل من نصف العلامة في آخر تصحيح):
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {diagnosis.weakStudents.map((n) => (
                    <span
                      key={n}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-bold text-ink-800"
                    >
                      {n}
                    </span>
                  ))}
                </div>
                <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-ink-700">
                  <HeartPulse className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden />
                  من هنا مباشرة: صحّح بقية الأوراق من «لوحة التصحيح الكاملة» ثم ولّد مذكرة المعالجة —
                  المحرك يستهدف أضعف معيار ({diagnosis.weakest?.label ?? "—"}).
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ═══ ج-2 (P4.2). نتائج التلاميذ الفردية ═══ */}
      {diagnosis && diagnosis.byStudent.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
              <GraduationCap className="size-5 text-brand-700" aria-hidden />
              نتائج التلاميذ ({diagnosis.byStudent.length})
            </h2>
            <p className="mt-1 text-xs text-ink-400">
              اضغط على اسم التلميذ لرؤية علاماته في كل تقويم ومعاييره الأربعة — الأكثر حاجة للدعم
              يظهر أولًا.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-sand-200 text-right text-xs text-ink-400">
                    <th className="pb-2 pr-3 font-bold">التلميذ</th>
                    <th className="pb-2 font-bold">آخر علامة</th>
                    <th className="pb-2 font-bold">النسبة</th>
                    <th className="pb-2 font-bold">الأوراق</th>
                    <th className="pb-2 font-bold">آخر تصحيح</th>
                  </tr>
                </thead>
                <tbody>
                  {diagnosis.byStudent.map((s) => (
                    <StudentRow key={s.name} student={s} />
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══ ج-2-ب (P4.5). التقويمات التحصيلية المرتبطة ═══ */}
      {linkedExams && linkedExams.length > 0 && (
        <Card className="border-violet-200">
          <CardContent className="p-5">
            <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
              <ClipboardList className="size-5 text-violet-700" aria-hidden />
              التقويمات التحصيلية المرتبطة ({linkedExams.length})
            </h2>
            <p className="mt-1 text-xs text-ink-500">
              اختبارات الفصل التي تغطي هذا الدرس ضمن وضعياتها — تُبنى من وضعيات مقطعك وتظهر هنا.
            </p>
            <div className="mt-3 space-y-2">
              {linkedExams.map((exam) => (
                <div
                  key={exam.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50/60 p-3"
                >
                  <span className="text-sm font-bold text-ink-800">{exam.title}</span>
                  <Link
                    href={`/lessons/${exam.lessonId ?? lesson.id}?tab=exam&rid=${exam.id}`}
                  >
                    <Button variant="outline" size="sm">فتح الاختبار</Button>
                  </Link>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══ ج-3 (P4.3). لوحة أثر المعالجة ═══ */}
      {impact && impact.length > 0 && (
        <Card className="border-teal-300">
          <CardContent className="p-5">
            <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
              <HeartPulse className="size-5 text-teal-700" aria-hidden />
              أثر المعالجة ({impact.length})
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-500">
              لكل مذكرة معالجة: التشخيص الذي بُنيت عليه (لقطة وقت إنشائها — لا يتغير)، ومقارنة
              «قبل/بعد» تُحسب حتميًا من أوراق التقويمين الفعلية للتلاميذ المشتركين فقط.
            </p>

            <div className="mt-4 space-y-4">
              {impact.map((entry) => (
                <ImpactCard key={entry.remediationId} entry={entry} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══ د. الإجراءات المرتبطة بالسياق ═══ */}
      <Card>
        <CardContent className="p-5">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <Sparkles className="size-5 text-brand-700" aria-hidden />
            إنشاء مخرج جديد من هذا الدرس
          </h2>
          <p className="mt-1 text-xs text-ink-400">
            السياق (المستوى، المادة، الدرس، الكفاءة، المدة) يُمرَّر تلقائيًا من الدرس — لا حاجة لإعادة إدخاله.
          </p>

          <div className="mt-3">
            <ChainActions
              source={{
                type: "lesson_plan",
                id: outputs.find((o) => o.type === "lesson_plan")?.id ?? lesson.id,
                lessonId: lesson.id,
                title: lesson.title,
              }}
              actions={[
                ...(CHAIN_ACTIONS.lesson_plan ?? []),
                ...[
                  { target: "correction" as const, label: "فتح التصحيح" },
                  { target: "results_analysis" as const, label: "تحليل النتائج" },
                  { target: "remediation" as const, label: "فتح المعالجة" },
                ],
              ]}
            />
          </div>
        </CardContent>
      </Card>

      {/* ملاحظة الشفافية */}
      <Card>
        <CardContent className="flex items-start gap-3 p-4 text-xs text-ink-500">
          <Info className="size-4 shrink-0 text-brand-700" aria-hidden />
          <p>
            «تم التحقق منه» تعني اجتياز الاختبارات الآلية فقط — اعتماد الوثيقة قرار الأستاذ وحده.
            المخرجات غير المرتبطة بدرس محدد لا تظهر هنا.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function InfoField({ label, value, multiline = false }: { label: string; value: string; multiline?: boolean }) {
  const missing = value === "غير محدد" || value === "";
  return (
    <div className={`rounded-xl px-3 py-2 ${missing ? "bg-sand-50/50" : "bg-sand-50"}`}>
      <span className="block text-[11px] font-bold text-ink-400">{label}</span>
      <span className={`block font-semibold ${missing ? "text-ink-400 italic" : "text-ink-800"} ${multiline ? "line-clamp-3" : ""}`}>
        {missing ? "غير محدد" : value}
      </span>
    </div>
  );
}

/* بطاقة أثر معالجة واحدة — اللقطة + مقارنة قبل/بعد (P4.3) */
function ImpactCard({ entry }: { entry: ImpactEntry }) {
  const cmp: ImprovementComparison | null = entry.comparison;
  const verdictTone =
    cmp?.verdict === "improved"
      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
      : cmp?.verdict === "regressed"
        ? "border-red-300 bg-red-50 text-red-700"
        : "border-amber-200 bg-amber-50 text-amber-800";
  const verdictText =
    cmp?.verdict === "improved" ? "تحسن" : cmp?.verdict === "regressed" ? "تراجع" : "استقرار نسبي";
  const weakBefore = cmp?.before?.weakCount ?? entry.snapshot?.weakCount ?? null;
  const weakAfter = cmp?.after?.weakCount ?? null;

  return (
    <div className="rounded-2xl border border-teal-200 bg-white p-4">
      {/* رأس البطاقة: المذكرة + اللقطة */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-black text-ink-900">{entry.remediationTitle}</p>
          <p className="mt-0.5 text-[11px] text-ink-500">
            {entry.snapshot ? (
              <>
                بُنيت على «{entry.snapshot.assessmentTitle}» · الأضعف وقتها:{" "}
                <b>{entry.snapshot.weakest.label}</b> · {entry.snapshot.weakCount} يحتاجون دعمًا من{" "}
                {entry.snapshot.studentsCount} تلميذًا
              </>
            ) : (
              "مذكرة أقدم من P4.3 — لا لقطة تشخيص محفوظة وقت إنشائها"
            )}
          </p>
        </div>
        {cmp?.status === "ok" && cmp.verdict && (
          <span className={`shrink-0 rounded-xl border px-2.5 py-1 text-xs font-black ${verdictTone}`}>
            {verdictText} ({cmp.delta && cmp.delta.avg20 >= 0 ? "+" : ""}
            {cmp.delta?.avg20 ?? 0}/20)
          </span>
        )}
      </div>

      {/* المقارنة */}
      {cmp?.status === "ok" && cmp.before && cmp.after && cmp.delta ? (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-sand-50 p-2.5 text-center">
              <p className="text-lg font-black text-ink-800">{cmp.before.avg20}/20</p>
              <p className="text-[10px] font-bold text-ink-500">قبل — {cmp.before.assessmentTitle.slice(0, 22)}</p>
            </div>
            <div className="rounded-xl bg-teal-50 border border-teal-200 p-2.5 text-center">
              <p className="text-lg font-black text-teal-800">{cmp.after.avg20}/20</p>
              <p className="text-[10px] font-bold text-teal-600">بعد — {cmp.after.assessmentTitle.slice(0, 22)}</p>
            </div>
            <div className="rounded-xl border border-brand-200 bg-brand-50 p-2.5 text-center">
              <p className={`text-lg font-black ${cmp.delta.avg20 >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                {cmp.delta.avg20 >= 0 ? "+" : ""}
                {cmp.delta.avg20}
              </p>
              <p className="text-[10px] font-bold text-brand-600">الفرق على /20</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-center">
              <p className="text-lg font-black text-amber-800">
                {weakBefore ?? "—"} ← {weakAfter ?? "—"}
              </p>
              <p className="text-[10px] font-bold text-amber-600">المحتاجون للدعم</p>
            </div>
          </div>

          {/* أضعف معيار قبل/بعد */}
          <div className="mt-3 rounded-xl border border-sand-200 bg-sand-50/60 p-3 text-xs leading-relaxed">
            <p>
              <b>المعيار الأضعف قبل:</b> {cmp.before.weakest.label}
              {cmp.before.criteriaAvgs.find((c) => c.key === cmp.before!.weakest.key) &&
                ` (${cmp.before.criteriaAvgs.find((c) => c.key === cmp.before!.weakest.key)!.avg5}/5)`}
              {" — "}
              <b>بعد:</b> {cmp.after.weakest.label}
              {cmp.after.criteriaAvgs.find((c) => c.key === cmp.after!.weakest.key) &&
                ` (${cmp.after.criteriaAvgs.find((c) => c.key === cmp.after!.weakest.key)!.avg5}/5)`}
            </p>
            <p className="mt-1 text-ink-500">
              المقارنة على <b>{cmp.commonStudents}</b> تلميذًا مشتركًا (نفس الأسماء في التقويمين) —
              والتلاميذ غير المشتركين مستبعدون من الطرفين.
            </p>
          </div>

          {/* التفاصيل لكل تلميذ */}
          <details className="group mt-3">
            <summary className="cursor-pointer list-none text-xs font-bold text-brand-700 hover:text-brand-900">
              ▸ تفاصيل كل تلميذ مشترك ({cmp.perStudent.length})
            </summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[360px] text-xs">
                <thead>
                  <tr className="border-b border-sand-200 text-right text-ink-400">
                    <th className="pb-1.5 pr-2 font-bold">التلميذ</th>
                    <th className="pb-1.5 font-bold">قبل /20</th>
                    <th className="pb-1.5 font-bold">بعد /20</th>
                    <th className="pb-1.5 font-bold">الفرق</th>
                  </tr>
                </thead>
                <tbody>
                  {cmp.perStudent.map((s) => (
                    <tr key={s.name} className="border-b border-sand-100">
                      <td className="py-1.5 pr-2 font-semibold text-ink-800">{s.name}</td>
                      <td className="py-1.5">{s.before20}</td>
                      <td className="py-1.5 font-bold">{s.after20}</td>
                      <td
                        className={`py-1.5 font-black ${s.delta20 >= 0 ? "text-emerald-700" : "text-red-600"}`}
                      >
                        {s.delta20 >= 0 ? "+" : ""}
                        {s.delta20}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <p className="mt-3 text-[10px] leading-relaxed text-ink-400">
            ⚠ الحكم (تحسن/استقرار/تراجع) قاعدة تقنية معلنة: فرق ≥ +1 نقطة على /20 = تحسن، ≤ −1 =
            تراجع — ليست معيارًا بيداغوجيًا رسميًا.
          </p>
        </>
      ) : (
        <div className="mt-3 rounded-xl border border-dashed border-teal-300 bg-teal-50/40 p-3 text-xs leading-relaxed text-ink-600">
          {cmp === null && !entry.beforeAssessmentId && (
            <p>
              لا لقطة مصدر محفوظة لهذه المذكرة (أقدم من P4.3) — لا يمكن إجراء مقارنة موثوقة.
              أنشئ معالجة جديدة من لوحة التصحيح لتفعيل التتبع الكامل.
            </p>
          )}
          {entry.reassessments.length === 0 && (
            <p>
              لا تقويم تحقق مرتبطًا بعد: افتح مذكرة المعالجة من صفحة الدرس ← تبويب «المعالجة» ← زر
              «تقويم التحقق» — سيرتبط التقويم بهذه المذكرة تلقائيًا (ختم سلسلة).
            </p>
          )}
          {entry.reassessments.length > 0 && cmp === null && entry.beforeAssessmentId && (
            <p>
              يوجد {entry.reassessments.length} تقويم تحقق مرتبط بهذه المذكرة لكن{" "}
              <b>لم تُصحَّح أوراقه بعد</b> — صحّح أوراقه من مساعد التصحيح ثم عُد هنا لرؤية الأثر.
            </p>
          )}
          {cmp && cmp.status !== "ok" && (
            <p>
              المقارنة غير ممكنة:{" "}
              {cmp.status === "no_before"
                ? "لا تصحيحات للتقويم المصدر."
                : cmp.status === "no_after"
                  ? "لا تصحيحات لتقويم التحقق."
                  : cmp.status === "no_common_students"
                    ? "لا تلاميذ مشتركين بين التقويمين (أسماء مختلفة)."
                    : cmp.status === "same_assessment"
                      ? "التقويمان نفسهما."
                      : "بيانات التصحيحات غير صالحة."}
            </p>
          )}
        </div>
      )}

      {/* تقويمات التحقق المرتبطة */}
      {entry.reassessments.length > 0 && (
        <p className="mt-2 text-[10px] text-ink-400">
          تقويمات التحقق المرتبطة:{" "}
          {entry.reassessments.map((r) => (
            <span key={r.id} className="mx-0.5">
              «{r.title.slice(0, 28)}»{r.hasCorrections ? " ✓ مصحّح" : " (بلا أوراق)"}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** أضعف وضعية في تقويم (P4.4) — أدنى متوسط/سقف بين الوضعيات المصحَّحة */
function weakestQuestion(stats?: { index: number; avg: number; max: number; attempts: number }[]) {
  const scored = (stats ?? []).filter((q) => q.attempts > 0);
  if (scored.length === 0) return <span className="text-ink-300">—</span>;
  const worst = [...scored].sort((a, b) => a.avg / (a.max || 1) - b.avg / (b.max || 1))[0]!;
  const ratio = worst.max ? worst.avg / worst.max : 0;
  return (
    <span className={ratio < 0.5 ? "font-bold text-red-600" : "text-ink-700"}>
      وضعية {worst.index} ({worst.avg}/{worst.max})
    </span>
  );
}

/** علامات الوضعيات لآخر تقويم للتلميذ (إن وُجدت) */
function a2qScores(latest?: {
  assessmentTitle: string;
  questionScores?: { index: number; score: number; max: number }[];
}) {
  if (!latest?.questionScores?.length) return null;
  return (
    <>
      <p className="pt-1 text-[11px] font-bold text-ink-500">
        علاماته في وضعيات «{latest.assessmentTitle}»:
      </p>
      <div className="flex flex-wrap gap-1">
        {latest.questionScores.map((q) => {
          const r = q.max ? q.score / q.max : 0;
          return (
            <span
              key={q.index}
              className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                r < 0.5
                  ? "border-red-200 bg-red-50 text-red-700"
                  : r < 0.7
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              و{q.index}: {q.score}/{q.max}
            </span>
          );
        })}
      </div>
    </>
  );
}

/* صف تلميذ واحد — آخر علامة معتمدة + تفاصيل قابلة للفتح (كل تقويم + المعايير) */
function StudentRow({ student }: { student: StudentDiagnosis }) {
  const pct = Math.round(student.ratio * 100);
  const tone = student.needsSupport
    ? "border-red-200 bg-red-50 text-red-700"
    : pct >= 70
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : "border-amber-200 bg-amber-50 text-amber-800";
  const stateText = student.needsSupport ? "يحتاج دعمًا" : pct >= 70 ? "جيد" : "قابل للتحسين";
  return (
    <>
      <tr className="border-b border-sand-100">
        <td className="py-2.5 pr-3">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 font-semibold text-ink-800 hover:text-brand-700">
              <ChevronLeft
                className="size-3 rotate-90 text-ink-300 transition-transform group-open:-rotate-90"
                aria-hidden
              />
              {student.name}
            </summary>
            <div className="mt-2 space-y-2 rounded-xl border border-sand-200 bg-sand-50/60 p-3">
              {/* علاماته في كل تقويم */}
              <p className="text-[11px] font-bold text-ink-500">علاماته في كل تقويم:</p>
              {student.byAssessment.map((a) => (
                <div
                  key={a.assessmentId}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs"
                >
                  <span className="min-w-0 truncate font-semibold text-ink-700">
                    {a.assessmentTitle}
                  </span>
                  <span className="shrink-0 font-black text-ink-800">
                    {a.totalScore}/{a.maxPoints}
                    <span className="ms-1 font-bold text-ink-400">({Math.round(a.ratio * 100)}%)</span>
                  </span>
                </div>
              ))}
              {/* P4.4: علامات الوضعيات لآخر تصحيح في كل تقويم */}
              {a2qScores(student.byAssessment[0])}

              {/* معايير آخر تصحيح */}
              <p className="pt-1 text-[11px] font-bold text-ink-500">
                المعايير الأربعة (آخر تصحيح — {student.lastAssessmentTitle}):
              </p>
              {student.criteria.map((c) => {
                const r = c.max ? c.score / c.max : 0;
                return (
                  <div key={c.key} className="flex items-center gap-2">
                    <span className="w-40 shrink-0 text-[11px] font-bold text-ink-600">
                      {c.label}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand-100">
                      <div
                        className={`h-full rounded-full ${r < 0.5 ? "bg-red-400" : r < 0.7 ? "bg-amber-400" : "bg-teal-600"}`}
                        style={{ width: `${Math.max(5, r * 100)}%` }}
                      />
                    </div>
                    <span className="w-12 text-left text-[11px] font-black text-ink-700">
                      {c.score}/{c.max}
                    </span>
                  </div>
                );
              })}
              {student.feedback && (
                <p className="rounded-lg bg-white px-2.5 py-2 text-xs leading-relaxed text-ink-600">
                  <span className="font-bold text-ink-700">ملاحظة آخر تصحيح: </span>
                  {student.feedback}
                </p>
              )}
            </div>
          </details>
        </td>
        <td className="py-2.5">
          <span className="font-black text-ink-800">
            {student.totalScore}/{student.maxPoints}
          </span>
        </td>
        <td className="py-2.5">
          <span className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-bold ${tone}`}>
            {pct}% · {stateText}
          </span>
        </td>
        <td className="py-2.5 text-xs text-ink-600">{student.correctionsCount}</td>
        <td className="py-2.5 text-xs text-ink-500">{formatDate(student.lastAt)}</td>
      </tr>
    </>
  );
}
