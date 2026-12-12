import type {
  SecurityDemoMode,
  SecurityOperationStatus,
} from '../../apps/security-lab/backend/securityLabCore';
import type { SecurityModuleCategory, SecurityModuleSpec } from './securityLabCatalog';
import { sanitizeExternalUrl } from '../../utils/portfolioLogic';

export type SemanticStatusTone = 'red' | 'green' | 'amber';

export interface DemoOutcomePresentation {
  tone: SemanticStatusTone;
  status: SecurityOperationStatus;
  badgeLabel: string;
  headingText: string;
  httpLabel: string;
  httpTone: SemanticStatusTone;
  containerClass: string;
  badgeClass: string;
  httpBadgeClass: string;
  iconColorClass: string;
  titleColorClass: string;
}

export interface TestStatusPresentation {
  tone: SemanticStatusTone;
  badgeLabel: string;
  shortLabel: string;
  badgeClass: string;
  textClass: string;
  containerClass: string;
}

export interface ObservedOperationPresentation {
  tone: SemanticStatusTone;
  label: string;
  httpLabel: string;
  badgeClass: string;
  httpBadgeClass: string;
}

export function classifyDemoOutcome(input: {
  mode: SecurityDemoMode;
  httpStatus: number;
  blocked: boolean;
  operationStatus?: SecurityOperationStatus;
}): DemoOutcomePresentation {
  // Core rule 1: ANY blocked, rejected, denied, prevented, or secure 4xx/5xx operation MUST be RED.
  if (
    input.blocked ||
    input.operationStatus === 'blocked' ||
    (input.mode === 'secure' && input.httpStatus >= 400)
  ) {
    const httpLabel =
      input.httpStatus >= 400
        ? `HTTP ${input.httpStatus}`
        : `HTTP ${input.httpStatus} · BLOCKED`;
    return {
      tone: 'red',
      status: 'blocked',
      badgeLabel: 'BLOCKED / REJECTED',
      headingText:
        input.mode === 'secure'
          ? 'Request Blocked / Rejected by Security Control'
          : 'Request Rejected in Sandbox',
      httpLabel,
      httpTone: 'red',
      containerClass: 'border-red-500/45 bg-red-500/[0.08]',
      badgeClass: 'border border-red-500/45 bg-red-500/20 text-red-200',
      httpBadgeClass: 'border border-red-500/45 bg-red-500/20 text-red-200',
      iconColorClass: 'text-red-400',
      titleColorClass: 'text-red-300',
    };
  }

  // Core rule 2: Vulnerability demonstrations (unprotected endpoint executing unsafe request) MUST be RED.
  if (input.mode === 'vulnerable' || input.operationStatus === 'vulnerable') {
    return {
      tone: 'red',
      status: 'vulnerable',
      badgeLabel: 'VULNERABILITY DEMONSTRATED',
      headingText: 'Security Weakness Demonstrated (Vulnerable Endpoint)',
      httpLabel: `HTTP ${input.httpStatus}`,
      httpTone: 'red',
      containerClass: 'border-red-500/45 bg-red-500/[0.08]',
      badgeClass: 'border border-red-500/45 bg-red-500/20 text-red-200',
      httpBadgeClass: 'border border-red-500/45 bg-red-500/20 text-red-200',
      iconColorClass: 'text-red-400',
      titleColorClass: 'text-red-300',
    };
  }

  // Core rule 3: Warnings render in AMBER.
  if (input.operationStatus === 'warning') {
    return {
      tone: 'amber',
      status: 'warning',
      badgeLabel: 'WARNING',
      headingText: 'Security Configuration Warning',
      httpLabel: `HTTP ${input.httpStatus}`,
      httpTone: 'amber',
      containerClass: 'border-amber-500/40 bg-amber-500/[0.07]',
      badgeClass: 'border border-amber-500/40 bg-amber-500/15 text-amber-200',
      httpBadgeClass: 'border border-amber-500/40 bg-amber-500/15 text-amber-200',
      iconColorClass: 'text-amber-400',
      titleColorClass: 'text-amber-200',
    };
  }

  // Core rule 4: Valid/authorized secure operations render in GREEN.
  return {
    tone: 'green',
    status: 'allowed',
    badgeLabel: 'ALLOWED / SUCCEEDED',
    headingText: 'Valid Request Allowed / Succeeded',
    httpLabel: `HTTP ${input.httpStatus}`,
    httpTone: 'green',
    containerClass: 'border-emerald-500/35 bg-emerald-500/[0.07]',
    badgeClass: 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    httpBadgeClass: 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    iconColorClass: 'text-emerald-400',
    titleColorClass: 'text-emerald-300',
  };
}

export interface ScenarioPresetPayload {
  mode: SecurityDemoMode;
  label: 'VULNERABLE TEST SCENARIO' | 'SECURE TEST SCENARIO';
  explanation: string;
  inputs: Record<string, string | number | boolean>;
}

export function getScenarioPreset(
  mod: SecurityModuleSpec,
  mode: SecurityDemoMode,
  sequenceNumber = 1,
): ScenarioPresetPayload {
  const source = mode === 'vulnerable' ? mod.vulnerableScenario : mod.secureScenario;
  const inputs: Record<string, string | number | boolean> = { ...source.inputs };

  if (mode === 'secure' && sequenceNumber > 1) {
    if (mod.id === 'payment-security') {
      inputs.transactionId = `tx_valid_webhook_${String(sequenceNumber).padStart(3, '0')}`;
    } else if (mod.id === 'redemption-abuse-prevention') {
      inputs.couponCode = `WELCOME50_${sequenceNumber}`;
    }
  }

  return {
    mode,
    label: source.label,
    explanation: source.explanation,
    inputs,
  };
}

export function classifyTestStatus(
  status?: 'not_executed' | 'passed' | 'failed',
): TestStatusPresentation {
  if (status === 'passed') {
    return {
      tone: 'green',
      badgeLabel: 'SECURITY TEST PASSED',
      shortLabel: 'PASS',
      badgeClass: 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
      textClass: 'text-emerald-400',
      containerClass: 'border-emerald-500/30 bg-emerald-500/[0.05]',
    };
  }
  if (status === 'failed') {
    return {
      tone: 'red',
      badgeLabel: 'SECURITY TEST FAILED',
      shortLabel: 'FAIL',
      badgeClass: 'border border-red-500/45 bg-red-500/20 text-red-200',
      textClass: 'text-red-400',
      containerClass: 'border-red-500/35 bg-red-500/[0.06]',
    };
  }
  return {
    tone: 'amber',
    badgeLabel: 'NOT EXECUTED',
    shortLabel: 'NOT RUN',
    badgeClass: 'border border-amber-500/35 bg-amber-500/15 text-amber-200',
    textClass: 'text-amber-300',
    containerClass: 'border-amber-500/25 bg-amber-500/[0.04]',
  };
}

export function classifyObservedOperation(
  outcome: SecurityOperationStatus | null | undefined,
  httpStatus: number | null | undefined,
): ObservedOperationPresentation {
  if (httpStatus === null || httpStatus === undefined || !outcome) {
    return {
      tone: 'amber',
      label: 'NOT RUN',
      httpLabel: '—',
      badgeClass: 'border border-amber-500/30 bg-amber-500/10 text-amber-200',
      httpBadgeClass: 'text-amber-300/80',
    };
  }
  if (outcome === 'blocked' || outcome === 'vulnerable' || httpStatus >= 400) {
    return {
      tone: 'red',
      label: outcome === 'vulnerable' ? 'VULNERABLE' : 'BLOCKED',
      httpLabel: `HTTP ${httpStatus}`,
      badgeClass: 'border border-red-500/45 bg-red-500/20 text-red-200',
      httpBadgeClass: 'border border-red-500/45 bg-red-500/15 text-red-300',
    };
  }
  if (outcome === 'warning') {
    return {
      tone: 'amber',
      label: 'WARNING',
      httpLabel: `HTTP ${httpStatus}`,
      badgeClass: 'border border-amber-500/40 bg-amber-500/15 text-amber-200',
      httpBadgeClass: 'border border-amber-500/40 bg-amber-500/15 text-amber-200',
    };
  }
  return {
    tone: 'green',
    label: 'ALLOWED',
    httpLabel: `HTTP ${httpStatus}`,
    badgeClass: 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    httpBadgeClass: 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  };
}

export interface TestResultSummary {
  total: number;
  passed: number;
  failed: number;
  notExecuted: number;
}

export interface BasicTestStatus {
  status: 'not_executed' | 'passed' | 'failed';
}

export function computeTestSummary(results: BasicTestStatus[]): TestResultSummary {
  let passed = 0;
  let failed = 0;
  let notExecuted = 0;
  for (const item of results) {
    if (item.status === 'passed') passed += 1;
    else if (item.status === 'failed') failed += 1;
    else notExecuted += 1;
  }
  return {
    total: results.length,
    passed,
    failed,
    notExecuted,
  };
}

export function filterSecurityModules(
  modules: SecurityModuleSpec[],
  category: SecurityModuleCategory | 'All',
  query: string,
): SecurityModuleSpec[] {
  const normalized = query.trim().toLowerCase();
  return modules.filter((mod) => {
    const matchesCategory = category === 'All' || mod.category === category;
    if (!matchesCategory) return false;
    if (!normalized) return true;
    return (
      mod.title.toLowerCase().includes(normalized) ||
      mod.overview.toLowerCase().includes(normalized) ||
      mod.category.toLowerCase().includes(normalized) ||
      mod.number.includes(normalized) ||
      mod.report.owaspReference.toLowerCase().includes(normalized)
    );
  });
}

export function buildGitHubFileUrl(baseRepoUrl: string, filePath: string): string | null {
  const safeBase = sanitizeExternalUrl(baseRepoUrl);
  if (!safeBase) return null;
  const cleanBase = safeBase.replace(/\/+$/, '');
  const cleanPath = filePath.replace(/^\/+/, '');
  return `${cleanBase}/blob/main/${cleanPath}`;
}

export interface CodeToken {
  type: 'comment' | 'string' | 'keyword' | 'decorator' | 'number' | 'plain';
  text: string;
}

const TOKEN_PATTERN =
  /(#.*$|\/\/.*$|--.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|@\w+|\b(?:def|return|if|else|elif|try|except|raise|class|from|import|async|await|const|let|export|function|new|throw|null|true|false|SELECT|FROM|WHERE|INSERT|INTO|VALUES|CREATE|TABLE|PRIMARY|KEY|NOT|NULL|UNIQUE|AND|OR|CHECK|REFERENCES|ON|DELETE|CASCADE|DEFAULT|INTEGER|TEXT|AUTOINCREMENT)\b|\b\d+\b)/gm;

export function tokenizeCodeLine(line: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  let lastIndex = 0;
  TOKEN_PATTERN.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = TOKEN_PATTERN.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'plain', text: line.slice(lastIndex, match.index) });
    }
    const text = match[0];
    let type: CodeToken['type'] = 'keyword';
    if (text.startsWith('#') || text.startsWith('//') || text.startsWith('--')) {
      type = 'comment';
    } else if (text.startsWith('"') || text.startsWith("'") || text.startsWith('`')) {
      type = 'string';
    } else if (text.startsWith('@')) {
      type = 'decorator';
    } else if (/^\d+$/.test(text)) {
      type = 'number';
    }
    tokens.push({ type, text });
    lastIndex = match.index + text.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'plain', text: line.slice(lastIndex) });
  }
  return tokens;
}
