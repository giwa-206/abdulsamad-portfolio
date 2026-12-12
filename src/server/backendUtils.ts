import crypto from 'node:crypto';
import path from 'node:path';

export const MAX_CV_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface PdfValidationResult {
  valid: boolean;
  error?: string;
  safeFileName?: string;
}

export function sanitizePdfFileName(rawName: string | undefined): string {
  const base = path.basename((rawName || 'Abdulsamad_Giwa_CV.pdf').trim());
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/\.+/g, '.');
  const withoutLeadingDot = cleaned.replace(/^\.+/, '');
  const ensured = withoutLeadingDot.length > 0 ? withoutLeadingDot : 'Abdulsamad_Giwa_CV.pdf';
  return ensured.toLowerCase().endsWith('.pdf') ? ensured : `${ensured}.pdf`;
}

export function validatePdfUpload(buffer: Buffer, rawFileName?: string): PdfValidationResult {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) {
    return { valid: false, error: 'Uploaded file is empty or unreadable.' };
  }
  if (buffer.length > MAX_CV_SIZE_BYTES) {
    return { valid: false, error: 'PDF file exceeds the 5 MB maximum size limit.' };
  }
  const header = buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    return { valid: false, error: 'Only valid PDF documents (%PDF-) are accepted.' };
  }
  return {
    valid: true,
    safeFileName: sanitizePdfFileName(rawFileName),
  };
}

export function resolveConfinedPath(baseDir: string, fileName: string): string | null {
  const resolvedBase = path.resolve(baseDir);
  const safeBaseName = path.basename(fileName);
  const target = path.resolve(resolvedBase, safeBaseName);
  if (!target.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return target;
}

export function validateGitHubUsername(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const pattern = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
  return pattern.test(trimmed) ? trimmed : null;
}

export function isSafeOutboundWebhookUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  public allow(key: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const cutoff = now - this.windowMs;
    const timestamps = (this.hits.get(key) || []).filter((ts) => ts > cutoff);
    if (timestamps.length >= this.maxRequests) {
      const oldest = timestamps[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.hits.set(key, timestamps);
      return { allowed: false, retryAfterSeconds };
    }
    timestamps.push(now);
    this.hits.set(key, timestamps);
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasscode(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derivedBuf = crypto.scryptSync(passcode, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

export function verifyPlainPasscodeConstantTime(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface CvPdfInput {
  name: string;
  role: string;
  location: string;
  availability: string;
  email: string;
  summary: string;
  skillsByCategory: { category: string; items: string[] }[];
  projects: { name: string; category: string; description: string; stack: string[] }[];
}

export function generatePortfolioCvPdf(data: CvPdfInput): Buffer {
  const commands: string[] = [];
  let y = 760;

  const drawText = (text: string, size: number, bold = false, x = 54) => {
    const font = bold ? '/F2' : '/F1';
    commands.push(`BT ${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
  };

  // Header
  drawText(data.name, 22, true);
  y -= 20;
  drawText(
    [data.role, data.location, data.availability].filter((part) => part.trim()).join('  |  '),
    10.5,
    false,
  );
  y -= 15;
  drawText(`Email: ${data.email}`, 9.5, false);
  y -= 14;
  commands.push(`0.8 0.82 0.86 RG 0.6 w 54 ${y} m 558 ${y} l S`);
  y -= 24;

  // Professional Summary
  drawText('PROFESSIONAL SUMMARY', 11, true);
  y -= 16;
  for (const line of wrapText(data.summary, 86)) {
    drawText(line, 10, false);
    y -= 14;
  }
  y -= 10;

  // Technical Skills
  drawText('TECHNICAL SKILLS', 11, true);
  y -= 16;
  for (const group of data.skillsByCategory) {
    const line = `${group.category}: ${group.items.join(', ')}`;
    for (const wrapped of wrapText(line, 86)) {
      drawText(wrapped, 10, false);
      y -= 14;
    }
  }
  y -= 10;

  // Featured Projects
  drawText('SELECTED FULL-STACK PROJECTS', 11, true);
  y -= 16;
  for (const project of data.projects) {
    drawText(`${project.name} - ${project.category}`, 10.5, true);
    y -= 14;
    for (const line of wrapText(project.description, 86)) {
      drawText(line, 9.5, false);
      y -= 13;
    }
    drawText(`Stack: ${project.stack.join(', ')}`, 9, false);
    y -= 18;
  }

  // Footer note
  y = Math.max(54, y - 8);
  drawText('Generated from Abdulsamad Giwa Portfolio. Replaceable with custom CV PDF via portfolio backend.', 8.5, false);

  const streamContent = commands.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
