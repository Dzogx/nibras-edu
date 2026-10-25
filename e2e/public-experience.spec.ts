import { expect, test } from "@playwright/test";

test("الصفحة الرئيسية تعرض المدخل العام إلى نبراس", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { name: /حزمة اجتماعيات كاملة/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "جرب عينة كاملة" })).toHaveAttribute("href", "/try");
});

test("تجربة الزائر بلا حساب تفتح واجهة اختيار النشاط", async ({ page }) => {
  await page.goto("/try");

  await expect(page.locator("main")).toBeVisible();
  await expect(page.getByText("السنة الأولى متوسط").first()).toBeVisible();
});
