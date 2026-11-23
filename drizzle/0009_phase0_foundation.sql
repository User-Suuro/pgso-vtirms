ALTER TABLE `users`
  MODIFY COLUMN `role` enum('admin','ro','ttp','irp','driver','go') NOT NULL DEFAULT 'ro',
  ADD COLUMN `is_driver` boolean NOT NULL DEFAULT false,
  ADD COLUMN `is_office_head` boolean NOT NULL DEFAULT false,
  ADD COLUMN `signature_image_id` int;

ALTER TABLE `users`
  ADD CONSTRAINT `users_signature_image_id_files_id_fk`
  FOREIGN KEY (`signature_image_id`) REFERENCES `files`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS `office_head_delegations` (
  `id` int AUTO_INCREMENT NOT NULL,
  `office_id` int NOT NULL,
  `delegated_by_user_id` int NOT NULL,
  `oic_user_id` int NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `reason` varchar(120) NOT NULL,
  `status` enum('scheduled','active','completed','revoked') NOT NULL DEFAULT 'scheduled',
  `revoked_at` timestamp NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `office_head_delegations_id` PRIMARY KEY(`id`),
  CONSTRAINT `office_head_delegations_office_id_offices_id_fk` FOREIGN KEY (`office_id`) REFERENCES `offices`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `office_head_delegations_delegated_by_user_id_users_id_fk` FOREIGN KEY (`delegated_by_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `office_head_delegations_oic_user_id_users_id_fk` FOREIGN KEY (`oic_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION
);

ALTER TABLE `vehicles`
  MODIFY COLUMN `status` enum('compliant_active','expiring_soon','under_repair','exempt_active','inactive','unserviceable','condemned') NOT NULL DEFAULT 'compliant_active',
  ADD COLUMN `tank_capacity_liters` varchar(20) NOT NULL DEFAULT '0.0';

ALTER TABLE `trip_requests`
  ADD COLUMN `tracking_slip_no` varchar(100),
  ADD COLUMN `approval_mode` enum('digital','paper') NOT NULL DEFAULT 'digital',
  ADD COLUMN `is_civilian_lending` boolean NOT NULL DEFAULT false,
  ADD COLUMN `go_endorsement_memo_file_id` int,
  ADD COLUMN `office_head_approved_by_id` int,
  ADD COLUMN `office_head_approved_at` timestamp NULL,
  ADD COLUMN `executive_approved_by_id` int,
  ADD COLUMN `executive_approved_by_title` varchar(120),
  ADD COLUMN `executive_approved_at` timestamp NULL;

ALTER TABLE `trip_requests`
  ADD CONSTRAINT `trip_requests_go_endorsement_memo_file_id_files_id_fk` FOREIGN KEY (`go_endorsement_memo_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  ADD CONSTRAINT `trip_requests_office_head_approved_by_id_users_id_fk` FOREIGN KEY (`office_head_approved_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  ADD CONSTRAINT `trip_requests_executive_approved_by_id_users_id_fk` FOREIGN KEY (`executive_approved_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE `trip_tickets`
  ADD COLUMN `office_id` int,
  ADD COLUMN `ticket_year` int NOT NULL DEFAULT 2026,
  ADD COLUMN `continuation_of_ticket_id` int,
  ADD COLUMN `is_emergency` boolean NOT NULL DEFAULT false,
  ADD COLUMN `emergency_overdue_at` timestamp NULL,
  ADD COLUMN `signed_copy_received_at` timestamp NULL,
  ADD COLUMN `physical_ticket_file_id` int;

ALTER TABLE `trip_tickets`
  DROP INDEX `trip_ticket_number`,
  ADD UNIQUE INDEX `uq_trip_ticket_office_year_num` (`office_id`, `trip_ticket_number`, `ticket_year`),
  ADD CONSTRAINT `trip_tickets_office_id_offices_id_fk` FOREIGN KEY (`office_id`) REFERENCES `offices`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  ADD CONSTRAINT `trip_tickets_physical_ticket_file_id_files_id_fk` FOREIGN KEY (`physical_ticket_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE `ris_issuances`
  ADD COLUMN `ris_sequence_no` int NULL,
  ADD COLUMN `issued_by_user_id` int NULL;

ALTER TABLE `ris_issuances`
  ADD CONSTRAINT `ris_issuances_ris_sequence_no_unique` UNIQUE (`ris_sequence_no`),
  ADD CONSTRAINT `ris_issuances_issued_by_user_id_users_id_fk` FOREIGN KEY (`issued_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE `trip_liquidations`
  ADD COLUMN `fuel_variance_percent` varchar(20),
  ADD COLUMN `driver_rating_overall` int,
  ADD COLUMN `driver_rating_punctuality` int,
  ADD COLUMN `driver_rating_safety` int,
  ADD COLUMN `driver_rating_professionalism` int,
  ADD COLUMN `driver_rating_remarks` text;
