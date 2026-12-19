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
    <section className="relative overflow-hidden bg-[#060B18] bg-navy-grid pt-14 pb-20 sm:pt-20 sm:pb-28">
      {/* Ambient purple & navy glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 h-96 w-96 rounded-full bg-violet-600/20 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 h-80 w-80 rounded-full bg-indigo-500/15 blur-[110px]"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Copy */}
          <div className="lg:col-span-6 animate-fade-in-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3.5 py-1.5 text-xs font-semibold text-violet-200">
              <Sparkles className="h-3.5 w-3.5 text-violet-400" />
              <span>{hero.badge}</span>
            </div>

            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
              {hero.heading}
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              {hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#services"
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-violet-600/25 transition hover:-translate-y-0.5 hover:bg-violet-500"
              >
                {hero.primaryCtaText}
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#pricing"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:-translate-y-0.5 hover:border-violet-400/40 hover:bg-white/10"
              >
                {hero.secondaryCtaText}
              </a>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-violet-400" />
                Zero-Commission Direct Advisory
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Dedicated CA &amp; CFA Specialists
              </span>
            </div>
          </div>

          {/* Right Financial Dashboard Visual */}
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#0F172A] to-[#0B1120] p-5 shadow-2xl shadow-black/60 sm:p-6 animate-float-slow">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    {companyName} Wealth Command
                  </p>
                  <p className="mt-0.5 font-display text-base font-semibold text-white">
                    Live Portfolio &amp; Tax Telemetry
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Synced
                </span>
              </div>

              {/* Dynamic Metrics Row */}
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {hero.dashboardMetrics.map((metric) => (
                  <div
                    key={metric.id}
                    className="rounded-xl border border-white/10 bg-[#131C33]/90 p-3.5 transition hover:border-violet-400/35"
                  >
                    <p className="text-[11px] font-medium text-slate-400">
                      {metric.label}
                    </p>
                    <p className="mt-1.5 font-mono text-lg font-bold text-white">
                      {metric.value}
                    </p>
                    <span
                      className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${
                        metric.positive ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      <TrendingUp className="h-3 w-3" />
                      {metric.change}
                    </span>
                  </div>
                ))}
              </div>

              {/* Chart Visual */}
              <div className="mt-5 rounded-xl border border-white/10 bg-[#080E1D] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">
                    Net Worth Trajectory (12M)
                  </span>
                  <span className="font-mono font-semibold text-violet-300">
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
                      id="heroArea"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#8B5CF6"
                        stopOpacity="0.38"
                      />
                      <stop
                        offset="100%"
                        stopColor="#8B5CF6"
                        stopOpacity="0.0"
                      />
                    </linearGradient>
                  </defs>
                  <g stroke="#1E293B" strokeDasharray="3 3" strokeWidth="1">
                    <line x1="0" y1="25" x2="460" y2="25" />
                    <line x1="0" y1="65" x2="460" y2="65" />
                    <line x1="0" y1="105" x2="460" y2="105" />
                  </g>
                  <path
                    d="M0 105 C55 96, 85 78, 140 82 C195 86, 230 56, 290 52 C345 48, 395 26, 460 18 L460 125 L0 125 Z"
                    fill="url(#heroArea)"
                  />
                  <path
                    d="M0 105 C55 96, 85 78, 140 82 C195 86, 230 56, 290 52 C345 48, 395 26, 460 18"
                    fill="none"
                    stroke="#A78BFA"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="290"
                    cy="52"
                    r="4.5"
                    fill="#8B5CF6"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <circle
                    cx="460"
                    cy="18"
                    r="5"
                    fill="#34D399"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </svg>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                  <span>JAN</span>
                  <span>MAR</span>
                  <span>MAY</span>
                  <span>JUL</span>
                  <span>SEP</span>
                  <span>DEC</span>
                </div>
              </div>

              {/* Allocation Bar */}
              <div className="mt-4 flex flex-col gap-2 rounded-xl border border-white/10 bg-[#111A30] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">
                    Recommended Asset Mix
                  </span>
                  <span className="text-slate-400">Balanced Growth</span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="w-[52%] bg-violet-500" title="Equities 52%" />
                  <div className="w-[28%] bg-indigo-400" title="Fixed Income 28%" />
                  <div className="w-[12%] bg-emerald-400" title="Liquid Reserve 12%" />
                  <div className="w-[8%] bg-amber-400" title="Gold / Alt 8%" />
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-violet-500" />
                    Equity 52%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-indigo-400" />
                    Debt 28%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Liquid 12%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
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
