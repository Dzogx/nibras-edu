import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";
import { DOCUMENT_SPECS, documentTypes, type DocumentType } from "./pedagogical-spec";

/* ============================================================
 * الحرس المعماري (Architectural Guard) — P0.5
 *
 * يمنع — بفحص ثابت لكل ملفات المصدر — أي مولد وثائق من مناداة
 * الذكاء الاصطناعي خارج عقد التوليد الموحد:
 *   TeacherContext + PedagogicalSpec + Schema + Validation
 *
 * لا يكتفي بوجود imports — يفحص الاستدعاءات الفعلية.
 * ============================================================ */

const SRC_ROOT = join(process.cwd(), "src");

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      out.push(...listTsFiles(full));
    } else if (/\.tsx?$/.test(name) && !/\.test\.ts$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

/** الملفات المسموح لها بمناداة generateStructured مباشرة — مع السبب */
const ALLOWED_DIRECT_CALLERS: Record<string, string> = {
  "src/services/ai.ts": "نقطة العبور الوحيدة للمزود (التعريف نفسه + التسجيل والحصص)",
  "src/services/generator-pipeline.ts": "العقد الموحد — كل مولد وثائق يمر من هنا",
  "src/services/generation.ts": "مولدات المدخلات المساعدة فقط (أهداف/استراتيجية/اقتراح) — لا تنتج وثائق",
  "src/app/api/curriculum/structure/route.ts": "استيراد بنية المناهج — أداة إدخال لا مولد وثائق بيداغوجية",
  "src/services/studio/prompt-enhancer.ts": "محسّن برومبتات الفيديو — مدخل سينمائي لا وثيقة بيداغوجية",
};

/** مخططات الوثائق البيداغوجية — لا يجوز تمريرها للمزود خارج العقد */
const DOCUMENT_SCHEMAS = [
  "lessonPlanContentSchema",
  "activeCardContentSchema",
  "mindMapContentSchema",
  "activitiesContentSchema",
  "assessmentContentSchema",
  "rubricContentSchema",
  "correctionResultSchema",
  "challengeSchema",
];

/** المخططات المساعدة المسموح بها في generation.ts (مدخلات لا وثائق) */
const HELPER_SCHEMAS = ["strategyChoiceSchema", "objectivesSetSchema", "quickSuggestionSchema", "creativeSituationSchema"];

function extractCallBlocks(source: string): string[] {
  /* كل كتلة generateStructured({ ... }) حتى قوسها الغالب تقريبيًا */
  const blocks: string[] = [];
  const marker = "generateStructured(";
  let idx = source.indexOf(marker);
  while (idx >= 0) {
    /* نبدأ بعمق 1 = قوس الاستدعاء نفسه الذي بعد اسم الدالة */
    let depth = 1;
    let end = idx + marker.length;
    for (; end < source.length; end++) {
      if (source[end] === "(") depth++;
      else if (source[end] === ")") {
        depth--;
        if (depth === 0) break;
      }
    }
    blocks.push(source.slice(idx, end + 1));
    idx = source.indexOf(marker, end);
  }
  return blocks;
}

describe("الحرس المعماري — لا مولد وثائق خارج العقد", () => {
  const allFiles = listTsFiles(SRC_ROOT);
  const relPaths = allFiles.map((f) => relative(process.cwd(), f).replace(/\\/g, "/"));

  it("يفحص مصدر المشروع فعليًا (الملفات موجودة)", () => {
    expect(relPaths.length).toBeGreaterThan(50);
  });

  it("لا ملف يمنادي generateStructured مباشرة إلا المسموحون الموثقون", () => {
    const violators: string[] = [];
    for (const file of allFiles) {
      const rel = relative(process.cwd(), file).replace(/\\/g, "/");
      const source = readFileSync(file, "utf8");
      if (source.includes("generateStructured(") && !(rel in ALLOWED_DIRECT_CALLERS)) {
        violators.push(rel);
      }
    }
    expect(violators).toEqual([]);
  });

  it("لا مخطط وثيقة يمر للمزود خارج العقد (حتى في الملفات المسموحة)", () => {
    const violations: string[] = [];
    for (const file of allFiles) {
      const rel = relative(process.cwd(), file).replace(/\\/g, "/");
      const source = readFileSync(file, "utf8");
      for (const block of extractCallBlocks(source)) {
        const schemaMatch = block.match(/schema:\s*([A-Za-z_][\w.]*)/);
        if (!schemaMatch) continue;
        const schemaName = schemaMatch[1]!.split(".")[0]!;
        if (DOCUMENT_SCHEMAS.includes(schemaName)) {
          violations.push(`${rel} → ${schemaName}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("generateStructured في generation.ts للمخططات المساعدة فقط (لا وثائق)", () => {
    const source = readFileSync(join(SRC_ROOT, "services", "generation.ts"), "utf8");
    const blocks = extractCallBlocks(source);
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      const schemaMatch = block.match(/schema:\s*([A-Za-z_][\w.]*)/);
      expect(schemaMatch).toBeTruthy();
      const schemaName = schemaMatch![1]!.split(".")[0]!;
      expect(HELPER_SCHEMAS).toContain(schemaName);
    }
  });

  it("لا استدعاء مباشر لـ provider.complete خارج طبقة المزود وخدمة AI", () => {
    const violators: string[] = [];
    for (const file of allFiles) {
      const rel = relative(process.cwd(), file).replace(/\\/g, "/");
      if (rel.startsWith("src/lib/ai/") || rel === "src/services/ai.ts") continue;
      const source = readFileSync(file, "utf8");
      if (/provider\.complete\(/.test(source)) violators.push(rel);
    }
    /* ai/status فحص صحة بالمحتوى الثابت — ليس مولد وثائق */
    expect(violators.filter((v) => v !== "src/app/api/ai/status/route.ts")).toEqual([]);
  });

  it("كل استدعاء لـ runDocumentGenerator يستعمل نوع وثيقة من DOCUMENT_SPECS", () => {
    const badTypes: string[] = [];
    const callers: string[] = [];
    for (const file of allFiles) {
      const rel = relative(process.cwd(), file).replace(/\\/g, "/");
      const source = readFileSync(file, "utf8");
      if (!source.includes("runDocumentGenerator(")) continue;
      if (rel !== "src/services/generator-pipeline.ts") callers.push(rel);
      const matches = source.matchAll(/documentType:\s*"([a-z_]+)"/g);
      for (const m of matches) {
        if (!documentTypes.includes(m[1] as DocumentType)) badTypes.push(`${rel} → ${m[1]}`);
      }
    }
    expect(badTypes).toEqual([]);
    /* المولدات الفعلية كلها موصولة بالعقد */
    expect(callers).toEqual(
      expect.arrayContaining([
        "src/services/generation.ts",
        "src/app/api/generate/semester-exam/route.ts",
        "src/app/api/correct/route.ts",
        "src/app/api/generate/remediation/route.ts",
        "src/app/api/generate/challenge/route.ts",
        "src/app/api/correct/situation/route.ts",
        "src/app/api/resources/[type]/[id]/differentiate/route.ts",
      ]),
    );
  });

  it("كل مسارات التوليد في API لا تستورد generateStructured بنفسها", () => {
    const violators: string[] = [];
    for (const file of allFiles) {
      const rel = relative(process.cwd(), file).replace(/\\/g, "/");
      if (!rel.startsWith("src/app/api/")) continue;
      const source = readFileSync(file, "utf8");
      if (/import\s*\{[^}]*generateStructured/.test(source)) violators.push(rel);
    }
    expect(violators).toEqual(["src/app/api/curriculum/structure/route.ts"]);
  });

  it("كل أنواع الوثائق لها مواصفة كاملة (قيود + حقول + قواعد تحقق)", () => {
    for (const type of documentTypes) {
      const spec = DOCUMENT_SPECS[type]!;
      expect(spec.constraints.length).toBeGreaterThan(0);
      expect(spec.requiredFields.length).toBeGreaterThan(0);
      expect(spec.validationRules.length).toBeGreaterThan(0);
      expect(spec.label.length).toBeGreaterThan(2);
    }
  });

  it("المولدات السبعة الأساسية موصولة بالعقد — أسماء الملفات شاهدة", () => {
    /* هذا الاختبار الثابت يُكمل اختبارات التوصيل الديناميكية:
       إن أزال أحدٌ العقد من مولد، فشل هنا فورًا */
    const wired: Record<string, string> = {
      "src/app/api/generate/semester-exam/route.ts": "semester_exam",
      "src/app/api/correct/route.ts": "correction",
      "src/app/api/generate/remediation/route.ts": "remediation",
      "src/services/generation.ts": "active_card/mind_map/activities/rubric/assessment",
    };
    for (const [file, types] of Object.entries(wired)) {
      const source = readFileSync(join(process.cwd(), file), "utf8");
      expect(source).toContain("runDocumentGenerator");
      expect(source.length).toBeGreaterThan(0);
      void types;
    }
  });
});
