-- 0002 survey: anonymous salary contributions. Bands and categories only.
-- Exact pay, names, employers, PAN, Aadhaar, date of birth, IP and user agent are never stored.
-- Rollback: 0002_survey.down.sql (destructive). Does not drop payment tables.

CREATE TABLE survey_contributions (
  id                      text        PRIMARY KEY CHECK (id ~ '^sv_[0-9a-f]{32}$'),
  survey_version          text        NOT NULL CHECK (survey_version = '1'),
  consent_version         text        NOT NULL,
  salary_band             text        NOT NULL,
  variable_share_band     text        NOT NULL,
  experience_band         text        NOT NULL,
  industry                text        NOT NULL,
  role                    text        NOT NULL,
  region                  text        NOT NULL,
  work_arrangement        text        NOT NULL,
  hike_band               text        NOT NULL,
  collected_month         date        NOT NULL,
  expires_at              timestamptz NOT NULL,
  withdrawal_token_hash   text        NOT NULL UNIQUE CHECK (length(withdrawal_token_hash) = 64),
  review_state            text        NOT NULL CHECK (review_state IN ('pending', 'approved', 'quarantined', 'rejected')),
  created_at              timestamptz NOT NULL
);

CREATE INDEX survey_contributions_publish
  ON survey_contributions (review_state, expires_at);
