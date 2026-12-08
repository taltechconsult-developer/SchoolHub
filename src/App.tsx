import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  CalendarCheck2,
  CreditCard,
  FileCheck2,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import type { AuthUser, School, SubscriptionPlan } from './shared/types';
import { apiRequest, canUser, ROLE_LABELS, type WorkspaceData } from './lib/api';
import { DRAWER_TRANSITION, PANEL_SWITCH_TRANSITION, PILL_SLIDE_TRANSITION } from './lib/motion';
import { PublicWebsite, type PublicPage } from './components/PublicWebsite';
import { LoginView, RegisterSchoolView } from './components/AuthViews';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';
import { DashboardOverview, StaffView, StudentsView, type WorkspaceSection } from './components/OverviewAndPeople';
import { AcademicsView, ReportCardsView } from './components/AcademicsAndReports';
import { FeesView, FinanceView } from './components/FinanceAndFees';
import {
  AnalyticsAndAuditView,
  AttendanceView,
  ELibraryView,
  NotificationsView,
  SettingsView,
} from './components/LibraryAttendanceSettings';

type AppRoute =
  | { kind: 'public'; page: PublicPage }
  | { kind: 'login' }
  | { kind: 'register'; plan: SubscriptionPlan }
  | { kind: 'workspace' };

type NavGroup = 'Overview' | 'Academics & People' | 'Finance & Operations' | 'Governance';

export default function App() {
  const [route, setRoute] = useState<AppRoute>({ kind: 'public', page: 'home' });
  const [token, setToken] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [section, setSection] = useState<WorkspaceSection>('dashboard');
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadWorkspace = useCallback(async (activeToken: string) => {
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const data = await apiRequest<WorkspaceData>('/api/workspace', { token: activeToken });
      setWorkspace(data);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    if (token && route.kind === 'workspace') {
      loadWorkspace(token);
    }
  }, [token, route.kind, loadWorkspace]);

  const handleAuthenticated = async (payload: {
    token: string;
    user: AuthUser;
    school: School | null;
  }) => {
    setToken(payload.token);
    setSection('dashboard');
    setRoute({ kind: 'workspace' });
    await loadWorkspace(payload.token);
  };

  const handleSignOut = () => {
    setToken(null);
    setWorkspace(null);
    setSection('dashboard');
    setRoute({ kind: 'public', page: 'home' });
  };

  if (route.kind === 'public') {
    return (
      <PublicWebsite
        page={route.page}
        onNavigate={(page) => setRoute({ kind: 'public', page })}
        onOpenLogin={() => setRoute({ kind: 'login' })}
        onOpenRegister={(plan = 'Professional') => setRoute({ kind: 'register', plan })}
      />
    );
  }

  if (route.kind === 'login') {
    return (
      <LoginView
        onBack={() => setRoute({ kind: 'public', page: 'home' })}
        onGoRegister={() => setRoute({ kind: 'register', plan: 'Professional' })}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (route.kind === 'register') {
    return (
      <RegisterSchoolView
        initialPlan={route.plan}
        onBack={() => setRoute({ kind: 'public', page: 'home' })}
        onGoLogin={() => setRoute({ kind: 'login' })}
        onRegistered={handleAuthenticated}
      />
    );
  }

  if (!token || !workspace) {
    return (
      <div className="min-h-screen bg-[#FAFBFC] flex">
        {loadingWorkspace ? (
          <>
            <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen w-64 shrink-0 flex-col bg-[#0B1320] p-5 space-y-6">
              <div className="h-9 bg-slate-800 rounded-lg animate-pulse" />
              <div className="space-y-3 pt-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-8 bg-slate-800/70 rounded-lg animate-pulse" />
                ))}
              </div>
            </aside>
            <div className="flex-1 flex flex-col min-w-0">
              <div className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between">
                <div className="h-5 w-48 bg-slate-200 rounded animate-pulse" />
                <div className="h-8 w-28 bg-slate-200 rounded-lg animate-pulse" />
              </div>
              <div className="p-6 lg:px-8 lg:py-7 max-w-[1440px] w-full mx-auto space-y-6">
                <div className="h-8 w-64 bg-slate-200 rounded animate-pulse" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                      <div className="h-3 w-24 bg-slate-200 rounded animate-pulse" />
                      <div className="h-7 w-20 bg-slate-200 rounded animate-pulse" />
                    </div>
                  ))}
                </div>
                <div className="h-64 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="h-4 w-44 bg-slate-200 rounded animate-pulse" />
                  {[1, 2, 3, 4].map((r) => (
                    <div key={r} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="m-auto bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-xs">
            <p className="text-sm text-red-700">{workspaceError || 'Session unavailable.'}</p>
            <button
              onClick={handleSignOut}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C46] rounded-lg cursor-pointer"
            >
              Return to Sign In
            </button>
          </div>
        )}
      </div>
    );
  }

  const user = workspace.user;
  const unreadAlerts = (workspace.notifications ?? []).filter(
    (n) => !n.readByUserIds.includes(user.id)
  ).length;
  const currentSession = (workspace.sessions ?? []).find((s) => s.isCurrent);
  const currentTerm = (workspace.terms ?? []).find((t) => t.isCurrent);
  const isClassTeacher = (workspace.classes ?? []).some((c) => c.classTeacherId === user.id);

  const initials = user.fullName
    .split(/\s+/)
    .filter((w) => !w.endsWith('.'))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const navItems: {
    id: WorkspaceSection;
    label: string;
    group: NavGroup;
    icon: React.ReactNode;
    visible: boolean;
  }[] =
    workspace.mode === 'platform'
      ? [
          {
            id: 'dashboard',
            label: 'Platform Overview',
            group: 'Overview',
            icon: <Shield className="w-4 h-4" />,
            visible: true,
          },
        ]
      : [
          {
            id: 'dashboard',
            label: 'Dashboard',
            group: 'Overview',
            icon: <LayoutDashboard className="w-4 h-4" />,
            visible: true,
          },
          {
            id: 'notifications',
            label: unreadAlerts > 0 ? `Notifications (${unreadAlerts})` : 'Notifications',
            group: 'Overview',
            icon: <Bell className="w-4 h-4" />,
            visible: true,
          },
          {
            id: 'students',
            label: 'Students',
            group: 'Academics & People',
            icon: <Users className="w-4 h-4" />,
            visible: canUser(user, 'students:read') && user.role !== 'bursar',
          },
          {
            id: 'academics',
            label: 'Academics',
            group: 'Academics & People',
            icon: <GraduationCap className="w-4 h-4" />,
            visible: canUser(user, 'academics:manage'),
          },
          {
            id: 'reports',
            label:
              user.role === 'teacher' && !isClassTeacher && !canUser(user, 'reports:approve')
                ? 'Score Entry'
                : 'Reports & Scores',
            group: 'Academics & People',
            icon: <FileCheck2 className="w-4 h-4" />,
            visible:
              canUser(user, 'scores:submit') ||
              canUser(user, 'scores:review') ||
              canUser(user, 'reports:approve') ||
              isClassTeacher,
          },
          {
            id: 'elibrary',
            label: 'E-Library',
            group: 'Academics & People',
            icon: <BookOpen className="w-4 h-4" />,
            visible: canUser(user, 'elibrary:read'),
          },
          {
            id: 'attendance',
            label: 'Attendance',
            group: 'Academics & People',
            icon: <CalendarCheck2 className="w-4 h-4" />,
            visible: canUser(user, 'attendance:manage'),
          },
          {
            id: 'finance',
            label: 'Finance & Cash Flow',
            group: 'Finance & Operations',
            icon: <Landmark className="w-4 h-4" />,
            visible: canUser(user, 'finance:read'),
          },
          {
            id: 'fees',
            label: 'Fees & Invoices',
            group: 'Finance & Operations',
            icon: <CreditCard className="w-4 h-4" />,
            visible: canUser(user, 'fees:manage'),
          },
          {
            id: 'staff',
            label: 'Staff & Assignments',
            group: 'Governance',
            icon: <BookMarked className="w-4 h-4" />,
            visible: canUser(user, 'staff:manage'),
          },
          {
            id: 'analytics',
            label: 'Reports & Audit',
            group: 'Governance',
            icon: <BarChart3 className="w-4 h-4" />,
            visible:
              canUser(user, 'audit:read') ||
              canUser(user, 'finance:read') ||
              canUser(user, 'reports:approve'),
          },
          {
            id: 'settings',
            label: 'Settings',
            group: 'Governance',
            icon: <Settings className="w-4 h-4" />,
            visible: true,
          },
        ];

  const visibleNav = navItems.filter((item) => item.visible);
  const groups: NavGroup[] = ['Overview', 'Academics & People', 'Finance & Operations', 'Governance'];
  const effectiveSection: WorkspaceSection = visibleNav.some((item) => item.id === section)
    ? section
    : 'dashboard';

  const renderSection = () => {
    if (workspace.mode === 'platform') {
      return (
        <SuperAdminDashboard
          token={token}
          data={workspace}
          onRefresh={() => loadWorkspace(token)}
        />
      );
    }

    switch (effectiveSection) {
      case 'dashboard':
        return <DashboardOverview data={workspace} onNavigate={setSection} />;
      case 'students':
        return (
          <StudentsView
            token={token}
            data={workspace}
            onRefresh={() => loadWorkspace(token)}
          />
        );
      case 'academics':
        return (
          <AcademicsView
            token={token}
            data={workspace}
            onRefresh={() => loadWorkspace(token)}
          />
        );
      case 'staff':
        return (
          <StaffView
            token={token}
            data={workspace}
            onRefresh={() => loadWorkspace(token)}
          />
        );
      case 'reports':
        return (
          <ReportCardsView
            token={token}
            data={workspace}
            onRefresh={() => loadWorkspace(token)}
          />
        );
      case 'elibrary':
        return (
          <ELibraryView
            token={token}
            data={workspace}
            onRefresh={() => loadWorkspace(token)}
          />
        );
      case 'finance':
        return (
          <FinanceView
            token={token}
            data={workspace}
            onRefresh={() => loadWorkspace(token)}
          />
        );
      case 'fees':
        return (
          <FeesView
            token={token}
            data={workspace}
            onRefresh={() => loadWorkspace(token)}
          />
        );
      case 'attendance':
        return (
          <AttendanceView
            token={token}
            data={workspace}
            onRefresh={() => loadWorkspace(token)}
          />
        );
      case 'analytics':
        return <AnalyticsAndAuditView data={workspace} />;
      case 'notifications':
        return (
          <NotificationsView
            token={token}
            data={workspace}
            onRefresh={() => loadWorkspace(token)}
          />
        );
      case 'settings':
        return (
          <SettingsView
            token={token}
            data={workspace}
            onRefresh={() => loadWorkspace(token)}
          />
        );
      default:
        return <DashboardOverview data={workspace} onNavigate={setSection} />;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAFBFC] flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen w-64 shrink-0 flex-col bg-[#0B1320] text-slate-100 border-r border-slate-800/80 no-print">
          <div className="px-5 py-4 border-b border-slate-800/80 flex items-center gap-3">
            {workspace.school?.logoUrl ? (
              <img
                src={workspace.school.logoUrl}
                alt={workspace.school.name}
                className="w-9 h-9 rounded-lg object-cover bg-white shrink-0 border border-slate-700"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-[#0F4C46] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                {workspace.school ? workspace.school.code : 'SH'}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight font-display text-white truncate">
                {workspace.school ? workspace.school.name : 'SchoolHub'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {workspace.school
                  ? `${workspace.school.subscriptionPlan} Plan`
                  : 'Platform Operations'}
              </p>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
            {groups.map((grp) => {
              const items = visibleNav.filter((i) => i.group === grp);
              if (items.length === 0) return null;
              return (
                <div key={grp} className="space-y-1">
                  {workspace.mode !== 'platform' && (
                    <p className="px-3 text-[11px] font-medium text-slate-500 mb-1.5">{grp}</p>
                  )}
                  {items.map((item) => {
                    const isActive = effectiveSection === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setSection(item.id)}
                        className={`relative w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors duration-100 cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'text-white'
                            : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="workspace-nav-active"
                            transition={PILL_SLIDE_TRANSITION}
                            className="absolute inset-0 bg-[#0F4C46] rounded-lg shadow-xs"
                          />
                        )}
                        <span className="relative z-10 flex items-center gap-3 min-w-0">
                          {item.icon}
                          <span className="truncate">{item.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-800/80 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-800 text-teal-200 text-xs font-bold flex items-center justify-center shrink-0">
                {initials || 'SH'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
                <p className="text-[11px] text-slate-400 truncate">
                  {user.customRoleName || ROLE_LABELS[user.role] || user.role}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setRoute({ kind: 'login' })}
                className="flex-1 py-1.5 px-2.5 text-xs font-medium text-slate-200 bg-slate-800/90 hover:bg-slate-700 rounded-md cursor-pointer transition-colors"
              >
                Switch Role
              </button>
              <button
                onClick={handleSignOut}
                className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 cursor-pointer transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="bg-white border-b border-slate-200/90 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 no-print sticky top-0 z-20">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-1.5 -ml-1 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
                aria-label="Toggle workspace menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <div className="text-xs sm:text-sm text-slate-500 truncate flex items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="hidden sm:inline font-semibold text-slate-950 truncate">
                  {workspace.school ? workspace.school.name : 'SchoolHub Platform'}
                </span>
                <span className="hidden sm:inline text-slate-300">/</span>
                <span className="text-slate-950 sm:text-slate-700 font-semibold sm:font-medium truncate">
                  {visibleNav.find((n) => n.id === section)?.label || 'Dashboard'}
                </span>
                {currentSession && currentTerm && (
                  <>
                    <span className="hidden md:inline text-slate-300">·</span>
                    <span className="hidden md:inline text-xs text-[#0F4C46] font-medium whitespace-nowrap">
                      {currentSession.name} · {currentTerm.name}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                onClick={() => setRoute({ kind: 'login' })}
                className="hidden sm:inline-flex px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                Switch Account
              </button>
              <button
                onClick={handleSignOut}
                className="hidden sm:inline-flex px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
              <button
                onClick={() => setRoute({ kind: 'login' })}
                className="sm:hidden px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                Switch
              </button>
            </div>
          </header>

          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                key="mobile-workspace-menu"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={DRAWER_TRANSITION}
                className="lg:hidden bg-[#0B1320] text-white border-b border-slate-800 px-4 py-4 space-y-4 max-h-[calc(100vh-56px)] overflow-y-auto no-print"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {workspace.school?.logoUrl ? (
                      <img
                        src={workspace.school.logoUrl}
                        alt={workspace.school.name}
                        className="w-8 h-8 rounded-lg object-cover bg-white shrink-0 border border-slate-700"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-[#0F4C46] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                        {workspace.school ? workspace.school.code : 'SH'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {workspace.school ? workspace.school.name : 'SchoolHub'}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {workspace.school
                          ? `${workspace.school.subscriptionPlan} Plan`
                          : 'Platform Operations'}
                        {currentSession && currentTerm ? ` · ${currentTerm.name}` : ''}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  {groups.map((grp) => {
                    const items = visibleNav.filter((i) => i.group === grp);
                    if (items.length === 0) return null;
                    return (
                      <div key={grp} className="space-y-1">
                        {workspace.mode !== 'platform' && (
                          <p className="px-3 text-[11px] font-medium text-slate-500 mb-1">{grp}</p>
                        )}
                        {items.map((item) => (
                          <button
                            key={item.id}
                            onClick={() => {
                              setSection(item.id);
                              setMobileMenuOpen(false);
                            }}
                            className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg cursor-pointer transition-colors duration-100 ${
                              effectiveSection === item.id ? 'bg-[#0F4C46] text-white' : 'text-slate-300 hover:bg-slate-800/70'
                            }`}
                          >
                            {item.icon}
                            <span className="truncate">{item.label}</span>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-slate-800 text-teal-200 text-xs font-bold flex items-center justify-center shrink-0">
                      {initials || 'SH'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {user.customRoleName || ROLE_LABELS[user.role] || user.role}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <main className="flex-1 p-4 sm:p-6 lg:px-8 lg:py-7 max-w-[1440px] w-full mx-auto">
            <motion.div
              key={`${workspace.mode}-${effectiveSection}`}
              initial={{ opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={PANEL_SWITCH_TRANSITION}
            >
              {renderSection()}
            </motion.div>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
