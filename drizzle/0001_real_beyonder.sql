DELETE FROM readiness_logs
WHERE session_id IS NULL
  AND id NOT IN (
    SELECT MAX(id)
    FROM readiness_logs
    WHERE session_id IS NULL
    GROUP BY athlete_id, date
  );
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `readiness_logs_athlete_date_null_session_idx` ON `readiness_logs` (`athlete_id`,`date`) WHERE "readiness_logs"."session_id" is null;
