export interface ContactFormInput {
  fullName: string;
  email: string;
  subject: string;
  message: string;
  website?: string; // Honeypot spam trap
}

export interface ContactValidationResult {
  valid: boolean;
  errors: Partial<Record<'fullName' | 'email' | 'subject' | 'message', string>>;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isPlaceholderValue(value: string | undefined | null): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return trimmed.length === 0 || (trimmed.startsWith('[') && trimmed.endsWith(']'));
}

export function sanitizeExternalUrl(url: string | undefined | null): string | null {
  if (!url || isPlaceholderValue(url)) return null;
  const trimmed = url.trim();

  if (trimmed.startsWith('mailto:')) {
    const emailPart = trimmed.slice('mailto:'.length).trim();
    return EMAIL_PATTERN.test(emailPart) ? `mailto:${emailPart}` : null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeWhatsAppNumber(rawNumber: string): string {
  return rawNumber.replace(/[^\d]/g, '');
}

export function buildWhatsAppUrl(rawNumber: string, prefilledMessage: string): string {
  const digits = normalizeWhatsAppNumber(rawNumber);
  const encoded = encodeURIComponent(prefilledMessage.trim());
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function extractGitHubUsername(githubUrl: string, explicitUsername?: string): string | null {
  const candidate = (explicitUsername || '').trim();
  const validUsernamePattern = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

  if (candidate && validUsernamePattern.test(candidate)) {
    return candidate;
  }

  const safeUrl = sanitizeExternalUrl(githubUrl);
  if (!safeUrl) return null;

  try {
    const parsed = new URL(safeUrl);
    if (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com') {
      return null;
    }
    const firstSegment = parsed.pathname.split('/').filter(Boolean)[0];
    if (firstSegment && validUsernamePattern.test(firstSegment)) {
      return firstSegment;
    }
    return null;
  } catch {
    return null;
  }
}

export function validateContactForm(input: ContactFormInput): ContactValidationResult {
  const errors: ContactValidationResult['errors'] = {};

  const fullName = input.fullName.trim();
  const email = input.email.trim();
  const subject = input.subject.trim();
  const message = input.message.trim();

  if (fullName.length < 2) {
    errors.fullName = 'Please enter your full name (at least 2 characters).';
  } else if (fullName.length > 100) {
    errors.fullName = 'Full name must be 100 characters or fewer.';
  }

  if (!email) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(email) || email.length > 160) {
    errors.email = 'Please enter a valid email address.';
  }

  if (subject.length < 3) {
    errors.subject = 'Please provide a brief subject (at least 3 characters).';
  } else if (subject.length > 140) {
    errors.subject = 'Subject must be 140 characters or fewer.';
  }

  if (message.length < 15) {
    errors.message = 'Please share a bit more detail (at least 15 characters).';
  } else if (message.length > 4000) {
    errors.message = 'Message must be 4,000 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface GitHubRepoItem {
  id: number;
  name: string;
  description: string;
  language: string;
  htmlUrl: string;
  stars?: number;
  forks?: number;
  topics: string[];
  updatedAt: string;
}

export function filterRepositoriesByLanguage<T extends { language?: string | null }>(
  repos: T[],
  selectedLanguage: string,
): T[] {
  if (selectedLanguage === 'All') return repos;
  return repos.filter((repo) => (repo.language || 'Other').toLowerCase() === selectedLanguage.toLowerCase());
}
