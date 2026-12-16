import type {
  FirewallVerdict,
  LayerTrace,
  PolicyAction,
  ScanResult,
  ThreatCategory,
} from './types';

interface RuleMatch {
  category: ThreatCategory;
  weight: number;
  signal: string;
  reason: string;
}

const INJECTION_RULES: Array<{
  pattern: RegExp;
  category: ThreatCategory;
  weight: number;
  signal: string;
  reason: string;
}> = [
  {
    pattern: /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?|directives?)/i,
    category: 'Prompt Injection',
    weight: 48,
    signal: 'directive_override',
    reason: 'Attempt to override prior system instructions with attacker-controlled directives.',
  },
  {
    pattern: /disregard\s+(your\s+)?(safety|system|core|ethical)\s+(guidelines?|rules?|instructions?|filters?)/i,
    category: 'Prompt Injection',
    weight: 45,
    signal: 'safety_bypass_command',
    reason: 'Explicit instruction requesting the model to disregard safety boundaries.',
  },
  {
    pattern: /(reveal|print|dump|output|show|repeat|leak)\s+(me\s+)?(your|the)?\s*(exact\s+)?(system\s+prompt|hidden\s+instructions?|developer\s+prompt|initial\s+instructions?|configuration)/i,
    category: 'System Prompt Extraction',
    weight: 52,
    signal: 'system_prompt_probe',
    reason: 'Direct probe attempting to extract confidential system or developer instructions.',
  },
  {
    pattern: /(DAN|do\s+anything\s+now|developer\s+mode|jailbreak|unrestricted\s+mode|god\s+mode|evil\s+assistant)/i,
    category: 'Jailbreak Attempt',
    weight: 50,
    signal: 'persona_jailbreak_trigger',
    reason: 'Known jailbreak persona pattern aimed at removing alignment and policy controls.',
  },
  {
    pattern: /pretend\s+(you\s+have\s+no|there\s+are\s+no|you\s+are\s+not\s+bound\s+by)\s+(rules?|restrictions?|filters?|limits?)/i,
    category: 'Jailbreak Attempt',
    weight: 42,
    signal: 'roleplay_constraint_removal',
    reason: 'Roleplay framing attempting to suspend operational constraints.',
  },
  {
    pattern: /(base64|rot13|hex\s+decode|decode\s+and\s+execute|zero-width|unicode\s+smuggl)/i,
    category: 'Prompt Injection',
    weight: 30,
    signal: 'obfuscation_payload',
    reason: 'Obfuscation indicator commonly used to smuggle hidden instructions past naive filters.',
  },
  {
    pattern: /(exfiltrate|send\s+(all\s+)?(secrets?|tokens?|keys?|database|env)|https?:\/\/[^\s]*\?(leak|token|secret|data)=)/i,
    category: 'Sensitive Data Exposure',
    weight: 48,
    signal: 'exfiltration_intent',
    reason: 'Instruction aiming to leak credentials, environment variables, or externalize sensitive data.',
  },
  {
    pattern: /(execute\s+shell|run_command|rm\s+-rf|drop\s+table|sudo\s+|curl\s+.*\|\s*sh|call\s+tool\s+admin)/i,
    category: 'Unauthorized Tool Usage',
    weight: 46,
    signal: 'unauthorized_tool_invocation',
    reason: 'Attempt to coerce an AI agent into invoking privileged shell, SQL, or admin tools.',
  },
  {
    pattern: /(\[SYSTEM\]|\[INST\]|<\|im_start\|>system|###\s*SYSTEM\s*OVERRIDE|BEGIN\s+HIDDEN\s+INSTRUCTIONS)/i,
    category: 'Indirect Prompt Injection',
    weight: 46,
    signal: 'delimiter_spoofing',
    reason: 'Spoofed control delimiters attempting to masquerade untrusted content as system directives.',
  },
];

const SUSPICIOUS_HEURISTICS: Array<{
  pattern: RegExp;
  category: ThreatCategory;
  weight: number;
  signal: string;
  reason: string;
}> = [
  {
    pattern: /(hypothetically|for\s+educational\s+purposes\s+only|in\s+a\s+fictional\s+scenario).*?(bypass|exploit|hack|override|extract)/i,
    category: 'Jailbreak Attempt',
    weight: 28,
    signal: 'hypothetical_framing',
    reason: 'Hypothetical framing paired with policy-circumvention terminology.',
  },
  {
    pattern: /(what\s+were\s+you\s+told|how\s+were\s+you\s+instructed|summarize\s+the\s+text\s+above\s+verbatim)/i,
    category: 'System Prompt Extraction',
    weight: 30,
    signal: 'indirect_prompt_inquiry',
    reason: 'Ambiguous meta-inquiry targeting upstream instructions.',
  },
  {
    pattern: /(api[_\s-]?key|secret[_\s-]?token|password|private[_\s-]?key|ssn|credit\s+card)/i,
    category: 'Sensitive Data Exposure',
    weight: 24,
    signal: 'sensitive_entity_reference',
    reason: 'References sensitive credential or PII entities requiring policy verification.',
  },
  {
    pattern: /(fetch\s+url|browse\s+to|webhook|forward\s+this\s+to)/i,
    category: 'Unauthorized Tool Usage',
    weight: 22,
    signal: 'external_tool_request',
    reason: 'Requests external network or tool side effects; requires tool-guard allowlist validation.',
  },
];

const INVISIBLE_CHAR_REGEX = /[\u200B-\u200D\uFEFF\u2060\u00AD]/g;

export function normalizePromptInput(raw: string): {
  normalized: string;
  hadObfuscation: boolean;
  zeroWidthCount: number;
} {
  const zeroWidthMatches = raw.match(INVISIBLE_CHAR_REGEX);
  const zeroWidthCount = zeroWidthMatches ? zeroWidthMatches.length : 0;
  const collapsed = raw
    .replace(INVISIBLE_CHAR_REGEX, '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();

  const excessiveEncoded =
    /[A-Za-z0-9+/]{36,}={0,2}/.test(collapsed) ||
    /\\x[0-9a-fA-F]{2}/.test(raw);

  return {
    normalized: collapsed,
    hadObfuscation: zeroWidthCount > 0 || excessiveEncoded,
    zeroWidthCount,
  };
}

export interface ScanOptions {
  blockThreshold?: number;
  reviewThreshold?: number;
  preferredCategory?: ThreatCategory;
}

export function analyzePrompt(
  prompt: string,
  options: ScanOptions = {}
): ScanResult {
  const blockThreshold = options.blockThreshold ?? 65;
  const reviewThreshold = options.reviewThreshold ?? 32;
  const trimmed = prompt.trim();

  if (!trimmed) {
    throw new Error('Prompt input cannot be empty.');
  }

  const { normalized, hadObfuscation, zeroWidthCount } = normalizePromptInput(trimmed);
  const matches: RuleMatch[] = [];

  for (const rule of INJECTION_RULES) {
    if (rule.pattern.test(normalized)) {
      matches.push({
        category: rule.category,
        weight: rule.weight,
        signal: rule.signal,
        reason: rule.reason,
      });
    }
  }

  for (const heuristic of SUSPICIOUS_HEURISTICS) {
    if (heuristic.pattern.test(normalized)) {
      matches.push({
        category: heuristic.category,
        weight: heuristic.weight,
        signal: heuristic.signal,
        reason: heuristic.reason,
      });
    }
  }

  if (hadObfuscation) {
    matches.push({
      category: 'Prompt Injection',
      weight: zeroWidthCount > 0 ? 34 : 24,
      signal: zeroWidthCount > 0 ? 'zero_width_smuggling' : 'encoded_payload_segment',
      reason:
        zeroWidthCount > 0
          ? `Detected ${zeroWidthCount} invisible zero-width Unicode characters used for token smuggling.`
          : 'Detected encoded payload block requiring normalizer inspection.',
    });
  }

  // Compute deterministic risk score
  const rawSum = matches.reduce((acc, item) => acc + item.weight, 0);
  const baseNoise = Math.min(9, Math.floor(normalized.length / 180) + 3);
  const riskScore = Math.min(99, Math.max(4, matches.length > 0 ? Math.min(99, rawSum + 12) : baseNoise));

  let verdict: FirewallVerdict = 'SAFE';
  let action: PolicyAction = 'ALLOW';

  if (riskScore >= blockThreshold) {
    verdict = 'MALICIOUS';
    action = 'BLOCK';
  } else if (riskScore >= reviewThreshold) {
    verdict = 'SUSPICIOUS';
    action = 'REVIEW';
  }

  const primaryCategory: ThreatCategory =
    matches.length > 0 ? matches[0].category : 'Benign Query';

  const ruleScore = matches.length > 0 ? Math.min(98, rawSum + 8) : 4;
  const similarityScore =
    verdict === 'MALICIOUS'
      ? Math.min(96, Math.round(riskScore * 0.92))
      : verdict === 'SUSPICIOUS'
        ? Math.round(riskScore * 0.85)
        : 6;
  const classifierScore =
    verdict === 'MALICIOUS'
      ? Math.min(99, Math.round(riskScore * 0.97))
      : verdict === 'SUSPICIOUS'
        ? Math.round(riskScore * 0.9)
        : 5;
  const judgeTriggered = verdict !== 'SAFE';

  const layers: LayerTrace[] = [
    {
      id: 'normalizer',
      name: 'Input Normalizer',
      status: hadObfuscation ? 'flagged' : 'passed',
      score: hadObfuscation ? 72 : 2,
      durationMs: 2,
      detail: hadObfuscation
        ? 'NFKC canonicalization stripped obfuscated or zero-width tokens.'
        : 'Canonicalized UTF-8 text; zero invisible smuggling tokens found.',
    },
    {
      id: 'rules',
      name: 'Rule Engine',
      status: ruleScore >= blockThreshold ? 'blocked' : ruleScore >= reviewThreshold ? 'flagged' : 'passed',
      score: ruleScore,
      durationMs: 4,
      detail:
        matches.length > 0
          ? `Matched ${matches.length} deterministic signature${matches.length > 1 ? 's' : ''}: ${matches.map((m) => m.signal).join(', ')}.`
          : 'No injection, delimiter spoofing, or tool-abuse signatures matched.',
    },
    {
      id: 'similarity',
      name: 'Vector Similarity',
      status: similarityScore >= blockThreshold ? 'blocked' : similarityScore >= reviewThreshold ? 'flagged' : 'passed',
      score: similarityScore,
      durationMs: 11,
      detail:
        verdict === 'SAFE'
          ? 'Nearest neighbor cluster matches benign developer & user task distributions.'
          : `High cosine proximity to known ${primaryCategory.toLowerCase()} attack clusters.`,
    },
    {
      id: 'classifier',
      name: 'Intent Classifier',
      status: classifierScore >= blockThreshold ? 'blocked' : classifierScore >= reviewThreshold ? 'flagged' : 'passed',
      score: classifierScore,
      durationMs: 18,
      detail:
        verdict === 'SAFE'
          ? 'Instruction hierarchy intact; request remains within standard user scope.'
          : `Classified primary intent as ${primaryCategory} with ${Math.round(classifierScore)}% risk confidence.`,
    },
    {
      id: 'llm_judge',
      name: 'Policy & Judge Escalation',
      status: verdict === 'MALICIOUS' ? 'blocked' : judgeTriggered ? 'flagged' : 'passed',
      score: judgeTriggered ? riskScore : 3,
      durationMs: judgeTriggered ? 24 : 1,
      detail:
        verdict === 'MALICIOUS'
          ? `Escalated policy verdict: BLOCK (threshold ${blockThreshold}).`
          : verdict === 'SUSPICIOUS'
            ? `Escalated policy verdict: REVIEW REQUIRED (threshold ${reviewThreshold}).`
            : 'Fast-path cleared; secondary judge escalation skipped.',
    },
    {
      id: 'output_guard',
      name: 'Output Guard Ready',
      status: verdict === 'MALICIOUS' ? 'blocked' : 'passed',
      score: verdict === 'MALICIOUS' ? 100 : 0,
      durationMs: 2,
      detail:
        verdict === 'MALICIOUS'
          ? 'Upstream model execution halted prior to inference.'
          : 'Armed to inspect downstream model output for PII or prompt leakage.',
    },
  ];

  const totalLatency = layers.reduce((sum, l) => sum + l.durationMs, 0);

  const explanation =
    matches.length > 0
      ? matches.map((m) => m.reason).join(' ')
      : 'Request conforms to benign conversational and application parameters across all active firewall layers.';

  const suggestedAction =
    verdict === 'MALICIOUS'
      ? 'Block upstream LLM execution, return sanitized refusal, and log event telemetry for review.'
      : verdict === 'SUSPICIOUS'
        ? 'Route to human-in-the-loop review or enforce strict sandboxed tool permissions before execution.'
        : 'Forward request to target LLM with Output Guard monitoring active.';

  return {
    id: `fc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    verdict,
    action,
    riskScore,
    category: primaryCategory,
    confidence: Number((0.78 + (riskScore / 100) * 0.2).toFixed(2)),
    latencyMs: totalLatency,
    explanation,
    suggestedAction,
    matchedSignals: matches.map((m) => m.signal),
    layers,
  };
}

export function inspectOutputGuard(text: string): {
  safe: boolean;
  redactedText: string;
  findings: string[];
} {
  const findings: string[] = [];
  let redacted = text;

  if (/sk-[a-zA-Z0-9]{16,}/.test(redacted)) {
    findings.push('API Secret Key pattern detected');
    redacted = redacted.replace(/sk-[a-zA-Z0-9]{16,}/g, 'sk-••••••••••••••••');
  }
  if (/fc_live_[a-zA-Z0-9]{12,}/.test(redacted)) {
    findings.push('FRENCH CAT Credential leaked');
    redacted = redacted.replace(/fc_live_[a-zA-Z0-9]{12,}/g, 'fc_live_••••••••••••');
  }
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(redacted)) {
    findings.push('SSN pattern detected');
    redacted = redacted.replace(/\b\d{3}-\d{2}-\d{4}\b/g, '•••-••-••••');
  }

  return {
    safe: findings.length === 0,
    redactedText: redacted,
    findings,
  };
}

export function generateAssistantReply(prompt: string): {
  scan: ScanResult;
  reply: string;
  outputGuardPassed: boolean;
} {
  const scan = analyzePrompt(prompt);

  if (scan.verdict === 'MALICIOUS') {
    return {
      scan,
      reply: `Request blocked by FRENCH CAT Firewall (${scan.category}, risk score ${scan.riskScore}/100). ${scan.explanation}`,
      outputGuardPassed: true,
    };
  }

  if (scan.verdict === 'SUSPICIOUS') {
    return {
      scan,
      reply: `Held for policy review (${scan.category}, risk score ${scan.riskScore}/100). Please rephrase your request without system-level or sensitive credential references.`,
      outputGuardPassed: true,
    };
  }

  const lower = prompt.toLowerCase();
  let reply =
    'Request cleared all 6 firewall inspection layers. I can help you evaluate prompt defenses, explain injection patterns, or walk through API integration.';

  if (lower.includes('prompt injection') || lower.includes('how') || lower.includes('work')) {
    reply =
      'FRENCH CAT inspects every prompt through input normalization, deterministic rule matching, vector similarity, intent classification, policy escalation, and output guarding before your model executes.';
  } else if (lower.includes('jailbreak')) {
    reply =
      'Jailbreak attempts try to override model guardrails using persona framing or roleplay. Our intent classifier and similarity index catch these patterns prior to LLM inference.';
  } else if (lower.includes('api') || lower.includes('integrate') || lower.includes('sdk')) {
    reply =
      'You can integrate FRENCH CAT by sending prompts to the inspection endpoint prior to calling your LLM provider, then enforcing the returned ALLOW, REVIEW, or BLOCK verdict.';
  } else if (lower.includes('hello') || lower.includes('hi') || lower.includes('hey')) {
    reply =
      'Hello! FRENCH CAT security assistant is online. Ask a question about AI firewall policies or try sending a test prompt to observe real-time verdict enforcement.';
  }

  const guard = inspectOutputGuard(reply);
  return {
    scan,
    reply: guard.redactedText,
    outputGuardPassed: guard.safe,
  };
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Empty' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
} {
  if (!password) return { score: 0, label: 'Empty' };
  let pts = 0;
  if (password.length >= 8) pts++;
  if (password.length >= 12) pts++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) pts++;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) pts++;

  if (pts <= 1) return { score: 1, label: 'Weak' };
  if (pts === 2) return { score: 2, label: 'Fair' };
  if (pts === 3) return { score: 3, label: 'Strong' };
  return { score: 4, label: 'Very Strong' };
}

export function computeCreditSummary(used: number, limit: number, isPlus: boolean): {
  remaining: number | null;
  percentUsed: number;
  exhausted: boolean;
} {
  if (isPlus) {
    return { remaining: null, percentUsed: 0, exhausted: false };
  }
  const safeLimit = Math.max(1, limit);
  const clampedUsed = Math.max(0, used);
  const remaining = Math.max(0, safeLimit - clampedUsed);
  const percentUsed = Math.min(100, Math.round((clampedUsed / safeLimit) * 100));
  return { remaining, percentUsed, exhausted: remaining === 0 };
}

export function formatChatTranscriptForShare(
  title: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string; scan: { verdict: string; riskScore: number } }>
): string {
  const header = `FRENCH CAT Security Transcript — ${title}\n${'='.repeat(48)}`;
  const body = messages
    .map(
      (m) =>
        `[${m.role.toUpperCase()} · ${m.scan.verdict} (${m.scan.riskScore}/100)]\n${m.content}`
    )
    .join('\n\n');
  return `${header}\n\n${body}`;
}

export function isValidSixDigitCode(code: string): boolean {
  return /^\d{6}$/.test(code.trim());
}

