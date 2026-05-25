import { getDb, type Group, type User } from './db';
import { newId, newGroupCode } from './ids';

export function listGroupsForUser(userId: string) {
  const db = getDb();
  return db
    .prepare(
      `SELECT g.*, (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) AS member_count
       FROM groups g
       JOIN group_members m ON m.group_id = g.id
       WHERE m.user_id = ?
       ORDER BY g.created_at DESC`,
    )
    .all(userId) as (Group & { member_count: number })[];
}

export function getGroup(groupId: string): Group | null {
  return (getDb().prepare(`SELECT * FROM groups WHERE id = ?`).get(groupId) as Group | undefined) ?? null;
}

export function assertMember(groupId: string, userId: string) {
  const db = getDb();
  const row = db
    .prepare(`SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?`)
    .get(groupId, userId);
  if (!row) throw new Error('FORBIDDEN');
}

export function listMembers(groupId: string): User[] {
  return getDb()
    .prepare(
      `SELECT u.* FROM users u
       JOIN group_members m ON m.user_id = u.id
       WHERE m.group_id = ?
       ORDER BY m.joined_at ASC`,
    )
    .all(groupId) as User[];
}

export function createGroup(opts: { name: string; currency: string; userId: string }) {
  const db = getDb();
  const now = Date.now();
  const group: Group = {
    id: newId('g'),
    name: opts.name.trim() || 'New group',
    code: newGroupCode(),
    currency: opts.currency || 'USD',
    created_by: opts.userId,
    created_at: now,
  };
  const insertGroup = db.prepare(
    `INSERT INTO groups (id, name, code, currency, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertMember = db.prepare(
    `INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)`,
  );
  const tx = db.transaction(() => {
    insertGroup.run(group.id, group.name, group.code, group.currency, group.created_by, group.created_at);
    insertMember.run(group.id, opts.userId, now);
  });
  tx();
  return group;
}

export function joinGroupByCode(code: string, userId: string): Group {
  const db = getDb();
  const group = db.prepare(`SELECT * FROM groups WHERE code = ?`).get(code.trim().toUpperCase()) as
    | Group
    | undefined;
  if (!group) throw new Error('NOT_FOUND');
  const exists = db
    .prepare(`SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?`)
    .get(group.id, userId);
  if (!exists) {
    db.prepare(`INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)`).run(
      group.id,
      userId,
      Date.now(),
    );
  }
  return group;
}

export function updateGroup(
  groupId: string,
  patch: { name?: string; currency?: string },
): Group {
  const db = getDb();
  const cur = getGroup(groupId);
  if (!cur) throw new Error('NOT_FOUND');
  const name = patch.name?.trim() || cur.name;
  const currency = (patch.currency || cur.currency).toUpperCase();
  db.prepare(`UPDATE groups SET name = ?, currency = ? WHERE id = ?`).run(
    name,
    currency,
    groupId,
  );
  return { ...cur, name, currency };
}

export function addMemberByEmail(groupId: string, email: string, name: string) {
  const db = getDb();
  const clean = email.trim().toLowerCase();
  let user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(clean) as User | undefined;
  if (!user) {
    user = {
      id: newId('u'),
      email: clean,
      name: name.trim() || clean.split('@')[0],
      created_at: Date.now(),
    };
    db.prepare(`INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)`).run(
      user.id,
      user.email,
      user.name,
      user.created_at,
    );
  }
  const exists = db
    .prepare(`SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?`)
    .get(groupId, user.id);
  if (!exists) {
    db.prepare(`INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)`).run(
      groupId,
      user.id,
      Date.now(),
    );
  }
  return user;
}
