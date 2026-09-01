"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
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
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { GRADEBOOKS_MIGRATION_SQL } from "@/data/gradebooks-migration";
import {
  gradebookLevels,
  LEVEL_LABELS,
  SEMESTER_LABELS,
  newMarkId,
  nextColumnLabel,
  parseRoster,
  round2,
  studentAverages,
  type GradebookContent,
  type MarkKind,
} from "@/schemas/gradebook";

/* ============================================================
 * دفتر التنقيط — شبكة النقاط لقسم واحد
 * أعمدة التقويم المستمر + أعمدة الفروض + المعدلات
 * حفظ تلقائي مؤجّل + طباعة ورقة رسمية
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
  tone,
  onCommit,
}: {
  value: number | undefined;
  tone: "continu" | "devoir";
  onCommit: (v: number | null) => void;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const shown = draft !== null ? draft : value === undefined ? "" : String(value);
  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      max={20}
      step={0.25}
      title="نقطة من 20"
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
          if (!Number.isNaN(n)) onCommit(Math.min(20, Math.max(0, Math.round(n * 4) / 4)));
        }
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className={`h-9 w-14 rounded-lg border text-center text-sm font-bold outline-none transition-colors focus:border-brand-500 focus:ring-2 focus:ring-brand-200 ${
        value === undefined
          ? "border-transparent bg-transparent text-ink-300 hover:border-sand-300 hover:bg-sand-50"
          : tone === "continu"
            ? "border-sand-300 bg-white text-ink-900"
            : "border-amber-200 bg-amber-50/60 text-ink-900"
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
  const [content, setContent] = React.useState<GradebookContent>({ columns: [], students: [] });
  const [saveState, setSaveState] = React.useState<SaveState>("idle");
  const [newStudent, setNewStudent] = React.useState("");
  const [rosterText, setRosterText] = React.useState("");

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
        });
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

  function addColumn(kind: MarkKind) {
    updateContent((c) => {
      const count = c.columns.filter((col) => col.kind === kind).length;
      if (count >= 12) return c;
      return {
        ...c,
        columns: [...c.columns, { id: newMarkId(), kind, label: nextColumnLabel(kind, count) }],
      };
    });
  }

  function removeColumn(colId: string, label: string) {
    if (!window.confirm(`حذف عمود «${label}» وكل نقاطه؟`)) return;
    updateContent((c) => ({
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
  const continu = content.columns.filter((c) => c.kind === "continu");
  const devoirs = content.columns.filter((c) => c.kind === "devoir");
  const rows = content.students.map((s) => ({ student: s, avg: studentAverages(s, content.columns) }));
  const colAvg = (colId: string) => {
    const vals = content.students
      .map((s) => s.marks[colId])
      .filter((v): v is number => typeof v === "number");
    return vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const classAvg = (pick: (r: (typeof rows)[number]) => number | null) => {
    const vals = rows.map(pick).filter((v): v is number => v !== null);
    return vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const fmt = (v: number | null) => (v === null ? "—" : String(v));
  const markColor = (v: number | null) =>
    v === null
      ? "text-ink-400"
      : v >= 15
        ? "text-emerald-700"
        : v >= 10
          ? "text-ink-900"
          : "text-red-600";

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
            <Button variant="outline" size="sm">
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
          <h2 className="text-base font-black text-amber-900">خطوة واحدة فقط لتفعيل الدفتر</h2>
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
            className="mt-3 w-full rounded-xl border border-amber-300 bg-white p-3 font-mono text-[10px]"
            onFocus={(e) => e.currentTarget.select()}
          />
          <Link href="/gradebook" className="mt-3 inline-block">
            <Button variant="outline" size="sm">
              <ArrowRight className="size-4" aria-hidden />
              عودة
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const totalCols = 2 + continu.length + devoirs.length + 3;

  return (
    <div className="space-y-4">
      {/* الترويسة + أدوات */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link href="/gradebook" className="rounded-lg p-1.5 text-ink-500 hover:bg-white hover:text-brand-700" title="الأقسام">
              <ArrowRight className="size-5" aria-hidden />
            </Link>
            <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
              <NotebookPen className="size-6 text-brand-700" aria-hidden />
              دفتر التنقيط
            </h1>
            <Badge tone="sand">{LEVEL_LABELS[meta.level] ?? meta.level}</Badge>
            <Badge tone="amber">{SEMESTER_LABELS[meta.semester] ?? meta.semester}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* مؤشر الحفظ */}
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-ink-500">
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
            <Button variant="outline" size="sm" onClick={printSheet}>
              <Printer className="size-3.5" aria-hidden />
              طباعة الورقة الرسمية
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
                  size="sm"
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
              <Label>أعمدة الدفتر</Label>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => addColumn("continu")}>
                  <Plus className="size-3.5" aria-hidden />
                  تقويم مستمر
                </Button>
                <Button size="sm" variant="outline" onClick={() => addColumn("devoir")}>
                  <Plus className="size-3.5" aria-hidden />
                  فرض
                </Button>
              </div>
            </div>
          </div>

          {/* لصق القائمة */}
          <details className="mt-3 rounded-xl border border-sand-200 bg-sand-50 p-3">
            <summary className="cursor-pointer text-xs font-black text-ink-700">
              <ClipboardList className="me-1 inline size-3.5" aria-hidden />
              لصق قائمة التلاميذ دفعة واحدة (سطر لكل تلميذ)
            </summary>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <textarea
                rows={4}
                value={rosterText}
                onChange={(e) => setRosterText(e.target.value)}
                placeholder={"بن عيسى محمد\nقاسمي أمينة\nبلحاج سمير"}
                className="flex-1 rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm leading-relaxed"
              />
              <Button size="sm" onClick={addRoster} className="self-end">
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
            <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
              <Users className="size-5 text-brand-700" aria-hidden />
              {meta.className || "القسم"} — {content.students.length} تلميذ
            </h2>
            <p className="text-[11px] font-bold text-ink-500">
              المعدل الفصلي = (معدل الفروض + معدل التقويم المستمر) ÷ 2
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-gray-300 text-[10px]">
                  <th rowSpan={2} className="w-10 p-2 text-center font-black text-ink-500">الرقم</th>
                  <th rowSpan={2} className="min-w-40 p-2 text-start font-black">اللقب والاسم</th>
                  <th
                    colSpan={Math.max(1, continu.length)}
                    className="border-b border-brand-200 p-2 text-center font-black text-brand-800"
                  >
                    التقويم المستمر
                  </th>
                  <th
                    colSpan={Math.max(1, devoirs.length)}
                    className="border-b border-amber-300 p-2 text-center font-black text-amber-800"
                  >
                    الفروض
                  </th>
                  <th rowSpan={2} className="p-2 text-center font-black text-ink-600">م. التقويم</th>
                  <th rowSpan={2} className="p-2 text-center font-black text-ink-600">م. الفروض</th>
                  <th rowSpan={2} className="bg-amber-50 p-2 text-center font-black text-ink-900">المعدل</th>
                </tr>
                <tr className="border-b-2 border-gray-300 text-[10px]">
                  {(continu.length > 0 ? continu : [null]).map((c, i) => (
                    <ColumnHead
                      key={c?.id ?? `c-empty-${i}`}
                      label={c?.label ?? "—"}
                      onRename={c ? (l) => renameColumn(c.id, l) : undefined}
                      onRemove={c ? () => removeColumn(c.id, c.label) : undefined}
                      tone="continu"
                    />
                  ))}
                  {(devoirs.length > 0 ? devoirs : [null]).map((c, i) => (
                    <ColumnHead
                      key={c?.id ?? `d-empty-${i}`}
                      label={c?.label ?? "—"}
                      onRename={c ? (l) => renameColumn(c.id, l) : undefined}
                      onRemove={c ? () => removeColumn(c.id, c.label) : undefined}
                      tone="devoir"
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {content.students.length === 0 ? (
                  <tr>
                    <td colSpan={totalCols} className="p-8 text-center text-sm text-ink-400">
                      لا تلاميذ بعد — أضفهم فرادى أو الصق القائمة كاملة من الأعلى
                    </td>
                  </tr>
                ) : (
                  rows.map(({ student, avg }, i) => (
                    <tr key={student.id} className="border-b border-gray-100 hover:bg-sand-50/60">
                      <td className="p-1 text-center text-xs text-ink-400">{i + 1}</td>
                      <td className="p-1">
                        <div className="flex items-center gap-1">
                          <input
                            value={student.name}
                            onChange={(e) => renameStudent(student.id, e.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm font-bold text-ink-900 outline-none hover:border-sand-300 focus:border-brand-500 focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => removeStudent(student.id, student.name)}
                            className="rounded-md p-1 text-ink-300 hover:bg-red-50 hover:text-red-500"
                            title="حذف التلميذ"
                          >
                            <X className="size-3.5" aria-hidden />
                          </button>
                        </div>
                      </td>
                      {(continu.length > 0 ? continu : [null]).map((c, j) => (
                        <td key={c?.id ?? `c-${j}`} className="p-1 text-center">
                          {c ? (
                            <MarkCell
                              value={student.marks[c.id]}
                              tone="continu"
                              onCommit={(v) => setMark(student.id, c.id, v)}
                            />
                          ) : (
                            <span className="text-xs text-ink-300">—</span>
                          )}
                        </td>
                      ))}
                      {(devoirs.length > 0 ? devoirs : [null]).map((c, j) => (
                        <td key={c?.id ?? `d-${j}`} className="p-1 text-center">
                          {c ? (
                            <MarkCell
                              value={student.marks[c.id]}
                              tone="devoir"
                              onCommit={(v) => setMark(student.id, c.id, v)}
                            />
                          ) : (
                            <span className="text-xs text-ink-300">—</span>
                          )}
                        </td>
                      ))}
                      <td className="p-1 text-center text-sm font-black text-ink-600">{fmt(avg.continuAvg)}</td>
                      <td className="p-1 text-center text-sm font-black text-ink-600">{fmt(avg.devoirAvg)}</td>
                      <td className="p-1 text-center">
                        <span className={`inline-block min-w-12 rounded-lg bg-amber-50 px-2 py-1 text-sm font-black ${markColor(avg.overall)}`}>
                          {fmt(avg.overall)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {content.students.length > 0 ? (
                <tfoot>
                  <tr className="border-t-2 border-gray-300 bg-sand-50 text-xs font-black text-ink-800">
                    <td colSpan={2} className="p-2 text-start">معدل القسم</td>
                    {(continu.length > 0 ? continu : [null]).map((c, i) => (
                      <td key={`fc-${i}`} className="p-2 text-center">{c ? fmt(colAvg(c.id)) : "—"}</td>
                    ))}
                    {(devoirs.length > 0 ? devoirs : [null]).map((c, i) => (
                      <td key={`fd-${i}`} className="p-2 text-center">{c ? fmt(colAvg(c.id)) : "—"}</td>
                    ))}
                    <td className="p-2 text-center">{fmt(classAvg((r) => r.avg.continuAvg))}</td>
                    <td className="p-2 text-center">{fmt(classAvg((r) => r.avg.devoirAvg))}</td>
                    <td className="bg-amber-100/70 p-2 text-center">{fmt(classAvg((r) => r.avg.overall))}</td>
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>

          {content.columns.length === 0 ? (
            <p className="mt-3 text-xs text-ink-500">
              لا أعمدة — أضف «تقويم مستمر» أو «فرض» من الأزرار أعلاه
            </p>
          ) : (
            <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
              💡 اكتب النقطة داخل الخانة ثم اضغط Enter أو انقر خارجها — تُحفظ تلقائيًا.
              يمكنك تعديل عنوان أي عمود بالنقر عليه، وحذفه بعلامة ×.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* ── رأس عمود: عنوان قابل للتعديل + حذف ── */
function ColumnHead({
  label,
  tone,
  onRename,
  onRemove,
}: {
  label: string;
  tone: "continu" | "devoir";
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
          className={`min-w-16 max-w-32 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-center text-[10px] font-black outline-none hover:border-sand-300 focus:border-brand-500 focus:bg-white ${
            tone === "continu" ? "text-brand-800" : "text-amber-800"
          } ${onRename ? "" : "cursor-default"}`}
          title={onRename ? "عدّل عنوان العمود" : undefined}
        />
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
