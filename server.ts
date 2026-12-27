import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminOverview,
  BookingStatus,
  ComplaintStatus,
  EnrichedService,
  ProviderApprovalStatus,
  ProviderProfile,
  ServiceListing,
  SlotAvailabilityItem,
  UserRole,
} from './shared/types.ts';
import {
  canTransitionBooking,
  FIXED_TIME_SLOTS,
  SERVICE_AREAS,
} from './shared/types.ts';
import {
  hashPassword,
  requireAuth,
  requireRole,
  signToken,
  timingSafeEqualString,
  verifyPassword,
} from './server/auth.ts';
import type { AuthenticatedRequest } from './server/auth.ts';
import {
  addNotification,
  CATEGORY_IMAGES,
  db,
  newId,
  persist,
  toPublicUser,
  withLock,
} from './server/store.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

// Security headers suitable for AI Studio iframe hosting
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function isValidDateStr(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime());
}

function hasEnvAdminPasscode(): boolean {
  return typeof process.env.ADMIN_PASSCODE === 'string' && process.env.ADMIN_PASSCODE.trim().length > 0;
}

function isAdminSetupLocked(): boolean {
  return hasEnvAdminPasscode() || db.users.some((u) => u.role === 'admin');
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SE';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function enrichService(service: ServiceListing): EnrichedService | null {
  const provider = db.providers.find((p) => p.id === service.providerId);
  if (!provider || provider.approvalStatus !== 'approved') return null;
  const category = db.categories.find((c) => c.id === service.categoryId);
  return {
    ...service,
    categoryName: category?.name ?? 'General',
    categorySlug: category?.slug ?? 'general',
    providerName: provider.displayName,
    providerBusinessName: provider.businessName,
    providerRating: provider.rating,
    providerReviewCount: provider.reviewCount,
    providerAreas: provider.serviceAreas,
    providerCompletedJobs: provider.completedJobs,
    providerYearsExperience: provider.yearsExperience,
    providerResponseTime: provider.responseTimeLabel,
    providerInitials: provider.avatarInitials,
  };
}

function recalculateProviderRating(providerId: string): void {
  const provider = db.providers.find((p) => p.id === providerId);
  if (!provider) return;
  const matching = db.reviews.filter((r) => r.providerId === providerId);
  provider.reviewCount = matching.length;
  if (matching.length === 0) {
    provider.rating = 0;
  } else {
    const sum = matching.reduce((acc, r) => acc + r.rating, 0);
    provider.rating = Math.round((sum / matching.length) * 10) / 10;
  }
}

// ---------------------------------------------------------------------------
// Health & Public Reference
// ---------------------------------------------------------------------------

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'ServeEase API' });
});

app.get('/api/categories', (_req: Request, res: Response) => {
  const withCounts = db.categories.map((cat) => {
    const serviceCount = db.services.filter(
      (s) =>
        s.active &&
        s.categoryId === cat.id &&
        db.providers.some((p) => p.id === s.providerId && p.approvalStatus === 'approved')
    ).length;
    return { ...cat, serviceCount };
  });
  res.json({ categories: withCounts, areas: SERVICE_AREAS });
});

app.get('/api/slots', (_req: Request, res: Response) => {
  res.json({ slots: FIXED_TIME_SLOTS });
});

// ---------------------------------------------------------------------------
// Authentication & First-Run Admin Claim
// ---------------------------------------------------------------------------

app.get('/api/auth/status', (_req: Request, res: Response) => {
  res.json({
    adminConfigured: isAdminSetupLocked(),
    envAdminConfigured: hasEnvAdminPasscode(),
  });
});

app.post('/api/auth/register', async (req: Request, res: Response) => {
  const name = cleanStr(req.body?.name, 80);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const phone = cleanStr(req.body?.phone, 32) || '+91 98000 00000';
  const rawRole = cleanStr(req.body?.role, 20);
  const role: UserRole = rawRole === 'provider' ? 'provider' : 'customer';

  if (rawRole === 'admin') {
    res.status(403).json({ error: 'Admin accounts cannot be self-registered here.' });
    return;
  }
  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    return;
  }

  try {
    const result = await withLock(() => {
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        return { error: 'An account with this email already exists.', status: 409 as const };
      }

      const userId = newId('usr');
      const user = {
        id: userId,
        name,
        email,
        role,
        phone,
        passwordHash: hashPassword(password),
        status: 'active' as const,
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);

      let providerProfile: ProviderProfile | null = null;
      if (role === 'provider') {
        const businessName = cleanStr(req.body?.businessName, 100) || `${name} Services`;
        const primaryCategory = cleanStr(req.body?.primaryCategory, 40) || 'electrical';
        const validSlug = db.categories.some((c) => c.slug === primaryCategory)
          ? primaryCategory
          : db.categories[0]?.slug ?? 'electrical';
        const area = cleanStr(req.body?.serviceArea, 60);
        const serviceAreas = area ? [area] : ['Indiranagar', 'Koramangala'];

        providerProfile = {
          id: newId('prov'),
          userId,
          displayName: name,
          businessName,
          headline: `Independent ${validSlug} specialist`,
          bio: 'New service provider on ServeEase. Profile is awaiting admin approval before appearing in public search.',
          categories: [validSlug],
          serviceAreas,
          yearsExperience: 2,
          baseVisitFee: 249,
          approvalStatus: 'pending',
          rating: 0,
          reviewCount: 0,
          completedJobs: 0,
          availableDays: [1, 2, 3, 4, 5, 6],
          availableSlotIds: FIXED_TIME_SLOTS.map((s) => s.id),
          responseTimeLabel: 'Pending review',
          avatarInitials: makeInitials(name),
          createdAt: new Date().toISOString(),
        };
        db.providers.push(providerProfile);

        addNotification(
          userId,
          'Provider application submitted',
          'Your profile is pending Admin review. You can configure your services and slots right away.'
        );
      } else {
        addNotification(
          userId,
          'Welcome to ServeEase',
          'Browse local electricians, plumbers, cleaners, and appliance technicians to book a fixed slot.'
        );
      }

      persist();
      const token = signToken({ sub: user.id, role: user.role, email: user.email, name: user.name });
      return { token, user: toPublicUser(user), providerProfile, status: 201 as const };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({
      token: result.token,
      user: result.user,
      providerProfile: result.providerProfile,
    });
  } catch {
    res.status(500).json({ error: 'Could not create account. Please try again.' });
  }
});

app.post('/api/auth/admin-setup', async (req: Request, res: Response) => {
  if (hasEnvAdminPasscode()) {
    res.status(409).json({
      error: 'Admin access is already configured via server environment settings.',
    });
    return;
  }

  const name = cleanStr(req.body?.name, 80) || 'Platform Admin';
  const email = cleanStr(req.body?.email, 160).toLowerCase() || 'admin@serveease.local';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid admin email address.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters long.' });
    return;
  }

  const result = await withLock(() => {
    if (isAdminSetupLocked()) {
      return { error: 'Admin account has already been claimed. Please sign in.', status: 409 as const };
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return { error: 'That email is already registered to another account.', status: 409 as const };
    }

    const adminUser = {
      id: newId('usr-admin'),
      name,
      email,
      role: 'admin' as const,
      phone: '+91 98000 10001',
      passwordHash: hashPassword(password),
      status: 'active' as const,
      createdAt: new Date().toISOString(),
    };
    db.users.push(adminUser);
    db.adminConfigured = true;
    persist();

    const token = signToken({
      sub: adminUser.id,
      role: adminUser.role,
      email: adminUser.email,
      name: adminUser.name,
    });
    return { token, user: toPublicUser(adminUser), status: 201 as const };
  });

  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json({ token: result.token, user: result.user });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  // Env-configured ADMIN_PASSCODE overrides any claimed admin fallback hash
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && (email === 'admin@serveease.local' || email === 'admin')) {
    if (!timingSafeEqualString(password, envPasscode)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    const existingAdmin = db.users.find((u) => u.role === 'admin');
    const id = existingAdmin?.id ?? 'usr-admin-env';
    const name = existingAdmin?.name ?? 'Platform Admin';
    const resolvedEmail = existingAdmin?.email ?? 'admin@serveease.local';
    const token = signToken({ sub: id, role: 'admin', email: resolvedEmail, name });
    res.json({
      token,
      user: {
        id,
        name,
        email: resolvedEmail,
        role: 'admin' as const,
        phone: existingAdmin?.phone ?? '+91 98000 10001',
        status: 'active' as const,
        createdAt: existingAdmin?.createdAt ?? new Date().toISOString(),
      },
      providerProfile: null,
    });
    return;
  }

  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    return;
  }

  const token = signToken({ sub: user.id, role: user.role, email: user.email, name: user.name });
  const providerProfile =
    user.role === 'provider' ? db.providers.find((p) => p.userId === user.id) ?? null : null;

  res.json({
    token,
    user: toPublicUser(user),
    providerProfile,
  });
});

// Sandbox convenience strictly for non-admin sample Customer and Provider profiles.
// Admin access always requires ADMIN_PASSCODE or the claimed first-run Admin password.
app.post('/api/auth/demo-session', (req: Request, res: Response) => {
  const role = cleanStr(req.body?.role, 20);
  if (role !== 'customer' && role !== 'provider') {
    res.status(403).json({ error: 'Instant demo sign-in is only available for Customer and Provider roles.' });
    return;
  }

  const targetId = role === 'customer' ? 'usr-cust-1' : 'usr-prov-1';
  const user = db.users.find((u) => u.id === targetId && u.role === role);
  if (!user) {
    res.status(404).json({ error: 'Sample profile not found.' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'This sample account is currently suspended.' });
    return;
  }

  const token = signToken({ sub: user.id, role: user.role, email: user.email, name: user.name });
  const providerProfile =
    role === 'provider' ? db.providers.find((p) => p.userId === user.id) ?? null : null;

  res.json({
    token,
    user: toPublicUser(user),
    providerProfile,
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  if (auth.sub === 'usr-admin-env' && auth.role === 'admin') {
    res.json({
      user: {
        id: auth.sub,
        name: auth.name,
        email: auth.email,
        role: 'admin',
        phone: '+91 98000 10001',
        status: 'active',
        createdAt: new Date().toISOString(),
      },
      providerProfile: null,
      unreadNotifications: db.notifications.filter((n) => n.userId === auth.sub && !n.read).length,
    });
    return;
  }

  const user = db.users.find((u) => u.id === auth.sub);
  if (!user) {
    res.status(404).json({ error: 'Account no longer exists.' });
    return;
  }
  const providerProfile =
    user.role === 'provider' ? db.providers.find((p) => p.userId === user.id) ?? null : null;
  const unreadNotifications = db.notifications.filter((n) => n.userId === user.id && !n.read).length;

  res.json({
    user: toPublicUser(user),
    providerProfile,
    unreadNotifications,
  });
});

// ---------------------------------------------------------------------------
// Public Discovery: Services, Providers & Slot Availability
// ---------------------------------------------------------------------------

app.get('/api/services', (req: Request, res: Response) => {
  const q = cleanStr(req.query.q, 100).toLowerCase();
  const category = cleanStr(req.query.category, 40).toLowerCase();
  const area = cleanStr(req.query.area, 60).toLowerCase();
  const minRating = Number(req.query.minRating) || 0;
  const maxPrice = Number(req.query.maxPrice) || 0;
  const sort = cleanStr(req.query.sort, 30) || 'recommended';
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 6));

  let list = db.services
    .filter((s) => s.active)
    .map(enrichService)
    .filter((s): s is EnrichedService => s !== null);

  if (q) {
    list = list.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.categoryName.toLowerCase().includes(q) ||
        s.providerBusinessName.toLowerCase().includes(q) ||
        s.providerName.toLowerCase().includes(q) ||
        s.providerAreas.some((a) => a.toLowerCase().includes(q))
    );
  }
  if (category && category !== 'all') {
    list = list.filter((s) => s.categorySlug === category);
  }
  if (area && area !== 'all') {
    list = list.filter((s) => s.providerAreas.some((a) => a.toLowerCase() === area));
  }
  if (minRating > 0) {
    list = list.filter((s) => s.providerRating >= minRating);
  }
  if (maxPrice > 0) {
    list = list.filter((s) => s.price <= maxPrice);
  }

  if (sort === 'price-asc') {
    list.sort((a, b) => a.price - b.price);
  } else if (sort === 'price-desc') {
    list.sort((a, b) => b.price - a.price);
  } else if (sort === 'rating') {
    list.sort((a, b) => b.providerRating - a.providerRating || b.providerCompletedJobs - a.providerCompletedJobs);
  } else {
    list.sort((a, b) => b.providerCompletedJobs - a.providerCompletedJobs);
  }

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const items = list.slice((safePage - 1) * limit, safePage * limit);

  res.json({
    services: items,
    pagination: { page: safePage, limit, total, totalPages },
  });
});

app.get('/api/providers', (req: Request, res: Response) => {
  const q = cleanStr(req.query.q, 100).toLowerCase();
  const category = cleanStr(req.query.category, 40).toLowerCase();
  const area = cleanStr(req.query.area, 60).toLowerCase();

  let list = db.providers.filter((p) => p.approvalStatus === 'approved');
  if (q) {
    list = list.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.businessName.toLowerCase().includes(q) ||
        p.headline.toLowerCase().includes(q) ||
        p.serviceAreas.some((a) => a.toLowerCase().includes(q))
    );
  }
  if (category && category !== 'all') {
    list = list.filter((p) => p.categories.includes(category));
  }
  if (area && area !== 'all') {
    list = list.filter((p) => p.serviceAreas.some((a) => a.toLowerCase() === area));
  }

  res.json({
    providers: list.map((p) => ({
      ...p,
      serviceCount: db.services.filter((s) => s.providerId === p.id && s.active).length,
    })),
  });
});

app.get('/api/providers/:id', (req: Request, res: Response) => {
  const provider = db.providers.find(
    (p) => p.id === req.params.id && p.approvalStatus === 'approved'
  );
  if (!provider) {
    res.status(404).json({ error: 'Provider not found or not yet approved.' });
    return;
  }
  const services = db.services
    .filter((s) => s.providerId === provider.id && s.active)
    .map(enrichService)
    .filter((s): s is EnrichedService => s !== null);
  const reviews = db.reviews
    .filter((r) => r.providerId === provider.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({ provider, services, reviews });
});

app.get('/api/providers/:id/availability', (req: Request, res: Response) => {
  const provider = db.providers.find(
    (p) => p.id === req.params.id && p.approvalStatus === 'approved'
  );
  if (!provider) {
    res.status(404).json({ error: 'Provider not found.' });
    return;
  }
  const date = cleanStr(req.query.date, 10);
  if (!isValidDateStr(date)) {
    res.status(400).json({ error: 'Please pass a valid date in YYYY-MM-DD format.' });
    return;
  }

  const dayOfWeek = new Date(`${date}T12:00:00Z`).getUTCDay();
  const isWorkingDay = provider.availableDays.includes(dayOfWeek);

  const slots: SlotAvailabilityItem[] = FIXED_TIME_SLOTS.map((slot) => {
    const providerEnablesSlot = isWorkingDay && provider.availableSlotIds.includes(slot.id);
    const hasConfirmedBooking = db.bookings.some(
      (b) =>
        b.providerId === provider.id &&
        b.date === date &&
        b.slotId === slot.id &&
        (b.status === 'Accepted' || b.status === 'In Progress')
    );
    const pendingCount = db.bookings.filter(
      (b) =>
        b.providerId === provider.id &&
        b.date === date &&
        b.slotId === slot.id &&
        b.status === 'Requested'
    ).length;

    let status: SlotAvailabilityItem['status'] = 'available';
    if (!providerEnablesSlot) status = 'unavailable';
    else if (hasConfirmedBooking) status = 'booked';

    return {
      slotId: slot.id,
      label: slot.label,
      startTime: slot.startTime,
      endTime: slot.endTime,
      status,
      pendingCount,
    };
  });

  res.json({ providerId: provider.id, date, slots });
});

// ---------------------------------------------------------------------------
// Bookings & Concurrency-Safe Lifecycle Engine
// ---------------------------------------------------------------------------

app.post('/api/bookings', requireAuth, requireRole('customer'), async (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const serviceId = cleanStr(req.body?.serviceId, 60);
  const date = cleanStr(req.body?.date, 10);
  const slotId = cleanStr(req.body?.slotId, 40);
  const address = cleanStr(req.body?.address, 220);
  const area = cleanStr(req.body?.area, 60);
  const notes = cleanStr(req.body?.notes, 500);
  const phone = cleanStr(req.body?.phone, 32);

  if (!serviceId || !isValidDateStr(date) || !slotId) {
    res.status(400).json({ error: 'Service, date, and appointment slot are required.' });
    return;
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  if (date < todayStr) {
    res.status(400).json({ error: 'Please select today or a future appointment date.' });
    return;
  }
  if (address.length < 6) {
    res.status(400).json({ error: 'Please enter a complete service address.' });
    return;
  }
  const slot = FIXED_TIME_SLOTS.find((s) => s.id === slotId);
  if (!slot) {
    res.status(400).json({ error: 'Invalid appointment slot selected.' });
    return;
  }

  const result = await withLock(() => {
    const customer = db.users.find((u) => u.id === auth.sub);
    if (!customer || customer.status !== 'active') {
      return { error: 'Account is not active.', status: 403 as const };
    }

    const service = db.services.find((s) => s.id === serviceId && s.active);
    if (!service) {
      return { error: 'Selected service is no longer available.', status: 404 as const };
    }
    const provider = db.providers.find(
      (p) => p.id === service.providerId && p.approvalStatus === 'approved'
    );
    if (!provider) {
      return { error: 'This provider is not currently accepting bookings.', status: 409 as const };
    }

    const dayOfWeek = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (!provider.availableDays.includes(dayOfWeek) || !provider.availableSlotIds.includes(slot.id)) {
      return { error: 'This provider is unavailable during the selected slot.', status: 409 as const };
    }

    const conflict = db.bookings.some(
      (b) =>
        b.providerId === provider.id &&
        b.date === date &&
        b.slotId === slot.id &&
        (b.status === 'Accepted' || b.status === 'In Progress')
    );
    if (conflict) {
      return {
        error: 'This slot was just confirmed for another booking. Please pick another time slot.',
        status: 409 as const,
      };
    }

    const duplicateRequest = db.bookings.some(
      (b) =>
        b.customerId === customer.id &&
        b.providerId === provider.id &&
        b.date === date &&
        b.slotId === slot.id &&
        b.status === 'Requested'
    );
    if (duplicateRequest) {
      return {
        error: 'You already have a pending request with this provider for this slot.',
        status: 409 as const,
      };
    }

    const category = db.categories.find((c) => c.id === service.categoryId);
    const refNumber = 2050 + db.bookings.length + 1;
    const now = new Date().toISOString();
    const booking = {
      id: newId('bkg'),
      referenceCode: `SE-${refNumber}`,
      customerId: customer.id,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: phone || customer.phone,
      providerId: provider.id,
      providerName: provider.displayName,
      providerBusinessName: provider.businessName,
      serviceId: service.id,
      serviceTitle: service.title,
      categoryName: category?.name ?? 'General',
      price: service.price,
      durationMinutes: service.durationMinutes,
      paymentMethod: 'Pay after service' as const,
      date,
      slotId: slot.id,
      slotLabel: slot.label,
      address,
      area: area || provider.serviceAreas[0] || 'Local Area',
      notes,
      status: 'Requested' as const,
      hasReview: false,
      statusHistory: [
        {
          status: 'Requested' as const,
          actorRole: 'customer' as const,
          actorName: customer.name,
          timestamp: now,
          note: 'Booking request submitted (Pay after service).',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    db.bookings.unshift(booking);
    addNotification(
      provider.userId,
      `New booking request · ${booking.referenceCode}`,
      `${customer.name} requested ${service.title} on ${date} (${slot.label}).`,
      booking.id
    );
    addNotification(
      customer.id,
      `Request sent · ${booking.referenceCode}`,
      `Waiting for ${provider.businessName} to confirm your ${slot.label} slot on ${date}.`,
      booking.id
    );
    persist();
    return { booking, status: 201 as const };
  });

  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json({ booking: result.booking });
});

app.get('/api/bookings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const statusFilter = cleanStr(req.query.status, 30);
  const q = cleanStr(req.query.q, 80).toLowerCase();

  let list = [...db.bookings];
  if (auth.role === 'customer') {
    list = list.filter((b) => b.customerId === auth.sub);
  } else if (auth.role === 'provider') {
    const provider = db.providers.find((p) => p.userId === auth.sub);
    if (!provider) {
      res.json({ bookings: [] });
      return;
    }
    list = list.filter((b) => b.providerId === provider.id);
  }

  if (statusFilter && statusFilter !== 'all') {
    list = list.filter((b) => b.status === statusFilter);
  }
  if (q) {
    list = list.filter(
      (b) =>
        b.referenceCode.toLowerCase().includes(q) ||
        b.serviceTitle.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.providerBusinessName.toLowerCase().includes(q) ||
        b.area.toLowerCase().includes(q)
    );
  }

  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ bookings: list });
});

app.get('/api/bookings/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }
  const provider = db.providers.find((p) => p.userId === auth.sub);
  const isOwner =
    auth.role === 'admin' ||
    booking.customerId === auth.sub ||
    (provider && booking.providerId === provider.id);
  if (!isOwner) {
    res.status(403).json({ error: 'You do not have access to this booking.' });
    return;
  }
  const review = db.reviews.find((r) => r.bookingId === booking.id) ?? null;
  res.json({ booking, review });
});

app.patch('/api/bookings/:id/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const nextStatus = cleanStr(req.body?.status, 30) as BookingStatus;
  const note = cleanStr(req.body?.note, 280);

  const validStatuses: BookingStatus[] = [
    'Requested',
    'Accepted',
    'In Progress',
    'Completed',
    'Rejected',
    'Cancelled',
  ];
  if (!validStatuses.includes(nextStatus)) {
    res.status(400).json({ error: 'Invalid booking status value.' });
    return;
  }

  const result = await withLock(() => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      return { error: 'Booking not found.', status: 404 as const };
    }

    const provider = db.providers.find((p) => p.userId === auth.sub);
    const isCustomerOwner = auth.role === 'customer' && booking.customerId === auth.sub;
    const isProviderOwner = auth.role === 'provider' && provider?.id === booking.providerId;
    const isAdmin = auth.role === 'admin';

    if (!isCustomerOwner && !isProviderOwner && !isAdmin) {
      return { error: 'You are not authorized to update this booking.', status: 403 as const };
    }

    if (!canTransitionBooking(booking.status, nextStatus, auth.role)) {
      return {
        error: `Cannot change booking from "${booking.status}" to "${nextStatus}" as ${auth.role}.`,
        status: 400 as const,
      };
    }

    // Critical concurrency-safe check: block overlapping Accepted / In Progress bookings
    if (nextStatus === 'Accepted') {
      const overlap = db.bookings.find(
        (b) =>
          b.id !== booking.id &&
          b.providerId === booking.providerId &&
          b.date === booking.date &&
          b.slotId === booking.slotId &&
          (b.status === 'Accepted' || b.status === 'In Progress')
      );
      if (overlap) {
        return {
          error: `Slot conflict: ${overlap.referenceCode} is already confirmed for ${booking.date} (${booking.slotLabel}). Reject or ask the customer to rebook another slot.`,
          status: 409 as const,
        };
      }
    }

    const now = new Date().toISOString();
    booking.status = nextStatus;
    booking.updatedAt = now;
    booking.statusHistory.push({
      status: nextStatus,
      actorRole: auth.role,
      actorName: auth.name,
      timestamp: now,
      note: note || undefined,
    });

    const targetProvider = db.providers.find((p) => p.id === booking.providerId);
    if (nextStatus === 'Completed' && targetProvider) {
      targetProvider.completedJobs += 1;
    }

    // Notify both parties appropriately
    if (auth.role === 'provider') {
      addNotification(
        booking.customerId,
        `Booking ${nextStatus.toLowerCase()} · ${booking.referenceCode}`,
        `${booking.providerBusinessName} updated your ${booking.serviceTitle} booking to ${nextStatus}.${note ? ` Note: ${note}` : ''}`,
        booking.id
      );
    } else if (targetProvider && auth.role === 'customer') {
      addNotification(
        targetProvider.userId,
        `Booking ${nextStatus.toLowerCase()} · ${booking.referenceCode}`,
        `${booking.customerName} updated ${booking.serviceTitle} (${booking.date}) to ${nextStatus}.`,
        booking.id
      );
    } else if (auth.role === 'admin') {
      addNotification(
        booking.customerId,
        `Admin update · ${booking.referenceCode}`,
        `Booking status changed to ${nextStatus}.${note ? ` ${note}` : ''}`,
        booking.id
      );
      if (targetProvider) {
        addNotification(
          targetProvider.userId,
          `Admin update · ${booking.referenceCode}`,
          `Booking status changed to ${nextStatus}.${note ? ` ${note}` : ''}`,
          booking.id
        );
      }
    }

    persist();
    return { booking, status: 200 as const };
  });

  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ booking: result.booking });
});

// ---------------------------------------------------------------------------
// Reviews (Strictly one per completed booking by its owning customer)
// ---------------------------------------------------------------------------

app.post('/api/reviews', requireAuth, requireRole('customer'), async (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const bookingId = cleanStr(req.body?.bookingId, 60);
  const rating = Number(req.body?.rating);
  const comment = cleanStr(req.body?.comment, 600);

  if (!bookingId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'Please select a star rating from 1 to 5.' });
    return;
  }
  if (comment.length < 10) {
    res.status(400).json({ error: 'Please write at least 10 characters in your review.' });
    return;
  }

  const result = await withLock(() => {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      return { error: 'Booking not found.', status: 404 as const };
    }
    if (booking.customerId !== auth.sub) {
      return { error: 'Only the customer who booked this service can review it.', status: 403 as const };
    }
    if (booking.status !== 'Completed') {
      return { error: 'You can only review a completed booking.', status: 400 as const };
    }
    if (booking.hasReview || db.reviews.some((r) => r.bookingId === booking.id)) {
      return { error: 'A review has already been submitted for this booking.', status: 409 as const };
    }

    const review = {
      id: newId('rev'),
      bookingId: booking.id,
      providerId: booking.providerId,
      customerId: auth.sub,
      customerName: auth.name,
      serviceTitle: booking.serviceTitle,
      rating,
      comment,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);
    booking.hasReview = true;
    recalculateProviderRating(booking.providerId);

    const provider = db.providers.find((p) => p.id === booking.providerId);
    if (provider) {
      addNotification(
        provider.userId,
        `New ${rating}-star review · ${booking.referenceCode}`,
        `${auth.name} reviewed ${booking.serviceTitle}: "${comment.slice(0, 100)}"`,
        booking.id
      );
    }

    persist();
    return { review, status: 201 as const };
  });

  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json({ review: result.review });
});

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const items = db.notifications
    .filter((n) => n.userId === auth.sub)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 50);
  res.json({
    notifications: items,
    unreadCount: items.filter((n) => !n.read).length,
  });
});

app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const item = db.notifications.find((n) => n.id === req.params.id && n.userId === auth.sub);
  if (!item) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  item.read = true;
  persist();
  res.json({ notification: item });
});

app.patch('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  db.notifications.forEach((n) => {
    if (n.userId === auth.sub) n.read = true;
  });
  persist();
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Complaints
// ---------------------------------------------------------------------------

app.get('/api/complaints', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const list =
    auth.role === 'admin'
      ? [...db.complaints]
      : db.complaints.filter((c) => c.filedByUserId === auth.sub);
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ complaints: list });
});

app.post('/api/complaints', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const subject = cleanStr(req.body?.subject, 120);
  const description = cleanStr(req.body?.description, 800);
  const bookingId = cleanStr(req.body?.bookingId, 60) || undefined;

  if (subject.length < 5) {
    res.status(400).json({ error: 'Please enter a brief subject (at least 5 characters).' });
    return;
  }
  if (description.length < 15) {
    res.status(400).json({ error: 'Please describe the issue (at least 15 characters).' });
    return;
  }

  let bookingRef: string | undefined;
  let providerId: string | undefined;
  let providerName: string | undefined;

  if (bookingId) {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      res.status(404).json({ error: 'Referenced booking not found.' });
      return;
    }
    const provider = db.providers.find((p) => p.userId === auth.sub);
    if (
      auth.role !== 'admin' &&
      booking.customerId !== auth.sub &&
      (!provider || booking.providerId !== provider.id)
    ) {
      res.status(403).json({ error: 'You cannot file a complaint for someone else’s booking.' });
      return;
    }
    bookingRef = booking.referenceCode;
    providerId = booking.providerId;
    providerName = booking.providerBusinessName;
  }

  const now = new Date().toISOString();
  const complaint = {
    id: newId('cmp'),
    bookingId,
    bookingRef,
    filedByUserId: auth.sub,
    filedByName: auth.name,
    filedByRole: auth.role,
    providerId,
    providerName,
    subject,
    description,
    status: 'Open' as const,
    createdAt: now,
    updatedAt: now,
  };
  db.complaints.unshift(complaint);
  persist();
  res.status(201).json({ complaint });
});

// ---------------------------------------------------------------------------
// Provider Management Routes
// ---------------------------------------------------------------------------

app.get('/api/provider/profile', requireAuth, requireRole('provider'), (req: AuthenticatedRequest, res: Response) => {
  const provider = db.providers.find((p) => p.userId === req.auth!.sub);
  if (!provider) {
    res.status(404).json({ error: 'Provider profile not found.' });
    return;
  }
  const services = db.services.filter((s) => s.providerId === provider.id);
  const reviews = db.reviews
    .filter((r) => r.providerId === provider.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ provider, services, reviews });
});

app.put('/api/provider/profile', requireAuth, requireRole('provider'), (req: AuthenticatedRequest, res: Response) => {
  const provider = db.providers.find((p) => p.userId === req.auth!.sub);
  if (!provider) {
    res.status(404).json({ error: 'Provider profile not found.' });
    return;
  }
  const businessName = cleanStr(req.body?.businessName, 100);
  const headline = cleanStr(req.body?.headline, 140);
  const bio = cleanStr(req.body?.bio, 600);
  const baseVisitFee = Number(req.body?.baseVisitFee);
  const yearsExperience = Number(req.body?.yearsExperience);
  const serviceAreas = Array.isArray(req.body?.serviceAreas)
    ? req.body.serviceAreas
        .map((a: unknown) => cleanStr(a, 60))
        .filter((a: string) => a.length > 0)
        .slice(0, 10)
    : provider.serviceAreas;

  if (businessName.length >= 2) provider.businessName = businessName;
  if (headline.length >= 4) provider.headline = headline;
  if (bio.length >= 10) provider.bio = bio;
  if (Number.isFinite(baseVisitFee) && baseVisitFee >= 100 && baseVisitFee <= 5000) {
    provider.baseVisitFee = Math.round(baseVisitFee);
  }
  if (Number.isFinite(yearsExperience) && yearsExperience >= 0 && yearsExperience <= 60) {
    provider.yearsExperience = Math.round(yearsExperience);
  }
  if (serviceAreas.length > 0) {
    provider.serviceAreas = Array.from(new Set(serviceAreas));
  }

  persist();
  res.json({ provider });
});

app.put('/api/provider/availability', requireAuth, requireRole('provider'), (req: AuthenticatedRequest, res: Response) => {
  const provider = db.providers.find((p) => p.userId === req.auth!.sub);
  if (!provider) {
    res.status(404).json({ error: 'Provider profile not found.' });
    return;
  }
  const validSlotIds = new Set(FIXED_TIME_SLOTS.map((s) => s.id));
  const rawDays = Array.isArray(req.body?.availableDays) ? req.body.availableDays : [];
  const rawSlots = Array.isArray(req.body?.availableSlotIds) ? req.body.availableSlotIds : [];

  const nextDays: number[] = Array.from(
    new Set<number>(
      rawDays
        .map((d: unknown) => Number(d))
        .filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6)
    )
  ).sort((a, b) => a - b);

  const nextSlots = Array.from(
    new Set(
      rawSlots
        .map((s: unknown) => cleanStr(s, 30))
        .filter((s: string) => validSlotIds.has(s))
    )
  ) as string[];

  if (nextDays.length === 0 || nextSlots.length === 0) {
    res.status(400).json({ error: 'Select at least one working day and one appointment slot.' });
    return;
  }

  provider.availableDays = nextDays;
  provider.availableSlotIds = nextSlots;
  persist();
  res.json({ provider });
});

app.post('/api/provider/services', requireAuth, requireRole('provider'), (req: AuthenticatedRequest, res: Response) => {
  const provider = db.providers.find((p) => p.userId === req.auth!.sub);
  if (!provider) {
    res.status(404).json({ error: 'Provider profile not found.' });
    return;
  }

  const title = cleanStr(req.body?.title, 100);
  const description = cleanStr(req.body?.description, 500);
  const categorySlug = cleanStr(req.body?.categorySlug, 40).toLowerCase();
  const price = Number(req.body?.price);
  const durationMinutes = Number(req.body?.durationMinutes);
  const highlights = Array.isArray(req.body?.includedHighlights)
    ? req.body.includedHighlights
        .map((h: unknown) => cleanStr(h, 80))
        .filter((h: string) => h.length > 0)
        .slice(0, 5)
    : [];

  const category = db.categories.find((c) => c.slug === categorySlug);
  if (!category) {
    res.status(400).json({ error: 'Please select a valid service category.' });
    return;
  }
  if (title.length < 4 || description.length < 10) {
    res.status(400).json({ error: 'Provide a descriptive service title and description.' });
    return;
  }
  if (!Number.isFinite(price) || price < 100 || price > 50000) {
    res.status(400).json({ error: 'Price must be between ₹100 and ₹50,000.' });
    return;
  }
  if (!Number.isFinite(durationMinutes) || durationMinutes < 30 || durationMinutes > 240) {
    res.status(400).json({ error: 'Duration must be between 30 and 240 minutes.' });
    return;
  }

  const service: ServiceListing = {
    id: newId('srv'),
    providerId: provider.id,
    categoryId: category.id,
    title,
    description,
    price: Math.round(price),
    durationMinutes: Math.round(durationMinutes),
    includedHighlights: highlights.length > 0 ? highlights : ['Standard safety inspection', 'Pay after service'],
    active: true,
    imageUrl: CATEGORY_IMAGES[category.slug],
    createdAt: new Date().toISOString(),
  };

  db.services.unshift(service);
  if (!provider.categories.includes(category.slug)) {
    provider.categories.push(category.slug);
  }
  persist();
  res.status(201).json({ service });
});

app.patch('/api/provider/services/:id', requireAuth, requireRole('provider'), (req: AuthenticatedRequest, res: Response) => {
  const provider = db.providers.find((p) => p.userId === req.auth!.sub);
  if (!provider) {
    res.status(404).json({ error: 'Provider profile not found.' });
    return;
  }
  const service = db.services.find((s) => s.id === req.params.id && s.providerId === provider.id);
  if (!service) {
    res.status(404).json({ error: 'Service not found or owned by another provider.' });
    return;
  }

  if (typeof req.body?.title === 'string' && req.body.title.trim().length >= 4) {
    service.title = cleanStr(req.body.title, 100);
  }
  if (typeof req.body?.description === 'string' && req.body.description.trim().length >= 10) {
    service.description = cleanStr(req.body.description, 500);
  }
  if (req.body?.price !== undefined) {
    const price = Number(req.body.price);
    if (Number.isFinite(price) && price >= 100 && price <= 50000) {
      service.price = Math.round(price);
    }
  }
  if (typeof req.body?.active === 'boolean') {
    service.active = req.body.active;
  }

  persist();
  res.json({ service });
});

app.delete('/api/provider/services/:id', requireAuth, requireRole('provider'), (req: AuthenticatedRequest, res: Response) => {
  const provider = db.providers.find((p) => p.userId === req.auth!.sub);
  if (!provider) {
    res.status(404).json({ error: 'Provider profile not found.' });
    return;
  }
  const idx = db.services.findIndex((s) => s.id === req.params.id && s.providerId === provider.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Service not found.' });
    return;
  }
  db.services.splice(idx, 1);
  persist();
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Admin Console Routes
// ---------------------------------------------------------------------------

app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
  const breakdown: Record<BookingStatus, number> = {
    Requested: 0,
    Accepted: 0,
    'In Progress': 0,
    Completed: 0,
    Rejected: 0,
    Cancelled: 0,
  };
  let completedValue = 0;
  for (const b of db.bookings) {
    breakdown[b.status] += 1;
    if (b.status === 'Completed') completedValue += b.price;
  }

  const overview: AdminOverview = {
    totalUsers: db.users.length,
    totalCustomers: db.users.filter((u) => u.role === 'customer').length,
    totalProviders: db.providers.length,
    pendingApprovals: db.providers.filter((p) => p.approvalStatus === 'pending').length,
    totalBookings: db.bookings.length,
    activeBookings: breakdown.Requested + breakdown.Accepted + breakdown['In Progress'],
    completedBookings: breakdown.Completed,
    openComplaints: db.complaints.filter((c) => c.status === 'Open' || c.status === 'In Review').length,
    completedValue,
    statusBreakdown: breakdown,
  };

  res.json({ overview });
});

app.get('/api/admin/providers', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
  const providers = db.providers.map((p) => {
    const user = db.users.find((u) => u.id === p.userId);
    return {
      ...p,
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      serviceCount: db.services.filter((s) => s.providerId === p.id).length,
    };
  });
  res.json({ providers });
});

app.patch('/api/admin/providers/:id/approval', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  const status = cleanStr(req.body?.status, 20) as ProviderApprovalStatus;
  if (!['approved', 'pending', 'suspended'].includes(status)) {
    res.status(400).json({ error: 'Invalid approval status.' });
    return;
  }
  const provider = db.providers.find((p) => p.id === req.params.id);
  if (!provider) {
    res.status(404).json({ error: 'Provider not found.' });
    return;
  }
  provider.approvalStatus = status;
  if (status === 'approved' && provider.responseTimeLabel === 'Pending review') {
    provider.responseTimeLabel = 'Under 40 min';
  }
  addNotification(
    provider.userId,
    `Provider status updated: ${status}`,
    status === 'approved'
      ? 'Your business is now live on ServeEase and visible to customers.'
      : status === 'suspended'
        ? 'Your provider listing has been temporarily paused by an administrator.'
        : 'Your provider profile is back under review.'
  );
  persist();
  res.json({ provider });
});

app.get('/api/admin/users', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
  res.json({ users: db.users.map(toPublicUser) });
});

app.patch('/api/admin/users/:id/status', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  const status = cleanStr(req.body?.status, 20);
  if (status !== 'active' && status !== 'suspended') {
    res.status(400).json({ error: 'Status must be active or suspended.' });
    return;
  }
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (user.role === 'admin') {
    res.status(400).json({ error: 'Admin accounts cannot be suspended.' });
    return;
  }
  user.status = status;
  persist();
  res.json({ user: toPublicUser(user) });
});

app.post('/api/admin/categories', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  const name = cleanStr(req.body?.name, 50);
  const description = cleanStr(req.body?.description, 200);
  if (name.length < 3 || description.length < 10) {
    res.status(400).json({ error: 'Provide a category name and short description.' });
    return;
  }
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (!slug || db.categories.some((c) => c.slug === slug)) {
    res.status(409).json({ error: 'A category with that name already exists.' });
    return;
  }
  const category = {
    id: newId('cat'),
    name,
    slug,
    description,
  };
  db.categories.push(category);
  persist();
  res.status(201).json({ category });
});

app.delete('/api/admin/categories/:id', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  const idx = db.categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  const cat = db.categories[idx];
  const inUse = db.services.some((s) => s.categoryId === cat.id);
  if (inUse) {
    res.status(409).json({ error: 'Cannot delete a category that currently has active services.' });
    return;
  }
  db.categories.splice(idx, 1);
  persist();
  res.json({ ok: true });
});

app.patch('/api/admin/complaints/:id', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  const status = cleanStr(req.body?.status, 20) as ComplaintStatus;
  const resolutionNote = cleanStr(req.body?.resolutionNote, 400);
  if (!['Open', 'In Review', 'Resolved', 'Dismissed'].includes(status)) {
    res.status(400).json({ error: 'Invalid complaint status.' });
    return;
  }
  const complaint = db.complaints.find((c) => c.id === req.params.id);
  if (!complaint) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }
  complaint.status = status;
  if (resolutionNote) complaint.resolutionNote = resolutionNote;
  complaint.updatedAt = new Date().toISOString();

  addNotification(
    complaint.filedByUserId,
    `Complaint updated: ${status}`,
    `${complaint.subject}${resolutionNote ? ` — ${resolutionNote}` : ''}`,
    complaint.bookingId
  );
  persist();
  res.json({ complaint });
});

// Unknown API route fallback
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// ---------------------------------------------------------------------------
// Vite Dev Middleware / Production Static Hosting
// ---------------------------------------------------------------------------

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[ServeEase] Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[ServeEase] Failed to start server:', err);
  process.exit(1);
});
