import {
  Compass,
  TrendingUp,
  Briefcase,
  ShieldCheck,
  BarChart3,
  Check,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import { SiteContent } from "@/lib/cms/schema";

const ICON_MAP: Record<string, LucideIcon> = {
  Compass,
  TrendingUp,
  Briefcase,
  ShieldCheck,
  BarChart3,
};

interface ServicesSectionProps {
  services: SiteContent["services"];
}

export function ServicesSection({ services }: ServicesSectionProps) {
  return (
    <section
      id="services"
      className="relative border-y border-orange-100 bg-[#FFF8F3] py-20 text-slate-900 sm:py-24"
    >
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-orange-200 bg-white px-3 py-1 text-xs font-semibold text-orange-700">
            Financial Services
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            {services.heading}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
            {services.subheading}
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {services.items.map((service) => {
            const Icon = ICON_MAP[service.icon] || Compass;
            return (
              <div
                key={service.id}
                className="group flex flex-col justify-between rounded-2xl border border-orange-100 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-orange-300 hover:shadow-lg hover:shadow-orange-500/10"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600 ring-1 ring-orange-200 transition group-hover:bg-orange-600 group-hover:text-white">
                      <Icon className="h-6 w-6" />
                    </div>
                    {service.badge && (
                      <span className="rounded-full border border-orange-100 bg-orange-50/70 px-2.5 py-1 text-[11px] font-semibold text-orange-700">
                        {service.badge}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-5 font-display text-xl font-bold text-slate-950">
                    {service.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {service.description}
                  </p>

                  <ul className="mt-5 space-y-2 border-t border-orange-100 pt-4">
                    {service.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs text-slate-600"
                      >
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href="#contact"
                  className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 transition group-hover:text-orange-700"
                >
                  Consult an advisor
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
