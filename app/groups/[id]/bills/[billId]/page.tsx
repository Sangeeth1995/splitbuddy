import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { assertMember, getGroup, listMembers } from '@/lib/groups';
import { getBill } from '@/lib/bills';
import { computeBillContributions } from '@/lib/balances';
import AppShell from '@/components/AppShell';
import BillDetail from '@/components/BillDetail';

export default async function BillPage({
  params,
}: {
  params: Promise<{ id: string; billId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  const { id, billId } = await params;
  const group = getGroup(id);
  if (!group) redirect('/groups');
  assertMember(id, user.id);

  const data = getBill(billId);
  if (!data || data.bill.group_id !== id) redirect(`/groups/${id}`);

  const contributions = computeBillContributions(data.bill, data.items, data.shares);
  const members = listMembers(id);

  return (
    <AppShell user={user}>
      <div className="flex items-center gap-3 mb-5">
        <Link
          href={`/groups/${id}`}
          className="w-9 h-9 rounded-full bg-bg-raised border border-border hover:bg-bg-hover flex items-center justify-center"
        >
          ←
        </Link>
        <h1 className="text-xl font-semibold tracking-tight truncate">{data.bill.title}</h1>
      </div>

      <BillDetail
        group={group}
        bill={data.bill}
        items={data.items}
        shares={data.shares}
        members={members}
        contributions={Array.from(contributions.entries()).map(([user_id, amount]) => ({
          user_id,
          amount: Number(amount.toFixed(2)),
        }))}
        currentUserId={user.id}
      />
    </AppShell>
  );
}
