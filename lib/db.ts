import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'splitbuddy.db');

let _db: Database.Database | null = null;

export function getDb() {
  if (_db) return _db;
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  _db = db;
  return db;
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT UNIQUE NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      created_by TEXT NOT NULL REFERENCES users(id),
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_members (
      group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at INTEGER NOT NULL,
      PRIMARY KEY (group_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT,
      paid_by TEXT NOT NULL REFERENCES users(id),
      subtotal REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      tip REAL NOT NULL DEFAULT 0,
      fees REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      extras_split_mode TEXT NOT NULL DEFAULT 'proportional', -- 'proportional' | 'equal'
      created_by TEXT NOT NULL REFERENCES users(id),
      created_at INTEGER NOT NULL,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS bill_items (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      qty REAL NOT NULL DEFAULT 1,
      position INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS item_shares (
      item_id TEXT NOT NULL REFERENCES bill_items(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id),
      weight REAL NOT NULL DEFAULT 1,
      PRIMARY KEY (item_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS settlements (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      from_user TEXT NOT NULL REFERENCES users(id),
      to_user TEXT NOT NULL REFERENCES users(id),
      amount REAL NOT NULL,
      note TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_bills_group ON bills(group_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_settlements_group ON settlements(group_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
  `);
}

export type User = { id: string; email: string; name: string; created_at: number };
export type Group = { id: string; name: string; code: string; currency: string; created_by: string; created_at: number };
export type Bill = {
  id: string;
  group_id: string;
  title: string;
  category: string | null;
  paid_by: string;
  subtotal: number;
  tax: number;
  tip: number;
  fees: number;
  total: number;
  extras_split_mode: 'proportional' | 'equal';
  created_by: string;
  created_at: number;
  notes: string | null;
};
export type BillItem = { id: string; bill_id: string; name: string; price: number; qty: number; position: number };
export type ItemShare = { item_id: string; user_id: string; weight: number };
export type Settlement = { id: string; group_id: string; from_user: string; to_user: string; amount: number; note: string | null; created_at: number };
