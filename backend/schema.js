// Base commune aux 3 services. La colonne `platform` distingue leurs offres.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL, last_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'CLIENT',      -- CLIENT, DIRECTEUR, PDG, ADMIN, SUPERADMIN
  is_host INTEGER NOT NULL DEFAULT 0,
  kyc_status TEXT NOT NULL DEFAULT 'NONE',  -- NONE, PENDING, APPROVED, REJECTED
  hotel_id TEXT, created_by INTEGER,
  phone TEXT, city TEXT, address TEXT, gender TEXT, birth_date TEXT, bio TEXT,
  interests TEXT NOT NULL DEFAULT '[]',
  suspended INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS hotels (
  id TEXT PRIMARY KEY, owner_id INTEGER REFERENCES users(id),
  name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'Cameroun', city TEXT NOT NULL, address TEXT NOT NULL DEFAULT '',
  lat REAL, lng REAL, email TEXT, phone TEXT,
  images TEXT NOT NULL DEFAULT '[]', amenities TEXT NOT NULL DEFAULT '[]',
  rating REAL NOT NULL DEFAULT 0, reviews INTEGER NOT NULL DEFAULT 0,
  reception_open TEXT NOT NULL DEFAULT '00:00', reception_close TEXT NOT NULL DEFAULT '23:59',
  cancellation_policy TEXT NOT NULL DEFAULT '', privatization_price INTEGER,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS offers (
  id TEXT PRIMARY KEY, platform TEXT NOT NULL,
  owner_id INTEGER REFERENCES users(id), hotel_id TEXT REFERENCES hotels(id),
  parent_id TEXT REFERENCES offers(id),     -- chambre d'une maison d'hôtes
  kind TEXT NOT NULL DEFAULT 'listing',     -- listing, house, room
  number TEXT, title TEXT NOT NULL, host TEXT NOT NULL, category TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Cameroun', city TEXT NOT NULL, district TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '',
  lat REAL, lng REAL, description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0, capacity INTEGER NOT NULL DEFAULT 2,
  bedrooms INTEGER, surface INTEGER, rules TEXT NOT NULL DEFAULT '',
  rating REAL NOT NULL DEFAULT 0, reviews INTEGER NOT NULL DEFAULT 0,
  images TEXT NOT NULL DEFAULT '[]', video TEXT,
  amenities TEXT NOT NULL DEFAULT '[]', features TEXT NOT NULL DEFAULT '[]', extras TEXT NOT NULL DEFAULT '[]',
  valid_from TEXT, valid_to TEXT,
  status TEXT NOT NULL DEFAULT 'active',    -- active, inactive, disabled (par un admin), deleted
  featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS i_offers ON offers(platform, status);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id), platform TEXT NOT NULL,
  offer_id TEXT REFERENCES offers(id), hotel_id TEXT REFERENCES hotels(id),
  mode TEXT NOT NULL DEFAULT 'single',      -- single, whole, rooms, privatization
  start_date TEXT NOT NULL, end_date TEXT NOT NULL, guests INTEGER NOT NULL,
  units INTEGER NOT NULL, total INTEGER NOT NULL,
  arrival_time TEXT, note TEXT, attachments TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL,                     -- PENDING, UNPAID, PAID, CONFIRMED, COMPLETED, CANCELLED, REFUSED, EXPIRED
  expires_at TEXT, reason TEXT, refund INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS i_bookings ON bookings(user_id);
-- Logements bloqués par une réservation (une maison entière en bloque plusieurs)
CREATE TABLE IF NOT EXISTS booking_units (
  booking_id INTEGER NOT NULL REFERENCES bookings(id), offer_id TEXT NOT NULL REFERENCES offers(id),
  PRIMARY KEY (booking_id, offer_id)
);
CREATE INDEX IF NOT EXISTS i_hotel ON offers(hotel_id);
CREATE INDEX IF NOT EXISTS i_parent ON offers(parent_id);
CREATE INDEX IF NOT EXISTS i_owner ON offers(owner_id);
CREATE INDEX IF NOT EXISTS i_units ON booking_units(offer_id);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, booking_id INTEGER NOT NULL REFERENCES bookings(id),
  amount INTEGER NOT NULL, method TEXT NOT NULL, commission INTEGER NOT NULL DEFAULT 0, net INTEGER NOT NULL DEFAULT 0,
  refunded INTEGER NOT NULL DEFAULT 0, commission_refunded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS wallet_tx (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL, type TEXT NOT NULL, booking_id INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT, booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(id),
  user_id INTEGER NOT NULL REFERENCES users(id), offer_id TEXT, hotel_id TEXT,
  rating INTEGER NOT NULL, comment TEXT NOT NULL, reply TEXT, reply_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS favorites (user_id INTEGER NOT NULL, offer_id TEXT NOT NULL, PRIMARY KEY (user_id, offer_id));
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL,
  content TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, text TEXT NOT NULL, params TEXT NOT NULL DEFAULT '{}',
  link TEXT, read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS kyc (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
  full_name TEXT NOT NULL, doc_type TEXT NOT NULL, doc_number TEXT NOT NULL, files TEXT NOT NULL,
  phone TEXT NOT NULL, pay_provider TEXT, pay_account TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', reason TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS staff (
  id INTEGER PRIMARY KEY AUTOINCREMENT, hotel_id TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, contact TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, type TEXT NOT NULL, private INTEGER NOT NULL, data BLOB, created_at TEXT NOT NULL DEFAULT (datetime('now')));
-- Essais de connexion ratés, pour bloquer les robots
CREATE TABLE IF NOT EXISTS login_fails (login TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS i_fails ON login_fails(login, at);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS contact_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT, subject TEXT, message TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS admin_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, admin_id INTEGER NOT NULL, action TEXT NOT NULL, target TEXT, details TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS i_payments ON payments(booking_id);
CREATE INDEX IF NOT EXISTS i_notif ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS i_msg ON messages(to_id, read);
`;
