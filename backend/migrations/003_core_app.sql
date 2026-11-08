-- Profiles (students + employers share one table; unused columns stay empty)
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  has_photo BOOLEAN NOT NULL DEFAULT FALSE,
  bio TEXT NOT NULL DEFAULT '',
  course TEXT NOT NULL DEFAULT '',
  year_level TEXT NOT NULL DEFAULT '',
  github TEXT NOT NULL DEFAULT '',
  linkedin TEXT NOT NULL DEFAULT '',
  portfolio_url TEXT NOT NULL DEFAULT '',
  other_website TEXT NOT NULL DEFAULT '',
  career_goal TEXT NOT NULL DEFAULT '',
  visibility JSONB NOT NULL DEFAULT '{"level":"public","showCertifications":true,"showResume":true,"showProfessionalLinks":true,"showCareerGoal":true}',
  company TEXT NOT NULL DEFAULT '',
  position TEXT NOT NULL DEFAULT '',
  company_address TEXT NOT NULL DEFAULT '',
  contact_number TEXT NOT NULL DEFAULT '',
  company_website TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  company_about TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'unsubmitted' CHECK (verification_status IN ('unsubmitted','pending','verified','rejected')),
  verification_note TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_skills (
  user_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  skill TEXT NOT NULL,
  PRIMARY KEY (user_id, skill)
);

CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('resume','cover_letter','portfolio','certificate','other','business_registration','company_verification','employer_id','company_certificate')),
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  storage_name TEXT NOT NULL,
  visible_to_employers BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS documents_user_idx ON documents(user_id);

CREATE TABLE IF NOT EXISTS certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  issuer TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('Not Started','In Progress','Completed','Expired')),
  record_type TEXT NOT NULL DEFAULT 'Self-Added' CHECK (record_type IN ('Self-Added','External Credential')),
  start_date DATE,
  completion_date DATE,
  expiration_date DATE,
  credential_id TEXT NOT NULL DEFAULT '',
  credential_url TEXT NOT NULL DEFAULT '',
  associated_skills TEXT[] NOT NULL DEFAULT '{}',
  description TEXT NOT NULL DEFAULT '',
  catalog_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS certifications_user_idx ON certifications(user_id);

CREATE TABLE IF NOT EXISTS roadmap_follows (
  user_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  field_id TEXT NOT NULL,
  PRIMARY KEY (user_id, field_id)
);
CREATE TABLE IF NOT EXISTS roadmap_progress (
  user_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  field_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, field_id, skill_id)
);

CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  description TEXT NOT NULL,
  requirements TEXT[] NOT NULL DEFAULT '{}',
  tags TEXT[] NOT NULL DEFAULT '{}',
  category TEXT NOT NULL DEFAULT 'Other',
  job_type TEXT NOT NULL CHECK (job_type IN ('Full-time','Part-time','Internship','Freelance','Contract')),
  work_mode TEXT NOT NULL DEFAULT 'Remote' CHECK (work_mode IN ('Remote','On-site','Hybrid')),
  salary_min NUMERIC(12,2),
  salary_max NUMERIC(12,2),
  salary_period TEXT NOT NULL DEFAULT 'month' CHECK (salary_period IN ('hour','month','year','project')),
  currency TEXT NOT NULL DEFAULT 'PHP',
  location_label TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','closed')),
  featured_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS jobs_employer_idx ON jobs(employer_id);
CREATE INDEX IF NOT EXISTS jobs_status_idx ON jobs(status);

CREATE TABLE IF NOT EXISTS job_views (
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (job_id, user_id)
);
CREATE TABLE IF NOT EXISTS saved_jobs (
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (job_id, user_id)
);

CREATE TABLE IF NOT EXISTS applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  cover_letter TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted','Under Review','Shortlisted','Accepted','Rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id, student_id)
);
CREATE INDEX IF NOT EXISTS applications_student_idx ON applications(student_id);

CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  employer_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, employer_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id BIGSERIAL PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS messages_conv_idx ON messages(conversation_id, id);

-- Recruitment requests: extend the table from migration 002
ALTER TABLE recruitment_requests
  ADD COLUMN IF NOT EXISTS required_skills TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS requirements TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS preferred_course TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS preferred_year_level TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS work_type TEXT NOT NULL DEFAULT 'Freelance',
  ADD COLUMN IF NOT EXISTS job_type TEXT NOT NULL DEFAULT 'Student-friendly',
  ADD COLUMN IF NOT EXISTS availability TEXT NOT NULL DEFAULT 'Flexible',
  ADD COLUMN IF NOT EXISTS experience_level TEXT NOT NULL DEFAULT 'Beginner / Student-friendly',
  ADD COLUMN IF NOT EXISTS project_type TEXT NOT NULL DEFAULT 'Remote',
  ADD COLUMN IF NOT EXISTS estimated_commitment TEXT NOT NULL DEFAULT 'Part-time',
  ADD COLUMN IF NOT EXISTS certifications_required TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS portfolio_required BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS admin_note TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS recruitment_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id TEXT NOT NULL REFERENCES recruitment_requests(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  match_score INTEGER NOT NULL,
  matched_skills TEXT[] NOT NULL DEFAULT '{}',
  signals TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New','Viewed','Interested','Not Interested','Employer Contacted','Completed','Expired')),
  unread BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  UNIQUE (request_id, student_id)
);

-- Payments: allow featured-job purchases as well as recruitment commissions
ALTER TABLE payments ALTER COLUMN recruitment_request_id DROP NOT NULL;
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'recruitment' CHECK (purpose IN ('recruitment','featured')),
  ADD COLUMN IF NOT EXISTS job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS featured_days INTEGER;

CREATE TABLE IF NOT EXISTS feedback (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT REFERENCES auth_accounts(user_id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
