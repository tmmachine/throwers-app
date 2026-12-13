CREATE TABLE `athlete_maxes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`athlete_id` integer NOT NULL,
	`exercise_id` integer NOT NULL,
	`one_rep_max_kg` real NOT NULL,
	`tested_at` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`athlete_id`) REFERENCES `athletes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "athlete_maxes_weight_check" CHECK("athlete_maxes"."one_rep_max_kg" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `athlete_maxes_athlete_exercise_idx` ON `athlete_maxes` (`athlete_id`,`exercise_id`);--> statement-breakpoint
CREATE TABLE `athletes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`sex` text,
	`birth_date` text,
	`body_weight_kg` real,
	`category` text,
	`notes` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `exercises` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`pattern` text,
	`is_unilateral` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `exercises_name_unique` ON `exercises` (`name`);--> statement-breakpoint
CREATE INDEX `exercises_category_idx` ON `exercises` (`category`);--> statement-breakpoint
CREATE TABLE `implements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`discipline` text NOT NULL,
	`weight_kg` real NOT NULL,
	`load_type` text DEFAULT 'entrenamiento' NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT "implements_weight_check" CHECK("implements"."weight_kg" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `implements_identity_idx` ON `implements` (`discipline`,`weight_kg`,`load_type`);--> statement-breakpoint
CREATE TABLE `niggle_reports` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`athlete_id` integer NOT NULL,
	`session_id` integer,
	`date` text NOT NULL,
	`body_area` text NOT NULL,
	`side` text,
	`kind` text NOT NULL,
	`severity` integer NOT NULL,
	`status` text DEFAULT 'activa' NOT NULL,
	`impacts_training` integer DEFAULT false NOT NULL,
	`resolved_at` integer,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`athlete_id`) REFERENCES `athletes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "niggle_reports_severity_check" CHECK("niggle_reports"."severity" between 1 and 10)
);
--> statement-breakpoint
CREATE INDEX `niggle_reports_athlete_date_idx` ON `niggle_reports` (`athlete_id`,`date`);--> statement-breakpoint
CREATE INDEX `niggle_reports_status_idx` ON `niggle_reports` (`status`);--> statement-breakpoint
CREATE TABLE `readiness_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`athlete_id` integer NOT NULL,
	`session_id` integer,
	`date` text NOT NULL,
	`sleep_hours` real,
	`sleep_quality` integer,
	`energy` integer NOT NULL,
	`stress` integer,
	`soreness` integer,
	`body_weight_kg` real,
	`resting_hr` integer,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`athlete_id`) REFERENCES `athletes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "readiness_logs_energy_check" CHECK("readiness_logs"."energy" between 1 and 5),
	CONSTRAINT "readiness_logs_sleep_quality_check" CHECK("readiness_logs"."sleep_quality" is null or "readiness_logs"."sleep_quality" between 1 and 5),
	CONSTRAINT "readiness_logs_stress_check" CHECK("readiness_logs"."stress" is null or "readiness_logs"."stress" between 1 and 5),
	CONSTRAINT "readiness_logs_soreness_check" CHECK("readiness_logs"."soreness" is null or "readiness_logs"."soreness" between 1 and 5)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `readiness_logs_session_idx` ON `readiness_logs` (`session_id`);--> statement-breakpoint
CREATE INDEX `readiness_logs_athlete_date_idx` ON `readiness_logs` (`athlete_id`,`date`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`athlete_id` integer NOT NULL,
	`date` text NOT NULL,
	`start_time` text,
	`duration_min` integer,
	`status` text DEFAULT 'planificada' NOT NULL,
	`type` text DEFAULT 'mixta' NOT NULL,
	`phase` text,
	`week` integer,
	`location` text,
	`focus` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`athlete_id`) REFERENCES `athletes`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "sessions_status_check" CHECK("sessions"."status" in ('planificada','completada','cancelada')),
	CONSTRAINT "sessions_type_check" CHECK("sessions"."type" in ('lanzamientos','fuerza','mixta','test','competencia','recuperacion'))
);
--> statement-breakpoint
CREATE INDEX `sessions_athlete_date_idx` ON `sessions` (`athlete_id`,`date`);--> statement-breakpoint
CREATE INDEX `sessions_date_idx` ON `sessions` (`date`);--> statement-breakpoint
CREATE TABLE `strength_blocks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`exercise_id` integer NOT NULL,
	`sets` integer NOT NULL,
	`reps` integer NOT NULL,
	`load_mode` text DEFAULT 'kg' NOT NULL,
	`target_percent` real,
	`weight_kg` real,
	`rpe` real,
	`rest_sec` integer,
	`tempo` text,
	`notes` text,
	`order_index` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "strength_blocks_sets_check" CHECK("strength_blocks"."sets" > 0),
	CONSTRAINT "strength_blocks_reps_check" CHECK("strength_blocks"."reps" > 0),
	CONSTRAINT "strength_blocks_percent_check" CHECK("strength_blocks"."target_percent" is null or ("strength_blocks"."target_percent" > 0 and "strength_blocks"."target_percent" <= 100)),
	CONSTRAINT "strength_blocks_weight_check" CHECK("strength_blocks"."weight_kg" is null or "strength_blocks"."weight_kg" >= 0),
	CONSTRAINT "strength_blocks_rpe_check" CHECK("strength_blocks"."rpe" is null or ("strength_blocks"."rpe" >= 1 and "strength_blocks"."rpe" <= 10))
);
--> statement-breakpoint
CREATE INDEX `strength_blocks_session_idx` ON `strength_blocks` (`session_id`);--> statement-breakpoint
CREATE INDEX `strength_blocks_exercise_idx` ON `strength_blocks` (`exercise_id`);--> statement-breakpoint
CREATE TABLE `throw_blocks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`implement_id` integer NOT NULL,
	`technique` text NOT NULL,
	`attempts` integer NOT NULL,
	`fouls` integer DEFAULT 0 NOT NULL,
	`best_mark_m` real,
	`avg_mark_m` real,
	`best_attempt_no` integer,
	`rpe` real,
	`notes` text,
	`order_index` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`implement_id`) REFERENCES `implements`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "throw_blocks_attempts_check" CHECK("throw_blocks"."attempts" > 0),
	CONSTRAINT "throw_blocks_fouls_check" CHECK("throw_blocks"."fouls" >= 0),
	CONSTRAINT "throw_blocks_marks_check" CHECK("throw_blocks"."best_mark_m" is null or "throw_blocks"."best_mark_m" >= 0),
	CONSTRAINT "throw_blocks_rpe_check" CHECK("throw_blocks"."rpe" is null or ("throw_blocks"."rpe" >= 1 and "throw_blocks"."rpe" <= 10))
);
--> statement-breakpoint
CREATE INDEX `throw_blocks_session_idx` ON `throw_blocks` (`session_id`);--> statement-breakpoint
CREATE INDEX `throw_blocks_implement_idx` ON `throw_blocks` (`implement_id`);