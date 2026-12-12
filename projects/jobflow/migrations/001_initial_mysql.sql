-- JobFlow MySQL 8.0+ Initial Schema Migration
CREATE DATABASE IF NOT EXISTS jobflow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE jobflow;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('employer', 'applicant') NOT NULL,
  company_name VARCHAR(140) NOT NULL DEFAULT '',
  headline VARCHAR(180) NOT NULL DEFAULT '',
  location VARCHAR(120) NOT NULL DEFAULT '',
  bio TEXT NOT NULL,
  skills VARCHAR(400) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employer_id INT NOT NULL,
  title VARCHAR(160) NOT NULL,
  department VARCHAR(100) NOT NULL DEFAULT 'Engineering',
  location VARCHAR(120) NOT NULL,
  work_type ENUM('Remote', 'Hybrid', 'On-site') NOT NULL DEFAULT 'Remote',
  employment_type ENUM('Full-time', 'Part-time', 'Contract', 'Internship') NOT NULL DEFAULT 'Full-time',
  salary_range VARCHAR(100) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  requirements TEXT NOT NULL,
  status ENUM('open', 'closed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_jobs_employer FOREIGN KEY (employer_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_jobs_status_created (status, created_at DESC),
  INDEX idx_jobs_employer (employer_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  job_id INT NOT NULL,
  applicant_id INT NOT NULL,
  cover_note TEXT NOT NULL,
  portfolio_url VARCHAR(255) NOT NULL DEFAULT '',
  status ENUM('pending', 'accepted', 'rejected') NOT NULL DEFAULT 'pending',
  reviewer_note TEXT NOT NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_apps_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
  CONSTRAINT fk_apps_applicant FOREIGN KEY (applicant_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT uq_job_applicant UNIQUE (job_id, applicant_id),
  INDEX idx_apps_status (status)
) ENGINE=InnoDB;
