'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Avatar from './Avatar';
import { money } from '@/lib/format';
import type { Group, User } from '@/lib/db';
import type { Transfer, UserBalance } from '@/lib/balances';

export default function BalancesView({
  group,
  members,
  balances,
  transfers,
  currentUserId,
}: {
  group: Group;
  members: User[];
  balances: UserBalance[];
  transfers: Transfer[];
  currentUserId: string;
}) {
  const router = useRouter();
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const balanceMap = new Map(balances.map((b) => [b.user_id, b.net]));
  const myNet = balanceMap.get(currentUserId) ?? 0;

  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function settle(t: Transfer) {
    const key = `${t.from}->${t.to}:${t.amount}`;
    setBusyKey(key);
    try {
      await fetch(`/api/groups/${group.id}/settlements`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from_user: t.from, to_user: t.to, amount: t.amount, note: 'Marked as settled' }),
      });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  const allSettled = transfers.length === 0;

  return (
    <div className="card overflow-hidden">
      <div className="p-5 border-b border-border">
        <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-2">
          Your balance
        </div>
        <div
          className={`text-2xl font-semibold ${
            myNet > 0.005 ? 'text-success' : myNet < -0.005 ? 'text-danger' : 'text-text'
          }`}
        >
          {myNet > 0.005 && `+${money(myNet, group.currency)}`}
          {myNet < -0.005 && `-${money(Math.abs(myNet), group.currency)}`}
          {Math.abs(myNet) < 0.005 && 'All settled up'}
        </div>
        <div className="text-sm text-text-muted mt-1">
          {myNet > 0.005 && 'You are owed'}
          {myNet < -0.005 && 'You owe'}
        </div>
      </div>

      <div className="p-5">
        <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-3">
          Simplified debts
        </div>
        {allSettled ? (
          <div className="text-sm text-text-muted py-2">Nothing to settle. 🎉</div>
        ) : (
          <div className="space-y-2">
            {transfers.map((t) => {
              const from = memberMap.get(t.from);
              const to = memberMap.get(t.to);
              if (!from || !to) return null;
              const involvesMe = t.from === currentUserId || t.to === currentUserId;
              const key = `${t.from}->${t.to}:${t.amount}`;
              return (
                <div
                  key={key}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                    involvesMe ? 'border-brand/30 bg-brand-soft/30' : 'border-border bg-bg-raised'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Avatar user={from} size={28} />
                    <span className="text-sm font-medium truncate">
                      {from.id === currentUserId ? 'You' : from.name}
                    </span>
                    <svg
                      className="text-text-dim flex-shrink-0"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M5 12h14M13 5l7 7-7 7" />
                    </svg>
                    <Avatar user={to} size={28} />
                    <span className="text-sm font-medium truncate">
                      {to.id === currentUserId ? 'You' : to.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="font-semibold tabular-nums">
                      {money(t.amount, group.currency)}
                    </span>
                    {involvesMe && (
                      <button
                        onClick={() => settle(t)}
                        disabled={busyKey === key}
                        className="btn-ghost text-xs px-2.5 py-1"
                        title="Mark as paid"
                      >
                        {busyKey === key ? '…' : 'Settle'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
