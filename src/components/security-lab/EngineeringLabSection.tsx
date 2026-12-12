import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  ExternalLink,
  FileText,
  FlaskConical,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Shield,
  ShieldBan,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AutomatedTestCaseResult,
  SecurityDemoMode,
  SecurityDemoResult,
} from '../../apps/security-lab/backend/securityLabCore';
import { portfolioConfig } from '../../config/portfolioConfig';
import { ArchitectureDiagrams } from './ArchitectureDiagrams';
import { CodeCompareBlock, SyntaxCodeBlock } from './CodeCompareBlock';
import { ENGINEERING_PROOF_ITEMS } from './engineeringProofData';
import {
  SECURITY_LAB_MODULES,
  type SecurityModuleCategory,
  type SecurityModuleSpec,
} from './securityLabCatalog';
import { SecurityReportModal } from './SecurityReportModal';
import {
  buildGitHubFileUrl,
  classifyDemoOutcome,
  classifyObservedOperation,
  classifyTestStatus,
  computeTestSummary,
  filterSecurityModules,
  getScenarioPreset,
} from './securityLabUtils';

type LabWorkspaceTab = 'lab' | 'tests' | 'reports' | 'engineering';

const MODULE_CATEGORIES: Array<SecurityModuleCategory | 'All'> = [
  'All',
  'Authorization',
  'Business Logic',
  'Payments & Abuse',
  'Auth & Secrets',
  'Input & AI Defense',
  'Database & Files',
];

function buildDefaultInputs(mod: SecurityModuleSpec): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  for (const field of mod.demoFields) {
    result[field.key] = field.defaultValue;
  }
  return result;
}

function severityClass(severity: SecurityModuleSpec['severity']): string {
  if (severity === 'Critical') return 'text-red-400';
  if (severity === 'High') return 'text-amber-300';
  return 'text-amber-200';
}

export function EngineeringLabSection() {
  const [activeTab, setActiveTab] = useState<LabWorkspaceTab>('lab');
  const [selectedCategory, setSelectedCategory] = useState<SecurityModuleCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModuleId, setSelectedModuleId] = useState<string>(SECURITY_LAB_MODULES[0].id);

  // Per-module demo inputs, active test scenario, manual edit tracking & code view mode
  const [demoMode, setDemoMode] = useState<SecurityDemoMode>('vulnerable');
  const [codeCompareView, setCodeCompareView] = useState<'vulnerable' | 'secure'>('vulnerable');
  const [activeScenarioByModule, setActiveScenarioByModule] = useState<
    Record<string, SecurityDemoMode>
  >(() => {
    const initial: Record<string, SecurityDemoMode> = {};
    for (const mod of SECURITY_LAB_MODULES) {
      initial[mod.id] = 'vulnerable';
    }
    return initial;
  });
  const [customEditedByModule, setCustomEditedByModule] = useState<Record<string, boolean>>({});
  const [demoInputsByModule, setDemoInputsByModule] = useState<
    Record<string, Record<string, string | number | boolean>>
  >(() => {
    const initial: Record<string, Record<string, string | number | boolean>> = {};
    for (const mod of SECURITY_LAB_MODULES) {
      initial[mod.id] = { ...mod.vulnerableScenario.inputs };
    }
    return initial;
  });

  const [demoRunning, setDemoRunning] = useState(false);
  const [runningModeLabel, setRunningModeLabel] = useState<SecurityDemoMode | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoResultByModule, setDemoResultByModule] = useState<Record<string, SecurityDemoResult>>(
    {},
  );
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  // Synchronous duplicate-submission lock, per-module executed secure counter, and stale-request token
  const demoRunningLockRef = useRef(false);
  const requestCounterRef = useRef(0);
  const executedSecureCountRef = useRef<Record<string, number>>({});

  // Real automated test state from /api/security-lab/tests/*
  const [testResults, setTestResults] = useState<AutomatedTestCaseResult[]>([]);
  const [testsLoading, setTestsLoading] = useState(true);
  const [testsRunning, setTestsRunning] = useState(false);
  const [testsError, setTestsError] = useState<string | null>(null);

  // Security Report Modal
  const [reportModalModuleId, setReportModalModuleId] = useState<string | null>(null);

  // Engineering Proof selected category
  const [selectedProofId, setSelectedProofId] = useState<string>(ENGINEERING_PROOF_ITEMS[0].id);

  const loadTestStatus = useCallback(async () => {
    setTestsLoading(true);
    setTestsError(null);
    try {
      const res = await fetch('/api/security-lab/tests/status');
      if (!res.ok) throw new Error('Unable to load security lab test status.');
      const data = (await res.json()) as { results?: AutomatedTestCaseResult[] };
      if (Array.isArray(data.results)) {
        setTestResults(data.results);
      }
    } catch {
      setTestsError('Could not connect to the local Security Lab backend (/api/security-lab).');
    } finally {
      setTestsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTestStatus();
  }, [loadTestStatus]);

  const filteredModules = useMemo(
    () => filterSecurityModules(SECURITY_LAB_MODULES, selectedCategory, searchQuery),
    [selectedCategory, searchQuery],
  );

  const selectedModule = useMemo(
    () =>
      SECURITY_LAB_MODULES.find((m) => m.id === selectedModuleId) || SECURITY_LAB_MODULES[0],
    [selectedModuleId],
  );

  const testResultByModuleId = useMemo(() => {
    const map = new Map<string, AutomatedTestCaseResult>();
    for (const item of testResults) {
      map.set(item.moduleId, item);
    }
    return map;
  }, [testResults]);

  const testSummary = useMemo(() => computeTestSummary(testResults), [testResults]);

  const activeDemoInputs = demoInputsByModule[selectedModule.id] || buildDefaultInputs(selectedModule);
  const activeScenarioMode: SecurityDemoMode =
    activeScenarioByModule[selectedModule.id] || 'vulnerable';
  const activeScenarioSpec =
    activeScenarioMode === 'vulnerable'
      ? selectedModule.vulnerableScenario
      : selectedModule.secureScenario;
  const isCustomEdited = Boolean(customEditedByModule[selectedModule.id]);
  const activeDemoResult = demoResultByModule[selectedModule.id] || null;
  const activeDemoPresentation = useMemo(
    () => (activeDemoResult ? classifyDemoOutcome(activeDemoResult) : null),
    [activeDemoResult],
  );
  const activeModuleTest = testResultByModuleId.get(selectedModule.id);
  const activeModuleTestPresentation = useMemo(
    () => classifyTestStatus(activeModuleTest?.status),
    [activeModuleTest?.status],
  );
  const activeModuleObservedPresentation = useMemo(
    () =>
      classifyObservedOperation(
        activeModuleTest?.operationOutcome,
        activeModuleTest?.httpStatusObserved,
      ),
    [activeModuleTest?.operationOutcome, activeModuleTest?.httpStatusObserved],
  );

  const reportModalModule = useMemo(
    () =>
      reportModalModuleId
        ? SECURITY_LAB_MODULES.find((m) => m.id === reportModalModuleId) || null
        : null,
    [reportModalModuleId],
  );

  const activeProof = useMemo(
    () =>
      ENGINEERING_PROOF_ITEMS.find((p) => p.id === selectedProofId) || ENGINEERING_PROOF_ITEMS[0],
    [selectedProofId],
  );

  const updateInputField = (key: string, value: string | number | boolean) => {
    setDemoInputsByModule((prev) => ({
      ...prev,
      [selectedModule.id]: {
        ...(prev[selectedModule.id] || buildDefaultInputs(selectedModule)),
        [key]: value,
      },
    }));
    setCustomEditedByModule((prev) => ({
      ...prev,
      [selectedModule.id]: true,
    }));
  };

  // Purely switches scenario, populates inputs, and clears stale output. NEVER sends an API request.
  const selectScenario = (modeToSelect: SecurityDemoMode) => {
    if (demoRunningLockRef.current) return;

    const moduleId = selectedModule.id;
    const seq =
      modeToSelect === 'secure' ? (executedSecureCountRef.current[moduleId] || 0) + 1 : 1;
    const preset = getScenarioPreset(selectedModule, modeToSelect, seq);

    setDemoMode(modeToSelect);
    setCodeCompareView(modeToSelect);
    setDemoInputsByModule((prev) => ({
      ...prev,
      [moduleId]: { ...preset.inputs },
    }));
    setActiveScenarioByModule((prev) => ({
      ...prev,
      [moduleId]: modeToSelect,
    }));
    setCustomEditedByModule((prev) => ({
      ...prev,
      [moduleId]: false,
    }));
    setDemoError(null);
    setResetMessage(null);

    // Clear stale results immediately when switching scenarios
    setDemoResultByModule((prev) => {
      if (!(moduleId in prev)) return prev;
      const next = { ...prev };
      delete next[moduleId];
      return next;
    });
  };

  // Explicit user-triggered execution via the "Run Test" button ONLY
  const runSelectedTest = async () => {
    if (demoRunningLockRef.current) return;
    demoRunningLockRef.current = true;

    const targetModuleId = selectedModule.id;
    const modeToRun = activeScenarioByModule[targetModuleId] || demoMode;
    const reqToken = ++requestCounterRef.current;

    setDemoMode(modeToRun);
    setCodeCompareView(modeToRun);
    setDemoRunning(true);
    setRunningModeLabel(modeToRun);
    setDemoError(null);
    setResetMessage(null);

    // Clear previous execution output before running the new test
    setDemoResultByModule((prev) => {
      if (!(targetModuleId in prev)) return prev;
      const next = { ...prev };
      delete next[targetModuleId];
      return next;
    });

    const payloadInput: Record<string, unknown> = { ...activeDemoInputs };
    if (
      modeToRun === 'secure' &&
      !isCustomEdited &&
      targetModuleId === 'authentication-security'
    ) {
      payloadInput.rateKey = `secure-preset-${targetModuleId}-${(executedSecureCountRef.current[targetModuleId] || 0) + 1}`;
    }

    try {
      const [demoRes, testRes] = await Promise.all([
        fetch(`/api/security-lab/demo/${encodeURIComponent(targetModuleId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: modeToRun,
            input: payloadInput,
          }),
        }),
        fetch('/api/security-lab/tests/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ moduleId: targetModuleId }),
        }),
      ]);

      if (!demoRes.ok) {
        let errDetail = `Sandbox returned HTTP ${demoRes.status}`;
        try {
          const errJson = (await demoRes.json()) as { detail?: string; error?: string };
          if (errJson.detail || errJson.error) {
            errDetail = errJson.detail || errJson.error || errDetail;
          }
        } catch {
          // Keep HTTP status message
        }
        throw new Error(errDetail);
      }

      const data = (await demoRes.json()) as SecurityDemoResult;
      if (modeToRun === 'secure') {
        executedSecureCountRef.current[targetModuleId] =
          (executedSecureCountRef.current[targetModuleId] || 0) + 1;
      }

      if (requestCounterRef.current === reqToken) {
        setDemoResultByModule((prev) => ({
          ...prev,
          [targetModuleId]: data,
        }));
      }

      if (testRes.ok) {
        const testData = (await testRes.json()) as { results?: AutomatedTestCaseResult[] };
        if (Array.isArray(testData.results)) {
          setTestResults(testData.results);
        }
      }
    } catch (err) {
      if (requestCounterRef.current === reqToken) {
        setDemoError(
          err instanceof Error ? err.message : 'Unable to execute isolated sandbox demonstration.',
        );
      }
    } finally {
      demoRunningLockRef.current = false;
      setDemoRunning(false);
      setRunningModeLabel(null);
    }
  };

  const resetSandbox = async () => {
    if (demoRunningLockRef.current) return;
    setResetMessage(null);
    try {
      const res = await fetch('/api/security-lab/reset', { method: 'POST' });
      if (res.ok) {
        executedSecureCountRef.current = {};
        setDemoInputsByModule((prev) => ({
          ...prev,
          [selectedModule.id]: { ...selectedModule.vulnerableScenario.inputs },
        }));
        setActiveScenarioByModule((prev) => ({
          ...prev,
          [selectedModule.id]: 'vulnerable',
        }));
        setDemoMode('vulnerable');
        setCodeCompareView('vulnerable');
        setCustomEditedByModule((prev) => ({
          ...prev,
          [selectedModule.id]: false,
        }));
        setDemoResultByModule((prev) => {
          const next = { ...prev };
          delete next[selectedModule.id];
          return next;
        });
        setResetMessage('Isolated sandbox DB and rate limiters reset to initial synthetic state.');
      }
    } catch {
      setResetMessage('Could not reset sandbox state.');
    }
  };

  const runAutomatedTests = async (moduleId?: string) => {
    setTestsRunning(true);
    setTestsError(null);
    try {
      const res = await fetch('/api/security-lab/tests/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(moduleId ? { moduleId } : {}),
      });
      if (!res.ok) throw new Error('Test runner returned an error.');
      const data = (await res.json()) as { results?: AutomatedTestCaseResult[] };
      if (Array.isArray(data.results)) {
        setTestResults(data.results);
      }
    } catch {
      setTestsError('Could not run automated security tests against /api/security-lab/tests/run.');
    } finally {
      setTestsRunning(false);
    }
  };

  const githubBaseUrl = portfolioConfig.contact.githubUrl;

  return (
    <section
      id="engineering-lab"
      aria-labelledby="engineering-lab-heading"
      className="border-b border-white/[0.06] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-[#60A5FA]">Engineering &amp; Security Lab</p>
            <h2
              id="engineering-lab-heading"
              className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance"
            >
              I Don&apos;t Just Build Applications. I Understand How They Break.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[#9BA1AE]">
              Building secure applications requires understanding both software engineering and the
              vulnerabilities that can affect real-world systems.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('tests');
                void runAutomatedTests();
              }}
              disabled={testsRunning}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{testsRunning ? 'Running 14 Tests...' : 'Run All 14 Security Tests'}</span>
            </button>
          </div>
        </div>

        {/* Honest Experimental Scope & Real Test Status Strip */}
        <div className="mt-8 grid grid-cols-1 gap-4 rounded-xl border border-amber-500/25 bg-[#0D0F16] p-5 lg:grid-cols-12 lg:items-center">
          <div className="space-y-2.5 lg:col-span-7">
            <div className="flex items-start gap-3">
              <FlaskConical
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed text-[#A6ACBA]">
                <strong className="font-semibold text-amber-200">Isolated Local Sandbox:</strong> All
                14 demonstrations execute against an in-memory SQLite database using synthetic
                accounts only (<code className="font-mono text-[#C8CDD8]">alice@sandbox.local</code>
                , <code className="font-mono text-[#C8CDD8]">bob@sandbox.local</code>). Experimental
                engineering proof—no external targets and no fabricated audits or certifications.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-7 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-red-300">
                <span className="h-2 w-2 rounded-full bg-red-500" aria-hidden="true" />
                Vulnerability Demonstrated / Blocked / Failed
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                Allowed / Succeeded / Test Passed
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-200">
                <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
                Warning / Not Executed
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-white/[0.07] pt-4 text-xs lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
            <div>
              <p className="text-[#7D8596]">Tests Passed</p>
              <p className="mt-1 font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                {testSummary.passed}
                <span className="text-xs font-normal text-[#6B7280]">/{testSummary.total || 14}</span>
              </p>
            </div>
            <div>
              <p className="text-[#7D8596]">Tests Failed</p>
              <p className="mt-1 font-mono text-lg font-semibold text-red-400 tabular-nums">
                {testSummary.failed}
              </p>
            </div>
            <div>
              <p className="text-[#7D8596]">Not Executed</p>
              <p className="mt-1 font-mono text-lg font-semibold text-amber-300 tabular-nums">
                {testSummary.notExecuted}
              </p>
            </div>
          </div>
        </div>

        {/* Workspace Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Engineering and Security Lab views"
          className="mt-8 flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-3"
        >
          {[
            { id: 'lab' as const, label: 'Security Lab (14 Modules)', icon: Shield },
            { id: 'tests' as const, label: 'Automated Tests', icon: Terminal },
            { id: 'reports' as const, label: 'Security Reports (14)', icon: FileText },
            { id: 'engineering' as const, label: 'Engineering Proof & Evidence', icon: Code2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white/[0.08] text-white'
                    : 'text-[#9BA1AE] hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ================================================================ */}
        {/* TAB 1: INTERACTIVE 14-MODULE SECURITY LAB                        */}
        {/* ================================================================ */}
        {activeTab === 'lab' && (
          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Sidebar: Filterable 14-Module Directory */}
            <aside className="lg:col-span-4">
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-4">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                    aria-hidden="true"
                  />
                  <label htmlFor="security-lab-search" className="sr-only">
                    Search 14 security modules
                  </label>
                  <input
                    id="security-lab-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter 14 modules (e.g. IDOR, SQLi, XSS)..."
                    className="min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] pl-9 pr-3 text-sm text-white placeholder:text-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>

                {/* Category Filter Buttons */}
                <div
                  role="group"
                  aria-label="Filter security modules by category"
                  className="mt-3 flex flex-wrap gap-1.5"
                >
                  {MODULE_CATEGORIES.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedCategory === category
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#11141E] text-[#9BA1AE] hover:text-white'
                      }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>

                {/* Module List */}
                <div className="mt-4 max-h-[680px] space-y-1 overflow-y-auto pr-1">
                  {filteredModules.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#7D8596]">
                      No security modules match &ldquo;{searchQuery}&rdquo;.
                    </p>
                  ) : (
                    filteredModules.map((mod) => {
                      const active = mod.id === selectedModule.id;
                      const test = testResultByModuleId.get(mod.id);
                      const testUi = classifyTestStatus(test?.status);
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => {
                            setSelectedModuleId(mod.id);
                            setDemoError(null);
                            setResetMessage(null);
                            const existingScenario = activeScenarioByModule[mod.id];
                            if (existingScenario) {
                              setDemoMode(existingScenario);
                              setCodeCompareView(existingScenario);
                            }
                          }}
                          className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#161B29] text-white ring-1 ring-[#3B82F6]/60'
                              : 'text-[#B5BBC7] hover:bg-white/[0.04] hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium">
                              <span className="mr-2 font-mono text-xs text-[#60A5FA] tabular-nums">
                                {mod.number}.
                              </span>
                              {mod.title}
                            </span>
                            <span className={`shrink-0 font-mono text-[11px] font-medium ${testUi.textClass}`}>
                              {testUi.shortLabel}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[11px] text-[#7D8596]">
                            <span>{mod.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className={severityClass(mod.severity)}>{mod.severity}</span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </aside>

            {/* Right Main Workspace: Selected Module Inspection & Live Demo */}
            <div className="space-y-6 lg:col-span-8">
              <article className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6 sm:p-7">
                {/* Module Top Metadata & Actions */}
                <div className="flex flex-col gap-4 border-b border-white/[0.07] pb-5 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#8E95A4]">
                      <span className="font-mono text-[#60A5FA] tabular-nums">
                        Module {selectedModule.number} of 14
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedModule.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${severityClass(selectedModule.severity)}`}>
                        {selectedModule.severity} Severity
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{selectedModule.report.id}</span>
                    </div>
                    <h3 className="mt-2 font-display text-2xl font-bold text-white">
                      {selectedModule.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#8E95A4]">
                      {selectedModule.report.owaspReference}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void runAutomatedTests(selectedModule.id)}
                      disabled={testsRunning}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#11141E] px-3.5 py-1.5 text-xs font-medium text-[#EDEDEF] hover:border-white/25 hover:text-white disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Run Module Test</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportModalModuleId(selectedModule.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#11141E] px-3.5 py-1.5 text-xs font-medium text-[#EDEDEF] hover:border-white/25 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                      <span>Open Security Report</span>
                    </button>
                  </div>
                </div>

                {/* Vulnerability Overview & Risk Explanation */}
                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div>
                    <h4 className="text-xs font-semibold text-[#60A5FA]">Vulnerability Overview</h4>
                    <p className="mt-2 text-sm leading-relaxed text-[#C8CDD8]">
                      {selectedModule.overview}
                    </p>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-red-400">Risk Explanation</h4>
                    <p className="mt-2 text-sm leading-relaxed text-[#C8CDD8]">
                      {selectedModule.riskExplanation}
                    </p>
                  </div>
                </div>

                {/* Live Interactive Safe Demonstration Runner */}
                <div className="mt-7 border-t border-white/[0.07] pt-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-white">
                        Interactive Safe Demonstration (Isolated Local Sandbox)
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-[#9BA1AE]">
                        {selectedModule.safeDemoSummary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void resetSandbox()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-1.5 text-xs font-medium text-[#A6ACBA] hover:border-white/25 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset Sandbox</span>
                    </button>
                  </div>

                  {/* Scenario Selector Buttons — Populate Inputs & Clear Stale Results (Never Auto-Execute) */}
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={demoRunning}
                      aria-pressed={activeScenarioMode === 'vulnerable'}
                      data-scenario-button="vulnerable"
                      onClick={() => selectScenario('vulnerable')}
                      className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-all disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer ${
                        activeScenarioMode === 'vulnerable'
                          ? 'border-red-500 bg-red-500/25 text-red-100 ring-2 ring-red-500/40'
                          : 'border-red-500/40 bg-red-500/10 text-red-200 hover:bg-red-500/20'
                      }`}
                    >
                      <AlertTriangle className="h-4 w-4 text-red-400" aria-hidden="true" />
                      <span>Test Vulnerable Endpoint</span>
                      {activeScenarioMode === 'vulnerable' && (
                        <span className="ml-0.5 rounded bg-red-500/35 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-red-100">
                          Selected
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={demoRunning}
                      aria-pressed={activeScenarioMode === 'secure'}
                      data-scenario-button="secure"
                      onClick={() => selectScenario('secure')}
                      className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-all disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer ${
                        activeScenarioMode === 'secure'
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-100 ring-2 ring-emerald-500/35'
                          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                      }`}
                    >
                      <Shield className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                      <span>Test Secure Endpoint</span>
                      {activeScenarioMode === 'secure' && (
                        <span className="ml-0.5 rounded bg-emerald-500/30 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-100">
                          Selected
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Active Test Scenario Label & Explanation */}
                  <div
                    data-active-scenario={activeScenarioMode}
                    className={`mt-4 rounded-lg border px-4 py-3 text-xs ${
                      activeScenarioMode === 'vulnerable'
                        ? 'border-red-500/35 bg-red-500/[0.07]'
                        : 'border-emerald-500/35 bg-emerald-500/[0.07]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        data-scenario-label="true"
                        className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${
                          activeScenarioMode === 'vulnerable'
                            ? 'border border-red-500/45 bg-red-500/20 text-red-200'
                            : 'border border-emerald-500/45 bg-emerald-500/20 text-emerald-200'
                        }`}
                      >
                        {activeScenarioSpec.label}
                      </span>
                      {isCustomEdited && (
                        <span className="inline-flex items-center rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                          CUSTOM INPUT EDITED
                        </span>
                      )}
                    </div>
                    <p className="mt-2 leading-relaxed text-[#D0D5DF]">
                      {activeScenarioSpec.explanation}
                    </p>
                  </div>

                  {/* Sandbox Input Controls (Auto-Populated on Scenario Switch, Editable Manually) */}
                  <div
                    className={`mt-3 grid grid-cols-1 gap-4 rounded-lg border bg-[#090B11] p-4 transition-colors sm:grid-cols-2 ${
                      activeScenarioMode === 'vulnerable'
                        ? 'border-red-500/30'
                        : activeScenarioMode === 'secure'
                          ? 'border-emerald-500/30'
                          : 'border-white/[0.08]'
                    }`}
                  >
                    {selectedModule.demoFields.map((field) => {
                      const val = activeDemoInputs[field.key];
                      const inputId = `lab-input-${selectedModule.id}-${field.key}`;
                      return (
                        <div
                          key={field.key}
                          className={
                            selectedModule.demoFields.length === 1 ? 'sm:col-span-2' : undefined
                          }
                        >
                          {field.type === 'boolean' ? (
                            <label
                              htmlFor={inputId}
                              className="flex min-h-[40px] items-center gap-2.5 text-xs font-medium text-[#E2E6EE] cursor-pointer"
                            >
                              <input
                                id={inputId}
                                type="checkbox"
                                checked={Boolean(val)}
                                disabled={demoRunning}
                                onChange={(e) => updateInputField(field.key, e.target.checked)}
                                className="h-4 w-4 rounded border-white/20 bg-[#0D0F16] accent-[#2563EB]"
                              />
                              <span>{field.label}</span>
                            </label>
                          ) : (
                            <>
                              <label
                                htmlFor={inputId}
                                className="block text-xs font-medium text-[#C8CDD8]"
                              >
                                {field.label}
                              </label>
                              {field.type === 'select' && field.options ? (
                                <select
                                  id={inputId}
                                  value={String(val)}
                                  disabled={demoRunning}
                                  onChange={(e) => updateInputField(field.key, e.target.value)}
                                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#0D0F16] px-3 text-xs text-white focus:border-[#3B82F6] focus:outline-none disabled:opacity-60"
                                >
                                  {field.options.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  id={inputId}
                                  type={field.type === 'number' ? 'number' : 'text'}
                                  value={String(val ?? '')}
                                  disabled={demoRunning}
                                  onChange={(e) =>
                                    updateInputField(
                                      field.key,
                                      field.type === 'number'
                                        ? Number(e.target.value)
                                        : e.target.value,
                                    )
                                  }
                                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#0D0F16] px-3 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none disabled:opacity-60"
                                />
                              )}
                            </>
                          )}
                          {field.helper && (
                            <p className="mt-1 text-[11px] text-[#7D8596]">{field.helper}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Explicit Execute Action — Only "Run Test" Submits Requests */}
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={demoRunning}
                      data-run-test-button="true"
                      onClick={() => void runSelectedTest()}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6] disabled:cursor-not-allowed disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {demoRunning ? (
                        <Loader2 className="h-4 w-4 animate-spin text-white" aria-hidden="true" />
                      ) : (
                        <Play className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                      )}
                      <span>{demoRunning ? 'Running Test...' : 'Run Test'}</span>
                    </button>

                    <span className="text-xs text-[#9BA1AE]">
                      Target:{' '}
                      <strong
                        className={
                          activeScenarioMode === 'vulnerable'
                            ? 'text-red-300'
                            : 'text-emerald-300'
                        }
                      >
                        {activeScenarioMode === 'vulnerable'
                          ? 'Vulnerable Endpoint'
                          : 'Secure Endpoint'}
                      </strong>
                      {isCustomEdited ? ' (with custom edited inputs)' : ''}
                    </span>

                    {resetMessage && (
                      <span className="text-xs text-[#9BA1AE]">{resetMessage}</span>
                    )}
                  </div>

                  {demoError && (
                    <p
                      role="alert"
                      className="mt-3 rounded-lg border border-red-500/40 bg-red-500/[0.08] px-3 py-2 text-xs text-red-200"
                    >
                      {demoError}
                    </p>
                  )}

                  {/* Loading Indicator While Sandbox Request Executes */}
                  {demoRunning && (
                    <div
                      role="status"
                      aria-live="polite"
                      data-demo-loading="true"
                      className="mt-4 flex items-center gap-3 rounded-lg border border-white/[0.1] bg-[#0B0D14] px-4 py-4 text-xs text-[#C8CDD8]"
                    >
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#60A5FA]" aria-hidden="true" />
                      <span>
                        Executing{' '}
                        <strong className="font-mono text-white">
                          {runningModeLabel === 'secure'
                            ? 'SECURE TEST SCENARIO'
                            : 'VULNERABLE TEST SCENARIO'}
                        </strong>{' '}
                        against isolated local sandbox...
                      </span>
                    </div>
                  )}

                  {/* Live Sandbox Execution Output — Dynamically Colored by Operation Result */}
                  {!demoRunning && activeDemoResult && activeDemoPresentation && (
                    <div
                      role="status"
                      data-operation-status={activeDemoPresentation.status}
                      data-status-tone={activeDemoPresentation.tone}
                      className={`mt-4 rounded-lg border p-4 transition-colors ${activeDemoPresentation.containerClass}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          {activeDemoPresentation.status === 'blocked' ? (
                            <ShieldBan
                              className={`h-4 w-4 shrink-0 ${activeDemoPresentation.iconColorClass}`}
                              aria-hidden="true"
                            />
                          ) : activeDemoPresentation.status === 'vulnerable' ? (
                            <AlertTriangle
                              className={`h-4 w-4 shrink-0 ${activeDemoPresentation.iconColorClass}`}
                              aria-hidden="true"
                            />
                          ) : activeDemoPresentation.tone === 'amber' ? (
                            <AlertTriangle
                              className={`h-4 w-4 shrink-0 ${activeDemoPresentation.iconColorClass}`}
                              aria-hidden="true"
                            />
                          ) : (
                            <ShieldCheck
                              className={`h-4 w-4 shrink-0 ${activeDemoPresentation.iconColorClass}`}
                              aria-hidden="true"
                            />
                          )}
                          <span className={`font-semibold ${activeDemoPresentation.titleColorClass}`}>
                            {activeDemoPresentation.headingText}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${activeDemoPresentation.badgeClass}`}
                          >
                            {activeDemoPresentation.badgeLabel}
                          </span>
                          <span
                            data-http-status={activeDemoResult.httpStatus}
                            className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${activeDemoPresentation.httpBadgeClass}`}
                          >
                            {activeDemoPresentation.httpLabel}
                          </span>
                        </div>
                      </div>

                      <p className="mt-2.5 text-sm font-medium text-white">
                        {activeDemoResult.summary}
                      </p>

                      {/* Request & Response Details */}
                      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div className="min-w-0 rounded-md border border-white/[0.08] bg-[#090B11] p-3">
                          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8E95A4]">
                            Request Details
                          </p>
                          <pre
                            data-request-details="true"
                            className="mt-1.5 whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-[#C8CDD8]"
                          >
                            {JSON.stringify(activeDemoResult.requestPreview, null, 2)}
                          </pre>
                        </div>

                        <div className="min-w-0 rounded-md border border-white/[0.08] bg-[#090B11] p-3">
                          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8E95A4]">
                            Response Details (HTTP {activeDemoResult.httpStatus})
                          </p>
                          <pre
                            data-response-details="true"
                            className="mt-1.5 whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-[#D0D5DF]"
                          >
                            {JSON.stringify(activeDemoResult.responseBody, null, 2)}
                          </pre>
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-[#C8CDD8]">
                        <strong className="text-white">
                          {activeDemoResult.mode === 'vulnerable'
                            ? 'Security Weakness:'
                            : 'Security Control:'}
                        </strong>{' '}
                        {activeDemoResult.securityNote}
                      </p>

                      {/* Separate Automated Security Test Status Strip (Distinct from Operation Outcome Above) */}
                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/[0.08] bg-[#090B11]/90 px-3.5 py-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[#8E95A4]">Automated Security Test:</span>
                          <span
                            data-test-status={activeModuleTest?.status || 'not_executed'}
                            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${activeModuleTestPresentation.badgeClass}`}
                          >
                            {activeModuleTest?.status === 'passed' ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                            ) : activeModuleTest?.status === 'failed' ? (
                              <XCircle className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                            ) : (
                              <Clock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                            )}
                            <span>{activeModuleTestPresentation.badgeLabel}</span>
                          </span>
                        </div>

                        {activeModuleTest?.status !== 'passed' && (
                          <button
                            type="button"
                            disabled={testsRunning}
                            onClick={() => void runAutomatedTests(selectedModule.id)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] bg-[#11141E] px-2.5 py-1 text-[11px] font-medium text-[#EDEDEF] hover:border-white/25 hover:text-white disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Play className="h-3 w-3 text-[#60A5FA]" aria-hidden="true" />
                            <span>{testsRunning ? 'Verifying...' : 'Verify Security Test'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Syntax-Highlighted Code Comparison */}
                <div className="mt-7 border-t border-white/[0.07] pt-6">
                  <CodeCompareBlock
                    language={selectedModule.language}
                    vulnerableCode={selectedModule.vulnerableCode}
                    secureCode={selectedModule.secureCode}
                    activeView={codeCompareView}
                    onChangeView={setCodeCompareView}
                  />
                </div>

                {/* Module Automated Test Result + Recommendations + Technical Evidence */}
                <div className="mt-7 grid grid-cols-1 gap-6 border-t border-white/[0.07] pt-6 md:grid-cols-2">
                  <div>
                    <h4 className="text-xs font-semibold text-emerald-400">
                      Security Recommendations
                    </h4>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#C8CDD8]">
                      {selectedModule.recommendations.map((rec) => (
                        <li key={rec} className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h4 className="text-xs font-semibold text-[#60A5FA]">
                        Automated Verification State
                      </h4>
                      <div
                        className={`mt-2 rounded-lg border p-3.5 text-xs ${activeModuleTestPresentation.containerClass}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-white">
                            {activeModuleTest?.name || selectedModule.title}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${activeModuleTestPresentation.badgeClass}`}
                          >
                            {activeModuleTest?.status === 'passed' ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                            ) : activeModuleTest?.status === 'failed' ? (
                              <XCircle className="h-3 w-3 text-red-400" aria-hidden="true" />
                            ) : (
                              <Clock className="h-3 w-3 text-amber-300" aria-hidden="true" />
                            )}
                            <span>{activeModuleTestPresentation.badgeLabel}</span>
                          </span>
                        </div>

                        {activeModuleTest?.httpStatusObserved !== null &&
                          activeModuleTest?.httpStatusObserved !== undefined && (
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="text-[#8E95A4]">Simulated Operation:</span>
                              <span
                                className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono font-semibold ${activeModuleObservedPresentation.badgeClass}`}
                              >
                                {activeModuleObservedPresentation.label}
                              </span>
                              <span
                                className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono font-semibold tabular-nums ${activeModuleObservedPresentation.httpBadgeClass}`}
                              >
                                {activeModuleObservedPresentation.httpLabel}
                              </span>
                            </div>
                          )}

                        <p className="mt-2 text-[#9BA1AE]">
                          {activeModuleTest?.details ||
                            'Click "Run Module Test" to execute the live assertion.'}
                        </p>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-[#60A5FA]">
                        Verifiable Source Evidence
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {selectedModule.evidenceFiles.map((file) => {
                          const ghUrl = buildGitHubFileUrl(githubBaseUrl, file.path);
                          return (
                            <li
                              key={file.path}
                              className="flex items-center justify-between gap-2 rounded-md border border-white/[0.06] bg-[#090B11] px-3 py-2"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-mono text-[11px] text-[#E2E6EE]">
                                  {file.path}
                                </p>
                                <p className="text-[11px] text-[#7D8596]">{file.role}</p>
                              </div>
                              {ghUrl ? (
                                <a
                                  href={ghUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-[#60A5FA] hover:underline shrink-0"
                                >
                                  <span>GitHub</span>
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              ) : (
                                <span className="font-mono text-[10px] text-[#6B7280] shrink-0">
                                  In Repo
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 2: AUTOMATED SECURITY TESTING SUITE                          */}
        {/* ================================================================ */}
        {activeTab === 'tests' && (
          <div className="mt-8 space-y-6">
            <div className="flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-white">
                  Automated Security Test Runner
                </h3>
                <p className="mt-1 text-sm text-[#9BA1AE]">
                  Executes real backend assertions against the isolated SQLite sandbox. Results
                  start as <strong className="text-amber-300">Not Executed</strong> until run—no
                  fabricated test badges.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  disabled={testsRunning}
                  onClick={() => void runAutomatedTests()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{testsRunning ? 'Executing Suite...' : 'Execute Live Suite'}</span>
                </button>
              </div>
            </div>

            {testsError && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/35 bg-red-500/[0.08] p-4 text-xs text-red-200"
              >
                {testsError}
              </div>
            )}

            {/* Live Integration Test Table */}
            <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0F16]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Live Integration &amp; Database Security Suite (14 Assertions)
                  </p>
                  <p className="text-xs text-[#8E95A4]">
                    Backed by <code className="font-mono">src/apps/security-lab/backend/securityLabCore.ts</code>{' '}
                    &amp; <code className="font-mono">securityLab.test.ts</code>
                  </p>
                </div>
                <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                  <span className="text-emerald-400">Passed: {testSummary.passed}</span>
                  <span className="text-red-400">Failed: {testSummary.failed}</span>
                  <span className="text-amber-300">Not Executed: {testSummary.notExecuted}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.07] bg-[#090B11] text-[#8E95A4]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Module</th>
                      <th className="px-4 py-3 font-medium">Security Assertion</th>
                      <th className="px-4 py-3 font-medium">Operation Outcome</th>
                      <th className="px-4 py-3 font-medium">Security Test</th>
                      <th className="px-4 py-3 font-medium text-right">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {testsLoading ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-[#7D8596]">
                          Loading security test registry...
                        </td>
                      </tr>
                    ) : (
                      testResults.map((row) => {
                        const observedUi = classifyObservedOperation(
                          row.operationOutcome,
                          row.httpStatusObserved,
                        );
                        const testUi = classifyTestStatus(row.status);
                        return (
                          <tr key={row.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3.5 align-top font-mono text-[#93C5FD] tabular-nums whitespace-nowrap">
                              {row.moduleNumber} · {row.category}
                            </td>
                            <td className="px-4 py-3.5 align-top">
                              <p className="font-medium text-white">{row.name}</p>
                              <p className="mt-1 text-[#8E95A4]">{row.details}</p>
                            </td>
                            <td className="px-4 py-3.5 align-top whitespace-nowrap">
                              {row.httpStatusObserved !== null ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${observedUi.badgeClass}`}
                                  >
                                    {observedUi.tone === 'red' ? (
                                      <ShieldBan className="h-3 w-3 text-red-400" aria-hidden="true" />
                                    ) : observedUi.tone === 'green' ? (
                                      <ShieldCheck className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                                    ) : (
                                      <AlertTriangle className="h-3 w-3 text-amber-300" aria-hidden="true" />
                                    )}
                                    <span>{observedUi.label}</span>
                                  </span>
                                  <span
                                    className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${observedUi.httpBadgeClass}`}
                                  >
                                    {observedUi.httpLabel}
                                  </span>
                                </div>
                              ) : (
                                <span className="font-mono text-[11px] text-amber-300/80">
                                  Not Run
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 align-top whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${testUi.badgeClass}`}
                              >
                                {row.status === 'passed' ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                                ) : row.status === 'failed' ? (
                                  <XCircle className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                                ) : (
                                  <Clock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                                )}
                                <span>
                                  {row.status === 'passed'
                                    ? 'PASSED'
                                    : row.status === 'failed'
                                      ? 'FAILED'
                                      : 'NOT EXECUTED'}
                                </span>
                              </span>
                            </td>
                            <td className="px-4 py-3.5 align-top text-right font-mono text-[#9BA1AE] tabular-nums whitespace-nowrap">
                              {row.durationMs !== null ? `${row.durationMs.toFixed(2)} ms` : '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Standalone Python Pytest + FastAPI TestClient Transparency Card */}
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.04] p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="font-semibold">
                      Python Pytest + FastAPI TestClient Suite — Local CLI Execution Required
                    </span>
                    <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                      NOT EXECUTED IN BROWSER
                    </span>
                  </div>
                  <h4 className="mt-2 font-display text-lg font-semibold text-white">
                    security-lab-fastapi/test_security_lab.py
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#9BA1AE]">
                    Because this hosted preview runs on Node.js without Python <code className="font-mono">pytest</code>{' '}
                    installed in the container, the FastAPI + Pytest suite is honestly marked as{' '}
                    <strong className="text-amber-200">Not Executed in Browser</strong>. The full
                    FastAPI application, 12 Pytest TestClient tests, requirements file, and setup
                    README are included in <code className="font-mono">security-lab-fastapi/</code>{' '}
                    so recruiters can run and verify them locally in seconds:
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <SyntaxCodeBlock
                  language="bash"
                  label="Run FastAPI + Pytest Security Suite & Node.js Tests Locally (see security-lab-fastapi/README.md)"
                  code={`# 1. Run Python FastAPI + Pytest automated security suite
cd security-lab-fastapi
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
pytest -v

# 2. Run TypeScript + Node.js SQLite & frontend security tests
npx tsx --test src/apps/security-lab/backend/securityLab.test.ts src/components/security-lab/securityLabUtils.test.ts`}
                />
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 3: SECURITY REPORTS DIRECTORY (14 REPORTS)                   */}
        {/* ================================================================ */}
        {activeTab === 'reports' && (
          <div className="mt-8 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0F16]">
            <div className="border-b border-white/[0.08] px-6 py-5">
              <h3 className="font-display text-xl font-bold text-white">
                Isolated Lab Security Reports (14 Advisories)
              </h3>
              <p className="mt-1 text-sm text-[#9BA1AE]">
                Select any finding to read the complete vulnerability write-up: severity, potential
                impact, affected component, local sandbox reproduction, remediation, and live
                verification status.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.07] bg-[#090B11] text-[#8E95A4]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Report ID</th>
                    <th className="px-5 py-3 font-medium">Vulnerability Name</th>
                    <th className="px-5 py-3 font-medium">Severity</th>
                    <th className="px-5 py-3 font-medium">Affected Component</th>
                    <th className="px-5 py-3 font-medium">Verification</th>
                    <th className="px-5 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {SECURITY_LAB_MODULES.map((mod) => {
                    const test = testResultByModuleId.get(mod.id);
                    const testUi = classifyTestStatus(test?.status);
                    return (
                      <tr key={mod.id} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-mono text-[#93C5FD] whitespace-nowrap">
                          {mod.report.id}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-white">{mod.report.vulnerabilityName}</p>
                          <p className="mt-0.5 text-[11px] text-[#7D8596]">
                            {mod.report.owaspReference}
                          </p>
                        </td>
                        <td
                          className={`px-5 py-3.5 font-semibold whitespace-nowrap ${severityClass(
                            mod.report.severity,
                          )}`}
                        >
                          {mod.report.severity}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-[11px] text-[#A6ACBA]">
                          {mod.report.affectedComponent}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${testUi.badgeClass}`}
                          >
                            {test?.status === 'passed' ? (
                              <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                            ) : test?.status === 'failed' ? (
                              <XCircle className="h-3 w-3 text-red-400" aria-hidden="true" />
                            ) : (
                              <Clock className="h-3 w-3 text-amber-300" aria-hidden="true" />
                            )}
                            <span>
                              {test?.status === 'passed'
                                ? 'PASSED'
                                : test?.status === 'failed'
                                  ? 'FAILED'
                                  : 'NOT EXECUTED'}
                            </span>
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setReportModalModuleId(mod.id)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-white/[0.12] bg-[#11141E] px-3 py-1 text-xs font-medium text-white hover:border-white/25 cursor-pointer"
                          >
                            <BookOpen className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                            <span>Open Report</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 4: ENGINEERING PROOF & TECHNICAL EVIDENCE                    */}
        {/* ================================================================ */}
        {activeTab === 'engineering' && (
          <div className="mt-8 space-y-8">
            {/* Architecture & Database Relationship Diagrams */}
            <ArchitectureDiagrams />

            {/* Real Code Proof Extracted Directly From Portfolio Projects */}
            <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6 sm:p-7">
              <div className="flex flex-col gap-4 border-b border-white/[0.07] pb-5 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-xs font-medium text-[#60A5FA]">
                    Real Project Engineering Proof
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold text-white">
                    Verifiable Backend Code, Schemas &amp; Tests
                  </h3>
                  <p className="mt-1 text-sm text-[#9BA1AE]">
                    Every excerpt below comes directly from actual source files in JobFlow,
                    DevPulse, CampusConnect, and this repository&apos;s core server.
                  </p>
                </div>
              </div>

              {/* Category Switcher Buttons */}
              <div
                role="tablist"
                aria-label="Engineering proof categories"
                className="mt-5 flex flex-wrap gap-2"
              >
                {ENGINEERING_PROOF_ITEMS.map((item) => {
                  const active = item.id === activeProof.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedProofId(item.id)}
                      className={`min-h-[38px] rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#2563EB] text-white'
                          : 'border border-white/[0.08] bg-[#11141E] text-[#A6ACBA] hover:text-white'
                      }`}
                    >
                      {item.category}
                    </button>
                  );
                })}
              </div>

              {/* Selected Proof Detail + Real Code + Screenshot + Technical Evidence */}
              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#8E95A4]">
                      <span className="font-medium text-[#60A5FA]">{activeProof.project}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeProof.category}</span>
                    </div>
                    <h4 className="mt-1 font-display text-xl font-semibold text-white">
                      {activeProof.title}
                    </h4>
                    <p className="mt-2 text-sm leading-relaxed text-[#C8CDD8]">
                      {activeProof.explanation}
                    </p>
                  </div>

                  <SyntaxCodeBlock
                    code={activeProof.actualCodeExcerpt}
                    language={activeProof.language}
                    label={activeProof.sourcePath}
                  />
                </div>

                <div className="space-y-4 lg:col-span-5">
                  {/* Verified Project Screenshot */}
                  <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#090B11]">
                    <img
                      src={activeProof.screenshotPath}
                      alt={activeProof.screenshotAlt}
                      referrerPolicy="no-referrer"
                      className="aspect-video w-full object-cover"
                    />
                    <div className="border-t border-white/[0.07] px-4 py-3">
                      <p className="text-xs font-medium text-white">
                        {activeProof.project} Live Interface Reference
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#8E95A4]">
                        Interactive full-stack build verifiable in the Projects section above.
                      </p>
                    </div>
                  </div>

                  {/* Source, Test & GitHub Evidence Links */}
                  <div className="rounded-lg border border-white/[0.08] bg-[#090B11] p-4 text-xs space-y-3">
                    <p className="font-semibold text-white">Recruiter Verification Evidence</p>
                    <div>
                      <p className="text-[#7D8596]">Source Implementation</p>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <code className="truncate font-mono text-[#E2E6EE]">
                          {activeProof.sourcePath}
                        </code>
                        {buildGitHubFileUrl(githubBaseUrl, activeProof.sourcePath) && (
                          <a
                            href={buildGitHubFileUrl(githubBaseUrl, activeProof.sourcePath)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#60A5FA] hover:underline shrink-0"
                          >
                            <span>View</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="text-[#7D8596]">Automated Test File</p>
                      <code className="mt-1 block truncate font-mono text-emerald-300">
                        {activeProof.testPath}
                      </code>
                    </div>

                    <div>
                      <p className="text-[#7D8596]">Local Setup README</p>
                      <code className="mt-1 block truncate font-mono text-[#C8CDD8]">
                        security-lab-fastapi/README.md
                      </code>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Professional Security Report Modal */}
      <SecurityReportModal
        module={reportModalModule}
        testResult={
          reportModalModule ? testResultByModuleId.get(reportModalModule.id) : undefined
        }
        onClose={() => setReportModalModuleId(null)}
        onRunModuleTest={(modId) => void runAutomatedTests(modId)}
        runningTest={testsRunning}
      />
    </section>
  );
}
