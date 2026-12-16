import type {
  ApiKeyRecord,
  AuthUser,
  ContactSubmission,
  CookieConsentState,
  CreditUsageState,
  PlanTier,
  PolicyConfig,
  ProjectItem,
  SavedChatSession,
  ScanResult,
  TelemetryLogEntry,
  ThemeMode,
} from './types';

export const FREE_DAILY_CREDITS = 1_000_000;

export function estimateTokensForText(text: string): number {
  const normalized = text.trim();
  if (!normalized) return 120;
  return Math.max(120, Math.ceil(normalized.length / 3.2) + 180);
}

const KEYS = {
  USERS: 'fc_users_v2',
  SESSION: 'fc_session_v2',
  LOGS: 'fc_telemetry_logs_v2',
  PROJECTS: 'fc_projects_v2',
  API_KEYS: 'fc_api_keys_v2',
  POLICIES: 'fc_policies_v2',
  THEME: 'fc_theme_v1',
  LOGO: 'fc_custom_logo_v1',
  COOKIE: 'fc_cookie_consent_v1',
  PLAN: 'fc_plan_tier_v1',
  CREDITS: 'fc_token_usage_v2',
  PAYMENT_RECEIPT: 'fc_payment_receipt_v1',
  CHATS: 'fc_saved_chats_v1',
  CONTACTS: 'fc_contact_messages_v1',
  COMMUNITY_RATING: 'fc_community_rating_v1',
  OTP_PENDING: 'fc_otp_pending_v1',
};

interface StoredUser extends AuthUser {
  passwordHash: string;
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`fc_salt_2026_${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `fallback_${password}`;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

// Theme & Logo
export function getStoredTheme(): ThemeMode {
  const saved = localStorage.getItem(KEYS.THEME);
  return saved === 'light' || saved === 'dark' ? saved : 'dark';
}

export function setStoredTheme(mode: ThemeMode): void {
  localStorage.setItem(KEYS.THEME, mode);
}

export function getCustomLogo(): string | null {
  return localStorage.getItem(KEYS.LOGO);
}

export function saveCustomLogo(dataUrl: string | null): void {
  if (!dataUrl) {
    localStorage.removeItem(KEYS.LOGO);
  } else {
    localStorage.setItem(KEYS.LOGO, dataUrl);
  }
  window.dispatchEvent(new CustomEvent('fc-logo-updated'));
}

// Cookie Consent
export function getCookieConsent(): CookieConsentState | null {
  return safeParse<CookieConsentState | null>(localStorage.getItem(KEYS.COOKIE), null);
}

export function saveCookieConsent(state: Omit<CookieConsentState, 'updatedAt' | 'decided'>): CookieConsentState {
  const next: CookieConsentState = {
    ...state,
    decided: true,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(KEYS.COOKIE, JSON.stringify(next));
  return next;
}

export function clearCookieConsent(): void {
  localStorage.removeItem(KEYS.COOKIE);
}

// Plan & API Credits
export function getPlanTier(): PlanTier {
  return localStorage.getItem(KEYS.PLAN) === 'plus' ? 'plus' : 'free';
}

export function setPlanTier(plan: PlanTier): void {
  localStorage.setItem(KEYS.PLAN, plan);
  window.dispatchEvent(new CustomEvent('fc-plan-updated'));
}

export interface PaymentReceipt {
  id: string;
  plan: 'plus_monthly' | 'plus_annual';
  amountUsd: number;
  method: string;
  email: string;
  createdAt: string;
}

export function savePaymentReceipt(receipt: PaymentReceipt): void {
  localStorage.setItem(KEYS.PAYMENT_RECEIPT, JSON.stringify(receipt));
}

export function getLastPaymentReceipt(): PaymentReceipt | null {
  return safeParse<PaymentReceipt | null>(localStorage.getItem(KEYS.PAYMENT_RECEIPT), null);
}

export function getCreditUsage(): CreditUsageState {
  const plan = getPlanTier();
  const today = todayIsoDate();
  const stored = safeParse<{ usedToday: number; resetDate: string } | null>(
    localStorage.getItem(KEYS.CREDITS),
    null
  );
  const usedToday = stored ? stored.usedToday : 0;
  return {
    plan,
    usedToday,
    dailyLimit: FREE_DAILY_CREDITS,
    resetDate: stored?.resetDate ?? today,
  };
}

export function consumeCredit(cost = 250): { allowed: boolean; usage: CreditUsageState } {
  const current = getCreditUsage();
  if (current.plan === 'plus') {
    const nextUsed = current.usedToday + cost;
    localStorage.setItem(
      KEYS.CREDITS,
      JSON.stringify({ usedToday: nextUsed, resetDate: current.resetDate })
    );
    const usage = { ...current, usedToday: nextUsed };
    window.dispatchEvent(new CustomEvent('fc-credits-updated'));
    return { allowed: true, usage };
  }

  if (current.usedToday + cost > current.dailyLimit) {
    return { allowed: false, usage: current };
  }

  const nextUsed = current.usedToday + cost;
  localStorage.setItem(
    KEYS.CREDITS,
    JSON.stringify({ usedToday: nextUsed, resetDate: current.resetDate })
  );
  const usage = { ...current, usedToday: nextUsed };
  window.dispatchEvent(new CustomEvent('fc-credits-updated'));
  return { allowed: true, usage };
}

// Auth (Zero Demo Accounts)
export function getCurrentUser(): AuthUser | null {
  return safeParse<AuthUser | null>(localStorage.getItem(KEYS.SESSION), null);
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  organization?: string;
}): Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }> {
  const email = input.email.trim().toLowerCase();
  const users = safeParse<StoredUser[]>(localStorage.getItem(KEYS.USERS), []);
  if (users.some((u) => u.email === email)) {
    return { ok: false, error: 'An account with this email already exists.' };
  }

  const passwordHash = await hashPassword(input.password);
  const user: StoredUser = {
    id: `usr_${Date.now().toString(36)}`,
    name: input.name.trim(),
    email,
    organization: input.organization?.trim() || 'Personal Workspace',
    role: 'Security Lead',
    createdAt: new Date().toISOString(),
    passwordHash,
  };

  localStorage.setItem(KEYS.USERS, JSON.stringify([...users, user]));
  const publicUser: AuthUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    organization: user.organization,
    role: user.role,
    createdAt: user.createdAt,
  };
  localStorage.setItem(KEYS.SESSION, JSON.stringify(publicUser));
  return { ok: true, user: publicUser };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }> {
  const email = input.email.trim().toLowerCase();
  const users = safeParse<StoredUser[]>(localStorage.getItem(KEYS.USERS), []);
  const found = users.find((u) => u.email === email);
  if (!found) {
    return { ok: false, error: 'Invalid email or password.' };
  }

  const passwordHash = await hashPassword(input.password);
  if (found.passwordHash !== passwordHash) {
    return { ok: false, error: 'Invalid email or password.' };
  }

  const publicUser: AuthUser = {
    id: found.id,
    name: found.name,
    email: found.email,
    organization: found.organization,
    role: found.role,
    avatarNote: found.avatarNote,
    createdAt: found.createdAt,
  };
  localStorage.setItem(KEYS.SESSION, JSON.stringify(publicUser));
  return { ok: true, user: publicUser };
}

export async function resetUserPassword(email: string, newPassword: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  const users = safeParse<StoredUser[]>(localStorage.getItem(KEYS.USERS), []);
  const idx = users.findIndex((u) => u.email === normalized);
  if (idx === -1) return false;
  users[idx].passwordHash = await hashPassword(newPassword);
  localStorage.setItem(KEYS.USERS, JSON.stringify(users));
  return true;
}

export function logoutUser(): void {
  localStorage.removeItem(KEYS.SESSION);
}

export function updateUserProfile(
  updates: Partial<Pick<AuthUser, 'name' | 'organization' | 'role' | 'avatarNote'>>
): AuthUser | null {
  const current = getCurrentUser();
  if (!current) return null;
  const updated = { ...current, ...updates };
  localStorage.setItem(KEYS.SESSION, JSON.stringify(updated));

  const users = safeParse<StoredUser[]>(localStorage.getItem(KEYS.USERS), []);
  const nextUsers = users.map((u) =>
    u.id === current.id ? { ...u, ...updates } : u
  );
  localStorage.setItem(KEYS.USERS, JSON.stringify(nextUsers));
  return updated;
}

// OTP Verification State (Local browser code for signup / reset)
export function issueOtpForEmail(email: string): string {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  localStorage.setItem(
    KEYS.OTP_PENDING,
    JSON.stringify({ email: email.trim().toLowerCase(), code, issuedAt: Date.now() })
  );
  return code;
}

export function validateIssuedOtp(email: string, attempt: string): boolean {
  const pending = safeParse<{ email: string; code: string; issuedAt: number } | null>(
    localStorage.getItem(KEYS.OTP_PENDING),
    null
  );
  if (!pending) return false;
  return pending.email === email.trim().toLowerCase() && pending.code === attempt.trim();
}

// Telemetry Logs (Starts empty — zero demo records)
export function getTelemetryLogs(): TelemetryLogEntry[] {
  return safeParse<TelemetryLogEntry[]>(localStorage.getItem(KEYS.LOGS), []);
}

export function recordScanTelemetry(
  scan: ScanResult,
  source: TelemetryLogEntry['source'],
  projectId = 'workspace_default',
  environment: TelemetryLogEntry['environment'] = 'production'
): TelemetryLogEntry[] {
  const current = getTelemetryLogs();
  const entry: TelemetryLogEntry = {
    id: scan.id,
    timestamp: scan.timestamp,
    projectId,
    environment,
    verdict: scan.verdict,
    action: scan.action,
    riskScore: scan.riskScore,
    category: scan.category,
    latencyMs: scan.latencyMs,
    source,
  };
  const next = [entry, ...current].slice(0, 120);
  localStorage.setItem(KEYS.LOGS, JSON.stringify(next));
  return next;
}

// Projects (Starts empty — zero demo records)
export function getProjects(): ProjectItem[] {
  return safeParse<ProjectItem[]>(localStorage.getItem(KEYS.PROJECTS), []);
}

export function saveProjects(projects: ProjectItem[]): void {
  localStorage.setItem(KEYS.PROJECTS, JSON.stringify(projects));
}

// API Keys (Starts empty — zero demo keys)
export function getApiKeys(): ApiKeyRecord[] {
  return safeParse<ApiKeyRecord[]>(localStorage.getItem(KEYS.API_KEYS), []);
}

export function saveApiKeys(keys: ApiKeyRecord[]): void {
  localStorage.setItem(KEYS.API_KEYS, JSON.stringify(keys));
}

export function generateSecretKeyString(env: 'production' | 'staging' | 'development'): {
  fullSecret: string;
  maskedKey: string;
} {
  const prefix = env === 'production' ? 'fc_live_' : env === 'staging' ? 'fc_stg_' : 'fc_dev_';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let body = '';
  for (let i = 0; i < 28; i++) {
    body += chars[Math.floor(Math.random() * chars.length)];
  }
  const fullSecret = `${prefix}${body}`;
  const maskedKey = `${prefix}••••••••••••${body.slice(-4)}`;
  return { fullSecret, maskedKey };
}

// Policies (Starts empty — user configures policies)
export function getPolicies(): PolicyConfig[] {
  return safeParse<PolicyConfig[]>(localStorage.getItem(KEYS.POLICIES), []);
}

export function savePolicies(policies: PolicyConfig[]): void {
  localStorage.setItem(KEYS.POLICIES, JSON.stringify(policies));
}

// Assistant Saved Chats (Stored locally; can be loaded, shared, or shredded)
export function getSavedChats(): SavedChatSession[] {
  return safeParse<SavedChatSession[]>(localStorage.getItem(KEYS.CHATS), []);
}

export function saveChatSession(session: SavedChatSession): SavedChatSession[] {
  const current = getSavedChats();
  const exists = current.some((c) => c.id === session.id);
  const next = exists
    ? current.map((c) => (c.id === session.id ? session : c))
    : [session, ...current];
  localStorage.setItem(KEYS.CHATS, JSON.stringify(next.slice(0, 24)));
  return next.slice(0, 24);
}

export function deleteSavedChat(id: string): SavedChatSession[] {
  const next = getSavedChats().filter((c) => c.id !== id);
  localStorage.setItem(KEYS.CHATS, JSON.stringify(next));
  return next;
}

// Contact Submissions
export function saveContactSubmission(input: Omit<ContactSubmission, 'id' | 'createdAt'>): ContactSubmission {
  const current = safeParse<ContactSubmission[]>(localStorage.getItem(KEYS.CONTACTS), []);
  const entry: ContactSubmission = {
    ...input,
    id: `msg_${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
  };
  localStorage.setItem(KEYS.CONTACTS, JSON.stringify([entry, ...current].slice(0, 20)));
  return entry;
}

// Community Rating
export function getStoredRating(): number {
  const val = Number(localStorage.getItem(KEYS.COMMUNITY_RATING) || '0');
  return Number.isFinite(val) ? val : 0;
}

export function setStoredRating(val: number): void {
  localStorage.setItem(KEYS.COMMUNITY_RATING, String(val));
}

// Clear Workspace Data (Keep user account)
export function clearWorkspaceData(): void {
  localStorage.removeItem(KEYS.LOGS);
  localStorage.removeItem(KEYS.PROJECTS);
  localStorage.removeItem(KEYS.API_KEYS);
  localStorage.removeItem(KEYS.POLICIES);
  localStorage.removeItem(KEYS.CHATS);
  localStorage.removeItem(KEYS.CREDITS);
}
