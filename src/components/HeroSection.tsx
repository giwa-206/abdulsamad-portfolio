import { ArrowRight, Check, Database, Download, Layers, Loader2, Server } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { portfolioConfig } from '../config/portfolioConfig';
import { downloadPortfolioCv } from '../utils/cvDownload';

interface HeroSectionProps {
  onExploreWork: () => void;
  onLetsTalk: () => void;
}

type LayerKey = 'client' | 'api' | 'database';

const ARCHITECTURE_LAYERS: Record<
  LayerKey,
  {
    label: string;
    title: string;
    stack: string;
    fileLabel: string;
    snippet: string;
    caption: string;
  }
> = {
  client: {
    label: 'Interface Layer',
    title: 'React + TypeScript Client',
    stack: 'React · TypeScript · Tailwind CSS',
    fileLabel: 'src/api/applications.ts',
    snippet: `export async function submitApplication(
  jobId: number,
  note: string,
) {
  const res = await fetch(
    \`/api/v1/jobs/\${jobId}/applications\`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cover_note: note }),
    },
  );
  if (!res.ok) throw new Error((await res.json()).detail);
  return res.json();
}`,
    caption: 'Typed frontend requests handle validation, loading states, and predictable API errors.',
  },
  api: {
    label: 'API Gateway',
    title: 'FastAPI REST Service',
    stack: 'Python · FastAPI · Pydantic · RBAC',
    fileLabel: 'app/routers/applications.py',
    snippet: `@router.post("/jobs/{job_id}/applications", status_code=201)
def create_application(
    job_id: int,
    payload: ApplicationCreate,
    user: User = Depends(require_role("applicant")),
    db: Session = Depends(get_db),
):
    return application_service.submit(
        db=db, job_id=job_id, user_id=user.id, data=payload
    )`,
    caption: 'Role-protected endpoints enforce schemas, auth boundaries, and clean HTTP semantics.',
  },
  database: {
    label: 'Persistence Layer',
    title: 'PostgreSQL / MySQL Schema',
    stack: 'SQL · MySQL · PostgreSQL',
    fileLabel: 'schema/applications.sql',
    snippet: `CREATE TABLE applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  job_id INT NOT NULL REFERENCES jobs(id),
  applicant_id INT NOT NULL REFERENCES users(id),
  status ENUM('pending','accepted','rejected')
    DEFAULT 'pending',
  UNIQUE KEY uq_job_applicant (job_id, applicant_id)
);`,
    caption: 'Relational constraints and targeted indexes preserve data integrity under concurrency.',
  },
};

export function HeroSection({ onExploreWork, onLetsTalk }: HeroSectionProps) {
  const { personal, cv } = portfolioConfig;
  const [selectedLayer, setSelectedLayer] = useState<LayerKey>('api');
  const [cvState, setCvState] = useState<'idle' | 'downloading' | 'downloaded'>('idle');
  const activeSpec = ARCHITECTURE_LAYERS[selectedLayer];

  const handleCvDownload = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (cvState === 'downloading') return;
    setCvState('downloading');
    try {
      await downloadPortfolioCv({
        primaryUrl: cv.downloadEndpoint,
        fallbackUrl: cv.pdfUrl,
        fileName: cv.defaultFileName,
      });
      setCvState('downloaded');
      window.setTimeout(() => setCvState('idle'), 2600);
    } catch {
      setCvState('idle');
      window.location.assign(cv.pdfUrl);
    }
  };

  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative overflow-hidden border-b border-white/[0.06]"
    >
      {/* Subtle architectural radial lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[440px] w-[780px] -translate-x-1/2 rounded-full bg-[#2563EB]/[0.09] blur-[110px]"
      />

      <div className="relative mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-stretch lg:gap-10">
          {/* Left Column: Identity, Headline, Actions */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-center lg:col-span-6"
          >
            {/* Quiet unboxed availability & identity metadata */}
            <div className="mb-6 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#9BA1AE]">
              <span className="font-medium text-[#EDEDEF]">{personal.name}</span>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <span>{personal.role}</span>
              {personal.location && (
                <>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <span>{personal.location}</span>
                </>
              )}
            </div>

            <div className="mb-5 flex items-center gap-2 text-xs font-medium text-[#93C5FD]">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rounded-full border border-[#60A5FA] bg-[#2563EB]/40"
              />
              <span>Availability: {personal.availability}</span>
            </div>

            <h1
              id="hero-heading"
              className="font-display text-[clamp(2.35rem,4.3vw,3.75rem)] font-bold leading-[1.08] tracking-[-0.03em] text-white"
            >
              {personal.heroHeading}
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#A6ACBA] sm:text-lg">
              {personal.heroSubheading}
            </p>

            {/* Clear CTA hierarchy: 1 primary CTA + 2 secondary actions */}
            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onExploreWork}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore My Work</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <a
                href={cv.pdfUrl}
                download={cv.defaultFileName}
                onClick={handleCvDownload}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/[0.12] bg-[#11131A] px-5 py-2.5 text-sm font-medium text-[#EDEDEF] hover:border-white/25 hover:bg-[#161923] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {cvState === 'downloading' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#60A5FA]" aria-hidden="true" />
                ) : cvState === 'downloaded' ? (
                  <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4 text-[#9BA1AE]" aria-hidden="true" />
                )}
                <span>
                  {cvState === 'downloading'
                    ? 'Downloading CV...'
                    : cvState === 'downloaded'
                      ? 'CV Downloaded'
                      : 'Download My CV'}
                </span>
              </a>

              <button
                type="button"
                onClick={onLetsTalk}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-[#9BA1AE] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Let&apos;s Talk
              </button>
            </div>
          </motion.div>

          {/* Right Column: Interactive Animated Full-Stack Architecture Illustration */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col lg:col-span-6"
          >
            <div className="flex h-full flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0E1017] p-5 sm:p-6">
              {/* Top Interactive Architecture Flow Diagram */}
              <div>
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
                  <div>
                    <p className="text-xs font-medium text-[#9BA1AE]">Full-Stack System Flow</p>
                    <p className="mt-0.5 text-sm font-semibold text-white">
                      Inspect any layer to view implementation code
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#6B7280] whitespace-nowrap">
                    Client → API → DB
                  </span>
                </div>

                {/* Interconnected Nodes + Animated SVG Signal Paths */}
                <div className="relative mt-5">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 540 52"
                    className="hidden sm:block w-full h-11 overflow-visible"
                  >
                    <defs>
                      <linearGradient id="flowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.25" />
                        <stop offset="50%" stopColor="#60A5FA" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.25" />
                      </linearGradient>
                    </defs>
                    <line
                      x1="90"
                      y1="26"
                      x2="450"
                      y2="26"
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                    />
                    <motion.line
                      x1="90"
                      y1="26"
                      x2="450"
                      y2="26"
                      stroke="url(#flowGrad)"
                      strokeWidth="2"
                      initial={{ pathLength: 0.25, opacity: 0.5 }}
                      animate={{ pathLength: [0.2, 1, 0.2], opacity: [0.4, 0.95, 0.4] }}
                      transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                    />
                    <motion.circle
                      r="3.5"
                      cy="26"
                      fill="#60A5FA"
                      initial={{ cx: 90 }}
                      animate={{ cx: [90, 270, 450] }}
                      transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                    />
                    <circle cx="90" cy="26" r="4" fill="#161923" stroke="#60A5FA" strokeWidth="1.5" />
                    <circle cx="270" cy="26" r="4" fill="#161923" stroke="#60A5FA" strokeWidth="1.5" />
                    <circle cx="450" cy="26" r="4" fill="#161923" stroke="#60A5FA" strokeWidth="1.5" />
                  </svg>

                  <div
                    role="tablist"
                    aria-label="Full-stack architecture layers"
                    className="grid grid-cols-3 gap-2.5 sm:-mt-1"
                  >
                    {(
                      [
                        { key: 'client', title: 'Frontend UI', subtitle: 'React · TS', Icon: Layers },
                        { key: 'api', title: 'REST API', subtitle: 'FastAPI', Icon: Server },
                        { key: 'database', title: 'Database', subtitle: 'SQL Store', Icon: Database },
                      ] as const
                    ).map(({ key, title, subtitle, Icon }) => {
                      const active = selectedLayer === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedLayer(key)}
                          className={`flex flex-col items-start rounded-lg border px-3 py-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#3B82F6]/60 bg-[#151A28] text-white'
                              : 'border-white/[0.07] bg-[#11131B] text-[#9BA1AE] hover:border-white/[0.16] hover:text-white'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 mb-2 ${active ? 'text-[#60A5FA]' : 'text-[#6B7280]'}`}
                            aria-hidden="true"
                          />
                          <span className="text-xs sm:text-sm font-semibold leading-tight">
                            {title}
                          </span>
                          <span className="mt-0.5 font-mono text-[11px] text-[#7D8596]">
                            {subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Code & Schema Inspector Panel */}
              <div className="mt-5 rounded-lg border border-white/[0.07] bg-[#090B10] p-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
                  <span className="font-mono text-xs text-[#93C5FD] truncate">
                    {activeSpec.fileLabel}
                  </span>
                  <span className="text-xs text-[#7D8596] whitespace-nowrap shrink-0">
                    {activeSpec.stack}
                  </span>
                </div>
                <pre className="mt-3 overflow-x-auto font-mono text-[12px] leading-relaxed text-[#D7DCE5]">
                  <code>{activeSpec.snippet}</code>
                </pre>
                <p className="mt-3 pt-3 border-t border-white/[0.06] text-xs leading-relaxed text-[#8E95A4]">
                  {activeSpec.caption}
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
