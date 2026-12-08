# ASAP Asset Management Platform — Requirements

## Product goal

Build a multi-hotel SaaS for US hotel owners, Asset Managers, and Hotel Managers that delivers:

1. Nearby event discovery and AI-assisted sales leads
2. Competitive BAR price monitoring and alerts
3. Guest review aggregation, classification, and monthly reports
4. Financial expense / margin anomaly detection from uploaded statements

All outbound marketing email and any rate changes require human approval. Phase 1 prioritizes a simple, reliable, verifiable MVP. Phase 2 delivers the approved supplements.

## Actors

| Role | Primary needs |
|------|----------------|
| Hotel Sales | Leads, drafts, templates, send approval |
| Hotel GM | Reviews, monthly ops report, expense/margin alerts |
| Asset Manager | Comp pricing, pricing-power peers, margin KPIs, multi-hotel view |
| Org Admin | Hotels, users, notification settings, data source configs |

## Multi-tenancy

- Organization owns many Hotels.
- Every record is scoped by `hotel_id` (and `organization_id`).
- Users switch hotels in the dashboard; ZIP / radius / hotel-tier filters apply to hotel lists.

---

## Phase 1 — MVP

### Shared platform

| ID | Story | Acceptance criteria |
|----|-------|---------------------|
| P1-S01 | As a user I can sign in and select a hotel | Auth works; hotel switcher lists only hotels in my org; unauthenticated users cannot access data |
| P1-S02 | As an admin I can configure hotel basics | Address, ZIP, radius defaults, star/tier, notification emails are editable and persisted |
| P1-S03 | As an admin I can filter hotels | Filter by ZIP + radius and hotel tier returns correct set |
| P1-S04 | System sends operational emails | Alerts and reports use configured mail provider; secrets only in env |
| P1-S05 | Jobs run on schedule | Daily rate pull, review sync, and expense alert recalculation are scheduled and idempotent |

### Module 1 — AI sales lead mining

| ID | Story | Acceptance criteria |
|----|-------|---------------------|
| P1-M1-01 | Search events near hotel | Given address/ZIP + radius, system returns events with name, dates, venue, organizer, source URL |
| P1-M1-02 | Prefer authorized sources | Sources are official calendars / CVB / venues / authorized feeds; each lead stores `source_type` and source URL |
| P1-M1-03 | AI demand fit | Each lead has rooms / meeting / banquet fit scores and a short rationale |
| P1-M1-04 | Show public contacts when found | Contact fields display only when publicly available; missing contact is explicit, not fabricated |
| P1-M1-05 | Generate EN sales email draft | Draft introduces rooms, meeting, banquet; stored as draft status |
| P1-M1-06 | Human approve before send | Sales can edit and approve; unapproved drafts are never sent |
| P1-M1-07 | Replies to sales inbox | Sent mail uses sales reply-to / BCC so replies reach hotel Sales |

### Module 2 — Competitive price monitoring

| ID | Story | Acceptance criteria |
|----|-------|---------------------|
| P1-M2-01 | Manage comp set | User can add/edit/remove competitor hotels for a subject hotel |
| P1-M2-02 | Ingest BAR from authorized sources | Daily BAR stored with stay date, room similarity note, source; no unauthorized scraping as product path |
| P1-M2-03 | Compare same stay date | Comparison table shows own BAR vs comps for selected dates; index = own / reference |
| P1-M2-04 | Default under-price alert | When own BAR ≤ 80% of reference (configurable), yellow/red alert fires and email is sent |
| P1-M2-05 | Custom thresholds | User can set under-index and optional target +20% strategy per hotel/date without auto-applying rates |
| P1-M2-06 | Price history | Historical BAR snapshots are queryable per hotel and date |
| P1-M2-07 | No auto rate write-back | System never changes hotel rates in Phase 1 |

### Module 3 — Guest review analysis

| ID | Story | Acceptance criteria |
|----|-------|---------------------|
| P1-M3-01 | Ingest reviews | Google Business Profile and authorized OTA reviews stored with content, rating, source, date, hotel |
| P1-M3-02 | AI classify | Each review tagged into: clean, service, maintenance, F&B, facilities, value (multi-label allowed) |
| P1-M3-03 | Negative summary | System summarizes recent negatives and recurring themes |
| P1-M3-04 | Monthly email report | Configurable recipients receive monthly HTML/PDF-style report |

### Module 4 — Expense anomaly detection

| ID | Story | Acceptance criteria |
|----|-------|---------------------|
| P1-M4-01 | Upload monthly Excel | Actual, Prior Year, Budget columns accepted; file stored; parse errors fail fast with clear message |
| P1-M4-02 | Map GL codes | Payroll, Utilities, R&M, Housekeeping, F&B, Marketing, Insurance (and custom) map to internal lines |
| P1-M4-03 | Compute variances | YoY % = (Actual − PY) / PY; Budget % = (Actual − Budget) / Budget; MoM % vs prior month Actual |
| P1-M4-04 | Yellow alert | Line > baseline threshold (default 10%) → yellow alert |
| P1-M4-05 | Red alert | Same line > threshold for 3 consecutive months → red alert |
| P1-M4-06 | Configurable rules | Threshold %, consecutive months, and comparison basis editable per hotel |

### Dashboard

| ID | Story | Acceptance criteria |
|----|-------|---------------------|
| P1-D01 | Unified ops home | Hotel select, leads list, price compare/alerts, reviews, report history, mail settings |
| P1-D02 | Per-hotel isolation | Switching hotels never shows another hotel’s data |

### Phase 1 exit criteria

- Multi-hotel isolation verified by tests
- One happy path per module with unit + integration tests
- Human approval enforced for outbound sales mail
- No secrets committed; config documented in README

---

## Phase 2 — Supplements

### Module 1 supplements

| ID | Story | Acceptance criteria |
|----|-------|---------------------|
| P2-M1-01 | Official open media APIs | Personal/media sources with open APIs registered as `OfficialOpenApiSource` adapters; leads tagged with license/freshness metadata |
| P2-M1-02 | Partner feeds for closed media | Non-open media ingested only via authorized `PartnerFeedSource`; missing partner contract uses stub + clear “unavailable” status |
| P2-M1-03 | Lead tiers for Sales | Leads classified Hot / Warm / Nurture from AI + rules (size, distance, dates, rooms/banquet fit); filterable in UI |
| P2-M1-04 | Multi-template library | First-touch templates selectable by tier/segment |
| P2-M1-05 | Second-round templates | After reply or no-reply after N days, system proposes second-round draft from template; still requires approval |

### Module 2 supplements

| ID | Story | Acceptance criteria |
|----|-------|---------------------|
| P2-M2-01 | Pricing-power comps | Comp hotels marked `pricing_power` vs `peer`; alerts and AI advice weight pricing-power set |
| P2-M2-02 | Large event monitor | Regional large events (from shared event store) produce severity-scored alerts to pricing + sales |
| P2-M2-03 | Occupancy history | Daily Occ% / ADR / RevPAR ingest via Excel or PMS API; validation rejects incomplete rows |
| P2-M2-04 | Occupancy-informed pricing advice | Advisory recommendations use occ history + comps + events; never auto-apply rates |

### Module 3 supplements

| ID | Story | Acceptance criteria |
|----|-------|---------------------|
| P2-M3-01 | Reviewer identity | Stable hashed reviewer key per platform (platform user id / profile URL); trackable across reviews |
| P2-M3-02 | Malicious / suspicious detection | Signals include repeat low-score bursts, near-duplicate text, competitor mentions, cross-hotel patterns; flags `suspicious` / `malicious_candidate` |
| P2-M3-03 | Human confirm flags | Flags never auto-delete reviews; GM can confirm/dismiss with audit trail |

### Module 4 supplements

| ID | Story | Acceptance criteria |
|----|-------|---------------------|
| P2-M4-01 | Visualization kit | Charts for expense trends, YoY vs Budget, price index time series, review score trends, occ vs rate |
| P2-M4-02 | Bottom-line margin KPI | GOP margin % (and NOI if columns present) tracked vs Budget / PY / MoM |
| P2-M4-03 | Margin alerts | Same yellow/red pattern as expense lines; dashboard widget + email |

---

## Out of scope (current plan)

- Automatic channel manager / PMS rate push
- Unauthorized scraping of closed media or OTAs
- Full SSO / multi-brand corporate hierarchy (beyond single org, multi-hotel)

## Non-functional requirements

| Area | Requirement |
|------|-------------|
| Security | No secrets in code; validate uploads and user inputs; authz by org/hotel |
| Reliability | Jobs idempotent; fail fast with context on parse/API errors; no empty catch |
| Performance | Paginate lists; bound radius searches; no N+1 on dashboard summaries |
| Audit | Sales sends, flag decisions, financial uploads logged |
| Localization | Sales drafts English first; UI English for Phase 1 |

## Delivery sequence

1. Foundation (tenancy, auth, hotel settings, jobs, mail)
2. Modules 2 + 4
3. Module 3
4. Module 1
5. Phase 2 supplements
