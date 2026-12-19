#!/usr/bin/env python3
"""
GrowthX Digital Marketing Agency — Server & Syncora Integration API

Zero-dependency Python 3.13 server providing:
- Static file hosting for the GrowthX website (/) and Syncora Demo Console (/syncora)
- Dynamic structured content API for siteId "growthx"
- API-key authenticated PATCH, dry-run validation, draft preview, publish,
  timestamped change history, rollback, and inquiry management endpoints.
"""

from __future__ import annotations

import copy
import hmac
import json
import mimetypes
import os
import re
import threading
import uuid
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse

BASE_DIR = Path(__file__).resolve().parent
PUBLIC_DIR = BASE_DIR / "public"
DATA_DIR = BASE_DIR / "data"
SEED_FILE = DATA_DIR / "seed.json"
STORE_FILE = DATA_DIR / "store.json"

DEFAULT_SITE_ID = "growthx"
DEFAULT_API_KEY = "syncora-growthx-demo-key-2026"
MAX_BODY_BYTES = 2 * 1024 * 1024  # 2 MB
MAX_HISTORY_ENTRIES = 100

# Ensure Windows serves modern web MIME types properly
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("image/png", ".png")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("application/json", ".json")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SAFE_HREF_RE = re.compile(r"^(#[A-Za-z0-9_-]*|/[A-Za-z0-9_./-]*|https?://.+|mailto:.+|tel:.+)$", re.IGNORECASE)


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def get_api_key() -> str:
    return os.environ.get("GROWTHX_API_KEY", DEFAULT_API_KEY)


def compute_changed_paths(old: Any, new: Any, prefix: str = "") -> list[str]:
    """Compute a concise list of dotted paths that changed between two JSON values."""
    if type(old) is not type(new):
        return [prefix or "root"]
    if isinstance(old, dict):
        paths: list[str] = []
        keys = sorted(set(old.keys()) | set(new.keys()))
        for key in keys:
            child_path = f"{prefix}.{key}" if prefix else key
            if key not in old or key not in new:
                paths.append(child_path)
            else:
                paths.extend(compute_changed_paths(old[key], new[key], child_path))
        return paths
    if isinstance(old, list):
        if old == new:
            return []
        # Provide helpful item-level paths when arrays of dicts share IDs
        if all(isinstance(x, dict) and "id" in x for x in old) and all(
            isinstance(x, dict) and "id" in x for x in new
        ):
            old_map = {x["id"]: x for x in old}
            new_map = {x["id"]: x for x in new}
            paths = []
            for item_id in sorted(set(old_map.keys()) | set(new_map.keys())):
                item_path = f"{prefix}[{item_id}]"
                if item_id not in old_map or item_id not in new_map:
                    paths.append(item_path)
                else:
                    paths.extend(compute_changed_paths(old_map[item_id], new_map[item_id], item_path))
            return paths
        return [prefix or "root"]
    if old != new:
        return [prefix or "root"]
    return []


def deep_merge(base: Any, patch: Any, merge_arrays_by_id: bool = True) -> Any:
    """
    Deep merge `patch` into a copy of `base`.
    - Dicts are merged recursively.
    - Lists of dicts with 'id' are merged/upserted by 'id' when merge_arrays_by_id=True
      (setting '_delete': true on a patch item removes that item).
    - Otherwise lists and scalars are replaced directly.
    """
    if isinstance(base, dict) and isinstance(patch, dict):
        result = copy.deepcopy(base)
        for key, value in patch.items():
            if key == "siteId":
                continue  # siteId is immutable
            if key in result:
                result[key] = deep_merge(result[key], value, merge_arrays_by_id=merge_arrays_by_id)
            else:
                if isinstance(value, list) and merge_arrays_by_id:
                    result[key] = [
                        copy.deepcopy(item)
                        for item in value
                        if not (isinstance(item, dict) and item.get("_delete") is True)
                    ]
                else:
                    result[key] = copy.deepcopy(value)
        return result

    if (
        merge_arrays_by_id
        and isinstance(base, list)
        and isinstance(patch, list)
        and len(patch) > 0
        and all(isinstance(x, dict) and isinstance(x.get("id"), str) for x in base)
        and all(isinstance(x, dict) and isinstance(x.get("id"), str) for x in patch)
    ):
        result_list = copy.deepcopy(base)
        index_by_id = {item["id"]: idx for idx, item in enumerate(result_list)}
        for patch_item in patch:
            item_id = patch_item["id"]
            if patch_item.get("_delete") is True:
                if item_id in index_by_id:
                    result_list = [x for x in result_list if x.get("id") != item_id]
                    index_by_id = {item["id"]: idx for idx, item in enumerate(result_list)}
                continue
            cleaned_item = {k: v for k, v in patch_item.items() if k != "_delete"}
            if item_id in index_by_id:
                idx = index_by_id[item_id]
                result_list[idx] = deep_merge(result_list[idx], cleaned_item, merge_arrays_by_id=True)
            else:
                result_list.append(copy.deepcopy(cleaned_item))
                index_by_id[item_id] = len(result_list) - 1
        return result_list

    return copy.deepcopy(patch)


def validate_content(content: Any) -> dict[str, Any]:
    """Validate full website content schema before saving/publishing."""
    errors: list[dict[str, str]] = []
    warnings: list[dict[str, str]] = []

    def err(path: str, message: str) -> None:
        errors.append({"path": path, "message": message})

    def warn(path: str, message: str) -> None:
        warnings.append({"path": path, "message": message})

    def require_str(obj: Any, key: str, path: str, min_len: int = 1, max_len: int = 2000) -> str | None:
        if not isinstance(obj, dict) or key not in obj or not isinstance(obj[key], str):
            err(path, f"{path} must be a string.")
            return None
        val = obj[key].strip()
        if len(val) < min_len:
            err(path, f"{path} must not be empty.")
            return None
        if len(val) > max_len:
            err(path, f"{path} must be at most {max_len} characters.")
            return None
        return val

    def check_href(value: Any, path: str) -> None:
        if not isinstance(value, str) or not value.strip():
            err(path, f"{path} must be a non-empty URL or anchor.")
            return
        if not SAFE_HREF_RE.match(value.strip()):
            err(path, f"{path} must start with #, /, http://, https://, mailto:, or tel:.")

    def check_unique_ids(items: list[Any], path: str) -> None:
        seen: set[str] = set()
        for idx, item in enumerate(items):
            if not isinstance(item, dict):
                err(f"{path}[{idx}]", "Item must be an object.")
                continue
            item_id = item.get("id")
            if not isinstance(item_id, str) or not item_id.strip():
                err(f"{path}[{idx}].id", "Item id must be a non-empty string.")
            elif item_id in seen:
                err(f"{path}[{idx}].id", f"Duplicate id '{item_id}' in {path}.")
            else:
                seen.add(item_id)

    if not isinstance(content, dict):
        return {"valid": False, "errors": [{"path": "root", "message": "Payload must be a JSON object."}], "warnings": []}

    if content.get("siteId") != DEFAULT_SITE_ID:
        err("siteId", f"siteId must equal '{DEFAULT_SITE_ID}'.")

    # Agency
    agency = content.get("agency")
    if not isinstance(agency, dict):
        err("agency", "agency section is required.")
    else:
        require_str(agency, "name", "agency.name", 1, 80)
        require_str(agency, "description", "agency.description", 10, 600)
        require_str(agency, "tagline", "agency.tagline", 2, 160)
        socials = agency.get("socialLinks", [])
        if isinstance(socials, list):
            check_unique_ids(socials, "agency.socialLinks")
            for idx, link in enumerate(socials):
                if isinstance(link, dict):
                    require_str(link, "label", f"agency.socialLinks[{idx}].label", 1, 40)
                    check_href(link.get("url"), f"agency.socialLinks[{idx}].url")

    # Hero
    hero = content.get("hero")
    if not isinstance(hero, dict):
        err("hero", "hero section is required.")
    else:
        require_str(hero, "heading", "hero.heading", 3, 160)
        require_str(hero, "description", "hero.description", 10, 600)
        primary_cta = hero.get("primaryCta")
        if not isinstance(primary_cta, dict):
            err("hero.primaryCta", "hero.primaryCta object is required.")
        else:
            require_str(primary_cta, "label", "hero.primaryCta.label", 2, 60)
            check_href(primary_cta.get("href"), "hero.primaryCta.href")
        secondary_cta = hero.get("secondaryCta")
        if isinstance(secondary_cta, dict):
            require_str(secondary_cta, "label", "hero.secondaryCta.label", 2, 60)
            check_href(secondary_cta.get("href"), "hero.secondaryCta.href")
        stats = hero.get("stats", [])
        if isinstance(stats, list):
            check_unique_ids(stats, "hero.stats")

    # About
    about = content.get("about")
    if not isinstance(about, dict):
        err("about", "about section is required.")
    else:
        require_str(about, "heading", "about.heading", 3, 160)
        require_str(about, "introduction", "about.introduction", 10, 1200)
        require_str(about, "mission", "about.mission", 10, 800)
        reasons = about.get("reasons", [])
        if isinstance(reasons, list):
            check_unique_ids(reasons, "about.reasons")
            for idx, r in enumerate(reasons):
                if isinstance(r, dict):
                    require_str(r, "title", f"about.reasons[{idx}].title", 2, 80)
                    require_str(r, "description", f"about.reasons[{idx}].description", 5, 400)

    # Services
    services = content.get("services")
    if not isinstance(services, dict):
        err("services", "services section is required.")
    else:
        require_str(services, "heading", "services.heading", 3, 160)
        items = services.get("items")
        if not isinstance(items, list) or len(items) == 0:
            err("services.items", "At least one service item is required.")
        else:
            check_unique_ids(items, "services.items")
            for idx, svc in enumerate(items):
                if isinstance(svc, dict):
                    require_str(svc, "title", f"services.items[{idx}].title", 2, 100)
                    require_str(svc, "description", f"services.items[{idx}].description", 10, 600)
                    feats = svc.get("features")
                    if feats is not None and (not isinstance(feats, list) or not all(isinstance(f, str) for f in feats)):
                        err(f"services.items[{idx}].features", "features must be a list of strings.")

    # Packages
    packages = content.get("packages")
    if not isinstance(packages, dict):
        err("packages", "packages section is required.")
    else:
        require_str(packages, "heading", "packages.heading", 3, 160)
        require_str(packages, "currencySymbol", "packages.currencySymbol", 1, 5)
        require_str(packages, "billingPeriod", "packages.billingPeriod", 1, 20)
        items = packages.get("items")
        if not isinstance(items, list) or len(items) == 0:
            err("packages.items", "At least one package item is required.")
        else:
            check_unique_ids(items, "packages.items")
            featured_count = 0
            for idx, pkg in enumerate(items):
                if not isinstance(pkg, dict):
                    continue
                require_str(pkg, "name", f"packages.items[{idx}].name", 1, 60)
                price = pkg.get("price")
                if isinstance(price, bool) or not isinstance(price, (int, float)) or price <= 0:
                    err(f"packages.items[{idx}].price", "Package price must be a positive number.")
                elif price > 10_000_000:
                    err(f"packages.items[{idx}].price", "Package price exceeds reasonable maximum (10,000,000).")
                if pkg.get("featured") is True:
                    featured_count += 1
                feats = pkg.get("features")
                if not isinstance(feats, list) or len(feats) == 0 or not all(
                    isinstance(f, str) and f.strip() for f in feats
                ):
                    err(f"packages.items[{idx}].features", "Package must include at least one non-empty feature.")
                require_str(pkg, "ctaLabel", f"packages.items[{idx}].ctaLabel", 2, 50)
            if featured_count > 1:
                warn("packages.items", "Multiple packages are marked as featured; UI looks best with one.")

    # Promotions
    promotions = content.get("promotions")
    if not isinstance(promotions, dict):
        err("promotions", "promotions section is required.")
    else:
        items = promotions.get("items", [])
        if not isinstance(items, list):
            err("promotions.items", "promotions.items must be a list.")
        else:
            check_unique_ids(items, "promotions.items")
            for idx, promo in enumerate(items):
                if isinstance(promo, dict):
                    require_str(promo, "title", f"promotions.items[{idx}].title", 2, 100)
                    require_str(promo, "discountBadge", f"promotions.items[{idx}].discountBadge", 1, 40)
                    require_str(promo, "description", f"promotions.items[{idx}].description", 5, 500)
                    if "active" in promo and not isinstance(promo["active"], bool):
                        err(f"promotions.items[{idx}].active", "active must be a boolean.")

    # Campaign Announcements
    announcements = content.get("campaignAnnouncements")
    if announcements is not None:
        if not isinstance(announcements, list):
            err("campaignAnnouncements", "campaignAnnouncements must be a list.")
        else:
            check_unique_ids(announcements, "campaignAnnouncements")
            for idx, ann in enumerate(announcements):
                if isinstance(ann, dict):
                    require_str(ann, "message", f"campaignAnnouncements[{idx}].message", 3, 280)
                    if "active" in ann and not isinstance(ann["active"], bool):
                        err(f"campaignAnnouncements[{idx}].active", "active must be a boolean.")
                    if ann.get("linkTarget"):
                        check_href(ann.get("linkTarget"), f"campaignAnnouncements[{idx}].linkTarget")

    # Portfolio
    portfolio = content.get("portfolio")
    if not isinstance(portfolio, dict):
        err("portfolio", "portfolio section is required.")
    else:
        items = portfolio.get("items", [])
        if not isinstance(items, list) or len(items) == 0:
            err("portfolio.items", "At least one portfolio item is required.")
        else:
            check_unique_ids(items, "portfolio.items")
            for idx, item in enumerate(items):
                if isinstance(item, dict):
                    require_str(item, "title", f"portfolio.items[{idx}].title", 2, 120)
                    require_str(item, "client", f"portfolio.items[{idx}].client", 2, 100)
                    require_str(item, "category", f"portfolio.items[{idx}].category", 2, 60)
                    require_str(item, "summary", f"portfolio.items[{idx}].summary", 10, 500)
                    if "isDemo" in item and not isinstance(item["isDemo"], bool):
                        err(f"portfolio.items[{idx}].isDemo", "isDemo must be a boolean.")

    # Contact
    contact = content.get("contact")
    if not isinstance(contact, dict):
        err("contact", "contact section is required.")
    else:
        email = require_str(contact, "email", "contact.email", 5, 120)
        if email and not EMAIL_RE.match(email):
            err("contact.email", "contact.email must be a valid email address.")
        phone = require_str(contact, "phone", "contact.phone", 6, 40)
        if phone and sum(c.isdigit() for c in phone) < 7:
            err("contact.phone", "contact.phone must contain at least 7 digits.")
        require_str(contact, "address", "contact.address", 5, 300)

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
    }


class ContentStore:
    """Thread-safe JSON-backed store with atomic writes, drafts, history, and rollback."""

    def __init__(self, seed_path: Path, store_path: Path) -> None:
        self.seed_path = seed_path
        self.store_path = store_path
        self.lock = threading.RLock()
        self._init_store()

    def _init_store(self) -> None:
        with self.lock:
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            if self.store_path.exists():
                self.data = json.loads(self.store_path.read_text(encoding="utf-8"))
                return
            seed = json.loads(self.seed_path.read_text(encoding="utf-8"))
            now = utc_now_iso()
            self.data = {
                "sites": {
                    DEFAULT_SITE_ID: {
                        "siteId": DEFAULT_SITE_ID,
                        "version": 1,
                        "updatedAt": now,
                        "publishedAt": now,
                        "published": copy.deepcopy(seed),
                        "draft": None,
                        "draftUpdatedAt": None,
                        "history": [
                            {
                                "id": f"rev-{uuid.uuid4().hex[:8]}",
                                "version": 1,
                                "timestamp": now,
                                "actor": "system",
                                "action": "seed",
                                "note": "Initial GrowthX structured content published.",
                                "changedPaths": ["root"],
                                "snapshot": copy.deepcopy(seed),
                            }
                        ],
                        "inquiries": [],
                    }
                }
            }
            self._persist()

    def _persist(self) -> None:
        tmp_path = self.store_path.with_suffix(".json.tmp")
        tmp_path.write_text(json.dumps(self.data, indent=2, ensure_ascii=False), encoding="utf-8")
        tmp_path.replace(self.store_path)

    def _get_site(self, site_id: str) -> dict[str, Any] | None:
        return self.data["sites"].get(site_id)

    def get_public(self, site_id: str, preview: bool = False) -> dict[str, Any] | None:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return None
            is_preview = preview and site["draft"] is not None
            content = site["draft"] if is_preview else site["published"]
            return {
                "siteId": site["siteId"],
                "version": site["version"],
                "mode": "preview" if is_preview else "published",
                "hasUnpublishedDraft": site["draft"] is not None,
                "updatedAt": site["draftUpdatedAt"] if is_preview else site["updatedAt"],
                "publishedAt": site["publishedAt"],
                "content": copy.deepcopy(content),
            }

    def get_meta(self, site_id: str) -> dict[str, Any] | None:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return None
            return {
                "siteId": site["siteId"],
                "version": site["version"],
                "updatedAt": site["updatedAt"],
                "publishedAt": site["publishedAt"],
                "hasUnpublishedDraft": site["draft"] is not None,
                "draftUpdatedAt": site["draftUpdatedAt"],
            }

    def get_manage(self, site_id: str) -> dict[str, Any] | None:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return None
            return {
                "siteId": site["siteId"],
                "version": site["version"],
                "updatedAt": site["updatedAt"],
                "publishedAt": site["publishedAt"],
                "hasUnpublishedDraft": site["draft"] is not None,
                "draftUpdatedAt": site["draftUpdatedAt"],
                "historyCount": len(site["history"]),
                "inquiryCount": len(site["inquiries"]),
                "published": copy.deepcopy(site["published"]),
                "draft": copy.deepcopy(site["draft"]),
            }

    def apply_patch(
        self,
        site_id: str,
        patch: dict[str, Any],
        mode: str = "publish",
        actor: str = "syncora",
        note: str = "",
        merge_arrays_by_id: bool = True,
    ) -> tuple[int, dict[str, Any]]:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return HTTPStatus.NOT_FOUND, {"error": f"Unknown siteId '{site_id}'."}

            if not isinstance(patch, dict) or not patch:
                return HTTPStatus.BAD_REQUEST, {"error": "updates/patch must be a non-empty JSON object."}

            # When patching a draft, layer on top of existing draft if present; otherwise on published.
            base = site["draft"] if (mode == "draft" and site["draft"] is not None) else site["published"]
            candidate = deep_merge(base, patch, merge_arrays_by_id=merge_arrays_by_id)
            validation = validate_content(candidate)
            if not validation["valid"]:
                return HTTPStatus.UNPROCESSABLE_ENTITY, {
                    "error": "Validation failed before publishing.",
                    "validation": validation,
                }

            now = utc_now_iso()
            changed_paths = compute_changed_paths(site["published"] if mode == "publish" else base, candidate)

            if mode == "draft":
                site["draft"] = candidate
                site["draftUpdatedAt"] = now
                self._persist()
                return HTTPStatus.OK, {
                    "status": "draft_saved",
                    "siteId": site_id,
                    "version": site["version"],
                    "draftUpdatedAt": now,
                    "changedPaths": changed_paths,
                    "validation": validation,
                    "previewUrl": f"/?preview=true",
                    "draft": copy.deepcopy(candidate),
                }

            # Publish immediately
            new_version = site["version"] + 1
            entry = {
                "id": f"rev-{uuid.uuid4().hex[:8]}",
                "version": new_version,
                "timestamp": now,
                "actor": str(actor or "syncora")[:80],
                "action": "patch_publish",
                "note": str(note or f"Updated {len(changed_paths)} field(s) via Syncora API.")[:300],
                "changedPaths": changed_paths,
                "snapshot": copy.deepcopy(candidate),
            }
            site["published"] = candidate
            site["version"] = new_version
            site["updatedAt"] = now
            site["publishedAt"] = now
            site["draft"] = None
            site["draftUpdatedAt"] = None
            site["history"].insert(0, entry)
            site["history"] = site["history"][:MAX_HISTORY_ENTRIES]
            self._persist()

            return HTTPStatus.OK, {
                "status": "published",
                "siteId": site_id,
                "version": new_version,
                "publishedAt": now,
                "historyId": entry["id"],
                "changedPaths": changed_paths,
                "validation": validation,
                "content": copy.deepcopy(candidate),
            }

    def dry_run_validate(
        self,
        site_id: str,
        patch: dict[str, Any] | None = None,
        merge_arrays_by_id: bool = True,
    ) -> tuple[int, dict[str, Any]]:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return HTTPStatus.NOT_FOUND, {"error": f"Unknown siteId '{site_id}'."}
            base = site["draft"] if (patch is None and site["draft"] is not None) else site["published"]
            candidate = deep_merge(base, patch, merge_arrays_by_id=merge_arrays_by_id) if patch else base
            validation = validate_content(candidate)
            changed_paths = compute_changed_paths(site["published"], candidate)
            return HTTPStatus.OK, {
                "siteId": site_id,
                "valid": validation["valid"],
                "errors": validation["errors"],
                "warnings": validation["warnings"],
                "changedPaths": changed_paths,
            }

    def publish_draft(self, site_id: str, actor: str = "syncora", note: str = "") -> tuple[int, dict[str, Any]]:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return HTTPStatus.NOT_FOUND, {"error": f"Unknown siteId '{site_id}'."}
            if site["draft"] is None:
                return HTTPStatus.BAD_REQUEST, {"error": "No unpublished draft exists to publish."}
            candidate = site["draft"]
            validation = validate_content(candidate)
            if not validation["valid"]:
                return HTTPStatus.UNPROCESSABLE_ENTITY, {
                    "error": "Draft failed validation and cannot be published.",
                    "validation": validation,
                }
            now = utc_now_iso()
            changed_paths = compute_changed_paths(site["published"], candidate)
            new_version = site["version"] + 1
            entry = {
                "id": f"rev-{uuid.uuid4().hex[:8]}",
                "version": new_version,
                "timestamp": now,
                "actor": str(actor or "syncora")[:80],
                "action": "publish_draft",
                "note": str(note or "Published staged draft preview.")[:300],
                "changedPaths": changed_paths,
                "snapshot": copy.deepcopy(candidate),
            }
            site["published"] = copy.deepcopy(candidate)
            site["version"] = new_version
            site["updatedAt"] = now
            site["publishedAt"] = now
            site["draft"] = None
            site["draftUpdatedAt"] = None
            site["history"].insert(0, entry)
            site["history"] = site["history"][:MAX_HISTORY_ENTRIES]
            self._persist()
            return HTTPStatus.OK, {
                "status": "published",
                "siteId": site_id,
                "version": new_version,
                "publishedAt": now,
                "historyId": entry["id"],
                "changedPaths": changed_paths,
                "validation": validation,
                "content": copy.deepcopy(candidate),
            }

    def discard_draft(self, site_id: str) -> tuple[int, dict[str, Any]]:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return HTTPStatus.NOT_FOUND, {"error": f"Unknown siteId '{site_id}'."}
            existed = site["draft"] is not None
            site["draft"] = None
            site["draftUpdatedAt"] = None
            self._persist()
            return HTTPStatus.OK, {"status": "draft_discarded", "siteId": site_id, "hadDraft": existed}

    def get_history(self, site_id: str, include_snapshots: bool = False) -> dict[str, Any] | None:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return None
            items = []
            for entry in site["history"]:
                item = {k: copy.deepcopy(v) for k, v in entry.items() if k != "snapshot"}
                if include_snapshots:
                    item["snapshot"] = copy.deepcopy(entry["snapshot"])
                # Include helpful package summary for quick visual inspection in history
                pkg_items = entry.get("snapshot", {}).get("packages", {}).get("items", [])
                item["packagesSummary"] = [
                    {"id": p.get("id"), "name": p.get("name"), "price": p.get("price")} for p in pkg_items
                ]
                items.append(item)
            return {
                "siteId": site_id,
                "currentVersion": site["version"],
                "count": len(items),
                "history": items,
            }

    def get_history_entry(self, site_id: str, history_id: str) -> dict[str, Any] | None:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return None
            for entry in site["history"]:
                if entry["id"] == history_id:
                    return copy.deepcopy(entry)
            return None

    def rollback(
        self,
        site_id: str,
        history_id: str | None = None,
        version: int | None = None,
        actor: str = "syncora",
        note: str = "",
    ) -> tuple[int, dict[str, Any]]:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return HTTPStatus.NOT_FOUND, {"error": f"Unknown siteId '{site_id}'."}
            target = None
            for entry in site["history"]:
                if history_id and entry["id"] == history_id:
                    target = entry
                    break
                if version is not None and entry["version"] == version:
                    target = entry
                    break
            if target is None:
                return HTTPStatus.NOT_FOUND, {"error": "Matching history revision not found."}

            restored = copy.deepcopy(target["snapshot"])
            validation = validate_content(restored)
            if not validation["valid"]:
                return HTTPStatus.UNPROCESSABLE_ENTITY, {
                    "error": "Target snapshot failed current validation schema.",
                    "validation": validation,
                }
            now = utc_now_iso()
            changed_paths = compute_changed_paths(site["published"], restored)
            new_version = site["version"] + 1
            entry = {
                "id": f"rev-{uuid.uuid4().hex[:8]}",
                "version": new_version,
                "timestamp": now,
                "actor": str(actor or "syncora")[:80],
                "action": "rollback",
                "note": str(note or f"Rolled back to v{target['version']} ({target['id']}).")[:300],
                "rolledBackFromVersion": site["version"],
                "rolledBackToVersion": target["version"],
                "rolledBackToHistoryId": target["id"],
                "changedPaths": changed_paths,
                "snapshot": copy.deepcopy(restored),
            }
            site["published"] = restored
            site["version"] = new_version
            site["updatedAt"] = now
            site["publishedAt"] = now
            site["draft"] = None
            site["draftUpdatedAt"] = None
            site["history"].insert(0, entry)
            site["history"] = site["history"][:MAX_HISTORY_ENTRIES]
            self._persist()

            return HTTPStatus.OK, {
                "status": "rolled_back",
                "siteId": site_id,
                "version": new_version,
                "restoredFromVersion": target["version"],
                "historyId": entry["id"],
                "changedPaths": changed_paths,
                "content": copy.deepcopy(restored),
            }

    def add_inquiry(self, site_id: str, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return HTTPStatus.NOT_FOUND, {"error": f"Unknown siteId '{site_id}'."}
            name = str(payload.get("name", "")).strip()
            email = str(payload.get("email", "")).strip()
            phone = str(payload.get("phone", "")).strip()
            package = str(payload.get("package", "")).strip()
            promo_code = str(payload.get("promoCode", "")).strip()
            message = str(payload.get("message", "")).strip()

            errors: list[dict[str, str]] = []
            if len(name) < 2:
                errors.append({"path": "name", "message": "Please enter your full name."})
            if not EMAIL_RE.match(email):
                errors.append({"path": "email", "message": "Please enter a valid email address."})
            if phone and sum(c.isdigit() for c in phone) < 7:
                errors.append({"path": "phone", "message": "Please enter a valid phone number."})
            if len(message) < 5:
                errors.append({"path": "message", "message": "Please share a short note about your goals."})
            if errors:
                return HTTPStatus.UNPROCESSABLE_ENTITY, {"error": "Please fix the form errors.", "errors": errors}

            inquiry = {
                "id": f"inq-{uuid.uuid4().hex[:8]}",
                "siteId": site_id,
                "timestamp": utc_now_iso(),
                "name": name[:100],
                "email": email[:120],
                "phone": phone[:40],
                "package": package[:80],
                "promoCode": promo_code[:40],
                "message": message[:1500],
            }
            site["inquiries"].insert(0, inquiry)
            site["inquiries"] = site["inquiries"][:200]
            self._persist()
            return HTTPStatus.CREATED, {
                "status": "received",
                "inquiryId": inquiry["id"],
                "message": "Thanks for reaching out to GrowthX! Our strategy team will respond within 1 business day.",
                "inquiry": inquiry,
            }

    def list_inquiries(self, site_id: str) -> dict[str, Any] | None:
        with self.lock:
            site = self._get_site(site_id)
            if not site:
                return None
            return {
                "siteId": site_id,
                "count": len(site["inquiries"]),
                "inquiries": copy.deepcopy(site["inquiries"]),
            }


STORE = ContentStore(SEED_FILE, STORE_FILE)


class GrowthXHandler(BaseHTTPRequestHandler):
    server_version = "GrowthXSyncoraServer/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        # Clean concise request logs
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {self.address_string()} {format % args}")

    def _set_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-API-Key, Authorization")

    def _send_json(self, status: int, data: dict[str, Any]) -> None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._set_cors_headers()
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, file_path: Path) -> None:
        try:
            resolved = file_path.resolve()
            if not str(resolved).startswith(str(PUBLIC_DIR.resolve())) or not resolved.is_file():
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "File not found."})
                return
            content_type, _ = mimetypes.guess_type(str(resolved))
            if not content_type:
                content_type = "application/octet-stream"
            data = resolved.read_bytes()
            self.send_response(HTTPStatus.OK)
            if content_type.startswith("text/") or content_type == "application/javascript":
                self.send_header("Content-Type", f"{content_type}; charset=utf-8")
            else:
                self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-cache")
            self._set_cors_headers()
            self.end_headers()
            self.wfile.write(data)
        except OSError:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": "Failed to read static file."})

    def _read_json_body(self) -> tuple[dict[str, Any] | None, str | None]:
        length_header = self.headers.get("Content-Length", "0")
        try:
            length = int(length_header)
        except ValueError:
            return None, "Invalid Content-Length header."
        if length > MAX_BODY_BYTES:
            return None, "Request payload exceeds 2 MB limit."
        if length == 0:
            return {}, None
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None, "Invalid JSON request body."
        if not isinstance(parsed, dict):
            return None, "JSON body must be an object."
        return parsed, None

    def _extract_api_key(self) -> str:
        header_key = self.headers.get("X-API-Key", "").strip()
        if header_key:
            return header_key
        auth = self.headers.get("Authorization", "").strip()
        if auth.lower().startswith("bearer "):
            return auth[7:].strip()
        return ""

    def _require_auth(self) -> bool:
        provided = self._extract_api_key()
        expected = get_api_key()
        if not provided or not hmac.compare_digest(provided, expected):
            self._send_json(
                HTTPStatus.UNAUTHORIZED,
                {
                    "error": "Unauthorized. Provide a valid Syncora API key via X-API-Key or Authorization: Bearer <key>."
                },
            )
            return False
        return True

    def do_OPTIONS(self) -> None:
        self.send_response(HTTPStatus.NO_CONTENT)
        self._set_cors_headers()
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path).rstrip("/") or "/"
        qs = parse_qs(parsed.query)

        # Health endpoint
        if path == "/api/health":
            meta = STORE.get_meta(DEFAULT_SITE_ID)
            self._send_json(
                HTTPStatus.OK,
                {
                    "status": "ok",
                    "service": "growthx-syncora-api",
                    "siteId": DEFAULT_SITE_ID,
                    "version": meta["version"] if meta else None,
                    "timestamp": utc_now_iso(),
                },
            )
            return

        # Public content alias
        if path == "/api/content":
            preview = qs.get("preview", ["false"])[0].lower() == "true"
            if preview and not self._require_auth():
                return
            result = STORE.get_public(DEFAULT_SITE_ID, preview=preview)
            self._send_json(HTTPStatus.OK, result)
            return

        # /api/sites/{siteId}...
        site_match = re.match(r"^/api/sites/([^/]+)(/.*)?$", path)
        if site_match:
            site_id = site_match.group(1)
            subpath = site_match.group(2) or ""

            if subpath == "":
                preview = qs.get("preview", ["false"])[0].lower() == "true"
                if preview and not self._require_auth():
                    return
                result = STORE.get_public(site_id, preview=preview)
                if not result:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Site '{site_id}' not found."})
                    return
                self._send_json(HTTPStatus.OK, result)
                return

            if subpath == "/meta":
                meta = STORE.get_meta(site_id)
                if not meta:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Site '{site_id}' not found."})
                    return
                self._send_json(HTTPStatus.OK, meta)
                return

            if subpath == "/manage":
                if not self._require_auth():
                    return
                result = STORE.get_manage(site_id)
                if not result:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Site '{site_id}' not found."})
                    return
                self._send_json(HTTPStatus.OK, result)
                return

            if subpath == "/history":
                if not self._require_auth():
                    return
                include_snapshots = qs.get("includeSnapshots", ["false"])[0].lower() == "true"
                result = STORE.get_history(site_id, include_snapshots=include_snapshots)
                if not result:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Site '{site_id}' not found."})
                    return
                self._send_json(HTTPStatus.OK, result)
                return

            hist_entry_match = re.match(r"^/history/([^/]+)$", subpath)
            if hist_entry_match:
                if not self._require_auth():
                    return
                entry = STORE.get_history_entry(site_id, hist_entry_match.group(1))
                if not entry:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "History entry not found."})
                    return
                self._send_json(HTTPStatus.OK, entry)
                return

            if subpath == "/inquiries":
                if not self._require_auth():
                    return
                result = STORE.list_inquiries(site_id)
                if not result:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Site '{site_id}' not found."})
                    return
                self._send_json(HTTPStatus.OK, result)
                return

            self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Unknown API endpoint: {path}"})
            return

        # Static routes
        if path == "/":
            self._send_file(PUBLIC_DIR / "index.html")
            return
        if path == "/syncora":
            self._send_file(PUBLIC_DIR / "syncora.html")
            return
        self._send_file(PUBLIC_DIR / path.lstrip("/"))

    def do_PATCH(self) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path).rstrip("/")

        site_match = re.match(r"^/api/sites/([^/]+)$", path)
        if not site_match:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Unknown PATCH endpoint: {path}"})
            return

        if not self._require_auth():
            return

        site_id = site_match.group(1)
        body, err = self._read_json_body()
        if err or body is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": err or "Invalid request body."})
            return

        # Accept either envelope { updates: {...}, mode, actor, note } OR raw partial content object
        if "updates" in body and isinstance(body["updates"], dict):
            patch = body["updates"]
            mode = str(body.get("mode", "publish")).lower()
            actor = str(body.get("actor", "syncora"))
            note = str(body.get("note", body.get("changeNote", "")))
            merge_arrays_by_id = bool(body.get("mergeArraysById", True))
        else:
            meta_keys = {"mode", "actor", "note", "changeNote", "mergeArraysById"}
            patch = {k: v for k, v in body.items() if k not in meta_keys}
            mode = str(body.get("mode", "publish")).lower()
            actor = str(body.get("actor", "syncora"))
            note = str(body.get("note", body.get("changeNote", "")))
            merge_arrays_by_id = bool(body.get("mergeArraysById", True))

        if mode not in ("publish", "draft"):
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "mode must be 'publish' or 'draft'."})
            return

        status, response = STORE.apply_patch(
            site_id=site_id,
            patch=patch,
            mode=mode,
            actor=actor,
            note=note,
            merge_arrays_by_id=merge_arrays_by_id,
        )
        self._send_json(status, response)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path).rstrip("/")

        # Public inquiry submission alias
        if path == "/api/inquiries":
            body, err = self._read_json_body()
            if err or body is None:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": err or "Invalid request body."})
                return
            status, response = STORE.add_inquiry(DEFAULT_SITE_ID, body)
            self._send_json(status, response)
            return

        site_match = re.match(r"^/api/sites/([^/]+)(/.*)$", path)
        if not site_match:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Unknown POST endpoint: {path}"})
            return

        site_id = site_match.group(1)
        subpath = site_match.group(2)

        if subpath == "/inquiries":
            body, err = self._read_json_body()
            if err or body is None:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": err or "Invalid request body."})
                return
            status, response = STORE.add_inquiry(site_id, body)
            self._send_json(status, response)
            return

        if not self._require_auth():
            return

        body, err = self._read_json_body()
        if err or body is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": err or "Invalid request body."})
            return

        if subpath == "/validate":
            patch = body.get("updates") if isinstance(body.get("updates"), dict) else (body or None)
            if patch and "mergeArraysById" in body:
                merge_arrays = bool(body["mergeArraysById"])
            else:
                merge_arrays = True
            if patch and "updates" not in body:
                patch = {k: v for k, v in patch.items() if k not in {"mergeArraysById"}}
                if not patch:
                    patch = None
            status, response = STORE.dry_run_validate(site_id, patch=patch, merge_arrays_by_id=merge_arrays)
            self._send_json(status, response)
            return

        if subpath == "/publish":
            actor = str(body.get("actor", "syncora"))
            note = str(body.get("note", body.get("changeNote", "")))
            status, response = STORE.publish_draft(site_id, actor=actor, note=note)
            self._send_json(status, response)
            return

        if subpath == "/rollback":
            history_id = body.get("historyId")
            version_raw = body.get("version")
            version = int(version_raw) if isinstance(version_raw, (int, str)) and str(version_raw).isdigit() else None
            actor = str(body.get("actor", "syncora"))
            note = str(body.get("note", ""))
            status, response = STORE.rollback(site_id, history_id=history_id, version=version, actor=actor, note=note)
            self._send_json(status, response)
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Unknown POST endpoint: {path}"})

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path).rstrip("/")
        site_match = re.match(r"^/api/sites/([^/]+)/draft$", path)
        if not site_match:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Unknown DELETE endpoint: {path}"})
            return
        if not self._require_auth():
            return
        status, response = STORE.discard_draft(site_match.group(1))
        self._send_json(status, response)


def run_server() -> None:
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer((host, port), GrowthXHandler)
    print("============================================================")
    print(" GrowthX Digital Marketing Agency + Syncora API Server")
    print("============================================================")
    print(f" Website   : http://{host}:{port}/")
    print(f" Syncora   : http://{host}:{port}/syncora")
    print(f" API Base  : http://{host}:{port}/api/sites/{DEFAULT_SITE_ID}")
    print(f" API Key   : {get_api_key()} (override via GROWTHX_API_KEY)")
    print("============================================================")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        server.server_close()


if __name__ == "__main__":
    run_server()
