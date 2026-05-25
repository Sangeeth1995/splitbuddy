import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { assertMember, getGroup, listMembers } from '@/lib/groups';
import { listBillsForGroup } from '@/lib/bills';
import { computeGroupBalances, simplifyDebts } from '@/lib/balances';
import { listSettlements } from '@/lib/settlements';
import AppShell from '@/components/AppShell';
import GroupHeader from '@/components/GroupHeader';
import BalancesView from '@/components/BalancesView';
import BillList from '@/components/BillList';

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  const { id } = await params;
  const group = getGroup(id);
  if (!group) redirect('/groups');
  assertMember(id, user.id);

  const members = listMembers(id);
  const bills = listBillsForGroup(id);
  const balances = computeGroupBalances(id);
  const transfers = simplifyDebts(balances);
  const settlements = listSettlements(id);

  return (
    <AppShell user={user}>
      <GroupHeader group={group} members={members} currentUserId={user.id} />

      <div className="mb-6">
        <BalancesView
          group={group}
          members={members}
          balances={balances}
          transfers={transfers}
          currentUserId={user.id}
        />
      </div>

      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold tracking-tight">Activity</h2>
        <Link href={`/groups/${id}/bills/new`} className="btn-primary">
          + Add bill
        </Link>
      </div>

      <BillList
        group={group}
        bills={bills}
        members={members}
        settlements={settlements}
      />
    </AppShell>
  );
}
