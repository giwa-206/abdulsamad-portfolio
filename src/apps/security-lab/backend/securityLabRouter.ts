import express from 'express';
import {
  IsolatedSecurityLabEngine,
  type SecurityDemoMode,
} from './securityLabCore.ts';

export function createSecurityLabRouter(): express.Router {
  const router = express.Router();
  const engine = new IsolatedSecurityLabEngine();

  router.get('/status', (_req, res) => {
    const tests = engine.getTestResults();
    res.json({
      isolatedSandbox: true,
      storage: 'SQLite :memory: (synthetic accounts only)',
      moduleCount: 14,
      testSummary: {
        total: tests.length,
        passed: tests.filter((t) => t.status === 'passed').length,
        failed: tests.filter((t) => t.status === 'failed').length,
        notExecuted: tests.filter((t) => t.status === 'not_executed').length,
      },
    });
  });

  router.post('/demo/:moduleId', (req, res) => {
    const moduleId = String(req.params.moduleId || '').trim().toLowerCase();
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      mode?: unknown;
      input?: unknown;
    };

    const mode: SecurityDemoMode = body.mode === 'vulnerable' ? 'vulnerable' : 'secure';
    const input =
      body.input && typeof body.input === 'object' && !Array.isArray(body.input)
        ? (body.input as Record<string, unknown>)
        : {};

    const result = engine.runDemo(moduleId, mode, input);
    return res.status(200).json(result);
  });

  router.post('/reset', (_req, res) => {
    engine.resetSandboxState();
    return res.json({
      reset: true,
      detail: 'Isolated sandbox database and rate limiters restored to initial synthetic state.',
    });
  });

  router.get('/tests/status', (_req, res) => {
    const results = engine.getTestResults();
    return res.json({
      runtime: 'Node.js + Express + Isolated SQLite (:memory:)',
      pytestSuitePath: 'security-lab-fastapi/test_security_lab.py',
      pytestLocalStatus: 'not_executed_in_browser',
      results,
      summary: {
        total: results.length,
        passed: results.filter((r) => r.status === 'passed').length,
        failed: results.filter((r) => r.status === 'failed').length,
        notExecuted: results.filter((r) => r.status === 'not_executed').length,
      },
    });
  });

  router.post('/tests/run', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
      moduleId?: unknown;
    };
    const moduleId = typeof body.moduleId === 'string' && body.moduleId.trim() ? body.moduleId.trim() : undefined;
    const results = engine.runAutomatedTestSuite(moduleId);

    return res.json({
      runtime: 'Node.js + Express + Isolated SQLite (:memory:)',
      executedScope: moduleId || 'all',
      results,
      summary: {
        total: results.length,
        passed: results.filter((r) => r.status === 'passed').length,
        failed: results.filter((r) => r.status === 'failed').length,
        notExecuted: results.filter((r) => r.status === 'not_executed').length,
      },
    });
  });

  return router;
}
