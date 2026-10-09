"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  FileSpreadsheet,
  Loader2,
  NotebookPen,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { GRADEBOOKS_MIGRATION_SQL } from "@/data/gradebooks-migration";
import {
  gradebookLevels,
  LEVEL_LABELS,
  SEMESTER_LABELS,
  type GradebookContent,
} from "@/schemas/gradebook";

/* ============================================================
 * دفتر التنقيط — نقاط الفروض والتقويم المستمر لكل قسم
 * (قائمة الأقسام + إنشاء دفتر جديد)
 * ============================================================ */

interface GradebookItem {
  id: string;
  className: string;
  level: string;
  semester: number;
  content: GradebookContent;
  updatedAt: string;
}

export default function GradebookListPage() {
  const router = useRouter();
  const { push } = useToast();

  const [gradebooks, setGradebooks] = React.useState<GradebookItem[] | null>(null);
  const [tableMissing, setTableMissing] = React.useState(false);
  const [className, setClassName] = React.useState("");
  const [level, setLevel] = React.useState("4AM");
  const [semester, setSemester] = React.useState("1");
  const [creating, setCreating] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [importing, setImporting] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const d = await api<{ gradebooks: GradebookItem[] }>("/api/gradebooks");
      setGradebooks(d.gradebooks ?? []);
      setTableMissing(false);
    } catch (e) {
      if (e instanceof ApiClientError && e.code === "GRADEBOOK_TABLE_MISSING") {
        setTableMissing(true);
        setGradebooks([]);
      } else {
        setGradebooks([]);
      }
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function createGradebook() {
    if (!className.trim()) {
      push({ tone: "warning", title: "اكتب اسم القسم", description: "مثال: 4/1 أو 1/2" });
      return;
    }
    setCreating(true);
    try {
      const d = await api<{ gradebook: GradebookItem }>("/api/gradebooks", {
        method: "POST",
        body: JSON.stringify({ className: className.trim(), level, semester: Number(semester) }),
      });
      push({ tone: "success", title: "أُنشئ دفتر القسم ✓" });
      setClassName("");
      router.push(`/gradebook/${d.gradebook.id}`);
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر الإنشاء",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setCreating(false);
    }
  }

  /** استيراد ملف الرقمنة الكامل: كل الأقسام بقوائمها دفعة واحدة */
  async function importRaqmana(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = [...(e.target.files ?? [])];
    if (picked.length === 0) return;
    setImporting(true);
    try {
      const form = new FormData();
      for (const f of picked) form.append("file", f);
      const res = await api<{
        sections: { level: string; levelName: string; fouj: number; className: string; students: string[] }[];
        semester: number | null;
        totalStudents: number;
      }>("/api/parse/raqmana", { method: "POST", body: form });
      void form;

      const ok = window.confirm(
        `وُجدت ${res.sections.length} أقسام في الملف (${res.totalStudents} تلميذًا):\n\n` +
          res.sections.map((x) => `• ${x.className} — ${x.students.length} تلميذًا`).join("\n") +
          `\n\nسيُنشأ دفتر تنقيط لكل قسم${res.semester ? ` في الفصل ${res.semester}` : ""}. ننطلق؟`,
      );
      if (!ok) return;

      let created = 0;
      for (const sec of res.sections) {
        try {
          await api("/api/gradebooks", {
            method: "POST",
            body: JSON.stringify({
              className: sec.className,
              level: sec.level || "4AM",
              semester: res.semester ?? 1,
              students: sec.students,
            }),
          });
          created++;
        } catch {
          /* قسم فشل — نكمل البقية */
        }
      }
      push({
        tone: created > 0 ? "success" : "error",
        title: created > 0 ? `أُنشئت ${created} دفاتر بقوائمها ✓` : "تعذّر الإنشاء",
        description:
          created > 0 && created < res.sections.length
            ? `من أصل ${res.sections.length} — تحقق من القسم الناقص`
            : undefined,
      });
      await load();
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر الاستيراد",
        description: err instanceof Error ? err.message : "تأكد من الملف وأعد المحاولة",
      });
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  }

  async function removeGradebook(gb: GradebookItem) {
    if (!window.confirm(`حذف دفتر «${gb.className}» (${SEMESTER_LABELS[gb.semester]}) نهائيًا؟`)) {
      return;
    }
    try {
      await api(`/api/gradebooks/${gb.id}`, { method: "DELETE" });
      push({ tone: "success", title: "حُذف الدفتر" });
      await load();
    } catch {
      push({ tone: "error", title: "تعذّر الحذف" });
    }
  }

  async function copySql() {
    try {
      await navigator.clipboard.writeText(GRADEBOOKS_MIGRATION_SQL);
      setCopied(true);
      push({ tone: "success", title: "نُسخ السكربت ✓", description: "الصقه في Supabase ← SQL Editor ← Run" });
      setTimeout(() => setCopied(false), 4000);
    } catch {
      push({
        tone: "warning",
        title: "انسخ يدويًا",
        description: "حدّد النص في الصندوق وانسخه (Ctrl+C)",
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-bold text-ink-900">
          <NotebookPen className="size-6 text-brand-700" aria-hidden />
          دفتر التنقيط
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          دفترك الورقي في نسخة رقمية وفق <b>الوثيقة الوزارية 2025-2026</b>: لكل قسم وفصل —
          <b> الانضباط والمواظبة /10</b> + <b>إنجاز الأنشطة /10</b> = <b>التقويم المستمر /20</b>
          (محسوبة تلقائيًا)، مع <b>الفرض الكتابي /20</b> و<b>التقويم التحصيلي (الاختبار الفصلي)
          /20</b> وملاحظات نوعية. سجّل النقاط يدويًا أو من «مساعد التصحيح»، ثم اطبع الورقة الرسمية.
        </p>
      </div>

      {/* جدول Supabase غير مُنشأ — إرشاد مرة واحدة */}
      {tableMissing ? (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-amber-900">
              <Database className="size-5" aria-hidden />
              خطوة واحدة فقط لتفعيل الدفتر
            </h2>
            <ol className="mt-2 space-y-1 text-sm leading-relaxed text-amber-900">
              <li>1. افتح موقع supabase.com وسجّل الدخول</li>
              <li>2. افتح مشروعك ← ثم «SQL Editor» من القائمة الجانبية</li>
              <li>3. اضغط «New query» والصق السكربت أدناه ثم «Run»</li>
              <li>4. ارجع هنا وحدّث الصفحة — الدفتر جاهز ✓</li>
            </ol>
            <div className="mt-3 flex items-center gap-2">
              <Button size="sm" onClick={copySql}>
                {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied ? "نُسخ" : "نسخ السكربت"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void load()}>
                تحقّقت — حدّث
              </Button>
            </div>
            <textarea
              readOnly
              dir="ltr"
              rows={10}
              value={GRADEBOOKS_MIGRATION_SQL}
              className="mt-3 w-full rounded-xl border border-amber-300 bg-white p-3 font-mono text-xs leading-relaxed"
              onFocus={(e) => e.currentTarget.select()}
            />
          </CardContent>
        </Card>
      ) : null}

      {/* إنشاء قسم جديد */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-3 text-base font-bold text-ink-900">دفتر قسم جديد</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <Label>القسم</Label>
              <Input
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="مثال: 4/1"
                onKeyDown={(e) => {
                  if (e.key === "Enter") void createGradebook();
                }}
              />
            </div>
            <div>
              <Label>المستوى</Label>
              <Select aria-label="المستوى" value={level} onChange={(e) => setLevel(e.target.value)}>
                {gradebookLevels.map((l) => (
                  <option key={l} value={l}>
                    {LEVEL_LABELS[l]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>الفصل</Label>
              <Select aria-label="الفصل" value={semester} onChange={(e) => setSemester(e.target.value)}>
                <option value="1">الفصل الأول</option>
                <option value="2">الفصل الثاني</option>
                <option value="3">الفصل الثالث</option>
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <Button className="flex-1" onClick={createGradebook} loading={creating} disabled={creating}>
                <Plus className="size-4" aria-hidden />
                إنشاء الدفتر
              </Button>
            </div>
            <div className="sm:col-span-4">
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-violet-200 bg-violet-50/60 p-3">
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept=".pdf,.xlsx,.xls,.csv"
                    multiple
                    className="hidden"
                    onChange={importRaqmana}
                    disabled={importing}
                  />
                  <span className="inline-flex h-10 items-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-bold text-white hover:bg-violet-800">
                    <FileSpreadsheet className="size-4" aria-hidden />
                    {importing ? "يقرأ الملفات وينشئ الأقسام…" : "📥 استيراد ملف الرقمنة — كل الأقسام"}
                  </span>
                </label>
                <p className="text-xs leading-relaxed text-ink-600">
                  ملف حجز النقاط الرسمي (PDF أو CSV أو Excel) — ملف واحد أو عدة ملفات معًا —
                  يُنشئ دفترًا لكل قسم بقائمته كاملة
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* الأقسام — صفوف ماسحة سريعة، لا شبكة بطاقات متطابقة */}
      {gradebooks === null ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-3 p-10 text-brand-800">
            <Loader2 className="size-6 animate-spin" aria-hidden />
            جارٍ تحميل الأقسام…
          </CardContent>
        </Card>
      ) : gradebooks.length === 0 && !tableMissing ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-ink-500">
            لم تنشئ أي دفتر بعد.
اكتب اسم قسمك (مثال: 4/1) واختر المستوى ثم اضغط «إنشاء» — وسيدخل تلاميذك فيه مباشرة.
          </CardContent>
        </Card>
      ) : (
        <>
          <h2 className="text-sm font-bold text-ink-900">أقسامك ({gradebooks.length})</h2>
          <div className="divide-y divide-sand-100 rounded-2xl border border-sand-200 bg-white">
            {gradebooks.map((gb) => {
              const withMarks = gb.content.students.filter((s) =>
                Object.keys(s.marks ?? {}).length > 0,
              );
              return (
                <div key={gb.id} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-sand-50">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <Users className="size-5" aria-hidden />
                  </span>
                  <Link href={`/gradebook/${gb.id}`} className="min-w-0 flex-1 py-0.5">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-base font-bold text-ink-900 group-hover:text-brand-800">
                      {gb.className || "قسم"}
                      <span className="text-xs font-bold text-ink-500">
                        {LEVEL_LABELS[gb.level] ?? gb.level} — {SEMESTER_LABELS[gb.semester]}
                      </span>
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
                      <span className="font-bold text-ink-600">{gb.content.students?.length ?? 0} تلميذ</span>
                      {withMarks.length > 0 ? (
                        <span className="text-emerald-700">{withMarks.length} لهم نقاط</span>
                      ) : (
                        <span>لا نقاط بعد</span>
                      )}
                    </p>
                  </Link>
                  <Link
                    href={`/gradebook/${gb.id}`}
                    className="hidden shrink-0 items-center gap-1 rounded-lg px-3 py-2.5 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-50 sm:inline-flex"
                  >
                    افتح الدفتر
                    <ArrowLeft className="size-3.5" aria-hidden />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void removeGradebook(gb)}
                    className="shrink-0 rounded-lg p-2 text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    title="حذف الدفتر"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              );
            })}
          </div>
          {/* حذف جماعي — بعيدًا عن منطقة الاستيراد (إجراء تخريبي لا يلامس الأساسي) */}
          {gradebooks.length > 0 ? (
            <div className="text-start">
              <button
                type="button"
                onClick={async () => {
                  const demoCount = gradebooks.filter((g) => g.className.includes("تجريبي")).length;
                  const realCount = gradebooks.length - demoCount;
                  const msg =
                    demoCount > 0 && realCount === 0
                      ? `حذف البيانات التجريبية (${gradebooks.length} أقسام) والبدء رسميًا؟`
                      : `حذف كل الأقسام (${gradebooks.length}) بقوائمها ونقاطها نهائيًا؟`;
                  if (!window.confirm(msg + "\nلا يمكن التراجع.")) return;
                  let deleted = 0;
                  for (const gb of gradebooks) {
                    try {
                      await api(`/api/gradebooks/${gb.id}`, { method: "DELETE" });
                      deleted++;
                    } catch { /* نكمل البقية */ }
                  }
                  push({
                    tone: "success",
                    title: demoCount > 0 ? "حُذفت البيانات التجريبية ✓ — جاهز للاستيراد الرسمي" : `حُذفت ${deleted} أقسام ✓`,
                  });
                  await load();
                }}
                className="rounded-lg px-3 py-2.5 text-xs font-bold text-ink-500 transition-colors hover:bg-red-50 hover:text-red-700"
              >
                {gradebooks.some((g) => g.className.includes("تجريبي"))
                  ? "🗑️ حذف التجريبي وابدأ رسميًا"
                  : `🗑️ حذف كل الأقسام (${gradebooks.length})`}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
