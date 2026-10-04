# -*- coding: utf-8 -*-
"""
مولّد المذكرات الرسمية — منصة نبراس
HTML → PDF (Chromium) + DOCX (python-docx) + معاينة PNG
قاعدة ذهبية: كل وضعية تعليمية مستقلة — لا خلط بين دروس المقطع الواحد.
"""
import base64, html, pathlib, sys

FONT_DIR = pathlib.Path("/home/user/brand/fonts")
F_CAIRO = FONT_DIR / "cairo_v31_SLXVc1nY6HkvangtZmpQdkhzfH5lkSscQyyS4J0.woff2"
F_TAJ400 = FONT_DIR / "tajawal_v12_Iura6YBj_oCad4k1nzSBC45I.woff2"
F_TAJ500 = FONT_DIR / "tajawal_v12_Iurf6YBj_oCad4k1l8KiHrRpiYlJ.woff2"
F_TAJ700 = FONT_DIR / "tajawal_v12_Iurf6YBj_oCad4k1l4qkHrRpiYlJ.woff2"

def b64(p: pathlib.Path) -> str:
    return base64.b64encode(p.read_bytes()).decode()

# ══════════════════ المحتوى البيداغوجي ══════════════════

MEMOIRES = [
{
  "file": "نبراس-المذكرة-الرسمية-دراسة-الآثار",
  "memo_no": "01",
  "situation_no": "الأولى",
  "subject": "التاريخ",
  "level": "السنة الأولى متوسط",
  "segment": "المقطع الأول: الوثائق التاريخية",
  "situation": "دراسة الآثار",
  "duration": "55 دقيقة",
  "comprehensive": "في نهاية السنة الأولى من التعليم المتوسط يكون المتعلم قادرًا على إبراز قيمة الموروث التاريخي الوطني كمكوّن للهوية الوطنية، من خلال التعرّف واكتشاف المنجزات الحضارية وأساليب تكيف الإنسان مع وسطه.",
  "final": "يوظّف الآثار بشكل منهجي لوضع كرونولوجيا العصور القديمة واكتشاف نمط معيشة إنسان ما قبل التاريخ. (كفاءة ختامية للمقطع — تُبنى عبر وضعياته الثلاث)",
  "components": [
    ("معرفي", "يتعرّف مفهوم الآثار وأنواعها (منقولة وثابتة) ومكانتها بين مصادر التاريخ."),
    ("منهجي", "يستثمر السندات الأثرية (صورًا ونصوصًا وجداول) لاستخلاص معطيات عن الماضي، ويوظّف خطوات الدراسة الأثرية: الحفر، التنقيب، التأريخ."),
    ("قيمي", "يعتزّ بالموروث الأثري الجزائري ويتعاون على حمايته والتعريف به."),
  ],
  "entry": "زارتم رفقة القسم متحفًا للآثار القديمة، فلاحظتم بقايا وأدوات ونقوشًا متنوعة تعود إلى حقب مختلفة، واختلفتم حول كيفية دراسة هذه الآثار وتصنيفها وقيمتها في كتابة التاريخ، فطلب منكم الأستاذ البحث في الأمر.",
  "problem": "كيف يقوم علماء الآثار بدراسة الآثار وتصنيفها؟ وما قيمتها كمصدر من مصادر التاريخ؟",
  "sources": [
    "نص: «الآثار شاهد صادق على الماضي ومصدر أساسي من مصادر التاريخ».",
    "صور ومخططات: آثار منقولة (أدوات، أوانٍ فخارية، نقود، مجوهرات) وآثار ثابتة (قصور، مساجد، أقواس، نقوش) — من بينها آثار تيمقاد وتيبازة.",
    "جدول: أنواع الآثار وأمثلتها من الجزائر.",
    "الكتاب المدرسي: ص 10 – 21.",
  ],
  "instructions": [
    ("عرّف", "الآثار، علم الآثار."),
    ("صنّف", "الآثار الواردة في السندات في جدول: (آثار منقولة / آثار ثابتة) مع ذكر مثال جزائري لكل نوع."),
    ("بيّن", "من خلال السندات، القيمة التاريخية للآثار كمصدر من مصادر التاريخ."),
    ("استنتج", "أهمية حماية الآثار الجزائرية، واقترح وسيلة واحدة للتعريف بها في مؤسستك."),
  ],
  "phases": [
    ("الانطلاق", "10 د", "يعرض الوضعية-المشكلة ويركّز التعليمات، ويشجع على صياغة الفرضيات", "يتأمل السندات، يستخرج المعلومة، ويصوغ فرضيات"),
    ("بناء التعلمات", "25 د", "يوجّه استثمار السندات لمعالجة التعليمات (تعريف، تصنيف، قيمة) ويصحّح تدريجيًا", "يستخرج المعطيات، يصنّف في جدول، يناقش ويدوّن"),
    ("التركيب", "10 د", "يقود بناء خطاطة تركيبية: «الآثار: مفهومها، أنواعها، قيمتها»", "يبني الخطاطة ويدوّنها في دفتره"),
    ("التقويم", "10 د", "يتحقق من بلوغ مركب الكفاءة بأسئلة متدرجة", "يجيب شفهيًا وكتابيًا ويتصحّح جماعيًا"),
  ],
  "assessment": "تقويم شفهي مرحلي أثناء بناء التعلمات + تقويم كتابي ختامي قصير (تعريف، تصنيف، تعليل).",
  "integration": "في إطار النادي الثقافي للمؤسسة، كلّفك الأستاذ بإعداد بطاقة تعريفية بأحد الآثار الموجودة في ولايتك أو في الجزائر (اسمه، نوعه: منقول أو ثابت، حقبته، قيمته التاريخية) بعد جمع المعلومات عنه، ثم عرضها على زملائك في الحصة القادمة.",
},
{
  "file": "نبراس-المذكرة-الرسمية-كرونولوجيا-عصور-ما-قبل-التاريخ",
  "memo_no": "02",
  "situation_no": "الثانية",
  "subject": "التاريخ",
  "level": "السنة الأولى متوسط",
  "segment": "المقطع الأول: الوثائق التاريخية",
  "situation": "كرونولوجيا عصور ما قبل التاريخ",
  "duration": "55 دقيقة",
  "comprehensive": "في نهاية السنة الأولى من التعليم المتوسط يكون المتعلم قادرًا على إبراز قيمة الموروث التاريخي الوطني كمكوّن للهوية الوطنية، من خلال التعرّف واكتشاف المنجزات الحضارية وأساليب تكيف الإنسان مع وسطه.",
  "final": "يوظّف الآثار بشكل منهجي لوضع كرونولوجيا العصور القديمة واكتشاف نمط معيشة إنسان ما قبل التاريخ. (كفاءة ختامية للمقطع — تُبنى عبر وضعياته الثلاث)",
  "components": [
    ("معرفي", "يتعرّف مفهوم ما قبل التاريخ ومراحله الكبرى (العصر الحجري القديم، الحجري الوسيط، الحجري الحديث، عصر المعادن) ومعنى الكرونولوجيا."),
    ("منهجي", "يرتّب العصور ومظاهر الحياة فيها على خط زمني، ويستثمر السندات لتحديد خصائص كل مرحلة."),
    ("قيمي", "يقدّر جهود الباحثين وعلماء الآثار في كشف غابر التاريخ البشري والتدرج الحضاري."),
  ],
  "entry": "جاء في شريط وثائقي شاهدته رفقة عائلتك: «لم يكتشف الإنسان القديم الكتابة إلا سنة 3200 قبل الميلاد كأسلوب تعبيري عن نمط تفكيره وطريقة معيشته، لذلك وظّف العلماء مخلفاته الأثرية في التأريخ للعصور الممتدة منذ ظهوره على الأرض إلى اختراع الكتابة»، فطلب منك أبوك توضيح هذه العصور وترتيبها.",
  "problem": "ما المقصود بعصور ما قبل التاريخ؟ وما مراحلها؟ وكيف نرتّبها كرونولوجيًا؟",
  "sources": [
    "خط زمني يبيّن عصور ما قبل التاريخ وامتدادها الزمني.",
    "صور أدوات وأسلحة: حجرية مشذّبة، ثم مصقولة، ثم معدنية (برونزية وحديدية).",
    "نص: «الكرونولوجيا هي الترتيب الزمني للأحداث والعصور».",
    "الكتاب المدرسي: ص 22 – 35.",
  ],
  "instructions": [
    ("عرّف", "ما قبل التاريخ، الكرونولوجيا."),
    ("حدّد", "على الخط الزمني مراحل عصور ما قبل التاريخ وامتدادها الزمني."),
    ("استخرج", "من السندات أهم خصائص كل مرحلة (الأدوات، نمط العيش) ورتّبها في جدول."),
    ("استنتج", "التدرج الحضاري للإنسان خلال عصور ما قبل التاريخ."),
  ],
  "phases": [
    ("الانطلاق", "10 د", "يعرض الوضعية-المشكلة ويركّز التعليمات، ويشجع على صياغة الفرضيات", "يتأمل السندات، يستخرج المعلومة، ويصوغ فرضيات"),
    ("بناء التعلمات", "25 د", "يوجّه استثمار السندات لمعالجة التعليمات (تعريف، ترتيب، خصائص) ويصحّح تدريجيًا", "يرتّب على الخط الزمني، يستخرج الخصائص في جدول، يناقش ويدوّن"),
    ("التركيب", "10 د", "يقود بناء خطاطة تركيبية: «من الحجر إلى المعدن: تدرج حضاري»", "يبني الخطاطة ويدوّنها في دفتره"),
    ("التقويم", "10 د", "يتحقق من بلوغ مركب الكفاءة بأسئلة متدرجة", "يجيب شفهيًا وكتابيًا ويتصحّح جماعيًا"),
  ],
  "assessment": "تقويم شفهي مرحلي أثناء بناء التعلمات + تقويم كتابي ختامي قصير (تعريف، ترتيب زمني، تعليل).",
  "integration": "غاب زميلك عن حصة اليوم، فطلب منك الأستاذ مساعدته: أنجز خطًّا زمنيًا مبسّطًا لعصور ما قبل التاريخ تحدّد فيه كل مرحلة وتميّزها بأداة من أدواتها، مرفقًا بفقرة قصيرة تشرح فيها التدرج الحضاري للإنسان القديم.",
},
]

# ══════════════════ قالب HTML ══════════════════

def build_html(m: dict) -> str:
    e = html.escape
    comps = "".join(
        f'<div class="comp"><span class="tag">{e(k)}</span><span>{e(v)}</span></div>'
        for k, v in m["components"]
    )
    sources = "".join(f"<li>{e(s)}</li>" for s in m["sources"])
    instrs = "".join(
        f'<div class="inst"><b>{i+1}. {e(verb)}:</b> {e(rest)}</div>'
        for i, (verb, rest) in enumerate(m["instructions"])
    )
    phases = "".join(
        f"<tr><td class='ph'>{e(p[0])}</td><td class='ctr'>{e(p[1])}</td><td>{e(p[2])}</td><td>{e(p[3])}</td></tr>"
        for p in m["phases"]
    )
    return f"""<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<style>
@font-face {{font-family:'Cairo';font-weight:700;src:url(data:font/woff2;base64,{b64(F_CAIRO)}) format('woff2');}}
@font-face {{font-family:'Tajawal';font-weight:400;src:url(data:font/woff2;base64,{b64(F_TAJ400)}) format('woff2');}}
@font-face {{font-family:'Tajawal';font-weight:500;src:url(data:font/woff2;base64,{b64(F_TAJ500)}) format('woff2');}}
@font-face {{font-family:'Tajawal';font-weight:700;src:url(data:font/woff2;base64,{b64(F_TAJ700)}) format('woff2');}}
@page {{size:A4;margin:10mm 11mm 12mm 11mm;}}
* {{margin:0;padding:0;box-sizing:border-box;}}
body {{font-family:'Tajawal',sans-serif;font-size:10.6pt;color:#26323a;line-height:1.75;direction:rtl;}}
.gov {{text-align:center;line-height:1.55;margin-bottom:4pt;}}
.gov .rep {{font-family:'Cairo';font-weight:700;font-size:11.5pt;color:#046a38;letter-spacing:.2px;}}
.gov .min {{font-size:10pt;color:#37474f;}}
.gov .loc {{font-size:9.6pt;color:#546e7a;}}
.dotline {{display:inline-block;min-width:120px;border-bottom:1.2px dotted #78909c;}}
.title-band {{text-align:center;background:#046a38;color:#fff;border-radius:6px;padding:5px 10px;margin:8px 0 7px;
  font-family:'Cairo';font-weight:700;font-size:12.5pt;}}
.info {{display:grid;grid-template-columns:repeat(3,1fr);border:1.1px solid #cfd8dc;border-radius:6px;overflow:hidden;margin-bottom:8px;}}
.info div {{padding:3.5px 9px;border-left:1px solid #cfd8dc;border-bottom:1px solid #cfd8dc;font-size:9.8pt;}}
.info div:nth-child(3n) {{border-left:none;}}
.info div:nth-child(n+4) {{border-bottom:none;}}
.info b {{color:#046a38;}}
h2.sec {{font-family:'Cairo';font-weight:700;font-size:11pt;color:#046a38;margin:9px 0 4px;padding-bottom:2px;
  border-bottom:2px solid #c9a227;display:flex;align-items:center;gap:6px;}}
h2.sec::before {{content:'';width:8px;height:8px;background:#c9a227;border-radius:2px;display:inline-block;}}
.box {{border:1.1px solid #d7e0dd;border-radius:6px;padding:7px 10px;background:#fcfdfc;}}
.comp {{display:flex;gap:7px;margin:2.5px 0;align-items:baseline;}}
.comp .tag {{flex:0 0 auto;font-weight:700;color:#fff;background:#087e53;border-radius:4px;padding:0 7px;font-size:9.3pt;}}
.sit-box {{background:#faf8f1;border:1.1px solid #e4dcc3;border-right:4px solid #046a38;border-radius:6px;padding:8px 11px;}}
.sit-box .lbl {{font-family:'Cairo';font-weight:700;color:#046a38;font-size:10.5pt;}}
.prob {{margin-top:4px;font-weight:700;color:#8a6d00;}}
ul.src {{margin:3px 18px 2px 0;font-size:9.9pt;}}
.inst {{margin:2.5px 0;font-size:10.2pt;}}
table.timetable {{width:100%;border-collapse:collapse;margin-top:3px;font-size:9.8pt;}}
.timetable th {{background:#046a38;color:#fff;padding:4px 6px;font-family:'Cairo';font-weight:700;font-size:10pt;}}
.timetable td {{border:1px solid #cfd8dc;padding:3.5px 7px;vertical-align:top;}}
.timetable .ph {{font-weight:700;color:#046a38;white-space:nowrap;}}
.timetable .ctr {{text-align:center;white-space:nowrap;}}
.integ {{background:#f3f8f4;border:1.1px dashed #7cb342;border-radius:6px;padding:7px 10px;}}
.signs {{display:flex;justify-content:space-between;margin-top:16px;padding:0 6px;font-size:10pt;}}
.signs .s {{min-width:200px;}}
.signs .line {{border-bottom:1.1px dotted #78909c;height:26px;}}
.foot {{text-align:center;color:#90a4ae;font-size:8.3pt;margin-top:12px;border-top:1px solid #eceff1;padding-top:4px;}}
.nb {{font-size:8.8pt;color:#78909c;margin-top:3px;}}
</style></head><body>
<div class="gov">
  <div class="rep">الجمهورية الجزائرية الديمقراطية الشعبية</div>
  <div class="min">وزارة التربية الوطنية</div>
  <div class="loc">مديرية التربية لولاية <span class="dotline"></span> &nbsp;—&nbsp; متوسطة <span class="dotline"></span></div>
</div>
<div class="info">
  <div><b>المادة:</b> {e(m["subject"])}</div>
  <div><b>المستوى:</b> {e(m["level"])}</div>
  <div><b>المدة:</b> {e(m["duration"])}</div>
  <div><b>المقطع:</b> {e(m["segment"])}</div>
  <div><b>الوضعية:</b> {e(m["situation"])}</div>
  <div><b>التاريخ:</b> ….. / ….. / 2026</div>
</div>
<div class="title-band">مذكرة تربوية رقم ({e(m["memo_no"])}) — الوضعية التعليمية {e(m["situation_no"])}: «{e(m["situation"])}»</div>

<h2 class="sec">الكفاءات المستهدفة</h2>
<div class="box">
  <div><b>الكفاءة الشاملة:</b> {e(m["comprehensive"])}</div>
  <div><b>الكفاءة الختامية للمقطع:</b> {e(m["final"])}</div>
</div>

<h2 class="sec">مركّب الكفاءة المستهدف في هذه الحصة</h2>
<div class="box">{comps}</div>

<h2 class="sec">الوضعية-المشكلة الانطلاقية</h2>
<div class="sit-box">
  <div>{e(m["entry"])}</div>
  <div class="prob">– {e(m["problem"])}</div>
</div>

<h2 class="sec">السندات والتعليمات</h2>
<div class="box">
  <b>السندات:</b>
  <ul class="src">{sources}</ul>
  <div class="inst" style="margin-top:4px"><b>التعليمات:</b></div>
  {instrs}
</div>

<h2 class="sec">سير الحصة</h2>
<table class="timetable">
  <tr><th style="width:13%">المرحلة</th><th style="width:8%">الزمن</th><th style="width:40%">أنشطة الأستاذ</th><th style="width:39%">أنشطة المتعلم</th></tr>
  {phases}
</table>

<h2 class="sec">التقويم</h2>
<div class="box">{e(m["assessment"])}<br>
<b>معايير التقويم:</b> الملاءمة · الاستعمال السليم لمصطلحات الوضعية · الانسجام · الإتقان.</div>

<h2 class="sec">وضعية الإدماج الجزئي</h2>
<div class="integ">{e(m["integration"])}</div>

<div class="signs">
  <div class="s">الأستاذ(ة)<div class="line"></div></div>
  <div class="s">تأشير المفتش(ة)<div class="line"></div></div>
</div>
<div class="foot">أُنشئ بواسطة منصة نبراس — رفيق أستاذ الاجتماعيات · المصدر: المخطط السنوي الرسمي 2022 ومذكرات الأساتذة المرجعية</div>
</body></html>"""

# ══════════════════ PDF عبر Chromium ══════════════════
def render(m: dict):
    from playwright.sync_api import sync_playwright
    out_html = pathlib.Path(f"/tmp/{m['file']}.html")
    out_html.write_text(build_html(m), encoding="utf-8")
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        pg.goto(out_html.as_uri())
        pg.wait_for_timeout(400)
        pg.pdf(path=f"/home/user/{m['file']}.pdf", format="A4", print_background=True,
               margin={"top": "10mm", "bottom": "12mm", "left": "11mm", "right": "11mm"})
        pg.set_viewport_size({"width": 900, "height": 1280})
        pg.screenshot(path=f"/home/user/{m['file'].replace('نبراس-المذكرة-الرسمية-','نبراس-معاينة-')}.png", full_page=True)
        b.close()
    print("PDF+PNG ✓", m["file"])

# ══════════════════ DOCX ══════════════════
def docx_rtl_helpers():
    from docx.oxml.ns import qn
    from docx.oxml import OxmlElement
    def set_rtl_para(p):
        pPr = p._p.get_or_add_pPr()
        bidi = OxmlElement("w:bidi"); bidi.set(qn("w:val"), "1"); pPr.append(bidi)
    def style_run(r, name="Tajawal", size=10.5, bold=False, color=None):
        from docx.shared import Pt, RGBColor
        r.font.name = name; r.font.size = Pt(size); r.font.bold = bold
        if color: r.font.color.rgb = RGBColor(*color)
        rPr = r._r.get_or_add_rPr()
        rF = rPr.find(qn("w:rFonts"))
        if rF is None:
            rF = OxmlElement("w:rFonts"); rPr.append(rF)
        for a in ("w:ascii", "w:hAnsi", "w:cs"): rF.set(qn(a), name)
        sz = OxmlElement("w:szCs"); sz.set(qn("w:val"), str(int(size * 2))); rPr.append(sz)
        if bold:
            bCs = OxmlElement("w:bCs"); bCs.set(qn("w:val"), "1"); rPr.append(bCs)
    def table_rtl(t):
        tblPr = t._tbl.tblPr
        bidi = OxmlElement("w:bidiVisual"); tblPr.append(bidi)
    return set_rtl_para, style_run, table_rtl

def render_docx(m: dict):
    from docx import Document
    from docx.shared import Pt, Cm, RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    set_rtl, style_run, table_rtl = docx_rtl_helpers()
    GREEN = (0x04, 0x6A, 0x38); GRAY = (0x54, 0x6E, 0x7A)

    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    sec.top_margin = sec.bottom_margin = Cm(1.1)
    sec.left_margin = sec.right_margin = Cm(1.2)

    def para(align=WD_ALIGN_PARAGRAPH.RIGHT, space_after=3):
        p = doc.add_paragraph(); p.alignment = align
        p.paragraph_format.space_after = Pt(space_after)
        set_rtl(p); return p

    def run(p, text, **kw):
        r = p.add_run(text); style_run(r, **kw); return r

    # الترويسة الرسمية
    p = para(WD_ALIGN_PARAGRAPH.CENTER, 1); run(p, "الجمهورية الجزائرية الديمقراطية الشعبية", name="Cairo", size=11, bold=True, color=GREEN)
    p = para(WD_ALIGN_PARAGRAPH.CENTER, 1); run(p, "وزارة التربية الوطنية", size=10, color=(0x37,0x47,0x4F))
    p = para(WD_ALIGN_PARAGRAPH.CENTER, 4); run(p, "مديرية التربية لولاية ..................   —   متوسطة ..................", size=9.5, color=GRAY)

    # شبكة المعلومات
    info = doc.add_table(rows=2, cols=3); info.style = "Table Grid"; table_rtl(info)
    cells = [
        [("المادة: ", m["subject"]), ("المستوى: ", m["level"]), ("المدة: ", m["duration"])],
        [("المقطع: ", m["segment"]), ("الوضعية: ", m["situation"]), ("التاريخ: ", "….. / ….. / 2026")],
    ]
    for ri, row in enumerate(cells):
        for ci, (k, v) in enumerate(row):
            c = info.rows[ri].cells[ci]
            cp = c.paragraphs[0]; cp.alignment = WD_ALIGN_PARAGRAPH.RIGHT; set_rtl(cp)
            style_run(cp.add_run(k), size=9.5, bold=True, color=GREEN)
            style_run(cp.add_run(v), size=9.5)
    para(space_after=2)

    # شريط العنوان
    p = para(WD_ALIGN_PARAGRAPH.CENTER, 5)
    run(p, f"مذكرة تربوية رقم ({m['memo_no']}) — الوضعية التعليمية {m['situation_no']}: «{m['situation']}»", name="Cairo", size=12, bold=True, color=GREEN)

    def section(title):
        p = para(space_after=2)
        run(p, title, name="Cairo", size=10.5, bold=True, color=GREEN)

    section("الكفاءات المستهدفة")
    p = para(); run(p, "الكفاءة الشاملة: ", bold=True); run(p, m["comprehensive"])
    p = para(space_after=5); run(p, "الكفاءة الختامية للمقطع: ", bold=True); run(p, m["final"])

    section("مركّب الكفاءة المستهدف في هذه الحصة")
    for k, v in m["components"]:
        p = para(2); run(p, f"{k}: ", bold=True, color=GREEN); run(p, v)

    section("الوضعية-المشكلة الانطلاقية")
    p = para(2); run(p, m["entry"])
    p = para(space_after=5); run(p, "– " + m["problem"], bold=True, color=(0x8A, 0x6D, 0x00))

    section("السندات والتعليمات")
    p = para(1); run(p, "السندات:", bold=True)
    for s in m["sources"]:
        p = para(WD_ALIGN_PARAGRAPH.RIGHT, 1)
        p.paragraph_format.right_indent = Cm(0.5)
        run(p, "• " + s, size=9.5)
    p = para(space_after=1); run(p, "التعليمات:", bold=True)
    for i, (verb, rest) in enumerate(m["instructions"], 1):
        p = para(1); p.paragraph_format.right_indent = Cm(0.5)
        run(p, f"{i}. {verb}: ", bold=True); run(p, rest)

    section("سير الحصة")
    tt = doc.add_table(rows=1, cols=4); tt.style = "Table Grid"; table_rtl(tt)
    hdr = tt.rows[0].cells
    for i, h in enumerate(["المرحلة", "الزمن", "أنشطة الأستاذ", "أنشطة المتعلم"]):
        cp = hdr[i].paragraphs[0]; cp.alignment = WD_ALIGN_PARAGRAPH.CENTER; set_rtl(cp)
        run(cp, h, name="Cairo", size=9.5, bold=True, color=(0xFF, 0xFF, 0xFF))
        shd = hdr[i]._tc.get_or_add_tcPr()
        from docx.oxml import OxmlElement
        from docx.oxml.ns import qn as _qn
        el = OxmlElement("w:shd"); el.set(_qn("w:val"), "clear"); el.set(_qn("w:fill"), "046A38"); shd.append(el)
    widths = [Cm(2.4), Cm(1.5), Cm(7.6), Cm(7.3)]
    for i, w in enumerate(widths):
        for c in tt.columns[i].cells: c.width = w
    for ph in m["phases"]:
        row = tt.add_row().cells
        for i, v in enumerate(ph):
            cp = row[i].paragraphs[0]; set_rtl(cp)
            run(cp, v, size=9.5, bold=(i == 0), color=GREEN if i == 0 else None)
    for i, w in enumerate(widths):
        for c in tt.columns[i].cells: c.width = w
    para(space_after=2)

    section("التقويم")
    p = para(2); run(p, m["assessment"])
    p = para(space_after=5); run(p, "معايير التقويم: ", bold=True); run(p, "الملاءمة · الاستعمال السليم لمصطلحات الوضعية · الانسجام · الإتقان.")

    section("وضعية الإدماج الجزئي")
    p = para(space_after=14); run(p, m["integration"])

    # التوقيعات
    sig = doc.add_table(rows=1, cols=2); table_rtl(sig)
    for i, t in enumerate(["الأستاذ(ة)", "تأشير المفتش(ة)"]):
        c = sig.rows[0].cells[i]
        cp = c.paragraphs[0]
        cp.alignment = WD_ALIGN_PARAGRAPH.CENTER if i == 0 else WD_ALIGN_PARAGRAPH.CENTER
        set_rtl(cp); run(cp, t + "\n\n", size=10)
        run(cp, "........................", size=10, color=GRAY)

    p = para(WD_ALIGN_PARAGRAPH.CENTER, 0); run(p, "أُنشئ بواسطة منصة نبراس — رفيق أستاذ الاجتماعيات · المصدر: المخطط السنوي الرسمي 2022 ومذكرات الأساتذة المرجعية", size=8, color=(0x90, 0xA4, 0xAE))

    out = f"/home/user/{m['file']}.docx"
    doc.save(out)
    print("DOCX ✓", out)

if __name__ == "__main__":
    sel = sys.argv[1:] or [m["file"] for m in MEMOIRES]
    for m in MEMOIRES:
        if m["file"] in sel:
            render(m)
            render_docx(m)
