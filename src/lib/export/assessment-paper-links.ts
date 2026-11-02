export type AssessmentPaperExportFormat = "pdf" | "docx" | "tex";

/** Build the authenticated export URL without changing assessment content. */
export function assessmentPaperExportUrl(
  format: AssessmentPaperExportFormat,
  resourceId: string,
  options: { draft: boolean; includeAnswerKey: boolean },
): string {
  const params = new URLSearchParams();
  if (options.draft) params.set("draft", "1");
  if (options.includeAnswerKey) params.set("answerKey", "1");
  const query = params.toString();
  return `/api/export/${format}/assessment/${encodeURIComponent(resourceId)}${query ? `?${query}` : ""}`;
}
