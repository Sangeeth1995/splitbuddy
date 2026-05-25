'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Avatar from './Avatar';
import { money, timeAgo } from '@/lib/format';
import type { Bill, BillItem, Group, ItemShare, User } from '@/lib/db';

export default function BillDetail({
  group,
  bill,
  items,
  shares,
  members,
  contributions,
  currentUserId,
}: {
  group: Group;
  bill: Bill;
  items: BillItem[];
  shares: ItemShare[];
  members: User[];
  contributions: { user_id: string; amount: number }[];
  currentUserId: string;
}) {
  const router = useRouter();
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const sharesByItem = new Map<string, ItemShare[]>();
  for (const s of shares) {
    const arr = sharesByItem.get(s.item_id) ?? [];
    arr.push(s);
    sharesByItem.set(s.item_id, arr);
  }
  const payer = memberMap.get(bill.paid_by);
  const [deleting, setDeleting] = useState(false);

  async function del() {
    if (!confirm('Delete this bill? This affects balances.')) return;
    setDeleting(true);
    const res = await fetch(`/api/bills/${bill.id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push(`/groups/${group.id}`);
      router.refresh();
    } else {
      setDeleting(false);
      alert('Delete failed');
    }
  }

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            {payer && <Avatar user={payer} size={36} />}
            <div>
              <div className="text-sm">
                <span className="font-medium">{payer?.name ?? 'Someone'}</span>
                <span className="text-text-muted"> paid</span>
              </div>
              <div className="text-xs text-text-muted">
                {timeAgo(bill.created_at)} · {bill.category ?? 'other'}
              </div>
            </div>
          </div>
          <div className="text-2xl font-semibold tabular-nums">
            {money(bill.total, group.currency)}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-xs text-center">
          <Stat label="Subtotal" value={money(bill.subtotal, group.currency)} />
          <Stat label="Tax" value={money(bill.tax, group.currency)} />
          <Stat label="Tip" value={money(bill.tip, group.currency)} />
          <Stat label="Fees" value={money(bill.fees, group.currency)} />
        </div>
        {bill.notes && (
          <div className="mt-3 pt-3 border-t border-border text-sm text-text-muted">
            {bill.notes}
          </div>
        )}
      </div>

      <div className="card p-5">
        <h3 className="font-medium mb-3">Per-person breakdown</h3>
        <div className="space-y-2">
          {contributions
            .sort((a, b) => b.amount - a.amount)
            .map((c) => {
              const m = memberMap.get(c.user_id);
              if (!m) return null;
              const isPayer = c.user_id === bill.paid_by;
              return (
                <div
                  key={c.user_id}
                  className="flex items-center gap-3 p-3 rounded-xl bg-bg-raised border border-border"
                >
                  <Avatar user={m} size={32} />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">
                      {m.id === currentUserId ? 'You' : m.name}
                    </div>
                    {isPayer && <div className="text-xs text-text-muted">Paid the bill</div>}
                  </div>
                  <div className="text-right">
                    <div className="font-semibold tabular-nums">
                      {money(c.amount, group.currency)}
                    </div>
                    {!isPayer && (
                      <div className="text-xs text-text-muted">owes {payer?.name}</div>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      <div className="card p-5">
        <h3 className="font-medium mb-3">Items</h3>
        <div className="space-y-2">
          {items.map((it) => {
            const itemShares = sharesByItem.get(it.id) ?? [];
            const itemTotal = it.price * it.qty;
            return (
              <div key={it.id} className="p-3 rounded-xl bg-bg-raised border border-border">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">{it.name}</div>
                    {it.qty !== 1 && (
                      <div className="text-xs text-text-muted">
                        {it.qty} × {money(it.price, group.currency)}
                      </div>
                    )}
                  </div>
                  <div className="font-semibold tabular-nums">
                    {money(itemTotal, group.currency)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {itemShares.length === 0 ? (
                    <span className="text-xs text-text-dim">Unassigned</span>
                  ) : (
                    itemShares.map((s) => {
                      const m = memberMap.get(s.user_id);
                      if (!m) return null;
                      return (
                        <span
                          key={s.user_id}
                          className="inline-flex items-center gap-1 chip"
                        >
                          <Avatar user={m} size={14} />
                          {m.id === currentUserId ? 'You' : m.name}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <button
        onClick={del}
        disabled={deleting}
        className="btn-danger w-full"
      >
        {deleting ? 'Deleting…' : 'Delete bill'}
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-bg-raised border border-border p-2">
      <div className="text-text-muted">{label}</div>
      <div className="font-semibold tabular-nums mt-0.5">{value}</div>
    </div>
  );
}
