CREATE TABLE `insurances` (
	`id` int AUTO_INCREMENT NOT NULL,
	`vehicle_id` int NOT NULL,
	`policy_no` varchar(100) NOT NULL,
	`coc_no` varchar(100),
	`gsis_or_no` varchar(100),
	`check_no` varchar(100),
	`gsis_amount` varchar(50),
	`date_insured` date,
	`expiry_date` date,
	`status` enum('valid','expiring_soon','expired','one_time_initial') NOT NULL DEFAULT 'valid',
	`remarks` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `insurances_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `registrations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`vehicle_id` int NOT NULL,
	`registration_or_no` varchar(100) NOT NULL,
	`cr_no` varchar(100),
	`mv_file_no` varchar(100),
	`emission_or_no` varchar(100),
	`check_no` varchar(100),
	`lto_amount` varchar(50),
	`date_registered` date,
	`expiry_date` date,
	`status` enum('valid','expiring_soon','expired','exempt_perpetual') NOT NULL DEFAULT 'valid',
	`remarks` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `registrations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vehicles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`plate_no` varchar(50) NOT NULL,
	`chassis_no` varchar(100) NOT NULL,
	`engine_no` varchar(100) NOT NULL,
	`brand` varchar(100) NOT NULL,
	`model` varchar(100) NOT NULL,
	`year_model` varchar(10) NOT NULL,
	`vehicle_type` varchar(100) NOT NULL,
	`fuel_type` varchar(50) NOT NULL DEFAULT 'Diesel',
	`color` varchar(50),
	`office_id` int,
	`assigned_office` varchar(255) NOT NULL,
	`ownership_type` enum('pgcn_owned','donated','leased') NOT NULL DEFAULT 'pgcn_owned',
	`status` enum('compliant_active','expiring_soon','under_repair','exempt_active','inactive') NOT NULL DEFAULT 'compliant_active',
	`odometer_km` int NOT NULL DEFAULT 0,
	`fuel_balance_liters` varchar(20) NOT NULL DEFAULT '0.0',
	`image_url` text,
	`date_acquired` date,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vehicles_id` PRIMARY KEY(`id`),
	CONSTRAINT `vehicles_plate_no_unique` UNIQUE(`plate_no`),
	CONSTRAINT `vehicles_chassis_no_unique` UNIQUE(`chassis_no`)
);
--> statement-breakpoint
ALTER TABLE `insurances` ADD CONSTRAINT `insurances_vehicle_id_vehicles_id_fk` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_vehicle_id_vehicles_id_fk` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vehicles` ADD CONSTRAINT `vehicles_office_id_offices_id_fk` FOREIGN KEY (`office_id`) REFERENCES `offices`(`id`) ON DELETE set null ON UPDATE no action;