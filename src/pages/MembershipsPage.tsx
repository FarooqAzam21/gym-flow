import {
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Eye,
  LoaderCircle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, Card, Field, Modal, PageTitle, SelectField, Table, TableHead, TextAreaField } from '../components/dashboard/Ui';
import { memberService } from '../services/memberService';
import { membershipService } from '../services/membershipService';
import { planService } from '../services/planService';
import type {
  ApiMembership,
  ApiMembershipInput,
  ApiMembershipStats,
  ApiMembershipStatus,
  ApiMembershipPlan,
  GymMember,
} from '../types/gym';
import { toLocalDate } from '../utils/date';

const pageSize = 10;

function formatCurrency(value: string, currency: string): string {
  const amount = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 }).format(Number(value));
  return currency === 'PKR' ? `Rs. ${amount}` : `${currency} ${amount}`;
}

function statusTone(status: ApiMembershipStatus): 'green' | 'amber' | 'red' | 'default' {
  if (status === 'active') return 'green';
  if (status === 'paused') return 'amber';
  if (status === 'expired' || status === 'cancelled') return 'red';
  return 'default';
}

function durationLabel(membership: ApiMembership): string {
  const unit = membership.duration_unit_snapshot;
  return `${membership.duration_value_snapshot} ${unit.slice(0, -1)}${membership.duration_value_snapshot === 1 ? '' : 's'}`;
}

export function MembershipsPage() {
  const [memberships, setMemberships] = useState<ApiMembership[]>([]);
  const [members, setMembers] = useState<GymMember[]>([]);
  const [plans, setPlans] = useState<ApiMembershipPlan[]>([]);
  const [stats, setStats] = useState<ApiMembershipStats | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApiMembershipStatus | ''>('');
  const [memberFilter, setMemberFilter] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [startDateFrom, setStartDateFrom] = useState('');
  const [startDateTo, setStartDateTo] = useState('');
  const [endDateFrom, setEndDateFrom] = useState('');
  const [endDateTo, setEndDateTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [canAssign, setCanAssign] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [modalMode, setModalMode] = useState<'assign' | 'renew' | null>(null);
  const [renewalSource, setRenewalSource] = useState<ApiMembership | null>(null);
  const [details, setDetails] = useState<ApiMembership | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ membership: ApiMembership; action: 'pause' | 'resume' | 'cancel' } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [agreedPrice, setAgreedPrice] = useState('');
  const [registrationFee, setRegistrationFee] = useState('');
  const [discount, setDiscount] = useState('0.00');
  const [currency, setCurrency] = useState('PKR');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    Promise.all([
      membershipService.list({
        page,
        page_size: pageSize,
        search,
        status: statusFilter || undefined,
        member_id: memberFilter || undefined,
        plan_id: planFilter || undefined,
        start_date_from: startDateFrom || undefined,
        start_date_to: startDateTo || undefined,
        end_date_from: endDateFrom || undefined,
        end_date_to: endDateTo || undefined,
      }),
      membershipService.stats(),
      memberService.list({ page: 1, page_size: 100 }),
      planService.list({ page: 1, page_size: 100, include_archived: true }),
      planService.workspace(),
    ]).then(([list, membershipStats, memberList, planList, workspace]) => {
      if (!active) return;
      setMemberships(list.memberships);
      setTotal(list.total);
      setTotalPages(list.total_pages);
      setStats(membershipStats);
      setMembers(memberList.members);
      setPlans(planList.plans);
      setCurrency(workspace.gym.currency);
      setCanAssign(['owner', 'manager', 'receptionist'].includes(workspace.role));
      setCanManage(['owner', 'manager'].includes(workspace.role));
    }).catch((error: unknown) => {
      if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load memberships.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [
    page,
    search,
    statusFilter,
    memberFilter,
    planFilter,
    startDateFrom,
    startDateTo,
    endDateFrom,
    endDateTo,
    reloadKey,
  ]);

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === selectedPlanId),
    [plans, selectedPlanId],
  );
  const assignablePlans = useMemo(
    () => plans.filter((plan) => plan.status === 'active' && !plan.archived_at),
    [plans],
  );
  const liveTotal = Math.max(
    0,
    (Number(agreedPrice) || 0) + (Number(registrationFee) || 0) - (Number(discount) || 0),
  );

  const startAssign = (membership?: ApiMembership) => {
    setRenewalSource(membership ?? null);
    setModalMode(membership ? 'renew' : 'assign');
    setSelectedMemberId(membership?.member_id ?? '');
    const defaultPlanId = assignablePlans.some((plan) => plan.id === membership?.plan_id)
      ? membership?.plan_id ?? ''
      : assignablePlans[0]?.id ?? '';
    setSelectedPlanId(defaultPlanId);
    const plan = assignablePlans.find((item) => item.id === defaultPlanId);
    setAgreedPrice(plan?.price ?? '');
    setRegistrationFee(plan?.registration_fee ?? '0.00');
    setDiscount('0.00');
    setFormError('');
  };

  const selectPlan = (planId: string) => {
    setSelectedPlanId(planId);
    const plan = assignablePlans.find((item) => item.id === planId);
    setAgreedPrice(plan?.price ?? '');
    setRegistrationFee(plan?.registration_fee ?? '0.00');
  };

  const submitMembership = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedPlanId || (!renewalSource && !selectedMemberId)) {
      setFormError('Select a member and an active plan.');
      return;
    }
    if (Number(discount) > Number(agreedPrice) + Number(registrationFee)) {
      setFormError('Discount cannot exceed the membership price and registration fee.');
      return;
    }
    setFormBusy(true);
    setFormError('');
    const form = new FormData(event.currentTarget);
    const input: ApiMembershipInput = {
      member_id: selectedMemberId,
      plan_id: selectedPlanId,
      start_date: String(form.get('start_date') ?? '') || undefined,
      agreed_price: agreedPrice,
      registration_fee: registrationFee,
      discount_amount: discount,
      notes: String(form.get('notes') ?? '').trim() || null,
    };
    try {
      if (renewalSource) {
        const { member_id: _memberId, ...renewalInput } = input;
        await membershipService.renew(renewalSource.id, renewalInput);
      } else {
        await membershipService.assign(input);
      }
      setModalMode(null);
      setNotice({ kind: 'success', message: renewalSource ? 'Membership renewed in a new record.' : 'Membership assigned successfully.' });
      setPage(1);
      setReloadKey((key) => key + 1);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to save membership.');
    } finally {
      setFormBusy(false);
    }
  };

  const transition = async () => {
    if (!confirmAction) return;
    setActionBusy(true);
    setNotice(null);
    try {
      if (confirmAction.action === 'pause') {
        await membershipService.pause(confirmAction.membership.id, actionReason.trim() || null);
        setNotice({ kind: 'success', message: 'Membership paused. Its expiry will be extended by paused calendar days on resume.' });
      } else if (confirmAction.action === 'cancel') {
        await membershipService.cancel(confirmAction.membership.id, actionReason.trim() || null);
        setNotice({ kind: 'success', message: 'Membership cancelled. The record has been preserved.' });
      } else {
        await membershipService.resume(confirmAction.membership.id);
        setNotice({ kind: 'success', message: 'Membership resumed and expiry extended for the pause period.' });
      }
      setConfirmAction(null);
      setActionReason('');
      setReloadKey((key) => key + 1);
    } catch (error) {
      setNotice({ kind: 'error', message: error instanceof Error ? error.message : 'Unable to update membership.' });
    } finally {
      setActionBusy(false);
    }
  };

  const statCards = [
    ['Active', stats?.active_memberships ?? 0],
    ['Expiring soon', stats?.expiring_memberships ?? 0],
    ['Expired', stats?.expired_memberships ?? 0],
    ['Paused', stats?.paused_memberships ?? 0],
    ['Cancelled', stats?.cancelled_memberships ?? 0],
  ];

  return <>
    <PageTitle
      title="Memberships"
      description="Assign plans, track membership periods, and manage renewals."
      action={canAssign ? <Button variant="primary" icon={<Plus size={16} />} onClick={() => startAssign()}>Assign membership</Button> : undefined}
    />

    {notice && <div role={notice.kind === 'error' ? 'alert' : 'status'} className={`mb-4 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${notice.kind === 'success' ? 'border-lime-400/20 bg-lime-400/[0.06] text-lime-200' : 'border-rose-400/20 bg-rose-400/[0.06] text-rose-300'}`}>
      {notice.message}<button aria-label="Dismiss notification" onClick={() => setNotice(null)}><X size={15} /></button>
    </div>}

    <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {statCards.map(([label, count]) => <Card key={String(label)} className="flex items-center gap-3 p-4">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-lime-400/10 text-lime-300"><CircleDollarSign size={17} /></span>
        <div><p className="text-[11px] text-zinc-500">{label}</p><p className="mt-0.5 text-lg font-semibold text-white">{count}</p></div>
      </Card>)}
    </div>

    <Card className="mb-5 p-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="block xl:col-span-2">
          <span className="mb-1.5 block text-xs font-medium text-zinc-400">Search member</span>
          <span className="flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#0d0f12] px-3.5 py-2.5 text-zinc-500 focus-within:border-lime-400/60">
            <Search size={15} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Name or phone" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600" />
          </span>
        </label>
        <SelectField label="Status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as ApiMembershipStatus | ''); setPage(1); }}>
          <option value="">All statuses</option><option value="active">Active</option><option value="expired">Expired</option><option value="paused">Paused</option><option value="cancelled">Cancelled</option>
        </SelectField>
        <SelectField label="Member" value={memberFilter} onChange={(event) => { setMemberFilter(event.target.value); setPage(1); }}>
          <option value="">All members</option>{members.map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}
        </SelectField>
        <SelectField label="Plan" value={planFilter} onChange={(event) => { setPlanFilter(event.target.value); setPage(1); }}>
          <option value="">All plans</option>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
        </SelectField>
        <Field label="Start date from" type="date" value={startDateFrom} onChange={(event) => { setStartDateFrom(event.target.value); setPage(1); }} />
        <Field label="Start date to" type="date" value={startDateTo} onChange={(event) => { setStartDateTo(event.target.value); setPage(1); }} />
        <Field label="Expiry date from" type="date" value={endDateFrom} onChange={(event) => { setEndDateFrom(event.target.value); setPage(1); }} />
        <Field label="Expiry date to" type="date" value={endDateTo} onChange={(event) => { setEndDateTo(event.target.value); setPage(1); }} />
      </div>
    </Card>

    {loadError ? <Card className="p-8 text-center">
      <p className="text-sm text-rose-300">{loadError}</p><Button className="mt-4" onClick={() => setReloadKey((key) => key + 1)}>Retry</Button>
    </Card> : loading ? <div className="grid min-h-48 place-items-center text-sm text-zinc-500"><LoaderCircle className="animate-spin" size={22} />Loading memberships…</div> : <Card className="overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4">
        <div><h2 className="font-display text-base font-semibold text-white">Membership history</h2><p className="mt-1 text-xs text-zinc-500">{total} record{total === 1 ? '' : 's'}</p></div>
        <Badge>{stats?.total_memberships ?? 0} total</Badge>
      </div>
      <Table minWidth="940px">
        <TableHead><tr>{['Member', 'Plan snapshot', 'Dates', 'Amount due', 'Status', 'Actions'].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr></TableHead>
        <tbody>
          {memberships.map((membership) => <tr key={membership.id} className="border-t border-white/[0.05]">
            <td className="px-4 py-3"><p className="text-xs font-medium text-zinc-200">{membership.member_full_name}</p><p className="mt-1 text-[10px] text-zinc-500">{membership.member_code} · {membership.member_phone}</p></td>
            <td className="px-4 py-3"><p className="text-xs text-zinc-200">{membership.plan_name_snapshot}</p><p className="mt-1 text-[10px] text-zinc-500">{durationLabel(membership)}</p></td>
            <td className="px-4 py-3 text-xs text-zinc-400"><p>{membership.start_date}</p><p className="mt-1 text-zinc-500">to {membership.end_date}</p></td>
            <td className="px-4 py-3 text-xs font-medium text-zinc-200">{formatCurrency(membership.total_amount, membership.currency_snapshot)}</td>
            <td className="px-4 py-3"><Badge tone={statusTone(membership.status)}>{membership.status}</Badge></td>
            <td className="px-4 py-3"><div className="flex items-center gap-1">
              <Button type="button" variant="ghost" aria-label="View membership details" onClick={() => setDetails(membership)}><Eye size={14} /></Button>
              {canAssign && ['active', 'expired'].includes(membership.status) && <Button type="button" variant="ghost" aria-label="Renew membership" onClick={() => startAssign(membership)}><RotateCcw size={14} /></Button>}
              {canManage && membership.status === 'active' && <Button type="button" variant="ghost" aria-label="Pause membership" onClick={() => { setActionReason(''); setConfirmAction({ membership, action: 'pause' }); }}><Pause size={14} /></Button>}
              {canManage && membership.status === 'paused' && <Button type="button" variant="ghost" aria-label="Resume membership" onClick={() => { setActionReason(''); setConfirmAction({ membership, action: 'resume' }); }}><Play size={14} /></Button>}
              {canManage && ['active', 'paused'].includes(membership.status) && <Button type="button" variant="danger" aria-label="Cancel membership" onClick={() => { setActionReason(''); setConfirmAction({ membership, action: 'cancel' }); }}><X size={14} /></Button>}
            </div></td>
          </tr>)}
          {!memberships.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-zinc-500">No memberships match these filters.</td></tr>}
        </tbody>
      </Table>
      {total > 0 && <div className="flex items-center justify-between border-t border-white/[0.05] px-4 py-3 text-xs text-zinc-500">
        <span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}</span>
        <div className="flex items-center gap-2">
          <Button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={15} /></Button>
          <span>Page {page} of {totalPages}</span>
          <Button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}><ChevronRight size={15} /></Button>
        </div>
      </div>}
    </Card>}

    <Modal
      open={modalMode !== null}
      title={renewalSource ? 'Renew membership' : 'Assign membership'}
      description={renewalSource ? `Renew ${renewalSource.member_full_name}. A separate historical record will be created.` : 'Assign an active plan to a registered member.'}
      onClose={() => setModalMode(null)}
      onSubmit={(event) => { void submitMembership(event); }}
      submitLabel={formBusy ? 'Saving…' : renewalSource ? 'Create renewal' : 'Assign membership'}
      wide
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {!renewalSource && <SelectField label="Member" value={selectedMemberId} onChange={(event) => setSelectedMemberId(event.target.value)} required>
          <option value="">Select a member</option>{members.filter((member) => member.status === 'active').map((member) => <option key={member.id} value={member.id}>{member.full_name} · {member.member_code}</option>)}
        </SelectField>}
        {renewalSource && <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-sm text-zinc-300">Member: {renewalSource.member_full_name}</div>}
        <SelectField label="Membership plan" value={selectedPlanId} onChange={(event) => selectPlan(event.target.value)} required>
          <option value="">Select an active plan</option>{assignablePlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · {formatCurrency(plan.price, plan.currency)}</option>)}
        </SelectField>
        <Field label="Start date" name="start_date" type="date" min={toLocalDate(new Date())} defaultValue={modalMode === 'assign' ? toLocalDate(new Date()) : ''} />
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3"><p className="text-[11px] text-zinc-500">Plan duration</p><p className="mt-1 text-sm text-zinc-200">{selectedPlan ? `${selectedPlan.duration_value} ${selectedPlan.duration_unit}` : 'Select a plan'}</p></div>
        <Field label={`Agreed price (${currency})`} type="number" min="0" step="0.01" value={agreedPrice} onChange={(event) => setAgreedPrice(event.target.value)} required />
        <Field label={`Registration fee (${currency})`} type="number" min="0" step="0.01" value={registrationFee} onChange={(event) => setRegistrationFee(event.target.value)} required />
        <Field label={`Discount (${currency})`} type="number" min="0" step="0.01" value={discount} onChange={(event) => setDiscount(event.target.value)} />
        <div className="rounded-xl border border-lime-400/15 bg-lime-400/[0.04] p-3"><p className="text-[11px] text-zinc-500">Total amount due (not a payment)</p><p className="mt-1 font-display text-lg font-semibold text-lime-200">{formatCurrency(liveTotal.toFixed(2), currency)}</p></div>
        <TextAreaField label="Notes" name="notes" rows={2} placeholder="Optional membership notes" className="sm:col-span-2" />
        {formError && <p role="alert" className="text-sm text-rose-300 sm:col-span-2">{formError}</p>}
      </div>
    </Modal>

    {details && <div role="dialog" aria-modal="true" aria-labelledby="membership-detail-title" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm" onMouseDown={(event) => {
      if (event.target === event.currentTarget) setDetails(null);
    }}>
      <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#15171c] p-5 shadow-2xl">
        <div className="flex items-start justify-between"><div><h2 id="membership-detail-title" className="font-display text-lg font-semibold text-white">{details.member_full_name}</h2><p className="mt-1 text-sm text-zinc-400">{details.plan_name_snapshot} · {durationLabel(details)}</p></div><button aria-label="Close membership details" onClick={() => setDetails(null)} className="rounded-lg p-2 text-zinc-400 hover:bg-white/[0.06]"><X size={18} /></button></div>
        <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
          <div><p className="text-xs text-zinc-500">Membership period</p><p className="mt-1 text-zinc-200">{details.start_date} – {details.end_date}</p></div>
          <div><p className="text-xs text-zinc-500">Status</p><p className="mt-1"><Badge tone={statusTone(details.status)}>{details.status}</Badge></p></div>
          <div><p className="text-xs text-zinc-500">Agreed price</p><p className="mt-1 text-zinc-200">{formatCurrency(details.agreed_price, details.currency_snapshot)}</p></div>
          <div><p className="text-xs text-zinc-500">Registration fee</p><p className="mt-1 text-zinc-200">{formatCurrency(details.registration_fee, details.currency_snapshot)}</p></div>
          <div><p className="text-xs text-zinc-500">Discount</p><p className="mt-1 text-zinc-200">{formatCurrency(details.discount_amount, details.currency_snapshot)}</p></div>
          <div><p className="text-xs text-zinc-500">Total amount due</p><p className="mt-1 text-zinc-200">{formatCurrency(details.total_amount, details.currency_snapshot)}</p></div>
        </div>
        <div className="mt-4"><p className="text-xs text-zinc-500">Plan features snapshot</p><p className="mt-1 text-sm text-zinc-300">{details.features_snapshot.join(', ') || 'None'}</p></div>
        {details.pause_reason && <div className="mt-4"><p className="text-xs text-zinc-500">Pause reason</p><p className="mt-1 text-sm text-zinc-300">{details.pause_reason}</p></div>}
        {details.notes && <div className="mt-4"><p className="text-xs text-zinc-500">Notes</p><p className="mt-1 text-sm text-zinc-300">{details.notes}</p></div>}
        <div className="mt-6 flex justify-end"><Button type="button" onClick={() => setDetails(null)}>Close</Button></div>
      </div>
    </div>}

    {confirmAction && <div role="alertdialog" aria-modal="true" aria-labelledby="transition-title" className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#15171c] p-5 shadow-2xl">
        <h2 id="transition-title" className="font-display text-lg font-semibold text-white">{confirmAction.action === 'pause' ? 'Pause membership?' : confirmAction.action === 'resume' ? 'Resume membership?' : 'Cancel membership?'}</h2>
        <p className="mt-2 text-sm text-zinc-400">{confirmAction.action === 'pause' ? 'The pause length in calendar days will be added to the expiry date when resumed.' : confirmAction.action === 'resume' ? 'The membership will become active and its expiry will be extended by the paused calendar days.' : 'Cancellation preserves this record and its agreed charges.'}</p>
        {confirmAction.action !== 'resume' && <label className="mt-4 block"><span className="mb-1.5 block text-xs font-medium text-zinc-400">Reason (optional)</span><textarea rows={2} value={actionReason} onChange={(event) => setActionReason(event.target.value)} className="w-full rounded-xl border border-white/[0.09] bg-[#0d0f12] px-3.5 py-2.5 text-sm text-white outline-none focus:border-lime-400/60" /></label>}
        <div className="mt-5 flex justify-end gap-2"><Button type="button" disabled={actionBusy} onClick={() => setConfirmAction(null)}>Keep membership</Button><Button type="button" variant={confirmAction.action === 'cancel' ? 'danger' : 'primary'} disabled={actionBusy} onClick={() => void transition()}>{actionBusy ? 'Saving…' : confirmAction.action === 'pause' ? 'Pause membership' : confirmAction.action === 'resume' ? 'Resume membership' : 'Cancel membership'}</Button></div>
      </div>
    </div>}
  </>;
}
