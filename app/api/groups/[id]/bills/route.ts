import { requireUser } from '@/lib/auth';
import { assertMember } from '@/lib/groups';
import { createBill, listBillsForGroup } from '@/lib/bills';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    assertMember(id, user.id);
    return ok({ bills: listBillsForGroup(id) });
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    assertMember(id, user.id);
    const body = await req.json();
    const bill = createBill(
      {
        group_id: id,
        title: body.title,
        category: body.category,
        paid_by: body.paid_by,
        tax: Number(body.tax) || 0,
        tip: Number(body.tip) || 0,
        fees: Number(body.fees) || 0,
        total: body.total,
        extras_split_mode: body.extras_split_mode === 'equal' ? 'equal' : 'proportional',
        notes: body.notes ?? null,
        items: (body.items ?? []).map((it: { name: string; price: number; qty: number; shareUserIds?: string[] }) => ({
          name: it.name,
          price: Number(it.price) || 0,
          qty: Number(it.qty) || 1,
          shareUserIds: Array.isArray(it.shareUserIds) ? it.shareUserIds : [],
        })),
      },
      user.id,
    );
    return ok({ bill });
  });
}
