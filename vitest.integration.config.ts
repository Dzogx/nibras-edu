import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * W12 — إعداد Vitest المنفصل لاختبارات التكامل ضد Supabase المرحلية.
 *
 * منفصل عمدًا عن `vitest.config.ts` الافتراضي، ولا يُستعمل إلا
 * بتشغيل صريح عبر GitHub Actions (workflow يدوي) أو محليًا بعد
 * ضبط بيئة مرحلية. الحزمة الافتراضية (`npm test`) لا تشمله:
 * ملفاته `*.integration.test.ts` تتخطى نفسها (skipIf) ما لم
 * تُفعَّل بوابة `W12_SUPABASE_INTEGRATION=1` ويجتز الحارس.
 */
export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node",
    include: ["src/lib/data/supabase/w12-integration/*.integration.test.ts"],
    exclude: ["node_modules", ".next"],
    // شبكة حقيقية + إنشاء مستخدمين: مهلات سخية، وملفات متسلسلة
    // حتى لا تتداخل مجسّات التزامن مع بعضها
    testTimeout: 180_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
