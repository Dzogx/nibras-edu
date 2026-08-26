import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { siteConfig } from "@/config/site";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-sand-50">
      <header className="border-b border-sand-200">
        <div className="mx-auto flex h-16 max-w-5xl items-center px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-soft">
              <GraduationCap className="size-6" aria-hidden />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-lg font-black text-ink-900">{siteConfig.nameAr}</span>
              <span className="text-[10px] font-bold tracking-wide text-brand-700">{siteConfig.name}</span>
            </span>
          </Link>
        </div>
      </header>
      <main id="main-content" className="flex flex-1 items-center justify-center px-4 py-10">
        {children}
      </main>
    </div>
  );
}
