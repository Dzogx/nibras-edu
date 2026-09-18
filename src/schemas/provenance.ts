import { z } from "zod";

/* ============================================================
 * مخطط المصدر (Provenance) — طبقة مخططات نقية
 * تُعرَّف هنا لتستوردها المخططات العميلية (مثل chain.ts) دون
 * سحب خدمات الخادم (supabase) إلى حزمة المتصفح.
 * ============================================================ */

export const matchingStatusSchema = z.enum([
  "confirmed",
  "probable_needs_review",
  "unmatched",
]);
export type MatchingStatus = z.infer<typeof matchingStatusSchema>;

export const provenanceSchema = z.object({
  sourceTitle: z.string().default(""),
  sourceFile: z.string().default(""),
  sourceLocation: z.string().default(""),
  matchingStatus: matchingStatusSchema.default("unmatched"),
  confidence: z.number().min(0).max(1).default(0),
  generatedAt: z.string().optional(),
  generator: z.string().optional(),
  model: z.string().optional(),
});
export type Provenance = z.infer<typeof provenanceSchema>;
