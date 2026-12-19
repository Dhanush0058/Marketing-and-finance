"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { SiteContent } from "@/lib/cms/types";

const SITE_ID = "growthx";
const POLL_INTERVAL_MS = 4000;

function formatTimestamp(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function GrowthXSite() {
  const searchParams = useSearchParams();
  const isPreview =
    searchParams.get("preview") === "true" || searchParams.get("mode") === "preview";

  const [content, setContent] = useState<SiteContent | null>(null);
  const [version, setVersion] = useState<number | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [previewModeLabel, setPreviewModeLabel] = useState<string>("published");
  const [previewNeedsKey, setPreviewNeedsKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [changedPlanIds, setChangedPlanIds] = useState<Set<string>>(new Set());
  const [changedStatIds, setChangedStatIds] = useState<Set<string>>(new Set());
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentRef = useRef<SiteContent | null>(null);
  const versionRef = useRef<number | null>(null);

  useEffect(() => {
    contentRef.current = content;
    versionRef.current = version;
  }, [content, version]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const fetchContent = useCallback(
    async ({ isLiveUpdate = false } = {}) => {
      let url = `/api/sites/${SITE_ID}/content`;
      const headers: Record<string, string> = {};
      if (isPreview) {
        url += "?mode=preview";
        const key = sessionStorage.getItem("syncora_api_key") || "";
        if (key) headers["X-API-Key"] = key;
      }

      try {
        const res = await fetch(url, { headers, cache: "no-store" });
        if (res.status === 401 && isPreview) {
          setPreviewNeedsKey(true);
          throw new Error(
            "Preview mode requires a valid Syncora API key. Click 'Enter API Key' above."
          );
        }
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Server responded with HTTP ${res.status}`);
        }
        const data = await res.json();
        const prev = contentRef.current;

        if (isLiveUpdate && prev) {
          const prevPlanMap = new Map(
            (prev.marketingPlans?.items || []).map((p) => [p.id, JSON.stringify(p)])
          );
          const changedPlans = new Set<string>();
          for (const plan of data.content?.marketingPlans?.items || []) {
            if (prevPlanMap.get(plan.id) !== JSON.stringify(plan)) {
              changedPlans.add(plan.id);
            }
          }
          setChangedPlanIds(changedPlans);

          const prevStatMap = new Map((prev.hero?.stats || []).map((s) => [s.id, s]));
          const changedStats = new Set<string>();
          for (const st of data.content?.hero?.stats || []) {
            const oldSt = prevStatMap.get(st.id);
            if (!oldSt || oldSt.value !== st.value || oldSt.label !== st.label) {
              changedStats.add(st.id);
            }
          }
          setChangedStatIds(changedStats);

          setTimeout(() => {
            setChangedPlanIds(new Set());
            setChangedStatIds(new Set());
          }, 2200);
        }

        setContent(data.content);
        setVersion(data.version);
        setUpdatedAt(data.updatedAt);
        setPreviewModeLabel(data.mode || "published");
        setPreviewNeedsKey(false);
        setError(null);
        setLoading(false);

        if (data.content?.agency) {
          document.title = `${data.content.agency.name} — Statistics & Marketing Plans`;
        }

        if (isLiveUpdate) {
          showToast(`Synced live from app • v${data.version}`);
        }
      } catch (err) {
        setLoading(false);
        if (!contentRef.current) {
          setError(err instanceof Error ? err.message : "Failed to load content.");
        }
      }
    },
    [isPreview, showToast]
  );

  useEffect(() => {
    fetchContent();
  }, [fetchContent]);

  // Real-time SSE sync + polling fallback
  useEffect(() => {
    if (isPreview) return;

    let es: EventSource | null = null;
    try {
      es = new EventSource(`/api/sites/${SITE_ID}/events`);
      es.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (
            (payload.type === "content_updated" || payload.type === "rollback") &&
            payload.version !== versionRef.current
          ) {
            fetchContent({ isLiveUpdate: true });
          }
        } catch {
          // Ignore malformed event
        }
      };
    } catch {
      // Polling fallback below
    }

    const poll = setInterval(async () => {
      if (document.hidden || versionRef.current === null) return;
      try {
        const res = await fetch(`/api/sites/${SITE_ID}/meta`, { cache: "no-store" });
        if (!res.ok) return;
        const meta = await res.json();
        if (meta.version && meta.version !== versionRef.current) {
          fetchContent({ isLiveUpdate: true });
        }
      } catch {
        // Silent retry
      }
    }, POLL_INTERVAL_MS);

    return () => {
      es?.close();
      clearInterval(poll);
    };
  }, [isPreview, fetchContent]);

  const handleEnterPreviewKey = () => {
    const entered = window.prompt("Enter your Syncora API Key to preview draft content:");
    if (entered && entered.trim()) {
      sessionStorage.setItem("syncora_api_key", entered.trim());
      fetchContent();
    }
  };

  const renderHeroHeading = (heading: string) => {
    const parts = heading.split(". ").filter(Boolean);
    if (parts.length >= 2) {
      return (
        <>
          {parts[0]}. <span className="accent">{parts.slice(1).join(". ")}</span>
        </>
      );
    }
    return heading;
  };

  const allPlans = content?.marketingPlans?.items || [];
  const statuses = [
    "All",
    ...Array.from(new Set(allPlans.map((p) => p.status).filter(Boolean))),
  ];
  const filteredPlans =
    statusFilter === "All"
      ? allPlans
      : allPlans.filter((p) => p.status === statusFilter);

  return (
    <>
      {/* Preview Mode Banner */}
      {isPreview && (
        <div className="preview-banner">
          <div className="container preview-banner__inner">
            <div className="preview-banner__info">
              <span className="preview-pill">PREVIEW MODE</span>
              <span>
                {previewNeedsKey
                  ? "Preview mode requires your Syncora API key to load draft content."
                  : previewModeLabel === "preview"
                  ? "Viewing unpublished draft content. Live visitors still see the published site."
                  : "No unpublished draft found — currently displaying live published content."}
              </span>
            </div>
            <div className="preview-banner__actions">
              <button className="preview-btn" type="button" onClick={handleEnterPreviewKey}>
                Enter API Key
              </button>
              <Link href="/" className="preview-btn preview-btn--ghost">
                Exit Preview
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Clean Light Green & White Header */}
      <header className="site-header">
        <div className="container header-inner">
          <a href="#statistics" className="brand" aria-label="Home">
            <span className="brand-mark">
              {content?.agency?.logoMark || content?.agency?.name?.slice(0, 2).toUpperCase() || "GX"}
            </span>
            <span className="brand-name">{content?.agency?.name || "GrowthX"}</span>
          </a>

          <nav className="header-nav" aria-label="Primary">
            <a href="#statistics">Statistics</a>
            <a href="#plans">Marketing Plans</a>
          </nav>

          <div className="live-pill" title="Updates automatically when a founder creates or edits a plan in the app">
            <span className="status-dot" />
            <span>Live Sync • v{version ?? 1}</span>
          </div>
        </div>
      </header>

      {/* Loading State */}
      {loading && (
        <div className="loading-state" role="status" aria-live="polite">
          <div className="container loading-inner">
            <div className="spinner" />
            <p>Loading live statistics &amp; marketing plans…</p>
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && error && !content && (
        <div className="error-state">
          <div className="container error-card">
            <h2>Unable to load website content</h2>
            <p>{error}</p>
            <button className="btn btn--green" type="button" onClick={() => fetchContent()}>
              Retry Connection
            </button>
          </div>
        </div>
      )}

      {/* Statistics + Agency Marketing Plans View */}
      {content && (
        <main>
          {/* 1. Live Statistics */}
          <section id="statistics" className="stats-section">
            <div className="container">
              <div className="hero-header">
                <div>
                  <div className="eyebrow">Live Agency Statistics</div>
                  <h1 className="hero-title">{renderHeroHeading(content.hero.heading)}</h1>
                  <p className="hero-description">{content.hero.description}</p>
                </div>

                <div className="roas-card" aria-label="Live ROAS benchmark">
                  <div className="roas-top">
                    <div>
                      <div className="roas-label">
                        {content.hero.visualCaption || "Average client ROAS"}
                      </div>
                      <div className="roas-value">{content.hero.visualMetric || "4.6x"}</div>
                    </div>
                    <span className="roas-chip">▲ Live Metric</span>
                  </div>
                  <svg
                    className="roas-chart"
                    viewBox="0 0 360 110"
                    fill="none"
                    role="img"
                    aria-label="Growth trajectory chart"
                  >
                    <defs>
                      <linearGradient
                        id="gxGreenLine"
                        x1="0"
                        y1="0"
                        x2="360"
                        y2="0"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#22c55e" />
                        <stop offset="100%" stopColor="#15803d" />
                      </linearGradient>
                      <linearGradient
                        id="gxGreenArea"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="110"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#22c55e" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M8 92 C60 88, 95 68, 145 64 C195 60, 225 42, 275 30 C315 22, 336 16, 352 12 L352 106 L8 106 Z"
                      fill="url(#gxGreenArea)"
                    />
                    <path
                      d="M8 92 C60 88, 95 68, 145 64 C195 60, 225 42, 275 30 C315 22, 336 16, 352 12"
                      stroke="url(#gxGreenLine)"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <circle cx="145" cy="64" r="4.5" fill="#16a34a" />
                    <circle cx="275" cy="30" r="4.5" fill="#16a34a" />
                    <circle cx="352" cy="12" r="6" fill="#ffffff" stroke="#16a34a" strokeWidth="3" />
                  </svg>
                  {content.hero.visualSubLabel && (
                    <div className="roas-sub">{content.hero.visualSubLabel}</div>
                  )}
                </div>
              </div>

              {(content.hero.stats || []).length > 0 && (
                <div className="stats-grid">
                  {content.hero.stats!.map((s) => (
                    <div
                      key={s.id}
                      className={`stat-card${changedStatIds.has(s.id) ? " sync-updated" : ""}`}
                    >
                      <div className="stat-value">{s.value}</div>
                      <div className="stat-label">{s.label}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 2. Agency Marketing Plans & Next Steps */}
          <section id="plans" className="plans-section">
            <div className="container">
              <div className="section-header">
                <span className="eyebrow">
                  {content.marketingPlans?.eyebrow || "Agency Marketing Plans"}
                </span>
                <h2 className="section-title">
                  {content.marketingPlans?.heading || "Active Growth Roadmap & Next Steps"}
                </h2>
                <p className="section-subtitle">
                  {content.marketingPlans?.description ||
                    "Live marketing plans created by founders in the app."}
                </p>
              </div>

              {statuses.length > 1 && (
                <div className="plan-filters">
                  {statuses.map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`filter-pill${statusFilter === st ? " active" : ""}`}
                      onClick={() => setStatusFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}

              <div className="plans-grid">
                {filteredPlans.map((plan) => {
                  const isActive = plan.status.toLowerCase() === "active";
                  return (
                    <article
                      key={plan.id}
                      className={`plan-card${isActive ? " plan-card--active" : ""}${
                        changedPlanIds.has(plan.id) ? " sync-updated" : ""
                      }`}
                    >
                      <div className="plan-top">
                        <span className={`plan-status${isActive ? " plan-status--active" : ""}`}>
                          {plan.status}
                        </span>
                        <span className="plan-timeline">{plan.timeline}</span>
                      </div>

                      <div className="plan-channel">{plan.channel}</div>
                      <h3 className="plan-title">{plan.title}</h3>
                      <p className="plan-objective">{plan.objective}</p>

                      <div className="plan-steps-label">What&apos;s Next</div>
                      <ol className="plan-steps">
                        {(plan.steps || []).map((step, idx) => (
                          <li key={idx}>
                            <span className="step-num">{idx + 1}</span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>

                      {plan.owner && <div className="plan-footer">{plan.owner}</div>}
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Minimal Footer */}
      {content && (
        <footer className="site-footer">
          <div className="container footer-inner">
            <span>{content.agency.copyright || `© ${content.agency.name}`}</span>
            <span>
              siteId: {SITE_ID} • v{version ?? 1} • Last synced: {formatTimestamp(updatedAt)}
            </span>
          </div>
        </footer>
      )}

      {/* Live Sync Toast */}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </>
  );
}
