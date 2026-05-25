import { cookies } from 'next/headers';
import { getDb, type User } from './db';
import { newId, newToken } from './ids';

const COOKIE = 'sb_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ?`,
    )
    .get(token, Date.now()) as User | undefined;
  return row ?? null;
}

export async function requireUser(): Promise<User> {
  const u = await getCurrentUser();
  if (!u) throw new Error('UNAUTHORIZED');
  return u;
}

export async function loginOrCreate(email: string, name: string): Promise<User> {
  const db = getDb();
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim();
  if (!cleanEmail || !cleanName) throw new Error('email and name required');

  let user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(cleanEmail) as User | undefined;
  if (!user) {
    user = {
      id: newId('u'),
      email: cleanEmail,
      name: cleanName,
      created_at: Date.now(),
    };
    db.prepare(
      `INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)`,
    ).run(user.id, user.email, user.name, user.created_at);
  } else if (user.name !== cleanName) {
    // Refresh name on re-login
    db.prepare(`UPDATE users SET name = ? WHERE id = ?`).run(cleanName, user.id);
    user.name = cleanName;
  }

  const token = newToken();
  const now = Date.now();
  db.prepare(
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
  ).run(token, user.id, now, now + SESSION_TTL_MS);

  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });

  return user;
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    getDb().prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
    jar.delete(COOKIE);
  }
}
