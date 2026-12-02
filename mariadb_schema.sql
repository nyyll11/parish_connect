-- =====================================================
-- PARISH CONNECT: MARIADB DATABASE SCHEMA
-- Import into MariaDB / phpMyAdmin (XAMPP) or let the backend auto-initialize.
-- =====================================================

CREATE DATABASE IF NOT EXISTS `parish_connect`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `parish_connect`;

-- 1. Profiles (Users & Roles)
CREATE TABLE IF NOT EXISTS `profiles` (
  `id` CHAR(36) NOT NULL PRIMARY KEY,
  `first_name` VARCHAR(120) NOT NULL DEFAULT '',
  `last_name` VARCHAR(120) NOT NULL DEFAULT '',
  `email` VARCHAR(255) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('parishioner', 'priest', 'server', 'admin') NOT NULL DEFAULT 'parishioner',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Parish Services
CREATE TABLE IF NOT EXISTS `services` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `image_url` TEXT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Service Requests & Visit Assignments
CREATE TABLE IF NOT EXISTS `requests` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `user_id` CHAR(36) NOT NULL,
  `service_id` BIGINT NOT NULL,
  `preferred_date` VARCHAR(20) NOT NULL,
  `preferred_time` VARCHAR(20) NULL,
  `notes` TEXT NULL,
  `status` ENUM('active', 'completed') NOT NULL DEFAULT 'active',
  `location_lat` DOUBLE NULL,
  `location_lng` DOUBLE NULL,
  `location_address` TEXT NULL,
  `assigned_priest_id` CHAR(36) NULL,
  `assigned_server_id` CHAR(36) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_requests_user` FOREIGN KEY (`user_id`) REFERENCES `profiles`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_requests_service` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_requests_priest` FOREIGN KEY (`assigned_priest_id`) REFERENCES `profiles`(`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_requests_server` FOREIGN KEY (`assigned_server_id`) REFERENCES `profiles`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Direct Messages
CREATE TABLE IF NOT EXISTS `messages` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `user_id` CHAR(36) NOT NULL,
  `sender_id` CHAR(36) NOT NULL,
  `body` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_messages_user` FOREIGN KEY (`user_id`) REFERENCES `profiles`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_messages_sender` FOREIGN KEY (`sender_id`) REFERENCES `profiles`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Service Availability Blocks (Closed dates / time slots)
CREATE TABLE IF NOT EXISTS `service_blocks` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `service_id` BIGINT NULL,
  `block_date` VARCHAR(20) NOT NULL,
  `block_time` VARCHAR(20) NULL,
  `reason` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_blocks_service` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Starting Services (only inserts if table is empty)
INSERT INTO `services` (`name`, `description`, `sort_order`, `active`)
SELECT * FROM (
  SELECT 'Baptism' AS name, 'Request a baptism schedule.' AS description, 1 AS sort_order, 1 AS active
  UNION ALL SELECT 'Mass Intention', 'Offer a mass for a person or intention.', 2, 1
  UNION ALL SELECT 'Candles', 'Request a candle offering.', 3, 1
  UNION ALL SELECT 'Wedding', 'Request a wedding schedule.', 4, 1
  UNION ALL SELECT 'House Blessing', 'Request a priest to bless your home.', 5, 1
  UNION ALL SELECT 'Funeral Mass', 'Request a funeral mass.', 6, 1
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM `services` LIMIT 1);

-- =====================================================
-- MAKE YOURSELF ADMIN (after signing up in the app):
-- UPDATE `parish_connect`.`profiles` SET `role` = 'admin' WHERE `email` = 'your-email@example.com';
-- =====================================================
