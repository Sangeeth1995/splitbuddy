import { logout } from '@/lib/auth';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function POST() {
  return handle(async () => {
    await logout();
    return ok({ ok: true });
  });
}
