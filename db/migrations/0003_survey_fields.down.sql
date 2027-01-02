-- Rollback for 0003_survey_fields. Drops the added columns only.

DROP INDEX IF EXISTS survey_contributions_nonce;

ALTER TABLE survey_contributions
  DROP COLUMN IF EXISTS fixed_pay_band,
  DROP COLUMN IF EXISTS variable_pay_band,
  DROP COLUMN IF EXISTS city,
  DROP COLUMN IF EXISTS age_band,
  DROP COLUMN IF EXISTS job_switch_hike_band,
  DROP COLUMN IF EXISTS submission_quarter,
  DROP COLUMN IF EXISTS submission_nonce_hash;
