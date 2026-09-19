"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronLeft,
  ClipboardList,
  FileText,
  GraduationCap,
  Info,
  Sparkles,
} from "lucide-react";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChainActions } from "@/components/chain/chain-actions";
import { CHAIN_ACTIONS } from "@/schemas/chain";
import type { TeacherContext } from "@/services/teacher-context";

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
  chain: { sourceType?: string; target?: string } | null;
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
}: {
  lesson: WorkspaceLesson;
  teacherContext: TeacherContext | null;
  contextError: string;
  outputs: WorkspaceOutput[];
}) {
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
                    return (
                      <tr key={type} className="border-b border-sand-100 text-ink-400">
                        <td className="py-2.5 pr-3 font-semibold">{label}</td>
                        <td className="py-2.5"><span className="text-xs">غير منشأ</span></td>
                        <td className="py-2.5 text-xs">—</td>
                        <td className="py-2.5 text-xs">—</td>
                        <td className="py-2.5 text-xs">استخدم أزرار الإنشاء أدناه</td>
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
