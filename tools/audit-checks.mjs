/**
 * الفحوص الـ20 الملزِمة على الورقة المطبوعة — وحدة مشتركة بين
 * `tools/audit-papers.mjs` (قياس حزمة JSON) و`tools/push-semester.mjs`
 * (بوابة قبل الرفع). المعيار واحد مكتوب مرة واحدة: لا نسختين تتباعدان.
 */
const STOP_LESSON = /(أنجز|اكتب|اشرح)\s/; // تُمنع أفعال التعليمات في **نصّ** السؤال
const FILLER = /تُقبل كل صياغة|كل صياغة|مذكرتك/;
const wc = (t) => (t ?? "").trim().split(/\s+/).filter(Boolean).length;

export const checks = {
  "مجموع = 20": (p) => Math.abs(p.questions.reduce((a, q) => a + q.points, 0) - 20) < 0.01,
  "3–12 سؤالًا": (p) => p.questions.length >= 3 && p.questions.length <= 12,
  "لا سؤال > نصف العلامة": (p) => p.questions.every((q) => q.points <= p.totalPoints / 2 + 1e-9),
  "اختيار: 4 خيارات وصحيح واحد": (p) =>
    p.questions.filter((q) => q.type === "mcq").every(
      (q) => q.options?.length === 4 && q.options.filter((o) => o.isCorrect).length === 1,
    ),
  "صح/خطأ تشمل خطأً": (p) => {
    const tf = p.questions.filter((q) => q.type === "true_false");
    if (!tf.length) return true;
    return tf.some((q) => q.answer?.includes("خطأ") || q.options?.some((o) => !o.isCorrect && /✘|خطأ/.test(o.text)));
  },
  "مطابقة: 3 صفوف": (p) => p.questions.filter((q) => q.type === "matching").every((q) => q.pairs?.length >= 3),
  /* ✔/✘ ليست «خيارًا» بل علامة؛ والقاعدة تخصّ خيارات الاختيار من متعدد */
  "لا خيار من كلمة/كلمتين": (p) =>
    p.questions.every((q) => (q.options ?? []).every((o) => wc(o.text) >= 3 || /^ينتمي إلى/.test(o.text) || /^[✔✘✓✗]$/.test(o.text.trim()))),
  "لا فعل تعليمة في نصّ السؤال": (p) => p.questions.every((q) => !STOP_LESSON.test(q.text ?? "")),
  "لا حشو «تُقبل كل صياغة»/«مذكرتك»": (p) =>
    p.questions.every((q) => !FILLER.test((q.answer ?? "") + (q.text ?? "") + (q.instruction ?? ""))),
  "سطر إسناد لكل سؤال": (p) => p.questions.every((q) => Boolean(q.meta?.grounding?.element || q.meta?.grounding?.fact)),
  /* واحدة **لكل مادة**، بسياق وسند وتعليمة. السياق قد يكون في نصّ السؤال
     نفسه («السياق: …») — وهو ما يُطبع في الورقة. */
  "وضعية إدماج واحدة (سياق+سند+تعليمة)": (p) => {
    const subs = [...new Set(p.questions.map((q) => q.subject))];
    return subs.every((sub) => {
      const it = p.questions.filter((q) => q.type === "integration" && q.subject === sub);
      if (it.length !== 1) return false;
      const q = it[0];
      const hasCtx = Boolean(q.context) || /السياق:|سياق من/.test(q.text ?? "");
      return hasCtx && (q.sources?.length ?? 0) > 0 && Boolean(q.instruction);
    });
  },
  "بلوم من الجدول الستة": (p) =>
    p.questions.every((q) => ["remember", "understand", "apply", "analyze", "synthesize", "evaluate"].includes(q.bloom)),
  /* ═══ ما أُضيف بعد عيوب رُصدت في المخرَج لا في الشيفرة (جولة 2026‑10‑17) ═══
     كان كل فحص هنا يخصّ «شكل» الورقة. وهذه تخصّ **قراءتها من تلميذ**: خياران
     بنصّ واحد، أو صفّ جدول تعدادًا، أو خانةً تصنيفًا مصريًّا، أو سياقًا هو
     تعليمةُ الحصة. */
  "لا خيارين بنصّ واحد": (p) =>
    p.questions.every((q) => {
      const texts = (q.options ?? []).map((o) => (o.text ?? "").replace(/\s+/g, " ").trim());
      return new Set(texts).size === texts.length;
    }),
  /* المعطى نوعيّ (كلمتان) **أو** يحمل رقمًا/تاريخًا: تعداد المذكرة الحقيقي
     («سياسي، عسكري، اقتصادي، ديني» في 4م/تاريخ) مضمونُ الدرس لا حشو، ورفضه
     بحجّة «كلمة واحدة» كان يُسقط ركن التصنيف كله (قِيس في 4م/ف3). */
  /* معيار الصفّ: خانة عنوان + معطى **معتبر** — كلمة واحدة مضمونة («سياسي»،
     «فلسطين») تصنّف، والحشو وحده يُرفض (ضمير مفرد، أو معطى بلا حروف).
     رفض الكلمة الواحدة بإطلاقه كان يُسقط تعداد المذكرة الحقيقي ويترك الورقة
     بلا جدول (قِيس في 4م/ف3). */
  "صفّ الجدول معطى معتبر": (p) =>
    p.questions
      .filter((q) => q.type === "matching")
      .every((q) =>
        (q.pairs ?? []).every((r) => {
          const left = (r.left ?? "").trim();
          const words = left.split(/\s+/).filter(Boolean);
          if (!left || !(r.right ?? "").trim()) return false;
          const filler = /^(?:هو|هي|هما|هم|ذلك|هذا|هذه|تلك|كذا|مثل|نحو|إلى|من|في|على|عن|ثم|أو|و|أيضا|أيضًا)$/;
          return words.length <= 12 && !words.every((w) => filler.test(w));
        }),
      ),
  /* الخانة عنوان مفهوم: «عناصر من الدرس» و«المفاهيم الأساسية» تصنيفٌ مصدري */
  "خانة الجدول عنوان لا تصنيف مصدري": (p) =>
    p.questions
      .filter((q) => q.type === "matching")
      .every((q) => (q.pairs ?? []).every((r) => !/^(عناصر من الدرس|المفاهيم)/.test((r.right ?? "").trim()))),
  /* سياق الإدماج مشكلةٌ تُوظَّف، لا تعليمة حصة («تقديم الوضعية المشكلة…») */
  "سياق الإدماج ليس تعليمة حصة": (p) =>
    p.questions
      .filter((q) => q.type === "integration")
      .every((q) => !/(تقديم الوضعية|الشروع في معالجة|المكتسبات القبلية|بناء التعلمات|التقويم المرحلي)/.test(`${q.context ?? ""} ${q.text ?? ""}`)),
  "لا ملاحظة مكرّرة": (p) => new Set(p.notes ?? []).size === (p.notes ?? []).length,
  /* سند الإدماج نصٌّ يُقرأ ويُوظَّف: لا إحالة («الكتاب المدرسي ص82-86») */
  "سند الإدماج نصّ لا إحالة": (p) =>
    p.questions
      .filter((q) => q.type === "integration")
      .every((q) => (q.sources ?? []).every((s) => (s.text ?? "").trim().length >= 35 && !/ص\s*\d+\s*[-–]?\s*\d*»?\s*—\s*مصدر الدرس/.test(s.text ?? ""))),
  /* ═══ الاسم الضميري مقيَّد بدرسه في **كل** ما يُطبع ═══
     «توظّف فيها «أنواعها»» سؤالٌ لا يُفهم خارج الورقة: القارئ لا يعرف أنواع
     ماذا. القاعدة: كل اسم ضميري يتبعه «من درس «…»». كانت القاعدة جزئية
     (7 أسئلة في 24 ورقة)، فصارت معيارًا ملزِمًا على النصّ والتعليمة والخيارات
     والجواب. */
  /* ═══ لا اقتباس متداخل في سطر مطبوع ═══
     «ينتمي إلى «أنواع … (وردت في درس «كذا»)»» — ثلاثة أقواس تنصيب في سطر
     واحد. رُصدت 7 مرات في 24 ورقة بعد إصلاح الضمائر، فصار الفحص هنا: كل
     سطر مطبوع متوازن الأقواس ولا يفتح «داخل «. */
  "لا اقتباس متداخل": (p) => {
    const lines = (q) =>
      [q.text ?? "", q.instruction ?? "", ...(q.options ?? []).map((o) => o.text ?? ""), ...(q.pairs ?? []).flatMap((r) => [r.left ?? "", r.right ?? ""])];
    return p.questions.every((q) =>
      lines(q).every((t) => {
        const opens = (t.match(/«/g) ?? []).length;
        const closes = (t.match(/»/g) ?? []).length;
        return opens === closes && !/«[^»]*«/.test(t);
      }),
    );
  },
  "لا اسم ضميري بلا درسه": (p) =>
    p.questions.every((q) =>
      [
        q.text ?? "",
        q.instruction ?? "",
        ...(q.options ?? []).map((o) => o.text ?? ""),
      ].every((seg) => {
        const re = /«(أنواعها|أنواعه|خطواتها|خطواته|خطوات دراستها|خصائصها|خصائصه|عناصرها|مكوناتها|أهميتها|تعريفها|مظاهرها|أشكالها|مراحلها|شروطها)»/g;
        let m;
        while ((m = re.exec(seg)) !== null) {
          /* يُقبل: الاسم مباشرةً قبل «من درس»، أو اسمان في تعليمة إدماج
             (««أ» و«ب» من درس «…»»)، أو سؤال مفتوح يسمّي درسه في تعليمته. */
          const rest = seg.slice(m.index + m[0].length);
          if (/^\s*(و«[^»]+»\s*)?(،\s*)?من درس/.test(rest)) continue;
          if (/من درس «/.test(q.instruction ?? "") || /من درس «/.test(q.text ?? "")) continue;
          return false;
        }
        return true;
      }),
    ),
  /* ورقة مشتركة تُبنى مادّةً مادّةً: جذع واحد لسؤالين = سؤال واحد بصيغتين */
  "لا جذع سؤال مكرّر": (p) => {
    const stems = p.questions.map((q) => (q.text ?? "").replace(/\s+/g, " ").trim());
    return new Set(stems).size === stems.length;
  },
};


/** يعيد أسماء المعايير الفاشلة على ورقة واحدة (بترتيب التعريف). */
export function runChecks(paper) {
  const fails = [];
  for (const [name, fn] of Object.entries(checks)) {
    let ok = false;
    try {
      ok = fn(paper);
    } catch {
      ok = false;
    }
    if (!ok) fails.push(name);
  }
  return fails;
}
