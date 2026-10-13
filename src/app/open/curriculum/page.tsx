import Link from "next/link";
import map from "@/data/curriculum-map.json";

/* ============================================================
 * صفحة المنهاج المفتوح: ما بنيناه هديةٌ لمن يأتي بعدنا
 * ============================================================ */
export const dynamic = "force-dynamic";
export const metadata = { title: "المنهاج المفتوح — نبراس" };

export default function OpenCurriculumPage() {
  const levels = Object.entries(map as Record<string, Record<string, { units: { situations: unknown[] }[] }>>);
  let situations = 0;
  let segments = 0;
  for (const [, subjects] of levels)
    for (const [, sub] of Object.entries(subjects)) {
      segments += sub.units.length;
      for (const u of sub.units) situations += u.situations.length;
    }
  return (
    <div dir="rtl" className="mx-auto max-w-3xl space-y-5 p-6" style={{ fontFamily: "Cairo, sans-serif" }}>
      <h1 className="text-2xl font-black text-ink-900">المنهاج المفتوح — خريطة وضعيات الاجتماعيات</h1>
      <p className="text-sm leading-relaxed text-ink-700">
        ما بنيته منصة نبراس من المناهج الرسمية (التاريخ، الجغرافيا، التربية المدنية — التعليم المتوسط،
        الجزائر) صار بياناتٍ عامة: {levels.length} مستويات · {segments} مقطعًا · {situations} وضعية،
        بعناوينها الرسمية وترتيبها الرسمي. خذها ابنِ عليها تطبيقًا لأطفال الريف، أو بنك أسئلة لجمعية،
        أو درسًا تفاعليًا لزميل — بلا إذن وبلا كلفة.
      </p>
      <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm font-bold text-brand-900">
        <p>الرابط المباشر (JSON):</p>
        <code dir="ltr" className="mt-1 block text-xs">/api/open/curriculum</code>
        <p className="mt-2 text-xs font-bold text-brand-800">
          الإسناد المطلوب: «بيانات من منصة نبراس، معاد هيكلتها من المناهج الرسمية الجزائرية».
        </p>
      </div>
      <ul className="space-y-1 text-sm font-bold text-ink-700">
        {levels.map(([lv, subjects]) => (
          <li key={lv}>
            <b>{lv}</b>:{" "}
            {Object.entries(subjects)
              .map(([sb, s]) => `${sb} (${s.units.reduce((a: number, u: { situations: unknown[] }) => a + u.situations.length, 0)} وضعية)`)
              .join(" · ")}
          </li>
        ))}
      </ul>
      <p className="text-xs font-bold text-ink-500">
        <Link href="/" className="text-brand-700 underline">
          ← نبراس: المنصة التي ولدت منها هذه الخريطة
        </Link>
      </p>
    </div>
  );
}
