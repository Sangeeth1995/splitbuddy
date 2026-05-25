'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Avatar from './Avatar';
import { COMMON_CURRENCIES } from '@/lib/currencies';
import type { Group, User } from '@/lib/db';

export default function GroupHeader({
  group,
  members,
  currentUserId,
}: {
  group: Group;
  members: User[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [showInvite, setShowInvite] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/members`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEmail('');
      setName('');
      setShowInvite(false);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    await navigator.clipboard.writeText(group.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="card p-5 sm:p-6 mb-5">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{group.name}</h1>
          </div>
          <div className="flex items-center gap-3 text-xs text-text-muted">
            <button
              onClick={copyCode}
              className="hover:text-text inline-flex items-center gap-1.5 transition"
            >
              <span className="font-mono tracking-widest">{group.code}</span>
              <span className="text-text-dim">·</span>
              <span>{copied ? 'Copied!' : 'Tap to copy invite code'}</span>
            </button>
            <span className="text-text-dim">·</span>
            <CurrencyPicker group={group} />
          </div>
        </div>
        <button onClick={() => setShowInvite((v) => !v)} className="btn-secondary text-sm">
          {showInvite ? 'Close' : '+ Invite'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {members.map((m) => (
          <div
            key={m.id}
            className="inline-flex items-center gap-2 bg-bg-raised border border-border rounded-full pl-1 pr-3 py-1"
          >
            <Avatar user={m} size={22} />
            <span className="text-xs">
              {m.id === currentUserId ? 'You' : m.name}
            </span>
          </div>
        ))}
      </div>

      {showInvite && (
        <form onSubmit={invite} className="mt-5 pt-5 border-t border-border grid sm:grid-cols-[1fr_1fr_auto] gap-2">
          <input
            type="email"
            className="input"
            placeholder="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className="input"
            placeholder="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Adding…' : 'Add member'}
          </button>
          {err && <div className="sm:col-span-3 text-sm text-danger">{err}</div>}
        </form>
      )}
    </div>
  );
}

function CurrencyPicker({ group }: { group: Group }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const current =
    COMMON_CURRENCIES.find((c) => c.code === group.currency) ?? {
      code: group.currency,
      symbol: group.currency,
      label: group.currency,
    };

  async function change(code: string) {
    if (code === group.currency || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/groups/${group.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ currency: code }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        alert(d.error ?? 'Could not change currency');
        return;
      }
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <span className="relative inline-flex items-center gap-1 hover:text-text transition">
      <span aria-hidden>{current.symbol}</span>
      <span>{current.code}</span>
      <svg
        aria-hidden
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        className="text-text-dim"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
      <select
        aria-label="Change currency"
        disabled={saving}
        value={group.currency}
        onChange={(e) => change(e.target.value)}
        className="absolute inset-0 opacity-0 cursor-pointer"
      >
        {COMMON_CURRENCIES.map((c) => (
          <option key={c.code} value={c.code} className="bg-bg-subtle text-text">
            {c.symbol} {c.code} — {c.label}
          </option>
        ))}
        {!COMMON_CURRENCIES.some((c) => c.code === group.currency) && (
          <option value={group.currency} className="bg-bg-subtle text-text">
            {group.currency}
          </option>
        )}
      </select>
    </span>
  );
}
