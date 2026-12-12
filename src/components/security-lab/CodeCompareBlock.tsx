import { AlertTriangle, Check, Copy, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { tokenizeCodeLine, type CodeToken } from './securityLabUtils';

function tokenColorClass(type: CodeToken['type']): string {
  switch (type) {
    case 'comment':
      return 'text-[#6E778A] italic';
    case 'string':
      return 'text-emerald-300';
    case 'keyword':
      return 'text-[#60A5FA]';
    case 'decorator':
      return 'text-amber-300';
    case 'number':
      return 'text-violet-300';
    default:
      return 'text-[#E2E6EE]';
  }
}

export function SyntaxCodeBlock({
  code,
  language,
  label,
  tone = 'neutral',
}: {
  code: string;
  language: string;
  label?: string;
  tone?: 'neutral' | 'vulnerable' | 'secure';
}) {
  const [copied, setCopied] = useState(false);
  const lines = code.trimEnd().split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const borderTone =
    tone === 'vulnerable'
      ? 'border-amber-500/35'
      : tone === 'secure'
        ? 'border-emerald-500/30'
        : 'border-white/[0.08]';

  const headerTone =
    tone === 'vulnerable'
      ? 'bg-amber-500/[0.07] text-amber-200'
      : tone === 'secure'
        ? 'bg-emerald-500/[0.06] text-emerald-200'
        : 'bg-white/[0.02] text-[#A6ACBA]';

  return (
    <div className={`overflow-hidden rounded-lg border ${borderTone} bg-[#090B11]`}>
      <div
        className={`flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-2.5 text-xs ${headerTone}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {tone === 'vulnerable' && (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
          )}
          {tone === 'secure' && (
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
          )}
          <span className="truncate font-medium">{label || language.toUpperCase()}</span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span className="font-mono text-[11px] opacity-80">{language}</span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code snippet"
          className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px] font-medium text-[#C8CDD8] hover:bg-white/[0.06] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <div className="overflow-x-auto p-4">
        <pre className="font-mono text-[12.5px] leading-relaxed">
          <code>
            {lines.map((line, index) => {
              const tokens = tokenizeCodeLine(line);
              return (
                <div key={index} className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="w-6 shrink-0 select-none text-right text-[#4D5566] tabular-nums"
                  >
                    {index + 1}
                  </span>
                  <span className="whitespace-pre">
                    {tokens.length === 0
                      ? ' '
                      : tokens.map((token, tIdx) => (
                          <span key={tIdx} className={tokenColorClass(token.type)}>
                            {token.text}
                          </span>
                        ))}
                  </span>
                </div>
              );
            })}
          </code>
        </pre>
      </div>
    </div>
  );
}

interface CodeCompareBlockProps {
  language: 'python' | 'typescript';
  vulnerableCode: string;
  secureCode: string;
  activeView: 'vulnerable' | 'secure';
  onChangeView: (view: 'vulnerable' | 'secure') => void;
}

export function CodeCompareBlock({
  language,
  vulnerableCode,
  secureCode,
  activeView,
  onChangeView,
}: CodeCompareBlockProps) {
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-white">
            Vulnerable Implementation vs. Secure Implementation
          </h4>
          <p className="mt-0.5 text-xs text-[#8E95A4]">
            Switch between the anti-pattern and hardened backend implementation.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Compare vulnerable and secure implementations"
          className="inline-flex rounded-lg border border-white/[0.08] bg-[#090A0F] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'vulnerable'}
            onClick={() => onChangeView('vulnerable')}
            className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'vulnerable'
                ? 'bg-amber-500/20 text-amber-200'
                : 'text-[#9BA1AE] hover:text-white'
            }`}
          >
            Vulnerable Code
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'secure'}
            onClick={() => onChangeView('secure')}
            className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'secure'
                ? 'bg-emerald-500/20 text-emerald-200'
                : 'text-[#9BA1AE] hover:text-white'
            }`}
          >
            Secure Code
          </button>
        </div>
      </div>

      {activeView === 'vulnerable' ? (
        <SyntaxCodeBlock
          code={vulnerableCode}
          language={language}
          label="Vulnerable Implementation (Sandbox Demonstration)"
          tone="vulnerable"
        />
      ) : (
        <SyntaxCodeBlock
          code={secureCode}
          language={language}
          label="Secure Implementation (Hardened Pattern)"
          tone="secure"
        />
      )}
    </div>
  );
}
