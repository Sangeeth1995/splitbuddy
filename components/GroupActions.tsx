'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { COMMON_CURRENCIES } from '@/lib/currencies';

function detectDefaultCurrency(): string {
  try {
    const region =
      new Intl.Locale(navigator.language).maximize().region ?? 'US';
    const map: Record<string, string> = {
      US: 'USD', GB: 'GBP', IE: 'EUR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR',
      NL: 'EUR', PT: 'EUR', BE: 'EUR', AT: 'EUR', FI: 'EUR', GR: 'EUR',
      IN: 'INR', CA: 'CAD', AU: 'AUD', JP: 'JPY', SG: 'SGD', AE: 'AED', CH: 'CHF',
    };
    return map[region] ?? 'USD';
  } catch {
    return 'USD';
  }
}

export default function GroupActions() {
  const router = useRouter();
  const [mode, setMode] = useState<'create' | 'join' | null>(null);
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<string>(() =>
    typeof navigator === 'undefined' ? 'USD' : detectDefaultCurrency(),
  );
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'create') {
        const res = await fetch('/api/groups', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name, currency }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        router.push(`/groups/${data.group.id}`);
      } else {
        const res = await fetch('/api/groups/join', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        router.push(`/groups/${data.group.id}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setLoading(false);
    }
  }

  if (!mode) {
    return (
      <div className="flex gap-2">
        <button onClick={() => setMode('create')} className="btn-primary flex-1 sm:flex-initial">
          + New group
        </button>
        <button onClick={() => setMode('join')} className="btn-secondary flex-1 sm:flex-initial">
          Join with code
        </button>
      </div>
    );
  }

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-medium">{mode === 'create' ? 'Create a new group' : 'Join a group'}</h3>
        <button
          type="button"
          onClick={() => {
            setMode(null);
            setError(null);
          }}
          className="text-sm text-text-dim hover:text-text-muted"
        >
          Cancel
        </button>
      </div>
      <form onSubmit={submit} className="space-y-3">
        {mode === 'create' ? (
          <>
            <input
              autoFocus
              className="input"
              placeholder="Apartment 4B"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <div>
              <label className="block text-xs font-medium text-text-muted uppercase tracking-wider mb-1.5">
                Currency
              </label>
              <select
                className="input"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {COMMON_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.symbol} {c.code} — {c.label}
                  </option>
                ))}
              </select>
            </div>
          </>
        ) : (
          <input
            autoFocus
            className="input uppercase tracking-widest text-center font-mono"
            placeholder="ABC123"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
          />
        )}
        {error && <div className="text-sm text-danger">{error}</div>}
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Working…' : mode === 'create' ? 'Create group' : 'Join group'}
        </button>
      </form>
    </div>
  );
}
