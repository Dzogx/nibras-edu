/**
 * محرك الجنس للأسماء الجزائرية — كشف + توزيع مقاعد يحترم الفصل:
 * كل طاولة تلميذان من نفس الجنس (لا تجمع الأنثى بالذكر).
 * الكشف: قوائم أسماء شائعة + لواحق قوية، والكلمة الفيصل غالبًا الاسم الشخصي
 * (الأخير في ترتيب «لقب اسم» بالرقمنة). غياب اليقين = غير معروف (يُقرن بمثله).
 */

export type Gender = "m" | "f";

/** أسماء ذكورية شائعة (بما فيها الاستثناءات التي تخدع اللاحقة) */
const MALE_NAMES = new Set([
  "محمد", "محمود", "أحمد", "احمد", "علي", "يوسف", "إبراهيم", "ابراهيم", "عمر", "عثمان",
  "بلال", "زكرياء", "زكريا", "إسماعيل", "اسماعيل", "ياسين", "ياسين", "رياض", "كريم",
  "سامي", "خالد", "وليد", "رشيد", "فؤاد", "فواد", "نبيل", "جمال", "حسان", "رضوان",
  "توفيق", "مراد", "سفيان", "عادل", "أيوب", "ايوب", "داود", "سليمان", "موسى", "موسي",
  "أنس", "انس", "مالك", "زياد", "طارق", "عامر", "فارس", "مهدي", "مهدي", "رامي",
  "وسيم", "أمين", "امين", "عبد الله", "عبد الرحمان", "عبد الحق", "حمزة", "أسامة", "اسامة",
  "مصطفى", "مصطفي", "مرتضى", "مرتضي", "يحيى", "يحيي", "عيسى", "عيسي", "إلياس", "الياس",
  "زين العابدين", "عبد الباقي", "شريف", "صالح", "نصر الدين", "إسلام", "اسلام", "أنيس",
  /* ألقاب نِسْبة وأسماء ذكورية منتهية بالياء — تصحّح خطأ «أستاذة الهاشمي» */
  "الهاشمي", "هاشمي", "هاشم", "الهادي", "هادي", "السعدي", "سعيدي", "العابدي",
  "المداني", "مداني", "الفاضلي", "البشيري", "القاسمي", "قاسمي", "الرحماني",
  "رضى", "رضي", "وليد",
]);

/** أسماء إناث شائعة في الجزائر */
const FEMALE_NAMES = new Set([
  "فاطمة", "فاطمه", "فاطمة الزهراء", "مريم", "أمينة", "امينة", "آمنة", "امنه", "خديجة",
  "خديجه", "عائشة", "عائشه", "زينب", "سارة", "ساره", "نور الهدى", "هدى", "هدي", "سلمى",
  "سلمي", "ليلى", "ليلي", "ياسمين", "إيمان", "ايمان", "هبة", "وئام", "منال", "ملاك",
  "جنى", "جني", "مروة", "مروه", "دعاء", "رقية", "رقيه", "كوثر", "شيماء", "أسماء",
  "اسما", "اسماعيلزينة", "حنان", "رانية", "سامية", "ساميه", "نادية", "ناديه", "نسرين",
  "يمينة", "مليكة", "كريمة", "لطيفة", "فضيلة", "زهرة", "وردة", "يسرى", "بسمة", "ابتسام",
  "سهام", "نجاة", "أميرة", "ريم", "لينا", "إيناس", "ايناس", "أروى", "اروي", "شهد",
  "تسنيم", "ميسون", "سلوى", "نجوى", "أمل", "امل", "عبير", "هناء", "هناء", "ليان",
  "رقية", "سمية", "سميه", "وعد", "ميرال", "جوري", "مريم",
  /* تأنيث مكتوب بالياء (لا تلتقطه اللواحق بعد إصلاح الياء) */
  "مني", "يسري", "بسمي", "أماني", "اماني", "حوري",
]);

/** ذكور تنتهي بـ«ى» أو«ة» — استثناءات اللواحق */
const MALE_SUFFIX_EXCEPTIONS = new Set([
  "حمزة", "حمزه", "أسامة", "اسامه", "مصطفى", "مصطفي", "مرتضى", "مرتضي",
  "يحيى", "يحيي", "عيسى", "عيسي",
]);

function cleanWord(w: string): string {
  return w.replace(/^(ال)?/, "").replace(/[أإآ]/g, "ا").trim();
}

/**
 * كشف جنس الاسم — يعتمد الاسم الشخصي (آخر كلمة غالبًا في ترتيب لقب+اسم،
 * وأول كلمة احتياطًا)، ثم اللواحق القوية (ة/اء/ى) مع استثناءاتها.
 */
export function detectGender(fullName: string): Gender | undefined {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return undefined;

  /* مرشحو الاسم الشخصي: الأخير ثم الأول */
  const candidates = [words[words.length - 1]!, words[0]!];

  for (const raw of candidates) {
    const w = cleanWord(raw);
    if (w.length < 2) continue;
    if (MALE_NAMES.has(raw) || MALE_NAMES.has(w)) return "m";
    if (FEMALE_NAMES.has(raw) || FEMALE_NAMES.has(w)) return "f";
  }

  /* اللواحق على الاسم الشخصي فقط */
  const given = cleanWord(candidates[0] ?? "");
  const endsWith = (suffixes: string[]) => suffixes.some((s) => given.endsWith(s));

  if (MALE_SUFFIX_EXCEPTIONS.has(candidates[0]!) || MALE_SUFFIX_EXCEPTIONS.has(given)) {
    return "m";
  }
  if (endsWith(["ة", "ه"])) return "f";
  if (endsWith(["اء", "ى"])) {
    /* ليلى/سلمى/هناء أنثى — ومصطفى/يحيى عالجتهما الاستثناءات */
    return "f";
  }
  /* المنتهي بياء «ي»: ألقاب نِسْبة وأسماء ذكور غالبًا (الهاشمي، الهادي، السعدي…)
     — الياء ليست إشارة تأنيث قطعًا؛ أسماء التأنيث المكتوبة بالياء في القائمة */
  return undefined;
}

export interface SeatStudent {
  id: string;
  name: string;
  gender?: Gender;
}

/** الجنس الفعلي: المحدد يدويًا يغلب الكشف التلقائي */
export function effectiveGender(s: SeatStudent): Gender | undefined {
  return s.gender ?? detectGender(s.name);
}

export interface DeskPair {
  a?: string;
  b?: string;
}

/**
 * ترتيب طاولات يحترم الفصل: ذكر مع ذكر، أنثى مع أنثى،
 * غير المعروف مع مثله — ولا طاولة تجمع ذكرًا بأنثى أبدًا.
 * الفرد الفرد يأخذ طاولة نصفها فارغة.
 */
export function arrangeByGender(students: SeatStudent[]): DeskPair[] {
  const males: SeatStudent[] = [];
  const females: SeatStudent[] = [];
  const unknowns: SeatStudent[] = [];
  for (const s of students) {
    const g = effectiveGender(s);
    if (g === "m") males.push(s);
    else if (g === "f") females.push(s);
    else unknowns.push(s);
  }

  const desks: DeskPair[] = [];
  const pairUp = (list: SeatStudent[]) => {
    for (let i = 0; i + 1 < list.length; i += 2) {
      desks.push({ a: list[i]!.id, b: list[i + 1]!.id });
    }
    if (list.length % 2 === 1) desks.push({ a: list[list.length - 1]!.id });
  };

  pairUp(males);
  pairUp(females);
  pairUp(unknowns);
  return desks;
}

/** هل الطاولة مختلطة؟ (للتحذير اللطيف — ذكر وأنثى معًا) */
export function isMixedDesk(
  a: SeatStudent | undefined,
  b: SeatStudent | undefined,
): boolean {
  if (!a || !b) return false;
  const ga = effectiveGender(a);
  const gb = effectiveGender(b);
  return ga !== undefined && gb !== undefined && ga !== gb;
}

/**
 * لقب التحية الرسمية للأستاذ(ة) — «أستاذ محمد» / «أستاذة ليلى».
 * بلا اسم: «أستاذ/ة». الاسم مجهول الجنس: المذكر افتراضيًا (عرف المخاطبة الرسمية).
 * التفضيل الصريح (من الهوية المهنية) يغلب الكشف التلقائي دائمًا.
 */
export type GreetingTitlePref = "auto" | "m" | "f";

export function teacherTitle(fullName?: string | null, pref: GreetingTitlePref = "auto"): string {
  const gender: Gender | undefined = pref === "auto" ? detectGender(fullName ?? "") : pref;
  if (!fullName?.trim()) {
    return gender === "f" ? "أستاذة" : gender === "m" ? "أستاذ" : "أستاذ/ة";
  }
  const first = fullName.trim().split(/\s+/)[0]!;
  return gender === "f" ? `أستاذة ${first}` : `أستاذ ${first}`;
}
