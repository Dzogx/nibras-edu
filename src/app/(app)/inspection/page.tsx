"use client";

import * as React from "react";
import Link from "next/link";
import {
  BadgeCheck,
  ClipboardCheck,
  FileDown,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { api, apiBlob } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * ملف التفتيش — مذكرة التحضير السنوية في وثيقة رسمية واحدة
 * غلاف + فهرس + المذكرات بترتيب المخطط الرسمي + سجل التقويم
 * ============================================================ */

const LEVELS = [
  { id: "1AM", name: "السنة الأولى متوسط" },
  { id: "2AM", name: "السنة الثانية متوسط" },
  { id: "3AM", name: "السنة الثالثة متوسط" },
  { id: "4AM", name: "السنة الرابعة متوسط" },
];

const SUBJECTS = [
  { id: "sub-hist", name: "التاريخ" },
  { id: "sub-geo", name: "الجغرافيا" },
  { id: "sub-civ", name: "التربية المدنية" },
];

interface LessonsResponse {
  lessons: {
    id: string;
    title: string;
    level: string;
    subject: string;
    unit: string;
    status: string;
    tags: string[];
    createdAt: string;
    resourceCounts: Record<string, number>;
  }[];
}

export default function InspectionPage() {
  const { push } = useToast();
  const [level, setLevel] = React.useState("4AM");
  const [subjectKey, setSubjectKey] = React.useState("sub-hist");
  const [lessons, setLessons] = React.useState<LessonsResponse["lessons"]>([]);
  const [loading, setLoading] = React.useState(true);
  const [onlyApproved, setOnlyApproved] = React.useState(false);
  const [building, setBuilding] = React.useState(false);
  const [lastBuild, setLastBuild] = React.useState(0);

  const levelName = LEVELS.find((l) => l.id === level)?.name ?? "";
  const subjectName = SUBJECTS.find((s) => s.id === subjectKey)?.name ?? "";

  React.useEffect(() => {
    setLoading(true);
    api<LessonsResponse>("/api/lessons")
      .then((d) => setLessons(d.lessons ?? []))
      .catch(() => setLessons([]))
      .finally(() => setLoading(false));
  }, []);

  /* مذكرات هذا المستوى/المادة فقط */
  const matching = React.useMemo(
    () =>
      lessons
        .filter(
          (l) =>
            l.level === levelName &&
            l.subject === subjectName &&
            (l.resourceCounts?.lesson_plan ?? 0) > 0,
        )
        .sort((a, b) => (a.unit ?? "").localeCompare(b.unit ?? "", "ar")),
    [lessons, levelName, subjectName],
  );
  const withMemo = matching; // كلها ذات مذكرة بعد الفلترة
  const reserveCount = withMemo.filter((l) => l.tags?.includes("احتياطي")).length;
  const readyToBuild = withMemo.length > 0 && !loading;

  async function buildFile() {
    setBuilding(true);
    try {
      const blob = await apiBlob("/api/export/inspection", {
        level,
        subjectKey,
        onlyApproved,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ملف-التفتيش-${level}-${subjectName}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setLastBuild(withMemo.length);
      push({
        tone: "success",
        title: "ملف التفتيش جاهز ✅",
        description: "اطبعه وألّفه في ملف — الغلاف والفهرس والمذكرات وسجل التقويم في وثيقة واحدة.",
      });
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر إنشاء الملف",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBuilding(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* ═══ الترويسة ═══ */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink-900">
          <ClipboardCheck className="h-7 w-7 text-teal-700" aria-hidden />
          ملف التفتيش
        </h1>
        <p className="mt-2 max-w-3xl leading-7 text-stone-600">
          مذكرة التحضير السنوية في <strong>وثيقة رسمية واحدة جاهزة للطبع</strong>: غلاف باسمك
          ومؤسستك، فهرس الوضعيات بترتيب المخطط الرسمي، كل المذكرات، وسجل التقويم — لأن زيارة
          المفتش لا تستأذن 🌿
        </p>
      </div>

      {/* ═══ الاختيار ═══ */}
      <Card>
        <CardContent className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-bold text-ink-700">المستوى</p>
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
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
                  {l.id}
                </button>
              ))}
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 pt-4">
            <div className="flex items-center gap-3 text-sm">
              {loading ? (
                <span className="flex items-center gap-2 text-stone-600">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> جارٍ فحص مذكراتك…
                </span>
              ) : withMemo.length > 0 ? (
                <>
                  <Badge tone="default">
                    {withMemo.length} مذكرة ({reserveCount} احتياطية)
                  </Badge>
                  <label className="flex cursor-pointer items-center gap-2 text-stone-600">
                    <input
                      type="checkbox"
                      checked={onlyApproved}
                      onChange={(e) => setOnlyApproved(e.target.checked)}
                      className="size-4 accent-teal-700"
                    />
                    المعتمدة فقط
                  </label>
                </>
              ) : (
                <Badge tone="amber">لا مذكرات لهذا الاختيار بعد</Badge>
              )}
            </div>
            <Button onClick={() => void buildFile()} disabled={!readyToBuild || building}>
              {building ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <FileDown className="h-4 w-4" aria-hidden />
              )}
              جهّز ملف التفتيش (ملف Word)
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ═══ المعاينة ═══ */}
      {!loading && withMemo.length > 0 && (
        <Card>
          <CardContent className="space-y-3">
            <p className="font-bold text-ink-800">سيُضمّن الملف:</p>
            <ul className="space-y-2">
              {withMemo.map((lesson, i) => (
                <li
                  key={lesson.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-sand-200 bg-white px-3 py-2 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0 text-xs font-black text-teal-700">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate text-ink-800" title={lesson.title}>
                      {lesson.title}
                    </span>
                    {lesson.tags?.includes("احتياطي") && (
                      <Badge tone="sand" className="shrink-0">
                        احتياطي
                      </Badge>
                    )}
                  </span>
                  <span className="shrink-0 text-xs text-stone-600">{lesson.unit}</span>
                </li>
              ))}
            </ul>
            <p className="rounded-lg bg-teal-50 px-4 py-2.5 text-sm text-teal-900">
              إضافة إلى: الغلاف الرسمي + فهرس بالحالة (معتمدة/مسودة) وتاريخ الإعداد + سجل وثائق
              التقويم ({withMemo.reduce((a, l) => a + (l.resourceCounts?.assessment ?? 0), 0)}{" "}
              وثيقة تقويم) + خانة تأشير المفتش.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ═══ إرشادات صادقة ═══ */}
      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <CardContent className="space-y-2 text-sm leading-7 text-stone-600">
            <p className="flex items-center gap-2 font-bold text-ink-800">
              <BadgeCheck className="h-5 w-5 text-teal-700" aria-hidden />
              قبل التفتيش
            </p>
            <ol className="list-inside list-decimal space-y-1">
              <li>اعتمد المذكرات التي ستُعرض (المسودات تظهر موسومة في الفهرس).</li>
              <li>أضف اسم مؤسستك من صفحة «الجدول الأسبوعي» ليظهر في الغلاف.</li>
              <li>اطبع الملف وألّفه — وثيقة واحدة تغني عن ليلة تجميع.</li>
            </ol>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 text-sm leading-7 text-stone-600">
            <p className="flex items-center gap-2 font-bold text-ink-800">
              <ShieldAlert className="h-5 w-5 text-amber-600" aria-hidden />
              بصراحة تربوية
            </p>
            <p>
              الملف يجمع كل مذكراتك (ذكاء اصطناعي أو محلية) بترتيب المخطط الرسمي — لكن المفتش
              يسأل عن <strong>قسمك أنت</strong>: راجع المسودات وعدّل ما يخص مستواك الحقيقي
              قبل الطباعة. الوثيقة تريحك من التجميع لا من التبصر.
            </p>
            {lastBuild > 0 && (
              <p className="text-xs text-teal-700">
                آخر ملف: {lastBuild} مذكرة —{" "}
                <Link href="/lessons" className="underline">
                  من دروسي
                </Link>
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
