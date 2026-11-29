ALTER TABLE `registrations` ADD `obligation_request_no` varchar(100);--> statement-breakpoint
ALTER TABLE `registrations` ADD `obr_file_id` int;--> statement-breakpoint
ALTER TABLE `registrations` ADD `quotation_ref_no` varchar(100);--> statement-breakpoint
ALTER TABLE `registrations` ADD `quotation_amount` varchar(50);--> statement-breakpoint
ALTER TABLE `registrations` ADD `quotation_file_id` int;--> statement-breakpoint
ALTER TABLE `registrations` ADD `cheque_release_date` date;--> statement-breakpoint
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_obr_file_id_files_id_fk` FOREIGN KEY (`obr_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_quotation_file_id_files_id_fk` FOREIGN KEY (`quotation_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `insurances` ADD `transmittal_method` enum('physical','digital');--> statement-breakpoint
ALTER TABLE `insurances` ADD `transmittal_date` date;--> statement-breakpoint
ALTER TABLE `insurances` ADD `transmittal_file_id` int;--> statement-breakpoint
ALTER TABLE `insurances` ADD `quotation_ref_no` varchar(100);--> statement-breakpoint
ALTER TABLE `insurances` ADD `quotation_amount` varchar(50);--> statement-breakpoint
ALTER TABLE `insurances` ADD `quotation_file_id` int;--> statement-breakpoint
ALTER TABLE `insurances` ADD `obligation_request_no` varchar(100);--> statement-breakpoint
ALTER TABLE `insurances` ADD `obr_file_id` int;--> statement-breakpoint
ALTER TABLE `insurances` ADD `bank_transfer_ref_no` varchar(100);--> statement-breakpoint
ALTER TABLE `insurances` ADD `bank_transfer_date` date;--> statement-breakpoint
ALTER TABLE `insurances` ADD `bank_transfer_file_id` int;--> statement-breakpoint
ALTER TABLE `insurances` ADD CONSTRAINT `insurances_transmittal_file_id_files_id_fk` FOREIGN KEY (`transmittal_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `insurances` ADD CONSTRAINT `insurances_quotation_file_id_files_id_fk` FOREIGN KEY (`quotation_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `insurances` ADD CONSTRAINT `insurances_obr_file_id_files_id_fk` FOREIGN KEY (`obr_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `insurances` ADD CONSTRAINT `insurances_bank_transfer_file_id_files_id_fk` FOREIGN KEY (`bank_transfer_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `vehicle_activity_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`vehicle_id` int NOT NULL,
	`action_type` enum('created','edited','status_changed','renewal_logged') NOT NULL DEFAULT 'edited',
	`actor_id` int,
	`actor_name` varchar(255) NOT NULL,
	`actor_role` varchar(100) NOT NULL,
	`summary` varchar(255) NOT NULL,
	`details_json` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `vehicle_activity_logs_id` PRIMARY KEY(`id`),
	CONSTRAINT `vehicle_activity_logs_vehicle_id_vehicles_id_fk` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE cascade ON UPDATE no action,
	CONSTRAINT `vehicle_activity_logs_actor_id_users_id_fk` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action
);
