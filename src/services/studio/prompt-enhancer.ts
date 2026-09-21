import { z } from "zod";
import { generateStructured } from "@/services/ai";
import { isDemoMode } from "@/lib/ai";

/* ============================================================
 * محسّن برومبتات الاستوديو — عبر طبقة خدمة AI المعتمدة
 * (المسارات لا تستدعي المزود مباشرة — قاعدة الحرس المعماري)
 * ============================================================ */

const resultSchema = z.object({
  prompt: z.string().min(20).max(900),
});

const inputSchema = z.object({
  idea: z.string().min(3).max(400),
  subject: z.string().max(60).default(""),
});

/** تحسين حتمي (الوضع التجريبي/الفشل) — قالب سينمائي غني من الفكرة */
export function deterministicEnhance(idea: string, subject: string): string {
  const topic = idea.replace(/\s+/g, " ").trim().slice(0, 140);
  const style = /جغراف/.test(subject)
    ? "sweeping aerial geography documentary shot"
    : /مدني/.test(subject)
      ? "warm everyday-life documentary scene"
      : "cinematic historical documentary scene";
  return `A ${style} depicting ${topic}: authentic Algerian and North African settings and details, golden-hour natural lighting, slow deliberate camera movement (gentle dolly or aerial glide), rich atmosphere with dust particles in the light, photorealistic 4K detail, shallow depth of field, educational yet emotionally engaging mood. No text, no captions, no watermarks.`;
}

export async function enhanceStudioPrompt(
  userId: string,
  input: unknown,
): Promise<{ prompt: string; isDemo: boolean }> {
  const parsed = inputSchema.parse(input);

  /* المحرك التجريبي لا يفهم هذه المهمة — تحسين حتمي أمين */
  if (isDemoMode()) {
    return { prompt: deterministicEnhance(parsed.idea, parsed.subject), isDemo: true };
  }

  const system = `You are a cinematography prompt engineer for educational videos by Algerian middle-school Social Studies teachers (History, Geography, Civic Education).
Write ONE English video-generation prompt (for tools like Kling, Veo, Hailuo) for the teacher's scene idea.
Rules:
- Cinematic, vivid, specific visual language (lighting, camera movement, mood, setting).
- Culturally authentic to Algeria/North Africa when relevant.
- ALWAYS end with: "No text, no captions, no watermarks." (Arabic text renders badly in AI video).
- One paragraph, 40-90 words. Output JSON only.`;
  const user = `Scene idea (Arabic): ${parsed.idea}\nSubject: ${parsed.subject || "Social Studies"}`;

  try {
    const result = await generateStructured({
      task: "suggest",
      prompt: { system, user, version: "studio-enhance-v1" },
      schema: resultSchema,
      input: parsed,
      userId,
      temperature: 0.7,
      maxOutputTokens: 600,
    });
    let prompt = result.data.prompt.replace(/["“”]/g, "").trim();
    if (!/\bno text\b/i.test(prompt)) {
      prompt = `${prompt} No text, no captions, no watermarks.`;
    }
    return { prompt, isDemo: result.isDemo };
  } catch {
    /* فشل المزود — التحسين الحتمي بدل رسالة خطأ */
    return { prompt: deterministicEnhance(parsed.idea, parsed.subject), isDemo: true };
  }
}
