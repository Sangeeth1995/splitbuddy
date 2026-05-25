import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { listGroupsForUser } from '@/lib/groups';
import AppShell from '@/components/AppShell';
import GroupActions from '@/components/GroupActions';

export default async function GroupsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  const groups = listGroupsForUser(user.id);

  return (
    <AppShell user={user}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your groups</h1>
          <p className="text-sm text-text-muted mt-1">Roommates, trips, recurring dinners.</p>
        </div>
      </div>

      <GroupActions />

      {groups.length === 0 ? (
        <div className="card p-10 text-center mt-6">
          <div className="text-4xl mb-3">👋</div>
          <h2 className="font-medium mb-1">No groups yet</h2>
          <p className="text-sm text-text-muted">Create one above to get started.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3 mt-6">
          {groups.map((g) => (
            <Link
              key={g.id}
              href={`/groups/${g.id}`}
              className="card p-5 hover:border-border-strong hover:bg-bg-raised transition group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-brand-soft flex items-center justify-center text-brand font-semibold">
                  {g.name.slice(0, 1).toUpperCase()}
                </div>
                <span className="chip">{g.code}</span>
              </div>
              <div className="font-medium group-hover:text-brand transition">{g.name}</div>
              <div className="text-xs text-text-muted mt-1">
                {g.member_count} member{g.member_count === 1 ? '' : 's'} · {g.currency}
              </div>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
