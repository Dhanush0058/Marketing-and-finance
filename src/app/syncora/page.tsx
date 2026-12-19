"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  KeyRound,
  Layers,
  Play,
  RotateCcw,
  Send,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface HistoryEntry {
  versionId: string;
  version: number;
  timestamp: string;
  actor: string;
  action: "init" | "publish" | "preview" | "rollback";
  summary: string;
  changedPaths: string[];
}

interface QuickMetric {
  id: string;
  label: string;
  value: string;
  change: string;
}

interface QuickPlan {
  id: string;
  name: string;
  price: number;
}

const DEMO_API_KEY = "syncora_finedge_live_key_2026";

const SAMPLE_PRO_PRICE_PATCH = JSON.stringify(
  {
    summary: "Update Professional plan price from ₹999 to ₹1,199",
    pricing: {
      plans: [{ id: "professional", price: 1199 }],
    },
  },
  null,
  2
);

function notifyLiveWebsiteTabs() {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("finedge-syncora-updates");
    channel.postMessage({ type: "cms-updated", timestamp: Date.now() });
    channel.close();
  }
}

export default function SyncoraInspectorPage() {
  const [apiKey, setApiKey] = useState(DEMO_API_KEY);
  const [patchJson, setPatchJson] = useState(SAMPLE_PRO_PRICE_PATCH);
  const [mode, setMode] = useState<"publish" | "preview">("publish");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [currentVersion, setCurrentVersion] = useState<number | null>(null);
  const [hasPreview, setHasPreview] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [quickMetrics, setQuickMetrics] = useState<QuickMetric[]>([]);
  const [quickPlans, setQuickPlans] = useState<QuickPlan[]>([]);
  const [savingQuick, setSavingQuick] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadLiveFields = useCallback(async () => {
    try {
      const res = await fetch("/api/sites/finedge/content", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.content?.hero?.dashboardMetrics) {
        setQuickMetrics(data.content.hero.dashboardMetrics);
      }
      if (data.content?.pricing?.plans) {
        setQuickPlans(
          data.content.pricing.plans.map(
            (p: { id: string; name: string; price: number }) => ({
              id: p.id,
              name: p.name,
              price: p.price,
            })
          )
        );
      }
    } catch {
      // Ignore
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/sites/finedge/history", {
        headers: { "x-api-key": apiKey },
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({
          type: "error",
          text: data.message || "Failed to authenticate with Syncora API.",
        });
        setHistory([]);
      } else {
        setHistory(data.history || []);
        setCurrentVersion(data.currentVersion);
        setHasPreview(Boolean(data.hasPreview));
        await loadLiveFields();
      }
    } catch {
      setStatusMsg({ type: "error", text: "Network error loading history." });
    } finally {
      setLoadingHistory(false);
    }
  }, [apiKey, loadLiveFields]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [histRes, contentRes] = await Promise.all([
          fetch("/api/sites/finedge/history", {
            headers: { "x-api-key": DEMO_API_KEY },
          }),
          fetch("/api/sites/finedge/content", { cache: "no-store" }),
        ]);
        const histData = await histRes.json();
        const contentData = await contentRes.json();
        if (!cancelled && histRes.ok) {
          setHistory(histData.history || []);
          setCurrentVersion(histData.currentVersion);
          setHasPreview(Boolean(histData.hasPreview));
        }
        if (!cancelled && contentRes.ok && contentData.content) {
          setQuickMetrics(contentData.content.hero?.dashboardMetrics || []);
          setQuickPlans(
            (contentData.content.pricing?.plans || []).map(
              (p: { id: string; name: string; price: number }) => ({
                id: p.id,
                name: p.name,
                price: p.price,
              })
            )
          );
        }
      } catch {
        // Ignore initial load error; user can click Verify & Refresh
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleQuickSave(e: React.FormEvent) {
    e.preventDefault();
    setSavingQuick(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/sites/finedge/content?mode=publish", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "x-syncora-actor": "syncora-mobile-editor",
        },
        body: JSON.stringify({
          summary: "Updated live statistics & pricing from Syncora editor",
          hero: {
            dashboardMetrics: quickMetrics.map((m) => ({
              id: m.id,
              label: m.label,
              value: m.value,
              change: m.change,
            })),
          },
          pricing: {
            plans: quickPlans.map((p) => ({
              id: p.id,
              price: Number(p.price),
            })),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({
          type: "error",
          text:
            data.issues?.[0]?.message ||
            data.message ||
            "Failed to save statistics.",
        });
      } else {
        setStatusMsg({
          type: "success",
          text: `Saved & synced live (${data.versionId})! All open website tabs updated.`,
        });
        notifyLiveWebsiteTabs();
        await loadHistory();
      }
    } catch {
      setStatusMsg({ type: "error", text: "Network error saving changes." });
    } finally {
      setSavingQuick(false);
    }
  }

  async function handlePatch() {
    setStatusMsg(null);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(patchJson);
    } catch {
      setStatusMsg({ type: "error", text: "Invalid JSON syntax in patch." });
      return;
    }

    try {
      const res = await fetch(`/api/sites/finedge/content?mode=${mode}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "x-syncora-actor": "syncora-console",
        },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) {
        const issueText = data.issues
          ? data.issues
              .map(
                (i: { path: string; message: string }) =>
                  `${i.path}: ${i.message}`
              )
              .join("; ")
          : data.message;
        setStatusMsg({ type: "error", text: issueText || "Update failed." });
      } else {
        setStatusMsg({
          type: "success",
          text:
            mode === "preview"
              ? `Preview staged (${data.versionId}). Open /?preview=true to inspect.`
              : `Published ${data.versionId}! Changed: ${data.changedPaths.join(", ") || "none"}.`,
        });
        if (mode === "publish") notifyLiveWebsiteTabs();
        await loadHistory();
      }
    } catch {
      setStatusMsg({ type: "error", text: "Failed to send PATCH request." });
    }
  }

  async function handlePublishPreview() {
    setStatusMsg(null);
    const res = await fetch("/api/sites/finedge/preview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({ action: "publish" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg({ type: "error", text: data.message });
    } else {
      setStatusMsg({ type: "success", text: data.message });
      notifyLiveWebsiteTabs();
      await loadHistory();
    }
  }

  async function handleRollback(versionId: string) {
    setStatusMsg(null);
    const res = await fetch("/api/sites/finedge/rollback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "x-syncora-actor": "syncora-console",
      },
      body: JSON.stringify({ versionId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg({ type: "error", text: data.message });
    } else {
      setStatusMsg({ type: "success", text: data.message });
      notifyLiveWebsiteTabs();
      await loadHistory();
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF8F3] text-slate-900">
      <header className="border-b border-orange-100 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to FinEdge
            </Link>
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-orange-600" />
              <h1 className="font-display text-lg font-bold text-slate-950">
                Syncora / FounderOS Integration Console
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {currentVersion !== null && (
              <span className="rounded-full border border-orange-200 bg-orange-50 px-3 py-1 font-mono text-xs font-semibold text-orange-700">
                siteId: finedge • v{currentVersion}
              </span>
            )}
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
            >
              View Live Site
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            {hasPreview && (
              <Link
                href="/?preview=true"
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                <Eye className="h-3.5 w-3.5" />
                View Preview
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {statusMsg && (
          <div
            className={`mb-6 flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
              statusMsg.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            {statusMsg.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: API Patch Tester */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-2xl border border-orange-100 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-slate-950">
                  1. API Key Authentication
                </h2>
                <button
                  type="button"
                  onClick={loadHistory}
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
                >
                  Verify &amp; Refresh
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-orange-500 shrink-0" />
                <input
                  type="text"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full rounded-xl border border-orange-200 bg-[#FFFBF7] px-3.5 py-2 font-mono text-xs text-slate-800 focus:border-orange-500 focus:outline-none"
                  placeholder="Enter Syncora x-api-key"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-orange-100 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-950">
                    2. Quick Statistics &amp; Pricing Editor (Mobile Friendly)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Edit any statistic or plan price below — changes push to
                    the live website immediately.
                  </p>
                </div>
              </div>

              <form onSubmit={handleQuickSave} className="mt-4 space-y-5">
                {quickMetrics.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">
                      Hero Financial Statistics
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {quickMetrics.map((m, idx) => (
                        <div
                          key={m.id}
                          className="rounded-xl border border-orange-100 bg-[#FFFBF7] p-3 space-y-2"
                        >
                          <label className="block text-[11px] font-semibold text-slate-600">
                            {m.label}
                          </label>
                          <input
                            type="text"
                            value={m.value}
                            onChange={(e) => {
                              const next = [...quickMetrics];
                              next[idx] = { ...m, value: e.target.value };
                              setQuickMetrics(next);
                            }}
                            className="w-full rounded-lg border border-orange-200 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900 focus:border-orange-500 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={m.change}
                            onChange={(e) => {
                              const next = [...quickMetrics];
                              next[idx] = { ...m, change: e.target.value };
                              setQuickMetrics(next);
                            }}
                            className="w-full rounded-lg border border-orange-100 bg-white px-2.5 py-1 text-[11px] text-slate-600 focus:border-orange-500 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {quickPlans.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">
                      Pricing Plans (₹ / month)
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {quickPlans.map((p, idx) => (
                        <div
                          key={p.id}
                          className="rounded-xl border border-orange-100 bg-[#FFFBF7] p-3 space-y-1.5"
                        >
                          <label className="block text-[11px] font-semibold text-slate-600">
                            {p.name}
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={p.price}
                            onChange={(e) => {
                              const next = [...quickPlans];
                              next[idx] = {
                                ...p,
                                price: Number(e.target.value),
                              };
                              setQuickPlans(next);
                            }}
                            className="w-full rounded-lg border border-orange-200 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900 focus:border-orange-500 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingQuick}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-orange-600/20 hover:bg-orange-500 disabled:opacity-60 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  {savingQuick
                    ? "Syncing to Website..."
                    : "Save & Sync to Website"}
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-orange-100 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-950">
                    3. Advanced JSON PATCH (/api/sites/finedge/content)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Validates schema with Zod before publishing or staging
                    preview. Open FinEdge tabs sync automatically.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPatchJson(SAMPLE_PRO_PRICE_PATCH)}
                    className="rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100 cursor-pointer"
                  >
                    Demo: ₹999 → ₹1,199
                  </button>
                </div>
              </div>

              <textarea
                rows={11}
                value={patchJson}
                onChange={(e) => setPatchJson(e.target.value)}
                className="mt-4 w-full rounded-xl border border-orange-200 bg-[#FFFBF7] p-4 font-mono text-xs leading-relaxed text-slate-800 focus:border-orange-500 focus:outline-none"
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/50 p-1">
                  <button
                    type="button"
                    onClick={() => setMode("publish")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      mode === "publish"
                        ? "bg-orange-600 text-white"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    Publish Immediately
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("preview")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      mode === "preview"
                        ? "bg-amber-500 text-white"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    Stage Preview
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {hasPreview && (
                    <button
                      type="button"
                      onClick={handlePublishPreview}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Promote Preview
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePatch}
                    className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-orange-600/20 hover:bg-orange-500 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Apply {mode === "preview" ? "Preview" : "Update"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Change History & Rollback */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-orange-100 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-950">
                  3. Change History &amp; Rollback
                </h2>
                <span className="font-mono text-xs text-slate-500">
                  {loadingHistory ? "Loading..." : `${history.length} entries`}
                </span>
              </div>

              <div className="mt-4 max-h-[540px] space-y-3 overflow-y-auto pr-1">
                {history.map((entry) => (
                  <div
                    key={entry.versionId}
                    className="rounded-xl border border-orange-100 bg-[#FFFBF7] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-orange-700">
                          {entry.versionId}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            entry.action === "publish"
                              ? "bg-emerald-100 text-emerald-700"
                              : entry.action === "preview"
                                ? "bg-amber-100 text-amber-800"
                                : entry.action === "rollback"
                                  ? "bg-sky-100 text-sky-700"
                                  : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {entry.action}
                        </span>
                      </div>

                      {entry.action !== "preview" && (
                        <button
                          type="button"
                          onClick={() => handleRollback(entry.versionId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-orange-700 hover:bg-orange-50 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Rollback
                        </button>
                      )}
                    </div>

                    <p className="mt-2 text-xs text-slate-700">
                      {entry.summary}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                      <Clock className="h-3 w-3" />
                      <span>
                        {new Date(entry.timestamp).toLocaleString("en-IN")}
                      </span>
                      <span>• {entry.actor}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
