import { requireUser } from '@/lib/auth';
import { assertMember } from '@/lib/groups';
import { createSettlement, listSettlements } from '@/lib/settlements';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    assertMember(id, user.id);
    return ok({ settlements: listSettlements(id) });
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    assertMember(id, user.id);
    const body = await req.json();
    const settlement = createSettlement({
      group_id: id,
      from_user: body.from_user,
      to_user: body.to_user,
      amount: Number(body.amount),
      note: body.note ?? null,
    });
    return ok({ settlement });
  });
}
