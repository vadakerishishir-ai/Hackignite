import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  BarChart3,
  Bot,
  CheckCircle2,
  Columns3,
  HelpCircle,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useMailMind } from '../../context/MailMindContext';

export const AppShell: React.FC = () => {
  const {
    currentUser,
    logout,
    orgTickets,
    incidents,
    completedHistory,
    setAssistantOpen,
    assistantOpen,
  } = useMailMind();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  if (!currentUser) return null;

  const openCount = orgTickets.filter((t) => t.status !== 'Resolved').length;
  const criticalCount = orgTickets.filter(
    (t) => t.priority === 'Critical' && t.status !== 'Resolved'
  ).length;
  const activeIncidentsCount = incidents.filter((i) => i.status !== 'Resolved').length;

  const mainNav = [
    { to: '/overview', label: 'Overview', icon: LayoutDashboard },
    {
      to: '/inbox',
      label: 'Inbox',
      icon: Inbox,
      badge: openCount > 0 ? String(openCount) : undefined,
      badgeStyle: 'bg-lime-400 text-neutral-900',
    },
    {
      to: '/triage',
      label: 'AI Triage',
      icon: Sparkles,
      badge: criticalCount > 0 ? String(criticalCount) : undefined,
      badgeStyle: 'bg-amber-100 text-amber-800',
    },
    { to: '/board', label: 'Action Board', icon: Columns3 },
    {
      to: '/incidents',
      label: 'Incidents',
      icon: AlertOctagon,
      badge: activeIncidentsCount > 0 ? String(activeIncidentsCount) : undefined,
      badgeStyle: 'bg-red-100 text-red-700',
    },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  ];

  const workspaceNav = [
    { to: '/team', label: 'Team & Organisation', icon: Users },
    {
      to: '/resolved',
      label: 'Resolved Tickets',
      icon: CheckCircle2,
      badge: completedHistory.length > 0 ? String(completedHistory.length) : undefined,
    },
    { to: '/settings', label: 'Settings', icon: Settings },
    { to: '/help', label: 'Help & Support', icon: HelpCircle },
  ];

  const pageTitles: Record<string, string> = {
    '/overview': 'Overview',
    '/inbox': 'Inbox',
    '/triage': 'AI Triage',
    '/board': 'Action Board',
    '/incidents': 'Incidents',
    '/analytics': 'Analytics',
    '/team': 'Team & Organisation',
    '/resolved': 'Resolved Tickets',
    '/settings': 'Settings',
    '/help': 'Help & Support',
  };
  const currentTitle = pageTitles[location.pathname] || 'MailMind';

  const initials = currentUser.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSearch.trim()) return;
    navigate(`/inbox?q=${encodeURIComponent(quickSearch.trim())}`);
    setMobileOpen(false);
  };

  const renderNavLink = (item: {
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    badgeStyle?: string;
  }) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={() => setMobileOpen(false)}
        title={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          `group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
            isActive
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
          } ${collapsed ? 'justify-center px-2' : ''}`
        }
      >
        {({ isActive }) => (
          <>
            <Icon
              className={`h-4 w-4 shrink-0 ${
                isActive ? 'text-white' : 'text-neutral-500 group-hover:text-neutral-900'
              }`}
            />
            {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
            {!collapsed && item.badge && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none ${
                  isActive
                    ? 'bg-lime-400 text-neutral-900'
                    : item.badgeStyle || 'bg-neutral-200/80 text-neutral-700'
                }`}
              >
                {item.badge}
              </span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#F5EFE6]">
      {/* Brand Workspace Header (Pulse-inspired) */}
      <div
        className={`flex h-16 items-center border-b border-neutral-200/80 px-3 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {!collapsed && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-lime-400 text-neutral-900 border border-lime-500/40">
              <Zap className="h-4 w-4 fill-neutral-900" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold text-neutral-900">
                MailMind
              </div>
              <div className="truncate text-[11px] text-neutral-500">{currentUser.orgName}</div>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden rounded-md p-1.5 text-neutral-400 hover:bg-neutral-200/60 hover:text-neutral-700 lg:inline-flex"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-200/60 hover:text-neutral-700 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Search Bar with shortcut hint */}
      {!collapsed && (
        <form onSubmit={handleQuickSearchSubmit} className="px-3 pt-3">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-neutral-400" />
            <input
              type="search"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              placeholder="Search"
              aria-label="Search tickets"
              className="w-full rounded-lg border border-neutral-200 bg-white py-1.5 pl-8 pr-11 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
            />
            <span className="pointer-events-none absolute right-2 rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[10px] font-medium text-neutral-400">
              ⌘K
            </span>
          </div>
        </form>
      )}

      {/* Navigation Sections */}
      <nav
        aria-label="Primary navigation"
        className="thin-scroll flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        <div>
          {!collapsed && (
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
              Overview
            </div>
          )}
          <div className="space-y-0.5">{mainNav.map(renderNavLink)}</div>
        </div>

        <div className="border-t border-neutral-200/70 pt-4">
          {!collapsed && (
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
              Workspace
            </div>
          )}
          <div className="space-y-0.5">{workspaceNav.map(renderNavLink)}</div>
        </div>

        {!collapsed && (
          <div className="border-t border-neutral-200/70 pt-4">
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
              AI Engine
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-neutral-900">
                    MailMind Triage v2
                  </div>
                  <div className="truncate text-[10px] text-neutral-500">
                    Intent &bull; Dedupe &bull; SLA Engine
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Bottom Profile & Logout */}
      <div className="border-t border-neutral-200/80 p-3">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <div
              title={`${currentUser.name} (${currentUser.role})`}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white"
            >
              {initials}
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-md p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-neutral-900">
                  {currentUser.name}
                </div>
                <div className="truncate text-[11px] text-neutral-500">
                  {currentUser.role}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="shrink-0 rounded-md p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF6F0] text-neutral-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-neutral-200/80 bg-[#F5EFE6] transition-all duration-200 lg:block ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-neutral-900/35"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-neutral-200 bg-[#F5EFE6] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#FAF6F0]">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-neutral-200/80 bg-[#FAF6F0]/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-neutral-200 p-1.5 text-neutral-600 hover:bg-neutral-50 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="truncate text-sm font-semibold text-neutral-900 sm:text-[15px]">
              {currentTitle}
            </h1>
            {orgTickets.length > 0 && (
              <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/15 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live Data
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAssistantOpen(!assistantOpen)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                assistantOpen
                  ? 'border-neutral-900 bg-neutral-900 text-white'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              <span>AI Assistant</span>
            </button>
            <div
              title={`${currentUser.name} • ${currentUser.orgName}`}
              className="hidden sm:flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-[11px] font-semibold text-white"
            >
              {initials}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-[1380px] animate-panel">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
