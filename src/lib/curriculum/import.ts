import { z } from "zod";

/* ============================================================
 * خط إدخال المناهج — تحويل CSV/JSON إلى بنية موحدة
 * المناهج data-driven: أي نظام عربي يُستورد دون تغيير كود
 * ============================================================ */

/** حزمة استيراد كاملة: نظام + مستويات + مواد + وحدات (بالأسماء لا بالمعرفات) */
export const curriculumBundleSchema = z.object({
  system: z.object({
    name: z.string().min(2, "اسم النظام مطلوب"),
    country: z.string().min(2, "الدولة مطلوبة"),
    description: z.string().optional(),
  }),
  levels: z
    .array(
      z.object({
        cycle: z.string().min(1),
        name: z.string().min(1),
        orderIndex: z.coerce.number().int().optional(),
      }),
    )
    .default([]),
  subjects: z
    .array(
      z.object({
        name: z.string().min(1),
        cycle: z.string().min(1),
        code: z.string().optional(),
      }),
    )
    .default([]),
  units: z
    .array(
      z.object({
        cycle: z.string().min(1, "الطور مطلوب لكل وحدة"),
        level: z.string().min(1, "المستوى مطلوب لكل وحدة"),
        subject: z.string().min(1, "المادة مطلوبة لكل وحدة"),
        title: z.string().min(1, "عنوان الوحدة مطلوب"),
        description: z.string().optional(),
        domain: z.string().optional(),
        sequence: z.string().optional(),
      }),
    )
    .min(1, "لا توجد وحدات للاستيراد"),
});

export type CurriculumBundle = z.infer<typeof curriculumBundleSchema>;

/** خريطة ترويسات مرنة: عربية أو إنجليزية أو مختلطة */
const headerAliases: Record<string, string> = {
  // طور
  cycle: "cycle",
  "الطور": "cycle",
  "المرحلة": "cycle",
  // مستوى
  level: "level",
  "المستوى": "level",
  "السنة": "level",
  // مادة
  subject: "subject",
  "المادة": "subject",
  // وحدة
  unit: "title",
  "الوحدة": "title",
  "عنوان الوحدة": "title",
  "الوحدة التعلمية": "title",
  // مجال
  domain: "domain",
  "المجال": "domain",
  // مقطع
  sequence: "sequence",
  "المقطع": "sequence",
  "المقطع التعلمي": "sequence",
  // وصف
  description: "description",
  "الوصف": "description",
};

/** محلل CSV متسامح: يدعم علامات الاقتباس والفواصل داخل النصوص وBOM وCRLF */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === "," || ch === ";") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      field = "";
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell !== "")) rows.push(row);
  return rows;
}

/** تحويل نص CSV إلى حزمة استيراد (يستنتج المستويات والمواد تلقائيًا) */
export function csvToBundle(csvText: string, defaults: { country: string; systemName?: string }): CurriculumBundle {
  const rows = parseCsv(csvText);
  if (rows.length < 2) {
    throw new Error("الملف فارغ أو لا يحتوي صفوف بيانات (الصف الأول ترويسة).");
  }

  // مطابقة الترويسة مع الأسماء المعروفة
  const header = rows[0]!.map((h) => headerAliases[h.trim().toLowerCase()] ?? headerAliases[h.trim()] ?? "");
  const required = ["cycle", "level", "subject", "title"];
  for (const req of required) {
    if (!header.includes(req)) {
      throw new Error(
        `عمود مفقود في الترويسة: ${req === "title" ? "الوحدة" : req}. الترويسة المتوقعة: الطور، المستوى، المادة، الوحدة (+ المجال، المقطع اختياريًا).`,
      );
    }
  }

  const indexOf = (key: string) => header.indexOf(key);
  const units: z.infer<typeof curriculumBundleSchema>["units"] = [];
  const levelSet = new Map<string, { cycle: string; name: string; orderIndex: number }>();
  const subjectSet = new Map<string, { name: string; cycle: string }>();
  let levelOrder = 0;

  for (const row of rows.slice(1)) {
    const get = (key: string) => {
      const i = indexOf(key);
      return i >= 0 ? (row[i] ?? "").trim() : "";
    };
    const cycle = get("cycle");
    const level = get("level");
    const subject = get("subject");
    const title = get("title");
    if (!cycle || !level || !subject || !title) continue; // صف ناقص — تجاهل

    const levelKey = `${cycle}|${level}`;
    if (!levelSet.has(levelKey)) {
      levelOrder += 1;
      levelSet.set(levelKey, { cycle, name: level, orderIndex: levelOrder });
    }
    const subjectKey = `${cycle}|${subject}`;
    if (!subjectSet.has(subjectKey)) {
      subjectSet.set(subjectKey, { name: subject, cycle });
    }

    units.push({
      cycle,
      level,
      subject,
      title,
      domain: get("domain") || undefined,
      sequence: get("sequence") || undefined,
      description: get("description") || undefined,
    });
  }

  if (units.length === 0) {
    throw new Error("لم يُعثر على أي وحدة صالحة — تأكد من تعبئة أعمدة الطور والمستوى والمادة والوحدة.");
  }

  return curriculumBundleSchema.parse({
    system: {
      name: defaults.systemName?.trim() || `النظام التعليمي ${defaults.country}`,
      country: defaults.country,
    },
    levels: [...levelSet.values()],
    subjects: [...subjectSet.values()],
    units,
  });
}

/** قالب CSV جاهز للتعبئة (يفسَّر ببرنامج Excel أو Google Sheets) */
export const CSV_TEMPLATE = `الطور,المستوى,المادة,الوحدة,المجال,المقطع
التعليم المتوسط,السنة الأولى متوسط,اللغة العربية,الوحدة الأولى: أنا ومن حولي,القراءة,المقطع الأول
التعليم المتوسط,السنة الأولى متوسط,اللغة العربية,الوحدة الثانية: قصص من الحياة,القراءة,المقطع الثاني
التعليم المتوسط,السنة الأولى متوسط,الرياضيات,المقاطع والدوال,الأعداد والحساب,المقطع الأول`;

/** مثال JSON كامل */
export const JSON_TEMPLATE = {
  system: {
    name: "النظام التعليمي الجزائري",
    country: "الجزائر",
    description: "المناهج الرسمية — نسخة 2026",
  },
  levels: [
    { cycle: "التعليم المتوسط", name: "السنة الأولى متوسط", orderIndex: 6 },
  ],
  subjects: [
    { name: "اللغة العربية", cycle: "التعليم المتوسط", code: "M1" },
  ],
  units: [
    {
      cycle: "التعليم المتوسط",
      level: "السنة الأولى متوسط",
      subject: "اللغة العربية",
      title: "الوحدة الأولى: أنا ومن حولي",
      domain: "القراءة",
      sequence: "المقطع الأول",
    },
  ],
};
