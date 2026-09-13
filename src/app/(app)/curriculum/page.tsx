"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CheckCircle2,
  Database,
  FileJson,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  Upload,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, Separator, Skeleton } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/form-controls";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { CSV_TEMPLATE, JSON_TEMPLATE } from "@/lib/curriculum/import";
import { CurriculumExtractCard } from "@/components/curriculum/extract-card";
import type { CurriculumSnapshot, CurriculumImportResult } from "@/lib/data/types";

type ImportMode = "csv" | "json";

export default function CurriculumPage() {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [mode, setMode] = React.useState<ImportMode>("csv");
  const [csvText, setCsvText] = React.useState("");
  const [jsonText, setJsonText] = React.useState("");
  const [country, setCountry] = React.useState("الجزائر");
  const [systemName, setSystemName] = React.useState("");
  const [importing, setImporting] = React.useState(false);
  const [lastResult, setLastResult] = React.useState<CurriculumImportResult | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["curriculum"],
    queryFn: () => api<{ curriculum: CurriculumSnapshot }>("/api/curriculum"),
  });
  const curriculum = data?.curriculum;

  async function handleImport() {
    setImporting(true);
    setLastResult(null);
    try {
      const payload: Record<string, unknown> = { country };
      if (systemName.trim()) payload.systemName = systemName.trim();
      if (mode === "csv") {
        if (!csvText.trim()) {
          push({ tone: "warning", title: "الصق بيانات CSV أو ارفع ملفًا أولًا" });
          setImporting(false);
          return;
        }
        payload.csv = csvText;
      } else {
        const parsed = JSON.parse(jsonText);
        payload.bundle = parsed;
      }
      const result = await api<{ result: CurriculumImportResult }>("/api/curriculum/import", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setLastResult(result.result);
      push({
        tone: "success",
        title: "تم الاستيراد بنجاح ✅",
        description: `${result.result.unitsImported} مقطعًا جديدًا`,
      });
      await queryClient.invalidateQueries({ queryKey: ["curriculum"] });
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر الاستيراد",
        description: err instanceof Error ? err.message : "تحقق من الصيغة وأعد المحاولة.",
      });
    } finally {
      setImporting(false);
    }
  }

  function downloadTemplate(kind: "csv" | "json") {
    const content = kind === "csv"
      ? "\uFEFF" + CSV_TEMPLATE // BOM ليعرض Excel العربية صحيحة
      : JSON.stringify(JSON_TEMPLATE, null, 2);
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = kind === "csv" ? "nibras-curriculum-template.csv" : "nibras-curriculum-template.json";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  function onFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      if (file.name.endsWith(".json")) {
        setMode("json");
        setJsonText(text);
      } else {
        setMode("csv");
        setCsvText(text);
      }
    };
    reader.readAsText(file, "utf-8");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-ink-900 md:text-3xl">المناهج الدراسية</h1>
        <p className="mt-1 text-sm text-ink-500">
          استورد المناهج الرسمية (CSV من Excel أو JSON) — البنية data-driven جاهزة لأي نظام عربي
        </p>
      </div>

      {/* الهيكل الحالي */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-base font-black text-ink-900">
            <Database className="size-5 text-brand-700" aria-hidden />
            الهيكل الحالي
          </h2>
          {isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <div className="space-y-4">
              {(curriculum?.systems ?? []).map((system) => {
                const systemUnits = curriculum?.units.filter((u) => u.systemId === system.id) ?? [];
                const officialUnits = systemUnits.filter((u) => !u.isDemo).length;
                return (
                  <div key={system.id} className="rounded-xl border border-sand-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="size-5 text-brand-700" aria-hidden />
                        <div>
                          <p className="text-sm font-bold text-ink-900">{system.name}</p>
                          <p className="text-xs text-ink-500">
                            {system.country} — {system.cycles.length} أطوار، {system.subjects.length} مادة، {systemUnits.length} مقطعًا
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <Badge tone={system.isDemo ? "amber" : "default"}>
                          {system.isDemo ? "بيانات تجريبية" : "رسمي"}
                        </Badge>
                        {officialUnits > 0 ? <Badge tone="default">{officialUnits} مقطعًا رسميًا</Badge> : null}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {system.cycles.map((cycle) => (
                        <Badge key={cycle.id} tone="sand">
                          {cycle.name} ({cycle.levels.length} مستويات)
                        </Badge>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* الاستيراد */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
            <Upload className="size-5 text-brand-700" aria-hidden />
            استيراد مناهج
          </h2>
          <p className="mb-4 text-xs text-ink-500">
            صف واحد لكل مقطع في CSV — الأعمدة: الطور، المستوى، المادة، الوحدة (= المقطع) + المجال والمقطع التعلمي اختياريًا.
            المستويات والمواد تُستنتج تلقائيًا، والوحدات الموجودة تُتخطى بلا تكرار.
          </p>

          <Tabs
            tabs={[
              { value: "csv", label: "CSV / Excel", icon: <FileSpreadsheet className="size-4" aria-hidden /> },
              { value: "json", label: "JSON", icon: <FileJson className="size-4" aria-hidden /> },
            ]}
            value={mode}
            onValueChange={(v) => setMode(v as ImportMode)}
            className="mb-4"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="country">الدولة</Label>
              <Input id="country" value={country} onChange={(e) => setCountry(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="sysname">اسم النظام (اختياري)</Label>
              <Input
                id="sysname"
                placeholder="مثال: النظام التعليمي الجزائري — نسخة 2026"
                value={systemName}
                onChange={(e) => setSystemName(e.target.value)}
              />
            </div>
          </div>

          {mode === "csv" ? (
            <div className="mt-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <Label>بيانات CSV (الصقها أو ارفع ملفًا)</Label>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => downloadTemplate("csv")}>
                    <FileSpreadsheet className="size-3.5" aria-hidden />
                    تحميل القالب
                  </Button>
                  <label className="inline-flex">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.txt,.json"
                      onChange={onFileUpload}
                      className="hidden"
                      aria-label="رفع ملف مناهج"
                    />
                    <Button variant="secondary" size="sm" type="button" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="size-3.5" aria-hidden />
                      رفع ملف
                    </Button>
                  </label>
                </div>
              </div>
              <Textarea
                rows={8}
                dir="ltr"
                className="font-mono text-xs"
                placeholder={"الطور,المستوى,المادة,المقطع,المجال,الدرس\nالتعليم المتوسط,السنة الأولى متوسط,اللغة العربية,المقطع الأول,القراءة,المقطع الأول"}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
              />
            </div>
          ) : (
            <div className="mt-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <Label>حزمة JSON</Label>
                <Button variant="outline" size="sm" onClick={() => downloadTemplate("json")}>
                  <FileJson className="size-3.5" aria-hidden />
                  تحميل مثال
                </Button>
              </div>
              <Textarea
                rows={10}
                dir="ltr"
                className="font-mono text-xs"
                placeholder='{"system": {...}, "units": [...]}'
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
              />
            </div>
          )}

          <div className="mt-4 flex justify-end">
            <Button size="lg" loading={importing} onClick={handleImport}>
              <Upload className="size-4" aria-hidden />
              استيراد الآن
            </Button>
          </div>

          {lastResult ? (
            <>
              <Separator className="my-4" />
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                  <CheckCircle2 className="size-5" aria-hidden />
                  نتيجة الاستيراد
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-5">
                  <div className="rounded-lg bg-white p-2">
                    <p className="text-lg font-black text-emerald-700">{lastResult.unitsImported}</p>
                    <p className="text-ink-500">مقطع جديد</p>
                  </div>
                  <div className="rounded-lg bg-white p-2">
                    <p className="text-lg font-black text-ink-900">{lastResult.unitsSkipped}</p>
                    <p className="text-ink-500">متخطاة (موجودة)</p>
                  </div>
                  <div className="rounded-lg bg-white p-2">
                    <p className="text-lg font-black text-ink-900">{lastResult.levelsCreated}</p>
                    <p className="text-ink-500">مستوى جديد</p>
                  </div>
                  <div className="rounded-lg bg-white p-2">
                    <p className="text-lg font-black text-ink-900">{lastResult.subjectsCreated}</p>
                    <p className="text-ink-500">مادة جديدة</p>
                  </div>
                  <div className="rounded-lg bg-white p-2">
                    <p className="text-lg font-black text-ink-900">{lastResult.systemCreated ? "نعم" : "لا"}</p>
                    <p className="text-ink-500">نظام جديد</p>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      {/* الاستخراج التلقائي من وثيقة */}
      <CurriculumExtractCard />

      {/* دليل سريع */}
      <Card>
        <CardContent className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-black text-ink-900">
            <BookOpen className="size-5 text-brand-700" aria-hidden />
            كيف أحضّر البيانات من الملفات الرسمية؟
          </h2>
          <ol className="space-y-2 text-sm leading-relaxed text-ink-700">
            <li className="flex gap-2">
              <Badge tone="default">1</Badge>
              <span>افتح وثيقة المنهاج الرسمي (PDF) أو فهرس الكتاب المدرسي، واستخرج قائمة المقاطع لكل مادة ومستوى.</span>
            </li>
            <li className="flex gap-2">
              <Badge tone="default">2</Badge>
              <span>انقلها إلى جدول Excel/Google Sheets بأعمدة القالب (الطور، المستوى، المادة، المقطع، المجال، المقطع) — صف واحد لكل مقطع.</span>
            </li>
            <li className="flex gap-2">
              <Badge tone="default">3</Badge>
              <span>صدّر CSV (بترميز UTF-8) ثم ارفعه هنا، أو الصق المحتوى مباشرة.</span>
            </li>
            <li className="flex gap-2">
              <Badge tone="default">4</Badge>
              <span>بعد الاستيراد تظهر الوحدات فورًا في معالج التوليد عند اختيار الدولة والطور والمستوى والمادة.</span>
            </li>
          </ol>
          <p className="mt-3 rounded-xl bg-sand-100 p-3 text-xs leading-relaxed text-ink-500">
            الدليل التفصيلي بالمصادر الرسمية وصيغ الملفات وأفضل الممارسات:
            {" "}
            <code className="font-mono">docs/CURRICULUM-GUIDE.md</code>
            {" "}
            <Layers className="inline size-3.5" aria-hidden />
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
