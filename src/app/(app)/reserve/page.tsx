"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CircleDashed,
  FolderDown,
  Loader2,
  ShieldCheck,
  Sparkles,
  WifiOff,
  Zap,
} from "lucide-react";
import { api, apiBlob } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useAuthStore } from "@/stores/auth";
import { SITUATIONS } from "@/data/situations";
import type { ReserveBatchResult, ReserveStatus } from "@/services/reserve";

/* ============================================================
 * الاحتياطي التربوي — «صندوق الأمان» لانقطاع الأنترنت والذكاء
 * توليد دفعي محلي 100٪ (مذكرات + بطاقات نشط) ثم تصدير ZIP
 * يعمل حتى عند انقطاع الاتصال الكلي.
 * ============================================================ */

const LEVELS = [
  { id: "1AM", name: "السنة الأولى متوسط", short: "1AM" },
  { id: "2AM", name: "السنة الثانية متوسط", short: "2AM" },
  { id: "3AM", name: "السنة الثالثة متوسط", short: "3AM" },
  { id: "4AM", name: "السنة الرابعة متوسط", short: "4AM" },
];

const SUBJECTS = [
  { id: "sub-hist", name: "التاريخ" },
  { id: "sub-geo", name: "الجغرافيا" },
  { id: "sub-civ", name: "التربية المدنية" },
];

export default function ReservePage() {
  const { push } = useToast();
  const [level, setLevel] = React.useState("4AM");
  const [subjectKey, setSubjectKey] = React.useState("sub-hist");
  const [status, setStatus] = React.useState<ReserveStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busySegment, setBusySegment] = React.useState<string | null>(null);
  const [busyAll, setBusyAll] = React.useState(false);
  const [progress, setProgress] = React.useState("");
  const [zipping, setZipping] = React.useState<string | null>(null);
  const [lastCreated, setLastCreated] = React.useState(0);
  /** التقويم التحصيلي لكل مقطع (افتراضي: مفعّل) */
  const [includeExams, setIncludeExams] = React.useState(true);
  /** صفحات التلاميذ HTML داخل ZIP (افتراضي: معطّل) */
  const [includeStudentPages, setIncludeStudentPages] = React.useState(false);

  const levelName = LEVELS.find((l) => l.id === level)?.name ?? "";
  const subjectName = SUBJECTS.find((s) => s.id === subjectKey)?.name ?? "";
  const situationsBySegment = SITUATIONS[level]?.[subjectKey] ?? {};

  const refreshStatus = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<ReserveStatus>(
        `/api/generate/reserve?level=${level}&subjectKey=${subjectKey}`,
      );
      setStatus(data);
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر جلب حالة الاحتياطي",
        description: e instanceof Error ? e.message : undefined,
      });
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, [level, subjectKey, push]);

  React.useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  /* تجهيز مقطع واحد (3 وضعيات + إدماج كلي) — محلي بلا ذكاء اصطناعي */
  async function generateSegment(segment: string) {
    setBusySegment(segment);
    try {
      const result = await api<ReserveBatchResult>("/api/generate/reserve", {
        method: "POST",
        body: JSON.stringify({ level, subjectKey, segments: [segment], includeExams }),
      });
      setLastCreated(result.created.length);
      if (result.examsAdded.length > 0) {
        push({
          tone: "info",
          title: "أُلحق تقويم تحصيلي",
          description: "بدرس الإدماج الكلي القائم — راجعه من صفحة الدرس.",
        });
      }
      if (result.failed.length > 0) {
        push({
          tone: "warning",
          title: "اكتمل التجهيز مع ملاحظات",
          description: `تعذّر: ${result.failed.map((f) => f.title).join("، ")}`,
        });
      } else if (result.created.length > 0) {
        push({
          tone: "success",
          title: `جهّزنا ${result.created.length} وثائق جديدة`,
          description: "مذكرة + بطاقة تعلم نشط لكل وضعية — راجعها ثم اعتمدها.",
        });
      } else {
        push({ tone: "info", title: "هذا المقطع مجهّز سابقًا — لا حاجة للتكرار." });
      }
      await refreshStatus();
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر التجهيز",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBusySegment(null);
    }
  }

  /* تجهيز كل المقاطع الناقصة — واحدًا واحدًا لتتبع التقدم */
  async function generateAll() {
    setBusyAll(true);
    let total = 0;
    try {
      const segments = Object.keys(situationsBySegment);
      for (let i = 0; i < segments.length; i++) {
        const segment = segments[i]!;
        setProgress(`المقطع ${i + 1} من ${segments.length}: ${segment}…`);
        const result = await api<ReserveBatchResult>("/api/generate/reserve", {
          method: "POST",
          body: JSON.stringify({ level, subjectKey, segments: [segment], includeExams }),
        });
        total += result.created.length;
      }
      setLastCreated(total);
      push({
        tone: "success",
        title: total > 0 ? `جهّزنا ${total} وثائق` : "كل الوضعيات مجهّزة سابقًا",
        description:
          total > 0
            ? "حمّل حزمة مضغوطة (تنزيلها وفتحها بعد ذلك) الآن واحتفظ به في هاتفك — أقوى ضمانة ضد الانقطاع."
            : undefined,
      });
      await refreshStatus();
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر إكمال التجهيز",
        description: e instanceof Error ? e.message : undefined,
      });
      await refreshStatus();
    } finally {
      setBusyAll(false);
      setProgress("");
    }
  }

  /* تصدير ZIP وتنزيله على الجهاز */
  async function downloadZip(scope: { segments?: string[]; all?: boolean }) {
    const key = scope.segments?.[0] ?? (scope.all ? "all" : "year");
    setZipping(key);
    try {
      const body: Record<string, unknown> = { level, subjectKey, includeStudentPages };
      if (scope.segments) body.segments = scope.segments;
      if (scope.all) {
        delete body.level;
        delete body.subjectKey;
      }
      const blob = await apiBlob("/api/export/zip", body);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `نبراس-الاحتياطي-${scope.all ? "الكل" : `${level}-${subjectName}`}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      push({
        tone: "success",
        title: "تم التنزيل ✅",
        description: "احفظ الملف في هاتفك أو مفتاح USB — يعمل دون أنترنت دائمًا.",
      });
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر التنزيل",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setZipping(null);
    }
  }

  const totalSituations = status?.totalSituations ?? 0;
  const totalCovered = status?.totalCovered ?? 0;
  const percent = totalSituations > 0 ? Math.round((totalCovered / totalSituations) * 100) : 0;
  const allReady = totalSituations > 0 && totalCovered >= totalSituations;

  return (
    <div className="space-y-6">
      {/* ═══ الترويسة ═══ */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink-900">
            <ShieldCheck className="h-7 w-7 text-teal-700" aria-hidden />
            الاحتياطي التربوي
          </h1>
          <p className="mt-2 max-w-2xl leading-7 text-stone-600">
            صندوق الأمان ضد انقطاع الأنترنت وتعطل مزودي الذكاء الاصطناعي: جهّز مذكرات
            وبطاقات التعلم النشط لكل مقاطع السنة <strong>محليًا وفي ثوانٍ</strong>، ثم حمّلها
            ملفًا واحدًا يظل معك في الهاتف.
          </p>
        </div>
      </div>

      {/* ═══ طبقات الأمان الأربع ═══ */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: Zap, title: "المحرك المحلي", desc: "توليد كامل حتى بلا ذكاء اصطناعي" },
          { icon: Sparkles, title: "وضعيات مرجعية", desc: "بأسلوب المذكرات الجزائرية الأصيل" },
          { icon: FolderDown, title: "حزمة مضغوطة (تنزيلها وفتحها بعد ذلك)", desc: "DOCX يعمل بلا أنترنت نهائيًا" },
          { icon: WifiOff, title: "الموقع دون اتصال", desc: "دروسك المتصفحة تفتح دائمًا" },
        ].map((layer) => (
          <div
            key={layer.title}
            className="flex items-start gap-3 rounded-xl border border-sand-200 bg-white p-3.5 shadow-sm"
          >
            <layer.icon className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" aria-hidden />
            <div>
              <p className="text-sm font-bold text-ink-800">{layer.title}</p>
              <p className="mt-0.5 text-xs leading-5 text-stone-500">{layer.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ═══ الاختيار: مستوى + مادة ═══ */}
      <Card>
        <CardContent className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-bold text-ink-700">المستوى</p>
            <div className="flex flex-wrap gap-2">
              {(() => {
                const userLevels = useAuthStore.getState().user?.levels ?? [];
                const assigned = LEVELS.filter((l) => userLevels.includes(l.id));
                const others = LEVELS.filter((l) => !assigned.includes(l));
                const ordered = [...assigned, ...others];
                return ordered.map((l) => {
                  const mine = userLevels.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setLevel(l.id)}
                      className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                        level === l.id
                          ? "border-teal-700 bg-teal-700 text-white"
                          : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
                      }`}
                    >
                      {l.short} — {l.name}
                      {mine ? <span className={`ms-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-black ${level === l.id ? "bg-white/20" : "bg-brand-50 text-brand-800"}`}>مسند إليك</span> : null}
                    </button>
                  );
                });
              })()}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold text-ink-700">المادة</p>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSubjectKey(s.id)}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                    subjectKey === s.id
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ═══ ملخص السنة + الأزرار الرئيسية ═══ */}
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold text-ink-900">
                {levelName} — {subjectName}
              </p>
              <p className="mt-1 text-sm text-stone-500">
                {loading
                  ? "جارٍ فحص الاحتياطي…"
                  : `${totalCovered} من ${totalSituations} وضعية مجهّزة (${percent}%)`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => void generateAll()}
                disabled={busyAll || busySegment !== null || loading || allReady}
              >
                {busyAll ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    جارٍ التجهيز…
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4" aria-hidden />
                    {allReady ? "كل الوضعيات مجهّزة" : "جهّز المقاطع الناقصة"}
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => void downloadZip({})}
                disabled={zipping !== null || totalCovered === 0}
              >
                {zipping === "year" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <FolderDown className="h-4 w-4" aria-hidden />
                )}
                حمّل ZIP — السنة كاملة
              </Button>
              {status && status.segments.some((s) => s.covered < s.total) && (
                <Button
                  variant="ghost"
                  onClick={() => void downloadZip({ all: true })}
                  disabled={zipping !== null}
                  className="text-stone-500"
                >
                  كل احتياطيّ (كل المواد)
                </Button>
              )}
            </div>
          </div>

          {/* خيارات التجهيز والتصدير */}
          <div className="flex flex-wrap gap-x-6 gap-y-2 border-y border-sand-200 py-3 text-sm">
            <label className="flex cursor-pointer items-center gap-2 text-ink-700" title="امتحان المقطع الرسمي يُرفق بدرس الإدماج الكلي (ساعة ونصف / ساعة وفق القواعد الوطنية)">
              <input
                type="checkbox"
                checked={includeExams}
                onChange={(e) => setIncludeExams(e.target.checked)}
                className="size-4 accent-teal-700"
              />
              التقويم التحصيلي لكل مقطع
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-ink-700" title="ملف HTML مستقل لكل وضعية: وضعية المشكلة + اختبار ذاتي مصحح — يُشارك عبر واتساب أو يُطبع">
              <input
                type="checkbox"
                checked={includeStudentPages}
                onChange={(e) => setIncludeStudentPages(e.target.checked)}
                className="size-4 accent-teal-700"
              />
              صفحات التلاميذ في ZIP
            </label>
          </div>

          {/* شريط التقدم */}
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-sand-200">
            <div
              className="h-full rounded-full bg-teal-600 transition-all duration-500"
              style={{ width: `${percent}%` }}
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>

          {progress && (
            <p className="flex items-center gap-2 text-sm font-medium text-teal-800">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {progress}
            </p>
          )}

          {lastCreated > 0 && !busyAll && (
            <p className="rounded-lg bg-teal-50 px-4 py-2.5 text-sm text-teal-900">
              أُضيفت {lastCreated} وثيقة إلى{" "}
              <Link href="/lessons" className="font-bold underline">
                دروسي
              </Link>{" "}
              موسومة «احتياطي» — راجعها واعتمدها قبل الاستعمال الصفي.
            </p>
          )}
        </CardContent>
      </Card>

      {/* ═══ مقاطع السنة ═══ */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-stone-400">
          <Loader2 className="h-8 w-8 animate-spin" aria-hidden />
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(situationsBySegment).map(([segment, situations], segIndex) => {
            const segStatus = status?.segments.find((s) => s.segment === segment);
            const covered = segStatus?.covered ?? 0;
            const total = situations.length;
            const complete = covered >= total;
            const coveredTitles = new Set(segStatus?.lessons.map((l) => l.title) ?? []);
            return (
              <Card key={segment} className={complete ? "border-teal-300" : undefined}>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-black ${
                          complete ? "bg-teal-100 text-teal-800" : "bg-sand-100 text-stone-500"
                        }`}
                        aria-hidden
                      >
                        {segIndex + 1}
                      </span>
                      <div>
                        <p className="font-bold text-ink-900">{segment}</p>
                        <p className="text-xs text-stone-500">
                          {covered} من {total} وضعية مجهّزة
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={complete ? "default" : covered > 0 ? "amber" : "sand"}>
                        {complete ? "جاهز ✓" : covered > 0 ? "ناقص" : "غير مجهّز"}
                      </Badge>
                      {segStatus?.hasExam && (
                        <Badge tone="blue" title="التقويم التحصيلي للمقطع مولد ومرفق بدرس الإدماج الكلي">
                          مع تحصيلي ✓
                        </Badge>
                      )}
                      {!complete && (
                        <Button
                          size="sm"
                          onClick={() => void generateSegment(segment)}
                          disabled={busyAll || busySegment !== null}
                        >
                          {busySegment === segment ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                          ) : (
                            <Zap className="h-4 w-4" aria-hidden />
                          )}
                          جهّز المقطع
                        </Button>
                      )}
                      {covered > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void downloadZip({ segments: [segment] })}
                          disabled={zipping !== null}
                        >
                          {zipping === segment ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                          ) : (
                            <FolderDown className="h-4 w-4" aria-hidden />
                          )}
                          ZIP المقطع
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* الوضعيات */}
                  <ul className="grid gap-2 md:grid-cols-2">
                    {situations.map((situation) => {
                      const isCovered = coveredTitles.has(situation.title);
                      return (
                        <li
                          key={situation.title}
                          className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm ${
                            isCovered
                              ? "border-teal-200 bg-teal-50/60 text-ink-800"
                              : "border-sand-200 bg-white text-stone-600"
                          }`}
                        >
                          {isCovered ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" aria-hidden />
                          ) : (
                            <CircleDashed className="h-4 w-4 shrink-0 text-stone-400" aria-hidden />
                          )}
                          <span className="truncate" title={situation.title}>
                            {situation.title}
                            {situation.integration && (
                              <span className="ms-1.5 text-xs font-semibold text-amber-700">
                                (إدماج كلي)
                              </span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ═══ كيف تستعمل صندوق الأمان؟ ═══ */}
      <Card>
        <CardContent className="space-y-3 text-sm leading-7 text-stone-600">
          <p className="font-bold text-ink-800">كيف يعمل صندوق الأمان؟</p>
          <ol className="list-inside list-decimal space-y-1.5">
            <li>
              اختر المستوى والمادة واضغط «جهّز المقاطع الناقصة» — التوليد <strong>محلي 100٪</strong>{" "}
              (وضعيات مرجعية حقيقية + استراتيجيات موصى بها) ولا يعتمد على أي مزود ذكاء اصطناعي.
            </li>
            <li>
              كل وضعية تحصل على <strong>مذكرة كاملة</strong> (الوضعية الانطلاقية، التعليمات،
              الإدماج الجزئي المضمّن) + <strong>بطاقة تعلم نشط</strong> موسومة «احتياطي».
            </li>
            <li>
              حمّل حزمة مضغوطة (تنزيلها وفتحها بعد ذلك) — مجلد لكل مقطع، مذكرة وبطاقة لكل وضعية بصيغة ملف Word تفتح في Word
              و WPS و LibreOffice.
            </li>
            <li>
              انسخ الملف إلى هاتفك ومفتاح USB — عند انقطاع الأنترنت تكون الوثائق بين يديك فورًا.
            </li>
            <li>
              ثبّت التطبيق من قائمة المتصفح («إضافة إلى الشاشة الرئيسية») — تفتح الدروس التي
              تصفحتها سابقًا حتى دون اتصال.
            </li>
          </ol>
          <p className="rounded-lg bg-amber-50 px-4 py-2.5 text-amber-900">
            ملاحظة تربوية: وثائق الاحتياطي مسودات جاهزة البنية — راجعها وعدّل تفاصيلها بما
            يناسب قسمك، ويمكنك لاحقًا إعادة توليد أي مذكرة بالذكاء الاصطناعي من صفحة الدرس.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
