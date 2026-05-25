import Link from 'next/link';
import LogoutButton from './LogoutButton';
import type { User } from '@/lib/db';

export default function AppShell({ user, children }: { user: User; children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-bg/70 border-b border-border">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/groups" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand to-brand-hover flex items-center justify-center text-sm font-bold text-white shadow-md shadow-brand/30">
              S
            </div>
            <span className="font-semibold tracking-tight group-hover:text-brand transition">
              SplitBuddy
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-sm text-text-muted">{user.name}</span>
            <div className="w-8 h-8 rounded-full bg-bg-raised border border-border flex items-center justify-center text-xs font-semibold">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 pb-24">{children}</main>
    </div>
  );
}
