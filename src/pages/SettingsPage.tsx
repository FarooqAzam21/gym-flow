import { Building2, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Card, PageTitle } from '../components/dashboard/Ui';
import { authService, type AuthGym, type AuthUser } from '../services/authService';

export function SettingsPage() {
  const [account, setAccount] = useState<(AuthUser & { gym: AuthGym }) | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void authService.me()
      .then((result) => { if (active) setAccount(result); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load workspace settings.'); });
    return () => { active = false; };
  }, []);

  return <>
    <PageTitle title="Workspace settings" description="Live gym and account information from your GymFlow workspace." />
    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-xs text-rose-200">{error}</p>}
    {!account && !error && <Card className="p-8 text-center text-sm text-zinc-500">Loading workspace settings…</Card>}
    {account && <div className="grid gap-5 lg:grid-cols-2">
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-400/10 text-sky-300"><Building2 size={17} /></span><div><h2 className="text-sm font-semibold text-white">Gym workspace</h2><p className="mt-1 text-xs text-zinc-500">Organization profile used by your live records.</p></div></div>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Setting label="Gym name" value={account.gym.name} />
          <Setting label="Workspace status" value={account.gym.is_active ? 'Active' : 'Inactive'} />
          <Setting label="Contact email" value={account.gym.email} />
          <Setting label="Phone" value={account.gym.phone} />
          <Setting label="Address" value={account.gym.address || 'Not provided'} />
          <Setting label="Currency" value={account.gym.currency} />
          <Setting label="Timezone" value={account.gym.timezone} />
        </dl>
      </Card>
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-400/10 text-violet-300"><UserRound size={17} /></span><div><h2 className="text-sm font-semibold text-white">Signed-in account</h2><p className="mt-1 text-xs text-zinc-500">Your authenticated GymFlow profile.</p></div></div>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Setting label="Name" value={account.full_name} />
          <Setting label="Role" value={account.role} />
          <Setting label="Email" value={account.email} />
          <Setting label="Phone" value={account.phone} />
          <Setting label="Account status" value={account.is_active ? 'Active' : 'Inactive'} />
        </dl>
      </Card>
      <Card className="p-5 text-xs leading-relaxed text-zinc-400 lg:col-span-2">
        Profile editing, logo uploads, notification preferences, and configurable role permissions are not available through the current API. No local-only settings are shown or saved.
      </Card>
    </div>}
  </>;
}

function Setting({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-[11px] text-zinc-500">{label}</dt><dd className="mt-1 break-words text-sm text-zinc-200">{value}</dd></div>;
}
