\set ON_ERROR_STOP on
BEGIN;
-- The operator supplies one independently recorded UUID. Replaying a deletion is safe.
WITH removed AS (
  DELETE FROM viewers WHERE erasure_id = :'erasure_id'::uuid RETURNING username
), names AS (
  SELECT encode(sha256(convert_to(username,'UTF8')),'hex') AS digest FROM removed
), cleared AS (
  DELETE FROM auth_limits USING names
  WHERE bucket IN ('register:' || digest, 'login:' || digest)
)
SELECT count(*) AS viewers_removed FROM removed;
COMMIT;
