-- AI Hotel Management — initial PostgreSQL schema (Phase 1 + Phase 2 columns)
-- Apply with: psql "$DATABASE_URL" -f packages/db/schema.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'asset_manager', 'gm', 'sales')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE hotels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  name TEXT NOT NULL,
  address TEXT,
  zip TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  tier TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE hotel_settings (
  hotel_id UUID PRIMARY KEY REFERENCES hotels(id) ON DELETE CASCADE,
  search_radius_km DOUBLE PRECISION NOT NULL DEFAULT 25,
  price_under_index_threshold DOUBLE PRECISION NOT NULL DEFAULT 0.80,
  price_target_uplift DOUBLE PRECISION NOT NULL DEFAULT 0.20,
  alert_emails JSONB NOT NULL DEFAULT '[]'::jsonb,
  sales_reply_to TEXT,
  expense_threshold_pct DOUBLE PRECISION NOT NULL DEFAULT 10,
  expense_red_months INT NOT NULL DEFAULT 3
);

CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  starts_on DATE NOT NULL,
  ends_on DATE NOT NULL,
  venue TEXT,
  organizer TEXT,
  source_adapter_id TEXT,
  source_type TEXT,
  source_url TEXT,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  attendance INT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION
);

CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  event_id UUID REFERENCES events(id),
  contact_name TEXT,
  contact_email TEXT,
  fit_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  tier TEXT CHECK (tier IN ('hot', 'warm', 'nurture')),
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tier TEXT CHECK (tier IN ('hot', 'warm', 'nurture')),
  round TEXT NOT NULL CHECK (round IN ('first', 'second')),
  subject TEXT NOT NULL,
  body TEXT NOT NULL
);

CREATE TABLE email_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  round TEXT NOT NULL CHECK (round IN ('first', 'second')) DEFAULT 'first',
  template_id UUID REFERENCES email_templates(id),
  subject TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'approved', 'sent')) DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ
);

CREATE TABLE comp_hotels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  external_refs JSONB NOT NULL DEFAULT '{}'::jsonb,
  role TEXT NOT NULL CHECK (role IN ('peer', 'pricing_power')) DEFAULT 'peer'
);

CREATE TABLE rate_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  comp_hotel_id UUID REFERENCES comp_hotels(id),
  stay_date DATE NOT NULL,
  bar NUMERIC(12, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  source_adapter_id TEXT,
  source_type TEXT,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (hotel_id, comp_hotel_id, stay_date)
);

CREATE TABLE price_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  stay_date DATE NOT NULL,
  index_value DOUBLE PRECISION NOT NULL,
  severity TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  notified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE occupancy_daily (
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  stay_date DATE NOT NULL,
  occ_pct DOUBLE PRECISION NOT NULL,
  adr NUMERIC(12, 2),
  revpar NUMERIC(12, 2),
  PRIMARY KEY (hotel_id, stay_date)
);

CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  platform_review_id TEXT NOT NULL,
  reviewer_hashed_key TEXT,
  rating NUMERIC(3, 1) NOT NULL,
  content TEXT NOT NULL,
  reviewed_at TIMESTAMPTZ NOT NULL,
  categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE (hotel_id, platform, platform_review_id)
);

CREATE TABLE reviewer_identities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL,
  hashed_key TEXT NOT NULL,
  trust_score DOUBLE PRECISION NOT NULL DEFAULT 1,
  UNIQUE (platform, hashed_key)
);

CREATE TABLE review_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id UUID NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  flag_type TEXT NOT NULL CHECK (flag_type IN ('suspicious', 'malicious_candidate')),
  status TEXT NOT NULL CHECK (status IN ('open', 'confirmed', 'dismissed')) DEFAULT 'open',
  decided_by UUID REFERENCES users(id),
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE financial_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  period_month DATE NOT NULL,
  storage_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'uploaded',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE expense_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  period_month DATE NOT NULL,
  gl_code TEXT,
  category TEXT NOT NULL,
  actual NUMERIC(14, 2) NOT NULL,
  prior_year NUMERIC(14, 2),
  budget NUMERIC(14, 2)
);

CREATE TABLE expense_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_line_id UUID NOT NULL REFERENCES expense_lines(id) ON DELETE CASCADE,
  severity TEXT NOT NULL CHECK (severity IN ('yellow', 'red')),
  basis TEXT NOT NULL,
  variance_pct DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE margin_kpis (
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  period_month DATE NOT NULL,
  revenue NUMERIC(14, 2) NOT NULL,
  gop NUMERIC(14, 2) NOT NULL,
  noi NUMERIC(14, 2),
  gop_margin_pct DOUBLE PRECISION NOT NULL,
  noi_margin_pct DOUBLE PRECISION,
  PRIMARY KEY (hotel_id, period_month)
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  hotel_id UUID REFERENCES hotels(id),
  actor_user_id UUID REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE report_artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  period TEXT,
  storage_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_hotels_org ON hotels(organization_id);
CREATE INDEX idx_leads_hotel ON leads(hotel_id);
CREATE INDEX idx_rate_snapshots_hotel_date ON rate_snapshots(hotel_id, stay_date);
CREATE INDEX idx_reviews_hotel ON reviews(hotel_id);
CREATE INDEX idx_expense_lines_hotel_period ON expense_lines(hotel_id, period_month);
