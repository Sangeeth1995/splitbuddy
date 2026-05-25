import { requireUser } from '@/lib/auth';
import { assertMember, getGroup, updateGroup } from '@/lib/groups';
import { isSupportedCurrency } from '@/lib/currencies';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    assertMember(id, user.id);
    const group = getGroup(id);
    if (!group) throw new Error('NOT_FOUND');
    return ok({ group });
  });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    assertMember(id, user.id);
    const body = await req.json().catch(() => ({}));
    if (body.currency && !isSupportedCurrency(String(body.currency).toUpperCase())) {
      throw new Error('Unsupported currency');
    }
    const group = updateGroup(id, {
      name: body.name,
      currency: body.currency,
    });
    return ok({ group });
  });
}
