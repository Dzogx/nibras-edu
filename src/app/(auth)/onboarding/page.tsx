"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "@/components/ui/toast";
import { MaqamArt } from "@/components/brand/maqam-art";
import { DAYS, TIMETABLE_SUBJECTS, type Slot } from "@/schemas/timetable";
import { getIdentity } from "@/lib/identity";

/* ============================================================
 * دخول المؤسسة — بمنطق أستاذ الاجتماعيات الحقيقي:
 * كل الأقسام تدرس المواد الثلاث (تاريخ · جغرافيا · مدنية)
 * ساعة واحدة لكل مادة — فالأستاذ يضيف «قسمًا» لا «حصصًا».
 * ============================================================ */

const LEVELS = [
  { id: "1AM", name: "السنة الأولى متوسط", short: "1" },
  { id: "2AM", name: "السنة الثانية متوسط", short: "2" },
  { id: "3AM", name: "السنة الثالثة متوسط", short: "3" },
  { id: "4AM", name: "السنة الرابعة متوسط", short: "4" },
];

const STEPS = [
  { title: "بطاقتك المهنية", desc: "كما في خزانة المؤسسة — نبراس يعرف من يخاطب" },
  { title: "مستوياتك المسندة", desc: "أي سنوات تدرّس هذه السنة؟" },
  { title: "جدولك بأقسامك", desc: "أضف أقسامك — لكل قسم 3 حصص (ساعة لكل مادة)" },
  { title: "مكتبك جاهز", desc: "نبراس الآن يفهم يومك" },
];

/** قسم = مستوى + رقم — وله 3 حصص (مادة × ساعة) */
interface SectionModel {
  id: string;
  level: string; // "1AM".."4AM"
  name: string; // رقم القسم: "1"، "2"…
  /** يوم+وقت كل مادة — فارغ = لم تُجدول بعد */
  slots: Record<string, { day?: number; start?: string }>; // key = المادة
}

const newSection = (level: string, name: string): SectionModel => ({
  id: Math.random().toString(36).slice(2),
  level,
  name,
  slots: Object.fromEntries(TIMETABLE_SUBJECTS.map((s) => [s, {}])),
});

/** وقت النهاية = البداية + ساعة (ساعة لكل مادة دائمًا) */
function plusOneHour(t: string): string {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return `${String(Math.min(23, h + 1)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export default function OnboardingPage() {
  const router = useRouter();
  const { push } = useToast();
  const { user, init } = useAuthStore();
  const [step, setStep] = React.useState(0);
  const [saving, setSaving] = React.useState(false);

  const [schoolName, setSchoolName] = React.useState("");
  const [levels, setLevels] = React.useState<string[]>([]);
  const [sections, setSections] = React.useState<SectionModel[]>([]);

  React.useEffect(() => {
    setSchoolName(user?.school ?? getIdentity().schoolName ?? "");
    if (user?.levels?.length) setLevels(user.levels!);
    api<{ timetable: { slots: Slot[]; schoolName: string } }>("/api/timetable")
      .then((r) => {
        const tt = r.timetable;
        if (tt?.schoolName) setSchoolName((s) => s || tt.schoolName);
        if (tt?.slots?.length) {
          /* حوّل الحصص القائمة إلى نموذج الأقسام */
          const bySection = new Map<string, SectionModel>();
          for (const s of tt.slots) {
            const key = `${s.day}-${s.startTime}`; /* غير مستعمل */
            const secKey = s.section;
            if (!bySection.has(secKey)) {
              /* استنتج المستوى من اسم القسم إن أمكن */
              const lvl = LEVELS.find((l) => s.section.startsWith(l.short))?.id ?? "1AM";
              const nm = s.section.split("/")[1] ?? s.section;
              bySection.set(secKey, newSection(lvl, nm));
            }
            const sec = bySection.get(secKey)!;
            if (TIMETABLE_SUBJECTS.includes(s.subject as (typeof TIMETABLE_SUBJECTS)[number])) {
              sec.slots[s.subject] = { day: s.day, start: s.startTime };
            }
          }
          setSections([...bySection.values()]);
        }
      })
      .catch(() => undefined);
  }, [user]);

  const toggleLevel = (v: string) =>
    setLevels((prev) => (prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]));

  const levelName = (id: string) => LEVELS.find((l) => l.id === id)?.name ?? id;

  async function finish() {
    setSaving(true);
    try {
      /* المواد الثلاث دائمًا — قاعدة الاجتماعيات */
      await api("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ subjects: [...TIMETABLE_SUBJECTS], levels }),
      });
      /* الجدول من الأقسام: قسم/مواد × ساعة */
      const slots: Slot[] = [];
      for (const sec of sections) {
        for (const subject of TIMETABLE_SUBJECTS) {
          const s = sec.slots[subject];
          if (s?.day !== undefined && s?.start) {
            slots.push({
              id: Math.random().toString(36).slice(2),
              day: s.day,
              startTime: s.start,
              endTime: plusOneHour(s.start),
              section: `${sec.level.replace("AM", "")}/${sec.name}`,
              subject,
            });
          }
        }
      }
      await api("/api/timetable", {
        method: "PUT",
        body: JSON.stringify({ slots, schoolName }),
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

  const scheduledCount = sections.reduce(
    (a, sec) => a + TIMETABLE_SUBJECTS.filter((s) => sec.slots[s]?.day !== undefined && sec.slots[s]?.start).length,
    0,
  );
  const canNext = step === 1 ? levels.length > 0 : true;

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

        {/* ═══ 1: البطاقة المهنية ═══ */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white p-5 shadow-[0_8px_24px_rgba(120,53,15,.07)]">
              <p className="text-[12px] font-bold text-ink-500">الاسم واللقب</p>
              <p className="mt-1 text-lg font-black text-ink-900">{user?.fullName || getIdentity().fullName || "…"}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold text-ink-600">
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

            {/* المواد — قاعدة ثابتة لا سؤال */}
            <div className="rounded-3xl border-2 border-dashed border-brand-300 bg-brand-50/60 p-5 text-center">
              <p className="text-sm font-black text-brand-900">موادك — الاجتماعيات الثلاث</p>
              <div className="mt-3 flex justify-center gap-2">
                {TIMETABLE_SUBJECTS.map((s) => (
                  <span key={s} className="rounded-xl bg-white px-3.5 py-2 text-[12.5px] font-black text-brand-800 shadow-soft">
                    {s}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[11.5px] font-bold leading-relaxed text-brand-700">
                قاعدة التعليم المتوسط: ساعة واحدة لكل مادة أسبوعيًا لكل قسم —
                لذا ستنظم جدولك بالأقسام في الخطوة القادمة
              </p>
            </div>
          </div>
        )}

        {/* ═══ 2: المستويات المسندة ═══ */}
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
                  onClick={() => toggleLevel(l.id)}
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

        {/* ═══ 3: الجدول بالأقسام ═══ */}
        {step === 2 && (
          <div className="space-y-4">
            <p className="text-center text-[12.5px] font-bold leading-relaxed text-ink-500">
              أضف أقسامك (مثال: 3/1) — لكل قسم تُفتح 3 حصص تلقائيًا: تاريخ وجغرافيا ومدنية، ساعة لكل مادة — حدّد يومها ووقتها فقط
            </p>

            {/* إضافة قسم */}
            <div className="rounded-3xl bg-white p-4 shadow-[0_8px_24px_rgba(120,53,15,.06)]">
              <p className="mb-3 text-sm font-black text-ink-900">أضف قسمًا</p>
              <div className="flex items-center gap-2">
                <select
                  id="new-sec-level"
                  defaultValue=""
                  className="min-w-0 flex-1 rounded-xl border border-sand-300 px-3 py-3 text-sm font-bold text-ink-800"
                >
                  <option value="">المستوى…</option>
                  {levels.map((l) => (
                    <option key={l} value={l}>{levelName(l)}</option>
                  ))}
                </select>
                <input
                  id="new-sec-name"
                  placeholder="رقم القسم (مثال: 1)"
                  inputMode="numeric"
                  className="w-36 rounded-xl border border-sand-300 px-3 py-3 text-sm font-bold"
                />
                <button
                  type="button"
                  onClick={() => {
                    const lvl = (document.getElementById("new-sec-level") as HTMLSelectElement).value;
                    const nm = (document.getElementById("new-sec-name") as HTMLInputElement).value.trim();
                    if (!lvl || !nm) {
                      push({ tone: "warning", title: "اختر المستوى واكتب رقم القسم" });
                      return;
                    }
                    setSections((prev) => [...prev, newSection(lvl, nm)]);
                    (document.getElementById("new-sec-name") as HTMLInputElement).value = "";
                  }}
                  className="shrink-0 rounded-xl bg-brand-700 px-4 py-3 text-sm font-black text-white"
                >
                  +
                </button>
              </div>
              {levels.length === 0 && (
                <p className="mt-2 text-[11px] font-bold text-amber-700">اختر مستوياتك في الخطوة السابقة أولًا (أو ارجع الآن)</p>
              )}
            </div>

            {/* أقسام مضافة */}
            {sections.map((sec) => (
              <div key={sec.id} className="rounded-3xl bg-white p-4 shadow-[0_8px_24px_rgba(120,53,15,.06)]">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-base font-black text-ink-900">
                    القسم <span className="rounded-lg bg-brand-50 px-2 py-0.5 text-brand-800" dir="ltr">{sec.level.replace("AM", "")}/{sec.name}</span>
                    <span className="ms-2 text-[11px] font-bold text-ink-400">{levelName(sec.level)}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setSections((prev) => prev.filter((s) => s.id !== sec.id))}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50"
                  >
                    حذف
                  </button>
                </div>
                <div className="space-y-2">
                  {TIMETABLE_SUBJECTS.map((subject) => {
                    const s = sec.slots[subject] ?? {};
                    const setSlot = (patch: Partial<{ day: number; start: string }>) =>
                      setSections((prev) =>
                        prev.map((x) =>
                          x.id === sec.id
                            ? { ...x, slots: { ...x.slots, [subject]: { ...x.slots[subject], ...patch } } }
                            : x,
                        ),
                      );
                    return (
                      <div key={subject} className="flex items-center gap-2 rounded-xl bg-sand-50 px-3 py-2">
                        <span className="w-20 shrink-0 text-[12px] font-black text-ink-700">{subject}</span>
                        <select
                          value={s.day ?? ""}
                          onChange={(e) => setSlot({ day: e.target.value === "" ? undefined : Number(e.target.value) })}
                          className="min-w-0 flex-1 rounded-lg border border-sand-300 bg-white px-2 py-2 text-xs font-bold text-ink-800"
                        >
                          <option value="">اليوم…</option>
                          {DAYS.map((d) => (
                            <option key={d.id} value={d.id}>{d.name}</option>
                          ))}
                        </select>
                        <input
                          dir="ltr"
                          value={s.start ?? ""}
                          onChange={(e) => setSlot({ start: e.target.value })}
                          placeholder="08:00"
                          className="w-20 rounded-lg border border-sand-300 bg-white px-2 py-2 text-center text-xs font-bold"
                        />
                        <span className="shrink-0 text-[10.5px] font-bold text-ink-400">
                          {s.start ? `← ${plusOneHour(s.start)}` : "ساعة"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {sections.length === 0 && (
              <p className="rounded-2xl bg-white py-4 text-center text-[12px] font-bold text-ink-400 shadow-[0_8px_24px_rgba(120,53,15,.05)]">
                لم تضف أقسامًا بعد — أو تابع وأكمل الجدول لاحقًا من «الجدول الأسبوعي»
              </p>
            )}
          </div>
        )}

        {/* ═══ 4: مكتبك جاهز ═══ */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white p-6 text-center shadow-[0_8px_24px_rgba(120,53,15,.08)]">
              <div className="mb-3 text-4xl">🌿</div>
              <h2 className="text-lg font-black text-ink-900" style={{ fontFamily: "var(--font-cairo)" }}>
                نبراس الآن يعرف يومك
              </h2>
              <div className="mt-4 space-y-2 text-right">
                {[
                  ["المواد", "التاريخ · الجغرافيا · التربية المدنية"],
                  ["المستويات المسندة", levels.map((l) => levelName(l)).join(" · ") || "—"],
                  ["أقسامك", sections.length > 0 ? `${sections.length} أقسام (${sections.map((s) => s.level.replace("AM", "") + "/" + s.name).join("، ")})` : "لم تُضف بعد"],
                  ["حصص مجدولة", `${scheduledCount} حصة × ساعة`],
                  ["المؤسسة", schoolName || "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-3 rounded-xl bg-sand-50 px-3.5 py-2.5">
                    <span className="shrink-0 text-[11.5px] font-bold text-ink-500">{k}</span>
                    <span className="text-left text-[12.5px] font-black text-ink-900">{v}</span>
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
              متابعة ←
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
