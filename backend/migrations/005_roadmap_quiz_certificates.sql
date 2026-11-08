-- Roadmap quick-checks and completion certificates.
-- Questions are seeded from backend/data/roadmap-quiz.js by `npm run migrate` (see scripts/seed-quiz.js).

-- A roadmap listed here is "quiz-gated": its tiles can only be completed by answering the quick check,
-- and finishing every tile issues a certificate.
CREATE TABLE IF NOT EXISTS roadmap_fields (
  field_id TEXT PRIMARY KEY,
  title TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS roadmap_questions (
  field_id TEXT NOT NULL REFERENCES roadmap_fields(field_id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL,
  question TEXT NOT NULL,
  options JSONB NOT NULL,                 -- array of 4 strings
  correct_index SMALLINT NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  explanation TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (field_id, skill_id)
);

-- Wrong-answer lock-outs, so the answer cannot be found by trying every option.
CREATE TABLE IF NOT EXISTS roadmap_quiz_attempts (
  user_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  field_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  PRIMARY KEY (user_id, field_id, skill_id)
);

CREATE TABLE IF NOT EXISTS roadmap_certificates (
  code TEXT PRIMARY KEY,                  -- e.g. SL-CERT-8F3K2QX7MA (public, unguessable)
  user_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  field_id TEXT NOT NULL,
  field_title TEXT NOT NULL,              -- snapshot, so the certificate does not change if the roadmap is renamed
  holder_name TEXT NOT NULL,              -- snapshot of the profile name at the time of issue
  tiles_count INTEGER NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, field_id)
);
CREATE INDEX IF NOT EXISTS roadmap_certificates_user_idx ON roadmap_certificates(user_id);
