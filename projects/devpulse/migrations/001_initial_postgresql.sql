-- DevPulse PostgreSQL 15+ Initial Schema Migration
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  organization VARCHAR(140) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS monitored_endpoints (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  url TEXT NOT NULL,
  method VARCHAR(8) NOT NULL DEFAULT 'GET' CHECK (method IN ('GET', 'HEAD')),
  interval_seconds INTEGER NOT NULL DEFAULT 30 CHECK (interval_seconds BETWEEN 10 AND 3600),
  expected_status SMALLINT NOT NULL DEFAULT 200,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  current_status VARCHAR(16) NOT NULL DEFAULT 'unknown' CHECK (current_status IN ('up', 'down', 'unknown')),
  last_status_code SMALLINT,
  last_latency_ms INTEGER,
  last_checked_at TIMESTAMPTZ,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_endpoints_user ON monitored_endpoints(user_id);

CREATE TABLE IF NOT EXISTS check_results (
  id BIGSERIAL PRIMARY KEY,
  endpoint_id INTEGER NOT NULL REFERENCES monitored_endpoints(id) ON DELETE CASCADE,
  status_code SMALLINT,
  response_time_ms INTEGER NOT NULL,
  is_up BOOLEAN NOT NULL,
  error_message TEXT,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_checks_endpoint_time ON check_results(endpoint_id, checked_at DESC);

CREATE TABLE IF NOT EXISTS incidents (
  id BIGSERIAL PRIMARY KEY,
  endpoint_id INTEGER NOT NULL REFERENCES monitored_endpoints(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  failure_reason TEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved'))
);

CREATE INDEX IF NOT EXISTS idx_incidents_endpoint_status ON incidents(endpoint_id, status);
