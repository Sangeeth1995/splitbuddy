import { requireUser } from '@/lib/auth';
import { assertMember } from '@/lib/groups';
import { deleteBill, getBill } from '@/lib/bills';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const data = getBill(id);
    if (!data) throw new Error('NOT_FOUND');
    assertMember(data.bill.group_id, user.id);
    return ok(data);
  });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const data = getBill(id);
    if (!data) throw new Error('NOT_FOUND');
    assertMember(data.bill.group_id, user.id);
    deleteBill(id);
    return ok({ ok: true });
  });
}
