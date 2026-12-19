"use client";

import { useEffect, useRef, useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Activity,
  BarChart3,
  Clock,
} from "lucide-react";
import { SiteContent } from "@/lib/cms/schema";

interface FinEdgeLiveViewProps {
  initialContent: SiteContent;
  initialVersion: number;
  initialUpdatedAt: string;
  isPreview: boolean;
}

interface StatItem {
  id: string;
  category: "Financial Metrics" | "Business Metrics" | "Plan Rates";
  label: string;
  value: string;
  subtext: string;
  positive?: boolean;
  detail: string;
}

function buildStatsFromContent(content: SiteContent): StatItem[] {
  const heroStats: StatItem[] = content.hero.dashboardMetrics.map((m) => ({
    id: `metric-${m.id}`,
    category: "Financial Metrics",
    label: m.label,
    value: m.value,
    subtext: m.change,
    positive: m.positive,
    detail: `Live financial metric synced from mobile business app (${m.change}).`,
  }));

  const trustStats: StatItem[] = content.about.trustIndicators.map((t) => ({
    id: `trust-${t.id}`,
    category: "Business Metrics",
    label: t.label,
    value: t.value,
    subtext: "Verified",
    positive: true,
    detail: t.detail,
  }));

  const pricingStats: StatItem[] = content.pricing.plans.map((p) => ({
    id: `plan-${p.id}`,
    category: "Plan Rates",
    label: `${p.name} Plan`,
    value: `${content.pricing.currency}${new Intl.NumberFormat("en-IN").format(p.price)}`,
    subtext: `per ${p.period}`,
    positive: true,
    detail: p.description,
  }));

  return [...heroStats, ...trustStats, ...pricingStats];
}

export function FinEdgeLiveView({
  initialContent,
  initialVersion,
  initialUpdatedAt,
}: FinEdgeLiveViewProps) {
  const [content, setContent] = useState<SiteContent>(initialContent);
  const [version, setVersion] = useState<number>(initialVersion);
  const [updatedAt, setUpdatedAt] = useState<string>(initialUpdatedAt);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const versionRef = useRef(initialVersion);
  const updatedAtRef = useRef(initialUpdatedAt);

  useEffect(() => {
    versionRef.current = version;
    updatedAtRef.current = updatedAt;
  }, [version, updatedAt]);

  useEffect(() => {
    let active = true;
    let noticeTimer: ReturnType<typeof setTimeout> | null = null;

    async function checkForUpdates() {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch("/api/sites/finedge/content", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          version: number;
          updatedAt: string;
          content: SiteContent;
        };
        if (
          active &&
          (data.version !== versionRef.current ||
            data.updatedAt !== updatedAtRef.current)
        ) {
          setContent(data.content);
          setVersion(data.version);
          setUpdatedAt(data.updatedAt);
          setSyncNotice(`Updated from mobile (v${data.version})`);
          if (noticeTimer) clearTimeout(noticeTimer);
          noticeTimer = setTimeout(() => {
            if (active) setSyncNotice(null);
          }, 4000);
        }
      } catch {
        // Ignore transient polling errors
      }
    }

    const interval = setInterval(checkForUpdates, 2500);
    window.addEventListener("focus", checkForUpdates);
    document.addEventListener("visibilitychange", checkForUpdates);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("finedge-syncora-updates");
      channel.onmessage = () => {
        checkForUpdates();
      };
    }

    let eventSource: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      eventSource = new EventSource("/api/sites/finedge/events");
      eventSource.addEventListener("update", () => {
        checkForUpdates();
      });
    }

    return () => {
      active = false;
      clearInterval(interval);
      if (noticeTimer) clearTimeout(noticeTimer);
      window.removeEventListener("focus", checkForUpdates);
      document.removeEventListener("visibilitychange", checkForUpdates);
      channel?.close();
      eventSource?.close();
    };
  }, []);

  const stats = buildStatsFromContent(content);
  const categories = [
    "All",
    "Financial Metrics",
    "Business Metrics",
    "Plan Rates",
  ];
  const visibleStats =
    selectedCategory === "All"
      ? stats
      : stats.filter((s) => s.category === selectedCategory);

  return (
    <div className="min-h-screen bg-[#FFF8F3] text-slate-900">
      {/* Minimal Clean Header (No Syncora CMS button on top) */}
      <header className="sticky top-0 z-40 border-b border-orange-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 shadow-md shadow-orange-500/20">
              <BarChart3 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold tracking-tight text-slate-950 sm:text-lg">
                {content.company.name} Statistics
              </h1>
              <p className="text-[11px] font-medium text-slate-500">
                Live Business Metrics
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Live • v{version}
            </span>
          </div>
        </div>
      </header>

      {/* Real-time Mobile Sync Toast */}
      {syncNotice && (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full border border-orange-200 bg-white px-4 py-2 text-xs font-semibold text-orange-700 shadow-lg shadow-orange-500/15"
        >
          <RefreshCw className="h-3.5 w-3.5 text-orange-600" />
          <span>{syncNotice}</span>
        </div>
      )}

      {/* Main Statistics View */}
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Category Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-orange-600 text-white shadow-sm shadow-orange-600/20"
                    : "border border-orange-200 bg-white text-slate-600 hover:border-orange-300 hover:text-orange-700"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono text-slate-500">
            <Clock className="h-3.5 w-3.5 text-orange-500" />
            <span>
              Last synced:{" "}
              {new Date(updatedAt).toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Click any statistic card below to inspect details. Updates made on
          mobile sync here automatically.
        </p>

        {/* Click-to-Inspect Statistics Grid */}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleStats.map((stat) => {
            const isExpanded = expandedId === stat.id;
            return (
              <button
                key={stat.id}
                type="button"
                onClick={() =>
                  setExpandedId(isExpanded ? null : stat.id)
                }
                className={`group text-left rounded-2xl border bg-white p-5 transition-all cursor-pointer ${
                  isExpanded
                    ? "border-orange-500 ring-2 ring-orange-500/20 shadow-lg shadow-orange-500/10"
                    : "border-orange-100 shadow-sm hover:border-orange-300 hover:shadow-md"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-orange-700">
                    <Activity className="h-3 w-3" />
                    {stat.category}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 text-orange-600" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400 group-hover:text-orange-600" />
                  )}
                </div>

                <p className="mt-3 text-xs font-semibold text-slate-500">
                  {stat.label}
                </p>

                <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                  {stat.value}
                </p>

                <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold">
                  {stat.positive === false ? (
                    <TrendingDown className="h-3.5 w-3.5 text-rose-600" />
                  ) : (
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  <span
                    className={
                      stat.positive === false
                        ? "text-rose-600"
                        : "text-emerald-600"
                    }
                  >
                    {stat.subtext}
                  </span>
                </div>

                {isExpanded && (
                  <div className="mt-4 border-t border-orange-100 pt-3 text-xs leading-relaxed text-slate-600">
                    <p>{stat.detail}</p>
                    <p className="mt-2 font-mono text-[11px] text-orange-600">
                      Synced version: v{version}
                    </p>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
