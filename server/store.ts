import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AccountStatus,
  AppNotification,
  Booking,
  Complaint,
  ProviderProfile,
  PublicUser,
  Review,
  ServiceCategory,
  ServiceListing,
  UserRole,
} from '../shared/types.ts';
import { FIXED_TIME_SLOTS } from '../shared/types.ts';
import { hashPassword } from './auth.ts';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  passwordHash: string;
  status: AccountStatus;
  createdAt: string;
}

export interface DatabaseSchema {
  version: number;
  adminConfigured: boolean;
  users: StoredUser[];
  categories: ServiceCategory[];
  providers: ProviderProfile[];
  services: ServiceListing[];
  bookings: Booking[];
  reviews: Review[];
  notifications: AppNotification[];
  complaints: Complaint[];
}

const DB_VERSION = 2;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'serveease-db.json');

export const CATEGORY_IMAGES: Record<string, string> = {
  electrical: '/src/assets/images/service_electrical_1798343544351.jpg',
  plumbing: '/src/assets/images/service_plumbing_1798343545965.jpg',
  cleaning: '/src/assets/images/service_cleaning_1798343546143.jpg',
  appliance: '/src/assets/images/service_appliance_1798343544938.jpg',
};

function offsetDateISO(daysFromNow: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

function makeIsoOffset(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 3600_000).toISOString();
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    status: user.status,
    createdAt: user.createdAt,
  };
}

function buildSeedDatabase(): DatabaseSchema {
  const allSlotIds = FIXED_TIME_SLOTS.map((s) => s.id);
  const tomorrow = offsetDateISO(1);
  const inTwoDays = offsetDateISO(2);
  const threeDaysAgo = offsetDateISO(-3);
  const fiveDaysAgo = offsetDateISO(-5);
  const today = offsetDateISO(0);

  // Non-privileged sandbox demo accounts use a server-salted random placeholder hash
  // and can be accessed via the non-admin demo switcher OR by registering a fresh account.
  // Admin accounts have NO seeded password — they are configured via ADMIN_PASSCODE env or first-run claim.
  const sandboxHash = () => hashPassword(crypto.randomBytes(24).toString('hex'));

  const categories: ServiceCategory[] = [
    {
      id: 'cat-elec',
      name: 'Electrical',
      slug: 'electrical',
      description: 'MCB panels, inverter wiring, modular switches, ceiling fans, and safety checks.',
      imageUrl: CATEGORY_IMAGES.electrical,
    },
    {
      id: 'cat-plumb',
      name: 'Plumbing',
      slug: 'plumbing',
      description: 'Leak repair, bathroom mixers, geyser connections, and kitchen drain clearing.',
      imageUrl: CATEGORY_IMAGES.plumbing,
    },
    {
      id: 'cat-clean',
      name: 'Home Cleaning',
      slug: 'cleaning',
      description: 'Deep 2–3 BHK flat cleaning, kitchen chimney degreasing, and move-in sanitation.',
      imageUrl: CATEGORY_IMAGES.cleaning,
    },
    {
      id: 'cat-appl',
      name: 'Appliance Repair',
      slug: 'appliance',
      description: 'Washing machines, refrigerators, microwaves, and geysers serviced at home.',
      imageUrl: CATEGORY_IMAGES.appliance,
    },
  ];

  const users: StoredUser[] = [
    {
      id: 'usr-cust-1',
      name: 'Ananya Nair',
      email: 'ananya.nair@example.in',
      role: 'customer',
      phone: '+91 98451 22890',
      passwordHash: sandboxHash(),
      status: 'active',
      createdAt: makeIsoOffset(480),
    },
    {
      id: 'usr-cust-2',
      name: 'Rohan Mehta',
      email: 'rohan.mehta@example.in',
      role: 'customer',
      phone: '+91 98204 51230',
      passwordHash: sandboxHash(),
      status: 'active',
      createdAt: makeIsoOffset(360),
    },
    {
      id: 'usr-prov-1',
      name: 'Sunita Verma',
      email: 'sunita@vermaelectricals.in',
      role: 'provider',
      phone: '+91 98801 34512',
      passwordHash: sandboxHash(),
      status: 'active',
      createdAt: makeIsoOffset(720),
    },
    {
      id: 'usr-prov-2',
      name: 'Rajesh Kulkarni',
      email: 'rajesh@kulkarniplumbing.in',
      role: 'provider',
      phone: '+91 98450 67821',
      passwordHash: sandboxHash(),
      status: 'active',
      createdAt: makeIsoOffset(690),
    },
    {
      id: 'usr-prov-3',
      name: 'Priya Iyer',
      email: 'priya@cleannestindia.in',
      role: 'provider',
      phone: '+91 99002 44120',
      passwordHash: sandboxHash(),
      status: 'active',
      createdAt: makeIsoOffset(650),
    },
    {
      id: 'usr-prov-4',
      name: 'Karthik Rao',
      email: 'karthik@appliancecare.in',
      role: 'provider',
      phone: '+91 97411 88934',
      passwordHash: sandboxHash(),
      status: 'active',
      createdAt: makeIsoOffset(610),
    },
    {
      id: 'usr-prov-5',
      name: 'Vikram Shetty',
      email: 'vikram@gridsure.in',
      role: 'provider',
      phone: '+91 98442 19076',
      passwordHash: sandboxHash(),
      status: 'active',
      createdAt: makeIsoOffset(500),
    },
    {
      id: 'usr-prov-6',
      name: 'Meera Deshmukh',
      email: 'meera@shuddhhome.in',
      role: 'provider',
      phone: '+91 98211 65409',
      passwordHash: sandboxHash(),
      status: 'active',
      createdAt: makeIsoOffset(420),
    },
    {
      id: 'usr-prov-7',
      name: 'Arjun Patil',
      email: 'arjun@patilpiping.in',
      role: 'provider',
      phone: '+91 98867 30211',
      passwordHash: sandboxHash(),
      status: 'active',
      createdAt: makeIsoOffset(24),
    },
  ];

  const providers: ProviderProfile[] = [
    {
      id: 'prov-1',
      userId: 'usr-prov-1',
      displayName: 'Sunita Verma',
      businessName: 'Verma Electricals',
      headline: 'Licensed electrician for MCB panels, inverter wiring, and modular switches',
      bio: 'Wireman-certified electrician with 11 years of experience in Indian residential flats—handling MCB distribution checks, earthing, inverter backups, ceiling fans, and smart switch installations.',
      categories: ['electrical'],
      serviceAreas: ['Indiranagar', 'Koramangala', 'HSR Layout', 'Bandra West'],
      yearsExperience: 11,
      baseVisitFee: 249,
      approvalStatus: 'approved',
      rating: 4.9,
      reviewCount: 2,
      completedJobs: 184,
      availableDays: [1, 2, 3, 4, 5, 6],
      availableSlotIds: allSlotIds,
      responseTimeLabel: 'Under 25 min',
      avatarInitials: 'SV',
      createdAt: makeIsoOffset(720),
    },
    {
      id: 'prov-2',
      userId: 'usr-prov-2',
      displayName: 'Rajesh Kulkarni',
      businessName: 'Kulkarni Plumbing Works',
      headline: 'Tap leaks, bathroom mixers, geyser lines, and drain unclogging',
      bio: 'Experienced residential plumber focused on neat CPVC/UPVC repairs, Jaquar and Kohler fixture installations, sink trap sealing, and water pressure troubleshooting.',
      categories: ['plumbing'],
      serviceAreas: ['Indiranagar', 'Whitefield', 'Jayanagar', 'Powai'],
      yearsExperience: 9,
      baseVisitFee: 199,
      approvalStatus: 'approved',
      rating: 4.8,
      reviewCount: 1,
      completedJobs: 149,
      availableDays: [1, 2, 3, 4, 5, 6],
      availableSlotIds: ['slot-09', 'slot-11', 'slot-14', 'slot-16'],
      responseTimeLabel: 'Under 35 min',
      avatarInitials: 'RK',
      createdAt: makeIsoOffset(690),
    },
    {
      id: 'prov-3',
      userId: 'usr-prov-3',
      displayName: 'Priya Iyer',
      businessName: 'CleanNest Home Care',
      headline: 'Deep cleaning for 2–3 BHK flats using safe, low-odour solutions',
      bio: 'Trained residential housekeeping crew specializing in full-home festive resets, kitchen chimney and oil degreasing, bathroom descaling, and move-in cleaning.',
      categories: ['cleaning'],
      serviceAreas: ['Koramangala', 'HSR Layout', 'Jayanagar', 'Andheri East'],
      yearsExperience: 7,
      baseVisitFee: 299,
      approvalStatus: 'approved',
      rating: 5.0,
      reviewCount: 1,
      completedJobs: 232,
      availableDays: [0, 1, 2, 3, 4, 5, 6],
      availableSlotIds: ['slot-09', 'slot-11', 'slot-14', 'slot-16'],
      responseTimeLabel: 'Under 20 min',
      avatarInitials: 'PI',
      createdAt: makeIsoOffset(650),
    },
    {
      id: 'prov-4',
      userId: 'usr-prov-4',
      displayName: 'Karthik Rao',
      businessName: 'ApplianceCare Diagnostics',
      headline: 'Doorstep service for washing machines, refrigerators, and microwaves',
      bio: 'Multi-brand technician experienced with LG, Samsung, Bosch, IFB, and Whirlpool front-load washers, inverter fridges, and kitchen appliances using genuine spare parts.',
      categories: ['appliance'],
      serviceAreas: ['Whitefield', 'Indiranagar', 'Powai', 'Bandra West'],
      yearsExperience: 12,
      baseVisitFee: 299,
      approvalStatus: 'approved',
      rating: 4.9,
      reviewCount: 1,
      completedJobs: 211,
      availableDays: [1, 2, 3, 4, 5, 6],
      availableSlotIds: allSlotIds,
      responseTimeLabel: 'Under 30 min',
      avatarInitials: 'KR',
      createdAt: makeIsoOffset(610),
    },
    {
      id: 'prov-5',
      userId: 'usr-prov-5',
      displayName: 'Vikram Shetty',
      businessName: 'GridSure Electric & Appliances',
      headline: 'Ceiling fans, inverter/UPS wiring, LED panels, and geyser checks',
      bio: 'Reliable technician covering modern apartment electrical fittings, voltage stabilizers, earthing inspection, and minor kitchen appliance repairs.',
      categories: ['electrical', 'appliance'],
      serviceAreas: ['HSR Layout', 'Koramangala', 'Whitefield'],
      yearsExperience: 6,
      baseVisitFee: 199,
      approvalStatus: 'approved',
      rating: 4.7,
      reviewCount: 0,
      completedJobs: 88,
      availableDays: [1, 2, 3, 4, 5],
      availableSlotIds: ['slot-09', 'slot-14', 'slot-16', 'slot-18'],
      responseTimeLabel: 'Under 45 min',
      avatarInitials: 'VS',
      createdAt: makeIsoOffset(500),
    },
    {
      id: 'prov-6',
      userId: 'usr-prov-6',
      displayName: 'Meera Deshmukh',
      businessName: 'ShuddhHome Studio Clean',
      headline: 'Punctual kitchen, bathroom, and sofa deep cleaning for urban flats',
      bio: 'Two-person detail-oriented cleaning studio offering residue-free tile scrubbing, glass partition descaling, and move-in/move-out apartment preparation.',
      categories: ['cleaning'],
      serviceAreas: ['Bandra West', 'Powai', 'Andheri East', 'Indiranagar'],
      yearsExperience: 5,
      baseVisitFee: 249,
      approvalStatus: 'approved',
      rating: 4.8,
      reviewCount: 0,
      completedJobs: 106,
      availableDays: [1, 2, 3, 4, 5, 6],
      availableSlotIds: ['slot-09', 'slot-11', 'slot-14'],
      responseTimeLabel: 'Under 40 min',
      avatarInitials: 'MD',
      createdAt: makeIsoOffset(420),
    },
    {
      id: 'prov-7',
      userId: 'usr-prov-7',
      displayName: 'Arjun Patil',
      businessName: 'Patil Piping & Fixtures',
      headline: 'Geyser fitting, overhead tank valves, and bathroom renovation piping',
      bio: 'Independent plumbing contractor applying for ServeEase verification with 8 years of residential remodeling and leakage-proofing experience across Bengaluru.',
      categories: ['plumbing'],
      serviceAreas: ['Jayanagar', 'Koramangala', 'HSR Layout'],
      yearsExperience: 8,
      baseVisitFee: 199,
      approvalStatus: 'pending',
      rating: 0,
      reviewCount: 0,
      completedJobs: 0,
      availableDays: [1, 2, 3, 4, 5, 6],
      availableSlotIds: allSlotIds,
      responseTimeLabel: 'Pending review',
      avatarInitials: 'AP',
      createdAt: makeIsoOffset(24),
    },
  ];

  const services: ServiceListing[] = [
    {
      id: 'srv-1',
      providerId: 'prov-1',
      categoryId: 'cat-elec',
      title: 'MCB Board Inspection & Load Balancing',
      description: 'Complete check of your main distribution board, MCB/RCCB trip test, earthing verification, and phase load balancing for flats and independent houses.',
      price: 599,
      durationMinutes: 90,
      includedHighlights: ['MCB tightness & heat check', 'Earthing & RCCB trip test', 'Labeled switch directory'],
      active: true,
      imageUrl: CATEGORY_IMAGES.electrical,
      createdAt: makeIsoOffset(700),
    },
    {
      id: 'srv-2',
      providerId: 'prov-1',
      categoryId: 'cat-elec',
      title: 'Modular Switch & Smart Regulator Setup',
      description: 'Neat installation and testing of smart switches, fan regulators, or Wi-Fi plug points with complete concealed wiring safety check.',
      price: 499,
      durationMinutes: 60,
      includedHighlights: ['Neutral wiring safety check', 'Clean flush plate alignment', 'Full load operation test'],
      active: true,
      imageUrl: CATEGORY_IMAGES.electrical,
      createdAt: makeIsoOffset(680),
    },
    {
      id: 'srv-3',
      providerId: 'prov-2',
      categoryId: 'cat-plumb',
      title: 'Under-Sink Leak Repair & Angle Valve Swap',
      description: 'Stop dripping kitchen or basin leaks, replace worn braided connection pipes or angle cocks, and test full drainage flow.',
      price: 449,
      durationMinutes: 60,
      includedHighlights: ['Trap & seal leak check', 'Braided pipe pressure test', 'Dry-cabinet wipe-down'],
      active: true,
      imageUrl: CATEGORY_IMAGES.plumbing,
      createdAt: makeIsoOffset(670),
    },
    {
      id: 'srv-4',
      providerId: 'prov-2',
      categoryId: 'cat-plumb',
      title: 'Kitchen Sink Mixer & Tap Installation',
      description: 'Removal of your old tap and leak-proof fitting of a pull-down or wall-mounted sink mixer with proper Teflon and silicone sealing.',
      price: 549,
      durationMinutes: 90,
      includedHighlights: ['Old tap removal', 'Teflon & gasket sealing', 'Aerator water flow check'],
      active: true,
      imageUrl: CATEGORY_IMAGES.plumbing,
      createdAt: makeIsoOffset(660),
    },
    {
      id: 'srv-5',
      providerId: 'prov-3',
      categoryId: 'cat-clean',
      title: 'Full Flat Deep Cleaning (2–3 BHK)',
      description: 'Room-by-room deep clean covering kitchen platform & oil stains, bathroom descaling, ceiling fans, balconies, windows, and floor mopping.',
      price: 2499,
      durationMinutes: 120,
      includedHighlights: ['Kitchen & bath descaling', 'Fan, balcony & grill dusting', 'Eco-safe cleaning liquids'],
      active: true,
      imageUrl: CATEGORY_IMAGES.cleaning,
      createdAt: makeIsoOffset(640),
    },
    {
      id: 'srv-6',
      providerId: 'prov-3',
      categoryId: 'cat-clean',
      title: 'Kitchen Chimney & Bathroom Reset',
      description: 'Focused degreasing of stove tiles, chimney baffle filters, granite counters, washbasins, and bathroom glass partitions.',
      price: 1199,
      durationMinutes: 90,
      includedHighlights: ['Chimney & tile degreasing', 'Hard-water stain removal', 'Tap & mirror polish'],
      active: true,
      imageUrl: CATEGORY_IMAGES.cleaning,
      createdAt: makeIsoOffset(620),
    },
    {
      id: 'srv-7',
      providerId: 'prov-4',
      categoryId: 'cat-appl',
      title: 'Washing Machine Repair & Service',
      description: 'Doorstep troubleshooting for IFB, Bosch, LG, and Samsung washers covering drain errors, heavy vibration, drum noise, and spin faults.',
      price: 499,
      durationMinutes: 75,
      includedHighlights: ['Error code & motor test', 'Drain pump filter cleaning', '90-day service warranty'],
      active: true,
      imageUrl: CATEGORY_IMAGES.appliance,
      createdAt: makeIsoOffset(600),
    },
    {
      id: 'srv-8',
      providerId: 'prov-4',
      categoryId: 'cat-appl',
      title: 'Refrigerator Cooling Check & Service',
      description: 'Inspection of condenser coils, thermostat sensors, cooling fan, and door rubber beading for single/double-door and inverter fridges.',
      price: 549,
      durationMinutes: 60,
      includedHighlights: ['Compressor current check', 'Rear coil dust cleaning', 'Airflow & gasket check'],
      active: true,
      imageUrl: CATEGORY_IMAGES.appliance,
      createdAt: makeIsoOffset(590),
    },
    {
      id: 'srv-9',
      providerId: 'prov-5',
      categoryId: 'cat-elec',
      title: 'Ceiling Fan & LED Light Installation',
      description: 'Secure mounting, blade balancing, and wiring for standard or BLDC ceiling fans, tube lights, and decorative hanging lamps.',
      price: 399,
      durationMinutes: 60,
      includedHighlights: ['Downrod & clamp safety check', 'Wobble-free speed test', 'Regulator polarity check'],
      active: true,
      imageUrl: CATEGORY_IMAGES.electrical,
      createdAt: makeIsoOffset(480),
    },
    {
      id: 'srv-10',
      providerId: 'prov-6',
      categoryId: 'cat-clean',
      title: 'Move-In / Move-Out Unfurnished Clean',
      description: 'Complete sanitization for newly rented or handed-over flats covering wardrobes, switchboards, sliding window tracks, and tile floors.',
      price: 2999,
      durationMinutes: 120,
      includedHighlights: ['Wardrobe interior wipe', 'Window channel vacuuming', 'Final walk-through checklist'],
      active: true,
      imageUrl: CATEGORY_IMAGES.cleaning,
      createdAt: makeIsoOffset(410),
    },
    {
      id: 'srv-11',
      providerId: 'prov-5',
      categoryId: 'cat-appl',
      title: 'Geyser & RO Purifier Power Check',
      description: 'Safe inspection of 15A geyser socket, thermostat cut-off, heating indicator, and RO adapter supply line.',
      price: 449,
      durationMinutes: 60,
      includedHighlights: ['15A socket burn check', 'Auto cut-off verification', 'Earthing safety test'],
      active: true,
      imageUrl: CATEGORY_IMAGES.appliance,
      createdAt: makeIsoOffset(390),
    },
  ];

  // Two competing "Requested" bookings for Sunita on tomorrow slot-11
  // so anyone inspecting the Provider Hub sees real conflict prevention in action!
  const bookings: Booking[] = [
    {
      id: 'bkg-101',
      referenceCode: 'SE-2041',
      customerId: 'usr-cust-1',
      customerName: 'Ananya Nair',
      customerEmail: 'ananya.nair@example.in',
      customerPhone: '+91 98451 22890',
      providerId: 'prov-1',
      providerName: 'Sunita Verma',
      providerBusinessName: 'Verma Electricals',
      serviceId: 'srv-1',
      serviceTitle: 'MCB Board Inspection & Load Balancing',
      categoryName: 'Electrical',
      price: 599,
      durationMinutes: 90,
      paymentMethod: 'Pay after service',
      date: tomorrow,
      slotId: 'slot-11',
      slotLabel: '11:30 AM – 01:30 PM',
      address: 'Flat 402, Maple Residency, 12th Main',
      area: 'Indiranagar',
      notes: 'Kitchen MCB trips whenever the microwave and geyser run together.',
      status: 'Requested',
      hasReview: false,
      statusHistory: [
        {
          status: 'Requested',
          actorRole: 'customer',
          actorName: 'Ananya Nair',
          timestamp: makeIsoOffset(4),
          note: 'Booking requested for morning slot (UPI / Cash after service).',
        },
      ],
      createdAt: makeIsoOffset(4),
      updatedAt: makeIsoOffset(4),
    },
    {
      id: 'bkg-102',
      referenceCode: 'SE-2042',
      customerId: 'usr-cust-2',
      customerName: 'Rohan Mehta',
      customerEmail: 'rohan.mehta@example.in',
      customerPhone: '+91 98204 51230',
      providerId: 'prov-1',
      providerName: 'Sunita Verma',
      providerBusinessName: 'Verma Electricals',
      serviceId: 'srv-2',
      serviceTitle: 'Modular Switch & Smart Regulator Setup',
      categoryName: 'Electrical',
      price: 499,
      durationMinutes: 60,
      paymentMethod: 'Pay after service',
      date: tomorrow,
      slotId: 'slot-11',
      slotLabel: '11:30 AM – 01:30 PM',
      address: 'Unit 12, Lakeview Heights, 5th Block',
      area: 'Koramangala',
      notes: 'Competing request on the same slot to demonstrate conflict protection.',
      status: 'Requested',
      hasReview: false,
      statusHistory: [
        {
          status: 'Requested',
          actorRole: 'customer',
          actorName: 'Rohan Mehta',
          timestamp: makeIsoOffset(3),
          note: 'Requested same slot — accepting one blocks the other.',
        },
      ],
      createdAt: makeIsoOffset(3),
      updatedAt: makeIsoOffset(3),
    },
    {
      id: 'bkg-103',
      referenceCode: 'SE-2039',
      customerId: 'usr-cust-1',
      customerName: 'Ananya Nair',
      customerEmail: 'ananya.nair@example.in',
      customerPhone: '+91 98451 22890',
      providerId: 'prov-2',
      providerName: 'Rajesh Kulkarni',
      providerBusinessName: 'Kulkarni Plumbing Works',
      serviceId: 'srv-3',
      serviceTitle: 'Under-Sink Leak Repair & Angle Valve Swap',
      categoryName: 'Plumbing',
      price: 449,
      durationMinutes: 60,
      paymentMethod: 'Pay after service',
      date: inTwoDays,
      slotId: 'slot-09',
      slotLabel: '09:00 AM – 11:00 AM',
      address: 'Flat 402, Maple Residency, 12th Main',
      area: 'Indiranagar',
      notes: 'Slow drip near the kitchen sink cold-water angle cock.',
      status: 'Accepted',
      hasReview: false,
      statusHistory: [
        {
          status: 'Requested',
          actorRole: 'customer',
          actorName: 'Ananya Nair',
          timestamp: makeIsoOffset(18),
        },
        {
          status: 'Accepted',
          actorRole: 'provider',
          actorName: 'Rajesh Kulkarni',
          timestamp: makeIsoOffset(15),
          note: 'Confirmed. Carrying standard brass angle valve and Teflon tape.',
        },
      ],
      createdAt: makeIsoOffset(18),
      updatedAt: makeIsoOffset(15),
    },
    {
      id: 'bkg-104',
      referenceCode: 'SE-2036',
      customerId: 'usr-cust-1',
      customerName: 'Ananya Nair',
      customerEmail: 'ananya.nair@example.in',
      customerPhone: '+91 98451 22890',
      providerId: 'prov-4',
      providerName: 'Karthik Rao',
      providerBusinessName: 'ApplianceCare Diagnostics',
      serviceId: 'srv-7',
      serviceTitle: 'Washing Machine Repair & Service',
      categoryName: 'Appliance Repair',
      price: 499,
      durationMinutes: 75,
      paymentMethod: 'Pay after service',
      date: today,
      slotId: 'slot-14',
      slotLabel: '02:00 PM – 04:00 PM',
      address: 'Flat 402, Maple Residency, 12th Main',
      area: 'Indiranagar',
      notes: 'IFB front-load drain cycle stops with E03 error.',
      status: 'In Progress',
      hasReview: false,
      statusHistory: [
        {
          status: 'Requested',
          actorRole: 'customer',
          actorName: 'Ananya Nair',
          timestamp: makeIsoOffset(30),
        },
        {
          status: 'Accepted',
          actorRole: 'provider',
          actorName: 'Karthik Rao',
          timestamp: makeIsoOffset(26),
        },
        {
          status: 'In Progress',
          actorRole: 'provider',
          actorName: 'Karthik Rao',
          timestamp: makeIsoOffset(1),
          note: 'Reached flat; checking drain pump impeller.',
        },
      ],
      createdAt: makeIsoOffset(30),
      updatedAt: makeIsoOffset(1),
    },
    {
      id: 'bkg-105',
      referenceCode: 'SE-2024',
      customerId: 'usr-cust-1',
      customerName: 'Ananya Nair',
      customerEmail: 'ananya.nair@example.in',
      customerPhone: '+91 98451 22890',
      providerId: 'prov-3',
      providerName: 'Priya Iyer',
      providerBusinessName: 'CleanNest Home Care',
      serviceId: 'srv-5',
      serviceTitle: 'Full Flat Deep Cleaning (2–3 BHK)',
      categoryName: 'Home Cleaning',
      price: 2499,
      durationMinutes: 120,
      paymentMethod: 'Pay after service',
      date: threeDaysAgo,
      slotId: 'slot-09',
      slotLabel: '09:00 AM – 11:00 AM',
      address: 'Flat 402, Maple Residency, 12th Main',
      area: 'Koramangala',
      notes: 'Extra attention on kitchen tiles and balcony sliding tracks.',
      status: 'Completed',
      hasReview: true,
      statusHistory: [
        {
          status: 'Requested',
          actorRole: 'customer',
          actorName: 'Ananya Nair',
          timestamp: makeIsoOffset(98),
        },
        {
          status: 'Accepted',
          actorRole: 'provider',
          actorName: 'Priya Iyer',
          timestamp: makeIsoOffset(92),
        },
        {
          status: 'In Progress',
          actorRole: 'provider',
          actorName: 'Priya Iyer',
          timestamp: makeIsoOffset(74),
        },
        {
          status: 'Completed',
          actorRole: 'provider',
          actorName: 'Priya Iyer',
          timestamp: makeIsoOffset(71),
          note: 'Walk-through done. Paid via UPI after service.',
        },
      ],
      createdAt: makeIsoOffset(98),
      updatedAt: makeIsoOffset(71),
    },
    {
      id: 'bkg-106',
      referenceCode: 'SE-2019',
      customerId: 'usr-cust-2',
      customerName: 'Rohan Mehta',
      customerEmail: 'rohan.mehta@example.in',
      customerPhone: '+91 98204 51230',
      providerId: 'prov-1',
      providerName: 'Sunita Verma',
      providerBusinessName: 'Verma Electricals',
      serviceId: 'srv-1',
      serviceTitle: 'MCB Board Inspection & Load Balancing',
      categoryName: 'Electrical',
      price: 599,
      durationMinutes: 90,
      paymentMethod: 'Pay after service',
      date: fiveDaysAgo,
      slotId: 'slot-16',
      slotLabel: '04:30 PM – 06:30 PM',
      address: 'Unit 12, Lakeview Heights, 5th Block',
      area: 'Koramangala',
      notes: 'Annual electrical safety check for 3 BHK flat.',
      status: 'Completed',
      hasReview: true,
      statusHistory: [
        {
          status: 'Requested',
          actorRole: 'customer',
          actorName: 'Rohan Mehta',
          timestamp: makeIsoOffset(148),
        },
        {
          status: 'Accepted',
          actorRole: 'provider',
          actorName: 'Sunita Verma',
          timestamp: makeIsoOffset(144),
        },
        {
          status: 'In Progress',
          actorRole: 'provider',
          actorName: 'Sunita Verma',
          timestamp: makeIsoOffset(123),
        },
        {
          status: 'Completed',
          actorRole: 'provider',
          actorName: 'Sunita Verma',
          timestamp: makeIsoOffset(121),
        },
      ],
      createdAt: makeIsoOffset(148),
      updatedAt: makeIsoOffset(121),
    },
    {
      id: 'bkg-107',
      referenceCode: 'SE-2014',
      customerId: 'usr-cust-1',
      customerName: 'Ananya Nair',
      customerEmail: 'ananya.nair@example.in',
      customerPhone: '+91 98451 22890',
      providerId: 'prov-2',
      providerName: 'Rajesh Kulkarni',
      providerBusinessName: 'Kulkarni Plumbing Works',
      serviceId: 'srv-4',
      serviceTitle: 'Kitchen Sink Mixer & Tap Installation',
      categoryName: 'Plumbing',
      price: 549,
      durationMinutes: 90,
      paymentMethod: 'Pay after service',
      date: fiveDaysAgo,
      slotId: 'slot-14',
      slotLabel: '02:00 PM – 04:00 PM',
      address: 'Flat 402, Maple Residency, 12th Main',
      area: 'Indiranagar',
      notes: 'Replaced old kitchen sink tap with pull-down mixer.',
      status: 'Completed',
      hasReview: false,
      statusHistory: [
        {
          status: 'Requested',
          actorRole: 'customer',
          actorName: 'Ananya Nair',
          timestamp: makeIsoOffset(160),
        },
        {
          status: 'Accepted',
          actorRole: 'provider',
          actorName: 'Rajesh Kulkarni',
          timestamp: makeIsoOffset(156),
        },
        {
          status: 'In Progress',
          actorRole: 'provider',
          actorName: 'Rajesh Kulkarni',
          timestamp: makeIsoOffset(128),
        },
        {
          status: 'Completed',
          actorRole: 'provider',
          actorName: 'Rajesh Kulkarni',
          timestamp: makeIsoOffset(126),
        },
      ],
      createdAt: makeIsoOffset(160),
      updatedAt: makeIsoOffset(126),
    },
  ];

  const reviews: Review[] = [
    {
      id: 'rev-1',
      bookingId: 'bkg-105',
      providerId: 'prov-3',
      customerId: 'usr-cust-1',
      customerName: 'Ananya Nair',
      serviceTitle: 'Full Flat Deep Cleaning (2–3 BHK)',
      rating: 5,
      comment: 'Arrived right at 9 AM with all supplies. Kitchen oil stains and bathroom hard-water marks are completely gone without harsh acid smell.',
      createdAt: makeIsoOffset(68),
    },
    {
      id: 'rev-2',
      bookingId: 'bkg-106',
      providerId: 'prov-1',
      customerId: 'usr-cust-2',
      customerName: 'Rohan Mehta',
      serviceTitle: 'MCB Board Inspection & Load Balancing',
      rating: 5,
      comment: 'Sunita ji labeled every MCB clearly, tightened two loose neutral wires, and checked our inverter line before taking UPI payment.',
      createdAt: makeIsoOffset(118),
    },
    {
      id: 'rev-3',
      bookingId: 'bkg-seed-sunita-2',
      providerId: 'prov-1',
      customerId: 'usr-cust-1',
      customerName: 'Ananya Nair',
      serviceTitle: 'Modular Switch & Smart Regulator Setup',
      rating: 5,
      comment: 'Neat work with zero wall dust left behind. Checked fan speed across all five regulator steps cleanly.',
      createdAt: makeIsoOffset(290),
    },
    {
      id: 'rev-4',
      bookingId: 'bkg-seed-rajesh-1',
      providerId: 'prov-2',
      customerId: 'usr-cust-2',
      customerName: 'Rohan Mehta',
      serviceTitle: 'Under-Sink Leak Repair & Angle Valve Swap',
      rating: 5,
      comment: 'Quickly found the weeping angle valve behind the sink and replaced it cleanly at the quoted rate.',
      createdAt: makeIsoOffset(310),
    },
    {
      id: 'rev-5',
      bookingId: 'bkg-seed-karthik-1',
      providerId: 'prov-4',
      customerId: 'usr-cust-2',
      customerName: 'Rohan Mehta',
      serviceTitle: 'Refrigerator Cooling Check & Service',
      rating: 5,
      comment: 'Cleaned the clogged condenser coil and fixed uneven cooling without pushing unnecessary part replacements.',
      createdAt: makeIsoOffset(340),
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'ntf-1',
      userId: 'usr-cust-1',
      title: 'Work in progress · SE-2036',
      message: 'Karthik Rao started your Washing Machine Repair & Service appointment.',
      bookingId: 'bkg-104',
      read: false,
      createdAt: makeIsoOffset(1),
    },
    {
      id: 'ntf-2',
      userId: 'usr-cust-1',
      title: 'Booking accepted · SE-2039',
      message: 'Rajesh Kulkarni accepted your Under-Sink Leak Repair slot for ' + inTwoDays + '.',
      bookingId: 'bkg-103',
      read: false,
      createdAt: makeIsoOffset(15),
    },
    {
      id: 'ntf-3',
      userId: 'usr-cust-1',
      title: 'Leave a review · SE-2014',
      message: 'Your Kitchen Sink Mixer & Tap Installation is complete. Share a quick review for Rajesh Kulkarni.',
      bookingId: 'bkg-107',
      read: true,
      createdAt: makeIsoOffset(120),
    },
    {
      id: 'ntf-4',
      userId: 'usr-prov-1',
      title: 'Two requests share tomorrow 11:30 AM',
      message: 'Bookings SE-2041 and SE-2042 both request tomorrow 11:30 AM – 01:30 PM. Accepting one will prevent accepting the other.',
      bookingId: 'bkg-101',
      read: false,
      createdAt: makeIsoOffset(3),
    },
  ];

  const complaints: Complaint[] = [
    {
      id: 'cmp-1',
      bookingId: 'bkg-107',
      bookingRef: 'SE-2014',
      filedByUserId: 'usr-cust-1',
      filedByName: 'Ananya Nair',
      filedByRole: 'customer',
      providerId: 'prov-2',
      providerName: 'Kulkarni Plumbing Works',
      subject: 'Minor delay in WhatsApp bill copy',
      description: 'The tap fitting quality was great, though the GST/bill receipt copy was sent the next morning instead of right after UPI payment.',
      status: 'Open',
      createdAt: makeIsoOffset(96),
      updatedAt: makeIsoOffset(96),
    },
  ];

  return {
    version: DB_VERSION,
    adminConfigured: false,
    users,
    categories,
    providers,
    services,
    bookings,
    reviews,
    notifications,
    complaints,
  };
}

function loadDatabase(): DatabaseSchema {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (
        parsed &&
        parsed.version === DB_VERSION &&
        Array.isArray(parsed.users) &&
        Array.isArray(parsed.bookings)
      ) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[ServeEase] Could not read existing store, reseeding:', err);
  }
  const seeded = buildSeedDatabase();
  saveDatabase(seeded);
  return seeded;
}

export function saveDatabase(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export const db: DatabaseSchema = loadDatabase();

// Promise-chain mutex ensuring booking creation & acceptance conflict checks execute atomically
let lockChain: Promise<void> = Promise.resolve();

export async function withLock<T>(fn: () => T | Promise<T>): Promise<T> {
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const previous = lockChain;
  lockChain = previous.then(() => current);
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function persist(): void {
  saveDatabase(db);
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

export function addNotification(
  userId: string,
  title: string,
  message: string,
  bookingId?: string
): void {
  db.notifications.unshift({
    id: newId('ntf'),
    userId,
    title: title.slice(0, 120),
    message: message.slice(0, 400),
    bookingId,
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 500) {
    db.notifications = db.notifications.slice(0, 500);
  }
}
