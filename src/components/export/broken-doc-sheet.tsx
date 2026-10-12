import Link from "next/link";

/* ============================================================
 * وثيقة تحتاج مراجعة — بديل صفحة الخطأ في مسارات الطباعة
 * ------------------------------------------------------------
 * القاعدة الميدانية: الأستاذ يضغط «اطبع» ومعه قسم ينتظر. أسوأ ما
 * يمكن أن تُظهره المنصة هو «Application error» أو 500. إن تعذّر
 * تحليل المحتوى المخزون (انحراف مخطط قديم/مورد داخلي)، نُظهر ورقة
 * واضحة بالعربية: ماذا حدث، ولماذا، وماذا يفعل الآن — مع رابط الدرس.
 * تُطبع هي الأخرى إن أراد (لا نحبسه).
 * ============================================================ */

export function BrokenDocSheet({
  title,
  lessonId,
  issues,
}: {
  title: string;
  lessonId?: string | null;
  issues?: string[];
}) {
  return (
    <div dir="rtl" className="min-h-screen bg-sand-100 py-10 print:bg-white print:py-0">
      <div className="mx-auto max-w-[640px] px-5">
        <div className="rounded-2xl border-2 border-dashed border-amber-400 bg-white p-7 text-center shadow-soft">
          <p className="text-4xl" aria-hidden>🧾</p>
          <h1 className="mt-3 text-xl font-black text-ink-900">{title} — تحتاج مراجعة قبل الطباعة</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-700">
            هذه الوثيقة محفوظة في حسابك بصيغة أقدم مما تتعرّف عليه المنصة اليوم، فلم نستطع ترتيبها
            في ورقة A4. لم يُحذف شيء من عملك — المحتوى موجود كما هو.
          </p>
          {issues && issues.length > 0 ? (
            <ul className="mx-auto mt-4 max-w-md list-inside list-disc space-y-1 text-right text-xs font-semibold text-ink-600">
              {issues.slice(0, 4).map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          ) : null}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {lessonId ? (
              <Link
                href={`/lessons/${lessonId}`}
                className="inline-flex min-h-11 items-center rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-black text-white hover:bg-brand-800"
              >
                افتح الدرس وراجع المذكرة
              </Link>
            ) : null}
            <Link
              href="/today"
              className="inline-flex min-h-11 items-center rounded-xl border-2 border-sand-300 bg-white px-5 py-2.5 text-sm font-black text-ink-800 hover:bg-sand-50"
            >
              عُد إلى يومك
            </Link>
          </div>
          <p className="mt-5 text-[11px] leading-relaxed text-ink-500">
            حل عملي الآن: افتح الدرس ← «اعتماد» أو احفظ التعديل مرة واحدة، فتُعاد كتابة المذكرة
            بالصيغة الحالية وتصبح كل وثائقها قابلة للطباعة.
          </p>
        </div>
      </div>
    </div>
  );
}
