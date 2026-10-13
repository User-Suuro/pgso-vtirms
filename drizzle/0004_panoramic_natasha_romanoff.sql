CREATE TABLE `system_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`setting_key` varchar(100) NOT NULL,
	`value` text NOT NULL,
	`description` text,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `system_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `system_settings_setting_key_unique` UNIQUE(`setting_key`)
);
--> statement-breakpoint
ALTER TABLE `insurances` MODIFY COLUMN `policy_no` varchar(100);--> statement-breakpoint
ALTER TABLE `registrations` MODIFY COLUMN `registration_or_no` varchar(100);--> statement-breakpoint
ALTER TABLE `insurances` ADD `disbursement_voucher_no` varchar(100);--> statement-breakpoint
ALTER TABLE `insurances` ADD `policy_file_id` int;--> statement-breakpoint
ALTER TABLE `insurances` ADD `receipt_file_id` int;--> statement-breakpoint
ALTER TABLE `insurances` ADD `voucher_file_id` int;--> statement-breakpoint
ALTER TABLE `insurances` ADD `document_status` enum('pending_documents','complete') DEFAULT 'complete' NOT NULL;--> statement-breakpoint
ALTER TABLE `registrations` ADD `disbursement_voucher_no` varchar(100);--> statement-breakpoint
ALTER TABLE `registrations` ADD `receipt_file_id` int;--> statement-breakpoint
ALTER TABLE `registrations` ADD `cr_file_id` int;--> statement-breakpoint
ALTER TABLE `registrations` ADD `voucher_file_id` int;--> statement-breakpoint
ALTER TABLE `registrations` ADD `document_status` enum('pending_documents','complete') DEFAULT 'complete' NOT NULL;--> statement-breakpoint
ALTER TABLE `insurances` ADD CONSTRAINT `insurances_policy_file_id_files_id_fk` FOREIGN KEY (`policy_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `insurances` ADD CONSTRAINT `insurances_receipt_file_id_files_id_fk` FOREIGN KEY (`receipt_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `insurances` ADD CONSTRAINT `insurances_voucher_file_id_files_id_fk` FOREIGN KEY (`voucher_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_receipt_file_id_files_id_fk` FOREIGN KEY (`receipt_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_cr_file_id_files_id_fk` FOREIGN KEY (`cr_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_voucher_file_id_files_id_fk` FOREIGN KEY (`voucher_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;