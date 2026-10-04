# -*- coding: utf-8 -*-
"""
مولّد مستند الحزمة البيداغوجية الكاملة — منصة نبراس
يحوّل ناتج محرك المنصة الفعلي (pkg.json) إلى مستند A4 رسمي واحد:
المذكرة اليومية + سير الحصة + المصطلحات + الأنشطة + بطاقة التعلم النشط
+ الخريطة الذهنية + التقويم التكويني + الاختبار التحصيلي + شبكة التقييم.
"""
import base64, html, json, pathlib

FONT_DIR = pathlib.Path("/home/user/brand/fonts")
F_CAIRO = FONT_DIR / "cairo_v31_SLXVc1nY6HkvangtZmpQdkhzfH5lkSscQyyS4J0.woff2"
F_TAJ400 = FONT_DIR / "tajawal_v12_Iura6YBj_oCad4k1nzSBC45I.woff2"
F_TAJ500 = FONT_DIR / "tajawal_v12_Iurf6YBj_oCad4k1l8KiHrRpiYlJ.woff2"
F_TAJ700 = FONT_DIR / "tajawal_v12_Iurf6YBj_oCad4k1l4qkHrRpiYlJ.woff2"

def b64(p): return base64.b64encode(p.read_bytes()).decode()
def e(s): return html.escape(str(s or ""))

BLOOM = {"remember":"تذكر","understand":"فهم","apply":"تطبيق","analyze":"تحليل","synthesize":"تركيب","evaluate":"تقويم"}
DIFF = {"easy":"سهل","medium":"متوسط","hard":"صعب"}
QTYPE = {"short":"وضعية بسيطة","true_false":"صح / خطأ","analytical":"تحليل وثيقة","integration":"وضعية إدماجية","mcq":"اختيار من متعدد","matching":"توصيل","ordering":"ترتيب","fill_blank":"إكمال"}

D = json.load(open("/tmp/pkg.json", encoding="utf-8"))
meta = D["meta"]; plan = D["plan"]; memo = plan["dailyMemo"]

# ══════════════ CSS ══════════════
CSS = f"""
@font-face {{font-family:'Cairo';font-weight:700;src:url(data:font/woff2;base64,{b64(F_CAIRO)}) format('woff2');}}
@font-face {{font-family:'Tajawal';font-weight:400;src:url(data:font/woff2;base64,{b64(F_TAJ400)}) format('woff2');}}
@font-face {{font-family:'Tajawal';font-weight:500;src:url(data:font/woff2;base64,{b64(F_TAJ500)}) format('woff2');}}
@font-face {{font-family:'Tajawal';font-weight:700;src:url(data:font/woff2;base64,{b64(F_TAJ700)}) format('woff2');}}
@page {{size:A4;margin:9mm 10mm 11mm 10mm;}}
* {{margin:0;padding:0;box-sizing:border-box;}}
body {{font-family:'Tajawal',sans-serif;font-size:10.2pt;color:#26323a;line-height:1.7;direction:rtl;}}
.gov {{text-align:center;line-height:1.5;margin-bottom:4pt;}}
.gov .rep {{font-family:'Cairo';font-weight:700;font-size:11.5pt;color:#046a38;}}
.gov .min {{font-size:9.8pt;color:#37474f;}}
.gov .loc {{font-size:9.4pt;color:#546e7a;}}
.dotline {{display:inline-block;min-width:110px;border-bottom:1.2px dotted #78909c;}}
.title-band {{text-align:center;background:#046a38;color:#fff;border-radius:6px;padding:5px 10px;margin:7px 0;
  font-family:'Cairo';font-weight:700;font-size:12pt;}}
.subtitle {{text-align:center;color:#546e7a;font-size:9.6pt;margin:-4px 0 7px;}}
.info {{display:grid;grid-template-columns:repeat(3,1fr);border:1.1px solid #cfd8dc;border-radius:6px;overflow:hidden;margin-bottom:8px;}}
.info div {{padding:3px 9px;border-left:1px solid #cfd8dc;border-bottom:1px solid #cfd8dc;font-size:9.6pt;}}
.info div:nth-child(3n) {{border-left:none;}}
.info div:nth-child(n+4) {{border-bottom:none;}}
.info b {{color:#046a38;}}
h2.sec {{font-family:'Cairo';font-weight:700;font-size:11pt;color:#046a38;margin:10px 0 4px;padding-bottom:2px;
  border-bottom:2px solid #c9a227;display:flex;align-items:center;gap:6px;}}
h2.sec .no {{background:#046a38;color:#fff;border-radius:4px;font-size:9pt;padding:0 7px;}}
h3.mini {{font-family:'Cairo';font-weight:700;font-size:9.8pt;color:#087e53;margin:6px 0 2px;}}
.box {{border:1.1px solid #d7e0dd;border-radius:6px;padding:6px 10px;background:#fcfdfc;}}
.sit-box {{background:#faf8f1;border:1.1px solid #e4dcc3;border-right:4px solid #046a38;border-radius:6px;padding:7px 11px;}}
.lbl {{font-family:'Cairo';font-weight:700;color:#046a38;font-size:10.3pt;}}
.badge {{display:inline-block;background:#e8f3ee;color:#046a38;border-radius:10px;padding:0 8px;font-size:8.6pt;font-weight:700;margin:0 2px;}}
.badge.gold {{background:#f7f0da;color:#8a6d00;}}
.pagebreak {{page-break-before:always;}}
table.t {{width:100%;border-collapse:collapse;margin-top:3px;font-size:9.5pt;}}
table.t th {{background:#046a38;color:#fff;padding:3.5px 6px;font-family:'Cairo';font-weight:700;font-size:9.6pt;}}
table.t td {{border:1px solid #cfd8dc;padding:3.5px 7px;vertical-align:top;}}
table.t td.c, table.t th.c {{text-align:center;}}
.cols3 {{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;}}
.objcard {{border:1.1px solid #d7e0dd;border-radius:6px;padding:5px 8px;background:#fcfdfc;}}
.objcard h4 {{font-family:'Cairo';color:#046a38;font-size:9.6pt;margin-bottom:3px;border-bottom:1px dashed #c9a227;padding-bottom:2px;}}
.objcard li {{margin:0 14px 2px 0;font-size:9.2pt;line-height:1.55;}}
.actcard {{border:1.1px solid #d7e0dd;border-right:4px solid #087e53;border-radius:6px;padding:6px 10px;margin-bottom:7px;break-inside:avoid;}}
.actcard .meta {{color:#546e7a;font-size:8.8pt;margin:1px 0 3px;}}
.qcard {{border:1px solid #dfe7e4;border-radius:6px;padding:6px 10px;margin-bottom:6px;break-inside:avoid;}}
.qcard .qhead {{display:flex;justify-content:space-between;align-items:baseline;gap:8px;}}
.qcard .qtext {{font-weight:500;}}
.qcard .pts {{flex:0 0 auto;background:#046a38;color:#fff;border-radius:10px;padding:0 9px;font-size:9pt;font-weight:700;}}
.doc {{background:#f4f7f6;border:1px dashed #9fb8ae;border-radius:5px;padding:3px 8px;font-size:9pt;color:#37474f;margin:3px 0;}}
.ans {{background:#eef7f0;border-right:3px solid #2e7d32;border-radius:4px;padding:2px 8px;font-size:8.9pt;color:#1b5e20;margin-top:3px;}}
.ans b {{color:#1b5e20;}}
.rub th, .rub td {{font-size:8.7pt;padding:3px 5px;}}
.rub td.first {{font-weight:700;color:#046a38;background:#f2f8f4;white-space:nowrap;}}
.map {{text-align:center;}}
.map .root {{display:inline-block;background:#046a38;color:#fff;font-family:'Cairo';font-weight:700;font-size:11pt;border-radius:20px;padding:4px 22px;margin:6px 0 10px;}}
.map .branches {{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}}
.map .branch {{border:1.1px solid #c9a227;border-radius:6px;overflow:hidden;background:#fff;}}
.map .branch h5 {{background:#f7f0da;color:#7a5c00;font-family:'Cairo';font-size:9.3pt;padding:3px 6px;text-align:center;}}
.map .branch ul {{list-style:none;padding:5px 7px;}}
.map .branch li {{font-size:8.6pt;color:#37474f;border-bottom:1px dotted #e0d8b8;padding:2px 0;}}
.map .branch li:last-child {{border-bottom:none;}}
.signs {{display:flex;justify-content:space-between;margin-top:14px;padding:0 6px;}}
.signs .s {{min-width:190px;}}
.signs .line {{border-bottom:1.1px dotted #78909c;height:24px;}}
.foot {{text-align:center;color:#90a4ae;font-size:8.2pt;margin-top:10px;border-top:1px solid #eceff1;padding-top:4px;}}
.kv {{display:grid;grid-template-columns:110px 1fr;gap:2px 8px;font-size:9.6pt;}}
.kv b {{color:#046a38;}}
ol.oll {{margin:2px 16px 0 0;}}
ol.oll li {{margin-bottom:2px;}}
ul.dash {{margin:2px 15px 0 0;list-style:none;}}
ul.dash li {{position:relative;padding-right:12px;margin-bottom:2px;}}
ul.dash li::before {{content:'–';position:absolute;right:0;color:#c9a227;font-weight:700;}}
.steps {{display:grid;gap:4px;margin:4px 0;}}
.step {{display:flex;gap:8px;align-items:baseline;border:1px solid #e4dcc3;background:#faf8f1;border-radius:6px;padding:3px 9px;}}
.step .n {{flex:0 0 auto;width:20px;height:20px;background:#c9a227;color:#fff;border-radius:50%;text-align:center;line-height:20px;font-size:9pt;font-weight:700;}}
.examsplit {{display:flex;justify-content:space-between;background:#087e53;color:#fff;border-radius:6px;padding:3px 10px;font-family:'Cairo';font-weight:700;font-size:10pt;margin:8px 0 5px;}}
"""

# ══════════════ البناء ══════════════
H = []
add = H.append

# — الصفحة 1: الترويسة + بطاقة الوضعية + الأهداف + الاستراتيجية —
add(f"""<div class="gov">
  <div class="rep">الجمهورية الجزائرية الديمقراطية الشعبية</div>
  <div class="min">وزارة التربية الوطنية</div>
  <div class="loc">مديرية التربية لولاية <span class="dotline"></span> &nbsp;—&nbsp; متوسطة <span class="dotline"></span></div>
</div>
<div class="info">
  <div><b>المادة:</b> {e(meta['subject'])}</div>
  <div><b>المستوى:</b> {e(meta['level'])}</div>
  <div><b>القسم:</b> 32 متعلمًا</div>
  <div><b>المقطع:</b> {e(meta['unit'])}</div>
  <div><b>الوضعية:</b> {e(meta['sequence'])}</div>
  <div><b>المدة:</b> {e(meta['durationMin'])} دقيقة</div>
</div>
<div class="title-band">الحزمة البيداغوجية الكاملة — الوضعية التعليمية الأولى: «{e(meta['title'])}»</div>
<div class="subtitle">مذكرة يومية · أنشطة · بطاقة تعلم نشط · خريطة ذهنية · تقويم تكويني · اختبار نهاية المقطع · شبكة تقييم — ناتج محرك نبراس كما يُسلَّم للأستاذ</div>""")

# بطاقة الكفاءات
add(f"""<h2 class="sec"><span class="no">1</span> بطاقة الكفاءات</h2>
<div class="box"><div class="kv">
  <b>الكفاءة الشاملة</b><span>{e(D['official']['comprehensive'])}</span>
  <b>الكفاءة الختامية للمقطع</b><span>{e(D['official']['final'])}</span>
  <b>الكفاءة المستهدفة في الحصة</b><span>{e(D['competency']['target'])}</span>
  <b>مركّب الكفاءة (المذكرة)</b><span>{e(memo['competencyComponent'])}</span>
</div></div>""")

# الأهداف
def objcol(title, items, cls=""):
    lis = "".join(
        f"<li>{e(o['text'])} <span class='badge gold'>{BLOOM.get(o.get('bloom',''),'')}</span></li>"
        for o in items)
    return f"<div class='objcard {cls}'><h4>{title}</h4><ol class='oll' style='list-style:none'>{lis}</ol></div>"

add(f"""<h2 class="sec"><span class="no">2</span> الأهداف التعليمية</h2>
<div class="cols3">
{objcol('معرفية', D['objectives']['cognitive'])}
{objcol('مهارية / منهجية', D['objectives']['skill'])}
{objcol('وجدانية / قيمية', D['objectives']['affective'])}
</div>""")

# الاستراتيجية
sp = plan.get("strategyProfile") or {}
add(f"""<h2 class="sec"><span class="no">3</span> استراتيجية التعلم النشط: {e(D['strategyLabel'])}</h2>
<div class="box"><p style="font-size:9.7pt"><b>مبرر الاختيار:</b> {e(sp.get('rationale') or D.get('strategyRationale') or '')}</p>
<p style="font-size:9.7pt;margin-top:3px"><b>التجميع:</b> {e(sp.get('grouping',''))}</p></div>""")

# — المذكرة اليومية —
instrs = ""
for i, ins in enumerate(memo["instructions"], 1):
    concepts = " ".join(f"<span class='badge'>{e(c)}</span>" for c in ins.get("concepts", [])[:3])
    instrs += f"""<tr>
<td class="c"><b>{i}</b></td>
<td>{e(ins['text'])}</td>
<td style="font-size:8.8pt">{e(ins.get('sources',''))}</td>
<td style="font-size:8.8pt">{e(ins.get('knowledge',''))}{('<br>'+concepts) if concepts else ''}</td>
<td style="font-size:8.8pt">{e(ins.get('indicators',''))}</td>
</tr>"""
partials = "".join(f"<li>{e(p)}</li>" for p in memo.get("partialSituations", []))

add(f"""<div class="pagebreak"></div>
<h2 class="sec"><span class="no">4</span> المذكرة اليومية الرسمية</h2>
<div class="sit-box">
  <div class="lbl">الوضعية-المشكلة الانطلاقية</div>
  <div>{e(memo['entrySituation'])}</div>
</div>
<p style="margin:5px 0 2px"><b>المنتوج المتوقع:</b> {e(memo['product'])}</p>
{'<h3 class="mini">وضعيات جزئية من مذكرات الأساتذة المرجعية</h3><ul class="dash">' + partials + '</ul>' if partials else ''}
<h3 class="mini">جدول التعليمات</h3>
<table class="t"><tr><th class="c" style="width:4%">#</th><th style="width:37%">التعليمة</th><th style="width:20%">السندات</th><th style="width:22%">المضامين المعرفية</th><th style="width:17%">مؤشر الكفاءة</th></tr>
{instrs}</table>
<div class="qcard" style="margin-top:6px;background:#f3f8f4;border-color:#a5d1b0">
  <div class="lbl">وضعية الإدماج الجزئي</div>
  <div>{e(memo['integrationSituation'])}</div>
</div>""")

# — سير الحصة + المصطلحات —
phases = ""
for p in plan["phases"]:
    phases += f"""<tr>
<td style="font-weight:700;color:#046a38;white-space:nowrap">{e(p['title'])}<br><span style="color:#c9a227;font-size:8.6pt">{e(p['durationMin'])} د</span></td>
<td>{e(p['teacherRole'])}</td>
<td>{e(p['learnerRole'])}</td>
<td>{e(p['activity'])}</td>
</tr>"""
terms = "".join(
    f"<tr><td class='first' style='width:26%'>{e(k['term'])}</td><td>{e(k['definition'])}</td></tr>"
    for k in plan["keyTerms"])

add(f"""<div class="pagebreak"></div>
<h2 class="sec"><span class="no">5</span> سير الحصة ({e(meta['durationMin'])} دقيقة)</h2>
<table class="t"><tr><th style="width:19%">المرحلة / الزمن</th><th style="width:27%">دور الأستاذ</th><th style="width:25%">دور المتعلم</th><th style="width:29%">النشاط والوسائل</th></tr>
{phases}</table>
<h2 class="sec" style="margin-top:10px"><span class="no">6</span> المصطلحات الأساسية للوضعية</h2>
<table class="t"><tr><th style="width:26%">المصطلح</th><th>التعريف</th></tr>{terms}</table>""")

# — الأنشطة —
acts = ""
for a in D["activities"]["items"]:
    mats = "، ".join(a.get("materials", []))
    acts += f"""<div class="actcard">
<div class="qhead"><b style="font-family:Cairo;color:#046a38;font-size:10pt">{e(a['title'])}</b></div>
<div class="meta"><span class="badge">{QTYPE.get(a['type'], a['type'])}</span> <span class="badge gold">{DIFF.get(a.get('difficulty',''),'')}</span> {e(a['durationMin'])} دقيقة · {e(a.get('grouping',''))}{(' · ' + e(mats)) if mats else ''}</div>
<div style="font-size:9.5pt"><b>الهدف:</b> {e(a['objective'])}</div>
<div style="font-size:9.5pt;margin-top:2px"><b>التعليمات:</b> {e(a['instructions'])}</div>
{f"<div class='ans'><b>عناصر الإجابة (نسخة الأستاذ):</b> {e(a['answerKey'])}</div>" if a.get('answerKey') else ''}
</div>"""
add(f"""<div class="pagebreak"></div>
<h2 class="sec"><span class="no">7</span> الأنشطة الصفية</h2>{acts}""")

# — بطاقة التعلم النشط + الخريطة الذهنية —
c = D["activeCard"]
steps = "".join(
    f"<div class='step'><span class='n'>{i}</span><div><b>{e(s['title'])}</b> ({e(s['durationMin'])} د) — {e(s['description'])}</div></div>"
    for i, s in enumerate(c.get("steps", []), 1))
tins = "".join(f"<li>{e(x)}</li>" for x in c.get("teacherInstructions", []))
lins = "".join(f"<li>{e(x)}</li>" for x in c.get("learnerInstructions", []))
pqs = "".join(f"<li>{e(x)}</li>" for x in c.get("promptingQuestions", []))
outs = " · ".join(e(x) for x in c.get("outcomes", []))
m = D["mindMap"]
branches = ""
for b in m["branches"]:
    ch = "".join(f"<li>{e(x)}</li>" for x in b.get("children", []))
    branches += f"<div class='branch'><h5>{e(b['title'])}</h5><ul>{ch}</ul></div>"

add(f"""<div class="pagebreak"></div>
<h2 class="sec"><span class="no">8</span> بطاقة التعلم النشط — {e(c['strategy'])}</h2>
<div class="box"><div class="kv">
<b>هدف البطاقة</b><span>{e(c['objective'])}</span>
<b>المدة والتجميع</b><span>{e(c['durationMin'])} دقيقة · {e(c['grouping'])} · {e(c['learnerCount'])} متعلمًا</span>
<b>الوسائل</b><span>{e('، '.join(c.get('tools',[])))}</span>
</div></div>
<div class="cols3" style="margin-top:5px">
<div class="objcard"><h4>تعليمات الأستاذ</h4><ol class="oll">{tins}</ol></div>
<div class="objcard"><h4>تعليمات المتعلمين</h4><ol class="oll">{lins}</ol></div>
<div class="objcard"><h4>أسئلة محفزة</h4><ul class="dash">{pqs}</ul></div>
</div>
<h3 class="mini">خطوات البطاقة</h3>
<div class="steps">{steps}</div>
<div class="box" style="font-size:9.3pt"><b>النواتج المتوقعة:</b> {outs}<br><b>التقويم:</b> {e(c.get('assessment',''))}</div>

<div class="pagebreak"></div>
<h2 class="sec"><span class="no">9</span> الخريطة الذهنية للوضعية</h2>
<div class="map">
<div class="root">{e(m['root'])}</div>
<div class="branches">{branches}</div>
</div>""")

# — التقويم التكويني —
def qblock(qs, show_answers=True, prefix=""):
    out = ""
    for i, q in enumerate(qs, 1):
        typ = QTYPE.get(q["type"], q["type"])
        doc = f"<div class='doc'><b>السند:</b> {e(q.get('document',''))}</div>" if q.get("document") else ""
        ans = f"<div class='ans'><b>عناصر الإجابة (نسخة الأستاذ):</b> {e(q.get('answer',''))}</div>" if show_answers and q.get("answer") else ""
        out += f"""<div class="qcard">
<div class="qhead"><div class="qtext"><b>{prefix}{i}.</b> <span class="badge">{typ}</span> {e(q['text'])}</div><span class="pts">{e(q['points'])} ن</span></div>
{doc}{ans}</div>"""
    return out

F = D["formative"]
add(f"""<div class="pagebreak"></div>
<h2 class="sec"><span class="no">10</span> التقويم التكويني</h2>
<div class="box" style="font-size:9.5pt"><b>المدة:</b> {e(F['durationMin'])} دقيقة &nbsp;·&nbsp; <b>المجموع:</b> {e(F['totalPoints'])} نقاط &nbsp;·&nbsp; {e(F.get('instructions',''))}</div>
<div style="margin-top:5px">{qblock(F['questions'])}</div>""")

# — الاختبار التحصيلي —
E = D["exam"]
hist = [q for q in E["questions"] if q.get("subject") == "التاريخ"]
geo = [q for q in E["questions"] if q.get("subject") == "الجغرافيا"]
hist_p1 = [q for q in hist if q.get("part") != 2]
hist_p2 = [q for q in hist if q.get("part") == 2]
geo_p1 = [q for q in geo if q.get("part") != 2]
geo_p2 = [q for q in geo if q.get("part") == 2]

add(f"""<div class="pagebreak"></div>
<h2 class="sec"><span class="no">11</span> الاختبار التحصيلي — نهاية المقطع</h2>
<div class="box" style="font-size:9.5pt"><b>المدة:</b> {e(E['durationMin'])} دقيقة &nbsp;·&nbsp; <b>المجموع:</b> {e(E['totalPoints'])} نقطة &nbsp;·&nbsp; {e(E.get('instructions',''))}</div>
<div class="examsplit"><span>الجزء الأول: التاريخ</span><span>{e(sum(q['points'] for q in hist))} نقطة</span></div>
{qblock(hist_p1)}
<div class="examsplit" style="background:#c9a227"><span>الوضعية الإدماجية — التاريخ</span><span>{e(sum(q['points'] for q in hist_p2))} نقطة</span></div>
{qblock(hist_p2)}
<div class="pagebreak"></div>
<div class="examsplit"><span>الجزء الثاني: الجغرافيا (المقطع الموازي)</span><span>{e(sum(q['points'] for q in geo))} نقطة</span></div>
{qblock(geo_p1)}
<div class="examsplit" style="background:#c9a227"><span>الوضعية الإدماجية — الجغرافيا</span><span>{e(sum(q['points'] for q in geo_p2))} نقطة</span></div>
{qblock(geo_p2)}""")

# — شبكة التقييم —
R = D["rubric"]
LV = [("excellent","ممتاز"),("very_good","جيد جدًا"),("good","جيد"),("needs_improvement","يحتاج تحسينًا")]
rows = ""
for c_ in R["criteria"]:
    tds = "".join(f"<td>{e(c_['levels'].get(k,''))}</td>" for k, _ in LV)
    rows += f"<tr><td class='first'>{e(c_['name'])}<br><span style='color:#c9a227;font-weight:400'>({e(c_['weight'])} نقاط)</span></td>{tds}</tr>"
head = "".join(f"<th class='c'>{ar}</th>" for _, ar in LV)
add(f"""<div class="pagebreak"></div>
<h2 class="sec"><span class="no">12</span> شبكة تقييم وضعية الإدماج</h2>
<div class="box" style="font-size:9.5pt"><b>المهمة المقيمة:</b> {e(R['task'])} &nbsp;·&nbsp; <b>المستوى:</b> {e(R['level'])}</div>
<table class="t rub" style="margin-top:5px"><tr><th style="width:15%">المعيار</th>{head}</tr>{rows}</table>

<div class="signs">
<div class="s">الأستاذ(ة)<div class="line"></div></div>
<div class="s">تأشير المفتش(ة)<div class="line"></div></div>
</div>
<div class="foot">أُنشئ بواسطة منصة نبراس — رفيق أستاذ الاجتماعيات · المصادر: المخطط السنوي الرسمي 2022 + مذكرات الأساتذة المرجعية + دليل التقويم 2018</div>""")

HTML = f"""<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>{CSS}</style></head><body>{''.join(H)}</body></html>"""
out_html = pathlib.Path("/tmp/package.html")
out_html.write_text(HTML, encoding="utf-8")

from playwright.sync_api import sync_playwright
OUT = "/home/user/نبراس-الحزمة-البيداغوجية-دراسة-الآثار.pdf"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page()
    pg.goto(out_html.as_uri())
    pg.wait_for_timeout(500)
    pg.pdf(path=OUT, format="A4", print_background=True,
           margin={"top": "9mm", "bottom": "11mm", "left": "10mm", "right": "10mm"})
    pg.set_viewport_size({"width": 900, "height": 1300})
    pg.screenshot(path="/home/user/نبراس-معاينة-الحزمة-دراسة-الآثار.png",
                  clip={"x": 0, "y": 0, "width": 900, "height": 1250})
    b.close()
print("✓ PDF جاهز:", OUT)
