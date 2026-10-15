ALTER TABLE `registrations` ADD `emission_file_id` int;--> statement-breakpoint
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_emission_file_id_files_id_fk` FOREIGN KEY (`emission_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;
