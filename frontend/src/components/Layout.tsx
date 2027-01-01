import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  History,
  Home,
  LogOut,
  MessageSquareHeart,
  Moon,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSafety } from '../context/SafetyContext';
import { FloatingSOSButton } from './FloatingSOSButton';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { demoMode, darkMode, toggleDarkMode, online, queuedCount } = useSafety();
  const location = useLocation();

  const navItems = [
    { to: '/', label: 'SOS', icon: Home },
    { to: '/contacts', label: 'Contacts', icon: Users },
    { to: '/chat', label: 'Crisis AI', icon: MessageSquareHeart },
    { to: '/history', label: 'History', icon: History },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];
  if (user?.role === 'admin') {
    navItems.push({ to: '/admin', label: 'Admin', icon: Activity });
  }

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-clip bg-slate-50 text-slate-900 dark:bg-[#050814] dark:text-slate-100">
      {/* Subtle Ambient Background Polish */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full bg-gradient-to-r from-rose-500/10 via-amber-400/10 to-sky-500/10 dark:from-rose-600/15 dark:via-red-600/10 dark:to-sky-600/15 blur-3xl" />
        <div className="absolute inset-0 bg-grid-subtle opacity-60 dark:opacity-35" />
      </div>

      {/* Top Safety Banner */}
      <div
        className={`px-4 py-1.5 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 border-b ${
          demoMode
            ? 'bg-amber-400/95 text-slate-950 border-amber-500/40'
            : 'bg-rose-700 text-white border-rose-800'
        }`}
      >
        <span className="flex items-center gap-1.5">
          {demoMode ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
          {demoMode
            ? 'SANDBOX / DEMO MODE — 112 calls are safely redirected & logged'
            : 'PRODUCTION MODE — Real emergency dialing enabled'}
        </span>
        {!online && (
          <span className="bg-slate-950 text-amber-300 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
            OFFLINE BACKUP ACTIVE ({queuedCount} queued)
          </span>
        )}
      </div>

      {/* Blacklist Warning */}
      {user?.is_blacklisted && (
        <div className="bg-rose-950 text-rose-100 px-4 py-2.5 text-xs sm:text-sm flex items-center gap-2 border-b border-rose-800">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>
            <strong>3-Strike Prank Restriction:</strong> Authority (112) escalation is disabled. Family contact alerts remain active. Contact Admin to review.
          </span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-[#080D1C]/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link to={user ? '/' : '/auth'} className="flex items-center gap-2.5 font-extrabold tracking-tight text-lg">
            <img
              src="/logo.png"
              alt="SurakshaSathi Logo"
              className="w-10 h-10 rounded-xl object-cover shadow-md ring-1 ring-sky-400/30"
            />
            <span className="tracking-tight">
              Suraksha<span className="text-sky-600 dark:text-sky-400">Sathi</span>
            </span>
          </Link>

          {user && (
            <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 dark:bg-slate-900/90 p-1 rounded-xl border border-slate-200/60 dark:border-slate-800">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-all ${
                      active
                        ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/auth"
                  className="text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:border-rose-500/40 transition truncate max-w-[130px]"
                >
                  {user.name.split(' ')[0]}
                </Link>
                <button
                  onClick={logout}
                  className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl btn-primary"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 ${
          user ? 'py-5 sm:py-7 pb-32 md:pb-12' : 'py-3 sm:py-4'
        }`}
      >
        {children}
      </main>

      {/* Always-Visible Big Attractive Floating SOS Button */}
      <FloatingSOSButton />

      {/* Mobile Bottom Navigation (logged-in users) */}
      {user && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#080D1C]/95 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 flex justify-around py-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-col items-center justify-center px-2 py-1 rounded-xl text-[11px] font-semibold min-w-[54px] transition ${
                  active ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}

      {/* College Footer */}
      <footer
        className={`border-t border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-[#080D1C]/70 py-5 px-4 text-center text-xs text-slate-600 dark:text-slate-400 ${
          user ? 'mb-14 md:mb-0' : ''
        }`}
      >
        <p className="font-bold text-slate-800 dark:text-slate-200">
          SurakshaSathi – A Smart Emergency Response and Personal Safety Assistance System
        </p>
        <p className="mt-1">Guru Nanak Dev Engineering College, Bidar – Dept. of CSE</p>
      </footer>
    </div>
  );
};
