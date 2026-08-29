"use client";

import * as React from "react";
import { BookOpen, ExternalLink, Filter, Map as MapIcon, Search, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/form-controls";
import {
  RESOURCE_BANK,
  bankCategoryLabels,
  suggestedBankResources,
  type BankCategory,
  type BankLevel,
  type BankSubject,
} from "@/data/resource-bank";

/* ============================================================
 * بنك سندات الاجتماعيات — 4500+ ملف وسند من مجهود الزملاء
 * روابط مباشرة منظمة حسب المستوى والمادة والنوع
 * ============================================================ */

const LEVELS: { id: BankLevel | "all"; name: string }[] = [
  { id: "all", name: "كل المستويات" },
  { id: "1AM", name: "السنة الأولى متوسط" },
  { id: "2AM", name: "السنة الثانية متوسط" },
  { id: "3AM", name: "السنة الثالثة متوسط" },
  { id: "4AM", name: "السنة الرابعة متوسط" },
];

const SUBJECTS: { id: BankSubject | "all"; name: string }[] = [
  { id: "all", name: "كل المواد" },
  { id: "history", name: "التاريخ" },
  { id: "geography", name: "الجغرافيا" },
  { id: "civics", name: "التربية المدنية" },
];

const CATEGORIES: { id: BankCategory | "all"; name: string; icon: string }[] = [
  { id: "all", name: "الكل", icon: "✦" },
  ...(Object.entries(bankCategoryLabels) as [BankCategory, { label: string; icon: string }][]).map(
    ([id, v]) => ({ id, name: v.label, icon: v.icon }),
  ),
];

export default function BankPage() {
  const [level, setLevel] = React.useState<BankLevel | "all">("all");
  const [subject, setSubject] = React.useState<BankSubject | "all">("all");
  const [category, setCategory] = React.useState<BankCategory | "all">("all");
  const [query, setQuery] = React.useState("");

  /* أداة: سندات لوضعيتي */
  const [wLevel, setWLevel] = React.useState("السنة الرابعة متوسط");
  const [wSubject, setWSubject] = React.useState("التاريخ");
  const [wTitle, setWTitle] = React.useState("أسباب اندلاع الثورة التحريرية 1954");
  const suggestions = React.useMemo(
    () => suggestedBankResources({ level: wLevel, subject: wSubject, title: wTitle, count: 5 }),
    [wLevel, wSubject, wTitle],
  );

  const filtered = React.useMemo(() => {
    return RESOURCE_BANK.filter((r) => {
      if (level !== "all" && !r.levels.includes(level)) return false;
      if (subject !== "all" && !r.subjects.includes(subject)) return false;
      if (category !== "all" && r.category !== category) return false;
      if (query.trim()) {
        const q = query.trim();
        if (!r.title.includes(q) && !r.description.includes(q)) return false;
      }
      return true;
    });
  }, [level, subject, category, query]);

  const grouped = React.useMemo(() => {
    const map = new Map<BankCategory, typeof RESOURCE_BANK>();
    for (const r of filtered) {
      const list = map.get(r.category) ?? [];
      list.push(r);
      map.set(r.category, list);
    }
    return map;
  }, [filtered]);

  return (
    <div className="space-y-6">
      {/* الترويسة */}
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <BookOpen className="size-6 text-brand-700" aria-hidden />
          بنك سندات الاجتماعيات
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          أكثر من <b>4,533 ملفًا وسندًا</b> جمعها أساتذة ومفتشون عبر السنوات: خرائط، صور تاريخية،
          نصوص ووثائق، فيديوهات، امتحانات BEM محلولة (2007-2024)، كتب ومناهج، صوتيات — منظمة حسب
          المستوى والمادة. روابط مباشرة إلى المصادر الأصلية، احترامًا لمجهود أصحابها.
        </p>
      </div>

      {/* أداة: سندات لوضعيتي */}
      <Card className="border-brand-300">
        <CardContent className="p-5">
          <h2 className="flex items-center gap-2 text-base font-black text-ink-900">
            <Sparkles className="size-5 text-brand-700" aria-hidden />
            سندات لوضعيتي — ماذا أفتح لهذا الدرس؟
          </h2>
          <p className="mt-1 text-xs text-ink-500">
            اكتب وضعيتك ويقترح البنك السندات المناسبة لها فورًا
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="w-level">المستوى</Label>
              <Select id="w-level" value={wLevel} onChange={(e) => setWLevel(e.target.value)}>
                {LEVELS.filter((l) => l.id !== "all").map((l) => (
                  <option key={l.id} value={l.name}>{l.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="w-subject">المادة</Label>
              <Select id="w-subject" value={wSubject} onChange={(e) => setWSubject(e.target.value)}>
                {SUBJECTS.filter((s) => s.id !== "all").map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="w-title">عنوان الوضعية</Label>
              <input
                id="w-title"
                className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm"
                value={wTitle}
                onChange={(e) => setWTitle(e.target.value)}
                placeholder="مثال: توزيع السكان في العالم"
              />
            </div>
          </div>
          {suggestions.length > 0 ? (
            <div className="mt-4 grid gap-2 lg:grid-cols-2">
              {suggestions.map((r) => (
                <a
                  key={r.id}
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start gap-3 rounded-xl border border-sand-300 bg-white p-3 transition-colors hover:border-brand-400 hover:bg-brand-50/50"
                >
                  <span className="text-2xl leading-none" aria-hidden>
                    {bankCategoryLabels[r.category].icon}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-ink-900 group-hover:text-brand-800">
                      {r.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">{r.description}</p>
                  </div>
                  <ExternalLink className="mt-1 size-4 shrink-0 text-brand-700" aria-hidden />
                </a>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink-500">اختر المستوى والمادة لعرض السندات المناسبة.</p>
          )}
        </CardContent>
      </Card>

      {/* المرشحات */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1 text-xs font-bold text-ink-600">
            <Filter className="size-3.5" aria-hidden /> تصفية:
          </span>
          <Select value={level} onChange={(e) => setLevel(e.target.value as BankLevel | "all")} className="!w-auto">
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </Select>
          <Select value={subject} onChange={(e) => setSubject(e.target.value as BankSubject | "all")} className="!w-auto">
            {SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
          <div className="relative flex-1 min-w-44">
            <Search className="absolute end-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" aria-hidden />
            <input
              className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2 pe-9 text-sm"
              placeholder="ابحث في البنك… (خرائط، ثورة، BEM…)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id as BankCategory | "all")}
              aria-pressed={category === c.id}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                category === c.id
                  ? "border-brand-700 bg-brand-700 text-white"
                  : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
              }`}
            >
              {c.icon} {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* النتائج مجمعة حسب النوع */}
      <p className="text-xs font-bold text-ink-600">
        {filtered.length} موردًا معروضًا
      </p>
      <div className="space-y-6">
        {[...grouped.entries()].map(([cat, items]) => (
          <section key={cat}>
            <h2 className="mb-3 flex items-center gap-2 text-base font-black text-ink-900">
              <MapIcon className="size-5 text-brand-700" aria-hidden />
              {bankCategoryLabels[cat].icon} {bankCategoryLabels[cat].label}
              <span className="text-xs font-semibold text-ink-500">({items.length})</span>
            </h2>
            <div className="grid gap-2 lg:grid-cols-2">
              {items.map((r) => (
                <a
                  key={r.id}
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start gap-3 rounded-xl border border-sand-300 bg-white p-3.5 transition-colors hover:border-brand-400 hover:bg-brand-50/50"
                >
                  <span className="text-2xl leading-none" aria-hidden>
                    {bankCategoryLabels[r.category].icon}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-ink-900 group-hover:text-brand-800">{r.title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-500">{r.description}</p>
                    <p className="mt-1 text-[10px] font-semibold text-ink-400">
                      {r.levels.join(" • ")} — {r.subjects.map((s) => ({ history: "تاريخ", geography: "جغرافيا", civics: "مدنية" })[s]).join(" • ")}
                    </p>
                  </div>
                  <ExternalLink className="mt-1 size-4 shrink-0 text-brand-700" aria-hidden />
                </a>
              ))}
            </div>
          </section>
        ))}
      </div>

      <Card>
        <CardContent className="p-4 text-xs leading-relaxed text-ink-600">
          <p className="font-bold text-ink-800">🤝 شكر وتقدير</p>
          <p className="mt-1">
            هذا البنك مجهود جمعه أساتذة ومفتشون ومشرفون على المجموعات التربوية عبر سنوات، ووُضع
            بين أيدي المهتمين للاستئناس والاستناد. نبراس تنظمه وترشّح منه السند المناسب لكل وضعية
            عبر روابط مباشرة إلى الأصل — دون نسخ أو إعادة نشر للملفات. كل الشكر لأصحاب المجهود
            الأصليين، وللزملاء المستمرين في خدمة المادة وتطويرها.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
