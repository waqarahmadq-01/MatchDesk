import React from 'react';
import { Lock, ShieldCheck, Sun, Moon } from 'lucide-react';
import { AccessRole } from '../types';

export type NavTab = 'schedule' | 'teams' | 'live' | 'standings' | 'admin';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  accessRole: AccessRole;
  isSafetyUnlocked: boolean;
  onOpenLogin: () => void;
  onLockPanel: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  accessRole,
  isSafetyUnlocked,
  onOpenLogin,
  onLockPanel,
  darkMode,
  onToggleDark,
}) => {
  const navItems: { id: NavTab; label: string }[] = [
    { id: 'schedule', label: 'Schedule' },
    { id: 'teams', label: 'Teams' },
    { id: 'live', label: 'Live Cricket' },
    { id: 'standings', label: 'Standings' },
    { id: 'admin', label: 'Admin' },
  ];

  const isUnlocked = isSafetyUnlocked && accessRole !== 'viewer';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-900/10 dark:border-white/10 bg-white/60 dark:bg-[#070614]/50 backdrop-blur-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('schedule')}
            className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#5B3DF5] rounded-lg"
          >
            MatchDesk
          </button>

          {/* Zone 2: Floating translucent glass navigation pill */}
          <nav
            className="hidden md:flex items-center gap-6 px-6 py-2 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.08] border border-slate-900/10 dark:border-white/15 backdrop-blur-xl text-sm font-medium"
            aria-label="Main navigation"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`py-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#5B3DF5] dark:text-white font-semibold underline underline-offset-8 decoration-[#5B3DF5] dark:decoration-white decoration-2'
                      : 'text-slate-600 dark:text-slate-300/80 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action + appearance switch */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="ios-bubble-btn w-10 h-10 rounded-full flex items-center justify-center bg-white/60 dark:bg-white/[0.08] border border-slate-900/10 dark:border-white/15 backdrop-blur-xl text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/[0.15] cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isUnlocked ? (
              <button
                type="button"
                onClick={onLockPanel}
                className="ios-bubble-btn px-5 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-[#5B3DF5]/30 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{accessRole === 'scorer' ? 'Scorer Active' : 'Admin Active'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="ios-bubble-btn px-5 py-2.5 rounded-full bg-white/50 dark:bg-white/[0.06] border border-slate-900/20 dark:border-white/30 backdrop-blur-xl text-slate-900 dark:text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-white/80 dark:hover:bg-white/[0.14] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Admin Login</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Frosted Glass Dock */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/75 dark:bg-[#0A081C]/75 backdrop-blur-2xl border-t border-slate-900/10 dark:border-white/10"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] rounded-xl text-[11px] font-semibold transition-colors ${
                  active
                    ? 'text-[#5B3DF5] dark:text-[#A594FF]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span className="whitespace-nowrap truncate max-w-full px-1">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
