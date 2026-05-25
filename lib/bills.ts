import { getDb, type Bill, type BillItem, type ItemShare } from './db';
import { newId } from './ids';

export type BillItemInput = {
  id?: string;
  name: string;
  price: number;
  qty: number;
  shareUserIds: string[]; // who owns this item (equal weights for now)
};

export type BillInput = {
  group_id: string;
  title: string;
  category?: string | null;
  paid_by: string;
  subtotal?: number;
  tax: number;
  tip: number;
  fees: number;
  total?: number;
  extras_split_mode: 'proportional' | 'equal';
  notes?: string | null;
  items: BillItemInput[];
};

export function createBill(input: BillInput, createdBy: string): Bill {
  const db = getDb();
  const id = newId('b');
  const subtotal = input.items.reduce((sum, it) => sum + it.price * it.qty, 0);
  const total =
    input.total ?? Number((subtotal + input.tax + input.tip + input.fees).toFixed(2));

  const bill: Bill = {
    id,
    group_id: input.group_id,
    title: input.title || 'Untitled',
    category: input.category ?? null,
    paid_by: input.paid_by,
    subtotal: Number(subtotal.toFixed(2)),
    tax: input.tax || 0,
    tip: input.tip || 0,
    fees: input.fees || 0,
    total: Number(total.toFixed(2)),
    extras_split_mode: input.extras_split_mode,
    created_by: createdBy,
    created_at: Date.now(),
    notes: input.notes ?? null,
  };

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO bills (id, group_id, title, category, paid_by, subtotal, tax, tip, fees, total, extras_split_mode, created_by, created_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      bill.id,
      bill.group_id,
      bill.title,
      bill.category,
      bill.paid_by,
      bill.subtotal,
      bill.tax,
      bill.tip,
      bill.fees,
      bill.total,
      bill.extras_split_mode,
      bill.created_by,
      bill.created_at,
      bill.notes,
    );
    const insertItem = db.prepare(
      `INSERT INTO bill_items (id, bill_id, name, price, qty, position) VALUES (?, ?, ?, ?, ?, ?)`,
    );
    const insertShare = db.prepare(
      `INSERT INTO item_shares (item_id, user_id, weight) VALUES (?, ?, ?)`,
    );
    input.items.forEach((it, i) => {
      const itemId = it.id ?? newId('i');
      insertItem.run(itemId, bill.id, it.name, it.price, it.qty, i);
      for (const uid of it.shareUserIds) {
        insertShare.run(itemId, uid, 1);
      }
    });
  });
  tx();
  return bill;
}

export function getBill(billId: string) {
  const db = getDb();
  const bill = db.prepare(`SELECT * FROM bills WHERE id = ?`).get(billId) as Bill | undefined;
  if (!bill) return null;
  const items = db
    .prepare(`SELECT * FROM bill_items WHERE bill_id = ? ORDER BY position`)
    .all(billId) as BillItem[];
  const shares = db
    .prepare(
      `SELECT s.* FROM item_shares s JOIN bill_items i ON i.id = s.item_id WHERE i.bill_id = ?`,
    )
    .all(billId) as ItemShare[];
  return { bill, items, shares };
}

export function listBillsForGroup(groupId: string) {
  return getDb()
    .prepare(
      `SELECT b.*, u.name AS payer_name
       FROM bills b JOIN users u ON u.id = b.paid_by
       WHERE b.group_id = ? ORDER BY b.created_at DESC`,
    )
    .all(groupId) as (Bill & { payer_name: string })[];
}

export function deleteBill(billId: string) {
  getDb().prepare(`DELETE FROM bills WHERE id = ?`).run(billId);
}
