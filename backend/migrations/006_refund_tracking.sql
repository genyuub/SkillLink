-- Lets the admin page show WHEN a refund was requested and what was decided.
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_requested_at TIMESTAMPTZ;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_decided_at TIMESTAMPTZ;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_admin_note TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS feedback_created_idx ON feedback(created_at DESC);

