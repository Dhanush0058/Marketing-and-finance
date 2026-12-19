#!/usr/bin/env node
/**
 * End-to-end API smoke test for the Next.js GrowthX + Syncora server.
 * Run while `npm run dev` (or `npm run start`) is running:
 *   npm test
 */

import assert from "node:assert/strict";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const API_KEY = process.env.SYNCORA_API_KEY || "syncora-growthx-demo-key-2026";

async function req(method, path, body = undefined, key = undefined) {
  const headers = { "Content-Type": "application/json" };
  if (key) headers["X-API-Key"] = key;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function run() {
  console.log(`Testing GrowthX Next.js API at ${BASE} ...`);

  // 1. Health
  const health = await req("GET", "/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.data.siteId, "growthx");
  console.log("✓ GET /api/health");

  // 2. Public GET via unified FinEdge-style path (/content)
  const pub = await req("GET", "/api/sites/growthx/content");
  assert.equal(pub.status, 200);
  assert.ok(Array.isArray(pub.data.content.hero.stats));
  assert.ok(Array.isArray(pub.data.content.marketingPlans.items));
  const initialVersion = pub.data.version;
  console.log(`✓ GET /api/sites/growthx/content (v${initialVersion})`);

  // 3. Auth enforced
  const unauth = await req("POST", "/api/sites/growthx/plans", {
    title: "Blocked Plan",
    channel: "Social",
    status: "Active",
    objective: "Should fail without key",
    steps: ["Step 1"],
  });
  assert.equal(unauth.status, 401);
  console.log("✓ POST /plans without API key returns 401");

  // 4. Founder creates a new marketing plan from mobile app
  const created = await req(
    "POST",
    "/api/sites/growthx/plans",
    {
      id: "plan-smoke-test",
      title: "Founder App Test Campaign",
      channel: "Instagram Reels",
      status: "Active",
      timeline: "Next 14 Days",
      objective: "Verify mobile app plan reflects immediately on GrowthX website",
      steps: ["Record launch reel", "Publish & track leads"],
      actor: "mobile-app-test",
    },
    API_KEY
  );
  assert.equal(created.status, 201);
  const afterPlan = await req("GET", "/api/sites/growthx/content");
  assert.ok(
    afterPlan.data.content.marketingPlans.items.some((p) => p.id === "plan-smoke-test")
  );
  console.log(`✓ Founder marketing plan created & reflected live (v${created.data.version})`);

  // 5. Update a live statistic
  const statUpdated = await req(
    "PATCH",
    "/api/sites/growthx/content",
    {
      actor: "mobile-app-test",
      updates: {
        hero: {
          stats: [{ id: "stat-campaigns", value: "700+", label: "Campaigns Launched" }],
        },
      },
    },
    API_KEY
  );
  assert.equal(statUpdated.status, 200);
  const afterStat = await req("GET", "/api/sites/growthx/content");
  const statObj = afterStat.data.content.hero.stats.find((s) => s.id === "stat-campaigns");
  assert.equal(statObj.value, "700+");
  console.log(`✓ Live statistic updated to 700+ (v${statUpdated.data.version})`);

  // 6. Rollback back to initialVersion
  const rb = await req(
    "POST",
    "/api/sites/growthx/rollback",
    { version: initialVersion, actor: "mobile-app-test", note: "Restore after smoke test" },
    API_KEY
  );
  assert.equal(rb.status, 200);
  console.log(`✓ Rolled back cleanly to initial state (v${rb.data.version})`);

  console.log("\nAll GrowthX Statistics & Marketing Plans API smoke tests passed!");
}

run().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
