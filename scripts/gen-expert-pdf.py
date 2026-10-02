# -*- coding: utf-8 -*-
"""نسخة PDF من التقرير الشامل (reportlab + تشكيل عربي + خط Amiri)."""
import arabic_reshaper
from bidi.algorithm import get_display
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_RIGHT, TA_CENTER
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib import colors
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

pdfmetrics.registerFont(TTFont("Amiri", "/home/user/.fonts/Amiri-Regular.ttf"))
pdfmetrics.registerFont(TTFont("AmiriB", "/home/user/.fonts/Amiri-Bold.ttf"))

def ar(t): return get_display(arabic_reshaper.reshape(t))
H1 = ParagraphStyle("H1", fontName="AmiriB", fontSize=15, leading=22, alignment=TA_RIGHT, spaceBefore=14, spaceAfter=6, textColor=colors.HexColor("#14532D"))
H2 = ParagraphStyle("H2", fontName="AmiriB", fontSize=12.5, leading=18, alignment=TA_RIGHT, spaceBefore=10, spaceAfter=4, textColor=colors.HexColor("#1F7060"))
BD = ParagraphStyle("BD", fontName="Amiri", fontSize=10.5, leading=17, alignment=TA_RIGHT, spaceAfter=4)
CT = ParagraphStyle("CT", fontName="AmiriB", fontSize=20, leading=30, alignment=TA_CENTER, spaceAfter=8)
CS = ParagraphStyle("CS", fontName="Amiri", fontSize=11, leading=16, alignment=TA_CENTER, spaceAfter=4, textColor=colors.HexColor("#555555"))
TC = ParagraphStyle("TC", fontName="Amiri", fontSize=9.5, leading=14, alignment=TA_RIGHT)

def tbl(rows, widths):
    data = [[Paragraph(ar(c), TC) for c in r] for r in rows]
    t = Table(data, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([("GRID", (0,0), (-1,-1), 0.5, colors.HexColor("#BBBBBB")),
                           ("BACKGROUND", (0,0), (-1,0), colors.HexColor("#E8F9F9")),
                           ("VALIGN", (0,0), (-1,-1), "TOP")]))
    return t

S = []
S.append(Spacer(1, 30*mm))
S.append(Paragraph(ar("تقرير تقني-بيداغوجي شامل"), CT))
S.append(Paragraph(ar("منصة «نبراس»: قاعدة معرفة رسمية لمنهاج الاجتماعيات — التعليم المتوسط الجزائري"), CS))
S.append(Paragraph(ar("144 وضعية موثقة السند · تسع طبقات تحقق · قرارات بيداغوجية مغلقة بتوقيع الأستاذ"), CS))
S.append(Spacer(1, 8*mm))
S.append(Paragraph(ar("1 أكتوبر 2026 · الإصدار v1.0-kb-complete · يُعرض على الخبير(ة): ............"), CS))
S.append(Spacer(1, 6*mm))

S.append(Paragraph(ar("1) الملخص التنفيذي"), H1))
S.append(Paragraph(ar("بنيت قاعدة معرفة تغطي كل وضعيات منهاج الاجتماعيات للمتوسط (36 مقطعًا × 4 = 144): ثمانية حقول إثراء لكل وضعية مستخرجة من مذكرات الميدان الرسمية بمنهجية تحقيق وثائقي: طبقة النص، مراسٍ رسمية، قراءة بصرية عند الفساد، تصحيح بمصادر موثوقة، وسم ما لا يوثَّق بدل اختلاقه. الهندسة: مطابقة رباعية حرفية، دفعات ذرّية، تجميد الحقول الرسمية. النتيجة: اكتمال 100%، سويت 1081/0، انحراف صفري بين القاعدة والخريطة، ومنظومة تحقق تعمل عند كل دمج."), BD))
S.append(Paragraph(ar("2) المنهجية وسلسلة الاستخراج"), H1))
for t in ["تفريغ طبقة النص بترتيب الأسطر ثم تقاطع كل رقم مع مراسٍ مستقلة (حقول رسمية ووقائع ثابتة).",
          "قراءة بصرية (mupdf scale 2) فقط عند فساد بلا مرساة؛ فكّ جدول تبدل glyphs المكتشف في ملف 1AM (0→1، 1→2، 2→1، 3→1، 4→2، 5→3، 6→6، 7→2، 8→8، 9→1).",
          "تصحيحات موثقة: ثورة نوفمبر 1954، السيادة 1962، الدينار 1964، المساحة 2381741 كم²، البرازيل 203 مليون (IBGE 2022)، المرابطية 1056-1147م، حمورابي 282 مادة، ازدواج الهجري/الميلادي في 2AM.",
          "ما رُفض اختلاقه: صفحات أصل فارغة وسومها «غير متوفر في المرجع»؛ رقم صفحة مفقود اكتمل بقرار الأستاذ (64/65)."]:
    S.append(Paragraph(ar("• " + t), BD))
S.append(Paragraph(ar("3) منظومة الجودة (تسع طبقات + حراسات مستمرة)"), H1))
S.append(tbl([["الطبقة", "الأداة"],
              ["تطابق نسختي الخريطة بايت-بايت", "كتابة مزدوجة + cmp"],
              ["سلامة الخريطة 10/10", "curriculum-map-integrity.test"],
              ["مصحات المحتوى (أخطاء 0)", "kb-lint: أحرف غريبة/أرقام/اكتمال/اتساق/فعل إجرائي"],
              ["تطابق الزرع حقل-بحقل", "seed-parity: 144×8 انحراف 0"],
              ["بروتوكول الأدلة T1–T8", "محلي + SQL حي"],
              ["أنواع وESLint صفر", "tsc / next lint"],
              ["سويت 1081/0", "vitest"],
              ["تحقق حي طرف-طرف", "live-verify + مصفوفة تصدير"],
              ["حراسات مستمرة", "prebuild عند كل بناء + GitHub Actions قبل كل دمج"]], [55*mm, 115*mm]))
S.append(Paragraph(ar("4) المنصة والحوكمة والمؤشرات"), H1))
S.append(Paragraph(ar("حزمة كاملة لكل وضعية (مذكرة P9 رسمية، بطاقة، خريطة ذهنية، أنشطة، تقويم، شبكة)؛ وثائق رسمية (توزيع سنوي، ملف تفتيش، اختبار فصل)؛ دورة بيداغوجية مغلقة (تقويم←تصحيح←معالجة←تحدي)؛ تصدير PDF/DOCX/PNG/ZIP؛ أداء حي ~3.4ث؛ أمان RLS وتأكيد بريد وحراسات معدل."), BD))
S.append(Paragraph(ar("الحوكمة: السلطة البيداغوجية للأستاذ وحده — ورقة قرارات من 13 بندًا بخيارات وتوصيات، أُغلقت 13/13 بأوامره الصريحة («ننفذها بالترتيب»، «قم بتطبيق التوصيات»، «قم بتعديل التوكن») ومحضر موقع مكانه. المؤشرات: 144/144 إثراء، 116 وضعية بقيم رسمية مشتقة، 34 دفعة، 46 PR مدمجة، 18 ملحق أدلة، 11 عينة وثيقة، وسم v1.0-kb-complete."), BD))
S.append(Paragraph(ar("5) الحدود المعلنة"), H1))
S.append(Paragraph(ar("حصص توليد مجانية (60/شهر/معلم) تكفيها معمارية التوليد الكسول؛ فجوات مصدر موثقة لا مختلقة؛ القيم مشتقات معتمدة من نصوص الكفاءات قابلة لتنقيح وزاري؛ توصيات: SMTP خاص، عينات لكل مقطع، لوحة مؤشرات مجهولة الهوية. التقرير يقدم نفسه للتدقيق: منهج معلن، أرقام بمصادر، وأدوات يعيد بها الخبير القياس بنفسه."), BD))

SimpleDocTemplate("docs/evidence/تقرير-نبراس-الشامل-لعرض-الخبير.pdf", pagesize=A4,
                  leftMargin=15*mm, rightMargin=15*mm, topMargin=15*mm, bottomMargin=15*mm,
                  title="تقرير نبراس الشامل").build(S)
print("PDF OK")
