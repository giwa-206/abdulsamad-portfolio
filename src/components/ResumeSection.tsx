import {
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Lock,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { portfolioConfig } from '../config/portfolioConfig';
import { downloadPortfolioCv } from '../utils/cvDownload';
import { PdfCanvasViewer } from './PdfCanvasViewer';

interface CvMeta {
  fileName: string;
  updatedAt: string;
  sizeBytes: number;
  isCustomUpload: boolean;
  adminEnabled: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ResumeSection() {
  const { personal, contact, cv, skills, projects } = portfolioConfig;
  const [meta, setMeta] = useState<CvMeta | null>(null);
  const [viewMode, setViewMode] = useState<'overview' | 'pdf'>('overview');
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'downloaded' | 'error'>(
    'idle',
  );
  const [manageOpen, setManageOpen] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [uploadStatus, setUploadStatus] = useState<{
    type: 'idle' | 'uploading' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  const loadMeta = async () => {
    try {
      const res = await fetch('/api/cv/meta');
      if (res.ok) {
        const data = (await res.json()) as CvMeta;
        setMeta(data);
      }
    } catch {
      // Keep default fallback metadata
    }
  };

  useEffect(() => {
    void loadMeta();
  }, []);

  const downloadFileName = meta?.fileName || cv.defaultFileName;
  const isCustomUpload = Boolean(meta?.isCustomUpload);
  const directDownloadHref = isCustomUpload ? cv.downloadEndpoint : cv.pdfUrl;
  const inlinePdfPrimaryUrl = isCustomUpload ? '/api/cv/view' : cv.pdfUrl;

  const triggerCvDownload = async () => {
    if (downloadState === 'downloading') return;
    setDownloadState('downloading');
    try {
      await downloadPortfolioCv({
        primaryUrl: cv.downloadEndpoint,
        fallbackUrl: cv.pdfUrl,
        fileName: downloadFileName,
      });
      setDownloadState('downloaded');
      window.setTimeout(() => setDownloadState('idle'), 2600);
    } catch {
      setDownloadState('error');
      window.setTimeout(() => setDownloadState('idle'), 4000);
    }
  };

  const handleDownloadLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    void triggerCvDownload();
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch('/api/cv/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as { token?: string; detail?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.detail || 'Authentication failed.');
        return;
      }
      setAuthToken(data.token);
      setPasscode('');
      await loadMeta();
    } catch {
      setAuthError('Unable to reach the portfolio backend.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFileReplace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !authToken) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setUploadStatus({ type: 'error', message: 'Please select a valid PDF file (.pdf).' });
      return;
    }

    setUploadStatus({ type: 'uploading', message: 'Uploading new CV PDF...' });
    try {
      const buffer = await file.arrayBuffer();
      const res = await fetch('/api/cv/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/pdf',
          Authorization: `Bearer ${authToken}`,
          'X-File-Name': file.name,
        },
        body: buffer,
      });
      const data = (await res.json()) as { detail?: string; fileName?: string };
      if (!res.ok) {
        setUploadStatus({
          type: 'error',
          message: data.detail || 'Could not replace the CV PDF.',
        });
        return;
      }
      setUploadStatus({
        type: 'success',
        message: `Updated CV to ${data.fileName || file.name}. Visitors can now download the new PDF.`,
      });
      await loadMeta();
    } catch {
      setUploadStatus({
        type: 'error',
        message: 'Network error while uploading the CV PDF.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <section
      id="resume"
      aria-labelledby="resume-heading"
      className="border-b border-white/[0.06] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-[#60A5FA]">Resume & Curriculum Vitae</p>
            <h2
              id="resume-heading"
              className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              Structured Overview & Downloadable CV.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[#9BA1AE]">
              Review a structured summary below, preview the actual PDF document right on this page,
              or download the complete resume directly on desktop and mobile.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:flex-nowrap shrink-0">
            <a
              href={directDownloadHref}
              download={downloadFileName}
              onClick={handleDownloadLinkClick}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {downloadState === 'downloading' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : downloadState === 'downloaded' ? (
                <Check className="h-4 w-4 text-emerald-200" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {downloadState === 'downloading'
                  ? 'Downloading...'
                  : downloadState === 'downloaded'
                    ? 'CV Downloaded'
                    : 'Download CV'}
              </span>
            </a>

            <button
              type="button"
              onClick={() => setViewMode((prev) => (prev === 'pdf' ? 'overview' : 'pdf'))}
              aria-pressed={viewMode === 'pdf'}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/[0.12] bg-[#11131A] px-4 py-2.5 text-xs font-medium text-[#EDEDEF] hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
              <span>{viewMode === 'pdf' ? 'Structured Overview' : 'Preview PDF'}</span>
            </button>

            {meta?.adminEnabled && (
              <button
                type="button"
                onClick={() => setManageOpen((prev) => !prev)}
                aria-expanded={manageOpen}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/[0.12] bg-[#11131A] px-4 py-2.5 text-xs font-medium text-[#C2C7D2] hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{manageOpen ? 'Close Upload' : 'Replace CV PDF'}</span>
              </button>
            )}
          </div>
        </div>

        {/* File Metadata & Status Line */}
        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8E95A4]">
          <span className="inline-flex items-center gap-1.5 font-mono text-[#C8CDD8]">
            <FileText className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
            {downloadFileName}
          </span>
          {meta && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatBytes(meta.sizeBytes)}</span>
              <span aria-hidden="true">·</span>
              <span>{meta.isCustomUpload ? 'Custom uploaded PDF' : 'Official CV PDF'}</span>
            </>
          )}
          {downloadState === 'error' && (
            <span role="alert" className="text-red-400">
              · Could not start automatic download — try the direct PDF link in Preview PDF.
            </span>
          )}
        </div>

        {/* Protected CV PDF Uploader Panel (Visible only when PORTFOLIO_ADMIN_PASSCODE is configured) */}
        {meta?.adminEnabled && manageOpen && (
          <div className="mt-6 rounded-xl border border-white/[0.1] bg-[#0D0F16] p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]" aria-hidden="true" />
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-white">
                  Owner CV Management — Upload or Replace PDF
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#9BA1AE]">
                  {authToken
                    ? 'Unlocked for this session. Choose any PDF file up to 5 MB to replace the downloadable CV immediately.'
                    : 'Enter your owner passcode to upload a replacement CV PDF.'}
                </p>

                {!authToken ? (
                  <form onSubmit={handleUnlock} className="mt-4 flex flex-wrap items-center gap-2.5">
                    <label htmlFor="cv-owner-passcode" className="sr-only">
                      Owner passcode
                    </label>
                    <input
                      id="cv-owner-passcode"
                      type="password"
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="Enter owner passcode"
                      className="min-h-[40px] w-full max-w-xs rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white placeholder:text-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="min-h-[40px] rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
                    >
                      {authBusy ? 'Verifying...' : 'Unlock Upload'}
                    </button>
                  </form>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <label className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] cursor-pointer">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Select Replacement PDF</span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={handleFileReplace}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setAuthToken(null)}
                      className="text-xs text-[#9BA1AE] hover:text-white cursor-pointer"
                    >
                      Lock Session
                    </button>
                  </div>
                )}

                {authError && (
                  <p role="alert" className="mt-3 text-xs text-red-400">
                    {authError}
                  </p>
                )}

                {uploadStatus.message && (
                  <p
                    role="status"
                    className={`mt-3 flex items-center gap-1.5 text-xs ${
                      uploadStatus.type === 'error'
                        ? 'text-red-400'
                        : uploadStatus.type === 'success'
                          ? 'text-emerald-400'
                          : 'text-[#93C5FD]'
                    }`}
                  >
                    {uploadStatus.type === 'success' && (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{uploadStatus.message}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Resume Document Preview: Rendered PDF Canvas or Structured Overview */}
        {viewMode === 'pdf' ? (
          <div className="mt-10 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0F16]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
              <div className="flex items-center gap-2 text-xs font-mono text-[#C8CDD8]">
                <FileText className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                <span>{downloadFileName}</span>
              </div>
              <div className="flex items-center gap-4">
                <a
                  href={inlinePdfPrimaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9BA1AE] hover:text-white transition-colors"
                >
                  <span>Open Raw PDF</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <a
                  href={directDownloadHref}
                  download={downloadFileName}
                  onClick={handleDownloadLinkClick}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{downloadState === 'downloading' ? 'Downloading...' : 'Download PDF'}</span>
                </a>
              </div>
            </div>

            <PdfCanvasViewer
              primaryUrl={inlinePdfPrimaryUrl}
              fallbackUrl={cv.pdfUrl}
              fileName={downloadFileName}
              onDownloadClick={() => void triggerCvDownload()}
              downloading={downloadState === 'downloading'}
            />
          </div>
        ) : (
          <div className="mt-10 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0F16]">
            {/* Header Row */}
            <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] p-6 sm:flex-row sm:items-center sm:p-8">
              <div>
                <h3 className="font-display text-2xl font-bold text-white">{personal.name}</h3>
                <p className="mt-1 text-sm text-[#9BA1AE]">
                  {[personal.role, 'Python & Backend Development', personal.availability]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[#93C5FD]">
                <span>{contact.email}</span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <a
                  href={contact.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  linkedin.com/in/giwa-abdulsamad
                </a>
              </div>
            </div>

            <div className="divide-y divide-white/[0.07]">
              {/* Professional Profile */}
              <div className="grid grid-cols-1 gap-4 p-6 sm:p-8 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <h4 className="text-xs font-semibold text-[#60A5FA]">Professional Profile</h4>
                </div>
                <div className="lg:col-span-9">
                  <p className="text-sm leading-relaxed text-[#C8CDD8]">{cv.summary}</p>
                </div>
              </div>

              {/* Technical Skills */}
              <div className="grid grid-cols-1 gap-4 p-6 sm:p-8 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <h4 className="text-xs font-semibold text-[#60A5FA]">Technical Skills</h4>
                </div>
                <div className="space-y-2.5 lg:col-span-9">
                  {(['Backend', 'Frontend', 'Tools'] as const).map((cat) => (
                    <div key={cat} className="flex flex-col gap-1 sm:flex-row sm:gap-4 text-sm">
                      <span className="w-24 shrink-0 font-medium text-white">{cat}</span>
                      <span className="text-[#A6ACBA]">
                        {skills
                          .filter((s) => s.category === cat)
                          .map((s) => s.name)
                          .join(', ')}
                      </span>
                    </div>
                  ))}
                  <div className="flex flex-col gap-1 sm:flex-row sm:gap-4 text-sm">
                    <span className="w-24 shrink-0 font-medium text-white">Focus Areas</span>
                    <span className="text-[#A6ACBA]">
                      SQLite, API integration, CRUD operations, authentication concepts, application
                      workflows, debugging
                    </span>
                  </div>
                </div>
              </div>

              {/* Selected Projects */}
              <div className="grid grid-cols-1 gap-4 p-6 sm:p-8 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <h4 className="text-xs font-semibold text-[#60A5FA]">Selected Projects</h4>
                </div>
                <div className="space-y-5 lg:col-span-9">
                  {projects.map((project) => (
                    <div key={project.id} className="space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-white">
                          {project.name}{' '}
                          <span className="font-normal text-[#8E95A4]">— {project.category}</span>
                        </p>
                        <span className="font-mono text-xs text-[#7D8596]">
                          {project.stack.slice(0, 4).join(' · ')}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#9BA1AE]">
                        {project.shortDescription}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Education & Experience */}
              <div className="grid grid-cols-1 gap-4 p-6 sm:p-8 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <h4 className="text-xs font-semibold text-[#60A5FA]">Education & Experience</h4>
                </div>
                <div className="space-y-5 lg:col-span-9">
                  {cv.experience.map((item) => (
                    <div key={`${item.organization}-${item.title}`}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-white">
                          {item.title} · {item.organization}
                        </p>
                        <span className="font-mono text-xs text-[#7D8596]">{item.period}</span>
                      </div>
                      <ul className="mt-1.5 space-y-1 text-sm text-[#9BA1AE]">
                        {item.details.map((line) => (
                          <li key={line}>• {line}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {cv.education.map((item) => (
                    <div key={`${item.organization}-${item.title}`}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-white">
                          {item.title} · {item.organization}
                        </p>
                        <span className="font-mono text-xs text-[#7D8596]">{item.period}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Professional Interests */}
              {cv.interests.length > 0 && (
                <div className="grid grid-cols-1 gap-4 p-6 sm:p-8 lg:grid-cols-12">
                  <div className="lg:col-span-3">
                    <h4 className="text-xs font-semibold text-[#60A5FA]">Professional Interests</h4>
                  </div>
                  <div className="lg:col-span-9">
                    <p className="text-sm leading-relaxed text-[#A6ACBA]">
                      {cv.interests.join(' · ')}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
