CREATE TABLE `offices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`office_name` varchar(255) NOT NULL,
	`short_code` varchar(50),
	`contact_person` varchar(255),
	`contact_number` varchar(50),
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `offices_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employee_id` varchar(50) NOT NULL,
	`full_name` varchar(255) NOT NULL,
	`email` varchar(255) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`contact_number` varchar(50),
	`office_id` int,
	`capitol_office` varchar(255) NOT NULL,
	`position` varchar(100),
	`role` enum('admin','ro','ttp','irp','driver') NOT NULL DEFAULT 'ro',
	`license_no` varchar(50),
	`license_type` varchar(50),
	`license_expiry` date,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_employee_id_unique` UNIQUE(`employee_id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_office_id_offices_id_fk` FOREIGN KEY (`office_id`) REFERENCES `offices`(`id`) ON DELETE set null ON UPDATE no action;