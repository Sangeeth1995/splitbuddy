import { requireUser } from '@/lib/auth';
import { assertMember } from '@/lib/groups';
import { computeGroupBalances, simplifyDebts } from '@/lib/balances';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    assertMember(id, user.id);
    const balances = computeGroupBalances(id);
    const transfers = simplifyDebts(balances);
    return ok({ balances, transfers });
  });
}
