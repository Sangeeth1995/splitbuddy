'use client';
import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Avatar from './Avatar';
import { money } from '@/lib/format';
import { prepareImageForUpload } from '@/lib/image-client';
import type { Group, User } from '@/lib/db';

type DraftItem = {
  key: string;
  name: string;
  qty: number;
  price: number; // line total
  owners: Set<string>;
};

const CATEGORIES = ['groceries', 'dining', 'utilities', 'entertainment', 'transport', 'household', 'travel', 'other'] as const;

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export default function NewBillForm({
  group,
  members,
  currentUserId,
}: {
  group: Group;
  members: User[];
  currentUserId: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('other');
  const [paidBy, setPaidBy] = useState<string>(currentUserId);
  const [tax, setTax] = useState<string>('');
  const [tip, setTip] = useState<string>('');
  const [fees, setFees] = useState<string>('');
  const [extrasMode, setExtrasMode] = useState<'proportional' | 'equal'>('proportional');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [defaultOwners, setDefaultOwners] = useState<Set<string>>(new Set([currentUserId]));

  const subtotal = useMemo(
    () => items.reduce((s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 1), 0),
    [items],
  );
  const extras = (Number(tax) || 0) + (Number(tip) || 0) + (Number(fees) || 0);
  const total = subtotal + extras;

  const unassignedCount = items.filter((it) => it.owners.size === 0).length;

  async function handleScan(file: File) {
    setScanning(true);
    setScanError(null);
    try {
      const prepared = await prepareImageForUpload(file);
      const fd = new FormData();
      fd.append('image', prepared);
      const res = await fetch('/api/scan', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Scan failed');
      const s = data.scanned;
      if (s.title && !title) setTitle(s.title);
      if (s.category) setCategory(s.category);
      setTax(String(s.tax || ''));
      setTip(String(s.tip || ''));
      setFees(String(s.fees || ''));
      if (s.notes && !notes) setNotes(s.notes);
      setItems((cur) => [
        ...cur,
        ...s.items.map((it: { name: string; price: number; qty: number }) => ({
          key: uid(),
          name: it.name,
          qty: it.qty || 1,
          price: it.price || 0,
          owners: new Set<string>(defaultOwners),
        })),
      ]);
    } catch (e) {
      setScanError(e instanceof Error ? e.message : 'Scan failed');
    } finally {
      setScanning(false);
    }
  }

  function addBlankItem() {
    setItems((cur) => [
      ...cur,
      { key: uid(), name: '', qty: 1, price: 0, owners: new Set(defaultOwners) },
    ]);
  }

  function updateItem(key: string, patch: Partial<Omit<DraftItem, 'key' | 'owners'>>) {
    setItems((cur) => cur.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  }

  function toggleOwner(itemKey: string, userId: string) {
    setItems((cur) =>
      cur.map((it) => {
        if (it.key !== itemKey) return it;
        const next = new Set(it.owners);
        if (next.has(userId)) next.delete(userId);
        else next.add(userId);
        return { ...it, owners: next };
      }),
    );
  }

  function setItemOwners(itemKey: string, ownerIds: string[]) {
    setItems((cur) =>
      cur.map((it) => (it.key === itemKey ? { ...it, owners: new Set(ownerIds) } : it)),
    );
  }

  function removeItem(key: string) {
    setItems((cur) => cur.filter((it) => it.key !== key));
    setSelectedKeys((cur) => {
      const next = new Set(cur);
      next.delete(key);
      return next;
    });
  }

  function toggleSelect(key: string) {
    setSelectedKeys((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function bulkSetOwners(ownerIds: string[]) {
    if (selectedKeys.size === 0) return;
    setItems((cur) =>
      cur.map((it) => (selectedKeys.has(it.key) ? { ...it, owners: new Set(ownerIds) } : it)),
    );
  }

  // 3-state per member across all selected items: 'all' | 'some' | 'none'
  function bulkOwnerState(userId: string): 'all' | 'some' | 'none' {
    const sel = items.filter((it) => selectedKeys.has(it.key));
    if (sel.length === 0) return 'none';
    const n = sel.filter((it) => it.owners.has(userId)).length;
    if (n === sel.length) return 'all';
    if (n > 0) return 'some';
    return 'none';
  }

  // Toggle a single member across all selected items.
  // If everyone already has them -> remove from all. Otherwise -> add to all.
  function bulkToggleOwner(userId: string) {
    if (selectedKeys.size === 0) return;
    const state = bulkOwnerState(userId);
    setItems((cur) =>
      cur.map((it) => {
        if (!selectedKeys.has(it.key)) return it;
        const next = new Set(it.owners);
        if (state === 'all') next.delete(userId);
        else next.add(userId);
        return { ...it, owners: next };
      }),
    );
  }

  function toggleDefaultOwner(uid: string) {
    setDefaultOwners((cur) => {
      const next = new Set(cur);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }

  async function save() {
    setSaveError(null);
    if (items.length === 0) {
      setSaveError('Add at least one item.');
      return;
    }
    if (unassignedCount > 0) {
      setSaveError(`${unassignedCount} item${unassignedCount === 1 ? '' : 's'} have no owners. Assign or remove them.`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/bills`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: title || 'Untitled bill',
          category,
          paid_by: paidBy,
          tax: Number(tax) || 0,
          tip: Number(tip) || 0,
          fees: Number(fees) || 0,
          extras_split_mode: extrasMode,
          notes,
          items: items.map((it) => ({
            name: it.name || 'Item',
            qty: it.qty,
            price: it.price,
            shareUserIds: Array.from(it.owners),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Save failed');
      router.push(`/groups/${group.id}`);
      router.refresh();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-3 mb-5">
        <Link
          href={`/groups/${group.id}`}
          className="w-9 h-9 rounded-full bg-bg-raised border border-border hover:bg-bg-hover flex items-center justify-center"
        >
          ←
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">New bill</h1>
      </div>

      <div className="space-y-5">
        {/* Title & payer card */}
        <div className="card p-5 space-y-4">
          <input
            className="input text-base"
            placeholder="What was it? e.g. Trader Joe's run"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-muted uppercase tracking-wider mb-2">
                Paid by
              </label>
              <select
                className="input"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id === currentUserId ? `You (${m.name})` : m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-text-muted uppercase tracking-wider mb-2">
                Category
              </label>
              <select
                className="input capitalize"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Scan + default owners card */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium">Items</h3>
            <div className="text-sm text-text-muted tabular-nums">
              Subtotal {money(subtotal, group.currency)}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={scanning}
              className="btn-primary flex-1 sm:flex-initial"
            >
              {scanning ? (
                <>
                  <span className="inline-block w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Scanning…
                </>
              ) : (
                <>📷 Scan receipt</>
              )}
            </button>
            <button type="button" onClick={addBlankItem} className="btn-secondary flex-1 sm:flex-initial">
              + Add item
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleScan(f);
                e.target.value = '';
              }}
            />
          </div>

          {scanError && (
            <div className="text-sm text-danger mb-3 p-3 rounded-lg bg-danger/10 border border-danger/20">
              {scanError}
            </div>
          )}

          <div className="text-xs text-text-muted mb-2">
            Default owners for new items (tap to toggle):
          </div>
          <div className="flex flex-wrap gap-1.5 mb-4">
            {members.map((m) => {
              const active = defaultOwners.has(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleDefaultOwner(m.id)}
                  className={active ? 'chip chip-active' : 'chip'}
                >
                  <Avatar user={m} size={16} />
                  {m.id === currentUserId ? 'You' : m.name}
                </button>
              );
            })}
          </div>

          {items.length > 0 && (
            <>
              {selectedKeys.size > 0 && (
                <div className="rounded-xl border border-brand/30 bg-brand-soft p-3 mb-3 sticky top-16 z-10 backdrop-blur">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs text-text-muted">
                      Editing {selectedKeys.size} item{selectedKeys.size === 1 ? '' : 's'} —
                      tap members to toggle
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedKeys(new Set())}
                      className="text-xs text-text-dim hover:text-text-muted"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => {
                      const state = bulkOwnerState(m.id);
                      const cls =
                        state === 'all'
                          ? 'chip chip-active'
                          : state === 'some'
                          ? 'chip border-brand/60 text-text bg-brand-soft/60'
                          : 'chip';
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => bulkToggleOwner(m.id)}
                          className={cls}
                          title={
                            state === 'all'
                              ? 'On all selected items'
                              : state === 'some'
                              ? 'On some selected items'
                              : 'On none'
                          }
                        >
                          <Avatar user={m} size={16} />
                          {m.id === currentUserId ? 'You' : m.name}
                          {state === 'some' && <span className="text-text-dim">·</span>}
                        </button>
                      );
                    })}
                    <div className="w-full h-px bg-border my-1" />
                    <button
                      type="button"
                      onClick={() => bulkSetOwners(members.map((m) => m.id))}
                      className="chip hover:chip-active"
                    >
                      Everyone
                    </button>
                    <button
                      type="button"
                      onClick={() => bulkSetOwners([currentUserId])}
                      className="chip hover:chip-active"
                    >
                      Just me
                    </button>
                    <button
                      type="button"
                      onClick={() => bulkSetOwners([])}
                      className="chip hover:border-warning/40 hover:text-warning"
                    >
                      Clear owners
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {items.map((it) => (
                  <ItemRow
                    key={it.key}
                    item={it}
                    members={members}
                    currentUserId={currentUserId}
                    currency={group.currency}
                    selected={selectedKeys.has(it.key)}
                    onToggleSelect={() => toggleSelect(it.key)}
                    onChange={(p) => updateItem(it.key, p)}
                    onToggleOwner={(uid) => toggleOwner(it.key, uid)}
                    onSetOwners={(ids) => setItemOwners(it.key, ids)}
                    onRemove={() => removeItem(it.key)}
                  />
                ))}
              </div>
            </>
          )}

          {items.length === 0 && (
            <div className="text-center py-8 text-sm text-text-muted">
              No items yet. Scan a receipt or add manually.
            </div>
          )}
        </div>

        {/* Extras */}
        <div className="card p-5">
          <h3 className="font-medium mb-3">Tax, tip & fees</h3>
          <div className="grid grid-cols-3 gap-2 mb-4">
            <NumInput label="Tax" value={tax} onChange={setTax} />
            <NumInput label="Tip" value={tip} onChange={setTip} />
            <NumInput label="Fees" value={fees} onChange={setFees} />
          </div>
          <div className="text-xs text-text-muted mb-2">Split extras</div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setExtrasMode('proportional')}
              className={
                extrasMode === 'proportional'
                  ? 'btn-secondary border-brand text-brand'
                  : 'btn-secondary'
              }
            >
              Proportional to items
            </button>
            <button
              type="button"
              onClick={() => setExtrasMode('equal')}
              className={
                extrasMode === 'equal'
                  ? 'btn-secondary border-brand text-brand'
                  : 'btn-secondary'
              }
            >
              Equally among everyone
            </button>
          </div>
        </div>

        {/* Notes */}
        <div className="card p-5">
          <h3 className="font-medium mb-3">Notes (optional)</h3>
          <textarea
            className="input min-h-[60px] resize-y"
            placeholder="Any extra context…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {/* Sticky footer */}
        <div className="sticky bottom-3 z-20 card p-4 backdrop-blur bg-bg-subtle/95">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-xs text-text-muted">Total</div>
              <div className="text-xl font-semibold tabular-nums">
                {money(total, group.currency)}
              </div>
            </div>
            {unassignedCount > 0 && (
              <div className="text-xs text-warning">
                {unassignedCount} unassigned
              </div>
            )}
          </div>
          {saveError && <div className="text-sm text-danger mb-2">{saveError}</div>}
          <button onClick={save} disabled={saving} className="btn-primary w-full">
            {saving ? 'Saving…' : 'Save bill'}
          </button>
        </div>
      </div>
    </>
  );
}

function NumInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-text-muted mb-1">{label}</label>
      <input
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0"
        className="input text-right tabular-nums"
        placeholder="0.00"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function ItemRow({
  item,
  members,
  currentUserId,
  currency,
  selected,
  onToggleSelect,
  onChange,
  onToggleOwner,
  onSetOwners,
  onRemove,
}: {
  item: DraftItem;
  members: User[];
  currentUserId: string;
  currency: string;
  selected: boolean;
  onToggleSelect: () => void;
  onChange: (p: Partial<Omit<DraftItem, 'key' | 'owners'>>) => void;
  onToggleOwner: (userId: string) => void;
  onSetOwners: (userIds: string[]) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const total = (Number(item.price) || 0) * (Number(item.qty) || 1);
  const ownersList = members.filter((m) => item.owners.has(m.id));
  const allSelected = item.owners.size === members.length;

  return (
    <div
      className={`rounded-xl border p-3 transition ${
        selected ? 'border-brand bg-brand-soft/40' : item.owners.size === 0 ? 'border-warning/40 bg-warning/5' : 'border-border bg-bg-raised'
      }`}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onToggleSelect}
          className={`mt-2 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
            selected ? 'bg-brand border-brand' : 'border-border'
          }`}
          aria-label="Select item"
        >
          {selected && (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
              <path d="M5 12l5 5L20 7" />
            </svg>
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex gap-2 items-start">
            <input
              className="input py-2 flex-1"
              placeholder="Item name"
              value={item.name}
              onChange={(e) => onChange({ name: e.target.value })}
            />
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              className="input py-2 w-24 text-right tabular-nums"
              placeholder="0.00"
              value={item.price || ''}
              onChange={(e) => onChange({ price: Number(e.target.value) || 0 })}
            />
          </div>

          {item.qty !== 1 && (
            <div className="text-xs text-text-muted mt-1">
              {item.qty} × {money(item.price / Math.max(item.qty, 1), currency)} = {money(total, currency)}
            </div>
          )}

          {/* Owner chips */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {ownersList.length > 0 ? (
              <div className="flex items-center -space-x-1 mr-1">
                {ownersList.slice(0, 4).map((m) => (
                  <Avatar key={m.id} user={m} size={22} ring />
                ))}
                {ownersList.length > 4 && (
                  <div className="w-[22px] h-[22px] rounded-full bg-bg-raised border border-border flex items-center justify-center text-[10px] font-semibold">
                    +{ownersList.length - 4}
                  </div>
                )}
              </div>
            ) : (
              <span className="text-xs text-warning">Unassigned</span>
            )}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="text-xs text-text-muted hover:text-text underline-offset-2 hover:underline ml-1"
            >
              {open ? 'Done' : 'Assign'}
            </button>
            <button
              type="button"
              onClick={onRemove}
              className="text-xs text-text-dim hover:text-danger ml-auto"
              aria-label="Remove"
            >
              ✕
            </button>
          </div>

          {open && (
            <div className="mt-3 p-3 rounded-lg bg-bg border border-border">
              <div className="flex flex-wrap gap-1.5 mb-2">
                {members.map((m) => {
                  const active = item.owners.has(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onToggleOwner(m.id)}
                      className={active ? 'chip chip-active' : 'chip'}
                    >
                      <Avatar user={m} size={16} />
                      {m.id === currentUserId ? 'You' : m.name}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onSetOwners(allSelected ? [currentUserId] : members.map((m) => m.id))
                  }
                  className="chip"
                >
                  {allSelected ? 'Just me' : 'Everyone'}
                </button>
                <div className="flex items-center gap-1 ml-auto">
                  <label className="text-xs text-text-muted">Qty</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className="input py-1 w-16 text-right text-xs"
                    value={item.qty}
                    onChange={(e) => onChange({ qty: Math.max(1, Number(e.target.value) || 1) })}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
