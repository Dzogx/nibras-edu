#!/usr/bin/env python3
"""إدراج التاريخ الهجري مع الميلادي (وبالعكس) في وضعيات تاريخ 2AM،
بتحويلات قياسية موثقة (مطابقة للمعتمد في المقررات: فتح الأندلس 711م/92هـ،
القادسية 15هـ/636م، ملاذكرد 1071م/464هـ، حطين 1187م/583م، عين جالوت 1260م/658هـ،
فتح القسطنطينية 1453م/857م، سقوط غرناطة 1492م/897م...)."""
import json, io, re, sys
PAIRS = {622:1, 633:12, 634:13, 636:15, 637:16, 641:20, 642:21, 651:31,
         670:50, 684:64, 711:92, 756:139, 827:212, 846:231, 1071:464, 1086:479,
         1146:541, 1187:583, 1212:609, 1236:633, 1248:646, 1238:636, 1453:857,
         1492:897, 1512:918, 1517:923, 1792:1206, 1299:699}
INV = {v: k for k, v in PAIRS.items()}
log = []
def fix(s: str) -> str:
    def add_ce(m):
        h = int(m.group(1)); c = INV.get(h)
        if c and f"{c}م" not in s[m.start():m.start()+14]:
            log.append((f"{h}هـ", f"{h}هـ/{c}م")); return f"{h}هـ/{c}م"
        return m.group(0)
    def add_hij(m):
        c = int(m.group(1)); h = PAIRS.get(c)
        if h and f"{h}هـ" not in s[m.start():m.start()+14]:
            log.append((f"{c}م", f"{c}م/{h}هـ")); return f"{c}م/{h}هـ"
        return m.group(0)
    s = re.sub(r'(\d{1,4})هـ(?!/)', add_ce, s)
    s = re.sub(r'(\d{3,4})م(?!/)', add_hij, s)
    return s
def walk(o):
    if isinstance(o, str): return fix(o)
    if isinstance(o, list): return [walk(x) for x in o]
    if isinstance(o, dict): return {k: walk(v) for k, v in o.items()}
    return o
path = 'src/data/curriculum-map.json'
m = json.load(io.open(path, encoding='utf-8'))
seg_units = m['السنة الثانية متوسط']['التاريخ']['units']
for u in seg_units:
    for s in u['situations']:
        for k in ('problemSituation','instructions','partialIntegration','product'):
            if k in s and s[k]: s[k] = walk(s[k])
out = json.dumps(m, ensure_ascii=False, indent=2)
io.open(path, 'w', encoding='utf-8').write(out)
io.open('curriculum-map/curriculum-map.json', 'w', encoding='utf-8').write(out)
print(f"replacements: {len(log)}")
for a,b in log[:40]: print('  ',a,'→',b)
