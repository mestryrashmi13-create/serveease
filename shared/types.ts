export type UserRole = 'customer' | 'provider' | 'admin';

export type AccountStatus = 'active' | 'suspended';

export type ProviderApprovalStatus = 'approved' | 'pending' | 'suspended';

export type BookingStatus =
  | 'Requested'
  | 'Accepted'
  | 'In Progress'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export type ComplaintStatus = 'Open' | 'In Review' | 'Resolved' | 'Dismissed';

export interface TimeSlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl?: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  status: AccountStatus;
  createdAt: string;
}

export interface ProviderProfile {
  id: string;
  userId: string;
  displayName: string;
  businessName: string;
  headline: string;
  bio: string;
  categories: string[];
  serviceAreas: string[];
  yearsExperience: number;
  baseVisitFee: number;
  approvalStatus: ProviderApprovalStatus;
  rating: number;
  reviewCount: number;
  completedJobs: number;
  availableDays: number[]; // 0=Sun..6=Sat
  availableSlotIds: string[];
  responseTimeLabel: string;
  avatarInitials: string;
  createdAt: string;
}

export interface ServiceListing {
  id: string;
  providerId: string;
  categoryId: string;
  title: string;
  description: string;
  price: number;
  durationMinutes: number;
  includedHighlights: string[];
  active: boolean;
  imageUrl?: string;
  createdAt: string;
}

export interface EnrichedService extends ServiceListing {
  categoryName: string;
  categorySlug: string;
  providerName: string;
  providerBusinessName: string;
  providerRating: number;
  providerReviewCount: number;
  providerAreas: string[];
  providerCompletedJobs: number;
  providerYearsExperience: number;
  providerResponseTime: string;
  providerInitials: string;
}

export interface BookingHistoryEntry {
  status: BookingStatus;
  actorRole: UserRole;
  actorName: string;
  timestamp: string;
  note?: string;
}

export interface Booking {
  id: string;
  referenceCode: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  providerId: string;
  providerName: string;
  providerBusinessName: string;
  serviceId: string;
  serviceTitle: string;
  categoryName: string;
  price: number;
  durationMinutes: number;
  paymentMethod: 'Pay after service';
  date: string; // YYYY-MM-DD
  slotId: string;
  slotLabel: string;
  address: string;
  area: string;
  notes: string;
  status: BookingStatus;
  hasReview: boolean;
  statusHistory: BookingHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  bookingId: string;
  providerId: string;
  customerId: string;
  customerName: string;
  serviceTitle: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  bookingId?: string;
  read: boolean;
  createdAt: string;
}

export interface Complaint {
  id: string;
  bookingId?: string;
  bookingRef?: string;
  filedByUserId: string;
  filedByName: string;
  filedByRole: UserRole;
  providerId?: string;
  providerName?: string;
  subject: string;
  description: string;
  status: ComplaintStatus;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SlotAvailabilityItem {
  slotId: string;
  label: string;
  startTime: string;
  endTime: string;
  status: 'available' | 'booked' | 'unavailable';
  pendingCount: number;
}

export interface AdminOverview {
  totalUsers: number;
  totalCustomers: number;
  totalProviders: number;
  pendingApprovals: number;
  totalBookings: number;
  activeBookings: number;
  completedBookings: number;
  openComplaints: number;
  completedValue: number;
  statusBreakdown: Record<BookingStatus, number>;
}

export const SERVICE_AREAS: readonly string[] = [
  'Indiranagar',
  'Koramangala',
  'Whitefield',
  'Jayanagar',
  'HSR Layout',
  'Bandra West',
  'Andheri East',
  'Powai',
];

export const FIXED_TIME_SLOTS: readonly TimeSlot[] = [
  { id: 'slot-09', label: '09:00 AM – 11:00 AM', startTime: '09:00', endTime: '11:00' },
  { id: 'slot-11', label: '11:30 AM – 01:30 PM', startTime: '11:30', endTime: '13:30' },
  { id: 'slot-14', label: '02:00 PM – 04:00 PM', startTime: '14:00', endTime: '16:00' },
  { id: 'slot-16', label: '04:30 PM – 06:30 PM', startTime: '16:30', endTime: '18:30' },
  { id: 'slot-18', label: '07:00 PM – 09:00 PM', startTime: '19:00', endTime: '21:00' },
];

export const BOOKING_TRANSITIONS: Record<
  BookingStatus,
  Array<{ to: BookingStatus; roles: UserRole[] }>
> = {
  Requested: [
    { to: 'Accepted', roles: ['provider'] },
    { to: 'Rejected', roles: ['provider'] },
    { to: 'Cancelled', roles: ['customer', 'admin'] },
  ],
  Accepted: [
    { to: 'In Progress', roles: ['provider'] },
    { to: 'Cancelled', roles: ['customer', 'provider', 'admin'] },
  ],
  'In Progress': [{ to: 'Completed', roles: ['provider'] }],
  Completed: [],
  Rejected: [],
  Cancelled: [],
};

export function canTransitionBooking(
  current: BookingStatus,
  next: BookingStatus,
  role: UserRole
): boolean {
  const allowed = BOOKING_TRANSITIONS[current] ?? [];
  return allowed.some((item) => item.to === next && item.roles.includes(role));
}

export function getAllowedNextStatuses(
  current: BookingStatus,
  role: UserRole
): BookingStatus[] {
  const allowed = BOOKING_TRANSITIONS[current] ?? [];
  return allowed.filter((item) => item.roles.includes(role)).map((item) => item.to);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
