import {
  Bell,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  PackagePlus,
  Search,
  SearchCheck,
  ShieldAlert,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { NotificationRecord } from '../types';
import { Logo } from './Logo';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/report/lost', label: 'Report Lost', icon: SearchCheck },
  { to: '/report/found', label: 'Report Found', icon: PackagePlus },
  { to: '/browse', label: 'Browse Items', icon: Search },
  { to: '/matches', label: 'AI Matches', icon: Sparkles },
  { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
  { to: '/my-reports', label: 'My Reports', icon: FileText },
  { to: '/profile', label: 'Profile', icon: User },
];

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const { profile, user, signOut } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ notifications: NotificationRecord[] }>('/api/notifications')
      .then((res) => {
        setUnreadCount(res.notifications.filter((n) => !n.is_read).length);
      })
      .catch(() => {});
  }, [user, title]);

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const navItems = profile?.is_admin
    ? [...NAV_ITEMS, { to: '/admin', label: 'Admin Moderation', icon: ShieldAlert }]
    : NAV_ITEMS;

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 px-2 pt-1">
          <Logo to="/dashboard" size="md" />
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-gradient-to-r from-violet-600/25 via-blue-600/20 to-cyan-500/15 text-white border border-violet-500/30 shadow-glow'
                      : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 text-violet-400" />
                  {item.label}
                </span>
                {item.showBadge && unreadCount > 0 && (
                  <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-[11px] font-bold text-cyan-300">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 pt-4">
        <div className="mb-3 rounded-xl bg-white/[0.03] p-3">
          <p className="truncate text-sm font-semibold text-white">
            {profile?.full_name || 'FindIt Member'}
          </p>
          <p className="truncate text-xs text-slate-400">{profile?.email || user?.email}</p>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#050816] text-slate-100 lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-[#0B1023]/95 lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-72 border-r border-white/10 bg-[#0B1023]">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/5"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050816]/85 backdrop-blur-xl">
          <div className="flex items-center justify-between px-4 py-4 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/5 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg font-bold text-white sm:text-xl">{title}</h1>
                {subtitle && <p className="text-xs text-slate-400 sm:text-sm">{subtitle}</p>}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                to="/report/lost"
                className="hidden rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 sm:inline-flex"
              >
                + Report Lost
              </Link>
              <Link
                to="/report/found"
                className="rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-glow transition hover:opacity-95"
              >
                + Report Found
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
