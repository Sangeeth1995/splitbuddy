import { requireUser } from '@/lib/auth';
import { joinGroupByCode } from '@/lib/groups';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));
    if (!body.code) throw new Error('code required');
    const group = joinGroupByCode(body.code, user.id);
    return ok({ group });
  });
}
