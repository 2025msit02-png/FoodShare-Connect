import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckCheck,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PackagePlus,
  Search,
  X,
} from 'lucide-react';
import { getDashboardRouteForRole, useAuth } from '../context/AuthContext';
import { apiRequest, formatShortDate } from '../lib/api';
import { AppNotification, PageRoute } from '../types';

interface DashboardShellProps {
  currentPage: PageRoute;
  title: string;
  onNavigate: (page: PageRoute) => void;
  children: React.ReactNode;
}

export function DashboardShell({
  currentPage,
  title,
  onNavigate,
  children,
}: DashboardShellProps) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<{ notifications: AppNotification[] }>('/notifications');
      setNotifications(res.notifications);
    } catch {
      // Ignore silent background notification poll failures
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 20_000);
    return () => clearInterval(timer);
  }, [loadNotifications]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  if (!user) return null;

  const roleDashboard = getDashboardRouteForRole(user.role);

  const navLinks: { label: string; page: PageRoute; icon: React.ReactNode; show: boolean }[] = [
    {
      label: 'Role Dashboard',
      page: roleDashboard,
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
      show: true,
    },
    {
      label: 'Add Food Donation',
      page: 'add-donation',
      icon: <PackagePlus className="w-4 h-4 shrink-0" />,
      show: user.role === 'donor' || user.role === 'admin',
    },
    {
      label: 'Available Food',
      page: 'available-food',
      icon: <Search className="w-4 h-4 shrink-0" />,
      show: true,
    },
    {
      label: 'Collection Tracking',
      page: 'tracking',
      icon: <MapPin className="w-4 h-4 shrink-0" />,
      show: true,
    },
    {
      label: 'Reports & Analytics',
      page: 'reports',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
      show: true,
    },
    {
      label: 'Public Home',
      page: 'home',
      icon: <Home className="w-4 h-4 shrink-0" />,
      show: true,
    },
  ];

  const roleLabel: Record<string, string> = {
    admin: 'Administrator',
    donor: 'Food Donor',
    volunteer: 'Volunteer Courier',
    ngo: 'NGO Receiver',
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-xl font-bold tracking-tight text-[#111C16] whitespace-nowrap cursor-pointer"
          >
            Food<span className="text-emerald-700">Bridge</span>
          </button>
        </div>

        <div className="px-4 py-5 border-b border-slate-100">
          <p className="text-xs font-medium text-slate-500">{roleLabel[user.role]}</p>
          <p className="text-sm font-semibold text-[#111C16] truncate mt-0.5">{user.name}</p>
          {user.organizationName && (
            <p className="text-xs text-slate-500 truncate mt-0.5">{user.organizationName}</p>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Dashboard navigation">
          {navLinks
            .filter((l) => l.show)
            .map((link) => {
              const active = currentPage === link.page;
              return (
                <button
                  key={link.page}
                  type="button"
                  onClick={() => onNavigate(link.page)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
                  }`}
                >
                  {link.icon}
                  <span className="truncate">{link.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => {
              logout();
              onNavigate('home');
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-orange-50 hover:text-orange-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-xs bg-white h-full flex flex-col z-10 border-r border-slate-200">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-lg font-bold text-[#111C16]">
                Food<span className="text-emerald-700">Bridge</span>
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                aria-label="Close sidebar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navLinks
                .filter((l) => l.show)
                .map((link) => (
                  <button
                    key={link.page}
                    type="button"
                    onClick={() => {
                      onNavigate(link.page);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      currentPage === link.page
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-700 hover:bg-emerald-50'
                    }`}
                  >
                    {link.icon}
                    <span>{link.label}</span>
                  </button>
                ))}
            </nav>
            <div className="p-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  logout();
                  onNavigate('home');
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-orange-700 hover:bg-orange-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline">Workspace</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-[#111C16] truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 relative shrink-0">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-orange-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {(user.role === 'donor' || user.role === 'admin') && (
              <button
                type="button"
                onClick={() => onNavigate('add-donation')}
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                Donate Food
              </button>
            )}

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white rounded-xl border border-slate-200 shadow-lg z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#111C16]">
                    Alerts & Notifications
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-500">
                      No alerts right now.
                    </p>
                  ) : (
                    notifications.slice(0, 10).map((n) => (
                      <div
                        key={n._id}
                        className={`px-4 py-3 text-xs ${
                          n.isRead ? 'bg-white' : 'bg-orange-50/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#111C16]">{n.title}</span>
                          <span className="text-slate-400 whitespace-nowrap">
                            {formatShortDate(n.createdAt)}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
