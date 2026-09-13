"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckSquare,
  FileText,
  FileUp,
  Sparkles,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Checkbox, Input, Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { useCurriculum } from "@/hooks/use-curriculum";
import { useQueryClient } from "@tanstack/react-query";
import type { UnitCandidate } from "@/lib/curriculum/types";

interface ExtractResponse {
  document: {
    fileName: string;
    fileType: string;
    pages?: number;
    characters: number;
    durationMs: number;
    warning?: string;
  };
  text: string;
  truncated: boolean;
  candidates: UnitCandidate[];
}

export function CurriculumExtractCard() {
  const { push } = useToast();
  const queryClient = useQueryClient();
  const { data } = useCurriculum();
  const fileRef = React.useRef<HTMLInputElement>(null);

  const [extracting, setExtracting] = React.useState(false);
  const [structuring, setStructuring] = React.useState(false);
  const [result, setResult] = React.useState<ExtractResponse | null>(null);
  const [candidates, setCandidates] = React.useState<UnitCandidate[]>([]);
  const [showText, setShowText] = React.useState(false);
  const [firstPage, setFirstPage] = React.useState("");
  const [lastPage, setLastPage] = React.useState("");

  // تعيينات تُطبق على المحدد عند الاستيراد
  const [cycle, setCycle] = React.useState("");
  const [level, setLevel] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [importing, setImporting] = React.useState(false);

  const curriculum = data?.curriculum;
  const dzSystem = curriculum?.systems.find((s) => s.country === "الجزائر") ?? curriculum?.systems[0];
  const cycles = dzSystem?.cycles ?? [];
  const levels = cycles.find((c) => c.name === cycle)?.levels ?? [];

  async function handleExtract() {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      push({ tone: "warning", title: "اختر ملفًا أولًا (PDF أو ملف Word أو TXT)" });
      return;
    }
    setExtracting(true);
    setResult(null);
    setCandidates([]);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (firstPage) formData.append("firstPage", firstPage);
      if (lastPage) formData.append("lastPage", lastPage);
      const response = await fetch("/api/documents/extract", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const data = (await response.json()) as ExtractResponse & { error?: string };
      if (!response.ok || data.error) {
        throw new Error(data.error ?? "تعذّر الاستخراج.");
      }
      setResult(data);
      setCandidates(data.candidates);
      const checked = data.candidates.filter((c) => c.checked).length;
      push({
        tone: "success",
        title: `استُخرج ${data.candidates.length} مرشحًا (${checked} عالي الثقة)`,
        description: data.document.warning,
      });
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر الاستخراج",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setExtracting(false);
    }
  }

  async function handleStructure() {
    if (!result) return;
    setStructuring(true);
    try {
      const data = await api<{ requiresAI?: boolean; message?: string; bundle?: { units: UnitCandidateLike[] } }>(
        "/api/curriculum/structure",
        {
          method: "POST",
          body: JSON.stringify({
            text: result.text.slice(0, 90_000),
            country: dzSystem?.country ?? "الجزائر",
            cycle: cycle || undefined,
            level: level || undefined,
            subject: subject || undefined,
          }),
        },
      );
      if (data.requiresAI) {
        push({ tone: "info", title: "الهيكلة الذكية", description: data.message });
        return;
      }
      const units = data.bundle?.units ?? [];
      if (units.length === 0) {
        push({ tone: "warning", title: "لم يعثر النموذج على وحدات في النص" });
        return;
      }
      setCandidates(
        units.map((u, i) => ({
          id: `ai-${i}`,
          title: u.title,
          context: `${u.cycle} — ${u.level} — ${u.subject}`,
          domain: u.domain,
          checked: true,
        })),
      );
      push({ tone: "success", title: `هيكل النموذج ${units.length} مقطعًا — راجعها ثم استورد` });
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّرت الهيكلة الذكية",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setStructuring(false);
    }
  }

  async function handleImport() {
    const selected = candidates.filter((c) => c.checked && c.title.trim().length >= 3);
    if (selected.length === 0) {
      push({ tone: "warning", title: "حدد مقطعًا واحدًا على الأقل" });
      return;
    }
    if (!cycle || !level || !subject) {
      push({
        tone: "warning",
        title: "حدد الطور والمستوى والمادة للتعيين الجماعي",
        description: "ستُطبق على كل الوحدات المحددة — أو عدّلها لاحقًا من CSV.",
      });
      return;
    }
    setImporting(true);
    try {
      const csvRows = selected.map((c) =>
        [cycle, level, subject, c.title, c.domain ?? "", ""]
          .map((v) => (v.includes(",") || v.includes('"') ? `"${v.replaceAll('"', '""')}"` : v))
          .join(","),
      );
      const csv = ["الطور,المستوى,المادة,الوحدة,المجال,المقطع", ...csvRows].join("\n");
      const response = await api<{ result: { unitsImported: number; unitsSkipped: number } }>(
        "/api/curriculum/import",
        { method: "POST", body: JSON.stringify({ csv, country: dzSystem?.country ?? "الجزائر" }) },
      );
      push({
        tone: "success",
        title: `استيراد ناجح: ${response.result.unitsImported} مقطعًا`,
        description: `متخطاة (موجودة مسبقًا): ${response.result.unitsSkipped}`,
      });
      await queryClient.invalidateQueries({ queryKey: ["curriculum"] });
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر الاستيراد",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setImporting(false);
    }
  }

  const checkedCount = candidates.filter((c) => c.checked).length;

  return (
    <Card>
      <CardContent className="p-5">
        <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
          <FileUp className="size-5 text-brand-700" aria-hidden />
          استخراج تلقائي من وثيقة (PDF / Word / TXT)
        </h2>
        <p className="mb-4 text-xs text-ink-500">
          ارفع وثيقة المنهاج الرسمي — نستخرج النص ونكشف الوحدات تلقائيًا، وتراجعها وتحددها بنقرة قبل الاستيراد.
          للوثائق الضخمة حدد نطاق صفحات «فهرس الوحدات» لتسريع المعالجة.
        </p>

        {/* الرفع */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-52 flex-1">
            <Label htmlFor="doc-file">الملف</Label>
            <input
              ref={fileRef}
              id="doc-file"
              type="file"
              accept=".pdf,.docx,.txt,.csv,.md"
              className="w-full cursor-pointer rounded-xl border border-sand-300 bg-white p-2 text-sm file:me-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-brand-800"
              aria-label="اختيار ملف الوثيقة"
            />
          </div>
          <div className="w-28">
            <Label htmlFor="firstPage">من صفحة</Label>
            <Input id="firstPage" type="number" min={1} value={firstPage} onChange={(e) => setFirstPage(e.target.value)} />
          </div>
          <div className="w-28">
            <Label htmlFor="lastPage">إلى صفحة</Label>
            <Input id="lastPage" type="number" min={1} value={lastPage} onChange={(e) => setLastPage(e.target.value)} />
          </div>
          <Button onClick={handleExtract} loading={extracting}>
            <FileText className="size-4" aria-hidden />
            استخراج
          </Button>
        </div>

        {/* النتيجة */}
        {result ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-sand-100 p-3 text-xs">
              <Badge tone="default">{result.document.fileName}</Badge>
              {result.document.pages ? <Badge tone="sand">{result.document.pages} صفحة</Badge> : null}
              <Badge tone="sand">{result.document.characters.toLocaleString("ar-DZ")} حرفًا</Badge>
              <Badge tone="sand">{result.document.durationMs / 1000}s</Badge>
              <button
                type="button"
                onClick={() => setShowText((v) => !v)}
                className="ms-auto font-bold text-brand-700 hover:underline"
              >
                {showText ? "إخفاء النص" : "معاينة النص المستخرج"}
              </button>
            </div>

            {result.document.warning ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <AlertTriangle className="size-5 shrink-0" aria-hidden />
                {result.document.warning}
              </div>
            ) : null}

            {showText ? (
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-sand-200 bg-white p-3 text-[11px] leading-relaxed" dir="auto">
                {result.text.slice(0, 3000)}
                {result.truncated ? "\n…(نص أطول من المعروض)" : ""}
              </pre>
            ) : null}

            {/* أدوات المراجعة */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label>الطور (تعيين جماعي)</Label>
                <Select value={cycle} onChange={(e) => { setCycle(e.target.value); setLevel(""); }}>
                  <option value="">اختر…</option>
                  {cycles.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>المستوى</Label>
                <Select value={level} onChange={(e) => setLevel(e.target.value)} disabled={!cycle}>
                  <option value="">اختر…</option>
                  {levels.map((l) => (
                    <option key={l.id} value={l.name}>{l.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>المادة</Label>
                <Input
                  placeholder="اكتب اسم المادة"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-ink-900">
                المرشحون: {candidates.length} — محدد: {checkedCount}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setCandidates((cs) => cs.map((c) => ({ ...c, checked: true })))}>
                  تحديد الكل
                </Button>
                <Button variant="outline" size="sm" onClick={() => setCandidates((cs) => cs.map((c) => ({ ...c, checked: false })))}>
                  إلغاء التحديد
                </Button>
                <Button variant="secondary" size="sm" onClick={handleStructure} loading={structuring}>
                  <Sparkles className="size-3.5" aria-hidden />
                  هيكلة بالذكاء الاصطناعي
                </Button>
                <Button size="sm" onClick={handleImport} loading={importing}>
                  استيراد المحدد ({checkedCount})
                </Button>
              </div>
            </div>

            {/* جدول المراجعة */}
            <div className="max-h-96 space-y-1.5 overflow-y-auto pe-1">
              {candidates.length === 0 ? (
                <p className="rounded-xl border border-dashed border-sand-300 p-4 text-center text-sm text-ink-500">
                  لم يُكتشف مرشحون — عاين النص أعلاه وأدخل الوحدات يدويًا من تبويب CSV.
                </p>
              ) : (
                candidates.map((candidate, i) => (
                  <div
                    key={candidate.id}
                    className={`flex items-center gap-2 rounded-xl border p-2 transition-colors ${
                      candidate.checked ? "border-brand-300 bg-brand-50/50" : "border-sand-200 bg-white"
                    }`}
                  >
                    <Checkbox
                      checked={candidate.checked}
                      onChange={(e) =>
                        setCandidates((cs) => cs.map((c, j) => (j === i ? { ...c, checked: e.target.checked } : c)))
                      }
                      aria-label={`تحديد ${candidate.title}`}
                    />
                    <div className="min-w-0 flex-1">
                      <Input
                        className="h-9 text-sm"
                        value={candidate.title}
                        onChange={(e) =>
                          setCandidates((cs) => cs.map((c, j) => (j === i ? { ...c, title: e.target.value } : c)))
                        }
                        aria-label="عنوان المقطع"
                      />
                      {candidate.context ? (
                        <p className="mt-0.5 truncate text-[10px] text-ink-500" dir="auto">{candidate.context}</p>
                      ) : null}
                    </div>
                    {candidate.domain ? <Badge tone="sand">{candidate.domain}</Badge> : null}
                    <button
                      type="button"
                      onClick={() => setCandidates((cs) => cs.filter((_, j) => j !== i))}
                      className="rounded-lg p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600"
                      aria-label={`حذف ${candidate.title} من القائمة`}
                    >
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>
            <p className="text-[11px] text-ink-500">
              <CheckSquare className="me-1 inline size-3.5" aria-hidden />
              عدّل أي عنوان قبل الاستيراد — الصفوف المحددة فقط ستُستورد، والوكالة تُخزَّن كمجال تلقائيًا.
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

interface UnitCandidateLike {
  title: string;
  cycle?: string;
  level?: string;
  subject?: string;
  domain?: string;
}
