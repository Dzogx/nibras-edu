"use client";

import * as React from "react";
import {
  Clapperboard,
  Copy,
  Image as ImageIcon,
  Check,
  Upload,
  X,
  Sparkles,
  Loader2,
  Download,
  Volume2,
  Wand2,
  Film,
  CreditCard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { STUDIO_VOICES, type StudioScenario, type StudioVoice } from "@/schemas/studio";
import { api } from "@/lib/api-client";
import { generateSceneImage, randomSeed } from "@/services/studio/scene-image";
import { VisualSupport } from "@/components/studio/visual-support";

/* ============================================================
 * استوديو نبراس — واجهة التصوير والمونتاج
 * 1. انسخ برومبت المشهد → الصقه في Kling/Veo/Hailuo (مجاني)
 * 2. نزّل المقطع وارفعه هنا
 * 3. ركّب: البطاقات + مشاهدك + السرد الجزائري = MP4
 * المونتاج يجري في متصفحك (ffmpeg.wasm) — لا حدود ولا تكلفة خادم.
 * ============================================================ */

const FREE_TOOLS = [
  { name: "Kling", url: "https://app.klingai.com", note: "~66 رصيدًا يوميًا" },
  { name: "Google Veo", url: "https://gemini.google.com/app", note: "أفضل جودة مجانية" },
  { name: "Hailuo", url: "https://hailuoai.video", note: "~10 مقاطع يوميًا" },
  { name: "PixVerse", url: "https://app.pixverse.ai", note: "بدون علامة مائية" },
];

interface SceneState {
  narration: string;
  clip: File | null;
  useOriginalAudio: boolean;
  enhancedPrompt?: string;
  /** صورة المشهد المولدة مجانًا (تُستعمل في الفيديو إذا لا مقطع) */
  image?: Blob | null;
  imageUrl?: string | null;
  imageSeed?: number;
}

export function StudioClient({
  scenario,
  supportQuestion,
  backgroundPrompt,
}: {
  scenario: StudioScenario;
  /** سطر التوجيه المقترح للسند المصوّر (من الوضعية المشكلة) */
  supportQuestion: string;
  /** برومبت خلفية السند بالإنجليزية */
  backgroundPrompt: string;
}) {
  const [voice, setVoice] = React.useState<StudioVoice>("ar-DZ-AminaNeural");
  const [scenes, setScenes] = React.useState<Record<string, SceneState>>(() =>
    Object.fromEntries(
      scenario.scenes.map((s) => [s.id, { narration: s.narration, clip: null, useOriginalAudio: false }]),
    ),
  );
  const [phase, setPhase] = React.useState<"idle" | "working" | "done">("idle");
  const [progress, setProgress] = React.useState(0);
  const [progressLabel, setProgressLabel] = React.useState("");
  const [resultUrl, setResultUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [enhancingId, setEnhancingId] = React.useState<string | null>(null);
  const [previewingId, setPreviewingId] = React.useState<string | null>(null);
  const [imageBusyId, setImageBusyId] = React.useState<string | null>(null);
  const [imageError, setImageError] = React.useState<string | null>(null);

  /** توليد صورة المشهد مجانًا (Pollinations من المتصفح مباشرة) */
  async function generateImage(sceneId: string, promptEn?: string) {
    if (!promptEn) return;
    setImageBusyId(sceneId);
    setImageError(null);
    try {
      const seed = randomSeed();
      const blob = await generateSceneImage(promptEn, { seed });
      const url = URL.createObjectURL(blob);
      setScenes((prev) => {
        const base = prev[sceneId] ?? { narration: "", clip: null, useOriginalAudio: false };
        if (base.imageUrl) URL.revokeObjectURL(base.imageUrl);
        return { ...prev, [sceneId]: { ...base, image: blob, imageUrl: url, imageSeed: seed } };
      });
    } catch (e) {
      setImageError(e instanceof Error ? e.message : "تعذّر توليد الصورة — أعد المحاولة");
    } finally {
      setImageBusyId(null);
    }
  }

  const update = (id: string, patch: Partial<SceneState>) =>
    setScenes((prev) => {
      const base: SceneState = prev[id] ?? { narration: "", clip: null, useOriginalAudio: false };
      return { ...prev, [id]: { ...base, ...patch } };
    });

  async function copyPrompt(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch { /* بيئة مقيدة */ }
  }

  async function enhancePrompt(sceneId: string, ideaAr: string) {
    setEnhancingId(sceneId);
    try {
      const r = await api<{ prompt: string; isDemo: boolean }>("/api/studio/enhance-prompt", {
        method: "POST",
        body: JSON.stringify({ idea: ideaAr, subject: scenario.subject }),
      });
      update(sceneId, { enhancedPrompt: r.prompt });
    } catch {
      /* فشل صامت — البرومبت الأساسي يبقى */
    } finally {
      setEnhancingId(null);
    }
  }

  async function previewNarration(sceneId: string, text: string) {
    setPreviewingId(sceneId);
    try {
      const res = await fetch("/api/studio/narrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, voice }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.onended = () => URL.revokeObjectURL(url);
        void audio.play();
      }
    } catch { /* تجاهل */ }
    finally { setPreviewingId(null); }
  }

  /* ═══ رسم بطاقة العنوان/الختام على Canvas — عربية مثالية ═══ */
  function renderCard(title: string, kicker: string, sub: string): Promise<Blob> {
    return new Promise((resolve) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext("2d")!;

      /* خلفية متدرجة فيروزية */
      const grad = ctx.createLinearGradient(1280, 720, 0, 0);
      grad.addColorStop(0, "#0e211d");
      grad.addColorStop(0.6, "#1a5c4f");
      grad.addColorStop(1, "#1f7060");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);

      /* توهج ذهبي خفيف */
      const glow = ctx.createRadialGradient(950, 200, 20, 950, 200, 420);
      glow.addColorStop(0, "rgba(201,162,39,0.22)");
      glow.addColorStop(1, "rgba(201,162,39,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 1280, 720);

      ctx.textAlign = "center";
      ctx.direction = "rtl";

      /* الشعار النصي */
      ctx.fillStyle = "rgba(233,210,138,0.9)";
      ctx.font = "700 26px 'Noto Kufi Arabic', 'Segoe UI', Tahoma, sans-serif";
      ctx.fillText("نبراس · الاجتماعيات", 640, 90);

      /* السطر التمهيدي */
      ctx.fillStyle = "#e9d28a";
      ctx.font = "700 30px 'Noto Kufi Arabic', 'Segoe UI', Tahoma, sans-serif";
      ctx.fillText(kicker, 640, 250);

      /* العنوان — التفاف يدوي */
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 68px 'Noto Kufi Arabic', 'Segoe UI', Tahoma, sans-serif";
      const words = title.split(" ");
      const lines: string[] = [];
      let line = "";
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > 1000 && line) { lines.push(line); line = w; }
        else line = test;
      }
      if (line) lines.push(line);
      const startY = 400 - ((lines.length - 1) * 42);
      lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, 640, startY + i * 84));

      /* السطر الفرعي */
      if (sub) {
        ctx.fillStyle = "rgba(223,240,235,0.85)";
        ctx.font = "400 30px 'Noto Kufi Arabic', 'Segoe UI', Tahoma, sans-serif";
        ctx.fillText(sub, 640, 620);
      }

      /* شريط الهوية الذهبي */
      const strip = ctx.createLinearGradient(0, 0, 1280, 0);
      strip.addColorStop(0, "#c9a227");
      strip.addColorStop(0.5, "#e9d28a");
      strip.addColorStop(1, "#c9a227");
      ctx.fillStyle = strip;
      ctx.fillRect(0, 706, 1280, 14);

      canvas.toBlob((b) => resolve(b!), "image/png");
    });
  }

  /* ═══ المونتاج — ffmpeg.wasm في المتصفح ═══ */
  async function compose() {
    setError(null);
    setResultUrl(null);
    setPhase("working");
    setProgress(2);
    setProgressLabel("تحضير أدوات المونتاج (أول مرة يستغرق تنزيل المحرك دقيقة)…");

    try {
      const { FFmpeg } = await import("@ffmpeg/ffmpeg");
      const { fetchFile, toBlobURL } = await import("@ffmpeg/util");
      const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd";
      const ffmpeg = new FFmpeg();
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
      });

      const list: string[] = [];
      const total = scenario.scenes.length;
      let done = 0;

      for (const scene of scenario.scenes) {
        const state: SceneState = scenes[scene.id] ?? { narration: "", clip: null, useOriginalAudio: false };
        setProgressLabel(`السرد الصوتي: ${scene.title}…`);
        /* 1) الصوت */
        let audioName: string | null = null;
        if (state.narration.trim() && !state.useOriginalAudio) {
          const res = await fetch("/api/studio/narrate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: state.narration.trim(), voice }),
          });
          if (res.ok) {
            const buf = new Uint8Array(await res.arrayBuffer());
            audioName = `a-${scene.id}.mp3`;
            await ffmpeg.writeFile(audioName, buf);
          }
        }

        /* 2) المرئيات: المقطع المرفوع أو صورة مولدة أو بطاقة مرسومة */
        let visualName: string;
        let isClip = false;
        let isImage = false;
        if (state.clip) {
          visualName = `v-${scene.id}.${state.clip.name.endsWith(".webm") ? "webm" : "mp4"}`;
          await ffmpeg.writeFile(visualName, await fetchFile(state.clip));
          isClip = true;
        } else if (state.image) {
          visualName = `i-${scene.id}.png`;
          await ffmpeg.writeFile(visualName, new Uint8Array(await state.image.arrayBuffer()));
          isImage = true;
        } else {
          const card =
            scene.kind === "ending"
              ? await renderCard(scene.title, "نبراس · الاجتماعيات", scenario.lessonTitle)
              : await renderCard(scene.title, `${scenario.subject} · ${scenario.level}`, scene.kind === "title" ? "" : "مشهد من إعداد الأستاذ");
          visualName = `c-${scene.id}.png`;
          await ffmpeg.writeFile(visualName, await fetchFile(card));
        }

        /* 3) تركيب جزء المشهد */
        const part = `p-${scene.id}.mp4`;
        setProgressLabel(`مونتاج المشهد: ${scene.title}…`);
        if (isImage && audioName) {
          /* صورة + سرد — تكبير سينمائي بطيء (Ken Burns) */
          await ffmpeg.exec([
            "-loop", "1", "-i", visualName, "-i", audioName,
            "-vf",
            "scale=1600:900:force_original_aspect_ratio=increase,crop=1600:900,zoompan=z='min(zoom+0.0006,1.2)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=25*260:s=1280x720:fps=25,format=yuv420p",
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "24",
            "-c:a", "aac", "-ar", "44100", "-ac", "2",
            "-shortest", part,
          ]);
        } else if (isImage) {
          await ffmpeg.exec([
            "-loop", "1", "-i", visualName,
            "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
            "-vf",
            "scale=1600:900:force_original_aspect_ratio=increase,crop=1600:900,zoompan=z='min(zoom+0.0006,1.2)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=25*260:s=1280x720:fps=25,format=yuv420p",
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "24",
            "-c:a", "aac", "-ar", "44100", "-ac", "2",
            "-t", String(scene.durationHint), part,
          ]);
        } else if (isClip) {
          const mapAudio = audioName ? ["-map", "0:v:0", "-map", "1:a:0"] : ["-map", "0:v:0", "-map", "0:a:0?"];
          const inputs = audioName
            ? ["-i", visualName, "-i", audioName]
            : ["-i", visualName];
          await ffmpeg.exec([
            ...inputs,
            "-vf",
            "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,fps=25,format=yuv420p",
            ...mapAudio,
            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "24",
            "-c:a", "aac", "-ar", "44100", "-ac", "2",
            ...(audioName ? ["-shortest"] : []),
            part,
          ]);
        } else {
          const inputs = audioName
            ? ["-loop", "1", "-i", visualName, "-i", audioName]
            : ["-loop", "1", "-i", visualName, "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-t", String(scene.durationHint)];
          await ffmpeg.exec([
            ...inputs,
            "-vf", "fps=25,format=yuv420p",
            "-map", "0:v:0",
            ...(audioName ? ["-map", "1:a:0", "-shortest"] : ["-map", "2:a:0"]),
            "-c:v", "libx264", "-preset", "ultrafast", "-tune", "stillimage", "-crf", "24",
            "-c:a", "aac", "-ar", "44100", "-ac", "2",
            ...(audioName ? [] : ["-t", String(scene.durationHint)]),
            part,
          ]);
        }
        list.push(`file '${part}'`);
        done++;
        setProgress(5 + Math.round((done / total) * 80));
      }

      /* 4) الدمج النهائي */
      setProgressLabel("الدمج النهائي…");
      await ffmpeg.writeFile("list.txt", new TextEncoder().encode(list.join("\n") + "\n"));
      await ffmpeg.exec(["-f", "concat", "-safe", "0", "-i", "list.txt", "-c", "copy", "out.mp4"]);
      const data = (await ffmpeg.readFile("out.mp4")) as Uint8Array;
      const blob = new Blob([data.slice().buffer as ArrayBuffer], { type: "video/mp4" });
      setResultUrl(URL.createObjectURL(blob));
      setProgress(100);
      setProgressLabel("اكتمل الفيديو ✓");
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر المونتاج — أعد المحاولة");
      setPhase("idle");
    }
  }

  const clipCount = Object.values(scenes).filter((s) => s.clip).length;

  return (
    <div className="space-y-5">
      {/* الترويسة — كيف يعمل الاستوديو */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-bold text-ink-900">
          <Clapperboard className="size-6 text-brand-700" aria-hidden />
          استوديو نبراس — {scenario.lessonTitle}
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          نبراس كتب السيناريو والسرد من مذكرتك. أنت تصوّر المشاهد بأدوات مجانية، وهو يركّب لك فيديو الدرس كاملاً —
          في متصفحك مباشرة، بلا رفع ولا حدود.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-white px-3 py-1.5 text-ink-600">1. انسخ البرومبت ← الصقه في أداة الفيديو</span>
          <span className="text-ink-300">←</span>
          <span className="rounded-full bg-white px-3 py-1.5 text-ink-600">2. نزّل المقطع وارفعه هنا</span>
          <span className="text-ink-300">←</span>
          <span className="rounded-full bg-white px-3 py-1.5 text-ink-600">3. ركّب الفيديو</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-ink-500">أدوات مجانية:</span>
          {FREE_TOOLS.map((t) => (
            <a
              key={t.name}
              href={t.url}
              target="_blank"
              rel="noopener noreferrer"
              title={t.note}
              className="rounded-full border border-sand-300 bg-white px-3 py-2.5 text-xs font-bold text-brand-700 transition-colors hover:border-brand-400"
            >
              {t.name} ↗
            </a>
          ))}
        </div>
      </div>

      {/* شريط الصوت */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Volume2 className="size-4 text-brand-700" aria-hidden />
          <span className="text-sm font-bold text-ink-900">صوت السرد</span>
          <select
            value={voice}
            onChange={(e) => setVoice(e.target.value as StudioVoice)}
            className="rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm font-bold text-ink-900"
          >
            {STUDIO_VOICES.map((v) => (
              <option key={v.id} value={v.id}>{v.label}</option>
            ))}
          </select>
        </div>
        <span className="text-xs font-bold text-ink-500">{clipCount} من {scenario.scenes.filter(s => s.kind === "clip").length} مقاطع مرفوعة</span>
      </div>

      {/* المشاهد */}
      <div className="divide-y divide-sand-100 rounded-2xl border border-sand-200 bg-white">
        {scenario.scenes.map((scene, i) => {
          const state: SceneState = scenes[scene.id] ?? { narration: "", clip: null, useOriginalAudio: false };
          const prompt = state.enhancedPrompt ?? scene.promptEn;
          return (
            <div key={scene.id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">
                  {i + 1}
                </span>
                <h2 className="text-base font-bold text-ink-900">{scene.title}</h2>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  scene.kind === "clip" ? "bg-violet-50 text-violet-700" : "bg-sand-100 text-ink-600"
                }`}>
                  {scene.kind === "clip" ? "🎬 مقطع تصوّه أنت" : "🖼️ بطاقة تلقائية"}
                </span>
              </div>

              {/* السرد */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-bold text-ink-500">السرد العربي (يُنطق بصوت نبراس)</label>
                  <button
                    type="button"
                    onClick={() => void previewNarration(scene.id, state.narration)}
                    className="flex items-center gap-1 rounded-lg px-2.5 py-2.5 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-50"
                    disabled={previewingId === scene.id}
                  >
                    {previewingId === scene.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Volume2 className="size-3.5" aria-hidden />}
                    اسمع
                  </button>
                </div>
                <textarea
                  value={state.narration}
                  onChange={(e) => update(scene.id, { narration: e.target.value })}
                  rows={2}
                  maxLength={400}
                  className="w-full rounded-xl border border-sand-200 bg-sand-50 p-3 text-sm leading-relaxed text-ink-800 outline-none focus:border-brand-500 focus:bg-white"
                />
              </div>

              {/* برومبت الفيديو */}
              {scene.kind === "clip" && prompt && (
                <div className="mt-3 rounded-xl border border-violet-200 bg-violet-50/50 p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-violet-800">
                      <Wand2 className="size-3.5" aria-hidden />
                      برومبت جاهز — انسخه إلى Kling أو Veo
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void enhancePrompt(scene.id, scene.promptAr ?? scene.title)}
                        className="flex items-center gap-1 rounded-lg border border-violet-300 bg-white px-2.5 py-2.5 text-xs font-bold text-violet-700 transition-colors hover:bg-violet-100"
                        disabled={enhancingId === scene.id}
                      >
                        {enhancingId === scene.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
                        حسّنه بالذكاء
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyPrompt(scene.id, prompt)}
                        className="flex items-center gap-1 rounded-lg bg-violet-700 px-2.5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-violet-800"
                      >
                        {copiedId === scene.id ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                        {copiedId === scene.id ? "نُسخ" : "نسخ"}
                      </button>
                    </div>
                  </div>
                  <p dir="ltr" className="max-h-24 overflow-y-auto text-start font-mono text-xs leading-relaxed text-violet-950">
                    {prompt}
                  </p>
                  {state.enhancedPrompt && (
                    <p className="mt-1.5 text-xs font-bold text-violet-600">✨ محسّن بالذكاء الاصطناعي</p>
                  )}
                </div>
              )}

              {/* توليد صورة المشهد — مجاني من المتصفح */}
              {scene.kind === "clip" && prompt && (
                <div className="mt-3 rounded-xl border border-sand-200 bg-sand-50/60 p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-ink-600">
                      <ImageIcon className="size-3.5 text-brand-700" aria-hidden />
                      صورة المشهد — مجانية، تصلح للبروجيكتور والسند
                    </span>
                    <div className="flex items-center gap-1.5">
                      {state.imageUrl && (
                        <button
                          type="button"
                          onClick={() => void generateImage(scene.id, prompt)}
                          className="rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs font-bold text-ink-600 transition-colors hover:border-brand-400"
                          disabled={imageBusyId === scene.id}
                        >
                          جرّب أخرى
                        </button>
                      )}
                      <a
                        href={state.imageUrl ?? undefined}
                        download={`nibras-${scene.id}.jpg`}
                        className={state.imageUrl ? "flex items-center gap-1 rounded-lg bg-brand-700 px-2.5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-brand-800" : "pointer-events-none flex items-center gap-1 rounded-lg bg-sand-200 px-2.5 py-2.5 text-xs font-bold text-ink-400"}
                        aria-disabled={!state.imageUrl}
                      >
                        <Download className="size-3.5" aria-hidden />
                        نزّل
                      </a>
                    </div>
                  </div>
                  {state.imageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={state.imageUrl} alt={scene.title} className="max-h-48 w-full rounded-lg border border-sand-200 object-cover" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => void generateImage(scene.id, prompt)}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-brand-300 bg-white px-4 py-4 text-sm font-bold text-brand-700 transition-colors hover:bg-brand-50"
                      disabled={imageBusyId === scene.id}
                    >
                      {imageBusyId === scene.id ? (
                        <>
                          <Loader2 className="size-4 animate-spin" aria-hidden />
                          يرسم المشهد… (10-40 ثانية)
                        </>
                      ) : (
                        <>
                          <ImageIcon className="size-4" aria-hidden />
                          ولّد صورة المشهد مجانًا
                        </>
                      )}
                    </button>
                  )}
                  {state.image && (
                    <p className="mt-1.5 text-xs font-bold text-emerald-700">
                      ✓ ستُستعمل في الفيديو إذا لم ترفع مقطعًا (مع تكبير سينمائي بطيء)
                    </p>
                  )}
                </div>
              )}

              {/* رفع المقطع */}
              {scene.kind === "clip" && (
                <div className="mt-3">
                  {state.clip ? (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                      <Film className="size-5 shrink-0 text-emerald-700" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-emerald-900">{state.clip.name}</p>
                        <p className="text-xs text-emerald-700">{Math.round(state.clip.size / 1024 / 1024 * 10) / 10} ميغابايت</p>
                      </div>
                      <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100">
                        <Upload className="size-3.5" aria-hidden />
                        استبدال
                        <input type="file" accept="video/mp4,video/webm" className="hidden"
                          onChange={(e) => { const f = e.target.files?.[0]; if (f) update(scene.id, { clip: f }); }} />
                      </label>
                      <button type="button" onClick={() => update(scene.id, { clip: null })}
                        className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-100" title="إزالة المقطع">
                        <X className="size-4" aria-hidden />
                      </button>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-sand-300 bg-sand-50 px-4 py-4 text-sm font-bold text-ink-500 transition-colors hover:border-brand-400 hover:text-brand-700">
                      <Upload className="size-4" aria-hidden />
                      ارفع مقطع الفيديو الذي ولّدته (MP4 أو WebM)
                      <input type="file" accept="video/mp4,video/webm" className="hidden"
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) update(scene.id, { clip: f }); }} />
                    </label>
                  )}
                  {state.clip && (
                    <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-bold text-ink-500">
                      <input type="checkbox" checked={state.useOriginalAudio}
                        onChange={(e) => update(scene.id, { useOriginalAudio: e.target.checked })}
                        className="size-4 accent-violet-700" />
                      استعمل صوت المقطع الأصلي بدل سرد نبراس
                    </label>
                  )}
                </div>
              )}

              {/* معاينة المقطع */}
              {state.clip && (
                <video
                  src={URL.createObjectURL(state.clip)}
                  controls
                  className="mt-3 max-h-56 w-full rounded-xl border border-sand-200 bg-black"
                />
              )}
            </div>
          );
        })}
      </div>

      {/* شريط المونتاج */}
      <div className="sticky bottom-4 rounded-2xl border border-sand-200 bg-white/95 p-4 shadow-soft backdrop-blur">
        {phase === "idle" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-xs font-bold text-ink-500">
              <CreditCard className="size-4 text-emerald-600" aria-hidden />
              المونتاج في متصفحك — مجاني تمامًا، وملفاتك لا تغادر جهازك
            </p>
            <Button onClick={() => void compose()} className="bg-gold-500 text-brand-950 hover:bg-gold-400">
              <Clapperboard className="size-4" aria-hidden />
              ركّب الفيديو ({scenario.scenes.length} مشاهد)
            </Button>
          </div>
        )}
        {phase === "working" && (
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-brand-800">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {progressLabel}
              </span>
              <span className="text-ink-500">{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-sand-100">
              <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
        {phase === "done" && resultUrl && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-bold text-emerald-700">✓ اكتمل فيديو الدرس — شاهده ثم نزّله</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setPhase("idle")}>تعديل المشاهد</Button>
              <a href={resultUrl} download={`nibras-${scenario.lessonId}.mp4`}>
                <Button className="bg-gold-500 text-brand-950 hover:bg-gold-400">
                  <Download className="size-4" aria-hidden />
                  نزّل MP4
                </Button>
              </a>
            </div>
          </div>
        )}
        {error && (
          <p className="mb-2 rounded-lg bg-red-50 p-2.5 text-xs font-bold text-red-700">{error}</p>
        )}
        {imageError && !error && (
          <p className="mb-2 rounded-lg bg-amber-50 p-2.5 text-xs font-bold text-amber-800">{imageError}</p>
        )}
        {resultUrl && phase !== "done" && null}
      </div>

      {resultUrl && (
        <video src={resultUrl} controls className="w-full rounded-2xl border border-sand-200 bg-black" />
      )}

      {/* السند المصوّر — صورة AI + نص عربي مركّب برمجيًا */}
      <VisualSupport
        lessonTitle={scenario.lessonTitle}
        subject={scenario.subject}
        suggestedQuestion={supportQuestion}
        backgroundPrompt={backgroundPrompt}
      />

      <p className="text-center text-xs text-ink-400">
        نصيحة: الفيديوهات والصور الناتجة عن أدوات التوليد مشاهد «تصور فني» — قدّمها كذلك لتلاميذك ولا تقدّمها كوثائق تاريخية أصلية.
      </p>
    </div>
  );
}
