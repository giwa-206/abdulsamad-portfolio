import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  ExternalLink,
  Info,
  Layers,
  Maximize2,
  Server,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { portfolioConfig, type ProjectConfig } from '../config/portfolioConfig';
import { sanitizeExternalUrl } from '../utils/portfolioLogic';

interface ProjectDetailPageProps {
  project: ProjectConfig;
  onBack: () => void;
  onSelectProject: (slug: string) => void;
  onOpenLiveDemo: (slug: string) => void;
}

const METHOD_COLORS: Record<string, string> = {
  GET: 'text-[#60A5FA]',
  POST: 'text-[#34D399]',
  PATCH: 'text-[#FBBF24]',
  PUT: 'text-[#FBBF24]',
  DELETE: 'text-[#F87171]',
};

export function ProjectDetailPage({
  project,
  onBack,
  onSelectProject,
  onOpenLiveDemo,
}: ProjectDetailPageProps) {
  const [selectedEndpointIdx, setSelectedEndpointIdx] = useState(0);
  const [selectedArchNodeIdx, setSelectedArchNodeIdx] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);
  const [configNotice, setConfigNotice] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setSelectedEndpointIdx(0);
    setSelectedArchNodeIdx(0);
    setConfigNotice(null);
    setImageError(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [project.slug]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  const currentIdx = portfolioConfig.projects.findIndex((p) => p.slug === project.slug);
  const prevProject =
    portfolioConfig.projects[
      (currentIdx - 1 + portfolioConfig.projects.length) % portfolioConfig.projects.length
    ];
  const nextProject =
    portfolioConfig.projects[(currentIdx + 1) % portfolioConfig.projects.length];

  const isInternalDemo = project.liveDemoUrl.startsWith('/projects/');
  const safeDemo = isInternalDemo ? null : sanitizeExternalUrl(project.liveDemoUrl);
  const activeEndpoint = project.apiEndpoints[selectedEndpointIdx] || project.apiEndpoints[0];
  const activeArchNode = project.architectureNodes[selectedArchNodeIdx] || project.architectureNodes[0];

  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      {/* Breadcrumb & Back Control */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-white/[0.08]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[#9BA1AE] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Projects</span>
        </button>

        <nav aria-label="Breadcrumb" className="text-xs text-[#7D8596]">
          <span>Portfolio</span>
          <span aria-hidden="true" className="mx-2">
            /
          </span>
          <span>Projects</span>
          <span aria-hidden="true" className="mx-2">
            /
          </span>
          <span className="text-[#EDEDEF]">{project.name}</span>
        </nav>
      </div>

      {/* 1. Project Overview Header */}
      <header className="mt-10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9BA1AE]">
          <span className="font-mono text-[#60A5FA] tabular-nums">Project {project.number}</span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span>{project.category}</span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span>{project.statusLabel}</span>
        </div>

        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          {project.name}
        </h1>

        <p className="mt-5 max-w-3xl text-base leading-relaxed text-[#B2B8C5] sm:text-lg">
          {project.overview}
        </p>

        {/* Technologies Used (unboxed monospace list) */}
        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono text-[#8E95A4]">
          <span className="text-[#60A5FA]">Stack:</span>
          <span>{project.stack.join(' · ')}</span>
        </div>

        {/* Live Demo Link */}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {isInternalDemo ? (
            <a
              href={project.liveDemoUrl}
              onClick={(e) => {
                e.preventDefault();
                onOpenLiveDemo(project.slug);
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Launch Live Demo</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : safeDemo ? (
            <a
              href={safeDemo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors whitespace-nowrap"
            >
              <span>Launch Live Demo</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() =>
                setConfigNotice(
                  `Live Demo URL for ${project.name} is currently set to ${project.liveDemoUrl}. Replace it in src/config/portfolioConfig.ts.`,
                )
              }
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Launch Live Demo</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {configNotice && (
          <div
            role="status"
            className="mt-5 flex items-start justify-between gap-3 rounded-lg border border-[#3B82F6]/30 bg-[#101626] p-3.5 text-xs text-[#DCE7FA]"
          >
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]" aria-hidden="true" />
              <span>{configNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setConfigNotice(null)}
              aria-label="Close notice"
              className="text-[#9BA1AE] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </header>

      {/* Hero Screenshot Preview */}
      <section aria-label="Product screenshots" className="mt-10">
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0F16]">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0A0C12]">
            {!imageError ? (
              <img
                src={project.mockupImage}
                alt={project.mockupAlt}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="h-full w-full object-cover object-center scale-[1.05]"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[#9BA1AE]">
                {project.name} Interface Preview
              </div>
            )}
            <button
              type="button"
              onClick={() =>
                setLightboxImage({
                  src: project.mockupImage,
                  title: project.screenshots[0]?.title || project.name,
                })
              }
              aria-label={`Open full-screen screenshot for ${project.name}`}
              className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#090A0F]/85 px-3 py-2 text-xs font-medium text-white backdrop-blur-sm hover:bg-[#131722] cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Expand Preview</span>
            </button>
          </div>
          {project.screenshots[0] && (
            <div className="border-t border-white/[0.06] px-5 py-3.5">
              <p className="text-sm font-medium text-white">{project.screenshots[0].title}</p>
              <p className="mt-1 text-xs text-[#9BA1AE]">{project.screenshots[0].caption}</p>
            </div>
          )}
        </div>
      </section>

      {/* 2 & 3. Problem Being Solved & Solution */}
      <section className="mt-14 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08] md:grid-cols-2">
        <div className="bg-[#0D0F16] p-6 sm:p-8">
          <h2 className="font-display text-lg font-semibold text-white">Problem Being Solved</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#A6ACBA]">{project.problem}</p>
        </div>
        <div className="bg-[#0D0F16] p-6 sm:p-8">
          <h2 className="font-display text-lg font-semibold text-white">Engineering Solution</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#A6ACBA]">{project.solution}</p>
        </div>
      </section>

      {/* 4. Key Features & 5. Technologies Used */}
      <section className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <h2 className="font-display text-2xl font-bold text-white">Key Features</h2>
          <ul className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {project.features.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-3 rounded-lg border border-white/[0.07] bg-[#0D0F16] p-4 text-sm leading-relaxed text-[#D0D5DF]"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]"
                  aria-hidden="true"
                />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-4">
          <h2 className="font-display text-2xl font-bold text-white">Technologies Used</h2>
          <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
            <ul className="divide-y divide-white/[0.06]">
              {project.stack.map((tech) => (
                <li
                  key={tech}
                  className="flex items-center justify-between py-2.5 text-sm text-[#DCE0E8]"
                >
                  <span className="font-medium">{tech}</span>
                  <span className="font-mono text-xs text-[#6B7280]">Core Stack</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 6. Architecture Overview Diagram */}
      <section className="mt-16 pt-14 border-t border-white/[0.08]">
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-[#60A5FA]">System Architecture</p>
          <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
            Architecture Overview
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#9BA1AE]">
            {project.architectureSummary}
          </p>
        </div>

        <div className="mt-8 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5 sm:p-7">
          <div
            role="tablist"
            aria-label={`${project.name} architecture layers`}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            {project.architectureNodes.map((node, index) => {
              const isSelected = selectedArchNodeIdx === index;
              const Icon =
                node.layer === 'Client'
                  ? Layers
                  : node.layer === 'Data'
                    ? Database
                    : Server;
              return (
                <button
                  key={node.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedArchNodeIdx(index)}
                  className={`flex flex-col items-start rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#3B82F6]/60 bg-[#141A29] text-white'
                      : 'border-white/[0.07] bg-[#10131C] text-[#9BA1AE] hover:border-white/[0.16] hover:text-white'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="font-mono text-[11px] text-[#60A5FA]">
                      0{index + 1} · {node.layer}
                    </span>
                    <Icon className="h-4 w-4 text-[#7D8596]" aria-hidden="true" />
                  </div>
                  <span className="mt-3 text-sm font-semibold text-white">{node.title}</span>
                </button>
              );
            })}
          </div>

          {activeArchNode && (
            <div className="mt-5 rounded-lg border border-white/[0.06] bg-[#090B10] p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#60A5FA] font-mono">
                <span>{activeArchNode.layer} Layer</span>
                <span aria-hidden="true">·</span>
                <span className="text-white">{activeArchNode.title}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#B2B8C5]">{activeArchNode.detail}</p>
            </div>
          )}
        </div>
      </section>

      {/* 7. Database Design Illustration */}
      <section className="mt-16 pt-14 border-t border-white/[0.08]">
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-[#60A5FA]">
            Relational Schema · {project.databaseEngine}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
            Database Design Illustration
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#9BA1AE]">
            {project.databaseSummary}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {project.databaseTables.map((table) => (
            <div
              key={table.name}
              className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0F16]"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#121622] px-4 py-3">
                <span className="font-mono text-sm font-semibold text-white">{table.name}</span>
                <span className="font-mono text-[11px] text-[#7D8596]">
                  {project.databaseEngine}
                </span>
              </div>
              <div className="divide-y divide-white/[0.05] px-4 py-1">
                {table.columns.map((col) => (
                  <div
                    key={col.name}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[#E2E6EE]">{col.name}</span>
                      {col.references && (
                        <span className="ml-2 font-mono text-[11px] text-[#60A5FA]">
                          → {col.references}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {col.constraint && (
                        <span className="font-mono text-[10px] font-medium text-[#93C5FD]">
                          {col.constraint}
                        </span>
                      )}
                      <span className="font-mono text-[11px] text-[#7D8596]">{col.type}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 8. API Functionality Explorer */}
      <section className="mt-16 pt-14 border-t border-white/[0.08]">
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-[#60A5FA]">REST API Contracts</p>
          <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
            API Functionality
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#9BA1AE]">{project.apiSummary}</p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Endpoint Selector List */}
          <div
            role="tablist"
            aria-label={`${project.name} API endpoints`}
            className="flex flex-col gap-2.5 lg:col-span-5"
          >
            {project.apiEndpoints.map((ep, idx) => {
              const selected = selectedEndpointIdx === idx;
              return (
                <button
                  key={`${ep.method}-${ep.path}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSelectedEndpointIdx(idx)}
                  className={`rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#3B82F6]/60 bg-[#141A29]'
                      : 'border-white/[0.08] bg-[#0D0F16] hover:border-white/[0.16]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        METHOD_COLORS[ep.method] || 'text-white'
                      }`}
                    >
                      {ep.method}
                    </span>
                    <span className="font-mono text-[11px] text-[#7D8596]">{ep.auth}</span>
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-white break-all">{ep.path}</p>
                  <p className="mt-1.5 text-xs text-[#9BA1AE]">{ep.summary}</p>
                </button>
              );
            })}
          </div>

          {/* Selected Endpoint Payload Preview */}
          {activeEndpoint && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5 sm:p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.07]">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-mono text-xs font-bold ${
                      METHOD_COLORS[activeEndpoint.method] || 'text-white'
                    }`}
                  >
                    {activeEndpoint.method}
                  </span>
                  <code className="font-mono text-xs sm:text-sm text-white break-all">
                    {activeEndpoint.path}
                  </code>
                </div>
                <span className="font-mono text-xs text-[#93C5FD]">{activeEndpoint.auth}</span>
              </div>

              <p className="mt-4 text-sm text-[#B2B8C5]">{activeEndpoint.summary}</p>

              {activeEndpoint.requestExample && (
                <div className="mt-5">
                  <p className="font-mono text-xs text-[#7D8596]">Request Payload (JSON)</p>
                  <pre className="mt-2 overflow-x-auto rounded-lg border border-white/[0.06] bg-[#090A0F] p-4 font-mono text-xs leading-relaxed text-[#D7DCE5]">
                    <code>{activeEndpoint.requestExample}</code>
                  </pre>
                </div>
              )}

              <div className="mt-5">
                <p className="font-mono text-xs text-[#7D8596]">Response Payload (JSON)</p>
                <pre className="mt-2 overflow-x-auto rounded-lg border border-white/[0.06] bg-[#090A0F] p-4 font-mono text-xs leading-relaxed text-[#C7E0FA]">
                  <code>{activeEndpoint.responseExample}</code>
                </pre>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 10 & 11. Challenges Encountered & What I Learned */}
      <section className="mt-16 grid grid-cols-1 gap-10 pt-14 border-t border-white/[0.08] lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h2 className="font-display text-2xl font-bold text-white">Challenges Encountered</h2>
          <div className="mt-5 space-y-4">
            {project.challenges.map((challenge) => (
              <div
                key={challenge.title}
                className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5"
              >
                <h3 className="text-base font-semibold text-white">{challenge.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#9BA1AE]">{challenge.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6">
          <h2 className="font-display text-2xl font-bold text-white">What I Learned</h2>
          <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6">
            <ul className="space-y-4">
              {project.learnings.map((item, idx) => (
                <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-[#C8CDD8]">
                  <span className="font-mono text-xs text-[#60A5FA] tabular-nums mt-0.5">
                    0{idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Previous / Next Project Navigation */}
      <nav
        aria-label="Adjacent projects"
        className="mt-16 grid grid-cols-1 gap-4 pt-10 border-t border-white/[0.08] sm:grid-cols-2"
      >
        <button
          type="button"
          onClick={() => onSelectProject(prevProject.slug)}
          className="flex flex-col items-start rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5 text-left hover:border-white/20 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 text-xs text-[#8E95A4]">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Previous Project</span>
          </span>
          <span className="mt-1.5 font-display text-lg font-semibold text-white">
            {prevProject.name}
          </span>
          <span className="text-xs text-[#9BA1AE]">{prevProject.category}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectProject(nextProject.slug)}
          className="flex flex-col items-end rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5 text-right hover:border-white/20 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 text-xs text-[#8E95A4]">
            <span>Next Project</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="mt-1.5 font-display text-lg font-semibold text-white">
            {nextProject.name}
          </span>
          <span className="text-xs text-[#9BA1AE]">{nextProject.category}</span>
        </button>
      </nav>

      {/* Fullscreen Lightbox Modal */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-8"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-5xl w-full overflow-hidden rounded-xl border border-white/[0.14] bg-[#0B0C10]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <p className="text-sm font-medium text-white">{lightboxImage.title}</p>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Close fullscreen preview"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#9BA1AE] hover:bg-white/[0.08] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[80vh] object-contain bg-[#090A0F]"
            />
          </div>
        </div>
      )}
    </article>
  );
}
