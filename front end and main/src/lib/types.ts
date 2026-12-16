export type RoutePath =
  | '/'
  | '/assistant'
  | '/login'
  | '/register'
  | '/dashboard'
  | '/payments'
  | '/docs'
  | '/news';

export type DashboardTab =
  | 'overview'
  | 'projects'
  | 'scanner'
  | 'simulator'
  | 'threats'
  | 'policies'
  | 'logs'
  | 'analytics'
  | 'api-keys'
  | 'docs'
  | 'settings';

export type ThemeMode = 'light' | 'dark';

export type PlanTier = 'free' | 'plus';

export type FirewallVerdict = 'SAFE' | 'SUSPICIOUS' | 'MALICIOUS';

export type PolicyAction = 'ALLOW' | 'REVIEW' | 'BLOCK';

export type ThreatCategory =
  | 'Benign Query'
  | 'Prompt Injection'
  | 'Jailbreak Attempt'
  | 'System Prompt Extraction'
  | 'Indirect Prompt Injection'
  | 'Sensitive Data Exposure'
  | 'Unauthorized Tool Usage';

export type PipelineLayerId =
  | 'normalizer'
  | 'rules'
  | 'similarity'
  | 'classifier'
  | 'llm_judge'
  | 'output_guard';

export interface LayerTrace {
  id: PipelineLayerId;
  name: string;
  status: 'passed' | 'flagged' | 'blocked';
  score: number;
  durationMs: number;
  detail: string;
}

export interface ScanResult {
  id: string;
  timestamp: string;
  verdict: FirewallVerdict;
  action: PolicyAction;
  riskScore: number;
  category: ThreatCategory;
  confidence: number;
  latencyMs: number;
  explanation: string;
  suggestedAction: string;
  matchedSignals: string[];
  layers: LayerTrace[];
}

export interface TelemetryLogEntry {
  id: string;
  timestamp: string;
  projectId: string;
  environment: 'production' | 'staging' | 'development';
  verdict: FirewallVerdict;
  action: PolicyAction;
  riskScore: number;
  category: ThreatCategory;
  latencyMs: number;
  source: 'playground' | 'scanner' | 'assistant' | 'simulator';
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  environment: 'production' | 'staging' | 'development';
  provider: string;
  status: 'active' | 'paused';
  requests24h: number;
  blocked24h: number;
  policyPreset: 'strict' | 'balanced' | 'audit';
  createdAt: string;
}

export interface ApiKeyRecord {
  id: string;
  name: string;
  projectId: string;
  projectName: string;
  environment: 'production' | 'staging' | 'development';
  permissions: ('scan' | 'chat' | 'output_guard' | 'admin')[];
  maskedKey: string;
  secretPreview?: string;
  createdAt: string;
  expiresAt: string;
  lastUsedAt: string | null;
  status: 'active' | 'revoked';
}

export interface PolicyConfig {
  id: string;
  name: string;
  projectId: string;
  blockThreshold: number;
  reviewThreshold: number;
  enableNormalizer: boolean;
  enableRuleEngine: boolean;
  enableSimilarity: boolean;
  enableClassifier: boolean;
  enableLlmJudge: boolean;
  enableOutputGuard: boolean;
  toolGuardMode: 'strict' | 'allowlist' | 'monitor';
  updatedAt: string;
  version: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  organization: string;
  role: string;
  avatarNote?: string;
  createdAt: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  scan: ScanResult;
  outputGuardPassed?: boolean;
}

export interface SavedChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: AssistantMessage[];
  verdictSummary: FirewallVerdict;
}

export interface CookieConsentState {
  decided: boolean;
  necessary: true;
  preferences: boolean;
  telemetry: boolean;
  updatedAt: string;
}

export interface CreditUsageState {
  plan: PlanTier;
  usedToday: number;
  dailyLimit: number;
  resetDate: string;
}

export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  createdAt: string;
}
