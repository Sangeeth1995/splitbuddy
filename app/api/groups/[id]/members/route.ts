import { requireUser } from '@/lib/auth';
import { addMemberByEmail, assertMember, listMembers } from '@/lib/groups';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    assertMember(id, user.id);
    return ok({ members: listMembers(id) });
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    assertMember(id, user.id);
    const body = await req.json().catch(() => ({}));
    if (!body.email) throw new Error('email required');
    const added = addMemberByEmail(id, body.email, body.name ?? '');
    return ok({ member: added });
  });
}
