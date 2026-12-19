import Link from "next/link";
import { Layers } from "lucide-react";
import { SiteContent } from "@/lib/cms/schema";

interface FooterProps {
  company: SiteContent["company"];
  version: number;
  updatedAt: string;
}

export function Footer({ company, version, updatedAt }: FooterProps) {
  return (
    <footer className="border-t border-orange-100 bg-[#FFF8F3] py-12 text-slate-600">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 to-orange-600 text-sm font-extrabold text-white">
                {company.name.slice(0, 1).toUpperCase()}
              </div>
              <span className="font-display text-lg font-bold text-slate-950">
                {company.name}
              </span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600">
              {company.description}
            </p>
            <p className="mt-3 text-xs text-slate-500">
              {company.sebiRegistrationNote}
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Navigation
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="#about" className="hover:text-orange-600 transition">
                  About Us
                </a>
              </li>
              <li>
                <a href="#services" className="hover:text-orange-600 transition">
                  Financial Services
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-orange-600 transition">
                  Pricing Plans
                </a>
              </li>
              <li>
                <a
                  href="#announcements"
                  className="hover:text-orange-600 transition"
                >
                  Announcements
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-orange-600 transition">
                  Contact
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Syncora / FounderOS Integration
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Managed dynamically via Syncora Content API (siteId:{" "}
              <code className="rounded bg-orange-100 px-1.5 py-0.5 font-mono text-orange-700">
                finedge
              </code>
              ).
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-mono text-slate-600">
              <span className="rounded-md border border-orange-200 bg-white px-2 py-1 text-orange-700">
                v{version}
              </span>
              <span>
                Updated{" "}
                {new Date(updatedAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
            <Link
              href="/syncora"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-white px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-50"
            >
              <Layers className="h-3.5 w-3.5" />
              Open Syncora Inspector
            </Link>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-orange-200/60 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {company.name} Financial Services Pvt.
            Ltd. All rights reserved.
          </p>
          <p>Orange &amp; White FinTech Architecture</p>
        </div>
      </div>
    </footer>
  );
}
