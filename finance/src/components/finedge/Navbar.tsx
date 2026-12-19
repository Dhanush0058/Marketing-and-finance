"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X, ArrowUpRight, Layers } from "lucide-react";

interface NavbarProps {
  companyName: string;
  primaryCtaText: string;
}

const NAV_LINKS = [
  { label: "About", href: "#about" },
  { label: "Services", href: "#services" },
  { label: "Pricing", href: "#pricing" },
  { label: "Announcements", href: "#announcements" },
  { label: "Contact", href: "#contact" },
];

export function Navbar({ companyName, primaryCtaText }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-orange-100 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 shadow-lg shadow-orange-500/25 ring-1 ring-orange-400/30 transition-transform group-hover:scale-105">
            <span className="font-display text-base font-extrabold text-white">
              {companyName.slice(0, 1).toUpperCase()}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-display text-lg font-bold tracking-tight text-slate-950">
              {companyName}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-orange-600">
              Wealth &amp; Advisory
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-slate-600 transition-colors hover:text-orange-600"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/syncora"
            className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50/80 px-3 py-2 text-xs font-semibold text-orange-700 transition hover:border-orange-300 hover:bg-orange-100"
            title="Open Syncora CMS Inspector"
          >
            <Layers className="h-3.5 w-3.5 text-orange-600" />
            Syncora CMS
          </Link>
          <a
            href="#pricing"
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-orange-600/25 transition hover:bg-orange-500"
          >
            {primaryCtaText}
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg border border-orange-200 p-2 text-slate-700 hover:bg-orange-50 hover:text-orange-700 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-orange-100 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col space-y-3">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-orange-50 hover:text-orange-700"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2 flex flex-col gap-2 border-t border-orange-100">
              <Link
                href="/syncora"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm font-semibold text-orange-700"
              >
                <Layers className="h-4 w-4 text-orange-600" />
                Syncora CMS Console
              </Link>
              <a
                href="#pricing"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                {primaryCtaText}
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
