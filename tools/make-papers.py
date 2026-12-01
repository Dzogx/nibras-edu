"""
توليد أوراق Word من تصدير JSON للمسار الفعلي — بلا كتابة يدوية.

الاستعمال:
    python3 tools/make-papers.py <ملف-التصدير.json> <بادئة-الملفات> <سطر اختيار…>
حيث سطر الاختيار: "المستوى|المادة|الفصل|اسم-الملف"

كل ورقة تُطبع مرتين: نسخة التلميذ ثم نسخة الأستاذ (مفتاح إجابة + سلم تنقيط
رقمي + شبكة تصحيح رباعية + سطر إسناد لكل سؤال + مصدر الورقة في الترويسة).
"""
import json
import sys

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor


def set_rtl(par):
    pPr = par._p.get_or_add_pPr()
    pPr.append(OxmlElement("w:bidi"))


def styles(doc):
    st = doc.styles["Normal"]
    st.font.name = "Arial"
    st.font.size = Pt(11)
    st.element.rPr.rFonts.set(qn("w:cs"), "Arial")
    st.paragraph_format.space_after = Pt(4)
    st.paragraph_format.line_spacing = 1.15


def head(doc, text, size=16, bold=True, center=True, color=None):
    p = doc.add_paragraph()
    set_rtl(p)
    if center:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(text)
    r.bold = bold
    r.font.size = Pt(size)
    r.font.name = "Arial"
    r._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    if color:
        r.font.color.rgb = color
    return p


def para(doc, text, bold=False, size=11, color=None, indent=0):
    p = doc.add_paragraph()
    set_rtl(p)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.right_indent = Cm(indent)
    r = p.add_run(text)
    r.bold = bold
    r.font.size = Pt(size)
    r.font.name = "Arial"
    r._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    if color:
        r.font.color.rgb = color
    return p


def hrule(doc):
    p = doc.add_paragraph()
    set_rtl(p)
    pPr = p._p.get_or_add_pPr()
    pbdr = OxmlElement("w:pBdr")
    b = OxmlElement("w:bottom")
    b.set(qn("w:val"), "single")
    b.set(qn("w:sz"), "6")
    b.set(qn("w:space"), "1")
    b.set(qn("w:color"), "999999")
    pbdr.append(b)
    pPr.append(pbdr)


def table(doc, headers, rows):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    for i, h in enumerate(headers):
        c = t.rows[0].cells[i]
        c.text = ""
        p = c.paragraphs[0]
        set_rtl(p)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.bold = True
        r.font.size = Pt(10)
        r.font.name = "Arial"
        r._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    for row in rows:
        cells = t.add_row().cells
        for i, v in enumerate(row):
            cells[i].text = ""
            p = cells[i].paragraphs[0]
            set_rtl(p)
            r = p.add_run(str(v))
            r.font.size = Pt(10)
            r.font.name = "Arial"
            r._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    return t


TYPE_LABEL = {
    "mcq": "اختيار من متعدد",
    "true_false": "صح / خطأ",
    "short": "سؤال قصير",
    "matching": "مطابقة / تصنيف",
    "integration": "وضعية إدماجية",
}
SEMESTER_LABEL = {1: "الأول", 2: "الثاني", 3: "الثالث"}


def header(doc, paper, with_key):
    head(doc, "الجمهورية الجزائرية الديمقراطية الشعبية", 11, False)
    head(doc, "وزارة التربية الوطنية — متوسطة ................", 10, False)
    head(doc, f"التقويم التحصيلي للفصل {SEMESTER_LABEL[paper['semester']]} — {paper['subject']}", 13)
    head(doc, paper["level"], 12, True)
    p = doc.add_paragraph()
    set_rtl(p)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(
        f"المدة: {paper['durationMin']} دقيقة   |   العلامة: {paper['totalPoints']}   |   "
        f"الأسئلة: {len(paper['questions'])}   |   "
        + ("نسخة الأستاذ (بمفتاح الإجابة)" if with_key else "نسخة التلميذ")
    )
    r.font.size = Pt(10)
    r.font.name = "Arial"
    r._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    hrule(doc)


def source_line(paper):
    srcs = {s["source"] for s in paper["situationsUsed"]}
    if srcs == {"taught"}:
        return "مصدر الورقة: مذكرات الأستاذ (المذكرات التربوية) — لا الوضعيات الرسمية"
    if "taught" in srcs:
        return "مصدر الورقة: مذكرات الأستاذ + وضعيات رسمية (المقطع نفسه)"
    return "مصدر الورقة: وضعيات المنهاج الرسمية"


def render(doc, paper, with_key):
    header(doc, paper, with_key)
    para(doc, f"مقطع: {paper['segment']}   ·   الوضعيات: {' · '.join(s['title'] for s in paper['situationsUsed'])}", False, 9)
    para(doc, source_line(paper), False, 9)
    if not with_key:
        para(doc, "التعليمة العامة: أجب عن جميع الأسئلة على ورقة الإجابة، مع مراعاة تنظيم العمل وسلامة اللغة.", False, 10)
    part = None
    for i, q in enumerate(paper["questions"], 1):
        if q["part"] != part:
            part = q["part"]
            hrule(doc)
            pts = sum(x["points"] for x in paper["questions"] if x["part"] == part)
            head(doc, ("الجزء الأول — الوضعيات البسيطة" if part == 1 else "الجزء الثاني — وضعية الإدماج") + f" ({pts:g} ن)", 12)
        head(doc, f"السؤال {i} ({TYPE_LABEL.get(q['type'], q['type'])} — {q['points']:g} ن): {q['text']}", 11, True, False)
        if q.get("context"):
            para(doc, f"السياق: {q['context']}", False, 10)
        if q.get("sources"):
            for s in q["sources"]:
                para(doc, f"{s['label']}: {s['text']}", False, 10, indent=0.4)
        if q.get("options"):
            for j, o in enumerate(q["options"]):
                mark = "  ☑" if (with_key and o.get("isCorrect")) else ""
                para(doc, f"{'أبجد'[j] if j < 4 else j}) {o['text']}{mark}", False, 10, indent=0.5)
        if q.get("pairs"):
            # ═══ نسخة التلميذ لا تكشف التصنيف ═══
            # كان عمود «الخانة (اختر)» يُطبع فيه **الحلّ** كاملًا («عالم الآثار /
            # دراسة الآثار / …») أمام كل معطى، والتلميذ يقرأ الجواب. الصواب:
            # العمود الثاني رموز خانات مرقّمة، ونصّ الخانات يُطبع أسفل الجدول؛
            # ونسخة الأستاذ وحدها تُظهر المطابقة.
            cells = sorted({p["right"] for p in q["pairs"]})
            if with_key:
                table(doc, ["المعطى", "الخانة الصحيحة"], [[p["left"], p["right"]] for p in q["pairs"]])
            else:
                nums = {c: str(i + 1) for i, c in enumerate(cells)}
                table(doc, ["المعطى", "رقم الخانة"], [[p["left"], "......"] for p in q["pairs"]])
                para(doc, "الخانات: " + " · ".join(f"{i + 1}) {c}" for i, c in enumerate(cells)), False, 10, indent=0.4)
        if q.get("instruction"):
            para(doc, q["instruction"], False, 10)
        if with_key:
            para(doc, "مفتاح الإجابة:", True, 10, color=RGBColor(0x1F, 0x4E, 0x79))
            for line in (q.get("answer") or "").split("\n"):
                if line.strip():
                    para(doc, line, False, 10, indent=0.4)
            g = (q.get("meta") or {}).get("grounding") or {}
            if g.get("element"):
                para(
                    doc,
                    f"[إسناد] عنصر: {g.get('element')} | حقيقة: {(g.get('fact') or '—')[:90]} | أصل: {g.get('origin')}",
                    False,
                    8,
                    color=RGBColor(0x88, 0x88, 0x88),
                )
        doc.add_paragraph()
    if not with_key:
        para(doc, "بالتوفيق والنجاح", True, 10)
    else:
        hrule(doc)
        head(doc, "شبكة التقويم الرسمية للوضعية الإدماجية", 11)
        table(
            doc,
            ["المعيار", "ما يقيسه"],
            [
                ["الملاءمة مع الوضعية", "فهم التعليمة واحترام مضمونها وعدد الأسطر"],
                ["استعمال أدوات المادة", "توظيف المصطلحات والمفاهيم المحددة"],
                ["الانسجام", "مقدمة، عرض، خاتمة؛ تسلسل وتراتب الأفكار"],
                ["الإتقان والتمييز", "نظافة الورقة، سلامة اللغة، مقروئية الخط"],
            ],
        )
        if paper.get("notes"):
            hrule(doc)
            head(doc, "ملاحظات توليد (للأستاذ)", 10)
            for n in paper["notes"]:
                para(doc, "• " + n, False, 9)


def build(paper, path):
    doc = Document()
    styles(doc)
    s = doc.sections[0]
    s.top_margin = Cm(1.8)
    s.bottom_margin = Cm(1.8)
    s.left_margin = Cm(2)
    s.right_margin = Cm(2)
    render(doc, paper, False)
    doc.add_page_break()
    render(doc, paper, True)
    doc.save(path)


if __name__ == "__main__":
    data = json.load(open(sys.argv[1], encoding="utf-8"))
    out_dir = sys.argv[2]
    picks = [line for line in sys.argv[3:] if line.strip()]
    for line in picks:
        level, subject, sem, fname = line.split("|")
        sem = int(sem)
        p = next(
            x
            for x in data["papers"]
            if x["level"] == level and x["subject"] == subject and x["semester"] == sem
        )
        build(p, f"{out_dir}/{fname}")
        print("ok", fname, "←", p["segment"], f"({len(p['questions'])} سؤالًا)")
