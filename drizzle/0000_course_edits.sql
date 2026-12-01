CREATE TABLE `course_edits` (
  `owner_id` text NOT NULL,
  `course_id` text NOT NULL,
  `payload` text NOT NULL,
  `revision` integer NOT NULL,
  PRIMARY KEY (`owner_id`, `course_id`)
);
