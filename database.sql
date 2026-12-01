-- Run this once in HeidiSQL (File > Run SQL file, or paste in the Query tab and press F9).
CREATE DATABASE IF NOT EXISTS equipment_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE equipment_db;

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  school_id     VARCHAR(50)  NOT NULL DEFAULT '',
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('student','admin') NOT NULL DEFAULT 'student',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS equipment (
  equip_key   VARCHAR(30)  NOT NULL PRIMARY KEY,   -- laptop, projector, camera ...
  name        VARCHAR(80)  NOT NULL,
  total_stock INT UNSIGNED NOT NULL DEFAULT 0      -- units owned; "left" = total - approved (not yet returned)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS requests (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED NOT NULL,
  equip_key    VARCHAR(30)  NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  student_id   VARCHAR(50)  NOT NULL DEFAULT '',
  email        VARCHAR(150) NOT NULL,
  borrow_date  DATE NOT NULL,
  return_date  DATE NOT NULL,
  purpose      TEXT NOT NULL,
  status       ENUM('Pending','Approved','Rejected','Returned') NOT NULL DEFAULT 'Pending',
  returned_on  DATE NULL,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)   REFERENCES users(id),
  FOREIGN KEY (equip_key) REFERENCES equipment(equip_key)
) ENGINE=InnoDB;

INSERT IGNORE INTO equipment (equip_key, name, total_stock) VALUES
  ('laptop','Laptop',5), ('projector','Projector',3), ('camera','Digital Camera',5),
  ('printer','Printer',3), ('karaoke','Speaker & Microphones',2),
  ('whiteboard','Mobile Whiteboard',4), ('power-strip','Extension Power Strip',6);

-- Demo administrator: admin@school.edu / admin123  (change the password later!)
INSERT IGNORE INTO users (full_name, email, school_id, password_hash, role)
VALUES ('Administrator','admin@school.edu','ADMIN','$2y$10$jjNy4PcxWh/TYxYVIfh9zuhI2/2LtCUxi1Bs2Kc4LXTIC9wC73vnW','admin');
