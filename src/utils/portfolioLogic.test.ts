import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWhatsAppUrl,
  extractGitHubUsername,
  filterRepositoriesByLanguage,
  isPlaceholderValue,
  normalizeWhatsAppNumber,
  sanitizeExternalUrl,
  validateContactForm,
} from './portfolioLogic';

test('WhatsApp URL normalizes number and encodes prefilled message', () => {
  assert.equal(normalizeWhatsAppNumber('+2349062040698'), '2349062040698');
  const url = buildWhatsAppUrl(
    '2349062040698',
    'Hello Abdulsamad, I visited your portfolio and would like to discuss a potential opportunity or project with you.',
  );
  assert.equal(
    url,
    'https://wa.me/2349062040698?text=Hello%20Abdulsamad%2C%20I%20visited%20your%20portfolio%20and%20would%20like%20to%20discuss%20a%20potential%20opportunity%20or%20project%20with%20you.',
  );
});

test('sanitizeExternalUrl blocks unsafe schemes and detects placeholders', () => {
  assert.equal(isPlaceholderValue('[YOUR GITHUB URL]'), true);
  assert.equal(isPlaceholderValue('https://github.com/abdulsamad'), false);
  assert.equal(sanitizeExternalUrl('[YOUR GITHUB URL]'), null);
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeExternalUrl('https://github.com/octocat'), 'https://github.com/octocat');
  assert.equal(
    sanitizeExternalUrl('mailto:giwaabdulsamad206@gmail.com'),
    'mailto:giwaabdulsamad206@gmail.com',
  );
});

test('extractGitHubUsername derives valid GitHub handles safely', () => {
  assert.equal(extractGitHubUsername('[YOUR GITHUB URL]', ''), null);
  assert.equal(extractGitHubUsername('https://github.com/abdulsamad-giwa', ''), 'abdulsamad-giwa');
  assert.equal(extractGitHubUsername('[YOUR GITHUB URL]', 'octocat'), 'octocat');
  assert.equal(extractGitHubUsername('https://evil.com/octocat', ''), null);
});

test('validateContactForm rejects empty or invalid inputs and accepts valid submissions', () => {
  const emptyRes = validateContactForm({
    fullName: '',
    email: 'invalid-email',
    subject: 'Hi',
    message: 'Short',
  });
  assert.equal(emptyRes.valid, false);
  assert.ok(emptyRes.errors.fullName);
  assert.ok(emptyRes.errors.email);
  assert.ok(emptyRes.errors.subject);
  assert.ok(emptyRes.errors.message);

  const validRes = validateContactForm({
    fullName: 'Amina Yusuf',
    email: 'amina@company.com',
    subject: 'Backend Engineer Opportunity',
    message: 'We saw your FastAPI and PostgreSQL work and would like to schedule an interview.',
  });
  assert.equal(validRes.valid, true);
  assert.deepEqual(validRes.errors, {});
});

test('filterRepositoriesByLanguage filters accurately', () => {
  const repos = [
    { id: 1, name: 'jobflow', language: 'Python' },
    { id: 2, name: 'devpulse', language: 'TypeScript' },
  ];
  assert.equal(filterRepositoriesByLanguage(repos, 'All').length, 2);
  assert.equal(filterRepositoriesByLanguage(repos, 'Python').length, 1);
  assert.equal(filterRepositoriesByLanguage(repos, 'Python')[0].name, 'jobflow');
});
