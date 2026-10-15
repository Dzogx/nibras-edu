import type { Metadata, Viewport } from "next";
import { Cairo, Tajawal, Amiri } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { siteConfig } from "@/config/site";
import { defaultLocale, locales, type Locale } from "@/i18n/config";
import { I18nProvider } from "@/i18n/i18n-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { Toaster } from "@/components/ui/toast";

/* نظام الخطوط v2 «التحرير والتذهيب»: الأميري للعناوين الكبرى (روح المخطوط) · Cairo للعناوين · Tajawal للنصوص */
const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});
const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-tajawal",
  display: "swap",
});
const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${siteConfig.nameAr} | ${siteConfig.name}`,
    template: `%s | ${siteConfig.nameAr}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  appleWebApp: {
    capable: true,
    title: siteConfig.nameAr,
    statusBarStyle: "default",
  },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1a5c4f",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get("nibras_locale")?.value;
  const locale: Locale = locales.includes(
    (cookieLocale ?? defaultLocale) as Locale,
  )
    ? ((cookieLocale ?? defaultLocale) as Locale)
    : defaultLocale;
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={dir} className={`${cairo.variable} ${tajawal.variable} ${amiri.variable}`}>
      <body className="min-h-screen font-sans">
        {/* تفعيل الوضع الداكن + شخصية «الدفتر» قبل أول رسم — بلا وميض */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('nibras-theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');var p=localStorage.getItem('nibras_personality');document.documentElement.dataset.personality=(p==='classic')?'classic':'notebook';}catch(e){}})();",
          }}
        />
        <a
          href="#main-content"
          className="skip-link inline-flex min-h-11 items-center rounded-lg bg-brand-700 px-4 py-3 text-sm font-bold text-white"
        >
          تخطَّ إلى المحتوى الرئيسي
        </a>
        <QueryProvider>
          <I18nProvider locale={locale}>
            {children}
            <Toaster />
          </I18nProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
