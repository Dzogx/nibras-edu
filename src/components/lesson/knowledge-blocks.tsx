import * as React from "react";
import { WarnIcon } from "./mini-icons";
import { structureKnowledge } from "@/lib/knowledge-format";

/* ============================================================
 * عرض المضامين المعرفية منظمة: ترقيم عناصر، جدول تعاريف،
 * مخطط تتابع — بنفس القاعدة في الشاشة والطباعة.
 * ============================================================ */

export function KnowledgeBlocks({ text, compact = false }: { text?: string | null; compact?: boolean }) {
  const blocks = structureKnowledge(text);
  if (blocks.length === 0) return <>—</>;
  const fs = compact ? "text-[8.5pt]" : "text-[11.5px]";
  return (
    <div className={`space-y-1 leading-relaxed ${fs}`}>
      {blocks.map((b, i) => {
        if (b.type === "ol")
          return (
            <div key={i} className="space-y-0.5">
              {b.items!.map((it, j) => (
                <p key={j} className="leading-snug">
                  <span className="font-black text-brand-800">{j + 1}.</span> {it}
                </p>
              ))}
            </div>
          );
        if (b.type === "flow")
          return (
            <p key={i} className="leading-snug">
              {b.items!.map((s, j) => (
                <React.Fragment key={j}>
                  {j > 0 && <span className="mx-1 font-black text-brand-700">←</span>}
                  <span className={j === 0 ? "font-bold" : ""}>{s}</span>
                </React.Fragment>
              ))}
            </p>
          );
        if (b.type === "table")
          return (
            <table key={i} className="w-full border-collapse">
              <tbody>
                {b.rows!.map(([term, def], j) => (
                  <tr key={j}>
                    <td className="border border-emerald-200 bg-emerald-50/60 p-1 font-bold leading-snug">{term}</td>
                    <td className="border border-emerald-200 p-1 leading-snug">{def}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
        return (
          <p key={i} className="leading-snug">
            {b.text}
          </p>
        );
      })}
    </div>
  );
}

/** شارة صدق: نص معرفي مبتور يحتاج مراجعة الأستاذ (لا نُكمل بالتخمين) */
export function TruncationBadge({ text, print = false }: { text?: string | null; print?: boolean }) {
  if (!text || !/\.\.\.|…/.test(text)) return null;
  if (print)
    return (
      <span style={{ fontSize: "7.5pt", color: "#b45309", fontWeight: 700 }}>
        {" "}(<WarnIcon className="inline size-3" /> نص مبتور — يحتاج مراجعة الأستاذ)
      </span>
    );
  return (
    <span className="mb-1 inline-block rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-black text-amber-800">
      <WarnIcon className="inline size-3.5" /> نص مبتور — يحتاج مراجعتك
    </span>
  );
}
