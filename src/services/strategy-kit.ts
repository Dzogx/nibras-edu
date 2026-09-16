import { STRATEGIES_BANK, type StrategyEntry } from "@/data/strategies-bank";
import { findCurriculumContent } from "@/data/curriculum-content";

/* ============================================================
 * عدة توظيف الاستراتيجية — نسخة إبداعية
 *
 * التصميم: أشكال بطاقات مميزة حسب الاستراتيجية
 * + أوراق عمل مخصصة لكل عائلة
 * + مؤقت بصري على ملصق السبورة
 * ============================================================ */

export interface StrategyKit {
  strategyId: string;
  strategyName: string;
  family: string;
  lesson: { title: string; subject: string; level: string };
  board: { title: string; mission: string; steps: { text: string; minutes: number }[]; criteria: string };
  studentCards: { header: string; body: string; footer: string; shape: CardShape }[];
  worksheet: { title: string; type: WorksheetType; sections: { header: string; hint: string }[] };
  assessmentStrip: string;
}

export type CardShape =
  | "puzzle"      /* جيكسو: قطعة تركيب */
  | "scroll"      /* الكنز: ورقة مخطوطة */
  | "station"     /* الترحال: محطة دائرية */
  | "snowflake"   /* المتساقطة: ورقة مموجة */
  | "domino"      /* الدومينو: بطاقة مقسمة */
  | "ladder"      /* السلم: درجة */
  | "star"        /* المسابقة: نجمة */
  | "mask"        /* الأدوار: قناع مسرح */
  | "hexagon"     /* تعاونية: شارة سداسية */
  | "ticket"      /* الخروج: تذكرة */
  | "circle"      /* الرؤوس المرقمة: دائرة رقم */
  | "default";    /* عامة: مستطيل أنيق */

export type WorksheetType =
  | "expertTable"     /* جدول الخبراء (جيكسو، تعاونية) */
  | "ideaWeb"         /* شبكة أفكار (عصف، فكّر-زاوج) */
  | "investigation"   /* سجل تحقيق (حالة، حل مشكلات) */
  | "characterCard"   /* بطاقة شخصية (أدوار، محاكاة) */
  | "treasureMap"     /* خريطة أدلة (كنز) */
  | "dominoGrid"      /* شبكة ربط (دومينو) */
  | "crossword"       /* شبكة كلمات (مثقوبة) */
  | "quizSheet"       /* ورقة مسابقة (مليون، سلم) */
  | "exitTicket"      /* بطاقة خروج */
  | "standard";       /* عامة: 3 أقسام */

/** استخراج المعطيات الأساسية من نص مذكرة مطابقة — لملء البطاقات بمحتوى حقيقي */
function extractKeyPoints(topic: string, subject: string, level: string): string[] {
  const matches = findCurriculumContent(topic, subject, level);
  if (matches.length === 0) return [];
  const text = matches[0]!.fullText;
  /* استخراج الجمل القصيرة المهمة (تعريفات، تواريخ، أمثلة) */
  const points: string[] = [];
  /* التواريخ والأرقام */
  const dates = text.match(/\b(1[0-9]\d{2}|20[0-2]\d)\b/g);
  if (dates) points.push(...dates.slice(0, 4).map(d => `سنة ${d}`));
  /* التعريفات (جمل تبدأ بـ "هي" أو "هو" أو "تعني" أو ":") */
  const defs = text.match(/[:：]\s*([^\n.]{10,60})[.\n]/g);
  if (defs) points.push(...defs.slice(0, 3).map(d => d.replace(/^[:：]\s*/, "").replace(/[.\n]$/, "")));
  /* أمثلة على الآثار/المصطلحات */
  const terms = text.match(/[«"]([^»"]{3,25})[»"]/g);
  if (terms) points.push(...terms.slice(0, 4).map(t => t.replace(/[«»"]/g, "")));
  return [...new Set(points)].slice(0, 6);
}

/** شكل البطاقة حسب الاستراتيجية */
function shapeFor(s: StrategyEntry): CardShape {
  const map: Record<string, CardShape> = {
    jigsaw: "puzzle",
    treasure_hunt: "scroll",
    stations: "station",
    snowball: "snowflake",
    domino: "domino",
    ladder: "ladder",
    millionaire: "star",
    crossword: "default",
    role_play: "mask",
    simulation: "mask",
    cooperative_learning: "hexagon",
    think_pair_share: "hexagon",
    numbered_heads: "circle",
    peer_teaching: "hexagon",
    exit_ticket: "ticket",
    talking_stick: "hexagon",
    case_study: "default",
    problem_solving: "default",
    brainstorming: "default",
  };
  return map[s.id] ?? "default";
}

/** نوع ورقة العمل حسب العائلة */
function worksheetFor(s: StrategyEntry, lesson: string, keyPoints: string[] = []): StrategyKit["worksheet"] {
  const L = lesson;
  switch (s.id) {
    case "jigsaw":
      return {
        title: `جدول الخبراء — ${L}`,
        type: "expertTable",
        sections: [
          { header: "سند الخبراء (ما وجدته)", hint: "استخرج أهم 3 معطيات من سندك" },
          { header: "ما علّمته لزملائك", hint: "دوّن ما شرحته لمجموعتك الأصلية" },
          { header: "خلاصة المجموعة", hint: "ماذا ركّبنا معًا من كل الخبرات؟" },
        ],
      };
    case "treasure_hunt":
      return {
        title: `خريطة الأدلة — ${L}`,
        type: "treasureMap",
        sections: [
          { header: "📍 الدليل 1", hint: "أين وجدتموه؟ ماذا يقول؟" },
          { header: "📍 الدليل 2", hint: "أين وجدتموه؟ ماذا يقول؟" },
          { header: "📍 الدليل 3", hint: "أين وجدتموه؟ ماذا يقول؟" },
          { header: "💎 سؤال الكنز", hint: "اربطوا كل الأدلة — ما الجواب الكامل؟" },
        ],
      };
    case "domino":
      return {
        title: `سلسلة الدومينو — ${L}`,
        type: "dominoGrid",
        sections: [
          { header: "المصطلح ← التعريف", hint: "اربطوا البطاقات: كل تعريف يقود لمصطلح جديد" },
          { header: "التحقق", hint: "هل كل ربط سليم؟ علّلوا أي خطأ" },
        ],
      };
    case "crossword":
      return {
        title: `الشبكة المثقوبة — ${L}`,
        type: "crossword",
        sections: [
          { header: "أفقي ←", hint: "أجب عن الأسئلة الأفقية — الحروف تلميح" },
          { header: "عمودي ↑↓", hint: "أجب عن الأسئلة العمودية — تترابط مع الأفقية" },
        ],
      };
    case "exit_ticket":
      return {
        title: `بطاقة الخروج — ${L}`,
        type: "exitTicket",
        sections: [
          { header: "أهم فكرة تعلمتها اليوم", hint: "اكتبها في جملة واحدة" },
          { header: "ما بقي غامضًا؟", hint: "ما الذي تريد توضيحه في الحصة القادمة؟" },
        ],
      };
    case "role_play":
    case "simulation":
      return {
        title: `بطاقة الشخصية — ${L}`,
        type: "characterCard",
        sections: [
          { header: "اسم الشخصية / الدور", hint: "من أنت في هذه الوضعية؟" },
          { header: "وجهة نظري", hint: "ما موقفك؟ ولماذا؟ (بدليل من السند)" },
          { header: "ملاحظاتي عن الأداء", hint: "ماذا شعرت؟ ما المفهوم الذي ظهر؟" },
        ],
      };
    case "millionaire":
    case "ladder":
      return {
        title: `ورقة المسابقة — ${L}`,
        type: "quizSheet",
        sections: [
          { header: "إجابتي وتعليلي", hint: "اكتب إجابتك ثم علّل لماذا اخترتها" },
          { header: "النتيجة النهائية", hint: "كم نقطة حصلت عليها؟" },
        ],
      };
    case "brainstorming":
    case "think_pair_share":
      return {
        title: `شبكة الأفكار — ${L}`,
        type: "ideaWeb",
        sections: [
          { header: "فكرتي الفردية", hint: "اكتب فكرتك الأولى بسرعة" },
          { header: "بعد النقاش مع زميلي", hint: "ماذا تغيّر أو أُضيف؟" },
          { header: "خلاصة القسم", hint: "ما الاستنتاج النهائي؟" },
        ],
      };
    default:
      if (s.family === "استقصائية") {
        return {
          title: `سجل التحقيق — ${L}`,
          type: "investigation",
          sections: [
            { header: "المشكلة", hint: "صِغ المشكلة في سؤال واضح" },
            { header: "الفرضيات", hint: "ما توقعاتي؟ (قبل السندات)" },
            { header: "الأدلة من السندات", hint: "ماذا وجدت؟ هل يدعم فرضياتي؟" },
            { header: "الاستنتاج", hint: "ما الحل المدعوم بالأدلة؟" },
          ],
        };
      }
      return {
        title: `ورقة العمل — ${L} (${s.name})`,
        type: "standard",
        sections: keyPoints.length > 0
          ? [
              { header: "معطيات السند", hint: `ابحث عن: ${keyPoints.slice(0, 3).join("، ")}` },
              { header: "التحليل والربط", hint: `اربط المعطيات بموضوع «${L}» — ماذا تعني؟` },
              { header: "خلاصة مجموعتنا", hint: "النتيجة النهائية في سطرين" },
            ]
          : [
              { header: "معطيات السند", hint: "استخرج المعطيات الأساسية" },
              { header: "التحليل والربط", hint: `اربط المعطيات بموضوع «${L}»` },
              { header: "خلاصة مجموعتنا", hint: "النتيجة النهائية في سطرين" },
            ],
      };
  }
}

/** أدوار جاهزة حسب عائلة الاستراتيجية */
function cardsFor(s: StrategyEntry, lesson: { title: string; subject: string }, keyPoints: string[] = []): StrategyKit["studentCards"] {
  const L = lesson.title;
  const shape = shapeFor(s);
  switch (s.id) {
    case "jigsaw":
      return [
        { header: "🧩 خبير السند 1", body: `درس سندك (ص10-12) عن «${L}»${keyPoints[0] ? ` — ركّز على: ${keyPoints[0]}` : ""}.`, footer: "من لم يفهم يسأل", shape },
        { header: "🧩 خبير السند 2", body: `درس سندك (ص12-14) عن «${L}»${keyPoints[1] ? ` — ركّز على: ${keyPoints[1]}` : ""}.`, footer: "من لم يفهم يسأل", shape },
        { header: "🧩 خبير السند 3", body: `درس سندك (ص14-16) عن «${L}»${keyPoints[2] ? ` — ركّز على: ${keyPoints[2]}` : ""}.`, footer: "من لم يفهم يسأل", shape },
        { header: "🧩 المركِّب", body: `اجمع ما قدّمه الخبراء في خطاطة عن «${L}» — يجب أن تشمل: ${keyPoints.slice(0, 3).join("، ") || "كل المحاور"}.`, footer: "الخطاطة تُعلَّق وتُدافع عنها", shape },
      ];
    case "treasure_hunt":
      return [
        { header: "🗺️ دليل 1", body: `${keyPoints[0] ?? `معطى عن «${L}»`} — خذه لمجموعتك ولا تكشف مكانه.`, footer: "الدليل وحده لا يكفي", shape },
        { header: "🗺️ دليل 2", body: `${keyPoints[1] ?? `معطى إضافي عن «${L}»`} — خذه لمجموعتك ولا تكشف مكانه.`, footer: "الدليل وحده لا يكفي", shape },
        { header: "🗺️ دليل 3", body: `${keyPoints[2] ?? `معلومة مكملة عن «${L}»`} — خذه لمجموعتك ولا تكشف مكانه.`, footer: "الدليل وحده لا يكفي", shape },
        { header: "💎 سؤال الكنز", body: `ربط كل الأدلة: ما الجواب الكامل عن «${L}»؟`, footer: "الأدق تركيبًا يفوز", shape },
      ];
    case "stations":
      return [
        { header: "🔵 المحطة الزرقاء", body: `سند الخريطة — استخرجوا معطياته في جواز سفركم عن «${L}».`, footer: "الجرس يقرر الانتقال", shape },
        { header: "🟢 المحطة الخضراء", body: "سند المبيان/الجدول — اقرأوا العنوان ثم سجلوا.", footer: "الجرس يقرر الانتقال", shape },
        { header: "🟠 المحطة البرتقالية", body: "سند النص/الصور — ماذا يقول؟ وماذا يعني؟", footer: "الجرس يقرر الانتقال", shape },
        { header: "🎫 جواز السفر", body: `تدوّن فيه مجموعتكم ما جمعته في كل محطة عن «${L}».`, footer: "يُسلَّم عند آخر محطة", shape },
      ];
    case "snowball":
      return [
        { header: "🍂 الورقة المتساقطة", body: `اكتب فكرة واحدة فقط عن «${L}» — بلا اسم. طوِ الورقة وارمها.`, footer: "فكرتك قد تُقرأ للقسم", shape },
        { header: "🎲 قارئ الحظ", body: "اسحب ورقة، اقرأها بصوت واضح، وقرر: قريبة/مضافة/مبتكرة.", footer: "نقيّم لا نحكم", shape },
      ];
    case "domino":
      return [
        { header: "🁣 بداية", body: `المصطلح المحوري لـ«${L}» — منها تنطلق السلسلة.`, footer: "ابحث عن تعريفها", shape },
        { header: "🁣 دومينو", body: "وجه: مصطلح …… / الآخر: تعريف المصطلح التالي.", footer: "الربط السليم يطيل سلسلتكم", shape },
        { header: "🏁 نهاية", body: "آخر تعريف يقفل السلسلة — إن وصلتها فقد أكملتم.", footer: "تحققوا من كل ربط", shape },
      ];
    case "ladder":
      return [
        { header: "🪜 الدرجة 1-2", body: `سؤالا التعريف والمعطيات لـ«${L}».`, footer: "إجابة صحيحة = صعود", shape },
        { header: "🪜 الدرجة 3-4", body: "سؤالا التحليل والربط — منتصف السلم.", footer: "خطأ = مكانكم", shape },
        { header: "🪜 الدرجة 5-6", body: "سؤالا التركيب والاستنتاج — القمة.", footer: "علّلوا إجاباتكم", shape },
      ];
    case "millionaire":
      return [
        { header: "💰 سؤال", body: `سؤال عن «${L}» مع 4 خيارات (أ ب ج د).`, footer: "مساعدة: حذف إجابتين · رأي المجموعة · تصويت القسم", shape },
        { header: "🏆 سؤال القمة", body: "السؤال الأخير — من يجتزه يفوز.", footer: "علّل قبل كشف الجواب", shape },
      ];
    case "role_play":
    case "simulation":
      return [
        { header: "🎭 بطاقة دور", body: `أنت: ...… في وضعية «${L}».\nوجهة نظرك: ...…\nمهمتك: تدافع بأدلة من السندات.`, footer: "احترم الدور", shape },
        { header: "👀 ملاحظ", body: "تراقب وتدوّن: من أقنعك؟ بأي دليل؟ ما المفهوم؟", footer: "ملاحظتك تُقرأ في التحليل", shape },
      ];
    case "cooperative_learning":
    case "numbered_heads":
      return [
        { header: "🎯 المنسّق", body: `توزع المهام في «${L}» وتتأكد أن كل عضو يعرف مهمته.`, footer: "الوقت معلن على السبورة", shape },
        { header: "📝 المقرّر", body: "تدوّن نتائج المجموعة بصياغة واضحة.", footer: "باسم المجموعة", shape },
        { header: "⏱ حارس الوقت", body: "تتابع زمن كل خطوة وتنبه قبل نهايته.", footer: "الالتزام معيار", shape },
        { header: "🎤 العارض", body: "تعرض نتيجة المجموعة في دقيقة.", footer: "ابدأ بـ: توصلت مجموعتنا إلى...", shape },
        { header: "1️⃣ رقم 1", body: "جاهز للإجابة باسم مجموعتك.", footer: "مجموعتك سندك", shape },
        { header: "2️⃣ رقم 2", body: "جاهز للإجابة باسم مجموعتك.", footer: "مجموعتك سندك", shape },
        { header: "3️⃣ رقم 3", body: "جاهز للإجابة باسم مجموعتك.", footer: "مجموعتك سندك", shape },
        { header: "4️⃣ رقم 4", body: "جاهز للإجابة باسم مجموعتك.", footer: "مجموعتك سندك", shape },
      ];
    case "peer_teaching":
      return [
        { header: "🎓 المعلّم القارين", body: `تشرح لزميلك «${L}» بطريقتك ثم تتحقق بسؤالين.`, footer: "لا تعطه الجواب — أوصله", shape },
        { header: "🌱 المتعلم", body: "تنصت وتسأل حتى تفهم ثم تحل وحدك.", footer: "السؤال الذكي نصف الفهم", shape },
      ];
    case "exit_ticket":
      return [
        { header: "🎟️ بطاقة الخروج", body: `قبل مغادرة القسم: أهم فكرة تعلمتها عن «${L}»؟ وما بقي غامضًا؟`, footer: "سطران فقط — بلا اسم", shape },
      ];
    default:
      return [
        { header: "✍️ بطاقة مهمتي", body: `مهمتي في «${L}»:${keyPoints.length > 0 ? `\nأستخرج: ${keyPoints.slice(0, 3).join("، ")}` : "\nأقرأ السند، أدوّن، أناقش، أشارك."}`, footer: "لا تمرر بطاقتك", shape },
        { header: "👂 الإنصات", body: "أنصت، أدوّن، أعلّق باحترام.", footer: "الإنصات نصف الحوار", shape },
      ];
  }
}

/** بناء العدة كاملة */
export function buildStrategyKit(input: {
  strategyId: string;
  lesson: { title: string; subject: string; level: string };
}): StrategyKit {
  const s = STRATEGIES_BANK.find((x) => x.id === input.strategyId);
  if (!s) throw new Error("استراتيجية غير معروفة.");
  const { title: L, subject, level } = input.lesson;
  /* المعطيات الحقيقية من مذكرات الأستاذ — تُملأ بها البطاقات */
  const keyPoints = extractKeyPoints(L, subject, level);

  /* توزيع الزمن على الخطوات */
  const totalSteps = s.steps.length;
  const baseMinutes = Math.max(5, Math.floor((input.lesson.level.includes("متوسط") ? 55 : 45) / (totalSteps + 1)));
  const steps = s.steps.map((text, i) => ({
    text,
    minutes: i === totalSteps - 1 ? baseMinutes + 5 : baseMinutes,
  }));

  return {
    strategyId: s.id,
    strategyName: s.name,
    family: s.family,
    lesson: input.lesson,
    board: {
      title: `${s.name} — ${L}`,
      mission: `${s.definition.split("—")[0]!.trim()} — وظيفتنا اليوم في ${subject}.`,
      steps,
      criteria: `معايير النجاح: ${s.assessment}`,
    },
    studentCards: cardsFor(s, { title: L, subject }, keyPoints),
    worksheet: worksheetFor(s, L, keyPoints),
    assessmentStrip: s.assessment,
  };
}
