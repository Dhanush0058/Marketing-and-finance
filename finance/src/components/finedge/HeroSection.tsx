import {
  ArrowRight,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";
import { SiteContent } from "@/lib/cms/schema";

interface HeroSectionProps {
  hero: SiteContent["hero"];
  companyName: string;
}

export function HeroSection({ hero, companyName }: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#FFF9F5] to-white bg-orange-grid pt-14 pb-20 sm:pt-20 sm:pb-28">
      {/* Ambient orange & warm glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 h-96 w-96 rounded-full bg-orange-400/15 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 h-80 w-80 rounded-full bg-amber-400/15 blur-[110px]"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Copy */}
          <div className="lg:col-span-6 animate-fade-in-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-1.5 text-xs font-semibold text-orange-700">
              <Sparkles className="h-3.5 w-3.5 text-orange-600" />
              <span>{hero.badge}</span>
            </div>

            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
              {hero.heading}
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              {hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#services"
                className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-orange-600/25 transition hover:-translate-y-0.5 hover:bg-orange-500"
              >
                {hero.primaryCtaText}
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#pricing"
                className="inline-flex items-center gap-2 rounded-xl border border-orange-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:-translate-y-0.5 hover:border-orange-400 hover:bg-orange-50"
              >
                {hero.secondaryCtaText}
              </a>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-orange-600" />
                Zero-Commission Direct Advisory
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Dedicated CA &amp; CFA Specialists
              </span>
            </div>
          </div>

          {/* Right Financial Dashboard Visual */}
          <div className="lg:col-span-6">
            <div className="relative rounded-3xl border border-orange-200/80 bg-white p-5 shadow-2xl shadow-orange-950/10 sm:p-6 animate-float-slow">
              <div className="flex items-center justify-between border-b border-orange-100 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">
                    {companyName} Wealth Command
                  </p>
                  <p className="mt-0.5 font-display text-base font-bold text-slate-950">
                    Live Portfolio &amp; Tax Telemetry
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Synced
                </span>
              </div>

              {/* Dynamic Metrics Row */}
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {hero.dashboardMetrics.map((metric) => (
                  <div
                    key={metric.id}
                    className="rounded-xl border border-orange-100 bg-orange-50/45 p-3.5 transition hover:border-orange-300"
                  >
                    <p className="text-[11px] font-medium text-slate-500">
                      {metric.label}
                    </p>
                    <p className="mt-1.5 font-mono text-lg font-bold text-slate-950">
                      {metric.value}
                    </p>
                    <span
                      className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${
                        metric.positive ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      <TrendingUp className="h-3 w-3" />
                      {metric.change}
                    </span>
                  </div>
                ))}
              </div>

              {/* Chart Visual */}
              <div className="mt-5 rounded-xl border border-orange-100 bg-[#FFFBF7] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    Net Worth Trajectory (12M)
                  </span>
                  <span className="font-mono font-bold text-orange-600">
                    XIRR 16.8%
                  </span>
                </div>
                <svg
                  viewBox="0 0 460 130"
                  className="mt-3 h-32 w-full overflow-visible"
                  role="img"
                  aria-label="FinEdge portfolio growth chart"
                >
                  <defs>
                    <linearGradient
                      id="heroAreaOrange"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#F97316"
                        stopOpacity="0.32"
                      />
                      <stop
                        offset="100%"
                        stopColor="#F97316"
                        stopOpacity="0.0"
                      />
                    </linearGradient>
                  </defs>
                  <g stroke="#FED7AA" strokeDasharray="3 3" strokeWidth="1">
                    <line x1="0" y1="25" x2="460" y2="25" />
                    <line x1="0" y1="65" x2="460" y2="65" />
                    <line x1="0" y1="105" x2="460" y2="105" />
                  </g>
                  <path
                    d="M0 105 C55 96, 85 78, 140 82 C195 86, 230 56, 290 52 C345 48, 395 26, 460 18 L460 125 L0 125 Z"
                    fill="url(#heroAreaOrange)"
                  />
                  <path
                    d="M0 105 C55 96, 85 78, 140 82 C195 86, 230 56, 290 52 C345 48, 395 26, 460 18"
                    fill="none"
                    stroke="#EA580C"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="290"
                    cy="52"
                    r="4.5"
                    fill="#EA580C"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <circle
                    cx="460"
                    cy="18"
                    r="5"
                    fill="#10B981"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </svg>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                  <span>JAN</span>
                  <span>MAR</span>
                  <span>MAY</span>
                  <span>JUL</span>
                  <span>SEP</span>
                  <span>DEC</span>
                </div>
              </div>

              {/* Allocation Bar */}
              <div className="mt-4 flex flex-col gap-2 rounded-xl border border-orange-100 bg-orange-50/40 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    Recommended Asset Mix
                  </span>
                  <span className="text-slate-500">Balanced Growth</span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-orange-100">
                  <div className="w-[52%] bg-orange-600" title="Equities 52%" />
                  <div className="w-[28%] bg-amber-500" title="Fixed Income 28%" />
                  <div className="w-[12%] bg-emerald-500" title="Liquid Reserve 12%" />
                  <div className="w-[8%] bg-orange-300" title="Gold / Alt 8%" />
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-orange-600" />
                    Equity 52%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Debt 28%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Liquid 12%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-orange-300" />
                    Gold 8%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
