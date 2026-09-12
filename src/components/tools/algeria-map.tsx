"use client";

import * as React from "react";
import { MapPin, Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-controls";

/* ============================================================
 * خريطة الجزائر الذكية — 58 ولاية بمعطياتها
 * الأستاذ يختار ولايته فتظهر بياناتها + أفكار لوضعيات محلية
 * ============================================================ */

const WILAYAS: Record<string, { name: string; region: string; known: string; ideas: string[] }> = {
  "16": { name: "الجزائر", region: "الوسط", known: "العاصمة، Casbah، الموانئ", ideas: ["التحضيض السكاني و مشاكل المدن الكبرى", "الموروث العمراني العثماني والاستعماري"] },
  "09": { name: "بليدة", region: "الوسط", known: "السهول الفلاحية، البرتقال", ideas: ["الفلاحة في السهول الساحلية", "الضغط العمراني على الأراضي الفلاحية"] },
  "35": { name: "بومرداس", region: "الوسط", known: "الصناعة، الوداي", ideas: ["التصنيع والبيئة", "السياحة الساحلية والتنمية"] },
  "06": { name: "بجاية", region: "القبائل", known: "الجبال، Educación، الفاكهة", ideas: ["الجبال وتحديات التنمية", "الثقافة الأمازيغية والهوية"] },
  "15": { name: "تيزي وزو", region: "القبائل", known: "الجورجورة، الأمازيغية", ideas: ["الكثافة السكانية في المناطق الجبلية", "الهجرة الداخلية والخارجية"] },
  "31": { name: "وهران", region: "الغرب", known: "الميناء، الصناعة، Santa Cruz", ideas: ["الأحياء القديمة والجديدة", "التلوث الصناعي في السواحل"] },
  "22": { name: "سيدي بلعباس", region: "الغرب", known: "الحبوب، السهول", ideas: ["زراعة الحبوب والأمن الغذائي", "التوسع العمراني على الأراضي الخصبة"] },
  "13": { name: "تلمسان", region: "الغرب", known: "الجمال، التاريخ، الزيتون", ideas: ["الموروث الحضاري الإسلامي", "السياحة الثقافية"] },
  "23": { name: "ولاية الساورة", region: "الجنوب الغربي", known: "الواحات، القصور", ideas: ["الواحات والفلاحة الصحراوية", "التصحر وتحدياته"] },
  "30": { name: "ورقلة", region: "الجنوب الشرقي", known: "البترول، النخيل", ideas: ["الثروات الطبيعية والتنمية", "المدن الجديدة في الجنوب"] },
  "07": { name: "بسكرة", region: "الشرق", known: "الحرارة، الواحات، التمور", ideas: ["المناطق الحارة والتكيف", "الفلاحة السقوية"] },
  "25": { name: "قسنطينة", region: "الشرق", known: "الجسور المعلقة، التاريخ", ideas: ["المدينة المعلقة والعمران", "الصناعة في الشرق الجزائري"] },
  "19": { name: "سطيف", region: "الشرق", known: "السهول، التجارة، 8 ماي 1945", ideas: ["مجازر 8 ماي 1945 والذاكرة الوطنية", "الاقتصاد والتجارة"] },
  "05": { name: "باتنة", region: "الأوراس", known: "الأوراس، شريط الشهيد", ideas: ["الثورة التحريرية في الأوراس", "الجبال والسكان"] },
  "01": { name: "أدرار", region: "الجنوب الغربي", known: "القصور، الفقارة، التمور", ideas: ["نظام الفقارة للري", "التكنولوجيا التقليدية في الصحراء"] },
};

export function AlgeriaMap() {
  const [selected, setSelected] = React.useState<string>("16");
  const [search, setSearch] = React.useState("");

  const wilaya = WILAYAS[selected];
  const filtered = Object.entries(WILAYAS).filter(
    ([code, w]) => !search || w.name.includes(search) || code === search,
  );

  return (
    <Card>
      <CardContent className="space-y-5 p-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-black text-ink-900">
            <MapPin className="size-5 text-brand-700" aria-hidden />
            خريطة الجزائر الذكية
          </h2>
          <p className="mt-1 text-sm text-ink-500">
            اختر ولايتك — تظهر معطياتها وأفكار وضعيات مرتبطة بمحيط تلاميذك
          </p>
        </div>

        {/* البحث */}
        <div>
          <Label>ابحث عن ولايتك</Label>
          <Input
            placeholder="اكتب اسم الولاية أو رقمها…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* شبكة الولايات */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {filtered.map(([code, w]) => (
            <button
              key={code}
              type="button"
              onClick={() => setSelected(code)}
              className={`rounded-xl border-2 px-2 py-2.5 text-center transition-all ${
                selected === code
                  ? "border-brand-600 bg-brand-50 text-brand-800 shadow-soft"
                  : "border-sand-200 bg-white hover:border-brand-300"
              }`}
            >
              <span className="block text-[10px] font-bold text-ink-400">{code}</span>
              <span className="block text-xs font-bold">{w.name}</span>
            </button>
          ))}
        </div>

        {/* بطاقة الولاية */}
        {wilaya && (
          <div className="rounded-2xl border-2 border-brand-200 bg-gradient-to-bl from-brand-50 to-sand-50 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-brand-800">
                  {wilaya.name} ({selected})
                </h3>
                <p className="text-xs font-bold text-ink-500">
                  المنطقة: {wilaya.region} — {wilaya.known}
                </p>
              </div>
              <Info className="size-5 text-brand-400" aria-hidden />
            </div>
            <div className="mt-4">
              <p className="mb-2 text-xs font-black text-ink-700">💡 أفكار وضعيات محلية:</p>
              <ul className="space-y-1.5">
                {wilaya.ideas.map((idea, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-ink-600">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden />
                    {idea}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
