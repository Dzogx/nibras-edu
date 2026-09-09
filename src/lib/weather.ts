/** أوصاف عربية لأكواد الطقس WMO (المستعملة في Open-Meteo) */
export function wmoDescription(code: number): string {
  if (code === 0) return "صافٍ";
  if (code === 1) return "صافٍ غالبًا";
  if (code === 2) return "غائم جزئيًا";
  if (code === 3) return "ملبد بالغيوم";
  if (code === 45 || code === 48) return "ضباب";
  if (code >= 51 && code <= 55) return "رذاذ";
  if (code === 61 || code === 80) return "أمطار خفيفة";
  if (code === 63 || code === 81) return "أمطار متوسطة";
  if (code === 65 || code === 82) return "أمطار غزيرة";
  if (code >= 66 && code <= 67) return "أمطار متجمدة";
  if (code >= 71 && code <= 77) return "ثلوج";
  if (code >= 85 && code <= 86) return "وابل ثلجي";
  if (code === 95 || code === 96 || code === 99) return "عاصفة رعدية";
  return "متقلب";
}
