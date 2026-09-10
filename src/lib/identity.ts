/**
 * قراءة الهوية المهنية المحفوظة — تُستعمل في كل مولدات الوثائق
 */
export interface ProfessionalIdentityData {
  fullName: string;
  schoolName: string;
  wilaya: string;
  directorate: string;
  subjects: string[];
  phone: string;
}

export function getIdentity(): ProfessionalIdentityData {
  if (typeof window === "undefined") {
    return { fullName: "", schoolName: "", wilaya: "", directorate: "", subjects: [], phone: "" };
  }
  try {
    const raw = localStorage.getItem("nibras_identity");
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      fullName: parsed.fullName ?? "",
      schoolName: parsed.schoolName ?? "",
      wilaya: parsed.wilaya ?? "",
      directorate: parsed.directorate ?? "",
      subjects: parsed.subjects ?? [],
      phone: parsed.phone ?? "",
    };
  } catch {
    return { fullName: "", schoolName: "", wilaya: "", directorate: "", subjects: [], phone: "" };
  }
}
