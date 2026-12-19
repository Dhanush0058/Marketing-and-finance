import { promises as fs } from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import {
  ChangeHistoryEntry,
  CmsStoreState,
  SiteContent,
  siteContentSchema,
} from "./schema";
import { DEFAULT_FINEDGE_CONTENT } from "./default-content";
import { emitCmsUpdate } from "./events";

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "finedge-data")
  : path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "finedge-cms.json");
const REDIS_URL =
  process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const REDIS_TOKEN =
  process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
const REDIS_KEY = "cms:finedge";
const MAX_HISTORY_ENTRIES = 50;

function hasRedis(): boolean {
  return Boolean(REDIS_URL && REDIS_TOKEN);
}

async function redisCommand<T = unknown>(args: unknown[]): Promise<T | null> {
  const res = await fetch(REDIS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Redis REST error: HTTP ${res.status}`);
  }
  const data = (await res.json()) as { result?: T };
  return data.result ?? null;
}

function createInitialState(): CmsStoreState {
  const now = new Date().toISOString();
  const initialContent = structuredClone(DEFAULT_FINEDGE_CONTENT);
  return {
    siteId: "finedge",
    currentVersion: 1,
    updatedAt: now,
    published: initialContent,
    preview: null,
    previewUpdatedAt: null,
    history: [
      {
        versionId: "v1-init",
        version: 1,
        timestamp: now,
        actor: "system",
        action: "init",
        summary: "Initial FinEdge published content seeded",
        changedPaths: ["*"],
        snapshot: structuredClone(initialContent),
      },
    ],
  };
}

async function ensureStoreFile(): Promise<CmsStoreState> {
  if (hasRedis()) {
    const raw = await redisCommand<string>(["GET", REDIS_KEY]);
    if (typeof raw === "string" && raw.length > 0) {
      return JSON.parse(raw) as CmsStoreState;
    }
    const initial = createInitialState();
    await redisCommand(["SET", REDIS_KEY, JSON.stringify(initial)]);
    return initial;
  }

  try {
    const raw = await fs.readFile(STORE_FILE, "utf-8");
    return JSON.parse(raw) as CmsStoreState;
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const initial = createInitialState();
    await fs.writeFile(STORE_FILE, JSON.stringify(initial, null, 2), "utf-8");
    return initial;
  }
}

async function writeStoreFile(state: CmsStoreState): Promise<void> {
  if (hasRedis()) {
    await redisCommand(["SET", REDIS_KEY, JSON.stringify(state)]);
    return;
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(STORE_FILE, JSON.stringify(state, null, 2), "utf-8");
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

/**
 * Deep merges a partial CMS patch into the existing SiteContent.
 * For arrays of objects with `id` (e.g. pricing.plans, services.items),
 * items in the patch are matched by `id` and merged into existing items,
 * or appended if a new `id` is introduced.
 */
function deepMergeCms(base: unknown, patch: unknown): unknown {
  if (patch === undefined) return base;
  if (patch === null || typeof patch !== "object") return patch;

  if (Array.isArray(patch)) {
    if (
      Array.isArray(base) &&
      patch.length > 0 &&
      patch.every((item) => isPlainObject(item) && typeof item.id === "string")
    ) {
      const merged = base.map((b) => (isPlainObject(b) ? { ...b } : b));
      for (const patchItem of patch) {
        const idx = merged.findIndex(
          (m) => isPlainObject(m) && m.id === patchItem.id
        );
        if (idx >= 0) {
          merged[idx] = deepMergeCms(merged[idx], patchItem) as Record<
            string,
            unknown
          >;
        } else {
          merged.push(patchItem);
        }
      }
      return merged;
    }
    return patch;
  }

  if (isPlainObject(base) && isPlainObject(patch)) {
    const result: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) {
        result[key] = deepMergeCms(base[key], value);
      }
    }
    return result;
  }

  return patch;
}

function collectChangedPaths(
  before: unknown,
  after: unknown,
  prefix = ""
): string[] {
  if (Object.is(before, after)) return [];
  if (
    before === null ||
    after === null ||
    typeof before !== "object" ||
    typeof after !== "object"
  ) {
    return [prefix || "root"];
  }

  if (Array.isArray(before) && Array.isArray(after)) {
    if (JSON.stringify(before) === JSON.stringify(after)) return [];
    const changes: string[] = [];
    const maxLen = Math.max(before.length, after.length);
    for (let i = 0; i < maxLen; i++) {
      const itemA = before[i];
      const itemB = after[i];
      const idLabel =
        isPlainObject(itemB) && typeof itemB.id === "string"
          ? itemB.id
          : String(i);
      changes.push(
        ...collectChangedPaths(itemA, itemB, `${prefix}[${idLabel}]`)
      );
    }
    return changes;
  }

  const objA = before as Record<string, unknown>;
  const objB = after as Record<string, unknown>;
  const keys = new Set([...Object.keys(objA), ...Object.keys(objB)]);
  const changes: string[] = [];
  for (const key of keys) {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    changes.push(...collectChangedPaths(objA[key], objB[key], nextPrefix));
  }
  return changes;
}

export async function getCmsState(): Promise<CmsStoreState> {
  return ensureStoreFile();
}

export async function getPublishedContent(): Promise<{
  content: SiteContent;
  version: number;
  updatedAt: string;
  hasPreview: boolean;
}> {
  const state = await ensureStoreFile();
  return {
    content: state.published,
    version: state.currentVersion,
    updatedAt: state.updatedAt,
    hasPreview: state.preview !== null,
  };
}

export async function getActiveContent(usePreview: boolean): Promise<{
  content: SiteContent;
  isPreview: boolean;
  version: number;
  updatedAt: string;
}> {
  const state = await ensureStoreFile();
  if (usePreview && state.preview) {
    return {
      content: state.preview,
      isPreview: true,
      version: state.currentVersion,
      updatedAt: state.previewUpdatedAt || state.updatedAt,
    };
  }
  return {
    content: state.published,
    isPreview: false,
    version: state.currentVersion,
    updatedAt: state.updatedAt,
  };
}

export interface PatchContentResult {
  ok: true;
  mode: "publish" | "preview";
  version: number;
  versionId: string;
  updatedAt: string;
  changedPaths: string[];
  content: SiteContent;
}

export interface PatchContentValidationError {
  ok: false;
  issues: Array<{ path: string; message: string }>;
}

export async function patchSiteContent(
  patch: Record<string, unknown>,
  options: {
    mode?: "publish" | "preview";
    actor?: string;
    summary?: string;
  } = {}
): Promise<PatchContentResult | PatchContentValidationError> {
  const mode = options.mode ?? "publish";
  const actor = options.actor?.trim() || "syncora-api";
  const state = await ensureStoreFile();

  const baseContent =
    mode === "preview" && state.preview ? state.preview : state.published;
  const candidate = deepMergeCms(baseContent, patch);

  const parsed = siteContentSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join(".") || "root",
        message: issue.message,
      })),
    };
  }

  const validatedContent = parsed.data;
  const changedPaths = collectChangedPaths(baseContent, validatedContent);
  const now = new Date().toISOString();
  const nextVersion =
    mode === "publish" ? state.currentVersion + 1 : state.currentVersion;
  const versionId = `v${nextVersion}-${crypto.randomBytes(3).toString("hex")}`;

  const summary =
    options.summary?.trim() ||
    (changedPaths.length > 0
      ? `${mode === "preview" ? "Previewed" : "Updated"} ${changedPaths.slice(0, 4).join(", ")}${changedPaths.length > 4 ? ` (+${changedPaths.length - 4} more)` : ""}`
      : `No-op ${mode} request`);

  const entry: ChangeHistoryEntry = {
    versionId,
    version: nextVersion,
    timestamp: now,
    actor,
    action: mode,
    summary,
    changedPaths,
    snapshot: structuredClone(validatedContent),
  };

  if (mode === "preview") {
    state.preview = validatedContent;
    state.previewUpdatedAt = now;
  } else {
    state.published = validatedContent;
    state.currentVersion = nextVersion;
    state.updatedAt = now;
    state.preview = null;
    state.previewUpdatedAt = null;
  }

  state.history = [entry, ...state.history].slice(0, MAX_HISTORY_ENTRIES);
  await writeStoreFile(state);

  if (mode === "publish") {
    emitCmsUpdate({
      siteId: "finedge",
      version: nextVersion,
      updatedAt: now,
    });
  }

  return {
    ok: true,
    mode,
    version: nextVersion,
    versionId,
    updatedAt: now,
    changedPaths,
    content: validatedContent,
  };
}

export async function publishPreviewContent(actor = "syncora-api"): Promise<{
  ok: boolean;
  message: string;
  version?: number;
  versionId?: string;
  updatedAt?: string;
  content?: SiteContent;
}> {
  const state = await ensureStoreFile();
  if (!state.preview) {
    return { ok: false, message: "No staged preview content to publish." };
  }

  const parsed = siteContentSchema.safeParse(state.preview);
  if (!parsed.success) {
    return { ok: false, message: "Staged preview failed validation." };
  }

  const now = new Date().toISOString();
  const nextVersion = state.currentVersion + 1;
  const versionId = `v${nextVersion}-${crypto.randomBytes(3).toString("hex")}`;
  const changedPaths = collectChangedPaths(state.published, parsed.data);

  const entry: ChangeHistoryEntry = {
    versionId,
    version: nextVersion,
    timestamp: now,
    actor,
    action: "publish",
    summary: `Published staged preview (${changedPaths.length} field(s) changed)`,
    changedPaths,
    snapshot: structuredClone(parsed.data),
  };

  state.published = parsed.data;
  state.currentVersion = nextVersion;
  state.updatedAt = now;
  state.preview = null;
  state.previewUpdatedAt = null;
  state.history = [entry, ...state.history].slice(0, MAX_HISTORY_ENTRIES);
  await writeStoreFile(state);

  emitCmsUpdate({
    siteId: "finedge",
    version: nextVersion,
    updatedAt: now,
  });

  return {
    ok: true,
    message: "Preview promoted to live published content.",
    version: nextVersion,
    versionId,
    updatedAt: now,
    content: parsed.data,
  };
}

export async function discardPreviewContent(): Promise<void> {
  const state = await ensureStoreFile();
  state.preview = null;
  state.previewUpdatedAt = null;
  await writeStoreFile(state);
}

export async function rollbackSiteContent(
  versionId?: string,
  actor = "syncora-api"
): Promise<{
  ok: boolean;
  message: string;
  version?: number;
  versionId?: string;
  restoredFromVersionId?: string;
  updatedAt?: string;
  content?: SiteContent;
}> {
  const state = await ensureStoreFile();
  let targetEntry: ChangeHistoryEntry | undefined;

  if (versionId) {
    targetEntry = state.history.find((h) => h.versionId === versionId);
  } else {
    // Rollback to the most recent published/init snapshot before the current one
    const publishedEntries = state.history.filter(
      (h) => h.action === "publish" || h.action === "init" || h.action === "rollback"
    );
    targetEntry = publishedEntries[1] ?? publishedEntries[0];
  }

  if (!targetEntry) {
    return {
      ok: false,
      message: versionId
        ? `Version "${versionId}" not found in change history.`
        : "No previous version available to roll back to.",
    };
  }

  const parsed = siteContentSchema.safeParse(targetEntry.snapshot);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Target snapshot failed schema validation.",
    };
  }

  const now = new Date().toISOString();
  const nextVersion = state.currentVersion + 1;
  const newVersionId = `v${nextVersion}-${crypto.randomBytes(3).toString("hex")}`;
  const changedPaths = collectChangedPaths(state.published, parsed.data);

  const rollbackEntry: ChangeHistoryEntry = {
    versionId: newVersionId,
    version: nextVersion,
    timestamp: now,
    actor,
    action: "rollback",
    summary: `Rolled back to ${targetEntry.versionId} (v${targetEntry.version})`,
    changedPaths,
    snapshot: structuredClone(parsed.data),
  };

  state.published = parsed.data;
  state.currentVersion = nextVersion;
  state.updatedAt = now;
  state.preview = null;
  state.previewUpdatedAt = null;
  state.history = [rollbackEntry, ...state.history].slice(
    0,
    MAX_HISTORY_ENTRIES
  );
  await writeStoreFile(state);

  emitCmsUpdate({
    siteId: "finedge",
    version: nextVersion,
    updatedAt: now,
  });

  return {
    ok: true,
    message: `Successfully rolled back to ${targetEntry.versionId}.`,
    version: nextVersion,
    versionId: newVersionId,
    restoredFromVersionId: targetEntry.versionId,
    updatedAt: now,
    content: parsed.data,
  };
}
