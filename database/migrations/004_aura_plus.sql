-- Aura+ membership, metered usage, and the end-to-end encrypted vault.
-- Additive only: no existing table is altered.

CREATE TABLE subscriptions (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'FREE',
  status text NOT NULL DEFAULT 'inactive',
  provider text NOT NULL DEFAULT 'none',
  provider_customer_id text,
  provider_subscription_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscriptions_plan_valid CHECK (plan IN ('FREE', 'PLUS')),
  CONSTRAINT subscriptions_status_valid CHECK (
    status IN ('active', 'trialing', 'past_due', 'canceled', 'inactive')
  ),
  CONSTRAINT subscriptions_provider_valid CHECK (provider IN ('none', 'stripe', 'mock'))
);

CREATE UNIQUE INDEX subscriptions_provider_customer_unique
  ON subscriptions (provider, provider_customer_id)
  WHERE provider_customer_id IS NOT NULL;

CREATE TABLE usage_counters (
  user_id uuid NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE,
  feature text NOT NULL CONSTRAINT usage_counters_feature_not_blank CHECK (btrim(feature) <> ''),
  period_key text NOT NULL CONSTRAINT usage_counters_period_not_blank CHECK (btrim(period_key) <> ''),
  used integer NOT NULL DEFAULT 0 CONSTRAINT usage_counters_used_nonnegative CHECK (used >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, feature, period_key)
);

CREATE TABLE vault_snapshots (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE,
  ciphertext text NOT NULL,
  iv text NOT NULL,
  salt text NOT NULL,
  format_version integer NOT NULL CONSTRAINT vault_snapshots_format_positive CHECK (format_version > 0),
  entry_count integer NOT NULL DEFAULT 0 CONSTRAINT vault_snapshots_entries_nonnegative CHECK (entry_count >= 0),
  byte_size integer NOT NULL CONSTRAINT vault_snapshots_size_valid CHECK (byte_size BETWEEN 1 AND 8000000),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE billing_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX public_echoes_author_created_at_idx
  ON public_echoes (author_id, created_at DESC)
  WHERE embedding IS NOT NULL;
