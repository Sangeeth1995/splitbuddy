import { NextResponse } from 'next/server';

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function err(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function handle<T>(fn: () => Promise<T>) {
  return fn().catch((e: unknown) => {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === 'UNAUTHORIZED') return err('Not signed in', 401);
    if (msg === 'FORBIDDEN') return err('Forbidden', 403);
    if (msg === 'NOT_FOUND') return err('Not found', 404);
    console.error('[api]', e);
    return err(msg || 'Server error', 500);
  });
}
