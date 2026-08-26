"use client";

import * as React from "react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useWizardStore } from "@/stores/wizard";
import { useToast } from "@/components/ui/toast";

/**
 * رفع وثيقة مرجعية (الكتاب المدرسي/وثيقة رسمية) في مرحلة معلومات الدرس.
 * يُستخرج النص خادميًا ويُحقن في مطالبات التوليد عند توفر مزود حقيقي.
 */
export function ReferenceDocumentUpload() {
  const { push } = useToast();
  const documentContext = useWizardStore((s) => s.input.documentContext);
  const setDocumentContext = useWizardStore((s) => s.setDocumentContext);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [extracting, setExtracting] = React.useState(false);

  async function handleFile(file: File) {
    setExtracting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/documents/extract", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const data = (await response.json()) as {
        text?: string;
        document?: { characters: number; warning?: string };
        error?: string;
      };
      if (!response.ok || data.error || !data.text) {
        throw new Error(data.error ?? data.document?.warning ?? "تعذّر استخراج النص من الملف.");
      }
      setDocumentContext({
        fileName: file.name,
        text: data.text.slice(0, 60_000),
      });
      push({
        tone: "success",
        title: `أُرفقت الوثيقة «${file.name}»`,
        description: `${data.document?.characters.toLocaleString("ar-DZ") ?? ""} حرفًا — ستُوظَّف في بناء الحزمة (مع مزود ذكاء اصطناعي حقيقي).`,
      });
    } catch (err) {
      push({
        tone: "error",
        title: "تعذّر إرفاق الوثيقة",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setExtracting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  if (documentContext) {
    return (
      <Card className="border-brand-300 bg-brand-50/60">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-soft">
            <Paperclip className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-brand-900">{documentContext.fileName}</p>
            <p className="text-xs text-brand-800/70">
              {documentContext.text.length.toLocaleString("ar-DZ")} حرفًا مرجعيًا — سيُبنى عليه التوليد
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-red-500 hover:bg-red-50"
            onClick={() => {
              setDocumentContext(undefined);
              push({ tone: "info", title: "أُزيلت الوثيقة المرجعية" });
            }}
            aria-label="إزالة الوثيقة المرجعية"
          >
            <X className="size-4" aria-hidden />
            إزالة
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept=".pdf,.docx,.txt,.md,.csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
        aria-label="رفع وثيقة مرجعية"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={extracting}
        className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-brand-300 bg-brand-50/40 p-4 text-start transition-colors hover:border-brand-500 hover:bg-brand-50 disabled:opacity-60"
      >
        {extracting ? (
          <Loader2 className="size-6 shrink-0 animate-spin text-brand-700" aria-hidden />
        ) : (
          <FileText className="size-6 shrink-0 text-brand-700" aria-hidden />
        )}
        <span className="flex-1">
          <span className="block text-sm font-bold text-brand-900">
            {extracting ? "جارٍ استخراج النص من الوثيقة..." : "وثيقة مرجعية (اختياري)"}
          </span>
          <span className="mt-0.5 block text-xs leading-relaxed text-brand-800/70">
            ارفع فقرة أو فصلًا من الكتاب المدرسي أو الوثيقة الرسمية — يُبنى التوليد على محتواها الفعلي
          </span>
        </span>
        <Badge tone="default" className="shrink-0">PDF / Word / TXT</Badge>
      </button>
    </div>
  );
}
