PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

-- ==========================================
-- TANG 1: MASTER DATA (5 BANG)
-- ==========================================

CREATE TABLE IF NOT EXISTS faculties (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_code TEXT NOT NULL UNIQUE,
  course_name TEXT NOT NULL,
  credits INTEGER NOT NULL CHECK (credits BETWEEN 1 AND 10),
  slug TEXT NOT NULL UNIQUE,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('GENERAL', 'MAJOR')),
  faculty_id INTEGER REFERENCES faculties(id)
);

CREATE TABLE IF NOT EXISTS meetup_spots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  zone_type TEXT NOT NULL CHECK (zone_type IN ('CAMPUS_SAFE', 'DORM', 'OUTER_GATE')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- ep cung duoi .edu.vn cho sinh vien, chi role ADMIN duoc dung email rieng
  email TEXT NOT NULL UNIQUE CHECK (email LIKE '%.edu.vn' OR role = 'ADMIN'),
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  faculty_id INTEGER NOT NULL REFERENCES faculties(id),
  role TEXT NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('STUDENT', 'ADMIN')),
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  otp_code_hash TEXT,
  otp_expires_at TEXT,
  free_post_quota INTEGER NOT NULL DEFAULT 3 CHECK (free_post_quota >= 0),
  credit_balance INTEGER NOT NULL DEFAULT 5 CHECK (credit_balance >= 0),
  trust_score INTEGER NOT NULL DEFAULT 100 CHECK (trust_score BETWEEN 0 AND 100),
  referral_code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id INTEGER NOT NULL REFERENCES users(id),
  course_id INTEGER NOT NULL REFERENCES courses(id),
  preferred_spot_id INTEGER NOT NULL REFERENCES meetup_spots(id),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('TEXTBOOK', 'EQUIPMENT', 'NOTES')),
  condition_percent INTEGER NOT NULL CHECK (condition_percent BETWEEN 10 AND 100),
  trade_mode TEXT NOT NULL CHECK (trade_mode IN ('VND', 'CREDIT', 'BOTH', 'BARTER')),
  price_vnd INTEGER NOT NULL DEFAULT 0 CHECK (price_vnd >= 0),
  price_credit INTEGER NOT NULL DEFAULT 0 CHECK (price_credit >= 0),
  -- hang c2c doc ban nen khoa sl = 1
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity = 1),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'RESERVED', 'SOLD', 'HIDDEN')),
  is_boosted INTEGER NOT NULL DEFAULT 0 CHECK (is_boosted IN (0, 1)),
  boost_expires_at TEXT,
  image_url TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ==========================================
-- TANG 2: TRANSACTIONAL DATA (3 BANG)
-- ==========================================

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  listing_id INTEGER NOT NULL REFERENCES listings(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  seller_id INTEGER NOT NULL REFERENCES users(id),
  meetup_spot_id INTEGER NOT NULL REFERENCES meetup_spots(id),
  scheduled_meetup_at TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('VND_QR', 'VND_CASH_MEETUP', 'CREDIT_SWAP', 'BARTER_1_1')),
  amount_vnd INTEGER NOT NULL DEFAULT 0 CHECK (amount_vnd >= 0),
  amount_credit INTEGER NOT NULL DEFAULT 0 CHECK (amount_credit >= 0),
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'PAID_ESCROW', 'MEETUP_SCHEDULED', 'COMPLETED', 'CANCELLED', 'DISPUTED')),
  cancel_reason TEXT CHECK (cancel_reason IS NULL OR cancel_reason IN ('STOCK_RACE', 'EXPIRED_PAYMENT', 'NO_SHOW', 'CONDITION_MISMATCH', 'USER_CANCEL', 'ADMIN_HIDDEN')),
  handover_qr_token TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  session_id TEXT,
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  confirmed_at TEXT,
  paid_at TEXT,
  completed_at TEXT,
  -- ko cho tu dat mua tin cua chinh minh
  CHECK (buyer_id != seller_id)
);

-- cam 1 tin ban thanh cong 2 lan (luoi bao ve cuoi o db)
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_completed_order_per_listing
  ON orders(listing_id) WHERE status = 'COMPLETED';

CREATE TABLE IF NOT EXISTS payment_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  gateway TEXT NOT NULL CHECK (gateway IN ('VIETQR_SANDBOX', 'CREDIT_INTERNAL')),
  -- key chong webhook goi trung bi cong tien 2 lan
  idempotency_key TEXT NOT NULL UNIQUE,
  gateway_txn_id TEXT,
  amount_vnd INTEGER NOT NULL DEFAULT 0 CHECK (amount_vnd >= 0),
  signature_valid INTEGER NOT NULL CHECK (signature_valid IN (0, 1)),
  status TEXT NOT NULL CHECK (status IN ('INITIATED', 'SUCCESS', 'FAILED', 'REFUNDED')),
  raw_payload_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- so cai credit chi insert them dong chu ko sua/xoa (de doi soat)
CREATE TABLE IF NOT EXISTS credit_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  order_id INTEGER REFERENCES orders(id),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('SIGNUP_BONUS', 'REFERRAL_BONUS', 'ESCROW_LOCK', 'RELEASE', 'REFUND', 'BOOST_SPEND')),
  delta_credit INTEGER NOT NULL CHECK (delta_credit != 0),
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ==========================================
-- TANG 3: BEHAVIOR & SECURITY LOGS (4 BANG)
-- ==========================================

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  user_id INTEGER REFERENCES users(id),
  listing_id INTEGER REFERENCES listings(id),
  course_id INTEGER REFERENCES courses(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'product_view', 'initiate_trade', 'begin_checkout', 'purchase')),
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  device_type TEXT NOT NULL CHECK (device_type IN ('desktop', 'mobile', 'tablet')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS referrals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  referrer_id INTEGER NOT NULL REFERENCES users(id),
  referred_user_id INTEGER REFERENCES users(id),
  referral_code TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('CLICKED', 'REGISTERED', 'EDU_VERIFIED', 'REJECTED_FRAUD')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  verified_at TEXT
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  reviewer_id INTEGER NOT NULL REFERENCES users(id),
  reviewee_id INTEGER NOT NULL REFERENCES users(id),
  csat_score INTEGER NOT NULL CHECK (csat_score BETWEEN 1 AND 5),
  nps_score INTEGER NOT NULL CHECK (nps_score BETWEEN 0 AND 10),
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  UNIQUE (order_id, reviewer_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  target_type TEXT,
  target_id INTEGER,
  ip_address TEXT,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ==========================================
-- INDEX TANG TOC SEO & DASHBOARD BI
-- ==========================================

CREATE INDEX IF NOT EXISTS idx_listings_course_status ON listings(course_id, status, is_boosted);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_spot_status ON orders(meetup_spot_id, status);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_user ON credit_ledger(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_events_session_type ON events(session_id, event_type);
CREATE INDEX IF NOT EXISTS idx_events_course_created ON events(course_id, created_at);
CREATE INDEX IF NOT EXISTS idx_referrals_code_ip ON referrals(referral_code, ip_address, status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created ON audit_logs(action, created_at);
