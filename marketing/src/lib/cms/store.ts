import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { DEFAULT_SITE_ID } from "./auth";
import { broadcastSyncEvent } from "./events";
import type {
  HistoryEntry,
  InquiryRecord,
  SiteContent,
  SiteRecord,
  StoreSchema,
  ValidationIssue,
  ValidationResult,
} from "./types";

const SEED_FILE = path.join(process.cwd(), "data", "seed.json");
const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "growthx-data")
  : path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");
const REDIS_URL =
  process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const REDIS_TOKEN =
  process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
const REDIS_KEY = "cms:growthx";
const MAX_HISTORY_ENTRIES = 100;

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

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const SAFE_HREF_RE = /^(#[A-Za-z0-9_-]*|\/[A-Za-z0-9_./-]*|https?:\/\/.+|mailto:.+|tel:.+)$/i;

function utcNowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isIdDictArray(arr: unknown[]): arr is Array<Record<string, unknown> & { id: string }> {
  return arr.every((x) => isPlainObject(x) && typeof x.id === "string");
}

export function computeChangedPaths(oldVal: unknown, newVal: unknown, prefix = ""): string[] {
  if (typeof oldVal !== typeof newVal || Array.isArray(oldVal) !== Array.isArray(newVal)) {
    return [prefix || "root"];
  }
  if (isPlainObject(oldVal) && isPlainObject(newVal)) {
    const paths: string[] = [];
    const keys = Array.from(new Set([...Object.keys(oldVal), ...Object.keys(newVal)])).sort();
    for (const key of keys) {
      const childPath = prefix ? `${prefix}.${key}` : key;
      if (!(key in oldVal) || !(key in newVal)) {
        paths.push(childPath);
      } else {
        paths.push(...computeChangedPaths(oldVal[key], newVal[key], childPath));
      }
    }
    return paths;
  }
  if (Array.isArray(oldVal) && Array.isArray(newVal)) {
    if (JSON.stringify(oldVal) === JSON.stringify(newVal)) return [];
    if (isIdDictArray(oldVal) && isIdDictArray(newVal)) {
      const oldMap = new Map(oldVal.map((x) => [x.id, x]));
      const newMap = new Map(newVal.map((x) => [x.id, x]));
      const ids = Array.from(new Set([...oldMap.keys(), ...newMap.keys()])).sort();
      const paths: string[] = [];
      for (const id of ids) {
        const itemPath = `${prefix}[${id}]`;
        if (!oldMap.has(id) || !newMap.has(id)) {
          paths.push(itemPath);
        } else {
          paths.push(...computeChangedPaths(oldMap.get(id), newMap.get(id), itemPath));
        }
      }
      return paths;
    }
    return [prefix || "root"];
  }
  return oldVal !== newVal ? [prefix || "root"] : [];
}

export function deepMerge(
  base: unknown,
  patch: unknown,
  mergeArraysById = true
): unknown {
  if (isPlainObject(base) && isPlainObject(patch)) {
    const result: Record<string, unknown> = deepClone(base);
    for (const [key, value] of Object.entries(patch)) {
      if (key === "siteId") continue;
      if (key in result) {
        result[key] = deepMerge(result[key], value, mergeArraysById);
      } else if (Array.isArray(value) && mergeArraysById) {
        result[key] = value
          .filter((item) => !(isPlainObject(item) && item._delete === true))
          .map((item) => deepClone(item));
      } else {
        result[key] = deepClone(value);
      }
    }
    return result;
  }

  if (
    mergeArraysById &&
    Array.isArray(base) &&
    Array.isArray(patch) &&
    patch.length > 0 &&
    isIdDictArray(base) &&
    isIdDictArray(patch)
  ) {
    let resultList = deepClone(base);
    for (const patchItem of patch) {
      const id = patchItem.id;
      if (patchItem._delete === true) {
        resultList = resultList.filter((item) => item.id !== id);
        continue;
      }
      const cleaned: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(patchItem)) {
        if (k !== "_delete") cleaned[k] = v;
      }
      const idx = resultList.findIndex((item) => item.id === id);
      if (idx >= 0) {
        resultList[idx] = deepMerge(resultList[idx], cleaned, true) as Record<string, unknown> & { id: string };
      } else {
        resultList.push(deepClone(cleaned) as Record<string, unknown> & { id: string });
      }
    }
    return resultList;
  }

  return deepClone(patch);
}

export function validateContent(content: unknown): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const err = (p: string, message: string) => errors.push({ path: p, message });
  const warn = (p: string, message: string) => warnings.push({ path: p, message });

  const requireStr = (
    obj: Record<string, unknown>,
    key: string,
    p: string,
    minLen = 1,
    maxLen = 2000
  ): string | null => {
    const val = obj[key];
    if (typeof val !== "string") {
      err(p, `${p} must be a string.`);
      return null;
    }
    const trimmed = val.trim();
    if (trimmed.length < minLen) {
      err(p, `${p} must not be empty.`);
      return null;
    }
    if (trimmed.length > maxLen) {
      err(p, `${p} must be at most ${maxLen} characters.`);
      return null;
    }
    return trimmed;
  };

  const checkHref = (value: unknown, p: string) => {
    if (typeof value !== "string" || !value.trim()) {
      err(p, `${p} must be a non-empty URL or anchor.`);
      return;
    }
    if (!SAFE_HREF_RE.test(value.trim())) {
      err(p, `${p} must start with #, /, http://, https://, mailto:, or tel:.`);
    }
  };

  const checkUniqueIds = (items: unknown[], p: string) => {
    const seen = new Set<string>();
    items.forEach((item, idx) => {
      if (!isPlainObject(item)) {
        err(`${p}[${idx}]`, "Item must be an object.");
        return;
      }
      const id = item.id;
      if (typeof id !== "string" || !id.trim()) {
        err(`${p}[${idx}].id`, "Item id must be a non-empty string.");
      } else if (seen.has(id)) {
        err(`${p}[${idx}].id`, `Duplicate id '${id}' in ${p}.`);
      } else {
        seen.add(id);
      }
    });
  };

  if (!isPlainObject(content)) {
    return {
      valid: false,
      errors: [{ path: "root", message: "Payload must be a JSON object." }],
      warnings: [],
    };
  }

  if (content.siteId !== DEFAULT_SITE_ID) {
    err("siteId", `siteId must equal '${DEFAULT_SITE_ID}'.`);
  }

  if (!isPlainObject(content.agency)) {
    err("agency", "agency section is required.");
  } else {
    requireStr(content.agency, "name", "agency.name", 1, 80);
    requireStr(content.agency, "description", "agency.description", 10, 600);
    requireStr(content.agency, "tagline", "agency.tagline", 2, 160);
    if (Array.isArray(content.agency.socialLinks)) {
      checkUniqueIds(content.agency.socialLinks, "agency.socialLinks");
      content.agency.socialLinks.forEach((l, i) => {
        if (isPlainObject(l)) {
          requireStr(l, "label", `agency.socialLinks[${i}].label`, 1, 40);
          checkHref(l.url, `agency.socialLinks[${i}].url`);
        }
      });
    }
  }

  if (!isPlainObject(content.hero)) {
    err("hero", "hero section is required.");
  } else {
    requireStr(content.hero, "heading", "hero.heading", 3, 160);
    requireStr(content.hero, "description", "hero.description", 10, 600);
    if (!isPlainObject(content.hero.primaryCta)) {
      err("hero.primaryCta", "hero.primaryCta object is required.");
    } else {
      requireStr(content.hero.primaryCta, "label", "hero.primaryCta.label", 2, 60);
      checkHref(content.hero.primaryCta.href, "hero.primaryCta.href");
    }
    if (isPlainObject(content.hero.secondaryCta)) {
      requireStr(content.hero.secondaryCta, "label", "hero.secondaryCta.label", 2, 60);
      checkHref(content.hero.secondaryCta.href, "hero.secondaryCta.href");
    }
    if (Array.isArray(content.hero.stats)) {
      checkUniqueIds(content.hero.stats, "hero.stats");
    }
  }

  if (!isPlainObject(content.about)) {
    err("about", "about section is required.");
  } else {
    requireStr(content.about, "heading", "about.heading", 3, 160);
    requireStr(content.about, "introduction", "about.introduction", 10, 1200);
    requireStr(content.about, "mission", "about.mission", 10, 800);
    if (Array.isArray(content.about.reasons)) {
      checkUniqueIds(content.about.reasons, "about.reasons");
      content.about.reasons.forEach((r, i) => {
        if (isPlainObject(r)) {
          requireStr(r, "title", `about.reasons[${i}].title`, 2, 80);
          requireStr(r, "description", `about.reasons[${i}].description`, 5, 400);
        }
      });
    }
  }

  if (!isPlainObject(content.services)) {
    err("services", "services section is required.");
  } else {
    requireStr(content.services, "heading", "services.heading", 3, 160);
    if (!Array.isArray(content.services.items) || content.services.items.length === 0) {
      err("services.items", "At least one service item is required.");
    } else {
      checkUniqueIds(content.services.items, "services.items");
      content.services.items.forEach((s, i) => {
        if (isPlainObject(s)) {
          requireStr(s, "title", `services.items[${i}].title`, 2, 100);
          requireStr(s, "description", `services.items[${i}].description`, 10, 600);
        }
      });
    }
  }

  if (!isPlainObject(content.packages)) {
    err("packages", "packages section is required.");
  } else {
    requireStr(content.packages, "heading", "packages.heading", 3, 160);
    requireStr(content.packages, "currencySymbol", "packages.currencySymbol", 1, 5);
    requireStr(content.packages, "billingPeriod", "packages.billingPeriod", 1, 20);
    if (!Array.isArray(content.packages.items) || content.packages.items.length === 0) {
      err("packages.items", "At least one package item is required.");
    } else {
      checkUniqueIds(content.packages.items, "packages.items");
      let featuredCount = 0;
      content.packages.items.forEach((pkg, i) => {
        if (!isPlainObject(pkg)) return;
        requireStr(pkg, "name", `packages.items[${i}].name`, 1, 60);
        const price = pkg.price;
        if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
          err(`packages.items[${i}].price`, "Package price must be a positive number.");
        } else if (price > 10_000_000) {
          err(`packages.items[${i}].price`, "Package price exceeds reasonable maximum (10,000,000).");
        }
        if (pkg.featured === true) featuredCount += 1;
        if (
          !Array.isArray(pkg.features) ||
          pkg.features.length === 0 ||
          !pkg.features.every((f) => typeof f === "string" && f.trim().length > 0)
        ) {
          err(`packages.items[${i}].features`, "Package must include at least one non-empty feature.");
        }
        requireStr(pkg, "ctaLabel", `packages.items[${i}].ctaLabel`, 2, 50);
      });
      if (featuredCount > 1) {
        warn("packages.items", "Multiple packages are marked as featured; UI looks best with one.");
      }
    }
  }

  if (content.marketingPlans !== undefined) {
    if (!isPlainObject(content.marketingPlans)) {
      err("marketingPlans", "marketingPlans must be an object.");
    } else if (!Array.isArray(content.marketingPlans.items)) {
      err("marketingPlans.items", "marketingPlans.items must be a list.");
    } else {
      checkUniqueIds(content.marketingPlans.items, "marketingPlans.items");
      content.marketingPlans.items.forEach((plan, i) => {
        if (isPlainObject(plan)) {
          requireStr(plan, "title", `marketingPlans.items[${i}].title`, 2, 140);
          requireStr(plan, "channel", `marketingPlans.items[${i}].channel`, 2, 80);
          requireStr(plan, "status", `marketingPlans.items[${i}].status`, 2, 40);
          requireStr(plan, "objective", `marketingPlans.items[${i}].objective`, 3, 400);
          if (
            !Array.isArray(plan.steps) ||
            plan.steps.length === 0 ||
            !plan.steps.every((s) => typeof s === "string" && s.trim().length > 0)
          ) {
            err(
              `marketingPlans.items[${i}].steps`,
              "Each marketing plan must include at least one action step."
            );
          }
        }
      });
    }
  }

  if (!isPlainObject(content.promotions)) {
    err("promotions", "promotions section is required.");
  } else if (!Array.isArray(content.promotions.items)) {
    err("promotions.items", "promotions.items must be a list.");
  } else {
    checkUniqueIds(content.promotions.items, "promotions.items");
    content.promotions.items.forEach((promo, i) => {
      if (isPlainObject(promo)) {
        requireStr(promo, "title", `promotions.items[${i}].title`, 2, 100);
        requireStr(promo, "discountBadge", `promotions.items[${i}].discountBadge`, 1, 40);
        requireStr(promo, "description", `promotions.items[${i}].description`, 5, 500);
        if ("active" in promo && typeof promo.active !== "boolean") {
          err(`promotions.items[${i}].active`, "active must be a boolean.");
        }
      }
    });
  }

  if (content.campaignAnnouncements !== undefined) {
    if (!Array.isArray(content.campaignAnnouncements)) {
      err("campaignAnnouncements", "campaignAnnouncements must be a list.");
    } else {
      checkUniqueIds(content.campaignAnnouncements, "campaignAnnouncements");
      content.campaignAnnouncements.forEach((ann, i) => {
        if (isPlainObject(ann)) {
          requireStr(ann, "message", `campaignAnnouncements[${i}].message`, 3, 280);
          if ("active" in ann && typeof ann.active !== "boolean") {
            err(`campaignAnnouncements[${i}].active`, "active must be a boolean.");
          }
          if (ann.linkTarget) checkHref(ann.linkTarget, `campaignAnnouncements[${i}].linkTarget`);
        }
      });
    }
  }

  if (!isPlainObject(content.portfolio)) {
    err("portfolio", "portfolio section is required.");
  } else if (!Array.isArray(content.portfolio.items) || content.portfolio.items.length === 0) {
    err("portfolio.items", "At least one portfolio item is required.");
  } else {
    checkUniqueIds(content.portfolio.items, "portfolio.items");
    content.portfolio.items.forEach((item, i) => {
      if (isPlainObject(item)) {
        requireStr(item, "title", `portfolio.items[${i}].title`, 2, 120);
        requireStr(item, "client", `portfolio.items[${i}].client`, 2, 100);
        requireStr(item, "category", `portfolio.items[${i}].category`, 2, 60);
        requireStr(item, "summary", `portfolio.items[${i}].summary`, 10, 500);
        if ("isDemo" in item && typeof item.isDemo !== "boolean") {
          err(`portfolio.items[${i}].isDemo`, "isDemo must be a boolean.");
        }
      }
    });
  }

  if (!isPlainObject(content.contact)) {
    err("contact", "contact section is required.");
  } else {
    const email = requireStr(content.contact, "email", "contact.email", 5, 120);
    if (email && !EMAIL_RE.test(email)) {
      err("contact.email", "contact.email must be a valid email address.");
    }
    const phone = requireStr(content.contact, "phone", "contact.phone", 6, 40);
    if (phone && (phone.match(/\d/g) || []).length < 7) {
      err("contact.phone", "contact.phone must contain at least 7 digits.");
    }
    requireStr(content.contact, "address", "contact.address", 5, 300);
  }

  return { valid: errors.length === 0, errors, warnings };
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString("hex")}`;
}

async function loadStore(): Promise<StoreSchema> {
  if (hasRedis()) {
    const raw = await redisCommand<string>(["GET", REDIS_KEY]);
    if (typeof raw === "string" && raw.length > 0) {
      return JSON.parse(raw) as StoreSchema;
    }
  } else {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf-8");
      return JSON.parse(raw) as StoreSchema;
    }
  }

  const seed = JSON.parse(fs.readFileSync(SEED_FILE, "utf-8")) as SiteContent;
  const now = utcNowIso();
  const initial: StoreSchema = {
    sites: {
      [DEFAULT_SITE_ID]: {
        siteId: DEFAULT_SITE_ID,
        version: 1,
        updatedAt: now,
        publishedAt: now,
        published: deepClone(seed),
        draft: null,
        draftUpdatedAt: null,
        history: [
          {
            id: makeId("rev"),
            version: 1,
            timestamp: now,
            actor: "system",
            action: "seed",
            note: "Initial GrowthX structured content published.",
            changedPaths: ["root"],
            snapshot: deepClone(seed),
          },
        ],
        inquiries: [],
      },
    },
  };
  await saveStore(initial);
  return initial;
}

async function saveStore(store: StoreSchema): Promise<void> {
  if (hasRedis()) {
    await redisCommand(["SET", REDIS_KEY, JSON.stringify(store)]);
    return;
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), "utf-8");
  fs.renameSync(tmpFile, STORE_FILE);
}

function getSite(store: StoreSchema, siteId: string): SiteRecord | null {
  return store.sites[siteId] || null;
}

export async function getPublicContent(siteId: string, preview = false) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return null;
  const isPreview = preview && site.draft !== null;
  const content = isPreview ? site.draft! : site.published;
  return {
    siteId: site.siteId,
    version: site.version,
    mode: isPreview ? "preview" : "published",
    isPreview,
    hasPreview: site.draft !== null,
    hasUnpublishedDraft: site.draft !== null,
    updatedAt: isPreview ? site.draftUpdatedAt || site.updatedAt : site.updatedAt,
    publishedAt: site.publishedAt,
    content: deepClone(content),
  };
}

export async function getMeta(siteId: string) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return null;
  return {
    siteId: site.siteId,
    version: site.version,
    updatedAt: site.updatedAt,
    publishedAt: site.publishedAt,
    hasUnpublishedDraft: site.draft !== null,
    draftUpdatedAt: site.draftUpdatedAt,
  };
}

export async function getManage(siteId: string) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return null;
  return {
    siteId: site.siteId,
    version: site.version,
    updatedAt: site.updatedAt,
    publishedAt: site.publishedAt,
    hasUnpublishedDraft: site.draft !== null,
    draftUpdatedAt: site.draftUpdatedAt,
    historyCount: site.history.length,
    inquiryCount: site.inquiries.length,
    published: deepClone(site.published),
    draft: site.draft ? deepClone(site.draft) : null,
  };
}

export async function applyPatch(
  siteId: string,
  patch: Record<string, unknown>,
  options: {
    mode?: "publish" | "draft";
    actor?: string;
    note?: string;
    mergeArraysById?: boolean;
  } = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const mode = options.mode === "draft" ? "draft" : "publish";
  const actor = String(options.actor || "syncora").slice(0, 80);
  const mergeArraysById = options.mergeArraysById !== false;

  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return { status: 404, body: { error: `Unknown siteId '${siteId}'.` } };
  if (!isPlainObject(patch) || Object.keys(patch).length === 0) {
    return { status: 400, body: { error: "updates/patch must be a non-empty JSON object." } };
  }

  const base = mode === "draft" && site.draft !== null ? site.draft : site.published;
  const candidate = deepMerge(base, patch, mergeArraysById);
  const validation = validateContent(candidate);
  if (!validation.valid) {
    return {
      status: 422,
      body: { error: "Validation failed before publishing.", validation },
    };
  }

  const now = utcNowIso();
  const changedPaths = computeChangedPaths(mode === "publish" ? site.published : base, candidate);

  if (mode === "draft") {
    site.draft = candidate as SiteContent;
    site.draftUpdatedAt = now;
    await saveStore(store);
    broadcastSyncEvent({
      type: "draft_saved",
      siteId,
      version: site.version,
      updatedAt: now,
    });
    return {
      status: 200,
      body: {
        status: "draft_saved",
        siteId,
        version: site.version,
        draftUpdatedAt: now,
        changedPaths,
        validation,
        previewUrl: "/?preview=true",
        draft: deepClone(candidate),
      },
    };
  }

  const newVersion = site.version + 1;
  const entry: HistoryEntry = {
    id: makeId("rev"),
    version: newVersion,
    timestamp: now,
    actor,
    action: "patch_publish",
    note: String(options.note || `Updated ${changedPaths.length} field(s) via Syncora API.`).slice(0, 300),
    changedPaths,
    snapshot: deepClone(candidate) as SiteContent,
  };
  site.published = candidate as SiteContent;
  site.version = newVersion;
  site.updatedAt = now;
  site.publishedAt = now;
  site.draft = null;
  site.draftUpdatedAt = null;
  site.history.unshift(entry);
  site.history = site.history.slice(0, MAX_HISTORY_ENTRIES);
  await saveStore(store);

  broadcastSyncEvent({
    type: "content_updated",
    siteId,
    version: newVersion,
    updatedAt: now,
  });

  return {
    status: 200,
    body: {
      status: "published",
      siteId,
      version: newVersion,
      publishedAt: now,
      historyId: entry.id,
      changedPaths,
      validation,
      content: deepClone(candidate),
    },
  };
}

export async function dryRunValidate(
  siteId: string,
  patch: Record<string, unknown> | null,
  mergeArraysById = true
) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return { status: 404, body: { error: `Unknown siteId '${siteId}'.` } };
  const base = !patch && site.draft ? site.draft : site.published;
  const candidate = patch ? deepMerge(base, patch, mergeArraysById) : base;
  const validation = validateContent(candidate);
  const changedPaths = computeChangedPaths(site.published, candidate);
  return {
    status: 200,
    body: { siteId, ...validation, changedPaths },
  };
}

export async function publishDraft(siteId: string, actor = "syncora", note = "") {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return { status: 404, body: { error: `Unknown siteId '${siteId}'.` } };
  if (!site.draft) {
    return { status: 400, body: { error: "No unpublished draft exists to publish." } };
  }
  const validation = validateContent(site.draft);
  if (!validation.valid) {
    return {
      status: 422,
      body: { error: "Draft failed validation and cannot be published.", validation },
    };
  }
  const now = utcNowIso();
  const changedPaths = computeChangedPaths(site.published, site.draft);
  const newVersion = site.version + 1;
  const entry: HistoryEntry = {
    id: makeId("rev"),
    version: newVersion,
    timestamp: now,
    actor: actor.slice(0, 80),
    action: "publish_draft",
    note: (note || "Published staged draft preview.").slice(0, 300),
    changedPaths,
    snapshot: deepClone(site.draft),
  };
  site.published = deepClone(site.draft);
  site.version = newVersion;
  site.updatedAt = now;
  site.publishedAt = now;
  site.draft = null;
  site.draftUpdatedAt = null;
  site.history.unshift(entry);
  site.history = site.history.slice(0, MAX_HISTORY_ENTRIES);
  await saveStore(store);

  broadcastSyncEvent({
    type: "content_updated",
    siteId,
    version: newVersion,
    updatedAt: now,
  });

  return {
    status: 200,
    body: {
      status: "published",
      siteId,
      version: newVersion,
      publishedAt: now,
      historyId: entry.id,
      changedPaths,
      validation,
      content: deepClone(site.published),
    },
  };
}

export async function discardDraft(siteId: string) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return { status: 404, body: { error: `Unknown siteId '${siteId}'.` } };
  const hadDraft = site.draft !== null;
  site.draft = null;
  site.draftUpdatedAt = null;
  await saveStore(store);
  return { status: 200, body: { status: "draft_discarded", siteId, hadDraft } };
}

export async function getHistory(siteId: string, includeSnapshots = false) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return null;
  const history = site.history.map((entry) => {
    const pkgItems = entry.snapshot?.packages?.items || [];
    const base: Record<string, unknown> = {
      id: entry.id,
      version: entry.version,
      timestamp: entry.timestamp,
      actor: entry.actor,
      action: entry.action,
      note: entry.note,
      changedPaths: entry.changedPaths,
      packagesSummary: pkgItems.map((p) => ({ id: p.id, name: p.name, price: p.price })),
    };
    if (entry.rolledBackToVersion !== undefined) {
      base.rolledBackFromVersion = entry.rolledBackFromVersion;
      base.rolledBackToVersion = entry.rolledBackToVersion;
      base.rolledBackToHistoryId = entry.rolledBackToHistoryId;
    }
    if (includeSnapshots) base.snapshot = deepClone(entry.snapshot);
    return base;
  });
  return {
    siteId,
    currentVersion: site.version,
    count: history.length,
    history,
  };
}

export async function getHistoryEntry(siteId: string, historyId: string) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return null;
  const entry = site.history.find((h) => h.id === historyId);
  return entry ? deepClone(entry) : null;
}

export async function rollbackSite(
  siteId: string,
  options: { historyId?: string; version?: number; actor?: string; note?: string }
) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return { status: 404, body: { error: `Unknown siteId '${siteId}'.` } };

  const target = site.history.find(
    (entry) =>
      (options.historyId && entry.id === options.historyId) ||
      (options.version !== undefined && entry.version === options.version)
  );
  if (!target) {
    return { status: 404, body: { error: "Matching history revision not found." } };
  }

  const restored = deepClone(target.snapshot);
  const validation = validateContent(restored);
  if (!validation.valid) {
    return {
      status: 422,
      body: { error: "Target snapshot failed current validation schema.", validation },
    };
  }

  const now = utcNowIso();
  const changedPaths = computeChangedPaths(site.published, restored);
  const newVersion = site.version + 1;
  const entry: HistoryEntry = {
    id: makeId("rev"),
    version: newVersion,
    timestamp: now,
    actor: String(options.actor || "syncora").slice(0, 80),
    action: "rollback",
    note: String(options.note || `Rolled back to v${target.version} (${target.id}).`).slice(0, 300),
    rolledBackFromVersion: site.version,
    rolledBackToVersion: target.version,
    rolledBackToHistoryId: target.id,
    changedPaths,
    snapshot: deepClone(restored),
  };

  site.published = restored;
  site.version = newVersion;
  site.updatedAt = now;
  site.publishedAt = now;
  site.draft = null;
  site.draftUpdatedAt = null;
  site.history.unshift(entry);
  site.history = site.history.slice(0, MAX_HISTORY_ENTRIES);
  await saveStore(store);

  broadcastSyncEvent({
    type: "rollback",
    siteId,
    version: newVersion,
    updatedAt: now,
  });

  return {
    status: 200,
    body: {
      status: "rolled_back",
      siteId,
      version: newVersion,
      restoredFromVersion: target.version,
      historyId: entry.id,
      changedPaths,
      content: deepClone(restored),
    },
  };
}

export async function addInquiry(siteId: string, payload: Record<string, unknown>) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return { status: 404, body: { error: `Unknown siteId '${siteId}'.` } };

  const name = String(payload.name ?? "").trim();
  const email = String(payload.email ?? "").trim();
  const phone = String(payload.phone ?? "").trim();
  const pkg = String(payload.package ?? "").trim();
  const promoCode = String(payload.promoCode ?? "").trim();
  const message = String(payload.message ?? "").trim();

  const errors: ValidationIssue[] = [];
  if (name.length < 2) errors.push({ path: "name", message: "Please enter your full name." });
  if (!EMAIL_RE.test(email)) errors.push({ path: "email", message: "Please enter a valid email address." });
  if (phone && (phone.match(/\d/g) || []).length < 7) {
    errors.push({ path: "phone", message: "Please enter a valid phone number." });
  }
  if (message.length < 5) {
    errors.push({ path: "message", message: "Please share a short note about your goals." });
  }
  if (errors.length > 0) {
    return { status: 422, body: { error: "Please fix the form errors.", errors } };
  }

  const inquiry: InquiryRecord = {
    id: makeId("inq"),
    siteId,
    timestamp: utcNowIso(),
    name: name.slice(0, 100),
    email: email.slice(0, 120),
    phone: phone.slice(0, 40),
    package: pkg.slice(0, 80),
    promoCode: promoCode.slice(0, 40),
    message: message.slice(0, 1500),
  };
  site.inquiries.unshift(inquiry);
  site.inquiries = site.inquiries.slice(0, 200);
  await saveStore(store);

  return {
    status: 201,
    body: {
      status: "received",
      inquiryId: inquiry.id,
      message: "Thanks for reaching out to GrowthX! Our strategy team will respond within 1 business day.",
      inquiry,
    },
  };
}

export async function listInquiries(siteId: string) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return null;
  return {
    siteId,
    count: site.inquiries.length,
    inquiries: deepClone(site.inquiries),
  };
}

export async function listMarketingPlans(siteId: string) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return null;
  const section = site.published.marketingPlans || {
    eyebrow: "Agency Marketing Plans",
    heading: "Active Growth Roadmap & Next Steps",
    description: "",
    items: [],
  };
  return {
    siteId,
    version: site.version,
    updatedAt: site.updatedAt,
    count: section.items.length,
    plans: deepClone(section.items),
  };
}

export async function createMarketingPlan(
  siteId: string,
  payload: Record<string, unknown>,
  actor = "mobile-app"
) {
  const store = await loadStore();
  const site = getSite(store, siteId);
  if (!site) return { status: 404, body: { error: `Unknown siteId '${siteId}'.` } };

  const title = String(payload.title ?? "").trim();
  const channel = String(payload.channel ?? "Growth Strategy").trim();
  const status = String(payload.status ?? "Planned").trim();
  const timeline = String(payload.timeline ?? "This Month").trim();
  const objective = String(payload.objective ?? "").trim();
  const owner = String(payload.owner ?? "Founder • GrowthX").trim();

  const rawSteps = Array.isArray(payload.steps)
    ? payload.steps.map((s) => String(s).trim()).filter(Boolean)
    : typeof payload.steps === "string"
    ? payload.steps
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const planId =
    typeof payload.id === "string" && payload.id.trim() ? payload.id.trim() : makeId("plan");

  const newPlan = {
    id: planId,
    title,
    channel,
    status,
    timeline,
    objective,
    owner,
    steps: rawSteps,
    createdAt: utcNowIso(),
  };

  const currentPlans = site.published.marketingPlans || {
    eyebrow: "Agency Marketing Plans",
    heading: "Active Growth Roadmap & Next Steps",
    description:
      "Live marketing plans created by founders and strategists. Any plan added or updated in the app reflects here immediately.",
    items: [],
  };

  const existingIdx = currentPlans.items.findIndex((p) => p.id === planId);
  const nextItems =
    existingIdx >= 0
      ? currentPlans.items.map((p, idx) => (idx === existingIdx ? newPlan : p))
      : [newPlan, ...currentPlans.items];

  return applyPatch(
    siteId,
    {
      marketingPlans: {
        ...currentPlans,
        items: nextItems,
      },
    },
    {
      mode: "publish",
      actor,
      note:
        existingIdx >= 0
          ? `Updated marketing plan "${title}" from ${actor}`
          : `Created new marketing plan "${title}" from ${actor}`,
      mergeArraysById: false,
    }
  );
}

