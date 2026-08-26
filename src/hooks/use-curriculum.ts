"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { CurriculumSnapshot } from "@/lib/data/types";

export function useCurriculum() {
  return useQuery({
    queryKey: ["curriculum"],
    queryFn: () => api<{ curriculum: CurriculumSnapshot }>("/api/curriculum"),
    staleTime: 5 * 60 * 1000,
  });
}

export interface CurriculumOption {
  systemId: string;
  cycleId: string;
  levelId: string;
  levelName: string;
  subjectId: string;
  subjectName: string;
}

export interface UnitInfo {
  id: string;
  title: string;
  isDemo: boolean;
}

/** الوحدات المتاحة لمستوى + مادة */
export function unitsFor(curriculum: CurriculumSnapshot | undefined, levelName: string, subjectName: string): UnitInfo[] {
  if (!curriculum) return [];
  return curriculum.units
    .filter((unit) => {
      const level = curriculum.systems
        .flatMap((s) => s.cycles.flatMap((c) => c.levels))
        .find((l) => l.id === unit.levelId);
      const subject = curriculum.systems.flatMap((s) => s.subjects).find((s) => s.id === unit.subjectId);
      return level?.name === levelName && subject?.name === subjectName;
    })
    .map((u) => ({ id: u.id, title: u.title, isDemo: u.isDemo }));
}
