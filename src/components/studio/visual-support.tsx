"use client";

import * as React from "react";
import { BookOpen, Download, Loader2, Printer, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateSceneImage, randomSeed } from "@/services/studio/scene-image";

/* ============================================================
 * السند المصوّر — سند تربوي قابل للطباعة
 * خلفية من الذكاء الاصطناعي (مجانية) + النص العربي يُركَّب
 * برمجيًا فوقها بدقة (نماذج الصور تشوّه العربية).
 * A4 عمودي · توقيع «تصور فني» للأمانة التربوية.
 * ============================================================ */

interface VisualSupportProps {
  lessonTitle: string;
  subject: string;
  /** سطر التوجيه/السؤال — يُعبأ مسبقًا من محتوى الدرس */
  suggestedQuestion: string;
  /** برومبت الخلفية بالإنجليزية */
  backgroundPrompt: string;
}

/** لفّ النص العربي على أسطر حسب عرض متاح */
function wrapArabic(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

export function VisualSupport({ lessonTitle, subject, suggestedQuestion, backgroundPrompt }: VisualSupportProps) {
  const [title, setTitle] = React.useState(lessonTitle);
  const [question, setQuestion] = React.useState(suggestedQuestion);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [bgUrl, setBgUrl] = React.useState<string | null>(null);
  const bgBlobRef = React.useRef<Blob | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = React.useState(false);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const blob = await generateSceneImage(backgroundPrompt, {
        seed: randomSeed(),
        width: 1024,
        height: 1024,
      });
      bgBlobRef.current = blob;
      setBgUrl(URL.createObjectURL(blob));
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر توليد الخلفية — أعد المحاولة");
    } finally {
      setBusy(false);
    }
  }

  /* تركيب السند كلما توفرت الخلفية أو تغيّر النص */
  React.useEffect(() => {
    if (!bgUrl || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;
    const W = 1240, H = 1754; // A4 @150dpi
    const img = new Image();
    img.onload = () => {
      /* الخلفية: غطاء كامل بقصّ مركزي */
      const scale = Math.max(W / img.width, H / img.height);
      const iw = img.width * scale, ih = img.height * scale;
      ctx.fillStyle = "#0e211d";
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(img, (W - iw) / 2, (H - ih) / 2, iw, ih);

      /* تعتيم متدرج سفلي — قابلية القراءة أولًا */
      const grad = ctx.createLinearGradient(0, H * 0.45, 0, H);
      grad.addColorStop(0, "rgba(7,41,35,0)");
      grad.addColorStop(0.55, "rgba(7,41,35,0.82)");
      grad.addColorStop(1, "rgba(7,41,35,0.97)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, H * 0.45, W, H * 0.55);

      ctx.direction = "rtl";
      ctx.textAlign = "center";

      /* الشارة */
      ctx.fillStyle = "#e9d28a";
      ctx.font = "700 30px 'Noto Kufi Arabic', 'Segoe UI', Tahoma, sans-serif";
      ctx.fillText(`نبراس · ${subject || "الاجتماعيات"}`, W / 2, H - 560);

      /* العنوان */
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 64px 'Noto Kufi Arabic', 'Segoe UI', Tahoma, sans-serif";
      const titleLines = wrapArabic(ctx, title, W - 180, 2);
      titleLines.forEach((l, i) => ctx.fillText(l, W / 2, H - 480 + i * 78));

      /* السؤال/التوجيه داخل إطار ذهبي */
      const qTop = H - 460 + titleLines.length * 78;
      ctx.fillStyle = "rgba(233,210,138,0.12)";
      ctx.strokeStyle = "rgba(233,210,138,0.7)";
      ctx.lineWidth = 3;
      const qH = 170;
      ctx.beginPath();
      ctx.roundRect(90, qTop, W - 180, qH, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e9d28a";
      ctx.font = "700 38px 'Noto Kufi Arabic', 'Segoe UI', Tahoma, sans-serif";
      const qLines = wrapArabic(ctx, question, W - 260, 3);
      qLines.forEach((l, i) => ctx.fillText(l, W / 2, qTop + 62 + i * 52));

      /* التذييل الصادق */
      ctx.fillStyle = "rgba(223,240,235,0.75)";
      ctx.font = "400 26px 'Noto Kufi Arabic', 'Segoe UI', Tahoma, sans-serif";
      ctx.fillText("تصوّر فني مولَّد بالذكاء الاصطناعي — ليس وثيقة تاريخية أصلية", W / 2, H - 66);

      /* شريط الهوية */
      const strip = ctx.createLinearGradient(0, 0, W, 0);
      strip.addColorStop(0, "#c9a227");
      strip.addColorStop(0.5, "#e9d28a");
      strip.addColorStop(1, "#c9a227");
      ctx.fillStyle = strip;
      ctx.fillRect(0, H - 14, W, 14);
      setReady(true);
    };
    img.src = bgUrl;
  }, [bgUrl, title, question, subject]);

  function download() {
    canvasRef.current?.toBlob((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nibras-sanad-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  return (
    <div className="rounded-2xl border border-brand-200 bg-white p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold text-ink-900">
        <BookOpen className="size-5 text-brand-700" aria-hidden />
        السند المصوّر — {lessonTitle}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-500">
        خلفية من الذكاء الاصطناعي مجانًا + نصك العربي يُركَّب فوقها بدقة كاملة — جاهز للطباعة A4 أو العرض
      </p>

      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        {/* المدخلات */}
        <div className="space-y-3">
          <div>
            <label className="text-xs font-bold text-ink-500">عنوان السند</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              className="mt-1 w-full rounded-xl border border-sand-200 bg-sand-50 p-3 text-sm font-bold text-ink-900 outline-none focus:border-brand-500 focus:bg-white"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-ink-500">التوجيه / السؤال (يظهر داخل الإطار الذهبي)</label>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={3}
              maxLength={200}
              className="mt-1 w-full rounded-xl border border-sand-200 bg-sand-50 p-3 text-sm leading-relaxed text-ink-800 outline-none focus:border-brand-500 focus:bg-white"
            />
          </div>
          <Button onClick={() => void generate()} disabled={busy} className="w-full">
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                يرسم الخلفية… (10-40 ثانية)
              </>
            ) : (
              <>
                <Wand2 className="size-4" aria-hidden />
                {bgUrl ? "ولّد خلفية أخرى" : "ولّد خلفية السند مجانًا"}
              </>
            )}
          </Button>
          {error && <p className="rounded-lg bg-amber-50 p-2.5 text-xs font-bold text-amber-800">{error}</p>}
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => window.print()} disabled={!ready} className="flex-1">
              <Printer className="size-4" aria-hidden />
              اطبع
            </Button>
            <Button onClick={download} disabled={!ready} className="flex-1 bg-gold-500 text-brand-950 hover:bg-gold-400">
              <Download className="size-4" aria-hidden />
              نزّل PNG
            </Button>
          </div>
        </div>

        {/* المعاينة */}
        <div>
          {bgUrl ? (
            <canvas
              ref={canvasRef}
              width={1240}
              height={1754}
              className="w-full rounded-xl border border-sand-200 bg-sand-100 print:border-0"
            />
          ) : (
            <div className="flex h-72 items-center justify-center rounded-xl border-2 border-dashed border-sand-300 bg-sand-50 text-sm font-bold text-ink-400">
              ولّد الخلفية لترى السند كاملًا
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
