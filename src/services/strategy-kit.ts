import { STRATEGIES_BANK, type StrategyEntry } from "@/data/strategies-bank";

/* ============================================================
 * عدة توظيف الاستراتيجية — مواد قابلة للطباعة للمتعلمين والسبورة
 * بطاقة سبورة + بطاقات متعلمين (تُقص) + ورقة عمل + شريط تقويم
 * م1: مولّد محلي احترافي من بنك الاستراتيجيات × سياق الوضعية
 * ============================================================ */

export interface StrategyKit {
  strategyId: string;
  strategyName: string;
  family: string;
  lesson: { title: string; subject: string; level: string };
  board: { title: string; mission: string; steps: string[]; criteria: string };
  studentCards: { header: string; body: string; footer: string }[];
  worksheet: { title: string; sections: { header: string; hint: string }[] };
  assessmentStrip: string;
}

/** أدوار جاهزة حسب عائلة الاستراتيجية — تُكيَّف بالوضعية */
function cardsFor(s: StrategyEntry, lesson: { title: string; subject: string }): StrategyKit["studentCards"] {
  const L = lesson.title;
  switch (s.id) {
    case "jigsaw":
      return [
        { header: "🧠 خبير السند 1", body: `مهمتك: تدرس سندك جيدًا ثم تعلّم ما استخلصته لزملائك في مجموعتك الأصلية عن «${L}».`, footer: "قاعدة: من لم يفهم يسأل — الخبير يتأكد أن الجميع فهم" },
        { header: "🧠 خبير السند 2", body: `مهمتك: تدرس سندك جيدًا ثم تعلّم ما استخلصته لزملائك في مجموعتك الأصلية عن «${L}».`, footer: "قاعدة: من لم يفهم يسأل — الخبير يتأكد أن الجميع فهم" },
        { header: "🧠 خبير السند 3", body: `مهمتك: تدرس سندك جيدًا ثم تعلّم ما استخلصته لزملائك في مجموعتك الأصلية عن «${L}».`, footer: "قاعدة: من لم يفهم يسأل — الخبير يتأكد أن الجميع فهم" },
        { header: "🧩 المركِّب", body: "مهمتك: تجمع ما قدمه الخبراء في خطاطة واحدة على الورقة الكبيرة باسم المجموعة.", footer: "تتحقق: هل الخطاطة كاملة وواضحة ومسمّاة؟" },
      ];
    case "role_play":
    case "simulation":
      return [
        { header: "🎭 بطاقة دور", body: `أنت: ........................... في وضعية «${L}».\nوجهة نظرك: ...........................\nمهمتك: تدافع عن وجهة نظرك بأدلة من السندات (بدون نص محفوظ).`, footer: "احترم الدور — لا تسخر من أحد" },
        { header: "👀 ملاحظ", body: "مهمتك: تراقب وتدوّن: من أقنعك أكثر؟ بأي دليل؟ ما المفهوم الذي ظهر؟", footer: "ملاحظتك تُقرأ في التحليل الختامي" },
      ];
    case "cooperative_learning":
    case "numbered_heads":
      return [
        { header: "🎯 المنسّق", body: `توزع المهام على أعضاء مجموعتك في «${L}» وتتأكد أن كل عضو يعرف مهمته.`, footer: "الوقت المخصص معلن على السبورة" },
        { header: "📝 المقرّر", body: "تدوّن نتائج مجموعتك في ورقة العمل بصياغة واضحة.", footer: "اكتب باسم المجموعة لا باسمك" },
        { header: "⏱ حارس الوقت", body: "تتابع زمن كل خطوة وتنبه المجموعة قبل نهايته بدقيقة.", footer: "الالتزام بالوقت معيار من معاييركم" },
        { header: "🎤 العارض", body: "تعرض نتيجة المجموعة في دقيقة واحدة واضحة.", footer: "ابدأ بـ: توصلت مجموعتنا إلى..." },
        { header: "1️⃣ رقم 1", body: "جاهز دائمًا للإجابة باسم مجموعتك.", footer: "مجموعتك سندك" },
        { header: "2️⃣ رقم 2", body: "جاهز دائمًا للإجابة باسم مجموعتك.", footer: "مجموعتك سندك" },
        { header: "3️⃣ رقم 3", body: "جاهز دائمًا للإجابة باسم مجموعتك.", footer: "مجموعتك سندك" },
        { header: "4️⃣ رقم 4", body: "جاهز دائمًا للإجابة باسم مجموعتك.", footer: "مجموعتك سندك" },
      ];
    case "peer_teaching":
      return [
        { header: "🎓 المعلّم القارين", body: `تشرح لزميلك «${L}» بطريقتك، ثم تتحقق بسؤالين قصيرين.`, footer: "لا تعطه الجواب — أوصله إليه" },
        { header: "🌱 المتعلم", body: "تنصت وتسأل حتى تفهم، ثم تحل تمرين التحقق وحدك.", footer: "السؤال الذكي نصف الفهم" },
      ];
    default:
      return [
        { header: "✍️ بطاقة مهمتي", body: `مهمتي في «${L}»: أقرأ السند، أدوّن فكرتي، أناقش زميلي، أشارك قسمي.`, footer: "لا تمرر بطاقتك قبل إكمال المهمة" },
        { header: "👂 بطاقة الإنصات", body: "أنصت لمن يتحدث، أدوّن فكرته، أعلّق باحترام.", footer: "الإنصات نصف الحوار" },
      ];
  }
}

/** بناء العدة كاملة — استراتيجية × وضعية */
export function buildStrategyKit(input: {
  strategyId: string;
  lesson: { title: string; subject: string; level: string };
}): StrategyKit {
  const s = STRATEGIES_BANK.find((x) => x.id === input.strategyId);
  if (!s) throw new Error("استراتيجية غير معروفة.");
  const { title: L, subject } = input.lesson;
  return {
    strategyId: s.id,
    strategyName: s.name,
    family: s.family,
    lesson: input.lesson,
    board: {
      title: `${s.name} — ${L}`,
      mission: `${s.definition.split("—")[0]!.trim()} — وظيفتنا اليوم في مادة ${subject}.`,
      steps: s.steps,
      criteria: `معايير النجاح: ${s.assessment}`,
    },
    studentCards: cardsFor(s, { title: L, subject }),
    worksheet: {
      title: `ورقة العمل — ${L} (${s.name})`,
      sections: [
        { header: "1 · معطيات السند", hint: "استخرج المعطيات الأساسية من السند المخصص لمجموعتك" },
        { header: "2 · التحليل والربط", hint: `اربط المعطيات بموضوع «${L}» وبلغة مادة ${subject}` },
        { header: "3 · خلاصة مجموعتنا", hint: "صياغة النتيجة النهائية في سطرين واضحين" },
      ],
    },
    assessmentStrip: s.assessment,
  };
}
