# ASAP Asset Management Platform — Test Plan

## Strategy

| Layer | Scope | Speed target |
|-------|-------|--------------|
| Unit | Domain pure functions in `packages/domain` | < 50ms each |
| Integration | API + DB + adapter stubs | Moderate |
| Regression | One failing test first per production bug | Fast |

**Rules:** No `skip` / `only` in CI. Coverage must not decrease on touched packages. Flaky tests fixed or ticketed within 24 hours.

## Baseline before coding

1. Run full suite (once scaffold exists): `pnpm test`
2. Confirm green baseline
3. Add tests for new behavior in the same PR as the code

---

## Phase 1 — Unit tests

### Price alerts (`packages/domain` — pricing)

| Case | Input | Expected |
|------|-------|----------|
| Under index default | own=160, ref=200 → index=0.80 | Alert at threshold ≤ 0.80 |
| Below threshold | own=150, ref=200 → 0.75 | Yellow (or configured severity) |
| Above threshold | own=180, ref=200 → 0.90 | No under-price alert |
| Custom threshold | threshold=0.85, index=0.84 | Alert |
| Divide by zero ref | ref=0 | Fail fast with typed error (no fake index) |
| Target uplift advisory | target +20%, ref=200 | Advisory target=240; does not mutate rates |

### Expense / variance alerts

| Case | Input | Expected |
|------|-------|----------|
| YoY formula | actual=110, py=100 | +10% |
| Budget formula | actual=120, budget=100 | +20% |
| MoM formula | actual=105, prior_month=100 | +5% |
| Yellow | variance 10% with threshold 10% | Yellow when policy is ≥ threshold |
| Below yellow | 9.9% vs 10% | No alert |
| Red consecutive | 3 months each ≥ 10% | Red |
| Red broken streak | months: 12%, 12%, 5% | No red (streak reset) |
| Missing PY | py=null | Fail fast / skip that basis with explicit status — no silent 0 |
| Configurable N | red_months=2, two months over | Red |

### Review classification (contract tests)

| Case | Expected |
|------|----------|
| Cleanliness complaint text | Includes `clean` category |
| Multi-issue text | Multiple labels allowed |
| Empty content | Validation error |

### Lead draft / send gate

| Case | Expected |
|------|----------|
| Draft status cannot mark sent without approve | Reject transition |
| Approve then send | `draft` → `approved` → `sent` |
| Missing contact | Draft still allowed; contact fields null, not invented |

### Tenancy

| Case | Expected |
|------|----------|
| User from org A requests hotel in org B | 403 / not found |
| Hotel switcher query | Only org hotels returned |

---

## Phase 1 — Integration tests

| Flow | Steps | Assert |
|------|-------|--------|
| Comp pricing happy path | Create hotel + comps → ingest stub BAR → compare → breach threshold | Alert row + email provider mock called |
| Expense upload | Upload fixture Excel → map GL → recalc | Lines stored; yellow/red as fixture expects |
| Review sync | Stub Google adapter → sync → classify mock | Reviews stored with categories |
| Lead search + approve | Stub event adapter → search → generate draft → approve | Mail mock receives one send; unapproved sends = 0 |
| Monthly report job | Seed reviews → run job | Artifact stored; mail mock called |

**Fixtures:** `packages/domain/testdata/` and `apps/web/testdata/` Excel + JSON stubs. No real third-party calls in CI.

---

## Phase 2 — Lead tiers & templates

### Tier scoring

| Case | Signals | Expected tier |
|------|---------|---------------|
| Large attendance, close distance, near-term, high rooms fit | Strong | `hot` |
| Medium fit / farther | Medium | `warm` |
| Low fit or far future | Weak | `nurture` |
| Missing attendance | Uses remaining signals; does not crash | Deterministic tier |

### Templates

| Case | Expected |
|------|----------|
| First-touch by tier | Correct template selected for `hot` / `warm` / `nurture` |
| Second-round on no-reply after N days | Proposal created with `round=second`; status `draft` |
| Second-round on reply | Reply path selects reply template family |
| Auto-send still blocked | Second-round never sent without approve |

---

## Phase 2 — Pricing-power, events, occupancy

| Case | Expected |
|------|----------|
| Reference uses pricing_power weight | Index/ref calculation prefers `pricing_power` comps when present |
| Peer-only set | Falls back to peers without error |
| Large event severity | High attendance + close distance → alert to pricing + sales channels |
| Occ ingest valid row | Occ%, ADR, RevPAR stored |
| Occ ingest missing Occ% | Reject row with clear error |
| Pricing advice without occ | Advice marks confidence low / unavailable — no fabricated occ |

---

## Phase 2 — Malicious review detection

| Case | Signals | Expected |
|------|---------|----------|
| Repeat low-score burst same reviewer | Many 1★ in short window | `suspicious` |
| Near-duplicate text across reviews | High text similarity | `suspicious` |
| Competitor mention pattern | Rule hit | `malicious_candidate` or suspicious per policy |
| Cross-hotel same hashed identity in org | Pattern | Elevated score |
| Clean single negative | Normal guest | No flag |
| Confirm flag | GM confirms | Status `confirmed`; audit log; review not deleted |
| Dismiss flag | GM dismisses | Status `dismissed`; audit log |

**Identity:** hashing is stable for same platform key; different platforms do not collide.

---

## Phase 2 — Margin KPI & visualization

| Case | Expected |
|------|----------|
| GOP margin % | (GOP / revenue) * 100 within fixture tolerance |
| NOI present | `noi_margin_pct` populated |
| NOI absent | Field null; GOP still computed |
| Margin yellow/red | Same threshold / consecutive-month rules as expenses |
| Series API | `/series/price_index`, `/series/expense/:category`, `/series/gop_margin`, `/series/review_score`, `/series/occ` return ordered points |
| Empty series | Empty array, not fake zeros |

---

## Manual checklist (pre-release)

- [ ] Login and hotel switch isolation spot-check
- [ ] Sales draft approve/send with real mail sandbox
- [ ] Price alert email received on fixture breach
- [ ] Excel upload error message readable on bad file
- [ ] Monthly review report renders for GM
- [ ] Phase 2: tier filters, second-round proposal, margin widget, flag confirm UI
- [ ] No secrets in repo; `.env.example` complete

## Definition of done (testing)

- Unit tests for all new/changed domain logic
- Integration coverage for each module happy path + one error path
- Alert math (price, expense, margin) fully unit-tested
- All suites green in CI
