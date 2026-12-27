import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  Check,
  Plus,
  Trash2,
  Star,
  Clock,
} from 'lucide-react';
import type {
  AppNotification,
  Booking,
  BookingStatus,
  ProviderProfile,
  PublicUser,
  Review,
  ServiceListing,
} from '../../../shared/types';
import {
  FIXED_TIME_SLOTS,
  formatCurrency,
  getAllowedNextStatuses,
  SERVICE_AREAS,
} from '../../../shared/types';
import type { CategoryWithCount } from '../../lib/api';
import { api, ApiError } from '../../lib/api';
import {
  ApprovalStatusLabel,
  BookingStatusLabel,
  formatShortDate,
  formatTimestamp,
} from '../StatusText';

interface ProviderDashboardProps {
  user: PublicUser;
  categories: CategoryWithCount[];
  onBackToMarket: () => void;
  onUnreadChange: (count: number) => void;
}

type ProviderTab = 'requests' | 'services' | 'availability' | 'reviews' | 'notifications';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ProviderDashboard({
  user,
  categories,
  onBackToMarket,
  onUnreadChange,
}: ProviderDashboardProps) {
  const [tab, setTab] = useState<ProviderTab>('requests');
  const [provider, setProvider] = useState<ProviderProfile | null>(null);
  const [services, setServices] = useState<ServiceListing[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Action note per booking
  const [actionNotes, setActionNotes] = useState<Record<string, string>>({});

  // New service form
  const [srvTitle, setSrvTitle] = useState('');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvCat, setSrvCat] = useState(categories[0]?.slug ?? 'electrical');
  const [srvPrice, setSrvPrice] = useState('499');
  const [srvDuration, setSrvDuration] = useState('60');
  const [srvHighlights, setSrvHighlights] = useState('');

  // Availability & profile form
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [businessName, setBusinessName] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [baseVisitFee, setBaseVisitFee] = useState('249');
  const [yearsExperience, setYearsExperience] = useState('5');
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ws, bkgRes, ntfRes] = await Promise.all([
        api.getProviderWorkspace(),
        api.getBookings(),
        api.getNotifications(),
      ]);
      setProvider(ws.provider);
      setServices(ws.services);
      setReviews(ws.reviews);
      setBookings(bkgRes.bookings);
      setNotifications(ntfRes.notifications);
      onUnreadChange(ntfRes.unreadCount);

      setSelectedDays(ws.provider.availableDays);
      setSelectedSlots(ws.provider.availableSlotIds);
      setBusinessName(ws.provider.businessName);
      setHeadline(ws.provider.headline);
      setBio(ws.provider.bio);
      setBaseVisitFee(String(ws.provider.baseVisitFee));
      setYearsExperience(String(ws.provider.yearsExperience));
      setSelectedAreas(ws.provider.serviceAreas);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load provider hub.');
    } finally {
      setLoading(false);
    }
  }, [onUnreadChange]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const requestedCount = bookings.filter((b) => b.status === 'Requested').length;
  const confirmedCount = bookings.filter(
    (b) => b.status === 'Accepted' || b.status === 'In Progress'
  ).length;
  const unreadCount = notifications.filter((n) => !n.read).length;

  function findSlotConflict(booking: Booking): Booking | undefined {
    return bookings.find(
      (b) =>
        b.id !== booking.id &&
        b.date === booking.date &&
        b.slotId === booking.slotId &&
        (b.status === 'Accepted' || b.status === 'In Progress')
    );
  }

  function findCompetingRequests(booking: Booking): number {
    if (booking.status !== 'Requested') return 0;
    return bookings.filter(
      (b) =>
        b.id !== booking.id &&
        b.date === booking.date &&
        b.slotId === booking.slotId &&
        b.status === 'Requested'
    ).length;
  }

  async function handleStatusTransition(booking: Booking, nextStatus: BookingStatus) {
    setError(null);
    setNotice(null);
    try {
      await api.updateBookingStatus(
        booking.id,
        nextStatus,
        actionNotes[booking.id]?.trim() || undefined
      );
      setActionNotes((prev) => ({ ...prev, [booking.id]: '' }));
      setNotice(`Updated ${booking.referenceCode} to ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Status update failed.');
    }
  }

  async function handleCreateService(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await api.createProviderService({
        title: srvTitle.trim(),
        description: srvDesc.trim(),
        categorySlug: srvCat,
        price: Number(srvPrice),
        durationMinutes: Number(srvDuration),
        includedHighlights: srvHighlights
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setSrvTitle('');
      setSrvDesc('');
      setSrvHighlights('');
      setNotice('New service added to your catalog.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add service.');
    }
  }

  async function handleToggleService(srv: ServiceListing) {
    try {
      await api.updateProviderService(srv.id, { active: !srv.active });
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update service.');
    }
  }

  async function handleDeleteService(id: string) {
    try {
      await api.deleteProviderService(id);
      setNotice('Service listing removed.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete service.');
    }
  }

  async function handleSaveAvailability() {
    setError(null);
    setNotice(null);
    try {
      await api.updateProviderAvailability({
        availableDays: selectedDays,
        availableSlotIds: selectedSlots,
      });
      setNotice('Working days and appointment slots updated.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save availability.');
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await api.updateProviderProfile({
        businessName: businessName.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        baseVisitFee: Number(baseVisitFee),
        yearsExperience: Number(yearsExperience),
        serviceAreas: selectedAreas,
      });
      setNotice('Provider profile saved.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update profile.');
    }
  }

  function toggleDay(dayIdx: number) {
    setSelectedDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx]
    );
  }

  function toggleSlot(slotId: string) {
    setSelectedSlots((prev) =>
      prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId]
    );
  }

  function toggleArea(areaName: string) {
    setSelectedAreas((prev) =>
      prev.includes(areaName) ? prev.filter((a) => a !== areaName) : [...prev, areaName]
    );
  }

  return (
    <main className="max-w-[1200px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E9ED] pb-6">
        <div>
          <button
            type="button"
            onClick={onBackToMarket}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7E78] hover:underline mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            View public marketplace
          </button>
          <h1 className="font-display text-3xl font-bold text-[#0B2233] tracking-tight">
            Provider Hub
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-[#4A6070] mt-1">
            <span>{provider?.businessName ?? user.name}</span>
            <span aria-hidden="true">·</span>
            {provider && <ApprovalStatusLabel status={provider.approvalStatus} />}
          </div>
        </div>
      </div>

      {provider && provider.approvalStatus !== 'approved' && (
        <div className="p-4 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            Your provider account is currently <strong>{provider.approvalStatus}</strong>. You can
            add services and configure availability now; customers will see your profile once an
            Admin approves it.
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4A6070]">Pending requests</p>
          <p className="font-mono text-3xl font-semibold text-amber-700 mt-1 tabular-nums">
            {requestedCount}
          </p>
        </div>
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4A6070]">Confirmed / Active</p>
          <p className="font-mono text-3xl font-semibold text-[#0D7E78] mt-1 tabular-nums">
            {confirmedCount}
          </p>
        </div>
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4A6070]">Completed jobs</p>
          <p className="font-mono text-3xl font-semibold text-[#0B2233] mt-1 tabular-nums">
            {provider?.completedJobs ?? 0}
          </p>
        </div>
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4A6070]">Average rating</p>
          <p className="font-mono text-3xl font-semibold text-[#0B2233] mt-1 tabular-nums">
            {provider && provider.rating > 0 ? provider.rating.toFixed(1) : '—'}
          </p>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E9ED] rounded-lg w-fit">
        {(
          [
            { id: 'requests', label: `Bookings (${bookings.length})` },
            { id: 'services', label: `My Services (${services.length})` },
            { id: 'availability', label: 'Availability & Profile' },
            { id: 'reviews', label: `Reviews (${reviews.length})` },
            { id: 'notifications', label: `Updates (${unreadCount})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#0B2233] text-white'
                : 'text-[#4A6070] hover:text-[#0B2233] hover:bg-[#F6F9FA]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-48 bg-white border border-[#E2E9ED] rounded-xl animate-pulse" />
      ) : tab === 'requests' ? (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <div className="bg-white border border-[#E2E9ED] rounded-xl p-10 text-center">
              <p className="text-sm text-[#4A6070]">No customer booking requests yet.</p>
            </div>
          ) : (
            bookings.map((bkg) => {
              const allowedNext = getAllowedNextStatuses(bkg.status, 'provider');
              const confirmedConflict = bkg.status === 'Requested' ? findSlotConflict(bkg) : undefined;
              const competingRequests = findCompetingRequests(bkg);
              return (
                <article
                  key={bkg.id}
                  className="bg-white border border-[#E2E9ED] rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-mono text-xs font-semibold text-[#4A6070]">
                          {bkg.referenceCode}
                        </span>
                        <BookingStatusLabel status={bkg.status} />
                        <span className="text-xs text-[#4A6070] tabular-nums">
                          {formatShortDate(bkg.date)} · {bkg.slotLabel}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#0B2233]">
                        {bkg.serviceTitle}
                      </h3>
                      <p className="text-sm text-[#4A6070]">
                        {bkg.customerName} · {bkg.customerPhone} · {bkg.address} ({bkg.area})
                      </p>
                      {bkg.notes && (
                        <p className="text-xs text-[#4A6070] italic">&ldquo;{bkg.notes}&rdquo;</p>
                      )}
                    </div>

                    <div className="text-left lg:text-right shrink-0">
                      <p className="font-mono text-xl font-semibold text-[#0B2233] tabular-nums">
                        {formatCurrency(bkg.price)}
                      </p>
                      <p className="text-xs text-[#4A6070] tabular-nums">
                        <Clock className="w-3 h-3 inline mr-1 -mt-0.5" />
                        {bkg.durationMinutes} min · Pay after service
                      </p>
                    </div>
                  </div>

                  {confirmedConflict && (
                    <div className="p-3 text-xs text-rose-900 bg-rose-50 border border-rose-200 rounded-md flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>
                        Slot conflict: <strong>{confirmedConflict.referenceCode}</strong> is already
                        confirmed for {bkg.date} ({bkg.slotLabel}). Accepting this booking is
                        blocked by the server.
                      </span>
                    </div>
                  )}

                  {!confirmedConflict && competingRequests > 0 && (
                    <div className="p-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        {competingRequests} other pending request shares this exact date and slot.
                        Accepting one automatically prevents double-booking the other.
                      </span>
                    </div>
                  )}

                  {allowedNext.length > 0 && (
                    <div className="pt-3 border-t border-[#E2E9ED] flex flex-col sm:flex-row sm:items-center gap-3">
                      <input
                        type="text"
                        value={actionNotes[bkg.id] ?? ''}
                        onChange={(e) =>
                          setActionNotes((prev) => ({ ...prev, [bkg.id]: e.target.value }))
                        }
                        placeholder="Optional status note for customer..."
                        className="flex-1 px-3 py-2 text-xs bg-[#F6F9FA] border border-[#CBD6DC] rounded-md focus:bg-white focus:border-[#0D7E78] focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {allowedNext.map((next) => (
                          <button
                            key={next}
                            type="button"
                            onClick={() => handleStatusTransition(bkg, next)}
                            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                              next === 'Accepted' || next === 'Completed'
                                ? 'bg-[#0D7E78] hover:bg-[#096560] text-white'
                                : next === 'In Progress'
                                  ? 'bg-[#0B2233] hover:bg-[#0D7E78] text-white'
                                  : 'bg-white hover:bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {next === 'Accepted'
                              ? 'Accept Slot'
                              : next === 'In Progress'
                                ? 'Start Work'
                                : next === 'Completed'
                                  ? 'Mark Completed'
                                  : next}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      ) : tab === 'services' ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateService}
            className="lg:col-span-5 bg-white border border-[#E2E9ED] rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-[#0B2233] inline-flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#0D7E78]" />
              Add new service
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#0B2233] mb-1">Title</label>
              <input
                type="text"
                required
                minLength={4}
                value={srvTitle}
                onChange={(e) => setSrvTitle(e.target.value)}
                placeholder="Surge Protector Installation"
                className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-3 sm:col-span-1">
                <label className="block text-xs font-semibold text-[#0B2233] mb-1">Category</label>
                <select
                  value={srvCat}
                  onChange={(e) => setSrvCat(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-[#CBD6DC] rounded-md bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B2233] mb-1">Price (₹)</label>
                <input
                  type="number"
                  min={100}
                  max={50000}
                  required
                  value={srvPrice}
                  onChange={(e) => setSrvPrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B2233] mb-1">Minutes</label>
                <input
                  type="number"
                  min={30}
                  max={240}
                  step={15}
                  required
                  value={srvDuration}
                  onChange={(e) => setSrvDuration(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B2233] mb-1">Description</label>
              <textarea
                rows={3}
                required
                minLength={10}
                value={srvDesc}
                onChange={(e) => setSrvDesc(e.target.value)}
                placeholder="Explain what is included during the appointment..."
                className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md resize-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B2233] mb-1">
                Highlights (comma-separated)
              </label>
              <input
                type="text"
                value={srvHighlights}
                onChange={(e) => setSrvHighlights(e.target.value)}
                placeholder="Safety test, Clean finish, 90-day warranty"
                className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#0D7E78] hover:bg-[#096560] rounded-md transition-colors"
            >
              Publish Service
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E2E9ED] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E9ED]">
              <h2 className="font-display text-base font-bold text-[#0B2233]">
                Published listings ({services.length})
              </h2>
            </div>
            <div className="divide-y divide-[#E2E9ED]">
              {services.map((srv) => (
                <div key={srv.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#0B2233]">{srv.title}</span>
                      <span className="text-[#CBD6DC]">·</span>
                      <span className={srv.active ? 'text-emerald-700 font-semibold' : 'text-[#6B808F]'}>
                        {srv.active ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A6070] line-clamp-2">{srv.description}</p>
                    <p className="text-xs font-mono text-[#0B2233] tabular-nums">
                      {formatCurrency(srv.price)} · {srv.durationMinutes} min
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleService(srv)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#0B2233] bg-[#F6F9FA] border border-[#CBD6DC] rounded-md"
                    >
                      {srv.active ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteService(srv.id)}
                      aria-label={`Delete ${srv.title}`}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : tab === 'availability' ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white border border-[#E2E9ED] rounded-xl p-6 space-y-6">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B2233]">
                Working days & fixed appointment slots
              </h2>
              <p className="text-xs text-[#4A6070] mt-1">
                Customers can only request appointments during the days and 2-hour windows toggled
                on below.
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#0B2233] mb-2">Working days</p>
              <div className="flex flex-wrap gap-2">
                {DAY_LABELS.map((label, idx) => {
                  const active = selectedDays.includes(idx);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors ${
                        active
                          ? 'bg-[#0B2233] text-white border-[#0B2233]'
                          : 'bg-white text-[#4A6070] border-[#CBD6DC]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#0B2233] mb-2">Fixed 2-hour slots</p>
              <div className="space-y-2">
                {FIXED_TIME_SLOTS.map((slot) => {
                  const active = selectedSlots.includes(slot.id);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => toggleSlot(slot.id)}
                      className={`w-full flex items-center justify-between px-4 py-2.5 text-sm rounded-md border transition-colors ${
                        active
                          ? 'bg-[#EBF5F4] border-[#0D7E78] text-[#0B2233] font-semibold'
                          : 'bg-white border-[#E2E9ED] text-[#4A6070]'
                      }`}
                    >
                      <span className="tabular-nums">{slot.label}</span>
                      <span className="text-xs">{active ? 'Enabled' : 'Off'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveAvailability}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0D7E78] hover:bg-[#096560] rounded-md"
            >
              Save Availability
            </button>
          </div>

          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-6 bg-white border border-[#E2E9ED] rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-[#0B2233]">
              Business profile & service areas
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#0B2233] mb-1">Business name</label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B2233] mb-1">Headline</label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B2233] mb-1">Bio</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md resize-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#0B2233] mb-1">
                  Base visit fee (₹)
                </label>
                <input
                  type="number"
                  min={100}
                  max={5000}
                  value={baseVisitFee}
                  onChange={(e) => setBaseVisitFee(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B2233] mb-1">
                  Years experience
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md tabular-nums"
                />
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#0B2233] mb-2">Neighborhood coverage</p>
              <div className="flex flex-wrap gap-1.5">
                {SERVICE_AREAS.map((a) => {
                  const active = selectedAreas.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleArea(a)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${
                        active
                          ? 'bg-[#EBF5F4] border-[#0D7E78] text-[#0B2233]'
                          : 'bg-white border-[#E2E9ED] text-[#4A6070]'
                      }`}
                    >
                      {a}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B2233] hover:bg-[#0D7E78] rounded-md"
            >
              Save Profile
            </button>
          </form>
        </div>
      ) : tab === 'reviews' ? (
        <div className="bg-white border border-[#E2E9ED] rounded-xl divide-y divide-[#E2E9ED]">
          {reviews.length === 0 ? (
            <p className="p-8 text-sm text-center text-[#4A6070]">No customer reviews yet.</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="p-5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0B2233]">
                    {r.customerName} · {r.serviceTitle}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#0B2233] tabular-nums">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    {r.rating}.0
                  </span>
                </div>
                <p className="text-sm text-[#4A6070]">{r.comment}</p>
                <p className="text-xs font-mono text-[#6B808F] tabular-nums">
                  {formatShortDate(r.createdAt)}
                </p>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E9ED] rounded-xl divide-y divide-[#E2E9ED]">
          {notifications.length === 0 ? (
            <p className="p-8 text-sm text-center text-[#4A6070]">No updates yet.</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-5 flex items-start justify-between gap-4 ${
                  n.read ? 'bg-white' : 'bg-[#EBF5F4]/40'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-[#0B2233]">{n.title}</p>
                  <p className="text-sm text-[#4A6070] mt-0.5">{n.message}</p>
                  <p className="text-xs font-mono text-[#6B808F] mt-1 tabular-nums">
                    {formatTimestamp(n.createdAt)}
                  </p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={async () => {
                      await api.markNotificationRead(n.id);
                      await loadAll();
                    }}
                    className="text-xs font-semibold text-[#0D7E78] hover:underline shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </main>
  );
}
