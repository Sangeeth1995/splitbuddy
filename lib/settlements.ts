import { getDb, type Settlement } from './db';
import { newId } from './ids';

export function createSettlement(opts: {
  group_id: string;
  from_user: string;
  to_user: string;
  amount: number;
  note?: string | null;
}): Settlement {
  if (opts.amount <= 0) throw new Error('amount must be positive');
  if (opts.from_user === opts.to_user) throw new Error('cannot settle with yourself');
  const s: Settlement = {
    id: newId('s'),
    group_id: opts.group_id,
    from_user: opts.from_user,
    to_user: opts.to_user,
    amount: Number(opts.amount.toFixed(2)),
    note: opts.note ?? null,
    created_at: Date.now(),
  };
  getDb()
    .prepare(
      `INSERT INTO settlements (id, group_id, from_user, to_user, amount, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(s.id, s.group_id, s.from_user, s.to_user, s.amount, s.note, s.created_at);
  return s;
}

export function listSettlements(groupId: string): Settlement[] {
  return getDb()
    .prepare(`SELECT * FROM settlements WHERE group_id = ? ORDER BY created_at DESC`)
    .all(groupId) as Settlement[];
}
