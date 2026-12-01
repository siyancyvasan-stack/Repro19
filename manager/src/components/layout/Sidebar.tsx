import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ProfileAvatar } from '../common/ProfileAvatar';
import {
  LayoutDashboard,
  Navigation,
  Users,
  ShoppingBag,
  Package,
  Clock,
  BarChart3,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  ShieldAlert,
  Fuel,
  ReceiptText,
  MapPin,
  Store,
  User,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { AppVersion } from '../common/AppVersion';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const sections = [
    {
      title: 'Fleet & Operations',
      items: [
        {
          label: 'Dashboard',
          icon: LayoutDashboard,
          path: user?.role === 'admin' ? '/admin/dashboard' : '/dashboard',
        },
        { label: 'Live Tracking', icon: Navigation, path: '/live-tracking' },
        { label: 'Agents', icon: Users, path: '/agents' },
        { label: 'Attendance', icon: Clock, path: '/attendance' },
        { label: 'Fuel Management', icon: Fuel, path: '/fuel' },
        { label: 'Safety', icon: ShieldAlert, path: '/safety' },
      ],
    },
    {
      title: 'Sales & Commerce',
      items: [
        { label: 'Orders', icon: ShoppingBag, path: '/orders' },
        { label: 'Products', icon: Package, path: '/products' },
        { label: 'Retailers', icon: Store, path: '/retailers' },
        { label: 'Shop Intelligence', icon: MapPin, path: '/shop-intelligence' },
      ],
    },
    {
      title: 'Finance & Analytics',
      items: [
        { label: 'Invoices', icon: ReceiptText, path: '/invoices' },
        { label: 'Reports', icon: BarChart3, path: '/reports' },
      ],
    },
    {
      title: 'System & Admin',
      items: [
        { label: 'Chat & AI', icon: MessageCircle, path: '/chat' },
        ...(user?.role === 'admin'
          ? [
              { label: 'Contact Administration', icon: MessageCircle, path: '/admin/contacts' },
            ]
          : [
              { label: 'Factory Managers', icon: Users, path: '/admin/factory-users' },
            ]),
        { label: 'Settings', icon: Settings, path: '/settings' },
        { label: 'Profile', icon: User, path: '/profile' },
      ],
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-white/80 bg-white/72 text-slate-700 backdrop-blur-2xl select-none">
      {/* Brand Header */}
      <div className="border-b border-slate-200/70 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 overflow-hidden">
            <BrandLogo compact={collapsed} className="[&>span]:!text-slate-900" />
          </div>

          {/* Desktop Collapse Toggle */}
          <button
            onClick={onToggleCollapse}
            className="hidden rounded-lg border border-slate-200 bg-white/80 p-1.5 text-slate-500 shadow-xs hover:border-indigo-200 hover:text-indigo-600 md:flex transition-colors cursor-pointer"
            title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
        {sections.map((sec, secIdx) => (
          <div key={sec.title} className="space-y-1">
            {!collapsed ? (
              <div className="px-3 pt-1 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                {sec.title}
              </div>
            ) : secIdx > 0 ? (
              <div className="my-2 border-t border-slate-200/60" />
            ) : null}

            {sec.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all relative group ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-200 font-semibold'
                      : 'text-slate-600 hover:bg-white/80 hover:text-indigo-700'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon
                      className={`w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0 transition-transform ${
                        isActive ? 'text-white scale-105' : 'text-slate-400 group-hover:text-indigo-600'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}

                    {/* Collapsed Tooltip */}
                    {collapsed && (
                      <div className="absolute left-full z-50 ml-3 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 opacity-0 shadow-xl transition-all pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100">
                        {item.label}
                      </div>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </div>

      {/* User Info & Logout */}
      <div className="border-t border-slate-200/70 bg-white/35 p-3">
        {!collapsed && user && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              navigate('/profile');
            }}
            className="w-full mb-2 flex items-center gap-3 rounded-xl border border-white/80 bg-white/70 px-3 py-2 shadow-sm hover:border-indigo-200 hover:bg-indigo-50/50 transition-all text-left cursor-pointer group"
            title="View Manager Profile"
          >
            <ProfileAvatar
              src={user.avatar}
              name={user.name}
              className="h-9 w-9 shrink-0 rounded-full border border-indigo-200 object-cover text-[10px]"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-800 group-hover:text-indigo-600 transition-colors">
                {user.name}
              </p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                {user.role === 'admin' ? 'Administrator Portal' : 'Manager Portal'}
              </p>
            </div>
          </button>
        )}

        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-sm text-rose-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-5 h-5 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>

        {!collapsed && (
          <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-center px-1 text-center">
            <AppVersion portal="manager" className="text-xs font-semibold text-slate-500" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block fixed top-0 left-0 bottom-0 z-40 transition-all duration-300 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop & Sidebar */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative w-72 max-w-[80vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
