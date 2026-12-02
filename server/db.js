import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

const rootDir = process.cwd();
const envLocalPath = path.join(rootDir, '.env.local');
const envPath = path.join(rootDir, '.env');

if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

function getDbOptions(includeDatabase = true) {
  if (process.env.DATABASE_URL) {
    const parsed = new URL(process.env.DATABASE_URL);
    const opts = {
      host: parsed.hostname,
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      ssl:
        process.env.DB_SSL === 'true' || parsed.searchParams.get('ssl-mode') === 'REQUIRED'
          ? { rejectUnauthorized: false }
          : undefined,
    };
    if (includeDatabase) {
      opts.database = parsed.pathname.replace(/^\//, '') || 'parish_connect';
    }
    return opts;
  }

  const opts = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  };
  if (includeDatabase) {
    opts.database = process.env.DB_NAME || 'parish_connect';
  }
  return opts;
}

let pool = null;
let initPromise = null;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      ...getDbOptions(true),
      waitForConnections: true,
      connectionLimit: 10,
      dateStrings: false,
    });
  }
  return pool;
}

export async function query(sql, params = []) {
  const [rows] = await getPool().execute(sql, params);
  return rows;
}

async function runSchemaInit() {
  const dbName = getDbOptions(true).database;
  // First try creating database (local XAMPP/VPS); if managed cloud host already created it, fall back directly
  try {
    const rootConn = await mysql.createConnection(getDbOptions(false));
    try {
      await rootConn.query(
        `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } finally {
      await rootConn.end();
    }
  } catch {
    // Managed cloud DBs often pre-create the database and restrict CREATE DATABASE
  }

  const conn = await getPool().getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS profiles (
        id CHAR(36) NOT NULL PRIMARY KEY,
        first_name VARCHAR(120) NOT NULL DEFAULT '',
        last_name VARCHAR(120) NOT NULL DEFAULT '',
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('parishioner', 'priest', 'server', 'admin') NOT NULL DEFAULT 'parishioner',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS services (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        description TEXT NULL,
        image_url TEXT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        active TINYINT(1) NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS requests (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        service_id BIGINT NOT NULL,
        preferred_date VARCHAR(20) NOT NULL,
        preferred_time VARCHAR(20) NULL,
        notes TEXT NULL,
        status ENUM('active', 'completed') NOT NULL DEFAULT 'active',
        location_lat DOUBLE NULL,
        location_lng DOUBLE NULL,
        location_address TEXT NULL,
        assigned_priest_id CHAR(36) NULL,
        assigned_server_id CHAR(36) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_requests_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
        CONSTRAINT fk_requests_service FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE RESTRICT,
        CONSTRAINT fk_requests_priest FOREIGN KEY (assigned_priest_id) REFERENCES profiles(id) ON DELETE SET NULL,
        CONSTRAINT fk_requests_server FOREIGN KEY (assigned_server_id) REFERENCES profiles(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        sender_id CHAR(36) NOT NULL,
        body TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_messages_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
        CONSTRAINT fk_messages_sender FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS service_blocks (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        service_id BIGINT NULL,
        block_date VARCHAR(20) NOT NULL,
        block_time VARCHAR(20) NULL,
        reason TEXT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_blocks_service FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [existingServices] = await conn.query('SELECT COUNT(*) AS total FROM services');
    if (existingServices[0].total === 0) {
      await conn.query(`
        INSERT INTO services (name, description, sort_order, active) VALUES
        ('Baptism', 'Request a baptism schedule.', 1, 1),
        ('Mass Intention', 'Offer a mass for a person or intention.', 2, 1),
        ('Candles', 'Request a candle offering.', 3, 1),
        ('Wedding', 'Request a wedding schedule.', 4, 1),
        ('House Blessing', 'Request a priest to bless your home.', 5, 1),
        ('Funeral Mass', 'Request a funeral mass.', 6, 1)
      `);
    }
  } finally {
    conn.release();
  }
}

export function ensureDatabaseReady() {
  if (!initPromise) {
    initPromise = runSchemaInit().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}
