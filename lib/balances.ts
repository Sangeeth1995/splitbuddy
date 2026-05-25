import { getDb, type Bill, type BillItem, type ItemShare, type Settlement } from './db';

export type UserBalance = { user_id: string; net: number }; // positive = others owe them
export type Transfer = { from: string; to: string; amount: number };

/**
 * Per-bill contribution: for each user, how much they owe (their share of items + extras).
 * Extras (tax/tip/fees) are split either proportionally to item subtotal or equally
 * among all distinct item-share participants.
 */
export function computeBillContributions(
  bill: Bill,
  items: BillItem[],
  shares: ItemShare[],
): Map<string, number> {
  const contrib = new Map<string, number>();
  const itemUserSubtotals = new Map<string, number>(); // user -> sum of their item portions
  let participantSet = new Set<string>();

  const sharesByItem = new Map<string, ItemShare[]>();
  for (const s of shares) {
    const arr = sharesByItem.get(s.item_id) ?? [];
    arr.push(s);
    sharesByItem.set(s.item_id, arr);
  }

  for (const item of items) {
    const itemTotal = item.price * item.qty;
    const itemShares = sharesByItem.get(item.id) ?? [];
    if (itemShares.length === 0) continue; // unassigned item: skip
    const weightSum = itemShares.reduce((a, b) => a + b.weight, 0);
    for (const s of itemShares) {
      const portion = itemTotal * (s.weight / weightSum);
      itemUserSubtotals.set(s.user_id, (itemUserSubtotals.get(s.user_id) ?? 0) + portion);
      participantSet.add(s.user_id);
    }
  }

  // Base = item portions
  for (const [uid, amt] of itemUserSubtotals) contrib.set(uid, amt);

  const extras = bill.tax + bill.tip + bill.fees;
  if (extras > 0 && participantSet.size > 0) {
    if (bill.extras_split_mode === 'equal') {
      const each = extras / participantSet.size;
      for (const uid of participantSet) {
        contrib.set(uid, (contrib.get(uid) ?? 0) + each);
      }
    } else {
      // proportional
      const subSum = Array.from(itemUserSubtotals.values()).reduce((a, b) => a + b, 0);
      if (subSum > 0) {
        for (const [uid, sub] of itemUserSubtotals) {
          contrib.set(uid, (contrib.get(uid) ?? 0) + extras * (sub / subSum));
        }
      } else {
        const each = extras / participantSet.size;
        for (const uid of participantSet) contrib.set(uid, (contrib.get(uid) ?? 0) + each);
      }
    }
  }

  return contrib;
}

export function computeGroupBalances(groupId: string): UserBalance[] {
  const db = getDb();
  const bills = db.prepare(`SELECT * FROM bills WHERE group_id = ?`).all(groupId) as Bill[];
  const settlements = db
    .prepare(`SELECT * FROM settlements WHERE group_id = ?`)
    .all(groupId) as Settlement[];

  const net = new Map<string, number>();

  for (const bill of bills) {
    const items = db
      .prepare(`SELECT * FROM bill_items WHERE bill_id = ?`)
      .all(bill.id) as BillItem[];
    const shares = db
      .prepare(
        `SELECT s.* FROM item_shares s JOIN bill_items i ON i.id = s.item_id WHERE i.bill_id = ?`,
      )
      .all(bill.id) as ItemShare[];
    const contrib = computeBillContributions(bill, items, shares);

    // Each contributor owes the payer
    for (const [uid, amt] of contrib) {
      if (uid === bill.paid_by) continue;
      net.set(uid, (net.get(uid) ?? 0) - amt);
      net.set(bill.paid_by, (net.get(bill.paid_by) ?? 0) + amt);
    }
  }

  for (const s of settlements) {
    // from_user paid to_user `amount` -> from's net goes up, to's net goes down
    net.set(s.from_user, (net.get(s.from_user) ?? 0) + s.amount);
    net.set(s.to_user, (net.get(s.to_user) ?? 0) - s.amount);
  }

  return Array.from(net.entries()).map(([user_id, n]) => ({
    user_id,
    net: Number(n.toFixed(2)),
  }));
}

/** Greedy debt simplification: who-pays-who suggestions. */
export function simplifyDebts(balances: UserBalance[]): Transfer[] {
  const creditors = balances
    .filter((b) => b.net > 0.005)
    .map((b) => ({ ...b }))
    .sort((a, b) => b.net - a.net);
  const debtors = balances
    .filter((b) => b.net < -0.005)
    .map((b) => ({ ...b, net: -b.net }))
    .sort((a, b) => b.net - a.net);

  const out: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].net, creditors[j].net);
    out.push({
      from: debtors[i].user_id,
      to: creditors[j].user_id,
      amount: Number(amount.toFixed(2)),
    });
    debtors[i].net -= amount;
    creditors[j].net -= amount;
    if (debtors[i].net < 0.005) i++;
    if (creditors[j].net < 0.005) j++;
  }
  return out;
}
