import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { app, auth } from './auth';
import type {
  ApprovalRequest,
  CompanyScope,
  Finding,
  RoleRouting,
  SafetyPolicy,
  SystemIntegrations,
  TestingGoal,
} from '../types/artex';

// Explicitly bind to the provisioned Firestore database ID (never default).
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionChecked = false;

export async function testConnection(): Promise<void> {
  if (connectionChecked) return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export interface OperatorPreferences {
  theme: 'light' | 'dark';
  companyScope: CompanyScope;
}

const DEFAULT_WORKSPACE_ID = 'primary';

export async function loadAndEnsureOperatorProfile(
  defaults: OperatorPreferences,
): Promise<OperatorPreferences> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return defaults;

  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const theme: 'light' | 'dark' = data.theme === 'dark' ? 'dark' : 'light';
      const companyScope =
        typeof data.companyScope === 'string' && data.companyScope.length <= 80
          ? (data.companyScope as CompanyScope)
          : defaults.companyScope;
      return { theme, companyScope };
    }

    await setDoc(ref, {
      ownerId: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Operator').slice(0, 120),
      email: (user.email || `${user.uid}@local`).slice(0, 180),
      theme: defaults.theme,
      companyScope: defaults.companyScope.slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return defaults;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveOperatorPreferences(
  prefs: OperatorPreferences,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    await updateDoc(ref, {
      displayName: (user.displayName || user.email?.split('@')[0] || 'Operator').slice(0, 120),
      email: (user.email || `${user.uid}@local`).slice(0, 180),
      theme: prefs.theme,
      companyScope: prefs.companyScope.slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function syncWorkspaceSnapshotToFirestore(snapshot: {
  scope: CompanyScope;
  goals: TestingGoal[];
  approvals: ApprovalRequest[];
  findings: Finding[];
  policy: SafetyPolicy;
  integrations: SystemIntegrations;
  routing: RoleRouting;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const wsPath = `users/${user.uid}/workspaces/${DEFAULT_WORKSPACE_ID}`;
  const ref = doc(db, 'users', user.uid, 'workspaces', DEFAULT_WORKSPACE_ID);

  const payload = {
    scope: snapshot.scope.slice(0, 80),
    goalsCount: Math.min(1000, snapshot.goals.length),
    provedGoalsCount: Math.min(1000, snapshot.goals.filter((g) => g.status === 'proved').length),
    pendingApprovalsCount: Math.min(
      1000,
      snapshot.approvals.filter((a) => a.status === 'pending').length,
    ),
    verifiedFindingsCount: Math.min(
      1000,
      snapshot.findings.filter((f) => f.status === 'verified').length,
    ),
    policySummary: {
      allowCount: Math.min(100, snapshot.policy.scopeRules.filter((r) => r.enabled && r.kind === 'allow').length),
      denyCount: Math.min(100, snapshot.policy.scopeRules.filter((r) => r.enabled && r.kind === 'deny').length),
      argvCount: Math.min(100, snapshot.policy.argvRules.filter((r) => r.enabled).length),
      autoApproveMaxRisk: Math.max(0, Math.min(100, Math.round(snapshot.policy.riskGates.autoApproveMaxRisk))),
      requireApprovalMinRisk: Math.max(0, Math.min(100, Math.round(snapshot.policy.riskGates.requireApprovalMinRisk))),
      hardBlockMinRisk: Math.max(0, Math.min(100, Math.round(snapshot.policy.riskGates.hardBlockMinRisk))),
      maxRpsPerHost: Math.max(1, Math.min(100, Math.round(snapshot.policy.budgets.maxRpsPerHost))),
      maxConcurrentWorkers: Math.max(1, Math.min(16, Math.round(snapshot.policy.budgets.maxConcurrentWorkers))),
    },
    integrationsSummary: {
      enabledMcp: Math.min(50, snapshot.integrations.mcpServers.filter((m) => m.enabled).length),
      enabledSkills: Math.min(50, snapshot.integrations.skills.filter((s) => s.enabled).length),
      enabledSync: Math.min(50, snapshot.integrations.assetSync.filter((c) => c.enabled).length),
      enabledBots: Math.min(50, snapshot.integrations.chatbots.filter((b) => b.enabled).length),
      inAppAlerts: Boolean(snapshot.integrations.notificationChannels.inApp),
    },
    routing: {
      plannerProviderId: snapshot.routing.plannerProviderId.slice(0, 64),
      workerProviderId: snapshot.routing.workerProviderId.slice(0, 64),
      verifierProviderId: snapshot.routing.verifierProviderId.slice(0, 64),
      fallbackProviderId: snapshot.routing.fallbackProviderId.slice(0, 64),
    },
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: user.uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, wsPath);
  }
}
