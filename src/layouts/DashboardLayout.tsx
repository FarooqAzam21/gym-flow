import {
  Activity, BarChart3, Bell, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, CreditCard,
  Dumbbell, LayoutDashboard, LogOut, Menu, Settings, ShieldCheck, UserRound, Users, Wallet, X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { GymFlowLogo } from '../components/GymFlowLogo';
import { useGymData } from '../hooks/useGymData';
import { getApiAccessToken } from '../services/api';
import { notificationService } from '../services/operationsService';
import { authService } from '../services/authService';
import type { ApiNotification } from '../types/gym';

const navigation: { label: string; to: string; icon: LucideIcon; group?: string }[] = [
  { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Members', to: '/dashboard/members', icon: Users },
  { label: 'Membership Plans', to: '/dashboard/plans', icon: ClipboardList },
  { label: 'Memberships', to: '/dashboard/memberships', icon: Users },
  { label: 'Payments & Dues', to: '/dashboard/payments', icon: CreditCard },
  { label: 'Attendance', to: '/dashboard/attendance', icon: Activity },
  { label: 'Trainers & Staff', to: '/dashboard/staff', icon: ShieldCheck },
  { label: 'Workout Plans', to: '/dashboard/workouts', icon: Dumbbell },
  { label: 'Expenses', to: '/dashboard/expenses', icon: Wallet },
  { label: 'Reports & Analytics', to: '/dashboard/reports', icon: BarChart3 },
  { label: 'Settings', to: '/dashboard/settings', icon: Settings },
];

const titles: Record<string, string> = {
  '/dashboard': 'Overview',
  '/dashboard/members': 'Members',
  '/dashboard/plans': 'Membership Plans',
  '/dashboard/memberships': 'Memberships',
  '/dashboard/payments': 'Payments & Dues',
  '/dashboard/attendance': 'Attendance',
  '/dashboard/staff': 'Trainers & Staff',
  '/dashboard/workouts': 'Workout Plans',
  '/dashboard/expenses': 'Expenses',
  '/dashboard/reports': 'Reports & Analytics',
  '/dashboard/settings': 'Settings',
};

export function DashboardLayout() {
  const { data } = useGymData();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const backendMode = Boolean(getApiAccessToken());
  const [notifications, setNotifications] = useState<ApiNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    if (!backendMode) return undefined;
    let active = true;
    notificationService.list(1, 20)
      .then((result) => { if (active) { setNotifications(result.notifications); setUnreadCount(result.unread_count); } })
      .catch(() => {});
    return () => { active = false; };
  }, [backendMode, notificationsOpen]);
  const title = titles[location.pathname] ?? 'Overview';
  const ownerName = data.settings.ownerName || 'Gym Owner';
  const ownerInitials = ownerName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} · GymFlow`;
    return () => { document.title = previousTitle; };
  }, [title]);

  return (
    <div className="min-h-screen bg-[#0b0c0f] text-zinc-100">
      {sidebarOpen && <button className="fixed inset-0 z-40 bg-black/60 md:hidden" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-white/[0.07] bg-[#101115] transition-transform duration-200 md:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-[72px] items-center justify-between border-b border-white/[0.07] px-5">
          <GymFlowLogo />
          <button className="rounded-lg p-2 text-zinc-400 hover:bg-white/[0.06] md:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><X size={18} /></button>
        </div>
        <div className="mx-4 mt-4 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-lime-400/10 text-lime-300"><Dumbbell size={17} /></div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-100">{data.settings.gymName}</p>
            <p className="mt-0.5 text-[11px] text-zinc-500">Gym workspace</p>
          </div>
          <ChevronDown size={15} className="ml-auto shrink-0 text-zinc-600" />
        </div>
        <div className="px-5 pb-2 pt-6 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">Workspace</div>
        <nav className="dashboard-scroll flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {navigation.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/dashboard'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition ${isActive ? 'bg-lime-400/10 font-medium text-lime-300' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'}`}
            >
              {({ isActive }) => <><Icon size={17} strokeWidth={isActive ? 2 : 1.8} /><span>{label}</span>{isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-lime-400" />}</>}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/[0.07] p-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lime-300 to-lime-600 text-xs font-bold text-zinc-950">{ownerInitials}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-zinc-200">{ownerName}</p>
              <p className="text-[11px] text-zinc-500">Gym Owner</p>
            </div>
            <button onClick={() => { void authService.logout().catch(() => {}).finally(() => navigate('/', { replace: true })); }} title="Log out" className="rounded-lg p-2 text-zinc-500 transition hover:bg-rose-400/10 hover:text-rose-300"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <div className="min-h-screen md:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-white/[0.07] bg-[#0b0c0f]/90 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 text-zinc-400 hover:bg-white/[0.06] md:hidden" aria-label="Open navigation"><Menu size={19} /></button>
            <div>
              <p className="text-[11px] text-zinc-500">GymFlow <span className="px-1 text-zinc-700">/</span> {title}</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-zinc-200">{data.settings.gymName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative">
              <button onClick={() => { setNotificationsOpen(!notificationsOpen); setProfileOpen(false); }} aria-label="Notifications" className="relative rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5 text-zinc-400 transition hover:text-white">
                <Bell size={17} />
                {(unreadCount > 0 || !backendMode) && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-lime-400 ring-2 ring-[#0b0c0f]" />}
              </button>
              {notificationsOpen && <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-white/10 bg-[#17191e] p-4 shadow-xl">
                <div className="flex items-center justify-between"><p className="text-sm font-semibold text-white">Notifications</p>{backendMode && <button onClick={() => { void notificationService.markAllRead().then(() => { setUnreadCount(0); setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? new Date().toISOString() }))); }); }} className="text-[10px] text-lime-300">Mark all read</button>}</div>
                {backendMode ? <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">{notifications.map((notification) => <button key={notification.id} onClick={() => void notificationService.markRead(notification.id).then(() => setUnreadCount((count) => Math.max(0, count - (notification.read_at ? 0 : 1))))} className={`block w-full rounded-xl p-3 text-left text-xs leading-relaxed ${notification.read_at ? 'bg-white/[0.02] text-zinc-500' : 'bg-lime-400/[0.05] text-zinc-300'}`}><span className="font-medium text-zinc-200">{notification.title}</span><br />{notification.message}</button>)}{!notifications.length && <p className="py-6 text-center text-xs text-zinc-500">No notifications.</p>}</div> : <><p className="mt-3 rounded-xl bg-white/[0.03] p-3 text-xs leading-relaxed text-zinc-400"><span className="font-medium text-amber-300">5 renewals coming up</span><br />Reach out to members expiring this week.</p><p className="mt-2 rounded-xl bg-white/[0.03] p-3 text-xs leading-relaxed text-zinc-400"><span className="font-medium text-rose-300">Rs. 85,000 in dues</span><br />Follow up on outstanding member balances.</p></>}
              </div>}
            </div>
            <div className="relative">
              <button onClick={() => { setProfileOpen(!profileOpen); setNotificationsOpen(false); }} className="flex items-center gap-2 rounded-xl py-1.5 pl-1.5 pr-2 transition hover:bg-white/[0.04]">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-lime-300 to-lime-600 text-[10px] font-bold text-zinc-950">{ownerInitials}</span>
                <span className="hidden text-left sm:block"><span className="block text-xs font-medium text-zinc-200">{ownerName}</span><span className="block text-[10px] text-zinc-500">Owner</span></span>
                <ChevronDown size={14} className="hidden text-zinc-500 sm:block" />
              </button>
              {profileOpen && <div className="absolute right-0 top-12 z-50 w-48 rounded-xl border border-white/10 bg-[#17191e] p-1.5 shadow-xl">
                <button onClick={() => { setProfileOpen(false); navigate('/dashboard/settings'); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs text-zinc-300 hover:bg-white/[0.05]"><UserRound size={15} /> Profile settings</button>
                <button onClick={() => navigate('/')} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs text-rose-300 hover:bg-rose-400/[0.07]"><LogOut size={15} /> Log out</button>
              </div>}
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-7 sm:py-8 lg:px-9">
          <Outlet />
          <footer className="mt-10 border-t border-white/[0.06] py-5 text-center text-[11px] text-zinc-600">GymFlow <span className="px-1.5">·</span> Built for stronger communities</footer>
        </main>
      </div>
    </div>
  );
}
