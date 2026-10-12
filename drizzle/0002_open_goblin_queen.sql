CREATE TABLE `files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`file_type` enum('images','documents') NOT NULL,
	`relative_path` varchar(500) NOT NULL,
	`original_filename` varchar(255) NOT NULL,
	`mime_type` varchar(100) NOT NULL,
	`size_bytes` int NOT NULL,
	`sha256` varchar(64) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `vehicles` ADD `image_id` int;--> statement-breakpoint
ALTER TABLE `vehicles` ADD CONSTRAINT `vehicles_image_id_files_id_fk` FOREIGN KEY (`image_id`) REFERENCES `files`(`id`) ON DELETE set null ON UPDATE no action;