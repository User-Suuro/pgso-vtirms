ALTER TABLE `registrations` ADD `mvisr_no` varchar(100);--> statement-breakpoint
ALTER TABLE `registrations` ADD `mvisr_date_inspected` date;--> statement-breakpoint
ALTER TABLE `registrations` ADD `mvisr_file_id` int;--> statement-breakpoint
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_mvisr_file_id_files_id_fk` FOREIGN KEY (`mvisr_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;
