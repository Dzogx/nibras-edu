import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { normalizeGradebookContent, LEVEL_LABELS } from "@/schemas/gradebook";
import { PrintButton } from "@/components/export/print-button";
import type { Metadata } from "next";

/* ============================================================
 * بطاقة تسليم القسم — الذاكرة العمودية (قرار ليلة 2026-10-14)
 * ------------------------------------------------------------
 * في نهاية السنة (أو منتصفها) يطبع الأستاذ بطاقة لكل تلميذ: ما تُقن
 * وما تعثر فيه، بأرقام دفتره هو وملاحظاتِه هو — لا استنتاج آلي ولا
 * حكم على تلميذ. تُسلَّم الورقة لأستاذ السنة التالية فيبدأ من الذاكرة
 * لا من الصفر. موافقة الأستاذ ضمنها: هو من يطبعها وهو من يسلّمها.
 * ============================================================ */

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "بطاقة تسليم القسم — نبراس" };

export default async function ClassHandoverPage({ params }: { params: Promise<{ gbId: string }> }) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");
  const { gbId } = await params;
  const repo = await getRepository();
  const gb = await repo.getGradebook(user.id, gbId).catch(() => null);
  if (!gb) redirect("/gradebook");
  const content = normalizeGradebookContent((gb.content as Record<string, unknown>) ?? {});
  const students = content.students;
  const columns = content.columns;
  const scored = columns.filter((c) => ["devoir", "assessment"].includes(c.kind));

  const rows = students.map((st) => {
    const vals = scored.map((c) => st.marks?.[c.id]).filter((v): v is number => typeof v === "number");
    const avg = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : null;
    const weak = scored
      .map((c) => ({ label: c.label, v: st.marks?.[c.id] }))
      .filter((x): x is { label: string; v: number } => typeof x.v === "number" && x.v < 10);
    const strong = scored
      .map((c) => ({ label: c.label, v: st.marks?.[c.id] }))
      .filter((x): x is { label: string; v: number } => typeof x.v === "number" && x.v >= 15);
    return { st, avg, weak, strong, note: st.note ?? "" };
  });

  return (
    <div dir="rtl" data-paper className="min-h-screen bg-sand-100 py-6 print:bg-white print:py-0" style={{ fontFamily: "Cairo, 'Noto Naskh Arabic', sans-serif" }}>
      <style>{`@page { size: A4 portrait; margin: 12mm; } @media print { .no-print { display: none !important; } } .card { page-break-inside: avoid; }`}</style>
      <div className="no-print mx-auto mb-4 max-w-[820px] px-4 text-center">
        <PrintButton label="بطاقة تسليم القسم" />
        <p className="mt-1 text-[11px] font-bold text-ink-500">
          بطاقة لكل تلميذ من أرقام دفترِك وملاحظاتِك — تُسلَّم يدويًا لأستاذ السنة التالية بموافقتك.
        </p>
      </div>
      <div className="mx-auto max-w-[820px] space-y-4 px-4 print:max-w-none print:space-y-3 print:px-0">
        <div className="rounded-2xl border-2 border-ink-900 bg-white p-4 text-center">
          <p className="text-lg font-black text-ink-900">بطاقة تسليم القسم — {gb.className}</p>
          <p className="mt-1 text-xs font-bold text-ink-600">
            {LEVEL_LABELS[gb.level] ?? gb.level} · السنة الدراسية {new Date().getFullYear()}/{new Date().getFullYear() + 1} ·
            الأستاذ(ة): .................................... · التاريخ: {new Date().toLocaleDateString("ar-DZ-u-nu-latn")}
          </p>
          <p className="mt-2 text-[10.5px] leading-relaxed text-ink-600">
            هذه بطاقة ذاكرة لا بطاقة حكم: تُخبر من يستلم القسم أين وقف كل تلميذ ليبدأ من هناك لا من الصفر.
            الأرقام من التصحيحات الصفية، والملاحظات بقلم الأستاذ.
          </p>
        </div>

        {rows.map(({ st, avg, weak, strong, note }) => (
          <div key={st.id} className="card rounded-2xl border border-sand-300 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-base font-black text-ink-900">{st.name}</p>
              <p className="text-xs font-black text-ink-700">
                {avg !== null ? `المعدل: ${avg}/20` : "لا تصحيحات بعد"}
              </p>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 text-[11.5px] font-bold leading-relaxed text-ink-700 md:grid-cols-2">
              <p>
                <span className="font-black text-emerald-800">تُقن في: </span>
                {strong.length ? strong.map((x) => `${x.label} (${x.v})`).join("، ") : "— يُبنى على ما سيأتي"}
              </p>
              <p>
                <span className="font-black text-amber-800">يقف عند: </span>
                {weak.length ? weak.map((x) => `${x.label} (${x.v})`).join("، ") : "— لا تعثر مسجل"}
              </p>
            </div>
            <p className="mt-2 border-t border-dashed border-sand-300 pt-2 text-[11.5px] font-bold text-ink-700">
              <span className="font-black">ملاحظة الأستاذ: </span>
              {note || "…………………………………………………………………………………………………………"}
            </p>
          </div>
        ))}

        <div className="rounded-2xl border border-sand-300 bg-white p-4 text-[11px] font-bold text-ink-600">
          <p>
            توصية تسليم: تُقرأ البطاقات مع أستاذ السنة المقبلة في لقاءٍ واحد، وتُحفظ النسخة الثانية في ملف القسم
            بالمؤسسة. لا تُنشر ولا تُصوَّر: ذاكرة التلاميذ أمانة.
          </p>
          <p className="mt-2 flex justify-between">
            <span>توقيع الأستاذ المسلِّم: ............................</span>
            <span>توقيع الأستاذ المستلم: ............................</span>
          </p>
        </div>
      </div>
    </div>
  );
}
