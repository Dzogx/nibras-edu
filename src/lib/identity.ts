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
  /** المناداة في التحية: تلقائي (كشف الاسم) أو تفضيل صريح */
  greetingTitle?: "auto" | "m" | "f";
}

const EMPTY_IDENTITY: ProfessionalIdentityData = {
  fullName: "",
  schoolName: "",
  wilaya: "",
  directorate: "",
  subjects: [],
  phone: "",
};

export function getIdentity(): ProfessionalIdentityData {
  if (typeof window === "undefined") {
    return EMPTY_IDENTITY;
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
      greetingTitle:
        parsed.greetingTitle === "m" || parsed.greetingTitle === "f" ? parsed.greetingTitle : "auto",
    };
  } catch {
    return EMPTY_IDENTITY;
  }
}

/** تفضيل المناداة — يغلب كشف الاسم في تحية «السلام عليكم أستاذ(ة)» */
export function getGreetingTitlePref(): "auto" | "m" | "f" {
  return getIdentity().greetingTitle ?? "auto";
}
