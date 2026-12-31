"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Download,
  FileText,
  History,
  Info,
  Printer,
  ShieldQuestion,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, FavoriteButton } from "@/components/ui/card";
import { Drawer } from "@/components/ui/overlay";
import { Dropdown, DropdownItem } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { DocumentStatus } from "@/components/documents/document-status";
import { needsDraftExportParam } from "@/lib/document-lifecycle";
import { api, ApiClientError } from "@/lib/api-client";
import { formatDateAr } from "@/lib/utils";
import type { ResourceInfo } from "./lesson-view";

/* ============================================================
 * شريط أدوات المورد: حفظ/تفضيل/تصدير/نسخ/حذف + تاريخ النسخ
 * ============================================================ */

/**
 * W5: وصف تنبيه فشل الاعتماد من الشريط — رسالة الخادم (عبر ApiClientError) كما هي
 * عند توفرها؛ أي خطأ آخر أو رسالة فارغة يستبدل بنص عام آمن، دون تسريب تفاصيل خام.
 */
export function approvalFailureDescription(error: unknown): string {
  if (error instanceof ApiClientError && error.message.trim()) {
    return error.message;
  }
  return "أعد المحاولة.";
}

export function ResourceToolbar({ resource, lessonId, lessonMeta }: { resource: ResourceInfo; lessonId: string; lessonMeta?: { unit?: string; sequence?: string; title?: string } | null }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [versionsOpen, setVersionsOpen] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [diffLoading, setDiffLoading] = React.useState<"support" | "enrichment" | null>(null);

  const canDifferentiate = resource.type === "assessment" || resource.type === "activities";
  /* ?draft=1 لكل وثيقة تحجبها البوابة عن النهائي وتسمح بمسودة موسومة
     (NR / معدّلة بعد التحقق / تحصيلية بانتظار الاعتماد) — بنفس حكم الخادم،
     حتى لا يصطدم أي رابط تصدير (PDF/DOCX/TeX) بخطأ بوابة خام. */
  const draftQuery = needsDraftExportParam(resource.content) ? "?draft=1" : "";
  const isExam = resource.type === "assessment" && (resource.kind === "exam" || (resource.content as { kind?: string } | null)?.kind === "exam");

  async function differentiate(variant: "support" | "enrichment") {
    setDiffLoading(variant);
    try {
      await api(`/api/resources/${resource.type}/${resource.id}/differentiate`, {
        method: "POST",
        body: JSON.stringify({ variant }),
      });
      push({
        tone: "success",
        title: variant === "support" ? "جاهزة نسخة الدعم 🧡" : "جاهزة نسخة الإثراء 💜",
        description: "أُضيفت كتبويب جديد في الدرس — راجعها واعتمدها",
      });
      await queryClient.invalidateQueries();
      router.refresh();
      window.location.reload();
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر توليد النسخة",
        description: err instanceof Error ? err.message : "أعد المحاولة.",
      });
    } finally {
      setDiffLoading(null);
    }
  }

  const demoNote = (resource.content as { meta_info?: { note?: string } })?.meta_info?.note;
  const approval = (resource.content as { approval?: { status?: string; approvedAt?: string } })?.approval;
  const isApproved = approval?.status === "approved";
  const [approving, setApproving] = React.useState(false);

  async function toggleApproval() {
    setApproving(true);
    try {
      await api(`/api/resources/${resource.type}/${resource.id}`, {
        method: "PATCH",
        body: JSON.stringify({ approve: !isApproved }),
      });
      push({
        tone: isApproved ? "info" : "success",
        title: isApproved ? "أُرجع المورد مسودة" : "تم اعتماد المورد تربويًا ✓",
        description: isApproved
          ? "يمكنك تعديله ثم إعادة الاعتماد"
          : "أصبح جاهزًا للاستعمال الصفي والتقديم للإدارة — بتاريخ ووقت الاعتماد",
      });
      await queryClient.invalidateQueries();
      router.refresh();
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر تحديث حالة الاعتماد",
        description: approvalFailureDescription(err),
      });
    } finally {
      setApproving(false);
    }
  }

  async function toggleFavorite() {
    try {
      await api(`/api/resources/${resource.type}/${resource.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isFavorite: !resource.isFavorite }),
      });
      await queryClient.invalidateQueries();
      router.refresh();
    } catch {
      push({ tone: "error", title: "تعذّر تحديث المفضلة" });
    }
  }

  async function removeResource() {
    try {
      await api(`/api/resources/${resource.type}/${resource.id}`, { method: "DELETE" });
      push({ tone: "success", title: "تم حذف المورد" });
      await queryClient.invalidateQueries();
      router.refresh();
    } catch {
      push({ tone: "error", title: "تعذّر الحذف" });
    }
  }

  return (
    <>
      {demoNote ? <DemoBanner note={demoNote} /> : null}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 ${
          isApproved
            ? "border-emerald-400 bg-emerald-50"
            : "border-amber-400 bg-amber-50"
        }`}
      >
        <div className="flex items-center gap-2.5">
          {isApproved ? (
            <BadgeCheck className="size-6 text-emerald-700" aria-hidden />
          ) : (
            <ShieldQuestion className="size-6 text-amber-700" aria-hidden />
          )}
          <div>
            <p className={`text-sm font-black ${isApproved ? "text-emerald-900" : "text-amber-900"}`}>
              {isApproved ? "معتمد تربويًا ✓" : "مسودة — بانتظار مراجعة الأستاذ"}
            </p>
            <p className="text-xs text-ink-600">
              {isApproved && approval?.approvedAt
                ? `اعتمده الأستاذ بتاريخ ${formatDateAr(approval.approvedAt)} — جاهز للاستعمال الصفي والتقديم للإدارة`
                : "راجع المحتوى بدقة ثم اضغط «اعتماد» — أي تعديل لاحق يعيده مسودة تلقائيًا"}
            </p>
          </div>
        </div>
        <Button
          variant={isApproved ? "outline" : "default"}
          size="sm"
          loading={approving}
          onClick={toggleApproval}
          aria-label={isApproved ? "إرجاع مسودة" : "اعتماد المورد"}
        >
          <BadgeCheck className="size-4" aria-hidden />
          {isApproved ? "إرجاع مسودة" : "اعتماد ✓"}
        </Button>
      </div>
        {/* شارات المصدر والسياق */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-[11px]">
          <span className="font-black text-brand-800">📚 المصدر:</span>
          <span className="text-brand-700">المخطط السنوي الرسمي 2022</span>
          <span className="mx-1 text-brand-400">|</span>
          <span className="font-black text-brand-800">المقطع:</span>
          <span className="text-brand-700">{lessonMeta?.unit ?? "—"}</span>
          <span className="mx-1 text-brand-400">|</span>
          <span className="font-black text-brand-800">الوضعية:</span>
          <span className="text-brand-700">{lessonMeta?.sequence ?? lessonMeta?.title ?? "—"}</span>
          {resource.content && typeof resource.content === "object" && "meta_info" in (resource.content as Record<string, unknown>) ? (
            <>
              <span className="mx-1 text-brand-400">|</span>
              <span className="font-black text-brand-800">المحرك:</span>
              <span className="text-brand-700">
                {(resource.content as { meta_info?: { provider?: string; model?: string } }).meta_info?.provider ??
                  (resource.content as { meta_info?: { provider?: string; model?: string } }).meta_info?.model ??
                  "نبراس"}
              </span>
            </>
          ) : null}
          <span className="mx-1 text-brand-400">|</span>
          <span className="text-brand-700">{new Date(resource.createdAt).toLocaleDateString("ar-DZ")}</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sand-200 bg-white px-4 py-3 shadow-soft">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <FavoriteButton active={resource.isFavorite} onClick={toggleFavorite} />
          <p className="truncate text-sm font-bold text-ink-900">{resource.title}</p>
          <Badge tone="sand">إصدار {resource.version}</Badge>
          {/* حالة الوثيقة (P2.1-C): تحقق آلي / مراجعة / اعتماد + المصدر */}
          <DocumentStatus content={resource.content} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <a href={`/api/export/pdf/${resource.type}/${resource.id}${draftQuery}`} target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="sm">
              <Printer className="size-3.5" aria-hidden />
              ⬇ حفظ PDF / طباعة
            </Button>
          </a>
          {isExam ? (
            <a href={`/exam-builder/paper/${resource.id}`}>
              <Button variant="outline" size="sm"><FileText className="size-3.5" aria-hidden />محرر ورقة الاختبار</Button>
            </a>
          ) : null}
          {resource.type === "assessment" ? (
            <>
              <a href={`/correct/${lessonId}`} target="_blank" rel="noopener noreferrer">
                <Button variant="default" size="sm" title="صوّر إجابات التلاميذ وقيّمها بالمعايير الأربعة">
                  📝 تصحيح بالمعايير
                </Button>
              </a>
              <a href={`/gradebook`} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" title="سجل نقاط الفروض والتقويم المستمر لكل قسم">
                  📊 دفتر التنقيط
                </Button>
              </a>
            </>
          ) : null}
          {resource.type === "lesson_plan" ? (
            <>
              <a href={`/present/${lessonId}`} target="_blank" rel="noopener noreferrer">
                <Button variant="default" size="sm" title="عرض الوضعية والمراحل بمؤقت — للقسم">
                  ▶ تشغيل الحصة
                </Button>
              </a>
              <a href={`/api/lessons/${lessonId}/student-page`} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" title="صفحة HTML تفاعلية للتلاميذ: الوضعية + المفاهيم + الخريطة الذهنية + اختبار ذاتي مصحح فورًا">
                  📲 صفحة التلميذ
                </Button>
              </a>
              <a href={`/api/lessons/${lessonId}/student-page?download=1`}>
                <Button variant="outline" size="sm" title="تنزيل ملف الصفحة لإرساله للتلاميذ (واتساب…)">
                  ⬇ ملف للمشاركة
                </Button>
              </a>
            </>
          ) : null}
          {/* ═══ الخطوة التالية — بنية المقطع: وضعيات ← إدماج كلي ← تحصيلي ═══ */}
      {resource.type === "lesson_plan" && isApproved ? (() => {
        const meta = lessonMeta as { situationType?: string; unit?: string; sequence?: string; title?: string } | null;
        const content = resource.content as { meta?: { situationType?: string; sequence?: string } };
        const isIntegration = meta?.situationType === "integration" || content?.meta?.situationType === "integration";
        const isKully = (meta?.sequence ?? content?.meta?.sequence ?? "").includes("إدماج كلي") ||
          (meta?.title ?? "").includes("إدماج كلي");

        if (isIntegration || isKully) {
          /* ═══ الإدماج الكلي ← الخطوة التالية: التقويم التحصيلي ═══ */
          return (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-300 bg-gradient-to-l from-amber-50 to-orange-50 p-4">
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-sm font-black text-amber-900">
                  🎯 الإدماج الكلي اكتمل — أنشئ التقويم التحصيلي
                </p>
                <p className="mt-0.5 text-xs text-amber-700">
                  اختبار المقطع كاملًا: وضعيات بسيطة + وضعية إدماجية (20 نقطة، 90 دقيقة)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href="/generate?type=assessment&kind=exam" target="_blank" rel="noopener noreferrer">
                  <Button size="sm" className="bg-amber-600 hover:bg-amber-700">
                    📋 التقويم التحصيلي
                  </Button>
                </a>
                <a href="/exam-builder" target="_blank" rel="noopener noreferrer">
                  <Button size="sm" variant="outline" className="border-amber-300 text-amber-800">
                    📝 اختبار الفصل
                  </Button>
                </a>
              </div>
            </div>
          );
        }

        /* ═══ وضعية تعليمية ← الإدماج الجزئي مضمّن — التالي: التنفيذ ═══ */
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-emerald-300 bg-gradient-to-l from-emerald-50 to-teal-50 p-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-sm font-black text-emerald-900">
                ✅ مذكرة معتمدة — الإدماج الجزئي مضمّن فيها
              </p>
              <p className="mt-0.5 text-xs text-emerald-700">
                نفّذ الحصة، ثم صحّح — أو أنشئ تقويمًا تكوينيًا سريعًا (اختياري)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={`/present/${lessonId}`} target="_blank" rel="noopener noreferrer">
                <Button size="sm" className="bg-emerald-700 hover:bg-emerald-800">
                  ▶ شغّل الحصة
                </Button>
              </a>
              <a href={`/correct/${lessonId}`} target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="outline" className="border-emerald-300 text-emerald-800">
                  📝 صحّح أوراقًا
                </Button>
              </a>
              <a href="/generate?type=assessment&kind=formative" target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="outline" className="border-emerald-300 text-emerald-700">
                  ⚡ تكويني (اختياري)
                </Button>
              </a>
            </div>
          </div>
        );
      })() : null}

      {/* بطاقة الاستراتيجية: العبها أو اطبعها */}
      {resource.type === "active_card" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-300 bg-gradient-to-l from-amber-50 to-sand-50 p-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-sm font-black text-amber-900">🎴 بطاقة الاستراتيجية جاهزة</p>
            <p className="mt-0.5 text-xs text-amber-800">العبها في القسم (كومة ومؤقت)، أو اطبعها ورقة تُقصّ</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/play/${resource.id}`} target="_blank" rel="noopener noreferrer">
              <Button size="sm" className="bg-amber-700 hover:bg-amber-800">🎮 العبها في القسم</Button>
            </a>
            <a href={`/print/active_card/${resource.id}`} target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="outline" className="border-amber-300 text-amber-800">⬇ اطبع الاستراتيجية</Button>
            </a>
          </div>
        </div>
      ) : null}

      {/* بعد التقويم: اقترح التصحيح */}
      {resource.type === "assessment" && isApproved ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-violet-300 bg-violet-50 p-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-sm font-black text-violet-900">
              📋 تقويم معتمد — ماذا بعد التوزيع؟
            </p>
            <p className="mt-0.5 text-xs text-violet-700">
              صوّر أوراق التلاميذ وصحّحها بالمعايير الأربعة — ثم سجّل النقاط في دفترك
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/correct/${lessonId}`} target="_blank" rel="noopener noreferrer">
              <Button size="sm" className="bg-violet-700 hover:bg-violet-800">
                📝 صحّح بالمعايير
              </Button>
            </a>
            <a href="/gradebook" target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="outline" className="border-violet-300 text-violet-800">
                📊 دفتر التنقيط
              </Button>
            </a>
          </div>
        </div>
      ) : null}

      {canDifferentiate ? (
            <>
              <Button
                variant="outline"
                size="sm"
                loading={diffLoading === "support"}
                disabled={diffLoading !== null}
                onClick={() => differentiate("support")}
                title="للمتعثرين: لغة مبسطة، عدد أقل، دعامات خطوة بخطوة"
              >
                🧡 نسخة الدعم
              </Button>
              <Button
                variant="outline"
                size="sm"
                loading={diffLoading === "enrichment"}
                disabled={diffLoading !== null}
                onClick={() => differentiate("enrichment")}
                title="للمتفوقين: أسئلة أعمق، مهام بحث، تحديات"
              >
                💜 نسخة الإثراء
              </Button>
            </>
          ) : null}
          <a href={`/api/export/docx/${resource.type}/${resource.id}${draftQuery}`}>
            <Button variant="outline" size="sm">
              <Download className="size-3.5" aria-hidden />
              DOCX
            </Button>
          </a>
          {resource.type !== "mind_map" ? (
            <a
              href={`/api/export/tex/${resource.type}/${resource.id}${draftQuery}`}
              title="ملف LaTeX يُجمَّع PDF بجودة نشر على overleaf.com مجانًا"
            >
              <Button variant="outline" size="sm">
                <Download className="size-3.5" aria-hidden />
                LaTeX
              </Button>
            </a>
          ) : null}
          <Button variant="outline" size="sm" onClick={() => setVersionsOpen(true)}>
            <History className="size-3.5" aria-hidden />
            تاريخ النسخ
          </Button>
          <Dropdown
            trigger={
              <Button variant="ghost" size="sm" aria-label="خيارات إضافية">
                •••
              </Button>
            }
          >
            <DropdownItem
              onClick={async () => {
                try {
                  const result = await api<{ resource: { id: string } }>(
                    `/api/resources/${resource.type}/${resource.id}/duplicate`,
                    { method: "POST" },
                  );
                  push({ tone: "success", title: "تم إنشاء نسخة" });
                  await queryClient.invalidateQueries();
                  router.refresh();
                  void result;
                } catch {
                  push({ tone: "error", title: "تعذّر إنشاء نسخة" });
                }
              }}
            >
              <FileText className="size-4" aria-hidden />
              إنشاء نسخة
            </DropdownItem>
            <DropdownItem destructive onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-4" aria-hidden />
              حذف المورد
            </DropdownItem>
          </Dropdown>
        </div>
      </div>

      {/* تأكيد الحذف */}
      {confirmDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setConfirmDelete(false)} aria-hidden />
          <div className="relative z-10 w-full max-w-sm rounded-2xl bg-white p-6 shadow-soft">
            <h2 className="text-lg font-black text-ink-900">حذف المورد؟</h2>
            <p className="mt-2 text-sm text-ink-500">
              سيُحذف «{resource.title}» نهائيًا مع تاريخ نسخه. لا يمكن التراجع.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmDelete(false)}>إلغاء</Button>
              <Button variant="destructive" onClick={removeResource}>حذف نهائي</Button>
            </div>
          </div>
        </div>
      ) : null}

      <VersionsDrawer
        open={versionsOpen}
        onClose={() => setVersionsOpen(false)}
        resource={resource}
        lessonId={lessonId}
      />
    </>
  );
}

export function DemoBanner({ note }: { note: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
      <Info className="size-5 shrink-0 text-amber-600" aria-hidden />
      <p className="text-sm leading-relaxed text-amber-900">{note}</p>
    </div>
  );
}

/* ============================================================
 * تاريخ النسخ + المقارنة والاسترجاع
 * ============================================================ */

interface VersionItem {
  id: string;
  version: number;
  snapshot: unknown;
  createdAt: string;
}

export function VersionsDrawer({
  open,
  onClose,
  resource,
  lessonId,
}: {
  open: boolean;
  onClose: () => void;
  resource: ResourceInfo;
  lessonId?: string;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { push } = useToast();
  const [versions, setVersions] = React.useState<VersionItem[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [compareVersion, setCompareVersion] = React.useState<VersionItem | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setLoading(true);
    api<{ versions: VersionItem[] }>(`/api/resources/${resource.type}/${resource.id}/versions`)
      .then((data) => setVersions(data.versions))
      .catch(() => push({ tone: "error", title: "تعذّر جلب تاريخ النسخ" }))
      .finally(() => setLoading(false));
  }, [open, resource.type, resource.id, push]);

  async function restore(version: number) {
    try {
      await api(`/api/resources/${resource.type}/${resource.id}/versions`, {
        method: "POST",
        body: JSON.stringify({ version }),
      });
      push({ tone: "success", title: `تم استرجاع الإصدار ${version}` });
      await queryClient.invalidateQueries();
      router.refresh();
      onClose();
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر الاسترجاع",
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title="تاريخ النسخ">
      {loading ? (
        <p className="text-sm text-ink-500">جارٍ التحميل...</p>
      ) : versions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-sand-300 p-4 text-center text-sm text-ink-500">
          لا نسخ سابقة — هذا هو الإصدار الأول من المورد.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="rounded-xl border border-brand-200 bg-brand-50 p-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-brand-900">الإصدار {resource.version} (الحالي)</p>
            </div>
            <p className="mt-0.5 text-xs text-brand-800/70">آخر تحديث {formatDateAr(resource.updatedAt)}</p>
          </div>
          {versions.map((version) => (
            <div key={version.id} className="rounded-xl border border-sand-200 bg-white p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-ink-900">الإصدار {version.version}</p>
                  <p className="mt-0.5 text-xs text-ink-500">{formatDateAr(version.createdAt)}</p>
                </div>
                <div className="flex gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => setCompareVersion(compareVersion?.id === version.id ? null : version)}>
                    مقارنة
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => restore(version.version)}>
                    استرجاع
                  </Button>
                </div>
              </div>
              {compareVersion?.id === version.id ? (
                <div className="mt-3 grid gap-2 border-t border-sand-200 pt-3 text-xs sm:grid-cols-2">
                  <div className="rounded-lg bg-sand-50 p-2">
                    <p className="mb-1 font-bold text-ink-700">الإصدار {version.version}</p>
                    <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-ink-500" dir="auto">
                      {summarize(version.snapshot)}
                    </pre>
                  </div>
                  <div className="rounded-lg bg-brand-50 p-2">
                    <p className="mb-1 font-bold text-brand-800">الحالي (إصدار {resource.version})</p>
                    <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-brand-900/80" dir="auto">
                      {summarize(resource.content)}
                    </pre>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
      {lessonId ? null : null}
    </Drawer>
  );
}

/** ملخص نصي مبسط للمقارنة */
function summarize(content: unknown): string {
  if (!content || typeof content !== "object") return String(content ?? "");
  const obj = content as Record<string, unknown>;
  const lines: string[] = [];
  for (const [key, value] of Object.entries(obj).slice(0, 30)) {
    if (key === "meta_info" || key === "pedagogicalScore") continue;
    const text =
      typeof value === "string"
        ? value
        : Array.isArray(value)
          ? `${value.length} عنصرًا`
          : typeof value === "object" && value !== null
            ? "كائن"
            : String(value);
    lines.push(`${key}: ${text.slice(0, 100)}`);
  }
  return lines.join("\n");
}

export function SaveButton({
  onSave,
  saving,
  dirty,
  label = "حفظ التعديلات",
}: {
  onSave: () => void;
  saving: boolean;
  dirty: boolean;
  label?: string;
}) {
  return (
    <Button onClick={onSave} loading={saving} disabled={!dirty} size="lg">
      <Star className="hidden" aria-hidden />
      {dirty ? label : "محفوظ ✓"}
    </Button>
  );
}
