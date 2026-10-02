# -*- coding: utf-8 -*-
"""md-to-pdf — محوّل محدود (عناوين/جداول/نقاط/فقرات) لتقارير عربية RTL بخط Amiri.
التشغيل: python3 scripts/md-to-pdf.py <in.md> <out.pdf>"""
import re
import sys
import arabic_reshaper
from bidi.algorithm import get_display
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT, TA_CENTER
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

pdfmetrics.registerFont(TTFont("Amiri", "/home/user/.fonts/Amiri-Regular.ttf"))
pdfmetrics.registerFont(TTFont("AmiriB", "/home/user/.fonts/Amiri-Bold.ttf"))

def ar(t: str) -> str:
    """تشكيل كل مقطع عربي ثم إعادة تركيب وسوم الغلط حوله (الوسوم ASCII تبقى خارج التشكيل)."""
    parts = re.split(r"\*\*(.+?)\*\*", t)
    out = []
    for idx, p in enumerate(parts):
        if not p:
            continue
        shaped = get_display(arabic_reshaper.reshape(p))
        out.append(f"<b>{shaped}</b>" if idx % 2 == 1 else shaped)
    return "".join(out)

H1 = ParagraphStyle("H1", fontName="AmiriB", fontSize=16, leading=24, alignment=TA_RIGHT, spaceBefore=14, spaceAfter=8, textColor=colors.HexColor("#14532D"))
H2 = ParagraphStyle("H2", fontName="AmiriB", fontSize=13.5, leading=20, alignment=TA_RIGHT, spaceBefore=12, spaceAfter=6, textColor=colors.HexColor("#1F7060"))
H3 = ParagraphStyle("H3", fontName="AmiriB", fontSize=12, leading=17, alignment=TA_RIGHT, spaceBefore=10, spaceAfter=5, textColor=colors.HexColor("#1F7060"))
BD = ParagraphStyle("BD", fontName="Amiri", fontSize=10.5, leading=16.5, alignment=TA_RIGHT, spaceAfter=5)
BL = ParagraphStyle("BL", parent=BD, rightIndent=8 * mm, bulletIndent=2 * mm)
TC = ParagraphStyle("TC", fontName="Amiri", fontSize=9, leading=13, alignment=TA_RIGHT)

inp, outp = sys.argv[1], sys.argv[2]
story = []
lines = open(inp, encoding="utf-8").read().split("\n")
i = 0
while i < len(lines):
    line = lines[i]
    if line.startswith("|"):
        rows = []
        while i < len(lines) and lines[i].startswith("|"):
            cells = [c.strip() for c in lines[i].split("|")[1:-1]]
            if not all(re.fullmatch(r":?-{2,}:?", c) for c in cells):
                rows.append(cells)
            i += 1
        ncols = max(len(r) for r in rows)
        data = [[Paragraph(ar(c), TC) for c in (r + [""] * (ncols - len(r)))] for r in rows]
        t = Table(data, colWidths=[170 * mm / ncols] * ncols, repeatRows=1)
        t.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#BBBBBB")),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E8F9F9")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        story += [t, Spacer(1, 4 * mm)]
        continue
    if line.startswith("### "):
        story.append(Paragraph(ar(line[4:]), H3))
    elif line.startswith("## "):
        story.append(Paragraph(ar(line[3:]), H2))
    elif line.startswith("# "):
        story.append(Paragraph(ar(line[2:]), H1))
    elif line.startswith("- "):
        story.append(Paragraph(ar(line[2:]), BL, bulletText="•"))
    elif line.strip():
        story.append(Paragraph(ar(line), BD))
    i += 1

SimpleDocTemplate(outp, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm,
                  topMargin=15 * mm, bottomMargin=15 * mm,
                  title="تقرير الخبير المحكم — نبراس").build(story)
print("✓", outp)
