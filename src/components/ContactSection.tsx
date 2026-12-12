import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Info,
  Mail,
  Send,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { portfolioConfig } from '../config/portfolioConfig';
import {
  getEmailJsConfig,
  initializeEmailJs,
  sendPortfolioContactEmail,
  type EmailJsConfig,
  type EmailJsEnvInput,
} from '../utils/emailjsContact';
import {
  buildWhatsAppUrl,
  sanitizeExternalUrl,
  validateContactForm,
  type ContactValidationResult,
} from '../utils/portfolioLogic';
import { WhatsAppIcon } from './WhatsAppFloatingButton';

export function ContactSection() {
  const { contact } = portfolioConfig;
  const formOpenedAtRef = useRef<number>(Date.now());

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Hidden honeypot

  const [fieldErrors, setFieldErrors] = useState<ContactValidationResult['errors']>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [submitState, setSubmitState] = useState<{
    kind: 'idle' | 'success' | 'error';
    message?: string;
  }>({ kind: 'idle' });
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [emailJsConfig, setEmailJsConfig] = useState<EmailJsConfig>(() => getEmailJsConfig());
  const [configResolved, setConfigResolved] = useState<boolean>(() => getEmailJsConfig().configured);

  useEffect(() => {
    if (emailJsConfig.configured) {
      initializeEmailJs(emailJsConfig.publicKey);
      setConfigResolved(true);
      return;
    }

    let active = true;
    fetch('/api/config/emailjs')
      .then((res) => (res.ok ? (res.json() as Promise<EmailJsEnvInput>) : null))
      .then((runtimeEnv) => {
        if (!active) return;
        if (runtimeEnv) {
          const merged = getEmailJsConfig({
            VITE_EMAILJS_PUBLIC_KEY:
              emailJsConfig.publicKey || runtimeEnv.VITE_EMAILJS_PUBLIC_KEY,
            VITE_EMAILJS_SERVICE_ID:
              emailJsConfig.serviceId || runtimeEnv.VITE_EMAILJS_SERVICE_ID,
            VITE_EMAILJS_TEMPLATE_ID:
              emailJsConfig.templateId || runtimeEnv.VITE_EMAILJS_TEMPLATE_ID,
          });
          setEmailJsConfig(merged);
          if (merged.configured) {
            initializeEmailJs(merged.publicKey);
          }
        }
        setConfigResolved(true);
      })
      .catch(() => {
        if (active) setConfigResolved(true);
      });

    return () => {
      active = false;
    };
  }, [emailJsConfig.configured, emailJsConfig.publicKey, emailJsConfig.serviceId, emailJsConfig.templateId]);

  useEffect(() => {
    if (submitState.kind !== 'success') return;
    const timer = window.setTimeout(() => {
      setSubmitState({ kind: 'idle' });
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [submitState.kind]);

  const whatsappUrl = buildWhatsAppUrl(contact.whatsappNumber, contact.whatsappMessage);
  const safeGithubUrl = sanitizeExternalUrl(contact.githubUrl);
  const safeLinkedinUrl = sanitizeExternalUrl(contact.linkedinUrl);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(contact.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) {
      return;
    }

    setSubmitState({ kind: 'idle' });

    // Silent anti-spam honeypot and instant-bot timing guard
    if (website.trim().length > 0) {
      setSubmitState({
        kind: 'error',
        message: 'Spam protection triggered. Please submit the form normally.',
      });
      return;
    }

    if (Date.now() - formOpenedAtRef.current < 1200) {
      setSubmitState({
        kind: 'error',
        message: 'Submission was too fast. Please take a moment and submit again.',
      });
      return;
    }

    const validation = validateContactForm({ fullName, email, subject, message });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const result = await sendPortfolioContactEmail({
        config: emailJsConfig,
        payload: {
          fullName: fullName.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
        },
      });

      if (!result.ok) {
        setSubmitState({
          kind: 'error',
          message:
            result.error ||
            'Unable to deliver your message right now. Please try again or reach out on WhatsApp.',
        });
        return;
      }

      setSubmitState({ kind: 'success' });
      setFullName('');
      setEmail('');
      setSubject('');
      setMessage('');
      formOpenedAtRef.current = Date.now();
    } catch {
      setSubmitState({
        kind: 'error',
        message:
          'Unable to send your message right now. Please verify your connection or message me directly on WhatsApp.',
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left Column: Direct Channels, WhatsApp Option & Social Links */}
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-[#60A5FA]">Contact</p>
            <h2
              id="contact-heading"
              className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              {contact.heading}
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-[#9BA1AE]">
              {contact.subheading}
            </p>

            {/* Dedicated WhatsApp Contact Card inside Contact Section */}
            <div className="mt-8 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6">
              <p className="text-xs font-medium text-[#9BA1AE]">Fastest Response</p>
              <h3 className="mt-1.5 font-display text-lg font-semibold text-white">
                Start a WhatsApp Conversation
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9BA1AE]">
                Prefer a quick chat about a role, freelance build, or architecture review? Reach me
                directly on WhatsApp with a prefilled introduction.
              </p>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-[#06180D] hover:bg-[#1EBE5D] transition-colors"
              >
                <WhatsAppIcon className="h-4 w-4" />
                <span>Chat with me on WhatsApp</span>
              </a>
              <p className="mt-3 font-mono text-xs text-[#9BA1AE] tabular-nums">
                WhatsApp: {contact.whatsappDisplay}
              </p>
            </div>

            {/* Direct Email & Social Links */}
            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0D0F16] px-5 py-4">
                <div className="min-w-0">
                  <p className="text-xs text-[#7D8596]">Email</p>
                  <a
                    href={`mailto:${contact.email}`}
                    className="mt-0.5 block truncate text-sm font-medium text-white hover:text-[#60A5FA] transition-colors"
                  >
                    {contact.email}
                  </a>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    aria-label="Copy contact email"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] text-[#9BA1AE] hover:border-white/25 hover:text-white cursor-pointer"
                  >
                    {copiedEmail ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                  <a
                    href={`mailto:${contact.email}`}
                    aria-label="Send email"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] text-[#9BA1AE] hover:border-white/25 hover:text-white"
                  >
                    <Mail className="h-4 w-4" />
                  </a>
                </div>
              </div>

              {/* Social Links Row */}
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                <p className="text-xs font-medium text-[#7D8596]">Social Profiles</p>
                <div
                  className={`mt-3.5 grid gap-2.5 ${
                    safeGithubUrl && safeLinkedinUrl
                      ? 'grid-cols-2'
                      : 'grid-cols-1 sm:grid-cols-3'
                  }`}
                >
                  {safeGithubUrl && (
                    <a
                      href={safeGithubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[40px] items-center justify-between rounded-lg border border-white/[0.08] bg-[#11141E] px-3.5 text-sm text-[#EDEDEF] hover:border-white/20 transition-colors"
                    >
                      <span>GitHub</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#7D8596]" aria-hidden="true" />
                    </a>
                  )}

                  {safeLinkedinUrl && (
                    <a
                      href={safeLinkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[40px] items-center justify-between rounded-lg border border-white/[0.08] bg-[#11141E] px-3.5 text-sm text-[#EDEDEF] hover:border-white/20 transition-colors"
                    >
                      <span>LinkedIn</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#7D8596]" aria-hidden="true" />
                    </a>
                  )}

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[40px] items-center justify-between rounded-lg border border-white/[0.08] bg-[#11141E] px-3.5 text-sm text-[#EDEDEF] hover:border-[#25D366]/50 transition-colors"
                  >
                    <span>WhatsApp</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#25D366]" aria-hidden="true" />
                  </a>

                  <a
                    href={`mailto:${contact.email}`}
                    className="flex min-h-[40px] items-center justify-between rounded-lg border border-white/[0.08] bg-[#11141E] px-3.5 text-sm text-[#EDEDEF] hover:border-white/20 transition-colors"
                  >
                    <span>Email</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#7D8596]" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Validated Backend Contact Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              aria-label="Contact form"
              className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6 sm:p-8"
            >
              {configResolved && !emailJsConfig.configured && (
                <div
                  role="note"
                  className="mb-6 flex items-start gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-100/90"
                >
                  <Info
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                    aria-hidden="true"
                  />
                  <p>
                    Email delivery via EmailJS is not configured yet (
                    <code className="font-mono text-amber-200">
                      {emailJsConfig.missingKeys.join(', ')}
                    </code>
                    ). For immediate contact, reach out via{' '}
                    <a
                      href={`mailto:${contact.email}`}
                      className="underline decoration-amber-300/60 underline-offset-2 hover:text-white"
                    >
                      Email
                    </a>{' '}
                    or{' '}
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-amber-300/60 underline-offset-2 hover:text-white"
                    >
                      WhatsApp
                    </a>
                    .
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {/* Full Name */}
                <div>
                  <label
                    htmlFor="contact-full-name"
                    className="block text-sm font-medium text-[#E2E6EE]"
                  >
                    Full Name
                  </label>
                  <input
                    id="contact-full-name"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.fullName) {
                        setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    aria-describedby={fieldErrors.fullName ? 'error-full-name' : undefined}
                    placeholder="e.g. Tunde Adebayo"
                    className={`mt-2 min-h-[44px] w-full rounded-lg border bg-[#090A0F] px-3.5 text-sm text-white placeholder:text-[#5F6675] focus:outline-none transition-colors ${
                      fieldErrors.fullName
                        ? 'border-red-500/70 focus:border-red-400'
                        : 'border-white/[0.1] focus:border-[#3B82F6]'
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p id="error-full-name" role="alert" className="mt-1.5 text-xs text-red-400">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                {/* Email Address */}
                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-sm font-medium text-[#E2E6EE]"
                  >
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'error-email' : undefined}
                    placeholder="you@company.com"
                    className={`mt-2 min-h-[44px] w-full rounded-lg border bg-[#090A0F] px-3.5 text-sm text-white placeholder:text-[#5F6675] focus:outline-none transition-colors ${
                      fieldErrors.email
                        ? 'border-red-500/70 focus:border-red-400'
                        : 'border-white/[0.1] focus:border-[#3B82F6]'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p id="error-email" role="alert" className="mt-1.5 text-xs text-red-400">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
              </div>

              {/* Subject */}
              <div className="mt-5">
                <label
                  htmlFor="contact-subject"
                  className="block text-sm font-medium text-[#E2E6EE]"
                >
                  Subject
                </label>
                <input
                  id="contact-subject"
                  name="subject"
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (fieldErrors.subject) {
                      setFieldErrors((prev) => ({ ...prev, subject: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.subject)}
                  aria-describedby={fieldErrors.subject ? 'error-subject' : undefined}
                  placeholder="Full-Stack Engineering Opportunity or Project Inquiry"
                  className={`mt-2 min-h-[44px] w-full rounded-lg border bg-[#090A0F] px-3.5 text-sm text-white placeholder:text-[#5F6675] focus:outline-none transition-colors ${
                    fieldErrors.subject
                      ? 'border-red-500/70 focus:border-red-400'
                      : 'border-white/[0.1] focus:border-[#3B82F6]'
                  }`}
                />
                {fieldErrors.subject && (
                  <p id="error-subject" role="alert" className="mt-1.5 text-xs text-red-400">
                    {fieldErrors.subject}
                  </p>
                )}
              </div>

              {/* Message */}
              <div className="mt-5">
                <label
                  htmlFor="contact-message"
                  className="block text-sm font-medium text-[#E2E6EE]"
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (fieldErrors.message) {
                      setFieldErrors((prev) => ({ ...prev, message: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.message)}
                  aria-describedby={fieldErrors.message ? 'error-message' : undefined}
                  placeholder="Share a brief overview of your project, role, timeline, or technical goals..."
                  className={`mt-2 w-full rounded-lg border bg-[#090A0F] p-3.5 text-sm text-white placeholder:text-[#5F6675] focus:outline-none transition-colors ${
                    fieldErrors.message
                      ? 'border-red-500/70 focus:border-red-400'
                      : 'border-white/[0.1] focus:border-[#3B82F6]'
                  }`}
                />
                {fieldErrors.message && (
                  <p id="error-message" role="alert" className="mt-1.5 text-xs text-red-400">
                    {fieldErrors.message}
                  </p>
                )}
              </div>

              {/* Honeypot anti-spam field (visually hidden from humans) */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">Leave this field blank</label>
                <input
                  id="contact-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              {/* Status Notifications */}
              <AnimatePresence>
                {submitState.kind === 'success' && (
                  <motion.div
                    role="status"
                    aria-live="polite"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#11141E] px-3.5 py-2 text-sm font-medium text-white"
                  >
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span>Message Sent</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {submitState.kind === 'error' && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-3 rounded-lg border border-red-500/35 bg-red-500/[0.09] p-4 text-sm text-red-100"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-white">Could not submit message</p>
                    <p className="mt-1 text-xs leading-relaxed text-red-200/90">
                      {submitState.message}
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-[#7D8596]">
                  Validated &amp; delivered directly via EmailJS.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Sending...' : 'Send Message'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
