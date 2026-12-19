# GrowthX — Dynamic Digital Marketing Agency Website (Syncora Integrated)

A modern, responsive digital marketing agency website for **GrowthX**, architected so **all website content is dynamically delivered via structured REST APIs** managed by the external platform **Syncora** (FounderOS integration).

Zero third-party packages are required — it runs cleanly on **Python 3.13** standard library with atomic JSON persistence.

## Quick Start

```powershell
# Optional: override default port or API key
$env:PORT = "8080"
$env:GROWTHX_API_KEY = "syncora-growthx-demo-key-2026"

python server.py
```

Open in your browser:
- **GrowthX Website:** `http://127.0.0.1:8080/`
- **Draft Preview Mode:** `http://127.0.0.1:8080/?preview=true`
- **Syncora Integration Console:** `http://127.0.0.1:8080/syncora`
- **Health Check:** `http://127.0.0.1:8080/api/health`

## Default Demo Configuration

- **Website Identifier (`siteId`):** `growthx`
- **Default API Key:** `syncora-growthx-demo-key-2026` (override via `GROWTHX_API_KEY` env var)
- **Persistence:** `data/store.json` (auto-initialized from `data/seed.json` on first startup)

## FounderOS / Syncora API Reference

Authenticate protected endpoints using either:
- `X-API-Key: <your-api-key>`
- `Authorization: Bearer <your-api-key>`

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/sites/growthx` | Public | Retrieve currently published website content (`?preview=true` with API key returns draft) |
| `GET` | `/api/sites/growthx/meta` | Public | Lightweight version/timestamp check used for live auto-sync |
| `GET` | `/api/content` | Public | Convenience alias for `GET /api/sites/growthx` |
| `GET` | `/api/sites/growthx/manage` | API Key | Retrieve published content, active draft, version, history & inquiry counts |
| `PATCH` | `/api/sites/growthx` | API Key | Partially update any section (`mode`: `"publish"` or `"draft"`); merges arrays of objects by `id` |
| `POST` | `/api/sites/growthx/validate` | API Key | Dry-run schema validation without saving |
| `POST` | `/api/sites/growthx/publish` | API Key | Validate and promote current draft to live published content |
| `DELETE` | `/api/sites/growthx/draft` | API Key | Discard unpublished draft |
| `GET` | `/api/sites/growthx/history` | API Key | Timestamped revision history with changed field paths (`?includeSnapshots=true` for full snapshots) |
| `GET` | `/api/sites/growthx/history/{id}` | API Key | Inspect a single revision snapshot |
| `POST` | `/api/sites/growthx/rollback` | API Key | Roll back live site to a previous `historyId` or `version` (creates a new auditable revision) |
| `POST` | `/api/sites/growthx/inquiries` | Public | Submit contact form inquiry |
| `GET` | `/api/sites/growthx/inquiries` | API Key | List captured contact inquiries |

## Live Sync Demo: Growth Package `₹9,999` → `₹12,999`

1. Open `http://127.0.0.1:8080/` and scroll to **Marketing Packages** (shows **Growth – ₹9,999/month**).
2. Either open `http://127.0.0.1:8080/syncora` and click **Set Growth: ₹12,999**, or call the API directly:

```bash
curl -X PATCH http://127.0.0.1:8080/api/sites/growthx \
  -H "Content-Type: application/json" \
  -H "X-API-Key: syncora-growthx-demo-key-2026" \
  -d '{
    "actor": "syncora",
    "note": "Updated Growth package price from ₹9,999 to ₹12,999",
    "updates": {
      "packages": {
        "items": [
          { "id": "growth", "price": 12999 }
        ]
      }
    }
  }'
```

3. Return to the GrowthX tab: within ~4 seconds (or immediately on refresh), the Growth package updates to **₹12,999/month** with a live pulse animation and a toast notification (`Synced live from Syncora • v2`).
4. Roll back anytime via `/syncora` → **Change History & Rollback**, or:

```bash
curl -X POST http://127.0.0.1:8080/api/sites/growthx/rollback \
  -H "Content-Type: application/json" \
  -H "X-API-Key: syncora-growthx-demo-key-2026" \
  -d '{"version": 1, "actor": "syncora"}'
```

## Automated Tests

```powershell
python tests\test_api.py
```

## Project Structure

```text
c:\marketing\
├── server.py           # HTTP server + Syncora REST API + validation + history/rollback
├── data/
│   └── seed.json       # Structured default dataset for siteId "growthx"
├── public/
│   ├── index.html      # Pure dynamic shell (zero hardcoded marketing copy)
│   ├── styles.css      # Purple, orange, white & dark modern agency design system
│   ├── app.js          # Dynamic renderer, live sync polling, preview mode, modals, forms
│   ├── syncora.html    # Syncora integration console UI
│   ├── syncora.css     # Console styling
│   └── syncora.js      # Live REST API client for validation, drafts, publishing & rollback
├── tests/
│   └── test_api.py     # End-to-end API & demo scenario test suite
├── .env.example        # Environment variables reference
└── README.md           # Documentation & API guide
```
