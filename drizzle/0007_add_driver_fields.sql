ALTER TABLE `users`
  ADD `license_front_image_id` int,
  ADD `license_back_image_id` int,
  ADD `duty_status` enum('on_duty','standby','on_leave') NOT NULL DEFAULT 'standby',
  ADD `leave_purpose` text,
  ADD `leave_start_date` date,
  ADD `leave_return_date` date,
  ADD `employment_type` varchar(100) DEFAULT 'Regular / Plantilla',
  ADD `years_of_service` varchar(50),
  ADD `assigned_vehicle_id` int,
  ADD `medical_status` varchar(100) DEFAULT 'Annual Physical Passed';

ALTER TABLE `users` ADD CONSTRAINT `users_license_front_image_id_files_id_fk` FOREIGN KEY (`license_front_image_id`) REFERENCES `files`(`id`) ON DELETE set null;
ALTER TABLE `users` ADD CONSTRAINT `users_license_back_image_id_files_id_fk` FOREIGN KEY (`license_back_image_id`) REFERENCES `files`(`id`) ON DELETE set null;
ALTER TABLE `users` ADD CONSTRAINT `users_assigned_vehicle_id_vehicles_id_fk` FOREIGN KEY (`assigned_vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE set null;
