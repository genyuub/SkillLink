CREATE TABLE IF NOT EXISTS recruitment_requests (
  id TEXT PRIMARY KEY,
  employer_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE RESTRICT,
  job_position TEXT NOT NULL,
  company TEXT NOT NULL,
  candidates_needed INTEGER NOT NULL CHECK (candidates_needed > 0),
  commission_amount NUMERIC(12, 2) NOT NULL CHECK (commission_amount > 0),
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  payment_id TEXT PRIMARY KEY,
  recruitment_request_id TEXT NOT NULL REFERENCES recruitment_requests(id) ON DELETE RESTRICT,
  employer_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE RESTRICT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'PHP',
  payment_method TEXT NOT NULL CHECK (payment_method IN ('gcash', 'maya', 'card', 'online_banking')),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('Pending', 'Processing', 'Paid', 'Failed', 'Cancelled', 'Refund Requested', 'Refund Processing', 'Refunded')),
  provider TEXT NOT NULL,
  provider_transaction_id TEXT UNIQUE,
  receipt_number TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS payments_recruitment_request_id_idx ON payments(recruitment_request_id);
CREATE INDEX IF NOT EXISTS payments_employer_id_idx ON payments(employer_id);
CREATE INDEX IF NOT EXISTS payments_status_idx ON payments(payment_status);
