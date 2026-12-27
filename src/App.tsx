import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Menu,
  MessageSquareText,
  Pause,
  Play,
  Plus,
  StepForward,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { ApprovalsView } from './components/ApprovalsView';
import { AssistantPanel } from './components/AssistantPanel';
import { AuthGate } from './components/AuthGate';
import { ChatView } from './components/ChatView';
import { FindingsView } from './components/FindingsView';
import {
  AssetsView,
  AssetSyncView,
  BrowserView,
  LlmRecordingView,
  TasksView,
  ToolExecutionView,
  TrafficView,
  WorkspaceView,
} from './components/FunctionsViews';
import { GuardrailAlertDrawer } from './components/GuardrailAlertDrawer';
import { NewEngagementModal } from './components/NewEngagementModal';
import { OverviewView } from './components/OverviewView';
import { ProvidersView } from './components/ProvidersView';
import { SafetyRulesView } from './components/SafetyRulesView';
import { Sidebar } from './components/Sidebar';
import {
  AgentConfigView,
  ChatbotView,
  LogsView,
  McpView,
  NotificationsView,
  SkillView,
  SystemSettingsView,
  ToolsView,
} from './components/SystemViews';
import { DEFAULT_POLICY, INITIAL_PROVIDERS, INITIAL_ROUTING } from './data/seedData';
import { ApiError, artexApi, type BackendStateResponse } from './lib/api';
import { googleSignIn, initAuth, logout } from './lib/auth';
import {
  loadAndEnsureOperatorProfile,
  saveOperatorPreferences,
  syncWorkspaceSnapshotToFirestore,
  testConnection,
} from './lib/firestore';
import type {
  ActivityEvent,
  ApprovalRequest,
  CompanyScope,
  Finding,
  GuardrailNotification,
  ModelProviderProfile,
  NavSection,
  RoleRouting,
  SafetyPolicy,
  SystemIntegrations,
  TestingGoal,
  WorkerAgent,
} from './types/artex';

const EMPTY_INTEGRATIONS: SystemIntegrations = {
  assetSync: [],
  mcpServers: [],
  skills: [],
  notificationChannels: { inApp: true, webhook: false, email: false },
  chatbots: [],
};

const THEME_KEY = 'artex_theme_v1';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  chat: 'Chat',
  tasks: 'Tasks',
  findings: 'Findings',
  traffic: 'Traffic',
  browser: 'Browser',
  tool_execution: 'Tool Execution',
  llm_recording: 'LLM Recording',
  assets: 'Assets',
  asset_sync: 'Asset Sync',
  workspace: 'Workspace',
  llm: 'LLM',
  agent: 'Agent',
  mcp: 'MCP',
  skill: 'Skill',
  tools: 'Tools',
  notifications: 'Notifications',
  chatbot: 'Chat bot',
  interception_rules: 'Interception Rules',
  asset_interception: 'Asset Interception',
  approval_records: 'Approval Records',
  logs: 'Logs',
  system_settings: 'System Settings',
};

const SCOPE_LABELS: Record<CompanyScope, string> = {
  all: 'All companies',
  'api.staging.acme.test': 'Acme Core API',
  'auth.staging.acme.test': 'Acme Auth Gateway',
  'hooks.staging.acme.test': 'Acme Webhooks',
  'edge-02': 'Edge Ingress',
};

function matchesScope(value: string, scope: CompanyScope): boolean {
  if (scope === 'all') return true;
  const normalized = value.toLowerCase();
  if (scope === 'edge-02') {
    return (
      normalized.includes('edge-02') ||
      normalized.includes('10.24.') ||
      normalized.includes('ingress') ||
      normalized.includes('admin')
    );
  }
  return normalized.includes(scope);
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [companyScope, setCompanyScope] = useState<CompanyScope>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [notifPanelOpen, setNotifPanelOpen] = useState(false);
  const [activeApprovalDrawerId, setActiveApprovalDrawerId] = useState<string | null>(null);
  const [dismissedBannerId, setDismissedBannerId] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Auth gate state (tokens remain strictly in memory via src/lib/auth.ts)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Backend sync state
  const [isLoadingState, setIsLoadingState] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  // Authoritative state hydrated from Express backend
  const [policy, setPolicy] = useState<SafetyPolicy>(DEFAULT_POLICY);
  const [routing, setRouting] = useState<RoleRouting>(INITIAL_ROUTING);
  const [providers, setProviders] = useState<ModelProviderProfile[]>(INITIAL_PROVIDERS);
  const [goals, setGoals] = useState<TestingGoal[]>([]);
  const [workers, setWorkers] = useState<WorkerAgent[]>([]);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [notifications, setNotifications] = useState<GuardrailNotification[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [integrations, setIntegrations] = useState<SystemIntegrations>(EMPTY_INTEGRATIONS);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>('ast-ep-invoice');

  const [isRunning, setIsRunning] = useState(false);
  const [hasLoadedServerState, setHasLoadedServerState] = useState(false);
  const [firestoreReady, setFirestoreReady] = useState(false);
  const lastSavedPrefsRef = useRef<string>('');
  const lastSyncedSnapshotRef = useRef<string>('');

  const applyServerState = (s: BackendStateResponse) => {
    setGoals(s.goals);
    setWorkers(s.workers);
    setActivity(s.activity);
    setApprovals(s.approvals);
    setNotifications(s.notifications);
    setFindings(s.findings);
    setPolicy(s.policy);
    setProviders(s.providers);
    setRouting(s.routing);
    setIntegrations(s.integrations);
  };

  const handleApiError = (err: unknown, fallback: string) => {
    if (err instanceof ApiError && err.status === 401) {
      setIsRunning(false);
      setNeedsAuth(true);
      setUser(null);
      setAuthNotice('Your session expired. Please sign in again.');
      return;
    }
    const msg = err instanceof Error ? err.message : fallback;
    setToast(msg);
  };

  const loadBackendState = async () => {
    setIsLoadingState(true);
    setLoadError(null);
    try {
      const state = await artexApi.getState();
      applyServerState(state);
      setHasLoadedServerState(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNeedsAuth(true);
        setUser(null);
        setAuthNotice('Please sign in again to connect to the server.');
      } else {
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load dashboard state from server.',
        );
      }
    } finally {
      setIsLoadingState(false);
    }
  };

  // Sync dark mode class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage quota errors
    }
  }, [darkMode]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
        setMobileMenuOpen(false);
        setActiveApprovalDrawerId(null);
        setNotifPanelOpen(false);
        setAssistantOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser) => {
        setUser(signedInUser);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    void testConnection();
  }, []);

  // Hydrate backend state and operator Firestore profile once authenticated
  useEffect(() => {
    if (!needsAuth && user) {
      void loadBackendState();
      let active = true;
      void loadAndEnsureOperatorProfile({
        theme: darkMode ? 'dark' : 'light',
        companyScope,
      })
        .then((prefs) => {
          if (!active) return;
          lastSavedPrefsRef.current = JSON.stringify(prefs);
          setDarkMode(prefs.theme === 'dark');
          setCompanyScope(prefs.companyScope);
          setFirestoreReady(true);
        })
        .catch(() => {
          if (active) setFirestoreReady(false);
        });
      return () => {
        active = false;
      };
    } else {
      setFirestoreReady(false);
      setHasLoadedServerState(false);
      lastSavedPrefsRef.current = '';
      lastSyncedSnapshotRef.current = '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsAuth, user?.uid]);

  // Debounced sync of theme/scope preferences to Firestore
  useEffect(() => {
    if (!firestoreReady || needsAuth || !user) return;
    const prefs = {
      theme: (darkMode ? 'dark' : 'light') as 'light' | 'dark',
      companyScope,
    };
    const serialized = JSON.stringify(prefs);
    if (serialized === lastSavedPrefsRef.current) return;

    const timer = window.setTimeout(() => {
      lastSavedPrefsRef.current = serialized;
      void saveOperatorPreferences(prefs).catch(() => {
        // Logged via structured handleFirestoreError
      });
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [darkMode, companyScope, firestoreReady, needsAuth, user]);

  // Debounced sync of workspace summary snapshot to Firestore
  useEffect(() => {
    if (!firestoreReady || !hasLoadedServerState || needsAuth || !user) return;
    const signature = JSON.stringify({
      companyScope,
      goalsCount: goals.length,
      provedCount: goals.filter((g) => g.status === 'proved').length,
      pendingCount: approvals.filter((a) => a.status === 'pending').length,
      verifiedCount: findings.filter((f) => f.status === 'verified').length,
      policy,
      integrations,
      routing,
    });
    if (signature === lastSyncedSnapshotRef.current) return;

    const timer = window.setTimeout(() => {
      lastSyncedSnapshotRef.current = signature;
      void syncWorkspaceSnapshotToFirestore({
        scope: companyScope,
        goals,
        approvals,
        findings,
        policy,
        integrations,
        routing,
      }).catch(() => {
        // Logged via structured handleFirestoreError
      });
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [
    companyScope,
    goals,
    approvals,
    findings,
    policy,
    integrations,
    routing,
    firestoreReady,
    hasLoadedServerState,
    needsAuth,
    user,
  ]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setNeedsAuth(false);
      setToast(`Signed in as ${result.user.email ?? result.user.displayName ?? 'operator'}`);
    } catch {
      setAuthNotice(
        'Sign-in was cancelled or blocked. Please allow pop-ups and try again.',
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    setIsRunning(false);
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setActiveApprovalDrawerId(null);
    setNotifPanelOpen(false);
    setAssistantOpen(false);
  };

  const askAssistant = (prompt: string) => {
    setActiveApprovalDrawerId(null);
    setQueuedPrompt(prompt);
    setAssistantOpen(true);
  };

  const notify = (msg: string) => setToast(msg);

  const triggerGuardrailEvent = async () => {
    try {
      const res = await artexApi.triggerGuardrail();
      applyServerState(res.state);
      setDismissedBannerId(null);
      setIsRunning(false);
      setActiveApprovalDrawerId(res.approval.id);
      notify(`Execution paused: ${res.approval.id} requires operator review`);
    } catch (err) {
      handleApiError(err, 'Failed to trigger guardrail event.');
    }
  };

  const advanceLoopStep = async () => {
    try {
      const res = await artexApi.stepLoop();
      applyServerState(res.state);
      if (res.triggered) {
        setDismissedBannerId(null);
        setIsRunning(false);
        setActiveApprovalDrawerId(res.triggered.id);
        notify(`Execution paused: ${res.triggered.id} requires operator review`);
      }
    } catch (err) {
      setIsRunning(false);
      handleApiError(err, 'Failed to advance planner-worker loop.');
    }
  };

  useEffect(() => {
    if (!isRunning || needsAuth) return;
    const interval = window.setInterval(() => {
      void advanceLoopStep();
    }, 4500);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, needsAuth]);

  const handleApprovalDecision = async (
    id: string,
    decision: 'approved' | 'approved_prefix' | 'approved_modified' | 'denied',
    options?: { modifiedCommand?: string; note?: string },
  ) => {
    try {
      const res = await artexApi.decideApproval(id, {
        decision,
        modifiedCommand: options?.modifiedCommand,
        note: options?.note,
      });
      applyServerState(res.state);
      notify(
        decision === 'denied'
          ? `Rejected ${id} and notified planner`
          : decision === 'approved_modified'
            ? `Approved modified command for ${id}`
            : decision === 'approved_prefix'
              ? `Approved ${id} and added argv allow rule`
              : `Approved ${id} and resumed worker`,
      );
    } catch (err) {
      handleApiError(err, 'Failed to record approval decision.');
    }
  };

  const handleVerifyFinding = async (findingId: string) => {
    try {
      const res = await artexApi.verifyFinding(findingId);
      applyServerState(res.state);
      notify(`Verified ${findingId} via prove_goal`);
    } catch (err) {
      handleApiError(err, 'Failed to verify finding.');
    }
  };

  const handleCreateGoal = async (newGoal: TestingGoal) => {
    try {
      const res = await artexApi.createGoal({
        title: newGoal.title,
        target: newGoal.target,
        objective: newGoal.objective,
      });
      applyServerState(res.state);
      notify(`Queued objective "${res.goal.title}"`);
    } catch (err) {
      handleApiError(err, 'Failed to queue testing objective.');
    }
  };

  const handleUpdatePolicy = async (nextPolicy: SafetyPolicy) => {
    setPolicy(nextPolicy);
    try {
      await artexApi.savePolicy(nextPolicy);
    } catch (err) {
      handleApiError(err, 'Failed to save safety policy.');
    }
  };

  const handleResetPolicy = async () => {
    try {
      const res = await artexApi.resetPolicy();
      setPolicy(res.policy);
      notify('Safety policy reset to defaults');
    } catch (err) {
      handleApiError(err, 'Failed to reset safety policy.');
    }
  };

  const handleUpdateProviders = async (nextProviders: ModelProviderProfile[]) => {
    setProviders(nextProviders);
    try {
      await artexApi.saveProviders(nextProviders);
    } catch (err) {
      handleApiError(err, 'Failed to update provider list.');
    }
  };

  const handleUpdateRouting = async (nextRouting: RoleRouting) => {
    setRouting(nextRouting);
    try {
      await artexApi.saveRouting(nextRouting);
      notify('Updated agent role model routing');
    } catch (err) {
      handleApiError(err, 'Failed to update model routing.');
    }
  };

  const handleSaveIntegrations = async (
    patch: Partial<SystemIntegrations>,
    toastMessage?: string,
  ) => {
    const previous = integrations;
    setIntegrations((curr) => ({ ...curr, ...patch }));
    try {
      const res = await artexApi.saveIntegrations(patch);
      setIntegrations(res.integrations);
      if (toastMessage) notify(toastMessage);
    } catch (err) {
      setIntegrations(previous);
      handleApiError(err, 'Failed to save integration setting.');
    }
  };

  const handleRunAssetSync = async (id: string, name: string) => {
    try {
      const res = await artexApi.runAssetSync(id);
      applyServerState(res.state);
      notify(`Synced "${name}" into Shared Asset Graph`);
    } catch (err) {
      handleApiError(err, `Failed to run "${name}".`);
    }
  };

  const handleTestChatbot = async (id: string, name: string) => {
    try {
      const res = await artexApi.testChatbot(id);
      applyServerState(res.state);
      notify(`Sent test alert via ${name}`);
    } catch (err) {
      handleApiError(err, `Failed to test ${name}.`);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await artexApi.markAllNotificationsRead();
      setNotifications(res.notifications);
    } catch (err) {
      handleApiError(err, 'Failed to mark notifications read.');
    }
  };

  const handleOpenNotification = async (notif: GuardrailNotification) => {
    if (notif.approvalId) {
      setActiveApprovalDrawerId(notif.approvalId);
      setNotifPanelOpen(false);
    }
    if (!notif.read) {
      try {
        const res = await artexApi.markNotificationRead(notif.id);
        setNotifications(res.notifications);
      } catch {
        // Ignore non-blocking read toggle error
      }
    }
  };

  const handleOpenAssetInGraph = (assetId: string) => {
    setSelectedAssetId(assetId);
    setActiveSection('assets');
  };

  // Scope-filtered datasets driven by sidebar company/target switcher
  const scopedGoals = useMemo(
    () =>
      companyScope === 'all'
        ? goals
        : goals.filter((g) => matchesScope(`${g.target} ${g.title} ${g.objective}`, companyScope)),
    [goals, companyScope],
  );

  const scopedGoalIds = useMemo(() => new Set(scopedGoals.map((g) => g.id)), [scopedGoals]);

  const scopedFindings = useMemo(
    () =>
      companyScope === 'all'
        ? findings
        : findings.filter(
            (f) =>
              scopedGoalIds.has(f.goalId) ||
              matchesScope(`${f.endpoint} ${f.title}`, companyScope),
          ),
    [findings, companyScope, scopedGoalIds],
  );

  const scopedApprovals = useMemo(
    () =>
      companyScope === 'all'
        ? approvals
        : approvals.filter(
            (a) =>
              scopedGoalIds.has(a.goalId) ||
              matchesScope(`${a.targetHost} ${a.intent} ${a.argv.join(' ')}`, companyScope),
          ),
    [approvals, companyScope, scopedGoalIds],
  );

  const scopedActivity = useMemo(
    () =>
      companyScope === 'all'
        ? activity
        : activity.filter(
            (e) =>
              scopedGoalIds.has(e.goalId) ||
              matchesScope(`${e.summary} ${e.detail} ${e.command ?? ''}`, companyScope),
          ),
    [activity, companyScope, scopedGoalIds],
  );

  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const pendingApprovalsCount = pendingApprovals.length;
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const urgentPending = pendingApprovals[0] ?? null;
  const showUrgentBanner =
    integrations.notificationChannels.inApp &&
    Boolean(urgentPending) &&
    dismissedBannerId !== urgentPending?.id &&
    activeSection !== 'approval_records';

  const activeDrawerRequest = activeApprovalDrawerId
    ? approvals.find((a) => a.id === activeApprovalDrawerId) ?? null
    : null;

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#0B0F17]">
        <div
          className="h-7 w-7 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-blue-700 dark:border-t-blue-400 animate-spin"
          aria-label="Checking authentication status"
        />
      </div>
    );
  }

  if (needsAuth || !user) {
    return (
      <AuthGate
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
      />
    );
  }

  const scopeLabel = SCOPE_LABELS[companyScope];

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        companyScope={companyScope}
        onChangeCompanyScope={setCompanyScope}
        pendingApprovalsCount={pendingApprovalsCount}
        unreadNotificationsCount={unreadNotificationsCount}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        user={user}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean top bar */}
        <header className="h-14 sticky top-0 z-30 bg-white/95 dark:bg-[#0F1520]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 truncate">
                {scopeLabel}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Real-time Notification Center */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifPanelOpen((v) => !v)}
                aria-label="Open guardrail notifications"
                className="relative p-2 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-600 text-white font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {notifPanelOpen && (
                <div className="fixed sm:absolute right-4 sm:right-0 top-14 sm:top-11 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Guardrail Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`px-4 py-3 space-y-1 text-xs ${
                          n.read
                            ? 'bg-white dark:bg-[#111827]'
                            : 'bg-amber-50/40 dark:bg-amber-950/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">{n.timestamp}</span>
                          <span
                            className={`font-medium capitalize ${
                              n.severity === 'critical'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {n.severity}
                          </span>
                        </div>
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {n.title}
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 leading-snug">
                          {n.message}
                        </p>
                        {n.approvalId && (
                          <button
                            type="button"
                            onClick={() => void handleOpenNotification(n)}
                            className="pt-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            Review &amp; decide ({n.approvalId})
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {activeSection !== 'chat' && (
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                aria-label="Open AI Operator Assistant"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                <span className="hidden md:inline">AI Assistant</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void advanceLoopStep()}
              title="Run one planner-worker loop step"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <StepForward className="h-3.5 w-3.5" />
              Step Loop
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRunning((r) => !r);
                notify(isRunning ? 'Closed-loop stream paused' : 'Closed-loop stream resumed');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isRunning ? 'Pause Loop' : 'Resume Loop'}</span>
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              New Objective
            </button>
          </div>
        </header>

        {/* Real-time Safety Guardrail Paused Banner */}
        {showUrgentBanner && urgentPending && (
          <div className="bg-amber-50 dark:bg-amber-950/35 border-b border-amber-200 dark:border-amber-900/70 px-4 sm:px-8 py-3">
            <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 text-xs min-w-0">
                <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                <div className="min-w-0">
                  <span className="font-semibold text-amber-900 dark:text-amber-200">
                    Execution paused ({urgentPending.id} · {urgentPending.workerId})
                  </span>
                  <span className="text-amber-800 dark:text-amber-300/90 ml-2">
                    Risk {urgentPending.riskScore}/100 on{' '}
                    <span className="font-mono">{urgentPending.targetHost}</span> —{' '}
                    {urgentPending.intent}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveApprovalDrawerId(urgentPending.id)}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 dark:text-slate-950 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  Review &amp; Decide
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedBannerId(urgentPending.id)}
                  aria-label="Dismiss alert banner"
                  className="p-1.5 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {isLoadingState && goals.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <div className="h-6 w-6 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-blue-700 dark:border-t-blue-400 animate-spin" />
              <span>Loading engagement state from server...</span>
            </div>
          ) : loadError && goals.length === 0 ? (
            <div className="max-w-lg mx-auto my-16 bg-white dark:bg-[#111827] border border-red-200 dark:border-red-900/70 rounded-lg p-6 text-center space-y-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Could not connect to the ARTEX server
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadBackendState()}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              {/* Functions (11 routes) */}
              {activeSection === 'dashboard' && (
                <OverviewView
                  goals={scopedGoals}
                  workers={workers}
                  activity={scopedActivity}
                  approvals={scopedApprovals}
                  findings={scopedFindings}
                  budgets={policy.budgets}
                  isRunning={isRunning}
                  onApproveAction={(id, mode) => void handleApprovalDecision(id, mode)}
                  onInspectApproval={(req) => setActiveApprovalDrawerId(req.id)}
                  onNavigate={setActiveSection}
                  onOpenAssetInGraph={handleOpenAssetInGraph}
                />
              )}

              {activeSection === 'chat' && (
                <ChatView
                  companyScopeLabel={scopeLabel}
                  onNotify={notify}
                  onOpenSection={setActiveSection}
                />
              )}

              {activeSection === 'tasks' && (
                <TasksView
                  goals={scopedGoals}
                  findings={scopedFindings}
                  selectedAssetId={selectedAssetId}
                  darkMode={darkMode}
                  onSelectAsset={setSelectedAssetId}
                  onVerifyFinding={(id) => void handleVerifyFinding(id)}
                  onOpenFindings={() => setActiveSection('findings')}
                  onNewObjective={() => setModalOpen(true)}
                />
              )}

              {activeSection === 'findings' && (
                <FindingsView
                  findings={scopedFindings}
                  onVerifyFinding={(id) => void handleVerifyFinding(id)}
                  onOpenAssetInGraph={handleOpenAssetInGraph}
                  onAskAssistant={askAssistant}
                  onNotify={notify}
                />
              )}

              {activeSection === 'traffic' && (
                <TrafficView findings={scopedFindings} onNotify={notify} />
              )}

              {activeSection === 'browser' && (
                <BrowserView
                  findings={scopedFindings}
                  onOpenTraffic={() => setActiveSection('traffic')}
                />
              )}

              {activeSection === 'tool_execution' && (
                <ToolExecutionView
                  activity={scopedActivity}
                  approvals={scopedApprovals}
                  workers={workers}
                  onInspectApproval={(req) => setActiveApprovalDrawerId(req.id)}
                />
              )}

              {activeSection === 'llm_recording' && (
                <LlmRecordingView
                  activity={scopedActivity}
                  providers={providers}
                  routing={routing}
                />
              )}

              {activeSection === 'assets' && (
                <AssetsView
                  selectedAssetId={selectedAssetId}
                  findings={scopedFindings}
                  darkMode={darkMode}
                  onSelectAsset={setSelectedAssetId}
                  onVerifyFinding={(id) => void handleVerifyFinding(id)}
                  onOpenFindings={() => setActiveSection('findings')}
                />
              )}

              {activeSection === 'asset_sync' && (
                <AssetSyncView
                  connectors={integrations.assetSync}
                  onToggleConnector={(id, enabled) => {
                    const next = integrations.assetSync.map((c) =>
                      c.id === id ? { ...c, enabled } : c,
                    );
                    void handleSaveIntegrations(
                      { assetSync: next },
                      `Connector ${enabled ? 'enabled' : 'disabled'}`,
                    );
                  }}
                  onRunSync={(id, name) => void handleRunAssetSync(id, name)}
                />
              )}

              {activeSection === 'workspace' && (
                <WorkspaceView
                  companyScopeLabel={scopeLabel}
                  goals={scopedGoals}
                  findings={scopedFindings}
                  approvals={scopedApprovals}
                  policy={policy}
                  onNotify={notify}
                />
              )}

              {/* System (12 routes) */}
              {activeSection === 'llm' && (
                <ProvidersView
                  providers={providers}
                  routing={routing}
                  onUpdateProviders={(next) => void handleUpdateProviders(next)}
                  onUpdateRouting={(next) => void handleUpdateRouting(next)}
                />
              )}

              {activeSection === 'agent' && (
                <AgentConfigView
                  workers={workers}
                  isRunning={isRunning}
                  onToggleLoop={() => {
                    setIsRunning((r) => !r);
                    notify(isRunning ? 'Closed-loop stream paused' : 'Closed-loop stream resumed');
                  }}
                  onStepLoop={() => void advanceLoopStep()}
                />
              )}

              {activeSection === 'mcp' && (
                <McpView
                  servers={integrations.mcpServers}
                  onToggleServer={(id, name, enabled) => {
                    const next = integrations.mcpServers.map((s) =>
                      s.id === id ? { ...s, enabled } : s,
                    );
                    void handleSaveIntegrations(
                      { mcpServers: next },
                      `${enabled ? 'Enabled' : 'Disabled'} ${name}`,
                    );
                  }}
                />
              )}

              {activeSection === 'skill' && (
                <SkillView
                  skills={integrations.skills}
                  onToggleSkill={(id, name, enabled) => {
                    const next = integrations.skills.map((s) =>
                      s.id === id ? { ...s, enabled } : s,
                    );
                    void handleSaveIntegrations(
                      { skills: next },
                      `${enabled ? 'Enabled' : 'Disabled'} skill "${name}"`,
                    );
                  }}
                />
              )}

              {activeSection === 'tools' && (
                <ToolsView policy={policy} onNavigate={setActiveSection} />
              )}

              {activeSection === 'notifications' && (
                <NotificationsView
                  notifications={notifications}
                  channels={integrations.notificationChannels}
                  onUpdateChannels={(next, label) =>
                    void handleSaveIntegrations({ notificationChannels: next }, label)
                  }
                  onMarkAllRead={() => void handleMarkAllRead()}
                  onOpenNotification={(n) => void handleOpenNotification(n)}
                />
              )}

              {activeSection === 'chatbot' && (
                <ChatbotView
                  bots={integrations.chatbots}
                  onToggleBot={(id, name, enabled) => {
                    const next = integrations.chatbots.map((b) =>
                      b.id === id ? { ...b, enabled } : b,
                    );
                    void handleSaveIntegrations(
                      { chatbots: next },
                      `${enabled ? 'Connected' : 'Paused'} ${name}`,
                    );
                  }}
                  onTestBot={(id, name) => void handleTestChatbot(id, name)}
                />
              )}

              {activeSection === 'interception_rules' && (
                <SafetyRulesView
                  policy={policy}
                  onUpdatePolicy={(next) => void handleUpdatePolicy(next)}
                  onResetPolicy={() => void handleResetPolicy()}
                  onNotify={notify}
                  initialTab="argv"
                  heading="Interception Rules"
                />
              )}

              {activeSection === 'asset_interception' && (
                <SafetyRulesView
                  policy={policy}
                  onUpdatePolicy={(next) => void handleUpdatePolicy(next)}
                  onResetPolicy={() => void handleResetPolicy()}
                  onNotify={notify}
                  initialTab="scope"
                  heading="Asset Interception"
                />
              )}

              {activeSection === 'approval_records' && (
                <ApprovalsView
                  approvals={scopedApprovals}
                  onInspect={(req) => setActiveApprovalDrawerId(req.id)}
                  onSimulateTrigger={() => void triggerGuardrailEvent()}
                  onDecide={(id, decision) => void handleApprovalDecision(id, decision)}
                />
              )}

              {activeSection === 'logs' && (
                <LogsView
                  activity={scopedActivity}
                  approvals={scopedApprovals}
                  onNotify={notify}
                />
              )}

              {activeSection === 'system_settings' && (
                <SystemSettingsView
                  darkMode={darkMode}
                  onToggleTheme={() => setDarkMode((d) => !d)}
                  policy={policy}
                  onUpdatePolicy={(next) => void handleUpdatePolicy(next)}
                  onResetPolicy={() => void handleResetPolicy()}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      <GuardrailAlertDrawer
        request={activeDrawerRequest}
        policy={policy}
        onClose={() => setActiveApprovalDrawerId(null)}
        onAskAssistant={askAssistant}
        onDecide={(id, decision, opts) => void handleApprovalDecision(id, decision, opts)}
      />

      <AssistantPanel
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        queuedPrompt={queuedPrompt}
        onConsumeQueuedPrompt={() => setQueuedPrompt(null)}
        onNotify={notify}
      />

      <NewEngagementModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        policy={policy}
        onCreateGoal={(goal) => void handleCreateGoal(goal)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium shadow-lg border border-slate-800 dark:border-slate-200"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
