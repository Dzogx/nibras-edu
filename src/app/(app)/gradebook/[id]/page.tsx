"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  Check,
  ClipboardList,
  Cloud,
  CloudOff,
  Loader2,
  NotebookPen,
  Plus,
  Printer,
  Save,
  Trash2,
  UserPlus,
  Users,
  X,
  FileSpreadsheet,
  Camera,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { GRADEBOOKS_MIGRATION_SQL } from "@/data/gradebooks-migration";
import { StudentCard } from "@/components/lesson/student-card";
import { GradebookTools } from "@/components/gradebook/gradebook-tools";
import {
  gradebookLevels,
  LEVEL_LABELS,
  SEMESTER_LABELS,
  MARK_KIND_MAX,
  SEMESTER_MONTHS,
  monthKeyFor,
  monthlyContinuous,
  newMarkId,
  nextColumnLabel,
  parseRoster,
  round2,
  continuousScore,
  type GradebookContent,
  type MarkColumn,
  type MonthlyEntry,
} from "@/schemas/gradebook";

/* ============================================================
 * دفتر التنقيط — شبكة القسم وفق الوثيقة الوزارية 2025-2026:
 * انضباط/10 + أنشطة/10 = التقويم المستمر /20 (محسوبة تلقائيًا)
 * + الفروض /20 + الاختبار الفصلي /20 + ملاحظات نوعية.
 * حفظ تلقائي مؤجّل + طباعة ورقة رسمية حيادية.
 * ============================================================ */

interface GradebookDto {
  id: string;
  className: string;
  level: string;
  semester: number;
  content: GradebookContent;
  updatedAt: string;
}

type PageStatus = "loading" | "ready" | "missing" | "notfound";
type SaveState = "idle" | "saving" | "saved" | "error";

/* ── خانة نقطة: مسودة نصية أثناء الكتابة، تثبيت عند الخروج ── */
function MarkCell({
  value,
  max,
  tone,
  onCommit,
}: {
  value: number | undefined;
  max: number;
  tone: "continuous" | "devoir" | "exam";
  onCommit: (v: number | null) => void;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const shown = draft !== null ? draft : value === undefined ? "" : String(value);
  const step = max === 10 ? 0.25 : 0.25;
  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      max={max}
      step={step}
      title={`نقطة من ${max}`}
      value={shown}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => {
        if (draft === null) return;
        const t = draft.trim();
        if (t === "") {
          onCommit(null);
        } else {
          const n = Number(t);
          if (!Number.isNaN(n)) onCommit(Math.min(max, Math.max(0, Math.round(n * 4) / 4)));
        }
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className={`h-9 w-14 rounded-lg border text-center text-sm font-bold outline-none transition-colors focus:border-brand-500 focus:ring-2 focus:ring-brand-200 ${
        value === undefined
          ? "border-transparent bg-transparent text-ink-300 hover:border-sand-300 hover:bg-sand-50"
          : tone === "continuous"
            ? "border-sand-300 bg-white text-ink-900"
            : tone === "devoir" || tone === "exam"
              ? value >= (max * 3) / 4
                ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                : value >= max / 2
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-red-300 bg-red-50 text-red-700"
              : "border-violet-200 bg-violet-50 text-ink-900"
      }`}
    />
  );
}

export default function GradebookPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { push } = useToast();

  const [status, setStatus] = React.useState<PageStatus>("loading");
  const [meta, setMeta] = React.useState({ className: "", level: "4AM", semester: 1 });
  const [content, setContent] = React.useState<GradebookContent>({
    columns: [],
    students: [],
    months: {},
    reminders: [],
    attendance: {},
    seating: { rows: 4, cols: 5, seats: {} },
  });
  const [monthNum, setMonthNum] = React.useState("10");
  const [saveState, setSaveState] = React.useState<SaveState>("idle");
  const [newStudent, setNewStudent] = React.useState("");
  const [rosterText, setRosterText] = React.useState("");
  const [importing, setImporting] = React.useState(false);
  const [selectedStudentId, setSelectedStudentId] = React.useState<string | null>(null);

  /* آخر نسخة للمرجع (للحفظ المؤجّل) */
  const stateRef = React.useRef({ meta, content });
  React.useEffect(() => {
    stateRef.current = { meta, content };
  });
  const dirtyRef = React.useRef(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ── التحميل ── */
  React.useEffect(() => {
    let alive = true;
    api<{ gradebook: GradebookDto }>(`/api/gradebooks/${params.id}`)
      .then((d) => {
        if (!alive) return;
        setMeta({
          className: d.gradebook.className ?? "",
          level: d.gradebook.level ?? "4AM",
          semester: d.gradebook.semester ?? 1,
        });
        setContent({
          columns: d.gradebook.content?.columns ?? [],
          students: d.gradebook.content?.students ?? [],
          months: d.gradebook.content?.months ?? {},
          /* توافق خلفي: الدفاتر القديمة بلا الحقول الجديدة */
          reminders: d.gradebook.content?.reminders ?? [],
          attendance: d.gradebook.content?.attendance ?? {},
          seating: d.gradebook.content?.seating ?? { rows: 4, cols: 5, seats: {} },
        });
        setMonthNum((SEMESTER_MONTHS[d.gradebook.semester ?? 1] ?? SEMESTER_MONTHS[1]!)![0]!.key);
        setStatus("ready");
      })
      .catch((e) => {
        if (!alive) return;
        setStatus(
          e instanceof ApiClientError && e.code === "GRADEBOOK_TABLE_MISSING" ? "missing" : "notfound",
        );
      });
    return () => {
      alive = false;
    };
  }, [params.id]);

  /* ── الحفظ التلقائي المؤجّل ── */
  const flush = React.useCallback(async () => {
    if (!dirtyRef.current) return;
    try {
      const { meta: m, content: c } = stateRef.current;
      await api(`/api/gradebooks/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          className: m.className.trim() || "قسم",
          level: m.level,
          semester: m.semester,
          content: c,
        }),
      });
      dirtyRef.current = false;
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }, [params.id]);

  const scheduleSave = React.useCallback(() => {
    dirtyRef.current = true;
    setSaveState("saving");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void flush(), 900);
  }, [flush]);

  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  /* ── التعديلات ── */
  function updateContent(fn: (c: GradebookContent) => GradebookContent) {
    setContent((prev) => {
      const next = fn(prev);
      stateRef.current = { meta, content: next };
      return next;
    });
    scheduleSave();
  }

  function setMark(studentId: string, colId: string, value: number | null) {
    updateContent((c) => ({
      ...c,
      students: c.students.map((s) => {
        if (s.id !== studentId) return s;
        const marks = { ...s.marks };
        if (value === null) delete marks[colId];
        else marks[colId] = value;
        return { ...s, marks };
      }),
    }));
  }

  function setNote(studentId: string, note: string) {
    updateContent((c) => ({
      ...c,
      students: c.students.map((s) => (s.id === studentId ? { ...s, note: note.slice(0, 300) } : s)),
    }));
  }

  /* ── الاستيفائي الشهري ── */
  const monthKey = monthKeyFor(meta.semester, monthNum);
  type MonthlyEntryFields = "discipline" | "tools" | "participation" | "homework";

  function setMonthlyField(
    studentId: string,
    field: "discipline" | "tools" | "participation" | "homework",
    value: number | null,
  ) {
    updateContent((c) => {
      const months = { ...c.months };
      const record = months[monthKey] ?? { entries: {}, updatedAt: new Date().toISOString() };
      const prev: MonthlyEntry = record.entries[studentId] ?? {};
      const next: MonthlyEntry = { ...prev };
      if (value === null) delete next[field];
      else next[field] = value;
      months[monthKey] = {
        entries: { ...record.entries, [studentId]: next },
        updatedAt: new Date().toISOString(),
      };
      return { ...c, months };
    });
  }

  function setMonthlyNote(studentId: string, note: string) {
    updateContent((c) => {
      const months = { ...c.months };
      const record = months[monthKey] ?? { entries: {}, updatedAt: new Date().toISOString() };
      const prev: MonthlyEntry = record.entries[studentId] ?? {};
      months[monthKey] = {
        entries: { ...record.entries, [studentId]: { ...prev, note: note.slice(0, 300) } },
        updatedAt: new Date().toISOString(),
      };
      return { ...c, months };
    });
  }

  /** اعتماد علامات الشهر كعلامة الفصل الرسمية (الانضباط والأنشطة) */
  function adoptMonthToSemester() {
    const record = content.months?.[monthKey];
    const entries = record?.entries ?? {};
    const filled = Object.keys(entries).length;
    if (filled === 0) {
      push({ tone: "warning", title: "الشهر فارغ", description: "أدخل علاماته أولًا" });
      return;
    }
    if (
      !window.confirm(
        `اعتماد علامات شهر ${SEMESTER_MONTHS[meta.semester]?.find((m) => m.key === monthNum)?.label} كعلامة الفصل الرسمية؟\nسيستبدل عمودا الانضباط والأنشطة في الجدول الرئيسي.`,
      )
    ) {
      return;
    }
    updateContent((c) => {
      const colsByKind = new Map(c.columns.map((col) => [col.kind, col]));
      const months = { ...c.months };
      const monthEntries = months[monthKey]?.entries ?? {};
      const kinds: MonthlyEntryFields[] = ["discipline", "tools", "participation", "homework"];
      return {
        ...c,
        months,
        students: c.students.map((st) => {
          const e = monthEntries[st.id];
          if (!e) return st;
          const marks = { ...st.marks };
          for (const kind of kinds) {
            const col = colsByKind.get(kind);
            const v = e[kind];
            if (col && typeof v === "number") marks[col.id] = v;
          }
          return { ...st, marks };
        }),
      };
    });
    push({ tone: "success", title: "اعتمدت علامات الشهر في جدول الفصل ✓" });
  }

  function addStudent(name: string): boolean {
    const clean = name.trim().replace(/\s+/g, " ");
    if (!clean) return false;
    if (content.students.some((s) => s.name === clean)) {
      push({ tone: "warning", title: "التلميذ مسجّل سابقًا", description: clean });
      return false;
    }
    updateContent((c) => ({
      ...c,
      students: [...c.students, { id: newMarkId(), name: clean, marks: {} }],
    }));
    return true;
  }

  function addRoster() {
    const names = parseRoster(rosterText);
    if (names.length === 0) {
      push({ tone: "warning", title: "الصق الأسماء أولًا", description: "سطر لكل تلميذ" });
      return;
    }
    const existing = new Set(content.students.map((s) => s.name));
    const fresh = names.filter((n) => !existing.has(n));
    const skipped = names.length - fresh.length;
    updateContent((c) => ({
      ...c,
      students: [
        ...c.students,
        ...fresh.map((name) => ({ id: newMarkId(), name, marks: {} as Record<string, number> })),
      ],
    }));
    setRosterText("");
    push({
      tone: "success",
      title: `أُضيف ${fresh.length} تلميذًا ✓`,
      description: skipped > 0 ? `تخطّينا ${skipped} اسمًا مكررًا` : undefined,
    });
  }

  /** إضافة دفعية (من لصق أو استيراد) مع تجاهل المكرر */
  function addStudentsBatch(names: string[]) {
    if (names.length === 0) return 0;
    const existing = new Set(content.students.map((st) => st.name));
    const fresh = names
      .map((n) => n.trim().replace(/\s+/g, " "))
      .filter((n) => n.length >= 2 && !existing.has(n));
    if (fresh.length === 0) return 0;
    updateContent((c) => ({
      ...c,
      students: [
        ...c.students,
        ...fresh.map((name) => ({ id: newMarkId(), name, marks: {} as Record<string, number> })),
      ],
    }));
    return fresh.length;
  }

  /** استيراد قائمة القسم من ملف الرقمنة (Excel/CSV) */
  async function importRosterFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await api<{ names: string[]; matched: string; total: number }>(
        "/api/parse/roster",
        { method: "POST", body: form },
      );
      const added = addStudentsBatch(res.names);
      const skipped = res.total - added;
      push({
        tone: added > 0 ? "success" : "warning",
        title:
          added > 0
            ? `استُورد ${added} تلميذًا من ملف الرقمنة ✓`
            : "لا جديد — الأسماء كلها مسجلة مسبقًا",
        description:
          skipped > 0
            ? `تخطّينا ${skipped} اسمًا (مكرر أو موجود مسبقًا)`
            : `${file.name}`,
      });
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

  function removeStudent(id: string, name: string) {
    if (!window.confirm(`حذف «${name}» ونقاطه من الدفتر؟`)) return;
    updateContent((c) => ({ ...c, students: c.students.filter((s) => s.id !== id) }));
  }

  function renameStudent(id: string, name: string) {
    const clean = name.replace(/\s+/g, " ");
    updateContent((c) => ({
      ...c,
      students: c.students.map((s) => (s.id === id ? { ...s, name: clean } : s)),
    }));
  }

  /** الفروض وحدها قابلة للتكرار — الأعمدة الرسمية الأخرى عمود واحد */
  function addDevoirColumn() {
    updateContent((c) => {
      const count = c.columns.filter((col) => col.kind === "devoir").length;
      if (count >= 12) return c;
      return {
        ...c,
        columns: [...c.columns, { id: newMarkId(), kind: "devoir", label: nextColumnLabel("devoir", count) }],
      };
    });
  }

  function removeColumn(colId: string, label: string) {
    if (!window.confirm(`حذف عمود «${label}» وكل نقاطه؟`)) return;
    updateContent((c) => ({
      ...c,
      columns: c.columns.filter((col) => col.id !== colId),
      students: c.students.map((s) => {
        const marks = { ...s.marks };
        delete marks[colId];
        return { ...s, marks };
      }),
    }));
  }

  function renameColumn(colId: string, label: string) {
    if (!label.trim()) return;
    updateContent((c) => ({
      ...c,
      columns: c.columns.map((col) => (col.id === colId ? { ...col, label: label.trim() } : col)),
    }));
  }

  async function deleteGradebook() {
    if (!window.confirm(`حذف دفتر «${meta.className}» نهائيًا؟`)) return;
    try {
      await api(`/api/gradebooks/${params.id}`, { method: "DELETE" });
      push({ tone: "success", title: "حُذف الدفتر" });
      router.push("/gradebook");
    } catch {
      push({ tone: "error", title: "تعذّر الحذف" });
    }
  }

  async function printSheet() {
    await flush();
    window.open(`/print/gradebook/${params.id}`, "_blank");
  }

  /* ── الحسابات ── */
  const disciplineCols = content.columns.filter((c) => c.kind === "discipline");
  const toolsCols = content.columns.filter((c) => c.kind === "tools");
  const participationCols = content.columns.filter((c) => c.kind === "participation");
  const homeworkCols = content.columns.filter((c) => c.kind === "homework");
  const devoirCols = content.columns.filter((c) => c.kind === "devoir");
  const examCols = content.columns.filter((c) => c.kind === "assessment");
  const colAvg = (colId: string) => {
    const vals = content.students
      .map((s) => s.marks[colId])
      .filter((v): v is number => typeof v === "number");
    return vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const continuousAvg = () => {
    const vals = content.students
      .map((s) => continuousScore(s, content.columns))
      .filter((v): v is number => v !== null);
    return vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const fmt = (v: number | null) => (v === null ? "—" : String(v));

  /* ═══ العرض ═══ */
  if (status === "loading") {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-3 p-16 text-brand-800">
          <Loader2 className="size-6 animate-spin" aria-hidden />
          جارٍ فتح الدفتر…
        </CardContent>
      </Card>
    );
  }

  if (status === "notfound") {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <p className="text-sm font-bold text-ink-700">دفتر التنقيط غير موجود أو محذوف.</p>
          <Link href="/gradebook" className="mt-3 inline-block">
            <Button variant="outline" >
              <ArrowRight className="size-4" aria-hidden />
              عودة إلى الأقسام
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (status === "missing") {
    return (
      <Card className="border-amber-300 bg-amber-50">
        <CardContent className="p-6">
          <h2 className="text-base font-bold text-amber-900">خطوة واحدة فقط لتفعيل الدفتر</h2>
          <ol className="mt-2 space-y-1 text-sm text-amber-900">
            <li>1. افتح supabase.com ← مشروعك</li>
            <li>2. «SQL Editor» ← «New query»</li>
            <li>3. الصق السكربت واضغط «Run» ثم حدّث هذه الصفحة</li>
          </ol>
          <textarea
            readOnly
            dir="ltr"
            rows={10}
            value={GRADEBOOKS_MIGRATION_SQL}
            className="mt-3 w-full rounded-xl border border-amber-300 bg-white p-3 font-mono text-xs"
            onFocus={(e) => e.currentTarget.select()}
          />
          <Link href="/gradebook" className="mt-3 inline-block">
            <Button variant="outline" >
              <ArrowRight className="size-4" aria-hidden />
              عودة
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* الترويسة + أدوات */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link href="/gradebook" className="rounded-lg p-1.5 text-ink-500 hover:bg-white hover:text-brand-700" title="الأقسام">
              <ArrowRight className="size-5" aria-hidden />
            </Link>
            <h1 className="flex items-center gap-2 text-xl font-bold text-ink-900">
              <NotebookPen className="size-6 text-brand-700" aria-hidden />
              دفتر التنقيط
            </h1>
            <Badge tone="sand">{LEVEL_LABELS[meta.level] ?? meta.level}</Badge>
            <Badge tone="amber">{SEMESTER_LABELS[meta.semester] ?? meta.semester}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* مؤشر الحفظ */}
            <span className="flex items-center gap-1.5 text-xs font-bold text-ink-500">
              {saveState === "saving" ? (
                <>
                  <Cloud className="size-4 animate-pulse text-brand-600" aria-hidden />
                  يُحفظ…
                </>
              ) : saveState === "saved" ? (
                <>
                  <Check className="size-4 text-emerald-600" aria-hidden />
                  محفوظ
                </>
              ) : saveState === "error" ? (
                <>
                  <CloudOff className="size-4 text-red-500" aria-hidden />
                  غير محفوظ — أعد المحاولة
                </>
              ) : (
                <>
                  <Save className="size-4 text-ink-300" aria-hidden />
                  حفظ تلقائي
                </>
              )}
            </span>
            <Button variant="outline"  onClick={printSheet}>
              <Printer className="size-3.5" aria-hidden />
              طباعة الدفتر
            </Button>
            <Button
              variant="outline"
              title="ورقة تُصوَّر بالهاتف وتُقرأ بصريًا"
              onClick={() => window.open(`/omr/${params.id}`, "_self")}
            >
              <Camera className="size-3.5" aria-hidden />
              قارئ الأوراق
            </Button>
            <Button
              variant="outline"
              title="بطاقات ذاكرة القسم لأستاذ السنة التالية"
              onClick={() => window.open(`/print/class_handover/${params.id}`, "_blank")}
            >
              <NotebookPen className="size-3.5" aria-hidden />
              بطاقة التسليم
            </Button>
            <Button
              variant="outline"
              
              onClick={() => window.open(`/api/gradebooks/${params.id}/export`, "_blank")}
            >
              <FileSpreadsheet className="size-3.5" aria-hidden />
              Excel
            </Button>
            <button
              type="button"
              onClick={() => void deleteGradebook()}
              className="rounded-lg p-2 text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600"
              title="حذف الدفتر"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        </div>

        <p className="mt-3 max-w-4xl text-xs leading-relaxed text-ink-600">
          علامة التقويم المستمر <b>/20 = الانضباط والمواظبة /10 + إنجاز الأنشطة /10</b> وتُحسب
          تلقائيًا، مع <b>الفرض الكتابي /20</b> و<b>التقويم التحصيلي (الاختبار الفصلي) /20</b> —
          المعدلات الفصلية والسنوية تُحسب في الرقمنة الرسمية.
        </p>

        {/* بيانات القسم */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <Label>القسم</Label>
            <Input
              value={meta.className}
              onChange={(e) => {
                setMeta((m) => ({ ...m, className: e.target.value }));
                scheduleSave();
              }}
              placeholder="مثال: 4/1"
            />
          </div>
          <div>
            <Label>المستوى</Label>
            <Select
              value={meta.level}
              onChange={(e) => {
                setMeta((m) => ({ ...m, level: e.target.value }));
                scheduleSave();
              }}
            >
              {gradebookLevels.map((l) => (
                <option key={l} value={l}>
                  {LEVEL_LABELS[l]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>الفصل</Label>
            <Select
              value={String(meta.semester)}
              onChange={(e) => {
                setMeta((m) => ({ ...m, semester: Number(e.target.value) as 1 | 2 | 3 }));
                scheduleSave();
              }}
            >
              <option value="1">الفصل الأول</option>
              <option value="2">الفصل الثاني</option>
              <option value="3">الفصل الثالث</option>
            </Select>
          </div>
        </div>
      </div>

      {/* إدارة التلاميذ والأعمدة */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-52 flex-1">
              <Label>
                <UserPlus className="me-1 inline size-3.5" aria-hidden />
                إضافة تلميذ
              </Label>
              <div className="flex gap-2">
                <Input
                  value={newStudent}
                  onChange={(e) => setNewStudent(e.target.value)}
                  placeholder="اللقب والاسم"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && addStudent(newStudent)) setNewStudent("");
                  }}
                />
                <Button
                  
                  variant="secondary"
                  onClick={() => {
                    if (addStudent(newStudent)) setNewStudent("");
                  }}
                >
                  <Plus className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
            <div>
              <Label>أعمدة الفروض</Label>
              <Button  variant="outline" onClick={addDevoirColumn}>
                <Plus className="size-3.5" aria-hidden />
                فرض إضافي
              </Button>
            </div>
          </div>

          {/* استيراد ملف الرقمنة أو لصق القائمة */}
          <details className="mt-3 rounded-xl border border-sand-200 bg-sand-50 p-3" open={content.students.length === 0}>
            <summary className="cursor-pointer text-xs font-bold text-ink-700">
              <ClipboardList className="me-1 inline size-3.5" aria-hidden />
              إضافة القسم كاملًا: استيراد ملف الرقمنة أو لصق القائمة
            </summary>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept=".pdf,.xlsx,.xls,.csv"
                  className="hidden"
                  onChange={importRosterFile}
                  disabled={importing}
                />
                <span className="inline-flex h-10 items-center gap-2 rounded-xl border border-violet-300 bg-white px-4 text-sm font-bold text-violet-800 hover:bg-violet-50">
                  <FileSpreadsheet className="size-4" aria-hidden />
                  {importing ? "يقرأ الملف…" : "📥 استيراد ملف الرقمنة"}
                </span>
              </label>
              <span className="text-xs text-ink-500">PDF الرسمي أو Excel/CSV — يُقرأ تلقائيًا</span>
            </div>
            <div className="my-2 flex items-center gap-2 text-xs font-bold text-ink-400">
              <span className="h-px flex-1 bg-sand-200" />
              أو يدويًا
              <span className="h-px flex-1 bg-sand-200" />
            </div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <textarea
                rows={4}
                value={rosterText}
                onChange={(e) => setRosterText(e.target.value)}
                placeholder={"بن عيسى محمد\nقاسمي أمينة\nبلحاج سمير"}
                className="flex-1 rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm leading-relaxed"
              />
              <Button  onClick={addRoster} className="self-end">
                إضافة الجميع
              </Button>
            </div>
          </details>
        </CardContent>
      </Card>

      {/* شبكة النقاط */}
      <Card>
        <CardContent className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink-900">
              <Users className="size-5 text-brand-700" aria-hidden />
              {meta.className || "القسم"} — {content.students.length} تلميذ
            </h2>
            <p className="text-xs font-bold text-ink-500">
              التقويم المستمر /20 = الانضباط والمواظبة /10 + إنجاز الأنشطة /10
            </p>
          </div>

          <div className="max-h-[70vh] overflow-auto rounded-xl border border-sand-200">
            <table className="table-sticky w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-sand-300 text-xs">
                  <th rowSpan={2} className="w-10 p-2 text-center font-bold text-ink-500">الرقم</th>
                  <th rowSpan={2} className="sticky-name corner-sticky min-w-40 p-2 text-start font-bold">الاسم واللقب</th>
                  <th
                    colSpan={Math.max(1, disciplineCols.length + toolsCols.length)}
                    className="border-b border-brand-200 p-2 text-center font-bold text-brand-800"
                  >
                    الانضباط والمواظبة /10
                  </th>
                  <th
                    colSpan={Math.max(1, participationCols.length + homeworkCols.length)}
                    className="border-b border-brand-200 p-2 text-center font-bold text-brand-800"
                  >
                    إنجاز الأنشطة /10
                  </th>
                  <th rowSpan={2} className="bg-brand-50 p-2 text-center font-bold text-brand-900">
                    التقويم المستمر /20
                  </th>
                  <th
                    colSpan={Math.max(1, devoirCols.length)}
                    className="border-b border-amber-300 p-2 text-center font-bold text-amber-800"
                  >
                    الفروض /20
                  </th>
                  <th
                    colSpan={Math.max(1, examCols.length)}
                    className="border-b border-violet-300 p-2 text-center font-bold text-violet-800"
                  >
                    التقويم التحصيلي /20
                  </th>
                  <th rowSpan={2} className="min-w-28 p-2 text-center font-bold text-ink-600">
                    ملاحظات نوعية
                  </th>
                </tr>
                <tr className="border-b-2 border-sand-300 text-xs">
                  {renderColumnHeads(disciplineCols, "continuous")}
                  {renderColumnHeads(toolsCols, "continuous")}
                  {renderColumnHeads(participationCols, "continuous")}
                  {renderColumnHeads(homeworkCols, "continuous")}
                  {renderColumnHeads(devoirCols, "devoir")}
                  {renderColumnHeads(examCols, "exam")}
                </tr>
              </thead>
              <tbody>
                {content.students.length === 0 ? (
                  <tr>
                    <td colSpan={4 + content.columns.length} className="p-8 text-center text-sm text-ink-400">
                      لا تلاميذ بعد — أضفهم فرادى أو الصق القائمة كاملة من الأعلى
                    </td>
                  </tr>
                ) : (
                  content.students.map((student, i) => {
                    const continuous = continuousScore(student, content.columns);
                    return (
                      <tr key={student.id} className="border-b border-sand-100 hover:bg-sand-50/60">
                        <td className="p-1 text-center text-xs text-ink-400">{i + 1}</td>
                        <td className="sticky-name p-1">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedStudentId(student.id)}
                              className="min-w-0 flex-1 truncate rounded-lg px-2 py-2 text-start text-sm font-bold text-ink-900 hover:bg-brand-50"
                              title="بطاقة التلميذ — انقر للقراءة التربوية"
                            >
                              {student.name}
                            </button>
                            <input
                              value={student.name}
                              onChange={(e) => renameStudent(student.id, e.target.value)}
                              className="hidden min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm font-bold text-ink-900 outline-none hover:border-sand-300 focus:border-brand-500 focus:bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => removeStudent(student.id, student.name)}
                              className="rounded-md p-1.5 text-ink-300 hover:bg-red-50 hover:text-red-500"
                              title="حذف التلميذ"
                            >
                              <X className="size-3.5" aria-hidden />
                            </button>
                          </div>
                        </td>
                        {renderMarkCells(student, disciplineCols, "continuous")}
                        {renderMarkCells(student, toolsCols, "continuous")}
                        {renderMarkCells(student, participationCols, "continuous")}
                        {renderMarkCells(student, homeworkCols, "continuous")}
                        {/* التقويم المستمر — محسوبة وملونة */}
                        <td className="p-1 text-center">
                          <span
                            className={`inline-flex h-9 min-w-14 items-center justify-center rounded-lg px-2 text-sm font-bold ${
                              continuous === null
                                ? "bg-sand-50 text-ink-300"
                                : continuous >= 15
                                  ? "bg-emerald-600 text-white"
                                  : continuous >= 10
                                    ? "bg-amber-500 text-white"
                                    : "bg-red-500 text-white"
                            }`}
                          >
                            {continuous === null ? "—" : continuous}
                          </span>
                          {continuous !== null && continuous >= 16 ? (
                            <span className="absolute -mt-9 ms-1 text-xs" title="متفوق">🌟</span>
                          ) : continuous !== null && continuous < 8 ? (
                            <span className="absolute -mt-9 ms-1 text-xs" title="يحتاج دعمًا">⚠️</span>
                          ) : null}
                        </td>
                        {/* الفروض — قابلة للكتابة مع تلوين الأداء */}
                        {renderMarkCells(student, devoirCols, "devoir")}
                        {renderMarkCells(student, examCols, "exam")}
                        <td className="p-1">
                          <input
                            value={student.note ?? ""}
                            onChange={(e) => setNote(student.id, e.target.value)}
                            placeholder="ملاحظة…"
                            title="ملاحظة نوعية (دفتر المراسلة)"
                            className="w-28 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-xs text-ink-700 outline-none placeholder:text-ink-300 hover:border-sand-300 focus:border-brand-500 focus:bg-white"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {content.students.length > 0 ? (
                <tfoot>
                  <tr className="border-t-2 border-sand-300 bg-sand-50 text-xs font-bold text-ink-800">
                    <td colSpan={2} className="sticky-name p-2 text-start">معدل القسم</td>
                    {[...disciplineCols, ...toolsCols, ...participationCols, ...homeworkCols].map((c) => (
                      <td key={`fc-${c.id}`} className="p-2 text-center">{fmt(colAvg(c.id))}</td>
                    ))}
                    <td className="bg-brand-100 p-2 text-center text-brand-900">
                      {fmt(continuousAvg())}
                    </td>
                    {devoirCols.map((c) => (
                      <td key={`fd-${c.id}`} className="p-2 text-center">{fmt(colAvg(c.id))}</td>
                    ))}
                    {examCols.map((c) => (
                      <td key={`fe-${c.id}`} className="p-2 text-center">{fmt(colAvg(c.id))}</td>
                    ))}
                    <td className="p-2" />
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-ink-500">
            💡 اكتب النقطة داخل الخانة ثم اضغط Enter أو انقر خارجها — تُحفظ تلقائيًا،
            وعمود التقويم المستمر يُحسب فورًا. يمكنك تعديل عنوان عمود الفرض بالنقر عليه،
            وحذفه بعلامة ×. الملاحظات النوعية تظهر في الطباعة لدفتر المراسلة.
          </p>
        </CardContent>
      </Card>

      {/* ═══ الاستيفائي الشهري للتقويم المستمر ═══ */}
      <Card className="border-violet-200">
        <CardContent className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink-900">
              <CalendarClock className="size-5 text-violet-700" aria-hidden />
              الاستيفائي الشهري للتقويم المستمر
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {(SEMESTER_MONTHS[meta.semester] ?? SEMESTER_MONTHS[1]!).map((m) => {
                const key = monthKeyFor(meta.semester, m.key);
                const has = Object.keys(content.months?.[key]?.entries ?? {}).length > 0;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMonthNum(m.key)}
                    className={`rounded-full px-3.5 py-2.5 text-xs font-bold transition-colors ${
                      monthNum === m.key
                        ? "bg-violet-700 text-white"
                        : has
                          ? "bg-violet-100 text-violet-800 hover:bg-violet-200"
                          : "bg-sand-100 text-ink-600 hover:bg-sand-200"
                    }`}
                    title={has ? "شهر مُعبّأ" : "شهر فارغ"}
                  >
                    {has ? "● " : ""}
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mb-3 text-xs leading-relaxed text-ink-500">
            تقييم الشهر بالانضباط والمواظبة /10 وإنجاز الأنشطة /10 — تقويم الشهر /20 يُحسب
            فورًا. عند نهاية الشهر اطبع الاستيفائي للتوقيع، وإن رغت اعتمد علامته كعلامة
            الفصل الرسمية.
          </p>

          {content.students.length === 0 ? (
            <p className="rounded-xl border border-dashed border-sand-300 p-6 text-center text-sm text-ink-400">
              أضف تلاميذ القسم أولًا من الأعلى
            </p>
          ) : (
            <div className="max-h-[60vh] overflow-auto rounded-xl border border-sand-200">
              <table className="table-sticky w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-sand-300 text-xs">
                    <th className="w-10 p-2 text-center font-bold text-ink-500">الرقم</th>
                    <th className="sticky-name corner-sticky min-w-40 p-2 text-start font-bold">الاسم واللقب</th>
                    <th className="p-2 text-center font-bold text-violet-800">الانضباط /5</th>
                    <th className="p-2 text-center font-bold text-violet-800">الأدوات /5</th>
                    <th className="p-2 text-center font-bold text-violet-800">المشاركة /5</th>
                    <th className="p-2 text-center font-bold text-violet-800">الواجبات /5</th>
                    <th className="bg-violet-50 p-2 text-center font-bold text-violet-900">تقويم الشهر /20</th>
                    <th className="min-w-28 p-2 text-center font-bold text-ink-600">ملاحظة الشهر</th>
                  </tr>
                </thead>
                <tbody>
                  {content.students.map((student, i) => {
                    const entry = content.months?.[monthKey]?.entries?.[student.id];
                    const continuous = monthlyContinuous(entry);
                    const monthlyCells: [MonthlyEntryFields, number][] = [
                      ["discipline", 5],
                      ["tools", 5],
                      ["participation", 5],
                      ["homework", 5],
                    ];
                    return (
                      <tr key={student.id} className="border-b border-sand-100 hover:bg-sand-50/60">
                        <td className="p-1 text-center text-xs text-ink-400">{i + 1}</td>
                        <td className="sticky-name p-1 px-2 text-sm font-bold text-ink-900">{student.name}</td>
                        {monthlyCells.map(([field, max]) => (
                          <td key={field} className="p-1 text-center">
                            <MarkCell
                              value={entry?.[field]}
                              max={max}
                              tone="continuous"
                              onCommit={(v) => setMonthlyField(student.id, field, v)}
                            />
                          </td>
                        ))}
                        <td className="p-1 text-center">
                          <span
                            className={`inline-flex h-9 min-w-14 items-center justify-center rounded-lg px-2 text-sm font-bold ${
                              continuous === null ? "bg-sand-50 text-ink-300" : "bg-violet-700 text-white"
                            }`}
                          >
                            {continuous === null ? "—" : continuous}
                          </span>
                        </td>
                        <td className="p-1">
                          <input
                            value={entry?.note ?? ""}
                            onChange={(e) => setMonthlyNote(student.id, e.target.value)}
                            placeholder="ملاحظة…"
                            className="w-28 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-xs text-ink-700 outline-none placeholder:text-ink-300 hover:border-sand-300 focus:border-violet-400 focus:bg-white"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {content.students.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                
                onClick={() => window.open(`/print/gradebook/${params.id}?month=${monthKey}`, "_blank")}
              >
                <Printer className="size-3.5" aria-hidden />
                ⬇ استيفائي PDF
              </Button>
              <Button variant="secondary"  onClick={adoptMonthToSemester}>
                <CalendarCheck className="size-3.5" aria-hidden />
                اعتماد الشهر كعلامة الفصل
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
      {/* أدوات القسم اليومية: ذكّرني + الحضور + المقاعد */}
      {content.students.length > 0 ? (
        <GradebookTools
          className={meta.className}
          students={content.students}
          columns={content.columns}
          reminders={content.reminders ?? []}
          attendance={content.attendance ?? {}}
          seating={content.seating ?? { rows: 4, cols: 5, seats: {} }}
          onChange={(patch) => {
            setContent((prev) => ({ ...prev, ...patch }));
            scheduleSave();
          }}
        />
      ) : null}

      {/* بطاقة التلميذ */}
      {selectedStudentId ? (() => {
        const st = content.students.find((x) => x.id === selectedStudentId);
        if (!st) return null;
        return (
          <StudentCard
            student={st}
            columns={content.columns}
            months={content.months ?? {}}
            semester={meta.semester}
            attendance={content.attendance ?? {}}
            className={meta.className}
            onClose={() => setSelectedStudentId(null)}
          />
        );
      })() : null}
    </div>
  );

  /* ── رؤوس الأعمدة (عنوان قابل للتعديل + حذف للأعمدة الإضافية فقط) ── */
  function renderColumnHeads(cols: MarkColumn[], tone: "continuous" | "devoir" | "exam") {
    return cols.map((c) => (
      <ColumnHead
        key={c.id}
        label={c.label}
        tone={tone}
        linked={Boolean(c.assessmentId)}
        onRename={(l) => renameColumn(c.id, l)}
        onRemove={c.kind === "devoir" ? () => removeColumn(c.id, c.label) : undefined}
      />
    ));
  }

  /* ── خانات النقاط ── */
  function renderMarkCells(
    student: GradebookContent["students"][number],
    cols: MarkColumn[],
    tone: "continuous" | "devoir" | "exam",
  ) {
    return cols.map((c) => (
      <td key={c.id} className="p-1 text-center">
        <MarkCell
          value={student.marks[c.id]}
          max={MARK_KIND_MAX[c.kind]}
          tone={tone}
          onCommit={(v) => setMark(student.id, c.id, v)}
        />
      </td>
    ));
  }
}

/* ── رأس عمود: عنوان قابل للتعديل + حذف ── */
function ColumnHead({
  label,
  tone,
  linked,
  onRename,
  onRemove,
}: {
  label: string;
  tone: "continuous" | "devoir" | "exam";
  /** P4.2: مرتبط بتقويم مصدره مساعد التصحيح */
  linked?: boolean;
  onRename?: (label: string) => void;
  onRemove?: () => void;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const shown = draft ?? label;
  return (
    <th className="p-1">
      <div className="flex items-center gap-0.5">
        <input
          value={shown}
          disabled={!onRename}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== null && onRename) onRename(draft);
            setDraft(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          className={`min-w-16 max-w-32 rounded-md border border-transparent bg-transparent px-1.5 py-1.5 text-center text-xs font-bold outline-none hover:border-sand-300 focus:border-brand-500 focus:bg-white ${
            tone === "continuous" ? "text-brand-800" : tone === "devoir" ? "text-amber-800" : "text-violet-800"
          } ${onRename ? "" : "cursor-default"}`}
          title={onRename ? "عدّل عنوان العمود" : undefined}
        />
        {linked ? (
          <span
            className="shrink-0 text-[9px] text-brand-500"
            title="🔗 عمود مرتبط بتقويم مصدره مساعد التصحيح — النتائج جاءت منه"
          >
            🔗
          </span>
        ) : null}
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="rounded-md p-0.5 text-ink-300 hover:bg-red-50 hover:text-red-500"
            title="حذف العمود"
          >
            <X className="size-3" aria-hidden />
          </button>
        ) : null}
      </div>
    </th>
  );
}
