"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { MaqamArt } from "@/components/brand/maqam-art";
import { DAYS, TIMETABLE_SUBJECTS, type Slot } from "@/schemas/timetable";
import { getIdentity } from "@/lib/identity";

/* ============================================================
 * دخول المؤسسة — المسار التأسيسي الذي يجعل نبراس «يعرف» أستاذه
 * كما يدخل الأستاذ مؤسسته كل صباح: بطاقة → جدول → مستويات → عمل
 * خطوة بخطوة، بلا تعويم.
 * ============================================================ */

const LEVELS = [
  { id: "1AM", name: "السنة الأولى متوسط" },
  { id: "2AM", name: "السنة الثانية متوسط" },
  { id: "3AM", name: "السنة الثالثة متوسط" },
  { id: "4AM", name: "السنة الرابعة متوسط" },
];

const STEPS = [
  { title: "بطاقتك المهنية", desc: "كما في خزانة المؤسسة — نبراس يعرف من يخاطب" },
  { title: "مستوياتك المسندة", desc: "أي سنوات تدرّس هذه السنة؟" },
  { title: "جدولك الأسبوعي", desc: "حصصك بقسمتها وموادها — مثل ورقة التوقيع" },
  { title: "مكتبك جاهز", desc: "نبراس الآن يفهم يومك" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { push } = useToast();
  const { user, init } = useAuthStore();
  const [step, setStep] = React.useState(0);
  const [saving, setSaving] = React.useState(false);

  /* البطاقة المهنية (مسبأة من التسجيل/الحساب) */
  const [card, setCard] = React.useState({
    subjects: ["التاريخ", "الجغرافيا", "التربية المدنية"] as string[],
  });
  /* المستويات */
  const [levels, setLevels] = React.useState<string[]>([]);
  /* الجدول */
  const [slots, setSlots] = React.useState<Slot[]>([]);
  const [schoolName, setSchoolName] = React.useState("");

  React.useEffect(() => {
    /* تحميل موجود */
    setSchoolName(user?.school ?? getIdentity().schoolName ?? "");
    if (user?.subjects?.length) setCard((c) => ({ ...c, subjects: user.subjects! }));
    if (user?.levels?.length) setLevels(user.levels!);
    api<{ timetable: { slots: Slot[]; schoolName: string } }>("/api/timetable")
      .then((r) => {
        if (r.timetable?.slots?.length) setSlots(r.timetable.slots);
        if (r.timetable?.schoolName) setSchoolName((s) => s || r.timetable.schoolName);
      })
      .catch(() => undefined);
  }, [user]);

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function finish() {
    setSaving(true);
    try {
      /* 1) البطاقة + المستويات → الملف */
      await api("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ subjects: card.subjects, levels }),
      });
      /* 2) المؤسسة + الجدول */
      const tt = await api<{ timetable: { slots: Slot[] } }>("/api/timetable").catch(() => ({ timetable: { slots: [] } }));
      await api("/api/timetable", {
        method: "PUT",
        body: JSON.stringify({ slots, schoolName: schoolName || tt.timetable?.slots?.length ? schoolName : "" }),
      });
      await init();
      push({ tone: "success", title: "أهلًا بك في مكتبك 🌿", description: "نبراس فهم يومك — انطلق" });
      router.push("/dashboard");
      router.refresh();
    } catch (e) {
      push({ tone: "error", title: "تعذّر الحفظ", description: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  const canNext =
    step === 0 ? card.subjects.length > 0 :
    step === 1 ? levels.length > 0 :
    true;

  return (
    <div dir="rtl" className="min-h-screen bg-[#FAF6EE] px-4 py-8" style={{ fontFamily: "var(--font-tajawal), system-ui" }}>
      <div className="mx-auto max-w-md">
        {/* الرأس */}
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center"><MaqamArt height={92} /></div>
          <h1 className="text-xl font-black text-ink-900" style={{ fontFamily: "var(--font-cairo)" }}>دخول المؤسسة</h1>
          <p className="mt-1 text-[12.5px] font-bold text-ink-500">{STEPS[step]?.desc}</p>
        </div>

        {/* شريط الخطوات */}
        <div className="mb-6 flex items-center gap-1.5">
          {STEPS.map((_, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full transition-all ${i <= step ? "bg-brand-700" : "bg-sand-200"}`} />
          ))}
        </div>
        <p className="mb-5 text-center text-[11.5px] font-black text-brand-700">
          الخطوة {step + 1} من {STEPS.length} — {STEPS[step]?.title}
        </p>

        {/* ═══ الخطوة 1: البطاقة المهنية ═══ */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white p-5 shadow-[0_8px_24px_rgba(120,53,15,.07)]">
              <p className="text-[12px] font-bold text-ink-500">الاسم واللقب</p>
              <p className="mt-1 text-lg font-black text-ink-900">{user?.fullName || getIdentity().fullName || "…"}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold text-ink-600">
                <span className="rounded-lg bg-sand-50 px-2.5 py-1">{user?.school || "المؤسسة غير محددة"}</span>
                {user?.wilaya && <span className="rounded-lg bg-sand-50 px-2.5 py-1">ولاية {user.wilaya}</span>}
                <span className="rounded-lg bg-sand-50 px-2.5 py-1">{user?.gender === "f" ? "أستاذة" : "أستاذ"}</span>
              </div>
              <input
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="اسم المؤسسة (متوسطة/إكمالية…)"
                className="mt-3 w-full rounded-xl border border-sand-300 px-3.5 py-3 text-sm font-bold text-ink-900"
              />
            </div>

            <div className="rounded-3xl bg-white p-5 shadow-[0_8px_24px_rgba(120,53,15,.07)]">
              <p className="mb-3 text-sm font-black text-ink-900">المواد التي تدرّسها</p>
              <div className="grid grid-cols-1 gap-2">
                {TIMETABLE_SUBJECTS.map((s) => {
                  const on = card.subjects.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setCard((c) => ({ ...c, subjects: toggle(c.subjects, s) }))}
                      className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3.5 text-sm font-black transition-colors ${
                        on ? "border-brand-700 bg-brand-700 text-white" : "border-sand-200 bg-white text-ink-700"
                      }`}
                    >
                      {s}
                      <span className={`flex size-6 items-center justify-center rounded-full text-xs ${on ? "bg-white/20" : "bg-sand-100"}`}>
                        {on ? "✓" : "+"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ═══ الخطوة 2: المستويات المسندة ═══ */}
        {step === 1 && (
          <div className="space-y-3">
            <p className="text-center text-[12.5px] font-bold leading-relaxed text-ink-500">
              اختر السنوات التي تدرّسها هذه السنة — نبراس سيرشّح لك مقاطعها ووضعياتها فقط
            </p>
            {LEVELS.map((l) => {
              const on = levels.includes(l.id);
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLevels((prev) => toggle(prev, l.id))}
                  className={`flex w-full items-center justify-between rounded-3xl border-2 px-5 py-4 transition-colors ${
                    on ? "border-brand-700 bg-brand-700 text-white shadow-[0_8px_20px_rgba(26,92,79,.25)]" : "border-sand-200 bg-white text-ink-800"
                  }`}
                >
                  <span className="text-right">
                    <span className="block text-base font-black">{l.name}</span>
                    <span className={`block text-[11px] font-bold ${on ? "text-white/75" : "text-ink-400"}`}>
                      {on ? "ستظهر مقاطعها ووضعياتها في اقتراحاتك" : "اضغط للإضافة"}
                    </span>
                  </span>
                  <span className={`flex size-8 items-center justify-center rounded-full text-sm font-black ${on ? "bg-white/20" : "bg-sand-100 text-ink-400"}`}>
                    {on ? "✓" : "+"}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* ═══ الخطوة 3: الجدول الأسبوعي ═══ */}
        {step === 2 && (
          <div className="space-y-4">
            <p className="text-center text-[12.5px] font-bold leading-relaxed text-ink-500">
              مثل ورقة التوقيع: لكل يوم، حصصك بقسمها ومادتها — يمكنك التخطي وتكملته لاحقًا من «الجدول الأسبوعي»
            </p>
            {DAYS.map((d) => {
              const daySlots = slots.filter((s) => s.day === d.id);
              return (
                <div key={d.id} className="rounded-3xl bg-white p-4 shadow-[0_8px_24px_rgba(120,53,15,.06)]">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-black text-ink-900">{d.name}</p>
                    <button
                      type="button"
                      onClick={() =>
                        setSlots((prev) => [
                          ...prev,
                          {
                            id: Math.random().toString(36).slice(2),
                            day: d.id,
                            startTime: "08:00",
                            endTime: "09:00",
                            section: "",
                            subject: card.subjects[0] ?? "التاريخ",
                          },
                        ])
                      }
                      className="rounded-xl bg-brand-50 px-3 py-1.5 text-[11.5px] font-black text-brand-800"
                    >
                      + حصة
                    </button>
                  </div>
                  {daySlots.length === 0 ? (
                    <p className="rounded-xl bg-sand-50 py-2.5 text-center text-[11.5px] font-bold text-ink-400">لا حصص — أو أضفها لاحقًا</p>
                  ) : (
                    <div className="space-y-2">
                      {daySlots.map((s) => {
                        const idx = slots.findIndex((x) => x.id === s.id);
                        const upd = (patch: Partial<Slot>) =>
                          setSlots((prev) => prev.map((x, i) => (i === idx ? { ...x, ...patch } : x)));
                        return (
                          <div key={s.id} className="flex items-center gap-2">
                            <input
                              dir="ltr"
                              value={s.startTime}
                              onChange={(e) => upd({ startTime: e.target.value })}
                              className="w-16 rounded-lg border border-sand-300 px-2 py-2 text-center text-xs font-bold"
                              placeholder="08:00"
                            />
                            <select
                              value={s.subject}
                              onChange={(e) => upd({ subject: e.target.value })}
                              className="min-w-0 flex-1 rounded-lg border border-sand-300 px-2 py-2 text-xs font-bold text-ink-800"
                            >
                              {card.subjects.map((sub) => (
                                <option key={sub}>{sub}</option>
                              ))}
                            </select>
                            <select
                              value={s.section.includes("AM") ? s.section : ""}
                              onChange={(e) => upd({ section: e.target.value })}
                              className="w-20 rounded-lg border border-sand-300 px-1.5 py-2 text-xs font-bold text-ink-800"
                            >
                              <option value="">السنة</option>
                              {levels.map((l) => (
                                <option key={l} value={l}>{l}</option>
                              ))}
                            </select>
                            <input
                              value={s.section.includes("AM") ? "" : s.section}
                              onChange={(e) => upd({ section: e.target.value })}
                              placeholder="القسم"
                              className="w-20 rounded-lg border border-sand-300 px-2 py-2 text-xs font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => setSlots((prev) => prev.filter((x) => x.id !== s.id))}
                              className="rounded-lg p-2 text-red-400 hover:bg-red-50"
                              aria-label="حذف الحصة"
                            >
                              ✕
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ═══ الخطوة 4: مكتبك جاهز ═══ */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white p-6 text-center shadow-[0_8px_24px_rgba(120,53,15,.08)]">
              <div className="mb-3 text-4xl">🌿</div>
              <h2 className="text-lg font-black text-ink-900" style={{ fontFamily: "var(--font-cairo)" }}>
                نبراس الآن يعرف يومك
              </h2>
              <div className="mt-4 space-y-2 text-right">
                {[
                  ["المواد", card.subjects.join(" · ")],
                  ["المستويات المسندة", levels.map((l) => LEVELS.find((x) => x.id === l)?.name).filter(Boolean).join(" · ")],
                  ["حصص الأسبوع", `${slots.length} حصة`],
                  ["المؤسسة", schoolName || "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between rounded-xl bg-sand-50 px-3.5 py-2.5">
                    <span className="text-[11.5px] font-bold text-ink-500">{k}</span>
                    <span className="text-[12.5px] font-black text-ink-900">{v}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[11.5px] font-bold leading-relaxed text-ink-500">
                من الآن: لوحتك تعرض حصص يومك من جدولك، والاقتراحات من مستوياتك، والوضعيات من محيط ولايتك.
              </p>
            </div>
            <button
              onClick={finish}
              disabled={saving}
              className="w-full rounded-2xl bg-gradient-to-l from-brand-700 to-brand-600 py-4 text-base font-black text-white shadow-[0_8px_20px_rgba(26,92,79,.3)] disabled:opacity-60"
            >
              {saving ? "جارٍ تجهيز مكتبك…" : "ادخل إلى مكتبك ←"}
            </button>
          </div>
        )}

        {/* أزرار التنقل */}
        {step < 3 && (
          <div className="mt-6 flex gap-3">
            {step > 0 && (
              <button onClick={() => setStep((s) => s - 1)} className="rounded-2xl border-2 border-sand-300 bg-white px-5 py-3.5 text-sm font-black text-ink-700">
                رجوع
              </button>
            )}
            <button
              onClick={() => setStep((s) => s + 1)}
              disabled={!canNext}
              className="flex-1 rounded-2xl bg-gradient-to-l from-brand-700 to-brand-600 py-3.5 text-sm font-black text-white shadow-[0_8px_20px_rgba(26,92,79,.25)] disabled:opacity-50"
            >
              {step === 2 ? "متابعة (يمكن التخطي)" : "متابعة ←"}
            </button>
          </div>
        )}
        {step === 2 && slots.length === 0 && (
          <p className="mt-3 text-center text-[11px] font-bold text-ink-400">
            لا تقلق إن لم يكن جدولك جاهزًا الآن — تكمله لاحقًا من صفحة «الجدول الأسبوعي»
          </p>
        )}
      </div>
    </div>
  );
}
