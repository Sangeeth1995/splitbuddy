import { requireUser } from '@/lib/auth';
import { createGroup, listGroupsForUser } from '@/lib/groups';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    return ok({ groups: listGroupsForUser(user.id) });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await req.json().catch(() => ({}));
    const group = createGroup({
      name: body.name ?? 'New group',
      currency: body.currency ?? 'USD',
      userId: user.id,
    });
    return ok({ group });
  });
}
