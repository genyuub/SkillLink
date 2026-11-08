-- Session revocation: every access token carries the account's token_version.
-- Changing/resetting a password increments it, which invalidates all previously issued tokens.
ALTER TABLE auth_accounts ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;

-- Indexes for the most frequent filters (job feed, saved jobs, inbox, matching, employer lists).
CREATE INDEX IF NOT EXISTS jobs_status_created_idx ON jobs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS saved_jobs_user_idx ON saved_jobs(user_id);
CREATE INDEX IF NOT EXISTS conversations_employer_idx ON conversations(employer_id);
CREATE INDEX IF NOT EXISTS messages_unread_idx ON messages(conversation_id) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS recruitment_opportunities_student_idx ON recruitment_opportunities(student_id);
CREATE INDEX IF NOT EXISTS recruitment_requests_employer_idx ON recruitment_requests(employer_id);
