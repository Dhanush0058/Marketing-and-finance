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

export default function SyncoraInspectorPage() {
  const [apiKey, setApiKey] = useState(DEMO_API_KEY);
  const [patchJson, setPatchJson] = useState(SAMPLE_PRO_PRICE_PATCH);
  const [mode, setMode] = useState<"publish" | "preview">("publish");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [currentVersion, setCurrentVersion] = useState<number | null>(null);
  const [hasPreview, setHasPreview] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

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
      }
    } catch {
      setStatusMsg({ type: "error", text: "Network error loading history." });
    } finally {
      setLoadingHistory(false);
    }
  }, [apiKey]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/sites/finedge/history", {
          headers: { "x-api-key": DEMO_API_KEY },
        });
        const data = await res.json();
        if (!cancelled && res.ok) {
          setHistory(data.history || []);
          setCurrentVersion(data.currentVersion);
          setHasPreview(Boolean(data.hasPreview));
        }
      } catch {
        // Ignore initial load error; user can click Verify & Refresh
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
      await loadHistory();
    }
  }

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100">
      <header className="border-b border-white/10 bg-[#0B1120]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to FinEdge
            </Link>
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-violet-400" />
              <h1 className="font-display text-lg font-bold text-white">
                Syncora / FounderOS Integration Console
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {currentVersion !== null && (
              <span className="rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 font-mono text-xs text-violet-200">
                siteId: finedge • v{currentVersion}
              </span>
            )}
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
            >
              View Live Site
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            {hasPreview && (
              <Link
                href="/?preview=true"
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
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
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/30 bg-rose-500/10 text-rose-200"
            }`}
          >
            {statusMsg.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: API Patch Tester */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-2xl border border-white/10 bg-[#0F172A] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-white">
                  1. API Key Authentication
                </h2>
                <button
                  type="button"
                  onClick={loadHistory}
                  className="text-xs font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
                >
                  Verify &amp; Refresh
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#060B18] px-3.5 py-2 font-mono text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                  placeholder="Enter Syncora x-api-key"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0F172A] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    2. PATCH /api/sites/finedge/content
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Validates schema with Zod before publishing or staging preview.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPatchJson(SAMPLE_PRO_PRICE_PATCH)}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
                  >
                    Demo: ₹999 → ₹1,199
                  </button>
                </div>
              </div>

              <textarea
                rows={11}
                value={patchJson}
                onChange={(e) => setPatchJson(e.target.value)}
                className="mt-4 w-full rounded-xl border border-white/15 bg-[#060B18] p-4 font-mono text-xs leading-relaxed text-violet-100 focus:border-violet-500 focus:outline-none"
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#060B18] p-1">
                  <button
                    type="button"
                    onClick={() => setMode("publish")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      mode === "publish"
                        ? "bg-violet-600 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Publish Immediately
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("preview")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      mode === "preview"
                        ? "bg-amber-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Promote Preview
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePatch}
                    className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500 cursor-pointer"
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
            <div className="rounded-2xl border border-white/10 bg-[#0F172A] p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white">
                  3. Change History &amp; Rollback
                </h2>
                <span className="font-mono text-xs text-slate-400">
                  {loadingHistory ? "Loading..." : `${history.length} entries`}
                </span>
              </div>

              <div className="mt-4 max-h-[540px] space-y-3 overflow-y-auto pr-1">
                {history.map((entry) => (
                  <div
                    key={entry.versionId}
                    className="rounded-xl border border-white/10 bg-[#060B18] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-violet-300">
                          {entry.versionId}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            entry.action === "publish"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : entry.action === "preview"
                                ? "bg-amber-500/15 text-amber-300"
                                : entry.action === "rollback"
                                  ? "bg-sky-500/15 text-sky-300"
                                  : "bg-slate-700 text-slate-300"
                          }`}
                        >
                          {entry.action}
                        </span>
                      </div>

                      {entry.action !== "preview" && (
                        <button
                          type="button"
                          onClick={() => handleRollback(entry.versionId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-violet-400/40 hover:text-white cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Rollback
                        </button>
                      )}
                    </div>

                    <p className="mt-2 text-xs text-slate-200">{entry.summary}</p>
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
