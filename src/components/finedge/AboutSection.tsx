import { Target, Eye, Award } from "lucide-react";
import { SiteContent } from "@/lib/cms/schema";

interface AboutSectionProps {
  about: SiteContent["about"];
  company: SiteContent["company"];
}

export function AboutSection({ about, company }: AboutSectionProps) {
  return (
    <section id="about" className="bg-white py-20 text-slate-900 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left Narrative */}
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700">
              <Award className="h-3.5 w-3.5" />
              About {company.name} • Est. {company.foundedYear}
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              {about.heading}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              {about.intro}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-500">
              {company.description}
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 transition hover:border-violet-300">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-white">
                  <Target className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                  Our Mission
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {about.mission}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 transition hover:border-violet-300">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1120] text-violet-300">
                  <Eye className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                  Our Vision
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {about.vision}
                </p>
              </div>
            </div>
          </div>

          {/* Right Trust & Credibility Indicators */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl bg-[#0B1120] p-6 text-white shadow-2xl sm:p-8">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                    Trust &amp; Credibility
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold text-white">
                    Institutional Discipline, Measurable Results
                  </h3>
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {about.trustIndicators.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-white/10 bg-[#131C33] p-5 transition hover:border-violet-400/40"
                  >
                    <p className="font-mono text-2xl font-extrabold text-white sm:text-3xl">
                      {item.value}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-violet-300">
                      {item.label}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-violet-200">
                {company.sebiRegistrationNote}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
