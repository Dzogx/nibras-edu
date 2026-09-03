import { NextResponse } from "next/server";
import { z } from "zod";
import { handleRoute, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { mindMapContentSchema } from "@/schemas/mind-map";
import { assessmentContentSchema } from "@/schemas/assessment";
import {
  buildStudentPageHtml,
  salvageQuestions,
  studentPageFileName,
  type StudentMindMapLike,
  type StudentPlanLike,
} from "@/lib/export/student-page";

/**
 * صفحة التلميذ الرقمية — ملف HTML واحد مستقل (يعمل بلا إنترنت):
 * GET  /api/lessons/[id]/student-page            → معاينة في المتصفح
 * GET  /api/lessons/[id]/student-page?download=1 → تنزيل الملف لإرساله (واتساب…)
 */
export const dynamic = "force-dynamic";

/* تحليل متسامح بمستويين: الصارم أولًا، ثم إنقاذ الحقول التي تحتاجها الصفحة —
   حتى لا يُسقط حقل ناقص (كدرجة التقييم) المذكرة كلها */
const lenientPlanSchema = z.object({
  dailyMemo: z
    .object({
      entrySituation: z.string().catch(""),
      integrationSituation: z.string().catch(""),
    })
    .nullish(),
  objectives: z
    .object({
      cognitive: z.array(z.object({ text: z.string().catch("") })).catch([]),
      skill: z.array(z.object({ text: z.string().catch("") })).catch([]),
      affective: z.array(z.object({ text: z.string().catch("") })).catch([]),
    })
    .nullish(),
  keyTerms: z
    .array(z.object({ term: z.string().catch(""), definition: z.string().catch("") }))
    .catch([]),
  summary: z.string().catch(""),
});

const lenientMindMapSchema = z.object({
  root: z.string().catch(""),
  branches: z
    .array(
      z.object({
        title: z.string().catch(""),
        children: z.array(z.string()).catch([]),
      }),
    )
    .catch([]),
});

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await params;

    const repo = await getRepository();
    const lesson = await repo.getLesson(user.id, id);
    if (!lesson) return fail("الدرس غير موجود.", "NOT_FOUND", 404);

    const resources = await repo.listResources(user.id, { lessonId: id });

    /* المذكرة: صارمة ثم متسامحة */
    const planResource = resources.find((r) => r.type === "lesson_plan");
    const planStrict = planResource
      ? lessonPlanContentSchema.safeParse(planResource.content)
      : null;
    const plan: StudentPlanLike | null = planStrict?.success
      ? planStrict.data
      : planResource
        ? lenientPlanSchema.parse(planResource.content ?? {})
        : null;

    /* الخريطة الذهنية */
    const mmResource = resources.find((r) => r.type === "mind_map");
    const mmStrict = mmResource ? mindMapContentSchema.safeParse(mmResource.content) : null;
    const mindMap: StudentMindMapLike | null = mmStrict?.success
      ? mmStrict.data
      : mmResource
        ? lenientMindMapSchema.parse(mmResource.content ?? {})
        : null;

    /* التقويم: نفضّل التكويني الأساسي (بلا نسخ فروق فردية) */
    const assessments = resources.filter((r) => r.type === "assessment");
    const pick =
      assessments.find((r) => r.kind === "formative" && !hasVariant(r.content)) ??
      assessments.find((r) => r.kind === "formative") ??
      assessments.find((r) => !hasVariant(r.content)) ??
      assessments[0];
    let assessment: { questions: ReturnType<typeof salvageQuestions> } | null = null;
    if (pick) {
      const strict = assessmentContentSchema.safeParse(pick.content);
      assessment = strict.success
        ? { questions: strict.data.questions }
        : { questions: salvageQuestions(pick.content) };
    }

    const html = buildStudentPageHtml({ meta: lesson.meta, plan, mindMap, assessment });

    const download = new URL(request.url).searchParams.get("download") === "1";
    const headers: Record<string, string> = {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
    };
    if (download) {
      const name = studentPageFileName(lesson.meta?.sequence || lesson.title);
      headers["Content-Disposition"] = `attachment; filename="student-page.html"; filename*=UTF-8''${encodeURIComponent(name)}`;
    }

    return new NextResponse(html, { headers });
  });
}

function hasVariant(content: unknown): boolean {
  return Boolean((content as { differentiation?: { variant?: string } })?.differentiation?.variant);
}
