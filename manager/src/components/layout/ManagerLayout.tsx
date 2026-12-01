import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { ManagerHeader } from './ManagerHeader';
import { useCriticalSafetyAlerts } from '../../hooks/useCriticalSafetyAlerts';
import { FloatingWhatsAppContact } from '../contacts/FloatingWhatsAppContact';

interface ManagerLayoutProps {
  children: React.ReactNode;
  wide?: boolean;
  hideChrome?: boolean;
}

export const ManagerLayout: React.FC<ManagerLayoutProps> = ({ children, wide = false, hideChrome = false }) => {
  const { activeEmergency, isAlarmRinging, silenceAlarm, dismissEmergency } = useCriticalSafetyAlerts();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-light enterprise-glass dashboard-shell min-h-[100dvh] text-slate-900 flex flex-col relative overflow-x-hidden">
      {/* Background soft ambient gradient lights */}
      <div className="ambient-orb fixed top-0 left-1/4 w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-[140px] pointer-events-none z-0" />
      <div className="ambient-orb fixed bottom-0 right-10 w-[500px] h-[500px] bg-cyan-600/10 rounded-full blur-[120px] pointer-events-none z-0" />
      <div className="fixed inset-0 bg-grid-pattern opacity-40 pointer-events-none z-0" />

      {/* High-priority Emergency SOS Alert Banner */}
      {activeEmergency && (
        <div className="sticky top-0 z-50 w-full bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white shadow-2xl border-b-2 border-red-300 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-3">
            <span className="p-2 bg-white/20 rounded-xl text-xl animate-bounce shrink-0">🚨</span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-xs tracking-wider uppercase bg-black/40 text-yellow-300 px-2 py-0.5 rounded">
                  EMERGENCY SOS SIGNAL
                </span>
                <span className="text-xs text-rose-100 font-medium">
                  {activeEmergency.timestamp ? new Date(activeEmergency.timestamp).toLocaleTimeString() : 'Just now'}
                </span>
              </div>
              <p className="text-sm font-bold mt-0.5 text-white">
                {activeEmergency.agentName}{activeEmergency.agentPhone ? ` (${activeEmergency.agentPhone})` : ''}:{' '}
                <span className="font-normal text-rose-100">{activeEmergency.description}</span>
              </p>
              {activeEmergency.latitude != null && activeEmergency.longitude != null && (
                <p className="text-xs text-rose-200 mt-0.5">
                  📍 Coordinates: {activeEmergency.latitude.toFixed(5)}, {activeEmergency.longitude.toFixed(5)}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeEmergency.latitude != null && activeEmergency.longitude != null && (
              <a
                href={`https://maps.google.com/?q=${activeEmergency.latitude},${activeEmergency.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-rose-700 hover:bg-rose-50 shadow transition"
              >
                View on Map
              </a>
            )}
            <a
              href="/safety"
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-black/30 hover:bg-black/50 text-white transition"
            >
              Safety Console
            </a>
            {isAlarmRinging && (
              <button
                type="button"
                onClick={silenceAlarm}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-400 text-slate-900 hover:bg-amber-300 shadow transition flex items-center gap-1 cursor-pointer"
              >
                🔊 Silence Alarm
              </button>
            )}
            <button
              type="button"
              onClick={dismissEmergency}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-900/60 hover:bg-rose-900 text-white transition cursor-pointer"
              title="Dismiss"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Sidebar */}
      {!hideChrome && <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />}

      {/* Header */}
      {!hideChrome && <ManagerHeader
        collapsed={collapsed}
        onToggleMobileSidebar={() => setMobileOpen(true)}
      />}

      {/* Main Content Body */}
      <main
        className={`flex-1 p-[var(--tf-space-page)] transition-all duration-300 relative z-10 ${
          hideChrome ? '' : (collapsed ? 'md:ml-20' : 'md:ml-64')
        }`}
      >
        <div className={`${wide ? 'max-w-[1760px]' : 'max-w-[1600px]'} mx-auto min-w-0 space-y-[var(--tf-space-section)]`}>{children}</div>
      </main>
      <FloatingWhatsAppContact />
    </div>
  );
};
