import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildEmailJsTemplateParams,
  DEFAULT_CONTACT_EMAIL_SUBJECT,
  getEmailJsConfig,
  initializeEmailJs,
  resetEmailJsInitForTests,
  sendPortfolioContactEmail,
  type EmailJsInitFn,
  type EmailJsSendFn,
} from './emailjsContact';

test('getEmailJsConfig detects missing, placeholder, and complete EmailJS configuration', () => {
  const empty = getEmailJsConfig({});
  assert.equal(empty.configured, false);
  assert.deepEqual(empty.missingKeys, [
    'VITE_EMAILJS_PUBLIC_KEY',
    'VITE_EMAILJS_SERVICE_ID',
    'VITE_EMAILJS_TEMPLATE_ID',
  ]);

  const placeholder = getEmailJsConfig({
    VITE_EMAILJS_PUBLIC_KEY: 'YOUR_PUBLIC_KEY',
    VITE_EMAILJS_SERVICE_ID: 'service_abc123',
    VITE_EMAILJS_TEMPLATE_ID: '[TEMPLATE_ID]',
  });
  assert.equal(placeholder.configured, false);
  assert.deepEqual(placeholder.missingKeys, [
    'VITE_EMAILJS_PUBLIC_KEY',
    'VITE_EMAILJS_TEMPLATE_ID',
  ]);

  const valid = getEmailJsConfig({
    VITE_EMAILJS_PUBLIC_KEY: '  pk_test_12345  ',
    VITE_EMAILJS_SERVICE_ID: 'service_gmail01',
    VITE_EMAILJS_TEMPLATE_ID: 'template_contact01',
  });
  assert.equal(valid.configured, true);
  assert.deepEqual(valid.missingKeys, []);
  assert.equal(valid.publicKey, 'pk_test_12345');
  assert.equal(valid.serviceId, 'service_gmail01');
  assert.equal(valid.templateId, 'template_contact01');
});

test('initializeEmailJs initializes once per valid publicKey and ignores empty/placeholder keys', () => {
  resetEmailJsInitForTests();
  const initCalls: Array<{ publicKey: string }> = [];
  const mockInit: EmailJsInitFn = (opts) => initCalls.push(opts);

  assert.equal(initializeEmailJs('', mockInit), false);
  assert.equal(initializeEmailJs('YOUR_PUBLIC_KEY', mockInit), false);
  assert.equal(initCalls.length, 0);

  assert.equal(initializeEmailJs('pub_key_001', mockInit), true);
  assert.equal(initializeEmailJs('pub_key_001', mockInit), true);
  assert.equal(initCalls.length, 1);
  assert.equal(initCalls[0].publicKey, 'pub_key_001');
});

test('buildEmailJsTemplateParams maps sender name, email, subject, and message accurately', () => {
  const withSubject = buildEmailJsTemplateParams({
    fullName: '  Ada Lovelace  ',
    email: '  ada@example.com ',
    subject: '  Backend Collaboration ',
    message: '  Hello Abdulsamad, let us talk about a project.  ',
  });

  assert.equal(withSubject.from_name, 'Ada Lovelace');
  assert.equal(withSubject.name, 'Ada Lovelace');
  assert.equal(withSubject.from_email, 'ada@example.com');
  assert.equal(withSubject.email, 'ada@example.com');
  assert.equal(withSubject.reply_to, 'ada@example.com');
  assert.equal(withSubject.subject, 'Backend Collaboration');
  assert.equal(withSubject.title, 'Backend Collaboration');
  assert.equal(withSubject.message, 'Hello Abdulsamad, let us talk about a project.');

  const withoutSubject = buildEmailJsTemplateParams({
    fullName: 'Ada Lovelace',
    email: 'ada@example.com',
    message: 'Checking default subject fallback.',
  });
  assert.equal(withoutSubject.subject, DEFAULT_CONTACT_EMAIL_SUBJECT);
  assert.equal(withoutSubject.title, DEFAULT_CONTACT_EMAIL_SUBJECT);
});

test('sendPortfolioContactEmail refuses to send when EmailJS env vars are missing', async () => {
  let called = false;
  const mockSend: EmailJsSendFn = async () => {
    called = true;
    return { status: 200, text: 'OK' };
  };

  const result = await sendPortfolioContactEmail({
    config: getEmailJsConfig({}),
    payload: {
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      subject: 'Hello',
      message: 'Testing unconfigured EmailJS behavior.',
    },
    sendImpl: mockSend,
  });

  assert.equal(called, false);
  assert.equal(result.ok, false);
  assert.match(result.error || '', /VITE_EMAILJS_PUBLIC_KEY/);
});

test('sendPortfolioContactEmail initializes EmailJS and confirms success only when status is 200', async () => {
  resetEmailJsInitForTests();
  const initCalls: Array<{ publicKey: string }> = [];
  const capturedCalls: Array<Parameters<EmailJsSendFn>> = [];

  const mockInit: EmailJsInitFn = (opts) => initCalls.push(opts);
  const successSend: EmailJsSendFn = async (...args) => {
    capturedCalls.push(args);
    return { status: 200, text: 'OK' };
  };

  const config = getEmailJsConfig({
    VITE_EMAILJS_PUBLIC_KEY: 'pub_key_xyz',
    VITE_EMAILJS_SERVICE_ID: 'service_xyz',
    VITE_EMAILJS_TEMPLATE_ID: 'template_xyz',
  });

  const okRes = await sendPortfolioContactEmail({
    config,
    payload: {
      fullName: 'Grace Hopper',
      email: 'grace@example.com',
      subject: 'Role Inquiry',
      message: 'Interested in discussing a full-stack role.',
    },
    initImpl: mockInit,
    sendImpl: successSend,
  });

  assert.equal(okRes.ok, true);
  assert.equal(initCalls.length, 1);
  assert.equal(initCalls[0].publicKey, 'pub_key_xyz');
  assert.equal(capturedCalls.length, 1);
  const [serviceId, templateId, templateParams, options] = capturedCalls[0];
  assert.equal(serviceId, 'service_xyz');
  assert.equal(templateId, 'template_xyz');
  assert.equal(templateParams.subject, 'Role Inquiry');
  assert.equal(templateParams.from_name, 'Grace Hopper');
  assert.equal(templateParams.from_email, 'grace@example.com');
  assert.equal(options.publicKey, 'pub_key_xyz');

  const non200Send: EmailJsSendFn = async () => ({ status: 400, text: 'Invalid template ID' });
  const failRes = await sendPortfolioContactEmail({
    config,
    payload: {
      fullName: 'Grace Hopper',
      email: 'grace@example.com',
      subject: 'Role Inquiry',
      message: 'Interested in discussing a full-stack role.',
    },
    initImpl: mockInit,
    sendImpl: non200Send,
  });
  assert.equal(failRes.ok, false);
  assert.match(failRes.error || '', /Invalid template ID/);
});

test('sendPortfolioContactEmail handles thrown EmailJS errors gracefully', async () => {
  resetEmailJsInitForTests();
  const config = getEmailJsConfig({
    VITE_EMAILJS_PUBLIC_KEY: 'pub_key_xyz',
    VITE_EMAILJS_SERVICE_ID: 'service_xyz',
    VITE_EMAILJS_TEMPLATE_ID: 'template_xyz',
  });

  const throwingSend: EmailJsSendFn = async () => {
    throw { status: 403, text: 'The public key is invalid' };
  };

  const result = await sendPortfolioContactEmail({
    config,
    payload: {
      fullName: 'Grace Hopper',
      email: 'grace@example.com',
      subject: 'Hello',
      message: 'Testing error propagation from EmailJS SDK.',
    },
    initImpl: () => {},
    sendImpl: throwingSend,
  });

  assert.equal(result.ok, false);
  assert.match(result.error || '', /public key is invalid/i);
});
