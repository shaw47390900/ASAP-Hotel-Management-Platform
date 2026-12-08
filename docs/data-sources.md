# Data sources & partner checklist

Authorized ingestion only. Adapters live in `packages/adapters`. Stubs are used until contracts and API keys are available.

## Events & media (Module 1)

| Source | Type | Status | Notes |
|--------|------|--------|-------|
| CVB / destination calendars | official_open_api / partner_feed | Planned | Prefer published iCal/API |
| Convention centers / stadiums / universities | official_open_api | Planned | Per-market list |
| Ticketmaster Discovery API | official_open_api | Candidate | Events near lat/lng |
| PredictHQ | partner_feed | Candidate | Demand / large events |
| Closed social / personal media | partner_feed only | Blocked without contract | No product scraping path |
| Stub events | stub | Active in scaffold | `StubEventAdapter` |

## Rates (Module 2)

| Source | Type | Status | Notes |
|--------|------|--------|-------|
| Hotel websites via licensed rate intelligence | partner_feed | Candidate | OTA Insight, STR, etc. — TBD commercial |
| Brand CRS / PMS BAR export | partner_feed / user_upload | Candidate | Prefer push or SFTP |
| Stub rates | stub | Active | `StubRateAdapter` |

## Reviews (Module 3)

| Source | Type | Status | Notes |
|--------|------|--------|-------|
| Google Business Profile API | official_open_api | Planned | OAuth per location |
| Authorized OTA review feeds | partner_feed | Planned | Contract required |
| Stub reviews | stub | Active | `StubReviewAdapter` |

## Occupancy (Module 2 Phase 2)

| Source | Type | Status | Notes |
|--------|------|--------|-------|
| PMS daily flash (Excel) | user_upload | Planned | Occ% / ADR / RevPAR |
| PMS API | partner_feed | Planned | Per-property credentials |

## Financials (Module 4)

| Source | Type | Status | Notes |
|--------|------|--------|-------|
| Monthly P&L Excel | user_upload | Planned | Actual / PY / Budget + GL |

## Stakeholder actions

1. Confirm commercial rate partner for US BAR.
2. Confirm event partner for large regional events (or Ticketmaster + CVB mix).
3. Register Google Business Profile API project.
4. List first 3 pilot hotels’ ZIP markets for CVB coverage.
