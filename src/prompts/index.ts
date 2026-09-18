/**
 * سجل القوالب — نقطة الدخول الوحيدة للمطالبات.
 * كل قالب يحمل إصدارًا يُسجَّل في ai_generations.
 */
export { PEDAGOGUE_SYSTEM, lessonContextText } from "./base";
export { buildObjectivesPrompt, buildStrategyPrompt, buildSuggestPrompt } from "./objectives";
export { buildLessonPlanPrompt } from "./lesson-plan";
export {
  buildActiveCardPrompt,
  buildMindMapPrompt,
  buildActivitiesPrompt,
  buildAssessmentPrompt,
  buildRubricPrompt,
  buildLearningSituationPrompt,
} from "./resources";
