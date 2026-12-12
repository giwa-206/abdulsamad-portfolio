import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  GraduationCap,
  ImagePlus,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';

interface CampusUser {
  id: number;
  fullName: string;
  email: string;
  department: string;
  level: string;
  bio: string;
  whatsappHandle: string;
}

interface ListingItem {
  id: number;
  seller_id: number;
  seller_name: string;
  seller_department: string;
  seller_level: string;
  title: string;
  description: string;
  category: string;
  price_ngn: number;
  condition: 'new' | 'like_new' | 'used';
  campus_location: string;
  image_url: string;
  status: 'available' | 'sold';
  inquiry_count: number;
  created_at: string;
}

interface InquiryItem {
  id: number;
  listing_id: number;
  sender_id: number;
  sender_name: string;
  sender_department: string;
  message: string;
  created_at: string;
}

interface EventItem {
  id: number;
  organizer_id: number;
  organizer_name: string;
  organizer_department: string;
  title: string;
  description: string;
  category: string;
  venue: string;
  starts_at: string;
  capacity: number;
  registered_count: number;
  is_registered: boolean;
}

interface AnnouncementItem {
  id: number;
  author_id: number;
  author_name: string;
  author_department: string;
  title: string;
  category: string;
  body: string;
  pinned: boolean;
  published_at: string;
}

interface DashboardStats {
  myListingsCount: number;
  myRegisteredEventsCount: number;
  myAnnouncementsCount: number;
  inquiriesReceivedCount: number;
}

interface CampusConnectAppProps {
  onBackToPortfolio: () => void;
  onViewCaseStudy: () => void;
}

const MARKETPLACE_CATEGORIES = ['All', 'Textbooks', 'Electronics', 'Hostel Gear', 'Study Tools', 'Other'] as const;
const EVENT_CATEGORIES = ['All', 'Workshop', 'Tech & Career', 'Academic', 'Social', 'Sports'] as const;
const ANNOUNCEMENT_CATEGORIES = ['All', 'Academic', 'Campus Life', 'Clubs & Societies', 'Opportunities'] as const;

const CONDITION_LABEL: Record<ListingItem['condition'], string> = {
  new: 'Brand New',
  like_new: 'Like New',
  used: 'Gently Used',
};

function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

export function CampusConnectApp({ onBackToPortfolio, onViewCaseStudy }: CampusConnectAppProps) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<CampusUser | null>(null);
  const [activeTab, setActiveTab] = useState<'marketplace' | 'events' | 'announcements' | 'dashboard' | 'profile'>('marketplace');

  // Data state
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Filters
  const [marketQuery, setMarketQuery] = useState('');
  const [marketCategory, setMarketCategory] = useState('All');
  const [marketCondition, setMarketCondition] = useState('');
  const [eventCategory, setEventCategory] = useState('All');
  const [announcementCategory, setAnnouncementCategory] = useState('All');

  // Dashboard state
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [myListings, setMyListings] = useState<ListingItem[]>([]);
  const [myRegisteredEvents, setMyRegisteredEvents] = useState<EventItem[]>([]);

  // Auth modal
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authFullName, setAuthFullName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authDept, setAuthDept] = useState('Computer Science');
  const [authLevel, setAuthLevel] = useState('300 Level');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Create Listing Modal
  const [listingModalOpen, setListingModalOpen] = useState(false);
  const [lTitle, setLTitle] = useState('');
  const [lDescription, setLDescription] = useState('');
  const [lCategory, setLCategory] = useState('Textbooks');
  const [lPrice, setLPrice] = useState('');
  const [lCondition, setLCondition] = useState<'new' | 'like_new' | 'used'>('like_new');
  const [lLocation, setLLocation] = useState('Main Campus');
  const [lImageUrl, setLImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingListing, setSavingListing] = useState(false);

  // Inquiries Drawer / Modal
  const [inquiryListing, setInquiryListing] = useState<ListingItem | null>(null);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inquiryText, setInquiryText] = useState('');
  const [sendingInquiry, setSendingInquiry] = useState(false);

  // Create Event Modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eTitle, setETitle] = useState('');
  const [eDescription, setEDescription] = useState('');
  const [eCategory, setECategory] = useState('Workshop');
  const [eVenue, setEVenue] = useState('');
  const [eStartsAt, setEStartsAt] = useState('2026-06-15T11:00');
  const [eCapacity, setECapacity] = useState('80');
  const [savingEvent, setSavingEvent] = useState(false);

  // Create Announcement Modal
  const [announcementModalOpen, setAnnouncementModalOpen] = useState(false);
  const [aTitle, setATitle] = useState('');
  const [aCategory, setACategory] = useState('Academic');
  const [aBody, setABody] = useState('');
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);

  // Profile form state
  const [pFullName, setPFullName] = useState('');
  const [pDept, setPDept] = useState('');
  const [pLevel, setPLevel] = useState('');
  const [pBio, setPBio] = useState('');
  const [pHandle, setPHandle] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  const loadListings = useCallback(async () => {
    const params = new URLSearchParams();
    if (marketQuery.trim()) params.set('q', marketQuery.trim());
    if (marketCategory !== 'All') params.set('category', marketCategory);
    if (marketCondition) params.set('condition', marketCondition);
    const res = await fetch(`/api/campusconnect/listings?${params.toString()}`);
    if (!res.ok) throw new Error('Unable to load marketplace listings.');
    const data = (await res.json()) as { items: ListingItem[] };
    setListings(data.items);
  }, [marketQuery, marketCategory, marketCondition]);

  const loadEvents = useCallback(async () => {
    const params = new URLSearchParams();
    if (eventCategory !== 'All') params.set('category', eventCategory);
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`/api/campusconnect/events?${params.toString()}`, { headers });
    if (!res.ok) throw new Error('Unable to load campus events.');
    const data = (await res.json()) as { items: EventItem[] };
    setEvents(data.items);
  }, [eventCategory, token]);

  const loadAnnouncements = useCallback(async () => {
    const params = new URLSearchParams();
    if (announcementCategory !== 'All') params.set('category', announcementCategory);
    const res = await fetch(`/api/campusconnect/announcements?${params.toString()}`);
    if (!res.ok) throw new Error('Unable to load campus announcements.');
    const data = (await res.json()) as { items: AnnouncementItem[] };
    setAnnouncements(data.items);
  }, [announcementCategory]);

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    const res = await fetch('/api/campusconnect/dashboard', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      stats: DashboardStats;
      myListings: ListingItem[];
      myRegisteredEvents: EventItem[];
    };
    setDashboardStats(data.stats);
    setMyListings(data.myListings);
    setMyRegisteredEvents(data.myRegisteredEvents);
  }, [token]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await Promise.all([loadListings(), loadEvents(), loadAnnouncements(), loadDashboard()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load CampusConnect data.');
    } finally {
      setLoading(false);
    }
  }, [loadListings, loadEvents, loadAnnouncements, loadDashboard]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (user) {
      setPFullName(user.fullName);
      setPDept(user.department);
      setPLevel(user.level);
      setPBio(user.bio);
      setPHandle(user.whatsappHandle);
    }
  }, [user]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const endpoint =
        authMode === 'login' ? '/api/campusconnect/auth/login' : '/api/campusconnect/auth/register';
      const payload =
        authMode === 'login'
          ? { email: authEmail, password: authPassword }
          : {
              fullName: authFullName,
              email: authEmail,
              password: authPassword,
              department: authDept,
              level: authLevel,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { token?: string; user?: CampusUser; detail?: string };
      if (!res.ok || !data.token || !data.user) {
        setAuthError(data.detail || 'Authentication failed.');
        return;
      }

      setToken(data.token);
      setUser(data.user);
      setAuthOpen(false);
      setAuthPassword('');
      setBanner({
        kind: 'success',
        text: `Signed in as ${data.user.fullName} (${data.user.department}).`,
      });
    } catch {
      setAuthError('Network error while contacting CampusConnect API.');
    } finally {
      setAuthBusy(false);
    }
  };

  const fillDemoStudent = () => {
    setAuthMode('login');
    setAuthEmail('student@campusconnect.edu');
    setAuthPassword('CampusDemo!2026');
    setAuthError(null);
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadingImg(true);
    setBanner(null);
    try {
      const res = await fetch('/api/campusconnect/uploads', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': file.type || 'application/octet-stream',
        },
        body: file,
      });
      const data = (await res.json()) as { imageUrl?: string; detail?: string };
      if (!res.ok || !data.imageUrl) {
        setBanner({ kind: 'error', text: data.detail || 'Image upload failed.' });
        return;
      }
      setLImageUrl(data.imageUrl);
      setBanner({ kind: 'success', text: 'Listing photo uploaded and verified.' });
    } catch {
      setBanner({ kind: 'error', text: 'Failed to upload image.' });
    } finally {
      setUploadingImg(false);
    }
  };

  const handleCreateListing = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) {
      setAuthOpen(true);
      return;
    }
    setSavingListing(true);
    setBanner(null);
    try {
      const res = await fetch('/api/campusconnect/listings', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: lTitle,
          description: lDescription,
          category: lCategory,
          priceNgn: Number(lPrice),
          condition: lCondition,
          campusLocation: lLocation,
          imageUrl: lImageUrl,
        }),
      });
      const data = (await res.json()) as { item?: ListingItem; detail?: string };
      if (!res.ok) {
        setBanner({ kind: 'error', text: data.detail || 'Could not publish listing.' });
        return;
      }
      setListingModalOpen(false);
      setLTitle('');
      setLDescription('');
      setLPrice('');
      setLImageUrl('');
      setBanner({ kind: 'success', text: 'Marketplace listing published.' });
      await Promise.all([loadListings(), loadDashboard()]);
    } finally {
      setSavingListing(false);
    }
  };

  const handleToggleListingStatus = async (item: ListingItem) => {
    if (!token) return;
    const nextStatus = item.status === 'available' ? 'sold' : 'available';
    const res = await fetch(`/api/campusconnect/listings/${item.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setBanner({
        kind: 'success',
        text: `Marked "${item.title}" as ${nextStatus === 'sold' ? 'Sold' : 'Available'}.`,
      });
      await Promise.all([loadListings(), loadDashboard()]);
    }
  };

  const handleDeleteListing = async (item: ListingItem) => {
    if (!token) return;
    const res = await fetch(`/api/campusconnect/listings/${item.id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      setBanner({ kind: 'success', text: `Deleted listing "${item.title}".` });
      await Promise.all([loadListings(), loadDashboard()]);
    }
  };

  const openInquiries = async (item: ListingItem) => {
    setInquiryListing(item);
    setInquiryText('');
    setInquiriesLoading(true);
    try {
      const res = await fetch(`/api/campusconnect/listings/${item.id}/inquiries`);
      if (res.ok) {
        const data = (await res.json()) as { items: InquiryItem[] };
        setInquiries(data.items);
      }
    } finally {
      setInquiriesLoading(false);
    }
  };

  const handleSendInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!inquiryListing) return;
    if (!token) {
      setAuthOpen(true);
      return;
    }
    setSendingInquiry(true);
    try {
      const res = await fetch(`/api/campusconnect/listings/${inquiryListing.id}/inquiries`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ message: inquiryText }),
      });
      const data = (await res.json()) as { item?: InquiryItem; detail?: string };
      if (!res.ok || !data.item) {
        setBanner({ kind: 'error', text: data.detail || 'Could not send message.' });
        return;
      }
      setInquiries((prev) => [...prev, data.item!]);
      setInquiryText('');
      await Promise.all([loadListings(), loadDashboard()]);
    } finally {
      setSendingInquiry(false);
    }
  };

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) {
      setAuthOpen(true);
      return;
    }
    setSavingEvent(true);
    setBanner(null);
    try {
      const res = await fetch('/api/campusconnect/events', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: eTitle,
          description: eDescription,
          category: eCategory,
          venue: eVenue,
          startsAt: eStartsAt,
          capacity: Number(eCapacity),
        }),
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        setBanner({ kind: 'error', text: data.detail || 'Could not create campus event.' });
        return;
      }
      setEventModalOpen(false);
      setETitle('');
      setEDescription('');
      setEVenue('');
      setBanner({ kind: 'success', text: 'Campus event created and published.' });
      await loadEvents();
    } finally {
      setSavingEvent(false);
    }
  };

  const handleToggleEventRegistration = async (ev: EventItem) => {
    if (!token) {
      setAuthOpen(true);
      return;
    }
    const method = ev.is_registered ? 'DELETE' : 'POST';
    const res = await fetch(`/api/campusconnect/events/${ev.id}/register`, {
      method,
      headers: authHeaders(),
    });
    const data = (await res.json()) as { detail?: string };
    if (!res.ok) {
      setBanner({ kind: 'error', text: data.detail || 'Registration update failed.' });
      return;
    }
    setBanner({
      kind: 'success',
      text: ev.is_registered
        ? `Canceled RSVP for "${ev.title}".`
        : `Registered for "${ev.title}".`,
    });
    await Promise.all([loadEvents(), loadDashboard()]);
  };

  const handleDeleteEvent = async (ev: EventItem) => {
    if (!token) return;
    const res = await fetch(`/api/campusconnect/events/${ev.id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      setBanner({ kind: 'success', text: `Deleted event "${ev.title}".` });
      await Promise.all([loadEvents(), loadDashboard()]);
    }
  };

  const handleCreateAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) {
      setAuthOpen(true);
      return;
    }
    setSavingAnnouncement(true);
    setBanner(null);
    try {
      const res = await fetch('/api/campusconnect/announcements', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ title: aTitle, category: aCategory, body: aBody }),
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        setBanner({ kind: 'error', text: data.detail || 'Could not publish announcement.' });
        return;
      }
      setAnnouncementModalOpen(false);
      setATitle('');
      setABody('');
      setBanner({ kind: 'success', text: 'Announcement posted to campus feed.' });
      await Promise.all([loadAnnouncements(), loadDashboard()]);
    } finally {
      setSavingAnnouncement(false);
    }
  };

  const handleDeleteAnnouncement = async (item: AnnouncementItem) => {
    if (!token) return;
    const res = await fetch(`/api/campusconnect/announcements/${item.id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      setBanner({ kind: 'success', text: `Removed announcement "${item.title}".` });
      await Promise.all([loadAnnouncements(), loadDashboard()]);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    setBanner(null);
    try {
      const res = await fetch('/api/campusconnect/profile', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          fullName: pFullName,
          department: pDept,
          level: pLevel,
          bio: pBio,
          whatsappHandle: pHandle,
        }),
      });
      const data = (await res.json()) as { user?: CampusUser; detail?: string };
      if (!res.ok || !data.user) {
        setBanner({ kind: 'error', text: data.detail || 'Profile update failed.' });
        return;
      }
      setUser(data.user);
      setBanner({ kind: 'success', text: 'Student profile updated.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
    setDashboardStats(null);
    setMyListings([]);
    setMyRegisteredEvents([]);
    if (activeTab === 'dashboard' || activeTab === 'profile') {
      setActiveTab('marketplace');
    }
    setBanner({ kind: 'success', text: 'Signed out of CampusConnect.' });
  };

  return (
    <div className="min-h-screen bg-[#090A0F] text-[#EDEDEF]">
      {/* Top Application Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D14]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToPortfolio}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-[#B8BFCC] hover:border-white/25 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Portfolio</span>
            </button>

            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB]/20 border border-[#3B82F6]/30 text-[#60A5FA]">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-sm font-bold text-white leading-none">
                  CampusConnect
                </p>
                <p className="mt-0.5 text-[11px] text-[#8E95A4]">University Community Hub</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onViewCaseStudy}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs font-medium text-[#9BA1AE] hover:border-white/20 hover:text-white transition-colors cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Architecture</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-block text-xs text-[#C6CCD8]">
                  {user.fullName}{' '}
                  <span className="text-[#7E8697]">· {user.department}</span>
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-[#D1D6E0] hover:border-white/25 hover:text-white cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#3B82F6] transition-colors cursor-pointer"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Student Sign In</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          aria-label="CampusConnect sections"
          className="mx-auto flex max-w-[1240px] items-center gap-1 overflow-x-auto border-t border-white/[0.05] px-4 sm:px-6"
        >
          {(
            [
              { id: 'marketplace', label: 'Marketplace', icon: ShoppingBag },
              { id: 'events', label: 'Campus Events', icon: Calendar },
              { id: 'announcements', label: 'Announcements', icon: Megaphone },
              { id: 'dashboard', label: 'Student Dashboard', icon: Users },
              { id: 'profile', label: 'My Profile', icon: User },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if ((tab.id === 'dashboard' || tab.id === 'profile') && !user) {
                    setAuthOpen(true);
                    return;
                  }
                  setActiveTab(tab.id);
                }}
                className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-3 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'border-[#3B82F6] text-white'
                    : 'border-transparent text-[#8E95A4] hover:text-[#D5DAE5]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6">
        {/* Feedback Banner */}
        {banner && (
          <div
            role="status"
            className={`mb-6 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              banner.kind === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-red-500/30 bg-red-500/10 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {banner.kind === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss message"
              className="text-current/70 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* TAB 1: CAMPUS MARKETPLACE */}
        {activeTab === 'marketplace' && (
          <section aria-labelledby="cc-market-heading">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 id="cc-market-heading" className="font-display text-2xl font-bold text-white sm:text-3xl">
                  Campus Marketplace
                </h1>
                <p className="mt-1.5 text-sm text-[#9BA1AE]">
                  Buy and sell textbooks, calculators, electronics, and hostel essentials with verified classmates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setAuthOpen(true);
                    return;
                  }
                  setListingModalOpen(true);
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Post Listing</span>
              </button>
            </div>

            {/* Search & Filter Bar */}
            <div className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-4 sm:grid-cols-12">
              <div className="relative sm:col-span-6">
                <label htmlFor="cc-market-search" className="sr-only">
                  Search marketplace listings
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E8697]"
                  aria-hidden="true"
                />
                <input
                  id="cc-market-search"
                  type="text"
                  value={marketQuery}
                  onChange={(e) => setMarketQuery(e.target.value)}
                  placeholder="Search textbooks, calculators, hostel gear, or campus location..."
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090A0F] py-2.5 pl-9 pr-3 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="cc-market-cat" className="sr-only">
                  Filter by category
                </label>
                <select
                  id="cc-market-cat"
                  value={marketCategory}
                  onChange={(e) => setMarketCategory(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  {MARKETPLACE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'All' ? 'All Categories' : cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="cc-market-cond" className="sr-only">
                  Filter by condition
                </label>
                <select
                  id="cc-market-cond"
                  value={marketCondition}
                  onChange={(e) => setMarketCondition(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="">Any Condition</option>
                  <option value="new">Brand New</option>
                  <option value="like_new">Like New</option>
                  <option value="used">Gently Used</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-64 animate-pulse rounded-xl border border-white/[0.06] bg-[#0D0F16]"
                  />
                ))}
              </div>
            ) : listings.length === 0 ? (
              <div className="mt-8 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-10 text-center">
                <ShoppingBag className="mx-auto h-8 w-8 text-[#60A5FA]" aria-hidden="true" />
                <p className="mt-3 text-base font-semibold text-white">No marketplace items match</p>
                <p className="mt-1 text-sm text-[#8E95A4]">
                  Adjust your filters or post a new student listing.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {listings.map((item) => {
                  const isOwner = user?.id === item.seller_id;
                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D0F16] transition-colors hover:border-white/[0.16]"
                    >
                      <div>
                        {item.image_url ? (
                          <div className="aspect-[16/10] w-full overflow-hidden border-b border-white/[0.07] bg-[#090A0F]">
                            <img
                              src={item.image_url}
                              alt={item.title}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="flex h-32 items-center justify-between border-b border-white/[0.07] bg-gradient-to-br from-[#121624] to-[#0B0D14] px-5">
                            <div>
                              <p className="font-mono text-[11px] uppercase tracking-wider text-[#60A5FA]">
                                {item.category}
                              </p>
                              <p className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                                {formatNaira(item.price_ngn)}
                              </p>
                            </div>
                            <ShoppingBag className="h-8 w-8 text-white/15" aria-hidden="true" />
                          </div>
                        )}

                        <div className="p-5">
                          <div className="flex items-center justify-between gap-2 text-xs text-[#8E95A4]">
                            <span>{CONDITION_LABEL[item.condition]}</span>
                            <span
                              className={`font-mono font-medium ${
                                item.status === 'available' ? 'text-emerald-400' : 'text-amber-300'
                              }`}
                            >
                              {item.status === 'available' ? 'Available' : 'Sold'}
                            </span>
                          </div>

                          <h2 className="mt-2 font-display text-lg font-semibold text-white">
                            {item.title}
                          </h2>
                          {item.image_url && (
                            <p className="mt-1 font-display text-base font-bold text-[#60A5FA] tabular-nums">
                              {formatNaira(item.price_ngn)}
                            </p>
                          )}
                          <p className="mt-2 text-xs leading-relaxed text-[#A6ACBA]">
                            {item.description}
                          </p>

                          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8E95A4]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                              {item.campus_location}
                            </span>
                            <span>· {item.seller_name} ({item.seller_department})</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => openInquiries(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-[#DCE1EC] hover:border-white/25 hover:text-white cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                          <span>Inquiries ({item.inquiry_count})</span>
                        </button>

                        {isOwner && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleListingStatus(item)}
                              className="rounded-lg border border-white/[0.1] px-2.5 py-1.5 text-xs text-[#C6CCD8] hover:border-white/25 hover:text-white cursor-pointer"
                            >
                              {item.status === 'available' ? 'Mark Sold' : 'Relist'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteListing(item)}
                              aria-label={`Delete listing ${item.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: CAMPUS EVENTS */}
        {activeTab === 'events' && (
          <section aria-labelledby="cc-events-heading">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 id="cc-events-heading" className="font-display text-2xl font-bold text-white sm:text-3xl">
                  Campus Events
                </h1>
                <p className="mt-1.5 text-sm text-[#9BA1AE]">
                  Discover workshops, study sprints, and student society events—or host one for your faculty.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setAuthOpen(true);
                    return;
                  }
                  setEventModalOpen(true);
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Event</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {EVENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setEventCategory(cat)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    eventCategory === cat
                      ? 'border-[#3B82F6] bg-[#2563EB]/20 text-white'
                      : 'border-white/[0.08] bg-[#0D0F16] text-[#9BA1AE] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              {events.map((ev) => {
                const isOrganizer = user?.id === ev.organizer_id;
                const isFull = ev.registered_count >= ev.capacity && !ev.is_registered;
                return (
                  <article
                    key={ev.id}
                    className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-[#60A5FA]">{ev.category}</span>
                        <span className="font-mono text-[#9BA1AE] tabular-nums">
                          {ev.registered_count} / {ev.capacity} registered
                        </span>
                      </div>

                      <h2 className="mt-2 font-display text-xl font-semibold text-white">
                        {ev.title}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#A6ACBA]">{ev.description}</p>

                      <div className="mt-4 space-y-1.5 text-xs text-[#9BA1AE]">
                        <p className="flex items-center gap-2">
                          <Calendar className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                          <span>{ev.starts_at.replace('T', ' · ')}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                          <span>{ev.venue}</span>
                        </p>
                        <p className="text-[#7E8697]">
                          Hosted by {ev.organizer_name} ({ev.organizer_department})
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
                      <button
                        type="button"
                        disabled={isFull}
                        onClick={() => handleToggleEventRegistration(ev)}
                        className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                          ev.is_registered
                            ? 'border border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                            : 'bg-[#2563EB] text-white hover:bg-[#3B82F6]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {ev.is_registered ? 'Registered (Cancel)' : isFull ? 'Event Full' : 'Register Seat'}
                        </span>
                      </button>

                      {isOrganizer && (
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev)}
                          aria-label={`Delete event ${ev.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: CAMPUS ANNOUNCEMENTS */}
        {activeTab === 'announcements' && (
          <section aria-labelledby="cc-ann-heading">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 id="cc-ann-heading" className="font-display text-2xl font-bold text-white sm:text-3xl">
                  Campus Announcements
                </h1>
                <p className="mt-1.5 text-sm text-[#9BA1AE]">
                  Verified academic notices, student society updates, and campus life briefings.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setAuthOpen(true);
                    return;
                  }
                  setAnnouncementModalOpen(true);
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#3B82F6] transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Post Announcement</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {ANNOUNCEMENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAnnouncementCategory(cat)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    announcementCategory === cat
                      ? 'border-[#3B82F6] bg-[#2563EB]/20 text-white'
                      : 'border-white/[0.08] bg-[#0D0F16] text-[#9BA1AE] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="mt-6 space-y-4">
              {announcements.map((ann) => {
                const isAuthor = user?.id === ann.author_id;
                return (
                  <article
                    key={ann.id}
                    className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono text-[#60A5FA]">{ann.category}</span>
                          {ann.pinned && (
                            <span className="font-mono text-amber-300">· Pinned Notice</span>
                          )}
                          <span className="text-[#7E8697]">
                            · {ann.author_name} ({ann.author_department})
                          </span>
                        </div>
                        <h2 className="mt-2 font-display text-lg font-semibold text-white">
                          {ann.title}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-[#B2B8C5]">{ann.body}</p>
                      </div>

                      {isAuthor && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnouncement(ann)}
                          aria-label={`Delete announcement ${ann.title}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 4: STUDENT DASHBOARD */}
        {activeTab === 'dashboard' && user && (
          <section aria-labelledby="cc-dash-heading">
            <h1 id="cc-dash-heading" className="font-display text-2xl font-bold text-white sm:text-3xl">
              Student Dashboard
            </h1>
            <p className="mt-1.5 text-sm text-[#9BA1AE]">
              Manage your active marketplace items, buyer inquiries, and registered campus events.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                { label: 'My Listings', value: dashboardStats?.myListingsCount ?? 0 },
                { label: 'Buyer Inquiries', value: dashboardStats?.inquiriesReceivedCount ?? 0 },
                { label: 'Registered Events', value: dashboardStats?.myRegisteredEventsCount ?? 0 },
                { label: 'Announcements Posted', value: dashboardStats?.myAnnouncementsCount ?? 0 },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-5"
                >
                  <p className="text-xs text-[#8E95A4]">{kpi.label}</p>
                  <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-white">
                    My Marketplace Listings
                  </h2>
                  <button
                    type="button"
                    onClick={() => setListingModalOpen(true)}
                    className="text-xs font-medium text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    + New Listing
                  </button>
                </div>
                {myListings.length === 0 ? (
                  <p className="mt-4 text-sm text-[#8E95A4]">
                    You haven’t posted any items yet.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-white/[0.06]">
                    {myListings.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-white">{item.title}</p>
                          <p className="text-xs text-[#8E95A4]">
                            {formatNaira(item.price_ngn)} · {item.status} · {item.inquiry_count} inquiries
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleListingStatus(item)}
                          className="shrink-0 rounded-lg border border-white/[0.1] px-2.5 py-1 text-xs text-[#D5DAE5] hover:border-white/25 cursor-pointer"
                        >
                          {item.status === 'available' ? 'Mark Sold' : 'Relist'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6">
                <h2 className="font-display text-lg font-semibold text-white">
                  My Upcoming Event Registrations
                </h2>
                {myRegisteredEvents.length === 0 ? (
                  <p className="mt-4 text-sm text-[#8E95A4]">
                    You haven’t registered for any events yet. Browse the Campus Events tab to RSVP.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-white/[0.06]">
                    {myRegisteredEvents.map((ev) => (
                      <li key={ev.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-white">{ev.title}</p>
                          <p className="text-xs text-[#8E95A4]">
                            {ev.starts_at.replace('T', ' · ')} · {ev.venue}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleEventRegistration(ev)}
                          className="shrink-0 rounded-lg border border-white/[0.1] px-2.5 py-1 text-xs text-[#D5DAE5] hover:border-white/25 cursor-pointer"
                        >
                          Cancel RSVP
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: STUDENT PROFILE */}
        {activeTab === 'profile' && user && (
          <section aria-labelledby="cc-profile-heading" className="max-w-2xl">
            <h1 id="cc-profile-heading" className="font-display text-2xl font-bold text-white sm:text-3xl">
              Student Profile
            </h1>
            <p className="mt-1.5 text-sm text-[#9BA1AE]">
              Keep your department, academic level, and contact handle accurate for classmates.
            </p>

            <form
              onSubmit={handleSaveProfile}
              className="mt-6 space-y-4 rounded-xl border border-white/[0.08] bg-[#0D0F16] p-6"
            >
              <div>
                <label htmlFor="cc-prof-name" className="block text-xs font-medium text-[#C8CDD8]">
                  Full Name
                </label>
                <input
                  id="cc-prof-name"
                  type="text"
                  required
                  value={pFullName}
                  onChange={(e) => setPFullName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cc-prof-dept" className="block text-xs font-medium text-[#C8CDD8]">
                    Department
                  </label>
                  <input
                    id="cc-prof-dept"
                    type="text"
                    required
                    value={pDept}
                    onChange={(e) => setPDept(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cc-prof-level" className="block text-xs font-medium text-[#C8CDD8]">
                    Level
                  </label>
                  <select
                    id="cc-prof-level"
                    value={pLevel}
                    onChange={(e) => setPLevel(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    {['100 Level', '200 Level', '300 Level', '400 Level', '500 Level', 'Postgraduate'].map(
                      (lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="cc-prof-handle" className="block text-xs font-medium text-[#C8CDD8]">
                  Campus Handle / Contact Tag
                </label>
                <input
                  id="cc-prof-handle"
                  type="text"
                  value={pHandle}
                  onChange={(e) => setPHandle(e.target.value)}
                  placeholder="@username"
                  className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="cc-prof-bio" className="block text-xs font-medium text-[#C8CDD8]">
                  Short Bio
                </label>
                <textarea
                  id="cc-prof-bio"
                  rows={3}
                  value={pBio}
                  onChange={(e) => setPBio(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3.5 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </form>
          </section>
        )}
      </main>

      {/* AUTH MODAL */}
      {authOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="CampusConnect Student Authentication"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setAuthOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-white/[0.12] bg-[#0E111A] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                {authMode === 'login' ? 'Student Sign In' : 'Create Student Account'}
              </h2>
              <button
                type="button"
                onClick={() => setAuthOpen(false)}
                aria-label="Close authentication modal"
                className="text-[#8E95A4] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex gap-2 rounded-lg bg-[#090A0F] p-1">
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
              <div className="mt-4 rounded-lg border border-[#3B82F6]/25 bg-[#111728] p-3 text-xs text-[#C7D9F8]">
                <p className="font-medium text-white">Try with Demo Student Account</p>
                <p className="mt-1 font-mono text-[11px] text-[#93C5FD]">
                  student@campusconnect.edu / CampusDemo!2026
                </p>
                <button
                  type="button"
                  onClick={fillDemoStudent}
                  className="mt-2 rounded-md border border-[#3B82F6]/40 bg-[#2563EB]/20 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#2563EB]/35 cursor-pointer"
                >
                  Fill Demo Student Credentials
                </button>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3">
              {authMode === 'register' && (
                <>
                  <div>
                    <label htmlFor="cc-auth-name" className="block text-xs text-[#C2C7D2]">
                      Full Name
                    </label>
                    <input
                      id="cc-auth-name"
                      type="text"
                      required
                      value={authFullName}
                      onChange={(e) => setAuthFullName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="cc-auth-dept" className="block text-xs text-[#C2C7D2]">
                        Department
                      </label>
                      <input
                        id="cc-auth-dept"
                        type="text"
                        required
                        value={authDept}
                        onChange={(e) => setAuthDept(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="cc-auth-level" className="block text-xs text-[#C2C7D2]">
                        Level
                      </label>
                      <input
                        id="cc-auth-level"
                        type="text"
                        required
                        value={authLevel}
                        onChange={(e) => setAuthLevel(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="cc-auth-email" className="block text-xs text-[#C2C7D2]">
                  Student Email
                </label>
                <input
                  id="cc-auth-email"
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label htmlFor="cc-auth-pass" className="block text-xs text-[#C2C7D2]">
                  Password
                </label>
                <input
                  id="cc-auth-pass"
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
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
                className="w-full rounded-lg bg-[#2563EB] py-2.5 text-sm font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
              >
                {authBusy
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Sign In to CampusConnect'
                    : 'Register Student Account'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CREATE LISTING MODAL */}
      {listingModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Post Marketplace Listing"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
          onClick={() => setListingModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-white/[0.12] bg-[#0E111A] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Post Marketplace Item</h2>
              <button
                type="button"
                onClick={() => setListingModalOpen(false)}
                aria-label="Close listing modal"
                className="text-[#8E95A4] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateListing} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="cc-l-title" className="block text-xs text-[#C2C7D2]">
                  Item Title
                </label>
                <input
                  id="cc-l-title"
                  type="text"
                  required
                  value={lTitle}
                  onChange={(e) => setLTitle(e.target.value)}
                  placeholder="e.g. Discrete Mathematics Textbook"
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cc-l-cat" className="block text-xs text-[#C2C7D2]">
                    Category
                  </label>
                  <select
                    id="cc-l-cat"
                    value={lCategory}
                    onChange={(e) => setLCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                  >
                    {MARKETPLACE_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="cc-l-price" className="block text-xs text-[#C2C7D2]">
                    Price (NGN)
                  </label>
                  <input
                    id="cc-l-price"
                    type="number"
                    min={100}
                    required
                    value={lPrice}
                    onChange={(e) => setLPrice(e.target.value)}
                    placeholder="15000"
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cc-l-cond" className="block text-xs text-[#C2C7D2]">
                    Condition
                  </label>
                  <select
                    id="cc-l-cond"
                    value={lCondition}
                    onChange={(e) => setLCondition(e.target.value as 'new' | 'like_new' | 'used')}
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                  >
                    <option value="new">Brand New</option>
                    <option value="like_new">Like New</option>
                    <option value="used">Gently Used</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cc-l-loc" className="block text-xs text-[#C2C7D2]">
                    Campus Pickup Location
                  </label>
                  <input
                    id="cc-l-loc"
                    type="text"
                    required
                    value={lLocation}
                    onChange={(e) => setLLocation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cc-l-desc" className="block text-xs text-[#C2C7D2]">
                  Description
                </label>
                <textarea
                  id="cc-l-desc"
                  rows={3}
                  required
                  value={lDescription}
                  onChange={(e) => setLDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label htmlFor="cc-l-img" className="block text-xs text-[#C2C7D2]">
                  Listing Photo (PNG, JPEG, WebP up to 3 MB)
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <label
                    htmlFor="cc-l-img"
                    className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-[#131722] px-3 py-2 text-xs font-medium text-[#DCE1EC] hover:border-white/25 cursor-pointer"
                  >
                    <ImagePlus className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                    <span>{uploadingImg ? 'Uploading...' : 'Upload Image'}</span>
                  </label>
                  <input
                    id="cc-l-img"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleImageFileChange}
                    className="sr-only"
                  />
                  {lImageUrl && (
                    <span className="text-xs text-emerald-400">Image attached</span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={savingListing || uploadingImg}
                className="w-full rounded-lg bg-[#2563EB] py-2.5 text-sm font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
              >
                {savingListing ? 'Publishing...' : 'Publish Listing'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* LISTING INQUIRIES MODAL */}
      {inquiryListing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inquiries for ${inquiryListing.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setInquiryListing(null)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-white/[0.12] bg-[#0E111A] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  {inquiryListing.title}
                </h2>
                <p className="text-xs text-[#8E95A4]">
                  Seller: {inquiryListing.seller_name} · {formatNaira(inquiryListing.price_ngn)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInquiryListing(null)}
                aria-label="Close inquiries dialog"
                className="text-[#8E95A4] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto rounded-lg border border-white/[0.06] bg-[#090A0F] p-3.5">
              {inquiriesLoading ? (
                <p className="text-xs text-[#8E95A4]">Loading messages...</p>
              ) : inquiries.length === 0 ? (
                <p className="text-xs text-[#8E95A4]">
                  No inquiries yet. Send a question about condition or campus pickup!
                </p>
              ) : (
                inquiries.map((inq) => (
                  <div key={inq.id} className="rounded-lg border border-white/[0.06] bg-[#0F131E] p-3">
                    <p className="text-xs font-medium text-white">
                      {inq.sender_name}{' '}
                      <span className="font-normal text-[#7E8697]">· {inq.sender_department}</span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#C8CDD8]">{inq.message}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendInquiry} className="mt-4 flex gap-2">
              <label htmlFor="cc-inq-msg" className="sr-only">
                Write a message to the seller
              </label>
              <input
                id="cc-inq-msg"
                type="text"
                required
                value={inquiryText}
                onChange={(e) => setInquiryText(e.target.value)}
                placeholder={
                  user ? 'Ask about condition or meetup time...' : 'Sign in to send an inquiry...'
                }
                className="flex-1 rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
              />
              <button
                type="submit"
                disabled={sendingInquiry}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CREATE EVENT MODAL */}
      {eventModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Campus Event"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setEventModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-white/[0.12] bg-[#0E111A] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Create Campus Event</h2>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                aria-label="Close event modal"
                className="text-[#8E95A4] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="cc-ev-title" className="block text-xs text-[#C2C7D2]">
                  Event Title
                </label>
                <input
                  id="cc-ev-title"
                  type="text"
                  required
                  value={eTitle}
                  onChange={(e) => setETitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cc-ev-cat" className="block text-xs text-[#C2C7D2]">
                    Category
                  </label>
                  <select
                    id="cc-ev-cat"
                    value={eCategory}
                    onChange={(e) => setECategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                  >
                    {EVENT_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="cc-ev-cap" className="block text-xs text-[#C2C7D2]">
                    Capacity
                  </label>
                  <input
                    id="cc-ev-cap"
                    type="number"
                    min={2}
                    max={5000}
                    required
                    value={eCapacity}
                    onChange={(e) => setECapacity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cc-ev-venue" className="block text-xs text-[#C2C7D2]">
                    Venue
                  </label>
                  <input
                    id="cc-ev-venue"
                    type="text"
                    required
                    value={eVenue}
                    onChange={(e) => setEVenue(e.target.value)}
                    placeholder="Science Hall A"
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label htmlFor="cc-ev-date" className="block text-xs text-[#C2C7D2]">
                    Date & Time
                  </label>
                  <input
                    id="cc-ev-date"
                    type="datetime-local"
                    required
                    value={eStartsAt}
                    onChange={(e) => setEStartsAt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cc-ev-desc" className="block text-xs text-[#C2C7D2]">
                  Description
                </label>
                <textarea
                  id="cc-ev-desc"
                  rows={3}
                  required
                  value={eDescription}
                  onChange={(e) => setEDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={savingEvent}
                className="w-full rounded-lg bg-[#2563EB] py-2.5 text-sm font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
              >
                {savingEvent ? 'Publishing...' : 'Publish Campus Event'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CREATE ANNOUNCEMENT MODAL */}
      {announcementModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Post Campus Announcement"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setAnnouncementModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-white/[0.12] bg-[#0E111A] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Post Announcement</h2>
              <button
                type="button"
                onClick={() => setAnnouncementModalOpen(false)}
                aria-label="Close announcement modal"
                className="text-[#8E95A4] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAnnouncement} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="cc-a-title" className="block text-xs text-[#C2C7D2]">
                  Headline
                </label>
                <input
                  id="cc-a-title"
                  type="text"
                  required
                  value={aTitle}
                  onChange={(e) => setATitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label htmlFor="cc-a-cat" className="block text-xs text-[#C2C7D2]">
                  Category
                </label>
                <select
                  id="cc-a-cat"
                  value={aCategory}
                  onChange={(e) => setACategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                >
                  {ANNOUNCEMENT_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="cc-a-body" className="block text-xs text-[#C2C7D2]">
                  Details
                </label>
                <textarea
                  id="cc-a-body"
                  rows={4}
                  required
                  value={aBody}
                  onChange={(e) => setABody(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#090A0F] px-3 py-2 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={savingAnnouncement}
                className="w-full rounded-lg bg-[#2563EB] py-2.5 text-sm font-medium text-white hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
              >
                {savingAnnouncement ? 'Posting...' : 'Publish Announcement'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
