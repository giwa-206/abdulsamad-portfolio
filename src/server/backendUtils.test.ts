import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import {
  generatePortfolioCvPdf,
  hashPasscode,
  isSafeOutboundWebhookUrl,
  resolveConfinedPath,
  SlidingWindowRateLimiter,
  validateGitHubUsername,
  validatePdfUpload,
  verifyPasscode,
} from './backendUtils';

test('validatePdfUpload checks magic header, size, and filename safety', () => {
  const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
  const ok = validatePdfUpload(validPdf, '../../My Resume (2026).pdf');
  assert.equal(ok.valid, true);
  assert.equal(ok.safeFileName, 'My_Resume_2026_.pdf');

  const notPdf = Buffer.from('<html>not a pdf file</html>');
  assert.equal(validatePdfUpload(notPdf, 'fake.pdf').valid, false);
});

test('resolveConfinedPath confines paths strictly inside base directory', () => {
  const base = path.resolve('/tmp/portfolio-cv-test');
  const safe = resolveConfinedPath(base, 'custom_cv.pdf');
  assert.ok(safe && safe.startsWith(base + path.sep));
  const traversal = resolveConfinedPath(base, '../../../etc/passwd');
  assert.ok(traversal && traversal.startsWith(base + path.sep));
  assert.equal(path.basename(traversal!), 'passwd');
});

test('validateGitHubUsername and isSafeOutboundWebhookUrl reject unsafe values', () => {
  assert.equal(validateGitHubUsername('octocat'), 'octocat');
  assert.equal(validateGitHubUsername('../admin'), null);
  assert.equal(validateGitHubUsername('user/repo'), null);

  assert.equal(isSafeOutboundWebhookUrl('https://hooks.example.com/contact'), true);
  assert.equal(isSafeOutboundWebhookUrl('http://hooks.example.com/contact'), false);
  assert.equal(isSafeOutboundWebhookUrl('https://127.0.0.1/hook'), false);
  assert.equal(isSafeOutboundWebhookUrl('https://169.254.169.254/latest/meta-data'), false);
  assert.equal(isSafeOutboundWebhookUrl('https://10.0.0.5/internal'), false);
});

test('SlidingWindowRateLimiter enforces max requests per window', () => {
  const limiter = new SlidingWindowRateLimiter(2, 10_000);
  assert.equal(limiter.allow('1.2.3.4', 1000).allowed, true);
  assert.equal(limiter.allow('1.2.3.4', 2000).allowed, true);
  assert.equal(limiter.allow('1.2.3.4', 3000).allowed, false);
  assert.equal(limiter.allow('1.2.3.4', 12_000).allowed, true);
});

test('hashPasscode and verifyPasscode round-trip securely', () => {
  const hashed = hashPasscode('strong-pass-123');
  assert.equal(verifyPasscode('strong-pass-123', hashed), true);
  assert.equal(verifyPasscode('wrong-pass', hashed), false);
});

test('generatePortfolioCvPdf produces a valid PDF 1.4 binary buffer', () => {
  const buf = generatePortfolioCvPdf({
    name: 'Abdulsamad Giwa',
    role: 'Full-Stack Developer',
    location: 'Nigeria',
    availability: 'Open to Opportunities',
    email: 'giwaabdulsamad206@gmail.com',
    summary: 'Full-Stack Developer building scalable APIs and web apps.',
    skillsByCategory: [{ category: 'Backend', items: ['Python', 'FastAPI', 'MySQL'] }],
    projects: [
      {
        name: 'JobFlow',
        category: 'Job Application Management Platform',
        description: 'Connects employers and applicants.',
        stack: ['Python', 'FastAPI', 'MySQL'],
      },
    ],
  });
  assert.equal(buf.subarray(0, 8).toString('ascii'), '%PDF-1.4');
  assert.ok(buf.toString('ascii').includes('Abdulsamad Giwa'));
  assert.ok(buf.toString('ascii').includes('%%EOF'));
});
