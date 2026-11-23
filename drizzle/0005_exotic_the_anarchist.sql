CREATE TABLE `incident_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`incident_number` varchar(50) NOT NULL,
	`vehicle_id` int NOT NULL,
	`insurance_id` int,
	`driver_name` text NOT NULL,
	`reported_by` varchar(150) NOT NULL,
	`incident_date` date NOT NULL,
	`incident_time` varchar(20),
	`location` varchar(255) NOT NULL,
	`incident_type` varchar(100) NOT NULL,
	`severity` enum('minor','moderate','severe') NOT NULL DEFAULT 'moderate',
	`description` text NOT NULL,
	`status` enum('for_gsis_approval','under_repair','repaired','closed') NOT NULL DEFAULT 'for_gsis_approval',
	`report_file_id` int,
	`damage_image_id` int,
	`damage_image_2_id` int,
	`gsis_approval_date` date,
	`gsis_fund_amount` varchar(50),
	`gsis_check_or_no` varchar(100),
	`gsis_receipt_file_id` int,
	`gsis_remarks` text,
	`repaired_date` date,
	`repair_shop` varchar(200),
	`repair_cost` varchar(50),
	`repair_invoice_no` varchar(100),
	`repair_receipt_file_id` int,
	`completion_doc_file_id` int,
	`resolution_remarks` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `incident_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `incident_reports_incident_number_unique` UNIQUE(`incident_number`)
);
--> statement-breakpoint
ALTER TABLE `registrations` ADD `emission_file_id` int;--> statement-breakpoint
ALTER TABLE `users` ADD `license_front_image_id` int;--> statement-breakpoint
ALTER TABLE `users` ADD `license_back_image_id` int;--> statement-breakpoint
ALTER TABLE `users` ADD `duty_status` enum('on_duty','standby','on_leave') DEFAULT 'standby' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `leave_purpose` text;--> statement-breakpoint
ALTER TABLE `users` ADD `leave_start_date` date;--> statement-breakpoint
ALTER TABLE `users` ADD `leave_return_date` date;--> statement-breakpoint
ALTER TABLE `users` ADD `employment_type` varchar(100) DEFAULT 'Regular / Plantilla';--> statement-breakpoint
ALTER TABLE `users` ADD `years_of_service` varchar(50);--> statement-breakpoint
ALTER TABLE `users` ADD `assigned_vehicle_id` int;--> statement-breakpoint
ALTER TABLE `users` ADD `medical_status` varchar(100) DEFAULT 'Annual Physical Passed';--> statement-breakpoint
ALTER TABLE `users` ADD `last_active_at` timestamp NULL;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `front_image_id` int;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `front_image_url` text;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `angle_image_id` int;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `angle_image_url` text;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `side_image_id` int;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `side_image_url` text;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `rear_image_id` int;--> statement-breakpoint
ALTER TABLE `vehicles` ADD `rear_image_url` text;--> statement-breakpoint
ALTER TABLE `incident_reports` ADD CONSTRAINT `incident_reports_vehicle_id_vehicles_id_fk` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_reports` ADD CONSTRAINT `incident_reports_insurance_id_insurances_id_fk` FOREIGN KEY (`insurance_id`) REFERENCES `insurances`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_reports` ADD CONSTRAINT `incident_reports_report_file_id_files_id_fk` FOREIGN KEY (`report_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_reports` ADD CONSTRAINT `incident_reports_damage_image_id_files_id_fk` FOREIGN KEY (`damage_image_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_reports` ADD CONSTRAINT `incident_reports_damage_image_2_id_files_id_fk` FOREIGN KEY (`damage_image_2_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_reports` ADD CONSTRAINT `incident_reports_gsis_receipt_file_id_files_id_fk` FOREIGN KEY (`gsis_receipt_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_reports` ADD CONSTRAINT `incident_reports_repair_receipt_file_id_files_id_fk` FOREIGN KEY (`repair_receipt_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_reports` ADD CONSTRAINT `incident_reports_completion_doc_file_id_files_id_fk` FOREIGN KEY (`completion_doc_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_emission_file_id_files_id_fk` FOREIGN KEY (`emission_file_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_license_front_image_id_files_id_fk` FOREIGN KEY (`license_front_image_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_license_back_image_id_files_id_fk` FOREIGN KEY (`license_back_image_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_assigned_vehicle_id_vehicles_id_fk` FOREIGN KEY (`assigned_vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vehicles` ADD CONSTRAINT `vehicles_front_image_id_files_id_fk` FOREIGN KEY (`front_image_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vehicles` ADD CONSTRAINT `vehicles_angle_image_id_files_id_fk` FOREIGN KEY (`angle_image_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vehicles` ADD CONSTRAINT `vehicles_side_image_id_files_id_fk` FOREIGN KEY (`side_image_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vehicles` ADD CONSTRAINT `vehicles_rear_image_id_files_id_fk` FOREIGN KEY (`rear_image_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;