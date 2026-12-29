import {
  Archive,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Eye,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Badge, Button, Card, Field, Modal, PageTitle, SelectField, TextAreaField } from '../components/dashboard/Ui';
import { planService } from '../services/planService';
import type {
  ApiMembershipPlan,
  ApiMembershipPlanInput,
  ApiMembershipPlanStats,
  MembershipPlanDurationUnit,
  MembershipPlanStatus,
} from '../types/gym';

const pageSize = 9;
const durationUnits: MembershipPlanDurationUnit[] = ['days', 'weeks', 'months', 'years'];

function durationLabel(value: number, unit: MembershipPlanDurationUnit): string {
  return `${value} ${unit.slice(0, -1)}${value === 1 ? '' : 's'}`;
}

function formatCurrency(amount: string, currency: string): string {
  if (currency === 'PKR') {
    return `Rs. ${new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 }).format(Number(amount))}`;
  }
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

export function PlansPage() {
  const [plans, setPlans] = useState<ApiMembershipPlan[]>([]);
  const [stats, setStats] = useState<ApiMembershipPlanStats | null>(null);
  const [currency, setCurrency] = useState('PKR');
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notification, setNotification] = useState('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MembershipPlanStatus | ''>('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'name' | 'price' | 'created_at'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState<ApiMembershipPlan | null>(null);
  const [details, setDetails] = useState<ApiMembershipPlan | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ApiMembershipPlan | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [features, setFeatures] = useState<string[]>([]);
  const [featureInput, setFeatureInput] = useState('');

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
      planService.list({
        page,
        page_size: pageSize,
        search,
        status: statusFilter || undefined,
        include_archived: includeArchived,
        sort_by: sortBy,
        sort_order: sortOrder,
      }),
      planService.stats(),
      planService.workspace(),
    ]).then(([list, planStats, workspace]) => {
      if (!active) return;
      setPlans(list.plans);
      setTotal(list.total);
      setTotalPages(list.total_pages);
      setStats(planStats);
      setCurrency(workspace.gym.currency);
      setCanManage(workspace.role === 'owner' || workspace.role === 'manager');
    }).catch((error: unknown) => {
      if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load membership plans.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [page, search, statusFilter, includeArchived, sortBy, sortOrder, reloadKey]);

  const openForm = (plan?: ApiMembershipPlan) => {
    setSelected(plan ?? null);
    setFeatures(plan?.included_features ?? []);
    setFeatureInput('');
    setActionError('');
    setModalOpen(true);
  };

  const addFeature = () => {
    const feature = featureInput.trim();
    if (feature && !features.includes(feature)) setFeatures((current) => [...current, feature]);
    setFeatureInput('');
  };

  const savePlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setActionError('');
    const form = new FormData(event.currentTarget);
    const payload: ApiMembershipPlanInput = {
      name: String(form.get('name') ?? '').trim(),
      description: String(form.get('description') ?? '').trim() || null,
      duration_value: Number(form.get('duration_value')),
      duration_unit: String(form.get('duration_unit')) as MembershipPlanDurationUnit,
      price: String(form.get('price')),
      registration_fee: String(form.get('registration_fee') || '0'),
      included_features: features,
      access_restrictions: String(form.get('access_restrictions') ?? '').trim() || null,
    };
    try {
      if (selected) {
        const status = String(form.get('status')) as MembershipPlanStatus;
        await planService.update(selected.id, { ...payload, status });
      } else {
        await planService.create(payload);
      }
      setModalOpen(false);
      setNotification(selected ? 'Membership plan updated.' : 'Membership plan created.');
      setReloadKey((key) => key + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save the membership plan.');
    } finally {
      setSubmitting(false);
    }
  };

  const archivePlan = async () => {
    if (!archiveTarget) return;
    setActionError('');
    setArchiving(true);
    try {
      await planService.archive(archiveTarget.id);
      setNotification(`"${archiveTarget.name}" was archived.`);
      setArchiveTarget(null);
      setReloadKey((key) => key + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to archive the membership plan.');
    } finally {
      setArchiving(false);
    }
  };

  const viewPlan = async (plan: ApiMembershipPlan) => {
    setActionError('');
    try {
      setDetails(await planService.get(plan.id));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to load plan details.');
    }
  };

  const statsCards = [
    ['Total plans', stats?.total_plans ?? 0],
    ['Active plans', stats?.active_plans ?? 0],
    ['Inactive plans', stats?.inactive_plans ?? 0],
    ['Archived plans', stats?.archived_plans ?? 0],
  ];

  return <>
    <PageTitle
      title="Membership Plans"
      description="Create flexible plans and set the pricing that works for your gym."
      action={canManage ? <Button variant="primary" icon={<Plus size={16} />} onClick={() => openForm()}>Create plan</Button> : undefined}
    />

    {notification && <div role="status" className="mb-4 flex items-center justify-between rounded-xl border border-lime-400/20 bg-lime-400/[0.06] px-4 py-3 text-sm text-lime-200">
      {notification}<button aria-label="Dismiss notification" onClick={() => setNotification('')}><X size={15} /></button>
    </div>}
    {actionError && !modalOpen && <div role="alert" className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-sm text-rose-300">{actionError}</div>}

    <div className="mb-5 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
      {statsCards.map(([label, count]) => <Card key={String(label)} className="flex items-center gap-3 p-4">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-lime-400/10 text-lime-300"><CircleDollarSign size={17} /></span>
        <div><p className="text-[11px] text-zinc-500">{label}</p><p className="mt-0.5 text-lg font-semibold text-white">{count}</p></div>
      </Card>)}
    </div>

    <Card className="mb-5 p-4">
      <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_160px_160px_auto] md:items-end">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-zinc-400">Search plans</span>
          <span className="flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#0d0f12] px-3.5 py-2.5 text-zinc-500 focus-within:border-lime-400/60">
            <Search size={15} />
            <input aria-label="Search plans" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search by plan name" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600" />
          </span>
        </label>
        <SelectField label="Status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as MembershipPlanStatus | ''); setPage(1); }}>
          <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
        </SelectField>
        <SelectField label="Sort by" value={`${sortBy}:${sortOrder}`} onChange={(event) => {
          const [field, order] = event.target.value.split(':') as ['name' | 'price' | 'created_at', 'asc' | 'desc'];
          setSortBy(field); setSortOrder(order); setPage(1);
        }}>
          <option value="created_at:desc">Newest first</option><option value="created_at:asc">Oldest first</option>
          <option value="name:asc">Name A–Z</option><option value="name:desc">Name Z–A</option>
          <option value="price:asc">Price low to high</option><option value="price:desc">Price high to low</option>
        </SelectField>
        <label className="flex items-center gap-2 pb-2.5 text-xs text-zinc-400">
          <input type="checkbox" checked={includeArchived} onChange={(event) => { setIncludeArchived(event.target.checked); setPage(1); }} className="accent-lime-400" />
          Include archived
        </label>
      </div>
    </Card>

    {loadError && <Card className="p-8 text-center">
      <p className="text-sm text-rose-300">{loadError}</p>
      <Button className="mt-4" onClick={() => setReloadKey((key) => key + 1)}>Retry</Button>
    </Card>}

    {!loadError && loading && <div className="grid min-h-48 place-items-center text-sm text-zinc-500"><LoaderCircle className="animate-spin" size={22} />Loading membership plans…</div>}

    {!loadError && !loading && <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {plans.map((plan) => <Card key={plan.id} className={`relative flex flex-col p-5 transition hover:border-white/[0.13] ${plan.status === 'inactive' || plan.archived_at ? 'opacity-70' : ''}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-lime-400/10 text-lime-300"><CircleDollarSign size={19} /></span>
            <div><h2 className="font-display text-sm font-semibold text-white">{plan.name}</h2><p className="mt-1 flex items-center gap-1 text-[11px] text-zinc-500"><Clock3 size={12} />{durationLabel(plan.duration_value, plan.duration_unit)}</p></div>
          </div>
          <Badge tone={plan.archived_at ? 'red' : plan.status === 'active' ? 'green' : 'default'}>{plan.archived_at ? 'Archived' : plan.status === 'active' ? 'Active' : 'Inactive'}</Badge>
        </div>
        <p className="mt-4 min-h-10 text-xs leading-relaxed text-zinc-400">{plan.description || 'No description provided.'}</p>
        <div className="mt-4 flex items-end justify-between border-b border-white/[0.06] pb-4">
          <div><p className="font-display text-2xl font-bold text-white">{formatCurrency(plan.price, plan.currency)}</p><p className="mt-1 text-[10px] text-zinc-600">per {durationLabel(plan.duration_value, plan.duration_unit)}</p></div>
        </div>
        <div className="space-y-3 py-4">
          <div className="flex justify-between gap-3 text-xs"><span className="text-zinc-500">Registration fee</span><span className="text-zinc-300">{formatCurrency(plan.registration_fee, plan.currency)}</span></div>
        </div>
        <div className="border-t border-white/[0.06] pt-4">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Included features</p>
          <div className="flex flex-wrap gap-1.5">{plan.included_features.length
            ? plan.included_features.map((feature) => <span key={feature} className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] px-2.5 py-1 text-[10px] text-zinc-400"><Check size={11} className="text-lime-300" />{feature}</span>)
            : <span className="text-xs text-zinc-500">No features listed</span>}</div>
        </div>
        <p className="mt-4 text-[10px] text-zinc-600"><span className="text-zinc-500">Access restrictions:</span> {plan.access_restrictions || 'None'}</p>
        <div className="mt-auto flex justify-end gap-2 pt-5">
          <Button type="button" variant="ghost" icon={<Eye size={14} />} onClick={() => void viewPlan(plan)}>View</Button>
          {canManage && !plan.archived_at && <>
            <Button type="button" variant="ghost" icon={<Pencil size={14} />} onClick={() => openForm(plan)}>Edit</Button>
            <Button type="button" variant="danger" icon={<Archive size={14} />} onClick={() => { setActionError(''); setArchiveTarget(plan); }}>Archive</Button>
          </>}
        </div>
      </Card>)}
      {!plans.length && <Card className="col-span-full p-12 text-center">
        <p className="text-sm text-zinc-400">{total ? 'No plans match these filters.' : 'No membership plans yet.'}</p>
        {!total && canManage && <Button className="mt-4" variant="primary" icon={<Plus size={15} />} onClick={() => openForm()}>Create plan</Button>}
      </Card>}
    </div>}

    {!loadError && !loading && total > 0 && <div className="mt-5 flex items-center justify-between text-xs text-zinc-500">
      <span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total} plans</span>
      <div className="flex items-center gap-2">
        <Button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={15} /></Button>
        <span>Page {page} of {totalPages}</span>
        <Button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}><ChevronRight size={15} /></Button>
      </div>
    </div>}

    <Modal
      open={modalOpen}
      title={selected ? 'Edit membership plan' : 'Create membership plan'}
      description="Set your own duration, pricing and access details."
      onClose={() => setModalOpen(false)}
      onSubmit={(event) => { void savePlan(event); }}
      submitLabel={submitting ? 'Saving…' : selected ? 'Save plan' : 'Create plan'}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Plan name" name="name" required maxLength={120} defaultValue={selected?.name} placeholder="e.g. Monthly Membership" className="sm:col-span-2" />
        <TextAreaField label="Description" name="description" rows={2} defaultValue={selected?.description ?? ''} placeholder="Describe who this plan is for" className="sm:col-span-2" />
        <Field label="Duration value" name="duration_value" type="number" min="1" step="1" required defaultValue={selected?.duration_value ?? 1} />
        <SelectField label="Duration unit" name="duration_unit" defaultValue={selected?.duration_unit ?? 'months'}>
          {durationUnits.map((unit) => <option key={unit} value={unit}>{unit[0].toUpperCase()}{unit.slice(1)}</option>)}
        </SelectField>
        <Field label={`Membership price (${currency})`} name="price" type="number" min="0" step="0.01" required defaultValue={selected?.price ?? ''} />
        <Field label={`Registration fee (${currency})`} name="registration_fee" type="number" min="0" step="0.01" defaultValue={selected?.registration_fee ?? '0.00'} />
        <div className="sm:col-span-2">
          <span className="mb-1.5 block text-xs font-medium text-zinc-400">Included features</span>
          <div className="flex gap-2">
            <input value={featureInput} onChange={(event) => setFeatureInput(event.target.value)} onKeyDown={(event) => {
              if (event.key === 'Enter') { event.preventDefault(); addFeature(); }
            }} aria-label="New included feature" placeholder="Add a feature" className="min-w-0 flex-1 rounded-xl border border-white/[0.09] bg-[#0d0f12] px-3.5 py-2.5 text-sm text-white outline-none focus:border-lime-400/60 placeholder:text-zinc-600" />
            <Button type="button" onClick={addFeature}>Add</Button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">{features.map((feature) => <span key={feature} className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-xs text-zinc-300">
            {feature}<button type="button" aria-label={`Remove ${feature}`} onClick={() => setFeatures((current) => current.filter((item) => item !== feature))} className="text-zinc-500 hover:text-white"><X size={12} /></button>
          </span>)}</div>
        </div>
        <TextAreaField label="Access restrictions" name="access_restrictions" rows={2} defaultValue={selected?.access_restrictions ?? ''} placeholder="Optional restrictions" className="sm:col-span-2" />
        {selected ? <SelectField label="Status" name="status" defaultValue={selected.status}>
          <option value="active">Active</option><option value="inactive">Inactive</option>
        </SelectField> : <p className="text-xs text-zinc-500 sm:col-span-2">New plans are created as active.</p>}
        {actionError && <p role="alert" className="text-sm text-rose-300 sm:col-span-2">{actionError}</p>}
      </div>
    </Modal>

    {details && <div role="dialog" aria-modal="true" aria-labelledby="plan-details-title" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => {
      if (event.target === event.currentTarget) setDetails(null);
    }}>
      <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#15171c] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4"><div><h2 id="plan-details-title" className="font-display text-lg font-semibold text-white">{details.name}</h2><p className="mt-1 text-sm text-zinc-400">{durationLabel(details.duration_value, details.duration_unit)} · {details.duration_days} normalized days</p></div><button aria-label="Close plan details" onClick={() => setDetails(null)} className="rounded-lg p-2 text-zinc-400 hover:bg-white/[0.06]"><X size={18} /></button></div>
        <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
          <div><p className="text-xs text-zinc-500">Price</p><p className="mt-1 text-white">{formatCurrency(details.price, details.currency)}</p></div>
          <div><p className="text-xs text-zinc-500">Registration fee</p><p className="mt-1 text-white">{formatCurrency(details.registration_fee, details.currency)}</p></div>
          <div><p className="text-xs text-zinc-500">Status</p><p className="mt-1 text-white">{details.archived_at ? 'Archived' : details.status}</p></div>
          <div><p className="text-xs text-zinc-500">Created</p><p className="mt-1 text-white">{new Date(details.created_at).toLocaleDateString()}</p></div>
        </div>
        <div className="mt-5"><p className="text-xs text-zinc-500">Description</p><p className="mt-1 text-sm text-zinc-300">{details.description || 'No description provided.'}</p></div>
        <div className="mt-4"><p className="text-xs text-zinc-500">Included features</p><p className="mt-1 text-sm text-zinc-300">{details.included_features.join(', ') || 'None'}</p></div>
        <div className="mt-4"><p className="text-xs text-zinc-500">Access restrictions</p><p className="mt-1 text-sm text-zinc-300">{details.access_restrictions || 'None'}</p></div>
        <div className="mt-6 flex justify-end"><Button type="button" onClick={() => setDetails(null)}>Close</Button></div>
      </div>
    </div>}

    {archiveTarget && <div role="alertdialog" aria-modal="true" aria-labelledby="archive-title" className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#15171c] p-5 shadow-2xl">
        <h2 id="archive-title" className="font-display text-lg font-semibold text-white">Archive membership plan?</h2>
        <p className="mt-2 text-sm text-zinc-400">“{archiveTarget.name}” will be marked inactive and hidden from the default list. Its history will be preserved.</p>
        {actionError && <p role="alert" className="mt-3 text-sm text-rose-300">{actionError}</p>}
        <div className="mt-5 flex justify-end gap-2"><Button type="button" disabled={archiving} onClick={() => setArchiveTarget(null)}>Cancel</Button><Button type="button" variant="danger" disabled={archiving} onClick={() => void archivePlan()}>{archiving ? 'Archiving…' : 'Archive plan'}</Button></div>
      </div>
    </div>}
  </>;
}
