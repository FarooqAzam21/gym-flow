import { Mail, MoreHorizontal, Pencil, Phone, Plus, Shield, Trash2, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Badge, Button, Card, Field, Modal, PageTitle, SelectField, StatusBadge } from '../components/dashboard/Ui';
import { useFormatCurrency, useGymData } from '../hooks/useGymData';
import { getApiAccessToken } from '../services/api';
import { staffService } from '../services/operationsService';
import type { ApiStaffMember, StaffMember } from '../types/gym';

export function StaffPage() {
  const { data, updateData } = useGymData();
  const formatCurrency = useFormatCurrency();
  const backendMode = Boolean(getApiAccessToken());
  const [apiStaff, setApiStaff] = useState<ApiStaffMember[]>([]);
  const [selected, setSelected] = useState<ApiStaffMember | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!backendMode) return;
    setLoading(true);
    staffService.list({ page: 1, page_size: 100, search: query || undefined })
      .then((result) => { setApiStaff(result.staff); setError(''); })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Unable to load staff.'))
      .finally(() => setLoading(false));
  }, [backendMode, query]);

  const openForm = (member?: ApiStaffMember) => { setSelected(member ?? null); setModalOpen(true); setMenuId(null); };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (backendMode) {
      const input = {
        first_name: String(form.get('first_name')).trim(),
        last_name: String(form.get('last_name')).trim(),
        email: String(form.get('email')).trim() || null,
        phone: String(form.get('phone')).trim(),
        designation: String(form.get('designation')),
        department: 'General',
        employment_type: 'full_time',
        hire_date: String(form.get('hire_date')),
        employment_status: String(form.get('employment_status')),
        compensation_type: 'monthly',
        compensation_amount: String(form.get('salary') || '0'),
        specializations: String(form.get('specializations') || '').split(',').map((item) => item.trim()).filter(Boolean),
        availability: {},
      };
      try {
        if (selected) await staffService.update(selected.id, input);
        else await staffService.create(input);
        setModalOpen(false);
        setSelected(null);
        const result = await staffService.list({ page: 1, page_size: 100 });
        setApiStaff(result.staff);
        setError('');
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Unable to save staff member.');
      }
      return;
    }
    const staff: StaffMember = {
      id: selected?.id ?? `ST-${Date.now()}`,
      name: `${String(form.get('first_name')).trim()} ${String(form.get('last_name')).trim()}`,
      role: String(form.get('designation')),
      phone: String(form.get('phone')).trim(),
      email: String(form.get('email')).trim(),
      status: 'Active',
      assignedMembers: 0,
      salary: Number(form.get('salary')) || 0,
    };
    updateData((current) => ({ ...current, staff: [staff, ...current.staff] }));
    setModalOpen(false);
  };
  const remove = async (staff: ApiStaffMember) => {
    if (!window.confirm(`Archive ${staff.first_name} ${staff.last_name}?`)) return;
    try {
      await staffService.archive(staff.id);
      setApiStaff((current) => current.filter((item) => item.id !== staff.id));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to archive staff member.'); }
  };

  return <>
    <PageTitle title="Trainers & Staff" description="Manage your team, contact details, roles and compensation." action={<Button variant="primary" icon={<Plus size={16} />} onClick={() => openForm()}>Add staff member</Button>} />
    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-xs text-rose-200">{error}</p>}
    {backendMode && <div className="mb-4"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search staff" className="w-full max-w-xs rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-white outline-none sm:w-64" /></div>}
    {backendMode ? <>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[['Team members', apiStaff.length], ['Active staff', apiStaff.filter((member) => member.employment_status === 'active').length], ['Trainers', apiStaff.filter((member) => member.designation.toLowerCase().includes('trainer')).length]].map(([label, count]) => <Card key={String(label)} className="flex items-center gap-3 p-4"><span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-400/10 text-sky-300"><Users size={17} /></span><div><p className="text-[11px] text-zinc-500">{label}</p><p className="mt-0.5 text-lg font-semibold text-white">{count}</p></div></Card>)}
      </div>
      {loading ? <Card className="p-12 text-center text-sm text-zinc-500">Loading staff…</Card> : <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {apiStaff.map((staff) => <Card key={staff.id} className="relative p-5">
          <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lime-300/20 to-sky-400/10 text-sm font-semibold text-lime-200">{`${staff.first_name} ${staff.last_name}`.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold text-white">{staff.first_name} {staff.last_name}</h2><StatusBadge status={staff.employment_status.replace('_', ' ')} /></div><p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500"><Shield size={12} />{staff.designation}</p></div><div className="relative"><button onClick={() => setMenuId(menuId === staff.id ? null : staff.id)} aria-label="Staff actions" className="rounded-lg p-2 text-zinc-500 hover:bg-white/[0.06]"><MoreHorizontal size={17} /></button>{menuId === staff.id && <div className="absolute right-0 top-9 z-20 w-36 rounded-xl border border-white/10 bg-[#1a1c21] p-1"><button onClick={() => openForm(staff)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-zinc-300 hover:bg-white/[0.05]"><Pencil size={14} />Edit details</button><button onClick={() => void remove(staff)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-rose-300 hover:bg-rose-400/[0.07]"><Trash2 size={14} />Archive</button></div>}</div></div>
          <div className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-4"><p className="flex items-center gap-2 text-xs text-zinc-400"><Phone size={13} />{staff.phone}</p>{staff.email && <p className="flex items-center gap-2 text-xs text-zinc-400"><Mail size={13} />{staff.email}</p>}</div>
          <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl bg-white/[0.025] p-3"><p className="text-[10px] text-zinc-600">Staff code</p><p className="mt-1 text-sm font-semibold text-zinc-200">{staff.staff_code}</p></div><div className="rounded-xl bg-white/[0.025] p-3"><p className="text-[10px] text-zinc-600">Compensation</p><p className="mt-1 text-sm font-semibold text-zinc-200">{formatCurrency(staff.compensation_amount)}</p></div></div>
        </Card>)}
        {!apiStaff.length && <Card className="col-span-full p-12 text-center text-sm text-zinc-500">No staff members found.</Card>}
      </div>}
    </> : <>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[['Team members', data.staff.length], ['Active staff', data.staff.filter((member) => member.status === 'Active').length], ['Assigned members', data.staff.reduce((sum, member) => sum + member.assignedMembers, 0)]].map(([label, count]) => <Card key={label} className="flex items-center gap-3 p-4"><span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-400/10 text-sky-300"><Users size={17} /></span><div><p className="text-[11px] text-zinc-500">{label}</p><p className="mt-0.5 text-lg font-semibold text-white">{count}</p></div></Card>)}
      </div>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {data.staff.map((staff) => <Card key={staff.id} className="relative p-5">
          <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lime-300/20 to-sky-400/10 text-sm font-semibold text-lime-200">{staff.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold text-white">{staff.name}</h2><StatusBadge status={staff.status} /></div><p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500"><Shield size={12} />{staff.role}</p></div></div>
          <div className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-4"><p className="flex items-center gap-2 text-xs text-zinc-400"><Phone size={13} />{staff.phone}</p><p className="flex items-center gap-2 text-xs text-zinc-400"><Mail size={13} />{staff.email}</p></div>
          <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl bg-white/[0.025] p-3"><p className="text-[10px] text-zinc-600">Assigned members</p><p className="mt-1 text-sm font-semibold text-zinc-200">{staff.assignedMembers}</p></div><div className="rounded-xl bg-white/[0.025] p-3"><p className="text-[10px] text-zinc-600">Monthly salary</p><p className="mt-1 text-sm font-semibold text-zinc-200">{formatCurrency(staff.salary)}</p></div></div>
        </Card>)}
        {!data.staff.length && <Card className="col-span-full p-12 text-center text-sm text-zinc-500">No staff members yet. Add a trainer, receptionist or team member.</Card>}
      </div>
    </>}
    <Modal open={modalOpen} title={selected ? 'Edit staff member' : 'Add staff member'} description="Team contact, responsibilities and employment details." onClose={() => setModalOpen(false)} onSubmit={save} submitLabel={selected ? 'Save details' : 'Add staff member'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" name="first_name" required defaultValue={selected?.first_name} />
        <Field label="Last name" name="last_name" required defaultValue={selected?.last_name} />
        <SelectField label="Designation" name="designation" required defaultValue={selected?.designation ?? 'Personal Trainer'}><option>Head Trainer</option><option>Personal Trainer</option><option>Senior Trainer</option><option>Fitness Coach</option><option>Receptionist</option><option>Manager</option><option>Cleaning Staff</option><option>Security</option><option>Other</option></SelectField>
        <Field label="Phone number" name="phone" type="tel" required defaultValue={selected?.phone} />
        <Field label="Email address" name="email" type="email" defaultValue={selected?.email ?? ''} />
        <Field label="Hire date" name="hire_date" type="date" required defaultValue={selected?.hire_date ?? new Date().toISOString().slice(0, 10)} />
        <SelectField label="Employment status" name="employment_status" defaultValue={selected?.employment_status ?? 'active'}><option value="active">Active</option><option value="on_leave">On leave</option><option value="inactive">Inactive</option></SelectField>
        <Field label="Monthly compensation (Rs.)" name="salary" type="number" min="0" step="0.01" required defaultValue={selected?.compensation_amount ?? ''} />
        <Field label="Specializations" name="specializations" defaultValue={selected?.specializations.join(', ') ?? ''} placeholder="Weight Training, Nutrition" />
      </div>
    </Modal>
  </>;
}
