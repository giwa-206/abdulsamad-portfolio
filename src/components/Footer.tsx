import { ArrowUp } from 'lucide-react';
import { portfolioConfig } from '../config/portfolioConfig';
import { buildWhatsAppUrl, sanitizeExternalUrl } from '../utils/portfolioLogic';

export function Footer() {
  const { personal, contact } = portfolioConfig;
  const year = new Date().getFullYear();
  const whatsappUrl = buildWhatsAppUrl(contact.whatsappNumber, contact.whatsappMessage);
  const safeGithub = sanitizeExternalUrl(contact.githubUrl);
  const safeLinkedin = sanitizeExternalUrl(contact.linkedinUrl);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-white/[0.08] bg-[#07080C]">
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-display text-lg font-bold text-white">{personal.name}</p>
            <p className="mt-1 text-sm text-[#9BA1AE]">
              {[personal.role, personal.location].filter(Boolean).join(' · ')}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9BA1AE]">
              <a
                href={`mailto:${contact.email}`}
                className="hover:text-white transition-colors"
              >
                {contact.email}
              </a>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono tabular-nums hover:text-white transition-colors"
              >
                {contact.whatsappDisplay}
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-[#9BA1AE]">
            {safeGithub && (
              <a
                href={safeGithub}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                GitHub
              </a>
            )}
            {safeLinkedin && (
              <a
                href={safeLinkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                LinkedIn
              </a>
            )}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              WhatsApp
            </a>
            <a
              href={`mailto:${contact.email}`}
              className="hover:text-white transition-colors"
            >
              Email
            </a>

            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Back to top"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#11131A] px-3.5 py-1.5 text-xs font-medium text-[#EDEDEF] hover:border-white/25 transition-colors cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Top</span>
            </button>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-white/[0.06] pt-6 text-xs text-[#6B7280] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {personal.name}. All rights reserved.
          </p>
          <p>Built with React, TypeScript, Tailwind CSS, and FastAPI-compatible REST endpoints.</p>
        </div>
      </div>
    </footer>
  );
}
