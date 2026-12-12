import assert from 'node:assert/strict';
import test from 'node:test';
import { SECURITY_LAB_MODULES } from './securityLabCatalog';
import {
  buildGitHubFileUrl,
  classifyDemoOutcome,
  classifyObservedOperation,
  classifyTestStatus,
  computeTestSummary,
  filterSecurityModules,
  getScenarioPreset,
  tokenizeCodeLine,
} from './securityLabUtils';

test('SECURITY_LAB_MODULES contains all 14 distinct numbered security demonstrations with complete scenarios', () => {
  assert.equal(SECURITY_LAB_MODULES.length, 14);
  const ids = new Set(SECURITY_LAB_MODULES.map((m) => m.id));
  assert.equal(ids.size, 14);
  for (const mod of SECURITY_LAB_MODULES) {
    assert.ok(mod.vulnerableCode.length > 20);
    assert.ok(mod.secureCode.length > 20);
    assert.ok(mod.report.remediation.length > 20);
    assert.ok(mod.evidenceFiles.length >= 2);

    assert.equal(mod.vulnerableScenario.label, 'VULNERABLE TEST SCENARIO');
    assert.equal(mod.secureScenario.label, 'SECURE TEST SCENARIO');
    assert.ok(mod.vulnerableScenario.explanation.length > 20);
    assert.ok(mod.secureScenario.explanation.length > 20);

    // Every declared demoField key must be populated by both Vulnerable and Secure scenarios
    for (const field of mod.demoFields) {
      assert.ok(
        field.key in mod.vulnerableScenario.inputs,
        `Missing field "${field.key}" in vulnerableScenario for ${mod.id}`,
      );
      assert.ok(
        field.key in mod.secureScenario.inputs,
        `Missing field "${field.key}" in secureScenario for ${mod.id}`,
      );
    }
  }
});

test('getScenarioPreset populates expected scenario inputs and generates unique IDs for repeated secure runs', () => {
  const paymentMod = SECURITY_LAB_MODULES.find((m) => m.id === 'payment-security')!;
  const vulnPayment = getScenarioPreset(paymentMod, 'vulnerable');
  assert.equal(vulnPayment.label, 'VULNERABLE TEST SCENARIO');
  assert.equal(vulnPayment.inputs.tamperSignature, true);

  const secPayment1 = getScenarioPreset(paymentMod, 'secure', 1);
  const secPayment2 = getScenarioPreset(paymentMod, 'secure', 2);
  assert.equal(secPayment1.label, 'SECURE TEST SCENARIO');
  assert.equal(secPayment1.inputs.tamperSignature, false);
  assert.notEqual(secPayment1.inputs.transactionId, secPayment2.inputs.transactionId);

  const idorMod = SECURITY_LAB_MODULES.find((m) => m.id === 'idor-protection')!;
  assert.equal(getScenarioPreset(idorMod, 'vulnerable').inputs.orderId, 202);
  assert.equal(getScenarioPreset(idorMod, 'secure').inputs.orderId, 101);

  const priceMod = SECURITY_LAB_MODULES.find((m) => m.id === 'price-manipulation-protection')!;
  assert.equal(getScenarioPreset(priceMod, 'vulnerable').inputs.clientPrice, 1);
  assert.equal(getScenarioPreset(priceMod, 'secure').inputs.clientPrice, 45000);
});

test('computeTestSummary accurately distinguishes passed, failed, and not_executed states', () => {
  const summary = computeTestSummary([
    { status: 'passed' },
    { status: 'passed' },
    { status: 'failed' },
    { status: 'not_executed' },
    { status: 'not_executed' },
  ]);
  assert.deepEqual(summary, {
    total: 5,
    passed: 2,
    failed: 1,
    notExecuted: 2,
  });
});

test('filterSecurityModules filters accurately by category and search query', () => {
  const authModules = filterSecurityModules(SECURITY_LAB_MODULES, 'Authorization', '');
  assert.ok(authModules.length >= 3);
  assert.ok(authModules.every((m) => m.category === 'Authorization'));

  const sqli = filterSecurityModules(SECURITY_LAB_MODULES, 'All', 'sql injection');
  assert.equal(sqli.length, 1);
  assert.equal(sqli[0].id, 'sql-injection-protection');
});

test('buildGitHubFileUrl returns null for placeholder URLs and safe URLs for real repos', () => {
  assert.equal(buildGitHubFileUrl('[YOUR GITHUB URL]', 'server.ts'), null);
  assert.equal(buildGitHubFileUrl('javascript:alert(1)', 'server.ts'), null);
  assert.equal(
    buildGitHubFileUrl('https://github.com/abdulsamad/portfolio/', '/server.ts'),
    'https://github.com/abdulsamad/portfolio/blob/main/server.ts',
  );
});

test('tokenizeCodeLine preserves exact source text without dropping or injecting markup', () => {
  const line = `if user["role"] != "admin": # check role 403`;
  const tokens = tokenizeCodeLine(line);
  assert.equal(tokens.map((t) => t.text).join(''), line);
  assert.ok(tokens.some((t) => t.type === 'keyword' && t.text === 'if'));
  assert.ok(tokens.some((t) => t.type === 'comment'));
});

test('classifyDemoOutcome displays blocked/rejected requests AND vulnerability demonstrations in RED, never GREEN', () => {
  const blockedCases = [
    { mode: 'secure' as const, httpStatus: 401, blocked: true }, // Forged payment webhook
    { mode: 'secure' as const, httpStatus: 403, blocked: true }, // Unauthorized admin / IDOR
    { mode: 'secure' as const, httpStatus: 409, blocked: true }, // Duplicate payment / coupon replay
    { mode: 'secure' as const, httpStatus: 422, blocked: true }, // Price tampering / negative order / secret scan
    { mode: 'secure' as const, httpStatus: 429, blocked: true }, // Rate limit
    { mode: 'secure' as const, httpStatus: 400, blocked: true }, // Prompt injection / invalid upload
    { mode: 'secure' as const, httpStatus: 413, blocked: true }, // Oversized upload
    { mode: 'secure' as const, httpStatus: 200, blocked: true }, // XSS or SQLi neutralized
  ];

  for (const sample of blockedCases) {
    const ui = classifyDemoOutcome(sample);
    assert.equal(ui.tone, 'red', `Expected RED for ${JSON.stringify(sample)}`);
    assert.equal(ui.httpTone, 'red');
    assert.equal(ui.badgeLabel, 'BLOCKED / REJECTED');
    assert.ok(ui.containerClass.includes('red-500'));
    assert.ok(!ui.containerClass.includes('emerald'));
  }

  const vulnerableCases = [
    { mode: 'vulnerable' as const, httpStatus: 200, blocked: false },
    { mode: 'vulnerable' as const, httpStatus: 201, blocked: false },
    { mode: 'vulnerable' as const, httpStatus: 401, blocked: false }, // Unthrottled brute-force demo
    { mode: 'vulnerable' as const, httpStatus: 500, blocked: false }, // SQLi syntax leak demo
  ];

  for (const sample of vulnerableCases) {
    const ui = classifyDemoOutcome(sample);
    assert.equal(ui.tone, 'red', `Expected RED for vulnerable demo ${JSON.stringify(sample)}`);
    assert.equal(ui.httpTone, 'red');
    assert.equal(ui.badgeLabel, 'VULNERABILITY DEMONSTRATED');
    assert.ok(ui.containerClass.includes('red-500'));
    assert.ok(!ui.containerClass.includes('emerald'));
  }
});

test('classifyDemoOutcome displays valid secure operations in GREEN and explicit warnings in AMBER', () => {
  const allowed = classifyDemoOutcome({ mode: 'secure', httpStatus: 200, blocked: false });
  assert.equal(allowed.tone, 'green');
  assert.equal(allowed.badgeLabel, 'ALLOWED / SUCCEEDED');
  assert.equal(allowed.httpLabel, 'HTTP 200');
  assert.ok(allowed.containerClass.includes('emerald-500'));

  const warning = classifyDemoOutcome({
    mode: 'secure',
    httpStatus: 200,
    blocked: false,
    operationStatus: 'warning',
  });
  assert.equal(warning.tone, 'amber');
  assert.equal(warning.badgeLabel, 'WARNING');
  assert.ok(warning.containerClass.includes('amber-500'));
});

test('classifyTestStatus and classifyObservedOperation cleanly separate blocked attack (RED) from passed test (GREEN)', () => {
  const passedTest = classifyTestStatus('passed');
  assert.equal(passedTest.tone, 'green');
  assert.equal(passedTest.badgeLabel, 'SECURITY TEST PASSED');

  const failedTest = classifyTestStatus('failed');
  assert.equal(failedTest.tone, 'red');
  assert.equal(failedTest.badgeLabel, 'SECURITY TEST FAILED');

  const unexecutedTest = classifyTestStatus('not_executed');
  assert.equal(unexecutedTest.tone, 'amber');
  assert.equal(unexecutedTest.badgeLabel, 'NOT EXECUTED');

  const blockedOp = classifyObservedOperation('blocked', 401);
  assert.equal(blockedOp.tone, 'red');
  assert.equal(blockedOp.label, 'BLOCKED');
  assert.equal(blockedOp.httpLabel, 'HTTP 401');

  const allowedOp = classifyObservedOperation('allowed', 200);
  assert.equal(allowedOp.tone, 'green');
  assert.equal(allowedOp.label, 'ALLOWED');
  assert.equal(allowedOp.httpLabel, 'HTTP 200');
});
