# GrowthX — Digital Marketing Agency Website (Next.js + React + Syncora API)

A modern, responsive digital marketing agency website for **GrowthX**, built with **Next.js 16 + React 19 + TypeScript** — matching the exact same `npm run dev` stack and unified **Syncora** API contract as **FinEdge**.

> **Zero Python required.** Everything runs with Node.js and `npm run dev`.

## Quick Start

```powershell
cd C:\marketing
npm install
npm run dev
```

Open in your browser:
- **GrowthX Website:** `http://localhost:3000/`
- **Draft Preview Mode:** `http://localhost:3000/?preview=true`
- **Syncora Integration Console:** `http://localhost:3000/syncora`
- **Health Check:** `http://localhost:3000/api/health`

## Default Demo Configuration

- **Website Identifier (`siteId`):** `growthx`
- **API Key:** `syncora-growthx-demo-key-2026` (override via `SYNCORA_API_KEY` or `GROWTHX_API_KEY` in `.env.local`)
- **Persistence:** `data/store.json` (auto-initialized from `data/seed.json` on first request)

## Unified Syncora / FounderOS API Endpoints

Compatible with **FinEdge** so the Syncora mobile app can manage both sites with the same client code.

Authenticate protected endpoints with `X-API-Key: <key>` or `Authorization: Bearer <key>`.

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/sites/growthx/content` *(alias `/api/sites/growthx`, `/api/content`)* | Public | Get published content (`?mode=preview` or `?preview=true` with API key for draft) |
| `PATCH` | `/api/sites/growthx/content` *(alias `/api/sites/growthx`)* | API Key | Partial update (`mode`: `"publish"` or `"draft"`), merges arrays by `id`, broadcasts SSE |
| `GET` | `/api/sites/growthx/events` | Public | Real-time **Server-Sent Events (SSE)** stream for instant live sync |
| `GET` | `/api/sites/growthx/meta` | Public | Lightweight version check (polling fallback) |
| `GET` | `/api/sites/growthx/manage` | API Key | Published content, active draft, version & counts |
| `POST` | `/api/sites/growthx/validate` | API Key | Dry-run validation before publishing |
| `POST` | `/api/sites/growthx/publish` | API Key | Promote staged draft to live site |
| `DELETE` | `/api/sites/growthx/draft` | API Key | Discard unpublished draft |
| `GET` | `/api/sites/growthx/history` | API Key | Timestamped change history |
| `POST` | `/api/sites/growthx/rollback` | API Key | Roll back to a previous `version` or `historyId` |
| `POST` | `/api/sites/growthx/inquiries` *(alias `/api/contact`)* | Public | Submit contact inquiry |
| `GET` | `/api/sites/growthx/inquiries` | API Key | List submitted inquiries |

## Live Demo: Growth Package `₹9,999` → `₹12,999`

1. Open `http://localhost:3000/` and scroll to **Marketing Packages**.
2. Open `http://localhost:3000/syncora` in another tab and click **Set Growth: ₹12,999**.
3. The live GrowthX tab updates immediately to **₹12,999/month** via Server-Sent Events (SSE) with a highlight pulse and toast notification.
4. Use **Change History & Rollback** to revert back to **₹9,999/month**.

## Scripts

- `npm run dev` — Start Next.js development server on port `3000`
- `npm run build` — Production build check
- `npm run start` — Start production server
- `npm run lint` — ESLint check
- `npm test` — Run API smoke test (`tests/test_api.mjs`) against running server

## Project Structure

```text
c:\marketing\
├── data/
│   └── seed.json                       # Initial structured content for siteId "growthx"
├── src/
│   ├── app/
│   │   ├── api/                        # Next.js App Router Syncora REST & SSE endpoints
│   │   ├── syncora/                    # Syncora integration console (/syncora)
│   │   ├── globals.css                 # Purple, orange, white & dark design system
│   │   ├── layout.tsx                  # Google Fonts & root layout
│   │   └── page.tsx                    # Dynamic GrowthX entry page
│   ├── components/
│   │   ├── GrowthXSite.tsx             # Full dynamic GrowthX UI + SSE live sync + modals
│   │   └── Icons.tsx                   # Inline crisp SVG icon set
│   └── lib/cms/
│       ├── auth.ts                     # Timing-safe API key verification & CORS helpers
│       ├── events.ts                   # Real-time SSE event broadcaster
│       ├── store.ts                    # Validation, deep merge, atomic JSON store & history
│       └── types.ts                    # Shared TypeScript interfaces
├── tests/
│   └── test_api.mjs                    # Node.js API smoke test
├── package.json
└── README.md
```
