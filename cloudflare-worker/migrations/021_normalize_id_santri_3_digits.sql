-- Normalize legacy IDs such as 25.04.0001 to 25.04.001.
-- Leave non-standard year/code formats and sequence values above 999 unchanged.
UPDATE students
SET id_santri = substr(id_santri, 1, 6)
  || printf('%03d', CAST(substr(id_santri, 7, 4) AS INTEGER))
WHERE id_santri GLOB '[0-9][0-9].[0-9][0-9].[0-9][0-9][0-9][0-9]'
  AND CAST(substr(id_santri, 7, 4) AS INTEGER) BETWEEN 1 AND 999;