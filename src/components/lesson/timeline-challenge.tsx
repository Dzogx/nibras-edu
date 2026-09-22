"use client";

import * as React from "react";
import { Loader2, Map, Send, Zap } from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/* ============================================================
 * الخط الزمني + وضعية التحدي — لوحتان في صفحة الدرس
 * ============================================================ */

/* ─── الخط الزمني ─── */

export function TimelinePanel({
  level,
  subjectKey,
}: {
  level: string;
  subjectKey: string;
}) {
  function openTimeline() {
    const url = `/api/timeline?level=${level}&subject=${subjectKey}`;
    window.open(url, "_blank");
  }

  return (
    <Card>
      <CardContent className="p-6 text-center">
        <Map className="mx-auto size-12 text-brand-700" aria-hidden />
        <h3 className="mt-3 text-lg font-black text-ink-900">الخط الزمني الحي</h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-500">
          رحلة المقطع كاملة كمحطات على خط زمني قابل للتمرير — كل محطة تحمل عنوان
          الوضعية ومفاهيمها وسؤالًا تحفيزيًا. مثالي للتاريخ والجغرافيا.
        </p>
        <Button onClick={openTimeline} className="mt-4">
          <Map className="size-4" aria-hidden />
          افتح الخط الزمني
        </Button>
      </CardContent>
    </Card>
  );
}

/* ─── وضعية التحدي ─── */

interface ChallengeResponse {
  challenge: {
    title: string;
    situation: string;
    hint: string;
    questions: { text: string; type: string; options?: string[]; answer?: string }[];
  };
  html: string;
}

export function ChallengePanel({ lessonId }: { lessonId: string }) {
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<ChallengeResponse | null>(null);
  const [error, setError] = React.useState("");

  async function generate() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await api<ChallengeResponse>("/api/generate/challenge", {
        method: "POST",
        body: JSON.stringify({ lessonId }),
      });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر التوليد");
    } finally {
      setLoading(false);
    }
  }

  function downloadHtml() {
    if (!result) return;
    const blob = new Blob([result.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `تحدي-${result.challenge.title.slice(0, 30)}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function shareWhatsApp() {
    if (!result) return;
    const text = `⚡ تحدٍ جديد في الاجتماعيات!\n\n${result.challenge.title}\n\n${result.challenge.situation}\n\nحمّل التحدي من هنا (أرسله كملف):`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  return (
    <Card>
      <CardContent className="p-5">
        <h3 className="flex items-center gap-2 text-sm font-black text-ink-900">
          <Zap className="size-5 text-amber-600" aria-hidden />
          وضعية التحدي — من هذا الدرس بروح المنافسة
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-500">
          وضعية أصعب من الأصلية بروح المسابقة — تُولَّد بالذكاء الاصطناعي من مذكرتك
          الفعلية، ثم تُشارك مع التلاميذ كصفحة HTML مستقلة بتصحيح فوري ونتيجة نهائية.
        </p>

        <Button onClick={() => void generate()} disabled={loading} className="mt-4 w-full">
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              يصمم التحدي من مذكرتك…
            </>
          ) : (
            <>
              <Zap className="size-4" aria-hidden />
              ولّد تحدي الأسبوع
            </>
          )}
        </Button>
        {error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}

        {result && (
          <div className="mt-5 space-y-4 border-t border-sand-200 pt-4">
            <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
              <p className="text-sm font-black text-amber-900">{result.challenge.title}</p>
              <p className="mt-2 text-[13px] leading-relaxed text-amber-800">
                {result.challenge.situation}
              </p>
              <p className="mt-2 text-xs text-amber-600">💡 تلميح: {result.challenge.hint}</p>
            </div>

            <p className="text-center text-xs text-ink-500">
              {result.challenge.questions.length} أسئلة — تصحيح فوري داخل الملف
            </p>

            <div className="flex flex-wrap gap-2">
              <Button onClick={downloadHtml} variant="outline" size="sm">
                <Send className="size-4" aria-hidden />
                حمّل ملف التحدي
              </Button>
              <Button onClick={shareWhatsApp} size="sm" className="bg-[#25D366] hover:bg-[#1DA851]">
                شارك عبر واتساب
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
