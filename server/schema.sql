CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_salt BLOB NOT NULL,
  password_hash BLOB NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS insurance_companies (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  normalized_name TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY,
  owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  external_customer_id TEXT NOT NULL,
  group_key TEXT NOT NULL,
  is_zero_customer_id INTEGER NOT NULL CHECK (is_zero_customer_id IN (0, 1)),
  insured_name TEXT NOT NULL,
  normalized_insured_name TEXT NOT NULL,
  mobile TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (owner_user_id, group_key)
);

CREATE TABLE IF NOT EXISTS excel_import_history (
  id INTEGER PRIMARY KEY,
  owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  sheet_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('processing', 'completed', 'failed')),
  imported_at TEXT NOT NULL,
  total_raw_rows INTEGER NOT NULL DEFAULT 0,
  valid_record_count INTEGER NOT NULL DEFAULT 0,
  distinct_policy_count INTEGER NOT NULL DEFAULT 0,
  distinct_customer_count INTEGER NOT NULL DEFAULT 0,
  inserted_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  missing_columns_json TEXT NOT NULL DEFAULT '[]',
  extra_columns_json TEXT NOT NULL DEFAULT '[]',
  issues_json TEXT NOT NULL DEFAULT '[]',
  preview_rows_json TEXT NOT NULL DEFAULT '[]',
  error_message TEXT
);

CREATE TABLE IF NOT EXISTS policies (
  id INTEGER PRIMARY KEY,
  owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  insurance_company_id INTEGER REFERENCES insurance_companies(id) ON DELETE RESTRICT,
  created_import_id INTEGER NOT NULL REFERENCES excel_import_history(id) ON DELETE RESTRICT,
  last_import_id INTEGER NOT NULL REFERENCES excel_import_history(id) ON DELETE RESTRICT,
  dedupe_key TEXT NOT NULL,
  source_row_number INTEGER NOT NULL CHECK (source_row_number > 0),
  location TEXT NOT NULL DEFAULT '',
  raw_task_type TEXT NOT NULL DEFAULT '',
  task_type TEXT NOT NULL DEFAULT '',
  external_customer_id TEXT NOT NULL DEFAULT '',
  is_zero_customer_id INTEGER NOT NULL CHECK (is_zero_customer_id IN (0, 1)),
  raw_insured_name TEXT NOT NULL DEFAULT '',
  insured_name TEXT NOT NULL DEFAULT '',
  normalized_insured_name TEXT NOT NULL DEFAULT '',
  inception_date_display TEXT NOT NULL DEFAULT '',
  inception_date_iso TEXT,
  expiry_date_display TEXT NOT NULL DEFAULT '',
  expiry_date_iso TEXT,
  mobile TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  previous_insurance_company TEXT NOT NULL DEFAULT '',
  raw_insurance_company TEXT NOT NULL DEFAULT '',
  insurance_company TEXT NOT NULL DEFAULT '',
  raw_line_of_business TEXT NOT NULL DEFAULT '',
  line_of_business TEXT NOT NULL DEFAULT '',
  raw_policy_no TEXT NOT NULL DEFAULT '',
  policy_no TEXT NOT NULL DEFAULT '',
  policy_no_normalized TEXT NOT NULL DEFAULT '',
  is_valid_policy_no INTEGER NOT NULL CHECK (is_valid_policy_no IN (0, 1)),
  policy_name TEXT NOT NULL DEFAULT '',
  total_sum_insured REAL,
  net_premium REAL NOT NULL DEFAULT 0,
  gross_premium REAL NOT NULL DEFAULT 0,
  target_premium REAL,
  difference_amount REAL,
  total_source REAL NOT NULL DEFAULT 0,
  payout_percent REAL NOT NULL DEFAULT 0,
  payout_amount REAL NOT NULL DEFAULT 0,
  posp_percent REAL NOT NULL DEFAULT 0,
  posp_amount REAL NOT NULL DEFAULT 0,
  payment_mode TEXT NOT NULL DEFAULT '',
  cheque_no TEXT NOT NULL DEFAULT '',
  bank_name TEXT NOT NULL DEFAULT '',
  bqp TEXT NOT NULL DEFAULT '',
  posp TEXT NOT NULL DEFAULT '',
  remarks TEXT NOT NULL DEFAULT '',
  booking_month TEXT NOT NULL DEFAULT '',
  expiry_month TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT '',
  created_on TEXT NOT NULL DEFAULT '',
  checked_by TEXT NOT NULL DEFAULT '',
  checked_on TEXT NOT NULL DEFAULT '',
  validation_warnings_json TEXT NOT NULL DEFAULT '[]',
  imported_at TEXT NOT NULL,
  UNIQUE (owner_user_id, dedupe_key)
);

CREATE UNIQUE INDEX IF NOT EXISTS policies_valid_number_unique
  ON policies(owner_user_id, policy_no_normalized)
  WHERE is_valid_policy_no = 1;
CREATE INDEX IF NOT EXISTS customers_owner_name_idx
  ON customers(owner_user_id, normalized_insured_name);
CREATE INDEX IF NOT EXISTS customers_owner_mobile_idx
  ON customers(owner_user_id, mobile);
CREATE INDEX IF NOT EXISTS customers_owner_email_idx
  ON customers(owner_user_id, email);
CREATE INDEX IF NOT EXISTS policies_owner_customer_idx
  ON policies(owner_user_id, customer_id);
CREATE INDEX IF NOT EXISTS policies_owner_company_idx
  ON policies(owner_user_id, insurance_company_id);
CREATE INDEX IF NOT EXISTS policies_owner_booking_month_idx
  ON policies(owner_user_id, booking_month);
CREATE INDEX IF NOT EXISTS policies_owner_inception_date_idx
  ON policies(owner_user_id, inception_date_iso);
CREATE INDEX IF NOT EXISTS policies_owner_expiry_date_idx
  ON policies(owner_user_id, expiry_date_iso);
CREATE INDEX IF NOT EXISTS policies_policy_number_idx
  ON policies(owner_user_id, policy_no_normalized);
CREATE INDEX IF NOT EXISTS import_history_owner_date_idx
  ON excel_import_history(owner_user_id, imported_at DESC);
