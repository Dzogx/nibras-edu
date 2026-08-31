import { z } from "zod";
import { generationMetaSchema, approvalSchema } from "./common";

/** عقدة خريطة الذهن بعد التحويل (لأغراض العرض والحفظ) */
export const mapNodeSchema = z.object({
  id: z.string(),
  label: z.string(),
  depth: z.number().int().min(0).max(3),
  x: z.number(),
  y: z.number(),
  parentId: z.string().nullable().default(null),
});
export type MapNode = z.infer<typeof mapNodeSchema>;

export const mapEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
});
export type MapEdge = z.infer<typeof mapEdgeSchema>;

/**
 * الخريطة الذهنية — الذكاء الاصطناعي يعيد هذه البنية الشجرية فقط (لا HTML),
 * ثم تُحوَّل إلى Nodes/Edges على الواجهة.
 */
export const mindMapContentSchema = z.object({
  title: z.string().default(""),
  root: z.string().min(1, "الجذر مطلوب"),
  branches: z
    .array(
      z.object({
        title: z.string().min(1),
        children: z.array(z.string()).default([]),
      }),
    )
    .min(1, "الخريطة تحتاج فرعًا واحدًا على الأقل"),
  /** مواضع العقد كما حفظها المحرر (اختياري — يعاد التخطيط تلقائيًا عند غيابه) */
  layout: z.array(mapNodeSchema).optional(),
  approval: approvalSchema.optional(),
  meta_info: generationMetaSchema,
});
export type MindMapContent = z.infer<typeof mindMapContentSchema>;
