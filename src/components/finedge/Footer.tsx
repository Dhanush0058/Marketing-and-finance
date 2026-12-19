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
    <footer className="border-t border-white/10 bg-[#060B18] py-12 text-slate-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 text-sm font-extrabold text-white">
                {company.name.slice(0, 1).toUpperCase()}
              </div>
              <span className="font-display text-lg font-bold text-white">
                {company.name}
              </span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
              {company.description}
            </p>
            <p className="mt-3 text-xs text-slate-500">
              {company.sebiRegistrationNote}
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-white">
              Navigation
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="#about" className="hover:text-white transition">
                  About Us
                </a>
              </li>
              <li>
                <a href="#services" className="hover:text-white transition">
                  Financial Services
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-white transition">
                  Pricing Plans
                </a>
              </li>
              <li>
                <a href="#announcements" className="hover:text-white transition">
                  Announcements
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-white transition">
                  Contact
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-white">
              Syncora / FounderOS Integration
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Managed dynamically via Syncora Content API (siteId:{" "}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-violet-300">
                finedge
              </code>
              ).
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
              <span className="rounded-md border border-white/10 bg-white/5 px-2 py-1">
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
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/20"
            >
              <Layers className="h-3.5 w-3.5" />
              Open Syncora Inspector
            </Link>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {company.name} Financial Services Pvt.
            Ltd. All rights reserved.
          </p>
          <p>Dark Navy • White • Violet FinTech Architecture</p>
        </div>
      </div>
    </footer>
  );
}
