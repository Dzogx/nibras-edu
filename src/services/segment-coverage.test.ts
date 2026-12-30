import { describe, expect, it } from "vitest";
import { goldenExam } from "./p0-golden-exam.fixture";
import { segmentCoverageIssues, type FedSituation } from "./segment-coverage";

/* ============================================================
 * P1-3 (تدقيق 28 نوفمبر 2026، المجسّان F5 وS3): طلب مقطعين وورقة بمحتوى مقطع واحد
 * كانت تُعتمد «validated/100». القاعدة: لكل مقطع مطلوب سؤال واحد على الأقل مرتبط
 * بإحدى وضعياته المغذّاة؛ وإلا قضية تستلزم المراجعة. الجغرافيا قد تقتصر على المقطع 1
 * (السيناريو المرجعي) فالتغطية على مستوى الورقة لا على مستوى كل مادة.
 * ============================================================ */

const FED: FedSituation[] = [
  { title: "الوثيقة التاريخية: أنواعها", segmentOrder: 1, subject: "التاريخ" },
  { title: "مؤتمر الصومام (1956)", segmentOrder: 1, subject: "التاريخ" },
  { title: "الاحتلال الفرنسي للجزائر ومراحله", segmentOrder: 2, subject: "التاريخ" },
  { title: "المقاومة الشعبية المنظمة", segmentOrder: 2, subject: "التاريخ" },
  { title: "الموقع الفلكي للجزائر", segmentOrder: 1, subject: "الجغرافيا" },
];

const seg1Questions = () => (goldenExam() as { questions: unknown[] }).questions;

describe("segmentCoverageIssues", () => {
  it("F5/S3: مقطعان مطلوبان وأسئلة المقطع 1 وحده → قضية باسم المقطع الناقص", () => {
    const issues = segmentCoverageIssues({ requested: [1, 2], fed: FED, questions: seg1Questions() });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain("المقطع 2");
    expect(issues[0]).toContain("[SEGMENT_NOT_COVERED]");
  });

  it("مقطع واحد مطلوب وأسئلته حاضرة → لا قضية (لا إنذار زائف على الحالة الذهبية)", () => {
    expect(segmentCoverageIssues({ requested: [1], fed: FED, questions: seg1Questions() })).toEqual([]);
  });

  it("سؤال يذكر وضعية المقطع 2 (في النص أو التعليمة أو السند) → يُعدّ تغطية", () => {
    const qs = [
      ...seg1Questions(),
      { text: "مراحل الاحتلال الفرنسي للجزائر", instruction: "اذكر مراحله.", subject: "التاريخ" },
    ];
    expect(segmentCoverageIssues({ requested: [1, 2], fed: FED, questions: qs })).toEqual([]);
    const viaSource = [
      ...seg1Questions(),
      { text: "اعتمادًا على السندين", sources: [{ label: "السند 1", text: "كانت المقاومة الشعبية المنظمة بقيادة الأمير عبد القادر..." }] },
    ];
    expect(segmentCoverageIssues({ requested: [1, 2], fed: FED, questions: viaSource })).toEqual([]);
  });

  it("مقطع مطلوب لا وضعيات مغذّاة له أصلًا → قضية مميّزة (لا يمكن أن تغطّيه الورقة)", () => {
    const issues = segmentCoverageIssues({ requested: [1, 3], fed: FED, questions: seg1Questions() });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain("المقطع 3");
    expect(issues[0]).toContain("لم تُغذَّ");
  });

  it("بلا مقاطع مطلوبة أو بلا وضعيات مغذّاة → لا شيء (لا نُعلِّم ما لا نعرفه)", () => {
    expect(segmentCoverageIssues({ requested: [], fed: FED, questions: seg1Questions() })).toEqual([]);
    expect(segmentCoverageIssues({ requested: [1, 2], fed: [], questions: seg1Questions() })).toEqual([]);
  });

  it("يتحمّل بنى مشوّهة دون رمي", () => {
    expect(() =>
      segmentCoverageIssues({ requested: [1, 2], fed: FED, questions: [null, 3, { text: 5 }, { sources: "x" }] as never }),
    ).not.toThrow();
    expect(() => segmentCoverageIssues({ requested: [1, 2], fed: FED, questions: "x" as never })).not.toThrow();
  });
});

/* ============================================================
 * مجسّ S3 على العناوين الرسمية الفعلية للسنة الرابعة (التاريخ والجغرافيا، المقطعان 1 و2).
 * درسٌ من المجسّ المحلي: الورقة الذهبية ليست «مقطعًا أول فقط» — سؤال الإدماج التاريخي فيها
 * مبنيّ على وضعية «إدماج كلي: تنوع وتجدد المقاومة الوطنية» وهي من المقطع الثاني، فاعتبارها
 * مغطّية للمقطع الثاني صحيح لا ثغرة. الثغرة الحقيقية ورقةٌ لا تلمس شيئًا من المقطع الثاني.
 * ============================================================ */
const OFFICIAL_4AM: FedSituation[] = [
  { title: "الوثيقة التاريخية", segmentOrder: 1, subject: "التاريخ" },
  { title: "دراسة رسالة بولينياك", segmentOrder: 1, subject: "التاريخ" },
  { title: "دراسة مقتطف من بيان أول نوفمبر 1954", segmentOrder: 1, subject: "التاريخ" },
  { title: "إدماج كلي: تحليل رسالة الأمير خالد", segmentOrder: 1, subject: "التاريخ" },
  { title: "موقع الجزائر وأهميته", segmentOrder: 1, subject: "الجغرافيا" },
  { title: "التنوع والتباين الإقليمي في الجزائر", segmentOrder: 1, subject: "الجغرافيا" },
  { title: "إدماج كلي: مقارنة بين القسمين الشمالي والجنوبي", segmentOrder: 1, subject: "الجغرافيا" },
  { title: "الاحتلال الفرنسي ومقاومته", segmentOrder: 2, subject: "التاريخ" },
  { title: "الثورة التحريرية", segmentOrder: 2, subject: "التاريخ" },
  { title: "مراحل الثورة التحريرية", segmentOrder: 2, subject: "التاريخ" },
  { title: "إدماج كلي: تنوع وتجدد المقاومة الوطنية", segmentOrder: 2, subject: "التاريخ" },
  { title: "الواقع الديمغرافي في الجزائر", segmentOrder: 2, subject: "الجغرافيا" },
  { title: "التنمية الاقتصادية بالجزائر", segmentOrder: 2, subject: "الجغرافيا" },
  { title: "مشاكل التنمية الاقتصادية وحلولها", segmentOrder: 2, subject: "الجغرافيا" },
];

/** ورقة مقطع أول فعلًا: نبدّل إدماج المقاومة الوطنية (مقطع 2) بإدماج رسالة الأمير خالد (مقطع 1) */
function trueSegment1Paper(): Record<string, unknown>[] {
  const qs = (goldenExam() as { questions: Record<string, unknown>[] }).questions.map((q) => ({ ...q }));
  return qs.map((q) => {
    const blob = JSON.stringify(q);
    if (!/المقاومة الوطنية|مقاومة|الثورة التحريرية|الصومام/.test(blob)) return q;
    return {
      ...q,
      text: "اعتمادًا على السياق والسندين ومكتسباتك القبلية، أجب عن التعليمة.",
      context: "يُعدّ تلاميذ القسم ملفًا لمعرض المدرسة حول رسالة الأمير خالد إلى الرئيس ويلسون.",
      instruction: "اعتمادًا على السندين ومكتسباتك القبلية، حرّر فقرة من 6 إلى 8 أسطر تبيّن فيها مطالب الأمير خالد.",
      sources: [],
    };
  });
}

describe("S3 على العناوين الرسمية الفعلية", () => {
  it("ورقة مقطع أول فعلًا مع مقطعين مطلوبين → قضية المقطع 2 تذكر وضعياته الرسمية", () => {
    const issues = segmentCoverageIssues({ requested: [1, 2], fed: OFFICIAL_4AM, questions: trueSegment1Paper() });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain("المقطع 2");
    expect(issues[0]).toContain("الاحتلال الفرنسي ومقاومته");
    expect(issues[0]).toContain("[SEGMENT_NOT_COVERED]");
  });

  it("الورقة نفسها بمقطع واحد مطلوب → نظيفة (لا إنذار زائف)", () => {
    expect(segmentCoverageIssues({ requested: [1], fed: OFFICIAL_4AM, questions: trueSegment1Paper() })).toEqual([]);
  });

  it("الورقة الذهبية بمقطعين → نظيفة لأن إدماجها التاريخي من وضعية المقطع الثاني", () => {
    expect(segmentCoverageIssues({ requested: [1, 2], fed: OFFICIAL_4AM, questions: seg1Questions() })).toEqual([]);
  });

  it("الجغرافيا من المقطع الأول وحده مع تاريخ من المقطعين لا تُنذِر (السيناريو المرجعي 13+7)", () => {
    const history = trueSegment1Paper().filter((q) => q.subject !== "الجغرافيا");
    const withSeg2History = [
      ...history,
      { subject: "التاريخ", text: "مراحل الثورة التحريرية", instruction: "رتّب مراحل الثورة التحريرية زمنيًا." },
    ];
    expect(segmentCoverageIssues({ requested: [1, 2], fed: OFFICIAL_4AM, questions: withSeg2History })).toEqual([]);
  });
});
