import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  LogOut,
  MapPin,
  Plus,
  Search,
  Send,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface JobFlowUser {
  id: number;
  fullName: string;
  email: string;
  role: 'employer' | 'applicant';
  companyName: string;
  headline: string;
  location: string;
  bio: string;
  skills: string;
}

interface JobItem {
  id: number;
  employer_id: number;
  employer_name: string;
  company_name: string;
  title: string;
  department: string;
  location: string;
  work_type: 'Remote' | 'Hybrid' | 'On-site';
  employment_type: 'Full-time' | 'Part-time' | 'Contract' | 'Internship';
  salary_range: string;
  description: string;
  requirements: string;
  status: 'open' | 'closed';
  applicant_count: number;
  created_at: string;
}

interface ApplicationItem {
  id: number;
  job_id: number;
  job_title: string;
  company_name: string;
  job_location: string;
  applicant_id: number;
  applicant_name: string;
  applicant_email: string;
  applicant_headline: string;
  applicant_skills: string;
  cover_note: string;
  portfolio_url: string;
  status: 'pending' | 'accepted' | 'rejected';
  reviewer_note: string;
  submitted_at: string;
}

interface JobFlowAppProps {
  onBackToPortfolio: () => void;
  onViewCaseStudy: () => void;
}

const STATUS_STYLE: Record<ApplicationItem['status'], string> = {
  pending: 'text-amber-300',
  accepted: 'text-emerald-400',
  rejected: 'text-red-400',
};

export function JobFlowApp({ onBackToPortfolio, onViewCaseStudy }: JobFlowAppProps) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<JobFlowUser | null>(null);
  const [activeTab, setActiveTab] = useState<'jobs' | 'dashboard' | 'applications' | 'profile'>('jobs');

  // Public Job Board state
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [workTypeFilter, setWorkTypeFilter] = useState('');
  const [employmentFilter, setEmploymentFilter] = useState('');

  // Auth modal state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authRole, setAuthRole] = useState<'applicant' | 'employer'>('applicant');
  const [authFullName, setAuthFullName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authCompany, setAuthCompany] = useState('');
  const [authLocation, setAuthLocation] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Role-specific workspace data
  const [myJobs, setMyJobs] = useState<JobItem[]>([]);
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Apply modal state
  const [applyingJob, setApplyingJob] = useState<JobItem | null>(null);
  const [coverNote, setCoverNote] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [applySubmitting, setApplySubmitting] = useState(false);

  // Create / Edit Job modal state
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobItem | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [jobDepartment, setJobDepartment] = useState('Engineering');
  const [jobLocation, setJobLocation] = useState('');
  const [jobWorkType, setJobWorkType] = useState<'Remote' | 'Hybrid' | 'On-site'>('Remote');
  const [jobEmploymentType, setJobEmploymentType] = useState<
    'Full-time' | 'Part-time' | 'Contract' | 'Internship'
  >('Full-time');
  const [jobSalary, setJobSalary] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [jobRequirements, setJobRequirements] = useState('');
  const [jobStatus, setJobStatus] = useState<'open' | 'closed'>('open');
  const [jobSaving, setJobSaving] = useState(false);

  // Profile form state
  const [profileName, setProfileName] = useState('');
  const [profileCompany, setProfileCompany] = useState('');
  const [profileHeadline, setProfileHeadline] = useState('');
  const [profileLocation, setProfileLocation] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileSkills, setProfileSkills] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  // Reviewer notes per application
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});

  const fetchPublicJobs = useCallback(async () => {
    setJobsLoading(true);
    setJobsError(null);
    try {
      const params = new URLSearchParams({ status: 'open' });
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (workTypeFilter) params.set('workType', workTypeFilter);
      if (employmentFilter) params.set('employmentType', employmentFilter);

      const res = await fetch(`/api/jobflow/jobs?${params.toString()}`);
      const data = (await res.json()) as { jobs?: JobItem[]; detail?: string };
      if (!res.ok) throw new Error(data.detail || 'Failed to load jobs.');
      setJobs(data.jobs || []);
    } catch (err) {
      setJobsError(err instanceof Error ? err.message : 'Unable to fetch job listings.');
    } finally {
      setJobsLoading(false);
    }
  }, [searchQuery, workTypeFilter, employmentFilter]);

  const fetchRoleWorkspace = useCallback(async (authToken: string, role: 'employer' | 'applicant') => {
    setWorkspaceLoading(true);
    try {
      const headers = { Authorization: `Bearer ${authToken}` };
      if (role === 'employer') {
        const [jobsRes, appsRes] = await Promise.all([
          fetch('/api/jobflow/employer/jobs', { headers }),
          fetch('/api/jobflow/employer/applications', { headers }),
        ]);
        const jobsData = (await jobsRes.json()) as { jobs?: JobItem[] };
        const appsData = (await appsRes.json()) as { applications?: ApplicationItem[] };
        setMyJobs(jobsData.jobs || []);
        setApplications(appsData.applications || []);
      } else {
        const appsRes = await fetch('/api/jobflow/applicant/applications', { headers });
        const appsData = (await appsRes.json()) as { applications?: ApplicationItem[] };
        setApplications(appsData.applications || []);
      }
    } catch {
      setBanner({ kind: 'error', text: 'Failed to refresh dashboard data.' });
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPublicJobs();
  }, [fetchPublicJobs]);

  useEffect(() => {
    if (user) {
      setProfileName(user.fullName);
      setProfileCompany(user.companyName);
      setProfileHeadline(user.headline);
      setProfileLocation(user.location);
      setProfileBio(user.bio);
      setProfileSkills(user.skills);
    }
  }, [user]);

  const openAuthModal = (mode: 'login' | 'register', role: 'applicant' | 'employer' = 'applicant') => {
    setAuthMode(mode);
    setAuthRole(role);
    setAuthError(null);
    setAuthModalOpen(true);
  };

  const handleDemoFill = (role: 'employer' | 'applicant') => {
    setAuthMode('login');
    setAuthEmail(role === 'employer' ? 'employer@jobflow.dev' : 'applicant@jobflow.dev');
    setAuthPassword(role === 'employer' ? 'EmployerDemo!2026' : 'ApplicantDemo!2026');
    setAuthError(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const endpoint = authMode === 'login' ? '/api/jobflow/auth/login' : '/api/jobflow/auth/register';
      const payload =
        authMode === 'login'
          ? { email: authEmail, password: authPassword }
          : {
              fullName: authFullName,
              email: authEmail,
              password: authPassword,
              role: authRole,
              companyName: authCompany,
              location: authLocation,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { token?: string; user?: JobFlowUser; detail?: string };
      if (!res.ok || !data.token || !data.user) {
        setAuthError(data.detail || 'Authentication failed.');
        return;
      }

      setToken(data.token);
      setUser(data.user);
      setAuthModalOpen(false);
      setAuthPassword('');
      setActiveTab('dashboard');
      setBanner({
        kind: 'success',
        text: `Signed in as ${data.user.fullName} (${data.user.role}).`,
      });
      await fetchRoleWorkspace(data.token, data.user.role);
    } catch {
      setAuthError('Network error contacting JobFlow API.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setMyJobs([]);
    setApplications([]);
    setActiveTab('jobs');
    setBanner({ kind: 'success', text: 'Signed out cleanly.' });
  };

  const openJobEditor = (job: JobItem | null) => {
    setEditingJob(job);
    setJobTitle(job?.title || '');
    setJobDepartment(job?.department || 'Engineering');
    setJobLocation(job?.location || user?.location || 'Lagos, Nigeria');
    setJobWorkType(job?.work_type || 'Remote');
    setJobEmploymentType(job?.employment_type || 'Full-time');
    setJobSalary(job?.salary_range || '');
    setJobDescription(job?.description || '');
    setJobRequirements(job?.requirements || '');
    setJobStatus(job?.status || 'open');
    setJobModalOpen(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user) return;
    setJobSaving(true);
    setBanner(null);
    try {
      const url = editingJob ? `/api/jobflow/jobs/${editingJob.id}` : '/api/jobflow/jobs';
      const method = editingJob ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: jobTitle,
          department: jobDepartment,
          location: jobLocation,
          workType: jobWorkType,
          employmentType: jobEmploymentType,
          salaryRange: jobSalary,
          description: jobDescription,
          requirements: jobRequirements,
          status: jobStatus,
        }),
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        setBanner({ kind: 'error', text: data.detail || 'Could not save job posting.' });
        return;
      }
      setJobModalOpen(false);
      setBanner({
        kind: 'success',
        text: editingJob ? 'Job posting updated.' : 'New job posting published.',
      });
      await Promise.all([fetchPublicJobs(), fetchRoleWorkspace(token, user.role)]);
    } catch {
      setBanner({ kind: 'error', text: 'Network error while saving job posting.' });
    } finally {
      setJobSaving(false);
    }
  };

  const handleDeleteJob = async (jobId: number) => {
    if (!token || !user) return;
    setBanner(null);
    try {
      const res = await fetch(`/api/jobflow/jobs/${jobId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = (await res.json()) as { detail?: string };
        setBanner({ kind: 'error', text: data.detail || 'Could not delete job.' });
        return;
      }
      setBanner({ kind: 'success', text: 'Job posting deleted permanently.' });
      await Promise.all([fetchPublicJobs(), fetchRoleWorkspace(token, user.role)]);
    } catch {
      setBanner({ kind: 'error', text: 'Failed to delete job posting.' });
    }
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user || !applyingJob) return;
    setApplySubmitting(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/jobflow/jobs/${applyingJob.id}/applications`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ coverNote, portfolioUrl }),
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        setBanner({ kind: 'error', text: data.detail || 'Could not submit application.' });
        return;
      }
      setApplyingJob(null);
      setCoverNote('');
      setPortfolioUrl('');
      setBanner({ kind: 'success', text: `Application submitted for ${applyingJob.title}.` });
      await Promise.all([fetchPublicJobs(), fetchRoleWorkspace(token, user.role)]);
    } catch {
      setBanner({ kind: 'error', text: 'Network error submitting application.' });
    } finally {
      setApplySubmitting(false);
    }
  };

  const handleApplicationDecision = async (
    applicationId: number,
    status: 'accepted' | 'rejected',
  ) => {
    if (!token || !user) return;
    setBanner(null);
    try {
      const res = await fetch(`/api/jobflow/applications/${applicationId}/decision`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          reviewerNote: reviewNotes[applicationId] || '',
        }),
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        setBanner({ kind: 'error', text: data.detail || 'Failed to update status.' });
        return;
      }
      setBanner({
        kind: 'success',
        text: `Application marked as ${status}.`,
      });
      await fetchRoleWorkspace(token, user.role);
    } catch {
      setBanner({ kind: 'error', text: 'Failed to update application status.' });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setProfileSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/jobflow/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: profileName,
          companyName: profileCompany,
          headline: profileHeadline,
          location: profileLocation,
          bio: profileBio,
          skills: profileSkills,
        }),
      });
      const data = (await res.json()) as { user?: JobFlowUser; detail?: string };
      if (!res.ok || !data.user) {
        setBanner({ kind: 'error', text: data.detail || 'Could not update profile.' });
        return;
      }
      setUser(data.user);
      setBanner({ kind: 'success', text: 'Profile saved to database.' });
    } catch {
      setBanner({ kind: 'error', text: 'Network error saving profile.' });
    } finally {
      setProfileSaving(false);
    }
  };

  const appliedJobIds = new Set(applications.map((a) => a.job_id));

  return (
    <div className="min-h-screen bg-[#090A0F] text-[#EDEDEF]">
      {/* App Workspace Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D14]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackToPortfolio}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[#9BA1AE] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Portfolio</span>
            </button>
            <span aria-hidden="true" className="text-white/20">
              /
            </span>
            <span className="font-display text-base font-bold text-white whitespace-nowrap shrink-0">
              JobFlow
            </span>
            <button
              type="button"
              onClick={onViewCaseStudy}
              className="hidden sm:inline-flex items-center gap-1 text-xs text-[#60A5FA] hover:text-[#93C5FD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Architecture & Docs</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <>
                <span className="hidden md:inline text-xs text-[#9BA1AE]">
                  {user.fullName} · <span className="capitalize text-[#93C5FD]">{user.role}</span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#11141E] px-3.5 py-1.5 text-xs font-medium text-[#EDEDEF] hover:border-white/25 whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="min-h-[38px] rounded-lg border border-white/[0.12] bg-[#11141E] px-3.5 py-1.5 text-xs font-medium text-[#EDEDEF] hover:border-white/25 whitespace-nowrap cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="min-h-[38px] rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#3B82F6] whitespace-nowrap cursor-pointer"
                >
                  Create Account
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
        {/* Feedback Banner */}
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

        {/* Workspace Navigation Tabs */}
        <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              JobFlow Recruitment Platform
            </h1>
            <p className="mt-1 text-sm text-[#9BA1AE]">
              Role-based job postings, candidate tracking, and hiring decisions backed by SQL
              persistence.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="JobFlow sections"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0D0F16] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'jobs'}
              onClick={() => setActiveTab('jobs')}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'jobs' ? 'bg-[#2563EB] text-white' : 'text-[#9BA1AE] hover:text-white'
              }`}
            >
              Job Board
            </button>

            {user && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'dashboard'}
                  onClick={() => setActiveTab('dashboard')}
                  className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'dashboard'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9BA1AE] hover:text-white'
                  }`}
                >
                  {user.role === 'employer' ? 'Employer Dashboard' : 'Applicant Dashboard'}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'applications'}
                  onClick={() => setActiveTab('applications')}
                  className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'applications'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9BA1AE] hover:text-white'
                  }`}
                >
                  {user.role === 'employer'
                    ? `Applicants (${applications.length})`
                    : `My Applications (${applications.length})`}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'profile'}
                  onClick={() => setActiveTab('profile')}
                  className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'profile'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9BA1AE] hover:text-white'
                  }`}
                >
                  Profile
                </button>
              </>
            )}
          </div>
        </div>

        {/* Unauthenticated Prompt Strip */}
        {!user && (
          <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#3B82F6]/25 bg-[#101626] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-[#DCE7FA]">
              <p className="font-medium text-white">Test Full Role-Based Workflows</p>
              <p className="mt-0.5 text-xs text-[#A6B7D4]">
                Register a new Applicant or Employer account, or sign in with the seeded development
                accounts to create jobs, apply, and accept/reject candidates.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  openAuthModal('login', 'employer');
                  handleDemoFill('employer');
                }}
                className="min-h-[38px] rounded-lg border border-white/[0.15] bg-[#151D30] px-3.5 py-1.5 text-xs font-medium text-white hover:border-[#60A5FA] whitespace-nowrap cursor-pointer"
              >
                Employer Demo Login
              </button>
              <button
                type="button"
                onClick={() => {
                  openAuthModal('login', 'applicant');
                  handleDemoFill('applicant');
                }}
                className="min-h-[38px] rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#3B82F6] whitespace-nowrap cursor-pointer"
              >
                Applicant Demo Login
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: PUBLIC JOB BOARD */}
        {activeTab === 'jobs' && (
          <section className="mt-8">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-4 md:grid-cols-12">
              <div className="relative md:col-span-6">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                  aria-hidden="true"
                />
                <label htmlFor="jobflow-search" className="sr-only">
                  Search jobs
                </label>
                <input
                  id="jobflow-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, company, skills, or location..."
                  className="min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] pl-10 pr-3.5 text-sm text-white placeholder:text-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label htmlFor="jobflow-work-type" className="sr-only">
                  Work type filter
                </label>
                <select
                  id="jobflow-work-type"
                  value={workTypeFilter}
                  onChange={(e) => setWorkTypeFilter(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="">All Work Modes</option>
                  <option value="Remote">Remote</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="On-site">On-site</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label htmlFor="jobflow-employment-type" className="sr-only">
                  Employment type filter
                </label>
                <select
                  id="jobflow-employment-type"
                  value={employmentFilter}
                  onChange={(e) => setEmploymentFilter(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="">All Employment Types</option>
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Contract">Contract</option>
                  <option value="Internship">Internship</option>
                </select>
              </div>
            </div>

            {jobsLoading ? (
              <div className="mt-6 space-y-4">
                {[0, 1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-36 rounded-xl border border-white/[0.07] bg-[#0D0F16] p-6 animate-pulse"
                  />
                ))}
              </div>
            ) : jobsError ? (
              <div role="alert" className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-200">
                {jobsError}
              </div>
            ) : jobs.length === 0 ? (
              <div className="mt-6 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-10 text-center">
                <Briefcase className="mx-auto h-8 w-8 text-[#6B7280]" aria-hidden="true" />
                <p className="mt-3 font-display text-base font-semibold text-white">
                  No matching job postings found
                </p>
                <p className="mt-1 text-sm text-[#9BA1AE]">
                  Try clearing your filters or sign in as an employer to publish a new role.
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {jobs.map((job) => {
                  const alreadyApplied = user?.role === 'applicant' && appliedJobIds.has(job.id);
                  return (
                    <article
                      key={job.id}
                      className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6 transition-colors hover:border-white/[0.15]"
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#9BA1AE]">
                            <span className="font-medium text-[#93C5FD]">{job.company_name}</span>
                            <span aria-hidden="true">·</span>
                            <span>{job.department}</span>
                            <span aria-hidden="true">·</span>
                            <span>{job.work_type}</span>
                            <span aria-hidden="true">·</span>
                            <span>{job.employment_type}</span>
                          </div>
                          <h2 className="mt-2 font-display text-xl font-bold text-white">
                            {job.title}
                          </h2>
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8E95A4]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              {job.location}
                            </span>
                            {job.salary_range && (
                              <span className="font-mono text-[#C8CDD8] tabular-nums">
                                {job.salary_range}
                              </span>
                            )}
                            <span className="font-mono tabular-nums">
                              {job.applicant_count} applicant{job.applicant_count === 1 ? '' : 's'}
                            </span>
                          </div>
                          <p className="mt-3 text-sm leading-relaxed text-[#B2B8C5]">
                            {job.description}
                          </p>
                          {job.requirements && (
                            <p className="mt-2 text-xs leading-relaxed text-[#8E95A4]">
                              <span className="font-medium text-[#C8CDD8]">Requirements: </span>
                              {job.requirements}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {user?.role === 'applicant' ? (
                            alreadyApplied ? (
                              <span className="inline-flex min-h-[40px] items-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-medium text-emerald-300">
                                Applied
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setApplyingJob(job)}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] whitespace-nowrap cursor-pointer"
                              >
                                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Apply Now</span>
                              </button>
                            )
                          ) : user?.role === 'employer' ? (
                            job.employer_id === user.id ? (
                              <button
                                type="button"
                                onClick={() => openJobEditor(job)}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-medium text-white hover:border-white/25 whitespace-nowrap cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Edit Listing</span>
                              </button>
                            ) : (
                              <span className="text-xs text-[#6B7280]">Employer view</span>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() => openAuthModal('login', 'applicant')}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] whitespace-nowrap cursor-pointer"
                            >
                              <span>Sign in to Apply</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: ROLE DASHBOARD */}
        {activeTab === 'dashboard' && user && (
          <section className="mt-8">
            {workspaceLoading ? (
              <div className="h-44 rounded-xl border border-white/[0.08] bg-[#0D0F16] animate-pulse" />
            ) : user.role === 'employer' ? (
              <div>
                {/* Employer KPI Strip */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                    <p className="text-xs text-[#8E95A4]">Published Jobs</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                      {myJobs.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                    <p className="text-xs text-[#8E95A4]">Open Roles</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-[#60A5FA] tabular-nums">
                      {myJobs.filter((j) => j.status === 'open').length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                    <p className="text-xs text-[#8E95A4]">Pending Review</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">
                      {applications.filter((a) => a.status === 'pending').length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                    <p className="text-xs text-[#8E95A4]">Accepted Candidates</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                      {applications.filter((a) => a.status === 'accepted').length}
                    </p>
                  </div>
                </div>

                {/* Employer Listings Table */}
                <div className="mt-8 flex items-center justify-between gap-4">
                  <h2 className="font-display text-xl font-bold text-white">
                    Your Job Postings ({user.companyName || user.fullName})
                  </h2>
                  <button
                    type="button"
                    onClick={() => openJobEditor(null)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Publish New Job</span>
                  </button>
                </div>

                {myJobs.length === 0 ? (
                  <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-10 text-center">
                    <p className="text-sm text-[#9BA1AE]">
                      You have not published any job postings yet.
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 space-y-3">
                    {myJobs.map((job) => (
                      <div
                        key={job.id}
                        className="flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#8E95A4]">
                            <span
                              className={
                                job.status === 'open' ? 'text-emerald-400' : 'text-[#7D8596]'
                              }
                            >
                              {job.status === 'open' ? 'Open' : 'Closed'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{job.location}</span>
                            <span aria-hidden="true">·</span>
                            <span>{job.work_type}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {job.applicant_count} applicant{job.applicant_count === 1 ? '' : 's'}
                            </span>
                          </div>
                          <h3 className="mt-1 font-display text-lg font-semibold text-white">
                            {job.title}
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openJobEditor(job)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-[#EDEDEF] hover:border-white/25 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteJob(job.id)}
                            aria-label={`Delete ${job.title}`}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Applicant Dashboard Summary */
              <div>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                    <p className="text-xs text-[#8E95A4]">Total Submitted</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                      {applications.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                    <p className="text-xs text-[#8E95A4]">Pending Review</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">
                      {applications.filter((a) => a.status === 'pending').length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                    <p className="text-xs text-[#8E95A4]">Accepted</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                      {applications.filter((a) => a.status === 'accepted').length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5">
                    <p className="text-xs text-[#8E95A4]">Rejected</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-red-400 tabular-nums">
                      {applications.filter((a) => a.status === 'rejected').length}
                    </p>
                  </div>
                </div>

                <div className="mt-8 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6">
                  <h2 className="font-display text-lg font-bold text-white">
                    Welcome back, {user.fullName}
                  </h2>
                  <p className="mt-2 text-sm text-[#9BA1AE]">
                    {user.headline || 'Complete your applicant profile so hiring managers see your skills and background.'}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('jobs')}
                      className="min-h-[40px] rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] cursor-pointer"
                    >
                      Browse Open Jobs
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('applications')}
                      className="min-h-[40px] rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-medium text-white hover:border-white/25 cursor-pointer"
                    >
                      Track Applications
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: APPLICATIONS / CANDIDATE REVIEW */}
        {activeTab === 'applications' && user && (
          <section className="mt-8">
            <h2 className="font-display text-xl font-bold text-white">
              {user.role === 'employer' ? 'Incoming Candidate Applications' : 'Application Tracker'}
            </h2>

            {applications.length === 0 ? (
              <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-10 text-center">
                <Users className="mx-auto h-8 w-8 text-[#6B7280]" aria-hidden="true" />
                <p className="mt-3 text-sm text-[#9BA1AE]">
                  {user.role === 'employer'
                    ? 'No candidates have applied to your job postings yet.'
                    : 'You have not submitted any job applications yet.'}
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {applications.map((app) => (
                  <article
                    key={app.id}
                    className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#9BA1AE]">
                          <span className={`font-semibold uppercase ${STATUS_STYLE[app.status]}`}>
                            {app.status}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-white">{app.job_title}</span>
                          <span aria-hidden="true">·</span>
                          <span>{app.company_name}</span>
                        </div>

                        {user.role === 'employer' && (
                          <p className="mt-2 text-sm font-medium text-[#E2E6EE]">
                            Candidate: {app.applicant_name}{' '}
                            <span className="font-mono text-xs text-[#8E95A4]">
                              ({app.applicant_email})
                            </span>
                          </p>
                        )}

                        {user.role === 'employer' && app.applicant_skills && (
                          <p className="mt-1 font-mono text-xs text-[#93C5FD]">
                            Skills: {app.applicant_skills}
                          </p>
                        )}

                        <p className="mt-3 text-sm leading-relaxed text-[#B2B8C5]">
                          {app.cover_note}
                        </p>

                        {app.reviewer_note && (
                          <p className="mt-2.5 text-xs text-[#93C5FD]">
                            Reviewer note: {app.reviewer_note}
                          </p>
                        )}
                      </div>

                      {user.role === 'employer' && (
                        <div className="flex w-full flex-col gap-2.5 lg:w-72 shrink-0">
                          <label htmlFor={`review-note-${app.id}`} className="sr-only">
                            Reviewer feedback note for {app.applicant_name}
                          </label>
                          <input
                            id={`review-note-${app.id}`}
                            type="text"
                            value={reviewNotes[app.id] ?? app.reviewer_note}
                            onChange={(e) =>
                              setReviewNotes((prev) => ({ ...prev, [app.id]: e.target.value }))
                            }
                            placeholder="Optional decision note..."
                            className="min-h-[38px] rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-xs text-white placeholder:text-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleApplicationDecision(app.id, 'accepted')}
                              className="flex-1 min-h-[38px] rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApplicationDecision(app.id, 'rejected')}
                              className="flex-1 min-h-[38px] rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/20 cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: PROFILE MANAGEMENT */}
        {activeTab === 'profile' && user && (
          <section className="mt-8 max-w-2xl">
            <h2 className="font-display text-xl font-bold text-white">Profile Management</h2>
            <p className="mt-1 text-sm text-[#9BA1AE]">
              Update your {user.role} profile stored in the JobFlow relational database.
            </p>

            <form
              onSubmit={handleSaveProfile}
              className="mt-6 space-y-4 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="jf-prof-name" className="block text-xs font-medium text-[#C8CDD8]">
                    Full Name
                  </label>
                  <input
                    id="jf-prof-name"
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="jf-prof-loc" className="block text-xs font-medium text-[#C8CDD8]">
                    Location
                  </label>
                  <input
                    id="jf-prof-loc"
                    type="text"
                    value={profileLocation}
                    onChange={(e) => setProfileLocation(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              {user.role === 'employer' && (
                <div>
                  <label htmlFor="jf-prof-company" className="block text-xs font-medium text-[#C8CDD8]">
                    Company Name
                  </label>
                  <input
                    id="jf-prof-company"
                    type="text"
                    value={profileCompany}
                    onChange={(e) => setProfileCompany(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="jf-prof-headline" className="block text-xs font-medium text-[#C8CDD8]">
                  Headline
                </label>
                <input
                  id="jf-prof-headline"
                  type="text"
                  value={profileHeadline}
                  onChange={(e) => setProfileHeadline(e.target.value)}
                  placeholder="e.g. Full-Stack Python & React Engineer"
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="jf-prof-skills" className="block text-xs font-medium text-[#C8CDD8]">
                  Skills (comma-separated)
                </label>
                <input
                  id="jf-prof-skills"
                  type="text"
                  value={profileSkills}
                  onChange={(e) => setProfileSkills(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="jf-prof-bio" className="block text-xs font-medium text-[#C8CDD8]">
                  Bio
                </label>
                <textarea
                  id="jf-prof-bio"
                  rows={4}
                  value={profileBio}
                  onChange={(e) => setProfileBio(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] p-3.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={profileSaving}
                className="min-h-[42px] rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
              >
                {profileSaving ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
          </section>
        )}
      </div>

      {/* AUTH MODAL */}
      {authModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="JobFlow authentication"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-white/[0.12] bg-[#0D0F16] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-bold text-white">
                {authMode === 'login' ? 'Sign In to JobFlow' : 'Create JobFlow Account'}
              </h2>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Close authentication modal"
                className="text-[#9BA1AE] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex gap-1 rounded-lg bg-[#090A0F] p-1 border border-white/[0.07]">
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
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => handleDemoFill('employer')}
                  className="flex-1 rounded-lg border border-white/[0.1] bg-[#121622] px-2.5 py-2 text-[11px] text-[#C8CDD8] hover:border-[#60A5FA] cursor-pointer"
                >
                  Fill Employer Demo
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoFill('applicant')}
                  className="flex-1 rounded-lg border border-white/[0.1] bg-[#121622] px-2.5 py-2 text-[11px] text-[#C8CDD8] hover:border-[#60A5FA] cursor-pointer"
                >
                  Fill Applicant Demo
                </button>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3.5">
              {authMode === 'register' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAuthRole('applicant')}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border py-2.5 text-xs font-medium cursor-pointer ${
                        authRole === 'applicant'
                          ? 'border-[#3B82F6] bg-[#141C30] text-white'
                          : 'border-white/[0.08] bg-[#090A0F] text-[#9BA1AE]'
                      }`}
                    >
                      <User className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Applicant</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthRole('employer')}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border py-2.5 text-xs font-medium cursor-pointer ${
                        authRole === 'employer'
                          ? 'border-[#3B82F6] bg-[#141C30] text-white'
                          : 'border-white/[0.08] bg-[#090A0F] text-[#9BA1AE]'
                      }`}
                    >
                      <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Employer</span>
                    </button>
                  </div>

                  <div>
                    <label htmlFor="jf-auth-name" className="block text-xs text-[#C8CDD8]">
                      Full Name
                    </label>
                    <input
                      id="jf-auth-name"
                      type="text"
                      required
                      value={authFullName}
                      onChange={(e) => setAuthFullName(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                    />
                  </div>

                  {authRole === 'employer' && (
                    <div>
                      <label htmlFor="jf-auth-company" className="block text-xs text-[#C8CDD8]">
                        Company Name
                      </label>
                      <input
                        id="jf-auth-company"
                        type="text"
                        required
                        value={authCompany}
                        onChange={(e) => setAuthCompany(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="jf-auth-loc" className="block text-xs text-[#C8CDD8]">
                      Location
                    </label>
                    <input
                      id="jf-auth-loc"
                      type="text"
                      value={authLocation}
                      onChange={(e) => setAuthLocation(e.target.value)}
                      placeholder="Lagos, Nigeria"
                      className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="jf-auth-email" className="block text-xs text-[#C8CDD8]">
                  Email Address
                </label>
                <input
                  id="jf-auth-email"
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="jf-auth-password" className="block text-xs text-[#C8CDD8]">
                  Password
                </label>
                <input
                  id="jf-auth-password"
                  type="password"
                  required
                  minLength={8}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              {authError && (
                <p role="alert" className="text-xs text-red-400">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[42px] rounded-lg bg-[#2563EB] py-2 text-sm font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
              >
                {authSubmitting
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* APPLY MODAL */}
      {applyingJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Apply to ${applyingJob.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-white/[0.12] bg-[#0D0F16] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Apply for {applyingJob.title}
                </h2>
                <p className="text-xs text-[#9BA1AE]">
                  {applyingJob.company_name} · {applyingJob.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApplyingJob(null)}
                aria-label="Close application modal"
                className="text-[#9BA1AE] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitApplication} className="mt-4 space-y-4">
              <div>
                <label htmlFor="jf-cover-note" className="block text-xs font-medium text-[#C8CDD8]">
                  Cover Note
                </label>
                <textarea
                  id="jf-cover-note"
                  rows={4}
                  required
                  minLength={15}
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  placeholder="Share relevant backend/frontend projects and why you fit this role..."
                  className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] p-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="jf-portfolio-url" className="block text-xs font-medium text-[#C8CDD8]">
                  Portfolio or GitHub URL (optional)
                </label>
                <input
                  id="jf-portfolio-url"
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://github.com/username"
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApplyingJob(null)}
                  className="min-h-[40px] rounded-lg border border-white/[0.12] px-4 py-2 text-xs text-[#9BA1AE] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={applySubmitting}
                  className="min-h-[40px] rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
                >
                  {applySubmitting ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT JOB MODAL */}
      {jobModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingJob ? 'Edit job posting' : 'Publish new job posting'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
        >
          <div className="my-8 w-full max-w-xl rounded-xl border border-white/[0.12] bg-[#0D0F16] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-bold text-white">
                {editingJob ? 'Edit Job Posting' : 'Publish New Job'}
              </h2>
              <button
                type="button"
                onClick={() => setJobModalOpen(false)}
                aria-label="Close job editor"
                className="text-[#9BA1AE] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveJob} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="jf-job-title" className="block text-xs text-[#C8CDD8]">
                  Job Title
                </label>
                <input
                  id="jf-job-title"
                  type="text"
                  required
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Senior FastAPI Engineer"
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="jf-job-dept" className="block text-xs text-[#C8CDD8]">
                    Department
                  </label>
                  <input
                    id="jf-job-dept"
                    type="text"
                    value={jobDepartment}
                    onChange={(e) => setJobDepartment(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="jf-job-loc" className="block text-xs text-[#C8CDD8]">
                    Location
                  </label>
                  <input
                    id="jf-job-loc"
                    type="text"
                    required
                    value={jobLocation}
                    onChange={(e) => setJobLocation(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="jf-job-work" className="block text-xs text-[#C8CDD8]">
                    Work Mode
                  </label>
                  <select
                    id="jf-job-work"
                    value={jobWorkType}
                    onChange={(e) => setJobWorkType(e.target.value as 'Remote' | 'Hybrid' | 'On-site')}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="On-site">On-site</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="jf-job-emp" className="block text-xs text-[#C8CDD8]">
                    Employment Type
                  </label>
                  <select
                    id="jf-job-emp"
                    value={jobEmploymentType}
                    onChange={(e) =>
                      setJobEmploymentType(
                        e.target.value as 'Full-time' | 'Part-time' | 'Contract' | 'Internship',
                      )
                    }
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Contract">Contract</option>
                    <option value="Internship">Internship</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="jf-job-salary" className="block text-xs text-[#C8CDD8]">
                    Salary Range
                  </label>
                  <input
                    id="jf-job-salary"
                    type="text"
                    value={jobSalary}
                    onChange={(e) => setJobSalary(e.target.value)}
                    placeholder="$3,000 / mo"
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              {editingJob && (
                <div>
                  <label htmlFor="jf-job-status" className="block text-xs text-[#C8CDD8]">
                    Listing Status
                  </label>
                  <select
                    id="jf-job-status"
                    value={jobStatus}
                    onChange={(e) => setJobStatus(e.target.value as 'open' | 'closed')}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="jf-job-desc" className="block text-xs text-[#C8CDD8]">
                  Role Description
                </label>
                <textarea
                  id="jf-job-desc"
                  rows={3}
                  required
                  minLength={20}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] p-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="jf-job-req" className="block text-xs text-[#C8CDD8]">
                  Requirements
                </label>
                <textarea
                  id="jf-job-req"
                  rows={2}
                  value={jobRequirements}
                  onChange={(e) => setJobRequirements(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] p-3 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setJobModalOpen(false)}
                  className="min-h-[40px] rounded-lg border border-white/[0.12] px-4 py-2 text-xs text-[#9BA1AE] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={jobSaving}
                  className="min-h-[40px] rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
                >
                  {jobSaving ? 'Saving...' : editingJob ? 'Save Changes' : 'Publish Job'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
