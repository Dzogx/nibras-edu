"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Layers, Printer, CheckCircle2, XCircle, Loader2, ArrowLeft, BookOpenText, GraduationCap, Landmark, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "@/components/ui/toast";
import { streamGeneration } from "@/lib/api-client";
import { cn } from "@/lib/utils";

/* ============================================================
 * سلسلة المقطع — مقطع كامل بضغطة واحدة
 * الوضعيات التعليمية الثلاث + الإدماج الكلي + اختبار المقطع،
 * بالتسلسل الرسمي من البرنامج السنوي، جاهزة للطبع حزمة واحدة.
 * ============================================================ */

const LEVELS = [
  { id: "1AM", name: "السنة الأولى متوسط" },
  { id: "2AM", name: "السنة الثانية متوسط" },
  { id: "3AM", name: "السنة الثالثة متوسط" },
  { id: "4AM", name: "السنة الرابعة متوسط" },
];

const SUBJECTS = [
  { id: "sub-hist", name: "التاريخ", icon: Landmark },
  { id: "sub-geo", name: "الجغرافيا", icon: GraduationCap },
  { id: "sub-civ", name: "التربية المدنية", icon: BookOpenText },
];

interface SegmentOption {
  name: string;
  situations: { title: string; integration: boolean }[];
}

type StepStatus = "pending" | "running" | "done" | "failed";

interface ChainStepUi {
  key: string;
  title: string;
  status: StepStatus;
}

interface ChainDone {
  segment: string;
  lessonIds: string[];
  printIds: string;
  steps: { key: string; title: string; status: string; lessonId?: string }[];
}

export default function SegmentChainPage() {
  const router = useRouter();
  const { push } = useToast();
  const user = useAuthStore((s) => s.user);

  const [level, setLevel] = React.useState<string>("");
  const [subjectKey, setSubjectKey] = React.useState<string>("");
  const [segment, setSegment] = React.useState<string>("");
  /* T1: تعبئة مسبقة من رابط البحث الشامل (?level=&subjectKey=&segment=) — بلا SSR */
  const prefillRef = React.useRef({ segment: "" });
  React.useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const lv = p.get("level") ?? "";
    const sk = p.get("subjectKey") ?? "";
    prefillRef.current.segment = p.get("segment") ?? "";
    if (lv) setLevel(lv);
    if (sk) setSubjectKey(sk);
  }, []);
  const [segments, setSegments] = React.useState<SegmentOption[]>([]);
  const [depth, setDepth] = React.useState<"memos" | "full">("memos");
  const [includeExam, setIncludeExam] = React.useState(true);
  const [learnerCount, setLearnerCount] = React.useState<number>(40);
  const [running, setRunning] = React.useState(false);
  const [steps, setSteps] = React.useState<ChainStepUi[]>([]);
  const [done, setDone] = React.useState<ChainDone | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  /* المستويات المسندة أولًا */
  const userLevels = React.useMemo(() => user?.levels ?? [], [user?.levels]);
  const orderedLevels = React.useMemo(
    () => [...LEVELS].sort((a, b) => Number(userLevels.includes(b.id)) - Number(userLevels.includes(a.id))),
    [userLevels],
  );

  /* جلب مقاطع المادة عند اكتمال الاختيار */
  React.useEffect(() => {
    if (!level || !subjectKey) return;
    setSegment("");
    setSegments([]);
    fetch(`/api/generate/segment-chain?level=${level}&subjectKey=${subjectKey}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        const list = (d.segments ?? []) as SegmentOption[];
        setSegments(list);
        const want = prefillRef.current.segment;
        if (want && list.some((x) => x.name === want)) {
          setSegment(want);
          prefillRef.current.segment = "";
        }
      })
      .catch(() => setSegments([]));
  }, [level, subjectKey]);

  async function start() {
    if (!level || !subjectKey || !segment) return;
    setRunning(true);
    setError(null);
    setDone(null);
    setSteps([]);
    try {
      await streamGeneration(
        "/api/generate/segment-chain",
        {
          level,
          subjectKey,
          unit: segment,
          depth,
          includeExam,
          learnerCount,
          region: user?.wilaya || undefined,
        },
        (event) => {
          const evt = event as {
            type: string;
            key?: string;
            title?: string;
            status?: StepStatus;
            result?: ChainDone;
            message?: string;
          };
          if (evt.type === "step" && evt.key && evt.title) {
            setSteps((prev) => {
              const exists = prev.some((s) => s.key === evt.key);
              if (exists) {
                return prev.map((s) => (s.key === evt.key ? { ...s, status: evt.status ?? s.status } : s));
              }
              return [...prev, { key: evt.key!, title: evt.title!, status: evt.status ?? "running" }];
            });
          } else if (evt.type === "done" && evt.result) {
            setDone(evt.result);
            push({ tone: "success", title: "اكتملت سلسلة المقطع 🎉", description: `${evt.result.segment}` });
            router.refresh();
          } else if (evt.type === "error") {
            setError(evt.message ?? "تعذّر توليد السلسلة.");
          }
        },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر توليد السلسلة.");
    } finally {
      setRunning(false);
    }
  }

  const selectedSegment = segments.find((s) => s.name === segment);

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <div className="flex items-center gap-3">
        <Link
          href="/generate"
          aria-label="عودة إلى التوليد"
          className="flex size-10 items-center justify-center rounded-xl border border-sand-300 bg-white text-ink-600 transition-colors hover:bg-sand-50"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-ink-900">
            <Layers className="size-6 text-brand-700" aria-hidden />
            سلسلة المقطع
          </h1>
          <p className="text-xs text-ink-500">
            مقطع كامل بضغطة واحدة: الوضعيات الثلاث + الإدماج الكلي + اختبار المقطع — بالتسلسل الرسمي
          </p>
        </div>
      </div>

      {done ? (
        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-brand-800">
              <CheckCircle2 className="size-5" aria-hidden />
              اكتملت سلسلة «{done.segment}»
            </h2>
            <ul className="space-y-2">
              {done.steps.map((s) => (
                <li key={s.key} className="flex items-center justify-between gap-3 rounded-xl border border-sand-200 bg-white px-3.5 py-2.5">
                  <span className="flex items-center gap-2 text-sm font-bold">
                    {s.status === "done" ? (
                      <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
                    ) : (
                      <XCircle className="size-4 text-red-500" aria-hidden />
                    )}
                    {s.title}
                  </span>
                  {s.lessonId && (
                    <Link href={`/lessons/${s.lessonId}`} className="text-xs font-bold text-brand-700 hover:underline">
                      افتح الدرس ←
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/print/segment?ids=${done.printIds}`}
                target="_blank"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white shadow-soft transition-opacity hover:opacity-90"
              >
                <Printer className="size-4" aria-hidden />
                طباعة السلسلة كاملة
              </Link>
              <Link
                href="/lessons"
                className="inline-flex items-center rounded-xl border border-sand-300 bg-white px-4 py-2.5 text-sm font-bold text-ink-700 transition-colors hover:bg-sand-50"
              >
                كل دروسي
              </Link>
            </div>
            <p className="text-xs text-ink-500">
              نصيحة: راجع كل مذكرة واعتمدها قبل التوزيع — الناتج مسودة بيدك أنت.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* 1) المادة والمستوى */}
          <Card>
            <CardContent className="space-y-4 p-6">
              <h2 className="text-base font-bold text-ink-900">1 · المادة والمستوى</h2>
              <div className="grid grid-cols-3 gap-2">
                {SUBJECTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSubjectKey(s.id)}
                    disabled={running}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl border p-3.5 transition-colors",
                      subjectKey === s.id ? "border-brand-600 bg-brand-50" : "border-sand-200 bg-white hover:bg-sand-50",
                    )}
                  >
                    <s.icon className={cn("size-6", subjectKey === s.id ? "text-brand-700" : "text-ink-500")} aria-hidden />
                    <span className="text-sm font-bold">{s.name}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {orderedLevels.map((l) => {
                  const assigned = userLevels.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setLevel(l.id)}
                      disabled={running}
                      className={cn(
                        "rounded-2xl border p-2.5 text-xs font-bold transition-colors",
                        level === l.id ? "border-brand-600 bg-brand-50 text-brand-800" : "border-sand-200 bg-white text-ink-700 hover:bg-sand-50",
                      )}
                    >
                      {l.name}
                      {assigned && <span className="ms-1 rounded-full bg-gold-100 px-1.5 text-xs text-gold-700">مسند</span>}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* 2) المقطع */}
          {level && subjectKey && (
            <Card>
              <CardContent className="space-y-3 p-6">
                <h2 className="text-base font-bold text-ink-900">2 · اختر المقطع</h2>
                {segments.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-ink-500">
                    <Loader2 className="size-4 animate-spin" aria-hidden /> يجلب المقاطع...
                  </p>
                ) : (
                  <div className="space-y-2">
                    {segments.map((seg) => (
                      <button
                        key={seg.name}
                        type="button"
                        onClick={() => setSegment(seg.name)}
                        disabled={running}
                        className={cn(
                          "w-full rounded-2xl border p-3.5 text-start transition-colors",
                          segment === seg.name ? "border-brand-600 bg-brand-50" : "border-sand-200 bg-white hover:bg-sand-50",
                        )}
                      >
                        <span className="block text-sm font-bold text-ink-900">{seg.name}</span>
                        <span className="mt-1 block text-xs leading-relaxed text-ink-500">
                          {seg.situations.map((s) => (s.integration ? "إدماج كلي" : s.title)).join(" ← ")}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* 3) الخيارات */}
          {segment && selectedSegment && (
            <Card>
              <CardContent className="space-y-4 p-6">
                <h2 className="text-base font-bold text-ink-900">3 · خيارات السلسلة</h2>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setDepth("memos")}
                    disabled={running}
                    className={cn("rounded-2xl border p-3 text-start transition-colors", depth === "memos" ? "border-brand-600 bg-brand-50" : "border-sand-200 bg-white hover:bg-sand-50")}
                  >
                    <span className="block text-sm font-bold">المذكرات فقط</span>
                    <span className="block text-xs text-ink-500">مذكرة لكل وضعية + اختبار — الأسرع (دقيقتان تقريبًا)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDepth("full")}
                    disabled={running}
                    className={cn("rounded-2xl border p-3 text-start transition-colors", depth === "full" ? "border-brand-600 bg-brand-50" : "border-sand-200 bg-white hover:bg-sand-50")}
                  >
                    <span className="block text-sm font-bold">حزمة كاملة لكل وضعية</span>
                    <span className="block text-xs text-ink-500">مذكرة + أنشطة + بطاقة + خريطة + تقويم — أطول وأثقل للحوصة</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-sm font-bold">
                    <input type="checkbox" checked={includeExam} onChange={(e) => setIncludeExam(e.target.checked)} disabled={running} className="size-4 accent-brand-700" />
                    اختبار نهاية المقطع
                  </label>
                  <label className="flex items-center gap-2 text-sm font-bold">
                    عدد المتعلمين
                    <input
                      type="number" min={1} max={120} value={learnerCount}
                      onChange={(e) => setLearnerCount(Number(e.target.value) || 40)}
                      disabled={running}
                      className="w-20 rounded-lg border border-sand-300 bg-white px-2 py-1.5 text-sm"
                    />
                  </label>
                </div>
                <p className="rounded-xl bg-gold-100/60 p-3 text-xs leading-relaxed text-ink-700">
                  السلسلة تستهلك <b>{(selectedSegment.situations.length)} من حصتك الشهرية</b> (درس لكل وضعية).
                  {user?.wilaya ? ` الوضعيات متجذرة في ولاية ${user.wilaya}.` : ""}
                </p>
                <Button onClick={start} disabled={running} className="w-full gap-2 py-3">
                  {running ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
                  {running ? "نبراس يبني السلسلة..." : `ولّد سلسلة «${segment}»`}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* التقدم */}
          {(running || steps.length > 0) && !done && (
            <Card>
              <CardContent className="space-y-2.5 p-6">
                <h2 className="text-base font-bold text-ink-900">تقدم السلسلة</h2>
                {steps.map((s) => (
                  <div key={s.key} className="flex items-center gap-2.5 text-sm">
                    {s.status === "running" && <Loader2 className="size-4 animate-spin text-brand-700" aria-hidden />}
                    {s.status === "done" && <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />}
                    {s.status === "failed" && <XCircle className="size-4 text-red-500" aria-hidden />}
                    <span className={cn("font-bold", s.status === "failed" ? "text-red-600" : "text-ink-800")}>{s.title}</span>
                    {s.status === "running" && <span className="text-xs text-ink-500">جارٍ...</span>}
                  </div>
                ))}
                {error && (
                  <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
                )}
              </CardContent>
            </Card>
          )}

          {error && steps.length === 0 && !running && (
            <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
          )}
        </>
      )}
    </div>
  );
}
