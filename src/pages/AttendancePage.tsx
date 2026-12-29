import { Activity, CalendarDays, ChevronLeft, ChevronRight, Clock3, LogIn, LogOut, Search, Users, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, Card, Modal, PageTitle, SelectField, Table, TableHead } from '../components/dashboard/Ui';
import { useGymData } from '../hooks/useGymData';
import { attendanceService } from '../services/attendanceService';
import { getApiAccessToken } from '../services/api';
import { memberService } from '../services/memberService';
import type {
  ApiAttendanceEligibility,
  ApiAttendanceList,
  ApiAttendanceMemberHistory,
  ApiAttendancePeriodSummary,
  ApiAttendanceRecord,
  ApiAttendanceStats,
  AttendanceRecord,
  GymMember,
} from '../types/gym';
import { toLocalDate, toLocalMonth } from '../utils/date';

const todayISO = (timezone?: string) => timezone
  ? new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  : toLocalDate(new Date());
const clockTime = () => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

function localDate(value: string, timezone?: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}

function localTime(value: string | null, timezone?: string): string {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

function saveCsv(content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'gymflow-attendance.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

export function AttendancePage() {
  const { data, updateData } = useGymData();
  const backendMode = Boolean(getApiAccessToken());
  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState(todayISO());
  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState<ApiAttendanceList | null>(null);
  const [current, setCurrent] = useState<ApiAttendanceList | null>(null);
  const [stats, setStats] = useState<ApiAttendanceStats | null>(null);
  const [monthly, setMonthly] = useState<ApiAttendancePeriodSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberMatches, setMemberMatches] = useState<GymMember[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [eligibility, setEligibility] = useState<ApiAttendanceEligibility | null>(null);
  const [memberHistory, setMemberHistory] = useState<ApiAttendanceMemberHistory | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const loadBackendData = useCallback(async () => {
    if (!backendMode) return;
    setLoading(true);
    setError('');
    try {
      const attendanceStats = await attendanceService.stats();
      const gymToday = todayISO(attendanceStats.gym_timezone);
      const selectedDate = dateFilter === todayISO() ? gymToday : dateFilter;
      if (selectedDate !== dateFilter) setDateFilter(selectedDate);
      const month = new Date(`${selectedDate}T00:00:00`);
      const [records, currentRecords, monthSummary] = await Promise.all([
        attendanceService.list({
          page,
          page_size: 20,
          date_from: selectedDate,
          date_to: selectedDate,
          search: query || undefined,
          status: statusFilter ? statusFilter as 'checked_in' | 'checked_out' : undefined,
          check_in_method: methodFilter ? methodFilter as 'manual' | 'qr_code' | 'barcode' | 'other' : undefined,
        }),
        attendanceService.current(1, 100),
        attendanceService.monthly(month.getFullYear(), month.getMonth() + 1),
      ]);
      setHistory(records);
      setCurrent(currentRecords);
      setStats(attendanceStats);
      setMonthly(monthSummary);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load attendance.');
    } finally {
      setLoading(false);
    }
  }, [backendMode, dateFilter, methodFilter, page, query, statusFilter]);

  useEffect(() => {
    void loadBackendData();
  }, [loadBackendData]);

  useEffect(() => {
    if (!backendMode) return undefined;
    const timer = window.setInterval(() => void loadBackendData(), 30_000);
    return () => window.clearInterval(timer);
  }, [backendMode, loadBackendData]);

  const todayRecords = data.attendance.filter((record) => record.date === todayISO());
  const currentlyChecked = todayRecords.filter((record) => !record.checkOut);
  const thisMonth = toLocalMonth(new Date());
  const monthVisits = data.attendance.filter((record) => record.date.startsWith(thisMonth)).length;
  const peakHour = stats?.peak_attendance_hours[0]?.hour;
  const peakHourLabel = peakHour === undefined
    ? '—'
    : new Date(2000, 0, 1, peakHour).toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
  const statistics: { label: string; count: number | string; hint: string; icon: LucideIcon; tone: string }[] = [
    { label: 'Today’s attendance', count: backendMode ? stats?.today_total_check_ins ?? 0 : todayRecords.length, hint: 'Member check-ins today', icon: Users, tone: 'text-lime-300 bg-lime-400/10' },
    { label: 'Currently checked in', count: backendMode ? stats?.currently_checked_in ?? 0 : currentlyChecked.length, hint: 'Members at your gym now', icon: Activity, tone: 'text-sky-300 bg-sky-400/10' },
    { label: 'Unique visitors', count: backendMode ? stats?.unique_members_present_today ?? 0 : new Set(todayRecords.map((record) => record.memberId)).size, hint: 'Distinct members today', icon: Users, tone: 'text-amber-300 bg-amber-400/10' },
    { label: 'Visits this month', count: backendMode ? monthly?.total_check_ins ?? 0 : monthVisits, hint: 'Total member visits', icon: CalendarDays, tone: 'text-violet-300 bg-violet-400/10' },
    { label: 'Peak attendance hour', count: backendMode ? peakHourLabel : '—', hint: 'Busiest check-in hour today', icon: Clock3, tone: 'text-rose-300 bg-rose-400/10' },
  ];
  const visible = useMemo(() => data.attendance.filter((record) => {
    const member = data.members.find((item) => item.id === record.memberId);
    return record.date === dateFilter && `${member?.name ?? ''} ${record.memberId}`.toLowerCase().includes(query.toLowerCase());
  }).sort((a, b) => b.checkIn.localeCompare(a.checkIn)), [data.attendance, data.members, dateFilter, query]);
  const dayCounts = useMemo(() => {
    if (backendMode && monthly) return Object.fromEntries(monthly.daily_trend.map((point) => [point.date, point.check_ins]));
    return data.attendance.reduce<Record<string, number>>((counts, record) => {
      counts[record.date] = (counts[record.date] ?? 0) + 1;
      return counts;
    }, {});
  }, [backendMode, data.attendance, monthly]);

  const addCheckIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (backendMode) {
      if (!eligibility?.eligible || !selectedMemberId) {
        setError(eligibility?.reason ?? 'Search for and select an eligible member first.');
        return;
      }
      setBusy(true);
      setError('');
      try {
        await attendanceService.checkIn(selectedMemberId);
        setNotice(`${eligibility.member_full_name} checked in successfully.`);
        setCheckInOpen(false);
        setEligibility(null);
        setSelectedMemberId('');
        setMemberSearch('');
        await loadBackendData();
      } catch (checkInError) {
        setError(checkInError instanceof Error ? checkInError.message : 'Unable to check in this member.');
      } finally {
        setBusy(false);
      }
      return;
    }
    const form = new FormData(event.currentTarget);
    const memberId = String(form.get('memberId'));
    if (!data.members.some((member) => member.id === memberId && member.status === 'Active')) return;
    const record: AttendanceRecord = { id: `AT-${411 + data.attendance.length}`, memberId, date: todayISO(), checkIn: clockTime(), checkOut: '' };
    updateData((currentData) => ({ ...currentData, attendance: [record, ...currentData.attendance] }));
    setCheckInOpen(false);
  };
  const checkOut = async (record: ApiAttendanceRecord | AttendanceRecord) => {
    if (backendMode && 'member_id' in record) {
      setBusy(true);
      setError('');
      try {
        await attendanceService.checkOut(record.member_id);
        setNotice(`${record.member_full_name} checked out successfully.`);
        await loadBackendData();
      } catch (checkOutError) {
        setError(checkOutError instanceof Error ? checkOutError.message : 'Unable to check out this member.');
      } finally {
        setBusy(false);
      }
      return;
    }
    updateData((currentData) => ({
      ...currentData,
      attendance: currentData.attendance.map((item) => item.id === record.id ? { ...item, checkOut: clockTime() } : item),
    }));
  };
  const searchMembers = async () => {
    setError('');
    setEligibility(null);
    setSelectedMemberId('');
    try {
      const result = await memberService.list({ page: 1, page_size: 20, search: memberSearch.trim() || undefined });
      setMemberMatches(result.members);
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : 'Unable to search members.');
    }
  };
  const selectMember = async (memberId: string) => {
    setSelectedMemberId(memberId);
    setEligibility(null);
    if (!memberId) return;
    try {
      setEligibility(await attendanceService.eligibility(memberId));
    } catch (eligibilityError) {
      setError(eligibilityError instanceof Error ? eligibilityError.message : 'Unable to check membership eligibility.');
    }
  };
  const showMemberHistory = async (record: ApiAttendanceRecord) => {
    setError('');
    try {
      setMemberHistory(await attendanceService.memberHistory(record.member_id));
      setHistoryOpen(true);
    } catch (historyError) {
      setError(historyError instanceof Error ? historyError.message : 'Unable to load member attendance history.');
    }
  };
  const exportHistory = async () => {
    try {
      const csv = await attendanceService.exportCsv({
        date_from: dateFilter,
        date_to: dateFilter,
        search: query || undefined,
        status: statusFilter ? statusFilter as 'checked_in' | 'checked_out' : undefined,
        check_in_method: methodFilter ? methodFilter as 'manual' | 'qr_code' | 'barcode' | 'other' : undefined,
      });
      saveCsv(csv);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'Unable to export attendance.');
    }
  };

  const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
  const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
  const calendarDays = [...Array(monthStart.getDay()).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];

  return <>
    <PageTitle title="Attendance" description="Monitor daily check-ins and member visits." action={<Button variant="primary" icon={<LogIn size={16} />} onClick={() => { setError(''); setNotice(''); setCheckInOpen(true); }}>Mark attendance</Button>} />
    {error && <p role="alert" className="mb-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.05] px-4 py-3 text-xs text-rose-300">{error}</p>}
    {notice && <p role="status" className="mb-3 rounded-xl border border-lime-400/20 bg-lime-400/[0.05] px-4 py-3 text-xs text-lime-200">{notice}</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {statistics.map(({ label, count, hint, icon: Icon, tone }) => <Card key={label} className="flex items-center gap-3 p-4"><span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon size={18} /></span><div><p className="text-[11px] text-zinc-500">{hint}</p><p className="mt-1 text-lg font-semibold text-white">{count} <span className="text-xs font-normal text-zinc-500">{label}</span></p></div></Card>)}
    </div>
    {backendMode && <Card className="mt-5 overflow-hidden">
      <div className="border-b border-white/[0.06] px-5 py-4"><h2 className="text-sm font-semibold text-white">Currently checked in</h2><p className="mt-1 text-xs text-zinc-500">Members currently at your gym.</p></div>
      <Table minWidth="620px">
        <TableHead><tr>{['Member name', 'Member code', 'Membership', 'Check-in time', 'Action'].map((heading) => <th key={heading} className="px-4 py-3.5 font-medium first:pl-5">{heading}</th>)}</tr></TableHead>
        <tbody>
          {current?.records.map((record) => <tr key={record.id} className="border-t border-white/[0.05]">
            <td className="px-4 py-3.5 pl-5 text-xs font-medium text-zinc-200">{record.member_full_name}</td><td className="px-4 py-3.5 text-xs text-zinc-500">{record.member_code}</td><td className="px-4 py-3.5 text-xs text-zinc-400">{record.membership_name}</td><td className="px-4 py-3.5 text-xs text-zinc-300">{localTime(record.check_in_at, record.gym_timezone)}</td><td className="px-4 py-3.5"><button disabled={busy} onClick={() => void checkOut(record)} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[10px] text-zinc-300 hover:bg-white/[0.09] disabled:opacity-50"><LogOut size={12} />Check out</button></td>
          </tr>)}
          {!current?.records.length && <tr><td colSpan={5} className="px-5 py-8 text-center text-sm text-zinc-500">{loading ? 'Loading current attendance…' : 'No members are currently checked in.'}</td></tr>}
        </tbody>
      </Table>
    </Card>}
    <Card className="mt-5 overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div><h2 className="text-sm font-semibold text-white">Attendance history</h2><p className="mt-1 text-xs text-zinc-500">Review check-ins and check-outs by date.</p></div>
        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2"><Search size={14} className="text-zinc-500" /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search member" className="w-32 bg-transparent text-xs text-white outline-none placeholder:text-zinc-600" /></label>
          <input type="date" value={dateFilter} onChange={(event) => { setDateFilter(event.target.value); setPage(1); }} aria-label="Filter attendance date" className="rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-300 outline-none [color-scheme:dark]" />
          {backendMode && <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} aria-label="Filter attendance status" className="rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-300 outline-none"><option value="">All statuses</option><option value="checked_in">Checked in</option><option value="checked_out">Checked out</option></select>}
          {backendMode && <select value={methodFilter} onChange={(event) => { setMethodFilter(event.target.value); setPage(1); }} aria-label="Filter check-in method" className="rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-300 outline-none"><option value="">All methods</option><option value="manual">Manual</option><option value="qr_code">QR code</option><option value="barcode">Barcode</option><option value="other">Other</option></select>}
          {backendMode && <Button onClick={() => void exportHistory()}>Export CSV</Button>}
          <Button icon={<CalendarDays size={14} />} onClick={() => setShowCalendar(!showCalendar)}>{showCalendar ? 'History list' : 'Calendar view'}</Button>
        </div>
      </div>
      {showCalendar && <div className="border-b border-white/[0.06] p-5">
        <div className="mb-4 flex items-center justify-between"><button onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))} className="rounded-lg p-2 text-zinc-400 hover:bg-white/[0.05]" aria-label="Previous month"><ChevronLeft size={17} /></button><div className="text-sm font-medium text-zinc-200">{calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div><button onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))} className="rounded-lg p-2 text-zinc-400 hover:bg-white/[0.05]" aria-label="Next month"><ChevronRight size={17} /></button></div>
        <div className="grid grid-cols-7 gap-1">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div key={day} className="py-2 text-center text-[10px] font-medium text-zinc-600">{day}</div>)}{calendarDays.map((day, index) => {
          if (day === null) return <div key={`empty-${index}`} />;
          const date = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const count = dayCounts[date] ?? 0;
          return <button key={date} onClick={() => setDateFilter(date)} className={`flex min-h-12 flex-col items-center justify-center rounded-lg text-xs transition ${dateFilter === date ? 'bg-lime-400/15 text-lime-300 ring-1 ring-lime-400/30' : 'text-zinc-400 hover:bg-white/[0.05]'}`}><span>{day}</span>{count > 0 && <span className="mt-1 rounded-full bg-lime-400/10 px-1.5 py-0.5 text-[9px] text-lime-300">{count}</span>}</button>;
        })}</div>
      </div>}
      <Table minWidth="760px">
        <TableHead><tr>{['Member name', 'Member ID', 'Date', 'Check-in time', 'Check-out time', 'Duration', 'Action'].map((heading) => <th key={heading} className="px-4 py-3.5 font-medium first:pl-5">{heading}</th>)}</tr></TableHead>
        <tbody>
          {backendMode && history?.records.map((record) => (
            <tr key={record.id} className="border-t border-white/[0.05] hover:bg-white/[0.018]">
              <td className="px-4 py-3.5 pl-5 text-xs font-medium text-zinc-200"><button onClick={() => void showMemberHistory(record)} className="text-left hover:text-lime-300">{record.member_full_name}</button></td>
              <td className="px-4 py-3.5 text-xs text-zinc-500">{record.member_code}</td>
              <td className="px-4 py-3.5 text-xs text-zinc-400">{localDate(record.check_in_at, record.gym_timezone)}</td>
              <td className="px-4 py-3.5 text-xs text-zinc-300">{localTime(record.check_in_at, record.gym_timezone)}</td>
              <td className="px-4 py-3.5 text-xs text-zinc-400">{localTime(record.check_out_at, record.gym_timezone) || '—'}</td>
              <td className="px-4 py-3.5 text-xs text-zinc-500">{record.status === 'checked_in' ? <Badge tone="green">On-site</Badge> : 'Completed'}</td>
              <td className="px-4 py-3.5 pr-5">{record.status === 'checked_in' ? <button disabled={busy} onClick={() => void checkOut(record)} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[10px] text-zinc-300 hover:bg-white/[0.09] disabled:opacity-50"><LogOut size={12} />Check out</button> : <span className="text-[10px] text-zinc-600">Checked out</span>}</td>
            </tr>
          ))}
          {!backendMode && visible.map((record) => {
            const member = data.members.find((item) => item.id === record.memberId);
            return <tr key={record.id} className="border-t border-white/[0.05] hover:bg-white/[0.018]"><td className="px-4 py-3.5 pl-5 text-xs font-medium text-zinc-200">{member?.name ?? 'Former member'}</td><td className="px-4 py-3.5 text-xs text-zinc-500">{record.memberId}</td><td className="px-4 py-3.5 text-xs text-zinc-400">{record.date}</td><td className="px-4 py-3.5 text-xs text-zinc-300">{record.checkIn}</td><td className="px-4 py-3.5 text-xs text-zinc-400">{record.checkOut || '—'}</td><td className="px-4 py-3.5 text-xs text-zinc-500">{record.checkOut ? 'Completed' : <Badge tone="green">On-site</Badge>}</td><td className="px-4 py-3.5 pr-5">{record.checkOut ? <span className="text-[10px] text-zinc-600">Checked out</span> : <button onClick={() => void checkOut(record)} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[10px] text-zinc-300 hover:bg-white/[0.09]"><LogOut size={12} />Check out</button>}</td></tr>;
          })}
          {((backendMode && !history?.records.length) || (!backendMode && !visible.length)) && <tr><td colSpan={7} className="px-5 py-12 text-center text-sm text-zinc-500">{loading ? 'Loading attendance…' : 'No attendance records for this date.'}</td></tr>}
        </tbody>
      </Table>
      {backendMode ? <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-4 text-xs text-zinc-500"><span>{history?.total ?? 0} visits · Page {history?.page ?? page} of {history?.total_pages ?? 1}</span><div className="flex gap-2"><Button disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</Button><Button disabled={page >= (history?.total_pages ?? 1) || loading} onClick={() => setPage((value) => value + 1)}>Next</Button></div></div> : <div className="border-t border-white/[0.06] px-5 py-4 text-xs text-zinc-500">{visible.length} visits on {new Date(`${dateFilter}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>}
    </Card>
    <Modal open={checkInOpen} title="Mark attendance" description="Check an active member into the gym." onClose={() => setCheckInOpen(false)} onSubmit={addCheckIn} submitLabel={busy ? 'Checking in…' : 'Check in member'}>
      <div className="space-y-4">
        {backendMode ? <>
          <label className="block"><span className="mb-1.5 block text-xs font-medium text-zinc-400">Search member by name, phone, or member code</span><div className="flex gap-2"><input value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void searchMembers(); } }} placeholder="Search members" className="w-full rounded-xl border border-white/[0.09] bg-[#0d0f12] px-3.5 py-2.5 text-sm text-white outline-none focus:border-lime-400/60" /><Button type="button" onClick={() => void searchMembers()} icon={<Search size={14} />}>Search</Button></div></label>
          <SelectField label="Matching members" name="memberId" value={selectedMemberId} onChange={(event) => void selectMember(event.target.value)} required><option value="">Select a member</option>{memberMatches.map((member) => <option key={member.id} value={member.id}>{member.full_name} · {member.member_code} · {member.phone}</option>)}</SelectField>
          {eligibility && <div className={`rounded-xl border p-3 text-xs ${eligibility.eligible ? 'border-lime-400/15 bg-lime-400/[0.04] text-lime-200/80' : 'border-rose-400/15 bg-rose-400/[0.04] text-rose-200/80'}`}>
            <p className="font-medium">{eligibility.member_full_name} · {eligibility.member_status}</p><p className="mt-1">{eligibility.membership_name ?? 'No eligible membership'}{eligibility.membership_status ? ` · ${eligibility.membership_status}` : ''}</p>
            {eligibility.membership_end_date && <p className="mt-1">Membership expiry: {eligibility.membership_end_date}</p>}
            <p className="mt-1">{eligibility.eligible ? 'Eligible to check in.' : eligibility.reason}</p>
          </div>}
        </> : <SelectField label="Select member" name="memberId" required defaultValue=""><option value="" disabled>Choose an active member</option>{data.members.filter((member) => member.status === 'Active' && !currentlyChecked.some((record) => record.memberId === member.id)).map((member) => <option key={member.id} value={member.id}>{member.name} · {member.id}</option>)}</SelectField>}
        <div className="flex items-center gap-2 rounded-xl border border-lime-400/15 bg-lime-400/[0.04] p-3 text-xs text-lime-200/80"><Clock3 size={15} />Check-in time will be set to {clockTime()}.</div>
      </div>
    </Modal>
    <Modal open={historyOpen} title={`${memberHistory?.member_full_name ?? 'Member'} attendance history`} description={memberHistory ? `${memberHistory.total} visits · ${memberHistory.attendance_percentage}% attendance across ${memberHistory.eligible_membership_days} eligible membership days` : undefined} onClose={() => setHistoryOpen(false)} onSubmit={(event) => event.preventDefault()} submitLabel="Close">
      <div className="space-y-2">{memberHistory?.records.map((record) => <div key={record.id} className="flex justify-between rounded-lg border border-white/[0.06] px-3 py-2 text-xs"><span className="text-zinc-300">{localDate(record.check_in_at, record.gym_timezone)} · {localTime(record.check_in_at, record.gym_timezone)}</span><span className="text-zinc-500">{record.status.replace('_', ' ')}</span></div>)}</div>
    </Modal>
  </>;
}
