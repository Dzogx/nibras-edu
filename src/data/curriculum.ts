/**
 * بذرة المناهج — نسخة مركزة:
 * أساتذة الاجتماعيات في التعليم المتوسط (الجزائر).
 * المقاطع الثلاثة لكل مادة من المخططات السنوية الرسمية 2022
 * (الأحجام الزمنية وعدد الوضعيات كما في الوثائق الرسمية).
 */
import { SITUATIONS } from "./situations";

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

const MIDDLE_LEVELS: SeedLevel[] = [
  { id: "lv-1am", name: "السنة الأولى متوسط", orderIndex: 6 },
  { id: "lv-2am", name: "السنة الثانية متوسط", orderIndex: 7 },
  { id: "lv-3am", name: "السنة الثالثة متوسط", orderIndex: 8 },
  { id: "lv-4am", name: "السنة الرابعة متوسط", orderIndex: 9 },
];

export const seedSystems: SeedSystem[] = [
  {
    id: "sys-dz",
    name: "النظام التعليمي الجزائري — التعليم المتوسط",
    country: "الجزائر",
    description: "المقاطع من المخططات السنوية الرسمية 2022 (وزارة التربية الوطنية)",
    isDemo: false,
    cycles: [
      {
        id: "cycle-middle",
        name: "التعليم المتوسط",
        levels: MIDDLE_LEVELS,
      },
    ],
  },
];

export const seedSubjects: SeedSubject[] = [
  { id: "sub-hist", name: "التاريخ", code: "HIS", cycleId: "cycle-middle", systemId: "sys-dz" },
  { id: "sub-geo", name: "الجغرافيا", code: "GEO", cycleId: "cycle-middle", systemId: "sys-dz" },
  { id: "sub-civ", name: "التربية المدنية", code: "CIV", cycleId: "cycle-middle", systemId: "sys-dz" },
];

/** المقاطع الرسمية: [المقطع 1، المقطع 2، المقطع 3] لكل مادة مع الأحجام الزمنية بالساعات */
const SEGMENT_HOURS: Record<string, Record<string, [number, number, number]>> = {
  "lv-1am": { "sub-hist": [8, 12, 7], "sub-geo": [10, 10, 7], "sub-civ": [10, 10, 7] },
  "lv-2am": { "sub-hist": [8, 10, 7], "sub-geo": [10, 10, 7], "sub-civ": [10, 9, 8] },
  "lv-3am": { "sub-hist": [8, 12, 7], "sub-geo": [10, 10, 7], "sub-civ": [10, 9, 8] },
  "lv-4am": { "sub-hist": [10, 10, 10], "sub-geo": [10, 10, 7], "sub-civ": [10, 9, 8] },
};

const SEGMENT_NAMES: Record<string, [string, string, string]> = {
  "sub-hist": ["الوثائق التاريخية", "التاريخ الوطني", "التاريخ العام"],
  "sub-geo": ["المجال الجغرافي", "السكان والتنمية", "السكان والبيئة"],
  "sub-civ": ["الحياة الجماعية", "الحياة المدنية", "الحياة الديمقراطية ومؤسسات الجمهورية"],
};

/** وصف الوضعيات لكل مقطع — يُحسب من بنك الوضعيات الرسمي (مصدر واحد للحقيقة) */
function segmentSituationsLabel(levelId: string, subjectId: string, segmentName: string): string {
  const situations = SITUATIONS[levelId]?.[subjectId]?.[segmentName] ?? [];
  const learning = situations.filter((s) => !s.integration).length;
  if (learning === 0) return "وضعيات من المخطط الرسمي";
  const label = learning === 1 ? "وضعية واحدة" : learning === 2 ? "وضعيتان" : `${learning} وضعيات`;
  return `${label} + إدماج كلي`;
}

const ORDINALS = ["الأول", "الثاني", "الثالث"];

export const seedUnits: SeedUnit[] = MIDDLE_LEVELS.flatMap((level) =>
  seedSubjects.flatMap((subject) => {
    const names = SEGMENT_NAMES[subject.id]!;
    const hours = SEGMENT_HOURS[level.id]![subject.id]!;
    return names.map((name, i) => ({
      id: `unit-${level.id}-${subject.id}-${i + 1}`,
      systemId: "sys-dz",
      levelId: level.id,
      subjectId: subject.id,
      title: `المقطع ${ORDINALS[i]}: ${name} (${hours[i]} سا)`,
      description: segmentSituationsLabel(level.id, subject.id, name),
      isDemo: false,
      domain: segmentSituationsLabel(level.id, subject.id, name),
    }));
  }),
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

/** مواد الاجتماعيات الثلاث — هوية المنتج المركزة */
export const FOCUSED_SUBJECTS = seedSubjects.map((s) => s.name);
export const FOCUSED_CYCLE = "التعليم المتوسط";
export const FOCUSED_COUNTRY = "الجزائر";
