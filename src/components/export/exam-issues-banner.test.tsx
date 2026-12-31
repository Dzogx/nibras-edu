import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ExamIssuesBanner } from "./exam-issues-banner";

/* W6: شريط قضايا المحرر يعرض كل القضايا المتاحة من deriveDocumentStatus
   (حتى ثلاث) مع عدّاد صريح للبقية — لا الأولى فقط بصمت. */

const I1 = "قضية مميزة أولى";
const I2 = "قضية مميزة ثانية";
const I3 = "قضية مميزة ثالثة";

function occurrences(html: string, marker: string): number {
  return html.split(marker).length - 1;
}

function render(issues: string[], moreIssues = 0): string {
  return renderToStaticMarkup(<ExamIssuesBanner issues={issues} moreIssues={moreIssues} />);
}

describe("ExamIssuesBanner — عرض قضايا التحقق في محرر الاختبار", () => {
  it("صفر قضايا: النص الاحتياطي العام دون عدّاد", () => {
    const html = render([]);
    expect(html).toContain("هذه مسودة تحتاج مراجعتك.");
    expect(html).toContain("راجع محتوى الأسئلة والسندات.");
    expect(html).not.toContain("إشكالات أخرى");
  });

  it("قضية واحدة: تظهر مرة واحدة كما هي", () => {
    const html = render([I1]);
    expect(occurrences(html, I1)).toBe(1);
    expect(html).not.toContain("راجع محتوى الأسئلة والسندات.");
    expect(html).not.toContain("إشكالات أخرى");
  });

  it("قضيتان: تظهران كلتاهما مرة واحدة وبترتيبهما", () => {
    const html = render([I1, I2]);
    expect(occurrences(html, I1)).toBe(1);
    expect(occurrences(html, I2)).toBe(1);
    expect(html.indexOf(I1)).toBeLessThan(html.indexOf(I2));
  });

  it("ثلاث قضايا: تظهر كلها مرة واحدة", () => {
    const html = render([I1, I2, I3]);
    expect(occurrences(html, I1)).toBe(1);
    expect(occurrences(html, I2)).toBe(1);
    expect(occurrences(html, I3)).toBe(1);
    expect(html).not.toContain("إشكالات أخرى");
  });

  it("خمس قضايا (ثلاث مرئية + عدّاد 2): الأولى الثلاث كما هي و+2 صريحًا دون تكرار", () => {
    const html = render([I1, I2, I3], 2);
    expect(occurrences(html, I1)).toBe(1);
    expect(occurrences(html, I2)).toBe(1);
    expect(occurrences(html, I3)).toBe(1);
    expect(html).toContain("+ 2 إشكالات أخرى");
  });
});
