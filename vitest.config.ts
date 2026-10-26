import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  /* اختبارات المكوّنات (official-memo-sheet.test.tsx) تُصرف JSX بالمحوّل
     التلقائي — بلا هذا كان «React is not defined» في بيئة node. */
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "node",
    include: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "scripts/**/*.test.ts",
    ],
    exclude: ["node_modules", ".next", "e2e/**"],
    globals: true,
    /* التغطية: npm run test:coverage  (أو npm test -- --coverage)
       المزوّد v8 المطابق لإصدار vitest — @vitest/coverage-v8 في devDependencies.
       الهدف ليس رقمًا مئة، بل أن طبقتَي قاعدة المعرفة (kb-memo وlookup)
       اختبارهما كاملًا لأنهما قلب قاعدة «لا includes() للانتماء». */
    coverage: {
      provider: "v8",
      /* المجموعة فيها 12 إخفاقًا من الأساس (سابقة لمشروع قاعدة المعرفة)،
         وبلا هذا الخيار يكتم vitest تقرير التغطية كلما فشل أي اختبار */
      reportOnFailure: true,
      reporter: ["text-summary", "text", "html"],
      reportsDirectory: "./coverage",
      include: ["src/**/*.ts", "src/**/*.tsx"],
      exclude: [
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
        "src/**/__tests__/**",
        "src/data/curriculum-test-fixtures.ts",
      ],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
