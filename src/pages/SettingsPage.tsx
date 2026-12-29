import { Bell, Building2, Check, ImagePlus, LockKeyhole, Save, UserRound } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Badge, Button, Card, Field, PageTitle, SelectField, TextAreaField } from '../components/dashboard/Ui';
import { useGymData } from '../hooks/useGymData';

const currencyOptions = [
  { code: 'PKR', symbol: 'Rs.' },
  { code: 'USD', symbol: '$' },
  { code: 'GBP', symbol: '£' },
  { code: 'EUR', symbol: '€' },
  { code: 'AED', symbol: 'د.إ' },
];

export function SettingsPage() {
  const { data, updateData } = useGymData();
  const [saved, setSaved] = useState(false);
  const [logoError, setLogoError] = useState('');
  const settings = data.settings;

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    updateData((current) => ({
      ...current,
      settings: {
        ...current.settings,
        gymName: String(form.get('gymName')).trim(),
        phone: String(form.get('phone')).trim(),
        email: String(form.get('email')).trim(),
        address: String(form.get('address')).trim(),
        ownerName: String(form.get('ownerName')).trim(),
        ownerEmail: String(form.get('ownerEmail')).trim(),
        currency: String(form.get('currency')),
        currencySymbol: String(form.get('currencySymbol')).trim(),
        renewalReminder: form.has('renewalReminder'),
        paymentReminder: form.has('paymentReminder'),
        attendanceAlerts: form.has('attendanceAlerts'),
        staffCanManageMembers: form.has('staffCanManageMembers'),
        staffCanRecordPayments: form.has('staffCanRecordPayments'),
      },
    }));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };
  const uploadLogo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLogoError('Choose an image file to upload.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setLogoError('Logo must be 1 MB or smaller.');
      return;
    }
    setLogoError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setLogoError('Unable to read this image. Please try another file.');
        return;
      }
      updateData((current) => ({ ...current, settings: { ...current.settings, logoDataUrl: reader.result as string } }));
    };
    reader.onerror = () => setLogoError('Unable to read this image. Please try another file.');
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return <>
    <PageTitle title="Settings" description="Configure gym information, billing preferences and team access." action={<Button type="submit" form="gym-settings-form" variant="primary" icon={saved ? <Check size={16} /> : <Save size={16} />}>{saved ? 'Settings saved' : 'Save settings'}</Button>} />
    <form id="gym-settings-form" onSubmit={save} className="space-y-5">
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-lime-400/10 text-lime-300"><Building2 size={17} /></span><div><h2 className="text-sm font-semibold text-white">Gym information</h2><p className="mt-1 text-xs text-zinc-500">The details your members see on receipts and communications.</p></div></div>
        <div className="mb-5 flex flex-wrap items-center gap-4 rounded-xl border border-white/[0.05] bg-white/[0.02] p-4">
          <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0d0f12]">
            {settings.logoDataUrl ? <img src={settings.logoDataUrl} alt="Gym logo preview" className="h-full w-full object-cover" /> : <Building2 size={22} className="text-zinc-600" />}
          </div>
          <div><p className="text-xs font-medium text-zinc-200">Gym logo</p><p className="mt-1 text-[10px] text-zinc-600">Image file, up to 1 MB.</p><label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-[10px] text-zinc-300 hover:bg-white/[0.05]"><ImagePlus size={13} />Upload image<input type="file" accept="image/*" onChange={uploadLogo} className="sr-only" /></label>{logoError && <p role="alert" className="mt-1 text-[10px] text-rose-300">{logoError}</p>}</div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Gym name" name="gymName" required defaultValue={settings.gymName} /><Field label="Phone number" name="phone" type="tel" required defaultValue={settings.phone} /><Field label="Contact email" name="email" type="email" required defaultValue={settings.email} /><TextAreaField label="Gym address" name="address" rows={2} required defaultValue={settings.address} className="sm:col-span-2" /></div>
      </Card>
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-400/10 text-sky-300"><UserRound size={17} /></span><div><h2 className="text-sm font-semibold text-white">Profile settings</h2><p className="mt-1 text-xs text-zinc-500">Your GymFlow owner account profile.</p></div></div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Owner name" name="ownerName" required defaultValue={settings.ownerName} /><Field label="Owner email" name="ownerEmail" type="email" required defaultValue={settings.ownerEmail} /></div>
      </Card>
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-400/10 text-violet-300"><Building2 size={17} /></span><div><h2 className="text-sm font-semibold text-white">Membership & payment settings</h2><p className="mt-1 text-xs text-zinc-500">Choose how prices and billing reminders appear.</p></div></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Currency" name="currency" defaultValue={settings.currency}>{currencyOptions.map((option) => <option key={option.code} value={option.code}>{option.code} ({option.symbol})</option>)}<option value="CUSTOM">Custom</option></SelectField>
          <Field label="Currency symbol" name="currencySymbol" required defaultValue={settings.currencySymbol} placeholder="Rs." />
        </div>
        <p className="mt-3 text-[11px] text-zinc-600">Prices are displayed with your selected currency symbol. Default currency is PKR (Rs.).</p>
      </Card>
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-400/10 text-amber-300"><Bell size={17} /></span><div><h2 className="text-sm font-semibold text-white">Notification preferences</h2><p className="mt-1 text-xs text-zinc-500">Choose which reminders to enable in this workspace.</p></div></div>
        <div className="divide-y divide-white/[0.05]">
          {[
            ['renewalReminder', 'Membership renewal reminders', 'Get a reminder when members are approaching their expiry date.', settings.renewalReminder],
            ['paymentReminder', 'Payment due reminders', 'Keep outstanding payments visible for follow-up.', settings.paymentReminder],
            ['attendanceAlerts', 'Attendance activity alerts', 'Receive alerts for member check-ins and visits.', settings.attendanceAlerts],
          ].map(([name, label, description, checked]) => <label key={String(name)} className="flex cursor-pointer items-center justify-between gap-4 py-4"><span><span className="block text-xs font-medium text-zinc-200">{label}</span><span className="mt-1 block text-[10px] text-zinc-600">{description}</span></span><input type="checkbox" name={String(name)} defaultChecked={Boolean(checked)} className="h-4 w-4 shrink-0 accent-lime-400" /></label>)}
        </div>
      </Card>
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-400/10 text-rose-300"><LockKeyhole size={17} /></span><div><h2 className="text-sm font-semibold text-white">Staff permissions</h2><p className="mt-1 text-xs text-zinc-500">Control which actions non-owner staff can perform.</p></div></div>
        <div className="divide-y divide-white/[0.05]">
          {[
            ['staffCanManageMembers', 'Manage member profiles', 'Allow staff to add and update member information.', settings.staffCanManageMembers],
            ['staffCanRecordPayments', 'Record payments', 'Allow staff to record member payments.', settings.staffCanRecordPayments],
          ].map(([name, label, description, checked]) => <label key={String(name)} className="flex cursor-pointer items-center justify-between gap-4 py-4"><span><span className="block text-xs font-medium text-zinc-200">{label}</span><span className="mt-1 block text-[10px] text-zinc-600">{description}</span></span><input type="checkbox" name={String(name)} defaultChecked={Boolean(checked)} className="h-4 w-4 shrink-0 accent-lime-400" /></label>)}
        </div>
        <div className="mt-3"><Badge tone="amber">Role permissions are mock UI settings only</Badge></div>
      </Card>
    </form>
  </>;
}
