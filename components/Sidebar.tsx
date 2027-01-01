import React, { useState } from 'react';
import Sheet from './Sheet';
import {
  LayoutGrid,
  MessageSquare,
  Search,
  FileText,
  FolderOpen,
  UserCheck,
  ShieldAlert,
  ArrowUpRight,
  Menu,
  X,
  Cloud,
} from 'lucide-react';
import type { AccountUser, ViewMode } from '../types';

interface SidebarProps {
  currentView: ViewMode;
  onViewChange: (view: ViewMode) => void;
  filesCount: number;
  profileComplete: boolean;
  accountUser: AccountUser | null;
  onOpenDisclaimer: () => void;
  onReturnHome: () => void;
}

const NAV_ITEMS: {
  id: ViewMode;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'dashboard', label: 'Overview', shortLabel: 'Home', icon: LayoutGrid },
  { id: 'assistant', label: 'Resolution', shortLabel: 'Resolve', icon: MessageSquare },
  { id: 'research', label: 'Research', shortLabel: 'Research', icon: Search },
  { id: 'drafting', label: 'Draft Motion', shortLabel: 'Draft', icon: FileText },
  { id: 'files', label: 'Case Files', shortLabel: 'Files', icon: FolderOpen },
  { id: 'profile', label: 'Case Profile', shortLabel: 'Profile', icon: UserCheck },
  { id: 'account', label: 'Account & Drive', shortLabel: 'Account', icon: Cloud },
];

const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onViewChange,
  filesCount,
  profileComplete,
  accountUser,
  onOpenDisclaimer,
  onReturnHome,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const tabs = NAV_ITEMS.filter((item) => ['dashboard', 'assistant', 'files'].includes(item.id));
  const elsewhere = !tabs.some((item) => item.id === currentView);
  return (
    <>
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex md:w-20 lg:w-64 overflow-y-auto legal-scroll bg-legal-900 text-white flex-col justify-between h-full shrink-0 border-r border-legal-800 no-print">
        <div>
          <div className="h-16 px-4 lg:px-4 flex items-center justify-center lg:justify-between border-b border-legal-800">
            <button
              type="button"
              onClick={onReturnHome}
              title="Return to landing overview"
              className="flex gap-2.5 items-center text-left leading-none font-serif text-xl font-semibold tracking-tight text-white hover:text-brass-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              <img src="/grown-ups.svg" alt="" width="32" className="bg-white rounded-xl p-0.5" />
              <span className="sr-only lg:not-sr-only">Grown Ups <span className="block text-legal-200">Divorce</span></span>
            </button>
            <button
              type="button"
              onClick={onReturnHome}
              aria-label="Return to landing page"
              title="Landing page"
              className="hidden lg:inline-flex p-1.5 text-legal-400 hover:text-white rounded-md transition-colors cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Workspace navigation" className="mt-6 px-2 lg:px-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onViewChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={item.label}
                  className={`w-full flex items-center justify-center lg:justify-start gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-legal-800 text-white'
                      : 'text-legal-300 hover:bg-legal-800/60 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive ? 'text-brass-300' : 'text-legal-400'
                    }`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="hidden lg:inline truncate">{item.label}</span>
                  {item.id === 'files' && filesCount > 0 && (
                    <span className="hidden lg:inline ml-auto font-mono text-xs text-legal-300 tabular-nums">
                      {filesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account & Case Readiness Footer */}
        <div className="p-3 lg:p-4 border-t border-legal-800 space-y-2.5">
          <button
            type="button"
            onClick={() => onViewChange('account')}
            className="hidden lg:block w-full text-left px-3 py-2.5 rounded-md bg-legal-800/70 hover:bg-legal-800 border border-legal-700/80 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs mb-1 gap-2">
              <span className="text-legal-300 truncate">
                {accountUser ? `@${accountUser.username}` : 'Google Drive Sync'}
              </span>
              <span
                className={`font-mono text-[11px] shrink-0 ${
                  accountUser ? 'text-emerald-300' : 'text-brass-300'
                }`}
              >
                {accountUser ? 'Linked' : 'Sign in'}
              </span>
            </div>
            <p className="text-xs text-legal-400 truncate">
              {accountUser ? accountUser.email : 'Link account via Google Sheets'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('profile')}
            className="hidden lg:block w-full text-left px-3 py-2 rounded-md hover:bg-legal-800/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-legal-300">Court Caption</span>
              <span
                className={`font-mono text-[11px] ${
                  profileComplete ? 'text-emerald-300' : 'text-brass-300'
                }`}
              >
                {profileComplete ? 'Ready' : 'Incomplete'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenDisclaimer}
            className="w-full flex items-center justify-center lg:justify-start gap-2.5 px-3 py-2 rounded-md text-xs text-legal-300 hover:text-white hover:bg-legal-800/60 transition-colors cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4 text-legal-400 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span className="hidden lg:inline">Legal Disclaimer</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar (height 60px <= 15% viewport cap) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 h-[calc(60px+env(safe-area-inset-bottom))] bg-legal-900 text-legal-300 flex items-center justify-around px-1 z-40 border-t border-legal-800 pb-[env(safe-area-inset-bottom)] no-print"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onViewChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center flex-1 min-h-[52px] px-1.5 rounded-md transition-colors cursor-pointer ${
                isActive ? 'text-brass-300' : 'text-legal-300 hover:text-white'
              }`}
            >
              <Icon className="w-[18px] h-[18px] mb-1" strokeWidth={isActive ? 2 : 1.5} aria-hidden="true" />
              <span className="text-xs font-medium leading-none whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
          className={`flex flex-col items-center justify-center flex-1 min-h-[52px] px-1.5 rounded-md transition-colors cursor-pointer ${
            elsewhere ? 'text-brass-300' : 'text-legal-300 hover:text-white'
          }`}
        >
          <Menu className="w-[18px] h-[18px] mb-1" strokeWidth={elsewhere ? 2 : 1.5} aria-hidden="true" />
          <span className="text-xs font-medium leading-none">Menu</span>
        </button>
      </nav>

      {menuOpen && (
        <Sheet side="right" label="Menu" onClose={() => setMenuOpen(false)}>
          {(close) => (
            <div className="min-h-full flex flex-col bg-legal-900 text-white p-4">
              <div className="flex items-center justify-between pl-3 mb-4">
                <span className="flex items-center gap-2 font-serif text-lg font-semibold"><img src="/grown-ups.svg" alt="" width="32" className="bg-white rounded-xl p-0.5" />Grown Ups Divorce</span>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={close}
                  className="size-11 inline-flex items-center justify-center rounded-full text-legal-200 hover:bg-legal-800 cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <nav aria-label="All workspace pages" className="space-y-1">
                {NAV_ITEMS.map((item, i) => {
                  const Icon = item.icon;
                  const isActive = currentView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      style={{ '--i': i + 2 } as React.CSSProperties}
                      onClick={() => {
                        onViewChange(item.id);
                        close();
                      }}
                      className={`rise w-full min-h-12 flex items-center gap-3.5 px-3 rounded-md text-base font-medium text-left transition-colors cursor-pointer ${
                        isActive ? 'bg-legal-800 text-white' : 'text-legal-200 hover:bg-legal-800/60'
                      }`}
                    >
                      <Icon className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>{item.label}</span>
                      {item.id === 'files' && filesCount > 0 && (
                        <span className="ml-auto text-sm text-legal-300 tabular-nums">{filesCount}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <div className="mt-auto pt-4 border-t border-legal-800">
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onOpenDisclaimer();
                  }}
                  className="w-full min-h-11 px-3 text-left text-sm text-legal-200 rounded-md hover:bg-legal-800/60 cursor-pointer"
                >
                  Legal disclaimer
                </button>
                <button
                  type="button"
                  onClick={onReturnHome}
                  className="w-full min-h-11 px-3 text-left text-sm text-legal-200 rounded-md hover:bg-legal-800/60 cursor-pointer"
                >
                  Landing page
                </button>
              </div>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
};

export default Sidebar;