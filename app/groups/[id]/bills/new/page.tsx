import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { assertMember, getGroup, listMembers } from '@/lib/groups';
import AppShell from '@/components/AppShell';
import NewBillForm from '@/components/NewBillForm';

export default async function NewBillPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  const { id } = await params;
  const group = getGroup(id);
  if (!group) redirect('/groups');
  assertMember(id, user.id);
  const members = listMembers(id);

  return (
    <AppShell user={user}>
      <NewBillForm group={group} members={members} currentUserId={user.id} />
    </AppShell>
  );
}
