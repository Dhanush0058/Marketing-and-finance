# Marketing & Finance — Unified Syncora Monorepo

This repository contains both **FinEdge** (Finance) and **GrowthX** (Digital Marketing) in a single folder so they can be deployed independently and managed together from the **Syncora** mobile app.

```text
Marketing-and-finance/
├── finance/       # FinEdge Next.js app (siteId: "finedge")
├── marketing/     # GrowthX Next.js app (siteId: "growthx")
└── README.md      # Local setup, Vercel deployment & mobile app guide
```

---

## 1. Run Locally

Run each website in its own terminal on different ports:

**Finance (`finance/`, port `3000`):**
```powershell
cd finance
npm install
npm run dev
```

**Marketing (`marketing/`, port `3001`):**
```powershell
cd marketing
npm install
npx next dev --port 3001
```

---

## 2. Deploy Both Websites (Vercel — Recommended)

Because both are standard Next.js apps in one GitHub repository, create **two separate Vercel projects** from `Dhanush0058/Marketing-and-finance`:

1. **Deploy FinEdge (`finance`):**
   - Go to [vercel.com/new](https://vercel.com/new) and import `Dhanush0058/Marketing-and-finance`.
   - Set **Root Directory** to `finance`.
   - Add Environment Variable: `SYNCORA_API_KEY=<your-finedge-secret-key>`.
   - Click **Deploy** (gives e.g. `https://finedge-app.vercel.app`).

2. **Deploy GrowthX (`marketing`):**
   - Go to [vercel.com/new](https://vercel.com/new) and import `Dhanush0058/Marketing-and-finance` a second time.
   - Set **Root Directory** to `marketing`.
   - Add Environment Variable: `SYNCORA_API_KEY=<your-growthx-secret-key>`.
   - Click **Deploy** (gives e.g. `https://growthx-app.vercel.app`).

> **Note on Production Persistence:** Both apps currently store updates in a local JSON file (`data/store.json` or `/tmp`). On serverless hosts like Vercel, local disk writes are ephemeral across cold starts. For permanent production persistence from your mobile app, connect a persistent database (e.g., **Supabase / Postgres** or **Upstash Redis / Vercel KV**) inside `src/lib/cms/store.ts`.

---

## 3. Connect Your Mobile App to Both Websites

Both websites share the same **Syncora API contract**, CORS (`*`), and API key authentication (`X-API-Key` or `Authorization: Bearer <key>`):

| Action | FinEdge (`finedge`) | GrowthX (`growthx`) |
| --- | --- | --- |
| **Get Live Content** | `GET /api/sites/finedge/content` | `GET /api/sites/growthx/content` |
| **Update Content** | `PATCH /api/sites/finedge/content` | `PATCH /api/sites/growthx/content` |
| **Create Founder Plan** | — | `POST /api/sites/growthx/plans` |
| **Live SSE Updates** | `GET /api/sites/finedge/events` | `GET /api/sites/growthx/events` |
| **History / Rollback** | `GET /api/sites/finedge/history` & `POST .../rollback` | `GET /api/sites/growthx/history` & `POST .../rollback` |

In your mobile app, store a site registry map so switching between **Finance** and **Marketing** only switches `baseUrl`, `siteId`, and `apiKey`:

```json
{
  "finedge": {
    "baseUrl": "https://your-finedge-domain.vercel.app",
    "siteId": "finedge",
    "apiKey": "<FINEDGE_SYNCORA_API_KEY>"
  },
  "growthx": {
    "baseUrl": "https://your-growthx-domain.vercel.app",
    "siteId": "growthx",
    "apiKey": "<GROWTHX_SYNCORA_API_KEY>"
  }
}
```
