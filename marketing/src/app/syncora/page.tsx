"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { InquiryRecord, SiteContent } from "@/lib/cms/types";
import "./syncora.css";

const SITE_ID = "growthx";
const DEFAULT_KEY = "syncora-growthx-demo-key-2026";

interface ManagedData {
  siteId: string;
  version: number;
  hasUnpublishedDraft: boolean;
  historyCount: number;
  inquiryCount: number;
  published: SiteContent;
  draft: SiteContent | null;
}

interface HistoryRow {
  id: string;
  version: number;
  timestamp: string;
  actor: string;
  action: string;
  note: string;
  changedPaths: string[];
  packagesSummary: Array<{ id: string; name: string; price: number }>;
}

interface PkgEdit {
  id: string;
  name: string;
  price: number;
  badge: string;
}

interface StatEdit {
  id: string;
  value: string;
  label: string;
}

interface PromoEdit {
  id: string;
  title: string;
  active: boolean;
  discountBadge: string;
  code: string;
  validUntil: string;
}

function formatDate(iso?: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function SyncoraPage() {
  const [apiKey, setApiKey] = useState(DEFAULT_KEY);
  const [connected, setConnected] = useState(false);
  const [authStatus, setAuthStatus] = useState("Disconnected");
  const [managed, setManaged] = useState<ManagedData | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [historyVersion, setHistoryVersion] = useState<number>(1);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [activeTab, setActiveTab] = useState<"structured" | "json" | "history" | "inquiries" | "api">(
    "structured"
  );
  const [origin, setOrigin] = useState("http://localhost:3000");

  // Structured editor state
  const [agencyName, setAgencyName] = useState("");
  const [agencyTagline, setAgencyTagline] = useState("");
  const [agencyDesc, setAgencyDesc] = useState("");
  const [heroBadge, setHeroBadge] = useState("");
  const [heroHeading, setHeroHeading] = useState("");
  const [heroDesc, setHeroDesc] = useState("");
  const [heroCta, setHeroCta] = useState("");
  const [heroVisualMetric, setHeroVisualMetric] = useState("");
  const [statEdits, setStatEdits] = useState<StatEdit[]>([]);
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactAddress, setContactAddress] = useState("");
  const [contactHours, setContactHours] = useState("");
  const [annActive, setAnnActive] = useState(true);
  const [annBadge, setAnnBadge] = useState("");
  const [annMsg, setAnnMsg] = useState("");
  const [pkgEdits, setPkgEdits] = useState<PkgEdit[]>([]);
  const [promoEdits, setPromoEdits] = useState<PromoEdit[]>([]);
  const [changeNote, setChangeNote] = useState("");

  // New Founder Marketing Plan form (simulates mobile app)
  const [newPlanTitle, setNewPlanTitle] = useState("");
  const [newPlanChannel, setNewPlanChannel] = useState("Social Media");
  const [newPlanStatus, setNewPlanStatus] = useState("Active");
  const [newPlanTimeline, setNewPlanTimeline] = useState("Next 30 Days");
  const [newPlanObjective, setNewPlanObjective] = useState("");
  const [newPlanSteps, setNewPlanSteps] = useState("");

  // JSON Patch editor state
  const [jsonPatch, setJsonPatch] = useState(
    JSON.stringify(
      {
        hero: {
          stats: [{ id: "stat-campaigns", value: "720+", label: "Campaigns Launched" }],
        },
      },
      null,
      2
    )
  );
  const [jsonNote, setJsonNote] = useState("");

  // Console outputs & toast
  const [structuredOut, setStructuredOut] = useState<{ text: string; isErr: boolean } | null>(null);
  const [jsonOut, setJsonOut] = useState<{ text: string; isErr: boolean } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3400);
  }, []);

  const apiCall = useCallback(
    async (path: string, key: string, options: RequestInit = {}) => {
      const res = await fetch(path, {
        ...options,
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": key,
          ...(options.headers || {}),
        },
      });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, data };
    },
    []
  );

  const populateEditor = useCallback((content: SiteContent) => {
    setAgencyName(content.agency?.name || "");
    setAgencyTagline(content.agency?.tagline || "");
    setAgencyDesc(content.agency?.description || "");
    setHeroBadge(content.hero?.badge || "");
    setHeroHeading(content.hero?.heading || "");
    setHeroDesc(content.hero?.description || "");
    setHeroCta(content.hero?.primaryCta?.label || "");
    setHeroVisualMetric(content.hero?.visualMetric || "4.6x");
    setStatEdits(
      (content.hero?.stats || []).map((s) => ({
        id: s.id,
        value: s.value,
        label: s.label,
      }))
    );
    setContactEmail(content.contact?.email || "");
    setContactPhone(content.contact?.phone || "");
    setContactAddress(content.contact?.address || "");
    setContactHours(content.contact?.officeHours || "");

    const ann = (content.campaignAnnouncements || [])[0];
    setAnnActive(ann ? ann.active !== false : false);
    setAnnBadge(ann?.badge || "");
    setAnnMsg(ann?.message || "");

    setPkgEdits(
      (content.packages?.items || []).map((p) => ({
        id: p.id,
        name: p.name,
        price: p.price,
        badge: p.badge || "",
      }))
    );
    setPromoEdits(
      (content.promotions?.items || []).map((pr) => ({
        id: pr.id,
        title: pr.title,
        active: pr.active !== false,
        discountBadge: pr.discountBadge,
        code: pr.code || "",
        validUntil: pr.validUntil || "",
      }))
    );
  }, []);

  const loadHistory = useCallback(
    async (key: string) => {
      const res = await apiCall(`/api/sites/${SITE_ID}/history`, key);
      if (res.ok) {
        setHistory(res.data.history || []);
        setHistoryVersion(res.data.currentVersion ?? 1);
      }
    },
    [apiCall]
  );

  const loadInquiries = useCallback(
    async (key: string) => {
      const res = await apiCall(`/api/sites/${SITE_ID}/inquiries`, key);
      if (res.ok) {
        setInquiries(res.data.inquiries || []);
      }
    },
    [apiCall]
  );

  const refreshAll = useCallback(
    async (keyToUse: string) => {
      const res = await apiCall(`/api/sites/${SITE_ID}/manage`, keyToUse);
      if (!res.ok) {
        setConnected(false);
        setAuthStatus(res.status === 401 ? "Invalid API Key" : `Error (${res.status})`);
        showToast(res.data.error || "Authentication failed.");
        return;
      }
      sessionStorage.setItem("syncora_api_key", keyToUse);
      setConnected(true);
      setAuthStatus("Connected ✓");
      setManaged(res.data);
      populateEditor(res.data.draft || res.data.published);
      await Promise.all([loadHistory(keyToUse), loadInquiries(keyToUse)]);
    },
    [apiCall, loadHistory, loadInquiries, populateEditor, showToast]
  );

  useEffect(() => {
    setOrigin(window.location.origin);
    const saved = sessionStorage.getItem("syncora_api_key") || DEFAULT_KEY;
    setApiKey(saved);
    refreshAll(saved);
  }, [refreshAll]);

  const collectStructuredPatch = () => {
    const currentAnnId =
      managed?.published?.campaignAnnouncements?.[0]?.id || "ann-q4-growth";
    return {
      agency: { name: agencyName.trim(), tagline: agencyTagline.trim(), description: agencyDesc.trim() },
      hero: {
        badge: heroBadge.trim(),
        heading: heroHeading.trim(),
        description: heroDesc.trim(),
        visualMetric: heroVisualMetric.trim(),
        stats: statEdits.map((s) => ({
          id: s.id,
          value: s.value.trim(),
          label: s.label.trim(),
        })),
        primaryCta: { label: heroCta.trim() },
      },
      contact: {
        email: contactEmail.trim(),
        phone: contactPhone.trim(),
        address: contactAddress.trim(),
        officeHours: contactHours.trim(),
      },
      campaignAnnouncements: [
        { id: currentAnnId, active: annActive, badge: annBadge.trim(), message: annMsg.trim() },
      ],
      packages: {
        items: pkgEdits.map((p) => ({
          id: p.id,
          name: p.name.trim(),
          price: Number(p.price),
          badge: p.badge.trim(),
        })),
      },
      promotions: {
        items: promoEdits.map((pr) => ({
          id: pr.id,
          active: pr.active,
          discountBadge: pr.discountBadge.trim(),
          code: pr.code.trim(),
          validUntil: pr.validUntil.trim(),
        })),
      },
    };
  };

  const sendPatch = async (
    updates: Record<string, unknown>,
    mode: "publish" | "draft",
    note: string,
    target: "structured" | "json"
  ) => {
    const res = await apiCall(`/api/sites/${SITE_ID}/content`, apiKey, {
      method: "PATCH",
      body: JSON.stringify({ updates, mode, actor: "syncora-console", note }),
    });
    const out = { text: JSON.stringify({ httpStatus: res.status, ...res.data }, null, 2), isErr: !res.ok };
    if (target === "structured") setStructuredOut(out);
    else setJsonOut(out);

    if (!res.ok) {
      showToast("Validation failed! Check output below.");
      return;
    }
    showToast(mode === "draft" ? "Draft saved! Open Preview to inspect." : `Published live (v${res.data.version})!`);
    await refreshAll(apiKey);
  };

  const runValidate = async (
    updates: Record<string, unknown>,
    target: "structured" | "json"
  ) => {
    const res = await apiCall(`/api/sites/${SITE_ID}/validate`, apiKey, {
      method: "POST",
      body: JSON.stringify({ updates }),
    });
    const out = { text: JSON.stringify(res.data, null, 2), isErr: !res.data.valid };
    if (target === "structured") setStructuredOut(out);
    else setJsonOut(out);
    showToast(
      res.data.valid
        ? "Validation passed!"
        : `Validation found ${res.data.errors?.length || 0} error(s).`
    );
  };

  const parseJsonPatch = () => {
    try {
      return JSON.parse(jsonPatch) as Record<string, unknown>;
    } catch (e) {
      setJsonOut({
        text: JSON.stringify({ error: `Invalid JSON: ${(e as Error).message}` }, null, 2),
        isErr: true,
      });
      return null;
    }
  };

  const apiDocs = [
    {
      title: "POST Create a New Founder Marketing Plan (Mobile App)",
      code: `curl -X POST ${origin}/api/sites/growthx/plans \\\n  -H "Content-Type: application/json" \\\n  -H "X-API-Key: ${apiKey}" \\\n  -d '{"title":"Q2 Influencer & Reels Push","channel":"Social Media","status":"Active","timeline":"Week 1 - Week 4","objective":"Generate 500 qualified inbound leads","steps":["Shortlist 10 niche creators","Launch 12 short-form reels","Retarget viewers with landing page"]}'`,
    },
    {
      title: "GET Published Statistics & Plans",
      code: `curl ${origin}/api/sites/growthx/content`,
    },
    {
      title: "GET Real-Time SSE Events Stream",
      code: `curl -N ${origin}/api/sites/growthx/events`,
    },
    {
      title: "POST Dry-Run Validation Before Publishing",
      code: `curl -X POST ${origin}/api/sites/growthx/validate \\\n  -H "Content-Type: application/json" \\\n  -H "X-API-Key: ${apiKey}" \\\n  -d '{"updates":{"packages":{"items":[{"id":"growth","price":-500}]}}}'`,
    },
    {
      title: "GET Change History & POST Rollback",
      code: `curl -H "X-API-Key: ${apiKey}" ${origin}/api/sites/growthx/history\n\ncurl -X POST ${origin}/api/sites/growthx/rollback \\\n  -H "Content-Type: application/json" \\\n  -H "X-API-Key: ${apiKey}" \\\n  -d '{"version":1,"actor":"syncora"}'`,
    },
  ];

  return (
    <div className="syncora-shell">
      <header className="topbar">
        <div className="wrap topbar-inner">
          <div className="brand-group">
            <span className="sync-logo">S</span>
            <div>
              <div className="sync-title">
                Syncora <span>FounderOS Integration</span>
              </div>
              <div className="sync-sub">
                Managing siteId: <code>growthx</code>
              </div>
            </div>
          </div>

          <div className="topbar-actions">
            <Link href="/?preview=true" target="_blank" className="chip-link">
              Preview Draft ↗
            </Link>
            <Link href="/" target="_blank" className="btn-primary btn-sm">
              Open GrowthX Site ↗
            </Link>
          </div>
        </div>
      </header>

      <main className="wrap main-content">
        {/* Auth Panel */}
        <section className="panel auth-panel">
          <div className="auth-left">
            <h2>API Authentication</h2>
            <p>
              Connect to <code>/api/sites/growthx/content</code> with your Syncora API key to
              validate, stage drafts, publish live via SSE, and roll back revisions.
            </p>
          </div>
          <form
            className="auth-form"
            onSubmit={(e) => {
              e.preventDefault();
              refreshAll(apiKey.trim());
            }}
          >
            <input
              type="password"
              placeholder="Enter Syncora API Key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <button type="submit" className="btn-primary">
              Connect
            </button>
          </form>
          <div className={`auth-status${connected ? " connected" : ""}`}>{authStatus}</div>
        </section>

        {connected && managed && (
          <section>
            <div className="kpi-strip">
              <div className="kpi-card">
                <div className="kpi-label">Website ID</div>
                <div className="kpi-value">growthx</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Published Version</div>
                <div className="kpi-value">v{managed.version}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Draft Status</div>
                <div className="kpi-value">
                  {managed.hasUnpublishedDraft ? "Draft Pending" : "Clean"}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">History / Inquiries</div>
                <div className="kpi-value">
                  {managed.historyCount} / {managed.inquiryCount}
                </div>
              </div>
            </div>

            {/* Quick Demo Bar */}
            <div className="panel demo-strip">
              <div>
                <span className="demo-tag">MOBILE APP DEMO</span>
                <h3>Simulate Founder Creating a Marketing Plan</h3>
                <p>
                  Calls <code>POST /api/sites/growthx/plans</code> and pushes the new plan live to
                  the GrowthX website via SSE.
                </p>
              </div>
              <div className="demo-btns">
                <button
                  type="button"
                  className="btn-orange"
                  onClick={async () => {
                    const res = await apiCall(`/api/sites/${SITE_ID}/plans`, apiKey, {
                      method: "POST",
                      body: JSON.stringify({
                        title: "Founder Launch: WhatsApp & Reels Funnel",
                        channel: "Social + Automation",
                        status: "Active",
                        timeline: "Next 14 Days",
                        objective: "Capture 300+ warm leads from founder-led short videos",
                        owner: "Founder • Mobile App",
                        steps: [
                          "Record 4 founder story reels addressing top customer questions",
                          "Connect reel CTA to automated WhatsApp & landing page flow",
                          "Review lead conversion rate every Friday",
                        ],
                        actor: "mobile-app",
                      }),
                    });
                    setStructuredOut({
                      text: JSON.stringify({ httpStatus: res.status, ...res.data }, null, 2),
                      isErr: !res.ok,
                    });
                    showToast(
                      res.ok
                        ? `New plan published live (v${res.data.version})!`
                        : res.data.error || "Failed to create plan"
                    );
                    await refreshAll(apiKey);
                  }}
                >
                  + Add Demo Founder Plan
                </button>
              </div>
            </div>

            {managed.hasUnpublishedDraft && (
              <div className="draft-alert">
                <div>
                  <strong>Unpublished draft active.</strong> Visitors see the live published site
                  until you publish this draft.
                </div>
                <div className="draft-actions">
                  <Link href="/?preview=true" target="_blank" className="btn-ghost btn-sm">
                    Open Preview ↗
                  </Link>
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={async () => {
                      const res = await apiCall(`/api/sites/${SITE_ID}/publish`, apiKey, {
                        method: "POST",
                        body: JSON.stringify({
                          actor: "syncora-console",
                          note: "Published staged draft from console",
                        }),
                      });
                      showToast(
                        res.ok ? `Draft published live (v${res.data.version})!` : res.data.error
                      );
                      await refreshAll(apiKey);
                    }}
                  >
                    Publish Draft
                  </button>
                  <button
                    type="button"
                    className="btn-danger btn-sm"
                    onClick={async () => {
                      const res = await apiCall(`/api/sites/${SITE_ID}/draft`, apiKey, {
                        method: "DELETE",
                      });
                      showToast(res.ok ? "Draft discarded." : res.data.error);
                      await refreshAll(apiKey);
                    }}
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            {/* Tabs */}
            <nav className="tabs" role="tablist">
              {(
                [
                  ["structured", "Structured Editor"],
                  ["json", "JSON PATCH"],
                  ["history", "Change History & Rollback"],
                  ["inquiries", "Inquiries"],
                  ["api", "API Docs"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  className={`tab-btn${activeTab === id ? " active" : ""}`}
                  type="button"
                  onClick={() => setActiveTab(id)}
                >
                  {label}
                </button>
              ))}
            </nav>

            {/* Tab: Structured Editor */}
            {activeTab === "structured" && (
              <section className="panel tab-panel active">
                <div className="editor-grid">
                  <div className="editor-card">
                    <h3>Agency &amp; Hero</h3>
                    <label>
                      Agency Name
                      <input
                        type="text"
                        value={agencyName}
                        onChange={(e) => setAgencyName(e.target.value)}
                      />
                    </label>
                    <label>
                      Tagline
                      <input
                        type="text"
                        value={agencyTagline}
                        onChange={(e) => setAgencyTagline(e.target.value)}
                      />
                    </label>
                    <label>
                      Agency Description
                      <textarea
                        rows={2}
                        value={agencyDesc}
                        onChange={(e) => setAgencyDesc(e.target.value)}
                      />
                    </label>
                    <label>
                      Hero Badge
                      <input
                        type="text"
                        value={heroBadge}
                        onChange={(e) => setHeroBadge(e.target.value)}
                      />
                    </label>
                    <label>
                      Hero Heading
                      <input
                        type="text"
                        value={heroHeading}
                        onChange={(e) => setHeroHeading(e.target.value)}
                      />
                    </label>
                    <label>
                      Hero Description
                      <textarea
                        rows={3}
                        value={heroDesc}
                        onChange={(e) => setHeroDesc(e.target.value)}
                      />
                    </label>
                    <label>
                      Primary CTA Label
                      <input
                        type="text"
                        value={heroCta}
                        onChange={(e) => setHeroCta(e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="editor-card">
                    <h3>Contact Information</h3>
                    <label>
                      Email
                      <input
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                      />
                    </label>
                    <label>
                      Phone
                      <input
                        type="text"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                      />
                    </label>
                    <label>
                      Office Address
                      <textarea
                        rows={2}
                        value={contactAddress}
                        onChange={(e) => setContactAddress(e.target.value)}
                      />
                    </label>
                    <label>
                      Office Hours
                      <input
                        type="text"
                        value={contactHours}
                        onChange={(e) => setContactHours(e.target.value)}
                      />
                    </label>

                    <h3 style={{ marginTop: "1.35rem" }}>Campaign Announcement Bar</h3>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={annActive}
                        onChange={(e) => setAnnActive(e.target.checked)}
                      />
                      <span>Announcement active on live website</span>
                    </label>
                    <label>
                      Badge
                      <input
                        type="text"
                        value={annBadge}
                        onChange={(e) => setAnnBadge(e.target.value)}
                      />
                    </label>
                    <label>
                      Announcement Message
                      <textarea
                        rows={2}
                        value={annMsg}
                        onChange={(e) => setAnnMsg(e.target.value)}
                      />
                    </label>
                  </div>
                </div>

                <div className="editor-card" style={{ marginTop: "1.25rem" }}>
                  <h3>Create New Marketing Plan (Mobile App Endpoint)</h3>
                  <div className="editor-grid">
                    <div>
                      <label>
                        Plan Title *
                        <input
                          type="text"
                          placeholder="e.g., Q2 Product Launch Campaign"
                          value={newPlanTitle}
                          onChange={(e) => setNewPlanTitle(e.target.value)}
                        />
                      </label>
                      <label>
                        Channel / Category *
                        <input
                          type="text"
                          placeholder="Social Media, SEO, Paid Ads..."
                          value={newPlanChannel}
                          onChange={(e) => setNewPlanChannel(e.target.value)}
                        />
                      </label>
                      <label>
                        Status
                        <select
                          value={newPlanStatus}
                          onChange={(e) => setNewPlanStatus(e.target.value)}
                        >
                          <option value="Active">Active</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Planned">Planned</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </label>
                      <label>
                        Timeline
                        <input
                          type="text"
                          placeholder="Next 30 Days"
                          value={newPlanTimeline}
                          onChange={(e) => setNewPlanTimeline(e.target.value)}
                        />
                      </label>
                    </div>
                    <div>
                      <label>
                        Objective / Goal *
                        <textarea
                          rows={2}
                          placeholder="What should this plan achieve?"
                          value={newPlanObjective}
                          onChange={(e) => setNewPlanObjective(e.target.value)}
                        />
                      </label>
                      <label>
                        Action Steps (one per line) *
                        <textarea
                          rows={5}
                          placeholder={"Step 1: Define target audience\nStep 2: Launch creative batch\nStep 3: Review weekly ROAS"}
                          value={newPlanSteps}
                          onChange={(e) => setNewPlanSteps(e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn-orange"
                        onClick={async () => {
                          const res = await apiCall(`/api/sites/${SITE_ID}/plans`, apiKey, {
                            method: "POST",
                            body: JSON.stringify({
                              title: newPlanTitle,
                              channel: newPlanChannel,
                              status: newPlanStatus,
                              timeline: newPlanTimeline,
                              objective: newPlanObjective,
                              steps: newPlanSteps,
                              actor: "mobile-app",
                            }),
                          });
                          setStructuredOut({
                            text: JSON.stringify({ httpStatus: res.status, ...res.data }, null, 2),
                            isErr: !res.ok,
                          });
                          if (!res.ok) {
                            showToast(res.data.error || "Plan validation failed.");
                            return;
                          }
                          setNewPlanTitle("");
                          setNewPlanObjective("");
                          setNewPlanSteps("");
                          showToast(`Plan published live (v${res.data.version})!`);
                          await refreshAll(apiKey);
                        }}
                      >
                        Create &amp; Reflect on Website
                      </button>
                    </div>
                  </div>
                </div>

                <div className="editor-card" style={{ marginTop: "1.25rem" }}>
                  <h3>Live Statistics (hero.stats &amp; ROAS)</h3>
                  <label style={{ maxWidth: "260px", marginBottom: "0.9rem" }}>
                    ROAS Metric
                    <input
                      type="text"
                      value={heroVisualMetric}
                      onChange={(e) => setHeroVisualMetric(e.target.value)}
                    />
                  </label>
                  <div className="pkg-editor-grid">
                    {statEdits.map((st, idx) => (
                      <div className="sub-card" key={st.id}>
                        <h4>
                          <code>{st.id}</code>
                        </h4>
                        <label>
                          Value
                          <input
                            type="text"
                            value={st.value}
                            onChange={(e) =>
                              setStatEdits((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, value: e.target.value } : it
                                )
                              )
                            }
                          />
                        </label>
                        <label>
                          Label
                          <input
                            type="text"
                            value={st.label}
                            onChange={(e) =>
                              setStatEdits((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, label: e.target.value } : it
                                )
                              )
                            }
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="editor-card" style={{ marginTop: "1.25rem" }}>
                  <h3>Marketing Packages</h3>
                  <div className="pkg-editor-grid">
                    {pkgEdits.map((p, idx) => (
                      <div className="sub-card" key={p.id}>
                        <h4>
                          {p.name} <code>{p.id}</code>
                        </h4>
                        <label>
                          Name
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) =>
                              setPkgEdits((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it))
                              )
                            }
                          />
                        </label>
                        <label>
                          Price ({managed.published.packages?.currencySymbol || "₹"})
                          <input
                            type="number"
                            min={1}
                            value={p.price}
                            onChange={(e) =>
                              setPkgEdits((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, price: Number(e.target.value) } : it
                                )
                              )
                            }
                          />
                        </label>
                        <label>
                          Badge
                          <input
                            type="text"
                            value={p.badge}
                            onChange={(e) =>
                              setPkgEdits((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, badge: e.target.value } : it
                                )
                              )
                            }
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="editor-card" style={{ marginTop: "1.25rem" }}>
                  <h3>Active Promotions</h3>
                  <div className="pkg-editor-grid">
                    {promoEdits.map((pr, idx) => (
                      <div className="sub-card" key={pr.id}>
                        <h4>{pr.title}</h4>
                        <label className="checkbox-row">
                          <input
                            type="checkbox"
                            checked={pr.active}
                            onChange={(e) =>
                              setPromoEdits((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, active: e.target.checked } : it
                                )
                              )
                            }
                          />
                          <span>Active</span>
                        </label>
                        <label>
                          Discount Badge
                          <input
                            type="text"
                            value={pr.discountBadge}
                            onChange={(e) =>
                              setPromoEdits((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, discountBadge: e.target.value } : it
                                )
                              )
                            }
                          />
                        </label>
                        <label>
                          Promo Code
                          <input
                            type="text"
                            value={pr.code}
                            onChange={(e) =>
                              setPromoEdits((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, code: e.target.value } : it))
                              )
                            }
                          />
                        </label>
                        <label>
                          Valid Until
                          <input
                            type="text"
                            value={pr.validUntil}
                            onChange={(e) =>
                              setPromoEdits((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, validUntil: e.target.value } : it
                                )
                              )
                            }
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="action-bar">
                  <input
                    type="text"
                    placeholder="Optional change note (e.g., Updated Q1 pricing via Syncora)"
                    value={changeNote}
                    onChange={(e) => setChangeNote(e.target.value)}
                  />
                  <div className="action-btns">
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => runValidate(collectStructuredPatch(), "structured")}
                    >
                      Validate Only
                    </button>
                    <button
                      type="button"
                      className="btn-purple-outline"
                      onClick={() =>
                        sendPatch(collectStructuredPatch(), "draft", changeNote.trim(), "structured")
                      }
                    >
                      Save Draft (Preview)
                    </button>
                    <button
                      type="button"
                      className="btn-orange"
                      onClick={() =>
                        sendPatch(
                          collectStructuredPatch(),
                          "publish",
                          changeNote.trim(),
                          "structured"
                        )
                      }
                    >
                      Publish Live
                    </button>
                  </div>
                </div>
                {structuredOut && (
                  <pre className={`console-out${structuredOut.isErr ? " error" : ""}`}>
                    {structuredOut.text}
                  </pre>
                )}
              </section>
            )}

            {/* Tab: JSON PATCH */}
            {activeTab === "json" && (
              <section className="panel tab-panel active">
                <h3>Direct PATCH Payload</h3>
                <p className="muted">
                  Send a partial JSON update to <code>PATCH /api/sites/growthx/content</code>. Arrays
                  of objects with matching <code>id</code> fields merge intelligently by ID.
                </p>
                <textarea
                  className="code-editor"
                  rows={14}
                  value={jsonPatch}
                  onChange={(e) => setJsonPatch(e.target.value)}
                />
                <div className="action-bar">
                  <input
                    type="text"
                    placeholder="Change note for audit history"
                    value={jsonNote}
                    onChange={(e) => setJsonNote(e.target.value)}
                  />
                  <div className="action-btns">
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        const obj = parseJsonPatch();
                        if (obj) runValidate(obj, "json");
                      }}
                    >
                      Dry-Run Validate
                    </button>
                    <button
                      type="button"
                      className="btn-purple-outline"
                      onClick={() => {
                        const obj = parseJsonPatch();
                        if (obj) sendPatch(obj, "draft", jsonNote.trim(), "json");
                      }}
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      className="btn-orange"
                      onClick={() => {
                        const obj = parseJsonPatch();
                        if (obj) sendPatch(obj, "publish", jsonNote.trim(), "json");
                      }}
                    >
                      PATCH &amp; Publish
                    </button>
                  </div>
                </div>
                {jsonOut && (
                  <pre className={`console-out${jsonOut.isErr ? " error" : ""}`}>
                    {jsonOut.text}
                  </pre>
                )}
              </section>
            )}

            {/* Tab: History */}
            {activeTab === "history" && (
              <section className="panel tab-panel active">
                <div className="panel-head-row">
                  <div>
                    <h3>Change History &amp; Rollback</h3>
                    <p className="muted">
                      Every published update and rollback creates a timestamped immutable revision.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => loadHistory(apiKey)}
                  >
                    Refresh
                  </button>
                </div>
                <div className="history-list">
                  {history.map((item) => {
                    const isCurrent = item.version === historyVersion;
                    const pkgLine = (item.packagesSummary || [])
                      .map((p) => `${p.name}: ₹${Number(p.price).toLocaleString("en-IN")}`)
                      .join(" • ");
                    return (
                      <div className="history-item" key={item.id}>
                        <div>
                          <div className="hist-meta">
                            <span className="ver-badge">
                              v{item.version}
                              {isCurrent ? " (LIVE)" : ""}
                            </span>
                            <span className="act-badge">{item.action}</span>
                            <span className="muted">
                              {formatDate(item.timestamp)} by <strong>{item.actor}</strong>
                            </span>
                          </div>
                          <div>{item.note}</div>
                          <div className="muted" style={{ marginTop: "0.25rem" }}>
                            {pkgLine}
                          </div>
                          <div className="hist-paths">
                            {(item.changedPaths || []).slice(0, 8).map((p) => (
                              <code key={p}>{p}</code>
                            ))}
                          </div>
                        </div>
                        <div>
                          {isCurrent ? (
                            <span className="ver-badge">Active</span>
                          ) : (
                            <button
                              type="button"
                              className="btn-purple-outline btn-sm"
                              onClick={async () => {
                                const res = await apiCall(`/api/sites/${SITE_ID}/rollback`, apiKey, {
                                  method: "POST",
                                  body: JSON.stringify({
                                    historyId: item.id,
                                    actor: "syncora-console",
                                    note: `Rolled back to v${item.version}`,
                                  }),
                                });
                                showToast(
                                  res.ok
                                    ? `Rolled back to v${item.version} (new live v${res.data.version})`
                                    : res.data.error
                                );
                                await refreshAll(apiKey);
                              }}
                            >
                              Rollback to v{item.version}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Tab: Inquiries */}
            {activeTab === "inquiries" && (
              <section className="panel tab-panel active">
                <div className="panel-head-row">
                  <div>
                    <h3>Submitted Inquiries</h3>
                    <p className="muted">Leads captured by the GrowthX contact form.</p>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => loadInquiries(apiKey)}
                  >
                    Refresh
                  </button>
                </div>
                <div className="history-list">
                  {inquiries.length === 0 ? (
                    <p className="muted">
                      No inquiries received yet. Submit the contact form on the GrowthX website to
                      see leads appear here.
                    </p>
                  ) : (
                    inquiries.map((inq) => (
                      <div className="history-item" key={inq.id}>
                        <div>
                          <div className="hist-meta">
                            <strong>{inq.name}</strong>
                            <span className="ver-badge">{inq.package || "Custom"}</span>
                            {inq.promoCode && <span className="act-badge">{inq.promoCode}</span>}
                            <span className="muted">{formatDate(inq.timestamp)}</span>
                          </div>
                          <div className="muted">
                            {inq.email}
                            {inq.phone ? ` • ${inq.phone}` : ""}
                          </div>
                          <p style={{ margin: "0.45rem 0 0" }}>{inq.message}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            )}

            {/* Tab: API Docs */}
            {activeTab === "api" && (
              <section className="panel tab-panel active">
                <h3>Syncora Integration Endpoints</h3>
                <p className="muted">
                  Authenticate protected endpoints with header <code>X-API-Key: &lt;key&gt;</code>{" "}
                  or <code>Authorization: Bearer &lt;key&gt;</code>.
                </p>
                <div className="api-doc-list">
                  {apiDocs.map((d) => (
                    <div className="api-doc-card" key={d.title}>
                      <strong>{d.title}</strong>
                      <pre>{d.code}</pre>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </section>
        )}
      </main>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
