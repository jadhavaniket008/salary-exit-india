-- Rollback for 0002_survey. DESTROYS every anonymous contribution.
-- Take a database backup first. Payment tables are left in place.

DROP TABLE survey_contributions;
