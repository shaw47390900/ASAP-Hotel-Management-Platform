# ASAP Asset Management Platform

Property-centric prototype for US hotel ops (no auth). Sample properties include:

**New York LaGuardia Airport Marriott (LGAAP)**  
102-05 Ditmars Blvd, East Elmhurst, NY 11369

## What runs where

| Area | Implementation |
|------|----------------|
| Data | Local JSON under `data/` (no database/auth) |
| Module 1 Leads | C# `apps/LeadsApi` — Ticketmaster Discovery API + public email probe; sample JSON fallback |
| Module 2 Pricing | JSON BAR + nearby comps compare (alerts later) |
| Module 3 Reviews | Local sample JSON; live source options in `docs/module3-review-sources.md` |
| Module 4 Financials | Fake P&L JSON + dashboard mockup |
| UI | Next.js `apps/web` — sorted property list, expandable later |

## Setup

```bash
# Node UI
pnpm install
cp .env.example .env.local

# C# leads API
cd apps/LeadsApi
dotnet restore
dotnet test
```

### Run on Windows (recommended)

Double-click or run from the repo root:

```bat
start.bat
```

Or in PowerShell:

```powershell
.\start.ps1
```

This opens two terminals (LeadsApi + Web). Then open [http://localhost:3000](http://localhost:3000).

Prerequisites: **Node.js 20+**, **pnpm** (auto-enabled via corepack if missing), **.NET SDK**.

Optional keys before starting:

```bat
set TICKETMASTER_API_KEY=...
set GOOGLE_PLACES_API_KEY=...
start.bat
```

### Run (two terminals, macOS/Linux)

```bash
# Terminal 1 — C# API (http://localhost:5011)
cd apps/LeadsApi
# optional: export TICKETMASTER_API_KEY=your_key
export DATA_ROOT="$(pwd)/../../data"
dotnet run --launch-profile http

# Terminal 2 — Web UI (http://localhost:3000)
export LEADS_API_URL=http://localhost:5011
pnpm --filter @ahm/web exec next dev -p 3000
```

Open [http://localhost:3000](http://localhost:3000) → pick a property.

## Ticketmaster

1. Create a free API key at [developer.ticketmaster.com](https://developer.ticketmaster.com/)
2. `export TICKETMASTER_API_KEY=...` before `dotnet run`
3. Without a key, Module 1 serves `data/properties/lgaap/sample-leads.json`

## Data layout

```
data/
  properties.json
  properties/lgaap/
    pricing.json
    reviews.json
    financials.json
    sample-leads.json
```

## Docs

- [docs/requirements.md](docs/requirements.md)
- [docs/architecture.md](docs/architecture.md)
- [docs/test-plan.md](docs/test-plan.md)
- [docs/module3-review-sources.md](docs/module3-review-sources.md) — **what we need for live reviews**
- [docs/data-sources.md](docs/data-sources.md)
