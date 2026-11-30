const path = require("path");

const isTurso = Boolean(process.env.TURSO_DATABASE_URL);

let sqliteDb = null;
let tursoClient = null;

if (isTurso) {
  const { createClient } = require("@libsql/client");
  tursoClient = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });
} else {
  const Database = require("better-sqlite3");
  sqliteDb = new Database(path.join(__dirname, "database.sqlite"));
  sqliteDb.pragma("foreign_keys = ON");
  sqliteDb.pragma("journal_mode = WAL");
}

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT,
    photo_url TEXT,
    must_change_password INTEGER NOT NULL DEFAULT 0,
    role TEXT NOT NULL CHECK (role IN ('admin', 'client')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS parking_locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    latitude REAL,
    longitude REAL,
    image_url TEXT,
    total_slots INTEGER NOT NULL DEFAULT 0 CHECK (total_slots >= 0),
    price_per_hour REAL NOT NULL CHECK (price_per_hour >= 0),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS parking_slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    parking_location_id INTEGER NOT NULL,
    slot_number TEXT NOT NULL,
    vehicle_type TEXT NOT NULL DEFAULT 'mobil'
      CHECK (vehicle_type IN ('motor', 'mobil')),
    status TEXT NOT NULL DEFAULT 'available'
      CHECK (status IN ('available', 'held', 'reserved', 'occupied', 'maintenance')),
    FOREIGN KEY (parking_location_id)
      REFERENCES parking_locations(id)
      ON DELETE CASCADE,
    UNIQUE (parking_location_id, slot_number)
  );

  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    parking_slot_id INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    vehicle_number TEXT NOT NULL,
    vehicle_type TEXT NOT NULL DEFAULT 'mobil'
      CHECK (vehicle_type IN ('motor', 'mobil')),
    status TEXT NOT NULL DEFAULT 'confirmed'
      CHECK (status IN ('confirmed', 'paid', 'completed', 'cancelled')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (parking_slot_id) REFERENCES parking_slots(id)
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reservation_id INTEGER NOT NULL,
    amount REAL NOT NULL CHECK (amount >= 0),
    payment_method TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'pending'
      CHECK (payment_status IN ('pending', 'paid', 'failed')),
    payment_code TEXT,
    qr_code_url TEXT,
    expires_at TEXT,
    payment_verified INTEGER NOT NULL DEFAULT 0,
    paid_at TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (reservation_id) REFERENCES reservations(id)
  );

  CREATE INDEX IF NOT EXISTS idx_reservations_user ON reservations(user_id);
  CREATE INDEX IF NOT EXISTS idx_reservations_slot ON reservations(parking_slot_id);
  CREATE INDEX IF NOT EXISTS idx_payments_reservation ON payments(reservation_id);
`;

function normalizeRow(row) {
  if (!row) return undefined;
  const plain = {};
  for (const key of Object.keys(row)) {
    const val = row[key];
    plain[key] = typeof val === "bigint" ? Number(val) : val;
  }
  return plain;
}

async function rawAll(sql, params = []) {
  if (isTurso) {
    const result = await tursoClient.execute({ sql, args: params });
    return result.rows.map(normalizeRow);
  }
  return sqliteDb.prepare(sql).all(...params).map(normalizeRow);
}

async function rawRun(sql, params = []) {
  if (isTurso) {
    const result = await tursoClient.execute({ sql, args: params });
    return {
      changes: Number(result.rowsAffected || 0),
      lastInsertRowid:
        result.lastInsertRowid !== undefined && result.lastInsertRowid !== null
          ? Number(result.lastInsertRowid)
          : null,
    };
  }
  const result = sqliteDb.prepare(sql).run(...params);
  return {
    changes: result.changes,
    lastInsertRowid:
      result.lastInsertRowid !== undefined && result.lastInsertRowid !== null
        ? Number(result.lastInsertRowid)
        : null,
  };
}

async function ensureColumn(tableName, columnName, columnDef) {
  const columns = await rawAll(`PRAGMA table_info(${tableName})`);
  const exists = columns.some(
    (col) => String(col.name).toLowerCase() === columnName.toLowerCase()
  );
  if (!exists) {
    await rawRun(
      `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`
    );
    console.log(`Migrated DB column: ${tableName}.${columnName}`);
  }
}

async function runMigrations() {
  // 1. Users personalization columns (Evaluasi 2C & 5)
  await ensureColumn("users", "email", "TEXT");
  await ensureColumn("users", "photo_url", "TEXT");
  await ensureColumn("users", "must_change_password", "INTEGER DEFAULT 0");

  // 2. Parking locations image & real map coordinates (Evaluasi 1B & 1C)
  await ensureColumn("parking_locations", "image_url", "TEXT");
  await ensureColumn("parking_locations", "latitude", "REAL");
  await ensureColumn("parking_locations", "longitude", "REAL");

  // 3. Vehicle type on slots & reservations (Evaluasi 7)
  await ensureColumn("parking_slots", "vehicle_type", "TEXT DEFAULT 'mobil'");
  await ensureColumn("reservations", "vehicle_type", "TEXT DEFAULT 'mobil'");

  // 4. QRIS payment code, QR URL, expiration & verification (Evaluasi 3)
  await ensureColumn("payments", "payment_code", "TEXT");
  await ensureColumn("payments", "qr_code_url", "TEXT");
  await ensureColumn("payments", "expires_at", "TEXT");
  await ensureColumn("payments", "payment_verified", "INTEGER DEFAULT 0");

  // Normalize any legacy NULL values safely without re-seeding
  await rawRun(
    "UPDATE parking_slots SET vehicle_type = 'mobil' WHERE vehicle_type IS NULL OR vehicle_type = ''"
  );
  await rawRun(
    "UPDATE reservations SET vehicle_type = 'mobil' WHERE vehicle_type IS NULL OR vehicle_type = ''"
  );
  await rawRun(
    "UPDATE payments SET payment_verified = 1 WHERE payment_status = 'paid' AND (payment_verified IS NULL OR payment_verified = 0)"
  );

  // Ensure existing locations have motor slots as well if none exist yet
  const motorCheck = await rawAll(
    "SELECT COUNT(*) AS count FROM parking_slots WHERE vehicle_type = 'motor'"
  );
  const totalCheck = await rawAll(
    "SELECT COUNT(*) AS count FROM parking_slots"
  );
  if (
    motorCheck[0] &&
    Number(motorCheck[0].count) === 0 &&
    totalCheck[0] &&
    Number(totalCheck[0].count) > 0
  ) {
    await rawRun(
      "UPDATE parking_slots SET vehicle_type = 'motor' WHERE status = 'available' AND (id % 3 = 0)"
    );
  }

  // Backfill real coordinates for legacy locations that had NULL lat/lng
  const missingCoords = await rawAll(
    "SELECT id, name, address FROM parking_locations WHERE latitude IS NULL OR longitude IS NULL"
  );
  for (const loc of missingCoords) {
    const addr = String(loc.address || "").toLowerCase();
    let lat = -6.195;
    let lng = 106.823;
    if (addr.includes("tangerang")) {
      lat = -6.2246;
      lng = 106.6527;
    } else if (addr.includes("bekasi")) {
      lat = -6.2484;
      lng = 106.9924;
    } else if (addr.includes("bandung")) {
      lat = -6.9175;
      lng = 107.6191;
    } else if (addr.includes("surabaya")) {
      lat = -7.2575;
      lng = 112.7521;
    }
    await rawRun(
      "UPDATE parking_locations SET latitude = ?, longitude = ? WHERE id = ?",
      [lat, lng, loc.id]
    );
  }
}

let initPromise = null;

async function initDb() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (isTurso) {
      await tursoClient.executeMultiple(SCHEMA_SQL);
      await runMigrations();
      console.log("OnPark connected to Turso database!");
    } else {
      sqliteDb.exec(SCHEMA_SQL);
      await runMigrations();
      console.log("OnPark local SQLite database initialized!");
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}

async function all(sql, params = []) {
  await initDb();
  return rawAll(sql, params);
}

async function get(sql, params = []) {
  await initDb();
  const rows = await rawAll(sql, params);
  return rows[0];
}

async function run(sql, params = []) {
  await initDb();
  return rawRun(sql, params);
}

function isUniqueConstraintError(error) {
  const msg = String(error?.message || "");
  return (
    error?.code === "SQLITE_CONSTRAINT_UNIQUE" ||
    msg.includes("UNIQUE constraint failed")
  );
}

async function close() {
  if (isTurso && tursoClient) {
    tursoClient.close();
  } else if (sqliteDb) {
    sqliteDb.close();
  }
}

module.exports = {
  isTurso,
  initDb,
  all,
  get,
  run,
  isUniqueConstraintError,
  close,
};
