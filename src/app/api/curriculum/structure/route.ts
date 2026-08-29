import { z } from "zod";
import { handleRoute, ok, parseBody } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { resolveAIProvider } from "@/lib/ai";
import { generateStructured } from "@/services/ai";
import { buildCurriculumExtractPrompt } from "@/prompts/curriculum-extract";
import { curriculumBundleSchema } from "@/lib/curriculum/import";
import { fixLamArtifacts, normalizeArabicText } from "@/lib/curriculum/extract";

/**
 * هيكلة الوحدات من نص خام بالذكاء الاصطناعي (يتطلب مزودًا حقيقيًا).
 * في الوضع التجريبي يعيد المحلل القواعدي مع توضيح.
 */
const bodySchema = z.object({
  text: z.string().min(50, "النص قصير جدًا للتحليل."),
  country: z.string().default("الجزائر"),
  cycle: z.string().optional(),
  level: z.string().optional(),
  subject: z.string().optional(),
});

export const maxDuration = 300;

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = await parseBody(request, bodySchema);

    const provider = resolveAIProvider();
    if (provider.isDemo) {
      return ok(
        {
          requiresAI: true,
          message:
            "الهيكلة الذكية تتطلب مزود ذكاء اصطناعي مفعّلًا (مفتاح في إعدادات الخادم). النتائج المعروضة حاليًا من المحلل القواعدي — راجعها وعدّلها ثم استوردها.",
        },
        { status: 200 },
      );
    }

    const normalized = normalizeArabicText(body.text);
    const prompt = buildCurriculumExtractPrompt({
      text: normalized,
      country: body.country,
      cycle: body.cycle,
      level: body.level,
      subject: body.subject,
    });

    const result = await generateStructured({
      task: "curriculum_extract",
      prompt,
      schema: curriculumBundleSchema,
      input: { text: fixLamArtifacts(normalized), country: body.country },
      userId: user.id,
      temperature: 0.1,
    });

    return ok({ bundle: result.data, model: result.model });
  });
}
