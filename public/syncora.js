(() => {
  const SITE_ID = "growthx";
  const DEFAULT_KEY = "syncora-growthx-demo-key-2026";
  let apiKey = sessionStorage.getItem("syncora_api_key") || DEFAULT_KEY;
  let managed = null;

  const esc = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 3400);
  }

  function showConsole(elId, obj, isErr = false) {
    const el = document.getElementById(elId);
    el.hidden = false;
    el.className = isErr ? "console-out error" : "console-out";
    el.textContent = JSON.stringify(obj, null, 2);
  }

  async function api(path, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      "X-API-Key": apiKey,
      ...(options.headers || {}),
    };
    const res = await fetch(path, { ...options, headers, cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  function formatDate(iso) {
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

  function populateEditor(content) {
    document.getElementById("f-agency-name").value = content.agency?.name || "";
    document.getElementById("f-agency-tagline").value = content.agency?.tagline || "";
    document.getElementById("f-agency-desc").value = content.agency?.description || "";
    document.getElementById("f-hero-badge").value = content.hero?.badge || "";
    document.getElementById("f-hero-heading").value = content.hero?.heading || "";
    document.getElementById("f-hero-desc").value = content.hero?.description || "";
    document.getElementById("f-hero-cta").value = content.hero?.primaryCta?.label || "";

    document.getElementById("f-contact-email").value = content.contact?.email || "";
    document.getElementById("f-contact-phone").value = content.contact?.phone || "";
    document.getElementById("f-contact-address").value = content.contact?.address || "";
    document.getElementById("f-contact-hours").value = content.contact?.officeHours || "";

    const ann = (content.campaignAnnouncements || [])[0] || { active: false, badge: "", message: "" };
    document.getElementById("f-ann-active").checked = ann.active !== false;
    document.getElementById("f-ann-badge").value = ann.badge || "";
    document.getElementById("f-ann-msg").value = ann.message || "";

    document.getElementById("packages-editor").innerHTML = (content.packages?.items || [])
      .map(
        (p) => `
        <div class="sub-card" data-pkg-card="${esc(p.id)}">
          <h4>${esc(p.name)} <code>${esc(p.id)}</code></h4>
          <label>Name <input type="text" data-pkg-field="name" value="${esc(p.name)}" /></label>
          <label>Price (${esc(content.packages?.currencySymbol || "₹")}) <input type="number" min="1" step="1" data-pkg-field="price" value="${esc(p.price)}" /></label>
          <label>Badge <input type="text" data-pkg-field="badge" value="${esc(p.badge || "")}" /></label>
        </div>
      `
      )
      .join("");

    document.getElementById("promos-editor").innerHTML = (content.promotions?.items || [])
      .map(
        (promo) => `
        <div class="sub-card" data-promo-card="${esc(promo.id)}">
          <h4>${esc(promo.title)}</h4>
          <label class="checkbox-row">
            <input type="checkbox" data-promo-field="active" ${promo.active !== false ? "checked" : ""} />
            <span>Active</span>
          </label>
          <label>Discount Badge <input type="text" data-promo-field="discountBadge" value="${esc(promo.discountBadge)}" /></label>
          <label>Promo Code <input type="text" data-promo-field="code" value="${esc(promo.code || "")}" /></label>
          <label>Valid Until <input type="text" data-promo-field="validUntil" value="${esc(promo.validUntil || "")}" /></label>
        </div>
      `
      )
      .join("");
  }

  function collectStructuredPatch() {
    const pkgUpdates = Array.from(document.querySelectorAll("[data-pkg-card]")).map((card) => ({
      id: card.getAttribute("data-pkg-card"),
      name: card.querySelector('[data-pkg-field="name"]').value.trim(),
      price: Number(card.querySelector('[data-pkg-field="price"]').value),
      badge: card.querySelector('[data-pkg-field="badge"]').value.trim(),
    }));

    const promoUpdates = Array.from(document.querySelectorAll("[data-promo-card]")).map((card) => ({
      id: card.getAttribute("data-promo-card"),
      active: card.querySelector('[data-promo-field="active"]').checked,
      discountBadge: card.querySelector('[data-promo-field="discountBadge"]').value.trim(),
      code: card.querySelector('[data-promo-field="code"]').value.trim(),
      validUntil: card.querySelector('[data-promo-field="validUntil"]').value.trim(),
    }));

    const currentAnnId = (managed?.published?.campaignAnnouncements?.[0]?.id) || "ann-q4-growth";

    return {
      agency: {
        name: document.getElementById("f-agency-name").value.trim(),
        tagline: document.getElementById("f-agency-tagline").value.trim(),
        description: document.getElementById("f-agency-desc").value.trim(),
      },
      hero: {
        badge: document.getElementById("f-hero-badge").value.trim(),
        heading: document.getElementById("f-hero-heading").value.trim(),
        description: document.getElementById("f-hero-desc").value.trim(),
        primaryCta: {
          label: document.getElementById("f-hero-cta").value.trim(),
        },
      },
      contact: {
        email: document.getElementById("f-contact-email").value.trim(),
        phone: document.getElementById("f-contact-phone").value.trim(),
        address: document.getElementById("f-contact-address").value.trim(),
        officeHours: document.getElementById("f-contact-hours").value.trim(),
      },
      campaignAnnouncements: [
        {
          id: currentAnnId,
          active: document.getElementById("f-ann-active").checked,
          badge: document.getElementById("f-ann-badge").value.trim(),
          message: document.getElementById("f-ann-msg").value.trim(),
        },
      ],
      packages: { items: pkgUpdates },
      promotions: { items: promoUpdates },
    };
  }

  function renderApiDocs() {
    const origin = window.location.origin;
    const docs = [
      {
        title: "GET Published Website Content",
        code: `curl ${origin}/api/sites/growthx`,
      },
      {
        title: "PATCH Growth Package Price (₹9,999 → ₹12,999)",
        code: `curl -X PATCH ${origin}/api/sites/growthx \\\n  -H "Content-Type: application/json" \\\n  -H "X-API-Key: ${apiKey}" \\\n  -d '{"actor":"syncora","note":"Update Growth package price","updates":{"packages":{"items":[{"id":"growth","price":12999}]}}}'`,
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
    document.getElementById("api-docs").innerHTML = docs
      .map(
        (d) => `
        <div class="api-doc-card">
          <strong>${esc(d.title)}</strong>
          <pre>${esc(d.code)}</pre>
        </div>
      `
      )
      .join("");
  }

  async function loadHistory() {
    const res = await api(`/api/sites/${SITE_ID}/history`);
    if (!res.ok) return;
    const list = document.getElementById("history-list");
    list.innerHTML = (res.data.history || [])
      .map((item) => {
        const isCurrent = item.version === res.data.currentVersion;
        const pkgLine = (item.packagesSummary || [])
          .map((p) => `${p.name}: ₹${Number(p.price).toLocaleString("en-IN")}`)
          .join(" • ");
        return `
          <div class="history-item">
            <div>
              <div class="hist-meta">
                <span class="ver-badge">v${esc(item.version)}${isCurrent ? " (LIVE)" : ""}</span>
                <span class="act-badge">${esc(item.action)}</span>
                <span class="muted">${esc(formatDate(item.timestamp))} by <strong>${esc(item.actor)}</strong></span>
              </div>
              <div>${esc(item.note)}</div>
              <div class="muted" style="margin-top:0.25rem;">${esc(pkgLine)}</div>
              <div class="hist-paths">
                ${(item.changedPaths || []).slice(0, 8).map((p) => `<code>${esc(p)}</code>`).join("")}
              </div>
            </div>
            <div>
              ${
                isCurrent
                  ? `<span class="ver-badge">Active</span>`
                  : `<button type="button" class="btn-purple-outline btn-sm" data-rollback-id="${esc(item.id)}" data-rollback-ver="${esc(item.version)}">Rollback to v${esc(item.version)}</button>`
              }
            </div>
          </div>
        `;
      })
      .join("");
  }

  async function loadInquiries() {
    const res = await api(`/api/sites/${SITE_ID}/inquiries`);
    if (!res.ok) return;
    const list = document.getElementById("inquiries-list");
    const items = res.data.inquiries || [];
    if (!items.length) {
      list.innerHTML = `<p class="muted">No inquiries received yet. Submit the contact form on the GrowthX website to see leads appear here.</p>`;
      return;
    }
    list.innerHTML = items
      .map(
        (inq) => `
        <div class="history-item">
          <div>
            <div class="hist-meta">
              <strong>${esc(inq.name)}</strong>
              <span class="ver-badge">${esc(inq.package || "Custom")}</span>
              ${inq.promoCode ? `<span class="act-badge">${esc(inq.promoCode)}</span>` : ""}
              <span class="muted">${esc(formatDate(inq.timestamp))}</span>
            </div>
            <div class="muted">${esc(inq.email)}${inq.phone ? ` • ${esc(inq.phone)}` : ""}</div>
            <p style="margin:0.45rem 0 0;">${esc(inq.message)}</p>
          </div>
        </div>
      `
      )
      .join("");
  }

  async function refreshAll() {
    const res = await api(`/api/sites/${SITE_ID}/manage`);
    const statusEl = document.getElementById("auth-status");
    const workspace = document.getElementById("workspace");

    if (!res.ok) {
      statusEl.textContent = res.status === 401 ? "Invalid API Key" : `Error (${res.status})`;
      statusEl.className = "auth-status";
      workspace.hidden = true;
      showToast(res.data.error || "Authentication failed.");
      return;
    }

    managed = res.data;
    sessionStorage.setItem("syncora_api_key", apiKey);
    statusEl.textContent = "Connected ✓";
    statusEl.className = "auth-status connected";
    workspace.hidden = false;

    document.getElementById("stat-version").textContent = `v${managed.version}`;
    document.getElementById("stat-draft").textContent = managed.hasUnpublishedDraft ? "Draft Pending" : "Clean";
    document.getElementById("stat-history").textContent = managed.historyCount;
    document.getElementById("stat-inquiries").textContent = managed.inquiryCount;
    document.getElementById("draft-alert").hidden = !managed.hasUnpublishedDraft;

    populateEditor(managed.draft || managed.published);
    renderApiDocs();
    await Promise.all([loadHistory(), loadInquiries()]);
  }

  async function sendPatch(updates, mode, note, outputElId) {
    const res = await api(`/api/sites/${SITE_ID}`, {
      method: "PATCH",
      body: JSON.stringify({ updates, mode, actor: "syncora-console", note }),
    });
    showConsole(outputElId, { httpStatus: res.status, ...res.data }, !res.ok);
    if (!res.ok) {
      showToast("Validation failed! Check details below.");
      return;
    }
    showToast(mode === "draft" ? "Draft saved! Open Preview to inspect." : `Published live (v${res.data.version})!`);
    await refreshAll();
  }

  async function runValidate(updates, outputElId) {
    const res = await api(`/api/sites/${SITE_ID}/validate`, {
      method: "POST",
      body: JSON.stringify({ updates }),
    });
    showConsole(outputElId, res.data, !res.data.valid);
    showToast(res.data.valid ? "Validation passed!" : `Validation found ${res.data.errors.length} error(s).`);
  }

  // Events
  document.getElementById("auth-form").addEventListener("submit", (e) => {
    e.preventDefault();
    apiKey = document.getElementById("api-key-input").value.trim();
    refreshAll();
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    });
  });

  document.getElementById("demo-12999-btn").addEventListener("click", () =>
    sendPatch(
      { packages: { items: [{ id: "growth", price: 12999 }] } },
      "publish",
      "Demo sync: updated Growth package from ₹9,999 to ₹12,999",
      "structured-output"
    )
  );

  document.getElementById("demo-9999-btn").addEventListener("click", () =>
    sendPatch(
      { packages: { items: [{ id: "growth", price: 9999 }] } },
      "publish",
      "Demo reset: restored Growth package to ₹9,999",
      "structured-output"
    )
  );

  document.getElementById("btn-validate").addEventListener("click", () =>
    runValidate(collectStructuredPatch(), "structured-output")
  );
  document.getElementById("btn-save-draft").addEventListener("click", () =>
    sendPatch(collectStructuredPatch(), "draft", document.getElementById("f-change-note").value.trim(), "structured-output")
  );
  document.getElementById("btn-publish").addEventListener("click", () =>
    sendPatch(collectStructuredPatch(), "publish", document.getElementById("f-change-note").value.trim(), "structured-output")
  );

  document.getElementById("publish-draft-btn").addEventListener("click", async () => {
    const res = await api(`/api/sites/${SITE_ID}/publish`, {
      method: "POST",
      body: JSON.stringify({ actor: "syncora-console", note: "Published staged draft from console" }),
    });
    showToast(res.ok ? `Draft published live (v${res.data.version})!` : res.data.error);
    await refreshAll();
  });

  document.getElementById("discard-draft-btn").addEventListener("click", async () => {
    const res = await api(`/api/sites/${SITE_ID}/draft`, { method: "DELETE" });
    showToast(res.ok ? "Draft discarded." : res.data.error);
    await refreshAll();
  });

  const parseJsonPatch = () => {
    try {
      return JSON.parse(document.getElementById("json-patch-input").value);
    } catch (e) {
      showConsole("json-output", { error: `Invalid JSON: ${e.message}` }, true);
      return null;
    }
  };

  document.getElementById("json-validate-btn").addEventListener("click", () => {
    const obj = parseJsonPatch();
    if (obj) runValidate(obj, "json-output");
  });
  document.getElementById("json-draft-btn").addEventListener("click", () => {
    const obj = parseJsonPatch();
    if (obj) sendPatch(obj, "draft", document.getElementById("json-change-note").value.trim(), "json-output");
  });
  document.getElementById("json-publish-btn").addEventListener("click", () => {
    const obj = parseJsonPatch();
    if (obj) sendPatch(obj, "publish", document.getElementById("json-change-note").value.trim(), "json-output");
  });

  document.getElementById("refresh-history-btn").addEventListener("click", loadHistory);
  document.getElementById("refresh-inquiries-btn").addEventListener("click", loadInquiries);

  document.getElementById("history-list").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-rollback-id]");
    if (!btn) return;
    const id = btn.getAttribute("data-rollback-id");
    const ver = btn.getAttribute("data-rollback-ver");
    const res = await api(`/api/sites/${SITE_ID}/rollback`, {
      method: "POST",
      body: JSON.stringify({ historyId: id, actor: "syncora-console", note: `Rolled back to v${ver}` }),
    });
    showToast(res.ok ? `Rolled back to v${ver} (new live v${res.data.version})` : res.data.error);
    await refreshAll();
  });

  // Boot
  document.getElementById("api-key-input").value = apiKey;
  document.getElementById("json-patch-input").value = JSON.stringify(
    {
      packages: {
        items: [
          {
            id: "growth",
            price: 12999,
          },
        ],
      },
    },
    null,
    2
  );
  refreshAll();
})();
