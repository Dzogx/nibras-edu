"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Sparkles,
  Pencil,
  Printer,
  FileCheck,
} from "lucide-react";
import { api, ApiClientError, streamGeneration } from "@/lib/api-client";
import { findFreshResource } from "@/lib/exam-builder-recovery";
import { ExamPreviewPanel, isValidPreviewResponse, toPreviewErrorMessage } from "./preview-panel";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import { getCombinedExamStructure } from "@/data/assessment-rules";
import { NibrasExam } from "@/components/icons/nibras";

/* ============================================================
 * مولّد التقويم التحصيلي لكل مقطع
 * — التاريخ والجغرافيا ورقة واحدة مشتركة (10+10 أو 13+7)
 * — التربية المدنية ورقة مستقلة
 * يعمل حتى بلا مذكرات مسبقة (fallback للوضعيات الرسمية)،
 * والناتج قابل للتعديل الكامل قبل الطباعة.
 * ============================================================ */

const LEVELS = [
  "السنة الأولى متوسط",
  "السنة الثانية متوسط",
  "السنة الثالثة متوسط",
  "السنة الرابعة متوسط",
];

const SUBJECTS = ["التاريخ والجغرافيا", "التربية المدنية"] as const;

interface CatalogItem {
  title: string;
  segment: string;
  subject: string;
  hasCorrections?: boolean;
  isIntegration?: boolean;
  learningElements?: string[];
  instructionTexts?: string[];
}

interface PreviewResponse {
  bySemester: Record<string, CatalogItem[]>;
  officialBySemester: Record<string, CatalogItem[]>;
  catalogBySemester?: Record<string, CatalogItem[]>;
  segmentNames: string[];
  unassigned?: { title: string; segment: string; subject: string }[];
  total: number;
}

interface GenerateResponse {
  lessonId: string | null;
  resourceId?: string;
  situationsUsed: string[];
  overallWeakest: string | null;
  usedOfficialFallback?: boolean;
  usedOfficialSupplement?: boolean;
  needsReview?: boolean;
  groundingIssues?: string[];
  validationIssues?: string[];
  /** «detector» = مولّد الورقة الحتمي · «ai» = مزوّد ذكاء حقيقي · «demo» = الوضع التجريبي */
  paperSource?: "detector" | "ai" | "demo";
  message: string;
}

export default function ExamBuilderPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [level, setLevel] = React.useState("السنة الأولى متوسط");
  const [subject, setSubject] = React.useState<string>("التاريخ والجغرافيا");
  const [semester, setSemester] = React.useState<1 | 2 | 3>(1);
  const [examKind, setExamKind] = React.useState<"semester" | "quiz">("semester");
  const [selectedSemesters, setSelectedSemesters] = React.useState<(1 | 2 | 3)[]>([1]);
  const [generating, setGenerating] = React.useState(false);
  const [showBlueprint, setShowBlueprint] = React.useState(false);
  const [customConcepts, setCustomConcepts] = React.useState<string[] | null>(null);
  const [draftText, setDraftText] = React.useState("");
  const [selectedKeys, setSelectedKeys] = React.useState<string[]>([]);
  const [selectedElements, setSelectedElements] = React.useState<Record<string, string[]>>({});
  const [openSit, setOpenSit] = React.useState<string | null>(null);
  const [genStage, setGenStage] = React.useState<string | null>(null);
  const [genElapsed, setGenElapsed] = React.useState(0);

  const {
    data: preview,
    isLoading: previewLoading,
    error: previewError,
    isError: previewErrorShown,
    refetch: refetchPreview,
  } = useQuery({
    queryKey: ["exam-preview", level, subject],
    queryFn: async () => {
      const body = await api<PreviewResponse>(
        `/api/generate/semester-exam?level=${encodeURIComponent(level)}&subject=${encodeURIComponent(subject)}`,
      );
      /* W4: استجابة غير صالحة البنية خطأ صريح — لا نجاح فارغ متنكّر */
      if (!isValidPreviewResponse(body)) {
        throw new ApiClientError("استجابة غير صالحة من الخادم أثناء تحميل المعاينة.", "INVALID_RESPONSE", 502);
      }
      return body;
    },
    enabled: Boolean(level && subject),
  });
  const previewFailureMessage = previewErrorShown ? toPreviewErrorMessage(previewError) : null;

  const activeSemesters = selectedSemesters.length ? selectedSemesters : [semester];
  const taught = activeSemesters.flatMap((n) => preview?.bySemester?.[String(n)] ?? []);
  const official = activeSemesters.flatMap((n) => preview?.officialBySemester?.[String(n)] ?? []);
  const catalog = activeSemesters.flatMap((n) => preview?.catalogBySemester?.[String(n)] ?? preview?.officialBySemester?.[String(n)] ?? []);
  const sitKey = (s: { subject: string; title: string }) => `${s.subject}::${s.title}`;
  const segmentNames = preview?.segmentNames ?? ["الأول", "الثاني", "الثالث"];
  const segName = segmentNames[semester - 1] ?? `المقطع ${semester}`;
  const isCombined = subject === "التاريخ" || subject === "الجغرافيا" || subject === "التاريخ والجغرافيا";
  const hasCorrections = taught.some((s) => s.hasCorrections);
  const histCountTaught = taught.filter((s) => s.subject === "التاريخ").length;
  const geoCountTaught = taught.filter((s) => s.subject === "الجغرافيا").length;
  const taughtSubjects = new Set(taught.map((s) => s.subject));
  const officialSupplement = isCombined && taught.length > 0
    ? official.filter((s) => !taughtSubjects.has(s.subject))
    : [];
  const displaySituations: CatalogItem[] = catalog.length
    ? catalog.map((s) => {
        const t = taught.find((x) => x.title === s.title && x.subject === s.subject);
        return t ? { ...s, hasCorrections: t.hasCorrections } : s;
      })
    : taught.length > 0
      ? [...taught, ...officialSupplement]
      : official;
  const isFallback = taught.length === 0 && official.length > 0;
  const isMixedFallback = taught.length > 0 && officialSupplement.length > 0;
  const unassigned = preview?.unassigned ?? [];

  // المفاهيم التي سيبنى عليها التقويم — قابلة للتعديل
  const suggestedConceptLines = displaySituations.map((s) => isCombined ? `${s.subject}: ${s.title}` : s.title);
  const concepts = customConcepts ?? suggestedConceptLines;
  const combined = getCombinedExamStructure(level, subject);
  const totalPoints = combined.totalPoints;
  const itemCount = concepts.length;

  // عند تغير المقطع/المادة نعيد اقتراح Graph (إلا إذا كان الأستاذ يعدّل حاليًا)
  React.useEffect(() => {
    setCustomConcepts(null);
    setDraftText("");
    setShowBlueprint(false);
  }, [level, subject, semester]);

  // كل الوضعيات في المقاطع المفعَّلة — لا المقطع الأول فقط (كان selectedKeys
  // يُملأ من semester وحده فيسقط المقاطع 2–3 من ورقة «مقاطع عدة» بصمت)
  const activeSemesterKey = activeSemesters.join(",");
  const semesterItems = React.useMemo(
    () =>
      (activeSemesterKey
        .split(",")
        .flatMap((n) => preview?.catalogBySemester?.[n] ?? preview?.officialBySemester?.[n] ?? []) as CatalogItem[]),
    [preview, activeSemesterKey],
  );
  React.useEffect(() => {
    const keys = semesterItems.map((s) => `${s.subject}::${s.title}`);
    setSelectedKeys(keys);
    const elems: Record<string, string[]> = {};
    for (const s of semesterItems) elems[`${s.subject}::${s.title}`] = [...(s.learningElements ?? [])];
    setSelectedElements(elems);
    setOpenSit(null);
  }, [semesterItems]);

  // عدّاد زمن التوليد — يُظهر أن النظام حيّ خلال الانتظار (40–80 ثانية)
  React.useEffect(() => {
    if (!generating) return;
    const t0 = Date.now();
    setGenElapsed(0);
    const id = setInterval(() => setGenElapsed(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, [generating]);

  // عند فتح بطاقة Blueprint نعبئ المسودة
  React.useEffect(() => {
    if (showBlueprint && !draftText) {
      setDraftText(concepts.join("\n"));
    }
  }, [showBlueprint, concepts, draftText]);

  async function generate() {
    setGenerating(true);
    setGenStage("start");
    try {
      const payload: Record<string, unknown> = {
        level,
        subject,
        semester: activeSemesters[0] ?? 1,
        semesters: activeSemesters,
        examKind: /الرابعة/.test(level) ? "semester" : examKind,
      };
      if (customConcepts && customConcepts.length > 0) {
        payload.customConcepts = customConcepts;
      } else {
        const selectedSituations = displaySituations
          .filter((s) => selectedKeys.includes(sitKey(s)))
          .map((s) => {
            const key = sitKey(s);
            const picked = selectedElements[key];
            const elements = (picked && picked.length > 0 ? picked : s.learningElements) ?? [];
            return { title: s.title, subject: s.subject, elements, segment: s.segment };
          });
        if (selectedSituations.length === 0) {
          push({ tone: "error", title: "اختر وضعية واحدة على الأقل من المقطع" });
          return;
        }
        const withoutElements = selectedSituations.filter((s) => s.elements.length === 0);
        if (withoutElements.length > 0) {
          push({
            tone: "error",
            title: "المضمون يُبنى من عناصر التعلم",
            description: `حدّد عنصرًا واحدًا على الأقل في: ${withoutElements.map((s) => s.title).join("، ")}`,
          });
          return;
        }
        payload.selectedSituations = selectedSituations;
      }

      // صورة القائمة قبل التوليد — لاستعادة الورقة إن انقطع الاتصال
      let knownIds: string[] | null = null;
      try {
        const list = await api<{ resources: { id: string }[] }>(
          "/api/resources/assessment?sort=recent&limit=10",
        );
        knownIds = (list.resources ?? []).map((r) => r.id);
      } catch {
        knownIds = null; // المقارنة ستكون بالطابع الزمني
      }
      const startedAtMs = Date.now();

      const finishSuccess = async (res: GenerateResponse) => {
        push({
          tone: res.needsReview ? "warning" : "success",
          title: res.needsReview ? "وُلّد كمسودة تحتاج مراجعة" : "وُلّد التقويم التحصيلي",
          description: [
            res.needsReview ? (res.groundingIssues?.[0] ?? res.validationIssues?.[0] ?? null) : null,
            res.paperSource === "demo"
              ? "ورقة تجريبية من الوضع التجريبي (بدون مزود ذكاء اصطناعي حقيقي)"
              : res.paperSource === "detector"
                ? "من مولّد الورقة الحتمي"
                : null,
          ]
            .filter(Boolean)
            .join(" — ") || res.message,
        });
        await queryClient.invalidateQueries();
        if (res.resourceId) {
          router.push(`/exam-builder/paper/${res.resourceId}`);
        } else if (res.lessonId) {
          router.push(`/lessons/${res.lessonId}?tab=exam`);
        } else {
          router.push("/library");
        }
      };

      /** الخادم يُكمّل التوليد حتى لو ماتت الجلسة — نستعيد الورقة الجديدة */
      const recover = async (): Promise<boolean> => {
        setGenStage("recovering");
        for (let i = 0; i < 25; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, 6000));
          try {
            const list = await api<{ resources: { id: string; createdAt?: string }[] }>(
              "/api/resources/assessment?sort=recent&limit=10",
            );
            const fresh = findFreshResource(list.resources ?? [], knownIds, startedAtMs);
            if (fresh) {
              push({
                tone: "success",
                title: "وُلّد التقويم التحصيلي",
                description: "انقطع الاتصال لكن الخادم أكمل التوليد — ورقتك محفوظة وجاهزة.",
              });
              await queryClient.invalidateQueries();
              router.push(`/exam-builder/paper/${fresh.id}`);
              return true;
            }
          } catch {
            /* محاولة أخرى */
          }
        }
        return false;
      };

      const outcome: {
        done: GenerateResponse | null;
        serverError: { message: string; code?: string } | null;
      } = { done: null, serverError: null };
      try {
        await streamGeneration("/api/generate/semester-exam", payload, (event) => {
          const e = event as
            | { type: "stage"; stage: string }
            | { type: "done"; result: GenerateResponse }
            | { type: "error"; message: string; code?: string }
            | null;
          if (!e || typeof e !== "object") return;
          if (e.type === "stage") setGenStage(e.stage);
          else if (e.type === "done") outcome.done = e.result;
          else if (e.type === "error") outcome.serverError = { message: e.message, code: e.code };
        });
      } catch (e) {
        if (e instanceof ApiClientError) {
          // رفض الخادم (تحقّق أو حدّ معدل) — لم يُولَّد شيء
          push({ tone: "error", title: "تعذّر التوليد", description: e.message });
          return;
        }
        // انقطاع شبكة أثناء البث — الخادم يكمل؛ نستعيد الورقة أدناه
      }

      if (outcome.done) {
        await finishSuccess(outcome.done);
      } else if (outcome.serverError) {
        push({ tone: "error", title: "تعذّر التوليد", description: outcome.serverError.message });
      } else if (!(await recover())) {
        push({
          tone: "error",
          title: "تعذّر تأكيد نتيجة التوليد",
          description: "قد تكون ورقتك محفوظة في المكتبة — افتحها بعد قليل أو أعد المحاولة.",
        });
      }
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر التوليد",
        description: e instanceof Error ? e.message : "أعد المحاولة",
      });
    } finally {
      setGenerating(false);
      setGenStage(null);
    }
  }

  const genStageLabel = (stage: string | null): string => {
    switch (stage) {
      case "blueprint":
        return "أبني مخطط التقويم وموازنات الورقة…";
      case "ai":
        return "أصوغ الأسئلة عبر الذكاء الاصطناعي…";
      case "validation":
        return "أتحقق من الاستناد والتوزيع…";
      case "recovering":
        return "انقطع الاتصال مؤقتًا — أستعيد ورقتك من الخادم…";
      default:
        return "أُرسل الطلب إلى الخادم…";
    }
  };

  function applyBlueprintEdit() {
    const lines = draftText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      push({ tone: "error", title: "أدخل مفهومًا واحدًا على الأقل" });
      return;
    }
    if (isCombined) {
      const tagged = lines.map((line) => line.match(/^(التاريخ|الجغرافيا)\s*[:：—-]\s*(.+)$/));
      if (tagged.some((match) => !match)) {
        push({ tone: "error", title: "حدّد مادة كل مفهوم", description: "اكتب «التاريخ: المفهوم» أو «الجغرافيا: المفهوم»؛ لن أوزّع المفاهيم بالتخمين." });
        return;
      }
      if (!tagged.some((match) => match?.[1] === "التاريخ") || !tagged.some((match) => match?.[1] === "الجغرافيا")) {
        push({ tone: "error", title: "الاختبار مشترك بين المادتين", description: "أدخل مفهومًا واحدًا على الأقل للتاريخ وآخر للجغرافيا." });
        return;
      }
    }
    setCustomConcepts(lines);
    setShowBlueprint(false);
    push({ tone: "success", title: "حُفظت المفاهيم المخصصة", description: `${lines.length} مفاهيم — ستُبنى عليها الورقة` });
  }

  function resetBlueprint() {
    setCustomConcepts(null);
    setDraftText(suggestedConceptLines.join("\n"));
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-sand-200 bg-white p-5">
        <h1 className="flex items-center gap-2 text-xl font-bold text-ink-900">
          <NibrasExam className="size-6 text-brand-700" aria-hidden />
          مولّد التقويم والفرض
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          اختر <b>تحصيليًا أو فرضًا</b> ثم علّم <b>مقطعًا أو أكثر</b> والوضعيات وعناصرها — لتجريبي BEM أو استدراكي من مقاطع عدة.
          الفرض (1–3م) معارف بلا إدماج. الرابعة تحصيلي/تجريبي مع إدماج.
        </p>
      </div>

      <Card className="border-brand-400">
        <CardContent className="space-y-4 p-5">
          <div>
            <p className="text-sm font-black text-ink-900">1) نوع الورقة</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className={`cursor-pointer rounded-xl border p-3 text-sm ${examKind === "semester" || /الرابعة/.test(level) ? "border-brand-500 bg-brand-50" : "border-sand-200"}`}>
                <input
                  type="radio"
                  className="ms-1"
                  name="examKind"
                  checked={/الرابعة/.test(level) || examKind === "semester"}
                  onChange={() => setExamKind("semester")}
                />
                <b> تقويم تحصيلي</b>
                <span className="mt-1 block text-[11px] text-ink-600">مع وضعية إدماجية — فصل أو تجريبي BEM (مقاطع عدة)</span>
              </label>
              <label className={`rounded-xl border p-3 text-sm ${/الرابعة/.test(level) ? "cursor-not-allowed opacity-50" : examKind === "quiz" ? "cursor-pointer border-brand-500 bg-brand-50" : "cursor-pointer border-sand-200"}`}>
                <input
                  type="radio"
                  className="ms-1"
                  name="examKind"
                  disabled={/الرابعة/.test(level)}
                  checked={!/الرابعة/.test(level) && examKind === "quiz"}
                  onChange={() => setExamKind("quiz")}
                />
                <b> فرض معارف</b>
                <span className="mt-1 block text-[11px] text-ink-600">للمستويات 1–3 فقط — بلا إدماج. غيّر المستوى أعلاه إن كنت على الرابعة.</span>
              </label>
            </div>
          </div>
          <div>
            <p className="text-sm font-black text-ink-900">2) المقاطع — علّم أكثر من واحد إن لزم</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {([1, 2, 3] as const).map((n) => {
                const name = segmentNames[n - 1] ?? `المقطع ${n}`;
                const on = activeSemesters.includes(n);
                return (
                  <label key={n} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm ${on ? "border-brand-400 bg-white" : "border-sand-200 bg-sand-50"}`}>
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={on}
                      onChange={(e) => {
                        setSelectedSemesters((prev) => {
                          const next = e.target.checked ? [...prev, n] : prev.filter((x) => x !== n);
                          const ordered = ([1, 2, 3] as const).filter((x) => next.includes(x));
                          if (ordered[0]) setSemester(ordered[0]);
                          return ordered.length ? [...ordered] : prev;
                        });
                      }}
                    />
                    <span><b>المقطع {n}</b><br /><span className="text-[11px] text-ink-600">{name}</span></span>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>المستوى</Label>
              <Select value={level} onChange={(e) => setLevel(e.target.value)}>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>المادة</Label>
              <Select value={subject} onChange={(e) => setSubject(e.target.value)}>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
              <p className="mt-1 text-[11px] text-ink-500">
                {isCombined ? "ورقة واحدة: تاريخ + جغرافيا" : "ورقة مستقلة: تربية مدنية"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* معاينة الوضعيات — من مذكراتك أو رسمية */}
      <Card className="border-brand-300">
        <CardContent className="p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
            <BookOpen className="size-5 text-brand-700" aria-hidden />
            الوضعيات المختارة من المقاطع — مصدر الأسئلة
          </h2>
          <p className="mb-3 text-xs text-ink-500">
            {isCombined ? (
              <>ورقة واحدة رسمية <b>التاريخ والجغرافيا</b> — {level} — مقطع «{segName}»</>
            ) : (
              <>{subject} — {level} — مقطع «{segName}»</>
            )}
            {isFallback && <span className="ms-2 font-bold text-amber-700">· من الوضعيات الرسمية (لا مذكرات في هذا المقطع بعد)</span>}
            {!isFallback && taught.length > 0 && <span className="ms-2 font-bold text-emerald-700">· من مذكراتك ({taught.length})</span>}
            {customConcepts && <span className="ms-2 font-bold text-violet-700">· مفاهيم مخصصة ({customConcepts.length})</span>}
          </p>

          <ExamPreviewPanel
            loading={previewLoading}
            errorMessage={previewFailureMessage}
            onRetry={() => void refetchPreview()}
            isEmpty={displaySituations.length === 0}
            hasCachedData={preview !== undefined}
          >
              <div className="grid gap-2 sm:grid-cols-2">
                {displaySituations.map((s, i) => {
                  const key = sitKey(s);
                  const checked = selectedKeys.includes(key);
                  const isTaught = taught.some((t) => t.title === s.title && t.subject === s.subject);
                  const elems = s.learningElements ?? [];
                  const chosen = selectedElements[key]?.length ? selectedElements[key]! : elems;
                  return (
                    <div
                      key={key || i}
                      className={`rounded-xl border bg-white p-3 ${checked ? "border-brand-300" : "border-sand-200 opacity-70"}`}
                    >
                      <label className="flex cursor-pointer items-start gap-2">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={checked}
                          onChange={(e) => {
                            setSelectedKeys((prev) => (e.target.checked ? [...prev, key] : prev.filter((k) => k !== key)));
                            if (e.target.checked && elems.length > 0) {
                              setSelectedElements((prev) => (prev[key]?.length ? prev : { ...prev, [key]: elems }));
                            }
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-ink-900">{s.title}</p>
                          <p className="mt-0.5 text-[11px] text-ink-500">
                            {isCombined ? <span className="me-1 font-black">{s.subject}</span> : null}
                            {s.segment}
                            {s.isIntegration ? " — إدماج" : ""}
                          </p>
                        </div>
                        {isTaught ? <Badge tone="sand">فيها مذكرة</Badge> : <Badge tone="sand">من البرنامج</Badge>}
                      </label>
                      {checked && elems.length > 0 ? (
                        <div className="mt-2 border-t border-sand-100 pt-2">
                          <button type="button" className="text-[11px] font-bold text-brand-800" onClick={() => setOpenSit(openSit === key ? null : key)}>
                            {openSit === key ? "إخفاء العناصر" : `العناصر (${chosen.length}/${elems.length})`}
                          </button>
                          {openSit === key ? (
                            <ul className="mt-2 space-y-1">
                              {elems.map((el) => {
                                const on = chosen.includes(el);
                                return (
                                  <li key={el}>
                                    <label className="flex items-start gap-2 text-[11px] leading-snug text-ink-800">
                                      <input
                                        type="checkbox"
                                        className="mt-0.5"
                                        checked={on}
                                        onChange={(e) => {
                                          setSelectedElements((prev) => {
                                            const cur = prev[key] ?? [];
                                            return { ...prev, [key]: e.target.checked ? [...cur, el] : cur.filter((x) => x !== el) };
                                          });
                                        }}
                                      />
                                      <span>{el}</span>
                                    </label>
                                  </li>
                                );
                              })}
                            </ul>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {isFallback && !customConcepts && (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
                  لا تملك مذكرات في هذا المقطع بعد — سيولّد التقويم من الوضعيات الرسمية أعلاه. بعد توليد مذكراتك سيقرأها تلقائيًا في المرة القادمة.
                </p>
              )}
              {isMixedFallback && !customConcepts && (
                <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                  الاختبار المشترك يحتاج المادتين: {taughtSubjects.has("التاريخ") ? "التاريخ من مذكراتك، والجغرافيا من الوضعيات الرسمية" : "الجغرافيا من مذكراتك، والتاريخ من الوضعيات الرسمية"}. راجع الشارة ومصدر كل وضعية قبل الاعتماد.
                </p>
              )}
              {unassigned.length > 0 && (
                <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-relaxed text-rose-800">
                  {unassigned.length} درسًا لم يُربط بمقطع معروف، لذلك لم أنسبه إلى فصل بالتخمين. صحّح خانة «المقطع» في بيانات الدرس ليظهر هنا.
                </p>
              )}
              {customConcepts && (
                <p className="mt-3 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs leading-relaxed text-violet-800">
                  مفاهيم مخصصة محفوظة — سيولّد التقويم منها بدقة (يمكنك التعديل من البطاقة أدناه).
                </p>
              )}
          </ExamPreviewPanel>

          {hasCorrections ? (
            <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-900">
              <Lightbulb className="me-1 inline size-3.5" aria-hidden />
              لديك تصحيحات محفوظة في هذا المقطع — سيقرأها المحرك ويركّز أسئلة التقويم على أضعف معيار عند قسمك.
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* ◈ ملخص Blueprint — Graph يقرر والـ LLM ينفذ */}
      <Card className="border-violet-200 bg-violet-50">
        <CardContent className="p-0">
          <button
            type="button"
            onClick={() => setShowBlueprint((v) => !v)}
            className="flex w-full items-center justify-between gap-3 p-4 text-start"
          >
            <span className="flex items-center gap-2 text-sm font-black text-violet-900">
              <span className="flex size-7 items-center justify-center rounded-lg bg-violet-100 text-violet-700">◈</span>
              ملخص Blueprint — Graph يقرر والـ LLM ينفذ
            </span>
            <span className="flex items-center gap-2 text-xs text-violet-700">
              <span className="hidden sm:inline">
                {concepts.length} مفاهيم · {totalPoints}ن · {itemCount} وضعيات · {isCombined ? "مشترك 13+7/10+10" : "مستقل 20ن"}
              </span>
              <span className="sm:hidden">{concepts.length} مفاهيم · {totalPoints}ن</span>
              {showBlueprint ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </span>
          </button>
          {showBlueprint && (
            <div className="border-t border-violet-200 bg-white p-4">
              <p className="text-xs font-bold text-ink-700">المفاهيم التي سيبنى عليها التقويم:</p>
              <p className="mt-1 text-[11px] text-ink-500">سطر لكل مفهوم. في الورقة المشتركة اكتب «التاريخ: …» أو «الجغرافيا: …»؛ لا يوزّع المحرك المادة بالتخمين.</p>
              <textarea
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                rows={Math.min(10, Math.max(4, concepts.length + 1))}
                className="mt-3 w-full rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm leading-relaxed text-ink-900 placeholder:text-ink-400 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                placeholder={isCombined ? "التاريخ: دراسة الآثار القديمة\nالجغرافيا: الخصائص الطبيعية لقارة آسيا" : "كل سطر مفهوم مدني — مثال: الحوار"}
                dir="auto"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={applyBlueprintEdit} className="flex-1 sm:flex-none">
                  حفظ المفاهيم المخصصة
                </Button>
                <Button variant="outline" onClick={resetBlueprint} className="flex-1 sm:flex-none">
                  إعادة لاقتراح Graph
                </Button>
                <Button variant="ghost" onClick={() => setShowBlueprint(false)} className="flex-1 sm:flex-none">
                  تم — أغلق
                </Button>
              </div>
              <p className="mt-2 text-[11px] text-ink-500">
                التوزيع الرسمي: {combined.subjects.map((s) => `${s.name} ${s.rule.subjectPoints}ن`).join(" + ")} · المدة {combined.durationLabel}
              </p>
            </div>
          )}
          {!showBlueprint && (
            <div className="px-4 pb-3">
              <p className="truncate text-xs text-violet-700">
                {concepts.slice(0, 3).join(" · ")}
                {concepts.length > 3 ? ` + ${concepts.length - 3} أخرى` : ""}
                {customConcepts ? " — مخصصة" : " — من Graph"}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* زر التوليد — دائمًا مفعّل (حتى بلا مذكرات) */}
      <Card>
        <CardContent className="p-5">
          <Button
            onClick={generate}
            loading={generating}
            disabled={generating}
            className="w-full"
          >
            <Sparkles className="size-4" aria-hidden />
            {generating
              ? `${genStageLabel(genStage)}`
              : isCombined
                ? `ولّد التقويم التحصيلي — مقطع «${segName}» — ورقة التاريخ والجغرافيا`
                : `ولّد التقويم التحصيلي — مقطع «${segName}» — ${subject}`}
          </Button>
          {generating && (
            <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-xs leading-relaxed text-brand-900">
              <p className="font-bold">
                {genStageLabel(genStage)} — {genElapsed} ثانية
              </p>
              <p className="mt-1">
                التوليد يستغرق عادةً 40–80 ثانية. أبقِ الصفحة مفتوحة؛ الورقة تُحفظ على الخادم حتى لو انقطع
                الاتصال، وتُستعاد تلقائيًا.
              </p>
            </div>
          )}
          <p className="mt-2 text-center text-[11px] leading-relaxed text-ink-500">
            البنية الرسمية: وضعيات بسيطة متدرجة + وضعية إدماجية (سياق+سندان+تعليمة) • التوزيع 13+7 في 4AM
            و10+10 في 1-3AM • مسودة قابلة للتعديل ثم اعتماد وطباعة A4 • يستغرق التوليد عادةً 40–80 ثانية
          </p>
          {isFallback && !generating && !customConcepts && (
            <p className="mt-1 text-center text-[11px] font-bold text-amber-700">
              سيُبنى من الوضعيات الرسمية — يمكنك تعديل أي سؤال بعد التوليد قبل الطباعة
            </p>
          )}
          {customConcepts && !generating && (
            <p className="mt-1 text-center text-[11px] font-bold text-violet-700">
              سيُبنى من {customConcepts.length} مفاهيم مخصصة — Graph يمررها كقيود ملزمة للـ LLM
            </p>
          )}
          {taught.length > 0 && !generating && !customConcepts && (
            <p className="mt-1 text-center text-[11px] font-bold text-emerald-700">
              سيُبنى من {taught.length} وضعية من مذكراتك{hasCorrections ? " + رؤى من تصحيحاتك" : ""} — {isCombined ? `${histCountTaught} تاريخ + ${geoCountTaught} جغرافيا` : `${taught.length} وضعية`}
            </p>
          )}
        </CardContent>
      </Card>

      {/* ما بعد التوليد — تلميح التعديل */}
      <Card className="border-violet-200 bg-violet-50">
        <CardContent className="flex items-start gap-3 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
            <Pencil className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black text-violet-900">بعد التوليد: محفوظ في المكتبة — عدّل بحرية ثم اعتمد</p>
            <p className="mt-1 text-xs leading-relaxed text-violet-700">
              يُحفظ التقويم في <b>المكتبة → التقويمات والاختبارات</b> (لا في دروسي) — محرر كامل: غيّر نص أي سؤال، نقاطه، نوعه، سنداته ومفتاحه. كما يظهر تلقائيًا في <b>مساحة عمل كل درس من دروس المقطع</b> ضمن «التقويمات المرتبطة». <span className="font-bold">اعتمد</span> عند رضاك، ثم <span className="inline-flex items-center gap-1 font-bold"><Printer className="size-3" /> اطبع A4</span> أو <span className="inline-flex items-center gap-1 font-bold"><FileCheck className="size-3" /> صدّر DOCX/LaTeX</span>.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
