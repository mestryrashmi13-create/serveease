import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Star,
  Bell,
  MessageSquareWarning,
  Calendar,
  Check,
} from 'lucide-react';
import type {
  AppNotification,
  Booking,
  Complaint,
  PublicUser,
} from '../../../shared/types';
import { formatCurrency } from '../../../shared/types';
import { api, ApiError } from '../../lib/api';
import {
  BookingStatusLabel,
  ComplaintStatusLabel,
  formatShortDate,
  formatTimestamp,
} from '../StatusText';

interface CustomerDashboardProps {
  user: PublicUser;
  onBackToMarket: () => void;
  onUnreadChange: (count: number) => void;
}

type TabId = 'bookings' | 'notifications' | 'complaints';

export function CustomerDashboard({
  user,
  onBackToMarket,
  onUnreadChange,
}: CustomerDashboardProps) {
  const [tab, setTab] = useState<TabId>('bookings');
  const [statusFilter, setStatusFilter] = useState('all');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Review state
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Complaint state
  const [complaintBookingId, setComplaintBookingId] = useState('');
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintDescription, setComplaintDescription] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bkgRes, ntfRes, cmpRes] = await Promise.all([
        api.getBookings(),
        api.getNotifications(),
        api.getComplaints(),
      ]);
      setBookings(bkgRes.bookings);
      setNotifications(ntfRes.notifications);
      setComplaints(cmpRes.complaints);
      onUnreadChange(ntfRes.unreadCount);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, [onUnreadChange]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeCount = bookings.filter(
    (b) => b.status === 'Requested' || b.status === 'Accepted' || b.status === 'In Progress'
  ).length;
  const completedCount = bookings.filter((b) => b.status === 'Completed').length;
  const awaitingReview = bookings.filter((b) => b.status === 'Completed' && !b.hasReview).length;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredBookings =
    statusFilter === 'all' ? bookings : bookings.filter((b) => b.status === statusFilter);

  async function handleCancel(booking: Booking) {
    setError(null);
    setNotice(null);
    try {
      await api.updateBookingStatus(booking.id, 'Cancelled', 'Cancelled by customer.');
      setNotice(`Booking ${booking.referenceCode} has been cancelled.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not cancel booking.');
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewBookingId) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await api.createReview({
        bookingId: reviewBookingId,
        rating,
        comment: comment.trim(),
      });
      setReviewBookingId(null);
      setComment('');
      setRating(5);
      setNotice('Thank you! Your verified review has been published.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit review.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComplaintSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await api.createComplaint({
        bookingId: complaintBookingId || undefined,
        subject: complaintSubject.trim(),
        description: complaintDescription.trim(),
      });
      setComplaintBookingId('');
      setComplaintSubject('');
      setComplaintDescription('');
      setNotice('Your issue has been logged for Admin review.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit complaint.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkAllRead() {
    try {
      await api.markAllNotificationsRead();
      await loadAll();
    } catch {
      // ignore
    }
  }

  async function handleMarkRead(id: string) {
    try {
      await api.markNotificationRead(id);
      await loadAll();
    } catch {
      // ignore
    }
  }

  return (
    <main className="max-w-[1200px] mx-auto px-6 py-10 space-y-8">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E9ED] pb-6">
        <div>
          <button
            type="button"
            onClick={onBackToMarket}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7E78] hover:underline mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Service Directory
          </button>
          <h1 className="font-display text-3xl font-bold text-[#0B2233] tracking-tight">
            Customer Dashboard
          </h1>
          <p className="text-sm text-[#4A6070] mt-1">
            Signed in as {user.name} · {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToMarket}
          className="px-4 py-2.5 text-sm font-semibold text-white bg-[#0D7E78] hover:bg-[#096560] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          Book New Service
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4A6070]">Active bookings</p>
          <p className="font-mono text-3xl font-semibold text-[#0B2233] mt-1 tabular-nums">
            {activeCount}
          </p>
        </div>
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4A6070]">Completed services</p>
          <p className="font-mono text-3xl font-semibold text-[#0B2233] mt-1 tabular-nums">
            {completedCount}
          </p>
        </div>
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4A6070]">Awaiting review</p>
          <p className="font-mono text-3xl font-semibold text-[#0D7E78] mt-1 tabular-nums">
            {awaitingReview}
          </p>
        </div>
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
          <p className="text-xs font-medium text-[#4A6070]">Unread updates</p>
          <p className="font-mono text-3xl font-semibold text-[#0B2233] mt-1 tabular-nums">
            {unreadCount}
          </p>
        </div>
      </div>

      {/* Feedback */}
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

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E9ED] rounded-lg w-fit">
        {(
          [
            { id: 'bookings', label: `Bookings (${bookings.length})` },
            { id: 'notifications', label: `Updates (${unreadCount} unread)` },
            { id: 'complaints', label: `Support & Complaints (${complaints.length})` },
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
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 bg-white border border-[#E2E9ED] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : tab === 'bookings' ? (
        <div className="space-y-5">
          {/* Status Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'Requested', 'Accepted', 'In Progress', 'Completed', 'Rejected', 'Cancelled'].map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-[#EBF5F4] text-[#0B2233] border-[#0D7E78]'
                      : 'bg-white text-[#4A6070] border-[#E2E9ED] hover:border-[#CBD6DC]'
                  }`}
                >
                  {st === 'all' ? 'All statuses' : st}
                </button>
              )
            )}
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-white border border-[#E2E9ED] rounded-xl p-10 text-center space-y-3">
              <Calendar className="w-8 h-8 text-[#0D7E78] mx-auto" strokeWidth={1.6} />
              <p className="font-display text-base font-bold text-[#0B2233]">
                No bookings in this view
              </p>
              <p className="text-sm text-[#4A6070]">
                Browse approved local providers to schedule your first appointment.
              </p>
              <button
                type="button"
                onClick={onBackToMarket}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2233] rounded-md"
              >
                Explore Services
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBookings.map((bkg) => {
                const expanded = expandedId === bkg.id;
                const canCancel = bkg.status === 'Requested' || bkg.status === 'Accepted';
                const canReview = bkg.status === 'Completed' && !bkg.hasReview;
                return (
                  <article
                    key={bkg.id}
                    className="bg-white border border-[#E2E9ED] rounded-xl overflow-hidden"
                  >
                    <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="font-mono text-xs font-semibold text-[#4A6070]">
                            {bkg.referenceCode}
                          </span>
                          <BookingStatusLabel status={bkg.status} />
                          <span className="text-xs text-[#4A6070]">{bkg.categoryName}</span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#0B2233]">
                          {bkg.serviceTitle}
                        </h3>
                        <p className="text-sm text-[#4A6070] tabular-nums">
                          {bkg.providerBusinessName} · {formatShortDate(bkg.date)} · {bkg.slotLabel}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <div className="text-left lg:text-right mr-2">
                          <p className="font-mono text-lg font-semibold text-[#0B2233] tabular-nums">
                            {formatCurrency(bkg.price)}
                          </p>
                          <p className="text-xs text-[#4A6070]">{bkg.paymentMethod}</p>
                        </div>

                        {canReview && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewBookingId(bkg.id);
                              setExpandedId(bkg.id);
                            }}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0D7E78] hover:bg-[#096560] rounded-md whitespace-nowrap"
                          >
                            Leave Review
                          </button>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => handleCancel(bkg)}
                            className="px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : bkg.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#0B2233] bg-[#F6F9FA] hover:bg-[#EBF5F4] border border-[#E2E9ED] rounded-md whitespace-nowrap"
                        >
                          {expanded ? 'Hide timeline' : 'Timeline'}
                          {expanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {expanded && (
                      <div className="px-5 pb-5 pt-4 border-t border-[#E2E9ED] bg-[#F6F9FA]/60 space-y-5">
                        <div className="grid sm:grid-cols-2 gap-4 text-sm">
                          <div>
                            <p className="text-xs text-[#4A6070]">Service address</p>
                            <p className="text-[#0B2233] font-medium mt-0.5">
                              {bkg.address} ({bkg.area})
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-[#4A6070]">Customer notes</p>
                            <p className="text-[#0B2233] mt-0.5">{bkg.notes || 'None provided'}</p>
                          </div>
                        </div>

                        <div>
                          <h4 className="text-xs font-bold text-[#0B2233] mb-3">
                            Status history ({bkg.statusHistory.length})
                          </h4>
                          <ol className="space-y-2.5">
                            {bkg.statusHistory.map((h, idx) => (
                              <li
                                key={`${bkg.id}-h-${idx}`}
                                className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 text-xs"
                              >
                                <span className="font-mono text-[#6B808F] tabular-nums shrink-0 w-32">
                                  {formatTimestamp(h.timestamp)}
                                </span>
                                <span className="font-semibold text-[#0B2233]">{h.status}</span>
                                <span className="text-[#4A6070]">
                                  by {h.actorName} ({h.actorRole})
                                  {h.note ? ` — ${h.note}` : ''}
                                </span>
                              </li>
                            ))}
                          </ol>
                        </div>

                        {/* One-review-per-completed-booking form */}
                        {reviewBookingId === bkg.id && canReview && (
                          <form
                            onSubmit={handleReviewSubmit}
                            className="pt-4 border-t border-[#E2E9ED] space-y-3"
                          >
                            <h4 className="font-display text-sm font-bold text-[#0B2233]">
                              Review {bkg.providerBusinessName}
                            </h4>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => setRating(star)}
                                  aria-label={`Rate ${star} stars`}
                                  className="p-1"
                                >
                                  <Star
                                    className={`w-5 h-5 ${
                                      star <= rating
                                        ? 'text-amber-500 fill-amber-500'
                                        : 'text-[#CBD6DC]'
                                    }`}
                                  />
                                </button>
                              ))}
                              <span className="text-xs font-mono text-[#4A6070] ml-2">
                                {rating}.0 / 5.0
                              </span>
                            </div>
                            <textarea
                              rows={2}
                              required
                              minLength={10}
                              value={comment}
                              onChange={(e) => setComment(e.target.value)}
                              placeholder="Share how punctual, tidy, and clear the technician was..."
                              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD6DC] rounded-md focus:border-[#0D7E78] focus:outline-none"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="submit"
                                disabled={submitting}
                                className="px-4 py-2 text-xs font-semibold text-white bg-[#0D7E78] hover:bg-[#096560] rounded-md disabled:opacity-60"
                              >
                                {submitting ? 'Submitting...' : 'Publish Review'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setReviewBookingId(null)}
                                className="px-3 py-2 text-xs font-semibold text-[#4A6070] hover:text-[#0B2233]"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === 'notifications' ? (
        <div className="bg-white border border-[#E2E9ED] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E9ED] flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0B2233] inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#0D7E78]" />
              In-app updates
            </h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-semibold text-[#0D7E78] hover:underline"
              >
                Mark all as read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="p-8 text-sm text-center text-[#4A6070]">No notifications yet.</p>
          ) : (
            <ul className="divide-y divide-[#E2E9ED]">
              {notifications.map((ntf) => (
                <li
                  key={ntf.id}
                  className={`px-5 py-4 flex items-start justify-between gap-4 ${
                    ntf.read ? 'bg-white' : 'bg-[#EBF5F4]/40'
                  }`}
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#0B2233]">{ntf.title}</p>
                    <p className="text-sm text-[#4A6070]">{ntf.message}</p>
                    <p className="text-xs font-mono text-[#6B808F] tabular-nums">
                      {formatTimestamp(ntf.createdAt)}
                    </p>
                  </div>
                  {!ntf.read && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(ntf.id)}
                      className="text-xs font-semibold text-[#0D7E78] hover:underline whitespace-nowrap shrink-0"
                    >
                      Mark read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleComplaintSubmit}
            className="lg:col-span-5 bg-white border border-[#E2E9ED] rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-[#0B2233] inline-flex items-center gap-2">
              <MessageSquareWarning className="w-4 h-4 text-[#0D7E78]" />
              Report an issue
            </h2>
            <div>
              <label htmlFor="cmp-bkg" className="block text-xs font-semibold text-[#0B2233] mb-1">
                Related booking (optional)
              </label>
              <select
                id="cmp-bkg"
                value={complaintBookingId}
                onChange={(e) => setComplaintBookingId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD6DC] rounded-md"
              >
                <option value="">General platform issue</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.referenceCode} — {b.serviceTitle}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cmp-subj" className="block text-xs font-semibold text-[#0B2233] mb-1">
                Subject
              </label>
              <input
                id="cmp-subj"
                type="text"
                required
                minLength={5}
                value={complaintSubject}
                onChange={(e) => setComplaintSubject(e.target.value)}
                placeholder="Short summary of the issue"
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD6DC] rounded-md"
              />
            </div>
            <div>
              <label htmlFor="cmp-desc" className="block text-xs font-semibold text-[#0B2233] mb-1">
                Details
              </label>
              <textarea
                id="cmp-desc"
                rows={4}
                required
                minLength={15}
                value={complaintDescription}
                onChange={(e) => setComplaintDescription(e.target.value)}
                placeholder="Describe what happened so an Admin can follow up..."
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD6DC] rounded-md resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#0B2233] hover:bg-[#0D7E78] rounded-md transition-colors"
            >
              {submitting ? 'Submitting...' : 'Submit Complaint'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E2E9ED] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E9ED]">
              <h2 className="font-display text-base font-bold text-[#0B2233]">
                Submitted complaints ({complaints.length})
              </h2>
            </div>
            {complaints.length === 0 ? (
              <p className="p-8 text-sm text-center text-[#4A6070]">
                You haven&apos;t submitted any complaints.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E9ED]">
                {complaints.map((cmp) => (
                  <div key={cmp.id} className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0B2233]">{cmp.subject}</span>
                      <ComplaintStatusLabel status={cmp.status} />
                    </div>
                    <p className="text-sm text-[#4A6070] leading-relaxed">{cmp.description}</p>
                    <p className="text-xs text-[#6B808F] tabular-nums">
                      {cmp.bookingRef ? `Booking ${cmp.bookingRef} · ` : ''}
                      {formatShortDate(cmp.createdAt)}
                    </p>
                    {cmp.resolutionNote && (
                      <p className="text-xs text-[#0B2233] bg-[#EBF5F4] border border-[#0D7E78]/20 rounded-md p-3 mt-2">
                        <strong className="font-semibold">Admin resolution:</strong>{' '}
                        {cmp.resolutionNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
