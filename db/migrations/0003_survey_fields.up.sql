-- 0003 survey fields: optional age, city, job-switch hike, quarter and pay-component bands.
-- Still no name, employer, PAN, Aadhaar, date of birth, IP or user agent on the contribution row.
-- Rollback: 0003_survey_fields.down.sql

ALTER TABLE survey_contributions
  ADD COLUMN IF NOT EXISTS fixed_pay_band text NOT NULL DEFAULT 'under-3L',
  ADD COLUMN IF NOT EXISTS variable_pay_band text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT 'not-reported',
  ADD COLUMN IF NOT EXISTS age_band text NOT NULL DEFAULT 'not-reported',
  ADD COLUMN IF NOT EXISTS job_switch_hike_band text NOT NULL DEFAULT 'not-reported',
  ADD COLUMN IF NOT EXISTS submission_quarter text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS submission_nonce_hash text;

CREATE UNIQUE INDEX IF NOT EXISTS survey_contributions_nonce
  ON survey_contributions (submission_nonce_hash)
  WHERE submission_nonce_hash IS NOT NULL;
