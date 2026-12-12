import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Edit3,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface DevPulseUser {
  id: number;
  fullName: string;
  email: string;
  organization: string;
}

interface MonitoredEndpoint {
  id: number;
  name: string;
  url: string;
  method: 'GET' | 'HEAD';
  interval_seconds: number;
  expected_status: number;
  is_active: boolean;
  current_status: 'up' | 'down' | 'unknown';
  last_status_code: number | null;
  last_latency_ms: number | null;
  last_checked_at: string | null;
  total_checks: number;
  uptime_percent: number | null;
  avg_latency_ms: number | null;
}

interface CheckHistoryItem {
  id: number;
  status_code: number | null;
  response_time_ms: number;
  is_up: boolean;
  error_message: string | null;
  checked_at: string;
}

interface IncidentItem {
  id: number;
  endpoint_id: number;
  endpoint_name: string;
  endpoint_url: string;
  started_at: string;
  resolved_at: string | null;
  failure_reason: string;
  status: 'open' | 'resolved';
}

interface DevPulseAppProps {
  onBackToPortfolio: () => void;
  onViewCaseStudy: () => void;
}

export function DevPulseApp({ onBackToPortfolio, onViewCaseStudy }: DevPulseAppProps) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<DevPulseUser | null>(null);

  // Auth form state (shown when signed out)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authFullName, setAuthFullName] = useState('');
  const [authOrg, setAuthOrg] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Monitoring dashboard state
  const [endpoints, setEndpoints] = useState<MonitoredEndpoint[]>([]);
  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [selectedEndpointId, setSelectedEndpointId] = useState<number | null>(null);
  const [history, setHistory] = useState<CheckHistoryItem[]>([]);
  const [metricsSummary, setMetricsSummary] = useState<{
    totalChecks: number;
    uptimePercent: number | null;
    avgLatencyMs: number | null;
    p95LatencyMs: number | null;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [notificationsHealthy, setNotificationsHealthy] = useState<boolean>(true);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Add / Edit Endpoint Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEndpoint, setEditingEndpoint] = useState<MonitoredEndpoint | null>(null);
  const [epName, setEpName] = useState('');
  const [epUrl, setEpUrl] = useState('');
  const [epMethod, setEpMethod] = useState<'GET' | 'HEAD'>('GET');
  const [epInterval, setEpInterval] = useState('30');
  const [epExpectedStatus, setEpExpectedStatus] = useState('200');
  const [epSaving, setEpSaving] = useState(false);

  const loadMetrics = useCallback(async (authToken: string, endpointId: number) => {
    try {
      const res = await fetch(`/api/devpulse/endpoints/${endpointId}/metrics`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        history?: CheckHistoryItem[];
        summary?: {
          totalChecks: number;
          uptimePercent: number | null;
          avgLatencyMs: number | null;
          p95LatencyMs: number | null;
        };
      };
      setHistory(data.history || []);
      setMetricsSummary(data.summary || null);
    } catch {
      // Keep previous metrics
    }
  }, []);

  const refreshDashboard = useCallback(
    async (authToken: string, preferredEndpointId?: number | null) => {
      setLoading(true);
      try {
        const headers = { Authorization: `Bearer ${authToken}` };
        const [epRes, incRes, targetRes] = await Promise.all([
          fetch('/api/devpulse/endpoints', { headers }),
          fetch('/api/devpulse/incidents', { headers }),
          fetch('/api/devpulse/targets/notifications/state'),
        ]);
        const epData = (await epRes.json()) as { endpoints?: MonitoredEndpoint[] };
        const incData = (await incRes.json()) as { incidents?: IncidentItem[] };
        const targetData = (await targetRes.json()) as { healthy?: boolean };

        const list = epData.endpoints || [];
        setEndpoints(list);
        setIncidents(incData.incidents || []);
        setNotificationsHealthy(Boolean(targetData.healthy));

        const targetId =
          preferredEndpointId !== undefined
            ? preferredEndpointId
            : selectedEndpointId && list.some((e) => e.id === selectedEndpointId)
              ? selectedEndpointId
              : list[0]?.id ?? null;

        setSelectedEndpointId(targetId);
        if (targetId) {
          await loadMetrics(authToken, targetId);
        } else {
          setHistory([]);
          setMetricsSummary(null);
        }
      } catch {
        setBanner({ kind: 'error', text: 'Unable to refresh DevPulse monitoring data.' });
      } finally {
        setLoading(false);
      }
    },
    [selectedEndpointId, loadMetrics],
  );

  // Auto-refresh dashboard every 20 seconds while signed in so background probes show up live
  useEffect(() => {
    if (!token) return;
    const timer = setInterval(() => {
      void refreshDashboard(token);
    }, 20_000);
    return () => clearInterval(timer);
  }, [token, refreshDashboard]);

  const fillDemoCredentials = () => {
    setAuthMode('login');
    setAuthEmail('demo@devpulse.dev');
    setAuthPassword('DevPulseDemo!2026');
    setAuthError(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const endpoint =
        authMode === 'login' ? '/api/devpulse/auth/login' : '/api/devpulse/auth/register';
      const payload =
        authMode === 'login'
          ? { email: authEmail, password: authPassword }
          : {
              fullName: authFullName,
              organization: authOrg,
              email: authEmail,
              password: authPassword,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { token?: string; user?: DevPulseUser; detail?: string };
      if (!res.ok || !data.token || !data.user) {
        setAuthError(data.detail || 'Authentication failed.');
        return;
      }

      setToken(data.token);
      setUser(data.user);
      setAuthPassword('');
      await refreshDashboard(data.token, undefined);
    } catch {
      setAuthError('Network error contacting DevPulse API.');
    } finally {
      setAuthBusy(false);
    }
  };

  const openEndpointModal = (ep: MonitoredEndpoint | null) => {
    setEditingEndpoint(ep);
    setEpName(ep?.name || '');
    setEpUrl(ep?.url || 'https://api.github.com');
    setEpMethod(ep?.method || 'GET');
    setEpInterval(String(ep?.interval_seconds || 30));
    setEpExpectedStatus(String(ep?.expected_status || 200));
    setModalOpen(true);
  };

  const handleSaveEndpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setEpSaving(true);
    setBanner(null);
    try {
      const url = editingEndpoint
        ? `/api/devpulse/endpoints/${editingEndpoint.id}`
        : '/api/devpulse/endpoints';
      const method = editingEndpoint ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: epName,
          url: epUrl,
          method: epMethod,
          intervalSeconds: Number(epInterval),
          expectedStatus: Number(epExpectedStatus),
        }),
      });
      const data = (await res.json()) as {
        endpoint?: { id: number };
        detail?: string;
      };
      if (!res.ok) {
        setBanner({ kind: 'error', text: data.detail || 'Could not save monitored endpoint.' });
        return;
      }

      setModalOpen(false);
      setBanner({
        kind: 'success',
        text: editingEndpoint
          ? 'Endpoint configuration updated.'
          : 'Endpoint added and initial real HTTP health check recorded.',
      });
      await refreshDashboard(token, data.endpoint?.id);
    } catch {
      setBanner({ kind: 'error', text: 'Network error saving endpoint.' });
    } finally {
      setEpSaving(false);
    }
  };

  const handleRunCheckNow = async (endpointId: number) => {
    if (!token) return;
    setCheckingId(endpointId);
    setBanner(null);
    try {
      const res = await fetch(`/api/devpulse/endpoints/${endpointId}/check`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        check?: { status_code: number | null; response_time_ms: number; is_up: number };
        detail?: string;
      };
      if (!res.ok) {
        setBanner({ kind: 'error', text: data.detail || 'Health check failed.' });
        return;
      }
      setBanner({
        kind: 'success',
        text: `Live HTTP check completed: status ${data.check?.status_code ?? 'ERR'} in ${data.check?.response_time_ms ?? 0}ms.`,
      });
      await refreshDashboard(token, endpointId);
    } catch {
      setBanner({ kind: 'error', text: 'Failed to trigger live check.' });
    } finally {
      setCheckingId(null);
    }
  };

  const handleDeleteEndpoint = async (endpointId: number) => {
    if (!token) return;
    setBanner(null);
    try {
      const res = await fetch(`/api/devpulse/endpoints/${endpointId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = (await res.json()) as { detail?: string };
        setBanner({ kind: 'error', text: data.detail || 'Could not delete endpoint.' });
        return;
      }
      setBanner({ kind: 'success', text: 'Endpoint removed from monitoring.' });
      await refreshDashboard(token, null);
    } catch {
      setBanner({ kind: 'error', text: 'Failed to delete endpoint.' });
    }
  };

  const handleToggleDemoOutage = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/devpulse/targets/notifications/toggle', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { healthy?: boolean };
      setNotificationsHealthy(Boolean(data.healthy));
      const notifEp = endpoints.find((ep) => ep.url.includes('/targets/notifications'));
      if (notifEp) {
        await handleRunCheckNow(notifEp.id);
      }
    } catch {
      setBanner({ kind: 'error', text: 'Could not toggle target endpoint health.' });
    }
  };

  const selectedEndpoint = endpoints.find((e) => e.id === selectedEndpointId) || null;
  const chartData = history.map((item, idx) => ({
    label: `#${idx + 1}`,
    latency: item.response_time_ms,
    statusCode: item.status_code ?? 0,
    state: item.is_up ? 'UP' : 'DOWN',
  }));

  return (
    <div className="min-h-screen bg-[#090A0F] text-[#EDEDEF]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D14]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackToPortfolio}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[#9BA1AE] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Portfolio</span>
            </button>
            <span aria-hidden="true" className="text-white/20">
              /
            </span>
            <span className="font-display text-base font-bold text-white whitespace-nowrap shrink-0">
              DevPulse
            </span>
            <button
              type="button"
              onClick={onViewCaseStudy}
              className="hidden sm:inline-flex items-center gap-1 text-xs text-[#60A5FA] hover:text-[#93C5FD] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Architecture & Docs</span>
            </button>
          </div>

          {user && (
            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden md:inline text-xs text-[#9BA1AE]">
                {user.fullName}
                {user.organization ? ` · ${user.organization}` : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  setToken(null);
                  setUser(null);
                  setEndpoints([]);
                  setIncidents([]);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#11141E] px-3.5 py-1.5 text-xs font-medium text-white hover:border-white/25 whitespace-nowrap cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
        {!user ? (
          /* Authenticated Console Sign-In / Registration Gate */
          <div className="mx-auto max-w-md py-10">
            <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6 sm:p-8">
              <div className="flex items-center gap-2 text-[#60A5FA]">
                <Activity className="h-5 w-5" aria-hidden="true" />
                <span className="text-xs font-medium">API Uptime & Latency Console</span>
              </div>
              <h1 className="mt-3 font-display text-2xl font-bold text-white">
                {authMode === 'login' ? 'Sign In to DevPulse' : 'Create Monitoring Account'}
              </h1>
              <p className="mt-2 text-sm text-[#9BA1AE]">
                Monitor real HTTP endpoints on scheduled intervals, measure actual response times,
                and track live incidents.
              </p>

              <div className="mt-5 flex gap-1 rounded-lg bg-[#090A0F] p-1 border border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                    authMode === 'login' ? 'bg-[#2563EB] text-white' : 'text-[#9BA1AE]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('register')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                    authMode === 'register' ? 'bg-[#2563EB] text-white' : 'text-[#9BA1AE]'
                  }`}
                >
                  Register
                </button>
              </div>

              {authMode === 'login' && (
                <button
                  type="button"
                  onClick={fillDemoCredentials}
                  className="mt-4 w-full min-h-[38px] rounded-lg border border-[#3B82F6]/35 bg-[#12192B] px-3 py-2 text-xs font-medium text-[#93C5FD] hover:border-[#60A5FA] cursor-pointer"
                >
                  Fill Pre-Configured Monitoring Demo Account
                </button>
              )}

              <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
                {authMode === 'register' && (
                  <>
                    <div>
                      <label htmlFor="dp-name" className="block text-xs text-[#C8CDD8]">
                        Full Name
                      </label>
                      <input
                        id="dp-name"
                        type="text"
                        required
                        value={authFullName}
                        onChange={(e) => setAuthFullName(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="dp-org" className="block text-xs text-[#C8CDD8]">
                        Team / Organization (optional)
                      </label>
                      <input
                        id="dp-org"
                        type="text"
                        value={authOrg}
                        onChange={(e) => setAuthOrg(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label htmlFor="dp-email" className="block text-xs text-[#C8CDD8]">
                    Email Address
                  </label>
                  <input
                    id="dp-email"
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dp-password" className="block text-xs text-[#C8CDD8]">
                    Password
                  </label>
                  <input
                    id="dp-password"
                    type="password"
                    required
                    minLength={8}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>

                {authError && (
                  <p role="alert" className="text-xs text-red-400">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full min-h-[42px] rounded-lg bg-[#2563EB] py-2 text-sm font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
                >
                  {authBusy
                    ? 'Authenticating...'
                    : authMode === 'login'
                      ? 'Open Monitoring Console'
                      : 'Create Account'}
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* Authenticated DevPulse Monitoring Dashboard */
          <div>
            {banner && (
              <div
                role={banner.kind === 'error' ? 'alert' : 'status'}
                className={`mb-6 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
                  banner.kind === 'error'
                    ? 'border-red-500/35 bg-red-500/[0.08] text-red-100'
                    : 'border-emerald-500/35 bg-emerald-500/[0.08] text-emerald-100'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {banner.kind === 'error' ? (
                    <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  )}
                  <span>{banner.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBanner(null)}
                  aria-label="Dismiss notification"
                  className="text-current/70 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Header & Primary Controls */}
            <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  DevPulse Monitoring Console
                </h1>
                <p className="mt-1 text-sm text-[#9BA1AE]">
                  Background worker polls active endpoints on schedule using real HTTP requests.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => token && void refreshDashboard(token)}
                  disabled={loading}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#11141E] px-3.5 py-2 text-xs font-medium text-[#EDEDEF] hover:border-white/25 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleDemoOutage}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/[0.08] px-3.5 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/15 whitespace-nowrap cursor-pointer"
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {notificationsHealthy
                      ? 'Test 503 Outage on Target'
                      : 'Restore Target to 200 OK'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openEndpointModal(null)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] whitespace-nowrap cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add Endpoint</span>
                </button>
              </div>
            </div>

            {/* Fleet KPI Summary */}
            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                <p className="text-xs text-[#8E95A4]">Monitored Endpoints</p>
                <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                  {endpoints.length}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                <p className="text-xs text-[#8E95A4]">Operational (UP)</p>
                <p className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                  {endpoints.filter((e) => e.current_status === 'up').length}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                <p className="text-xs text-[#8E95A4]">Degraded / Down</p>
                <p className="mt-2 font-mono text-2xl font-bold text-red-400 tabular-nums">
                  {endpoints.filter((e) => e.current_status === 'down').length}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                <p className="text-xs text-[#8E95A4]">Open Incidents</p>
                <p className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">
                  {incidents.filter((i) => i.status === 'open').length}
                </p>
              </div>
            </div>

            {/* Main 2-Column Monitoring Workspace */}
            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Monitored Endpoints List */}
              <div className="lg:col-span-5">
                <h2 className="font-display text-lg font-bold text-white">Monitored APIs</h2>
                {endpoints.length === 0 ? (
                  <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-8 text-center">
                    <p className="text-sm text-[#9BA1AE]">
                      No endpoints configured yet. Add an HTTP/HTTPS URL to begin real health
                      checks.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {endpoints.map((ep) => {
                      const selected = ep.id === selectedEndpointId;
                      return (
                        <div
                          key={ep.id}
                          className={`rounded-xl border p-4 transition-colors ${
                            selected
                              ? 'border-[#3B82F6]/60 bg-[#121828]'
                              : 'border-white/[0.08] bg-[#0D0F16] hover:border-white/[0.15]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEndpointId(ep.id);
                                if (token) void loadMetrics(token, ep.id);
                              }}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-2 text-xs">
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    ep.current_status === 'up'
                                      ? 'bg-emerald-400'
                                      : ep.current_status === 'down'
                                        ? 'bg-red-400'
                                        : 'bg-[#6B7280]'
                                  }`}
                                />
                                <span className="font-mono uppercase text-[#C8CDD8]">
                                  {ep.current_status}
                                </span>
                                <span className="font-mono text-[#7D8596] tabular-nums">
                                  {ep.last_status_code ? `HTTP ${ep.last_status_code}` : 'Pending'}
                                </span>
                                {ep.last_latency_ms !== null && (
                                  <span className="font-mono text-[#93C5FD] tabular-nums">
                                    {ep.last_latency_ms}ms
                                  </span>
                                )}
                              </div>
                              <p className="mt-1.5 font-display text-sm font-semibold text-white truncate">
                                {ep.name}
                              </p>
                              <p className="mt-0.5 font-mono text-[11px] text-[#8E95A4] truncate">
                                {ep.method} {ep.url}
                              </p>
                              <p className="mt-2 font-mono text-[11px] text-[#7D8596] tabular-nums">
                                Every {ep.interval_seconds}s ·{' '}
                                {ep.uptime_percent !== null
                                  ? `${ep.uptime_percent}% uptime (${ep.total_checks} checks)`
                                  : 'No checks yet'}
                              </p>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleRunCheckNow(ep.id)}
                                disabled={checkingId === ep.id}
                                aria-label={`Run check now for ${ep.name}`}
                                title="Run HTTP check now"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-[#93C5FD] hover:border-[#3B82F6] cursor-pointer"
                              >
                                <Play className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEndpointModal(ep)}
                                aria-label={`Edit ${ep.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-[#9BA1AE] hover:text-white cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteEndpoint(ep.id)}
                                aria-label={`Delete ${ep.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-red-300 hover:border-red-500/40 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Column: Interactive Recharts Latency Chart + Availability Strip + Incident Log */}
              <div className="space-y-6 lg:col-span-7">
                <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/[0.07]">
                    <div>
                      <p className="text-xs text-[#60A5FA]">Response-Time Telemetry</p>
                      <h2 className="mt-1 font-display text-lg font-bold text-white">
                        {selectedEndpoint ? selectedEndpoint.name : 'Select an endpoint'}
                      </h2>
                    </div>
                    {metricsSummary && (
                      <div className="flex flex-wrap gap-4 font-mono text-xs tabular-nums">
                        <div>
                          <span className="text-[#7D8596]">Uptime: </span>
                          <span className="text-emerald-400">
                            {metricsSummary.uptimePercent !== null
                              ? `${metricsSummary.uptimePercent}%`
                              : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#7D8596]">Avg: </span>
                          <span className="text-white">
                            {metricsSummary.avgLatencyMs !== null
                              ? `${metricsSummary.avgLatencyMs}ms`
                              : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#7D8596]">P95: </span>
                          <span className="text-[#93C5FD]">
                            {metricsSummary.p95LatencyMs !== null
                              ? `${metricsSummary.p95LatencyMs}ms`
                              : '—'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Interactive Response Time Chart */}
                  {chartData.length > 0 ? (
                    <div className="mt-5 h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData}>
                          <defs>
                            <linearGradient id="latencyFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                              <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                          <XAxis dataKey="label" stroke="#7D8596" fontSize={11} />
                          <YAxis stroke="#7D8596" fontSize={11} unit="ms" />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0D0F16',
                              border: '1px solid rgba(255,255,255,0.12)',
                              borderRadius: '8px',
                              fontSize: '12px',
                              color: '#EDEDEF',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="latency"
                            stroke="#60A5FA"
                            strokeWidth={2}
                            fill="url(#latencyFill)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="mt-5 flex h-44 items-center justify-center rounded-lg border border-white/[0.06] bg-[#090A0F] text-sm text-[#8E95A4]">
                      Run a live HTTP check to record real latency measurements.
                    </div>
                  )}

                  {/* Availability History Bar Strip */}
                  {history.length > 0 && (
                    <div className="mt-5 pt-4 border-t border-white/[0.07]">
                      <p className="text-xs text-[#8E95A4]">
                        Recent Availability History ({history.length} recorded probes)
                      </p>
                      <div className="mt-2.5 flex items-end gap-1">
                        {history.map((h) => (
                          <div
                            key={h.id}
                            title={`${h.checked_at} · ${h.is_up ? 'UP' : 'DOWN'} · HTTP ${h.status_code ?? 'ERR'} · ${h.response_time_ms}ms`}
                            className={`h-7 flex-1 rounded-sm ${
                              h.is_up ? 'bg-emerald-500/80' : 'bg-red-500/85'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Incident History Panel */}
                <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5 sm:p-6">
                  <h2 className="font-display text-lg font-bold text-white">Incident History</h2>
                  {incidents.length === 0 ? (
                    <p className="mt-3 text-sm text-[#8E95A4]">
                      No downtime incidents recorded yet. Use &ldquo;Test 503 Outage on Target&rdquo;
                      above to trigger and observe real incident detection and automatic recovery.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-white/[0.06]">
                      {incidents.map((inc) => (
                        <div key={inc.id} className="py-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-white">{inc.endpoint_name}</span>
                            <span
                              className={`font-mono uppercase ${
                                inc.status === 'open' ? 'text-red-400' : 'text-emerald-400'
                              }`}
                            >
                              {inc.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#9BA1AE]">{inc.failure_reason}</p>
                          <p className="mt-1 font-mono text-[11px] text-[#6B7280]">
                            Started: {inc.started_at}
                            {inc.resolved_at ? ` · Resolved: ${inc.resolved_at}` : ' · Ongoing'}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ADD / EDIT ENDPOINT MODAL */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingEndpoint ? 'Edit monitored endpoint' : 'Add monitored endpoint'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-white/[0.12] bg-[#0D0F16] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-bold text-white">
                {editingEndpoint ? 'Edit Monitored Endpoint' : 'Add API Endpoint to Monitor'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close endpoint modal"
                className="text-[#9BA1AE] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEndpoint} className="mt-4 space-y-4">
              <div>
                <label htmlFor="dp-ep-name" className="block text-xs text-[#C8CDD8]">
                  Service Name
                </label>
                <input
                  id="dp-ep-name"
                  type="text"
                  required
                  value={epName}
                  onChange={(e) => setEpName(e.target.value)}
                  placeholder="e.g. GitHub Public API"
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="dp-ep-url" className="block text-xs text-[#C8CDD8]">
                  Endpoint URL (public HTTPS or local /api/devpulse/targets/*)
                </label>
                <input
                  id="dp-ep-url"
                  type="url"
                  required
                  value={epUrl}
                  onChange={(e) => setEpUrl(e.target.value)}
                  placeholder="https://api.github.com"
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="dp-ep-method" className="block text-xs text-[#C8CDD8]">
                    HTTP Method
                  </label>
                  <select
                    id="dp-ep-method"
                    value={epMethod}
                    onChange={(e) => setEpMethod(e.target.value as 'GET' | 'HEAD')}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="GET">GET</option>
                    <option value="HEAD">HEAD</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="dp-ep-interval" className="block text-xs text-[#C8CDD8]">
                    Interval (sec)
                  </label>
                  <input
                    id="dp-ep-interval"
                    type="number"
                    min={15}
                    max={3600}
                    required
                    value={epInterval}
                    onChange={(e) => setEpInterval(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dp-ep-status" className="block text-xs text-[#C8CDD8]">
                    Expected HTTP
                  </label>
                  <input
                    id="dp-ep-status"
                    type="number"
                    min={100}
                    max={599}
                    required
                    value={epExpectedStatus}
                    onChange={(e) => setEpExpectedStatus(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[40px] rounded-lg border border-white/[0.12] px-4 py-2 text-xs text-[#9BA1AE] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={epSaving}
                  className="min-h-[40px] rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
                >
                  {epSaving ? 'Saving...' : editingEndpoint ? 'Save Changes' : 'Add & Check Now'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
