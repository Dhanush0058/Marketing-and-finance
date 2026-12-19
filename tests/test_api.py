#!/usr/bin/env python3
"""End-to-end API tests for GrowthX + Syncora integration server."""

import json
import os
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import server  # noqa: E402


class GrowthXSyncoraAPITests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.api_key = "test-syncora-secret-key"
        os.environ["GROWTHX_API_KEY"] = cls.api_key
        cls.tmpdir = tempfile.TemporaryDirectory()
        cls.store_path = Path(cls.tmpdir.name) / "store.json"
        server.STORE = server.ContentStore(server.SEED_FILE, cls.store_path)

        cls.httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.GrowthXHandler)
        cls.port = cls.httpd.server_address[1]
        cls.base = f"http://127.0.0.1:{cls.port}"
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tmpdir.cleanup()

    def _req(self, method: str, path: str, body: dict | None = None, api_key: str | None = None) -> tuple[int, dict]:
        headers = {"Content-Type": "application/json"}
        if api_key is not None:
            headers["X-API-Key"] = api_key
        data = json.dumps(body).encode("utf-8") if body is not None else None
        req = Request(f"{self.base}{path}", data=data, headers=headers, method=method)
        try:
            with urlopen(req) as resp:
                return resp.status, json.loads(resp.read().decode("utf-8"))
        except HTTPError as err:
            return err.code, json.loads(err.read().decode("utf-8"))

    def _req_text(self, path: str) -> tuple[int, str]:
        with urlopen(f"{self.base}{path}") as resp:
            return resp.status, resp.read().decode("utf-8")

    def test_01_health_and_static_pages(self) -> None:
        status, data = self._req("GET", "/api/health")
        self.assertEqual(status, 200)
        self.assertEqual(data["siteId"], "growthx")

        status_html, html = self._req_text("/")
        self.assertEqual(status_html, 200)
        self.assertIn("app.js", html)
        # Verify key marketing copy is NOT hardcoded into index.html
        self.assertNotIn("9,999", html)
        self.assertNotIn("Grow Your Brand. Reach Your Audience.", html)

        status_sync, sync_html = self._req_text("/syncora")
        self.assertEqual(status_sync, 200)
        self.assertIn("Syncora", sync_html)

    def test_02_public_get_initial_content(self) -> None:
        status, data = self._req("GET", "/api/sites/growthx")
        self.assertEqual(status, 200)
        self.assertEqual(data["siteId"], "growthx")
        self.assertEqual(data["version"], 1)
        self.assertEqual(data["mode"], "published")
        content = data["content"]
        self.assertEqual(content["hero"]["heading"], "Grow Your Brand. Reach Your Audience.")
        self.assertEqual(len(content["services"]["items"]), 6)
        pkgs = {p["id"]: p["price"] for p in content["packages"]["items"]}
        self.assertEqual(pkgs, {"basic": 4999, "growth": 9999, "premium": 19999})
        self.assertTrue(all(item["isDemo"] for item in content["portfolio"]["items"]))

    def test_03_auth_enforced(self) -> None:
        status_no_key, _ = self._req("PATCH", "/api/sites/growthx", {"updates": {"agency": {"name": "Nope"}}})
        self.assertEqual(status_no_key, 401)

        status_bad_key, _ = self._req(
            "GET", "/api/sites/growthx/history", api_key="wrong-key"
        )
        self.assertEqual(status_bad_key, 401)

        status_preview_unauth, _ = self._req("GET", "/api/sites/growthx?preview=true")
        self.assertEqual(status_preview_unauth, 401)

    def test_04_validation_rejects_invalid_updates(self) -> None:
        # Negative package price
        status, data = self._req(
            "PATCH",
            "/api/sites/growthx",
            {"updates": {"packages": {"items": [{"id": "growth", "price": -100}]}}},
            api_key=self.api_key,
        )
        self.assertEqual(status, 422)
        self.assertFalse(data["validation"]["valid"])

        # Bad email + unsafe CTA URL
        status, val = self._req(
            "POST",
            "/api/sites/growthx/validate",
            {
                "updates": {
                    "contact": {"email": "not-an-email"},
                    "hero": {"primaryCta": {"href": "javascript:alert(1)"}},
                }
            },
            api_key=self.api_key,
        )
        self.assertEqual(status, 200)
        self.assertFalse(val["valid"])
        paths = {e["path"] for e in val["errors"]}
        self.assertIn("contact.email", paths)
        self.assertIn("hero.primaryCta.href", paths)

    def test_05_draft_preview_and_publish_isolation(self) -> None:
        # Save draft changing hero heading
        status, draft_resp = self._req(
            "PATCH",
            "/api/sites/growthx",
            {
                "mode": "draft",
                "actor": "syncora",
                "updates": {"hero": {"heading": "Draft Heading For Review"}},
            },
            api_key=self.api_key,
        )
        self.assertEqual(status, 200)
        self.assertEqual(draft_resp["status"], "draft_saved")

        # Public still sees original heading
        _, pub = self._req("GET", "/api/sites/growthx")
        self.assertEqual(pub["content"]["hero"]["heading"], "Grow Your Brand. Reach Your Audience.")

        # Authenticated preview sees draft
        status_prev, prev = self._req("GET", "/api/sites/growthx?preview=true", api_key=self.api_key)
        self.assertEqual(status_prev, 200)
        self.assertEqual(prev["mode"], "preview")
        self.assertEqual(prev["content"]["hero"]["heading"], "Draft Heading For Review")

        # Discard draft cleanly
        status_del, _ = self._req("DELETE", "/api/sites/growthx/draft", api_key=self.api_key)
        self.assertEqual(status_del, 200)

    def test_06_demo_growth_package_price_update_and_rollback(self) -> None:
        # Syncora updates Growth package ₹9,999 -> ₹12,999
        status, patch_resp = self._req(
            "PATCH",
            "/api/sites/growthx",
            {
                "actor": "syncora",
                "note": "Demo update: Growth package ₹9,999 -> ₹12,999",
                "updates": {"packages": {"items": [{"id": "growth", "price": 12999}]}},
            },
            api_key=self.api_key,
        )
        self.assertEqual(status, 200)
        self.assertEqual(patch_resp["version"], 2)
        self.assertIn("packages.items[growth].price", patch_resp["changedPaths"])

        # Public GET immediately reflects ₹12,999
        _, pub = self._req("GET", "/api/sites/growthx")
        pkgs = {p["id"]: p["price"] for p in pub["content"]["packages"]["items"]}
        self.assertEqual(pkgs["growth"], 12999)
        self.assertEqual(pkgs["basic"], 4999)
        self.assertEqual(pkgs["premium"], 19999)

        # History records v2 and v1 with timestamps
        status_h, hist = self._req("GET", "/api/sites/growthx/history", api_key=self.api_key)
        self.assertEqual(status_h, 200)
        self.assertEqual(hist["count"], 2)
        self.assertEqual(hist["history"][0]["version"], 2)
        self.assertTrue(hist["history"][0]["timestamp"].endswith("Z"))

        # Rollback back to v1 restores ₹9,999 and creates auditable v3 entry
        status_rb, rb = self._req(
            "POST",
            "/api/sites/growthx/rollback",
            {"version": 1, "actor": "syncora"},
            api_key=self.api_key,
        )
        self.assertEqual(status_rb, 200)
        self.assertEqual(rb["version"], 3)

        _, after_rb = self._req("GET", "/api/sites/growthx")
        pkgs_after = {p["id"]: p["price"] for p in after_rb["content"]["packages"]["items"]}
        self.assertEqual(pkgs_after["growth"], 9999)

    def test_07_contact_inquiry_flow(self) -> None:
        bad_status, _ = self._req("POST", "/api/sites/growthx/inquiries", {"name": "A", "email": "bad"})
        self.assertEqual(bad_status, 422)

        ok_status, ok_data = self._req(
            "POST",
            "/api/sites/growthx/inquiries",
            {
                "name": "Priya Sharma",
                "email": "priya@example.in",
                "phone": "+91 98765 11111",
                "package": "Growth (₹9,999/month)",
                "promoCode": "GROWTH20",
                "message": "Looking to scale paid media and Instagram Reels.",
            },
        )
        self.assertEqual(ok_status, 201)
        self.assertEqual(ok_data["status"], "received")

        list_status, listed = self._req("GET", "/api/sites/growthx/inquiries", api_key=self.api_key)
        self.assertEqual(list_status, 200)
        self.assertEqual(listed["count"], 1)
        self.assertEqual(listed["inquiries"][0]["email"], "priya@example.in")


if __name__ == "__main__":
    unittest.main(verbosity=2)
