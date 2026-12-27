import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Check, Trash2, Plus } from 'lucide-react';
import type {
  AdminOverview,
  Booking,
  Complaint,
  ComplaintStatus,
  ProviderApprovalStatus,
  PublicUser,
} from '../../../shared/types';
import { formatCurrency } from '../../../shared/types';
import type { CategoryWithCount, ProviderDirectoryItem } from '../../lib/api';
import { api, ApiError } from '../../lib/api';
import {
  ApprovalStatusLabel,
  BookingStatusLabel,
  ComplaintStatusLabel,
  formatShortDate,
} from '../StatusText';

interface AdminDashboardProps {
  user: PublicUser;
  categories: CategoryWithCount[];
  onRefreshCategories: () => void;
  onBackToMarket: () => void;
}

type AdminTab = 'approvals' | 'bookings' | 'users' | 'categories' | 'complaints';

export function AdminDashboard({
  user,
  categories,
  onRefreshCategories,
  onBackToMarket,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('approvals');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [providers, setProviders] = useState<ProviderDirectoryItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, pr, bk, us, cm] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminProviders(),
        api.getBookings(),
        api.getAdminUsers(),
        api.getComplaints(),
      ]);
      setOverview(ov.overview);
      setProviders(pr.providers);
      setBookings(bk.bookings);
      setUsers(us.users);
      setComplaints(cm.complaints);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleProviderApproval(id: string, status: ProviderApprovalStatus) {
    setError(null);
    setNotice(null);
    try {
      await api.updateProviderApproval(id, status);
      setNotice(`Provider status updated to ${status}.`);
      await loadAll();
      onRefreshCategories();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update provider status.');
    }
  }

  async function handleUserStatus(id: string, status: 'active' | 'suspended') {
    setError(null);
    setNotice(null);
    try {
      await api.updateUserStatus(id, status);
      setNotice(`Account set to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update user status.');
    }
  }

  async function handleCancelBooking(bkg: Booking) {
    setError(null);
    setNotice(null);
    try {
      await api.updateBookingStatus(bkg.id, 'Cancelled', 'Cancelled by administrator.');
      setNotice(`Booking ${bkg.referenceCode} cancelled.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not cancel booking.');
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await api.createCategory({ name: newCatName.trim(), description: newCatDesc.trim() });
      setNewCatName('');
      setNewCatDesc('');
      setNotice('New service category created.');
      onRefreshCategories();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create category.');
    }
  }

  async function handleDeleteCategory(id: string) {
    setError(null);
    setNotice(null);
    try {
      await api.deleteCategory(id);
      setNotice('Category removed.');
      onRefreshCategories();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove category.');
    }
  }

  async function handleResolveComplaint(id: string, status: ComplaintStatus) {
    setError(null);
    setNotice(null);
    try {
      await api.updateComplaintStatus(id, status, resolutionDrafts[id]?.trim() || undefined);
      setNotice(`Complaint marked as ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update complaint.');
    }
  }

  const maxStatusCount = overview
    ? Math.max(1, ...Object.values(overview.statusBreakdown))
    : 1;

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
            Back to marketplace
          </button>
          <h1 className="font-display text-3xl font-bold text-[#0B2233] tracking-tight">
            Admin Console
          </h1>
          <p className="text-sm text-[#4A6070] mt-1">
            Signed in as {user.name} · Oversee providers, users, categories, bookings & complaints
          </p>
        </div>
      </div>

      {/* KPI Grid */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
            <p className="text-xs font-medium text-[#4A6070]">Total users</p>
            <p className="font-mono text-2xl font-semibold text-[#0B2233] mt-1 tabular-nums">
              {overview.totalUsers}
            </p>
          </div>
          <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
            <p className="text-xs font-medium text-[#4A6070]">Pending approvals</p>
            <p className="font-mono text-2xl font-semibold text-amber-700 mt-1 tabular-nums">
              {overview.pendingApprovals}
            </p>
          </div>
          <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
            <p className="text-xs font-medium text-[#4A6070]">Active bookings</p>
            <p className="font-mono text-2xl font-semibold text-[#0D7E78] mt-1 tabular-nums">
              {overview.activeBookings}
            </p>
          </div>
          <div className="bg-white border border-[#E2E9ED] rounded-xl p-5">
            <p className="text-xs font-medium text-[#4A6070]">Open complaints</p>
            <p className="font-mono text-2xl font-semibold text-rose-700 mt-1 tabular-nums">
              {overview.openComplaints}
            </p>
          </div>
          <div className="bg-white border border-[#E2E9ED] rounded-xl p-5 col-span-2 lg:col-span-1">
            <p className="text-xs font-medium text-[#4A6070]">Completed value</p>
            <p className="font-mono text-2xl font-semibold text-[#0B2233] mt-1 tabular-nums">
              {formatCurrency(overview.completedValue)}
            </p>
          </div>
        </div>
      )}

      {/* Lifecycle Breakdown */}
      {overview && (
        <div className="bg-white border border-[#E2E9ED] rounded-xl p-5 space-y-3">
          <h2 className="font-display text-sm font-bold text-[#0B2233]">
            Booking lifecycle distribution
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2.5">
            {(Object.entries(overview.statusBreakdown) as Array<[string, number]>).map(
              ([label, count]) => (
                <div key={label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#4A6070]">{label}</span>
                    <span className="font-mono font-semibold text-[#0B2233] tabular-nums">
                      {count}
                    </span>
                  </div>
                  <div className="h-2 bg-[#F6F9FA] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0D7E78] rounded-full transition-all"
                      style={{ width: `${Math.round((count / maxStatusCount) * 100)}%` }}
                    />
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}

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
            { id: 'approvals', label: `Providers (${providers.length})` },
            { id: 'bookings', label: `Bookings (${bookings.length})` },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'categories', label: `Categories (${categories.length})` },
            { id: 'complaints', label: `Complaints (${complaints.length})` },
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
      ) : tab === 'approvals' ? (
        <div className="bg-white border border-[#E2E9ED] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[700px]">
            <thead className="bg-[#F6F9FA] text-xs font-semibold text-[#4A6070] border-b border-[#E2E9ED]">
              <tr>
                <th className="py-3 px-5">Business / Provider</th>
                <th className="py-3 px-4">Categories</th>
                <th className="py-3 px-4">Areas</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E9ED]">
              {providers.map((p) => (
                <tr key={p.id} className="hover:bg-[#F6F9FA]/60">
                  <td className="py-3.5 px-5">
                    <p className="font-semibold text-[#0B2233]">{p.businessName}</p>
                    <p className="text-xs text-[#4A6070]">
                      {p.displayName} · {p.email}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#4A6070] capitalize">
                    {p.categories.join(', ')}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#4A6070]">
                    {p.serviceAreas.slice(0, 2).join(', ')}
                  </td>
                  <td className="py-3.5 px-4">
                    <ApprovalStatusLabel status={p.approvalStatus} />
                  </td>
                  <td className="py-3.5 px-5 text-right space-x-2 whitespace-nowrap">
                    {p.approvalStatus !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleProviderApproval(p.id, 'approved')}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0D7E78] hover:bg-[#096560] rounded-md"
                      >
                        Approve
                      </button>
                    )}
                    {p.approvalStatus !== 'suspended' && (
                      <button
                        type="button"
                        onClick={() => handleProviderApproval(p.id, 'suspended')}
                        className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md"
                      >
                        Suspend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'bookings' ? (
        <div className="bg-white border border-[#E2E9ED] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[760px]">
            <thead className="bg-[#F6F9FA] text-xs font-semibold text-[#4A6070] border-b border-[#E2E9ED]">
              <tr>
                <th className="py-3 px-5">Ref</th>
                <th className="py-3 px-4">Service & Parties</th>
                <th className="py-3 px-4">Date & Slot</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E9ED]">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-[#F6F9FA]/60">
                  <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#0B2233]">
                    {b.referenceCode}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-[#0B2233]">{b.serviceTitle}</p>
                    <p className="text-xs text-[#4A6070]">
                      {b.customerName} → {b.providerBusinessName}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#4A6070] tabular-nums whitespace-nowrap">
                    {formatShortDate(b.date)}
                    <br />
                    {b.slotLabel}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#0B2233] tabular-nums">
                    {formatCurrency(b.price)}
                  </td>
                  <td className="py-3.5 px-4">
                    <BookingStatusLabel status={b.status} />
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    {(b.status === 'Requested' || b.status === 'Accepted') && (
                      <button
                        type="button"
                        onClick={() => handleCancelBooking(b)}
                        className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-md whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'users' ? (
        <div className="bg-white border border-[#E2E9ED] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[650px]">
            <thead className="bg-[#F6F9FA] text-xs font-semibold text-[#4A6070] border-b border-[#E2E9ED]">
              <tr>
                <th className="py-3 px-5">User</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E9ED]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#F6F9FA]/60">
                  <td className="py-3.5 px-5">
                    <p className="font-semibold text-[#0B2233]">{u.name}</p>
                    <p className="text-xs text-[#4A6070]">{u.email}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold text-[#4A6070] capitalize">
                    {u.role}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#4A6070] tabular-nums">
                    {formatShortDate(u.createdAt)}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold capitalize">
                    <span className={u.status === 'active' ? 'text-emerald-700' : 'text-rose-700'}>
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')
                        }
                        className="px-3 py-1.5 text-xs font-semibold text-[#0B2233] bg-[#F6F9FA] border border-[#CBD6DC] rounded-md"
                      >
                        {u.status === 'active' ? 'Suspend' : 'Restore'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'categories' ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddCategory}
            className="lg:col-span-5 bg-white border border-[#E2E9ED] rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-[#0B2233] inline-flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#0D7E78]" />
              Add category
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#0B2233] mb-1">Name</label>
              <input
                type="text"
                required
                minLength={3}
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Carpentry"
                className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B2233] mb-1">Description</label>
              <textarea
                rows={3}
                required
                minLength={10}
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Doors, cabinets, locks, and custom shelving repairs."
                className="w-full px-3 py-2 text-sm border border-[#CBD6DC] rounded-md resize-none"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#0D7E78] hover:bg-[#096560] rounded-md"
            >
              Create Category
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E2E9ED] rounded-xl divide-y divide-[#E2E9ED]">
            {categories.map((c) => (
              <div key={c.id} className="p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-[#0B2233] text-sm">
                    {c.name}{' '}
                    <span className="font-mono text-xs text-[#6B808F] font-normal ml-1 tabular-nums">
                      ({c.serviceCount} services)
                    </span>
                  </p>
                  <p className="text-xs text-[#4A6070] mt-0.5">{c.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(c.id)}
                  aria-label={`Delete ${c.name}`}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {complaints.length === 0 ? (
            <div className="bg-white border border-[#E2E9ED] rounded-xl p-8 text-center text-sm text-[#4A6070]">
              No complaints submitted.
            </div>
          ) : (
            complaints.map((cmp) => (
              <article
                key={cmp.id}
                className="bg-white border border-[#E2E9ED] rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0B2233]">
                      {cmp.subject}
                    </h3>
                    <p className="text-xs text-[#4A6070] mt-0.5 tabular-nums">
                      Filed by {cmp.filedByName} ({cmp.filedByRole})
                      {cmp.bookingRef ? ` · Booking ${cmp.bookingRef}` : ''}
                      {cmp.providerName ? ` · ${cmp.providerName}` : ''} ·{' '}
                      {formatShortDate(cmp.createdAt)}
                    </p>
                  </div>
                  <ComplaintStatusLabel status={cmp.status} />
                </div>
                <p className="text-sm text-[#4A6070] leading-relaxed">{cmp.description}</p>
                {cmp.resolutionNote && (
                  <p className="text-xs text-[#0B2233] bg-[#EBF5F4] rounded-md p-3">
                    <strong>Current note:</strong> {cmp.resolutionNote}
                  </p>
                )}
                <div className="pt-2 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={resolutionDrafts[cmp.id] ?? ''}
                    onChange={(e) =>
                      setResolutionDrafts((prev) => ({ ...prev, [cmp.id]: e.target.value }))
                    }
                    placeholder="Add resolution note sent to user..."
                    className="flex-1 px-3 py-2 text-xs bg-[#F6F9FA] border border-[#CBD6DC] rounded-md"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveComplaint(cmp.id, 'In Review')}
                      className="px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-md"
                    >
                      In Review
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveComplaint(cmp.id, 'Resolved')}
                      className="px-3 py-2 text-xs font-semibold text-white bg-[#0D7E78] rounded-md"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveComplaint(cmp.id, 'Dismissed')}
                      className="px-3 py-2 text-xs font-semibold text-[#4A6070] bg-white border border-[#CBD6DC] rounded-md"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </main>
  );
}
