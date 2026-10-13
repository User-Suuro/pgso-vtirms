ALTER TABLE `offices` ADD `logo_id` int;--> statement-breakpoint
ALTER TABLE `offices` ADD `logo_url` text;--> statement-breakpoint
ALTER TABLE `offices` ADD CONSTRAINT `offices_logo_id_files_id_fk` FOREIGN KEY (`logo_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;