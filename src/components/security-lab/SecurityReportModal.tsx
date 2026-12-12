import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileWarning,
  Play,
  ShieldBan,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect } from 'react';
import type { AutomatedTestCaseResult } from '../../apps/security-lab/backend/securityLabCore';
import type { SecurityModuleSpec } from './securityLabCatalog';
import { classifyObservedOperation, classifyTestStatus } from './securityLabUtils';

interface SecurityReportModalProps {
  module: SecurityModuleSpec | null;
  testResult?: AutomatedTestCaseResult;
  onClose: () => void;
  onRunModuleTest: (moduleId: string) => void;
  runningTest: boolean;
}

function severityTextClass(severity: SecurityModuleSpec['severity']): string {
  if (severity === 'Critical') return 'text-red-400';
  if (severity === 'High') return 'text-amber-300';
  return 'text-amber-200';
}

export function SecurityReportModal({
  module,
  testResult,
  onClose,
  onRunModuleTest,
  runningTest,
}: SecurityReportModalProps) {
  useEffect(() => {
    if (!module) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [module, onClose]);

  if (!module) return null;
  const { report } = module;
  const testUi = classifyTestStatus(testResult?.status);
  const observedUi = classifyObservedOperation(
    testResult?.operationOutcome,
    testResult?.httpStatusObserved,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="security-report-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-white/[0.12] bg-[#0D0F16] text-[#EDEDEF] shadow-2xl">
        {/* Report Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-white/[0.08] bg-[#0D0F16]/95 px-6 py-5 backdrop-blur-sm">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#8E95A4]">
              <span className="font-mono text-[#C8CDD8]">{report.id}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${severityTextClass(report.severity)}`}>
                Severity: {report.severity}
              </span>
              <span aria-hidden="true">·</span>
              <span>Isolated Lab Advisory</span>
            </div>
            <h3
              id="security-report-title"
              className="mt-1.5 font-display text-xl font-bold text-white"
            >
              {report.vulnerabilityName}
            </h3>
            <p className="mt-1 text-xs text-[#9BA1AE]">{report.owaspReference}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close security report"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-[#11131A] text-[#C8CDD8] hover:border-white/25 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Report Body */}
        <div className="divide-y divide-white/[0.07] px-6 py-2">
          <div className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-12">
            <p className="text-xs font-semibold text-[#60A5FA] sm:col-span-4">Affected Component</p>
            <p className="font-mono text-xs text-white sm:col-span-8">{report.affectedComponent}</p>
          </div>

          <div className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-12">
            <p className="text-xs font-semibold text-[#60A5FA] sm:col-span-4">Description</p>
            <p className="text-sm leading-relaxed text-[#C8CDD8] sm:col-span-8">
              {report.description}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-12">
            <p className="text-xs font-semibold text-red-400 sm:col-span-4">Potential Impact</p>
            <p className="text-sm leading-relaxed text-[#C8CDD8] sm:col-span-8">
              {report.potentialImpact}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-12">
            <p className="text-xs font-semibold text-amber-300 sm:col-span-4">
              Isolated Lab Reproduction
            </p>
            <ol className="space-y-2 text-sm leading-relaxed text-[#C8CDD8] sm:col-span-8 list-decimal pl-4">
              {report.reproductionSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-12">
            <p className="text-xs font-semibold text-emerald-400 sm:col-span-4">Remediation</p>
            <p className="text-sm leading-relaxed text-[#C8CDD8] sm:col-span-8">
              {report.remediation}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-12">
            <p className="text-xs font-semibold text-[#60A5FA] sm:col-span-4">Verification Test</p>
            <div className="space-y-3 sm:col-span-8">
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 ${testUi.containerClass}`}
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${testUi.badgeClass}`}
                    >
                      {testResult?.status === 'passed' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      ) : testResult?.status === 'failed' ? (
                        <XCircle className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                      )}
                      <span>{testUi.badgeLabel}</span>
                    </span>

                    {testResult?.httpStatusObserved !== null &&
                      testResult?.httpStatusObserved !== undefined && (
                        <>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${observedUi.badgeClass}`}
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
                            className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${observedUi.httpBadgeClass}`}
                          >
                            {observedUi.httpLabel}
                          </span>
                        </>
                      )}
                  </div>
                  <p className="text-xs text-[#9BA1AE]">
                    {testResult?.details ||
                      'Run the live assertion to verify this remediation against the isolated sandbox.'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={runningTest}
                  onClick={() => onRunModuleTest(module.id)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{runningTest ? 'Running...' : 'Run Verification Test'}</span>
                </button>
              </div>

              <div className="rounded-lg border border-white/[0.07] bg-[#090B11] px-4 py-2.5">
                <p className="text-[11px] text-[#7D8596]">Local CLI Verification Command</p>
                <code className="mt-1 block overflow-x-auto font-mono text-xs text-[#C8CDD8]">
                  {report.verificationCommand}
                </code>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Disclaimer */}
        <div className="flex items-center justify-between gap-4 border-t border-white/[0.08] bg-[#0A0C12] px-6 py-4 text-xs text-[#7D8596]">
          <span className="inline-flex items-center gap-2">
            <FileWarning className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            Experimental local lab report using synthetic records only — not a third-party audit.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/[0.1] px-3.5 py-1.5 text-xs font-medium text-[#EDEDEF] hover:border-white/25 cursor-pointer whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
