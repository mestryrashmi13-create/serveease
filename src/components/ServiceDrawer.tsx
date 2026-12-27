import { useEffect, useState } from 'react';
import { X, Star, Clock, Check, Calendar, MapPin, ShieldCheck, ArrowRight } from 'lucide-react';
import type {
  Booking,
  EnrichedService,
  ProviderProfile,
  PublicUser,
  Review,
  SlotAvailabilityItem,
} from '../../shared/types';
import { formatCurrency } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { ServiceImage } from './ServiceImage';
import { formatShortDate } from './StatusText';

interface ServiceDrawerProps {
  open: boolean;
  providerId: string | null;
  initialServiceId?: string | null;
  user: PublicUser | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onBooked: (booking: Booking) => void;
  onViewBookings: () => void;
}

function getTomorrowIso(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function ServiceDrawer({
  open,
  providerId,
  initialServiceId,
  user,
  onClose,
  onRequireAuth,
  onBooked,
  onViewBookings,
}: ServiceDrawerProps) {
  const [provider, setProvider] = useState<ProviderProfile | null>(null);
  const [services, setServices] = useState<EnrichedService[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(getTomorrowIso());
  const [slots, setSlots] = useState<SlotAvailabilityItem[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successBooking, setSuccessBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (!open || !providerId) return;
    setLoading(true);
    setError(null);
    setSuccessBooking(null);
    setSelectedSlotId('');

    api
      .getProviderDetail(providerId)
      .then((res) => {
        setProvider(res.provider);
        setServices(res.services);
        setReviews(res.reviews);
        const match =
          initialServiceId && res.services.some((s) => s.id === initialServiceId)
            ? initialServiceId
            : res.services[0]?.id ?? '';
        setSelectedServiceId(match);
        setArea(res.provider.serviceAreas[0] ?? '');
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Unable to load provider details.');
      })
      .finally(() => setLoading(false));
  }, [open, providerId, initialServiceId]);

  useEffect(() => {
    if (user?.phone && !phone) setPhone(user.phone);
  }, [user, phone]);

  useEffect(() => {
    if (!open || !providerId || !selectedDate) return;
    setSlotsLoading(true);
    setSelectedSlotId('');
    api
      .getProviderAvailability(providerId, selectedDate)
      .then((res) => {
        setSlots(res.slots);
      })
      .catch(() => setSlots([]))
      .finally(() => setSlotsLoading(false));
  }, [open, providerId, selectedDate]);

  if (!open) return null;

  const selectedService = services.find((s) => s.id === selectedServiceId) ?? services[0] ?? null;
  const todayIso = new Date().toISOString().slice(0, 10);

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (user.role !== 'customer') {
      setError('Switch to a Customer account to request a service booking.');
      return;
    }
    if (!selectedService) return;
    if (!selectedSlotId) {
      setError('Please pick an available 2-hour appointment slot.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.createBooking({
        serviceId: selectedService.id,
        date: selectedDate,
        slotId: selectedSlotId,
        address: address.trim(),
        area: area || provider?.serviceAreas[0] || 'Local Area',
        phone: phone.trim(),
        notes: notes.trim(),
      });
      setSuccessBooking(res.booking);
      onBooked(res.booking);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not complete booking request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0B2233]/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Provider profile and booking"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-[#E2E9ED] shadow-2xl flex flex-col">
        <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 bg-white/95 backdrop-blur-sm border-b border-[#E2E9ED]">
          <div>
            <p className="text-xs font-semibold text-[#0D7E78]">Book a service</p>
            <h2 className="font-display text-lg font-bold text-[#0B2233] leading-tight">
              {provider?.businessName ?? 'Loading provider...'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking drawer"
            className="p-2 text-[#4A6070] hover:text-[#0B2233] rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-8 flex-1">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-44 rounded-lg bg-[#EBF0F2]" />
              <div className="h-6 w-2/3 rounded bg-[#EBF0F2]" />
              <div className="h-4 w-full rounded bg-[#EBF0F2]" />
              <div className="h-32 rounded-lg bg-[#EBF0F2]" />
            </div>
          ) : !provider ? (
            <div className="py-12 text-center text-sm text-[#4A6070]">
              {error ?? 'Provider details could not be loaded.'}
            </div>
          ) : successBooking ? (
            <div className="py-8 space-y-5">
              <div className="w-12 h-12 rounded-full bg-[#EBF5F4] text-[#0D7E78] flex items-center justify-center">
                <Check className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-mono font-semibold text-[#0D7E78]">
                  Reference {successBooking.referenceCode}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#0B2233] mt-1">
                  Booking request sent
                </h3>
                <p className="text-sm text-[#4A6070] mt-2 leading-relaxed">
                  {provider.businessName} has been notified to confirm your appointment. You only
                  pay after the service is completed.
                </p>
              </div>
              <div className="border-t border-b border-[#E2E9ED] py-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-xs text-[#4A6070] block">Service</span>
                  <span className="font-semibold text-[#0B2233]">{successBooking.serviceTitle}</span>
                </div>
                <div>
                  <span className="text-xs text-[#4A6070] block">Date & slot</span>
                  <span className="font-semibold text-[#0B2233] tabular-nums">
                    {formatShortDate(successBooking.date)} · {successBooking.slotLabel}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-[#4A6070] block">Address</span>
                  <span className="text-[#0B2233]">{successBooking.address}</span>
                </div>
                <div>
                  <span className="text-xs text-[#4A6070] block">Estimate (Pay after service)</span>
                  <span className="font-mono font-semibold text-[#0B2233] tabular-nums">
                    {formatCurrency(successBooking.price)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onViewBookings}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B2233] hover:bg-[#0D7E78] rounded-md transition-colors"
              >
                View in My Bookings
              </button>
            </div>
          ) : (
            <>
              {/* Provider header & image */}
              <div className="space-y-4">
                {selectedService && (
                  <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#E2E9ED]">
                    <ServiceImage
                      src={selectedService.imageUrl}
                      alt={selectedService.title}
                      categorySlug={selectedService.categorySlug}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#0B2233]">
                      {provider.displayName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A6070] mt-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0B2233] tabular-nums">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {provider.rating > 0 ? provider.rating.toFixed(1) : 'New'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{provider.reviewCount} reviews</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{provider.completedJobs} jobs completed</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{provider.yearsExperience} yrs exp</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs text-[#4A6070] block">Response</span>
                    <span className="text-xs font-semibold text-[#0D7E78]">
                      {provider.responseTimeLabel}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-[#4A6070] leading-relaxed">{provider.bio}</p>

                <div className="flex items-center gap-1.5 text-xs text-[#4A6070]">
                  <MapPin className="w-3.5 h-3.5 text-[#0D7E78] shrink-0" />
                  <span>Serves {provider.serviceAreas.join(' · ')}</span>
                </div>
              </div>

              {/* Service Selector */}
              <div className="pt-6 border-t border-[#E2E9ED] space-y-3">
                <h4 className="font-display text-sm font-bold text-[#0B2233]">
                  1. Choose a service
                </h4>
                <div className="space-y-2">
                  {services.map((srv) => {
                    const active = srv.id === selectedService?.id;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => setSelectedServiceId(srv.id)}
                        className={`w-full text-left p-4 rounded-lg border transition-colors ${
                          active
                            ? 'border-[#0D7E78] bg-[#EBF5F4]/60'
                            : 'border-[#E2E9ED] bg-white hover:border-[#CBD6DC]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-[#0B2233]">{srv.title}</p>
                            <p className="text-xs text-[#4A6070] mt-1 leading-relaxed">
                              {srv.description}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-[#4A6070] mt-2 tabular-nums">
                              <Clock className="w-3.5 h-3.5 text-[#0D7E78]" />
                              <span>{srv.durationMinutes} min</span>
                              <span aria-hidden="true">·</span>
                              <span>Pay after service</span>
                            </div>
                          </div>
                          <span className="font-mono text-base font-semibold text-[#0B2233] tabular-nums shrink-0">
                            {formatCurrency(srv.price)}
                          </span>
                        </div>
                        {active && srv.includedHighlights.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-[#0D7E78]/15 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#0B2233]">
                            {srv.includedHighlights.map((item) => (
                              <span key={item} className="inline-flex items-center gap-1.5">
                                <Check className="w-3 h-3 text-[#0D7E78] shrink-0" />
                                {item}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Date, Slot & Request Form */}
              <form onSubmit={handleBook} className="pt-6 border-t border-[#E2E9ED] space-y-5">
                <h4 className="font-display text-sm font-bold text-[#0B2233]">
                  2. Select date and fixed slot
                </h4>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="booking-date"
                      className="block text-xs font-semibold text-[#0B2233] mb-1.5"
                    >
                      Appointment date
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-[#4A6070] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="booking-date"
                        type="date"
                        min={todayIso}
                        required
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-sm tabular-nums rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="booking-area"
                      className="block text-xs font-semibold text-[#0B2233] mb-1.5"
                    >
                      Neighborhood / area
                    </label>
                    <select
                      id="booking-area"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                    >
                      {provider.serviceAreas.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#0B2233] mb-2">
                    Available 2-hour windows
                  </span>
                  {slotsLoading ? (
                    <div className="grid sm:grid-cols-2 gap-2">
                      {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="h-11 rounded-md bg-[#EBF0F2] animate-pulse" />
                      ))}
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-2">
                      {slots.map((slot) => {
                        const disabled = slot.status !== 'available';
                        const active = selectedSlotId === slot.slotId && !disabled;
                        return (
                          <button
                            key={slot.slotId}
                            type="button"
                            disabled={disabled}
                            onClick={() => setSelectedSlotId(slot.slotId)}
                            className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-medium rounded-md border text-left transition-colors ${
                              disabled
                                ? 'border-[#E2E9ED] bg-[#F6F9FA] text-[#8899A6] cursor-not-allowed'
                                : active
                                  ? 'border-[#0D7E78] bg-[#0D7E78] text-white'
                                  : 'border-[#CBD6DC] bg-white text-[#0B2233] hover:border-[#0D7E78]'
                            }`}
                          >
                            <span className="tabular-nums font-semibold whitespace-nowrap">
                              {slot.label}
                            </span>
                            <span className="text-[11px] whitespace-nowrap opacity-85">
                              {slot.status === 'booked'
                                ? 'Booked'
                                : slot.status === 'unavailable'
                                  ? 'Off'
                                  : slot.pendingCount > 0
                                    ? `${slot.pendingCount} req`
                                    : 'Open'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="booking-address"
                      className="block text-xs font-semibold text-[#0B2233] mb-1.5"
                    >
                      Street address & apartment
                    </label>
                    <input
                      id="booking-address"
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Flat 402, Maple Residency, 12th Main"
                      className="w-full px-3 py-2 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="booking-phone"
                      className="block text-xs font-semibold text-[#0B2233] mb-1.5"
                    >
                      Contact phone
                    </label>
                    <input
                      id="booking-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3 py-2 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="booking-notes"
                    className="block text-xs font-semibold text-[#0B2233] mb-1.5"
                  >
                    Problem summary or access notes (optional)
                  </label>
                  <textarea
                    id="booking-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Briefly describe the issue, appliance brand, or parking details..."
                    className="w-full px-3 py-2 text-sm rounded-md border border-[#CBD6DC] bg-white text-[#0B2233] focus:border-[#0D7E78] focus:outline-none resize-none"
                  />
                </div>

                {error && (
                  <div className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
                    {error}
                  </div>
                )}

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs text-[#4A6070]">
                    <ShieldCheck className="w-4 h-4 text-[#0D7E78] shrink-0" />
                    <span>
                      Pay after service ·{' '}
                      <strong className="font-mono text-[#0B2233] tabular-nums">
                        {selectedService ? formatCurrency(selectedService.price) : '₹0'}
                      </strong>{' '}
                      estimated
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0D7E78] hover:bg-[#096560] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
                  >
                    {submitting
                      ? 'Submitting...'
                      : user
                        ? 'Request Booking'
                        : 'Sign In to Book'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>

              {/* Verified Customer Reviews */}
              <div className="pt-6 border-t border-[#E2E9ED] space-y-4">
                <h4 className="font-display text-sm font-bold text-[#0B2233]">
                  Customer reviews ({reviews.length})
                </h4>
                {reviews.length === 0 ? (
                  <p className="text-sm text-[#4A6070]">
                    No reviews yet. Complete a booking with {provider.displayName} to leave the
                    first verified review.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E9ED]">
                    {reviews.map((rev) => (
                      <article key={rev.id} className="py-4 first:pt-0">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-[#0B2233]">{rev.customerName}</span>
                            <span aria-hidden="true" className="text-[#CBD6DC]">
                              ·
                            </span>
                            <span className="text-[#4A6070]">{rev.serviceTitle}</span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#0B2233] tabular-nums">
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                            {rev.rating}.0
                          </span>
                        </div>
                        <p className="text-sm text-[#4A6070] mt-1.5 leading-relaxed">
                          {rev.comment}
                        </p>
                        <p className="text-xs text-[#6B808F] mt-1.5 tabular-nums">
                          {formatShortDate(rev.createdAt)}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
