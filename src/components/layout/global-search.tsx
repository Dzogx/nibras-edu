"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Compass,
  Database,
  FileText,
  Loader2,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { resourceTypeLabels } from "@/schemas/common";

/* ============================================================
 * البحث الشامل — Ctrl+K من أي مكان في التطبيق
 * دروس · موارد · تلاميذ · بنك السندات، بنتائج حية أثناء الكتابة.
 * ============================================================ */

interface SearchResults {
  query: string;
  lessons: { id: string; title: string; unit: string; subject: string; level: string }[];
  resources: { id: string; type: string; title: string; lessonId: string | null; lessonTitle: string | null }[];
  students: { gradebookId: string; className: string; studentId: string; name: string }[];
  bankTexts: { id: string; title: string; subject: string; level: string }[];
  situations: {
    levelId: string;
    level: string;
    subjectKey: string;
    subject: string;
    segment: string;
    title: string;
  }[];
  total: number;
}

interface Row {
  key: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  href: string;
}

/** تظليل الكلمة المطابقة داخل النص */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (q.length < 2) return <>{text}</>;
  const index = text.toLowerCase().indexOf(q.toLowerCase());
  if (index === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded bg-amber-100 px-0.5 text-ink-900">{text.slice(index, index + q.length)}</mark>
      {text.slice(index + q.length)}
    </>
  );
}

function toRows(results: SearchResults): { label: string; rows: Row[] }[] {
  const groups: { label: string; rows: Row[] }[] = [];
  if (results.lessons.length > 0) {
    groups.push({
      label: "الدروس",
      rows: results.lessons.map((l) => ({
        key: `l-${l.id}`,
        icon: BookOpen,
        title: l.title,
        subtitle: `${l.subject} · ${l.unit || "—"} · ${l.level}`,
        href: `/lessons/${l.id}`,
      })),
    });
  }
  if (results.situations.length > 0) {
    groups.push({
      label: "الوضعيات الرسمية (البرنامج 144)",
      rows: results.situations.map((s, i) => ({
        key: `s-${s.levelId}-${s.subjectKey}-${i}`,
        icon: Compass,
        title: s.title,
        subtitle: `${s.level} · ${s.subject} · مقطع: ${s.segment}`,
        href: `/generate/segment?level=${encodeURIComponent(s.levelId)}&subjectKey=${encodeURIComponent(s.subjectKey)}&segment=${encodeURIComponent(s.segment)}`,
      })),
    });
  }
  if (results.resources.length > 0) {
    groups.push({
      label: "الموارد",
      rows: results.resources.map((r) => ({
        key: `r-${r.id}`,
        icon: FileText,
        title: r.title,
        subtitle: `${resourceTypeLabels[r.type as keyof typeof resourceTypeLabels] ?? r.type}${r.lessonTitle ? ` · ${r.lessonTitle}` : ""}`,
        href: r.lessonId ? `/lessons/${r.lessonId}` : "/library",
      })),
    });
  }
  if (results.students.length > 0) {
    groups.push({
      label: "التلاميذ",
      rows: results.students.map((s) => ({
        key: `s-${s.gradebookId}-${s.studentId}`,
        icon: UserRound,
        title: s.name,
        subtitle: `دفتر: ${s.className}`,
        href: `/gradebook/${s.gradebookId}`,
      })),
    });
  }
  if (results.bankTexts.length > 0) {
    groups.push({
      label: "بنك السندات",
      rows: results.bankTexts.map((t) => ({
        key: `b-${t.id}`,
        icon: Database,
        title: t.title,
        subtitle: `${t.subject} · ${t.level}`,
        href: "/bank",
      })),
    });
  }
  return groups;
}

export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResults | null>(null);
  const [loading, setLoading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  /* فتح بـ Ctrl+K / Cmd+K من أي مكان */
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* تركيز تلقائي عند الفتح */
  React.useEffect(() => {
    if (open) {
      setQuery("");
      setResults(null);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  /* بحث مؤجل حي */
  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      api<SearchResults>(`/api/search?q=${encodeURIComponent(q)}`)
        .then((r) => setResults(r))
        .catch(() => setResults(null))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const groups = results ? toRows(results) : [];
  const firstHref = groups[0]?.rows[0]?.href;

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <>
      {/* زر الفتح */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="البحث الشامل (Ctrl+K)"
        title="البحث الشامل (Ctrl+K)"
        className="flex size-10 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-sand-100 hover:text-brand-700"
      >
        <Search className="size-5" aria-hidden />
      </button>

      {/* الطبقة العائمة */}
      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/40 p-4 pt-[10vh]"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="البحث الشامل"
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-sand-200 bg-sand-50 shadow-[0_30px_80px_-20px_rgba(28,25,23,.4)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* حقل البحث */}
            <div className="flex items-center gap-3 border-b border-sand-200 px-4 py-3.5">
              <Search className="size-5 shrink-0 text-brand-700" aria-hidden />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && firstHref) go(firstHref);
                }}
                placeholder="ابحث في دروسك ومواردك وتلاميذك وسنداتك…"
                className="w-full bg-transparent text-base font-semibold text-ink-900 outline-none placeholder:text-ink-500/60"
                aria-label="نص البحث"
              />
              {loading && <Loader2 className="size-4 shrink-0 animate-spin text-brand-700" aria-hidden />}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق البحث"
                className="flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-500 hover:bg-sand-100"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {/* النتائج */}
            <div className="max-h-[55vh] overflow-y-auto p-2">
              {query.trim().length < 2 ? (
                <p className="px-3 py-8 text-center text-sm text-ink-500">
                  اكتب حرفين على الأقل — يبحث نبراس في كل شيء: مذكرات، بطاقات، اختبارات، أسماء
                  التلاميذ، سندات… (يدعم التطبيع العربي: «رساله» تجد «رسالة»)
                </p>
              ) : groups.length === 0 && !loading ? (
                <p className="px-3 py-8 text-center text-sm text-ink-500">
                  لا نتائج عن «{query}» — جرّب كلمة أقصر أو مختلفة.
                </p>
              ) : (
                groups.map((group) => (
                  <div key={group.label} className="mb-1">
                    <p className="px-3 pb-1 pt-2 text-xs font-bold tracking-wide text-brand-700">
                      {group.label}
                    </p>
                    {group.rows.map((row) => (
                      <button
                        key={row.key}
                        type="button"
                        onClick={() => go(row.href)}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors hover:bg-sand-100"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                          <row.icon className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-ink-900">
                            <Highlight text={row.title} query={query} />
                          </span>
                          <span className="block truncate text-xs text-ink-500">{row.subtitle}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                ))
              )}
            </div>

            {/* تذييل التلميح */}
            <div className="flex items-center justify-between border-t border-sand-200 bg-sand-100/60 px-4 py-2 text-xs text-ink-500">
              <span>Enter ← أول نتيجة · Esc للإغلاق</span>
              <span>Ctrl + K من أي مكان</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
