CREATE TABLE `site_accounts` (
  `owner_id` text PRIMARY KEY NOT NULL,
  `username` text NOT NULL,
  `display_name` text NOT NULL,
  `password_hash` text NOT NULL,
  `password_salt` text NOT NULL,
  `recovery_hash` text NOT NULL,
  `password_epoch` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `site_sessions` (
  `token_hash` text PRIMARY KEY NOT NULL,
  `owner_id` text NOT NULL,
  `password_epoch` integer NOT NULL,
  `expires_at` integer NOT NULL,
  FOREIGN KEY (`owner_id`) REFERENCES `site_accounts`(`owner_id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `site_sessions_owner` ON `site_sessions` (`owner_id`, `expires_at`);
--> statement-breakpoint
CREATE TABLE `site_auth_attempts` (
  `owner_id` text PRIMARY KEY NOT NULL,
  `attempts` integer NOT NULL,
  `window_until` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `site_learning` (
  `owner_id` text PRIMARY KEY NOT NULL,
  `revision` integer NOT NULL,
  `state` text NOT NULL,
  FOREIGN KEY (`owner_id`) REFERENCES `site_accounts`(`owner_id`) ON DELETE CASCADE
);
