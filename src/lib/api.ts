import type {
  AdminOverview,
  AppNotification,
  Booking,
  BookingStatus,
  Complaint,
  ComplaintStatus,
  EnrichedService,
  ProviderApprovalStatus,
  ProviderProfile,
  PublicUser,
  Review,
  ServiceCategory,
  ServiceListing,
  SlotAvailabilityItem,
  TimeSlot,
} from '../../shared/types';

// Keep JWT strictly in memory (never written to localStorage or sessionStorage).
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = { error: 'Unexpected response from server.' };
    }
  }

  if (!res.ok) {
    const message =
      typeof data.error === 'string' && data.error.trim().length > 0
        ? data.error
        : `Request failed (${res.status}).`;
    throw new ApiError(message, res.status);
  }

  return data as T;
}

export interface CategoryWithCount extends ServiceCategory {
  serviceCount: number;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
  providerProfile: ProviderProfile | null;
}

export interface ProviderDirectoryItem extends ProviderProfile {
  serviceCount: number;
  email?: string;
  phone?: string;
}

export const api = {
  // Public
  getCategories: () => request<{ categories: CategoryWithCount[]; areas: string[] }>('/api/categories'),
  getSlots: () => request<{ slots: TimeSlot[] }>('/api/slots'),
  getServices: (params: {
    q?: string;
    category?: string;
    area?: string;
    maxPrice?: number;
    minRating?: number;
    sort?: string;
    page?: number;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.category && params.category !== 'all') sp.set('category', params.category);
    if (params.area && params.area !== 'all') sp.set('area', params.area);
    if (params.maxPrice) sp.set('maxPrice', String(params.maxPrice));
    if (params.minRating) sp.set('minRating', String(params.minRating));
    if (params.sort) sp.set('sort', params.sort);
    if (params.page) sp.set('page', String(params.page));
    if (params.limit) sp.set('limit', String(params.limit));
    return request<{
      services: EnrichedService[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>(`/api/services?${sp.toString()}`);
  },
  getProviders: (params?: { q?: string; category?: string; area?: string }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.category && params.category !== 'all') sp.set('category', params.category);
    if (params?.area && params.area !== 'all') sp.set('area', params.area);
    return request<{ providers: ProviderDirectoryItem[] }>(`/api/providers?${sp.toString()}`);
  },
  getProviderDetail: (providerId: string) =>
    request<{ provider: ProviderProfile; services: EnrichedService[]; reviews: Review[] }>(
      `/api/providers/${encodeURIComponent(providerId)}`
    ),
  getProviderAvailability: (providerId: string, date: string) =>
    request<{ providerId: string; date: string; slots: SlotAvailabilityItem[] }>(
      `/api/providers/${encodeURIComponent(providerId)}/availability?date=${encodeURIComponent(date)}`
    ),

  // Auth
  getAuthStatus: () =>
    request<{ adminConfigured: boolean; envAdminConfigured: boolean }>('/api/auth/status'),
  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    role: 'customer' | 'provider';
    businessName?: string;
    primaryCategory?: string;
    serviceArea?: string;
  }) =>
    request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (email: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  setupAdmin: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: PublicUser }>('/api/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  demoSession: (role: 'customer' | 'provider') =>
    request<AuthResponse>('/api/auth/demo-session', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
  me: () =>
    request<{
      user: PublicUser;
      providerProfile: ProviderProfile | null;
      unreadNotifications: number;
    }>('/api/auth/me'),

  // Bookings
  createBooking: (payload: {
    serviceId: string;
    date: string;
    slotId: string;
    address: string;
    area: string;
    phone: string;
    notes: string;
  }) =>
    request<{ booking: Booking }>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getBookings: (params?: { status?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.status && params.status !== 'all') sp.set('status', params.status);
    if (params?.q) sp.set('q', params.q);
    return request<{ bookings: Booking[] }>(`/api/bookings?${sp.toString()}`);
  },
  updateBookingStatus: (bookingId: string, status: BookingStatus, note?: string) =>
    request<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    }),

  // Reviews
  createReview: (payload: { bookingId: string; rating: number; comment: string }) =>
    request<{ review: Review }>('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Notifications
  getNotifications: () =>
    request<{ notifications: AppNotification[]; unreadCount: number }>('/api/notifications'),
  markNotificationRead: (id: string) =>
    request<{ notification: AppNotification }>(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    }),
  markAllNotificationsRead: () =>
    request<{ ok: boolean }>('/api/notifications/read-all', { method: 'PATCH' }),

  // Complaints
  getComplaints: () => request<{ complaints: Complaint[] }>('/api/complaints'),
  createComplaint: (payload: { bookingId?: string; subject: string; description: string }) =>
    request<{ complaint: Complaint }>('/api/complaints', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Provider Management
  getProviderWorkspace: () =>
    request<{ provider: ProviderProfile; services: ServiceListing[]; reviews: Review[] }>(
      '/api/provider/profile'
    ),
  updateProviderProfile: (payload: {
    businessName: string;
    headline: string;
    bio: string;
    baseVisitFee: number;
    yearsExperience: number;
    serviceAreas: string[];
  }) =>
    request<{ provider: ProviderProfile }>('/api/provider/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateProviderAvailability: (payload: {
    availableDays: number[];
    availableSlotIds: string[];
  }) =>
    request<{ provider: ProviderProfile }>('/api/provider/availability', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  createProviderService: (payload: {
    title: string;
    description: string;
    categorySlug: string;
    price: number;
    durationMinutes: number;
    includedHighlights: string[];
  }) =>
    request<{ service: ServiceListing }>('/api/provider/services', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProviderService: (
    id: string,
    payload: { title?: string; description?: string; price?: number; active?: boolean }
  ) =>
    request<{ service: ServiceListing }>(`/api/provider/services/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteProviderService: (id: string) =>
    request<{ ok: boolean }>(`/api/provider/services/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Admin Console
  getAdminOverview: () => request<{ overview: AdminOverview }>('/api/admin/overview'),
  getAdminProviders: () => request<{ providers: ProviderDirectoryItem[] }>('/api/admin/providers'),
  updateProviderApproval: (id: string, status: ProviderApprovalStatus) =>
    request<{ provider: ProviderProfile }>(
      `/api/admin/providers/${encodeURIComponent(id)}/approval`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    ),
  getAdminUsers: () => request<{ users: PublicUser[] }>('/api/admin/users'),
  updateUserStatus: (id: string, status: 'active' | 'suspended') =>
    request<{ user: PublicUser }>(`/api/admin/users/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  createCategory: (payload: { name: string; description: string }) =>
    request<{ category: ServiceCategory }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteCategory: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  updateComplaintStatus: (id: string, status: ComplaintStatus, resolutionNote?: string) =>
    request<{ complaint: Complaint }>(`/api/admin/complaints/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, resolutionNote }),
    }),
};
