"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  LessonMeta,
  ObjectivesSet,
  Competency,
  LessonPackageInput,
} from "@/schemas/lesson";

/**
 * حالة معالج التوليد (Wizard) — تُحفظ في sessionStorage بأمان
 * (مع تدهور رشيق في البيئات التي تمنع التخزين).
 */

export type WizardMode = "quick" | "detailed";

export interface WizardInput {
  documentContext?: { fileName: string; text: string };
  meta: Partial<LessonMeta>;
  objectivesMode: "auto" | "manual";
  objectives: ObjectivesSet;
  competency: Competency;
  strategyMode: "auto" | "manual";
  strategy?: string;
  resources: NonNullable<LessonPackageInput["resources"]>;
  placement?: LessonPackageInput["placement"];
}

export interface WizardState {
  mode: WizardMode;
  step: number;
  input: WizardInput;
  suggestionApplied: boolean;
  setMode: (mode: WizardMode) => void;
  setStep: (step: number) => void;
  setDocumentContext: (doc: { fileName: string; text: string } | undefined) => void;
  patchInput: (patch: Partial<WizardInput>) => void;
  setMeta: (meta: Partial<LessonMeta>) => void;
  setObjectives: (objectives: ObjectivesSet) => void;
  setCompetency: (competency: Competency) => void;
  applySuggestion: (suggestion: {
    unit: string;
    domain: string;
    durationMin: number;
    learnerCount: number;
    objectives: ObjectivesSet;
    competency: Competency;
    strategy: string;
  }) => void;
  markSuggestionApplied: () => void;
  reset: () => void;
}

const emptyObjectives: ObjectivesSet = { cognitive: [], skill: [], affective: [] };
const emptyCompetency: Competency = {
  target: "",
  finals: [],
  components: [],
  knowledgeResources: [],
  methodologicalResources: [],
};
const defaultResources: NonNullable<LessonPackageInput["resources"]> = {
  lessonPlan: true,
  activeCard: true,
  mindMap: true,
  activities: true,
  formative: true,
  exam: true,
  rubric: true,
  summaryKeyTerms: true,
};
const defaultInput: WizardInput = {
  meta: {
    country: "الجزائر",
    cycle: "",
    level: "",
    subject: "",
    unit: "",
    sequence: "",
    domain: "",
    title: "",
    durationMin: 55,
    learnerCount: 32,
  },
  objectivesMode: "auto",
  objectives: emptyObjectives,
  competency: emptyCompetency,
  strategyMode: "auto",
  resources: defaultResources,
};

function safeStorage(): Storage | undefined {
  try {
    if (typeof window === "undefined") return undefined;
    const probe = "__nibras_probe__";
    window.sessionStorage.setItem(probe, "1");
    window.sessionStorage.removeItem(probe);
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

const dummyStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

export const useWizardStore = create<WizardState>()(
  persist(
    (set) => ({
      mode: "detailed",
      step: 0,
      input: defaultInput,
      suggestionApplied: false,
      setMode: (mode) => set({ mode }),
      setStep: (step) => set({ step }),
      setDocumentContext: (doc) =>
        set((state) => ({ input: { ...state.input, documentContext: doc } })),
      patchInput: (patch) => set((state) => ({ input: { ...state.input, ...patch } })),
      setMeta: (meta) =>
        set((state) => ({ input: { ...state.input, meta: { ...state.input.meta, ...meta } } })),
      setObjectives: (objectives) => set((state) => ({ input: { ...state.input, objectives } })),
      setCompetency: (competency) => set((state) => ({ input: { ...state.input, competency } })),
      applySuggestion: (suggestion) =>
        set((state) => ({
          input: {
            ...state.input,
            meta: {
              ...state.input.meta,
              unit: suggestion.unit,
              domain: suggestion.domain,
              durationMin: suggestion.durationMin,
              learnerCount: suggestion.learnerCount,
            },
            objectives: suggestion.objectives,
            competency: suggestion.competency,
            strategy: suggestion.strategy,
            strategyMode: "manual",
          },
          suggestionApplied: true,
        })),
      markSuggestionApplied: () => set({ suggestionApplied: true }),
      reset: () =>
        set({
          mode: "detailed",
          step: 0,
          input: defaultInput,
          suggestionApplied: false,
        }),
    }),
    {
      name: "nibras-wizard",
      storage: createJSONStorage(() => safeStorage() ?? dummyStorage),
    },
  ),
);
