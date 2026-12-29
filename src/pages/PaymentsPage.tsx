import { CalendarDays, Download, Eye, Plus, RefreshCw, Search, Wallet, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, Card, Field, Modal, PageTitle, SelectField, StatusBadge, Table, TableHead, TextAreaField } from '../components/dashboard/Ui';
import { paymentService } from '../services/paymentService';
import type {
  ApiPayment,
  ApiPaymentBalance,
  ApiPaymentDetail,
  ApiPaymentMethod,
  ApiPaymentHistory,
  ApiPaymentStatus,
  ApiPaymentSummary,
} from '../types/gym';
import { toLocalDate } from '../utils/date';

const methods: { value: ApiPaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'card', label: 'Card' },
  { value: 'online', label: 'Online' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];
const statuses: ApiPaymentStatus[] = ['completed', 'pending', 'failed', 'partially_refunded', 'refunded'];

function money(value: string | number, currency = 'PKR'): string {
  const raw = String(value);
  const [wholePart, fractionalPart = ''] = raw.split('.');
  const negative = wholePart.startsWith('-');
  const whole = BigInt(wholePart || '0');
  const formatted = new Intl.NumberFormat('en-PK').format(negative ? -whole : whole);
  const fraction = fractionalPart.padEnd(2, '0').slice(0, 2);
  return `${currency} ${formatted}.${fraction}`;
}

function displayDate(value: string): string {
  return new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

export function PaymentsPage() {
  const [payments, setPayments] = useState<ApiPayment[]>([]);
  const [balances, setBalances] = useState<ApiPaymentBalance[]>([]);
  const [duesRows, setDuesRows] = useState<ApiPaymentBalance[]>([]);
  const [overdueBalances, setOverdueBalances] = useState<ApiPaymentBalance[]>([]);
  const [duesTotal, setDuesTotal] = useState(0);
  const [overdueTotal, setOverdueTotal] = useState(0);
  const [duesPages, setDuesPages] = useState(0);
  const [overduePages, setOverduePages] = useState(0);
  const [summary, setSummary] = useState<ApiPaymentSummary | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [balancePage, setBalancePage] = useState(1);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [listMode, setListMode] = useState<'payments' | 'dues' | 'overdue'>('payments');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [refundPayment, setRefundPayment] = useState<ApiPayment | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedMembershipId, setSelectedMembershipId] = useState('');
  const [selectedDetail, setSelectedDetail] = useState<ApiPaymentDetail | null>(null);
  const [memberHistory, setMemberHistory] = useState<ApiPaymentHistory | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, paymentSummary, duesList, duesPageList, overduePageList] = await Promise.all([
        paymentService.list({
          page,
          page_size: 20,
          search: query,
          status: (statusFilter || undefined) as ApiPaymentStatus | undefined,
          payment_method: (methodFilter || undefined) as ApiPaymentMethod | undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
        }),
        paymentService.summary(),
        paymentService.dues(1, 100),
        paymentService.dues(balancePage, 20),
        paymentService.overdue(balancePage, 20),
      ]);
      setPayments(list.payments);
      setTotal(list.total);
      setTotalPages(list.total_pages);
      setSummary(paymentSummary);
      setBalances(duesList.memberships);
      setDuesRows(duesPageList.memberships);
      setOverdueBalances(overduePageList.memberships);
      setOverdueTotal(overduePageList.total);
      setDuesTotal(duesPageList.total);
      setDuesPages(duesPageList.total_pages);
      setOverduePages(overduePageList.total_pages);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load payment information.');
    } finally {
      setLoading(false);
    }
  }, [page, balancePage, query, statusFilter, methodFilter, dateFrom, dateTo]);

  useEffect(() => { void refresh(); }, [refresh]);

  const members = useMemo(() => {
    const unique = new Map<string, ApiPaymentBalance>();
    for (const balance of balances) unique.set(balance.member_id, balance);
    return [...unique.values()];
  }, [balances]);
  const selectableMemberships = balances.filter((balance) => !selectedMemberId || balance.member_id === selectedMemberId);
  const chosenBalance = balances.find((balance) => balance.membership_id === selectedMembershipId);
  const selectedRows = listMode === 'dues' ? duesRows : listMode === 'overdue' ? overdueBalances : null;

  const openNewPayment = () => {
    setSelectedMemberId('');
    setSelectedMembershipId('');
    setError('');
    setPaymentOpen(true);
  };

  const recordPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = String(form.get('amount') ?? '');
    const method = String(form.get('method')) as ApiPaymentMethod;
    const transactionDate = String(form.get('transaction_date') ?? '');
    if (!selectedMembershipId || !amount || !transactionDate) {
      setError('Select a member and membership, then enter an amount and transaction date.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await paymentService.create({
        membership_id: selectedMembershipId,
        amount,
        payment_method: method,
        payment_type: 'membership_fee',
        transaction_date: new Date(transactionDate).toISOString(),
        external_reference: String(form.get('external_reference') ?? '') || undefined,
        notes: String(form.get('notes') ?? '') || undefined,
      });
      setPaymentOpen(false);
      setNotice('Payment recorded successfully. Membership balance has been refreshed.');
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to record this payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitRefund = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!refundPayment) return;
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError('');
    try {
      const detail = await paymentService.refund(
        refundPayment.id,
        String(form.get('amount') ?? ''),
        String(form.get('reason') ?? ''),
      );
      setRefundPayment(null);
      setNotice(`Refund ${detail.refunds[detail.refunds.length - 1]?.refund_reference ?? ''} recorded.`);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to record this refund.');
    } finally {
      setSubmitting(false);
    }
  };

  const showDetail = async (payment: ApiPayment) => {
    setError('');
    try {
      const [detail, history] = await Promise.all([
        paymentService.get(payment.id),
        paymentService.memberHistory(payment.member_id),
      ]);
      setSelectedDetail(detail);
      setMemberHistory(history);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load payment details.');
    }
  };

  const exportCsv = async () => {
    setError('');
    try {
      const csv = await paymentService.exportCsv(dateFrom || undefined, dateTo || undefined);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'gymflow-payments.csv';
      link.click();
      URL.revokeObjectURL(url);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to export payment history.');
    }
  };

  const stats: { label: string; value: string; hint: string; icon: LucideIcon; tone: string }[] = [
    { label: "Today's collections", value: money(summary?.today_collected ?? '0', summary?.currency ?? 'PKR'), hint: 'Net of refunds', icon: Wallet, tone: 'text-lime-300 bg-lime-400/10' },
    { label: 'Monthly collections', value: money(summary?.month_collected ?? '0', summary?.currency ?? 'PKR'), hint: 'Completed transactions', icon: CalendarDays, tone: 'text-sky-300 bg-sky-400/10' },
    { label: 'Outstanding dues', value: money(summary?.total_outstanding ?? '0', summary?.currency ?? 'PKR'), hint: `${summary?.partially_paid_memberships ?? 0} partially paid`, icon: RefreshCw, tone: 'text-amber-300 bg-amber-400/10' },
    { label: 'Unpaid memberships', value: String(summary?.unpaid_memberships ?? 0), hint: `${summary?.overdue_memberships ?? 0} overdue`, icon: Wallet, tone: 'text-rose-300 bg-rose-400/10' },
  ];

  return <>
    <PageTitle title="Payments & Dues" description="Track real collections, refunds and outstanding membership balances." action={<div className="flex gap-2"><Button icon={<Download size={15} />} onClick={() => void exportCsv()}>Export CSV</Button><Button variant="primary" icon={<Plus size={16} />} onClick={openNewPayment}>Record payment</Button></div>} />
    {notice && <div role="status" className="mb-4 flex items-center justify-between rounded-xl border border-lime-400/20 bg-lime-400/[0.06] px-4 py-3 text-xs text-lime-200">{notice}<button onClick={() => setNotice('')} className="text-lime-100">Dismiss</button></div>}
    {error && <div role="alert" className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-xs text-rose-200">{error}</div>}
    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
      {stats.map(({ label, value, hint, icon: Icon, tone }) => <Card key={label} className="p-4"><div className="flex items-center justify-between"><span className="text-xs text-zinc-400">{label}</span><span className={`grid h-8 w-8 place-items-center rounded-lg ${tone}`}><Icon size={16} /></span></div><p className="mt-3 font-display text-xl font-bold text-white">{value}</p><p className="mt-1 text-[10px] text-zinc-600">{hint}</p></Card>)}
    </div>
    <Card className="mt-5 overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-sm font-semibold text-white">{listMode === 'payments' ? 'Payment transactions' : listMode === 'dues' ? 'Outstanding dues' : 'Overdue balances'}</h2><p className="mt-1 text-xs text-zinc-500">Transaction ledger and membership balances are kept separate.</p></div>
          <div className="flex gap-2">
            {(['payments', 'dues', 'overdue'] as const).map((mode) => <button key={mode} onClick={() => { setListMode(mode); setBalancePage(1); }} className={`rounded-lg px-3 py-2 text-xs capitalize ${listMode === mode ? 'bg-lime-400/10 text-lime-300' : 'text-zinc-500 hover:bg-white/[0.04]'}`}>{mode === 'dues' ? 'Outstanding dues' : mode}</button>)}
          </div>
        </div>
        {listMode === 'payments' && <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <label className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 sm:w-48"><Search size={14} className="text-zinc-500" /><input value={query} onChange={(event) => { setPage(1); setQuery(event.target.value); }} placeholder="Search reference, member" className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-600" /></label>
          <select value={statusFilter} onChange={(event) => { setPage(1); setStatusFilter(event.target.value); }} aria-label="Filter by payment status" className="rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-300 outline-none"><option value="">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select>
          <select value={methodFilter} onChange={(event) => { setPage(1); setMethodFilter(event.target.value); }} aria-label="Filter by payment method" className="rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-300 outline-none"><option value="">All methods</option>{methods.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}</select>
          <label className="text-[10px] text-zinc-500">From<input type="date" value={dateFrom} onChange={(event) => { setPage(1); setDateFrom(event.target.value); }} className="ml-2 rounded-lg border border-white/[0.08] bg-[#0d0f12] px-2 py-2 text-xs text-zinc-300 [color-scheme:dark]" /></label>
          <label className="text-[10px] text-zinc-500">To<input type="date" value={dateTo} onChange={(event) => { setPage(1); setDateTo(event.target.value); }} className="ml-2 rounded-lg border border-white/[0.08] bg-[#0d0f12] px-2 py-2 text-xs text-zinc-300 [color-scheme:dark]" /></label>
        </div>}
      </div>
      {loading ? <div className="grid min-h-44 place-items-center text-sm text-zinc-500">Loading payment data…</div> : listMode === 'payments' ? <Table minWidth="1080px">
        <TableHead><tr>{['Reference', 'Member', 'Membership', 'Amount', 'Refunds', 'Net collected', 'Method', 'Date', 'Status', ''].map((heading) => <th key={heading} className="px-4 py-3.5 font-medium first:pl-5">{heading}</th>)}</tr></TableHead>
        <tbody>
          {payments.map((payment) => <tr key={payment.id} className="border-t border-white/[0.05] hover:bg-white/[0.018]">
            <td className="px-4 py-3.5 pl-5 text-xs font-medium text-zinc-400">{payment.payment_reference}</td>
            <td className="px-4 py-3.5"><p className="text-xs font-medium text-zinc-200">{payment.member_full_name}</p><p className="mt-1 text-[10px] text-zinc-600">{payment.member_phone}</p></td>
            <td className="px-4 py-3.5 text-xs text-zinc-400">{payment.plan_name}</td>
            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-300">{money(payment.amount, payment.currency)}</td>
            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-400">{money(payment.refunded_amount, payment.currency)}</td>
            <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-lime-200">{money(payment.net_amount, payment.currency)}</td>
            <td className="whitespace-nowrap px-4 py-3.5 text-xs capitalize text-zinc-400">{payment.payment_method.replaceAll('_', ' ')}</td>
            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-500">{displayDate(payment.transaction_date)}</td>
            <td className="px-4 py-3.5"><StatusBadge status={payment.status.replaceAll('_', ' ')} /></td>
            <td className="px-4 py-3.5 pr-5"><div className="flex gap-1"><button onClick={() => void showDetail(payment)} title="Payment details" className="rounded-lg p-2 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"><Eye size={15} /></button>{payment.status === 'completed' || payment.status === 'partially_refunded' ? <button onClick={() => setRefundPayment(payment)} className="rounded-lg px-2 py-1 text-[10px] text-amber-300 hover:bg-amber-400/10">Refund</button> : null}</div></td>
          </tr>)}
          {!payments.length && <tr><td colSpan={10} className="px-5 py-12 text-center text-sm text-zinc-500">{query || statusFilter || methodFilter || dateFrom || dateTo ? 'No transactions match these filters.' : 'No payment transactions recorded yet.'}</td></tr>}
        </tbody>
      </Table> : <Table minWidth="850px">
        <TableHead><tr>{['Member', 'Plan', 'Membership status', 'Total charge', 'Paid', 'Refunded', 'Outstanding', 'Expiry'].map((heading) => <th key={heading} className="px-4 py-3.5 font-medium first:pl-5">{heading}</th>)}</tr></TableHead>
        <tbody>{(selectedRows ?? []).map((balance) => <tr key={balance.membership_id} className="border-t border-white/[0.05]"><td className="px-4 py-3.5 pl-5"><p className="text-xs font-medium text-zinc-200">{balance.member_full_name}</p><p className="mt-1 text-[10px] text-zinc-600">{balance.member_phone}</p></td><td className="px-4 py-3.5 text-xs text-zinc-400">{balance.plan_name}</td><td className="px-4 py-3.5"><StatusBadge status={balance.membership_status} /></td><td className="px-4 py-3.5 text-xs text-zinc-300">{money(balance.total_charge, balance.currency)}</td><td className="px-4 py-3.5 text-xs text-zinc-300">{money(balance.completed_payments, balance.currency)}</td><td className="px-4 py-3.5 text-xs text-zinc-400">{money(balance.refunds, balance.currency)}</td><td className="px-4 py-3.5 text-xs font-semibold text-amber-200">{money(balance.outstanding_balance, balance.currency)}</td><td className="px-4 py-3.5 text-xs text-zinc-500">{balance.end_date}</td></tr>)}{!selectedRows?.length && <tr><td colSpan={8} className="px-5 py-12 text-center text-sm text-zinc-500">No outstanding balances.</td></tr>}</tbody>
      </Table>}
      <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-4"><span className="text-xs text-zinc-500">{listMode === 'payments' ? `${total} transactions · page ${page} of ${Math.max(1, totalPages)}` : `${listMode === 'dues' ? duesTotal : overdueTotal} memberships · page ${balancePage} of ${Math.max(1, listMode === 'dues' ? duesPages : overduePages)}`}</span><div className="flex gap-2"><Button disabled={(listMode === 'payments' ? page : balancePage) <= 1 || loading} onClick={() => listMode === 'payments' ? setPage((value) => Math.max(1, value - 1)) : setBalancePage((value) => Math.max(1, value - 1))}>Previous</Button><Button disabled={(listMode === 'payments' ? page >= totalPages : balancePage >= (listMode === 'dues' ? duesPages : overduePages)) || loading} onClick={() => listMode === 'payments' ? setPage((value) => value + 1) : setBalancePage((value) => value + 1)}>Next</Button></div></div>
    </Card>
    {summary?.daily_method_breakdown.length ? <Card className="mt-5 p-5"><div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold text-white">Today's collection by payment method</h2><p className="mt-1 text-xs text-zinc-500">Net collection reflects refunds.</p></div><Badge tone="green">{money(summary.today_collected, summary.currency)}</Badge></div><div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{summary.daily_method_breakdown.map((item) => <div key={item.payment_method} className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-white/[0.02] p-3"><span className="text-xs capitalize text-zinc-400">{item.payment_method.replaceAll('_', ' ')}</span><span className="text-xs font-medium text-zinc-200">{money(item.net_collected, summary.currency)}</span></div>)}</div></Card> : null}

    <Modal open={paymentOpen} title="Record a payment" description="Record an actual transaction against a membership's outstanding balance." onClose={() => setPaymentOpen(false)} onSubmit={(event) => void recordPayment(event)} submitLabel={submitting ? 'Saving…' : 'Save payment'}>
      <div className="space-y-4">
        <SelectField label="Member" value={selectedMemberId} required onChange={(event) => { setSelectedMemberId(event.target.value); setSelectedMembershipId(''); }}><option value="">Select member</option>{members.map((member) => <option key={member.member_id} value={member.member_id}>{member.member_full_name} · {member.member_phone}</option>)}</SelectField>
        <SelectField label="Membership" value={selectedMembershipId} required onChange={(event) => setSelectedMembershipId(event.target.value)}><option value="">Select membership</option>{selectableMemberships.map((balance) => <option key={balance.membership_id} value={balance.membership_id}>{balance.plan_name} · Due {money(balance.outstanding_balance, balance.currency)}</option>)}</SelectField>
        {chosenBalance && <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] p-3 text-xs text-amber-100/80">Outstanding balance: <strong>{money(chosenBalance.outstanding_balance, chosenBalance.currency)}</strong></div>}
        <div className="grid gap-4 sm:grid-cols-2"><Field label={`Payment amount (${chosenBalance?.currency ?? 'PKR'})`} name="amount" type="number" min="0.01" max={chosenBalance?.outstanding_balance} step="0.01" required placeholder="0.00" /><SelectField label="Payment method" name="method" required defaultValue="cash">{methods.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}</SelectField></div>
        <Field label="Transaction date and time" name="transaction_date" type="datetime-local" required defaultValue={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)} />
        <Field label="External reference (optional)" name="external_reference" maxLength={120} placeholder="Bank or cheque reference" />
        <TextAreaField label="Notes (optional)" name="notes" rows={2} maxLength={2000} placeholder="Additional transaction details" />
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      </div>
    </Modal>

    <Modal open={Boolean(refundPayment)} title="Refund payment" description={refundPayment ? `${refundPayment.payment_reference} · Refundable ${money(refundPayment.net_amount, refundPayment.currency)}` : undefined} onClose={() => setRefundPayment(null)} onSubmit={(event) => void submitRefund(event)} submitLabel={submitting ? 'Saving…' : 'Record refund'}>
      <div className="space-y-4"><Field label={`Refund amount (${refundPayment?.currency ?? 'PKR'})`} name="amount" type="number" min="0.01" max={refundPayment?.net_amount} step="0.01" required /><TextAreaField label="Reason (optional)" name="reason" rows={3} maxLength={2000} placeholder="Reason for refund" />{error && <p role="alert" className="text-xs text-rose-300">{error}</p>}</div>
    </Modal>

    <Modal open={Boolean(selectedDetail)} title="Payment details" description={selectedDetail ? `${selectedDetail.payment_reference} · ${selectedDetail.member_full_name} · ${selectedDetail.plan_name}` : undefined} onClose={() => { setSelectedDetail(null); setMemberHistory(null); }} onSubmit={(event) => { event.preventDefault(); setSelectedDetail(null); setMemberHistory(null); }} submitLabel="Done">
      {selectedDetail && <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2">{[['Amount', money(selectedDetail.amount, selectedDetail.currency)], ['Refunded', money(selectedDetail.refunded_amount, selectedDetail.currency)], ['Net collected', money(selectedDetail.net_amount, selectedDetail.currency)], ['Method', selectedDetail.payment_method.replaceAll('_', ' ')], ['Date', displayDate(selectedDetail.transaction_date)], ['Status', selectedDetail.status]].map(([label, value]) => <div key={label} className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3"><p className="text-[10px] text-zinc-500">{label}</p><p className="mt-1 text-xs capitalize text-zinc-200">{value}</p></div>)}</div><div><h3 className="mb-2 text-xs font-semibold text-zinc-300">Member payment history</h3>{memberHistory?.payments.length ? memberHistory.payments.map((entry) => <div key={entry.id} className="mb-2 flex items-center justify-between rounded-lg border border-white/[0.05] p-3 text-xs"><span className="text-zinc-400">{entry.payment_reference} · {entry.plan_name} · {displayDate(entry.transaction_date)}</span><span className="text-zinc-200">{money(entry.net_amount, entry.currency)}</span></div>) : <p className="text-xs text-zinc-500">No transactions recorded for this member.</p>}</div><div><h3 className="mb-2 text-xs font-semibold text-zinc-300">Membership balances</h3>{memberHistory?.memberships.map((balance) => <div key={balance.membership_id} className="mb-2 rounded-lg border border-white/[0.05] p-3"><div className="flex items-center justify-between gap-3 text-xs"><span className="text-zinc-300">{balance.plan_name}</span><StatusBadge status={balance.payment_status.replaceAll('_', ' ')} /></div><div className="mt-2 flex justify-between text-[10px] text-zinc-500"><span>{money(balance.outstanding_balance, balance.currency)} due</span><span>{balance.payment_progress_percent}% collected</span></div></div>)}</div><div><h3 className="mb-2 text-xs font-semibold text-zinc-300">Immutable refund records</h3>{selectedDetail.refunds.length ? selectedDetail.refunds.map((refund) => <div key={refund.id} className="mb-2 flex justify-between rounded-lg border border-white/[0.05] p-3 text-xs"><span className="text-zinc-400">{refund.refund_reference} · {refund.reason || 'No reason provided'}</span><span className="text-amber-200">{money(refund.amount, selectedDetail.currency)}</span></div>) : <p className="text-xs text-zinc-500">No refunds recorded.</p>}</div></div>}
    </Modal>
  </>;
}
