#!/usr/bin/env bash
# جسر CI بدون GitHub Actions: يُنفَّذ تلقائيًا قبل كل next build (محليًا وعلى Vercel).
# يكسر البناء إن انحرفت الخريطة أو فسدت مصحاتها — نفس روح kb-integrity.yml المحجوز.
set -euo pipefail
cd "$(dirname "$0")/.."
echo "▸ prebuild: تطابق نسختي الخريطة"
cmp -s src/data/curriculum-map.json curriculum-map/curriculum-map.json
echo "▸ prebuild: اختبارات سلامة الخريطة"
npx vitest run src/data/curriculum-map-integrity.test.ts --reporter=basic >/dev/null 2>&1 || npx vitest run src/data/curriculum-map-integrity.test.ts
echo "▸ prebuild: مصحات kb-lint (أخطاء=0)"
npx tsx scripts/kb-lint.ts | head -1
npx tsx scripts/kb-lint.ts >/dev/null 2>&1
echo "✓ prebuild أخضر — يُسمح بالبناء"
