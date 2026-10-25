import { expect, test, type Page } from "@playwright/test";

function captureHydrationWarnings(page: Page) {
  const warnings: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error" && /hydration|didn't match/i.test(text)) {
      warnings.push(text);
    }
  });
  return warnings;
}

test("الصفحة الرئيسية تعرض المدخل العام إلى نبراس", async ({ page }) => {
  const hydrationWarnings = captureHydrationWarnings(page);
  const response = await page.goto("/");

  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { name: /حزمة اجتماعيات كاملة/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "جرب عينة كاملة" })).toHaveAttribute("href", "/try");
  await page.waitForLoadState("networkidle");
  expect(hydrationWarnings).toEqual([]);
});

test("تجربة الزائر بلا حساب تفتح واجهة اختيار النشاط", async ({ page }) => {
  const hydrationWarnings = captureHydrationWarnings(page);
  await page.goto("/try");

  await expect(page.locator("main")).toBeVisible();
  await expect(page.getByText("السنة الأولى متوسط").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(hydrationWarnings).toEqual([]);
});
