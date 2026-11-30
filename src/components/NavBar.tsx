import Link from "next/link";
import { navItems, siteConfig } from "@/data/site";

export function NavBar({ onMySpace = false }: { onMySpace?: boolean }) {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-900/10 bg-[#fbfaf6]/72 backdrop-blur-xl">
      <nav aria-label="Main navigation" className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
        <Link href="/" className="shrink-0 text-sm font-semibold tracking-wide text-slate-900">
          {siteConfig.site.navTitle}
        </Link>
        <div className="flex items-center gap-5 text-sm font-medium text-slate-600 lg:gap-7">
          <div className="hidden items-center gap-5 md:flex lg:gap-7">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={onMySpace ? `/${item.href}` : item.href}
                className="transition hover:text-slate-950"
              >
                {item.label}
              </a>
            ))}
          </div>
          <Link
            href="/my-space/"
            aria-current={onMySpace ? "page" : undefined}
            className="whitespace-nowrap rounded-lg border border-teal-800/15 px-3 py-2 font-semibold text-teal-800 transition hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 aria-[current=page]:bg-teal-100"
          >
            My Space
          </Link>
        </div>
      </nav>
    </header>
  );
}
