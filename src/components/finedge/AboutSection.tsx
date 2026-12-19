import { Target, Eye, Award } from "lucide-react";
import { SiteContent } from "@/lib/cms/schema";

interface AboutSectionProps {
  about: SiteContent["about"];
  company: SiteContent["company"];
}

export function AboutSection({ about, company }: AboutSectionProps) {
  return (
    <section
      id="about"
      className="border-t border-orange-100 bg-white py-20 text-slate-900 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left Narrative */}
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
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
              <div className="rounded-2xl border border-orange-100 bg-orange-50/45 p-5 transition hover:border-orange-300">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white">
                  <Target className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                  Our Mission
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {about.mission}
                </p>
              </div>

              <div className="rounded-2xl border border-orange-100 bg-orange-50/45 p-5 transition hover:border-orange-300">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-orange-600 ring-1 ring-orange-200">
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
            <div className="rounded-3xl bg-gradient-to-br from-orange-600 via-orange-600 to-amber-600 p-6 text-white shadow-2xl shadow-orange-600/20 sm:p-8">
              <div className="flex items-center justify-between border-b border-white/20 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-orange-100">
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
                    className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm transition hover:bg-white/15"
                  >
                    <p className="font-mono text-2xl font-extrabold text-white sm:text-3xl">
                      {item.value}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-orange-100">
                      {item.label}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-white/85">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 rounded-xl border border-white/25 bg-white/15 px-4 py-3 text-xs font-medium text-white">
                {company.sebiRegistrationNote}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
