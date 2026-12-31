import { Archive, Eye, MoreHorizontal, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, Card, Field, Modal, PageTitle, SelectField, StatusBadge, Table, TableHead, TextAreaField } from '../components/dashboard/Ui';
import { useFormatCurrency, useGymData } from '../hooks/useGymData';
import { getApiAccessToken } from '../services/api';
import { memberService } from '../services/memberService';
import type { GymMember, GymMemberInput, GymMemberList, GymMemberStats, Member, PaymentStatus } from '../types/gym';
import { toLocalDate } from '../utils/date';

type MemberRow = {
  id: string;
  memberCode: string;
  name: string;
  phone: string;
  email: string;
  gender: string;
  dateOfBirth: string;
  address: string;
  emergencyContactName: string;
  emergencyContact: string;
  notes: string;
  status: string;
  planId: string;
  startDate: string;
  expiryDate: string;
  duration: string;
  totalFee: number;
  discount: number;
  initialPayment: number;
  paymentStatus: PaymentStatus;
};

const pageSize = 6;

function displayApiMember(member: GymMember): MemberRow {
  return {
    id: member.id,
    memberCode: member.member_code,
    name: member.full_name,
    phone: member.phone,
    email: member.email ?? '',
    gender: member.gender ?? '',
    dateOfBirth: member.date_of_birth ?? '',
    address: member.address ?? '',
    emergencyContactName: member.emergency_contact_name ?? '',
    emergencyContact: member.emergency_contact_phone ?? '',
    notes: member.notes ?? '',
    status: member.status.charAt(0).toUpperCase() + member.status.slice(1),
    planId: '',
    startDate: member.joined_at.slice(0, 10),
    expiryDate: '',
    duration: '',
    totalFee: 0,
    discount: 0,
    initialPayment: 0,
    paymentStatus: 'Unpaid',
  };
}

function displayMockMember(member: Member): MemberRow {
  return {
    ...member,
    memberCode: member.id,
    emergencyContactName: member.emergencyContactName ?? '',
    notes: member.notes ?? '',
  };
}

function calculateExpiry(start: string, duration: string) {
  const date = new Date(`${start}T00:00:00`);
  const value = Number.parseInt(duration, 10);
  if (!Number.isFinite(value)) return '';
  const originalDay = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + value);
  date.setDate(Math.min(originalDay, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()));
  return toLocalDate(date);
}

function emptyToNull(value: FormDataEntryValue | null): string | null {
  const text = String(value ?? '').trim();
  return text || null;
}

export function MembersPage() {
  const { data, updateData } = useGymData();
  const formatCurrency = useFormatCurrency();
  const backendMode = Boolean(getApiAccessToken());
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All statuses');
  const [page, setPage] = useState(1);
  const [backendList, setBackendList] = useState<GymMemberList | null>(null);
  const [backendStats, setBackendStats] = useState<GymMemberStats | null>(null);
  const [backendLoading, setBackendLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [selected, setSelected] = useState<MemberRow | null>(null);
  const [modalMode, setModalMode] = useState<'add' | 'edit' | 'view' | null>(null);
  const [formError, setFormError] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!backendMode) return undefined;
    let active = true;
    setBackendLoading(true);
    Promise.all([
      memberService.list({
        page,
        page_size: pageSize,
        search: query,
        status: filter === 'All statuses' ? undefined : filter.toLowerCase() as 'active' | 'inactive' | 'archived',
      }),
      memberService.stats(),
    ]).then(([list, stats]) => {
      if (!active) return;
      setBackendList(list);
      setBackendStats(stats);
      setNotice((current) => current?.kind === 'error' ? null : current);
    }).catch((error: unknown) => {
      if (!active) return;
      setBackendList(null);
      setBackendStats(null);
      setNotice({
        kind: 'error',
        message: error instanceof Error ? error.message : 'Unable to load members. Please try again.',
      });
    }).finally(() => {
      if (active) setBackendLoading(false);
    });
    return () => { active = false; };
  }, [backendMode, filter, page, query, refreshKey]);

  const mockFiltered = useMemo(() => data.members.filter((member) => {
    const matchesText = `${member.name} ${member.phone} ${member.email} ${member.id}`.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = filter === 'All statuses' || member.status.toLowerCase() === filter.toLowerCase();
    return matchesText && matchesStatus;
  }), [data.members, query, filter]);
  const members = backendMode
    ? (backendList?.members ?? []).map(displayApiMember)
    : mockFiltered.map(displayMockMember).slice((page - 1) * pageSize, page * pageSize);
  const totalMembers = backendMode ? backendList?.total ?? 0 : mockFiltered.length;
  const pageCount = backendMode
    ? Math.max(1, backendList?.total_pages ?? 0)
    : Math.max(1, Math.ceil(mockFiltered.length / pageSize));

  const openAdd = () => { setSelected(null); setFormError(''); setModalMode('add'); };
  const openEdit = (member: MemberRow) => { setSelected(member); setFormError(''); setModalMode('edit'); setMenuId(null); };
  const closeModal = () => setModalMode(null);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    const form = new FormData(event.currentTarget);
    const fullName = String(form.get('fullName') ?? '').trim();
    const phone = String(form.get('phone') ?? '').trim();
    if (!fullName || !phone) {
      setFormError('Full name and phone number are required.');
      return;
    }

    if (backendMode) {
      const genderValue = String(form.get('gender') ?? '');
      const payload: GymMemberInput = {
        full_name: fullName,
        phone,
        email: emptyToNull(form.get('email')),
        gender: genderValue ? genderValue as GymMemberInput['gender'] : null,
        date_of_birth: emptyToNull(form.get('dateOfBirth')),
        address: emptyToNull(form.get('address')),
        emergency_contact_name: emptyToNull(form.get('emergencyContactName')),
        emergency_contact_phone: emptyToNull(form.get('emergencyContactPhone')),
        notes: emptyToNull(form.get('notes')),
      };
      if (modalMode === 'edit') {
        const statusValue = String(form.get('status') ?? '');
        if (statusValue === 'active' || statusValue === 'inactive') payload.status = statusValue;
      }
      try {
        if (selected) await memberService.update(selected.id, payload);
        else await memberService.create(payload);
        setNotice({ kind: 'success', message: selected ? 'Member details updated.' : 'Member added successfully.' });
        setModalMode(null);
        setSelected(null);
        setPage(1);
        setRefreshKey((current) => current + 1);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to save this member.';
        setFormError(message);
      }
      return;
    }

    const planId = String(form.get('planId') || '');
    const plan = data.plans.find((item) => item.id === planId);
    if (planId && !plan) return;
    const startDate = String(form.get('startDate') || toLocalDate(new Date()));
    const duration = String(form.get('duration') || '');
    const totalFee = Math.max(0, Number(form.get('totalFee')) || 0);
    const discount = Math.max(0, Number(form.get('discount')) || 0);
    const initialPayment = Math.max(0, Number(form.get('initialPayment')) || 0);
    if (discount > totalFee || initialPayment > totalFee - discount) {
      setFormError('Discount and initial payment cannot exceed the total membership fee.');
      return;
    }
    const balance = Math.max(0, totalFee - discount - initialPayment);
    const paymentStatus: PaymentStatus = balance === 0 ? 'Paid' : initialPayment > 0 ? 'Partial' : 'Unpaid';
    const nextMemberNumber = Math.max(1048, ...data.members.map((member) => Number(member.id.replace('GF-', '')) || 0)) + 1;
    const updatedMember: Member = {
      id: selected?.id ?? `GF-${nextMemberNumber}`,
      name: fullName,
      phone,
      email: String(form.get('email') ?? '').trim(),
      gender: String(form.get('gender') ?? ''),
      dateOfBirth: String(form.get('dateOfBirth') ?? ''),
      address: String(form.get('address') ?? '').trim(),
      emergencyContact: String(form.get('emergencyContactPhone') ?? '').trim(),
      emergencyContactName: String(form.get('emergencyContactName') ?? '').trim(),
      notes: String(form.get('notes') ?? '').trim(),
      planId,
      startDate,
      duration,
      expiryDate: duration ? calculateExpiry(startDate, duration) : '',
      totalFee,
      discount,
      initialPayment,
      paymentStatus,
      status: balance > 0 ? 'Pending' : 'Active',
    };
    updateData((current) => {
      const updatedMembers = selected
        ? current.members.map((member) => member.id === selected.id ? updatedMember : member)
        : [updatedMember, ...current.members];
      let payments = current.payments;
      if (!selected && planId && totalFee > 0) {
        payments = [{
          id: `TXN-${2820 + current.payments.length}`,
          memberId: updatedMember.id,
          amount: totalFee - discount,
          paidAmount: initialPayment,
          method: 'Cash',
          date: toLocalDate(new Date()),
          status: paymentStatus,
        }, ...current.payments];
      }
      return { ...current, members: updatedMembers, payments };
    });
    setNotice({ kind: 'success', message: selected ? 'Member details updated.' : 'Member added successfully.' });
    setModalMode(null);
  };

  const archiveMember = async (memberId: string) => {
    const member = members.find((item) => item.id === memberId);
    if (!member || !window.confirm(`Archive ${member.name} from your member list?`)) return;
    if (backendMode) {
      try {
        await memberService.archive(memberId);
        setNotice({ kind: 'success', message: `${member.name} was archived.` });
        setMenuId(null);
        setPage(1);
        setRefreshKey((current) => current + 1);
      } catch (error) {
        setNotice({
          kind: 'error',
          message: error instanceof Error ? error.message : 'Unable to archive this member.',
        });
      }
      return;
    }
    updateData((current) => ({ ...current, members: current.members.filter((item) => item.id !== memberId) }));
    setNotice({ kind: 'success', message: `${member.name} was removed from the mock member list.` });
    setMenuId(null);
  };

  const stats = backendMode
    ? [
      ['Total members', backendStats?.total_members ?? '—'],
      ['Active', backendStats?.active_members ?? '—'],
      ['Inactive', backendStats?.inactive_members ?? '—'],
      ['Archived', backendStats?.archived_members ?? '—'],
      ['New this month', backendStats?.new_members_this_month ?? '—'],
    ]
    : [
      ['All members', data.members.length],
      ['Active', data.members.filter((member) => member.status === 'Active').length],
      ['Pending dues', data.members.filter((member) => member.paymentStatus !== 'Paid').length],
    ];

  return <>
    <PageTitle title="Members" description="Manage your gym members, memberships and profiles." action={<Button variant="primary" icon={<Plus size={16} />} onClick={openAdd}>Add new member</Button>} />
    {notice && <div role={notice.kind === 'error' ? 'alert' : 'status'} className={`mb-4 rounded-xl border px-4 py-3 text-sm ${notice.kind === 'error' ? 'border-rose-400/20 bg-rose-400/[0.06] text-rose-300' : 'border-lime-400/20 bg-lime-400/[0.06] text-lime-200'}`}>{notice.message}</div>}
    <div className={`mb-5 grid gap-3 ${backendMode ? 'sm:grid-cols-3 xl:grid-cols-5' : 'sm:grid-cols-3'}`}>
      {stats.map(([label, count]) => <Card key={String(label)} className="flex items-center gap-3 p-4"><span className="grid h-9 w-9 place-items-center rounded-xl bg-lime-400/10 text-lime-300"><Users size={17} /></span><div><p className="text-[11px] text-zinc-500">{label}</p><p className="mt-0.5 text-lg font-semibold text-white">{count}</p></div></Card>)}
    </div>
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div><h2 className="text-sm font-semibold text-white">All members <Badge>{totalMembers}</Badge></h2><p className="mt-1 text-xs text-zinc-500">A complete directory of your gym members.</p></div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-sm text-zinc-500 sm:w-64"><Search size={15} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-600" placeholder="Search name, phone, email or ID" /></label>
          <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }} className="rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-300 outline-none"><option>All statuses</option>{(backendMode ? ['Active', 'Inactive', 'Archived'] : ['Active', 'Inactive', 'Expired', 'Pending']).map((status) => <option key={status}>{status}</option>)}</select>
        </div>
      </div>
      <Table minWidth={backendMode ? '760px' : '1020px'}>
        <TableHead><tr>{(backendMode ? ['Member ID', 'Full name', 'Phone number', 'Email', 'Joined date', 'Status', ''] : ['Member ID', 'Full name', 'Phone number', 'Membership plan', 'Start date', 'Expiry date', 'Payment', 'Status', '']).map((heading) => <th key={heading} className="px-4 py-3.5 font-medium first:pl-5">{heading}</th>)}</tr></TableHead>
        <tbody>
          {backendLoading && <tr><td colSpan={backendMode ? 7 : 9} className="px-5 py-12 text-center text-sm text-zinc-500">Loading members…</td></tr>}
          {!backendLoading && members.map((member) => {
            const plan = data.plans.find((item) => item.id === member.planId);
            return <tr key={member.id} className="border-t border-white/[0.05] transition hover:bg-white/[0.018]">
              <td className="px-4 py-3.5 pl-5 text-xs font-medium text-zinc-500">{member.memberCode}</td>
              <td className="px-4 py-3.5"><div className="flex items-center gap-2.5"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[10px] font-semibold text-zinc-300">{member.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><div><p className="whitespace-nowrap text-xs font-medium text-zinc-200">{member.name}</p>{!backendMode && <p className="mt-0.5 text-[10px] text-zinc-600">{member.email || '—'}</p>}</div></div></td>
              <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-400">{member.phone}</td>
              {backendMode ? <>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-400">{member.email || '—'}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-500">{member.startDate || '—'}</td>
                <td className="px-4 py-3.5"><StatusBadge status={member.status} /></td>
              </> : <>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-300">{plan?.name ?? 'Plan not set'}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-500">{member.startDate || '—'}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-500">{member.expiryDate || '—'}</td>
                <td className="px-4 py-3.5"><StatusBadge status={member.paymentStatus} /></td>
                <td className="px-4 py-3.5"><StatusBadge status={member.status} /></td>
              </>}
              <td className="relative px-4 py-3.5 pr-5">
                <button onClick={() => setMenuId(menuId === member.id ? null : member.id)} aria-label={`Actions for ${member.name}`} className="rounded-lg p-2 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"><MoreHorizontal size={17} /></button>
                {menuId === member.id && <div className="absolute right-8 top-9 z-20 w-40 rounded-xl border border-white/10 bg-[#1a1c21] p-1 shadow-xl">
                  <button onClick={() => { setSelected(member); setModalMode('view'); setMenuId(null); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-zinc-300 hover:bg-white/[0.05]"><Eye size={14} /> View profile</button>
                  <button onClick={() => openEdit(member)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-zinc-300 hover:bg-white/[0.05]"><Pencil size={14} /> Edit member</button>
                  <button onClick={() => void archiveMember(member.id)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-rose-300 hover:bg-rose-400/[0.07]">{backendMode ? <Archive size={14} /> : <Trash2 size={14} />}{backendMode ? 'Archive member' : 'Remove'}</button>
                </div>}
              </td>
            </tr>;
          })}
          {!backendLoading && members.length === 0 && <tr><td colSpan={backendMode ? 7 : 9} className="px-5 py-12 text-center text-sm text-zinc-500">{backendMode && !backendList ? 'Members could not be loaded.' : 'No members match these filters.'}</td></tr>}
        </tbody>
      </Table>
      <div className="flex flex-col gap-3 border-t border-white/[0.06] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-zinc-500">Showing {totalMembers ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, totalMembers)} of {totalMembers} members</p><div className="flex items-center gap-1">{Array.from({ length: pageCount }, (_, index) => <button key={index} onClick={() => setPage(index + 1)} className={`h-8 min-w-8 rounded-lg px-2 text-xs ${page === index + 1 ? 'bg-lime-400 text-zinc-950' : 'text-zinc-400 hover:bg-white/[0.05]'}`}>{index + 1}</button>)}</div></div>
    </Card>

    <Modal open={modalMode === 'add' || modalMode === 'edit'} title={modalMode === 'add' ? 'Add new member' : 'Edit member'} description="Member profile information" onClose={closeModal} onSubmit={(event) => { void handleSave(event); }} submitLabel={modalMode === 'add' ? 'Create member' : 'Save member'} wide>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" name="fullName" required defaultValue={selected?.name} placeholder="Member full name" />
        <Field label="Phone number" name="phone" type="tel" required minLength={7} maxLength={20} pattern="[+0-9 ()().-]{7,20}" title="Enter a valid phone number." defaultValue={selected?.phone} placeholder="+92 300 1234567" />
        <Field label="Email address" name="email" type="email" defaultValue={selected?.email} placeholder="name@example.com" />
        <SelectField label="Gender" name="gender" defaultValue={selected?.gender.toLowerCase() ?? ''}><option value="">Not specified</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></SelectField>
        <Field label="Date of birth" name="dateOfBirth" type="date" max={toLocalDate(new Date())} defaultValue={selected?.dateOfBirth} />
        <Field label="Emergency contact name" name="emergencyContactName" defaultValue={selected?.emergencyContactName} placeholder="Contact name" />
        <Field label="Emergency contact phone" name="emergencyContactPhone" type="tel" minLength={7} maxLength={20} pattern="[+0-9 ()().-]{7,20}" title="Enter a valid phone number." defaultValue={selected?.emergencyContact} placeholder="Contact phone" />
        <Field label="Address" name="address" defaultValue={selected?.address} placeholder="Member address" className="sm:col-span-2" />
        <TextAreaField label="Notes" name="notes" rows={3} defaultValue={selected?.notes} placeholder="Optional notes about this member" className="sm:col-span-2" />
        {backendMode && modalMode === 'edit' && <SelectField label="Member status" name="status" defaultValue={selected?.status.toLowerCase()}><option value="active">Active</option><option value="inactive">Inactive</option></SelectField>}
        {!backendMode && <>
          <SelectField label="Membership plan" name="planId" defaultValue={selected?.planId ?? ''}><option value="">No plan selected</option>{data.plans.filter((plan) => plan.active).map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · {formatCurrency(plan.price)}</option>)}</SelectField>
          <Field label="Membership start date" name="startDate" type="date" defaultValue={selected?.startDate ?? toLocalDate(new Date())} />
          <Field label="Membership duration (months)" name="duration" type="number" min="1" defaultValue={selected?.duration ? Number.parseInt(selected.duration, 10) : ''} />
          <Field label="Total fee" name="totalFee" type="number" min="0" step="100" defaultValue={selected?.totalFee ?? 0} />
          <Field label="Discount" name="discount" type="number" min="0" step="100" defaultValue={selected?.discount ?? 0} />
          <Field label="Initial payment" name="initialPayment" type="number" min="0" step="100" defaultValue={selected?.initialPayment ?? 0} />
          <div className="flex items-end text-xs text-zinc-500">Assign a membership after saving this member from the Memberships page.</div>
        </>}
        {formError && <p role="alert" className="text-xs text-rose-300 sm:col-span-2">{formError}</p>}
      </div>
    </Modal>

    <Modal open={modalMode === 'view' && Boolean(selected)} title="Member profile" description={selected?.memberCode} onClose={closeModal} onSubmit={(event) => { event.preventDefault(); closeModal(); }} submitLabel="Done">
      {selected && <div className="grid gap-4 sm:grid-cols-2">{[
        ['Name', selected.name], ['Phone', selected.phone], ['Email', selected.email || '—'], ['Gender', selected.gender || '—'],
        ['Date of birth', selected.dateOfBirth || '—'], ['Emergency contact name', selected.emergencyContactName || '—'],
        ['Emergency contact phone', selected.emergencyContact || '—'], ['Address', selected.address || '—'],
        ['Status', selected.status], ['Joined date', selected.startDate || '—'], ['Notes', selected.notes || '—'],
        ...(!backendMode ? [
          ['Membership', data.plans.find((plan) => plan.id === selected.planId)?.name ?? '—'],
          ['Expiry date', selected.expiryDate || '—'],
          ['Payment status', selected.paymentStatus],
          ['Total fee', formatCurrency(selected.totalFee)],
          ['Initial payment', formatCurrency(selected.initialPayment)],
        ] : []),
      ].map(([label, value]) => <div key={label} className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3"><p className="text-[10px] uppercase tracking-wide text-zinc-600">{label}</p><p className="mt-1 whitespace-pre-wrap text-sm text-zinc-200">{value}</p></div>)}</div>}
    </Modal>
  </>;
}
