import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Factory,
  LayoutDashboard,
  LogOut,
  Menu,
  Navigation,
  Package,
  ReceiptText,
  Settings,
  Store,
  Truck,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { AppVersion } from '../common/AppVersion';
import { ProfileAvatar } from '../common/ProfileAvatar';
import { useAuth } from '../../context/AuthContext';
import { factoryApi } from '../../services/factoryApi';
import { ensureAccessToken, getAccessToken } from '../../services/apiClient';
import { useCriticalSafetyAlerts } from '../../hooks/useCriticalSafetyAlerts';
import { FloatingWhatsAppContact } from '../contacts/FloatingWhatsAppContact';

type NavItem = {
  label: string;
  icon: React.ElementType;
  path: string;
};

type NavSection = {
  title?: string;
  items: NavItem[];
};

const navSections: NavSection[] = [
  {
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Orders', icon: ClipboardList, path: '/orders' },
      { label: 'Production', icon: Factory, path: '/production' },
      { label: 'Products', icon: Package, path: '/products' },
      { label: 'Inventory', icon: Warehouse, path: '/inventory' },
      { label: 'Dispatch', icon: Truck, path: '/dispatch' },
    ],
  },
  {
    title: 'Sales & Invoices',
    items: [
      { label: 'Retailers', icon: Store, path: '/retailers' },
      { label: 'Sales Persons', icon: Users, path: '/sales-persons' },
      { label: 'Sales Tracking', icon: Navigation, path: '/sales-tracking' },
      { label: 'Invoices', icon: ReceiptText, path: '/invoices' },
    ],
  },
  {
    title: 'Management',
    items: [
      { label: 'Factory Members', icon: Users, path: '/members' },
      { label: 'Reports', icon: BarChart3, path: '/reports' },
      { label: 'Notifications', icon: Bell, path: '/notifications' },
      { label: 'Settings', icon: Settings, path: '/settings' },
    ],
  },
];

export const FactoryLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const unread = useMemo(() => notifications.filter((item) => !item.readAt).length, [notifications]);
  const refreshNotifications = React.useCallback(() => {
    void factoryApi.notifications().then(setNotifications).catch(() => undefined);
  }, []);
  useCriticalSafetyAlerts(refreshNotifications);

  useEffect(() => {
    const load = refreshNotifications;
    load();
    let socket: ReturnType<typeof io> | undefined;
    void ensureAccessToken().then(() => {
      socket = io(undefined, { transports: ['websocket'], withCredentials: true, auth: (callback) => callback({ token: getAccessToken() ?? undefined }) });
      ['factory:new-order', 'sales:new-retailer', 'shop:visited', 'factory:order-approved', 'factory:order-updated', 'factory:production-updated', 'factory:inventory-updated', 'factory:dispatch-updated'].forEach((event) => socket?.on(event, () => {
        load();
        window.dispatchEvent(new CustomEvent('reproutes:sales-data-updated', { detail: { event } }));
      }));
    });
    return () => socket?.disconnect();
  }, [refreshNotifications]);

  const sidebar = (
    <div className="flex h-full flex-col border-r border-slate-200/80 bg-white/80 text-slate-700 backdrop-blur-2xl">
      {/* Top Header: reduced height from h-20 (80px) down to h-14 (56px) */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/70 px-3.5">
        <BrandLogo compact={collapsed} className="[&>span]:!text-slate-900 max-h-9" />
        <button
          className="hidden rounded-lg border border-slate-200 bg-white p-1 text-slate-500 shadow-2xs hover:text-indigo-600 md:block"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button className="md:hidden p-1 text-slate-500" onClick={() => setMobile(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Subheader: compact role badge with reduced vertical padding */}
      <div className="border-b border-slate-200/60 px-3 py-1.5 shrink-0">
        {!collapsed ? (
          <div className="flex items-center gap-1.5 rounded-lg bg-indigo-50/80 px-2.5 py-1 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-100/80">
            <Factory className="h-3.5 w-3.5 shrink-0" />
            <span>Factory Manager Portal</span>
          </div>
        ) : (
          <div className="flex justify-center py-0.5">
            <Factory className="h-4 w-4 text-indigo-600" />
          </div>
        )}
      </div>

      {/* Nav: Organized Section-based with compact vertical padding */}
      <nav className="flex-1 overflow-y-auto overscroll-contain px-2.5 py-2 space-y-2">
        {navSections.map((section, sIdx) => (
          <div key={section.title || `section-${sIdx}`} className="space-y-0.5">
            {section.title && !collapsed && (
              <p className="px-2 pt-1 pb-0.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                {section.title}
              </p>
            )}
            {section.title && collapsed && sIdx > 0 && (
              <div className="my-1 border-t border-slate-200/50" />
            )}
            {section.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobile(false)}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs sm:text-[13px] font-semibold transition ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-200'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-indigo-700'
                  } ${collapsed ? 'justify-center px-1.5' : ''}`
                }
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Bottom Footer: reduced vertical padding and compact profile/logout card */}
      <div className="shrink-0 border-t border-slate-200/70 px-3 py-2 bg-slate-50/50">
        {!collapsed && (
          <div className="mb-1.5 flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white p-2 shadow-2xs">
            <ProfileAvatar src={user?.avatar} name={user?.name} className="h-7 w-7 rounded-full shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-800 leading-tight">
                {user?.name}
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600 leading-tight">
                Factory Manager
              </p>
            </div>
          </div>
        )}
        <button
          onClick={() => {
            logout();
            navigate('/login');
          }}
          title={collapsed ? "Logout" : undefined}
          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
        {!collapsed && (
          <div className="mt-1 pt-1 border-t border-slate-200/50 flex items-center justify-center text-center">
            <AppVersion portal="factory" className="text-[10px] font-semibold text-slate-400" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="app-light enterprise-glass factory-glass dashboard-shell min-h-[100dvh] text-slate-900">
      <aside className={`fixed inset-y-0 left-0 z-40 hidden transition-all md:block ${collapsed ? 'w-16' : 'w-60'}`}>
        {sidebar}
      </aside>
      {mobile && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-slate-950/70" onClick={() => setMobile(false)} />
          <aside className="relative h-full w-64">{sidebar}</aside>
        </div>
      )}
      <header
        className={`dashboard-toolbar sticky top-0 z-30 flex h-[60px] items-center justify-between border-b border-slate-200 px-4 transition-all sm:px-6 ${
          collapsed ? 'md:ml-16' : 'md:ml-60'
        }`}
      >
        <div className="flex items-center gap-3">
          <button className="rounded-xl border border-slate-200 bg-white p-2 md:hidden" onClick={() => setMobile(true)}>
            <Menu className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-base font-extrabold text-slate-950 leading-tight">Factory Operations</h1>
            <p className="hidden text-[11px] text-slate-500 sm:block leading-tight">Production, inventory and dispatch control centre</p>
          </div>
        </div>
        <button
          onClick={() => navigate('/notifications')}
          className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 shadow-xs hover:bg-slate-50"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
              {unread}
            </span>
          )}
        </button>
      </header>
      <main className={`min-w-0 p-4 sm:p-6 transition-all ${collapsed ? 'md:ml-16' : 'md:ml-60'}`}>
        <div className="mx-auto min-w-0 max-w-[1600px] space-y-6">{children}</div>
      </main>
      <FloatingWhatsAppContact />
    </div>
  );
};

export default FactoryLayout;
