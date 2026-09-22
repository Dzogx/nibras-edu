"use client";

import * as React from "react";
import { Volume2, Square, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * قراءة صوتية عربية — Web Speech API (مجاني، مدمج في المتصفح، بلا خادم)
 * تدعم العربية الفصحى واللهجة الجزائرية حسب توفر الأصوات في الجهاز.
 */

type SpeechState = "idle" | "speaking" | "loading";

export function ArabicSpeech({
  text,
  label = "استمع",
  compact = false,
}: {
  text: string;
  label?: string;
  compact?: boolean;
}) {
  const [state, setState] = React.useState<SpeechState>("idle");
  const [supported, setSupported] = React.useState<boolean | null>(null);
  const utteranceRef = React.useRef<SpeechSynthesisUtterance | null>(null);

  React.useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const findArabicVoice = () => {
    const voices = window.speechSynthesis.getVoices();
    // فضّل الجزائرية ثم العربية الفصحى ثم أي صوت عربي
    return (
      voices.find((v) => v.lang.startsWith("ar-DZ")) ??
      voices.find((v) => v.lang.startsWith("ar-SA")) ??
      voices.find((v) => v.lang.startsWith("ar")) ??
      voices.find((v) => v.lang.startsWith("ar-"))
    );
  };

  const speak = () => {
    if (!supported || !text.trim()) return;

    // إن كان يتكلم — أوقف
    if (state === "speaking") {
      window.speechSynthesis.cancel();
      setState("idle");
      return;
    }

    setState("loading");

    // انتظر تحميل الأصوات إن لم تُحمّل بعد
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.onvoiceschanged = null;
        startSpeaking();
      };
      // بعض المتصفحات تحتاج نداءً أوليًا
      window.speechSynthesis.getVoices();
      setTimeout(() => startSpeaking(), 200);
    } else {
      startSpeaking();
    }
  };

  const startSpeaking = () => {
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = findArabicVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = "ar-SA"; // العربية الفصحى كافتراض
    }
    utterance.rate = 0.9; // أبطأ قليلًا — أوضح للفهم
    utterance.pitch = 1;

    utterance.onstart = () => setState("speaking");
    utterance.onend = () => setState("idle");
    utterance.onerror = () => setState("idle");

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  if (!supported) return null;

  const icons = {
    idle: <Volume2 className="size-4" aria-hidden />,
    speaking: <Square className="size-4" aria-hidden />,
    loading: <Loader2 className="size-4 animate-spin" aria-hidden />,
  };

  const labels = {
    idle: label,
    speaking: "إيقاف",
    loading: "جارٍ التحميل…",
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={speak}
        aria-label={state === "speaking" ? "إيقاف القراءة" : `استمع إلى ${label}`}
        className={`flex size-10 items-center justify-center rounded-xl transition-all ${
          state === "speaking"
            ? "bg-brand-700 text-white shadow-soft"
            : "bg-brand-50 text-brand-700 hover:bg-brand-100"
        }`}
      >
        {icons[state]}
      </button>
    );
  }

  return (
    <Button
      type="button"
      variant={state === "speaking" ? "default" : "outline"}
      size="sm"
      onClick={speak}
      className={state === "speaking" ? "bg-brand-700" : ""}
    >
      {icons[state]}
      {labels[state]}
    </Button>
  );
}
