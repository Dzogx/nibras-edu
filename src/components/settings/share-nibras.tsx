"use client";

import * as React from "react";
import Image from "next/image";
import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * شارك نبراس — عدّة الانتشار بين الزملاء
 * رابط مباشر + رمز QR + رسالة واتساب جاهزة بضغطة واحدة.
 * (أداة البوابة 1: 200 أستاذ نشط)
 * ============================================================ */

const SHARE_MESSAGE = `السلام عليكم زملائي أساتذة الاجتماعيات 👋
أشارككم نبراس — منصة جزائرية حرة تولّد لكم حزمة كاملة من وضعيتكم التعليمية: مذكرة بالسندات، تقويمًا بالوثائق، شبكة تقييم بالمعايير الرسمية… وفق كفاءات المخططات السنوية 2022 وبنية اختبارات BEM.
مجانية بالكامل، بالعربية، وتعمل حتى دون إنترنت (حزمة احتياطية).
جرّبوها هنا: https://nibras-edu.vercel.app`;

export function ShareNibras() {
  const { push } = useToast();
  const [copied, setCopied] = React.useState(false);
  const link = `https://nibras-edu.vercel.app`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      push({ tone: "success", title: "نُسخ الرابط ✓" });
    } catch {
      push({ tone: "error", title: "تعذّر النسخ — انسخ الرابط يدويًا" });
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        <div>
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <Share2 className="size-4 text-brand-700" aria-hidden />
            شارك نبراس مع زملائك
          </h2>
          <p className="mt-0.5 text-xs text-ink-500">
            كل زميل ينضم يقوّي مكتبة المشاركة — ويقرّبنا من أدوات أوسع للجميع
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-sand-200 bg-sand-50/60 p-4">
          {/* رمز QR */}
          <Image
            src="/brand/app-qr.png"
            alt="رمز الوصول إلى نبراس"
            width={96}
            height={96}
            className="size-24 shrink-0 rounded-lg border border-sand-200 bg-white p-1.5"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="truncate text-sm font-bold text-ink-900" dir="ltr">{link}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={copyLink}>
                {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied ? "نُسخ" : "نسخ الرابط"}
              </Button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(SHARE_MESSAGE)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-sm font-bold text-white shadow-soft transition-transform hover:scale-105"
              >
                <MessageCircle className="size-4" aria-hidden />
                إرسال عبر واتساب
              </a>
            </div>
          </div>
        </div>

        {/* الرسالة الجاهزة — للنسخ إلى فيسبوك وغيره */}
        <details className="rounded-xl border border-sand-200 bg-white p-3">
          <summary className="cursor-pointer text-xs font-bold text-brand-700">
            الرسالة الجاهزة (للفيسبوك والمجموعات) — انقر للعرض والنسخ
          </summary>
          <div className="mt-2 space-y-2">
            <p className="whitespace-pre-wrap rounded-lg bg-sand-50 p-3 text-xs leading-relaxed text-ink-700">
              {SHARE_MESSAGE}
            </p>
            <Button size="sm" variant="outline" onClick={() => { void copyLink(); }}>
              نسخ الرابط فقط
            </Button>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
