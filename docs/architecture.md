# ASAP Asset Management Platform — Architecture

## Goals

- Multi-hotel SaaS with strict `organization_id` / `hotel_id` isolation
- Pluggable authorized data adapters (events, rates, reviews, occupancy)
- Human-approved outbound sales mail; advisory-only pricing
- Phase 1 MVP first; Phase 2 supplements without rewriting core boundaries

## Stack

| Layer | Choice |
|-------|--------|
| Web UI | Next.js (App Router), TypeScript |
| API | Node.js / TypeScript (Next.js Route Handlers + shared domain package) |
| Database | PostgreSQL |
| Jobs / queue | Redis + worker process |
| Object storage | S3-compatible (Excel uploads, report artifacts) |
| Email | SendGrid (or equivalent) via env-configured provider |
| AI | LLM provider behind a narrow `AiClient` interface (classify, draft, summarize) |

## High-level diagram

```mermaid
flowchart TB
  UI[Nextjs_Dashboard]
  API[Node_API_RouteHandlers]
  Domain[packages_domain]
  Jobs[Redis_Workers]
  DB[(PostgreSQL)]
  Store[(Object_Storage)]
  AI[AiClient]
  Adapters[Source_Adapters]
  UI --> API
  API --> Domain
  API --> DB
  API --> Jobs
  API --> Store
  Jobs --> Adapters
  Jobs --> AI
  Jobs --> Domain
  Jobs --> DB
  Adapters --> EventAPIs[Event_Media_APIs]
  Adapters --> RateAPIs[Rate_Partners]
  Adapters --> ReviewAPIs[Google_OTA]
  Adapters --> OccSrc[Occupancy_PMS_Excel]
```

## Tenancy model

```
Organization
  └── Hotel
        ├── HotelSettings (radius, thresholds, mail recipients)
        ├── CompHotel (role: peer | pricing_power)
        ├── Lead / Event
        ├── RateSnapshot
        ├── Review / ReviewerIdentity
        ├── FinancialPeriod / ExpenseLine / MarginKpi
        └── OccupancyDaily
```

**Rules**

- Every query filters by `organization_id` and `hotel_id` derived from session.
- Cross-hotel queries within an org (Asset Manager rollups) are explicit and authorized.
- Soft-delete preferred for leads, comps, and uploads with audit metadata.

## Source adapter layer

All external ingestion goes through adapters. Unauthorized scraping is not a product path.

```ts
// Conceptual interface — implemented in packages/domain
interface SourceAdapter<TInput, TItem> {
  readonly id: string;
  readonly sourceType: 'official_open_api' | 'partner_feed' | 'user_upload' | 'stub';
  fetch(input: TInput): Promise<TItem[]>;
}
```

| Adapter family | Phase 1 | Phase 2 |
|----------------|---------|---------|
| Events | CVB / venue calendars, stub partner | `OfficialOpenApiSource` media APIs; `PartnerFeedSource` for closed media |
| Rates | Authorized BAR partner or stub | Same + pricing-power weighting in domain logic |
| Reviews | Google Business Profile + authorized OTA | Reviewer identity enrichment |
| Occupancy | — | Excel / PMS API |
| Financials | Excel upload (`user_upload`) | Margin KPI derivation |

Each persisted external item stores: `source_adapter_id`, `source_type`, `source_url`, `fetched_at`, optional `license_flag`.

## Domain modules

### Module 1 — Leads

- Search: hotel geo + radius → adapters → normalize → upsert `Event` / `Lead`
- AI: demand fit (rooms / meeting / banquet) + English draft via `AiClient`
- Phase 2: tier (`hot` | `warm` | `nurture`); template engine; second-round proposals on reply / no-reply timer
- Send path: `draft` → `approved` → `sent` only after human action; reply-to = sales mailbox

### Module 2 — Pricing

- Comp set CRUD; nightly BAR ingest → `RateSnapshot`
- Index = `own_bar / reference_bar` (reference from comps; Phase 2 weights `pricing_power`)
- Alerts: under-index (default 0.80); optional target strategy (+20%) stored as advisory config
- Phase 2: large-event severity alerts (shared event store); occupancy features for advice
- **Boundary:** never write rates to PMS / channel manager

### Module 3 — Reviews

- Ingest → classify (multi-label taxonomy) → theme aggregation → monthly report job
- Phase 2: `ReviewerIdentity` (hashed platform key); malicious scoring → `suspicious` / `malicious_candidate`; GM confirm/dismiss with audit

### Module 4 — Finance / margin

- Parse Excel → map GL → compute YoY / Budget / MoM variances
- Yellow: over threshold; Red: N consecutive months (default 3)
- Phase 2: shared viz series API; GOP margin % (NOI if present) with same alert pattern

## Jobs

| Job | Schedule | Behavior |
|-----|----------|----------|
| `pull-rates` | Daily | Idempotent upsert by hotel + stay_date + comp_id |
| `sync-reviews` | Daily | Upsert by platform review id |
| `recalc-expense-alerts` | On upload + nightly | Recompute variances and alert states |
| `search-events` | On demand + daily refresh | Adapter fetch + lead upsert |
| `monthly-review-report` | Monthly | Render report, store artifact, email GM |
| `lead-followup` (P2) | Hourly | Propose second-round drafts when due |
| `event-demand-alerts` (P2) | Daily | Large-event severity → pricing/sales alerts |
| `malicious-review-scan` (P2) | Daily | Recompute reviewer trust / flags |

Jobs must: log context (hotel, adapter, attempt); fail fast; never swallow errors in empty catches.

## AI boundaries

| Allowed | Forbidden |
|---------|-----------|
| Classify reviews into taxonomy | Invent contacts or reviews |
| Draft sales email from lead + hotel facts | Auto-send marketing mail |
| Summarize negatives / themes | Auto-change rates |
| Score lead fit / tier (advisory) | Silent delete of flagged reviews |
| Suggest pricing advice from features | Fabricate BAR or occ when source missing |

`AiClient` inputs are structured prompts with hotel-scoped facts only. Outputs are stored as suggestions until a human acts.

## Data model sketch (PostgreSQL)

### Core

- `organizations` — id, name, created_at
- `users` — id, organization_id, email, role (`admin` | `asset_manager` | `gm` | `sales`)
- `hotels` — id, organization_id, name, address, zip, lat, lng, tier, created_at
- `hotel_settings` — hotel_id PK, search_radius_km, price_under_index_threshold, price_target_uplift, alert_emails jsonb, sales_reply_to, expense_threshold_pct, expense_red_months

### Module 1

- `events` — id, hotel_id, name, starts_on, ends_on, venue, organizer, source_* , geo
- `leads` — id, hotel_id, event_id, contact_*, fit_scores jsonb, tier, status
- `email_drafts` — id, lead_id, round (`first` | `second`), template_id nullable, body, status (`draft` | `approved` | `sent`)
- `email_templates` (P2) — id, hotel_id, name, tier, round, subject, body

### Module 2

- `comp_hotels` — id, hotel_id, name, external_refs jsonb, role (`peer` | `pricing_power`)
- `rate_snapshots` — id, hotel_id, comp_hotel_id nullable (null = self), stay_date, bar, currency, source_*, captured_at
- `price_alerts` — id, hotel_id, stay_date, index_value, severity, payload jsonb, notified_at
- `occupancy_daily` (P2) — hotel_id, stay_date, occ_pct, adr, revpar

### Module 3

- `reviews` — id, hotel_id, platform, platform_review_id, rating, content, reviewed_at, categories jsonb, summary flags
- `reviewer_identities` (P2) — id, platform, hashed_key, trust_score
- `review_flags` (P2) — id, review_id, flag_type, status (`open` | `confirmed` | `dismissed`), decided_by, decided_at

### Module 4

- `financial_uploads` — id, hotel_id, period_month, storage_key, status
- `expense_lines` — id, hotel_id, period_month, gl_code, category, actual, prior_year, budget
- `expense_alerts` — id, expense_line_id, severity (`yellow` | `red`), basis, variance_pct
- `margin_kpis` (P2) — hotel_id, period_month, gop_margin_pct, noi_margin_pct nullable, actual/budget/py fields as needed

### Shared

- `audit_logs` — id, organization_id, hotel_id, actor_user_id, action, entity_type, entity_id, payload jsonb, created_at
- `report_artifacts` — id, hotel_id, type, period, storage_key, created_at

## API surface (initial)

| Area | Examples |
|------|----------|
| Auth / hotels | `POST /api/auth/login`, `GET /api/hotels`, `PATCH /api/hotels/:id/settings` |
| Leads | `POST /api/hotels/:id/leads/search`, `GET /api/hotels/:id/leads`, `POST /api/leads/:id/drafts/:draftId/approve` |
| Pricing | `CRUD /api/hotels/:id/comps`, `GET /api/hotels/:id/rates`, `GET /api/hotels/:id/price-alerts` |
| Reviews | `GET /api/hotels/:id/reviews`, `POST /api/hotels/:id/reviews/sync`, `POST /api/review-flags/:id/decide` (P2) |
| Finance | `POST /api/hotels/:id/financials/upload`, `GET /api/hotels/:id/expenses`, `GET /api/hotels/:id/margins` (P2) |
| Viz (P2) | `GET /api/hotels/:id/series/:metric` |

All routes enforce session → org → hotel membership.

## Security

- Secrets only via environment variables
- Validate Excel MIME/size; parse in worker; reject unknown sheets with explicit errors
- Hash reviewer platform identifiers; do not log PII in AI prompts beyond need
- Do not broaden CORS or auth beyond org membership

## Repository layout

```
/
  apps/web/                 # Next.js dashboard + route handlers
  packages/domain/          # Pure domain logic (alerts, variances, tiers, malicious score)
  packages/adapters/        # Source adapters + stubs
  packages/db/              # Schema, migrations, repositories
  docs/                     # requirements, architecture, test-plan
  README.md
```

Domain logic that encodes business rules (price index, expense yellow/red, lead tier, margin variance) lives in `packages/domain` and is unit-tested without I/O.
