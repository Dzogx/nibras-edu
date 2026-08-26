/**
 * بيانات الأنظمة التعليمية — تجريبية وموسومة بـ isDemo.
 * لا يوجد محتوى رسمي هنا: البنية data-driven تتيح استيراد المناهج
 * لاحقًا من JSON/CSV/Excel أو إدخالها في جداول Supabase.
 */
export interface SeedLevel {
  id: string;
  name: string;
  orderIndex: number;
}

export interface SeedSystem {
  id: string;
  name: string;
  country: string;
  description: string;
  isDemo: boolean;
  cycles: { id: string; name: string; levels: SeedLevel[] }[];
}

export interface SeedSubject {
  id: string;
  name: string;
  code: string;
  cycleId: string;
  systemId: string;
}

export interface SeedUnit {
  id: string;
  systemId: string;
  levelId: string;
  subjectId: string;
  title: string;
  description: string;
  isDemo: boolean;
  domain?: string;
  sequence?: string;
}

const lvl = (n: number, name: string): SeedLevel => ({ id: `lv-${n}`, name, orderIndex: n });

export const seedSystems: SeedSystem[] = [
  {
    id: "sys-dz",
    name: "النظام التعليمي الجزائري",
    country: "الجزائر",
    description: "بيانات تجريبية للبنية فقط — المناهج الرسمية تُستورد لاحقًا",
    isDemo: true,
    cycles: [
      {
        id: "cycle-primary",
        name: "التعليم الابتدائي",
        levels: [
          lvl(1, "السنة الأولى ابتدائي"),
          lvl(2, "السنة الثانية ابتدائي"),
          lvl(3, "السنة الثالثة ابتدائي"),
          lvl(4, "السنة الرابعة ابتدائي"),
          lvl(5, "السنة الخامسة ابتدائي"),
        ],
      },
      {
        id: "cycle-middle",
        name: "التعليم المتوسط",
        levels: [
          lvl(6, "السنة الأولى متوسط"),
          lvl(7, "السنة الثانية متوسط"),
          lvl(8, "السنة الثالثة متوسط"),
          lvl(9, "السنة الرابعة متوسط"),
        ],
      },
      {
        id: "cycle-secondary",
        name: "التعليم الثانوي",
        levels: [
          lvl(10, "السنة الأولى ثانوي"),
          lvl(11, "السنة الثانية ثانوي"),
          lvl(12, "السنة الثالثة ثانوي"),
        ],
      },
    ],
  },
  {
    id: "sys-ma",
    name: "النظام التعليمي المغربي",
    country: "المغرب",
    description: "بنية فارغة — لم تُستورد بيانات المناهج بعد",
    isDemo: false,
    cycles: [],
  },
  {
    id: "sys-tn",
    name: "النظام التعليمي التونسي",
    country: "تونس",
    description: "بنية فارغة — لم تُستورد بيانات المناهج بعد",
    isDemo: false,
    cycles: [],
  },
];

const primarySubjects = [
  "اللغة العربية",
  "الرياضيات",
  "التربية الإسلامية",
  "التربية العلمية والتكنولوجية",
  "التربية المدنية",
  "التاريخ والجغرافيا",
  "اللغة الفرنسية",
  "اللغة الإنجليزية",
];
const middleSubjects = [
  "اللغة العربية",
  "اللغة الفرنسية",
  "اللغة الإنجليزية",
  "الرياضيات",
  "علوم الطبيعة والحياة",
  "العلوم الفيزيائية",
  "التاريخ والجغرافيا",
  "التربية الإسلامية",
  "الإعلام الآلي",
  "التربية المدنية",
];
const secondarySubjects = [
  "اللغة العربية وآدابها",
  "اللغة الفرنسية",
  "اللغة الإنجليزية",
  "الرياضيات",
  "علوم الطبيعة والحياة",
  "العلوم الفيزيائية",
  "التاريخ والجغرافيا",
  "العلوم الإسلامية",
  "الفلسفة",
  "الإعلام الآلي",
  "الهندسة الكهربائية",
];

export const seedSubjects: SeedSubject[] = [
  ...primarySubjects.map((name, i) => ({
    id: `sub-p-${i}`,
    name,
    code: `P${i + 1}`,
    cycleId: "cycle-primary",
    systemId: "sys-dz",
  })),
  ...middleSubjects.map((name, i) => ({
    id: `sub-m-${i}`,
    name,
    code: `M${i + 1}`,
    cycleId: "cycle-middle",
    systemId: "sys-dz",
  })),
  ...secondarySubjects.map((name, i) => ({
    id: `sub-s-${i}`,
    name,
    code: `S${i + 1}`,
    cycleId: "cycle-secondary",
    systemId: "sys-dz",
  })),
];

/** وحدات تجريبية عامة (غير رسمية) تُعرض كأمثلة على بنية الوحدة */
const demoUnitTitles = [
  "الوحدة الأولى (مثال تجريبي)",
  "الوحدة الثانية (مثال تجريبي)",
  "الوحدة الثالثة (مثال تجريبي)",
];

export const seedUnits: SeedUnit[] = seedSystems[0]!.cycles.flatMap((cycle) =>
  cycle.levels.flatMap((level) =>
    seedSubjects
      .filter((s) => s.cycleId === cycle.id)
      .slice(0, 4)
      .flatMap((subject) =>
        demoUnitTitles.slice(0, 2).map((title, i) => ({
          id: `unit-${level.id}-${subject.id}-${i}`,
          systemId: "sys-dz",
          levelId: level.id,
          subjectId: subject.id,
          title,
          description: "وحدة تجريبية — تُستبدل بالمنهج الرسمي عند الاستيراد",
          isDemo: true,
        })),
      ),
  ),
);

export type CurriculumTree = {
  systems: (SeedSystem & { subjects: SeedSubject[] })[];
};

export function buildCurriculumTree(): CurriculumTree {
  return {
    systems: seedSystems.map((sys) => ({
      ...sys,
      subjects: seedSubjects.filter((s) => s.systemId === sys.id),
    })),
  };
}


