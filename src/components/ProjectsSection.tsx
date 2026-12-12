import { ArrowUpRight, Code2, ExternalLink, Info, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { portfolioConfig, type ProjectConfig } from '../config/portfolioConfig';
import { sanitizeExternalUrl } from '../utils/portfolioLogic';

interface ProjectsSectionProps {
  onSelectProject: (slug: string) => void;
  onOpenLiveDemo: (slug: string) => void;
}

export function ProjectsSection({ onSelectProject, onOpenLiveDemo }: ProjectsSectionProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [configNotice, setConfigNotice] = useState<{
    projectName: string;
    linkType: 'Live Demo';
    placeholder: string;
  } | null>(null);

  const handleConfigurableLink = (
    project: ProjectConfig,
    linkType: 'Live Demo',
    rawUrl: string,
  ) => {
    const safeUrl = sanitizeExternalUrl(rawUrl);
    if (!safeUrl) {
      setConfigNotice({
        projectName: project.name,
        linkType,
        placeholder: rawUrl,
      });
    }
  };

  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      className="border-b border-white/[0.06] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#60A5FA]">Featured Projects</p>
          <h2
            id="projects-heading"
            className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
          >
            Practical Systems Built End to End.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#9BA1AE]">
            Each project below represents a real full-stack architecture covering relational
            database design, REST API implementation, and clean user workflows. Select any project
            to inspect its architecture, database schema, and API endpoints.
          </p>
        </div>

        {/* Configurable Link Guidance Notice (Zero Dead Clicks) */}
        {configNotice && (
          <div
            role="status"
            className="mt-8 flex items-start justify-between gap-4 rounded-xl border border-[#3B82F6]/30 bg-[#101626] p-4 text-sm text-[#DCE7FA]"
          >
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]" aria-hidden="true" />
              <div>
                <p className="font-medium text-white">
                  {configNotice.projectName} — {configNotice.linkType} URL is configurable
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#A6B7D4]">
                  This link currently uses the placeholder{' '}
                  <code className="font-mono text-[#93C5FD]">{configNotice.placeholder}</code>.
                  Update it anytime in{' '}
                  <code className="font-mono text-white">src/config/portfolioConfig.ts</code> to
                  connect your live deployment URL.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfigNotice(null)}
              aria-label="Dismiss configuration notice"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9BA1AE] hover:bg-white/[0.06] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Project Showcases */}
        <div className="mt-14 space-y-12">
          {portfolioConfig.projects.map((project, idx) => {
            const isInternalDemo = project.liveDemoUrl.startsWith('/projects/');
            const safeDemo = isInternalDemo ? null : sanitizeExternalUrl(project.liveDemoUrl);
            const isReversed = idx % 2 === 1;
            const imageFailed = failedImages[project.id];

            return (
              <motion.article
                key={project.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0F16] transition-colors hover:border-white/[0.15]"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-stretch">
                  {/* Mockup Visual Column */}
                  <div
                    className={`relative overflow-hidden bg-[#0A0C12] lg:col-span-6 ${
                      isReversed ? 'lg:order-2 lg:border-l' : 'lg:border-r'
                    } border-b border-white/[0.07] lg:border-b-0`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProject(project.slug)}
                      aria-label={`View ${project.name} technical case study`}
                      className="group relative block h-full w-full min-h-[240px] sm:min-h-[320px] overflow-hidden text-left cursor-pointer"
                    >
                      {!imageFailed ? (
                        <img
                          src={project.mockupImage}
                          alt={project.mockupAlt}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [project.id]: true }))
                          }
                          className="h-full w-full object-cover object-[center_45%] scale-[1.01] transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="flex h-full min-h-[280px] flex-col items-center justify-center bg-gradient-to-br from-[#121726] to-[#0B0D14] p-8 text-center">
                          <Code2 className="h-10 w-10 text-[#60A5FA]" aria-hidden="true" />
                          <p className="mt-4 font-display text-xl font-semibold text-white">
                            {project.name}
                          </p>
                          <p className="mt-1 text-sm text-[#9BA1AE]">{project.category}</p>
                        </div>
                      )}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090A0F]/60 via-transparent to-transparent"
                      />
                    </button>
                  </div>

                  {/* Narrative & Controls Column */}
                  <div
                    className={`flex flex-col justify-between p-6 sm:p-8 lg:col-span-6 ${
                      isReversed ? 'lg:order-1' : ''
                    }`}
                  >
                    <div>
                      {/* Clean unboxed metadata header */}
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#9BA1AE]">
                        <span className="font-mono font-medium text-[#60A5FA] tabular-nums">
                          Project {project.number}
                        </span>
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                        <span>{project.category}</span>
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                        <span>{project.statusLabel}</span>
                      </div>

                      <h3 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-[28px]">
                        {project.name}
                      </h3>

                      <p className="mt-3 text-[15px] leading-relaxed text-[#A6ACBA]">
                        {project.shortDescription}
                      </p>

                      {/* Key Features */}
                      <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {project.features.map((feature) => (
                          <li
                            key={feature}
                            className="flex items-start gap-2 text-xs leading-relaxed text-[#C2C7D2]"
                          >
                            <span
                              aria-hidden="true"
                              className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#60A5FA]"
                            />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>

                      {/* Clean unboxed technology stack list */}
                      <div className="mt-6 pt-5 border-t border-white/[0.06]">
                        <p className="font-mono text-xs leading-relaxed text-[#8E95A4]">
                          {project.stack.join(' · ')}
                        </p>
                      </div>
                    </div>

                    {/* Action Row */}
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      {isInternalDemo ? (
                        <a
                          href={project.liveDemoUrl}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenLiveDemo(project.slug);
                          }}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Live Demo</span>
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </a>
                      ) : safeDemo ? (
                        <a
                          href={safeDemo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>Live Demo</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            handleConfigurableLink(project, 'Live Demo', project.liveDemoUrl)
                          }
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Live Demo</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectProject(project.slug)}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#131620] px-4 py-2 text-sm font-medium text-[#EDEDEF] hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>View Details</span>
                        <ArrowUpRight className="h-4 w-4 text-[#9BA1AE]" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
