#!/usr/bin/env bash
# جسر CI بدون GitHub Actions: يُنفَّذ تلقائيًا قبل كل next build (محليًا وعلى Vercel).
# يكسر البناء عند انحراف حقيقي، ويتخطى بلطف أي أداة غائبة في بيئة مقلمة (لا 127 أبدًا).
set -uo pipefail
cd "$(dirname "$0")/.."

echo "▸ prebuild: تطابق نسختي الخريطة (بايت-بايت)"
node -e 'const fs=require("fs");const a=fs.readFileSync("src/data/curriculum-map.json");const b=fs.readFileSync("curriculum-map/curriculum-map.json");if(!a.equals(b)){console.error("❌ انحراف بين نسختي الخريطة");process.exit(1)}' || exit 1

if [ -x node_modules/.bin/vitest ]; then
  echo "▸ prebuild: اختبارات سلامة الخريطة"
  node_modules/.bin/vitest run src/data/curriculum-map-integrity.test.ts || exit 1
else
  echo "⚠ prebuild: vitest غير متاح في هذه البيئة — تخطٍّ لطيف"
fi

if [ -x node_modules/.bin/tsx ]; then
  echo "▸ prebuild: مصحات kb-lint (أخطاء=0)"
  node_modules/.bin/tsx scripts/kb-lint.ts || exit 1
else
  echo "⚠ prebuild: tsx غير متاح في هذه البيئة — تخطٍّ لطيف"
fi

echo "✓ prebuild أخضر — يُسمح بالبناء"
