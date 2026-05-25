import { loginOrCreate } from '@/lib/auth';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    const user = await loginOrCreate(body.email ?? '', body.name ?? '');
    return ok({ user });
  });
}
