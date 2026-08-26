"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** زر الطباعة — يُخفى عند الطباعة (class no-print) */
export function PrintTrigger({ className, title }: { className?: string; title?: string }) {
  return (
    <div className={`no-print flex items-center justify-between gap-3 ${className ?? ""}`}>
      <p className="truncate text-sm font-bold text-ink-700">{title}</p>
      <Button onClick={() => window.print()}>
        <Printer className="size-4" aria-hidden />
        طباعة / حفظ PDF
      </Button>
    </div>
  );
}
