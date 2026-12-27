import { useState } from 'react';
import {
  Activity,
  Ban,
  Bell,
  Bot,
  BrainCircuit,
  Bug,
  ChevronsUpDown,
  ClipboardCheck,
  Folder,
  Globe,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Moon,
  MoreVertical,
  Network,
  Plug,
  Radio,
  RefreshCw,
  ScrollText,
  Send,
  Settings2,
  ShieldAlert,
  Sparkles,
  Sun,
  Target,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { safeAvatarUrl } from '../lib/auth';
import type { CompanyScope, NavSection } from '../types/artex';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  companyScope: CompanyScope;
  onChangeCompanyScope: (scope: CompanyScope) => void;
  pendingApprovalsCount: number;
  unreadNotificationsCount: number;
  darkMode: boolean;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  user: User;
  onSignOut: () => void;
}

const SCOPE_OPTIONS: { id: CompanyScope; label: string; subtitle: string }[] = [
  { id: 'all', label: 'All companies', subtitle: 'Every target in view' },
  { id: 'api.staging.acme.test', label: 'Acme Core API', subtitle: 'api.staging.acme.test' },
  { id: 'auth.staging.acme.test', label: 'Acme Auth Gateway', subtitle: 'auth.staging.acme.test' },
  { id: 'hooks.staging.acme.test', label: 'Acme Webhooks', subtitle: 'hooks.staging.acme.test' },
  { id: 'edge-02', label: 'Edge Ingress', subtitle: '10.24.0.0/16 · edge-02' },
];

const FUNCTIONS_ITEMS: { id: NavSection; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'tasks', label: 'Tasks', icon: Target },
  { id: 'findings', label: 'Findings', icon: Bug },
  { id: 'traffic', label: 'Traffic', icon: Activity },
  { id: 'browser', label: 'Browser', icon: Globe },
  { id: 'tool_execution', label: 'Tool Execution', icon: Terminal },
  { id: 'llm_recording', label: 'LLM Recording', icon: Radio },
  { id: 'assets', label: 'Assets', icon: Network },
  { id: 'asset_sync', label: 'Asset Sync', icon: RefreshCw },
  { id: 'workspace', label: 'Workspace', icon: Folder },
];

const SYSTEM_ITEMS: { id: NavSection; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'llm', label: 'LLM', icon: BrainCircuit },
  { id: 'agent', label: 'Agent', icon: Bot },
  { id: 'mcp', label: 'MCP', icon: Plug },
  { id: 'skill', label: 'Skill', icon: Sparkles },
  { id: 'tools', label: 'Tools', icon: Wrench },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'chatbot', label: 'Chat bot', icon: Send },
  { id: 'interception_rules', label: 'Interception Rules', icon: ShieldAlert },
  { id: 'asset_interception', label: 'Asset Interception', icon: Ban },
  { id: 'approval_records', label: 'Approval Records', icon: ClipboardCheck },
  { id: 'logs', label: 'Logs', icon: ScrollText },
  { id: 'system_settings', label: 'System Settings', icon: Settings2 },
];

export function Sidebar({
  activeSection,
  onSelect,
  companyScope,
  onChangeCompanyScope,
  pendingApprovalsCount,
  unreadNotificationsCount,
  darkMode,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
  user,
  onSignOut,
}: SidebarProps) {
  const [scopeOpen, setScopeOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const selectedScope =
    SCOPE_OPTIONS.find((s) => s.id === companyScope) ?? SCOPE_OPTIONS[0];

  const avatarSrc = safeAvatarUrl(user.photoURL);
  const operatorName = user.displayName || user.email?.split('@')[0] || 'ARTEX';
  const initials = operatorName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 1)
    .toUpperCase();

  const renderItem = (item: { id: NavSection; label: string; icon: typeof LayoutGrid }) => {
    const Icon = item.icon;
    const active = activeSection === item.id;
    const count =
      item.id === 'approval_records'
        ? pendingApprovalsCount
        : item.id === 'notifications'
          ? unreadNotificationsCount
          : 0;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelect(item.id);
          onCloseMobile();
        }}
        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          active
            ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
            : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            strokeWidth={1.75}
            className={`h-4 w-4 shrink-0 ${
              active
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {count > 0 && (
          <span
            className={`font-mono text-[11px] font-semibold tabular-nums ${
              item.id === 'approval_records'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-blue-700 dark:text-blue-400'
            }`}
          >
            {count}
          </span>
        )}
      </button>
    );
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#0F1520] border-r border-slate-200 dark:border-slate-800">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between px-4 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelect('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer"
        >
          <svg
            width="28"
            height="20"
            viewBox="0 0 36 22"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M9.5 16.5C5.91015 16.5 3 13.5899 3 10C3 6.41015 5.91015 3.5 9.5 3.5C13.5 3.5 15.8 7 18 10C20.2 13 22.5 16.5 26.5 16.5C30.0899 16.5 33 13.5899 33 10C33 6.41015 30.0899 3.5 26.5 3.5C22.5 3.5 20.2 7 18 10C15.8 13 13.5 16.5 9.5 16.5Z"
              stroke="url(#artex-loop-grad)"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <defs>
              <linearGradient id="artex-loop-grad" x1="3" y1="3.5" x2="33" y2="16.5" gradientUnits="userSpaceOnUse">
                <stop stopColor="#2563EB" />
                <stop offset="0.55" stopColor="#4F46E5" />
                <stop offset="1" stopColor="#7C3AED" />
              </linearGradient>
            </defs>
          </svg>
          <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            ARTEX
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Company / Target Scope Switcher */}
      <div className="px-3 pb-3 relative shrink-0">
        <button
          type="button"
          onClick={() => setScopeOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer text-left"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3L3 8L12 13L21 8L12 3Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
                <path d="M3 12.5L12 17.5L21 12.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M3 16.5L12 21.5L21 16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                {selectedScope.label}
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {selectedScope.subtitle}
              </span>
            </span>
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        </button>

        {scopeOpen && (
          <div className="absolute left-3 right-3 top-[60px] z-30 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1">
            {SCOPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChangeCompanyScope(opt.id);
                  setScopeOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer ${
                  opt.id === companyScope
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="font-medium truncate">{opt.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {opt.subtitle}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Navigation Groups */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 pb-4 space-y-5">
        <div className="space-y-0.5">
          <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Functions
          </div>
          {FUNCTIONS_ITEMS.map(renderItem)}
        </div>

        <div className="space-y-0.5">
          <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            System
          </div>
          {SYSTEM_ITEMS.map(renderItem)}
        </div>
      </nav>

      {/* Account Footer */}
      <div className="px-3 py-3 border-t border-slate-200 dark:border-slate-800 relative shrink-0">
        <div className="flex items-center justify-between gap-2 px-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={operatorName}
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="h-7 w-7 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-slate-900 dark:text-slate-100 truncate">
                {operatorName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.email}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAccountMenuOpen((v) => !v)}
            aria-label="Account options"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        </div>

        {accountMenuOpen && (
          <div className="absolute left-3 right-3 bottom-[58px] z-30 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 text-xs">
            <button
              type="button"
              onClick={() => {
                onToggleTheme();
                setAccountMenuOpen(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Light appearance' : 'Dark appearance'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen(false);
                onSignOut();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
