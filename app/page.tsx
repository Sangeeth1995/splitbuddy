import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import LoginForm from '@/components/LoginForm';

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect('/groups');

  return (
    <main className="min-h-screen flex flex-col">
      <div className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <div className="mb-10 text-center">
            <div className="inline-flex items-center gap-2 mb-5">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand to-brand-hover flex items-center justify-center text-lg font-bold text-white shadow-lg shadow-brand/30">
                S
              </div>
              <span className="text-xl font-semibold tracking-tight">SplitBuddy</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight mb-3">
              Scan. Split. Settle.
            </h1>
            <p className="text-text-muted leading-relaxed">
              Snap a photo of any receipt. Tap who got what.
              <br className="hidden sm:block" />
              We do the math — down to the last cent.
            </p>
          </div>

          <div className="card p-6 sm:p-7">
            <LoginForm />
          </div>

          <p className="text-center text-xs text-text-dim mt-6">
            No password — your email creates a personal session.
          </p>
        </div>
      </div>
    </main>
  );
}
