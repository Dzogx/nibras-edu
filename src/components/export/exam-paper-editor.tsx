"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, CheckCircle2, Download, Printer, Save, ShieldAlert, SquarePlus, Trash2 } from "lucide-react";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { ExamPaperDocument, type ExamPaperTeacher } from "@/components/export/exam-paper-document";
import { api, ApiClientError } from "@/lib/api-client";
import { assessmentPaperExportUrl, type AssessmentPaperExportFormat } from "@/lib/export/assessment-paper-links";
import { deriveDocumentStatus, isDetectorExamPaper, derivePaperSource, DEMO_PAPER_NOTICE } from "@/lib/document-lifecycle";
import { auditExamInspector } from "@/services/exam-inspector-audit";
import {
  assessmentContentSchema,
  assessmentPaperSettingsSchema,
  questionTypeLabels,
  questionTypes,
  type AssessmentContent,
  type AssessmentPaperSettings,
  type Question,
  type QuestionType,
} from "@/schemas/assessment";
import type { ResourceRecord } from "@/lib/data/types";

type AssessmentResource = ResourceRecord & { content: unknown; title: string; kind: string | null };

function idForQuestion() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 12);
}

function defaultQuestion(type: QuestionType, content: AssessmentContent): Question {
  const first = content.questions[0];
  return {
    id: idForQuestion(),
    type,
    text: "",
    options: type === "mcq" ? [
      { text: "", isCorrect: true },
      { text: "", isCorrect: false },
      { text: "", isCorrect: false },
    ] : [],
    pairs: [],
    orderItems: [],
    correctOrder: [],
    answer: "",
    points: type === "integration" ? 2 : 1,
    bloom: "understand",
    difficulty: "medium",
    subject: first?.subject ?? content.paperSettings?.subject ?? "",
    part: type === "integration" ? 2 : 1,
    ...(type === "integration" ? {
      context: "",
      sources: [],
      instruction: "",
    } : {}),
  } as Question;
}

function sourceText(sources: NonNullable<Question["sources"]>) {
  return sources.map((s) => s.text).join("\n");
}

export function ExamPaperEditor({
  resource,
  teacher,
}: {
  resource: AssessmentResource;
  teacher: ExamPaperTeacher;
}) {
  const router = useRouter();
  const { push } = useToast();
  const initial = React.useMemo(() => assessmentContentSchema.parse(resource.content), [resource.content]);
  const [content, setContent] = React.useState<AssessmentContent>(initial);
  const [savedJson, setSavedJson] = React.useState(() => JSON.stringify(initial));
  const [saving, setSaving] = React.useState(false);
  const [includeAnswerKey, setIncludeAnswerKey] = React.useState(false);
  const previewRef = React.useRef<HTMLDivElement>(null);
  const [estimatedPages, setEstimatedPages] = React.useState(1);
  const dirty = JSON.stringify(content) !== savedJson;
  const settings = React.useMemo(
    () => assessmentPaperSettingsSchema.parse(content.paperSettings ?? {}),
    [content.paperSettings],
  );
  const pointSum = content.questions.reduce((sum, q) => sum + Number(q.points || 0), 0);
  const pointsMatch = Math.abs(pointSum - content.totalPoints) < 0.01;
  const documentStatus = deriveDocumentStatus(content);

  React.useEffect(() => {
    setContent(initial);
    setSavedJson(JSON.stringify(initial));
  }, [initial]);

  React.useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const sheet = previewRef.current?.querySelector<HTMLElement>(".exam-paper");
      if (!sheet) return;
      const printableHeightPx = (297 - 2 * settings.marginsMm) * 96 / 25.4;
      const manualBreaks = sheet.querySelectorAll(".exam-question[style*='page-break-before'], .exam-answer-key").length;
      setEstimatedPages(Math.max(manualBreaks + 1, Math.max(1, Math.round(sheet.scrollHeight / printableHeightPx))));
    });
    return () => cancelAnimationFrame(frame);
  }, [content, settings.marginsMm, includeAnswerKey]);

  function patchSettings(patch: Partial<AssessmentPaperSettings>) {
    const ranges: Partial<Record<keyof AssessmentPaperSettings, [number, number]>> = {
      marginsMm: [8, 25], fontSizePt: [9, 16], lineHeight: [1, 2], sectionSpacingMm: [1, 16], tableBorderPt: [0.25, 2],
    };
    const safePatch = { ...patch };
    for (const [key, value] of Object.entries(safePatch)) {
      const range = ranges[key as keyof AssessmentPaperSettings];
      if (range && typeof value === "number") {
        (safePatch as Record<string, unknown>)[key] = Math.min(range[1], Math.max(range[0], value));
      }
    }
    setContent((prev) => ({
      ...prev,
      paperSettings: { ...assessmentPaperSettingsSchema.parse(prev.paperSettings ?? {}), ...safePatch },
    }));
  }

  function patchQuestion(index: number, patch: Partial<Question>) {
    setContent((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => i === index ? { ...q, ...patch } : q),
    }));
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    setContent((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.questions.length) return prev;
      const questions = [...prev.questions];
      [questions[index], questions[nextIndex]] = [questions[nextIndex]!, questions[index]!];
      return { ...prev, questions };
    });
  }

  function addQuestion(type: QuestionType) {
    setContent((prev) => ({ ...prev, questions: [...prev.questions, defaultQuestion(type, prev)] }));
  }

  function deleteQuestion(index: number) {
    setContent((prev) => prev.questions.length <= 1
      ? prev
      : { ...prev, questions: prev.questions.filter((_, i) => i !== index) });
  }

  function syncTotal() {
    setContent((prev) => ({
      ...prev,
      totalPoints: Number(prev.questions.reduce((sum, q) => sum + Number(q.points || 0), 0).toFixed(2)),
    }));
  }

  async function save(): Promise<boolean> {
    const parsed = assessmentContentSchema.safeParse(content);
    if (!parsed.success) {
      push({ tone: "error", title: "تعذّر الحفظ", description: parsed.error.issues[0]?.message ?? "تحقق من بيانات الورقة." });
      return false;
    }
    setSaving(true);
    try {
      const result = await api<{ resource: AssessmentResource }>(`/api/resources/assessment/${resource.id}`, {
        method: "PATCH",
        body: JSON.stringify({ content: parsed.data }),
      });
      const saved = assessmentContentSchema.parse(result.resource.content);
      setContent(saved);
      setSavedJson(JSON.stringify(saved));
      push({ tone: "success", title: "حُفظت الورقة", description: "المحتوى لم يُعد توليده؛ التعديلات مسجلة كنسخة جديدة." });
      router.refresh();
      return true;
    } catch (error) {
      push({ tone: "error", title: "تعذّر الحفظ", description: error instanceof Error ? error.message : "أعد المحاولة." });
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function approve() {
    if (dirty && !(await save())) return;
    /* أوراق التحصيلي وdetector: الخادم يعيد التحقق ويعيد قائمة القضايا
       (409 NEEDS_REVIEW_ACK)، ولا اعتماد إلا بإقرار الأستاذ بكل قضية بنصّها.
       غيرها يبقى على التأكيد العام القديم. */
    const strictExam =
      content.kind === "exam" &&
      ((content.provenance as { generator?: string } | undefined)?.generator === "semester_exam" ||
        isDetectorExamPaper(content));
    if (!strictExam && documentStatus.status === "needs_review" && !window.confirm("راجعت القضايا المعروضة يدويًا. هل تعتمد هذه النسخة على مسؤوليتك؟")) return;
    try {
      const patchApprove = (extra: Record<string, unknown>) =>
        api<{ resource: AssessmentResource }>(`/api/resources/assessment/${resource.id}`, {
          method: "PATCH",
          body: JSON.stringify({ approve: true, acknowledgeGrounding: !strictExam && documentStatus.status === "needs_review", ...extra }),
        });
      let result: { resource: AssessmentResource };
      try {
        result = await patchApprove({});
      } catch (error) {
        if (!(error instanceof ApiClientError) || error.code !== "NEEDS_REVIEW_ACK") throw error;
        const issues = Array.isArray(error.details?.issues) ? (error.details?.issues as string[]) : [];
        const shown = issues.slice(0, 8).map((issue, n) => `${n + 1}. ${issue}`).join("\n");
        const more = issues.length > 8 ? `\n… و${issues.length - 8} قضايا أخرى` : "";
        if (!window.confirm(`قضايا لم تُعالج بعد:\n${shown}${more}\n\nهل راجعتها كلها واحدةً واحدة وتعتمد هذه النسخة على مسؤوليتك؟`)) return;
        result = await patchApprove({ acknowledgedIssues: issues });
      }
      const approved = assessmentContentSchema.parse(result.resource.content);
      setContent(approved);
      setSavedJson(JSON.stringify(approved));
      push({ tone: "success", title: "اعتمدت الورقة", description: "التصدير النهائي أصبح متاحًا." });
      router.refresh();
    } catch (error) {
      push({ tone: "error", title: "تعذّر اعتماد الورقة", description: error instanceof Error ? error.message : "أعد المحاولة." });
    }
  }

  function exportUrl(format: AssessmentPaperExportFormat) {
    return assessmentPaperExportUrl(format, resource.id, {
      // Saving edits invalidates a prior approval, so request the explicitly marked draft path.
      draft: dirty || content.approval?.status !== "approved",
      includeAnswerKey,
    });
  }

  async function openPrint() {
    const url = exportUrl("pdf");
    if (dirty && !(await save())) return;
    window.location.assign(url);
  }

  async function openPrintTab() {
    // Open synchronously during the click gesture so browsers do not block the tab
    // after the asynchronous save. The PDF route redirects to the real print preview.
    const printTab = window.open("about:blank", "_blank");
    if (!printTab) {
      push({ tone: "error", title: "تعذّر فتح المعاينة", description: "اسمح بفتح نافذة جديدة لعرض صفحات الطباعة." });
      return;
    }
    printTab.opener = null;
    const url = exportUrl("pdf");
    if (dirty && !(await save())) {
      printTab.close();
      return;
    }
    printTab.location.assign(new URL(url, window.location.origin).toString());
  }

  async function downloadDocx() {
    const url = exportUrl("docx");
    if (dirty && !(await save())) return;
    window.location.assign(url);
  }

  async function downloadTex() {
    const url = exportUrl("tex");
    if (dirty && !(await save())) return;
    window.location.assign(url);
  }

  const examMeta = (content as AssessmentContent & { examMeta?: { subject?: string; level?: string } }).examMeta;
  const effectiveSettings = assessmentPaperSettingsSchema.parse({
    ...settings,
    level: settings.level || examMeta?.level || "",
    subject: settings.subject || examMeta?.subject || "",
    institution: settings.institution || teacher.school || "",
    directorate: settings.directorate || (teacher.wilaya ? `مديرية التربية لولاية ${teacher.wilaya}` : ""),
  });

  return (
    <div className="space-y-5" dir="rtl">
      <header className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <div>
          <h1 className="text-xl font-black text-ink-900">محرر ورقة الاختبار</h1>
          <p className="mt-1 text-sm text-ink-600">حرّر الورقة وعاين الصفحات كما ستُطبع. لا يُعاد توليد الأسئلة عند تغيير التنسيق.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void openPrint()}>
            <Download className="size-4" aria-hidden /> تنزيل PDF
          </Button>
          <Button variant="outline" onClick={() => void openPrintTab()}>
            <Printer className="size-4" aria-hidden /> معاينة صفحات A4 / طباعة
          </Button>
          <Button variant="outline" onClick={() => void downloadDocx()}>
            <Download className="size-4" aria-hidden /> تحميل Word
          </Button>
          <Button variant="outline" onClick={() => void downloadTex()}>
            <Download className="size-4" aria-hidden /> تحميل LaTeX
          </Button>
          {content.approval?.status !== "approved" ? (
            <Button variant="outline" onClick={() => void approve()} disabled={saving}>
              <CheckCircle2 className="size-4" aria-hidden /> اعتماد بعد المراجعة
            </Button>
          ) : null}
          <Button onClick={() => void save()} loading={saving} disabled={!dirty}>
            <Save className="size-4" aria-hidden /> {dirty ? "حفظ" : "محفوظ"}
          </Button>
        </div>
      </header>

      {!pointsMatch ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <span><b>تنبيه:</b> مجموع نقاط الأسئلة ({pointSum}) لا يساوي المجموع المعروض ({content.totalPoints}). لم أغيّر أي رقم تلقائيًا.</span>
          <Button size="sm" variant="outline" onClick={syncTotal}>اجعل المجموع يساوي مجموع الأسئلة</Button>
        </div>
      ) : null}

      {(() => {
        const live = auditExamInspector(content.questions, [], {
          durationMin: content.durationMin,
          totalPoints: content.totalPoints,
          isBem: /الرابعة|4AM/.test(effectiveSettings.level || ""),
        });
        const checks = live.checks;
        return (
          <div className="rounded-xl border border-sand-200 bg-white p-3 text-sm">
            <p className="font-black text-ink-900">معيار المفتش — قبل الاعتماد</p>
            <p className="mt-1 text-[11px] text-ink-500">شبكة 60/40 بلوم هنا شبكة عمل؛ دليل 2018 يفرّق الموارد عن الكفاءات وليس نفس القسمة.</p>
            <ul className="mt-2 space-y-1">
              {checks.map((c) => (
                <li key={c.id} className="flex gap-2 text-xs leading-snug">
                  <span className={c.pass === true ? "text-emerald-700" : c.pass === false ? "text-amber-800" : "text-ink-400"}>{c.pass === true ? "✓" : c.pass === false ? "!" : "·"}</span>
                  <span><b>{c.label}</b>{c.note ? ` — ${c.note}` : ""}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })()}

      {derivePaperSource(content) === "demo" ? (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span><b>ورقة تجريبية.</b> {DEMO_PAPER_NOTICE} تحرير الأسئلة لا يزيل هذا الإفصاح — يُحفظ مصدر الورقة خادميًا.</span>
        </div>
      ) : null}

      {content.approval?.status !== "approved" && (documentStatus.status === "needs_review" || content.needsReview) ? (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span><b>هذه مسودة تحتاج مراجعتك.</b> تحرير الشكل أو تصدير Word لا يزيل حالة المراجعة ولا يعتمد الاختبار. {documentStatus.issues[0] ?? "راجع محتوى الأسئلة والسندات."}</span>
        </div>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(340px,0.9fr)_minmax(0,1.2fr)]">
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-4">
              <h2 className="text-sm font-black">بيانات رأس الورقة</h2>
              <Field label="مديرية التربية" value={effectiveSettings.directorate} onChange={(directorate) => patchSettings({ directorate })} />
              <Field label="المؤسسة" value={effectiveSettings.institution} onChange={(institution) => patchSettings({ institution })} />
              <div className="grid grid-cols-2 gap-2">
                <Field label="المستوى" value={effectiveSettings.level} onChange={(level) => patchSettings({ level })} />
                <Field label="القسم" value={effectiveSettings.className} onChange={(className) => patchSettings({ className })} />
                <Field label="المادة" value={effectiveSettings.subject} onChange={(subject) => patchSettings({ subject })} />
                <Field label="التاريخ" value={effectiveSettings.examDate} onChange={(examDate) => patchSettings({ examDate })} placeholder="يوم/شهر/سنة" />
              </div>
              <Field label="عنوان الورقة" value={effectiveSettings.examTitle || content.title} onChange={(examTitle) => patchSettings({ examTitle })} />
              <div className="grid grid-cols-2 gap-2">
                <NumberField label="المدة (دقيقة)" value={content.durationMin} min={5} max={240} step={5} onChange={(durationMin) => setContent((prev) => ({ ...prev, durationMin }))} />
                <NumberField label="المجموع الرسمي" value={content.totalPoints} min={1} max={100} step={0.5} onChange={(totalPoints) => setContent((prev) => ({ ...prev, totalPoints }))} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="grid grid-cols-2 gap-3 p-4">
              <h2 className="col-span-2 text-sm font-black">تنسيق الطباعة</h2>
              <NumberField label="الهامش (مم)" value={settings.marginsMm} min={8} max={25} step={1} onChange={(marginsMm) => patchSettings({ marginsMm })} />
              <NumberField label="حجم الخط (نقطة)" value={settings.fontSizePt} min={9} max={16} step={0.5} onChange={(fontSizePt) => patchSettings({ fontSizePt })} />
              <NumberField label="تباعد الأسطر" value={settings.lineHeight} min={1} max={2} step={0.05} onChange={(lineHeight) => patchSettings({ lineHeight })} />
              <NumberField label="فراغ الأقسام (مم)" value={settings.sectionSpacingMm} min={1} max={16} step={1} onChange={(sectionSpacingMm) => patchSettings({ sectionSpacingMm })} />
              <NumberField label="حدود الجداول (نقطة)" value={settings.tableBorderPt} min={0.25} max={2} step={0.25} onChange={(tableBorderPt) => patchSettings({ tableBorderPt })} />
              <label className="block space-y-1"><span className="text-xs font-bold">الخط العربي</span><Select value={settings.fontFamily} onChange={(e) => patchSettings({ fontFamily: e.target.value as AssessmentPaperSettings["fontFamily"] })}><option value="Traditional Arabic">Traditional Arabic</option><option value="Arial">Arial</option><option value="Tahoma">Tahoma</option></Select></label>
              <Field label="نص التذييل" value={settings.footerText} onChange={(footerText) => patchSettings({ footerText })} />
              <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.pageNumbers} onChange={(e) => patchSettings({ pageNumbers: e.target.checked })} />إظهار ترقيم الصفحات في PDF وWord</label>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={settings.showDirectorate} onChange={(e) => patchSettings({ showDirectorate: e.target.checked })} />إظهار المديرية</label>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={settings.showInstitution} onChange={(e) => patchSettings({ showInstitution: e.target.checked })} />إظهار المؤسسة</label>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={settings.showStudentFields} onChange={(e) => patchSettings({ showStudentFields: e.target.checked })} />حقول اسم التلميذ والقسم</label>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={settings.keepQuestionsTogether} onChange={(e) => patchSettings({ keepQuestionsTogether: e.target.checked })} />إبقاء الوضعية متماسكة في الصفحة</label>
              <label className="col-span-2 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
                <input type="checkbox" checked={includeAnswerKey} onChange={(e) => setIncludeAnswerKey(e.target.checked)} />
                إرفاق مفتاح الأستاذ (عناصر الإجابة + شبكة الإدماج الأربع) — لا يُطبع للتلميذ
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black">الأسئلة ({content.questions.length})</h2>
                <Select aria-label="إضافة سؤال" value="" onChange={(e) => { if (e.target.value) addQuestion(e.target.value as QuestionType); }}>
                  <option value="">إضافة سؤال…</option>
                  {questionTypes.map((type) => <option key={type} value={type}>{questionTypeLabels[type]}</option>)}
                </Select>
              </div>
              {content.questions.map((question, i) => (
                <QuestionEditor
                  key={question.id || i}
                  question={question}
                  index={i}
                  count={content.questions.length}
                  onChange={(patch) => patchQuestion(i, patch)}
                  onMove={(direction) => moveQuestion(i, direction)}
                  onDelete={() => deleteQuestion(i)}
                />
              ))}
            </CardContent>
          </Card>
        </div>

        <aside className="min-w-0 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-auto">
          <Card>
            <CardContent className="space-y-2 p-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <h2 className="text-sm font-black">معاينة A4</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="sand">≈ {estimatedPages} صفحات (تقديري)</Badge>
                  <Badge tone={dirty ? "amber" : "default"}>{dirty ? "تعديلات غير محفوظة" : "مطابقة للمحفوظ"}</Badge>
                </div>
              </div>
              <div ref={previewRef}>
                <ExamPaperDocument content={content} settings={effectiveSettings} teacher={teacher} includeAnswerKey={includeAnswerKey} showControls />
              </div>
              <p className="px-2 text-[11px] leading-relaxed text-ink-500">
                عند الطباعة من Chrome، فعّل «الترويسات والتذييلات» من المزيد من الإعدادات لتظهر أرقام الصفحات إذا لم يدعمها المتصفح مباشرة.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="block space-y-1"><span className="text-xs font-bold">{label}</span><Input aria-label={label} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></label>;
}

function NumberField({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void }) {
  return <label className="block space-y-1"><span className="text-xs font-bold">{label}</span><Input type="number" value={value} min={min} max={max} step={step} onChange={(e) => onChange(Number(e.target.value))} /></label>;
}

function QuestionEditor({
  question,
  index,
  count,
  onChange,
  onMove,
  onDelete,
}: {
  question: Question;
  index: number;
  count: number;
  onChange: (patch: Partial<Question>) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}) {
  const updateSourceText = (value: string) => {
    const old = question.sources ?? [];
    const lines = value.split("\n");
    onChange({ sources: lines.map((text, i) => ({ label: old[i]?.label ?? `السند ${i + 1}`, text, origin: old[i]?.origin ?? "" })) });
  };
  const updateSourceOrigins = (value: string) => {
    const old = question.sources ?? [];
    const lines = value.split("\n");
    onChange({ sources: old.map((source, i) => ({ ...source, origin: lines[i] ?? "" })) });
  };
  const updateOptions = (value: string) => {
    const old = question.options;
    const texts = value.split("\n");
    onChange({ options: texts.map((text, i) => ({ text, isCorrect: old[i]?.isCorrect ?? i === 0 })) });
  };
  const toggleAnswerTable = () => onChange({
    answerTable: question.answerTable
      ? undefined
      : { headers: ["العنصر", "الإجابة"], rows: [["", ""], ["", ""]] },
  });
  return (
    <fieldset className="space-y-2 rounded-xl border border-sand-300 p-3">
      <legend className="px-1 text-xs font-black">السؤال {index + 1} — {question.points} ن</legend>
      <div className="grid grid-cols-[1fr_auto_auto] gap-2">
        <Select value={question.type} aria-label={`نوع السؤال ${index + 1}`} onChange={(e) => {
          const type = e.target.value as QuestionType;
          onChange({ type, part: type === "integration" ? 2 : 1 });
        }}>
          {questionTypes.map((type) => <option key={type} value={type}>{questionTypeLabels[type]}</option>)}
        </Select>
        <Input type="number" aria-label={`نقاط السؤال ${index + 1}`} value={question.points} min={0.5} step={0.5} onChange={(e) => onChange({ points: Number(e.target.value) })} />
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" aria-label="تحريك السؤال للأعلى" disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp className="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="تحريك السؤال للأسفل" disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown className="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="حذف السؤال" disabled={count <= 1} onClick={onDelete}><Trash2 className="size-4 text-red-600" /></Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Select value={question.subject ?? ""} aria-label="مادة السؤال" onChange={(e) => onChange({ subject: e.target.value || undefined })}>
          <option value="">بلا مادة محددة</option>
          <option value="التاريخ">التاريخ</option><option value="الجغرافيا">الجغرافيا</option><option value="التربية المدنية">التربية المدنية</option>
        </Select>
        <Select value={String(question.part ?? (question.type === "integration" ? 2 : 1))} aria-label="جزء الاختبار" onChange={(e) => onChange({ part: Number(e.target.value) as 1 | 2 })}>
          <option value="1">الجزء الأول — بسيط</option><option value="2">الجزء الثاني — إدماج</option>
        </Select>
      </div>
      <label className="block space-y-1"><span className="text-xs font-bold">نص السؤال</span><Textarea rows={2} value={question.text} onChange={(e) => onChange({ text: e.target.value })} /></label>
      <label className="block space-y-1"><span className="text-xs font-bold">سند / وثيقة (إن وُجد)</span><Textarea rows={2} value={question.document ?? ""} onChange={(e) => onChange({ document: e.target.value || undefined })} /></label>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={question.pageBreakBefore ?? false} onChange={(e) => onChange({ pageBreakBefore: e.target.checked })} />ابدأ هذه الوضعية بصفحة جديدة</label>
      {question.type !== "mcq" && question.type !== "matching" && question.type !== "ordering" && !question.answerTable ? (
        <NumberField label="أسطر الإجابة" value={question.answerLines ?? (question.type === "integration" ? Math.max(4, Math.min(10, Math.ceil(question.points * 1.5))) : Math.max(1, Math.min(5, Math.ceil(question.points))))} min={0} max={20} step={1} onChange={(answerLines) => onChange({ answerLines })} />
      ) : null}
      <Button type="button" size="sm" variant="outline" onClick={toggleAnswerTable}>
        <SquarePlus className="size-4" aria-hidden />{question.answerTable ? "إزالة جدول الإجابة" : "إضافة جدول إجابة"}
      </Button>
      {question.answerTable ? (
        <div className="space-y-2 rounded-lg border border-sand-300 p-2">
          <label className="block space-y-1"><span className="text-xs font-bold">عناوين الأعمدة (افصل بينها بعلامة |)</span><Input value={question.answerTable.headers.join(" | ")} onChange={(e) => onChange({ answerTable: { ...question.answerTable!, headers: e.target.value.split("|").map((x) => x.trim()).slice(0, 8) } })} /></label>
          <label className="block space-y-1"><span className="text-xs font-bold">صفوف الجدول (صف لكل سطر، والخلايا |)</span><Textarea rows={3} value={question.answerTable.rows.map((row) => row.join(" | ")).join("\n")} onChange={(e) => onChange({ answerTable: { ...question.answerTable!, rows: e.target.value.split("\n").slice(0, 24).map((line) => line.split("|").map((x) => x.trim()).slice(0, 8)) } })} /></label>
        </div>
      ) : null}
      {question.type === "integration" ? (
        <>
          <label className="block space-y-1"><span className="text-xs font-bold">السياق</span><Textarea rows={3} value={question.context ?? ""} onChange={(e) => onChange({ context: e.target.value })} /></label>
          <label className="block space-y-1"><span className="text-xs font-bold">السندات — سطر لكل سند</span><Textarea rows={3} value={sourceText(question.sources ?? [])} onChange={(e) => updateSourceText(e.target.value)} /></label>
          <label className="block space-y-1"><span className="text-xs font-bold">مصدر كل سند — سطر مقابل لكل سند (لا تكتب رقم صفحة غير متحقق)</span><Textarea rows={2} value={(question.sources ?? []).map((s) => s.origin ?? "").join("\n")} onChange={(e) => updateSourceOrigins(e.target.value)} /></label>
          <label className="block space-y-1"><span className="text-xs font-bold">التعليمة</span><Textarea rows={2} value={question.instruction ?? ""} onChange={(e) => onChange({ instruction: e.target.value })} /></label>
        </>
      ) : null}
      {question.type === "mcq" ? (
        <>
          <label className="block space-y-1"><span className="text-xs font-bold">الخيارات — سطر لكل خيار</span><Textarea rows={3} value={question.options.map((o) => o.text).join("\n")} onChange={(e) => updateOptions(e.target.value)} /></label>
          <Select value={String(Math.max(0, question.options.findIndex((o) => o.isCorrect)))} aria-label="الخيار الصحيح" onChange={(e) => onChange({ options: question.options.map((o, i) => ({ ...o, isCorrect: i === Number(e.target.value) })) })}>
            {question.options.map((o, i) => <option key={i} value={i}>الإجابة الصحيحة: {i + 1}</option>)}
          </Select>
        </>
      ) : null}
      {question.type === "matching" ? (
        <label className="block space-y-1"><span className="text-xs font-bold">أزواج المطابقة (يسار | يمين)</span><Textarea rows={3} value={(question.pairs ?? []).map((p) => `${p.left} | ${p.right}`).join("\n")} onChange={(e) => onChange({ pairs: e.target.value.split("\n").filter(Boolean).map((line) => { const [left = "", right = ""] = line.split("|"); return { left: left.trim(), right: right.trim() }; }) })} /></label>
      ) : null}
      {question.type === "ordering" ? (
        <label className="block space-y-1"><span className="text-xs font-bold">العناصر المعروضة — سطر لكل عنصر</span><Textarea rows={3} value={(question.orderItems ?? []).join("\n")} onChange={(e) => onChange({ orderItems: e.target.value.split("\n").filter(Boolean) })} /></label>
      ) : null}
      <label className="block space-y-1"><span className="text-xs font-bold">الإجابة النموذجية / مفتاح التصحيح (لا تظهر للمتعلم إلا بخيار المفتاح)</span><Textarea rows={2} value={question.answer} onChange={(e) => onChange({ answer: e.target.value })} /></label>
    </fieldset>
  );
}
