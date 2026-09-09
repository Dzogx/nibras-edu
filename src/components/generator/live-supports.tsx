"use client";

import * as React from "react";
import { BookOpenText, CloudSun, Loader2, Plus, Search } from "lucide-react";
import { api } from "@/lib/api-client";
import { useWizardStore } from "@/stores/wizard";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/* ============================================================
 * السندات الحية — معطيات حقيقية تُدرج في «خصوصيات المحيط»
 * فتتصدر التوليد: ملخص موسوعي (ويكيبيديا العربية)
 * + مناخ اليوم لمدن جزائرية (Open-Meteo).
 * ============================================================ */

interface WikiResult {
  title: string;
  extract: string;
  url: string;
}

interface WeatherResult {
  cities: { name: string; temp: number; description: string }[];
}

export function LiveSupports() {
  const { push } = useToast();
  const input = useWizardStore((s) => s.input);
  const setMeta = useWizardStore((s) => s.setMeta);

  const [tab, setTab] = React.useState<"wiki" | "weather">("wiki");
  const [open, setOpen] = React.useState(false);

  const [query, setQuery] = React.useState("");
  const [wiki, setWiki] = React.useState<WikiResult | null>(null);
  const [wikiLoading, setWikiLoading] = React.useState(false);

  const [weather, setWeather] = React.useState<WeatherResult | null>(null);
  const [weatherLoading, setWeatherLoading] = React.useState(false);

  function appendToNotes(text: string) {
    const current = input.meta?.regionNotes?.trim();
    setMeta({ regionNotes: current ? `${current}\n\n${text}` : text });
    push({
      tone: "success",
      title: "أُدرج في خصوصيات المحيط ✓",
      description: "سيقرأه المحرك قبل صياغة الوضعيات — راجعه في الحقل أعلاه.",
    });
  }

  async function searchWiki() {
    const q = query.trim();
    if (q.length < 2) return;
    setWikiLoading(true);
    setWiki(null);
    try {
      const data = await api<WikiResult>(`/api/reference/wikipedia?q=${encodeURIComponent(q)}`);
      setWiki(data);
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر البحث الموسوعي",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setWikiLoading(false);
    }
  }

  async function loadWeather() {
    if (weather) return;
    setWeatherLoading(true);
    try {
      const data = await api<WeatherResult>("/api/reference/weather");
      setWeather(data);
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر جلب المناخ",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setWeatherLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-brand-200 bg-brand-50/60">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open && !query) setQuery(input.meta?.title ?? "");
        }}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-start"
      >
        <span className="flex items-center gap-2 text-xs font-black text-brand-800">
          <CloudSun className="size-4" aria-hidden />
          السندات الحية — معطيات حقيقية من مصادر موثوقة تُدرج في خصوصيات محيطك
        </span>
        <span className="text-[10px] font-bold text-brand-700">{open ? "إخفاء ▲" : "إظهار ▼"}</span>
      </button>

      {open && (
        <div className="border-t border-brand-200 px-3.5 py-3">
          {/* التبويبان */}
          <div className="mb-3 flex w-fit gap-1 rounded-lg bg-sand-100 p-1">
            <button
              type="button"
              onClick={() => setTab("wiki")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors",
                tab === "wiki" ? "bg-brand-700 text-white" : "text-ink-700 hover:text-brand-700",
              )}
            >
              <BookOpenText className="size-3.5" aria-hidden />
              موسوعي (تاريخ ومدنية)
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("weather");
                void loadWeather();
              }}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors",
                tab === "weather" ? "bg-brand-700 text-white" : "text-ink-700 hover:text-brand-700",
              )}
            >
              <CloudSun className="size-3.5" aria-hidden />
              مناخي (جغرافيا)
            </button>
          </div>

          {tab === "wiki" && (
            <div>
              <div className="flex gap-2">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void searchWiki()}
                  placeholder="موضوع الدرس: ثورة التحرير، بيان نوفمبر، التنوع الثقافي…"
                  className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm text-ink-900 outline-none focus:border-brand-600"
                  aria-label="بحث موسوعي"
                />
                <button
                  type="button"
                  onClick={() => void searchWiki()}
                  disabled={wikiLoading}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-800 disabled:opacity-60"
                >
                  {wikiLoading ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <Search className="size-4" aria-hidden />
                  )}
                  بحث
                </button>
              </div>

              {wiki && (
                <div className="mt-3 rounded-lg border border-sand-200 bg-white p-3">
                  <p className="text-sm font-black text-ink-900">{wiki.title}</p>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-700">{wiki.extract}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        appendToNotes(
                          `سند موسوعي — ${wiki.title} (ويكيبيديا): ${wiki.extract}`,
                        )
                      }
                      className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-amber-700"
                    >
                      <Plus className="size-3.5" aria-hidden />
                      أدرج في خصوصيات المحيط
                    </button>
                    <a
                      href={wiki.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-brand-700 underline"
                    >
                      المقالة الكاملة ↗
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "weather" && (
            <div>
              {weatherLoading && (
                <p className="flex items-center gap-2 py-3 text-sm text-ink-500">
                  <Loader2 className="size-4 animate-spin" aria-hidden /> يجلب معطيات اليوم…
                </p>
              )}
              {weather && (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {weather.cities.map((c) => (
                      <div
                        key={c.name}
                        className="rounded-lg border border-sand-200 bg-white px-3 py-2 text-center"
                      >
                        <p className="text-[11px] font-bold text-ink-500">{c.name}</p>
                        <p className="text-lg font-black text-brand-800">{c.temp}°</p>
                        <p className="text-[10.5px] text-ink-500">{c.description}</p>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      appendToNotes(
                        `سند مناخي حي (Open-Meteo، اليوم): ${weather.cities
                          .map((c) => `${c.name} ${c.temp}° (${c.description})`)
                          .join(" · ")} — تباين شمال/جنوب قابل للتوظيف في وضعيات المناخ والسكان.`,
                      )
                    }
                    className="mt-3 flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-amber-700"
                  >
                    <Plus className="size-3.5" aria-hidden />
                    أدرج معطيات المناخ في خصوصيات المحيط
                  </button>
                </>
              )}
            </div>
          )}

          <p className="mt-3 text-[10.5px] leading-relaxed text-brand-800/80">
            ويكيبيديا العربية وOpen-Meteo — مصادر مجانية بلا مفاتيح. ما تُدرجه هنا يقرأه محرك
            التوليد قبل صياغة الوضعية الانطلاقية والتعليمات، فتنطلق من وقائع وأرقام حقيقية.
          </p>
        </div>
      )}
    </div>
  );
}
