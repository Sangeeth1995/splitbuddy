import Link from 'next/link';
import Avatar from './Avatar';
import { money, timeAgo } from '@/lib/format';
import type { Bill, Group, Settlement, User } from '@/lib/db';

type BillRow = Bill & { payer_name: string };

const CATEGORY_ICON: Record<string, string> = {
  groceries: '🛒',
  dining: '🍽️',
  utilities: '💡',
  entertainment: '🎬',
  transport: '🚗',
  household: '🏠',
  travel: '✈️',
  other: '📄',
};

export default function BillList({
  group,
  bills,
  members,
  settlements,
}: {
  group: Group;
  bills: BillRow[];
  members: User[];
  settlements: Settlement[];
}) {
  const memberMap = new Map(members.map((m) => [m.id, m]));

  type Entry =
    | { kind: 'bill'; ts: number; bill: BillRow }
    | { kind: 'settlement'; ts: number; settlement: Settlement };

  const feed: Entry[] = [
    ...bills.map((b) => ({ kind: 'bill' as const, ts: b.created_at, bill: b })),
    ...settlements.map((s) => ({ kind: 'settlement' as const, ts: s.created_at, settlement: s })),
  ].sort((a, b) => b.ts - a.ts);

  if (feed.length === 0) {
    return (
      <div className="card p-10 text-center">
        <div className="text-4xl mb-3">🧾</div>
        <h3 className="font-medium mb-1">No activity yet</h3>
        <p className="text-sm text-text-muted">Add your first bill — scan a receipt or enter manually.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {feed.map((e) => {
        if (e.kind === 'bill') {
          const b = e.bill;
          const icon = CATEGORY_ICON[b.category ?? 'other'] ?? '📄';
          return (
            <Link
              key={b.id}
              href={`/groups/${group.id}/bills/${b.id}`}
              className="card p-4 flex items-center gap-4 hover:bg-bg-raised hover:border-border-strong transition group"
            >
              <div className="w-11 h-11 rounded-xl bg-bg-raised border border-border flex items-center justify-center text-xl flex-shrink-0">
                {icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate group-hover:text-brand transition">
                  {b.title}
                </div>
                <div className="text-xs text-text-muted mt-0.5">
                  {b.payer_name} paid · {timeAgo(b.created_at)}
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="font-semibold tabular-nums">{money(b.total, group.currency)}</div>
                {b.category && <div className="text-xs text-text-dim capitalize mt-0.5">{b.category}</div>}
              </div>
            </Link>
          );
        }
        const s = e.settlement;
        const from = memberMap.get(s.from_user);
        const to = memberMap.get(s.to_user);
        if (!from || !to) return null;
        return (
          <div
            key={s.id}
            className="card p-4 flex items-center gap-4 border-dashed"
          >
            <div className="w-11 h-11 rounded-xl bg-success/10 border border-success/30 flex items-center justify-center text-success flex-shrink-0">
              ✓
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm">
                <span className="font-medium">{from.name}</span>
                <span className="text-text-muted"> paid </span>
                <span className="font-medium">{to.name}</span>
              </div>
              <div className="text-xs text-text-muted mt-0.5">
                Settlement · {timeAgo(s.created_at)}
              </div>
            </div>
            <div className="font-semibold tabular-nums text-success">
              {money(s.amount, group.currency)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
